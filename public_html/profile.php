<?php
require_once __DIR__ . '/api/_bootstrap.php';
require_once __DIR__ . '/api/lib/metrika.php';
require_once __DIR__ . '/api/lib/profile.php';
require_once __DIR__ . '/api/lib/telegram.php';
require_once __DIR__ . '/api/lib/blocks.php';

// Профиль игрока — /profile и /profile?id=<roblox_id> (Figma «профиль», node
// 244:7400). Разбор решений по вёрстке и данным — в docs/profile-page.md;
// здесь их нет намеренно: комментарии из отдаваемых файлов уехали бы к
// посетителю (политика коммита dcb9b8e).
//
// Без ?id= профиль свой. С ?id= — чужой, и тогда страница показывает то, что
// имеет смысл показывать другому трейдеру: ник, аватар, репутацию, «о себе» и
// историю сделок. Операции с аккаунтом (выход, смена, удаление) и правка «о
// себе» остаются только на своём — их даже нет в разметке чужого профиля, а
// не спрятаны стилями.
//
// Смотреть чужой профиль можно только вошедшему. Аккаунт всё равно нужен,
// чтобы торговать, а открытый профиль по номеру — это приглашение выкачать
// список целиком. Аноним видит предложение войти.
//
// Карточку печатает СЕРВЕР, а не скрипт. Скриптом страница сначала показала
// бы подписи-заглушки («Игровой ник») и только потом настоящий ник — на
// каждой загрузке, а при не доехавшем ответе так бы и осталась. Ради этого
// страница ходит в базу одним запросом; статистику графика по-прежнему
// приносит /api/profile-stats.php, потому что её объём зависит от месяца.
//
// noindex: профиль показывает данные живого человека, а поисковому роботу
// внутрь не войти — он увидел бы только гейт. По той же причине /profile нет
// в sitemap.xml.
//
// Cache-Control тот же, что у остальных страниц: файл несёт номера версий
// ?v= для css/js, и закешированная копия намертво прибила бы посетителя к
// старому коду.
header('Cache-Control: no-cache, must-revalidate');
start_site_session();

$pfMe   = profile_me($_SESSION);
$pfId   = profile_target($_GET);
$pfWho  = $pfId !== '' ? $pfId : $pfMe;
$pfCard = null;

if ($pfMe !== '') {
    // Соединение открывается ВНЕ try: его отказ — это пятисотка, как на любой
    // другой странице сайта, а не «такого профиля нет». Внутрь попадает
    // только сам запрос.
    $pfPdo = db();
    try {
        // Сначала проверяем ЗРИТЕЛЯ, и только потом показываем карточку.
        // Сессия переживает удаление аккаунта, а чужая карточка от личности
        // смотрящего не зависит — без этой проверки удалённый пользователь
        // продолжал бы открывать чужие профили по ?id=, хотя свой уже нет.
        if (profile_exists($pfPdo, $pfMe)) {
            $pfCard = profile_card($pfPdo, $pfWho, time());
        } else {
            $pfMe = '';
        }
    } catch (PDOException $e) {
        // Таблицы users нет (не выполнен schema.sql) — сайт от этого не
        // падает, страница просто предложит войти, как и шапка. Именно
        // предложит: «профиля нет» тут было бы враньём, профилей нет вообще.
        $pfMe   = '';
        $pfCard = null;
    }
}

// Три состояния, и они взаимоисключающие:
//   gate    — не вошли (или сессия ссылается на удалённого пользователя);
//   missing — вошли, но профиля с таким ?id= нет;
//   card    — показываем карточку.
$pfState = 'gate';
if ($pfCard !== null)  { $pfState = 'card'; }
elseif ($pfMe !== '' && $pfId !== '') { $pfState = 'missing'; }

$pfSelf = $pfState === 'card' && $pfWho === $pfMe;

$pfOwner = $pfState === 'card' && $pfWho === PROFILE_OWNER_ID;
$pfLogo  = $pfState === 'card' ? nick_logo($pfWho) : null;
$pfSkin  = $pfState === 'card' ? nick_skin($pfWho) : '';
// Подпись знака («Владелец» / «Разработчик») — тем же приёмом, что статус
// ниже: ключ словаря считается здесь, текст на языке страницы даёт ta().
// Всплывающую подсказку рисует js/topbar.js по data-tip.
$pfLogoKey = $pfLogo !== null ? 'nick.' . $pfLogo['role'] : '';

// Титулы (api/lib/hunt_titles.php), на языке страницы. Под ником — только
// главный, как в чате и трейдинге; все — в разделе «Титулы» ниже графика. На
// своём профиле титулы раздела — кнопки выбора главного (api/title-pick.php),
// но только если выбирать есть из чего. Таблиц нет — пустой список, карточка
// цела.
$pfTitles = $pfState === 'card' ? (hunt_titles_for($pfPdo, [$pfWho])[$pfWho] ?? []) : [];
$pfTitleMain = hunt_title_main($pfTitles);
$pfTitlePick = $pfSelf && count($pfTitles) > 1;

// Вход в панель со своего профиля: кнопку видят только те, кого config.php
// записал в admin_ids (вся панель) или moderator_ids (обращения) — см.
// site_role() в api/_bootstrap.php. На чужом профиле её нет никогда: права
// смотрящего к чужой карточке отношения не имеют.
$pfPanel = $pfSelf ? current_role() : '';

// Свой статус известен без базы: страницу только что запросили, значит человек
// здесь. Отметку присутствия ставит запрос состояния из шапки, а он случится
// на долю секунды позже — без этой строки собственный профиль после перерыва
// открывался бы с «не в сети», и это видел бы ровно тот, про кого написано.
if ($pfSelf) { $pfCard['status'] = 'online'; }

// Колокольчик уведомлений в Telegram — только на своём профиле и только когда
// бот настроен и его таблицы на месте. Здесь же переключатели «что ещё
// присылать» (цены, новости); без таблицы tg_prefs их нет, а подключение
// работает. Разбор — в api/lib/telegram.php.
$pfTg = null;
if ($pfSelf) {
    $pfTg = tg_profile_status($pfPdo, tg_config(app_config()), $pfMe);
    if (!$pfTg['on']) { $pfTg = null; }
}
// Чёрный список (api/lib/blocks.php). На чужом профиле — кнопка рядом с
// «Написать»: $pfBlock — заблокирован ли он мной, null — кнопки нет (таблицы
// на бою ещё нет). На своём — пункт меню, список грузит js/profile-page.js
// из api/block.php.
$pfBlock  = null;
$pfBlocks = false;
if ($pfState === 'card' && blocks_ready($pfPdo)) {
    if ($pfSelf) { $pfBlocks = true; }
    else         { $pfBlock = block_between($pfPdo, $pfMe, $pfWho) === 'me'; }
}
$pfBlockKey = $pfBlock ? 'chat.unblock' : 'chat.block';

$pfTgText = '';
if ($pfTg !== null) {
    $pfTgText = $pfTg['linked']
        ? 'Уведомления приходят в Telegram' . ($pfTg['name'] !== '' ? ': ' . $pfTg['name'] : '') . '.'
        : 'Подключите Telegram — бот напишет, когда вам ответят в чате, а ещё об изменениях цен в тирлисте и новостях.';
}

// 404 у несуществующего профиля — настоящий, а не нарисованный: по ссылке из
// чужого сообщения может прийти и робот, и краулер мессенджера, и «200 OK» на
// пустой странице им сказало бы, что адрес рабочий.
if ($pfState === 'missing') { http_response_code(404); }

// Ник может оказаться пустым: у Roblox не обязательны ни display_name, ни
// username. Пустой <h1> оставил бы карточку без доступного имени, поэтому
// подставляем номер — он есть всегда.
$pfNick = '';
if ($pfState === 'card') {
    $pfNick = (string)($pfCard['nick'] ?? '');
    if ($pfNick === '') { $pfNick = '#' . $pfWho; }
}

// Ключ статуса считается здесь, а не в разметке: выражение прямо в
// data-i18n-label выглядело бы для проверок словаря как имя ключа.
$pfOnline    = $pfState === 'card' && $pfCard['status'] === 'online';
$pfStatusKey = $pfOnline ? 'profile.statusOnline' : 'profile.statusOffline';
$pfTitle = $pfNick !== ''
    ? t('meta.profile.titleNick', ['nick' => $pfNick])
    : t('meta.profile.title');
?>
<!DOCTYPE html>
<html lang="<?= i18n_lang() ?>">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="dark" />

<base href="/" />

<title><?= htmlspecialchars($pfTitle, ENT_QUOTES, 'UTF-8') ?></title>
<meta name="description" content="<?= ta('meta.profile.desc') ?>" />
<link rel="canonical" href="<?= htmlspecialchars($pfSelf || $pfState !== 'card'
        ? i18n_url('/profile')
        : i18n_url('/profile?id=' . $pfWho), ENT_QUOTES, 'UTF-8') ?>" />
<meta name="robots" content="noindex, follow" />

<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />
<link rel="icon" type="image/png" href="/assets/favicon.png?v=2" sizes="256x256" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />

<?php if (HALLOWEEN): ?><link rel="stylesheet" href="css/hw/base.css?v=16" /><?php else: ?><link rel="stylesheet" href="css/base.css?v=16" /><?php endif; ?>
<?php if (HALLOWEEN): ?><link rel="stylesheet" href="css/hw/topbar.css?v=32" /><?php else: ?><link rel="stylesheet" href="css/topbar.css?v=32" /><?php endif; ?>
<script src="js/auth.js?v=2" fetchpriority="high"></script>
<script src="js/protect.js?v=3" fetchpriority="high"></script>
<script src="js/topbar.js?v=33" defer fetchpriority="high"></script>
<?php if (HALLOWEEN): ?><link rel="stylesheet" href="css/hw/design-page.css?v=43" /><?php else: ?><link rel="stylesheet" href="css/design-page.css?v=43" /><?php endif; ?>
<?php if (HALLOWEEN): ?><link rel="stylesheet" href="css/hw/profile.css?v=13" /><?php else: ?><link rel="stylesheet" href="css/profile.css?v=13" /><?php endif; ?>
<?php if ($pfState === 'card'): ?>
<?php if (HALLOWEEN): ?><link rel="stylesheet" href="css/hw/trading.css?v=9" /><?php else: ?><link rel="stylesheet" href="css/trading.css?v=9" /><?php endif; ?>
<?php endif; ?>
<?php if (HALLOWEEN): ?><link rel="stylesheet" href="css/halloween.css?v=4" /><?php endif; ?>
<link rel="stylesheet" href="css/hunt.css?v=9" />
<?php if (HALLOWEEN): ?><link rel="stylesheet" href="css/hw/giveaway.css?v=9" /><?php else: ?><link rel="stylesheet" href="css/giveaway.css?v=9" /><?php endif; ?>
<?php if ($pfSkin === 'kitty'): ?><link rel="stylesheet" href="css/profile-kitty.css?v=2" /><?php endif; ?>
<?php if ($pfSkin === 'ice'): ?><link rel="stylesheet" href="css/profile-ice.css?v=1" /><?php endif; ?>
<?php if ($pfSkin === 'kitsune'): ?><link rel="stylesheet" href="css/profile-kitsune.css?v=2" /><?php endif; ?>
<?php if ($pfState === 'card'): ?><link rel="stylesheet" href="css/trade-kitty.css?v=1" /><?php endif; ?>
<?php if ($pfState === 'card'): ?><link rel="stylesheet" href="css/trade-ice.css?v=1" /><?php endif; ?>
<?php if ($pfState === 'card'): ?><link rel="stylesheet" href="css/trade-kitsune.css?v=1" /><?php endif; ?>
<?php echo metrika_counter_html(); ?>
</head>
<body<?php if ($pfSkin !== ''): ?> data-pf-skin="<?= $pfSkin ?>"<?php endif; ?>>

  <header class="mk-top">
    <a class="mk-top-brand" href="<?= u('/') ?>">
      <img class="mk-top-mark" src="assets/design/logo-mk-square.png" alt="" aria-hidden="true" />
      <img class="mk-top-word" src="assets/design/wordmark.svg" alt="MAKNEMY" />
    </a>


    <nav class="mk-top-bar" id="mkTopBar" aria-label="<?= ta('topbar.sections') ?>">
      <ul class="mk-nav">
        <li>
          <a class="mk-pill" href="<?= u('/') ?>">
            <svg viewBox="0 0 19 19" fill="none" aria-hidden="true"><path d="M18.05 16.0302V8.423C18.05 7.48807 17.644 6.60551 16.9498 6.03152L11.833 1.80094C10.4608 0.666372 8.53926 0.666371 7.16704 1.80094L2.05028 6.03152C1.35606 6.60551 0.950013 7.48807 0.950013 8.423V16.0302C0.950013 17.1457 1.80067 18.05 2.85001 18.05H4.75001C5.79936 18.05 6.65001 17.1994 6.65001 16.15V13.0006C6.65001 11.8851 7.50067 10.9808 8.55002 10.9808H10.45C11.4994 10.9808 12.35 11.8851 12.35 13.0006V16.15C12.35 17.1994 13.2007 18.05 14.25 18.05H16.15C17.1994 18.05 18.05 17.1457 18.05 16.0302Z" stroke="currentColor" stroke-width="1.81101"/></svg>
            <span class="mk-pill-text" data-i18n="nav.home"><?= te('nav.home') ?></span>
          </a>
        </li>
        <li>
          <a class="mk-pill" href="<?= u('/tierlist') ?>">
            <svg viewBox="0 0 19 19" fill="none" aria-hidden="true"><path d="M8.57627 3.7533C8.57627 3.22702 8.14799 2.79425 7.62582 2.85987C6.45486 3.00701 5.32947 3.42467 4.341 4.08515C3.08735 4.9228 2.11026 6.1134 1.53327 7.50637C0.95628 8.89935 0.805314 10.4321 1.09946 11.9109C1.39361 13.3897 2.11965 14.748 3.18579 15.8142C4.25193 16.8803 5.61027 17.6063 7.08904 17.9005C8.56781 18.1946 10.1006 18.0437 11.4936 17.4667C12.8866 16.8897 14.0771 15.9126 14.9148 14.659C15.5753 13.6705 15.9929 12.5451 16.1401 11.3741C16.2057 10.852 15.7729 10.4237 15.2466 10.4237H9.52918C9.0029 10.4237 8.57627 9.99705 8.57627 9.47077V3.7533Z" stroke="currentColor" stroke-width="1.82067"/><path d="M11.435 1.84748C11.435 1.3212 11.8638 0.887589 12.3847 0.962518C12.934 1.04153 13.4726 1.18898 13.9876 1.40232C14.7969 1.73754 15.5323 2.22887 16.1517 2.84828C16.7711 3.46768 17.2624 4.20302 17.5976 5.0123C17.811 5.52735 17.9584 6.06592 18.0374 6.61527C18.1124 7.13618 17.6787 7.56495 17.1525 7.56495L11.5303 7.56495C11.4777 7.56495 11.435 7.52228 11.435 7.46965V1.84748Z" stroke="currentColor" stroke-width="1.82067"/></svg>
            <span class="mk-pill-text" data-i18n="nav.tierlist"><?= te('nav.tierlist') ?></span>
          </a>
        </li>
        <li>
          <a class="mk-pill" href="<?= u('/trading') ?>">
            <svg viewBox="0 0 18 19" fill="none" aria-hidden="true"><path d="M6.17037 0.943433L4.48309 4.31799M11.8297 0.943433L13.517 4.31799M11.8297 9.4324L8.29262 13.2053L6.17037 11.4903M5.6697 17.9214H12.3304C14.2079 17.9214 15.7998 16.5408 16.0653 14.6821L17.0276 7.94613C17.2711 6.24146 15.9484 4.71631 14.2264 4.71631H3.77368C2.0517 4.71631 0.728943 6.24145 0.972468 7.94613L1.93474 14.6821C2.20027 16.5408 3.79212 17.9214 5.6697 17.9214Z" stroke="currentColor" stroke-width="1.88644" stroke-linecap="round" stroke-linejoin="round"/></svg>
            <span class="mk-pill-text" data-i18n="nav.trading"><?= te('nav.trading') ?></span>
          </a>
        </li>
        <li>
          <a class="mk-pill" href="<?= u('/calculator') ?>">
            <svg viewBox="0 0 19 19" fill="none" aria-hidden="true"><path d="M5.70001 8.55001V13.3M13.3 10.45V13.3M9.5 5.70001V13.3M4.75001 18.05H14.25C16.3487 18.05 18.05 16.3487 18.05 14.25V4.75001C18.05 2.65134 16.3487 0.950022 14.25 0.950022H4.75001C2.65134 0.950022 0.950022 2.65134 0.950022 4.75001V14.25C0.950022 16.3487 2.65134 18.05 4.75001 18.05Z" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>
            <span class="mk-pill-text" data-i18n="nav.calculator"><?= te('nav.calculator') ?></span>
          </a>
        </li>
        <li>
          <a class="mk-pill" href="<?= u('/stock') ?>">
            <svg viewBox="0 0 19 19" fill="none" aria-hidden="true"><path d="M2.4 7.6V16.1C2.4 17.15 3.25 18.05 4.3 18.05H14.7C15.75 18.05 16.6 17.15 16.6 16.1V7.6M7.15 18.05V13.3C7.15 12.25 8 11.4 9.05 11.4H9.95C11 11.4 11.85 12.25 11.85 13.3V18.05M0.95 5.7L2.6 1.9C2.85 1.3 3.45 0.95 4.1 0.95H14.9C15.55 0.95 16.15 1.3 16.4 1.9L18.05 5.7C18.05 7 16.95 8.1 15.65 8.1C14.3 8.1 13.25 7 13.25 5.7C13.25 7 12.15 8.1 10.85 8.1H8.15C6.85 8.1 5.75 7 5.75 5.7C5.75 7 4.7 8.1 3.35 8.1C2.05 8.1 0.95 7 0.95 5.7Z" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>
            <span class="mk-pill-text" data-i18n="nav.stock"><?= te('nav.stock') ?></span>
          </a>
        </li>
        <li>
          <a class="mk-pill" href="<?= u('/news') ?>">
            <svg viewBox="0 0 19 19" fill="none" aria-hidden="true"><path d="M18.05 9.50002C18.05 14.2221 14.222 18.05 9.49995 18.05M18.05 9.50002C18.05 4.77798 14.222 0.950013 9.49995 0.950013M18.05 9.50002C18.05 7.92601 14.222 6.65002 9.49995 6.65002C4.77792 6.65002 0.949949 7.92601 0.949949 9.50002M18.05 9.50002C18.05 11.074 14.222 12.35 9.49995 12.35C4.77792 12.35 0.949949 11.074 0.949949 9.50002M9.49995 18.05C4.77792 18.05 0.949949 14.2221 0.949949 9.50002M9.49995 18.05C11.074 18.05 12.35 14.2221 12.35 9.50002C12.35 4.77798 11.074 0.950013 9.49995 0.950013M9.49995 18.05C7.92594 18.05 6.64995 14.2221 6.64995 9.50002C6.64995 4.77798 7.92594 0.950013 9.49995 0.950013M0.949949 9.50002C0.949949 4.77798 4.77792 0.950013 9.49995 0.950013" stroke="currentColor" stroke-width="1.9"/></svg>
            <span class="mk-pill-text" data-i18n="nav.news"><?= te('nav.news') ?></span>
          </a>
        </li>
        <li>
          <a class="mk-pill" aria-disabled="true">
            <svg viewBox="0 0 19 19" fill="none" aria-hidden="true"><path d="M9.5 1.45L11.73 6.93L17.63 7.36L13.11 11.17L14.53 16.92L9.5 13.8L4.47 16.92L5.89 11.17L1.37 7.36L7.27 6.93L9.5 1.45Z" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>
            <span class="mk-pill-text" data-i18n="nav.event"><?= te('nav.event') ?></span>
          </a>
        </li>
        <li>
          <a class="mk-pill" href="<?= u('/ads') ?>">
            <svg viewBox="0 0 19 19" fill="none" aria-hidden="true"><path d="M5.6 6.9V12.1M5.6 12.1L6.75 16.55C6.98 17.43 7.77 18.05 8.68 18.05C9.98 18.05 10.93 16.82 10.6 15.56L10.1 13.65M2.95 6.9H5.6L12.85 3.05C13.88 2.5 15.1 3.25 15.1 4.4V14.6C15.1 15.75 13.88 16.5 12.85 15.95L5.6 12.1H2.95C1.85 12.1 0.95 11.2 0.95 10.1V8.9C0.95 7.8 1.85 6.9 2.95 6.9ZM17.45 7.3C18.18 8.65 18.18 10.35 17.45 11.7" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>
            <span class="mk-pill-text" data-i18n="nav.promote"><?= te('nav.promote') ?></span>
          </a>
        </li>
        <li>
          <a class="mk-pill" href="<?= u('/support') ?>">
            <svg viewBox="0 0 19 19" fill="none" aria-hidden="true"><path d="M1.9 10.45V9.5C1.9 5.3 5.3 1.9 9.5 1.9C13.7 1.9 17.1 5.3 17.1 9.5V10.45M16.15 15.2C16.15 16.78 14.88 18.05 13.3 18.05H10.45M4.75 11.4C4.75 10.88 4.33 10.45 3.8 10.45H2.85C1.8 10.45 0.95 11.3 0.95 12.35V13.3C0.95 14.35 1.8 15.2 2.85 15.2H3.8C4.33 15.2 4.75 14.78 4.75 14.25V11.4ZM14.25 11.4C14.25 10.88 14.68 10.45 15.2 10.45H16.15C17.2 10.45 18.05 11.3 18.05 12.35V13.3C18.05 14.35 17.2 15.2 16.15 15.2H15.2C14.68 15.2 14.25 14.78 14.25 14.25V11.4Z" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>
            <span class="mk-pill-text" data-i18n="nav.support"><?= te('nav.support') ?></span>
          </a>
        </li>
        <li class="mk-nav-lang"><?= i18n_lang_menu() ?></li>
      </ul>

      <a class="mk-promote" href="<?= u('/giveaways') ?>" data-i18n="nav.giveaways"><?= te('nav.giveaways') ?></a>

      <a class="mk-tg" href="https://t.me/theMaknemy" target="_blank" rel="noopener" aria-label="Telegram" title="Telegram">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" fill="currentColor" d="M21.4 3.7 2.9 10.9c-.9.4-.9 1.5 0 1.8l4.5 1.4 1.7 5.4c.2.6 1 .8 1.5.3l2.5-2.4 4.5 3.3c.6.4 1.4.1 1.6-.6l3.2-15.4c.2-.8-.4-1.3-1-1Zm-4.2 3.9-7.9 7 .5 3 .6-2.4 6.8-7.6Z"/></svg>
      </a>

      <a class="mk-chat" href="<?= u('/chat') ?>" data-i18n-label="nav.chat" aria-label="<?= ta('nav.chat') ?>">
        <svg viewBox="0 0 25 25" fill="none" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M12.0833 0C5.40989 0 0 5.40989 0 12.0833C0 14.2768 0.585445 16.3362 1.60861 18.1109C1.817 18.4723 1.85274 18.9124 1.67689 19.2907L0.645317 21.5102C0.0119158 22.7086 0.878898 24.1667 2.24942 24.1667H12.0833C18.7568 24.1667 24.1667 18.7568 24.1667 12.0833C24.1667 5.40989 18.7568 0 12.0833 0ZM8.45833 8.45833C7.79099 8.45833 7.25 8.99932 7.25 9.66667C7.25 10.334 7.79099 10.875 8.45833 10.875H10.875C11.5423 10.875 12.0833 10.334 12.0833 9.66667C12.0833 8.99932 11.5423 8.45833 10.875 8.45833H8.45833ZM8.45833 13.2917C7.79099 13.2917 7.25 13.8327 7.25 14.5C7.25 15.1673 7.79099 15.7083 8.45833 15.7083H15.7083C16.3757 15.7083 16.9167 15.1673 16.9167 14.5C16.9167 13.8327 16.3757 13.2917 15.7083 13.2917H8.45833Z" fill="currentColor"/></svg>
      </a>

      <button class="mk-avatar" type="button" aria-label="<?= ta('topbar.profile') ?>" data-soon data-i18n-title="topbar.soon" title="<?= ta('topbar.soon') ?>">
        <svg viewBox="0 0 34 34" fill="none" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M17.0003 2.83325C13.0883 2.83325 9.91699 6.00457 9.91699 9.91659C9.91699 13.8286 13.0883 16.9999 17.0003 16.9999C20.9123 16.9999 24.0837 13.8286 24.0837 9.91659C24.0837 6.00457 20.9123 2.83325 17.0003 2.83325Z" fill="currentColor"/><path fill-rule="evenodd" clip-rule="evenodd" d="M12.7503 18.4167C10.3947 18.4167 8.12945 19.4913 6.80192 21.109C6.12816 21.9301 5.65451 22.946 5.61326 24.072C5.57114 25.2218 5.98621 26.3442 6.8422 27.3234C8.92833 29.7099 12.2591 31.1667 17.0003 31.1667C21.7415 31.1667 25.0723 29.7099 27.1584 27.3234C28.0144 26.3442 28.4294 25.2218 28.3873 24.072C28.3461 22.946 27.8724 21.9301 27.1987 21.109C25.8711 19.4913 23.6058 18.4167 21.2503 18.4167H12.7503Z" fill="currentColor"/></svg>
      </button>
    </nav>

    <button class="mk-top-toggle" type="button" id="mkTopToggle"
            aria-expanded="false" aria-controls="mkTopBar"
            data-i18n-label="topbar.showNav" aria-label="<?= ta('topbar.showNav') ?>"
            data-i18n-title="topbar.showNav" title="<?= ta('topbar.showNav') ?>">
    </button>
  </header>

<?php if ($pfState === 'card'): ?>
  <svg class="tr-sprite" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="trGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#61B5E9"/><stop offset="1" stop-color="#2D4AED"/>
      </linearGradient>
    </defs>
    <symbol id="trIconUp" viewBox="0 0 26 25">
      <path d="M8.51699 1.50605e-10C7.71473 1.50605e-10 6.80749 0.0847873 5.9409 0.380955C0.716337 2.09147 -0.963377 7.68627 0.513224 12.2976L0.519428 12.3169L0.526232 12.3361C1.33984 14.6286 2.6507 16.709 4.35587 18.4202L4.36569 18.4301L4.37571 18.4397C6.80673 20.7773 9.45302 22.8156 12.3183 24.5843L12.9917 25L13.6696 24.5918C16.5412 22.8628 19.2383 20.7683 21.6402 18.4496L21.6477 18.4424L21.6551 18.435C23.375 16.7205 24.6859 14.6247 25.4876 12.33L25.4943 12.3109L25.5004 12.2915C26.949 7.69022 25.2777 2.08871 20.0892 0.403435C19.2398 0.120096 18.3633 1.50605e-10 17.5064 1.50605e-10C15.579 -1.27474e-05 14.1523 0.809219 13.0008 1.63401C11.8582 0.815494 10.422 1.50605e-10 8.51699 1.50605e-10Z" fill="currentColor"/>
    </symbol>
    <symbol id="trIconDown" viewBox="0 0 26 25">
      <g transform="translate(1 2)" fill="currentColor">
        <path class="rep-half-l" d="M7.17399 0C8.71856 0 9.89661 0.636125 10.841 1.29688L8.56071 5.40527C8.35441 5.77662 8.40446 6.23816 8.68669 6.55566L12.0177 10.3027C12.3498 10.6765 12.3548 11.2376 12.0295 11.6172L9.65641 14.3867C9.44084 14.6383 9.36427 14.9801 9.45134 15.2998L10.8849 20.5576C10.9214 20.6912 10.9859 20.8147 11.0724 20.9219L10.9435 21L10.3761 20.6514C7.96273 19.1656 5.73336 17.4529 3.68571 15.4893L3.6779 15.4814L3.66911 15.4736C2.23285 14.0362 1.12882 12.288 0.443524 10.3623L0.437665 10.3467L0.432782 10.3301C-0.810903 6.45664 0.60368 1.75727 5.00407 0.320312C5.73394 0.0715513 6.49829 1.28319e-05 7.17399 0Z"/>
        <path class="rep-half-r" d="M16.2886 1.26402e-10C17.0101 2.60137e-05 17.7482 0.100987 18.4634 0.338867C22.8337 1.75452 24.2422 6.4601 23.022 10.3252L23.0161 10.3418L23.0113 10.3574C22.336 12.2849 21.2313 14.0452 19.7827 15.4854L19.7769 15.4922L19.77 15.498C17.747 17.4457 15.4748 19.2049 13.0562 20.6572L12.4859 21L11.9185 20.6514C11.625 20.4707 11.3344 20.286 11.0464 20.0986C11.3346 20.2862 11.6258 20.4706 11.9195 20.6514L12.4859 21L12.6157 20.9219C12.5293 20.8147 12.4647 20.6912 12.4282 20.5576L10.9947 15.2998C10.9076 14.9801 10.9842 14.6383 11.1997 14.3867L13.5728 11.6172C13.8979 11.2376 13.8929 10.6764 13.5611 10.3027L10.231 6.55566C9.94876 6.23816 9.89773 5.77662 10.104 5.40527L12.3843 1.29785C12.4206 1.32326 12.4581 1.3476 12.4937 1.37305C13.4636 0.680251 14.6652 -1.07073e-05 16.2886 1.26402e-10Z"/>
      </g>
    </symbol>
    <symbol id="trIconSwap" viewBox="0 0 36 44">
      <path d="M6.6 2.2 33 10.6a1.5 1.5 0 0 1 0 2.8L6.6 21.8A1.5 1.5 0 0 1 4.6 20.4V3.6a1.5 1.5 0 0 1 2-1.4Z" fill="url(#trGrad)"/>
      <path d="M29.4 22.2 3 30.6a1.5 1.5 0 0 0 0 2.8l26.4 8.4a1.5 1.5 0 0 0 2-1.4V23.6a1.5 1.5 0 0 0-2-1.4Z" fill="url(#trGrad)"/>
    </symbol>
  </svg>
<?php endif; ?>

  <?= halloween_decor('profile', 'hw-decor hw-decor--column') ?>
  <main class="pf-page">
    <p class="pf-gate" id="pfGate" data-i18n="profile.login"<?php if ($pfState !== 'gate'): ?> hidden<?php endif; ?>><?= te('profile.login') ?></p>

<?php if ($pfState === 'missing'): ?>
    <p class="pf-gate" data-i18n="profile.missing"><?= te('profile.missing') ?></p>
<?php endif; ?>

<?php if ($pfState === 'card'): ?>
    <section class="pf-card" id="pfCard" aria-labelledby="pfNick">

      <div class="pf-avatar<?= $pfCard['avatar'] !== null ? ' has-photo' : '' ?>">
<?php if ($pfCard['avatar'] !== null): ?>
        <img id="pfAvatar" src="<?= htmlspecialchars($pfCard['avatar'], ENT_QUOTES, 'UTF-8') ?>" alt="" referrerpolicy="no-referrer" />
<?php endif; ?>
        <svg class="pf-avatar-empty" viewBox="0 0 34 34" fill="none" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M17.0003 2.83325C13.0883 2.83325 9.91699 6.00457 9.91699 9.91659C9.91699 13.8286 13.0883 16.9999 17.0003 16.9999C20.9123 16.9999 24.0837 13.8286 24.0837 9.91659C24.0837 6.00457 20.9123 2.83325 17.0003 2.83325Z" fill="currentColor"/><path fill-rule="evenodd" clip-rule="evenodd" d="M12.7503 18.4167C10.3947 18.4167 8.12945 19.4913 6.80192 21.109C6.12816 21.9301 5.65451 22.946 5.61326 24.072C5.57114 25.2218 5.98621 26.3442 6.8422 27.3234C8.92833 29.7099 12.2591 31.1667 17.0003 31.1667C21.7415 31.1667 25.0723 29.7099 27.1584 27.3234C28.0144 26.3442 28.4294 25.2218 28.3873 24.072C28.3461 22.946 27.8724 21.9301 27.1987 21.109C25.8711 19.4913 23.6058 18.4167 21.2503 18.4167H12.7503Z" fill="currentColor"/></svg>
      </div>
<?php if ($pfSkin === 'kitty'): ?>
      <span class="pf-hat" aria-hidden="true"></span>
<?php endif; ?>
<?php if ($pfSkin === 'kitsune'): ?>
      <div class="pf-kit" aria-hidden="true">
        <span class="pf-kit-dust"></span>
        <span class="pf-kit-galaxy"></span>
        <span class="pf-kit-far"></span>
        <span class="pf-kit-moon"></span>
        <svg class="pf-kit-sky" viewBox="0 0 320 132" focusable="false">
          <g class="pf-kit-glow" fill="none" stroke="#3d8bff" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" opacity=".3">
            <path class="pf-kit-k" d="M24 16 22 66 26 114M74 14 50 40 22 66 54 90 78 116"/>
            <path class="pf-kit-i" d="M118 18 116 68 120 114 146 66 172 16 174 66 170 116"/>
            <path class="pf-kit-t" d="M214 18 256 14 298 20M256 14 257 64 255 116"/>
          </g>
          <g class="pf-kit-lines" fill="none" stroke="#b5dcff" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round">
            <path class="pf-kit-k" d="M24 16 22 66 26 114M74 14 50 40 22 66 54 90 78 116"/>
            <path class="pf-kit-i" d="M118 18 116 68 120 114 146 66 172 16 174 66 170 116"/>
            <path class="pf-kit-t" d="M214 18 256 14 298 20M256 14 257 64 255 116"/>
          </g>
          <g class="pf-kit-stars pf-kit-k">
            <image href="assets/kitsune/star4.webp" x="14" y="6" width="20" height="20"/>
            <image href="assets/kitsune/star4.webp" x="8" y="52" width="28" height="28"/>
            <image href="assets/kitsune/star4.webp" x="16" y="104" width="20" height="20"/>
            <image href="assets/kitsune/star4.webp" x="63" y="3" width="22" height="22"/>
            <image href="assets/kitsune/star4.webp" x="42.5" y="32.5" width="15" height="15"/>
            <image href="assets/kitsune/star4.webp" x="46.5" y="82.5" width="15" height="15"/>
            <image href="assets/kitsune/star4.webp" x="67" y="105" width="22" height="22"/>
          </g>
          <g class="pf-kit-stars pf-kit-i">
            <image href="assets/kitsune/star4.webp" x="107" y="7" width="22" height="22"/>
            <image href="assets/kitsune/star4.webp" x="108.5" y="60.5" width="15" height="15"/>
            <image href="assets/kitsune/star4.webp" x="107.5" y="101.5" width="25" height="25"/>
            <image href="assets/kitsune/star4.webp" x="137" y="57" width="18" height="18"/>
            <image href="assets/kitsune/star4.webp" x="159.5" y="3.5" width="25" height="25"/>
            <image href="assets/kitsune/star4.webp" x="166.5" y="58.5" width="15" height="15"/>
            <image href="assets/kitsune/star4.webp" x="159" y="105" width="22" height="22"/>
          </g>
          <g class="pf-kit-stars pf-kit-t">
            <image href="assets/kitsune/star4.webp" x="204" y="8" width="20" height="20"/>
            <image href="assets/kitsune/star4.webp" x="242" y="0" width="28" height="28"/>
            <image href="assets/kitsune/star4.webp" x="288" y="10" width="20" height="20"/>
            <image href="assets/kitsune/star4.webp" x="249.5" y="56.5" width="15" height="15"/>
            <image href="assets/kitsune/star4.webp" x="244" y="105" width="22" height="22"/>
          </g>
        </svg>
        <span class="pf-kit-jungle"></span>
        <span class="pf-kit-aura"></span>
        <img class="pf-kit-him" src="assets/kitsune/him-kitsune.webp" alt="" />
        <span class="pf-kit-glint"></span>
      </div>
<?php endif; ?>

<?php if ($pfSelf): ?>
      <nav class="pf-menu<?= $pfBlocks ? ' has-blocks' : '' ?>" data-i18n-label="profile.menuLabel" aria-label="<?= ta('profile.menuLabel') ?>">
        <button class="pf-menu-toggle" type="button" id="pfMenuToggle"
                aria-expanded="true" aria-controls="pfMenuList"
                aria-label="Свернуть меню профиля" title="Свернуть меню профиля">
          <span></span><span></span><span></span>
        </button>
        <ul class="pf-menu-list" id="pfMenuList">
          <li><a class="pf-menu-item" href="<?= u('/chat') ?>" data-i18n="profile.menuChats"><?= te('profile.menuChats') ?></a></li>
<?php if ($pfBlocks): ?>
          <li><button class="pf-menu-item" type="button" id="pfBlocksOpen" aria-haspopup="dialog" aria-expanded="false" aria-controls="pfBlocks" data-i18n="profile.menuBlocks"><?= te('profile.menuBlocks') ?></button></li>
<?php endif; ?>
          <li><a class="pf-menu-item" href="<?= u('/support') ?>" data-i18n="profile.menuHelp"><?= te('profile.menuHelp') ?></a></li>
          <li><button class="pf-menu-item" type="button" id="pfLogout" data-i18n="profile.menuLogout"><?= te('profile.menuLogout') ?></button></li>
          <li><button class="pf-menu-item" type="button" id="pfSwitch" data-i18n="profile.menuSwitch"><?= te('profile.menuSwitch') ?></button></li>
          <li class="pf-menu-danger"><button class="pf-menu-item" type="button" data-soon data-i18n-title="topbar.soon" title="<?= ta('topbar.soon') ?>" data-i18n="profile.menuDelete"><?= te('profile.menuDelete') ?></button></li>
        </ul>
      </nav>
<?php endif; ?>

      <h1 class="pf-nick" id="pfNick"><?= htmlspecialchars($pfNick, ENT_QUOTES, 'UTF-8') ?><?php if ($pfLogo !== null): ?><span class="nx-nick-badge" tabindex="0" role="img" data-tip="<?= $pfLogoKey ?>" data-i18n-label="<?= $pfLogoKey ?>" aria-label="<?= ta($pfLogoKey) ?>"><img class="pf-nick-logo" src="<?= $pfLogo['src'] ?>" alt="" /></span><?php endif; ?></h1>
<?php if ($pfTitleMain !== null): ?>
      <p class="nx-titles pf-titles" id="pfTitleMain"><?= hunt_title_chip($pfTitleMain, i18n_lang()) ?></p>
<?php endif; ?>
<?php if ($pfCard['handle'] !== null): ?>
      <p class="pf-handle" id="pfHandle"><?= htmlspecialchars($pfCard['handle'], ENT_QUOTES, 'UTF-8') ?></p>
<?php endif; ?>

<?php if (!$pfSelf): ?>
      <p class="pf-write">
        <a class="pf-write-link" href="<?= u('/chat') ?>?to=<?= htmlspecialchars($pfWho, ENT_QUOTES, 'UTF-8') ?>"
           data-i18n="profile.write"><?= te('profile.write') ?></a>
<?php if ($pfBlock !== null): ?>
        <button class="pf-block-btn" type="button" id="pfBlock"
                data-user="<?= htmlspecialchars($pfWho, ENT_QUOTES, 'UTF-8') ?>"
                data-nick="<?= htmlspecialchars($pfNick, ENT_QUOTES, 'UTF-8') ?>"
                data-blocked="<?= $pfBlock ? 'true' : 'false' ?>"
                data-i18n="<?= $pfBlockKey ?>"><?= te($pfBlockKey) ?></button>
<?php endif; ?>
      </p>
<?php endif; ?>

      <div class="pf-meta">
        <div class="pf-status" id="pfStatus" role="img"
             data-state="<?= htmlspecialchars($pfCard['status'], ENT_QUOTES, 'UTF-8') ?>"
             data-i18n-label="<?= $pfStatusKey ?>"
             aria-label="<?= ta($pfStatusKey) ?>">
          <i data-state="online"></i><i data-state="offline"></i>
        </div>
<?php if ($pfTg !== null): ?>
        <button class="pf-bell" type="button" id="pfBell"
                aria-expanded="false" aria-controls="pfNotify"
                data-on="<?= $pfTg['linked'] ? 'true' : 'false' ?>"
                data-i18n-label="chat.notify" aria-label="<?= ta('chat.notify') ?>"
                data-i18n-title="chat.notify" title="<?= ta('chat.notify') ?>">
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 10a6 6 0 1 1 12 0c0 3.2.8 5.1 1.6 6.2.4.5 0 1.3-.6 1.3H5c-.6 0-1-.8-.6-1.3C5.2 15.1 6 13.2 6 10Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9.8 20.2a2.4 2.4 0 0 0 4.4 0" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
        </button>
<?php endif; ?>

        <p class="pf-react">
          <span class="pf-react-item">
            <svg viewBox="0 0 26 25" aria-hidden="true"><use href="#trIconUp"/></svg>
            <b id="pfLikes"><?= (int)$pfCard['likes'] ?></b>
            <span class="pf-sr-only" data-i18n="profile.likes"><?= te('profile.likes') ?></span>
          </span>
          <span class="pf-react-item">
            <svg viewBox="0 0 26 25" aria-hidden="true"><use href="#trIconDown"/></svg>
            <b id="pfDislikes"><?= (int)$pfCard['dislikes'] ?></b>
            <span class="pf-sr-only" data-i18n="profile.dislikes"><?= te('profile.dislikes') ?></span>
          </span>
        </p>
      </div>

<?php if ($pfTg !== null): ?>
      <div class="pf-notify" id="pfNotify" hidden
           data-linked="<?= $pfTg['linked'] ? '1' : '0' ?>"
           data-name="<?= htmlspecialchars($pfTg['name'], ENT_QUOTES, 'UTF-8') ?>"
           data-mod="<?= $pfTg['mod'] ? '1' : '0' ?>">
        <p class="pf-notify-title" data-i18n="chat.notify"><?= te('chat.notify') ?></p>
        <p class="pf-notify-text" id="pfNotifyText" role="status" aria-live="polite"><?= htmlspecialchars($pfTgText, ENT_QUOTES, 'UTF-8') ?></p>
        <div class="pf-notify-actions">
          <a class="pf-notify-go" id="pfNotifyGo" href="https://t.me/" target="_blank" rel="noopener"<?= $pfTg['linked'] ? ' hidden' : '' ?> data-i18n="chat.notifyConnect"><?= te('chat.notifyConnect') ?></a>
          <button class="pf-notify-off" id="pfNotifyOff" type="button"<?= $pfTg['linked'] ? '' : ' hidden' ?> data-i18n="chat.notifyOff"><?= te('chat.notifyOff') ?></button>
        </div>
<?php if ($pfTg['prefs'] !== null): ?>
        <div class="pf-notify-prefs" role="group" aria-labelledby="pfNotifyTopics">
          <p class="pf-notify-sub" id="pfNotifyTopics" data-i18n="profile.notifyTopics"><?= te('profile.notifyTopics') ?></p>
          <label class="pf-check">
            <input type="checkbox" role="switch" data-topic="prices"<?= $pfTg['prefs']['prices'] ? ' checked' : '' ?> />
            <span data-i18n="profile.notifyPrices"><?= te('profile.notifyPrices') ?></span>
          </label>
          <label class="pf-check">
            <input type="checkbox" role="switch" data-topic="news"<?= $pfTg['prefs']['news'] ? ' checked' : '' ?> />
            <span data-i18n="profile.notifyNews"><?= te('profile.notifyNews') ?></span>
          </label>
          <p class="pf-notify-err" id="pfNotifyErr" role="alert" hidden></p>
        </div>
<?php endif; ?>
      </div>
<?php endif; ?>
<?php if ($pfPanel !== ''): ?>
      <a class="pf-panel" href="<?= $pfPanel === 'admin' ? '/admin' : '/admin/support' ?>">
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2.5 4.5 5.4v5.9c0 4.7 3.2 8.9 7.5 10.2 4.3-1.3 7.5-5.5 7.5-10.2V5.4L12 2.5Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="m8.6 12 2.4 2.4 4.4-4.6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        <span data-i18n="<?= $pfPanel === 'admin' ? 'user.admin' : 'user.support' ?>"><?= te($pfPanel === 'admin' ? 'user.admin' : 'user.support') ?></span>
      </a>
<?php endif; ?>

      <figure class="pf-chart" id="pfChart" aria-labelledby="pfChartTitle"
              data-profile="<?= htmlspecialchars($pfWho, ENT_QUOTES, 'UTF-8') ?>"<?= $pfSelf ? '' : ' data-peer="1"' ?>>
        <figcaption class="pf-chart-head">
          <span class="pf-chart-title" id="pfChartTitle" data-i18n="profile.chartTitle"><?= te('profile.chartTitle') ?></span>

          <span class="pf-chart-legend">
            <span class="pf-legend pf-legend-ok" data-i18n="profile.chartOk"><?= te('profile.chartOk') ?></span>
            <span class="pf-legend pf-legend-no" data-i18n="profile.chartFail"><?= te('profile.chartFail') ?></span>
          </span>

          <label class="pf-chart-month">
            <span class="pf-sr-only" data-i18n="profile.chartMonth"><?= te('profile.chartMonth') ?></span>
            <select id="pfMonth" class="pf-chart-month-select"></select>
          </label>
        </figcaption>

        <div class="pf-plot-wrap">
          <div class="pf-plot" id="pfPlot" tabindex="0"
               data-i18n-label="profile.chartHint"
               aria-label="<?= ta('profile.chartHint') ?>"></div>
          <p class="pf-chart-empty" id="pfChartEmpty" hidden></p>
        </div>

        <p class="pf-chart-readout" id="pfReadout" role="status" aria-live="polite" hidden></p>

<?php if ($pfSelf): ?>
        <div class="pf-bar-row">
          <span class="pf-bar-label" data-i18n="profile.chartSum"><?= te('profile.chartSum') ?></span>
          <span class="pf-bar-now" id="pfBarNow">0</span>
          <div class="pf-bar" role="presentation"><i class="pf-bar-fill" id="pfBarFill"></i></div>
          <span class="pf-bar-max" id="pfBarMax">0</span>
        </div>
<?php endif; ?>

        <table class="pf-sr-only" id="pfChartTable"></table>
      </figure>

<?php if ($pfTitles): ?>
      <h2 class="pf-tl-title" id="pfTlTitle" data-i18n="profile.titlesTitle"><?= te('profile.titlesTitle') ?></h2>
      <div class="pf-tl" id="pfTitles">
<?php if ($pfTitlePick): ?>
        <p class="pf-tl-hint" data-i18n="profile.titlesHint"><?= te('profile.titlesHint') ?></p>
<?php endif; ?>
        <ul class="pf-tl-list" aria-labelledby="pfTlTitle">
<?php foreach ($pfTitles as $pfT): ?>
          <li class="pf-tl-row">
<?php if ($pfTitlePick): ?>
            <button class="pf-tl-item" type="button" data-kind="<?= $pfT['kind'] ?>" aria-pressed="<?= $pfT['main'] ? 'true' : 'false' ?>"><span class="nx-titles"><?= hunt_title_chip($pfT, i18n_lang()) ?></span><span class="pf-tl-mark" data-i18n="profile.titlesMain"><?= te('profile.titlesMain') ?></span></button>
<?php else: ?>
            <span class="pf-tl-item"><span class="nx-titles"><?= hunt_title_chip($pfT, i18n_lang()) ?></span></span>
<?php endif; ?>
          </li>
<?php endforeach; ?>
        </ul>
<?php if ($pfTitlePick): ?>
        <p class="pf-tl-status" id="pfTlStatus" role="status" aria-live="polite"></p>
<?php endif; ?>
      </div>
<?php endif; ?>

      <h2 class="pf-about-title" data-i18n="<?= $pfSelf ? 'profile.aboutTitle' : 'profile.aboutTitlePeer' ?>"><?= te($pfSelf ? 'profile.aboutTitle' : 'profile.aboutTitlePeer') ?></h2>
      <div class="pf-about">
<?php if ($pfSelf): ?>
        <label class="pf-sr-only" for="pfAboutInput" data-i18n="profile.aboutTitle"><?= te('profile.aboutTitle') ?></label>
        <textarea class="pf-about-input" id="pfAboutInput" rows="2"
                  data-i18n-placeholder="profile.aboutEmpty"
                  placeholder="<?= ta('profile.aboutEmpty') ?>"><?= htmlspecialchars((string)$pfCard['about'], ENT_QUOTES, 'UTF-8') ?></textarea>
        <p class="pf-about-foot">
          <span class="pf-about-status" id="pfAboutStatus" role="status" aria-live="polite"></span>
          <span class="pf-about-count" id="pfAboutCount">0 / 280</span>
          <button class="pf-about-save" type="button" id="pfAboutSave" data-i18n="profile.aboutSave" disabled><?= te('profile.aboutSave') ?></button>
        </p>
<?php elseif ($pfCard['about'] !== null): ?>
        <p class="pf-about-text"><?= htmlspecialchars($pfCard['about'], ENT_QUOTES, 'UTF-8') ?></p>
<?php else: ?>
        <p class="pf-about-text pf-about-none" data-i18n="profile.aboutNone"><?= te('profile.aboutNone') ?></p>
<?php endif; ?>
      </div>

      <dl class="pf-stats">
        <div class="pf-stat">
          <dt data-i18n="profile.statDeals"><?= te('profile.statDeals') ?></dt>
          <dd id="pfStatDeals">0</dd>
        </div>
        <div class="pf-stat">
          <dt data-i18n="profile.statCreated"><?= te('profile.statCreated') ?></dt>
          <dd id="pfStatCreated">0</dd>
        </div>
        <div class="pf-stat">
          <dt data-i18n="profile.statCancelled"><?= te('profile.statCancelled') ?></dt>
          <dd id="pfStatCancelled">0</dd>
        </div>
      </dl>

      <p class="pf-stats-note" data-i18n="<?= $pfSelf ? 'profile.statsNote' : 'profile.statsNotePeer' ?>"><?= te($pfSelf ? 'profile.statsNote' : 'profile.statsNotePeer') ?></p>
    </section>

<?php if ($pfOwner): ?>
    <section class="pf-owner" aria-labelledby="pfOwnerTitle">
      <h2 class="pf-owner-title" id="pfOwnerTitle" data-i18n="profile.ownerTitle"><?= te('profile.ownerTitle') ?></h2>
      <div class="pf-owner-body">
        <p data-i18n="profile.ownerP1"><?= te('profile.ownerP1') ?></p>
        <p data-i18n="profile.ownerP2"><?= te('profile.ownerP2') ?></p>
        <p data-i18n="profile.ownerP3"><?= te('profile.ownerP3') ?></p>
        <ul class="pf-owner-list">
          <li data-i18n="profile.ownerList1"><?= te('profile.ownerList1') ?></li>
          <li data-i18n="profile.ownerList2"><?= te('profile.ownerList2') ?></li>
          <li data-i18n="profile.ownerList3"><?= te('profile.ownerList3') ?></li>
          <li data-i18n="profile.ownerList4"><?= te('profile.ownerList4') ?></li>
          <li data-i18n="profile.ownerList5"><?= te('profile.ownerList5') ?></li>
          <li data-i18n="profile.ownerList6"><?= te('profile.ownerList6') ?></li>
        </ul>
        <p data-i18n="profile.ownerP4"><?= te('profile.ownerP4') ?></p>
        <p data-i18n="profile.ownerP5"><?= te('profile.ownerP5') ?></p>
      </div>

      <div class="pf-owner-social">
        <h3 class="pf-owner-social-title" data-i18n="profile.ownerSocial"><?= te('profile.ownerSocial') ?></h3>
        <ul class="pf-owner-links">
          <li>
            <a class="pf-owner-link" href="https://youtube.com/@maknemy" target="_blank" rel="noopener">
              <svg class="pf-owner-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="2" y="5" width="20" height="14" rx="4" stroke="currentColor" stroke-width="1.7"/>
                <path d="M10 9v6l5.2-3L10 9Z" fill="currentColor"/>
              </svg>
              <span data-i18n="profile.ownerYoutube"><?= te('profile.ownerYoutube') ?></span>
            </a>
          </li>
          <li>
            <a class="pf-owner-link" href="https://www.tiktok.com/@maknemy" target="_blank" rel="noopener">
              <svg class="pf-owner-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
                <path d="M14 3c.4 2.6 2.1 4.4 4.5 4.7" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
              </svg>
              <span data-i18n="profile.ownerTiktok"><?= te('profile.ownerTiktok') ?></span>
            </a>
          </li>
          <li>
            <a class="pf-owner-link" href="https://www.twitch.tv/maknemy" target="_blank" rel="noopener">
              <svg class="pf-owner-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M3 3h18v11l-4 4h-4l-3 3v-3H3V3Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
                <path d="M10 8v5M15 8v5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
              </svg>
              <span data-i18n="profile.ownerTwitch"><?= te('profile.ownerTwitch') ?></span>
            </a>
          </li>
          <li>
            <a class="pf-owner-link" href="https://x.com/mksvtn" target="_blank" rel="noopener">
              <svg class="pf-owner-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M4 4l16 16M20 4 4 20" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
              </svg>
              <span data-i18n="profile.ownerX"><?= te('profile.ownerX') ?></span>
            </a>
          </li>
          <li>
            <a class="pf-owner-link" href="https://t.me/maknemy" target="_blank" rel="noopener">
              <svg class="pf-owner-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M21 3 2 10.5l6.2 2.2M21 3l-3.3 17-6.5-5M21 3 8.2 12.7m0 0v5.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
              <span data-i18n="profile.ownerTg1"><?= te('profile.ownerTg1') ?></span>
            </a>
          </li>
          <li>
            <a class="pf-owner-link" href="https://t.me/mksvtn" target="_blank" rel="noopener">
              <svg class="pf-owner-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M21 3 2 10.5l6.2 2.2M21 3l-3.3 17-6.5-5M21 3 8.2 12.7m0 0v5.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
              <span data-i18n="profile.ownerTg2"><?= te('profile.ownerTg2') ?></span>
            </a>
          </li>
        </ul>

        <h3 class="pf-owner-social-title" data-i18n="profile.ownerTgTitle"><?= te('profile.ownerTgTitle') ?></h3>
        <ul class="pf-owner-links">
          <li>
            <a class="pf-owner-link" href="https://t.me/theMaknemy" target="_blank" rel="noopener">
              <svg class="pf-owner-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M21 3 2 10.5l6.2 2.2M21 3l-3.3 17-6.5-5M21 3 8.2 12.7m0 0v5.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
              <span data-i18n="profile.ownerTgMain"><?= te('profile.ownerTgMain') ?></span>
            </a>
          </li>
          <li>
            <a class="pf-owner-link" href="https://t.me/bftierlist" target="_blank" rel="noopener">
              <svg class="pf-owner-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M21 3 2 10.5l6.2 2.2M21 3l-3.3 17-6.5-5M21 3 8.2 12.7m0 0v5.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
              <span data-i18n="profile.ownerTgTierlist"><?= te('profile.ownerTgTierlist') ?></span>
            </a>
          </li>
          <li>
            <a class="pf-owner-link" href="https://t.me/mksvtnchat" target="_blank" rel="noopener">
              <svg class="pf-owner-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M21 3 2 10.5l6.2 2.2M21 3l-3.3 17-6.5-5M21 3 8.2 12.7m0 0v5.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
              <span data-i18n="profile.ownerTgChat"><?= te('profile.ownerTgChat') ?></span>
            </a>
          </li>
        </ul>
      </div>
    </section>
<?php endif; ?>

<?php if ($pfSelf): ?>
    <section class="pf-trades" aria-labelledby="pfTradesTitle">
      <div class="pf-trades-head">
        <h2 class="pf-trades-title" id="pfTradesTitle" data-i18n="profile.tradesTitle"><?= te('profile.tradesTitle') ?></h2>
        <a class="tr-tool pf-trades-new" href="<?= u('/trading/new') ?>" data-i18n="trade.toolCreate"><?= te('trade.toolCreate') ?></a>
      </div>
      <p class="pf-trades-quota" id="pfTradesQuota" hidden></p>
      <p class="tr-state" id="pfTradesState" role="status" aria-live="polite"></p>
      <ol class="tr-feed" id="pfTrades" aria-labelledby="pfTradesTitle"></ol>
    </section>
<?php else: ?>
    <section class="pf-trades" aria-labelledby="pfTradesTitle">
      <div class="pf-trades-head">
        <h2 class="pf-trades-title" id="pfTradesTitle" data-i18n="profile.tradesPeerTitle"><?= te('profile.tradesPeerTitle') ?></h2>
      </div>
      <p class="tr-state" id="pfTradesState" role="status" aria-live="polite"></p>
      <ol class="tr-feed" id="pfTrades" data-user="<?= htmlspecialchars($pfWho, ENT_QUOTES, 'UTF-8') ?>" aria-labelledby="pfTradesTitle"></ol>
    </section>
<?php endif; ?>
<?php endif; ?>
<?php if ($pfBlocks): ?>
    <div class="pf-blocks" id="pfBlocks" hidden>
      <section class="pf-blocks-box" role="dialog" aria-modal="true" aria-labelledby="pfBlocksTitle">
        <div class="pf-blocks-head">
          <h2 class="pf-blocks-title" id="pfBlocksTitle" data-i18n="profile.blocksTitle"><?= te('profile.blocksTitle') ?></h2>
          <button class="pf-blocks-close" type="button" id="pfBlocksClose"
                  data-i18n-label="profile.blocksClose" aria-label="<?= ta('profile.blocksClose') ?>"
                  data-i18n-title="profile.blocksClose" title="<?= ta('profile.blocksClose') ?>">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>
          </button>
        </div>
        <p class="pf-blocks-note" data-i18n="profile.blocksNote"><?= te('profile.blocksNote') ?></p>
        <p class="pf-blocks-state" id="pfBlocksState" role="status" aria-live="polite" hidden></p>
        <ul class="pf-blocks-list" id="pfBlocksList"></ul>
      </section>
    </div>
<?php endif; ?>
  </main>

  <footer class="mk-foot">
    <img class="mk-foot-mark" src="assets/design/logo-mk-square.png" alt="MAKNEMY" />
    <ul class="mk-foot-roles">
      <li><span data-i18n="site.footAuthor"><?= te('site.footAuthor') ?></span><span class="mk-foot-nick">MKSVTN</span></li>
      <li><span data-i18n="site.footDesigner"><?= te('site.footDesigner') ?></span><span class="mk-foot-nick">DANIKTOR</span></li>
      <li><span data-i18n="site.footAnalyst"><?= te('site.footAnalyst') ?></span><span class="mk-foot-nick">GLH</span></li>
      <li><span data-i18n="site.footAnalystAide"><?= te('site.footAnalystAide') ?></span><span class="mk-foot-nick" data-i18n="site.footHiring"><?= te('site.footHiring') ?></span></li>
      <li><span data-i18n="site.footCoder"><?= te('site.footCoder') ?></span><span class="mk-foot-nick">The Fool</span></li>
    </ul>
    <p class="mk-foot-tagline" data-i18n="site.footTagline"><?= te('site.footTagline') ?></p>
  </footer>

  <?= i18n_dict_tag() ?>
  <script src="js/i18n.js?v=84" fetchpriority="high"></script>
  <script src="js/hunt-bar.js?v=2" fetchpriority="high"></script>
  <script src="js/profile-page.js?v=11" defer></script>
  <script src="js/profile-chart.js?v=5" defer></script>
<?php if ($pfTg !== null): ?>
  <script src="js/profile-notify.js?v=2" defer></script>
<?php endif; ?>
<?php if ($pfState === 'card'): ?>
  <script src="js/calc.js?v=9" defer></script>
  <script src="js/trade-cards.js?v=10" defer></script>
  <script src="js/profile-trades.js?v=6" defer></script>
<?php endif; ?>
  <script src="js/news-blocks.js?v=4" fetchpriority="high"></script>
  <script src="js/giveaway.js?v=19" fetchpriority="high"></script>
  <script src="js/giveaway-pop.js?v=1" fetchpriority="high"></script>
</body>
</html>
