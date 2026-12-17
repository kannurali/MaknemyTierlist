// Browser check for the «Дурак» room of the Mini App (/tg-app?tgWebAppStartParam=dk12):
// lobby (host / guest / spectator / alone / closing the room), the rules sheet, tables for
// 2 and 8 players, attack, defence (tap-tap, one-tap and drag), throw-in, transfer, «Беру»,
// «Бито», cheat mode (any card goes, nobody else sees a hint), catching (honest card and a
// caught cheater), the grace pause, every end (fool / draw / gave / closed), «Ещё раз», a
// spectator, the room chat, errors (no Telegram, empty initData, 403, 404, 409, 429,
// network), 320-430 px with 8 players and 6 pairs, the light theme, reduced motion, the
// card in the games menu and the compositor (raster: in a quiet game nothing repaints the
// page every frame — a ticking ring did that and Android WebView tore the table into stripes). Screenshots go to tools/out/durak-shots.
// telegram-web-app.js is a stub that records calls, the page gets the site's Telegram CSP
// from public_html/.htaccess and /api/cm_durak.php is answered by page.route from a small
// durak engine in this file, so no real room is touched.
//
//   node tools/check-tg-durak-ui.mjs [static,lobby,rules,two,eight,attack,defend,drag,throw,flip,take,bito,cheat,catch,grace,end,rematch,watch,chat,errors,notg,widths,light,motion,menu,raster] [http://127.0.0.1:9613] [out-dir]
//   node tools/check-tg-durak-ui.mjs bake      re-bakes public_html/assets/durak/*.webp from the approved mockup
//
// Needs a PHP server over public_html (php -S 127.0.0.1:9613 -t public_html) and Playwright
// next to this script (tools/node_modules, Chrome through channel: 'chrome').
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const PUB = path.join(ROOT, 'public_html');
const ALL = 'static,lobby,rules,two,eight,attack,defend,drag,throw,flip,take,bito,cheat,catch,grace,end,rematch,watch,chat,errors,notg,widths,light,motion,menu,raster';
const want = new Set((process.argv[2] || ALL).split(','));
const ORIGIN = process.argv[3] || 'http://127.0.0.1:9613';
const OUT = path.resolve(process.argv[4] || path.join(HERE, 'out', 'durak-shots'));
fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ channel: 'chrome' });
let fails = 0;
function check(name, ok, info) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined && !ok ? '  ' + JSON.stringify(info) : ''));
  if (!ok) { fails++; }
}

if (want.has('bake')) {
  const ART = path.join(PUB, 'assets', 'durak');
  const TMP = path.join(HERE, 'out', 'durak-bake');
  fs.mkdirSync(ART, { recursive: true });
  fs.mkdirSync(TMP, { recursive: true });
  const src = fs.readFileSync(path.join(ROOT, 'docs', 'superpowers', 'specs', '2026-12-16-tg-durak-cards', 'durak-pirate.html'), 'utf8')
    .replace(/<link[^>]+fonts\.(googleapis|gstatic)[^>]*>/g, '')
    .replace(/url\("file:\/\/\/[^"]+Bootshaus-Regular\.ttf"\)/, 'url("' + pathToFileURL(path.join(PUB, 'assets', 'fonts', 'Bootshaus', 'Bootshaus-Regular.ttf')).href + '")');
  fs.writeFileSync(path.join(TMP, 'src.html'), src);
  const ctx = await b.newContext({ viewport: { width: 1400, height: 1200 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  await p.goto(pathToFileURL(path.join(TMP, 'src.html')).href);
  await p.evaluate(() => document.fonts.ready);
  await p.evaluate(() => {
    document.body.style.background = 'transparent';
    document.documentElement.style.background = 'transparent';
    for (const s of document.querySelectorAll('section')) { s.style.display = 'none'; }
    const st = document.createElement('div');
    st.id = 'bake';
    st.style.cssText = 'position:absolute;left:0;top:0;padding:20px;background:transparent';
    document.body.appendChild(st);
  });
  async function snap(html, css) {
    await p.evaluate(([h, c]) => {
      const st = document.getElementById('bake');
      st.innerHTML = '<div id="bk" style="' + c + '">' + h + '</div>';
    }, [html, css]);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(60);
    return (await p.locator('#bk').screenshot({ omitBackground: true })).toString('base64');
  }
  async function webp(parts, w, h, q, name) {
    const data = await p.evaluate(async ([parts, w, h, q]) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d');
      for (const pt of parts) {
        const im = new Image();
        im.src = 'data:image/png;base64,' + pt.png;
        await im.decode();
        g.drawImage(im, pt.x, pt.y, pt.w || im.width, pt.h || im.height);
      }
      return c.toDataURL('image/webp', q).split(',')[1];
    }, [parts, w, h, q]);
    const buf = Buffer.from(data, 'base64');
    fs.writeFileSync(path.join(ART, name), buf);
    console.log('baked', name, w + 'x' + h, buf.length + ' B');
  }

  // art.webp: 4×2 cells of 150×204 — J, Q, K (ink cameo) + rope ring / J, Q, K (red cameo) + skull ace of spades.
  // The medallion suit and the ring's suit are stripped: the page draws them in the DOM.
  const CW = 150, CH = 204;
  const cells = [];
  const cam = (r, s) => p.evaluate(([r, s]) => cameo(r, s).replace(/<svg x="-5\.2"[^]*?<\/svg>/, ''), [r, s]);
  const order = [['J', 's'], ['Q', 's'], ['K', 's'], ['ring'], ['J', 'h'], ['Q', 'h'], ['K', 'h'], ['ace']];
  for (let i = 0; i < order.length; i++) {
    const [r, s] = order[i];
    let html, w = CW, h = CH;
    if (r === 'ring') {
      html = await p.evaluate(() => ace('h').replace(/<svg x="22"[^]*?<\/svg><\/svg>$/, '</svg>'));
      h = CW;
    } else if (r === 'ace') {
      html = await p.evaluate(() => ace('s'));
      h = CW;
    } else {
      html = await cam(r, s);
    }
    html = html.replace(/^<svg class="(cam|ace)"/, '<svg class="$1" style="position:static;transform:none;width:' + w + 'px;height:' + h + 'px;' + (r === 'J' || r === 'Q' || r === 'K' ? '--cam:' + (s === 'h' ? 'var(--red-cam)' : 'var(--ink-cam)') : '') + '"');
    const png = await snap(html, 'width:' + w + 'px;height:' + h + 'px;color:' + (r === 'ace' ? '#22170d' : '#8e1b21'));
    cells.push({ png, x: (i % 4) * CW, y: Math.floor(i / 4) * CH + (h < CH ? (CH - h) / 2 : 0) });
  }
  await webp(cells, CW * 4, CH * 2, 0.86, 'art.webp');

  const back = await snap('<div class="card back" style="font-size:30px;border-radius:0;box-shadow:none;background:repeating-linear-gradient(45deg,rgba(214,176,96,.075) 0 .0625em,rgba(0,0,0,0) .0625em .375em),repeating-linear-gradient(-45deg,rgba(214,176,96,.075) 0 .0625em,rgba(0,0,0,0) .0625em .375em),radial-gradient(circle at 50% 50%,#1d4373,#132c50 52%,#0b1b34)">' + await p.evaluate(() => BACK) + '</div>', 'width:198px;height:276px');
  await webp([{ png: back, x: 0, y: 0 }], 198, 276, 0.84, 'back.webp');

  // wood.webp: a seamless 480×396 tile of the ship-deck planks (6 bands, joints, nails) at 2×.
  const WW = 480, WH = 396, WS = 2;
  const bands = ['#5d3a1c', '#4d3018', '#633f1f', '#52341a', '#5a381c', '#4e3119'];
  const joints = [[205], [70, 400], [150], [330], [40, 260], [120, 430]];
  let wood = `<svg xmlns="http://www.w3.org/2000/svg" width="${WW * WS}" height="${WH * WS}" viewBox="0 0 ${WW} ${WH}">` +
    `<defs><filter id="wg" x="0" y="0" width="100%" height="100%" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency=".004 .16" numOctaves="4" seed="3" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .10 0 0 0 0 .05 0 0 0 0 .02 0 0 0 3.2 -1.45"/></filter>` +
    `<filter id="wh" x="0" y="0" width="100%" height="100%" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency=".006 .3" numOctaves="3" seed="11" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .92 0 0 0 0 .66 0 0 0 0 .40 0 0 0 2.4 -1.2"/></filter>` +
    `<radialGradient id="wn" cx=".35" cy=".35" r=".6"><stop offset="0" stop-color="#b9a68a"/><stop offset=".45" stop-color="#6d5a44"/><stop offset=".8" stop-color="#2a1d12"/></radialGradient></defs>`;
  bands.forEach((c, i) => { wood += `<rect x="0" y="${i * 66}" width="${WW}" height="66" fill="${c}"/>`; });
  wood += `<rect width="${WW}" height="${WH}" filter="url(#wg)"/><rect width="${WW}" height="${WH}" filter="url(#wh)" opacity=".35"/>`;
  bands.forEach((c, i) => { wood += `<rect x="0" y="${i * 66 + 63}" width="${WW}" height="2" fill="#190d05"/><rect x="0" y="${i * 66 + 65}" width="${WW}" height="1" fill="rgba(255,214,160,.08)"/>`; });
  joints.forEach((xs, row) => xs.forEach(x => {
    const y = row * 66;
    wood += `<rect x="${x}" y="${y}" width="2" height="63" fill="#190d05"/><rect x="${x + 2}" y="${y}" width="1" height="63" fill="rgba(255,214,160,.08)"/>`;
    for (const [nx, ny] of [[x - 8, y + 17], [x - 8, y + 47], [x + 10, y + 18], [x + 10, y + 48]]) {
      wood += `<circle cx="${nx}" cy="${ny + 1}" r="3.6" fill="rgba(20,10,4,.55)"/><circle cx="${nx}" cy="${ny}" r="3" fill="url(#wn)"/>`;
    }
  }));
  wood += '</svg>';
  const woodPng = await snap(wood, `width:${WW * WS}px;height:${WH * WS}px`);
  fs.writeFileSync(path.join(TMP, 'wood.png'), Buffer.from(woodPng, 'base64'));
  await webp([{ png: woodPng, x: 0, y: 0 }], WW * WS, WH * WS, +(process.env.WOOD_Q || 0.7), 'wood.webp');

  // paper.webp: the parchment noise of the mockup (two feTurbulence layers) baked once, 320 px tile at 1.5×.
  const PS = +(process.env.PAPER_SCALE || 1.5), PT = 320;
  const paper = `<svg xmlns="http://www.w3.org/2000/svg" width="${PT * PS}" height="${PT * PS}" viewBox="0 0 ${PT} ${PT}"><filter id="pb" x="0" y="0" width="100%" height="100%" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency=".011" numOctaves="3" seed="9" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .55 0 0 0 0 .36 0 0 0 0 .13 0 0 0 .9 -.4"/></filter><filter id="pa" x="0" y="0" width="100%" height="100%" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="4" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .36 0 0 0 0 .23 0 0 0 0 .09 0 0 0 .62 -.25"/></filter><rect width="${PT}" height="${PT}" fill="#f0ddb4"/><rect width="${PT}" height="${PT}" filter="url(#pb)"/><rect width="${PT}" height="${PT}" filter="url(#pa)"/></svg>`;
  const paperPng = await snap(paper, `width:${PT * PS}px;height:${PT * PS}px`);
  await webp([{ png: paperPng, x: 0, y: 0 }], PT * PS, PT * PS, 0.6, 'paper.webp');

  await ctx.close();
  await b.close();
  process.exit(0);
}

const HTACCESS = fs.readFileSync(path.join(PUB, '.htaccess'), 'utf8');
const CSP = HTACCESS.split('\n').filter(l => l.includes('Header always set Content-Security-Policy') && l.includes('telegram.org'))[0].match(/"(.+)"/)[1];
const INIT = 'query_id=1&user=%7B%22id%22%3A7%7D&hash=x';
const GAME = 12;
const PIC = '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#d08a3c"/><circle cx="32" cy="26" r="12" fill="#f3d2a6"/><rect x="12" y="42" width="40" height="30" rx="15" fill="#f3d2a6"/></svg>';
const PHONE = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true };
const DESK = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 3 };

// ---------- a small durak engine ----------
const NAMES = { 7: 'Петя', 20: 'Аня', 44: 'Коля', 51: 'Маргарита Павловна', 63: 'Дима', 70: 'Олег', 81: 'Света', 92: 'Ибрагим', 99: 'Зритель Вова' };
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const rk = c => c.slice(0, -1);
const su = c => c.slice(-1);
const rv = c => RANKS.indexOf(rk(c));
const fullDeck = n => { const out = []; for (const s of 'shdc') { for (const r of (n === 52 ? RANKS : RANKS.slice(4))) { out.push(r + s); } } return out; };

class Durak {
  constructor(o = {}) {
    this.id = GAME;
    this.rev = 1;
    this.phase = o.phase || 'lobby';
    this.round = o.round || 1;
    this.host = o.host || 7;
    this.rules = { deck: 36, flip: false, throw: 'all', cheat: false, ...(o.rules || {}) };
    this.players = (o.players || [7, 20]).map(id => ({ id, name: NAMES[id] || 'Игрок', username: id === 7 ? 'petya' : null, cards: 0, place: 0, late: 0, caught: false, passed: false }));
    this.hands = {};
    this.att = null;
    this.def = null;
    this.took = false;
    this.first = true;
    this.table = [];
    this.deck = [];
    this.trump = null;
    this.bottom = null;
    this.out = 0;
    this.seq = 0;
    this.log = [];
    this.note = null;
    this.fool = null;
    this.why = null;
    this.wait = null;
    this.places = 0;
    this.due = this.phase === 'lobby' ? Date.now() + 840000 : null;
    this.span = this.phase === 'lobby' ? 900000 : 30000;
  }
  pl(id) { return this.players.find(p => p.id === id); }
  ev(t, o = {}) { this.seq++; this.log.push({ n: this.seq, t, ...o }); if (this.log.length > 40) { this.log.shift(); } }
  bump() { this.rev++; }
  sync() { for (const p of this.players) { p.cards = (this.hands[p.id] || []).length; } }
  alive(p) { return !!p && !p.place && (p.cards > 0 || this.deck.length > 0); }
  next(id, skip) {
    const n = this.players.length;
    const at = this.players.findIndex(p => p.id === id);
    for (let k = 1; k <= n; k++) {
      const p = this.players[(at + k) % n];
      if (p.id !== id && p.id !== skip && this.alive(p)) { return p.id; }
    }
    return 0;
  }
  beats(a, d) { return su(d) === su(a) ? rv(d) > rv(a) : su(d) === this.trump && su(a) !== this.trump; }
  limit() { return this.first ? 5 : 6; }
  unbeaten() { return this.table.filter(t => !t.d).length; }
  room() { return this.table.length < this.limit() && this.unbeaten() < (this.hands[this.def] || []).length; }
  mayThrow(id) {
    if (id === this.def) { return false; }
    const p = this.pl(id);
    if (!p || p.place || !(this.hands[id] || []).length) { return false; }
    return this.rules.throw === 'all' || id === this.att || id === this.next(this.def, this.def);
  }
  ranks() { const s = new Set(); for (const t of this.table) { s.add(rk(t.a)); if (t.d) { s.add(rk(t.d)); } } return s; }
  honest(id) { return !this.rules.cheat || this.pl(id).caught; }
  setup(o) {
    this.phase = 'play';
    this.wait = o.wait || 'lead';
    this.trump = o.trump || 'h';
    this.att = o.att;
    this.def = o.def;
    this.took = !!o.took;
    this.first = o.first !== undefined ? o.first : false;
    this.table = (o.table || []).map(t => ({ a: t.a, ab: t.ab, d: t.d || null, db: t.d ? (t.db || this.def) : null, bad: !!t.bad, dbad: !!t.dbad }));
    this.hands = {};
    for (const id in o.hands) { this.hands[id] = o.hands[id].slice(); }
    const used = new Set([...Object.values(this.hands).flat(), ...this.table.flatMap(t => [t.a, t.d].filter(Boolean))]);
    const left = fullDeck(this.rules.deck).filter(c => !used.has(c));
    for (const p of this.players) {
      if (!this.hands[p.id]) { this.hands[p.id] = []; while (this.hands[p.id].length < (o.others || 6) && left.length) { this.hands[p.id].push(left.shift()); } }
    }
    const n = o.deckN === undefined ? 12 : o.deckN;
    this.bottom = o.bottom || left.find(c => su(c) === this.trump) || null;
    const rest = left.filter(c => c !== this.bottom).slice(0, Math.max(0, n - 1));
    this.deck = n > 0 && this.bottom ? [...rest, this.bottom] : [];
    this.out = o.out || 0;
    for (const p of this.players) {
      p.caught = !!(o.caught || []).includes(p.id);
      p.late = (o.late || {})[p.id] || 0;
      p.passed = !!(o.passed || []).includes(p.id);
      p.place = (o.places || {})[p.id] || 0;
    }
    this.places = Math.max(0, ...this.players.map(p => p.place));
    this.due = Date.now() + (this.wait === 'grace' ? 3000 : 26000);
    this.span = this.wait === 'grace' ? 3000 : 30000;
    this.sync();
    return this;
  }
  start() {
    const d = fullDeck(this.rules.deck);
    let s = 17 + this.round;
    for (let i = d.length - 1; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [d[i], d[j]] = [d[j], d[i]]; }
    this.hands = {};
    for (const p of this.players) { this.hands[p.id] = d.splice(0, 6); p.place = 0; p.late = 0; p.caught = false; p.passed = false; }
    this.deck = d;
    this.bottom = d[d.length - 1];
    this.trump = su(this.bottom);
    this.phase = 'play';
    this.att = this.host;
    this.def = this.next(this.host);
    this.wait = 'lead';
    this.first = true;
    this.took = false;
    this.table = [];
    this.out = 0;
    this.places = 0;
    this.fool = null;
    this.why = null;
    this.due = Date.now() + 30000;
    this.span = 30000;
    this.sync();
    this.ev('start', {});
    this.bump();
  }
  autoSkip() {
    for (const p of this.players) {
      if (p.passed || !this.mayThrow(p.id)) { continue; }
      if (!this.room() || (this.honest(p.id) && !(this.hands[p.id] || []).some(c => this.ranks().has(rk(c))))) { p.passed = true; }
    }
  }
  settle() {
    if (this.wait !== 'throw') { return; }
    this.autoSkip();
    const left = this.players.filter(p => this.mayThrow(p.id) && !p.passed);
    if (left.length) { return; }
    if (this.rules.cheat) { this.wait = 'grace'; this.due = Date.now() + 3000; this.span = 3000; return; }
    this.finish();
  }
  finish() {
    const cards = this.table.flatMap(t => [t.a, t.d].filter(Boolean));
    let nextAtt;
    if (this.took) {
      this.hands[this.def].push(...cards);
      this.ev('took', { by: this.def, count: cards.length });
      nextAtt = this.next(this.def, this.def);
    } else {
      this.out += cards.length;
      this.ev('bito', { count: cards.length });
      nextAtt = this.def;
    }
    this.table = [];
    const order = [this.att, ...this.players.map(p => p.id).filter(id => id !== this.att && id !== this.def), this.def];
    for (const id of order) {
      const h = this.hands[id];
      let k = 0;
      while (h.length < 6 && this.deck.length) { h.push(this.deck.shift()); k++; }
      if (k) { this.ev('draw', { by: id, count: k }); }
    }
    this.sync();
    for (const p of this.players) {
      if (!p.place && !p.cards && !this.deck.length) { p.place = ++this.places; this.ev('outp', { by: p.id, place: p.place }); }
    }
    const live = this.players.filter(p => !p.place);
    if (live.length <= 1) { this.end(live.length ? live[0].id : 0, live.length ? 'fool' : 'draw'); return; }
    for (const p of this.players) { p.passed = false; }
    this.att = this.alive(this.pl(nextAtt)) ? nextAtt : this.next(nextAtt);
    this.def = this.next(this.att);
    this.took = false;
    this.first = false;
    this.wait = 'lead';
    this.round++;
    this.due = Date.now() + 30000;
    this.span = 30000;
  }
  end(fool, why) {
    this.sync();
    this.phase = 'end';
    this.fool = fool;
    this.why = why;
    this.wait = null;
    this.due = Date.now() + 590000;
    this.span = 600000;
    this.ev('end', { fool, why, ids: this.players.map(p => p.id) });
    this.bump();
  }
  close(why) {
    this.phase = 'done';
    this.why = why;
    this.due = null;
    this.wait = null;
    this.ev('close', { why });
    this.bump();
  }
  view(viewer) {
    const me = viewer && this.pl(viewer) ? viewer : 0;
    const out = {
      ok: true, id: this.id, rev: this.rev, now: Date.now(), phase: this.phase, round: this.round, due: this.due, span: this.span, wait: this.wait, host: this.host,
      rules: { ...this.rules }, players: this.players.map(p => ({ id: p.id, name: p.name, username: p.username, cards: p.cards, place: p.place, late: p.late, caught: p.caught, passed: p.passed })),
      me: me ? { id: me, seat: this.players.findIndex(p => p.id === me), hand: (this.hands[me] || []).slice() } : null,
      att: this.att, def: this.def, took: this.took, first: this.first,
      table: this.table.map(t => ({ a: t.a, ab: t.ab, d: t.d || null, db: t.d ? t.db : null })),
      deck: this.deck.length, trump: this.trump, bottom: this.bottom, out: this.out, seq: this.seq, log: this.log.slice(-30),
      note: this.note, talk: this.phase !== 'done', fool: this.fool, why: this.why
    };
    if (this.phase === 'end' || this.phase === 'done') { out.hands = Object.fromEntries(Object.entries(this.hands).map(([k, v]) => [k, v.slice()])); }
    return out;
  }
  act(me, body) {
    const a = body.act;
    const p = this.pl(me);
    const no = code => ({ code });
    if (this.phase === 'done') { return no('over'); }
    if (a === 'join') {
      if (this.phase !== 'lobby' && this.phase !== 'end') { return no('phase'); }
      if (p) { return no('phase'); }
      if (this.players.length >= (this.rules.deck === 52 ? 8 : 6)) { return no('full'); }
      this.players.push({ id: me, name: NAMES[me] || 'Игрок', username: null, cards: 0, place: 0, late: 0, caught: false, passed: false });
      this.bump();
      return null;
    }
    if (!p) { return no('player'); }
    if (a === 'leave') {
      if (this.phase === 'lobby' || this.phase === 'end') {
        if (me === this.host) { this.close('host'); return null; }
        this.players = this.players.filter(x => x.id !== me);
        this.bump();
        return null;
      }
      this.end(me, 'gave');
      return null;
    }
    if (a === 'rules') {
      if (me !== this.host) { return no('host'); }
      if (this.phase !== 'lobby' && this.phase !== 'end') { return no('phase'); }
      const r = { ...this.rules, ...body.rules };
      if (r.deck === 36 && this.players.length > 6) { return no('full'); }
      this.rules = r;
      this.bump();
      return null;
    }
    if (a === 'start') {
      if (me !== this.host) { return no('host'); }
      if (this.phase !== 'lobby' && this.phase !== 'end') { return no('phase'); }
      if (this.players.length < 2) { return no('few'); }
      if (this.phase === 'end') { this.round = 1; }
      this.start();
      return null;
    }
    if (this.phase !== 'play') { return no('phase'); }
    const hand = this.hands[me] || [];
    const card = body.card;
    if (a === 'play') {
      if (!hand.includes(card)) { return no('card'); }
      if (!this.table.length) {
        if (this.wait !== 'lead' || this.att !== me) { return no('turn'); }
      } else {
        if (this.wait === 'grace' || !this.mayThrow(me) || p.passed) { return no('turn'); }
        if (!this.room()) { return no('limit'); }
      }
      const fair = !this.table.length || this.ranks().has(rk(card));
      if (!fair && this.honest(me)) { return no('rule'); }
      hand.splice(hand.indexOf(card), 1);
      this.table.push({ a: card, ab: me, d: null, db: null, bad: !fair, dbad: false });
      this.ev('play', { by: me, card });
      if (!this.took) { this.wait = 'def'; }
      this.due = Date.now() + 30000;
      this.span = 30000;
      this.sync();
      this.settle();
      this.bump();
      return null;
    }
    if (a === 'beat') {
      if (me !== this.def || this.took || this.wait === 'grace') { return no('turn'); }
      if (!hand.includes(card)) { return no('card'); }
      const t = this.table[body.on];
      if (!t || t.d) { return no('rule'); }
      const fair = this.beats(t.a, card);
      if (!fair && this.honest(me)) { return no('rule'); }
      hand.splice(hand.indexOf(card), 1);
      t.d = card;
      t.db = me;
      t.dbad = !fair;
      this.ev('beat', { by: me, card, on: body.on });
      if (!this.unbeaten()) { this.wait = 'throw'; }
      this.due = Date.now() + 30000;
      this.sync();
      this.settle();
      this.bump();
      return null;
    }
    if (a === 'flip') {
      if (!this.table.length) { return no('turn'); }
      if (me !== this.def || !this.rules.flip || this.took) { return no('turn'); }
      if (!hand.includes(card)) { return no('card'); }
      const nx = this.next(me, me);
      if (this.table.some(t => t.d) || this.table.some(t => rk(t.a) !== rk(card)) || (this.hands[nx] || []).length < this.table.length + 1) { return no('rule'); }
      hand.splice(hand.indexOf(card), 1);
      this.table.push({ a: card, ab: me, d: null, db: null, bad: false, dbad: false });
      this.att = me;
      this.def = nx;
      this.wait = 'def';
      this.ev('flip', { by: me, card });
      this.due = Date.now() + 30000;
      this.sync();
      this.bump();
      return null;
    }
    if (a === 'take') {
      if (me !== this.def || this.took) { return no('turn'); }
      if (!this.unbeaten()) { return no('rule'); }
      this.took = true;
      this.wait = 'throw';
      for (const x of this.players) { x.passed = false; }
      this.ev('take', { by: me });
      this.due = Date.now() + 30000;
      this.settle();
      this.bump();
      return null;
    }
    if (a === 'pass') {
      if (this.wait !== 'throw' || !this.mayThrow(me) || p.passed) { return no('turn'); }
      p.passed = true;
      this.ev('pass', { by: me });
      this.settle();
      this.bump();
      return null;
    }
    if (a === 'catch') {
      if (!this.rules.cheat || !this.table.length) { return no('rule'); }
      const i = this.table.findIndex(t => t.a === card || t.d === card);
      if (i < 0) { return no('card'); }
      const t = this.table[i];
      const isA = t.a === card;
      const bad = isA ? t.bad : t.dbad;
      if (!bad) { this.note = 'honest'; this.bump(); return null; }
      const who = isA ? t.ab : t.db;
      if (isA) {
        this.hands[t.ab].push(t.a);
        if (t.d) { this.hands[t.db].push(t.d); }
        this.table.splice(i, 1);
      } else {
        this.hands[t.db].push(t.d);
        t.d = null;
        t.db = null;
        t.dbad = false;
        if (this.wait === 'throw' || this.wait === 'grace') { this.wait = 'def'; }
      }
      this.pl(who).caught = true;
      this.ev('caught', { card, who, by: me });
      if (!this.table.length) { this.wait = 'lead'; }
      else if (this.wait === 'grace') { this.wait = this.unbeaten() ? 'def' : 'throw'; }
      this.due = Date.now() + 30000;
      this.span = 30000;
      this.sync();
      this.bump();
      return null;
    }
    return no('phase');
  }
}

const SIX = [7, 20, 44, 51, 63, 70];
const EIGHT = [7, 20, 44, 51, 63, 70, 81, 92];
const FIX = {
  lobbyHost: () => new Durak({ players: [7, 20] }),
  lobbyAlone: () => new Durak({ players: [7] }),
  lobbyFive: () => new Durak({ players: [7, 20, 44, 51, 63] }),
  lobbySeven: () => new Durak({ players: EIGHT.slice(0, 7), rules: { deck: 52 } }),
  lobbyEight: () => new Durak({ players: EIGHT, rules: { deck: 52 } }),
  lead2: () => new Durak({ players: [7, 20] }).setup({ trump: 'h', att: 7, def: 20, wait: 'lead', first: true, deckN: 22, hands: { 7: ['6s', '9c', 'Jd', '10h', 'Qh', 'Ac'], 20: ['9h', 'Kd', '6c', '8s', '7d', 'Qs'] } }),
  def2: () => new Durak({ players: [7, 20] }).setup({ trump: 'h', att: 20, def: 7, wait: 'def', deckN: 14, table: [{ a: '9s', ab: 20 }, { a: '9d', ab: 20 }], hands: { 7: ['6c', '10s', 'Jd', 'Kc', '7h', 'Qh'], 20: ['9h', 'Kd', '6d', '8s'] } }),
  defOne: () => new Durak({ players: [7, 20] }).setup({ trump: 'h', att: 20, def: 7, wait: 'def', deckN: 14, table: [{ a: '9s', ab: 20 }], hands: { 7: ['6c', '10s', 'Jd', 'Kc', '8d', 'Ad'], 20: ['9h', 'Kd', '6d', '8s', '7c'] } }),
  throw2: () => new Durak({ players: [7, 20] }).setup({ trump: 's', att: 7, def: 20, wait: 'throw', deckN: 10, table: [{ a: '8c', ab: 7, d: 'Jc', db: 20 }], hands: { 7: ['8d', 'Jh', '6h', 'Qd', 'Ac'], 20: ['7s', '9d', '10c', 'Kh', '6c'] } }),
  flip3: () => new Durak({ players: [7, 20, 44], rules: { flip: true } }).setup({ trump: 'c', att: 20, def: 7, wait: 'def', deckN: 8, table: [{ a: '7d', ab: 20 }], hands: { 7: ['7s', '9c', 'Qd', 'Ah', '6h', '10d'], 20: ['8h', 'Js', 'Kd', '6s', 'Qc'], 44: ['9s', '10h', 'Jh', 'Ks', '8d', '6d'] } }),
  cheat2: () => new Durak({ players: [7, 20], rules: { cheat: true } }).setup({ trump: 'd', att: 7, def: 20, wait: 'throw', deckN: 9, table: [{ a: '9c', ab: 7, d: 'Kc', db: 20 }], hands: { 7: ['6h', '9h', 'Qs', 'Ad', '7c'], 20: ['8s', 'Jh', '10d', '7s', 'Ah'] } }),
  catchBad: () => new Durak({ players: [7, 20], rules: { cheat: true } }).setup({ trump: 'd', att: 7, def: 20, wait: 'def', deckN: 9, table: [{ a: '9c', ab: 7, d: 'Kc', db: 20 }, { a: '6h', ab: 7, bad: true }], hands: { 7: ['9h', 'Qs', 'Ad', '7c'], 20: ['8s', 'Jh', '10d', '7s', 'Ah'] } }),
  caught2: () => new Durak({ players: [7, 20], rules: { cheat: true } }).setup({ trump: 'd', att: 7, def: 20, wait: 'throw', deckN: 9, caught: [7], table: [{ a: '9c', ab: 7, d: 'Kc', db: 20 }], hands: { 7: ['6h', '9h', 'Qs', 'Ad', '7c'], 20: ['8s', 'Jh', '10d', '7s', 'Ah'] } }),
  grace2: () => new Durak({ players: [7, 20], rules: { cheat: true } }).setup({ trump: 'd', att: 7, def: 20, wait: 'grace', deckN: 9, passed: [7], table: [{ a: '9c', ab: 7, d: 'Kc', db: 20 }, { a: '9s', ab: 7, d: 'Js', db: 20 }], hands: { 7: ['6h', 'Qs', 'Ad', '7c'], 20: ['8s', 'Jh', '10d', 'Ah'] } }),
  big8: () => new Durak({ players: EIGHT, rules: { deck: 52 } }).setup({
    trump: 'c', att: 20, def: 44, wait: 'def', deckN: 3, out: 18, others: 5, late: { 63: 2 },
    table: [{ a: '5h', ab: 20, d: 'Kh', db: 44 }, { a: '5s', ab: 7, d: '9s', db: 44 }, { a: '9d', ab: 51, d: 'Qd', db: 44 }, { a: 'Kd', ab: 20, d: 'Ad', db: 44 }, { a: '5d', ab: 63, d: '2c', db: 44 }, { a: 'Qs', ab: 7 }],
    hands: { 7: ['2h', '3s', '5c', '9h', '10d', 'Qh', 'Jc', 'Ah', '4d', '7s', '8h', 'Kc', 'As'], 44: ['3c', '4h', '6c', '7h', '8d', 'Js', 'Ks'] }
  }),
  play6: () => new Durak({ players: SIX }).setup({ trump: 's', att: 44, def: 51, wait: 'def', deckN: 0, others: 4, places: { 63: 1 }, table: [{ a: '10h', ab: 44 }, { a: '10c', ab: 7 }], hands: { 7: ['6h', 'Jh', 'Qd', 'As'], 63: [] } }),
  endFool: () => { const g = new Durak({ players: [7, 20, 44] }).setup({ trump: 'h', att: 7, def: 20, deckN: 0, places: { 7: 1, 44: 2 }, hands: { 7: [], 44: [], 20: ['6s', 'Qh', 'Kd', '10c', '9h'] } }); g.end(20, 'fool'); return g; },
  endFoolMe: () => { const g = new Durak({ players: [7, 20] }).setup({ trump: 'h', att: 7, def: 20, deckN: 0, places: { 20: 1 }, hands: { 20: [], 7: ['6s', 'Ah', 'Kd'] } }); g.end(7, 'fool'); return g; },
  endDraw: () => { const g = new Durak({ players: [7, 20] }).setup({ trump: 'h', att: 7, def: 20, deckN: 0, hands: { 7: [], 20: [] } }); g.end(0, 'draw'); return g; },
  endGave: () => { const g = new Durak({ players: [7, 20, 44] }).setup({ trump: 'h', att: 7, def: 20, deckN: 4, hands: { 7: ['6s', '7s'], 20: ['9h'], 44: ['Qd', 'Ks', '6d'] } }); g.end(44, 'gave'); return g; },
  doneFool: () => { const g = FIX.endFool(); g.close('idle'); g.why = 'fool'; return g; },
  doneLobby: () => { const g = new Durak({ players: [7, 20] }); g.close('lobby'); return g; }
};

let MID = 100;
function msg(from, text, ago = 60000) {
  return { id: ++MID, from, name: NAMES[from] || 'Игрок', text, at: Date.now() - ago };
}

function tgStub(init, scheme, uid, start) {
  return `window.__tg=[];(function(){var log=function(n){return function(){window.__tg.push(n);}};
window.Telegram={WebApp:{version:'8.0',platform:'ios',colorScheme:'${scheme || 'dark'}',themeParams:{},initData:${JSON.stringify(init)},initDataUnsafe:{user:{id:${uid},first_name:'Тест'},start_param:'${start || 'dk' + GAME}'},
ready:log('ready'),expand:log('expand'),close:log('close'),isVersionAtLeast(){return true},disableVerticalSwipes:log('disableVerticalSwipes'),
onEvent:function(n,f){window.__tg.push('onEvent:'+n);(window.__tgEv=window.__tgEv||{})[n]=f;},offEvent:log('offEvent'),setHeaderColor:function(c){window.__tg.push('setHeaderColor:'+c)},setBackgroundColor:function(c){window.__tg.push('setBackgroundColor:'+c)},setBottomBarColor:function(c){window.__tg.push('setBottomBarColor:'+c)},
showConfirm:function(){window.__tg.push('showConfirm')},showPopup:function(){window.__tg.push('showPopup')},
BackButton:{show:log('back.show'),hide:log('back.hide'),onClick:function(f){window.__tg.push('back.onClick');window.__tgBack=f;},offClick:log('back.offClick')},
HapticFeedback:{impactOccurred:function(s){window.__tg.push('haptic.impact:'+s)},notificationOccurred:function(s){window.__tg.push('haptic.notify:'+s)},selectionChanged:log('haptic.select')}}};})();`;
}

function view(srv, body) {
  const out = srv.game.view(srv.viewer);
  srv.game.note = null;
  if (typeof body.chat === 'number') {
    out.chat = body.chat > 0 ? srv.chat.filter(m => m.id > body.chat) : srv.chat.slice(-200);
  }
  return out;
}
function errBody(srv, code, body) {
  return { status: 409, body: { ok: false, error: code, state: view(srv, body) } };
}
function engine(body, srv) {
  const me = srv.viewer && srv.game.pl(srv.viewer) ? srv.viewer : srv.uid;
  const r = srv.game.act(me, body);
  if (body.act === 'join' && !r) { srv.viewer = srv.uid; }
  return r ? errBody(srv, r.code, body) : null;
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
  const srv = { game: cfg.game ? cfg.game() : FIX.lobbyHost(), viewer: cfg.viewer === undefined ? uid : cfg.viewer, uid, act: cfg.act || engine, photos: cfg.photos || { 20: 'https://t.me/i/userpic/320/anya.svg' }, status: cfg.status || 0, abort: !!cfg.abort, chat: cfg.chat ? cfg.chat() : [], say: cfg.say || null, delay: 0 };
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
          if (n.nodeType === 1 && n.parentNode && n.parentNode.classList && n.parentNode.classList.contains('dk-fx')) { window.__fx.push({ cls: n.className, c: n.getAttribute('data-c'), t: Math.round(performance.now()) }); }
        }
      }
    }).observe(document, { subtree: true, childList: true });
  });
  if (cfg.local) {
    await p.addInitScript(l => { try { for (const k in l) { localStorage.setItem(k, l[k]); } } catch (e) { return; } }, cfg.local);
  }
  await p.route('https://telegram.org/**', r => r.fulfill({ body: cfg.noTg ? '' : tgStub(cfg.init === undefined ? INIT : cfg.init, cfg.scheme, uid, cfg.start), contentType: 'text/javascript' }));
  await p.route(u => u.pathname === '/tg-app.php', async r => {
    const res = await r.fetch();
    await r.fulfill({ response: res, headers: { ...res.headers(), 'content-security-policy': CSP } });
  });
  await p.route(u => u.pathname === '/tg-app', r => {
    navs.push(r.request().url());
    r.fulfill({ body: '<!DOCTYPE html><title>games</title><p>games</p>', contentType: 'text/html' });
  });
  await p.route(u => (u.hostname === 't.me' && u.pathname.startsWith('/i/userpic/')) || (u.hostname === 'maknemy.com' && u.pathname.startsWith('/img/')), r => r.fulfill({ body: PIC, contentType: 'image/svg+xml' }));
  await p.route(u => u.pathname === '/api/cm_durak.php', async r => {
    let body = {};
    try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) { body = {}; }
    log.push(body);
    if (srv.delay) { await new Promise(res => setTimeout(res, srv.delay)); }
    if (srv.abort) { await r.abort('failed'); return; }
    if (srv.status) { await r.fulfill({ status: srv.status, contentType: 'application/json', body: JSON.stringify({ ok: false, error: srv.status === 403 ? 'auth' : srv.status === 404 ? 'none' : 'x' }) }); return; }
    if (body.photos === true) {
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
  await p.goto(`${ORIGIN}/tg-app.php?tgWebAppStartParam=${cfg.start || 'dk' + GAME}${cfg.q || ''}`, { waitUntil: 'load' });
  if (!cfg.noWait) {
    await p.waitForFunction(() => document.getElementById('dk').getAttribute('aria-busy') === 'false', null, { timeout: 8000 }).catch(() => {});
    await p.evaluate(() => document.fonts.ready);
  }
  await p.waitForTimeout(cfg.settle || 500);
  return { ctx, p, errs, log, srv, navs };
}

const txt = async (p, sel) => ((await p.locator(sel).first().textContent()) || '').replace(/ /g, ' ');
const count = (p, sel) => p.locator(sel).count();
const vis = (p, sel) => p.locator(sel).first().isVisible();
const tgCalls = p => p.evaluate(() => window.__tg || []);
const csp = p => p.evaluate(() => window.__csp || []);
const fxLog = p => p.evaluate(() => window.__fx || []);
const acts = log => log.filter(x => x.act);
const polls = log => log.filter(x => !x.act && !x.photos && typeof x.say !== 'string');
const has = (p, sel, cls) => p.locator(sel).first().evaluate((n, c) => n.classList.contains(c), cls);
const hand = p => p.evaluate(() => [...document.querySelectorAll('.dk-hand .dk-hc')].map(n => ({ c: n.dataset.c, ok: n.classList.contains('is-ok'), no: n.classList.contains('is-no'), sel: n.classList.contains('is-sel') })));
const tableCards = p => p.evaluate(() => [...document.querySelectorAll('.dk-pairs .dk-pair')].map(n => [...n.querySelectorAll('.dk-card')].map(c => c.dataset.c)));
const H = c => `.dk-hand .dk-hc[data-c="${c}"]`;
const T = c => `.dk-pairs .dk-card[data-c="${c}"]`;
async function clean(p, errs, tag) {
  check(`no console errors (${tag})`, errs.length === 0, errs);
  const v = await csp(p);
  check(`no CSP violations (${tag})`, v.length === 0, v);
}
async function shot(p, name, full) {
  await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(OUT, name + '.png'), fullPage: !!full });
}
async function settle(p, ms = 700) { await p.waitForTimeout(ms); }
async function noOverflow(p) {
  return p.evaluate(() => {
    const iw = window.innerWidth;
    const bad = [];
    for (const n of document.querySelectorAll('#dk *')) {
      if (n.closest('.dk-fx') || n.closest('.dk-sprite') || n.closest('.dk-hero-fan') || n.closest('.dk-ix') || n.closest('svg')) { continue; }
      const r = n.getBoundingClientRect();
      if (r.width && (r.right > iw + 0.5 || r.left < -0.5)) { bad.push((typeof n.className === 'string' ? n.className : n.tagName) + ' ' + Math.round(r.left) + '..' + Math.round(r.right)); }
    }
    return { sw: document.documentElement.scrollWidth, iw, bad: bad.slice(0, 5) };
  });
}
async function smallTargets(p) {
  return p.evaluate(() => {
    const bad = [];
    for (const n of document.querySelectorAll('#dk button')) {
      if (n.classList.contains('dk-hc') || n.closest('[hidden]')) { continue; }
      const r = n.getBoundingClientRect();
      if (!r.width) { continue; }
      const min = n.classList.contains('dk-sw') || n.classList.contains('dk-seg-o') ? 31.5 : n.classList.contains('dk-act') || n.classList.contains('dk-hbtn') ? 39.5 : 43.5;
      if (r.height < min || r.width < min) { bad.push(n.className + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); }
    }
    return bad;
  });
}
async function geometry(p) {
  return p.evaluate(() => {
    const R = n => { const r = n.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
    const cut = (a, c) => Math.max(0, Math.min(a.r, c.r) - Math.max(a.l, c.l)) * Math.max(0, Math.min(a.b, c.b) - Math.max(a.t, c.t));
    const board = document.querySelector('.dk-board');
    const pairsBox = R(document.querySelector('.dk-pairs'));
    const bb = R(board);
    const out = { issues: [], tw: 0, hw: 0, seatW: 0 };
    const pairs = [...document.querySelectorAll('.dk-pairs .dk-pair')].map(n => {
      const cards = [...n.querySelectorAll('.dk-card')].map(R);
      return { l: Math.min(...cards.map(c => c.l)), t: Math.min(...cards.map(c => c.t)), r: Math.max(...cards.map(c => c.r)), b: Math.max(...cards.map(c => c.b)) };
    });
    for (let i = 0; i < pairs.length; i++) {
      const a = pairs[i];
      if (a.l < pairsBox.l - 6 || a.r > pairsBox.r + 6 || a.t < pairsBox.t - 6 || a.b > pairsBox.b + 6) { out.issues.push('pair ' + i + ' leaves the table area ' + JSON.stringify(a) + ' ' + JSON.stringify(pairsBox)); }
      for (let j = i + 1; j < pairs.length; j++) { if (cut(a, pairs[j]) > 6) { out.issues.push('pairs ' + i + '/' + j + ' overlap'); } }
    }
    const top = ['.dk-deck', '.dk-tags', '.dk-out'].map(s => document.querySelector(s)).filter(n => n && !n.hidden && n.getClientRects().length).map(R);
    for (let i = 0; i < top.length; i++) { for (let j = i + 1; j < top.length; j++) { if (cut(top[i], top[j]) > 4) { out.issues.push('top band items overlap ' + i + '/' + j); } } }
    for (const n of document.querySelectorAll('.dk-hand .dk-hc')) {
      const r = R(n);
      if (r.l < bb.l - 2 || r.r > bb.r + 2) { out.issues.push('hand card outside the board ' + n.dataset.c); }
      if (r.b > bb.b + 2) { out.issues.push('hand card below the board ' + n.dataset.c); }
    }
    const acts = document.querySelector('.dk-acts');
    if (acts) {
      const a = R(acts);
      for (const n of document.querySelectorAll('.dk-acts-btns .dk-act')) { const r = R(n); if (r.r > a.r + 1 || r.l < a.l - 1) { out.issues.push('action button cut ' + n.textContent); } }
    }
    const seats = [...document.querySelectorAll('.dk-seat')].map(R);
    for (const s of seats) { if (s.l < -0.5 || s.r > innerWidth + 0.5) { out.issues.push('seat outside the screen'); } }
    if (seats.length) { out.seatW = Math.round(Math.min(...seats.map(s => s.w))); }
    const tc = document.querySelector('.dk-pairs .dk-card');
    out.tw = tc ? Math.round(tc.offsetWidth) : 0;
    const hc = document.querySelector('.dk-hand .dk-hc');
    out.hw = hc ? Math.round(hc.offsetWidth) : 0;
    const ix = document.querySelector('.dk-pairs .dk-ix b');
    out.ixPx = ix ? Math.round(parseFloat(getComputedStyle(ix).fontSize) * 10) / 10 : 0;
    out.bottomGap = Math.round(innerHeight - bb.b);
    return out;
  });
}
async function tapCard(p, sel) {
  await p.locator(sel).first().tap({ force: true });
}
async function dragTo(p, from, to) {
  const a = await p.locator(from).first().boundingBox();
  const c = await p.locator(to).first().boundingBox();
  const s = { x: a.x + a.width / 2, y: a.y + a.height * 0.3 };
  const e = { x: c.x + c.width / 2, y: c.y + c.height / 2 };
  await p.mouse.move(s.x, s.y);
  await p.mouse.down();
  for (let i = 1; i <= 16; i++) { await p.mouse.move(s.x + (e.x - s.x) * i / 16, s.y + (e.y - s.y) * i / 16); }
  await p.waitForTimeout(80);
  await p.mouse.up();
  await p.waitForTimeout(500);
}

if (want.has('static')) {
  const js = fs.readFileSync(path.join(PUB, 'js', 'tg-durak.js'), 'utf8').replace(/\r\n/g, '\n');
  const css = fs.readFileSync(path.join(PUB, 'css', 'tg-durak.css'), 'utf8').replace(/\r\n/g, '\n');
  const gjs = fs.readFileSync(path.join(PUB, 'js', 'tg-games.js'), 'utf8').replace(/\r\n/g, '\n');
  const gcss = fs.readFileSync(path.join(PUB, 'css', 'tg-games.css'), 'utf8').replace(/\r\n/g, '\n');
  const php = fs.readFileSync(path.join(PUB, 'tg-app.php'), 'utf8');
  check('static: tg-app.php loads tg-durak.css / tg-durak.js and the #dk root', php.includes('css/tg-durak.css?v=') && php.includes('js/tg-durak.js?v=') && php.includes('<main class="dk" id="dk"'));
  check('static: no comments in js', !/^\s*\/\//m.test(js) && !js.includes('/*') && !/^\s*\/\//m.test(gjs) && !gjs.includes('/*'));
  check('static: no comments in css', !css.includes('/*') && !gcss.includes('/*'));
  check('static: no innerHTML / insertAdjacentHTML / document.write / eval', !/innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/.test(js + gjs));
  check('static: no style strings (setAttribute style / cssText)', !/setAttribute\(\s*["']style|cssText/.test(js + gjs));
  check('static: no inline handlers', !/\.on(click|load|error|input|submit|pointerdown)\s*=/.test(js));
  check('static: no window.confirm / alert / prompt', !/\b(confirm|alert|prompt)\(/.test(js.replace(/showConfirm/g, '')));
  check('static: no blend modes', !/blend-mode|globalCompositeOperation/.test(js + css + gjs + gcss));
  check('static: no live feTurbulence noise', !/feTurbulence/.test(js + css + gjs + gcss));
  check('static: ES5 style (no let/const/=>/template strings/class)', !/\b(let|const|class)\s|=>|`/.test(js) && !/\b(let|const|class)\s|=>|`/.test(gjs));
  check('static: one IIFE with "use strict"', js.startsWith('(function () {\n  "use strict";') && js.trimEnd().endsWith('})();'));
  check('static: no NUL bytes or raw no-break spaces', ![js, css, gjs, gcss].some(s => s.includes(String.fromCharCode(0)) || s.includes(String.fromCharCode(160))));
  check('static: prefers-reduced-motion handled', css.includes('prefers-reduced-motion: reduce') && js.includes('prefers-reduced-motion'));
  check('static: backdrop-filter not used', !/backdrop-filter/.test(css + gcss));
  check('static: no external fonts or images', !/url\(\s*["']?https?:/.test(css + gcss) && !/fonts\.googleapis|@import/.test(css));
  check('static: pointer events and touch-action for dragging', /pointerdown/.test(js) && /setPointerCapture/.test(js) && /touch-action:\s*none/.test(css));
  check('static: user text only through textContent', !/\.innerText\s*=|\.innerHTML/.test(js));
  const sizes = fs.readdirSync(path.join(PUB, 'assets', 'durak')).map(f => [f, fs.statSync(path.join(PUB, 'assets', 'durak', f)).size]);
  const total = sizes.reduce((a, [, s]) => a + s, 0);
  check('static: baked textures are WebP and under 300 KB together', sizes.every(([f]) => f.endsWith('.webp')) && total < 300 * 1024, sizes);
  console.log('      assets: ' + sizes.map(([f, s]) => f + ' ' + (s / 1024).toFixed(1) + ' KB').join(', ') + ' — total ' + (total / 1024).toFixed(1) + ' KB');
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
    const { ctx, p, errs, log } = await open(PHONE, { game: FIX.lobbyHost });
    const first = polls(log)[0] || {};
    check('lobby host: first request carries initData, game 12 and chat 0', first.init === INIT && first.game === GAME && first.chat === 0, first);
    const calls = await tgCalls(p);
    check('lobby host: ready, expand, swipes off, colours #0a1220', ['ready', 'expand', 'disableVerticalSwipes', 'back.hide', 'onEvent:activated', 'onEvent:themeChanged', 'setHeaderColor:#0a1220', 'setBackgroundColor:#0a1220'].every(c => calls.includes(c)), calls);
    check('lobby host: title «Дурак», «Комната 12»', (await txt(p, '.dk-title')) === 'Дурак' && (await txt(p, '.dk-sub')) === 'Комната 12');
    check('lobby host: hero fan of 3 real cards, «Ждём игроков», countdown', await count(p, '.dk-hero-fan .dk-face') === 3 && (await txt(p, '.dk-hero-t')) === 'Ждём игроков' && /до закрытия \d+:\d\d/.test(await txt(p, '.dk-hero .dk-timer')));
    check('lobby host: plate «За столом 2 из 6», 6 chairs, 2 taken', (await txt(p, '.dk-lounge-plate')) === 'За столом 2 из 6' && await count(p, '.dk-chair') === 6 && await count(p, '.dk-chair:not(.is-free)') === 2);
    check('lobby host: me «Вы» with «создатель», Аня by name', (await txt(p, '.dk-chair.is-me .dk-chair-n')) === 'Вы' && (await txt(p, '.dk-chair.is-me .dk-chair-k')) === 'создатель' && (await txt(p, '.dk-chair[data-id="20"] .dk-chair-n')) === 'Аня');
    check('lobby host: rules editable — 2 switches, 2 segmented controls', await count(p, '.dk-rules .dk-sw') === 2 && await count(p, '.dk-rules .dk-seg') === 2 && (await txt(p, '.dk-rules-t')) === 'Правила стола');
    check('lobby host: «Начать» enabled, «Закрыть комнату» quiet button', await p.locator('.dk-bar [data-act="start"]').isEnabled() && (await txt(p, '.dk-bar [data-act="start"]')) === 'Начать' && await vis(p, '.dk-quit'));
    const small = await smallTargets(p);
    check('lobby host: touch targets big enough', small.length === 0, small);
    await shot(p, 'durak-lobby-host-390-dark');
    await shot(p, 'durak-lobby-host-390-dark-full', true);
    await p.locator('.dk-quit').tap();
    await p.waitForTimeout(400);
    check('close room: in-app dialog, focus on «Отмена»', await vis(p, '.dk-dlg [role="alertdialog"]') && (await txt(p, '.dk-dlg-t')) === 'Закрыть комнату?' && await p.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-act') === 'no'));
    await shot(p, 'durak-dialog-close-390-dark');
    await p.keyboard.press('Escape');
    await p.waitForTimeout(150);
    check('close room: Esc cancels, nothing sent', !(await vis(p, '.dk-dlg')) && acts(log).length === 0);
    await p.locator('.dk-quit').tap();
    await p.waitForTimeout(300);
    await p.locator('.dk-dlg [data-act="yes"]').tap();
    await settle(p);
    check('close room: sends {act:"leave"}, result «Комната закрыта» with the reason', acts(log).length === 1 && acts(log)[0].act === 'leave' && (await txt(p, '.dk-res-t')) === 'Комната закрыта' && (await txt(p, '.dk-res-s')) === 'Создатель закрыл комнату');
    check('close room: dock offers «Закрыть», no chat button', (await txt(p, '.dk-bar [data-act="close"]')) === 'Закрыть' && !(await vis(p, '.dk-chat-btn')));
    await p.locator('.dk-bar [data-act="close"]').tap();
    check('close room: «Закрыть» closes the Mini App', (await tgCalls(p)).includes('close'));
    await clean(p, errs, 'lobby host');
    await ctx.close();
  }
  {
    const { ctx, p, errs, log } = await open(PHONE, { game: FIX.lobbyHost, uid: 20 });
    check('lobby guest: rules read-only (no switches), values shown', await count(p, '.dk-rules .dk-sw') === 0 && await count(p, '.dk-rules .dk-rule-v') === 4 && (await txt(p, '.dk-rules-s')) === 'Выбирает создатель комнаты');
    check('lobby guest: «Встать из-за стола», no quit', (await txt(p, '.dk-bar [data-act="stand"]')) === 'Встать из-за стола' && !(await vis(p, '.dk-quit')));
    await shot(p, 'durak-lobby-guest-390-dark', true);
    await p.locator('.dk-bar [data-act="stand"]').tap();
    await settle(p);
    check('lobby guest: stand sends {act:"leave"} and offers «Сесть за стол»', acts(log)[0] && acts(log)[0].act === 'leave' && (await txt(p, '.dk-bar [data-act="join"]')) === 'Сесть за стол');
    await clean(p, errs, 'lobby guest');
    await ctx.close();
  }
  {
    const { ctx, p, errs, log } = await open(PHONE, { game: FIX.lobbyHost, uid: 99, viewer: null });
    check('lobby spectator: «Сесть за стол» enabled', await p.locator('.dk-bar [data-act="join"]').isEnabled());
    await p.locator('.dk-bar [data-act="join"]').tap();
    await settle(p);
    check('lobby spectator: join seats me, plate 3 из 6, success haptic', acts(log)[0].act === 'join' && (await txt(p, '.dk-lounge-plate')) === 'За столом 3 из 6' && (await txt(p, '.dk-chair.is-me .dk-chair-n')) === 'Вы' && (await tgCalls(p)).includes('haptic.notify:success'));
    await clean(p, errs, 'lobby spectator');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open(PHONE, { game: FIX.lobbyAlone });
    check('lobby alone: «Начать» disabled with «Нужно хотя бы двое»', await p.locator('.dk-bar [data-act="start"]').isDisabled() && (await txt(p, '.dk-bar .dk-btn-s')) === 'Нужно хотя бы двое');
    await shot(p, 'durak-lobby-alone-390-dark');
    await clean(p, errs, 'lobby alone');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open(PHONE, { game: FIX.lobbyEight, uid: 99, viewer: null });
    check('lobby full (8 of 8 with 52 cards): «Мест нет» disabled', await p.locator('.dk-bar [data-act="join"]').isDisabled() && (await txt(p, '.dk-bar [data-act="join"]')) === 'Мест нет' && (await txt(p, '.dk-lounge-plate')) === 'За столом 8 из 8');
    await shot(p, 'durak-lobby-full8-390-dark');
    await clean(p, errs, 'lobby full');
    await ctx.close();
  }
  {
    const { ctx, p, errs, log } = await open(PHONE, { game: FIX.lobbyHost });
    await p.locator('.dk-bar [data-act="start"]').tap();
    await settle(p, 1400);
    check('start: {act:"start"} → table with 6 cards in my hand, deck, trump', acts(log)[0].act === 'start' && await vis(p, '.dk-board') && await count(p, '.dk-hand .dk-hc') === 6 && await count(p, '.dk-deck .dk-trump') === 1 && (await txt(p, '.dk-board .dk-plate b')) === '24', { n: await count(p, '.dk-hand .dk-hc'), tr: await count(p, '.dk-deck .dk-trump'), pl: await txt(p, '.dk-board .dk-plate b') });
    check('start: «Сдаться» in the header', await vis(p, '.dk-give'));
    await clean(p, errs, 'start');
    await ctx.close();
  }
}

if (want.has('rules')) {
  {
    const { ctx, p, errs, log, srv } = await open(PHONE, { game: FIX.lobbyHost });
    await p.locator('.dk-rule[data-k="flip"] .dk-sw').tap();
    await settle(p, 500);
    check('rules: «Переводной» switch sends {rules:{flip:true}} and turns on', acts(log)[0] && acts(log)[0].act === 'rules' && acts(log)[0].rules.flip === true && (await p.locator('.dk-rule[data-k="flip"] .dk-sw').getAttribute('aria-checked')) === 'true' && srv.game.rules.flip === true);
    await p.locator('.dk-rule[data-k="deck"] .dk-seg-o[data-v="52"]').tap();
    await settle(p, 500);
    check('rules: deck 52 → seats «из 8», 8 chairs', srv.game.rules.deck === 52 && (await txt(p, '.dk-lounge-plate')) === 'За столом 2 из 8' && await count(p, '.dk-chair') === 8);
    await p.locator('.dk-rule[data-k="throw"] .dk-seg-o[data-v="near"]').tap();
    await settle(p, 500);
    await p.locator('.dk-rule[data-k="cheat"] .dk-sw').tap();
    await settle(p, 500);
    check('rules: «Соседи» and «Шулерство» stored', srv.game.rules.throw === 'near' && srv.game.rules.cheat === true && (await txt(p, '.dk-rule[data-k="throw"] .dk-rule-d')) === 'Атакующий и сосед отбивающегося');
    await shot(p, 'durak-rules-host-390-dark', true);
    await clean(p, errs, 'rules');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open(PHONE, { game: FIX.lobbySeven });
    check('rules: 7 at the table → 36 is disabled with the reason', await p.locator('.dk-rule[data-k="deck"] .dk-seg-o[data-v="36"]').isDisabled() && (await txt(p, '.dk-rule[data-k="deck"] .dk-rule-d')) === 'За столом больше шести — только 52 карты');
    await clean(p, errs, 'rules seven');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open(PHONE, { game: () => { const g = FIX.lobbyHost(); g.rules = { deck: 52, flip: true, throw: 'near', cheat: true }; return g; }, uid: 20, scheme: 'light' });
    check('rules guest light: values «52 карты», «Да», «Соседи», «Да»', (await p.locator('.dk-rule-v').allTextContents()).join('|') === '52 карты|Да|Соседи|Да');
    await shot(p, 'durak-rules-guest-390-light', true);
    await clean(p, errs, 'rules guest');
    await ctx.close();
  }
}

if (want.has('two')) {
  for (const scheme of ['dark', 'light']) {
    const { ctx, p, errs } = await open(PHONE, { game: FIX.lead2, scheme });
    const h = await hand(p);
    check(`two ${scheme}: my 6 cards sorted, trumps last`, h.map(x => x.c).join(',') === '6s,Jd,9c,Ac,10h,Qh', h.map(x => x.c));
    check(`two ${scheme}: status «Ваш ход», ring, one opponent seat with 6 backs`, (await txt(p, '.dk-st-t')) === 'Ваш ход' && await vis(p, '.dk-ring-me') && await count(p, '.dk-seat') === 1 && await count(p, '.dk-seat .dk-mb') === 6 && (await txt(p, '.dk-seat-c')) === '6');
    check(`two ${scheme}: deck plate 22, trump scrap ♥, opponent «отбивается»`, (await txt(p, '.dk-plate b')) === '22' && await has(p, '.dk-scrap', 'is-r') && (await txt(p, '.dk-seat-k')) === 'отбивается');
    check(`two ${scheme}: index letters В/Т on a jack and an ace`, (await p.locator('.dk-hand .dk-hc[data-c="Jd"] .dk-ix b').first().textContent()) === 'В' && (await p.locator('.dk-hand .dk-hc[data-c="Ac"] .dk-ix b').first().textContent()) === 'Т');
    const g = await geometry(p);
    check(`two ${scheme}: nothing overlaps, hand ≥ 60 px wide`, g.issues.length === 0 && g.hw >= 60, g);
    await shot(p, `durak-two-lead-390-${scheme}`);
    await clean(p, errs, 'two ' + scheme);
    await ctx.close();
  }
}

if (want.has('eight')) {
  for (const w of [360, 390]) {
    const { ctx, p, errs } = await open({ viewport: { width: w, height: w === 360 ? 640 : 780 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }, { game: FIX.big8 });
    const g = await geometry(p);
    check(`eight ${w}: 7 opponents, 6 pairs, 13 cards in hand`, await count(p, '.dk-seat') === 7 && await count(p, '.dk-pair') === 6 && await count(p, '.dk-hand .dk-hc') === 13);
    check(`eight ${w}: no overlaps, table cards ≥ 40 px, indices ≥ 9 px`, g.issues.length === 0 && g.tw >= 40 && g.ixPx >= 9, g);
    const ov = await noOverflow(p);
    check(`eight ${w}: no horizontal overflow`, ov.sw <= ov.iw && ov.bad.length === 0, ov);
    check(`eight ${w}: late mark «!2» on Дима, out pile «отбой 18»`, (await txt(p, '.dk-seat[data-id="63"] .dk-seat-late')) === '!2' && (await txt(p, '.dk-out-t')) === 'отбой 18');
    await shot(p, `durak-eight-${w}-dark`);
    await clean(p, errs, 'eight ' + w);
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open(PHONE, { game: FIX.play6 });
    check('six: a player who is out shows the place', (await txt(p, '.dk-seat[data-id="63"] .dk-seat-k')) === 'вышел 1-м' && (await p.locator('.dk-seat[data-id="63"]').getAttribute('data-st')) === 'out');
    await shot(p, 'durak-six-390-dark');
    await clean(p, errs, 'six');
    await ctx.close();
  }
}

if (want.has('attack')) {
  const { ctx, p, errs, log, srv } = await open(PHONE, { game: FIX.lead2 });
  await tapCard(p, H('9c'));
  await settle(p);
  check('attack: tap sends {act:"play", card:"9c"}', acts(log)[0] && acts(log)[0].act === 'play' && acts(log)[0].card === '9c', acts(log));
  check('attack: card on the table, 5 left, status «Отбивается Аня»', JSON.stringify(await tableCards(p)) === '[["9c"]]' && await count(p, '.dk-hand .dk-hc') === 5 && (await txt(p, '.dk-st-t')) === 'Отбивается Аня', { t: await tableCards(p), n: await count(p, '.dk-hand .dk-hc'), s: await txt(p, '.dk-st-t') });
  srv.game.act(20, { act: 'beat', card: 'Kd', on: 0 });
  await settle(p, 2600);
  check('attack: opponent beat it with a trump?? no — Kd is not a trump: state unchanged', JSON.stringify(await tableCards(p)) === '[["9c"]]');
  srv.game.act(20, { act: 'beat', card: '9h', on: 0 });
  await settle(p, 2600);
  check('attack: opponent beat it with 9h (trump) — in honest mode with nothing to throw the round ends by itself', JSON.stringify(await tableCards(p)) === '[]' && (await txt(p, '.dk-out-t')) === 'отбой 2' && (await txt(p, '.dk-st-t')) === 'Ходит Аня');
  await clean(p, errs, 'attack');
  await ctx.close();
}

if (want.has('defend')) {
  {
    const { ctx, p, errs, log } = await open(PHONE, { game: FIX.def2 });
    const h0 = await hand(p);
    check('defend: status «Отбивайтесь», «Беру» shown', (await txt(p, '.dk-st-t')) === 'Отбивайтесь' && await vis(p, '.dk-act-take'));
    check('defend: honest hints — 10s, Jd, 7h, Qh ok; 6c, Kc greyed', h0.filter(x => x.ok).map(x => x.c).sort().join() === ['10s', 'Jd', '7h', 'Qh'].sort().join() && h0.filter(x => x.no).map(x => x.c).sort().join() === ['6c', 'Kc'].sort().join(), h0);
    await tapCard(p, H('Kc'));
    await p.waitForTimeout(300);
    check('defend: illegal card shakes, nothing sent, warning haptic', acts(log).length === 0 && (await tgCalls(p)).includes('haptic.notify:warning'));
    await tapCard(p, H('7h'));
    await p.waitForTimeout(300);
    check('defend: tap selects (lifted) and both pairs glow as targets', (await hand(p)).find(x => x.c === '7h').sel && await count(p, '.dk-pair.is-target') === 2);
    await shot(p, 'durak-defend-select-390-dark');
    await p.locator('.dk-pair[data-i="1"] .dk-card').first().click({ position: { x: 10, y: 10 } });
    await settle(p);
    check('defend: tap on a pair sends {act:"beat", card:"7h", on:1}', acts(log)[0] && acts(log)[0].act === 'beat' && acts(log)[0].card === '7h' && acts(log)[0].on === 1, acts(log));
    check('defend: the trump lies on 9d', JSON.stringify(await tableCards(p)) === '[["9s"],["9d","7h"]]');
    await tapCard(p, H('10s'));
    await settle(p);
    check('defend: last open pair + one honest target → one tap beats', acts(log)[1] && acts(log)[1].act === 'beat' && acts(log)[1].card === '10s' && acts(log)[1].on === 0, acts(log));
    await shot(p, 'durak-defend-done-390-dark');
    await clean(p, errs, 'defend');
    await ctx.close();
  }
}

if (want.has('drag')) {
  {
    const { ctx, p, errs, log } = await open(DESK, { game: FIX.def2 });
    const ta = await p.locator(H('Jd')).evaluate(n => getComputedStyle(n).touchAction);
    check('drag: hand cards have touch-action none', ta === 'none', ta);
    await dragTo(p, H('Jd'), '.dk-pair[data-i="1"] .dk-card');
    await settle(p);
    check('drag: Jd dropped on 9d sends beat on 1', acts(log)[0] && acts(log)[0].act === 'beat' && acts(log)[0].card === 'Jd' && acts(log)[0].on === 1, acts(log));
    await dragTo(p, H('Kc'), '.dk-pair[data-i="0"] .dk-card');
    check('drag: an illegal card does not lift, nothing sent', acts(log).length === 1);
    await dragTo(p, H('Qh'), '.dk-st-t');
    check('drag: dropping outside a pair returns the card, nothing sent', acts(log).length === 1 && await count(p, '.dk-fx .dk-drag') === 0);
    await clean(p, errs, 'drag defend');
    await ctx.close();
  }
  {
    const { ctx, p, errs, log } = await open(DESK, { game: FIX.lead2 });
    await dragTo(p, H('Jd'), '.dk-pairs');
    await settle(p);
    check('drag: attacker drops Jd on the table → play', acts(log)[0] && acts(log)[0].act === 'play' && acts(log)[0].card === 'Jd' && JSON.stringify(await tableCards(p)) === '[["Jd"]]', acts(log));
    await clean(p, errs, 'drag attack');
    await ctx.close();
  }
}

if (want.has('throw')) {
  const { ctx, p, errs, log } = await open(PHONE, { game: FIX.throw2 });
  const h = await hand(p);
  check('throw: «Всё побито», «Бито» button', (await txt(p, '.dk-st-t')) === 'Всё побито' && (await txt(p, '.dk-act-pass')) === 'Бито');
  check('throw: 8d and Jh ok, others greyed', h.filter(x => x.ok).map(x => x.c).sort().join() === '8d,Jh' && h.filter(x => x.no).length === 3, h);
  await shot(p, 'durak-throw-390-dark');
  await tapCard(p, H('Jh'));
  await settle(p);
  check('throw: tap sends play Jh; Аня has to beat it', acts(log)[0].act === 'play' && acts(log)[0].card === 'Jh' && (await txt(p, '.dk-st-t')) === 'Отбивается Аня' && !(await vis(p, '.dk-act-pass')), { a: acts(log), s: await txt(p, '.dk-st-t') });
  await clean(p, errs, 'throw');
  await ctx.close();
}

if (want.has('flip')) {
  const { ctx, p, errs, log } = await open(PHONE, { game: FIX.flip3 });
  check('flip: «Или переведите…», slot hint on the table', (await txt(p, '.dk-st-s')) === 'Или переведите картой того же номинала' && await vis(p, '.dk-slot'));
  await tapCard(p, H('7s'));
  await p.waitForTimeout(300);
  check('flip: 7s selected → «Перевести» button and a glowing slot', await vis(p, '.dk-act-flip') && await has(p, '.dk-slot', 'is-target'));
  await shot(p, 'durak-flip-390-dark');
  await p.locator('.dk-slot').tap();
  await settle(p);
  check('flip: slot tap sends {act:"flip", card:"7s"}; the next seat (Аня) defends now', acts(log)[0] && acts(log)[0].act === 'flip' && acts(log)[0].card === '7s' && (await txt(p, '.dk-st-t')) === 'Отбивается Аня', { a: acts(log), s: await txt(p, '.dk-st-t') });
  await clean(p, errs, 'flip');
  await ctx.close();
}

if (want.has('take')) {
  const { ctx, p, errs, log, srv } = await open(PHONE, { game: FIX.def2 });
  await p.locator('.dk-act-take').tap();
  await settle(p);
  check('take: «Беру» sends {act:"take"}, status «Вы берёте»', acts(log)[0].act === 'take' && (await txt(p, '.dk-st-t')) === 'Вы берёте' && (await txt(p, '.dk-seat[data-id="20"] .dk-seat-k')) === 'атакует');
  await shot(p, 'durak-take-390-dark');
  srv.game.act(20, { act: 'pass' });
  await settle(p, 2600);
  check('take: when Аня passes the table goes to my hand (8 cards), she attacks again', await count(p, '.dk-hand .dk-hc') === 8 && JSON.stringify(await tableCards(p)) === '[]' && (await txt(p, '.dk-st-t')) === 'Ходит Аня');
  await clean(p, errs, 'take');
  await ctx.close();
}

if (want.has('bito')) {
  const { ctx, p, errs, log } = await open(PHONE, { game: FIX.throw2 });
  await p.evaluate(() => { window.__fx = []; });
  await p.locator('.dk-act-pass').tap();
  await settle(p, 300);
  const f = await fxLog(p);
  await settle(p, 900);
  check('bito: «Бито» sends {act:"pass"}, the table goes to the discard pile', acts(log)[0].act === 'pass' && JSON.stringify(await tableCards(p)) === '[]' && (await txt(p, '.dk-out-t')) === 'отбой 2');
  check('bito: cards fly as ghosts (2 table cards + a draw)', f.filter(x => /dk-ghost/.test(x.cls)).length >= 3, f);
  check('bito: I drew back to 6, Аня leads now', await count(p, '.dk-hand .dk-hc') === 6 && (await txt(p, '.dk-st-t')) === 'Ходит Аня');
  await shot(p, 'durak-bito-390-dark');
  await clean(p, errs, 'bito');
  await ctx.close();
}

if (want.has('cheat')) {
  {
    const { ctx, p, errs, log } = await open(PHONE, { game: FIX.cheat2 });
    const h = await hand(p);
    check('cheat: honest hint only on 9h, nothing greyed', h.filter(x => x.ok).map(x => x.c).join() === '9h' && h.filter(x => x.no).length === 0, h);
    await tapCard(p, H('Qs'));
    await settle(p);
    check('cheat: an illegal Qs goes to the table without a warning', acts(log)[0].act === 'play' && acts(log)[0].card === 'Qs' && JSON.stringify(await tableCards(p)) === '[["9c","Kc"],["Qs"]]' && !(await has(p, '.dk-toast', 'is-on')));
    await shot(p, 'durak-cheat-play-390-dark');
    await clean(p, errs, 'cheat');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open(PHONE, { game: FIX.catchBad, uid: 20 });
    const same = await p.evaluate(() => { const strip = n => n.className.replace(/\bdk-[ad]\b|\bis-[rk]\b|\bis-court\b|\bis-ace\b|\bis-ten\b/g, '').replace(/\s+/g, ' ').trim(); return strip(document.querySelector('.dk-pairs .dk-card[data-c="6h"]')) === strip(document.querySelector('.dk-pairs .dk-card[data-c="9c"]')); });
    check('cheat: the other player sees no mark on the illegal card', same);
    await clean(p, errs, 'cheat other');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open(PHONE, { game: FIX.caught2 });
    const h = await hand(p);
    check('cheat: a caught player is honest again — only 9h playable', h.filter(x => x.no).length === 4 && h.find(x => x.c === '9h').ok, h);
    await clean(p, errs, 'caught honest');
    await ctx.close();
  }
}

if (want.has('catch')) {
  {
    const { ctx, p, errs, log } = await open(PHONE, { game: FIX.catchBad, uid: 20 });
    await p.locator(T('6h')).click();
    await p.waitForTimeout(300);
    check('catch: tap on a table card opens «Поймать шулера»', await vis(p, '.dk-pop-b') && (await txt(p, '.dk-pop-b')) === 'Поймать шулера' && await has(p, T('6h'), 'is-eyed'));
    await shot(p, 'durak-catch-pop-390-dark');
    await p.locator('.dk-pop-b').click();
    await settle(p, 500);
    check('catch: sends {act:"catch", card:"6h"}; overlay «Шулер пойман!» with names', acts(log)[0].act === 'catch' && acts(log)[0].card === '6h' && await vis(p, '.dk-caught') && (await txt(p, '.dk-caught-t')) === 'Шулер пойман!' && (await p.locator('.dk-caught-l dd').allTextContents()).join('|') === 'Петя|Вы');
    await shot(p, 'durak-caught-390-dark');
    await p.waitForTimeout(2800);
    check('catch: overlay closes by itself, card left the table, Петя marked caught', !(await vis(p, '.dk-caught')) && JSON.stringify(await tableCards(p)) === '[["9c","Kc"]]' && await has(p, '.dk-seat[data-id="7"]', 'is-caught'));
    await clean(p, errs, 'catch');
    await ctx.close();
  }
  {
    const { ctx, p, errs, log } = await open(PHONE, { game: FIX.catchBad, uid: 20 });
    await p.locator(T('9c')).click({ position: { x: 6, y: 6 } });
    await p.waitForTimeout(250);
    await p.locator('.dk-pop-b').click();
    await settle(p, 500);
    check('catch honest: toast «Карта честная», card stays', acts(log)[0].card === '9c' && (await txt(p, '.dk-toast')) === 'Карта честная' && await has(p, '.dk-toast', 'is-on') && JSON.stringify(await tableCards(p)) === '[["9c","Kc"],["6h"]]');
    await clean(p, errs, 'catch honest');
    await ctx.close();
  }
  {
    const { ctx, p, errs, srv } = await open(PHONE, { game: FIX.catchBad });
    await p.locator(T('6h')).click();
    await p.waitForTimeout(250);
    check('catch: my own card opens nothing', !(await vis(p, '.dk-pop')));
    srv.game.act(20, { act: 'catch', card: '6h' });
    await p.waitForSelector('.dk-caught', { timeout: 4000 }).catch(() => null);
    check('caught (cheater view): overlay names me, the card is back in my hand', await vis(p, '.dk-caught') && (await p.locator('.dk-caught-l dd').first().textContent()) === 'Вы' && await count(p, H('6h')) === 1);
    await shot(p, 'durak-caught-me-390-dark');
    await clean(p, errs, 'caught me');
    await ctx.close();
  }
}

if (want.has('grace')) {
  const { ctx, p, errs } = await open(PHONE, { game: FIX.grace2, uid: 20 });
  check('grace: «Стол уходит в отбой», catch hint, board frozen', (await txt(p, '.dk-st-t')) === 'Стол уходит в отбой' && (await txt(p, '.dk-st-s')) === 'Заметили шулера — жмите на карту' && await has(p, '.dk-board', 'is-grace'));
  await p.locator(T('9s')).click({ position: { x: 6, y: 6 } });
  await p.waitForTimeout(250);
  check('grace: catching still works', await vis(p, '.dk-pop-b'));
  await shot(p, 'durak-grace-390-dark');
  await clean(p, errs, 'grace');
  await ctx.close();
}

if (want.has('end')) {
  for (const [name, game, uid, title, why] of [
    ['fool', FIX.endFool, 7, 'Дурак — Аня', 'Последний, у кого остались карты'],
    ['fool-me', FIX.endFoolMe, 7, 'Дурак — вы', 'Последний, у кого остались карты'],
    ['draw', FIX.endDraw, 7, 'Ничья', 'Последние карты ушли одновременно — дурака нет'],
    ['gave', FIX.endGave, 7, 'Дурак — Коля', 'Игрок сдался']
  ]) {
    const { ctx, p, errs } = await open(PHONE, { game, uid });
    check(`end ${name}: «${title}», reason`, (await txt(p, '.dk-res-t')) === title && (await txt(p, '.dk-res-s')) === why);
    if (name === 'fool') {
      check('end fool: places 1, 2 then the fool with «дурак» and 5 revealed cards', (await p.locator('.dk-place .dk-place-n').allTextContents()).join(',') === '1,2,' && (await txt(p, '.dk-place.is-fool .dk-place-k')) === 'дурак' && await count(p, '.dk-place.is-fool .dk-mini .dk-face') === 5);
      check('end fool: «Ещё раз» for the creator, rules and chairs under the result', (await txt(p, '.dk-bar [data-act="start"]')) === 'Ещё раз' && await vis(p, '.dk-rules') && await vis(p, '.dk-lounge') && /до закрытия/.test(await txt(p, '.dk-result .dk-timer')));
    }
    await shot(p, `durak-end-${name}-390-dark`);
    if (name === 'fool') { await shot(p, 'durak-end-fool-390-dark-full', true); }
    await clean(p, errs, 'end ' + name);
    await ctx.close();
  }
  {
    const { ctx, p, errs, log } = await open(PHONE, { game: FIX.doneFool, quietNet: true });
    check('done: view only — «Комната закрыта» above the result, «Закрыть», no rules', (await txt(p, '.dk-res-k')) === 'Комната закрыта' && (await txt(p, '.dk-res-t')) === 'Дурак — Аня' && !(await vis(p, '.dk-rules')) && (await txt(p, '.dk-bar [data-act="close"]')) === 'Закрыть');
    const n0 = log.length;
    await p.waitForTimeout(2500);
    check('done: polling stops', log.length === n0);
    await shot(p, 'durak-done-390-dark');
    await clean(p, errs, 'done');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open(PHONE, { game: FIX.doneLobby, uid: 20 });
    check('done lobby: «Комната закрыта», «Никто не начал партию за 15 минут»', (await txt(p, '.dk-res-t')) === 'Комната закрыта' && (await txt(p, '.dk-res-s')) === 'Никто не начал партию за 15 минут');
    await clean(p, errs, 'done lobby');
    await ctx.close();
  }
  {
    const { ctx, p, errs, log } = await open(PHONE, { game: FIX.lead2 });
    await p.locator('.dk-give').tap();
    await p.waitForTimeout(300);
    check('give up: in-app dialog «Сдаться?»', (await txt(p, '.dk-dlg-t')) === 'Сдаться?');
    await shot(p, 'durak-dialog-give-390-dark');
    await p.locator('.dk-dlg [data-act="yes"]').tap();
    await settle(p);
    check('give up: sends {act:"leave"}, «Дурак — вы», «Игрок сдался»', acts(log)[0].act === 'leave' && (await txt(p, '.dk-res-t')) === 'Дурак — вы' && (await txt(p, '.dk-res-s')) === 'Игрок сдался');
    await clean(p, errs, 'give up');
    await ctx.close();
  }
}

if (want.has('rematch')) {
  const { ctx, p, errs, log } = await open(PHONE, { game: FIX.endFool });
  await p.locator('.dk-bar [data-act="start"]').tap();
  await settle(p, 1400);
  check('rematch: «Ещё раз» sends start, new deal, «Партия 1»', acts(log)[0].act === 'start' && await count(p, '.dk-hand .dk-hc') === 6 && (await txt(p, '.dk-sub')) === 'Партия 1');
  await clean(p, errs, 'rematch');
  await ctx.close();
}

if (want.has('watch')) {
  const { ctx, p, errs } = await open(PHONE, { game: FIX.def2, uid: 99, viewer: null });
  check('watch: no hand, «Вы смотрите партию…», both players in the seats', await count(p, '.dk-hand .dk-hc') === 0 && await vis(p, '.dk-watch') && await count(p, '.dk-seat') === 2 && !(await vis(p, '.dk-give')));
  check('watch: status «Отбивается Петя», sub «Вы смотрите партию»', (await txt(p, '.dk-st-t')) === 'Отбивается Петя' && (await txt(p, '.dk-st-s')) === 'Вы смотрите партию');
  await p.locator(T('9s')).click();
  await p.waitForTimeout(200);
  check('watch: spectators cannot catch', !(await vis(p, '.dk-pop')));
  await shot(p, 'durak-watch-390-dark');
  await clean(p, errs, 'watch');
  await ctx.close();
}

if (want.has('chat')) {
  const KEY = 'dk-chat-' + GAME;
  const chatOpen = p => p.evaluate(() => { const c = document.querySelector('.dk-chat'); return !!c && !c.hidden && getComputedStyle(c).display !== 'none'; });
  const says = log => log.filter(x => typeof x.say === 'string');
  {
    const seed = () => [msg(20, 'Ну, кто дурак?', 120000), msg(99, '<b>жирный</b><img src=x>', 90000), msg(7, 'Посмотрим', 60000), msg(20, 'Козыри в рукаве', 30000)];
    const { ctx, p, errs, log, srv } = await open(PHONE, { game: FIX.def2, chat: seed, quietNet: true, local: { [KEY]: String(MID + 1) } });
    check('chat: badge counts 2 unread', (await txt(p, '.dk-chat-btn .dk-badge')) === '2');
    await p.locator('.dk-chat-btn').tap();
    await p.waitForTimeout(400);
    check('chat: sheet opens with title and the move clock', await chatOpen(p) && (await txt(p, '.dk-chat-t')) === 'Чат комнаты' && (await txt(p, '.dk-chat-clock-t')) === 'Отбивайтесь');
    check('chat: plain text only', await count(p, '.dk-chat-list b') === 0 && await count(p, '.dk-chat-list img[src="x"]') === 0 && await count(p, '.dk-msg') === 4);
    await shot(p, 'durak-chat-390-dark');
    await p.locator('.dk-chat-in').fill('  Беру,   беру  ');
    await p.locator('.dk-chat-in').press('Enter');
    await p.waitForTimeout(500);
    check('chat: Enter sends {say}', says(log)[0] && says(log)[0].say === 'Беру, беру' && await count(p, '.dk-msg.is-mine') === 2);
    srv.say = () => ({ status: 429, body: { ok: false, error: 'rate' } });
    await p.locator('.dk-chat-in').fill('ещё');
    await p.locator('.dk-chat-send').tap();
    await p.waitForTimeout(400);
    check('chat 429: toast, text kept', (await txt(p, '.dk-toast')) === 'Не так быстро — не больше 20 сообщений в минуту' && (await p.locator('.dk-chat-in').inputValue()) === 'ещё');
    srv.say = (body, s) => ({ status: 409, body: { ok: false, error: 'empty', state: view(s, body) } });
    await p.locator('.dk-chat-send').tap();
    await p.waitForTimeout(400);
    check('chat 409 empty: says links are cut', (await txt(p, '.dk-toast')) === 'Пустое сообщение: ссылки чат вырезает');
    srv.say = null;
    await p.evaluate(() => window.__tgBack && window.__tgBack());
    await p.waitForTimeout(200);
    check('chat: Telegram back button closes the sheet', !(await chatOpen(p)));
    srv.game.close('host');
    await p.waitForTimeout(2600);
    check('chat after close: wiped, button gone, note shown', !(await vis(p, '.dk-chat-btn')) && (await txt(p, '.dk-gone')) === 'Переписка стёрта — после закрытия комнаты чат не хранится' && (await p.evaluate(k => localStorage.getItem(k), KEY)) === null);
    await clean(p, errs, 'chat');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open(PHONE, { game: FIX.lobbyHost, scheme: 'light', chat: () => [msg(20, 'Я сажусь', 120000), msg(99, 'Смотрю', 90000), msg(7, 'Начинаем', 60000)] });
    await p.locator('.dk-chat-btn').tap();
    await p.waitForTimeout(400);
    await shot(p, 'durak-chat-390-light');
    await clean(p, errs, 'chat light');
    await ctx.close();
  }
}

if (want.has('errors')) {
  for (const [status, title] of [[403, 'Откройте комнату заново'], [404, 'Комнаты больше нет']]) {
    const { ctx, p, errs, log } = await open(PHONE, { status, quietNet: true });
    check(`${status}: screen «${title}» with «Закрыть»`, (await txt(p, '.dk-screen-t')) === title && await vis(p, '.dk-screen .dk-btn'));
    const n0 = log.length;
    await p.waitForTimeout(2500);
    check(`${status}: no more polling`, log.length === n0, log.length - n0);
    await shot(p, `durak-error-${status}-390-dark`);
    await clean(p, errs, 'error ' + status);
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open(PHONE, { game: FIX.def2, quietNet: true, act: (body, s) => { const g = s.game; g.table[0].d = '10s'; g.table[0].db = 7; g.table[1].d = 'Jd'; g.table[1].db = 7; g.hands[7] = g.hands[7].filter(c => c !== '10s' && c !== 'Jd'); g.wait = 'throw'; g.sync(); g.bump(); return errBody(s, 'turn', body); } });
    await tapCard(p, H('7h'));
    await p.waitForTimeout(250);
    await p.locator('.dk-pair[data-i="0"] .dk-card').first().click({ position: { x: 8, y: 8 } });
    await p.waitForTimeout(500);
    check('409 turn: toast «Сейчас не ваш ход», state from the answer applied', (await txt(p, '.dk-toast')) === 'Сейчас не ваш ход' && (await tgCalls(p)).includes('haptic.notify:error') && JSON.stringify(await tableCards(p)) === '[["9s","10s"],["9d","Jd"]]');
    await shot(p, 'durak-error-409-390-dark');
    await clean(p, errs, '409');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open(PHONE, { game: FIX.lobbyHost, uid: 99, viewer: null, act: () => ({ status: 429, body: { ok: false, error: 'rate' } }), quietNet: true });
    await p.locator('.dk-bar [data-act="join"]').tap();
    await p.waitForTimeout(400);
    check('429 on join: toast «Слишком часто…», button usable again', (await txt(p, '.dk-toast')).startsWith('Слишком часто') && await p.locator('.dk-bar [data-act="join"]').isEnabled());
    await clean(p, errs, '429');
    await ctx.close();
  }
  {
    const { ctx, p, errs, srv } = await open(PHONE, { game: FIX.lead2, quietNet: true });
    srv.abort = true;
    await tapCard(p, H('9c'));
    await p.waitForTimeout(500);
    check('network on a move: toast «Не получилось…», card back in hand', (await txt(p, '.dk-toast')).startsWith('Не получилось') && await count(p, '.dk-hand .dk-hc') === 6 && !(await has(p, H('9c'), 'is-going')));
    await p.waitForTimeout(7500);
    check('network: «Нет связи» pill after repeated failures', await has(p, '.dk-net', 'is-on') && await vis(p, '.dk-board'));
    srv.abort = false;
    await p.waitForTimeout(9000);
    check('network: pill hides once the server answers', !(await has(p, '.dk-net', 'is-on')));
    await clean(p, errs, 'network');
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open(PHONE, { abort: true, quietNet: true, noWait: true, settle: 4000 });
    check('network on first load: skeleton + «Нет связи»', await has(p, '#dk', 'is-skel') && await vis(p, '.dk-net'));
    await shot(p, 'durak-loading-offline-390-dark');
    await clean(p, errs, 'network first');
    await ctx.close();
  }
}

if (want.has('notg')) {
  {
    const { ctx, p, errs, log } = await open(PHONE, { noTg: true, noWait: true, settle: 600 });
    check('no Telegram: «Откройте комнату в Telegram», no requests, no close button', (await txt(p, '.dk-screen-t')) === 'Откройте комнату в Telegram' && log.length === 0 && await count(p, '.dk-screen .dk-btn') === 0);
    await shot(p, 'durak-error-outside-390-dark');
    await clean(p, errs, 'no telegram');
    await ctx.close();
  }
  {
    const { ctx, p, errs, log } = await open(PHONE, { init: '', scheme: 'light', noWait: true, settle: 600 });
    check('empty initData: same screen, light kept, no requests', (await txt(p, '.dk-screen-t')) === 'Откройте комнату в Telegram' && log.length === 0 && await p.evaluate(() => document.documentElement.getAttribute('data-scheme')) === 'light');
    await shot(p, 'durak-error-outside-390-light');
    await clean(p, errs, 'no initData');
    await ctx.close();
  }
}

if (want.has('widths')) {
  const states = [['lobby', FIX.lobbyFive], ['two', FIX.lead2], ['defend', FIX.def2], ['eight', FIX.big8], ['end', FIX.endFool]];
  for (const w of [320, 360, 390, 430]) {
    for (const [name, game] of states) {
      const hgt = w <= 360 ? 640 : 800;
      const { ctx, p, errs } = await open({ viewport: { width: w, height: hgt }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }, { game });
      const ov = await noOverflow(p);
      check(`${w}px ${name}: no horizontal overflow`, ov.sw <= ov.iw && ov.bad.length === 0, ov);
      const small = await smallTargets(p);
      check(`${w}px ${name}: touch targets big enough`, small.length === 0, small);
      if (name === 'two' || name === 'defend' || name === 'eight') {
        const g = await geometry(p);
        check(`${w}px ${name}: table fits (no overlaps, cards ≥ 38 px, hand ≥ 50 px)`, g.issues.length === 0 && (name === 'two' || g.tw >= 38) && g.hw >= 50, g);
      }
      if (w === 320 || (w === 430 && name !== 'lobby')) { await shot(p, `durak-${name}-${w}-dark`); }
      await clean(p, errs, `${w}px ${name}`);
      await ctx.close();
    }
  }
}

if (want.has('light')) {
  for (const [name, game, uid] of [['lobby-host', FIX.lobbyHost, 7], ['defend', FIX.def2, 7], ['eight', FIX.big8, 7], ['end-fool', FIX.endFool, 7], ['caught', FIX.catchBad, 20]]) {
    const { ctx, p, errs } = await open(PHONE, { game, uid, scheme: 'light' });
    const calls = await tgCalls(p);
    const bg = await p.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
    check(`light ${name}: data-scheme light, page and Telegram bars #e3e8ed`, (await p.evaluate(() => document.documentElement.getAttribute('data-scheme'))) === 'light' && bg === 'rgb(227, 232, 237)' && calls.includes('setHeaderColor:#e3e8ed') && calls.includes('setBackgroundColor:#e3e8ed'), { bg });
    if (name === 'caught') {
      await p.locator(T('6h')).click();
      await p.waitForTimeout(250);
      await p.locator('.dk-pop-b').click();
      await settle(p, 500);
    }
    await shot(p, `durak-${name}-390-light`);
    await clean(p, errs, 'light ' + name);
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await open(PHONE, { game: FIX.def2 });
    await p.evaluate(() => { window.Telegram.WebApp.colorScheme = 'light'; window.__tgEv.themeChanged(); });
    await p.waitForTimeout(300);
    check('theme change: follows Telegram to light', (await p.evaluate(() => document.documentElement.getAttribute('data-scheme'))) === 'light' && (await tgCalls(p)).includes('setHeaderColor:#e3e8ed'));
    await clean(p, errs, 'theme change');
    await ctx.close();
  }
}

if (want.has('motion')) {
  const { ctx, p, errs } = await open({ ...PHONE, reducedMotion: 'reduce' }, { game: FIX.throw2 });
  await p.evaluate(() => { window.__fx = []; });
  await p.locator('.dk-act-pass').tap();
  await settle(p, 800);
  const running = await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && a.effect && a.effect.getComputedTiming().duration > 50).length);
  check('reduced motion: no flying ghosts, no long animations, the result shows at once', (await fxLog(p)).length === 0 && running === 0 && JSON.stringify(await tableCards(p)) === '[]' && (await txt(p, '.dk-out-t')) === 'отбой 2', { fx: await fxLog(p), running });
  await clean(p, errs, 'motion');
  await ctx.close();
}

if (want.has('menu')) {
  for (const [w, scheme] of [[360, 'dark'], [390, 'dark'], [390, 'light']]) {
    const ctx = await b.newContext({ ...PHONE, viewport: { width: w, height: 780 } });
    const p = await ctx.newPage();
    p.setDefaultNavigationTimeout(45000);
    const errs = [];
    p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') { errs.push(m.text()); } });
    p.on('pageerror', e => errs.push('pageerror: ' + e.message));
    await p.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI)); });
    await p.route('https://telegram.org/**', r => r.fulfill({ body: tgStub(INIT, scheme, 7, 'games'), contentType: 'text/javascript' }));
    await p.route(u => u.pathname === '/tg-app.php', async r => { const res = await r.fetch(); await r.fulfill({ response: res, headers: { ...res.headers(), 'content-security-policy': CSP } }); });
    await p.route(u => u.pathname === '/api/tg_game.php', r => r.fulfill({ json: { ok: true, games: {} } }));
    await p.goto(`${ORIGIN}/tg-app.php?tgWebAppStartParam=games`, { waitUntil: 'load' });
    await p.waitForTimeout(800);
    if (w === 390 && scheme === 'dark') {
      check('menu: durak card right after the sea card', await p.evaluate(() => { const m = document.querySelector('.tgm-sea'); return !!m && m.nextElementSibling === document.querySelector('.tgm-durak'); }));
      check('menu: title, lead and label', (await txt(p, '.tgm-durak .tgm-name')) === 'Дурак' && (await txt(p, '.tgm-durak .tgm-desc')) === 'до 8 игроков, колода 36 или 52, 30 секунд на ход' && (await p.locator('.tgm-durak').getAttribute('aria-labelledby')) === 'tgm-t-durak');
      check('menu: hint with the word «дурак»', (await txt(p, '.tgm-durak .tgm-mafia-how')) === 'Открой комнату в чате группы словом «дурак»' && (await txt(p, '.tgm-durak .tgm-word')) === '«дурак»');
      check('menu: own art (a fan of cards on wood), no buttons', await count(p, '.tgm-durak svg.tgm-dk-sv') === 1 && await count(p, '.tgm-durak .tgm-dk-card') >= 3 && await count(p, '.tgm-durak button') === 0);
    }
    const ov = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    check(`menu ${w} ${scheme}: no horizontal overflow`, ov.sw <= ov.iw, ov);
    await p.locator('.tgm-durak').scrollIntoViewIfNeeded();
    await p.waitForTimeout(300);
    await p.locator('.tgm-durak').screenshot({ path: path.join(OUT, `durak-menu-card-${w}-${scheme}.png`) });
    check(`menu ${w} ${scheme}: no console errors`, errs.length === 0, errs);
    check(`menu ${w} ${scheme}: no CSP violations`, (await csp(p)).length === 0, await csp(p));
    await ctx.close();
  }
}

if (want.has('raster')) {
  for (const [name, fix] of [['def2', FIX.def2], ['big8', FIX.big8]]) {
    const { ctx, p, errs } = await open({ viewport: { width: 360, height: 700 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }, { game: fix });
    await p.waitForTimeout(1200);
    const cdp = await ctx.newCDPSession(p);
    let tree = [];
    cdp.on('LayerTree.layerTreeDidChange', e => { if (e.layers) { tree = e.layers; } });
    await cdp.send('LayerTree.enable');
    const ev = [];
    cdp.on('Tracing.dataCollected', e => { for (const x of e.value) { ev.push(x); } });
    const done = new Promise(res => cdp.once('Tracing.tracingComplete', res));
    await cdp.send('Tracing.start', { traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline'] }, transferMode: 'ReportEvents' });
    await p.waitForTimeout(3000);
    await cdp.send('Tracing.end');
    await done;
    const big = tree.filter(l => l.drawsContent && l.width * l.height >= 360 * 700 / 2).map(l => String(l.layerId));
    const tiles = {};
    for (const x of ev) {
      if (x.name !== 'RasterTask') { continue; }
      const id = String(((x.args || {}).tileData || {}).layerId);
      tiles[id] = (tiles[id] || 0) + 1;
    }
    const rootTiles = big.reduce((t, id) => t + (tiles[id] || 0), 0);
    const paints = ev.filter(x => x.name === 'Paint').length;
    const mb = tree.filter(l => l.drawsContent).reduce((t, l) => t + l.width * l.height * 9 * 4, 0) / 1048576;
    check(`raster ${name}: the timer ring does not re-raster the page (page tiles in 3 s ≤ 12, paints ≤ 60)`, big.length > 0 && rootTiles <= 12 && paints <= 60, { rootTiles, paints, tiles, big });
    check(`raster ${name}: composited layers stay small (≤ 16 MB at 3x)`, mb <= 16, { mb: Math.round(mb * 10) / 10, layers: tree.filter(l => l.drawsContent).map(l => Math.round(l.width) + 'x' + Math.round(l.height)) });
    await clean(p, errs, 'raster ' + name);
    await ctx.close();
  }
}

await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
process.exit(fails ? 1 : 0);
