// Browser check for «Фруктопад» in the Mini App (/tg-app?tgWebAppStartParam=blocks):
// real keys, clicks and taps drive the game; the page's data-* hooks
// (data-phase, data-piece, data-pos, data-next, data-hold) and ?seed= / ?seq=
// / ?speed= make the runs repeatable.
//
//   node tools/check-tg-blocks-ui.mjs [keys,pad,over,four,calm,shots] [http://127.0.0.1:9481] [out-dir]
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
const want = new Set((process.argv[2] || 'keys,pad,over,shots').split(','));
const BASE = (process.argv[3] || 'http://127.0.0.1:9481') + '/tg-app.php?tgWebAppStartParam=blocks';
const OUT = path.resolve(process.argv[4] || path.join(HERE, 'scratch_tg_blocks_shots'));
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
  await p.locator('.tb-over .tb-btn').click();
  check('resume by "Продолжить" click', await phase(p) === 'live');
  await p.locator('.tb-pause').click();
  check('pause by panel button click', await phase(p) === 'paused');
  await p.locator('.tb-pause').click();
  check('resume by panel button click', await phase(p) === 'live');
  await p.screenshot({ path: `${OUT}/tbg-desktop-keys.png` });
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
  await p.locator('.tb-over .tb-btn').waitFor({ state: 'visible', timeout: 4000 });
  const title = await txt(p, '.tb-card-title');
  const score = await txt(p, '.tb-card-num');
  check('first game ends as new record', title === 'Новый рекорд!', title);
  const stored = await p.evaluate(() => window.localStorage.getItem('tb-best'));
  check('record saved to localStorage tb-best', stored === score, { stored, score });
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${OUT}/tbg-over-record-desktop.png` });
  await p.locator('.tb-over .tb-btn').click();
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

if (want.has('pad')) {
  const { ctx, p, errs } = await open({ viewport: { width: 390, height: 720 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, '&seed=21&speed=0.2');
  check('pad visible on touch', await p.locator('.tb-pad').isVisible());
  check('ready chip text', (await txt(p, '.tb-chip')).includes('Нажми любую кнопку'));
  const key = n => p.locator(`.tb-key[data-act="${n}"]`);
  await key('rotate').tap();
  check('tap any pad key starts', await phase(p) === 'live');
  check('starting tap does not rotate', (await attr(p, 'data-pos')).endsWith(',0'), await attr(p, 'data-pos'));
  await key('rotate').tap();
  check('tap rotate', (await attr(p, 'data-pos')).endsWith(',1'), await attr(p, 'data-pos'));
  await key('left').tap();
  check('tap left moves 1', (await attr(p, 'data-pos')).startsWith('2,'), await attr(p, 'data-pos'));
  const box = await key('right').boundingBox();
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await p.mouse.down();
  await p.waitForTimeout(450);
  await p.mouse.up();
  const x = parseInt((await attr(p, 'data-pos')).split(',')[0], 10);
  check('hold right key repeats (I vertical at right wall x=7)', x === 7, await attr(p, 'data-pos'));
  await key('drop').tap();
  await p.waitForTimeout(80);
  check('tap drop locks, next J', await attr(p, 'data-piece') === 'J');
  await key('hold').tap();
  check('tap hold', await attr(p, 'data-hold') === 'J' && await attr(p, 'data-piece') === 'L');
  const vp = await p.evaluate(() => ({ sh: document.documentElement.scrollHeight, ih: window.innerHeight, sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  check('390x720: no scroll', vp.sh <= vp.ih && vp.sw <= vp.iw, vp);
  check('no console errors (pad)', errs.length === 0, errs);
  await ctx.close();
}

async function playShot(scheme, w, h, name, extra) {
  const { ctx, p, errs } = await open({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, `&seed=21&scheme=${scheme}` + (extra || ''));
  const key = n => p.locator(`.tb-key[data-act="${n}"]`);
  await key('drop').tap();
  const seqs = [
    [['drop']],
    [['left', 3], ['drop']],
    [['right', 4], ['drop']],
    [['rotate'], ['left', 4], ['drop']],
    [['right', 3], ['drop']],
    [['hold']],
    [['rotate'], ['rotate'], ['right', 1], ['drop']],
    [['left', 2], ['drop']]
  ];
  for (const s of seqs) {
    for (const [a, n] of s) { for (let i = 0; i < (n || 1); i++) { await key(a).tap(); await p.waitForTimeout(30); } }
    await p.waitForTimeout(650);
  }
  await p.waitForTimeout(1300);
  const vp = await p.evaluate(() => ({ sh: document.documentElement.scrollHeight, ih: window.innerHeight, sw: document.documentElement.scrollWidth, iw: window.innerWidth, board: [document.querySelector('.tb-board').clientWidth, document.querySelector('.tb-board').clientHeight], pad: Math.round(document.querySelector('.tb-pad').getBoundingClientRect().bottom), frame: Math.round(document.querySelector('.tb-frame').getBoundingClientRect().bottom) }));
  check(`${name}: no scroll`, vp.sh <= vp.ih && vp.sw <= vp.iw, vp);
  await p.screenshot({ path: `${OUT}/tbg-${name}.png` });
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
  const drop = p.locator('.tb-key[data-act="drop"]');
  await drop.tap();
  let guard = 0;
  while (await phase(p) === 'live' && guard++ < 60) { await drop.tap(); await p.waitForTimeout(30); }
  await p.locator('.tb-over .tb-btn').waitFor({ state: 'visible', timeout: 4000 });
  await p.waitForTimeout(500);
  check('over card (not record) title', await txt(p, '.tb-card-title') === 'Игра окончена');
  await p.screenshot({ path: `${OUT}/tbg-over-390-dark.png` });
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
  await fourCycle(p, 'tbg-fresh-390-dark');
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
  await p.screenshot({ path: `${OUT}/tbg-levelup-390-dark.png` });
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
  await fourCycle(p, 'tbg-calm-four-390-light');
  check('reduced motion: 4 lines still clear', await txt(p, '.tb-side .tb-num .tb-stat-v') === '4');
  check('no console errors (calm)', errs.length === 0, errs);
  await ctx.close();
}
console.log(fails ? `FAILED ${fails}` : 'ALL PASSED');
await b.close();
process.exitCode = fails ? 1 : 0;
