(function () {
  'use strict';

  var LANG_KEY = 'nexus-lang-v1';
  var ABOUT_MAX = 280;
  var ABOUT_URL = '/api/profile-about.php';
  var TITLE_URL = '/api/title-pick.php';

  var i18n = window.I18N;
  var auth = window.MKAuth;
  function siteUrl(path) { return i18n && i18n.url ? i18n.url(path) : path; }

  function $(id) { return document.getElementById(id); }

  var gate   = $('pfGate');
  var card   = $('pfCard');
  var toggle = $('pfMenuToggle');
  var list   = $('pfMenuList');

  var aboutInput = $('pfAboutInput');
  var aboutSave  = $('pfAboutSave');
  var aboutCount = $('pfAboutCount');
  var aboutState = $('pfAboutStatus');

  var savedAbout = aboutInput ? aboutInput.value : '';

  function lang() { return window.I18N ? window.I18N.pageLang() : 'ru'; }
  function tx(key, fallback) { return i18n ? i18n.t(key, lang()) : fallback; }

  function syncMenuLabel() {
    if (!toggle) { return; }
    var open = toggle.getAttribute('aria-expanded') === 'true';
    toggle.setAttribute('aria-label', open
      ? tx('profile.menuCollapse', 'Свернуть меню профиля')
      : tx('profile.menuExpand', 'Развернуть меню профиля'));
    toggle.title = toggle.getAttribute('aria-label');
  }

  function renderAuth(authed) {
    if (gate) { gate.hidden = !!authed; }
    if (card) { card.hidden = !authed; }
  }

  document.addEventListener('mk:profiledata', function (e) {
    renderAuth(!!(e.detail && e.detail.authed));
  });

  function aboutLength(text) {
    return Array.from ? Array.from(text).length : text.length;
  }

  function setAboutStatus(key, fallback, isError) {
    if (!aboutState) { return; }
    if (!key) {
      aboutState.textContent = '';
      aboutState.removeAttribute('data-i18n');
      aboutState.classList.remove('is-error');
      return;
    }
    aboutState.textContent = tx(key, fallback);
    aboutState.setAttribute('data-i18n', key);
    aboutState.classList.toggle('is-error', !!isError);
  }

  function syncAbout() {
    if (!aboutInput) { return; }
    var n = aboutLength(aboutInput.value);
    if (aboutCount) {
      aboutCount.textContent = n + ' / ' + ABOUT_MAX;
      aboutCount.classList.toggle('is-over', n > ABOUT_MAX);
    }
    if (aboutSave) {
      aboutSave.disabled = n > ABOUT_MAX || aboutInput.value === savedAbout;
    }
  }

  function saveAbout() {
    if (!aboutInput || !aboutSave || aboutSave.disabled) { return; }
    var sent = aboutInput.value;
    aboutSave.disabled = true;
    setAboutStatus('profile.aboutSaving', 'Сохраняем…', false);

    fetch(ABOUT_URL, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ about: sent })
    }).then(function (res) {
      if (res.status === 401) {
        renderAuth(false);
        return null;
      }
      if (res.status === 429) {
        setAboutStatus('profile.aboutTooOften', 'Слишком часто — попробуйте позже', true);
        return null;
      }
      if (res.status === 503) {
        setAboutStatus('profile.aboutUnavailable', 'Пока не сохраняется — раздел ещё не подключён', true);
        return null;
      }
      if (!res.ok) {
        setAboutStatus('profile.aboutError', 'Не удалось сохранить', true);
        return null;
      }
      return res.json();
    }).then(function (data) {
      if (!data || !data.ok) { syncAbout(); return; }
      savedAbout = data.about || '';
      if (aboutInput.value === sent) { aboutInput.value = savedAbout; }
      setAboutStatus('profile.aboutSaved', 'Сохранено', false);
      syncAbout();
    }).catch(function () {
      setAboutStatus('profile.aboutError', 'Не удалось сохранить', true);
      syncAbout();
    });
  }

  if (aboutInput) {
    aboutInput.addEventListener('input', function () {
      setAboutStatus('', '', false);
      syncAbout();
    });
    syncAbout();
  }
  if (aboutSave) { aboutSave.addEventListener('click', saveAbout); }

  var titleBox   = $('pfTitles');
  var titleState = $('pfTlStatus');
  var titleMain  = $('pfTitleMain');
  var titleBusy  = false;

  function setTitleStatus(key, fallback) {
    if (!titleState) { return; }
    if (!key) {
      titleState.textContent = '';
      titleState.removeAttribute('data-i18n');
      return;
    }
    titleState.textContent = tx(key, fallback);
    titleState.setAttribute('data-i18n', key);
  }

  function showMainTitle(btn) {
    titleBox.querySelectorAll('.pf-tl-item[aria-pressed]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b === btn));
    });
    var chip = btn.querySelector('.nx-title');
    var head = titleMain ? titleMain.querySelector('.nx-title') : null;
    if (chip && head) {
      head.setAttribute('data-kind', chip.getAttribute('data-kind'));
      head.className = chip.className;
      head.style.cssText = chip.style.cssText;
      head.textContent = chip.textContent;
    }
  }

  function pickTitle(btn) {
    if (titleBusy || btn.getAttribute('aria-pressed') === 'true') { return; }
    var was = titleBox.querySelector('.pf-tl-item[aria-pressed="true"]');
    var fail = function (key, fallback) {
      if (was) { showMainTitle(was); }
      setTitleStatus(key, fallback);
    };
    titleBusy = true;
    titleBox.setAttribute('aria-busy', 'true');
    setTitleStatus('', '');
    showMainTitle(btn);

    fetch(TITLE_URL, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: btn.getAttribute('data-kind') })
    }).then(function (res) {
      if (res.status === 401) {
        renderAuth(false);
      } else if (res.status === 429) {
        fail('profile.aboutTooOften', 'Слишком часто — попробуйте позже');
      } else if (res.status === 503) {
        fail('profile.aboutUnavailable', 'Пока не сохраняется — раздел ещё не подключён');
      } else if (!res.ok) {
        fail('profile.aboutError', 'Не удалось сохранить');
      }
    }).catch(function () {
      fail('profile.aboutError', 'Не удалось сохранить');
    }).then(function () {
      titleBusy = false;
      titleBox.removeAttribute('aria-busy');
    });
  }

  if (titleBox) {
    titleBox.addEventListener('click', function (e) {
      var btn = e.target.closest('.pf-tl-item[aria-pressed]');
      if (btn) { pickTitle(btn); }
    });
  }

  var out  = $('pfLogout');
  var swap = $('pfSwitch');

  function leaving() {
    if (out)  { out.disabled = true; }
    if (swap) { swap.disabled = true; }
  }

  if (auth) {
    if (out) {
      out.addEventListener('click', function () {
        leaving();
        auth.logout(function () { location.assign('/'); });
      });
    }
    if (swap) {
      swap.addEventListener('click', function () {
        leaving();
        auth.switchAccount(siteUrl('/profile'));
      });
    }
  } else {
    leaving();
  }

  if (i18n) {
    var stored = null;
    try { stored = localStorage.getItem(LANG_KEY); } catch (e) {}
    var current = i18n.pickLang(stored, navigator.language);

    var apply = function (next) {
      if (next) {
        current = next;
        try { localStorage.setItem(LANG_KEY, current); } catch (e) {}
      }
      document.documentElement.lang = current;

      document.querySelectorAll('[data-i18n]').forEach(function (el) {
        el.textContent = i18n.t(el.dataset.i18n, current);
      });
      document.querySelectorAll('[data-i18n-title]').forEach(function (el) {
        el.title = i18n.t(el.dataset.i18nTitle, current);
      });
      document.querySelectorAll('[data-i18n-label]').forEach(function (el) {
        el.setAttribute('aria-label', i18n.t(el.dataset.i18nLabel, current));
      });
      document.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
        el.placeholder = i18n.t(el.dataset.i18nPlaceholder, current);
      });
      document.querySelectorAll('#langSwitch [data-lang]').forEach(function (b) {
        var on = b.dataset.lang === current;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', String(on));
      });

      syncMenuLabel();

      document.dispatchEvent(new CustomEvent('mk:langchange', { detail: { lang: current } }));
    };

    var box = $('langSwitch');
    if (box) {
      box.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-lang]');
        if (btn) { apply(btn.dataset.lang); }
      });
    }

    apply();
  }

  function postJson(url, payload) {
    return fetch(url, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (data) {
        return { ok: res.ok, status: res.status, data: data };
      });
    }).catch(function () {
      return { ok: false, status: 0, data: null };
    });
  }

  var blockBtn = $('pfBlock');

  function paintBlock(on) {
    var key = on ? 'chat.unblock' : 'chat.block';
    blockBtn.setAttribute('data-blocked', on ? 'true' : 'false');
    blockBtn.setAttribute('data-i18n', key);
    blockBtn.textContent = tx(key, on ? 'Разблокировать' : 'Заблокировать');
  }

  if (blockBtn) {
    blockBtn.addEventListener('click', function () {
      var on = blockBtn.getAttribute('data-blocked') !== 'true';
      if (on) {
        var nick = blockBtn.getAttribute('data-nick') || '';
        var ask = i18n
          ? i18n.t('chat.blockConfirm', lang(), { nick: nick })
          : 'Заблокировать ' + nick + '?';
        if (!window.confirm(ask)) { return; }
      }
      blockBtn.disabled = true;
      postJson('/api/block.php', { user: blockBtn.getAttribute('data-user'), block: on }).then(function (r) {
        blockBtn.disabled = false;
        if (r.ok && r.data && r.data.ok) {
          paintBlock(!!r.data.blocked);
          return;
        }
        window.alert(r.status === 429
          ? tx('chat.tooFast', 'Слишком часто. Подождите немного.')
          : tx('chat.blockFailed', 'Не получилось. Попробуйте ещё раз.'));
      });
    });
  }

  var blocksOpen  = $('pfBlocksOpen');
  var blocksBox   = $('pfBlocks');
  var blocksList  = $('pfBlocksList');
  var blocksState = $('pfBlocksState');
  var blocksClose = $('pfBlocksClose');
  var blocksSeq   = 0;
  var blocksBack  = null;

  function setBlocksState(key, fallback) {
    if (!key) {
      blocksState.hidden = true;
      blocksState.textContent = '';
      blocksState.removeAttribute('data-i18n');
      return;
    }
    blocksState.hidden = false;
    blocksState.textContent = tx(key, fallback);
    blocksState.setAttribute('data-i18n', key);
  }

  function blocksEmpty() {
    if (!blocksList.children.length) {
      setBlocksState('profile.blocksEmpty', 'Список пуст. Заблокировать игрока можно в его профиле или в шапке чата.');
    }
  }

  function blocksRow(u) {
    var li = document.createElement('li');
    li.className = 'pf-blocks-item';

    var who = document.createElement('a');
    who.className = 'pf-blocks-user';
    who.href = siteUrl('/profile') + '?id=' + encodeURIComponent(u.id);

    var ava = document.createElement('span');
    ava.className = 'pf-blocks-ava';
    if (u.avatar) {
      var img = document.createElement('img');
      img.referrerPolicy = 'no-referrer';
      img.addEventListener('error', function () { this.remove(); });
      img.src = u.avatar;
      img.alt = '';
      ava.appendChild(img);
    }
    who.appendChild(ava);

    var names = document.createElement('span');
    names.className = 'pf-blocks-names';
    var nick = document.createElement('span');
    nick.className = 'pf-blocks-nick';
    nick.textContent = u.nick;
    var handle = document.createElement('span');
    handle.className = 'pf-blocks-handle';
    handle.textContent = u.handle;
    names.appendChild(nick);
    names.appendChild(handle);
    who.appendChild(names);
    li.appendChild(who);

    var undo = document.createElement('button');
    undo.type = 'button';
    undo.className = 'pf-notify-off pf-blocks-undo';
    undo.setAttribute('data-i18n', 'chat.unblock');
    undo.textContent = tx('chat.unblock', 'Разблокировать');
    undo.addEventListener('click', function () {
      undo.disabled = true;
      postJson('/api/block.php', { user: u.id, block: false }).then(function (r) {
        if (r.ok && r.data && r.data.ok) {
          var next = li.nextElementSibling || li.previousElementSibling;
          li.remove();
          setBlocksState('', '');
          blocksEmpty();
          (next ? next.querySelector('button') : blocksClose).focus();
          return;
        }
        undo.disabled = false;
        setBlocksState(r.status === 429 ? 'chat.tooFast' : 'chat.blockFailed',
          r.status === 429 ? 'Слишком часто. Подождите немного.' : 'Не получилось. Попробуйте ещё раз.');
      });
    });
    li.appendChild(undo);
    return li;
  }

  function loadBlocks() {
    var mine = ++blocksSeq;
    blocksList.textContent = '';
    setBlocksState('profile.blocksLoading', 'Загружаем…');
    fetch('/api/block.php', { cache: 'no-store' }).then(function (res) {
      if (!res.ok) { throw new Error('HTTP ' + res.status); }
      return res.json();
    }).then(function (d) {
      if (mine !== blocksSeq) { return; }
      if (!d || !d.ok) { throw new Error('bad'); }
      (d.items || []).forEach(function (u) { blocksList.appendChild(blocksRow(u)); });
      setBlocksState('', '');
      blocksEmpty();
    }).catch(function () {
      if (mine !== blocksSeq) { return; }
      setBlocksState('profile.blocksFailed', 'Не удалось загрузить список. Попробуйте ещё раз.');
    });
  }

  function blocksShow(open) {
    if (open === !blocksBox.hidden) { return; }
    blocksBox.hidden = !open;
    blocksOpen.setAttribute('aria-expanded', open ? 'true' : 'false');
    document.documentElement.classList.toggle('pf-blocks-on', open);
    if (open) {
      blocksBack = document.activeElement;
      loadBlocks();
      blocksClose.focus();
      return;
    }
    blocksSeq++;
    if (blocksBack && blocksBack.focus) { blocksBack.focus(); }
  }

  if (blocksOpen && blocksBox && blocksList && blocksState && blocksClose) {
    blocksOpen.addEventListener('click', function () { blocksShow(true); });
    blocksClose.addEventListener('click', function () { blocksShow(false); });
    blocksBox.addEventListener('click', function (e) {
      if (e.target === blocksBox) { blocksShow(false); }
    });
    document.addEventListener('keydown', function (e) {
      if (blocksBox.hidden) { return; }
      if (e.key === 'Escape') { blocksShow(false); return; }
      if (e.key !== 'Tab') { return; }
      var all = blocksBox.querySelectorAll('a[href], button:not([disabled])');
      if (!all.length) { return; }
      var first = all[0];
      var last = all[all.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (!blocksBox.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    });
  }

  if (toggle && list) {
    var menu = toggle.closest('.pf-menu');
    var still = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    var running = null;
    var turn = 0;

    var size = function () {
      var r = menu.getBoundingClientRect();
      return { width: r.width + 'px', height: r.height + 'px' };
    };

    var setMenu = function (open, instant) {
      var mine = ++turn;
      var from = size();
      if (running) { running.cancel(); running = null; }

      toggle.setAttribute('aria-expanded', String(open));
      syncMenuLabel();
      menu.classList.remove('is-opening', 'is-closing', 'is-animating');
      menu.classList.toggle('is-closed', !open);
      list.hidden = !open;

      if (instant || !menu.animate || (still && still.matches)) { return; }

      var to = size();
      if (!open) { list.hidden = false; }
      void menu.offsetWidth;
      menu.classList.add('is-animating', open ? 'is-opening' : 'is-closing');

      var ease = getComputedStyle(document.documentElement).getPropertyValue('--ease-slow').trim();
      try {
        running = menu.animate([from, to], { duration: 1250, easing: ease || 'ease-out' });
      } catch (_) {
        running = menu.animate([from, to], { duration: 1250, easing: 'ease-out' });
      }
      running.onfinish = function () {
        if (mine !== turn) { return; }
        running = null;
        menu.classList.remove('is-animating', 'is-closing');
        if (!open) { list.hidden = true; }
      };
    };

    if (window.matchMedia && window.matchMedia('(max-width: 900px)').matches) {
      setMenu(false, true);
    }
    menu.classList.add('is-ready');

    toggle.addEventListener('click', function () {
      setMenu(toggle.getAttribute('aria-expanded') !== 'true');
    });
  }

  var photo = document.getElementById('pfAvatar');
  if (photo) {
    var noPhoto = function () {
      photo.parentNode.classList.remove('has-photo');
      photo.hidden = true;
    };
    if (photo.complete && !photo.naturalWidth) { noPhoto(); }
    else { photo.addEventListener('error', noPhoto); }
  }
})();
