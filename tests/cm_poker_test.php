<?php
define('TESTING', 1);
require __DIR__ . '/lib.php';
require __DIR__ . '/../public_html/api/_bootstrap.php';
require __DIR__ . '/../public_html/api/lib/cm/cm.php';
require __DIR__ . '/cm_helpers.php';

// «Покер» чат-менеджера: api/lib/cm/poker.php. Правила — на раздачах в памяти
// (pkt_hand: фишки, карты и стол задаёт тест), стол и монеты — через базу
// (cm_poker_do со временем в миллисекундах). Последний блок — случайные
// партии: после каждого шага сумма «кошельки + фишки + банк» та же.

const PKT_T0 = CM_NOW * 1000;
const PKT_TURN = 30000;

function pkt_user(int $id): array {
    return ['id' => $id, 'first_name' => 'U' . $id, 'username' => 'user' . $id];
}

function pkt_keep(): callable {
    return function (int $a, int $b): int { return $b; };
}

// Раздача в памяти: $stacks — id => фишки по местам 0, 1, 2…; дилер — место
// $btn. $holes и $board подменяют розданное.
function pkt_hand(array $stacks, array $holes = [], array $board = [], int $btn = 0, int $buy = 500): array {
    $g = ['id' => 1, 'chat_id' => CM_CHAT, 'host_id' => array_key_first($stacks), 'msg_id' => 0, 'phase' => 'play', 'hand' => 0,
          'phase_at' => PKT_T0, 'due_at' => 0, 'buy' => $buy, 'why' => '', 'rev' => 0, 'created_at' => CM_NOW, 'seq' => 0,
          'tot' => [], 'pay' => [], 'st' => pk_blank_state(), 'players' => [], 'log' => []];
    $seat = 0;
    foreach ($stacks as $id => $n) {
        $g['players'][] = ['stack' => $n] + pk_new_player($id, 'U' . $id, 'user' . $id, $seat++);
    }
    $n = count($stacks);
    $g['st']['btn'] = ($btn + $n - 1) % $n;
    $g = pk_deal($g, pkt_keep(), PKT_T0);
    foreach ($holes as $id => $h) { $g['players'][pk_seat($g, $id)]['hole'] = $h; }
    if ($board) { $g['st']['deck'] = array_reverse($board); }
    return $g;
}

function pkt_try(array $g, int $uid, string $act, array $o = [], int $ms = PKT_T0): array {
    return pk_apply($g, pkt_user($uid), $o + ['act' => $act, 'at' => $g['st']['at']], $ms, pkt_keep(), $o['purse'] ?? []);
}

function pkt_ok(array $g, int $uid, string $act, array $o = [], int $ms = PKT_T0): array {
    [$e, $n] = pkt_try($g, $uid, $act, $o, $ms);
    assert_eq('', $e, $act . ' от ' . $uid);
    if ($n === null) { throw new RuntimeException('ничего не поменялось: ' . $act . ' от ' . $uid); }
    return $n;
}

function pkt_err(array $g, int $uid, string $act, array $o = []): string {
    return pkt_try($g, $uid, $act, $o)[0];
}

function pkt_f(array $g, string $f): array {
    return array_column($g['players'], $f, 'id');
}

function pkt_win(array $g): array {
    return array_column($g['st']['res']['win'], 'sum', 'id');
}

function pkt_coins(PDO $pdo, array $list): void {
    foreach ($list as $id => $n) {
        $pdo->prepare('DELETE FROM cm_coins WHERE user_id = :u')->execute([':u' => $id]);
        $pdo->prepare('INSERT INTO cm_coins (user_id, coins, farms, farm_at) VALUES (:u, :c, 0, 0)')->execute([':u' => $id, ':c' => $n]);
    }
}

function pkt_have(PDO $pdo, int ...$ids): array {
    return array_map(function (int $id) use ($pdo): int { return cm_coins_get($pdo, $id)['coins']; }, $ids);
}

function pkt_do(PDO $pdo, int $id, int $uid, string $act, array $o = [], int $ms = PKT_T0): array {
    $g = cm_poker_get($pdo, $id);
    return cm_poker_do($pdo, $id, pkt_user($uid), $o + ['act' => $act, 'at' => $g['st']['at']], $ms, pkt_keep());
}

function pkt_dok(PDO $pdo, int $id, int $uid, string $act, array $o = [], int $ms = PKT_T0): array {
    [$e, $g] = pkt_do($pdo, $id, $uid, $act, $o, $ms);
    assert_eq('', $e, $act . ' от ' . $uid);
    return $g;
}

function pkt_room(PDO $pdo, array &$log, int $host = 7): int {
    cm_do(cm_ctx_for($pdo, $log, $host), 'покер');
    return (int)$pdo->query('SELECT COALESCE(MAX(id), 0) FROM cm_poker')->fetchColumn();
}

// Все монеты стола и кошельков: фишки плюс банк, пока раздача идёт.
function pkt_chips(array $g): int {
    if ($g['phase'] === 'done') { return array_sum(array_column($g['players'], 'stack')); }
    return array_sum(array_column($g['players'], 'stack'))
        + ($g['st']['wait'] === 'turn' ? array_sum(array_column($g['players'], 'put')) : 0);
}

test('комбинации: виды, старшинство и какие карты в них', function () {
    $cat = function (string $s): int { return pk_best(explode(' ', $s))['cat']; };
    assert_eq([9, 8, 8, 7, 6, 5, 4, 4, 3, 2, 1, 0], array_map($cat, [
        '10s Js Qs Ks As 2d 3c', '5h 6h 7h 8h 9h Ks Kd', 'As 2s 3s 4s 5s Kd Kc', '9s 9h 9d 9c Kd Ks 2c',
        'Ks Kh Kd 7c 7d 2s 3s', '2d 6d 9d Jd Ad As Ac', '6c 7d 8s 9h 10c 2c 2d', 'Ac 2d 3s 4h 5c Ks Qd',
        'Js Jh Jd 8c 3h 2s 5d', 'Qh Qc 10s 10h Ks 2d 3c', 'As Ah 9c 6d 2s 4c 7h', 'Ad Js 8c 5h 3d 2s 9c']));
    $v = function (string $s): array { return pk_best(explode(' ', $s))['v']; };
    assert_eq(1, $v('As Ah Kc 6d 2s 4c 7h') <=> $v('Ac Ad Qc 6s 2h 4d 7c'), 'кикер');
    assert_eq(0, $v('2s 3h Ac Kd Qs Jh 9c') <=> $v('2c 3d Ac Kd Qs Jh 9c'), 'играет стол — ничья');
    assert_eq(-1, $v('Ac 2d 3s 4h 5c') <=> $v('2c 3d 4s 5h 6c'), 'туз снизу — младший стрит');
    assert_eq(1, $v('Ks Kh Kd 2c 2d') <=> $v('Qs Qh Qd Ac Ad'), 'фулл-хаус — по тройке');
    assert_eq([2, 14, 13], array_slice($v('As Ah Ks Kh Qs Qh 2d'), 0, 3), 'три пары — две старшие');
    assert_eq(6, $cat('Ks Kh Kd 7s 7h 7d 2c'), 'две тройки — фулл-хаус');
    assert_eq([5, 14], array_slice($v('2d 6d 9d Jd Ad Kd 3d'), 0, 2), 'семь карт масти — старшие пять');
    $c = function (string $s): array { $x = pk_best(explode(' ', $s))['cards']; sort($x); return $x; };
    assert_eq([['10h', '10s', 'Qc', 'Qh'], ['Ah', 'As'], ['Ad'], ['Kd', 'Ks']],
        [$c('Qh Ks 10s Qc 4d 10h'), $c('As Ah 9c 6d 2s 4c 7h'), $c('Ad Js 8c 5h 3d'), $c('Ks Kd')]);
    assert_eq([null, 0], [pk_best([]), pk_best(['As', 'Kd'])['cat']]);
});

test('раздача: карты, блайнды, дилер, первый ход', function () {
    $g = pkt_hand([7 => 500, 20 => 500, 44 => 500]);
    $all = array_merge($g['st']['deck'], ...array_column($g['players'], 'hole'));
    sort($all);
    $want = pk_deck();
    sort($want);
    assert_eq($want, $all, 'вся колода, без повторов');
    assert_eq([[2, 2, 2], 0, [7 => 0, 20 => 5, 44 => 10], 7, 1], [array_map('count', array_column($g['players'], 'hole')),
        $g['st']['btn'], pkt_f($g, 'bet'), $g['st']['turn'], $g['hand']], 'блайнды — двое слева от дилера, ход — за ними');
    assert_eq([PKT_T0 + PKT_TURN, 'turn'], [$g['due_at'], $g['st']['wait']]);

    $g = pkt_hand([7 => 500, 20 => 500]);
    assert_eq([[7 => 5, 20 => 10], 7], [pkt_f($g, 'bet'), $g['st']['turn']], 'вдвоём малый блайнд и первый ход — у дилера');
    $g = pkt_ok($g, 7, 'call');
    assert_eq([20, 'turn'], [$g['st']['turn'], $g['st']['wait']], 'большой блайнд ещё может поднять');
    $g = pkt_ok($g, 20, 'check');
    assert_eq([1, 3, 20], [$g['st']['street'], count($g['st']['board']), $g['st']['turn']], 'после флопа первым — не дилер');
});

test('ставки: уравнять, чек, подъём, минимум', function () {
    $g = pkt_hand([7 => 500, 20 => 500, 44 => 500]);
    assert_eq(['turn', 'rule', 'rule', 'turn'], [pkt_err($g, 20, 'call'), pkt_err($g, 7, 'check'), pkt_err($g, 7, 'raise', ['to' => 19]),
        pkt_err($g, 7, 'call', ['at' => $g['st']['at'] - 1])], 'чужой ход, чек при ставке, мало, опоздавший ход');
    assert_eq(['rule', 'rule', 'rule'], [pkt_err($g, 7, 'raise', ['to' => 501]), pkt_err($g, 7, 'raise', ['to' => '40']), pkt_err($g, 7, 'raise')]);
    $g = pkt_ok($g, 7, 'raise', ['to' => 40]);
    assert_eq(['rule', 30], [pkt_err($g, 20, 'raise', ['to' => 69]), $g['st']['raise']], 'минимальный подъём — на прошлый размер');
    $g = pkt_ok($g, 20, 'raise', ['to' => 100]);
    $g = pkt_ok($g, 44, 'fold');
    assert_eq(7, $g['st']['turn'], 'подняли — ход вернулся');
    $g = pkt_ok($g, 7, 'call');
    assert_eq([1, 0, 20, [7 => 400, 20 => 400, 44 => 490]], [$g['st']['street'], $g['st']['bet'], $g['st']['turn'], pkt_f($g, 'stack')]);
    assert_eq(['rule', 'rule'], [pkt_err($g, 20, 'raise', ['to' => 9]), pkt_err($g, 20, 'call')], 'ставка — не меньше большого блайнда');
    $g = pkt_ok($g, 20, 'check');
    $g = pkt_ok($g, 7, 'raise', ['to' => 10]);
    assert_eq('bet', $g['players'][0]['last']);
    $g = pkt_ok($g, 20, 'call');
    assert_eq([2, 4], [$g['st']['street'], count($g['st']['board'])]);
});

test('короткий ва-банк не открывает подъём тем, кто уже ходил', function () {
    $g = pkt_hand([7 => 500, 20 => 500, 44 => 120, 9 => 500], [], [], 3);
    assert_eq([44, [7 => 5, 20 => 10, 44 => 0, 9 => 0]], [$g['st']['turn'], pkt_f($g, 'bet')]);
    $g = pkt_ok($g, 44, 'call');
    $g = pkt_ok($g, 9, 'raise', ['to' => 100]);
    $g = pkt_ok($g, 7, 'fold');
    $g = pkt_ok($g, 20, 'call');
    $g = pkt_ok($g, 44, 'allin');
    assert_eq([120, 90, 9], [$g['st']['bet'], $g['st']['raise'], $g['st']['turn']]);
    assert_eq(['rule', 'rule', false], [pkt_err($g, 9, 'raise', ['to' => 300]), pkt_err($g, 9, 'allin'), pk_may_raise($g, pk_seat($g, 9))]);
    $g = pkt_ok($g, 9, 'call');
    $g = pkt_ok($g, 20, 'call');
    assert_eq([1, 365], [$g['st']['street'], array_sum(pkt_f($g, 'put'))]);
});

test('побочные банки: каждый спорит только за то, что может уравнять', function () {
    $g = pkt_hand([7 => 100, 20 => 300, 44 => 500], [7 => ['As', 'Ah'], 20 => ['Ks', 'Kh'], 44 => ['Qs', 'Qh']],
        ['2c', '5d', '8s', '9h', 'Jd']);
    $g = pkt_ok($g, 7, 'allin');
    $g = pkt_ok($g, 20, 'allin');
    $g = pkt_ok($g, 44, 'call');
    assert_eq(['show', [7 => 300, 20 => 400], [7 => 300, 20 => 400, 44 => 200]], [$g['st']['wait'], pkt_win($g), pkt_f($g, 'stack')]);
    assert_eq([[300, [7]], [400, [20]]], array_map(function (array $p): array { return [$p['sum'], $p['ids']]; }, $g['st']['res']['pots']));
    assert_eq([true, 3, 5, PKT_T0 + 8000 + 3 * CM_POKER_RUN_MS], [$g['st']['res']['show'], $g['st']['res']['run'], count($g['st']['board']), $g['due_at']],
        'карты стола открыты разом, пауза длиннее');

    $g = pkt_hand([7 => 500, 20 => 60], [7 => ['As', 'Ah'], 20 => ['Ks', 'Kh']], ['2c', '5d', '8s', '9h', 'Kd']);
    $g = pkt_ok($g, 7, 'allin');
    assert_eq([20, 50], [$g['st']['turn'], cm_poker_view($g, 20, PKT_T0, 0)['me']['can']['call']]);
    $g = pkt_ok($g, 20, 'call');
    assert_eq([[7 => 440, 20 => 120], ['back']], [pkt_f($g, 'stack'),
        array_values(array_intersect(array_column($g['log'], 't'), ['back']))], 'лишнее вернулось');
});

test('блайнд больше фишек: доплачивать никому не нужно', function () {
    $g = pkt_hand([7 => 500, 20 => 4]);
    assert_eq(['show', true, 8], [$g['st']['wait'], in_array(pkt_f($g, 'stack'), [[7 => 504, 20 => 0], [7 => 496, 20 => 8], [7 => 500, 20 => 4]], true),
        array_sum(pkt_win($g))]);
    $g = pkt_hand([7 => 3, 20 => 500]);
    assert_eq(['show', true, 6], [$g['st']['wait'], in_array(pkt_f($g, 'stack'), [[7 => 6, 20 => 497], [7 => 0, 20 => 503], [7 => 3, 20 => 500]], true),
        array_sum(pkt_win($g))]);
});

test('ничья: банк поровну, лишняя монета — ближнему слева от дилера', function () {
    $g = pkt_hand([7 => 500, 20 => 500, 44 => 500], [7 => ['2s', '3h'], 20 => ['4s', '4h'], 44 => ['2d', '3c']],
        ['As', 'Kd', 'Qc', 'Jh', '9s']);
    $g['players'][1]['hole'] = ['2h', '3d'];
    $g = pkt_ok($g, 7, 'raise', ['to' => 25]);
    $g = pkt_ok($g, 20, 'fold');
    $g = pkt_ok($g, 44, 'call');
    foreach ([1, 2, 3] as $i) {
        $g = pkt_ok($g, 44, 'check');
        $g = pkt_ok($g, 7, 'check');
    }
    assert_eq([[44 => 28, 7 => 27], [7 => 502, 20 => 495, 44 => 503]], [pkt_win($g), pkt_f($g, 'stack')], 'банк 55');
});

test('все сбросили: банк без вскрытия, карт никто не видит', function () {
    $g = pkt_hand([7 => 500, 20 => 500, 44 => 500]);
    $g = pkt_ok($g, 7, 'raise', ['to' => 200]);
    $g = pkt_ok($g, 20, 'fold');
    $g = pkt_ok($g, 44, 'fold');
    assert_eq(['show', false, [7 => 25], [7 => 515, 20 => 495, 44 => 490]], [$g['st']['wait'], $g['st']['res']['show'], pkt_win($g), pkt_f($g, 'stack')]);
    $v = cm_poker_view($g, 20, PKT_T0, 0);
    assert_eq([null, null, null], array_column($v['players'], 'hole') + [null, null, null]);
    $g2 = pk_advance($g, $g['due_at'], pkt_keep());
    assert_eq([2, 1, 'turn'], [$g2['hand'], $g2['st']['btn'], $g2['st']['wait']], 'дилер перешёл, новая раздача');
});

test('время: чек, если бесплатно, иначе пас; два пропуска подряд — встаёт', function () {
    $g = pkt_hand([7 => 500, 20 => 500, 44 => 500]);
    $g = pk_advance($g, $g['due_at'], pkt_keep());
    assert_eq([true, 1, 20], [$g['players'][0]['fold'], $g['players'][0]['late'], $g['st']['turn']]);
    $g = pkt_ok($g, 20, 'call');
    $g = pk_advance($g, $g['due_at'], pkt_keep());
    assert_eq([false, 'check', 1], [$g['players'][2]['fold'], end($g['log'])['t'] === 'street' ? 'check' : '', $g['st']['street']]);
    $g = pkt_ok($g, 20, 'check');
    $g = pk_advance($g, $g['due_at'], pkt_keep());
    assert_eq([[44 => 490], 'show', [20 => 20]], [$g['pay'], $g['st']['wait'], pkt_win($g)], 'второй пропуск — фишки в кошелёк, вложенное в банке');
    $g = pkt_hand([7 => 500, 20 => 500]);
    $g = pk_advance($g, $g['due_at'], pkt_keep());
    assert_eq(1, $g['players'][0]['late']);
    $g = pk_advance($g, $g['due_at'], pkt_keep());
    $g = pkt_ok($g, 20, 'call');
    $g = pkt_ok($g, 7, 'check');
    assert_eq([0, 1], [$g['players'][1]['late'], $g['players'][0]['late'] + 1], 'сходил сам — пропуски забыты');
});

test('встать: посреди раздачи — пас, место занято до её конца', function () {
    $g = pkt_hand([7 => 500, 20 => 500, 44 => 500]);
    $g = pkt_ok($g, 7, 'raise', ['to' => 100]);
    $g = pkt_ok($g, 44, 'leave');
    assert_eq([[44 => 490], 20, true, 'turn'], [$g['pay'], $g['st']['turn'], $g['players'][2]['left'], $g['st']['wait']], 'ушёл не в свой ход');
    assert_eq(['wait', 'player'], [pkt_err($g, 44, 'join', ['purse' => [44 => 990]]), pkt_err($g, 44, 'leave')]);
    $g = pkt_ok($g, 7, 'leave');
    assert_eq([[44 => 490, 7 => 400], [20 => 115], 20], [$g['pay'], pkt_win($g), $g['host_id']], 'остался один — банк его, создатель теперь он');
    $g = pk_advance($g, $g['due_at'], pkt_keep());
    assert_eq(['idle', [20], PKT_T0 + 8000 + 180000], [$g['st']['wait'], array_column($g['players'], 'id'), $g['due_at']]);
    $g = pk_advance($g, $g['due_at'], pkt_keep());
    assert_eq(['done', 'idle', [44 => 490, 7 => 400, 20 => 610]], [$g['phase'], $g['why'], $g['pay']]);
});

test('поднявший ушёл: остальным считается по тем, кто остался', function () {
    $g = pkt_hand([7 => 500, 20 => 40, 44 => 500], [20 => ['As', 'Ah'], 44 => ['Ks', 'Kh']], ['2c', '5d', '8s', '9h', 'Jd']);
    $g = pkt_ok($g, 7, 'raise', ['to' => 300]);
    $g = pkt_ok($g, 20, 'allin');
    $g = pkt_ok($g, 7, 'leave');
    assert_eq([44, 30], [$g['st']['turn'], cm_poker_view($g, 44, PKT_T0, 0)['me']['can']['call']], 'против 40 фишек уравнивают 40, а не 300');
    $g = pkt_ok($g, 44, 'call');
    assert_eq([[20 => 380], [7 => 200]], [pkt_win($g), $g['pay']]);
});

test('фишки кончились: купить вход ещё раз или три раздачи — и место свободно', function () {
    $g = pkt_hand([7 => 500, 20 => 500, 44 => 500], [7 => ['As', 'Ah'], 20 => ['Ks', 'Kh']], ['2c', '5d', '8s', '9h', 'Jd']);
    $g = pkt_ok($g, 7, 'allin');
    assert_eq('rule', pkt_err($g, 7, 'rebuy', ['purse' => [7 => 900]]), 'ва-банк — ещё в игре');
    $g = pkt_ok($g, 20, 'call');
    $g = pkt_ok($g, 44, 'fold');
    assert_eq([7 => 1010, 20 => 0, 44 => 490], pkt_f($g, 'stack'));
    assert_eq(['poor', 'rule'], [pkt_err($g, 20, 'rebuy', ['purse' => [20 => 499]]), pkt_err($g, 7, 'rebuy', ['purse' => [7 => 900]])]);
    $b = pkt_ok($g, 20, 'rebuy', ['purse' => [20 => 500]]);
    assert_eq([[20 => -500], 500], [$b['pay'], $b['players'][1]['stack']]);
    for ($i = 1; $i < 3; $i++) {
        $g = pk_advance($g, $g['due_at'], pkt_keep());
        assert_eq([false, $i], [$g['players'][1]['in'], $g['players'][1]['skip']], 'без фишек не сдают');
        $g = pkt_ok($g, $g['st']['turn'], 'fold');
    }
    $g = pk_advance($g, $g['due_at'], pkt_keep());
    assert_eq([[7, 44], []], [array_column($g['players'], 'id'), $g['pay']]);
});

test('стол: команда, вход, монеты, посторонний карт не видит', function () {
    $pdo = cm_test_pdo();
    $log = [];
    pkt_coins($pdo, [7 => 40]);
    assert_eq(0, pkt_room($pdo, $log), 'не хватает и на вход 100');
    assert_true(strpos(end($log)[1]['text'], 'ферма') !== false);
    pkt_coins($pdo, [7 => 300]);
    $id = pkt_room($pdo, $log);
    assert_eq(100, cm_poker_get($pdo, $id)['buy'], 'на 500 нет — вход 100');
    assert_true(strpos(json_encode(end($log)[1]), 'startapp=pk' . $id) !== false, 'кнопка');
    assert_eq($id, pkt_room($pdo, $log), 'стол один');
    pkt_coins($pdo, [7 => 700, 20 => 600, 44 => 499, 9 => 2000]);
    assert_eq('host', pkt_do($pdo, $id, 20, 'rules', ['rules' => ['buy' => 500]])[0]);
    assert_eq('rule', pkt_do($pdo, $id, 7, 'rules', ['rules' => ['buy' => 250]])[0]);
    pkt_dok($pdo, $id, 7, 'rules', ['rules' => ['buy' => 500]]);
    assert_eq(['few', 'poor'], [pkt_do($pdo, $id, 7, 'start')[0], pkt_do($pdo, $id, 44, 'join')[0]]);
    pkt_dok($pdo, $id, 20, 'join');
    assert_eq([700, 600], pkt_have($pdo, 7, 20), 'в лобби монеты на месте');
    $g = pkt_dok($pdo, $id, 7, 'start');
    assert_eq([[200, 100], 'play', 2], [pkt_have($pdo, 7, 20), $g['phase'], count($g['players'])]);
    assert_eq([0, 3], array_column($g['players'], 'seat'), 'вдвоём — напротив');
    $v = cm_poker_view($g, 9, PKT_T0, 2000);
    assert_eq([null, [null, null], 2000], [$v['me'], array_column($v['players'], 'hole') ?: [null, null], $v['purse']]);
    $js = json_encode($v);
    foreach (array_merge($g['st']['deck'], ...array_column($g['players'], 'hole')) as $c) {
        assert_true(strpos($js, '"' . $c . '"') === false, 'карта ' . $c . ' ушла наружу');
    }
    $mine = cm_poker_view($g, 7, PKT_T0, 200);
    assert_eq([$g['players'][0]['hole'], null], [$mine['me']['hole'], $mine['players'][1]['hole']]);

    $g = pkt_dok($pdo, $id, 9, 'join');
    assert_eq([[1500], 500, false, 3], [pkt_have($pdo, 9), $g['players'][1]['stack'], $g['players'][1]['in'], count($g['players'])], 'подсел посреди раздачи — ждёт следующей');
    $g = pkt_dok($pdo, $id, $g['st']['turn'], 'fold');
    pkt_dok($pdo, $id, 7, 'leave');
    $g = pkt_dok($pdo, $id, 20, 'leave');
    assert_eq(9, $g['host_id']);
    $g = pkt_dok($pdo, $id, 9, 'leave');
    assert_eq(['done', 'empty', 700 + 600 + 2000], [$g['phase'], $g['why'], array_sum(pkt_have($pdo, 7, 20, 9))]);
    assert_eq([5, 0, -5], array_column(cm_poker_nets($g), 'net'));
    assert_eq([1, 1, 1], [cm_game_stat($pdo, CM_CHAT, cm_poker_nets($g)[0]['id'], 'poker')['wins'],
        cm_game_stat($pdo, CM_CHAT, 9, 'poker')['draws'], cm_game_stat($pdo, CM_CHAT, cm_poker_nets($g)[2]['id'], 'poker')['losses']]);
    assert_eq('over', pkt_do($pdo, $id, 7, 'join')[0]);
});

test('старт: у кого монет уже нет, тот встаёт; без них начинать не с кем', function () {
    $pdo = cm_test_pdo();
    $log = [];
    pkt_coins($pdo, [7 => 500, 20 => 500, 44 => 500]);
    $id = pkt_room($pdo, $log);
    pkt_dok($pdo, $id, 20, 'join');
    pkt_dok($pdo, $id, 44, 'join');
    pkt_coins($pdo, [20 => 100]);
    [$e, $g] = pkt_do($pdo, $id, 7, 'start');
    assert_eq(['', [7, 44], [0, 100, 0]], [$e, array_column($g['players'], 'id'), pkt_have($pdo, 7, 20, 44)]);
    $pdo->exec('DELETE FROM cm_poker');
    pkt_coins($pdo, [7 => 500, 20 => 500]);
    $id = pkt_room($pdo, $log);
    pkt_dok($pdo, $id, 20, 'join');
    pkt_coins($pdo, [20 => 0]);
    [$e, $g] = pkt_do($pdo, $id, 7, 'start');
    assert_eq(['few', 'lobby', [7], [500]], [$e, $g['phase'], array_column($g['players'], 'id'), pkt_have($pdo, 7)], 'монеты не тронуты');
});

test('запись: чужое изменение или нехватка монет откатывают всё', function () {
    $pdo = cm_test_pdo();
    $log = [];
    pkt_coins($pdo, [7 => 500, 20 => 500]);
    $id = pkt_room($pdo, $log);
    pkt_dok($pdo, $id, 20, 'join');
    $g = cm_poker_get($pdo, $id);
    [, $n] = pk_apply($g, pkt_user(7), ['act' => 'start'], PKT_T0, pkt_keep(), [7 => 500, 20 => 500]);
    pkt_coins($pdo, [20 => 499]);
    assert_eq([false, [500, 499], 'lobby', $g['rev']], [cm_poker_save($pdo, $g, $n), pkt_have($pdo, 7, 20),
        cm_poker_get($pdo, $id)['phase'], cm_poker_get($pdo, $id)['rev']]);
    pkt_coins($pdo, [20 => 500]);
    assert_eq([true, [0, 0]], [cm_poker_save($pdo, $g, $n), pkt_have($pdo, 7, 20)]);
    assert_eq([false, [0, 0]], [cm_poker_save($pdo, $g, $n), pkt_have($pdo, 7, 20)], 'второй раз тот же старт не пишется');
});

test('группа: начало и закрытие — правкой, итог — одним сообщением', function () {
    $pdo = cm_test_pdo();
    $log = [];
    pkt_coins($pdo, [7 => 500, 20 => 500]);
    $id = pkt_room($pdo, $log);
    pkt_dok($pdo, $id, 20, 'join');
    [, $g, $ev] = pkt_do($pdo, $id, 7, 'start');
    $log = [];
    cm_poker_announce($pdo, cm_cfg(), cm_rec($log), $g, $ev, CM_NOW);
    $m = array_values(array_filter($log, function (array $c): bool { return in_array($c[0], ['sendMessage', 'editMessageText'], true); }));
    assert_eq(['editMessageText'], array_column($m, 0));
    assert_true(strpos($m[0][1]['text'], 'блайнды 5/10') !== false);
    $log = [];
    cm_poker_tick($pdo, cm_cfg(), cm_rec($log), CM_NOW + 3600);
    $m = array_values(array_filter($log, function (array $c): bool { return in_array($c[0], ['sendMessage', 'editMessageText'], true); }));
    assert_eq(['sendMessage', 'editMessageText'], array_column($m, 0), 'за столом никого — cron всё закрыл');
    assert_true(preg_match('/Раздач: \d+\n.*\+\d+ монет.*\n.*−\d+ монет/u', $m[0][1]['text']) === 1, $m[0][1]['text']);
    assert_eq([1000, 'done'], [array_sum(pkt_have($pdo, 7, 20)), cm_poker_get($pdo, $id)['phase']], 'фишки вернулись в кошельки');
    $id = pkt_room($pdo, $log);
    $log = [];
    cm_poker_tick($pdo, cm_cfg(), cm_rec($log), CM_NOW + 901);
    assert_true(strpos(json_encode($log, JSON_UNESCAPED_UNICODE), 'игра не началась') !== false);
    assert_eq(1000, array_sum(pkt_have($pdo, 7, 20)));
});

test('команды: покер, топ покер, без таблицы — «не настроено»', function () {
    assert_eq(['poker', 'poker', 'poker_top', 'poker_top'], array_map(function (string $s): string {
        return (string)(cm_parse($s, CM_BOT)['handler'] ?? '');
    }, ['покер', '/poker', 'топ покер', 'покер топ']));
    $pdo = cm_test_pdo();
    $log = [];
    cm_do(cm_ctx_for($pdo, $log, 7), 'топ покер');
    assert_true(strpos(end($log)[1]['text'], 'ещё не играли') !== false);
    $pdo->exec('DROP TABLE cm_poker');
    cm_do(cm_ctx_for($pdo, $log, 7), 'покер');
    assert_eq(cm_t('not_ready2'), end($log)[1]['text']);
    assert_eq(0, cm_poker_tick($pdo, cm_cfg(), cm_rec($log), CM_NOW));
});

test('случайные партии: монеты не появляются и не пропадают', function () {
    $seen = [];
    for ($seed = 1; $seed <= (int)(getenv('PKT_GAMES') ?: 120); $seed++) {
        mt_srand($seed);
        $rand = function (int $a, int $b): int { return mt_rand($a, $b); };
        $ids = range(1, 8);
        $buy = [100, 500, 1000][mt_rand(0, 2)];
        $purse = [];
        foreach ($ids as $i) { $purse[$i] = mt_rand(0, 4) * $buy; }
        $purse[1] = $buy * 2;
        $total = array_sum($purse);
        $g = ['id' => 1, 'chat_id' => CM_CHAT, 'host_id' => 1, 'msg_id' => 0, 'phase' => 'lobby', 'hand' => 0, 'phase_at' => 0,
              'due_at' => 900000, 'buy' => $buy, 'why' => '', 'rev' => 0, 'created_at' => 0, 'seq' => 0, 'tot' => [], 'pay' => [],
              'st' => pk_blank_state(), 'players' => [pk_new_player(1, 'U1', '', 0)], 'log' => []];
        $ms = 1000;
        for ($step = 0; $step < 260 && $g['phase'] !== 'done'; $step++) {
            $ms += mt_rand(1, 100) <= 12 ? 31000 : 900;
            $n = pk_advance($g, $ms, $rand);
            $turn = ($n ?? $g)['st']['turn'];
            $r = mt_rand(1, 100);
            $uid = $turn > 0 && $r <= 88 ? $turn : $ids[mt_rand(0, 7)];
            $act = $turn > 0 && $r <= 88 ? ['fold', 'check', 'call', 'call', 'check', 'raise', 'raise', 'allin'][mt_rand(0, 7)]
                : ['join', 'join', 'rebuy', 'leave', 'start', 'start'][mt_rand(0, 5)];
            $x = $n ?? $g;
            $body = ['act' => $act, 'at' => $x['st']['at'], 'to' => mt_rand(1, 3 * $buy)];
            [$e, $b] = pk_apply($x, pkt_user($uid), $body, $ms, $rand, $purse);
            $seen[$act . ':' . $e] = true;
            $g = $b ?? $x;
            foreach ($g['pay'] as $id => $d) {
                $purse[$id] += $d;
                if ($purse[$id] < 0) { throw new RuntimeException("партия $seed, шаг $step: кошелёк $id в минусе"); }
            }
            $g['pay'] = [];
            if ($total !== array_sum($purse) + pkt_chips($g)) { throw new RuntimeException("партия $seed, шаг $step, $act: монеты не сошлись"); }
            $net = 0;
            foreach ($g['tot'] as $t) { $net += $t['out'] - $t['in']; }
            if (-$net !== pkt_chips($g)) { throw new RuntimeException("партия $seed, шаг $step: итоги не сошлись"); }
            foreach ($g['players'] as $p) {
                if (min($p['stack'], $p['bet'], $p['put']) < 0) { throw new RuntimeException("партия $seed: минус у игрока"); }
            }
            $cards = array_merge($g['st']['deck'], $g['st']['board'], ...array_column($g['players'], 'hole'));
            if (count($cards) !== count(array_unique($cards))) { throw new RuntimeException("партия $seed: карта-двойник"); }
            if ($g['phase'] === 'play') {
                $k = pk_seat($g, $g['st']['turn']);
                $wait = $g['st']['wait'];
                if ($g['due_at'] <= 0 || !in_array($wait, ['turn', 'show', 'idle'], true) || ($wait === 'turn') !== ($k >= 0 && pk_needs($g, $k))) {
                    throw new RuntimeException("партия $seed, шаг $step: стол завис ($wait)");
                }
                cm_poker_view($g, $uid, $ms, 0);
            }
            if ($g['due_at'] > 0 && $g['due_at'] < $ms) { throw new RuntimeException("партия $seed: срок в прошлом"); }
        }
        $g = pk_advance($g, $ms + 40000000, $rand) ?? $g;
        foreach ($g['pay'] as $id => $d) { $purse[$id] += $d; }
        assert_eq(['done', $total], [$g['phase'], array_sum($purse)], "партия $seed: все ушли — всё вернулось");
    }
    foreach (['raise:', 'allin:', 'fold:', 'check:', 'call:', 'join:', 'rebuy:', 'leave:', 'start:', 'raise:rule', 'join:poor', 'join:full'] as $k) {
        assert_true(isset($seen[$k]), 'в партиях не встретилось: ' . $k);
    }
});

run_tests();
