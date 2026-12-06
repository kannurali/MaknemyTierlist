<?php
require __DIR__ . '/lib.php';
require __DIR__ . '/../public_html/api/lib/checkers.php';

// Правила русских шашек: api/lib/checkers.php.

// Позиция из списка полей: ['w' => ['c3'], 'W' => [...], 'b' => [...], 'B' => [...]].
function ck_pos(array $pieces, string $turn = 'w', int $quiet = 0): array {
    $b = array_fill(0, 64, '');
    foreach ($pieces as $pc => $squares) {
        foreach ($squares as $s) { $b[checkers_sq($s)] = $pc; }
    }
    return ['b' => $b, 't' => $turn, 'q' => $quiet];
}

function ck_moves(array $p): array {
    $m = array_keys(checkers_legal($p));
    sort($m);
    return $m;
}

test('начальная позиция: 12 на 12 на тёмных полях, a1 тёмное, белые ходят первыми', function () {
    $p = checkers_start();
    assert_eq([12, 12, 'w'], [checkers_count($p['b'], 'w'), checkers_count($p['b'], 'b'), $p['t']]);
    assert_eq('w.w.w.w..w.w.w.ww.w.w.w..................b.b.b.bb.b.b.b..b.b.b.b', checkers_board_str($p['b']));
    assert_eq(true, checkers_dark(checkers_sq('a1')) && checkers_dark(checkers_sq('h8')) && !checkers_dark(checkers_sq('b1')));
    assert_eq(['a3-b4', 'c3-b4', 'c3-d4', 'e3-d4', 'e3-f4', 'g3-f4', 'g3-h4'], ck_moves($p));
});

test('perft сходится с известными числами русских шашек', function () {
    $p = checkers_start();
    assert_eq([7, 49, 302, 1469, 7482], array_map(function ($d) use ($p) { return checkers_perft($p, $d); }, [1, 2, 3, 4, 5]));
});

test('бить обязательно: есть взятие — тихих ходов нет', function () {
    $p = ck_pos(['w' => ['c3', 'a1'], 'b' => ['d4', 'h8']]);
    assert_eq(['c3:e5'], ck_moves($p));
});

test('простая бьёт назад, а ходит только вперёд', function () {
    $p = ck_pos(['w' => ['e5'], 'b' => ['d4', 'a7']]);
    assert_eq(['e5:c3'], ck_moves($p));
    $p = ck_pos(['w' => ['e5'], 'b' => ['a7']]);
    assert_eq(['e5-d6', 'e5-f6'], ck_moves($p));
    $p = ck_pos(['b' => ['d6'], 'w' => ['a1']], 'b');
    assert_eq(['d6-c5', 'd6-e5'], ck_moves($p), 'чёрные вперёд — вниз');
});

test('серия взятий до конца, выбор любой — не обязательно больше шашек', function () {
    $p = ck_pos(['w' => ['c3'], 'b' => ['b4', 'd4', 'f6', 'h8']]);
    assert_eq(['c3:a5', 'c3:e5:g7'], ck_moves($p), 'остановиться на e5 нельзя, а a5 с одной шашкой — можно');
    $n = checkers_move($p, 'c3:e5:g7');
    assert_eq(['', '', 'w', 'b'], [$n['b'][checkers_sq('d4')], $n['b'][checkers_sq('f6')], $n['b'][checkers_sq('g7')], $n['t']]);
    assert_eq(null, checkers_move($p, 'c3:e5'));
});

test('дамка дальнобойная: ходит на любое поле по диагонали', function () {
    $p = ck_pos(['W' => ['a1'], 'b' => ['h8']]);
    assert_eq(['a1-b2', 'a1-c3', 'a1-d4', 'a1-e5', 'a1-f6', 'a1-g7'], ck_moves($p));
});

test('дамка бьёт издалека и встаёт на любое поле за шашкой, если дальше бить нечего', function () {
    $p = ck_pos(['W' => ['a1'], 'b' => ['d4']]);
    assert_eq(['a1:e5', 'a1:f6', 'a1:g7', 'a1:h8'], ck_moves($p));
});

test('дамка обязана встать туда, откуда бой продолжается', function () {
    $p = ck_pos(['W' => ['a1'], 'b' => ['c3', 'e3']]);
    assert_eq(['a1:d4:f2', 'a1:d4:g1'], ck_moves($p), 'с e5–h8 бить дальше нечего — туда нельзя');
});

test('турецкий удар: побитая стоит до конца хода и загораживает линию', function () {
    $p = ck_pos(['W' => ['a1'], 'b' => ['c3', 'f6']]);
    assert_eq(['a1:d4:g7', 'a1:d4:h8', 'a1:e5:g7', 'a1:e5:h8'], ck_moves($p));
    $p = ck_pos(['W' => ['h2'], 'b' => ['f4', 'd4', 'd6', 'f6']]);
    foreach (ck_moves($p) as $m) {
        $n = checkers_move($p, $m);
        assert_eq(4 - substr_count($m, ':'), checkers_count($n['b'], 'b'), $m . ': каждая побитая — один раз');
    }
    assert_true(count(ck_moves($p)) > 0, 'есть взятия');
    $p = ck_pos(['W' => ['a3'], 'b' => ['b4', 'd6', 'f6', 'f4']]);
    foreach (ck_moves($p) as $m) {
        assert_true(substr_count($m, ':') <= 4, $m);
        $n = checkers_move($p, $m);
        assert_eq(4 - substr_count($m, ':'), checkers_count($n['b'], 'b'), $m);
    }
});

test('простая на последней горизонтали — дамка, во время взятия бьёт дальше дамкой', function () {
    $p = ck_pos(['w' => ['b6'], 'b' => ['c7', 'f6', 'a1']]);
    assert_eq(['b6:d8:g5', 'b6:d8:h4'], ck_moves($p));
    $n = checkers_move($p, 'b6:d8:h4');
    assert_eq(['W', 1], [$n['b'][checkers_sq('h4')], checkers_count($n['b'], 'b')]);
    $n = checkers_move(ck_pos(['w' => ['c7'], 'b' => ['a1']]), 'c7-d8');
    assert_eq('W', $n['b'][checkers_sq('d8')], 'тихий ход на последнюю — тоже дамка');
    $n = checkers_move(ck_pos(['b' => ['b2'], 'w' => ['h8']], 'b'), 'b2-a1');
    assert_eq('B', $n['b'][checkers_sq('a1')]);
});

test('итог: нет шашек, заперты, 15 ходов дамками, троекратное повторение', function () {
    assert_eq('wipe', checkers_outcome(ck_pos(['w' => ['c3']], 'b'), []));
    assert_eq('blocked', checkers_outcome(ck_pos(['w' => ['c3'], 'b' => ['a1']], 'b'), []));
    assert_eq('', checkers_outcome(ck_pos(['W' => ['a1'], 'B' => ['h8']], 'w', 29), []));
    assert_eq('kings', checkers_outcome(ck_pos(['W' => ['a1'], 'B' => ['h8']], 'w', 30), []));
    $p = ck_pos(['W' => ['a1'], 'B' => ['h8']]);
    $k = checkers_key($p);
    assert_eq('repeat', checkers_outcome($p, [$k, 'x', $k, 'y', $k]));
    assert_eq('', checkers_outcome($p, [$k, 'x', $k]));
});

test('счётчик ходов дамками: растёт от тихого хода дамки, сбрасывается взятием и ходом простой', function () {
    $p = ck_pos(['W' => ['a1'], 'w' => ['g1'], 'B' => ['h6']], 'w', 5);
    assert_eq(6, checkers_move($p, 'a1-b2')['q']);
    assert_eq(0, checkers_move($p, 'g1-h2')['q']);
    $p = ck_pos(['W' => ['a1'], 'b' => ['c3']], 'w', 7);
    assert_eq(0, checkers_move($p, 'a1:d4')['q']);
});

test('ход по нотации без генератора совпадает с правилами на длинной партии', function () {
    mt_srand(7);
    for ($game = 0; $game < 25; $game++) {
        $p = checkers_start();
        $moves = [];
        for ($ply = 0; $ply < 120; $ply++) {
            $legal = checkers_legal($p);
            if (!$legal) { break; }
            $keys = array_keys($legal);
            $mv = $keys[mt_rand(0, count($keys) - 1)];
            $next = checkers_make($p, $legal[$mv]);
            $fast = checkers_apply($p, $mv);
            if ($next !== $fast) {
                assert_eq($next, $fast, "партия $game, ход $mv");
                return;
            }
            $p = $next;
            $moves[] = $mv;
        }
        [$q, $keys] = checkers_replay($moves);
        assert_eq([$p, $keys], [$q, checkers_keys($moves)], "партия $game: replay и keys");
    }
    assert_eq(null, checkers_replay(['c3-d4', 'c3-d4']));
});

test('доска строкой туда и обратно, мусор — null', function () {
    $p = checkers_start();
    assert_eq($p['b'], checkers_board_from(checkers_board_str($p['b'])));
    assert_eq(null, checkers_board_from(str_repeat('.', 63)));
    assert_eq(null, checkers_board_from(str_repeat('x', 64)));
});

run_tests();
