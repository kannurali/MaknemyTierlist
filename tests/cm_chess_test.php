<?php
define('TESTING', 1);
require __DIR__ . '/lib.php';
require __DIR__ . '/../public_html/api/_bootstrap.php';
require __DIR__ . '/../public_html/api/lib/cm/cm.php';
require __DIR__ . '/cm_helpers.php';

// Шахматы чат-менеджера: api/lib/cm/chess.php. Вызов и «Принять» — как у
// дуэли (cm_do, cm_press), ходы — как из мини-приложения (cm_chess_play с
// временем в миллисекундах). Жребий: 0 — белыми играет вызвавший (U7).

const CHS_T0 = CM_NOW * 1000;

function chs_people(PDO $pdo): void {
    cm_person($pdo, 7, 'user7', 'U7');
    cm_person($pdo, 20, 'petya', 'Петя');
}

function chs_start(PDO $pdo, array &$log, string $text = 'шахматы @petya', int $first = 0): int {
    cm_do(cm_ctx_for($pdo, $log, 7), $text);
    $offer = (int)$pdo->query('SELECT MAX(id) FROM cm_offers')->fetchColumn();
    assert_eq(cm_t('offer_accepted'), cm_press($pdo, $log, 20, 'cm:p:' . $offer . ':y', [], CM_NOW, cm_seq([$first])));
    return (int)$pdo->query('SELECT MAX(id) FROM cm_chess')->fetchColumn();
}

function chs_play(PDO $pdo, int $id, int $uid, string $uci, int $ms): array {
    return cm_chess_play($pdo, cm_chess_get($pdo, $id), $uid, $uci, $ms);
}

function chs_act(PDO $pdo, int $id, int $uid, string $act, int $ms): array {
    return cm_chess_act($pdo, cm_chess_get($pdo, $id), $uid, $act, $ms);
}

// Ходы по очереди белые (7) / чёрные (20), по секунде на ход.
function chs_moves(PDO $pdo, int $id, array $moves, int $from = CHS_T0): int {
    $t = $from;
    foreach ($moves as $i => $m) {
        $t += 1000;
        [$err] = chs_play($pdo, $id, $i % 2 === 0 ? 7 : 20, $m, $t);
        assert_eq('', $err, 'ход ' . $m);
    }
    return $t;
}

function chs_last_edit(array $log): array {
    $e = cm_calls($log, 'editMessageText');
    return $e[count($e) - 1][1];
}

test('вызов: отмечены оба, кнопки «Принять» / «Отказаться», по 10 минут', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    cm_do(cm_ctx_for($pdo, $log, 7), 'шахматы @petya');
    assert_eq('♟ Петя, U7 вызывает вас на партию в шахматы — по 10 мин на каждого!', cm_last_text($log));
    $m = cm_calls($log, 'sendMessage')[0][1];
    assert_eq(['text_mention', 'text_mention'], array_column($m['entities'], 'type'));
    assert_eq([20, 7], array_map(function ($e) { return $e['user']['id']; }, $m['entities']));
    $o = cm_offer_get($pdo, 1);
    assert_eq(['chess', 7, 20, 10], [$o['kind'], $o['from_id'], $o['to_id'], $o['ref_id']]);
});

test('вызов: своё время, неверное время, себя, без цели — лучшие', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    cm_do(cm_ctx_for($pdo, $log, 7), 'шахматы 5 @petya');
    assert_eq(5, cm_offer_get($pdo, 1)['ref_id']);
    cm_do(cm_ctx_for($pdo, $log, 7), 'шахматы @petya 3 мин');
    assert_eq(3, cm_offer_get($pdo, 2)['ref_id']);
    cm_do(cm_ctx_for($pdo, $log, 7, '', ['reply_to_message' => cm_gmsg(20, 'го')]), 'шахматы 15');
    assert_eq(15, cm_offer_get($pdo, 3)['ref_id'], 'ответом на сообщение');
    cm_do(cm_ctx_for($pdo, $log, 7), 'шахматы белый 5 минут @petya');
    assert_eq(105, cm_offer_get($pdo, 4)['ref_id'], 'цвет перед временем');
    assert_eq('♟ Петя, U7 вызывает вас на партию в шахматы — по 5 мин на каждого! U7 играет белыми.', cm_last_text($log));
    cm_do(cm_ctx_for($pdo, $log, 7, '', ['reply_to_message' => cm_gmsg(20, 'го')]), 'Шахматы 5 минут Чёрный');
    assert_eq(205, cm_offer_get($pdo, 5)['ref_id'], 'цвет после времени, ответом');
    cm_do(cm_ctx_for($pdo, $log, 7), 'шахматы @petya за белых');
    assert_eq(110, cm_offer_get($pdo, 6)['ref_id'], 'цвет без времени');
    cm_do(cm_ctx_for($pdo, $log, 7), 'шахматы 45 @petya');
    assert_eq(cm_t('chess_minutes', ['max' => 30]), cm_last_text($log));
    cm_do(cm_ctx_for($pdo, $log, 7), 'шахматы @user7');
    assert_eq(cm_t('target_self'), cm_last_text($log));
    cm_do(cm_ctx_for($pdo, $log, 7), 'шахматы 5');
    assert_eq(cm_t('need_target'), cm_last_text($log));
    cm_do(cm_ctx_for($pdo, $log, 7), 'шахматы');
    assert_eq(cm_t('chess_top_empty'), cm_last_text($log));
});

test('без префикса: ответом или с ником и временем — команда, просто речь — нет', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    $ctx = cm_ctx_for($pdo, $log, 7, 'шахматы 5', ['reply_to_message' => cm_gmsg(20, 'го')]);
    assert_eq(true, cm_bare_ok($ctx, cm_parse('шахматы 5', CM_BOT)));
    $ctx = cm_ctx_for($pdo, $log, 7, 'шахматы 5 @petya');
    assert_eq(true, cm_bare_ok($ctx, cm_parse('шахматы 5 @petya', CM_BOT)));
    $ctx = cm_ctx_for($pdo, $log, 7, 'Шахматы 5 минут белый', ['reply_to_message' => cm_gmsg(20, 'го')]);
    assert_eq(true, cm_bare_ok($ctx, cm_parse('Шахматы 5 минут белый', CM_BOT)));
    $ctx = cm_ctx_for($pdo, $log, 7, 'шахматы чёрными 5 минут @petya');
    assert_eq(true, cm_bare_ok($ctx, cm_parse('шахматы чёрными 5 минут @petya', CM_BOT)));
    $ctx = cm_ctx_for($pdo, $log, 7, 'шахматы белый шоколад');
    assert_eq(false, cm_bare_ok($ctx, cm_parse('шахматы белый шоколад', CM_BOT)));
    $ctx = cm_ctx_for($pdo, $log, 7, 'шахматы это скучно');
    assert_eq(false, cm_bare_ok($ctx, cm_parse('шахматы это скучно', CM_BOT)));
});

test('«Принять»: жребий цвета, сообщение со ссылкой на доску', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    $id = chs_start($pdo, $log);
    $g = cm_chess_get($pdo, $id);
    assert_eq([7, 20, 600000, CHESS_START, 'on', CHS_T0 + 180000], [$g['white_id'], $g['black_id'], $g['base_ms'], $g['fen'], $g['status'], $g['due_at']]);
    assert_eq(cm_offer_get($pdo, 1)['msg_id'], $g['msg_id']);
    $e = chs_last_edit($log);
    assert_eq("♟ Шахматы · по 10 мин\n⚪ Белые — U7\n⚫ Чёрные — Петя\n\nПервый ход за белыми — U7. Откройте доску: на первый ход 3 минуты.", $e['text']);
    assert_eq([[['text' => '♟ Открыть доску', 'url' => 'https://t.me/MaknemyBot?startapp=ch' . $id]]], $e['reply_markup']['inline_keyboard']);
    $id2 = chs_start($pdo, $log, 'шахматы 3 @petya', 1);
    $g2 = cm_chess_get($pdo, $id2);
    assert_eq([20, 7, 180000], [$g2['white_id'], $g2['black_id'], $g2['base_ms']], 'жребий: белыми — Петя');
    $id3 = chs_start($pdo, $log, 'шахматы белый 5 минут @petya', 1);
    $g3 = cm_chess_get($pdo, $id3);
    assert_eq([7, 20, 300000], [$g3['white_id'], $g3['black_id'], $g3['base_ms']], 'цвет выбран: жребия нет');
    $id4 = chs_start($pdo, $log, 'шахматы 5 минут чёрный @petya', 0);
    $g4 = cm_chess_get($pdo, $id4);
    assert_eq([20, 7, 300000], [$g4['white_id'], $g4['black_id'], $g4['base_ms']], 'зовущий чёрными');
});

test('состояние: разрешённые ходы только ходящему, зритель только смотрит', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    $id = chs_start($pdo, $log);
    $g = cm_chess_get($pdo, $id);
    $w = cm_chess_view($pdo, $g, 7, CHS_T0 + 500);
    assert_eq(['w', 'w', 20, null, null, ['side' => 'w', 'until' => CHS_T0 + 180000, 'ms' => 180000]],
        [$w['me'], $w['turn'], count($w['legal']), $w['last'], $w['clock']['run'], $w['first']]);
    assert_eq(['name' => 'U7', 'username' => 'user7'], $w['white']);
    assert_eq(['name' => 'Петя', 'username' => 'petya'], $w['black']);
    $b = cm_chess_view($pdo, $g, 20, CHS_T0);
    assert_eq(['b', []], [$b['me'], $b['legal']]);
    $s = cm_chess_view($pdo, $g, 999, CHS_T0);
    assert_eq([null, []], [$s['me'], $s['legal']]);
});

test('ходы: чужой ход, неверный ход, запись ходов', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    $id = chs_start($pdo, $log);
    assert_eq('turn', chs_play($pdo, $id, 20, 'e7e5', CHS_T0 + 1000)[0]);
    assert_eq('turn', chs_play($pdo, $id, 999, 'e2e4', CHS_T0 + 1000)[0]);
    assert_eq('illegal', chs_play($pdo, $id, 7, 'e2e5', CHS_T0 + 1000)[0]);
    [$err, $g, $ended] = chs_play($pdo, $id, 7, 'E2E4', CHS_T0 + 1000);
    assert_eq(['', false, ['e2e4'], ['e4'], 1, 'b'], [$err, $ended, $g['moves'], $g['san'], $g['rev'], cm_chess_turn($g)]);
    assert_eq(CHS_T0 + 1000 + 180000, $g['due_at'], 'у чёрных свой срок первого хода');
    assert_eq('turn', chs_play($pdo, $id, 7, 'd2d4', CHS_T0 + 2000)[0]);
});

test('часы: идут после первых ходов обеих сторон, без добавки', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    $id = chs_start($pdo, $log);
    chs_play($pdo, $id, 7, 'e2e4', CHS_T0 + 50000);
    chs_play($pdo, $id, 20, 'e7e5', CHS_T0 + 90000);
    $g = cm_chess_get($pdo, $id);
    assert_eq([600000, 600000, CHS_T0 + 90000 + 600000], [$g['white_ms'], $g['black_ms'], $g['due_at']], 'первые ходы часов не тратят');
    $v = cm_chess_view($pdo, $g, 7, CHS_T0 + 95000);
    assert_eq(['w', 595000, 600000, null], [$v['clock']['run'], $v['clock']['w'], $v['clock']['b'], $v['first']]);
    [, $g] = chs_play($pdo, $id, 7, 'g1f3', CHS_T0 + 100000);
    assert_eq([590000, 600000, CHS_T0 + 100000 + 600000], [$g['white_ms'], $g['black_ms'], $g['due_at']]);
    [, $g] = chs_play($pdo, $id, 20, 'b8c6', CHS_T0 + 130000);
    assert_eq([590000, 570000, CHS_T0 + 130000 + 590000], [$g['white_ms'], $g['black_ms'], $g['due_at']]);
});

test('мат: итог, счёт и сообщение в чате', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    $id = chs_start($pdo, $log);
    chs_moves($pdo, $id, ['f2f3', 'e7e5', 'g2g4']);
    [$err, $g, $ended] = chs_play($pdo, $id, 20, 'd8h4', CHS_T0 + 9000);
    assert_eq(['', true, 'done', '0-1', 'mate', 0], [$err, $ended, $g['status'], $g['result'], $g['reason'], $g['due_at']]);
    assert_eq('Qh4#', $g['san'][3]);
    $v = cm_chess_view($pdo, $g, 7, CHS_T0 + 9000);
    assert_eq(['b', 'e1', [], null], [$v['winner'], $v['check'], $v['legal'], $v['clock']['run']]);
    assert_eq(['wins' => 1, 'losses' => 0, 'draws' => 0], cm_game_stat($pdo, CM_CHAT, 20, 'chess'));
    assert_eq(['wins' => 0, 'losses' => 1, 'draws' => 0], cm_game_stat($pdo, CM_CHAT, 7, 'chess'));
    cm_chess_announce($pdo, cm_cfg(), cm_rec($log), $g, CM_NOW + 9);
    $e = chs_last_edit($log);
    assert_eq("♟ Шахматы · по 10 мин\n⚪ Белые — U7\n⚫ Чёрные — Петя\n\n♚ Мат на 2-м ходу.\n🏆 Победитель — Петя!", $e['text']);
    assert_eq('♟ Посмотреть партию', $e['reply_markup']['inline_keyboard'][0][0]['text']);
    assert_eq('over', chs_play($pdo, $id, 7, 'e2e4', CHS_T0 + 10000)[0]);
});

test('ничьи по позиции: повторение', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    $id = chs_start($pdo, $log);
    chs_moves($pdo, $id, ['g1f3', 'g8f6', 'f3g1', 'f6g8', 'g1f3', 'g8f6', 'f3g1']);
    [$err, $g, $ended] = chs_play($pdo, $id, 20, 'f6g8', CHS_T0 + 20000);
    assert_eq(['', true, '1/2', 'repeat'], [$err, $ended, $g['result'], $g['reason']]);
    assert_eq(1, cm_game_stat($pdo, CM_CHAT, 7, 'chess')['draws']);
    assert_eq(1, cm_game_stat($pdo, CM_CHAT, 20, 'chess')['draws']);
    assert_eq("♟ Шахматы · по 10 мин\n⚪ Белые — U7\n⚫ Чёрные — Петя\n\n🤝 Ничья: позиция повторилась трижды.",
        cm_plain(cm_chess_result_text($pdo, $g)));
});

test('первый ход не сделан — партия отменена без счёта (cron)', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    $id = chs_start($pdo, $log);
    assert_eq(0, cm_games_tick($pdo, cm_cfg(), cm_rec($log), CM_NOW + 179));
    assert_eq(1, cm_games_tick($pdo, cm_cfg(), cm_rec($log), CM_NOW + 180));
    $g = cm_chess_get($pdo, $id);
    assert_eq(['done', 'abort', 'abort'], [$g['status'], $g['result'], $g['reason']]);
    assert_eq(['wins' => 0, 'losses' => 0, 'draws' => 0], cm_game_stat($pdo, CM_CHAT, 7, 'chess'));
    assert_eq("♟ Шахматы · по 10 мин\n⚪ Белые — U7\n⚫ Чёрные — Петя\n\n⌛ Партия отменена: первые ходы так и не сделаны.", chs_last_edit($log)['text']);
    assert_eq(0, cm_games_tick($pdo, cm_cfg(), cm_rec($log), CM_NOW + 300), 'второй раз не трогает');
});

test('время вышло: проигрыш, а против голого короля — ничья', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    $id = chs_start($pdo, $log);
    $t = chs_moves($pdo, $id, ['e2e4', 'e7e5']);
    [$err, $g, $ended] = cm_chess_act($pdo, cm_chess_get($pdo, $id), 20, 'draw', $t + 600000);
    assert_eq(['over', true, '0-1', 'time', 0], [$err, $ended, $g['result'], $g['reason'], $g['white_ms']], 'запрос после срока закрывает партию');
    assert_eq("⏱ У U7 кончилось время.\n🏆 Победитель — Петя!", implode("\n", array_slice(explode("\n", cm_plain(cm_chess_result_text($pdo, $g))), 4)));

    $id = chs_start($pdo, $log);
    $t = chs_moves($pdo, $id, ['e2e4', 'e7e5']);
    $pdo->prepare('UPDATE cm_chess SET fen = :f WHERE id = :id')->execute([':f' => '7k/8/8/8/8/8/8/QK6 w - - 0 2', ':id' => $id]);
    assert_eq(0, cm_games_tick($pdo, cm_cfg(), cm_rec($log), intdiv($t + 599000, 1000)));
    assert_eq(1, cm_games_tick($pdo, cm_cfg(), cm_rec($log), intdiv($t + 600000, 1000) + 1));
    $g = cm_chess_get($pdo, $id);
    assert_eq(['1/2', 'time'], [$g['result'], $g['reason']]);
    assert_eq('⏱ У U7 кончилось время, но сопернику нечем ставить мат — ничья.', explode("\n", cm_plain(chs_last_edit($log)['text']))[4]);
});

test('ничья по согласию: предложить, отклонить, ход снимает предложение, принять', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    $id = chs_start($pdo, $log);
    $t = chs_moves($pdo, $id, ['e2e4', 'e7e5']);
    assert_eq('illegal', chs_act($pdo, $id, 20, 'draw_yes', $t)[0], 'принимать нечего');
    assert_eq('illegal', chs_act($pdo, $id, 20, 'dance', $t)[0]);
    assert_eq('turn', chs_act($pdo, $id, 999, 'draw', $t)[0], 'зритель');
    [$err, $g] = chs_act($pdo, $id, 7, 'draw', $t);
    assert_eq(['', 'w'], [$err, $g['draw_by']]);
    assert_eq('w', cm_chess_view($pdo, $g, 20, $t)['draw']);
    [$err, $g] = chs_act($pdo, $id, 7, 'draw', $t);
    assert_eq(['', 'w', 3], [$err, $g['draw_by'], $g['rev']], 'повтор — без изменений');
    [$err, $g] = chs_act($pdo, $id, 20, 'draw_no', $t);
    assert_eq(['', ''], [$err, $g['draw_by']]);
    chs_act($pdo, $id, 20, 'draw', $t);
    [, $g] = chs_play($pdo, $id, 7, 'g1f3', $t + 1000);
    assert_eq('', $g['draw_by'], 'ход снимает предложение');
    chs_act($pdo, $id, 7, 'draw', $t + 2000);
    [$err, $g, $ended] = chs_act($pdo, $id, 20, 'draw_yes', $t + 3000);
    assert_eq(['', true, '1/2', 'agreed'], [$err, $ended, $g['result'], $g['reason']]);
});

test('сдаться: до первых ходов — отмена, потом — проигрыш', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    $id = chs_start($pdo, $log);
    chs_moves($pdo, $id, ['e2e4']);
    [, $g] = chs_act($pdo, $id, 20, 'resign', CHS_T0 + 5000);
    assert_eq(['abort', 'abort'], [$g['result'], $g['reason']]);
    $id = chs_start($pdo, $log);
    $t = chs_moves($pdo, $id, ['e2e4', 'e7e5']);
    [$err, $g, $ended] = chs_act($pdo, $id, 20, 'resign', $t + 4000);
    assert_eq(['', true, '1-0', 'resign'], [$err, $ended, $g['result'], $g['reason']]);
    assert_eq([596000, 600000], [$g['white_ms'], $g['black_ms']], 'часы замерли: у белых шли 4 с');
    assert_eq("🏳 Петя сдаётся.\n🏆 Победитель — U7!", implode("\n", array_slice(explode("\n", cm_plain(cm_chess_result_text($pdo, $g))), 4)));
});

test('два запроса с одним rev: второй ход не проходит', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    $id = chs_start($pdo, $log);
    $stale = cm_chess_get($pdo, $id);
    assert_eq('', cm_chess_play($pdo, $stale, 7, 'e2e4', CHS_T0 + 1000)[0]);
    [$err, $g] = cm_chess_play($pdo, $stale, 7, 'd2d4', CHS_T0 + 1000);
    assert_eq(['turn', ['e2e4']], [$err, $g['moves']]);
});

test('профиль и лучшие шахматисты', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    $id = chs_start($pdo, $log);
    chs_moves($pdo, $id, ['f2f3', 'e7e5', 'g2g4', 'd8h4']);
    cm_do(cm_ctx_for($pdo, $log, 7), 'шахматы');
    assert_eq("♟ Лучшие шахматисты:\n1. Петя — 1 победа / 0 поражений / 0 ничьих", cm_plain(cm_last_text($log)));
    $lines = cm_profile_lines(cm_ctx_for($pdo, $log, 20), 20, 'Петя');
    assert_eq(true, in_array('Шахматы: 1 победа / 0 поражений / 0 ничьих', $lines, true), implode(' | ', $lines));
});

test('нет таблицы партий — «не настроено», без падений', function () {
    $pdo = cm_test_pdo();
    $pdo->exec('DROP TABLE cm_chess');
    $log = [];
    chs_people($pdo);
    cm_do(cm_ctx_for($pdo, $log, 7), 'шахматы @petya');
    assert_eq(cm_t('not_ready2'), cm_last_text($log));
    assert_eq(0, cm_chess_tick($pdo, cm_cfg(), cm_rec($log), CM_NOW));
});

// Шахматы 960: «Принять» с подставной случайностью — сначала цвет (если не
// выбран), потом номер расстановки.
function chs_start960(PDO $pdo, array &$log, string $text, array $rand): int {
    cm_do(cm_ctx_for($pdo, $log, 7), $text);
    $offer = (int)$pdo->query('SELECT MAX(id) FROM cm_offers')->fetchColumn();
    assert_eq(cm_t('offer_accepted'), cm_press($pdo, $log, 20, 'cm:p:' . $offer . ':y', [], CM_NOW, cm_seq($rand)));
    return (int)$pdo->query('SELECT MAX(id) FROM cm_chess')->fetchColumn();
}

test('960: вызов — «960» или «фишер», с цветом и минутами в любом порядке', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    cm_do(cm_ctx_for($pdo, $log, 7), 'шахматы 960 @petya');
    assert_eq(1010, cm_offer_get($pdo, 1)['ref_id']);
    assert_eq('♟ Петя, U7 вызывает вас на партию в шахматы 960 — по 10 мин на каждого! Фигуры встанут в случайном порядке.', cm_last_text($log));
    cm_do(cm_ctx_for($pdo, $log, 7), 'шахматы фишер белый 5 минут @petya');
    assert_eq(1105, cm_offer_get($pdo, 2)['ref_id']);
    cm_do(cm_ctx_for($pdo, $log, 7, '', ['reply_to_message' => cm_gmsg(20, 'го')]), 'Шахматы 3 мин чёрными Фишера');
    assert_eq(1203, cm_offer_get($pdo, 3)['ref_id'], 'ответом, всё вперемешку');
    cm_do(cm_ctx_for($pdo, $log, 7), 'шахматы @petya 15 960');
    assert_eq(1015, cm_offer_get($pdo, 4)['ref_id']);
    cm_do(cm_ctx_for($pdo, $log, 7), 'шахматы 960');
    assert_eq(cm_t('need_target'), cm_last_text($log));
    cm_do(cm_ctx_for($pdo, $log, 7), 'шахматы 96 @petya');
    assert_eq(cm_t('chess_minutes', ['max' => 30]), cm_last_text($log));
    foreach (['шахматы 960 5 @petya' => true, 'шахматы фишер чёрными 5 минут @petya' => true,
              'шахматы 960 это скучно' => false, 'шахматы фишер лучший' => false] as $text => $want) {
        assert_eq($want, cm_bare_ok(cm_ctx_for($pdo, $log, 7, $text), cm_parse($text, CM_BOT)), $text);
    }
});

test('960: «Принять» — расстановка по жребию, хранится у партии, в сообщении «Шахматы 960»', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    $id = chs_start960($pdo, $log, 'шахматы 960 @petya', [1, 192]);
    $g = cm_chess_get($pdo, $id);
    assert_eq([20, 7, chess960_fen(192), chess960_fen(192)], [$g['white_id'], $g['black_id'], $g['start_fen'], $g['fen']]);
    assert_eq('bbqnrknr/pppppppp/8/8/8/8/PPPPPPPP/BBQNRKNR w HEhe - 0 1', $g['fen']);
    $e = chs_last_edit($log);
    assert_eq("♟ Шахматы 960 · по 10 мин\n⚪ Белые — Петя\n⚫ Чёрные — U7\n\nПервый ход за белыми — Петя. Откройте доску: на первый ход 3 минуты.", $e['text']);
    $id2 = chs_start960($pdo, $log, 'шахматы 960 белыми 5 @petya', [517]);
    $g2 = cm_chess_get($pdo, $id2);
    assert_eq([7, 300000, chess960_fen(517)], [$g2['white_id'], $g2['base_ms'], $g2['start_fen']], 'цвет выбран — жребий только расстановки');
    $id3 = chs_start($pdo, $log, 'шахматы @petya');
    assert_eq(['', CHESS_START, false], [cm_chess_get($pdo, $id3)['start_fen'], cm_chess_get($pdo, $id3)['fen'],
        cm_chess_view($pdo, cm_chess_get($pdo, $id3), 7, CHS_T0)['c960']], 'обычная партия — как раньше');
});

test('960: рокировка «король на ладью» через мини-приложение, запись O-O', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    $id = chs_start960($pdo, $log, 'шахматы 960 белыми @petya', [192]);
    chs_moves($pdo, $id, ['g1h3', 'g8h6']);
    $v = cm_chess_view($pdo, cm_chess_get($pdo, $id), 7, CHS_T0 + 3000);
    assert_eq([true, true, true], [$v['c960'], in_array('f1h1', $v['legal'], true), in_array('f1g1', $v['legal'], true)],
        'рокировка — король на ладью; на g1 — простой ход короля');
    assert_eq('illegal', chs_play($pdo, $id, 7, 'f1e1', CHS_T0 + 3500)[0]);
    [$err, $g] = chs_play($pdo, $id, 7, 'f1h1', CHS_T0 + 4000);
    assert_eq(['', 'O-O', 'bbqnrk1r/pppppppp/7n/8/8/7N/PPPPPPPP/BBQNRRK1 b he - 3 2'], [$err, $g['san'][2], $g['fen']]);
    $v = cm_chess_view($pdo, $g, 20, CHS_T0 + 4500);
    assert_eq(['f1h1', 'b'], [$v['last'], $v['me']]);
});

test('960: троекратное повторение считается от своей расстановки', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    $id = chs_start960($pdo, $log, 'шахматы 960 белыми @petya', [192]);
    $t = chs_moves($pdo, $id, ['g1h3', 'g8h6', 'h3g1', 'h6g8', 'g1h3', 'g8h6', 'h3g1']);
    [$err, $g, $ended] = chs_play($pdo, $id, 20, 'h6g8', $t + 1000);
    assert_eq(['', true, '1/2', 'repeat'], [$err, $ended, $g['result'], $g['reason']]);
});

test('960 до миграции: «не настроено», обычные шахматы работают без колонки', function () {
    $pdo = cm_test_pdo();
    $pdo->exec('DROP TABLE cm_chess');
    $pdo->exec("CREATE TABLE cm_chess (
        id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id INTEGER NOT NULL, white_id INTEGER NOT NULL,
        black_id INTEGER NOT NULL, base_ms INTEGER NOT NULL, white_ms INTEGER NOT NULL, black_ms INTEGER NOT NULL,
        fen TEXT NOT NULL, moves TEXT NOT NULL, san TEXT NOT NULL, turn_at INTEGER NOT NULL,
        due_at INTEGER NOT NULL DEFAULT 0, draw_by TEXT NOT NULL DEFAULT '', msg_id INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'on', result TEXT NOT NULL DEFAULT '', reason TEXT NOT NULL DEFAULT '',
        rev INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)");
    $log = [];
    chs_people($pdo);
    cm_do(cm_ctx_for($pdo, $log, 7), 'шахматы 960 @petya');
    assert_eq(cm_t('not_ready2'), cm_last_text($log));
    $id = chs_start($pdo, $log);
    $g = cm_chess_get($pdo, $id);
    assert_eq([CHESS_START, ''], [$g['fen'], $g['start_fen']]);
    chs_moves($pdo, $id, ['e2e4', 'e7e5']);
    assert_eq(false, cm_chess_view($pdo, cm_chess_get($pdo, $id), 7, CHS_T0 + 3000)['c960']);
    $v = cm_chess_view($pdo, cm_chess_get($pdo, $id), 7, CHS_T0 + 3000);
    assert_eq(null, $v['pre'], 'без колонки pre-move — null: цепочку держит мини-приложение');
    assert_eq('illegal', cm_chess_premove($pdo, cm_chess_get($pdo, $id), 20, 'g8f6', CHS_T0 + 3000)[0]);
});

function chs_pre(PDO $pdo, int $id, int $uid, string $list, int $ms): array {
    return cm_chess_premove($pdo, cm_chess_get($pdo, $id), $uid, $list, $ms);
}

test('pre-move: цепочка ждёт хода соперника и срабатывает сразу, за 0,1 с с часов', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    $id = chs_start($pdo, $log);
    $t = chs_moves($pdo, $id, ['e2e4', 'e7e5']);
    [$err, $g] = chs_pre($pdo, $id, 20, 'b8c6 g8f6', $t + 500);
    assert_eq(['', 'b b8c6 g8f6', 2], [$err, $g['premove'], count($g['moves'])], 'цепочка лежит, хода нет');
    assert_eq(['b8c6', 'g8f6'], cm_chess_view($pdo, $g, 20, $t + 600)['pre'], 'своя цепочка видна');
    assert_eq([], cm_chess_view($pdo, $g, 7, $t + 600)['pre'], 'сопернику — нет');
    assert_eq([], cm_chess_view($pdo, $g, 99, $t + 600)['pre'], 'зрителю — нет');
    $black = $g['black_ms'];
    [$err, $g, $ended] = chs_play($pdo, $id, 7, 'g1f3', $t + 4000);
    assert_eq(['', false], [$err, $ended]);
    assert_eq(['g1f3', 'b8c6'], array_slice($g['moves'], 2), 'ход белых и сразу pre-move чёрных');
    assert_eq(['b g8f6', 'w', $black - CM_CHESS_PRE_MS, $t + 4000], [$g['premove'], cm_chess_turn($g), $g['black_ms'], $g['turn_at']]);
    [$err, $g] = chs_play($pdo, $id, 7, 'f1c4', $t + 6000);
    assert_eq(['', ['f1c4', 'g8f6'], ''], [$err, array_slice($g['moves'], 4), $g['premove']], 'второй ход цепочки');
});

test('pre-move: неразрешённый ход сбрасывает всю цепочку', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    $id = chs_start($pdo, $log);
    $t = chs_moves($pdo, $id, ['e2e4', 'd7d5']);
    chs_pre($pdo, $id, 20, 'd5d4 g8f6', $t + 100);
    [$err, $g] = chs_play($pdo, $id, 7, 'd2d4', $t + 2000);
    assert_eq(['', 3, '', 'b'], [$err, count($g['moves']), $g['premove'], cm_chess_turn($g)], 'd5d4 упёрся — ход за чёрными, цепочки нет');
    assert_eq([], cm_chess_view($pdo, $g, 20, $t + 2100)['pre']);
});

test('pre-move: взятие, превращение, мат цепочкой заканчивает партию', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    $id = chs_start($pdo, $log);
    $t = chs_moves($pdo, $id, ['f2f3', 'e7e5']);
    chs_pre($pdo, $id, 20, 'd8h4', $t + 100);
    [$err, $g, $ended] = chs_play($pdo, $id, 7, 'g2g4', $t + 3000);
    assert_eq(['', true, '0-1', 'mate', ''], [$err, $ended, $g['result'], $g['reason'], $g['premove']], 'мат дурака цепочкой');
    assert_eq('Qh4#', $g['san'][3]);
});

test('pre-move: ставят в свой ход (ход соперника уже пришёл) — ход сразу, часы как обычно', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    $id = chs_start($pdo, $log);
    $t = chs_moves($pdo, $id, ['e2e4', 'e7e5', 'g1f3']);
    $g = cm_chess_get($pdo, $id);
    $black = $g['black_ms'];
    [$err, $g] = chs_pre($pdo, $id, 20, 'b8c6 g8f6', $t + 2500);
    assert_eq(['', 'b8c6', 'b g8f6', $black - 2500], [$err, $g['moves'][3], $g['premove'], $g['black_ms']]);
});

test('pre-move: ply — цепочка от устаревшей позиции не ложится', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    $id = chs_start($pdo, $log);
    $t = chs_moves($pdo, $id, ['e2e4', 'e7e5', 'g1f3']);
    $pre = function (int $uid, string $list, ?int $ply) use ($pdo, $id, $t) {
        return cm_chess_premove($pdo, cm_chess_get($pdo, $id), $uid, $list, $t + 500, $ply);
    };
    assert_eq('stale', $pre(20, 'b8c6', 1)[0], 'партия ушла на два хода');
    assert_eq('stale', $pre(20, 'b8c6', 4)[0], 'из будущего');
    assert_eq('stale', $pre(20, 'b8c6', 3)[0], 'собрана в свой же ход');
    assert_eq(['', 'w f1c4'], [$pre(7, 'f1c4', 3)[0], cm_chess_get($pdo, $id)['premove']], 'белые ждут — ложится');
    assert_eq('', $pre(7, '', 1)[0], 'снять можно всегда');
    [$err, $g] = $pre(20, 'b8c6', 2);
    assert_eq(['', 'b8c6'], [$err, $g['moves'][3]], 'соперник успел походить — ход сразу');
});

test('pre-move: запись, предел, снять, конец партии и рокировка королём на g', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    $id = chs_start($pdo, $log);
    $t = chs_moves($pdo, $id, ['e2e4', 'e7e5']);
    assert_eq('illegal', chs_pre($pdo, $id, 20, 'b8c6 xx', $t)[0]);
    assert_eq('illegal', chs_pre($pdo, $id, 20, trim(str_repeat('a7a6 ', CM_CHESS_PRE_MAX + 1)), $t)[0]);
    assert_eq('turn', chs_pre($pdo, $id, 99, 'b8c6', $t)[0], 'зритель');
    assert_eq('b b8c6', chs_pre($pdo, $id, 20, 'B8C6', $t)[1]['premove']);
    assert_eq('', chs_pre($pdo, $id, 20, '', $t)[1]['premove'], 'снять');
    assert_eq('', chs_pre($pdo, $id, 7, '', $t)[0], 'снять пустую в свой ход — ничего');
    $t = chs_moves($pdo, $id, ['g1f3', 'b8c6', 'f1c4', 'g8f6'], $t);
    chs_pre($pdo, $id, 7, '', $t);
    [$err, $g] = chs_play($pdo, $id, 7, 'd2d3', $t + 1000);
    chs_pre($pdo, $id, 7, 'e1g1', $t + 1100);
    [$err, $g] = chs_play($pdo, $id, 20, 'd7d6', $t + 2000);
    assert_eq(['e1g1', 'O-O'], [$g['moves'][8], $g['san'][8]], 'рокировка цепочкой');
    chs_pre($pdo, $id, 20, 'c8g4 d8d7', $t + 2100);
    [$err, $g, $ended] = chs_act($pdo, $id, 20, 'resign', $t + 2200);
    assert_eq(['', true, ''], [$err, $ended, $g['premove']], 'конец партии убирает цепочку');
});

test('pre-move 960: рокировка королём на g переводится в ход на ладью', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    $id = chs_start960($pdo, $log, 'шахматы 960 белыми @petya', [518]);
    $g = cm_chess_get($pdo, $id);
    assert_eq(CHESS_START, preg_replace('/ (KQkq|HAha) /', ' KQkq ', $g['fen']), 'расстановка 518 — обычная');
    $t = chs_moves($pdo, $id, ['g1f3', 'g8f6', 'e2e3', 'e7e6', 'f1e2', 'f8e7']);
    chs_pre($pdo, $id, 20, 'e8g8', $t + 100);
    [$err, $g] = chs_play($pdo, $id, 7, 'a2a3', $t + 1000);
    assert_eq(['e8h8', 'O-O'], [$g['moves'][7], $g['san'][7]]);
});

// Туман войны: U7 белыми (жребий 0), Петя (20) чёрными, 99 — зритель.
function chs_view(PDO $pdo, int $id, int $uid, int $ms = CHS_T0): array {
    return cm_chess_view($pdo, cm_chess_get($pdo, $id), $uid, $ms);
}

test('туман: вызов — «туман», «туман войны», «fog», вместе с 960, цветом и минутами', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    cm_do(cm_ctx_for($pdo, $log, 7), 'шахматы туман @petya');
    assert_eq(2010, cm_offer_get($pdo, 1)['ref_id']);
    assert_eq('♟ Петя, U7 вызывает вас на партию в шахматы «туман войны» — по 10 мин на каждого! Видно только те поля, куда бьют ваши фигуры, шаха нет — побеждает тот, кто возьмёт короля.',
        cm_last_text($log));
    cm_do(cm_ctx_for($pdo, $log, 7), 'шахматы туман войны белыми 5 @petya');
    assert_eq(2105, cm_offer_get($pdo, 2)['ref_id']);
    cm_do(cm_ctx_for($pdo, $log, 7, '', ['reply_to_message' => cm_gmsg(20, 'го')]), 'Шахматы 960 Туман 3');
    assert_eq(3003, cm_offer_get($pdo, 3)['ref_id'], 'ответом, с 960');
    cm_do(cm_ctx_for($pdo, $log, 7), 'шахматы fog @petya');
    assert_eq(2010, cm_offer_get($pdo, 4)['ref_id']);
    cm_do(cm_ctx_for($pdo, $log, 7), 'шахматы туман');
    assert_eq(cm_t('need_target'), cm_last_text($log));
    foreach (['шахматы туман @petya' => true, 'шахматы туман войны 960 белыми 5 минут @petya' => true,
              'шахматы туман сегодня' => false, 'шахматы туманные' => false] as $text => $want) {
        assert_eq($want, cm_bare_ok(cm_ctx_for($pdo, $log, 7, $text), cm_parse($text, CM_BOT)), $text);
    }
});

test('туман: без миграции — «не настроено», обычные шахматы идут', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    $sql = (string)$pdo->query("SELECT sql FROM sqlite_master WHERE name = 'cm_chess'")->fetchColumn();
    $pdo->exec('DROP TABLE cm_chess');
    $pdo->exec(preg_replace('/,\s*fog INTEGER NOT NULL DEFAULT 0/', '', $sql));
    assert_eq(false, cm_chess_fog_ready($pdo));
    cm_do(cm_ctx_for($pdo, $log, 7), 'шахматы туман @petya');
    assert_eq(cm_t('not_ready2'), cm_last_text($log));
    $id = chs_start($pdo, $log);
    $g = cm_chess_get($pdo, $id);
    assert_eq([false, null, null], [$g['fog'], chs_view($pdo, $id, 7)['seen'], chs_view($pdo, $id, 7)['caps']]);
});

test('туман: «Принять» — партия с fog, в сообщении «туман войны»; игрок видит свою половину, зритель — ничего', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    $id = chs_start($pdo, $log, 'шахматы туман @petya');
    $g = cm_chess_get($pdo, $id);
    assert_eq([true, CHESS_START, 7], [$g['fog'], $g['fen'], $g['white_id']]);
    assert_eq("♟ Шахматы · туман войны · по 10 мин\n⚪ Белые — U7\n⚫ Чёрные — Петя\n\nПервый ход за белыми — U7. Откройте доску: на первый ход 3 минуты.",
        chs_last_edit($log)['text']);
    $w = chs_view($pdo, $id, 7);
    assert_eq([true, '8/8/8/8/8/8/PPPPPPPP/RNBQKBNR w KQ - 0 1', 32, 20, null],
        [$w['fog'], $w['fen'], count($w['seen']), count($w['legal']), $w['check']]);
    assert_eq(['w' => [], 'b' => []], $w['caps']);
    $b = chs_view($pdo, $id, 20);
    assert_eq(['rnbqkbnr/pppppppp/8/8/8/8/8/8 w kq - 0 1', []], [$b['fen'], $b['legal']]);
    $s = chs_view($pdo, $id, 99);
    assert_eq(['8/8/8/8/8/8/8/8 w - - 0 1', [], null], [$s['fen'], $s['seen'], $s['me']]);
});

test('туман: чужие ходы — «?», взятие — «?x<поле>», зритель видит только «?»', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    $id = chs_start($pdo, $log, 'шахматы туман @petya');
    chs_moves($pdo, $id, ['e2e4', 'd7d5', 'e4d5']);
    $g = cm_chess_get($pdo, $id);
    assert_eq(['e4', 'd5', 'exd5'], $g['san']);
    $w = chs_view($pdo, $id, 7);
    assert_eq([['e2e4', '?', 'e4d5'], ['e4', '?', 'exd5'], 'e4d5'], [$w['moves'], $w['san'], $w['last']]);
    assert_eq(['w' => ['p'], 'b' => []], $w['caps']);
    $b = chs_view($pdo, $id, 20);
    assert_eq([['?', 'd7d5', '?'], ['?', 'd5', '?xd5'], null], [$b['moves'], $b['san'], $b['last']]);
    assert_eq(true, in_array('d5', $b['seen'], true), 'чёрные видят, кто взял: d5 бьёт ферзь d8');
    $s = chs_view($pdo, $id, 99);
    assert_eq([['?', '?', '?'], ['?', '?', '?'], ['w' => [], 'b' => []]], [$s['moves'], $s['san'], $s['caps']]);
    [$err] = chs_play($pdo, $id, 20, 'd8d5', CHS_T0 + 9000);
    assert_eq('', $err);
    assert_eq(['e2e4', '?', 'e4d5', '?'], chs_view($pdo, $id, 7)['moves']);
    assert_eq('d8d5', chs_view($pdo, $id, 20)['last'], 'свой последний ход подсвечен');
});

test('туман: король под боем ходит, шаха нет, взятие короля — победа и всё открыто', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    $id = chs_start($pdo, $log, 'шахматы туман @petya');
    $t = chs_moves($pdo, $id, ['e2e4', 'f7f6', 'd1h5']);
    $g = cm_chess_get($pdo, $id);
    assert_eq('Qh5', $g['san'][2], 'без «+»');
    $b = chs_view($pdo, $id, 20, $t);
    assert_eq([null, true], [$b['check'], in_array('a7a6', $b['legal'], true)], 'чёрные не знают о шахе и ходят чем хотят');
    [$err, $g, $ended] = chs_play($pdo, $id, 20, 'a7a6', $t + 1000);
    assert_eq(['', false], [$err, $ended]);
    [$err, $g, $ended] = chs_play($pdo, $id, 7, 'h5e8', $t + 2000);
    assert_eq(['', true, '1-0', 'king', 'Qxe8'], [$err, $ended, $g['result'], $g['reason'], $g['san'][4]]);
    assert_eq("♟ Шахматы · туман войны · по 10 мин\n⚪ Белые — U7\n⚫ Чёрные — Петя\n\n♚ Король взят на 3-м ходу.\n"
        . cm_t('game_won', ['name' => 'U7']), cm_plain(cm_chess_result_text($pdo, $g)));
    $s = chs_view($pdo, $id, 99, $t + 3000);
    assert_eq([$g['fen'], null, $g['moves'], $g['san'], 'w'], [$s['fen'], $s['seen'], $s['moves'], $s['san'], $s['winner']]);
    assert_eq(['w' => ['k'], 'b' => []], $s['caps']);
    assert_eq(['wins' => 1, 'losses' => 0, 'draws' => 0], cm_game_stat($pdo, CM_CHAT, 7, 'chess'));
});

test('туман: время вышло — проигрыш даже против голого короля', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    $id = chs_start($pdo, $log, 'шахматы туман @petya');
    $t = chs_moves($pdo, $id, ['e2e4', 'e7e5']);
    $pdo->exec("UPDATE cm_chess SET fen = '4k3/8/8/8/8/8/8/4K2R w - - 0 5' WHERE id = " . $id);
    $g = cm_chess_get($pdo, $id);
    $done = cm_chess_due($pdo, $g, $g['due_at'] + 1);
    assert_eq(['0-1', 'time'], [$done['result'], $done['reason']], 'у чёрных один король, а победа их');
});

test('туман: pre-move — ход короля под бой из цепочки проходит', function () {
    $pdo = cm_test_pdo();
    $log = [];
    chs_people($pdo);
    $id = chs_start($pdo, $log, 'шахматы туман @petya');
    $t = chs_moves($pdo, $id, ['e2e4', 'f7f5', 'e4f5', 'e8f7']);
    chs_pre($pdo, $id, 20, 'f7g6', $t + 100);
    [$err, $g] = chs_play($pdo, $id, 7, 'd1g4', $t + 1000);
    assert_eq(['', 'f7g6', 'Kg6', 'w'], [$err, $g['moves'][5], $g['san'][5], cm_chess_turn($g)], 'g6 бьют пешка f5 и ферзь g4');
});

run_tests();
