
(function () {
  "use strict";

  var head = document.querySelector(".mk-top");

  var LANG_KEY = "nexus-lang-v1";
  var FALLBACK = {
    "topbar.soon": "В активной разработке",
    "topbar.showNav": "Показать разделы",
    "topbar.hideNav": "Скрыть разделы",

    "lang.switch": "Язык интерфейса",
    "user.login": "Войти через Roblox",
    "user.menu": "Меню профиля",
    "user.mine": "Мой профиль",
    "user.profile": "Профиль в Roblox",
    "user.logout": "Выйти",
    "nick.owner": "Владелец",
    "nick.developer": "Разработчик",
    "nick.designer": "Дизайнер",
    "user.admin": "Админка",
    "user.support": "Обращения",
    "user.cancelled": "Вход отменён",
    "user.expired": "Вход занял слишком много времени — попробуйте ещё раз",
    "user.error": "Не удалось войти — попробуйте ещё раз",
    "user.banned": "Этот аккаунт заблокирован на сайте",
    "user.bannedUntil": "Этот аккаунт заблокирован на сайте до {date}"
  };

  function uiLang() {
    var i18n = window.I18N;
    if (!i18n) return "ru";
    var stored = null;
    try { stored = localStorage.getItem(LANG_KEY); } catch (_) {}
    return i18n.pickLang(stored, navigator.language);
  }

  function tx(key) {
    var i18n = window.I18N;
    if (!i18n) return FALLBACK[key];
    return i18n.t(key, uiLang());
  }

  var STICK_AT = 48;
  var UNSTICK_AT = 4;

  var WIDE = window.matchMedia("(min-width: 761px)");

  var RECLOSE_AFTER = 60;

  if (head) {
    var toggle = head.querySelector(".mk-top-toggle");
    var nav = head.querySelector(".mk-nav");
    var bar = head.querySelector(".mk-top-bar");
    var stuck = false;
    var open = false;
    var openedAt = 0;
    var pending = false;
    var wide = WIDE.matches;

    function scrollY() {
      return window.scrollY || window.pageYOffset || 0;
    }

    function place() {
      var box = WIDE.matches && bar ? bar : head;
      head.style.setProperty("--mk-sheet-top", Math.round(box.getBoundingClientRect().bottom) + "px");
    }

    function syncToggle() {
      if (!toggle) return;
      var key = open ? "topbar.hideNav" : "topbar.showNav";
      var label = tx(key);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.setAttribute("aria-label", label);
      toggle.setAttribute("title", label);

      toggle.setAttribute("data-i18n-label", key);
      toggle.setAttribute("data-i18n-title", key);
    }

    function setOpen(next) {
      open = next;
      openedAt = scrollY();
      if (open) place();
      head.classList.toggle("is-nav-open", open);
      if (!open) setLangOpen(false);
      syncToggle();
    }

    var sync = function () {
      pending = false;
      var y = scrollY();

      var next = WIDE.matches && y > (stuck ? UNSTICK_AT : STICK_AT);

      if (next !== stuck) {
        stuck = next;
        head.classList.toggle("is-stuck", stuck);
        if (open) setOpen(false);
      }

      if (wide !== WIDE.matches) {
        wide = WIDE.matches;
        if (open) setOpen(false);
      }
      if (open && Math.abs(y - openedAt) > RECLOSE_AFTER) setOpen(false);
      if (open) place();
    };

    if (toggle) {
      syncToggle();
      toggle.addEventListener("click", function (e) {
        setOpen(!open);
        if (open && !e.detail && nav) {
          var first = nav.querySelector("a");
          if (first) first.focus();
        }
      });
    }

    document.addEventListener("click", function (e) {
      if (!open) return;
      if (nav && nav.contains(e.target)) return;
      if (toggle && toggle.contains(e.target)) return;
      setOpen(false);
    }, true);

    document.addEventListener("keydown", function (e) {
      if (!open || e.key !== "Escape") return;
      setOpen(false);
      if (toggle) toggle.focus();
    });

    window.addEventListener("resize", function () { if (open) place(); });

    window.addEventListener("pageshow", function (e) {
      if (e.persisted && open) setOpen(false);
    });

    window.addEventListener("scroll", function () {
      if (pending) return;
      pending = true;
      window.requestAnimationFrame(sync);
    }, { passive: true });

    if (WIDE.addEventListener) WIDE.addEventListener("change", sync);
    else if (WIDE.addListener) WIDE.addListener(sync);

    sync();
  }

  var root = document.documentElement;

  function holdGutter() {
    var locked = getComputedStyle(document.body).overflowY === "hidden";
    root.style.scrollbarGutter = locked && root.scrollHeight > root.clientHeight ? "stable" : "";
  }

  if (window.MutationObserver && "scrollbarGutter" in root.style) {
    new MutationObserver(holdGutter).observe(document.body, { attributes: true, attributeFilter: ["class", "style"] });
  }

  var toast = null;
  var hideTimer = 0;

  function showToast(text, ms) {
    if (!toast) {
      toast = document.createElement("div");
      toast.className = "mk-soon";

      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      document.body.appendChild(toast);
    }
    toast.textContent = text;

    clearTimeout(hideTimer);

    window.requestAnimationFrame(function () { toast.classList.add("is-on"); });
    hideTimer = setTimeout(function () { toast.classList.remove("is-on"); }, ms || 2200);
  }

  function showSoon() { showToast(tx("topbar.soon")); }

  document.addEventListener("click", function (e) {
    var el = e.target.closest ? e.target.closest("[data-soon]") : null;
    if (!el) return;
    e.preventDefault();
    showSoon();
  });

  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    var el = e.target.closest ? e.target.closest("a.mk-pill, a.mk-chat, a.mk-avatar") : null;
    if (el) el.classList.add("is-pressed");
  });

  window.addEventListener("pageshow", function (e) {
    if (!e.persisted) return;
    var on = document.querySelectorAll(".is-pressed");
    for (var i = 0; i < on.length; i++) on[i].classList.remove("is-pressed");
  });

  var TAP_SEL = ".mk-top-brand, .mk-promote, .mk-tg, .mk-chat, .mk-avatar, .tc-slots, .tc-slot.is-empty, .tc-pill-l, .tc-pill-r, " +
    ".tc-cat-card, .nw-card > h2, .nw-meta, .nw-like, .nw-copy, .tr-tool, .tr-rep-up, .tr-rep-down, .pf-react-item, " +
    ".hm-btn, a.hm-card";
  var TAP_DELAY = 60;
  var TAP_HOLD = 600;

  document.addEventListener("touchstart", function () {}, { passive: true });

  document.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "mouse" || !e.target.closest) return;
    var hit = [];
    for (var el = e.target.closest(TAP_SEL); el; el = el.parentElement ? el.parentElement.closest(TAP_SEL) : null) {
      hit.push(el);
    }
    if (!hit.length) return;
    var t0 = Date.now();
    var shown = false;
    var show = function () {
      shown = true;
      for (var i = 0; i < hit.length; i++) hit[i].classList.add("is-tap");
    };
    var hide = function () {
      for (var i = 0; i < hit.length; i++) hit[i].classList.remove("is-tap");
    };
    var timer = setTimeout(show, TAP_DELAY);
    var stop = function () {
      document.removeEventListener("pointerup", finish);
      document.removeEventListener("pointercancel", finish);
      document.removeEventListener("pointermove", move);
      clearTimeout(timer);
    };
    var move = function (ev) {
      if (ev.pointerId !== e.pointerId) return;
      if (Math.abs(ev.clientX - e.clientX) + Math.abs(ev.clientY - e.clientY) < 10) return;
      stop();
      hide();
    };
    var finish = function (ev) {
      if (ev.pointerId !== e.pointerId) return;
      stop();
      if (ev.type === "pointercancel") { hide(); return; }
      if (!shown) show();
      setTimeout(hide, Math.max(0, TAP_HOLD - (Date.now() - t0)));
    };
    document.addEventListener("pointerup", finish);
    document.addEventListener("pointercancel", finish);
    document.addEventListener("pointermove", move, { passive: true });
  }, { passive: true });

  var langMenu = document.getElementById("langSwitch");
  var langBtn = langMenu ? langMenu.querySelector(".mk-lang-btn") : null;
  var langList = langMenu ? langMenu.querySelector(".mk-lang-list") : null;

  function setLangOpen(on) {
    if (!langBtn || !langList) return;
    langList.hidden = !on;
    langBtn.setAttribute("aria-expanded", String(on));
    langMenu.classList.toggle("is-open", on);
  }

  if (langBtn && langList) {
    langBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      setLangOpen(langList.hidden);
    });
    document.addEventListener("click", function (e) {
      if (!langList.hidden && !langMenu.contains(e.target)) setLangOpen(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape" || langList.hidden) return;
      setLangOpen(false);
      langBtn.focus();
    });
  }

  var PROFILE_PATH = "/profile";
  function siteUrl(path) { return window.I18N && window.I18N.url ? window.I18N.url(path) : path; }

  var AUTH_STATE = "/api/session.php";

  var auth = window.MKAuth;

  function takeLoginFlag() {
    var m = /[?&]login=([a-z]+(?:-[0-9]+)?)/.exec(location.search);
    if (!m) return "";
    if (window.history && history.replaceState) {
      try { history.replaceState(null, "", auth.here()); } catch (_) {}
    }
    return m[1];
  }

  function banDate(sec) {
    var d = new Date(sec * 1000);
    var opts = { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" };
    if (d.getFullYear() !== new Date().getFullYear()) opts.year = "numeric";
    try { return d.toLocaleString(window.I18N ? window.I18N.locale() : "ru-RU", opts); }
    catch (_) { return d.toLocaleString(); }
  }

  function reportLogin(flag) {
    var ban = /^banned(?:-([0-9]+))?$/.exec(flag);
    if (flag === "cancelled") showToast(tx("user.cancelled"));
    else if (flag === "expired") showToast(tx("user.expired"));
    else if (flag === "error") showToast(tx("user.error"));
    else if (ban && ban[1]) showToast(tx("user.bannedUntil").replace("{date}", banDate(+ban[1])), 6000);
    else if (ban) showToast(tx("user.banned"), 6000);
  }

  var INVITE_KEY = "nexus-signin-v1";
  var INVITE_RE = /([?&])signin(=[^&]*)?(&|$)/;

  function takeInvite() {
    if (!INVITE_RE.test(location.search)) {
      try { return localStorage.getItem(INVITE_KEY) === "1"; } catch (_) { return false; }
    }
    try { localStorage.setItem(INVITE_KEY, "1"); } catch (_) {}
    if (window.history && history.replaceState) {
      var q = location.search.replace(INVITE_RE, "$1").replace(/[?&]$/, "");
      try { history.replaceState(null, "", location.pathname + q + location.hash); } catch (_) {}
    }
    return true;
  }

  function loginDirect(btn) {
    var label = tx("user.login");
    btn.setAttribute("data-login", "1");
    btn.removeAttribute("aria-haspopup");
    btn.removeAttribute("aria-expanded");
    btn.setAttribute("aria-label", label);
    btn.setAttribute("title", label);
    btn.setAttribute("data-i18n-label", "user.login");
    btn.setAttribute("data-i18n-title", "user.login");
  }

  var PANEL = {
    admin: { href: "/admin", key: "user.admin" },
    support: { href: "/admin/support", key: "user.support" }
  };

  function buildMenu() {
    var menu = document.createElement("div");
    menu.className = "mk-user-menu";
    menu.setAttribute("role", "menu");
    menu.hidden = true;

    document.body.appendChild(menu);
    return menu;
  }

  function fillUserMenu(menu, user, panel) {
    var name = document.createElement("div");
    name.className = "mk-user-name";

    name.textContent = user.display || user.name || "";
    if (user.logo) {
      var key = "nick." + user.logo.role;
      var badge = document.createElement("span");
      badge.className = "nx-nick-badge";
      badge.setAttribute("role", "img");
      badge.setAttribute("data-tip", key);
      badge.setAttribute("data-i18n-label", key);
      badge.setAttribute("aria-label", tx(key));
      var logo = document.createElement("img");
      logo.className = "nx-nick-logo";
      logo.src = user.logo.src;
      logo.alt = "";
      badge.appendChild(logo);
      name.appendChild(badge);
    }
    var nick = document.createElement("span");
    nick.textContent = user.name ? "@" + user.name : "";
    name.appendChild(nick);

    var mine = document.createElement("a");
    mine.className = "mk-user-item";
    mine.setAttribute("role", "menuitem");
    mine.href = siteUrl(PROFILE_PATH);
    mine.textContent = tx("user.mine");
    mine.setAttribute("data-i18n", "user.mine");
    var onMine = location.pathname === siteUrl(PROFILE_PATH) && !/[?&]id=/.test(location.search);
    if (onMine) mine.setAttribute("aria-current", "page");

    var prof = document.createElement("a");
    prof.className = "mk-user-item";
    prof.setAttribute("role", "menuitem");
    prof.href = user.profile;
    prof.target = "_blank";

    prof.rel = "noopener noreferrer";
    prof.textContent = tx("user.profile");
    prof.setAttribute("data-i18n", "user.profile");

    var desk = null;
    if (PANEL[panel]) {
      desk = document.createElement("a");
      desk.className = "mk-user-item";
      desk.setAttribute("role", "menuitem");
      desk.href = PANEL[panel].href;
      desk.textContent = tx(PANEL[panel].key);
      desk.setAttribute("data-i18n", PANEL[panel].key);
    }

    var out = document.createElement("button");
    out.className = "mk-user-item mk-user-out";
    out.type = "button";
    out.setAttribute("role", "menuitem");
    out.textContent = tx("user.logout");
    out.setAttribute("data-i18n", "user.logout");
    out.addEventListener("click", function () {
      out.disabled = true;

      auth.logout();
    });

    var first = menu.firstChild;
    menu.insertBefore(name, first);
    menu.insertBefore(mine, first);
    menu.insertBefore(prof, first);
    if (desk) menu.insertBefore(desk, first);
    menu.appendChild(out);
  }

  function showUser(btn, menu, user, panel) {
    if (user.avatar) {
      var img = document.createElement("img");
      img.className = "mk-avatar-img";
      img.src = user.avatar;
      img.alt = "";
      img.setAttribute("aria-hidden", "true");

      img.referrerPolicy = "no-referrer";
      var icon = Array.prototype.slice.call(btn.childNodes);
      img.addEventListener("error", function () {
        img.remove();
        icon.forEach(function (n) { btn.appendChild(n); });
      });
      btn.textContent = "";
      btn.appendChild(img);
    }
    fillUserMenu(menu, user, panel);
  }

  function initMenu(btn) {
    btn.removeAttribute("data-soon");
    var label = tx("user.menu");
    btn.setAttribute("aria-label", label);
    btn.setAttribute("title", label);
    btn.setAttribute("data-i18n-label", "user.menu");
    btn.setAttribute("data-i18n-title", "user.menu");
    btn.setAttribute("aria-haspopup", "menu");
    btn.setAttribute("aria-expanded", "false");

    var menu = buildMenu();
    var menuOpen = false;

    function place() {
      var r = btn.getBoundingClientRect();
      menu.style.top = (r.bottom + 8) + "px";
      menu.style.right = Math.max(8, window.innerWidth - r.right) + "px";
    }

    function setMenuOpen(next) {
      menuOpen = next;
      menu.hidden = !menuOpen;
      btn.setAttribute("aria-expanded", menuOpen ? "true" : "false");
      if (menuOpen) place();
    }

    btn.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (btn.hasAttribute("data-login")) {
        location.assign(auth.startUrl());
        return;
      }
      setMenuOpen(!menuOpen);
    });

    document.addEventListener("click", function (e) {
      if (menuOpen && !menu.contains(e.target)) setMenuOpen(false);
    });
    document.addEventListener("keydown", function (e) {
      if (menuOpen && e.key === "Escape") { setMenuOpen(false); btn.focus(); }
    });

    window.addEventListener("scroll", function () { if (menuOpen) setMenuOpen(false); }, { passive: true });
    window.addEventListener("resize", function () { if (menuOpen) setMenuOpen(false); });
    return menu;
  }

  var chatLink = head ? head.querySelector(".mk-chat") : null;
  var unreadBadge = null;
  var unreadOn = false;
  var unreadPushed = false;
  var unreadTimer = 0;
  var unreadAt = 0;
  var UNREAD_MS = 60000;
  var UNREAD_WAKE_MS = 15000;

  function setUnread(n) {
    if (!chatLink) return;
    n = Math.max(0, Math.floor(Number(n) || 0));
    if (!n) {
      if (unreadBadge && unreadBadge.parentNode) unreadBadge.parentNode.removeChild(unreadBadge);
      return;
    }
    if (!unreadBadge) {
      unreadBadge = document.createElement("span");
      unreadBadge.className = "mk-chat-badge";
      unreadBadge.setAttribute("aria-hidden", "true");
    }
    unreadBadge.textContent = n > 9 ? "9+" : String(n);
    if (!unreadBadge.parentNode) chatLink.appendChild(unreadBadge);
  }

  function unreadLater() {
    clearTimeout(unreadTimer);
    if (!unreadOn || unreadPushed || document.hidden) return;
    unreadTimer = setTimeout(unreadNow, UNREAD_MS);
  }

  function unreadNow() {
    clearTimeout(unreadTimer);
    if (!unreadOn || unreadPushed || document.hidden) return;
    unreadAt = Date.now();
    fetch(AUTH_STATE, { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (s) {
        if (!s || !s.user) { unreadOn = false; setUnread(0); return; }
        if (!unreadPushed) setUnread(s.unread);
      })
      .catch(function () {})
      .then(unreadLater);
  }

  function startUnread(n) {
    if (!chatLink || unreadOn) return;
    unreadOn = true;
    unreadAt = Date.now();
    if (!unreadPushed) setUnread(n);
    unreadLater();
  }

  document.addEventListener("visibilitychange", function () {
    if (!unreadOn) return;
    if (document.hidden) { clearTimeout(unreadTimer); return; }
    if (Date.now() - unreadAt > UNREAD_WAKE_MS) unreadNow();
    else unreadLater();
  });

  document.addEventListener("mk:unread", function (e) {
    unreadPushed = true;
    clearTimeout(unreadTimer);
    setUnread(e.detail);
  });

  var gwLink = head ? head.querySelector(".mk-promote[href='" + siteUrl("/giveaways") + "']") : null;
  var gwBadge = null;
  var gwAt = 0;
  var GW_COUNT_MS = 5 * 60000;

  function gwLive(d) {
    var now = Date.now() / 1000;
    var live = d && Array.isArray(d.live) ? d.live : [];
    return live.filter(function (g) { return g && g.phase === "live" && g.ends_at > now; }).length;
  }

  function setGwCount(n) {
    if (!gwLink) return;
    if (!n) {
      if (gwBadge && gwBadge.parentNode) gwBadge.parentNode.removeChild(gwBadge);
      gwLink.removeAttribute("aria-label");
      return;
    }
    if (!gwBadge) {
      gwBadge = document.createElement("span");
      gwBadge.className = "mk-promote-count";
      gwBadge.setAttribute("aria-hidden", "true");
    }
    gwBadge.textContent = n > 9 ? "9+" : String(n);
    if (!gwBadge.parentNode) gwLink.appendChild(gwBadge);
    var word = (gwLink.firstChild && gwLink.firstChild.nodeType === 3 ? gwLink.firstChild.nodeValue : gwLink.textContent).trim();
    gwLink.setAttribute("aria-label", word + ". " + String(tx("gwc.count") || "").replace("{n}", String(n)));
  }

  function gwCount(fresh) {
    if (!gwLink || !window.fetch || /^\/admin(\/|$)/.test(location.pathname)) return;
    gwAt = Date.now();
    var GW = window.NX_GW;
    var p = GW ? GW.load(fresh) : fetch("/api/giveaways.php").then(function (r) { return r.ok ? r.json() : null; });
    p.then(function (d) { setGwCount(gwLive(d)); }).catch(function () {});
  }

  gwCount(false);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden && Date.now() - gwAt > GW_COUNT_MS) gwCount(true);
  });
  document.addEventListener("mk:langchange", function () { if (gwBadge && gwBadge.parentNode) setGwCount(+gwBadge.textContent || 9); });

  var avatarBtn = head ? head.querySelector(".mk-avatar") : null;
  var avatarMenu = avatarBtn ? initMenu(avatarBtn) : null;
  if (avatarBtn && window.fetch && auth) {
    reportLogin(takeLoginFlag());
    fetch(AUTH_STATE, { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; })
      .then(function (s) {
        window.MK_SESSION = s;
        try { document.dispatchEvent(new CustomEvent("mk:session", { detail: s })); } catch (_) {}
        var invited = takeInvite();
        if (!s || !s.roblox) return;
        if (s.user) {
          showUser(avatarBtn, avatarMenu, s.user, s.admin ? "admin" : s.moderator ? "support" : "");
          startUnread(s.unread);
        }
        else if (s.roblox_public || invited) loginDirect(avatarBtn);
      })
      .catch(function () {});
  }

  var tip = null;
  var tipFor = null;
  var tipPinned = false;

  function badgeOf(node) {
    return node && node.closest ? node.closest(".nx-nick-badge") : null;
  }

  function showTip(badge, pinned) {
    if (!tip) {
      tip = document.createElement("div");
      tip.className = "nx-nick-tip";
      tip.setAttribute("aria-hidden", "true");
      document.body.appendChild(tip);
    }
    tip.textContent = tx(badge.getAttribute("data-tip")) || "";
    var r = badge.getBoundingClientRect();
    var below = r.top < 56;
    tip.classList.toggle("is-below", below);
    tip.style.left = Math.round(r.left + r.width / 2) + "px";
    tip.style.top = Math.round(below ? r.bottom : r.top) + "px";
    tip.hidden = false;
    tipFor = badge;
    tipPinned = pinned;
  }

  function hideTip() {
    if (tip) tip.hidden = true;
    tipFor = null;
    tipPinned = false;
  }

  document.addEventListener("click", function (e) {
    var badge = badgeOf(e.target);
    if (!badge) {
      if (tipPinned) hideTip();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    if (tipFor === badge && tipPinned) hideTip();
    else showTip(badge, true);
  }, true);

  document.addEventListener("pointerover", function (e) {
    if (e.pointerType !== "mouse" || tipPinned) return;
    var badge = badgeOf(e.target);
    if (badge && badge !== tipFor) showTip(badge, false);
  });

  document.addEventListener("pointerout", function (e) {
    if (e.pointerType !== "mouse" || tipPinned || !tipFor) return;
    if (badgeOf(e.target) === tipFor && !tipFor.contains(e.relatedTarget)) hideTip();
  });

  document.addEventListener("focusin", function (e) {
    if (e.target.classList && e.target.classList.contains("nx-nick-badge")) showTip(e.target, false);
  });

  document.addEventListener("focusout", function (e) {
    if (!tipPinned && tipFor && e.target === tipFor) hideTip();
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && tipFor) hideTip();
  });

  document.addEventListener("scroll", function () { if (tipFor) hideTip(); }, true);
  window.addEventListener("resize", function () { if (tipFor) hideTip(); });
})();
