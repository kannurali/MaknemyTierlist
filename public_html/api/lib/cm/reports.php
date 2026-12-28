<?php
// Репорты: «репорт причина» ответом на сообщение нарушителя. Карточка с
// кнопками уходит в ту же группу или в привязанный чат админов и отмечает
// только тех, кто в списке «модеры» (cm_mods), — им приходит уведомление; кто
// не уместился в предел Telegram, отмечен следом, ответом на карточку. Админы
// Telegram без ранга бота, автор и нарушитель не отмечаются. Нажимать кнопки
// может ранг из раздела «репорты» (по умолчанию 2) — в группе жалобы, а не в
// чате, где висит карточка. Удалить репорт — кнопкой или «-репорт 12».
// Здесь же «созвать админов» (раздел «созыв»).

const CM_REPORT_GAP = 300;
// Начало карточки (report_card в texts.php): по нему «-репорт» ответом узнаёт номер.
const CM_REPORT_CARD_RE = '~^⚠\x{FE0F}?\s*Жалоба #(\d{1,9}) ~u';

function cm_msg_link(array $chat, int $msgId): string {
    if ((string)$chat['username'] !== '') { return 'https://t.me/' . $chat['username'] . '/' . $msgId; }
    $id = (string)$chat['chat_id'];
    return strpos($id, '-100') === 0 ? 'https://t.me/c/' . substr($id, 4) . '/' . $msgId : '';
}

function cm_report_buttons(int $id): array {
    $d = 'cm:r:' . $id . ':';
    return [
        [['text' => cm_t('report_btn_del'), 'callback_data' => $d . 'd']],
        [['text' => cm_t('report_btn_mute'), 'callback_data' => $d . 'm'], ['text' => cm_t('report_btn_ban'), 'callback_data' => $d . 'b']],
        [['text' => cm_t('report_btn_no'), 'callback_data' => $d . 'x']],
        cm_report_button_remove($id),
    ];
}

// Ряд «Удалить репорт»: остаётся и на разобранной карточке.
function cm_report_button_remove(int $id): array {
    return [['text' => cm_t('report_btn_remove'), 'callback_data' => 'cm:r:' . $id . ':c']];
}

// $call — кого отметить последней строкой карточки. Автор и нарушитель —
// тихими ссылками: уведомление о жалобе только модераторам.
function cm_report_card(array $r, PDO $pdo, array $src, array $call = []): string {
    return cm_t('report_card', ['id' => (int)$r['id'], 'chat' => $src['title'], 'from' => cm_user_who($pdo, (int)$r['reporter_id'], true),
        'to' => cm_user_who($pdo, (int)$r['target_id'], true), 'reason' => (string)$r['reason'] !== '' ? $r['reason'] : '—',
        'link' => cm_msg_link($src, (int)$r['message_id'])])
        . ($call ? "\n" . cm_t('ping_who', ['who' => cm_ping_names($pdo, $call)]) : '');
}

// Где висит карточка и какой командой её вызвали — строкой в cm_msgs: это
// нужно, только пока Telegram даёт удалять (48 часов), и чистится вместе с
// журналом. user_id — id сообщения «репорт …» с минусом: у людей id
// положительные, фильтры и чистка такую строку не видят.
function cm_report_place_save(PDO $pdo, int $id, int $cardChat, int $cardId, int $cmdId, int $now): void {
    if ($cardId > 0) { cm_msg_log($pdo, $cardChat, $cardId, -$cmdId, 'report-card:' . $id, $now); }
}

// Сообщения с отметками, что ушли вслед за карточкой: [чат, id].
function cm_report_pings(PDO $pdo, array $r): array {
    $st = $pdo->prepare('SELECT chat_id, message_id FROM cm_msgs WHERE at = :t AND text_hash = :h AND user_id <= 0 ORDER BY message_id');
    $st->execute([':t' => (int)$r['created_at'], ':h' => cm_text_hash('report-ping:' . (int)$r['id'])]);
    return array_map(function ($p) { return [(int)$p['chat_id'], (int)$p['message_id']]; }, $st->fetchAll(PDO::FETCH_ASSOC));
}

// [чат карточки, id карточки, id сообщения «репорт …»]; нули — уже не знаем.
function cm_report_place(PDO $pdo, array $r): array {
    $st = $pdo->prepare('SELECT chat_id, message_id, user_id FROM cm_msgs WHERE at = :t AND text_hash = :h AND user_id <= 0 LIMIT 1');
    $st->execute([':t' => (int)$r['created_at'], ':h' => cm_text_hash('report-card:' . (int)$r['id'])]);
    $p = $st->fetch(PDO::FETCH_ASSOC);
    return $p ? [(int)$p['chat_id'], (int)$p['message_id'], -(int)$p['user_id']] : [0, 0, 0];
}

// Кому уведомление о жалобе: список «модеры» без её автора.
function cm_report_ids(array $ctx): array {
    return array_values(array_diff(array_keys(cm_mods($ctx)), [(int)$ctx['actor']]));
}

function cm_cmd_report(array $ctx, array $cmd): void {
    $pdo = $ctx['pdo'];
    $chat = $ctx['chat'];
    $now = (int)$ctx['now'];
    $reply = cm_reply_of($ctx['msg']);
    $from = is_array($reply['from'] ?? null) ? $reply['from'] : null;
    if ($from === null || !empty($from['is_bot'])) {
        if ($cmd['prefixed']) { cm_reply($ctx, cm_t('report_need_reply')); }
        return;
    }
    $target = (int)($from['id'] ?? 0);
    if ($target === (int)$ctx['actor']) { return; }
    if (cm_exempt($ctx, $target)) {
        cm_reply($ctx, cm_t('report_staff'));
        return;
    }
    $st = $pdo->prepare('SELECT COUNT(*) FROM cm_reports WHERE chat_id IN (' . cm_in(cm_scope($ctx)) . ')
        AND reporter_id = :r AND created_at > :t');
    $st->execute([':r' => $ctx['actor'], ':t' => $now - CM_REPORT_GAP]);
    if ((int)$st->fetchColumn() > 0) {
        cm_reply($ctx, cm_t('report_wait'));
        return;
    }
    cm_user_touch($pdo, $from, $now);
    $row = ['reporter_id' => (int)$ctx['actor'], 'target_id' => $target, 'reason' => cm_reason($cmd['args'], $cmd['body']),
            'message_id' => (int)($reply['message_id'] ?? 0)];
    $pdo->prepare("INSERT INTO cm_reports (chat_id, message_id, reporter_id, target_id, reason, status, handled_by, created_at, handled_at)
                   VALUES (:c, :m, :r, :t, :why, 'open', 0, :n, 0)")
        ->execute([':c' => $chat['chat_id'], ':m' => $row['message_id'], ':r' => $row['reporter_id'], ':t' => $target,
                   ':why' => $row['reason'], ':n' => $now]);
    $id = (int)$pdo->lastInsertId();
    $dest = (int)$chat['report_chat_id'] !== 0 ? (int)$chat['report_chat_id'] : (int)$chat['chat_id'];
    $call = cm_ping_groups(cm_report_ids($ctx), 0);
    $card = cm_say($ctx, $dest, cm_report_card(['id' => $id] + $row, $pdo, $chat, $call[0]), ['buttons' => cm_report_buttons($id)]);
    cm_report_place_save($pdo, $id, $dest, $card, (int)($ctx['msg']['message_id'] ?? 0), $now);
    foreach (cm_ping_rest($ctx, $dest, $card, $call) as $ping) { cm_msg_log($pdo, $dest, $ping, 0, 'report-ping:' . $id, $now); }
    cm_reply($ctx, cm_t('report_sent'));
}

function cm_report_row(PDO $pdo, int $id): ?array {
    $st = $pdo->prepare('SELECT * FROM cm_reports WHERE id = :id');
    $st->execute([':id' => $id]);
    $r = $st->fetch(PDO::FETCH_ASSOC);
    return $r ?: null;
}

/**
 * Удалить репорт: закрыть, если открыт (строка остаётся — видно, кто удалил,
 * и пауза на жалобы не сбрасывается), убрать карточку, отметки админов под
 * ней и само «репорт …» из чата. Карточка старше 48 часов не удаляется —
 * тогда вместо неё короткая строка без кнопок. $cardChat и $cardId — если
 * карточка известна (кнопка).
 */
function cm_report_remove(array $ctx, array $r, int $cardChat = 0, int $cardId = 0): void {
    $pdo = $ctx['pdo'];
    $id = (int)$r['id'];
    $pdo->prepare("UPDATE cm_reports SET status = 'deleted', handled_by = :b, handled_at = :n WHERE id = :id AND status = 'open'")
        ->execute([':b' => $ctx['actor'], ':n' => $ctx['now'], ':id' => $id]);
    [$chat, $card, $cmdId] = cm_report_place($pdo, $r);
    if ($cardId === 0) { [$cardChat, $cardId] = [$chat, $card]; }
    if ($cmdId > 0) { ($ctx['send'])('deleteMessage', ['chat_id' => (int)$r['chat_id'], 'message_id' => $cmdId]); }
    foreach (cm_report_pings($pdo, $r) as [$pingChat, $ping]) {
        ($ctx['send'])('deleteMessage', ['chat_id' => $pingChat, 'message_id' => $ping]);
    }
    if ($cardId === 0) { return; }
    if (!cm_ok(($ctx['send'])('deleteMessage', ['chat_id' => $cardChat, 'message_id' => $cardId]))) {
        ($ctx['send'])('editMessageText', ['chat_id' => $cardChat, 'message_id' => $cardId]
            + cm_text_params(cm_t('report_removed', ['id' => $id])));
    }
}

function cm_report_callback(array $ctx, array $q, int $id, string $act): string {
    if (!in_array($act, ['d', 'm', 'b', 'x', 'c'], true)) { return ''; }
    $pdo = $ctx['pdo'];
    $r = cm_report_row($pdo, $id);
    if ($r === null || ($r['status'] !== 'open' && $act !== 'c')) { return cm_t('report_closed'); }
    $src = cm_chat_row($pdo, (int)$r['chat_id']);
    if ($src === null) { return cm_t('report_closed'); }
    $sctx = $ctx;
    $sctx['chat'] = $src;
    cm_admins_refresh($sctx);
    $sctx['rank'] = cm_rank($sctx, (int)$ctx['actor']);
    $need = cm_need_level($src, 'репорты', 2);
    if ($sctx['rank'] < $need) { return cm_t('no_rank', ['need' => $need]); }
    $qm = is_array($q['message'] ?? null) ? $q['message'] : [];
    if ($act === 'c') {
        cm_report_remove($ctx, $r, (int)($qm['chat']['id'] ?? 0), (int)($qm['message_id'] ?? 0));
        return cm_t('report_removed', ['id' => $id]);
    }
    $target = ['id' => (int)$r['target_id'], 'is_bot' => false];
    $err = '';
    if ($act === 'd') {
        $err = cm_tg_error(($ctx['send'])('deleteMessage', ['chat_id' => $src['chat_id'], 'message_id' => (int)$r['message_id']]));
    } elseif ($act === 'm' || $act === 'b') {
        $err = cm_can_touch($sctx, $target);
        if ($err === '') {
            $err = cm_punish($sctx, $target['id'], $act === 'm' ? 'mute' : 'ban', $act === 'm' ? 3600 : 0,
                cm_t('reason_report'), (int)$ctx['actor']);
        }
    }
    if ($err !== '') { return cm_t($err); }
    $pdo->prepare('UPDATE cm_reports SET status = :s, handled_by = :b, handled_at = :n WHERE id = :id')
        ->execute([':s' => $act === 'x' ? 'rejected' : 'done', ':b' => $ctx['actor'], ':n' => $ctx['now'], ':id' => $id]);
    $what = ['d' => 'удалено', 'm' => 'мут 1 ч', 'b' => 'бан', 'x' => 'отклонено'][$act];
    // Разметка карточки (ники-ссылки) — из самого сообщения: текст карточки
    // идёт первым, её смещения не сдвигаются.
    ($ctx['send'])('editMessageText', [
        'chat_id' => (int)($qm['chat']['id'] ?? 0), 'message_id' => (int)($qm['message_id'] ?? 0),
    ] + cm_text_params((string)($qm['text'] ?? '') . "\n\n" . cm_t('report_result',
            ['who' => cm_user_who($pdo, (int)$ctx['actor'], true), 'what' => $what]), (array)($qm['entities'] ?? []))
      + ['link_preview_options' => ['is_disabled' => true],
         'reply_markup' => ['inline_keyboard' => [cm_report_button_remove($id)]]]);
    return cm_t('report_handled');
}

// «-репорт 12» (номер — в карточке и в «репорты») или ответом на карточку.
// Репорт — своей сети чатов либо тот, чьи жалобы приходят в этот чат.
function cm_cmd_report_del(array $ctx, array $cmd): void {
    $pdo = $ctx['pdo'];
    $id = 0;
    $cardId = 0;
    $reply = cm_reply_of($ctx['msg']);
    if (preg_match('~^[#№]?\s*([1-9]\d{0,8})$~u', trim($cmd['args']), $m)) {
        $id = (int)$m[1];
    } elseif (trim($cmd['args']) === '' && $reply !== null && !empty($reply['from']['is_bot'])
        && preg_match(CM_REPORT_CARD_RE, (string)($reply['text'] ?? ''), $m)) {
        $id = (int)$m[1];
        $cardId = (int)($reply['message_id'] ?? 0);
    }
    if ($id === 0) {
        cm_reply($ctx, cm_t('report_del_usage'));
        return;
    }
    $chatId = (int)$ctx['chat']['chat_id'];
    $r = cm_report_row($pdo, $id);
    $src = $r === null ? null : cm_chat_row($pdo, (int)$r['chat_id']);
    if ($src === null || ($r['status'] === 'deleted' && $cardId === 0)
        || (!in_array((int)$src['chat_id'], cm_scope($ctx), true) && (int)$src['report_chat_id'] !== $chatId)) {
        cm_reply($ctx, cm_t('report_unknown', ['id' => $id]));
        return;
    }
    cm_report_remove($ctx, $r, $cardId > 0 ? $chatId : 0, $cardId);
    cm_reply($ctx, cm_t('report_removed', ['id' => $id]));
}

function cm_cmd_report_list(array $ctx, array $cmd): void {
    $pdo = $ctx['pdo'];
    $st = $pdo->query("SELECT * FROM cm_reports WHERE chat_id IN (" . cm_in(cm_scope($ctx)) . ") AND status = 'open'
        ORDER BY id DESC LIMIT 10");
    $lines = [];
    $chats = [(int)$ctx['chat']['chat_id'] => $ctx['chat']];
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $cid = (int)$r['chat_id'];
        if (!array_key_exists($cid, $chats)) { $chats[$cid] = cm_chat_row($pdo, $cid); }
        $src = $chats[$cid] ?? $ctx['chat'];
        $lines[] = '#' . (int)$r['id'] . ' · ' . cm_user_who($pdo, (int)$r['target_id'], true) . ' — '
            . ((string)$r['reason'] !== '' ? $r['reason'] : '—') . ' ' . cm_msg_link($src, (int)$r['message_id']);
    }
    cm_reply($ctx, $lines ? cm_t('reports_head') . "\n" . implode("\n", $lines) : cm_t('reports_empty'), false);
}

// Привязка чата админов: код в группе, «репорты сюда <код>» — в чате админов,
// тем же человеком и за 10 минут.
function cm_cmd_report_code(array $ctx, array $cmd): void {
    $code = (string)random_int(100000, 999999);
    $s = $ctx['chat']['settings'];
    $s['report_code'] = ['code' => $code, 'by' => (int)$ctx['actor'], 'until' => (int)$ctx['now'] + 600];
    cm_settings_save($ctx['pdo'], $ctx['chat'], $s, (int)$ctx['now']);
    cm_reply($ctx, cm_t('report_code', ['code' => $code]), false);
}

function cm_cmd_report_bind(array $ctx, array $cmd): void {
    if (!preg_match('~^(\d{6})$~', trim($cmd['args']), $m)) {
        if ($cmd['prefixed']) { cm_reply($ctx, cm_t('report_bad_code')); }
        return;
    }
    $pdo = $ctx['pdo'];
    $st = $pdo->prepare('SELECT * FROM cm_chats WHERE settings LIKE :p');
    $st->execute([':p' => '%"code":"' . $m[1] . '"%']);
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $row) {
        $src = cm_chat_decode($row);
        $c = $src['settings']['report_code'];
        if (!is_array($c) || (string)($c['code'] ?? '') !== $m[1] || (int)($c['by'] ?? 0) !== (int)$ctx['actor']
            || (int)($c['until'] ?? 0) < (int)$ctx['now'] || $src['chat_id'] === (int)$ctx['chat']['chat_id']) {
            continue;
        }
        $s = $src['settings'];
        $s['report_code'] = null;
        cm_settings_save($pdo, $src, $s, (int)$ctx['now']);
        $pdo->prepare('UPDATE cm_chats SET report_chat_id = :d WHERE chat_id IN (' . cm_in(cm_chat_scope($pdo, $src)) . ')')
            ->execute([':d' => (int)$ctx['chat']['chat_id']]);
        cm_reply($ctx, cm_t('report_bound', ['chat' => $src['title']]), false);
        return;
    }
    cm_reply($ctx, cm_t('report_bad_code'));
}

function cm_cmd_report_home(array $ctx, array $cmd): void {
    $ctx['pdo']->exec('UPDATE cm_chats SET report_chat_id = 0 WHERE chat_id IN (' . cm_in(cm_scope($ctx)) . ')');
    cm_reply($ctx, cm_t('report_home'), false);
}

// --------------------------------------------------------------------------
//  «созвать админов» — позвать на помощь всех, кто может навести порядок
// --------------------------------------------------------------------------

const CM_CALL_GAP = 600;   // участникам — раз в 10 минут на чат
const CM_CALL_MAX = 30;

// Кого звать: создатель, админы Telegram (без ботов — их нет в кеше) и
// модераторы бота (ранг ≥ 1, общий по сети — ranks.php), кто ещё в этом
// чате. Без автора, без повторов.
function cm_call_ids(array $ctx): array {
    $chat = $ctx['chat'];
    $chatId = (int)$chat['chat_id'];
    $ids = array_merge([(int)$chat['owner_id'], (int)$chat['tg_owner_id']], $chat['admins']);
    $st = $ctx['pdo']->prepare('SELECT m.user_id FROM cm_members m
        JOIN (SELECT user_id, MAX(' . cm_rank_sql($chatId) . ') AS r FROM cm_members
              WHERE chat_id IN (' . cm_in(cm_scope($ctx)) . ') AND lvl > 0 GROUP BY user_id) n ON n.user_id = m.user_id
        WHERE m.chat_id = :c AND m.left_at = 0 AND n.r >= 1
        ORDER BY n.r DESC, m.user_id');
    $st->execute([':c' => $chatId]);
    $ids = array_merge($ids, array_map('intval', $st->fetchAll(PDO::FETCH_COLUMN)));
    $out = [];
    foreach ($ids as $id) {
        if ($id > 0 && $id !== (int)$ctx['actor'] && $id !== CM_TG_SERVICE_ID && !in_array($id, $out, true)) { $out[] = $id; }
    }
    return array_slice($out, 0, CM_CALL_MAX);
}

/**
 * Ники всех, кого зовём, с упоминанием — им придёт уведомление (кто не
 * уместился в предел Telegram — следом, ответами на созыв). Причина —
 * остаток строки и вторая строка. Участникам — раз в 10 минут на чат (иначе
 * это кнопка «разбудить всех админов»), модераторам и админам — без паузы.
 * Ответ постоянный: админ должен его найти.
 */
function cm_cmd_call_admins(array $ctx, array $cmd): void {
    $pdo = $ctx['pdo'];
    $now = (int)$ctx['now'];
    $ids = cm_call_ids($ctx);
    if (!$ids) {
        cm_reply($ctx, cm_t('call_empty'));
        return;
    }
    $s = $ctx['chat']['settings'];
    if (!cm_exempt($ctx, (int)$ctx['actor'])) {
        $left = (int)$s['call_at'] + CM_CALL_GAP - $now;
        if ($left > 0) {
            cm_reply($ctx, cm_t('call_wait', ['min' => max(1, intdiv($left + 59, 60))]));
            return;
        }
    }
    $s['call_at'] = $now;
    cm_settings_save($pdo, $ctx['chat'], $s, $now);
    $call = cm_ping_groups($ids, 1);   // одна отметка — сам автор созыва
    $mid = cm_reply($ctx, cm_t('call_done', ['from' => cm_actor_name($ctx)]) . cm_reason_line(cm_reason($cmd['args'], $cmd['body']))
        . "\n" . cm_ping_names($pdo, $call[0]), false);
    cm_ping_rest($ctx, (int)$ctx['chat']['chat_id'], $mid, $call);
}
