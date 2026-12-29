/* 1.7.5 (hdrcrest) responsive header: the header row (logo, pack name, Undo, Auto settings, account, Shop plans, Share / Import,
   Presets, Save, Help, account chip) never runs past the window.

   Root cause: .hd is one fixed-height flex row with no overflow rule. Its fixed width steps (app.css / config-share.css at 1500 /
   1340 / 1100 px) assume one set of items, but the row's real content changes with the plan, the account name, "Update now",
   Share / Import and Presets. Below about 1100 CSS px (150 / 200 % Windows scaling), or at 1440 with a long account name and
   Update now showing, the right end (Help and the new Help > Copy log / diagnostics, About, account) sat off-window.

   Fix: measure the row itself. While its items overflow, fold it one step at a time (classes hf1..hf6 on <html>, cumulative;
   header-fit.css), lowest priority first:
     hf1  Auto settings box hidden (the slider look is still set by hand; the existing 1340 / 1250 px rules already do this)
     hf2  labelled buttons (Share, Import, Presets, Save, Help) go icon-only: same rule the 1500 px step uses; aria-label + tooltip kept
     hf3  tighter row: 16 px side padding, 8 px gaps, shorter pack name
     hf4  account / plan / status / Update chips keep their icon or dot; the words are visually hidden (still read out, hover title)
     hf5  the "ModMaker PRO" name and its divider hide (the wordmark and the title bar still name the app)
     hf6  last resort: the row wraps to a second line instead of clipping
   When the row fits nothing is applied (no class): wherever the header fits today it is pixel-identical. The window controls are in
   the separate title bar (#titlebar) and are never touched. */
(function () {
  'use strict';
  var MAX = 6, root = document.documentElement, pending = 0, last = -1;
  var TITLED = ['lic-chip', 'acct-chip', 'rs-status', 'btn-hd-update', 'rs-shop'];

  function row() { return document.querySelector('#app > .hd') || document.querySelector('.hd'); }

  // true when an item of the row lies past the row's own box or the window. The side padding is the crest gutter: today's header
  // already lets its last item sit in it (1100 - 1340 px), and that still fits, so the test is the border box, not the content box.
  function overflows(h) {
    if (h.scrollWidth > h.clientWidth + 0.5) return true;
    var r = h.getBoundingClientRect(), vw = document.documentElement.clientWidth || innerWidth;
    var left = Math.max(r.left, 0) - 0.5, right = Math.min(r.right, vw) + 0.5;
    for (var c = h.firstElementChild; c; c = c.nextElementSibling) {
      if (!c.getClientRects().length) continue;
      var b = c.getBoundingClientRect();
      if (b.width > 0 && (b.right > right || b.left < left)) return true;
    }
    return false;
  }

  function setLevel(n) {
    for (var i = 1; i <= MAX; i++) root.classList.toggle('hf' + i, i <= n);
  }

  function titles(n) {
    // icon-only chips keep a hover name; set only while folded and only when the chip has no title of its own
    TITLED.forEach(function (id) {
      var e = document.getElementById(id); if (!e) return;
      if (n >= 4) {
        var t = (e.textContent || '').replace(/\s+/g, ' ').trim();
        if (t && (!e.title || e.dataset.hfTitle === '1')) { if (e.title !== t) e.title = t; e.dataset.hfTitle = '1'; }
      } else if (e.dataset.hfTitle === '1') { e.removeAttribute('title'); delete e.dataset.hfTitle; }
    });
  }

  function fit() {
    pending = 0;
    var h = row(); if (!h) return;
    if (getComputedStyle(h).display === 'none') { setLevel(0); last = 0; return; }
    var n = 0; setLevel(0);
    root.classList.add('hf-measure');          // app.css: no hover tip while measuring. A tip is not an item of the row
    while (n < MAX && overflows(h)) { n++; setLevel(n); }
    root.classList.remove('hf-measure');
    titles(n);
    if (n !== last) { last = n; root.setAttribute('data-hdfit', String(n)); }
  }

  function schedule() { if (!pending) pending = requestAnimationFrame(fit); }

  function init() {
    var h = row(); if (!h) return;
    fit();
    if (window.ResizeObserver) new ResizeObserver(schedule).observe(h);
    addEventListener('resize', schedule);
    // the row's content changes: chips shown / hidden, account name, Update now, Share / Import added, plan text
    new MutationObserver(schedule).observe(h, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'class', 'style'] });
    // feature / mode classes that change the row (no-presets on <html>, cfg-on / app-sky on <body>)
    new MutationObserver(function (ms) { for (var i = 0; i < ms.length; i++) { if (ms[i].oldValue !== null && sameExceptFit(ms[i].oldValue, root.className)) continue; schedule(); return; } })
      .observe(root, { attributes: true, attributeFilter: ['class'], attributeOldValue: true });
    new MutationObserver(schedule).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
    addEventListener('load', schedule);
  }

  // our own hf1..hf6 and hf-measure toggles on <html> must not re-trigger a fit
  function strip(s) { return String(s || '').split(/\s+/).filter(function (c) { return c && !/^hf(\d|-measure)$/.test(c); }).sort().join(' '); }
  function sameExceptFit(a, b) { return strip(a) === strip(b); }

  window.MMHeaderFit = { fit: fit, level: function () { return last; }, max: MAX };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
