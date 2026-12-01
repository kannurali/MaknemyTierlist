<?php
define('TESTING', 1);
require __DIR__ . '/lib.php';
require __DIR__ . '/../public_html/api/_bootstrap.php';
require __DIR__ . '/../public_html/api/tg_game.php';
require __DIR__ . '/../public_html/api/chess_bot.php';
require __DIR__ . '/../public_html/api/lib/cm/cm.php';
require __DIR__ . '/cm_helpers.php';

// Шахматы против Stockfish: судья ходов (api/lib/chess_bot.php,
// api/chess_bot.php), топ побед по полосам силы (api/tg_game.php, вид chess)
// и команды чата «шахматы бот», «топ стокфиш».

const CB_NOW = 1764400000;
const CB_SECRET = 'test-secret';
// Мат Легаля: белые матуют 7-м ходом, 13 полуходов.
const CB_WHITE_WIN = ['e2e4', 'e7e5', 'g1f3', 'd7d6', 'f1c4', 'c8g4', 'b1c3', 'g7g6', 'f3e5', 'g4d1', 'c4f7', 'e8e7', 'c3d5'];
// Мат ферзём на h4: чёрные матуют, 10 полуходов.
const CB_BLACK_WIN = ['f2f3', 'e7e5', 'a2a3', 'd7d5', 'b2b3', 'b8c6', 'c2c3', 'g8h6', 'g2g4', 'd8h4'];

function cb_pdo(): PDO {
    $pdo = test_db();
    $pdo->exec("CREATE TABLE IF NOT EXISTS tg_game_scores (
        game TEXT NOT NULL, user_id INTEGER NOT NULL, name TEXT NOT NULL DEFAULT '',
        best INTEGER NOT NULL DEFAULT 0, line_count INTEGER NOT NULL DEFAULT 0, level INTEGER NOT NULL DEFAULT 1,
        games INTEGER NOT NULL DEFAULT 0, best_at INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL,
        PRIMARY KEY (game, user_id))");
    return $pdo;
}

function cb_call(PDO $pdo, array $body, int $uid, int $now = CB_NOW, string $first = 'Игрок'): array {
    $auth = ['user' => ['id' => $uid, 'first_name' => $first, 'last_name' => (string)$uid], 'start' => 'chessbot'];
    return tg_game_api($pdo, $body, $auth, CB_SECRET, $now, function () { return true; });
}

// Партия: start на полосе $game, через $dur секунд — end с ходами и Elo.
function cb_win(PDO $pdo, string $game, int $uid, array $moves, int $elo, int $dur = 120, int $start = CB_NOW, string $first = 'Игрок'): array {
    [$c, $s] = cb_call($pdo, ['act' => 'start', 'game' => $game], $uid, $start, $first);
    assert_eq(200, $c, 'start');
    return cb_call($pdo, ['act' => 'end', 'game' => $game, 'run' => $s['run'], 'moves' => $moves, 'elo' => $elo], $uid, $start + $dur, $first);
}

test('судья: состояние партии по ходам — как у доски чат-менеджера', function () {
    $s = chess_bot_state([]);
    assert_eq([true, 'w', 'on', 20, null, []], [$s['ok'], $s['turn'], $s['status'], count($s['legal']), $s['last'], $s['san']]);
    $s = chess_bot_state(CB_WHITE_WIN);
    assert_eq(['done', 'mate', '1-0', 'w', 'e7'], [$s['status'], $s['reason'], $s['result'], $s['winner'], $s['check']]);
    assert_eq('Nd5#', end($s['san']));
    assert_eq('Bxf7+', $s['san'][10]);
    assert_eq([], $s['legal'], 'после мата ходить некому');
    $s = chess_bot_state(CB_BLACK_WIN);
    assert_eq(['mate', '0-1', 'b', 'Qh4#'], [$s['reason'], $s['result'], $s['winner'], end($s['san'])]);
    $s = chess_bot_state(['E2E4', 'e7e5']);
    assert_eq(['e2e4', 'e7e5'], $s['moves'], 'ход в любом регистре');
    assert_eq(['ok' => false, 'error' => 'illegal', 'at' => 1], chess_bot_state(['e2e4', 'e2e4']));
    assert_eq('illegal', chess_bot_state(array_merge(CB_BLACK_WIN, ['e1f2']))['error'], 'после мата ходов нет');
    assert_eq('bad', chess_bot_state(['e2e4', 5])['error']);
    assert_eq('bad', chess_bot_state(['a' => 'e2e4'])['error'], 'только список');
    assert_eq('long', chess_bot_state(array_fill(0, CHESS_BOT_MAX_PLIES + 1, 'g1f3'))['error']);
});

test('судья: ничьи — повторение, пат', function () {
    $rep = ['g1f3', 'g8f6', 'f3g1', 'f6g8', 'g1f3', 'g8f6', 'f3g1', 'f6g8'];
    $s = chess_bot_state($rep);
    assert_eq(['done', 'repeat', '1/2', null], [$s['status'], $s['reason'], $s['result'], $s['winner']]);
    $s = chess_bot_state(array_slice($rep, 0, 7));
    assert_eq('on', $s['status'], 'дважды — ещё не ничья');
    $stale = ['e2e3', 'a7a5', 'd1h5', 'a8a6', 'h5a5', 'h7h5', 'h2h4', 'a6h6', 'a5c7', 'f7f6', 'c7d7', 'e8f7', 'd7b7', 'd8d3', 'b7b8', 'd3h7', 'b8c8', 'f7g6', 'c8e6'];
    $s = chess_bot_state($stale);
    assert_eq(['done', 'stalemate', '1/2'], [$s['status'], $s['reason'], $s['result']], 'самый быстрый пат');
});

test('API судьи: коды ответа и лимит', function () {
    $yes = function () { return true; };
    [$c, $s] = chess_bot_api(['moves' => ['e2e4']], $yes);
    assert_eq([200, 'b'], [$c, $s['turn']]);
    assert_eq(422, chess_bot_api(['moves' => ['e2e5']], $yes)[0]);
    assert_eq(400, chess_bot_api([], $yes)[0], 'без ходов');
    assert_eq(400, chess_bot_api(['moves' => 'e2e4'], $yes)[0], 'не список');
    assert_eq(429, chess_bot_api(['moves' => []], function () { return false; })[0]);
});

test('полосы силы бота — уровни топа', function () {
    assert_eq(['chessbot_1', 'chessbot_1', 'chessbot_2', 'chessbot_3', 'chessbot_4', 'chessbot_4', '', ''],
        array_map('chess_bot_band', [1320, 1599, 1600, 2399, 2400, 3190, 1319, 3191]));
    $prev = CHESS_BOT_ELO_MIN - 1;
    foreach (CHESS_BOT_BANDS as $key => [$lo, $hi]) {
        assert_eq($prev + 1, $lo, "$key: полосы встык");
        assert_eq('chess', TG_GAME_SCORED[$key] ?? null, "$key: свой топ");
        $prev = $hi;
    }
    assert_eq(CHESS_BOT_ELO_MAX, $prev, 'до верха шкалы');
});

test('победа: мат от игрока любым цветом, не короче 10 полуходов и не быстрее 0,25 с на полуход', function () {
    assert_eq('w', chess_bot_win(CB_WHITE_WIN, 60));
    assert_eq('b', chess_bot_win(CB_BLACK_WIN, 60));
    assert_eq('', chess_bot_win(['f2f3', 'e7e5', 'g2g4', 'd8h4'], 60), 'мат «дурака» — 4 полухода');
    assert_eq('', chess_bot_win(array_slice(CB_WHITE_WIN, 0, 12), 60), 'не мат');
    assert_eq('', chess_bot_win(CB_WHITE_WIN, 3), '13 полуходов за 3 секунды');
    assert_eq('w', chess_bot_win(CB_WHITE_WIN, 4));
});

test('топ: победа засчитывается на своей полосе, побед +1, лучший Elo — максимум', function () {
    $pdo = cb_pdo();
    [$c, $out] = cb_win($pdo, 'chessbot_2', 7, CB_WHITE_WIN, 1700);
    assert_eq([200, 1, true], [$c, $out['best'], $out['record']]);
    assert_eq(['place' => 1, 'best' => 1, 'lines' => 1700], $out['me']);
    [$c, $out] = cb_win($pdo, 'chessbot_2', 7, CB_BLACK_WIN, 1650, 120, CB_NOW + 1000);
    assert_eq([200, 2], [$c, $out['best']]);
    assert_eq(['place' => 1, 'best' => 2, 'lines' => 1700], $out['me'], 'лучший Elo не падает');
    cb_win($pdo, 'chessbot_2', 8, CB_WHITE_WIN, 1999, 120, CB_NOW, 'Второй');
    [, $t] = cb_call($pdo, ['act' => 'top', 'game' => 'chessbot_2'], 8);
    assert_eq([['Игрок 7', 2, 1700], ['Второй 8', 1, 1999]], array_map(function ($r) { return [$r['name'], $r['score'], $r['lines']]; }, $t['top']));
    [, $t] = cb_call($pdo, ['act' => 'top', 'game' => 'chessbot_3'], 8);
    assert_eq([], $t['top'], 'другая полоса пуста');
    [, $all] = cb_call($pdo, ['act' => 'tops'], 8);
    assert_eq(2, $all['games']['chessbot_2']['players'], 'и в топах меню игр');
});

test('топ: чужая полоса, не мат, слишком быстро, мусор — 422', function () {
    $pdo = cb_pdo();
    assert_eq(422, cb_win($pdo, 'chessbot_1', 7, CB_WHITE_WIN, 1700)[0], 'Elo не с этой полосы');
    assert_eq(422, cb_win($pdo, 'chessbot_4', 7, array_slice(CB_WHITE_WIN, 0, 12), 3190)[0], 'партия не кончилась');
    assert_eq(422, cb_win($pdo, 'chessbot_4', 7, CB_WHITE_WIN, 3190, 2)[0], 'слишком быстро');
    assert_eq(422, cb_win($pdo, 'chessbot_4', 7, ['e2e4', '<b>'], 3190)[0], 'не ходы');
    [, $s] = cb_call($pdo, ['act' => 'start', 'game' => 'chessbot_4'], 7);
    assert_eq(422, cb_call($pdo, ['act' => 'end', 'game' => 'chessbot_4', 'run' => $s['run'], 'moves' => CB_WHITE_WIN, 'elo' => 2500.5], 7, CB_NOW + 120)[0], 'Elo не целое');
    assert_eq(422, cb_call($pdo, ['act' => 'end', 'game' => 'chessbot_4', 'run' => $s['run'], 'moves' => CB_WHITE_WIN, 'elo' => '2500'], 7, CB_NOW + 120)[0], 'Elo строкой');
    [, $s] = cb_call($pdo, ['act' => 'start', 'game' => 'chessbot_1'], 7);
    assert_eq(422, cb_call($pdo, ['act' => 'end', 'game' => 'chessbot_4', 'run' => $s['run'], 'moves' => CB_WHITE_WIN, 'elo' => 3000], 7, CB_NOW + 120)[0], 'метка другой полосы');
    assert_eq(0, (int)$pdo->query('SELECT COUNT(*) FROM tg_game_scores')->fetchColumn());
    assert_eq(true, cb_win($pdo, 'chessbot_4', 7, CB_WHITE_WIN, 3190)[1]['record'], 'максимум — верхняя полоса');
});

test('чат: «шахматы бот» — кнопка, «шахматы» — по-прежнему партия с человеком, «топ стокфиш» — по полосам', function () {
    assert_eq('chess', cm_parse('шахматы', CM_BOT)['handler']);
    assert_eq(['site', 'шахматы бот'], [cm_parse('Шахматы бот', CM_BOT)['handler'], cm_parse('Шахматы бот', CM_BOT)['phrase']]);
    assert_eq('chessbot_top', cm_parse('шахматы бот топ', CM_BOT)['handler']);
    $pdo = cm_test_pdo();
    $pdo->exec("CREATE TABLE IF NOT EXISTS tg_game_scores (
        game TEXT NOT NULL, user_id INTEGER NOT NULL, name TEXT NOT NULL DEFAULT '',
        best INTEGER NOT NULL DEFAULT 0, line_count INTEGER NOT NULL DEFAULT 0, level INTEGER NOT NULL DEFAULT 1,
        games INTEGER NOT NULL DEFAULT 0, best_at INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL,
        PRIMARY KEY (game, user_id))");
    $log = [];
    $run = function (string $text) use ($pdo, &$log) {
        cm_handle_update($pdo, cm_cfg(), cm_rec($log), ['update_id' => 1, 'message' => cm_gmsg(7, $text)], CM_NOW);
    };
    $run('Шахматы бот');
    $run('/stockfish');
    $calls = cm_calls($log, 'sendMessage');
    assert_eq(2, count($calls));
    assert_eq(TG_PAGES['chessbot'][1], $calls[0][1]['text']);
    $want = [[['text' => 'Играть со Stockfish', 'url' => 'https://t.me/' . CM_BOT . '?startapp=chessbot']]];
    assert_eq($want, $calls[0][1]['reply_markup']['inline_keyboard']);
    assert_eq($want, $calls[1][1]['reply_markup']['inline_keyboard']);
    $run('топ стокфиш');
    assert_eq(cm_t('chessbot_top_empty'), cm_last_text($log));
    cb_win($pdo, 'chessbot_1', 600, CB_WHITE_WIN, 1400, 120, CB_NOW, 'Новичок');
    cb_win($pdo, 'chessbot_3', 700, CB_BLACK_WIN, 2350, 120, CB_NOW, 'Мастер');
    cb_win($pdo, 'chessbot_3', 700, CB_WHITE_WIN, 2100, 120, CB_NOW + 500, 'Мастер');
    $run('Стокфиш топ');
    $p = cm_calls($log, 'sendMessage');
    $p = end($p)[1];
    assert_eq(cm_t('chessbot_top_head') . "\n\n" . 'Новичок · 1320–1599 Elo' . "\n" . '1. Новичок 600 — побед: 1, лучшая — 1400 Elo' . "\n\n"
        . 'Сильный · 2000–2399 Elo' . "\n" . '1. Мастер 700 — побед: 2, лучшая — 2350 Elo', $p['text'], 'пустые полосы не показываем');
    assert_eq($want, $p['reply_markup']['inline_keyboard']);
    $n = count(cm_calls($log, 'sendMessage'));
    $run('шахматы бот сильный');
    assert_eq($n, count(cm_calls($log, 'sendMessage')), 'лишнее слово без префикса — речь');
    cm_do(cm_ctx_for($pdo, $log, CM_OWNER), 'дк игры 6');
    $run('/шахматы бот');
    assert_eq(cm_t('cmd_off'), cm_last_text($log), 'раздел «игры» выключен');
});

run_tests();
