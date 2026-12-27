<?php
require_once __DIR__ . '/_bootstrap.php';
require_once __DIR__ . '/lib/giveaway.php';
require_once __DIR__ . '/lib/cm/cm.php';

// Стол «Покера» чат-менеджера в мини-приложении (/tg-app?…=pk<id>,
// js/tg-poker.js). Правила и стол — api/lib/cm/poker.php, контракт —
// docs/superpowers/specs/2026-12-28-tg-poker-design.md.
// POST {"init": "<Telegram.WebApp.initData>", "game": <id>} → стол глазами
//   спрашивающего (cm_poker_view); заодно двигает сроки. С "rev": <число> и
//   без хода: ничего не поменялось (cm_poker_same) — короткий {"ok": true,
//   "same": true, "rev", "now"} вместо всего состояния.
// POST {…, "act": "join" | "leave" | "start" | "rebuy"} — сесть, встать,
//   начать, купить вход снова; {…, "act": "rules", "rules": {"buy": 500}} —
//   вход; {…, "act": "fold" | "check" | "call" | "allin", "at": <n>},
//   {…, "act": "raise", "to": 120, "at": <n>} — ходы, at — me.at из ответа.
//   Отказ — 409 {"ok": false, "error": …, "state": …}.
// POST {…, "photos": true} → {"<id>": адрес | null} — аватарки игроков.
// 403 — initData не прошли проверку; 404 — стола нет (или чат-менеджер
// выключен); 429 — слишком часто.
//
// Кто действует, сервер берёт только из initData (gw_tg_app_auth). Номер
// стола — из тела или из start_param.

function cm_poker_api_game(array $body, array $auth): int {
    $g = $body['game'] ?? null;
    if (is_int($g) && $g > 0) { return $g; }
    if (is_string($g) && preg_match('/^[1-9][0-9]{0,9}\z/', $g)) { return (int)$g; }
    return preg_match('/^pk([1-9][0-9]{0,9})\z/', (string)$auth['start'], $m) ? (int)$m[1] : 0;
}

if (!defined('TESTING')) {
    header('Cache-Control: no-store');
    require_post();

    $cfg = app_config();
    $tg  = tg_config($cfg);
    $body = read_json_body();
    $init = is_string($body['init'] ?? null) ? $body['init'] : '';
    $auth = tg_enabled($tg) ? gw_tg_app_auth($init, $tg['token'], time()) : null;
    if ($auth === null || !is_array($auth['user'] ?? null) || (int)($auth['user']['id'] ?? 0) <= 0) {
        json_out(['ok' => false, 'error' => 'auth'], 403);
        exit;
    }
    $pdo = db();
    $user = $auth['user'];
    $uid = (int)$user['id'];
    $id = cm_poker_api_game($body, $auth);
    $ready = $id > 0 && cm_enabled($cfg) && cm_ready($pdo) && cm_poker_ready($pdo);
    $nowMs = (int)round(microtime(true) * 1000);
    $quiet = !array_key_exists('act', $body) && ($body['photos'] ?? null) !== true;
    if ($ready && $quiet && is_int($body['rev'] ?? null) && cm_poker_same($pdo, $id, $body['rev'], $nowMs)) {
        json_out(['ok' => true, 'same' => true, 'id' => $id, 'rev' => $body['rev'], 'now' => $nowMs]);
        exit;
    }
    $g = $ready ? cm_poker_get($pdo, $id) : null;
    if ($g === null) {
        json_out(['ok' => false, 'error' => 'none'], 404);
        exit;
    }

    if (($body['photos'] ?? null) === true) {
        if (!rate_limit_allow('cm_poker_photo', (string)$uid, CM_POKER_PHOTOS_PER_HOUR, 3600, time())) {
            json_out(['ok' => false, 'error' => 'rate'], 429);
            exit;
        }
        $dir = is_string($cfg['images_dir'] ?? null) ? $cfg['images_dir'] : '';
        $send = tg_http($tg['token']);
        $fetch = gw_tg_file_fetch($tg['token']);
        $out = [];
        foreach ($g['players'] as $p) {
            $src = gw_tg_user_photo($send, $fetch, $dir, $p['id'], time(), gw_tg_photo_state());
            $out[(string)$p['id']] = $src !== '' ? TG_SITE . $src : null;
        }
        json_out($out);
        exit;
    }

    $act = $body['act'] ?? null;
    if (is_string($act)) {
        if (!rate_limit_allow('cm_poker_act', (string)$uid, CM_POKER_ACTS_PER_HOUR, 3600, time())) {
            json_out(['ok' => false, 'error' => 'rate'], 429);
            exit;
        }
        if ($act === 'join') { cm_user_touch($pdo, $user, time()); }
        [$err, $g, $events] = cm_poker_do($pdo, $id, $user, $body, $nowMs);
    } else {
        [$err, $g, $events] = cm_poker_do($pdo, $id, null, null, $nowMs);
    }
    if ($g === null) {
        json_out(['ok' => false, 'error' => 'none'], 404);
        exit;
    }
    $state = cm_poker_view($g, $uid, $nowMs, cm_coins_get($pdo, $uid)['coins']);
    if ($err !== '') {
        json_out(['ok' => false, 'error' => $err, 'state' => $state], 409);
    } else {
        json_out($state);
    }
    // Начало и закрытие — в группу, уже после ответа: мини-приложение не ждёт
    // Telegram.
    if ($events) {
        tg_finish_response();
        cm_poker_announce($pdo, $cfg, tg_http($tg['token']), $g, $events, time());
    }
}
