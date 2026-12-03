// Browser check for the games menu of the Mini App (/tg-app?tgWebAppStartParam=games):
// cards, the snake level switch, previews and the full top sheet, Play links,
// states without Telegram / without initData / on errors, layout at 360-600 px,
// the «Мафия» card (no Play, no top) at 320-600 px in dark and light.
// telegram-web-app.js is a stub that records calls (with or without initData,
// dark or light), the page gets the site's Telegram CSP from public_html/.htaccess,
// /api/tg_game.php is answered by page.route and the game pages Play opens are
// caught by page.route too, so no real server state is touched.
//
//   node tools/check-tg-games-ui.mjs [static,data,sheet,play,notg,noinit,errors,empty,widths,mafia,motion,shots] [http://127.0.0.1:9481] [out-dir]
//
// Needs a PHP server over public_html and Playwright next to this script
// (tools/node_modules, Chrome through channel: 'chrome').
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const want = new Set((process.argv[2] || 'static,data,sheet,play,notg,noinit,errors,empty,widths,mafia,motion,shots').split(','));
const ORIGIN = process.argv[3] || 'http://127.0.0.1:9481';
const OUT = path.resolve(process.argv[4] || path.join(HERE, 'scratch_tg_games_shots'));
fs.mkdirSync(OUT, { recursive: true });
const PUB = path.join(HERE, '..', 'public_html');
const HTACCESS = fs.readFileSync(path.join(PUB, '.htaccess'), 'utf8');
const CSP = HTACCESS.split('\n').filter(l => l.includes('Header always set Content-Security-Policy') && l.includes('telegram.org'))[0].match(/"(.+)"/)[1];
const INIT = 'query_id=1&user=%7B%22id%22%3A1%7D&hash=x';
const HASH = '#tgWebAppData=query_id%3D1&tgWebAppVersion=8.0&tgWebAppPlatform=ios';
const LONG = 'Очень-очень длинное имя игрока для проверки многоточия';
const b = await chromium.launch({ channel: 'chrome' });
let fails = 0;
function check(name, ok, info) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined && !ok ? '  ' + JSON.stringify(info) : ''));
  if (!ok) { fails++; }
}
function tgStub(init, scheme) {
  return `window.__tg=[];(function(){var log=function(n){return function(){window.__tg.push(n);}};
window.Telegram={WebApp:{version:'8.0',platform:'ios',colorScheme:'${scheme || 'dark'}',themeParams:{},initData:${JSON.stringify(init)},initDataUnsafe:{user:{id:1,first_name:'Тест',last_name:'Игрок'}},
ready:log('ready'),expand:log('expand'),close:log('close'),isVersionAtLeast(){return true},disableVerticalSwipes:log('disableVerticalSwipes'),
onEvent:log('onEvent'),offEvent:log('offEvent'),setHeaderColor:log('setHeaderColor'),setBackgroundColor:log('setBackgroundColor'),setBottomBarColor:log('setBottomBarColor'),
BackButton:{show:log('back.show'),hide:log('back.hide'),onClick:log('back.onClick'),offClick:log('back.offClick')},
HapticFeedback:{impactOccurred:log('haptic.impact'),notificationOccurred:log('haptic.notify'),selectionChanged:log('haptic.select')}}};})();`;
}
function rows(n, top, step, opts = {}) {
  const out = [];
  for (let i = 1; i <= n; i++) {
    out.push({ n: i, name: i === 1 && opts.long ? LONG : (opts.prefix || 'Игрок ') + i, score: top - (i - 1) * step, lines: opts.lines ? 30 - i : 0, me: opts.me === i });
  }
  return out;
}
function fixture() {
  return {
    snake: { top: rows(10, 120, 9, { long: true }), me: { place: 27, best: 14, lines: 0 }, players: 340 },
    snake_medium: { top: rows(10, 80, 6, { me: 2, prefix: 'Средний ' }), me: { place: 2, best: 74, lines: 0 }, players: 120 },
    snake_hard: { top: [], me: null, players: 0 },
    blocks: { top: rows(10, 9000, 700, { lines: true, me: 5, prefix: 'Блоксер ' }), me: { place: 5, best: 6200, lines: 25 }, players: 57 }
  };
}
function emptyFixture() {
  return { snake: { top: [], me: null, players: 0 }, snake_medium: { top: [], me: null, players: 0 }, snake_hard: { top: [], me: null, players: 0 }, blocks: { top: [], me: null, players: 0 } };
}
async function open(opts, api = {}) {
  const ctx = await b.newContext({ deviceScaleFactor: 2, ...opts });
  const p = await ctx.newPage();
  p.setDefaultNavigationTimeout(45000);
  p.setDefaultTimeout(15000);
  const errs = [];
  const log = [];
  const navs = [];
  p.on('console', m => {
    if (m.type() !== 'error' && m.type() !== 'warning') { return; }
    if ((api.status || api.abort) && m.text().includes('Failed to load resource')) { return; }
    errs.push(m.type() + ': ' + m.text());
  });
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));
  });
  await p.route('https://telegram.org/**', r => r.fulfill({ body: api.noTg ? '' : tgStub(api.init === undefined ? INIT : api.init, api.scheme), contentType: 'text/javascript' }));
  await p.route(u => u.pathname === '/tg-app.php', async r => {
    const res = await r.fetch();
    await r.fulfill({ response: res, headers: { ...res.headers(), 'content-security-policy': CSP } });
  });
  await p.route(u => u.pathname === '/tg-app', r => {
    navs.push(r.request().url());
    r.fulfill({ body: '<!DOCTYPE html><title>game</title><p>game</p>', contentType: 'text/html' });
  });
  await p.route(u => u.pathname === '/api/tg_game.php', async r => {
    let body = {};
    try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) { body = {}; }
    log.push(body);
    if (api.delay) { await new Promise(res => setTimeout(res, api.delay)); }
    if (api.abort) { await r.abort('failed'); return; }
    if (api.status) {
      await r.fulfill({ status: api.status, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'x' }) });
      return;
    }
    await r.fulfill({ json: { ok: true, games: api.games || fixture() } });
  });
  if (api.local) {
    await p.addInitScript(l => { try { for (const k in l) { localStorage.setItem(k, l[k]); } } catch (e) { return; } }, api.local);
  }
  await p.goto(`${ORIGIN}/tg-app.php?tgWebAppStartParam=games${api.q || ''}${api.hash || ''}`, { waitUntil: 'load' });
  await p.waitForTimeout(api.settle || 700);
  return { ctx, p, errs, log, navs };
}
const txt = (p, sel) => p.locator(sel).first().textContent();
const count = (p, sel) => p.locator(sel).count();
const tgCalls = p => p.evaluate(() => window.__tg || []);
const csp = p => p.evaluate(() => window.__csp || []);
async function noOverflow(p) {
  return p.evaluate(() => {
    const iw = window.innerWidth;
    const bad = [];
    for (const n of document.querySelectorAll('#tgm *')) {
      if (n.ownerSVGElement) { continue; }
      const r = n.getBoundingClientRect();
      if (r.width && (r.right > iw + 0.5 || r.left < -0.5) && !n.closest('.tgm-sheet[hidden]')) { bad.push((n.className && n.className.baseVal === undefined ? n.className : n.tagName) + ' ' + Math.round(r.left) + '..' + Math.round(r.right)); }
    }
    return { sw: document.documentElement.scrollWidth, iw, bad: bad.slice(0, 5) };
  });
}
async function clean(p, errs, tag) {
  check(`no console errors (${tag})`, errs.length === 0, errs);
  const v = await csp(p);
  check(`no CSP violations (${tag})`, v.length === 0, v);
}

if (want.has('static')) {
  const js = fs.readFileSync(path.join(PUB, 'js', 'tg-games.js'), 'utf8').replace(/\r\n/g, '\n');
  const css = fs.readFileSync(path.join(PUB, 'css', 'tg-games.css'), 'utf8').replace(/\r\n/g, '\n');
  check('static: no comments in js', !/^\s*\/\//m.test(js) && !js.includes('/*'));
  check('static: no comments in css', !css.includes('/*'));
  check('static: no innerHTML / insertAdjacentHTML / document.write', !/innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(js));
  check('static: no blend modes', !/blend-mode|globalCompositeOperation/.test(js + css));
  check('static: ES5 style (no let/const/=>/template strings/class)', !/\b(let|const|class)\s|=>|`/.test(js));
  check('static: one IIFE with "use strict"', js.startsWith('(function () {\n  "use strict";') && js.trimEnd().endsWith('})();'));
  check('static: no NUL bytes or raw no-break spaces', !js.includes(String.fromCharCode(0)) && !css.includes(String.fromCharCode(0)) && !js.includes(String.fromCharCode(160)));
  const purple = (js + css).match(/#(?:[0-9a-f]{6})\b/gi) || [];
  const isPurple = h => {
    const n = parseInt(h.slice(1), 16);
    const r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, bl = (n & 255) / 255;
    const mx = Math.max(r, g, bl), mn = Math.min(r, g, bl), d = mx - mn;
    if (d < 0.15) { return false; }
    let hue = mx === r ? ((g - bl) / d) % 6 : mx === g ? (bl - r) / d + 2 : (r - g) / d + 4;
    hue = (hue * 60 + 360) % 360;
    return hue >= 255 && hue <= 300;
  };
  check('static: no purple hex colours', purple.filter(isPurple).length === 0, purple.filter(isPurple));
  const page = fs.readFileSync(path.join(PUB, 'tg-app.php'), 'utf8');
  check('static: tg-app.php loads tg-games v=3', page.includes('css/tg-games.css?v=3"') && page.includes('js/tg-games.js?v=3"'));
  check('static: eye animation stopped under reduced motion', /prefers-reduced-motion: reduce\)[\s\S]*\.tgm-eye-glow[\s\S]*animation: none/.test(css));
}

if (want.has('data')) {
  const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 844 } });
  check('data: one «tops» request with initData and no game', log.length === 1 && log[0].act === 'tops' && log[0].init === INIT && log[0].game === undefined, log);
  const calls = await tgCalls(p);
  check('data: ready, expand, BackButton.hide on init', calls.includes('ready') && calls.includes('expand') && calls.includes('back.hide'), calls);
  check('data: colours set, vertical swipes untouched', calls.includes('setBackgroundColor') && calls.includes('setHeaderColor') && calls.includes('setBottomBarColor') && !calls.includes('disableVerticalSwipes'), calls);
  check('data: aria-busy cleared', await p.locator('#tgm').getAttribute('aria-busy') === 'false');
  check('data: four cards (snake, blocks, chess, mafia)', await count(p, '.tgm-card') === 4 && await count(p, '.tgm-snake') === 1 && await count(p, '.tgm-blocks') === 1 && await count(p, '.tgm-chess') === 1 && await count(p, '.tgm-mafia') === 1);
  check('data: mafia card comes right after chess', await p.evaluate(() => { const c = document.querySelector('.tgm-chess'); return !!c && c.nextElementSibling === document.querySelector('.tgm-mafia'); }));
  check('data: mafia title and lead', (await txt(p, '.tgm-mafia .tgm-name')) === 'Мафия' && (await txt(p, '.tgm-mafia .tgm-desc')) === '4\u201316 игроков, роли тайные: мафия, доктор, комиссар\u2026');
  check('data: mafia card labelled by its title', (await p.locator('.tgm-mafia').getAttribute('aria-labelledby')) === 'tgm-t-mafia' && (await txt(p, '#tgm-t-mafia')) === 'Мафия');
  check('data: mafia hint with the word «мафия»', (await txt(p, '.tgm-mafia .tgm-mafia-how')) === 'Открой комнату в\u00a0чате группы словом «мафия»' && (await txt(p, '.tgm-mafia .tgm-word')) === '«мафия»');
  check('data: mafia card has no Play, no top, no levels', await count(p, '.tgm-mafia button') === 0 && await count(p, '.tgm-mafia a') === 0 && await count(p, '.tgm-mafia .tgm-board') === 0 && await count(p, '.tgm-mafia .tgm-levels') === 0);
  check('data: mafia art is a skyline with one red window', await count(p, '.tgm-mafia svg.tgm-town') === 1 && await count(p, '.tgm-mafia .tgm-win.is-eye') === 1 && await count(p, '.tgm-mafia .tgm-win.is-lit') > 3 && await count(p, '.tgm-mafia .tgm-moon') === 1);
  check('data: dark scheme', await p.evaluate(() => document.documentElement.getAttribute('data-scheme')) === 'dark');
  check('data: chess plays Stockfish and keeps the friend hint', await count(p, '.tgm-chess .tgm-play') === 1 && (await txt(p, '.tgm-chess-how')).includes('ответь на его сообщение словом') && (await txt(p, '.tgm-word')) === '«шахматы»');
  check('data: snake easy preview = top 3 + gap + my row 27', await count(p, '.tgm-snake .tgm-row') === 4 && await count(p, '.tgm-snake .tgm-gap') === 1 && (await txt(p, '.tgm-snake .tgm-row.is-me .tgm-n')) === '27' && (await txt(p, '.tgm-snake .tgm-row.is-me .tgm-who')) === 'Тест Игрок');
  check('data: snake medal classes on 1-3', await count(p, '.tgm-snake .tgm-row.is-p1') === 1 && await count(p, '.tgm-snake .tgm-row.is-p2') === 1 && await count(p, '.tgm-snake .tgm-row.is-p3') === 1);
  check('data: long name cut with ellipsis', await p.locator('.tgm-snake .tgm-row.is-p1 .tgm-who').evaluate(n => n.scrollWidth > n.clientWidth && getComputedStyle(n).textOverflow === 'ellipsis'));
  check('data: snake players line', (await txt(p, '.tgm-snake .tgm-foot')) === 'Всего игроков: 340');
  check('data: snake rows carry a fruit icon', await count(p, '.tgm-snake .tgm-row .tgm-fruit') === 4);
  check('data: blocks preview = top 3 + gap + my row 5 with lines', await count(p, '.tgm-blocks .tgm-row') === 4 && (await txt(p, '.tgm-blocks .tgm-row.is-me .tgm-n')) === '5' && (await txt(p, '.tgm-blocks .tgm-row.is-me .tgm-lines')) === '25 линий' && (await txt(p, '.tgm-blocks .tgm-row.is-p1 .tgm-lines')) === '29 линий');
  check('data: blocks players line', (await txt(p, '.tgm-blocks .tgm-foot')) === 'Всего игроков: 57');
  check('data: snake level switch starts on «Лёгкий»', (await p.locator('.tgm-snake .tgm-lv[aria-checked="true"]').textContent()) === 'Лёгкий');
  const firstEasy = await txt(p, '.tgm-snake .tgm-row.is-p1 .tgm-score');
  await p.locator('.tgm-snake .tgm-lv[data-lv="medium"]').click();
  await p.waitForTimeout(150);
  check('level: medium switches the top (me is #2, no gap)', (await txt(p, '.tgm-snake .tgm-row.is-p1 .tgm-score')) !== firstEasy && await count(p, '.tgm-snake .tgm-row') === 3 && await count(p, '.tgm-snake .tgm-gap') === 0 && (await txt(p, '.tgm-snake .tgm-row.is-me .tgm-n')) === '2', { firstEasy });
  check('level: medium players line', (await txt(p, '.tgm-snake .tgm-foot')) === 'Всего игроков: 120');
  check('level: haptic selection on switch', (await tgCalls(p)).includes('haptic.select'));
  check('level: Play label follows the level', (await p.locator('.tgm-snake .tgm-play').getAttribute('aria-label')) === 'Играть: Змейка, Средний');
  await p.locator('.tgm-snake .tgm-lv[data-lv="medium"]').focus();
  await p.keyboard.press('ArrowRight');
  await p.waitForTimeout(150);
  check('level: arrow key moves to «Сложный»', (await p.locator('.tgm-snake .tgm-lv[aria-checked="true"]').textContent()) === 'Сложный');
  check('level: hard has an empty top note and 0 players', (await txt(p, '.tgm-snake .tgm-note')) === 'Пока никто не играл' && await count(p, '.tgm-snake .tgm-row') === 0 && (await txt(p, '.tgm-snake .tgm-foot')) === 'Всего игроков: 0');
  check('level: no extra requests while switching', log.length === 1, log.length);
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(600);
  check('level: choice remembered after reload', (await p.locator('.tgm-snake .tgm-lv[aria-checked="true"]').textContent()) === 'Сложный');
  await p.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await p.waitForTimeout(400);
  check('pageshow persisted: tops fetched again, BackButton hidden again', log.filter(x => x.act === 'tops').length === 3 && (await tgCalls(p)).filter(x => x === 'back.hide').length >= 2, { n: log.length });
  await clean(p, errs, 'data');
  await ctx.close();
}

if (want.has('sheet')) {
  const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 844 } });
  const opener = p.locator('.tgm-snake .tgm-btn-top');
  await opener.click();
  await p.locator('.tgm-sheet .tgm-row').first().waitFor({ state: 'visible' });
  check('sheet: opens as a dialog', await p.locator('.tgm-sheet').isVisible() && (await p.locator('.tgm-sheet').getAttribute('role')) === 'dialog' && (await p.locator('.tgm-sheet').getAttribute('aria-modal')) === 'true');
  check('sheet: title', (await txt(p, '.tgm-sheet-title')) === 'Топ — Змейка');
  check('sheet: 10 rows + gap + my pinned row 27', await count(p, '.tgm-sheet .tgm-row') === 11 && await count(p, '.tgm-sheet .tgm-gap') === 1 && (await txt(p, '.tgm-sheet .tgm-row.is-tail .tgm-n')) === '27');
  const pinned = await p.evaluate(() => { const me = document.querySelector('.tgm-sheet .tgm-row.is-tail'); const l = document.querySelector('.tgm-sheet .tgm-list').getBoundingClientRect(); const a = me.getBoundingClientRect(); return a.bottom <= l.bottom + 1 && a.top >= l.top - 1 && a.bottom <= window.innerHeight; });
  check('sheet: my row visible without scrolling', pinned);
  check('sheet: long name cut', await p.locator('.tgm-sheet .tgm-row.is-p1 .tgm-who').evaluate(n => n.scrollWidth > n.clientWidth));
  check('sheet: players footer', (await txt(p, '.tgm-sheet-foot')) === 'Всего игроков: 340');
  check('sheet: page behind does not scroll', await p.evaluate(() => getComputedStyle(document.documentElement).overflow === 'hidden'));
  check('sheet: focus on close button', await p.evaluate(() => document.activeElement && document.activeElement.classList.contains('tgm-x')));
  let calls = await tgCalls(p);
  check('sheet: Telegram Back button shown with a handler', calls.includes('back.onClick') && calls.includes('back.show'), calls);
  check('sheet: no extra request when tops are fresh', log.length === 1, log.length);
  await p.screenshot({ path: `${OUT}/games-sheet-390-dark.png` });
  await p.locator('.tgm-sheet .tgm-lv[data-lv="medium"]').click();
  await p.waitForTimeout(200);
  check('sheet: level switch inside the sheet changes its top', await count(p, '.tgm-sheet .tgm-row') === 10 && await count(p, '.tgm-sheet .tgm-gap') === 0 && (await txt(p, '.tgm-sheet .tgm-row.is-me .tgm-n')) === '2');
  check('sheet: and the card follows', (await p.locator('.tgm-snake .tgm-lv[aria-checked="true"]').textContent()) === 'Средний' && (await txt(p, '.tgm-snake .tgm-row.is-me .tgm-n')) === '2');
  await p.locator('.tgm-sheet .tgm-x').click();
  check('sheet: × closes it', !(await p.locator('.tgm-sheet').isVisible()) && await p.evaluate(() => getComputedStyle(document.documentElement).overflow !== 'hidden'));
  check('sheet: focus back on «Топ»', await p.evaluate(() => document.activeElement && document.activeElement.classList.contains('tgm-btn-top') && !!document.activeElement.closest('.tgm-snake')));
  calls = await tgCalls(p);
  check('sheet: Back button hidden and handler removed on close', calls.includes('back.offClick') && calls.lastIndexOf('back.hide') > calls.lastIndexOf('back.show'), calls);
  await p.locator('.tgm-blocks .tgm-btn-top').click();
  await p.locator('.tgm-sheet .tgm-row').first().waitFor({ state: 'visible' });
  check('sheet: blocks title, no level switch', (await txt(p, '.tgm-sheet-title')) === 'Топ — Блоксы' && !(await p.locator('.tgm-sheet .tgm-levels').isVisible()));
  check('sheet: blocks 10 rows, me #5 highlighted in place', await count(p, '.tgm-sheet .tgm-row') === 10 && await count(p, '.tgm-sheet .tgm-row.is-tail') === 0 && (await txt(p, '.tgm-sheet .tgm-row.is-me .tgm-n')) === '5' && await count(p, '.tgm-sheet .tgm-lines') === 10);
  await p.keyboard.press('Escape');
  check('sheet: Esc closes', !(await p.locator('.tgm-sheet').isVisible()));
  await p.locator('.tgm-blocks .tgm-btn-top').click();
  await p.locator('.tgm-sheet-card').waitFor({ state: 'visible' });
  await p.mouse.click(195, 30);
  check('sheet: tap on the dimmed page closes', !(await p.locator('.tgm-sheet').isVisible()));
  await clean(p, errs, 'sheet');
  await ctx.close();
}

if (want.has('play')) {
  for (const [lv, key] of [['easy', 'snake'], ['medium', 'snake_medium'], ['hard', 'snake_hard']]) {
    const { ctx, p, errs, navs } = await open({ viewport: { width: 390, height: 844 } }, { hash: HASH });
    if (lv !== 'easy') { await p.locator(`.tgm-snake .tgm-lv[data-lv="${lv}"]`).click(); }
    await p.locator('.tgm-snake .tgm-play').click();
    await p.waitForURL(u => u.pathname === '/tg-app', { timeout: 10000 });
    const u = new URL(p.url());
    check(`play: snake ${lv} → ${key} with from=games and the Telegram hash`, u.searchParams.get('tgWebAppStartParam') === key && u.searchParams.get('from') === 'games' && u.hash === HASH && navs.length === 1, p.url());
    await clean(p, errs, 'play ' + lv);
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open({ viewport: { width: 390, height: 844 } }, { hash: HASH });
    await p.locator('.tgm-blocks .tgm-play').click();
    await p.waitForURL(u => u.pathname === '/tg-app', { timeout: 10000 });
    const u = new URL(p.url());
    check('play: blocks → blocks with from=games', u.searchParams.get('tgWebAppStartParam') === 'blocks' && u.searchParams.get('from') === 'games' && u.hash === HASH, p.url());
    await clean(p, errs, 'play blocks');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open({ viewport: { width: 390, height: 844 } }, { hash: HASH });
    await p.locator('.tgm-blocks .tgm-btn-top').click();
    await p.locator('.tgm-sheet .tgm-play').click();
    await p.waitForURL(u => u.pathname === '/tg-app', { timeout: 10000 });
    check('play: Play inside the blocks sheet → blocks', new URL(p.url()).searchParams.get('tgWebAppStartParam') === 'blocks');
    await clean(p, errs, 'play sheet');
    await ctx.close();
  }
  {
    const { ctx, p } = await open({ viewport: { width: 390, height: 844 } }, { hash: HASH });
    const r = await p.evaluate(() => {
      const btn = document.querySelector('.tgm-snake .tgm-play');
      btn.click();
      btn.click();
      return { calls: window.__tg.slice(), going: btn.classList.contains('is-going'), impacts: window.__tg.filter(x => x === 'haptic.impact').length };
    });
    check('play: light haptic on tap, button marked as going, double tap ignored', r.going && r.impacts === 1, r);
    await ctx.close();
  }
}

if (want.has('notg')) {
  const { ctx, p, errs, log, navs } = await open({ viewport: { width: 390, height: 844 } }, { noTg: true, local: { 'ts-best': '42', 'tb-best': '3100' } });
  check('no Telegram: no requests', log.length === 0, log);
  check('no Telegram: quiet notes in both cards', (await txt(p, '.tgm-snake .tgm-note')) === 'Общий топ — в Telegram' && (await txt(p, '.tgm-blocks .tgm-note')) === 'Общий топ — в Telegram');
  check('no Telegram: no retry button', !(await p.locator('.tgm-snake .tgm-retry').isVisible()));
  check('no Telegram: local records shown', (await txt(p, '.tgm-snake .tgm-row.is-local .tgm-score')) === '42' && (await txt(p, '.tgm-blocks .tgm-row.is-local .tgm-score')) === '3100' && (await txt(p, '.tgm-snake .tgm-row.is-local .tgm-who')) === 'Твой рекорд');
  await p.locator('.tgm-snake .tgm-lv[data-lv="hard"]').click();
  check('no Telegram: hard level without a local record shows only the note', await count(p, '.tgm-snake .tgm-row') === 0 && (await txt(p, '.tgm-snake .tgm-note')) === 'Общий топ — в Telegram');
  check('no Telegram: dark by default', await p.evaluate(() => document.documentElement.getAttribute('data-scheme')) === 'dark');
  await p.locator('.tgm-snake .tgm-lv[data-lv="easy"]').click();
  await p.screenshot({ path: `${OUT}/games-notg-390.png` });
  await p.locator('.tgm-snake .tgm-btn-top').click();
  check('no Telegram: sheet shows the same note', (await txt(p, '.tgm-sheet .tgm-note')) === 'Общий топ — в Telegram' && await count(p, '.tgm-sheet .tgm-row') === 0);
  await p.keyboard.press('Escape');
  await p.locator('.tgm-snake .tgm-play').click();
  await p.waitForURL(u => u.pathname === '/tg-app', { timeout: 10000 });
  check('no Telegram: Play still opens the game', new URL(p.url()).searchParams.get('tgWebAppStartParam') === 'snake' && navs.length === 1);
  await clean(p, errs, 'notg');
  await ctx.close();
}

if (want.has('noinit')) {
  const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 844 } }, { init: '', scheme: 'light' });
  check('empty initData: no requests', log.length === 0, log);
  check('empty initData: Telegram note', (await txt(p, '.tgm-snake .tgm-note')) === 'Общий топ — в Telegram');
  check('empty initData: still follows Telegram light scheme', await p.evaluate(() => document.documentElement.getAttribute('data-scheme')) === 'light');
  check('empty initData: BackButton hidden on init', (await tgCalls(p)).includes('back.hide'));
  await clean(p, errs, 'noinit');
  await ctx.close();
}

if (want.has('errors')) {
  for (const api of [{ status: 403 }, { status: 404 }, { status: 429 }, { status: 500 }, { abort: true }]) {
    const tag = api.status || 'network';
    const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 844 } }, { ...api, local: { 'ts-best': '17' } });
    check(`${tag}: one request`, log.length === 1, log.length);
    check(`${tag}: quiet error notes`, (await txt(p, '.tgm-snake .tgm-note')) === 'Топ сейчас недоступен' && (await txt(p, '.tgm-blocks .tgm-note')) === 'Топ сейчас недоступен');
    check(`${tag}: local record still shown`, (await txt(p, '.tgm-snake .tgm-row.is-local .tgm-score')) === '17');
    check(`${tag}: retry button`, await p.locator('.tgm-snake .tgm-retry').isVisible());
    if (tag === 403) { await p.screenshot({ path: `${OUT}/games-error-390.png` }); }
    await p.locator('.tgm-snake .tgm-retry').click();
    await p.waitForTimeout(400);
    check(`${tag}: retry asks again`, log.length === 2, log.length);
    await p.locator('.tgm-snake .tgm-btn-top').click();
    const errNote = await p.waitForFunction(() => document.querySelector('.tgm-sheet .tgm-note').textContent === 'Топ сейчас недоступен', null, { timeout: 5000 }).then(() => true, () => false);
    check(`${tag}: sheet asks again and shows the error note`, errNote && log.length === 3, log.length);
    await p.keyboard.press('Escape');
    check(`${tag}: Play still enabled`, await p.locator('.tgm-snake .tgm-play').isEnabled());
    await clean(p, errs, 'errors ' + tag);
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open({ viewport: { width: 390, height: 844 } }, { delay: 2500, settle: 300 });
    check('loading: skeleton rows while waiting', await count(p, '.tgm-snake .tgm-row.is-skel') === 4 && await count(p, '.tgm-snake .tgm-gap') === 1 && (await p.locator('#tgm').getAttribute('data-tops')) === 'wait');
    await p.screenshot({ path: `${OUT}/games-loading-390.png` });
    await p.locator('.tgm-snake .tgm-row.is-p1').waitFor({ state: 'visible', timeout: 6000 });
    check('loading: rows replace the skeleton', await count(p, '.tgm-snake .tgm-row.is-skel') === 0);
    await clean(p, errs, 'loading');
    await ctx.close();
  }
}

if (want.has('empty')) {
  const { ctx, p, errs } = await open({ viewport: { width: 390, height: 844 } }, { games: emptyFixture() });
  check('empty: both cards say nobody played', (await txt(p, '.tgm-snake .tgm-note')) === 'Пока никто не играл' && (await txt(p, '.tgm-blocks .tgm-note')) === 'Пока никто не играл');
  check('empty: players 0', (await txt(p, '.tgm-blocks .tgm-foot')) === 'Всего игроков: 0');
  await p.locator('.tgm-blocks .tgm-btn-top').click();
  check('empty: sheet says nobody played', (await txt(p, '.tgm-sheet .tgm-note')) === 'Пока никто не играл');
  await p.keyboard.press('Escape');
  await p.screenshot({ path: `${OUT}/games-empty-390.png` });
  await clean(p, errs, 'empty');
  await ctx.close();
}

if (want.has('widths')) {
  for (const [w, h] of [[360, 740], [390, 844], [430, 932], [600, 760], [320, 640]]) {
    const { ctx, p, errs } = await open({ viewport: { width: w, height: h }, isMobile: w < 600, hasTouch: w < 600 });
    const o = await noOverflow(p);
    check(`${w}px: no horizontal overflow`, o.sw <= o.iw && o.bad.length === 0, o);
    const lv = await p.evaluate(() => [...document.querySelectorAll('.tgm-snake .tgm-lv-name')].every(n => n.scrollWidth <= n.clientWidth));
    check(`${w}px: level names fit`, lv);
    const cap = await p.evaluate(() => [...document.querySelectorAll('.tgm-cap')].every(n => n.getBoundingClientRect().bottom <= n.parentNode.getBoundingClientRect().bottom - 4));
    check(`${w}px: card captions fit their art`, cap);
    await p.locator('.tgm-snake .tgm-btn-top').click();
    await p.locator('.tgm-sheet .tgm-row').first().waitFor({ state: 'visible' });
    await p.waitForTimeout(700);
    const s = await p.evaluate(() => { const r = document.querySelector('.tgm-sheet-card').getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, ih: innerHeight, iw: innerWidth }; });
    check(`${w}px: sheet fits the viewport`, s.top >= 0 && s.bottom <= s.ih + 0.5 && s.left >= 0 && s.right <= s.iw + 0.5, s);
    if (w === 360 || w === 600) {
      await p.keyboard.press('Escape');
      await p.screenshot({ path: `${OUT}/games-${w}-dark.png`, fullPage: true });
    }
    await clean(p, errs, `${w}px`);
    await ctx.close();
  }
}

if (want.has('mafia')) {
  const lum = hex => {
    const m = hex.trim().match(/^#([0-9a-f]{6})$/i);
    const n = parseInt(m[1], 16);
    const ch = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * ch(n >> 16 & 255) + 0.7152 * ch(n >> 8 & 255) + 0.0722 * ch(n & 255);
  };
  const rgbHex = c => { const m = c.match(/\d+/g).slice(0, 3).map(Number); return '#' + m.map(v => v.toString(16).padStart(2, '0')).join(''); };
  const ratio = (a, b2) => { const x = lum(a), y = lum(b2); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const rgb = c => c.match(/\d+/g).slice(0, 3).map(Number);
  const red = c => { const [r, g, bl] = rgb(c); return r > 200 && g < 90 && bl < 110; };
  const warm = c => { const [r, g, bl] = rgb(c); return r > 240 && g > 180 && bl < 150; };
  const hit = (a, c) => a.l < c.r && c.l < a.r && a.t < c.b && c.t < a.b;
  for (const scheme of ['dark', 'light']) {
    for (const [w, h] of [[320, 640], [360, 740], [390, 844], [430, 932], [600, 760]]) {
      const tag = `mafia ${w}px ${scheme}`;
      const { ctx, p, errs, log } = await open({ viewport: { width: w, height: h }, isMobile: w < 600, hasTouch: w < 600 }, { scheme });
      await p.locator('.tgm-mafia').scrollIntoViewIfNeeded();
      await p.waitForTimeout(150);
      const m = await p.evaluate(() => {
        const box = n => { const r = n.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
        const lines = n => { const rg = document.createRange(); rg.selectNodeContents(n); return [...rg.getClientRects()].map(r => ({ l: r.left, t: r.top, r: r.right, b: r.bottom })); };
        const card = document.querySelector('.tgm-mafia');
        const art = card.querySelector('.tgm-art');
        const eye = card.querySelector('.tgm-win.is-eye');
        const root = getComputedStyle(document.documentElement);
        const word = card.querySelector('.tgm-word');
        return {
          scheme: document.documentElement.getAttribute('data-scheme'),
          art: box(art),
          cap: box(card.querySelector('.tgm-cap')),
          eye: box(eye),
          moon: box(card.querySelector('.tgm-moon')),
          town: box(card.querySelector('.tgm-town')),
          text: lines(card.querySelector('.tgm-name')).concat(lines(card.querySelector('.tgm-desc'))),
          wordRects: word.getClientRects().length,
          ico: box(card.querySelector('.tgm-mafia-ico')),
          how: box(card.querySelector('.tgm-mafia-how')),
          body: box(card.querySelector('.tgm-body')),
          eyeFill: getComputedStyle(eye).fill,
          litFill: getComputedStyle(card.querySelector('.tgm-win.is-lit')).fill,
          bldFill: getComputedStyle(card.querySelector('.tgm-bld')).fill,
          skyA: root.getPropertyValue('--mf-sky-a'),
          skyB: root.getPropertyValue('--mf-sky-b'),
          name: getComputedStyle(card.querySelector('.tgm-name')).color,
          desc: getComputedStyle(card.querySelector('.tgm-desc')).color,
          hint: getComputedStyle(card.querySelector('.tgm-mafia-how')).color,
          frame: getComputedStyle(document.body).backgroundColor,
          glowAnim: getComputedStyle(card.querySelector('.tgm-eye-glow')).animationName
        };
      });
      check(`${tag}: scheme applied`, m.scheme === scheme, m.scheme);
      const o = await noOverflow(p);
      check(`${tag}: no horizontal overflow`, o.sw <= o.iw && o.bad.length === 0, o);
      check(`${tag}: caption fits the art`, m.cap.b <= m.art.b - 4 && m.text.every(r => r.r <= m.art.r - 8), { cap: m.cap, art: m.art });
      check(`${tag}: skyline spans the art and sits on its bottom`, Math.abs(m.town.l - m.art.l) < 1 && Math.abs(m.town.r - m.art.r) < 1 && Math.abs(m.town.b - m.art.b) < 1, { town: m.town, art: m.art });
      check(`${tag}: red window fully inside the art`, m.eye.w > 1.5 && m.eye.l >= m.art.l + 6 && m.eye.r <= m.art.r - 6 && m.eye.t >= m.art.t + 6 && m.eye.b <= m.art.b - 4, { eye: m.eye, art: m.art });
      check(`${tag}: red window not under the caption text`, m.text.every(r => !hit(r, m.eye)), { eye: m.eye });
      check(`${tag}: moon inside the art, clear of the caption`, m.moon.l >= m.art.l && m.moon.r <= m.art.r && m.moon.t >= m.art.t && m.text.every(r => !hit(r, m.moon)), { moon: m.moon });
      check(`${tag}: red window is red, lit windows warm`, red(m.eyeFill) && warm(m.litFill), { eye: m.eyeFill, lit: m.litFill });
      check(`${tag}: lead readable on the sky (>= 4.5:1)`, ratio(rgbHex(m.desc), m.skyA) >= 4.5 && ratio(rgbHex(m.name), m.skyA) >= 4.5, { desc: m.desc, name: m.name, sky: m.skyA, r: ratio(rgbHex(m.desc), m.skyA).toFixed(2) });
      check(`${tag}: buildings stand out from the sky`, ratio(rgbHex(m.bldFill), m.skyB) >= 1.5, { bld: m.bldFill, sky: m.skyB });
      check(`${tag}: «мафия» stays on one line`, m.wordRects === 1, m.wordRects);
      check(`${tag}: hint icon 44px and hint inside the card body`, m.ico.w >= 44 && m.ico.h >= 44 && m.how.l >= m.body.l && m.how.r <= m.body.r + 0.5 && m.how.b <= m.body.b + 0.5, { ico: m.ico, how: m.how, body: m.body });
      check(`${tag}: eye glow pulses`, m.glowAnim === 'tgm-eye', m.glowAnim);
      check(`${tag}: mafia adds no requests`, log.length === 1 && log[0].act === 'tops', log);
      if (w === 390) {
        await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        await p.waitForTimeout(250);
        await p.screenshot({ path: `${OUT}/games-mafia-390-${scheme}.png` });
      }
      if (w === 320 || w === 600) {
        await p.locator('.tgm-mafia').screenshot({ path: `${OUT}/games-mafia-card-${w}-${scheme}.png` });
      }
      await clean(p, errs, tag);
      await ctx.close();
    }
  }
}

if (want.has('motion')) {
  const { ctx, p, errs } = await open({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  await p.waitForLoadState('networkidle');
  const pixels = () => p.locator('.tgm-snake .tgm-canvas').evaluate(c => c.toDataURL());
  const a = await pixels();
  await p.waitForTimeout(700);
  const bb = await pixels();
  check('reduced motion: snake art stays still', a === bb);
  check('reduced motion: mafia red window does not pulse', await p.locator('.tgm-eye-glow').evaluate(n => getComputedStyle(n).animationName) === 'none');
  await clean(p, errs, 'motion reduce');
  await ctx.close();
  const r2 = await open({ viewport: { width: 390, height: 844 } });
  const c1 = await r2.p.locator('.tgm-snake .tgm-canvas').screenshot();
  await r2.p.waitForTimeout(700);
  const c2 = await r2.p.locator('.tgm-snake .tgm-canvas').screenshot();
  check('motion: snake art is alive', Buffer.compare(c1, c2) !== 0);
  await r2.ctx.close();
}

if (want.has('shots')) {
  for (const scheme of ['dark', 'light']) {
    const { ctx, p, errs } = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, { scheme });
    check(`shots ${scheme}: scheme applied`, await p.evaluate(() => document.documentElement.getAttribute('data-scheme')) === scheme);
    await p.waitForTimeout(400);
    await p.screenshot({ path: `${OUT}/games-390-${scheme}.png` });
    await p.screenshot({ path: `${OUT}/games-390-${scheme}-full.png`, fullPage: true });
    await p.locator('.tgm-snake .tgm-btn-top').click();
    await p.locator('.tgm-sheet .tgm-row').first().waitFor({ state: 'visible' });
    await p.waitForTimeout(600);
    await p.screenshot({ path: `${OUT}/games-sheet-390-${scheme}.png` });
    await clean(p, errs, 'shots ' + scheme);
    await ctx.close();
  }
}

console.log(fails ? `FAILED ${fails}` : 'ALL PASSED');
await b.close();
process.exitCode = fails ? 1 : 0;
