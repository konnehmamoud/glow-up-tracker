/* "Put me on your home screen" card.
   Shows only in a phone browser. Never shows inside the installed app.
   iPhone: shown until the player starts, because Safari and the home-screen app keep separate progress.
   Android: the installed app shares progress with Chrome, so it can show any time until dismissed. */
(function () {
  'use strict';

  var el = document.getElementById('install');
  if (!el) return;

  var DISMISS_KEY = 'glowup-install-dismissed';
  var ua = navigator.userAgent || '';

  function mq(q) { return !!(window.matchMedia && window.matchMedia(q).matches); }
  var installed = mq('(display-mode: standalone)') || mq('(display-mode: fullscreen)') ||
    mq('(display-mode: minimal-ui)') || window.navigator.standalone === true;
  if (installed) return;

  var isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/i.test(ua);
  if (!isIOS && !isAndroid) return;

  // In-app browsers (Instagram, TikTok, Facebook, Gmail and others) can't add to the home screen.
  var inApp = /FBAN|FBAV|FB_IAB|Instagram|Line\/|Snapchat|TikTok|musical_ly|Bytedance|Twitter|LinkedInApp|GSA\/|Pinterest|GmailApp/i.test(ua) ||
    (isAndroid && /; wv\)/.test(ua)) ||
    (isIOS && !/Safari\//.test(ua));

  var deferredPrompt = null;

  function dismissed() {
    try { return window.localStorage.getItem(DISMISS_KEY) === '1'; } catch (e) { return false; }
  }
  function setDismissed() {
    try { window.localStorage.setItem(DISMISS_KEY, '1'); } catch (e) {}
  }
  function started() {
    try {
      var s = window.GlowStore && window.GlowStore.load();
      return !!(s && s.start);
    } catch (e) { return false; }
  }

  function icon(id) {
    return '<svg class="ico ico-inline" aria-hidden="true"><use href="#' + id + '"/></svg>';
  }
  function steps(list) {
    return '<ol class="steps" role="list">' + list.map(function (s, i) {
      return '<li><span class="step-n">' + (i + 1) + '</span><div>' + s + '</div></li>';
    }).join('') + '</ol>';
  }

  function render() {
    if (dismissed() || (isIOS && started())) { el.hidden = true; return; }

    var head =
      '<div class="install-head">' +
        '<span class="install-badge" aria-hidden="true"><svg class="ico"><use href="#i-phone"/></svg></span>' +
        '<div>' +
          '<p class="kicker">' + (started() ? 'Quick tip' : 'Before you start') + '</p>' +
          '<h2 id="install-h" class="install-title">Put the tracker on your home screen</h2>' +
        '</div>' +
      '</div>';

    var body = '';
    var actions = '';

    if (isIOS) {
      body += '<p class="muted">It opens like an app, with its own icon. <b>Do this before you start Day 1.</b> On iPhone, progress you make here in the browser doesn\'t move over to the home-screen app.</p>';
      var ios = [];
      if (inApp) ios.push('<b>Open this page in Safari.</b> Tap ' + icon('i-dots') + ' or the compass icon, then Open in Safari. No option? Copy the link below and paste it into Safari.');
      ios.push('<b>Tap Share</b> ' + icon('i-share') + ' in Safari\'s bottom bar, or under the ••• button.');
      ios.push('<b>Tap Add to Home Screen</b>, then Add. Scroll down the list if you don\'t see it.');
      ios.push('<b>Open Glow Up from your home screen</b> and start Day 1 there.');
      body += steps(ios);
      if (inApp) actions += '<button class="btn btn-line" type="button" data-install-copy>Copy the link</button>';
      actions += '<button class="btn btn-ghost" type="button" data-install-skip>Skip, I\'ll use it in the browser</button>';
    } else {
      body += '<p class="muted">It gets its own icon and opens like an app. Your progress comes with it.</p>';
      if (deferredPrompt && !inApp) {
        actions += '<button class="btn btn-primary" type="button" data-install-go>Install the app</button>';
      } else {
        var and = [];
        if (inApp) and.push('<b>Open this page in Chrome.</b> Tap ' + icon('i-dots') + ', then Open in Chrome or Open in browser. No option? Copy the link below and paste it into Chrome.');
        and.push('<b>Tap ' + icon('i-dots') + '</b> at the top right of Chrome.');
        and.push('<b>Tap Add to Home screen</b> or <b>Install app</b>, then Install.');
        body += steps(and);
        if (inApp) actions += '<button class="btn btn-line" type="button" data-install-copy>Copy the link</button>';
      }
      actions += '<button class="btn btn-ghost" type="button" data-install-skip>Not now</button>';
    }

    el.innerHTML = head + body + '<div class="install-actions">' + actions + '</div>';
    el.hidden = false;
  }

  el.addEventListener('click', function (e) {
    var t = e.target.closest('button');
    if (!t) return;
    if (t.hasAttribute('data-install-skip')) {
      setDismissed();
      el.hidden = true;
    } else if (t.hasAttribute('data-install-go') && deferredPrompt) {
      var p = deferredPrompt;
      deferredPrompt = null;
      p.prompt();
      if (p.userChoice) {
        p.userChoice.then(function (r) {
          if (r && r.outcome === 'accepted') el.hidden = true; else render();
        });
      }
    } else if (t.hasAttribute('data-install-copy')) {
      var url = window.location.href.split('#')[0];
      var done = function () {
        t.textContent = 'Link copied';
        setTimeout(function () { t.textContent = 'Copy the link'; }, 2000);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done, function () { window.prompt('Copy this link:', url); });
      } else {
        window.prompt('Copy this link:', url);
      }
    }
  });

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    render();
  });
  window.addEventListener('appinstalled', function () { el.hidden = true; });

  // On iPhone the card goes away once Day 1 starts in the browser.
  var startBtn = document.getElementById('btn-start');
  if (startBtn) startBtn.addEventListener('click', function () { setTimeout(render, 0); });

  render();
})();
