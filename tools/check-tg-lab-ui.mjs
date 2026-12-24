// Browser check for the «Лаборатория» screen of the Mini App (/tg-app?tgWebAppStartParam=lab):
// rendering of every tab from a state, a newcomer, everything at the maximum, upgrades
// (request body, one press — one request, «poor» and «level» refusals, the last level), the
// name dialog, the farm, leaving the game and coming back, timers that run out, polling
// (30 s, nothing while hidden), errors (no Telegram, 403, 404, 429, network), «Назад» with
// from=games, layout at 320-430 px and on a computer, contrast of the texts, the light
// theme of Telegram, reduced motion, what is animated without end (transform and opacity
// only), what they cost at 3x (raster: page tiles and layer memory, as in
// check-tg-durak-ui.mjs) and the card in the games menu.
// telegram-web-app.js is a stub that records calls, the page gets the site's Telegram CSP
// from public_html/.htaccess and /api/cm_lab.php is answered by page.route from a small
// lab engine in this file, so no database is touched.
//
//   node tools/check-tg-lab-ui.mjs [static,render,newbie,ups,name,farm,quit,timers,poll,errors,back,widths,contrast,motion,raster,menu,shots] [http://127.0.0.1:8147] [out-dir]
//
// Starts its own PHP server over public_html when nothing answers at the address (php from
// $PHP, C:/xampp/php/php.exe or PATH) and stops it at the end. Needs Playwright next to this
// script (tools/node_modules, Chrome through channel: 'chrome'). Exits with 1 on a failure.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PUB = path.join(HERE, '..', 'public_html');
const ALL = 'static,render,newbie,ups,name,farm,quit,timers,poll,errors,back,widths,contrast,motion,raster,menu,shots';
const want = new Set((process.argv[2] || ALL).split(','));
const ORIGIN = process.argv[3] || 'http://127.0.0.1:8147';
const OUT = path.resolve(process.argv[4] || path.join(HERE, 'out', 'lab-shots'));
fs.mkdirSync(OUT, { recursive: true });

let fails = 0;
let passes = 0;
function check(name, ok, info) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined && !ok ? '  ' + JSON.stringify(info) : ''));
  if (ok) { passes++; } else { fails++; }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- the server ----------
async function alive() {
  try { return (await fetch(ORIGIN + '/favicon.ico')).status < 500; } catch (e) { return false; }
}
let php = null;
if (!await alive()) {
  const exe = process.env.PHP || (fs.existsSync('C:/xampp/php/php.exe') ? 'C:/xampp/php/php.exe' : 'php');
  php = spawn(exe, ['-S', new URL(ORIGIN).host, '-t', PUB], { stdio: 'ignore' });
  php.on('error', e => { console.error('php: ' + e.message); });
  for (let i = 0; i < 60 && !await alive(); i++) { await sleep(150); }
  if (!await alive()) { console.error('FAIL no PHP server at ' + ORIGIN); php.kill(); process.exit(1); }
}

const HTACCESS = fs.readFileSync(path.join(PUB, '.htaccess'), 'utf8');
const CSP = HTACCESS.split('\n').filter(l => l.includes('Header always set Content-Security-Policy') && l.includes('telegram.org'))[0].match(/"(.+)"/)[1];
const INIT = 'query_id=1&user=%7B%22id%22%3A7%7D&hash=x';
const HASH = '#tgWebAppData=query_id%3D1&tgWebAppVersion=8.0&tgWebAppPlatform=ios';
const LONG = 'Константин Константинопольский-Задунайский';
const WIDE = 'Щщщщ Жжжж Ммммм Шшшшшшшш';
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

// ---------- a small lab engine: the numbers of the spec ----------
const MUT = [1, 2, 3, 5, 8, 12, 17, 23, 30];
const UPS = {
  contag: { cur: 'mut', min: 1, costs: MUT, eff: l => 55 + 5 * (l - 1) > 95 ? 95 : 55 + 5 * (l - 1) },
  lethal: { cur: 'mut', min: 1, costs: MUT, eff: l => 25 + 5 * (l - 1) },
  immun: { cur: 'mut', min: 1, costs: MUT, eff: l => 4 * (l - 1) },
  lab: { cur: 'coin', min: 1, costs: [150, 300, 500, 800, 1200, 1800, 2600, 3600, 5000], eff: l => 2 * (l - 1) },
  tubes: { cur: 'coin', min: 3, costs: [200, 400, 800, 1400, 2200, 3200, 4500], eff: l => l },
  speed: { cur: 'coin', min: 0, costs: [150, 300, 500, 800, 1200, 1800, 2600, 3600], eff: l => 60 - 5 * l }
};
const T0 = () => Math.floor(Date.now() / 1000);
class Lab {
  constructor(o = {}) {
    Object.assign(this, { id: 7, name: 'Петя', virus: '', muts: 0, coins: 0, farm: 0, used: [], ills: [], victims: [], hits: 0, kills: 0, deaths: 0, off: 0, top: [], place: null, skew: 0, boost: 1, contag: 1, lethal: 1, immun: 1, lab: 1, tubes: 3, speed: 0, got: 62 }, o);
  }
  now() { return T0() + this.skew; }
  state() {
    const now = this.now();
    const ups = {};
    for (const k in UPS) {
      const u = UPS[k], l = this[k], cost = u.costs[l - u.min] ?? null;
      ups[k] = { lvl: l, max: u.min + u.costs.length, cur: u.cur, cost, now: u.eff(l), next: cost === null ? null : u.eff(l + 1) };
    }
    const every = 3600 - 300 * this.speed;
    const ready = this.used.map(t => t + every).filter(t => t > now).sort((a, b) => a - b);
    const p = c => c < 4 ? 0 : 6 + 2 * (c - 4);
    return {
      ok: true, now, me: { id: this.id, name: this.name }, off: this.off > 0, back: this.off ? this.off + 86400 : null,
      virus: this.virus || 'Штамм К-417', named: this.virus !== '', muts: this.muts, coins: this.coins, boost: this.boost,
      farm: { ready: this.farm + 14400 <= now, at: this.farm + 14400 }, ups,
      tubes: { cap: this.tubes, free: Math.max(0, this.tubes - ready.length), every, ready },
      carrier: { from: 4, on: this.contag >= 4, chance: p(this.contag), next: this.contag >= 10 ? null : p(this.contag + 1) },
      ills: this.ills, victims: this.victims, sick: this.victims.filter(v => v.status === 'ill').length,
      stats: { hits: this.hits, kills: this.kills, deaths: this.deaths }, top: this.top, place: this.place
    };
  }
  act(b) {
    const now = this.now();
    if (b.act === 'up') {
      const u = UPS[b.what];
      if (!u || !Number.isInteger(b.from)) { return ['act']; }
      if (this.off) { return ['off']; }
      if (this[b.what] !== b.from) { return ['level']; }
      const cost = u.costs[b.from - u.min];
      if (cost === undefined) { return ['max']; }
      const purse = u.cur === 'mut' ? 'muts' : 'coins';
      if (this[purse] < cost) { return ['poor']; }
      this[purse] -= cost;
      this[b.what]++;
      return [''];
    }
    if (b.act === 'name') {
      const s = String(b.name || '').replace(/\s+/g, ' ').trim();
      if ([...s].length < 2 || [...s].length > 24 || /мат/i.test(s)) { return ['name']; }
      this.virus = s;
      return [''];
    }
    if (b.act === 'farm') {
      if (this.farm + 14400 > now) { return ['wait']; }
      this.farm = now;
      this.coins += this.got;
      return ['', { got: this.got }];
    }
    if (b.act === 'quit') {
      if (this.off) { return ['off']; }
      this.off = now;
      this.ills = [];
      return [''];
    }
    if (b.act === 'join') {
      if (this.off && this.off + 86400 > now) { return ['wait']; }
      this.off = 0;
      return [''];
    }
    return ['act'];
  }
}

function people(now) {
  const n = ['Коля', 'Маргарита Павловна', 'sanya_2011', 'Ибрагим', LONG, 'Света', 'Дима', 'Олег', 'Аня', 'Тимур'];
  const s = ['ill', 'ill', 'died', 'ill', 'ill', 'well', 'died', 'well', 'died', 'died'];
  return n.map((name, i) => ({
    name, status: s[i], at: now - 1800 * (i + 1), until: s[i] === 'ill' ? now + 20400 - 2900 * i : null,
    hop: i % 3 === 0 ? 0 : i % 3, from: i % 3 === 0 ? null : n[(i + 3) % 10]
  }));
}
function topList(n, me) {
  const v = ['Чумка', 'Красная смерть', 'Кашель бабушки', WIDE, 'Хрипун', 'Штамм Б-204', 'Гниль', 'Соплежуй', 'Туман', 'Зомби-23'];
  const p = ['Вася', LONG, 'Алина', 'Рустам', 'Player_4431', 'Женя', 'Стас', 'Мила', 'Кот', 'Гоша'];
  const out = [];
  for (let i = 0; i < n; i++) { out.push({ n: i + 1, name: p[i % 10], virus: v[i % 10], kills: Math.round(420 * Math.pow(.82, i)) + 2, hits: Math.round(1300 * Math.pow(.84, i)) + 9, me: me === i + 1 }); }
  if (me) { Object.assign(out[me - 1], { name: 'Петя', virus: 'Чёрная оспа' }); }
  return out;
}
const WORLD = {
  newbie: () => new Lab(),
  mid: () => {
    const now = T0();
    return new Lab({
      virus: 'Чёрная оспа', muts: 4, coins: 1240, farm: now - 9400, contag: 5, lethal: 4, immun: 2, lab: 3, tubes: 5, speed: 2,
      used: [now - 2050, now - 760], hits: 57, kills: 21, deaths: 3, victims: people(now), top: topList(20), place: { n: 34, kills: 21 },
      ills: [
        { virus: 'Чумка', owner: 'Вася', from: 'Аня', since: now - 9000, until: now + 12600, check: now + 1800, left: 4, risk: 21 },
        { virus: WIDE, owner: LONG, from: null, since: now - 1200, until: now + 20400, check: now + 2400, left: 6, risk: 47 }
      ]
    });
  },
  max: () => {
    const now = T0();
    return new Lab({
      id: 4815162342, virus: 'Последний день Земли', muts: 128, coins: 1284500, farm: now - 15000, contag: 10, lethal: 10, immun: 10, lab: 10, tubes: 10, speed: 8,
      used: [now - 1100, now - 900, now - 400, now - 30], hits: 14230, kills: 6120, deaths: 48, victims: [...people(now), ...people(now - 700), ...people(now - 1500)],
      top: [{ n: 1, name: 'Петя', virus: 'Последний день Земли', kills: 6120, hits: 14230, me: true }, ...topList(19).map(r => ({ ...r, n: r.n + 1 }))], place: { n: 1, kills: 6120 }
    });
  },
  off: () => Object.assign(WORLD.mid(), { off: T0() - 18000, ills: [] })
};

// ---------- pages ----------
const b = await chromium.launch({ channel: 'chrome' });
function tgStub(init, scheme) {
  return `window.__tg=[];window.__on={};(function(){var log=function(n){return function(a){window.__tg.push(n+(typeof a==='string'?':'+a:''));if(typeof a==='function'){window.__on[n]=a;}};};
window.Telegram={WebApp:{version:'8.0',platform:'ios',colorScheme:'${scheme}',themeParams:{},initData:${JSON.stringify(init)},initDataUnsafe:{},
ready:log('ready'),expand:log('expand'),close:log('close'),isVersionAtLeast(){return true},onEvent:function(n,f){window.__on[n]=f;},offEvent:log('offEvent'),
setHeaderColor:log('header'),setBackgroundColor:log('background'),setBottomBarColor:log('bottom'),
BackButton:{show:log('back.show'),hide:log('back.hide'),onClick:log('back.onClick'),offClick:log('back.offClick')},
HapticFeedback:{impactOccurred:log('impact'),notificationOccurred:log('notify'),selectionChanged:log('select')}}};})();`;
}
async function open(lab, o = {}) {
  const ctx = await b.newContext({ ...PHONE, reducedMotion: o.calm ? 'reduce' : 'no-preference', ...(o.ctx || {}) });
  const p = await ctx.newPage();
  p.setDefaultNavigationTimeout(45000);
  p.setDefaultTimeout(8000);
  const errs = [];
  const log = [];
  const navs = [];
  const srv = { mode: '', delay: 0, refuse: '', lab };
  p.on('console', m => {
    if (m.type() !== 'error' && m.type() !== 'warning') { return; }
    if (m.text().includes('Failed to load resource')) { return; }
    errs.push(m.text());
  });
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));
  });
  await p.route('https://telegram.org/**', r => r.fulfill({ body: o.noTg ? '' : tgStub(o.init === undefined ? INIT : o.init, o.scheme || 'dark'), contentType: 'text/javascript' }));
  await p.route(u => u.pathname === '/tg-app.php', async r => {
    const res = await r.fetch();
    await r.fulfill({ response: res, headers: { ...res.headers(), 'content-security-policy': CSP } });
  });
  await p.route(u => u.pathname === '/tg-app', r => {
    navs.push(r.request().url());
    r.fulfill({ body: '<!DOCTYPE html><title>next</title><p>next</p>', contentType: 'text/html' });
  });
  await p.route(u => u.pathname === '/api/cm_lab.php', async r => {
    const body = JSON.parse(r.request().postData() || '{}');
    log.push(body);
    const mode = srv.mode;
    if (srv.delay) { await sleep(srv.delay); }
    if (mode === 'abort') { await r.abort('failed'); return; }
    if (mode) {
      await r.fulfill({ status: +mode, contentType: 'application/json', body: JSON.stringify({ ok: false, error: { 403: 'auth', 404: 'none', 429: 'rate' }[mode] || 'x' }) });
      return;
    }
    let err = '';
    let more = {};
    if ('act' in body) {
      if (srv.refuse) { err = srv.refuse; if (srv.onRefuse) { srv.onRefuse(srv.lab); } srv.refuse = ''; }
      else { [err, more] = srv.lab.act(body); }
    }
    const state = srv.lab.state();
    if (err) { await r.fulfill({ status: 409, json: { ok: false, error: err, state } }); return; }
    await r.fulfill({ json: { ...state, ...(more || {}) } });
  });
  if (o.mode) { srv.mode = o.mode; }
  await p.goto(`${ORIGIN}/tg-app.php?tgWebAppStartParam=lab${o.q || ''}${HASH}`, { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready);
  if (o.ready !== false) { await p.locator('.tl.is-play, .tl.is-off').first().waitFor(); }
  await p.waitForTimeout(o.settle || 250);
  return { ctx, p, errs, log, navs, srv };
}
const txt = async (p, sel) => ((await p.locator(sel).first().textContent()) || '').replace(/\u00a0/g, ' ');
const count = (p, sel) => p.locator(sel).count();
const calls = p => p.evaluate(() => window.__tg || []);
const tabTo = async (p, k) => { await p.locator('#tl-t-' + k).click(); await p.waitForTimeout(480); };
const toastText = async p => (await p.locator('.tl-toast.is-on').count()) ? txt(p, '.tl-toast.is-on') : '';
const acts = log => log.filter(x => 'act' in x);
async function clean(x, tag) {
  check(`${tag}: no console errors`, x.errs.length === 0, x.errs);
  const v = await x.p.evaluate(() => window.__csp || []);
  check(`${tag}: no CSP violations`, v.length === 0, v);
  await x.ctx.close();
}
// Everything that sticks out sideways, is cut without an ellipsis or is too small to press.
function layout(p) {
  return p.evaluate(() => {
    const iw = document.documentElement.clientWidth;
    const out = { sw: document.documentElement.scrollWidth, iw, wide: [], cut: [], small: [] };
    for (const n of document.querySelectorAll('#tl *')) {
      if (n.ownerSVGElement || n.closest('.tl-stage, .tl-sr, [hidden]') || n.classList.contains('tl-sr')) { continue; }
      const r = n.getBoundingClientRect();
      if (!r.width) { continue; }
      const name = (n.className && n.className.baseVal === undefined ? n.className : n.tagName) + '';
      if (r.right > iw + .6 || r.left < -.6) { out.wide.push(name + ' ' + Math.round(r.left) + '..' + Math.round(r.right)); }
      const cs = getComputedStyle(n);
      if (n.tagName !== 'INPUT' && !n.children.length && n.scrollWidth > n.clientWidth + 1 && cs.display !== 'inline' && cs.textOverflow !== 'ellipsis') { out.cut.push(name + ' "' + n.textContent + '"'); }
      if (n.tagName === 'BUTTON' && !n.classList.contains('tl-farm') && (r.height < 44 || r.width < 44)) { out.small.push(name + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); }
    }
    return out;
  });
}
async function fits(p, tag) {
  const l = await layout(p);
  check(`${tag}: no sideways scroll, nothing sticks out`, l.sw <= l.iw && !l.wide.length, l);
  check(`${tag}: no cut text, buttons from 44 px`, !l.cut.length && !l.small.length, { cut: l.cut, small: l.small });
}

if (want.has('static')) {
  const js = fs.readFileSync(path.join(PUB, 'js', 'tg-lab.js'), 'utf8').replace(/\r\n/g, '\n');
  const css = fs.readFileSync(path.join(PUB, 'css', 'tg-lab.css'), 'utf8').replace(/\r\n/g, '\n');
  const page = fs.readFileSync(path.join(PUB, 'tg-app.php'), 'utf8');
  check('static: no comments in js', !/^\s*\/\/|\s\/\/ /m.test(js) && !js.includes('/*'));
  check('static: no comments in css', !css.includes('/*'));
  check('static: no innerHTML / insertAdjacentHTML / document.write / eval', !/innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\b|new Function/.test(js));
  check('static: no blend modes, blur or backdrop-filter', !/blend-mode|backdrop-filter|blur\(|feGaussian/.test(js + css));
  check('static: one IIFE with "use strict"', js.startsWith('(function () {\n  "use strict";') && js.trimEnd().endsWith('})();'));
  check('static: no NUL bytes or raw no-break spaces', !/[\u0000\u00a0]/.test(js + css));
  check('static: no outside addresses', !/https?:\/\/(?!www\.w3\.org)/.test(js + css));
  const hues = ((js + css).match(/#[0-9a-f]{6}\b/gi) || []).filter(h => {
    const n = parseInt(h.slice(1), 16);
    const [r, g, bl] = [n >> 16 & 255, n >> 8 & 255, n & 255].map(x => x / 255);
    const mx = Math.max(r, g, bl), d = mx - Math.min(r, g, bl);
    if (d < .15) { return false; }
    const hue = (60 * (mx === r ? ((g - bl) / d) % 6 : mx === g ? (bl - r) / d + 2 : (r - g) / d + 4) + 360) % 360;
    return hue >= 250 && hue <= 310;
  });
  check('static: no purple colours', hues.length === 0, hues);
  check('static: tg-app.php loads the lab and tg-games v=7', /css\/tg-lab\.css\?v=\d+"/.test(page) && /js\/tg-lab\.js\?v=\d+"/.test(page) && page.includes('css/tg-games.css?v=7"') && page.includes('js/tg-games.js?v=7"'));
  const loops = [...css.matchAll(/animation:\s*([\w-]+)[^;]*infinite/g)].map(m => m[1]);
  const bad = loops.filter(k => {
    const f = css.match(new RegExp('@keyframes ' + k + ' \\{([\\s\\S]*?)\\n\\}'));
    return !f || (f[1].match(/([a-z-]+):/g) || []).some(x => x !== 'transform:' && x !== 'opacity:');
  });
  check('static: endless animations move only transform and opacity', loops.length > 0 && bad.length === 0, { loops, bad });
}

if (want.has('render')) {
  const x = await open(WORLD.mid());
  const { p, log } = x;
  check('render: one request for the state with initData and no act', log.length === 1 && log[0].init === INIT && !('act' in log[0]), log);
  check('render: aria-busy cleared, ready and expand called', await p.locator('#tl').getAttribute('aria-busy') === 'false' && (await calls(p)).includes('ready') && (await calls(p)).includes('expand'));
  check('render: header, background and bottom bar are painted', (await calls(p)).filter(c => /^(header|background|bottom):#/.test(c)).length === 3, await calls(p));
  check('render: name, mutations and coins', await txt(p, '.tl-tape-t') === 'Чёрная оспа' && await txt(p, '.tl-purse .tl-num') === '4' && await txt(p, '.is-coin .tl-num') === '1 240');
  check('render: purse is spelled out for a screen reader', (await p.locator('.tl-purse').first().getAttribute('aria-label')) === 'Мутации: 4' && (await txt(p, '.is-coin .tl-sr')) === 'Монеты: 1 240');
  check('render: the farm counts down', /^1:2\d:\d\d$/.test(await txt(p, '.tl-farm')), await txt(p, '.tl-farm'));
  check('render: 5 tubes, 3 ready, 2 with timers', await count(p, '.tl-tube') === 5 && await count(p, '.tl-tube.is-on') === 3 && await p.locator('.tl-tube:not(.is-on) .tl-tube-t').allTextContents().then(a => a.length === 2 && a.every(t => /^\d\d?:\d\d$/.test(t))));
  check('render: «Готово 3 из 5» and how to infect', (await txt(p, '.tl-rack-s')) === 'Готово 3 из 5 пробирок. Ответьте в чате на сообщение игрока словом заразить');
  check('render: two illnesses with owner, way, risk', await count(p, '.tl-ill') === 2 && (await txt(p, '.tl-ill .tl-s')) === 'Хозяин Вася, передал игрок Аня' && (await p.locator('.tl-ill .tl-s').nth(1).textContent()).includes('заразил пробиркой') && (await txt(p, '.tl-ill-n')) === '21%');
  check('render: six hours of the illness, two behind', await count(p, '.tl-ill:nth-of-type(1) .tl-hour') === 6 && await count(p, '.tl-ill:nth-of-type(1) .tl-hour.is-done') === 2 && await count(p, '.tl-ill:nth-of-type(1) .tl-hour.is-now') === 1);
  check('render: next check and the end of the illness', /^Проверка через \d+ мин, до конца болезни 3 ч/.test(await txt(p, '.tl-ill-s')), await txt(p, '.tl-ill-s'));
  check('render: the dish shows who is ill now', await p.locator('.tl-dish > path[stroke-width="2.2"]').count() === 4);
  await tabTo(p, 'ups');
  check('ups: six upgrades in two groups', await count(p, '.is-mut .tl-up') === 3 && await count(p, '.is-coin .tl-up') === 3);
  check('ups: now and next', (await txt(p, '[data-up="contag"] .tl-up-n')) === '75%' && (await txt(p, '[data-up="contag"] .tl-up-x')) === '80%' && (await txt(p, '[data-up="speed"] .tl-up-n')) === '50 мин' && (await txt(p, '[data-up="tubes"] .tl-up-x')) === '6');
  check('ups: level of the maximum', (await txt(p, '[data-up="contag"] .tl-scale-n')) === '5/10' && await count(p, '[data-up="contag"] .tl-tick.is-on') === 5 && await count(p, '[data-up="speed"] .tl-tick') === 8);
  check('ups: prices and what is missing', (await txt(p, '[data-up="contag"] .tl-buy')) === '8не хватает 4' && (await txt(p, '[data-up="immun"] .tl-buy')) === '2' && (await p.locator('[data-up="contag"] .tl-buy').getAttribute('aria-label')).replace(/\u00a0/g, ' ') === 'Прокачать: заразность, цена 8 мутаций, не хватает 4');
  await p.evaluate(() => window.scrollTo(0, 500));
  await p.waitForTimeout(120);
  check('ups: the virus and the purse stay on top while scrolling', await p.evaluate(() => document.querySelector('.tl-scene').getBoundingClientRect().top === 0 && document.querySelector('.tl-purse').getBoundingClientRect().top >= 0));
  await tabTo(p, 'sick');
  check('sick: ten victims with a status', await count(p, '#tl-p-sick .tl-row') === 10 && await count(p, '#tl-p-sick .tl-row.is-ill') === 4 && await count(p, '#tl-p-sick .tl-row.is-died') === 4 && await count(p, '#tl-p-sick .tl-row.is-well') === 2);
  check('sick: how each one caught it', (await txt(p, '#tl-p-sick .tl-row .tl-row-tx .tl-s')) === 'пробиркой' && (await p.locator('#tl-p-sick .tl-row').nth(1).locator('.tl-row-tx .tl-s').textContent()).startsWith('через игрока ') && (await p.locator('#tl-p-sick .tl-row').nth(2).locator('.tl-row-tx .tl-s').textContent()).endsWith('передача 2'));
  check('sick: carriers and the chance', (await txt(p, '.tl-carrier .tl-h')) === 'Вирус ходит сам' && (await txt(p, '.tl-car-s')).includes('с шансом 8%') && (await txt(p, '.tl-car-s')).includes('10%'));
  check('sick: totals next to the dish', (await txt(p, '.tl-side')).replace(/\s+/g, ' ') === 'Чёрная оспа57 заражений21 смерть4 болеют сейчас', await txt(p, '.tl-side'));
  await tabTo(p, 'top');
  check('top: 20 places and my own below', await count(p, '.tl-tr') === 21 && await count(p, '.tl-gap') === 1 && (await txt(p, '.tl-tr.is-me .tl-tr-n')) === '34' && (await txt(p, '.tl-tr.is-me .tl-row-tx')) === 'Чёрная оспавы, Петя');
  check('top: my place next to the dish', (await txt(p, '.tl-side-l')) === '34-е место в топе');
  await p.locator('#tl-t-top').press('ArrowRight');
  check('tabs: arrows move the selection and the focus', await p.evaluate(() => document.activeElement.id === 'tl-t-virus' && document.activeElement.getAttribute('aria-selected') === 'true'));
  await p.locator('.tl-virus').click({ position: { x: 100, y: 100 } });
  check('render: a poke answers with a haptic', (await calls(p)).includes('impact:soft'));
  await clean(x, 'render');

  const y = await open(WORLD.max());
  check('max: big sums are short, the purse still says them in full', await txt(y.p, '.is-coin .tl-num') === '1,2 млн' && (await txt(y.p, '.is-coin .tl-sr')) === 'Монеты: 1 284 500');
  check('max: ten tubes', await count(y.p, '.tl-tube') === 10);
  await tabTo(y.p, 'ups');
  check('max: no prices, «максимум» six times', await count(y.p, '.tl-buy') === 0 && await count(y.p, '.tl-max') === 6 && await count(y.p, '.tl-up-x') === 0);
  await tabTo(y.p, 'sick');
  check('max: ten of thirty victims and the rest by a button', await count(y.p, '#tl-p-sick .tl-row') === 10 && (await txt(y.p, '.tl-more')) === 'Показать ещё 20');
  await y.p.locator('.tl-more').click();
  check('max: all thirty', await count(y.p, '#tl-p-sick .tl-row') === 30 && await count(y.p, '.tl-more') === 0);
  await tabTo(y.p, 'top');
  check('max: my row is inside the top once', await count(y.p, '.tl-tr.is-me') === 1 && await count(y.p, '.tl-gap') === 0 && await count(y.p, '.is-p1.is-me') === 1);
  await clean(y, 'max');

  const looks = [];
  for (const o of [{ id: 7 }, { id: 8 }, { id: 9 }, { id: 7, contag: 10, lethal: 10 }]) {
    const z = await open(new Lab(o));
    looks.push(await z.p.locator('.tl-v-front').evaluate(n => n.outerHTML.replace(/tl[vdgt]\d+/g, '')));
    if (looks.length === 1) {
      await z.p.reload({ waitUntil: 'load' });
      await z.p.locator('.tl-v-front').waitFor();
      check('virus: the same player always has the same one', looks[0] === await z.p.locator('.tl-v-front').evaluate(n => n.outerHTML.replace(/tl[vdgt]\d+/g, '')));
    }
    await z.ctx.close();
  }
  check('virus: different players and levels look different', new Set(looks).size === 4);
}

if (want.has('newbie')) {
  const x = await open(WORLD.newbie());
  check('newbie: explained in a few words with the word to say', (await txt(x.p, '.tl-intro-t')) === 'Это ваш вирус' && (await txt(x.p, '.tl-intro .tl-word')) === 'заразить' && (await txt(x.p, '.tl-intro')).length < 220, await txt(x.p, '.tl-intro'));
  check('newbie: the farm is ready, no illness block', (await txt(x.p, '.tl-farm')) === 'Собрать' && !await x.p.locator('.tl-health').isVisible());
  check('newbie: an offer to name the virus', await count(x.p, '.tl-tape-e.is-new') === 1);
  await tabTo(x.p, 'ups');
  check('newbie: upgrades show what is missing', await count(x.p, '.tl-buy.is-poor') === 6 && (await txt(x.p, '.tl-mark')).includes('С 4 уровня'));
  await x.p.locator('[data-up="contag"] .tl-buy').click();
  check('newbie: pressing a poor one explains, asks nothing', (await toastText(x.p)).includes('+1 за каждую смерть') && acts(x.log).length === 0, await toastText(x.p));
  await tabTo(x.p, 'sick');
  check('newbie: nobody is infected yet — what to do', (await txt(x.p, '.tl-vic .tl-h')) === 'Пока никого' && (await txt(x.p, '.tl-vic .tl-how')).includes('заразить') && (await txt(x.p, '.tl-carrier .tl-car-s')).endsWith('Осталось 3 уровня.'), await txt(x.p, '.tl-carrier .tl-car-s'));
  await tabTo(x.p, 'top');
  check('newbie: an empty top says when it opens', (await txt(x.p, '.tl-pane-top')).includes('Топ пока пуст'));
  await clean(x, 'newbie');
  const now = T0();
  const y = await open(Object.assign(WORLD.newbie(), { ills: [{ virus: 'Чумка', owner: 'Вася', from: null, since: now - 60, until: now + 21540, check: now + 3540, left: 6, risk: 25 }] }));
  const at = async s => (await y.p.locator(s).boundingBox()).y;
  check('newbie: already ill — the illness stands above the introduction', await y.p.locator('.tl-intro').isVisible() && await at('.tl-health') < await at('.tl-intro'));
  await y.p.screenshot({ path: path.join(OUT, 'newbie-ill-390.png'), fullPage: true });
  await clean(y, 'newbie ill');
}

if (want.has('ups')) {
  const x = await open(WORLD.mid());
  const { p, log, srv } = x;
  await tabTo(p, 'ups');
  srv.delay = 350;
  await p.locator('[data-up="immun"] .tl-buy').evaluate(n => { n.click(); n.click(); n.click(); });
  await p.waitForTimeout(80);
  check('up: the button is busy at once', await p.locator('[data-up="immun"] .tl-buy').getAttribute('aria-busy') === 'true');
  await p.locator('[data-up="lab"] .tl-buy').evaluate(n => n.click());
  await p.waitForTimeout(700);
  check('up: three presses and a neighbour — one request', acts(log).length === 1, acts(log));
  check('up: body {act, what, from}', JSON.stringify(acts(log)[0]) === JSON.stringify({ act: 'up', what: 'immun', from: 2, init: INIT }), acts(log)[0]);
  check('up: the screen follows the answer', (await txt(p, '[data-up="immun"] .tl-scale-n')) === '3/10' && await txt(p, '.tl-purse .tl-num') === '2' && (await toastText(p)) === 'Иммунитет: уровень 3', await toastText(p));
  check('up: haptic', (await calls(p)).includes('impact:medium') && (await calls(p)).includes('notify:success'));
  srv.delay = 0;
  const parts = () => p.evaluate(() => [...document.querySelectorAll('.tl-v-front, .tl-v-back')].reduce((n, v) => n + v.childElementCount, 0));
  const before = await parts();
  srv.lab.muts = 60;
  await p.evaluate(() => window.__on.activated());
  await p.waitForTimeout(250);
  await p.locator('[data-up="contag"] .tl-buy').focus();
  await p.keyboard.press('Enter');
  await p.waitForTimeout(300);
  check('up: contag redraws the virus with more spikes', await parts() > before && await count(p, '.tl-v-front') === 1);
  check('up: the keyboard focus stays on the button', await p.evaluate(() => document.activeElement.getAttribute('data-k')) === 'up:contag');
  srv.refuse = 'poor';
  srv.onRefuse = l => { l.coins = 40; };
  await p.locator('[data-up="tubes"] .tl-buy').click();
  await p.waitForTimeout(250);
  check('up: «poor» — a short message and a fresh state', (await toastText(p)) === 'Не хватает монет' && await txt(p, '.is-coin .tl-num') === '40' && await count(p, '[data-up="tubes"] .tl-buy.is-poor') === 1 && (await calls(p)).includes('notify:error'), await toastText(p));
  srv.refuse = 'level';
  srv.onRefuse = l => { l.lethal = 7; };
  await p.locator('[data-up="lethal"] .tl-buy').click();
  await p.waitForTimeout(250);
  check('up: «level» — the new level is shown', (await toastText(p)).startsWith('Уровень уже изменился') && (await txt(p, '[data-up="lethal"] .tl-scale-n')) === '7/10');
  srv.mode = 'abort';
  await p.locator('[data-up="immun"] .tl-buy').click();
  await p.waitForTimeout(250);
  check('up: no network — a message, the button works again', (await toastText(p)).startsWith('Нет связи') && await p.locator('[data-up="immun"] .tl-buy').getAttribute('aria-busy') === null);
  srv.mode = '429';
  await p.locator('[data-up="immun"] .tl-buy').click();
  await p.waitForTimeout(250);
  check('up: 429 — «слишком часто»', (await toastText(p)).startsWith('Слишком часто'));
  await clean(x, 'up');
}

if (want.has('name')) {
  const x = await open(WORLD.newbie());
  const { p, log } = x;
  await p.locator('.tl-tape').click();
  check('name: the dialog opens with the field focused', await count(p, '.tl-dlg [role="dialog"]') === 1 && await p.evaluate(() => document.activeElement.id === 'tl-name'));
  check('name: «Назад» closes the dialog first', (await calls(p)).includes('back.show'));
  await p.fill('#tl-name', 'я');
  await p.locator('.tl-form .is-bone').click();
  check('name: one letter is refused without a request', (await txt(p, '.tl-form-e')).includes('от 2 до 24') && acts(log).length === 0);
  await p.fill('#tl-name', 'мат');
  await p.locator('.tl-form .is-bone').click();
  await p.waitForTimeout(250);
  check('name: the server\'s «name» is explained in the dialog', acts(log).length === 1 && (await txt(p, '.tl-form-e')).includes('без ссылок и мата') && await p.locator('#tl-name').getAttribute('aria-invalid') === 'true');
  await p.fill('#tl-name', 'x'.repeat(40));
  check('name: no more than 24 characters fit', (await p.inputValue('#tl-name')).length === 24 && (await txt(p, '.tl-count')) === '24/24');
  await p.fill('#tl-name', '  Зелёная   чумка ');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(300);
  check('name: body {act, name} without extra spaces', JSON.stringify(acts(log)[1]) === JSON.stringify({ act: 'name', name: 'Зелёная чумка', init: INIT }), acts(log)[1]);
  check('name: the tape shows the new name, the dialog is closed', (await txt(p, '.tl-tape-t')) === 'Зелёная чумка' && await count(p, '.tl-dlg') === 0 && await count(p, '.tl-tape-e.is-new') === 0);
  check('name: focus returns to the tape', await p.evaluate(() => document.activeElement.classList.contains('tl-tape')));
  await p.locator('.tl-tape').click();
  await p.keyboard.press('Escape');
  check('name: Escape closes', await count(p, '.tl-dlg') === 0);
  await clean(x, 'name');
}

if (want.has('farm')) {
  const x = await open(WORLD.newbie());
  const { p, log } = x;
  await p.locator('.tl-farm').evaluate(n => { n.click(); n.click(); });
  await p.waitForTimeout(350);
  check('farm: one request {act: "farm"}', acts(log).length === 1 && acts(log)[0].act === 'farm' && Object.keys(acts(log)[0]).length === 2, acts(log));
  check('farm: how much came is shown', (await txt(p, '.tl-got')) === '+62' && (await toastText(p)).startsWith('+62 монеты.') && await txt(p, '.is-coin .tl-num') === '62', await toastText(p));
  check('farm: the button turns into a timer', /^(4:00:00|3:59:\d\d)$/.test(await txt(p, '.tl-farm')));
  await p.locator('.tl-farm').click();
  check('farm: pressing early explains, asks nothing', acts(log).length === 1 && (await toastText(p)).includes('раз в 4 часа'));
  await p.waitForTimeout(1900);
  check('farm: the flying sum is gone', await count(p, '.tl-got') === 0);
  await clean(x, 'farm');
}

if (want.has('quit')) {
  const x = await open(WORLD.mid());
  const { p, log, srv } = x;
  await p.locator('.tl-quit').click();
  check('quit: asks first and says about the day', acts(log).length === 0 && (await txt(p, '.tl-dlg-s')).includes('только через сутки'));
  check('quit: focus is on the safe answer', await p.evaluate(() => document.activeElement.textContent) === 'Остаться');
  await p.locator('.tl-dlg .is-bone').click();
  check('quit: «Остаться» asks nothing', acts(log).length === 0 && await count(p, '.tl-dlg') === 0);
  await p.locator('.tl-quit').click();
  await p.locator('.tl-dlg .is-danger').click();
  await p.locator('.tl.is-off').waitFor();
  check('quit: {act: "quit"} and the frozen screen', acts(log)[0].act === 'quit' && (await txt(p, '.tl-off-t')) === 'Вы вне игры' && await count(p, '.tl-tab') === 0 && /^(24:00:00|23:59:\d\d)$/.test(await txt(p, '.tl-off-c')), await txt(p, '.tl-off-c'));
  check('quit: no button before the time', await count(p, '.tl-off .tl-btn') === 0);
  srv.lab.off -= 86400;
  await p.evaluate(() => window.__on.activated());
  await p.locator('.tl-off .tl-btn').waitFor();
  await p.locator('.tl-off .tl-btn').click();
  await p.locator('.tl.is-play').waitFor();
  await p.waitForTimeout(150);
  check('join: {act: "join"} and the game is back', acts(log)[1].act === 'join' && await count(p, '.tl-tab') === 4 && (await toastText(p)) === 'Вы снова в игре');
  await clean(x, 'quit');
}

if (want.has('timers')) {
  const now = T0();
  const lab = new Lab({ virus: 'Чумка', hits: 3, farm: now - 14397, used: [now - 3596] });
  const x = await open(lab);
  check('timers: a tube is short of seconds', await count(x.p, '.tl-tube.is-on') === 2);
  await x.p.waitForTimeout(6200);
  check('timers: at zero the tube and the farm are ready', await count(x.p, '.tl-tube.is-on') === 3 && (await txt(x.p, '.tl-farm')) === 'Собрать');
  check('timers: and the state is asked again, not in a loop', x.log.length >= 2 && x.log.length <= 4, x.log.length);
  await clean(x, 'timers');
  const y = await open(Object.assign(new Lab({ virus: 'Чумка', hits: 3 }), { skew: 7200 }));
  y.srv.lab.used = [y.srv.lab.now()];
  await y.p.evaluate(() => window.__on.activated());
  await y.p.waitForTimeout(300);
  check('timers: run by the server\'s clock, not the phone\'s', /^(60:00|1:00:00|59:5\d)$/.test(await txt(y.p, '.tl-tube:not(.is-on) .tl-tube-t')), await txt(y.p, '.tl-tube:not(.is-on) .tl-tube-t'));
  await clean(y, 'clock');
}

if (want.has('poll')) {
  const ctxNow = T0();
  const x = await open(new Lab({ virus: 'Чумка', hits: 3, farm: ctxNow, victims: people(ctxNow) }));
  const { p, log, srv } = x;
  await p.waitForTimeout(2500);
  check('poll: quiet between polls', log.length === 1, log.length);
  srv.lab.kills = 2;
  srv.lab.muts = 2;
  await p.evaluate(() => window.__on.activated());
  await p.waitForTimeout(300);
  check('poll: coming back asks at once, new deaths are told', log.length === 2 && (await toastText(p)) === 'От вашего вируса умерли игроки: +2 мутации', await toastText(p));
  const b = await open(new Lab({ virus: 'Чумка', hits: 3, farm: ctxNow, boost: 2, victims: people(ctxNow) }));
  b.srv.lab.kills = 1;
  b.srv.lab.muts = 2;
  await b.p.evaluate(() => window.__on.activated());
  await b.p.waitForTimeout(300);
  check('poll: a boosted player is told both mutations', /умер.*: \+2 мутации$/.test(await toastText(b.p)), await toastText(b.p));
  await clean(b, 'boost');
  await p.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await p.waitForTimeout(31000);
  check('poll: nothing is asked while hidden', log.length === 2, log.length);
  await p.evaluate(() => {
    delete document.visibilityState;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await p.waitForTimeout(300);
  check('poll: asks on return to the tab', log.length === 3, log.length);
  await p.waitForTimeout(30200);
  check('poll: and then every 30 s', log.length === 4, log.length);
  await clean(x, 'poll');
}

if (want.has('errors')) {
  for (const [mode, title] of [['403', 'Откройте лабораторию заново'], ['404', 'Лаборатория ещё не открыта']]) {
    const x = await open(WORLD.mid(), { mode, ready: false, settle: 500 });
    check(`errors: ${mode} — «${title}»`, (await txt(x.p, '.tl-off-t')) === title && await x.p.locator('#tl').getAttribute('aria-busy') === 'false');
    await x.p.locator('.tl-btn').click();
    check(`errors: ${mode} — the button closes the app`, (await calls(x.p)).includes('close'));
    await fits(x.p, `errors: ${mode}`);
    await clean(x, `errors ${mode}`);
  }
  for (const [tag, o] of [['no Telegram', { noTg: true }], ['empty initData', { init: '' }]]) {
    const x = await open(WORLD.mid(), { ...o, ready: false, settle: 400 });
    check(`errors: ${tag} — open it from Telegram, no requests`, (await txt(x.p, '.tl-off-t')) === 'Откройте лабораторию в Telegram' && x.log.length === 0);
    await clean(x, `errors ${tag}`);
  }
  const x = await open(WORLD.mid(), { mode: 'abort', ready: false, settle: 500 });
  check('errors: no network at the start — «Нет связи» and «Повторить»', (await txt(x.p, '.tl-off-t')) === 'Нет связи' && (await txt(x.p, '.tl-btn')) === 'Повторить');
  x.srv.mode = '';
  await x.p.locator('.tl-btn').click();
  await x.p.locator('.tl.is-play').waitFor();
  check('errors: the retry opens the lab', await count(x.p, '.tl-tube') === 5);
  x.srv.mode = 'abort';
  await x.p.evaluate(() => window.__on.activated());
  await x.p.waitForTimeout(300);
  check('errors: one missed poll is silent', await count(x.p, '.tl-net.is-on') === 0);
  await x.p.waitForTimeout(3400);
  check('errors: the second one is told', await count(x.p, '.tl-net.is-on') === 1);
  x.srv.mode = '';
  await x.p.evaluate(() => window.__on.activated());
  await x.p.waitForTimeout(400);
  check('errors: the notice goes away with the network', await count(x.p, '.tl-net.is-on') === 0);
  await clean(x, 'errors net');
}

if (want.has('back')) {
  const x = await open(WORLD.mid(), { q: '&from=games' });
  check('back: shown when opened from the menu', (await calls(x.p)).includes('back.show'));
  await x.p.locator('.tl-quit').click();
  await x.p.evaluate(() => window.__on['back.onClick']());
  check('back: closes a dialog first', await count(x.p, '.tl-dlg') === 0 && x.navs.length === 0);
  await x.p.evaluate(() => window.__on['back.onClick']());
  await x.p.waitForTimeout(400);
  check('back: then leads to the games menu', x.navs.length === 1 && x.navs[0].includes('tgWebAppStartParam=games'), x.navs);
  await x.ctx.close();
  const y = await open(WORLD.mid());
  check('back: hidden when opened from a chat', !(await calls(y.p)).includes('back.show') && (await calls(y.p)).includes('back.hide'));
  await clean(y, 'back');
}

if (want.has('widths')) {
  for (const [w, h] of [[320, 640], [360, 740], [390, 844], [430, 932], [520, 800], [760, 700], [840, 700], [900, 800]]) {
    for (const k of ['newbie', 'mid', 'max']) {
      const lab = WORLD[k]();
      if (k === 'mid') { lab.virus = WIDE; lab.name = LONG; lab.muts = 0; lab.coins = 99999; }
      const x = await open(lab, { ctx: { viewport: { width: w, height: h } } });
      await fits(x.p, `${w}px ${k}`);
      for (const t of ['ups', 'sick', 'top']) {
        await tabTo(x.p, t);
        await fits(x.p, `${w}px ${k} ${t}`);
      }
      if (k === 'mid') {
        await tabTo(x.p, 'virus');
        check(`${w}px: 24 wide letters of the name fit the tape`, await x.p.locator('.tl-tape-t').evaluate(n => n.scrollWidth <= n.clientWidth && parseFloat(getComputedStyle(n).fontSize) >= 9));
        await x.p.locator('.tl-tape').click();
        await fits(x.p, `${w}px name dialog`);
      }
      check(`${w}px ${k}: no console errors`, x.errs.length === 0, x.errs);
      await x.ctx.close();
    }
    const y = await open(WORLD.off(), { ctx: { viewport: { width: w, height: h } } });
    await fits(y.p, `${w}px off`);
    await y.ctx.close();
  }
  const x = await open(WORLD.mid());
  const seen = await x.p.evaluate(() => ['.tl-virus', '.tl-tubes', '.tl-health .tl-h', '.tl-ill-n'].map(s => document.querySelector(s).getBoundingClientRect().bottom < document.querySelector('.tl-tabs').getBoundingClientRect().top));
  check('390px: the virus, the tubes and the illness are seen without scrolling', seen.every(Boolean), seen);
  await x.ctx.close();
}

if (want.has('contrast')) {
  const lum = c => { const a = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * a[0] + .7152 * a[1] + .0722 * a[2]; };
  for (const scheme of ['dark', 'light']) {
    for (const k of ['mid', 'newbie']) {
      const x = await open(WORLD[k](), { scheme });
      const low = [];
      for (const t of ['virus', 'ups', 'sick', 'top']) {
        if (t !== 'virus') { await tabTo(x.p, t); }
        const list = await x.p.evaluate(() => {
          const rgb = s => (s.match(/[\d.]+/g) || []).map(Number);
          const out = [];
          for (const n of document.querySelectorAll('#tl *')) {
            if (n.ownerSVGElement || n.closest('[hidden], .tl-sr') || ![...n.childNodes].some(c => c.nodeType === 3 && c.data.trim())) { continue; }
            const cs = getComputedStyle(n);
            if (cs.visibility === 'hidden' || !n.getBoundingClientRect().width) { continue; }
            let m = n;
            let bg = null;
            while (m && !bg) {
              const bar = m.classList.contains('tl-tr') ? m.querySelector('.tl-tr-bar') : m;
              const c = rgb(getComputedStyle(bar).backgroundColor);
              if (c.length === 3 || c[3] === 1) { bg = c.slice(0, 3); }
              m = m.parentElement;
            }
            out.push({ t: n.textContent.slice(0, 24), c: rgb(cs.color).slice(0, 3), bg: bg || [13, 57, 70], s: parseFloat(cs.fontSize) });
          }
          return out;
        });
        for (const i of list) {
          const [a, c] = [lum(i.c), lum(i.bg)].sort((p, q) => q - p);
          if ((a + .05) / (c + .05) < 4.5) { low.push(t + ' «' + i.t + '» ' + ((a + .05) / (c + .05)).toFixed(2)); }
        }
      }
      check(`contrast: every text from 4.5 (${scheme}, ${k})`, low.length === 0, [...new Set(low)].slice(0, 8));
      check(`contrast: Telegram's ${scheme} theme keeps the lab's own colours`, (await calls(x.p)).includes('header:#0d3946'));
      await x.ctx.close();
    }
  }
}

if (want.has('motion')) {
  const x = await open(WORLD.mid());
  const run = await x.p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && a.effect.getTiming().iterations === Infinity).map(a => {
    const n = a.effect.target;
    return { n: n.className.baseVal === undefined ? n.className : n.className.baseVal, p: [...new Set(a.effect.getKeyframes().flatMap(k => Object.keys(k).filter(z => !['offset', 'easing', 'composite', 'computedOffset'].includes(z))))], w: getComputedStyle(n).willChange };
  }));
  check('motion: only the virus moves without end, by transform and opacity in its own layers', run.length === 3 && run.every(a => a.p.every(q => q === 'transform' || q === 'opacity') && a.w !== 'auto'), run);
  const cdp = await x.ctx.newCDPSession(x.p);
  const trace = [];
  cdp.on('Tracing.dataCollected', e => trace.push(...e.value));
  await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline'] } });
  await x.p.waitForTimeout(3000);
  const end = new Promise(r => cdp.once('Tracing.tracingComplete', r));
  await cdp.send('Tracing.end');
  await end;
  const paints = trace.filter(e => e.name === 'Paint').length;
  check('motion: a quiet screen repaints for its timers only', paints <= 60, { paints, seconds: 3 });
  await x.ctx.close();
  const y = await open(WORLD.mid(), { calm: true });
  check('motion: prefers-reduced-motion stops everything', await y.p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length) === 0);
  await y.p.locator('.tl-virus').click({ position: { x: 100, y: 100 } });
  check('motion: and a poke does not animate', await y.p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length) === 0);
  await clean(y, 'motion');
}

async function menu(o = {}) {
  const ctx = await b.newContext({ ...PHONE, ...(o.ctx || {}) });
  const p = await ctx.newPage();
  p.setDefaultNavigationTimeout(45000);
  const errs = [];
  const navs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') { errs.push(m.text()); } });
  await p.route('https://telegram.org/**', r => r.fulfill({ body: tgStub(INIT, o.scheme || 'dark'), contentType: 'text/javascript' }));
  await p.route(u => u.pathname === '/tg-app', r => { navs.push(r.request().url()); r.fulfill({ body: '<!DOCTYPE html><title>g</title>', contentType: 'text/html' }); });
  await p.route(u => u.pathname === '/api/tg_game.php', r => r.fulfill({ json: { ok: true, games: {} } }));
  await p.goto(`${ORIGIN}/tg-app.php?tgWebAppStartParam=games${HASH}`, { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(500);
  return { ctx, p, errs, navs };
}
if (want.has('raster')) {
  for (const [name, lab] of [['mid', WORLD.mid()], ['max', WORLD.max()]]) {
    const x = await open(lab, { ctx: { viewport: { width: 360, height: 700 }, deviceScaleFactor: 3 } });
    await x.p.waitForTimeout(1200);
    const cdp = await x.ctx.newCDPSession(x.p);
    let tree = [];
    cdp.on('LayerTree.layerTreeDidChange', e => { if (e.layers) { tree = e.layers; } });
    await cdp.send('LayerTree.enable');
    const ev = [];
    cdp.on('Tracing.dataCollected', e => { for (const t of e.value) { ev.push(t); } });
    const end = new Promise(res => cdp.once('Tracing.tracingComplete', res));
    await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline'] } });
    await x.p.waitForTimeout(3000);
    await cdp.send('Tracing.end');
    await end;
    const drawn = tree.filter(l => l.drawsContent);
    const big = drawn.filter(l => l.width * l.height >= 360 * 700 / 2).map(l => String(l.layerId));
    const tiles = {};
    for (const t of ev) {
      if (t.name !== 'RasterTask') { continue; }
      const id = String(((t.args || {}).tileData || {}).layerId);
      tiles[id] = (tiles[id] || 0) + 1;
    }
    const page = big.reduce((n, id) => n + (tiles[id] || 0), 0);
    const all = Object.values(tiles).reduce((n, v) => n + v, 0);
    // Page-tall layers grow with the lists and keep tiles near the screen only, so they are counted, not weighed.
    const scene = drawn.filter(l => l.height < 700);
    const mb = scene.reduce((n, l) => n + l.width * l.height * 9 * 4, 0) / 1048576;
    const info = { page, all, tiles, big, mb: Math.round(mb * 10) / 10, layers: drawn.map(l => Math.round(l.width) + 'x' + Math.round(l.height)) };
    console.log('     raster ' + name + ' ' + JSON.stringify(info));
    check(`raster ${name}: the breathing virus does not re-raster the page (page tiles in 3 s ≤ 24)`, big.length > 0 && page <= 24, info);
    check(`raster ${name}: nothing is drawn anew every frame (all tiles in 3 s ≤ 60)`, all <= 60, info);
    check(`raster ${name}: the layers of the dish and the virus stay small (≤ 18 MB at 3x), page-tall layers — two at most`, mb <= 18 && drawn.length - scene.length <= 2, info);
    await clean(x, 'raster ' + name);
  }
}

if (want.has('menu')) {
  for (const w of [320, 360, 390, 430, 600]) {
    const x = await menu({ ctx: { viewport: { width: w, height: 844 } } });
    const m = await x.p.evaluate(() => {
      const c = [...document.querySelectorAll('.tgm-card')];
      const r = c.map(n => n.getBoundingClientRect());
      return {
        names: c.map(n => n.querySelector('.tgm-name').textContent), same: new Set(r.map(q => Math.round(q.width) + ':' + Math.round(q.left))).size === 1,
        gaps: r.slice(1).map((q, i) => Math.round(q.top - r[i].bottom)), sw: document.documentElement.scrollWidth, iw: document.documentElement.clientWidth,
        cut: [...document.querySelectorAll('.tgm-lab .tgm-name, .tgm-lab .tgm-desc, .tgm-lab .tgm-play, .tgm-lab .tgm-chess-how')].filter(n => n.scrollWidth > n.clientWidth + 1).map(n => n.className),
        over: (() => { const a = document.querySelector('.tgm-lab .tgm-cap').getBoundingClientRect(), q = document.querySelector('.tgm-lab .tgm-art').getBoundingClientRect(); return a.bottom > q.bottom; })()
      };
    });
    check(`menu ${w}px: the card is there, the neighbours keep their places`, m.names.includes('Лаборатория') && m.names.length === 8 && m.same && m.gaps.every(g => g === 14) && m.sw <= m.iw && !m.cut.length && !m.over, m);
    if (w === 390) {
      await x.p.locator('.tgm-lab .tgm-play').click();
      await x.p.waitForTimeout(400);
      check('menu: «Открыть лабораторию» leads to the lab with from=games', x.navs.length === 1 && x.navs[0].includes('/tg-app?tgWebAppStartParam=lab&from=games'), x.navs);
    }
    check(`menu ${w}px: no console errors`, x.errs.length === 0, x.errs);
    await x.ctx.close();
  }
}

if (want.has('shots')) {
  const shot = async (p, name, full) => { await p.screenshot({ path: path.join(OUT, name + '.png'), fullPage: !!full }); };
  const all = async (lab, name, o = {}) => {
    const x = await open(lab, { calm: true, ...o });
    await shot(x.p, name);
    for (const t of ['virus', 'ups', 'sick', 'top']) {
      if (!await count(x.p, '#tl-t-' + t)) { break; }
      if (t !== 'virus') { await tabTo(x.p, t); await shot(x.p, `${name}-${t}`); }
      if (o.full) { await shot(x.p, `${name}-${t}-full`, true); }
    }
    await x.ctx.close();
  };
  await all(WORLD.newbie(), 'newbie-390');
  await all(WORLD.mid(), 'mid-390', { full: true });
  await all(WORLD.max(), 'max-390');
  await all(WORLD.off(), 'off-390');
  await all(Object.assign(WORLD.off(), { off: T0() - 90000 }), 'off-back-390');
  await all(WORLD.mid(), 'mid-320', { ctx: { viewport: { width: 320, height: 640 } } });
  await all(WORLD.mid(), 'mid-900', { ctx: { viewport: { width: 900, height: 800 }, isMobile: false, hasTouch: false } });
  await all(Object.assign(WORLD.mid(), { virus: WIDE, name: LONG, coins: 99999 }), 'long-390');
  for (const [n, mode] of [['net', 'abort'], ['auth', '403'], ['none', '404']]) {
    const x = await open(WORLD.mid(), { mode, ready: false, settle: 500, calm: true });
    await shot(x.p, `error-${n}-390`);
    await x.ctx.close();
  }
  const x = await open(WORLD.newbie(), { calm: true });
  await x.p.locator('.tl-tape').click();
  await shot(x.p, 'name-390');
  await x.p.keyboard.press('Escape');
  await x.p.locator('.tl-farm').click();
  await x.p.waitForTimeout(400);
  await shot(x.p, 'farm-390');
  await x.p.locator('.tl-quit').click();
  await shot(x.p, 'quit-390');
  await x.ctx.close();
  for (const s of ['dark', 'light']) {
    const m = await menu({ scheme: s });
    await m.p.locator('.tgm-lab').scrollIntoViewIfNeeded();
    await shot(m.p, `menu-${s}-390`, true);
    await m.ctx.close();
  }
  console.log('shots: ' + OUT);
}

await b.close();
if (php) { php.kill(); }
console.log(`${fails ? 'FAILED' : 'OK'}: ${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
