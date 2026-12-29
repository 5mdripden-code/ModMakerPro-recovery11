/* 1.9.1 celebrations (the owner, Dec 25 2026): our own monogram as foil confetti, in graphite, silver and orange, when a pack export succeeds; with a few
   sparks when a license key or the free trial is newly activated. Every piece turns around an axis of its own and flies its own way. Only inside the
   congratulations card: the canvas is a child of that card, between its background and its content, with its round corners. No card, no celebration.
   It never takes a click, fades where it passes behind words, goes with the card, and removes itself (and its frame loop) at the end. Nothing runs
   while idle. prefers-reduced-motion: reduce skips it.
   Behind a card that is a popup over the app, the app is softly blurred and stands still until the popup closes (see "Behind the popup"). */
(function (root) {
  'use strict';
  // The kit's own tones (reskin-orange.css, reskin.css), deep to light; black is a warm graphite, a little lighter than the card. No other colour in here.
  var LOOK = {
    orange: ['#ea6a0c', '#f97316', '#fb923c', '#fdba74'],
    silver: ['#6b7586', '#9aa4b4', '#c3cad6', '#eef1f6'],
    black: ['#34312e', '#45413d', '#5c5650', '#8d867f']
  };
  var MS = { confetti: 3200, fireworks: 3400 }, WAIT = 500;                    // a card may open a moment after the news
  // the congratulations, first one that shows
  var CARDS = {
    confetti: ['#dlg-export', '#dlg-kx', '#dlg-xr', '#bp .bp-card', '#sky-main .xdone', '#snd .sn-result', '#trees-tool .tr-result'],
    fireworks: ['#mm-dtrial .dg-card', '#toast']
  };
  var BADGE = '.cg-hero,.cheer-badge,.kx-dot,.xr-dot,.bp-badge,.dt-badge,#toast-icon';
  var PLAIN = { willReadFrequently: true };                                    // in memory, not on the graphics card: its first canvas stops the window for 250 ms
  var card = null, kept = null, canvas = null, ctx = null, W = 0, H = 0, tiny = false, dpr = 1, raf = 0, waiting = false;          // tiny: the note at the edge
  var parts = [], sparks = [], glows = [], tails = {}, words = [], looked = 0, started = 0, ends = 0, last = 0, mode = '';
  var lastExportAt = 0, lastExport = '', lastKeyAt = 0, crowd = 1, passing = 0;                              // how many pieces are behind words
  var tries = 0, quiet = false;                                                // pictures while it waits for the card; the person wants less motion: only the blur
  var SLOW = 8, late = 0, lean = false, from = 0;                            // ms for the first picture, pictures that came too late: a PC that cannot keep up gets fewer pieces

  function reduced() {
    try { return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); }
    catch (e) { return false; }
  }
  function shows(el) { return !!el && el.getClientRects().length > 0 && !el.classList.contains('hide'); }
  function find() {
    var list = CARDS[mode] || [], el;
    for (var i = 0; i < list.length; i++) { el = root.document.querySelector(list[i]); if (shows(el)) return el; }
    return null;
  }
  function size() {                                                            // the card's inside; it may change while it runs
    var w = card.clientWidth, h = card.clientHeight; if (w === W && h === H) return;
    W = w; H = h; tiny = h < 150; dpr = Math.min(2, root.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function mount(el) {
    var doc = root.document, look = {};
    try {
      canvas = doc.createElement('canvas');
      ctx = typeof canvas.getContext === 'function' ? canvas.getContext('2d', PLAIN) : null;
      if (!ctx) { canvas = null; return false; }
      try { look = root.getComputedStyle(el); } catch (e) {}
      canvas.id = 'mm-celebrate';
      canvas.setAttribute('aria-hidden', 'true');
      var round = Math.max(0, (parseFloat(look.borderTopLeftRadius) || 0) - (parseFloat(look.borderTopWidth) || 0));
      canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;margin:0;pointer-events:none;z-index:-1;border-radius:' + round + 'px';
      card = el; kept = [el.style.isolation, el.style.position];
      el.style.isolation = 'isolate';                                          // z-index -1: over the card's own background, under all it holds
      if (look.position === 'static') el.style.position = 'relative';
      el.appendChild(canvas);
    } catch (e) { clean(); return false; }
    W = H = 0; size();
    return true;
  }
  function clean() {                                                           // the card as it was
    if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
    if (card && kept) { card.style.isolation = kept[0]; card.style.position = kept[1]; }
    card = kept = canvas = ctx = null; waiting = false; parts = []; sparks = []; glows = []; words = []; tails = {};
  }
  function unmount() {                                                         // everything, at once
    if (raf) { try { root.cancelAnimationFrame(raf); } catch (e) {} raf = 0; }
    try { clean(); } catch (e) {}
    leave(); mode = '';
  }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  function deal(n) {                                                           // n numbers from 0 to 1, spread evenly and shuffled like cards: no two alike
    var a = [], i, j, t;
    for (i = 0; i < n; i++) a.push((i + rnd(0.1, 0.9)) / n);
    for (i = n - 1; i > 0; i--) { j = Math.random() * (i + 1) | 0; t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  // Foil: how much light a piece throws back picks its tone, from its dark side to its light one. Three shades of each colour.
  var STEPS = 12, TONES = ['orange', 'silver', 'black'], GLEAM = { orange: '255,214,166', silver: '255,255,255', black: '198,191,183' };
  function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
  function ramp(stops) {
    var out = [], c = stops.map(rgb), i, f, k, m;
    for (i = 0; i < STEPS; i++) {
      f = i / (STEPS - 1) * (c.length - 1); k = Math.min(c.length - 2, f | 0); m = f - k;
      out.push('rgb(' + [0, 1, 2].map(function (j) { return Math.round(c[k][j] + (c[k + 1][j] - c[k][j]) * m); }) + ')');
    }
    return out;
  }
  var SHADES = {
    orange: [['#a34a08', LOOK.orange[0], LOOK.orange[1]], ['#cb5c0b', LOOK.orange[1], LOOK.orange[2]], ['#e36a14', LOOK.orange[2], LOOK.orange[3]]].map(ramp),
    silver: [['#4e5664', LOOK.silver[0], LOOK.silver[1]], ['#626c7c', LOOK.silver[1], LOOK.silver[2]], ['#8c96a5', LOOK.silver[2], LOOK.silver[3]]].map(ramp),
    black: [[LOOK.black[0], LOOK.black[1], '#4f4a45'], [LOOK.black[0], '#4d4843', '#736c65'], [LOOK.black[1], LOOK.black[2], LOOK.black[3]]].map(ramp)
  };
  // light from the upper left, in front of the page; H lies between it and the eye
  var LX = -0.41, LY = -0.57, LZ = 0.71, HX = -0.222, HY = -0.308, HZ = 0.925;

  // The monogram as small pictures, cut once, before the first piece flies: three sizes, so that a small piece does not shimmer. Across: more and more
  // light. Down: the three shades of each colour, then for each colour the gleam that runs over a slightly bowed piece, from corner to corner.
  var ART = 'brand/sp-monogram.png', TALL = 512 / 504, SIZES = [48, 28, 16], BOW = 0.6, WIDE = 1.2, SHARP = 30, art = null, ready = false, cut = null;
  function drawn() {                                                           // true: the picture is there
    if (!art && typeof root.Image === 'function') {
      art = new root.Image(); art.src = ART; ready = !art.decode;
      if (art.decode) { var yes = function () { ready = true; }; art.decode().then(yes, yes); }                                       // unpacked beside the page, not while it draws
    }
    return ready && !!art && art.complete && art.naturalWidth > 0;
  }
  function sheet(w, h) { var c = root.document.createElement('canvas'); c.width = w; c.height = h; c = c.getContext('2d', PLAIN); if (c) { c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; } return c; }
  function cutAll() {
    if (cut && cut.dpr === dpr) return;
    var own = { dpr: dpr, at: [] }, s, px, h, w2, h2, one, rim, g, n, t, k, f, i;
    for (s = 0; s < SIZES.length; s++) {
      px = Math.round(SIZES[s] * dpr); h = Math.round(px * TALL); w2 = px + 4; h2 = h + 4;                                             // two clear dots all around: a soft edge when it is turned
      one = sheet(w2, h2); rim = sheet(w2, h2); g = sheet(w2 * STEPS, h2 * 12); if (!one || !rim || !g) return;
      for (n = 0; n <= s; n++) one.drawImage(art, 2, 2, px, h);                // the smaller, the bolder
      f = rim.createRadialGradient(w2 / 2, h2 / 2, w2 * 0.27, w2 / 2, h2 / 2, w2 * 0.5); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, 'rgba(0,0,0,.36)');
      rim.fillStyle = f; rim.fillRect(0, 0, w2, h2);                           // the two letters stand out from the ornament around them
      for (t = 0; t < 3; t++) for (k = 0; k < 3; k++) for (n = 0; n < STEPS; n++) { g.fillStyle = SHADES[TONES[t]][k][n]; g.fillRect(n * w2, (t * 3 + k) * h2, w2, h2); }
      g.globalCompositeOperation = 'hard-light'; g.globalAlpha = [0.44, 0.34, 0.12][s]; g.fillStyle = g.createPattern(one.canvas, 'repeat'); g.fillRect(0, 0, w2 * STEPS, h2 * 9);          // embossed: the light and shade of the chrome one
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = g.createPattern(rim.canvas, 'repeat'); g.fillRect(0, 0, w2 * STEPS, h2 * 9);
      for (t = 0; t < 3; t++) for (n = 0; n < STEPS; n++) {
        k = n * w2 + w2 / 2; f = (9 + t) * h2 + h2 / 2; f = g.createLinearGradient(k - px * 0.276, f - px * 0.417, k + px * 0.276, f + px * 0.417);
        for (i = 0; i <= 8; i++) f.addColorStop(i / 8, 'rgba(' + GLEAM[TONES[t]] + ',' + Math.pow(Math.max(0, Math.cos(BOW * (i / 4 - 1) - ((n + 0.5) / STEPS * 2 - 1) * WIDE)), SHARP).toFixed(3) + ')');
        g.fillStyle = f; g.fillRect(n * w2, (9 + t) * h2, w2, h2);
      }
      g.globalCompositeOperation = 'destination-in'; g.fillStyle = g.createPattern(one.canvas, 'repeat'); g.fillRect(0, 0, w2 * STEPS, h2 * 12);
      g.getImageData(0, 0, 1, 1);                                              // now, not while the pieces fly
      own.at.push({ px: px, w: w2, h: h2, from: g.canvas });
    }
    cut = own;
  }
  function tail(tone, old) {                                                   // a spark: a soft tail, a bright head
    var at = tone + (old ? '<' : '>'), g = tails[at]; if (g) return g;
    var c = rgb(LOOK[tone][old ? 2 : 3]).join(','), t = rgb(LOOK[tone][1]).join(',');
    g = tails[at] = ctx.createLinearGradient(-1, 0, 0, 0);
    g.addColorStop(0, 'rgba(' + t + ',0)'); g.addColorStop(0.6, 'rgba(' + t + ',.45)'); g.addColorStop(0.72, 'rgba(' + c + ',1)'); g.addColorStop(1, 'rgba(' + c + ',1)');
    return g;
  }

  // Words stay readable: a piece fades as it comes near them.
  function read(now) {
    if (now - looked < 200) return; looked = now; words = [];
    var doc = root.document; if (!doc.createTreeWalker) return;
    var at = card.getBoundingClientRect(), walk = doc.createTreeWalker(card, 4), n, r = doc.createRange(), b;
    while ((n = walk.nextNode())) {
      if (!n.nodeValue.trim()) continue;
      r.selectNodeContents(n); b = r.getBoundingClientRect();
      if (b.width) words.push([b.left - at.left - card.clientLeft, b.top - at.top - card.clientTop, b.right - at.left - card.clientLeft, b.bottom - at.top - card.clientTop]);
    }
  }
  function clear(x, y, wide, high) {                                           // 0: at a word, 1: a little way off; wide, high: how far the piece reaches from its middle
    var near = 1e9, i, w, dx, dy;
    for (i = 0; i < words.length; i++) {
      w = words[i]; dx = Math.max(w[0] - x - wide, 0, x - wide - w[2]); dy = Math.max(w[1] - y - high, 0, y - high - w[3]);
      near = Math.min(near, dx * dx + dy * dy);
    }
    return Math.min(1, Math.sqrt(near) / (tiny ? 3 : 9));
  }

  function beside(p) {                                                         // how many others may lie over it
    var n = 0, i, o, x, y, r;
    for (i = 0; i < parts.length; i++) { o = parts[i]; x = o.x - p.x; y = o.y - p.y; r = 0.51 * (o.w + p.w); if (x * x + y * y < r * r && o !== p && o.wait <= 0) n++; }
    return n;
  }

  // How a piece lies is a unit quaternion, q: it can turn around any axis, not only across or down the page.
  function turn(q, x, y, z, by) {                                              // around this axis (one long), by so much
    var s = Math.sin(by / 2), w = Math.cos(by / 2), a = q[0], b = q[1], c = q[2], d = q[3]; x *= s; y *= s; z *= s;
    q[0] = w * a + x * d + y * c - z * b; q[1] = w * b - x * c + y * d + z * a; q[2] = w * c + x * b - y * a + z * d; q[3] = w * d - x * a - y * b - z * c;
  }
  function toss(x, y, vx, vy, wait) { parts.push({ x: x, y: y, vx: vx, vy: vy, wait: wait, age: 0, down: false, face: 1, glint: 0, q: [0, 0, 0, 1] }); }
  function later(p) { var t = Math.max(0, 0.25 - p.wait), k = (1 - Math.exp(-p.drag * t)) / p.drag; return [p.x + p.vx * k, p.y + p.fall * t + (p.vy - p.fall) * k]; }          // where it is when the burst has opened
  // What each piece is like: size (small is far away: fainter, slower), colour, speed, rhythm, way of falling, and an axis unlike those of the pieces beside it.
  function dress(u, small, large) {
    var n = parts.length, size = deal(n), hue = deal(n), spin = deal(n), way = deal(n), beat = deal(n);
    parts.forEach(function (p, i) {
      var z = size[i] * size[i], k = hue[i] * 9 | 0, slow = 0.62 + 0.38 * z, dir = rnd(-0.6, 0.6) + (Math.random() < 0.5 ? Math.PI : 0), a = rnd(0, 6.28);
      p.z = z; p.w = small + (large - small) * z; p.tone = TONES[k % 3]; p.shade = k / 3 | 0; p.row = k % 3 * 3 + p.shade; p.gleam = 9 + k % 3;
      p.vx *= slow; p.vy *= slow; p.drag = rnd(2.3, 3.7); p.fall = rnd(72, 140) * slow * u; p.life = rnd(2.3, 3);
      p.spin = (2.4 + 5 * spin[i]) * (1 - 0.3 * z) * (way[i] < 0.5 ? -1 : 1); p.calm = rnd(1.4, 2.8); p.stray = rnd(0.7, 1.5); p.off = rnd(0, 6.28);
      p.beat = 1.7 + 2.8 * beat[i]; p.phase = rnd(0, 6.28); p.sway = rnd(16, 44) * slow * u; p.sx = Math.cos(dir); p.sy = Math.sin(dir);
      turn(p.q, 0, 0, 1, p.w < 34 ? a : rnd(-0.7, 0.7)); turn(p.q, Math.cos(a), Math.sin(a), 0, rnd(0.1, 1.1));                       // the large ones start more or less upright
      p.at = later(p); p.axis = apart(p, i); p.over = Math.abs(p.axis[0]) > Math.abs(p.axis[1]);
    });
    parts.sort(function (p, q) { return p.z - q.z; }); passing = n;
  }
  function apart(p, n) {                                                       // of 48 axes in any direction the one least like those of the n pieces before; the nearer one flies, the more it counts
    var best = 9, axis, a, x, y, z, t, j, o, like;
    for (j = 0; j < n; j++) { o = parts[j]; x = o.at[0] - p.at[0]; y = o.at[1] - p.at[1]; o.far = 0.002 * Math.sqrt(x * x + y * y); }
    for (t = 0; t < 48; t++) {
      z = rnd(-1, 1); a = rnd(0, 6.2832); x = Math.sqrt(1 - z * z); y = Math.sin(a) * x; x *= Math.cos(a);
      for (like = -9, j = 0; j < n && like < best; j++) { o = parts[j]; like = Math.max(like, Math.abs(x * o.axis[0] + y * o.axis[1] + z * o.axis[2]) - o.far); }
      if (like < best) { best = like; axis = [x, y, z]; }
    }
    return axis;
  }
  function fly(p, dt) {
    var q = p.q, calm = Math.min(1, p.age / 0.9), near = Math.min(1, 7 * dt), x, y, z, d, a, b, c, by;
    if (p.down) {                                                              // lies down on the bottom edge: its face, one side or the other, turns up and a little towards you
      x = 2 * (q[0] * q[2] + q[3] * q[1]); y = 2 * (q[1] * q[2] - q[3] * q[0]); d = 0.34 * p.face - 0.94 * y < 0 ? -1 : 1;
      a = d * (0.34 * y + 0.94 * p.face); b = -d * 0.34 * x; c = -d * 0.94 * x; by = Math.sqrt(a * a + b * b + c * c);
      if (by > 0.02) turn(q, a / by, b / by, c / by, Math.asin(Math.min(1, by)) * near);
      p.y += (H - 0.14 * p.w - p.y) * near;
    } else {
      d = Math.exp(-p.drag * dt); p.vx *= d; p.vy = p.fall + (p.vy - p.fall) * d;                                                      // air takes the speed, then it only sinks
      x = p.axis[0] + 0.3 * Math.sin(p.age * p.stray + p.off); y = p.axis[1] + 0.3 * Math.sin(p.age * p.stray * 0.8 + p.off * 2.1); z = p.axis[2] + 0.3 * Math.sin(p.age * p.stray * 1.3 + p.off * 3.3);
      d = Math.sqrt(x * x + y * y + z * z); turn(q, x / d, y / d, z / d, p.spin * (0.45 + 0.55 * Math.exp(-p.calm * p.age)) * dt);      // its axis wanders a little, its speed calms down
      p.phase += p.beat * dt; d = Math.sin(p.phase) * p.sway * calm;
      p.x += (p.vx + d * p.sx) * dt; p.y += (p.vy * (p.vy > 0 ? 1.4 - 0.75 * Math.abs(p.face) : 1) + d * p.sy) * dt;                   // seen flat it sinks slower, on edge faster
      if (p.y > H - 0.2 * p.w && p.vy > 0 && !tiny) { p.down = true; p.life = Math.min(p.life, p.age + 0.9); }
    }
    p.face = 1 - 2 * (q[0] * q[0] + q[1] * q[1]);
  }
  function draw(p, fade) {
    // where its right edge, its lower edge and its face point: across, down and towards you. The first two of both edges are its place on the page
    var q = p.q, x = q[0], y = q[1], z = q[2], w = q[3], a = 1 - 2 * (y * y + z * z), b = 2 * (x * y + w * z), e = 2 * (x * z - w * y), c = 2 * (x * y - w * z), d = 1 - 2 * (x * x + z * z), f = 2 * (y * z + w * x),
      nx = 2 * (x * z + w * y), ny = 2 * (y * z - w * x), nz = p.face, i, k, o, s, t, m, l, free;
    s = p.w * 0.5; free = clear(p.x, p.y, s * Math.max(Math.abs(a), Math.abs(c)), s * Math.max(Math.abs(b), Math.abs(d))); if (free < 0.5) passing++;
    i = tiny ? 0.22 : Math.min(0.12, 0.5 / crowd);                              // so much of it stays behind words: less, the more of them pass at once
    if (free < 1) i = Math.min(i, 0.27 / (1 + beside(p)));                      // and together never more than a hint, where they lie over each other
    i = fade * (i + (1 - i) * free) * Math.min(1, p.age / 0.05) * Math.min(1, (p.life - p.age) / 0.7) * (0.72 + 0.28 * p.z);
    if (nz < 0) {                                                              // from behind: the other side is printed too, the right way round, and upright for the way it turns over
      if (p.over) { c = -c; d = -d; f = -f; } else { a = -a; b = -b; e = -e; }
      nx = -nx; ny = -ny; nz = -nz;
    }
    t = HX * (0.552 * a + 0.834 * c) + HY * (0.552 * b + 0.834 * d) + HZ * (0.552 * e + 0.834 * f); l = HX * nx + HY * ny + HZ * nz;                // the gleam: on which corner it lies, and how strong it is
    m = t * t + l * l; m = m * m; m = m * m * m; t = Math.atan2(t, l); if (t > BOW || t < -BOW) m *= Math.pow(Math.max(0, Math.cos(Math.abs(t) - BOW)), SHARP);
    p.glint = m; if (i < 0.03) return;
    for (k = SIZES.length - 1, s = p.w * dpr * Math.sqrt(Math.max(0.2, nz)) * 0.92; k > 0 && cut.at[k].px < s; k--);                                // foreshortened, a smaller one is sharp enough and does not shimmer
    o = cut.at[k]; s = p.w / o.px * dpr; ctx.setTransform(a * s, b * s, c * s, d * s, dpr * p.x, dpr * p.y);
    l = Math.max(0, nx * LX + ny * LY + nz * LZ); l = Math.min(STEPS - 1, (0.06 + 0.94 * l * l) * STEPS | 0);
    ctx.globalAlpha = i; ctx.drawImage(o.from, l * o.w, p.row * o.h, o.w, o.h, -o.w / 2, -o.h / 2, o.w, o.h);
    m *= free; if (m < 0.06) return;                                           // no gleam behind words
    ctx.globalAlpha = i * m; ctx.drawImage(o.from, Math.min(STEPS - 1, Math.max(0, (t / WIDE + 1) / 2 * STEPS | 0)) * o.w, p.gleam * o.h, o.w, o.h, -o.w / 2, -o.h / 2, o.w, o.h);
  }

  function shell(x, y, n, reach, wait, tone) {
    for (var i = 0; i < n; i++) {
      var heart = i % 3 === 2, a = i / n * 6.2832 + rnd(-0.08, 0.08), s = reach * 2.7 * (heart ? rnd(0.35, 0.65) : rnd(0.9, 1.1));
      sparks.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, tone: heart === (tone === 'orange') ? 'silver' : 'orange', wait: wait, age: 0, life: rnd(0.8, 1.25), beat: rnd(0, 6.28) });
    }
    glows.push({ x: x, y: y, wait: wait, age: 0, life: 0.45, r: reach });
  }
  function layOut() {
    var u = tiny ? 0.42 : Math.max(0.75, Math.min(1.15, Math.min(W / 540, H / 330))), i, a, s, side, n, how, dir;
    var at = card.getBoundingClientRect(), el = card.querySelector(BADGE), b = shows(el) ? el.getBoundingClientRect() : null, half = b ? b.width / 2 : 0;
    var x = half ? b.left - at.left + half : W * 0.5, y = half ? b.top - at.top + b.height / 2 : 0;
    if (b && typeof el.animate === 'function') el.animate([{ transform: 'scale(.82)' }, { transform: 'scale(1.12)', offset: 0.45 }, { transform: 'scale(1)' }], { duration: 460, easing: 'cubic-bezier(.2,.8,.3,1)' });
    if (half && !tiny && Math.abs(x - W / 2) < W * 0.2) {                     // the crest in the middle: from behind it to both sides, twice
      n = 32; how = deal(n); dir = deal(n);
      for (i = 0; i < n; i++) {
        side = i % 2 ? 1 : -1; a = -1 + 1.4 * dir[i]; s = (0.15 + 0.85 * how[i]) * W * 1.9;
        toss(x + side * rnd(0, half * 0.5), y + rnd(-0.4, 0.4) * half, side * Math.cos(a) * s, Math.sin(a) * s * 0.75, (i < 20 ? 0 : 0.2) + rnd(0, 0.12));
      }
      shell(x, y, 28, half * 2, 0, 'orange');
    } else {
      n = tiny ? 12 : 20; how = deal(n); side = x > W * 0.6 ? -1 : 1;
      for (i = 0; i < n; i++) {                                                // from the badge, across the card
        a = 0.22 + (Math.random() + Math.random() - 1) * 0.75; s = (0.12 + 0.88 * how[i]) * W * 3.2;
        toss(x, y, side * Math.cos(a) * s, Math.sin(a) * s * Math.min(1, H / W * 1.4), rnd(0, 0.1));
      }
      n = tiny ? 14 : 18; how = deal(n); dir = deal(n);
      for (i = 0; i < n; i++) toss((0.3 + 0.7 * how[i]) * W, -20 * u, rnd(-150, 60), rnd(90, 460) * Math.min(1, H / 330), 0.05 + (tiny ? 1.6 : 0.7) * dir[i]);     // from the top edge, one after another
      if (mode === 'confetti' && !tiny) for (n = 12, how = deal(n), i = 0; i < n; i++) {                                                      // and an answer from the free corner on the other side
        a = Math.PI + (Math.random() + Math.random() - 1) * 0.8; s = (0.12 + 0.55 * how[i]) * W * 3.2;
        toss(side > 0 ? W + 8 : -8, H * 0.2, side * Math.cos(a) * s, Math.sin(a) * s * 0.5, 0.08 + rnd(0, 0.14));
      }
      if (mode === 'fireworks') shell(x, y, tiny ? 12 : 26, tiny ? H * 0.9 : W * 0.2, 0, 'orange');
      else glows.push({ x: x, y: y, wait: 0, age: 0, life: 0.45, r: tiny ? H : W * 0.24 });
    }
    dress(u, tiny ? 8 : 12, tiny ? 24 : 46);
  }

  // ---- Behind the popup (the owner, Dec 25 2026: "softly blur the main app behind it", and gone "the instant the user closes the popup"). Only the
  // congratulations that are a popup over the app, each with the dark layer it has already. From back to front: the app, blurred; that dark layer; the card.
  // The app stands still meanwhile: once the monograms are down, an open popup draws no pictures at all.
  var DARK = [['#dlg-export,#dlg-kx,#dlg-xr', '#dlg-scrim'], ['#bp .bp-card', '#bp'], ['#mm-dtrial .dg-card', '#mm-dtrial']];
  var WINDOWS = '[role=dialog],[role=alertdialog],dialog,#mm-account,#rs-signin', SOFT = 'blur(7px)';                        // as soft as the build window's own (build-progress.css)
  var popup = null, state = '', own = false, dark = null, veil = null, after = false, watch = null, there = [], still = false, paused = [], slowGL = null;

  // No graphics card, or one the app must not use (render_guard.py): the processor draws every picture, and the blur anew with each one. Measured at 1440 x 900:
  // 120 ms for a picture of the monograms, 500 with the blur. Then the blur waits until they are down. The preview says so with its banner or its renderer's
  // name: its canvas has its context from the moment it is in the page (preview-sim.js makes both in one go, or takes the canvas out), so none is made here.
  function byHand() {
    var c, g, x;
    try {
      if (root.document.querySelector('#preview-fallback')) return true; if (slowGL !== null) return slowGL;
      c = root.document.querySelector('canvas.pv-sim'); if (!c) return false;
      g = c.getContext('webgl2') || c.getContext('webgl'); x = g && g.getExtension('WEBGL_debug_renderer_info');
      slowGL = !!x && /swiftshader|llvmpipe|basic render|software/i.test(String(g.getParameter(x.UNMASKED_RENDERER_WEBGL)));
    } catch (e) {}
    return !!slowGL;                                                           // no answer: as with a graphics card
  }
  // The previews stop drawing while nobody can see them (preview-scene.js: covered, windowHidden). Under the blur the answer is the same.
  function rest(on) {
    var doc = root.document, V = root.ModMakerPreview; if (on === still) return;
    if (V && !V.restsUnderPopup) {
      V.restsUnderPopup = function () { return still; };
      ['covered', 'windowHidden'].forEach(function (name) { var own = V[name]; if (typeof own === 'function') V[name] = function () { return still || own.apply(V, arguments); }; });
    }
    still = on;
    if (on) paused = (doc.getAnimations ? doc.getAnimations() : []).filter(function (a) {          // what turns for ever, a moving tile say; not the popup's own
      var e = a.effect && a.effect.target; return e && a.playState === 'running' && a.effect.getComputedTiming().iterations === Infinity && !popup.contains(e) && !e.contains(popup);
    });
    paused.forEach(function (a) { try { if (on) a.pause(); else if (a.playState === 'paused') a.play(); } catch (e) {} });
    if (!on) paused = [];
    if (root.Event) doc.dispatchEvent(new root.Event('mm-win'));
  }
  function blur() {
    after = false;
    var look = root.getComputedStyle(dark), own = look.backdropFilter && look.backdropFilter !== 'none', y = own ? dark.getBoundingClientRect().top : 0, out = own || !dark.contains(popup);
    if (own && y < 1) return;                                                  // it blurs what it covers itself; what is left is the title bar
    veil = root.document.createElement('div'); veil.id = 'mm-celebrate-blur'; veil.setAttribute('aria-hidden', 'true');
    veil.style.cssText = 'position:fixed;margin:0;pointer-events:none;left:0;right:0;top:0;' + (own ? 'height:' + y + 'px;' : 'bottom:0;') + (out ? 'z-index:' + look.zIndex + ';' : '') + 'backdrop-filter:' + (own ? look.backdropFilter : SOFT);
    if (out) dark.parentNode.insertBefore(veil, dark); else dark.insertBefore(veil, dark.firstChild);
  }
  function said() { return [popup, dark].map(function (e) { return e.getAttribute && e.getAttribute('data-state'); }).join(); }        // done, pass, fail
  function stays() {                                                           // the popup is open, says the same as before, and no other window came over it
    if (!shows(popup) || !shows(dark) || said() !== state) return false;
    var at = popup.getBoundingClientRect();
    return !windows().some(function (w) { var r; if (there.indexOf(w) >= 0) return false; r = w.getBoundingClientRect(); return r.width > 90 && r.height > 60 && r.left < at.right && r.right > at.left && r.top < at.bottom && r.bottom > at.top; });
  }
  function windows() { return [].filter.call(root.document.querySelectorAll(WINDOWS), function (w) { return shows(w) && !w.contains(popup) && !popup.contains(w); }); }
  function dims(el) {                                                          // the dark layer of the popup this card is; null: it stands in a page or at the edge
    for (var i = 0, d; i < DARK.length; i++) if (el.matches && el.matches(DARK[i][0])) { d = root.document.querySelector(DARK[i][1]); return shows(d) ? d : null; }
    return null;
  }
  function behind(el) {
    popup = el; dark = dims(el); state = said(); there = windows(); rest(true);
    if (root.MutationObserver) {                                               // it runs right after the click that closes the popup, before the next picture
      watch = new root.MutationObserver(function () { try { if (popup && !stays()) shut(); } catch (e) { unmount(); } });
      watch.observe(root.document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'class', 'style', 'open', 'data-state'] });
    }
    after = !quiet && byHand(); if (!after) blur();
  }
  function over() { clean(); if (after) blur(); }                               // the monograms are down; the popup keeps its blur
  function shut() {                                                            // the popup is closed: what was behind it and in it goes, in one go
    var all = own; leave(); if (!all) return;
    if (raf) { try { root.cancelAnimationFrame(raf); } catch (e) {} raf = 0; }
    clean(); mode = '';
  }
  function leave() {                                                           // the blur is gone, the app goes on, whatever state it is in
    if (watch) { watch.disconnect(); watch = null; }
    if (veil && veil.parentNode) veil.parentNode.removeChild(veil); veil = null; after = false; there = [];
    if (still) rest(false); popup = dark = null; own = false;
  }

  function again() { if (!raf) raf = root.requestAnimationFrame(step); }
  function step(now) { raf = 0; try { picture(now); } catch (e) { unmount(); } }                          // whatever fails: never an app that stays blurred or stands still
  function picture(now) {
    if (popup && !stays()) { shut(); if (!waiting && !canvas) return; }        // closed
    if (waiting) {                                                             // for the card
      var el = find(); if (el && el !== popup && dims(el)) { leave(); behind(el); }                      // in the popup's own first picture
      if (el && el === popup) own = true;
      if (el && quiet) { waiting = false; return; }
      if (!quiet && (!cut || cut.dpr !== dpr)) { if (drawn()) cutAll(); el = null; }                     // the monogram comes from the disk: a few frames, and one to cut it
      if (el && mount(el)) { waiting = false; looked = -1e9; started = last = now; ends = now + MS[mode]; from = clock(); read(now); layOut(); }
      else if (++tries > 3 && now - started > WAIT) { over(); return; }       // a slow PC needs half a second for two pictures, and the monogram takes three
      else { again(); return; }
    }
    if (!canvas) return;
    if (now - last < 9 && now > last) { again(); return; }                     // a fast screen: 60 to 90 pictures a second are enough
    if (canvas.parentNode !== card || !card.getClientRects().length) { over(); return; }                 // closed, or drawn anew
    late = late * 0.8 + (now - last > 24 ? 0.2 : 0);
    if (!lean && late > 0.5) thin();
    var dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now;
    size(); read(now);
    var i, p, d, fade = Math.max(0, Math.min(1, (ends - now) / 400));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, W, H);

    for (i = glows.length - 1; i >= 0; i--) {
      p = glows[i]; if (p.wait > 0) { p.wait -= dt; continue; }
      p.age += dt; if (p.age >= p.life) { glows.splice(i, 1); continue; }
      d = p.age / p.life; var far = p.r * (0.5 + 0.5 * d), g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, far);
      g.addColorStop(0, 'rgba(253,186,116,.4)'); g.addColorStop(0.4, 'rgba(249,115,22,.16)'); g.addColorStop(1, 'rgba(249,115,22,0)');
      ctx.globalAlpha = (1 - d) * (1 - d); ctx.fillStyle = g; ctx.fillRect(p.x - far, p.y - far, far * 2, far * 2);
    }
    for (i = sparks.length - 1; i >= 0; i--) {
      p = sparks[i]; if (p.wait > 0) { p.wait -= dt; continue; }
      p.age += dt; if (p.age >= p.life) { sparks.splice(i, 1); continue; }
      d = Math.exp(-2.7 * dt); p.vx *= d; p.vy = p.vy * d + 60 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      d = p.age / p.life;
      var speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy) || 1, cx = p.vx / speed, sy = p.vy / speed, far1 = speed * 0.12 + 1.5, wide = 2.4 * (1 - 0.6 * d), hx = cx * far1 / 2, hy = sy * far1 / 2;
      ctx.globalAlpha = Math.max(0, Math.min(1, fade * (0.07 + 0.93 * clear(p.x - hx, p.y - hy, 3 + Math.abs(hx), 3 + Math.abs(hy))) * (1 - d * d) * (d > 0.55 ? 0.55 + 0.45 * Math.sin(p.beat + p.age * 34) : 1)));
      ctx.setTransform(dpr * cx * far1, dpr * sy * far1, -dpr * sy * wide, dpr * cx * wide, dpr * p.x, dpr * p.y);
      ctx.fillStyle = tail(p.tone, d >= 0.5); ctx.beginPath(); ctx.moveTo(-1, 0); ctx.lineTo(-0.1, -0.5); ctx.lineTo(0, 0); ctx.lineTo(-0.1, 0.5); ctx.closePath(); ctx.fill();
    }
    for (i = parts.length - 1; i >= 0; i--) if (parts[i].age >= parts[i].life) parts.splice(i, 1);
    crowd = Math.max(1, passing); passing = 0;
    for (i = 0; i < parts.length; i++) {
      p = parts[i]; if (p.wait > 0) { p.wait -= dt; continue; }
      p.age += dt; if (p.age >= p.life) continue;
      fly(p, dt); draw(p, fade);
    }
    ctx.globalAlpha = 1;
    if (from) { ctx.getImageData(0, 0, 1, 1); if (clock() - from > SLOW) thin(); from = 0; }              // reading one point makes it really draw
    if (now >= ends || (!parts.length && !sparks.length && now - started > 300)) over(); else again();
  }

  function clock() { return root.performance && root.performance.now ? root.performance.now() : Date.now(); }
  function thin() {                                                            // every other piece goes, not the few large ones: at once while nobody has seen it, softly later
    var n = 0; lean = true; if (tiny) return;                                   // the note has few and small ones: they stay
    parts.forEach(function (p) { if (p.w < 34 && n++ % 2) p.life = Math.min(p.life, p.age < 0.06 ? p.age : p.age + 0.4); });
    sparks = sparks.filter(function (p, i) { return i % 2; }); glows = [];
  }

  function run(kind) {
    if (typeof root.requestAnimationFrame !== 'function' || !root.document || !root.document.querySelector) return false;
    if (popup && stays()) { clean(); own = false; } else unmount();            // a popup that is open keeps its blur
    mode = kind; waiting = true; late = from = tries = 0; lean = false; quiet = reduced(); dpr = Math.min(2, root.devicePixelRatio || 1); if (!quiet && drawn()) cutAll();
    started = clock(); again();
    return !quiet;
  }

  function fireConfetti() { try { return run('confetti'); } catch (e) { unmount(); return false; } }
  function fireFireworks() { try { return run('fireworks'); } catch (e) { unmount(); return false; } }

  // One export can report through more than one path: any repeat inside 1.2 s, and the same pack inside 5 s, is the same export.
  // Nothing for a failed, refused or cancelled export, or an undo.
  function exportSucceeded(info) {
    if (!info || info.ok === false || info.verified === false || info.cancelled || info.error || info.kind === 'undo' ||
      info.code === 'cancelled' || info.code === 'name_taken') return false;
    var place = String(info.folder || info.outputPath || info.path || info.file || '').replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
    var now = Date.now(), since = now - lastExportAt;
    if (since < 1200 || (place && place === lastExport && since < 5000)) return false;
    lastExportAt = now; lastExport = place;
    return fireConfetti();
  }
  function keyActivated() {
    var now = Date.now(); if (now - lastKeyAt < 1500) return false; lastKeyAt = now;
    return fireFireworks();
  }

  var api = { fireConfetti: fireConfetti, fireFireworks: fireFireworks, exportSucceeded: exportSucceeded, keyActivated: keyActivated,
    active: function () { return !!canvas || waiting; }, behind: function () { return { blur: !!veil, later: after, running: !!raf, still: still }; }, particles: function () { return parts.length + sparks.length; },
    pieces: function () { return parts.map(function (p) { return Object.assign({}, p, { q: p.q.slice(), flying: !p.down && p.age > 0 }); }); }, look: LOOK };
  root.MMCelebrate = api;

  // Wiring. exportDone fires only for a finished export of the older flow; buildDone only for a finished
  // startBuild build (the host sends one or the other, never both). Failures never reach these.
  var MM = root.MM;
  if (MM && typeof MM.hook === 'function') {
    MM.hook('exportDone', function (info) { exportSucceeded(info); });
    MM.hook('buildDone', function (e) { exportSucceeded(e); });
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
