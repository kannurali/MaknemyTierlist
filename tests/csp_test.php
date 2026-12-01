<?php
define('TESTING', 1);
require __DIR__ . '/lib.php';
require __DIR__ . '/../public_html/api/lib/metrika.php';

// Content-Security-Policy из .htaccess и то, на чём он держится.
//
// Смысл политики — script-src без 'unsafe-inline': внедрённая разметка
// (<img onerror=…>, <script>…</script>) не исполняется, и чужой код не
// действует от имени вошедшего админа. Работает это, только пока на сайте нет
// ни одного встроенного исполняемого скрипта и обработчика on*=. Стоит
// вернуть хоть один — страница молча сломается у всех (браузер его не
// исполнит), а соблазн «разрешить unsafe-inline» уничтожит всю защиту. Поэтому
// оба условия проверяются здесь.

$PUB = dirname(__DIR__) . '/public_html';

function csp_read(string $path): string {
    $s = @file_get_contents($path);
    if ($s === false) { throw new RuntimeException("не читается: $path"); }
    return i18n_flatten(str_replace("\r\n", "\n", $s));
}

// Директивы политики: ['script-src' => ["'self'", ...], ...].
function csp_policy(string $htaccess): array {
    if (!preg_match_all('~^\s*Header always set Content-Security-Policy "([^"]+)"\s*$~m', $htaccess, $m)) { return []; }
    $out = [];
    foreach (explode(';', $m[1][0]) as $part) {
        $tokens = preg_split('~\s+~', trim($part), -1, PREG_SPLIT_NO_EMPTY);
        if ($tokens) { $out[strtolower(array_shift($tokens))] = $tokens; }
    }
    return $out;
}

// Все файлы сайта с нужными расширениями, кроме сторонней минифицированной
// библиотеки: html2canvas приходит как есть, и строки внутри неё — не наша
// разметка.
function csp_files(string $dir, array $exts): array {
    $out = [];
    $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS));
    foreach ($it as $f) {
        if (!in_array(strtolower($f->getExtension()), $exts, true)) { continue; }
        if (substr($f->getFilename(), -7) === '.min.js') { continue; }
        $out[] = str_replace('\\', '/', $f->getPathname());
    }
    sort($out);
    return $out;
}

$HT = csp_read($PUB . '/.htaccess');
$POLICY = csp_policy($HT);

// --------------------------------------------------------------------------
//  Сама политика
// --------------------------------------------------------------------------

test('заголовок один, ставится always и одной строкой', function () use ($HT, $POLICY) {
    assert_eq(3, preg_match_all('~Content-Security-Policy~', preg_replace('~^\s*#.*$~m', '', $HT)),
        'общая строка с CSP, своя у мини-приложения и у движка Stockfish, вне комментариев');
    assert_true($POLICY !== [], 'Header always set Content-Security-Policy "…" разбирается');
    $block = strpos($HT, '<IfModule mod_headers.c>');
    $line  = strpos($HT, 'Header always set Content-Security-Policy');
    $files = strpos($HT, '<FilesMatch "^tg-app\.php$">');
    assert_true($block !== false && $line > $block, 'внутри <IfModule mod_headers.c>');
    assert_true($files !== false && $line < $files, 'общая политика — первой, вне <FilesMatch>');
});

// Мини-приложение розыгрышей (tg-app.php) — своя политика: скрипт Telegram
// и фрейм веб-версии Telegram. Остальное — не мягче общей.
test('мини-приложение: telegram.org в скриптах, фрейм только у web.telegram.org', function () use ($HT) {
    $start = strpos($HT, '<FilesMatch "^tg-app\.php$">');
    $end   = strpos($HT, '</FilesMatch>', (int)$start);
    assert_true($start !== false && $end !== false, 'блок <FilesMatch> для tg-app.php');
    $block = substr($HT, $start, $end - $start);
    $p = csp_policy($block);
    assert_eq(["'self'", 'https://telegram.org', "'wasm-unsafe-eval'"], $p['script-src'] ?? [], 'script-src: wasm для Stockfish, но не eval');
    assert_eq(["'self'", 'https://web.telegram.org'], $p['frame-ancestors'] ?? [], 'frame-ancestors');
    assert_eq(["'self'"], $p['default-src'] ?? [], 'default-src');
    assert_eq(["'self'"], $p['connect-src'] ?? [], 'connect-src');
    assert_eq(["'none'"], $p['object-src'] ?? [], 'object-src');
    assert_eq(["'self'"], $p['base-uri'] ?? [], 'base-uri');
    assert_true(strpos($block, 'Header always unset X-Frame-Options') !== false, 'X-Frame-Options снят');
    $ifm = strrpos(substr($HT, 0, $start), '<IfModule mod_headers.c>');
    assert_true($ifm !== false && $ifm > strpos($HT, 'Header always set Content-Security-Policy'), 'отдельный <IfModule> после общего');
});

// Движок Stockfish — Web Worker, живёт по CSP своего ответа: свой скрипт,
// компиляция wasm и fetch своего .wasm, больше ничего.
test('движок Stockfish: своя политика воркера, wasm без eval', function () use ($HT, $PUB) {
    $start = strpos($HT, '<FilesMatch "^stockfish-[0-9a-z-]+\.js$">');
    $end   = strpos($HT, '</FilesMatch>', (int)$start);
    assert_true($start !== false && $end !== false, 'блок <FilesMatch> для js/stockfish-*.js');
    $p = csp_policy(substr($HT, $start, $end - $start));
    assert_eq(["'none'"], $p['default-src'] ?? [], 'default-src');
    assert_eq(["'self'", "'wasm-unsafe-eval'"], $p['script-src'] ?? [], 'script-src');
    assert_eq(["'self'"], $p['connect-src'] ?? [], 'connect-src');
    $files = array_map('basename', glob($PUB . '/js/stockfish-*.js'));
    assert_true($files !== [], 'движок на месте');
    foreach ($files as $f) {
        assert_eq(1, preg_match('~^stockfish-[0-9a-z-]+\.js$~', $f), "$f попадает в блок");
        assert_true(is_file($PUB . '/js/' . substr($f, 0, -3) . '.wasm'), "$f: рядом .wasm");
    }
    assert_true(is_file($PUB . '/licenses/stockfish/COPYING.txt') && is_file($PUB . '/licenses/stockfish/README.txt'), 'GPL: текст лицензии и ссылки на исходники');
    assert_true((bool)preg_match('~^\s*AddType application/wasm \.wasm~m', $HT), 'MIME для .wasm');
});

test('скрипты — только свои, Метрика и GA, без unsafe-inline и eval', function () use ($POLICY) {
    $s = $POLICY['script-src'] ?? [];
    assert_eq(["'self'", 'https://mc.yandex.ru', 'https://yastatic.net', 'https://www.googletagmanager.com'], $s, 'script-src');
    foreach (["'unsafe-inline'", "'unsafe-eval'", "'unsafe-hashes'", '*', 'data:', 'blob:', 'https:', 'http:'] as $bad) {
        assert_eq(false, in_array($bad, $s, true), "script-src без $bad");
    }
    assert_eq(["'self'"], $POLICY['default-src'] ?? [], 'default-src');
});

test('жёсткие директивы на месте', function () use ($POLICY) {
    assert_eq(["'none'"], $POLICY['object-src'] ?? [], 'object-src');
    assert_eq(["'self'"], $POLICY['base-uri'] ?? [], 'base-uri');
    assert_eq(["'self'"], $POLICY['form-action'] ?? [], 'form-action');
    assert_eq(["'self'"], $POLICY['frame-ancestors'] ?? [], 'frame-ancestors — как X-Frame-Options');
});

test('картинки: свои, data/blob для экспорта и кропа, аватары Roblox', function () use ($POLICY, $PUB) {
    $img = $POLICY['img-src'] ?? [];
    foreach (["'self'", 'https://maknemy.com', 'data:', 'blob:'] as $src) {
        assert_true(in_array($src, $img, true), "img-src: $src");
    }
    // Те же домены, что пропускает roblox_avatar_ok(): и сам домен, и поддомены.
    $oauth = csp_read($PUB . '/api/lib/roblox_oauth.php');
    assert_true((bool)preg_match("~foreach \(\['rbxcdn\.com', 'roblox\.com'\] as \\\$suffix\)~", $oauth),
        'список доменов аватара в roblox_avatar_ok() не изменился — иначе поправить и img-src');
    foreach (['rbxcdn.com', 'roblox.com'] as $host) {
        assert_true(in_array('https://' . $host, $img, true), "img-src: https://$host");
        assert_true(in_array('https://*.' . $host, $img, true), "img-src: https://*.$host");
    }
    assert_eq(false, in_array('*', $img, true), 'img-src без *');
    assert_eq(false, in_array('https:', $img, true), 'img-src без https:');
});

// Метрику вернули 2026-11-17 (api/lib/metrika.php). Адреса — из её инструкции
// «Установка счетчика на сайт с CSP»: общий список доменов https и wss, без
// него Вебвизор и часть хитов молча теряются.
test('адреса Метрики и Вебвизора — по её инструкции', function () use ($POLICY) {
    $tlds = ['ru', 'az', 'by', 'co.il', 'com', 'com.am', 'com.ge', 'com.tr', 'ee', 'fr',
             'kg', 'kz', 'lt', 'lv', 'md', 'tj', 'tm', 'uz'];
    $https = array_merge(array_map(function ($t) { return 'https://mc.yandex.' . $t; }, $tlds),
        ['https://mc.webvisor.com', 'https://mc.webvisor.org']);
    foreach ($https as $h) {
        assert_true(in_array($h, $POLICY['connect-src'] ?? [], true), "connect-src: $h");
        assert_true(in_array(str_replace('https://', 'wss://', $h), $POLICY['connect-src'] ?? [], true), "connect-src: wss для $h");
        assert_true(in_array($h, $POLICY['img-src'] ?? [], true), "img-src: $h");
    }
    foreach (['frame-src', 'child-src'] as $d) {
        assert_eq(["'self'", 'blob:', 'https://mc.yandex.ru'], $POLICY[$d] ?? [], $d);
    }
    // Пиксель yandex.ru/an/mapuid/… (сверка кук рекламной сети) не пускаем,
    // пока на сайте нет РСЯ: статистике он не нужен.
    foreach ($POLICY as $d => $list) {
        foreach ($list as $src) {
            assert_true(!in_array($src, ['https://yandex.ru', 'https://*.yandex.ru', 'https://an.yandex.ru'], true), "$d: $src — адреса РСЯ отдельно, вместе с ней");
        }
    }
});

test('Метрика подключается внешним файлом, асинхронно', function () use ($PUB) {
    $html = metrika_counter_html();
    assert_true((bool)preg_match('~<script src="/js/metrika\.js\?v=\d+" async></script>~', $html), 'тег js/metrika.js');
    $js = csp_read($PUB . '/js/metrika.js');
    assert_true(strpos($js, "'https://mc.yandex.ru/metrika/tag.js?id=" . METRIKA_ID . "'") !== false, 'tag.js с адреса из script-src');
});

// Адреса из инструкции Google для GA4 с CSP. Signals и рекламная
// персонализация выключены в js/ga.js — значит doubleclick и google.<домен>
// в политике не нужны, и их там быть не должно.
test('адреса Google Analytics — по инструкции Google, без рекламных', function () use ($POLICY, $PUB) {
    foreach (['https://*.google-analytics.com', 'https://*.googletagmanager.com'] as $h) {
        assert_true(in_array($h, $POLICY['img-src'] ?? [], true), "img-src: $h");
        assert_true(in_array($h, $POLICY['connect-src'] ?? [], true), "connect-src: $h");
    }
    assert_true(in_array('https://*.analytics.google.com', $POLICY['connect-src'] ?? [], true),
        'connect-src: https://*.analytics.google.com');
    foreach ($POLICY as $d => $list) {
        foreach ($list as $src) {
            assert_true(strpos($src, 'doubleclick') === false, "$d: $src — рекламные адреса не нужны");
        }
    }
    $js = csp_read($PUB . '/js/ga.js');
    assert_true(strpos($js, 'allow_google_signals: false') !== false, 'ga.js: Signals выключены');
    assert_true(strpos($js, 'allow_ad_personalization_signals: false') !== false, 'ga.js: персонализация выключена');
});

// --------------------------------------------------------------------------
//  Разметка сайта под эту политику
// --------------------------------------------------------------------------

test('на страницах нет встроенных исполняемых <script>', function () use ($PUB) {
    foreach (csp_files($PUB, ['php', 'html']) as $f) {
        $src = csp_read($f);
        if (!preg_match_all('~<script\b([^>]*)>~i', $src, $m)) { continue; }
        foreach ($m[1] as $attrs) {
            if (preg_match('~\bsrc\s*=~i', $attrs)) { continue; }
            // Данные (JSON-LD и т. п.) браузер не исполняет, и CSP их не трогает.
            if (preg_match('~\btype\s*=\s*"application/(ld\+)?json"~i', $attrs)) { continue; }
            assert_true(false, basename($f) . ': встроенный <script' . $attrs . '> — браузер его не исполнит');
        }
    }
});

test('нет обработчиков on*= и ссылок javascript:', function () use ($PUB) {
    foreach (csp_files($PUB, ['php', 'html', 'js']) as $f) {
        $src = csp_read($f);
        assert_eq(0, preg_match('~<[a-z][^<>]*\son[a-z]+\s*=\s*["\']~i', $src), basename($f) . ': атрибут on*= в разметке');
        // Упоминать javascript: можно (news_blocks.php и news_save.php такие
        // ссылки вырезают), ставить в атрибут — нет.
        assert_eq(0, preg_match('~\b(href|src|action)\s*=\s*["\']\s*javascript:~i', $src), basename($f) . ': javascript: в атрибуте');
    }
});

test('в своих скриптах нет eval и new Function', function () use ($PUB) {
    foreach (csp_files($PUB . '/js', ['js']) as $f) {
        $src = csp_read($f);
        assert_eq(0, preg_match('~\beval\s*\(|\bnew\s+Function\s*\(|set(Timeout|Interval)\s*\(\s*["\']~', $src),
            basename($f) . ': eval/new Function/таймер со строкой');
    }
});

test('GA подключается внешним файлом, асинхронно, и сам ставит gtag.js', function () use ($PUB) {
    $html = ga_counter_html('G-TEST123');
    assert_true((bool)preg_match('~<script src="/js/ga\.js\?v=\d+" data-id="G-TEST123" async></script>~', $html), 'тег js/ga.js');
    $js = csp_read($PUB . '/js/ga.js');
    assert_true(strpos($js, '"https://www.googletagmanager.com/gtag/js?id="') !== false, 'gtag.js с адреса из script-src');
});

test('ревизия тирлиста и id поста — в <meta>, флаг админки — файлом', function () use ($PUB) {
    $idx = csp_read($PUB . '/index.php');
    assert_true(strpos($idx, '<meta name="nx-rev" content="<?= (int)$nxRev ?>" />') !== false, 'index.php: nx-rev');
    assert_true(strpos(csp_read($PUB . '/js/app.js'), "document.querySelector('meta[name=\"nx-rev\"]')") !== false, 'app.js читает nx-rev');
    $news = csp_read($PUB . '/news.php');
    assert_true(strpos($news, '<meta name="nx-post" content="<?= (int)$linkedPostId ?>" />') !== false, 'news.php: nx-post');
    assert_true(strpos(csp_read($PUB . '/js/news-page.js'), "document.querySelector('meta[name=\"nx-post\"]')") !== false, 'news-page.js читает nx-post');
    assert_eq("window.NX_ADMIN_PAGE = true;\n", csp_read($PUB . '/js/admin-flag.js'), 'js/admin-flag.js');
    foreach (['admin.php', 'admin-news.php'] as $f) {
        assert_true((bool)preg_match('~/js/admin-flag\.js\?v=\d+~', csp_read("$PUB/$f")), "$f подключает admin-flag.js");
    }
});

run_tests();
