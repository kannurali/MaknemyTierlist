<?php
require_once __DIR__ . '/_bootstrap.php';
require_once __DIR__ . '/lib/giveaway.php';
require_once __DIR__ . '/lib/cm/cm.php';

// Комната «Мафии» чат-менеджера в мини-приложении (/tg-app?…=mf<id>,
// js/tg-mafia.js). Правила и комната — api/lib/cm/mafia.php, контракт —
// docs/superpowers/specs/2026-12-03-tg-mafia-design.md.
// POST {"init": "<Telegram.WebApp.initData>", "game": <id>} → комната глазами
//   спрашивающего (cm_mafia_view); мини-приложение спрашивает раз в 2 с.
//   Заодно двигает фазу, если её срок вышел.
// POST {…, "act": "join" | "leave" | "start" | "cancel" | "next"} — лобби и
//   день; {…, "act": "do", "do": "kill" | "check" | "heal" | "visit",
//   "target": id} — ночной ход (0 — пропустить); {…, "act": "vote",
//   "target": id} — голос (0 — «никого»). Отказ — 409 {"ok": false,
//   "error": …, "state": …}.
// POST {…, "photos": true} → {"<id>": адрес | null} — аватарки игроков из
//   Telegram, копией на сайте (как у шахмат).
// Чат комнаты: {…, "chat": <id>} к любому запросу → в ответе ещё "chat" —
//   сообщения новее <id> (0 — последние); строки с "from": 0 — ход партии,
//   "text" — JSON события журнала. {…, "say": "текст", "chan":
//   "all" | "mafia"} — написать; кто, куда и когда может — "talk" в
//   состоянии. Отказ — 409 ("over", "chan", "player", "dead", "phase",
//   "empty").
// 403 — initData не прошли проверку подписи или устарели; 404 — комнаты нет
// (или чат-менеджер выключен); 429 — слишком часто.
//
// Кто действует, сервер берёт только из initData (gw_tg_app_auth). Номер
// комнаты — из тела или из start_param.

function cm_mafia_api_game(array $body, array $auth): int {
    $g = $body['game'] ?? null;
    if (is_int($g) && $g > 0) { return $g; }
    if (is_string($g) && preg_match('/^[1-9][0-9]{0,9}\z/', $g)) { return (int)$g; }
    return preg_match('/^mf([1-9][0-9]{0,9})\z/', (string)$auth['start'], $m) ? (int)$m[1] : 0;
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
    $id = cm_mafia_api_game($body, $auth);
    $g = ($id > 0 && cm_enabled($cfg) && cm_ready($pdo) && cm_mafia_ready($pdo)) ? cm_mafia_get($pdo, $id) : null;
    if ($g === null) {
        json_out(['ok' => false, 'error' => 'none'], 404);
        exit;
    }

    if (($body['photos'] ?? null) === true) {
        if (!rate_limit_allow('cm_mafia_photo', (string)$uid, CM_MAFIA_PHOTOS_PER_HOUR, 3600, time())) {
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
    if (is_string($say)) {
        if (!rate_limit_allow('cm_mafia_say', (string)$uid, CM_MAFIA_SAY_PER_MIN, 60, time())) {
            json_out(['ok' => false, 'error' => 'rate'], 429);
            exit;
        }
        [, $g, $events] = cm_mafia_do($pdo, $id, null, null, $nowMs);
        $chan = is_string($body['chan'] ?? null) ? $body['chan'] : 'all';
        [$err] = $g === null ? ['none'] : cm_mafia_say($pdo, $g, $user, $chan, $say, $nowMs);
    } elseif (is_string($act)) {
        if (!rate_limit_allow('cm_mafia_act', (string)$uid, CM_MAFIA_ACTS_PER_HOUR, 3600, time())) {
            json_out(['ok' => false, 'error' => 'rate'], 429);
            exit;
        }
        if ($act === 'join') { cm_user_touch($pdo, $user, time()); }
        [$err, $g, $events] = cm_mafia_do($pdo, $id, $user, $body, $nowMs);
    } else {
        [$err, $g, $events] = cm_mafia_do($pdo, $id, null, null, $nowMs);
    }
    if ($g === null) {
        json_out(['ok' => false, 'error' => 'none'], 404);
        exit;
    }
    $state = cm_mafia_view($g, $uid, $nowMs);
    $after = $body['chat'] ?? null;
    if (is_int($after) && $after >= 0) { $state['chat'] = cm_mafia_chat($pdo, $g, $uid, $after); }
    if ($err !== '') {
        json_out(['ok' => false, 'error' => $err, 'state' => $state], 409);
    } else {
        json_out($state);
    }
    // Фаза сменилась этим запросом — в чат, уже после ответа: мини-приложение
    // не ждёт Telegram.
    if ($events) {
        tg_finish_response();
        cm_mafia_announce($pdo, $cfg, tg_http($tg['token']), $g, $events, time());
    }
}
