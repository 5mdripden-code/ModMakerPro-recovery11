/* ModMaker 1.7.6 (claude/n176-sprite): the Sprite animation panel.
   A drop-in: nothing in app.js calls this file. It asks the host getPluginInfo() once the app is up and, only when the
   sprite plug-in flag is on, adds one "Sprite animation" chip to the preview's top row. The chip opens a dialog:
   presets, frames (built-in art or 2-6 dropped PNGs), sliders, a drawn preview that follows the same rules as the export
   (sprite-anim.js = modmaker/sprite_anim.py, golden parity), the layer count and copyable errors.
   Design keys: sprite-* (modmaker/sprite_fx.py KEYS). Writes go straight to bridge.setParam so a refusal (layer limit)
   comes back here as a sentence and the slider goes back; S.params is updated the same way app.js does. */
(function () {
  'use strict';
  const SA = () => window.MMSpriteAnim;
  const MMx = () => window.MM || null;
  const br = () => (MMx() && MMx().bridge) || window.bridge || {};
  const P = () => (MMx() && MMx().S && MMx().S.params) || (window.__spxParams = window.__spxParams || {});
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const NO_FRAMES = 'Add 2 to 6 frame pictures (PNG), or pick a built-in animation.';
  const ORDER = ['crawl', 'scatter', 'assemble', 'flipbook', 'halo', 'hit'];
  const PNG_KEYS = [1, 2, 3, 4, 5, 6].map(i => 'sprite-png-' + i);
  const FRAME_TINTS = ['#f97316', '#fb923c', '#fdba74', '#f59e0b', '#ea580c', '#fcd34d'];
  /* [design key, config field, label, unit, shown as] Main sliders first; the rest sit under "More". */
  const MAIN = [
    ['sprite-speed', 'speed', 'Speed', 'm/s'],
    ['sprite-brake', 'brake', 'Brake at', 'pct'],
    ['sprite-spread', 'spread', 'Spread', 'm'],
    ['sprite-fps', 'fps', 'Frame rate', 'fps'],
    ['sprite-size', 'size', 'Size', 'm'],
    ['sprite-copies', 'copies', 'Copies', ''],
    ['sprite-life', 'life', 'Duration', 's'],
  ];
  const MORE = [
    ['sprite-distance', 'distance', 'Start distance', 'm'],
    ['sprite-height', 'height', 'Height', 'm'],
    ['sprite-brake-strength', 'brake_strength', 'Stop hardness', ''],
    ['sprite-walk', 'walk', 'Frames flip until', 'pct'],
    ['sprite-fade', 'fade', 'Fade out', 's'],
  ];
  const CHOICE = {
    'sprite-playback': ['Frames', [['hold', 'Play once, hold last'], ['loop', 'Loop']]],
    'sprite-aim': ['Aim', [['parallel', 'Straight'], ['inward', 'Inward'], ['outward', 'Outward'], ['none', 'Stay']]],
  };
  const ICONS = {
    crawl: '<path d="M4 6h16M7 10h10M10 14h4"/><path d="M12 15v6m0 0-3-3m3 3 3-3"/>',
    scatter: '<circle cx="12" cy="12" r="2"/><path d="M12 8V3m0 0-2 2m2-2 2 2M12 16v5m0 0-2-2m2 2 2-2M8 12H3m0 0 2-2m-2 2 2 2M16 12h5m0 0-2-2m2 2-2 2"/>',
    assemble: '<circle cx="12" cy="12" r="2"/><path d="M12 3v5m0 0-2-2m2 2 2-2M12 21v-5m0 0-2 2m2-2 2 2M3 12h5m0 0-2-2m2 2-2 2M21 12h-5m0 0 2-2m-2 2 2 2"/>',
    flipbook: '<rect x="4" y="7" width="11" height="13" rx="2"/><path d="M8 4h10a2 2 0 0 1 2 2v11"/>',
    halo: '<ellipse cx="12" cy="9" rx="8" ry="3"/><path d="m6 9 .7 1.4L8 11l-1.3.6L6 13l-.7-1.4L4 11l1.3-.6zM18 7l.6 1.2 1.2.6-1.2.6L18 10.6l-.6-1.2-1.2-.6 1.2-.6z"/><path d="M9 17a3 3 0 0 0 6 0"/>',
    hit: '<path d="m12 3 1.8 5.2L19 6l-2.4 4.6L21 12l-4.4 1.4L19 18l-5.2-2.2L12 21l-1.8-5.2L5 18l2.4-4.6L3 12l4.4-1.4L5 6l5.2 2.2z"/>',
  };
  const svg = (body, size) => `<svg viewBox="0 0 24 24" width="${size || 22}" height="${size || 22}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

  let info = null;            // getPluginInfo().sprite
  let launcher = null, root = null;
  let errText = '', noteText = '';
  const urlByPath = {};       // frame path -> data URL (dropped this session; the host sends the saved ones)
  const imgCache = {};        // url -> Image
  let playing = true, slow = false, t0 = 0, raf = 0, lastSpec = null, lastFrameKey = '';
  let busy = false;

  /* ------------------------------------------------------------------ state */
  const data = () => (SA() && SA().data()) || {};
  const rangeOf = field => (data().RANGES || {})[field] || [0, 1, 0.1];
  function artId() { return String(P()['sprite-art'] || 'png'); }
  function artRow(id) { return ((info && info.art) || []).find(r => r.id === id) || null; }
  function pngPaths() {
    const out = [], p = P();
    for (const k of PNG_KEYS) { const v = p[k]; if (!v || typeof v !== 'string') break; out.push(v); }
    return out;
  }
  /* The picture for each frame: built-in art URLs, or the user's frames (dropped data URL, else the host's copy). */
  function frameUrls() {
    const id = artId();
    if (id !== 'png') { const row = artRow(id); return row ? row.frames.slice() : []; }
    const host = (info && info.frameUrls) || [];
    return pngPaths().map((path, i) => urlByPath[path] || host[i] || '');
  }
  function frameCount() { return frameUrls().length; }
  /* The resolved config the export would use (null + the sentence when it cannot be built). */
  function resolved(params) {
    const n = frameCount();
    try { return { cfg: SA().resolve(params || P(), n || null), error: '' }; }
    catch (e) { return { cfg: null, error: e && e.message ? e.message : String(e) }; }
  }
  function isOn() { return P()['sprite-on'] === true; }
  function problem() {
    const r = resolved();
    if (r.error) return r.error;
    if (isOn() && !frameCount()) return NO_FRAMES;
    return '';
  }

  /* ------------------------------------------------------------------ host writes */
  function bridgeCall(name, ...args) {
    const b = br();
    if (typeof b[name] !== 'function') return Promise.reject(new Error('This ModMaker build has no ' + name + ' yet. Update ModMaker and try again.'));
    return Promise.resolve(b[name](...args)).then(res => {
      if (res && typeof res === 'object' && res.ok === false) { const e = new Error(res.error || 'The change was refused.'); e.code = res.code; throw e; }
      return res;
    });
  }
  /* One key: local first (the preview follows at once), then the host. A refusal puts the old value back. */
  async function commit(key, value) {
    const p = P(), had = Object.prototype.hasOwnProperty.call(p, key), old = p[key];
    p[key] = value;
    const local = SA() ? resolved().error : '';
    if (local) { if (had) p[key] = old; else delete p[key]; showError(local); render(); return false; }
    try {
      await bridgeCall('setParam', key, value);
      const M = MMx(); if (M && M.fire) M.fire('edit', key);
      return true;
    } catch (e) {
      if (had) p[key] = old; else delete p[key];
      showError(e && e.message ? e.message : String(e)); render(); return false;
    }
  }
  /* Several keys in an order where every step is a buildable design: copies drop to 1 first (any 1-6 frames fit),
     the other keys follow, and copies get their final value last. */
  async function commitAll(changes) {
    if (busy) return false;
    busy = true;
    try {
      const final = Object.prototype.hasOwnProperty.call(changes, 'sprite-copies') ? changes['sprite-copies'] : undefined;
      const now = resolved().cfg;
      if (final !== undefined && now && now.copies !== 1 && P()['sprite-copies'] !== 1) { if (!(await commit('sprite-copies', 1))) return false; }
      for (const [k, v] of Object.entries(changes)) {
        if (k === 'sprite-copies') continue;
        if (P()[k] === v || (v === '' && (P()[k] == null || P()[k] === ''))) continue;
        if (!(await commit(k, v))) return false;
      }
      if (final !== undefined && P()['sprite-copies'] !== final) { if (!(await commit('sprite-copies', final))) return false; }
      showError('');
      return true;
    } finally { busy = false; render(); }
  }
  /* Picking a preset clears the sliders (= the preset's own numbers). Copies only stay explicit when the preset's
     own count would not fit the frames you have (3 copies x 6 frames = 18 > 6 layers). */
  function presetChanges(id) {
    const ch = { 'sprite-preset': id };
    MAIN.concat(MORE).forEach(([k]) => { if (k !== 'sprite-copies') ch[k] = ''; });
    Object.keys(CHOICE).forEach(k => { ch[k] = ''; });
    const pc = SA().presetConfig(id), n = frameCount() || Number(pc.frames), max = Math.max(1, Math.floor(data().MAX_EVENTS / n));
    ch['sprite-copies'] = Number(pc.copies) > max ? max : '';
    return ch;
  }
  function pickPreset(id) { return commitAll(presetChanges(id)); }
  function pickArt(id) {
    const row = artRow(id);
    if (!row) return commitAll({ 'sprite-art': 'png', 'sprite-copies': copiesFitting(pngPaths().length) });
    const ch = Object.assign({ 'sprite-art': id }, row.preset && ORDER.includes(row.preset) ? presetChanges(row.preset) : {});
    const max = Math.max(1, Math.floor(data().MAX_EVENTS / row.frames.length));
    const want = SA().presetConfig(row.preset || String(P()['sprite-preset'] || 'crawl')).copies;
    ch['sprite-copies'] = Number(want) > max ? max : '';   // the art's own frame count decides, not the frames on screen now
    return commitAll(ch);
  }
  function copiesFitting(n) {
    const cur = resolved().cfg; const c = cur ? cur.copies : 1; const max = Math.max(1, Math.floor(data().MAX_EVENTS / Math.max(1, n)));
    return c > max ? max : (P()['sprite-copies'] === undefined ? '' : P()['sprite-copies']);
  }

  /* ------------------------------------------------------------------ frames (PNG drop) */
  const readUrl = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result || '')); r.onerror = () => no(new Error('Could not read ' + f.name)); r.readAsDataURL(f); });
  async function addFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length || busy) return;
    const bad = files.filter(f => !/\.png$/i.test(f.name || '') && f.type !== 'image/png');
    if (bad.length) { showError(`Frames must be PNG pictures with a see-through background. ${bad.map(f => f.name).join(', ')} ${bad.length === 1 ? 'is' : 'are'} not PNG.`); return; }
    const have = artId() === 'png' ? pngPaths().length : 0, room = data().MAX_FRAMES - have;
    const take = files.slice(0, Math.max(0, room));
    if (!take.length) { showError(`You already have ${data().MAX_FRAMES} frames, the most one animation can switch. Remove one first.`); return; }
    busy = true; render();
    try {
      if (artId() !== 'png' || (resolved().cfg && resolved().cfg.copies !== 1)) {
        busy = false;
        if (!(await commitAll({ 'sprite-copies': 1, 'sprite-art': 'png' }))) return;
        busy = true;
      }
      let slot = artId() === 'png' ? pngPaths().length : 0;
      for (const f of take) {
        const url = await readUrl(f);
        const res = await bridgeCall('savePluginImage', 'sprite-frame-' + (slot + 1), f.name || 'frame.png', url);
        const path = (res && res.path) || '';
        if (!path) throw new Error('The frame was not saved. Try the PNG again.');
        urlByPath[path] = url;
        P()[PNG_KEYS[slot]] = path;
        slot++;
      }
      noteText = files.length > take.length ? `Only ${data().MAX_FRAMES} frames fit; ${files.length - take.length} ${files.length - take.length === 1 ? 'was' : 'were'} left out.` : '';
      busy = false;
      const want = SA().presetConfig(String(P()['sprite-preset'] || 'crawl')).copies, max = Math.max(1, Math.floor(data().MAX_EVENTS / slot));
      await commitAll({ 'sprite-copies': Number(want) > max ? max : '' });
      const M = MMx(); if (M && M.fire) M.fire('edit', 'sprite-png-1');
      await refreshInfo();
    } catch (e) {
      showError(e && e.message ? e.message : String(e));
    } finally { busy = false; render(); }
  }
  async function moveFrame(i, dir) {
    const paths = pngPaths(), j = i + dir;
    if (j < 0 || j >= paths.length) return;
    const ch = {}; ch[PNG_KEYS[i]] = paths[j]; ch[PNG_KEYS[j]] = paths[i];
    await commitAll(ch); await refreshInfo();
  }
  async function removeFrame(i) {
    const paths = pngPaths(); if (i >= paths.length) return;
    const rest = paths.filter((_, k) => k !== i), ch = { 'sprite-copies': 1 };
    PNG_KEYS.forEach((k, k2) => { if (k2 < paths.length) ch[k] = rest[k2] || ''; });
    // keep copies at 1 for the shuffle, then put back the most that fit
    if (await commitAll(ch)) {
      const want = SA().presetConfig(String(P()['sprite-preset'] || 'crawl')).copies, max = Math.max(1, Math.floor(data().MAX_EVENTS / Math.max(1, rest.length)));
      await commitAll({ 'sprite-copies': Number(want) > max ? max : '' });
    }
    await refreshInfo();
  }

  /* ------------------------------------------------------------------ info */
  async function refreshInfo() {
    try {
      const res = await bridgeCall('getPluginInfo');
      info = res && res.on && res.on.sprite ? res.sprite || {} : null;
    } catch (e) { info = null; }
    placeLauncher();
    if (root && !root.hidden) render();
    return info;
  }

  /* ------------------------------------------------------------------ errors */
  function showError(msg) {
    errText = String(msg || '');
    if (!root) return;
    const box = root.querySelector('[data-spx-err]');
    if (box) { box.hidden = !errText; const t = box.querySelector('.spx-err-text'); if (t) t.textContent = errText; }
  }
  function copyText(text) {
    const b = br();
    const done = () => { const M = MMx(); if (M && M.toast) M.toast('Copied', 'info', 1400); };
    if (typeof b.copyText === 'function') return Promise.resolve(b.copyText(text)).then(done, () => {});
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(done, () => {});
  }

  /* ------------------------------------------------------------------ launcher */
  function placeLauncher() {
    const on = !!info;
    if (!on) { if (launcher) launcher.hidden = true; if (root) root.hidden = true; return; }
    if (!launcher) {
      launcher = document.createElement('button');
      launcher.type = 'button';
      launcher.className = 'chip spx-launch';
      launcher.setAttribute('data-spx-open', '1');
      launcher.innerHTML = `${svg(ICONS.flipbook, 14)}<span>Sprite animation</span><i class="spx-dot" aria-hidden="true"></i>`;
      launcher.addEventListener('click', open);
      const row = document.querySelector('#preview-stage .ov-tl') || document.querySelector('#preview-stage') || document.body;
      row.appendChild(launcher);
    }
    launcher.hidden = false;
    launcher.classList.toggle('on', isOn());
    launcher.title = isOn() ? 'Sprite animation is on for this pack' : 'Sprite animation (off)';
  }

  /* ------------------------------------------------------------------ dialog */
  function open() {
    if (!info) return;
    if (!root) {
      root = document.createElement('div');
      root.className = 'spx-scrim';
      root.setAttribute('role', 'dialog');
      root.setAttribute('aria-modal', 'true');
      root.setAttribute('aria-labelledby', 'spx-title');
      document.body.appendChild(root);
      wire(root);
    }
    root.hidden = false;
    document.documentElement.classList.add('spx-open');
    errText = ''; noteText = '';
    render();
    replay();
    refreshInfo();
    const first = root.querySelector('.spx-close'); if (first) first.focus();
  }
  function close() {
    if (!root) return;
    root.hidden = true;
    document.documentElement.classList.remove('spx-open');
    cancelAnimationFrame(raf); raf = 0;
    placeLauncher();
    if (launcher) launcher.focus();
  }

  function fmt(field, v, unit, cfg) {
    const n = Number(v);
    if (unit === 'pct') {
      const life = cfg ? Number(cfg.life) : 1;
      return `${Math.round(n * 100)}% · ${(n * life).toFixed(1)} s`;
    }
    const step = rangeOf(field)[2], d = String(step).includes('.') ? Math.min(2, String(step).split('.')[1].length) : 0;
    return n.toFixed(d) + (unit ? ' ' + unit : '');
  }
  function sliderHtml([key, field, label, unit], cfg) {
    const [lo, hi, step] = rangeOf(field);
    let v = cfg ? cfg[field] : SA().presetConfig('crawl')[field];
    if (typeof v !== 'number') v = Number(v) || lo;
    const own = P()[key] !== undefined && P()[key] !== '';
    const max = field === 'copies' ? Math.min(hi, data().MAX_EVENTS) : hi;
    return `<label class="spx-sl${own ? ' own' : ''}"><span class="spx-sl-top"><b>${esc(label)}</b><output data-spx-out="${key}">${esc(fmt(field, v, unit, cfg))}</output></span>
      <input type="range" min="${lo}" max="${max}" step="${step}" value="${v}" data-spx-k="${key}" data-spx-f="${field}" data-spx-u="${unit}" aria-label="${esc(label)}"></label>`;
  }
  function segHtml(key, cfg) {
    const [label, opts] = CHOICE[key], field = data().CHOICE_KEYS[key][0], cur = cfg ? cfg[field] : '';
    return `<div class="spx-segrow"><span class="spx-seglab">${esc(label)}</span><span class="spx-seg" role="radiogroup" aria-label="${esc(label)}">${
      opts.map(([v, t]) => `<button type="button" role="radio" aria-checked="${cur === v}" class="${cur === v ? 'on' : ''}" data-spx-choice="${key}" data-spx-v="${v}">${esc(t)}</button>`).join('')}</span></div>`;
  }
  function layersHtml(cfg) {
    const max = data().MAX_EVENTS || 6, used = cfg ? cfg.frames * cfg.copies : 0;
    let cells = '';
    for (let i = 0; i < max; i++) cells += `<i class="${i < used ? 'on' : ''}"></i>`;
    return `<div class="spx-layers" data-full="${used >= max}"><span>Layers</span><span class="spx-cells" aria-hidden="true">${cells}</span><b>${used} of ${max}</b>${cfg ? `<small>${cfg.frames} frame${cfg.frames === 1 ? '' : 's'} × ${cfg.copies} cop${cfg.copies === 1 ? 'y' : 'ies'}</small>` : ''}</div>`;
  }
  function framesHtml() {
    const id = artId(), rows = (info && info.art) || [];
    const urls = frameUrls();
    const cards = rows.map(r => `<button type="button" class="spx-art${id === r.id ? ' on' : ''}" data-spx-art="${esc(r.id)}" role="radio" aria-checked="${id === r.id}" title="${esc(r.hint || r.label)}">
        <span class="spx-art-pic checker"><img src="${esc(r.frames[0])}" alt=""></span><b>${esc(r.label)}</b><small>${r.frames.length} frames</small></button>`).join('');
    const mine = `<button type="button" class="spx-art spx-art-mine${id === 'png' ? ' on' : ''}" data-spx-art="png" role="radio" aria-checked="${id === 'png'}">
        <span class="spx-art-pic">${svg('<path d="M12 16V4m0 0-4 4m4-4 4 4"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>', 22)}</span><b>Your PNGs</b><small>2 to 6 frames</small></button>`;
    let body = '';
    if (id === 'png') {
      const paths = pngPaths();
      const tiles = paths.map((p, i) => `<div class="spx-fr" data-spx-fr="${i}"><span class="spx-fr-pic checker">${urls[i] ? `<img src="${esc(urls[i])}" alt="Frame ${i + 1}">` : `<em>${i + 1}</em>`}</span>
          <span class="spx-fr-bar"><b>${i + 1}</b><button type="button" class="spx-ib" data-spx-move="${i}" data-spx-dir="-1" aria-label="Move frame ${i + 1} left"${i === 0 ? ' disabled' : ''}>‹</button><button type="button" class="spx-ib" data-spx-move="${i}" data-spx-dir="1" aria-label="Move frame ${i + 1} right"${i === paths.length - 1 ? ' disabled' : ''}>›</button><button type="button" class="spx-ib spx-x" data-spx-remove="${i}" aria-label="Remove frame ${i + 1}">×</button></span></div>`).join('');
      const full = paths.length >= (data().MAX_FRAMES || 6);
      body = `<div class="spx-frames">${tiles}${full ? '' : `<div class="spx-drop" data-spx-drop="1" role="button" tabindex="0" aria-label="Drop PNG frames or browse">
          ${svg('<path d="M12 16V4m0 0-4 4m4-4 4 4"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>', 20)}<b>${paths.length ? 'Add frames' : 'Drop 2 to 6 PNG frames'}</b><small>in play order, or <span class="spx-link">browse</span></small>
          <input type="file" accept=".png,image/png" multiple hidden data-spx-file="1"></div>`}</div>
        <p class="spx-hint">Same-size PNGs with a see-through background look best. Frame 1 plays first.</p>`;
    }
    return `<div class="spx-arts" role="radiogroup" aria-label="Frames">${cards}${mine}</div>${body}`;
  }
  const playIcon = () => playing ? svg('<path d="M9 6v12M15 6v12"/>', 16) : svg('<path d="M8 5v14l11-7z"/>', 16);
  /* While a slider is in use only the numbers around it change. Drawing the whole window again replaced the slider under
     the pointer: the next arrow key went nowhere and the focus was lost. */
  function renderTuned(cfg, prob) {
    const held = document.activeElement;
    if (!held || !held.matches('[data-spx-k]') || !root.contains(held)) return false;
    const fresh = document.createElement('div');
    MAIN.concat(MORE).forEach(s => {
      fresh.innerHTML = sliderHtml(s, cfg);
      const now = fresh.querySelector('input'), el = root.querySelector(`[data-spx-k="${s[0]}"]`), row = el && el.closest('.spx-sl');
      if (!row) return;
      row.className = fresh.firstChild.className;
      if (el.matches(':active') || (el === held && el.__old)) return;   // being dragged: its number is newer
      if (el.value !== now.value) el.value = now.value;
      row.querySelector('output').textContent = fresh.querySelector('output').textContent;
    });
    const layers = root.querySelector('.spx-layers'); if (layers) layers.outerHTML = layersHtml(cfg);
    const note = root.querySelector('.spx-note'); if (note) { note.hidden = !noteText; note.textContent = noteText; }
    const err = root.querySelector('[data-spx-err]');
    if (err) { err.hidden = !(errText || prob); err.querySelector('.spx-err-text').textContent = errText || prob; }
    const play = root.querySelector('[data-spx-play]');   // a new number starts the preview again
    if (play) { play.setAttribute('aria-label', playing ? 'Pause' : 'Play'); play.innerHTML = playIcon(); }
    const wait = root.querySelector('.spx-busy'); if (wait) wait.hidden = !busy;
    lastSpec = null; lastFrameKey = '';
    return true;
  }
  function render() {
    if (!root || root.hidden || !SA()) return;
    const r = resolved(), cfg = r.cfg, pid = String(P()['sprite-preset'] || 'crawl');
    const presets = ORDER.filter(id => (data().PRESETS || {})[id]);
    const hint = ((data().PRESETS || {})[pid] || {}).hint || '';
    const prob = problem();
    if (renderTuned(cfg, prob)) return;
    const keepScroll = root.querySelector('.spx-side'); const st = keepScroll ? keepScroll.scrollTop : 0;
    root.innerHTML = `<div class="spx-card">
      <header class="spx-head">
        <span class="spx-badge">${svg(ICONS.flipbook, 22)}</span>
        <div class="spx-title"><h2 id="spx-title">Sprite animation <span class="spx-beta">Beta</span></h2>
          <p>Your pictures play as a flipbook on the kill, and can crawl, scatter or circle.</p></div>
        <button type="button" class="spx-close" data-spx-close="1" aria-label="Close">${svg('<path d="M6 6l12 12M18 6 6 18"/>', 18)}</button>
      </header>
      <div class="spx-body">
        <div class="spx-side">
          <div class="spx-onrow">
            <div><b>Add to this pack</b><small>${isOn() ? 'On: the kill plays this animation instead of the other kill layers.' : 'Off: the pack is built exactly as before.'}</small></div>
            <span class="spx-seg spx-onseg" role="radiogroup" aria-label="Add to this pack"><button type="button" role="radio" aria-checked="${!isOn()}" class="${isOn() ? '' : 'on'}" data-spx-on="0">Off</button><button type="button" role="radio" aria-checked="${isOn()}" class="${isOn() ? 'on' : ''}" data-spx-on="1">On</button></span>
          </div>
          <section><h3><span>1</span>Motion</h3>
            <div class="spx-presets" role="radiogroup" aria-label="Motion preset">${presets.map(id => {
              const row = data().PRESETS[id];
              return `<button type="button" class="spx-pre${pid === id ? ' on' : ''}" data-spx-preset="${id}" role="radio" aria-checked="${pid === id}">${svg(ICONS[id] || ICONS.flipbook, 20)}<b>${esc(row.label)}</b></button>`;
            }).join('')}</div>
            <p class="spx-hint">${esc(hint)}</p></section>
          <section><h3><span>2</span>Frames</h3>${framesHtml()}</section>
          <section><h3><span>3</span>Tune</h3>
            <div class="spx-sliders">${MAIN.map(s => sliderHtml(s, cfg)).join('')}</div>
            <details class="spx-more"${root.__more ? ' open' : ''}><summary>More settings</summary>
              <div class="spx-sliders">${MORE.map(s => sliderHtml(s, cfg)).join('')}</div>
              ${Object.keys(CHOICE).map(k => segHtml(k, cfg)).join('')}
            </details>
            <button type="button" class="spx-link spx-reset" data-spx-reset="1">Reset to the preset's numbers</button>
          </section>
        </div>
        <div class="spx-main">
          <div class="spx-stage"><canvas class="spx-canvas" aria-label="Sprite animation preview"></canvas>
            <span class="spx-stage-tag">Drawn preview. In-game look can differ.</span>
            <div class="spx-ctl">
              <button type="button" class="spx-cb" data-spx-play="1" aria-label="${playing ? 'Pause' : 'Play'}">${playIcon()}</button>
              <button type="button" class="spx-cb" data-spx-replay="1" aria-label="Play again">${svg('<path d="M4 12a8 8 0 1 0 3-6.2"/><path d="M4 4v4h4"/>', 16)}</button>
              <button type="button" class="spx-cb spx-slow${slow ? ' on' : ''}" data-spx-slow="1" aria-pressed="${slow}">¼×</button>
              <span class="spx-clock" data-spx-clock="1">0.0 s</span>
            </div>
          </div>
          <div class="spx-strip" data-spx-strip="1"></div>
          <div class="spx-track" data-spx-track="1"></div>
          ${layersHtml(cfg)}
          <div class="spx-note"${noteText ? '' : ' hidden'}>${esc(noteText)}</div>
          <div class="spx-err" data-spx-err="1" role="alert"${(errText || prob) ? '' : ' hidden'}>
            <span class="spx-err-text">${esc(errText || prob)}</span><button type="button" class="spx-copy" data-spx-copy="1">Copy</button></div>
        </div>
      </div>
      <footer class="spx-foot"><span class="spx-busy"${busy ? '' : ' hidden'}>Saving…</span><button type="button" class="spx-go" data-spx-close="1">Done</button></footer>
    </div>`;
    const side = root.querySelector('.spx-side'); if (side) side.scrollTop = st;
    lastSpec = null; lastFrameKey = '';
    drawStrip();
    if (!raf) loop();
  }

  /* ------------------------------------------------------------------ preview */
  function spec() {
    const r = resolved();
    if (!r.cfg) return lastSpec;
    const key = JSON.stringify(r.cfg) + '|' + frameUrls().length;
    if (lastSpec && lastFrameKey === key) return lastSpec;
    try { lastSpec = SA().buildSpec(r.cfg, frameUrls().map(u => aspectOf(u))); lastFrameKey = key; } catch (e) { /* keep the last good one */ }
    return lastSpec;
  }
  function img(url) {
    if (!url) return null;
    let im = imgCache[url];
    if (!im) { im = new Image(); im.decoding = 'async'; im.onload = () => { lastFrameKey = ''; }; im.src = url; imgCache[url] = im; }
    return im.complete && im.naturalWidth ? im : null;
  }
  function aspectOf(url) { const im = img(url); return im ? im.naturalHeight / Math.max(1, im.naturalWidth) : 1; }
  function replay() { t0 = performance.now(); playing = true; }
  /* Scene coordinates [x right, d toward the shooter, h up], the victim's feet at 0. World space: z is up.
     Effect space (the kill effect's own axes, [RIG?] until the axis-map clip): the spider layout starts at y -1.5 and
     moves along +z toward you, so a "line" layout reads y + the z travel as depth; other layouts read y as up. */
  function scenePos(e, p, cfg) {
    if (cfg.space === 'world') return [p[0], -p[1], p[2]];
    if (cfg.layout === 'line') return [p[0], p[1] + (p[2] - e.spawn[2]), Math.max(0, Number(cfg.height) || 0)];
    return [p[0], p[2], p[1] + 1.0];
  }
  function camera(w, h) {
    const C = [0, 4.4, 1.6], T = [0, -0.4, 0.7];
    const f = norm([T[0] - C[0], T[1] - C[1], T[2] - C[2]]);
    const r = norm([-f[1], f[0], 0]);           // cross(up, f) with up = h
    const u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
    const up = u[2] < 0 ? u.map(v => -v) : u;
    const rr = (r[0] < 0 ? r.map(v => -v) : r);
    const focal = h * 1.15;
    return P3 => {
      const v = [P3[0] - C[0], P3[1] - C[1], P3[2] - C[2]];
      const z = dot(v, f); if (z < 0.2) return null;
      return { x: w / 2 + focal * dot(v, rr) / z, y: h / 2 - focal * dot(v, up) / z, s: focal / z };
    };
  }
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  function loop() {
    raf = requestAnimationFrame(loop);
    if (!root || root.hidden) { cancelAnimationFrame(raf); raf = 0; return; }
    draw();
  }
  function now(sp) {
    const life = sp ? Number(sp.life) : 2, cycle = life + 0.8;
    const el = ((performance.now() - t0) / 1000) * (slow ? 0.25 : 1);
    if (!playing) return root.__paused != null ? root.__paused : 0;
    return el % cycle;
  }
  function draw() {
    const cv = root && root.querySelector('.spx-canvas'); if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sp = spec(), t = now(sp), cam = camera(w, h);
    // backdrop
    const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#121317'); bg.addColorStop(0.55, '#0d0e11'); bg.addColorStop(1, '#09090b');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    // floor grid
    g.lineWidth = 1;
    for (let i = -6; i <= 6; i++) {
      line(g, cam, [i * 0.5, -4, 0], [i * 0.5, 3.4, 0], `rgba(255,255,255,${i === 0 ? 0.07 : 0.035})`);
      line(g, cam, [-3, i * 0.5 - 0.6, 0], [3, i * 0.5 - 0.6, 0], 'rgba(255,255,255,0.035)');
    }
    const o = cam([0, 0, 0]);
    if (o) { const rg = g.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.s * 0.9); rg.addColorStop(0, 'rgba(249,115,22,.16)'); rg.addColorStop(1, 'rgba(249,115,22,0)'); g.fillStyle = rg; g.beginPath(); g.ellipse(o.x, o.y, o.s * 0.9, o.s * 0.28, 0, 0, Math.PI * 2); g.fill(); }
    // sprites behind / in front of the victim: sort by depth
    const items = [];
    if (sp) {
      let state = SA().frameAt(sp, t);
      // exactly on a hard cut both frames sit at ~0 alpha for an instant (the game never samples it long enough to
      // matter); a held preview moment would show nothing, so draw the frame just after the cut
      if (state.some(s => s && s.frame >= 0 && s.alpha < 0.02 && s.alpha > 0)) {
        const after = SA().frameAt(sp, Math.min(Number(sp.life), t + 0.004));
        state = state.map((s, c) => (s && after[c] && s.alpha < 0.02 && after[c].alpha > s.alpha ? after[c] : s));
      }
      state.forEach((s, c) => { if (!s || s.frame < 0 || s.alpha <= 0.01) return; const e = sp.emitters[c]; items.push({ s, pos: scenePos(e, s.pos, sp.config) }); });
    }
    items.push({ victim: true, pos: [0, 0, 0] });
    // a sprite level with the body (Animate in place) draws in front of it [RIG?: in game the torso may hide part of it]
    items.sort((a, b) => (a.pos[1] - b.pos[1]) || (a.victim ? -1 : b.victim ? 1 : 0));
    const urls = frameUrls();
    for (const it of items) {
      if (it.victim) { victim(g, cam); continue; }
      const q = cam(it.pos), ground = cam([it.pos[0], it.pos[1], 0]); if (!q) continue;
      const fr = sp.frames[it.s.frame], wM = Number(fr.whd[0]), hM = Number(fr.whd[1]) || wM;
      const pw = wM * q.s, ph = hM * q.s;
      if (ground) { g.fillStyle = `rgba(0,0,0,${0.35 * it.s.alpha})`; g.beginPath(); g.ellipse(ground.x, ground.y, pw * 0.42, pw * 0.11, 0, 0, Math.PI * 2); g.fill(); }
      const im = img(urls[it.s.frame]);
      g.globalAlpha = Math.max(0, Math.min(1, it.s.alpha));
      const lift = sp.config.space !== 'world' && sp.config.layout === 'line' ? ph / 2 : 0;
      if (im) g.drawImage(im, q.x - pw / 2, q.y - ph / 2 - lift, pw, ph);
      else tile(g, q.x - pw / 2, q.y - ph / 2 - lift, pw, ph, it.s.frame);
      g.globalAlpha = 1;
    }
    // the shooter's side
    g.fillStyle = 'rgba(161,161,170,.75)'; g.font = '600 11px Inter, "Segoe UI", system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText('YOU', w / 2, h - 10);
    const clock = root.querySelector('[data-spx-clock]'); if (clock) clock.textContent = (sp && t <= Number(sp.life) ? t : (sp ? Number(sp.life) : 0)).toFixed(1) + ' s';
    drawTrack(sp, t);
  }
  function line(g, cam, a, b, colour) { const p = cam(a), q = cam(b); if (!p || !q) return; g.strokeStyle = colour; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke(); }
  function victim(g, cam) {
    const feet = cam([0, 0, 0]), hip = cam([0, 0, 0.95]), sh = cam([0, 0, 1.45]), head = cam([0, 0, 1.68]);
    if (!feet || !hip || !sh || !head) return;
    const s = sh.s;
    const body = g.createLinearGradient(0, head.y, 0, feet.y); body.addColorStop(0, '#3a3b42'); body.addColorStop(1, '#1d1e23');
    g.fillStyle = body; g.strokeStyle = 'rgba(249,115,22,.35)'; g.lineWidth = 1.2;
    round(g, sh.x - 0.22 * s, sh.y, 0.44 * s, hip.y - sh.y + 0.05 * s, 0.1 * s); g.fill(); g.stroke();
    round(g, hip.x - 0.17 * s, hip.y, 0.15 * s, feet.y - hip.y, 0.06 * s); g.fill();
    round(g, hip.x + 0.02 * s, hip.y, 0.15 * s, feet.y - hip.y, 0.06 * s); g.fill();
    g.beginPath(); g.arc(head.x, head.y, 0.12 * s, 0, Math.PI * 2); g.fill(); g.stroke();
  }
  function round(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function tile(g, x, y, w, h, j) {
    g.fillStyle = FRAME_TINTS[j % FRAME_TINTS.length]; round(g, x, y, w, h, Math.min(w, h) * 0.18); g.fill();
    g.fillStyle = '#111'; g.font = `700 ${Math.max(9, Math.round(h * 0.45))}px Inter, "Segoe UI", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(j + 1), x + w / 2, y + h / 2 + 1); g.textBaseline = 'alphabetic';
  }
  function drawStrip() {
    const el = root && root.querySelector('[data-spx-strip]'); if (!el) return;
    const urls = frameUrls(), r = resolved(), n = urls.length || (r.cfg ? r.cfg.frames : 0);
    let html = '';
    for (let j = 0; j < n; j++) html += `<span class="spx-st${urls[j] ? ' checker' : ''}" data-spx-st="${j}" style="--c:${FRAME_TINTS[j % FRAME_TINTS.length]}">${urls[j] ? `<img src="${esc(urls[j])}" alt="">` : ''}<b>${j + 1}</b></span>`;
    el.innerHTML = html;
  }
  function drawTrack(sp, t) {
    const el = root && root.querySelector('[data-spx-track]'); if (!el || !sp) return;
    const life = Number(sp.life);
    if (el.__key !== lastFrameKey) {
      el.__key = lastFrameKey;
      const segs = SA().timeline(sp).map(s => `<i style="left:${(s.from / life * 100).toFixed(3)}%;width:${Math.max(0.4, (s.to - s.from) / life * 100).toFixed(3)}%;background:${FRAME_TINTS[s.frame % FRAME_TINTS.length]}" title="Frame ${s.frame + 1}"></i>`).join('');
      const cfg = sp.config, brake = Number(cfg.brake_strength) > 0 && Number(cfg.speed) > 0 ? Number(cfg.brake) : null;
      el.innerHTML = `<div class="spx-track-bar">${segs}${brake != null ? `<em class="spx-brake" style="left:${(brake * 100).toFixed(2)}%" title="Brake"></em>` : ''}<u data-spx-head="1"></u></div>
        <div class="spx-track-lab"><span>0 s</span>${brake != null ? `<span class="spx-brake-lab" style="left:${(brake * 100).toFixed(2)}%">brake</span>` : ''}<span>${life.toFixed(1)} s</span></div>`;
    }
    const head = el.querySelector('[data-spx-head]'); if (head) head.style.left = (Math.min(1, t / life) * 100).toFixed(2) + '%';
    const vis = SA().visibleFrame(sp, Math.min(0.999, t / life));
    root.querySelectorAll('[data-spx-st]').forEach(s => s.classList.toggle('on', +s.getAttribute('data-spx-st') === vis && t <= life));
  }

  /* ------------------------------------------------------------------ events */
  function wire(el) {
    el.addEventListener('click', ev => {
      const t = ev.target.closest ? ev.target : null; if (!t) return;
      const hit = sel => t.closest(sel);
      let b;
      if ((b = hit('[data-spx-close]'))) { close(); return; }
      if (ev.target === el) { close(); return; }
      if ((b = hit('[data-spx-copy]'))) { const tx = el.querySelector('.spx-err-text'); copyText(tx ? tx.textContent : errText); return; }
      if (busy) return;
      if ((b = hit('[data-spx-on]'))) { commit('sprite-on', b.getAttribute('data-spx-on') === '1').then(() => { render(); placeLauncher(); }); return; }
      if ((b = hit('[data-spx-preset]'))) { pickPreset(b.getAttribute('data-spx-preset')).then(replay); return; }
      if ((b = hit('[data-spx-art]'))) { const id = b.getAttribute('data-spx-art'); if (id !== artId()) pickArt(id).then(replay); return; }
      if ((b = hit('[data-spx-choice]'))) { commit(b.getAttribute('data-spx-choice'), b.getAttribute('data-spx-v')).then(() => { render(); replay(); }); return; }
      if ((b = hit('[data-spx-reset]'))) { pickPreset(String(P()['sprite-preset'] || 'crawl')).then(replay); return; }
      if ((b = hit('[data-spx-move]'))) { moveFrame(+b.getAttribute('data-spx-move'), +b.getAttribute('data-spx-dir')); return; }
      if ((b = hit('[data-spx-remove]'))) { removeFrame(+b.getAttribute('data-spx-remove')); return; }
      if ((b = hit('[data-spx-drop]'))) { const f = b.querySelector('[data-spx-file]'); if (f && t !== f) f.click(); return; }
      if ((b = hit('[data-spx-play]'))) { if (playing) { root.__paused = now(spec()); playing = false; } else { t0 = performance.now() - (root.__paused || 0) * 1000 / (slow ? 0.25 : 1); playing = true; } render(); return; }
      if ((b = hit('[data-spx-replay]'))) { replay(); render(); return; }
      if ((b = hit('[data-spx-slow]'))) { const cur = now(spec()); slow = !slow; t0 = performance.now() - cur * 1000 / (slow ? 0.25 : 1); render(); return; }
    });
    el.addEventListener('toggle', ev => { if (ev.target && ev.target.classList && ev.target.classList.contains('spx-more')) el.__more = ev.target.open; }, true);
    el.addEventListener('input', ev => {
      const t = ev.target; if (!t || !t.matches || !t.matches('[data-spx-k]')) return;
      const key = t.getAttribute('data-spx-k'), v = Number(t.value);
      if (!t.__old) t.__old = { had: Object.prototype.hasOwnProperty.call(P(), key), v: P()[key] };
      P()[key] = v;
      const r = resolved(), out = el.querySelector(`[data-spx-out="${key}"]`);
      if (out) out.textContent = fmt(t.getAttribute('data-spx-f'), v, t.getAttribute('data-spx-u'), r.cfg);
      if (r.error) showError(r.error); else if (errText) showError('');
      lastFrameKey = '';
    });
    el.addEventListener('change', ev => {
      const t = ev.target; if (!t || !t.matches) return;
      if (t.matches('[data-spx-file]')) { addFiles(t.files); t.value = ''; return; }
      if (!t.matches('[data-spx-k]')) return;
      const key = t.getAttribute('data-spx-k');
      const v = key === 'sprite-copies' ? Math.round(Number(t.value)) : Number(t.value);
      const o = t.__old; delete t.__old;   // the value before the drag: commit() puts it back on a refusal
      if (o) { if (o.had) P()[key] = o.v; else delete P()[key]; }
      commit(key, v).then(ok => { if (ok) replay(); render(); });
    });
    el.addEventListener('keydown', ev => {
      if (ev.key === 'Escape') { ev.preventDefault(); close(); return; }
      const d = ev.target && ev.target.closest && ev.target.closest('[data-spx-drop]');
      if (d && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); const f = d.querySelector('[data-spx-file]'); if (f) f.click(); }
    });
    const over = (ev, on) => { const d = ev.target && ev.target.closest && ev.target.closest('[data-spx-drop]'); if (d) { d.classList.toggle('over', on); ev.preventDefault(); } };
    el.addEventListener('dragenter', ev => over(ev, true));
    el.addEventListener('dragover', ev => over(ev, true));
    el.addEventListener('dragleave', ev => over(ev, false));
    el.addEventListener('drop', ev => {
      const d = ev.target && ev.target.closest && ev.target.closest('[data-spx-drop]');
      ev.preventDefault();
      if (d) d.classList.remove('over');
      if (ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files.length && artId() === 'png') addFiles(ev.dataTransfer.files);
    });
  }

  /* ------------------------------------------------------------------ boot */
  function boot() {
    const M = MMx();
    if (M && M.hook) {
      M.hook('init', () => { refreshInfo(); });
      M.hook('designLoaded', () => { refreshInfo(); });
    }
    refreshInfo();   // the host may already be up (this file loads after app.js)
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.MMSpriteFx = { open, close, refresh: refreshInfo, get info() { return info; }, problem, resolved, render, addFiles,
    seek(t) { playing = false; if (root) root.__paused = Number(t) || 0; },   // seek: QA shots hold one moment
    scene: { camera, victim, round },   // victim-flash.js draws on the same stage
    _test: { presetChanges, pickPreset, pickArt, removeFrame, moveFrame, commitAll, frameUrls } };   // tests/test_176_sprite_panel.js
})();
