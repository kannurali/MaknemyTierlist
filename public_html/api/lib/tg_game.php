<?php
// Рекорды игр мини-приложения (просьба владельца 29.11.2026: «нужен счёт,
// топ … чтобы люди видели рекорд друг друга», и «для игры змейка тоже»).
// Игры — ключи мини-приложения (TG_APP_GAMES): «Фруктопад» (blocks,
// js/tg-blocks.js) и змейка (js/tg-snake.js) — у каждого её уровня свой
// топ (snake, snake_medium, snake_hard), как и свой рекорд в игре.
//
// Топ общий на всех игроков: мини-приложение по ссылке startapp не знает,
// из какого чата его открыли, а «рекорд друг друга» — это все игроки бота.
// Игрок — человек Telegram из подписанных initData (gw_tg_app_auth), имя —
// как в Telegram на момент последней игры.
//
// Игра идёт в браузере, поэтому счёт присылает клиент. Подделать его
// целиком мешают три вещи:
// - партия начинается запросом start: сервер отдаёт метку run, подписанную
//   секретом из токена бота, с временем начала — длительность партии
//   клиент выдумать не может;
// - конец партии (end) проверяется на правдоподобие (tg_game_plausible):
//   у фруктопада уровень от линий, фигур хватает на линии, очков не
//   больше, чем дают линии и сбросы, фигуры не быстрее 5 в секунду; у
//   змейки фруктов не больше, чем влезает на поле, и шагов не больше, чем
//   змейка успела бы сделать на своём уровне;
// - частота запросов ограничена.
// Терпеливый жулик всё равно может прислать правдоподобный счёт — для
// игры на интерес этого достаточно.

// Игра => вид итога: blocks — очки, линии, уровень, фигуры; snake —
// съеденные фрукты и шаги.
const TG_GAME_SCORED = [
    'blocks'       => 'blocks',
    'snake'        => 'snake',
    'snake_medium' => 'snake',
    'snake_hard'   => 'snake',
];
// Шагов в секунду на уровне змейки (LEVELS в js/tg-snake.js).
const TG_GAME_SNAKE_SPEED = ['snake' => 5.25, 'snake_medium' => 7.35, 'snake_hard' => 9.25];
// Поле змейки 13 × 15, в начале она длиной 5: больше 190 фруктов не съесть.
const TG_GAME_SNAKE_MAX = 13 * 15 - 5;
const TG_GAME_RUN_TTL = 6 * 3600;
const TG_GAME_TOP = 10;
const TG_GAME_MAX_SCORE = 50000000;

function tg_game_ready(PDO $pdo): bool {
    try {
        $pdo->query('SELECT 1 FROM tg_game_scores LIMIT 1');
        return true;
    } catch (PDOException $e) {
        return false;
    }
}

// Секрет подписи run — из токена бота: отдельного ключа в config не нужно,
// а без токена мини-приложение всё равно не работает.
function tg_game_secret(string $botToken): string {
    return hash_hmac('sha256', 'maknemy-tg-game-run', $botToken);
}

// Метка партии: «время.подпись». Подпись привязана к игре и игроку.
function tg_game_run(string $secret, string $game, int $uid, int $now): string {
    return $now . '.' . substr(hash_hmac('sha256', $game . '|' . $uid . '|' . $now, $secret), 0, 32);
}

// Время начала партии из метки или null: чужая, подделанная, из будущего
// или старше TG_GAME_RUN_TTL.
function tg_game_run_start(string $secret, string $game, int $uid, $run, int $now): ?int {
    if (!is_string($run) || !preg_match('/^([1-9][0-9]{8,10})\.([0-9a-f]{32})\z/', $run, $m)) { return null; }
    $at = (int)$m[1];
    if ($at > $now + 5 || $at < $now - TG_GAME_RUN_TTL) { return null; }
    return hash_equals(tg_game_run($secret, $game, $uid, $at), $run) ? $at : null;
}

// Имя для топа: «Имя Фамилия» из Telegram, иначе ник без @, иначе «Игрок».
// Без управляющих символов и не длиннее 32 знаков.
function tg_game_name(array $user): string {
    $name = trim((string)($user['first_name'] ?? '') . ' ' . (string)($user['last_name'] ?? ''));
    if ($name === '') { $name = (string)($user['username'] ?? ''); }
    $name = trim((string)preg_replace('/[\p{C}]+/u', '', $name));
    $name = (string)preg_replace('/\s+/u', ' ', $name);
    if ($name === '') { return 'Игрок'; }
    return mb_substr($name, 0, 32);
}

// Итог партии из тела запроса — целые неотрицательные числа или null.
// blocks: score, lines, level, pieces. snake: score (фрукты), steps; lines
// и level у змейки для таблицы — 0 и 1.
function tg_game_result(string $game, array $body): ?array {
    $kind = TG_GAME_SCORED[$game] ?? '';
    $keys = $kind === 'blocks' ? ['score', 'lines', 'level', 'pieces'] : ($kind === 'snake' ? ['score', 'steps'] : []);
    if (!$keys) { return null; }
    $out = [];
    foreach ($keys as $k) {
        $v = $body[$k] ?? null;
        if (!is_int($v) || $v < 0) { return null; }
        $out[$k] = $v;
    }
    return $kind === 'snake' ? $out + ['lines' => 0, 'level' => 1] : $out;
}

// Мог ли такой итог получиться за $dur секунд.
// Фруктопад:
// - уровень = 1 + линии / 10 (js/tg-blocks.js);
// - в линии 10 клеток, в фигуре 4: фигур не меньше 2,5 на линию;
// - очки: линия даёт не больше 200 × уровень (4 линии — 800 × уровень),
//   фигура — не больше 2 × 22 клетки за сброс с самого верха;
// - не быстрее 5 фигур в секунду, и каждая сожжённая четвёрка линий — это
//   ещё 0,4 с анимации.
// Змейка:
// - фруктов от 1 до TG_GAME_SNAKE_MAX, на каждый — хотя бы шаг;
// - шагов не больше, чем змейка делает за $dur на своём уровне (+2 с на
//   округление времени).
function tg_game_plausible(string $game, array $r, int $dur): bool {
    $kind = TG_GAME_SCORED[$game] ?? '';
    if ($kind === 'snake') {
        if ($r['score'] <= 0 || $r['score'] > TG_GAME_SNAKE_MAX || $r['steps'] < $r['score']) { return false; }
        return $r['steps'] <= ($dur + 2) * TG_GAME_SNAKE_SPEED[$game];
    }
    if ($kind !== 'blocks') { return false; }
    if ($r['score'] <= 0 || $r['score'] > TG_GAME_MAX_SCORE || $r['pieces'] <= 0) { return false; }
    if ($r['level'] !== intdiv($r['lines'], 10) + 1) { return false; }
    if ($r['pieces'] * 4 < $r['lines'] * 10) { return false; }
    if ($r['score'] > 200 * $r['lines'] * $r['level'] + 44 * $r['pieces']) { return false; }
    return $dur >= $r['pieces'] / 5 + $r['lines'] * 0.1;
}

// Записать итог партии. Рекорд обновляется, только если он выше прежнего;
// имя и число партий — каждый раз. ['best' => рекорд, 'record' => побит ли].
function tg_game_save(PDO $pdo, string $game, int $uid, string $name, array $r, int $now): array {
    $st = $pdo->prepare('SELECT best FROM tg_game_scores WHERE game = :g AND user_id = :u');
    $st->execute([':g' => $game, ':u' => $uid]);
    $old = $st->fetchColumn();
    if ($old === false) {
        $pdo->prepare('INSERT INTO tg_game_scores (game, user_id, name, best, line_count, level, games, best_at, updated_at)
            VALUES (:g, :u, :n, :s, :l, :v, 1, :t, :t)')
            ->execute([':g' => $game, ':u' => $uid, ':n' => $name, ':s' => $r['score'], ':l' => $r['lines'], ':v' => $r['level'], ':t' => $now]);
        return ['best' => $r['score'], 'record' => true];
    }
    $old = (int)$old;
    if ($r['score'] > $old) {
        $pdo->prepare('UPDATE tg_game_scores SET name = :n, best = :s, line_count = :l, level = :v, games = games + 1, best_at = :t, updated_at = :t
            WHERE game = :g AND user_id = :u')
            ->execute([':g' => $game, ':u' => $uid, ':n' => $name, ':s' => $r['score'], ':l' => $r['lines'], ':v' => $r['level'], ':t' => $now]);
        return ['best' => $r['score'], 'record' => true];
    }
    $pdo->prepare('UPDATE tg_game_scores SET name = :n, games = games + 1, updated_at = :t WHERE game = :g AND user_id = :u')
        ->execute([':g' => $game, ':u' => $uid, ':n' => $name, ':t' => $now]);
    return ['best' => $old, 'record' => false];
}

// Топ игры: первые $limit по рекорду (равный рекорд — кто поставил раньше),
// место и рекорд игрока $uid (0 — не спрашиваем) и сколько всего игроков.
function tg_game_top(PDO $pdo, string $game, int $uid, int $limit = TG_GAME_TOP): array {
    $st = $pdo->prepare('SELECT user_id, name, best, line_count FROM tg_game_scores WHERE game = :g AND best > 0
        ORDER BY best DESC, best_at, user_id LIMIT ' . max(1, min(100, $limit)));
    $st->execute([':g' => $game]);
    $top = [];
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $i => $row) {
        $top[] = ['n' => $i + 1, 'name' => (string)$row['name'], 'score' => (int)$row['best'],
                  'lines' => (int)$row['line_count'], 'me' => $uid > 0 && (int)$row['user_id'] === $uid];
    }
    $st = $pdo->prepare('SELECT COUNT(*) FROM tg_game_scores WHERE game = :g AND best > 0');
    $st->execute([':g' => $game]);
    $players = (int)$st->fetchColumn();
    $me = null;
    if ($uid > 0) {
        $st = $pdo->prepare('SELECT best, line_count, best_at FROM tg_game_scores WHERE game = :g AND user_id = :u AND best > 0');
        $st->execute([':g' => $game, ':u' => $uid]);
        $row = $st->fetch(PDO::FETCH_ASSOC);
        if ($row) {
            $st = $pdo->prepare('SELECT COUNT(*) FROM tg_game_scores WHERE game = :g AND best > 0
                AND (best > :b OR (best = :b AND (best_at < :t OR (best_at = :t AND user_id < :u))))');
            $st->execute([':g' => $game, ':b' => (int)$row['best'], ':t' => (int)$row['best_at'], ':u' => $uid]);
            $me = ['place' => (int)$st->fetchColumn() + 1, 'best' => (int)$row['best'], 'lines' => (int)$row['line_count']];
        }
    }
    return ['top' => $top, 'me' => $me, 'players' => $players];
}
