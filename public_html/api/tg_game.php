<?php
require_once __DIR__ . '/_bootstrap.php';
require_once __DIR__ . '/lib/giveaway.php';
require_once __DIR__ . '/lib/tg_game.php';

// Рекорды игр мини-приложения (api/lib/tg_game.php): Блоксы и змейка.
// POST {"init": "<Telegram.WebApp.initData>", "game": "blocks" | "snake" |
//       "snake_medium" | "snake_hard", "act": …}
//   "start" → {"ok": true, "run": "<метка партии>"} — в начале каждой партии;
//   "end", "run" и итог → {"ok": true, "best": рекорд, "record": побит ли,
//       "top": …, "me": …, "players": N}. Итог Блоксов — "score",
//       "lines", "level", "pieces"; змейки — "score" (фрукты), "steps";
//       шахмат против Stockfish ("chessbot_1" … "chessbot_4") — только
//       победа: "moves" (все ходы в UCI) и "elo"; "best" — побед на полосе.
//       Неправдоподобный итог — 422 {"error": "result"};
//   "top" → {"ok": true, "top": [{n, name, score, lines, me}], "me":
//       {place, best, lines} | null, "players": N}.
// POST {"init": …, "act": "tops"} без "game" — топы всех игр сразу, для меню
// игр (js/tg-games.js): {"ok": true, "games": {"blocks": {top, me,
// players}, "snake": …, "snake_medium": …, "snake_hard": …}}.
// 403 — initData не прошли проверку (или открыто не в Telegram); 404 — игры
// нет или таблица ещё не заведена (docs/migrations/2026-11-29-tg-game-scores.sql);
// 429 — слишком часто.

const TG_GAME_STARTS_PER_HOUR = 240;
const TG_GAME_ENDS_PER_HOUR = 240;
const TG_GAME_TOPS_PER_HOUR = 600;

// Ответ на запрос мини-приложения: [код, тело]. Без глобального состояния,
// чтобы тест звал её напрямую.
function tg_game_api(PDO $pdo, array $body, array $auth, string $secret, int $now, callable $allow): array {
    $uid = (int)$auth['user']['id'];
    $act = $body['act'] ?? null;
    if ($act === 'tops') {
        if (!tg_game_ready($pdo)) { return [404, ['ok' => false, 'error' => 'none']]; }
        if (!$allow('tg_game_top', (string)$uid, TG_GAME_TOPS_PER_HOUR)) { return [429, ['ok' => false, 'error' => 'rate']]; }
        $games = [];
        foreach (array_keys(TG_GAME_SCORED) as $g) { $games[$g] = tg_game_top($pdo, $g, $uid); }
        return [200, ['ok' => true, 'games' => $games]];
    }
    $game = $body['game'] ?? null;
    if (!is_string($game) || !isset(TG_GAME_SCORED[$game]) || !tg_game_ready($pdo)) {
        return [404, ['ok' => false, 'error' => 'none']];
    }
    if ($act === 'start') {
        if (!$allow('tg_game_start', (string)$uid, TG_GAME_STARTS_PER_HOUR)) { return [429, ['ok' => false, 'error' => 'rate']]; }
        return [200, ['ok' => true, 'run' => tg_game_run($secret, $game, $uid, $now)]];
    }
    if ($act === 'top') {
        if (!$allow('tg_game_top', (string)$uid, TG_GAME_TOPS_PER_HOUR)) { return [429, ['ok' => false, 'error' => 'rate']]; }
        return [200, ['ok' => true] + tg_game_top($pdo, $game, $uid)];
    }
    if ($act === 'end') {
        if (!$allow('tg_game_end', (string)$uid, TG_GAME_ENDS_PER_HOUR)) { return [429, ['ok' => false, 'error' => 'rate']]; }
        $at = tg_game_run_start($secret, $game, $uid, $body['run'] ?? null, $now);
        $r = tg_game_result($game, $body);
        if ($at === null || $r === null || !tg_game_plausible($game, $r, $now - $at)) {
            return [422, ['ok' => false, 'error' => 'result']];
        }
        $saved = tg_game_save($pdo, $game, $uid, tg_game_name($auth['user']), $r, $now);
        return [200, ['ok' => true] + $saved + tg_game_top($pdo, $game, $uid)];
    }
    return [400, ['ok' => false, 'error' => 'act']];
}

if (!defined('TESTING')) {
    header('Cache-Control: no-store');
    require_post();
    $tg = tg_config(app_config());
    $body = read_json_body();
    $init = is_string($body['init'] ?? null) ? $body['init'] : '';
    $auth = tg_enabled($tg) ? gw_tg_app_auth($init, $tg['token'], time()) : null;
    if ($auth === null) {
        json_out(['ok' => false, 'error' => 'auth'], 403);
        exit;
    }
    $allow = function (string $bucket, string $key, int $max): bool {
        return rate_limit_allow($bucket, $key, $max, 3600, time());
    };
    [$code, $out] = tg_game_api(db(), $body, $auth, tg_game_secret($tg['token']), time(), $allow);
    json_out($out, $code);
}
