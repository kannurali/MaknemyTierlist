<?php
// Роутер php -S для tools/check-tg-poker-ui.mjs: страницы — обычные, а
// /api/cm_poker.php отвечает настоящий движок (api/lib/cm/poker.php) на
// SQLite-файле, без Telegram и подписи initData: init — «uid=7&name=Мира&db=play».
// /__poker — руль теста: новый стол, монеты, подмена карт, перемотка времени.
//
//   php -d extension=gd -S 127.0.0.1:9617 -t public_html tools/poker-ui-server.php
//
// База — tools/out/poker-ui-<db>.sqlite, у каждой проверки своя. В деплой не едет: лежит вне public_html.
$path = (string)parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if ($path !== '/api/cm_poker.php' && $path !== '/__poker') { return false; }

define('TESTING', 1);
require __DIR__ . '/../public_html/api/_bootstrap.php';
require __DIR__ . '/../public_html/api/lib/cm/cm.php';
require __DIR__ . '/../tests/cm_schema.php';

function pu_out(array $d, int $code = 200): void {
    http_response_code($code);
    header('Content-Type: application/json');
    header('Cache-Control: no-store');
    echo json_encode($d, JSON_UNESCAPED_UNICODE);
}

$b = json_decode((string)file_get_contents('php://input'), true) ?: [];
parse_str((string)($b['init'] ?? ''), $who);
$file = __DIR__ . '/out/poker-ui-' . preg_replace('/[^a-z]/', '', (string)($b['db'] ?? $who['db'] ?? 'x')) . '.sqlite';
if (!is_dir(dirname($file))) { mkdir(dirname($file), 0777, true); }
$pdo = new PDO('sqlite:' . $file, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$pdo->exec('PRAGMA synchronous = OFF');
if (!$pdo->query("SELECT 1 FROM sqlite_master WHERE name = 'pu'")->fetchColumn()) {
    cm_sqlite_tables($pdo);
    $pdo->exec('CREATE TABLE pu (game INTEGER PRIMARY KEY, shift INTEGER NOT NULL)');
}
$id = (int)($b['game'] ?? 0);
$shift = (int)$pdo->query('SELECT COALESCE(MAX(shift), 0) FROM pu WHERE game = ' . $id)->fetchColumn();
$nowMs = (int)round(microtime(true) * 1000) + $shift;

if ($path === '/__poker') {
    $op = $b['op'] ?? '';
    foreach ((array)($b['coins'] ?? []) as $uid => $n) {
        $pdo->exec('DELETE FROM cm_coins WHERE user_id = ' . (int)$uid);
        $pdo->exec('INSERT INTO cm_coins (user_id, coins, farms, farm_at) VALUES (' . (int)$uid . ', ' . (int)$n . ', 0, 0)');
    }
    if ($op === 'new') {
        $h = pk_new_player((int)$b['host']['id'], (string)$b['host']['name'], '', 0);
        $pdo->prepare("INSERT INTO cm_poker (chat_id, host_id, phase, phase_at, due_at, buy, players, state, log, created_at)
                       VALUES (-100, :h, 'lobby', :n, :d, :b, :p, :s, '[]', 0)")
            ->execute([':h' => $h['id'], ':n' => $nowMs, ':d' => $nowMs + 900000, ':b' => (int)($b['buy'] ?? 500),
                       ':p' => cm_mafia_json([$h]), ':s' => cm_mafia_json(['seq' => 0] + pk_blank_state())]);
        pu_out(['id' => (int)$pdo->lastInsertId()]);
        return true;
    }
    $g = cm_poker_get($pdo, $id);
    if ($op === 'skip') {
        $pdo->exec("INSERT OR REPLACE INTO pu (game, shift) VALUES ($id, " . ($shift + (int)$b['ms']) . ')');
    } elseif ($op === 'rig') {
        $n = $g;
        foreach ((array)($b['holes'] ?? []) as $uid => $cards) { $n['players'][pk_seat($n, (int)$uid)]['hole'] = $cards; }
        foreach ((array)($b['stacks'] ?? []) as $uid => $sum) { $n['players'][pk_seat($n, (int)$uid)]['stack'] = (int)$sum; }
        if (isset($b['board'])) { $n['st']['deck'] = array_reverse($b['board']); }
        cm_poker_save($pdo, $g, $n);
    }
    $g = cm_poker_get($pdo, $id);
    pu_out(['turn' => $g['st']['turn'], 'phase' => $g['phase'], 'wait' => $g['st']['wait'], 'hand' => $g['hand'], 'due' => $g['due_at'] - $nowMs]);
    return true;
}

$uid = (int)($who['uid'] ?? 0);
if ($uid <= 0) { pu_out(['ok' => false, 'error' => 'auth'], 403); return true; }
if (cm_poker_get($pdo, $id) === null) { pu_out(['ok' => false, 'error' => 'none'], 404); return true; }
if (($b['photos'] ?? null) === true) { pu_out([]); return true; }
if (!isset($b['act']) && is_int($b['rev'] ?? null) && cm_poker_same($pdo, $id, $b['rev'], $nowMs)) {
    pu_out(['ok' => true, 'same' => true, 'id' => $id, 'rev' => $b['rev'], 'now' => $nowMs]);
    return true;
}
$act = isset($b['act']);
[$err, $g] = cm_poker_do($pdo, $id, $act ? ['id' => $uid, 'first_name' => (string)($who['name'] ?? 'U' . $uid)] : null, $act ? $b : null, $nowMs);
$view = cm_poker_view($g, $uid, $nowMs, cm_coins_get($pdo, $uid)['coins']);
if ($err !== '') { pu_out(['ok' => false, 'error' => $err, 'state' => $view], 409); } else { pu_out($view); }
return true;
