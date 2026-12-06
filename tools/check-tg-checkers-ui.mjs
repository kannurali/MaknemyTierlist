// Browser check for the checkers board of the Mini App (/tg-app?tgWebAppStartParam=dr<id>):
// js/tg-checkers.js + css/tg-checkers.css.
//
// static   — tg-checkers.js / .css and tg-games.js / .css: no comments, no innerHTML and friends,
//            ES5 only, no inline handlers or eval, no blend modes, no NUL or raw no-break spaces.
// live     — against the stand's real /api/cm_checkers.php. dr2 (mid-game): white plays into a
//            branching capture, a tap on a piece that cannot capture lights the pieces that must,
//            first hop is provisional (marked piece, «Отменить»), cancel, then the full chain is
//            committed; black sees it replayed and answers with a touch drag (lifted piece); draw
//            offered and accepted, end card for both. dr1 (fresh): the spectator view, the first
//            move made from the keyboard, black resigns through the dialog, end cards for the
//            winner, the loser and the spectator, «Закрыть» closes the app.
//            The stand database is recreated by seed.php before each live part.
// fixtures — /api/cm_checkers.php answered by page.route: kings and crowns, flying-king landing
//            choice, promotion in the middle of a capture with a direct tap on the last square,
//            optimistic crowning, the opponent's capture replayed, every end reason for the
//            players and the spectator, 403 / 404 / 409 / 429 / network, outside Telegram,
//            320–1280 px, dark / light, reduced motion.
// Every page gets the Telegram CSP from public_html/.htaccess; telegram-web-app.js is a stub that
// records calls; a phone is 390×844 with touch (isMobile), a desktop is 1280×800 with a mouse.
//
//   node tools/check-tg-checkers-ui.mjs [--stand <dir>] [--origin http://127.0.0.1:9611]
//        [--php C:/xampp/php/php.exe] [--only static,live,fixtures,ends,errors,widths,motion] [--out <dir>]
//
// The stand is `php -S 127.0.0.1:9611 -t public_html` over this worktree with config.php pointing
// at a SQLite file and a test bot token; <dir> holds seed.php (php seed.php <worktree> recreates
// the database with games dr1 and dr2 and writes init.json: signed initData per game and user —
// 1001 white, 1002 black, 1003 spectator). Without --stand only the fixture parts run.
// Playwright comes from tools/node_modules, Chrome through channel: 'chrome'.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WT = path.resolve(HERE, '..');
const args = {};
for (let i = 2; i < process.argv.length; i += 2) { args[process.argv[i].replace(/^--/, '')] = process.argv[i + 1]; }
const ORIGIN = args.origin || 'http://127.0.0.1:9611';
const STAND = args.stand ? path.resolve(args.stand) : '';
const PHP = args.php || 'C:/xampp/php/php.exe';
const OUT = path.resolve(args.out || path.join(HERE, 'scratch_tg_checkers_shots'));
const ALL = ['static', 'live', 'fixtures', 'ends', 'errors', 'widths', 'motion'];
const want = new Set((args.only || ALL.join(',')).split(','));
fs.mkdirSync(OUT, { recursive: true });
const HTACCESS = fs.readFileSync(path.join(WT, 'public_html', '.htaccess'), 'utf8');
const CSP = HTACCESS.split('\n').filter(l => l.includes('Header always set Content-Security-Policy') && l.includes('telegram.org'))[0].match(/"(.+)"/)[1];
const FAKE_INIT = 'query_id=1&user=%7B%22id%22%3A1001%7D&hash=x';

let fails = 0;
function check(name, ok, info) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined && !ok ? '  ' + JSON.stringify(info) : ''));
  if (!ok) { fails++; }
}

if (want.has('static')) {
  const files = { 'js/tg-checkers.js': 'js', 'css/tg-checkers.css': 'css', 'js/tg-games.js': 'js', 'css/tg-games.css': 'css' };
  for (const [f, kind] of Object.entries(files)) {
    const s = fs.readFileSync(path.join(WT, 'public_html', f), 'utf8');
    if (kind === 'js') {
      check(`static ${f}: no comments`, !/^\s*\/\//m.test(s) && !s.includes('/*'));
      check(`static ${f}: no innerHTML / outerHTML / insertAdjacentHTML / document.write`, !/innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(s));
      check(`static ${f}: ES5 style`, !/\b(let|const|class)\s|=>|`/.test(s));
      check(`static ${f}: no inline handlers or eval`, !/\.setAttribute\(\s*"on|\beval\(|new Function\(/.test(s));
    } else {
      check(`static ${f}: no comments`, !s.includes('/*'));
    }
    check(`static ${f}: no blend modes`, !/blend-mode|globalCompositeOperation/.test(s));
    check(`static ${f}: no NUL bytes or raw no-break spaces`, !s.includes(String.fromCharCode(0)) && !s.includes(String.fromCharCode(160)));
  }
}

function tgStub(init, start, scheme, confirm) {
  return `(function(){window.__tg=[];function log(n){return function(){window.__tg.push(n);};}
window.Telegram={WebApp:{initData:${JSON.stringify(init)},initDataUnsafe:{start_param:${JSON.stringify(start)}},version:'8.0',platform:'android',colorScheme:${JSON.stringify(scheme || 'dark')},themeParams:{},
ready:log('ready'),expand:log('expand'),close:log('close'),isVersionAtLeast:function(){return true;},disableVerticalSwipes:log('disableVerticalSwipes'),
onEvent:function(n){window.__tg.push('onEvent:'+n);},offEvent:log('offEvent'),setHeaderColor:function(c){window.__tg.push('setHeaderColor:'+c);},setBackgroundColor:function(c){window.__tg.push('setBackgroundColor:'+c);},setBottomBarColor:log('setBottomBarColor'),
${confirm ? `showConfirm:function(t,cb){window.__tg.push('showConfirm');cb(${confirm === 'yes'});},` : ''}
BackButton:{show:log('back.show'),hide:log('back.hide'),onClick:log('back.onClick'),offClick:log('back.offClick')},
HapticFeedback:{impactOccurred:log('haptic.impact'),notificationOccurred:function(s){window.__tg.push('haptic.notify:'+s);},selectionChanged:log('haptic.select')}}};})();`;
}

const START = 'w.w.w.w..w.w.w.ww.w.w.w..................b.b.b.bb.b.b.b..b.b.b.b';
const FX = {
  kings: { board: '..W...w.........w...b....................b......b..........b...B', legal: ['c1:f4', 'c1:g5', 'c1:h6'], after: { 'c1:h6': '......w.........w........................b.....Wb..........b...B' } },
  quiet: { board: '..W...w.........w........................b......b..........b...B', legal: ['c1-d2', 'c1-e3', 'c1-f4', 'c1-g5', 'c1-h6', 'c1-b2', 'g1-h2', 'g1-f2', 'a3-b4'], after: {} },
  crown: { board: '................w..............................b..w..........b..', legal: ['a3-b4', 'c7-d8', 'c7-b8'], after: { 'c7-d8': '................w..............................b...........W.b..' } },
  midcrown: { board: '................w........................w...b..b.b............b', legal: ['b6:d8:g5', 'b6:d8:h4'], after: { 'b6:d8:h4': '................w..............W................b..............b', 'b6:d8:g5': '................w.....................W.........b..............b' } }
};
function counts(board) {
  return { w: [...board].filter(c => c === 'w' || c === 'W').length, b: [...board].filter(c => c === 'b' || c === 'B').length };
}
function fx(o = {}) {
  const board = o.board || START;
  return {
    ok: true, id: 7, rev: 1, now: Date.now(), board, turn: 'w', moves: [], last: null, taken: [], legal: [], count: counts(board), me: 'w',
    white: { name: 'Алиса', username: 'alice' }, black: { name: 'Борис', username: null },
    clock: { base: 300000, w: 300000, b: 300000, run: null }, first: null, draw: null, status: 'on', result: null, reason: null, winner: null, ...o
  };
}

const b = await chromium.launch({ channel: 'chrome' });
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const DESK = { viewport: { width: 1280, height: 800 } };

async function open(cfg) {
  const ctx = await b.newContext({ deviceScaleFactor: 2, reducedMotion: cfg.calm ? 'reduce' : 'no-preference', ...(cfg.ctx || PHONE) });
  const p = await ctx.newPage();
  p.setDefaultNavigationTimeout(45000);
  p.setDefaultTimeout(15000);
  const errs = [];
  const log = [];
  const srv = cfg.srv || null;
  p.on('console', m => {
    if (m.type() !== 'error' && m.type() !== 'warning') { return; }
    if (m.text().includes('Failed to load resource') && cfg.quietNet) { return; }
    errs.push(m.type() + ': ' + m.text());
  });
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));
  });
  if (cfg.local) { await p.addInitScript(l => { for (const k in l) { localStorage.setItem(k, l[k]); } }, cfg.local); }
  const start = cfg.start || 'dr7';
  await p.route('https://telegram.org/**', r => r.fulfill({ body: cfg.noTg ? '' : tgStub(cfg.init === undefined ? FAKE_INIT : cfg.init, start, cfg.scheme, cfg.confirm), contentType: 'text/javascript' }));
  await p.route(u => u.pathname === '/tg-app.php', async r => {
    const res = await r.fetch();
    await r.fulfill({ response: res, headers: { ...res.headers(), 'content-security-policy': CSP } });
  });
  await p.route(u => u.pathname === '/api/cm_checkers.php', async r => {
    let body = {};
    try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) { body = {}; }
    log.push(body);
    if (body.photos === true) { await r.fulfill({ json: srv && srv.photos ? srv.photos : { w: null, b: null } }); return; }
    if (!srv) { await r.continue(); return; }
    if (srv.abort) { await r.abort('failed'); return; }
    if (srv.status) { await r.fulfill({ status: srv.status, contentType: 'application/json', body: JSON.stringify({ ok: false, error: { 403: 'auth', 404: 'none', 429: 'rate' }[srv.status] || 'x' }) }); return; }
    if (typeof body.move === 'string' || typeof body.act === 'string') {
      const res = srv.onPost ? srv.onPost(body, srv) : null;
      if (res) { await r.fulfill({ status: res.status || 200, contentType: 'application/json', body: JSON.stringify(res.body) }); return; }
    }
    srv.state.now = Date.now();
    await r.fulfill({ json: srv.state });
  });
  await p.goto(`${ORIGIN}/tg-app.php?tgWebAppStartParam=${start}`, { waitUntil: 'load' });
  if (!cfg.noWait) {
    await p.waitForFunction(() => document.getElementById('td').getAttribute('aria-busy') === 'false', null, { timeout: 15000 }).catch(() => {});
  }
  await p.waitForTimeout(cfg.settle || 400);
  return { ctx, p, errs, log, srv, touch: (cfg.ctx || PHONE).hasTouch };
}

const txt = async (p, sel) => ((await p.locator(sel).first().textContent().catch(() => '')) || '').replace(/\u00a0/g, ' ').trim();
const count = (p, sel) => p.locator(sel).count();
const vis = (p, sel) => p.locator(sel).first().isVisible().catch(() => false);
const tgCalls = p => p.evaluate(() => window.__tg || []);
async function clean(pg, tag) {
  check(`no console errors (${tag})`, pg.errs.length === 0, pg.errs);
  const v = await pg.p.evaluate(() => window.__csp || []);
  check(`no CSP violations (${tag})`, v.length === 0, v);
}
async function shot(p, name) {
  await p.waitForTimeout(250);
  await p.screenshot({ path: path.join(OUT, name + '.png') });
}
function sqBox(p, name) {
  return p.evaluate(n => {
    const el = [...document.querySelectorAll('.td-sq')].find(e => (e.getAttribute('aria-label') || '').split(',')[0] === n);
    if (!el) { return null; }
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width };
  }, name);
}
async function tap(pg, name) {
  const box = await sqBox(pg.p, name);
  if (pg.touch) { await pg.p.touchscreen.tap(box.x, box.y); } else { await pg.p.mouse.click(box.x, box.y); }
}
const sqCls = (p, name) => p.evaluate(n => {
  const el = [...document.querySelectorAll('.td-sq')].find(e => (e.getAttribute('aria-label') || '').split(',')[0] === n);
  return el ? el.className : '';
}, name);
const sqWith = (p, cls) => p.evaluate(c => [...document.querySelectorAll('.td-sq.' + c)].map(e => e.getAttribute('aria-label').split(',')[0]).sort(), cls);
const pieceAt = (p, name) => p.evaluate(n => {
  const sq = [...document.querySelectorAll('.td-sq')].find(e => (e.getAttribute('aria-label') || '').split(',')[0] === n);
  const r = sq.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const hit = [...document.querySelectorAll('.td-pc:not(.is-gone)')].find(pc => {
    const q = pc.getBoundingClientRect();
    return Math.abs(q.left + q.width / 2 - cx) < r.width / 4 && Math.abs(q.top + q.height / 2 - cy) < r.height / 4;
  });
  if (!hit) { return ''; }
  return (hit.querySelector('.td-crown') ? 'K' : 'M') + (hit.querySelector('circle[fill="#fbf8f0"]') ? 'w' : 'b') + (hit.classList.contains('is-marked') ? '!' : '');
}, name);
async function noOverflow(p) {
  return p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
}

async function api(init, game, extra = {}) {
  const r = await fetch(`${ORIGIN}/api/cm_checkers.php`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ init, game, ...extra }) });
  return r.json();
}
async function waitFor(p, fn, arg, ms = 9000) {
  return p.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
}
const myTurn = p => waitFor(p, () => { const i = document.querySelector('.td-info'); return !!i && i.classList.contains('is-mine') && !document.querySelector('.td-pc.is-lift'); }, null, 10000);

async function touchDrag(pg, from, to) {
  const a = await sqBox(pg.p, from);
  const z = await sqBox(pg.p, to);
  const lift = a.w * 0.4;
  const cdp = await pg.ctx.newCDPSession(pg.p);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a.x, y: a.y }] });
  const steps = 8;
  for (let k = 1; k <= steps; k++) {
    const x = a.x + (z.x - a.x) * k / steps;
    const y = a.y + (z.y + lift - a.y) * k / steps;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
    await pg.p.waitForTimeout(16);
  }
  const lifted = await pg.p.evaluate(() => !!document.querySelector('.td-pc.is-drag'));
  const over = await sqWith(pg.p, 'is-over');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
  return { lifted, over };
}

function seed() {
  execFileSync(PHP, [path.join(STAND, 'seed.php'), WT], { stdio: 'pipe' });
  return JSON.parse(fs.readFileSync(path.join(STAND, 'init.json'), 'utf8'));
}

if (want.has('live') && STAND) {
  let init = seed();
  const W = await open({ start: 'dr2', init: init.dr2['1001'] });
  const B = await open({ start: 'dr2', init: init.dr2['1002'] });
  check('live: white sees its own board, white at the bottom', (await txt(W.p, '.td-bar.is-bottom .td-name')) === 'Алиса' && !(await W.p.locator('.td-bar.is-bottom .td-you').isHidden()), await txt(W.p, '.td-bar.is-bottom .td-name'));
  check('live: black board is flipped (h1 top-left)', (await B.p.evaluate(() => document.querySelector('.td-sq').getAttribute('aria-label').split(',')[0])) === 'h1');
  check('live: counters 10 / 10', (await txt(W.p, '.td-bar.is-top .td-cnt-n')) === '10' && (await txt(W.p, '.td-bar.is-bottom .td-cnt-n')) === '10');
  check('live: move list numbered by full moves', (await txt(W.p, '.td-mvrow:first-child')).replace(/белые: |чёрные: /g, '') === '1.c3-d4f6-g5', await txt(W.p, '.td-mvrow:first-child'));
  const line = [[W, 'a1', 'b2'], [B, 'e7', 'f6'], [W, 'f2', 'g3'], [B, 'c7', 'd6']];
  let ok = true;
  for (const [pg, f, t] of line) {
    if (!(await myTurn(pg.p))) { ok = false; break; }
    await tap(pg, f);
    await pg.p.waitForTimeout(120);
    await tap(pg, t);
    await pg.p.waitForTimeout(700);
    const s = await api(pg === W ? init.dr2['1001'] : init.dr2['1002'], 2);
    if (s.last !== f + '-' + t) { ok = false; console.log('  last', s.last); break; }
  }
  check('live: four quiet moves by tap reach the server', ok);
  await myTurn(W.p);
  check('live: «Бить обязательно» under the status', (await txt(W.p, '.td-note')) === 'Бить обязательно' && await vis(W.p, '.td-note.is-must'));
  await shot(W.p, 'live-must');
  await tap(W, 'd2');
  await W.p.waitForTimeout(250);
  check('live: tap on a piece that cannot capture lights the capturing pieces', JSON.stringify(await sqWith(W.p, 'is-must')) === '["c5","g3"]', await sqWith(W.p, 'is-must'));
  check('live: …and says so in a toast', (await txt(W.p, '.td-toast.is-on')) === 'Бить обязательно');
  check('live: …with a warning haptic', (await tgCalls(W.p)).includes('haptic.notify:warning'));
  await W.p.waitForTimeout(2100);
  await tap(W, 'g3');
  await W.p.waitForTimeout(200);
  check('live: selected g3 offers only the first landing e5', (await sqCls(W.p, 'g3')).includes('is-sel') && JSON.stringify(await sqWith(W.p, 'is-jump')) === '["e5"]', await sqWith(W.p, 'is-jump'));
  check('live: capture landing labelled for screen readers', (await W.p.locator('.td-sq.is-jump').first().getAttribute('aria-label')) === 'e5, бить сюда');
  await tap(W, 'e5');
  await W.p.waitForTimeout(400);
  check('live: provisional hop — piece stands on e5', (await pieceAt(W.p, 'e5')) === 'Mw' && (await pieceAt(W.p, 'g3')) === '', [await pieceAt(W.p, 'e5'), await pieceAt(W.p, 'g3')]);
  check('live: the jumped piece on f4 is marked', (await pieceAt(W.p, 'f4')) === 'Mb!' && (await sqCls(W.p, 'f4')).includes('is-marked'));
  check('live: next landings c7 and g7', JSON.stringify(await sqWith(W.p, 'is-jump')) === '["c7","g7"]', await sqWith(W.p, 'is-jump'));
  check('live: «Отменить» shown and the note says «Бейте дальше»', await vis(W.p, '.td-undo') && (await txt(W.p, '.td-note')) === 'Бейте дальше');
  check('live: the hop trail is drawn', await W.p.evaluate(() => document.querySelector('.td-trail').classList.contains('is-chain') && document.querySelector('.td-trail-line').getAttribute('d').includes('Q')));
  check('live: nothing sent yet', !W.log.some(x => x.move && x.move.startsWith('g3')));
  await shot(W.p, 'live-midcapture');
  await W.p.locator('.td-undo').click();
  await W.p.waitForTimeout(350);
  check('live: «Отменить» brings the piece back and clears marks', (await pieceAt(W.p, 'g3')) === 'Mw' && (await pieceAt(W.p, 'f4')) === 'Mb' && (await sqWith(W.p, 'is-jump')).length === 0 && !(await vis(W.p, '.td-undo')));
  await tap(W, 'g3');
  await W.p.waitForTimeout(150);
  await tap(W, 'e5');
  await W.p.waitForTimeout(300);
  await W.p.evaluate(() => {
    window.__pend = false;
    window.__pendMo = new MutationObserver(() => {
      if ([...document.querySelectorAll('.td-mv.is-pending')].some(e => e.textContent.endsWith('g3:e5:c7'))) { window.__pend = true; }
    });
    window.__pendMo.observe(document.getElementById('td'), { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  });
  await tap(W, 'c7');
  await W.p.waitForTimeout(80);
  check('live: committed move is shown at once as pending', await W.p.evaluate(() => { window.__pendMo.disconnect(); return window.__pend; }));
  await W.p.waitForTimeout(1200);
  const s1 = await api(init.dr2['1001'], 2);
  check('live: server got g3:e5:c7', s1.last === 'g3:e5:c7' && s1.count.b === 8, s1.last);
  check('live: both jumped pieces removed, white on c7', (await pieceAt(W.p, 'f4')) === '' && (await pieceAt(W.p, 'd6')) === '' && (await pieceAt(W.p, 'c7')) === 'Mw');
  check('live: white counter shows +2', (await txt(W.p, '.td-bar.is-bottom .td-plus')) === '+2');
  await shot(W.p, 'live-after-capture');
  const seen = await waitFor(B.p, () => [...document.querySelectorAll('.td-mv.is-last')].some(e => e.textContent.endsWith('g3:e5:c7')), null, 8000);
  await B.p.waitForTimeout(900);
  check('live: black sees the capture replayed', seen && (await pieceAt(B.p, 'c7')) === 'Mw' && (await pieceAt(B.p, 'f4')) === '' && (await pieceAt(B.p, 'd6')) === '');
  check('live: black sees the trail of the last capture', await B.p.evaluate(() => document.querySelector('.td-trail').classList.contains('is-last')));
  check('live: e5 marked as a stop of the last move', (await sqCls(B.p, 'e5')).includes('is-via') && (await sqCls(B.p, 'g3')).includes('is-last') && (await sqCls(B.p, 'c7')).includes('is-last'));
  const sb = await api(init.dr2['1002'], 2);
  const cap = (sb.legal || []).find(m => m.includes(':')) || '';
  check('live: black has a capture to drag', cap !== '', sb.legal);
  const stops = cap.split(':');
  const cf = stops[0];
  const ct = stops[stops.length - 1];
  await myTurn(B.p);
  const dr = await touchDrag(B, cf, ct);
  check('live: touch drag lifts the piece above the finger and lights the last square of the chain', dr.lifted && JSON.stringify(dr.over) === JSON.stringify([ct]), dr);
  await B.p.waitForTimeout(1200 + 250 * stops.length);
  const s2 = await api(init.dr2['1002'], 2);
  check(`live: dropping straight on ${ct} sent the whole capture ${cap}`, s2.last === cap, s2.last);
  await shot(B.p, 'live-black-after-drag');
  await myTurn(W.p);
  await W.p.locator('.td-draw').click();
  await W.p.waitForTimeout(800);
  check('live: draw offered — button turns into «Вы предложили ничью»', (await txt(W.p, '.td-draw')).includes('Вы предложили ничью') && await W.p.locator('.td-draw').isDisabled());
  const offer = await waitFor(B.p, () => !!document.querySelector('.td-offer'), null, 8000);
  check('live: black gets the draw offer card', offer && (await txt(B.p, '.td-offer-t')) === 'Соперник предлагает ничью');
  await shot(B.p, 'live-offer');
  await B.p.locator('.td-offer .td-btn.is-main').click();
  const endB = await waitFor(B.p, () => !!document.querySelector('.td-end'), null, 8000);
  check('live: black accepted — end card «Ничья / Ничья по согласию»', endB && (await txt(B.p, '.td-card-t')) === 'Ничья' && (await txt(B.p, '.td-card-sub')) === 'Ничья по согласию');
  const endW = await waitFor(W.p, () => !!document.querySelector('.td-end'), null, 8000);
  check('live: white sees the same end card by polling', endW && (await txt(W.p, '.td-card-t')) === 'Ничья');
  await shot(W.p, 'live-end-draw');
  await W.p.locator('.td-card .td-btn.is-ghost').click();
  check('live: «Посмотреть доску» hides the card', (await count(W.p, '.td-end')) === 0 && (await txt(W.p, '.td-actions .td-btn')) === 'Итог партии');
  await W.p.locator('.td-actions .td-btn').first().click();
  check('live: «Итог партии» brings it back', (await count(W.p, '.td-end')) === 1);
  await clean(W, 'live white');
  await clean(B, 'live black');
  await W.ctx.close();
  await B.ctx.close();

  init = seed();
  const V = await open({ start: 'dr1', init: init.dr1['1003'] });
  const W1 = await open({ start: 'dr1', init: init.dr1['1001'], ctx: DESK });
  const B1 = await open({ start: 'dr1', init: init.dr1['1002'] });
  check('live: spectator sees «Вы смотрите партию» and no buttons', (await txt(V.p, '.td-note')) === 'Вы смотрите партию' && (await count(V.p, '.td-actions .td-btn')) === 0);
  check('live: spectator status waits for white', (await txt(V.p, '.td-status-t')) === 'Ждём первый ход белых' && await vis(V.p, '.td-fuse.is-on'));
  check('live: spectator sees white at the bottom', (await txt(V.p, '.td-bar.is-bottom .td-name')) === 'Алиса');
  await tap(V, 'c3');
  await V.p.waitForTimeout(200);
  check('live: spectator cannot select', (await sqWith(V.p, 'is-sel')).length === 0);
  await shot(V.p, 'live-spectator');
  check('live: first move fuse for white', (await txt(W1.p, '.td-status-t')) === 'Сделайте первый ход' && /осталось \d:\d\d/.test(await txt(W1.p, '.td-count')));
  await W1.p.evaluate(() => [...document.querySelectorAll('.td-sq')].find(e => e.getAttribute('aria-label').startsWith('c3')).focus());
  await W1.p.keyboard.press('Enter');
  await W1.p.waitForTimeout(100);
  await W1.p.keyboard.press('Escape');
  check('live: Escape drops the selection', (await sqWith(W1.p, 'is-sel')).length === 0);
  await W1.p.keyboard.press('Enter');
  await W1.p.waitForTimeout(150);
  check('live: keyboard Enter selects c3', (await sqCls(W1.p, 'c3')).includes('is-sel') && JSON.stringify(await sqWith(W1.p, 'is-to')) === '["b4","d4"]', await sqWith(W1.p, 'is-to'));
  await W1.p.keyboard.press('ArrowUp');
  await W1.p.keyboard.press('ArrowRight');
  const focused = await W1.p.evaluate(() => document.activeElement.getAttribute('aria-label'));
  check('live: arrows move focus to d4 with a hint in the label', focused === 'd4, сюда можно пойти', focused);
  await W1.p.keyboard.press('Enter');
  await W1.p.waitForTimeout(900);
  const s3 = await api(init.dr1['1001'], 1);
  check('live: keyboard move c3-d4 reached the server', s3.last === 'c3-d4', s3.last);
  await shot(W1.p, 'live-desktop');
  await myTurn(B1.p);
  await tap(B1, 'f6');
  await B1.p.waitForTimeout(120);
  await tap(B1, 'g5');
  await B1.p.waitForTimeout(900);
  check('live: black first move f6-g5', (await api(init.dr1['1002'], 1)).last === 'f6-g5');
  await B1.p.locator('.td-resign').click();
  check('live: resign asks first (dialog without showConfirm)', await vis(B1.p, '.td-dlg') && (await txt(B1.p, '.td-dlg-t')).startsWith('Сдаться?'));
  await B1.p.locator('.td-dlg .td-btn').first().click();
  check('live: «Отмена» keeps the game', (await count(B1.p, '.td-dlg')) === 0 && (await count(B1.p, '.td-end')) === 0);
  await B1.p.locator('.td-resign').click();
  await B1.p.locator('.td-dlg .is-danger-main').click();
  const lost = await waitFor(B1.p, () => !!document.querySelector('.td-end'), null, 8000);
  check('live: black end card «Вы проиграли / Вы сдались»', lost && (await txt(B1.p, '.td-card-t')) === 'Вы проиграли' && (await txt(B1.p, '.td-card-sub')) === 'Вы сдались');
  const won = await waitFor(W1.p, () => !!document.querySelector('.td-end.is-win'), null, 8000);
  check('live: white end card «Вы победили! / Соперник сдался»', won && (await txt(W1.p, '.td-card-sub')) === 'Соперник сдался');
  check('live: winner gets a crowned piece of its colour', await W1.p.evaluate(() => !!document.querySelector('.td-card-k .td-crown') && !!document.querySelector('.td-card-k circle[fill="#fbf8f0"]')));
  await shot(W1.p, 'live-desktop-win');
  const seenV = await waitFor(V.p, () => !!document.querySelector('.td-end.is-side'), null, 8000);
  check('live: spectator end card «Победили белые», name, reason', seenV && (await txt(V.p, '.td-card-t')) === 'Победили белые' && (await txt(V.p, '.td-card-name')) === 'Алиса' && (await txt(V.p, '.td-card-sub')) === 'Чёрные сдались');
  await W1.p.locator('.td-card .td-btn.is-main').click();
  check('live: «Закрыть» closes the Mini App', (await tgCalls(W1.p)).includes('close'));
  const calls = await tgCalls(W1.p);
  check('live: Telegram setup calls', ['ready', 'expand', 'disableVerticalSwipes', 'setHeaderColor:#302e2b', 'setBackgroundColor:#302e2b', 'onEvent:themeChanged'].every(c => calls.includes(c)), calls);
  await clean(V, 'live spectator');
  await clean(W1, 'live white desktop');
  await clean(B1, 'live black resign');
  await V.ctx.close();
  await W1.ctx.close();
  await B1.ctx.close();
} else if (want.has('live')) {
  console.log('SKIP live (no --stand)');
}

if (want.has('fixtures')) {
  const k = await open({ srv: { state: fx({ board: FX.kings.board, legal: FX.kings.legal, moves: ['c3-d4', 'f6-g5'], last: 'f6-g5', clock: { base: 300000, w: 250000, b: 240000, run: 'w' } }), onPost: (body, s) => {
    const after = FX.kings.after[body.move];
    if (!after) { return { status: 409, body: { ok: false, error: 'illegal', state: s.state } }; }
    s.state = fx({ board: after, turn: 'b', moves: [...s.state.moves, body.move], last: body.move, taken: ['e3'], rev: 2, clock: { base: 300000, w: 249000, b: 240000, run: 'b' } });
    return { body: s.state };
  } } });
  check('fixtures: kings carry a crown (white and black)', (await pieceAt(k.p, 'c1')) === 'Kw' && (await pieceAt(k.p, 'h8')) === 'Kb');
  check('fixtures: bar shows the king count', (await txt(k.p, '.td-bar.is-bottom .td-cnt-i.is-k')) === '1' && (await k.p.locator('.td-bar.is-bottom .td-cnt').getAttribute('aria-label')) === 'На доске 3 шашки, из них 1 дамка');
  await tap(k, 'c1');
  await k.p.waitForTimeout(200);
  check('fixtures: flying king — three landings behind e3', JSON.stringify(await sqWith(k.p, 'is-jump')) === '["f4","g5","h6"]', await sqWith(k.p, 'is-jump'));
  await shot(k.p, 'fx-king-select');
  await tap(k, 'h6');
  await k.p.waitForTimeout(900);
  check('fixtures: king capture c1:h6 sent', k.log.some(x => x.move === 'c1:h6'));
  check('fixtures: king on h6, e3 gone', (await pieceAt(k.p, 'h6')) === 'Kw' && (await pieceAt(k.p, 'e3')) === '');
  await clean(k, 'fixtures kings');
  await k.ctx.close();

  const q = await open({ srv: { state: fx({ board: FX.quiet.board, legal: FX.quiet.legal }) } });
  await tap(q, 'c1');
  await q.p.waitForTimeout(200);
  check('fixtures: flying king quiet moves are dots', JSON.stringify(await sqWith(q.p, 'is-to')) === '["b2","d2","e3","f4","g5","h6"]' && (await sqWith(q.p, 'is-jump')).length === 0, await sqWith(q.p, 'is-to'));
  check('fixtures: no «Бить обязательно» without captures', !(await vis(q.p, '.td-note')));
  await tap(q, 'a7');
  await q.p.waitForTimeout(150);
  check('fixtures: tap on an opponent piece deselects', (await sqWith(q.p, 'is-sel')).length === 0);
  await tap(q, 'g1');
  await q.p.waitForTimeout(100);
  await tap(q, 'g1');
  await q.p.waitForTimeout(100);
  check('fixtures: second tap on the selected piece deselects', (await sqWith(q.p, 'is-sel')).length === 0);
  await clean(q, 'fixtures quiet');
  await q.ctx.close();

  const m = await open({ srv: { state: fx({ board: FX.midcrown.board, legal: FX.midcrown.legal }), onPost: (body, s) => {
    const after = FX.midcrown.after[body.move];
    s.state = fx({ board: after, turn: 'b', moves: [body.move], last: body.move, taken: ['c7', 'f6'], rev: 2 });
    return { body: s.state };
  } } });
  await tap(m, 'b6');
  await m.p.waitForTimeout(150);
  await tap(m, 'd8');
  await m.p.waitForTimeout(350);
  check('fixtures: promotion square d8 is a provisional stop with two ways on', JSON.stringify(await sqWith(m.p, 'is-jump')) === '["g5","h4"]' && (await pieceAt(m.p, 'c7')) === 'Mb!');
  check('fixtures: the man is crowned the moment it reaches d8', (await pieceAt(m.p, 'd8')) === 'Kw');
  await shot(m.p, 'fx-midcrown-provisional');
  await m.p.locator('.td-undo').click();
  await m.p.waitForTimeout(350);
  check('fixtures: «Отменить» turns the king back into a man on b6', (await pieceAt(m.p, 'b6')) === 'Mw' && (await pieceAt(m.p, 'd8')) === '' && (await pieceAt(m.p, 'c7')) === 'Mb');
  await tap(m, 'b6');
  await m.p.waitForTimeout(150);
  await tap(m, 'd8');
  await m.p.waitForTimeout(350);
  await tap(m, 'h4');
  await m.p.waitForTimeout(1100);
  check('fixtures: chain committed as b6:d8:h4', m.log.some(x => x.move === 'b6:d8:h4'));
  check('fixtures: man crowned mid-capture ends as a king on h4', (await pieceAt(m.p, 'h4')) === 'Kw' && (await pieceAt(m.p, 'c7')) === '' && (await pieceAt(m.p, 'f6')) === '');
  await clean(m, 'fixtures midcrown');
  await m.ctx.close();

  const m2 = await open({ srv: { state: fx({ board: FX.midcrown.board, legal: FX.midcrown.legal }), onPost: (body, s) => {
    s.state = fx({ board: FX.midcrown.after[body.move], turn: 'b', moves: [body.move], last: body.move, rev: 2 });
    return { body: s.state };
  } } });
  await tap(m2, 'b6');
  await m2.p.waitForTimeout(150);
  await tap(m2, 'g5');
  await m2.p.waitForTimeout(1000);
  check('fixtures: tapping the last square of a unique chain commits it', m2.log.some(x => x.move === 'b6:d8:g5') && (await pieceAt(m2.p, 'g5')) === 'Kw');
  await clean(m2, 'fixtures direct');
  await m2.ctx.close();

  const c = await open({ scheme: 'light', quietNet: true, srv: { state: fx({ board: FX.crown.board, legal: FX.crown.legal }), onPost: (body, s) => ({ status: 409, body: { ok: false, error: 'illegal', state: s.state } }) } });
  check('fixtures: light scheme', (await c.p.evaluate(() => document.documentElement.getAttribute('data-scheme'))) === 'light' && (await tgCalls(c.p)).includes('setHeaderColor:#f1f1ef'));
  await c.p.route(u => u.pathname === '/api/cm_checkers.php', async r => {
    const body = JSON.parse(r.request().postData() || '{}');
    if (body.move) { await new Promise(res => setTimeout(res, 700)); }
    await r.fallback();
  });
  await tap(c, 'c7');
  await c.p.waitForTimeout(100);
  await tap(c, 'd8');
  await c.p.waitForTimeout(450);
  check('fixtures: optimistic crowning on d8', (await pieceAt(c.p, 'd8')) === 'Kw');
  await shot(c.p, 'fx-crown-light');
  await c.p.waitForTimeout(900);
  check('fixtures: 409 illegal reverts the man to c7', (await pieceAt(c.p, 'c7')) === 'Mw' && (await pieceAt(c.p, 'd8')) === '');
  check('fixtures: …with «Так ходить нельзя»', (await txt(c.p, '.td-toast.is-on')) === 'Так ходить нельзя');
  await clean(c, 'fixtures crown');
  await c.ctx.close();

  const o = await open({ srv: { state: fx({ board: FX.kings.board, me: 'b', turn: 'w', moves: ['c3-d4', 'f6-g5'], last: 'f6-g5', clock: { base: 300000, w: 250000, b: 240000, run: 'w' } }) } });
  await o.p.evaluate(() => {
    window.__fx = [];
    new MutationObserver(ms => { for (const m of ms) { if (m.target.classList && m.target.classList.contains('td-pc')) { window.__fx.push(m.target.className); } } }).observe(document.querySelector('.td-pieces'), { subtree: true, attributes: true, attributeFilter: ['class'] });
  });
  check('fixtures: black player sees the board flipped, white king on c1', (await pieceAt(o.p, 'c1')) === 'Kw' && (await txt(o.p, '.td-status-t')) === 'Ход соперника');
  o.srv.state = fx({ board: FX.kings.after['c1:h6'], me: 'b', turn: 'b', moves: ['c3-d4', 'f6-g5', 'c1:h6'], last: 'c1:h6', taken: ['e3'], rev: 2, legal: ['b6-a5', 'b6-c5'], clock: { base: 300000, w: 248000, b: 240000, run: 'b' } });
  const moved = await waitFor(o.p, () => [...document.querySelectorAll('.td-mv.is-last')].some(e => e.textContent.endsWith('c1:h6')), null, 6000);
  await o.p.waitForTimeout(700);
  const fxs = await o.p.evaluate(() => window.__fx);
  check('fixtures: opponent capture replayed — hop, jumped piece marked then faded', moved && fxs.some(c => c.includes('is-hop')) && fxs.some(c => c.includes('is-marked')) && fxs.some(c => c.includes('is-gone')), fxs.slice(0, 8));
  check('fixtures: after the replay king on h6, e3 empty, turn is mine', (await pieceAt(o.p, 'h6')) === 'Kw' && (await pieceAt(o.p, 'e3')) === '' && (await txt(o.p, '.td-status-t')) === 'Ваш ход');
  check('fixtures: opponent move buzzes', (await tgCalls(o.p)).includes('haptic.impact'));
  await clean(o, 'fixtures opponent');
  await o.ctx.close();
}

if (want.has('ends')) {
  const cases = [
    ['wipe', '1-0', 'w', 'Вы победили!', 'У соперника не осталось шашек'],
    ['wipe', '0-1', 'w', 'Вы проиграли', 'У вас не осталось шашек'],
    ['wipe', '1-0', null, 'Победили белые', 'Алиса — у чёрных не осталось шашек'],
    ['blocked', '0-1', 'b', 'Вы победили!', 'Шашки соперника заперты — ходить некуда'],
    ['blocked', '0-1', 'w', 'Вы проиграли', 'Ваши шашки заперты — ходить некуда'],
    ['blocked', '0-1', null, 'Победили чёрные', 'Борис — шашки белых заперты — ходить некуда'],
    ['time', '1-0', 'w', 'Вы победили!', 'У соперника вышло время'],
    ['time', '1-0', 'b', 'Вы проиграли', 'Ваше время вышло'],
    ['resign', '0-1', null, 'Победили чёрные', 'Борис — белые сдались'],
    ['repeat', '1/2', 'w', 'Ничья', 'Позиция повторилась трижды'],
    ['kings', '1/2', 'b', 'Ничья', '15 ходов только дамками'],
    ['agreed', '1/2', null, 'Ничья', 'Ничья по согласию'],
    ['abort', 'abort', 'w', 'Партия отменена', 'Первые ходы не сделаны']
  ];
  for (const [reason, result, me, title, sub] of cases) {
    const winner = result === '1-0' ? 'w' : result === '0-1' ? 'b' : null;
    const e = await open({ srv: { state: fx({ status: 'done', result, reason, winner, me, moves: reason === 'abort' ? [] : ['c3-d4', 'f6-g5'], last: reason === 'abort' ? null : 'f6-g5' }) }, settle: 600 });
    const t = await txt(e.p, '.td-card-t');
    const nm = await txt(e.p, '.td-card-name');
    const s = nm ? nm + ' — ' + (await txt(e.p, '.td-card-sub')).replace(/^./, ch => ch.toLowerCase()) : await txt(e.p, '.td-card-sub');
    const st = await txt(e.p, '.td-note');
    check(`ends: ${reason} ${result} as ${me || 'spectator'}`, t === title && s === sub && st === sub, [t, s, st]);
    if (reason === 'wipe' && me === 'w' && result === '1-0') { await shot(e.p, 'end-win'); }
    if (reason === 'blocked' && me === 'w') { await shot(e.p, 'end-loss'); }
    if (reason === 'abort') { await shot(e.p, 'end-abort'); check('ends: abort has no move list', (await txt(e.p, '.td-moves-empty')) === 'Ходов не было'); }
    await clean(e, 'ends ' + reason);
    await e.ctx.close();
  }
}

if (want.has('errors')) {
  for (const [status, title] of [[403, 'Откройте партию заново из Telegram'], [404, 'Партия не найдена']]) {
    const e = await open({ srv: { state: fx(), status }, noWait: true, settle: 900, quietNet: true });
    check(`errors: ${status} screen`, (await txt(e.p, '.td-screen-title')) === title && await vis(e.p, '.td-screen .td-btn'));
    if (status === 403) { await shot(e.p, 'err-403'); }
    await e.ctx.close();
  }
  const n = await open({ init: '', noWait: true, settle: 600 });
  check('errors: outside Telegram screen without a close button', (await txt(n.p, '.td-screen-title')) === 'Откройте партию из Telegram' && (await count(n.p, '.td-screen .td-btn')) === 0);
  await clean(n, 'errors outside');
  await n.ctx.close();
  const r = await open({ srv: { state: fx({ legal: ['c3-d4', 'c3-b4'] }), onPost: () => ({ status: 429, body: { ok: false, error: 'rate' } }) } });
  await tap(r, 'c3');
  await r.p.waitForTimeout(100);
  await tap(r, 'd4');
  await r.p.waitForTimeout(700);
  check('errors: 429 on a move → toast and the piece back', (await txt(r.p, '.td-toast.is-on')) === 'Слишком часто — подождите пару секунд' && (await pieceAt(r.p, 'c3')) === 'Mw' && (await pieceAt(r.p, 'd4')) === '');
  await r.ctx.close();
  const a = await open({ srv: { state: fx({ legal: ['c3-d4', 'c3-b4'] }) }, quietNet: true });
  a.srv.abort = true;
  await tap(a, 'c3');
  await a.p.waitForTimeout(100);
  await tap(a, 'd4');
  await a.p.waitForTimeout(700);
  check('errors: network down on a move → «Нет связи — ход не отправлен», revert', (await txt(a.p, '.td-toast.is-on')) === 'Нет связи — ход не отправлен' && (await pieceAt(a.p, 'c3')) === 'Mw');
  const banner = await waitFor(a.p, () => !!document.querySelector('.td-net.is-on'), null, 9000);
  check('errors: polling failures show the network banner', banner);
  a.srv.abort = false;
  const gone = await waitFor(a.p, () => !document.querySelector('.td-net.is-on'), null, 20000);
  check('errors: banner goes away when the network is back', gone);
  await a.ctx.close();
}

if (want.has('widths')) {
  const mid = fx({ board: FX.kings.board, legal: FX.kings.legal, moves: ['c3-d4', 'f6-g5', 'g3-h4', 'g5-f4', 'e3:g5', 'h6:f4', 'b2-c3', 'b6-a5', 'd4-c5', 'd6:b4', 'a3:c5', 'g7-h6'], last: 'g7-h6', clock: { base: 300000, w: 9000, b: 125000, run: 'w' } });
  for (const [w, h] of [[320, 568], [360, 740], [390, 844], [430, 932], [768, 1024], [1024, 768], [1280, 800]]) {
    const e = await open({ ctx: w < 760 ? { viewport: { width: w, height: h }, hasTouch: true, isMobile: true } : { viewport: { width: w, height: h } }, srv: { state: { ...mid } } });
    const sq = await e.p.evaluate(() => { const r = document.querySelector('.td-board').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
    check(`widths: ${w}px — no horizontal overflow, square board`, await noOverflow(e.p) && Math.abs(sq[0] - sq[1]) <= 1, sq);
    const allIn = await e.p.evaluate(() => [...document.querySelectorAll('.td-btn, .td-clock, .td-name')].every(n => { const r = n.getBoundingClientRect(); return r.right <= window.innerWidth + 1 && r.left >= -1; }));
    check(`widths: ${w}px — bars and buttons inside the screen`, allIn);
    await shot(e.p, `w-${w}`);
    await e.ctx.close();
  }
  const l = await open({ scheme: 'light', srv: { state: { ...mid } } });
  await shot(l.p, 'w-390-light');
  check('widths: low clock in red, critical pulse on the side to move', await l.p.evaluate(() => document.querySelector('.td-bar.is-bottom').classList.contains('is-crit')));
  await l.ctx.close();
}

if (want.has('motion')) {
  const e = await open({ calm: true, srv: { state: fx({ board: FX.midcrown.board, legal: FX.midcrown.legal }), onPost: (body, s) => {
    s.state = fx({ board: FX.midcrown.after[body.move], turn: 'b', moves: [body.move], last: body.move, rev: 2 });
    return { body: s.state };
  } } });
  await tap(e, 'b6');
  await e.p.waitForTimeout(60);
  await tap(e, 'h4');
  await e.p.waitForTimeout(60);
  check('motion: reduced motion — the chain lands at once', (await pieceAt(e.p, 'h4')) === 'Kw' && (await count(e.p, '.td-pc.is-gone')) === 0);
  const anims = await e.p.evaluate(() => document.getAnimations().length);
  check('motion: no running CSS animations', anims === 0, anims);
  await clean(e, 'motion');
  await e.ctx.close();
}

await b.close();
console.log(fails ? `FAILED ${fails}` : 'ALL PASSED');
process.exit(fails ? 1 : 0);
