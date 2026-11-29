// Browser check for «Блоксы» in the Mini App (/tg-app?tgWebAppStartParam=blocks):
// real keys, clicks and touch gestures drive the game; the page's data-* hooks
// (data-phase, data-piece, data-pos, data-next, data-hold) and ?seed= / ?seq=
// / ?speed= make the runs repeatable. Touch gestures (swipes, taps, double
// taps) go through CDP Input.dispatchTouchEvent, so the page receives real
// pointer events with pointerType "touch".
//
//   node tools/check-tg-blocks-ui.mjs [keys,soft,touch,over,four,calm,shots,top,topme,nonet,hooks,errors,gesturetop,topshots] [http://127.0.0.1:9481] [out-dir] [shot-prefix]
//
// The shared top (top, topme, nonet, hooks, errors, gesturetop, topshots) runs
// with a telegram-web-app.js stub that has non-empty initData, the site's
// Telegram CSP header from public_html/.htaccess, and /api/tg_game.php answered
// by page.route, so no real server state is touched.
//
// Needs a PHP server over public_html and Playwright next to this script
// (tools/node_modules, Chrome through channel: 'chrome'). telegram-web-app.js
// is answered empty, so the game runs as in a plain browser.
//
// Do not send keyboard events from page.evaluate and wait on a phase there:
// the same pattern crashed the tab on the snake ("Target crashed").
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const want = new Set((process.argv[2] || 'keys,soft,touch,over,shots').split(','));
const BASE = (process.argv[3] || 'http://127.0.0.1:9481') + '/tg-app.php?tgWebAppStartParam=blocks';
const OUT = path.resolve(process.argv[4] || path.join(HERE, 'scratch_tg_blocks_shots'));
const PFX = process.argv[5] || 'tbg';
const HTACCESS = fs.readFileSync(path.join(HERE, '..', 'public_html', '.htaccess'), 'utf8');
const CSP = HTACCESS.split('\n').filter(l => l.includes('Header always set Content-Security-Policy') && l.includes('telegram.org'))[0].match(/"(.+)"/)[1];
const RUN = '1764400000.' + 'a'.repeat(32);
function tgStub(init, scheme) {
  return `window.Telegram={WebApp:{version:'8.0',platform:'ios',colorScheme:'${scheme || 'dark'}',themeParams:{},initData:${JSON.stringify(init)},initDataUnsafe:{user:{id:1,first_name:'Тест'}},
ready(){},expand(){},close(){},isVersionAtLeast(){return true},disableVerticalSwipes(){},enableClosingConfirmation(){},
onEvent(){},offEvent(){},setHeaderColor(){},setBackgroundColor(){},setBottomBarColor(){},
HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}}}};`;
}
function topRows(meAt) {
  const rows = [];
  for (let i = 1; i <= 10; i++) {
    rows.push({ n: i, name: i === 1 ? 'Очень-очень длинное имя игрока для проверки многоточия' : i === meAt ? 'Тест' : 'Игрок ' + i, score: 24000 - i * 1700, lines: 130 - i * 9, me: i === meAt });
  }
  return rows;
}
async function openTg(opts, q, api) {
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
  await p.route('https://telegram.org/**', r => r.fulfill({ body: tgStub(api.init === undefined ? 'query_id=1&user=%7B%22id%22%3A1%7D&hash=x' : api.init, api.scheme), contentType: 'text/javascript' }));
  await p.route(u => u.pathname === '/tg-app.php', async r => {
    const res = await r.fetch();
    await r.fulfill({ response: res, headers: { ...res.headers(), 'content-security-policy': CSP } });
  });
  await p.route(u => u.pathname === '/api/tg_game.php', async r => {
    let body = {};
    try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) { body = {}; }
    log.push(body);
    if (api.status) {
      await r.fulfill({ status: api.status, contentType: 'application/json', body: JSON.stringify({ ok: false, error: api.status === 403 ? 'auth' : api.status === 404 ? 'none' : 'oops' }) });
      return;
    }
    const meAt = api.meAt || 0;
    const extra = { top: topRows(meAt), me: meAt ? { place: meAt, best: 24000 - meAt * 1700, lines: 40 } : { place: 27, best: 4200, lines: 31 }, players: 340 };
    if (body.act === 'start') { await r.fulfill({ json: { ok: true, run: RUN } }); return; }
    if (body.act === 'end') { await r.fulfill({ json: { ok: true, best: api.best || body.score, record: !!api.record, ...extra } }); return; }
    await r.fulfill({ json: { ok: true, ...extra } });
  });
  await p.goto(BASE + (q || ''), { waitUntil: 'load' });
  await p.waitForTimeout(600);
  return { ctx, p, errs, log };
}
const acts = log => log.map(x => x.act);
async function playToOver(p) {
  await tapKey(p, 'Enter');
  let drops = 0;
  for (let guard = 0; guard < 80 && await phase(p) === 'live'; guard++) {
    await tapKey(p, 'Space');
    drops++;
    await p.waitForTimeout(20);
  }
  await p.locator('.tb-over .tb-card-btns .tb-btn-main').waitFor({ state: 'visible', timeout: 5000 });
  await p.waitForTimeout(400);
  return drops;
}
fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ channel: 'chrome' });
let fails = 0;
function check(name, ok, info) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  ' + JSON.stringify(info) : ''));
  if (!ok) { fails++; }
}
async function open(opts, q) {
  const ctx = await b.newContext(opts);
  const p = await ctx.newPage();
  p.setDefaultNavigationTimeout(45000);
  p.setDefaultTimeout(15000);
  const errs = [];
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') { errs.push(m.type() + ': ' + m.text()); } });
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.route('https://telegram.org/**', r => r.fulfill({ body: '', contentType: 'text/javascript' }));
  await p.goto(BASE + (q || ''), { waitUntil: 'load' });
  await p.waitForTimeout(600);
  return { ctx, p, errs };
}
const attr = (p, n) => p.locator('#tb').getAttribute(n);
const phase = p => p.locator('html').getAttribute('data-phase');
const txt = (p, sel) => p.locator(sel).first().textContent();
async function waitPiece(p) {
  for (let i = 0; i < 60; i++) { if (await attr(p, 'data-piece')) { return; } await p.waitForTimeout(50); }
}
async function tapKey(p, key, n = 1) {
  for (let i = 0; i < n; i++) { await p.keyboard.press(key); await p.waitForTimeout(40); }
}
const pos = async p => (await attr(p, 'data-pos')).split(',').map(Number);
async function touchKit(p) {
  const cdp = await p.context().newCDPSession(p);
  const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const board = await p.locator('.tb-board').boundingBox();
  const cell = board.width / 10;
  const cx = board.x + board.width / 2;
  const cy = board.y + board.height * 0.45;
  const down = (x, y) => send('touchStart', [{ x, y, id: 1 }]);
  const moveTo = (x, y) => send('touchMove', [{ x, y, id: 1 }]);
  const up = () => send('touchEnd', []);
  async function swipe(dx, dy, opts = {}) {
    const x0 = opts.x ?? cx;
    const y0 = opts.y ?? cy;
    const steps = Math.max(6, Math.ceil(Math.hypot(dx, dy) / 8));
    await down(x0, y0);
    for (let i = 1; i <= steps; i++) {
      await moveTo(x0 + dx * i / steps, y0 + dy * i / steps);
      await p.waitForTimeout(12);
    }
    if (opts.keep) { return; }
    await up();
    await p.waitForTimeout(40);
  }
  async function tap(x = cx, y = cy) {
    await down(x, y);
    await p.waitForTimeout(40);
    await up();
  }
  async function doubleTap() {
    await tap();
    await p.waitForTimeout(110);
    await tap();
    await p.waitForTimeout(80);
  }
  async function tapHold() {
    const h = await p.locator('.tb-hold').boundingBox();
    await tap(h.x + h.width / 2, h.y + h.height / 2);
    await p.waitForTimeout(60);
  }
  return { cell, swipe, tap, doubleTap, tapHold, up };
}

if (want.has('keys')) {
  const { ctx, p, errs } = await open({ viewport: { width: 1280, height: 800 } }, '&seed=21&speed=0.2');
  check('ready phase', await phase(p) === 'ready');
  check('first piece I', await attr(p, 'data-piece') === 'I', await attr(p, 'data-next'));
  check('ready chip shown', await p.locator('.tb-chip').isVisible());
  await tapKey(p, 'ArrowLeft');
  check('start by key -> live', await phase(p) === 'live');
  check('start key does not move', (await attr(p, 'data-pos')).startsWith('3,'), await attr(p, 'data-pos'));
  check('chip hidden after start', !(await p.locator('.tb-chip').isVisible()));
  await tapKey(p, 'Space');
  await p.waitForTimeout(80);
  check('I dropped, next J', await attr(p, 'data-piece') === 'J');
  await tapKey(p, 'ArrowLeft', 3);
  check('J moved to x=0', (await attr(p, 'data-pos')).startsWith('0,'), await attr(p, 'data-pos'));
  await tapKey(p, 'ArrowLeft');
  check('J stays at wall', (await attr(p, 'data-pos')).startsWith('0,'), await attr(p, 'data-pos'));
  await tapKey(p, 'Space');
  await p.waitForTimeout(80);
  check('next L', await attr(p, 'data-piece') === 'L');
  await tapKey(p, 'KeyD', 4);
  check('L moved right with D to x=7', (await attr(p, 'data-pos')).startsWith('7,'), await attr(p, 'data-pos'));
  const before = parseInt(await txt(p, '.tb-stat-main'), 10);
  await tapKey(p, 'Space');
  await waitPiece(p);
  const lines = await txt(p, '.tb-side .tb-num .tb-stat-v');
  const score = parseInt(await txt(p, '.tb-stat-main'), 10);
  check('line burned: lines = 1', lines === '1', lines);
  check('score grew by 100 + drop', score >= before + 100, { before, score });
  check('next Z', await attr(p, 'data-piece') === 'Z');
  await tapKey(p, 'ArrowUp');
  check('Z rotated to R', (await attr(p, 'data-pos')).endsWith(',1'), await attr(p, 'data-pos'));
  await tapKey(p, 'ArrowLeft', 6);
  const atWall = await attr(p, 'data-pos');
  check('Z vertical against left wall x=-1', atWall.startsWith('-1,'), atWall);
  await tapKey(p, 'KeyW');
  const kicked = await attr(p, 'data-pos');
  check('rotation at wall kicks to x=0, rot 2', kicked.startsWith('0,') && kicked.endsWith(',2'), kicked);
  await tapKey(p, 'Space');
  await p.waitForTimeout(80);
  check('next O', await attr(p, 'data-piece') === 'O');
  await p.keyboard.down('ArrowRight');
  await p.waitForTimeout(450);
  await p.keyboard.up('ArrowRight');
  check('hold ArrowRight auto-repeats to wall (O x=8)', (await attr(p, 'data-pos')).startsWith('8,'), await attr(p, 'data-pos'));
  await tapKey(p, 'KeyC');
  check('hold: O stored, current T', await attr(p, 'data-hold') === 'O' && await attr(p, 'data-piece') === 'T');
  check('hold box dim after use', (await p.locator('.tb-hold').getAttribute('class')).includes('is-used'));
  await tapKey(p, 'ShiftLeft');
  check('second hold in same piece ignored', await attr(p, 'data-piece') === 'T' && await attr(p, 'data-hold') === 'O');
  await tapKey(p, 'Space');
  await p.waitForTimeout(80);
  check('hold usable again after lock', !(await p.locator('.tb-hold').getAttribute('class')).includes('is-used'));
  const cur = await attr(p, 'data-piece');
  await tapKey(p, 'ShiftRight');
  check('swap with hold: current O, hold ' + cur, await attr(p, 'data-piece') === 'O' && await attr(p, 'data-hold') === cur);
  const y0 = parseInt((await attr(p, 'data-pos')).split(',')[1], 10);
  const s0 = parseInt(await txt(p, '.tb-stat-main'), 10);
  await p.keyboard.down('ArrowDown');
  await p.waitForTimeout(300);
  await p.keyboard.up('ArrowDown');
  const y1 = parseInt((await attr(p, 'data-pos')).split(',')[1], 10);
  const s1 = parseInt(await txt(p, '.tb-stat-main'), 10);
  check('soft drop moves down and gives +1 per cell', y1 > y0 && s1 - s0 === y1 - y0, { y0, y1, s0, s1 });
  await tapKey(p, 'KeyP');
  check('pause by P', await phase(p) === 'paused' && await p.locator('.tb-over.is-pause').isVisible());
  const frozen = await attr(p, 'data-pos');
  await p.waitForTimeout(400);
  check('paused game is frozen', await attr(p, 'data-pos') === frozen);
  await tapKey(p, 'Escape');
  check('resume by Esc', await phase(p) === 'live' && !(await p.locator('.tb-over').isVisible()));
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: false });
  const other = await ctx.newPage();
  await other.goto('about:blank');
  await other.bringToFront();
  await p.waitForTimeout(300);
  check('pause on blur/hidden (other tab in front)', await phase(p) === 'paused', await phase(p));
  await p.bringToFront();
  await p.waitForTimeout(200);
  await p.locator('.tb-over .tb-btn-main').click();
  check('resume by "Продолжить" click', await phase(p) === 'live');
  await p.locator('.tb-pause').click();
  check('pause by panel button click', await phase(p) === 'paused');
  await p.locator('.tb-pause').click();
  check('resume by panel button click', await phase(p) === 'live');
  await p.screenshot({ path: `${OUT}/${PFX}-desktop-keys.png` });
  check('no console errors (keys)', errs.length === 0, errs);
  await ctx.close();
}

if (want.has('over')) {
  const { ctx, p, errs } = await open({ viewport: { width: 1280, height: 800 } }, '&seed=5&speed=0.2');
  await tapKey(p, 'Enter');
  check('start by Enter', await phase(p) === 'live');
  let guard = 0;
  while (await phase(p) === 'live' && guard++ < 60) { await tapKey(p, 'Space'); await p.waitForTimeout(30); }
  check('game over reached by drops', await phase(p) === 'over', guard);
  await p.locator('.tb-over .tb-btn-main').waitFor({ state: 'visible', timeout: 4000 });
  const title = await txt(p, '.tb-card-title');
  const score = await txt(p, '.tb-card-num');
  check('first game ends as new record', title === 'Новый рекорд!', title);
  const stored = await p.evaluate(() => window.localStorage.getItem('tb-best'));
  check('record saved to localStorage tb-best', stored === score, { stored, score });
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${OUT}/${PFX}-over-record-desktop.png` });
  await p.locator('.tb-over .tb-btn-main').click();
  check('"Ещё раз" restarts live', await phase(p) === 'live' && await txt(p, '.tb-stat-main') === '0');
  check('record shown in header after restart', await txt(p, '.tb-stat:nth-child(2) .tb-stat-v') === score);
  guard = 0;
  await tapKey(p, 'Space');
  await p.waitForTimeout(100);
  await tapKey(p, 'KeyP');
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(500);
  check('record survives reload', await txt(p, '.tb-stat:nth-child(2) .tb-stat-v') === score);
  check('no console errors (over)', errs.length === 0, errs);
  await ctx.close();
}

if (want.has('soft')) {
  const { ctx, p, errs } = await open({ viewport: { width: 1280, height: 800 } }, '&seed=21&speed=0.2');
  check('desktop context uses keyboard mode', (await p.locator('#tb').getAttribute('class')).includes('is-keys'));
  await p.waitForTimeout(2500);
  await tapKey(p, 'Enter');
  const [, y0] = await pos(p);
  await p.keyboard.down('ArrowDown');
  await p.waitForTimeout(80);
  const [, ya] = await pos(p);
  check('soft drop starts gently (no jump in first 80 ms)', ya - y0 <= 1, { y0, ya });
  await p.waitForTimeout(270);
  const [, y1] = await pos(p);
  const t1 = Date.now();
  await p.waitForTimeout(1000);
  const [, y2] = await pos(p);
  const t2 = Date.now();
  await p.keyboard.up('ArrowDown');
  const ms = (t2 - t1) / Math.max(1, y2 - y1);
  check('PC soft drop after ramp is about 100 ms per cell', ms >= 85 && ms <= 125, { y1, y2, ms: Math.round(ms) });
  await p.waitForTimeout(80);
  const [, y3] = await pos(p);
  await p.waitForTimeout(600);
  const [, y4] = await pos(p);
  check('releasing the key returns to normal speed', y4 - y3 <= 1, { y3, y4 });
  check('no console errors (soft)', errs.length === 0, errs);
  await ctx.close();
}

if (want.has('touch')) {
  const { ctx, p, errs } = await open({ viewport: { width: 390, height: 720 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, '&seed=21&speed=0.2');
  check('no button pad on touch', await p.locator('.tb-pad, .tb-key').count() === 0);
  check('gesture hint under the board', (await txt(p, '.tb-hint')).includes('два тапа'));
  check('ready chip text', (await txt(p, '.tb-chip')).includes('Свайпни'));
  const t = await touchKit(p);
  const p0 = await attr(p, 'data-pos');
  await t.swipe(t.cell * 3, 0);
  check('swipe starts the game', await phase(p) === 'live');
  check('starting swipe does not move the piece', await attr(p, 'data-pos') === p0, { p0, now: await attr(p, 'data-pos') });
  await t.swipe(t.cell, 0);
  check('swipe right 1 cell -> x+1', (await pos(p))[0] === 4, await attr(p, 'data-pos'));
  await t.swipe(-t.cell, 0);
  check('swipe left 1 cell -> x-1', (await pos(p))[0] === 3, await attr(p, 'data-pos'));
  await t.swipe(-t.cell * 3, 0);
  check('swipe left 3 cells -> x-3', (await pos(p))[0] === 0, await attr(p, 'data-pos'));
  await t.swipe(t.cell * 3, 0);
  check('swipe right 3 cells -> x+3', (await pos(p))[0] === 3, await attr(p, 'data-pos'));
  await t.swipe(0, -t.cell * 5);
  check('long swipe up rotates exactly once', (await pos(p))[2] === 1, await attr(p, 'data-pos'));
  await p.waitForTimeout(400);
  const before = await attr(p, 'data-pos');
  await t.tap();
  await p.waitForTimeout(450);
  check('single tap does nothing', await attr(p, 'data-piece') === 'I' && await attr(p, 'data-pos') === before, await attr(p, 'data-pos'));
  const s0 = parseInt(await txt(p, '.tb-stat-main'), 10);
  await t.doubleTap();
  await p.waitForTimeout(60);
  const s1 = parseInt(await txt(p, '.tb-stat-main'), 10);
  check('double tap hard-drops (next J, +2 per cell)', await attr(p, 'data-piece') === 'J' && s1 > s0, { s0, s1 });
  await p.waitForTimeout(400);
  await t.tapHold();
  check('tap on «Запас» holds the piece', await attr(p, 'data-hold') === 'J' && await attr(p, 'data-piece') === 'L');
  await p.waitForTimeout(400);
  const [, y0] = await pos(p);
  await t.swipe(0, 40, { keep: true });
  await p.waitForTimeout(900);
  const [, y1] = await pos(p);
  await t.up();
  await p.waitForTimeout(60);
  const [, y2] = await pos(p);
  await p.waitForTimeout(900);
  const [, y3] = await pos(p);
  check('holding after swipe down speeds the fall', y1 - y0 >= 5, { y0, y1 });
  check('lifting the finger returns to normal speed', y3 - y2 <= 1, { y2, y3 });
  const vp = await p.evaluate(() => ({ scale: window.visualViewport ? window.visualViewport.scale : 1, sh: document.documentElement.scrollHeight, ih: window.innerHeight, sw: document.documentElement.scrollWidth, iw: window.innerWidth, sy: window.scrollY }));
  check('390x720: no scroll and no zoom after gestures', vp.scale === 1 && vp.sh <= vp.ih && vp.sw <= vp.iw && vp.sy === 0, vp);
  check('no console errors (touch)', errs.length === 0, errs);
  await ctx.close();
}

async function playShot(scheme, w, h, name, extra) {
  const { ctx, p, errs } = await open({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, `&seed=21&scheme=${scheme}` + (extra || ''));
  const t = await touchKit(p);
  const c = t.cell;
  await t.swipe(c, 0);
  const steps = [
    async () => { await t.doubleTap(); },
    async () => { await t.swipe(-3 * c, 0); await t.doubleTap(); },
    async () => { await t.swipe(4 * c, 0); await t.doubleTap(); await p.waitForTimeout(600); },
    async () => { await t.swipe(0, -3 * c); await t.swipe(-4 * c, 0); await t.doubleTap(); },
    async () => { await t.swipe(3 * c, 0); await t.doubleTap(); },
    async () => { await t.tapHold(); },
    async () => { await t.swipe(0, -3 * c); await t.swipe(0, -3 * c); await t.swipe(c, 0); await t.doubleTap(); },
    async () => { await t.swipe(-2 * c, 0); await t.doubleTap(); }
  ];
  for (const step of steps) {
    await step();
    await p.waitForTimeout(380);
  }
  await p.waitForTimeout(1500);
  const vp = await p.evaluate(() => ({ scale: window.visualViewport ? window.visualViewport.scale : 1, sh: document.documentElement.scrollHeight, ih: window.innerHeight, sw: document.documentElement.scrollWidth, iw: window.innerWidth, board: [document.querySelector('.tb-board').clientWidth, document.querySelector('.tb-board').clientHeight], frame: Math.round(document.querySelector('.tb-frame').getBoundingClientRect().bottom), hint: Math.round(document.querySelector('.tb-hint').getBoundingClientRect().bottom) }));
  check(`${name}: no scroll, no zoom`, vp.scale === 1 && vp.sh <= vp.ih && vp.sw <= vp.iw, vp);
  await p.screenshot({ path: `${OUT}/${PFX}-${name}.png` });
  check(`no console errors (${name})`, errs.length === 0, errs);
  await ctx.close();
}

if (want.has('shots')) {
  await playShot('dark', 390, 720, '390-dark');
  await playShot('light', 390, 720, '390-light');
  await playShot('dark', 320, 640, '320-dark');
  await playShot('light', 320, 640, '320-light');
  const { ctx, p, errs } = await open({ viewport: { width: 390, height: 720 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, '&seed=5&speed=0.2&scheme=dark');
  await p.evaluate(() => window.localStorage.setItem('tb-best', '999999'));
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(400);
  const t = await touchKit(p);
  await t.tap();
  await p.waitForTimeout(400);
  let guard = 0;
  while (await phase(p) === 'live' && guard++ < 60) { await t.doubleTap(); await p.waitForTimeout(30); }
  await p.locator('.tb-over .tb-btn-main').waitFor({ state: 'visible', timeout: 4000 });
  await p.waitForTimeout(500);
  check('over card (not record) title', await txt(p, '.tb-card-title') === 'Игра окончена');
  await p.screenshot({ path: `${OUT}/${PFX}-over-390-dark.png` });
  check('no console errors (over shot)', errs.length === 0, errs);
  await ctx.close();
}

async function fourCycle(p, shotName) {
  const plan = [['ArrowLeft', 4], ['ArrowLeft', 4], ['ArrowLeft', 2], ['ArrowLeft', 2], [null, 0], [null, 0], ['ArrowRight', 2], ['ArrowRight', 2]];
  for (const [k, n] of plan) {
    if (k) { await tapKey(p, k, n); }
    await tapKey(p, 'Space');
    await p.waitForTimeout(40);
  }
  await tapKey(p, 'ArrowUp');
  await tapKey(p, 'ArrowRight', 3);
  await tapKey(p, 'Space');
  await p.waitForTimeout(40);
  await tapKey(p, 'ArrowUp');
  await tapKey(p, 'ArrowRight', 4);
  await tapKey(p, 'Space');
  if (shotName) { await p.waitForTimeout(260); await p.screenshot({ path: `${OUT}/${shotName}.png` }); }
  await waitPiece(p);
  await p.waitForTimeout(100);
}
if (want.has('four')) {
  const { ctx, p, errs } = await open({ viewport: { width: 390, height: 720 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, '&seq=OOOOOOOOII&speed=0.2');
  await tapKey(p, 'Enter');
  await fourCycle(p, `${PFX}-fresh-390-dark`);
  const l1 = await txt(p, '.tb-side .tb-num .tb-stat-v');
  const sc = parseInt(await txt(p, '.tb-stat-main'), 10);
  check('4 lines at once', l1 === '4', l1);
  check('4 lines score 800 + drops', sc >= 800, sc);
  await fourCycle(p, null);
  await p.waitForTimeout(200);
  const plan = [['ArrowLeft', 4], ['ArrowLeft', 4], ['ArrowLeft', 2], ['ArrowLeft', 2], [null, 0], [null, 0], ['ArrowRight', 2], ['ArrowRight', 2]];
  for (const [k, n] of plan) { if (k) { await tapKey(p, k, n); } await tapKey(p, 'Space'); await p.waitForTimeout(40); }
  await tapKey(p, 'ArrowUp'); await tapKey(p, 'ArrowRight', 3); await tapKey(p, 'Space'); await p.waitForTimeout(40);
  await tapKey(p, 'ArrowUp'); await tapKey(p, 'ArrowRight', 4); await tapKey(p, 'Space');
  await p.waitForTimeout(520);
  await p.screenshot({ path: `${OUT}/${PFX}-levelup-390-dark.png` });
  await waitPiece(p);
  const lv = await p.locator('.tb-side .tb-num').nth(1).locator('.tb-stat-v').textContent();
  check('12 lines -> level 2', lv === '2' && await txt(p, '.tb-side .tb-num .tb-stat-v') === '12', lv);
  check('level plaque shown', (await p.locator('.tb-level').getAttribute('class')).includes('is-on'));
  check('no console errors (four)', errs.length === 0, errs);
  await ctx.close();
}
if (want.has('calm')) {
  const { ctx, p, errs } = await open({ viewport: { width: 390, height: 720 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }, '&seq=OOOOOOOOII&speed=0.2&scheme=light');
  await tapKey(p, 'Enter');
  await fourCycle(p, `${PFX}-calm-four-390-light`);
  check('reduced motion: 4 lines still clear', await txt(p, '.tb-side .tb-num .tb-stat-v') === '4');
  check('no console errors (calm)', errs.length === 0, errs);
  await ctx.close();
}
if (want.has('top')) {
  const { ctx, p, errs, log } = await openTg({ viewport: { width: 1280, height: 800 } }, '', { best: 99999 });
  check('top: no requests on load', log.length === 0, acts(log));
  await p.locator('.tb-tool-top').click();
  await p.locator('.tb-top-row').first().waitFor({ state: 'visible' });
  check('top before game: act=top for blocks with initData', log.length === 1 && log[0].act === 'top' && log[0].game === 'blocks' && log[0].init.startsWith('query_id='), log);
  check('top before game: 10 rows + my row after a divider', await p.locator('.tb-top-row').count() === 11 && await p.locator('.tb-top-gap').count() === 1);
  const meRow = p.locator('.tb-top-row.is-me');
  check('top: my row highlighted with my place 27', await meRow.count() === 1 && (await meRow.locator('.tb-top-n').textContent()) === '27');
  check('top: medal rows 1-3', await p.locator('.tb-top-row.is-p1, .tb-top-row.is-p2, .tb-top-row.is-p3').count() === 3);
  const cut = await p.locator('.tb-top-row').first().locator('.tb-top-name').evaluate(n => n.scrollWidth > n.clientWidth && getComputedStyle(n).textOverflow === 'ellipsis');
  check('top: long name cut with ellipsis', cut);
  check('top: players footer', (await txt(p, '.tb-top-foot')) === 'Всего игроков: 340');
  check('top: title and header use the name «Блоксы»', (await txt(p, '.tb-top-title')) === 'Топ — Блоксы' && (await txt(p, '.tb-title')) === 'Блоксы');
  check('top: lines under the score', (await p.locator('.tb-top-row').first().locator('.tb-top-lines').textContent()) === '121 линия');
  await tapKey(p, 'Space');
  check('top open: game keys do nothing (still ready)', await phase(p) === 'ready');
  await tapKey(p, 'Escape');
  check('Esc closes top', !(await p.locator('.tb-top').isVisible()) && await phase(p) === 'ready');
  const drops = await playToOver(p);
  const st = log.filter(x => x.act === 'start');
  const en = log.filter(x => x.act === 'end');
  check('start sent once at game start', st.length === 1 && st[0].game === 'blocks');
  check('end sent once at game over', en.length === 1, acts(log));
  const e = en[0] || {};
  const shown = parseInt(await txt(p, '.tb-card-num'), 10);
  const ints = ['score', 'lines', 'level', 'pieces'].every(k => Number.isInteger(e[k]));
  check('end: run from start, integer fields', e.run === RUN && ints, e);
  check('end: score = card score, pieces = drops, level from lines', e.score === shown && e.pieces === drops && e.level === Math.floor(e.lines / 10) + 1, { e, shown, drops });
  check('over card: place from server', (await txt(p, '.tb-card-place')) === '27-е место из 340', await txt(p, '.tb-card-place'));
  check('server best above local raises header record', (await txt(p, '.tb-stat:nth-child(2) .tb-stat-v')) === '99999' && await p.evaluate(() => localStorage.getItem('tb-best')) === '99999');
  check('server record=false flips local "Новый рекорд!"', (await txt(p, '.tb-card-title')) === 'Игра окончена', await txt(p, '.tb-card-title'));
  await p.locator('.tb-card-top').click();
  await p.locator('.tb-top-row').first().waitFor({ state: 'visible' });
  check('top from over card shows my row', await p.locator('.tb-top-row.is-me').count() === 1);
  await p.locator('.tb-top .tb-btn-main').click();
  check('close top returns to over card', !(await p.locator('.tb-top').isVisible()) && await p.locator('.tb-over .tb-card-btns').isVisible());
  await p.locator('.tb-over .tb-card-btns .tb-btn-main').click();
  check('"Ещё раз" sends a new start', await phase(p) === 'live' && log.filter(x => x.act === 'start').length === 2);
  check('no console errors (top)', errs.length === 0, errs);
  await ctx.close();
}

if (want.has('topme')) {
  const { ctx, p, errs } = await openTg({ viewport: { width: 1280, height: 800 } }, '', { meAt: 3, record: true });
  await playToOver(p);
  check('in top 10: place line', (await txt(p, '.tb-card-place')) === 'Ты в топе: 3-е место', await txt(p, '.tb-card-place'));
  await p.locator('.tb-card-top').click();
  await p.locator('.tb-top-row').first().waitFor({ state: 'visible' });
  check('in top 10: my row is the 3rd, no divider', await p.locator('.tb-top-row').count() === 10 && await p.locator('.tb-top-gap').count() === 0 && (await p.locator('.tb-top-row').nth(2).getAttribute('class')).includes('is-me'));
  check('no console errors (topme)', errs.length === 0, errs);
  await ctx.close();
}

if (want.has('nonet')) {
  const { ctx, p, errs, log } = await openTg({ viewport: { width: 1280, height: 800 } }, '', { init: '' });
  await playToOver(p);
  check('no initData: no requests at all', log.length === 0, acts(log));
  check('no initData: quiet place line', (await txt(p, '.tb-card-place')) === 'Общий топ — в Telegram');
  await p.locator('.tb-card-top').click();
  check('no initData: top says it lives in Telegram', (await txt(p, '.tb-top-note')) === 'Общий топ — в Telegram' && log.length === 0);
  check('no console errors (nonet)', errs.length === 0, errs);
  await ctx.close();
}

if (want.has('hooks')) {
  for (const q of ['&seq=IIIIOOOO', '&speed=0.5', '&seed=3', '&slow=1']) {
    const { ctx, p, errs, log } = await openTg({ viewport: { width: 1280, height: 800 } }, q, {});
    await playToOver(p);
    check(`hook ${q}: no start/end`, log.length === 0, acts(log));
    check(`hook ${q}: test-mode place line`, (await txt(p, '.tb-card-place')) === 'Тестовый режим, без топа');
    check(`no console errors (hook ${q})`, errs.length === 0, errs);
    await ctx.close();
  }
}

if (want.has('errors')) {
  for (const status of [403, 404, 500]) {
    const { ctx, p, errs, log } = await openTg({ viewport: { width: 1280, height: 800 } }, '', { status });
    await playToOver(p);
    check(`${status}: start was tried, no end without a run`, acts(log).join(',') === 'start,top', acts(log));
    check(`${status}: quiet place line`, (await txt(p, '.tb-card-place')) === 'Топ сейчас недоступен');
    await p.locator('.tb-card-top').click();
    await p.waitForTimeout(300);
    check(`${status}: top shows a quiet note`, (await txt(p, '.tb-top-note')) === 'Топ сейчас недоступен');
    await tapKey(p, 'Escape');
    await p.locator('.tb-over .tb-card-btns .tb-btn-main').click();
    check(`${status}: "Ещё раз" still works`, await phase(p) === 'live');
    check(`no page errors (${status})`, errs.length === 0, errs);
    await ctx.close();
  }
}

if (want.has('gesturetop')) {
  const { ctx, p, errs } = await openTg({ viewport: { width: 390, height: 720 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, '', {});
  const t = await touchKit(p);
  const p0 = await attr(p, 'data-pos');
  const tb = await p.locator('.tb-tool-top').boundingBox();
  await t.tap(tb.x + tb.width / 2, tb.y + tb.height / 2);
  await p.locator('.tb-top-row').first().waitFor({ state: 'visible' });
  check('touch: tap on «Топ» opens top, game stays ready', await phase(p) === 'ready' && await attr(p, 'data-pos') === p0);
  await t.swipe(t.cell * 3, 0);
  await t.doubleTap();
  check('touch: gestures do nothing while top is open', await phase(p) === 'ready' && await attr(p, 'data-pos') === p0);
  const list = await p.locator('.tb-top-list').evaluate(n => ({ scroll: n.scrollHeight > n.clientHeight, ta: getComputedStyle(n).touchAction }));
  check('touch: list scrolls inside the overlay (pan-y)', list.ta === 'pan-y', list);
  const cb = await p.locator('.tb-top .tb-btn-main').boundingBox();
  await t.tap(cb.x + cb.width / 2, cb.y + cb.height / 2);
  await p.waitForTimeout(200);
  check('touch: «Закрыть» closes top', !(await p.locator('.tb-top').isVisible()));
  await t.swipe(t.cell, 0);
  check('touch: after closing, a swipe starts the game', await phase(p) === 'live');
  await t.swipe(t.cell, 0);
  check('touch: and moves the piece', (await pos(p))[0] === 4, await attr(p, 'data-pos'));
  const tb2 = await p.locator('.tb-tool-top').boundingBox();
  await t.tap(tb2.x + tb2.width / 2, tb2.y + tb2.height / 2);
  await p.waitForTimeout(150);
  check('touch: «Топ» during play pauses the game', await phase(p) === 'paused' && await p.locator('.tb-top').isVisible());
  const vp = await p.evaluate(() => ({ scale: window.visualViewport ? window.visualViewport.scale : 1, sh: document.documentElement.scrollHeight, ih: window.innerHeight, sy: window.scrollY }));
  check('touch: no page scroll or zoom', vp.scale === 1 && vp.sh <= vp.ih && vp.sy === 0, vp);
  check('no console errors (gesturetop)', errs.length === 0, errs);
  await ctx.close();
}

if (want.has('topshots')) {
  for (const [w, h, scheme] of [[390, 720, 'dark'], [390, 720, 'light'], [320, 640, 'dark']]) {
    const { ctx, p, errs } = await openTg({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, '', { scheme, best: 0 });
    await p.evaluate(() => localStorage.setItem('tb-best', '999999'));
    await p.reload({ waitUntil: 'load' });
    await p.waitForTimeout(500);
    await playToOver(p);
    const vp = await p.evaluate(() => ({ sh: document.documentElement.scrollHeight, ih: window.innerHeight, sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    check(`${w}x${h} ${scheme}: no page scroll with over card`, vp.sh <= vp.ih && vp.sw <= vp.iw, vp);
    await p.screenshot({ path: `${OUT}/top-blocks-over-${w}-${scheme}.png` });
    await p.locator('.tb-card-top').click();
    await p.locator('.tb-top-row').first().waitFor({ state: 'visible' });
    await p.waitForTimeout(500);
    const fit = await p.evaluate(() => { const c = document.querySelector('.tb-top-card').getBoundingClientRect(); const b = document.querySelector('.tb-board').getBoundingClientRect(); return c.bottom <= b.bottom + 0.5 && c.top >= b.top - 0.5; });
    check(`${w}x${h} ${scheme}: top card fits the board`, fit);
    await p.screenshot({ path: `${OUT}/top-blocks-top-${w}-${scheme}.png` });
    check(`no console errors (topshots ${w} ${scheme})`, errs.length === 0, errs);
    await ctx.close();
  }
}

console.log(fails ? `FAILED ${fails}` : 'ALL PASSED');
await b.close();
process.exitCode = fails ? 1 : 0;
