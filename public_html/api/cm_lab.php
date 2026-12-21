<?php
require_once __DIR__ . '/_bootstrap.php';
require_once __DIR__ . '/lib/giveaway.php';
require_once __DIR__ . '/lib/cm/cm.php';

// Экран «Лаборатории» чат-менеджера в мини-приложении (/tg-app?…=lab,
// js/tg-lab.js). Игра — api/lib/cm/lab.php, контракт и состояние —
// docs/superpowers/specs/2026-12-21-tg-lab-design.md.
// POST {"init": "<Telegram.WebApp.initData>"} → состояние лаборатории того, кто
//   спрашивает; запрос заодно проводит созревшие проверки болезней.
// POST {…, "act": "up", "what": "contag", "from": 3} — прокачать;
//   {…, "act": "name", "name": "Чумка"} — назвать вирус; {…, "act": "farm"} —
//   собрать ферму (в ответе "got"); {…, "act": "quit" | "join"} — выйти из игры
//   / вернуться. Отказ — 409 {"ok": false, "error": …, "state": …}.
// 403 — initData не прошли проверку; 404 — таблиц нет (или чат-менеджер
// выключен); 429 — слишком часто.
//
// Кто спрашивает, сервер берёт только из initData (gw_tg_app_auth).

const CM_LAB_ACTS_PER_HOUR = 600;
const CM_LAB_VIEWS_PER_HOUR = 1200;

// Ответ на запрос: [код, тело]. Без глобального состояния — тест зовёт напрямую.
function cm_lab_api(PDO $pdo, array $body, array $user, int $now, callable $allow, ?callable $rand = null): array {
    if (!cm_lab_ready($pdo)) { return [404, ['ok' => false, 'error' => 'none']]; }
    $uid = (int)$user['id'];
    $isAct = array_key_exists('act', $body);
    if (!$allow($isAct ? 'cm_lab_act' : 'cm_lab_view', (string)$uid, $isAct ? CM_LAB_ACTS_PER_HOUR : CM_LAB_VIEWS_PER_HOUR)) {
        return [429, ['ok' => false, 'error' => 'rate']];
    }
    if ($isAct || !cm_lab_row($pdo, $uid)['has']) { cm_user_touch($pdo, $user, $now); }
    cm_lab_checks($pdo, $now, $rand);
    [$err, $more] = $isAct ? cm_lab_do($pdo, $uid, $body, $now, $rand) : ['', []];
    $state = cm_lab_state($pdo, $uid, cm_display_name($user), $now);
    return $err === '' ? [200, $state + $more] : [409, ['ok' => false, 'error' => $err, 'state' => $state]];
}

if (!defined('TESTING')) {
    header('Cache-Control: no-store');
    require_post();

    $cfg = app_config();
    $tg = tg_config($cfg);
    $body = read_json_body();
    $init = is_string($body['init'] ?? null) ? $body['init'] : '';
    $auth = tg_enabled($tg) ? gw_tg_app_auth($init, $tg['token'], time()) : null;
    if ($auth === null) {
        json_out(['ok' => false, 'error' => 'auth'], 403);
        exit;
    }
    $pdo = db();
    if (!cm_enabled($cfg) || !cm_ready($pdo)) {
        json_out(['ok' => false, 'error' => 'none'], 404);
        exit;
    }
    [$code, $out] = cm_lab_api($pdo, $body, $auth['user'], time(), function (string $bucket, string $key, int $max): bool {
        return rate_limit_allow($bucket, $key, $max, 3600, time());
    });
    json_out($out, $code);
}
