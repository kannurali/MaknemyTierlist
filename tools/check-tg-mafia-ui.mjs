// Browser check for the «Мафия» room of the Mini App (/tg-app?tgWebAppStartParam=mf12):
// lobby (host / guest / spectator / full), the role card, night for every role,
// day, vote, the end for every winner, a dead player and a spectator in a running
// game, errors (no Telegram, empty initData, 403, 404, 409, 429, network), polling,
// photos, the room chat (tabs, reasons, send, poll, 409 / 429, wipe at the end),
// the game's own lines in the room chat (night, deaths, day, vote and its result),
// 320-600 px, dark / light and reduced motion.
// telegram-web-app.js is a stub that records calls, the page gets the site's
// Telegram CSP from public_html/.htaccess and /api/cm_mafia.php is answered by
// page.route from fixture states, so no real room is touched.
//
//   node tools/check-tg-mafia-ui.mjs [static,lobby,reveal,night,day,vote,done,out,leave,errors,notg,poll,photos,chat,sys,widths,light,motion,shots] [http://127.0.0.1:9501] [out-dir]
//
// Needs a PHP server over public_html and Playwright next to this script
// (tools/node_modules, Chrome through channel: 'chrome').
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ALL = 'static,lobby,reveal,night,day,vote,done,out,leave,errors,notg,poll,photos,chat,sys,widths,light,motion,shots';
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

let MID = 100;
function msg(from, text, chan = 'all', ago = 60000) {
  return { id: ++MID, from, name: (PEOPLE.find(x => x.id === from) || { name: 'Игрок' }).name, chan, text, at: Date.now() - ago };
}
const TEAM = new Set(['mafia', 'don']);
function talkOf(s) {
  if (Array.isArray(s.talk)) { return s.talk; }
  const me = s.me;
  if (!me) { return []; }
  if (s.phase === 'lobby') { return ['all']; }
  if (s.phase === 'day' || s.phase === 'vote') { return me.alive === false ? [] : ['all']; }
  if (s.phase === 'night') { return me.alive !== false && TEAM.has(me.role) ? ['mafia'] : []; }
  return [];
}
function hearOf(s) {
  if (Array.isArray(s.hear)) { return s.hear; }
  if (s.phase === 'done') { return []; }
  return s.me && s.phase !== 'lobby' && TEAM.has(s.me.role) ? ['all', 'mafia'] : ['all'];
}
function view(srv, body) {
  const s = srv.state;
  const out = { ...s, now: Date.now(), talk: talkOf(s), hear: hearOf(s) };
  if (typeof body.chat === 'number') {
    const list = srv.chat.filter(m => out.hear.includes(m.chan));
    out.chat = body.chat > 0 ? list.filter(m => m.id > body.chat) : list.slice(-200);
  }
  return out;
}
function sayErr(s, chan) {
  if (s.phase === 'done') { return 'over'; }
  if (chan !== 'all' && chan !== 'mafia') { return 'chan'; }
  if (!s.me) { return 'player'; }
  if (talkOf(s).includes(chan)) { return ''; }
  if (s.me.alive === false) { return 'dead'; }
  return chan === 'mafia' && !TEAM.has(s.me.role) ? 'chan' : 'phase';
}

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
  const srv = { state: cfg.state ? cfg.state() : FIX.lobbyHost(), act: cfg.act || null, photos: cfg.photos || {}, status: cfg.status || 0, abort: !!cfg.abort, photoStatus: cfg.photoStatus || 200, chat: cfg.chat ? cfg.chat() : [], say: cfg.say || null };
  p.on('console', m => {
    if (m.type() !== 'error' && m.type() !== 'warning') { return; }
    if (m.text().includes('Failed to load resource') && (srv.status || srv.abort || cfg.quietNet)) { return; }
    errs.push(m.type() + ': ' + m.text());
  });
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));
    window.__rv = [];
    new MutationObserver(ms => {
      for (const m of ms) {
        if (m.type === 'attributes' && m.target.classList && m.target.classList.contains('tm-rv')) { window.__rv.push([m.attributeName, m.target.getAttribute(m.attributeName), Math.round(performance.now())]); }
        if (m.type === 'childList') { for (const n of m.addedNodes) { if (n.classList && n.classList.contains('tm-rv')) { window.__rv.push(['open', n.getAttribute('data-deal'), Math.round(performance.now())]); } } }
        if (m.type === 'childList' && m.target.classList && m.target.classList.contains('tm-card-emb') && m.target.querySelector('path')) { window.__rv.push(['emb', m.target.querySelector('path').getAttribute('d').slice(0, 14), Math.round(performance.now())]); }
      }
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-deal', 'data-fx'] });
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
    if (typeof body.say === 'string') {
      if (srv.say) {
        const res = srv.say(body, srv);
        await r.fulfill({ status: res.status || 200, contentType: 'application/json', body: JSON.stringify(res.body) });
        return;
      }
      const err = sayErr(srv.state, body.chan);
      if (err) {
        await r.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ ok: false, error: err, state: view(srv, body) }) });
        return;
      }
      const me = srv.state.me.id;
      srv.chat.push({ id: Math.max(MID, ...srv.chat.map(m => m.id)) + 1, from: me, name: (PEOPLE.find(x => x.id === me) || { name: 'Игрок' }).name, chan: body.chan, text: body.say, at: Date.now() });
      MID = srv.chat[srv.chat.length - 1].id;
      await r.fulfill({ json: view(srv, body) });
      return;
    }
    if (body.act && srv.act) {
      const res = srv.act(body, srv);
      if (res && res.state) { srv.state = res.state; }
      await r.fulfill({ status: res && res.status || 200, contentType: 'application/json', body: JSON.stringify(res && res.body ? res.body : view(srv, body)) });
      return;
    }
    await r.fulfill({ json: view(srv, body) });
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
const polls = log => log.filter(x => !x.act && !x.photos && typeof x.say !== 'string');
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
  const js = fs.readFileSync(path.join(PUB, 'js', 'tg-mafia.js'), 'utf8').split(String.fromCharCode(13)).join('');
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
  const ROLE_FIX = [
    ['civ', FIX.nightCiv, 'Мирный', 'Мирные'],
    ['mafia', FIX.nightMafia, 'Мафия', null],
    ['don', FIX.nightDon, 'Дон', 'Мафия'],
    ['doctor', FIX.nightDoctor, 'Доктор', 'Мирные'],
    ['cop', FIX.nightCop, 'Комиссар', 'Мирные'],
    ['maniac', FIX.nightManiac, 'Маньяк', 'Сам за себя'],
    ['lover', FIX.nightLover, 'Любовница', 'Мирные']
  ];
  const rvLog = p => p.evaluate(() => window.__rv || []);
  const dealDone = p => p.waitForFunction(() => { const r = document.querySelector('.tm-rv'); return r && r.getAttribute('data-deal') === 'done'; }, null, { timeout: 4000 }).then(() => true, () => false);
  {
    const { ctx, p, errs } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { state: FIX.nightMafia, settle: 120 });
    check('reveal: card shown on first sight of the role', await vis(p, '.tm-rv') && !(await p.locator('.tm-rv').evaluate(n => n.classList.contains('is-open'))));
    const dealing = await p.evaluate(() => { const r = document.querySelector('.tm-rv'); return { cls: r.classList.contains('is-deal'), anim: document.querySelector('.tm-card').getAnimations().map(a => a.animationName) }; });
    check('reveal: card is dealt (flies in from above)', dealing.cls && dealing.anim.includes('tm-deal'), dealing);
    check('reveal: deal finishes', await dealDone(p));
    const embs = (await rvLog(p)).filter(x => x[0] === 'emb').map(x => x[1]);
    check('reveal: back shuffles role silhouettes', new Set(embs).size >= 6, embs);
    const lg = await rvLog(p);
    const t0 = (lg.find(x => x[0] === 'open') || [])[2];
    const t1 = (lg.find(x => x[0] === 'data-deal' && x[1] === 'done') || [])[2];
    check('reveal: deal + shuffle take 0.9-1.5 s', t0 !== undefined && t1 - t0 >= 900 && t1 - t0 <= 1500, { t0, t1 });
    check('reveal: back ends on «?», tap hint, «Понятно» hidden', (await p.locator('.tm-card-emb path').first().getAttribute('d')).startsWith('M9.3') && (await txt(p, '.tm-card-tap')) === 'Нажмите, чтобы открыть' && !(await vis(p, '.tm-rv-ok')));
    check('reveal: selection haptics while shuffling', (await tgCalls(p)).filter(x => x === 'haptic.select').length >= 3);
    check('reveal: page behind locked', await p.evaluate(() => document.documentElement.classList.contains('tm-lock')));
    await shot(p, 'mafia-reveal-back-390-dark');
    await p.keyboard.press('Escape');
    check('reveal: Esc does not close an unopened card', await vis(p, '.tm-rv'));
    const before = (await tgCalls(p)).length;
    const tap = Date.now();
    await p.locator('.tm-card').tap();
    check('reveal: effect starts on flip', await p.locator('.tm-rv').evaluate(n => n.classList.contains('is-fx') && n.getAttribute('data-fx') === 'run'));
    await p.locator('.tm-rv-ok').waitFor({ state: 'visible', timeout: 900 });
    check('reveal: «Понятно» shows within 0.9 s', Date.now() - tap < 900, Date.now() - tap);
    const fxDone = await p.waitForFunction(() => document.querySelector('.tm-rv').getAttribute('data-fx') === 'done', null, { timeout: 2500 }).then(() => Date.now() - tap, () => -1);
    check('reveal: effect ends within 2 s', fxDone > 0 && fxDone <= 2000, fxDone);
    await p.waitForTimeout(300);
    const running = await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest('.tm-card') && a.effect.getComputedTiming().iterations !== Infinity).length);
    check('reveal: no card animation left running', running === 0, running);
    check('reveal: face is the mafia card', await p.locator('.tm-card-face').getAttribute('data-role') === 'mafia' && (await txt(p, '.tm-card-name')) === 'Мафия' && await count(p, '.tm-card-team') === 0);
    check('reveal: mafia sees teammates on the card', (await txt(p, '.tm-card-mates')).includes('Дима') && (await txt(p, '.tm-card-mates')).includes('Дон'));
    const hap = (await tgCalls(p)).slice(before);
    check('reveal: mafia haptic pattern (two heavy hits), remembered in localStorage', hap.filter(x => x === 'haptic.impact').length >= 2 && await p.evaluate(() => localStorage.getItem('tm-role-12')) === '1', hap);
    check('reveal: «Понятно» focused and named', await p.evaluate(() => document.activeElement && document.activeElement.classList.contains('tm-rv-ok') && document.activeElement.textContent === 'Понятно'));
    await shot(p, 'mafia-reveal-face-mafia-390-dark');
    await p.locator('.tm-rv-ok').tap();
    check('reveal: «Понятно» closes', !(await vis(p, '.tm-rv')) && !(await p.evaluate(() => document.documentElement.classList.contains('tm-lock'))));
    check('reveal: role chip shows a mini picture of the role', await count(p, '.tm-me-ico[data-role="mafia"] svg.tm-art.is-mini') === 1 && await count(p, '.tm-me-ico .tm-art .fx') === 0);
    await p.reload({ waitUntil: 'load' });
    await p.waitForTimeout(700);
    check('reveal: not shown again after reload', !(await vis(p, '.tm-rv')) && await vis(p, '.tm-me'));
    await p.locator('.tm-me-card').tap();
    const again = await p.evaluate(() => { const r = document.querySelector('.tm-rv'); return { open: r.classList.contains('is-open'), still: r.classList.contains('is-still'), deal: r.classList.contains('is-deal'), fx: r.getAttribute('data-fx'), anims: document.querySelector('.tm-card').getAnimations().length + document.querySelector('.tm-card-face').getAnimations({ subtree: true }).length }; });
    check('reveal: role chip opens the same face directly, no deal, no effect', again.open && again.still && !again.deal && again.fx === 'done' && again.anims === 0 && await vis(p, '.tm-rv-ok') && (await p.locator('.tm-card-face').getAttribute('data-role')) === 'mafia', again);
    await p.keyboard.press('Escape');
    check('reveal: Esc closes an open card', !(await vis(p, '.tm-rv')));
    await clean(p, errs, 'reveal mafia');
    await ctx.close();
  }
  const sigs = {};
  for (const [name, fix, role, team] of ROLE_FIX) {
    const { ctx, p, errs } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { state: fix });
    await dealDone(p);
    await p.locator('.tm-card').tap();
    await p.waitForFunction(() => document.querySelector('.tm-rv').getAttribute('data-fx') === 'done', null, { timeout: 2500 }).catch(() => {});
    await p.waitForTimeout(200);
    const f = await p.evaluate(() => {
      const face = document.querySelector('.tm-card-face');
      const art = face.querySelector('.tm-cf-art');
      const svg = art.querySelector('svg.tm-art');
      const fits = face.scrollHeight <= face.clientHeight + 1;
      const ar = art.getBoundingClientRect();
      const fr = face.getBoundingClientRect();
      return { role: face.getAttribute('data-role'), team: face.getAttribute('data-team'), shapes: svg.querySelectorAll('path,circle,ellipse,rect').length, sig: [...svg.querySelectorAll('path,circle,ellipse,rect')].map(n => n.tagName + (n.getAttribute('d') || '').slice(0, 12)).join('|'), bg: getComputedStyle(art).backgroundImage, faceBg: getComputedStyle(face).backgroundImage, corners: art.querySelectorAll('.tm-cf-c svg').length, artShare: ar.height / fr.height, fits };
    });
    sigs[name] = f;
    check(`reveal ${name}: face data-role «${name}»`, f.role === name, f.role);
    check(`reveal ${name}: ${role}${team ? ', team «' + team + '»' : ''}`, (await txt(p, '.tm-card-name')) === role && (team ? (await txt(p, '.tm-card-team')) === team : await count(p, '.tm-card-team') === 0) && (await txt(p, '.tm-card-say')).length > 20);
    check(`reveal ${name}: illustration fills the top part, corner marks, text fits`, f.shapes >= 8 && f.corners === 2 && f.artShare >= 0.38 && f.artShare <= 0.7 && f.fits, { shapes: f.shapes, corners: f.corners, share: f.artShare.toFixed(2), fits: f.fits });
    check(`reveal ${name}: mates only on mafia cards`, (await count(p, '.tm-card-mates')) === (team === 'Мирные' || team === 'Сам за себя' ? 0 : 1));
    await shot(p, `mafia-reveal-face-${name}-390-dark`);
    await clean(p, errs, 'reveal ' + name);
    await ctx.close();
  }
  const names = Object.keys(sigs);
  check('reveal: 7 roles give 7 different faces (picture and palette)', names.length === 7 && new Set(names.map(n => sigs[n].sig)).size === 7 && new Set(names.map(n => sigs[n].bg)).size === 7 && new Set(names.map(n => sigs[n].faceBg)).size === 7, names.map(n => n + ':' + sigs[n].shapes));
  const freeze = (p, ms) => p.evaluate(t => { for (const a of document.getAnimations()) { if (a.playState !== 'running' && a.playState !== 'paused') { continue; } a.pause(); a.currentTime = t; } }, ms);
  const thaw = p => p.evaluate(() => { for (const a of document.getAnimations()) { a.play(); } });
  for (const [name, fix] of [['mafia', FIX.nightMafia], ['lover', FIX.nightLover], ['cop', FIX.nightCop]]) {
    const { ctx, p, errs } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { state: fix, noWait: true, settle: 1 });
    await p.locator('.tm-rv').waitFor({ state: 'attached', timeout: 8000 });
    await freeze(p, 110);
    await shot(p, `mafia-anim-${name}-1-deal-390-dark`);
    await thaw(p);
    await dealDone(p);
    await p.locator('.tm-card').tap();
    await p.waitForTimeout(30);
    await freeze(p, 140);
    await shot(p, `mafia-anim-${name}-2-flip-390-dark`);
    await freeze(p, 480);
    await shot(p, `mafia-anim-${name}-3-effect-390-dark`);
    await thaw(p);
    await clean(p, errs, 'anim ' + name);
    await ctx.close();
  }
  for (const [name, role] of [['cop', 'cop'], ['lover', 'lover'], ['don', 'don']]) {
    const st = () => ({ ...FIX.dayGuest(), me: { id: 20, role, alive: true, canVote: false }, players: FIX.dayGuest().players.map(pl => pl.id === 20 ? { ...pl, role } : pl) });
    const { ctx, p, errs } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { state: st, scheme: 'light', local: SEEN });
    check(`reveal light ${name}: page is light`, await p.evaluate(() => document.documentElement.getAttribute('data-scheme')) === 'light');
    await p.locator('.tm-me-card').tap();
    check(`reveal light ${name}: face from the role chip`, (await p.locator('.tm-card-face').getAttribute('data-role')) === role && await vis(p, '.tm-rv-ok'));
    const bg = await p.evaluate(() => getComputedStyle(document.querySelector('.tm-rv')).backgroundColor);
    check(`reveal light ${name}: light backdrop`, /rgba\(237, 241, 248/.test(bg), bg);
    await shot(p, `mafia-reveal-face-${name}-390-light`);
    await clean(p, errs, 'reveal light ' + name);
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
    check('day: chat hint for the lead', (await txt(p, '.tm-panel')).includes('в чате комнаты') && (await txt(p, '.tm-panel')).includes('Вы ведёте день'));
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

if (want.has('chat')) {
  const KEY = 'tm-chat-' + GAME;
  const bubbles = p => p.evaluate(() => [...document.querySelectorAll('.tm-chat-list .tm-msg')].map(n => ({ id: +n.dataset.id, mine: n.classList.contains('is-mine'), join: n.classList.contains('is-join'), name: (n.querySelector('.tm-msg-n') || {}).textContent || '', text: n.querySelector('.tm-msg-t').firstChild.textContent, at: n.querySelector('.tm-msg-at').textContent })));
  const chatOpen = p => p.evaluate(() => { const c = document.querySelector('.tm-chat'); return !!c && !c.hidden && getComputedStyle(c).display !== 'none'; });
  const says = log => log.filter(x => typeof x.say === 'string');
  const atEnd = p => p.evaluate(() => { const l = document.querySelector('.tm-chat-list'); return l.scrollHeight - l.scrollTop - l.clientHeight < 41; });
  const geo = p => p.evaluate(() => {
    const r = s => { const n = document.querySelector(s); if (!n || n.hidden || !n.getClientRects().length) { return null; } const b = n.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right }; };
    const hit = s => { const n = document.querySelector(s); if (!n || !n.getClientRects().length) { return false; } const b = n.getBoundingClientRect(); const e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !!e && (e === n || n.contains(e)); };
    return { ih: innerHeight, iw: innerWidth, sw: document.documentElement.scrollWidth, chat: r('.tm-chat'), dock: r('.tm-dock'), form: r('.tm-chat-form'), head: r('.tm-chat-head'), clock: r('.tm-chat-clock'), x: r('.tm-chat-x'), barHit: hit('.tm-bar .tm-btn'), clockHit: hit('.tm-chat-clock') };
  });
  const inside = g => !!g.chat && g.chat.left >= 0 && g.chat.right <= g.iw && g.chat.top >= 0 && (!g.dock || g.chat.bottom <= g.dock.top + 1) && g.sw <= g.iw && (!g.x || g.x.right <= g.chat.right + 0.5);

  {
    const seed = () => [msg(7, 'Всем привет! Ждём ещё двоих'), msg(31, '<b>жирный</b><img src=x>', 'all', 50000), msg(20, 'Я тут', 'all', 40000)];
    const { ctx, p, errs, log, srv } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { state: FIX.lobbyGuest, chat: seed });
    check('chat lobby: first request asks the chat from 0', polls(log)[0] && polls(log)[0].chat === 0, polls(log)[0]);
    await p.waitForTimeout(2300);
    const lastPoll = polls(log)[polls(log).length - 1];
    check('chat lobby: later polls send the last message id', lastPoll.chat === srv.chat[2].id, lastPoll);
    check('chat lobby: hint points to the room chat, not the group', (await txt(p, '.tm-hint')).includes('чате комнаты') && !(await txt(p, '.tm-panel')).includes('чате группы'));
    check('chat lobby: «Чат» next to «Выйти из комнаты», badge 2 unread (own message not counted)', await vis(p, '.tm-dock [data-act="chat"]') && (await txt(p, '.tm-chat-btn .tm-chat-lbl')) === 'Чат' && (await txt(p, '.tm-chat-btn .tm-badge')) === '2' && await vis(p, '.tm-bar [data-act="leave"]'));
    check('chat lobby: button label for screen readers', (await p.locator('.tm-chat-btn').getAttribute('aria-label')) === 'Чат комнаты, 2 новых' && (await p.locator('.tm-chat-btn').getAttribute('aria-expanded')) === 'false');
    await p.locator('.tm-chat-btn').tap();
    await p.waitForTimeout(400);
    check('chat lobby: panel opens, single «Чат комнаты» title, no tabs', await chatOpen(p) && (await txt(p, '.tm-chat-t')) === 'Чат комнаты' && !(await vis(p, '.tm-chat-tabs')) && (await p.locator('.tm-chat-btn').getAttribute('aria-expanded')) === 'true');
    const b0 = await bubbles(p);
    check('chat lobby: 3 messages, mine on the right without a name', b0.length === 3 && b0[2].mine && b0[2].name === '' && !b0[0].mine && b0[0].name === 'Петя' && /^\d\d:\d\d$/.test(b0[0].at), b0);
    check('chat lobby: markup in a message stays plain text', b0[1].text === '<b>жирный</b><img src=x>' && await count(p, '.tm-chat-list b') === 0 && await count(p, '.tm-chat-list img[src="x"]') === 0);
    check('chat lobby: badge gone once read, stored per game', !(await vis(p, '.tm-chat-btn .tm-badge')) && JSON.parse(await p.evaluate(k => localStorage.getItem(k), KEY)).all === srv.chat[2].id);
    check('chat lobby: Telegram back button closes the chat', (await tgCalls(p)).includes('back.show') && (await tgCalls(p)).includes('back.onClick'));
    const inp = await p.locator('.tm-chat-in').evaluate(n => ({ max: n.maxLength, fs: parseFloat(getComputedStyle(n).fontSize), hint: n.getAttribute('enterkeyhint'), ph: n.placeholder }));
    check('chat lobby: input 16px, max 300, «send» key, placeholder', inp.max === 300 && inp.fs >= 16 && inp.hint === 'send' && inp.ph === 'Сообщение', inp);
    check('chat lobby: send disabled while empty', await p.locator('.tm-chat-send').isDisabled());
    const g0 = await geo(p);
    check('chat lobby: panel above the dock, action bar and timer stay visible and clickable', inside(g0) && g0.barHit && g0.clockHit && /^\d+:\d\d$/.test(await txt(p, '.tm-chat-time')), g0);
    const small = await smallTargets(p);
    check('chat lobby: touch targets in the chat ≥ 44 px', small.length === 0, small);
    await shot(p, 'mafia-chat-lobby-390-dark');
    await p.locator('.tm-chat-in').fill('  Привет,   всем!  ');
    await p.locator('.tm-chat-in').press('Enter');
    await p.waitForTimeout(500);
    const s0 = says(log)[0];
    check('chat lobby: Enter sends {say, chan:"all", chat:<last id>}', !!s0 && s0.say === 'Привет, всем!' && s0.chan === 'all' && s0.chat === srv.chat[2].id && s0.init === INIT && s0.game === GAME && !s0.act, s0);
    const b1 = await bubbles(p);
    check('chat lobby: my message shows once, on the right, input cleared and still focused', b1.length === 4 && b1[3].mine && b1[3].text === 'Привет, всем!' && (await p.locator('.tm-chat-in').inputValue()) === '' && await p.evaluate(() => document.activeElement && document.activeElement.classList.contains('tm-chat-in')), b1);
    await p.waitForTimeout(2300);
    check('chat lobby: no duplicates after the next poll', (await bubbles(p)).length === 4);
    srv.chat.push(msg(44, 'Я тоже в игре', 'all', 0));
    await p.waitForTimeout(2300);
    const b2 = await bubbles(p);
    check('chat lobby: a message from the poll arrives, list stays at the end', b2.length === 5 && b2[4].text === 'Я тоже в игре' && await atEnd(p) && !(await vis(p, '.tm-chat-new')), b2.length);
    for (let i = 0; i < 14; i++) { srv.chat.push(msg(i % 2 ? 7 : 61, 'Сообщение ' + (i + 1), 'all', 0)); }
    await p.waitForTimeout(2300);
    await p.locator('.tm-chat-list').evaluate(n => { n.scrollTop = 0; });
    await p.waitForTimeout(150);
    srv.chat.push(msg(72, 'Новое снизу', 'all', 0));
    await p.waitForTimeout(2300);
    check('chat lobby: scrolled up → «Новые сообщения» pill instead of a jump', await vis(p, '.tm-chat-new') && (await p.locator('.tm-chat-list').evaluate(n => n.scrollTop)) < 10);
    await shot(p, 'mafia-chat-new-pill-390-dark');
    await p.locator('.tm-chat-new').tap();
    await p.waitForTimeout(700);
    check('chat lobby: the pill scrolls to the end and hides', await atEnd(p) && !(await vis(p, '.tm-chat-new')));
    await p.locator('.tm-chat-x').tap();
    await p.waitForTimeout(150);
    check('chat lobby: × closes, back button hidden again', !(await chatOpen(p)) && (await tgCalls(p)).includes('back.offClick') && (await p.locator('.tm-chat-btn').getAttribute('aria-expanded')) === 'false');
    srv.chat.push(msg(7, 'Начинаем?', 'all', 0));
    await p.waitForTimeout(2300);
    check('chat lobby: closed chat counts the new message on the button', (await txt(p, '.tm-chat-btn .tm-badge')) === '1');
    await p.locator('.tm-chat-btn').tap();
    await p.locator('.tm-chat-in').focus();
    await p.keyboard.press('Escape');
    await p.waitForTimeout(150);
    check('chat lobby: Esc closes the chat and returns focus to the button', !(await chatOpen(p)) && await p.evaluate(() => document.activeElement && document.activeElement.classList.contains('tm-chat-btn')));
    await clean(p, errs, 'chat lobby');
    await ctx.close();
  }
  {
    const seed = () => [msg(7, 'Утром проверим Колю', 'all', 600000), msg(44, 'Ага, конечно', 'all', 590000), msg(61, 'Убираем Комиссара?', 'mafia', 40000), msg(20, 'Сначала Доктора, он мешает', 'mafia', 30000), msg(61, 'Ок, тогда Петю', 'mafia', 20000)];
    const { ctx, p, errs, log, srv } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { state: FIX.nightMafia, local: SEEN, chat: seed });
    check('chat night mafia: badge counts both chats, red when the secret chat has news', (await txt(p, '.tm-chat-btn .tm-badge')) === '4' && await p.locator('.tm-chat-btn').evaluate(n => n.classList.contains('has-mafia')));
    await p.locator('.tm-chat-btn').tap();
    await p.waitForTimeout(400);
    check('chat night mafia: tabs «Общий» / «Мафия», «Мафия» chosen at night', await vis(p, '.tm-chat-tabs') && (await p.locator('.tm-chat-tab[data-chan="mafia"]').getAttribute('aria-selected')) === 'true' && (await p.locator('.tm-chat').getAttribute('data-chan')) === 'mafia');
    const bm = await bubbles(p);
    check('chat night mafia: only the secret messages, red look, «only Mafia and Don» note', bm.length === 3 && bm.every(x => x.text !== 'Утром проверим Колю') && (await txt(p, '.tm-chat-note')).includes('только Мафия') && /rgb\(29, 11, 16\)/.test(await p.locator('.tm-chat').evaluate(n => getComputedStyle(n).backgroundImage)), bm);
    check('chat night mafia: own secret message red on the right', await p.locator('.tm-chat-list .tm-msg.is-mine .tm-msg-b').evaluate(n => /rgb\(2[0-9]{2}, [0-9]{2}, [0-9]{2}\)/.test(getComputedStyle(n).backgroundImage)));
    check('chat night mafia: general tab badge shows 2 unread', (await txt(p, '.tm-chat-tab[data-chan="all"] .tm-badge')) === '2');
    const g = await geo(p);
    check('chat night mafia: kill bar and timer stay visible', inside(g) && g.barHit && g.clockHit && (await txt(p, '.tm-bar [data-act="kill"]')) === 'Выберите игрока', g);
    await shot(p, 'mafia-chat-night-mafia-390-dark');
    await p.locator('.tm-chat-in').fill('Принято');
    await p.locator('.tm-chat-send').tap();
    await p.waitForTimeout(500);
    check('chat night mafia: send goes to chan "mafia"', says(log).length === 1 && says(log)[0].chan === 'mafia' && (await bubbles(p)).pop().text === 'Принято');
    await p.locator('.tm-chat-tab[data-chan="all"]').tap();
    await p.waitForTimeout(200);
    check('chat night mafia: general tab is read-only at night with the reason', (await txt(p, '.tm-chat-why')) === 'Ночью город спит — общий чат молчит' && !(await vis(p, '.tm-chat-form')) && (await bubbles(p)).length === 2);
    check('chat night mafia: haptic on tab switch', (await tgCalls(p)).includes('haptic.select'));
    await clean(p, errs, 'chat night mafia');
    await ctx.close();
  }
  {
    const seed = () => [msg(7, 'Утром проверим Колю', 'all', 600000), msg(61, 'Убираем Комиссара?', 'mafia', 40000)];
    const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { state: FIX.nightCiv, local: SEEN, chat: seed });
    await p.locator('.tm-chat-btn').tap();
    await p.waitForTimeout(400);
    check('chat night civ: no tabs, no secret messages, reason instead of the input', !(await vis(p, '.tm-chat-tabs')) && (await bubbles(p)).length === 1 && !(await p.locator('.tm-chat').textContent()).includes('Комиссара') && (await txt(p, '.tm-chat-why')) === 'Ночью город спит — общий чат молчит' && !(await vis(p, '.tm-chat-form')));
    check('chat night civ: wide «Чат комнаты» button when there is no action', (await txt(p, '.tm-chat-btn .tm-chat-lbl')) === 'Чат комнаты' && (await p.locator('.tm-dock').getAttribute('data-n')) === '0');
    await shot(p, 'mafia-chat-night-civ-390-dark');
    await clean(p, errs, 'chat night civ');
    await ctx.close();
  }
  const dayTalk = () => {
    const lines = [[7, 'Ну что, кто ночью не спал?'], [31, 'Я спал как младенец'], [44, 'Лёшу убили. Значит, мафия боится Любовницы'], [7, 'Или это просто наугад'], [7, 'Коля, вчера ты голосовал против Светы. Зачем?'], [44, 'Она молчала весь день, это подозрительно'], [61, 'Согласен с Колей'], [20, 'А Дима всегда соглашается с Колей'], [61, 'Нет!'], [31, 'Предлагаю голосовать за Диму'], [7, 'Я за'], [44, 'Подождите, у меня есть информация'], [44, 'Дима точно мирный, я уверен'], [20, 'Откуда такая уверенность?'], [7, 'Вот и я думаю']];
    return lines.map(([from, text], i) => msg(from, text, 'all', (lines.length - i) * 20000));
  };
  for (const [w, h, scheme, tag] of [[390, 844, 'dark', '390-dark'], [390, 844, 'light', '390-light'], [320, 640, 'dark', '320-dark'], [600, 760, 'dark', '600-dark']]) {
    const { ctx, p, errs } = await open({ viewport: { width: w, height: h }, hasTouch: true, isMobile: w < 600 }, { state: FIX.day, local: SEEN, chat: dayTalk, scheme, photos: { 7: 'https://t.me/i/userpic/320/petya.jpg', 44: 'https://maknemy.com/img/u/44.jpg' } });
    await p.waitForTimeout(700);
    await p.locator('.tm-chat-btn').tap();
    await p.waitForTimeout(400);
    const bd = await bubbles(p);
    check(`chat day ${tag}: 15 messages, grouped, mine on the right`, bd.length === 15 && bd.some(x => x.join) && bd.filter(x => x.mine).length === 5 && await atEnd(p), bd.length);
    check(`chat day ${tag}: photos as avatars, letters for the rest`, await count(p, '.tm-msg-a[data-from="44"] img') > 0 && await count(p, '.tm-msg-a[data-from="61"] img') === 0);
    const g = await geo(p);
    check(`chat day ${tag}: fits, «Дальше» and timer visible, no overflow`, inside(g) && g.barHit && g.clockHit, g);
    const long = await p.evaluate(() => { const n = [...document.querySelectorAll('.tm-msg-n')].find(x => x.textContent.startsWith('Очень')); if (!n) { return null; } const r = n.getBoundingClientRect(); const bb = n.parentNode.getBoundingClientRect(); return { cut: n.scrollWidth > n.clientWidth, inBubble: r.right <= bb.right + 0.5, inChat: bb.right <= document.querySelector('.tm-chat').getBoundingClientRect().right + 0.5 }; });
    check(`chat day ${tag}: a long name stays inside its bubble${w < 600 ? ', cut with an ellipsis' : ''}`, !!long && long.inBubble && long.inChat && (w >= 600 || long.cut), long);
    const small = await smallTargets(p);
    check(`chat day ${tag}: touch targets ≥ 44 px`, small.length === 0, small);
    if (scheme === 'light') { check('chat day light: light panel', /rgb\(255, 255, 255\)/.test(await p.locator('.tm-chat').evaluate(n => getComputedStyle(n).backgroundImage))); }
    await shot(p, `mafia-chat-day-${tag}`);
    await clean(p, errs, `chat day ${tag}`);
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open({ viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true }, { state: FIX.nightMafia, local: SEEN, chat: () => [msg(61, 'Убираем Комиссара?', 'mafia', 40000), msg(7, 'Утром проверим Колю', 'all', 600000)] });
    await p.locator('.tm-chat-btn').tap();
    await p.waitForTimeout(400);
    const g = await geo(p);
    const tabsFit = await p.evaluate(() => [...document.querySelectorAll('.tm-chat-tab-t')].every(n => n.scrollWidth <= n.clientWidth + 1));
    check('chat 320 night mafia: header fits (tabs, timer, ×), dock fits', inside(g) && g.barHit && tabsFit, { g, tabsFit });
    await shot(p, 'mafia-chat-night-mafia-320-dark');
    await clean(p, errs, 'chat 320 mafia');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { state: FIX.voteDead, local: SEEN, chat: dayTalk });
    await p.locator('.tm-chat-btn').tap();
    await p.waitForTimeout(400);
    check('chat dead: reads the chat, «Выбывшие только читают» instead of the input', (await bubbles(p)).length === 15 && (await txt(p, '.tm-chat-why')) === 'Выбывшие только читают' && !(await vis(p, '.tm-chat-form')));
    await shot(p, 'mafia-chat-dead-390-dark');
    await clean(p, errs, 'chat dead');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { state: FIX.lobbySpectator, chat: () => [msg(7, 'Заходите!')] });
    await p.locator('.tm-chat-btn').tap();
    await p.waitForTimeout(300);
    check('chat spectator: «Писать могут игроки комнаты»', (await txt(p, '.tm-chat-why')) === 'Писать могут игроки комнаты' && (await bubbles(p)).length === 1);
    await clean(p, errs, 'chat spectator');
    await ctx.close();
  }
  {
    const dayMafia = () => ({ ...FIX.dayGuest(), me: { id: 20, role: 'mafia', alive: true, canVote: false }, players: FIX.dayGuest().players.map(x => x.id === 20 ? { ...x, role: 'mafia', team: true } : x.id === 61 ? { ...x, role: 'don', team: true } : x) });
    const { ctx, p, errs, srv } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { state: dayMafia, local: SEEN, chat: () => [msg(61, 'Ночью — Петю', 'mafia', 200000), msg(7, 'Доброе утро', 'all', 30000)] });
    await p.locator('.tm-chat-btn').tap();
    await p.waitForTimeout(300);
    check('chat day mafia: «Общий» by day, input there', (await p.locator('.tm-chat-tab[data-chan="all"]').getAttribute('aria-selected')) === 'true' && await vis(p, '.tm-chat-form'));
    await p.locator('.tm-chat-tab[data-chan="mafia"]').tap();
    await p.waitForTimeout(200);
    check('chat day mafia: secret tab read-only by day «Тайный чат — только ночью»', (await txt(p, '.tm-chat-why')) === 'Тайный чат — только ночью' && (await bubbles(p)).length === 1);
    await p.locator('.tm-chat-tab[data-chan="all"]').tap();
    srv.state = { ...FIX.nightMafia(), rev: 9 };
    await p.waitForTimeout(2400);
    check('chat day mafia: night falls → the open chat switches to «Мафия»', (await p.locator('.tm-chat').getAttribute('data-chan')) === 'mafia' && await vis(p, '.tm-chat-form'));
    await clean(p, errs, 'chat day mafia');
    await ctx.close();
  }
  {
    const { ctx, p, errs, log, srv } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { state: FIX.dayGuest, local: SEEN, chat: () => [msg(7, 'Голосуем?')], quietNet: true, say: (body, s) => { s.state = { ...FIX.nightCiv(), rev: 6 }; return { status: 409, body: { ok: false, error: 'phase', state: view(s, body) } }; } });
    await p.locator('.tm-chat-btn').tap();
    await p.locator('.tm-chat-in').fill('Последнее слово');
    await p.locator('.tm-chat-send').tap();
    await p.waitForTimeout(500);
    check('chat 409 phase: toast, night state applied, input replaced by the reason, text kept', (await txt(p, '.tm-toast')) === 'Сейчас в этот чат писать нельзя' && (await txt(p, '.tm-phase')) === 'Ночь 2' && (await txt(p, '.tm-chat-why')) === 'Ночью город спит — общий чат молчит' && (await p.locator('.tm-chat-in').inputValue()) === 'Последнее слово' && (await bubbles(p)).length === 1);
    await clean(p, errs, 'chat 409');
    await ctx.close();
  }
  {
    const { ctx, p, errs, log } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { state: FIX.dayGuest, local: SEEN, quietNet: true, say: () => ({ status: 429, body: { ok: false, error: 'rate' } }) });
    await p.locator('.tm-chat-btn').tap();
    await p.waitForTimeout(300);
    check('chat empty: friendly empty state', (await txt(p, '.tm-chat-empty')).startsWith('Здесь пока тихо'));
    await p.locator('.tm-chat-in').fill('Флуд');
    await p.locator('.tm-chat-in').press('Enter');
    await p.waitForTimeout(500);
    check('chat 429: «не больше 20 сообщений в минуту», text kept, send usable again', (await txt(p, '.tm-toast')).includes('20 сообщений в минуту') && (await p.locator('.tm-chat-in').inputValue()) === 'Флуд' && await p.locator('.tm-chat-send').isEnabled());
    const t = await p.evaluate(() => { const a = document.querySelector('.tm-toast').getBoundingClientRect(); const c = document.querySelector('.tm-chat-form').getBoundingClientRect(); return { toastBottom: a.bottom, formTop: c.top }; });
    check('chat 429: toast does not cover the input', t.toastBottom <= t.formTop, t);
    await clean(p, errs, 'chat 429');
    await ctx.close();
  }
  {
    const seed = () => [msg(7, 'Всем удачи'), msg(44, 'И тебе')];
    const { ctx, p, errs, srv } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { state: FIX.dayGuest, local: SEEN, chat: seed });
    await p.locator('.tm-chat-btn').tap();
    await p.waitForTimeout(300);
    check('chat end: messages there before the end', (await bubbles(p)).length === 2 && await p.evaluate(k => localStorage.getItem(k) !== null, KEY));
    srv.state = { ...FIX.done('town'), rev: 20 };
    await p.waitForTimeout(2400);
    check('chat end: chat closed, button gone, list wiped, storage cleared', !(await chatOpen(p)) && !(await vis(p, '.tm-chat-btn')) && await count(p, '.tm-chat-list .tm-msg') === 0 && await p.evaluate(k => localStorage.getItem(k) === null, KEY));
    check('chat end: «Чат партии удалён — после матча история не хранится»', (await txt(p, '.tm-chat-gone')) === 'Чат партии удалён — после матча история не хранится');
    await shot(p, 'mafia-chat-done-390-dark');
    await clean(p, errs, 'chat end');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { state: FIX.day, local: SEEN, chat: dayTalk });
    await p.locator('.tm-chat-btn').tap();
    await p.locator('.tm-chat-in').focus();
    await p.setViewportSize({ width: 390, height: 470 });
    await p.waitForTimeout(400);
    const g = await geo(p);
    check('chat keyboard (viewport 470 px): panel and input above the dock, all on screen', inside(g) && g.form && g.form.bottom <= g.dock.top + 1 && g.chat.top >= 0 && g.barHit && g.clockHit, g);
    await shot(p, 'mafia-chat-keyboard-390-dark');
    await clean(p, errs, 'chat keyboard');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' }, { state: FIX.day, local: SEEN, chat: dayTalk });
    await p.locator('.tm-chat-btn').click();
    const an = await p.locator('.tm-chat').evaluate(n => getComputedStyle(n).animationName);
    check('chat reduced motion: panel appears without animation', an === 'none' && await chatOpen(p), an);
    await clean(p, errs, 'chat motion');
    await ctx.close();
  }
}

if (want.has('sys')) {
  const sys = (e, ago) => ({ id: ++MID, from: 0, name: '', chan: 'all', text: JSON.stringify(e), at: Date.now() - ago });
  const raw = (text, ago) => ({ id: ++MID, from: 0, name: '', chan: 'all', text, at: Date.now() - ago });
  const sysTalk = () => [
    sys({ t: 'start' }, 300000), sys({ t: 'night', r: 1 }, 300000),
    sys({ t: 'dead', r: 1, id: 55, role: 'doctor' }, 250000), sys({ t: 'day', r: 1 }, 250000),
    msg(31, 'Это Коля, точно', 'all', 200000), msg(44, 'Нет, я мирный!', 'all', 190000),
    sys({ t: 'vote', r: 1 }, 150000), sys({ t: 'voted', r: 1, id: 88, role: 'civ' }, 100000), sys({ t: 'night', r: 2 }, 100000),
    sys({ t: 'dead', r: 2, id: 72, role: 'lover' }, 30000), sys({ t: 'day', r: 2 }, 30000),
    raw('не json', 25000), sys({ t: 'boom' }, 25000), sys({ t: 'end', win: 'town' }, 25000),
    msg(44, 'Опять жаркая ночь', 'all', 20000)
  ];
  const lines = p => p.evaluate(() => [...document.querySelectorAll('.tm-chat-list > li')].map(n => {
    const sysLi = n.classList.contains('tm-sys');
    const pp = n.querySelector('.tm-sys-p');
    return { id: +n.dataset.id, sys: sysLi, t: n.dataset.t || '', k: n.dataset.k || '', text: sysLi ? n.querySelector('.tm-sys-t').textContent.split(String.fromCharCode(160)).join(' ') : '', role: (n.querySelector('.tm-role') || {}).textContent || '', bold: (n.querySelector('.tm-sys-n') || {}).textContent || '', bg: pp ? getComputedStyle(pp).backgroundColor : '', ic: !!n.querySelector('.tm-sys-p > svg'), w: pp ? pp.getBoundingClientRect().width : 0 };
  }));
  for (const scheme of ['dark', 'light']) {
    const { ctx, p, errs, srv } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { state: FIX.day, local: SEEN, chat: sysTalk, scheme: scheme === 'light' ? 'light' : undefined });
    await p.waitForTimeout(300);
    check(`sys ${scheme}: badge counts people only (3), not the game lines`, (await txt(p, '.tm-chat-btn .tm-badge')) === '3');
    await p.locator('.tm-chat-btn').tap();
    await p.waitForTimeout(400);
    const L = await lines(p);
    const order = L.map(x => x.sys ? x.t : 'msg');
    check(`sys ${scheme}: game lines between messages in order, junk and «end» skipped`, JSON.stringify(order) === JSON.stringify(['start', 'night', 'dead', 'day', 'msg', 'msg', 'vote', 'voted', 'night', 'dead', 'day', 'msg']), order);
    check(`sys ${scheme}: ids ascend`, L.every((x, i) => !i || x.id > L[i - 1].id), L.map(x => x.id));
    const by = (t, n = 0) => L.filter(x => x.t === t)[n];
    check(`sys ${scheme}: start line`, by('start').text === 'Роли розданы — игра началась' && by('start').k === 'phase', by('start'));
    check(`sys ${scheme}: night line with round`, by('night').text === 'Ночь 1 · город засыпает, просыпается мафия' && by('night', 1).text.startsWith('Ночь 2 '), [by('night'), by('night', 1)]);
    check(`sys ${scheme}: day and vote lines`, by('day').text === 'День 1 · город просыпается, обсуждаем' && by('vote').text === 'Голосование · выбираем, кого изгнать', [by('day'), by('vote')]);
    check(`sys ${scheme}: death — bold name and open role`, by('dead').text === 'Этой ночью погибает Марина' && by('dead').bold === 'Марина' && by('dead').role === 'Доктор' && by('dead', 1).role === 'Любовница', [by('dead'), by('dead', 1)]);
    check(`sys ${scheme}: vote result — name and role`, by('voted').text === 'Город изгоняет Света' && by('voted').role === 'Мирный', by('voted'));
    check(`sys ${scheme}: every line has an icon`, L.filter(x => x.sys).every(x => x.ic));
    check(`sys ${scheme}: phase lines are plain, death and vote result are tinted pills`, L.filter(x => x.k === 'phase').every(x => x.bg === 'rgba(0, 0, 0, 0)') && by('dead').bg !== 'rgba(0, 0, 0, 0)' && by('voted').bg === by('dead').bg, L.map(x => [x.t, x.bg]));
    check(`sys ${scheme}: game lines are not chat bubbles`, (await count(p, '.tm-chat-list .tm-sys .tm-msg-b')) === 0 && (await count(p, '.tm-chat-list .tm-msg')) === 3);
    const ov = await p.evaluate(() => { const l = document.querySelector('.tm-chat-list'); return { sw: l.scrollWidth, cw: l.clientWidth }; });
    check(`sys ${scheme}: no sideways scroll in the chat`, ov.sw <= ov.cw, ov);
    await shot(p, `mafia-chat-sys-390-${scheme}`);
    if (scheme === 'dark') {
      await p.locator('.tm-chat-x').click();
      await p.waitForTimeout(300);
      srv.chat.push(sys({ t: 'vote', r: 2 }, 0));
      await p.waitForTimeout(2600);
      check('sys poll: a new game line arrives, no badge for it', !(await vis(p, '.tm-chat-btn .tm-badge')));
      srv.chat.push(msg(31, 'Голосуем за Колю', 'all', 0));
      await p.waitForTimeout(2600);
      check('sys poll: a person\'s message still raises the badge', (await txt(p, '.tm-chat-btn .tm-badge')) === '1');
      await p.locator('.tm-chat-btn').tap();
      await p.waitForTimeout(400);
      const L2 = await lines(p);
      check('sys poll: new vote line sits before the new message', L2.length === 14 && L2[12].t === 'vote' && L2[12].text.startsWith('Голосование') && !L2[13].sys, L2.slice(-3));
    }
    await clean(p, errs, 'sys ' + scheme);
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open({ viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true }, { state: FIX.day, local: SEEN, chat: () => [sys({ t: 'left', r: 2, id: 31, role: 'maniac' }, 5000), sys({ t: 'novote', r: 2 }, 4000), sys({ t: 'calm', r: 3 }, 3000)] });
    await p.locator('.tm-chat-btn').tap();
    await p.waitForTimeout(400);
    const L = await lines(p);
    check('sys 320: long name wraps inside the pill, role shown', L[0].text === 'Очень-очень длинное имя игрока для проверки выходит из игры' && L[0].role === 'Маньяк' && L[0].w <= 300, L[0]);
    check('sys 320: calm and novote lines', L[1].text === 'Город не договорился — никого не изгнали' && L[2].text === 'Этой ночью никто не погиб', L.slice(1));
    const ov = await p.evaluate(() => { const l = document.querySelector('.tm-chat-list'); return { sw: l.scrollWidth, cw: l.clientWidth }; });
    check('sys 320: no sideways scroll', ov.sw <= ov.cw, ov);
    await shot(p, 'mafia-chat-sys-320-dark');
    await clean(p, errs, 'sys 320');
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
        const bar = await p.evaluate(() => { const r = document.querySelector('.tm-dock').getBoundingClientRect(); const c = document.querySelector('.tm-chat-btn').getBoundingClientRect(); const v = document.querySelector('.tm-bar [data-act="vote"]').getBoundingClientRect(); return { bottom: r.bottom, ih: innerHeight, chatW: c.width, voteW: v.width, sameRow: Math.abs(c.top - v.top) < 1 }; });
        check(`${w}px vote: action dock sticks to the bottom, chat button beside the actions`, Math.abs(bar.bottom - bar.ih) <= 1 && bar.sameRow && bar.chatW >= 44 && bar.voteW >= 120, bar);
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
  for (const [name, fix, w, h] of [['doctor', FIX.nightDoctor, 320, 640], ['maniac', FIX.nightManiac, 320, 568], ['don', FIX.nightDon, 600, 760]]) {
    const { ctx, p, errs } = await open({ viewport: { width: w, height: h }, isMobile: w < 600, hasTouch: true }, { state: fix });
    await p.waitForFunction(() => { const r = document.querySelector('.tm-rv'); return r && r.getAttribute('data-deal') === 'done'; }, null, { timeout: 4000 }).catch(() => {});
    await p.locator('.tm-card').tap();
    await p.waitForTimeout(1700);
    const r = await p.evaluate(() => { const ok = document.querySelector('.tm-rv-ok').getBoundingClientRect(); const f = document.querySelector('.tm-card-face'); const c = document.querySelector('.tm-card').getBoundingClientRect(); return { okBottom: ok.bottom, ih: innerHeight, cw: c.width, iw: innerWidth, faceFits: f.scrollHeight <= f.clientHeight + 1, sw: document.documentElement.scrollWidth }; });
    check(`${w}x${h} ${name}: card fits, «Понятно» on screen, no overflow`, r.okBottom <= r.ih + 0.5 && r.faceFits && r.sw <= r.iw && r.cw <= r.iw, r);
    await shot(p, `mafia-reveal-face-${name}-${w}-dark`);
    await clean(p, errs, `reveal ${w} ${name}`);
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
    const still = await p.evaluate(() => { const r = document.querySelector('.tm-rv'); return { deal: r.classList.contains('is-deal'), dd: r.getAttribute('data-deal'), anims: document.querySelector('.tm-card').getAnimations({ subtree: true }).filter(a => a.playState === 'running').length }; });
    check('reduced motion: no deal flight, no shuffle', !still.deal && still.dd === 'done' && still.anims === 0, still);
    await p.locator('.tm-card').click();
    await p.waitForTimeout(80);
    check('reduced motion: face shown at once', await p.locator('.tm-rv').evaluate(n => n.classList.contains('is-open')) && await vis(p, '.tm-rv-ok'));
    const fx = await p.evaluate(() => ({ fx: document.querySelector('.tm-rv').getAttribute('data-fx'), on: document.querySelector('.tm-rv').classList.contains('is-fx'), anims: document.querySelector('.tm-card').getAnimations({ subtree: true }).filter(a => a.playState === 'running').length }));
    check('reduced motion: no role effect, nothing animating on the card', fx.fx === 'done' && !fx.on && fx.anims === 0, fx);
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
