<?php
define('TESTING', 1);
require __DIR__ . '/lib.php';
require __DIR__ . '/../public_html/api/_bootstrap.php';
require __DIR__ . '/../public_html/api/tg_game.php';
require __DIR__ . '/../public_html/api/lib/cm/cm.php';
require __DIR__ . '/cm_helpers.php';

// Рекорды игр мини-приложения: api/lib/tg_game.php, api/tg_game.php и
// «топ блокс» в чате. Запросы зовут tg_game_api() напрямую: подпись
// initData проверяет gw_tg_app_auth (её тесты — в giveaway_test.php).

const TGG_NOW = 1764400000;
const TGG_SECRET = 'test-secret';

// Зеркалит schema.sql и docs/migrations/2026-11-29-tg-game-scores.sql.
function tgg_table(PDO $pdo): void {
    $pdo->exec("CREATE TABLE IF NOT EXISTS tg_game_scores (
        game TEXT NOT NULL, user_id INTEGER NOT NULL, name TEXT NOT NULL DEFAULT '',
        best INTEGER NOT NULL DEFAULT 0, line_count INTEGER NOT NULL DEFAULT 0, level INTEGER NOT NULL DEFAULT 1,
        games INTEGER NOT NULL DEFAULT 0, best_at INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL,
        PRIMARY KEY (game, user_id))");
}

function tgg_pdo(): PDO {
    $pdo = test_db();
    tgg_table($pdo);
    return $pdo;
}

function tgg_auth(int $id, array $extra = []): array {
    return ['user' => $extra + ['id' => $id, 'first_name' => 'Игрок', 'last_name' => (string)$id], 'start' => 'blocks'];
}

function tgg_call(PDO $pdo, array $body, int $uid, int $now = TGG_NOW, array $user = [], ?callable $allow = null): array {
    $allow = $allow ?? function () { return true; };
    return tg_game_api($pdo, $body + ['game' => 'blocks'], tgg_auth($uid, $user), TGG_SECRET, $now, $allow);
}

// Сыграть партию: start, через $dur секунд — end с итогом.
function tgg_play(PDO $pdo, int $uid, array $r, int $dur, int $start = TGG_NOW, array $user = []): array {
    [$c, $s] = tgg_call($pdo, ['act' => 'start'], $uid, $start, $user);
    assert_eq(200, $c, 'start');
    return tgg_call($pdo, ['act' => 'end', 'run' => $s['run']] + $r, $uid, $start + $dur, $user);
}

function tgg_run(PDO $pdo, array $msg, array &$log): void {
    cm_handle_update($pdo, cm_cfg(), cm_rec($log), ['update_id' => 1, 'message' => $msg], CM_NOW);
}

function tgg_r(int $score, int $lines, int $pieces): array {
    return ['score' => $score, 'lines' => $lines, 'level' => intdiv($lines, 10) + 1, 'pieces' => $pieces];
}

test('метка партии: своя игра и свой игрок, не из будущего и не старше 6 часов', function () {
    $run = tg_game_run(TGG_SECRET, 'blocks', 7, TGG_NOW);
    assert_eq(TGG_NOW, tg_game_run_start(TGG_SECRET, 'blocks', 7, $run, TGG_NOW + 100));
    assert_eq(null, tg_game_run_start(TGG_SECRET, 'blocks', 8, $run, TGG_NOW + 100), 'чужой игрок');
    assert_eq(null, tg_game_run_start(TGG_SECRET, 'snake', 7, $run, TGG_NOW + 100), 'чужая игра');
    assert_eq(null, tg_game_run_start('other', 'blocks', 7, $run, TGG_NOW + 100), 'чужой секрет');
    assert_eq(null, tg_game_run_start(TGG_SECRET, 'blocks', 7, $run, TGG_NOW + TG_GAME_RUN_TTL + 1), 'старая');
    assert_eq(null, tg_game_run_start(TGG_SECRET, 'blocks', 7, $run, TGG_NOW - 60), 'из будущего');
    $forged = (TGG_NOW - 3600) . substr($run, strpos($run, '.'));
    assert_eq(null, tg_game_run_start(TGG_SECRET, 'blocks', 7, $forged, TGG_NOW), 'время подменено');
    foreach ([null, 5, '', 'abc', $run . 'x'] as $bad) {
        assert_eq(null, tg_game_run_start(TGG_SECRET, 'blocks', 7, $bad, TGG_NOW));
    }
});

test('правдоподобие итога', function () {
    assert_true(tg_game_plausible('blocks', tgg_r(1200, 10, 30), 60), 'обычная партия');
    assert_true(tg_game_plausible('blocks', tgg_r(44, 0, 1), 1), 'одна фигура сбросом с верха');
    assert_eq(false, tg_game_plausible('blocks', tgg_r(0, 0, 3), 60), 'ноль очков — не рекорд');
    assert_eq(false, tg_game_plausible('blocks', ['score' => 1200, 'lines' => 10, 'level' => 1, 'pieces' => 30], 60), 'уровень не от линий');
    assert_eq(false, tg_game_plausible('blocks', tgg_r(1200, 10, 24), 60), 'на 10 линий нужно 25 фигур');
    assert_eq(false, tg_game_plausible('blocks', tgg_r(200 * 10 * 2 + 44 * 30 + 1, 10, 30), 60), 'очков больше, чем дают линии и сбросы');
    assert_true(tg_game_plausible('blocks', tgg_r(200 * 10 * 2 + 44 * 30, 10, 30), 60), 'ровно потолок');
    assert_eq(false, tg_game_plausible('blocks', tgg_r(1200, 10, 30), 6), 'быстрее 5 фигур в секунду');
    assert_eq(false, tg_game_plausible('blocks', tgg_r(TG_GAME_MAX_SCORE + 1, 100000, 300000), TG_GAME_RUN_TTL), 'потолок очков');
    assert_eq(null, tg_game_result('blocks', ['score' => '5', 'lines' => 0, 'level' => 1, 'pieces' => 1]), 'строка вместо числа');
    assert_eq(null, tg_game_result('blocks', ['score' => 5, 'lines' => -1, 'level' => 1, 'pieces' => 1]), 'отрицательное');
    assert_eq(null, tg_game_result('blocks', ['score' => 5, 'lines' => 0, 'level' => 1]), 'нет фигур');
});

test('имя для топа — из Telegram, без мусора и не длиннее 32', function () {
    assert_eq('Иван П', tg_game_name(['first_name' => 'Иван', 'last_name' => 'П']));
    assert_eq('Иван', tg_game_name(['first_name' => ' Иван ', 'username' => 'ivan']));
    assert_eq('ivan', tg_game_name(['first_name' => '', 'username' => 'ivan']), 'ник без @');
    assert_eq('Игрок', tg_game_name(['first_name' => "\u{200B}\u{202E}"]));
    assert_eq('A B', tg_game_name(['first_name' => "A\n\t", 'last_name' => "B\x07"]));
    assert_eq(32, mb_strlen(tg_game_name(['first_name' => str_repeat('я', 50)])));
});

test('партия: start → end пишет рекорд, хуже прежнего — только счётчик партий', function () {
    $pdo = tgg_pdo();
    [$c, $out] = tgg_play($pdo, 7, tgg_r(1500, 12, 40), 120);
    assert_eq(200, $c);
    assert_eq([true, 1500, true], [$out['ok'], $out['best'], $out['record']]);
    assert_eq(['place' => 1, 'best' => 1500, 'lines' => 12], $out['me']);
    assert_eq(1, $out['players']);
    [$c, $out] = tgg_play($pdo, 7, tgg_r(300, 2, 10), 60, TGG_NOW + 500, ['first_name' => 'Новое']);
    assert_eq([200, 1500, false], [$c, $out['best'], $out['record']]);
    $row = $pdo->query("SELECT name, best, line_count, level, games FROM tg_game_scores WHERE user_id = 7")->fetch(PDO::FETCH_ASSOC);
    assert_eq(['name' => 'Новое 7', 'best' => '1500', 'line_count' => '12', 'level' => '2', 'games' => '2'], array_map('strval', $row));
    [$c, $out] = tgg_play($pdo, 7, tgg_r(2600, 21, 60), 200, TGG_NOW + 1000);
    assert_eq([200, 2600, true], [$c, $out['best'], $out['record']]);
});

test('неправдоподобный итог и чужая метка — 422, в топ не попадают', function () {
    $pdo = tgg_pdo();
    assert_eq(422, tgg_play($pdo, 7, tgg_r(999999, 1, 3), 10)[0], 'очки с потолка');
    assert_eq(422, tgg_play($pdo, 7, tgg_r(1500, 12, 40), 2)[0], 'слишком быстро');
    [, $s] = tgg_call($pdo, ['act' => 'start'], 8);
    assert_eq(422, tgg_call($pdo, ['act' => 'end', 'run' => $s['run']] + tgg_r(1500, 12, 40), 7, TGG_NOW + 120)[0], 'метка другого игрока');
    assert_eq(422, tgg_call($pdo, ['act' => 'end'] + tgg_r(1500, 12, 40), 7, TGG_NOW + 120)[0], 'без метки');
    assert_eq(0, (int)$pdo->query('SELECT COUNT(*) FROM tg_game_scores')->fetchColumn());
});

test('топ: по рекорду, равный рекорд — кто раньше; своё место и вне десятки', function () {
    $pdo = tgg_pdo();
    for ($i = 1; $i <= 12; $i++) {
        assert_eq(200, tgg_play($pdo, 100 + $i, tgg_r(100 * $i, 0, 3 * $i), 60, TGG_NOW + $i)[0]);
    }
    assert_eq(200, tgg_play($pdo, 200, tgg_r(1200, 0, 30), 60, TGG_NOW + 50)[0], 'тот же рекорд, что у 112, но позже');
    [$c, $t] = tgg_call($pdo, ['act' => 'top'], 101, TGG_NOW + 100);
    assert_eq(200, $c);
    assert_eq(10, count($t['top']));
    assert_eq([1200, 1200, 1100], array_column(array_slice($t['top'], 0, 3), 'score'));
    assert_eq(['Игрок 112', 'Игрок 200'], array_column(array_slice($t['top'], 0, 2), 'name'), 'раньше поставил — выше');
    assert_eq(range(1, 10), array_column($t['top'], 'n'));
    assert_eq(['place' => 13, 'best' => 100, 'lines' => 0], $t['me'], 'место вне десятки');
    assert_eq(13, $t['players']);
    assert_eq([], array_filter(array_column($t['top'], 'me')), 'себя в десятке нет');
    [, $t] = tgg_call($pdo, ['act' => 'top'], 110, TGG_NOW + 100);
    assert_eq([false, false, false, true, false], array_column(array_slice($t['top'], 0, 5), 'me'), 'своя строка отмечена');
    [, $t] = tgg_call($pdo, ['act' => 'top'], 999, TGG_NOW + 100);
    assert_eq(null, $t['me'], 'кто не играл — без места');
});

test('API: чужая игра, нет таблицы, неизвестное действие, лимит', function () {
    $pdo = tgg_pdo();
    assert_eq(404, tgg_call($pdo, ['act' => 'top', 'game' => 'chess'], 7)[0], 'чужая игра');
    assert_eq(404, tgg_call($pdo, ['act' => 'top', 'game' => ['blocks']], 7)[0]);
    assert_eq(404, tgg_call(test_db(), ['act' => 'top'], 7)[0], 'миграция не запущена');
    assert_eq(400, tgg_call($pdo, ['act' => 'win'], 7)[0]);
    $seen = [];
    $deny = function (string $bucket) use (&$seen) { $seen[] = $bucket; return false; };
    assert_eq(429, tgg_call($pdo, ['act' => 'start'], 7, TGG_NOW, [], $deny)[0]);
    assert_eq(429, tgg_call($pdo, ['act' => 'end'], 7, TGG_NOW, [], $deny)[0]);
    assert_eq(429, tgg_call($pdo, ['act' => 'top'], 7, TGG_NOW, [], $deny)[0]);
    assert_eq(['tg_game_start', 'tg_game_end', 'tg_game_top'], $seen);
});

test('миграция и schema.sql заводят одну и ту же таблицу', function () {
    $mig = file_get_contents(__DIR__ . '/../docs/migrations/2026-11-29-tg-game-scores.sql');
    $schema = file_get_contents(__DIR__ . '/../schema.sql');
    preg_match('/CREATE TABLE IF NOT EXISTS tg_game_scores \(.*?\) ENGINE[^;]*;/s', $mig, $a);
    preg_match('/CREATE TABLE IF NOT EXISTS tg_game_scores \(.*?\) ENGINE[^;]*;/s', $schema, $b);
    assert_true(isset($a[0]) && isset($b[0]));
    assert_eq(str_replace("\r", '', $a[0]), str_replace("\r", '', $b[0]));
    assert_eq(false, (bool)preg_match('/^\s*lines\s/m', $a[0]), 'LINES — зарезервированное слово MySQL');
});

test('«топ блокс» в чате: общий топ, кнопка в игру, без таблицы — не настроено', function () {
    $pdo = cm_test_pdo();
    $log = [];
    tgg_run($pdo, cm_gmsg(7, 'топ блокс'), $log);
    assert_eq(cm_t('not_ready2'), cm_last_text($log));
    tgg_table($pdo);
    tgg_run($pdo, cm_gmsg(7, 'Топ Блоксов'), $log);
    assert_eq(cm_t('blocks_top_empty'), cm_last_text($log));
    tgg_play($pdo, 501, tgg_r(12340, 30, 90), 600, TGG_NOW, ['first_name' => 'Вася', 'last_name' => '']);
    tgg_play($pdo, 502, tgg_r(800, 4, 12), 60, TGG_NOW, ['first_name' => '<b>Петя</b>', 'last_name' => '']);
    tgg_run($pdo, cm_gmsg(7, '!блоксы топ'), $log);
    $p = cm_calls($log, 'sendMessage');
    $p = end($p)[1];
    assert_eq(cm_t('blocks_top_head') . "\n1. Вася — 12 340\n2. <b>Петя</b> — 800\n" . cm_t('blocks_top_more', ['n' => 2]), $p['text']);
    assert_true(empty($p['parse_mode']), 'имя как есть, без HTML-разметки');
    assert_eq([[['text' => 'Играть в Блоксы', 'url' => 'https://t.me/' . CM_BOT . '?startapp=blocks']]], $p['reply_markup']['inline_keyboard']);
    $n = count(cm_calls($log, 'sendMessage'));
    tgg_run($pdo, cm_gmsg(7, 'топ блокс кто первый'), $log);
    assert_eq($n, count(cm_calls($log, 'sendMessage')), 'в речи молчим');
    cm_do(cm_ctx_for($pdo, $log, CM_OWNER), 'дк игры 6');
    tgg_run($pdo, cm_gmsg(7, '/топ блокс'), $log);
    assert_eq(cm_t('cmd_off'), cm_last_text($log), 'игры выключены');
});

test('змейка: итог — фрукты и шаги, шагов не больше, чем успеть на уровне', function () {
    $s = function (int $fruits, int $steps): array { return ['score' => $fruits, 'steps' => $steps, 'lines' => 0, 'level' => 1]; };
    assert_eq($s(12, 300), tg_game_result('snake_hard', ['score' => 12, 'steps' => 300]));
    assert_eq(null, tg_game_result('snake', ['score' => 12]), 'без шагов');
    assert_eq(null, tg_game_result('snake', ['score' => 12, 'steps' => 1.5]), 'дробные шаги');
    assert_true(tg_game_plausible('snake', $s(12, 300), 60), 'лёгкий: 300 шагов за минуту — можно');
    assert_eq(false, tg_game_plausible('snake', $s(12, 400), 60), 'лёгкий: 400 шагов за минуту — быстрее 5,25 в секунду');
    assert_true(tg_game_plausible('snake_hard', $s(12, 400), 60), 'сложный: 400 шагов за минуту — можно');
    assert_eq(false, tg_game_plausible('snake_hard', $s(12, 600), 60), 'сложный: 600 — нет');
    assert_eq(false, tg_game_plausible('snake', $s(0, 300), 60), 'ноль фруктов');
    assert_eq(false, tg_game_plausible('snake', $s(30, 20), 60), 'фруктов больше шагов');
    assert_true(tg_game_plausible('snake', $s(TG_GAME_SNAKE_MAX, 3000), 3600), 'поле заполнено');
    assert_eq(false, tg_game_plausible('snake', $s(TG_GAME_SNAKE_MAX + 1, 3000), 3600), 'больше, чем влезает на поле');
    assert_eq(false, tg_game_plausible('snake', tgg_r(1200, 10, 30), 600), 'итог Блоксов змейке не годится');
});

test('змейка: у каждого уровня свой топ, метка партии — своего уровня', function () {
    $pdo = tgg_pdo();
    [$c, $s] = tgg_call($pdo, ['act' => 'start', 'game' => 'snake_hard'], 7);
    assert_eq(200, $c);
    assert_eq(422, tgg_call($pdo, ['act' => 'end', 'game' => 'snake', 'run' => $s['run'], 'score' => 10, 'steps' => 100], 7, TGG_NOW + 60)[0], 'метка сложного на лёгком');
    [$c, $out] = tgg_call($pdo, ['act' => 'end', 'game' => 'snake_hard', 'run' => $s['run'], 'score' => 10, 'steps' => 100], 7, TGG_NOW + 60);
    assert_eq([200, 10, true], [$c, $out['best'], $out['record']]);
    [, $s] = tgg_call($pdo, ['act' => 'start', 'game' => 'snake'], 8);
    tgg_call($pdo, ['act' => 'end', 'game' => 'snake', 'run' => $s['run'], 'score' => 25, 'steps' => 200], 8, TGG_NOW + 60);
    [, $t] = tgg_call($pdo, ['act' => 'top', 'game' => 'snake_hard'], 8);
    assert_eq([['n' => 1, 'name' => 'Игрок 7', 'score' => 10, 'lines' => 0, 'me' => false]], $t['top']);
    assert_eq(null, $t['me'], 'на сложном 8-й не играл');
    [, $t] = tgg_call($pdo, ['act' => 'top', 'game' => 'snake'], 8);
    assert_eq([25], array_column($t['top'], 'score'));
    assert_eq(['place' => 1, 'best' => 25, 'lines' => 0], $t['me']);
    [, $t] = tgg_call($pdo, ['act' => 'top', 'game' => 'blocks'], 8);
    assert_eq([], $t['top'], 'змейка в топ Блоксов не попадает');
});

test('«змейка топ» в чате: три уровня по пять, кнопки во все три', function () {
    $pdo = cm_test_pdo();
    $log = [];
    tgg_table($pdo);
    tgg_run($pdo, cm_gmsg(7, 'змейка топ'), $log);
    assert_eq(cm_t('snake_top_empty'), cm_last_text($log));
    for ($i = 1; $i <= 6; $i++) {
        [, $s] = tgg_call($pdo, ['act' => 'start', 'game' => 'snake'], 600 + $i, TGG_NOW, ['first_name' => 'Змей' . $i, 'last_name' => '']);
        tgg_call($pdo, ['act' => 'end', 'game' => 'snake', 'run' => $s['run'], 'score' => 10 * $i, 'steps' => 100 * $i], 600 + $i, TGG_NOW + 120, ['first_name' => 'Змей' . $i, 'last_name' => '']);
    }
    [, $s] = tgg_call($pdo, ['act' => 'start', 'game' => 'snake_hard'], 700, TGG_NOW, ['first_name' => 'Профи', 'last_name' => '']);
    tgg_call($pdo, ['act' => 'end', 'game' => 'snake_hard', 'run' => $s['run'], 'score' => 7, 'steps' => 90], 700, TGG_NOW + 60, ['first_name' => 'Профи', 'last_name' => '']);
    tgg_run($pdo, cm_gmsg(7, 'Топ змейки'), $log);
    $p = cm_calls($log, 'sendMessage');
    $p = end($p)[1];
    assert_eq(cm_t('snake_top_head') . "\n\n" . cm_t('snake_top_easy') . "\n1. Змей6 — 60\n2. Змей5 — 50\n3. Змей4 — 40\n4. Змей3 — 30\n5. Змей2 — 20\n\n"
        . cm_t('snake_top_hard') . "\n1. Профи — 7", $p['text'], 'пустой средний уровень не показываем');
    assert_eq(['https://t.me/' . CM_BOT . '?startapp=snake', 'https://t.me/' . CM_BOT . '?startapp=snake_medium', 'https://t.me/' . CM_BOT . '?startapp=snake_hard'],
        array_map(function ($row) { return $row[0]['url']; }, $p['reply_markup']['inline_keyboard']));
    $n = count(cm_calls($log, 'sendMessage'));
    tgg_run($pdo, cm_gmsg(7, 'змейка'), $log);
    $p = cm_calls($log, 'sendMessage');
    assert_eq(TG_PAGES['snake'][1], end($p)[1]['text'], '«змейка» по-прежнему кнопка игры');
});

test('меню игр: «tops» — топы всех игр одним запросом, без игры в теле', function () {
    $pdo = tgg_pdo();
    tgg_play($pdo, 7, tgg_r(1500, 12, 40), 120);
    [, $s] = tgg_call($pdo, ['act' => 'start', 'game' => 'snake_medium'], 8);
    tgg_call($pdo, ['act' => 'end', 'game' => 'snake_medium', 'run' => $s['run'], 'score' => 9, 'steps' => 90], 8, TGG_NOW + 60);
    $allowed = [];
    $allow = function (string $bucket) use (&$allowed) { $allowed[] = $bucket; return true; };
    [$c, $out] = tg_game_api($pdo, ['act' => 'tops'], tgg_auth(8), TGG_SECRET, TGG_NOW + 100, $allow);
    assert_eq(200, $c);
    assert_eq(['tg_game_top'], $allowed, 'один запрос — одна отметка в лимите топов');
    assert_eq(array_keys(TG_GAME_SCORED), array_keys($out['games']));
    assert_eq([['n' => 1, 'name' => 'Игрок 7', 'score' => 1500, 'lines' => 12, 'me' => false]], $out['games']['blocks']['top']);
    assert_eq(null, $out['games']['blocks']['me'], '8-й в Блоксы не играл');
    assert_eq(['place' => 1, 'best' => 9, 'lines' => 0], $out['games']['snake_medium']['me']);
    assert_eq([[], 0], [$out['games']['snake_hard']['top'], $out['games']['snake_hard']['players']]);
    $no = function () { return false; };
    assert_eq(429, tg_game_api($pdo, ['act' => 'tops'], tgg_auth(8), TGG_SECRET, TGG_NOW, $no)[0], 'лимит');
    $yes = function () { return true; };
    assert_eq(404, tg_game_api(test_db(), ['act' => 'tops'], tgg_auth(8), TGG_SECRET, TGG_NOW, $yes)[0], 'таблицы нет');
    assert_eq(404, tg_game_api($pdo, ['act' => 'top'], tgg_auth(8), TGG_SECRET, TGG_NOW, $yes)[0], 'топ одной игры — по-прежнему с игрой');
});

run_tests();
