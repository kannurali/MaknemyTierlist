<?php
// Шахматы (этап 3, просьба владельца 08.11.2026). «шахматы» ответом на
// сообщение или с @ником → приглашение (offers.php: вид chess, ref_id —
// минуты на партию) с отметкой обоих → «Принять» → жребий цвета, и бот
// правит то же сообщение: кто белые, кто чёрные и кнопка «Открыть доску» —
// ссылка t.me/<бот>?startapp=ch<id> на мини-приложение (tg-app.php →
// js/tg-chess.js). Ходы делают в мини-приложении (api/cm_chess.php), правила
// — api/lib/chess.php, судья — сервер. В чате бот правит сообщение только в
// начале и в конце: ходы не тратят бюджет группы и не шумят. Смотреть
// партию по той же кнопке может любой, ходят только двое.
//
// Часы (решение владельца): по CM_CHESS_DEFAULT минут каждому, «шахматы 3»
// — своё время от 1 до CM_CHESS_MAX, без добавки за ход. Первый ход каждой
// стороны часов не тратит, но на него CM_CHESS_FIRST секунд: не сходил —
// партия отменяется без счёта (как на lichess). Кончилось время — проигрыш,
// а если сопернику нечем ставить мат — ничья. Сроки ловит любой запрос
// партии из мини-приложения и cron раз в минуту (cm_chess_tick).
//
// Время партии — в миллисекундах: turn_at — начало текущего хода, due_at —
// когда у ходящего кончится время (или срок первого хода). Ход и любое
// изменение пишутся условием «rev не менялся»: два быстрых запроса не
// сделают двух ходов. Счёт — cm_game_stats, вид chess; «шахматы» без цели —
// лучшие игроки чата.
//
// Шахматы 960 (Фишера, просьба владельца 28.11.2026): «шахматы 960» или
// «шахматы фишер» — с цветом и минутами в любом порядке. В приглашении это
// тысяча в ref_id (1105 — 960, зовущий белыми, 5 минут). Расстановка — из 960
// по жребию при «Принять», FEN начала хранится в start_fen (миграция
// 2026-11-28-cm-chess960.sql); у обычной партии там пусто. Пока колонки нет,
// «шахматы 960» отвечают «не настроено», обычные партии пишутся без неё.
// Счёт — общий с обычными шахматами.
//
// Pre-move (просьба владельца 07.12.2026, как на chess.com): пока ходит
// соперник, игрок ставит цепочку своих ходов (до CM_CHESS_PRE_MAX). Она
// лежит у партии в premove («b e7e5 g8f6» — сторона и ходы) и срабатывает
// сразу после хода соперника, за CM_CHESS_PRE_MS с часов игрока: первый
// ход цепочки, если он разрешён, иначе цепочка сбрасывается целиком.
// Цепочка бывает только у стороны, которая ждёт. Колонка — миграция
// 2026-12-07-cm-chess-premove.sql; пока её нет, view отдаёт pre = null, и
// мини-приложение держит цепочку у себя и ходит ею само.
//
// Туман войны (просьба владельца 15.12.2026): «шахматы туман» (или «туман
// войны», «fog»), можно вместе с цветом, минутами и 960. В приглашении —
// две тысячи в ref_id (2105 — туман, зовущий белыми, 5 минут; 3005 — туман
// и 960). У партии fog = 1 (миграция 2026-12-15-cm-chess-fog.sql); пока
// колонки нет, «шахматы туман» отвечают «не настроено». Правила —
// chess_fog_* в api/lib/chess.php: шаха нет, побеждает взявший короля
// (reason 'king'), время вышло — проигрыш всегда. Игрок получает позицию
// только в пределах видимого (cm_chess_view): ходы соперника — «?», а если
// он что-то взял — «?x<поле>»; зрители до конца партии не видят ничего
// (решение владельца: иначе подскажут игроку). После конца открыто всё.
//
// Время ходов и PGN (просьба владельца 17.12.2026: жалобы на читеров, а для
// проверки не хватало времени хода). У каждого хода в times — сколько
// думал (мс, по часам сервера: от хода соперника до своего) и сколько
// осталось на часах после хода: «1734/598266»; «100p/…» — ход цепочки
// pre-move, «-» — ход сделан до миграции 2026-12-17-cm-chess-times.sql.
// Пока колонки нет, ходы пишутся без времени. PGN законченной партии — с
// комментариями [%clk] и [%emt] (их читают lichess и chess.com): кнопка
// «PGN» на доске (api/cm_chess.php, pgn: true) и «пгн» ответом на
// сообщение партии в чате — бот присылает файл.

const CM_CHESS_DEFAULT = 10;
const CM_CHESS_MAX     = 30;
const CM_CHESS_FIRST   = 180;
const CM_CHESS_960     = 1000;
const CM_CHESS_FOG     = 2000;
const CM_CHESS_PRE_MAX = 10;
const CM_CHESS_PRE_MS  = 100;

function cm_chess_ready(PDO $pdo): bool {
    try {
        $pdo->query('SELECT 1 FROM cm_chess LIMIT 1');
        return true;
    } catch (PDOException $e) {
        return false;
    }
}

function cm_chess960_ready(PDO $pdo): bool {
    try {
        $pdo->query('SELECT start_fen FROM cm_chess LIMIT 1');
        return true;
    } catch (PDOException $e) {
        return false;
    }
}

function cm_chess_fog_ready(PDO $pdo): bool {
    try {
        $pdo->query('SELECT fog FROM cm_chess LIMIT 1');
        return true;
    } catch (PDOException $e) {
        return false;
    }
}

// FEN начала партии: своя расстановка у 960, обычная у остальных.
function cm_chess_start(array $g): string {
    return $g['start_fen'] !== '' ? $g['start_fen'] : CHESS_START;
}

// Позиция партии; в тумане короля может уже не быть.
function cm_chess_pos(array $g): ?array {
    return chess_from_fen($g['fen'], false, $g['fog']);
}

// Разрешённые ходы по правилам партии.
function cm_chess_legal(array $g, array $p): array {
    return $g['fog'] ? chess_fog_legal($p) : chess_legal($p);
}

function cm_chess_get(PDO $pdo, int $id): ?array {
    $st = $pdo->prepare('SELECT * FROM cm_chess WHERE id = :id');
    $st->execute([':id' => $id]);
    $r = $st->fetch(PDO::FETCH_ASSOC);
    if (!$r) { return null; }
    foreach (['id', 'chat_id', 'white_id', 'black_id', 'base_ms', 'white_ms', 'black_ms', 'turn_at', 'due_at',
              'msg_id', 'rev', 'created_at'] as $k) { $r[$k] = (int)$r[$k]; }
    foreach (['fen', 'draw_by', 'status', 'result', 'reason'] as $k) { $r[$k] = (string)$r[$k]; }
    $r['start_fen'] = (string)($r['start_fen'] ?? '');
    $r['fog'] = (int)($r['fog'] ?? 0) === 1;
    $r['pre_on'] = array_key_exists('premove', $r);
    $r['premove'] = (string)($r['premove'] ?? '');
    $r['moves'] = (string)$r['moves'] === '' ? [] : explode(' ', (string)$r['moves']);
    $r['san'] = (string)$r['san'] === '' ? [] : explode(' ', (string)$r['san']);
    $r['times_on'] = array_key_exists('times', $r);
    $r['times'] = (string)($r['times'] ?? '') === '' ? [] : explode(' ', (string)$r['times']);
    return $r;
}

// Запись времени с новым ходом: ходы до миграции — «-», чтобы время
// стояло против своего хода.
function cm_chess_times_add(array $g, int $spent, bool $auto, int $clock): string {
    $t = array_slice($g['times'], 0, count($g['moves']));
    while (count($t) < count($g['moves'])) { $t[] = '-'; }
    $t[] = $spent . ($auto ? 'p' : '') . '/' . $clock;
    return implode(' ', $t);
}

// Время хода из записи: ['ms' => думал, 'pre' => ход цепочки, 'clock' =>
// осталось на часах] или null — времени у хода нет.
function cm_chess_time(string $t): ?array {
    if (!preg_match('~^([0-9]{1,10})(p?)/([0-9]{1,10})\z~', $t, $m)) { return null; }
    return ['ms' => (int)$m[1], 'pre' => $m[2] === 'p', 'clock' => (int)$m[3]];
}

// Цвет человека в партии: 'w', 'b' или '' — зритель.
function cm_chess_side(array $g, int $uid): string {
    if ($uid === $g['white_id']) { return 'w'; }
    return $uid === $g['black_id'] ? 'b' : '';
}

function cm_chess_turn(array $g): string {
    $f = explode(' ', $g['fen']);
    return ($f[1] ?? 'w') === 'b' ? 'b' : 'w';
}

// Остаток часов на момент $nowMs; run — чьи часы идут (после первых ходов обеих сторон).
function cm_chess_clock(array $g, int $nowMs): array {
    $left = ['w' => max(0, $g['white_ms']), 'b' => max(0, $g['black_ms'])];
    $run = ($g['status'] === 'on' && count($g['moves']) >= 2) ? cm_chess_turn($g) : null;
    if ($run !== null) { $left[$run] = max(0, $left[$run] - max(0, $nowMs - $g['turn_at'])); }
    return $left + ['run' => $run];
}

// Записать изменения, если партию никто не тронул с момента чтения.
function cm_chess_save(PDO $pdo, array $g, array $set): bool {
    $set['rev'] = $g['rev'] + 1;
    $cols = [];
    $p = [':id' => $g['id'], ':rev' => $g['rev']];
    foreach ($set as $k => $v) {
        $cols[] = $k . ' = :s_' . $k;
        $p[':s_' . $k] = $v;
    }
    $st = $pdo->prepare('UPDATE cm_chess SET ' . implode(', ', $cols) . " WHERE id = :id AND rev = :rev AND status = 'on'");
    $st->execute($p);
    return $st->rowCount() > 0;
}

// Поля конца партии: часы замирают на том, что осталось, цепочка pre-move
// пропадает.
function cm_chess_end_set(array $g, string $result, string $reason, int $nowMs): array {
    $c = cm_chess_clock($g, $nowMs);
    $set = ['status' => 'done', 'result' => $result, 'reason' => $reason, 'draw_by' => '', 'due_at' => 0,
            'white_ms' => $c['w'], 'black_ms' => $c['b']];
    if ($g['pre_on']) { $set['premove'] = ''; }
    return $set;
}

// Цепочка pre-move: ['side' => 'w' | 'b' | '', 'moves' => [UCI…]].
function cm_chess_pre(array $g): array {
    $t = preg_split('/\s+/', trim($g['premove']), -1, PREG_SPLIT_NO_EMPTY);
    if (!$t || ($t[0] !== 'w' && $t[0] !== 'b')) { return ['side' => '', 'moves' => []]; }
    return ['side' => $t[0], 'moves' => array_slice($t, 1)];
}

function cm_chess_pre_str(string $side, array $moves): string {
    return $moves ? $side . ' ' . implode(' ', $moves) : '';
}

function cm_chess_score(PDO $pdo, array $g): void {
    $r = $g['result'];
    if ($r === '1/2') {
        cm_game_score($pdo, $g['chat_id'], $g['white_id'], 'chess', 'draws');
        cm_game_score($pdo, $g['chat_id'], $g['black_id'], 'chess', 'draws');
    } elseif ($r === '1-0' || $r === '0-1') {
        cm_game_score($pdo, $g['chat_id'], $r === '1-0' ? $g['white_id'] : $g['black_id'], 'chess', 'wins');
        cm_game_score($pdo, $g['chat_id'], $r === '1-0' ? $g['black_id'] : $g['white_id'], 'chess', 'losses');
    }
}

// Срок вышел: до первых ходов — отмена, потом — время. Возвращает
// законченную партию или null — срок не вышел или её уже закрыли.
function cm_chess_due(PDO $pdo, array $g, int $nowMs): ?array {
    if ($g['status'] !== 'on' || $g['due_at'] <= 0 || $nowMs < $g['due_at']) { return null; }
    $turn = cm_chess_turn($g);
    if (count($g['moves']) < 2) {
        $set = cm_chess_end_set($g, 'abort', 'abort', $nowMs);
    } else {
        $them = chess_other($turn);
        $p = cm_chess_pos($g);
        $win = $g['fog'] || ($p !== null && chess_can_mate($p['b'], $them));
        $set = cm_chess_end_set($g, $win ? ($them === 'w' ? '1-0' : '0-1') : '1/2', 'time', $nowMs);
        $set[$turn === 'w' ? 'white_ms' : 'black_ms'] = 0;
    }
    if (!cm_chess_save($pdo, $g, $set)) { return null; }
    $g = cm_chess_get($pdo, $g['id']);
    cm_chess_score($pdo, $g);
    return $g;
}

/**
 * Ход игрока $uid. Возвращает [ошибка, партия, закончилась ли сейчас]:
 * ошибка '' — ход сделан; 'over' — партия уже закончена; 'turn' — не его
 * ход (или зритель, или ход опередил другой запрос); 'illegal' — так
 * ходить нельзя (превращение без фигуры тоже).
 */
function cm_chess_play(PDO $pdo, array $g, int $uid, string $uci, int $nowMs): array {
    $done = cm_chess_due($pdo, $g, $nowMs);
    if ($done !== null) { return ['over', $done, true]; }
    if ($g['status'] !== 'on') { return ['over', $g, false]; }
    $me = cm_chess_side($g, $uid);
    $p = cm_chess_pos($g);
    if ($me === '' || $p === null || $p['t'] !== $me) { return ['turn', $g, false]; }
    $q = cm_chess_pre($g);
    [$err, $g, $end] = cm_chess_step($pdo, $g, $p, $me, strtolower($uci), $nowMs, null,
        $q['side'] === $me ? '' : null);
    if ($err !== '' || $end) { return [$err, $g, $end]; }
    [$g, $end] = cm_chess_pre_fire($pdo, $g, $nowMs, CM_CHESS_PRE_MS);
    return ['', $g, $end];
}

/**
 * Ход стороны $me в позиции $p партии $g: [ошибка, партия, закончилась ли].
 * $spent — сколько снять с часов ($nowMs - turn_at, если null); $pre —
 * новая цепочка pre-move (null — не трогать); $auto — ход сделала цепочка.
 */
function cm_chess_step(PDO $pdo, array $g, array $p, string $me, string $uci, int $nowMs, ?int $spent, ?string $pre, bool $auto = false): array {
    $legal = cm_chess_legal($g, $p);
    if (!isset($legal[$uci])) { return ['illegal', $g, false]; }
    $san = chess_san($p, $uci, $g['fog']);
    $n = chess_make($p, $legal[$uci][0], $legal[$uci][1], $legal[$uci][2]);
    $moves = $g['moves'];
    $moves[] = $uci;
    $sans = $g['san'];
    $sans[] = $san;
    $mine = $me === 'w' ? 'white_ms' : 'black_ms';
    $theirs = $me === 'w' ? 'black_ms' : 'white_ms';
    $set = ['fen' => chess_to_fen($n), 'moves' => implode(' ', $moves), 'san' => implode(' ', $sans),
            'turn_at' => $nowMs, 'draw_by' => ''];
    $spent = $spent ?? max(0, $nowMs - $g['turn_at']);
    if (count($g['moves']) >= 2) { $set[$mine] = max(1, $g[$mine] - $spent); }
    if ($g['times_on']) { $set['times'] = cm_chess_times_add($g, $spent, $auto, $set[$mine] ?? $g[$mine]); }
    $set['due_at'] = $nowMs + (count($moves) < 2 ? CM_CHESS_FIRST * 1000 : $g[$theirs]);
    if ($g['pre_on'] && $pre !== null) { $set['premove'] = $pre; }
    $end = $g['fog'] ? chess_fog_outcome($n) : chess_outcome($n, chess_keys($moves, cm_chess_start($g)));
    if ($end !== '') {
        $set['status'] = 'done';
        $set['result'] = ($end === 'mate' || $end === 'king') ? ($me === 'w' ? '1-0' : '0-1') : '1/2';
        $set['reason'] = $end;
        $set['due_at'] = 0;
        if ($g['pre_on']) { $set['premove'] = ''; }
    }
    if (!cm_chess_save($pdo, $g, $set)) { return ['turn', cm_chess_get($pdo, $g['id']) ?? $g, false]; }
    $g = cm_chess_get($pdo, $g['id']);
    if ($end !== '') { cm_chess_score($pdo, $g); }
    return ['', $g, $end !== ''];
}

/**
 * Цепочка pre-move стороны, чей сейчас ход: первый ход — сразу, с часов
 * снимается $spent (null — сколько прошло с начала хода). Ход нельзя
 * сделать — цепочка сбрасывается. [партия, закончилась ли].
 */
function cm_chess_pre_fire(PDO $pdo, array $g, int $nowMs, ?int $spent): array {
    if (!$g['pre_on'] || $g['status'] !== 'on') { return [$g, false]; }
    $q = cm_chess_pre($g);
    $p = cm_chess_pos($g);
    if (!$q['moves'] || $p === null || $q['side'] !== $p['t']) { return [$g, false]; }
    $rest = cm_chess_pre_str($q['side'], array_slice($q['moves'], 1));
    $uci = cm_chess_pre_uci($p, $q['moves'][0], cm_chess_legal($g, $p));
    [$err, $n, $end] = cm_chess_step($pdo, $g, $p, $q['side'], $uci, $nowMs, $spent, $rest, true);
    if ($err === '') { return [$n, $end]; }
    if ($err === 'illegal' && cm_chess_save($pdo, $g, ['premove' => ''])) { $g = cm_chess_get($pdo, $g['id']) ?? $g; }
    return [$g, false];
}

// Ход цепочки в UCI партии: рокировку в pre-move ставят и ходом короля на
// g/c, а в 960 она пишется ходом на свою ладью. $legal — ходы позиции.
function cm_chess_pre_uci(array $p, string $uci, array $legal): string {
    if (isset($legal[$uci])) { return $uci; }
    $from = chess_sq(substr($uci, 0, 2));
    $to = chess_sq(substr($uci, 2, 2));
    if ($from < 0 || $to < 0 || strtolower($p['b'][$from]) !== 'k' || intdiv($from, 8) !== intdiv($to, 8)) { return $uci; }
    $file = $to % 8;
    if ($file !== 6 && $file !== 2) { return $uci; }
    foreach ($legal as $k => $m) {
        if ($m[0] === $from && chess_is_castle($p, $m[0], $m[1]) && (($m[1] > $from) === ($file === 6))) { return $k; }
    }
    return $uci;
}

/**
 * Новая цепочка pre-move игрока $uid: ходы UCI через пробел, '' — снять.
 * Ставят её, пока ходит соперник; если ход уже его (ход соперника пришёл,
 * а доска ещё не знает) — первый ход делается сразу, с часов как обычно.
 * Ответ — как у cm_chess_play; 'illegal' — неверная запись, больше
 * CM_CHESS_PRE_MAX ходов или pre-move не включён (нет колонки).
 */
function cm_chess_premove(PDO $pdo, array $g, int $uid, string $list, int $nowMs, ?int $ply = null): array {
    $done = cm_chess_due($pdo, $g, $nowMs);
    if ($done !== null) { return ['over', $done, true]; }
    if ($g['status'] !== 'on') { return ['over', $g, false]; }
    $me = cm_chess_side($g, $uid);
    if ($me === '') { return ['turn', $g, false]; }
    $moves = preg_split('/\s+/', strtolower(trim($list)), -1, PREG_SPLIT_NO_EMPTY);
    if (!$g['pre_on'] || count($moves) > CM_CHESS_PRE_MAX) { return ['illegal', $g, false]; }
    foreach ($moves as $m) {
        if (!preg_match('/^[a-h][1-8][a-h][1-8][qrbn]?\z/', $m)) { return ['illegal', $g, false]; }
    }
    for ($try = 0; $try < 3; $try++) {
        // ply — сколько ходов было в партии, когда игрок собрал цепочку (ход
        // соперника). Соперник успел походить — цепочка ещё годится; ушла
        // дальше (её первый ход уже сыгран) — устарела, клиент возьмёт нашу.
        if ($moves && $ply !== null) {
            $d = count($g['moves']) - $ply;
            $mine = cm_chess_turn($g) === $me;
            if ($d < 0 || $d > 1 || ($d === 0) === $mine) { return ['stale', $g, false]; }
        }
        $q = cm_chess_pre($g);
        $str = cm_chess_pre_str($me, $moves);
        if (!$moves && $q['side'] !== $me) { return ['', $g, false]; }
        if ($q['side'] !== $me || $g['premove'] !== $str) {
            if (!cm_chess_save($pdo, $g, ['premove' => $str])) {
                $g = cm_chess_get($pdo, $g['id']) ?? $g;
                if ($g['status'] !== 'on') { return ['over', $g, false]; }
                continue;
            }
            $g = cm_chess_get($pdo, $g['id']);
        }
        if ($moves && cm_chess_turn($g) === $me) {
            [$g, $end] = cm_chess_pre_fire($pdo, $g, $nowMs, null);
            return ['', $g, $end];
        }
        return ['', $g, false];
    }
    return ['turn', $g, false];
}

/**
 * Не ход: resign — сдаться (до первых ходов — отменить партию), draw —
 * предложить ничью (если соперник уже предложил — согласиться), draw_yes /
 * draw_no — ответ на предложение соперника. Ответ — как у cm_chess_play.
 */
function cm_chess_act(PDO $pdo, array $g, int $uid, string $act, int $nowMs): array {
    $done = cm_chess_due($pdo, $g, $nowMs);
    if ($done !== null) { return ['over', $done, true]; }
    if ($g['status'] !== 'on') { return ['over', $g, false]; }
    $me = cm_chess_side($g, $uid);
    if ($me === '') { return ['turn', $g, false]; }
    $them = chess_other($me);
    if ($act === 'resign') {
        $set = count($g['moves']) < 2 ? cm_chess_end_set($g, 'abort', 'abort', $nowMs)
            : cm_chess_end_set($g, $me === 'w' ? '0-1' : '1-0', 'resign', $nowMs);
    } elseif (($act === 'draw' || $act === 'draw_yes') && $g['draw_by'] === $them) {
        $set = cm_chess_end_set($g, '1/2', 'agreed', $nowMs);
    } elseif ($act === 'draw' && $g['draw_by'] === '') {
        $set = ['draw_by' => $me];
    } elseif ($act === 'draw' && $g['draw_by'] === $me) {
        return ['', $g, false];
    } elseif ($act === 'draw_no' && $g['draw_by'] === $them) {
        $set = ['draw_by' => ''];
    } else {
        return ['illegal', $g, false];
    }
    if (!cm_chess_save($pdo, $g, $set)) { return ['turn', cm_chess_get($pdo, $g['id']) ?? $g, false]; }
    $g = cm_chess_get($pdo, $g['id']);
    $ended = $g['status'] === 'done';
    if ($ended) { cm_chess_score($pdo, $g); }
    return ['', $g, $ended];
}

// Имя и ник для мини-приложения.
function cm_chess_person(PDO $pdo, int $id): array {
    $st = $pdo->prepare('SELECT username FROM cm_users WHERE user_id = :id');
    $st->execute([':id' => $id]);
    $u = (string)$st->fetchColumn();
    return ['name' => cm_user_name($pdo, $id), 'username' => preg_match('~^[a-z]\w{3,31}$~', $u) ? $u : null];
}

// Партия глазами $uid — контракт мини-приложения (js/tg-chess.js). legal —
// только тому, чей ход; зрителю (me = null) — пусто. Рокировка в 960 —
// ход короля на свою ладью (e1h1), c960 — true. pre — своя цепочка
// pre-move (UCI), соперник её не видит; null — pre-move на сервере не
// включён. fog — партия в тумане; пока она идёт, seen — видимые игроку поля
// (зрителю — пусто), fen — только они, moves / san — свои ходы, чужие «?»
// (взятие — «?x<поле>»), caps — взятые фигуры; после конца seen = null и
// всё открыто.
function cm_chess_view(PDO $pdo, array $g, int $uid, int $nowMs): array {
    $p = cm_chess_pos($g) ?? chess_from_fen(cm_chess_start($g));
    $turn = $p['t'];
    $me = cm_chess_side($g, $uid);
    $on = $g['status'] === 'on';
    $plies = count($g['moves']);
    $c = cm_chess_clock($g, $nowMs);
    $result = $g['result'] !== '' ? $g['result'] : null;
    $fen = $g['fen'];
    $moves = $g['moves'];
    $san = $g['san'];
    $last = $plies > 0 ? $g['moves'][$plies - 1] : null;
    $check = !$g['fog'] && chess_in_check($p) ? chess_sq_name(chess_king_sq($p['b'], $turn)) : null;
    $seen = null;
    if ($g['fog'] && $on) {
        $vis = $me !== '' ? chess_fog_seen($p, $me) : array_fill(0, 64, false);
        $fen = chess_fog_fen($p, $me, $vis);
        $seen = [];
        foreach ($vis as $sq => $v) {
            if ($v) { $seen[] = chess_sq_name($sq); }
        }
        foreach ($moves as $i => $m) {
            if ($me !== '' && ($i % 2 === 0) === ($me === 'w')) { continue; }
            $moves[$i] = '?';
            $hit = $me !== '' && preg_match('/x([a-h][1-8])/', (string)($san[$i] ?? ''), $x) === 1;
            $san[$i] = $hit ? '?x' . $x[1] : '?';
        }
        if ($last !== null && $moves[$plies - 1] === '?') { $last = null; }
    }
    if ($g['fog']) {
        $caps = ($on && $me === '') ? ['w' => [], 'b' => []] : chess_captures($g['moves'], cm_chess_start($g));
    }
    return [
        'ok' => true, 'id' => $g['id'], 'rev' => $g['rev'], 'now' => $nowMs,
        'c960' => $g['start_fen'] !== '', 'fog' => $g['fog'], 'seen' => $seen, 'caps' => $caps ?? null,
        'fen' => $fen, 'turn' => $turn, 'moves' => $moves, 'san' => $san,
        'last' => $last,
        'check' => $check,
        'legal' => ($on && $me === $turn) ? array_keys(cm_chess_legal($g, $p)) : [],
        'me' => $me === '' ? null : $me,
        'white' => cm_chess_person($pdo, $g['white_id']),
        'black' => cm_chess_person($pdo, $g['black_id']),
        'clock' => ['base' => $g['base_ms'], 'w' => $c['w'], 'b' => $c['b'], 'run' => $c['run']],
        'first' => ($on && $plies < 2) ? ['side' => $turn, 'until' => $g['due_at'], 'ms' => CM_CHESS_FIRST * 1000] : null,
        'draw' => $g['draw_by'] !== '' ? $g['draw_by'] : null,
        'pre' => !$g['pre_on'] ? null : (($me !== '' && cm_chess_pre($g)['side'] === $me) ? cm_chess_pre($g)['moves'] : []),
        'status' => $g['status'], 'result' => $result, 'reason' => $g['reason'] !== '' ? $g['reason'] : null,
        'winner' => $result === '1-0' ? 'w' : ($result === '0-1' ? 'b' : null),
    ];
}

// --------------------------------------------------------------------------
//  PGN: запись партии с временем ходов
// --------------------------------------------------------------------------

// Часы для [%clk] / [%emt]: 0:09:58.3, до десятых секунды.
function cm_chess_pgn_clock(int $ms): string {
    $ds = intdiv(max(0, $ms) + 50, 100);
    $s = intdiv($ds, 10);
    return sprintf('%d:%02d:%02d.%d', intdiv($s, 3600), intdiv($s, 60) % 60, $s % 60, $ds % 10);
}

function cm_chess_pgn_tag(string $name, string $value): string {
    $bs = chr(92);
    $v = trim((string)preg_replace('~[[:cntrl:]]+~u', ' ', $value));
    return '[' . $name . ' "' . str_replace([$bs, '"'], [$bs . $bs, $bs . '"'], $v) . '"]';
}

function cm_chess_pgn_name(array $who): string {
    return $who['name'] . ($who['username'] !== null ? ' (@' . $who['username'] . ')' : '');
}

// Итог по правилам PGN: ничья — 1/2-1/2, отменённая партия — «*».
function cm_chess_pgn_result(array $g): string {
    $r = $g['result'];
    return ($r === '1-0' || $r === '0-1') ? $r : ($r === '1/2' ? '1/2-1/2' : '*');
}

/**
 * PGN партии: теги (игроки с @ником, дата и время начала по UTC, контроль
 * времени, причина конца, расстановка 960), ходы SAN и у каждого хода
 * комментарий {[%clk остаток] [%emt думал]}, у хода цепочки — «premove».
 * $bot — имя бота для ссылки на доску в Site.
 */
function cm_chess_pgn(PDO $pdo, array $g, string $bot): string {
    $c960 = $g['start_fen'] !== '';
    $res = cm_chess_pgn_result($g);
    $kind = 'Шахматы' . ($c960 ? ' 960' : '') . ($g['fog'] ? ', туман войны' : '');
    $tags = [
        'Event' => $kind . ' · партия №' . $g['id'],
        'Site' => preg_match('/^[A-Za-z0-9_]{3,64}\z/', ltrim($bot, '@')) ? cm_chess_link($bot, $g['id']) : '?',
        'Date' => gmdate('Y.m.d', $g['created_at']),
        'Round' => '-',
        'White' => cm_chess_pgn_name(cm_chess_person($pdo, $g['white_id'])),
        'Black' => cm_chess_pgn_name(cm_chess_person($pdo, $g['black_id'])),
        'Result' => $res,
        'UTCDate' => gmdate('Y.m.d', $g['created_at']),
        'UTCTime' => gmdate('H:i:s', $g['created_at']),
        'TimeControl' => (string)intdiv($g['base_ms'], 1000),
        'Termination' => $g['status'] !== 'done' ? 'Unterminated'
            : ($g['reason'] === 'time' ? 'Time forfeit' : ($g['reason'] === 'abort' ? 'Abandoned' : 'Normal')),
    ];
    if ($g['fog']) { $tags['Variant'] = $c960 ? 'Fog of War 960' : 'Fog of War'; }
    elseif ($c960) { $tags['Variant'] = 'Chess960'; }
    if ($c960) {
        $tags['SetUp'] = '1';
        $tags['FEN'] = $g['start_fen'];
    }
    $lines = [];
    foreach ($tags as $k => $v) { $lines[] = cm_chess_pgn_tag($k, $v); }
    $out = [];
    $note = false;
    foreach ($g['san'] as $i => $san) {
        $no = intdiv($i, 2) + 1;
        if ($i % 2 === 0) { $out[] = $no . '.'; }
        elseif ($note) { $out[] = $no . '...'; }
        $out[] = $san;
        $t = cm_chess_time((string)($g['times'][$i] ?? ''));
        $note = $t !== null;
        if ($note) {
            $out[] = '{[%clk ' . cm_chess_pgn_clock($t['clock']) . '] [%emt ' . cm_chess_pgn_clock($t['ms']) . ']'
                . ($t['pre'] ? ' premove' : '') . '}';
        }
    }
    $out[] = $res;
    return implode("\n", $lines) . "\n\n" . cm_chess_pgn_wrap($out) . "\n";
}

// Строки ходов до 80 знаков; комментарий с часами не рвётся посередине.
function cm_chess_pgn_wrap(array $tokens): string {
    $rows = [];
    $row = '';
    foreach ($tokens as $t) {
        if ($row !== '' && strlen($row) + 1 + strlen($t) > 80) {
            $rows[] = $row;
            $row = $t;
        } else {
            $row = $row === '' ? $t : $row . ' ' . $t;
        }
    }
    if ($row !== '') { $rows[] = $row; }
    return implode("\n", $rows);
}

// --------------------------------------------------------------------------
//  Сообщение в чате: начало и итог
// --------------------------------------------------------------------------

function cm_chess_link(string $bot, int $id): string {
    return 'https://t.me/' . ltrim($bot, '@') . '?startapp=ch' . $id;
}

function cm_chess_buttons(string $bot, int $id, bool $done = false): array {
    return [[['text' => cm_t($done ? 'chess_btn_view' : 'chess_btn_open'), 'url' => cm_chess_link($bot, $id)]]];
}

// Ключ текста по виду партии: chess_head, chess_head960, chess_head_fog,
// chess_head960_fog (так же у приглашения).
function cm_chess_kind_key(string $base, bool $c960, bool $fog): string {
    return $base . ($c960 ? '960' : '') . ($fog ? '_fog' : '');
}

function cm_chess_head(PDO $pdo, array $g): string {
    return cm_t(cm_chess_kind_key('chess_head', $g['start_fen'] !== '', $g['fog']), ['min' => intdiv($g['base_ms'], 60000),
        'w' => cm_user_who($pdo, $g['white_id']), 'b' => cm_user_who($pdo, $g['black_id'])]);
}

function cm_chess_start_text(PDO $pdo, array $g): string {
    return cm_chess_head($pdo, $g) . "\n\n" . cm_t('chess_start', ['w' => cm_user_who($pdo, $g['white_id']),
        'first' => intdiv(CM_CHESS_FIRST, 60)]);
}

function cm_chess_result_text(PDO $pdo, array $g): string {
    $r = $g['result'];
    $winner = $r === '1-0' ? $g['white_id'] : ($r === '0-1' ? $g['black_id'] : 0);
    $loser = $r === '1-0' ? $g['black_id'] : ($r === '0-1' ? $g['white_id'] : 0);
    $reason = $g['reason'];
    if ($reason === 'time') {
        $flag = $winner !== 0 ? $loser : (cm_chess_turn($g) === 'w' ? $g['white_id'] : $g['black_id']);
        $line = cm_t($winner !== 0 ? 'chess_end_time' : 'chess_end_time_draw', ['name' => cm_user_who($pdo, $flag)]);
    } elseif ($reason === 'resign') {
        $line = cm_t('chess_end_resign', ['name' => cm_user_who($pdo, $loser)]);
    } elseif ($reason === 'mate' || $reason === 'king') {
        $line = cm_t('chess_end_' . $reason, ['n' => intdiv(count($g['moves']) + 1, 2)]);
    } else {
        $line = cm_t('chess_end_' . (in_array($reason, ['stalemate', 'material', 'fifty', 'repeat', 'agreed'], true) ? $reason : 'abort'));
    }
    $text = cm_chess_head($pdo, $g) . "\n\n" . $line;
    return $winner !== 0 ? $text . "\n" . cm_t('game_won', ['name' => cm_user_who($pdo, $winner)]) : $text;
}

// Итог в сообщение партии. Бота в чате больше нет — молча.
function cm_chess_announce(PDO $pdo, array $cfg, callable $send, array $g, int $now): void {
    $ctx = cm_tick_ctx($pdo, $cfg, $send, $g['chat_id'], $now);
    if ($ctx === null || $ctx['bot'] === '') { return; }
    cm_edit($ctx, $g['msg_id'], cm_chess_result_text($pdo, $g), cm_chess_buttons($ctx['bot'], $g['id'], true));
}

// Из cm_games_tick раз в минуту: партии, где вышел срок хода, а в
// мини-приложении никто не сидит. Сколько закрыто.
function cm_chess_tick(PDO $pdo, array $cfg, callable $send, int $now): int {
    if (!cm_chess_ready($pdo)) { return 0; }
    $st = $pdo->prepare("SELECT id FROM cm_chess WHERE status = 'on' AND due_at <= :ms ORDER BY id LIMIT 50");
    $st->execute([':ms' => $now * 1000]);
    $n = 0;
    foreach ($st->fetchAll(PDO::FETCH_COLUMN) as $id) {
        $g = cm_chess_get($pdo, (int)$id);
        $done = $g !== null ? cm_chess_due($pdo, $g, $now * 1000) : null;
        if ($done === null) { continue; }
        cm_chess_announce($pdo, $cfg, $send, $done, $now);
        $n++;
    }
    return $n;
}

// --------------------------------------------------------------------------
//  Команда и «Принять»
// --------------------------------------------------------------------------

// «шахматы» ответом или «шахматы @ник» — вызов; «шахматы 5 …» — по 5 минут;
// «шахматы белый 5 минут», «шахматы 5 минут чёрными» — цвет зовущего, в любом
// порядке (просьба владельца 15.11.2026); без цвета — жребий. Цвет едет в
// ref_id приглашения сотнями: 5 — жребий, 105 — зовущий белыми, 205 — чёрными.
// «шахматы 960» / «шахматы фишер» — шахматы Фишера, +1000 к ref_id.
// «шахматы туман» / «туман войны» / «fog» — туман войны, +2000.
// «шахматы» без цели — лучшие игроки.
function cm_cmd_chess(array $ctx, array $cmd): void {
    if (!cm_need3($ctx)) { return; }
    $pdo = $ctx['pdo'];
    if (!cm_chess_ready($pdo)) {
        cm_reply($ctx, cm_t('not_ready2'));
        return;
    }
    $args = $cmd['args'];
    $min = 0;
    $side = 0;
    $c960 = false;
    $fog = false;
    if (preg_match('~(?:^|\s)(?:туман(?:\s+войны)?|fog)(?=\s|$)~iu', $args, $f, PREG_OFFSET_CAPTURE)) {
        $fog = true;
        $args = trim(substr_replace($args, ' ', $f[0][1], strlen($f[0][0])));
    }
    if (preg_match('~(?:^|\s)(?:960|фишера?)(?=\s|$)~iu', $args, $v, PREG_OFFSET_CAPTURE)) {
        $c960 = true;
        $args = trim(substr_replace($args, ' ', $v[0][1], strlen($v[0][0])));
    }
    if (preg_match('~(?:^|\s)(?:за\s+)?(бел|ч[её]рн)(?:ыми|ый|ые|ым|ых|ое|ая)(?=\s|$)~iu', $args, $c, PREG_OFFSET_CAPTURE)) {
        $side = mb_strtolower($c[1][0]) === 'бел' ? 1 : 2;
        $args = trim(substr_replace($args, ' ', $c[0][1], strlen($c[0][0])));
    }
    if (preg_match('~(?:^|\s)(\d{1,2})(?:\s*(?:минуты|минута|минут|мин|м))?(?=\s|$)~iu', $args, $m, PREG_OFFSET_CAPTURE)) {
        $min = (int)$m[1][0];
        $args = trim(substr_replace($args, ' ', $m[0][1], strlen($m[0][0])));
    }
    $why = null;
    $t = cm_target($pdo, $ctx['msg'], $args, $why);
    if ($t === null) {
        if ($why === 'unknown') {
            cm_reply($ctx, cm_t('target_unknown'));
        } elseif ($min > 0 || $side > 0 || $c960 || $fog || trim($args) !== '') {
            cm_reply($ctx, cm_t('need_target'));
        } else {
            cm_game_top($ctx, 'chess', 'chess_top_head', 'chess_top_empty', true);
        }
        return;
    }
    if ($m && ($min < 1 || $min > CM_CHESS_MAX)) {
        cm_reply($ctx, cm_t('chess_minutes', ['max' => CM_CHESS_MAX]));
        return;
    }
    if (cm_botlike($t)) {
        cm_reply($ctx, cm_t('target_bot'));
        return;
    }
    if ((int)$t['id'] === (int)$ctx['actor']) {
        cm_reply($ctx, cm_t('target_self'));
        return;
    }
    if (($c960 && !cm_chess960_ready($pdo)) || ($fog && !cm_chess_fog_ready($pdo))) {
        cm_reply($ctx, cm_t('not_ready2'));
        return;
    }
    $min = $min > 0 ? $min : CM_CHESS_DEFAULT;
    $from = is_array($ctx['msg']['from'] ?? null) ? $ctx['msg']['from'] : [];
    $text = cm_t(cm_chess_kind_key('chess_offer', $c960, $fog), ['to' => $t['who'], 'from' => cm_who_from($from), 'min' => $min]);
    if ($side > 0) { $text .= ' ' . cm_t($side === 1 ? 'chess_offer_w' : 'chess_offer_b', ['from' => cm_who_from($from)]); }
    cm_offer_send($ctx, 'chess', (int)$t['id'], ($fog ? CM_CHESS_FOG : 0) + ($c960 ? CM_CHESS_960 : 0) + $side * 100 + $min, $text);
}

// «Принять»: цвет из приглашения или жребий, у 960 — жребий расстановки из
// 960 (после жребия цвета), партия, в сообщении — кто чем играет и кнопка
// доски. Обычная партия пишется без start_fen и fog: работает и до миграций
// 960 и тумана.
function cm_offer_yes_chess(array $ctx, array $o): string {
    $pdo = $ctx['pdo'];
    if (!cm_chess_ready($pdo)) { return 'not_ready2'; }
    if (!preg_match('/^[A-Za-z0-9_]{3,64}\z/', (string)$ctx['bot'])) { return 'chess_no_bot'; }
    $ref = (int)$o['ref_id'];
    $fog = $ref >= CM_CHESS_FOG;
    $ref %= CM_CHESS_FOG;
    $c960 = $ref >= CM_CHESS_960;
    if (($c960 && !cm_chess960_ready($pdo)) || ($fog && !cm_chess_fog_ready($pdo))) { return 'not_ready2'; }
    $ref %= CM_CHESS_960;
    $side = intdiv($ref, 100);
    $min = $ref % 100;
    $min = $min >= 1 && $min <= CM_CHESS_MAX ? $min : CM_CHESS_DEFAULT;
    $fromWhite = $side === 1 || ($side !== 2 && cm_rand($ctx, 0, 1) === 0);
    $fen = $c960 ? chess960_fen(cm_rand($ctx, 0, 959)) : CHESS_START;
    $ms = (int)$ctx['now'] * 1000;
    $base = $min * 60000;
    $pdo->prepare("INSERT INTO cm_chess (chat_id, white_id, black_id, base_ms, white_ms, black_ms, fen, moves, san,
                   turn_at, due_at, draw_by, msg_id, status, result, reason, rev, created_at" . ($c960 ? ', start_fen' : '') . ($fog ? ', fog' : '') . ")
                   VALUES (:c, :w, :b, :b1, :b2, :b3, :fen, '', '', :t, :due, '', :m, 'on', '', '', 0, :n" . ($c960 ? ', :fen0' : '') . ($fog ? ', 1' : '') . ")")
        ->execute([':c' => $o['chat_id'], ':w' => $fromWhite ? $o['from_id'] : $o['to_id'], ':b' => $fromWhite ? $o['to_id'] : $o['from_id'],
                   ':b1' => $base, ':b2' => $base, ':b3' => $base, ':fen' => $fen, ':t' => $ms, ':due' => $ms + CM_CHESS_FIRST * 1000,
                   ':m' => $o['msg_id'], ':n' => (int)$ctx['now']] + ($c960 ? [':fen0' => $fen] : []));
    $g = cm_chess_get($pdo, (int)$pdo->lastInsertId());
    cm_edit($ctx, $g['msg_id'], cm_chess_start_text($pdo, $g), cm_chess_buttons((string)$ctx['bot'], $g['id']));
    return '';
}

// --------------------------------------------------------------------------
//  «пгн»: файл PGN партии в чат
// --------------------------------------------------------------------------

// «пгн» (или «pgn») ответом на сообщение партии или «пгн 12» — бот присылает
// файл chess-12.pgn законченной партии этого чата: ходы, время каждого хода
// и часы. Просить может любой: партию и так видит всякий по кнопке доски.
// Идущая партия — нет: в тумане это раскрыло бы ходы, а для жалобы нужна
// законченная.
function cm_cmd_chess_pgn(array $ctx, array $cmd): void {
    if (!cm_need3($ctx)) { return; }
    $pdo = $ctx['pdo'];
    if (!cm_chess_ready($pdo)) {
        cm_reply($ctx, cm_t('not_ready2'));
        return;
    }
    $chatId = (int)$ctx['chat']['chat_id'];
    $id = 0;
    $r = cm_reply_of($ctx['msg']);
    if (preg_match('~^\s*№?\s*([1-9][0-9]{0,9})\s*$~u', $cmd['args'], $m)) {
        $id = (int)$m[1];
    } elseif ($r !== null) {
        $st = $pdo->prepare('SELECT id FROM cm_chess WHERE chat_id = :c AND msg_id = :m ORDER BY id DESC LIMIT 1');
        $st->execute([':c' => $chatId, ':m' => (int)($r['message_id'] ?? 0)]);
        $id = (int)$st->fetchColumn();
    }
    $g = $id > 0 ? cm_chess_get($pdo, $id) : null;
    if ($g === null || $g['chat_id'] !== $chatId) {
        cm_reply($ctx, cm_t('chess_pgn_none'));
        return;
    }
    if ($g['status'] !== 'done') {
        cm_reply($ctx, cm_t('chess_pgn_on'));
        return;
    }
    if (!cm_chess_pgn_send($ctx, $g)) { cm_reply($ctx, cm_t('tg_failed')); }
}

// Файл PGN ответом на команду. Имя файла Telegram берёт из пути, поэтому
// файл ложится в свою временную папку под именем chess-<id>.pgn и после
// отправки стирается. Бюджет минуты кончился — молча, как cm_say.
function cm_chess_pgn_send(array $ctx, array $g): bool {
    $pdo = $ctx['pdo'];
    $chatId = (int)$ctx['chat']['chat_id'];
    if (!cm_budget_take($pdo, $chatId, (int)$ctx['now'])) { return true; }
    $dir = sys_get_temp_dir() . '/cm-pgn-' . bin2hex(random_bytes(6));
    $path = $dir . '/chess-' . $g['id'] . '.pgn';
    if (!@mkdir($dir, 0700) || @file_put_contents($path, cm_chess_pgn($pdo, $g, (string)$ctx['bot'])) === false) {
        @rmdir($dir);
        return false;
    }
    $p = ['chat_id' => $chatId, 'caption' => cm_t('chess_pgn_caption', ['id' => $g['id'],
        'w' => cm_user_name($pdo, $g['white_id']), 'b' => cm_user_name($pdo, $g['black_id']), 'res' => cm_chess_pgn_result($g)]),
        '_files' => ['document' => $path]];
    $mid = (int)($ctx['msg']['message_id'] ?? 0);
    if ($mid > 0) {
        $p['reply_parameters'] = ['message_id' => $mid, 'allow_sending_without_reply' => true];
    } elseif (!empty($ctx['thread_id'])) {
        $p['message_thread_id'] = (int)$ctx['thread_id'];
    }
    $res = ($ctx['send'])('sendDocument', $p);
    @unlink($path);
    @rmdir($dir);
    return cm_ok($res);
}
