/* 90-Day Glow Up Tracker: game logic. Rules match the roadmap PDF. */
(function () {
  'use strict';

  var Store = window.GlowStore;
  var TOTAL = 90;

  var HABITS = [
    { name: 'Skin routine', hint: 'Wash your face and use lotion, morning and night.' },
    { name: 'Track your food', hint: 'Log it in MyFitnessPal. Hit your calories and protein.' },
    { name: 'Walk 8,000 steps', hint: 'Your phone counts them for you.' },
    { name: 'Work out on your gym days', hint: 'Log it in Strong. Rest day? This one counts as done.' },
    { name: 'Get to bed on time', hint: 'Sleep 7 to 9 hours.' }
  ];

  var PRIZES = [
    { id: 'rest', name: 'Rest day', desc: 'Skip one workout. Your streak stays safe.' },
    { id: 'meal', name: 'Favorite meal', desc: 'One meal you love. One meal, not a whole day.' },
    { id: 'clothes', name: 'New piece of clothing', desc: 'Something that fits your new body.' },
    { id: 'haircut', name: 'Fresh haircut', desc: 'Book a cut or a line-up.' },
    { id: 'mystery', name: 'Mystery prize', desc: 'Reply \u201cCHEST\u201d to Mamoud\u2019s email. He\u2019ll send you something that\u2019s not in the guide.' }
  ];

  var RANKS = [
    { name: 'Rookie', at: 1 },
    { name: 'Grinder', at: 7 },
    { name: 'Contender', at: 30 },
    { name: 'Glowed Up', at: 60 },
    { name: 'Main Character', at: 90 }
  ];

  var FREE_DAYS = [7, 14, 21, 60];
  var TEST_DAYS = {
    30: { name: 'The Mirror', text: 'Take your photos again. Put them next to Day 1. What changed? What didn\u2019t? Write it down.' },
    90: { name: 'The Reveal', text: 'Same spot, same light as Day 1. Put the photos side by side. That\u2019s your trophy.' }
  };

  var ROAD = [
    { from: 1, to: 7, label: 'Step 1', name: 'The Reset', pin: '1' },
    { from: 8, to: 14, label: 'Step 2', name: 'The Engine', pin: '2' },
    { from: 15, to: 21, label: 'Step 3', name: 'The Look', pin: '3' },
    { from: 22, to: 29, label: 'Step 4', name: 'Presence', pin: '4' },
    { from: 30, to: 30, label: 'Test 1', name: 'The Mirror', test: true },
    { from: 31, to: 60, label: 'Step 5', name: 'Dial In', pin: '5' },
    { from: 61, to: 89, label: 'Step 6', name: 'Push', pin: '6' },
    { from: 90, to: 90, label: 'Final test', name: 'The Reveal', test: true }
  ];

  var $ = function (id) { return document.getElementById(id); };
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var testMode = Store.preview || /[?&]test=1\b/.test(window.location.search);

  /* ---------- State ---------- */
  function fresh() { return { v: 1, start: null, offset: 0, days: {}, prizes: [], checkins: {} }; }

  function sane(s) {
    if (!s || typeof s !== 'object' || s.v !== 1) return fresh();
    if (!s.days || typeof s.days !== 'object') s.days = {};
    if (!Array.isArray(s.prizes)) s.prizes = [];
    if (!s.checkins || typeof s.checkins !== 'object') s.checkins = {};
    if (typeof s.offset !== 'number') s.offset = 0;
    return s;
  }

  var state = sane(Store.load());
  var view = 'today';
  var spinning = false;
  var freshBox = 0;
  var shownWeek = 0;
  var prev = { days: null, stars: null, prizes: null, streak: null };
  var lastDay = 0;

  function save() { Store.save(state); }

  /* ---------- Dates ---------- */
  function iso(d) {
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }
  function dayIndex(isoStr) {
    var p = isoStr.split('-');
    return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000);
  }
  function now() {
    var d = new Date();
    d.setDate(d.getDate() + (state.offset || 0));
    return d;
  }
  function todayN() {
    if (!state.start) return 0;
    return dayIndex(iso(now())) - dayIndex(state.start) + 1;
  }

  /* ---------- Derived ---------- */
  function dayRec(n) {
    if (!state.days[n]) state.days[n] = { h: [false, false, false, false, false], done: false, roll: null };
    return state.days[n];
  }
  function isDone(n) { return !!(state.days[n] && state.days[n].done); }
  function isStar(n) { return isDone(n) && state.days[n].roll === 6; }
  function isFree(n) { return FREE_DAYS.indexOf(n) !== -1; }
  function countDone() { var c = 0; for (var n = 1; n <= TOTAL; n++) if (isDone(n)) c++; return c; }
  function countStars() { var c = 0; for (var n = 1; n <= TOTAL; n++) if (isStar(n)) c++; return c; }
  function prizesEarned() {
    var c = Math.floor(countStars() / 3);
    FREE_DAYS.forEach(function (n) { if (isDone(n)) c++; });
    return c;
  }
  function prizesToPick() { return Math.max(0, prizesEarned() - state.prizes.length); }
  function streak() {
    var t = Math.min(todayN(), TOTAL), n = isDone(t) ? t : t - 1, c = 0;
    while (n >= 1 && isDone(n)) { c++; n--; }
    return c;
  }
  function rankIndex(done) {
    var idx = 0;
    for (var i = 0; i < RANKS.length; i++) if (done >= RANKS[i].at) idx = i;
    return idx;
  }
  function yesterdayOpen() {
    var t = todayN();
    return t >= 2 && t - 1 <= TOTAL && !isDone(t - 1);
  }
  function finished() { return todayN() > TOTAL; }
  function activeDay() {
    var t = todayN();
    return view === 'yesterday' ? t - 1 : t;
  }
  function roadFor(n) {
    for (var i = 0; i < ROAD.length; i++) if (n >= ROAD[i].from && n <= ROAD[i].to) return ROAD[i];
    return ROAD[ROAD.length - 1];
  }
  function weekNo() { return Math.max(1, Math.ceil(Math.min(Math.max(todayN(), 1), TOTAL) / 7)); }

  /* ---------- Small helpers ---------- */
  function icon(id, cls) { return '<svg class="ico' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="#i-' + id + '"/></svg>'; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }

  var toastTimer = 0;
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2800);
  }

  function setNum(id, key, val) {
    var el = $(id);
    el.textContent = val;
    if (prev[key] !== null && prev[key] !== val && val > prev[key]) {
      el.classList.remove('bump');
      void el.offsetWidth;
      el.classList.add('bump');
    }
    prev[key] = val;
  }

  /* ---------- Render: scores + rank ---------- */
  function renderScores() {
    var done = countDone();
    setNum('s-days', 'days', done);
    setNum('s-stars', 'stars', countStars());
    setNum('s-prizes', 'prizes', state.prizes.length);
    setNum('s-streak', 'streak', streak());

    var idx = rankIndex(done), cur = RANKS[idx], next = RANKS[idx + 1];
    $('rank-name').textContent = cur.name;
    var pct;
    if (!next) {
      $('rank-next').textContent = 'Top rank. You did it.';
      pct = 100;
    } else {
      var base = idx === 0 ? 0 : cur.at;
      pct = Math.max(0, Math.min(100, Math.round(((done - base) / (next.at - base)) * 100)));
      $('rank-next').textContent = plural(next.at - done, 'more day') + ' to ' + next.name;
    }
    $('rank-fill').style.width = pct + '%';
    $('rank-bar').setAttribute('aria-valuenow', pct);

    $('rank-steps').innerHTML = RANKS.map(function (r, i) {
      var cls = i === idx ? 'now' : (i < idx ? 'got' : '');
      return '<li class="' + cls + '"><b>' + esc(r.name) + '</b><span>Day ' + r.at + '</span></li>';
    }).join('');
  }

  /* ---------- Render: today card ---------- */
  function renderToday() {
    var t = todayN();
    var tabs = $('daytabs');
    if (view === 'yesterday' && !(t >= 2 && t - 1 <= TOTAL)) view = 'today';

    var showTabs = yesterdayOpen() || view === 'yesterday';
    tabs.hidden = !showTabs || (finished() && !yesterdayOpen() && view !== 'yesterday');
    Array.prototype.forEach.call(tabs.querySelectorAll('.daytab'), function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-view') === view));
    });

    var endView = finished() && view === 'today';
    $('finish').hidden = !endView;
    $('habits').hidden = endView;
    $('machine').hidden = endView;
    $('special').hidden = true;
    $('notice').hidden = true;

    if (endView) {
      $('today-step').textContent = 'Day 90 is behind you';
      $('today-h').textContent = 'You finished the 90 days';
      $('finish-text').innerHTML = 'You checked <b>' + countDone() + ' of 90</b> boxes and won <b>' + plural(countStars(), 'star') +
        '</b>. Put your Day 90 photo next to your Day 1 photo. That\u2019s your trophy.';
      return;
    }

    var n = activeDay();
    var rec = dayRec(n);
    var road = roadFor(n);
    $('today-step').textContent = road.label + ' \u00b7 ' + road.name;
    $('today-h').textContent = 'Day ' + n + (view === 'yesterday' ? ' (yesterday)' : '');

    // Notice
    var notice = $('notice');
    if (view === 'yesterday') {
      notice.textContent = 'You\u2019re filling in yesterday. You have until midnight tonight.';
      notice.hidden = false;
    } else if (yesterdayOpen() && !rec.done) {
      notice.textContent = 'Yesterday\u2019s box is still empty. You can fill it in until midnight. Don\u2019t miss two in a row.';
      notice.hidden = false;
    }

    // Special days
    var sp = $('special');
    if (isFree(n)) {
      sp.className = 'special is-prize';
      sp.innerHTML = icon('gift') + '<div><b>Free prize day</b><span>Do your 5 habits, then pick a prize. No roll needed.</span></div>';
      sp.hidden = false;
    } else if (TEST_DAYS[n]) {
      sp.className = 'special is-test';
      sp.innerHTML = icon('camera') + '<div><b>Photo test: ' + esc(TEST_DAYS[n].name) + '</b><span>' + esc(TEST_DAYS[n].text) + '</span></div>';
      sp.hidden = false;
    } else if (n === 1) {
      sp.className = 'special is-test';
      sp.innerHTML = icon('camera') + '<div><b>Take your Day 1 photos</b><span>Front, side, back and face. Same spot, same light. Don\u2019t flex. No filters.</span></div>';
      sp.hidden = false;
    }

    // Habits
    $('habits').innerHTML = HABITS.map(function (h, i) {
      var on = rec.done || rec.h[i];
      return '<li><label class="habit' + (on ? ' on' : '') + (rec.done ? ' locked' : '') + '">' +
        '<input type="checkbox" data-h="' + i + '"' + (on ? ' checked' : '') + (rec.done ? ' disabled' : '') + '>' +
        '<span class="tick" aria-hidden="true">' + icon('check') + '</span>' +
        '<span class="habit-text"><span class="habit-name">' + esc(h.name) + '</span><span class="habit-hint">' + esc(h.hint) + '</span></span>' +
        '</label></li>';
    }).join('');

    renderMachine();
  }

  function setReel(text, six) {
    $('reel').style.transform = '';
    $('reel').innerHTML = '<span class="cell' + (six ? ' six' : '') + '">' + text + '</span>';
  }

  function renderMachine() {
    if (spinning) return;
    var n = activeDay(), t = todayN(), rec = dayRec(n);
    var m = $('machine'), btn = $('btn-roll'), res = $('result');
    var free = isFree(n);
    var count = rec.h.filter(Boolean).length;
    m.className = 'machine';
    $('reel-window').hidden = free;
    $('marquee-text').textContent = free ? 'Free prize day' : 'Roll a 6 = jackpot';
    btn.disabled = true;
    btn.setAttribute('data-mode', '');

    if (rec.done) {
      var tail = n >= TOTAL ? 'That was the last box.' : (view === 'yesterday' ? 'Now go get today\u2019s box.' : 'Come back tomorrow for Day ' + (n + 1) + '.');
      if (free) {
        res.innerHTML = '<b>Day ' + n + ' done</b>Free prize earned. ' + tail;
      } else if (rec.roll === 6) {
        m.classList.add('jackpot');
        setReel('6', true);
        res.innerHTML = '<b>Jackpot</b>You rolled a 6. Star added to Day ' + n + '. ' + tail;
      } else {
        setReel(String(rec.roll || '\u2713'), false);
        res.innerHTML = '<b>You rolled a ' + rec.roll + '</b>Box checked. No star this time. ' + tail;
      }
      if (view === 'yesterday' && t <= TOTAL) {
        btn.disabled = false;
        btn.textContent = 'Go to today';
        btn.setAttribute('data-mode', 'goto');
      } else {
        btn.textContent = n >= TOTAL ? 'Day 90 done' : 'Next roll unlocks tomorrow';
      }
    } else if (count === 5) {
      m.classList.add('ready');
      setReel('?', false);
      res.innerHTML = '<b>Perfect day</b>' + (free ? 'Check your box and take your prize.' : 'You earned your roll.');
      btn.disabled = false;
      btn.textContent = free ? 'Claim your free prize' : 'Roll';
      btn.setAttribute('data-mode', free ? 'claim' : 'roll');
    } else {
      m.classList.add('locked');
      setReel('?', false);
      res.textContent = count + ' of 5 done';
      btn.textContent = free ? 'Do all 5 to unlock your prize' : 'Do all 5 to unlock your roll';
    }

    var skip = $('btn-skip');
    skip.hidden = !testMode || finished();
    skip.textContent = Store.preview ? 'Skip to tomorrow (preview only)' : 'Skip to tomorrow (test mode)';
  }

  /* ---------- Render: board ---------- */
  function renderBoard() {
    var t = todayN(), html = '';
    for (var n = 1; n <= TOTAL; n++) {
      var done = isDone(n), star = isStar(n), free = isFree(n), test = !!TEST_DAYS[n];
      var missed = !done && n < t - 1;
      var cls = 'box', label = 'Day ' + n, inner;
      if (free) { cls += ' prize'; label += ', free prize day'; }
      if (test) { cls += ' test'; label += ', photo test day'; }
      if (star) { cls += ' done star'; label += ', done, rolled a 6'; inner = icon('star'); }
      else if (done) { cls += ' done'; label += ', done'; inner = icon('check'); }
      else if (free || test) { inner = '<span class="stack"><span class="n">' + n + '</span>' + icon(free ? 'gift' : 'camera') + '</span>'; }
      else { inner = '<span class="n">' + n + '</span>'; }
      if (missed) { cls += ' missed'; label += ', missed'; }
      if (n === t) { cls += ' now'; label += ', today'; }
      if (n === freshBox) cls += ' fresh';
      html += '<li class="' + cls + '" aria-label="' + label + '">' + inner + '</li>';
    }
    $('grid').innerHTML = html;
    $('board-sub').textContent = t > TOTAL ? countDone() + ' of 90 done' : 'Day ' + t + ' of 90';
    freshBox = 0;
  }

  /* ---------- Render: prizes ---------- */
  function renderPrizes() {
    var stars = countStars(), pick = prizesToPick();
    var filled = stars % 3;
    if (filled === 0 && stars > 0 && pick > 0) {
      // Show a full row only while the prize from the latest star is still waiting.
      var lastDone = 0;
      for (var d = TOTAL; d >= 1; d--) if (isDone(d)) { lastDone = d; break; }
      if (isStar(lastDone)) filled = 3;
    }
    var meter = '';
    for (var i = 0; i < 3; i++) meter += '<span class="slot' + (i < filled ? ' full' : '') + '">' + icon('star') + '</span>';
    $('starmeter').innerHTML = meter;

    var msg;
    if (pick > 0) msg = '<b>You have ' + plural(pick, 'prize') + ' to pick.</b>';
    else if (stars === 0) msg = 'Roll a 6 to win your first star.';
    else msg = '<b>' + plural(3 - (stars % 3), 'more star') + '</b> for your next prize.';
    $('prize-msg').innerHTML = msg;
    $('btn-pick').hidden = pick === 0;

    $('won').innerHTML = state.prizes.map(function (p) {
      var def = PRIZES.filter(function (x) { return x.id === p.id; })[0];
      if (!def) return '';
      return '<li>' + icon('gift') + '<div><b>' + esc(def.name) + '</b><span>' + esc(def.desc) + '</span></div></li>';
    }).join('');
  }

  /* ---------- Render: check-in + share + road ---------- */
  function renderCheckin(force) {
    var w = weekNo();
    var sunday = now().getDay() === 0;
    $('checkin-sub').textContent = 'Week ' + w + (sunday ? ' \u00b7 It\u2019s Sunday' : '');
    if (force || w !== shownWeek) {
      var c = state.checkins[w] || {};
      $('ci-photo').checked = !!c.photo;
      $('ci-weight').value = c.weight || '';
      $('ci-waist').value = c.waist || '';
      $('ci-lift').value = c.lift || '';
      shownWeek = w;
    }
  }

  function shareText() {
    var t = Math.min(Math.max(todayN(), 1), TOTAL), w = weekNo(), done = countDone();
    var lines = [
      'Week ' + w + ' check-in (Day ' + t + ' of 90)',
      'Days done: ' + done,
      'Stars: ' + countStars(),
      'Rank: ' + RANKS[rankIndex(done)].name,
      'Streak: ' + plural(streak(), 'day')
    ];
    var c = state.checkins[w];
    if (c) {
      if (c.weight) lines.push('Weight: ' + c.weight);
      if (c.waist) lines.push('Waist: ' + c.waist);
      if (c.lift) lines.push('A lift I beat: ' + c.lift);
      if (c.photo) lines.push('Sunday photo: done');
    }
    return lines.join('\n');
  }

  function renderShare() { $('sharebox').textContent = shareText(); }

  function renderRoad() {
    var t = todayN();
    $('roadlist').innerHTML = ROAD.map(function (r) {
      var cls = (r.test ? 'is-test ' : '') + (t > r.to ? 'past' : (t >= r.from ? 'here' : ''));
      var pin = t > r.to ? icon('check') : (r.test ? icon('camera') : r.pin);
      var when = r.from === r.to ? 'Day ' + r.from : 'Days ' + r.from + '\u2013' + r.to;
      return '<li class="' + cls.trim() + '"><span class="pin">' + pin + '</span><span class="name">' + esc(r.label + ': ' + r.name) +
        '</span><span class="when">' + when + '</span></li>';
    }).join('');
  }

  function render() {
    var started = !!state.start;
    lastDay = todayN();
    $('welcome').hidden = started;
    $('game').hidden = !started;
    $('btn-reset').hidden = !started;
    var note = Store.preview
      ? 'This is a preview. Your progress resets when the page reloads. The live version saves on your phone.'
      : (Store.persistent
        ? 'Your progress saves on this phone. No login, no account.'
        : 'Your browser is blocking saved progress. Turn off private mode to keep your boxes.');
    $('save-note').textContent = note;
    $('help-save').textContent = note;
    if (!started) return;
    renderScores();
    renderToday();
    renderBoard();
    renderPrizes();
    renderCheckin(false);
    renderShare();
    renderRoad();
  }

  /* ---------- Roll ---------- */
  function rollDie() {
    var c = window.crypto || window.msCrypto;
    if (c && c.getRandomValues) {
      var a = new Uint32Array(1);
      do { c.getRandomValues(a); } while (a[0] >= 4294967292);
      return (a[0] % 6) + 1;
    }
    return Math.floor(Math.random() * 6) + 1;
  }

  function spinTo(final, cb) {
    var reel = $('reel'), win = $('reel-window');
    var h = win.clientHeight;
    if (reduceMotion || !reel.animate || !h) { setReel(String(final), final === 6); cb(); return; }
    var cells = [], last = 0, total = 26;
    for (var i = 0; i < total; i++) {
      var v;
      do { v = Math.floor(Math.random() * 6) + 1; } while (v === last || (i === total - 1 && v === final));
      cells.push(v); last = v;
    }
    cells.push(final);
    reel.innerHTML = cells.map(function (v) { return '<span class="cell' + (v === 6 ? ' six' : '') + '">' + v + '</span>'; }).join('');
    var anim = reel.animate(
      [{ transform: 'translateY(0)' }, { transform: 'translateY(' + (-(cells.length - 1) * h) + 'px)' }],
      { duration: 2600, easing: 'cubic-bezier(0.12, 0.72, 0.12, 1)', fill: 'forwards' }
    );
    var finish = function () { anim.cancel(); setReel(String(final), final === 6); cb(); };
    anim.onfinish = finish;
    anim.oncancel = function () {};
  }

  function completeDay(mode) {
    if (spinning) return;
    var n = activeDay(), rec = dayRec(n);
    if (rec.done || rec.h.filter(Boolean).length < 5) return;
    var rankBefore = rankIndex(countDone());
    var pickBefore = prizesToPick();

    var after = function () {
      spinning = false;
      freshBox = n;
      render();
      var rankAfter = rankIndex(countDone());
      if (rec.roll === 6) { confetti(); buzz([60, 40, 120]); } else { buzz(30); }
      if (countDone() === 1) toast('First box checked. You\u2019re a Rookie.');
      else if (rankAfter > rankBefore) toast('New rank: ' + RANKS[rankAfter].name);
      if (prizesToPick() > pickBefore) setTimeout(openPrize, rec.roll === 6 ? 1400 : 350);
    };

    if (mode === 'claim') {
      rec.done = true; rec.roll = null; save();
      after();
      return;
    }
    var roll = rollDie();
    rec.done = true; rec.roll = roll; save();
    spinning = true;
    var m = $('machine'), btn = $('btn-roll');
    m.className = 'machine spinning';
    btn.disabled = true;
    btn.textContent = 'Rolling\u2026';
    $('result').textContent = '';
    spinTo(roll, after);
  }

  function buzz(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* not supported */ } }

  /* ---------- Prize dialog ---------- */
  function openPrize() {
    if (prizesToPick() === 0) return;
    var d = $('dlg-prize');
    $('prizelist').innerHTML = PRIZES.map(function (p) {
      return '<li><button type="button" data-prize="' + p.id + '"><b>' + esc(p.name) + '</b><span>' + esc(p.desc) + '</span></button></li>';
    }).join('');
    if (!d.open) d.showModal();
  }

  /* ---------- Confetti ---------- */
  function confetti() {
    if (reduceMotion) return;
    var cv = $('confetti'), ctx = cv.getContext && cv.getContext('2d');
    if (!ctx) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = window.innerWidth, H = window.innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cv.classList.add('on');
    var colors = ['#F2541B', '#E0A526', '#FAF8F4', '#F2BD45', '#FF6A33'];
    var parts = [];
    for (var i = 0; i < 140; i++) {
      var ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.9, sp = 7 + Math.random() * 11;
      parts.push({
        x: W / 2, y: H * 0.55, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
        w: 6 + Math.random() * 6, h: 8 + Math.random() * 8, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.4,
        c: colors[i % colors.length]
      });
    }
    var start = performance.now(), dur = 2600;
    (function frame(tm) {
      var k = (tm - start) / dur;
      ctx.clearRect(0, 0, W, H);
      if (k >= 1) { cv.classList.remove('on'); return; }
      ctx.globalAlpha = k > 0.7 ? Math.max(0, 1 - (k - 0.7) / 0.3) : 1;
      for (var j = 0; j < parts.length; j++) {
        var p = parts[j];
        p.vy += 0.32; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
        ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      requestAnimationFrame(frame);
    })(start);
  }

  /* ---------- Copy ---------- */
  function copyShare() {
    var text = shareText();
    var ok = function () { toast('Copied. Paste it in Daily Check-ins.'); };
    var fallback = function () {
      try {
        var box = $('sharebox'), sel = window.getSelection(), range = document.createRange();
        range.selectNodeContents(box); sel.removeAllRanges(); sel.addRange(range);
        if (document.execCommand('copy')) { ok(); return; }
      } catch (e) { /* fall through */ }
      toast('Press and hold the box to copy it.');
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, fallback);
    else fallback();
  }

  /* ---------- Events ---------- */
  $('btn-start').addEventListener('click', function () {
    state = fresh();
    state.start = iso(new Date());
    view = 'today'; shownWeek = 0;
    save(); render();
    window.scrollTo(0, 0);
  });

  $('habits').addEventListener('change', function (e) {
    var i = e.target.getAttribute('data-h');
    if (i === null || spinning) return;
    var rec = dayRec(activeDay());
    if (rec.done) return;
    rec.h[+i] = e.target.checked;
    e.target.closest('.habit').classList.toggle('on', e.target.checked);
    save();
    renderMachine();
  });

  $('btn-roll').addEventListener('click', function () {
    var mode = this.getAttribute('data-mode');
    if (mode === 'goto') { view = 'today'; render(); return; }
    if (mode === 'roll' || mode === 'claim') completeDay(mode);
  });

  $('daytabs').addEventListener('click', function (e) {
    var b = e.target.closest('.daytab');
    if (!b || spinning) return;
    view = b.getAttribute('data-view');
    render();
  });

  $('btn-skip').addEventListener('click', function () {
    if (spinning) return;
    state.offset = (state.offset || 0) + 1;
    view = 'today';
    save(); render();
  });

  $('btn-pick').addEventListener('click', openPrize);
  $('prizelist').addEventListener('click', function (e) {
    var b = e.target.closest('[data-prize]');
    if (!b || prizesToPick() === 0) return;
    var id = b.getAttribute('data-prize');
    state.prizes.push({ id: id, day: Math.min(todayN(), TOTAL) });
    save();
    $('dlg-prize').close();
    render();
    var def = PRIZES.filter(function (x) { return x.id === id; })[0];
    toast('Prize locked in: ' + def.name);
  });

  $('checkin-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var w = weekNo();
    state.checkins[w] = {
      photo: $('ci-photo').checked,
      weight: $('ci-weight').value.trim(),
      waist: $('ci-waist').value.trim(),
      lift: $('ci-lift').value.trim()
    };
    save(); renderShare();
    toast('Saved for Week ' + w);
  });

  $('btn-share').addEventListener('click', copyShare);
  $('btn-help').addEventListener('click', function () { $('dlg-help').showModal(); });
  $('btn-reset').addEventListener('click', function () { $('dlg-reset').showModal(); });
  $('btn-again').addEventListener('click', function () { $('dlg-reset').showModal(); });
  $('btn-reset-yes').addEventListener('click', function () {
    state = fresh(); view = 'today'; shownWeek = 0;
    prev = { days: null, stars: null, prizes: null, streak: null };
    save();
    $('dlg-reset').close();
    render();
    window.scrollTo(0, 0);
  });

  Array.prototype.forEach.call(document.querySelectorAll('dialog'), function (d) {
    d.addEventListener('click', function (e) {
      if (e.target === d || e.target.closest('[data-close]')) d.close();
    });
  });

  // A new day can start while the page is open.
  function tick() {
    if (spinning) return;
    var t = todayN();
    if (t !== lastDay) { lastDay = t; view = 'today'; render(); }
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); });
  setInterval(tick, 60000);

  render();
})();
