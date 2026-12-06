<?php
define('TESTING', 1);
require __DIR__ . '/lib.php';
require __DIR__ . '/../public_html/api/_bootstrap.php';
require __DIR__ . '/../public_html/api/lib/cm/cm.php';
require __DIR__ . '/cm_helpers.php';

// Мафия чат-менеджера: api/lib/cm/mafia.php. Комнату открывает команда в
// группе (cm_do), действия идут как из мини-приложения (cm_mafia_do со
// временем в миллисекундах). Роли после старта тесты ставят сами (mft_roles),
// чтобы не зависеть от жребия.

const MFT_T0 = CM_NOW * 1000;

function mft_user(int $id): array {
    return ['id' => $id, 'first_name' => 'U' . $id, 'username' => 'user' . $id];
}

function mft_room(PDO $pdo, array &$log, int $host = 7): int {
    cm_do(cm_ctx_for($pdo, $log, $host), 'мафия');
    return (int)$pdo->query('SELECT MAX(id) FROM cm_mafia')->fetchColumn();
}

function mft_do(PDO $pdo, int $id, int $uid, array $body, int $ms = MFT_T0, ?callable $rand = null): array {
    return cm_mafia_do($pdo, $id, mft_user($uid), $body, $ms, $rand);
}

function mft_ok(PDO $pdo, int $id, int $uid, array $body, int $ms = MFT_T0): array {
    [$e, $g, $ev] = mft_do($pdo, $id, $uid, $body, $ms);
    assert_eq('', $e, json_encode($body) . ' от ' . $uid);
    return [$g, $ev];
}

function mft_poll(PDO $pdo, int $id, int $ms): array {
    return cm_mafia_do($pdo, $id, null, null, $ms);
}

function mft_roles(PDO $pdo, int $id, array $roles): void {
    $g = cm_mafia_get($pdo, $id);
    foreach ($g['players'] as $k => $p) { $g['players'][$k]['role'] = $roles[$p['id']]; }
    $pdo->prepare('UPDATE cm_mafia SET players = :p WHERE id = :id')->execute([':p' => json_encode($g['players']), ':id' => $id]);
}

// Комната от 7, вошли остальные из $roles по порядку, игра начата, роли — $roles.
function mft_game(PDO $pdo, array &$log, array $roles): int {
    $id = mft_room($pdo, $log);
    foreach (array_keys($roles) as $uid) {
        if ($uid !== 7) { mft_ok($pdo, $id, $uid, ['act' => 'join']); }
    }
    [$e] = mft_do($pdo, $id, 7, ['act' => 'start'], MFT_T0, cm_seq([0]));
    assert_eq('', $e, 'старт');
    mft_roles($pdo, $id, $roles);
    return $id;
}

function mft_types(array $events): array {
    return array_column($events, 't');
}

function mft_alive(array $g): array {
    $out = [];
    foreach ($g['players'] as $p) {
        if ($p['alive']) { $out[] = $p['id']; }
    }
    return $out;
}

function mft_players(array $spec): array {
    $out = [];
    foreach ($spec as $i => $s) {
        $p = mf_new_player($i + 1, 'P' . ($i + 1), '');
        $p['role'] = $s[0];
        $p['alive'] = $s[1];
        $out[] = $p;
    }
    return $out;
}

// 6 игроков: Дон 7, Мафия 20, Доктор 21, Комиссар 22, Мирные 23 и 24.
const MFT_SIX = [7 => 'don', 20 => 'mafia', 21 => 'doctor', 22 => 'cop', 23 => 'civ', 24 => 'civ'];
// 8 игроков: + Маньяк 23, Любовница 24, Мирные 25 и 26.
const MFT_EIGHT = [7 => 'don', 20 => 'mafia', 21 => 'doctor', 22 => 'cop', 23 => 'maniac', 24 => 'lover', 25 => 'civ', 26 => 'civ'];

test('роли по числу игроков', function () {
    assert_eq([], mf_roles_for(3));
    assert_eq(['mafia', 'doctor', 'civ', 'civ'], mf_roles_for(4));
    assert_eq(['mafia', 'doctor', 'cop', 'civ', 'civ'], mf_roles_for(5));
    assert_eq(['don', 'mafia', 'doctor', 'cop', 'civ', 'civ'], mf_roles_for(6));
    assert_eq(['don', 'mafia', 'doctor', 'cop', 'maniac', 'lover', 'civ', 'civ'], mf_roles_for(8));
    $c = array_count_values(mf_roles_for(12));
    assert_eq([1, 2, 5], [$c['don'], $c['mafia'], $c['civ']]);
    $c = array_count_values(mf_roles_for(16));
    assert_eq([1, 3, 8], [$c['don'], $c['mafia'], $c['civ']]);
    assert_eq([], mf_roles_for(17));
});

test('победа: мирные, мафия, Маньяк, игра идёт', function () {
    assert_eq('town', mf_winner(mft_players([['mafia', false], ['civ', true], ['civ', true]])));
    assert_eq('mafia', mf_winner(mft_players([['don', true], ['civ', true]])));
    assert_eq('', mf_winner(mft_players([['mafia', true], ['civ', true], ['civ', true]])));
    assert_eq('maniac', mf_winner(mft_players([['maniac', true], ['civ', true]])));
    assert_eq('maniac', mf_winner(mft_players([['maniac', true], ['mafia', true]])));
    assert_eq('', mf_winner(mft_players([['maniac', true], ['mafia', true], ['civ', true]])));
    assert_eq('mafia', mf_winner(mft_players([['don', true], ['mafia', true], ['civ', true], ['doctor', true], ['maniac', false]])));
    assert_eq('town', mf_winner(mft_players([['mafia', false], ['civ', false]])));
    assert_true(mf_won('lover', 'town') && !mf_won('maniac', 'town') && mf_won('don', 'mafia') && !mf_won('civ', 'maniac'));
});

test('команда: комната с кнопкой, повторная — та же комната', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = mft_room($pdo, $log);
    assert_eq(1, $id);
    $m = cm_calls($log, 'sendMessage')[0][1];
    assert_true(strpos($m['text'], 'Мафия · комната') !== false, $m['text']);
    assert_eq('https://t.me/MaknemyBot?startapp=mf1', $m['reply_markup']['inline_keyboard'][0][0]['url']);
    $g = cm_mafia_get($pdo, 1);
    assert_eq(['lobby', 7, [7], 'U7', 'user7'], [$g['phase'], $g['host_id'], array_column($g['players'], 'id'), $g['players'][0]['name'], $g['players'][0]['u']]);
    assert_true($g['msg_id'] > 0);
    assert_eq(MFT_T0 + 900000, $g['due_at']);
    cm_do(cm_ctx_for($pdo, $log, 20), 'мафия');
    assert_eq(1, (int)$pdo->query('SELECT COUNT(*) FROM cm_mafia')->fetchColumn());
    assert_eq(cm_t('mafia_busy'), cm_last_text($log));
    $parsed = cm_parse('/mafia', CM_BOT);
    assert_eq('mafia', $parsed['handler']);
    $talk = cm_parse('мафия это весело', CM_BOT);
    assert_eq([false, true], [$talk['prefixed'], $talk['exact']], 'без префикса — только ровно «мафия»');
});

test('лобби: вход, выход, мало и много игроков, начинает только создатель', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = mft_room($pdo, $log);
    [$g] = mft_ok($pdo, $id, 20, ['act' => 'join']);
    assert_eq([7, 20], array_column($g['players'], 'id'));
    [$e, $g, $ev] = mft_do($pdo, $id, 20, ['act' => 'join']);
    assert_eq(['', 2, []], [$e, count($g['players']), $ev], 'второй вход ничего не меняет');
    assert_eq('host', mft_do($pdo, $id, 20, ['act' => 'start'])[0]);
    assert_eq('few', mft_do($pdo, $id, 7, ['act' => 'start'])[0]);
    [$g] = mft_ok($pdo, $id, 20, ['act' => 'leave']);
    assert_eq([7], array_column($g['players'], 'id'));
    for ($u = 21; $u <= 35; $u++) { mft_ok($pdo, $id, $u, ['act' => 'join']); }
    assert_eq('full', mft_do($pdo, $id, 36, ['act' => 'join'])[0]);
    assert_eq('phase', mft_do($pdo, $id, 21, ['act' => 'vote', 'target' => 7])[0]);
    [$g, $ev] = mft_ok($pdo, $id, 7, ['act' => 'leave']);
    assert_eq(['done', 'none'], [$g['phase'], $g['winner']], 'создатель вышел — комната закрыта');
    assert_eq([['t' => 'end', 'win' => 'none', 'why' => 'host']], $ev);
    assert_eq('over', mft_do($pdo, $id, 21, ['act' => 'join'])[0]);
});

test('старт: роли розданы, ночь 1, своя роль и напарники видны, чужие — нет', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = mft_room($pdo, $log);
    foreach ([20, 21, 22, 23, 24] as $u) { mft_ok($pdo, $id, $u, ['act' => 'join']); }
    [$e, $g, $ev] = mft_do($pdo, $id, 7, ['act' => 'start'], MFT_T0 + 5000, cm_seq([0]));
    assert_eq('', $e);
    assert_eq(['night', 1, MFT_T0 + 50000], [$g['phase'], $g['round'], $g['due_at']]);
    assert_eq(['start', 'night'], mft_types($ev));
    $roles = array_column($g['players'], 'role');
    sort($roles);
    $want = mf_roles_for(6);
    sort($want);
    assert_eq($want, $roles);
    mft_roles($pdo, $id, MFT_SIX);
    $g = cm_mafia_get($pdo, $id);
    $v = cm_mafia_view($g, 20, MFT_T0 + 6000);
    assert_eq(['mafia', true], [$v['me']['role'], $v['me']['alive']]);
    $seen = array_column($v['players'], 'role', 'id');
    assert_eq([7 => 'don', 20 => 'mafia', 21 => null, 22 => null, 23 => null, 24 => null], $seen);
    assert_eq([true, true, false], [$v['players'][0]['team'], $v['players'][1]['team'], $v['players'][2]['team']]);
    assert_eq([['id' => 7, 'target' => null]], $v['team']);
    assert_eq(44000, $v['due'] - $v['now']);
    assert_eq(45000, $v['span']);
    $civ = cm_mafia_view($g, 23, MFT_T0);
    assert_eq([23 => 'civ'], array_filter(array_column($civ['players'], 'role', 'id')));
    assert_eq([], $civ['acts']);
    $don = cm_mafia_view($g, 7, MFT_T0);
    assert_eq(['kill', 'check'], array_column($don['acts'], 'do'));
    assert_eq([21, 22, 23, 24], $don['acts'][0]['options'], 'своих не убить');
    assert_eq([21, 22, 23, 24], $don['acts'][1]['options']);
    $out = cm_mafia_view($g, 99, MFT_T0);
    assert_eq(null, $out['me']);
    assert_eq([], array_filter(array_column($out['players'], 'role')));
    assert_eq('{}', json_encode($out['votes']));
});

test('ночь: ничья мафии — выбор Дона, проверки Комиссара и Дона, утро', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = mft_game($pdo, $log, MFT_SIX);
    mft_ok($pdo, $id, 7, ['act' => 'do', 'do' => 'kill', 'target' => 23]);
    mft_ok($pdo, $id, 20, ['act' => 'do', 'do' => 'kill', 'target' => 24]);
    assert_eq('target', mft_do($pdo, $id, 20, ['act' => 'do', 'do' => 'kill', 'target' => 7])[0], 'своего нельзя');
    assert_eq('phase', mft_do($pdo, $id, 20, ['act' => 'do', 'do' => 'heal', 'target' => 23])[0], 'не своё действие');
    assert_eq('phase', mft_do($pdo, $id, 23, ['act' => 'do', 'do' => 'kill', 'target' => 20])[0], 'мирный ночью спит');
    mft_ok($pdo, $id, 21, ['act' => 'do', 'do' => 'heal', 'target' => 24]);
    mft_ok($pdo, $id, 22, ['act' => 'do', 'do' => 'check', 'target' => 20]);
    $v = cm_mafia_view(cm_mafia_get($pdo, $id), 20, MFT_T0);
    assert_eq([['id' => 7, 'target' => 23]], $v['team']);
    assert_eq(24, $v['acts'][0]['target']);
    [$g, $ev] = mft_ok($pdo, $id, 7, ['act' => 'do', 'do' => 'check', 'target' => 22], MFT_T0 + 9000);
    assert_eq(['dead', 'day'], mft_types($ev), 'все выбрали — утро сразу');
    assert_eq(['r' => 1, 'id' => 23, 'role' => 'civ'], array_diff_key($ev[0], ['t' => 0]));
    assert_eq(['day', MFT_T0 + 9000 + 120000], [$g['phase'], $g['due_at']]);
    assert_eq([7, 20, 21, 22, 24], mft_alive($g));
    assert_eq([['id' => 20, 'res' => 'mafia', 'round' => 1]], cm_mafia_view($g, 22, MFT_T0)['seen']);
    assert_eq([['id' => 22, 'res' => 'cop', 'round' => 1]], cm_mafia_view($g, 7, MFT_T0)['seen']);
    assert_eq([], cm_mafia_view($g, 21, MFT_T0)['seen']);
    assert_eq('civ', cm_mafia_view($g, 24, MFT_T0)['players'][4]['role'], 'роль погибшего открыта');
    assert_eq('night', cm_mafia_view($g, 24, MFT_T0)['players'][4]['out']);
});

test('ночь: Доктор спасает, лечить одного и того же подряд нельзя, себя — один раз', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = mft_game($pdo, $log, MFT_SIX);
    foreach ([[7, 'kill', 24], [7, 'check', 0], [20, 'kill', 24], [21, 'heal', 24]] as [$u, $do, $t]) {
        mft_ok($pdo, $id, $u, ['act' => 'do', 'do' => $do, 'target' => $t]);
    }
    [, $ev] = mft_ok($pdo, $id, 22, ['act' => 'do', 'do' => 'check', 'target' => 0]);
    assert_eq(['calm', 'day'], mft_types($ev));
    mft_ok($pdo, $id, 7, ['act' => 'next']);
    foreach ([7, 20, 21, 22, 23] as $u) { mft_ok($pdo, $id, $u, ['act' => 'vote', 'target' => 0]); }
    [$g, $ev] = mft_ok($pdo, $id, 24, ['act' => 'vote', 'target' => 0]);
    assert_eq(['novote', 'night'], mft_types($ev));
    assert_eq(2, $g['round']);
    $v = cm_mafia_view($g, 21, MFT_T0);
    assert_eq([7, 20, 21, 22, 23], $v['acts'][0]['options'], 'вчерашнего не лечить');
    assert_eq('target', mft_do($pdo, $id, 21, ['act' => 'do', 'do' => 'heal', 'target' => 24])[0]);
    foreach ([[7, 'kill', 21], [7, 'check', 0], [20, 'kill', 21], [21, 'heal', 21], [22, 'check', 0]] as [$u, $do, $t]) {
        [$g, $ev] = mft_ok($pdo, $id, $u, ['act' => 'do', 'do' => $do, 'target' => $t]);
    }
    assert_eq(['calm', 'day'], mft_types($ev), 'вылечил себя');
    assert_eq(true, $g['players'][2]['self']);
    mft_ok($pdo, $id, 7, ['act' => 'next']);
    foreach ([7, 20, 21, 22, 23, 24] as $u) { [$g] = mft_ok($pdo, $id, $u, ['act' => 'vote', 'target' => 0]); }
    assert_eq([7, 20, 22, 23, 24], cm_mafia_view($g, 21, MFT_T0)['acts'][0]['options'], 'себя второй раз нельзя');
});

test('ночь: Любовница отвлекает, Маньяк убивает, Комиссар видит Маньяка мирным', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = mft_game($pdo, $log, MFT_EIGHT);
    foreach ([[24, 'visit', 20], [20, 'kill', 26], [7, 'kill', 25], [7, 'check', 21], [23, 'kill', 26],
              [21, 'heal', 22]] as [$u, $do, $t]) {
        mft_ok($pdo, $id, $u, ['act' => 'do', 'do' => $do, 'target' => $t]);
    }
    assert_eq('target', mft_do($pdo, $id, 24, ['act' => 'do', 'do' => 'visit', 'target' => 24])[0], 'к себе нельзя');
    [$g, $ev] = mft_ok($pdo, $id, 22, ['act' => 'do', 'do' => 'check', 'target' => 23]);
    assert_eq(['dead', 'dead', 'day'], mft_types($ev));
    assert_eq([25, 26], [$ev[0]['id'], $ev[1]['id']], 'голос отвлечённой мафии не считается: жертва — выбор Дона');
    assert_eq([['id' => 23, 'res' => 'town', 'round' => 1]], cm_mafia_view($g, 22, MFT_T0)['seen']);
    assert_eq([['id' => 21, 'res' => 'not_cop', 'round' => 1]], cm_mafia_view($g, 7, MFT_T0)['seen']);
    mft_ok($pdo, $id, 7, ['act' => 'next']);
    $g = cm_mafia_get($pdo, $id);
    assert_eq([false, []], [cm_mafia_view($g, 20, MFT_T0)['me']['canVote'], cm_mafia_view($g, 20, MFT_T0)['acts']]);
    assert_eq('phase', mft_do($pdo, $id, 20, ['act' => 'vote', 'target' => 7])[0]);
    assert_eq(true, cm_mafia_view($g, 21, MFT_T0)['me']['canVote']);
    foreach ([7, 21, 22, 23] as $u) { mft_ok($pdo, $id, $u, ['act' => 'vote', 'target' => 0]); }
    [$g, $ev] = mft_ok($pdo, $id, 24, ['act' => 'vote', 'target' => 0]);
    assert_eq(['novote', 'night'], mft_types($ev), 'голосование кончилось без отвлечённого');
    $v = cm_mafia_view($g, 24, MFT_T0);
    assert_true(!in_array(20, $v['acts'][0]['options'], true), 'Любовница не к тому же две ночи подряд');
});

test('ничья мафии без выбора Дона — никого', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $roles = [7 => 'don', 20 => 'mafia', 21 => 'mafia', 22 => 'doctor', 23 => 'cop', 24 => 'maniac', 25 => 'lover',
              26 => 'civ', 27 => 'civ', 28 => 'civ'];
    $id = mft_game($pdo, $log, $roles);
    foreach ([[7, 'kill', 0], [7, 'check', 0], [20, 'kill', 26], [21, 'kill', 27], [22, 'heal', 0], [23, 'check', 0],
              [24, 'kill', 0]] as [$u, $do, $t]) {
        mft_ok($pdo, $id, $u, ['act' => 'do', 'do' => $do, 'target' => $t]);
    }
    [, $ev] = mft_ok($pdo, $id, 25, ['act' => 'do', 'do' => 'visit', 'target' => 0]);
    assert_eq(['calm', 'day'], mft_types($ev));
});

test('голосование: открытые голоса, ничья — никого, большинство — изгнан, роль открыта', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = mft_game($pdo, $log, MFT_SIX);
    assert_eq('phase', mft_do($pdo, $id, 7, ['act' => 'next'])[0], 'ночью «Дальше» нет');
    [, , $ev] = mft_poll($pdo, $id, MFT_T0 + 45000);
    assert_eq(['calm', 'day'], mft_types($ev), 'ночь по сроку');
    assert_eq('host', mft_do($pdo, $id, 20, ['act' => 'next'], MFT_T0 + 46000)[0]);
    assert_eq('phase', mft_do($pdo, $id, 20, ['act' => 'vote', 'target' => 7], MFT_T0 + 46000)[0]);
    [$g, $ev] = mft_ok($pdo, $id, 7, ['act' => 'next'], MFT_T0 + 50000);
    assert_eq(['vote'], mft_types($ev));
    assert_eq(['vote', MFT_T0 + 95000], [$g['phase'], $g['due_at']]);
    assert_eq('target', mft_do($pdo, $id, 21, ['act' => 'vote', 'target' => 21], MFT_T0 + 51000)[0], 'за себя нельзя');
    assert_eq('target', mft_do($pdo, $id, 21, ['act' => 'vote', 'target' => '20'], MFT_T0 + 51000)[0]);
    foreach ([[21, 20], [22, 20], [23, 7], [24, 7], [7, 0]] as [$u, $t]) { [$g] = mft_ok($pdo, $id, $u, ['act' => 'vote', 'target' => $t], MFT_T0 + 52000); }
    assert_eq(['21' => 20, '22' => 20, '23' => 7, '24' => 7, '7' => 0], cm_mafia_view($g, 99, MFT_T0)['votes']);
    [$g, $ev] = mft_ok($pdo, $id, 20, ['act' => 'vote', 'target' => 21], MFT_T0 + 53000);
    assert_eq(['novote', 'night'], mft_types($ev), 'ничья 2 : 2');
    assert_eq([2, 'night'], [$g['round'], $g['phase']]);
    [, , $ev] = mft_poll($pdo, $id, MFT_T0 + 53000 + 45000);
    assert_eq(['calm', 'day'], mft_types($ev));
    mft_ok($pdo, $id, 7, ['act' => 'next'], MFT_T0 + 100000);
    foreach ([[21, 20], [22, 20], [23, 20], [7, 22]] as [$u, $t]) { mft_ok($pdo, $id, $u, ['act' => 'vote', 'target' => $t], MFT_T0 + 101000); }
    [, $g, $ev] = mft_poll($pdo, $id, MFT_T0 + 100000 + 45000);
    assert_eq(['voted', 'night'], mft_types($ev), 'по сроку, не все голосовали');
    assert_eq(['id' => 20, 'role' => 'mafia'], ['id' => $ev[0]['id'], 'role' => $ev[0]['role']]);
    assert_eq('vote', cm_mafia_view($g, 23, MFT_T0)['players'][1]['out']);
});

test('конец: мирные победили, счёт, итог и роли в группе', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = mft_game($pdo, $log, [7 => 'mafia', 20 => 'doctor', 21 => 'civ', 22 => 'civ']);
    mft_ok($pdo, $id, 7, ['act' => 'do', 'do' => 'kill', 'target' => 21]);
    [$g, $ev] = mft_ok($pdo, $id, 20, ['act' => 'do', 'do' => 'heal', 'target' => 20]);
    $send = cm_rec($log);
    $calls = count($log);
    cm_mafia_announce($pdo, cm_cfg(), $send, $g, $ev, CM_NOW);
    [, $ev] = mft_ok($pdo, $id, 7, ['act' => 'next']);
    cm_mafia_announce($pdo, cm_cfg(), $send, cm_mafia_get($pdo, $id), $ev, CM_NOW);
    assert_eq($calls, count($log), 'утро и голосование в группу не пишутся');
    mft_ok($pdo, $id, 20, ['act' => 'vote', 'target' => 7]);
    mft_ok($pdo, $id, 22, ['act' => 'vote', 'target' => 7]);
    [$g, $ev] = mft_ok($pdo, $id, 7, ['act' => 'vote', 'target' => 20]);
    assert_eq(['voted', 'end'], mft_types($ev));
    assert_eq(['done', 'town', null], [$g['phase'], $g['winner'], cm_mafia_view($g, 7, MFT_T0)['due']]);
    assert_eq(['mafia', 'doctor', 'civ', 'civ'], array_column(cm_mafia_view($g, 21, MFT_T0)['players'], 'role'), 'в конце роли открыты всем');
    assert_eq('town', cm_mafia_view($g, 21, MFT_T0)['winner']);
    assert_eq(['wins' => 0, 'losses' => 1, 'draws' => 0], cm_game_stat($pdo, CM_CHAT, 7, 'mafia'));
    assert_eq(['wins' => 1, 'losses' => 0, 'draws' => 0], cm_game_stat($pdo, CM_CHAT, 21, 'mafia'), 'погибший мирный тоже победил');
    $edits = count(cm_calls($log, 'editMessageText'));
    $sent = count(cm_calls($log, 'sendMessage'));
    cm_mafia_announce($pdo, cm_cfg(), $send, $g, $ev, CM_NOW);
    assert_eq($sent + 1, count(cm_calls($log, 'sendMessage')), 'в группу — одно сообщение с итогом');
    $t = cm_last_text($log);
    assert_true(strpos($t, cm_t('mafia_win_town')) === 0, $t);
    assert_true(strpos($t, 'Город изгоняет') === false, $t);
    assert_true(strpos($t, 'U21 — Мирный житель 💀') !== false, $t);
    $e = cm_calls($log, 'editMessageText');
    assert_eq($edits + 1, count($e));
    $last = $e[count($e) - 1][1];
    assert_eq($g['msg_id'], $last['message_id']);
    assert_eq('https://t.me/MaknemyBot?startapp=mf1', $last['reply_markup']['inline_keyboard'][0][0]['url']);
    assert_eq(cm_t('mafia_btn_view'), $last['reply_markup']['inline_keyboard'][0][0]['text']);
    assert_eq('over', mft_do($pdo, $id, 20, ['act' => 'vote', 'target' => 7])[0]);
});

test('создатель выбыл — «Дальше» у первого живого', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = mft_game($pdo, $log, MFT_SIX);
    mft_ok($pdo, $id, 7, ['act' => 'leave']);
    [, $g] = mft_poll($pdo, $id, MFT_T0 + 45000);
    assert_eq(['day', 20], [$g['phase'], cm_mafia_view($g, 21, MFT_T0)['lead']]);
    assert_eq('host', mft_do($pdo, $id, 7, ['act' => 'next'], MFT_T0 + 46000)[0]);
    assert_eq('host', mft_do($pdo, $id, 21, ['act' => 'next'], MFT_T0 + 46000)[0]);
    [$g] = mft_ok($pdo, $id, 20, ['act' => 'next'], MFT_T0 + 46000);
    assert_eq('vote', $g['phase']);
});

test('выход из игры: роль открыта, может закончить игру', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = mft_game($pdo, $log, [7 => 'civ', 20 => 'mafia', 21 => 'doctor', 22 => 'civ']);
    [$g, $ev] = mft_ok($pdo, $id, 7, ['act' => 'leave']);
    assert_eq(['left'], mft_types($ev));
    assert_eq('night', $g['phase']);
    [$g, $ev] = mft_ok($pdo, $id, 20, ['act' => 'leave']);
    assert_eq(['left', 'end'], mft_types($ev));
    assert_eq('town', $g['winner']);
    assert_eq(['wins' => 0, 'losses' => 1, 'draws' => 0], cm_game_stat($pdo, CM_CHAT, 20, 'mafia'));
});

test('сроки: лобби закрывается, cron двигает фазы, без ходов игра останавливается', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = mft_room($pdo, $log);
    assert_eq(0, cm_mafia_tick($pdo, cm_cfg(), cm_rec($log), CM_NOW + 899));
    assert_eq(1, cm_mafia_tick($pdo, cm_cfg(), cm_rec($log), CM_NOW + 900));
    $g = cm_mafia_get($pdo, $id);
    assert_eq(['done', 'none'], [$g['phase'], $g['winner']]);
    $e = cm_calls($log, 'editMessageText');
    assert_eq(cm_t('mafia_closed'), $e[count($e) - 1][1]['text']);
    $id2 = mft_room($pdo, $log);
    assert_eq(2, $id2, 'после закрытия — новая комната');

    $pdo = cm_test_pdo();
    $log = [];
    $id = mft_game($pdo, $log, MFT_SIX);
    $send = cm_rec($log);
    $t = CM_NOW + 45;
    assert_eq(1, cm_mafia_tick($pdo, cm_cfg(), $send, $t));
    assert_eq(['day', 1], [cm_mafia_get($pdo, $id)['phase'], cm_mafia_get($pdo, $id)['idle']]);
    assert_eq(1, cm_mafia_tick($pdo, cm_cfg(), $send, $t += 120));
    assert_eq('vote', cm_mafia_get($pdo, $id)['phase']);
    assert_eq(1, cm_mafia_tick($pdo, cm_cfg(), $send, $t += 45));
    assert_eq(['night', 2, 2], [cm_mafia_get($pdo, $id)['phase'], cm_mafia_get($pdo, $id)['round'], cm_mafia_get($pdo, $id)['idle']]);
    assert_eq(1, cm_mafia_tick($pdo, cm_cfg(), $send, $t += 45));
    $g = cm_mafia_get($pdo, $id);
    assert_eq(['done', 'none'], [$g['phase'], $g['winner']]);
    assert_eq(['t' => 'end', 'win' => 'none', 'why' => 'idle'], $g['log'][count($g['log']) - 1]);
    $e = cm_calls($log, 'editMessageText');
    assert_eq(cm_t('mafia_idle'), $e[count($e) - 1][1]['text']);
    assert_eq([], array_filter(cm_texts($log), function ($t) { return strpos($t, 'Мафия · комната') === false; }), 'ход партии в группу не пишется');
    assert_eq(['wins' => 0, 'losses' => 0, 'draws' => 0], cm_game_stat($pdo, CM_CHAT, 7, 'mafia'), 'без победителя счёта нет');
});

test('старт: сообщение комнаты правится, ночь без отдельного сообщения', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = mft_room($pdo, $log);
    foreach ([20, 21, 22] as $u) { mft_ok($pdo, $id, $u, ['act' => 'join']); }
    [, $g, $ev] = mft_do($pdo, $id, 7, ['act' => 'start'], MFT_T0, cm_seq([0]));
    $sent = count(cm_calls($log, 'sendMessage'));
    cm_mafia_announce($pdo, cm_cfg(), cm_rec($log), $g, $ev, CM_NOW);
    assert_eq($sent, count(cm_calls($log, 'sendMessage')));
    $e = cm_calls($log, 'editMessageText');
    $last = $e[count($e) - 1][1];
    assert_true(strpos($last['text'], 'Игроки (4): U7, U20, U21, U22') !== false, $last['text']);
    assert_eq(cm_t('mafia_btn_open'), $last['reply_markup']['inline_keyboard'][0][0]['text']);
});

test('гонка: запись по rev — второй запрос перечитывает и не теряет голос', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = mft_game($pdo, $log, MFT_SIX);
    $old = cm_mafia_get($pdo, $id);
    mft_ok($pdo, $id, 7, ['act' => 'do', 'do' => 'kill', 'target' => 23]);
    assert_eq(false, cm_mafia_save($pdo, $old, $old), 'старый rev не пишется');
    [$g] = mft_ok($pdo, $id, 20, ['act' => 'do', 'do' => 'kill', 'target' => 23]);
    assert_eq([7 => ['kill' => 23], 20 => ['kill' => 23]], $g['acts']);
});

// --------------------------------------------------------------------------
//  Чат комнаты
// --------------------------------------------------------------------------

function mft_say(PDO $pdo, int $id, int $uid, string $text, string $chan = 'all', int $ms = MFT_T0): array {
    return cm_mafia_say($pdo, cm_mafia_get($pdo, $id), mft_user($uid), $chan, $text, $ms);
}

// Переписка людей; $sys — вместе со строками хода партии (from 0).
function mft_chat(PDO $pdo, int $id, int $uid, int $after = 0, bool $sys = false): array {
    $rows = cm_mafia_chat($pdo, cm_mafia_get($pdo, $id), $uid, $after);
    return $sys ? $rows : array_values(array_filter($rows, function ($m) { return $m['from'] !== 0; }));
}

function mft_sys(PDO $pdo, int $id, int $uid = 99): array {
    $out = [];
    foreach (mft_chat($pdo, $id, $uid, 0, true) as $m) {
        if ($m['from'] === 0) { $out[] = json_decode($m['text'], true); }
    }
    return $out;
}

function mft_chat_rows(PDO $pdo, bool $people = false): int {
    return (int)$pdo->query('SELECT COUNT(*) FROM cm_mafia_chat' . ($people ? ' WHERE user_id <> 0' : ''))->fetchColumn();
}

test('чат: в лобби пишут вошедшие, текст чистится, чужие ссылки режутся', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = mft_room($pdo, $log);
    mft_ok($pdo, $id, 20, ['act' => 'join']);
    [$e, $m] = mft_say($pdo, $id, 20, "  привет\nвсем  ");
    assert_eq('', $e);
    assert_eq(['from' => 20, 'name' => 'U20', 'chan' => 'all', 'text' => 'привет всем', 'at' => MFT_T0], array_diff_key($m, ['id' => 0]));
    assert_eq('player', mft_say($pdo, $id, 99, 'я зритель')[0], 'зритель не пишет');
    assert_eq('chan', mft_say($pdo, $id, 20, 'тсс', 'mafia')[0], 'чата мафии в лобби нет');
    assert_eq('chan', mft_say($pdo, $id, 20, 'x', 'gods')[0]);
    assert_eq('empty', mft_say($pdo, $id, 20, " \n\t ")[0]);
    assert_eq('empty', mft_say($pdo, $id, 20, "\xff\xfe")[0], 'битый UTF-8');
    [, $long] = mft_say($pdo, $id, 7, str_repeat('я', 400));
    assert_eq(CM_MAFIA_SAY_MAX, mb_strlen($long['text']));
    [, $link] = mft_say($pdo, $id, 7, 'заходи на evil.ru и maknemy.com');
    assert_true(strpos($link['text'], 'evil.ru') === false && strpos($link['text'], CHAT_LINK_CUT) !== false, $link['text']);
    assert_true(strpos($link['text'], 'maknemy.com') !== false, $link['text']);
    assert_eq([20, 7, 7], array_column(mft_chat($pdo, $id, 99), 'from'), 'зритель читает общий чат');
    assert_eq([$long['id'], $link['id']], array_column(mft_chat($pdo, $id, 99, $m['id']), 'id'), 'только новее');
    $v = cm_mafia_view(cm_mafia_get($pdo, $id), 20, MFT_T0);
    assert_eq([['all'], ['all']], [$v['talk'], $v['hear']]);
    assert_eq([[], ['all']], [cm_mafia_view(cm_mafia_get($pdo, $id), 99, MFT_T0)['talk'], cm_mafia_view(cm_mafia_get($pdo, $id), 99, MFT_T0)['hear']]);
});

test('чат: ночью общий молчит, у мафии свой, его не видят другие; мёртвые молчат', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = mft_game($pdo, $log, MFT_SIX);
    assert_eq('phase', mft_say($pdo, $id, 23, 'кто мафия?')[0], 'ночью город спит');
    assert_eq('chan', mft_say($pdo, $id, 23, 'я тоже', 'mafia')[0]);
    [$e, $secret] = mft_say($pdo, $id, 20, 'берём 23', 'mafia');
    assert_eq('', $e);
    assert_eq('mafia', $secret['chan']);
    assert_eq([$secret['id']], array_column(mft_chat($pdo, $id, 7), 'id'), 'Дон видит');
    assert_eq([], mft_chat($pdo, $id, 21), 'Доктор не видит');
    assert_eq([], mft_chat($pdo, $id, 99), 'зритель не видит');
    $v = cm_mafia_view(cm_mafia_get($pdo, $id), 20, MFT_T0);
    assert_eq([['mafia'], ['all', 'mafia']], [$v['talk'], $v['hear']]);
    $v = cm_mafia_view(cm_mafia_get($pdo, $id), 21, MFT_T0);
    assert_eq([[], ['all']], [$v['talk'], $v['hear']]);
    mft_ok($pdo, $id, 7, ['act' => 'do', 'do' => 'kill', 'target' => 23]);
    mft_ok($pdo, $id, 20, ['act' => 'do', 'do' => 'kill', 'target' => 23]);
    mft_ok($pdo, $id, 21, ['act' => 'do', 'do' => 'heal', 'target' => 24]);
    mft_ok($pdo, $id, 22, ['act' => 'do', 'do' => 'check', 'target' => 20]);
    [$g] = mft_ok($pdo, $id, 7, ['act' => 'do', 'do' => 'check', 'target' => 22]);
    assert_eq('day', $g['phase']);
    assert_eq('dead', mft_say($pdo, $id, 23, 'меня убили!')[0], 'мёртвые молчат');
    assert_eq('phase', mft_say($pdo, $id, 20, 'днём тайно нельзя', 'mafia')[0]);
    [$e, $day] = mft_say($pdo, $id, 22, '20 — мафия');
    assert_eq('', $e);
    assert_eq([$day['id']], array_column(mft_chat($pdo, $id, 23), 'id'), 'мёртвый читает общий');
    assert_eq([$secret['id'], $day['id']], array_column(mft_chat($pdo, $id, 20), 'id'), 'мафия — оба чата');
    assert_eq([[], ['all']], [cm_mafia_view($g, 23, MFT_T0)['talk'], cm_mafia_view($g, 23, MFT_T0)['hear']]);
    mft_ok($pdo, $id, 7, ['act' => 'next']);
    assert_eq('', mft_say($pdo, $id, 24, 'голосую за 20')[0], 'в голосование пишут');
});

test('чат: ход партии — строками в общем чате комнаты, их видят все', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = mft_game($pdo, $log, [7 => 'mafia', 20 => 'doctor', 21 => 'civ', 22 => 'civ', 23 => 'civ']);
    assert_eq([['t' => 'start'], ['t' => 'night', 'r' => 1]], mft_sys($pdo, $id));
    assert_eq('', mft_say($pdo, $id, 7, 'берём 21', 'mafia')[0]);
    mft_ok($pdo, $id, 7, ['act' => 'do', 'do' => 'kill', 'target' => 21]);
    mft_ok($pdo, $id, 20, ['act' => 'do', 'do' => 'heal', 'target' => 20], MFT_T0 + 5000);
    $rows = mft_chat($pdo, $id, 99, 0, true);
    $last = $rows[count($rows) - 1];
    assert_eq(['from' => 0, 'name' => '', 'chan' => 'all', 'at' => MFT_T0 + 5000],
        ['from' => $last['from'], 'name' => $last['name'], 'chan' => $last['chan'], 'at' => $last['at']]);
    assert_eq([['t' => 'dead', 'r' => 1, 'id' => 21, 'role' => 'civ'], ['t' => 'day', 'r' => 1]], array_slice(mft_sys($pdo, $id), 2));
    mft_ok($pdo, $id, 7, ['act' => 'next']);
    mft_ok($pdo, $id, 22, ['act' => 'leave']);
    mft_ok($pdo, $id, 20, ['act' => 'vote', 'target' => 7]);
    mft_ok($pdo, $id, 23, ['act' => 'vote', 'target' => 20]);
    [$g] = mft_ok($pdo, $id, 7, ['act' => 'vote', 'target' => 23]);
    assert_eq(['night', 2], [$g['phase'], $g['round']]);
    $sys = mft_sys($pdo, $id);
    assert_eq([['t' => 'vote', 'r' => 1], ['t' => 'left', 'r' => 1, 'id' => 22, 'role' => 'civ'], ['t' => 'novote', 'r' => 1], ['t' => 'night', 'r' => 2]],
        array_slice($sys, 4));
    assert_eq($sys, mft_sys($pdo, $id, 21), 'выбывший видит');
    assert_eq($sys, mft_sys($pdo, $id, 7), 'мафия видит в общем чате');
    foreach (mft_chat($pdo, $id, 7, 0, true) as $m) {
        if ($m['from'] === 0) { assert_eq('all', $m['chan']); }
    }
    assert_eq(['берём 21'], array_column(mft_chat($pdo, $id, 7), 'text'), 'тайный чат на месте');
    assert_eq(1, count(cm_calls($log, 'sendMessage')), 'в группе только сообщение комнаты');
});

test('чат: в конце партии переписка стирается, писать больше нельзя', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = mft_game($pdo, $log, [7 => 'mafia', 20 => 'doctor', 21 => 'civ', 22 => 'civ']);
    assert_eq('', mft_say($pdo, $id, 7, 'кого?', 'mafia')[0]);
    mft_ok($pdo, $id, 7, ['act' => 'do', 'do' => 'kill', 'target' => 21]);
    mft_ok($pdo, $id, 20, ['act' => 'do', 'do' => 'heal', 'target' => 20]);
    assert_eq('', mft_say($pdo, $id, 22, 'это 7')[0]);
    mft_ok($pdo, $id, 7, ['act' => 'next']);
    mft_ok($pdo, $id, 20, ['act' => 'vote', 'target' => 7]);
    mft_ok($pdo, $id, 22, ['act' => 'vote', 'target' => 7]);
    assert_eq(2, mft_chat_rows($pdo, true));
    assert_true(mft_chat_rows($pdo) > 2, 'и строки хода партии');
    [$g] = mft_ok($pdo, $id, 7, ['act' => 'vote', 'target' => 20]);
    assert_eq('done', $g['phase']);
    assert_eq(0, mft_chat_rows($pdo), 'история удалена');
    assert_eq('over', mft_say($pdo, $id, 22, 'гг')[0]);
    assert_eq([], mft_chat($pdo, $id, 22));
    $v = cm_mafia_view($g, 22, MFT_T0);
    assert_eq([[], []], [$v['talk'], $v['hear']]);
});

test('чат: закрытое лобби и забытые строки стирает cron', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = mft_room($pdo, $log);
    assert_eq('', mft_say($pdo, $id, 7, 'ждём')[0]);
    assert_eq(1, cm_mafia_tick($pdo, cm_cfg(), cm_rec($log), CM_NOW + 900));
    assert_eq(0, mft_chat_rows($pdo), 'лобби истекло — чат стёрт');
    $pdo->prepare("INSERT INTO cm_mafia_chat (game_id, chan, user_id, name, body, at_ms) VALUES (:g, 'all', 7, 'U7', 'опоздал', 1)")
        ->execute([':g' => $id]);
    cm_mafia_tick($pdo, cm_cfg(), cm_rec($log), CM_NOW + 960);
    assert_eq(0, mft_chat_rows($pdo), 'строка после конца — тоже');
});

run_tests();
