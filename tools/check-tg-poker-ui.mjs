// Browser check for the «Покер» table of the Mini App (/tg-app?tgWebAppStartParam=pk12):
// lobby (host / guest / poor / closing), a whole session played with taps (buy-in, blinds,
// chips on the table, check / call / raise / all-in, the staged run-out, showdown, buying in
// again, standing up, the final result), a spectator, the rules sheet, errors (no Telegram,
// 403, 404, 409, network), 320-1024 px with six players, short screens, reduced motion and
// that a quiet table repaints nothing between seconds. Screenshots go to tools/out/poker-shots.
// telegram-web-app.js is a stub, the page gets the site's Telegram CSP from
// public_html/.htaccess, /api/cm_poker.php is the real engine on a scratch SQLite file
// (tools/poker-ui-server.php), so no real table or coins are touched.
//
//   php -d extension=gd -S 127.0.0.1:9617 -t public_html tools/poker-ui-server.php
//   node tools/check-tg-poker-ui.mjs [static,lobby,play,runout,watch,rules,errors,widths,motion,menu] [http://127.0.0.1:9617] [out-dir]
//
// Needs config.php in the root (dsn sqlite::memory:) and Playwright next to this script
// (tools/node_modules, Chrome through channel: 'chrome').
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const PUB = path.join(HERE, '..', 'public_html');
const ALL = 'static,lobby,play,runout,watch,rules,errors,widths,motion,menu';
const want = new Set((process.argv[2] || ALL).split(','));
const ORIGIN = process.argv[3] || 'http://127.0.0.1:9617';
const OUT = path.resolve(process.argv[4] || path.join(HERE, 'out', 'poker-shots'));
fs.mkdirSync(OUT, { recursive: true });
const CSP = fs.readFileSync(path.join(PUB, '.htaccess'), 'utf8').split('\n')
  .filter(l => l.includes('Header always set Content-Security-Policy') && l.includes('telegram.org'))[0].match(/"(.+)"/)[1];
const NAMES = { 7: 'Тест', 20: 'Мира', 44: 'Артём', 9: 'Соня', 31: 'Александр Длиннофамильный', 58: 'Дан' };
let fails = 0;
function check(name, ok, info) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (!ok && info !== undefined ? '  ' + JSON.stringify(info) : ''));
  if (!ok) { fails++; }
}
const b = await chromium.launch({ channel: 'chrome' });

const call = async (url, body) => (await fetch(ORIGIN + url, { method: 'POST', body: JSON.stringify(body) })).json();
const kit = db => {
const rig = body => call('/__poker', { ...body, db });
const initOf = id => new URLSearchParams({ uid: String(id), name: NAMES[id], db }).toString();
async function bot(game, id, act, o = {}) {
  const s = await call('/api/cm_poker.php', { init: initOf(id), game });
  return call('/api/cm_poker.php', { init: initOf(id), game, act, at: s.me ? s.me.at : 0, ...o });
}
async function table(ids, buy = 500, coins = {}) {
  const c = {};
  for (const i of ids) { c[i] = 2000; }
  const { id } = await rig({ op: 'new', host: { id: ids[0], name: NAMES[ids[0]] }, buy, coins: { ...c, ...coins } });
  for (const i of ids.slice(1)) { await bot(id, i, 'join'); }
  return id;
}
// Игрок uid ходит следующим: остальные пасуют / уравнивают, пока очередь не дойдёт.
async function until(game, uid, act = 'call') {
  for (let i = 0; i < 12; i++) {
    const s = await rig({ game, op: 'look' });
    if (s.wait !== 'turn' || s.turn === uid) { return s; }
    const r = await bot(game, s.turn, act);
    if (r.ok === false) { await bot(game, s.turn, 'check'); }
  }
  return null;
}
function stub(uid, init, version) {
  return `(function(){window.__tg=[];var log=function(n){return function(a){window.__tg.push(n+(typeof a==='string'?':'+a:''))}};
window.Telegram={WebApp:{version:'${version || '8.0'}',platform:'ios',colorScheme:'light',initData:${JSON.stringify(init)},initDataUnsafe:{user:{id:${uid}}},
isVersionAtLeast:function(v){var a=this.version.split('.'),b=v.split('.');return +a[0]>+b[0]||(+a[0]===+b[0]&&+a[1]>=+b[1])},
ready:log('ready'),expand:log('expand'),close:log('close'),setBackgroundColor:log('bg'),setHeaderColor:log('head'),setBottomBarColor:log('bar'),
disableVerticalSwipes:log('noswipe'),onEvent:function(){},BackButton:{show:log('back.show'),hide:log('back.hide'),onClick:function(f){window.__back=f}},
HapticFeedback:{impactOccurred:log('impact'),notificationOccurred:log('notify'),selectionChanged:log('select')}}};})();`;
}
async function open(game, uid, o = {}) {
  const ctx = await b.newContext({ viewport: { width: o.w || 390, height: o.h || 760 }, deviceScaleFactor: o.dpr || 2, hasTouch: true, reducedMotion: o.calm ? 'reduce' : 'no-preference' });
  const p = await ctx.newPage();
  p.setDefaultTimeout(6000);
  const errs = [];
  p.on('console', m => { if (m.type() === 'error' && !(o.net && m.text().includes('Failed to load resource'))) { errs.push(m.text()); } });
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));
  });
  await p.route('https://telegram.org/**', r => r.fulfill({ body: o.noTg ? '' : stub(uid, o.init === undefined ? initOf(uid) : o.init), contentType: 'text/javascript' }));
  await p.route(u => u.pathname === '/tg-app.php', async r => {
    const res = await r.fetch();
    await r.fulfill({ response: res, headers: { ...res.headers(), 'content-security-policy': CSP } });
  });
  await p.goto(`${ORIGIN}/tg-app.php?tgWebAppStartParam=${o.start || 'pk' + game}${o.q || ''}`, { waitUntil: 'load', timeout: 25000 });
  await p.waitForFunction(() => !document.getElementById('pk') || document.getElementById('pk').getAttribute('aria-busy') === 'false', null, { timeout: 9000 }).catch(() => {});
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(o.settle || 500);
  return { ctx, p, errs };
}
// Главная кнопка: нажать и дождаться, пока ход дойдёт до сервера.
async function tapMain(p, game, uid) {
  await p.locator('.pk-acts .is-main').tap();
  for (let i = 0; i < 40; i++) {
    const s = await rig({ game, op: 'look' });
    if (s.wait !== 'turn' || s.turn !== uid) { return; }
    await p.waitForTimeout(50);
  }
}
return { rig, bot, table, until, open, tapMain };
};
const T = async (p, s) => ((await p.locator(s).first().textContent()) || '').replace(/\u00a0/g, ' ').trim();
const shot = (p, n) => p.screenshot({ path: path.join(OUT, n + '.png') });
async function clean(x, tag) {
  check(`${tag}: no JS errors`, x.errs.length === 0, x.errs);
  const v = await x.p.evaluate(() => window.__csp);
  check(`${tag}: no CSP violations`, v.length === 0, v);
  await x.ctx.close();
}
const main = p => p.locator('.pk-acts .is-main');
const waitText = (p, sel, re) => p.waitForFunction(([s, r]) => {
  const n = document.querySelector(s);
  return n && new RegExp(r).test(n.textContent.replace(/\u00a0/g, ' '));
}, [sel, re], { timeout: 7000 }).then(() => true, () => false);

const jobs = {};

jobs.static = async () => {
  for (const f of ['js/tg-poker.js', 'js/tg-poker-cards.js', 'css/tg-poker.css']) {
    const s = fs.readFileSync(path.join(PUB, f), 'utf8');
    check(`${f}: no comments, blend modes or keyframes`, !/^\s*\/\/|\/\*|mix-blend-mode|background-blend-mode|@keyframes/m.test(s));
  }
  const css = fs.readFileSync(path.join(PUB, 'css/tg-poker.css'), 'utf8');
  const small = [...css.matchAll(/font-size: ([\d.]+)px/g)].map(m => +m[1]).filter(n => n < 13);
  check('css: no text under 13 px', small.length === 0, small);
  for (const m of css.matchAll(/url\("\.\.\/([^"?]+)/g)) { check('css asset exists: ' + m[1], fs.existsSync(path.join(PUB, m[1]))); }
};

jobs.lobby = async ({ rig, bot, table, until, open, tapMain }) => {
  const id = await table([7], 500, { 20: 120, 44: 900 });
  const h = await open(id, 7);
  check('host alone cannot start', await main(h.p).isDisabled());
  const g = await open(id, 44);
  check('guest sees the buy-in', (await T(g.p, '.pk-set')).includes('500 монет'));
  await main(g.p).tap();
  check('guest sits down', await waitText(g.p, '.pk-acts .is-main', 'Ждём создателя'));
  check('host sees two players', await waitText(h.p, '.pk-acts .is-main', 'Начать игру'));
  await shot(h.p, 'lobby-host');
  const poor = await open(id, 20);
  check('poor guest cannot sit', await main(poor.p).isDisabled());
  check('poor guest is told where coins come from', (await T(poor.p, '.pk-hint')).includes('ферма'));
  await h.p.locator('.pk-buys button').first().tap();
  check('buy-in 100: the poor guest may sit', await poor.p.waitForFunction(() => !document.querySelector('.pk-acts .is-main').disabled).then(() => true, () => false));
  await shot(poor.p, 'lobby-guest');
  await h.p.locator('.pk-pic .pk-x').tap();
  await h.p.waitForTimeout(150);
  await shot(h.p, 'lobby-close');
  await h.p.locator('.pk-dlg .is-main').tap();
  check('closed table', await waitText(g.p, 'h1', 'Стол закрыт'));
  await shot(g.p, 'lobby-closed');
  for (const x of [h, g, poor]) { await clean(x, 'lobby'); }
};

jobs.play = async ({ rig, bot, table, until, open, tapMain }) => {
  const id = await table([7, 20, 44]);
  const m = await open(id, 7);
  await main(m.p).tap();
  check('table opens', await waitText(m.p, '.pk-hd-t b', 'Покер') && await m.p.locator('.pk-hc').count() === 2);
  await until(id, 7);
  await rig({ game: id, op: 'rig', holes: { 7: ['Qh', 'Ks'], 20: ['Ah', '3c'], 44: ['8s', '7s'] }, board: ['10s', 'Qc', '4d', '10h', '2c'] });
  check('my turn', await waitText(m.p, '.pk-hd-t span', 'Ваш ход'));
  const first = await T(m.p, '.pk-acts .is-main');
  check('main button: call or check', /^(Уравнять \d+|Чек)$/.test(first), first);
  await m.p.waitForTimeout(500);
  await shot(m.p, 'play-preflop');
  await m.p.locator('.pk-chip').nth(1).tap();
  await m.p.locator('.pk-chip').nth(1).tap();
  await m.p.locator('.pk-chip').nth(1).tap();
  const lab = await T(m.p, '.pk-acts .is-main');
  check('chips build a raise', /^Поднять до 3\d|^Поднять до 4\d/.test(lab), lab);
  check('purse counts the chips down', /У вас \d+ монет/.test(await T(m.p, '.pk-purse')), await T(m.p, '.pk-purse'));
  await m.p.waitForTimeout(450);
  await shot(m.p, 'play-raise');
  await m.p.locator('.pk-rack .pk-x').tap();
  check('chips can be taken back', (await T(m.p, '.pk-acts .is-main')) === first);
  await tapMain(m.p, id, 7);
  await until(id, 7);
  check('flop', await m.p.waitForFunction(() => document.querySelectorAll('.pk-slot.is-card').length === 3).then(() => true, () => false));
  check('my combination', await waitText(m.p, '.pk-combo', '^Пара: дамы$'), await T(m.p, '.pk-combo'));
  await until(id, 7);
  await waitText(m.p, '.pk-hd-t span', 'Ваш ход');
  await m.p.locator('.pk-chip').nth(0).tap();
  check('a bet under the big blind asks for more', /^Нужно ещё 9$/.test(await T(m.p, '.pk-acts .is-main')), await T(m.p, '.pk-acts .is-main'));
  await main(m.p).tap();
  check('one tap completes it', (await T(m.p, '.pk-acts .is-main')) === 'Поставить 10', await T(m.p, '.pk-acts .is-main'));
  await tapMain(m.p, id, 7);
  await until(id, 7);
  check('turn', await m.p.waitForFunction(() => document.querySelectorAll('.pk-slot.is-card').length === 4).then(() => true, () => false));
  check('two pairs', await waitText(m.p, '.pk-combo', '^Две пары: дамы и десятки$'), await T(m.p, '.pk-combo'));
  await m.p.waitForTimeout(400);
  await shot(m.p, 'play-turn');
  await waitText(m.p, '.pk-hd-t span', 'Ваш ход');
  await tapMain(m.p, id, 7);
  await until(id, 7);
  await waitText(m.p, '.pk-hd-t span', 'Ваш ход');
  await tapMain(m.p, id, 7);
  await until(id, -1);
  check('showdown: I win', await waitText(m.p, '.pk-status b', '^Вы забираете \\d+$'), await T(m.p, '.pk-dock'));
  check('showdown: rivals open their cards', await m.p.locator('.pk-seat.is-open').count() === 2);
  await m.p.waitForTimeout(900);
  await shot(m.p, 'play-show');
  await m.p.locator('.pk-me .pk-x').tap();
  await m.p.waitForTimeout(150);
  await shot(m.p, 'play-leave');
  check('leaving tells how many coins return', /вернётся 5\d\d монет/.test(await T(m.p, '.pk-dlg p')), await T(m.p, '.pk-dlg p'));
  await m.p.locator('.pk-dlg .is-main').tap();
  check('after leaving I watch', await waitText(m.p, '.pk-acts .is-main', 'Сесть за стол'));
  await bot(id, 20, 'leave');
  await bot(id, 44, 'leave');
  check('the result', await waitText(m.p, 'h1', 'Игра окончена'));
  check('the result: my win', /Тест\+\d+ монет/.test((await T(m.p, '.pk-nets')).replace(/^Т/, '')), await T(m.p, '.pk-nets'));
  await m.p.waitForTimeout(300);
  await shot(m.p, 'play-result');
  await clean(m, 'play');
};

jobs.runout = async ({ rig, bot, table, until, open, tapMain }) => {
  const id = await table([7, 20], 500, { 7: 1200 });
  await bot(id, 7, 'start');
  await until(id, 7);
  await rig({ game: id, op: 'rig', holes: { 7: ['Ks', 'Kh'], 20: ['As', 'Ah'] }, board: ['2c', '7d', '9s', 'Jh', '3c'] });
  const m = await open(id, 7);
  await m.p.locator('.pk-acts .is-all').tap();
  const lab = await T(m.p, '.pk-acts .is-main');
  check('all-in button', /^Поставить всё: \d+$/.test(lab), lab);
  await main(m.p).tap();
  await waitText(m.p, '.pk-status b', 'Ходит Мира');
  await shot(m.p, 'runout-wait');
  await bot(id, 20, 'call');
  check('run-out starts without the cards', await waitText(m.p, '.pk-status b', 'Ставок больше нет'));
  const seen = [];
  for (let i = 0; i < 60; i++) {
    const n = await m.p.locator('.pk-slot.is-card').count();
    if (seen[seen.length - 1] !== n) { seen.push(n); }
    if (n === 3) { await shot(m.p, 'runout-flop'); }
    if (await m.p.locator('.pk-seat.is-win').count()) { break; }
    await m.p.waitForTimeout(80);
  }
  check('streets open one by one', JSON.stringify(seen) === '[0,3,4,5]', seen);
  check('the winner', await waitText(m.p, '.pk-status b', '^Мира забирает 1 000$'), await T(m.p, '.pk-dock'));
  await m.p.waitForTimeout(500);
  await shot(m.p, 'runout-lost');
  check('offer to buy in again', (await T(m.p, '.pk-acts .is-main')) === 'Купить вход за 500', await T(m.p, '.pk-acts'));
  await main(m.p).tap();
  check('bought in', await waitText(m.p, '.pk-purse', 'У вас 500 монет'), await T(m.p, '.pk-purse'));
  await rig({ game: id, op: 'skip', ms: 15000 });
  check('the next hand', await waitText(m.p, '.pk-hd-t span', '(Ваш ход|Ходит Мира)'), await T(m.p, '.pk-hd-t span'));
  await rig({ game: id, op: 'skip', ms: 400000 });
  check('nobody plays: both stand up, the table closes', await waitText(m.p, 'h1', 'Игра окончена'), await T(m.p, 'body'));
  await clean(m, 'runout');
};

jobs.watch = async ({ rig, bot, table, until, open, tapMain }) => {
  const id = await table([20, 44, 9], 500, { 7: 300, 58: 800 });
  await bot(id, 20, 'start');
  const w = await open(id, 58);
  check('spectator: nobody\'s cards', await w.p.locator('.pk-hc').count() === 0 && await w.p.locator('.pk-seat.is-open').count() === 0);
  check('spectator may sit down', !(await main(w.p).isDisabled()));
  await shot(w.p, 'watch');
  const poor = await open(id, 7);
  check('spectator without coins', await main(poor.p).isDisabled() && (await T(poor.p, '.pk-acts')) === 'Не хватает монет');
  await main(w.p).tap();
  check('sits down mid-hand and waits', await waitText(w.p, '.pk-purse', 'У вас 500 монет'));
  await w.p.waitForTimeout(300);
  await shot(w.p, 'watch-sat');
  await clean(w, 'watch');
  await clean(poor, 'watch poor');
};

jobs.rules = async ({ rig, bot, table, until, open, tapMain }) => {
  const id = await table([7, 20]);
  await bot(id, 7, 'start');
  await until(id, 7);
  await rig({ game: id, op: 'rig', holes: { 7: ['Qh', 'Qs'] } });
  const m = await open(id, 7);
  await m.p.locator('.pk-combo').tap();
  await m.p.waitForTimeout(500);
  check('my combination is marked', (await T(m.p, '.pk-cb.is-now')).startsWith('Сейчас у васПара'), await T(m.p, '.pk-body'));
  const box = await m.p.locator('.pk-cb.is-now').boundingBox();
  check('and visible', box.y > 100 && box.y + box.height < 760, box);
  await shot(m.p, 'rules-combo');
  for (const [i, n] of [[1, 'deal'], [2, 'move']]) {
    await m.p.locator('.pk-seg button').nth(i).tap();
    await m.p.waitForTimeout(150);
    await shot(m.p, 'rules-' + n);
  }
  await m.p.evaluate(() => window.__back());
  await m.p.waitForTimeout(500);
  check('Telegram back closes the rules', !(await m.p.locator('.pk-sheet').isVisible()));
  await clean(m, 'rules');
};

jobs.errors = async ({ rig, bot, table, until, open, tapMain }) => {
  const id = await table([7, 20]);
  const a = await open(id, 7, { noTg: true });
  check('no Telegram', (await T(a.p, 'h1')).startsWith('Откройте стол в'));
  const c = await open(id, 7, { init: 'x=1', net: true });
  check('403', (await T(c.p, 'h1')) === 'Откройте стол заново');
  const d = await open(99999, 7, { net: true });
  check('404', (await T(d.p, 'h1')) === 'Стола больше нет');
  await shot(d.p, 'error-none');
  const e = await open(id, 7, { net: true });
  await bot(id, 20, 'leave');
  await main(e.p).tap();
  check('409 is explained', await waitText(e.p, '.pk-toast', 'Нужно хотя бы двое'), await T(e.p, '.pk-toast'));
  await e.p.route('**/api/cm_poker.php', r => r.abort());
  check('lost network is shown', await e.p.waitForFunction(() => !document.querySelector('.pk-net').hidden).then(() => true, () => false));
  await e.p.unroute('**/api/cm_poker.php');
  check('and comes back', await e.p.waitForFunction(() => document.querySelector('.pk-net').hidden).then(() => true, () => false));
  for (const x of [a, c, d, e]) { await clean(x, 'errors'); }
};

jobs.widths = async ({ rig, bot, table, until, open, tapMain }) => {
  const ids = [7, 20, 44, 9, 31, 58];
  const id = await table(ids, 1000);
  await bot(id, 7, 'start');
  await until(id, 7);
  await rig({ game: id, op: 'rig', holes: { 7: ['Ad', 'Kh'], 20: ['As', 'Qh'], 44: ['8s', '7s'], 9: ['2d', '2h'], 31: ['10c', '10d'], 58: ['Jc', '9c'] }, board: ['Ac', 'Kd', '4d', '10h', '2c'] });
  await bot(id, 7, 'raise', { to: 178 });
  await until(id, 7);
  await until(id, 7);
  const sizes = [[320, 568], [360, 600], [375, 667], [390, 760], [430, 850], [820, 700], [1280, 720]];
  const probe = async (tag, all) => {
    for (const x of all) {
      const r = await x.p.evaluate(() => {
        const out = [];
        const W = document.documentElement.clientWidth;
        for (const n of document.querySelectorAll('.pk-view *')) {
          const q = n.getBoundingClientRect();
          if (q.width && (q.left < -1.5 || q.right > W + 1.5) && !n.closest('.pk-hc') && !n.closest('.pk-hole')) { out.push(n.className + ' ' + Math.round(q.left) + '..' + Math.round(q.right)); }
        }
        const cut = [...document.querySelectorAll('.pk-btn,.pk-purse,.pk-status b,.pk-chip span')].filter(n => n.scrollWidth > n.clientWidth + 1).map(n => n.textContent);
        const acts = document.querySelector('.pk-dock').getBoundingClientRect();
        const plates = [...document.querySelectorAll('.pk-plate')].map(n => n.getBoundingClientRect());
        const boardBox = document.querySelector('.pk-board').getBoundingClientRect();
        const hit = plates.filter(q => q.right > boardBox.left + 2 && q.left < boardBox.right - 2 && q.bottom > boardBox.top + 2 && q.top < boardBox.bottom - 2).length;
        return { over: out.slice(0, 5), scroll: document.documentElement.scrollWidth - W, cut, dock: Math.round(innerHeight - acts.bottom), hit };
      });
      check(`${tag} ${x.w}x${x.h}: fits`, r.over.length === 0 && r.scroll <= 0 && r.cut.length === 0 && r.dock >= -1 && r.hit === 0, r);
      await shot(x.p, `${tag}-${x.w}`);
    }
  };
  const pages = await Promise.all(sizes.map(async ([w, h]) => ({ ...(await open(id, 7, { w, h, dpr: w < 500 ? 2 : 1 })), w, h })));
  await probe('six', pages);
  for (let i = 0; i < 6; i++) {
    const s = await rig({ game: id, op: 'look' });
    if (s.wait !== 'turn') { break; }
    await bot(id, s.turn, 'allin');
  }
  await Promise.all(pages.map(x => x.p.waitForSelector('.pk-seat.is-win, .pk-status.is-win')));
  await pages[0].p.waitForTimeout(700);
  await probe('six-show', pages);
  await Promise.all(pages.map((x, i) => clean(x, 'widths ' + sizes[i][0])));
};

jobs.motion = async ({ rig, bot, table, until, open, tapMain }) => {
  const id = await table([7, 20, 44]);
  await bot(id, 7, 'start');
  const c = await open(id, 7, { calm: true });
  check('reduced motion: table is drawn', await c.p.locator('.pk-hc').count() === 2);
  await clean(c, 'reduced motion');
  const m = await open(id, 7);
  await m.p.waitForTimeout(700);
  const cdp = await m.ctx.newCDPSession(m.p);
  const events = [];
  cdp.on('Tracing.dataCollected', e => events.push(...e.value));
  await cdp.send('Tracing.start', { transferMode: 'ReportEvents', categories: 'devtools.timeline' });
  await m.p.waitForTimeout(3000);
  const end = new Promise(r => cdp.once('Tracing.tracingComplete', r));
  await cdp.send('Tracing.end');
  await end;
  const paints = events.filter(e => e.name === 'Paint').length;
  check('a quiet table paints about once a second', paints <= 20, paints);
  await clean(m, 'motion');
};

jobs.menu = async ({ rig, bot, table, until, open, tapMain }) => {
  for (const w of [320, 390]) {
    const x = await open(0, 7, { start: 'games', w, net: true, settle: 900 });
    const card = x.p.locator('.tgm-poker');
    check(`menu ${w}: the card`, await card.count() === 1);
    if (await card.count()) {
      await card.scrollIntoViewIfNeeded();
      await x.p.waitForTimeout(300);
      await card.screenshot({ path: path.join(OUT, `menu-${w}.png`) });
      check(`menu ${w}: the word`, (await T(x.p, '.tgm-poker')).includes('«покер»'));
    }
    await clean(x, 'menu ' + w);
  }
};

const run = async k => {
  try { await jobs[k](kit(k)); } catch (e) { check(k + ' finished', false, String(e.message).slice(0, 400)); }
};
await Promise.all(Object.keys(jobs).filter(k => k !== 'motion' && want.has(k)).map(run));
// Трасса снимает весь браузер, поэтому «тихий стол» — последним и без соседей.
if (want.has('motion')) { await run('motion'); }
await b.close();
console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
process.exit(fails ? 1 : 0);
