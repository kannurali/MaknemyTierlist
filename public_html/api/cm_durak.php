<?php
require_once __DIR__ . '/_bootstrap.php';
require_once __DIR__ . '/lib/giveaway.php';
require_once __DIR__ . '/lib/cm/cm.php';

// Комната «Дурака» чат-менеджера в мини-приложении (/tg-app?…=dk<id>,
// js/tg-durak.js). Правила и комната — api/lib/cm/durak.php, контракт —
// docs/superpowers/specs/2026-12-16-tg-durak-design.md.
// POST {"init": "<Telegram.WebApp.initData>", "game": <id>} → комната глазами
//   спрашивающего (cm_durak_view); мини-приложение спрашивает раз в 0,9 с
//   за партией и раз в 2 с в лобби. Заодно двигает сроки (просрочка — бот
//   ходит за игрока). С "rev": <число> и без хода: если у стола ничего не
//   поменялось (cm_durak_same) — короткий {"ok": true, "same": true, "rev",
//   "now"} вместо всего состояния.
// POST {…, "act": "join" | "leave" | "start"} — сесть / встать, закрыть
//   комнату или сдаться / начать; {…, "act": "rules", "rules": {…}} — правила;
//   {…, "act": "play" | "flip" | "catch", "card": "9h"}, {…, "act": "beat",
//   "card": "Kc", "on": 0}, {…, "act": "take" | "pass"} — ходы. Отказ — 409
//   {"ok": false, "error": …, "state": …}.
// POST {…, "photos": true} → {"<id>": адрес | null} — аватарки игроков.
// Чат комнаты: {…, "chat": <id>} к любому запросу → в ответе ещё "chat" —
//   сообщения новее <id> (0 — последние). {…, "say": "текст"} — написать
//   (игроки и зрители). Отказ — 409 ("over", "empty").
// 403 — initData не прошли проверку; 404 — комнаты нет (или чат-менеджер
// выключен); 429 — слишком часто.
//
// Кто действует, сервер берёт только из initData (gw_tg_app_auth). Номер
// комнаты — из тела или из start_param.

function cm_durak_api_game(array $body, array $auth): int {
    $g = $body['game'] ?? null;
    if (is_int($g) && $g > 0) { return $g; }
    if (is_string($g) && preg_match('/^[1-9][0-9]{0,9}\z/', $g)) { return (int)$g; }
    return preg_match('/^dk([1-9][0-9]{0,9})\z/', (string)$auth['start'], $m) ? (int)$m[1] : 0;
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
    $id = cm_durak_api_game($body, $auth);
    $ready = $id > 0 && cm_enabled($cfg) && cm_ready($pdo) && cm_durak_ready($pdo);
    $quiet = !array_key_exists('act', $body) && !array_key_exists('say', $body) && ($body['photos'] ?? null) !== true;
    if ($ready && $quiet && is_int($body['rev'] ?? null)) {
        $nowMs = (int)round(microtime(true) * 1000);
        $after = is_int($body['chat'] ?? null) && $body['chat'] >= 0 ? $body['chat'] : null;
        if (cm_durak_same($pdo, $id, $body['rev'], $after, $nowMs)) {
            json_out(['ok' => true, 'same' => true, 'id' => $id, 'rev' => $body['rev'], 'now' => $nowMs]);
            exit;
        }
    }
    $g = $ready ? cm_durak_get($pdo, $id) : null;
    if ($g === null) {
        json_out(['ok' => false, 'error' => 'none'], 404);
        exit;
    }

    if (($body['photos'] ?? null) === true) {
        if (!rate_limit_allow('cm_durak_photo', (string)$uid, CM_DURAK_PHOTOS_PER_HOUR, 3600, time())) {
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

    $nowMs = (int)round(microtime(true) * 1000);
    $act = $body['act'] ?? null;
    $say = $body['say'] ?? null;
    $note = null;
    if (is_string($say)) {
        if (!rate_limit_allow('cm_durak_say', (string)$uid, CM_DURAK_SAY_PER_MIN, 60, time())) {
            json_out(['ok' => false, 'error' => 'rate'], 429);
            exit;
        }
        [, $g, $events] = cm_durak_do($pdo, $id, null, null, $nowMs);
        [$err] = $g === null ? ['none'] : cm_durak_say($pdo, $g, $user, $say, $nowMs);
    } elseif (is_string($act)) {
        if (!rate_limit_allow('cm_durak_act', (string)$uid, CM_DURAK_ACTS_PER_HOUR, 3600, time())) {
            json_out(['ok' => false, 'error' => 'rate'], 429);
            exit;
        }
        if ($act === 'join') { cm_user_touch($pdo, $user, time()); }
        [$err, $g, $events, $note] = cm_durak_do($pdo, $id, $user, $body, $nowMs);
    } else {
        [$err, $g, $events] = cm_durak_do($pdo, $id, null, null, $nowMs);
    }
    if ($g === null) {
        json_out(['ok' => false, 'error' => 'none'], 404);
        exit;
    }
    $state = cm_durak_view($g, $uid, $nowMs, $note);
    $after = $body['chat'] ?? null;
    if (is_int($after) && $after >= 0) { $state['chat'] = cm_durak_chat($pdo, $g, $after); }
    if ($err !== '') {
        json_out(['ok' => false, 'error' => $err, 'state' => $state], 409);
    } else {
        json_out($state);
    }
    // Начало партии, итог, закрытие — в группу, уже после ответа:
    // мини-приложение не ждёт Telegram.
    if ($events) {
        tg_finish_response();
        cm_durak_announce($pdo, $cfg, tg_http($tg['token']), $g, $events, time());
    }
}
