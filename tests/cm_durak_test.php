<?php
define('TESTING', 1);
require __DIR__ . '/lib.php';
require __DIR__ . '/../public_html/api/_bootstrap.php';
require __DIR__ . '/../public_html/api/lib/cm/cm.php';
require __DIR__ . '/../public_html/api/cm_durak.php';
require __DIR__ . '/cm_helpers.php';

// «Дурак» чат-менеджера: api/lib/cm/durak.php. Правила проверяются на
// партиях в памяти (dkt_g: руки, колода, стол задаёт тест), комната — через
// базу: команда в группе (cm_do), действия как из мини-приложения
// (cm_durak_do со временем в миллисекундах), раздача — через cm_seq.

const DKT_T0 = CM_NOW * 1000;
const DKT_TURN = 30000;

function dkt_user(int $id): array {
    return ['id' => $id, 'first_name' => 'U' . $id, 'username' => 'user' . $id];
}

function dkt_pair(string $a, int $ab, ?string $d = null, int $db = 0): array {
    return ['a' => $a, 'ab' => $ab, 'ax' => false, 'd' => $d, 'db' => $d !== null ? $db : 0, 'dx' => false];
}

// Партия в памяти: $hands — id => карты по местам; атакующий и защищающийся
// по умолчанию — первые два места, колода пуста, козырь ♥.
function dkt_g(array $hands, array $o = []): array {
    $players = [];
    foreach ($hands as $id => $h) {
        $p = dk_new_player($id, 'U' . $id, 'user' . $id);
        $p['hand'] = $h;
        $players[] = $p;
    }
    $ids = array_keys($hands);
    $st = dk_blank_state();
    $st['deck'] = $o['deck'] ?? [];
    $st['trump'] = $o['trump'] ?? 'h';
    $st['att'] = $o['att'] ?? $ids[0];
    $st['def'] = $o['def'] ?? ($ids[1] ?? 0);
    $st['lead'] = $st['att'];
    $st['first'] = $o['first'] ?? true;
    $st['table'] = $o['table'] ?? [];
    $st['wait'] = $st['table'] ? (dk_unbeaten($st) > 0 ? 'def' : 'throw') : 'lead';
    return ['id' => 1, 'chat_id' => CM_CHAT, 'host_id' => $ids[0], 'msg_id' => 0, 'phase' => 'play', 'round' => 1,
            'phase_at' => DKT_T0, 'due_at' => DKT_T0 + DKT_TURN, 'fool' => -1, 'why' => '', 'rev' => 0,
            'created_at' => CM_NOW, 'seq' => 0, 'rules' => ($o['rules'] ?? []) + CM_DURAK_RULES, 'st' => $st,
            'players' => $players, 'log' => []];
}

function dkt_lobby(array $ids, array $rules = []): array {
    $g = dkt_g(array_fill_keys($ids, []), ['rules' => $rules]);
    $g['phase'] = 'lobby';
    $g['round'] = 0;
    $g['st'] = dk_blank_state();
    return $g;
}

function dkt_apply(array $g, int $uid, array $body, int $ms = DKT_T0): array {
    return dk_apply($g, dkt_user($uid), $body, $ms, cm_seq([0]));
}

function dkt_ok(array $g, int $uid, array $body, int $ms = DKT_T0): array {
    [$e, $n] = dkt_apply($g, $uid, $body, $ms);
    assert_eq('', $e, json_encode($body) . ' от ' . $uid);
    if ($n === null) { throw new RuntimeException('ничего не поменялось: ' . json_encode($body)); }
    return $n;
}

function dkt_err(array $g, int $uid, array $body, int $ms = DKT_T0): string {
    return dkt_apply($g, $uid, $body, $ms)[0];
}

function dkt_hand(array $g, int $uid): array {
    return $g['players'][dk_seat($g, $uid)]['hand'];
}

function dkt_types(array $g): array {
    return array_column($g['log'], 't');
}

function dkt_field(array $g, string $f): array {
    return array_column($g['players'], $f);
}

function dkt_room(PDO $pdo, array &$log, int $host = 7, string $text = 'дурак', array $extra = []): int {
    cm_do(cm_ctx_for($pdo, $log, $host, '', $extra), $text);
    return (int)$pdo->query('SELECT MAX(id) FROM cm_durak')->fetchColumn();
}

function dkt_do(PDO $pdo, int $id, int $uid, array $body, int $ms = DKT_T0): array {
    return cm_durak_do($pdo, $id, dkt_user($uid), $body, $ms, cm_seq([0]));
}

function dkt_dok(PDO $pdo, int $id, int $uid, array $body, int $ms = DKT_T0): array {
    [$e, $g, $ev] = dkt_do($pdo, $id, $uid, $body, $ms);
    assert_eq('', $e, json_encode($body) . ' от ' . $uid);
    return [$g, $ev];
}

function dkt_chat_rows(PDO $pdo): int {
    return (int)$pdo->query('SELECT COUNT(*) FROM cm_durak_chat')->fetchColumn();
}

test('карты: колода, старшинство, коды, младшая карта', function () {
    $d36 = dk_deck(36);
    assert_eq([36, 36, '6s', 'Ac'], [count($d36), count(array_unique($d36)), $d36[0], $d36[35]]);
    assert_eq(false, in_array('5s', $d36, true));
    $d52 = dk_deck(52);
    assert_eq([52, true], [count(array_unique($d52)), in_array('2c', $d52, true)]);
    assert_eq([true, false, true, false, false, true, false],
        [dk_beats('9c', 'Kc', 'h'), dk_beats('9c', '7c', 'h'), dk_beats('Ac', '6h', 'h'), dk_beats('6h', 'Ac', 'h'),
         dk_beats('7h', '6h', 'h'), dk_beats('6h', '7h', 'h'), dk_beats('9c', '9d', 'h')]);
    assert_eq([true, true, false, false, false, false], [dk_card_ok('10s'), dk_card_ok('Qd'), dk_card_ok('1s'),
        dk_card_ok('Xh'), dk_card_ok('10x'), dk_card_ok(10)]);
    assert_eq([14, 10, 'd'], [dk_rank('Ad'), dk_rank('10s'), dk_suit('10d')]);
    assert_eq(['7c', '6h', '7c'], [dk_low_card(['Ah', '7c', '6h', '9s'], 'h'), dk_low_card(['Ah', '6h'], 'h'),
        dk_low_card(['9s', '7c', '7s'], 'h')]);
    assert_eq([6, 8], [dk_max_players(36), dk_max_players(52)]);
});

test('раздача: по 6, козырь снизу, первым ходит младший козырь', function () {
    $g = dk_deal(dkt_lobby([7, 20, 44]), cm_seq([0]), DKT_T0);
    $st = $g['st'];
    assert_eq([6, 6, 6], array_map('count', dkt_field($g, 'hand')));
    assert_eq(18, count($st['deck']));
    $all = array_merge($st['deck'], ...dkt_field($g, 'hand'));
    sort($all);
    $want = dk_deck(36);
    sort($want);
    assert_eq($want, $all, 'вся колода, без повторов');
    assert_eq(dk_suit($st['deck'][0]), $st['trump']);
    $low = 99;
    $who = $g['players'][0]['id'];
    foreach ($g['players'] as $p) {
        foreach ($p['hand'] as $c) {
            if (dk_suit($c) === $st['trump'] && dk_rank($c) < $low) { $low = dk_rank($c); $who = $p['id']; }
        }
    }
    assert_eq($who, $st['att'], 'младший козырь');
    assert_eq($g['players'][dk_next($g, dk_seat($g, $who))]['id'], $st['def']);
    assert_eq(['play', 1, 'lead', DKT_T0 + DKT_TURN, ['start'], -1], [$g['phase'], $g['round'], $st['wait'], $g['due_at'],
        dkt_types($g), $g['fool']]);

    $keep = function (int $a, int $b): int { return $b; };
    $g = dk_deal(dkt_lobby([7, 20]), $keep, DKT_T0);
    assert_eq(['Ac', 'Qc', '10c', '8c', '6c', 'Kd'], dkt_hand($g, 7));
    assert_eq(['Kc', 'Jc', '9c', '7c', 'Ad', 'Qd'], dkt_hand($g, 20));
    assert_eq(['s', '6s', 24], [$g['st']['trump'], $g['st']['deck'][0], count($g['st']['deck'])]);
    assert_eq([20, 7], [$g['st']['att'], $g['st']['def']], 'козырей нет — жребий');

    $g = dkt_lobby([7, 20, 44]);
    $g['phase'] = 'end';
    $g['round'] = 1;
    $g['fool'] = 20;
    $g['players'][1]['caught'] = true;
    $g['players'][2]['place'] = 1;
    $g = dk_deal($g, $keep, DKT_T0);
    assert_eq([7, 20, 2], [$g['st']['att'], $g['st']['def'], $g['round']], 'ещё раз — под дурака');
    assert_eq([[false, false, false], [0, 0, 0], -1], [dkt_field($g, 'caught'), dkt_field($g, 'place'), $g['fool']]);

    $g = dk_deal(dkt_lobby([1, 2, 3, 4, 5, 6]), $keep, DKT_T0);
    $v = cm_durak_view($g, 1, DKT_T0);
    assert_eq([0, null, 's'], [$v['deck'], $v['bottom'], $v['trump']], 'шестеро — колода роздана целиком');
    assert_eq('6s', dkt_hand($g, 6)[5]);
});

test('заход и подкидывание: очередь, номинал со стола, пасы снимает новая карта', function () {
    $g = dkt_g([7 => ['9c', 'Qs', '9d', 'Ah'], 20 => ['Kc', '6h', '8s', '7d'], 44 => ['Ks', '9s', '6d']], ['deck' => ['Kh', 'Jd']]);
    assert_eq('turn', dkt_err($g, 20, ['act' => 'play', 'card' => '8s']), 'заходит атакующий');
    assert_eq('card', dkt_err($g, 7, ['act' => 'play', 'card' => '2c']));
    assert_eq('card', dkt_err($g, 7, ['act' => 'play', 'card' => 'zz']));
    assert_eq('card', dkt_err($g, 7, ['act' => 'play']));
    assert_eq('player', dkt_err($g, 99, ['act' => 'play', 'card' => '9c']));
    $g = dkt_ok($g, 7, ['act' => 'play', 'card' => '9c'], DKT_T0 + 1000);
    assert_eq([[dkt_pair('9c', 7)], 'def', DKT_T0 + 1000 + DKT_TURN], [$g['st']['table'], $g['st']['wait'], $g['due_at']]);
    assert_eq(['Qs', '9d', 'Ah'], dkt_hand($g, 7));
    assert_eq('turn', dkt_err($g, 20, ['act' => 'play', 'card' => '8s']), 'защищающийся не подкидывает');
    assert_eq('rule', dkt_err($g, 7, ['act' => 'play', 'card' => 'Qs']), 'дамы на столе нет');
    $g = dkt_ok($g, 44, ['act' => 'play', 'card' => '9s']);
    assert_eq('rule', dkt_err($g, 20, ['act' => 'beat', 'card' => '8s', 'on' => 0]));
    assert_eq('card', dkt_err($g, 20, ['act' => 'beat', 'card' => 'Kc', 'on' => 5]));
    assert_eq('card', dkt_err($g, 20, ['act' => 'beat', 'card' => 'Kc', 'on' => '0']));
    assert_eq('turn', dkt_err($g, 7, ['act' => 'beat', 'card' => 'Ah', 'on' => 0]));
    $g = dkt_ok($g, 20, ['act' => 'beat', 'card' => 'Kc', 'on' => 0]);
    $g = dkt_ok($g, 20, ['act' => 'beat', 'card' => '6h', 'on' => 1]);
    assert_eq('card', dkt_err($g, 20, ['act' => 'beat', 'card' => '8s', 'on' => 0]), 'пара уже побита');
    assert_eq('throw', $g['st']['wait']);
    $g = dkt_ok($g, 7, ['act' => 'pass']);
    assert_eq(['throw', [true, false, false]], [$g['st']['wait'], dkt_field($g, 'passed')]);
    assert_eq(null, dkt_apply($g, 7, ['act' => 'pass'])[1], 'второй пас ничего не меняет');
    assert_eq('turn', dkt_err($g, 20, ['act' => 'pass']));
    $g = dkt_ok($g, 44, ['act' => 'play', 'card' => 'Ks']);
    assert_eq(['def', [false, false, false]], [$g['st']['wait'], dkt_field($g, 'passed')], 'новая карта снимает пасы');
    assert_eq(['play', 'play', 'beat', 'beat', 'pass', 'play'], dkt_types($g));
    assert_eq([1, 2, 3, 4, 5, 6], array_column($g['log'], 'n'));
});

test('беру: подкидывать можно, потом всё в руку, добор, ходит следующий', function () {
    $g = dkt_g([7 => ['9c', '9d', 'Qs'], 20 => ['Kc', '8s']], ['deck' => ['Kh', '7c', '6c']]);
    $g = dkt_ok($g, 7, ['act' => 'play', 'card' => '9c']);
    assert_eq('turn', dkt_err($g, 7, ['act' => 'take']));
    $g = dkt_ok($g, 20, ['act' => 'take']);
    assert_eq([true, 'throw'], [$g['st']['took'], $g['st']['wait']]);
    assert_eq('turn', dkt_err($g, 20, ['act' => 'beat', 'card' => 'Kc', 'on' => 0]));
    assert_eq(['', null], array_slice(dkt_apply($g, 20, ['act' => 'take']), 0, 2));
    $g = dkt_ok($g, 7, ['act' => 'play', 'card' => '9d']);
    assert_eq(['Kc', '8s', '9c', '9d'], dkt_hand($g, 20));
    assert_eq(['Qs', '6c', '7c', 'Kh'], dkt_hand($g, 7));
    assert_eq([[], [], 'lead', 7, 20, false, true], [$g['st']['table'], $g['st']['deck'], $g['st']['wait'], $g['st']['att'],
        $g['st']['def'], $g['st']['took'], $g['st']['first']]);
    $tail = array_slice($g['log'], -2);
    assert_eq([['took', 20, 2], ['draw', 7, 3]], [[$tail[0]['t'], $tail[0]['by'], $tail[0]['count']], [$tail[1]['t'], $tail[1]['by'], $tail[1]['count']]]);
    $g = dkt_g([7 => ['9c'], 20 => ['Kc']], ['deck' => ['Kh', '7c', '8c', '8d', '8s', '7s', '7d', '6c']]);
    $g = dkt_ok($g, 7, ['act' => 'play', 'card' => '9c']);
    $g = dkt_ok($g, 20, ['act' => 'beat', 'card' => 'Kc', 'on' => 0]);
    assert_eq('turn', dkt_err($g, 20, ['act' => 'take']), 'всё побито — раунд уже закрыт');
});

test('бито и пределы: 5 карт до первого отбоя, 6 после, не больше карт защищающегося', function () {
    $g = dkt_g([7 => ['6c', 'Ad'], 20 => ['7c', 'Qs']], ['deck' => ['Kh', '8c', '8d', '8s']]);
    $g = dkt_ok($g, 7, ['act' => 'play', 'card' => '6c']);
    $g = dkt_ok($g, 20, ['act' => 'beat', 'card' => '7c', 'on' => 0]);
    assert_eq([[], 2, false, 20, 7, 'lead'], [$g['st']['table'], $g['st']['out'], $g['st']['first'], $g['st']['att'],
        $g['st']['def'], $g['st']['wait']]);
    assert_eq(['Ad', '8s', '8d', '8c', 'Kh'], dkt_hand($g, 7));
    assert_eq(['bito', 'draw'], array_slice(dkt_types($g), -2));

    $five = [dkt_pair('6s', 7, 'Ks', 20), dkt_pair('6d', 7, 'Kd', 20), dkt_pair('7s', 44, 'Qs', 20),
             dkt_pair('7d', 7, 'Qd', 20), dkt_pair('8s', 44, 'As', 20)];
    $hands = [7 => ['8d', '2c'], 20 => ['Jh', 'Jc', '10c'], 44 => ['6h', '9c']];
    $g = dkt_g($hands, ['table' => $five, 'deck' => ['Kh']]);
    assert_eq('limit', dkt_err($g, 7, ['act' => 'play', 'card' => '8d']), 'до первого «бито» — 5');
    $g = dkt_g($hands, ['table' => $five, 'deck' => ['Kh'], 'first' => false]);
    $g = dkt_ok($g, 7, ['act' => 'play', 'card' => '8d']);
    assert_eq('limit', dkt_err($g, 44, ['act' => 'play', 'card' => '6h']), 'шестая — последняя');

    $g = dkt_g([7 => ['9c', '9d'], 20 => ['Ac'], 44 => ['9s']], ['deck' => ['Kh']]);
    $g = dkt_ok($g, 7, ['act' => 'play', 'card' => '9c']);
    assert_eq('limit', dkt_err($g, 44, ['act' => 'play', 'card' => '9s']), 'у защищающегося одна карта');
});

test('перевод: тот же номинал, ничего не побито, у следующего хватает карт', function () {
    $hands = [7 => ['9c', 'Qs'], 20 => ['9h', '9d', 'Kc'], 44 => ['As', '10d', 'Jc']];
    $g = dkt_ok(dkt_g($hands, ['trump' => 's', 'deck' => ['Ks']]), 7, ['act' => 'play', 'card' => '9c']);
    assert_eq('rule', dkt_err($g, 20, ['act' => 'flip', 'card' => '9h']), 'не переводной');
    $o = ['trump' => 's', 'deck' => ['Ks'], 'rules' => ['flip' => true]];
    assert_eq('turn', dkt_err(dkt_g($hands, $o), 20, ['act' => 'flip', 'card' => '9h']), 'на пустой стол не переводят');
    $g = dkt_ok(dkt_g($hands, $o), 7, ['act' => 'play', 'card' => '9c']);
    assert_eq('rule', dkt_err($g, 20, ['act' => 'flip', 'card' => 'Kc']));
    assert_eq('turn', dkt_err($g, 44, ['act' => 'flip', 'card' => '10d']));
    assert_eq('card', dkt_err($g, 20, ['act' => 'flip', 'card' => '9s']));
    $f = dkt_ok($g, 20, ['act' => 'flip', 'card' => '9h']);
    assert_eq([20, 44, 'def', ['9c', '9h']], [$f['st']['att'], $f['st']['def'], $f['st']['wait'], array_column($f['st']['table'], 'a')]);
    assert_eq('flip', dkt_types($f)[1]);
    assert_eq('turn', dkt_err($f, 20, ['act' => 'flip', 'card' => '9d']), 'переводивший уже не защищается');
    $b = dkt_ok($g, 20, ['act' => 'beat', 'card' => 'Kc', 'on' => 0]);
    assert_eq('turn', dkt_err($b, 20, ['act' => 'flip', 'card' => '9d']), 'всё побито — раунд закрыт');
    $g2 = dkt_ok(dkt_g([7 => ['9c', '9s', 'Qs'], 20 => ['9h', 'Kc', '8d'], 44 => ['As', '10d', 'Jc']], $o), 7, ['act' => 'play', 'card' => '9c']);
    $g2 = dkt_ok($g2, 7, ['act' => 'play', 'card' => '9s']);
    $g2 = dkt_ok($g2, 20, ['act' => 'beat', 'card' => 'Kc', 'on' => 0]);
    assert_eq('rule', dkt_err($g2, 20, ['act' => 'flip', 'card' => '9h']), 'одна уже побита');
    $t = dkt_ok(dkt_g($hands, $o), 7, ['act' => 'play', 'card' => '9c']);
    $t = dkt_ok($t, 20, ['act' => 'take']);
    assert_eq('turn', dkt_err($t, 20, ['act' => 'flip', 'card' => '9h']), 'после «беру»');
    $few = dkt_ok(dkt_g([7 => ['9c', 'Qs'], 20 => ['9h', 'Kc'], 44 => ['As']], $o), 7, ['act' => 'play', 'card' => '9c']);
    assert_eq('rule', dkt_err($few, 20, ['act' => 'flip', 'card' => '9h']), 'у следующего одна карта на две');
    $two = dkt_ok(dkt_g([7 => ['9c', 'Ad', 'Qs'], 20 => ['9h', 'Kc']], $o), 7, ['act' => 'play', 'card' => '9c']);
    $two = dkt_ok($two, 20, ['act' => 'flip', 'card' => '9h']);
    assert_eq([20, 7], [$two['st']['att'], $two['st']['def']], 'вдвоём перевод возвращает ход');
});

test('кто подкидывает: соседи — атакующий и игрок после защищающегося', function () {
    $hands = [7 => ['9c', 'Ah'], 20 => ['Kc', 'Ad'], 44 => ['9s', 'As'], 55 => ['9d', 'Ac']];
    $g = dkt_ok(dkt_g($hands, ['rules' => ['throw' => 'near'], 'deck' => ['Kh']]), 7, ['act' => 'play', 'card' => '9c']);
    assert_eq([0, 2], dk_throwers($g));
    assert_eq('turn', dkt_err($g, 55, ['act' => 'play', 'card' => '9d']));
    assert_eq('turn', dkt_err($g, 55, ['act' => 'pass']));
    dkt_ok($g, 44, ['act' => 'play', 'card' => '9s']);
    $g = dkt_ok(dkt_g($hands, ['deck' => ['Kh']]), 7, ['act' => 'play', 'card' => '9c']);
    assert_eq([0, 2, 3], dk_throwers($g));
    dkt_ok($g, 55, ['act' => 'play', 'card' => '9d']);
    $g = dkt_ok(dkt_g([7 => ['9c', 'Ah'], 20 => ['Kc', 'Ad']], ['rules' => ['throw' => 'near'], 'deck' => ['Kh']]), 7,
        ['act' => 'play', 'card' => '9c']);
    assert_eq([0], dk_throwers($g), 'вдвоём — один атакующий');
});

test('выбывание: колода пуста — вышел, последний с картами — дурак', function () {
    $g = dkt_g([7 => ['6c'], 20 => ['7c', 'Ah'], 44 => ['8s']]);
    $g = dkt_ok($g, 7, ['act' => 'play', 'card' => '6c']);
    $g = dkt_ok($g, 20, ['act' => 'beat', 'card' => '7c', 'on' => 0]);
    assert_eq([[1, 0, 0], 20, 44, 'lead'], [dkt_field($g, 'place'), $g['st']['att'], $g['st']['def'], $g['st']['wait']]);
    assert_eq(['bito', 'outp'], array_slice(dkt_types($g), -2));
    assert_eq('turn', dkt_err($g, 7, ['act' => 'pass']), 'вышедший не ходит');
    $g = dkt_ok($g, 20, ['act' => 'play', 'card' => 'Ah']);
    assert_eq('rule', dkt_err($g, 44, ['act' => 'beat', 'card' => '8s', 'on' => 0]));
    $g = dkt_ok($g, 44, ['act' => 'take'], DKT_T0 + 5000);
    assert_eq(['end', 44, 'fool', [1, 2, 0]], [$g['phase'], $g['fool'], $g['why'], dkt_field($g, 'place')]);
    assert_eq([DKT_T0 + 5000, DKT_T0 + 5000 + 600000], [$g['phase_at'], $g['due_at']]);
    $end = $g['log'][count($g['log']) - 1];
    assert_eq(['end', 44, 'fool', [7, 20, 44]], [$end['t'], $end['fool'], $end['why'], $end['ids']]);
    assert_eq('phase', dkt_err($g, 7, ['act' => 'play', 'card' => '6c']));
});

test('ничья: последние вышли вместе', function () {
    $g = dkt_g([7 => ['6c'], 20 => ['7c']]);
    $g = dkt_ok($g, 7, ['act' => 'play', 'card' => '6c']);
    $g = dkt_ok($g, 20, ['act' => 'beat', 'card' => '7c', 'on' => 0]);
    assert_eq(['end', 0, 'draw', [1, 2]], [$g['phase'], $g['fool'], $g['why'], dkt_field($g, 'place')]);
});

test('добор: от зашедшего первым по кругу, защищающийся последним; без карт закрывает раунд сразу', function () {
    $g = dkt_g([7 => ['6c', 'Ad'], 20 => ['7c', '8d'], 44 => ['6d', '9s']], ['deck' => ['Kh', 'Qs']]);
    $g = dkt_ok($g, 7, ['act' => 'play', 'card' => '6c']);
    $g = dkt_ok($g, 44, ['act' => 'play', 'card' => '6d']);
    $g = dkt_ok($g, 20, ['act' => 'beat', 'card' => '7c', 'on' => 0]);
    $g = dkt_ok($g, 20, ['act' => 'beat', 'card' => '8d', 'on' => 1]);
    assert_eq([['Ad', 'Qs', 'Kh'], ['9s'], []], [dkt_hand($g, 7), dkt_hand($g, 44), dkt_hand($g, 20)]);
    assert_eq([[0, 1, 0], 44, 7, 4], [dkt_field($g, 'place'), $g['st']['att'], $g['st']['def'], $g['st']['out']]);
    $draws = array_values(array_filter($g['log'], function ($e) { return $e['t'] === 'draw'; }));
    assert_eq([[7, 2]], array_map(function ($e) { return [$e['by'], $e['count']]; }, $draws));
    assert_eq([0, null], [cm_durak_view($g, 7, DKT_T0)['deck'], cm_durak_view($g, 7, DKT_T0)['bottom']]);
});

test('просрочки: заход — младшая карта, защита — «беру», подкидывание — пас; три подряд — дурак', function () {
    $hands = [7 => ['Ah', '7c', '9s'], 20 => ['Kc', '8d', '10s']];
    $deck = ['Kh', '6c', '6d', '6s', '6h', '7d', '7s'];
    $rand = cm_seq([0]);
    assert_eq(null, dk_advance(dkt_g($hands, ['deck' => $deck]), DKT_T0 + DKT_TURN - 1, $rand));
    $g = dk_advance(dkt_g($hands, ['deck' => $deck]), DKT_T0 + DKT_TURN, $rand);
    assert_eq([['7c'], [1, 0], 'def', DKT_T0 + 2 * DKT_TURN], [array_column($g['st']['table'], 'a'), dkt_field($g, 'late'),
        $g['st']['wait'], $g['due_at']]);
    $e = $g['log'][0];
    assert_eq(['play', 7, '7c', true], [$e['t'], $e['by'], $e['card'], $e['auto']]);
    $g = dk_advance($g, DKT_T0 + 2 * DKT_TURN, $rand);
    assert_eq([[1, 1], 7, 20, 'lead', DKT_T0 + 3 * DKT_TURN], [dkt_field($g, 'late'), $g['st']['att'], $g['st']['def'],
        $g['st']['wait'], $g['due_at']]);
    assert_eq(['play', 'take', 'took', 'draw', 'draw'], dkt_types($g));
    assert_eq(true, $g['log'][1]['auto']);
    $own = dkt_ok($g, 7, ['act' => 'play', 'card' => 'Ah']);
    assert_eq([0, 1], dkt_field($own, 'late'), 'свой ход обнуляет');

    $g = dk_advance(dkt_g($hands, ['deck' => $deck]), DKT_T0 + 300000, $rand);
    assert_eq(['end', 7, 'late', DKT_T0 + 5 * DKT_TURN, [3, 2]], [$g['phase'], $g['fool'], $g['why'], $g['phase_at'],
        dkt_field($g, 'late')], 'сроки догоняются по порядку');

    $g = dkt_g([7 => ['9c', 'Kd'], 20 => ['Kc', 'Ad'], 44 => ['9d', 'Qs']], ['deck' => ['Kh', '6c', '6d', '6s']]);
    $g = dkt_ok($g, 7, ['act' => 'play', 'card' => '9c']);
    $g = dkt_ok($g, 20, ['act' => 'beat', 'card' => 'Kc', 'on' => 0]);
    assert_eq('throw', $g['st']['wait']);
    $g = dk_advance($g, DKT_T0 + DKT_TURN, $rand);
    assert_eq([[1, 0, 1], 'lead', 20, 2], [dkt_field($g, 'late'), $g['st']['wait'], $g['st']['att'], $g['st']['out']]);
    assert_eq(['pass', 'pass', 'bito'], array_slice(dkt_types($g), 2, 3));
});

test('сдаться: в партии — дурак, зритель и вышедший не сдаются', function () {
    $g = dkt_g([7 => ['9c'], 20 => ['Kc'], 44 => ['Qs']], ['deck' => ['Kh']]);
    assert_eq('player', dkt_err($g, 99, ['act' => 'leave']));
    $e = dkt_ok($g, 20, ['act' => 'leave'], DKT_T0 + 7);
    assert_eq(['end', 20, 'gave', DKT_T0 + 7], [$e['phase'], $e['fool'], $e['why'], $e['phase_at']]);
    $g['players'][2]['place'] = 1;
    assert_eq('turn', dkt_err($g, 44, ['act' => 'leave']));
});

test('шулерство: неверная карта проходит молча, поймали — карта шулеру, дальше честно', function () {
    $hands = [7 => ['9c', 'Qs', 'Ad'], 20 => ['7c', 'Kd', '8s', 'Jd'], 44 => ['Qd', 'Ks', '6h']];
    $o = ['deck' => ['Kh', '10s', '10d', '10c'], 'rules' => ['cheat' => true]];
    $honest = dkt_ok(dkt_g($hands, ['deck' => $o['deck']]), 7, ['act' => 'play', 'card' => '9c']);
    assert_eq('rule', dkt_err($honest, 20, ['act' => 'beat', 'card' => '7c', 'on' => 0]));
    assert_eq('rule', dkt_err($honest, 7, ['act' => 'catch', 'card' => '9c']), 'ловить можно только с шулерством');

    $g = dkt_ok(dkt_g($hands, $o), 7, ['act' => 'play', 'card' => '9c']);
    $g = dkt_ok($g, 20, ['act' => 'beat', 'card' => '7c', 'on' => 0]);
    assert_eq([true, 'throw'], [$g['st']['table'][0]['dx'], $g['st']['wait']]);
    $g = dkt_ok($g, 44, ['act' => 'play', 'card' => 'Qd']);
    $g = dkt_ok($g, 20, ['act' => 'beat', 'card' => 'Kd', 'on' => 1]);
    assert_eq([true, false], [$g['st']['table'][1]['ax'], $g['st']['table'][1]['dx']]);
    foreach ([7, 20, 44, 99] as $uid) {
        $json = json_encode(cm_durak_view($g, $uid, DKT_T0));
        assert_true(strpos($json, '"ax"') === false && strpos($json, '"dx"') === false && strpos($json, 'bad') === false, $json);
    }
    assert_eq('player', dkt_err($g, 99, ['act' => 'catch', 'card' => 'Qd']), 'зритель не ловит');
    assert_eq('card', dkt_err($g, 7, ['act' => 'catch', 'card' => 'As']));
    assert_eq(['', null, 'honest'], dkt_apply($g, 20, ['act' => 'catch', 'card' => '9c']));
    assert_eq(['', null, 'honest'], dkt_apply($g, 7, ['act' => 'catch', 'card' => 'Kd']));

    $c = dkt_ok($g, 7, ['act' => 'catch', 'card' => 'Qd'], DKT_T0 + 500);
    assert_eq([['9c'], ['7c']], [array_column($c['st']['table'], 'a'), array_column($c['st']['table'], 'd')]);
    assert_eq([['Ks', '6h', 'Qd'], ['8s', 'Jd', 'Kd']], [dkt_hand($c, 44), dkt_hand($c, 20)], 'шулеру — его карта, отбившему — своя');
    assert_eq([false, false, true], dkt_field($c, 'caught'));
    $e = $c['log'][count($c['log']) - 1];
    assert_eq(['caught', 7, 44, 'Qd'], [$e['t'], $e['by'], $e['who'], $e['card']]);
    assert_eq(DKT_T0 + 500 + DKT_TURN, $c['due_at'], 'раунд продолжается с нового срока');
    assert_eq('rule', dkt_err($c, 44, ['act' => 'play', 'card' => 'Qd']), 'пойманный — только честно');

    $c = dkt_ok($c, 44, ['act' => 'catch', 'card' => '7c']);
    assert_eq([[null], 'def', [false, true, true]], [array_column($c['st']['table'], 'd'), $c['st']['wait'], dkt_field($c, 'caught')]);
    assert_eq(['8s', 'Jd', 'Kd', '7c'], dkt_hand($c, 20));
    assert_eq('rule', dkt_err($c, 20, ['act' => 'beat', 'card' => '8s', 'on' => 0]));
    assert_eq('rule', dkt_err($c, 20, ['act' => 'beat', 'card' => 'Kd', 'on' => 0]));
    dkt_ok($c, 20, ['act' => 'take']);

    $own = dkt_ok(dkt_g($hands, $o), 7, ['act' => 'play', 'card' => '9c']);
    $own = dkt_ok($own, 20, ['act' => 'beat', 'card' => '7c', 'on' => 0]);
    assert_eq(['', null, null], dkt_apply($own, 20, ['act' => 'catch', 'card' => '7c']), 'себя не ловят');

    $flip = dkt_ok(dkt_g($hands, ['deck' => $o['deck'], 'rules' => ['cheat' => true, 'flip' => true]]), 7, ['act' => 'play', 'card' => '9c']);
    assert_eq('rule', dkt_err($flip, 20, ['act' => 'flip', 'card' => 'Kd']), 'перевод всегда честный');
});

test('шулерство: стол держится 3 с, в это время только ловят; поймали — раунд идёт дальше', function () {
    $o = ['deck' => ['Kh', '6c', '6d', '6s'], 'rules' => ['cheat' => true]];
    $g = dkt_ok(dkt_g([7 => ['9c', 'Ad'], 20 => ['Kc', '8s']], $o), 7, ['act' => 'play', 'card' => '9c']);
    $g = dkt_ok($g, 20, ['act' => 'beat', 'card' => 'Kc', 'on' => 0]);
    assert_eq('throw', $g['st']['wait'], 'с шулерством подкинуть можно любую — пас не сам');
    $g = dkt_ok($g, 7, ['act' => 'pass'], DKT_T0 + 100);
    assert_eq(['grace', DKT_T0 + 3100], [$g['st']['wait'], $g['due_at']]);
    assert_eq(3000, cm_durak_view($g, 7, DKT_T0)['span']);
    assert_eq('turn', dkt_err($g, 7, ['act' => 'play', 'card' => 'Ad']));
    assert_eq('turn', dkt_err($g, 20, ['act' => 'take']));
    assert_eq(['', null, 'honest'], dkt_apply($g, 7, ['act' => 'catch', 'card' => 'Kc']));
    $n = dk_advance($g, DKT_T0 + 3100, cm_seq([0]));
    assert_eq(['lead', 20, 2], [$n['st']['wait'], $n['st']['att'], $n['st']['out']]);

    $g = dkt_ok(dkt_g([7 => ['9c', 'Ad'], 20 => ['Kc', '8s']], $o), 7, ['act' => 'play', 'card' => '9c']);
    $g = dkt_ok($g, 20, ['act' => 'beat', 'card' => '8s', 'on' => 0]);
    $g = dkt_ok($g, 7, ['act' => 'pass']);
    assert_eq('grace', $g['st']['wait']);
    $g = dkt_ok($g, 7, ['act' => 'catch', 'card' => '8s'], DKT_T0 + 2000);
    assert_eq(['def', DKT_T0 + 2000 + DKT_TURN, ['Kc', '8s']], [$g['st']['wait'], $g['due_at'], dkt_hand($g, 20)]);
});

test('вид: своя рука только себе, чужие руки — только после партии, журнал — последние 30', function () {
    $g = dkt_ok(dkt_g([7 => ['9c', 'Qs'], 20 => ['Kc', '8d']], ['deck' => ['Kh', '6c']]), 7, ['act' => 'play', 'card' => '9c']);
    $v = cm_durak_view($g, 7, DKT_T0 + 1);
    assert_eq(['id' => 7, 'seat' => 0, 'hand' => ['Qs']], $v['me']);
    assert_eq([7, 20, 'def', 30000, 2, 'h', 'Kh', DKT_T0 + 1], [$v['att'], $v['def'], $v['wait'], $v['span'], $v['deck'],
        $v['trump'], $v['bottom'], $v['now']]);
    assert_eq([['a' => '9c', 'ab' => 7, 'd' => null, 'db' => null]], $v['table']);
    assert_eq(['id' => 20, 'name' => 'U20', 'username' => 'user20', 'cards' => 2, 'place' => 0, 'late' => 0, 'caught' => false,
               'passed' => false], $v['players'][1]);
    assert_eq(false, array_key_exists('hands', $v));
    $s = cm_durak_view($g, 99, DKT_T0);
    assert_eq(null, $s['me']);
    assert_true(strpos(json_encode($s), 'Qs') === false && strpos(json_encode($s), '8d') === false, 'чужих карт не видно');
    $e = dkt_ok($g, 20, ['act' => 'leave']);
    $v = cm_durak_view($e, 99, DKT_T0);
    assert_eq([['7' => ['Qs'], '20' => ['Kc', '8d']], 20, 'gave', null, null, 600000],
        [$v['hands'], $v['fool'], $v['why'], $v['att'], $v['wait'], $v['span']]);
    for ($i = 0; $i < 40; $i++) { $e = dk_log($e, ['t' => 'pass', 'by' => 7, 'auto' => false]); }
    $v = cm_durak_view($e, 7, DKT_T0);
    assert_eq([30, $e['seq'], $e['seq'] - 29], [count($v['log']), $v['seq'], $v['log'][0]['n']]);
    assert_true(count($e['log']) <= CM_DURAK_KEEP);
    $l = cm_durak_view(dkt_lobby([7]), 7, DKT_T0);
    assert_eq(['lobby', null, null, null, true, CM_DURAK_RULES], [$l['phase'], $l['wait'], $l['trump'], $l['fool'], $l['talk'], $l['rules']]);
});

test('команда: комната с кнопкой, повтор у создателя — та же; ответом на чужое без точки — молча', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = dkt_room($pdo, $log);
    assert_eq(1, $id);
    $m = cm_calls($log, 'sendMessage')[0][1];
    assert_true(strpos($m['text'], 'Дурак · комната') !== false, $m['text']);
    assert_eq('https://t.me/MaknemyBot?startapp=dk1', $m['reply_markup']['inline_keyboard'][0][0]['url']);
    $g = cm_durak_get($pdo, 1);
    assert_eq(['lobby', 7, [7], 'U7', 'user7', CM_DURAK_RULES, DKT_T0 + 900000, 0, -1],
        [$g['phase'], $g['host_id'], array_column($g['players'], 'id'), $g['players'][0]['name'], $g['players'][0]['u'],
         $g['rules'], $g['due_at'], $g['round'], $g['fool']]);
    assert_true($g['msg_id'] > 0);
    cm_do(cm_ctx_for($pdo, $log, 7), 'дурак');
    assert_eq(1, (int)$pdo->query('SELECT COUNT(*) FROM cm_durak')->fetchColumn());
    assert_eq(cm_t('durak_busy'), cm_last_text($log));
    assert_eq(2, dkt_room($pdo, $log, 20), 'у другого — своя');

    $n = count($log);
    cm_do(cm_ctx_for($pdo, $log, 30, '', ['reply_to_message' => cm_gmsg(21, 'сам такой')]), 'дурак');
    assert_eq([$n, 2], [count($log), (int)$pdo->query('SELECT COUNT(*) FROM cm_durak')->fetchColumn()], 'ругательство — не команда');
    assert_eq(3, dkt_room($pdo, $log, 30, '/durak', ['reply_to_message' => cm_gmsg(21, 'сыграем')]), 'с префиксом — команда');
    assert_eq(4, dkt_room($pdo, $log, 31, 'дурак', ['reply_to_message' => cm_gmsg(31, 'го')]), 'ответом на своё — можно');
    assert_eq('durak', cm_parse('/durak', CM_BOT)['handler']);
    assert_eq('durak_top', cm_parse('топ дурак', CM_BOT)['handler']);
    assert_eq('durak_top', cm_parse('дурак топ', CM_BOT)['handler']);
    $ctx = cm_ctx_for($pdo, $log, 7);
    assert_eq(false, cm_run_command($ctx, cm_parse('дурак ты', CM_BOT)), 'со словами без префикса — речь');
});

test('команда: без таблиц — «не настроено», без имени бота — отказ', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $pdo->exec('DROP TABLE cm_durak_chat');
    cm_do(cm_ctx_for($pdo, $log, 7), 'дурак');
    assert_eq(cm_t('not_ready2'), cm_last_text($log));
    assert_eq(0, cm_durak_tick($pdo, cm_cfg(), cm_rec($log), CM_NOW));
});

test('лобби: садятся до предела, правила — только создатель, начать — от двух', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = dkt_room($pdo, $log);
    assert_eq('few', dkt_do($pdo, $id, 7, ['act' => 'start'])[0]);
    [$g] = dkt_dok($pdo, $id, 20, ['act' => 'join']);
    assert_eq([7, 20], array_column($g['players'], 'id'));
    $rev = $g['rev'];
    [$g] = dkt_dok($pdo, $id, 20, ['act' => 'join']);
    assert_eq($rev, $g['rev'], 'второй раз — ничего');
    assert_eq('host', dkt_do($pdo, $id, 20, ['act' => 'rules', 'rules' => ['flip' => true]])[0]);
    assert_eq('rule', dkt_do($pdo, $id, 7, ['act' => 'rules', 'rules' => ['deck' => 40]])[0]);
    assert_eq('rule', dkt_do($pdo, $id, 7, ['act' => 'rules', 'rules' => ['flip' => 'yes']])[0]);
    assert_eq('rule', dkt_do($pdo, $id, 7, ['act' => 'rules', 'rules' => ['throw' => 'left']])[0]);
    assert_eq('rule', dkt_do($pdo, $id, 7, ['act' => 'rules', 'rules' => 'flip'])[0]);
    foreach ([44, 45, 46, 47] as $u) { dkt_dok($pdo, $id, $u, ['act' => 'join']); }
    assert_eq('full', dkt_do($pdo, $id, 48, ['act' => 'join'])[0], 'колодой 36 — шестеро');
    [$g] = dkt_dok($pdo, $id, 7, ['act' => 'rules', 'rules' => ['deck' => 52, 'flip' => true, 'throw' => 'near', 'cheat' => true]]);
    assert_eq(['deck' => 52, 'flip' => true, 'throw' => 'near', 'cheat' => true], $g['rules']);
    dkt_dok($pdo, $id, 48, ['act' => 'join']);
    dkt_dok($pdo, $id, 49, ['act' => 'join']);
    assert_eq('full', dkt_do($pdo, $id, 50, ['act' => 'join'])[0], 'колодой 52 — восемь');
    assert_eq('full', dkt_do($pdo, $id, 7, ['act' => 'rules', 'rules' => ['deck' => 36]])[0]);
    [$g] = dkt_dok($pdo, $id, 49, ['act' => 'leave']);
    assert_eq(7, count($g['players']));
    assert_eq('player', dkt_do($pdo, $id, 99, ['act' => 'leave'])[0]);
    assert_eq('phase', dkt_do($pdo, $id, 7, ['act' => 'play', 'card' => '9c'])[0]);
    assert_eq('host', dkt_do($pdo, $id, 20, ['act' => 'start'])[0]);
    [$g, $ev] = dkt_dok($pdo, $id, 7, ['act' => 'start']);
    assert_eq(['play', 1, 7], [$g['phase'], $g['round'], count(array_filter(array_map('count', array_column($g['players'], 'hand'))))]);
    assert_eq(['start'], array_column($ev, 't'));
    assert_eq('phase', dkt_do($pdo, $id, 50, ['act' => 'join'])[0]);
    assert_eq('phase', dkt_do($pdo, $id, 7, ['act' => 'rules', 'rules' => ['cheat' => false]])[0]);

    $id = dkt_room($pdo, $log, 60);
    dkt_dok($pdo, $id, 61, ['act' => 'join']);
    [$g, $ev] = dkt_dok($pdo, $id, 60, ['act' => 'leave']);
    assert_eq(['done', 'host', null], [$g['phase'], $g['why'], cm_durak_view($g, 60, DKT_T0)['fool']]);
    cm_durak_announce($pdo, cm_cfg(), cm_rec($log), $g, $ev, CM_NOW);
    $e = cm_calls($log, 'editMessageText');
    assert_eq(cm_t('durak_closed_lobby'), $e[count($e) - 1][1]['text']);
    assert_eq('over', dkt_do($pdo, $id, 61, ['act' => 'join'])[0]);
});

test('партия через базу: итог и счёт, сообщения в группе, «Ещё раз» под дурака, закрытие', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = dkt_room($pdo, $log);
    dkt_dok($pdo, $id, 20, ['act' => 'join']);
    [$g, $ev] = dkt_dok($pdo, $id, 7, ['act' => 'start']);
    cm_durak_announce($pdo, cm_cfg(), cm_rec($log), $g, $ev, CM_NOW);
    $e = cm_calls($log, 'editMessageText');
    $edit = $e[count($e) - 1][1];
    assert_true(strpos($edit['text'], 'Дурак · партия 1') !== false && strpos($edit['text'], 'Колода 36 · подкидной · подкидывают все') !== false,
        $edit['text']);
    assert_eq(cm_t('durak_btn_open'), $edit['reply_markup']['inline_keyboard'][0][0]['text']);
    $sent = count(cm_calls($log, 'sendMessage'));
    [$g, $ev] = dkt_dok($pdo, $id, 20, ['act' => 'leave'], DKT_T0 + 1000);
    assert_eq(['end', 20, 'gave'], [$g['phase'], $g['fool'], $g['why']]);
    assert_eq(['wins' => 1, 'losses' => 0, 'draws' => 0], cm_game_stat($pdo, CM_CHAT, 7, 'durak'));
    assert_eq(['wins' => 0, 'losses' => 1, 'draws' => 0], cm_game_stat($pdo, CM_CHAT, 20, 'durak'));
    cm_durak_announce($pdo, cm_cfg(), cm_rec($log), $g, $ev, CM_NOW);
    assert_eq($sent + 1, count(cm_calls($log, 'sendMessage')));
    assert_eq('🃏 Дурак — U20: сдаётся.', cm_last_text($log));
    [$g] = dkt_dok($pdo, $id, 44, ['act' => 'join'], DKT_T0 + 2000);
    [$g, $ev] = dkt_dok($pdo, $id, 7, ['act' => 'start'], DKT_T0 + 3000);
    assert_eq(['play', 2, 7, 20, -1], [$g['phase'], $g['round'], $g['st']['att'], $g['st']['def'], $g['fool']]);
    [$g, $ev] = dkt_dok($pdo, $id, 44, ['act' => 'leave'], DKT_T0 + 4000);
    [, $g, $ev] = cm_durak_do($pdo, $id, null, null, DKT_T0 + 4000 + 600000);
    assert_eq(['done', 44, 'gave'], [$g['phase'], $g['fool'], $g['why']], 'закрыта по сроку — итог остался');
    assert_eq(['close'], array_column($ev, 't'));
    cm_durak_announce($pdo, cm_cfg(), cm_rec($log), $g, $ev, CM_NOW);
    $e = cm_calls($log, 'editMessageText');
    $t = $e[count($e) - 1][1];
    assert_true(strpos($t['text'], cm_t('durak_closed')) !== false && strpos($t['text'], 'U44') !== false, $t['text']);
    assert_eq(cm_t('durak_btn_view'), $t['reply_markup']['inline_keyboard'][0][0]['text']);

    cm_durak_score($pdo, $g, ['t' => 'end', 'fool' => 0, 'why' => 'draw', 'ids' => [7, 20]]);
    assert_eq(['wins' => 2, 'losses' => 0, 'draws' => 1], cm_game_stat($pdo, CM_CHAT, 7, 'durak'));
});

test('cron: брошенная партия доигрывается, лобби и итог закрываются', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = dkt_room($pdo, $log);
    dkt_dok($pdo, $id, 20, ['act' => 'join']);
    dkt_dok($pdo, $id, 7, ['act' => 'start']);
    $send = cm_rec($log);
    assert_eq(0, cm_durak_tick($pdo, cm_cfg(), $send, CM_NOW + 29));
    assert_eq(1, cm_durak_tick($pdo, cm_cfg(), $send, CM_NOW + 600));
    $g = cm_durak_get($pdo, $id);
    assert_eq(['end', 'late'], [$g['phase'], $g['why']]);
    assert_true($g['phase_at'] <= DKT_T0 + 300000, 'не дольше пяти просрочек');
    assert_true(strpos(cm_last_text($log), 'три хода подряд') !== false, cm_last_text($log));
    assert_eq(1, cm_durak_tick($pdo, cm_cfg(), $send, CM_NOW + 1000));
    assert_eq('done', cm_durak_get($pdo, $id)['phase']);

    $id = dkt_room($pdo, $log, 30);
    assert_eq(0, cm_durak_tick($pdo, cm_cfg(), cm_rec($log), CM_NOW + 899));
    assert_eq(1, cm_durak_tick($pdo, cm_cfg(), cm_rec($log), CM_NOW + 900));
    $g = cm_durak_get($pdo, $id);
    assert_eq(['done', 'lobby'], [$g['phase'], $g['why']]);
    $e = cm_calls($log, 'editMessageText');
    assert_eq(cm_t('durak_closed_lobby'), $e[count($e) - 1][1]['text']);
});

test('гонка: запись по rev — второй запрос перечитывает', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = dkt_room($pdo, $log);
    $g = cm_durak_get($pdo, $id);
    $n = $g;
    $n['rules']['cheat'] = true;
    assert_true(cm_durak_save($pdo, $g, $n));
    assert_eq(false, cm_durak_save($pdo, $g, $n), 'старый rev — не пишется');
    assert_eq(true, cm_durak_get($pdo, $id)['rules']['cheat']);
});

test('хранение: стол с пометками и руки переживают запись', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = dkt_room($pdo, $log);
    dkt_dok($pdo, $id, 20, ['act' => 'join']);
    dkt_dok($pdo, $id, 7, ['act' => 'rules', 'rules' => ['cheat' => true]]);
    [$g] = dkt_dok($pdo, $id, 7, ['act' => 'start']);
    $att = $g['st']['att'];
    $def = $g['st']['def'];
    $card = dkt_hand($g, $att)[0];
    [$g] = dkt_dok($pdo, $id, $att, ['act' => 'play', 'card' => $card]);
    $bad = '';
    foreach (dkt_hand($g, $def) as $c) {
        if (!dk_beats($card, $c, $g['st']['trump'])) { $bad = $c; break; }
    }
    if ($bad === '') { throw new RuntimeException('раздача без слабой карты'); }
    [$g] = dkt_dok($pdo, $id, $def, ['act' => 'beat', 'card' => $bad, 'on' => 0]);
    $g = cm_durak_get($pdo, $id);
    assert_eq([$card, $bad, true, false], [$g['st']['table'][0]['a'], $g['st']['table'][0]['d'], $g['st']['table'][0]['dx'],
        $g['st']['table'][0]['ax']]);
    [$e, $g, , $note] = dkt_do($pdo, $id, $def, ['act' => 'catch', 'card' => $card]);
    assert_eq(['', 'honest'], [$e, $note]);
    [$e, $g, $ev, $note] = dkt_do($pdo, $id, $att, ['act' => 'catch', 'card' => $bad]);
    assert_eq(['', null, ['caught']], [$e, $note, array_column($ev, 't')]);
    assert_eq(true, $g['players'][dk_seat($g, $def)]['caught']);
});

test('чат: пишут игроки и зрители, текст чистится, закрытие стирает переписку', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = dkt_room($pdo, $log);
    $say = function (int $uid, string $text) use ($pdo, $id) {
        return cm_durak_say($pdo, cm_durak_get($pdo, $id), dkt_user($uid), $text, DKT_T0);
    };
    [$e, $m] = $say(7, "  раздавай\nуже  ");
    assert_eq('', $e);
    assert_eq(['from' => 7, 'name' => 'U7', 'text' => 'раздавай уже', 'at' => DKT_T0], array_diff_key($m, ['id' => 0]));
    [$e, $s] = $say(99, 'я посмотрю');
    assert_eq(['', 'U99'], [$e, $s['name']], 'зритель пишет');
    assert_eq('empty', $say(7, " \n\t ")[0]);
    [, $link] = $say(7, 'заходи на evil.ru');
    assert_true(strpos($link['text'], 'evil.ru') === false, $link['text']);
    $g = cm_durak_get($pdo, $id);
    assert_eq([7, 99, 7], array_column(cm_durak_chat($pdo, $g, 0), 'from'));
    assert_eq([$link['id']], array_column(cm_durak_chat($pdo, $g, $s['id']), 'id'));
    dkt_dok($pdo, $id, 7, ['act' => 'leave']);
    assert_eq(0, dkt_chat_rows($pdo), 'закрыта — переписка стёрта');
    assert_eq('over', $say(7, 'ещё')[0]);
    assert_eq([], cm_durak_chat($pdo, cm_durak_get($pdo, $id), 0));
    $pdo->prepare("INSERT INTO cm_durak_chat (game_id, user_id, name, body, at_ms) VALUES (:g, 7, 'U7', 'опоздал', 1)")
        ->execute([':g' => $id]);
    cm_durak_tick($pdo, cm_cfg(), cm_rec($log), CM_NOW + 60);
    assert_eq(0, dkt_chat_rows($pdo), 'забытые строки стирает cron');
});

test('опрос без перемен: короткий ответ, пока тот же rev, срок не вышел и в чате нет нового', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $id = dkt_room($pdo, $log);
    $g = cm_durak_get($pdo, $id);
    $rev = $g['rev'];
    $before = $g['due_at'] - 1;
    assert_true($g['due_at'] > 0, 'у лобби есть срок');
    assert_true(cm_durak_same($pdo, $id, $rev, null, $before), 'ничего не поменялось');
    assert_true(cm_durak_same($pdo, $id, $rev, 0, $before), 'чат пуст — нового нет');
    assert_eq(false, cm_durak_same($pdo, $id, $rev - 1, null, $before), 'другой rev — полный ответ');
    assert_eq(false, cm_durak_same($pdo, $id, $rev, null, $g['due_at']), 'срок вышел — сервер должен сдвинуть комнату');
    assert_eq(false, cm_durak_same($pdo, $id + 1, $rev, null, $before), 'комнаты нет');
    [$e, $m] = cm_durak_say($pdo, $g, dkt_user(7), 'привет', DKT_T0);
    assert_eq('', $e);
    assert_eq(false, cm_durak_same($pdo, $id, $rev, 0, $before), 'в чате новое');
    assert_true(cm_durak_same($pdo, $id, $rev, $m['id'], $before), 'сообщение уже у клиента');
    assert_true(cm_durak_same($pdo, $id, $rev, null, $before), 'чат не спрашивали');
    dkt_dok($pdo, $id, 20, ['act' => 'join']);
    assert_eq(false, cm_durak_same($pdo, $id, $rev, $m['id'], $before), 'сел игрок — rev вырос');
    assert_true(cm_durak_same($pdo, $id, $rev + 1, $m['id'], $before));
});

test('API: номер комнаты из тела или из start_param', function () {
    assert_eq(5, cm_durak_api_game(['game' => 5], ['start' => '']));
    assert_eq(6, cm_durak_api_game(['game' => '6'], ['start' => '']));
    assert_eq(12, cm_durak_api_game([], ['start' => 'dk12']));
    assert_eq(0, cm_durak_api_game([], ['start' => 'sb12']));
    assert_eq(0, cm_durak_api_game(['game' => -1], ['start' => 'dk0']));
});

test('топ дурака', function () {
    $pdo = cm_test_pdo();
    $log = [];
    cm_do(cm_ctx_for($pdo, $log, 7), 'топ дурак');
    assert_eq(cm_t('durak_top_empty'), cm_last_text($log));
    cm_game_score($pdo, CM_CHAT, 7, 'durak', 'wins');
    cm_game_score($pdo, CM_CHAT, 7, 'durak', 'draws');
    cm_do(cm_ctx_for($pdo, $log, 7), 'дурак топ');
    assert_true(strpos(cm_last_text($log), cm_t('durak_top_head')) === 0, cm_last_text($log));
});

run_tests();
