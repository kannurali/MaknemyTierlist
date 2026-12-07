<?php
define('TESTING', 1);
require __DIR__ . '/lib.php';
require __DIR__ . '/../public_html/api/_bootstrap.php';
require __DIR__ . '/../public_html/api/lib/cm/cm.php';
require __DIR__ . '/../public_html/api/cm_sea.php';
require __DIR__ . '/cm_helpers.php';

// Морской бой чат-менеджера: api/lib/cm/sea.php. Комнату открывает команда
// в группе (cm_do), действия идут как из мини-приложения (cm_sea_do со
// временем в миллисекундах). Флоты тесты ставят сами, жребий и выстрелы бота
// — через cm_seq.

const SBT_T0 = CM_NOW * 1000;

// Флот без касаний; клетки: 0-3, 20-22, 25-27, 40-41, 44-45, 48-49, 60, 62, 64, 66.
const SBT_FLEET = [[0, 0, 4, 'h'], [2, 0, 3, 'h'], [2, 5, 3, 'h'], [4, 0, 2, 'h'], [4, 4, 2, 'h'], [4, 8, 2, 'h'],
                   [6, 0, 1, 'h'], [6, 2, 1, 'h'], [6, 4, 1, 'h'], [6, 6, 1, 'h']];
const SBT_CELLS = [0, 1, 2, 3, 20, 21, 22, 25, 26, 27, 40, 41, 44, 45, 48, 49, 60, 62, 64, 66];

function sbt_user(int $id): array {
    return ['id' => $id, 'first_name' => 'U' . $id, 'username' => 'user' . $id];
}

function sbt_fleet(array $ships = SBT_FLEET): array {
    return array_map(function ($s) { return ['r' => $s[0], 'c' => $s[1], 'len' => $s[2], 'dir' => $s[3]]; }, $ships);
}

function sbt_room(PDO $pdo, array &$log, int $host = 7, string $text = 'морской бой', array $extra = []): int {
    cm_do(cm_ctx_for($pdo, $log, $host, '', $extra), $text);
    return (int)$pdo->query('SELECT MAX(id) FROM cm_sea')->fetchColumn();
}

function sbt_do(PDO $pdo, int $id, int $uid, array $body, int $ms = SBT_T0, ?callable $rand = null): array {
    return cm_sea_do($pdo, $id, sbt_user($uid), $body, $ms, $rand);
}

function sbt_ok(PDO $pdo, int $id, int $uid, array $body, int $ms = SBT_T0, ?callable $rand = null): array {
    [$e, $g, $ev] = sbt_do($pdo, $id, $uid, $body, $ms, $rand);
    assert_eq('', $e, json_encode($body) . ' от ' . $uid);
    return [$g, $ev];
}

function sbt_poll(PDO $pdo, int $id, int $ms, ?callable $rand = null): array {
    return cm_sea_do($pdo, $id, null, null, $ms, $rand);
}

// Комната 7 против 20, оба поставили SBT_FLEET, первым стреляет место $first.
function sbt_battle(PDO $pdo, array &$log, int $first = 0): int {
    $id = sbt_room($pdo, $log);
    sbt_ok($pdo, $id, 20, ['act' => 'join']);
    sbt_ok($pdo, $id, 7, ['act' => 'place', 'fleet' => sbt_fleet()]);
    sbt_ok($pdo, $id, 20, ['act' => 'place', 'fleet' => sbt_fleet()], SBT_T0, cm_seq([$first]));
    return $id;
}

function sbt_types(array $events): array {
    return array_column($events, 't');
}

function sbt_say(PDO $pdo, int $id, int $uid, string $text, int $ms = SBT_T0): array {
    return cm_sea_say($pdo, cm_sea_get($pdo, $id), sbt_user($uid), $text, $ms);
}

function sbt_chat_rows(PDO $pdo): int {
    return (int)$pdo->query('SELECT COUNT(*) FROM cm_sea_chat')->fetchColumn();
}

test('флот: классика проходит, касание, наложение, выход за поле и чужой состав — нет', function () {
    assert_true(sb_fleet_ok(SBT_FLEET));
    $bad = function (int $k, array $s): array { $f = SBT_FLEET; $f[$k] = $s; return $f; };
    assert_eq(false, sb_fleet_ok($bad(6, [5, 2, 1, 'h'])), 'касание углом с кораблём 4,0–4,1');
    assert_eq(false, sb_fleet_ok($bad(6, [1, 4, 1, 'h'])), 'касание бортом с 0,0–0,3');
    assert_eq(false, sb_fleet_ok($bad(6, [0, 0, 1, 'h'])), 'наложение');
    assert_eq(false, sb_fleet_ok($bad(0, [8, 7, 4, 'h'])), 'за край вправо');
    assert_eq(false, sb_fleet_ok($bad(0, [7, 9, 4, 'v'])), 'за край вниз');
    assert_eq(false, sb_fleet_ok($bad(9, [9, 9, 2, 'h'])), 'длины не те');
    assert_eq(false, sb_fleet_ok(array_slice(SBT_FLEET, 0, 9)));
    assert_eq(false, sb_fleet_ok($bad(9, [8, 9, 1, 'x'])));
    assert_true(sb_fleet_ok($bad(0, [6, 9, 4, 'v'])), 'вертикальный у края');
    assert_eq(SBT_FLEET, sb_fleet_in(sbt_fleet()));
    assert_eq(null, sb_fleet_in(['r' => 1]));
    assert_eq(null, sb_fleet_in(array_slice(sbt_fleet(), 0, 9)));
    $f = sbt_fleet();
    $f[0]['r'] = '0';
    assert_eq(null, sb_fleet_in($f), 'строка вместо числа');
    $f = sbt_fleet();
    $f[0]['dir'] = 'd';
    assert_eq(null, sb_fleet_in($f));
});

test('случайный флот всегда по правилам', function () {
    assert_true(sb_fleet_ok(sb_random_fleet(function (int $a, int $b): int { return $a; })));
    assert_true(sb_fleet_ok(sb_random_fleet(function (int $a, int $b): int { return $b; })));
    mt_srand(42);
    for ($i = 0; $i < 300; $i++) {
        $f = sb_random_fleet(function (int $a, int $b): int { return mt_rand($a, $b); });
        if (!sb_fleet_ok($f)) { throw new RuntimeException('неверный флот: ' . json_encode($f)); }
    }
    assert_true(true);
});

test('соседи клетки: углы, края, середина', function () {
    assert_eq([1, 10, 11], sb_around(0));
    assert_eq([88, 89, 98], sb_around(99));
    assert_eq([0, 1, 2, 10, 12, 20, 21, 22], sb_around(11));
});

test('команда: комната с кнопкой, повтор у создателя — та же, у другого — своя', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = sbt_room($pdo, $log);
    assert_eq(1, $id);
    $m = cm_calls($log, 'sendMessage')[0][1];
    assert_true(strpos($m['text'], 'Морской бой · комната') !== false, $m['text']);
    assert_eq('https://t.me/MaknemyBot?startapp=sb1', $m['reply_markup']['inline_keyboard'][0][0]['url']);
    $g = cm_sea_get($pdo, 1);
    assert_eq(['lobby', 7, 0, [7], 'U7', 'user7'], [$g['phase'], $g['host_id'], $g['invite_id'], array_column($g['players'], 'id'),
        $g['players'][0]['name'], $g['players'][0]['u']]);
    assert_true($g['msg_id'] > 0);
    assert_eq(SBT_T0 + 900000, $g['due_at']);
    cm_do(cm_ctx_for($pdo, $log, 7), 'морской бой');
    assert_eq(1, (int)$pdo->query('SELECT COUNT(*) FROM cm_sea')->fetchColumn());
    assert_eq(cm_t('sea_busy'), cm_last_text($log));
    assert_eq(2, sbt_room($pdo, $log, 20), 'другой капитан — своя комната');
    assert_eq('sea', cm_parse('/seabattle', CM_BOT)['handler']);
    assert_eq('sea_top', cm_parse('топ морской бой', CM_BOT)['handler']);
    assert_eq('sea_top', cm_parse('морской бой топ', CM_BOT)['handler']);
    $ctx = cm_ctx_for($pdo, $log, 7);
    assert_true(cm_bare_ok($ctx, cm_parse('морской бой', CM_BOT)));
    assert_eq(false, cm_bare_ok($ctx, cm_parse('морской бой это классика', CM_BOT)), 'без префикса — речь');
});

test('команда: вызов ответом и @ником, себя, бота и незнакомца нельзя', function () {
    $pdo = cm_test_pdo();
    $log = [];
    cm_person($pdo, 20, 'petya', 'Петя');
    $id = sbt_room($pdo, $log, 7, 'морской бой @petya');
    $g = cm_sea_get($pdo, $id);
    assert_eq([20, 'Петя'], [$g['invite_id'], $g['invite_name']]);
    assert_true(strpos(cm_last_text($log), 'U7 вызывает Петя на морской бой') !== false, cm_last_text($log));
    $id2 = sbt_room($pdo, $log, 30, 'морской бой', ['reply_to_message' => cm_gmsg(21, 'го')]);
    assert_eq(21, cm_sea_get($pdo, $id2)['invite_id']);
    $n = (int)$pdo->query('SELECT COUNT(*) FROM cm_sea')->fetchColumn();
    cm_person($pdo, 40, 'user40');
    cm_do(cm_ctx_for($pdo, $log, 40), 'морской бой @user40');
    assert_eq(cm_t('target_self'), cm_last_text($log));
    cm_do(cm_ctx_for($pdo, $log, 40), 'морской бой @nobody_here');
    assert_eq(cm_t('target_unknown'), cm_last_text($log));
    $bot = cm_gmsg(41, 'бип');
    $bot['from']['is_bot'] = true;
    cm_do(cm_ctx_for($pdo, $log, 40, '', ['reply_to_message' => $bot]), 'морской бой');
    assert_eq(cm_t('target_bot'), cm_last_text($log));
    assert_eq($n, (int)$pdo->query('SELECT COUNT(*) FROM cm_sea')->fetchColumn(), 'отказы комнат не заводят');
    $ctx = cm_ctx_for($pdo, $log, 7);
    assert_true(cm_bare_ok($ctx, cm_parse('морской бой @petya', CM_BOT)));
});

test('лобби: садится первый, вызван другой — нельзя, третий — места заняты, создатель закрывает', function () {
    $pdo = cm_test_pdo();
    $log = [];
    cm_person($pdo, 20, 'petya', 'Петя');
    $id = sbt_room($pdo, $log, 7, 'морской бой @petya');
    assert_eq('invite', sbt_do($pdo, $id, 30, ['act' => 'join'])[0]);
    assert_eq('phase', sbt_do($pdo, $id, 7, ['act' => 'place', 'fleet' => sbt_fleet()])[0], 'в лобби флот не ставят');
    assert_eq('', sbt_do($pdo, $id, 7, ['act' => 'join'])[0], 'создатель уже за столом');
    [$g, $ev] = sbt_ok($pdo, $id, 20, ['act' => 'join'], SBT_T0 + 5000);
    assert_eq(['join'], sbt_types($ev));
    assert_eq(['place', [7, 20], SBT_T0 + 95000], [$g['phase'], array_column($g['players'], 'id'), $g['due_at']]);
    assert_eq('full', sbt_do($pdo, $id, 30, ['act' => 'join'])[0]);
    assert_eq('', sbt_do($pdo, $id, 20, ['act' => 'join'])[0]);
    $send = cm_rec($log);
    cm_sea_announce($pdo, cm_cfg(), $send, $g, $ev, CM_NOW);
    $e = cm_calls($log, 'editMessageText');
    $last = $e[count($e) - 1][1];
    assert_eq($g['msg_id'], $last['message_id']);
    assert_true(strpos($last['text'], 'U7 против U20') !== false, $last['text']);

    $id = sbt_room($pdo, $log, 50);
    [$e, , $ev] = sbt_do($pdo, $id, 51, ['act' => 'leave']);
    assert_eq(['', []], [$e, $ev], 'не создатель в лобби — ничего');
    [$g, $ev] = sbt_ok($pdo, $id, 50, ['act' => 'leave']);
    assert_eq(['done', 0, 'host'], [$g['phase'], $g['winner'], $g['why']]);
    cm_sea_announce($pdo, cm_cfg(), $send, $g, $ev, CM_NOW);
    $e = cm_calls($log, 'editMessageText');
    assert_eq(cm_t('sea_closed'), $e[count($e) - 1][1]['text']);
    assert_eq('over', sbt_do($pdo, $id, 51, ['act' => 'join'])[0]);
});

test('расстановка: неверный флот — отказ, своё видно, чужое — нет; оба готовы — бой и жребий', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = sbt_room($pdo, $log);
    sbt_ok($pdo, $id, 20, ['act' => 'join']);
    $bad = sbt_fleet();
    $bad[6] = ['r' => 5, 'c' => 2, 'len' => 1, 'dir' => 'h'];
    assert_eq('fleet', sbt_do($pdo, $id, 7, ['act' => 'place', 'fleet' => $bad])[0]);
    assert_eq('fleet', sbt_do($pdo, $id, 7, ['act' => 'place'])[0]);
    assert_eq('player', sbt_do($pdo, $id, 30, ['act' => 'place', 'fleet' => sbt_fleet()])[0]);
    assert_eq('phase', sbt_do($pdo, $id, 7, ['act' => 'shoot', 'cell' => 1])[0]);
    [$g] = sbt_ok($pdo, $id, 7, ['act' => 'place', 'fleet' => sbt_fleet()]);
    assert_eq(['place', true, false], [$g['phase'], $g['players'][0]['ready'], $g['players'][1]['ready']]);
    $v7 = cm_sea_view($g, 7, SBT_T0);
    assert_eq(10, count($v7['boards']['7']['ships']), 'свой флот виден');
    assert_eq([], $v7['boards']['20']['ships']);
    $v20 = cm_sea_view($g, 20, SBT_T0);
    assert_eq([[], []], [$v20['boards']['7']['ships'], $v20['boards']['20']['ships']], 'чужой флот не виден');
    assert_eq([true, false], array_column($v20['players'], 'ready'));
    assert_eq(1, $v20['me']['seat']);
    [$g, $ev] = sbt_ok($pdo, $id, 20, ['act' => 'place', 'fleet' => sbt_fleet()], SBT_T0 + 1000, cm_seq([1]));
    assert_eq(['battle'], sbt_types($ev));
    assert_eq(['battle', 20, 20, SBT_T0 + 31000], [$g['phase'], $g['turn'], $g['first'], $g['due_at']]);
    $v = cm_sea_view($g, 99, SBT_T0 + 1000);
    assert_eq([null, 20, 20, 30000, 0, []], [$v['me'], $v['turn'], $v['first'], $v['span'], $v['seq'], $v['log']]);
    assert_eq('phase', sbt_do($pdo, $id, 7, ['act' => 'place', 'fleet' => sbt_fleet()])[0]);
});

test('расстановка: срок вышел — неготовому случайный флот, бой', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = sbt_room($pdo, $log);
    sbt_ok($pdo, $id, 20, ['act' => 'join']);
    sbt_ok($pdo, $id, 7, ['act' => 'place', 'fleet' => sbt_fleet()]);
    [, $g, $ev] = sbt_poll($pdo, $id, SBT_T0 + 89999);
    assert_eq([], $ev);
    [, $g, $ev] = sbt_poll($pdo, $id, SBT_T0 + 90000, function (int $a, int $b): int { return $a; });
    assert_eq(['battle'], sbt_types($ev));
    assert_eq(SBT_FLEET, $g['players'][0]['fleet'], 'готовый флот не трогается');
    assert_true(sb_fleet_ok($g['players'][1]['fleet']) && $g['players'][1]['ready']);
    assert_eq([7, SBT_T0 + 120000], [$g['turn'], $g['due_at']]);
});

test('бой: промах передаёт ход, попадание — нет, потопленный открывает соседей, победа и счёт', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = sbt_battle($pdo, $log);
    assert_eq('turn', sbt_do($pdo, $id, 20, ['act' => 'shoot', 'cell' => 99])[0]);
    assert_eq('player', sbt_do($pdo, $id, 30, ['act' => 'shoot', 'cell' => 99])[0]);
    assert_eq('cell', sbt_do($pdo, $id, 7, ['act' => 'shoot', 'cell' => 100])[0]);
    assert_eq('cell', sbt_do($pdo, $id, 7, ['act' => 'shoot', 'cell' => '5'])[0]);
    [$g] = sbt_ok($pdo, $id, 7, ['act' => 'shoot', 'cell' => 99], SBT_T0 + 2000);
    assert_eq([20, 'o', SBT_T0 + 32000], [$g['turn'], $g['players'][1]['cells'][99], $g['due_at']]);
    assert_eq('cell', sbt_do($pdo, $id, 20, ['act' => 'shoot', 'cell' => -1])[0]);
    [$g] = sbt_ok($pdo, $id, 20, ['act' => 'shoot', 'cell' => 0]);
    assert_eq([20, 'x'], [$g['turn'], $g['players'][0]['cells'][0]], 'попал — стреляет ещё');
    [$g] = sbt_ok($pdo, $id, 20, ['act' => 'shoot', 'cell' => 60]);
    $c = $g['players'][0]['cells'];
    assert_eq(['x', 'a', 'a', 'a', 'a', 'a'], [$c[60], $c[50], $c[51], $c[61], $c[70], $c[71]], 'одиночный потоплен — вокруг открыто');
    $v = cm_sea_view($g, 7, SBT_T0);
    assert_eq(['r' => 6, 'c' => 0, 'len' => 1, 'dir' => 'h', 'sunk' => true], $v['boards']['7']['ships'][6]);
    $v20 = cm_sea_view($g, 20, SBT_T0);
    assert_eq([['r' => 6, 'c' => 0, 'len' => 1, 'dir' => 'h', 'sunk' => true]], $v20['boards']['7']['ships'], 'у соперника — только потопленный');
    assert_eq([9, 2, 2], [$v20['players'][0]['afloat'], $v20['players'][1]['shots'], $v20['players'][1]['hits']]);
    assert_eq('cell', sbt_do($pdo, $id, 20, ['act' => 'shoot', 'cell' => 50])[0], 'открытая клетка');
    assert_eq([3, ['n' => 3, 'by' => 20, 'cell' => 60, 'res' => 'sunk', 'auto' => false]], [$v20['seq'], $v20['log'][2]]);
    [$g] = sbt_ok($pdo, $id, 20, ['act' => 'shoot', 'cell' => 98]);
    assert_eq(7, $g['turn']);
    $ev = [];
    foreach (SBT_CELLS as $cell) {
        [$g, $ev] = sbt_ok($pdo, $id, 7, ['act' => 'shoot', 'cell' => $cell]);
    }
    assert_eq(['shot', 'end'], sbt_types($ev));
    assert_eq(['done', 7, 'fleet', 0, 0], [$g['phase'], $g['winner'], $g['why'], $g['turn'], $g['due_at']]);
    $v = cm_sea_view($g, 99, SBT_T0);
    assert_eq([7, 'fleet', null, 0, false], [$v['winner'], $v['why'], $v['due'], $v['span'], $v['talk']]);
    assert_eq([10, 10], [count($v['boards']['7']['ships']), count($v['boards']['20']['ships'])], 'в конце флоты открыты');
    assert_eq(['wins' => 1, 'losses' => 0, 'draws' => 0], cm_game_stat($pdo, CM_CHAT, 7, 'sea'));
    assert_eq(['wins' => 0, 'losses' => 1, 'draws' => 0], cm_game_stat($pdo, CM_CHAT, 20, 'sea'));
    $send = cm_rec($log);
    cm_sea_announce($pdo, cm_cfg(), $send, $g, $ev, CM_NOW);
    $t = cm_last_text($log);
    assert_true(strpos($t, '🏆 U7 топит весь флот U20!') === 0, $t);
    assert_true(strpos($t, 'Выстрелов: 21 · меткость 95%') !== false, $t);
    $e = cm_calls($log, 'editMessageText');
    $last = $e[count($e) - 1][1];
    assert_eq(cm_t('sea_btn_view'), $last['reply_markup']['inline_keyboard'][0][0]['text']);
    assert_true(strpos($last['text'], 'U7 против U20') !== false && strpos($last['text'], 'топит весь флот') !== false, $last['text']);
    assert_eq('over', sbt_do($pdo, $id, 7, ['act' => 'shoot', 'cell' => 5])[0]);
});

test('просрочки: бот стреляет за игрока, свой выстрел обнуляет счёт, три подряд — поражение', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = sbt_battle($pdo, $log);
    [, $g, $ev] = sbt_poll($pdo, $id, SBT_T0 + 29999);
    assert_eq([], $ev);
    [, $g, $ev] = sbt_poll($pdo, $id, SBT_T0 + 30000, cm_seq([99]));
    assert_eq([['t' => 'shot', 'by' => 7, 'cell' => 99, 'res' => 'miss', 'auto' => true]], $ev);
    assert_eq([1, 20, SBT_T0 + 60000], [$g['players'][0]['late'], $g['turn'], $g['due_at']]);
    [$g] = sbt_ok($pdo, $id, 20, ['act' => 'shoot', 'cell' => 99], SBT_T0 + 40000);
    assert_eq([7, SBT_T0 + 70000], [$g['turn'], $g['due_at']]);
    [$g] = sbt_ok($pdo, $id, 7, ['act' => 'shoot', 'cell' => 0], SBT_T0 + 41000);
    assert_eq(0, $g['players'][0]['late'], 'свой выстрел обнуляет');
    [, $g, $ev] = sbt_poll($pdo, $id, SBT_T0 + 131000, cm_seq([0]));
    assert_eq(['shot', 'shot', 'end'], sbt_types($ev), 'два выстрела бота в попадание, третья просрочка — конец');
    assert_eq([true, true], [$ev[0]['auto'], $ev[1]['auto']]);
    assert_eq(['done', 20, 'late', 3], [$g['phase'], $g['winner'], $g['why'], $g['players'][0]['late']]);
    assert_eq(['wins' => 1, 'losses' => 0, 'draws' => 0], cm_game_stat($pdo, CM_CHAT, 20, 'sea'));
    $send = cm_rec($log);
    cm_sea_announce($pdo, cm_cfg(), $send, $g, $ev, CM_NOW);
    assert_true(strpos(cm_last_text($log), 'U7 пропустил три выстрела подряд') !== false, cm_last_text($log));
});

test('просрочки: оба ушли — конец без победителя и без счёта', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = sbt_battle($pdo, $log);
    [, $g, $ev] = sbt_poll($pdo, $id, SBT_T0 + 200000, cm_seq([99, 99, 98, 98]));
    assert_eq(['shot', 'shot', 'shot', 'shot', 'end'], sbt_types($ev));
    assert_eq([7, 20, 7, 20], array_column(array_slice($ev, 0, 4), 'by'));
    assert_eq(['done', 0, 'idle', SBT_T0 + 150000], [$g['phase'], $g['winner'], $g['why'], $g['phase_at']], 'конец в момент срока');
    assert_eq(['wins' => 0, 'losses' => 0, 'draws' => 0], cm_game_stat($pdo, CM_CHAT, 7, 'sea'));
    assert_eq(['wins' => 0, 'losses' => 0, 'draws' => 0], cm_game_stat($pdo, CM_CHAT, 20, 'sea'));
    cm_sea_announce($pdo, cm_cfg(), cm_rec($log), $g, $ev, CM_NOW);
    assert_eq(cm_t('sea_idle'), cm_last_text($log));
});

test('cron доигрывает брошенный бой до конца', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = sbt_battle($pdo, $log);
    $send = cm_rec($log);
    assert_eq(0, cm_sea_tick($pdo, cm_cfg(), $send, CM_NOW + 29));
    assert_eq(1, cm_sea_tick($pdo, cm_cfg(), $send, CM_NOW + 600));
    $g = cm_sea_get($pdo, $id);
    assert_eq('done', $g['phase']);
    assert_true(in_array($g['why'], ['idle', 'late'], true), $g['why']);
    assert_true($g['phase_at'] <= SBT_T0 + 150000, 'не дольше пяти просрочек');
});

test('сроки: лобби закрывается cron-ом, после — новая комната', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = sbt_room($pdo, $log);
    assert_eq(0, cm_sea_tick($pdo, cm_cfg(), cm_rec($log), CM_NOW + 899));
    assert_eq(1, cm_sea_tick($pdo, cm_cfg(), cm_rec($log), CM_NOW + 900));
    $g = cm_sea_get($pdo, $id);
    assert_eq(['done', 'lobby'], [$g['phase'], $g['why']]);
    $e = cm_calls($log, 'editMessageText');
    assert_eq(cm_t('sea_closed'), $e[count($e) - 1][1]['text']);
    assert_eq(2, sbt_room($pdo, $log));
});

test('сдаться: в расстановке и в бою — победа сопернику, зритель сдаться не может', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = sbt_battle($pdo, $log);
    assert_eq('player', sbt_do($pdo, $id, 30, ['act' => 'leave'])[0]);
    [$g, $ev] = sbt_ok($pdo, $id, 20, ['act' => 'leave']);
    assert_eq(['done', 7, 'gave'], [$g['phase'], $g['winner'], $g['why']]);
    assert_eq(['wins' => 1, 'losses' => 0, 'draws' => 0], cm_game_stat($pdo, CM_CHAT, 7, 'sea'));
    cm_sea_announce($pdo, cm_cfg(), cm_rec($log), $g, $ev, CM_NOW);
    assert_eq('🏆 Победа U7: U20 сдаётся.', cm_last_text($log), 'без выстрелов — без строки меткости');

    $id = sbt_room($pdo, $log, 50);
    sbt_ok($pdo, $id, 51, ['act' => 'join']);
    [$g] = sbt_ok($pdo, $id, 50, ['act' => 'leave']);
    assert_eq([51, 'gave'], [$g['winner'], $g['why']]);
});

test('гонка: запись по rev — второй запрос перечитывает', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = sbt_battle($pdo, $log);
    $g = cm_sea_get($pdo, $id);
    $n = $g;
    $n['turn'] = 20;
    assert_true(cm_sea_save($pdo, $g, $n));
    assert_eq(false, cm_sea_save($pdo, $g, $n), 'старый rev — не пишется');
});

test('чат: пишут игроки и зрители, текст чистится, конец стирает переписку', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = sbt_room($pdo, $log);
    [$e, $m] = sbt_say($pdo, $id, 7, "  привет\nморяки  ");
    assert_eq('', $e);
    assert_eq(['from' => 7, 'name' => 'U7', 'text' => 'привет моряки', 'at' => SBT_T0], array_diff_key($m, ['id' => 0]));
    [$e, $s] = sbt_say($pdo, $id, 99, 'я посмотрю');
    assert_eq(['', 'U99'], [$e, $s['name']], 'зритель пишет');
    assert_eq('empty', sbt_say($pdo, $id, 7, " \n\t ")[0]);
    [, $link] = sbt_say($pdo, $id, 7, 'заходи на evil.ru');
    assert_true(strpos($link['text'], 'evil.ru') === false, $link['text']);
    [, $long] = sbt_say($pdo, $id, 7, str_repeat('я', 400));
    assert_eq(300, mb_strlen($long['text']));
    $g = cm_sea_get($pdo, $id);
    assert_eq([7, 99, 7, 7], array_column(cm_sea_chat($pdo, $g, 0), 'from'));
    assert_eq([$link['id'], $long['id']], array_column(cm_sea_chat($pdo, $g, $s['id']), 'id'));
    assert_true(cm_sea_view($g, 99, SBT_T0)['talk']);
    sbt_ok($pdo, $id, 7, ['act' => 'leave']);
    assert_eq(0, sbt_chat_rows($pdo), 'конец — переписка стёрта');
    assert_eq('over', sbt_say($pdo, $id, 7, 'ещё')[0]);
    assert_eq([], cm_sea_chat($pdo, cm_sea_get($pdo, $id), 0));
    $pdo->prepare("INSERT INTO cm_sea_chat (game_id, user_id, name, body, at_ms) VALUES (:g, 7, 'U7', 'опоздал', 1)")
        ->execute([':g' => $id]);
    cm_sea_tick($pdo, cm_cfg(), cm_rec($log), CM_NOW + 60);
    assert_eq(0, sbt_chat_rows($pdo), 'забытые строки стирает cron');
});

test('API: номер комнаты из тела или из start_param', function () {
    assert_eq(5, cm_sea_api_game(['game' => 5], ['start' => '']));
    assert_eq(6, cm_sea_api_game(['game' => '6'], ['start' => '']));
    assert_eq(12, cm_sea_api_game([], ['start' => 'sb12']));
    assert_eq(0, cm_sea_api_game([], ['start' => 'mf12']));
    assert_eq(0, cm_sea_api_game(['game' => -1], ['start' => 'sb0']));
});

test('топ морского боя', function () {
    $pdo = cm_test_pdo();
    $log = [];
    cm_do(cm_ctx_for($pdo, $log, 7), 'топ морской бой');
    assert_eq(cm_t('sea_top_empty'), cm_last_text($log));
    cm_game_score($pdo, CM_CHAT, 7, 'sea', 'wins');
    cm_do(cm_ctx_for($pdo, $log, 7), 'морской бой топ');
    assert_true(strpos(cm_last_text($log), cm_t('sea_top_head')) === 0, cm_last_text($log));
});

run_tests();
