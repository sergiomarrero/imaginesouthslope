/* Families page: unlocks the encrypted calendar with the family password.
   The page ships only ciphertext (see src/protect.mjs); the password derives the key here
   with PBKDF2-SHA256 and AES-GCM decrypts the content. "Keep me signed in" stores the
   password on this device so the page opens straight away next time. */
(function () {
  'use strict';
  var root = document.querySelector('[data-members]');
  var dataEl = document.getElementById('members-data');
  if (!root || !dataEl) return;
  var payload = JSON.parse(dataEl.textContent);
  var T = payload.t || {};
  var card = root.querySelector('[data-lock]');
  var form = root.querySelector('[data-lock-form]');
  var input = form.querySelector('input[name="password"]');
  var submit = form.querySelector('[data-lock-submit]');
  var error = form.querySelector('[data-lock-error]');
  var remember = form.querySelector('[data-lock-remember]');
  var showBtn = form.querySelector('[data-lock-show]');
  var out = document.querySelector('[data-members-content]');
  var STORE = 'ism-families-pass';

  var store = {
    get: function () { try { return localStorage.getItem(STORE); } catch (e) { return null; } },
    set: function (v) { try { localStorage.setItem(STORE, v); } catch (e) { /* private mode */ } },
    clear: function () { try { localStorage.removeItem(STORE); } catch (e) { /* private mode */ } },
  };
  var fromB64 = function (s) { var b = atob(s); var a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };

  // Browsers only allow the decryption on https, so move a plain-http visit over to https first.
  if (!window.isSecureContext && location.protocol === 'http:' && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    location.replace('https:' + location.href.slice(5));
    return;
  }
  var subtle = window.crypto && window.crypto.subtle;
  if (!subtle || !window.TextEncoder) {
    error.textContent = T.unsupported || '';
    submit.disabled = true;
    return;
  }

  function unlock(password) {
    var enc = new TextEncoder();
    return subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey'])
      .then(function (base) {
        return subtle.deriveKey({ name: 'PBKDF2', salt: fromB64(payload.s), iterations: payload.n, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      })
      .then(function (key) { return subtle.decrypt({ name: 'AES-GCM', iv: fromB64(payload.i) }, key, fromB64(payload.c)); })
      .then(function (buf) { return JSON.parse(new TextDecoder().decode(buf)); });
  }

  var opened = false;
  function open(data, focus) {
    if (opened) return; // a remembered password and a typed one can both finish
    opened = true;
    out.innerHTML = data.html;
    out.hidden = false;
    root.hidden = true;
    setUp(data.events || []);
    var h = out.querySelector('h1');
    if (focus && h) h.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  showBtn.addEventListener('click', function () {
    var showing = input.type === 'text';
    input.type = showing ? 'password' : 'text';
    showBtn.setAttribute('aria-pressed', String(!showing));
    showBtn.querySelector('span').textContent = showing ? T.show : T.hide;
    input.focus();
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (opened || card.classList.contains('is-checking')) return;
    var pass = input.value.normalize('NFC').trim().toLowerCase(); // matches normalizePassword in src/protect.mjs
    if (!pass) { input.focus(); return; }
    error.textContent = '';
    submit.disabled = true;
    submit.firstChild.textContent = T.checking;
    unlock(pass).then(
      function (data) {
        if (remember.checked) store.set(pass); else store.clear();
        open(data, true);
      },
      function () {
        // Only a failed decryption means a wrong password.
        error.textContent = T.wrong;
        submit.disabled = false;
        submit.firstChild.textContent = T.submit;
        input.select();
      }
    );
  });

  // Open straight away when this device remembers the password; fall back to the form if it changed.
  var saved = store.get();
  if (saved) {
    card.classList.add('is-checking');
    unlock(saved).then(
      function (data) { card.classList.remove('is-checking'); open(data, false); },
      function () { store.clear(); card.classList.remove('is-checking'); }
    );
  }

  /* ---------- Calendar helpers, once unlocked ---------- */
  // "Today" in New York, where the school is, whatever time zone the device is set to.
  function todayIso() {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); } catch (e) {
      var d = new Date();
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }
  }
  function daysBetween(a, b) { return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5); }

  function setUp(events) {
    var today = todayIso();
    var items = Array.prototype.slice.call(out.querySelectorAll('.mem__item'));
    var next = null;
    items.forEach(function (li) {
      var end = li.getAttribute('data-end');
      if (end < today) li.classList.add('is-past');
      else if (!next) next = li;
    });
    var nextBox = out.querySelector('[data-mem-next]');
    if (next && nextBox) {
      var start = next.getAttribute('data-start');
      var when = start < today ? T.now : start === today ? T.today : daysBetween(today, start) === 1 ? T.tomorrow : (T.inDays || '').replace('{n}', daysBetween(today, start));
      next.classList.add('is-next');
      nextBox.innerHTML = '<p class="mem__nextlabel"></p>';
      nextBox.querySelector('.mem__nextlabel').textContent = T.nextUp + ' · ' + when;
      var copy = next.cloneNode(true);
      copy.classList.remove('is-next');
      copy.removeAttribute('data-start');
      var ul = document.createElement('ul');
      ul.className = 'mem__list';
      ul.setAttribute('aria-hidden', 'true'); // the same entry is read in the list below
      ul.appendChild(copy);
      nextBox.appendChild(ul);
      nextBox.hidden = false;
    }
    var ics = out.querySelector('[data-mem-ics]');
    if (ics) ics.addEventListener('click', function () { download(buildIcs(events), ics.getAttribute('data-file') || 'calendar.ics'); });
    var pr = out.querySelector('[data-mem-print]');
    if (pr) pr.addEventListener('click', function () { window.print(); });
    var so = out.querySelector('[data-mem-signout]');
    if (so) so.addEventListener('click', function () { store.clear(); window.location.reload(); });
  }

  function icsText(s) { return String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1'); }
  function icsDate(iso, addDays) {
    var d = new Date(iso + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() + (addDays || 0));
    return d.toISOString().slice(0, 10).replace(/-/g, '');
  }
  // Lines may be at most 75 bytes (RFC 5545); count bytes, since accented letters take two.
  var utf8 = new TextEncoder();
  function fold(line) {
    var outL = [];
    var cur = '';
    var n = 0;
    for (var i = 0; i < line.length; i++) {
      var ch = line[i];
      var code = line.charCodeAt(i);
      if (code >= 0xd800 && code <= 0xdbff && i + 1 < line.length) { ch += line[i + 1]; i += 1; }
      var b = utf8.encode(ch).length;
      if (n + b > 75) { outL.push(cur); cur = ' '; n = 1; }
      cur += ch;
      n += b;
    }
    outL.push(cur);
    return outL.join('\r\n');
  }
  function buildIcs(events) {
    var stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Imagine South Slope Montessori//Families//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Imagine South Slope Montessori'];
    events.forEach(function (ev) {
      var summary = ev.type === 'first' || ev.type === 'last' ? ev.title : ev.title + ' (' + ev.typeLabel + ')';
      lines.push('BEGIN:VEVENT');
      // Stable per entry, so importing an updated calendar replaces events instead of duplicating them.
      lines.push('UID:' + ev.start + '-' + ev.end + '-' + ev.type + '@southslopemontessori.com');
      lines.push('DTSTAMP:' + stamp);
      lines.push('DTSTART;VALUE=DATE:' + icsDate(ev.start));
      lines.push('DTEND;VALUE=DATE:' + icsDate(ev.end, 1));
      lines.push(fold('SUMMARY:' + icsText(summary)));
      if (ev.note) lines.push(fold('DESCRIPTION:' + icsText(ev.note)));
      lines.push('TRANSP:TRANSPARENT');
      lines.push('END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return lines.join('\r\n') + '\r\n';
  }
  function download(text, name) {
    var blob = new Blob([text], { type: 'text/calendar;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1000);
  }
})();
