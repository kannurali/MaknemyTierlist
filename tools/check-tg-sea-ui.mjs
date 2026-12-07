// Browser check for the «Морской бой» room of the Mini App (/tg-app?tgWebAppStartParam=sb12):
// lobby (host / invite / guest / called / taken / full / spectator / closing the room),
// placement (mouse drag, finger drag, rotate, wrong spot, «Случайно», «Готов», sending again),
// the toss, battle on my turn and on the opponent's turn (miss / hit / sunk animations, the
// mini map and peeking, bot shots «за просрочку», late warning), a spectator, two boards
// side by side on wide screens, every end (fleet / late / gave / idle / lobby / host, won /
// lost / watch), giving up through the in-app dialog, errors (no Telegram, empty initData,
// 403, 404, 409, 429, network), polling, photos, the room chat (badge, send, 409 / 429,
// nick colours, wipe at the end), 320-600 px, the light theme, reduced motion and the card
// in the games menu. Screenshots of the key screens go to tools/out/sea-shots.
// telegram-web-app.js is a stub that records calls, the page gets the site's Telegram CSP
// from public_html/.htaccess and /api/cm_sea.php is answered by page.route from a small
// sea-battle engine in this file, so no real room is touched.
//
//   node tools/check-tg-sea-ui.mjs [static,lobby,place,touch,toss,battle,late,watch,wide,done,leave,errors,notg,poll,photos,chat,widths,light,motion,menu] [http://127.0.0.1:9612] [out-dir]
//
// Needs a PHP server over public_html and Playwright next to this script
// (tools/node_modules, Chrome through channel: 'chrome').
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ALL = 'static,lobby,place,touch,toss,battle,late,watch,wide,done,leave,errors,notg,poll,photos,chat,widths,light,motion,menu';
const want = new Set((process.argv[2] || ALL).split(','));
const ORIGIN = process.argv[3] || 'http://127.0.0.1:9612';
const OUT = path.resolve(process.argv[4] || path.join(HERE, 'out', 'sea-shots'));
fs.mkdirSync(OUT, { recursive: true });
const PUB = path.join(HERE, '..', 'public_html');
const HTACCESS = fs.readFileSync(path.join(PUB, '.htaccess'), 'utf8');
const CSP = HTACCESS.split('\n').filter(l => l.includes('Header always set Content-Security-Policy') && l.includes('telegram.org'))[0].match(/"(.+)"/)[1];
const INIT = 'query_id=1&user=%7B%22id%22%3A7%7D&hash=x';
const GAME = 12;
const PIC = '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#d08a3c"/><circle cx="32" cy="26" r="12" fill="#f3d2a6"/><rect x="12" y="42" width="40" height="30" rx="15" fill="#f3d2a6"/></svg>';
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true };
const DESK = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 };
const b = await chromium.launch({ channel: 'chrome' });
let fails = 0;
function check(name, ok, info) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined && !ok ? '  ' + JSON.stringify(info) : ''));
  if (!ok) { fails++; }
}

const NAMES = { 7: 'Петя', 20: 'Аня', 44: 'Коля', 99: 'Зритель Вова' };
const LENS = [4, 3, 3, 2, 2, 2, 1, 1, 1, 1];
const FA = [
  { r: 0, c: 0, len: 4, dir: 'h' }, { r: 2, c: 0, len: 3, dir: 'v' }, { r: 2, c: 2, len: 3, dir: 'h' },
  { r: 0, c: 6, len: 2, dir: 'h' }, { r: 4, c: 7, len: 2, dir: 'v' }, { r: 7, c: 0, len: 2, dir: 'h' },
  { r: 2, c: 9, len: 1, dir: 'h' }, { r: 6, c: 4, len: 1, dir: 'h' }, { r: 9, c: 4, len: 1, dir: 'h' }, { r: 9, c: 9, len: 1, dir: 'h' }
];
const FB = [
  { r: 1, c: 9, len: 4, dir: 'v' }, { r: 0, c: 0, len: 3, dir: 'h' }, { r: 6, c: 1, len: 3, dir: 'v' },
  { r: 9, c: 5, len: 2, dir: 'h' }, { r: 3, c: 4, len: 2, dir: 'v' }, { r: 6, c: 7, len: 2, dir: 'h' },
  { r: 2, c: 1, len: 1, dir: 'h' }, { r: 0, c: 6, len: 1, dir: 'h' }, { r: 7, c: 4, len: 1, dir: 'h' }, { r: 9, c: 9, len: 1, dir: 'h' }
];
function cellsOf(s) {
  const out = [];
  for (let k = 0; k < s.len; k++) { out.push((s.r + (s.dir === 'v' ? k : 0)) * 10 + s.c + (s.dir === 'h' ? k : 0)); }
  return out;
}
function fleetOk(f) {
  if (!Array.isArray(f) || f.length !== 10) { return false; }
  if (f.map(s => s.len).sort((a, c) => c - a).join() !== LENS.join()) { return false; }
  const occ = new Map();
  for (let i = 0; i < f.length; i++) {
    const s = f[i];
    if (Object.keys(s).sort().join() !== 'c,dir,len,r') { return false; }
    if (!['h', 'v'].includes(s.dir) || ![s.r, s.c, s.len].every(Number.isInteger)) { return false; }
    if (s.r < 0 || s.c < 0 || (s.dir === 'h' ? s.c + s.len > 10 || s.r > 9 : s.r + s.len > 10 || s.c > 9)) { return false; }
    for (const c of cellsOf(s)) { if (occ.has(c)) { return false; } occ.set(c, i); }
  }
  for (const [c, i] of occ) {
    const r = Math.floor(c / 10), cc = c % 10;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const r2 = r + dr, c2 = cc + dc;
        if (r2 < 0 || r2 > 9 || c2 < 0 || c2 > 9) { continue; }
        const j = occ.get(r2 * 10 + c2);
        if (j !== undefined && j !== i) { return false; }
      }
    }
  }
  return true;
}
check('fixtures: both test fleets follow the rules', fleetOk(FA) && fleetOk(FB));

class Sea {
  constructor(o = {}) {
    const now = Date.now();
    this.rev = 1;
    this.phase = o.phase || 'lobby';
    this.host = 7;
    this.invite = o.invite || null;
    this.players = (o.players || [7, 20]).map(id => ({ id, name: NAMES[id] || 'Игрок', username: id === 7 ? 'petya' : null, ready: false, late: 0, afloat: 10, shots: 0, hits: 0 }));
    this.fleets = { 7: FA.map(s => ({ ...s })), 20: FB.map(s => ({ ...s })) };
    this.cells = { 7: Array(100).fill('.'), 20: Array(100).fill('.') };
    this.sunk = { 7: new Set(), 20: new Set() };
    this.turn = null;
    this.first = null;
    this.seq = 0;
    this.log = [];
    this.winner = null;
    this.why = null;
    this.due = this.phase === 'lobby' ? now + 600000 : this.phase === 'place' ? now + 75000 : this.phase === 'battle' ? now + 24000 : null;
    if (this.phase === 'battle' || this.phase === 'done') {
      for (const p of this.players) { p.ready = true; }
      this.first = o.first || 7;
      this.turn = this.phase === 'battle' ? (o.turn || this.first) : null;
    }
  }
  pl(id) { return this.players.find(p => p.id === id); }
  other(id) { return this.players.find(p => p.id !== id).id; }
  span() { return { lobby: 900000, place: 90000, battle: 30000, done: 0 }[this.phase]; }
  bump() { this.rev++; }
  startBattle(first) {
    this.phase = 'battle';
    for (const p of this.players) { p.ready = true; }
    this.first = first;
    this.turn = first;
    this.due = Date.now() + 30000;
    this.bump();
  }
  shoot(by, cell, auto = false, keepTurn = false) {
    const target = this.other(by);
    const cells = this.cells[target];
    const fleet = this.fleets[target];
    const p = this.pl(by);
    p.shots++;
    p.late = auto ? p.late + 1 : 0;
    let res = 'miss';
    const k = fleet.findIndex(s => cellsOf(s).includes(cell));
    if (k < 0) {
      cells[cell] = 'o';
      if (!keepTurn) { this.turn = target; }
    } else {
      cells[cell] = 'x';
      p.hits++;
      res = 'hit';
      if (cellsOf(fleet[k]).every(c => cells[c] === 'x')) {
        res = 'sunk';
        this.sunk[target].add(k);
        this.pl(target).afloat--;
        for (const c of cellsOf(fleet[k])) {
          const r = Math.floor(c / 10), cc = c % 10;
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              const r2 = r + dr, c2 = cc + dc;
              if (r2 >= 0 && r2 <= 9 && c2 >= 0 && c2 <= 9 && cells[r2 * 10 + c2] === '.') { cells[r2 * 10 + c2] = 'a'; }
            }
          }
        }
      }
    }
    this.seq++;
    this.log.push({ n: this.seq, by, cell, res, auto });
    if (this.log.length > 20) { this.log.shift(); }
    if (this.pl(target).afloat === 0) {
      this.phase = 'done';
      this.winner = by;
      this.why = 'fleet';
      this.turn = null;
      this.due = null;
    } else {
      this.due = Date.now() + 30000;
    }
    this.bump();
    return res;
  }
  run(list) {
    for (const [by, cell, auto] of list) { this.shoot(by, cell, !!auto, true); }
    return this;
  }
  end(winner, why) {
    this.phase = 'done';
    this.winner = winner;
    this.why = why;
    this.turn = null;
    this.due = null;
    this.bump();
    return this;
  }
  shipsOf(id, all) {
    return this.fleets[id].map((s, k) => ({ ...s, sunk: this.sunk[id].has(k) })).filter(s => all || s.sunk);
  }
  view(viewer) {
    const now = Date.now();
    const seat = this.players.findIndex(p => p.id === viewer);
    const me = seat >= 0 ? { id: viewer, seat } : null;
    const boards = {};
    if (this.phase !== 'lobby' && this.players.length === 2) {
      for (const p of this.players) {
        const own = me && me.id === p.id;
        const all = this.phase === 'done' || (own && (this.phase !== 'place' || p.ready));
        boards[String(p.id)] = { cells: this.cells[p.id].join(''), ships: this.shipsOf(p.id, all) };
      }
    }
    return {
      ok: true, id: GAME, rev: this.rev, now, phase: this.phase, due: this.due, span: this.span(), host: this.host, invite: this.invite,
      turn: this.phase === 'battle' ? this.turn : null, first: this.first,
      players: this.players.map(p => ({ ...p })), me, boards, fleet: LENS, size: 10, seq: this.seq, log: this.log.slice(-20),
      talk: this.phase !== 'done', winner: this.winner, why: this.why
    };
  }
}

const OPENING_B = [[7, 55], [7, 6], [7, 33], [7, 34], [7, 44], [7, 88], [7, 19], [7, 52]];
const OPENING_A = [[20, 45], [20, 6], [20, 7], [20, 55], [20, 22], [20, 81], [20, 99], [20, 12]];
const FIX = {
  lobbyHost: () => new Sea({ phase: 'lobby', players: [7] }),
  lobbyInvite: () => new Sea({ phase: 'lobby', players: [7], invite: { id: 20, name: 'Аня' } }),
  lobbyTaken: () => new Sea({ phase: 'lobby', players: [7], invite: { id: 44, name: 'Коля' } }),
  lobbyFull: () => new Sea({ phase: 'lobby', players: [7, 20] }),
  place: () => new Sea({ phase: 'place' }),
  battle: (turn = 7) => {
    const g = new Sea({ phase: 'battle', first: 7, turn });
    g.run(OPENING_B).run(OPENING_A);
    g.turn = turn;
    g.pl(7).late = 0;
    g.pl(20).late = 0;
    return g;
  },
  lastShip: () => {
    const g = FIX.battle(7);
    for (let k = 0; k < FB.length; k++) { if (k !== 9) { for (const c of cellsOf(FB[k])) { if (g.cells[20][c] !== 'x') { g.shoot(7, c, false, true); } } } }
    g.turn = 7;
    return g;
  },
  myLastShip: () => {
    const g = FIX.battle(20);
    for (let k = 0; k < FA.length; k++) { if (k !== 7) { for (const c of cellsOf(FA[k])) { if (g.cells[7][c] !== 'x') { g.shoot(20, c, false, true); } } } }
    g.turn = 20;
    return g;
  },
  wonFleet: () => {
    const g = FIX.lastShip();
    g.shoot(7, 99);
    return g;
  },
  lostFleet: () => {
    const g = FIX.myLastShip();
    g.shoot(20, 64);
    return g;
  }
};

let MID = 100;
function msg(from, text, ago = 60000) {
  return { id: ++MID, from, name: NAMES[from] || 'Игрок', text, at: Date.now() - ago };
}

function tgStub(init, scheme, uid) {
  return `window.__tg=[];(function(){var log=function(n){return function(){window.__tg.push(n);}};
window.Telegram={WebApp:{version:'8.0',platform:'ios',colorScheme:'${scheme || 'dark'}',themeParams:{},initData:${JSON.stringify(init)},initDataUnsafe:{user:{id:${uid},first_name:'Тест'},start_param:'sb${GAME}'},
ready:log('ready'),expand:log('expand'),close:log('close'),isVersionAtLeast(){return true},disableVerticalSwipes:log('disableVerticalSwipes'),
onEvent:function(n,f){window.__tg.push('onEvent:'+n);(window.__tgEv=window.__tgEv||{})[n]=f;},offEvent:log('offEvent'),setHeaderColor:function(c){window.__tg.push('setHeaderColor:'+c)},setBackgroundColor:function(c){window.__tg.push('setBackgroundColor:'+c)},setBottomBarColor:function(c){window.__tg.push('setBottomBarColor:'+c)},
showConfirm:function(){window.__tg.push('showConfirm')},showPopup:function(){window.__tg.push('showPopup')},
BackButton:{show:log('back.show'),hide:log('back.hide'),onClick:function(f){window.__tg.push('back.onClick');window.__tgBack=f;},offClick:log('back.offClick')},
HapticFeedback:{impactOccurred:function(s){window.__tg.push('haptic.impact:'+s)},notificationOccurred:function(s){window.__tg.push('haptic.notify:'+s)},selectionChanged:log('haptic.select')}}};})();`;
}

function errBody(srv, code, body) {
  return { status: 409, body: { ok: false, error: code, state: view(srv, body) } };
}
function view(srv, body) {
  const out = srv.raw ? { ...srv.raw, now: Date.now() } : srv.game.view(srv.viewer);
  if (typeof body.chat === 'number') {
    out.chat = body.chat > 0 ? srv.chat.filter(m => m.id > body.chat) : srv.chat.slice(-200);
  }
  return out;
}
function engine(body, srv) {
  const g = srv.game;
  const me = srv.viewer && g.pl(srv.viewer) ? srv.viewer : 0;
  if (g.phase === 'done') { return errBody(srv, 'over', body); }
  if (body.act === 'join') {
    if (g.phase !== 'lobby') { return errBody(srv, 'phase', body); }
    if (g.players.length >= 2) { return errBody(srv, 'full', body); }
    if (g.invite && g.invite.id !== srv.uid) { return errBody(srv, 'invite', body); }
    g.players.push({ id: srv.uid, name: NAMES[srv.uid] || 'Игрок', username: null, ready: false, late: 0, afloat: 10, shots: 0, hits: 0 });
    g.phase = 'place';
    g.invite = null;
    g.due = Date.now() + 90000;
    g.bump();
    srv.viewer = srv.uid;
    return null;
  }
  if (!me) { return errBody(srv, 'player', body); }
  if (body.act === 'leave') {
    if (g.phase === 'lobby') { g.end(0, 'host'); return null; }
    g.end(g.other(me), 'gave');
    return null;
  }
  if (body.act === 'place') {
    if (g.phase !== 'place') { return errBody(srv, 'phase', body); }
    if (!fleetOk(body.fleet)) { return errBody(srv, 'fleet', body); }
    g.fleets[me] = body.fleet.map(s => ({ ...s }));
    g.pl(me).ready = true;
    g.bump();
    if (g.players.every(p => p.ready)) { g.startBattle(srv.first || 7); }
    return null;
  }
  if (body.act === 'shoot') {
    if (g.phase !== 'battle') { return errBody(srv, 'phase', body); }
    if (g.turn !== me) { return errBody(srv, 'turn', body); }
    const t = g.other(me);
    if (!Number.isInteger(body.cell) || body.cell < 0 || body.cell > 99 || g.cells[t][body.cell] !== '.') { return errBody(srv, 'cell', body); }
    g.shoot(me, body.cell);
    return null;
  }
  return errBody(srv, 'phase', body);
}

async function open(opts, cfg = {}) {
  const ctx = await b.newContext({ ...DESK, ...opts });
  const p = await ctx.newPage();
  p.setDefaultNavigationTimeout(45000);
  p.setDefaultTimeout(15000);
  const errs = [];
  const log = [];
  const navs = [];
  const uid = cfg.uid || 7;
  const srv = { game: cfg.game ? cfg.game() : FIX.lobbyHost(), raw: null, viewer: cfg.viewer === undefined ? uid : cfg.viewer, uid, act: cfg.act || engine, photos: cfg.photos || {}, status: cfg.status || 0, abort: !!cfg.abort, photoStatus: cfg.photoStatus || 200, chat: cfg.chat ? cfg.chat() : [], say: cfg.say || null, first: cfg.first || 7, delay: 0 };
  p.on('console', m => {
    if (m.type() !== 'error' && m.type() !== 'warning') { return; }
    if (m.text().includes('Failed to load resource') && (srv.status || srv.abort || cfg.quietNet)) { return; }
    errs.push(m.type() + ': ' + m.text());
  });
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('dialog', d => { errs.push('native dialog: ' + d.type()); d.dismiss().catch(() => {}); });
  await p.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));
    window.__fx = [];
    new MutationObserver(ms => {
      for (const m of ms) {
        for (const n of m.addedNodes) {
          if (n.nodeType === 1 && n.classList.contains('sb-x')) { window.__fx.push({ kind: n.className.replace('sb-x ', ''), side: n.closest('.sb-bd') && n.closest('.sb-bd').getAttribute('data-side'), r: n.style.getPropertyValue('--r'), c: n.style.getPropertyValue('--c'), kids: n.children.length, t: Math.round(performance.now()) }); }
        }
      }
    }).observe(document, { subtree: true, childList: true });
  });
  if (cfg.local) {
    await p.addInitScript(l => { try { for (const k in l) { localStorage.setItem(k, l[k]); } } catch (e) { return; } }, cfg.local);
  }
  if (cfg.clock) { await p.clock.install(); }
  await p.route('https://telegram.org/**', r => r.fulfill({ body: cfg.noTg ? '' : tgStub(cfg.init === undefined ? INIT : cfg.init, cfg.scheme, uid), contentType: 'text/javascript' }));
  await p.route(u => u.pathname === '/tg-app.php', async r => {
    const res = await r.fetch();
    await r.fulfill({ response: res, headers: { ...res.headers(), 'content-security-policy': CSP } });
  });
  await p.route(u => u.pathname === '/tg-app', r => {
    navs.push(r.request().url());
    r.fulfill({ body: '<!DOCTYPE html><title>games</title><p>games</p>', contentType: 'text/html' });
  });
  await p.route(u => (u.hostname === 't.me' && u.pathname.startsWith('/i/userpic/')) || (u.hostname === 'maknemy.com' && u.pathname.startsWith('/img/')), r => r.fulfill({ body: PIC, contentType: 'image/svg+xml' }));
  await p.route(u => u.pathname === '/api/cm_sea.php', async r => {
    let body = {};
    try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) { body = {}; }
    log.push(body);
    if (srv.delay) { await new Promise(res => setTimeout(res, srv.delay)); }
    if (srv.abort) { await r.abort('failed'); return; }
    if (srv.status) { await r.fulfill({ status: srv.status, contentType: 'application/json', body: JSON.stringify({ ok: false, error: srv.status === 403 ? 'auth' : srv.status === 404 ? 'none' : 'x' }) }); return; }
    if (body.photos === true) {
      if (srv.photoStatus !== 200) { await r.fulfill({ status: srv.photoStatus, contentType: 'application/json', body: '{"ok":false,"error":"rate"}' }); return; }
      const out = {};
      for (const pl of srv.game.players) { out[String(pl.id)] = srv.photos[pl.id] === undefined ? null : srv.photos[pl.id]; }
      await r.fulfill({ json: out });
      return;
    }
    if (typeof body.say === 'string') {
      if (srv.say) {
        const res = srv.say(body, srv);
        await r.fulfill({ status: res.status || 200, contentType: 'application/json', body: JSON.stringify(res.body) });
        return;
      }
      if (srv.game.phase === 'done') { await r.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'over', state: view(srv, body) }) }); return; }
      if (body.say.trim() === '') { await r.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'empty', state: view(srv, body) }) }); return; }
      const from = srv.viewer || srv.uid;
      srv.chat.push({ id: Math.max(MID, ...srv.chat.map(m => m.id)) + 1, from, name: NAMES[from] || 'Игрок', text: body.say, at: Date.now() });
      MID = srv.chat[srv.chat.length - 1].id;
      await r.fulfill({ json: view(srv, body) });
      return;
    }
    if (body.act) {
      const res = srv.act(body, srv);
      if (res) { await r.fulfill({ status: res.status || 200, contentType: 'application/json', body: JSON.stringify(res.body) }); return; }
    }
    await r.fulfill({ json: view(srv, body) });
  });
  await p.goto(`${ORIGIN}/tg-app.php?tgWebAppStartParam=${cfg.start || 'sb' + GAME}${cfg.q || ''}`, { waitUntil: 'load' });
  if (!cfg.noWait) {
    await p.waitForFunction(() => document.getElementById('sb').getAttribute('aria-busy') === 'false', null, { timeout: 8000 }).catch(() => {});
  }
  await p.waitForTimeout(cfg.settle || 400);
  return { ctx, p, errs, log, srv, navs };
}

const txt = async (p, sel) => ((await p.locator(sel).first().textContent()) || '').replace(/\u00a0/g, ' ');
const count = (p, sel) => p.locator(sel).count();
const vis = (p, sel) => p.locator(sel).first().isVisible();
const tgCalls = p => p.evaluate(() => window.__tg || []);
const csp = p => p.evaluate(() => window.__csp || []);
const fxLog = p => p.evaluate(() => window.__fx || []);
const acts = log => log.filter(x => x.act);
const polls = log => log.filter(x => !x.act && !x.photos && typeof x.say !== 'string');
const cell = (side, i) => `.sb-bd[data-side="${side}"] .sb-c[data-i="${i}"]`;
const cellS = (p, side, i) => p.locator(cell(side, i)).getAttribute('data-s');
const has = (p, sel, cls) => p.locator(sel).first().evaluate((n, c) => n.classList.contains(c), cls);
async function clean(p, errs, tag) {
  check(`no console errors (${tag})`, errs.length === 0, errs);
  const v = await csp(p);
  check(`no CSP violations (${tag})`, v.length === 0, v);
}
async function shot(p, name, full) {
  await p.waitForTimeout(250);
  await p.screenshot({ path: path.join(OUT, name + '.png'), fullPage: !!full });
}
async function noOverflow(p) {
  return p.evaluate(() => {
    const iw = window.innerWidth;
    const bad = [];
    for (const n of document.querySelectorAll('#sb *')) {
      if (n.closest('.sb-sweep') || n.classList.contains('sb-sweep') || n.closest('.sb-surf') || n.classList.contains('sb-surf') || n.closest('.sb-fx') || n.closest('.sb-hero-mark') || n.closest('.sb-radar-w')) { continue; }
      const r = n.getBoundingClientRect();
      if (r.width && (r.right > iw + 0.5 || r.left < -0.5)) { bad.push((typeof n.className === 'string' ? n.className : n.tagName) + ' ' + Math.round(r.left) + '..' + Math.round(r.right)); }
    }
    return { sw: document.documentElement.scrollWidth, iw, bad: bad.slice(0, 5) };
  });
}
async function smallTargets(p) {
  return p.evaluate(() => {
    const bad = [];
    for (const n of document.querySelectorAll('#sb button')) {
      if (n.classList.contains('sb-c') || n.classList.contains('sb-ship')) { continue; }
      const r = n.getBoundingClientRect();
      if (!r.width || n.closest('[hidden]')) { continue; }
      if (r.height < 43.5 || r.width < 43.5) { bad.push(n.className + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); }
    }
    return bad;
  });
}
const water = (p, side = 'a') => p.evaluate(s => { const r = document.querySelector(`.sb-bd[data-side="${s}"] .sb-water`).getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, cell: r.width / 10 }; }, side);
const dockPt = (p, k) => p.evaluate(k => {
  const n = document.querySelector(`.sb-dk[data-k="${k}"] svg`);
  const r = n.getBoundingClientRect();
  const len = +n.parentNode.getAttribute('data-len');
  return { x: r.left + r.width / len * 0.5, y: r.top + r.height / 2 };
}, k);
const shipPt = (p, k) => p.evaluate(k => {
  const n = document.querySelector(`.sb-ship.is-place[data-k="${k}"]`);
  const r = n.getBoundingClientRect();
  const v = n.getAttribute('data-dir') === 'v';
  const len = +n.getAttribute('data-len');
  return v ? { x: r.left + r.width / 2, y: r.top + r.height / len * 0.5 } : { x: r.left + r.width / len * 0.5, y: r.top + r.height / 2 };
}, k);
const shipAt = (p, k) => p.evaluate(k => {
  const n = document.querySelector(`.sb-ship.is-place[data-k="${k}"]`);
  return n ? { r: +n.style.getPropertyValue('--r'), c: +n.style.getPropertyValue('--c'), dir: n.getAttribute('data-dir'), len: +n.getAttribute('data-len') } : null;
}, k);
async function drag(p, from, to, mid) {
  await p.mouse.move(from.x, from.y);
  await p.mouse.down();
  const steps = 14;
  for (let i = 1; i <= steps; i++) { await p.mouse.move(from.x + (to.x - from.x) * i / steps, from.y + (to.y - from.y) * i / steps); }
  await p.waitForTimeout(60);
  if (mid) { await mid(); }
  await p.mouse.up();
  await p.waitForTimeout(250);
}
const cellPt = (W, r, c) => ({ x: W.left + (c + 0.5) * W.cell, y: W.top + (r + 0.5) * W.cell });
const lensOf = f => f.map(s => s.len).sort((a, c) => c - a).join();

if (want.has('static')) {
  const js = fs.readFileSync(path.join(PUB, 'js', 'tg-sea.js'), 'utf8').replace(/\r\n/g, '\n');
  const css = fs.readFileSync(path.join(PUB, 'css', 'tg-sea.css'), 'utf8').replace(/\r\n/g, '\n');
  const gjs = fs.readFileSync(path.join(PUB, 'js', 'tg-games.js'), 'utf8').replace(/\r\n/g, '\n');
  const gcss = fs.readFileSync(path.join(PUB, 'css', 'tg-games.css'), 'utf8').replace(/\r\n/g, '\n');
  const php = fs.readFileSync(path.join(PUB, 'tg-app.php'), 'utf8');
  check('static: tg-app.php loads tg-sea.css / tg-sea.js and the #sb root', php.includes('css/tg-sea.css?v=') && php.includes('js/tg-sea.js?v=') && php.includes('<main class="sb" id="sb"'));
  check('static: no comments in js', !/^\s*\/\//m.test(js) && !js.includes('/*') && !/^\s*\/\//m.test(gjs) && !gjs.includes('/*'));
  check('static: no comments in css', !css.includes('/*') && !gcss.includes('/*'));
  check('static: no innerHTML / insertAdjacentHTML / document.write / eval', !/innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/.test(js + gjs));
  check('static: no style strings (setAttribute style / cssText)', !/setAttribute\(\s*["']style|cssText/.test(js + gjs));
  check('static: no inline handlers', !/\.on(click|load|error|input|submit)\s*=/.test(js));
  check('static: no window.confirm / alert / prompt', !/\b(confirm|alert|prompt)\(/.test(js.replace(/showConfirm/g, '')));
  check('static: no blend modes', !/blend-mode|globalCompositeOperation/.test(js + css + gjs + gcss));
  check('static: ES5 style (no let/const/=>/template strings/class)', !/\b(let|const|class)\s|=>|`/.test(js) && !/\b(let|const|class)\s|=>|`/.test(gjs));
  check('static: one IIFE with "use strict"', js.startsWith('(function () {\n  "use strict";') && js.trimEnd().endsWith('})();'));
  check('static: no NUL bytes or raw no-break spaces', ![js, css, gjs, gcss].some(s => s.includes(String.fromCharCode(0)) || s.includes(String.fromCharCode(160))));
  check('static: prefers-reduced-motion handled', css.includes('prefers-reduced-motion: reduce') && js.includes('prefers-reduced-motion'));
  check('static: backdrop-filter not used', !/backdrop-filter/.test(css + gcss));
  check('static: no external fonts or images', !/url\(\s*["']?https?:/.test(css + gcss) && !/fonts\.googleapis|@import/.test(css));
  check('static: pointer events and touch-action for dragging', /pointerdown/.test(js) && /setPointerCapture/.test(js) && /touch-action:\s*none/.test(css));
  const hex = (js + css + gcss).match(/#(?:[0-9a-f]{6})\b/gi) || [];
  const isPurple = h => {
    const n = parseInt(h.slice(1), 16);
    const r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, bl = (n & 255) / 255;
    const mx = Math.max(r, g, bl), mn = Math.min(r, g, bl), d = mx - mn;
    if (d < 0.15) { return false; }
    let hue = mx === r ? ((g - bl) / d) % 6 : mx === g ? (bl - r) / d + 2 : (r - g) / d + 4;
    hue = (hue * 60 + 360) % 360;
    return hue >= 255 && hue <= 300;
  };
  check('static: no purple hex colours', hex.filter(isPurple).length === 0, hex.filter(isPurple));
  const rgbs = ((css + gcss).match(/rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+/g) || []).map(s => s.match(/\d+/g).map(Number));
  const purpleRgb = rgbs.filter(([r, g, bl]) => isPurple('#' + [r, g, bl].map(v => v.toString(16).padStart(2, '0')).join('')));
  check('static: no purple rgba colours', purpleRgb.length === 0, purpleRgb);
}

if (want.has('lobby')) {
  {
    const { ctx, p, errs, log, srv } = await open(PHONE, { game: FIX.lobbyHost });
    const first = polls(log)[0] || {};
    check('lobby host: first request carries initData, game 12 and chat 0', first.init === INIT && first.game === GAME && first.chat === 0, first);
    const calls = await tgCalls(p);
    check('lobby host: ready, expand, vertical swipes off, BackButton hidden, colours #04101f', ['ready', 'expand', 'disableVerticalSwipes', 'back.hide', 'back.onClick', 'onEvent:activated', 'onEvent:themeChanged', 'setHeaderColor:#04101f', 'setBackgroundColor:#04101f'].every(c => calls.includes(c)) && !calls.includes('back.show'), calls);
    check('lobby host: title «Морской бой», «Комната 12», countdown m:ss', (await txt(p, '.sb-ban-t')) === 'Морской бой' && (await txt(p, '.sb-ban-s')) === 'Комната 12' && /^\d+:\d\d$/.test(await txt(p, '.sb-ring-t')));
    check('lobby host: radar with the host blip and an open seat', (await txt(p, '.sb-blip.is-host .sb-blip-n')) === 'Петя' && (await txt(p, '.sb-blip.is-host .sb-blip-k')) === 'создатель' && (await txt(p, '.sb-blip.is-seek .sb-blip-n')) === 'свободно' && (await txt(p, '.sb-ping-q')) === '?');
    check('lobby host: «Ждём соперника», anyone can sit', (await txt(p, '.sb-note-t')) === 'Ждём соперника' && (await txt(p, '.sb-note-s')).startsWith('Сесть за стол может любой'));
    check('lobby host: three rules', await count(p, '.sb-rule') === 3);
    check('lobby host: «Закрыть комнату» as a quiet button, no join, chat button fills the dock', (await txt(p, '.sb-quit[data-act="close"]')) === 'Закрыть комнату' && await count(p, '.sb-bar button') === 0 && await vis(p, '.sb-chat-btn') && (await txt(p, '.sb-chat-lbl')) === 'Чат комнаты');
    check('lobby host: no boards, no score', !(await vis(p, '.sb-stage')) && !(await vis(p, '.sb-score')));
    const small = await smallTargets(p);
    check('lobby host: touch targets ≥ 44 px', small.length === 0, small);
    await shot(p, 'sea-lobby-host-390-dark');
    await p.locator('.sb-quit').tap();
    await p.waitForTimeout(400);
    check('close room: in-app dialog «Закрыть комнату?», focus on «Отмена», no native confirm', await vis(p, '.sb-dlg [role="alertdialog"]') && (await txt(p, '.sb-dlg-t')) === 'Закрыть комнату?' && await p.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-act') === 'no') && !(await tgCalls(p)).includes('showConfirm'));
    await shot(p, 'sea-dialog-close-390-dark');
    await p.keyboard.press('Escape');
    await p.waitForTimeout(150);
    check('close room: Esc cancels, nothing sent', !(await vis(p, '.sb-dlg')) && acts(log).length === 0);
    await p.locator('.sb-quit').tap();
    await p.waitForTimeout(300);
    await p.locator('.sb-dlg [data-act="yes"]').tap();
    await p.waitForTimeout(600);
    check('close room: «Закрыть» sends {act:"leave"}', acts(log).length === 1 && acts(log)[0].act === 'leave', acts(log));
    check('close room: end screen «Комната закрыта», creator closed it', (await txt(p, '.sb-hero-t')) === 'Комната закрыта' && (await txt(p, '.sb-hero-s')).startsWith('Создатель закрыл комнату') && (await p.locator('.sb-hero').getAttribute('data-res')) === 'closed');
    check('close room: dock offers «Закрыть», chat gone, no wiped-chat note without messages', (await txt(p, '.sb-bar [data-act="close"]')) === 'Закрыть' && !(await vis(p, '.sb-chat-btn')) && !(await vis(p, '.sb-gone')));
    await p.locator('.sb-bar [data-act="close"]').tap();
    check('close room: «Закрыть» closes the Mini App', (await tgCalls(p)).includes('close'));
    await clean(p, errs, 'lobby host');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open(PHONE, { game: FIX.lobbyInvite });
    check('lobby host with invite: seat shows «Аня», «вызов», only she can sit', (await txt(p, '.sb-blip.is-seek .sb-blip-n')) === 'Аня' && (await txt(p, '.sb-blip.is-seek .sb-blip-k')) === 'вызов' && (await txt(p, '.sb-ping .sb-ava-l')) === 'А' && (await txt(p, '.sb-note-s')) === 'Сесть за стол может только Аня. Партия начнётся сразу.');
    await shot(p, 'sea-lobby-invite-390-dark');
    await clean(p, errs, 'lobby invite');
    await ctx.close();
  }
  {
    const { ctx, p, errs, log, srv } = await open(PHONE, { game: FIX.lobbyHost, uid: 20, viewer: null });
    check('lobby guest: «Свободное место», «Сесть за стол» enabled, no quit', (await txt(p, '.sb-note-t')) === 'Свободное место' && await p.locator('.sb-bar [data-act="join"]').isEnabled() && (await txt(p, '.sb-bar [data-act="join"]')) === 'Сесть за стол' && !(await vis(p, '.sb-quit')));
    check('lobby guest: dock has «Чат» next to the join button', (await txt(p, '.sb-chat-lbl')) === 'Чат' && (await p.locator('.sb-dock').getAttribute('data-n')) === '1');
    await shot(p, 'sea-lobby-guest-390-dark');
    await p.locator('.sb-bar [data-act="join"]').tap();
    await p.waitForTimeout(700);
    check('lobby guest: join sends {act:"join"} and opens the placement', acts(log).length === 1 && acts(log)[0].act === 'join' && (await txt(p, '.sb-ban-t')) === 'Расстановка флота' && await count(p, '.sb-dk') === 10);
    check('lobby guest: join plays the success haptic', (await tgCalls(p)).includes('haptic.notify:success'));
    await clean(p, errs, 'lobby guest');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open(PHONE, { game: FIX.lobbyInvite, uid: 20, viewer: null });
    check('lobby called: «Вас вызвали на бой», join enabled', (await txt(p, '.sb-note-t')) === 'Вас вызвали на бой' && await p.locator('.sb-bar [data-act="join"]').isEnabled());
    await shot(p, 'sea-lobby-called-390-dark');
    await clean(p, errs, 'lobby called');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open(PHONE, { game: FIX.lobbyTaken, uid: 20, viewer: null });
    check('lobby taken: join disabled with the reason', await p.locator('.sb-bar [data-act="join"]').isDisabled() && (await txt(p, '.sb-note-t')) === 'Место ждёт вызванного' && (await txt(p, '.sb-note-s')).startsWith('Сесть за стол может только Коля'));
    await shot(p, 'sea-lobby-taken-390-dark');
    await clean(p, errs, 'lobby taken');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open(PHONE, { game: FIX.lobbyFull, uid: 99, viewer: null });
    check('lobby full: «Стол занят», join disabled', (await txt(p, '.sb-note-t')) === 'Стол занят' && await p.locator('.sb-bar [data-act="join"]').isDisabled());
    await clean(p, errs, 'lobby full');
    await ctx.close();
  }
  {
    const { ctx, p, errs, navs } = await open(PHONE, { game: FIX.lobbyHost, q: '&from=games' });
    check('from the games menu: BackButton shown', (await tgCalls(p)).includes('back.show'));
    await p.evaluate(() => window.__tgBack && window.__tgBack());
    await p.waitForTimeout(500);
    check('from the games menu: BackButton returns to the menu', navs.length === 1 && new URL(navs[0]).searchParams.get('tgWebAppStartParam') === 'games', navs);
    await ctx.close();
  }
}

if (want.has('place')) {
  {
    const { ctx, p, errs, log, srv } = await open(DESK, { game: FIX.place });
    check('place: title, hint, ring m:ss, opponent «расставляет флот»', (await txt(p, '.sb-ban-t')) === 'Расстановка флота' && (await txt(p, '.sb-ban-s')).startsWith('Перетащите корабли') && /^\d:\d\d$/.test(await txt(p, '.sb-ring-t')) && (await txt(p, '.sb-score .sb-pc:last-child .sb-pc-l')) === 'расставляет флот');
    check('place: one big board with labels, 10 ships in the yard, «Ещё 10 кораблей» disabled', await count(p, '.sb-bd:not([hidden])') === 1 && await has(p, '.sb-bd[data-side="a"]', 'has-lab') && (await p.locator('.sb-bd[data-side="a"]').getAttribute('data-mode')) === 'place' && await count(p, '.sb-dk') === 10 && (await txt(p, '.sb-bar [data-act="ready"]')) === 'Ещё 10 кораблей' && await p.locator('.sb-bar [data-act="ready"]').isDisabled());
    check('place: column labels А…К, rows 1…10', (await p.locator('.sb-bd[data-side="a"] .sb-cols span').allTextContents()).join('') === 'АБВГДЕЖЗИК' && (await p.locator('.sb-bd[data-side="a"] .sb-rows span').allTextContents()).join(',') === '1,2,3,4,5,6,7,8,9,10');
    const ta = await p.evaluate(() => [getComputedStyle(document.querySelector('.sb-dk')).touchAction, getComputedStyle(document.querySelector('.sb-bd[data-side="a"] .sb-water')).touchAction]);
    check('place: yard ships and board block page scrolling while dragging', ta.every(t => t === 'none'), ta);
    await shot(p, 'sea-place-empty-390-dark');
    let W = await water(p);
    let mid = {};
    await drag(p, await dockPt(p, 0), cellPt(W, 5, 2), async () => {
      mid = await p.evaluate(() => ({ ghost: !!document.querySelector('.sb-ghost.is-on'), bad: !!document.querySelector('.sb-ghost.is-bad'), pv: document.querySelectorAll('.sb-c.is-pv').length, lift: !!document.querySelector('.sb-dk.is-lift'), dragging: document.querySelector('.sb').classList.contains('is-drag') }));
    });
    check('place drag: ghost over the board, 4 preview cells, ship lifted from the yard', mid.ghost && !mid.bad && mid.pv === 4 && mid.lift && mid.dragging, mid);
    const s0 = await shipAt(p, 0);
    check('place drag: the 4-deck ship lands at В6 horizontally', s0 && s0.r === 5 && s0.c === 2 && s0.dir === 'h', s0);
    check('place drag: the yard has 9 ships, button «Ещё 9 кораблей», no ghost left', await count(p, '.sb-dk') === 9 && (await txt(p, '.sb-bar [data-act="ready"]')) === 'Ещё 9 кораблей' && await count(p, '.sb-ghost') === 0 && !(await has(p, '.sb', 'is-drag')));
    const pt = await shipPt(p, 0);
    await p.mouse.click(pt.x, pt.y);
    await p.waitForTimeout(300);
    const s1 = await shipAt(p, 0);
    check('place tap: tapping the ship turns it vertical in place', s1 && s1.r === 5 && s1.c === 2 && s1.dir === 'v', s1);
    W = await water(p);
    mid = {};
    await drag(p, await dockPt(p, 1), cellPt(W, 6, 1), async () => {
      mid = await p.evaluate(() => ({ bad: !!document.querySelector('.sb-ghost.is-bad'), pvBad: document.querySelectorAll('.sb-c.is-pv.is-bad').length, halo: document.querySelectorAll('.sb-bd.is-dragging .sb-c.is-halo').length }));
    });
    check('place wrong spot: ghost and preview turn red, forbidden halo around the ship', mid.bad && mid.pvBad === 3 && mid.halo > 0, mid);
    check('place wrong spot: toast explains, ship stays in the yard', (await txt(p, '.sb-toast')) === 'Сюда не помещается — корабли не касаются' && await count(p, '.sb-dk[data-k="1"]') === 1 && !(await shipAt(p, 1)));
    await shot(p, 'sea-place-one-390-dark');
    const from = await shipPt(p, 0);
    W = await water(p);
    await drag(p, from, { x: from.x, y: W.bottom + W.cell * 3 });
    check('place drag off the board: ship goes back to the yard', !(await shipAt(p, 0)) && await count(p, '.sb-dk[data-k="0"]') === 1 && await count(p, '.sb-dk') === 10);
    await p.locator('.sb-dk[data-k="9"]').focus();
    await p.keyboard.press('Enter');
    await p.waitForTimeout(300);
    check('place keyboard: Enter on a yard ship puts it on the board', !!(await shipAt(p, 9)) && await count(p, '.sb-dk') === 9);
    await p.locator('.sb-bar [data-act="random"]').click();
    await p.waitForTimeout(900);
    const placed = await p.evaluate(() => [...document.querySelectorAll('.sb-ship.is-place')].map(n => ({ r: +n.style.getPropertyValue('--r'), c: +n.style.getPropertyValue('--c'), len: +n.getAttribute('data-len'), dir: n.getAttribute('data-dir') })));
    check('place «Случайно»: 10 ships that follow the rules, yard says all on the board', placed.length === 10 && fleetOk(placed) && await vis(p, '.sb-yard-done') && (await txt(p, '.sb-ban-s')) === 'Флот на месте — жмите «Готов»', placed);
    check('place «Случайно»: «Готов» enabled, ships surface with a stagger', (await txt(p, '.sb-bar [data-act="ready"]')) === 'Готов' && await p.locator('.sb-bar [data-act="ready"]').isEnabled());
    check('place: fleet kept in localStorage', fleetOk(JSON.parse(await p.evaluate(() => localStorage.getItem('sb-fleet-12')) || '[]').map(s => ({ r: s.r, c: s.c, len: s.len, dir: s.dir }))));
    await shot(p, 'sea-place-random-390-dark');
    await p.locator('.sb-bar [data-act="ready"]').click();
    await p.waitForTimeout(700);
    const pa = acts(log).filter(x => x.act === 'place');
    check('place «Готов»: sends {act:"place", fleet:[{r,c,len,dir}×10]} that follows the rules', pa.length === 1 && fleetOk(pa[0].fleet) && lensOf(pa[0].fleet) === LENS.join() && pa[0].init === INIT && pa[0].game === GAME, pa);
    check('place sent: «Флот отправлен» disabled, my chip «флот готов», hint about re-placing', (await txt(p, '.sb-bar [data-act="ready"]')) === 'Флот отправлен' && await p.locator('.sb-bar [data-act="ready"]').isDisabled() && (await txt(p, '.sb-score .sb-pc:first-child .sb-pc-l')) === 'флот готов' && (await txt(p, '.sb-ban-s')).startsWith('Флот отправлен'));
    await shot(p, 'sea-place-sent-390-dark');
    await p.locator('.sb-bar [data-act="random"]').click();
    await p.waitForTimeout(500);
    check('place re-place: «Отправить снова» enabled, hint says changed', (await txt(p, '.sb-bar [data-act="ready"]')) === 'Отправить снова' && await p.locator('.sb-bar [data-act="ready"]').isEnabled() && (await txt(p, '.sb-ban-s')) === 'Флот изменён — отправьте снова');
    await p.locator('.sb-bar [data-act="ready"]').click();
    await p.waitForTimeout(600);
    check('place re-send: second fleet sent', acts(log).filter(x => x.act === 'place').length === 2);
    srv.game.pl(20).ready = true;
    srv.game.bump();
    await p.waitForTimeout(2300);
    check('place: opponent chip turns «флот готов»', (await txt(p, '.sb-score .sb-pc:last-child .sb-pc-l')) === 'флот готов');
    await p.reload({ waitUntil: 'load' });
    await p.waitForTimeout(800);
    check('place reload: my fleet comes back from the server, still sent', await count(p, '.sb-ship.is-place') === 10 && (await txt(p, '.sb-bar [data-act="ready"]')) === 'Флот отправлен');
    await clean(p, errs, 'place');
    await ctx.close();
  }
  {
    const g = () => { const s = FIX.place(); s.pl(20).ready = true; return s; };
    const { ctx, p, errs } = await open(PHONE, { game: g, uid: 99, viewer: null });
    check('place spectator: «Игроки расставляют флот», two boards side by side, no yard, no buttons', (await txt(p, '.sb-ban-t')) === 'Игроки расставляют флот' && await count(p, '.sb-bd.is-half') === 2 && !(await vis(p, '.sb-yard')) && await count(p, '.sb-bar button') === 0 && !(await vis(p, '.sb-quit')));
    check('place spectator: chips show who is ready', (await txt(p, '.sb-score .sb-pc:first-child .sb-pc-l')) === 'расставляет флот' && (await txt(p, '.sb-score .sb-pc:last-child .sb-pc-l')) === 'флот готов');
    await shot(p, 'sea-place-spectator-390-dark');
    await clean(p, errs, 'place spectator');
    await ctx.close();
  }
  {
    const { ctx, p, errs, log } = await open(DESK, { game: FIX.place, quietNet: true, act: (body, srv) => body.act === 'place' ? errBody(srv, 'fleet', body) : engine(body, srv) });
    await p.locator('.sb-bar [data-act="random"]').click();
    await p.waitForTimeout(800);
    await p.locator('.sb-bar [data-act="ready"]').click();
    await p.waitForTimeout(600);
    check('place 409 fleet: toast, button stays enabled to send again', (await txt(p, '.sb-toast')) === 'Флот расставлен неверно — проверьте корабли' && await p.locator('.sb-bar [data-act="ready"]').isEnabled());
    await clean(p, errs, 'place 409');
    await ctx.close();
  }
}

if (want.has('touch')) {
  const { ctx, p, errs } = await open(PHONE, { game: FIX.place });
  const cdp = await ctx.newCDPSession(p);
  const W = await water(p);
  const from = await dockPt(p, 0);
  const finger = { x: W.left + 1.5 * W.cell, y: W.top + 4.6 * W.cell };
  const sy0 = await p.evaluate(() => window.scrollY);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from.x, y: from.y, id: 1 }] });
  const steps = 16;
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x + (finger.x - from.x) * i / steps, y: from.y + (finger.y - from.y) * i / steps, id: 1 }] });
    await p.waitForTimeout(16);
  }
  await p.waitForTimeout(120);
  const g = await p.evaluate(() => { const n = document.querySelector('.sb-ghost'); if (!n) { return null; } const r = n.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, on: n.classList.contains('is-on') }; });
  check('touch drag: ghost follows the finger and sits above it', !!g && g.on && g.bottom < finger.y, { g, finger });
  await shot(p, 'sea-place-touch-drag-390-dark');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await p.waitForTimeout(400);
  const s = await shipAt(p, 0);
  check('touch drag: ship lands one cell row above the finger (Б4)', s && s.r === 3 && s.c === 1 && s.dir === 'h', s);
  check('touch drag: the page did not scroll', (await p.evaluate(() => window.scrollY)) === sy0);
  const pt = await shipPt(p, 0);
  await p.touchscreen.tap(pt.x, pt.y);
  await p.waitForTimeout(300);
  check('touch tap: rotates the ship', (await shipAt(p, 0)).dir === 'v');
  await p.locator('.sb-dk[data-k="6"]').tap();
  await p.waitForTimeout(300);
  check('touch tap on a yard ship: placed somewhere valid', !!(await shipAt(p, 6)));
  await clean(p, errs, 'touch');
  await ctx.close();
}

if (want.has('toss')) {
  {
    const g = () => { const s = FIX.place(); s.pl(7).ready = true; return s; };
    const { ctx, p, errs, srv } = await open(PHONE, { game: g });
    srv.game.startBattle(20);
    await p.waitForTimeout(2600);
    check('toss: coin dialog after the placement, «Жребий»', await vis(p, '.sb-toss[role="dialog"]') && (await txt(p, '.sb-toss-t')) === 'Жребий');
    await shot(p, 'sea-toss-spin-390-dark');
    await p.waitForTimeout(1400);
    check('toss: lands on Аня, «Первый выстрел — Аня»', await has(p, '.sb-toss', 'is-landed') && (await txt(p, '.sb-toss-r')) === 'Первый выстрел — Аня' && (await p.locator('.sb-toss-r').getAttribute('data-seat')) === '1');
    await shot(p, 'sea-toss-landed-390-dark');
    await p.waitForTimeout(2600);
    check('toss: closes by itself', await count(p, '.sb-toss') === 0);
    check('toss: remembered for this room', (await p.evaluate(() => localStorage.getItem('sb-toss-12'))) === '1');
    check('toss: then the opponent shoots, my board is big', (await txt(p, '.sb-ban-t')) === 'Стреляет Аня' && await has(p, '.sb-bd[data-side="a"]', 'is-big'));
    await p.reload({ waitUntil: 'load' });
    await p.waitForTimeout(900);
    check('toss: not shown again after reopening', await count(p, '.sb-toss') === 0);
    await clean(p, errs, 'toss');
    await ctx.close();
  }
  {
    const g = () => { const s = FIX.place(); s.pl(20).ready = true; return s; };
    const { ctx, p, errs } = await open(PHONE, { game: g, first: 7 });
    await p.locator('.sb-bar [data-act="random"]').tap();
    await p.waitForTimeout(700);
    await p.locator('.sb-bar [data-act="ready"]').tap();
    await p.waitForTimeout(600);
    check('toss after my «Готов»: coin shows', await vis(p, '.sb-toss'));
    await p.locator('.sb-toss-go').tap();
    await p.waitForTimeout(400);
    check('toss: «К бою» closes it, my shot first', await count(p, '.sb-toss') === 0 && (await txt(p, '.sb-ban-t')) === 'Ваш выстрел' && (await p.locator('.sb-bd[data-side="b"]').getAttribute('data-mode')) === 'hunt');
    await clean(p, errs, 'toss 2');
    await ctx.close();
  }
}

if (want.has('battle')) {
  {
    const { ctx, p, errs, log, srv } = await open(PHONE, { game: () => FIX.battle(7), local: { 'sb-toss-12': '1' } });
    check('my turn: «Ваш выстрел», ring in seconds', (await txt(p, '.sb-ban-t')) === 'Ваш выстрел' && /^\d{1,2}$/.test(await txt(p, '.sb-ring-t')) && (await p.locator('.sb-ban').getAttribute('data-tone')) === 'me');
    check('my turn: opponent board big and aimable, mine is the mini map', await has(p, '.sb-bd[data-side="b"]', 'is-big') && (await p.locator('.sb-bd[data-side="b"]').getAttribute('data-mode')) === 'hunt' && await has(p, '.sb-bd[data-side="a"]', 'is-mini') && await count(p, '.sb-bd[data-side="b"] .sb-c.is-can') === 100 - (await p.evaluate(() => [...document.querySelectorAll('.sb-bd[data-side="b"] .sb-c')].filter(n => n.getAttribute('data-s') !== '.').length)));
    check('my turn: sonar sweep only on the aimed board', await vis(p, '.sb-bd[data-side="b"] .sb-sweep') && !(await vis(p, '.sb-bd[data-side="a"] .sb-sweep')));
    check('my turn: my own ships drawn on the mini map, opponent shows only the sunk ones', await count(p, '.sb-bd[data-side="a"] .sb-ship') === 10 && await count(p, '.sb-bd[data-side="b"] .sb-ship') === 2 && await count(p, '.sb-bd[data-side="b"] .sb-ship.is-sunk') === 2);
    check('my turn: board marks — miss, hit, sunk, opened around', (await cellS(p, 'b', 55)) === 'o' && (await cellS(p, 'b', 19)) === 'x' && (await cellS(p, 'b', 6)) === 's' && (await cellS(p, 'b', 5)) === 'a');
    check('my turn: cells have readable names', (await p.locator(cell('b', 55)).getAttribute('aria-label')) === 'Е6, мимо' && (await p.locator(cell('b', 0)).getAttribute('aria-label')) === 'А1');
    check('my turn: chips with ship silhouettes, hits and the turn ring', await count(p, '.sb-score .sb-pc:first-child .sb-pip') === 10 && await count(p, '.sb-score .sb-pc:last-child .sb-pip.is-dead') === 2 && await has(p, '.sb-score .sb-pc:first-child', 'is-turn') && (await txt(p, '.sb-score .sb-pc:first-child .sb-pc-l')) === 'попаданий 4 из 8');
    check('my turn: feed of the last 3 shots and «Сдаться»', await count(p, '.sb-fd') === 3 && (await txt(p, '.sb-feed-t')) === 'Последние выстрелы' && (await txt(p, '.sb-quit[data-act="give"]')) === 'Сдаться');
    const small = await smallTargets(p);
    check('my turn: touch targets ≥ 44 px (board cells aside)', small.length === 0, small);
    await shot(p, 'sea-battle-my-turn-390-dark');
    const before = acts(log).length;
    await p.locator(cell('b', 55)).tap({ force: true });
    await p.waitForTimeout(300);
    check('my turn: tapping an opened cell sends nothing', acts(log).length === before);
    await p.locator(cell('b', 29)).tap();
    await p.waitForTimeout(160);
    const fx1 = await fxLog(p);
    check('shot: lock-on brackets right away', fx1.some(f => f.kind === 'sb-x-lock' && f.side === 'b' && f.r === '2' && f.c === '9'), fx1);
    await p.waitForTimeout(260);
    const s1 = acts(log).filter(x => x.act === 'shoot');
    check('shot: sends {act:"shoot", cell:29}', s1.length === 1 && s1[0].cell === 29 && s1[0].init === INIT && s1[0].game === GAME, s1);
    await shot(p, 'sea-battle-hit-fx-390-dark');
    const fx2 = await fxLog(p);
    check('hit: flash, 6 sparks and smoke on К3', fx2.some(f => f.kind === 'sb-x-hit' && f.side === 'b' && f.kids === 9), fx2);
    check('hit: cell burns, still my shot, board stays', (await cellS(p, 'b', 29)) === 'x' && (await txt(p, '.sb-ban-t')) === 'Ваш выстрел' && await has(p, '.sb-bd[data-side="b"]', 'is-big'));
    check('hit: feed shows «Вы К3 попал» on top', (await txt(p, '.sb-fd:first-child .sb-fd-w')) === 'Вы' && (await txt(p, '.sb-fd:first-child .sb-fd-c')) === 'К3' && (await txt(p, '.sb-fd:first-child .sb-fd-r')) === 'попал');
    check('hit: haptic medium', (await tgCalls(p)).includes('haptic.impact:medium'));
    await p.waitForTimeout(600);
    await p.locator(cell('b', 21)).tap();
    await p.waitForTimeout(700);
    const fx3 = await fxLog(p);
    check('sunk: wave from the ship, Б3 marked sunk', fx3.some(f => f.kind === 'sb-x-sunk' && f.kids === 10) && (await cellS(p, 'b', 21)) === 's', fx3.slice(-3));
    const around = await p.evaluate(() => [10, 11, 12, 20, 22, 30, 31, 32].map(i => { const n = document.querySelector(`.sb-bd[data-side="b"] .sb-c[data-i="${i}"]`); return n.getAttribute('data-s') + (n.classList.contains('is-new') ? '+' : '') + (n.style.getPropertyValue('--d') || ''); }));
    check('sunk: cells around open in a wave', around.filter(x => x.startsWith('a+')).length >= 4 && around.every(x => x[0] === 'a' || x[0] === 's' || x[0] === 'o' || x[0] === 'x'), around);
    check('sunk: the wreck appears on the opponent board, a pip goes dark', await count(p, '.sb-bd[data-side="b"] .sb-ship.is-sunk') === 3 && await count(p, '.sb-bd[data-side="b"] .sb-ship.is-new') === 1 && await count(p, '.sb-score .sb-pc:last-child .sb-pip.is-dead') === 3);
    check('sunk: success haptic for my sink', (await tgCalls(p)).includes('haptic.notify:success'));
    await shot(p, 'sea-battle-sunk-fx-390-dark');
    await p.waitForTimeout(1200);
    await p.locator(cell('b', 77)).tap();
    await p.waitForTimeout(450);
    const fx4 = await fxLog(p);
    check('miss: ripples and a drop on З8', fx4.some(f => f.kind === 'sb-x-miss' && f.side === 'b' && f.kids === 4), fx4.slice(-3));
    check('miss: the result stays on the big board for a moment', await has(p, '.sb-bd[data-side="b"]', 'is-big') && (await cellS(p, 'b', 77)) === 'o');
    await p.waitForTimeout(1600);
    check('miss: then my board becomes big, «Стреляет Аня»', await has(p, '.sb-bd[data-side="a"]', 'is-big') && await has(p, '.sb-bd[data-side="b"]', 'is-mini') && (await txt(p, '.sb-ban-t')) === 'Стреляет Аня');
    await clean(p, errs, 'battle my turn');
    await ctx.close();
  }
  {
    const { ctx, p, errs, log, srv } = await open(PHONE, { game: () => FIX.battle(20), local: { 'sb-toss-12': '1' } });
    check('their turn: «Стреляет Аня» in her colour, my board big and not clickable', (await txt(p, '.sb-ban-t')) === 'Стреляет Аня' && (await p.locator('.sb-ban').getAttribute('data-tone')) === 'them' && (await p.locator('.sb-bd[data-side="a"]').getAttribute('data-mode')) === 'own' && await count(p, '.sb-c.is-can') === 0);
    check('their turn: my ships with hits and the sunk one', await count(p, '.sb-bd[data-side="a"] .sb-ship') === 10 && (await cellS(p, 'a', 22)) === 'x' && (await cellS(p, 'a', 7)) === 's');
    check('their turn: the mini map has a peek button', await vis(p, '.sb-bd[data-side="b"] .sb-peek') && (await p.locator('.sb-bd[data-side="b"] .sb-peek').getAttribute('aria-label')) === 'Показать поле соперника');
    await shot(p, 'sea-battle-their-turn-390-dark');
    const n0 = acts(log).length;
    await p.locator(cell('a', 50)).tap({ force: true });
    await p.waitForTimeout(200);
    check('their turn: tapping my board sends nothing', acts(log).length === n0);
    srv.game.shoot(20, 64);
    await p.waitForTimeout(2600);
    const fx = await fxLog(p);
    check('their shot: sunk animation on my board at Д7', fx.some(f => f.kind === 'sb-x-sunk' && f.side === 'a' && f.r === '6' && f.c === '4'), fx);
    check('their shot: cell marked, error haptic for losing a ship', (await cellS(p, 'a', 64)) === 's' && (await tgCalls(p)).includes('haptic.notify:error'));
    srv.game.shoot(20, 13, true);
    await p.waitForTimeout(2600);
    check('bot shot for the opponent: feed says «за просрочку»', (await txt(p, '.sb-fd:first-child .sb-fd-a')) === 'за просрочку' && (await txt(p, '.sb-fd:first-child .sb-fd-w')) === 'Аня');
    await p.waitForTimeout(1600);
    check('their miss: my turn now, opponent board big, ping haptic', (await txt(p, '.sb-ban-t')) === 'Ваш выстрел' && await has(p, '.sb-bd[data-side="b"]', 'is-big') && (await tgCalls(p)).includes('haptic.impact:rigid'));
    await p.locator('.sb-bd[data-side="a"] .sb-peek').tap();
    await p.waitForTimeout(800);
    check('peek on my turn: own board big for a look, nothing aimable', await has(p, '.sb-bd[data-side="a"]', 'is-big') && await count(p, '.sb-c.is-can') === 0 && (await p.locator('.sb-bd[data-side="b"] .sb-peek').getAttribute('aria-label')) === 'Показать поле соперника');
    await p.locator('.sb-bd[data-side="b"] .sb-peek').tap();
    await p.waitForTimeout(800);
    check('peek back: aim again', await has(p, '.sb-bd[data-side="b"]', 'is-big') && await count(p, '.sb-c.is-can') > 50);
    await clean(p, errs, 'battle their turn');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open(PHONE, { game: () => FIX.battle(7), local: { 'sb-toss-12': '1' } });
    await p.locator(cell('b', 0)).focus();
    await p.keyboard.press('ArrowRight');
    await p.keyboard.press('ArrowDown');
    const f = await p.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-i'));
    check('keyboard: arrows move the focus across the aimed board', f === '11', f);
    await ctx.close();
  }
}

if (want.has('late')) {
  const g = () => { const s = FIX.battle(7); s.pl(7).late = 1; s.log.push({ n: ++s.seq, by: 7, cell: 98, res: 'miss', auto: true }); s.cells[20][98] = 'o'; s.pl(20).late = 0; return s; };
  const { ctx, p, errs } = await open(PHONE, { game: g, local: { 'sb-toss-12': '1' } });
  check('late: warning «ещё 2 пропуска подряд — поражение»', await vis(p, '.sb-late') && (await txt(p, '.sb-late')) === 'Бот выстрелил за вас. Ещё 2 пропуска подряд — поражение');
  check('late: my chip says «пропусков: 1 из 3» in warning colour', (await txt(p, '.sb-score .sb-pc:first-child .sb-pc-l')) === 'пропусков: 1 из 3' && (await p.locator('.sb-score .sb-pc:first-child .sb-pc-l').getAttribute('data-tone')) === 'late');
  check('late: bot shot in the feed «за просрочку»', (await txt(p, '.sb-fd:first-child .sb-fd-a')) === 'за просрочку');
  await shot(p, 'sea-battle-late-390-dark');
  await clean(p, errs, 'late');
  await ctx.close();
}

if (want.has('watch')) {
  const { ctx, p, errs, log, srv } = await open(PHONE, { game: () => FIX.battle(7), uid: 99, viewer: null, local: { 'sb-toss-12': '1' } });
  check('spectator: «Стреляет Петя» in seat 0 colour, «Вы смотрите партию»', (await txt(p, '.sb-ban-t')) === 'Стреляет Петя' && (await p.locator('.sb-ban').getAttribute('data-tone')) === 'seat0' && (await txt(p, '.sb-ban-s')) === 'Вы смотрите партию');
  check('spectator: both chips, the board under fire is big, nothing aimable, no «Сдаться»', await count(p, '.sb-score .sb-pc:not([hidden])') === 2 && await has(p, '.sb-bd[data-side="b"]', 'is-big') && await count(p, '.sb-c.is-can') === 0 && !(await vis(p, '.sb-quit')));
  const sunkA = srv.game.shipsOf(7).length, sunkB = srv.game.shipsOf(20).length;
  const shipsA = await count(p, '.sb-bd[data-side="a"] .sb-ship'), shipsB = await count(p, '.sb-bd[data-side="b"] .sb-ship');
  check('spectator: hidden ships stay hidden, only sunk ones', shipsA === sunkA && shipsB === sunkB && sunkB === 2 && await count(p, '.sb-ship:not(.is-sunk)') === 0, { shipsA, shipsB, sunkA, sunkB });
  check('spectator: board captions name the players', (await txt(p, '.sb-bd[data-side="b"] .sb-bd-t')) === 'Аня' && (await txt(p, '.sb-bd[data-side="a"] .sb-bd-t')) === 'Петя');
  await shot(p, 'sea-battle-spectator-390-dark');
  srv.game.shoot(7, 77);
  await p.waitForTimeout(4600);
  check('spectator: after a miss the other board comes up, «Стреляет Аня» in seat 1 colour', (await txt(p, '.sb-ban-t')) === 'Стреляет Аня' && (await p.locator('.sb-ban').getAttribute('data-tone')) === 'seat1' && await has(p, '.sb-bd[data-side="a"]', 'is-big'));
  await clean(p, errs, 'spectator');
  await ctx.close();
}

if (want.has('wide')) {
  const { ctx, p, errs } = await open({ viewport: { width: 600, height: 900 }, deviceScaleFactor: 2 }, { game: () => FIX.battle(7), local: { 'sb-toss-12': '1' } });
  const g = await p.evaluate(() => [...document.querySelectorAll('.sb-bd')].map(n => { const r = n.getBoundingClientRect(); return { top: Math.round(r.top), left: Math.round(r.left), w: Math.round(r.width), half: n.classList.contains('is-half') }; }));
  check('600 px: both boards side by side with labels', g.length === 2 && g.every(x => x.half) && g[0].top === g[1].top && g[0].left < g[1].left && await has(p, '.sb-bd[data-side="b"]', 'has-lab'), g);
  check('600 px: still aimable on my turn', await count(p, '.sb-bd[data-side="b"] .sb-c.is-can') > 50);
  const o = await noOverflow(p);
  check('600 px: no horizontal overflow', o.sw <= o.iw && o.bad.length === 0, o);
  await shot(p, 'sea-battle-600-dark');
  await clean(p, errs, 'wide');
  await ctx.close();
}

if (want.has('done')) {
  const cases = [
    ['won', () => FIX.wonFleet(), 7, 'Победа', 'Флот соперника потоплен', 'won'],
    ['lost', () => FIX.lostFleet(), 7, 'Поражение', 'Ваш флот потоплен', 'lost'],
    ['late-won', () => FIX.battle(7).end(7, 'late'), 7, 'Победа', 'Соперник пропустил 3 хода подряд', 'won'],
    ['late-lost', () => FIX.battle(20).end(20, 'late'), 7, 'Поражение', 'Вы пропустили 3 хода подряд', 'lost'],
    ['gave-won', () => FIX.battle(7).end(7, 'gave'), 7, 'Победа', 'Соперник сдался', 'won'],
    ['gave-lost', () => FIX.battle(7).end(20, 'gave'), 7, 'Поражение', 'Вы сдались', 'lost'],
    ['idle', () => FIX.battle(7).end(0, 'idle'), 7, 'Без победителя', 'Оба игрока перестали стрелять — партия остановлена', 'draw'],
    ['lobby', () => new Sea({ phase: 'lobby', players: [7] }).end(0, 'lobby'), 7, 'Комната закрыта', 'Никто не сел за стол за 15 минут. Новую комнату создаёт команда «морской бой» в чате группы.', 'closed'],
    ['host', () => new Sea({ phase: 'lobby', players: [7] }).end(0, 'host'), 7, 'Комната закрыта', 'Создатель закрыл комнату. Новую комнату создаёт команда «морской бой» в чате группы.', 'closed'],
    ['watch', () => FIX.wonFleet(), 99, 'Победа: Петя', 'Аня: весь флот потоплен', 'watch'],
    ['watch-gave', () => FIX.battle(7).end(20, 'gave'), 99, 'Победа: Аня', 'Петя: сдача', 'watch']
  ];
  for (const [name, game, uid, title, sub, res] of cases) {
    const { ctx, p, errs, log } = await open(PHONE, { game, uid, viewer: uid === 99 ? null : uid, local: { 'sb-toss-12': '1' } });
    check(`done ${name}: «${title}» / «${sub}»`, (await txt(p, '.sb-hero-t')) === title && (await txt(p, '.sb-hero-s')) === sub && (await p.locator('.sb-hero').getAttribute('data-res')) === res, [await txt(p, '.sb-hero-t'), await txt(p, '.sb-hero-s')]);
    const boards = !['lobby', 'host'].includes(name);
    if (boards) {
      check(`done ${name}: both fleets revealed side by side with accuracy`, await count(p, '.sb-bd.is-half') === 2 && await count(p, '.sb-bd[data-side="a"] .sb-ship') === 10 && await count(p, '.sb-bd[data-side="b"] .sb-ship') === 10 && /^меткость \d+%, \d+ выстрел/.test(await txt(p, '.sb-bd[data-side="a"] .sb-bd-stat')));
    } else {
      check(`done ${name}: no boards`, !(await vis(p, '.sb-stage')));
    }
    check(`done ${name}: no timer, no «Сдаться», no chat, «Закрыть» in the dock`, !(await vis(p, '.sb-ban')) && !(await vis(p, '.sb-quit')) && !(await vis(p, '.sb-chat-btn')) && (await txt(p, '.sb-bar [data-act="close"]')) === 'Закрыть');
    const n0 = log.length;
    await p.waitForTimeout(2600);
    check(`done ${name}: polling stopped`, log.length === n0, log.length - n0);
    if (['won', 'lost', 'idle', 'lobby', 'watch'].includes(name)) { await shot(p, `sea-done-${name}-390-dark`); }
    await clean(p, errs, 'done ' + name);
    await ctx.close();
  }
  {
    const { ctx, p, errs, srv } = await open(PHONE, { game: FIX.lastShip, local: { 'sb-toss-12': '1' } });
    await p.locator(cell('b', 99)).tap();
    await p.waitForTimeout(900);
    check('final shot: «Победа» with the last ship sinking', (await txt(p, '.sb-hero-t')) === 'Победа' && await count(p, '.sb-bd[data-side="b"] .sb-ship.is-new') === 1 && (await tgCalls(p)).includes('haptic.notify:success'));
    await shot(p, 'sea-done-final-shot-390-dark');
    await clean(p, errs, 'final shot');
    await ctx.close();
  }
  {
    const { ctx, p, errs, srv } = await open(PHONE, { game: FIX.myLastShip, local: { 'sb-toss-12': '1' } });
    srv.game.shoot(20, 64);
    await p.waitForTimeout(2600);
    check('lost by a poll: «Поражение», opponent survivors surface', (await txt(p, '.sb-hero-t')) === 'Поражение' && await count(p, '.sb-bd[data-side="b"] .sb-ship.is-reveal') >= 1);
    await clean(p, errs, 'lost by poll');
    await ctx.close();
  }
}

if (want.has('leave')) {
  const { ctx, p, errs, log } = await open(PHONE, { game: () => FIX.battle(20), local: { 'sb-toss-12': '1' } });
  await p.locator('.sb-quit').tap();
  await p.waitForTimeout(400);
  check('give up: in-app dialog «Сдаться?» explains the result', await vis(p, '.sb-dlg [role="alertdialog"]') && (await txt(p, '.sb-dlg-t')) === 'Сдаться?' && (await txt(p, '.sb-dlg-s')) === 'Партия закончится, победа достанется сопернику.' && (await txt(p, '.sb-dlg [data-act="yes"]')) === 'Сдаться');
  await shot(p, 'sea-dialog-give-390-dark');
  await p.locator('.sb-dlg [data-act="no"]').tap();
  await p.waitForTimeout(200);
  check('give up: «Отмена» closes, nothing sent', !(await vis(p, '.sb-dlg')) && acts(log).length === 0);
  await p.locator('.sb-quit').tap();
  await p.waitForTimeout(300);
  await p.keyboard.press('Tab');
  const f = await p.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-act'));
  check('give up: Tab stays inside the dialog', f === 'yes', f);
  await p.locator('.sb-dlg [data-act="yes"]').tap();
  await p.waitForTimeout(700);
  check('give up: sends {act:"leave"}, «Поражение» / «Вы сдались»', acts(log).length === 1 && acts(log)[0].act === 'leave' && (await txt(p, '.sb-hero-t')) === 'Поражение' && (await txt(p, '.sb-hero-s')) === 'Вы сдались');
  await clean(p, errs, 'leave');
  await ctx.close();
}

if (want.has('errors')) {
  for (const [status, title] of [[403, 'Откройте комнату заново'], [404, 'Комнаты больше нет']]) {
    const { ctx, p, errs, log } = await open(PHONE, { status, quietNet: true });
    check(`${status}: screen «${title}» with «Закрыть»`, (await txt(p, '.sb-screen-t')) === title && await vis(p, '.sb-screen .sb-btn'));
    const n0 = log.length;
    await p.waitForTimeout(2500);
    check(`${status}: no more polling`, log.length === n0, log.length - n0);
    await shot(p, `sea-error-${status}-390-dark`);
    await clean(p, errs, 'error ' + status);
    await ctx.close();
  }
  for (const [code, text, game] of [['turn', 'Сейчас стреляет соперник', () => FIX.battle(7)], ['cell', 'Сюда уже стреляли', () => FIX.battle(7)], ['over', 'Партия уже закончилась', () => FIX.battle(7)]]) {
    const { ctx, p, errs, log, srv } = await open(PHONE, { game, quietNet: true, local: { 'sb-toss-12': '1' }, act: (body, s) => {
      if (code === 'turn') { s.game.turn = 20; s.game.bump(); }
      if (code === 'over') { s.game.end(20, 'late'); }
      return errBody(s, code, body);
    } });
    await p.locator(cell('b', 77)).tap();
    await p.waitForTimeout(500);
    check(`409 ${code}: toast «${text}», state from the answer applied, error haptic`, (await txt(p, '.sb-toast')) === text && await has(p, '.sb-toast', 'is-on') && (await tgCalls(p)).includes('haptic.notify:error') && (code !== 'turn' || (await txt(p, '.sb-ban-t')) === 'Стреляет Аня') && (code !== 'over' || (await txt(p, '.sb-hero-t')) === 'Поражение'));
    if (code === 'turn') { await shot(p, 'sea-error-409-toast-390-dark'); }
    await clean(p, errs, '409 ' + code);
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open(PHONE, { game: FIX.lobbyHost, uid: 20, viewer: null, act: () => ({ status: 429, body: { ok: false, error: 'rate' } }), quietNet: true });
    await p.locator('.sb-bar [data-act="join"]').tap();
    await p.waitForTimeout(400);
    check('429 on join: toast «Слишком часто…», button usable again', (await txt(p, '.sb-toast')).startsWith('Слишком часто') && await p.locator('.sb-bar [data-act="join"]').isEnabled());
    await clean(p, errs, '429');
    await ctx.close();
  }
  {
    const { ctx, p, errs, log, srv } = await open(PHONE, { game: () => FIX.battle(7), quietNet: true, local: { 'sb-toss-12': '1' } });
    srv.abort = true;
    await p.locator(cell('b', 77)).tap();
    await p.waitForTimeout(500);
    check('network on a shot: toast «Не получилось…», still my turn', (await txt(p, '.sb-toast')).startsWith('Не получилось') && (await txt(p, '.sb-ban-t')) === 'Ваш выстрел' && await count(p, '.sb-c.is-can') > 50);
    await p.waitForTimeout(7500);
    check('network: «Нет связи» pill after repeated failures, page kept', await has(p, '.sb-net', 'is-on') && await vis(p, '.sb-stage') && polls(log).length >= 3);
    srv.abort = false;
    await p.waitForTimeout(9000);
    check('network: pill hides once the server answers again', !(await has(p, '.sb-net', 'is-on')));
    await clean(p, errs, 'network');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open(PHONE, { abort: true, quietNet: true, noWait: true, settle: 4000 });
    check('network on first load: radar skeleton + «Нет связи» pill', await has(p, '#sb', 'is-skel') && await count(p, '.sb-sk-scope') === 1 && await vis(p, '.sb-net'));
    await shot(p, 'sea-loading-offline-390-dark');
    await clean(p, errs, 'network first');
    await ctx.close();
  }
}

if (want.has('notg')) {
  {
    const { ctx, p, errs, log } = await open(PHONE, { noTg: true, noWait: true, settle: 600 });
    check('no Telegram: «Откройте комнату в Telegram», no requests, no close button', (await txt(p, '.sb-screen-t')) === 'Откройте комнату в Telegram' && log.length === 0 && await count(p, '.sb-screen .sb-btn') === 0);
    await shot(p, 'sea-error-outside-390-dark');
    await clean(p, errs, 'no telegram');
    await ctx.close();
  }
  {
    const { ctx, p, errs, log } = await open(PHONE, { init: '', scheme: 'light', noWait: true, settle: 600 });
    check('empty initData: same screen, light scheme kept, no requests', (await txt(p, '.sb-screen-t')) === 'Откройте комнату в Telegram' && log.length === 0 && await p.evaluate(() => document.documentElement.getAttribute('data-scheme')) === 'light');
    await shot(p, 'sea-error-outside-390-light');
    await clean(p, errs, 'no initData');
    await ctx.close();
  }
  {
    const { ctx, p, errs, log } = await open(PHONE, { start: 'sbx', q: '&tgWebAppStartParam=sb' + GAME, noWait: true, settle: 600 });
    check('bad room key: «Комнаты больше нет», no requests', (await txt(p, '.sb-screen-t')) === 'Комнаты больше нет' && log.length === 0);
    await ctx.close();
  }
}

if (want.has('poll')) {
  const { ctx, p, errs, log, srv } = await open(PHONE, { game: () => FIX.battle(20), local: { 'sb-toss-12': '1' } });
  const t1 = await txt(p, '.sb-ring-t');
  await p.waitForTimeout(1300);
  const t2 = await txt(p, '.sb-ring-t');
  check('timer ticks locally', t1 !== t2, [t1, t2]);
  const n0 = polls(log).length;
  await p.waitForTimeout(4300);
  const n1 = polls(log).length - n0;
  check('polls every 2 s while visible', n1 >= 2 && n1 <= 3, n1);
  const lp = polls(log)[polls(log).length - 1];
  check('polls carry init, game and the last chat id', lp.init === INIT && lp.game === GAME && typeof lp.chat === 'number', lp);
  await p.locator('.sb-bd[data-side="a"] .sb-water').evaluate(n => { n.dataset.mark = 'x'; });
  await p.waitForTimeout(2300);
  check('same rev: board nodes kept', (await p.locator('.sb-bd[data-side="a"] .sb-water').evaluate(n => n.dataset.mark)) === 'x');
  await p.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const h0 = polls(log).length;
  await p.waitForTimeout(4500);
  check('no polling while hidden', polls(log).length - h0 <= 1, polls(log).length - h0);
  const h1 = polls(log).length;
  srv.game.shoot(20, 50);
  await p.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await p.waitForTimeout(400);
  check('visible again: polls at once and shows the new shot', polls(log).length - h1 === 1 && (await cellS(p, 'a', 50)) === 'o', polls(log).length - h1);
  const h2 = polls(log).length;
  await p.evaluate(() => window.__tgEv && window.__tgEv.activated && window.__tgEv.activated());
  await p.waitForTimeout(300);
  check('Telegram «activated» polls at once', polls(log).length - h2 === 1);
  srv.raw = { ...srv.game.view(7), rev: 1, turn: 20 };
  await p.waitForTimeout(2300);
  check('older rev ignored', (await txt(p, '.sb-ban-t')) === 'Ваш выстрел');
  srv.raw = null;
  await clean(p, errs, 'poll');
  await ctx.close();
}

if (want.has('photos')) {
  const { ctx, p, errs, log, srv } = await open(PHONE, { game: FIX.lobbyHost, photos: { 7: 'https://t.me/i/userpic/320/petya.jpg', 20: 'https://maknemy.com/img/u/20.jpg', 44: 'javascript:alert(1)' }, clock: true, settle: 900 });
  const ph = log.filter(x => x.photos === true);
  check('photos: asked once with initData and game, no chat field', ph.length === 1 && ph[0].init === INIT && ph[0].game === GAME && ph[0].chat === undefined, ph);
  await p.waitForTimeout(400);
  check('photos: host photo on the radar blip', await count(p, '.sb-blip.is-host .sb-ava.has-img img') === 1);
  await shot(p, 'sea-lobby-photo-390-dark');
  srv.game.players.push({ id: 20, name: 'Аня', username: null, ready: false, late: 0, afloat: 10, shots: 0, hits: 0 });
  srv.game.phase = 'place';
  srv.game.due = Date.now() + 90000;
  srv.game.bump();
  await p.clock.fastForward(2500);
  await p.waitForTimeout(300);
  check('photos: not re-asked at once when the opponent sits (rate limit)', log.filter(x => x.photos === true).length === 1);
  await p.clock.fastForward(41000);
  await p.waitForTimeout(600);
  check('photos: asked again later for the new player', log.filter(x => x.photos === true).length === 2);
  await p.waitForTimeout(300);
  check('photos: both chips show photos', await count(p, '.sb-score .sb-ava.has-img img') === 2);
  const n = log.filter(x => x.photos === true).length;
  await p.clock.fastForward(60000);
  await p.waitForTimeout(400);
  check('photos: not asked again for the same pair', log.filter(x => x.photos === true).length === n);
  await clean(p, errs, 'photos');
  await ctx.close();
}

if (want.has('chat')) {
  const KEY = 'sb-chat-' + GAME;
  const bubbles = p => p.evaluate(() => [...document.querySelectorAll('.sb-chat-list .sb-msg')].map(n => ({ id: +n.dataset.id, seat: n.dataset.seat, mine: n.classList.contains('is-mine'), join: n.classList.contains('is-join'), name: (n.querySelector('.sb-msg-nm') || {}).textContent || '', tag: (n.querySelector('.sb-msg-k') || {}).textContent || '', color: n.querySelector('.sb-msg-nm') ? getComputedStyle(n.querySelector('.sb-msg-nm')).color : '', text: n.querySelector('.sb-msg-t').firstChild.textContent, at: n.querySelector('.sb-msg-at').textContent })));
  const chatOpen = p => p.evaluate(() => { const c = document.querySelector('.sb-chat'); return !!c && !c.hidden && getComputedStyle(c).display !== 'none'; });
  const says = log => log.filter(x => typeof x.say === 'string');
  const atEnd = p => p.evaluate(() => { const l = document.querySelector('.sb-chat-list'); return l.scrollHeight - l.scrollTop - l.clientHeight < 41; });
  const geo = p => p.evaluate(() => {
    const r = s => { const n = document.querySelector(s); if (!n || n.hidden || !n.getClientRects().length) { return null; } const b = n.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right }; };
    return { ih: innerHeight, iw: innerWidth, sw: document.documentElement.scrollWidth, chat: r('.sb-chat'), dock: r('.sb-dock'), form: r('.sb-chat-form'), x: r('.sb-chat-x') };
  });
  {
    const seed = () => [msg(20, 'Удачи, капитан!', 120000), msg(99, '<b>жирный</b><img src=x>', 90000), msg(7, 'И тебе', 60000), msg(20, 'Ну держись', 30000)];
    const { ctx, p, errs, log, srv } = await open(PHONE, { game: () => FIX.battle(20), chat: seed, quietNet: true, local: { 'sb-toss-12': '1', [KEY]: String(MID + 1) } });
    check('chat: first request asks the chat from 0', polls(log)[0] && polls(log)[0].chat === 0, polls(log)[0]);
    const badge0 = { n: await txt(p, '.sb-chat-btn .sb-badge'), label: await p.locator('.sb-chat-btn').getAttribute('aria-label'), seen: await p.evaluate(k => localStorage.getItem(k), KEY), ids: srv.chat.map(m => m.id + ':' + m.from) };
    check('chat: badge counts 2 unread (own message not counted)', badge0.n === '2' && badge0.label === 'Чат комнаты, 2 новых', badge0);
    await p.locator('.sb-chat-btn').tap();
    await p.waitForTimeout(400);
    check('chat: sheet opens with the title and the shot clock', await chatOpen(p) && (await txt(p, '.sb-chat-t')) === 'Чат комнаты' && (await txt(p, '.sb-chat-clock-t')) === 'Стреляет Аня' && /^\d:\d\d$/.test(await txt(p, '.sb-chat-time')) && (await p.locator('.sb-chat-btn').getAttribute('aria-expanded')) === 'true');
    const b0 = await bubbles(p);
    const S1 = await p.evaluate(() => { const d = document.createElement('span'); d.style.color = 'var(--s1)'; document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; });
    const S9 = await p.evaluate(() => { const d = document.createElement('span'); d.style.color = 'var(--s9)'; document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; });
    check('chat: 4 messages, mine on the right, opponent in seat 1 colour, spectator neutral with «зритель»', b0.length === 4 && b0[2].mine && !b0[0].mine && b0[0].name === 'Аня' && b0[0].color === S1 && b0[1].tag === 'зритель' && b0[1].color === S9 && /^\d\d:\d\d$/.test(b0[0].at), { b0, S1, S9 });
    check('chat: markup stays plain text', b0[1].text === '<b>жирный</b><img src=x>' && await count(p, '.sb-chat-list b') === 0 && await count(p, '.sb-chat-list img[src="x"]') === 0);
    check('chat: badge gone once read, stored per room', !(await vis(p, '.sb-chat-btn .sb-badge')) && (await p.evaluate(k => localStorage.getItem(k), KEY)) === String(srv.chat[3].id));
    check('chat: Telegram back button shown', (await tgCalls(p)).includes('back.show'));
    const inp = await p.locator('.sb-chat-in').evaluate(n => ({ max: n.maxLength, fs: parseFloat(getComputedStyle(n).fontSize), hint: n.getAttribute('enterkeyhint'), ph: n.placeholder }));
    check('chat: input 16px, max 300, «send» key, placeholder', inp.max === 300 && inp.fs >= 16 && inp.hint === 'send' && inp.ph === 'Сообщение', inp);
    check('chat: send disabled while empty', await p.locator('.sb-chat-send').isDisabled());
    const g0 = await geo(p);
    check('chat: sheet above the dock, inside the screen', !!g0.chat && g0.chat.left >= 0 && g0.chat.right <= g0.iw && g0.chat.top >= 0 && (!g0.dock || g0.chat.bottom <= g0.dock.top + 1) && g0.sw <= g0.iw, g0);
    const small = await smallTargets(p);
    check('chat: touch targets ≥ 44 px', small.length === 0, small);
    await shot(p, 'sea-chat-390-dark');
    await p.locator('.sb-chat-in').fill('  Мимо!   Ха-ха  ');
    await p.locator('.sb-chat-in').press('Enter');
    await p.waitForTimeout(500);
    const s0 = says(log)[0];
    check('chat: Enter sends {say, chat:<last id>}', !!s0 && s0.say === 'Мимо! Ха-ха' && s0.chat === srv.chat[3].id && s0.init === INIT && s0.game === GAME && !s0.act && s0.chan === undefined, s0);
    const b1 = await bubbles(p);
    check('chat: my message shows once, input cleared', b1.length === 5 && b1[4].mine && b1[4].text === 'Мимо! Ха-ха' && (await p.locator('.sb-chat-in').inputValue()) === '');
    await p.waitForTimeout(2300);
    check('chat: no duplicates after the next poll', (await bubbles(p)).length === 5);
    srv.chat.push(msg(20, 'Сейчас попаду', 0));
    await p.waitForTimeout(2300);
    check('chat: a message from the poll arrives at the end', (await bubbles(p)).length === 6 && await atEnd(p));
    for (let i = 0; i < 14; i++) { srv.chat.push(msg(i % 2 ? 20 : 99, 'Сообщение ' + (i + 1), 0)); }
    await p.waitForTimeout(2300);
    await p.locator('.sb-chat-list').evaluate(n => { n.scrollTop = 0; });
    await p.waitForTimeout(150);
    srv.chat.push(msg(20, 'Новое снизу', 0));
    await p.waitForTimeout(2300);
    check('chat: scrolled up → «Новые сообщения» pill', await vis(p, '.sb-chat-new') && (await p.locator('.sb-chat-list').evaluate(n => n.scrollTop)) < 10);
    await p.locator('.sb-chat-new').tap();
    await p.waitForTimeout(700);
    check('chat: the pill scrolls to the end and hides', await atEnd(p) && !(await vis(p, '.sb-chat-new')));
    srv.say = () => ({ status: 429, body: { ok: false, error: 'rate' } });
    await p.locator('.sb-chat-in').fill('ещё');
    await p.locator('.sb-chat-send').tap();
    await p.waitForTimeout(400);
    check('chat 429: plain toast, text kept', (await txt(p, '.sb-toast')) === 'Не так быстро — не больше 20 сообщений в минуту' && (await p.locator('.sb-chat-in').inputValue()) === 'ещё');
    srv.say = (body, s) => ({ status: 409, body: { ok: false, error: 'empty', state: view(s, body) } });
    await p.locator('.sb-chat-send').tap();
    await p.waitForTimeout(400);
    check('chat 409 empty: says links are cut', (await txt(p, '.sb-toast')) === 'Пустое сообщение: ссылки чат вырезает');
    srv.say = null;
    await p.evaluate(() => window.__tgBack && window.__tgBack());
    await p.waitForTimeout(200);
    check('chat: Telegram back button closes the sheet and hides itself', !(await chatOpen(p)) && (await tgCalls(p)).filter(x => x === 'back.hide').length >= 2);
    srv.chat.push(msg(20, 'Ты где?', 0));
    await p.waitForTimeout(2300);
    check('chat: closed sheet counts the new message', (await txt(p, '.sb-chat-btn .sb-badge')) === '1');
    await p.locator('.sb-chat-btn').tap();
    await p.locator('.sb-chat-in').focus();
    await p.keyboard.press('Escape');
    await p.waitForTimeout(150);
    check('chat: Esc closes and returns focus to the button', !(await chatOpen(p)) && await p.evaluate(() => document.activeElement && document.activeElement.classList.contains('sb-chat-btn')));
    srv.game.end(7, 'late');
    await p.waitForTimeout(2600);
    check('chat at the end: wiped, button gone, «Переписка стёрта», storage cleared', !(await vis(p, '.sb-chat-btn')) && (await txt(p, '.sb-gone')) === 'Переписка стёрта — после партии чат не хранится' && (await p.evaluate(k => localStorage.getItem(k), KEY)) === null);
    await shot(p, 'sea-chat-wiped-390-dark');
    await clean(p, errs, 'chat');
    await ctx.close();
  }
  {
    const { ctx, p, errs, log } = await open(PHONE, { game: () => FIX.battle(7), uid: 99, viewer: null, chat: () => [msg(7, 'Привет', 5000)], local: { 'sb-toss-12': '1' } });
    await p.locator('.sb-chat-btn').tap();
    await p.waitForTimeout(300);
    await p.locator('.sb-chat-in').fill('Болею за Аню');
    await p.locator('.sb-chat-in').press('Enter');
    await p.waitForTimeout(500);
    const b = await bubbles(p);
    const S0 = await p.evaluate(() => { const d = document.createElement('span'); d.style.color = 'var(--s0)'; document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; });
    check('chat spectator: can write, host nick in seat 0 colour', says(log).length === 1 && b.length === 2 && b[0].color === S0, { b, S0 });
    await clean(p, errs, 'chat spectator');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open(PHONE, { game: () => FIX.battle(7), scheme: 'light', chat: () => [msg(20, 'Удачи!', 120000), msg(99, 'Смотрю', 90000), msg(7, 'Спасибо', 60000)], local: { 'sb-toss-12': '1' } });
    await p.locator('.sb-chat-btn').tap();
    await p.waitForTimeout(400);
    await shot(p, 'sea-chat-390-light');
    await clean(p, errs, 'chat light');
    await ctx.close();
  }
}

if (want.has('widths')) {
  const states = [
    ['lobby', FIX.lobbyHost, 7, {}],
    ['place', FIX.place, 7, { random: true }],
    ['battle', () => FIX.battle(7), 7, {}],
    ['their', () => FIX.battle(20), 7, {}],
    ['done', FIX.wonFleet, 7, {}]
  ];
  for (const w of [320, 360, 390, 430, 600]) {
    for (const [name, game, uid, o] of states) {
      const { ctx, p, errs } = await open({ viewport: { width: w, height: 760 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }, { game, uid, local: { 'sb-toss-12': '1' } });
      if (o.random) { await p.locator('.sb-bar [data-act="random"]').tap(); await p.waitForTimeout(900); }
      const ov = await noOverflow(p);
      check(`${w}px ${name}: no horizontal overflow`, ov.sw <= ov.iw && ov.bad.length === 0, ov);
      const small = await smallTargets(p);
      check(`${w}px ${name}: touch targets ≥ 44 px`, small.length === 0, small);
      if (name === 'battle' || name === 'place') {
        const cs = await p.evaluate(() => { const n = document.querySelector('.sb-bd.is-big, .sb-bd.is-half'); return n ? parseFloat(getComputedStyle(n).getPropertyValue('--cell')) : 0; });
        check(`${w}px ${name}: board cells big enough to aim (≥ 15 px)`, cs >= 15, cs);
      }
      if (w === 320 && (name === 'battle' || name === 'place')) { await shot(p, `sea-${name}-320-dark`); }
      await clean(p, errs, `${w}px ${name}`);
      await ctx.close();
    }
  }
}

if (want.has('light')) {
  for (const [name, game, uid, extra] of [['lobby-host', FIX.lobbyHost, 7], ['place-random', FIX.place, 7, 'random'], ['battle-my-turn', () => FIX.battle(7), 7], ['battle-their-turn', () => FIX.battle(20), 7], ['done-won', FIX.wonFleet, 7], ['done-lost', FIX.lostFleet, 7]]) {
    const { ctx, p, errs } = await open(PHONE, { game, uid, scheme: 'light', local: { 'sb-toss-12': '1' } });
    if (extra === 'random') { await p.locator('.sb-bar [data-act="random"]').tap(); await p.waitForTimeout(900); }
    const calls = await tgCalls(p);
    const bg = await p.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
    check(`light ${name}: data-scheme light, page and Telegram bars #e7eff6`, (await p.evaluate(() => document.documentElement.getAttribute('data-scheme'))) === 'light' && bg === 'rgb(231, 239, 246)' && calls.includes('setHeaderColor:#e7eff6') && calls.includes('setBackgroundColor:#e7eff6'), { bg });
    await shot(p, `sea-${name}-390-light`);
    await clean(p, errs, 'light ' + name);
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open(PHONE, { game: () => FIX.battle(7), local: { 'sb-toss-12': '1' } });
    await p.evaluate(() => { window.Telegram.WebApp.colorScheme = 'light'; window.__tgEv.themeChanged(); });
    await p.waitForTimeout(300);
    check('theme change: follows Telegram to light', (await p.evaluate(() => document.documentElement.getAttribute('data-scheme'))) === 'light' && (await tgCalls(p)).includes('setHeaderColor:#e7eff6'));
    await clean(p, errs, 'theme change');
    await ctx.close();
  }
}

if (want.has('motion')) {
  {
    const { ctx, p, errs } = await open({ ...PHONE, reducedMotion: 'reduce' }, { game: () => FIX.battle(7), local: { 'sb-toss-12': '1' } });
    const anim = await p.evaluate(() => [getComputedStyle(document.querySelector('.sb-bd[data-side="b"] .sb-sweep')).animationName, getComputedStyle(document.querySelector('.sb-surf')).animationName]);
    check('reduced motion: sweep and water stand still', anim.every(a => a === 'none'), anim);
    await p.locator(cell('b', 29)).tap();
    await p.waitForTimeout(600);
    check('reduced motion: no flying effects, the hit still shows', (await fxLog(p)).length === 0 && (await cellS(p, 'b', 29)) === 'x');
    await p.locator(cell('b', 77)).tap();
    await p.waitForTimeout(1200);
    check('reduced motion: boards swap without a long hold', await has(p, '.sb-bd[data-side="a"]', 'is-big'));
    await clean(p, errs, 'motion');
    await ctx.close();
  }
  {
    const g = () => { const s = FIX.place(); s.pl(7).ready = true; return s; };
    const { ctx, p, errs, srv } = await open({ ...PHONE, reducedMotion: 'reduce' }, { game: g });
    srv.game.startBattle(7);
    await p.waitForTimeout(2600);
    check('reduced motion: toss shows the result at once', await has(p, '.sb-toss', 'is-still') && await has(p, '.sb-toss', 'is-landed') && (await txt(p, '.sb-toss-r')) === 'Первый выстрел — ваш');
    await clean(p, errs, 'motion toss');
    await ctx.close();
  }
}

if (want.has('menu')) {
  for (const scheme of ['dark', 'light']) {
    const ctx = await b.newContext({ ...PHONE });
    const p = await ctx.newPage();
    p.setDefaultNavigationTimeout(45000);
    const errs = [];
    p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') { errs.push(m.text()); } });
    p.on('pageerror', e => errs.push('pageerror: ' + e.message));
    await p.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI)); });
    await p.route('https://telegram.org/**', r => r.fulfill({ body: tgStub(INIT, scheme, 7), contentType: 'text/javascript' }));
    await p.route(u => u.pathname === '/tg-app.php', async r => { const res = await r.fetch(); await r.fulfill({ response: res, headers: { ...res.headers(), 'content-security-policy': CSP } }); });
    await p.route(u => u.pathname === '/api/tg_game.php', r => r.fulfill({ json: { ok: true, games: {} } }));
    await p.goto(`${ORIGIN}/tg-app.php?tgWebAppStartParam=games`, { waitUntil: 'load' });
    await p.waitForTimeout(800);
    if (scheme === 'dark') {
      check('menu: sea card right after mafia', await p.evaluate(() => { const m = document.querySelector('.tgm-mafia'); return !!m && m.nextElementSibling === document.querySelector('.tgm-sea'); }));
      check('menu: title, lead and label', (await txt(p, '.tgm-sea .tgm-name')) === 'Морской бой' && (await txt(p, '.tgm-sea .tgm-desc')) === '2 игрока, поле 10×10, 30 секунд на выстрел' && (await p.locator('.tgm-sea').getAttribute('aria-labelledby')) === 'tgm-t-sea');
      check('menu: hint with the words «морской бой»', (await txt(p, '.tgm-sea .tgm-mafia-how')) === 'Открой комнату в чате группы словами «морской бой»' && (await txt(p, '.tgm-sea .tgm-word')) === '«морской бой»');
      check('menu: own art (sonar grid, ships, a hit), no buttons', await count(p, '.tgm-sea svg.tgm-sea-sv') === 1 && await count(p, '.tgm-sea .tgm-sea-hull') === 2 && await count(p, '.tgm-sea .tgm-sea-hit') === 1 && await count(p, '.tgm-sea button') === 0);
    }
    await p.locator('.tgm-sea').scrollIntoViewIfNeeded();
    await p.waitForTimeout(300);
    await p.locator('.tgm-sea').screenshot({ path: path.join(OUT, `sea-menu-card-390-${scheme}.png`) });
    check(`menu ${scheme}: no console errors`, errs.length === 0, errs);
    check(`menu ${scheme}: no CSP violations`, (await csp(p)).length === 0, await csp(p));
    await ctx.close();
  }
}

await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
process.exit(fails ? 1 : 0);
