<?php
// Морской бой (просьба владельца 07.12.2026: «Давай морской бой сделаем,
// тактика как с мафией … и внутренний чат»). Решения владельца: комната,
// где создатель играет с первым вошедшим, остальные смотрят; ответом или
// @ником — вызов только этому человеку; классика 10×10; 30 с на выстрел,
// иначе бот стреляет за игрока; в чате комнаты пишут игроки и зрители.
// Спека с контрактом — docs/superpowers/specs/2026-12-07-tg-seabattle-design.md.
//
// «морской бой» в группе → сообщение комнаты с кнопкой
// t.me/<бот>?startapp=sb<id> (tg-app.php → js/tg-sea.js, запросы —
// api/cm_sea.php). Второй игрок сел — сразу расстановка (90 с), оба готовы —
// бой. Сроки двигает любой запрос комнаты (мини-приложение спрашивает раз в
// 2 с), а когда в комнате никого — cron (cm_sea_tick). Бот правит сообщение
// комнаты при посадке второго игрока и в конце, итог пишет одним сообщением.
//
// Правила — чистые функции sb_* над массивом игры, без базы и Telegram.
// Хранение, сообщения и команда — cm_sea_*. Комната — одна строка cm_sea:
// игроки (флот, клетки своего поля, счёт) и журнал лежат в JSON. Изменение
// пишется условием «rev не менялся», столкновение — повтор.
//
// Поле игрока — строка из 100 символов (клетка r * 10 + c): '.' — нет
// выстрела, 'o' — промах, 'a' — открыто вокруг потопленного, 'x' —
// попадание. Корабль — [r, c, длина, 'h' | 'v'] (вправо / вниз от r, c).
// Журнал (log): join, battle, shot, end — его же читает мини-приложение.
//
// Просрочка выстрела: бот стреляет за игрока в случайную клетку, late + 1;
// свой выстрел обнуляет late. CM_SEA_LATE просрочек подряд — поражение, а
// если соперник свой прошлый ход тоже просрочил — конец без победителя: оба
// ушли. Сроки догоняются по порядку (следующий — прошлый срок + 30 с), так
// что редкий cron доигрывает так же, как живой опрос.

const CM_SEA_SIZE  = 10;
const CM_SEA_FLEET = [4, 3, 3, 2, 2, 2, 1, 1, 1, 1];
const CM_SEA_SPAN  = ['lobby' => 900, 'place' => 90, 'battle' => 30];
const CM_SEA_LATE  = 3;
const CM_SEA_LOG   = 20;
const CM_SEA_ACTS_PER_HOUR = 600;
const CM_SEA_PHOTOS_PER_HOUR = 30;
const CM_SEA_SAY_PER_MIN = 20;
const CM_SEA_CHAT_LAST = 200;
const CM_SEA_SCORED = ['fleet', 'late', 'gave'];

// --------------------------------------------------------------------------
//  Поле
// --------------------------------------------------------------------------

function sb_ship_cells(array $s): array {
    $out = [];
    for ($i = 0; $i < $s[2]; $i++) {
        $out[] = $s[3] === 'h' ? $s[0] * CM_SEA_SIZE + $s[1] + $i : ($s[0] + $i) * CM_SEA_SIZE + $s[1];
    }
    return $out;
}

// Соседи клетки по восьми сторонам в пределах поля.
function sb_around(int $cell): array {
    $r = intdiv($cell, CM_SEA_SIZE);
    $c = $cell % CM_SEA_SIZE;
    $out = [];
    for ($dr = -1; $dr <= 1; $dr++) {
        for ($dc = -1; $dc <= 1; $dc++) {
            $nr = $r + $dr;
            $nc = $c + $dc;
            if (($dr || $dc) && $nr >= 0 && $nr < CM_SEA_SIZE && $nc >= 0 && $nc < CM_SEA_SIZE) { $out[] = $nr * CM_SEA_SIZE + $nc; }
        }
    }
    return $out;
}

function sb_fits(array $s): bool {
    [$r, $c, $len, $dir] = $s;
    if ($len < 1 || $r < 0 || $c < 0 || ($dir !== 'h' && $dir !== 'v')) { return false; }
    return $dir === 'h' ? ($r < CM_SEA_SIZE && $c + $len <= CM_SEA_SIZE) : ($c < CM_SEA_SIZE && $r + $len <= CM_SEA_SIZE);
}

// Флот по правилам: ровно CM_SEA_FLEET по длинам, в поле, без наложений и
// касаний (даже углом).
function sb_fleet_ok(array $ships): bool {
    if (count($ships) !== count(CM_SEA_FLEET)) { return false; }
    $lens = [];
    $owner = array_fill(0, CM_SEA_SIZE * CM_SEA_SIZE, -1);
    foreach ($ships as $k => $s) {
        if (!sb_fits($s)) { return false; }
        $lens[] = $s[2];
        foreach (sb_ship_cells($s) as $cell) {
            if ($owner[$cell] !== -1) { return false; }
            $owner[$cell] = $k;
        }
    }
    $want = CM_SEA_FLEET;
    rsort($lens);
    rsort($want);
    if ($lens !== $want) { return false; }
    foreach ($owner as $cell => $k) {
        if ($k < 0) { continue; }
        foreach (sb_around($cell) as $n) {
            if ($owner[$n] !== -1 && $owner[$n] !== $k) { return false; }
        }
    }
    return true;
}

// Флот из тела запроса ([{r, c, len, dir}] ×10) → [[r, c, len, dir]]; null —
// не тот вид. Правила проверяет sb_fleet_ok.
function sb_fleet_in($fleet): ?array {
    if (!is_array($fleet) || count($fleet) !== count(CM_SEA_FLEET) || array_keys($fleet) !== range(0, count($fleet) - 1)) { return null; }
    $out = [];
    foreach ($fleet as $s) {
        if (!is_array($s) || !is_int($s['r'] ?? null) || !is_int($s['c'] ?? null) || !is_int($s['len'] ?? null)
            || !in_array($s['dir'] ?? null, ['h', 'v'], true)) { return null; }
        $out[] = [$s['r'], $s['c'], $s['len'], $s['dir']];
    }
    return $out;
}

// Случайный флот: от длинных к коротким, место — случайное из всех
// свободных (с запасом вокруг уже стоящих).
function sb_random_fleet(callable $rand): array {
    for ($try = 0; $try < 100; $try++) {
        $busy = array_fill(0, CM_SEA_SIZE * CM_SEA_SIZE, false);
        $ships = [];
        foreach (CM_SEA_FLEET as $len) {
            $spots = [];
            foreach (['h', 'v'] as $dir) {
                for ($r = 0; $r < CM_SEA_SIZE; $r++) {
                    for ($c = 0; $c < CM_SEA_SIZE; $c++) {
                        $s = [$r, $c, $len, $dir];
                        if ($len === 1 && $dir === 'v') { continue; }
                        if (!sb_fits($s)) { continue; }
                        $free = true;
                        foreach (sb_ship_cells($s) as $cell) {
                            if ($busy[$cell]) { $free = false; break; }
                        }
                        if ($free) { $spots[] = $s; }
                    }
                }
            }
            if (!$spots) { continue 2; }
            $s = $spots[(int)$rand(0, count($spots) - 1)];
            $ships[] = $s;
            foreach (sb_ship_cells($s) as $cell) {
                $busy[$cell] = true;
                foreach (sb_around($cell) as $n) { $busy[$n] = true; }
            }
        }
        return $ships;
    }
    return [];
}

function sb_ship_at(array $ships, int $cell): int {
    foreach ($ships as $k => $s) {
        if (in_array($cell, sb_ship_cells($s), true)) { return $k; }
    }
    return -1;
}

function sb_sunk(array $s, string $cells): bool {
    foreach (sb_ship_cells($s) as $cell) {
        if ($cells[$cell] !== 'x') { return false; }
    }
    return true;
}

// Кораблей на плаву у игрока $p; флота ещё нет — весь флот.
function sb_afloat(array $p): int {
    if (!$p['fleet']) { return count(CM_SEA_FLEET); }
    $n = 0;
    foreach ($p['fleet'] as $s) {
        if (!sb_sunk($s, $p['cells'])) { $n++; }
    }
    return $n;
}

// --------------------------------------------------------------------------
//  Партия
// --------------------------------------------------------------------------

function sb_new_player(int $id, string $name, string $username): array {
    return ['id' => $id, 'name' => $name, 'u' => $username, 'fleet' => [], 'ready' => false,
            'cells' => str_repeat('.', CM_SEA_SIZE * CM_SEA_SIZE), 'late' => 0, 'shots' => 0, 'hits' => 0];
}

function sb_seat(array $g, int $uid): int {
    foreach ($g['players'] as $k => $p) {
        if ($p['id'] === $uid) { return $k; }
    }
    return -1;
}

function sb_end(array $g, int $win, string $why, int $ms): array {
    $g['phase'] = 'done';
    $g['phase_at'] = $ms;
    $g['due_at'] = 0;
    $g['turn'] = 0;
    $g['winner'] = $win;
    $g['why'] = $why;
    $g['log'][] = ['t' => 'end', 'win' => $win, 'why' => $why];
    return $g;
}

// Бой: первый стрелок — жребий.
function sb_battle(array $g, callable $rand, int $ms): array {
    $first = $g['players'][(int)$rand(0, 1)]['id'];
    $g['phase'] = 'battle';
    $g['phase_at'] = $ms;
    $g['due_at'] = $ms + CM_SEA_SPAN['battle'] * 1000;
    $g['turn'] = $first;
    $g['first'] = $first;
    $g['log'][] = ['t' => 'battle', 'first' => $first];
    return $g;
}

// Выстрел игрока с места $k в клетку $cell поля соперника (клетка уже
// проверена). Промах — ход соперника; попадание — стреляет ещё; потоплен —
// клетки вокруг открываются; потоплен последний — победа.
function sb_shoot(array $g, int $k, int $cell, bool $auto, int $ms): array {
    $o = 1 - $k;
    $cells = $g['players'][$o]['cells'];
    $ships = $g['players'][$o]['fleet'];
    $si = sb_ship_at($ships, $cell);
    $g['players'][$k]['shots']++;
    if ($si < 0) {
        $cells[$cell] = 'o';
        $res = 'miss';
    } else {
        $cells[$cell] = 'x';
        $g['players'][$k]['hits']++;
        $res = 'hit';
        if (sb_sunk($ships[$si], $cells)) {
            $res = 'sunk';
            foreach (sb_ship_cells($ships[$si]) as $sc) {
                foreach (sb_around($sc) as $n) {
                    if ($cells[$n] === '.') { $cells[$n] = 'a'; }
                }
            }
        }
    }
    $g['players'][$o]['cells'] = $cells;
    $g['log'][] = ['t' => 'shot', 'by' => $g['players'][$k]['id'], 'cell' => $cell, 'res' => $res, 'auto' => $auto];
    if ($res === 'sunk' && sb_afloat($g['players'][$o]) === 0) {
        return sb_end($g, $g['players'][$k]['id'], 'fleet', $ms);
    }
    if ($res === 'miss') { $g['turn'] = $g['players'][$o]['id']; }
    $g['due_at'] = $ms + CM_SEA_SPAN['battle'] * 1000;
    return $g;
}

// Просрочка выстрела в момент срока: бот стреляет за игрока или конец.
function sb_timeout(array $g, callable $rand): array {
    $ms = $g['due_at'];
    $k = sb_seat($g, $g['turn']);
    $o = 1 - $k;
    $late = $g['players'][$k]['late'] + 1;
    $g['players'][$k]['late'] = $late;
    if ($late >= CM_SEA_LATE) {
        return $g['players'][$o]['late'] > 0 ? sb_end($g, 0, 'idle', $ms) : sb_end($g, $g['players'][$o]['id'], 'late', $ms);
    }
    $free = [];
    $cells = $g['players'][$o]['cells'];
    for ($i = 0; $i < CM_SEA_SIZE * CM_SEA_SIZE; $i++) {
        if ($cells[$i] === '.') { $free[] = $i; }
    }
    return sb_shoot($g, $k, $free[(int)$rand(0, count($free) - 1)], true, $ms);
}

// Шаг по времени. null — менять нечего.
function sb_advance(array $g, int $nowMs, callable $rand): ?array {
    $due = $g['due_at'] > 0 && $nowMs >= $g['due_at'];
    switch ($g['phase']) {
        case 'lobby':
            return $due ? sb_end($g, 0, 'lobby', $g['due_at']) : null;
        case 'place':
            if (!$due) { return null; }
            foreach ($g['players'] as $k => $p) {
                if (!$p['ready']) {
                    $g['players'][$k]['fleet'] = sb_random_fleet($rand);
                    $g['players'][$k]['ready'] = true;
                }
            }
            $g = sb_battle($g, $rand, $g['due_at']);
            return $nowMs >= $g['due_at'] ? sb_advance($g, $nowMs, $rand) : $g;
        case 'battle':
            if (!$due) { return null; }
            for ($i = 0; $i < 400 && $g['phase'] === 'battle' && $nowMs >= $g['due_at']; $i++) {
                $g = sb_timeout($g, $rand);
            }
            return $g;
    }
    return null;
}

/**
 * Действие из мини-приложения. $body — тело запроса (act, fleet, cell),
 * $user — человек из initData. Ответ — [ошибка, игра или null — менять
 * нечего]. Ошибки: phase — не та фаза, over — партия кончилась, player — не
 * игрок, full — места заняты, invite — вызван другой, fleet — флот неверный,
 * turn — не твой ход, cell — клетка неверная или уже открыта.
 */
function sb_apply(array $g, array $user, array $body, int $nowMs, callable $rand): array {
    $uid = (int)($user['id'] ?? 0);
    $act = is_string($body['act'] ?? null) ? $body['act'] : '';
    if ($g['phase'] === 'done') { return ['over', null]; }
    $k = sb_seat($g, $uid);
    if ($act === 'join') {
        if ($g['phase'] !== 'lobby') { return [$k >= 0 ? '' : 'full', null]; }
        if ($k >= 0) { return ['', null]; }
        if (count($g['players']) >= 2) { return ['full', null]; }
        if ($g['invite_id'] > 0 && $g['invite_id'] !== $uid) { return ['invite', null]; }
        $u = (string)($user['username'] ?? '');
        $g['players'][] = sb_new_player($uid, cm_display_name($user), preg_match('~^[A-Za-z]\w{3,31}\z~', $u) ? $u : '');
        $g['phase'] = 'place';
        $g['phase_at'] = $nowMs;
        $g['due_at'] = $nowMs + CM_SEA_SPAN['place'] * 1000;
        $g['log'][] = ['t' => 'join', 'id' => $uid];
        return ['', $g];
    }
    if ($act === 'leave') {
        if ($g['phase'] === 'lobby') {
            return $uid === $g['host_id'] ? ['', sb_end($g, 0, 'host', $nowMs)] : ['', null];
        }
        if ($k < 0) { return ['player', null]; }
        return ['', sb_end($g, $g['players'][1 - $k]['id'], 'gave', $nowMs)];
    }
    if ($act === 'place') {
        if ($g['phase'] !== 'place') { return ['phase', null]; }
        if ($k < 0) { return ['player', null]; }
        $fleet = sb_fleet_in($body['fleet'] ?? null);
        if ($fleet === null || !sb_fleet_ok($fleet)) { return ['fleet', null]; }
        $g['players'][$k]['fleet'] = $fleet;
        $g['players'][$k]['ready'] = true;
        $all = true;
        foreach ($g['players'] as $p) { $all = $all && $p['ready']; }
        return ['', $all ? sb_battle($g, $rand, $nowMs) : $g];
    }
    if ($act === 'shoot') {
        if ($g['phase'] !== 'battle') { return ['phase', null]; }
        if ($k < 0) { return ['player', null]; }
        if ($g['turn'] !== $uid) { return ['turn', null]; }
        $cell = $body['cell'] ?? null;
        if (!is_int($cell) || $cell < 0 || $cell >= CM_SEA_SIZE * CM_SEA_SIZE || $g['players'][1 - $k]['cells'][$cell] !== '.') {
            return ['cell', null];
        }
        $g['players'][$k]['late'] = 0;
        return ['', sb_shoot($g, $k, $cell, false, $nowMs)];
    }
    return ['phase', null];
}

// --------------------------------------------------------------------------
//  Хранение
// --------------------------------------------------------------------------

function cm_sea_ready(PDO $pdo): bool {
    try {
        $pdo->query('SELECT 1 FROM cm_sea LIMIT 1');
        $pdo->query('SELECT 1 FROM cm_sea_chat LIMIT 1');
        return true;
    } catch (PDOException $e) {
        return false;
    }
}

function cm_sea_get(PDO $pdo, int $id): ?array {
    $st = $pdo->prepare('SELECT * FROM cm_sea WHERE id = :id');
    $st->execute([':id' => $id]);
    $r = $st->fetch(PDO::FETCH_ASSOC);
    if (!$r) { return null; }
    $g = ['id' => (int)$r['id'], 'chat_id' => (int)$r['chat_id'], 'host_id' => (int)$r['host_id'],
          'invite_id' => (int)$r['invite_id'], 'invite_name' => (string)$r['invite_name'], 'msg_id' => (int)$r['msg_id'],
          'phase' => (string)$r['phase'], 'turn' => (int)$r['turn_id'], 'first' => (int)$r['first_id'],
          'phase_at' => (int)$r['phase_at'], 'due_at' => (int)$r['due_at'], 'winner' => (int)$r['winner'],
          'why' => (string)$r['why'], 'rev' => (int)$r['rev'], 'created_at' => (int)$r['created_at'],
          'players' => [], 'log' => cm_mafia_decode((string)$r['log'])];
    foreach (cm_mafia_decode((string)$r['players']) as $p) {
        $fleet = [];
        foreach ((array)($p['fleet'] ?? []) as $s) { $fleet[] = [(int)$s[0], (int)$s[1], (int)$s[2], (string)$s[3]]; }
        $cells = (string)($p['cells'] ?? '');
        $g['players'][] = ['id' => (int)$p['id'], 'name' => (string)$p['name'], 'u' => (string)($p['u'] ?? ''),
            'fleet' => $fleet, 'ready' => (bool)($p['ready'] ?? false),
            'cells' => strlen($cells) === CM_SEA_SIZE * CM_SEA_SIZE ? $cells : str_repeat('.', CM_SEA_SIZE * CM_SEA_SIZE),
            'late' => (int)($p['late'] ?? 0), 'shots' => (int)($p['shots'] ?? 0), 'hits' => (int)($p['hits'] ?? 0)];
    }
    return $g;
}

// Незаконченная комната создателя $hostId в чате; null — нет.
function cm_sea_open(PDO $pdo, int $chatId, int $hostId): ?array {
    $st = $pdo->prepare("SELECT id FROM cm_sea WHERE chat_id = :c AND host_id = :h AND phase <> 'done' ORDER BY id DESC LIMIT 1");
    $st->execute([':c' => $chatId, ':h' => $hostId]);
    $id = $st->fetchColumn();
    return $id !== false ? cm_sea_get($pdo, (int)$id) : null;
}

// Записать $new поверх $old, если с чтения её никто не менял.
function cm_sea_save(PDO $pdo, array $old, array $new): bool {
    $st = $pdo->prepare('UPDATE cm_sea SET phase = :ph, turn_id = :t, first_id = :f, phase_at = :pa, due_at = :d,
        players = :p, log = :l, winner = :w, why = :y, rev = :nrev WHERE id = :id AND rev = :rev');
    $st->execute([':ph' => $new['phase'], ':t' => $new['turn'], ':f' => $new['first'], ':pa' => $new['phase_at'],
                  ':d' => $new['due_at'], ':p' => cm_mafia_json($new['players']), ':l' => cm_mafia_json($new['log']),
                  ':w' => $new['winner'], ':y' => $new['why'], ':nrev' => $old['rev'] + 1, ':id' => $old['id'], ':rev' => $old['rev']]);
    return $st->rowCount() > 0;
}

// Счёт в cm_game_stats (вид sea): победа и поражение — только у сыгранной
// партии (потоплен флот, просрочки, сдался).
function cm_sea_score(PDO $pdo, array $g): void {
    if ($g['winner'] <= 0 || !in_array($g['why'], CM_SEA_SCORED, true) || count($g['players']) !== 2) { return; }
    foreach ($g['players'] as $p) {
        cm_game_score($pdo, $g['chat_id'], $p['id'], 'sea', $p['id'] === $g['winner'] ? 'wins' : 'losses');
    }
}

/**
 * Изменить комнату $id: шаг по времени, действие $body человека $user (null
 * — только опрос), снова шаг. Пишется, только если что-то поменялось;
 * столкновение с другим запросом — до 3 повторов. Ответ — [ошибка, игра,
 * новые события журнала]; ошибка 'none' — комнаты нет, 'busy' — не удалось
 * записать.
 */
function cm_sea_do(PDO $pdo, int $id, ?array $user, ?array $body, int $nowMs, ?callable $rand = null): array {
    $rand = $rand ?? function (int $min, int $max): int { return random_int($min, $max); };
    for ($try = 0; $try < 3; $try++) {
        $g = cm_sea_get($pdo, $id);
        if ($g === null) { return ['none', null, []]; }
        $n = $g;
        $changed = false;
        $a = sb_advance($n, $nowMs, $rand);
        if ($a !== null) {
            $n = $a;
            $changed = true;
        }
        $err = '';
        if ($user !== null && $body !== null) {
            [$err, $b] = sb_apply($n, $user, $body, $nowMs, $rand);
            if ($b !== null) {
                $n = $b;
                $changed = true;
            }
        }
        if (!$changed) { return [$err, $g, []]; }
        if (!cm_sea_save($pdo, $g, $n)) { continue; }
        $n = cm_sea_get($pdo, $id);
        if ($g['phase'] !== 'done' && $n['phase'] === 'done') {
            cm_sea_score($pdo, $n);
            cm_sea_chat_drop($pdo, $id);
        }
        return [$err, $n, array_slice($n['log'], count($g['log']))];
    }
    return ['busy', cm_sea_get($pdo, $id), []];
}

// --------------------------------------------------------------------------
//  Комната глазами спрашивающего — контракт мини-приложения (js/tg-sea.js)
// --------------------------------------------------------------------------

function cm_sea_ships(array $p, bool $all): array {
    $out = [];
    foreach ($p['fleet'] as $s) {
        $sunk = sb_sunk($s, $p['cells']);
        if ($all || $sunk) { $out[] = ['r' => $s[0], 'c' => $s[1], 'len' => $s[2], 'dir' => $s[3], 'sunk' => $sunk]; }
    }
    return $out;
}

function cm_sea_view(array $g, int $uid, int $nowMs): array {
    $k = sb_seat($g, $uid);
    $done = $g['phase'] === 'done';
    $players = [];
    $boards = [];
    foreach ($g['players'] as $p) {
        $players[] = ['id' => $p['id'], 'name' => $p['name'], 'username' => $p['u'] !== '' ? $p['u'] : null,
                      'ready' => $p['ready'], 'late' => $p['late'], 'afloat' => sb_afloat($p),
                      'shots' => $p['shots'], 'hits' => $p['hits']];
        if (count($g['players']) === 2) {
            $boards[(string)$p['id']] = ['cells' => $p['cells'], 'ships' => cm_sea_ships($p, $done || $p['id'] === $uid)];
        }
    }
    $shots = [];
    $n = 0;
    foreach ($g['log'] as $e) {
        if (($e['t'] ?? '') !== 'shot') { continue; }
        $n++;
        $shots[] = ['n' => $n, 'by' => (int)$e['by'], 'cell' => (int)$e['cell'], 'res' => (string)$e['res'], 'auto' => (bool)$e['auto']];
    }
    return [
        'ok' => true, 'id' => $g['id'], 'rev' => $g['rev'], 'now' => $nowMs,
        'phase' => $g['phase'],
        'due' => $g['due_at'] > 0 ? $g['due_at'] : null,
        'span' => $done ? 0 : CM_SEA_SPAN[$g['phase']] * 1000,
        'host' => $g['host_id'],
        'invite' => $g['invite_id'] > 0 ? ['id' => $g['invite_id'], 'name' => $g['invite_name']] : null,
        'turn' => $g['phase'] === 'battle' ? $g['turn'] : null,
        'first' => $g['first'] > 0 ? $g['first'] : null,
        'players' => $players,
        'me' => $k >= 0 ? ['id' => $uid, 'seat' => $k] : null,
        'boards' => $boards ? $boards : new stdClass(),
        'fleet' => CM_SEA_FLEET, 'size' => CM_SEA_SIZE,
        'seq' => $n, 'log' => array_slice($shots, -CM_SEA_LOG),
        'talk' => !$done,
        'winner' => $done ? $g['winner'] : null,
        'why' => $done ? $g['why'] : null,
    ];
}

// --------------------------------------------------------------------------
//  Чат комнаты: один общий, пишут игроки и зрители, стирается после партии
// --------------------------------------------------------------------------

/**
 * Сообщение $user в чат комнаты $g. Ответ — [ошибка, сообщение]: 'over' —
 * партия кончилась (если кончилась, пока писали, строка тут же стирается),
 * 'empty' — писать нечего. Текст чистит cm_mafia_text: одна строка до 300
 * символов, ссылки и слова фильтра спрятаны.
 */
function cm_sea_say(PDO $pdo, array $g, array $user, string $text, int $nowMs): array {
    if ($g['phase'] === 'done') { return ['over', null]; }
    $uid = (int)($user['id'] ?? 0);
    $body = cm_mafia_text($text, chat_filter_rules($pdo));
    if ($body === '') { return ['empty', null]; }
    $k = sb_seat($g, $uid);
    $name = mb_substr($k >= 0 ? $g['players'][$k]['name'] : cm_display_name($user), 0, 64);
    $pdo->prepare('INSERT INTO cm_sea_chat (game_id, user_id, name, body, at_ms) VALUES (:g, :u, :n, :b, :at)')
        ->execute([':g' => $g['id'], ':u' => $uid, ':n' => $name, ':b' => $body, ':at' => $nowMs]);
    $mid = (int)$pdo->lastInsertId();
    $st = $pdo->prepare('SELECT phase FROM cm_sea WHERE id = :id');
    $st->execute([':id' => $g['id']]);
    if ($st->fetchColumn() === 'done') {
        $pdo->prepare('DELETE FROM cm_sea_chat WHERE id = :id')->execute([':id' => $mid]);
        return ['over', null];
    }
    return ['', ['id' => $mid, 'from' => $uid, 'name' => $name, 'text' => $body, 'at' => $nowMs]];
}

// Сообщения новее $after (0 — последние CM_SEA_CHAT_LAST) по порядку.
function cm_sea_chat(PDO $pdo, array $g, int $after): array {
    if ($g['phase'] === 'done') { return []; }
    $cols = 'SELECT id, user_id, name, body, at_ms FROM cm_sea_chat WHERE game_id = :g';
    if ($after > 0) {
        $st = $pdo->prepare($cols . ' AND id > :a ORDER BY id LIMIT ' . CM_SEA_CHAT_LAST);
        $st->execute([':g' => $g['id'], ':a' => $after]);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);
    } else {
        $st = $pdo->prepare($cols . ' ORDER BY id DESC LIMIT ' . CM_SEA_CHAT_LAST);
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

function cm_sea_chat_drop(PDO $pdo, int $id): void {
    $pdo->prepare('DELETE FROM cm_sea_chat WHERE game_id = :g')->execute([':g' => $id]);
}

// --------------------------------------------------------------------------
//  Сообщения в группе
// --------------------------------------------------------------------------

function cm_sea_link(string $bot, int $id): string {
    return 'https://t.me/' . ltrim($bot, '@') . '?startapp=sb' . $id;
}

function cm_sea_buttons(string $bot, int $id, string $key): array {
    return [[['text' => cm_t($key), 'url' => cm_sea_link($bot, $id)]]];
}

function cm_sea_who(array $g, int $uid): string {
    $k = sb_seat($g, $uid);
    return $k >= 0 ? cm_who($uid, $g['players'][$k]['name']) : cm_who($uid, 'id' . $uid);
}

function cm_sea_room_text(array $g): string {
    $host = cm_sea_who($g, $g['host_id']);
    return $g['invite_id'] > 0
        ? cm_t('sea_invite', ['host' => $host, 'to' => cm_who($g['invite_id'], $g['invite_name'])])
        : cm_t('sea_room', ['host' => $host]);
}

function cm_sea_vs_text(array $g): string {
    return cm_t('sea_vs', ['a' => cm_sea_who($g, $g['players'][0]['id']), 'b' => cm_sea_who($g, $g['players'][1]['id'])]);
}

// Итог: победитель, как кончилось, выстрелы и меткость победителя.
function cm_sea_result_text(array $g): string {
    if ($g['why'] === 'idle') { return cm_t('sea_idle'); }
    $k = sb_seat($g, $g['winner']);
    $w = $g['players'][$k];
    $l = $g['players'][1 - $k];
    $acc = $w['shots'] > 0 ? (int)round($w['hits'] * 100 / $w['shots']) : 0;
    $head = cm_t('sea_win_' . $g['why'], ['win' => cm_who($w['id'], $w['name']), 'lose' => cm_who($l['id'], $l['name'])]);
    return $w['shots'] > 0 ? $head . "\n" . cm_t('sea_stats', ['shots' => $w['shots'], 'acc' => $acc]) : $head;
}

/**
 * События $events (только что записанные) — в группу. join — правка
 * сообщения комнаты («A против B»); конец — итог новым сообщением и правка
 * комнаты; комната закрыта без игры — только правка. Ход боя в группу не
 * пишется. Бота в чате больше нет — молча.
 */
function cm_sea_announce(PDO $pdo, array $cfg, callable $send, array $g, array $events, int $now): void {
    $edit = '';
    $line = '';
    foreach ($events as $e) {
        $t = (string)($e['t'] ?? '');
        if ($t === 'join') {
            $edit = cm_sea_vs_text($g);
        } elseif ($t === 'end') {
            $why = (string)($e['why'] ?? '');
            if ($why === 'lobby' || $why === 'host') {
                $edit = cm_t('sea_closed');
            } else {
                $line = cm_sea_result_text($g);
                $edit = cm_sea_vs_text($g) . "\n\n" . $line;
            }
        }
    }
    if ($edit === '' && $line === '') { return; }
    $ctx = cm_tick_ctx($pdo, $cfg, $send, $g['chat_id'], $now);
    if ($ctx === null || $ctx['bot'] === '') { return; }
    $bot = (string)$ctx['bot'];
    $key = $g['phase'] === 'done' ? 'sea_btn_view' : 'sea_btn_open';
    if ($line !== '') {
        cm_say($ctx, $g['chat_id'], $line, ['buttons' => cm_sea_buttons($bot, $g['id'], $key)]);
    }
    if ($edit !== '') {
        cm_edit($ctx, $g['msg_id'], $edit, cm_sea_buttons($bot, $g['id'], $key));
    }
}

// Из cm_games_tick раз в минуту: комнаты, где вышел срок, а в мини-приложении
// никто не сидит. Сколько сдвинуто.
function cm_sea_tick(PDO $pdo, array $cfg, callable $send, int $now): int {
    if (!cm_sea_ready($pdo)) { return 0; }
    $st = $pdo->prepare("SELECT id FROM cm_sea WHERE phase <> 'done' AND due_at > 0 AND due_at <= :ms ORDER BY id LIMIT 50");
    $st->execute([':ms' => $now * 1000]);
    $n = 0;
    foreach ($st->fetchAll(PDO::FETCH_COLUMN) as $id) {
        [, $g, $events] = cm_sea_do($pdo, (int)$id, null, null, $now * 1000);
        if ($g === null || !$events) { continue; }
        cm_sea_announce($pdo, $cfg, $send, $g, $events, $now);
        $n++;
    }
    // Строки, записанные в миг конца партии, мимо cm_sea_chat_drop.
    $pdo->exec("DELETE FROM cm_sea_chat WHERE game_id IN (SELECT id FROM cm_sea WHERE phase = 'done')");
    return $n;
}

// --------------------------------------------------------------------------
//  Команды
// --------------------------------------------------------------------------

// «морской бой» / «/seabattle» в группе — комната с кнопкой; ответом или
// @ником — вызов только этому человеку. У создателя уже есть незаконченная —
// её кнопка (сначала шаг по времени: лобби могло истечь).
function cm_cmd_sea(array $ctx, array $cmd): void {
    if (!cm_need3($ctx)) { return; }
    $pdo = $ctx['pdo'];
    if (!cm_sea_ready($pdo)) {
        cm_reply($ctx, cm_t('not_ready2'));
        return;
    }
    $bot = (string)$ctx['bot'];
    if (!preg_match('/^[A-Za-z0-9_]{3,64}\z/', $bot)) {
        cm_reply($ctx, cm_t('sea_no_bot'));
        return;
    }
    $args = $cmd['args'];
    $why = null;
    $t = cm_target($pdo, $ctx['msg'], $args, $why);
    if ($t === null && $why === 'unknown') {
        cm_reply($ctx, cm_t('target_unknown'));
        return;
    }
    if ($t !== null && cm_botlike($t)) {
        cm_reply($ctx, cm_t('target_bot'));
        return;
    }
    if ($t !== null && (int)$t['id'] === (int)$ctx['actor']) {
        cm_reply($ctx, cm_t('target_self'));
        return;
    }
    $chatId = (int)$ctx['chat']['chat_id'];
    $nowMs = (int)$ctx['now'] * 1000;
    $open = cm_sea_open($pdo, $chatId, (int)$ctx['actor']);
    if ($open !== null) {
        [, $g, $events] = cm_sea_do($pdo, $open['id'], null, null, $nowMs);
        if ($g !== null && $events) { cm_sea_announce($pdo, $ctx['cfg'], $ctx['send'], $g, $events, (int)$ctx['now']); }
        if ($g !== null && $g['phase'] !== 'done') {
            cm_reply($ctx, cm_t('sea_busy'), true, ['buttons' => cm_sea_buttons($bot, $g['id'], 'sea_btn_room')]);
            return;
        }
    }
    $from = is_array($ctx['msg']['from'] ?? null) ? $ctx['msg']['from'] : ['id' => $ctx['actor']];
    $u = (string)($from['username'] ?? '');
    $host = sb_new_player((int)$ctx['actor'], cm_display_name($from), preg_match('~^[A-Za-z]\w{3,31}\z~', $u) ? $u : '');
    $pdo->prepare("INSERT INTO cm_sea (chat_id, host_id, invite_id, invite_name, msg_id, phase, turn_id, first_id, phase_at,
                   due_at, players, log, winner, why, rev, created_at)
                   VALUES (:c, :h, :i, :in, 0, 'lobby', 0, 0, :pa, :d, :p, '[]', 0, '', 0, :n)")
        ->execute([':c' => $chatId, ':h' => $host['id'], ':i' => $t !== null ? (int)$t['id'] : 0,
                   ':in' => $t !== null ? mb_substr((string)$t['name'], 0, 64) : '', ':pa' => $nowMs,
                   ':d' => $nowMs + CM_SEA_SPAN['lobby'] * 1000, ':p' => cm_mafia_json([$host]), ':n' => (int)$ctx['now']]);
    $g = cm_sea_get($pdo, (int)$pdo->lastInsertId());
    $mid = cm_reply($ctx, cm_sea_room_text($g), false, ['buttons' => cm_sea_buttons($bot, $g['id'], 'sea_btn_room')]);
    if ($mid <= 0) {
        $pdo->prepare('DELETE FROM cm_sea WHERE id = :id')->execute([':id' => $g['id']]);
        return;
    }
    $pdo->prepare('UPDATE cm_sea SET msg_id = :m WHERE id = :id')->execute([':m' => $mid, ':id' => $g['id']]);
}

// «топ морской бой» — лучшие по победам в чате.
function cm_cmd_sea_top(array $ctx, array $cmd): void {
    if (!cm_need3($ctx)) { return; }
    cm_game_top($ctx, 'sea', 'sea_top_head', 'sea_top_empty', false);
}
