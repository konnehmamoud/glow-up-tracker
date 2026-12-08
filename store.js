/* Saves progress on this device (localStorage). Falls back to memory if the browser blocks storage. */
(function () {
  'use strict';
  var KEY = 'glowup-tracker-v1';
  var mem = null;
  var ok = false;
  try {
    var t = '__glowup_test__';
    window.localStorage.setItem(t, '1');
    window.localStorage.removeItem(t);
    ok = true;
  } catch (e) { ok = false; }
  window.GlowStore = {
    preview: false,
    persistent: ok,
    load: function () {
      if (ok) {
        try {
          var raw = window.localStorage.getItem(KEY);
          return raw ? JSON.parse(raw) : null;
        } catch (e) { return mem; }
      }
      return mem;
    },
    save: function (state) {
      mem = JSON.parse(JSON.stringify(state));
      if (ok) {
        try { window.localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage full or blocked */ }
      }
    }
  };
})();
