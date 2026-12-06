// Browser check for chess against Stockfish in the Mini App
// (/tg-app?tgWebAppStartParam=chessbot): the setup screen (Elo slider, colour,
// memory, credit link), the real engine under the site's CSP playing as white
// and as black, scripted games through a fake UCI engine (win by mate with the
// top request, loss, resign, draw, promotion by touch, a pre-move chain played
// by the app after each engine reply, arrows), engine failures, the
// Back button from the games menu, the multiplayer board (ch<id>) staying as
// it was, the chess card of the games menu, and layout at 360-600 px.
//
// telegram-web-app.js is a stub (with or without initData). The page gets the
// tg-app.php CSP from public_html/.htaccess, the engine script its own
// stockfish-*.js CSP. /api/chess_bot.php is the real one on the stand;
// /api/tg_game.php and /api/cm_chess.php are answered by page.route, so no
// server state is touched. The fake engine replaces js/stockfish-*.js through
// page.route and answers UCI with a scripted line.
//
//   node tools/check-tg-chessbot-ui.mjs [static,setup,engine,win,loss,draw,touch,premove,errors,back,multi,menu,widths,shots,timeout] [http://127.0.0.1:9481] [out-dir]
//
// Needs a PHP server over public_html and Playwright next to this script
// (tools/node_modules, Chrome through channel: 'chrome'). «timeout» waits the
// full 25 s engine timeout and is not in the default set.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const want = new Set((process.argv[2] || 'static,setup,engine,win,loss,draw,touch,premove,errors,back,multi,menu,widths,shots').split(','));
const ORIGIN = process.argv[3] || 'http://127.0.0.1:9481';
const OUT = path.resolve(process.argv[4] || path.join(HERE, 'scratch_tg_chessbot_shots'));
fs.mkdirSync(OUT, { recursive: true });
const PUB = path.join(HERE, '..', 'public_html');
const HTACCESS = fs.readFileSync(path.join(PUB, '.htaccess'), 'utf8');
const cspLine = test => HTACCESS.split('\n').filter(l => l.includes('Header always set Content-Security-Policy') && test(l))[0].match(/"(.+)"/)[1];
const CSP_PAGE = cspLine(l => l.includes('telegram.org'));
const CSP_ENGINE = cspLine(l => l.includes("default-src 'none'") && l.includes('wasm-unsafe-eval'));
const CSP_SITE = cspLine(l => l.includes('mc.yandex.ru'));
const INIT = 'query_id=1&user=%7B%22id%22%3A1%7D&hash=x';
const HASH = '#tgWebAppData=query_id%3D1&tgWebAppVersion=8.0&tgWebAppPlatform=ios';
const RUN = '1764600000.' + 'c'.repeat(32);
const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const b = await chromium.launch({ channel: 'chrome' });
let fails = 0;
function check(name, ok, info) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined && !ok ? '  ' + JSON.stringify(info).slice(0, 600) : ''));
  if (!ok) { fails++; }
}
function tgStub(init, scheme) {
  return `window.__tg=[];(function(){var log=function(n){return function(){window.__tg.push(n);}};
window.Telegram={WebApp:{version:'8.0',platform:'ios',colorScheme:'${scheme || 'dark'}',themeParams:{},initData:${JSON.stringify(init)},initDataUnsafe:{user:{id:1,first_name:'Тест',last_name:'Игрок'}},
ready:log('ready'),expand:log('expand'),close:log('close'),isVersionAtLeast(){return true},disableVerticalSwipes:log('disableVerticalSwipes'),
onEvent:log('onEvent'),offEvent:log('offEvent'),setHeaderColor:log('setHeaderColor'),setBackgroundColor:log('setBackgroundColor'),setBottomBarColor:log('setBottomBarColor'),
openLink:function(u){window.__tg.push('openLink:'+u);},showConfirm:function(t,cb){window.__tg.push('confirm');setTimeout(function(){cb(true);},10);},
BackButton:{show:log('back.show'),hide:log('back.hide'),onClick:function(f){window.__back=f;window.__tg.push('back.onClick');},offClick:log('back.offClick')},
HapticFeedback:{impactOccurred:log('haptic.impact'),notificationOccurred:log('haptic.notify'),selectionChanged:log('haptic.select')}}};})();`;
}
function fakeEngine(script, o = {}) {
  return `self.__cmds = [];
var script = ${JSON.stringify(script)};
var n = 0;
onmessage = function (e) {
  var d = e.data;
  if (typeof d !== 'string') {
    self.__cmds.push('[object]');
    if (d && d.progressPort) { ${o.progress ? 'd.progressPort.postMessage({ percent: 0.42, loaded: 775307, total: 1845971 });' : ''} }
    return;
  }
  self.__cmds.push(d);
  if (d === 'setoption name CanOutputEngineDownloadProgress') { postMessage('info WillOutputEngineDownloadProgress'); return; }
  if (d === 'uci') { setTimeout(function () { postMessage({ percent: 1, loaded: 1, total: 1 }); postMessage('id name Fake'); postMessage('uciok'); }, ${o.load || 120}); return; }
  if (d === 'isready') { ${o.noReady ? '' : "postMessage('readyok');"} return; }
  if (d.indexOf('position') === 0) { var m = d.split(' moves ')[1]; n = m ? m.split(' ').length : 0; return; }
  if (d.indexOf('go') === 0) {
    ${o.crashAt !== undefined ? 'if (n === ' + o.crashAt + ') { throw new Error("engine crashed"); }' : ''}
    var mv = script[Math.floor(n / 2)] || '(none)';
    setTimeout(function () { postMessage('info depth 1 score cp 12'); postMessage('bestmove ' + mv + ' ponder a2a3'); }, ${o.think || 200});
  }
};`;
}
function topFixture(opts = {}) {
  const rows = (n, top, elo, me) => Array.from({ length: n }, (_, k) => ({ n: k + 1, name: k === 0 && opts.long ? 'Очень-очень длинное имя игрока для проверки многоточия' : 'Шахматист ' + (k + 1), score: Math.max(1, top - k * 2), lines: elo - k * 40, me: me === k + 1 }));
  const base = {
    snake: { top: [], me: null, players: 0 }, snake_medium: { top: [], me: null, players: 0 }, snake_hard: { top: [], me: null, players: 0 },
    blocks: { top: [], me: null, players: 0 },
    chessbot_1: { top: rows(10, 21, 1590), me: { place: 14, best: 2, lines: 1500 }, players: 88 },
    chessbot_2: { top: rows(4, 9, 1990, 2), me: { place: 2, best: 7, lines: 1950 }, players: 4 },
    chessbot_3: { top: rows(1, 1, 2150), me: null, players: 1 },
    chessbot_4: { top: [], me: null, players: 0 }
  };
  if (opts.long) { base.chessbot_1.top[0].name = 'Очень-очень длинное имя игрока для проверки многоточия'; }
  return base;
}

async function open(opts, api = {}) {
  const ctx = await b.newContext({ deviceScaleFactor: 2, viewport: { width: 390, height: 844 }, ...opts });
  const p = await ctx.newPage();
  p.setDefaultNavigationTimeout(45000);
  p.setDefaultTimeout(20000);
  const errs = [];
  const log = [];
  const bot = [];
  const states = [];
  const navs = [];
  const workers = [];
  p.on('console', m => {
    if (m.type() !== 'error' && m.type() !== 'warning') { return; }
    if (api.quiet404 && m.text().includes('Failed to load resource')) { return; }
    errs.push(m.type() + ': ' + m.text());
  });
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('worker', w => {
    const rec = { w, closed: false };
    w.on('close', () => { rec.closed = true; });
    workers.push(rec);
  });
  await p.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));
  });
  if (api.noWorker) { await p.addInitScript(() => { window.Worker = undefined; }); }
  if (api.local) { await p.addInitScript(l => { try { for (const k in l) { localStorage.setItem(k, l[k]); } } catch (e) { return; } }, api.local); }
  await p.route('https://telegram.org/**', r => r.fulfill({ body: api.noTg ? '' : tgStub(api.init === undefined ? INIT : api.init, api.scheme), contentType: 'text/javascript' }));
  await p.route(u => u.pathname === '/tg-app.php' || u.pathname === '/tg-app', async r => {
    const url = r.request().url();
    if (new URL(url).pathname === '/tg-app' && api.stubApp) {
      navs.push(url);
      await r.fulfill({ body: '<!DOCTYPE html><title>next</title><p>next</p>', contentType: 'text/html' });
      return;
    }
    const res = await r.fetch({ url: url.replace('/tg-app?', '/tg-app.php?') });
    await r.fulfill({ response: res, headers: { ...res.headers(), 'content-security-policy': CSP_PAGE } });
  });
  await p.route(u => u.pathname === '/licenses/stockfish/README.txt', r => { navs.push(r.request().url()); r.fulfill({ body: 'license', contentType: 'text/plain' }); });
  await p.route(u => u.origin === ORIGIN && /^\/js\/stockfish-[0-9a-z-]+\.js$/.test(u.pathname), async r => {
    if (api.engine404) { await r.fulfill({ status: 404, body: 'nope', contentType: 'text/plain' }); return; }
    if (api.fake) { await r.fulfill({ body: api.fake, contentType: 'text/javascript', headers: { 'content-security-policy': CSP_ENGINE } }); return; }
    const res = await r.fetch();
    await r.fulfill({ response: res, headers: { ...res.headers(), 'content-security-policy': CSP_ENGINE } });
  });
  await p.route(u => u.origin === ORIGIN && /^\/js\/(?!stockfish-).+\.js$/.test(u.pathname), async r => {
    const res = await r.fetch();
    await r.fulfill({ response: res, headers: { ...res.headers(), 'content-security-policy': CSP_SITE } });
  });
  await p.route(u => u.pathname === '/api/chess_bot.php', async r => {
    let body = {};
    try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) { body = {}; }
    bot.push(body);
    if (api.botStatus) { await r.fulfill({ status: api.botStatus, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'rate' }) }); return; }
    const res = await r.fetch();
    let j = null;
    try { j = await res.json(); } catch (e) { j = null; }
    if (j && api.patch) { j = api.patch(body, j); }
    if (j && j.ok) { states.push(j); }
    await r.fulfill({ status: res.status(), contentType: 'application/json', body: JSON.stringify(j) });
  });
  await p.route(u => u.pathname === '/api/tg_game.php', async r => {
    let body = {};
    try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) { body = {}; }
    log.push(body);
    if (api.topStatus && body.act === 'end') { await r.fulfill({ status: api.topStatus, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'result' }) }); return; }
    if (body.act === 'start') { await r.fulfill({ json: { ok: true, run: RUN } }); return; }
    if (body.act === 'end') { await r.fulfill({ json: { ok: true, best: 3, record: true, top: [], me: { place: api.place || 5, best: 3, lines: body.elo }, players: 40 } }); return; }
    await r.fulfill({ json: { ok: true, games: api.games || topFixture({ long: true }) } });
  });
  if (api.cm) {
    await p.route(u => u.pathname === '/api/cm_chess.php', async r => {
      let body = {};
      try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) { body = {}; }
      log.push(body);
      await r.fulfill({ json: api.cm(body) });
    });
  }
  const q = api.q === undefined ? 'chessbot' : api.q;
  await p.goto(`${ORIGIN}/tg-app.php?tgWebAppStartParam=${q}${api.extra || ''}${api.hash || ''}`, { waitUntil: 'load' });
  await p.waitForTimeout(api.settle || 500);
  return { ctx, p, errs, log, bot, states, navs, workers };
}

const txt = (p, sel) => p.locator(sel).first().textContent();
const count = (p, sel) => p.locator(sel).count();
const tgCalls = p => p.evaluate(() => window.__tg || []);
const csp = p => p.evaluate(() => window.__csp || []);
async function clean(p, errs, tag) {
  check(`no console errors (${tag})`, errs.length === 0, errs);
  const v = await csp(p);
  check(`no CSP violations (${tag})`, v.length === 0, v);
}
async function until(fn, ms = 15000, step = 60) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await fn()) { return true; }
    await new Promise(r => setTimeout(r, step));
  }
  return false;
}
const last = s => s.states[s.states.length - 1] || null;
async function orientOf(p) {
  return p.evaluate(() => {
    const b = document.querySelector('.tc-board');
    const first = b && b.querySelector('.tc-sq .tc-co.is-r');
    return first && first.textContent === '8' ? 'w' : 'b';
  });
}
async function sqXY(p, sq) {
  const r = await p.locator('.tc-board').boundingBox();
  const o = await orientOf(p);
  const f = 'abcdefgh'.indexOf(sq[0]);
  const rk = +sq[1];
  const col = o === 'w' ? f : 7 - f;
  const row = o === 'w' ? 8 - rk : rk - 1;
  return [r.x + (col + 0.5) * r.width / 8, r.y + (row + 0.5) * r.height / 8];
}
async function play(p, uci, how = 'tap') {
  const a = await sqXY(p, uci.slice(0, 2));
  const z = await sqXY(p, uci.slice(2, 4));
  if (how === 'drag') {
    await p.mouse.move(a[0], a[1]);
    await p.mouse.down();
    await p.mouse.move((a[0] + z[0]) / 2, (a[1] + z[1]) / 2, { steps: 4 });
    await p.mouse.move(z[0], z[1], { steps: 4 });
    await p.mouse.up();
    return;
  }
  for (const [x, y] of [a, z]) {
    if (how === 'touch') { await p.touchscreen.tap(x, y); } else { await p.mouse.click(x, y); }
    await p.waitForTimeout(90);
  }
}
async function waitPlies(s, n, ms = 15000) {
  return until(() => { const l = last(s); return !!(l && l.moves.length >= n); }, ms);
}
async function startGame(p, opts = {}) {
  if (opts.elo) { await p.locator('#tc-elo').fill(String(opts.elo)); }
  if (opts.color) { await p.locator(`.tc-pick[data-c="${opts.color}"]`).click(); }
  await p.locator('.tc-go').click();
  await p.locator('.tc-board .tc-sq').first().waitFor({ state: 'visible' });
}
async function engineCmds(s) {
  const rec = s.workers[s.workers.length - 1];
  if (!rec) { return []; }
  try { return await rec.w.evaluate(() => self.__cmds || []); } catch (e) { return ['evaluate failed: ' + e.message]; }
}
async function noOverflow(p, sel) {
  return p.evaluate(s => {
    const iw = window.innerWidth;
    const bad = [];
    for (const n of document.querySelectorAll(s + ' *')) {
      if (n.closest('.tc-moves, .tc-confetti')) { continue; }
      const r = n.getBoundingClientRect();
      if (r.width && (r.right > iw + 0.5 || r.left < -0.5)) { bad.push((typeof n.className === 'string' ? n.className : n.tagName) + ' ' + Math.round(r.left) + '..' + Math.round(r.right)); }
    }
    return { sw: document.documentElement.scrollWidth, iw, bad: bad.slice(0, 5) };
  }, sel);
}

if (want.has('static')) {
  const files = { 'js/tg-chess.js': 'js', 'js/tg-games.js': 'js', 'css/tg-chess.css': 'css', 'css/tg-games.css': 'css' };
  for (const [f, kind] of Object.entries(files)) {
    const s = fs.readFileSync(path.join(PUB, f), 'utf8');
    if (kind === 'js') {
      check(`static ${f}: no comments`, !/^\s*\/\//m.test(s) && !s.includes('/*'));
      check(`static ${f}: no innerHTML / insertAdjacentHTML / document.write`, !/innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(s));
      check(`static ${f}: ES5 style`, !/\b(let|const|class)\s|=>|`/.test(s));
      check(`static ${f}: no inline handlers or eval`, !/\.setAttribute\(\s*"on|\beval\(|new Function\(/.test(s));
    } else {
      check(`static ${f}: no comments`, !s.includes('/*'));
    }
    check(`static ${f}: no blend modes`, !/blend-mode|globalCompositeOperation/.test(s));
    check(`static ${f}: no NUL bytes or raw no-break spaces`, !s.includes(String.fromCharCode(0)) && !s.includes(String.fromCharCode(160)));
  }
  const html = await (await fetch(`${ORIGIN}/tg-app.php?tgWebAppStartParam=chessbot`)).text();
  check('static: chessbot page has data-mode="bot", css v6, js v8', html.includes('data-mode="bot"') && html.includes('css/tg-chess.css?v=6') && html.includes('js/tg-chess.js?v=8'));
  const mp = await (await fetch(`${ORIGIN}/tg-app.php?tgWebAppStartParam=ch5`)).text();
  check('static: multiplayer page has no data-mode', mp.includes('id="tc"') && !mp.includes('data-mode'));
}

if (want.has('setup')) {
  const s = await open({}, { fake: fakeEngine([]) });
  const { p, errs } = s;
  check('setup: screen shown, aria-busy cleared', await p.locator('.tc-setup').isVisible() && (await p.locator('#tc').getAttribute('aria-busy')) === 'false');
  check('setup: default 1500 Elo, «Новичок», white', (await txt(p, '.tc-elo-num')) === '1500' && (await txt(p, '.tc-band-t')) === 'Новичок' && (await p.locator('.tc-pick[aria-checked="true"]').getAttribute('data-c')) === 'w');
  check('setup: slider 1320..3190 step 10', (await p.locator('#tc-elo').getAttribute('min')) === '1320' && (await p.locator('#tc-elo').getAttribute('max')) === '3190' && (await p.locator('#tc-elo').getAttribute('step')) === '10');
  const bands = [[1320, 'Новичок'], [1590, 'Новичок'], [1600, 'Любитель'], [1990, 'Любитель'], [2000, 'Сильный'], [2390, 'Сильный'], [2400, 'Мастер'], [3180, 'Мастер']];
  const seen = [];
  for (const [v, name] of bands) {
    await p.locator('#tc-elo').fill(String(v));
    seen.push([v, await txt(p, '.tc-elo-num'), await txt(p, '.tc-band-t'), await p.locator('#tc').getAttribute('data-band')]);
  }
  check('setup: band names at the edges (1590/1600, 1990/2000, 2390/2400)', seen.every((x, i) => x[1] === String(bands[i][0]) && x[2] === bands[i][1]), seen);
  check('setup: data-band follows the band', seen.map(x => x[3]).join('') === '11223344', seen.map(x => x[3]));
  await p.locator('#tc-elo').focus();
  await p.keyboard.press('Home');
  await p.keyboard.press('ArrowRight');
  check('setup: keyboard steps by 10', (await txt(p, '.tc-elo-num')) === '1330', await txt(p, '.tc-elo-num'));
  await p.keyboard.press('End');
  check('setup: right end reads «Максимум», band «Мастер», no Elo unit', (await txt(p, '.tc-elo-num')) === 'Максимум' && (await txt(p, '.tc-band-t')) === 'Мастер' && !(await p.locator('.tc-elo-u').isVisible()));
  check('setup: slider has a readable value', (await p.locator('#tc-elo').getAttribute('aria-valuetext')) === 'Максимум, Мастер');
  check('setup: bot line changes with the band', (await txt(p, '.tc-say')) === 'Никаких поблажек. Удачи.');
  check('setup: haptic on band change', (await tgCalls(p)).includes('haptic.select'));
  await p.locator('.tc-pick[data-c="r"]').click();
  check('setup: colour is a radio group', (await p.locator('.tc-picks').getAttribute('role')) === 'radiogroup' && (await p.locator('.tc-pick[data-c="r"]').getAttribute('aria-checked')) === 'true' && (await p.locator('.tc-pick[data-c="w"]').getAttribute('aria-checked')) === 'false');
  await p.locator('.tc-pick[data-c="r"]').focus();
  await p.keyboard.press('ArrowRight');
  check('setup: arrow keys move the colour', (await p.locator('.tc-pick[aria-checked="true"]').getAttribute('data-c')) === 'b');
  await p.locator('#tc-elo').fill('2150');
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(400);
  check('setup: Elo and colour remembered after reload', (await txt(p, '.tc-elo-num')) === '2150' && (await p.locator('.tc-pick[aria-checked="true"]').getAttribute('data-c')) === 'b', [await txt(p, '.tc-elo-num'), await p.evaluate(() => localStorage.getItem('tc-bot'))]);
  check('setup: credit link', (await txt(p, '.tc-credit')) === 'Stockfish 19 · GPLv3' && (await p.locator('.tc-credit').getAttribute('href')) === '/licenses/stockfish/README.txt');
  await p.locator('.tc-credit').click();
  const calls = await tgCalls(p);
  check('setup: credit opens through tg.openLink in Telegram', calls.includes('openLink:' + ORIGIN + '/licenses/stockfish/README.txt') && p.url().includes('chessbot'), calls.filter(c => c.startsWith('openLink')));
  check('setup: no Back button without from=games', !calls.includes('back.show'));
  check('setup: engine prefetched on the setup screen', s.workers.length >= 1);
  check('setup: no API calls before the start', s.bot.length === 0 && s.log.length === 0, [s.bot, s.log]);
  check('setup: ready + expand + swipes off', calls.includes('ready') && calls.includes('expand') && calls.includes('disableVerticalSwipes'));
  await clean(p, errs, 'setup');
  await s.ctx.close();
  {
    const r = await open({}, { noTg: true, fake: fakeEngine([]) });
    check('setup outside Telegram: same screen, link opens normally', await r.p.locator('.tc-setup').isVisible() && (await r.p.locator('.tc-credit').getAttribute('target')) === '_blank');
    await clean(r.p, r.errs, 'setup no tg');
    await r.ctx.close();
  }
}

if (want.has('engine')) {
  for (const color of ['w', 'b']) {
    const s = await open({}, {});
    const { p, errs } = s;
    await startGame(p, { elo: 1600, color });
    const me = color;
    check(`real engine (${me}): board orientation`, (await orientOf(p)) === me);
    check(`real engine (${me}): no clocks, no draw button`, await count(p, '.tc-clock') === 0 && await count(p, '.tc-half') === 0 && (await txt(p, '.tc-actions')).includes('Сдаться'));
    check(`real engine (${me}): bot bar = Stockfish 1600 with engine avatar`, (await txt(p, '.tc-bar.is-top .tc-name')) === 'Stockfish 1600' && await count(p, '.tc-bar.is-top .tc-ava.is-engine .tc-chip') === 1);
    check(`real engine (${me}): player bar = Telegram name`, (await txt(p, '.tc-bar.is-bottom .tc-name')) === 'Тест Игрок');
    let plies = me === 'w' ? 0 : 1;
    if (me === 'b') {
      const ok = await waitPlies(s, 1, 30000);
      check('real engine (b): bot makes the first move', ok, s.states.map(x => x.moves.length));
    }
    for (let k = 0; k < 3; k++) {
      await until(async () => (await txt(p, '.tc-status-t')).startsWith('Ваш ход') || (await txt(p, '.tc-status-t')).startsWith('Сделайте'), 30000);
      const st = last(s);
      const mv = ['e2e4', 'd2d4', 'g1f3', 'b1c3', 'e7e5', 'd7d5', 'g8f6', 'b8c6', 'e7e6', 'c7c6'].find(m => st.legal.includes(m)) || st.legal[0];
      await play(p, mv, k === 1 ? 'drag' : 'tap');
      plies += 2;
      const ok = await waitPlies(s, plies, 30000);
      check(`real engine (${me}): move ${k + 1} ${mv} answered by the engine`, ok && last(s).moves.length === plies && last(s).turn === me, last(s) && last(s).moves);
      if (k === 0 && me === 'w') { await p.screenshot({ path: `${OUT}/game-white-390.png` }); }
    }
    check(`real engine (${me}): requests carry all moves from the start`, s.bot.every(x => Array.isArray(x.moves)) && s.bot[s.bot.length - 1].moves.length === plies, s.bot.map(x => x.moves.length));
    check(`real engine (${me}): move list shows every ply`, await count(p, '.tc-moves .tc-mv') === plies);
    check(`real engine (${me}): no cm_chess polling`, s.log.every(x => x.act === 'start'));
    if (me === 'b') { await p.screenshot({ path: `${OUT}/game-black-390.png` }); }
    await clean(p, errs, 'real engine ' + me);
    await s.ctx.close();
  }
  {
    const s = await open({}, { fake: fakeEngine(['e7e5'], { think: 600 }) });
    await s.p.locator('#tc-elo').fill('3190');
    await startGame(s.p, { color: 'w' });
    await play(s.p, 'e2e4');
    await waitPlies(s, 2);
    const cmds = await engineCmds(s);
    const i = cmds.indexOf('uci');
    check('UCI at Максимум: LimitStrength false, isready, ucinewgame, go movetime 1500', i >= 0 && cmds.includes('setoption name UCI_LimitStrength value false') && !cmds.some(c => c.startsWith('setoption name UCI_Elo')) && cmds.indexOf('isready') > cmds.indexOf('setoption name UCI_LimitStrength value false') && cmds.indexOf('ucinewgame') > cmds.indexOf('isready') && cmds.includes('position startpos moves e2e4') && cmds.includes('go movetime 1500'), cmds);
    check('UCI at Максимум: bot bar «Stockfish · максимум»', (await txt(s.p, '.tc-bar.is-top .tc-name')) === 'Stockfish · максимум');
    check('UCI at Максимум: top run started for chessbot_4', s.log.length === 1 && s.log[0].act === 'start' && s.log[0].game === 'chessbot_4' && s.log[0].init === INIT, s.log);
    await clean(s.p, s.errs, 'max');
    await s.ctx.close();
  }
}

if (want.has('win')) {
  const s = await open({ hasTouch: true, isMobile: true }, { fake: fakeEngine(['a7a6', 'a6a5', 'a8a7', 'a7a8', 'a8a7'], { think: 900 }) });
  const { p, errs } = s;
  await startGame(p, { elo: 1850, color: 'w' });
  check('win: start request for chessbot_2', s.log.length === 1 && s.log[0].act === 'start' && s.log[0].game === 'chessbot_2', s.log);
  const cmds0 = await engineCmds(s);
  check('win: UCI handshake with UCI_Elo 1850', cmds0.includes('uci') && cmds0.includes('setoption name UCI_LimitStrength value true') && cmds0.includes('setoption name UCI_Elo value 1850') && cmds0.indexOf('setoption name UCI_Elo value 1850') < cmds0.indexOf('isready'), cmds0);
  const line = ['e2e4', 'f1c4', 'd1h5', 'd2d3', 'a2a3', 'h5f7'];
  for (let k = 0; k < line.length; k++) {
    await until(async () => (await txt(p, '.tc-status-t')).match(/^(Ваш ход|Сделайте|Шах)/), 15000);
    await play(p, line[k], 'touch');
    if (k === 0) {
      await p.waitForTimeout(250);
      check('win: «думает» while the engine thinks', (await txt(p, '.tc-status-t')) === 'Stockfish думает…' && await p.locator('.tc-think.is-on').isVisible() && (await txt(p, '.tc-think-t')) === 'думает');
      await p.screenshot({ path: `${OUT}/bot-thinking-390.png` });
    }
    await waitPlies(s, k * 2 + 1);
  }
  await p.locator('.tc-end .tc-card').waitFor({ state: 'visible' });
  check('win: server says mate, white wins', last(s).status === 'done' && last(s).reason === 'mate' && last(s).winner === 'w' && last(s).moves.length === 11, last(s));
  check('win: end card texts', (await txt(p, '.tc-card-t')) === 'Вы победили!' && (await txt(p, '.tc-card-sub')) === 'Stockfish 1850 получил мат');
  await until(() => s.log.length >= 2);
  const end = s.log[1];
  check('win: end request with run, all moves and Elo', end && end.act === 'end' && end.game === 'chessbot_2' && end.run === RUN && end.elo === 1850 && end.init === INIT && JSON.stringify(end.moves) === JSON.stringify(last(s).moves), end);
  await until(async () => (await count(p, '.tc-card-top.is-ok')) === 1);
  check('win: top line on the card', (await txt(p, '.tc-card-top-t')) === 'Победа засчитана — 3-я на уровне «Любитель»' && (await txt(p, '.tc-card-top-s')) === 'Вы в топе: 5-е место', [await txt(p, '.tc-card-top')]);
  check('win: card buttons Доска / Новая партия', (await txt(p, '.tc-card .tc-btn.is-ghost')) === 'Доска' && (await txt(p, '.tc-card .tc-btn.is-main')) === 'Новая партия');
  await until(() => s.workers.every(x => x.closed), 3000);
  check('win: engine worker terminated when the game ended', s.workers.length >= 1 && s.workers.every(x => x.closed), s.workers.map(x => x.closed));
  await p.waitForTimeout(900);
  await p.screenshot({ path: `${OUT}/win-card-390.png` });
  await p.locator('.tc-card .tc-btn.is-ghost').click();
  check('win: «Доска» hides the card, actions show Итог/Новая партия', !(await p.locator('.tc-end').count()) && (await txt(p, '.tc-actions')).includes('Новая партия'));
  await p.locator('.tc-actions .tc-btn.is-main').click();
  check('win: «Новая партия» goes back to setup with the same choice', await p.locator('.tc-setup').isVisible() && (await txt(p, '.tc-elo-num')) === '1850');
  check('win: no extra requests', s.log.length === 2, s.log.map(x => x.act));
  await clean(p, errs, 'win');
  await s.ctx.close();
  for (const [st, want2] of [[422, 'Эта победа в топ не попала'], [500, 'Не удалось засчитать победу']]) {
    const r = await open({}, { topStatus: st, fake: fakeEngine(['a7a6', 'a6a5', 'a8a7', 'a7a8', 'a8a7'], { think: 60 }) });
    await startGame(r.p, { elo: 1500, color: 'w' });
    for (let k = 0; k < line.length; k++) {
      await until(async () => (await txt(r.p, '.tc-status-t')).match(/^(Ваш ход|Сделайте|Шах)/), 15000);
      await play(r.p, line[k]);
      await waitPlies(r, k * 2 + 1);
    }
    await until(async () => (await count(r.p, '.tc-card-top.is-no, .tc-card-top.is-err')) === 1);
    check(`win ${st}: card says ${want2}`, (await txt(r.p, '.tc-card-top-t')) === want2);
    if (st === 500) {
      check('win 500: retry button asks again', await r.p.locator('.tc-card-retry').isVisible());
      await r.p.locator('.tc-card-retry').click();
      await until(() => r.log.filter(x => x.act === 'end').length === 2);
      check('win 500: second end request with the same run', r.log.filter(x => x.act === 'end').length === 2 && r.log.filter(x => x.act === 'end')[1].run === RUN);
    }
    await r.ctx.close();
  }
}

if (want.has('loss')) {
  const s = await open({}, { fake: fakeEngine(['e7e5', 'd8h4'], { think: 80 }) });
  const { p, errs } = s;
  await startGame(p, { elo: 1500, color: 'w' });
  await play(p, 'f2f3');
  await waitPlies(s, 2);
  await until(async () => (await txt(p, '.tc-status-t')) === 'Ваш ход');
  await play(p, 'g2g4');
  await p.locator('.tc-end .tc-card').waitFor({ state: 'visible' });
  check('loss: mate by the bot', last(s).winner === 'b' && last(s).reason === 'mate');
  check('loss: end card texts', (await txt(p, '.tc-card-t')) === 'Вы проиграли' && (await txt(p, '.tc-card-sub')) === 'Stockfish 1500 поставил мат' && !(await p.locator('.tc-card-top').isVisible()));
  await p.waitForTimeout(400);
  check('loss: only the start request, nothing on the loss', s.log.length === 1 && s.log[0].act === 'start', s.log);
  check('loss: check square shown on the board', await count(p, '.tc-sq.is-check') === 1);
  await clean(p, errs, 'loss');
  await s.ctx.close();
  {
    const r = await open({}, { fake: fakeEngine(['e7e5', 'g8f6'], { think: 80 }) });
    await startGame(r.p, { color: 'w' });
    await play(r.p, 'e2e4');
    await waitPlies(r, 2);
    await r.p.locator('.tc-actions .tc-btn.is-danger').click();
    await r.p.locator('.tc-end .tc-card').waitFor({ state: 'visible' });
    check('resign: Telegram confirm, then a local loss', (await tgCalls(r.p)).includes('confirm') && (await txt(r.p, '.tc-card-t')) === 'Вы проиграли' && (await txt(r.p, '.tc-card-sub')) === 'Вы сдались');
    await r.p.waitForTimeout(400);
    check('resign: nothing sent to the top, no extra chess_bot call', r.log.length === 1 && r.bot.length === 3, [r.log, r.bot.length]);
    await clean(r.p, r.errs, 'resign');
    await r.ctx.close();
  }
  {
    const r = await open({}, { init: '', fake: fakeEngine(['e7e5'], { think: 80 }) });
    await startGame(r.p, { color: 'w' });
    check('outside Telegram: player is «Вы» without the «вы» tag', (await txt(r.p, '.tc-bar.is-bottom .tc-name')) === 'Вы' && !(await r.p.locator('.tc-bar.is-bottom .tc-you').isVisible()));
    await play(r.p, 'e2e4');
    await waitPlies(r, 2);
    await r.p.locator('.tc-actions .tc-btn.is-danger').click();
    check('outside Telegram: resign asks in a page dialog', await r.p.locator('.tc-dlg').isVisible());
    await r.p.locator('.tc-dlg .tc-btn.is-danger-main').click();
    await r.p.locator('.tc-end .tc-card').waitFor({ state: 'visible' });
    check('outside Telegram: resigned, no tg_game requests at all', (await txt(r.p, '.tc-card-sub')) === 'Вы сдались' && r.log.length === 0, r.log);
    await clean(r.p, r.errs, 'no initData');
    await r.ctx.close();
  }
}

if (want.has('draw')) {
  const patch = (body, j) => (body.moves && body.moves.length === 4 ? { ...j, status: 'done', result: '1/2', reason: 'repeat', winner: null, legal: [] } : j);
  const s = await open({}, { patch, fake: fakeEngine(['e7e5', 'b8c6'], { think: 60 }) });
  await startGame(s.p, { color: 'w' });
  await play(s.p, 'e2e4');
  await waitPlies(s, 2);
  await until(async () => (await txt(s.p, '.tc-status-t')) === 'Ваш ход');
  await play(s.p, 'g1f3');
  await s.p.locator('.tc-end .tc-card').waitFor({ state: 'visible' });
  check('draw: card «Ничья» / «Троекратное повторение», two kings', (await txt(s.p, '.tc-card-t')) === 'Ничья' && (await txt(s.p, '.tc-card-sub')) === 'Троекратное повторение' && await count(s.p, '.tc-card-k.is-pair') === 2);
  await s.p.waitForTimeout(300);
  check('draw: nothing sent to the top', s.log.length === 1);
  await clean(s.p, s.errs, 'draw');
  await s.ctx.close();
}

if (want.has('touch')) {
  const s = await open({ hasTouch: true, isMobile: true }, { fake: fakeEngine(['a7a6', 'a6a5', 'a8a6', 'a6a7', 'a7a8'], { think: 60 }) });
  const { p, errs } = s;
  await startGame(p, { color: 'w' });
  const line = ['h2h4', 'h4h5', 'h5h6', 'h6g7'];
  for (let k = 0; k < line.length; k++) {
    await until(async () => (await txt(p, '.tc-status-t')).match(/^(Ваш ход|Сделайте)/), 15000);
    await play(p, line[k], 'touch');
    await waitPlies(s, k * 2 + 2);
  }
  await until(async () => (await txt(p, '.tc-status-t')) === 'Ваш ход');
  const a = await sqXY(p, 'g7');
  const z = await sqXY(p, 'h8');
  await p.touchscreen.tap(a[0], a[1]);
  await p.waitForTimeout(100);
  await p.touchscreen.tap(z[0], z[1]);
  await p.waitForTimeout(350);
  check('touch: promotion picker opens and stays open after the tap', await p.locator('.tc-promo-col').isVisible() && await count(p, '.tc-promo-pick') === 4);
  await p.screenshot({ path: `${OUT}/promo-touch-390.png` });
  const q = await p.locator('.tc-promo-pick').first().boundingBox();
  await p.touchscreen.tap(q.x + q.width / 2, q.y + q.height / 2);
  await waitPlies(s, 9);
  check('touch: promotion to a queen reached the server', last(s).moves[8] === 'g7h8q' && last(s).san[8].startsWith('gxh8=Q'), last(s).san);
  await clean(p, errs, 'touch');
  await s.ctx.close();
}

if (want.has('errors')) {
  {
    const s = await open({}, { engine404: true, quiet404: true });
    await s.p.locator('.tc-go').click();
    await s.p.locator('.tc-err').waitFor({ state: 'visible', timeout: 10000 });
    check('engine 404: error screen with retry', (await txt(s.p, '.tc-screen-title')) === 'Stockfish не запустился' && (await txt(s.p, '.tc-screen-sub')).includes('iOS 16') && await s.p.locator('.tc-err .tc-btn.is-main').isVisible());
    await s.p.screenshot({ path: `${OUT}/engine-error-390.png` });
    await s.p.route(u => u.origin === ORIGIN && /^\/js\/stockfish-[0-9a-z-]+\.js$/.test(u.pathname), r => r.fulfill({ body: fakeEngine(['e7e5']), contentType: 'text/javascript', headers: { 'content-security-policy': CSP_ENGINE } }));
    await s.p.locator('.tc-err .tc-btn.is-main').click();
    await s.p.locator('.tc-board .tc-sq').first().waitFor({ state: 'visible' });
    await play(s.p, 'e2e4');
    check('engine 404: retry starts the game with a working engine', await waitPlies(s, 2));
    check('engine 404: no stray errors besides the failed load', s.errs.length === 0, s.errs);
    await s.ctx.close();
  }
  {
    const s = await open({}, { fake: fakeEngine(['e7e5']) });
    await startGame(s.p, { color: 'w' });
    await until(async () => (await txt(s.p, '.tc-status-t')).startsWith('Сделайте'));
    await s.p.route(u => u.pathname === '/api/chess_bot.php', r => r.abort('failed'));
    await play(s.p, 'e2e4');
    await s.p.waitForTimeout(400);
    check('network down: move reverted with a toast', (await txt(s.p, '.tc-toast')) === 'Нет связи — ход не отправлен' && (await txt(s.p, '.tc-status-t')).startsWith('Сделайте') && await count(s.p, '.tc-moves .tc-mv') === 0);
    await s.p.route(u => u.pathname === '/api/chess_bot.php', r => r.fulfill({ status: 429, contentType: 'application/json', body: '{"ok":false,"error":"rate"}' }));
    await play(s.p, 'e2e4');
    await s.p.waitForTimeout(400);
    check('429: move reverted with the rate toast', (await txt(s.p, '.tc-toast')) === 'Слишком часто — подождите пару секунд');
    await s.ctx.close();
  }
  {
    const winLine = ['a7a6', 'a6a5', 'a8a7', 'a7a8', 'a8a7'];
    const s = await open({}, { fake: fakeEngine(winLine, { crashAt: 3, think: 60 }) });
    await startGame(s.p, { elo: 2000, color: 'w' });
    await play(s.p, 'e2e4');
    await waitPlies(s, 2);
    await until(async () => (await txt(s.p, '.tc-status-t')) === 'Ваш ход');
    await play(s.p, 'f1c4');
    await s.p.locator('.tc-err').waitFor({ state: 'visible', timeout: 10000 });
    check('engine crash mid-game: error screen', (await txt(s.p, '.tc-screen-title')) === 'Stockfish не запустился');
    await s.p.route(u => u.origin === ORIGIN && /^\/js\/stockfish-[0-9a-z-]+\.js$/.test(u.pathname), r => r.fulfill({ body: fakeEngine(winLine, { think: 60 }), contentType: 'text/javascript', headers: { 'content-security-policy': CSP_ENGINE } }));
    await s.p.locator('.tc-err .tc-btn.is-main').click();
    await s.p.locator('.tc-board .tc-sq').first().waitFor({ state: 'visible' });
    check('engine crash: retry resumes the same game', await waitPlies(s, 4) && await count(s.p, '.tc-moves .tc-mv') === 4 && last(s).moves.slice(0, 3).join(' ') === 'e2e4 a7a6 f1c4', last(s) && last(s).moves);
    for (const [k, mv] of ['d1h5', 'd2d3', 'a2a3', 'h5f7'].entries()) {
      await until(async () => (await txt(s.p, '.tc-status-t')).match(/^(Ваш ход|Шах)/), 15000);
      await play(s.p, mv);
      await waitPlies(s, 5 + k * 2);
    }
    await until(() => s.log.some(x => x.act === 'end'));
    const end = s.log.find(x => x.act === 'end');
    check('engine crash: the win after resuming still counts with the first run', !!end && end.run === RUN && end.game === 'chessbot_3' && end.moves.length === 11 && s.log.filter(x => x.act === 'start').length === 1, s.log);
    await s.ctx.close();
  }
  {
    const s = await open({}, { noWorker: true });
    await s.p.locator('.tc-go').click();
    await s.p.locator('.tc-err').waitFor({ state: 'visible' });
    check('no Worker: error screen right away, no requests', (await txt(s.p, '.tc-screen-title')) === 'Stockfish не запустился' && s.bot.length === 0);
    await s.p.locator('.tc-err-back').click();
    check('no Worker: «К настройкам» returns to setup', await s.p.locator('.tc-setup').isVisible());
    await clean(s.p, s.errs, 'no worker');
    await s.ctx.close();
  }
  {
    const s = await open({}, { fake: fakeEngine(['e2e4'], { progress: true, load: 2500 }) });
    await startGame(s.p, { color: 'b' });
    await s.p.waitForTimeout(500);
    check('engine loading: status and pill show the download', (await txt(s.p, '.tc-status-t')) === 'Загружаем Stockfish…' && (await txt(s.p, '.tc-note')).includes('1,8 МБ') && (await txt(s.p, '.tc-think-t')) === 'загрузка 42%' && await s.p.locator('.tc-fuse.is-on').isVisible());
    await s.p.screenshot({ path: `${OUT}/engine-loading-390.png` });
    check('engine loading: bot moves once loaded', await waitPlies(s, 1, 8000));
    await clean(s.p, s.errs, 'loading');
    await s.ctx.close();
  }
}

if (want.has('timeout')) {
  const s = await open({}, { fake: fakeEngine([], { noReady: true }) });
  await s.p.locator('.tc-go').click();
  const t0 = Date.now();
  await s.p.locator('.tc-err').waitFor({ state: 'visible', timeout: 40000 });
  check('timeout: error screen after ~25 s without readyok', Date.now() - t0 > 20000, Date.now() - t0);
  await s.ctx.close();
}

if (want.has('premove')) {
  const s = await open({ viewport: { width: 1280, height: 860 } }, { fake: fakeEngine(['e7e5', 'd7d5', 'd5e4', 'g8f6'], { think: 1600 }) });
  const { p, errs } = s;
  const rdrag = async (f, t) => {
    const a = await sqXY(p, f), z = await sqXY(p, t);
    await p.mouse.move(a[0], a[1]);
    await p.mouse.down({ button: 'right' });
    await p.mouse.move(z[0], z[1], { steps: 6 });
    await p.mouse.up({ button: 'right' });
  };
  await startGame(p, { color: 'w' });
  await until(async () => (await txt(p, '.tc-status-t')).match(/^(Ваш ход|Сделайте)/), 15000);
  await play(p, 'e2e4');
  await p.waitForTimeout(150);
  await rdrag('a7', 'a5');
  check('premove: right drag draws an arrow while the engine thinks', (await count(p, '.tc-arrows path')) === 1);
  await play(p, 'g1f3');
  check('premove: a left click on the board erases the arrow', (await count(p, '.tc-arrows path')) === 0);
  await play(p, 'f3e5');
  const red = await count(p, '.tc-sq.is-pre');
  check('premove: chain g1f3 f3e5 while the engine thinks — red g1, f3, e5', red === 3, red);
  check('premove: queue note', (await txt(p, '.tc-note')).startsWith('Предходов в очереди: 2'), await txt(p, '.tc-note'));
  await waitPlies(s, 3);
  check('premove: after e7e5 the app plays g1f3 itself', last(s).moves[2] === 'g1f3', last(s).moves);
  await waitPlies(s, 5);
  check('premove: after d7d5 — f3e5', last(s).moves[4] === 'f3e5' && (await count(p, '.tc-sq.is-pre')) === 0, last(s).moves);
  await play(p, 'e4d5');
  check('premove: e4d5 queued', (await count(p, '.tc-sq.is-pre')) === 2);
  await waitPlies(s, 6);
  await until(async () => (await txt(p, '.tc-status-t')) === 'Ваш ход', 4000);
  check('premove: d5e4 took the pawn — e4d5 dropped, my turn', last(s).moves.length === 6 && (await count(p, '.tc-sq.is-pre')) === 0 && (await txt(p, '.tc-status-t')) === 'Ваш ход', [last(s).moves, await txt(p, '.tc-status-t')]);
  await play(p, 'b1c3');
  await p.waitForTimeout(300);
  await rdrag('h7', 'h5');
  check('premove: arrow drawn while the engine thinks', (await count(p, '.tc-arrows path')) === 1);
  await waitPlies(s, 8);
  await until(async () => (await count(p, '.tc-arrows path')) === 0, 3000);
  check('premove: the engine move erased the arrow', (await count(p, '.tc-arrows path')) === 0);
  check('premove: pencil button in bot mode', (await count(p, '.tc-pen')) === 1);
  await clean(p, errs, 'premove');
  await s.ctx.close();
}

if (want.has('back')) {
  const s = await open({}, { extra: '&from=games', hash: HASH, stubApp: false, fake: fakeEngine([]) });
  const calls = await tgCalls(s.p);
  check('back: BackButton shown with a handler when opened from the menu', calls.includes('back.onClick') && calls.includes('back.show'), calls);
  await s.p.route(u => u.pathname === '/tg-app' && u.searchParams.get('tgWebAppStartParam') === 'games', r => { s.navs.push(r.request().url()); r.fulfill({ body: '<!DOCTYPE html><p>menu</p>', contentType: 'text/html' }); });
  await s.p.evaluate(() => window.__back());
  await s.p.waitForURL(u => u.searchParams.get('tgWebAppStartParam') === 'games', { timeout: 10000 });
  const u = new URL(s.p.url());
  check('back: goes to the games menu keeping the Telegram hash', u.pathname === '/tg-app' && u.hash === HASH && s.navs.length === 1, s.p.url());
  await s.ctx.close();
}

if (want.has('multi')) {
  const legal = (await (await fetch(`${ORIGIN}/api/chess_bot.php`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"moves":[]}' })).json()).legal;
  let rev = 1;
  let moved = null;
  const cm = body => {
    if (body.move) { moved = body.move; rev++; }
    if (body.photos) { return { ok: true }; }
    const base = { ok: true, fen: START_FEN, turn: 'w', moves: [], san: [], last: null, check: null, legal, status: 'on', result: null, reason: null, winner: null, me: 'w', white: { name: 'Тест' }, black: { name: 'Соперник' }, rev, now: Date.now(), clock: { w: 300000, b: 300000, run: null, base: 300000 }, draw: null, first: null, c960: false };
    if (moved) {
      return { ...base, fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', turn: 'b', moves: [moved], san: ['e4'], last: moved, legal: [], clock: { w: 300000, b: 300000, run: 'b', base: 300000 } };
    }
    return base;
  };
  const s = await open({ hasTouch: true, isMobile: true }, { q: 'ch5', cm, settle: 1200 });
  const { p, errs } = s;
  check('multi: board without bot mode', await count(p, '#tc.is-bot') === 0 && await count(p, '.tc-setup') === 0 && await count(p, '.tc-think') === 0);
  check('multi: two clocks shown', await count(p, '.tc-clock') === 2 && await p.locator('.tc-clock').first().isVisible() && (await txt(p, '.tc-bar.is-bottom .tc-clock')) === '05:00');
  check('multi: draw offer and resign buttons', (await txt(p, '.tc-actions')).includes('Предложить ничью') && (await txt(p, '.tc-actions')).includes('Сдаться'));
  check('multi: polls cm_chess.php with the game id', s.log.some(x => x.game === 5 && x.init === INIT), s.log.slice(0, 3));
  await play(p, 'e2e4', 'touch');
  await until(() => moved === 'e2e4');
  check('multi: a tap move goes to cm_chess.php', moved === 'e2e4');
  check('multi: no chess_bot.php or tg_game.php calls', s.bot.length === 0 && s.log.every(x => x.act !== 'start'));
  await p.screenshot({ path: `${OUT}/multi-regression-390.png` });
  await clean(p, errs, 'multi');
  await s.ctx.close();
}

if (want.has('menu')) {
  const s = await open({}, { q: 'games', hash: HASH, stubApp: true, settle: 900 });
  const { p, errs } = s;
  check('menu: chess card with a 4-level switch', await count(p, '.tgm-chess .tgm-levels.is-4 .tgm-lv') === 4 && (await p.locator('.tgm-chess .tgm-lv[aria-checked="true"]').textContent()) === 'Новичок');
  check('menu: chess top rows with wins and Elo', (await txt(p, '.tgm-chess .tgm-row.is-p1 .tgm-pts')) === '21победа' && (await txt(p, '.tgm-chess .tgm-row.is-p1 .tgm-lines')) === 'до 1590 Elo' && (await p.locator('.tgm-chess .tgm-row.is-p1 .tgm-pts').getAttribute('aria-label')) === '21 победа');
  check('menu: own row 14 pinned under the top 3', (await txt(p, '.tgm-chess .tgm-row.is-me .tgm-n')) === '14' && (await txt(p, '.tgm-chess .tgm-row.is-me .tgm-pts')) === '2победы' && await count(p, '.tgm-chess .tgm-gap') === 1);
  check('menu: players line', (await txt(p, '.tgm-chess .tgm-foot')) === 'Всего игроков: 88');
  check('menu: hint about playing a friend kept', (await txt(p, '.tgm-chess-how')).includes('ответь на его сообщение словом') && (await txt(p, '.tgm-chess .tgm-word')) === '«шахматы»');
  check('menu: Play reads «Играть со Stockfish»', (await txt(p, '.tgm-chess .tgm-play')) === 'Играть со Stockfish');
  await p.locator('.tgm-chess').screenshot({ path: `${OUT}/menu-chess-card-390.png` });
  await p.locator('.tgm-chess .tgm-lv[data-lv="c2"]').click();
  await p.waitForTimeout(150);
  check('menu: «Любитель» shows its top, me #2 in place', await count(p, '.tgm-chess .tgm-row') === 3 && (await txt(p, '.tgm-chess .tgm-row.is-me .tgm-n')) === '2' && (await txt(p, '.tgm-chess .tgm-row.is-p1 .tgm-pts')) === '9побед');
  await p.locator('.tgm-chess .tgm-lv[data-lv="c4"]').click();
  await p.waitForTimeout(150);
  check('menu: empty level says nobody beat the bot', (await txt(p, '.tgm-chess .tgm-note')) === 'Пока никто не обыграл бота' && await count(p, '.tgm-chess .tgm-row') === 0);
  await p.locator('.tgm-chess .tgm-lv[data-lv="c3"]').click();
  await p.waitForTimeout(150);
  check('menu: level without me shows the hint to beat the bot', (await txt(p, '.tgm-chess .tgm-hint')) === 'Тебя пока нет в топе — обыграй бота');
  check('menu: snake switch untouched by the chess one', (await p.locator('.tgm-snake .tgm-lv[aria-checked="true"]').textContent()) === 'Лёгкий');
  await p.locator('.tgm-chess .tgm-btn-top').click();
  await p.locator('.tgm-sheet-card').waitFor({ state: 'visible' });
  await p.waitForTimeout(600);
  check('menu sheet: title, chess levels on «Сильный», snake levels hidden', (await txt(p, '.tgm-sheet-title')) === 'Топ — Шахматы' && await p.locator('.tgm-sheet .tgm-levels.is-4').isVisible() && (await p.locator('.tgm-sheet .tgm-levels.is-4 .tgm-lv[aria-checked="true"]').textContent()) === 'Сильный' && await count(p, '.tgm-sheet .tgm-levels:not(.is-4):not([hidden])') === 0);
  await p.locator('.tgm-sheet .tgm-levels.is-4 .tgm-lv[data-lv="c1"]').click();
  await p.waitForTimeout(400);
  check('menu sheet: «Новичок» = 10 rows + my row 14', await count(p, '.tgm-sheet .tgm-row') === 11 && (await txt(p, '.tgm-sheet .tgm-row.is-tail .tgm-n')) === '14');
  check('menu sheet: long name cut', await p.locator('.tgm-sheet .tgm-row.is-p1 .tgm-who').evaluate(n => n.scrollWidth > n.clientWidth));
  check('menu sheet: Play label', (await txt(p, '.tgm-sheet .tgm-play')) === 'Играть со Stockfish');
  await p.screenshot({ path: `${OUT}/menu-chess-sheet-390.png` });
  await p.keyboard.press('Escape');
  check('menu: card follows the sheet level', (await p.locator('.tgm-chess .tgm-lv[aria-checked="true"]').textContent()) === 'Новичок');
  await p.locator('.tgm-chess .tgm-play').click();
  await p.waitForURL(u => u.pathname === '/tg-app' && u.searchParams.get('tgWebAppStartParam') === 'chessbot', { timeout: 10000 });
  const u = new URL(p.url());
  check('menu: Play → chessbot with from=games and the hash', u.searchParams.get('from') === 'games' && u.hash === HASH && s.navs.length === 1, p.url());
  await clean(p, errs, 'menu');
  await s.ctx.close();
  {
    const r = await open({}, { q: 'games', games: { snake: { top: [], me: null, players: 0 }, snake_medium: { top: [], me: null, players: 0 }, snake_hard: { top: [], me: null, players: 0 }, blocks: { top: [], me: null, players: 0 } }, settle: 900 });
    check('menu: server without chessbot keys → empty chess top, no error', (await txt(r.p, '.tgm-chess .tgm-note')) === 'Пока никто не обыграл бота' && !(await r.p.locator('.tgm-chess .tgm-retry').isVisible()));
    await r.ctx.close();
  }
  {
    const r = await open({}, { q: 'games', noTg: true, settle: 900 });
    check('menu outside Telegram: chess note «Общий топ — в Telegram»', (await txt(r.p, '.tgm-chess .tgm-note')) === 'Общий топ — в Telegram');
    await clean(r.p, r.errs, 'menu no tg');
    await r.ctx.close();
  }
}

if (want.has('widths')) {
  for (const [w, h] of [[360, 740], [390, 844], [600, 900], [320, 640]]) {
    const s = await open({ viewport: { width: w, height: h }, isMobile: w < 600, hasTouch: w < 600 }, { fake: fakeEngine(['a7a6', 'a6a5', 'a8a7', 'a7a8', 'a8a7'], { think: 40 }) });
    const { p, errs } = s;
    let o = await noOverflow(p, '#tc');
    check(`${w}px setup: no horizontal overflow`, o.sw <= o.iw && o.bad.length === 0, o);
    const fit = await p.evaluate(() => {
      const r = document.querySelector('.tc-setup').getBoundingClientRect();
      const picks = [...document.querySelectorAll('.tc-pick-t')].every(n => n.scrollWidth <= n.clientWidth);
      return { top: r.top, bottom: r.bottom, ih: innerHeight, picks };
    });
    check(`${w}px setup: fits the screen, colour names fit`, fit.top >= 0 && fit.bottom <= fit.ih + 0.5 && fit.picks, fit);
    if (w !== 390) { await p.screenshot({ path: `${OUT}/setup-${w}.png` }); }
    await p.locator('#tc-elo').fill('3190');
    o = await noOverflow(p, '#tc');
    check(`${w}px setup at Максимум: no overflow`, o.bad.length === 0, o);
    await startGame(p, { color: 'w' });
    for (const [k, mv] of ['e2e4', 'f1c4', 'd1h5', 'd2d3', 'a2a3', 'h5f7'].entries()) {
      await until(async () => (await txt(p, '.tc-status-t')).match(/^(Ваш ход|Сделайте|Шах)/), 15000);
      await play(p, mv, w < 600 ? 'touch' : 'tap');
      await waitPlies(s, k * 2 + 1);
    }
    await p.locator('.tc-end .tc-card').waitFor({ state: 'visible' });
    await p.waitForTimeout(900);
    o = await noOverflow(p, '#tc');
    check(`${w}px game + win card: no horizontal overflow`, o.sw <= o.iw && o.bad.length === 0, o);
    const card = await p.evaluate(() => { const c = document.querySelector('.tc-card').getBoundingClientRect(); const bw = document.querySelector('.tc-bw').getBoundingClientRect(); return { ok: c.top >= bw.top - 1 && c.bottom <= bw.bottom + 1, c: [c.top, c.bottom], bw: [bw.top, bw.bottom] }; });
    check(`${w}px win card fits the board`, card.ok, card);
    if (w !== 390) { await p.screenshot({ path: `${OUT}/win-${w}.png` }); }
    await clean(p, errs, `${w}px`);
    await s.ctx.close();
    const m = await open({ viewport: { width: w, height: h }, isMobile: w < 600, hasTouch: w < 600 }, { q: 'games', settle: 900 });
    o = await noOverflow(m.p, '#tgm');
    check(`${w}px menu: no horizontal overflow`, o.sw <= o.iw && o.bad.length === 0, o);
    const lv = await m.p.evaluate(() => [...document.querySelectorAll('.tgm-chess .tgm-lv-name, .tgm-chess .tgm-play span')].every(n => n.scrollWidth <= n.clientWidth));
    check(`${w}px menu: chess level names and Play fit`, lv);
    if (w === 360 || w === 600) { await m.p.locator('.tgm-chess').screenshot({ path: `${OUT}/menu-chess-card-${w}.png` }); }
    await clean(m.p, m.errs, `${w}px menu`);
    await m.ctx.close();
  }
}

if (want.has('shots')) {
  for (const scheme of ['dark', 'light']) {
    const s = await open({ isMobile: true, hasTouch: true }, { scheme, fake: fakeEngine(['e7e5', 'b8c6', 'g8f6']) });
    await s.p.screenshot({ path: `${OUT}/setup-390-${scheme}.png` });
    if (scheme === 'light') {
      await startGame(s.p, { color: 'w' });
      await play(s.p, 'e2e4', 'touch');
      await waitPlies(s, 2);
      await play(s.p, 'g1f3', 'touch');
      await waitPlies(s, 4);
      await s.p.screenshot({ path: `${OUT}/game-390-light.png` });
    }
    await clean(s.p, s.errs, 'shots ' + scheme);
    await s.ctx.close();
  }
}

console.log(fails ? `FAILED ${fails}` : 'ALL PASSED');
await b.close();
process.exitCode = fails ? 1 : 0;
