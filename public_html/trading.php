<?php
require_once __DIR__ . '/api/_bootstrap.php';
require_once __DIR__ . '/api/lib/metrika.php';

// Трейдинг — /trading (Figma «трейдинг», нода 243:4078).
//
// Страница — каркас: ленту объявлений наполняет js/trading-page.js по ответу
// /api/trades.php, картинки и цены предметов — из того же тирлиста, что у
// калькулятора (/api/tierlist.php). Разметка от сессии не зависит, поэтому
// её можно держать в кеше LiteSpeed, как калькулятор: кто вошёл, решает
// скрипт.
//
// Макет → разметка: по бокам рекламные борта (как у калькулятора), в центре три
// кнопки («уточнить цены» → /calculator, «создать» → /trading/new,
// «поддержка» → /support), поиск и лента. Карточку профиля из макета (Frame 96)
// убрали: вход в профиль — аватар в шапке. Клик по чужому объявлению ведёт в чат с автором —
// в прототипе карточка ведёт на «трейдинг чат» (244:5707).
header('Cache-Control: no-cache, must-revalidate');
page_lscache();
?>
<!DOCTYPE html>
<html lang="<?= i18n_lang() ?>">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="dark" />

<base href="/" />

<title><?= te('meta.trading.title') ?></title>
<meta name="description" content="<?= ta('meta.trading.desc') ?>" />
<link rel="canonical" href="<?= i18n_url('/trading') ?>" />
<?= i18n_alternates('/trading') ?>
<meta name="robots" content="index, follow, max-image-preview:large" />

<meta property="og:type" content="website" />
<meta property="og:site_name" content="Maknemy Tier List" />
<meta property="og:locale" content="<?= i18n_og_locale() ?>" />
<meta property="og:url" content="<?= i18n_url('/trading') ?>" />
<meta property="og:title" content="<?= ta('meta.trading.ogTitle') ?>" />
<meta property="og:description" content="<?= ta('meta.trading.ogDesc') ?>" />
<meta name="twitter:card" content="summary" />

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "CollectionPage",
      "name": "<?= tj('meta.trading.ogTitle') ?>",
      "url": "<?= i18n_url('/trading') ?>",
      "inLanguage": "<?= i18n_lang() ?>",
      "description": "<?= tj('ld.trading.desc') ?>",
      "isPartOf": {
        "@type": "WebSite",
        "name": "Maknemy Tier List",
        "url": "<?= i18n_url('/') ?>"
      }
    },
    {
      "@type": "BreadcrumbList",
      "itemListElement": [
        {
          "@type": "ListItem",
          "position": 1,
          "name": "Maknemy",
          "item": "<?= i18n_url('/') ?>"
        },
        {
          "@type": "ListItem",
          "position": 2,
          "name": "<?= tj('ld.trading.crumb') ?>",
          "item": "<?= i18n_url('/trading') ?>"
        }
      ]
    }
  ]
}
</script>

<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />
<link rel="icon" type="image/png" href="/assets/favicon.png?v=2" sizes="256x256" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />

<?php if (HALLOWEEN): ?><link rel="stylesheet" href="css/hw/base.css?v=16" /><?php else: ?><link rel="stylesheet" href="css/base.css?v=16" /><?php endif; ?>

<?php if (HALLOWEEN): ?><link rel="stylesheet" href="css/hw/topbar.css?v=32" /><?php else: ?><link rel="stylesheet" href="css/topbar.css?v=32" /><?php endif; ?>

<script src="js/auth.js?v=2" fetchpriority="high"></script>
<script src="js/protect.js?v=3" fetchpriority="high"></script>
<script src="js/topbar.js?v=33" defer fetchpriority="high"></script>

<?php if (HALLOWEEN): ?><link rel="stylesheet" href="css/hw/design-page.css?v=43" /><?php else: ?><link rel="stylesheet" href="css/design-page.css?v=43" /><?php endif; ?>
<link rel="stylesheet" href="css/promo-stamp.css?v=3" />
<?php if (HALLOWEEN): ?><link rel="stylesheet" href="css/hw/trading.css?v=9" /><?php else: ?><link rel="stylesheet" href="css/trading.css?v=9" /><?php endif; ?>

<link rel="stylesheet" href="css/promo-dock.css?v=4" />
<link rel="stylesheet" href="css/promo-dock-mini.css?v=3" />

<?php if (HALLOWEEN): ?><link rel="stylesheet" href="css/hw/promo-popup.css?v=3" /><?php else: ?><link rel="stylesheet" href="css/promo-popup.css?v=3" /><?php endif; ?>
<?php if (HALLOWEEN): ?><link rel="stylesheet" href="css/halloween.css?v=4" /><?php endif; ?>
<link rel="stylesheet" href="css/hunt.css?v=9" />

<?php if (HALLOWEEN): ?><link rel="stylesheet" href="css/hw/giveaway.css?v=9" /><?php else: ?><link rel="stylesheet" href="css/giveaway.css?v=9" /><?php endif; ?>
<link rel="stylesheet" href="css/gw-card.css?v=4" />
<link rel="stylesheet" href="css/trade-kitty.css?v=1" />
<link rel="stylesheet" href="css/trade-ice.css?v=1" />
<link rel="stylesheet" href="css/trade-kitsune.css?v=1" />
<?php echo metrika_counter_html(); ?>
</head>
<body class="tr-body">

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

          <a class="mk-pill" href="<?= u('/trading') ?>" aria-current="page">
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

  <main class="tr-page">
    <?= halloween_decor('trading', 'hw-decor hw-decor--fill') ?>
    <div class="tr-frame">

      <div class="tr-rail-slot" aria-hidden="true">
        <aside class="tr-rail" id="trRail" data-i18n-label="promo.rail" aria-label="<?= ta('promo.rail') ?>"></aside>
      </div>

      <section class="tr-main" aria-labelledby="trTitle">
        <h1 class="tr-sr-only" id="trTitle" data-i18n="trade.title"><?= te('trade.title') ?></h1>

        <nav class="tr-tools" data-i18n-label="trade.toolsLabel" aria-label="<?= ta('trade.toolsLabel') ?>">
          <a class="tr-tool" href="<?= u('/calculator') ?>">
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M0 5C0 2.239 2.239 0 5 0H15C17.761 0 20 2.239 20 5V15C20 17.761 17.761 20 15 20H5C2.239 20 0 17.761 0 15V5ZM13.707 7.707C14.098 7.317 14.098 6.683 13.707 6.293C13.317 5.902 12.683 5.902 12.293 6.293L6.293 12.293C5.902 12.683 5.902 13.317 6.293 13.707C6.683 14.098 7.317 14.098 7.707 13.707L13.707 7.707ZM14 12.5C14 13.328 13.328 14 12.5 14C11.672 14 11 13.328 11 12.5C11 11.672 11.672 11 12.5 11C13.328 11 14 11.672 14 12.5ZM7.5 9C8.328 9 9 8.328 9 7.5C9 6.672 8.328 6 7.5 6C6.672 6 6 6.672 6 7.5C6 8.328 6.672 9 7.5 9Z" fill="currentColor"/></svg>
            <span data-i18n="trade.toolPrices"><?= te('trade.toolPrices') ?></span>
          </a>
          <a class="tr-tool" href="<?= u('/trading/new') ?>">
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M5 2C3.343 2 2 3.343 2 5V15C2 16.657 3.343 18 5 18H15C16.657 18 18 16.657 18 15V9C18 8.448 18.448 8 19 8C19.552 8 20 8.448 20 9V15C20 17.761 17.761 20 15 20H5C2.239 20 0 17.761 0 15V5C0 2.239 2.239 0 5 0H11C11.552 0 12 0.448 12 1C12 1.552 11.552 2 11 2H5Z" fill="currentColor"/><path d="M15.216 0.821C16.311 -0.274 18.085 -0.274 19.179 0.821C20.274 1.915 20.274 3.689 19.179 4.784L18.396 5.568C18.006 5.958 17.372 5.958 16.982 5.568L14.432 3.018C14.042 2.628 14.042 1.995 14.432 1.604L15.216 0.821ZM13.018 4.432C12.628 4.042 11.995 4.042 11.604 4.432L7.143 8.894C7.015 9.022 6.924 9.183 6.88 9.358L6.03 12.757C5.945 13.098 6.045 13.459 6.293 13.707C6.541 13.955 6.902 14.055 7.243 13.97L10.642 13.12C10.818 13.076 10.978 12.985 11.106 12.857L15.568 8.396C15.958 8.006 15.958 7.372 15.568 6.982L13.018 4.432Z" fill="currentColor"/></svg>
            <span data-i18n="trade.toolCreate"><?= te('trade.toolCreate') ?></span>
          </a>
          <a class="tr-tool" href="<?= u('/support') ?>">
            <svg viewBox="0 0 26 26" fill="none" aria-hidden="true"><path transform="translate(13 13) rotate(45) translate(-9.25 -9)" d="M7.417 1.082C8.216 -0.361 10.284 -0.361 11.083 1.082L18.141 13.829C19.317 15.954 17.426 18.472 15.066 17.924L11.794 17.163C10.889 16.953 10.248 16.144 10.248 15.211L10.248 9.851C10.248 9.298 9.801 8.849 9.25 8.849C8.699 8.849 8.252 9.298 8.252 9.851L8.252 15.211C8.252 16.143 7.611 16.952 6.706 17.163L3.434 17.924C1.074 18.472 -0.817 15.954 0.359 13.829L7.417 1.082Z" fill="currentColor"/></svg>
            <span data-i18n="trade.toolSupport"><?= te('trade.toolSupport') ?></span>
          </a>
        </nav>

        <form class="tr-search" id="trSearch" role="search">
          <label class="tr-sr-only" for="trQuery" data-i18n="trade.searchLabel"><?= te('trade.searchLabel') ?></label>
          <input class="tr-search-input" id="trQuery" type="search" autocomplete="off" spellcheck="false"
                 maxlength="40" data-i18n-placeholder="trade.searchPlaceholder" placeholder="<?= ta('trade.searchPlaceholder') ?>" />
          <button class="tr-search-btn" type="submit" data-i18n-label="trade.searchGo" aria-label="<?= ta('trade.searchGo') ?>">
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="8.5" cy="8.5" r="6.5" stroke="currentColor" stroke-width="2.2"/><path d="M18 18L13.5 13.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>
          </button>
        </form>

        <div class="tr-board" id="trBoard">
          <p class="tr-state" id="trState" role="status" aria-live="polite"></p>

          <h2 class="tr-sub" id="trMineTitle" data-i18n="trade.mineTitle" hidden><?= te('trade.mineTitle') ?></h2>
          <ol class="tr-feed" id="trMine" aria-labelledby="trMineTitle" hidden></ol>

          <h2 class="tr-sub" id="trAllTitle" data-i18n="trade.allTitle" hidden><?= te('trade.allTitle') ?></h2>
          <ol class="tr-feed" id="trFeed" data-gwc-feed=".tr-card" data-i18n-label="trade.feedLabel" aria-label="<?= ta('trade.feedLabel') ?>"></ol>

          <button class="tr-more" id="trMore" type="button" data-i18n="trade.more" hidden><?= te('trade.more') ?></button>
        </div>
      </section>

      <div class="tr-rail-slot is-right" aria-hidden="true">
        <aside class="tr-rail" id="trRailR" data-i18n-label="promo.rail" aria-label="<?= ta('promo.rail') ?>"></aside>
      </div>
    </div>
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
  <script src="js/promo.js?v=43" fetchpriority="high"></script>

  <script src="js/promo-feed.js?v=3" fetchpriority="high"></script>

  <script src="js/promo-dock.js?v=12" fetchpriority="high"></script>

  <script src="js/promo-popup.js?v=6" fetchpriority="high"></script>
  <script src="js/calc.js?v=9" fetchpriority="high"></script>
  <script src="js/trade-cards.js?v=10" fetchpriority="high"></script>
  <script src="js/trading-page.js?v=11" fetchpriority="high"></script>
  <script src="js/news-blocks.js?v=4" fetchpriority="high"></script>
  <script src="js/giveaway.js?v=19" fetchpriority="high"></script>
  <script src="js/giveaway-pop.js?v=1" fetchpriority="high"></script>
  <script src="js/gw-card.js?v=6" fetchpriority="high"></script>
</body>
</html>
