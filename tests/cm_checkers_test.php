<?php
define('TESTING', 1);
require __DIR__ . '/lib.php';
require __DIR__ . '/../public_html/api/_bootstrap.php';
require __DIR__ . '/../public_html/api/lib/cm/cm.php';
require __DIR__ . '/../public_html/api/cm_checkers.php';
require __DIR__ . '/cm_helpers.php';

// Шашки чат-менеджера: api/lib/cm/checkers.php. Вызов и «Принять» — как у
// шахмат (cm_do, cm_press), ходы — как из мини-приложения. Жребий: 0 —
// белыми играет вызвавший (U7).

const CK_T0 = CM_NOW * 1000;

function ck_people(PDO $pdo): void {
    cm_person($pdo, 7, 'user7', 'U7');
    cm_person($pdo, 20, 'petya', 'Петя');
}

function ck_start(PDO $pdo, array &$log, string $text = 'шашки @petya', int $first = 0): int {
    cm_do(cm_ctx_for($pdo, $log, 7), $text);
    $offer = (int)$pdo->query('SELECT MAX(id) FROM cm_offers')->fetchColumn();
    assert_eq(cm_t('offer_accepted'), cm_press($pdo, $log, 20, 'cm:p:' . $offer . ':y', [], CM_NOW, cm_seq([$first])));
    return (int)$pdo->query('SELECT MAX(id) FROM cm_checkers')->fetchColumn();
}

function ck_play(PDO $pdo, int $id, int $uid, string $mv, int $ms): array {
    return cm_checkers_play($pdo, cm_checkers_get($pdo, $id), $uid, $mv, $ms);
}

function ck_act(PDO $pdo, int $id, int $uid, string $act, int $ms): array {
    return cm_checkers_act($pdo, cm_checkers_get($pdo, $id), $uid, $act, $ms);
}

// Ходы по очереди белые (7) / чёрные (20), по секунде на ход.
function ck_moves(PDO $pdo, int $id, array $moves, int $from = CK_T0): int {
    $t = $from;
    foreach ($moves as $i => $m) {
        $t += 1000;
        [$err] = ck_play($pdo, $id, $i % 2 === 0 ? 7 : 20, $m, $t);
        assert_eq('', $err, 'ход ' . $m);
    }
    return $t;
}

// Поставить партии позицию прямо в базе.
function ck_set_board(PDO $pdo, int $id, array $pieces, string $turn): void {
    $b = array_fill(0, 64, '');
    foreach ($pieces as $pc => $squares) {
        foreach ($squares as $s) { $b[checkers_sq($s)] = $pc; }
    }
    $pdo->prepare('UPDATE cm_checkers SET board = :b, turn = :t WHERE id = :id')
        ->execute([':b' => checkers_board_str($b), ':t' => $turn, ':id' => $id]);
}

function ck_last_edit(array $log): array {
    $e = cm_calls($log, 'editMessageText');
    return $e[count($e) - 1][1];
}

test('вызов: отмечены оба, по 10 минут; своё время и цвет — как у шахмат', function () {
    $pdo = cm_test_pdo();
    $log = [];
    ck_people($pdo);
    cm_do(cm_ctx_for($pdo, $log, 7), 'шашки @petya');
    assert_eq('🏁 Петя, U7 вызывает вас на партию в шашки — по 10 мин на каждого!', cm_last_text($log));
    $m = cm_calls($log, 'sendMessage')[0][1];
    assert_eq(['text_mention', 'text_mention'], array_column($m['entities'], 'type'));
    $o = cm_offer_get($pdo, 1);
    assert_eq(['checkers', 7, 20, 10], [$o['kind'], $o['from_id'], $o['to_id'], $o['ref_id']]);
    cm_do(cm_ctx_for($pdo, $log, 7), 'шашки 5 @petya');
    assert_eq(5, cm_offer_get($pdo, 2)['ref_id']);
    cm_do(cm_ctx_for($pdo, $log, 7, '', ['reply_to_message' => cm_gmsg(20, 'го')]), 'Шашки белыми 3 минуты');
    assert_eq(103, cm_offer_get($pdo, 3)['ref_id'], 'цвет и время ответом');
    assert_eq(true, strpos(cm_last_text($log), 'по 3 мин на каждого! U7 играет белыми.') !== false);
    cm_do(cm_ctx_for($pdo, $log, 7), 'шашки @petya чёрными');
    assert_eq(210, cm_offer_get($pdo, 4)['ref_id']);
    cm_do(cm_ctx_for($pdo, $log, 7), 'шашки 45 @petya');
    assert_eq(cm_t('checkers_minutes', ['max' => CM_CHECKERS_MAX]), cm_last_text($log));
    cm_do(cm_ctx_for($pdo, $log, 7), 'шашки @user7');
    assert_eq(cm_t('target_self'), cm_last_text($log));
    cm_do(cm_ctx_for($pdo, $log, 7), 'шашки 5');
    assert_eq(cm_t('need_target'), cm_last_text($log));
    cm_do(cm_ctx_for($pdo, $log, 7), 'шашки');
    assert_eq(cm_t('checkers_top_empty'), cm_last_text($log), 'без цели — лучшие');
});

test('«Принять»: жребий цвета, доска по кнопке dr<id>, первый ход за белыми', function () {
    $pdo = cm_test_pdo();
    $log = [];
    ck_people($pdo);
    $id = ck_start($pdo, $log, 'шашки @petya', 1);
    $g = cm_checkers_get($pdo, $id);
    assert_eq([20, 7, 600000, 'w', []], [$g['white_id'], $g['black_id'], $g['base_ms'], $g['turn'], $g['moves']]);
    assert_eq(checkers_board_str(checkers_start()['b']), $g['board']);
    $e = ck_last_edit($log);
    assert_eq("🏁 Шашки · по 10 мин\n⚪ Белые — Петя\n⚫ Чёрные — U7\n\nПервый ход за белыми — Петя. Откройте доску: на первый ход 3 минуты.", $e['text']);
    assert_eq('https://t.me/MaknemyBot?startapp=dr' . $id, $e['reply_markup']['inline_keyboard'][0][0]['url']);
    $id2 = ck_start($pdo, $log, 'шашки белыми 5 @petya', 1);
    assert_eq([7, 300000], [cm_checkers_get($pdo, $id2)['white_id'], cm_checkers_get($pdo, $id2)['base_ms']], 'цвет из приглашения');
});

test('ходы: только свой и разрешённый, часы с третьего хода, вид для игроков и зрителя', function () {
    $pdo = cm_test_pdo();
    $log = [];
    ck_people($pdo);
    $id = ck_start($pdo, $log);
    $v = cm_checkers_view($pdo, cm_checkers_get($pdo, $id), 7, CK_T0);
    assert_eq(['w', 'w', 7, ['w' => 12, 'b' => 12], null], [$v['me'], $v['turn'], count($v['legal']), $v['count'], $v['last']]);
    assert_eq(['side' => 'w', 'until' => CK_T0 + 180000, 'ms' => 180000], $v['first']);
    assert_eq([], cm_checkers_view($pdo, cm_checkers_get($pdo, $id), 20, CK_T0)['legal'], 'не его ход');
    assert_eq([null, []], [cm_checkers_view($pdo, cm_checkers_get($pdo, $id), 99, CK_T0)['me'],
        cm_checkers_view($pdo, cm_checkers_get($pdo, $id), 99, CK_T0)['legal']], 'зритель');
    assert_eq('turn', ck_play($pdo, $id, 20, 'f6-g5', CK_T0 + 500)[0]);
    assert_eq('turn', ck_play($pdo, $id, 99, 'c3-d4', CK_T0 + 500)[0]);
    assert_eq('illegal', ck_play($pdo, $id, 7, 'c3-c4', CK_T0 + 500)[0]);
    $t = ck_moves($pdo, $id, ['c3-d4', 'f6-g5']);
    $g = cm_checkers_get($pdo, $id);
    assert_eq([600000, 600000], [$g['white_ms'], $g['black_ms']], 'первые ходы часов не тратят');
    [$err, $g] = ck_play($pdo, $id, 7, 'g3-h4', $t + 4000);
    assert_eq(['', 596000, 'b'], [$err, $g['white_ms'], $g['turn']]);
    $v = cm_checkers_view($pdo, $g, 20, $t + 5000);
    assert_eq(['g3-h4', 'b', 599000, ['g5-f4']], [$v['last'], $v['clock']['run'], $v['clock']['b'], array_values(array_filter($v['legal'], function ($m) { return $m === 'g5-f4'; }))]);
    [$err, $g] = ck_play($pdo, $id, 20, 'g5-f4', $t + 6000);
    $v = cm_checkers_view($pdo, $g, 7, $t + 6500);
    assert_eq(['e3:g5'], $v['legal'], 'бить обязательно');
    [$err, $g] = ck_play($pdo, $id, 7, 'e3:g5', $t + 7000);
    $v = cm_checkers_view($pdo, $g, 20, $t + 7500);
    assert_eq(['', ['f4'], ['w' => 12, 'b' => 11]], [$err, $v['taken'], $v['count']], 'побитая — в taken');
    assert_eq(['h6:f4'], $v['legal']);
});

test('конец: у соперника не осталось шашек — победа и счёт, итог в сообщении', function () {
    $pdo = cm_test_pdo();
    $log = [];
    ck_people($pdo);
    $id = ck_start($pdo, $log);
    $t = ck_moves($pdo, $id, ['c3-d4', 'f6-g5']);
    ck_set_board($pdo, $id, ['w' => ['c3', 'a1'], 'b' => ['d4']], 'w');
    [$err, $g, $ended] = ck_play($pdo, $id, 7, 'c3:e5', $t + 1000);
    assert_eq(['', true, '1-0', 'wipe', 0], [$err, $ended, $g['result'], $g['reason'], $g['due_at']]);
    assert_eq('over', ck_play($pdo, $id, 20, 'a1-b2', $t + 2000)[0]);
    assert_eq(['wins' => 1, 'losses' => 0, 'draws' => 0], cm_game_stat($pdo, CM_CHAT, 7, 'checkers'));
    assert_eq(['wins' => 0, 'losses' => 1, 'draws' => 0], cm_game_stat($pdo, CM_CHAT, 20, 'checkers'));
    assert_eq(cm_checkers_head($pdo, $g) . "\n\n" . cm_t('checkers_end_wipe', ['name' => cm_user_who($pdo, 20), 'n' => 2])
        . "\n" . cm_t('game_won', ['name' => cm_user_who($pdo, 7)]), cm_checkers_result_text($pdo, $g));
    assert_eq('🏁 У {name} не осталось шашек — партия на {n}-м ходу.', cm_t('checkers_end_wipe'));
    cm_do(cm_ctx_for($pdo, $log, 7), 'шашки');
    assert_eq("🏁 Лучшие шашисты:\n1. U7 — 1 победа / 0 поражений / 0 ничьих", cm_last_text($log));
});

test('конец: шашки заперты — проигрыш того, кому ходить', function () {
    $pdo = cm_test_pdo();
    $log = [];
    ck_people($pdo);
    $id = ck_start($pdo, $log);
    $t = ck_moves($pdo, $id, ['c3-d4', 'f6-g5']);
    ck_set_board($pdo, $id, ['w' => ['c1', 'a3'], 'b' => ['a1', 'b4']], 'w');
    [$err, $g, $ended] = ck_play($pdo, $id, 7, 'a3:c5', $t + 1000);
    assert_eq(['', true, '1-0', 'blocked'], [$err, $ended, $g['result'], $g['reason']]);
});

test('время: первый ход не сделан — отмена; кончилось — проигрыш; cron закрывает', function () {
    $pdo = cm_test_pdo();
    $log = [];
    ck_people($pdo);
    $id = ck_start($pdo, $log);
    $g = cm_checkers_due($pdo, cm_checkers_get($pdo, $id), CK_T0 + 181000);
    assert_eq(['abort', 'abort'], [$g['result'], $g['reason']]);
    assert_eq(['wins' => 0, 'losses' => 0, 'draws' => 0], cm_game_stat($pdo, CM_CHAT, 7, 'checkers'), 'отмена без счёта');
    $id = ck_start($pdo, $log);
    $t = ck_moves($pdo, $id, ['c3-d4', 'f6-g5', 'g3-h4']);
    assert_eq(null, cm_checkers_due($pdo, cm_checkers_get($pdo, $id), $t + 599000));
    $n = cm_checkers_tick($pdo, cm_cfg(), cm_rec($log), intdiv($t + 601000, 1000) + 1);
    $g = cm_checkers_get($pdo, $id);
    assert_eq([1, '1-0', 'time', 0], [$n, $g['result'], $g['reason'], $g['black_ms']]);
    assert_eq(true, strpos(ck_last_edit($log)['text'], '⏱ У Петя кончилось время.') !== false);
});

test('сдаться, ничья по согласию и отказ', function () {
    $pdo = cm_test_pdo();
    $log = [];
    ck_people($pdo);
    $id = ck_start($pdo, $log);
    [$err, $g, $ended] = ck_act($pdo, $id, 20, 'resign', CK_T0 + 1000);
    assert_eq(['', true, 'abort'], [$err, $ended, $g['result']], 'до первых ходов — отмена');
    $id = ck_start($pdo, $log);
    $t = ck_moves($pdo, $id, ['c3-d4', 'f6-g5']);
    [$err, $g] = ck_act($pdo, $id, 7, 'draw', $t + 100);
    assert_eq(['', 'w'], [$err, $g['draw_by']]);
    assert_eq('w', cm_checkers_view($pdo, $g, 20, $t + 200)['draw']);
    [$err, $g] = ck_act($pdo, $id, 20, 'draw_no', $t + 300);
    assert_eq('', $g['draw_by']);
    ck_act($pdo, $id, 20, 'draw', $t + 400);
    [$err, $g, $ended] = ck_act($pdo, $id, 7, 'draw_yes', $t + 500);
    assert_eq(['', true, '1/2', 'agreed'], [$err, $ended, $g['result'], $g['reason']]);
    $id = ck_start($pdo, $log);
    $t = ck_moves($pdo, $id, ['c3-d4', 'f6-g5']);
    [$err, $g, $ended] = ck_act($pdo, $id, 7, 'resign', $t + 100);
    assert_eq(['', true, '0-1', 'resign'], [$err, $ended, $g['result'], $g['reason']]);
    assert_eq(['wins' => 0, 'losses' => 1, 'draws' => 1], cm_game_stat($pdo, CM_CHAT, 7, 'checkers'));
});

test('ничья: 15 ходов дамками (счётчик хранится у партии)', function () {
    $pdo = cm_test_pdo();
    $log = [];
    ck_people($pdo);
    $id = ck_start($pdo, $log);
    $t = ck_moves($pdo, $id, ['c3-d4', 'f6-g5']);
    ck_set_board($pdo, $id, ['W' => ['a1'], 'B' => ['h8'], 'w' => ['c1'], 'b' => ['f8']], 'w');
    $pdo->prepare('UPDATE cm_checkers SET quiet = 29 WHERE id = :id')->execute([':id' => $id]);
    [$err, $g, $ended] = ck_play($pdo, $id, 7, 'a1-b2', $t + 1000);
    assert_eq(['', true, '1/2', 'kings'], [$err, $ended, $g['result'], $g['reason']]);
});

test('API: номер партии из тела или из start_param dr<id>', function () {
    assert_eq(5, cm_checkers_api_game(['game' => 5], ['start' => '']));
    assert_eq(12, cm_checkers_api_game(['game' => '12'], ['start' => '']));
    assert_eq(3, cm_checkers_api_game([], ['start' => 'dr3']));
    assert_eq(0, cm_checkers_api_game([], ['start' => 'ch3']));
});

test('профиль: счёт в шашках', function () {
    $pdo = cm_test_pdo();
    cm_game_score($pdo, CM_CHAT, 7, 'checkers', 'wins');
    assert_eq('Шашки: 1 победа / 0 поражений / 0 ничьих', cm_t('profile_checkers', ['score' => cm_score_text(cm_game_stat($pdo, CM_CHAT, 7, 'checkers'), true)]));
});

test('до миграции: «не настроено», остальное работает', function () {
    $pdo = cm_test_pdo();
    $pdo->exec('DROP TABLE cm_checkers');
    $log = [];
    ck_people($pdo);
    cm_do(cm_ctx_for($pdo, $log, 7), 'шашки @petya');
    assert_eq(cm_t('not_ready2'), cm_last_text($log));
    assert_eq(0, cm_checkers_tick($pdo, cm_cfg(), cm_rec($log), CM_NOW));
});

run_tests();
