<?php
// Разбор апдейта и запуск команд. Вызывается из api/tg_webhook.php уже после
// ответа Telegram: 200 ушёл сразу, вызовы Telegram идут следом.

// В личке бот понимает только команды базы спамеров (для сотрудников сайта)
// и выход из клана, остальное в личке — уведомления, как раньше
// (tg_handle_update).
const CM_PRIVATE_HANDLERS = ['spam_add', 'spam_del', 'spam_check', 'clan_leave'];

function cm_wants_update(array $update, string $botName): bool {
    foreach (['message', 'edited_message'] as $k) {
        $m = $update[$k] ?? null;
        if (!is_array($m)) { continue; }
        $type = (string)($m['chat']['type'] ?? '');
        if ($type === 'group' || $type === 'supergroup') { return true; }
        if ($k === 'message' && $type === 'private') {
            $cmd = cm_parse((string)($m['text'] ?? ''), $botName);
            return $cmd !== null && in_array($cmd['handler'], CM_PRIVATE_HANDLERS, true);
        }
        return false;
    }
    $q = $update['callback_query'] ?? null;
    return is_array($q) && strncmp((string)($q['data'] ?? ''), 'cm:', 3) === 0;
}

function cm_handle_update(PDO $pdo, array $cfg, callable $send, array $update, int $now): void {
    if (!cm_enabled($cfg) || !cm_ready($pdo)) { return; }
    if (is_array($update['callback_query'] ?? null)) {
        cm_on_callback($pdo, $cfg, $send, $update['callback_query'], $now);
        return;
    }
    $edited = !is_array($update['message'] ?? null);
    $msg = $edited ? ($update['edited_message'] ?? null) : $update['message'];
    if (!is_array($msg) || !is_array($msg['chat'] ?? null)) { return; }
    if (($msg['chat']['type'] ?? '') === 'private') {
        if (!$edited) { cm_on_private($pdo, $cfg, $send, $msg, $now); }
        return;
    }
    cm_on_message($pdo, $cfg, $send, $msg, $edited, $now);
}

// Служебные сообщения Telegram, которые удаляет фильтр «служебные» (по
// умолчанию вкл.): вход, выход и удаление из чата («maknemy.com удалил(а)
// @ник»), закреп, новое название и фото, видеочат, таймер автоудаления,
// бусты, фон чата. «Группа создана» Telegram удалить не даёт, а сообщения
// тем форума — опора самих тем, их нет в списке.
const CM_SERVICE_KEYS = ['new_chat_members', 'left_chat_member', 'pinned_message', 'new_chat_title',
    'new_chat_photo', 'delete_chat_photo', 'video_chat_scheduled', 'video_chat_started', 'video_chat_ended',
    'video_chat_participants_invited', 'message_auto_delete_timer_changed', 'boost_added', 'chat_background_set'];

function cm_is_service(array $msg): bool {
    foreach (CM_SERVICE_KEYS as $k) {
        if (array_key_exists($k, $msg)) { return true; }
    }
    return false;
}

// Удалить служебное сообщение контекста. Нет прав — молча: это уборка, а о
// правах бот и так напомнит на первом нарушении.
function cm_service_drop(array $ctx): void {
    if (empty($ctx['chat']['settings']['filters']['service'])) { return; }
    $mid = (int)($ctx['msg']['message_id'] ?? 0);
    if ($mid > 0) { ($ctx['send'])('deleteMessage', ['chat_id' => (int)$ctx['chat']['chat_id'], 'message_id' => $mid]); }
}

/**
 * Сообщение группы:
 *  -. чат не Макнеми (cm_ours, db.php) — молчим целиком;
 *  -. служебное (вход, выход, закреп…) — вход и выход учесть, само убрать;
 *  0. от имени этой группы или автопересылка своего канала — не трогаем;
 *     от имени чужого канала — только удаляем (канал не замутить);
 *  1. запомнить автора; его ник ждёт бана (punish.php, cm_ban_nick_hit) — бан;
 *  2. спамер из базы — бан;
 *  3. +1 сообщение в статистику (этап 2, stats.php); ответ больному —
 *     бросок, не заразится ли автор («Лаборатория», lab.php);
 *  4. ответ «+» / «спасибо» — голос репутации (этап 2, rep.php);
 *  5. команда — выполнить;
 *  6. фильтры по старшинству;
 *  7. «#имя» — заметка.
 * Правку проверяют только фильтры: команду и голос из правки не выполняем,
 * в статистику правка не идёт.
 */
function cm_on_message(PDO $pdo, array $cfg, callable $send, array $msg, bool $edited, int $now): void {
    $chatId = (int)($msg['chat']['id'] ?? 0);
    if (isset($msg['migrate_to_chat_id'])) {
        cm_migrate($pdo, $chatId, (int)$msg['migrate_to_chat_id']);
        return;
    }
    if (isset($msg['migrate_from_chat_id'])) {
        cm_migrate($pdo, (int)$msg['migrate_from_chat_id'], $chatId);
        return;
    }
    $chat = cm_chat_ensure($pdo, $msg['chat'], $now);
    $ctx = cm_ctx($pdo, $cfg, $send, $chat, $msg, $now);
    $ctx['edited'] = $edited;
    cm_admins_refresh($ctx);
    if (!cm_ours($ctx)) { return; }
    $chat = $ctx['chat'];
    if (!empty($msg['new_chat_members'])) {
        cm_on_join($ctx, (array)$msg['new_chat_members']);
        cm_service_drop($ctx);
        return;
    }
    if (is_array($msg['left_chat_member'] ?? null)) {
        cm_on_left($ctx, $msg['left_chat_member']);
        cm_service_drop($ctx);
        return;
    }
    if (cm_is_service($msg)) {
        if (!$edited) { cm_service_drop($ctx); }
        return;
    }
    $sender = $msg['sender_chat'] ?? null;
    if (is_array($sender)) {
        if ((int)($sender['id'] ?? 0) === $chatId || !empty($msg['is_automatic_forward'])) { return; }
        if (cm_filter_hit($ctx, $msg) !== '') {
            $send('deleteMessage', ['chat_id' => $chatId, 'message_id' => (int)($msg['message_id'] ?? 0)]);
        }
        return;
    }
    $from = $msg['from'] ?? null;
    if (!is_array($from) || !empty($from['is_bot'])) { return; }
    $uid = (int)($from['id'] ?? 0);
    $ctx['rank'] = cm_rank($ctx, $uid);
    if (!$edited) {
        cm_user_touch($pdo, $from, $now);
        cm_member_touch($pdo, $chatId, $uid, $now);
        cm_msg_log($pdo, $chatId, (int)($msg['message_id'] ?? 0), $uid, cm_text_of($msg), $now);
        if (cm_ban_nick_hit($ctx, $from)) {
            $send('deleteMessage', ['chat_id' => $chatId, 'message_id' => (int)($msg['message_id'] ?? 0)]);
            return;
        }
    }
    if (!empty($chat['settings']['filters']['spam']) && !cm_exempt($ctx, $uid) && cm_spam_has($pdo, $uid)) {
        cm_apply_actions($ctx, $uid, (int)($msg['message_id'] ?? 0), cm_trigger_actions($chat, 'spam'), cm_t('reason_spam'), 0);
        return;
    }
    if (!$edited) {
        cm_stats_hit($pdo, $chatId, $uid, $now);
        cm_lab_spread($ctx);
    }
    if (!$edited && isset($msg['text'])) {
        if (cm_rep_try($ctx)) { return; }
        $cmd = cm_parse((string)$msg['text'], $ctx['bot']);
        if ($cmd !== null && cm_run_command($ctx, $cmd)) { return; }
    }
    if (!cm_exempt($ctx, $uid)) {
        $hit = cm_filter_hit($ctx, $msg);
        if ($hit !== '') {
            cm_filter_act($ctx, $hit);
            return;
        }
    }
    if (!$edited) { cm_note_try($ctx); }
}

/**
 * Выполнить команду с проверкой доступа. false — сообщение идёт дальше в
 * фильтры: это не команда (без префикса и не подходит под правила) или на
 * неё не хватило ранга (иначе «!бан @ник ссылка» проносил бы ссылку мимо
 * фильтра).
 *  - команда уровня 0 без префикса — только если строка ровно команда;
 *  - команда с целью без префикса — только если цель нашлась; у «бан» —
 *    и незнакомый @ник: такой бан ждёт ника (cm_ban_later, punish.php);
 *  - без ранга: с префиксом, с найденной целью или ровно командой —
 *    ответ «нужен ранг», иначе молча, как обычная речь. Так «бан» ответом
 *    без точки не пропадает в тишине;
 *  - выключенная «дк … 6» — ответ только с префиксом: раздел выключили
 *    нарочно, и «монетка» без точки не должна каждый раз это повторять.
 *    Раздел 18+ выключен по умолчанию — на нём ответ и ответом на сообщение
 *    без точки (цель уже нашлась), иначе выглядит, что бот сломан;
 *  - команда из CM_BARE_ARGS без префикса — только если остаток строки без
 *    цели подходит под её шаблон (cm_bare_ok, parse.php);
 *  - команда из CM_PREFIX_ONLY без префикса — не команда («!кто»).
 */
function cm_run_command(array $ctx, array $cmd): bool {
    if (!$cmd['prefixed'] && in_array($cmd['handler'], CM_PREFIX_ONLY, true)) { return false; }
    if (!$cmd['prefixed'] && !cm_bare_ok($ctx, $cmd)) { return false; }
    if (!$cmd['prefixed'] && $cmd['exact'] && ($cmd['args'] !== '' || trim($cmd['body']) !== '')) { return false; }
    if (!$cmd['prefixed'] && $cmd['target']) {
        $a = $cmd['args'];
        $why = null;
        $t = cm_target($ctx['pdo'], $ctx['msg'], $a, $why);
        if ($t === null && !($why === 'unknown' && $cmd['handler'] === 'ban')) { return false; }
    }
    $fn = 'cm_cmd_' . $cmd['handler'];
    if (!function_exists($fn)) { return false; }
    $need = cm_need_level($ctx['chat'], $cmd['section'], (int)$cmd['level']);
    $loud = $cmd['prefixed'] || $cmd['target'] || $cmd['exact'];
    if ($need >= 6) {
        if ($cmd['section'] === CM_ADULT) {
            if ($loud) { cm_reply($ctx, cm_t('adult_off')); }
        } elseif ($cmd['prefixed']) {
            cm_reply($ctx, cm_t('cmd_off'));
        }
        return false;
    }
    if ((int)$ctx['rank'] < $need) {
        if ($loud) { cm_reply($ctx, cm_t('no_rank', ['need' => $need])); }
        return false;
    }
    if (!empty($ctx['timer']) && $cmd['handler'] === 'timer_add') { return true; }
    $fn($ctx, $cmd);
    return true;
}

function cm_on_private(PDO $pdo, array $cfg, callable $send, array $msg, int $now): void {
    $cmd = cm_parse((string)($msg['text'] ?? ''), ltrim((string)($cfg['tg_bot_name'] ?? ''), '@'));
    if ($cmd === null || !in_array($cmd['handler'], CM_PRIVATE_HANDLERS, true)) { return; }
    $ctx = cm_ctx($pdo, $cfg, $send, cm_private_chat((int)$msg['chat']['id']), $msg, $now);
    $fn = 'cm_cmd_' . $cmd['handler'];
    $fn($ctx, $cmd);
}

// Кнопки «cm:»: r — репорт, k — массовый кик, o — передача создателя,
// p — приглашение, d — ход в дуэли (этап 3: offers.php, duel.php).
// answerCallbackQuery уходит всегда, иначе у человека крутятся часики. В
// чужом чате кнопки ничего не делают.
function cm_on_callback(PDO $pdo, array $cfg, callable $send, array $q, int $now): void {
    $answer = '';
    $qm = is_array($q['message'] ?? null) ? $q['message'] : null;
    if ($qm !== null && is_array($qm['chat'] ?? null) && (int)($qm['chat']['id'] ?? 0) < 0) {
        $chat = cm_chat_ensure($pdo, $qm['chat'], $now);
        $ctx = cm_ctx($pdo, $cfg, $send, $chat, $qm, $now);
        $from = is_array($q['from'] ?? null) ? $q['from'] : [];
        $ctx['actor'] = (int)($from['id'] ?? 0);
        cm_user_touch($pdo, $from, $now);
        cm_admins_refresh($ctx);
        $ctx['rank'] = cm_rank($ctx, $ctx['actor']);
        $p = explode(':', (string)($q['data'] ?? ''));
        $kind = cm_ours($ctx) ? ($p[1] ?? '') : '';
        if ($kind === 'r' && count($p) === 4) {
            $answer = cm_report_callback($ctx, $q, (int)$p[2], (string)$p[3]);
        } elseif ($kind === 'k' && count($p) === 5) {
            $answer = cm_mass_callback($ctx, $q, (string)$p[2], (int)$p[3], (int)$p[4]);
        } elseif ($kind === 'o' && count($p) === 4) {
            $answer = cm_owner_callback($ctx, $q, (int)$p[2], (int)$p[3]);
        } elseif ($kind === 'p' && count($p) === 4) {
            $answer = cm_offer_callback($ctx, $q, (int)$p[2], (string)$p[3]);
        } elseif ($kind === 'd' && count($p) === 4) {
            $answer = cm_duel_callback($ctx, $q, (int)$p[2], (string)$p[3]);
        }
    }
    $send('answerCallbackQuery', ['callback_query_id' => (string)($q['id'] ?? ''), 'text' => mb_substr(cm_plain($answer), 0, 200)]);
}

// --------------------------------------------------------------------------
//  Общие команды
// --------------------------------------------------------------------------

// Помощь: заголовок, разделы под раскрывающейся цитатой (чат не заливает
// простынёй) и ссылка на полную инструкцию. Как писать команды — на /bot.
// Строка 18+ — только там, где создатель их включил: в остальных чатах (и на
// сайте) этих слов нет.
function cm_cmd_help(array $ctx, array $cmd): void {
    cm_reply($ctx, cm_help_text(cm_section_on($ctx['chat'], CM_ADULT)), false);
}

function cm_help_text(bool $adult = false): string {
    $rows = [];
    foreach (CM_HELP as [$icon, $title, $cmds]) { $rows[] = $icon . ' ' . cm_bold($title) . ' — ' . $cmds; }
    if ($adult) { $rows[] = '🔞 ' . cm_bold(CM_ADULT) . ' — ' . implode(' · ', array_keys(CM_RP18)); }
    return cm_bold(cm_t('help_title')) . "\n\n" . cm_mark('q', '', implode("\n", $rows)) . "\n\n" . cm_guide_line();
}

// «📖 Все команды с примерами: maknemy.com/bot» — адрес ссылкой.
function cm_guide_line(): string {
    return cm_t('help_more') . cm_link(CM_GUIDE_URL, CM_GUIDE_TEXT);
}

// «кто я» — свой профиль (profile.php). Пока нет таблиц этапа 2 — ранг и
// варны, как в этапе 1.
function cm_cmd_whoami(array $ctx, array $cmd): void {
    if (cm_ready2($ctx['pdo'])) {
        $from = is_array($ctx['msg']['from'] ?? null) ? $ctx['msg']['from'] : [];
        cm_reply($ctx, implode("\n", cm_profile_lines($ctx, (int)$ctx['actor'], cm_user_tag($ctx['pdo'], (int)$ctx['actor'], cm_display_name($from)))), false);
        return;
    }
    $r = (int)$ctx['rank'];
    cm_reply($ctx, cm_t('whoami', ['n' => $r, 'rank' => CM_RANK_NAMES[$r], 'warns' => cm_warns_active($ctx, (int)$ctx['actor']),
        'limit' => (int)$ctx['chat']['settings']['warns']['limit']]));
}

function cm_cmd_id(array $ctx, array $cmd): void {
    $text = cm_t('id_text', ['chat' => (int)$ctx['chat']['chat_id'], 'me' => (int)$ctx['actor']]);
    $r = cm_reply_of($ctx['msg']);
    if ($r !== null && is_array($r['from'] ?? null)) {
        $text .= "\n" . cm_t('id_target', ['name' => cm_user_tag($ctx['pdo'], (int)($r['from']['id'] ?? 0), cm_display_name($r['from'])), 'id' => (int)($r['from']['id'] ?? 0)]);
    }
    cm_reply($ctx, $text);
}

// «тирлист», «сток», «/stock» … — кнопка, которая открывает раздел сайта в
// мини-приложении (api/lib/tg_pages.php). Ответ не удаляется: кнопкой
// пользуются и потом.
// «топ блокс»: общий топ Блоксов из мини-приложения (api/lib/tg_game.php) —
// все игроки бота, а не только этот чат: мини-приложение не знает, из какого
// чата его открыли. Под списком — кнопка в игру.
function cm_cmd_blocks_top(array $ctx, array $cmd): void {
    $pdo = $ctx['pdo'];
    if (!tg_game_ready($pdo)) {
        cm_reply($ctx, cm_t('not_ready2'));
        return;
    }
    $t = tg_game_top($pdo, 'blocks', 0);
    $lines = cm_tg_game_lines($t['top']);
    $text = $lines ? cm_t('blocks_top_head') . "\n" . implode("\n", $lines) . "\n" . cm_t('blocks_top_more', ['n' => $t['players']])
                   : cm_t('blocks_top_empty');
    $url = tg_page_link((string)$ctx['bot'], 'blocks');
    cm_reply($ctx, $text, false, ['buttons' => [[['text' => TG_PAGES['blocks'][2], 'url' => $url]]]]);
}

// «змейка топ»: общий топ змейки — по пять лучших на каждом уровне, у
// каждого уровня свой рекорд. Кнопки — во все три уровня.
function cm_cmd_snake_top(array $ctx, array $cmd): void {
    $pdo = $ctx['pdo'];
    if (!tg_game_ready($pdo)) {
        cm_reply($ctx, cm_t('not_ready2'));
        return;
    }
    $parts = [];
    $buttons = [];
    foreach (['snake' => 'snake_top_easy', 'snake_medium' => 'snake_top_medium', 'snake_hard' => 'snake_top_hard'] as $game => $head) {
        $lines = cm_tg_game_lines(tg_game_top($pdo, $game, 0, 5)['top']);
        if ($lines) { $parts[] = cm_t($head) . "\n" . implode("\n", $lines); }
        $buttons[] = [['text' => TG_PAGES[$game][2], 'url' => tg_page_link((string)$ctx['bot'], $game)]];
    }
    $text = $parts ? cm_t('snake_top_head') . "\n\n" . implode("\n\n", $parts) : cm_t('snake_top_empty');
    cm_reply($ctx, $text, false, ['buttons' => $buttons]);
}

// «топ стокфиш»: победы над Stockfish — по пять лучших на каждой полосе силы
// бота (CHESS_BOT_BANDS). Пустые полосы не показываем. Кнопка — в игру.
function cm_cmd_chessbot_top(array $ctx, array $cmd): void {
    $pdo = $ctx['pdo'];
    if (!tg_game_ready($pdo)) {
        cm_reply($ctx, cm_t('not_ready2'));
        return;
    }
    $parts = [];
    foreach (CHESS_BOT_BANDS as $game => [$lo, $hi, $name]) {
        $lines = [];
        foreach (tg_game_top($pdo, $game, 0, 5)['top'] as $r) {
            $lines[] = cm_t('chessbot_top_line', ['n' => $r['n'], 'name' => $r['name'], 'wins' => $r['score'], 'elo' => $r['lines']]);
        }
        if ($lines) { $parts[] = cm_t('chessbot_top_band', ['name' => $name, 'lo' => $lo, 'hi' => $hi]) . "\n" . implode("\n", $lines); }
    }
    $text = $parts ? cm_t('chessbot_top_head') . "\n\n" . implode("\n\n", $parts) : cm_t('chessbot_top_empty');
    cm_reply($ctx, $text, false, ['buttons' => [[['text' => TG_PAGES['chessbot'][2], 'url' => tg_page_link((string)$ctx['bot'], 'chessbot')]]]]);
}

// Строки топа игры: «1. Вася — 12 340». Имя — как есть, текстом.
function cm_tg_game_lines(array $top): array {
    $lines = [];
    foreach ($top as $r) {
        $lines[] = cm_t('game_top_line', ['n' => $r['n'], 'name' => $r['name'], 'score' => number_format($r['score'], 0, '', ' ')]);
    }
    return $lines;
}

function cm_cmd_site(array $ctx, array $cmd): void {
    $key = TG_PAGE_WORDS[$cmd['phrase']] ?? '';
    if ($key === '') { return; }
    $url = tg_page_link((string)$ctx['bot'], $key);
    cm_reply($ctx, TG_PAGES[$key][1], false, ['buttons' => [[['text' => TG_PAGES[$key][2], 'url' => $url]]]]);
}
