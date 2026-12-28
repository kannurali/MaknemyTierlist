<?php
define('TESTING', 1);
require __DIR__ . '/lib.php';
require __DIR__ . '/../public_html/api/_bootstrap.php';
require __DIR__ . '/../public_html/api/lib/cm/cm.php';
require __DIR__ . '/cm_helpers.php';

// Репорты: api/lib/cm/reports.php.

function rp_reply(): array {
    return ['reply_to_message' => ['message_id' => 70, 'from' => ['id' => 20, 'first_name' => 'Нарушитель', 'username' => 'narush']]];
}

test('репорт: только ответом, карточка с кнопками в той же группе, не чаще раза в 5 минут', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $ctx = cm_ctx_for($pdo, $log, 30, '', rp_reply());
    cm_do($ctx, 'репорт спам в лс');
    $card = cm_calls($log, 'sendMessage')[0][1];
    assert_eq(CM_CHAT, $card['chat_id']);
    assert_eq(true, strpos($card['text'], "На: Нарушитель\nПричина: спам в лс") !== false);
    assert_eq(true, strpos($card['text'], 'https://t.me/c/1234567890/70') !== false);
    assert_eq(['cm:r:1:d', 'cm:r:1:m', 'cm:r:1:b', 'cm:r:1:x', 'cm:r:1:c'],
        array_column(array_merge(...$card['reply_markup']['inline_keyboard']), 'callback_data'));
    assert_eq(cm_t('report_sent'), cm_last_text($log));
    cm_do($ctx, 'репорт ещё');
    assert_eq(cm_t('report_wait'), cm_last_text($log));
    $plain = cm_ctx_for($pdo, $log, 31);
    cm_do($plain, '!репорт');
    assert_eq(cm_t('report_need_reply'), cm_last_text($log));
    $n = count($log);
    cm_do($plain, 'репорт');
    assert_eq($n, count($log), 'без префикса и без ответа — молча');
});

test('на модератора не жалуются', function () {
    $pdo = cm_test_pdo();
    $log = [];
    cm_lvl($pdo, 20, 1);
    $ctx = cm_ctx_for($pdo, $log, 30, '', rp_reply());
    cm_do($ctx, 'репорт он плохой');
    assert_eq(cm_t('report_staff'), cm_last_text($log));
    assert_eq(0, (int)$pdo->query('SELECT COUNT(*) FROM cm_reports')->fetchColumn());
});

test('кнопки: участник не может, модератор мутит, повторно — закрыто', function () {
    $pdo = cm_test_pdo();
    $log = [];
    cm_do(cm_ctx_for($pdo, $log, 30, '', rp_reply()), 'репорт спам');
    $card = cm_calls($log, 'sendMessage')[0][1];
    $q = ['id' => 'q', 'from' => ['id' => 40], 'data' => 'cm:r:1:m',
          'message' => ['message_id' => 9000, 'chat' => ['id' => CM_CHAT], 'text' => $card['text']]];
    assert_eq(cm_t('no_rank', ['need' => 2]), cm_report_callback(cm_ctx_for($pdo, $log, 41), $q, 1, 'm'));
    cm_lvl($pdo, 40, 2);
    $mod = cm_ctx_for($pdo, $log, 40);
    assert_eq(cm_t('report_handled'), cm_report_callback($mod, $q, 1, 'm'));
    $r = cm_calls($log, 'restrictChatMember')[0][1];
    assert_eq([20, CM_NOW + 3600], [$r['user_id'], $r['until_date']]);
    $edit = cm_calls($log, 'editMessageText')[0][1];
    assert_eq(9000, $edit['message_id']);
    assert_eq(true, strpos($edit['text'], 'мут 1 ч') !== false);
    assert_eq([[['text' => cm_t('report_btn_remove'), 'callback_data' => 'cm:r:1:c']]], $edit['reply_markup']['inline_keyboard'],
        'на разобранной — только «Удалить репорт»');
    assert_eq('done', $pdo->query('SELECT status FROM cm_reports')->fetchColumn());
    assert_eq(cm_t('report_closed'), cm_report_callback($mod, $q, 1, 'b'));
});

test('жалобы в отдельный чат админов по одноразовому коду', function () {
    $pdo = cm_test_pdo();
    $log = [];
    cm_do(cm_ctx_for($pdo, $log, CM_OWNER), 'репорты в чат');
    $code = cm_chat_row($pdo, CM_CHAT)['settings']['report_code']['code'];
    assert_eq(1, preg_match('~^\d{6}$~', $code));
    $admChat = cm_chat_ensure($pdo, ['id' => -3000, 'type' => 'supergroup', 'title' => 'Админы'], CM_NOW);
    $msg = ['message_id' => 5, 'chat' => ['id' => -3000, 'type' => 'supergroup'], 'from' => ['id' => 99, 'first_name' => 'Чужой'], 'text' => ''];
    cm_do(cm_ctx($pdo, cm_cfg(), cm_rec($log), $admChat, $msg, CM_NOW), 'репорты сюда ' . $code);
    assert_eq(cm_t('report_bad_code'), cm_last_text($log), 'код работает только у получившего');
    $msg['from'] = ['id' => CM_OWNER, 'first_name' => 'Owner'];
    cm_do(cm_ctx($pdo, cm_cfg(), cm_rec($log), $admChat, $msg, CM_NOW), 'репорты сюда ' . $code);
    assert_eq(cm_t('report_bound', ['chat' => 'Тестовый чат']), cm_last_text($log));
    assert_eq(-3000, cm_chat_row($pdo, CM_CHAT)['report_chat_id']);
    assert_eq(null, cm_chat_row($pdo, CM_CHAT)['settings']['report_code'], 'код одноразовый');
    $log = [];
    cm_do(cm_ctx_for($pdo, $log, 30, '', rp_reply()), 'репорт спам');
    assert_eq(-3000, cm_calls($log, 'sendMessage')[0][1]['chat_id']);
    cm_do(cm_ctx_for($pdo, $log, CM_OWNER), 'репорты здесь');
    assert_eq(0, cm_chat_row($pdo, CM_CHAT)['report_chat_id']);
});

// id упомянутых (text_mention) в сообщении.
function rp_mentions(array $p): array {
    $out = [];
    foreach ((array)($p['entities'] ?? []) as $e) {
        if (($e['type'] ?? '') === 'text_mention') { $out[] = (int)$e['user']['id']; }
    }
    return $out;
}

function rp_deleted(array $log): array {
    return array_map(function ($c) { return [$c[1]['chat_id'], $c[1]['message_id']]; }, cm_calls($log, 'deleteMessage'));
}

// «репорт спам» через роутер, как на бою: сообщение попадает в журнал cm_msgs.
// Возвращает [id команды, id карточки, карточка].
function rp_file(PDO $pdo, array &$log, int $from = 30, int $now = CM_NOW): array {
    $msg = cm_gmsg($from, 'репорт спам', rp_reply());
    $n = count($log);
    cm_handle_update($pdo, cm_cfg(), cm_rec($log), ['message' => $msg], $now);
    for ($i = $n; $i < count($log); $i++) {
        if ($log[$i][0] === 'sendMessage') { return [$msg['message_id'], 5001 + $i, $log[$i][1]]; }
    }
    throw new RuntimeException('карточки нет');
}

test('карточка отмечает только список «модеры»: без админов Telegram, автора и нарушителя', function () {
    $pdo = cm_test_pdo();
    $log = [];
    cm_seed_chat($pdo, -2000, true);
    cm_person($pdo, 40, 'moder', 'Модер');
    cm_person($pdo, 41, 'senior', 'Старший');
    cm_person($pdo, 42, 'trade', 'Трейдер');
    cm_lvl($pdo, 40, 1);
    cm_lvl($pdo, 41, 3);
    cm_member_set($pdo, -2000, 42, ['lvl' => 2]);
    $card = rp_file($pdo, $log)[2];
    assert_eq(0, strpos($card['text'], '⚠️ Жалоба #1 в «Тестовый чат»'));
    assert_eq("\n🔔 Owner, Старший, Трейдер, Модер", substr($card['text'], strpos($card['text'], "\n🔔")));
    assert_eq([CM_OWNER, 41, 42, 40], rp_mentions($card), 'модер сети — тоже, хоть в этом чате и не писал');
    $links = array_column(array_filter($card['entities'], function ($e) { return $e['type'] === 'text_link'; }), 'url');
    assert_eq(true, in_array('https://t.me/narush', $links, true), 'нарушитель — тихой ссылкой, без уведомления');
    cm_do(cm_ctx_for($pdo, $log, 99), 'модеры');
    assert_eq(cm_t('ranks_head') . "\n5 · Owner\n3 · Старший\n2 · Трейдер\n1 · Модер", cm_last_text($log), 'тот же список');
    $card = rp_file($pdo, $log, 40, CM_NOW + 5)[2];
    assert_eq([CM_OWNER, 41, 42], rp_mentions($card), 'сам себя модератор не зовёт');
    $card = rp_file($pdo, $log, CM_ADMIN, CM_NOW + 9)[2];
    assert_eq([CM_OWNER, 41, 42, 40], rp_mentions($card));
});

test('«Удалить репорт»: ранг нужен; карточка и команда удалены, в списке пусто, повтор раньше паузы — нельзя', function () {
    $pdo = cm_test_pdo();
    $log = [];
    [$cmdId, $cardId, $card] = rp_file($pdo, $log);
    $q = ['id' => 'q', 'from' => ['id' => 41, 'first_name' => 'U41'], 'data' => 'cm:r:1:c',
          'message' => ['message_id' => $cardId, 'chat' => ['id' => CM_CHAT, 'type' => 'supergroup', 'title' => 'Тестовый чат'], 'text' => $card['text']]];
    cm_handle_update($pdo, cm_cfg(), cm_rec($log), ['callback_query' => $q], CM_NOW);
    assert_eq([], rp_deleted($log), 'участник удалить не может');
    assert_eq('open', $pdo->query('SELECT status FROM cm_reports')->fetchColumn());
    cm_lvl($pdo, 40, 2);
    $q['from'] = ['id' => 40, 'first_name' => 'U40'];
    cm_handle_update($pdo, cm_cfg(), cm_rec($log), ['callback_query' => $q], CM_NOW + 9);
    assert_eq([[CM_CHAT, $cmdId], [CM_CHAT, $cardId]], rp_deleted($log));
    $ans = cm_calls($log, 'answerCallbackQuery');
    assert_eq(cm_t('report_removed', ['id' => 1]), $ans[count($ans) - 1][1]['text']);
    assert_eq(['deleted', 40, CM_NOW + 9], array_map(function ($v) { return is_numeric($v) ? (int)$v : $v; },
        $pdo->query('SELECT status, handled_by, handled_at FROM cm_reports')->fetch(PDO::FETCH_NUM)));
    cm_do(cm_ctx_for($pdo, $log, CM_OWNER), 'репорты');
    assert_eq(cm_t('reports_empty'), cm_last_text($log));
    cm_do(cm_ctx_for($pdo, $log, 30, '', rp_reply()), 'репорт снова');
    assert_eq(cm_t('report_wait'), cm_last_text($log));
});

test('разобранный репорт удаляется, кто разобрал — не затирается; старая карточка заменяется строкой', function () {
    $pdo = cm_test_pdo();
    $log = [];
    [, $cardId, $card] = rp_file($pdo, $log);
    $q = ['id' => 'q', 'message' => ['message_id' => $cardId, 'chat' => ['id' => CM_CHAT], 'text' => $card['text']]];
    cm_lvl($pdo, 40, 2);
    cm_report_callback(cm_ctx_for($pdo, $log, CM_OWNER), $q, 1, 'x');
    $old = ['deleteMessage' => ['ok' => false, 'error_code' => 400, 'description' => "Bad Request: message can't be deleted"]];
    cm_report_callback(cm_ctx_for($pdo, $log, 40, '', [], $old), $q, 1, 'c');
    assert_eq(['rejected', CM_OWNER], [$pdo->query('SELECT status FROM cm_reports')->fetchColumn(),
        (int)$pdo->query('SELECT handled_by FROM cm_reports')->fetchColumn()]);
    $edits = cm_calls($log, 'editMessageText');
    $last = $edits[count($edits) - 1][1];
    assert_eq([$cardId, cm_t('report_removed', ['id' => 1]), false], [$last['message_id'], $last['text'], isset($last['reply_markup'])]);
});

test('-репорт: по номеру и ответом на карточку; чужой, удалённый и без номера', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $run = function (int $who, string $text, array $extra = []) use ($pdo, &$log): bool {
        return cm_run_command(cm_ctx_for($pdo, $log, $who, $text, $extra), cm_parse($text, CM_BOT));
    };
    cm_lvl($pdo, 40, 2);
    [$cmd1, $card1] = rp_file($pdo, $log, 30);
    [$cmd2, $card2, $c2] = rp_file($pdo, $log, 31);
    assert_eq(false, $run(50, '-репорт 1'), 'участнику нельзя');
    assert_eq(cm_t('report_removed', ['id' => 1]), $run(40, '-репорт 1') ? cm_last_text($log) : '');
    assert_eq([[CM_CHAT, $cmd1], [CM_CHAT, $card1]], rp_deleted($log), 'карточка найдена по номеру');
    $run(40, '-репорт 1');
    assert_eq(cm_t('report_unknown', ['id' => 1]), cm_last_text($log), 'уже удалён');
    $log = [];
    assert_eq(true, $run(40, 'удалить репорт', ['reply_to_message' => ['message_id' => $card2, 'text' => $c2['text'],
        'from' => ['id' => 777, 'is_bot' => true, 'username' => CM_BOT]]]));
    assert_eq([[CM_CHAT, $cmd2], [CM_CHAT, $card2]], rp_deleted($log));
    assert_eq(['deleted', 'deleted'], $pdo->query('SELECT status FROM cm_reports ORDER BY id')->fetchAll(PDO::FETCH_COLUMN));
    $run(40, '-репорт');
    assert_eq(cm_t('report_del_usage'), cm_last_text($log));
    assert_eq(false, $run(40, 'удалить репорт или оставить?'), 'обычная речь');
    cm_seed_chat($pdo, -100500, false);
    $pdo->exec("INSERT INTO cm_reports (chat_id, message_id, reporter_id, target_id, created_at) VALUES (-100500, 1, 5, 6, " . CM_NOW . ')');
    $run(40, '-репорт #3');
    assert_eq(cm_t('report_unknown', ['id' => 3]), cm_last_text($log), 'репорт чужого чата не трогаем');
    assert_eq('open', $pdo->query('SELECT status FROM cm_reports WHERE id = 3')->fetchColumn());
});

test('репорт в чате админов: пинг там же, «-репорт» убирает карточку оттуда, а команду — из группы', function () {
    $pdo = cm_test_pdo();
    $log = [];
    cm_seed_chat($pdo, -3000, true);
    $pdo->exec('UPDATE cm_chats SET report_chat_id = -3000 WHERE chat_id = ' . CM_CHAT);
    [$cmdId, $cardId, $card] = rp_file($pdo, $log);
    assert_eq([-3000, [CM_OWNER]], [$card['chat_id'], rp_mentions($card)]);
    cm_do(cm_ctx_for($pdo, $log, CM_OWNER), '-репорт 1');
    assert_eq([[CM_CHAT, $cmdId], [-3000, $cardId]], rp_deleted($log));
});

// Все сообщения бота с упоминаниями: [id сообщения => [кого отметило]].
function rp_pings(array $log): array {
    $out = [];
    foreach ($log as $i => $c) {
        if ($c[0] === 'sendMessage' && rp_mentions($c[1])) { $out[5001 + $i] = rp_mentions($c[1]); }
    }
    return $out;
}

// Модераторы 101…100+$n: вместе с создателем и админом Telegram их $n + 2.
function rp_team(PDO $pdo, int $n): array {
    for ($i = 101; $i <= 100 + $n; $i++) {
        cm_person($pdo, $i, 'mod' . $i, 'Мод' . $i);
        cm_lvl($pdo, $i, 1);
    }
    return array_merge([CM_OWNER, CM_ADMIN], $n > 0 ? range(101, 100 + $n) : []);
}

test('админов много: в сообщении не больше 5 упоминаний (остальным Telegram не шлёт уведомление), отмечены все', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $team = array_values(array_diff(rp_team($pdo, 10), [CM_ADMIN]));
    [$cmdId, $cardId, $card] = rp_file($pdo, $log);
    $pings = rp_pings($log);
    assert_eq([5, 5, 1], array_values(array_map('count', $pings)));
    assert_eq($team, array_merge(...array_values($pings)), 'каждый ровно один раз, в карточке — первые пять');
    assert_eq($cardId, array_keys($pings)[0]);
    foreach (array_slice(array_keys($pings), 1) as $mid) {
        $p = $log[$mid - 5001][1];
        assert_eq([CM_CHAT, $cardId, 0, false], [$p['chat_id'], $p['reply_parameters']['message_id'], strpos($p['text'], '🔔 '),
            isset($p['reply_markup'])], 'ответом на карточку, без кнопок');
    }
    cm_do(cm_ctx_for($pdo, $log, CM_OWNER), '-репорт 1');
    $gone = array_column(rp_deleted($log), 1);
    sort($gone);
    $want = array_merge([$cmdId], array_keys($pings));
    sort($want);
    assert_eq($want, $gone, 'вместе с репортом уходят и сообщения с отметками');
});

test('карточка не ушла — отдельных отметок нет; пятеро модераторов — всё в карточке', function () {
    $pdo = cm_test_pdo();
    $log = [];
    rp_team($pdo, 4);
    rp_file($pdo, $log);
    assert_eq([5], array_values(array_map('count', rp_pings($log))));
    $pdo = cm_test_pdo();
    rp_team($pdo, 10);
    $log = [];
    $fail = ['sendMessage' => ['ok' => false, 'error_code' => 403, 'description' => 'Forbidden: bot was kicked']];
    cm_do(cm_ctx_for($pdo, $log, 30, '', rp_reply(), $fail), 'репорт спам');
    assert_eq(1, count(rp_pings($log)));
});

test('список открытых жалоб', function () {
    $pdo = cm_test_pdo();
    $log = [];
    cm_do(cm_ctx_for($pdo, $log, 30, '', rp_reply()), 'репорт раз');
    cm_do(cm_ctx_for($pdo, $log, 31, '', rp_reply()), 'репорт два');
    cm_do(cm_ctx_for($pdo, $log, CM_OWNER), 'репорты');
    $t = cm_last_text($log);
    assert_eq(0, strpos($t, cm_t('reports_head')));
    assert_eq(true, strpos($t, '#1') !== false && strpos($t, '#2') !== false && strpos($t, 'два') !== false);
});

// --------------------------------------------------------------------------
//  «созвать админов»
// --------------------------------------------------------------------------

function ca_run(PDO $pdo, array &$log, int $actor, string $text, int $now = CM_NOW): bool {
    return cm_run_command(cm_ctx_for($pdo, $log, $actor, $text, [], [], $now), cm_parse($text, CM_BOT));
}

// id из упоминаний последнего ответа бота.
function ca_mentions(array $log): array {
    $send = cm_calls($log, 'sendMessage');
    $out = [];
    foreach ((array)($send[count($send) - 1][1]['entities'] ?? []) as $e) {
        if (($e['type'] ?? '') === 'text_mention') { $out[] = (int)$e['user']['id']; }
    }
    return $out;
}

test('созвать админов: создатель, админы Telegram и модераторы бота с упоминанием, без автора и ушедших', function () {
    $pdo = cm_test_pdo();
    $log = [];
    cm_person($pdo, 40, 'moder', 'Модер');
    cm_person($pdo, 41, 'gone', 'Ушёл');
    cm_lvl($pdo, 40, 1);
    cm_lvl($pdo, 41, 3);
    cm_member_set($pdo, CM_CHAT, 41, ['left_at' => CM_NOW]);
    assert_eq(true, ca_run($pdo, $log, 7, 'созвать админов тут спамят'));
    assert_eq("🚨 U7 зовёт админов!\nПричина: тут спамят\nOwner, Admin, Модер", cm_last_text($log));
    assert_eq([7, CM_OWNER, CM_ADMIN, 40], ca_mentions($log), 'автор — ник-ссылкой, как в других событиях');
    assert_eq(0, (int)$pdo->query('SELECT COUNT(*) FROM cm_queue')->fetchColumn(), 'не удаляется');
    assert_eq(true, ca_run($pdo, $log, 40, "позвать админов\nрейд в чате", CM_NOW + 10));
    assert_eq("🚨 U40 зовёт админов!\nПричина: рейд в чате\nOwner, Admin", cm_last_text($log), 'модератор — без паузы и без себя');
    assert_eq(true, ca_run($pdo, $log, 8, '!созвать модеров', CM_NOW + 20));
    assert_eq(cm_t('call_wait', ['min' => 10]), cm_last_text($log), 'участнику — раз в 10 минут');
    assert_eq(true, ca_run($pdo, $log, 8, 'позвать модеров', CM_NOW + 10 + CM_CALL_GAP));
    assert_eq("🚨 U8 зовёт админов!\nOwner, Admin, Модер", cm_last_text($log), 'без причины — без строки');
});

test('созвать админов: больше четырёх — остальные ответами на созыв, по 5 в сообщении', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $team = rp_team($pdo, 8);
    assert_eq(true, ca_run($pdo, $log, 7, 'созвать админов рейд'));
    $pings = rp_pings($log);
    assert_eq([5, 5, 1], array_values(array_map('count', $pings)), 'автор созыва тоже занимает место');
    assert_eq(array_merge([7], $team), array_merge(...array_values($pings)));
    foreach (array_slice(array_keys($pings), 1) as $mid) {
        assert_eq(array_keys($pings)[0], $log[$mid - 5001][1]['reply_parameters']['message_id']);
    }
});

test('созвать админов: звать некого; дк созыв 6 выключает; без префикса — с причиной тоже', function () {
    $pdo = cm_test_pdo();
    $log = [];
    $alone = function (array $p): array {
        return ['ok' => true, 'result' => [['status' => 'creator', 'user' => ['id' => 7, 'first_name' => 'U7']]]];
    };
    $ctx = cm_ctx_for($pdo, $log, 7, '', [], ['getChatAdministrators' => $alone]);
    cm_do($ctx, 'созвать админов');
    assert_eq(cm_t('call_empty'), cm_last_text($log), 'создатель один — звать некого');
    $pdo = cm_test_pdo();
    assert_eq(true, ca_run($pdo, $log, 7, 'созвать админов помогите'));
    cm_do(cm_ctx_for($pdo, $log, CM_OWNER), 'дк созыв 6');
    assert_eq(false, ca_run($pdo, $log, 8, '!созвать админов', CM_NOW + CM_CALL_GAP));
    assert_eq(cm_t('cmd_off'), cm_last_text($log));
});

run_tests();
