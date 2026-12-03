<?php
// Чаты: общая логика для api/chat.php, api/chat_send.php и api/chat_review.php.
//
// Вынесено в lib по той же причине, что og.php и validate.php: три эндпоинта
// делают разные вещи с одними и теми же правилами доступа, и дублировать
// проверку «я участник этого диалога» в трёх местах — верный способ однажды
// поправить её в двух.
//
// Кто пишет и кому — берётся из настоящей сессии Roblox (api/session.php,
// api/lib/roblox_oauth.php). Своей таблицы пользователей чат не заводит:
// users уже есть, ключ там roblox_id, и второй список людей означал бы два
// ответа на вопрос «кто это».

// Каталог предметов для стикеров — тот же, по которому трейдинг проверяет
// объявления (trade_catalog): список предметов на сайте один.
require_once __DIR__ . '/trade.php';
// Ссылки и запрещённые слова: всё, что уходит наружу как текст сообщения,
// проходит через chat_filter_apply (и список диалогов, и переписка, и ответ
// на отправку). Новый вывод body обязан делать то же.
require_once __DIR__ . '/chat_filter.php';
// Фото: приём, доступ и жалобы. Здесь только метка в теле сообщения.
require_once __DIR__ . '/chat_photos.php';
// Чёрный список: заблокированные друг другу не пишут (block_between).
require_once __DIR__ . '/blocks.php';

// Границы. Сообщение длиннее — отвергается; без потолка одна вставка может
// занять сколько угодно места в TEXT.
const CHAT_BODY_MAX   = 2000;
const CHAT_REVIEW_MAX = 500;

// Стикер — предмет тирлиста, отправленный картинкой. В базе это обычное
// сообщение с телом «[sticker:<id предмета>]»: своей колонки нет, и миграция
// на бою не нужна. Цену и спрос стикер не показывает, поэтому хранится только
// id — картинку и название страница берёт из текущего тирлиста.
//
// id — ровно тот же формат, что у предметов в объявлениях (TRADE_ITEM_ID_RE).
const CHAT_STICKER_RE = '/^\[sticker:([A-Za-z0-9_-]{1,40})\]\z/';

/** id предмета, если сообщение — стикер, иначе ''. */
function chat_sticker_id(string $body): string {
    return preg_match(CHAT_STICKER_RE, $body, $m) === 1 ? $m[1] : '';
}

// Фото — такое же сообщение с телом «[photo:<номер в chat_photos>]». Ставит его
// только chat_photo_send: обычной отправкой такое тело не пройдёт (chat_send).
const CHAT_PHOTO_RE = '/^\[photo:(\d{1,18})\]\z/';

/** Номер фото, если сообщение — фото, иначе 0. */
function chat_photo_id(string $body): int {
    return preg_match(CHAT_PHOTO_RE, $body, $m) === 1 ? (int)$m[1] : 0;
}

// Сколько сообщений отдаём за раз. Диалог может быть длинным, а страница
// рисует их все — без предела один старый чат съел бы и память, и трафик.
const CHAT_PAGE_SIZE = 200;

// Оценка → репутация. На профиле две иконки, целое сердце и разбитое, то есть
// шкала там двоичная, а в чате пять звёзд. Тройка не идёт никуда: это «ни то
// ни сё», и записывать её в минус было бы несправедливо к собеседнику.
const CHAT_STARS_LIKE    = 4;   // 4 и 5 — в плюс
const CHAT_STARS_DISLIKE = 2;   // 1 и 2 — в минус

// Через сколько секунд молчания человек перестаёт считаться «в сети».
// Отсчёт идёт от ПРИСУТСТВИЯ — users.last_seen_at, отметки, которую ставит
// запрос состояния из шапки на каждой странице. Не от last_login_at: вход
// пишется ровно один раз, а сессия живёт долго, и по нему собеседник, который
// прямо сейчас читает переписку, выглядел бы ушедшим.
//
// Колонку last_seen_at заводит не чат: она приходит вместе со страницей
// профиля, и на боевой базе её может ещё не быть. Чат её только читает и
// переживает отсутствие — до миграции статус считается по входу, как раньше.
//
// Хранимой колонки status нет намеренно: её пришлось бы кому-то проставлять и
// вовремя сбрасывать, а забытое «в сети» врало бы неделями.
const CHAT_ONLINE_WINDOW = 300;

/**
 * Кто сейчас пишет. Roblox-идентификатор строкой или '' — «никто».
 *
 * Читается из той же сессии, что и api/session.php: ключ user_id ставит
 * api/roblox_callback.php после успешного входа. Строка, а не int: id у
 * Roblox 64-битный, и таскать его числом через json/сравнения незачем.
 *
 * Проверка на цифры обязательна. Значение уходит в запросы параметром, но
 * ещё и сравнивается с id участников ветки — а нестрогое сравнение '0' с
 * чем угодно однажды подарило бы доступ.
 */
function chat_me(array $session): string {
    $raw = $session['user_id'] ?? '';
    // Проверка типа, а не приведение. Массив в сессии (испорченная запись,
    // чужой код, положивший туда список) дал бы «Array to string conversion»
    // ПЕРЕД телом ответа, после чего JSON уже не разбирается. А true молча
    // превратился бы в '1' — то есть в пользователя с roblox_id 1, вполне
    // существующий номер. Личность — не то место, где уместны приведения.
    if (!is_string($raw) && !is_int($raw)) { return ''; }
    $id = (string)$raw;
    return preg_match('/^\d{1,20}\z/', $id) === 1 ? $id : '';
}

// Есть ли таблицы чата. На бою их нет до запуска миграции — это штатное
// состояние, а не ошибка: страница по нему рисует пустой чат. Тот же приём,
// что у api/promo.php.
function chat_ready(PDO $pdo): bool {
    try {
        $pdo->query('SELECT 1 FROM chat_threads LIMIT 1');
        $pdo->query('SELECT 1 FROM users LIMIT 1');
        return true;
    } catch (PDOException $e) {
        return false;
    }
}

/**
 * Строка users → то, что уезжает наружу.
 *
 * Имена берутся из полей Roblox: display_name показываем, username — это
 * адресная форма (@ник). Статус вычисляется, а не хранится.
 *
 * Берём ПОЗДНЕЕ из присутствия и входа. Вход — тоже присутствие, причём
 * достовернее старой отметки: человек только что стоял у экрана. А колонки
 * last_seen_at может не быть вовсе — тогда остаётся один вход, как и было до
 * появления отметки.
 */
function chat_user_row(?array $r, int $now): ?array {
    if (!$r) { return null; }
    $seen  = (int)($r['last_seen_at'] ?? 0);
    $login = (int)($r['last_login_at'] ?? 0);
    if ($seen < $login) { $seen = $login; }
    return [
        'id'     => (string)$r['roblox_id'],
        'nick'   => (string)($r['display_name'] !== '' ? $r['display_name'] : $r['username']),
        'handle' => '@' . (string)$r['username'],
        'avatar' => nick_avatar((string)$r['roblox_id'], (string)($r['avatar_url'] ?? '')),
        'logo'   => nick_logo((string)$r['roblox_id']),
        'skin'   => nick_skin((string)$r['roblox_id']),
        'titles' => [],
        'status' => ($seen > 0 && ($now - $seen) <= CHAT_ONLINE_WINDOW) ? 'online' : 'offline',
    ];
}

// Пара всегда упорядочена: a_id < b_id. Иначе диалог (5,9) и (9,5) стали бы
// разными строками, и переписка расползлась бы по двум веткам.
//
// Сравнение ЧИСЛОВОЕ, хотя id ходят строками: '9' > '10' как строки, и пара
// нормализовалась бы по-разному для разных людей.
function chat_pair(string $x, string $y): array {
    return bccomp_safe($x, $y) <= 0 ? [$x, $y] : [$y, $x];
}

// Сравнение двух десятичных строк без bcmath: длина, потом посимвольно.
// bcmath на хостинге может быть не собран, а id длиннее PHP_INT_MAX не
// бывает — но полагаться на это в сравнении не хочется.
function bccomp_safe(string $a, string $b): int {
    $a = ltrim($a, '0') ?: '0';
    $b = ltrim($b, '0') ?: '0';
    if (strlen($a) !== strlen($b)) { return strlen($a) < strlen($b) ? -1 : 1; }
    return strcmp($a, $b);
}

/**
 * Где человек удалил у себя переписку: thread_id → номер последнего
 * удалённого сообщения. Сообщения с номером не больше него он больше не
 * видит, а ветка пропадает из его списка, пока в ней не появится новое.
 *
 * Удаление одностороннее: сами сообщения в базе остаются, у собеседника
 * ничего не меняется. Иначе любой мог бы стереть у другого переписку со
 * своими обещаниями по сделке — а по ней потом разбираются в поддержке.
 *
 * Таблицы может не быть (миграция 2026-09-24-chat-clears.sql выполняется
 * руками) — тогда удалённого нет, чат работает как раньше.
 */
function chat_cleared(PDO $pdo, string $me, ?int $threadId = null): array {
    if ($me === '') { return []; }
    try {
        if ($threadId === null) {
            $st = $pdo->prepare('SELECT thread_id, cleared_id FROM chat_clears WHERE user_id = :u');
            $st->execute([':u' => $me]);
        } else {
            $st = $pdo->prepare('SELECT thread_id, cleared_id FROM chat_clears WHERE user_id = :u AND thread_id = :t');
            $st->execute([':u' => $me, ':t' => $threadId]);
        }
        $out = [];
        foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $out[(int)$r['thread_id']] = (int)$r['cleared_id'];
        }
        return $out;
    } catch (PDOException $e) {
        return [];
    }
}

/**
 * Диалоги пользователя, свежие сверху. [] для «никто» и когда таблиц нет.
 *
 * Удалённые у себя ветки (chat_cleared) в списке не показываются, пока в них
 * не написали снова. Исключение — $keep: ветка, которую человек открыл сам
 * (кнопка «Написать» в профиле, карточка объявления). Иначе такой диалог
 * открылся бы без собеседника в шапке и без поля ввода.
 */
function chat_threads(PDO $pdo, string $me, int $now, int $keep = 0): array {
    if ($me === '' || !chat_ready($pdo)) { return []; }

    $st = $pdo->prepare(
        'SELECT id, last_at, a_id, b_id FROM chat_threads
          WHERE a_id = :me OR b_id = :me
       ORDER BY last_at DESC, id DESC'
    );
    $st->execute([':me' => $me]);
    $rows = $st->fetchAll(PDO::FETCH_ASSOC);
    if (!$rows) { return []; }

    // Собеседников и последние сообщения тянем пакетом, а не по запросу на
    // диалог: список из двадцати веток иначе дал бы сорок обращений к базе.
    $peerIds = [];
    foreach ($rows as $r) {
        $peerIds[] = ((string)$r['a_id'] === $me) ? (string)$r['b_id'] : (string)$r['a_id'];
    }
    $peers   = chat_users_by_id($pdo, $peerIds, $now);
    $last    = chat_last_messages($pdo, array_column($rows, 'id'));
    $cleared = chat_cleared($pdo, $me);
    $blocks  = blocks_of($pdo, $me);

    $out = [];
    foreach ($rows as $r) {
        $id     = (int)$r['id'];
        $peerId = ((string)$r['a_id'] === $me) ? (string)$r['b_id'] : (string)$r['a_id'];
        $peer   = $peers[$peerId] ?? null;
        if (!$peer) { continue; }   // собеседник ещё не заходил на сайт
        $lastMsg = $last[$id] ?? null;
        // Последнее сообщение удалено вместе с остальными — ветки для меня нет.
        // Превью тоже не показываем: удалённое не должно всплывать в списке.
        if (isset($cleared[$id]) && (!$lastMsg || $lastMsg['id'] <= $cleared[$id])) {
            if ($id !== $keep) { continue; }
            $lastMsg = null;
        }
        $out[] = [
            'id'      => $id,
            'peer'    => $peer,
            'last'    => $lastMsg,
            'lastAt'  => (int)$r['last_at'],
            'blocked' => block_state_of($blocks, $peerId),
        ];
    }
    return $out;
}

function chat_users_by_id(PDO $pdo, array $ids, int $now): array {
    $ids = array_values(array_unique(array_map('strval', $ids)));
    if (!$ids) { return []; }
    // Плейсхолдеры по числу id: подставлять их в текст запроса нельзя даже
    // после проверки на цифры — привычка важнее одного безопасного случая.
    $in = implode(',', array_fill(0, count($ids), '?'));
    // SELECT * , а не перечисление: last_seen_at приезжает отдельной
    // миграцией, и на боевой базе её может ещё не быть — перечисленная колонка
    // уронила бы запрос целиком, то есть выбила бы весь список диалогов.
    // Звёздочка отдаёт то, что есть; наружу всё равно уходит ровно то, что
    // собирает chat_user_row.
    $st = $pdo->prepare("SELECT * FROM users WHERE roblox_id IN ($in)");
    $st->execute($ids);
    $out = [];
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $out[(string)$r['roblox_id']] = chat_user_row($r, $now);
    }
    return hunt_titles_attach($pdo, $out);
}

function chat_last_messages(PDO $pdo, array $threadIds): array {
    $threadIds = array_values(array_unique(array_map('intval', $threadIds)));
    if (!$threadIds) { return []; }
    $in = implode(',', array_fill(0, count($threadIds), '?'));
    // Последнее сообщение каждой ветки берём по MAX(id), а не MAX(created_at):
    // две записи одной секундой дали бы неопределённый порядок, а id растёт
    // строго.
    $st = $pdo->prepare(
        "SELECT m.id, m.thread_id, m.body, m.sender_id, m.created_at
           FROM chat_messages m
           JOIN (SELECT thread_id, MAX(id) AS mx FROM chat_messages
                  WHERE thread_id IN ($in) GROUP BY thread_id) t
             ON t.mx = m.id"
    );
    $st->execute($threadIds);
    $rules = chat_filter_rules($pdo);
    $out = [];
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $out[(int)$r['thread_id']] = [
            'id'     => (int)$r['id'],
            'body'   => chat_filter_apply((string)$r['body'], $rules)['text'],
            'mine'   => null,   // проставляет вызывающий: он знает, кто «я»
            'sender' => (string)$r['sender_id'],
            'at'     => (int)$r['created_at'],
        ];
    }
    return $out;
}

/**
 * Участник ли пользователь этой ветки.
 *
 * Проверка обязана быть у КАЖДОГО обращения к переписке. Без неё достаточно
 * подобрать номер ветки в адресе, чтобы читать и писать в чужой диалог.
 */
/**
 * Открыть диалог с человеком: вернуть существующий или завести новый.
 * [код, тело] — как у остальных обработчиков.
 *
 * Единственное место, где ветки вообще появляются. До него переписку можно
 * было только читать: ветки заводила лишь сеялка, то есть на бою чат был
 * пуст навсегда.
 *
 * Собеседник обязан существовать в users. Иначе перебором ?to= заводились бы
 * ветки с несуществующими номерами — мусор в базе, который никто не увидит и
 * никто не уберёт.
 *
 * Сам с собой — нет. Пара нормализуется как a_id < b_id (chat_pair), и для
 * такой «пары» обе колонки совпали бы: диалог с собой прошёл бы проверку
 * членства и выглядел бы как обычный, но собеседника в нём нет.
 *
 * $mayCreate — предел частоты. Спрашивается ТОЛЬКО перед заведением новой
 * ветки: вернуться в уже существующий диалог можно сколько угодно. Раньше
 * предел стоял на каждом вызове, и трейдер, нажавший «Написать» тридцать раз
 * за час (в том числе старым собеседникам), дальше час не мог открыть никого,
 * а страница молча показывала ему последний старый диалог.
 */
function chat_open(PDO $pdo, string $me, string $peerRaw, int $now, ?callable $mayCreate = null): array {
    if ($me === '') { return [401, ['ok' => false, 'error' => 'unauthorized']]; }
    if (!chat_ready($pdo)) { return [503, ['ok' => false, 'error' => 'unavailable']]; }

    $peer = preg_match('/^\d{1,20}\z/', $peerRaw) === 1 ? ltrim($peerRaw, '0') : '';
    if ($peer === '' || $peer === $me) { return [400, ['ok' => false, 'error' => 'bad_peer']]; }

    $st = $pdo->prepare('SELECT 1 FROM users WHERE roblox_id = :id');
    $st->execute([':id' => $peer]);
    if ($st->fetchColumn() === false) { return [404, ['ok' => false, 'error' => 'no_peer']]; }

    [$a, $b] = chat_pair($me, $peer);

    $sel = $pdo->prepare('SELECT id FROM chat_threads WHERE a_id = :a AND b_id = :b');
    $sel->execute([':a' => $a, ':b' => $b]);
    $id = $sel->fetchColumn();
    if ($id !== false) { return [200, ['ok' => true, 'thread' => (int)$id]]; }

    // В старый диалог с заблокированным вернуться можно — перечитать историю,
    // снять блок. Новый не заводится: писать в него всё равно нельзя.
    if (block_between($pdo, $me, $peer) !== '') {
        return [403, ['ok' => false, 'error' => 'blocked']];
    }

    if ($mayCreate !== null && !$mayCreate()) {
        return [429, ['ok' => false, 'error' => 'rate_limited']];
    }

    // last_at нулевой: переписки ещё нет, и пустая ветка не должна вытеснять
    // из списка те, где people действительно говорили.
    try {
        $ins = $pdo->prepare('INSERT INTO chat_threads (a_id, b_id, last_at) VALUES (:a, :b, 0)');
        $ins->execute([':a' => $a, ':b' => $b]);
        return [200, ['ok' => true, 'thread' => (int)$pdo->lastInsertId()]];
    } catch (PDOException $e) {
        // Гонка двух вкладок: UNIQUE(a_id, b_id) не дал завести вторую ветку.
        // Это не ошибка — нужная ветка уже есть, её и возвращаем.
        $sel->execute([':a' => $a, ':b' => $b]);
        $id = $sel->fetchColumn();
        if ($id !== false) { return [200, ['ok' => true, 'thread' => (int)$id]]; }
        return [500, ['ok' => false, 'error' => 'failed']];
    }
}

/** Собеседник в ветке, где я участник; '' — ветки нет или я не в ней. */
function chat_peer_of(PDO $pdo, string $me, int $threadId): string {
    if ($me === '' || $threadId <= 0) { return ''; }
    $st = $pdo->prepare('SELECT a_id, b_id FROM chat_threads WHERE id = :t AND (a_id = :me OR b_id = :me)');
    $st->execute([':t' => $threadId, ':me' => $me]);
    $t = $st->fetch(PDO::FETCH_ASSOC);
    if (!$t) { return ''; }
    return (string)$t['a_id'] === $me ? (string)$t['b_id'] : (string)$t['a_id'];
}

function chat_is_member(PDO $pdo, string $me, int $threadId): bool {
    if ($me === '' || $threadId <= 0) { return false; }
    $st = $pdo->prepare('SELECT 1 FROM chat_threads WHERE id = :t AND (a_id = :me OR b_id = :me)');
    $st->execute([':t' => $threadId, ':me' => $me]);
    return (bool)$st->fetchColumn();
}

function chat_messages(PDO $pdo, string $me, int $threadId, ?int $now = null): array {
    if (!chat_ready($pdo) || !chat_is_member($pdo, $me, $threadId)) { return []; }
    // Удалённое у себя (chat_cleared) не отдаём вовсе, а не прячем на
    // странице: иначе оно вернулось бы от первого же взгляда в ответ сервера.
    $from = chat_cleared($pdo, $me, $threadId)[$threadId] ?? 0;
    $st = $pdo->prepare(
        'SELECT id, sender_id, body, created_at FROM chat_messages WHERE thread_id = :t AND id > :from
       ORDER BY id DESC LIMIT ' . (int)CHAT_PAGE_SIZE
    );
    $st->execute([':t' => $threadId, ':from' => $from]);
    // Тянем свежие, показываем по возрастанию: LIMIT обязан отрезать старые,
    // а не новые.
    $rows = array_reverse($st->fetchAll(PDO::FETCH_ASSOC));
    $rules = chat_filter_rules($pdo);
    $out = [];
    foreach ($rows as $r) {
        $out[] = [
            'id'   => (int)$r['id'],
            'mine' => (string)$r['sender_id'] === $me,
            'body' => chat_filter_apply((string)$r['body'], $rules)['text'],
            'at'   => (int)$r['created_at'],
        ];
    }
    return chat_photo_attach($pdo, $me, $threadId, $out, $now ?? time());
}

/**
 * Отметить ветку прочитанной: человек видит её до сообщения $lastId
 * включительно, и прямо сейчас. Этим живут уведомления в Telegram
 * (api/lib/telegram.php): кто сидит в диалоге, тому бот не пишет.
 *
 * last_read_id назад не двигается. Страница показывает последние
 * CHAT_PAGE_SIZE сообщений, и опоздавший ответ старого запроса не должен
 * «разчитать» то, что человек уже видел.
 *
 * Своими руками, а не ON DUPLICATE KEY: тесты гоняются на SQLite. rowCount у
 * MySQL считает только ИЗМЕНЁННЫЕ строки, поэтому ноль бывает и у
 * существующей строки (тот же id в ту же секунду) — вставка тогда упирается
 * в первичный ключ, и это не ошибка.
 *
 * Таблицы может не быть (миграция 2026-09-23-telegram.sql выполняется
 * руками) — тогда отметка просто не ставится, чат работает как раньше.
 */
function chat_mark_read(PDO $pdo, int $threadId, string $me, int $lastId, int $now): void {
    if ($me === '' || $threadId <= 0) { return; }
    try {
        $up = $pdo->prepare(
            'UPDATE chat_reads
                SET last_read_id = CASE WHEN last_read_id > :id THEN last_read_id ELSE :id END,
                    seen_at = :at
              WHERE thread_id = :t AND user_id = :u'
        );
        $up->execute([':id' => $lastId, ':at' => $now, ':t' => $threadId, ':u' => $me]);
        if ($up->rowCount() > 0) { return; }
        try {
            $pdo->prepare('INSERT INTO chat_reads (thread_id, user_id, last_read_id, seen_at, notified_id)
                           VALUES (:t, :u, :id, :at, 0)')
                ->execute([':t' => $threadId, ':u' => $me, ':id' => $lastId, ':at' => $now]);
        } catch (PDOException $e) {
            // строка уже есть и уже совпадает с тем, что мы хотели записать
        }
    } catch (PDOException $e) {
        // таблицы chat_reads ещё нет
    }
}

/**
 * Непрочитанное: thread_id → сколько сообщений собеседника пришло после
 * отметки chat_mark_read. Ветки, где всё прочитано, в ответ не попадают, так
 * что count() результата — число диалогов, где мне написали. Его показывает
 * значок на кнопке чата в шапке.
 *
 * Удалённое у себя (chat_clears) непрочитанным не считается: человек стёр
 * переписку, и возвращать её счётчиком незачем.
 *
 * Без таблицы chat_reads считать не от чего — непрочитанной оказалась бы вся
 * переписка разом. Тогда [] и значка нет, как до миграции. Без chat_clears
 * считаем без неё.
 */
function chat_unread(PDO $pdo, string $me): array {
    if ($me === '') { return []; }
    $sql = 'SELECT m.thread_id, COUNT(*) AS n
              FROM chat_threads t
              JOIN chat_messages m ON m.thread_id = t.id
         LEFT JOIN chat_reads r ON r.thread_id = t.id AND r.user_id = :me
                   %s
             WHERE (t.a_id = :me OR t.b_id = :me)
               AND m.sender_id <> :me
               AND m.id > COALESCE(r.last_read_id, 0)
                   %s
          GROUP BY m.thread_id';
    $variants = [
        sprintf($sql, 'LEFT JOIN chat_clears c ON c.thread_id = t.id AND c.user_id = :me',
                      'AND m.id > COALESCE(c.cleared_id, 0)'),
        sprintf($sql, '', ''),
    ];
    foreach ($variants as $q) {
        try {
            $st = $pdo->prepare($q);
            $st->execute([':me' => $me]);
            $out = [];
            foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
                $out[(int)$r['thread_id']] = (int)$r['n'];
            }
            return $out;
        } catch (PDOException $e) {
            // нет chat_clears — второй вариант без неё; нет chat_reads или
            // самого чата — падает и он
        }
    }
    return [];
}

/**
 * Удалить диалог у себя. [код, тело] — как у остальных обработчиков.
 *
 * Удаляется всё, что было в ветке до $upto включительно — последнего
 * сообщения, которое человек видел на странице. Не «всё на момент нажатия»:
 * собеседник мог написать, пока человек смотрел на подтверждение, и такое
 * сообщение молча пропало бы непрочитанным. $upto не больше последнего
 * сообщения ветки; null — удалить всё, что есть.
 *
 * Граница назад не двигается: повторное удаление из старой вкладки не
 * должно вернуть уже удалённое.
 *
 * Своими руками, а не ON DUPLICATE KEY — по той же причине, что в
 * chat_mark_read: тесты гоняются на SQLite.
 */
function chat_clear(PDO $pdo, string $me, int $threadId, ?int $upto, int $now): array {
    if ($me === '')                            { return [401, ['ok' => false, 'error' => 'not_logged_in']]; }
    if (!chat_ready($pdo))                     { return [503, ['ok' => false, 'error' => 'not_ready']]; }
    if (!chat_is_member($pdo, $me, $threadId)) { return [403, ['ok' => false, 'error' => 'not_a_member']]; }

    $st = $pdo->prepare('SELECT MAX(id) FROM chat_messages WHERE thread_id = :t');
    $st->execute([':t' => $threadId]);
    $max = (int)$st->fetchColumn();
    $cut = ($upto !== null && $upto >= 0) ? min($upto, $max) : $max;

    try {
        $up = $pdo->prepare(
            'UPDATE chat_clears
                SET cleared_id = CASE WHEN cleared_id > :c THEN cleared_id ELSE :c END,
                    cleared_at = :at
              WHERE thread_id = :t AND user_id = :u'
        );
        $up->execute([':c' => $cut, ':at' => $now, ':t' => $threadId, ':u' => $me]);
        if ($up->rowCount() === 0) {
            try {
                $pdo->prepare('INSERT INTO chat_clears (thread_id, user_id, cleared_id, cleared_at)
                               VALUES (:t, :u, :c, :at)')
                    ->execute([':t' => $threadId, ':u' => $me, ':c' => $cut, ':at' => $now]);
            } catch (PDOException $e) {
                // строка уже есть и совпадает с тем, что мы хотели записать
            }
        }
    } catch (PDOException $e) {
        // таблицы chat_clears ещё нет
        return [503, ['ok' => false, 'error' => 'not_ready']];
    }

    return [200, ['ok' => true, 'thread' => $threadId]];
}

/** Отправка сообщения. Возвращает [код, тело] как остальные обработчики. */
function chat_send(PDO $pdo, string $me, int $threadId, string $body, int $now): array {
    if ($me === '')                            { return [401, ['ok' => false, 'error' => 'not_logged_in']]; }
    if (!chat_ready($pdo))                     { return [503, ['ok' => false, 'error' => 'not_ready']]; }
    if (!chat_is_member($pdo, $me, $threadId)) { return [403, ['ok' => false, 'error' => 'not_a_member']]; }
    if (block_between($pdo, $me, chat_peer_of($pdo, $me, $threadId)) !== '') {
        return [403, ['ok' => false, 'error' => 'blocked']];
    }

    // Пробелы по краям срезаем ДО проверки на пустоту: сообщение из одних
    // пробелов — это пустое сообщение, а не короткое.
    $body = trim($body);
    if ($body === '')                     { return [400, ['ok' => false, 'error' => 'empty']]; }
    if (mb_strlen($body) > CHAT_BODY_MAX) { return [400, ['ok' => false, 'error' => 'too_long']]; }

    // Иначе метка в обход всех правил фото подсунула бы в переписку чужой номер.
    if (chat_photo_id($body) > 0) { return [400, ['ok' => false, 'error' => 'bad_photo']]; }

    // Стикер — только предмет, который сейчас есть в тирлисте. Выдуманный id
    // у собеседника нарисовался бы пустой рамкой, а перебором в переписку
    // клались бы «стикеры» чего угодно.
    $sticker = chat_sticker_id($body);
    if ($sticker !== '' && !isset(trade_catalog($pdo)[$sticker])) {
        return [400, ['ok' => false, 'error' => 'bad_sticker']];
    }

    $pdo->prepare('INSERT INTO chat_messages (thread_id, sender_id, body, created_at)
                   VALUES (:t, :s, :b, :at)')
        ->execute([':t' => $threadId, ':s' => $me, ':b' => $body, ':at' => $now]);

    // Номер снимаем СРАЗУ. После следующего запроса значение уже не гарантия:
    // в MySQL оно живёт до очередной вставки, в других драйверах правила свои,
    // и клиент получал id 0 — сообщение, которое не отличить от соседнего.
    $id = (int)$pdo->lastInsertId();

    // Ветку двигаем наверх списка. Отдельным запросом, а не триггером:
    // триггеры в этой базе не используются нигде, и прятать в них логику
    // значит сделать её невидимой при чтении кода.
    $pdo->prepare('UPDATE chat_threads SET last_at = :at WHERE id = :t')
        ->execute([':at' => $now, ':t' => $threadId]);

    // В базу лёг исходный текст: фильтр работает при показе. Автор сразу видит
    // то же, что собеседник, а модератор — кто что пытался отправить.
    $seen = chat_filter_apply($body, chat_filter_rules($pdo));
    chat_filter_log($pdo, $id, $me, $seen, $now);

    return [200, [
        'ok'      => true,
        'message' => ['id' => $id, 'mine' => true, 'body' => $seen['text'], 'at' => $now],
    ]];
}

/**
 * Отзыв о собеседнике. Повторная отправка ПРАВИТ прежний, а не добавляет
 * второй: иначе репутацию накручивают, отправив форму сто раз.
 */
function chat_review(PDO $pdo, string $me, int $threadId, int $stars, string $body, int $now): array {
    if ($me === '')                            { return [401, ['ok' => false, 'error' => 'not_logged_in']]; }
    if (!chat_ready($pdo))                     { return [503, ['ok' => false, 'error' => 'not_ready']]; }
    if (!chat_is_member($pdo, $me, $threadId)) { return [403, ['ok' => false, 'error' => 'not_a_member']]; }
    if ($stars < 1 || $stars > 5)              { return [400, ['ok' => false, 'error' => 'bad_stars']]; }

    $body = trim($body);
    if (mb_strlen($body) > CHAT_REVIEW_MAX)    { return [400, ['ok' => false, 'error' => 'too_long']]; }

    $st = $pdo->prepare('SELECT a_id, b_id FROM chat_threads WHERE id = :t');
    $st->execute([':t' => $threadId]);
    $t = $st->fetch(PDO::FETCH_ASSOC);
    $target = ((string)$t['a_id'] === $me) ? (string)$t['b_id'] : (string)$t['a_id'];

    // Себе отзыв не поставить. Ветка «сам с собой» в норме не создаётся, но
    // проверка стоит копейки, а последствие — накрутка своей репутации.
    if ($target === $me) { return [400, ['ok' => false, 'error' => 'self']]; }

    // Своими руками, а не ON DUPLICATE KEY: тот синтаксис MySQL-ный, а тесты
    // гоняются на SQLite, и схемы обязаны вести себя одинаково.
    $has = $pdo->prepare('SELECT id FROM chat_reviews WHERE thread_id = :t AND author_id = :a');
    $has->execute([':t' => $threadId, ':a' => $me]);
    $id = $has->fetchColumn();

    if ($id) {
        $pdo->prepare('UPDATE chat_reviews SET stars = :s, body = :b, created_at = :at WHERE id = :id')
            ->execute([':s' => $stars, ':b' => $body, ':at' => $now, ':id' => $id]);
    } else {
        $pdo->prepare('INSERT INTO chat_reviews (thread_id, author_id, target_id, stars, body, created_at)
                       VALUES (:t, :a, :g, :s, :b, :at)')
            ->execute([':t' => $threadId, ':a' => $me, ':g' => $target,
                       ':s' => $stars, ':b' => $body, ':at' => $now]);
    }

    chat_recount_reputation($pdo, $target);
    return [200, ['ok' => true, 'stars' => $stars, 'target' => $target]];
}

/**
 * Пересчёт репутации из отзывов.
 *
 * Считаем заново, а не прибавляем к счётчику: правка отзыва меняет вклад с
 * плюса на минус, и инкрементами это разъедется при первой же смене оценки.
 */
function chat_recount_reputation(PDO $pdo, string $userId): void {
    $st = $pdo->prepare(
        'SELECT
            SUM(CASE WHEN stars >= :like THEN 1 ELSE 0 END) AS up,
            SUM(CASE WHEN stars <= :dis  THEN 1 ELSE 0 END) AS down
           FROM chat_reviews WHERE target_id = :u'
    );
    $st->execute([':like' => CHAT_STARS_LIKE, ':dis' => CHAT_STARS_DISLIKE, ':u' => $userId]);
    $r = $st->fetch(PDO::FETCH_ASSOC) ?: [];

    // Репутация — денормализованный СЧЁТЧИК, а не сам отзыв: отзыв уже лежит
    // в chat_reviews, и пересчёт не должен уметь уронить его сохранение.
    // Колонок может не быть (миграция выполняется руками и отдельно от
    // выкладки) — тогда счётчики просто останутся нулями, как и до неё.
    try {
        $pdo->prepare('UPDATE users SET likes = :l, dislikes = :d WHERE roblox_id = :u')
            ->execute([':l' => (int)($r['up'] ?? 0), ':d' => (int)($r['down'] ?? 0), ':u' => $userId]);
    } catch (PDOException $e) {
        // колонок репутации ещё нет
    }
}

/** Мой отзыв в этой ветке — форма открывается заполненной, если он уже есть. */
function chat_my_review(PDO $pdo, string $me, int $threadId): ?array {
    if (!chat_ready($pdo) || !chat_is_member($pdo, $me, $threadId)) { return null; }
    $st = $pdo->prepare('SELECT stars, body FROM chat_reviews WHERE thread_id = :t AND author_id = :a');
    $st->execute([':t' => $threadId, ':a' => $me]);
    $r = $st->fetch(PDO::FETCH_ASSOC);
    return $r ? ['stars' => (int)$r['stars'], 'body' => (string)($r['body'] ?? '')] : null;
}
