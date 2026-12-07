<?php
// Шашки (просьба владельца 07.12.2026): русские шашки с человеком из чата,
// устроены как шахматы (chess.php). «шашки» ответом на сообщение или с
// @ником → приглашение (offers.php: вид checkers, ref_id — минуты и цвет
// сотнями, как у шахмат) → «Принять» → жребий цвета, бот правит сообщение:
// кто белые, кто чёрные и кнопка «Открыть доску» — ссылка
// t.me/<бот>?startapp=dr<id> на мини-приложение (tg-app.php →
// js/tg-checkers.js). Ходы — в мини-приложении (api/cm_checkers.php),
// правила — api/lib/checkers.php, судья — сервер. Смотреть может любой.
//
// Часы как у шахмат: по CM_CHECKERS_DEFAULT минут, «шашки 3» — своё время
// от 1 до CM_CHECKERS_MAX, без добавки. Первый ход каждой стороны часов не
// тратит, но на него CM_CHECKERS_FIRST секунд: не сходил — партия
// отменяется без счёта. Время вышло — проигрыш. Сроки ловит любой запрос
// партии и cron раз в минуту (cm_checkers_tick).
//
// Позиция хранится строкой доски (board, 64 знака от a1, checkers_board_str)
// с чьим ходом (turn) и счётчиком ходов дамками (quiet); ходы — нотацией
// через пробел. Запись — условием «rev не менялся». Счёт — cm_game_stats,
// вид checkers; «шашки» без цели — лучшие игроки чата.

const CM_CHECKERS_DEFAULT = 10;
const CM_CHECKERS_MAX     = 30;
const CM_CHECKERS_FIRST   = 180;

function cm_checkers_ready(PDO $pdo): bool {
    try {
        $pdo->query('SELECT 1 FROM cm_checkers LIMIT 1');
        return true;
    } catch (PDOException $e) {
        return false;
    }
}

function cm_checkers_get(PDO $pdo, int $id): ?array {
    $st = $pdo->prepare('SELECT * FROM cm_checkers WHERE id = :id');
    $st->execute([':id' => $id]);
    $r = $st->fetch(PDO::FETCH_ASSOC);
    if (!$r) { return null; }
    foreach (['id', 'chat_id', 'white_id', 'black_id', 'base_ms', 'white_ms', 'black_ms', 'quiet', 'turn_at', 'due_at',
              'msg_id', 'rev', 'created_at'] as $k) { $r[$k] = (int)$r[$k]; }
    foreach (['board', 'turn', 'draw_by', 'status', 'result', 'reason'] as $k) { $r[$k] = (string)$r[$k]; }
    $r['moves'] = (string)$r['moves'] === '' ? [] : explode(' ', (string)$r['moves']);
    return $r;
}

// Позиция партии для правил.
function cm_checkers_pos(array $g): array {
    $b = checkers_board_from($g['board']);
    if ($b === null) { return checkers_start(); }
    return ['b' => $b, 't' => $g['turn'] === 'b' ? 'b' : 'w', 'q' => $g['quiet']];
}

// Цвет человека в партии: 'w', 'b' или '' — зритель.
function cm_checkers_side(array $g, int $uid): string {
    if ($uid === $g['white_id']) { return 'w'; }
    return $uid === $g['black_id'] ? 'b' : '';
}

// Остаток часов на момент $nowMs; run — чьи часы идут (после первых ходов обеих сторон).
function cm_checkers_clock(array $g, int $nowMs): array {
    $left = ['w' => max(0, $g['white_ms']), 'b' => max(0, $g['black_ms'])];
    $run = ($g['status'] === 'on' && count($g['moves']) >= 2) ? ($g['turn'] === 'b' ? 'b' : 'w') : null;
    if ($run !== null) { $left[$run] = max(0, $left[$run] - max(0, $nowMs - $g['turn_at'])); }
    return $left + ['run' => $run];
}

function cm_checkers_save(PDO $pdo, array $g, array $set): bool {
    $set['rev'] = $g['rev'] + 1;
    $cols = [];
    $p = [':id' => $g['id'], ':rev' => $g['rev']];
    foreach ($set as $k => $v) {
        $cols[] = $k . ' = :s_' . $k;
        $p[':s_' . $k] = $v;
    }
    $st = $pdo->prepare('UPDATE cm_checkers SET ' . implode(', ', $cols) . " WHERE id = :id AND rev = :rev AND status = 'on'");
    $st->execute($p);
    return $st->rowCount() > 0;
}

function cm_checkers_end_set(array $g, string $result, string $reason, int $nowMs): array {
    $c = cm_checkers_clock($g, $nowMs);
    return ['status' => 'done', 'result' => $result, 'reason' => $reason, 'draw_by' => '', 'due_at' => 0,
            'white_ms' => $c['w'], 'black_ms' => $c['b']];
}

function cm_checkers_score(PDO $pdo, array $g): void {
    $r = $g['result'];
    if ($r === '1/2') {
        cm_game_score($pdo, $g['chat_id'], $g['white_id'], 'checkers', 'draws');
        cm_game_score($pdo, $g['chat_id'], $g['black_id'], 'checkers', 'draws');
    } elseif ($r === '1-0' || $r === '0-1') {
        cm_game_score($pdo, $g['chat_id'], $r === '1-0' ? $g['white_id'] : $g['black_id'], 'checkers', 'wins');
        cm_game_score($pdo, $g['chat_id'], $r === '1-0' ? $g['black_id'] : $g['white_id'], 'checkers', 'losses');
    }
}

// Срок вышел: до первых ходов — отмена, потом — проигрыш по времени.
// Возвращает законченную партию или null.
function cm_checkers_due(PDO $pdo, array $g, int $nowMs): ?array {
    if ($g['status'] !== 'on' || $g['due_at'] <= 0 || $nowMs < $g['due_at']) { return null; }
    $turn = $g['turn'] === 'b' ? 'b' : 'w';
    if (count($g['moves']) < 2) {
        $set = cm_checkers_end_set($g, 'abort', 'abort', $nowMs);
    } else {
        $set = cm_checkers_end_set($g, $turn === 'w' ? '0-1' : '1-0', 'time', $nowMs);
        $set[$turn === 'w' ? 'white_ms' : 'black_ms'] = 0;
    }
    if (!cm_checkers_save($pdo, $g, $set)) { return null; }
    $g = cm_checkers_get($pdo, $g['id']);
    cm_checkers_score($pdo, $g);
    return $g;
}

/**
 * Ход игрока $uid нотацией (c3-d4, c3:e5:g3). Возвращает [ошибка, партия,
 * закончилась ли сейчас]: '' — ход сделан; 'over' — партия закончена;
 * 'turn' — не его ход (или зритель, или ход опередил другой запрос);
 * 'illegal' — так ходить нельзя.
 */
function cm_checkers_play(PDO $pdo, array $g, int $uid, string $mv, int $nowMs): array {
    $done = cm_checkers_due($pdo, $g, $nowMs);
    if ($done !== null) { return ['over', $done, true]; }
    if ($g['status'] !== 'on') { return ['over', $g, false]; }
    $me = cm_checkers_side($g, $uid);
    $p = cm_checkers_pos($g);
    if ($me === '' || $p['t'] !== $me) { return ['turn', $g, false]; }
    $mv = strtolower($mv);
    $legal = checkers_legal($p);
    if (!isset($legal[$mv])) { return ['illegal', $g, false]; }
    $n = checkers_make($p, $legal[$mv]);
    $moves = $g['moves'];
    $moves[] = $mv;
    $mine = $me === 'w' ? 'white_ms' : 'black_ms';
    $theirs = $me === 'w' ? 'black_ms' : 'white_ms';
    $set = ['board' => checkers_board_str($n['b']), 'turn' => $n['t'], 'quiet' => $n['q'], 'moves' => implode(' ', $moves),
            'turn_at' => $nowMs, 'draw_by' => ''];
    if (count($g['moves']) >= 2) { $set[$mine] = max(1, $g[$mine] - max(0, $nowMs - $g['turn_at'])); }
    $set['due_at'] = $nowMs + (count($moves) < 2 ? CM_CHECKERS_FIRST * 1000 : $g[$theirs]);
    $end = checkers_outcome($n, checkers_keys($moves));
    if ($end !== '') {
        $set['status'] = 'done';
        $set['result'] = ($end === 'wipe' || $end === 'blocked') ? ($me === 'w' ? '1-0' : '0-1') : '1/2';
        $set['reason'] = $end;
        $set['due_at'] = 0;
    }
    if (!cm_checkers_save($pdo, $g, $set)) { return ['turn', cm_checkers_get($pdo, $g['id']) ?? $g, false]; }
    $g = cm_checkers_get($pdo, $g['id']);
    if ($end !== '') { cm_checkers_score($pdo, $g); }
    return ['', $g, $end !== ''];
}

/**
 * Не ход: resign — сдаться (до первых ходов — отменить партию), draw —
 * предложить ничью (если соперник уже предложил — согласиться), draw_yes /
 * draw_no — ответ на предложение соперника. Ответ — как у cm_checkers_play.
 */
function cm_checkers_act(PDO $pdo, array $g, int $uid, string $act, int $nowMs): array {
    $done = cm_checkers_due($pdo, $g, $nowMs);
    if ($done !== null) { return ['over', $done, true]; }
    if ($g['status'] !== 'on') { return ['over', $g, false]; }
    $me = cm_checkers_side($g, $uid);
    if ($me === '') { return ['turn', $g, false]; }
    $them = checkers_other($me);
    if ($act === 'resign') {
        $set = count($g['moves']) < 2 ? cm_checkers_end_set($g, 'abort', 'abort', $nowMs)
            : cm_checkers_end_set($g, $me === 'w' ? '0-1' : '1-0', 'resign', $nowMs);
    } elseif (($act === 'draw' || $act === 'draw_yes') && $g['draw_by'] === $them) {
        $set = cm_checkers_end_set($g, '1/2', 'agreed', $nowMs);
    } elseif ($act === 'draw' && $g['draw_by'] === '') {
        $set = ['draw_by' => $me];
    } elseif ($act === 'draw' && $g['draw_by'] === $me) {
        return ['', $g, false];
    } elseif ($act === 'draw_no' && $g['draw_by'] === $them) {
        $set = ['draw_by' => ''];
    } else {
        return ['illegal', $g, false];
    }
    if (!cm_checkers_save($pdo, $g, $set)) { return ['turn', cm_checkers_get($pdo, $g['id']) ?? $g, false]; }
    $g = cm_checkers_get($pdo, $g['id']);
    $ended = $g['status'] === 'done';
    if ($ended) { cm_checkers_score($pdo, $g); }
    return ['', $g, $ended];
}

/**
 * Партия глазами $uid — контракт мини-приложения (js/tg-checkers.js).
 * board — 64 знака от a1 до h8 ('.' пусто, w/b простые, W/B дамки); legal —
 * ходы нотацией только тому, чей ход (зрителю пусто); last — последний ход;
 * taken — поля, побитые последним ходом (для анимации).
 */
function cm_checkers_view(PDO $pdo, array $g, int $uid, int $nowMs): array {
    $p = cm_checkers_pos($g);
    $turn = $p['t'];
    $me = cm_checkers_side($g, $uid);
    $on = $g['status'] === 'on';
    $plies = count($g['moves']);
    $c = cm_checkers_clock($g, $nowMs);
    $result = $g['result'] !== '' ? $g['result'] : null;
    $last = $plies > 0 ? $g['moves'][$plies - 1] : null;
    $taken = [];
    if ($last !== null && strpos($last, ':') !== false) {
        $prev = checkers_start();
        foreach (array_slice($g['moves'], 0, -1) as $mv) { $prev = checkers_apply($prev, (string)$mv); }
        $after = checkers_apply($prev, $last);
        for ($i = 0; $i < 64; $i++) {
            if ($prev['b'][$i] !== '' && $after['b'][$i] === '' && checkers_color($prev['b'][$i]) !== $prev['t']) {
                $taken[] = checkers_sq_name($i);
            }
        }
    }
    return [
        'ok' => true, 'id' => $g['id'], 'rev' => $g['rev'], 'now' => $nowMs,
        'board' => checkers_board_str($p['b']), 'turn' => $turn, 'moves' => $g['moves'],
        'last' => $last, 'taken' => $taken,
        'legal' => ($on && $me === $turn) ? array_keys(checkers_legal($p)) : [],
        'count' => ['w' => checkers_count($p['b'], 'w'), 'b' => checkers_count($p['b'], 'b')],
        'me' => $me === '' ? null : $me,
        'white' => cm_chess_person($pdo, $g['white_id']),
        'black' => cm_chess_person($pdo, $g['black_id']),
        'clock' => ['base' => $g['base_ms'], 'w' => $c['w'], 'b' => $c['b'], 'run' => $c['run']],
        'first' => ($on && $plies < 2) ? ['side' => $turn, 'until' => $g['due_at'], 'ms' => CM_CHECKERS_FIRST * 1000] : null,
        'draw' => $g['draw_by'] !== '' ? $g['draw_by'] : null,
        'status' => $g['status'], 'result' => $result, 'reason' => $g['reason'] !== '' ? $g['reason'] : null,
        'winner' => $result === '1-0' ? 'w' : ($result === '0-1' ? 'b' : null),
    ];
}

// --------------------------------------------------------------------------
//  Сообщение в чате: начало и итог
// --------------------------------------------------------------------------

function cm_checkers_link(string $bot, int $id): string {
    return 'https://t.me/' . ltrim($bot, '@') . '?startapp=dr' . $id;
}

function cm_checkers_buttons(string $bot, int $id, bool $done = false): array {
    return [[['text' => cm_t($done ? 'checkers_btn_view' : 'checkers_btn_open'), 'url' => cm_checkers_link($bot, $id)]]];
}

function cm_checkers_head(PDO $pdo, array $g): string {
    return cm_t('checkers_head', ['min' => intdiv($g['base_ms'], 60000), 'w' => cm_user_who($pdo, $g['white_id']),
        'b' => cm_user_who($pdo, $g['black_id'])]);
}

function cm_checkers_start_text(PDO $pdo, array $g): string {
    return cm_checkers_head($pdo, $g) . "\n\n" . cm_t('checkers_start', ['w' => cm_user_who($pdo, $g['white_id']),
        'first' => intdiv(CM_CHECKERS_FIRST, 60)]);
}

function cm_checkers_result_text(PDO $pdo, array $g): string {
    $r = $g['result'];
    $winner = $r === '1-0' ? $g['white_id'] : ($r === '0-1' ? $g['black_id'] : 0);
    $loser = $r === '1-0' ? $g['black_id'] : ($r === '0-1' ? $g['white_id'] : 0);
    $reason = $g['reason'];
    if ($reason === 'time') {
        $line = cm_t('checkers_end_time', ['name' => cm_user_who($pdo, $loser)]);
    } elseif ($reason === 'resign') {
        $line = cm_t('checkers_end_resign', ['name' => cm_user_who($pdo, $loser)]);
    } elseif ($reason === 'wipe' || $reason === 'blocked') {
        $line = cm_t('checkers_end_' . $reason, ['name' => cm_user_who($pdo, $loser), 'n' => intdiv(count($g['moves']) + 1, 2)]);
    } else {
        $line = cm_t('checkers_end_' . (in_array($reason, ['repeat', 'kings', 'agreed'], true) ? $reason : 'abort'));
    }
    $text = cm_checkers_head($pdo, $g) . "\n\n" . $line;
    return $winner !== 0 ? $text . "\n" . cm_t('game_won', ['name' => cm_user_who($pdo, $winner)]) : $text;
}

function cm_checkers_announce(PDO $pdo, array $cfg, callable $send, array $g, int $now): void {
    $ctx = cm_tick_ctx($pdo, $cfg, $send, $g['chat_id'], $now);
    if ($ctx === null || $ctx['bot'] === '') { return; }
    cm_edit($ctx, $g['msg_id'], cm_checkers_result_text($pdo, $g), cm_checkers_buttons($ctx['bot'], $g['id'], true));
}

// Из cm_games_tick раз в минуту: партии, где вышел срок хода, а в
// мини-приложении никто не сидит. Сколько закрыто.
function cm_checkers_tick(PDO $pdo, array $cfg, callable $send, int $now): int {
    if (!cm_checkers_ready($pdo)) { return 0; }
    $st = $pdo->prepare("SELECT id FROM cm_checkers WHERE status = 'on' AND due_at <= :ms ORDER BY id LIMIT 50");
    $st->execute([':ms' => $now * 1000]);
    $n = 0;
    foreach ($st->fetchAll(PDO::FETCH_COLUMN) as $id) {
        $g = cm_checkers_get($pdo, (int)$id);
        $done = $g !== null ? cm_checkers_due($pdo, $g, $now * 1000) : null;
        if ($done === null) { continue; }
        cm_checkers_announce($pdo, $cfg, $send, $done, $now);
        $n++;
    }
    return $n;
}

// --------------------------------------------------------------------------
//  Команда и «Принять»
// --------------------------------------------------------------------------

// «шашки» ответом или «шашки @ник» — вызов; «шашки 5 …» — по 5 минут;
// «шашки белыми 5 минут» — цвет зовущего, в любом порядке (как у шахмат):
// ref_id 5 — жребий, 105 — зовущий белыми, 205 — чёрными. «шашки» без цели
// — лучшие игроки.
function cm_cmd_checkers(array $ctx, array $cmd): void {
    if (!cm_need3($ctx)) { return; }
    $pdo = $ctx['pdo'];
    if (!cm_checkers_ready($pdo)) {
        cm_reply($ctx, cm_t('not_ready2'));
        return;
    }
    $args = $cmd['args'];
    $min = 0;
    $side = 0;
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
        } elseif ($min > 0 || $side > 0 || trim($args) !== '') {
            cm_reply($ctx, cm_t('need_target'));
        } else {
            cm_game_top($ctx, 'checkers', 'checkers_top_head', 'checkers_top_empty', true);
        }
        return;
    }
    if ($m && ($min < 1 || $min > CM_CHECKERS_MAX)) {
        cm_reply($ctx, cm_t('checkers_minutes', ['max' => CM_CHECKERS_MAX]));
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
    $min = $min > 0 ? $min : CM_CHECKERS_DEFAULT;
    $from = is_array($ctx['msg']['from'] ?? null) ? $ctx['msg']['from'] : [];
    $text = cm_t('checkers_offer', ['to' => $t['who'], 'from' => cm_who_from($from), 'min' => $min]);
    if ($side > 0) { $text .= ' ' . cm_t($side === 1 ? 'checkers_offer_w' : 'checkers_offer_b', ['from' => cm_who_from($from)]); }
    cm_offer_send($ctx, 'checkers', (int)$t['id'], $side * 100 + $min, $text);
}

// «Принять»: цвет из приглашения или жребий, партия, в сообщении — кто чем
// играет и кнопка доски.
function cm_offer_yes_checkers(array $ctx, array $o): string {
    $pdo = $ctx['pdo'];
    if (!cm_checkers_ready($pdo)) { return 'not_ready2'; }
    if (!preg_match('/^[A-Za-z0-9_]{3,64}\z/', (string)$ctx['bot'])) { return 'chess_no_bot'; }
    $ref = (int)$o['ref_id'];
    $side = intdiv($ref, 100);
    $min = $ref % 100;
    $min = $min >= 1 && $min <= CM_CHECKERS_MAX ? $min : CM_CHECKERS_DEFAULT;
    $fromWhite = $side === 1 || ($side !== 2 && cm_rand($ctx, 0, 1) === 0);
    $ms = (int)$ctx['now'] * 1000;
    $base = $min * 60000;
    $p = checkers_start();
    $pdo->prepare("INSERT INTO cm_checkers (chat_id, white_id, black_id, base_ms, white_ms, black_ms, board, turn, quiet,
                   moves, turn_at, due_at, draw_by, msg_id, status, result, reason, rev, created_at)
                   VALUES (:c, :w, :b, :b1, :b2, :b3, :board, 'w', 0, '', :t, :due, '', :m, 'on', '', '', 0, :n)")
        ->execute([':c' => $o['chat_id'], ':w' => $fromWhite ? $o['from_id'] : $o['to_id'], ':b' => $fromWhite ? $o['to_id'] : $o['from_id'],
                   ':b1' => $base, ':b2' => $base, ':b3' => $base, ':board' => checkers_board_str($p['b']), ':t' => $ms,
                   ':due' => $ms + CM_CHECKERS_FIRST * 1000, ':m' => $o['msg_id'], ':n' => (int)$ctx['now']]);
    $g = cm_checkers_get($pdo, (int)$pdo->lastInsertId());
    cm_edit($ctx, $g['msg_id'], cm_checkers_start_text($pdo, $g), cm_checkers_buttons((string)$ctx['bot'], $g['id']));
    return '';
}
