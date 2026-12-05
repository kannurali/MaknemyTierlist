
(function (root) {
  "use strict";

  var SLOTS = ["strip", "rail", "dock", "popup"];

  var CREATIVE_KEYS = SLOTS.concat(["dockMini"]);

  var PAGES = ["tierlist", "news", "calc", "trading", "stock"];

  var MAX_STRIP_SLIDES = 8;

  var MSK_OFFSET_MS = 3 * 60 * 60 * 1000;

  var DAY_MS = 24 * 60 * 60 * 1000;
  var WEEK_MS = 7 * DAY_MS;

  var POPUP_DEFAULTS = { delayMs: 12000, capHours: 24, maxPerWeek: 3 };
  var POPUP_LIMITS = {
    delayMs:    { min: 5000, max: 60000 },
    capHours:   { min: 1,    max: 720 },
    maxPerWeek: { min: 1,    max: 50 }
  };

  var ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

  var ERID_RE = /^[A-Za-z0-9_-]{1,64}$/;
  var DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
  var SAFE_SCHEME = /^(https?:|mailto:|tel:)/i;

  function safeHref(href) {
    var s = String(href == null ? "" : href).trim();

    if (s === "" || /^https?:\/*$/i.test(s)) { return ""; }

    if (/[\s<>"]/.test(s)) { return ""; }

    if (/^[a-z][a-z0-9+.-]*:/i.test(s)) { return SAFE_SCHEME.test(s) ? s : ""; }

    if (s.indexOf("//") === 0) { return "https:" + s; }
    if (s.charAt(0) === "/" || s.charAt(0) === "#") { return s; }
    return "https://" + s.replace(/^\/+/, "");
  }

  function dayBoundsMsk(dateStr) {
    var m = DATE_RE.exec(String(dateStr == null ? "" : dateStr).trim());
    if (!m) { return null; }
    var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) { return null; }
    var utcMidnight = Date.UTC(y, mo - 1, d);
    var probe = new Date(utcMidnight);

    if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== mo - 1 || probe.getUTCDate() !== d) {
      return null;
    }
    var startMs = utcMidnight - MSK_OFFSET_MS;
    return { startMs: startMs, endMs: startMs + DAY_MS - 1 };
  }

  function inWindow(campaign, nowMs) {
    if (!campaign) { return false; }
    var now = Number(nowMs);
    if (!isFinite(now)) { return false; }

    var start = String(campaign.start == null ? "" : campaign.start).trim();
    if (start !== "") {
      var sb = dayBoundsMsk(start);
      if (!sb || now < sb.startMs) { return false; }
    }
    var end = String(campaign.end == null ? "" : campaign.end).trim();
    if (end !== "") {
      var eb = dayBoundsMsk(end);
      if (!eb || now > eb.endMs) { return false; }
    }
    return true;
  }

  function creativeFor(campaign, slot) {
    if (!campaign || !campaign.creatives) { return null; }
    var c = campaign.creatives[slot];
    if (!c || typeof c !== "object") { return null; }
    return String(c.src || "").trim() ? c : null;
  }

  function srcFor(creative, reduced) {
    if (!creative) { return ""; }
    var still = reduced === undefined
      ? !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches)
      : !!reduced;
    return (still && creative.anim && creative.poster) ? creative.poster : creative.src;
  }

  var DOCK_TEXT_KEYS = {
    "c_muryn4isxftf": "promo.channelDockText",
    "house-tg-bloxfruits": "promo.channelDockText",
    "starvell-2026-10": "promo.starvellDockText",
    "donatov-2026-12": "promo.donatovDockText",
    "house-giveaway-halloween-2026": "promo.halloweenGiveawayDockText",
    "house-giveaway-hellfire-2026": "promo.hellfireGiveawayDockText"
  };

  function dockTextKey(campaign) {
    var id = campaign && campaign.id;
    return id && Object.prototype.hasOwnProperty.call(DOCK_TEXT_KEYS, id) ? DOCK_TEXT_KEYS[id] : "";
  }

  function stampFor(campaign, nowMs) {
    var s = campaign && campaign.stamp;
    if (!s || typeof s !== "object" || !s.topKey || !s.mainKey) { return null; }
    var now = Number(nowMs);
    if (!isFinite(now)) { return null; }
    var day = String(s.day == null ? "" : s.day).trim();
    if (day !== "") {
      var b = dayBoundsMsk(day);
      if (!b || now < b.startMs || now > b.endMs) { return null; }
    }
    return s;
  }

  function stampOn(img, campaign, slot, t, nowMs) {
    var doc = root.document;
    var host = img && img.parentNode;
    if (!doc || !host) { return null; }
    var hosted = !!(host.classList && host.classList.contains("ptn-stamp-host"));
    if (hosted) {
      var old = host.querySelector(".ptn-stamp");
      if (old) { host.removeChild(old); }
    }
    var now = isFinite(Number(nowMs)) ? Number(nowMs) : Date.now();
    var s = stampFor(campaign, now);
    var gw = gwFor(campaign);
    var cre = creativeFor(campaign, slot);
    if ((!s && !gw) || !cre) { return null; }
    if (!hosted) {
      var wrap = doc.createElement("span");
      wrap.className = "ptn-stamp-host";
      host.insertBefore(wrap, img);
      wrap.appendChild(img);
      host = wrap;
    }
    var layer = doc.createElement("span");
    layer.className = "ptn-stamp";
    var fit = doc.createElement("span");
    fit.className = "ptn-stamp-fit";
    var w = Number(cre.w), h = Number(cre.h);
    fit.style.setProperty("--ptn-r", String(w > 0 && h > 0 ? w / h : 1));
    if (s) {
      var mark = doc.createElement("span");
      mark.className = "ptn-stamp-mark ptn-stamp-" + slot;
      [["small", s.topKey], ["b", s.mainKey]].forEach(function (p) {
        var line = doc.createElement(p[0]);
        line.setAttribute("data-i18n", p[1]);
        line.textContent = typeof t === "function" ? t(p[1]) : p[1];
        mark.appendChild(line);
      });
      fit.appendChild(mark);
    }
    if (gw) { fit.appendChild(gwCounter(doc, gw, slot)); }
    layer.appendChild(fit);
    host.appendChild(layer);
    return layer;
  }

  var GW_API = "/api/giveaways.php";
  var GWC_POLL_MS = 30000;
  var gwc = { started: false, data: null };

  function gwFor(campaign) {
    var id = Math.round(Number(campaign && campaign.gw));
    return isFinite(id) && id > 0 ? id : 0;
  }

  function gwCounter(doc, id, slot) {
    var box = doc.createElement("span");
    box.className = "ptn-gwc ptn-gwc-" + slot;
    box.setAttribute("data-gw", String(id));
    box.hidden = true;
    var text = doc.createElement("span");
    text.className = "ptn-gwc-text";
    var bar = doc.createElement("span");
    bar.className = "ptn-gwc-bar";
    bar.appendChild(doc.createElement("i"));
    box.appendChild(text);
    box.appendChild(bar);
    if (gwc.data) { gwcPaint(box, Date.now()); }
    gwcStart(doc);
    return box;
  }

  function gwcT(key, vars) {
    var g = root.NX_GW;
    if (g && g.t) { return g.t(key, vars); }
    var i18n = root.I18N;
    var lang = i18n ? i18n.pageLang() : "ru";
    return i18n ? i18n.t(key, lang, vars) : key;
  }

  function gwcPlural(n) {
    var g = root.NX_GW;
    var i18n = root.I18N;
    if (!i18n) { return "many"; }
    return i18n.plural(n, g && g.lang ? g.lang() : undefined);
  }

  function gwcFind(id) {
    var d = gwc.data || {};
    var all = (d.live || []).concat(d.past || []);
    for (var i = 0; i < all.length; i++) {
      if (all[i] && all[i].id === id) { return all[i]; }
    }
    return null;
  }

  function gwcPad(n) { return n < 10 ? "0" + n : String(n); }

  function gwcClock(sec) {
    sec = Math.max(0, Math.floor(sec));
    var d = Math.floor(sec / 86400);
    var hms = gwcPad(Math.floor(sec % 86400 / 3600)) + ":" + gwcPad(Math.floor(sec % 3600 / 60)) + ":" + gwcPad(sec % 60);
    return (d ? gwcT("gw.days", { n: d }) + " " : "") + hms;
  }

  function gwcState(g, nowMs) {
    var now = nowMs / 1000;
    var live = g.phase === "live" && g.ends_at > now;
    if (!live) { return { text: gwcT("gw.ended"), num: "", p: 1, ends: 0 }; }
    var max = g.max_entries || 0;
    if (max > 0) {
      var n = g.entries || 0;
      var left = Math.max(0, max - n);
      return {
        text: left ? gwcT("promo.gwLeft." + gwcPlural(left), { n: left }) : gwcT("gw.ended"),
        num: left ? String(left) : "",
        p: Math.min(1, n / max),
        ends: 0
      };
    }
    var start = g.published_at || now;
    var span = g.ends_at - start;
    var time = gwcClock(g.ends_at - now);
    return {
      text: gwcT("gw.endsIn") + " " + time,
      num: time,
      p: span > 0 ? Math.min(1, Math.max(0, (now - start) / span)) : 0,
      ends: g.ends_at
    };
  }

  function gwcPaint(box, nowMs) {
    var g = gwcFind(Number(box.getAttribute("data-gw")));
    box.hidden = !g;
    if (!g) { return; }
    var st = gwcState(g, nowMs);
    var text = box.querySelector(".ptn-gwc-text");
    text.textContent = "";
    var at = st.num ? st.text.indexOf(st.num) : -1;
    if (at < 0) {
      text.textContent = st.text;
    } else {
      [["span", st.text.slice(0, at)], ["b", st.num], ["span", st.text.slice(at + st.num.length)]].forEach(function (p) {
        if (!p[1].trim()) { return; }
        var part = root.document.createElement(p[0]);
        part.textContent = p[1];
        text.appendChild(part);
      });
    }
    box.classList.toggle("is-time", !!st.ends);
    box.querySelector(".ptn-gwc-bar i").style.setProperty("--p", (st.p * 100).toFixed(2) + "%");
    if (st.ends) { box.setAttribute("data-ends", String(st.ends)); }
    else { box.removeAttribute("data-ends"); }
    box.classList.toggle("is-closed", st.p >= 1);
  }

  function gwcPaintAll() {
    var doc = root.document;
    if (!doc || !gwc.data) { return; }
    var now = Date.now();
    var list = doc.querySelectorAll(".ptn-gwc[data-gw]");
    for (var i = 0; i < list.length; i++) { gwcPaint(list[i], now); }
  }

  function gwcLoad(fresh) {
    var g = root.NX_GW;
    var p = g && g.load ? g.load(fresh)
      : root.fetch ? root.fetch(GW_API, { cache: fresh ? "no-store" : "default" })
        .then(function (r) { return r.ok ? r.json() : null; }) : null;
    if (!p) { return; }
    p.then(function (d) {
      if (d && typeof d === "object") { gwc.data = d; gwcPaintAll(); }
    }, function () {});
  }

  function gwcStart(doc) {
    if (gwc.started) { return; }
    gwc.started = true;
    var go = function () {
      gwcLoad(false);
      root.setInterval(function () {
        if (doc.visibilityState === "visible" && doc.querySelector(".ptn-gwc")) { gwcLoad(true); }
      }, GWC_POLL_MS);
      root.setInterval(function () {
        if (doc.visibilityState === "visible" && doc.querySelector(".ptn-gwc[data-ends]")) { gwcPaintAll(); }
      }, 1000);
      doc.addEventListener("visibilitychange", function () {
        if (doc.visibilityState === "visible" && doc.querySelector(".ptn-gwc")) { gwcLoad(true); }
      });
      doc.addEventListener("mk:langchange", gwcPaintAll);
      if (root.MutationObserver) {
        new root.MutationObserver(gwcPaintAll).observe(doc.documentElement, { attributes: true, attributeFilter: ["lang"] });
      }
    };
    if (doc.readyState === "loading") { doc.addEventListener("DOMContentLoaded", go); }
    else { go(); }
  }

  function fitBox(el, creative) {
    if (!el || !el.style || !el.classList) { return false; }
    var w = Number(creative && creative.w), h = Number(creative && creative.h);
    var ok = w > 0 && h > 0;
    if (ok) { el.style.setProperty("--ptn-r", String(w / h)); }
    else { el.style.removeProperty("--ptn-r"); }
    el.classList.toggle("ptn-fit", ok);
    return ok;
  }

  function onPage(campaign, page) {
    if (!campaign) { return false; }
    var list = campaign.pages;
    if (!Array.isArray(list) || !list.length) { return true; }
    return !!page && list.indexOf(String(page)) >= 0;
  }

  function eligible(doc, slot, nowMs, page) {
    var d = normalizeDoc(doc);
    if (SLOTS.indexOf(slot) < 0) { return []; }
    var booked = bookedOn(slot, nowMs, page);
    if (booked) { return [booked]; }
    var out = [];
    for (var i = 0; i < d.campaigns.length; i++) {
      var c = d.campaigns[i];
      if (!c.enabled) { continue; }
      if (c.slots.indexOf(slot) < 0) { continue; }
      if (!onPage(c, page)) { continue; }
      if (!creativeFor(c, slot)) { continue; }
      if (!inWindow(c, nowMs)) { continue; }
      out.push(c);
    }
    return out;
  }

  function toRndFn(rnd) {
    if (typeof rnd === "function") { return rnd; }
    var n = Number(rnd);
    if (!isFinite(n)) { n = 0; }
    return function () { return n; };
  }

  function clamp01(x) {
    var n = Number(x);
    if (!isFinite(n) || n < 0) { return 0; }
    return n < 1 ? n : 0.999999999;
  }

  function pickWeighted(campaigns, rnd) {
    var list = Array.isArray(campaigns) ? campaigns.filter(Boolean) : [];
    if (!list.length) { return null; }
    var next = toRndFn(rnd);

    var total = 0, i;
    for (i = 0; i < list.length; i++) { total += Math.max(0, Number(list[i].weight) || 0); }

    if (total <= 0) {
      return list[Math.min(list.length - 1, Math.floor(clamp01(next()) * list.length))];
    }

    var x = clamp01(next()) * total, acc = 0;
    for (i = 0; i < list.length; i++) {
      acc += Math.max(0, Number(list[i].weight) || 0);
      if (x < acc) { return list[i]; }
    }
    return list[list.length - 1];
  }

  function advKey(c) { return String(c.advertiser || c.id); }

  function orderForCarousel(campaigns, rnd, max) {
    var pool = Array.isArray(campaigns) ? campaigns.filter(Boolean).slice() : [];
    var cap = Number(max);
    if (!isFinite(cap) || cap < 1) { cap = MAX_STRIP_SLIDES; }
    cap = Math.min(cap, MAX_STRIP_SLIDES);

    var next = toRndFn(rnd);
    var out = [], lastAdv = null;

    while (pool.length && out.length < cap) {
      var left = {};
      for (var i = 0; i < pool.length; i++) {
        var k = advKey(pool[i]);
        left[k] = (left[k] || 0) + 1;
      }

      var cands = pool.filter(function (c) { return !lastAdv || advKey(c) !== lastAdv; });
      if (!cands.length) { cands = pool.slice(); }

      var most = 0;
      for (var j = 0; j < cands.length; j++) { most = Math.max(most, left[advKey(cands[j])]); }
      var top = cands.filter(function (c) { return left[advKey(c)] === most; });

      var pick = pickWeighted(top, next);
      if (!pick) { break; }
      out.push(pick);
      lastAdv = advKey(pick);
      pool.splice(pool.indexOf(pick), 1);
    }
    return out;
  }

  function popupCfg(campaign) {
    var raw = (campaign && campaign.popup) || {};
    var out = {};
    for (var k in POPUP_DEFAULTS) {
      if (!Object.prototype.hasOwnProperty.call(POPUP_DEFAULTS, k)) { continue; }
      var v = Math.round(Number(raw[k]));
      var lim = POPUP_LIMITS[k];
      out[k] = isFinite(v) ? Math.min(lim.max, Math.max(lim.min, v)) : POPUP_DEFAULTS[k];
    }
    return out;
  }

  function seenRec(seen, id) {
    var rec = seen && typeof seen === "object" ? seen[id] : null;
    if (!rec || typeof rec !== "object") { return { last: 0, clicked: 0, hits: [] }; }
    return {
      last: Number(rec.last) || 0,
      clicked: Number(rec.clicked) || 0,
      hits: Array.isArray(rec.hits) ? rec.hits.map(Number).filter(isFinite) : []
    };
  }

  function shouldShowPopup(campaign, seen, nowMs) {
    if (!campaign || !campaign.id) { return false; }
    var now = Number(nowMs);
    if (!isFinite(now)) { return false; }

    var cfg = popupCfg(campaign);
    var rec = seenRec(seen, campaign.id);

    if (rec.last && now - rec.last < cfg.capHours * 60 * 60 * 1000) { return false; }

    if (rec.clicked && now - rec.clicked < WEEK_MS) { return false; }

    var recent = 0;
    for (var i = 0; i < rec.hits.length; i++) {
      if (now - rec.hits[i] < WEEK_MS) { recent++; }
    }
    if (recent >= cfg.maxPerWeek) { return false; }

    return true;
  }

  function withRec(seen, id, rec) {
    var out = {};
    if (seen && typeof seen === "object") {
      for (var k in seen) {
        if (Object.prototype.hasOwnProperty.call(seen, k)) { out[k] = seen[k]; }
      }
    }
    out._v = 1;
    out[id] = rec;
    return out;
  }

  function recordPopupShown(seen, id, nowMs) {
    var now = Number(nowMs) || 0;
    var rec = seenRec(seen, id);

    var hits = rec.hits.filter(function (t) { return now - t < WEEK_MS; });
    hits.push(now);
    return withRec(seen, id, { last: now, clicked: rec.clicked, hits: hits });
  }

  function recordPopupClicked(seen, id, nowMs) {
    var now = Number(nowMs) || 0;
    var rec = seenRec(seen, id);
    return withRec(seen, id, { last: rec.last, clicked: now, hits: rec.hits });
  }

  function clampInt(v, min, max, dflt) {
    var n = Math.round(Number(v));
    if (!isFinite(n)) { return dflt; }
    return Math.min(max, Math.max(min, n));
  }

  function str(v) { return String(v == null ? "" : v).trim(); }

  function normalizeCreative(raw) {
    if (!raw || typeof raw !== "object") { return null; }
    var src = str(raw.src);
    if (!src) { return null; }
    var anim = raw.anim === true;
    return {
      src: src,
      w: clampInt(raw.w, 0, 20000, 0),
      h: clampInt(raw.h, 0, 20000, 0),
      anim: anim,

      poster: str(raw.poster) || (anim ? src : "")
    };
  }

  function normalizeDoc(raw) {
    var doc = (raw && typeof raw === "object" && !Array.isArray(raw)) ? raw : {};
    var src = Array.isArray(doc.campaigns) ? doc.campaigns : [];
    var out = [], usedIds = {};

    for (var i = 0; i < src.length; i++) {
      var c = src[i];
      if (!c || typeof c !== "object") { continue; }
      var id = str(c.id);
      if (!ID_RE.test(id)) { continue; }
      if (Object.prototype.hasOwnProperty.call(usedIds, id)) { continue; }
      usedIds[id] = true;

      var slots = [];
      var rawSlots = Array.isArray(c.slots) ? c.slots : [];
      for (var s = 0; s < rawSlots.length; s++) {
        var sl = str(rawSlots[s]);
        if (SLOTS.indexOf(sl) >= 0 && slots.indexOf(sl) < 0) { slots.push(sl); }
      }

      var pages = [];
      var rawPages = Array.isArray(c.pages) ? c.pages : [];
      for (var p = 0; p < rawPages.length; p++) {
        var pg = str(rawPages[p]);
        if (PAGES.indexOf(pg) >= 0 && pages.indexOf(pg) < 0) { pages.push(pg); }
      }

      var creatives = {};
      var rawCre = (c.creatives && typeof c.creatives === "object") ? c.creatives : {};
      for (var k = 0; k < CREATIVE_KEYS.length; k++) {
        var cre = normalizeCreative(rawCre[CREATIVE_KEYS[k]]);
        if (cre) { creatives[CREATIVE_KEYS[k]] = cre; }
      }

      out.push({
        id: id,
        name: str(c.name) || id,
        advertiser: str(c.advertiser),
        enabled: c.enabled !== false,
        weight: clampInt(c.weight, 1, 100, 1),
        start: DATE_RE.test(str(c.start)) ? str(c.start) : "",
        end: DATE_RE.test(str(c.end)) ? str(c.end) : "",
        href: safeHref(c.href),
        text: str(c.text),
        cta: str(c.cta),
        erid: ERID_RE.test(str(c.erid)) ? str(c.erid) : "",
        pages: pages,
        slots: slots,
        creatives: creatives,
        popup: popupCfg(c),
        gw: clampInt(c.gw, 0, 2147483647, 0),
        notes: str(c.notes)
      });
    }

    return { v: 1, rev: clampInt(doc.rev, 0, Number.MAX_SAFE_INTEGER, 0), campaigns: out };
  }

  function migrateLegacyAd(stateAd) {
    var ad = stateAd && typeof stateAd === "object" ? stateAd : {};
    var text = str(ad.text), image = str(ad.image), link = str(ad.link);
    if (!text && !image && !link) { return null; }

    var camp = {
      id: "c_legacy",
      name: "Старый баннер",
      advertiser: "",
      enabled: true,
      weight: 1,
      start: "",
      end: "",
      href: link,
      text: text,
      cta: "",
      erid: "",
      slots: image ? ["strip"] : [],
      creatives: image ? { strip: { src: image, w: 0, h: 0, anim: false, poster: "" } } : {},
      notes: "импортирован из state.ad"
    };
    return normalizeDoc({ campaigns: [camp] }).campaigns[0] || null;
  }

  var HOUSE_TG = {
    id: "house-tg",
    name: "house-tg",
    advertiser: "",
    enabled: true,
    weight: 1,
    start: "",
    end: "",
    href: "https://t.me/theMaknemy",

    text: "",
    cta: "",
    textKey: "promo.houseTgText",
    ctaKey: "promo.houseTgCta",

    erid: "",
    slots: ["popup"],
    creatives: {
      popup: { src: "/assets/promo/house-tg-popup.webp", w: 800, h: 800, anim: false, poster: "" }
    },
    popup: { delayMs: 12000, capHours: 24, maxPerWeek: 7 },
    notes: ""
  };

  var HOUSE_SLOT = {
    id: "house",
    name: "house",
    advertiser: "",
    enabled: true,
    weight: 1,
    start: "",
    end: "",
    href: "https://t.me/mksvtnc",
    text: "",
    cta: "",
    textKey: "promo.houseSlotText",
    ctaKey: "promo.houseSlotCta",
    erid: "",
    slots: ["strip", "rail", "dock"],
    creatives: {
      strip: { src: "/assets/promo/placeholder-strip.webp", w: 1200, h: 300, anim: false, poster: "" },
      rail:  { src: "/assets/promo/placeholder-rail.webp",  w: 320,  h: 1200, anim: false, poster: "" },
      dock:  { src: "/assets/promo/placeholder-dock.webp",  w: 640,  h: 200,  anim: false, poster: "" }
    },
    popup: { delayMs: 12000, capHours: 24, maxPerWeek: 3 },
    notes: ""
  };

  var HOUSE_GIVEAWAY = {
    id: "house-giveaway-arcsteel-magnet",
    name: "house-giveaway-arcsteel-magnet",
    advertiser: "",
    enabled: true,
    weight: 1,
    start: "",
    end: "2026-10-03",
    href: "https://t.me/theMaknemy/5432",
    text: "",
    cta: "",
    textKey: "promo.giveawayText",
    ctaKey: "promo.giveawayCta",
    stamp: { day: "2026-10-01", topKey: "promo.stampTop", mainKey: "promo.stampMain" },

    erid: "",
    slots: ["strip", "rail", "dock", "popup"],
    creatives: {
      strip: { src: "/assets/promo/giveaway-strip.webp", w: 1200, h: 300,  anim: false, poster: "" },
      rail:  { src: "/assets/promo/giveaway-rail-anim.webp",  w: 320, h: 1200, anim: true, poster: "/assets/promo/giveaway-rail.webp" },
      dock:  { src: "/assets/promo/giveaway-dock-anim.webp",  w: 640, h: 200,  anim: true, poster: "/assets/promo/giveaway-dock.webp" },
      popup: { src: "/assets/promo/giveaway-popup-anim.webp", w: 800, h: 800,  anim: true, poster: "/assets/promo/giveaway-popup.webp" }
    },

    popup: { delayMs: 12000, capHours: 24, maxPerWeek: 7 },
    notes: ""
  };

  var HOUSE_HALLOWEEN = {
    id: "house-giveaway-halloween-2026",
    name: "house-giveaway-halloween-2026",
    advertiser: "",
    enabled: true,
    weight: 1,
    start: "2026-10-29",
    end: "",
    href: "/giveaways#g2",
    text: "",
    cta: "",
    textKey: "promo.halloweenGiveawayText",
    ctaKey: "promo.giveawayCta",
    gw: 2,

    erid: "",
    pages: ["tierlist", "news", "calc", "trading", "stock"],
    slots: ["strip", "rail", "dock"],
    creatives: {
      strip: { src: "/assets/promo/halloween-gw-strip.webp", w: 1200, h: 300,  anim: false, poster: "" },
      rail:  { src: "/assets/promo/halloween-gw-rail.webp",  w: 320,  h: 1200, anim: false, poster: "" },
      dock:  { src: "/assets/promo/halloween-gw-dock.webp",  w: 640,  h: 200,  anim: false, poster: "" }
    },

    popup: { delayMs: 12000, capHours: 24, maxPerWeek: 7 },
    notes: ""
  };

  var HOUSE_HELLFIRE = {
    id: "house-giveaway-hellfire-2026",
    name: "house-giveaway-hellfire-2026",
    advertiser: "",
    enabled: true,
    weight: 1,
    start: "2026-10-31",
    end: "",
    href: "/giveaways#g6",
    text: "",
    cta: "",
    textKey: "promo.hellfireGiveawayText",
    ctaKey: "promo.giveawayCta",
    gw: 6,

    erid: "",
    slots: ["strip", "rail", "dock", "popup"],
    creatives: {
      strip: { src: "/assets/promo/hellfire-prizes-strip.webp", w: 1200, h: 300,  anim: false, poster: "" },
      rail:  { src: "/assets/promo/hellfire-prizes-rail.webp",  w: 320,  h: 1200, anim: false, poster: "" },
      dock:  { src: "/assets/promo/hellfire-prizes-dock.webp",  w: 640,  h: 200,  anim: false, poster: "" },
      popup: { src: "/assets/promo/hellfire-prizes-popup.webp", w: 800,  h: 800,  anim: false, poster: "" }
    },

    popup: { delayMs: 12000, capHours: 24, maxPerWeek: 7 },
    notes: ""
  };

  var HOUSE_CHANNEL = {
    id: "house-tg-bloxfruits",
    name: "house-tg-bloxfruits",
    advertiser: "",
    enabled: true,
    weight: 1,
    start: "",
    end: "2026-10-27",
    href: "https://t.me/+VQVMx_Imrus1Zjhi",
    text: "",
    cta: "",
    textKey: "promo.channelText",
    ctaKey: "promo.channelCta",
    erid: "",
    slots: ["strip", "rail", "dock", "popup"],
    creatives: {
      strip: { src: "/assets/promo/channel-strip.webp", w: 1200, h: 300,  anim: false, poster: "" },
      rail:  { src: "/assets/promo/channel-rail.webp",  w: 320,  h: 1200, anim: false, poster: "" },
      dock:  { src: "/assets/promo/channel-dock.webp",  w: 640,  h: 200,  anim: false, poster: "" },
      popup: { src: "/assets/promo/channel-popup.webp", w: 800,  h: 800,  anim: false, poster: "" }
    },
    popup: { delayMs: 12000, capHours: 24, maxPerWeek: 7 },
    notes: ""
  };

  var PLAYEROK = {
    id: "playerok-2026-10",
    name: "playerok-2026-10",
    advertiser: "Playerok",
    enabled: true,
    weight: 1,
    start: "2026-10-03",
    end: "2026-11-18",
    href: "https://bit.ly/maknemy0310",
    text: "",
    cta: "",
    textKey: "promo.playerokText",
    ctaKey: "promo.playerokCta",
    erid: "",
    pages: ["tierlist", "calc"],
    slots: ["strip", "rail", "dock", "popup"],
    creatives: {
      strip: { src: "/assets/promo/playerok-strip.webp", w: 1200, h: 300,  anim: false, poster: "" },
      rail:  { src: "/assets/promo/playerok-rail.webp",  w: 320,  h: 1200, anim: false, poster: "" },
      dock:  { src: "/assets/promo/playerok-dock.webp",  w: 640,  h: 200,  anim: false, poster: "" },
      popup: { src: "/assets/promo/playerok-popup.webp", w: 800,  h: 800,  anim: false, poster: "" }
    },
    popup: { delayMs: 12000, capHours: 24, maxPerWeek: 3 },
    notes: ""
  };

  var STARVELL = {
    id: "starvell-2026-10",
    name: "starvell-2026-10",
    advertiser: "Starvell",
    enabled: true,
    weight: 1,
    start: "2026-10-18",
    end: "2026-10-25",
    href: "https://starvell.com/lead/045fa3/roblox/blox-fruits",
    text: "",
    cta: "",
    textKey: "promo.starvellText",
    ctaKey: "promo.starvellCta",
    erid: "",
    pages: ["trading"],
    slots: ["strip", "rail", "dock", "popup"],
    creatives: {
      strip: { src: "/assets/promo/starvell-strip.webp", w: 1200, h: 300,  anim: false, poster: "" },
      rail:  { src: "/assets/promo/starvell-rail.webp",  w: 300,  h: 1200, anim: false, poster: "" },
      dock:  { src: "/assets/promo/starvell-dock.webp",  w: 640,  h: 200,  anim: false, poster: "" },
      popup: { src: "/assets/promo/starvell-popup.webp", w: 800,  h: 800,  anim: false, poster: "" }
    },
    popup: { delayMs: 12000, capHours: 24, maxPerWeek: 3 },
    notes: ""
  };

  var KUPA = {
    id: "kupa-2026-11",
    name: "kupa-2026-11",
    advertiser: "Kupa.gg",
    enabled: true,
    weight: 1,
    start: "2026-11-16",
    end: "",
    href: "https://kupa.gg/cc/bf",
    text: "",
    cta: "",
    textKey: "promo.kupaText",
    ctaKey: "promo.kupaCta",
    erid: "",
    pages: ["tierlist"],
    slots: ["strip", "rail", "dock", "popup"],
    creatives: {
      strip:    { src: "/assets/promo/kupa-robux-strip.webp",     w: 1200, h: 300,  anim: false, poster: "" },
      rail:     { src: "/assets/promo/kupa-robux-rail.webp",      w: 300,  h: 1200, anim: false, poster: "" },
      dock:     { src: "/assets/promo/kupa-robux-dock.webp",      w: 640,  h: 200,  anim: false, poster: "" },
      dockMini: { src: "/assets/promo/kupa-robux-dock-mini.webp", w: 374,  h: 47,   anim: false, poster: "" },
      popup:    { src: "/assets/promo/kupa-popup.webp",           w: 800,  h: 800,  anim: false, poster: "" }
    },
    popup: { delayMs: 12000, capHours: 24, maxPerWeek: 3 },
    notes: ""
  };

  var DONATOV = {
    id: "donatov-2026-12",
    name: "donatov-2026-12",
    advertiser: "Donatov.net",
    enabled: true,
    weight: 1,
    start: "2026-12-05",
    end: "",
    href: "https://click.donatov.net/maknemy",
    text: "",
    cta: "",
    textKey: "promo.donatovText",
    ctaKey: "promo.donatovCta",
    erid: "",
    pages: ["news", "trading"],
    slots: ["strip", "rail", "dock", "popup"],
    creatives: {
      strip: { src: "/assets/promo/donatov-strip.webp", w: 1200, h: 300,  anim: false, poster: "" },
      rail:  { src: "/assets/promo/donatov-rail.webp",  w: 300,  h: 1200, anim: false, poster: "" },
      dock:  { src: "/assets/promo/donatov-dock.webp",  w: 640,  h: 200,  anim: false, poster: "" },
      popup: { src: "/assets/promo/donatov-popup.webp", w: 800,  h: 800,  anim: false, poster: "" }
    },
    popup: { delayMs: 12000, capHours: 24, maxPerWeek: 3 },
    notes: ""
  };

  var HOUSE_COURSE = {
    id: "house-trade-course",
    name: "house-trade-course",
    advertiser: "",
    enabled: true,
    weight: 1,
    start: "2026-11-19",
    end: "",
    href: "https://t.me/Nexustierlist/1403",
    text: "",
    cta: "",
    textKey: "promo.courseText",
    ctaKey: "promo.courseCta",
    erid: "",
    pages: ["news", "calc", "trading", "stock"],
    slots: ["strip"],
    creatives: {
      strip: { src: "/assets/promo/trade-course-strip.webp", w: 1200, h: 300, anim: false, poster: "" }
    },
    popup: { delayMs: 12000, capHours: 24, maxPerWeek: 3 },
    notes: ""
  };

  var HOUSE_PAUSE = {
    start: "2026-11-19",
    end: "",
    pages: ["news", "calc", "trading", "stock", "giveaways"]
  };

  var BOOKED = [KUPA, DONATOV, HOUSE_HELLFIRE, PLAYEROK, STARVELL];

  function bookedFor(campaign, slot, now, page) {
    return campaign.enabled
      && onPage(campaign, page)
      && inWindow(campaign, now)
      && !!creativeFor(campaign, slot);
  }

  function pausedOn(page, nowMs) {
    return onPage(HOUSE_PAUSE, page) && inWindow(HOUSE_PAUSE, nowMs);
  }

  function idleRails(page, rails, filled) {
    var off = !filled && pausedOn(page, Date.now());
    for (var i = 0; i < rails.length; i++) {
      if (rails[i]) { rails[i].style.visibility = off ? "hidden" : ""; }
    }
    return off;
  }

  function bookedOn(slot, nowMs, page) {
    var paused = pausedOn(page, nowMs);
    for (var i = 0; i < BOOKED.length; i++) {
      if (paused && !BOOKED[i].advertiser) { continue; }
      if (bookedFor(BOOKED[i], slot, nowMs, page)) { return BOOKED[i]; }
    }
    return null;
  }

  function houseFor(slot, nowMs, page) {
    var now = isFinite(Number(nowMs)) ? Number(nowMs) : Date.now();
    var booked = bookedOn(slot, now, page);
    if (booked) { return booked; }
    if (pausedOn(page, now)) {
      return bookedFor(HOUSE_COURSE, slot, now, page) ? HOUSE_COURSE : null;
    }
    if (bookedFor(HOUSE_HALLOWEEN, slot, now, page)) { return HOUSE_HALLOWEEN; }
    if (bookedFor(HOUSE_GIVEAWAY, slot, now, page)) { return HOUSE_GIVEAWAY; }
    if (bookedFor(HOUSE_CHANNEL, slot, now, page)) { return HOUSE_CHANNEL; }
    if (slot === "popup") { return HOUSE_TG; }
    return creativeFor(HOUSE_SLOT, slot) ? HOUSE_SLOT : null;
  }

  function popupPick(doc, seen, nowMs, rnd, page) {
    var sold = eligible(doc, "popup", nowMs, page);
    var paid = sold.filter(function (c) {
      return shouldShowPopup(c, seen, nowMs);
    });
    if (paid.length) { return pickWeighted(paid, rnd); }
    if (sold.length) { return null; }
    var house = houseFor("popup", nowMs, page);
    return (house && shouldShowPopup(house, seen, nowMs)) ? house : null;
  }

  var METRIKA_ID = 111127188;

  function goal(name, params) {
    var p = params || {};
    try {
      if (typeof root.ym === "function") { root.ym(METRIKA_ID, "reachGoal", name, p); }
    } catch (_) {}
    try {
      if (typeof root.gtag === "function") {
        var g = {};
        Object.keys(p).forEach(function (k) { g[k === "id" ? "promo_id" : k] = p[k]; });
        root.gtag("event", name, g);
      }
    } catch (_) {}
  }

  var api = {
    SLOTS: SLOTS,
    CREATIVE_KEYS: CREATIVE_KEYS,
    PAGES: PAGES,
    MAX_STRIP_SLIDES: MAX_STRIP_SLIDES,
    MSK_OFFSET_MS: MSK_OFFSET_MS,
    POPUP_DEFAULTS: POPUP_DEFAULTS,
    safeHref: safeHref,
    dayBoundsMsk: dayBoundsMsk,
    inWindow: inWindow,
    creativeFor: creativeFor,
    srcFor: srcFor,
    dockTextKey: dockTextKey,
    stampFor: stampFor,
    stampOn: stampOn,
    fitBox: fitBox,
    onPage: onPage,
    eligible: eligible,
    pickWeighted: pickWeighted,
    orderForCarousel: orderForCarousel,
    shouldShowPopup: shouldShowPopup,
    HOUSE_TG: HOUSE_TG,
    HOUSE_SLOT: HOUSE_SLOT,
    HOUSE_GIVEAWAY: HOUSE_GIVEAWAY,
    HOUSE_HALLOWEEN: HOUSE_HALLOWEEN,
    HOUSE_HELLFIRE: HOUSE_HELLFIRE,
    HOUSE_CHANNEL: HOUSE_CHANNEL,
    HOUSE_COURSE: HOUSE_COURSE,
    HOUSE_PAUSE: HOUSE_PAUSE,
    pausedOn: pausedOn,
    idleRails: idleRails,
    PLAYEROK: PLAYEROK,
    STARVELL: STARVELL,
    KUPA: KUPA,
    DONATOV: DONATOV,
    bookedOn: bookedOn,
    houseFor: houseFor,
    popupPick: popupPick,
    recordPopupShown: recordPopupShown,
    recordPopupClicked: recordPopupClicked,
    normalizeDoc: normalizeDoc,
    migrateLegacyAd: migrateLegacyAd,
    goal: goal
  };

  if (typeof module === "object" && module.exports) { module.exports = api; }
  root.PROMO = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
