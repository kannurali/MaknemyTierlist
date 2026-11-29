// Browser check for the snake in the Mini App (/tg-app?tgWebAppStartParam=snake,
// snake_medium, snake_hard): start, death, «Ещё раз» and the shared top.
// Real keys, clicks and touch gestures (CDP Input.dispatchTouchEvent) drive
// the game. telegram-web-app.js is a stub (with or without initData), the
// page gets the site's Telegram CSP from public_html/.htaccess, and
// /api/tg_game.php is answered by page.route, so no real server state is
// touched. data-phase, data-head and data-food on #ts make the runs readable.
//
//   node tools/check-tg-snake-top-ui.mjs [basic,levels,end,zero,nonet,hooks,errors,touch,shots] [http://127.0.0.1:9481] [out-dir]
//
// Needs a PHP server over public_html and Playwright next to this script
// (tools/node_modules, Chrome through channel: 'chrome').
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const want = new Set((process.argv[2] || 'basic,levels,end,zero,nonet,hooks,errors,touch,shots').split(','));
const ORIGIN = process.argv[3] || 'http://127.0.0.1:9481';
const OUT = path.resolve(process.argv[4] || path.join(HERE, 'scratch_tg_snake_shots'));
fs.mkdirSync(OUT, { recursive: true });
const HTACCESS = fs.readFileSync(path.join(HERE, '..', 'public_html', '.htaccess'), 'utf8');
const CSP = HTACCESS.split('\n').filter(l => l.includes('Header always set Content-Security-Policy') && l.includes('telegram.org'))[0].match(/"(.+)"/)[1];
const RUN = '1764400000.' + 'b'.repeat(32);
const INIT = 'query_id=1&user=%7B%22id%22%3A1%7D&hash=x';
const LEVEL_NAME = { snake: 'Лёгкий', snake_medium: 'Средний', snake_hard: 'Сложный' };
const b = await chromium.launch({ channel: 'chrome' });
let fails = 0;
function check(name, ok, info) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  ' + JSON.stringify(info) : ''));
  if (!ok) { fails++; }
}
function tgStub(init, scheme) {
  return `window.Telegram={WebApp:{version:'8.0',platform:'ios',colorScheme:'${scheme || 'dark'}',themeParams:{},initData:${JSON.stringify(init)},initDataUnsafe:{user:{id:1,first_name:'Тест'}},
ready(){},expand(){},close(){},isVersionAtLeast(){return true},disableVerticalSwipes(){},enableClosingConfirmation(){},
onEvent(){},offEvent(){},setHeaderColor(){},setBackgroundColor(){},setBottomBarColor(){},
HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}}}};`;
}
function topRows() {
  const rows = [];
  for (let i = 1; i <= 10; i++) {
    rows.push({ n: i, name: i === 1 ? 'Очень-очень длинное имя игрока для проверки многоточия' : 'Игрок ' + i, score: 120 - i * 9, lines: 0, me: false });
  }
  return rows;
}
async function open(opts, game, q, api) {
  api = api || {};
  const ctx = await b.newContext(opts);
  const p = await ctx.newPage();
  p.setDefaultNavigationTimeout(45000);
  p.setDefaultTimeout(15000);
  const errs = [];
  const log = [];
  p.on('console', m => {
    if (m.type() !== 'error' && m.type() !== 'warning') { return; }
    if (api.status && m.text().includes('Failed to load resource')) { return; }
    errs.push(m.type() + ': ' + m.text());
  });
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.route('https://telegram.org/**', r => r.fulfill({ body: api.noTg ? '' : tgStub(api.init === undefined ? INIT : api.init, api.scheme), contentType: 'text/javascript' }));
  await p.route(u => u.pathname === '/tg-app.php', async r => {
    const res = await r.fetch();
    await r.fulfill({ response: res, headers: { ...res.headers(), 'content-security-policy': CSP } });
  });
  await p.route(u => u.pathname === '/api/tg_game.php', async r => {
    let body = {};
    try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) { body = {}; }
    log.push(body);
    if (api.status) {
      await r.fulfill({ status: api.status, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'x' }) });
      return;
    }
    const extra = { top: topRows(), me: { place: 27, best: 14, lines: 0 }, players: 340 };
    if (body.act === 'start') { await r.fulfill({ json: { ok: true, run: RUN } }); return; }
    if (body.act === 'end') { await r.fulfill({ json: { ok: true, best: api.best || body.score, record: !!api.record, ...extra } }); return; }
    await r.fulfill({ json: { ok: true, ...extra } });
  });
  await p.goto(`${ORIGIN}/tg-app.php?tgWebAppStartParam=${game}${q || ''}`, { waitUntil: 'load' });
  await p.waitForTimeout(700);
  return { ctx, p, errs, log };
}
const attr = (p, n) => p.locator('#ts').getAttribute(n);
const phase = p => attr(p, 'data-phase');
const txt = (p, sel) => p.locator(sel).first().textContent();
const acts = log => log.map(x => x.act);
async function waitPhase(p, ph, ms = 6000) {
  for (let t = 0; t < ms; t += 50) { if (await phase(p) === ph) { return true; } await p.waitForTimeout(50); }
  return false;
}
async function dieUp(p) {
  await p.keyboard.press('ArrowUp');
  await waitPhase(p, 'over', 8000);
  await p.locator('.ts-over .ts-card-btns .ts-btn-main').waitFor({ state: 'visible', timeout: 4000 });
  await p.waitForTimeout(300);
}
const KEY = { right: 'ArrowRight', left: 'ArrowLeft', up: 'ArrowUp', down: 'ArrowDown' };
const OPP = { right: 'left', left: 'right', up: 'down', down: 'up' };
async function eatOne(p) {
  let last = 'right';
  for (let i = 0; i < 600; i++) {
    if (parseInt(await txt(p, '.ts-stat-main'), 10) >= 1) { return true; }
    const h = (await attr(p, 'data-head') || '').split(',').map(Number);
    const f = (await attr(p, 'data-food') || '').split(',').map(Number);
    if (h.length < 2 || f.length < 2 || !Number.isFinite(f[0])) { await p.waitForTimeout(25); continue; }
    let dir = h[0] < f[0] ? 'right' : h[0] > f[0] ? 'left' : h[1] < f[1] ? 'down' : 'up';
    if (dir === OPP[last]) { dir = h[1] < 7 ? 'down' : 'up'; }
    if (dir !== last || i === 0) {
      await p.keyboard.press(KEY[dir]);
      last = dir;
    }
    await p.waitForTimeout(25);
  }
  return false;
}
async function touchKit(p) {
  const cdp = await p.context().newCDPSession(p);
  const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const board = await p.locator('.ts-board').boundingBox();
  const cx = board.x + board.width / 2;
  const cy = board.y + board.height / 2;
  async function swipe(dx, dy) {
    await send('touchStart', [{ x: cx, y: cy, id: 1 }]);
    for (let i = 1; i <= 8; i++) { await send('touchMove', [{ x: cx + dx * i / 8, y: cy + dy * i / 8, id: 1 }]); await p.waitForTimeout(12); }
    await send('touchEnd', []);
    await p.waitForTimeout(60);
  }
  async function tap(x, y) {
    await send('touchStart', [{ x, y, id: 1 }]);
    await p.waitForTimeout(40);
    await send('touchEnd', []);
    await p.waitForTimeout(80);
  }
  return { swipe, tap };
}

if (want.has('basic')) {
  const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 780 } }, 'snake', '', { noTg: true });
  check('ready phase and start chip', await phase(p) === 'ready' && await p.locator('.ts-chip').isVisible());
  check('header has the level pill and the «Топ» pill', (await txt(p, '.ts-level')) === 'Лёгкий' && await p.locator('.ts-topbtn').isVisible());
  await p.keyboard.press('ArrowUp');
  check('arrow starts the game', await phase(p) === 'live');
  await waitPhase(p, 'over', 8000);
  await p.locator('.ts-over .ts-card-btns .ts-btn-main').waitFor({ state: 'visible', timeout: 4000 });
  check('hitting the wall ends the game with a card', ['Игра окончена', 'Новый рекорд!'].includes(await txt(p, '.ts-card-title')));
  check('outside Telegram: quiet place line, no requests', (await txt(p, '.ts-card-place')) === 'Общий топ — в Telegram' && log.length === 0, acts(log));
  await p.locator('.ts-over .ts-card-btns .ts-btn-main').click();
  check('«Ещё раз» brings back ready', await waitPhase(p, 'ready', 2000));
  await p.keyboard.press('ArrowDown');
  check('and the next game starts', await phase(p) === 'live');
  await p.keyboard.press('Space');
  check('space pauses', await phase(p) === 'paused' && await p.locator('.ts-over.is-pause').isVisible());
  check('pause card hides place and «Топ»', !(await p.locator('.ts-card-place').isVisible()) && !(await p.locator('.ts-card-top').isVisible()));
  check('no console errors (basic)', errs.length === 0, errs);
  await ctx.close();
}

if (want.has('levels')) {
  for (const game of ['snake', 'snake_medium', 'snake_hard']) {
    const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 780 } }, game, '', {});
    await p.locator('.ts-topbtn').click();
    await p.locator('.ts-top-row').first().waitFor({ state: 'visible' });
    check(`${game}: top title`, (await txt(p, '.ts-top-title')) === 'Топ — Змейка · ' + LEVEL_NAME[game], await txt(p, '.ts-top-title'));
    check(`${game}: top asked with its game`, log.length === 1 && log[0].act === 'top' && log[0].game === game && log[0].init === INIT, log);
    await p.keyboard.press('ArrowUp');
    check(`${game}: keys do nothing while top is open`, await phase(p) === 'ready');
    await p.keyboard.press('Escape');
    check(`${game}: Esc closes top`, !(await p.locator('.ts-top').isVisible()));
    await p.keyboard.press('ArrowUp');
    await p.waitForTimeout(150);
    const st = log.filter(x => x.act === 'start');
    check(`${game}: start sent with its game`, st.length === 1 && st[0].game === game, log);
    check(`no console errors (${game})`, errs.length === 0, errs);
    await ctx.close();
  }
}

if (want.has('end')) {
  const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 780 } }, 'snake', '', { best: 77, record: false });
  const ate = await eatOne(p);
  check('steered to a fruit', ate);
  await p.keyboard.press('ArrowUp');
  await waitPhase(p, 'over', 9000);
  await p.locator('.ts-over .ts-card-btns .ts-btn-main').waitFor({ state: 'visible', timeout: 4000 });
  await p.waitForTimeout(400);
  const en = log.filter(x => x.act === 'end');
  const e = en[0] || {};
  const shown = parseInt(await txt(p, '.ts-card-num'), 10);
  check('end sent once with run, score and steps', en.length === 1 && e.run === RUN && e.game === 'snake' && Number.isInteger(e.score) && Number.isInteger(e.steps), e);
  check('end: score = eaten fruits, steps >= score', e.score === shown && e.score >= 1 && e.steps >= e.score, { e, shown });
  check('over card: place from server', (await txt(p, '.ts-card-place')) === '27-е место из 340');
  check('server record=false flips "Новый рекорд!"', (await txt(p, '.ts-card-title')) === 'Игра окончена', await txt(p, '.ts-card-title'));
  check('server best raises header record and ts-best', (await txt(p, '.ts-stat:nth-child(2) .ts-stat-v')) === '77' && await p.evaluate(() => localStorage.getItem('ts-best')) === '77');
  await p.locator('.ts-card-top').click();
  await p.locator('.ts-top-row').first().waitFor({ state: 'visible' });
  check('top: 10 rows, divider, my row 27 highlighted', await p.locator('.ts-top-row').count() === 11 && await p.locator('.ts-top-gap').count() === 1 && (await p.locator('.ts-top-row.is-me .ts-top-n').textContent()) === '27');
  const pinned = await p.evaluate(() => { const me = document.querySelector('.ts-top-row.is-me'); const l = document.querySelector('.ts-top-list'); const a = me.getBoundingClientRect(); const c = l.getBoundingClientRect(); return a.bottom <= c.bottom + 1 && a.top >= c.top - 1; });
  check('top: my row is visible without scrolling', pinned);
  const cut = await p.locator('.ts-top-row').first().locator('.ts-top-name').evaluate(n => n.scrollWidth > n.clientWidth);
  check('top: long name cut', cut);
  check('top: players footer', (await txt(p, '.ts-top-foot')) === 'Всего игроков: 340');
  await p.locator('.ts-top .ts-btn-main').click();
  await p.locator('.ts-over .ts-card-btns .ts-btn-main').click();
  await waitPhase(p, 'ready', 2000);
  await p.keyboard.press('ArrowUp');
  await p.waitForTimeout(150);
  check('next game sends a new start', log.filter(x => x.act === 'start').length === 2);
  check('no console errors (end)', errs.length === 0, errs);
  await ctx.close();
}

if (want.has('zero')) {
  const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 780 } }, 'snake_hard', '', {});
  await dieUp(p);
  check('score 0: no end, top asked instead', acts(log).join(',') === 'start,top', acts(log));
  check('score 0: place line still shown', (await txt(p, '.ts-card-place')) === '27-е место из 340');
  check('no console errors (zero)', errs.length === 0, errs);
  await ctx.close();
}

if (want.has('nonet')) {
  const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 780 } }, 'snake', '', { init: '' });
  await dieUp(p);
  check('empty initData: no requests', log.length === 0, acts(log));
  await p.locator('.ts-card-top').click();
  check('empty initData: top note', (await txt(p, '.ts-top-note')) === 'Общий топ — в Telegram' && log.length === 0);
  check('no console errors (nonet)', errs.length === 0, errs);
  await ctx.close();
}

if (want.has('hooks')) {
  for (const q of ['&speed=6', '&seed=2', '&slow=1']) {
    const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 780 } }, 'snake_medium', q, {});
    await dieUp(p);
    check(`hook ${q}: no start/end`, log.length === 0, acts(log));
    check(`hook ${q}: test-mode place line`, (await txt(p, '.ts-card-place')) === 'Тестовый режим, без топа');
    check(`no console errors (hook ${q})`, errs.length === 0, errs);
    await ctx.close();
  }
}

if (want.has('errors')) {
  for (const status of [403, 404, 500]) {
    const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 780 } }, 'snake', '', { status });
    await dieUp(p);
    check(`${status}: start tried, no end without a run`, acts(log).join(',') === 'start,top', acts(log));
    check(`${status}: quiet place line`, (await txt(p, '.ts-card-place')) === 'Топ сейчас недоступен');
    await p.locator('.ts-card-top').click();
    await p.waitForTimeout(300);
    check(`${status}: quiet note in top`, (await txt(p, '.ts-top-note')) === 'Топ сейчас недоступен');
    await p.locator('.ts-top .ts-btn-main').click();
    await p.locator('.ts-over .ts-card-btns .ts-btn-main').click();
    check(`${status}: «Ещё раз» still works`, await waitPhase(p, 'ready', 2000));
    check(`no page errors (${status})`, errs.length === 0, errs);
    await ctx.close();
  }
}

if (want.has('touch')) {
  const { ctx, p, errs } = await open({ viewport: { width: 390, height: 720 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, 'snake', '', {});
  const t = await touchKit(p);
  const bb = await p.locator('.ts-topbtn').boundingBox();
  await t.tap(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await p.locator('.ts-top-row').first().waitFor({ state: 'visible' });
  check('touch: tap on «Топ» opens top, game stays ready', await phase(p) === 'ready');
  await t.swipe(0, -80);
  check('touch: swipes do nothing while top is open', await phase(p) === 'ready');
  await p.waitForTimeout(800);
  const ta = await p.locator('.ts-top-list').evaluate(n => getComputedStyle(n).touchAction);
  check('touch: list can scroll inside the overlay', ta === 'pan-y', ta);
  const cb = await p.locator('.ts-top .ts-btn-main').boundingBox();
  await t.tap(cb.x + cb.width / 2, cb.y + cb.height / 2);
  check('touch: «Закрыть» closes top', !(await p.locator('.ts-top').isVisible()));
  await t.swipe(0, -80);
  check('touch: then a swipe starts the game', await phase(p) === 'live');
  await t.tap(bb.x + bb.width / 2, bb.y + bb.height / 2);
  check('touch: «Топ» during play pauses', await phase(p) === 'paused' && await p.locator('.ts-top').isVisible());
  const vp = await p.evaluate(() => ({ scale: window.visualViewport ? window.visualViewport.scale : 1, sh: document.documentElement.scrollHeight, ih: window.innerHeight, sy: window.scrollY }));
  check('touch: no page scroll or zoom', vp.scale === 1 && vp.sh <= vp.ih && vp.sy === 0, vp);
  check('no console errors (touch)', errs.length === 0, errs);
  await ctx.close();
}

if (want.has('shots')) {
  for (const [w, h, scheme] of [[390, 720, 'dark'], [390, 720, 'light'], [320, 640, 'dark']]) {
    const { ctx, p, errs } = await open({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, 'snake', '', { scheme });
    await p.evaluate(() => localStorage.setItem('ts-best', '42'));
    await p.reload({ waitUntil: 'load' });
    await p.waitForTimeout(600);
    await dieUp(p);
    const vp = await p.evaluate(() => ({ sh: document.documentElement.scrollHeight, ih: window.innerHeight, sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    check(`${w}x${h} ${scheme}: no page scroll`, vp.sh <= vp.ih && vp.sw <= vp.iw, vp);
    const fitCard = await p.evaluate(() => { const c = document.querySelector('.ts-card').getBoundingClientRect(); const b = document.querySelector('.ts-board').getBoundingClientRect(); return c.top >= b.top - 0.5 && c.bottom <= b.bottom + 0.5; });
    check(`${w}x${h} ${scheme}: over card fits the board`, fitCard);
    await p.screenshot({ path: `${OUT}/top-snake-over-${w}-${scheme}.png` });
    await p.locator('.ts-card-top').click();
    await p.locator('.ts-top-row').first().waitFor({ state: 'visible' });
    await p.waitForTimeout(500);
    const fit = await p.evaluate(() => { const c = document.querySelector('.ts-top-card').getBoundingClientRect(); const b = document.querySelector('.ts-board').getBoundingClientRect(); return c.top >= b.top - 0.5 && c.bottom <= b.bottom + 0.5; });
    check(`${w}x${h} ${scheme}: top card fits the board`, fit);
    await p.screenshot({ path: `${OUT}/top-snake-top-${w}-${scheme}.png` });
    check(`no console errors (shots ${w} ${scheme})`, errs.length === 0, errs);
    await ctx.close();
  }
}

console.log(fails ? `FAILED ${fails}` : 'ALL PASSED');
await b.close();
process.exitCode = fails ? 1 : 0;
