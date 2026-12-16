<?php
// «Дурак» (просьба владельца 16.12.2026: «Давай делать карточные игры,
// первым делом Дурака. Человек пишет дурак, появляется комната. Создатель
// комнаты прежде чем начать партию может выбрать правила…»). Колода —
// «пиратская», правила и комната одобрены владельцем; спека с контрактом —
// docs/superpowers/specs/2026-12-16-tg-durak-design.md.
//
// «дурак» в группе → сообщение комнаты с кнопкой t.me/<бот>?startapp=dk<id>
// (tg-app.php → js/tg-durak.js, запросы — api/cm_durak.php). Лобби 15 мин:
// садятся 2–6 (колодой 52 — до 8), создатель ставит правила и начинает.
// Партия — ниже; итог 10 мин с «Ещё раз» тем же составом. Сроки двигает
// любой запрос комнаты (мини-приложение спрашивает раз в 2 с), а когда в
// комнате никого — cron (cm_durak_tick). Бот правит сообщение комнаты при
// старте партии и при закрытии, итог партии пишет одним сообщением.
//
// Правила — чистые функции dk_* над массивом игры, без базы и Telegram.
// Хранение, сообщения и команда — cm_durak_*. Комната — одна строка
// cm_durak: правила, игроки (рука, просрочки, место, пойман ли, пас), стол
// (state) и журнал — JSON. Изменение пишется условием «rev не менялся»,
// столкновение — повтор.
//
// Карта — строка «номинал + масть»: 6h, 10s, Jc, Qd, Kh, As; масти s h d c.
// Колода в state — массив, низ — [0] (открытый козырь, уходит последним),
// берут с конца. Стол — пары {a, ab, ax, d, db, dx}: атакующая карта и кто
// положил, отбивающая и кто бил; ax / dx — карта положена нечестно
// (шулерство). Пометки и руки наружу отдаёт только cm_durak_view: чужие руки
// — только после партии, пометки — никогда.
//
// Ожидание (wait): lead — заход на пустой стол, def — защита, throw —
// подкидывание (всё побито или «беру»), grace — в шулерском режиме стол
// держится 3 с перед уходом, можно только ловить. Срок — 30 с на ожидание,
// новый с каждым действием. Просрочка: заход — бот кладёт младшую карту,
// защита — «беру» и раунд сразу закрывается, подкидывание — пас за
// молчавших; late + 1 тому, кто не сходил, своё действие обнуляет; третья
// подряд — дурак (late). Сроки догоняются по порядку (каждый следующий — от
// прошлого срока), так что редкий cron доигрывает так же, как живой опрос.

const CM_DURAK_SPAN = ['lobby' => 900, 'turn' => 30, 'grace' => 3, 'end' => 600];
const CM_DURAK_LATE = 3;
const CM_DURAK_HAND = 6;
const CM_DURAK_LOG = 30;
const CM_DURAK_KEEP = 80;
const CM_DURAK_RULES = ['deck' => 36, 'flip' => false, 'throw' => 'all', 'cheat' => false];
const CM_DURAK_RANKS = ['2' => 2, '3' => 3, '4' => 4, '5' => 5, '6' => 6, '7' => 7, '8' => 8, '9' => 9, '10' => 10,
                        'J' => 11, 'Q' => 12, 'K' => 13, 'A' => 14];
const CM_DURAK_SUITS = ['s', 'h', 'd', 'c'];
const CM_DURAK_ACTS_PER_HOUR = 1500;
const CM_DURAK_PHOTOS_PER_HOUR = 30;
const CM_DURAK_SAY_PER_MIN = 20;
const CM_DURAK_CHAT_LAST = 200;
const CM_DURAK_SCORED = ['fool', 'late', 'gave'];

// --------------------------------------------------------------------------
//  Карты
// --------------------------------------------------------------------------

function dk_rank(string $c): int {
    return CM_DURAK_RANKS[substr($c, 0, -1)] ?? 0;
}

function dk_suit(string $c): string {
    return substr($c, -1);
}

function dk_card_ok($c): bool {
    return is_string($c) && preg_match('/^(?:[2-9]|10|[JQKA])[shdc]\z/', $c) === 1;
}

// Колода по порядку: масти s h d c, в масти от младшей (6 или 2) до туза.
function dk_deck(int $size): array {
    $out = [];
    foreach (CM_DURAK_SUITS as $s) {
        foreach (CM_DURAK_RANKS as $r => $v) {
            if ($v >= ($size === 52 ? 2 : 6)) { $out[] = $r . $s; }
        }
    }
    return $out;
}

// Бьёт ли $d карту $a: та же масть старше или козырь на некозырную.
function dk_beats(string $a, string $d, string $trump): bool {
    if (dk_suit($d) === dk_suit($a)) { return dk_rank($d) > dk_rank($a); }
    return dk_suit($d) === $trump;
}

function dk_max_players(int $deck): int {
    return $deck === 52 ? 8 : 6;
}

// Младшая некозырная карта руки, одни козыри — младший козырь (заход бота).
function dk_low_card(array $hand, string $trump): string {
    $best = '';
    foreach ($hand as $c) {
        if ($best === '') { $best = $c; continue; }
        $ct = dk_suit($c) === $trump;
        $bt = dk_suit($best) === $trump;
        if ($ct !== $bt ? !$ct : dk_rank($c) < dk_rank($best)) { $best = $c; }
    }
    return $best;
}

// --------------------------------------------------------------------------
//  Места и роли
// --------------------------------------------------------------------------

function dk_new_player(int $id, string $name, string $username): array {
    return ['id' => $id, 'name' => $name, 'u' => $username, 'hand' => [], 'late' => 0, 'place' => 0,
            'caught' => false, 'passed' => false];
}

function dk_blank_state(): array {
    return ['deck' => [], 'trump' => '', 'table' => [], 'att' => 0, 'def' => 0, 'lead' => 0, 'took' => false,
            'first' => true, 'wait' => '', 'out' => 0];
}

function dk_seat(array $g, int $uid): int {
    foreach ($g['players'] as $k => $p) {
        if ($p['id'] === $uid) { return $k; }
    }
    return -1;
}

// Следующее место после $k, где игрок ещё в партии (с картами, если
// $cards); -1 — такого нет.
function dk_next(array $g, int $k, bool $cards = false): int {
    $n = count($g['players']);
    for ($i = 1; $i < $n; $i++) {
        $j = ($k + $i) % $n;
        $p = $g['players'][$j];
        if ($p['place'] === 0 && (!$cards || $p['hand'])) { return $j; }
    }
    return -1;
}

function dk_prev(array $g, int $k): int {
    $n = count($g['players']);
    for ($i = 1; $i < $n; $i++) {
        $j = ($k - $i + $n) % $n;
        if ($g['players'][$j]['place'] === 0) { return $j; }
    }
    return -1;
}

function dk_log(array $g, array $e): array {
    $g['seq']++;
    $g['log'][] = ['n' => $g['seq']] + $e;
    if (count($g['log']) > CM_DURAK_KEEP) { $g['log'] = array_slice($g['log'], -CM_DURAK_KEEP); }
    return $g;
}

function dk_take_card(array $hand, string $c): array {
    $i = array_search($c, $hand, true);
    if ($i !== false) { array_splice($hand, (int)$i, 1); }
    return $hand;
}

function dk_unbeaten(array $st): int {
    $n = 0;
    foreach ($st['table'] as $p) {
        if ($p['d'] === null) { $n++; }
    }
    return $n;
}

// Можно ли положить ещё атакующую карту: в раунде не больше 6 (до первого
// «бито» — 5) и непобитых не больше, чем карт у защищающегося.
function dk_room_left(array $g): bool {
    $st = $g['st'];
    $d = dk_seat($g, $st['def']);
    if ($d < 0) { return false; }
    return count($st['table']) < ($st['first'] ? 5 : 6) && dk_unbeaten($st) < count($g['players'][$d]['hand']);
}

// Места, кому сейчас можно подкидывать: all — все в партии, кроме
// защищающегося; near — атакующий и игрок после защищающегося.
function dk_throwers(array $g): array {
    $d = dk_seat($g, $g['st']['def']);
    $a = dk_seat($g, $g['st']['att']);
    if ($g['rules']['throw'] === 'near') {
        $out = $a >= 0 && $a !== $d ? [$a] : [];
        $n = $d >= 0 ? dk_next($g, $d) : -1;
        if ($n >= 0 && $n !== $a && $n !== $d) { $out[] = $n; }
        return $out;
    }
    $out = [];
    foreach ($g['players'] as $k => $p) {
        if ($k !== $d && $p['place'] === 0) { $out[] = $k; }
    }
    return $out;
}

function dk_table_ranks(array $st): array {
    $out = [];
    foreach ($st['table'] as $p) {
        $out[dk_rank($p['a'])] = true;
        if ($p['d'] !== null) { $out[dk_rank($p['d'])] = true; }
    }
    return $out;
}

// Может ли игрок с места $k честно положить хоть что-то (есть номинал стола).
function dk_can_throw(array $g, int $k): bool {
    $ranks = dk_table_ranks($g['st']);
    foreach ($g['players'][$k]['hand'] as $c) {
        if (isset($ranks[dk_rank($c)])) { return true; }
    }
    return false;
}

// Кто из подкидывающих ещё не сказал «пас». Пустая рука — пас сам; без
// шулерства (или у пойманного) пас сам и тот, кому честно нечего положить.
function dk_waiting(array $g): array {
    $out = [];
    foreach (dk_throwers($g) as $k) {
        $p = $g['players'][$k];
        if ($p['passed'] || !$p['hand']) { continue; }
        if ((!$g['rules']['cheat'] || $p['caught']) && !dk_can_throw($g, $k)) { continue; }
        $out[] = $k;
    }
    return $out;
}

function dk_reset_passes(array $g): array {
    foreach ($g['players'] as $k => $p) { $g['players'][$k]['passed'] = false; }
    return $g;
}

// --------------------------------------------------------------------------
//  Партия
// --------------------------------------------------------------------------

function dk_wait(array $g, string $wait, int $ms): array {
    $g['st']['wait'] = $wait;
    $g['due_at'] = $ms + ($wait === 'grace' ? CM_DURAK_SPAN['grace'] : CM_DURAK_SPAN['turn']) * 1000;
    return $g;
}

// Раздача новой партии. Первым ходит младший козырь (нет ни у кого —
// жребий); после партии с дураком — игрок перед дураком, под дурака.
function dk_deal(array $g, callable $rand, int $ms): array {
    $cards = dk_deck((int)$g['rules']['deck']);
    for ($i = count($cards) - 1; $i > 0; $i--) {
        $j = (int)$rand(0, $i);
        [$cards[$i], $cards[$j]] = [$cards[$j], $cards[$i]];
    }
    $st = dk_blank_state();
    $st['trump'] = dk_suit($cards[0]);
    foreach ($g['players'] as $k => $p) {
        $g['players'][$k] = ['hand' => [], 'late' => 0, 'place' => 0, 'caught' => false, 'passed' => false] + $p;
        $g['players'][$k]['hand'] = [];
    }
    for ($r = 0; $r < CM_DURAK_HAND; $r++) {
        foreach ($g['players'] as $k => $p) {
            if ($cards) { $g['players'][$k]['hand'][] = array_pop($cards); }
        }
    }
    $st['deck'] = $cards;
    $fk = $g['fool'] > 0 ? dk_seat($g, $g['fool']) : -1;
    if ($fk >= 0) {
        $a = dk_prev($g, $fk);
    } else {
        $a = -1;
        $low = 99;
        foreach ($g['players'] as $k => $p) {
            foreach ($p['hand'] as $c) {
                if (dk_suit($c) === $st['trump'] && dk_rank($c) < $low) {
                    $low = dk_rank($c);
                    $a = $k;
                }
            }
        }
        if ($a < 0) { $a = (int)$rand(0, count($g['players']) - 1); }
    }
    $st['att'] = $g['players'][$a]['id'];
    $st['def'] = $g['players'][dk_next($g, $a)]['id'];
    $st['lead'] = $st['att'];
    $g['st'] = $st;
    $g['phase'] = 'play';
    $g['phase_at'] = $ms;
    $g['round']++;
    $g['fool'] = -1;
    $g['why'] = '';
    $g = dk_log($g, ['t' => 'start', 'round' => $g['round'], 'att' => $st['att'], 'def' => $st['def']]);
    return dk_wait($g, 'lead', $ms);
}

function dk_end(array $g, int $fool, string $why, int $ms): array {
    $g['phase'] = 'end';
    $g['phase_at'] = $ms;
    $g['due_at'] = $ms + CM_DURAK_SPAN['end'] * 1000;
    $g['fool'] = $fool;
    $g['why'] = $why;
    $g['st']['wait'] = '';
    return dk_log($g, ['t' => 'end', 'fool' => $fool, 'why' => $why, 'ids' => array_column($g['players'], 'id')]);
}

// Комната закрыта: из лобби — без итога (why lobby / host), после партии —
// итог последней партии остаётся.
function dk_close_room(array $g, string $why, int $ms): array {
    if ($g['phase'] === 'lobby') {
        $g['fool'] = -1;
        $g['why'] = $why;
    }
    $g['phase'] = 'done';
    $g['phase_at'] = $ms;
    $g['due_at'] = 0;
    $g['st']['wait'] = '';
    return dk_log($g, ['t' => 'close', 'why' => $why]);
}

// Порядок добора: от зашедшего первым по кругу, защищающийся последним.
function dk_refill_order(array $g): array {
    $n = count($g['players']);
    $l = max(0, dk_seat($g, $g['st']['lead']));
    $d = dk_seat($g, $g['st']['def']);
    $out = [];
    for ($i = 0; $i < $n; $i++) {
        $k = ($l + $i) % $n;
        if ($k !== $d) { $out[] = $k; }
    }
    if ($d >= 0) { $out[] = $d; }
    return $out;
}

// Конец раунда: «бито» или взял, добор, выбывание, итог или новый раунд.
function dk_close(array $g, int $ms): array {
    $st = $g['st'];
    $d = dk_seat($g, $st['def']);
    $cards = [];
    foreach ($st['table'] as $p) {
        $cards[] = $p['a'];
        if ($p['d'] !== null) { $cards[] = $p['d']; }
    }
    if ($st['took']) {
        $g['players'][$d]['hand'] = array_merge($g['players'][$d]['hand'], $cards);
        $g = dk_log($g, ['t' => 'took', 'by' => $st['def'], 'count' => count($cards)]);
    } else {
        $g['st']['out'] += count($cards);
        $g['st']['first'] = false;
        $g = dk_log($g, ['t' => 'bito', 'count' => count($cards)]);
    }
    $g['st']['table'] = [];
    $order = dk_refill_order($g);
    foreach ($order as $k) {
        $n = 0;
        while (count($g['players'][$k]['hand']) < CM_DURAK_HAND && $g['st']['deck']) {
            $g['players'][$k]['hand'][] = array_pop($g['st']['deck']);
            $n++;
        }
        if ($n > 0) { $g = dk_log($g, ['t' => 'draw', 'by' => $g['players'][$k]['id'], 'count' => $n]); }
    }
    if (!$g['st']['deck']) {
        $place = 0;
        foreach ($g['players'] as $p) { $place = max($place, $p['place']); }
        foreach ($order as $k) {
            if ($g['players'][$k]['place'] === 0 && !$g['players'][$k]['hand']) {
                $g['players'][$k]['place'] = ++$place;
                $g = dk_log($g, ['t' => 'outp', 'by' => $g['players'][$k]['id'], 'place' => $place]);
            }
        }
    }
    $alive = [];
    foreach ($g['players'] as $k => $p) {
        if ($p['place'] === 0) { $alive[] = $k; }
    }
    if (!$alive) { return dk_end($g, 0, 'draw', $ms); }
    if (count($alive) === 1) { return dk_end($g, $g['players'][$alive[0]]['id'], 'fool', $ms); }
    $a = $st['took'] || $g['players'][$d]['place'] > 0 ? dk_next($g, $d) : $d;
    $g['st']['att'] = $g['players'][$a]['id'];
    $g['st']['def'] = $g['players'][dk_next($g, $a)]['id'];
    $g['st']['lead'] = $g['st']['att'];
    $g['st']['took'] = false;
    $g = dk_reset_passes($g);
    return dk_wait($g, 'lead', $ms);
}

// Раунд кончается: в шулерском режиме сначала grace (можно поймать).
function dk_finish(array $g, int $ms): array {
    return $g['rules']['cheat'] ? dk_wait($g, 'grace', $ms) : dk_close($g, $ms);
}

// Чего ждём после хода; раунд, которому ждать нечего, закрывается.
function dk_settle(array $g, int $ms): array {
    $st = $g['st'];
    if (!$st['table']) { return dk_wait($g, 'lead', $ms); }
    if (dk_unbeaten($st) > 0 && !$st['took']) { return dk_wait($g, 'def', $ms); }
    if (dk_room_left($g) && dk_waiting($g)) { return dk_wait($g, 'throw', $ms); }
    return dk_finish($g, $ms);
}

// Просрочка: late + 1 тому, кто не сходил; третья подряд — дурак (late).
function dk_late(array $g, int $k, int $ms): ?array {
    $g['players'][$k]['late']++;
    return $g['players'][$k]['late'] >= CM_DURAK_LATE ? dk_end($g, $g['players'][$k]['id'], 'late', $ms) : null;
}

function dk_timeout(array $g): array {
    $ms = $g['due_at'];
    $st = $g['st'];
    switch ($st['wait']) {
        case 'lead':
            $a = dk_seat($g, $st['att']);
            $g['players'][$a]['late']++;
            if ($g['players'][$a]['late'] >= CM_DURAK_LATE) { return dk_end($g, $st['att'], 'late', $ms); }
            $c = dk_low_card($g['players'][$a]['hand'], $st['trump']);
            $g['players'][$a]['hand'] = dk_take_card($g['players'][$a]['hand'], $c);
            $g['st']['table'][] = ['a' => $c, 'ab' => $st['att'], 'ax' => false, 'd' => null, 'db' => 0, 'dx' => false];
            $g = dk_log($g, ['t' => 'play', 'by' => $st['att'], 'card' => $c, 'auto' => true]);
            return dk_settle(dk_reset_passes($g), $ms);
        case 'def':
            $d = dk_seat($g, $st['def']);
            $g['players'][$d]['late']++;
            if ($g['players'][$d]['late'] >= CM_DURAK_LATE) { return dk_end($g, $st['def'], 'late', $ms); }
            $g['st']['took'] = true;
            $g = dk_log($g, ['t' => 'take', 'by' => $st['def'], 'auto' => true]);
            return dk_finish($g, $ms);
        case 'throw':
            $wait = dk_waiting($g);
            $n = count($g['players']);
            $a = max(0, dk_seat($g, $st['att']));
            for ($i = 0; $i < $n; $i++) {
                $k = ($a + $i) % $n;
                if (!in_array($k, $wait, true)) { continue; }
                $g['players'][$k]['late']++;
                if ($g['players'][$k]['late'] >= CM_DURAK_LATE) { return dk_end($g, $g['players'][$k]['id'], 'late', $ms); }
                $g['players'][$k]['passed'] = true;
                $g = dk_log($g, ['t' => 'pass', 'by' => $g['players'][$k]['id'], 'auto' => true]);
            }
            return dk_settle($g, $ms);
        case 'grace':
            return dk_close($g, $ms);
    }
    $g['due_at'] = 0;
    return $g;
}

// Шаг по времени: лобби и итог истекают, в партии — просрочки по порядку.
// null — менять нечего.
function dk_advance(array $g, int $nowMs, callable $rand): ?array {
    $changed = false;
    for ($i = 0; $i < 500 && $g['phase'] !== 'done' && $g['due_at'] > 0 && $nowMs >= $g['due_at']; $i++) {
        if ($g['phase'] === 'lobby') {
            $g = dk_close_room($g, 'lobby', $g['due_at']);
        } elseif ($g['phase'] === 'end') {
            $g = dk_close_room($g, 'idle', $g['due_at']);
        } else {
            $g = dk_timeout($g);
        }
        $changed = true;
    }
    return $changed ? $g : null;
}

// --------------------------------------------------------------------------
//  Действия
// --------------------------------------------------------------------------

// Правила из тела запроса поверх текущих; null — значение неверное.
function dk_rules_in(array $rules, $in): ?array {
    if (!is_array($in)) { return null; }
    if (array_key_exists('deck', $in)) {
        if (!in_array($in['deck'], [36, 52], true)) { return null; }
        $rules['deck'] = $in['deck'];
    }
    foreach (['flip', 'cheat'] as $key) {
        if (!array_key_exists($key, $in)) { continue; }
        if (!is_bool($in[$key])) { return null; }
        $rules[$key] = $in[$key];
    }
    if (array_key_exists('throw', $in)) {
        if (!in_array($in['throw'], ['all', 'near'], true)) { return null; }
        $rules['throw'] = $in['throw'];
    }
    return $rules;
}

// Ход за столом от места $k: после него — новый срок, пасы сняты (кроме
// «паса» и «беру»), late игрока обнулён.
function dk_acted(array $g, int $k, int $ms, bool $fresh): array {
    $g['players'][$k]['late'] = 0;
    if ($fresh) { $g = dk_reset_passes($g); }
    return dk_settle($g, $ms);
}

/**
 * Ход партии от места $k. Ответ — [ошибка, игра или null, note].
 */
function dk_move(array $g, int $k, string $act, array $body, int $ms): array {
    $st = $g['st'];
    $p = $g['players'][$k];
    $uid = $p['id'];
    $cheat = $g['rules']['cheat'] && !$p['caught'];
    $card = $body['card'] ?? null;
    if ($act === 'catch') {
        if (!$g['rules']['cheat']) { return ['rule', null, null]; }
        if (!dk_card_ok($card)) { return ['card', null, null]; }
        foreach ($st['table'] as $i => $pair) {
            $side = $pair['a'] === $card ? 'a' : ($pair['d'] === $card ? 'd' : '');
            if ($side === '') { continue; }
            $by = $side === 'a' ? $pair['ab'] : $pair['db'];
            if ($by === $uid) { return ['', null, null]; }
            if (!($side === 'a' ? $pair['ax'] : $pair['dx'])) { return ['', null, 'honest']; }
            $w = dk_seat($g, $by);
            $g['players'][$w]['hand'][] = $card;
            $g['players'][$w]['caught'] = true;
            if ($side === 'a') {
                if ($pair['d'] !== null) {
                    $c = dk_seat($g, $pair['db']);
                    $g['players'][$c]['hand'][] = $pair['d'];
                }
                array_splice($g['st']['table'], $i, 1);
            } else {
                $g['st']['table'][$i] = ['d' => null, 'db' => 0, 'dx' => false] + $pair;
            }
            $g = dk_log($g, ['t' => 'caught', 'by' => $uid, 'who' => $by, 'card' => $card]);
            return ['', dk_acted($g, $k, $ms, true), null];
        }
        return ['card', null, null];
    }
    if ($st['wait'] === 'grace' || $p['place'] > 0) { return ['turn', null, null]; }
    $d = dk_seat($g, $st['def']);
    if ($act === 'take') {
        if ($k !== $d) { return ['turn', null, null]; }
        if ($st['took']) { return ['', null, null]; }
        if (dk_unbeaten($st) === 0) { return ['rule', null, null]; }
        $g['st']['took'] = true;
        $g = dk_log($g, ['t' => 'take', 'by' => $uid, 'auto' => false]);
        return ['', dk_acted($g, $k, $ms, false), null];
    }
    if ($act === 'pass') {
        if (!$st['table'] || !in_array($k, dk_throwers($g), true)) { return ['turn', null, null]; }
        if ($p['passed']) { return ['', null, null]; }
        $g['players'][$k]['passed'] = true;
        $g = dk_log($g, ['t' => 'pass', 'by' => $uid, 'auto' => false]);
        return ['', dk_acted($g, $k, $ms, false), null];
    }
    if (!dk_card_ok($card)) { return ['card', null, null]; }
    $own = in_array($card, $p['hand'], true);
    if ($act === 'play') {
        if (!$st['table']) {
            if ($uid !== $st['att']) { return ['turn', null, null]; }
            if (!$own) { return ['card', null, null]; }
            $bad = false;
        } else {
            if ($k === $d || !in_array($k, dk_throwers($g), true)) { return ['turn', null, null]; }
            if (!$own) { return ['card', null, null]; }
            if (!dk_room_left($g)) { return ['limit', null, null]; }
            $bad = !isset(dk_table_ranks($st)[dk_rank($card)]);
            if ($bad && !$cheat) { return ['rule', null, null]; }
        }
        $g['players'][$k]['hand'] = dk_take_card($p['hand'], $card);
        $g['st']['table'][] = ['a' => $card, 'ab' => $uid, 'ax' => $bad, 'd' => null, 'db' => 0, 'dx' => false];
        $g = dk_log($g, ['t' => 'play', 'by' => $uid, 'card' => $card, 'auto' => false]);
        return ['', dk_acted($g, $k, $ms, true), null];
    }
    if ($act === 'beat') {
        if ($k !== $d || $st['took']) { return ['turn', null, null]; }
        $on = $body['on'] ?? null;
        if (!is_int($on) || !isset($st['table'][$on]) || $st['table'][$on]['d'] !== null || !$own) { return ['card', null, null]; }
        $bad = !dk_beats($st['table'][$on]['a'], $card, $st['trump']);
        if ($bad && !$cheat) { return ['rule', null, null]; }
        $g['players'][$k]['hand'] = dk_take_card($p['hand'], $card);
        $g['st']['table'][$on] = ['d' => $card, 'db' => $uid, 'dx' => $bad] + $st['table'][$on];
        $g = dk_log($g, ['t' => 'beat', 'by' => $uid, 'card' => $card, 'on' => $on]);
        return ['', dk_acted($g, $k, $ms, true), null];
    }
    if ($act === 'flip') {
        if (!$g['rules']['flip']) { return ['rule', null, null]; }
        if ($k !== $d || $st['took'] || !$st['table']) { return ['turn', null, null]; }
        if (!$own) { return ['card', null, null]; }
        foreach ($st['table'] as $pair) {
            if ($pair['d'] !== null || dk_rank($pair['a']) !== dk_rank($card)) { return ['rule', null, null]; }
        }
        $n = dk_next($g, $d, true);
        if ($n < 0 || count($g['players'][$n]['hand']) < count($st['table']) + 1) { return ['rule', null, null]; }
        if (count($st['table']) + 1 > ($st['first'] ? 5 : 6)) { return ['limit', null, null]; }
        $g['players'][$k]['hand'] = dk_take_card($p['hand'], $card);
        $g['st']['table'][] = ['a' => $card, 'ab' => $uid, 'ax' => false, 'd' => null, 'db' => 0, 'dx' => false];
        $g['st']['att'] = $uid;
        $g['st']['def'] = $g['players'][$n]['id'];
        $g = dk_log($g, ['t' => 'flip', 'by' => $uid, 'card' => $card]);
        return ['', dk_acted($g, $k, $ms, true), null];
    }
    return ['phase', null, null];
}

/**
 * Действие из мини-приложения. $body — тело запроса (act, card, on, rules),
 * $user — человек из initData. Ответ — [ошибка, игра или null — менять
 * нечего, note]. note — только ответ на «поймать» честную карту: 'honest'.
 * Ошибки — коды контракта (phase, over, player, full, host, few, turn, card,
 * rule, limit).
 */
function dk_apply(array $g, array $user, array $body, int $nowMs, callable $rand): array {
    $uid = (int)($user['id'] ?? 0);
    $act = is_string($body['act'] ?? null) ? $body['act'] : '';
    if ($g['phase'] === 'done') { return ['over', null, null]; }
    $k = dk_seat($g, $uid);
    $calm = $g['phase'] === 'lobby' || $g['phase'] === 'end';
    if ($act === 'join') {
        if (!$calm) { return ['phase', null, null]; }
        if ($k >= 0) { return ['', null, null]; }
        if (count($g['players']) >= dk_max_players($g['rules']['deck'])) { return ['full', null, null]; }
        $u = (string)($user['username'] ?? '');
        $g['players'][] = dk_new_player($uid, cm_display_name($user), preg_match('~^[A-Za-z]\w{3,31}\z~', $u) ? $u : '');
        return ['', $g, null];
    }
    if ($act === 'leave') {
        if ($k < 0) { return ['player', null, null]; }
        if ($calm) {
            if ($uid === $g['host_id']) { return ['', dk_close_room($g, 'host', $nowMs), null]; }
            array_splice($g['players'], $k, 1);
            return ['', $g, null];
        }
        if ($g['players'][$k]['place'] > 0) { return ['turn', null, null]; }
        return ['', dk_end($g, $uid, 'gave', $nowMs), null];
    }
    if ($act === 'rules' || $act === 'start') {
        if (!$calm) { return ['phase', null, null]; }
        if ($uid !== $g['host_id']) { return ['host', null, null]; }
        if ($act === 'start') {
            return count($g['players']) < 2 ? ['few', null, null] : ['', dk_deal($g, $rand, $nowMs), null];
        }
        $rules = dk_rules_in($g['rules'], $body['rules'] ?? null);
        if ($rules === null) { return ['rule', null, null]; }
        if (count($g['players']) > dk_max_players($rules['deck'])) { return ['full', null, null]; }
        if ($rules === $g['rules']) { return ['', null, null]; }
        $g['rules'] = $rules;
        return ['', $g, null];
    }
    if (!in_array($act, ['play', 'beat', 'flip', 'take', 'pass', 'catch'], true)) { return ['phase', null, null]; }
    if ($g['phase'] !== 'play') { return ['phase', null, null]; }
    if ($k < 0) { return ['player', null, null]; }
    return dk_move($g, $k, $act, $body, $nowMs);
}

// --------------------------------------------------------------------------
//  Хранение
// --------------------------------------------------------------------------

function cm_durak_ready(PDO $pdo): bool {
    try {
        $pdo->query('SELECT 1 FROM cm_durak LIMIT 1');
        $pdo->query('SELECT 1 FROM cm_durak_chat LIMIT 1');
        return true;
    } catch (PDOException $e) {
        return false;
    }
}

// Опрос, когда у стола ничего не поменялось: тот же rev, срок не вышел
// (иначе за просрочившего должен сходить бот), в чате нового нет. Тогда
// мини-приложению хватает короткого ответа — состояние не собираем и не
// пересылаем. $after — номер последнего сообщения чата у клиента, null —
// чат не спрашивали.
function cm_durak_same(PDO $pdo, int $id, int $rev, ?int $after, int $nowMs): bool {
    $st = $pdo->prepare('SELECT rev, due_at, phase FROM cm_durak WHERE id = :id');
    $st->execute([':id' => $id]);
    $r = $st->fetch(PDO::FETCH_ASSOC);
    if (!$r || (int)$r['rev'] !== $rev) { return false; }
    $due = (int)$r['due_at'];
    if ($due > 0 && $due <= $nowMs) { return false; }
    if ($after !== null && $r['phase'] !== 'done') {
        $c = $pdo->prepare('SELECT 1 FROM cm_durak_chat WHERE game_id = :g AND id > :a LIMIT 1');
        $c->execute([':g' => $id, ':a' => $after]);
        if ($c->fetchColumn() !== false) { return false; }
    }
    return true;
}

function cm_durak_get(PDO $pdo, int $id): ?array {
    $st = $pdo->prepare('SELECT * FROM cm_durak WHERE id = :id');
    $st->execute([':id' => $id]);
    $r = $st->fetch(PDO::FETCH_ASSOC);
    if (!$r) { return null; }
    $rules = cm_mafia_decode((string)$r['rules']) + CM_DURAK_RULES;
    $s = cm_mafia_decode((string)$r['state']);
    $table = [];
    foreach ((array)($s['table'] ?? []) as $p) {
        $table[] = ['a' => (string)$p['a'], 'ab' => (int)$p['ab'], 'ax' => (bool)($p['ax'] ?? false),
                    'd' => isset($p['d']) ? (string)$p['d'] : null, 'db' => (int)($p['db'] ?? 0), 'dx' => (bool)($p['dx'] ?? false)];
    }
    $g = ['id' => (int)$r['id'], 'chat_id' => (int)$r['chat_id'], 'host_id' => (int)$r['host_id'], 'msg_id' => (int)$r['msg_id'],
          'phase' => (string)$r['phase'], 'round' => (int)$r['round_no'], 'phase_at' => (int)$r['phase_at'],
          'due_at' => (int)$r['due_at'], 'fool' => (int)$r['fool'], 'why' => (string)$r['why'], 'rev' => (int)$r['rev'],
          'created_at' => (int)$r['created_at'], 'seq' => (int)($s['seq'] ?? 0),
          'rules' => ['deck' => (int)$rules['deck'], 'flip' => (bool)$rules['flip'], 'throw' => (string)$rules['throw'],
                      'cheat' => (bool)$rules['cheat']],
          'st' => ['deck' => array_map('strval', (array)($s['deck'] ?? [])), 'trump' => (string)($s['trump'] ?? ''),
                   'table' => $table, 'att' => (int)($s['att'] ?? 0), 'def' => (int)($s['def'] ?? 0),
                   'lead' => (int)($s['lead'] ?? 0), 'took' => (bool)($s['took'] ?? false), 'first' => (bool)($s['first'] ?? true),
                   'wait' => (string)($s['wait'] ?? ''), 'out' => (int)($s['out'] ?? 0)],
          'players' => [], 'log' => cm_mafia_decode((string)$r['log'])];
    foreach (cm_mafia_decode((string)$r['players']) as $p) {
        $g['players'][] = ['id' => (int)$p['id'], 'name' => (string)$p['name'], 'u' => (string)($p['u'] ?? ''),
            'hand' => array_map('strval', (array)($p['hand'] ?? [])), 'late' => (int)($p['late'] ?? 0),
            'place' => (int)($p['place'] ?? 0), 'caught' => (bool)($p['caught'] ?? false), 'passed' => (bool)($p['passed'] ?? false)];
    }
    return $g;
}

// Незакрытая комната создателя $hostId в чате; null — нет.
function cm_durak_open(PDO $pdo, int $chatId, int $hostId): ?array {
    $st = $pdo->prepare("SELECT id FROM cm_durak WHERE chat_id = :c AND host_id = :h AND phase <> 'done' ORDER BY id DESC LIMIT 1");
    $st->execute([':c' => $chatId, ':h' => $hostId]);
    $id = $st->fetchColumn();
    return $id !== false ? cm_durak_get($pdo, (int)$id) : null;
}

function cm_durak_state_json(array $g): string {
    return cm_mafia_json(['seq' => $g['seq']] + $g['st']);
}

// Записать $new поверх $old, если с чтения её никто не менял.
function cm_durak_save(PDO $pdo, array $old, array $new): bool {
    $st = $pdo->prepare('UPDATE cm_durak SET phase = :ph, round_no = :r, phase_at = :pa, due_at = :d, rules = :ru,
        players = :p, state = :s, log = :l, fool = :f, why = :y, rev = :nrev WHERE id = :id AND rev = :rev');
    $st->execute([':ph' => $new['phase'], ':r' => $new['round'], ':pa' => $new['phase_at'], ':d' => $new['due_at'],
                  ':ru' => cm_mafia_json($new['rules']), ':p' => cm_mafia_json($new['players']), ':s' => cm_durak_state_json($new),
                  ':l' => cm_mafia_json($new['log']), ':f' => $new['fool'], ':y' => $new['why'], ':nrev' => $old['rev'] + 1,
                  ':id' => $old['id'], ':rev' => $old['rev']]);
    return $st->rowCount() > 0;
}

// Счёт в cm_game_stats (вид durak) по событию конца партии $e (ids — кто
// играл): дурак — поражение, остальные — победа; ничья — ничья всем.
function cm_durak_score(PDO $pdo, array $g, array $e): void {
    $why = (string)($e['why'] ?? '');
    $fool = (int)($e['fool'] ?? -1);
    $ids = array_map('intval', (array)($e['ids'] ?? []));
    if ($why !== 'draw' && ($fool <= 0 || !in_array($why, CM_DURAK_SCORED, true))) { return; }
    foreach ($ids as $id) {
        cm_game_score($pdo, $g['chat_id'], $id, 'durak', $why === 'draw' ? 'draws' : ($id === $fool ? 'losses' : 'wins'));
    }
}

/**
 * Изменить комнату $id: шаг по времени, действие $body человека $user (null
 * — только опрос), снова шаг. Пишется, только если что-то поменялось;
 * столкновение с другим запросом — до 3 повторов. Ответ — [ошибка, игра,
 * новые события журнала, note]; ошибка 'none' — комнаты нет, 'busy' — не
 * удалось записать.
 */
function cm_durak_do(PDO $pdo, int $id, ?array $user, ?array $body, int $nowMs, ?callable $rand = null): array {
    $rand = $rand ?? function (int $min, int $max): int { return random_int($min, $max); };
    for ($try = 0; $try < 3; $try++) {
        $g = cm_durak_get($pdo, $id);
        if ($g === null) { return ['none', null, [], null]; }
        $n = $g;
        $changed = false;
        $a = dk_advance($n, $nowMs, $rand);
        if ($a !== null) {
            $n = $a;
            $changed = true;
        }
        $err = '';
        $note = null;
        if ($user !== null && $body !== null) {
            [$err, $b, $note] = dk_apply($n, $user, $body, $nowMs, $rand);
            if ($b !== null) {
                $n = $b;
                $changed = true;
            }
        }
        if (!$changed) { return [$err, $g, [], $note]; }
        if (!cm_durak_save($pdo, $g, $n)) { continue; }
        $n = cm_durak_get($pdo, $id);
        $events = [];
        foreach ($n['log'] as $e) {
            if ((int)$e['n'] > $g['seq']) { $events[] = $e; }
        }
        foreach ($events as $e) {
            if ($e['t'] === 'end') { cm_durak_score($pdo, $n, $e); }
        }
        if ($g['phase'] !== 'done' && $n['phase'] === 'done') { cm_durak_chat_drop($pdo, $id); }
        return [$err, $n, $events, $note];
    }
    return ['busy', cm_durak_get($pdo, $id), [], null];
}

// --------------------------------------------------------------------------
//  Комната глазами спрашивающего — контракт мини-приложения (js/tg-durak.js)
// --------------------------------------------------------------------------

const CM_DURAK_EVENTS = ['play', 'beat', 'flip', 'take', 'pass', 'bito', 'took', 'draw', 'caught', 'outp', 'start', 'end', 'close'];

function cm_durak_view(array $g, int $uid, int $nowMs, ?string $note = null): array {
    $k = dk_seat($g, $uid);
    $st = $g['st'];
    $play = $g['phase'] === 'play';
    $open = $g['phase'] === 'end' || $g['phase'] === 'done';
    $players = [];
    $hands = [];
    foreach ($g['players'] as $p) {
        $players[] = ['id' => $p['id'], 'name' => $p['name'], 'username' => $p['u'] !== '' ? $p['u'] : null,
                      'cards' => count($p['hand']), 'place' => $p['place'], 'late' => $p['late'],
                      'caught' => $p['caught'], 'passed' => $p['passed']];
        if ($open) { $hands[(string)$p['id']] = $p['hand']; }
    }
    $table = [];
    foreach ($st['table'] as $pair) {
        $table[] = ['a' => $pair['a'], 'ab' => $pair['ab'], 'd' => $pair['d'], 'db' => $pair['d'] !== null ? $pair['db'] : null];
    }
    $log = [];
    foreach (array_slice($g['log'], -CM_DURAK_LOG) as $e) {
        if (!in_array($e['t'] ?? '', CM_DURAK_EVENTS, true)) { continue; }
        $log[] = $e;
    }
    $wait = $play && $st['wait'] !== '' ? $st['wait'] : null;
    $span = 0;
    if ($g['phase'] === 'lobby' || $g['phase'] === 'end') {
        $span = CM_DURAK_SPAN[$g['phase']] * 1000;
    } elseif ($wait !== null) {
        $span = ($wait === 'grace' ? CM_DURAK_SPAN['grace'] : CM_DURAK_SPAN['turn']) * 1000;
    }
    $view = [
        'ok' => true, 'id' => $g['id'], 'rev' => $g['rev'], 'now' => $nowMs,
        'phase' => $g['phase'], 'round' => $g['round'],
        'due' => $g['due_at'] > 0 ? $g['due_at'] : null, 'span' => $span, 'wait' => $wait,
        'host' => $g['host_id'],
        'rules' => $g['rules'],
        'players' => $players,
        'me' => $k >= 0 ? ['id' => $uid, 'seat' => $k, 'hand' => $g['players'][$k]['hand']] : null,
        'att' => $play ? $st['att'] : null, 'def' => $play ? $st['def'] : null,
        'took' => $play && $st['took'], 'first' => $st['first'],
        'table' => $table,
        'deck' => count($st['deck']), 'trump' => $st['trump'] !== '' ? $st['trump'] : null,
        'bottom' => $st['deck'] ? $st['deck'][0] : null, 'out' => $st['out'],
        'seq' => $g['seq'], 'log' => $log,
        'note' => $note,
        'talk' => $g['phase'] !== 'done',
        'fool' => $g['fool'] >= 0 ? $g['fool'] : null,
        'why' => $g['why'] !== '' ? $g['why'] : null,
    ];
    if ($open) { $view['hands'] = $hands ? $hands : new stdClass(); }
    return $view;
}

// --------------------------------------------------------------------------
//  Чат комнаты: один общий, пишут игроки и зрители, стирается при закрытии
// --------------------------------------------------------------------------

/**
 * Сообщение $user в чат комнаты $g. Ответ — [ошибка, сообщение]: 'over' —
 * комната закрыта (если закрылась, пока писали, строка тут же стирается),
 * 'empty' — писать нечего. Текст чистит cm_mafia_text: одна строка до 300
 * символов, ссылки и слова фильтра спрятаны.
 */
function cm_durak_say(PDO $pdo, array $g, array $user, string $text, int $nowMs): array {
    if ($g['phase'] === 'done') { return ['over', null]; }
    $uid = (int)($user['id'] ?? 0);
    $body = cm_mafia_text($text, chat_filter_rules($pdo));
    if ($body === '') { return ['empty', null]; }
    $k = dk_seat($g, $uid);
    $name = mb_substr($k >= 0 ? $g['players'][$k]['name'] : cm_display_name($user), 0, 64);
    $pdo->prepare('INSERT INTO cm_durak_chat (game_id, user_id, name, body, at_ms) VALUES (:g, :u, :n, :b, :at)')
        ->execute([':g' => $g['id'], ':u' => $uid, ':n' => $name, ':b' => $body, ':at' => $nowMs]);
    $mid = (int)$pdo->lastInsertId();
    $st = $pdo->prepare('SELECT phase FROM cm_durak WHERE id = :id');
    $st->execute([':id' => $g['id']]);
    if ($st->fetchColumn() === 'done') {
        $pdo->prepare('DELETE FROM cm_durak_chat WHERE id = :id')->execute([':id' => $mid]);
        return ['over', null];
    }
    return ['', ['id' => $mid, 'from' => $uid, 'name' => $name, 'text' => $body, 'at' => $nowMs]];
}

// Сообщения новее $after (0 — последние CM_DURAK_CHAT_LAST) по порядку.
function cm_durak_chat(PDO $pdo, array $g, int $after): array {
    if ($g['phase'] === 'done') { return []; }
    $cols = 'SELECT id, user_id, name, body, at_ms FROM cm_durak_chat WHERE game_id = :g';
    if ($after > 0) {
        $st = $pdo->prepare($cols . ' AND id > :a ORDER BY id LIMIT ' . CM_DURAK_CHAT_LAST);
        $st->execute([':g' => $g['id'], ':a' => $after]);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);
    } else {
        $st = $pdo->prepare($cols . ' ORDER BY id DESC LIMIT ' . CM_DURAK_CHAT_LAST);
        $st->execute([':g' => $g['id']]);
        $rows = array_reverse($st->fetchAll(PDO::FETCH_ASSOC));
    }
    $out = [];
    foreach ($rows as $r) {
        $out[] = ['id' => (int)$r['id'], 'from' => (int)$r['user_id'], 'name' => (string)$r['name'],
                  'text' => (string)$r['body'], 'at' => (int)$r['at_ms']];
    }
    return $out;
}

function cm_durak_chat_drop(PDO $pdo, int $id): void {
    $pdo->prepare('DELETE FROM cm_durak_chat WHERE game_id = :g')->execute([':g' => $id]);
}

// --------------------------------------------------------------------------
//  Сообщения в группе
// --------------------------------------------------------------------------

function cm_durak_link(string $bot, int $id): string {
    return 'https://t.me/' . ltrim($bot, '@') . '?startapp=dk' . $id;
}

function cm_durak_buttons(string $bot, int $id, string $key): array {
    return [[['text' => cm_t($key), 'url' => cm_durak_link($bot, $id)]]];
}

function cm_durak_who(array $g, int $uid): string {
    $k = dk_seat($g, $uid);
    return $k >= 0 ? cm_who($uid, $g['players'][$k]['name']) : cm_who($uid, 'id' . $uid);
}

function cm_durak_rules_text(array $rules): string {
    return cm_t('durak_rules', ['deck' => $rules['deck'], 'kind' => cm_t($rules['flip'] ? 'durak_r_flip' : 'durak_r_plain'),
        'throw' => cm_t($rules['throw'] === 'near' ? 'durak_r_near' : 'durak_r_all')])
        . ($rules['cheat'] ? cm_t('durak_r_cheat') : '');
}

function cm_durak_play_text(array $g): string {
    $names = [];
    foreach ($g['players'] as $p) { $names[] = cm_who($p['id'], $p['name']); }
    return cm_t('durak_play', ['n' => $g['round'], 'list' => implode(', ', $names), 'rules' => cm_durak_rules_text($g['rules'])]);
}

// Итог партии: дурак (или ничья) и кто каким вышел.
function cm_durak_result_text(array $g): string {
    $head = $g['why'] === 'draw' ? cm_t('durak_draw')
        : cm_t($g['why'] === 'fool' ? 'durak_fool' : 'durak_fool_' . $g['why'], ['who' => cm_durak_who($g, $g['fool'])]);
    $out = [];
    foreach ($g['players'] as $p) {
        if ($p['place'] > 0) { $out[$p['place']] = $p['place'] . '. ' . cm_who($p['id'], $p['name']); }
    }
    ksort($out);
    return $out ? $head . "\n" . cm_t('durak_places', ['list' => implode(' · ', $out)]) : $head;
}

/**
 * События $events (только что записанные) — в группу. start — правка
 * сообщения комнаты («Играют: …»); end — итог новым сообщением и правка
 * комнаты; close — правка «комната закрыта». Ход партии в группу не пишется.
 * Бота в чате больше нет — молча.
 */
function cm_durak_announce(PDO $pdo, array $cfg, callable $send, array $g, array $events, int $now): void {
    $edit = '';
    $line = '';
    foreach ($events as $e) {
        $t = (string)($e['t'] ?? '');
        if ($t === 'start') {
            $edit = cm_durak_play_text($g);
            $line = '';
        } elseif ($t === 'end') {
            $line = cm_durak_result_text($g);
            $edit = cm_durak_play_text($g) . "\n\n" . $line;
        } elseif ($t === 'close') {
            $edit = $g['round'] > 0 && $g['fool'] >= 0
                ? cm_durak_play_text($g) . "\n\n" . cm_durak_result_text($g) . "\n" . cm_t('durak_closed')
                : cm_t('durak_closed_lobby');
        }
    }
    if ($edit === '' && $line === '') { return; }
    $ctx = cm_tick_ctx($pdo, $cfg, $send, $g['chat_id'], $now);
    if ($ctx === null || $ctx['bot'] === '') { return; }
    $bot = (string)$ctx['bot'];
    $key = ['play' => 'durak_btn_open', 'done' => 'durak_btn_view'][$g['phase']] ?? 'durak_btn_room';
    if ($line !== '') {
        cm_say($ctx, $g['chat_id'], $line, ['buttons' => cm_durak_buttons($bot, $g['id'], $key)]);
    }
    if ($edit !== '') {
        cm_edit($ctx, $g['msg_id'], $edit, cm_durak_buttons($bot, $g['id'], $key));
    }
}

// Из cm_games_tick раз в минуту: комнаты, где вышел срок, а в мини-приложении
// никто не сидит. Сколько сдвинуто.
function cm_durak_tick(PDO $pdo, array $cfg, callable $send, int $now): int {
    if (!cm_durak_ready($pdo)) { return 0; }
    $st = $pdo->prepare("SELECT id FROM cm_durak WHERE phase <> 'done' AND due_at > 0 AND due_at <= :ms ORDER BY id LIMIT 50");
    $st->execute([':ms' => $now * 1000]);
    $n = 0;
    foreach ($st->fetchAll(PDO::FETCH_COLUMN) as $id) {
        [, $g, $events] = cm_durak_do($pdo, (int)$id, null, null, $now * 1000);
        if ($g === null || !$events) { continue; }
        cm_durak_announce($pdo, $cfg, $send, $g, $events, $now);
        $n++;
    }
    // Строки, записанные в миг закрытия комнаты, мимо cm_durak_chat_drop.
    $pdo->exec("DELETE FROM cm_durak_chat WHERE game_id IN (SELECT id FROM cm_durak WHERE phase = 'done')");
    return $n;
}

// --------------------------------------------------------------------------
//  Команды
// --------------------------------------------------------------------------

// «дурак» / «/durak» в группе — комната с кнопкой. Без префикса ответом на
// чужое сообщение — не команда (слово часто пишут как ругательство): молча.
// У создателя уже есть незакрытая комната — её кнопка (сначала шаг по
// времени: лобби могло истечь).
function cm_cmd_durak(array $ctx, array $cmd): void {
    $reply = cm_reply_of($ctx['msg']);
    if (!$cmd['prefixed'] && $reply !== null && (int)($reply['from']['id'] ?? 0) !== (int)$ctx['actor']) { return; }
    if (!cm_need3($ctx)) { return; }
    $pdo = $ctx['pdo'];
    if (!cm_durak_ready($pdo)) {
        cm_reply($ctx, cm_t('not_ready2'));
        return;
    }
    $bot = (string)$ctx['bot'];
    if (!preg_match('/^[A-Za-z0-9_]{3,64}\z/', $bot)) {
        cm_reply($ctx, cm_t('durak_no_bot'));
        return;
    }
    $chatId = (int)$ctx['chat']['chat_id'];
    $nowMs = (int)$ctx['now'] * 1000;
    $open = cm_durak_open($pdo, $chatId, (int)$ctx['actor']);
    if ($open !== null) {
        [, $g, $events] = cm_durak_do($pdo, $open['id'], null, null, $nowMs);
        if ($g !== null && $events) { cm_durak_announce($pdo, $ctx['cfg'], $ctx['send'], $g, $events, (int)$ctx['now']); }
        if ($g !== null && $g['phase'] !== 'done') {
            cm_reply($ctx, cm_t('durak_busy'), true, ['buttons' => cm_durak_buttons($bot, $g['id'], 'durak_btn_room')]);
            return;
        }
    }
    $from = is_array($ctx['msg']['from'] ?? null) ? $ctx['msg']['from'] : ['id' => $ctx['actor']];
    $u = (string)($from['username'] ?? '');
    $host = dk_new_player((int)$ctx['actor'], cm_display_name($from), preg_match('~^[A-Za-z]\w{3,31}\z~', $u) ? $u : '');
    $pdo->prepare("INSERT INTO cm_durak (chat_id, host_id, msg_id, phase, round_no, phase_at, due_at, rules, players, state,
                   log, fool, why, rev, created_at)
                   VALUES (:c, :h, 0, 'lobby', 0, :pa, :d, :ru, :p, :s, '[]', -1, '', 0, :n)")
        ->execute([':c' => $chatId, ':h' => $host['id'], ':pa' => $nowMs, ':d' => $nowMs + CM_DURAK_SPAN['lobby'] * 1000,
                   ':ru' => cm_mafia_json(CM_DURAK_RULES), ':p' => cm_mafia_json([$host]),
                   ':s' => cm_mafia_json(['seq' => 0] + dk_blank_state()), ':n' => (int)$ctx['now']]);
    $g = cm_durak_get($pdo, (int)$pdo->lastInsertId());
    $mid = cm_reply($ctx, cm_t('durak_room', ['host' => cm_durak_who($g, $g['host_id'])]), false,
        ['buttons' => cm_durak_buttons($bot, $g['id'], 'durak_btn_room')]);
    if ($mid <= 0) {
        $pdo->prepare('DELETE FROM cm_durak WHERE id = :id')->execute([':id' => $g['id']]);
        return;
    }
    $pdo->prepare('UPDATE cm_durak SET msg_id = :m WHERE id = :id')->execute([':m' => $mid, ':id' => $g['id']]);
}

// «топ дурак» — лучшие по победам в чате, ничьи видны.
function cm_cmd_durak_top(array $ctx, array $cmd): void {
    if (!cm_need3($ctx)) { return; }
    cm_game_top($ctx, 'durak', 'durak_top_head', 'durak_top_empty', true);
}
