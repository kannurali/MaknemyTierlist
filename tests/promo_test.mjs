// Unit tests for the promo campaign logic. Run: node --test tests/promo_test.mjs
//
// This module decides what a paying advertiser actually gets shown, so the
// scheduling, rotation share and frequency cap are all asserted exactly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const PROMO = require('../public_html/js/promo.js');

const {
    SLOTS, PAGES, MAX_STRIP_SLIDES,
    safeHref, dayBoundsMsk, inWindow, eligible, onPage,
    pickWeighted, orderForCarousel,
    shouldShowPopup, recordPopupShown, recordPopupClicked,
    normalizeDoc, migrateLegacyAd,
    HOUSE_TG, HOUSE_SLOT, HOUSE_GIVEAWAY, HOUSE_HALLOWEEN, HOUSE_HELLFIRE, HOUSE_CHANNEL, PLAYEROK, STARVELL,
    KUPA,
    houseFor, popupPick
} = PROMO;

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

// День, когда ни одна код-кампания не забирала места: проверки отбора кампаний
// из админки не должны зависеть от того, какая бронь идёт сегодня.
const QUIET = Date.parse('2026-09-15T12:00:00Z');

// A minimal campaign with everything the filters look at.
function camp(over = {}) {
    return normalizeDoc({
        campaigns: [Object.assign({
            id: 'c1', name: 'Test', advertiser: 'Shop', enabled: true, weight: 1,
            start: '', end: '', href: 'https://shop.example/', text: 'buy', cta: 'go',
            slots: ['strip'], creatives: { strip: { src: '/images/a.webp', w: 1200, h: 300 } }
        }, over)]
    }).campaigns[0];
}

// ---------------------------------------------------------------- safeHref

test('safeHref blocks dangerous schemes', () => {
    assert.equal(safeHref('javascript:alert(1)'), '');
    assert.equal(safeHref('JavaScript:alert(1)'), '');
    assert.equal(safeHref('data:text/html,<script>x</script>'), '');
    assert.equal(safeHref('vbscript:msgbox'), '');
    assert.equal(safeHref('file:///etc/passwd'), '');
});

test('safeHref passes and completes real addresses', () => {
    assert.equal(safeHref('https://shop.example/'), 'https://shop.example/');
    assert.equal(safeHref('http://shop.example'), 'http://shop.example');
    assert.equal(safeHref('shop.example'), 'https://shop.example');
    assert.equal(safeHref('//shop.example'), 'https://shop.example');
    assert.equal(safeHref('mailto:ad@shop.example'), 'mailto:ad@shop.example');
    assert.equal(safeHref('tel:+79990000000'), 'tel:+79990000000');
});

test('safeHref rejects the leftover placeholder and blank input', () => {
    // The admin form pre-fills "https://"; an untouched field is not a link.
    assert.equal(safeHref('https://'), '');
    assert.equal(safeHref('https:///'), '');
    assert.equal(safeHref(''), '');
    assert.equal(safeHref('   '), '');
    assert.equal(safeHref(null), '');
    assert.equal(safeHref(undefined), '');
});

test('safeHref rejects addresses containing whitespace or markup', () => {
    assert.equal(safeHref('https://a.com/ b'), '');
    assert.equal(safeHref('https://a.com/"onclick="x'), '');
});

// ------------------------------------------------------------ dayBoundsMsk

test('dayBoundsMsk anchors a date to Moscow midnight, not the visitor timezone', () => {
    // 2026-08-20 00:00:00 +03:00 == 2026-08-19 21:00:00 UTC
    const b = dayBoundsMsk('2026-08-20');
    assert.equal(b.startMs, Date.UTC(2026, 7, 19, 21, 0, 0, 0));
    assert.equal(b.endMs, Date.UTC(2026, 7, 20, 20, 59, 59, 999));
});

test('dayBoundsMsk keeps the same offset in winter (Russia has no DST)', () => {
    const b = dayBoundsMsk('2026-01-15');
    assert.equal(b.startMs, Date.UTC(2026, 0, 14, 21, 0, 0, 0));
});

test('dayBoundsMsk rejects malformed and impossible dates', () => {
    assert.equal(dayBoundsMsk('2026-02-31'), null);   // would roll over to March
    assert.equal(dayBoundsMsk('2026-13-01'), null);
    assert.equal(dayBoundsMsk('20.08.2026'), null);
    assert.equal(dayBoundsMsk('2026-8-20'), null);
    assert.equal(dayBoundsMsk(''), null);
    assert.equal(dayBoundsMsk(null), null);
});

// ---------------------------------------------------------------- inWindow

test('inWindow covers the whole start and end day inclusively', () => {
    const c = camp({ start: '2026-08-20', end: '2026-09-20' });
    const start = dayBoundsMsk('2026-08-20').startMs;
    const end = dayBoundsMsk('2026-09-20').endMs;

    assert.equal(inWindow(c, start - 1), false);
    assert.equal(inWindow(c, start), true);
    assert.equal(inWindow(c, end), true);
    assert.equal(inWindow(c, end + 1), false);
});

test('inWindow treats an empty bound as open-ended', () => {
    const now = Date.UTC(2026, 7, 20);
    assert.equal(inWindow(camp({ start: '', end: '' }), now), true);
    assert.equal(inWindow(camp({ start: '2020-01-01', end: '' }), now), true);
    assert.equal(inWindow(camp({ start: '', end: '2099-01-01' }), now), true);
    assert.equal(inWindow(camp({ start: '', end: '2020-01-01' }), now), false);
});

test('inWindow hides a campaign whose dates are unusable', () => {
    // normalizeDoc drops a malformed date to "", so feed a raw object: an
    // unparseable schedule must never be read as "runs forever".
    assert.equal(inWindow({ start: '2026-02-31', end: '' }, Date.UTC(2026, 7, 20)), false);
    assert.equal(inWindow(null, Date.UTC(2026, 7, 20)), false);
    assert.equal(inWindow(camp(), NaN), false);
});

// ---------------------------------------------------------------- eligible

test('eligible filters by enabled, slot list, creative and window', () => {
    const now = Date.UTC(2026, 7, 20, 12);
    const doc = {
        campaigns: [
            { id: 'ok', slots: ['strip'], creatives: { strip: { src: '/i/a.webp' } } },
            { id: 'off', enabled: false, slots: ['strip'], creatives: { strip: { src: '/i/b.webp' } } },
            { id: 'noSlot', slots: [], creatives: { strip: { src: '/i/c.webp' } } },
            { id: 'noCreative', slots: ['strip'], creatives: {} },
            { id: 'emptySrc', slots: ['strip'], creatives: { strip: { src: '  ' } } },
            { id: 'expired', slots: ['strip'], end: '2020-01-01', creatives: { strip: { src: '/i/d.webp' } } }
        ]
    };
    assert.deepEqual(eligible(doc, 'strip', now).map(c => c.id), ['ok']);
});

test('eligible separates slots so one campaign can buy only some placements', () => {
    const now = Date.UTC(2026, 7, 20);
    const doc = {
        campaigns: [{
            id: 'c1', slots: ['strip', 'popup'],
            creatives: { strip: { src: '/i/a.webp' }, rail: { src: '/i/b.webp' }, popup: { src: '/i/c.webp' } }
        }]
    };
    assert.equal(eligible(doc, 'strip', now).length, 1);
    assert.equal(eligible(doc, 'popup', now).length, 1);
    // The rail creative exists but the slot was not bought.
    assert.equal(eligible(doc, 'rail', now).length, 0);
});

test('eligible returns an empty array for junk input and unknown slots', () => {
    assert.deepEqual(eligible(null, 'strip', 0), []);
    assert.deepEqual(eligible({ campaigns: 'nope' }, 'strip', 0), []);
    assert.deepEqual(eligible({ campaigns: [{ id: 'c1', slots: ['strip'], creatives: { strip: { src: '/i/a.webp' } } }] }, 'sidebar', 0), []);
});

// ------------------------------------------------------------ pickWeighted

test('pickWeighted maps the random value onto the weight ranges', () => {
    const list = [{ id: 'a', weight: 3 }, { id: 'b', weight: 1 }];
    // total 4: [0,3) -> a, [3,4) -> b
    assert.equal(pickWeighted(list, 0).id, 'a');
    assert.equal(pickWeighted(list, 0.7).id, 'a');     // 2.8
    assert.equal(pickWeighted(list, 0.75).id, 'b');    // 3.0
    assert.equal(pickWeighted(list, 0.9999).id, 'b');
});

test('pickWeighted accepts a generator function as well as a number', () => {
    const list = [{ id: 'a', weight: 1 }, { id: 'b', weight: 1 }];
    assert.equal(pickWeighted(list, () => 0).id, 'a');
    assert.equal(pickWeighted(list, () => 0.6).id, 'b');
});

test('pickWeighted never returns undefined for degenerate input', () => {
    assert.equal(pickWeighted([], 0.5), null);
    assert.equal(pickWeighted(null, 0.5), null);
    // All-zero weights fall back to uniform rather than dropping out of the loop.
    const zeros = [{ id: 'a', weight: 0 }, { id: 'b', weight: 0 }];
    assert.equal(pickWeighted(zeros, 0).id, 'a');
    assert.equal(pickWeighted(zeros, 0.99).id, 'b');
    // Out-of-range randomness is clamped, not allowed to fall through.
    assert.equal(pickWeighted(zeros, 1).id, 'b');
    assert.equal(pickWeighted(zeros, -1).id, 'a');
    assert.equal(pickWeighted([{ id: 'a', weight: 'x' }], 0.5).id, 'a');
});

// -------------------------------------------------------- orderForCarousel

test('orderForCarousel shows every campaign once and is deterministic', () => {
    const list = [
        { id: 'a', advertiser: 'A', weight: 1 },
        { id: 'b', advertiser: 'B', weight: 1 },
        { id: 'c', advertiser: 'C', weight: 1 }
    ];
    const seq = [0, 0, 0];
    let i = 0;
    const rnd = () => seq[i++ % seq.length];

    const first = orderForCarousel(list, rnd, 8).map(c => c.id);
    i = 0;
    const second = orderForCarousel(list, rnd, 8).map(c => c.id);

    assert.deepEqual(first, second);
    assert.equal(first.length, 3);
    assert.deepEqual([...first].sort(), ['a', 'b', 'c']);
});

test('orderForCarousel never places the same advertiser back to back', () => {
    // Two campaigns from one advertiser and one from another shop: a
    // rotation that showed the same one twice in a row would look like a
    // stuck slideshow.
    const list = [
        { id: 'p1', advertiser: 'Shop', weight: 5 },
        { id: 'p2', advertiser: 'Shop', weight: 5 },
        { id: 'x1', advertiser: 'Other', weight: 1 }
    ];
    for (let seed = 0; seed < 20; seed++) {
        let n = seed;
        const rnd = () => ((n = (n * 9301 + 49297) % 233280) / 233280);
        const ids = orderForCarousel(list, rnd, 8);
        for (let k = 1; k < ids.length; k++) {
            assert.notEqual(ids[k].advertiser, ids[k - 1].advertiser,
                `seed ${seed}: ${ids.map(c => c.id).join(',')}`);
        }
    }
});

test('orderForCarousel still shows everyone when a repeat is unavoidable', () => {
    // Three of four campaigns share an advertiser: no arrangement avoids a
    // neighbouring pair, and dropping a paid campaign is the worse answer.
    const list = [
        { id: 'p1', advertiser: 'Shop', weight: 1 },
        { id: 'p2', advertiser: 'Shop', weight: 1 },
        { id: 'p3', advertiser: 'Shop', weight: 1 },
        { id: 'x1', advertiser: 'Other', weight: 1 }
    ];
    const ids = orderForCarousel(list, () => 0.4, 8).map(c => c.id);
    assert.equal(ids.length, 4);
    assert.deepEqual([...ids].sort(), ['p1', 'p2', 'p3', 'x1']);
});

test('orderForCarousel respects the cap and the module ceiling', () => {
    const many = Array.from({ length: 20 }, (_, k) => ({ id: 'c' + k, advertiser: 'A' + k, weight: 1 }));
    assert.equal(orderForCarousel(many, () => 0.5, 3).length, 3);
    // A caller asking for more than the memory ceiling still gets the ceiling.
    assert.equal(orderForCarousel(many, () => 0.5, 999).length, MAX_STRIP_SLIDES);
    assert.equal(orderForCarousel(many, () => 0.5).length, MAX_STRIP_SLIDES);
    assert.deepEqual(orderForCarousel([], () => 0.5, 3), []);
});

// -------------------------------------------------------- popup frequency

test('shouldShowPopup allows a first-time visitor', () => {
    assert.equal(shouldShowPopup(camp({ id: 'c1' }), {}, Date.now()), true);
    assert.equal(shouldShowPopup(camp({ id: 'c1' }), null, Date.now()), true);
});

test('shouldShowPopup enforces the per-campaign cooldown to the millisecond', () => {
    const now = 1_700_000_000_000;
    const c = camp({ id: 'c1', popup: { capHours: 24 } });
    const seen = recordPopupShown({}, 'c1', now);

    assert.equal(shouldShowPopup(c, seen, now + 24 * HOUR - 1), false);
    assert.equal(shouldShowPopup(c, seen, now + 24 * HOUR), true);
});

test('shouldShowPopup honours a per-campaign capHours override', () => {
    const now = 1_700_000_000_000;
    const c = camp({ id: 'c1', popup: { capHours: 2 } });
    const seen = recordPopupShown({}, 'c1', now);
    assert.equal(shouldShowPopup(c, seen, now + HOUR), false);
    assert.equal(shouldShowPopup(c, seen, now + 2 * HOUR), true);
});

test('shouldShowPopup suppresses a campaign the visitor already clicked', () => {
    const now = 1_700_000_000_000;
    const c = camp({ id: 'c1' });
    const seen = recordPopupClicked({}, 'c1', now);
    assert.equal(shouldShowPopup(c, seen, now + 6 * DAY), false);
    assert.equal(shouldShowPopup(c, seen, now + 8 * DAY), true);
});

test('shouldShowPopup enforces the rolling weekly quota', () => {
    const now = 1_700_000_000_000;
    const c = camp({ id: 'c1', popup: { capHours: 1, maxPerWeek: 3 } });

    let seen = {};
    seen = recordPopupShown(seen, 'c1', now);
    seen = recordPopupShown(seen, 'c1', now + 2 * DAY);
    seen = recordPopupShown(seen, 'c1', now + 4 * DAY);
    // Three shown inside the window: the cooldown is over but the quota is not.
    assert.equal(shouldShowPopup(c, seen, now + 5 * DAY), false);
    // The first hit ages out of the 7-day window and a slot frees up.
    assert.equal(shouldShowPopup(c, seen, now + 7 * DAY + 1), true);
});

test('recordPopupShown is pure and prunes history to the weekly window', () => {
    const now = 1_700_000_000_000;
    const before = Object.freeze({ _v: 1, c1: Object.freeze({ last: 1, clicked: 0, hits: Object.freeze([1]) }) });
    const after = recordPopupShown(before, 'c1', now);

    assert.notEqual(after, before);
    assert.equal(before.c1.last, 1, 'input must not be mutated');
    assert.equal(after.c1.last, now);
    // The ancient hit at t=1 is dropped, only the new one survives.
    assert.deepEqual(after.c1.hits, [now]);
});

test('recordPopupClicked keeps the show history intact', () => {
    const now = 1_700_000_000_000;
    const shown = recordPopupShown({}, 'c1', now);
    const clicked = recordPopupClicked(shown, 'c1', now + 1000);
    assert.equal(clicked.c1.last, now);
    assert.equal(clicked.c1.clicked, now + 1000);
    assert.deepEqual(clicked.c1.hits, [now]);
});

test('popup records for different campaigns do not interfere', () => {
    const now = 1_700_000_000_000;
    let seen = recordPopupShown({}, 'c1', now);
    seen = recordPopupShown(seen, 'c2', now);
    assert.equal(shouldShowPopup(camp({ id: 'c1' }), seen, now + HOUR), false);
    assert.equal(shouldShowPopup(camp({ id: 'c3' }), seen, now + HOUR), true);
});

test('shouldShowPopup refuses campaigns and clocks it cannot reason about', () => {
    assert.equal(shouldShowPopup(null, {}, Date.now()), false);
    assert.equal(shouldShowPopup({ name: 'no id' }, {}, Date.now()), false);
    assert.equal(shouldShowPopup(camp(), {}, NaN), false);
});

test('a corrupted seen record degrades to "show it" instead of throwing', () => {
    const now = Date.now();
    assert.equal(shouldShowPopup(camp({ id: 'c1' }), { c1: 'garbage' }, now), true);
    assert.equal(shouldShowPopup(camp({ id: 'c1' }), { c1: { hits: 'nope' } }, now), true);
});

// ----------------------------------------------------------- normalizeDoc

test('normalizeDoc clamps weight into the sellable range', () => {
    const d = normalizeDoc({
        campaigns: [
            { id: 'a', weight: 0 }, { id: 'b', weight: 999 },
            { id: 'c', weight: -5 }, { id: 'd', weight: 'x' }, { id: 'e' }
        ]
    });
    assert.deepEqual(d.campaigns.map(c => c.weight), [1, 100, 1, 1, 1]);
});

test('normalizeDoc drops entries without a usable id and de-duplicates', () => {
    const d = normalizeDoc({
        campaigns: [
            { id: 'keep' },
            { id: '' },
            { name: 'no id at all' },
            { id: 'has space' },
            { id: 'x'.repeat(65) },
            { id: 'keep', name: 'duplicate' }
        ]
    });
    assert.deepEqual(d.campaigns.map(c => c.id), ['keep']);
    assert.equal(d.campaigns[0].name, 'keep', 'first entry wins, not the duplicate');
});

test('normalizeDoc keeps only known slots and creatives', () => {
    const d = normalizeDoc({
        campaigns: [{
            id: 'c1',
            slots: ['strip', 'strip', 'sidebar', 'popup'],
            creatives: { strip: { src: '/i/a.webp' }, sidebar: { src: '/i/b.webp' }, popup: { src: '' } }
        }]
    });
    assert.deepEqual(d.campaigns[0].slots, ['strip', 'popup']);
    assert.deepEqual(Object.keys(d.campaigns[0].creatives), ['strip']);
});

test('normalizeDoc gives an animated creative a poster to fall back on', () => {
    const d = normalizeDoc({
        campaigns: [{
            id: 'c1',
            creatives: {
                strip: { src: '/i/anim.webp', anim: true },
                rail: { src: '/i/anim.gif', anim: true, poster: '/i/still.png' },
                popup: { src: '/i/static.webp' }
            }
        }]
    });
    const cre = d.campaigns[0].creatives;
    // Animation must always have a still frame: reduced motion, the pause
    // button and the PNG export all need one.
    assert.equal(cre.strip.poster, '/i/anim.webp');
    assert.equal(cre.rail.poster, '/i/still.png');
    assert.equal(cre.popup.poster, '');
    assert.equal(cre.popup.anim, false);
});

test('normalizeDoc sanitises hrefs and blanks malformed dates', () => {
    const d = normalizeDoc({
        campaigns: [{ id: 'c1', href: 'javascript:alert(1)', start: '20.08.2026', end: '2026-09-20' }]
    });
    assert.equal(d.campaigns[0].href, '');
    assert.equal(d.campaigns[0].start, '');
    assert.equal(d.campaigns[0].end, '2026-09-20');
});

// erid is printed on the page next to the banner, so a token that is not a
// token has to become the empty string - which draws nothing - rather than
// reach the DOM.
test('normalizeDoc keeps a valid erid and blanks anything else', () => {
    const d = normalizeDoc({
        campaigns: [
            { id: 'a', erid: '2VtzquZgWvo' },
            { id: 'b', erid: '  2Vfnxw-Qs_1  ' },
            { id: 'c', erid: '<script>alert(1)</script>' },
            { id: 'd', erid: 'x'.repeat(65) },
            { id: 'e' }
        ]
    });
    assert.equal(d.campaigns[0].erid, '2VtzquZgWvo');
    assert.equal(d.campaigns[1].erid, '2Vfnxw-Qs_1', 'trimmed, not rejected');
    assert.equal(d.campaigns[2].erid, '');
    assert.equal(d.campaigns[3].erid, '', 'over 64 characters is not a token');
    assert.equal(d.campaigns[4].erid, '', 'a campaign without one is normal');
});

// gw links a banner to a giveaway: stampOn draws its live counter on top.
test('normalizeDoc keeps the linked giveaway id and drops junk', () => {
    const d = normalizeDoc({
        campaigns: [
            { id: 'a', gw: 5 },
            { id: 'b', gw: '7' },
            { id: 'c', gw: -3 },
            { id: 'd', gw: 'kitsune' },
            { id: 'e' }
        ]
    });
    assert.deepEqual(d.campaigns.map(c => c.gw), [5, 7, 0, 0, 0]);
});

test('normalizeDoc clamps popup settings into their safe range', () => {
    const d = normalizeDoc({
        campaigns: [
            { id: 'a', popup: { delayMs: 10, capHours: 0, maxPerWeek: 9999 } },
            { id: 'b', popup: { delayMs: 999999 } },
            { id: 'c' }
        ]
    });
    assert.deepEqual(d.campaigns[0].popup, { delayMs: 5000, capHours: 1, maxPerWeek: 50 });
    assert.equal(d.campaigns[1].popup.delayMs, 60000);
    assert.deepEqual(d.campaigns[2].popup, PROMO.POPUP_DEFAULTS);
});

test('normalizeDoc treats a missing enabled flag as enabled', () => {
    const d = normalizeDoc({ campaigns: [{ id: 'a' }, { id: 'b', enabled: false }, { id: 'c', enabled: true }] });
    assert.deepEqual(d.campaigns.map(c => c.enabled), [true, false, true]);
});

test('normalizeDoc survives anything the network or localStorage can hand it', () => {
    for (const junk of [null, undefined, [], 'string', 42, { campaigns: 'x' }, { campaigns: [null, 7, 'a'] }]) {
        const d = normalizeDoc(junk);
        assert.equal(d.v, 1);
        assert.equal(Array.isArray(d.campaigns), true);
        assert.equal(d.campaigns.length, 0);
    }
});

test('normalizeDoc exposes the slot list the rest of the code shares', () => {
    assert.deepEqual(SLOTS, ['strip', 'rail', 'dock', 'popup']);
});

// Свёрнутая полоса внизу. Её макет — не отдельное место: купить «только
// свёрнутую полосу» нельзя, она лишь другое лицо слота dock. Поэтому макет
// хранится, а в список слотов и в отбор не попадает.
test('normalizeDoc keeps the folded-dock creative but never books it as a slot', () => {
    const d = normalizeDoc({
        campaigns: [{
            id: 'c1',
            slots: ['dock', 'dockMini'],
            creatives: {
                dock: { src: '/i/dock.webp', w: 640, h: 200 },
                dockMini: { src: '/i/mini.webp', w: 640, h: 80 }
            }
        }]
    });
    const c = d.campaigns[0];
    assert.deepEqual(c.slots, ['dock']);
    assert.deepEqual(Object.keys(c.creatives), ['dock', 'dockMini']);
    assert.equal(c.creatives.dockMini.src, '/i/mini.webp');
    assert.equal(c.creatives.dockMini.h, 80);
    assert.deepEqual(eligible(d, 'dockMini', QUIET), []);
    assert.deepEqual(eligible(d, 'dock', QUIET).map(x => x.id), ['c1']);
    assert.deepEqual(PROMO.CREATIVE_KEYS, ['strip', 'rail', 'dock', 'popup', 'dockMini']);
});

// ------------------------------------------------------------------ srcFor

// Постер вместо анимации при «уменьшить движение». Через srcFor идут борта и
// полоса внизу на всех страницах: раньше они брали src напрямую и крутили
// анимацию и тем, кто её отключил.
test('srcFor swaps an animation for its poster only when motion is reduced', () => {
    const { rail, dock } = normalizeDoc({ campaigns: [{ id: 'a', creatives: {
        rail: { src: '/images/a.gif', anim: true, poster: '/images/a.png' },
        dock: { src: '/images/b.gif', anim: true }
    } }] }).campaigns[0].creatives;
    assert.equal(PROMO.srcFor(rail, true), '/images/a.png');
    assert.equal(PROMO.srcFor(rail, false), '/images/a.gif');
    assert.equal(PROMO.srcFor(dock, true), '/images/b.gif', 'no poster: the animation is all there is');
    const still = { src: '/images/s.webp', anim: false, poster: '/images/other.png' };
    assert.equal(PROMO.srcFor(still, true), '/images/s.webp', 'a still is never swapped');
    assert.equal(PROMO.srcFor(null, true), '');
});

test('srcFor asks the system setting when the caller does not say', () => {
    const anim = { src: '/images/a.gif', anim: true, poster: '/images/a.png' };
    assert.equal(PROMO.srcFor(anim), '/images/a.gif', 'node has no matchMedia');
    const saved = globalThis.matchMedia;
    globalThis.matchMedia = q => ({ matches: q === '(prefers-reduced-motion: reduce)' });
    try {
        assert.equal(PROMO.srcFor(anim), '/images/a.png');
    } finally {
        if (saved === undefined) { delete globalThis.matchMedia; } else { globalThis.matchMedia = saved; }
    }
});

// -------------------------------------------------- popupPick / HOUSE_TG

// Собственное объявление о телеграм-канале — то, что видит посетитель, пока
// окно не выкуплено. Оно показывается на трёх страницах сразу, поэтому его
// форма и частота проверяются здесь, а не в разметке каждой из них.

test('HOUSE_TG is a popup-only campaign pointing at the project channel', () => {
    assert.deepEqual(HOUSE_TG.slots, ['popup']);
    assert.equal(HOUSE_TG.enabled, true);
    assert.equal(safeHref(HOUSE_TG.href), 'https://t.me/theMaknemy');
    assert.ok(PROMO.creativeFor(HOUSE_TG, 'popup'), 'a popup creative must ship with it');
    // Раз в сутки: заказано владельцем. maxPerWeek должен пускать все семь
    // показов, иначе «раз в сутки» кончалось бы на третьем дне недели.
    assert.equal(HOUSE_TG.popup.capHours, 24);
    assert.ok(HOUSE_TG.popup.maxPerWeek >= 7);
    // Маркировка erid для рекламы собственного ресурса не нужна.
    assert.equal(HOUSE_TG.erid, '');
    // Текст берётся из словаря, а не запечён строкой: своё объявление обязано
    // говорить на языке интерфейса.
    assert.ok(HOUSE_TG.textKey && HOUSE_TG.ctaKey);
});

// Заглушка свободного места. Её показывают борта и нижняя полоса на всех
// трёх страницах, поэтому объект обязан быть один — по его id ведётся счёт,
// и вторая копия под другим именем развела бы страницы.
test('HOUSE_SLOT fills the banner slots but never the popup', () => {
    assert.deepEqual(HOUSE_SLOT.slots, ['strip', 'rail', 'dock']);
    assert.equal(HOUSE_SLOT.enabled, true);
    for (const slot of HOUSE_SLOT.slots) {
        const cre = PROMO.creativeFor(HOUSE_SLOT, slot);
        assert.ok(cre, `у слота ${slot} должен быть макет`);
        assert.ok(cre.src.startsWith('/assets/promo/'),
            'макеты лежат в репозитории, а не в базе: заглушка обязана работать на чистой установке');
    }
    // Попапа у неё нет намеренно: окно «ВАША РЕКЛАМА» каждому посетителю
    // раздражает, а продать место не помогает — для окна есть HOUSE_TG.
    assert.equal(PROMO.creativeFor(HOUSE_SLOT, 'popup'), null);
    assert.equal(popupPick({ campaigns: [] }, {}, Date.now(), 0.5).id,
        houseFor('popup', Date.now()).id);
    // Два своих объявления обязаны различаться по id, иначе счётчик показов
    // одного гасил бы другое.
    assert.notEqual(HOUSE_SLOT.id, HOUSE_TG.id);
});

test('popupPick prefers a paid campaign over the house ad', () => {
    const doc = { campaigns: [{
        id: 'c_paid', slots: ['popup'], href: 'https://shop.example/',
        creatives: { popup: { src: '/images/p.webp', w: 800, h: 800 } }
    }] };
    assert.equal(popupPick(doc, {}, QUIET, 0.5).id, 'c_paid');
});

test('popupPick falls back to the house ad when nothing is sold', () => {
    const own = houseFor('popup', Date.now()).id;
    assert.equal(popupPick({ campaigns: [] }, {}, Date.now(), 0.5).id, own);
    assert.equal(popupPick(null, {}, Date.now(), 0.5).id, own);
});

// Окно кампании из админки на лимите не уступает место своему объявлению:
// иначе со второго захода за сутки опять всплывал бы старый код-баннер.
test('popupPick keeps quiet while the paid campaign is capped today', () => {
    const now = QUIET;
    const doc = { campaigns: [{
        id: 'c_paid', slots: ['popup'], href: 'https://shop.example/',
        creatives: { popup: { src: '/images/p.webp', w: 800, h: 800 } }
    }] };
    const seen = recordPopupShown({}, 'c_paid', now);
    assert.equal(popupPick(doc, seen, now + HOUR, 0.5), null);
    // А через сутки платная кампания снова забирает место.
    assert.equal(popupPick(doc, seen, now + 25 * HOUR, 0.5).id, 'c_paid');
});

test('popupPick shows the house ad once a day and not twice', () => {
    const now = Date.now();
    const own = houseFor('popup', now).id;
    const seen = recordPopupShown({}, own, now);
    assert.equal(popupPick({ campaigns: [] }, seen, now + 23 * HOUR, 0.5), null);
    assert.equal(popupPick({ campaigns: [] }, seen, now + 25 * HOUR, 0.5).id, own);
});

test('popupPick keeps the house ad running all week, not three days', () => {
    // Значение по умолчанию maxPerWeek = 3 остановило бы своё объявление на
    // четвёртые сутки — «раз в день» превратилось бы в «трижды в неделю».
    let seen = {};
    const now = Date.now();
    const own = houseFor('popup', now).id;
    for (let day = 0; day < 7; day++) {
        const at = now + day * DAY;
        const pick = popupPick({ campaigns: [] }, seen, at, 0.5);
        assert.equal(pick && pick.id, own, `день ${day + 1} должен показать объявление`);
        seen = recordPopupShown(seen, own, at);
    }
});

// ------------------------------------------------ houseFor / HOUSE_GIVEAWAY

// Собственный розыгрыш занимает все свободные места сразу. Тесты держат три
// вещи: он реально покрывает каждый слот, платная кампания всё равно
// сильнее, и выключается он одним флагом — иначе снять его с сайта после
// конкурса будет нечем.

test('HOUSE_GIVEAWAY ships a creative for every slot', () => {
    assert.deepEqual(HOUSE_GIVEAWAY.slots, ['strip', 'rail', 'dock', 'popup']);
    assert.equal(HOUSE_GIVEAWAY.enabled, true);
    // Розыгрыш кончился: с 4 октября его места занимает канал.
    assert.equal(HOUSE_GIVEAWAY.end, '2026-10-03');
    assert.equal(safeHref(HOUSE_GIVEAWAY.href), 'https://t.me/theMaknemy/5432');
    for (const slot of SLOTS) {
        const cre = PROMO.creativeFor(HOUSE_GIVEAWAY, slot);
        assert.ok(cre, `у слота ${slot} должен быть макет`);
        assert.ok(cre.src.startsWith('/assets/promo/'),
            'макеты лежат в репозитории: объявление обязано работать на чистой установке');
        // Анимации показываются всем, кроме prefers-reduced-motion: тем нужен
        // статичный постер, иначе srcFor отдаст ту же анимацию.
        if (cre.anim) {
            assert.ok(cre.poster.startsWith('/assets/promo/') && cre.poster !== cre.src,
                `у анимированного макета ${slot} должен быть свой статичный постер`);
        }
    }
    // Текст окна — ключи словаря: своё объявление говорит на языке интерфейса.
    assert.ok(HOUSE_GIVEAWAY.textKey && HOUSE_GIVEAWAY.ctaKey);
    // Раз в сутки все семь дней, как у объявления о канале.
    assert.equal(HOUSE_GIVEAWAY.popup.capHours, 24);
    assert.ok(HOUSE_GIVEAWAY.popup.maxPerWeek >= 7);
    // Свои объявления обязаны различаться по id: счёт показов идёт по нему.
    assert.notEqual(HOUSE_GIVEAWAY.id, HOUSE_TG.id);
    assert.notEqual(HOUSE_GIVEAWAY.id, HOUSE_SLOT.id);
});

// Пока розыгрыш шёл, он занимал все свободные места.
const GIVEAWAY_RUN = Date.parse('2026-10-02T12:00:00Z');
// После него свободные места — телеграм-канал.
const CHANNEL_RUN = Date.parse('2026-10-05T12:00:00Z');

test('houseFor gives the giveaway every free slot while it runs', () => {
    for (const slot of SLOTS) {
        assert.equal(houseFor(slot, GIVEAWAY_RUN).id, HOUSE_GIVEAWAY.id, `слот ${slot}`);
    }
});

test('houseFor respects the end date, so the giveaway drops out by itself', () => {
    const last = dayBoundsMsk('2026-10-03');
    for (const slot of SLOTS) {
        assert.equal(houseFor(slot, last.endMs).id, HOUSE_GIVEAWAY.id, `3 октября ещё розыгрыш: ${slot}`);
        assert.equal(houseFor(slot, last.endMs + 1).id, HOUSE_CHANNEL.id, `4 октября уже канал: ${slot}`);
    }
});

test('a paid campaign still beats the giveaway in the popup', () => {
    const doc = { campaigns: [{
        id: 'c_paid', slots: ['popup'], href: 'https://shop.example/',
        creatives: { popup: { src: '/images/p.webp', w: 800, h: 800 } }
    }] };
    assert.equal(popupPick(doc, {}, GIVEAWAY_RUN, 0.5).id, 'c_paid');
});

// ------------------------------------------------ houseFor / HOUSE_HALLOWEEN

// Хэллоуинский мега-розыгрыш (#2 на /giveaways) с 29 октября стоит в полосе,
// борту и нижней полосе везде, где нет Playerok. Кампания из админки по-прежнему
// сильнее: houseFor зовут, только когда eligible() пуст. Окна у кампании нет
// намеренно: розыгрыш уже открывает своё окно (giveaway-pop.js) тем, кто в нём
// ещё не участвует, и рекламное окно о том же всплывало бы вторым, в том числе
// у тех, кто уже участвует. Конца у кампании нет: розыгрыш закрывается по числу
// участников, и снимать её — полем end.

const HALLOWEEN_RUN = Date.parse('2026-10-30T12:00:00Z');

test('HOUSE_HALLOWEEN ships strip, rail and dock creatives tied to giveaway #2', () => {
    assert.deepEqual(HOUSE_HALLOWEEN.slots, ['strip', 'rail', 'dock']);
    assert.equal(HOUSE_HALLOWEEN.enabled, true);
    assert.equal(HOUSE_HALLOWEEN.start, '2026-10-29');
    assert.equal(HOUSE_HALLOWEEN.end, '');
    // Счётчик мест на баннере берётся из розыгрыша по этому номеру.
    assert.equal(HOUSE_HALLOWEEN.gw, 2);
    assert.equal(safeHref(HOUSE_HALLOWEEN.href), '/giveaways#g2');
    const size = { strip: [1200, 300], rail: [320, 1200], dock: [640, 200] };
    for (const slot of HOUSE_HALLOWEEN.slots) {
        const cre = PROMO.creativeFor(HOUSE_HALLOWEEN, slot);
        assert.ok(cre, `у слота ${slot} должен быть макет`);
        assert.ok(cre.src.startsWith('/assets/promo/halloween-gw-'),
            'макеты лежат в репозитории: объявление обязано работать на чистой установке');
        assert.deepEqual([cre.w, cre.h], size[slot], `размер макета ${slot}`);
    }
    assert.equal(PROMO.creativeFor(HOUSE_HALLOWEEN, 'popup'), null);
    assert.ok(HOUSE_HALLOWEEN.textKey && HOUSE_HALLOWEEN.ctaKey);
    assert.equal(PROMO.dockTextKey(HOUSE_HALLOWEEN), 'promo.halloweenGiveawayDockText');
    for (const other of [HOUSE_TG, HOUSE_SLOT, HOUSE_GIVEAWAY, HOUSE_CHANNEL, PLAYEROK, STARVELL]) {
        assert.notEqual(HOUSE_HALLOWEEN.id, other.id);
    }
});

test('houseFor gives the Halloween giveaway every free slot but the popup', () => {
    for (const page of ['news', 'trading', 'stock']) {
        for (const slot of HOUSE_HALLOWEEN.slots) {
            assert.equal(houseFor(slot, HALLOWEEN_RUN, page).id, HOUSE_HALLOWEEN.id, `${page} / ${slot}`);
        }
        assert.equal(houseFor('popup', HALLOWEEN_RUN, page).id, HOUSE_TG.id, `${page} / popup`);
        assert.equal(popupPick({}, {}, HALLOWEEN_RUN, 0, page).id, HOUSE_TG.id, `${page} / popupPick`);
    }
});

test('Playerok keeps the tier list and the calculator during the Halloween giveaway', () => {
    for (const page of ['tierlist', 'calc']) {
        for (const slot of SLOTS) {
            assert.equal(houseFor(slot, HALLOWEEN_RUN, page).id, PLAYEROK.id, `${page} / ${slot}`);
        }
    }
});

test('the giveaways page does not advertise its own giveaway', () => {
    assert.equal(houseFor('rail', HALLOWEEN_RUN, 'giveaways').id, HOUSE_SLOT.id);
});

test('the Halloween giveaway starts on 29 October by Moscow time', () => {
    const first = dayBoundsMsk('2026-10-29');
    for (const slot of HOUSE_HALLOWEEN.slots) {
        assert.equal(houseFor(slot, first.startMs - 1, 'news').id, HOUSE_SLOT.id, `28 октября ещё заглушка: ${slot}`);
        assert.equal(houseFor(slot, first.startMs, 'news').id, HOUSE_HALLOWEEN.id, `29 октября уже розыгрыш: ${slot}`);
    }
});

test('the Halloween giveaway drops out with one flag', () => {
    HOUSE_HALLOWEEN.enabled = false;
    try {
        for (const slot of HOUSE_HALLOWEEN.slots) {
            assert.equal(houseFor(slot, HALLOWEEN_RUN, 'news').id, HOUSE_SLOT.id, slot);
        }
    } finally {
        HOUSE_HALLOWEEN.enabled = true;
    }
});

// ------------------------------------------------ HOUSE_HELLFIRE

// Розыгрыш Venom, Gas и скинов Hellfire (#6 на /giveaways). Решение владельца
// (31 октября): баннер стоит на всех страницах и на всех четырёх местах, в том числе вместо
// Playerok и кампаний из админки, поэтому кампания первой стоит в брони. Окно
// оставлено: оно не добавляется к окну розыгрыша (giveaway-pop.js), а занимает
// место окна Playerok или канала. Конца нет — снимать полем end.

const HELLFIRE_RUN = Date.parse('2026-11-02T12:00:00Z');
const PAID_ALL = { campaigns: [{
    id: 'paid', enabled: true, weight: 1, href: 'https://shop.example/',
    slots: ['strip', 'rail', 'dock', 'popup'],
    creatives: {
        strip: { src: '/images/s.webp', w: 1200, h: 300 },
        rail: { src: '/images/r.webp', w: 320, h: 1200 },
        dock: { src: '/images/d.webp', w: 640, h: 200 },
        popup: { src: '/images/p.webp', w: 800, h: 800 }
    }
}] };

test('HOUSE_HELLFIRE ships all four creatives from the repository', () => {
    assert.deepEqual(HOUSE_HELLFIRE.slots, ['strip', 'rail', 'dock', 'popup']);
    assert.equal(HOUSE_HELLFIRE.enabled, true);
    assert.equal(HOUSE_HELLFIRE.start, '2026-10-31');
    assert.equal(HOUSE_HELLFIRE.end, '');
    assert.deepEqual(HOUSE_HELLFIRE.pages || [], [], 'без списка страниц — значит везде');
    // Счётчик мест на баннере берётся из розыгрыша по этому номеру.
    assert.equal(HOUSE_HELLFIRE.gw, 6);
    assert.equal(safeHref(HOUSE_HELLFIRE.href), '/giveaways#g6');
    const size = { strip: [1200, 300], rail: [320, 1200], dock: [640, 200], popup: [800, 800] };
    for (const slot of HOUSE_HELLFIRE.slots) {
        const cre = PROMO.creativeFor(HOUSE_HELLFIRE, slot);
        assert.ok(cre, `у слота ${slot} должен быть макет`);
        assert.ok(cre.src.startsWith('/assets/promo/hellfire-prizes-'), 'макеты лежат в репозитории');
        assert.deepEqual([cre.w, cre.h], size[slot], `размер макета ${slot}`);
    }
    assert.ok(HOUSE_HELLFIRE.textKey && HOUSE_HELLFIRE.ctaKey);
    assert.equal(PROMO.dockTextKey(HOUSE_HELLFIRE), 'promo.hellfireGiveawayDockText');
    assert.equal(HOUSE_HELLFIRE.popup.maxPerWeek, 7);
    for (const other of [HOUSE_TG, HOUSE_SLOT, HOUSE_GIVEAWAY, HOUSE_HALLOWEEN, HOUSE_CHANNEL, PLAYEROK, STARVELL]) {
        assert.notEqual(HOUSE_HELLFIRE.id, other.id);
    }
});

test('Hellfire takes every slot on every page, Playerok and paid campaigns included', () => {
    for (const page of ['tierlist', 'calc', 'news', 'trading', 'stock', 'giveaways', undefined]) {
        for (const slot of SLOTS) {
            assert.equal(houseFor(slot, HELLFIRE_RUN, page).id, HOUSE_HELLFIRE.id, `${page} / ${slot}`);
            assert.deepEqual(eligible(PAID_ALL, slot, HELLFIRE_RUN, page), [HOUSE_HELLFIRE], `${page} / ${slot}`);
        }
        assert.equal(popupPick(PAID_ALL, {}, HELLFIRE_RUN, 0, page).id, HOUSE_HELLFIRE.id, `${page} / popup`);
    }
});

test('Hellfire starts on 31 October by Moscow time', () => {
    const first = dayBoundsMsk('2026-10-31');
    for (const slot of SLOTS) {
        assert.equal(houseFor(slot, first.startMs - 1, 'calc').id, PLAYEROK.id, `30 октября ещё Playerok: ${slot}`);
        assert.equal(houseFor(slot, first.startMs, 'calc').id, HOUSE_HELLFIRE.id, `31 октября уже Hellfire: ${slot}`);
    }
    assert.equal(houseFor('rail', first.startMs - 1, 'news').id, HOUSE_HALLOWEEN.id);
});

test('Hellfire drops out with one flag and gives the slots back', () => {
    HOUSE_HELLFIRE.enabled = false;
    try {
        assert.equal(houseFor('rail', HELLFIRE_RUN, 'calc').id, PLAYEROK.id);
        assert.equal(houseFor('rail', HELLFIRE_RUN, 'news').id, HOUSE_HALLOWEEN.id);
        assert.deepEqual(eligible(PAID_ALL, 'rail', HELLFIRE_RUN, 'news').map(c => c.id), ['paid']);
    } finally {
        HOUSE_HELLFIRE.enabled = true;
    }
});

// ------------------------------------------------ houseFor / HOUSE_CHANNEL

// Телеграм-канал «BLOX FRUITS: Новости, Обновления, Находки» стоял во всех
// свободных местах, где нет Playerok и Starvell. Списка страниц у него нет:
// свои страницы рекламодатели забирают раньше, чем очередь доходит до канала.
// С 28 октября канал снят: места, где нет Playerok, отданы кампаниям из
// админки. Код и макеты оставлены — канал можно вернуть одной датой.

test('HOUSE_CHANNEL ships a creative for every slot', () => {
    assert.deepEqual(HOUSE_CHANNEL.slots, ['strip', 'rail', 'dock', 'popup']);
    assert.equal(HOUSE_CHANNEL.enabled, true);
    assert.equal(HOUSE_CHANNEL.end, '2026-10-27');
    assert.equal(HOUSE_CHANNEL.pages, undefined);
    assert.equal(safeHref(HOUSE_CHANNEL.href), 'https://t.me/+VQVMx_Imrus1Zjhi');
    const size = { strip: [1200, 300], rail: [320, 1200], dock: [640, 200], popup: [800, 800] };
    for (const slot of SLOTS) {
        const cre = PROMO.creativeFor(HOUSE_CHANNEL, slot);
        assert.ok(cre, `у слота ${slot} должен быть макет`);
        assert.ok(cre.src.startsWith('/assets/promo/channel-'),
            'макеты лежат в репозитории: объявление обязано работать на чистой установке');
        // Макет ровно в размер слота: бокс режет лишнее через object-fit: cover.
        assert.deepEqual([cre.w, cre.h], size[slot], `размер макета ${slot}`);
    }
    assert.ok(HOUSE_CHANNEL.textKey && HOUSE_CHANNEL.ctaKey);
    assert.equal(HOUSE_CHANNEL.popup.capHours, 24);
    assert.ok(HOUSE_CHANNEL.popup.maxPerWeek >= 7);
    assert.equal(HOUSE_CHANNEL.erid, '');
    for (const other of [HOUSE_TG, HOUSE_SLOT, HOUSE_GIVEAWAY, PLAYEROK, STARVELL]) {
        assert.notEqual(HOUSE_CHANNEL.id, other.id);
    }
});

test('houseFor gives the channel every free slot on every page without an advertiser', () => {
    for (const page of [undefined, 'news', 'stock']) {
        for (const slot of SLOTS) {
            assert.equal(houseFor(slot, CHANNEL_RUN, page).id, HOUSE_CHANNEL.id, `${page} / ${slot}`);
        }
        assert.equal(popupPick({}, {}, CHANNEL_RUN, 0, page).id, HOUSE_CHANNEL.id, String(page));
    }
});

test('houseFor falls back to the placeholder and the channel ad once it is off', () => {
    HOUSE_CHANNEL.enabled = false;
    try {
        assert.equal(houseFor('strip', CHANNEL_RUN).id, HOUSE_SLOT.id);
        assert.equal(houseFor('rail', CHANNEL_RUN).id, HOUSE_SLOT.id);
        assert.equal(houseFor('dock', CHANNEL_RUN).id, HOUSE_SLOT.id);
        // У заглушки окна нет намеренно — там объявление о канале.
        assert.equal(houseFor('popup', CHANNEL_RUN).id, HOUSE_TG.id);
    } finally {
        HOUSE_CHANNEL.enabled = true;
    }
});

test('с 28 октября канал больше нигде не стоит', () => {
    const last = dayBoundsMsk('2026-10-27');
    for (const page of [undefined, 'news', 'trading', 'stock']) {
        for (const slot of SLOTS) {
            assert.equal(houseFor(slot, last.endMs, page).id, HOUSE_CHANNEL.id, `27 октября ещё канал: ${page} / ${slot}`);
            assert.notEqual(houseFor(slot, last.endMs + 1, page).id, HOUSE_CHANNEL.id, `28 октября уже нет: ${page} / ${slot}`);
        }
    }
    const after = last.endMs + DAY;
    assert.equal(houseFor('strip', after, 'news').id, HOUSE_SLOT.id);
    assert.equal(houseFor('popup', after, 'news').id, HOUSE_TG.id);
});

// Кампания «Розыгрыш кицуне» из админки размечена на новости, трейдинг и
// сток — все страницы без Playerok. Пока она в своих датах, ничего из кода
// там не показывается, окно тоже.
test('кампания из админки занимает все места без Playerok', () => {
    const after = dayBoundsMsk('2026-10-28').startMs + 12 * HOUR;
    const doc = { campaigns: [{
        id: 'c_admin', slots: ['strip', 'rail', 'dock', 'popup'], pages: ['news', 'trading', 'stock'],
        href: 'https://maknemy.com/giveaways',
        creatives: {
            strip: { src: '/images/s.jpg', w: 1200, h: 300 }, rail: { src: '/images/r.jpg', w: 300, h: 1200 },
            dock: { src: '/images/d.jpg', w: 640, h: 200 }, popup: { src: '/images/p.jpg', w: 900, h: 900 }
        }
    }] };
    for (const page of ['news', 'trading', 'stock']) {
        for (const slot of SLOTS) {
            assert.deepEqual(eligible(doc, slot, after, page).map(c => c.id), ['c_admin'], `${page} / ${slot}`);
        }
        assert.equal(popupPick(doc, {}, after, 0, page).id, 'c_admin', page);
        const seen = recordPopupShown({}, 'c_admin', after);
        assert.equal(popupPick(doc, seen, after + HOUR, 0, page), null, `${page}: окно на лимите молчит`);
    }
    for (const page of ['tierlist', 'calc']) {
        for (const slot of SLOTS) {
            assert.deepEqual(eligible(doc, slot, after, page), [PLAYEROK], `${page} / ${slot}`);
        }
    }
});

test('a paid campaign still beats the channel in the popup', () => {
    const doc = { campaigns: [{
        id: 'c_paid', slots: ['popup'], href: 'https://shop.example/',
        creatives: { popup: { src: '/images/p.webp', w: 800, h: 800 } }
    }] };
    assert.equal(popupPick(doc, {}, CHANNEL_RUN, 0.5).id, 'c_paid');
});

// -------------------------------------------------------- migrateLegacyAd

test('migrateLegacyAd returns null for the untouched default ad', () => {
    assert.equal(migrateLegacyAd({ text: '', image: '', link: '' }), null);
    assert.equal(migrateLegacyAd({}), null);
    assert.equal(migrateLegacyAd(null), null);
});

test('migrateLegacyAd converts the old single banner into a strip campaign', () => {
    const c = migrateLegacyAd({ text: 'МЕСТО ДЛЯ ВАШЕЙ РЕКЛАМЫ', image: '/images/abc.webp', link: 't.me/mksvtnc' });
    assert.equal(c.id, 'c_legacy');
    assert.equal(c.text, 'МЕСТО ДЛЯ ВАШЕЙ РЕКЛАМЫ');
    assert.equal(c.href, 'https://t.me/mksvtnc');
    assert.deepEqual(c.slots, ['strip']);
    assert.equal(c.creatives.strip.src, '/images/abc.webp');
    assert.equal(c.enabled, true);
});

test('migrateLegacyAd handles a text-only banner with no image', () => {
    const c = migrateLegacyAd({ text: 'только текст', image: '', link: '' });
    assert.deepEqual(c.slots, []);
    assert.deepEqual(c.creatives, {});
    assert.equal(c.text, 'только текст');
});
// ============================================================================
//  Привязка кампании к странице
// ============================================================================

test('PAGES перечисляет пять страниц с рекламными местами', () => {
    assert.deepEqual(PAGES, ['tierlist', 'news', 'calc', 'trading', 'stock']);
});

test('onPage: кампания без списка страниц идёт везде', () => {
    const c = camp({ pages: [] });
    for (const page of PAGES) {
        assert.equal(onPage(c, page), true, `страница ${page}`);
    }
    // И без указания страницы тоже: так ведут себя все кампании до этой правки.
    assert.equal(onPage(c, undefined), true);
});

test('onPage: кампания со списком идёт только на своих страницах', () => {
    const c = camp({ pages: ['tierlist'] });
    assert.equal(onPage(c, 'tierlist'), true);
    assert.equal(onPage(c, 'news'), false);
    assert.equal(onPage(c, 'calc'), false);
});

// Отбор закрытый, а не открытый: вызывающий, который забыл передать страницу,
// не должен разливать таргетированную кампанию по всему сайту.
test('onPage: без страницы таргетированная кампания не показывается', () => {
    const c = camp({ pages: ['tierlist'] });
    assert.equal(onPage(c, undefined), false);
    assert.equal(onPage(c, ''), false);
    assert.equal(onPage(c, 'unknown-page'), false);
});

test('normalizeDoc чистит список страниц так же, как список слотов', () => {
    const c = camp({ pages: ['tierlist', 'tierlist', 'news', 'moon', '', 42] });
    assert.deepEqual(c.pages, ['tierlist', 'news']);
    // Поле необязательное: без него список пустой, то есть «везде».
    assert.deepEqual(camp({}).pages, []);
});

test('eligible отсекает купленную кампанию на чужой странице', () => {
    const now = QUIET;
    const doc = {
        campaigns: [{
            id: 'paid-news', enabled: true, weight: 1, href: 'https://shop.example/',
            pages: ['news'], slots: ['rail'],
            creatives: { rail: { src: '/images/r.webp', w: 320, h: 1200 } }
        }]
    };
    assert.deepEqual(eligible(doc, 'rail', now, 'news').map(c => c.id), ['paid-news']);
    assert.deepEqual(eligible(doc, 'rail', now, 'stock'), []);
    // Без страницы кампания с таргетингом тоже не выбирается.
    assert.deepEqual(eligible(doc, 'rail', now), []);
});

// Ради этого в панели и появились галочки страниц: у каждой страницы своя
// реклама, а кампания без списка закрывает только те, где своей нет.
test('у каждой страницы своя кампания из админки', () => {
    const now = Date.parse('2026-09-15T12:00:00Z');
    const rail = { rail: { src: '/images/r.webp', w: 320, h: 1200 } };
    const doc = {
        campaigns: [
            { id: 'tl', enabled: true, href: 'https://a.example/', pages: ['tierlist'], slots: ['rail'], creatives: rail },
            { id: 'nw', enabled: true, href: 'https://b.example/', pages: ['news', 'stock'], slots: ['rail'], creatives: rail },
            { id: 'tr', enabled: true, href: 'https://c.example/', pages: ['trading'], slots: ['rail'], creatives: rail },
            { id: 'all', enabled: true, href: 'https://d.example/', slots: ['rail'], creatives: rail }
        ]
    };
    const ids = page => eligible(doc, 'rail', now, page).map(c => c.id);
    assert.deepEqual(ids('tierlist'), ['tl', 'all']);
    assert.deepEqual(ids('news'), ['nw', 'all']);
    assert.deepEqual(ids('stock'), ['nw', 'all']);
    assert.deepEqual(ids('trading'), ['tr', 'all']);
    assert.deepEqual(ids('calc'), ['all']);
    // С 19 октября калькулятор и тирлист у Playerok, трейдинг у Starvell,
    // остальные страницы как были.
    const run = Date.parse('2026-10-20T12:00:00Z');
    assert.deepEqual(eligible(doc, 'rail', run, 'tierlist'), [PLAYEROK]);
    assert.deepEqual(eligible(doc, 'rail', run, 'trading'), [STARVELL]);
    assert.deepEqual(eligible(doc, 'rail', run, 'calc'), [PLAYEROK]);
    assert.deepEqual(eligible(doc, 'rail', run, 'news').map(c => c.id), ['nw', 'all']);
});

// ============================================================================
//  Playerok
// ============================================================================

// Второе размещение Playerok идёт с 3 октября 2026 года, без даты конца. Оно
// занимает калькулятор ("calc") и тирлист ("tierlist"). Трейдинг (лента и
// создание объявления) с 19 октября у Starvell: тирлист и трейдинг снова
// поменялись рекламой. Сток объявляет свою страницу и сюда не входит.
const PLAYEROK_RUN = Date.parse('2026-10-05T12:00:00Z');

// Кампания из админки без списка страниц идёт на всех страницах во всех местах.
const PAID_EVERYWHERE = {
    campaigns: [{
        id: 'paid', enabled: true, weight: 1, href: 'https://t.me/example',
        slots: ['strip', 'rail', 'dock', 'popup'],
        creatives: {
            strip: { src: '/images/s.webp', w: 1200, h: 300 },
            rail: { src: '/images/r.webp', w: 320, h: 1200 },
            dock: { src: '/images/d.webp', w: 640, h: 200 },
            popup: { src: '/images/p.webp', w: 800, h: 800 }
        }
    }]
};

test('PLAYEROK занимает все четыре места калькулятора и тирлиста', () => {
    assert.deepEqual(PLAYEROK.slots, ['strip', 'rail', 'dock', 'popup']);
    assert.deepEqual(PLAYEROK.pages, ['tierlist', 'calc']);
    assert.equal(PLAYEROK.enabled, true);
    assert.equal(PLAYEROK.start, '2026-10-03');
    // С 31 октября его места закрывал розыгрыш Hellfire, с 19 ноября кампания
    // закрыта датой: иначе после паузы розыгрыша Playerok вылез бы на калькуляторе.
    assert.equal(PLAYEROK.end, '2026-11-18');
    assert.equal(safeHref(PLAYEROK.href), 'https://bit.ly/maknemy0310');
    assert.equal(PLAYEROK.advertiser, 'Playerok');
    for (const slot of SLOTS) {
        const cre = PROMO.creativeFor(PLAYEROK, slot);
        assert.ok(cre, `у слота ${slot} должен быть макет`);
        assert.ok(cre.src.startsWith('/assets/promo/playerok-'),
            'макеты лежат в репозитории рядом с остальными');
    }
    // Текст окна — ключи словаря: интерфейс двуязычный, макет русский.
    assert.ok(PLAYEROK.textKey && PLAYEROK.ctaKey);
    // Чужую кампанию ограничиваем сильнее своей: три показа в неделю, не семь.
    assert.equal(PLAYEROK.popup.maxPerWeek, 3);
    // Новое размещение — новый id: свой счётчик показов окна и своя цель
    // promo_click в статистике, сентябрьские цифры с октябрьскими не смешиваются.
    assert.notEqual(PLAYEROK.id, 'playerok-2026-09');
    for (const other of [HOUSE_TG, HOUSE_SLOT, HOUSE_GIVEAWAY, HOUSE_CHANNEL, STARVELL]) {
        assert.notEqual(PLAYEROK.id, other.id);
    }
});

test('houseFor отдаёт Playerok все места калькулятора и тирлиста', () => {
    for (const page of ['calc', 'tierlist']) {
        for (const slot of SLOTS) {
            assert.equal(houseFor(slot, PLAYEROK_RUN, page).id, PLAYEROK.id, `${page} / ${slot}`);
        }
        assert.equal(popupPick({}, {}, PLAYEROK_RUN, 0, page).id, PLAYEROK.id, page);
    }
});

test('трейдинг, новости и сток остаются без Playerok', () => {
    for (const page of ['trading', 'news', 'stock']) {
        for (const slot of SLOTS) {
            assert.equal(houseFor(slot, PLAYEROK_RUN, page).id, HOUSE_CHANNEL.id, `${page} / ${slot}`);
            assert.deepEqual(eligible(PAID_EVERYWHERE, slot, PLAYEROK_RUN, page).map(c => c.id), ['paid'],
                `${page} / ${slot}: купленная кампания на месте`);
        }
        assert.equal(popupPick({}, {}, PLAYEROK_RUN, 0, page).id, HOUSE_CHANNEL.id, page);
    }
});

test('Playerok начинается 3 октября по Москве', () => {
    const first = dayBoundsMsk('2026-10-03');
    for (const slot of SLOTS) {
        assert.equal(houseFor(slot, first.startMs - 1, 'calc').id, HOUSE_GIVEAWAY.id, `2 октября ещё розыгрыш: ${slot}`);
        assert.equal(houseFor(slot, first.startMs, 'calc').id, PLAYEROK.id, `3 октября уже Playerok: ${slot}`);
    }
});

test('на своих страницах Playerok перебивает кампанию из админки', () => {
    for (const page of ['calc', 'tierlist']) {
        for (const slot of SLOTS) {
            assert.deepEqual(eligible(PAID_EVERYWHERE, slot, PLAYEROK_RUN, page), [PLAYEROK], `${page} / ${slot}`);
        }
    }
    assert.equal(popupPick(PAID_EVERYWHERE, {}, PLAYEROK_RUN, 0, 'calc').id, PLAYEROK.id);
    assert.equal(popupPick(PAID_EVERYWHERE, {}, PLAYEROK_RUN, 0, 'tierlist').id, PLAYEROK.id);
    assert.equal(popupPick(PAID_EVERYWHERE, {}, PLAYEROK_RUN, 0, 'trading').id, 'paid');
});

// Исчерпанный лимит окна Playerok не открывает место чужому окну: на его
// страницах окно просто молчит до следующего разрешённого показа.
test('окно Playerok на лимите не уступает окну кампании из админки', () => {
    const seen = PROMO.recordPopupShown({}, PLAYEROK.id, PLAYEROK_RUN - HOUR);
    assert.equal(popupPick(PAID_EVERYWHERE, seen, PLAYEROK_RUN, 0, 'calc'), null);
});

// Админка показывает долю показов без страницы. Таргетированный Playerok туда
// попадать не должен, иначе предпросмотр врал бы про купленные места.
test('без страницы Playerok не выбирается', () => {
    assert.deepEqual(eligible(PAID_EVERYWHERE, 'rail', PLAYEROK_RUN).map(c => c.id), ['paid']);
});

test('выключенный Playerok возвращает место кампании из админки', () => {
    PLAYEROK.enabled = false;
    try {
        assert.deepEqual(eligible(PAID_EVERYWHERE, 'rail', PLAYEROK_RUN, 'calc').map(c => c.id), ['paid']);
        assert.equal(houseFor('rail', PLAYEROK_RUN, 'calc').id, HOUSE_CHANNEL.id);
    } finally {
        PLAYEROK.enabled = true;
    }
});

// ============================================================================
//  Starvell
// ============================================================================

// Starvell с 18 по 25 октября 2026 года. Первый день стоял на
// тирлисте, с 19 октября занимает трейдинг ("trading") — место, с которого
// Playerok ушёл на тирлист.
const STARVELL_RUN = Date.parse('2026-10-20T12:00:00Z');

test('STARVELL занимает все четыре места трейдинга', () => {
    assert.deepEqual(STARVELL.slots, ['strip', 'rail', 'dock', 'popup']);
    assert.deepEqual(STARVELL.pages, ['trading']);
    assert.equal(STARVELL.enabled, true);
    assert.equal(STARVELL.start, '2026-10-18');
    assert.equal(STARVELL.end, '2026-10-25');
    assert.equal(safeHref(STARVELL.href), 'https://starvell.com/lead/045fa3/roblox/blox-fruits');
    assert.equal(STARVELL.advertiser, 'Starvell');
    // Борт 300×1200 как прислали: бокс борта сам берёт пропорции (fitBox).
    const size = { strip: [1200, 300], rail: [300, 1200], dock: [640, 200], popup: [800, 800] };
    for (const key of SLOTS) {
        const cre = PROMO.creativeFor(STARVELL, key);
        assert.ok(cre, `у ${key} должен быть макет`);
        assert.ok(cre.src.startsWith('/assets/promo/starvell-'),
            'макеты лежат в репозитории рядом с остальными');
        assert.deepEqual([cre.w, cre.h], size[key], `размер макета ${key}`);
    }
    // Свёрнутая полоса как у Playerok: уменьшенный dock и строка текста.
    // Картинка «Mobile mini» 810×224 на высоте 48 px нечитаема.
    assert.equal(PROMO.creativeFor(STARVELL, 'dockMini'), null);
    assert.equal(PROMO.dockTextKey(STARVELL), 'promo.starvellDockText');
    assert.ok(STARVELL.textKey && STARVELL.ctaKey);
    assert.equal(STARVELL.popup.maxPerWeek, 3);
    assert.equal(STARVELL.erid, '');
    for (const other of [HOUSE_TG, HOUSE_SLOT, HOUSE_GIVEAWAY, HOUSE_CHANNEL]) {
        assert.notEqual(STARVELL.id, other.id);
    }
});

test('текст окна Starvell переведён на оба языка', () => {
    const I18N = require('../public_html/js/i18n.js');
    for (const lang of ['ru', 'en']) {
        for (const key of [STARVELL.textKey, STARVELL.ctaKey, 'promo.starvellDockText']) {
            const s = I18N.t(key, lang);
            assert.ok(s && s !== key, `${lang}: ${key}`);
        }
    }
    assert.equal(I18N.t('promo.starvellDockText', 'ru'), 'Выбери свой следующий апгрейд');
});

test('houseFor отдаёт Starvell все места трейдинга', () => {
    for (const slot of SLOTS) {
        assert.equal(houseFor(slot, STARVELL_RUN, 'trading').id, STARVELL.id, slot);
    }
    assert.equal(popupPick({}, {}, STARVELL_RUN, 0, 'trading').id, STARVELL.id);
});

test('Starvell не выходит за трейдинг', () => {
    for (const slot of SLOTS) {
        for (const page of ['calc', 'tierlist']) {
            assert.equal(houseFor(slot, STARVELL_RUN, page).id, PLAYEROK.id, `${page} / ${slot}`);
        }
        for (const page of [undefined, 'news', 'stock']) {
            assert.equal(houseFor(slot, STARVELL_RUN, page).id, HOUSE_CHANNEL.id, `${page} / ${slot}`);
        }
    }
    assert.deepEqual(eligible(PAID_EVERYWHERE, 'rail', STARVELL_RUN).map(c => c.id), ['paid'], 'без страницы');
});

test('Starvell начинается 18 октября по Москве', () => {
    const first = dayBoundsMsk('2026-10-18');
    for (const slot of SLOTS) {
        assert.equal(houseFor(slot, first.startMs - 1, 'trading').id, HOUSE_CHANNEL.id, `17 октября ещё канал: ${slot}`);
        assert.equal(houseFor(slot, first.startMs, 'trading').id, STARVELL.id, `18 октября уже Starvell: ${slot}`);
    }
});

test('Starvell снят с 26 октября по Москве: трейдинг снова у канала и админки', () => {
    const last = dayBoundsMsk('2026-10-25');
    for (const slot of SLOTS) {
        assert.equal(houseFor(slot, last.endMs, 'trading').id, STARVELL.id, `25 октября ещё Starvell: ${slot}`);
        assert.equal(houseFor(slot, last.endMs + 1, 'trading').id, HOUSE_CHANNEL.id, `26 октября уже канал: ${slot}`);
        assert.deepEqual(eligible(PAID_EVERYWHERE, slot, last.endMs + 1, 'trading').map(c => c.id), ['paid'], slot);
    }
    assert.equal(PROMO.bookedOn('strip', last.endMs + 1, 'trading'), null);
});

test('на трейдинге Starvell перебивает кампанию из админки', () => {
    for (const slot of SLOTS) {
        assert.deepEqual(eligible(PAID_EVERYWHERE, slot, STARVELL_RUN, 'trading'), [STARVELL], slot);
    }
    assert.equal(popupPick(PAID_EVERYWHERE, {}, STARVELL_RUN, 0, 'trading').id, STARVELL.id);
    assert.equal(PROMO.bookedOn('strip', STARVELL_RUN, 'news'), null);
    assert.equal(PROMO.bookedOn('strip', STARVELL_RUN, 'trading'), STARVELL);
    assert.equal(PROMO.bookedOn('strip', STARVELL_RUN, 'tierlist'), PLAYEROK);
});

test('выключенный Starvell возвращает место кампании из админки', () => {
    STARVELL.enabled = false;
    try {
        assert.deepEqual(eligible(PAID_EVERYWHERE, 'rail', STARVELL_RUN, 'trading').map(c => c.id), ['paid']);
        assert.equal(houseFor('rail', STARVELL_RUN, 'trading').id, HOUSE_CHANNEL.id);
    } finally {
        STARVELL.enabled = true;
    }
});

// ============================================================================
//  Kupa.gg
// ============================================================================

// Kupa.gg с 16 ноября 2026 года занимает тирлист, и владелец поставил её
// впереди розыгрыша Hellfire: тот остаётся на остальных страницах.
const KUPA_RUN = Date.parse('2026-11-20T12:00:00Z');

test('KUPA занимает все четыре места тирлиста', () => {
    assert.deepEqual(KUPA.slots, ['strip', 'rail', 'dock', 'popup']);
    assert.deepEqual(KUPA.pages, ['tierlist']);
    assert.equal(KUPA.enabled, true);
    assert.equal(KUPA.start, '2026-11-16');
    assert.equal(KUPA.end, '');
    assert.equal(safeHref(KUPA.href), 'https://kupa.gg/cc/bf');
    assert.equal(KUPA.advertiser, 'Kupa.gg');
    const size = { strip: [1200, 300], rail: [300, 1200], dock: [640, 200], popup: [800, 800], dockMini: [374, 47] };
    for (const key of Object.keys(size)) {
        const cre = PROMO.creativeFor(KUPA, key);
        assert.ok(cre, `у ${key} должен быть макет`);
        assert.ok(cre.src.startsWith('/assets/promo/kupa-'),
            'макеты лежат в репозитории рядом с остальными');
        assert.deepEqual([cre.w, cre.h], size[key], `размер макета ${key}`);
        assert.equal(cre.anim, false, key);
    }
    assert.ok(KUPA.textKey && KUPA.ctaKey);
    assert.equal(KUPA.popup.maxPerWeek, 3);
    assert.equal(KUPA.erid, '');
    for (const other of [HOUSE_TG, HOUSE_SLOT, HOUSE_GIVEAWAY, HOUSE_HALLOWEEN, HOUSE_HELLFIRE,
        HOUSE_CHANNEL, PLAYEROK, STARVELL]) {
        assert.notEqual(KUPA.id, other.id);
    }
});

test('макеты Kupa лежат в assets/promo', () => {
    const fs = require('node:fs');
    for (const key of PROMO.CREATIVE_KEYS) {
        const cre = PROMO.creativeFor(KUPA, key);
        const file = new URL('../public_html' + cre.src, import.meta.url);
        assert.ok(fs.existsSync(file), cre.src);
    }
});

test('текст Kupa переведён на все языки', () => {
    const I18N = require('../public_html/js/i18n.js');
    for (const lang of I18N.supported()) {
        for (const key of [KUPA.textKey, KUPA.ctaKey]) {
            const s = I18N.t(key, lang);
            assert.ok(s && s !== key, `${lang}: ${key}`);
        }
    }
    assert.equal(I18N.t(KUPA.ctaKey, 'ru'), 'Купить');
});

test('на тирлисте Kupa перебивает розыгрыш, Playerok и кампанию из админки', () => {
    for (const slot of SLOTS) {
        assert.equal(houseFor(slot, KUPA_RUN, 'tierlist').id, KUPA.id, slot);
        assert.deepEqual(eligible(PAID_EVERYWHERE, slot, KUPA_RUN, 'tierlist'), [KUPA], slot);
    }
    assert.equal(popupPick({}, {}, KUPA_RUN, 0, 'tierlist').id, KUPA.id);
    assert.equal(popupPick(PAID_EVERYWHERE, {}, KUPA_RUN, 0, 'tierlist').id, KUPA.id);
    assert.equal(PROMO.bookedOn('strip', KUPA_RUN, 'tierlist'), KUPA);
});

test('Kupa не выходит за тирлист: до 19 ноября остальные страницы у розыгрыша Hellfire', () => {
    const before = Date.parse('2026-11-17T12:00:00Z');
    for (const slot of SLOTS) {
        for (const page of ['news', 'calc', 'trading', 'stock']) {
            assert.equal(houseFor(slot, before, page).id, HOUSE_HELLFIRE.id, `${page} / ${slot}`);
            const now = houseFor(slot, KUPA_RUN, page);
            assert.notEqual(now && now.id, KUPA.id, `${page} / ${slot}`);
        }
    }
    assert.notEqual(houseFor('rail', KUPA_RUN).id, KUPA.id, 'без страницы (предпросмотр админки)');
});

test('Kupa начинается 16 ноября по Москве', () => {
    const first = dayBoundsMsk('2026-11-16');
    for (const slot of SLOTS) {
        assert.equal(houseFor(slot, first.startMs - 1, 'tierlist').id, HOUSE_HELLFIRE.id, `15 ноября ещё розыгрыш: ${slot}`);
        assert.equal(houseFor(slot, first.startMs, 'tierlist').id, KUPA.id, `16 ноября уже Kupa: ${slot}`);
    }
});

test('выключенный Kupa возвращает тирлист розыгрышу', () => {
    KUPA.enabled = false;
    try {
        assert.equal(houseFor('rail', KUPA_RUN, 'tierlist').id, HOUSE_HELLFIRE.id);
    } finally {
        KUPA.enabled = true;
    }
});

// ============================================================================
//  Пауза своих кампаний и курс по трейдам
// ============================================================================

// С 19 ноября 2026 года, пока рекламу не купили, владелец убрал со всех
// страниц, кроме тирлиста, борта, нижнюю полосу и всплывающее окно. Места
// посередине страницы (полоса калькулятора, середина стока, ленты новостей и
// трейдинга) отданы курсу по трейдам. Тирлист не тронут: там Kupa.
// Проданная реклама (кампания из админки или бронь с advertiser) идёт
// впереди курса и паузы.

const { HOUSE_COURSE, HOUSE_PAUSE, pausedOn } = PROMO;
const PAUSE_RUN = Date.parse('2026-11-20T12:00:00Z');
const PAUSED_PAGES = ['news', 'calc', 'trading', 'stock', 'giveaways'];

test('HOUSE_COURSE — одна полоса из репозитория, ведёт на пост в Telegram', () => {
    assert.deepEqual(HOUSE_COURSE.slots, ['strip']);
    assert.equal(HOUSE_COURSE.enabled, true);
    assert.equal(HOUSE_COURSE.start, '2026-11-19');
    assert.equal(HOUSE_COURSE.end, '');
    assert.equal(HOUSE_COURSE.advertiser, '');
    assert.deepEqual(HOUSE_COURSE.pages, ['news', 'calc', 'trading', 'stock']);
    assert.equal(safeHref(HOUSE_COURSE.href), 'https://t.me/Nexustierlist/1403');
    const cre = PROMO.creativeFor(HOUSE_COURSE, 'strip');
    assert.equal(cre.src, '/assets/promo/trade-course-strip.webp');
    assert.deepEqual([cre.w, cre.h], [1200, 300]);
    const fs = require('node:fs');
    assert.ok(fs.existsSync(new URL('../public_html' + cre.src, import.meta.url)), cre.src);
    for (const key of ['rail', 'dock', 'dockMini', 'popup']) {
        assert.equal(PROMO.creativeFor(HOUSE_COURSE, key), null, key);
    }
    for (const other of [HOUSE_TG, HOUSE_SLOT, HOUSE_GIVEAWAY, HOUSE_HALLOWEEN, HOUSE_HELLFIRE,
        HOUSE_CHANNEL, PLAYEROK, STARVELL, KUPA]) {
        assert.notEqual(HOUSE_COURSE.id, other.id);
    }
});

test('текст курса переведён на все языки', () => {
    const I18N = require('../public_html/js/i18n.js');
    for (const lang of I18N.supported()) {
        for (const key of [HOUSE_COURSE.textKey, HOUSE_COURSE.ctaKey]) {
            const s = I18N.t(key, lang);
            assert.ok(s && s !== key, `${lang}: ${key}`);
        }
    }
    assert.equal(I18N.t(HOUSE_COURSE.ctaKey, 'ru'), 'Подробнее');
});

test('пауза начинается 19 ноября по Москве и не касается тирлиста', () => {
    assert.equal(HOUSE_PAUSE.end, '');
    const first = dayBoundsMsk('2026-11-19');
    for (const page of PAUSED_PAGES) {
        assert.equal(pausedOn(page, first.startMs - 1), false, `18 ноября ещё нет: ${page}`);
        assert.equal(pausedOn(page, first.startMs), true, `19 ноября уже пауза: ${page}`);
    }
    assert.equal(pausedOn('tierlist', PAUSE_RUN), false);
    assert.equal(pausedOn(undefined, PAUSE_RUN), false, 'предпросмотр админки без страницы');
});

test('на паузе посередине курс, бортов, нижней полосы и окна нет', () => {
    for (const page of PAUSED_PAGES) {
        for (const slot of ['rail', 'dock', 'popup']) {
            assert.equal(houseFor(slot, PAUSE_RUN, page), null, `${page} / ${slot}`);
            assert.deepEqual(eligible({}, slot, PAUSE_RUN, page), [], `${page} / ${slot}`);
        }
        assert.equal(popupPick({}, {}, PAUSE_RUN, 0, page), null, `${page}: окна нет`);
    }
    for (const page of ['news', 'calc', 'trading', 'stock']) {
        assert.equal(houseFor('strip', PAUSE_RUN, page).id, HOUSE_COURSE.id, page);
    }
    assert.equal(houseFor('strip', PAUSE_RUN, 'giveaways'), null, 'на розыгрышах полосы нет');
});

test('тирлист на паузе прежний: всё у Kupa', () => {
    for (const slot of SLOTS) {
        assert.equal(houseFor(slot, PAUSE_RUN, 'tierlist').id, KUPA.id, slot);
    }
    assert.equal(popupPick({}, {}, PAUSE_RUN, 0, 'tierlist').id, KUPA.id);
    KUPA.enabled = false;
    try {
        assert.equal(houseFor('rail', PAUSE_RUN, 'tierlist').id, HOUSE_HELLFIRE.id,
            'без Kupa тирлист снова у розыгрыша, как до паузы');
    } finally {
        KUPA.enabled = true;
    }
});

test('проданная реклама идёт впереди курса и паузы', () => {
    for (const page of ['news', 'calc', 'trading', 'stock']) {
        for (const slot of SLOTS) {
            assert.deepEqual(eligible(PAID_EVERYWHERE, slot, PAUSE_RUN, page).map(c => c.id), ['paid'], `${page} / ${slot}`);
        }
        assert.equal(popupPick(PAID_EVERYWHERE, {}, PAUSE_RUN, 0, page).id, 'paid', page);
    }
    const pages = KUPA.pages;
    KUPA.pages = ['news'];
    try {
        assert.equal(houseFor('rail', PAUSE_RUN, 'news').id, KUPA.id, 'бронь рекламодателя пауза не снимает');
    } finally {
        KUPA.pages = pages;
    }
});

test('idleRails прячет пустые борта только на паузе и возвращает их под рекламу', () => {
    const rail = () => ({ style: { visibility: '' } });
    const a = rail(), b = rail();
    const realNow = Date.now;
    Date.now = () => PAUSE_RUN;
    try {
        assert.equal(PROMO.idleRails('news', [a, b, null], false), true);
        assert.deepEqual([a.style.visibility, b.style.visibility], ['hidden', 'hidden']);
        assert.equal(PROMO.idleRails('news', [a, b], true), false, 'реклама пришла — борта видны');
        assert.deepEqual([a.style.visibility, b.style.visibility], ['', '']);
        const t = rail();
        assert.equal(PROMO.idleRails('tierlist', [t], false), false, 'тирлист не на паузе');
        assert.equal(t.style.visibility, '');
    } finally {
        Date.now = realNow;
    }
    Date.now = () => Date.parse('2026-11-10T12:00:00Z');
    try {
        const c = rail();
        assert.equal(PROMO.idleRails('news', [c], false), false, 'до паузы заглушка стоит как раньше');
        assert.equal(c.style.visibility, '');
    } finally {
        Date.now = realNow;
    }
});

test('конец паузы одной датой возвращает свои кампании', () => {
    const saved = HOUSE_PAUSE.end;
    HOUSE_PAUSE.end = '2026-11-19';
    try {
        assert.equal(houseFor('rail', PAUSE_RUN, 'news').id, HOUSE_HELLFIRE.id);
        assert.equal(houseFor('strip', PAUSE_RUN, 'stock').id, HOUSE_HELLFIRE.id);
    } finally {
        HOUSE_PAUSE.end = saved;
    }
});

// ============================================================================
//  Donatov.net
// ============================================================================

// Donatov.net с 5 декабря 2026 года занимает трейды и новости: все четыре
// места. Это проданная реклама (есть advertiser), поэтому пауза своих
// кампаний её не прячет: борта, нижняя полоса и окно на этих страницах
// возвращаются. Калькулятор, сток и розыгрыши остаются на паузе с курсом.
const { DONATOV } = PROMO;
const DONATOV_RUN = Date.parse('2026-12-10T12:00:00Z');

test('DONATOV занимает все четыре места трейдов и новостей', () => {
    assert.deepEqual(DONATOV.slots, ['strip', 'rail', 'dock', 'popup']);
    assert.deepEqual(DONATOV.pages, ['news', 'trading']);
    assert.equal(DONATOV.enabled, true);
    assert.equal(DONATOV.start, '2026-12-05');
    assert.equal(DONATOV.end, '');
    assert.equal(safeHref(DONATOV.href), 'https://click.donatov.net/maknemy');
    assert.equal(DONATOV.advertiser, 'Donatov.net');
    const size = { strip: [1200, 300], rail: [300, 1200], dock: [640, 200], popup: [800, 800] };
    for (const key of Object.keys(size)) {
        const cre = PROMO.creativeFor(DONATOV, key);
        assert.ok(cre, `у ${key} должен быть макет`);
        assert.ok(cre.src.startsWith('/assets/promo/donatov-'), key);
        assert.deepEqual([cre.w, cre.h], size[key], `размер макета ${key}`);
        assert.equal(cre.anim, false, key);
    }
    assert.equal(PROMO.creativeFor(DONATOV, 'dockMini'), null,
        'мини-макет 810×224 при 48 px не читается — свёрнутая полоса берёт текст');
    assert.equal(PROMO.dockTextKey(DONATOV), 'promo.donatovDockText');
    assert.ok(DONATOV.textKey && DONATOV.ctaKey);
    assert.equal(DONATOV.popup.maxPerWeek, 3);
    assert.equal(DONATOV.erid, '');
    for (const other of [HOUSE_TG, HOUSE_SLOT, HOUSE_GIVEAWAY, HOUSE_HALLOWEEN, HOUSE_HELLFIRE,
        HOUSE_CHANNEL, HOUSE_COURSE, PLAYEROK, STARVELL, KUPA]) {
        assert.notEqual(DONATOV.id, other.id);
    }
});

test('макеты Donatov лежат в assets/promo', () => {
    const fs = require('node:fs');
    for (const key of DONATOV.slots) {
        const cre = PROMO.creativeFor(DONATOV, key);
        assert.ok(fs.existsSync(new URL('../public_html' + cre.src, import.meta.url)), cre.src);
    }
});

test('текст Donatov переведён на все языки', () => {
    const I18N = require('../public_html/js/i18n.js');
    for (const lang of I18N.supported()) {
        for (const key of [DONATOV.textKey, DONATOV.ctaKey, 'promo.donatovDockText']) {
            const s = I18N.t(key, lang);
            assert.ok(s && s !== key, `${lang}: ${key}`);
        }
    }
    assert.equal(I18N.t(DONATOV.ctaKey, 'ru'), 'Пополнить Robux');
});

test('на трейдах и новостях Donatov перебивает паузу, курс и кампанию из админки', () => {
    for (const page of ['news', 'trading']) {
        for (const slot of SLOTS) {
            assert.equal(houseFor(slot, DONATOV_RUN, page).id, DONATOV.id, `${page} / ${slot}`);
            assert.deepEqual(eligible(PAID_EVERYWHERE, slot, DONATOV_RUN, page), [DONATOV], `${page} / ${slot}`);
        }
        assert.equal(popupPick({}, {}, DONATOV_RUN, 0, page).id, DONATOV.id, page);
        assert.equal(popupPick(PAID_EVERYWHERE, {}, DONATOV_RUN, 0, page).id, DONATOV.id, page);
    }
});

test('Donatov не выходит за трейды и новости', () => {
    for (const slot of SLOTS) {
        assert.equal(houseFor(slot, DONATOV_RUN, 'tierlist').id, KUPA.id, `тирлист у Kupa: ${slot}`);
        for (const page of ['calc', 'stock', 'giveaways']) {
            const c = houseFor(slot, DONATOV_RUN, page);
            assert.notEqual(c && c.id, DONATOV.id, `${page} / ${slot}`);
        }
    }
    assert.equal(houseFor('strip', DONATOV_RUN, 'calc').id, HOUSE_COURSE.id, 'калькулятор на паузе с курсом');
    assert.equal(houseFor('rail', DONATOV_RUN, 'stock'), null, 'сток на паузе без бортов');
    const c = houseFor('rail', DONATOV_RUN);
    assert.notEqual(c && c.id, DONATOV.id, 'без страницы (предпросмотр админки)');
});

test('Donatov начинается 5 декабря по Москве', () => {
    const first = dayBoundsMsk('2026-12-05');
    for (const page of ['news', 'trading']) {
        assert.equal(houseFor('strip', first.startMs - 1, page).id, HOUSE_COURSE.id, `4 декабря ещё курс: ${page}`);
        assert.equal(houseFor('rail', first.startMs - 1, page), null, `4 декабря бортов нет: ${page}`);
        for (const slot of SLOTS) {
            assert.equal(houseFor(slot, first.startMs, page).id, DONATOV.id, `5 декабря уже Donatov: ${page} / ${slot}`);
        }
    }
});

test('выключенный Donatov возвращает трейды и новости паузе с курсом', () => {
    DONATOV.enabled = false;
    try {
        for (const page of ['news', 'trading']) {
            assert.equal(houseFor('strip', DONATOV_RUN, page).id, HOUSE_COURSE.id, page);
            assert.equal(houseFor('rail', DONATOV_RUN, page), null, page);
        }
    } finally {
        DONATOV.enabled = true;
    }
});

// ------------------------------------------------ stampFor / штамп «итоги сегодня»

test('штамп розыгрыша виден только в свой день по Москве', () => {
    const b = dayBoundsMsk(HOUSE_GIVEAWAY.stamp.day);
    assert.ok(b, 'день штампа — корректная дата');
    assert.equal(PROMO.stampFor(HOUSE_GIVEAWAY, b.startMs), HOUSE_GIVEAWAY.stamp);
    assert.equal(PROMO.stampFor(HOUSE_GIVEAWAY, b.endMs), HOUSE_GIVEAWAY.stamp);
    assert.equal(PROMO.stampFor(HOUSE_GIVEAWAY, b.startMs - 1), null, 'накануне ещё нет');
    assert.equal(PROMO.stampFor(HOUSE_GIVEAWAY, b.endMs + 1), null, 'назавтра уже нет');
});

test('без штампа или без ключей текста кампания показывается как раньше', () => {
    const now = Date.now();
    assert.equal(PROMO.stampFor(PLAYEROK, now), null);
    assert.equal(PROMO.stampFor(null, now), null);
    assert.equal(PROMO.stampFor({ stamp: { topKey: 'a' } }, now), null);
    assert.equal(PROMO.stampFor({ stamp: { day: '2026-13-40', topKey: 'a', mainKey: 'b' } }, now), null);
    assert.deepEqual(PROMO.stampFor({ stamp: { topKey: 'a', mainKey: 'b' } }, now), { topKey: 'a', mainKey: 'b' });
});

test('stampOn без DOM ничего не делает и не падает', () => {
    const img = { parentNode: {} };
    assert.equal(PROMO.stampOn(img, HOUSE_GIVEAWAY, 'popup', k => k, Date.now()), null);
    assert.equal(PROMO.stampOn(null, HOUSE_GIVEAWAY, 'popup', k => k, Date.now()), null);
});

// Борт принимает пропорции креатива: макет 320×750 в боксе 248×670 иначе
// стоит с тёмными полосами сверху и снизу (жалоба 2026-10-05).
function fakeBox() {
    const props = {}, classes = new Set();
    return {
        props, classes,
        style: {
            setProperty: (k, v) => { props[k] = v; },
            removeProperty: k => { delete props[k]; },
        },
        classList: { toggle: (c, on) => { if (on) classes.add(c); else classes.delete(c); return on; } },
    };
}

test('fitBox ставит борту пропорции креатива', () => {
    const box = fakeBox();
    assert.equal(PROMO.fitBox(box, { src: '/images/a.jpg', w: 320, h: 750 }), true);
    assert.equal(Number(box.props['--ptn-r']), 320 / 750);
    assert.ok(box.classes.has('ptn-fit'));
});

test('fitBox без размеров креатива возвращает борт к размеру макета', () => {
    const box = fakeBox();
    PROMO.fitBox(box, PLAYEROK.creatives.rail);
    assert.equal(Number(box.props['--ptn-r']), 320 / 1200);
    for (const cre of [{ src: '/images/a.jpg', w: 0, h: 0 }, { src: '/images/a.jpg' }, null]) {
        assert.equal(PROMO.fitBox(box, cre), false);
        assert.equal(box.props['--ptn-r'], undefined);
        assert.ok(!box.classes.has('ptn-fit'));
    }
    assert.equal(PROMO.fitBox(null, PLAYEROK.creatives.rail), false);
});

test('текст штампа переведён на оба языка', () => {
    const I18N = require('../public_html/js/i18n.js');
    for (const lang of ['ru', 'en']) {
        for (const key of [HOUSE_GIVEAWAY.stamp.topKey, HOUSE_GIVEAWAY.stamp.mainKey]) {
            const s = I18N.t(key, lang);
            assert.ok(s && s !== key, `${lang}: ${key}`);
        }
    }
});

test('у TG-канала в свёрнутой полосе свой текст, остальные кампании берут общий', () => {
    assert.equal(PROMO.dockTextKey({ id: 'c_muryn4isxftf' }), 'promo.channelDockText');
    assert.equal(PROMO.dockTextKey({ id: 'house-tg-bloxfruits' }), 'promo.channelDockText');
    assert.equal(PROMO.dockTextKey(PLAYEROK), '');
    assert.equal(PROMO.dockTextKey({ id: 'toString' }), '');
    assert.equal(PROMO.dockTextKey(null), '');
});

test('goal() шлёт цель в Метрику и в GA (id → promo_id), без счётчиков молчит', () => {
    const saved = { ym: globalThis.ym, gtag: globalThis.gtag };
    try {
        delete globalThis.ym; delete globalThis.gtag;
        PROMO.goal('promo_click', { id: 'c1' });

        const calls = [];
        globalThis.ym = (...a) => calls.push(['ym', ...a]);
        globalThis.gtag = (...a) => calls.push(['gtag', ...a]);
        PROMO.goal('promo_click', { id: 'c1', slot: 'popup', page: 'calc' });
        assert.deepEqual(calls, [
            ['ym', 111127188, 'reachGoal', 'promo_click', { id: 'c1', slot: 'popup', page: 'calc' }],
            ['gtag', 'event', 'promo_click', { promo_id: 'c1', slot: 'popup', page: 'calc' }]
        ]);

        calls.length = 0;
        globalThis.ym = () => { throw new Error('boom'); };
        PROMO.goal('promo_dock_mini', { id: 'c2' });
        assert.deepEqual(calls, [['gtag', 'event', 'promo_dock_mini', { promo_id: 'c2' }]],
            'упавшая Метрика не мешает GA');

        globalThis.gtag = () => { throw new Error('boom'); };
        PROMO.goal('promo_dock_mini', { id: 'c2' });
    } finally {
        globalThis.ym = saved.ym; globalThis.gtag = saved.gtag;
        if (saved.ym === undefined) delete globalThis.ym;
        if (saved.gtag === undefined) delete globalThis.gtag;
    }
});

test('текст TG-канала для свёрнутой полосы переведён на оба языка', () => {
    const I18N = require('../public_html/js/i18n.js');
    for (const lang of ['ru', 'en']) {
        const s = I18N.t('promo.channelDockText', lang);
        assert.ok(s && s !== 'promo.channelDockText', lang);
    }
    assert.equal(I18N.t('promo.channelDockText', 'ru'), 'Здесь — новости, контент, розыгрыши и обновления проектов по Roblox');
});
