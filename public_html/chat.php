<?php
require_once __DIR__ . '/api/_bootstrap.php';
require_once __DIR__ . '/api/lib/metrika.php';

// Чаты — /chat (Figma «трейдинг чат», node 244:5707).
//
// Разметка ниже — каркас: список диалогов, пузыри сообщений и форму отзыва
// наполняет js/chat-page.js по ответу /api/chat.php. Кто пишет — берётся из
// сессии Roblox, той же, что у api/session.php.
//
// Не вошедшему страница предлагает войти, а не делает вид, что переписки нет.
// Пока таблиц чата нет (миграция docs/migrations/2026-09-09-chat.sql не
// запущена) — тоже честное пустое состояние, а не 500.
//
// noindex, nofollow: переписка приватная, индексировать её нельзя, и ходить
// по ссылкам из неё поисковику незачем. В sitemap.xml её нет.
header('Cache-Control: no-cache, must-revalidate');
?>
<!DOCTYPE html>
<html lang="<?= i18n_lang() ?>">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="dark" />

<base href="/" />

<title><?= te('meta.chat.title') ?></title>
<meta name="description" content="<?= ta('meta.chat.desc') ?>" />
<link rel="canonical" href="<?= i18n_url('/chat') ?>" />
<meta name="robots" content="noindex, nofollow" />




<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />
<link rel="icon" type="image/png" href="/assets/favicon.png?v=2" sizes="256x256" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />

<?php if (HALLOWEEN): ?><link rel="stylesheet" href="css/hw/base.css?v=16" /><?php else: ?><link rel="stylesheet" href="css/base.css?v=16" /><?php endif; ?>

<?php if (HALLOWEEN): ?><link rel="stylesheet" href="css/hw/topbar.css?v=32" /><?php else: ?><link rel="stylesheet" href="css/topbar.css?v=32" /><?php endif; ?>

<script src="js/auth.js?v=2" fetchpriority="high"></script>
<script src="js/protect.js?v=3" fetchpriority="high"></script>
<script src="js/topbar.js?v=32" defer fetchpriority="high"></script>

<?php if (HALLOWEEN): ?><link rel="stylesheet" href="css/hw/design-page.css?v=43" /><?php else: ?><link rel="stylesheet" href="css/design-page.css?v=43" /><?php endif; ?>
<?php if (HALLOWEEN): ?><link rel="stylesheet" href="css/hw/chat.css?v=14" /><?php else: ?><link rel="stylesheet" href="css/chat.css?v=14" /><?php endif; ?>
<?php if (HALLOWEEN): ?><link rel="stylesheet" href="css/halloween.css?v=4" /><?php endif; ?>
<link rel="stylesheet" href="css/hunt.css?v=9" />



<?php if (HALLOWEEN): ?><link rel="stylesheet" href="css/hw/giveaway.css?v=9" /><?php else: ?><link rel="stylesheet" href="css/giveaway.css?v=9" /><?php endif; ?>
<link rel="stylesheet" href="css/chat-kitty.css?v=1" />
<link rel="stylesheet" href="css/chat-ice.css?v=1" />
<link rel="stylesheet" href="css/chat-kitsune.css?v=1" />
<?php echo metrika_counter_html(); ?>
</head>
<body>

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

      <a class="mk-chat" href="<?= u('/chat') ?>" data-i18n-label="nav.chat" aria-label="<?= ta('nav.chat') ?>" aria-current="page">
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

  <?= halloween_decor('chat') ?>
  <main class="ct-page">
    <p class="ct-gate" id="ctGate" hidden></p>

    <div class="ct-shell" id="ctShell" hidden>
      <aside class="ct-rail" id="ctRail" aria-labelledby="ctRailTitle">
        <h2 class="ct-sr-only" id="ctRailTitle" data-i18n="chat.threads"><?= te('chat.threads') ?></h2>
        <ul class="ct-list" id="ctList" role="tablist" aria-orientation="vertical"></ul>
        <p class="ct-rail-empty" id="ctRailEmpty" hidden></p>
      </aside>

      <section class="ct-room" id="ctRoom" role="tabpanel" aria-labelledby="ctRoomTitle">
        <div class="ct-room-head">
          <button class="ct-rail-toggle" type="button" id="ctRailToggle"
                  aria-expanded="false" aria-controls="ctList"
                  data-i18n-label="chat.showList" aria-label="<?= ta('chat.showList') ?>">
            <span></span><span></span><span></span>
          </button>
          <h1 class="ct-room-title" id="ctRoomTitle" data-i18n="chat.title"><?= te('chat.title') ?></h1>

          <button class="ct-block" type="button" id="ctBlock" hidden data-blocked="false"
                  data-i18n-label="chat.block" aria-label="<?= ta('chat.block') ?>"
                  data-i18n-title="chat.block" title="<?= ta('chat.block') ?>">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="9.5" cy="8" r="3.7" stroke="currentColor" stroke-width="2"/><path d="M3 19.8c.5-3.4 3.1-5.7 6.5-5.7.9 0 1.7.1 2.5.4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="17.4" cy="16.6" r="4.1" stroke="currentColor" stroke-width="2"/><path d="m14.5 19.5 5.8-5.8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
          </button>

          <button class="ct-del" type="button" id="ctDelete" hidden
                  data-i18n-label="chat.delete" aria-label="<?= ta('chat.delete') ?>"
                  data-i18n-title="chat.delete" title="<?= ta('chat.delete') ?>">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 6.5h16M9.5 6.5V4.8c0-.7.6-1.3 1.3-1.3h2.4c.7 0 1.3.6 1.3 1.3v1.7M6.2 6.5l.9 12.1c.1 1.1 1 1.9 2 1.9h5.8c1.1 0 1.9-.8 2-1.9l.9-12.1M10.2 10.5v6M13.8 10.5v6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>

          <div class="ct-ban" id="ctBan" hidden>
            <button class="ct-ban-btn" type="button" id="ctBanBtn"
                    aria-expanded="false" aria-controls="ctBanPanel"
                    data-i18n-label="chat.ban" aria-label="<?= ta('chat.ban') ?>"
                    data-i18n-title="chat.ban" title="<?= ta('chat.ban') ?>">
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="8.6" stroke="currentColor" stroke-width="2"/><path d="M5.9 5.9 18.1 18.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
            </button>

            <form class="ct-notify-panel ct-ban-panel" id="ctBanPanel" hidden>
              <p class="ct-notify-text" id="ctBanText" role="status" aria-live="polite"></p>
              <div class="ct-ban-fields" id="ctBanFields" hidden>
                <label class="ct-sr-only" for="ctBanTerm" data-i18n="chat.banTerm"><?= te('chat.banTerm') ?></label>
                <select class="ct-ban-term" id="ctBanTerm">
                  <option value="1d" data-i18n="chat.banTerm1d"><?= te('chat.banTerm1d') ?></option>
                  <option value="3d" data-i18n="chat.banTerm3d"><?= te('chat.banTerm3d') ?></option>
                  <option value="7d" data-i18n="chat.banTerm7d" selected><?= te('chat.banTerm7d') ?></option>
                  <option value="30d" data-i18n="chat.banTerm30d"><?= te('chat.banTerm30d') ?></option>
                  <option value="forever" data-i18n="chat.banTermForever"><?= te('chat.banTermForever') ?></option>
                </select>
                <label class="ct-sr-only" for="ctBanReason" data-i18n="chat.banReasonLabel"><?= te('chat.banReasonLabel') ?></label>
                <input class="ct-ban-reason" id="ctBanReason" type="text" autocomplete="off"
                       maxlength="200" data-i18n-placeholder="chat.banReason"
                       placeholder="<?= ta('chat.banReason') ?>" />
                <button class="ct-notify-go ct-ban-go" type="submit" data-i18n="chat.banGo"><?= te('chat.banGo') ?></button>
              </div>
              <button class="ct-notify-off" id="ctBanLift" type="button" hidden data-i18n="chat.unban"><?= te('chat.unban') ?></button>
            </form>
          </div>

          <div class="ct-notify" id="ctNotify" hidden>
            <button class="ct-bell" type="button" id="ctBell"
                    aria-expanded="false" aria-controls="ctNotifyPanel"
                    data-i18n-label="chat.notify" aria-label="<?= ta('chat.notify') ?>"
                    data-i18n-title="chat.notify" title="<?= ta('chat.notify') ?>">
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 10a6 6 0 1 1 12 0c0 3.2.8 5.1 1.6 6.2.4.5 0 1.3-.6 1.3H5c-.6 0-1-.8-.6-1.3C5.2 15.1 6 13.2 6 10Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9.8 20.2a2.4 2.4 0 0 0 4.4 0" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
            </button>

            <div class="ct-notify-panel" id="ctNotifyPanel" hidden>
              <p class="ct-notify-text" id="ctNotifyText" role="status" aria-live="polite"></p>
              <a class="ct-notify-go" id="ctNotifyGo" href="https://t.me/" target="_blank" rel="noopener" hidden data-i18n="chat.notifyConnect"><?= te('chat.notifyConnect') ?></a>
              <button class="ct-notify-off" id="ctNotifyOff" type="button" hidden data-i18n="chat.notifyOff"><?= te('chat.notifyOff') ?></button>
            </div>
          </div>
        </div>

        <ol class="ct-log" id="ctLog" role="log" aria-live="polite" aria-relevant="additions"></ol>
        <p class="ct-room-empty" id="ctRoomEmpty" hidden></p>

        <div class="ct-blocked" id="ctBlocked" hidden>
          <p class="ct-blocked-text" id="ctBlockedText" role="status" aria-live="polite"></p>
          <button class="ct-notify-off ct-blocked-undo" id="ctUnblock" type="button" hidden data-i18n="chat.unblock"><?= te('chat.unblock') ?></button>
        </div>

        <form class="ct-compose" id="ctCompose" hidden>
          <button class="ct-emoji-btn" type="button" id="ctEmojiBtn"
                  aria-expanded="false" aria-controls="ctEmoji"
                  data-i18n-label="chat.emoji" aria-label="<?= ta('chat.emoji') ?>"
                  data-i18n-title="chat.emoji" title="<?= ta('chat.emoji') ?>">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2"/><path d="M8.3 14.2c.9 1.3 2.2 2 3.7 2s2.8-.7 3.7-2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="9.1" cy="9.8" r="1.25" fill="currentColor"/><circle cx="14.9" cy="9.8" r="1.25" fill="currentColor"/></svg>
          </button>

          <div class="ct-emoji" id="ctEmoji" role="group"
               data-i18n-label="chat.emoji" aria-label="<?= ta('chat.emoji') ?>" hidden></div>

          <button class="ct-sticker-btn" type="button" id="ctStickerBtn"
                  aria-expanded="false" aria-controls="ctStickers"
                  data-i18n-label="chat.stickers" aria-label="<?= ta('chat.stickers') ?>"
                  data-i18n-title="chat.stickers" title="<?= ta('chat.stickers') ?>">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 12.6V7a3 3 0 0 0-3-3H7a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h5.6L20 12.6Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12.6 20v-4.4a3 3 0 0 1 3-3H20" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>
          </button>

          <div class="ct-stickers" id="ctStickers" role="group"
               data-i18n-label="chat.stickers" aria-label="<?= ta('chat.stickers') ?>" hidden>
            <label class="ct-sr-only" for="ctStickerSearch" data-i18n="chat.stickerSearchLabel"><?= te('chat.stickerSearchLabel') ?></label>
            <input class="ct-sticker-search" id="ctStickerSearch" type="search" autocomplete="off"
                   spellcheck="false" maxlength="40" data-i18n-placeholder="chat.stickerSearch"
                   placeholder="<?= ta('chat.stickerSearch') ?>" />
            <p class="ct-sticker-note" id="ctStickerNote" role="status" aria-live="polite"></p>
            <ul class="ct-sticker-grid" id="ctStickerGrid"></ul>
          </div>

          <button class="ct-photo-btn" type="button" id="ctPhotoBtn" hidden
                  data-i18n-label="chat.photoAttach" aria-label="<?= ta('chat.photoAttach') ?>"
                  data-i18n-title="chat.photoAttach" title="<?= ta('chat.photoAttach') ?>">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2.5" stroke="currentColor" stroke-width="2"/><circle cx="9" cy="10" r="1.6" fill="currentColor"/><path d="m4.5 17.5 4.7-4.4a1.5 1.5 0 0 1 2 0l2.3 2.1 1.6-1.5a1.5 1.5 0 0 1 2 0l2.4 2.3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
          <input id="ctPhotoInput" type="file" accept="image/jpeg,image/png,image/webp" hidden />

          <div class="ct-photo-draft" id="ctPhotoDraft" role="group"
               data-i18n-label="chat.photoAttach" aria-label="<?= ta('chat.photoAttach') ?>" hidden>
            <img class="ct-photo-draft-img" id="ctPhotoDraftImg" alt="" />
            <p class="ct-photo-draft-hint" data-i18n="chat.photoHint"><?= te('chat.photoHint') ?></p>
            <p class="ct-photo-draft-note" id="ctPhotoDraftNote" role="status" aria-live="polite"></p>
            <div class="ct-photo-draft-row">
              <button class="ct-photo-draft-cancel" type="button" id="ctPhotoCancel" data-i18n="chat.photoCancel"><?= te('chat.photoCancel') ?></button>
              <button class="ct-photo-draft-send" type="button" id="ctPhotoSend" data-i18n="chat.photoSend"><?= te('chat.photoSend') ?></button>
            </div>
          </div>

          <label class="ct-sr-only" for="ctInput" data-i18n="chat.inputLabel"><?= te('chat.inputLabel') ?></label>
          <input class="ct-input" id="ctInput" type="text" autocomplete="off"
                 maxlength="2000" data-i18n-placeholder="chat.placeholder"
                 placeholder="<?= ta('chat.placeholder') ?>" />
          <button class="ct-send" type="submit" data-i18n="chat.send"><?= te('chat.send') ?></button>
        </form>
      </section>

      <form class="ct-review" id="ctReview" hidden>
        <span class="ct-review-label" data-i18n="chat.review"><?= te('chat.review') ?></span>

        <label class="ct-sr-only" for="ctReviewText" data-i18n="chat.reviewLabel"><?= te('chat.reviewLabel') ?></label>
        <input class="ct-review-input" id="ctReviewText" type="text" autocomplete="off"
               maxlength="500" data-i18n-placeholder="chat.reviewPlaceholder"
               placeholder="<?= ta('chat.reviewPlaceholder') ?>" />

        <fieldset class="ct-stars" id="ctStars">
          <legend class="ct-sr-only" data-i18n="chat.stars"><?= te('chat.stars') ?></legend>
          <label class="ct-star"><input type="radio" name="stars" value="1" /><span aria-hidden="true">★</span><span class="ct-sr-only">1</span></label>
          <label class="ct-star"><input type="radio" name="stars" value="2" /><span aria-hidden="true">★</span><span class="ct-sr-only">2</span></label>
          <label class="ct-star"><input type="radio" name="stars" value="3" /><span aria-hidden="true">★</span><span class="ct-sr-only">3</span></label>
          <label class="ct-star"><input type="radio" name="stars" value="4" /><span aria-hidden="true">★</span><span class="ct-sr-only">4</span></label>
          <label class="ct-star"><input type="radio" name="stars" value="5" /><span aria-hidden="true">★</span><span class="ct-sr-only">5</span></label>
        </fieldset>

        <button class="ct-review-send" type="submit" data-i18n="chat.reviewSend"><?= te('chat.reviewSend') ?></button>
        <p class="ct-review-status" id="ctReviewStatus" role="status" aria-live="polite"></p>
      </form>
    </div>

    <p class="ct-empty" id="ctEmpty" hidden></p>
  </main>

    <div class="ct-lightbox" id="ctLightbox" role="dialog" aria-modal="true"
         data-i18n-label="chat.photo" aria-label="<?= ta('chat.photo') ?>" hidden>
      <button class="ct-lightbox-close" type="button" id="ctLightboxClose"
              data-i18n-label="chat.photoClose" aria-label="<?= ta('chat.photoClose') ?>">✕</button>
      <img class="ct-lightbox-img" id="ctLightboxImg" alt="" />
    </div>

    <div class="tc-cat-backdrop" id="tcCatalogBackdrop" hidden>
      <div class="tc-cat" role="dialog" aria-modal="true" aria-labelledby="tcCatalogTitle" id="tcCatalog">
        <div class="tc-cat-head">
          <div class="tc-cat-search">
            <label class="tc-sr-only" for="tcCatalogSearch" data-i18n="calc.searchLabel"><?= te('calc.searchLabel') ?></label>
            <input type="text" id="tcCatalogSearch" class="tc-search-input"
                   data-i18n-placeholder="calc.searchPlaceholder" placeholder="<?= ta('calc.searchPlaceholder') ?>"
                   autocomplete="off" spellcheck="false" />
          </div>

          <span class="tc-cat-search-btn" aria-hidden="true">
            <svg class="tc-cat-search-icon" viewBox="0 0 20 20" fill="none">
              <circle cx="8.5" cy="8.5" r="6.5" stroke="currentColor" stroke-width="1.8" />
              <path d="M18 18L13.5 13.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
            </svg>
          </span>
        </div>
        <div class="tc-cat-sub">
          <span class="tc-pill" id="tcCatalogTitle" data-i18n="calc.catalogPill"><?= te('calc.catalogPill') ?></span>
          <button type="button" class="tc-cat-close" id="tcCatalogClose" data-i18n-label="calc.catalogClose" aria-label="<?= ta('calc.catalogClose') ?>">✕</button>
        </div>
        <p class="tc-cat-status" id="tcCatalogStatus" role="status" aria-live="polite"></p>
        <ul class="tc-cat-grid" id="tcCatalogGrid"></ul>
        <p class="tc-cat-footer" data-i18n="calc.catalogFooter"><?= te('calc.catalogFooter') ?></p>
      </div>
    </div>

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

    <p class="mk-foot-legal">
      <a href="/privacy" data-i18n="site.footPrivacy"><?= te('site.footPrivacy') ?></a>
      <a href="/terms" data-i18n="site.footTerms"><?= te('site.footTerms') ?></a>
    </p>
  </footer>

  <div class="ptn-dock" id="promoDock" hidden
       data-i18n-label="promo.region" aria-label="<?= ta('promo.region') ?>"></div>

  <div class="ptn-pop" id="promoPop" hidden role="dialog" aria-modal="true"
       data-i18n-label="promo.popLabel" aria-label="<?= ta('promo.popLabel') ?>"
       aria-labelledby="promoPopTitle">
    <div class="ptn-pop-card">
      <button class="ptn-pop-close" id="promoPopClose" type="button"
              data-i18n-label="promo.close" data-i18n-title="promo.close"
              aria-label="<?= ta('promo.close') ?>" title="<?= ta('promo.close') ?>">✕</button>
      <span class="ptn-chip" data-i18n="ad.chip"><?= te('ad.chip') ?></span>

      <div class="ptn-pop-media"><img class="ptn-pop-img" id="promoPopImg" alt="" /></div>

      <div class="ptn-pop-title" id="promoPopTitle"></div>
      <a class="btn primary ptn-pop-cta" id="promoPopCta" href="#" target="_blank" rel="noopener nofollow"></a>

      <span class="ptn-erid" id="promoPopErid" hidden></span>
    </div>
  </div>

  <?= i18n_dict_tag() ?>
  <script src="js/i18n.js?v=84" fetchpriority="high"></script>
  <script src="js/hunt-bar.js?v=2" fetchpriority="high"></script>
  <script src="js/calc.js?v=9" defer></script>
  <script src="js/chat-page.js?v=27" defer></script>


  <script src="js/news-blocks.js?v=4" fetchpriority="high"></script>
  <script src="js/giveaway.js?v=18" fetchpriority="high"></script>
  <script src="js/giveaway-pop.js?v=1" fetchpriority="high"></script>
</body>
</html>
