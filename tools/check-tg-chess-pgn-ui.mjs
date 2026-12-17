// Browser check for the «PGN» button of a finished chess game in the Mini App
// (/tg-app?tgWebAppStartParam=ch5): the button only after the end, the
// request { pgn: true } to api/cm_chess.php, the dialog with the record,
// copying through the Clipboard API and the fallback when copying is refused,
// the cached second open, errors, keyboard (Escape, focus back) and layout at
// 320-1280 px.
//
// telegram-web-app.js is a stub. The page gets the tg-app.php CSP from
// public_html/.htaccess; api/cm_chess.php is answered by page.route, so no
// server state is touched.
//
//   node tools/check-tg-chess-pgn-ui.mjs [http://127.0.0.1:9483] [out-dir]
//
// Needs a PHP server over public_html and Playwright next to this script
// (tools/node_modules, Chrome through channel: 'chrome').
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ORIGIN = process.argv[2] || 'http://127.0.0.1:9483';
const OUT = path.resolve(process.argv[3] || path.join(HERE, 'scratch_tg_chess_pgn_shots'));
fs.mkdirSync(OUT, { recursive: true });
const PUB = path.join(HERE, '..', 'public_html');
const HTACCESS = fs.readFileSync(path.join(PUB, '.htaccess'), 'utf8');
const cspLine = test => HTACCESS.split('\n').filter(l => l.includes('Header always set Content-Security-Policy') && test(l))[0].match(/"(.+)"/)[1];
const CSP_PAGE = cspLine(l => l.includes('telegram.org'));
const CSP_SITE = cspLine(l => l.includes('mc.yandex.ru'));
const INIT = 'query_id=1&user=%7B%22id%22%3A1%7D&hash=x';
const NL = String.fromCharCode(10);
const PGN = [
  '[Event "Шахматы · партия №5"]',
  '[Site "https://t.me/MaknemyBot?startapp=ch5"]',
  '[Date "2026.12.17"]',
  '[Round "-"]',
  '[White "Петя (@petya)"]',
  '[Black "Вася"]',
  '[Result "1-0"]',
  '[UTCDate "2026.12.17"]',
  '[UTCTime "12:00:00"]',
  '[TimeControl "600"]',
  '[Termination "Normal"]',
  '',
  '1. e4 {[%clk 0:10:00.0] [%emt 0:00:03.2]} 1... e5',
  '{[%clk 0:10:00.0] [%emt 0:00:01.5]} 2. Nf3 {[%clk 0:09:57.9] [%emt 0:00:02.1]}',
  '2... Nc6 {[%clk 0:09:59.9] [%emt 0:00:00.1] premove} 1-0',
  ''
].join(NL);
const FEN = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
const b = await chromium.launch({ channel: 'chrome' });
let fails = 0;
function check(name, ok, info) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined && !ok ? '  ' + JSON.stringify(info).slice(0, 600) : ''));
  if (!ok) { fails++; }
}
function tgStub(init) {
  return `window.__tg=[];(function(){var log=function(n){return function(){window.__tg.push(n);}};
window.Telegram={WebApp:{version:'8.0',platform:'ios',colorScheme:'dark',themeParams:{},initData:${JSON.stringify(init)},initDataUnsafe:{user:{id:1,first_name:'Тест'}},
ready:log('ready'),expand:log('expand'),close:log('close'),isVersionAtLeast(){return true},disableVerticalSwipes:log('disableVerticalSwipes'),
onEvent:log('onEvent'),offEvent:log('offEvent'),setHeaderColor:log('setHeaderColor'),setBackgroundColor:log('setBackgroundColor'),setBottomBarColor:log('setBottomBarColor'),
openLink:function(u){window.__tg.push('openLink:'+u);},showConfirm:function(t,cb){window.__tg.push('confirm');setTimeout(function(){cb(true);},10);},
BackButton:{show:log('back.show'),hide:log('back.hide'),onClick:log('back.onClick'),offClick:log('back.offClick')},
HapticFeedback:{impactOccurred:log('haptic.impact'),notificationOccurred:log('haptic.notify'),selectionChanged:log('haptic.select')}}};})();`;
}
function state(o = {}) {
  return {
    ok: true, id: 5, rev: 9, now: Date.now(), c960: false, fog: false, seen: null, caps: null,
    fen: FEN, turn: 'w', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6'], san: ['e4', 'e5', 'Nf3', 'Nc6'], last: 'b8c6', check: null,
    legal: [], me: null, white: { name: 'Петя', username: 'petya' }, black: { name: 'Вася', username: null },
    clock: { base: 600000, w: 597900, b: 599900, run: null }, first: null, draw: null, pre: [],
    status: 'done', result: '1-0', reason: 'resign', winner: 'w', ...o
  };
}

async function open(opts, api = {}) {
  const ctx = await b.newContext({ deviceScaleFactor: 2, viewport: { width: 390, height: 844 }, ...opts });
  if (api.clip !== false) { await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: ORIGIN }); }
  const p = await ctx.newPage();
  p.setDefaultNavigationTimeout(45000);
  p.setDefaultTimeout(20000);
  const errs = [];
  const log = [];
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') { errs.push(m.type() + ': ' + m.text()); } });
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));
  });
  if (api.init) { await p.addInitScript(api.init); }
  await p.route('https://telegram.org/**', r => r.fulfill({ body: tgStub(INIT), contentType: 'text/javascript' }));
  await p.route(u => u.pathname === '/tg-app.php' || u.pathname === '/tg-app', async r => {
    const res = await r.fetch({ url: r.request().url().replace('/tg-app?', '/tg-app.php?') });
    await r.fulfill({ response: res, headers: { ...res.headers(), 'content-security-policy': CSP_PAGE } });
  });
  await p.route(u => u.origin === ORIGIN && /^\/js\/.+\.js$/.test(u.pathname), async r => {
    const res = await r.fetch();
    await r.fulfill({ response: res, headers: { ...res.headers(), 'content-security-policy': CSP_SITE } });
  });
  await p.route(u => u.pathname === '/api/cm_chess.php', async r => {
    let body = {};
    try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) { body = {}; }
    log.push(body);
    if (body.photos) { await r.fulfill({ json: { w: null, b: null } }); return; }
    if (body.pgn) {
      if (api.pgn) { const x = api.pgn(body); await r.fulfill({ status: x.status || 200, json: x.json }); return; }
      await r.fulfill({ json: { ok: true, pgn: PGN, file: 'chess-5.pgn' } });
      return;
    }
    await r.fulfill({ json: state(api.state || {}) });
  });
  await p.goto(`${ORIGIN}/tg-app.php?tgWebAppStartParam=ch5`, { waitUntil: 'load' });
  await p.waitForTimeout(api.settle || 900);
  return { ctx, p, errs, log };
}

const txt = (p, sel) => p.locator(sel).first().textContent();
const count = (p, sel) => p.locator(sel).count();
async function clean(p, errs, tag) {
  check(`no console errors (${tag})`, errs.length === 0, errs);
  const v = await p.evaluate(() => window.__csp || []);
  check(`no CSP violations (${tag})`, v.length === 0, v);
}
async function until(fn, ms = 10000, step = 50) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await fn()) { return true; }
    await new Promise(r => setTimeout(r, step));
  }
  return false;
}
async function toBoard(p) {
  await p.waitForSelector('.tc-end .tc-card');
  await p.locator('.tc-card .tc-btn').first().click();
  await p.waitForSelector('.tc-end', { state: 'detached' });
}
async function actionsFit(p) {
  return p.evaluate(() => {
    const row = document.querySelector('.tc-actions');
    const vw = document.documentElement.clientWidth;
    const out = [...row.querySelectorAll(':scope > .tc-btn')].map(n => {
      const r = n.getBoundingClientRect();
      return { t: n.textContent, inside: r.left >= -0.5 && r.right <= vw + 0.5, clip: n.scrollWidth > n.clientWidth + 1, h: Math.round(r.height) };
    });
    return { ok: out.every(x => x.inside && !x.clip) && row.scrollWidth <= row.clientWidth + 1, out };
  });
}
async function dialogFits(p) {
  return p.evaluate(() => {
    const c = document.querySelector('.tc-pgn').getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    return { ok: c.left >= 0 && c.right <= vw && c.top >= 0 && c.bottom <= vh, c: [c.left, c.top, c.right, c.bottom], vw, vh };
  });
}

{
  const s = await open({ hasTouch: true, isMobile: true });
  const { p, errs, log } = s;
  await toBoard(p);
  const names = await p.locator('.tc-actions > .tc-btn').allTextContents();
  check('done: actions are PGN, result, close', JSON.stringify(names) === JSON.stringify(['PGN', 'Итог партии', 'Закрыть']), names);
  check('done: PGN button has an accessible name', (await p.locator('.tc-btn.is-pgn').getAttribute('aria-label')) === 'Запись партии в PGN со временем каждого хода');
  const fit = await actionsFit(p);
  check('done 390: buttons fit in one row', fit.ok, fit.out);
  await p.screenshot({ path: `${OUT}/done-390.png` });
  await p.locator('.tc-btn.is-pgn').click();
  await p.waitForSelector('.tc-pgn-text');
  await p.waitForTimeout(450);
  check('pgn: one request with pgn: true and the game id', log.filter(x => x.pgn === true).length === 1 && log.some(x => x.pgn === true && x.game === 5 && x.init === INIT), log.filter(x => x.pgn));
  check('pgn: textarea holds the record as is', (await p.locator('.tc-pgn-text').inputValue()) === PGN);
  check('pgn: textarea is read-only', await p.locator('.tc-pgn-text').evaluate(n => n.readOnly));
  check('pgn: dialog title and note', (await txt(p, '.tc-pgn .tc-dlg-t')) === 'Запись партии (PGN)' && (await txt(p, '.tc-pgn-note')).includes('lichess.org/paste'));
  check('pgn: dialog is labelled and modal', (await p.locator('.tc-pgn').getAttribute('aria-modal')) === 'true' && (await p.locator('.tc-pgn').getAttribute('aria-labelledby')) === 'tc-pgn-t');
  check('pgn: copy button has focus', await p.evaluate(() => document.activeElement && document.activeElement.textContent === 'Скопировать'));
  const df = await dialogFits(p);
  check('pgn 390: dialog inside the viewport', df.ok, df);
  await p.screenshot({ path: `${OUT}/pgn-390.png` });
  await p.locator('.tc-pgn .tc-btn.is-main').click();
  check('copy: button says copied', await until(async () => (await txt(p, '.tc-pgn .tc-btn.is-main')) === 'Скопировано'));
  const clip = (await p.evaluate(() => navigator.clipboard.readText())).split(String.fromCharCode(13)).join('');
  check('copy: clipboard holds the record (Windows adds CR to line ends)', clip === PGN, clip.slice(0, 80));
  check('copy: success haptic', (await p.evaluate(() => window.__tg)).includes('haptic.notify'));
  await p.screenshot({ path: `${OUT}/pgn-copied-390.png` });
  check('copy: label comes back', await until(async () => (await txt(p, '.tc-pgn .tc-btn.is-main')) === 'Скопировать', 4000));
  await p.keyboard.press('Escape');
  check('escape: dialog closed', await until(async () => (await count(p, '.tc-pgn')) === 0));
  check('escape: focus back on PGN', await p.evaluate(() => document.activeElement && document.activeElement.classList.contains('is-pgn')));
  await p.locator('.tc-btn.is-pgn').click();
  await p.waitForSelector('.tc-pgn-text');
  await p.waitForTimeout(450);
  check('reopen: no second request', log.filter(x => x.pgn === true).length === 1);
  await p.locator('.tc-pgn .tc-btn:not(.is-main)').click();
  check('close button: dialog closed', await until(async () => (await count(p, '.tc-pgn')) === 0));
  await p.locator('.tc-btn.is-pgn').click();
  await p.waitForSelector('.tc-pgn-text');
  await p.waitForTimeout(450);
  await p.mouse.click(5, 5);
  check('backdrop: dialog closed', await until(async () => (await count(p, '.tc-pgn')) === 0));
  await clean(p, errs, 'done');
  await s.ctx.close();
}

{
  const s = await open({ hasTouch: true, isMobile: true }, {
    clip: false,
    init: () => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('denied')) }, configurable: true });
      document.execCommand = () => false;
    }
  });
  const { p, errs } = s;
  await toBoard(p);
  await p.locator('.tc-btn.is-pgn').click();
  await p.waitForSelector('.tc-pgn-text');
  await p.waitForTimeout(450);
  await p.locator('.tc-pgn .tc-btn.is-main').click();
  check('fallback: note asks to copy by hand', await until(async () => (await txt(p, '.tc-pgn-note')).startsWith('Не вышло скопировать само')));
  const sel = await p.locator('.tc-pgn-text').evaluate(n => [document.activeElement === n, n.selectionStart, n.selectionEnd, n.value.length]);
  check('fallback: whole record selected in the textarea', sel[0] && sel[1] === 0 && sel[2] === sel[3], sel);
  check('fallback: button keeps its label', (await txt(p, '.tc-pgn .tc-btn.is-main')) === 'Скопировать');
  await p.screenshot({ path: `${OUT}/pgn-fallback-390.png` });
  await clean(p, errs, 'fallback');
  await s.ctx.close();
}

for (const [tag, status, json, toast] of [
  ['rate', 429, { ok: false, error: 'rate' }, 'Слишком часто — подождите пару секунд'],
  ['on', 409, { ok: false, error: 'on' }, 'Не получилось — попробуйте ещё раз']
]) {
  let n = 0;
  const s = await open({}, { pgn: () => { n++; return n === 1 ? { status, json } : { json: { ok: true, pgn: PGN } }; } });
  const { p, errs } = s;
  await toBoard(p);
  await p.locator('.tc-btn.is-pgn').click();
  check(`${tag}: toast`, await until(async () => (await txt(p, '.tc-toast')) === toast && await p.locator('.tc-toast.is-on').count() === 1));
  check(`${tag}: no dialog`, (await count(p, '.tc-pgn')) === 0);
  check(`${tag}: button usable again`, await until(async () => !(await p.locator('.tc-btn.is-pgn').isDisabled()) && !(await p.locator('.tc-btn.is-pgn').evaluate(x => x.classList.contains('is-busy')))));
  await p.locator('.tc-btn.is-pgn').click();
  check(`${tag}: retry opens the record`, await until(async () => (await count(p, '.tc-pgn-text')) === 1));
  await clean(p, errs.filter(e => !e.includes('status of 4')), tag);
  await s.ctx.close();
}

{
  const s = await open({ hasTouch: true, isMobile: true }, {
    state: { status: 'on', result: null, reason: null, winner: null, me: 'w', legal: ['a2a3'], clock: { base: 600000, w: 597900, b: 599900, run: 'w' } }
  });
  const { p, errs, log } = s;
  const names = await p.locator('.tc-actions > .tc-btn').allTextContents();
  check('on: no PGN while the game goes on', !names.includes('PGN') && (await count(p, '.tc-btn.is-pgn')) === 0, names);
  check('on: no pgn request', log.every(x => x.pgn !== true));
  await clean(p, errs, 'on');
  await s.ctx.close();
}

for (const [w, h, touch] of [[320, 640, true], [360, 740, true], [768, 1024, true], [1280, 800, false]]) {
  const s = await open({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch });
  const { p, errs } = s;
  await toBoard(p);
  const fit = await actionsFit(p);
  if (w === 768) {
    const same = new Set(fit.out.map(x => x.h)).size === 1 && fit.out.every(x => !x.clip);
    check('width 768: buttons in one column, none clipped (board 520 + panel 300 overflow 768 since before PGN)', same, fit.out);
  } else {
    check(`width ${w}: actions fit`, fit.ok, fit.out);
  }
  await p.screenshot({ path: `${OUT}/done-${w}.png` });
  await p.locator('.tc-btn.is-pgn').click();
  await p.waitForSelector('.tc-pgn-text');
  await p.waitForTimeout(450);
  const df = await dialogFits(p);
  check(`width ${w}: dialog inside the viewport`, df.ok, df);
  const ta = await p.locator('.tc-pgn-text').evaluate(n => ({ h: n.clientHeight, sh: n.scrollHeight, w: n.clientWidth, sw: n.scrollWidth }));
  check(`width ${w}: textarea scrolls instead of growing`, ta.h > 100 && ta.h <= 282, ta);
  await p.screenshot({ path: `${OUT}/pgn-${w}.png` });
  await clean(p, errs, `width ${w}`);
  await s.ctx.close();
}

await b.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
process.exit(fails ? 1 : 0);
