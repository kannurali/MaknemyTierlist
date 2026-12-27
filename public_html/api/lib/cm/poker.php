<?php
// «Покер» (просьба владельца 28.12.2026: «Давай сделаем покер… Валюта наши
// собственные монетки»). Техасский холдем на монеты cm_coins; правила и
// дизайн утверждены владельцем, спека с контрактом —
// docs/superpowers/specs/2026-12-28-tg-poker-design.md.
//
// «покер» в группе → сообщение с кнопкой t.me/<бот>?startapp=pk<id>
// (tg-app.php → js/tg-poker.js, запросы — api/cm_poker.php). Лобби 15 мин,
// создатель выбирает вход и начинает; дальше раздача за раздачей, пока есть
// кому играть. Садиться и вставать можно всегда. Сроки двигает любой запрос
// стола, а когда за ним никого — cron (cm_poker_tick).
//
// Правила — чистые функции pk_* над массивом игры, без базы и Telegram.
// Кошельки они не трогают: переводы копятся в $g['pay'] (человек → сколько
// прибавить), а проводит их cm_poker_save в одной транзакции с записью стола.
// Сумма «кошельки + фишки + банк» не меняется никогда — на этом держатся
// тесты.
//
// Карта — строка «номинал + масть»: 6h, 10s, Jc, Qd, Kh, As; масти s h d c.
// Игрок: stack — фишки перед ним, bet — ставка в этом круге, put — вложено за
// раздачу, in — сдавали ли ему, fold, acted — ходил ли после последнего
// полного подъёма, late — пропуски подряд, left — ушёл посреди раздачи (место
// занято до её конца, вложенное — в банке), skip — раздачи без фишек.
//
// Ожидание (wait): turn — ход игрока st.turn, show — итог раздачи и пауза
// перед следующей, idle — играть некому.

const CM_POKER_SPAN = ['lobby' => 900, 'turn' => 30, 'show' => 8, 'soon' => 4, 'idle' => 180];
const CM_POKER_RUN_MS = 1400;      // столько же к паузе за каждую улицу, открытую разом
const CM_POKER_BUYS = [100 => [1, 2], 500 => [5, 10], 1000 => [10, 20]];
const CM_POKER_BUY = 500;
const CM_POKER_SEATS = 6;
const CM_POKER_SIT = [0, 3, 1, 5, 2, 4];   // порядок мест: вдвоём — напротив
const CM_POKER_LATE = 2;
const CM_POKER_SKIP = 3;
const CM_POKER_LOG = 40;
const CM_POKER_KEEP = 90;
const CM_POKER_RANKS = ['2' => 2, '3' => 3, '4' => 4, '5' => 5, '6' => 6, '7' => 7, '8' => 8, '9' => 9, '10' => 10,
                        'J' => 11, 'Q' => 12, 'K' => 13, 'A' => 14];
const CM_POKER_ACTS_PER_HOUR = 1500;
const CM_POKER_PHOTOS_PER_HOUR = 30;

// --------------------------------------------------------------------------
//  Карты и комбинации
// --------------------------------------------------------------------------

function pk_rank(string $c): int {
    return CM_POKER_RANKS[substr($c, 0, -1)] ?? 0;
}

function pk_deck(): array {
    $out = [];
    foreach (['s', 'h', 'd', 'c'] as $s) {
        foreach (CM_POKER_RANKS as $r => $v) { $out[] = $r . $s; }
    }
    return $out;
}

/**
 * Сила набора из 1–5 карт: [вид, старшинство…] — ровно 6 чисел, такие массивы
 * сравнивает сам PHP (<=>). Вид: 0 старшая карта, 1 пара, 2 две пары,
 * 3 тройка, 4 стрит, 5 флеш, 6 фулл-хаус, 7 каре, 8 стрит-флеш, 9 роял-флеш.
 */
function pk_score(array $cards): array {
    $cnt = [];
    $suits = [];
    foreach ($cards as $c) {
        $r = pk_rank($c);
        $cnt[$r] = ($cnt[$r] ?? 0) + 1;
        $suits[substr($c, -1)] = true;
    }
    $ranks = array_keys($cnt);
    usort($ranks, function (int $a, int $b) use ($cnt): int { return [$cnt[$b], $b] <=> [$cnt[$a], $a]; });
    $top = $cnt[$ranks[0]];
    $two = isset($ranks[1]) ? $cnt[$ranks[1]] : 0;
    $cat = $top === 4 ? 7 : ($top === 3 ? ($two === 2 ? 6 : 3) : ($top === 2 ? ($two === 2 ? 2 : 1) : 0));
    if (count($cards) === 5 && $cat === 0) {
        $flush = count($suits) === 1;
        $high = $ranks[0] - $ranks[4] === 4 ? $ranks[0] : ($ranks === [14, 5, 4, 3, 2] ? 5 : 0);
        if ($high > 0) {
            $cat = $flush ? ($high === 14 ? 9 : 8) : 4;
            $ranks = [$high];
        } elseif ($flush) {
            $cat = 5;
        }
    }
    return array_slice(array_merge([$cat], $ranks, [0, 0, 0, 0, 0]), 0, 6);
}

/**
 * Лучшие пять из рук и стола (до 7 карт; меньше пяти — что есть):
 * v — сила, cat — вид, cards — сами карты комбинации без «довеска» (у пары —
 * две карты, у старшей карты — одна).
 */
function pk_best(array $cards): ?array {
    $n = count($cards);
    if ($n === 0) { return null; }
    $best = null;
    $pick = $cards;
    if ($n <= 5) {
        $best = pk_score($cards);
    } else {
        for ($m = 0; $m < (1 << $n); $m++) {
            $set = [];
            for ($i = 0; $i < $n; $i++) {
                if ($m & (1 << $i)) { $set[] = $cards[$i]; }
            }
            if (count($set) !== 5) { continue; }
            $v = pk_score($set);
            if ($best === null || ($v <=> $best) > 0) {
                $best = $v;
                $pick = $set;
            }
        }
    }
    $need = [0 => 1, 1 => 1, 2 => 2, 3 => 1, 7 => 1][$best[0]] ?? 0;
    if ($need > 0) {
        $ranks = array_slice($best, 1, $need);
        $pick = array_values(array_filter($pick, function (string $c) use ($ranks): bool { return in_array(pk_rank($c), $ranks, true); }));
    }
    return ['v' => $best, 'cat' => $best[0], 'cards' => $pick];
}

// --------------------------------------------------------------------------
//  Места, журнал, монеты
// --------------------------------------------------------------------------

function pk_new_player(int $id, string $name, string $username, int $seat): array {
    return ['id' => $id, 'name' => $name, 'u' => $username, 'seat' => $seat, 'stack' => 0, 'bet' => 0, 'put' => 0, 'hole' => [],
            'in' => false, 'fold' => false, 'acted' => false, 'last' => '', 'late' => 0, 'left' => false, 'skip' => 0];
}

function pk_blank_state(): array {
    return ['deck' => [], 'board' => [], 'street' => 0, 'bet' => 0, 'raise' => 0, 'btn' => -1, 'turn' => 0, 'at' => 0,
            'wait' => '', 'res' => null];
}

function pk_seat(array $g, int $uid): int {
    foreach ($g['players'] as $k => $p) {
        if ($p['id'] === $uid) { return $k; }
    }
    return -1;
}

function pk_free_seat(array $g): int {
    $busy = array_column($g['players'], 'seat');
    foreach (CM_POKER_SIT as $s) {
        if (!in_array($s, $busy, true)) { return $s; }
    }
    return -1;
}

function pk_sorted(array $g): array {
    usort($g['players'], function (array $a, array $b): int { return $a['seat'] <=> $b['seat']; });
    return $g;
}

// Игроки по часовой стрелке, начиная со следующего после места $seat; само
// место $seat — последним. Ответ — номера в $g['players'].
function pk_around(array $g, int $seat): array {
    $out = [];
    for ($i = 1; $i <= CM_POKER_SEATS; $i++) {
        foreach ($g['players'] as $k => $p) {
            if ($p['seat'] === ($seat + $i + CM_POKER_SEATS) % CM_POKER_SEATS) { $out[] = $k; }
        }
    }
    return $out;
}

function pk_log(array $g, array $e): array {
    $g['seq']++;
    $g['log'][] = ['n' => $g['seq']] + $e;
    if (count($g['log']) > CM_POKER_KEEP) { $g['log'] = array_slice($g['log'], -CM_POKER_KEEP); }
    return $g;
}

// Сколько монет сейчас в кошельке по правилам этого шага: что было в базе
// ($purse) плюс уже накопленные переводы.
function pk_purse(array $g, array $purse, int $uid): int {
    return (int)($purse[$uid] ?? 0) + (int)($g['pay'][$uid] ?? 0);
}

function pk_pay(array $g, int $uid, string $name, int $delta): array {
    if ($delta === 0) { return $g; }
    $g['pay'][$uid] = ($g['pay'][$uid] ?? 0) + $delta;
    $t = $g['tot'][$uid] ?? ['name' => $name, 'in' => 0, 'out' => 0];
    $t[$delta < 0 ? 'in' : 'out'] += abs($delta);
    $g['tot'][$uid] = $t;
    return $g;
}

// Вход: монеты из кошелька — в фишки.
function pk_buy_in(array $g, int $k): array {
    $p = $g['players'][$k];
    $g['players'][$k]['stack'] += $g['buy'];
    $g['players'][$k]['skip'] = 0;
    return pk_pay($g, $p['id'], $p['name'], -$g['buy']);
}

// Фишки игрока — обратно в кошелёк.
function pk_cash_out(array $g, int $k): array {
    $p = $g['players'][$k];
    $g['players'][$k]['stack'] = 0;
    return pk_pay($g, $p['id'], $p['name'], $p['stack']);
}

// --------------------------------------------------------------------------
//  Раздача
// --------------------------------------------------------------------------

function pk_live(array $p): bool {
    return $p['in'] && !$p['fold'] && !$p['left'];
}

function pk_live_list(array $g): array {
    $out = [];
    foreach ($g['players'] as $k => $p) {
        if (pk_live($p)) { $out[] = $k; }
    }
    return $out;
}

// До какой ставки игроку $k надо дотянуть: не выше того, чем вообще может
// ответить самый богатый соперник.
function pk_price(array $g, int $k): int {
    $max = 0;
    foreach ($g['players'] as $i => $p) {
        if ($i !== $k && pk_live($p)) { $max = max($max, $p['bet'] + $p['stack']); }
    }
    return max($g['players'][$k]['bet'], min($g['st']['bet'], $max));
}

// Есть ли у игрока $k соперник, у которого ещё есть фишки.
function pk_rivals(array $g, int $k): bool {
    foreach ($g['players'] as $i => $p) {
        if ($i !== $k && pk_live($p) && $p['stack'] > 0) { return true; }
    }
    return false;
}

function pk_needs(array $g, int $k): bool {
    $p = $g['players'][$k];
    if (!pk_live($p) || $p['stack'] <= 0) { return false; }
    return $p['bet'] < pk_price($g, $k) || (!$p['acted'] && pk_rivals($g, $k));
}

// Можно ли поднимать: ещё не ходил после полного подъёма (или добавки с тех
// пор набралось на полный) и есть кому отвечать.
function pk_may_raise(array $g, int $k): bool {
    $p = $g['players'][$k];
    if (!pk_rivals($g, $k) || $p['bet'] + $p['stack'] <= $g['st']['bet']) { return false; }
    return !$p['acted'] || $g['st']['bet'] - $p['bet'] >= $g['st']['raise'];
}

function pk_put(array $g, int $k, int $sum): array {
    $sum = min($sum, $g['players'][$k]['stack']);
    $g['players'][$k]['stack'] -= $sum;
    $g['players'][$k]['bet'] += $sum;
    $g['players'][$k]['put'] += $sum;
    return $g;
}

function pk_wait(array $g, string $wait, int $ms, int $extra = 0): array {
    $g['st']['wait'] = $wait === 'soon' ? 'show' : $wait;
    $g['due_at'] = $ms + CM_POKER_SPAN[$wait] * 1000 + $extra;
    if ($wait !== 'turn') { $g['st']['turn'] = 0; }
    return $g;
}

// Кому сдавать в следующей раздаче.
function pk_ready_count(array $g): int {
    $n = 0;
    foreach ($g['players'] as $p) {
        if (!$p['left'] && $p['stack'] > 0) { $n++; }
    }
    return $n;
}

// Убрать со стола прошлую раздачу: ушедших — с мест, карты и ставки — долой.
function pk_sweep(array $g): array {
    $g['players'] = array_values(array_filter($g['players'], function (array $p): bool { return !$p['left']; }));
    foreach ($g['players'] as $k => $p) {
        $g['players'][$k] = ['bet' => 0, 'put' => 0, 'hole' => [], 'in' => false, 'fold' => false, 'acted' => false, 'last' => ''] + $p;
    }
    $g['st'] = ['btn' => $g['st']['btn'], 'at' => $g['st']['at']] + pk_blank_state();
    return $g;
}

function pk_deal(array $g, callable $rand, int $ms): array {
    $g = pk_sweep($g);
    foreach ($g['players'] as $k => $p) {
        if ($p['stack'] === 0) { $g['players'][$k]['skip']++; }
    }
    $gone = array_filter($g['players'], function (array $p): bool { return $p['skip'] >= CM_POKER_SKIP; });
    foreach ($gone as $p) { $g = pk_remove($g, $p['id'], 'bust', $ms); }
    if ($g['phase'] === 'done') { return $g; }
    if (pk_ready_count($g) < 2) { return pk_wait($g, 'idle', $ms); }

    $ready = array_values(array_filter(pk_around($g, $g['st']['btn'] < 0 ? 0 : $g['st']['btn']),
        function (int $k) use ($g): bool { return $g['players'][$k]['stack'] > 0; }));
    $n = count($ready);
    $first = $g['st']['btn'] < 0 ? (int)$rand(0, $n - 1) : 0;
    $order = [];
    for ($i = 1; $i <= $n; $i++) { $order[] = $ready[($first + $i) % $n]; }
    $btn = $order[$n - 1];
    if ($n === 2) { $order = [$btn, $order[0]]; }   // вдвоём малый блайнд — у дилера

    $cards = pk_deck();
    for ($i = count($cards) - 1; $i > 0; $i--) {
        $j = (int)$rand(0, $i);
        [$cards[$i], $cards[$j]] = [$cards[$j], $cards[$i]];
    }
    foreach ($order as $k) { $g['players'][$k]['in'] = true; }
    for ($r = 0; $r < 2; $r++) {
        foreach ($order as $k) { $g['players'][$k]['hole'][] = array_pop($cards); }
    }
    [$sb, $bb] = CM_POKER_BUYS[$g['buy']];
    $g['hand']++;
    $g['st']['deck'] = $cards;
    $g['st']['btn'] = $g['players'][$btn]['seat'];
    $g['st']['bet'] = $bb;
    $g['st']['raise'] = $bb;
    $g = pk_log($g, ['t' => 'deal', 'hand' => $g['hand'], 'btn' => $g['players'][$btn]['id']]);
    foreach ([[$order[0], $sb, 'sb'], [$order[1], $bb, 'bb']] as [$k, $sum, $kind]) {
        $g = pk_put($g, $k, $sum);
        $g['players'][$k]['last'] = $kind;
        $g = pk_log($g, ['t' => 'blind', 'by' => $g['players'][$k]['id'], 'sum' => $g['players'][$k]['bet'], 'kind' => $kind]);
    }
    return pk_go($g, $g['players'][$order[1]]['seat'], $ms);
}

// Чей ход после места $seat; ходить некому — круг ставок закрыт.
function pk_go(array $g, int $seat, int $ms): array {
    if (count(pk_live_list($g)) < 2) { return pk_finish($g, false, 0, $ms); }
    foreach (pk_around($g, $seat) as $k) {
        if (!pk_needs($g, $k)) { continue; }
        $g['st']['turn'] = $g['players'][$k]['id'];
        $g['st']['at']++;
        return pk_wait($g, 'turn', $ms);
    }
    return pk_street($g, $ms);
}

// Вернуть остаток ставки, на который никто не ответил.
function pk_uncalled(array $g): array {
    $top = -1;
    $max = 0;
    $second = 0;
    foreach ($g['players'] as $k => $p) {
        if ($p['put'] > $max) {
            $second = $max;
            $max = $p['put'];
            $top = $k;
        } else {
            $second = max($second, $p['put']);
        }
    }
    $back = $max - $second;
    if ($top < 0 || $back <= 0 || !pk_live($g['players'][$top])) { return $g; }
    $g['players'][$top]['put'] -= $back;
    $g['players'][$top]['bet'] = max(0, $g['players'][$top]['bet'] - $back);
    $g['players'][$top]['stack'] += $back;
    return pk_log($g, ['t' => 'back', 'by' => $g['players'][$top]['id'], 'sum' => $back]);
}

// Круг ставок закрыт: следующая улица, а если ставить больше некому — все
// оставшиеся карты разом и вскрытие.
function pk_street(array $g, int $ms): array {
    $g = pk_uncalled($g);
    foreach ($g['players'] as $k => $p) {
        $g['players'][$k]['bet'] = 0;
        $g['players'][$k]['acted'] = false;
        $g['players'][$k]['last'] = '';
    }
    $g['st']['bet'] = 0;
    $g['st']['raise'] = CM_POKER_BUYS[$g['buy']][1];
    $rich = 0;
    foreach (pk_live_list($g) as $k) {
        if ($g['players'][$k]['stack'] > 0) { $rich++; }
    }
    $run = 0;
    while ($g['st']['street'] < 3) {
        $new = [];
        for ($i = $g['st']['street'] === 0 ? 3 : 1; $i > 0; $i--) { $new[] = array_pop($g['st']['deck']); }
        $g['st']['street']++;
        $g['st']['board'] = array_merge($g['st']['board'], $new);
        $g = pk_log($g, ['t' => 'street', 'street' => $g['st']['street'], 'cards' => $new]);
        if ($rich > 1) { return pk_go($g, $g['st']['btn'], $ms); }
        $run++;
    }
    return pk_finish($g, true, $run, $ms);
}

/**
 * Банки раздачи: [[сумма, [номера претендентов]], …] от основного к побочным.
 * Уровни — вложенное теми, кто не сбросил; вложенное сбросившими сверх
 * верхнего уровня уходит в последний банк.
 */
function pk_pots(array $g): array {
    $live = pk_live_list($g);
    $levels = [];
    foreach ($live as $k) { $levels[$g['players'][$k]['put']] = true; }
    $levels = array_keys($levels);
    sort($levels);
    $out = [];
    $prev = 0;
    foreach ($levels as $i => $lv) {
        $cap = $i === count($levels) - 1 ? PHP_INT_MAX : $lv;
        $sum = 0;
        foreach ($g['players'] as $p) { $sum += max(0, min($p['put'], $cap) - $prev); }
        $ids = array_values(array_filter($live, function (int $k) use ($g, $lv): bool { return $g['players'][$k]['put'] >= $lv; }));
        if ($sum > 0) { $out[] = [$sum, $ids]; }
        $prev = $lv;
    }
    return $out;
}

// Конец раздачи: $show — вскрытие, иначе банк забирает последний оставшийся.
function pk_finish(array $g, bool $show, int $run, int $ms): array {
    $g = pk_uncalled($g);
    $live = pk_live_list($g);
    $best = [];
    if ($show) {
        foreach ($live as $k) { $best[$k] = pk_best(array_merge($g['players'][$k]['hole'], $g['st']['board'])); }
    }
    $win = [];
    $pots = [];
    foreach ($show ? pk_pots($g) : [[array_sum(array_column($g['players'], 'put')), $live]] as [$sum, $who]) {
        if ($show) {
            $top = null;
            foreach ($who as $k) {
                if ($top === null || ($best[$k]['v'] <=> $top) > 0) { $top = $best[$k]['v']; }
            }
            $who = array_values(array_filter($who, function (int $k) use ($best, $top): bool { return $best[$k]['v'] === $top; }));
        }
        $n = count($who);
        $rest = $sum % $n;
        $ids = [];
        foreach (pk_around($g, $g['st']['btn']) as $k) {
            if (!in_array($k, $who, true)) { continue; }
            $part = intdiv($sum, $n) + ($rest > 0 ? 1 : 0);
            $rest--;
            $g['players'][$k]['stack'] += $part;
            $id = $g['players'][$k]['id'];
            $win[$id] = ($win[$id] ?? 0) + $part;
            $ids[] = $id;
        }
        $pots[] = ['sum' => $sum, 'ids' => $ids];
    }
    foreach ($g['players'] as $k => $p) { $g['players'][$k]['bet'] = 0; }
    $g['st']['bet'] = 0;
    $g['st']['deck'] = [];
    $g['st']['res'] = ['show' => $show, 'run' => $run, 'pots' => $pots,
                       'win' => array_map(function (int $id) use ($win): array { return ['id' => $id, 'sum' => $win[$id]]; }, array_keys($win))];
    $g = pk_log($g, ['t' => 'win', 'show' => $show, 'win' => $g['st']['res']['win']]);
    return pk_wait($g, 'show', $ms, $run * CM_POKER_RUN_MS);
}

// --------------------------------------------------------------------------
//  Встать из-за стола, закрыть стол
// --------------------------------------------------------------------------

function pk_close(array $g, string $why, int $ms): array {
    foreach ($g['players'] as $k => $p) { $g = pk_cash_out($g, $k); }
    $g['phase'] = 'done';
    $g['phase_at'] = $ms;
    $g['due_at'] = 0;
    $g['why'] = $why;
    $g['st']['wait'] = '';
    $g['st']['turn'] = 0;
    $g['st']['deck'] = [];
    return pk_log($g, ['t' => 'close', 'why' => $why]);
}

/**
 * Игрок $uid встаёт ($why: gave — сам, late — два пропуска, bust — фишек нет).
 * Фишки — в кошелёк; посреди раздачи это пас, а место свободно с её концом.
 * Ушёл создатель — его роль у следующего; ушли все — стол закрыт.
 */
function pk_remove(array $g, int $uid, string $why, int $ms): array {
    $k = pk_seat($g, $uid);
    $p = $g['players'][$k];
    $turn = $g['st']['turn'] === $uid;
    $hand = $g['st']['wait'] === 'turn' && $p['in'];
    $g = pk_cash_out($g, $k);
    $g = pk_log($g, ['t' => 'up', 'by' => $uid, 'name' => $p['name'], 'why' => $why]);
    if ($hand) {
        $g['players'][$k] = ['fold' => true, 'left' => true, 'last' => 'left'] + $g['players'][$k];
    } else {
        array_splice($g['players'], $k, 1);
    }
    if ($hand && !$p['fold']) {
        $t = $turn ? -1 : pk_seat($g, $g['st']['turn']);
        if (count(pk_live_list($g)) < 2) {
            $g = pk_finish($g, false, 0, $ms);
        } elseif ($turn) {
            $g = pk_go($g, $p['seat'], $ms);
        } elseif ($t >= 0 && !pk_needs($g, $t)) {
            $g = pk_go($g, $g['players'][$t]['seat'], $ms);
        }
    }
    $here = array_values(array_filter($g['players'], function (array $x): bool { return !$x['left']; }));
    if (!$here) { return pk_close($g, 'empty', $ms); }
    if ($g['host_id'] === $uid) { $g['host_id'] = $here[0]['id']; }
    return $g;
}

// --------------------------------------------------------------------------
//  Время
// --------------------------------------------------------------------------

function pk_timeout(array $g, callable $rand): array {
    $ms = $g['due_at'];
    if ($g['st']['wait'] === 'idle') { return pk_close($g, 'idle', $ms); }
    if ($g['st']['wait'] !== 'turn') { return pk_deal($g, $rand, $ms); }
    $uid = $g['st']['turn'];
    $k = pk_seat($g, $uid);
    $g['players'][$k]['late']++;
    if ($g['players'][$k]['late'] >= CM_POKER_LATE) { return pk_remove($g, $uid, 'late', $ms); }
    $act = $g['players'][$k]['bet'] >= pk_price($g, $k) ? 'check' : 'fold';
    return pk_act($g, $k, $act, 0, true, $ms);
}

// Шаг по времени: истёкшие сроки — по порядку, каждый следующий считается от
// прошлого. null — менять нечего.
function pk_advance(array $g, int $nowMs, callable $rand): ?array {
    $changed = false;
    for ($i = 0; $i < 500 && $g['phase'] !== 'done' && $g['due_at'] > 0 && $nowMs >= $g['due_at']; $i++) {
        $g = $g['phase'] === 'lobby' ? pk_close($g, 'lobby', $g['due_at']) : pk_timeout($g, $rand);
        $changed = true;
    }
    return $changed ? $g : null;
}

// --------------------------------------------------------------------------
//  Действия
// --------------------------------------------------------------------------

// Ход игрока $k: fold, check, call или raise — поднять ставку до $to (всё, что
// есть, если $to больше). Проверки — в pk_move.
function pk_act(array $g, int $k, string $act, int $to, bool $auto, int $ms): array {
    $p = $g['players'][$k];
    if ($act === 'fold') {
        $g['players'][$k]['fold'] = true;
    } elseif ($act === 'call') {
        $g = pk_put($g, $k, pk_price($g, $k) - $p['bet']);
    } elseif ($act === 'raise') {
        $to = min($to, $p['bet'] + $p['stack']);
        $up = $to - $g['st']['bet'];
        $g = pk_put($g, $k, $to - $p['bet']);
        if ($up >= $g['st']['raise']) {
            $g['st']['raise'] = $up;
            foreach ($g['players'] as $i => $x) { $g['players'][$i]['acted'] = false; }
        }
        $act = $g['st']['bet'] === 0 ? 'bet' : 'raise';
        $g['st']['bet'] = $to;
    }
    $g['players'][$k]['acted'] = true;
    $sum = $g['players'][$k]['put'] - $p['put'];
    if ($sum > 0 && $g['players'][$k]['stack'] === 0) { $act = 'allin'; }
    $g['players'][$k]['last'] = $act;
    if (!$auto) { $g['players'][$k]['late'] = 0; }
    $g = pk_log($g, ['t' => 'act', 'by' => $p['id'], 'a' => $act, 'sum' => $sum, 'to' => $g['players'][$k]['bet'], 'auto' => $auto]);
    return pk_go($g, $p['seat'], $ms);
}

// Ход из запроса: [ошибка, игра или null].
function pk_move(array $g, int $k, string $act, array $body, int $ms): array {
    $st = $g['st'];
    $p = $g['players'][$k];
    if ($st['wait'] !== 'turn' || $st['turn'] !== $p['id'] || ($body['at'] ?? null) !== $st['at']) { return ['turn', null]; }
    $price = pk_price($g, $k);
    $all = $p['bet'] + $p['stack'];
    if ($act === 'check' && $p['bet'] < $price) { return ['rule', null]; }
    if ($act === 'call' && $p['bet'] >= $price) { return ['rule', null]; }
    $to = 0;
    if ($act === 'raise' || $act === 'allin') {
        $to = $act === 'allin' ? $all : ($body['to'] ?? null);
        if (!is_int($to) || $to > $all) { return ['rule', null]; }
        if ($act === 'allin' && $all <= $price) {
            $act = 'call';
        } else {
            if (!pk_may_raise($g, $k) || $to <= $st['bet']) { return ['rule', null]; }
            if ($to < $st['bet'] + $st['raise'] && $to < $all) { return ['rule', null]; }
            $act = 'raise';
        }
    }
    return ['', pk_act($g, $k, $act, $to, false, $ms)];
}

/**
 * Действие из мини-приложения. $body — тело запроса (act, at, to, rules),
 * $user — человек из initData, $purse — кошельки (человек → монеты) для тех
 * действий, где платят. Ответ — [ошибка, игра или null — менять нечего].
 * Бывает и то и другое: у кого на старте не хватило монет, тот встаёт, а
 * начинать может оказаться не с кем.
 */
function pk_apply(array $g, array $user, array $body, int $nowMs, callable $rand, array $purse = []): array {
    $uid = (int)($user['id'] ?? 0);
    $act = is_string($body['act'] ?? null) ? $body['act'] : '';
    if ($g['phase'] === 'done') { return ['over', null]; }
    $k = pk_seat($g, $uid);
    $lobby = $g['phase'] === 'lobby';
    if ($act === 'join') {
        if ($k >= 0) { return $g['players'][$k]['left'] ? ['wait', null] : ['', null]; }
        $seat = pk_free_seat($g);
        if ($seat < 0) { return ['full', null]; }
        if (pk_purse($g, $purse, $uid) < $g['buy']) { return ['poor', null]; }
        $u = (string)($user['username'] ?? '');
        $g['players'][] = pk_new_player($uid, cm_display_name($user), preg_match('~^[A-Za-z]\w{3,31}\z~', $u) ? $u : '', $seat);
        $g = pk_sorted($g);
        $g = pk_log($g, ['t' => 'join', 'by' => $uid]);
        if ($lobby) { return ['', $g]; }
        $g = pk_buy_in($g, pk_seat($g, $uid));
        return ['', pk_wake($g, $nowMs)];
    }
    if ($act === 'leave') {
        if ($k < 0 || $g['players'][$k]['left']) { return ['player', null]; }
        if ($lobby && $uid === $g['host_id']) { return ['', pk_close($g, 'host', $nowMs)]; }
        return ['', pk_remove($g, $uid, 'gave', $nowMs)];
    }
    if ($act === 'rules' || $act === 'start') {
        if (!$lobby) { return ['phase', null]; }
        if ($uid !== $g['host_id']) { return ['host', null]; }
        if ($act === 'rules') {
            $buy = $body['rules']['buy'] ?? null;
            if (!is_int($buy) || !isset(CM_POKER_BUYS[$buy])) { return ['rule', null]; }
            if ($buy === $g['buy']) { return ['', null]; }
            $g['buy'] = $buy;
            return ['', $g];
        }
        return pk_start($g, $purse, $rand, $nowMs);
    }
    if ($act === 'rebuy') {
        if ($lobby) { return ['phase', null]; }
        if ($k < 0 || $g['players'][$k]['left']) { return ['player', null]; }
        $p = $g['players'][$k];
        if ($p['stack'] > 0 || ($g['st']['wait'] === 'turn' && pk_live($p))) { return ['rule', null]; }
        if (pk_purse($g, $purse, $uid) < $g['buy']) { return ['poor', null]; }
        $g = pk_buy_in($g, $k);
        $g = pk_log($g, ['t' => 'rebuy', 'by' => $uid]);
        return ['', pk_wake($g, $nowMs)];
    }
    if (!in_array($act, ['fold', 'check', 'call', 'raise', 'allin'], true) || $lobby) { return ['phase', null]; }
    if ($k < 0) { return ['player', null]; }
    return pk_move($g, $k, $act, $body, $nowMs);
}

// Стол ждал игроков, и их снова хватает — скоро раздача.
function pk_wake(array $g, int $ms): array {
    return $g['st']['wait'] === 'idle' && pk_ready_count($g) >= 2 ? pk_wait($g, 'soon', $ms) : $g;
}

function pk_start(array $g, array $purse, callable $rand, int $ms): array {
    if (count($g['players']) < 2) { return ['few', null]; }
    if (pk_purse($g, $purse, $g['host_id']) < $g['buy']) { return ['poor', null]; }
    foreach (array_column($g['players'], 'id') as $id) {
        if (pk_purse($g, $purse, $id) < $g['buy']) { $g = pk_remove($g, $id, 'poor', $ms); }
    }
    if (count($g['players']) < 2) { return ['few', $g]; }
    foreach ($g['players'] as $k => $p) { $g = pk_buy_in($g, $k); }
    $g['phase'] = 'play';
    $g['phase_at'] = $ms;
    $g = pk_log($g, ['t' => 'start', 'ids' => array_column($g['players'], 'id')]);
    return ['', pk_deal($g, $rand, $ms)];
}

// --------------------------------------------------------------------------
//  Хранение
// --------------------------------------------------------------------------

function cm_poker_ready(PDO $pdo): bool {
    try {
        $pdo->query('SELECT 1 FROM cm_poker LIMIT 1');
        return cm_ready_coins($pdo);
    } catch (PDOException $e) {
        return false;
    }
}

// Опрос, когда за столом ничего не поменялось: тот же rev и срок не вышел.
// Тогда мини-приложению хватает короткого ответа.
function cm_poker_same(PDO $pdo, int $id, int $rev, int $nowMs): bool {
    $st = $pdo->prepare('SELECT rev, due_at FROM cm_poker WHERE id = :id');
    $st->execute([':id' => $id]);
    $r = $st->fetch(PDO::FETCH_ASSOC);
    if (!$r || (int)$r['rev'] !== $rev) { return false; }
    $due = (int)$r['due_at'];
    return $due === 0 || $due > $nowMs;
}

function cm_poker_get(PDO $pdo, int $id): ?array {
    $st = $pdo->prepare('SELECT * FROM cm_poker WHERE id = :id');
    $st->execute([':id' => $id]);
    $r = $st->fetch(PDO::FETCH_ASSOC);
    if (!$r) { return null; }
    $s = cm_mafia_decode((string)$r['state']);
    $tot = [];
    foreach ((array)($s['tot'] ?? []) as $uid => $t) {
        $tot[(int)$uid] = ['name' => (string)$t['name'], 'in' => (int)$t['in'], 'out' => (int)$t['out']];
    }
    $g = ['id' => (int)$r['id'], 'chat_id' => (int)$r['chat_id'], 'host_id' => (int)$r['host_id'], 'msg_id' => (int)$r['msg_id'],
          'phase' => (string)$r['phase'], 'hand' => (int)$r['hand_no'], 'phase_at' => (int)$r['phase_at'],
          'due_at' => (int)$r['due_at'], 'buy' => (int)$r['buy'], 'why' => (string)$r['why'], 'rev' => (int)$r['rev'],
          'created_at' => (int)$r['created_at'], 'seq' => (int)($s['seq'] ?? 0), 'tot' => $tot, 'pay' => [],
          'st' => array_intersect_key($s, pk_blank_state()) + pk_blank_state(),
          'players' => [], 'log' => cm_mafia_decode((string)$r['log'])];
    foreach (cm_mafia_decode((string)$r['players']) as $p) {
        $g['players'][] = $p + pk_new_player((int)$p['id'], (string)$p['name'], '', (int)$p['seat']);
    }
    return $g;
}

// Незакрытый стол создателя $hostId в чате; null — нет.
function cm_poker_open(PDO $pdo, int $chatId, int $hostId): ?array {
    $st = $pdo->prepare("SELECT id FROM cm_poker WHERE chat_id = :c AND host_id = :h AND phase <> 'done' ORDER BY id DESC LIMIT 1");
    $st->execute([':c' => $chatId, ':h' => $hostId]);
    $id = $st->fetchColumn();
    return $id !== false ? cm_poker_get($pdo, (int)$id) : null;
}

function cm_poker_state_json(array $g): string {
    return cm_mafia_json(['seq' => $g['seq'], 'tot' => $g['tot'] ? $g['tot'] : new stdClass()] + $g['st']);
}

/**
 * Записать $new поверх $old и провести монеты $new['pay'] — вместе или никак.
 * false — стол успели поменять, монет уже не хватает или база сняла
 * транзакцию из-за взаимной блокировки: вызвавший читает всё заново.
 * Кошельки — по возрастанию номера, чтобы два стола не ждали друг друга.
 */
function cm_poker_save(PDO $pdo, array $old, array $new): bool {
    $pay = array_filter($new['pay']);
    ksort($pay);
    $pdo->beginTransaction();
    try {
        $st = $pdo->prepare('UPDATE cm_poker SET host_id = :h, phase = :ph, hand_no = :hn, phase_at = :pa, due_at = :d, buy = :b,
            players = :p, state = :s, log = :l, why = :y, rev = :nrev WHERE id = :id AND rev = :rev');
        $st->execute([':h' => $new['host_id'], ':ph' => $new['phase'], ':hn' => $new['hand'], ':pa' => $new['phase_at'],
                      ':d' => $new['due_at'], ':b' => $new['buy'], ':p' => cm_mafia_json($new['players']),
                      ':s' => cm_poker_state_json($new), ':l' => cm_mafia_json($new['log']), ':y' => $new['why'],
                      ':nrev' => $old['rev'] + 1, ':id' => $old['id'], ':rev' => $old['rev']]);
        $ok = $st->rowCount() > 0;
        foreach ($pay as $uid => $sum) {
            if (!$ok) { break; }
            if ($sum < 0) {
                $st = $pdo->prepare('UPDATE cm_coins SET coins = coins - :c WHERE user_id = :u AND coins >= :c2');
                $st->execute([':c' => -$sum, ':c2' => -$sum, ':u' => $uid]);
                $ok = $st->rowCount() > 0;
                continue;
            }
            $st = $pdo->prepare('UPDATE cm_coins SET coins = coins + :c WHERE user_id = :u');
            $st->execute([':c' => $sum, ':u' => $uid]);
            if ($st->rowCount() === 0) {
                $pdo->prepare('INSERT INTO cm_coins (user_id, coins, farms, farm_at) VALUES (:u, :c, 0, 0)')
                    ->execute([':u' => $uid, ':c' => $sum]);
            }
        }
        if ($ok) { $pdo->commit(); } else { $pdo->rollBack(); }
        return $ok;
    } catch (PDOException $e) {
        if ($pdo->inTransaction()) { $pdo->rollBack(); }
        if (in_array((int)($e->errorInfo[1] ?? 0), [1205, 1213], true)) { return false; }
        throw $e;
    }
}

function cm_poker_purses(PDO $pdo, array $ids): array {
    $out = [];
    foreach (array_unique($ids) as $id) { $out[$id] = cm_coins_get($pdo, (int)$id)['coins']; }
    return $out;
}

// Итог каждого за столом: [[id, name, net], …], сначала выигравшие больше.
function cm_poker_nets(array $g): array {
    $out = [];
    foreach ($g['tot'] as $id => $t) { $out[] = ['id' => $id, 'name' => $t['name'], 'net' => $t['out'] - $t['in']]; }
    usort($out, function (array $a, array $b): int { return [$b['net'], $a['id']] <=> [$a['net'], $b['id']]; });
    return $out;
}

/**
 * Изменить стол $id: шаг по времени, действие $body человека $user (null —
 * только опрос). Пишется, только если что-то поменялось; столкновение с
 * другим запросом — до 4 повторов. Ответ — [ошибка, игра, новые события];
 * ошибка 'none' — стола нет, 'busy' — не удалось записать.
 */
function cm_poker_do(PDO $pdo, int $id, ?array $user, ?array $body, int $nowMs, ?callable $rand = null): array {
    $rand = $rand ?? function (int $min, int $max): int { return random_int($min, $max); };
    for ($try = 0; $try < 4; $try++) {
        $g = cm_poker_get($pdo, $id);
        if ($g === null) { return ['none', null, []]; }
        $n = pk_advance($g, $nowMs, $rand);
        $changed = $n !== null;
        $n = $n ?? $g;
        $err = '';
        if ($user !== null && $body !== null) {
            $purse = [];
            if (in_array($body['act'] ?? null, ['join', 'start', 'rebuy'], true)) {
                $purse = cm_poker_purses($pdo, array_merge([(int)($user['id'] ?? 0)], array_column($n['players'], 'id')));
            }
            [$err, $b] = pk_apply($n, $user, $body, $nowMs, $rand, $purse);
            if ($b !== null) {
                $n = $b;
                $changed = true;
            }
        }
        if (!$changed) { return [$err, $g, []]; }
        if (!cm_poker_save($pdo, $g, $n)) { continue; }
        $n = cm_poker_get($pdo, $id);
        $events = array_values(array_filter($n['log'], function (array $e) use ($g): bool { return (int)$e['n'] > $g['seq']; }));
        if ($g['phase'] !== 'done' && $n['phase'] === 'done') {
            foreach (cm_poker_nets($n) as $t) {
                cm_game_score($pdo, $n['chat_id'], $t['id'], 'poker', $t['net'] > 0 ? 'wins' : ($t['net'] < 0 ? 'losses' : 'draws'));
            }
        }
        return [$err, $n, $events];
    }
    return ['busy', cm_poker_get($pdo, $id), []];
}

// --------------------------------------------------------------------------
//  Стол глазами спрашивающего — контракт мини-приложения (js/tg-poker.js)
// --------------------------------------------------------------------------

function cm_poker_best_view(?array $b): ?array {
    if ($b === null) { return null; }
    return ['cat' => $b['cat'], 'ranks' => array_values(array_filter(array_slice($b['v'], 1))), 'cards' => $b['cards']];
}

function cm_poker_view(array $g, int $uid, int $nowMs, int $purse): array {
    $k = pk_seat($g, $uid);
    $st = $g['st'];
    $play = $g['phase'] === 'play';
    $open = $play && $st['res'] !== null && $st['res']['show'];
    $players = [];
    foreach ($g['players'] as $p) {
        $face = $open && pk_live($p);
        $players[] = ['id' => $p['id'], 'name' => $p['name'], 'username' => $p['u'] !== '' ? $p['u'] : null, 'seat' => $p['seat'],
                      'stack' => $p['stack'], 'bet' => $p['bet'], 'in' => $p['in'], 'cards' => $p['in'] && !$p['fold'] ? count($p['hole']) : 0,
                      'fold' => $p['fold'], 'allin' => pk_live($p) && $p['stack'] === 0, 'left' => $p['left'], 'last' => $p['last'],
                      'late' => $p['late'], 'hole' => $face ? $p['hole'] : null,
                      'best' => $face ? cm_poker_best_view(pk_best(array_merge($p['hole'], $st['board']))) : null];
    }
    $me = null;
    if ($k >= 0 && !$g['players'][$k]['left']) {
        $p = $g['players'][$k];
        $can = null;
        if ($play && $st['wait'] === 'turn' && $st['turn'] === $uid) {
            $need = pk_price($g, $k) - $p['bet'];
            $all = $p['bet'] + $p['stack'];
            $can = ['call' => min($need, $p['stack']), 'check' => $need <= 0, 'raise' => pk_may_raise($g, $k),
                    'min' => min($all, $st['bet'] + $st['raise']), 'max' => $all];
        }
        $me = ['id' => $uid, 'seat' => $p['seat'], 'hole' => $p['hole'], 'at' => $st['at'], 'can' => $can,
               'best' => $p['hole'] && !$p['fold'] ? cm_poker_best_view(pk_best(array_merge($p['hole'], $st['board']))) : null];
    }
    [$sb, $bb] = CM_POKER_BUYS[$g['buy']];
    $wait = $play && $st['wait'] !== '' ? $st['wait'] : null;
    $span = $g['phase'] === 'lobby' ? CM_POKER_SPAN['lobby'] * 1000 : ($wait !== null ? CM_POKER_SPAN[$wait] * 1000 : 0);
    $view = [
        'ok' => true, 'id' => $g['id'], 'rev' => $g['rev'], 'now' => $nowMs, 'phase' => $g['phase'], 'hand' => $g['hand'],
        'due' => $g['due_at'] > 0 ? $g['due_at'] : null, 'span' => $span, 'wait' => $wait, 'host' => $g['host_id'],
        'buy' => $g['buy'], 'sb' => $sb, 'bb' => $bb, 'buys' => array_keys(CM_POKER_BUYS), 'seats' => CM_POKER_SEATS,
        'purse' => $purse, 'players' => $players, 'me' => $me,
        'btn' => $play && $st['btn'] >= 0 ? $st['btn'] : null, 'turn' => $wait === 'turn' ? $st['turn'] : null,
        'board' => $st['board'], 'pot' => array_sum(array_column($g['players'], 'put')), 'bet' => $st['bet'],
        'res' => $play ? $st['res'] : null, 'seq' => $g['seq'], 'log' => array_slice($g['log'], -CM_POKER_LOG),
        'why' => $g['why'] !== '' ? $g['why'] : null,
    ];
    if ($g['phase'] === 'done') { $view['nets'] = $g['hand'] > 0 ? cm_poker_nets($g) : []; }
    return $view;
}

// --------------------------------------------------------------------------
//  Сообщения в группе
// --------------------------------------------------------------------------

function cm_poker_buttons(string $bot, int $id, string $key): array {
    return [[['text' => cm_t($key), 'url' => 'https://t.me/' . ltrim($bot, '@') . '?startapp=pk' . $id]]];
}

function cm_poker_play_text(array $g): string {
    $names = [];
    foreach ($g['players'] as $p) { $names[] = cm_who($p['id'], $p['name']); }
    [$sb, $bb] = CM_POKER_BUYS[$g['buy']];
    return cm_t('poker_play', ['list' => implode(', ', $names), 'buy' => cm_coins_text($g['buy']), 'sb' => $sb, 'bb' => $bb]);
}

// Итог стола: сколько раздач и кто сколько выиграл или проиграл.
function cm_poker_result_text(array $g): string {
    $lines = [];
    foreach (cm_poker_nets($g) as $t) {
        $n = abs($t['net']);
        $lines[] = cm_t('poker_net', ['who' => cm_who($t['id'], $t['name']),
            'net' => $t['net'] === 0 ? cm_t('poker_even') : ($t['net'] > 0 ? '+' : '−') . cm_coins_text($n)]);
    }
    return cm_t('poker_over', ['n' => $g['hand']]) . "\n" . implode("\n", $lines);
}

/**
 * События $events (только что записанные) — в группу: начало — правка
 * сообщения стола, закрытие — итог новым сообщением и правка. Сами раздачи в
 * группу не пишутся. Бота в чате больше нет — молча.
 */
function cm_poker_announce(PDO $pdo, array $cfg, callable $send, array $g, array $events, int $now): void {
    $types = array_column($events, 't');
    $over = in_array('close', $types, true);
    if (!$over && !in_array('start', $types, true)) { return; }
    $ctx = cm_tick_ctx($pdo, $cfg, $send, $g['chat_id'], $now);
    if ($ctx === null || $ctx['bot'] === '') { return; }
    $bot = (string)$ctx['bot'];
    if (!$over) {
        cm_edit($ctx, $g['msg_id'], cm_poker_play_text($g), cm_poker_buttons($bot, $g['id'], 'poker_btn_open'));
        return;
    }
    if ($g['hand'] === 0) {
        cm_edit($ctx, $g['msg_id'], cm_t('poker_closed_lobby'), []);
        return;
    }
    $text = cm_poker_result_text($g);
    $btn = cm_poker_buttons($bot, $g['id'], 'poker_btn_view');
    cm_say($ctx, $g['chat_id'], $text, ['buttons' => $btn]);
    cm_edit($ctx, $g['msg_id'], $text, $btn);
}

// Из cm_games_tick раз в минуту: столы, где вышел срок, а в мини-приложении
// никто не сидит. Сколько сдвинуто.
function cm_poker_tick(PDO $pdo, array $cfg, callable $send, int $now): int {
    if (!cm_poker_ready($pdo)) { return 0; }
    $st = $pdo->prepare("SELECT id FROM cm_poker WHERE phase <> 'done' AND due_at > 0 AND due_at <= :ms ORDER BY id LIMIT 50");
    $st->execute([':ms' => $now * 1000]);
    $n = 0;
    foreach ($st->fetchAll(PDO::FETCH_COLUMN) as $id) {
        [, $g, $events] = cm_poker_do($pdo, (int)$id, null, null, $now * 1000);
        if ($g === null || !$events) { continue; }
        cm_poker_announce($pdo, $cfg, $send, $g, $events, $now);
        $n++;
    }
    return $n;
}

// --------------------------------------------------------------------------
//  Команды
// --------------------------------------------------------------------------

// «покер» / «/poker» в группе — стол с кнопкой. У создателя уже есть
// незакрытый стол — кнопка на него (сначала шаг по времени: лобби могло
// истечь). Не хватает и на самый дешёвый вход — подсказка про ферму.
function cm_cmd_poker(array $ctx, array $cmd): void {
    if (!cm_need3($ctx)) { return; }
    $pdo = $ctx['pdo'];
    if (!cm_poker_ready($pdo)) {
        cm_reply($ctx, cm_t('not_ready2'));
        return;
    }
    $bot = (string)$ctx['bot'];
    if (!preg_match('/^[A-Za-z0-9_]{3,64}\z/', $bot)) {
        cm_reply($ctx, cm_t('poker_no_bot'));
        return;
    }
    $me = (int)$ctx['actor'];
    $chatId = (int)$ctx['chat']['chat_id'];
    $nowMs = (int)$ctx['now'] * 1000;
    $open = cm_poker_open($pdo, $chatId, $me);
    if ($open !== null) {
        [, $g, $events] = cm_poker_do($pdo, $open['id'], null, null, $nowMs);
        if ($g !== null && $events) { cm_poker_announce($pdo, $ctx['cfg'], $ctx['send'], $g, $events, (int)$ctx['now']); }
        if ($g !== null && $g['phase'] !== 'done' && $g['host_id'] === $me) {
            cm_reply($ctx, cm_t('poker_busy'), true, ['buttons' => cm_poker_buttons($bot, $g['id'], 'poker_btn_room')]);
            return;
        }
    }
    $coins = cm_coins_get($pdo, $me)['coins'];
    $min = min(array_keys(CM_POKER_BUYS));
    if ($coins < $min) {
        cm_reply($ctx, cm_t('poker_poor', ['min' => cm_coins_text($min), 'coins' => cm_coins_text($coins)]));
        return;
    }
    $from = is_array($ctx['msg']['from'] ?? null) ? $ctx['msg']['from'] : ['id' => $me];
    $u = (string)($from['username'] ?? '');
    $host = pk_new_player($me, cm_display_name($from), preg_match('~^[A-Za-z]\w{3,31}\z~', $u) ? $u : '', CM_POKER_SIT[0]);
    $pdo->prepare("INSERT INTO cm_poker (chat_id, host_id, msg_id, phase, hand_no, phase_at, due_at, buy, players, state, log, why, rev, created_at)
                   VALUES (:c, :h, 0, 'lobby', 0, :pa, :d, :b, :p, :s, '[]', '', 0, :n)")
        ->execute([':c' => $chatId, ':h' => $me, ':pa' => $nowMs, ':d' => $nowMs + CM_POKER_SPAN['lobby'] * 1000,
                   ':b' => $coins >= CM_POKER_BUY ? CM_POKER_BUY : $min, ':p' => cm_mafia_json([$host]),
                   ':s' => cm_mafia_json(['seq' => 0] + pk_blank_state()), ':n' => (int)$ctx['now']]);
    $id = (int)$pdo->lastInsertId();
    $mid = cm_reply($ctx, cm_t('poker_room', ['host' => cm_who($me, $host['name'])]), false,
        ['buttons' => cm_poker_buttons($bot, $id, 'poker_btn_room')]);
    if ($mid <= 0) {
        $pdo->prepare("DELETE FROM cm_poker WHERE id = :id AND phase = 'lobby'")->execute([':id' => $id]);
        return;
    }
    $pdo->prepare('UPDATE cm_poker SET msg_id = :m WHERE id = :id')->execute([':m' => $mid, ':id' => $id]);
}

// «топ покер» — у кого больше столов с выигрышем.
function cm_cmd_poker_top(array $ctx, array $cmd): void {
    if (!cm_need3($ctx)) { return; }
    cm_game_top($ctx, 'poker', 'poker_top_head', 'poker_top_empty', true);
}
