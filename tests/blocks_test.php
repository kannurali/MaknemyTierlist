<?php
define('TESTING', 1);
require __DIR__ . '/lib.php';
require __DIR__ . '/../public_html/api/_bootstrap.php';
require __DIR__ . '/../public_html/api/chat.php';
require __DIR__ . '/../public_html/api/block.php';

// Чёрный список — api/lib/blocks.php, api/block.php и проверки в чате.
//
// Главное здесь — что блок держит ОБЕ стороны: ни заблокированный, ни
// заблокировавший не пишут друг другу ни текстом, ни фото, и новый диалог
// между ними не заводится. И что блок не трогает ничего, кроме переписки.

const BL_NOW = 1790000000;
const AL = '5';
const BO = '9';
const EV = '7';

function bl_db(bool $blocks = true): PDO {
    $pdo = test_db();
    $pdo->exec('CREATE TABLE chat_threads (id INTEGER PRIMARY KEY AUTOINCREMENT, a_id INTEGER NOT NULL,
        b_id INTEGER NOT NULL, last_at INTEGER NOT NULL DEFAULT 0, UNIQUE (a_id, b_id))');
    $pdo->exec('CREATE TABLE chat_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, thread_id INTEGER NOT NULL,
        sender_id INTEGER NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL)');
    $pdo->exec('CREATE TABLE chat_reviews (id INTEGER PRIMARY KEY AUTOINCREMENT, thread_id INTEGER NOT NULL,
        author_id INTEGER NOT NULL, target_id INTEGER NOT NULL, stars INTEGER NOT NULL, body TEXT,
        created_at INTEGER NOT NULL, UNIQUE (thread_id, author_id))');
    $pdo->exec('CREATE TABLE chat_photos (id INTEGER PRIMARY KEY AUTOINCREMENT, thread_id INTEGER NOT NULL,
        sender_id INTEGER NOT NULL, file TEXT NOT NULL, w INTEGER NOT NULL, h INTEGER NOT NULL,
        bytes INTEGER NOT NULL, created_at INTEGER NOT NULL, reported_at INTEGER NOT NULL DEFAULT 0,
        reviewed_at INTEGER NOT NULL DEFAULT 0, reviewed_by INTEGER NOT NULL DEFAULT 0,
        removed_at INTEGER NOT NULL DEFAULT 0)');
    if ($blocks) {
        // Зеркалит docs/migrations/2026-12-04-user-blocks.sql.
        $pdo->exec('CREATE TABLE user_blocks (user_id INTEGER NOT NULL, blocked_id INTEGER NOT NULL,
            created_at INTEGER NOT NULL, PRIMARY KEY (user_id, blocked_id))');
    }
    $ins = $pdo->prepare('INSERT INTO users (roblox_id, username, display_name, avatar_url, created_at, last_login_at)
                          VALUES (?, ?, ?, \'\', 0, 0)');
    foreach ([[AL, 'alice', 'Alice'], [BO, 'bob', 'Bob'], [EV, 'eve', 'Eve']] as $u) { $ins->execute($u); }
    return $pdo;
}

// Ветка Alice–Bob, где Bob уже ответил: фото без ответа собеседника не шлётся.
function bl_thread(PDO $pdo): int {
    $pdo->exec('INSERT INTO chat_threads (a_id, b_id, last_at) VALUES (5, 9, 1)');
    $t = (int)$pdo->lastInsertId();
    $pdo->exec("INSERT INTO chat_messages (thread_id, sender_id, body, created_at) VALUES ($t, 9, 'привет', 1)");
    return $t;
}

function bl_count(PDO $pdo): int {
    return (int)$pdo->query('SELECT COUNT(*) FROM user_blocks')->fetchColumn();
}

test('заблокировать и снять; повтор безвреден', function () {
    $pdo = bl_db();
    [$st, $p] = block_set($pdo, AL, BO, true, BL_NOW);
    assert_eq(200, $st, 'блок');
    assert_eq(['ok' => true, 'user' => BO, 'blocked' => true], $p, 'ответ');
    [$st] = block_set($pdo, AL, BO, true, BL_NOW + 1);
    assert_eq(200, $st, 'второй блок — не ошибка');
    assert_eq(1, bl_count($pdo), 'строка одна');

    [$st, $p] = block_set($pdo, AL, BO, false, BL_NOW + 2);
    assert_eq(200, $st, 'снятие');
    assert_eq(false, $p['blocked'], 'снят');
    assert_eq(0, bl_count($pdo), 'строки нет');
    [$st] = block_set($pdo, AL, BO, false, BL_NOW + 3);
    assert_eq(200, $st, 'снять несуществующий — не ошибка');
});

test('нельзя: без входа, себя, мусор, несуществующего', function () {
    $pdo = bl_db();
    assert_eq(401, block_set($pdo, '', BO, true, BL_NOW)[0], 'без входа');
    assert_eq(400, block_set($pdo, AL, AL, true, BL_NOW)[0], 'себя');
    assert_eq(400, block_set($pdo, AL, '005', true, BL_NOW)[0], 'себя с нулями');
    assert_eq(400, block_set($pdo, AL, '9 OR 1=1', true, BL_NOW)[0], 'мусор');
    assert_eq(400, block_set($pdo, AL, '', true, BL_NOW)[0], 'пусто');
    assert_eq(404, block_set($pdo, AL, '123456', true, BL_NOW)[0], 'не заходил на сайт');
    assert_eq(0, bl_count($pdo), 'ничего не записано');
});

test('без таблицы — 503 на кнопку, чат работает как раньше', function () {
    $pdo = bl_db(false);
    $t = bl_thread($pdo);
    assert_eq(false, blocks_ready($pdo), 'таблицы нет');
    assert_eq(503, block_set($pdo, AL, BO, true, BL_NOW)[0], 'кнопка');
    assert_eq('', block_between($pdo, AL, BO), 'блоков нет');
    assert_eq([], block_list($pdo, AL, BL_NOW), 'список пуст');
    assert_eq(200, chat_send($pdo, AL, $t, 'ок', BL_NOW)[0], 'пишется');
    assert_eq('', chat_threads($pdo, AL, BL_NOW)[0]['blocked'], 'в списке без пометки');
});

test('блок держит обе стороны: ни текст, ни фото', function () {
    $pdo = bl_db();
    $t = bl_thread($pdo);
    block_set($pdo, AL, BO, true, BL_NOW);

    assert_eq('me', block_between($pdo, AL, BO), 'Alice заблокировала');
    assert_eq('peer', block_between($pdo, BO, AL), 'Bob заблокирован');

    $before = (int)$pdo->query('SELECT COUNT(*) FROM chat_messages')->fetchColumn();
    foreach ([AL, BO] as $who) {
        [$st, $p] = chat_send($pdo, $who, $t, 'эй', BL_NOW);
        assert_eq(403, $st, "текст от $who");
        assert_eq('blocked', $p['error'], "причина для $who");
        [$st, $p] = chat_photo_gate($pdo, $who, $t, BL_NOW);
        assert_eq(403, $st, "фото от $who");
        assert_eq('blocked', $p['error'], "причина фото для $who");
    }
    assert_eq($before, (int)$pdo->query('SELECT COUNT(*) FROM chat_messages')->fetchColumn(), 'ничего не легло');

    block_set($pdo, AL, BO, false, BL_NOW);
    assert_eq(200, chat_send($pdo, BO, $t, 'снова можно', BL_NOW)[0], 'после снятия пишется');
});

test('блок не задевает третьих', function () {
    $pdo = bl_db();
    block_set($pdo, AL, BO, true, BL_NOW);
    [$st, $p] = chat_open($pdo, EV, AL, BL_NOW);
    assert_eq(200, $st, 'Eve открывает диалог с Alice');
    assert_eq(200, chat_send($pdo, EV, $p['thread'], 'привет', BL_NOW)[0], 'и пишет');
    assert_eq('', block_between($pdo, EV, BO), 'Eve и Bob ни при чём');
});

test('новый диалог с заблокированным не заводится, старый открывается', function () {
    $pdo = bl_db();
    block_set($pdo, AL, BO, true, BL_NOW);
    foreach ([[AL, BO], [BO, AL]] as [$me, $to]) {
        [$st, $p] = chat_open($pdo, $me, $to, BL_NOW);
        assert_eq(403, $st, "$me → $to");
        assert_eq('blocked', $p['error'], 'причина');
    }
    assert_eq(0, (int)$pdo->query('SELECT COUNT(*) FROM chat_threads')->fetchColumn(), 'веток нет');

    block_set($pdo, AL, BO, false, BL_NOW);
    $t = bl_thread($pdo);
    block_set($pdo, BO, AL, true, BL_NOW);
    [$st, $p] = chat_open($pdo, AL, BO, BL_NOW);
    assert_eq(200, $st, 'в старую ветку вернуться можно');
    assert_eq($t, $p['thread'], 'та же ветка');
});

test('список диалогов помечает блок с каждой стороны', function () {
    $pdo = bl_db();
    $t = bl_thread($pdo);
    block_set($pdo, AL, BO, true, BL_NOW);

    [, $a] = handle_chat($pdo, ['user_id' => AL], (string)$t, BL_NOW);
    [, $b] = handle_chat($pdo, ['user_id' => BO], (string)$t, BL_NOW);
    assert_eq('me', $a['threads'][0]['blocked'], 'у Alice — «вы заблокировали»');
    assert_eq('peer', $b['threads'][0]['blocked'], 'у Bob — «вас заблокировали»');
    assert_eq(1, count($b['messages']), 'переписка осталась читаемой');

    block_set($pdo, BO, AL, true, BL_NOW);
    [, $b] = handle_chat($pdo, ['user_id' => BO], (string)$t, BL_NOW);
    assert_eq('me', $b['threads'][0]['blocked'], 'взаимный блок: своё главнее, его можно снять');
});

test('отзыв блок не трогает', function () {
    $pdo = bl_db();
    $t = bl_thread($pdo);
    block_set($pdo, AL, BO, true, BL_NOW);
    assert_eq(200, chat_review($pdo, AL, $t, 1, 'скам', BL_NOW)[0], 'отзыв заблокированному');
    assert_eq(200, chat_review($pdo, BO, $t, 5, '', BL_NOW)[0], 'отзыв от заблокированного');
});

test('мой список: свежие сверху, только мои блоки', function () {
    $pdo = bl_db();
    block_set($pdo, AL, BO, true, BL_NOW);
    block_set($pdo, AL, EV, true, BL_NOW + 10);
    block_set($pdo, BO, AL, true, BL_NOW + 20);

    $list = block_list($pdo, AL, BL_NOW);
    assert_eq([EV, BO], array_column($list, 'id'), 'порядок');
    assert_eq('Eve', $list[0]['nick'], 'ник');
    assert_eq('@eve', $list[0]['handle'], 'логин');
    assert_eq(BL_NOW + 10, $list[0]['at'], 'когда');
    assert_eq([AL], array_column(block_list($pdo, BO, BL_NOW), 'id'), 'у Bob — только его');
});

test('потолок списка', function () {
    $pdo = bl_db();
    $ins = $pdo->prepare('INSERT INTO user_blocks (user_id, blocked_id, created_at) VALUES (?, ?, 0)');
    for ($i = 1; $i <= BLOCKS_MAX; $i++) { $ins->execute([AL, 100000 + $i]); }
    [$st, $p] = block_set($pdo, AL, BO, true, BL_NOW);
    assert_eq(400, $st, 'сверх потолка');
    assert_eq('too_many', $p['error'], 'причина');
    assert_eq(200, block_set($pdo, AL, '100001', false, BL_NOW)[0], 'снять при полном списке можно');
});

test('API: список только вошедшему, block:false снимает', function () {
    $pdo = bl_db();
    assert_eq(401, handle_block($pdo, '', 'GET', [], BL_NOW)[0], 'без входа');
    assert_eq(401, handle_block($pdo, '', 'POST', ['user' => BO], BL_NOW)[0], 'без входа POST');

    [$st, $p] = handle_block($pdo, AL, 'POST', ['user' => BO, 'block' => true], BL_NOW);
    assert_eq([200, true], [$st, $p['blocked']], 'блок');
    [$st, $p] = handle_block($pdo, AL, 'POST', ['user' => (int)EV], BL_NOW);
    assert_eq([200, true], [$st, $p['blocked']], 'без поля block — блок, id числом');
    [$st, $p] = handle_block($pdo, AL, 'GET', [], BL_NOW);
    assert_eq(true, $p['ready'], 'ready');
    assert_eq(2, count($p['items']), 'двое');
    [$st, $p] = handle_block($pdo, AL, 'POST', ['user' => BO, 'block' => false], BL_NOW);
    assert_eq([200, false], [$st, $p['blocked']], 'снятие');
    assert_eq(400, handle_block($pdo, AL, 'POST', ['user' => ['9']], BL_NOW)[0], 'массив вместо id');
});

test('страница чата: кнопка в шапке и плашка на месте поля ввода', function () {
    $pub  = __DIR__ . '/../public_html';
    $page = file_get_contents("$pub/chat.php");
    $js   = file_get_contents("$pub/js/chat-page.js");
    assert_true(strpos($page, 'id="ctBlock" hidden data-blocked="false"') !== false, 'кнопка в шапке');
    assert_true(strpos($page, '<div class="ct-blocked" id="ctBlocked" hidden>') !== false, 'плашка');
    assert_true(strpos($page, 'id="ctBlocked"') < strpos($page, 'id="ctCompose"'), 'плашка перед полем ввода');
    assert_true(strpos($js, "post('/api/block.php'") !== false, 'кнопка зовёт api/block.php');
    assert_true(strpos($js, 'compose.hidden = !open || !!blocked;') !== false, 'поле ввода прячется при блоке');
    assert_true(strpos($js, "blocked: ['chat.openBlocked'") !== false, 'отказ открыть диалог объяснён');
    assert_true(strpos($js, "blocked: ['chat.blockedSend'") !== false, 'отказ в фото объяснён');
});

test('миграция и schema.sql заводят одну и ту же таблицу', function () {
    $mig = file_get_contents(__DIR__ . '/../docs/migrations/2026-12-04-user-blocks.sql');
    $schema = file_get_contents(__DIR__ . '/../schema.sql');
    foreach ([$mig, $schema] as $sql) {
        $sql = str_replace("\r\n", "\n", $sql);
        assert_true(strpos($sql, "CREATE TABLE IF NOT EXISTS user_blocks (\n"
            . "  user_id    BIGINT UNSIGNED NOT NULL,\n"
            . "  blocked_id BIGINT UNSIGNED NOT NULL,\n"
            . "  created_at BIGINT UNSIGNED NOT NULL,\n"
            . "  PRIMARY KEY (user_id, blocked_id),\n"
            . "  KEY idx_blocked (blocked_id)\n") !== false, 'одинаковая таблица');
    }
});

run_tests();
