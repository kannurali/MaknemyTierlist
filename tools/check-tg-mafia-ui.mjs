// Browser check for the «Мафия» room of the Mini App (/tg-app?tgWebAppStartParam=mf12):
// lobby (host / guest / spectator / full), the role card, night for every role,
// day, vote, the end for every winner, a dead player and a spectator in a running
// game, errors (no Telegram, empty initData, 403, 404, 409, 429, network), polling,
// photos, 320-600 px, dark / light and reduced motion.
// telegram-web-app.js is a stub that records calls, the page gets the site's
// Telegram CSP from public_html/.htaccess and /api/cm_mafia.php is answered by
// page.route from fixture states, so no real room is touched.
//
//   node tools/check-tg-mafia-ui.mjs [static,lobby,reveal,night,day,vote,done,out,leave,errors,notg,poll,photos,widths,light,motion,shots] [http://127.0.0.1:9501] [out-dir]
//
// Needs a PHP server over public_html and Playwright next to this script
// (tools/node_modules, Chrome through channel: 'chrome').
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ALL = 'static,lobby,reveal,night,day,vote,done,out,leave,errors,notg,poll,photos,widths,light,motion,shots';
const want = new Set((process.argv[2] || ALL).split(','));
const ORIGIN = process.argv[3] || 'http://127.0.0.1:9501';
const OUT = path.resolve(process.argv[4] || path.join(HERE, 'scratch_tg_mafia_shots'));
fs.mkdirSync(OUT, { recursive: true });
const PUB = path.join(HERE, '..', 'public_html');
const HTACCESS = fs.readFileSync(path.join(PUB, '.htaccess'), 'utf8');
const CSP = HTACCESS.split('\n').filter(l => l.includes('Header always set Content-Security-Policy') && l.includes('telegram.org'))[0].match(/"(.+)"/)[1];
const INIT = 'query_id=1&user=%7B%22id%22%3A20%7D&hash=x';
const GAME = 12;
const SEEN = { 'tm-role-12': '1' };
const PIC = '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#d08a3c"/><circle cx="32" cy="26" r="12" fill="#f3d2a6"/><rect x="12" y="42" width="40" height="30" rx="15" fill="#f3d2a6"/></svg>';
const b = await chromium.launch({ channel: 'chrome' });
let fails = 0;
function check(name, ok, info) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined && !ok ? '  ' + JSON.stringify(info) : ''));
  if (!ok) { fails++; }
}

const PEOPLE = [
  { id: 7, name: 'Петя', username: 'petya' },
  { id: 20, name: 'Аня' },
  { id: 31, name: 'Очень-очень длинное имя игрока для проверки' },
  { id: 44, name: 'Коля' },
  { id: 55, name: 'Марина' },
  { id: 61, name: 'Дима' },
  { id: 72, name: 'Лёша' },
  { id: 88, name: 'Света' }
];
for (let i = 9; i <= 16; i++) { PEOPLE.push({ id: 100 + i, name: 'Гость ' + i }); }
function players(n, patch = {}) {
  return PEOPLE.slice(0, n).map(p => ({ id: p.id, name: p.name, username: p.username || null, alive: true, out: null, role: null, team: false, ...(patch[p.id] || {}) }));
}
function base(o) {
  const now = Date.now();
  return { ok: true, id: GAME, rev: 1, now, phase: 'lobby', round: 0, due: now + 600000, span: 900000, host: 7, lead: null, min: 4, max: 16, me: null, players: players(3), acts: [], team: [], votes: {}, seen: [], log: [], winner: null, ...o };
}
const ALIVE8 = [7, 20, 31, 44, 55, 61, 72, 88];
const others = (me, extra = []) => ALIVE8.filter(id => id !== me && !extra.includes(id));
const LOG2 = [{ t: 'start' }, { t: 'night', r: 1 }, { t: 'dead', r: 1, id: 55, role: 'doctor' }, { t: 'day', r: 1 }, { t: 'vote', r: 1 }, { t: 'voted', r: 1, id: 88, role: 'civ' }, { t: 'night', r: 2 }];
function game(phase, o = {}) {
  const now = Date.now();
  const span = { night: 45000, day: 120000, vote: 45000, done: 0 }[phase];
  return base({ phase, round: 2, due: phase === 'done' ? null : now + 32000, span, lead: phase === 'done' ? null : 7, log: LOG2, ...o });
}
const deadBits = { 55: { alive: false, out: 'night', role: 'doctor' }, 88: { alive: false, out: 'vote', role: 'civ' } };
function night(role, acts, o = {}) {
  const patch = { ...deadBits, 20: { role }, ...(o.patch || {}) };
  return game('night', { me: { id: 20, role, alive: true, canVote: false }, players: players(8, patch), acts, ...o.extra });
}
const opts = me => ALIVE8.filter(id => id !== me && id !== 55 && id !== 88);
const FIX = {
  lobbyHost: () => base({ me: { id: 7, role: null, alive: true, canVote: false } }),
  lobbyHost6: () => base({ me: { id: 7, role: null, alive: true, canVote: false }, players: players(6) }),
  lobbyGuest: () => base({ me: { id: 20, role: null, alive: true, canVote: false }, players: players(5) }),
  lobbySpectator: () => base({ players: players(5) }),
  lobbyFull: () => base({ players: players(16) }),
  nightCop: () => night('cop', [{ do: 'check', target: null, options: opts(20) }], { extra: { seen: [{ id: 44, res: 'mafia', round: 1 }, { id: 7, res: 'town', round: 1 }] } }),
  nightMafia: () => night('mafia', [{ do: 'kill', target: null, options: opts(20).filter(id => id !== 61) }], { patch: { 20: { role: 'mafia', team: true }, 61: { role: 'don', team: true } }, extra: { team: [{ id: 61, target: 44 }] } }),
  nightDon: () => night('don', [{ do: 'kill', target: null, options: opts(20).filter(id => id !== 61) }, { do: 'check', target: null, options: opts(20).filter(id => id !== 61) }], { patch: { 20: { role: 'don', team: true }, 61: { role: 'mafia', team: true } }, extra: { team: [{ id: 61, target: null }], seen: [{ id: 31, res: 'not_cop', round: 1 }] } }),
  nightDoctor: () => night('doctor', [{ do: 'heal', target: null, options: [20, 7, 31, 44, 61, 72] }]),
  nightLover: () => night('lover', [{ do: 'visit', target: null, options: opts(20) }]),
  nightManiac: () => night('maniac', [{ do: 'kill', target: null, options: opts(20) }]),
  nightCiv: () => night('civ', []),
  nightChosen: () => night('cop', [{ do: 'check', target: 44, options: opts(20) }]),
  nightDead: () => game('night', { me: { id: 20, role: 'civ', alive: false, canVote: false }, players: players(8, { ...deadBits, 20: { role: 'civ', alive: false, out: 'night' } }) }),
  nightSpectator: () => game('night', { me: null, players: players(8, deadBits) }),
  day: () => game('day', { me: { id: 7, role: 'civ', alive: true, canVote: false }, players: players(8, { ...deadBits, 7: { role: 'civ' }, 72: { alive: false, out: 'night', role: 'lover' } }), log: [...LOG2, { t: 'dead', r: 2, id: 72, role: 'lover' }, { t: 'day', r: 2 }] }),
  dayGuest: () => game('day', { me: { id: 20, role: 'cop', alive: true, canVote: false }, players: players(8, { ...deadBits, 20: { role: 'cop' }, 72: { alive: false, out: 'night', role: 'lover' } }), log: [...LOG2, { t: 'dead', r: 2, id: 72, role: 'lover' }, { t: 'day', r: 2 }] }),
  dayLead: () => game('day', { lead: 20, me: { id: 20, role: 'cop', alive: true, canVote: false }, players: players(8, { ...deadBits, 20: { role: 'cop' }, 7: { alive: false, out: 'night', role: 'civ' } }), log: [...LOG2, { t: 'dead', r: 2, id: 7, role: 'civ' }, { t: 'day', r: 2 }] }),
  dayCalm: () => game('day', { me: { id: 20, role: 'cop', alive: true, canVote: false }, players: players(8, { ...deadBits, 20: { role: 'cop' } }), log: [...LOG2, { t: 'calm', r: 2 }, { t: 'day', r: 2 }] }),
  vote: () => game('vote', { me: { id: 20, role: 'cop', alive: true, canVote: true }, players: players(8, { ...deadBits, 20: { role: 'cop' } }), acts: [{ do: 'vote', target: null, options: opts(20) }], votes: { 7: 44, 31: 44, 44: 0, 61: 7 }, log: [...LOG2, { t: 'calm', r: 2 }, { t: 'day', r: 2 }, { t: 'vote', r: 2 }] }),
  voteVoted: () => game('vote', { me: { id: 20, role: 'cop', alive: true, canVote: true }, players: players(8, { ...deadBits, 20: { role: 'cop' } }), acts: [{ do: 'vote', target: 44, options: opts(20) }], votes: { 7: 44, 20: 44, 44: 0 } }),
  voteLover: () => game('vote', { me: { id: 20, role: 'cop', alive: true, canVote: false }, players: players(8, { ...deadBits, 20: { role: 'cop' } }), acts: [], votes: { 7: 44 } }),
  voteDead: () => game('vote', { me: { id: 20, role: 'civ', alive: false, canVote: false }, players: players(8, { ...deadBits, 20: { role: 'civ', alive: false, out: 'vote' } }), acts: [], votes: { 7: 44, 31: 7 } }),
  done: w => {
    const roles = { 7: 'civ', 20: 'cop', 31: 'mafia', 44: 'don', 55: 'doctor', 61: 'maniac', 72: 'lover', 88: 'civ' };
    const patch = {};
    for (const id of ALIVE8) { patch[id] = { role: w === 'none' ? null : roles[id] }; }
    if (w !== 'none') {
      Object.assign(patch[55], { alive: false, out: 'night' });
      Object.assign(patch[88], { alive: false, out: 'vote' });
      if (w === 'town') { Object.assign(patch[31], { alive: false, out: 'vote' }); Object.assign(patch[44], { alive: false, out: 'night' }); Object.assign(patch[61], { alive: false, out: 'night' }); }
      if (w === 'maniac') { for (const id of [7, 31, 44, 72]) { Object.assign(patch[id], { alive: false, out: 'night' }); } }
    }
    const log = w === 'none' ? [{ t: 'end', win: 'none' }] : [...LOG2, { t: 'dead', r: 2, id: 7, role: 'civ' }, { t: 'end', win: w }];
    return base({ phase: 'done', round: w === 'none' ? 0 : 3, due: null, span: 0, winner: w, me: { id: 20, role: w === 'none' ? null : 'cop', alive: true, canVote: false }, players: w === 'none' ? players(3) : players(8, patch), log });
  }
};

function tgStub(init, scheme, confirm) {
  return `window.__tg=[];(function(){var log=function(n){return function(){window.__tg.push(n);}};
window.Telegram={WebApp:{version:'8.0',platform:'ios',colorScheme:'${scheme || 'dark'}',themeParams:{},initData:${JSON.stringify(init)},initDataUnsafe:{user:{id:20,first_name:'Аня'},start_param:'mf${GAME}'},
ready:log('ready'),expand:log('expand'),close:log('close'),isVersionAtLeast(){return true},disableVerticalSwipes:log('disableVerticalSwipes'),
onEvent:function(n,f){window.__tg.push('onEvent:'+n);(window.__tgEv=window.__tgEv||{})[n]=f;},offEvent:log('offEvent'),setHeaderColor:function(c){window.__tg.push('setHeaderColor:'+c)},setBackgroundColor:function(c){window.__tg.push('setBackgroundColor:'+c)},setBottomBarColor:log('setBottomBarColor'),
${confirm ? `showConfirm:function(t,cb){window.__tg.push('showConfirm');cb(${confirm === 'yes'});},` : ''}
BackButton:{show:log('back.show'),hide:log('back.hide'),onClick:log('back.onClick'),offClick:log('back.offClick')},
HapticFeedback:{impactOccurred:log('haptic.impact'),notificationOccurred:log('haptic.notify'),selectionChanged:log('haptic.select')}}};})();`;
}

async function open(opts, cfg = {}) {
  const ctx = await b.newContext({ deviceScaleFactor: 2, ...opts });
  const p = await ctx.newPage();
  p.setDefaultNavigationTimeout(45000);
  p.setDefaultTimeout(15000);
  const errs = [];
  const log = [];
  const srv = { state: cfg.state ? cfg.state() : FIX.lobbyHost(), act: cfg.act || null, photos: cfg.photos || {}, status: cfg.status || 0, abort: !!cfg.abort, photoStatus: cfg.photoStatus || 200 };
  p.on('console', m => {
    if (m.type() !== 'error' && m.type() !== 'warning') { return; }
    if (m.text().includes('Failed to load resource') && (srv.status || srv.abort || cfg.quietNet)) { return; }
    errs.push(m.type() + ': ' + m.text());
  });
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));
  });
  if (cfg.local) {
    await p.addInitScript(l => { try { for (const k in l) { localStorage.setItem(k, l[k]); } } catch (e) { return; } }, cfg.local);
  }
  if (cfg.clock) { await p.clock.install(); }
  await p.route('https://telegram.org/**', r => r.fulfill({ body: cfg.noTg ? '' : tgStub(cfg.init === undefined ? INIT : cfg.init, cfg.scheme, cfg.confirm), contentType: 'text/javascript' }));
  await p.route(u => u.pathname === '/tg-app.php', async r => {
    const res = await r.fetch();
    await r.fulfill({ response: res, headers: { ...res.headers(), 'content-security-policy': CSP } });
  });
  await p.route(u => (u.hostname === 't.me' && u.pathname.startsWith('/i/userpic/')) || (u.hostname === 'maknemy.com' && u.pathname.startsWith('/img/')), r => r.fulfill({ body: PIC, contentType: 'image/svg+xml' }));
  await p.route(u => u.pathname === '/api/cm_mafia.php', async r => {
    let body = {};
    try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) { body = {}; }
    log.push(body);
    if (srv.delay) { await new Promise(res => setTimeout(res, srv.delay)); }
    if (srv.abort) { await r.abort('failed'); return; }
    if (srv.status) { await r.fulfill({ status: srv.status, contentType: 'application/json', body: JSON.stringify({ ok: false, error: srv.status === 403 ? 'auth' : srv.status === 404 ? 'none' : 'x' }) }); return; }
    if (body.photos === true) {
      if (srv.photoStatus !== 200) { await r.fulfill({ status: srv.photoStatus, contentType: 'application/json', body: '{"ok":false,"error":"rate"}' }); return; }
      const out = {};
      for (const pl of srv.state.players) { out[String(pl.id)] = srv.photos[pl.id] === undefined ? null : srv.photos[pl.id]; }
      await r.fulfill({ json: out });
      return;
    }
    if (body.act && srv.act) {
      const res = srv.act(body, srv);
      if (res && res.state) { srv.state = res.state; }
      await r.fulfill({ status: res && res.status || 200, contentType: 'application/json', body: JSON.stringify(res && res.body ? res.body : { ...srv.state, now: Date.now() }) });
      return;
    }
    await r.fulfill({ json: { ...srv.state, now: Date.now() } });
  });
  await p.goto(`${ORIGIN}/tg-app.php?tgWebAppStartParam=${cfg.start || 'mf' + GAME}`, { waitUntil: 'load' });
  if (!cfg.noWait) {
    await p.waitForFunction(() => document.getElementById('tm').getAttribute('aria-busy') === 'false', null, { timeout: 8000 }).catch(() => {});
  }
  await p.waitForTimeout(cfg.settle || 350);
  return { ctx, p, errs, log, srv };
}

const txt = async (p, sel) => ((await p.locator(sel).first().textContent()) || '').replace(/ /g, ' ');
const count = (p, sel) => p.locator(sel).count();
const vis = (p, sel) => p.locator(sel).first().isVisible();
const tgCalls = p => p.evaluate(() => window.__tg || []);
const csp = p => p.evaluate(() => window.__csp || []);
const acts = log => log.filter(x => x.act);
const polls = log => log.filter(x => !x.act && !x.photos);
const tile = id => `.tm-p[data-id="${id}"]`;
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
    for (const n of document.querySelectorAll('#tm *')) {
      if (n.closest('.tm-sky-in') || n.closest('.tm-bar')) { continue; }
      const r = n.getBoundingClientRect();
      if (r.width && (r.right > iw + 0.5 || r.left < -0.5)) { bad.push((typeof n.className === 'string' ? n.className : n.tagName) + ' ' + Math.round(r.left) + '..' + Math.round(r.right)); }
    }
    return { sw: document.documentElement.scrollWidth, iw, bad: bad.slice(0, 5) };
  });
}
async function smallTargets(p) {
  return p.evaluate(() => {
    const bad = [];
    for (const n of document.querySelectorAll('#tm button')) {
      const r = n.getBoundingClientRect();
      if (!r.width || n.closest('[hidden]')) { continue; }
      if (r.height < 43.5 || r.width < 43.5) { bad.push(n.className + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); }
    }
    return bad;
  });
}
function okAct(state) {
  return (body, srv) => ({ state: state ? state(body, srv) : srv.state });
}

if (want.has('static')) {
  const js = fs.readFileSync(path.join(PUB, 'js', 'tg-mafia.js'), 'utf8');
  const css = fs.readFileSync(path.join(PUB, 'css', 'tg-mafia.css'), 'utf8');
  check('static: no comments in js', !/^\s*\/\//m.test(js) && !js.includes('/*'));
  check('static: no comments in css', !css.includes('/*'));
  check('static: no innerHTML / insertAdjacentHTML / document.write', !/innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(js));
  check('static: no style strings (setAttribute style / cssText)', !/setAttribute\(\s*["']style|cssText/.test(js));
  check('static: no blend modes', !/blend-mode|globalCompositeOperation/.test(js + css));
  check('static: ES5 style (no let/const/=>/template strings/class)', !/\b(let|const|class)\s|=>|`/.test(js));
  check('static: one IIFE with "use strict"', js.startsWith('(function () {\n  "use strict";') && js.trimEnd().endsWith('})();'));
  check('static: no NUL bytes or raw no-break spaces', !js.includes(String.fromCharCode(0)) && !css.includes(String.fromCharCode(0)) && !js.includes(String.fromCharCode(160)) && !css.includes(String.fromCharCode(160)));
  check('static: prefers-reduced-motion handled', css.includes('prefers-reduced-motion: reduce'));
  check('static: backdrop-filter not used', !/backdrop-filter/.test(css));
  const hex = (js + css).match(/#(?:[0-9a-f]{6})\b/gi) || [];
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
  const rgbs = (css.match(/rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+/g) || []).map(s => s.match(/\d+/g).map(Number));
  const purpleRgb = rgbs.filter(([r, g, bl]) => { const h = '#' + [r, g, bl].map(v => v.toString(16).padStart(2, '0')).join(''); return isPurple(h); });
  check('static: no purple rgba colours', purpleRgb.length === 0, purpleRgb);
}

if (want.has('lobby')) {
  {
    const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { state: FIX.lobbyHost, act: okAct((body, srv) => body.act === 'cancel' ? FIX.done('none') : srv.state) });
    const first = polls(log)[0] || {};
    check('lobby: first request carries initData and game 12', first.init === INIT && first.game === GAME, first);
    const calls = await tgCalls(p);
    check('lobby: ready, expand, vertical swipes off, BackButton hidden, colours set', ['ready', 'expand', 'disableVerticalSwipes', 'back.hide'].every(c => calls.includes(c)) && calls.some(c => c.startsWith('setBackgroundColor:')) && calls.some(c => c.startsWith('setHeaderColor:')) && calls.includes('onEvent:activated') && calls.includes('onEvent:themeChanged'), calls);
    check('lobby: BackButton never shown', !calls.includes('back.show'));
    check('lobby: title and room number', (await txt(p, '.tm-phase')) === 'Мафия' && (await txt(p, '.tm-sub')).startsWith('Комната 12.'));
    check('lobby: countdown until the room closes', /^\d+:\d\d$/.test(await txt(p, '.tm-time')) && (await txt(p, '.tm-till')) === 'до закрытия');
    check('lobby: 3 players + 1 free seat, count «3 из 16»', await count(p, '.tm-p[data-id]') === 3 && await count(p, '.tm-p.is-empty') === 1 && (await txt(p, '.tm-head-n')) === '3 из 16');
    check('lobby: host tile says «создатель» and has the me ring', (await txt(p, tile(7) + ' .tm-p-sub')) === 'создатель' && await p.locator(tile(7)).evaluate(n => n.classList.contains('is-me')));
    check('lobby: initial letter fallback', (await txt(p, tile(20) + ' .tm-ava-l')) === 'А');
    check('lobby host <4: «Начать игру» disabled with a hint', await p.locator('.tm-bar [data-act="start"]').isDisabled() && (await txt(p, '.tm-note-s')).includes('Нужно ещё 1 игрок'));
    check('lobby host: only «Начать игру» in the bar, «Закрыть комнату» as a quiet link, no role chip', await count(p, '.tm-bar button') === 1 && (await txt(p, '.tm-quit[data-act="cancel"]')) === 'Закрыть комнату' && !(await vis(p, '.tm-me')));
    check('lobby: no leave-game link, no log', !(await vis(p, '.tm-quit[data-act="leave"]')) && !(await vis(p, '.tm-log')));
    const pos = await p.evaluate(() => ({ bar: document.querySelector('.tm-bar').getBoundingClientRect().bottom, quit: document.querySelector('.tm-quit').getBoundingClientRect().bottom, ih: innerHeight }));
    check('lobby: buttons sit at the bottom of a short page', pos.quit <= pos.ih && pos.quit >= pos.ih - 70, pos);
    await shot(p, 'mafia-lobby-host-390-dark');
    await p.locator('.tm-quit[data-act="cancel"]').tap();
    check('lobby host: cancel asks first (own dialog without showConfirm)', await vis(p, '.tm-dlg') && acts(log).length === 0);
    await shot(p, 'mafia-lobby-cancel-dialog-390-dark');
    await p.locator('.tm-dlg .tm-btn-ghost').tap();
    check('lobby host: «Отмена» closes the dialog without a request', !(await vis(p, '.tm-dlg')) && acts(log).length === 0);
    await p.locator('.tm-quit[data-act="cancel"]').tap();
    await p.locator('.tm-dlg .tm-btn-danger').tap();
    await p.waitForTimeout(300);
    check('lobby host: confirm sends {act:"cancel"}', acts(log).length === 1 && acts(log)[0].act === 'cancel' && acts(log)[0].game === GAME && acts(log)[0].init === INIT, acts(log));
    check('lobby host: after cancel the room shows «Комната закрыта»', (await txt(p, '.tm-phase')) === 'Комната закрыта');
    await clean(p, errs, 'lobby host');
    await ctx.close();
  }
  {
    const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { state: FIX.lobbyHost6, act: okAct(() => night('cop', [{ do: 'check', target: null, options: opts(20) }])), local: SEEN });
    check('lobby host 6: «Начать игру» enabled, note says ready', await p.locator('.tm-bar [data-act="start"]').isEnabled() && (await txt(p, '.tm-note-s')).includes('Можно начинать'));
    await p.locator('.tm-bar [data-act="start"]').tap();
    await p.waitForTimeout(300);
    check('lobby host 6: «Начать игру» sends {act:"start"}', acts(log).length === 1 && acts(log)[0].act === 'start', acts(log));
    check('lobby host 6: start → night screen, haptic', (await txt(p, '.tm-phase')) === 'Ночь 2' && (await tgCalls(p)).includes('haptic.impact'));
    await clean(p, errs, 'lobby host 6');
    await ctx.close();
  }
  {
    const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { state: FIX.lobbyGuest, act: okAct(() => FIX.lobbySpectator()) });
    check('lobby guest: «Вы в игре», one wide «Выйти из комнаты»', (await txt(p, '.tm-note-t')) === 'Вы в игре' && await count(p, '.tm-bar button') === 1 && (await txt(p, '.tm-bar [data-act="leave"]')) === 'Выйти из комнаты');
    check('lobby guest: me tile says «вы»', (await txt(p, tile(20) + ' .tm-p-sub')) === 'вы');
    await shot(p, 'mafia-lobby-guest-390-dark');
    await p.locator('.tm-bar [data-act="leave"]').tap();
    await p.waitForTimeout(300);
    check('lobby guest: leave sends {act:"leave"} without confirm', acts(log).length === 1 && acts(log)[0].act === 'leave');
    check('lobby guest: after leave the «Войти в игру» button shows', (await txt(p, '.tm-bar [data-act="join"]')) === 'Войти в игру');
    await clean(p, errs, 'lobby guest');
    await ctx.close();
  }
  {
    const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { state: FIX.lobbySpectator, act: okAct(() => FIX.lobbyGuest()) });
    check('lobby spectator: «Займите место» and «Войти в игру»', (await txt(p, '.tm-note-t')) === 'Займите место' && await p.locator('.tm-bar [data-act="join"]').isEnabled());
    check('lobby spectator: no me ring', await count(p, '.tm-p.is-me') === 0);
    await shot(p, 'mafia-lobby-spectator-390-dark');
    await p.locator('.tm-bar [data-act="join"]').tap();
    await p.waitForTimeout(300);
    check('lobby spectator: join sends {act:"join"}', acts(log).length === 1 && acts(log)[0].act === 'join');
    check('lobby spectator: after join «Вы в игре»', (await txt(p, '.tm-note-t')) === 'Вы в игре');
    check('lobby: success haptic after an action', (await tgCalls(p)).includes('haptic.notify'));
    await clean(p, errs, 'lobby spectator');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open({ viewport: { width: 390, height: 844 } }, { state: FIX.lobbyFull });
    check('lobby full: 16 tiles, «16 из 16», join disabled «Мест нет»', await count(p, '.tm-p[data-id]') === 16 && (await txt(p, '.tm-head-n')) === '16 из 16' && await p.locator('.tm-bar [data-act="join"]').isDisabled() && (await txt(p, '.tm-bar [data-act="join"]')) === 'Мест нет');
    await shot(p, 'mafia-lobby-full-390-dark', true);
    await clean(p, errs, 'lobby full');
    await ctx.close();
  }
}

if (want.has('reveal')) {
  {
    const { ctx, p, errs } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { state: FIX.nightMafia });
    check('reveal: card shown on first sight of the role', await vis(p, '.tm-rv') && !(await p.locator('.tm-rv').evaluate(n => n.classList.contains('is-open'))));
    check('reveal: back says «Нажмите, чтобы открыть», «Понятно» hidden', (await txt(p, '.tm-card-tap')) === 'Нажмите, чтобы открыть' && !(await vis(p, '.tm-rv-ok')));
    check('reveal: page behind locked', await p.evaluate(() => document.documentElement.classList.contains('tm-lock')));
    await shot(p, 'mafia-reveal-back-390-dark');
    await p.keyboard.press('Escape');
    check('reveal: Esc does not close an unopened card', await vis(p, '.tm-rv'));
    await p.locator('.tm-card').tap();
    await p.waitForTimeout(1100);
    check('reveal: tap flips to the role face', await p.locator('.tm-rv').evaluate(n => n.classList.contains('is-open')) && (await txt(p, '.tm-card-name')) === 'Мафия' && await count(p, '.tm-card-team') === 0);
    check('reveal: mafia sees teammates on the card', (await txt(p, '.tm-card-mates')).includes('Дима') && (await txt(p, '.tm-card-mates')).includes('Дон'));
    check('reveal: heavy haptic on flip, remembered in localStorage', (await tgCalls(p)).includes('haptic.impact') && await p.evaluate(() => localStorage.getItem('tm-role-12')) === '1');
    await shot(p, 'mafia-reveal-face-mafia-390-dark');
    await p.locator('.tm-rv-ok').tap();
    check('reveal: «Понятно» closes', !(await vis(p, '.tm-rv')) && !(await p.evaluate(() => document.documentElement.classList.contains('tm-lock'))));
    await p.reload({ waitUntil: 'load' });
    await p.waitForTimeout(700);
    check('reveal: not shown again after reload', !(await vis(p, '.tm-rv')) && await vis(p, '.tm-me'));
    await p.locator('.tm-me-card').tap();
    check('reveal: role chip opens the card face directly', await vis(p, '.tm-rv') && await p.locator('.tm-rv').evaluate(n => n.classList.contains('is-open')) && await vis(p, '.tm-rv-ok'));
    await p.keyboard.press('Escape');
    check('reveal: Esc closes an open card', !(await vis(p, '.tm-rv')));
    await clean(p, errs, 'reveal mafia');
    await ctx.close();
  }
  for (const [name, fix, role, team] of [['cop', FIX.nightCop, 'Комиссар', 'Мирные'], ['maniac', FIX.nightManiac, 'Маньяк', 'Сам за себя'], ['civ', FIX.nightCiv, 'Мирный', 'Мирные']]) {
    const { ctx, p, errs } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { state: fix });
    await p.locator('.tm-card').tap();
    await p.waitForTimeout(1100);
    check(`reveal ${name}: ${role}, team «${team}», no mates block`, (await txt(p, '.tm-card-name')) === role && (await txt(p, '.tm-card-team')) === team && await count(p, '.tm-card-mates') === 0 && (await txt(p, '.tm-card-say')).length > 20);
    if (name !== 'civ') { await shot(p, `mafia-reveal-face-${name}-390-dark`); }
    await clean(p, errs, 'reveal ' + name);
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open({ viewport: { width: 390, height: 844 } }, { state: () => FIX.done('mafia') });
    check('reveal: not shown when the game is already over', !(await vis(p, '.tm-rv')));
    await clean(p, errs, 'reveal done');
    await ctx.close();
  }
}

if (want.has('night')) {
  const roles = [
    ['mafia', FIX.nightMafia, 'kill', 'Выберите жертву', 'Убить'],
    ['cop', FIX.nightCop, 'check', 'Кого проверить', 'Проверить'],
    ['doctor', FIX.nightDoctor, 'heal', 'Кого вылечить', 'Вылечить'],
    ['lover', FIX.nightLover, 'visit', 'Кого навестить', 'Навестить'],
    ['maniac', FIX.nightManiac, 'kill', 'Кого убить этой ночью', 'Убить']
  ];
  for (const [role, fix, act, ask, verb] of roles) {
    const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { state: fix, local: SEEN, act: okAct((body, srv) => { const s = structuredClone(srv.state); s.rev++; s.acts[0].target = body.target; return s; }), scheme: role === 'cop' ? 'light' : 'dark' });
    check(`night ${role}: night look, title «Ночь 2», moon, «до утра»`, (await p.locator('.tm-sky').getAttribute('data-look')) === 'night' && (await txt(p, '.tm-phase')) === 'Ночь 2' && (await p.locator('.tm-orb').getAttribute('data-kind')) === 'moon' && (await txt(p, '.tm-till')) === 'до утра');
    check(`night ${role}: page is dark at night`, await p.evaluate(() => document.documentElement.getAttribute('data-scheme') === 'dark' && document.documentElement.hasAttribute('data-night')));
    if (role === 'cop') { check('night cop: forced dark even in Telegram light theme, header colour #040915', (await tgCalls(p)).includes('setHeaderColor:#040915')); }
    check(`night ${role}: ask «${ask}»`, (await txt(p, '.tm-note-t')) === ask);
    check(`night ${role}: role chip`, await vis(p, '.tm-me') && (await txt(p, '.tm-me-name')).length > 0);
    const optsN = fix().acts[0].options.length;
    check(`night ${role}: ${optsN} selectable tiles, other alive ones dimmed`, await count(p, '.tm-p.is-can') === optsN && await count(p, '.tm-p.is-off') === 6 - optsN, { can: await count(p, '.tm-p.is-can'), off: await count(p, '.tm-p.is-off') });
    check(`night ${role}: main button disabled until a pick`, await p.locator(`.tm-bar [data-act="${act}"]`).isDisabled() && (await txt(p, `.tm-bar [data-act="${act}"]`)) === 'Выберите игрока');
    const target = role === 'doctor' ? 20 : 44;
    await p.locator(tile(target) + ' .tm-p-hit').tap();
    check(`night ${role}: tap selects with haptic`, await p.locator(tile(target)).evaluate(n => n.classList.contains('is-pick')) && (await tgCalls(p)).includes('haptic.select') && (await p.locator(tile(target) + ' .tm-p-hit').getAttribute('aria-pressed')) === 'true');
    const label = await txt(p, `.tm-bar [data-act="${act}"]`);
    check(`night ${role}: button «${verb}: …»`, label.startsWith(verb + ':') && label.includes(role === 'doctor' ? 'Аня' : 'Коля'), label);
    if (act === 'kill') { check(`night ${role}: kill button is red`, await p.locator(`.tm-bar [data-act="${act}"]`).evaluate(n => n.classList.contains('is-kill'))); }
    check(`night ${role}: no request before confirm`, acts(log).length === 0);
    await shot(p, `mafia-night-${role}-390-${role === 'cop' ? 'light' : 'dark'}`);
    await p.locator(`.tm-bar [data-act="${act}"]`).tap();
    await p.waitForTimeout(300);
    const a = acts(log)[0] || {};
    check(`night ${role}: sends {act:"do", do:"${act}", target:${target}}`, acts(log).length === 1 && a.act === 'do' && a.do === act && a.target === target && a.game === GAME, a);
    check(`night ${role}: choice accepted, tile marked, bar gone`, (await txt(p, '.tm-note-t')).startsWith('Вы выбрали:') && await p.locator(tile(target)).evaluate(n => n.classList.contains('is-chosen')) && !(await vis(p, '.tm-bar')));
    if (role === 'cop') { await shot(p, 'mafia-night-cop-chosen-390-light'); }
    await p.locator(tile(31) + ' .tm-p-hit').tap();
    check(`night ${role}: can change the choice («Изменить» + «Отмена»)`, (await txt(p, `.tm-bar [data-act="${act}"]`)).startsWith('Изменить:') && await vis(p, '.tm-bar [data-act="keep"]'));
    await p.locator('.tm-bar [data-act="keep"]').tap();
    check(`night ${role}: «Отмена» drops the new pick`, !(await vis(p, '.tm-bar')) && await count(p, '.tm-p.is-pick') === 0);
    await clean(p, errs, 'night ' + role);
    await ctx.close();
  }
  {
    const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { state: FIX.nightMafia, local: SEEN, act: okAct((body, srv) => { const s = structuredClone(srv.state); s.rev++; s.acts[0].target = body.target; return s; }) });
    check('night mafia: teammate box with Дима (Дон) → Коля', (await txt(p, '.tm-team')).includes('Дима') && (await txt(p, '.tm-team')).includes('Дон') && (await txt(p, '.tm-team-to')).includes('Коля'));
    check('night mafia: teammate pick chip on Коля', await count(p, tile(44) + ' .tm-chip') === 1 && (await txt(p, tile(44) + ' .tm-chip')) === 'Д');
    check('night mafia: teammate tile ringed red with role', await p.locator(tile(61)).evaluate(n => n.classList.contains('is-team')) && (await txt(p, tile(61) + ' .tm-p-sub')) === 'Дон');
    check('night mafia: teammates are not selectable', await p.locator(tile(61) + ' .tm-p-hit').isDisabled());
    await p.locator('.tm-bar [data-act="skip"]').tap();
    check('night mafia: «Пропустить» arms a skip', (await txt(p, '.tm-bar [data-act="kill"]')) === 'Пропустить ход' && (await p.locator('.tm-bar [data-act="skip"]').getAttribute('aria-pressed')) === 'true');
    await p.locator('.tm-bar [data-act="kill"]').tap();
    await p.waitForTimeout(300);
    check('night mafia: skip sends target 0', acts(log).length === 1 && acts(log)[0].do === 'kill' && acts(log)[0].target === 0, acts(log));
    check('night mafia: «Вы пропустили ход»', (await txt(p, '.tm-note-t')) === 'Вы пропустили ход');
    await clean(p, errs, 'night mafia skip');
    await ctx.close();
  }
  {
    const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { state: FIX.nightDon, local: SEEN, act: okAct((body, srv) => { const s = structuredClone(srv.state); s.rev++; s.acts.find(a => a.do === body.do).target = body.target; return s; }) });
    check('night don: two tabs «Убить» / «Проверить — Комиссар?»', await count(p, '.tm-seg-b') === 2 && (await txt(p, '.tm-seg-b[data-do="kill"]')).includes('Убить') && (await txt(p, '.tm-seg-b[data-do="check"]')).includes('Проверить — Комиссар?'));
    check('night don: starts on kill', (await p.locator('.tm-seg-b[data-do="kill"]').getAttribute('aria-selected')) === 'true' && (await txt(p, '.tm-note-t')) === 'Выберите жертву');
    check('night don: teammate still choosing', (await txt(p, '.tm-team-to')) === 'ещё выбирает');
    check('night don: earlier check shown («не комиссар»)', (await txt(p, tile(31) + ' .tm-p-sub')) === 'не комиссар' && (await txt(p, '.tm-seen')).includes('не Комиссар'));
    await shot(p, 'mafia-night-don-390-dark');
    await p.locator(tile(44) + ' .tm-p-hit').tap();
    await p.locator('.tm-bar [data-act="kill"]').tap();
    await p.waitForTimeout(300);
    check('night don: kill sent, switched to the check tab', acts(log).length === 1 && acts(log)[0].do === 'kill' && acts(log)[0].target === 44 && (await p.locator('.tm-seg-b[data-do="check"]').getAttribute('aria-selected')) === 'true' && (await txt(p, '.tm-note-t')) === 'Проверить — Комиссар?');
    check('night don: kill tab marked done', await count(p, '.tm-seg-b[data-do="kill"] .tm-seg-dot.is-done') === 1);
    await p.locator(tile(7) + ' .tm-p-hit').tap();
    check('night don: check button «Проверить: Петя», not red', (await txt(p, '.tm-bar [data-act="check"]')) === 'Проверить: Петя' && !(await p.locator('.tm-bar [data-act="check"]').evaluate(n => n.classList.contains('is-kill'))));
    await p.locator('.tm-bar [data-act="check"]').tap();
    await p.waitForTimeout(300);
    check('night don: check sent {do:"check", target:7}', acts(log).length === 2 && acts(log)[1].do === 'check' && acts(log)[1].target === 7, acts(log));
    check('night don: «Ход сделан» summary', (await txt(p, '.tm-note-t')) === 'Ход сделан' && (await txt(p, '.tm-note-s')).includes('Убить: Коля'));
    await p.locator('.tm-seg-b[data-do="kill"]').tap();
    check('night don: tab switch works after both', (await p.locator('.tm-seg-b[data-do="kill"]').getAttribute('aria-selected')) === 'true');
    await clean(p, errs, 'night don');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open({ viewport: { width: 390, height: 844 } }, { state: FIX.nightCop, local: SEEN });
    check('night cop: check marks on tiles (мафия / не мафия)', (await txt(p, tile(44) + ' .tm-p-sub')) === 'мафия' && (await txt(p, tile(7) + ' .tm-p-sub')) === 'не мафия' && (await p.locator(tile(44) + ' .tm-p-sub').getAttribute('data-tone')) === 'mafia');
    check('night cop: «Ваши проверки» list', await count(p, '.tm-seen-i') === 2 && (await txt(p, '.tm-seen')).includes('Коля'));
    await clean(p, errs, 'night cop seen');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open({ viewport: { width: 390, height: 844 } }, { state: FIX.nightCiv, local: SEEN });
    check('night civ: «Город спит…», no bar, no selectable tiles', (await txt(p, '.tm-note-t')) === 'Город спит…' && !(await vis(p, '.tm-bar')) && await count(p, '.tm-p.is-can') === 0);
    check('night civ: dead tiles show role and out icon', (await txt(p, tile(55) + ' .tm-p-sub')) === 'Доктор' && await count(p, tile(55) + ' .tm-mark svg') === 1 && await p.locator(tile(55)).evaluate(n => n.classList.contains('is-dead')));
    check('night civ: «Покинуть игру» available', await vis(p, '.tm-quit'));
    check('night civ: log shows the earlier vote', (await txt(p, '.tm-log')).includes('Света') && (await txt(p, '.tm-log')).includes('Итог голосования'));
    await shot(p, 'mafia-night-civ-390-dark');
    await shot(p, 'mafia-night-civ-390-dark-full', true);
    await clean(p, errs, 'night civ');
    await ctx.close();
  }
}

if (want.has('day')) {
  {
    const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { state: FIX.day, local: SEEN, act: okAct(() => FIX.vote()) });
    check('day: day look, «День 2», sun, «до голосования»', (await p.locator('.tm-sky').getAttribute('data-look')) === 'day' && (await txt(p, '.tm-phase')) === 'День 2' && (await p.locator('.tm-orb').getAttribute('data-kind')) === 'sun' && (await txt(p, '.tm-till')) === 'до голосования');
    check('day: morning result «Жертва ночи: Лёша — Любовница»', (await txt(p, '.tm-news-k')) === 'Жертва ночи' && (await txt(p, '.tm-news-n')) === 'Лёша' && (await txt(p, '.tm-news .tm-role')) === 'Любовница');
    check('day: chat hint for the lead', (await txt(p, '.tm-panel')).includes('в чате группы') && (await txt(p, '.tm-panel')).includes('Вы ведёте день'));
    check('day: «живы 5 из 8»', (await txt(p, '.tm-head-n')) === 'живы 5 из 8');
    check('day: lead sees «Дальше — к голосованию»', (await txt(p, '.tm-bar [data-act="next"]')) === 'Дальше — к голосованию');
    await shot(p, 'mafia-day-lead-390-dark');
    await p.locator('.tm-bar [data-act="next"]').tap();
    await p.waitForTimeout(300);
    check('day: «Дальше» sends {act:"next"} and the vote opens', acts(log).length === 1 && acts(log)[0].act === 'next' && (await txt(p, '.tm-phase')) === 'Голосование');
    await clean(p, errs, 'day lead');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open({ viewport: { width: 390, height: 844 } }, { state: FIX.dayGuest, local: SEEN });
    check('day guest (host alive, not lead): no «Дальше»', !(await vis(p, '.tm-bar')) && (await txt(p, '.tm-panel')).includes('по таймеру'));
    await clean(p, errs, 'day guest');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open({ viewport: { width: 390, height: 844 } }, { state: FIX.dayLead, local: SEEN });
    check('day: lead (host dead) is me → «Дальше» shown', await vis(p, '.tm-bar [data-act="next"]'));
    await clean(p, errs, 'day lead not host');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open({ viewport: { width: 390, height: 844 } }, { state: FIX.dayCalm, local: SEEN });
    check('day calm: «Этой ночью никто не погиб»', (await txt(p, '.tm-news-calm')) === 'Этой ночью никто не погиб');
    await shot(p, 'mafia-day-calm-390-dark');
    await clean(p, errs, 'day calm');
    await ctx.close();
  }
}

if (want.has('vote')) {
  {
    const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { state: FIX.vote, local: SEEN, act: okAct((body, srv) => { const s = structuredClone(srv.state); s.rev++; s.acts[0].target = body.target; s.votes['20'] = body.target; return s; }) });
    check('vote: vote look, dusk sun, «до итогов»', (await p.locator('.tm-sky').getAttribute('data-look')) === 'vote' && (await p.locator('.tm-orb').getAttribute('data-kind')) === 'dusk' && (await txt(p, '.tm-till')) === 'до итогов');
    check('vote: counts on tiles, leader red', (await txt(p, tile(44) + ' .tm-badge')) === '2' && await p.locator(tile(44) + ' .tm-badge').evaluate(n => n.classList.contains('is-lead')) && (await txt(p, tile(7) + ' .tm-badge')) === '1' && !(await vis(p, tile(31) + ' .tm-badge')));
    check('vote: open votes list (who for whom, «Никого»)', await count(p, '.tm-vote') === 3 && (await txt(p, '.tm-vote.is-lead .tm-vote-n')) === 'Коля' && (await txt(p, '.tm-vote.is-lead .tm-vote-by')).includes('Петя') && (await txt(p, '.tm-votes')).includes('Никого') && (await txt(p, '.tm-votes-h .tm-head-n')) === '4 голоса');
    check('vote: me not selectable, dead not selectable', await p.locator(tile(20) + ' .tm-p-hit').isDisabled() && await p.locator(tile(55) + ' .tm-p-hit').isDisabled());
    await p.locator(tile(44) + ' .tm-p-hit').tap();
    check('vote: «Голосовать: Коля»', (await txt(p, '.tm-bar [data-act="vote"]')) === 'Голосовать: Коля');
    await shot(p, 'mafia-vote-pick-390-dark');
    await shot(p, 'mafia-vote-pick-390-dark-full', true);
    await p.locator('.tm-bar [data-act="vote"]').tap();
    await p.waitForTimeout(300);
    check('vote: sends {act:"vote", target:44}', acts(log).length === 1 && acts(log)[0].act === 'vote' && acts(log)[0].target === 44 && acts(log)[0].do === undefined, acts(log));
    check('vote: «Ваш голос: Коля», count 3', (await txt(p, '.tm-note-t')) === 'Ваш голос: Коля' && (await txt(p, tile(44) + ' .tm-badge')) === '3' && (await txt(p, '.tm-vote.is-lead .tm-vote-by')).includes('вы'));
    await clean(p, errs, 'vote');
    await ctx.close();
  }
  {
    const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { state: FIX.vote, local: SEEN, act: okAct((body, srv) => { const s = structuredClone(srv.state); s.rev++; s.acts[0].target = body.target; s.votes['20'] = body.target; return s; }) });
    await p.locator('.tm-bar [data-act="skip"]').tap();
    check('vote: «Никого» arms «Голосовать: никого»', (await txt(p, '.tm-bar [data-act="vote"]')) === 'Голосовать: никого');
    await p.locator('.tm-bar [data-act="vote"]').tap();
    await p.waitForTimeout(300);
    check('vote: «никого» sends target 0', acts(log).length === 1 && acts(log)[0].target === 0);
    check('vote: «Ваш голос: никого»', (await txt(p, '.tm-note-t')) === 'Ваш голос: никого');
    await clean(p, errs, 'vote nobody');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open({ viewport: { width: 390, height: 844 } }, { state: FIX.voteLover, local: SEEN });
    check('vote lover-blocked: explains, no bar, nothing selectable', (await txt(p, '.tm-note-s')).includes('Любовница') && !(await vis(p, '.tm-bar')) && await count(p, '.tm-p.is-can') === 0);
    await shot(p, 'mafia-vote-lover-390-dark');
    await clean(p, errs, 'vote lover');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open({ viewport: { width: 390, height: 844 } }, { state: FIX.voteVoted, local: SEEN });
    check('vote already voted: no bar, my choice marked', !(await vis(p, '.tm-bar')) && await p.locator(tile(44)).evaluate(n => n.classList.contains('is-chosen')));
    await clean(p, errs, 'vote voted');
    await ctx.close();
  }
}

if (want.has('done')) {
  for (const [w, title, mine] of [['town', 'Победа мирных', 'Вы победили'], ['mafia', 'Победа мафии', 'Вы проиграли'], ['maniac', 'Победа Маньяка', 'Вы проиграли'], ['none', 'Комната закрыта', null]]) {
    const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { state: () => FIX.done(w) });
    check(`done ${w}: banner «${title}», look ${w}`, (await txt(p, '.tm-phase')) === title && (await p.locator('.tm-sky').getAttribute('data-look')) === w);
    check(`done ${w}: no timer`, !(await vis(p, '.tm-clock')) && !(await vis(p, '.tm-orb')));
    if (mine) {
      check(`done ${w}: own result «${mine}»`, (await txt(p, '.tm-result-t')) === mine && (await txt(p, '.tm-result-s')) === 'Ваша роль — Комиссар');
      check(`done ${w}: all roles open`, await count(p, '.tm-p-sub[data-team]') === 8);
      check(`done ${w}: winners highlighted, others dimmed`, await count(p, '.tm-p.is-win') > 0 && await count(p, '.tm-p.is-lose') > 0);
      check(`done ${w}: log ends with the winner`, (await txt(p, '.tm-lg-g')).includes(title));
    } else {
      check('done none: explains, no result card', (await txt(p, '.tm-note-t')) === 'Комната закрыта' && await count(p, '.tm-result') === 0);
    }
    check(`done ${w}: «Закрыть» closes the app`, await vis(p, '.tm-bar [data-act="close"]'));
    await p.locator('.tm-bar [data-act="close"]').tap();
    check(`done ${w}: close called`, (await tgCalls(p)).includes('close'));
    const n0 = log.length;
    await p.waitForTimeout(2500);
    check(`done ${w}: polling stops`, polls(log.slice(n0)).length === 0, log.length - n0);
    await shot(p, `mafia-done-${w}-390-dark`);
    if (w === 'town') { await shot(p, 'mafia-done-town-390-dark-full', true); }
    await clean(p, errs, 'done ' + w);
    await ctx.close();
  }
}

if (want.has('out')) {
  {
    const { ctx, p, errs } = await open({ viewport: { width: 390, height: 844 } }, { state: FIX.nightDead, local: SEEN });
    check('dead: «Вы выбыли», killed at night, no actions, no leave', (await txt(p, '.tm-note-t')) === 'Вы выбыли' && (await txt(p, '.tm-note-s')).startsWith('Вас убили ночью.') && !(await vis(p, '.tm-bar')) && !(await vis(p, '.tm-quit')) && await count(p, '.tm-p.is-can') === 0);
    check('dead: role chip struck through', await p.locator('.tm-me').evaluate(n => n.classList.contains('is-out')));
    await shot(p, 'mafia-dead-night-390-dark');
    await clean(p, errs, 'dead');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open({ viewport: { width: 390, height: 844 } }, { state: FIX.voteDead, local: SEEN });
    check('dead in vote: «Город изгнал вас», votes visible, no bar', (await txt(p, '.tm-note-s')).startsWith('Город изгнал вас.') && await count(p, '.tm-vote') === 2 && !(await vis(p, '.tm-bar')));
    await clean(p, errs, 'dead vote');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open({ viewport: { width: 390, height: 844 } }, { state: FIX.nightSpectator });
    check('spectator in game: «Вы смотрите игру», no role chip, no reveal, no leave', (await txt(p, '.tm-note-t')) === 'Вы смотрите игру' && !(await vis(p, '.tm-me')) && !(await vis(p, '.tm-rv')) && !(await vis(p, '.tm-quit')) && !(await vis(p, '.tm-bar')));
    await shot(p, 'mafia-spectator-night-390-dark');
    await clean(p, errs, 'spectator');
    await ctx.close();
  }
}

if (want.has('leave')) {
  {
    const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { state: FIX.dayGuest, local: SEEN, act: okAct(() => { const s = FIX.dayGuest(); s.rev = 9; s.me.alive = false; s.players.find(x => x.id === 20).alive = false; s.players.find(x => x.id === 20).out = 'left'; return s; }) });
    await p.locator('.tm-quit').tap();
    check('leave: confirm dialog first (no showConfirm)', await vis(p, '.tm-dlg') && (await txt(p, '.tm-dlg-t')).includes('роль откроется') && acts(log).length === 0);
    await shot(p, 'mafia-leave-dialog-390-dark');
    await p.keyboard.press('Escape');
    check('leave: Esc cancels', !(await vis(p, '.tm-dlg')) && acts(log).length === 0);
    await p.locator('.tm-quit').tap();
    await p.locator('.tm-dlg .tm-btn-danger').tap();
    await p.waitForTimeout(300);
    check('leave: confirmed → {act:"leave"}', acts(log).length === 1 && acts(log)[0].act === 'leave');
    check('leave: now «Вы покинули игру»', (await txt(p, '.tm-note-s')).startsWith('Вы покинули игру.') && !(await vis(p, '.tm-quit')));
    await clean(p, errs, 'leave');
    await ctx.close();
  }
  {
    const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 844 } }, { state: FIX.dayGuest, local: SEEN, confirm: 'no', act: okAct() });
    await p.locator('.tm-quit').click();
    await p.waitForTimeout(200);
    check('leave: Telegram showConfirm used when available; «no» sends nothing', (await tgCalls(p)).includes('showConfirm') && acts(log).length === 0 && !(await vis(p, '.tm-dlg')));
    await clean(p, errs, 'leave native no');
    await ctx.close();
  }
  {
    const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 844 } }, { state: FIX.dayGuest, local: SEEN, confirm: 'yes', act: okAct() });
    await p.locator('.tm-quit').click();
    await p.waitForTimeout(300);
    check('leave: showConfirm «yes» sends leave', acts(log).length === 1 && acts(log)[0].act === 'leave');
    await clean(p, errs, 'leave native yes');
    await ctx.close();
  }
}

if (want.has('errors')) {
  for (const [status, title] of [[403, 'Откройте комнату заново'], [404, 'Комнаты больше нет']]) {
    const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 844 } }, { status, quietNet: true });
    check(`${status}: screen «${title}» with «Закрыть»`, (await txt(p, '.tm-screen-t')) === title && await vis(p, '.tm-screen .tm-btn'));
    const n0 = log.length;
    await p.waitForTimeout(2500);
    check(`${status}: no more polling`, log.length === n0, log.length - n0);
    await shot(p, `mafia-error-${status}-390-dark`);
    await clean(p, errs, 'error ' + status);
    await ctx.close();
  }
  {
    const { ctx, p, errs, log, srv } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { state: FIX.nightCop, local: SEEN, quietNet: true, act: (body, s) => { const st = structuredClone(s.state); st.rev = 5; st.phase = 'day'; st.acts = []; st.log = [...st.log, { t: 'calm', r: 2 }, { t: 'day', r: 2 }]; return { status: 409, state: st, body: { ok: false, error: 'phase', state: { ...st, now: Date.now() } } }; } });
    await p.locator(tile(44) + ' .tm-p-hit').tap();
    await p.locator('.tm-bar [data-act="check"]').tap();
    await p.waitForTimeout(400);
    check('409: state from the answer applied (now day)', (await txt(p, '.tm-phase')) === 'День 2' && acts(log).length === 1);
    check('409: short toast «Фаза уже сменилась», error haptic', (await txt(p, '.tm-toast')) === 'Фаза уже сменилась' && await p.locator('.tm-toast').evaluate(n => n.classList.contains('is-on')) && (await tgCalls(p)).includes('haptic.notify'));
    await shot(p, 'mafia-error-409-toast-390-dark');
    await clean(p, errs, '409');
    await ctx.close();
  }
  {
    const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { state: FIX.lobbySpectator, act: () => ({ status: 429, body: { ok: false, error: 'rate' } }), quietNet: true });
    await p.locator('.tm-bar [data-act="join"]').tap();
    await p.waitForTimeout(300);
    check('429 on action: toast, button usable again', (await txt(p, '.tm-toast')).startsWith('Слишком часто') && await p.locator('.tm-bar [data-act="join"]').isEnabled());
    await clean(p, errs, '429');
    await ctx.close();
  }
  {
    const { ctx, p, errs, log, srv } = await open({ viewport: { width: 390, height: 844 } }, { state: FIX.nightCiv, local: SEEN, quietNet: true });
    srv.abort = true;
    await p.waitForTimeout(7500);
    check('network: quiet retry, «Нет связи» pill after repeated failures, page kept', await p.locator('.tm-net').evaluate(n => n.classList.contains('is-on')) && (await txt(p, '.tm-phase')) === 'Ночь 2' && polls(log).length >= 3);
    srv.abort = false;
    await p.waitForTimeout(8500);
    check('network: pill hides once the server answers again', !(await p.locator('.tm-net').evaluate(n => n.classList.contains('is-on'))));
    await clean(p, errs, 'network');
    await ctx.close();
  }
  {
    const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 844 } }, { abort: true, quietNet: true, noWait: true, settle: 4000 });
    check('network on first load: skeleton + «Нет связи» pill', await count(p, '.tm-p.is-skel') === 8 && await vis(p, '.tm-net'));
    await shot(p, 'mafia-loading-offline-390-dark');
    await clean(p, errs, 'network first');
    await ctx.close();
  }
}

if (want.has('notg')) {
  {
    const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 844 } }, { noTg: true, noWait: true, settle: 600 });
    check('no Telegram: «Откройте комнату в Telegram», no requests, no close button', (await txt(p, '.tm-screen-t')) === 'Откройте комнату в Telegram' && log.length === 0 && await count(p, '.tm-screen .tm-btn') === 0);
    await shot(p, 'mafia-error-outside-390-dark');
    await clean(p, errs, 'no telegram');
    await ctx.close();
  }
  {
    const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 844 } }, { init: '', scheme: 'light', noWait: true, settle: 600 });
    check('empty initData: same screen, light scheme kept, no requests', (await txt(p, '.tm-screen-t')) === 'Откройте комнату в Telegram' && log.length === 0 && await p.evaluate(() => document.documentElement.getAttribute('data-scheme')) === 'light');
    check('empty initData: BackButton hidden', (await tgCalls(p)).includes('back.hide'));
    await shot(p, 'mafia-error-outside-390-light');
    await clean(p, errs, 'no initData');
    await ctx.close();
  }
}

if (want.has('poll')) {
  {
    const { ctx, p, errs, log, srv } = await open({ viewport: { width: 390, height: 844 } }, { state: FIX.nightCiv, local: SEEN });
    const t1 = await txt(p, '.tm-time');
    await p.waitForTimeout(1300);
    const t2 = await txt(p, '.tm-time');
    check('timer ticks locally', t1 !== t2, [t1, t2]);
    const orb1 = await p.locator('.tm-orb').evaluate(n => n.style.transform);
    check('moon placed on its arc', /translate3d\(/.test(orb1), orb1);
    const n0 = polls(log).length;
    await p.waitForTimeout(4300);
    const n1 = polls(log).length - n0;
    check('polls every 2 s while visible', n1 >= 2 && n1 <= 3, n1);
    const html0 = await p.locator('.tm-grid').evaluate(n => n.dataset.mark = 'x');
    await p.waitForTimeout(2300);
    check('same rev: grid nodes kept', (await p.locator('.tm-grid').evaluate(n => n.dataset.mark)) === 'x' && await p.locator(tile(7)).evaluate(n => !!n));
    await p.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    const h0 = polls(log).length;
    await p.waitForTimeout(4500);
    check('no polling while hidden', polls(log).length - h0 <= 1, polls(log).length - h0);
    const h1 = polls(log).length;
    srv.state = { ...FIX.day(), me: { id: 20, role: 'civ', alive: true, canVote: false }, rev: 2 };
    await p.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await p.waitForTimeout(400);
    check('visible again: polls at once and shows the new phase', polls(log).length - h1 === 1 && (await txt(p, '.tm-phase')) === 'День 2', polls(log).length - h1);
    check('phase change: haptic and light page back (dark scheme here)', (await tgCalls(p)).includes('haptic.impact') && !(await p.evaluate(() => document.documentElement.hasAttribute('data-night'))));
    const h2 = polls(log).length;
    await p.evaluate(() => window.__tgEv && window.__tgEv.activated && window.__tgEv.activated());
    await p.waitForTimeout(300);
    check('Telegram «activated» polls at once', polls(log).length - h2 === 1);
    srv.state = { ...srv.state, rev: 1, phase: 'night' };
    await p.waitForTimeout(2300);
    check('older rev ignored', (await txt(p, '.tm-phase')) === 'День 2');
    await clean(p, errs, 'poll');
    await ctx.close();
  }
}

if (want.has('photos')) {
  {
    const { ctx, p, errs, log, srv } = await open({ viewport: { width: 390, height: 844 } }, { state: FIX.lobbyGuest, photos: { 7: 'https://t.me/i/userpic/320/petya.jpg', 44: 'https://maknemy.com/img/u/44.jpg', 31: 'javascript:alert(1)', 55: 'https://evil.example/x.jpg' }, clock: true, settle: 900 });
    const ph = log.filter(x => x.photos === true);
    check('photos: asked once with initData and game', ph.length === 1 && ph[0].init === INIT && ph[0].game === GAME, ph);
    await p.waitForTimeout(400);
    check('photos: t.me and maknemy.com shown, others keep the letter', await count(p, tile(7) + ' .tm-ava.has-img img') === 1 && await count(p, tile(44) + ' .tm-ava.has-img img') === 1 && await count(p, tile(31) + ' img') === 0 && await count(p, tile(55) + ' img') === 0 && await count(p, tile(20) + ' img') === 0);
    await shot(p, 'mafia-lobby-photos-390-dark');
    srv.state = { ...FIX.lobbyGuest(), players: players(6), rev: 2 };
    await p.clock.fastForward(2500);
    await p.waitForTimeout(300);
    check('photos: not re-asked at once when a player joins (rate limit)', log.filter(x => x.photos === true).length === 1);
    await p.clock.fastForward(41000);
    await p.waitForTimeout(500);
    check('photos: asked again later for the new player', log.filter(x => x.photos === true).length === 2);
    const n = log.filter(x => x.photos === true).length;
    await p.clock.fastForward(60000);
    await p.waitForTimeout(400);
    check('photos: not asked again for the same set', log.filter(x => x.photos === true).length === n);
    await clean(p, errs, 'photos');
    await ctx.close();
  }
}

if (want.has('widths')) {
  for (const [w, h] of [[320, 640], [360, 740], [390, 844], [430, 932], [600, 760]]) {
    for (const [name, fix] of [['lobbyFull', FIX.lobbyFull], ['nightDon', FIX.nightDon], ['vote', FIX.vote], ['doneTown', () => FIX.done('town')]]) {
      const { ctx, p, errs } = await open({ viewport: { width: w, height: h }, isMobile: w < 600, hasTouch: w < 600 }, { state: fix, local: SEEN });
      if (name === 'vote') { await p.locator(tile(31) + ' .tm-p-hit').click(); }
      const o = await noOverflow(p);
      check(`${w}px ${name}: no horizontal overflow`, o.sw <= o.iw && o.bad.length === 0, o);
      const small = await smallTargets(p);
      check(`${w}px ${name}: touch targets ≥ 44 px`, small.length === 0, small);
      const fit = await p.evaluate(() => {
        const cap = document.querySelector('.tm-cap').getBoundingClientRect();
        const clock = document.querySelector('.tm-clock');
        const c = clock && !clock.hidden ? clock.getBoundingClientRect() : null;
        const ph = document.querySelector('.tm-phase');
        const sky = document.querySelector('.tm-sky-in').getBoundingClientRect();
        const sub = document.querySelector('.tm-sub').getBoundingClientRect();
        return { phaseFits: ph.scrollWidth <= ph.clientWidth + 1, noClash: !c || cap.right <= c.left + 1, subIn: sub.bottom <= sky.bottom - 30 };
      });
      check(`${w}px ${name}: sky caption fits and clears the clock`, fit.phaseFits && fit.noClash && fit.subIn, fit);
      if (name === 'vote') {
        const bar = await p.evaluate(() => { const r = document.querySelector('.tm-bar').getBoundingClientRect(); return { bottom: r.bottom, ih: innerHeight }; });
        check(`${w}px vote: action bar sticks to the bottom`, Math.abs(bar.bottom - bar.ih) <= 1, bar);
      }
      if (w === 320 || w === 600) { await shot(p, `mafia-${name}-${w}-dark`); }
      await clean(p, errs, `${w}px ${name}`);
      await ctx.close();
    }
  }
  {
    const { ctx, p, errs } = await open({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true }, { state: FIX.nightMafia });
    await p.locator('.tm-card').tap();
    await p.waitForTimeout(1100);
    const r = await p.evaluate(() => { const c = document.querySelector('.tm-card').getBoundingClientRect(); const ok = document.querySelector('.tm-rv-ok').getBoundingClientRect(); const f = document.querySelector('.tm-card-face'); return { cardBottom: c.bottom, okBottom: ok.bottom, ih: innerHeight, faceFits: f.scrollHeight <= f.clientHeight + 1 }; });
    check('320x568: role card and «Понятно» fit, face content fits', r.okBottom <= r.ih + 0.5 && r.faceFits, r);
    await shot(p, 'mafia-reveal-face-mafia-320-dark');
    await clean(p, errs, 'reveal 320');
    await ctx.close();
  }
}

if (want.has('light')) {
  for (const [name, fix] of [['lobby-host', FIX.lobbyHost], ['day', FIX.day], ['vote', FIX.vote], ['done-town', () => FIX.done('town')], ['done-mafia', () => FIX.done('mafia')], ['night-mafia', FIX.nightMafia]]) {
    const { ctx, p, errs } = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, { state: fix, scheme: 'light', local: SEEN });
    const sch = await p.evaluate(() => document.documentElement.getAttribute('data-scheme'));
    check(`light ${name}: scheme ${name.startsWith('night') ? 'dark (night)' : 'light'}`, sch === (name.startsWith('night') ? 'dark' : 'light'), sch);
    if (!name.startsWith('night')) { check(`light ${name}: header colour #edf1f8`, (await tgCalls(p)).includes('setHeaderColor:#edf1f8')); }
    if (name === 'vote') { await p.locator(tile(44) + ' .tm-p-hit').tap(); }
    await shot(p, `mafia-${name}-390-light`);
    await clean(p, errs, 'light ' + name);
    await ctx.close();
  }
  {
    const { ctx, p, errs, srv } = await open({ viewport: { width: 390, height: 844 } }, { state: FIX.dayGuest, scheme: 'light', local: SEEN });
    srv.state = { ...FIX.nightCop(), rev: 7 };
    await p.waitForTimeout(2400);
    check('light: night turns the page dark, header #040915', await p.evaluate(() => document.documentElement.getAttribute('data-scheme')) === 'dark' && (await tgCalls(p)).includes('setHeaderColor:#040915'));
    srv.state = { ...FIX.dayGuest(), rev: 8 };
    await p.waitForTimeout(2400);
    check('light: morning brings the light page back', await p.evaluate(() => document.documentElement.getAttribute('data-scheme')) === 'light');
    await clean(p, errs, 'light night switch');
    await ctx.close();
  }
}

if (want.has('motion')) {
  {
    const { ctx, p, errs } = await open({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' }, { state: FIX.nightCop });
    const d = await p.evaluate(() => getComputedStyle(document.querySelector('.tm-card-in')).transitionDuration);
    check('reduced motion: card flip has no transition', d === '0s', d);
    await p.locator('.tm-card').click();
    await p.waitForTimeout(80);
    check('reduced motion: face shown at once', await p.locator('.tm-rv').evaluate(n => n.classList.contains('is-open')) && await vis(p, '.tm-rv-ok'));
    const orb = await p.evaluate(() => getComputedStyle(document.querySelector('.tm-orb')).transitionDuration);
    check('reduced motion: orb jumps without transition', orb.split(',').every(x => x.trim() === '0s'), orb);
    await clean(p, errs, 'motion');
    await ctx.close();
  }
}

if (want.has('shots')) {
  const extra = [['lobby-host6', FIX.lobbyHost6], ['night-lover-chosen', () => night('lover', [{ do: 'visit', target: 31, options: opts(20) }])]];
  for (const [name, fix] of extra) {
    const { ctx, p, errs } = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, { state: fix, local: SEEN });
    await shot(p, `mafia-${name}-390-dark`);
    await clean(p, errs, 'shot ' + name);
    await ctx.close();
  }
}

console.log(fails ? `FAILED ${fails}` : 'ALL PASSED');
await b.close();
process.exitCode = fails ? 1 : 0;
