/* ModMaker 1.7.6 (claude/n176-sprite): the Victim flash panel (modmaker/victim_flash.py, SPEC section 7).
   The player you kill lights up white for about a second: a point light at chest height with the curve
   (0 -> 0) (0.04 -> I) (0.35 -> 0.8 I) (1 -> 0) plus a soft white glow. A drop-in like sprite-fx.js: one chip in the
   preview's top row, only when getPluginInfo().on.victimFlash. Keys vflash-*. Named "Victim flash" because the Kill FX
   tab already has a "Kill flash" (the screen flash). Uses sprite-fx.css and MMSpriteFx.scene for the stage. */
(function () {
  'use strict';
  const MMx = () => window.MM || null;
  const br = () => (MMx() && MMx().bridge) || window.bridge || {};
  const P = () => (MMx() && MMx().S && MMx().S.params) || (window.__spxParams = window.__spxParams || {});
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const SLIDERS = [['vflash-strength', 'Strength', ''], ['vflash-length', 'Length', 's'], ['vflash-glow', 'Glow size', 'm']];
  const SUPPORT = {
    event: 'Adds one layer to your Sprite animation (the 7th, the most one kill effect carries).',
    impact: 'Uses Storm Lightning’s own impact light. No extra layer.',
    template: 'Adds one layer at the body (the 7th, the slot My picture would use). Your other layers stay as they are.',
    firework: 'Adds one layer at the body. The firework itself stays as it is.',
    picture: 'My picture or an extra card already uses the 7th layer. Turn it off to add the flash.',
    '': 'This design has no free layer at the body. Victim flash works with the main kill effect, Firework, Sprite animation or Storm Lightning.',
  };
  const ICON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="7" r="2.6"/><path d="M8.5 21v-6.5a3.5 3.5 0 0 1 7 0V21"/><path d="M4 6l-1.5-1M20 6l1.5-1M3.5 12H2m20 0h-1.5M5 17.5 3.8 18.6M19 17.5l1.2 1.1"/></svg>';
  let info = null, launcher = null, root = null, raf = 0, t0 = 0, errText = '', frozen = null;

  function sample(keys, t) {
    if (!keys || !keys.length) return 0;
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      const [a, va] = keys[i - 1], [b, vb] = keys[i];
      if (t <= b) return b > a ? va + (vb - va) * (t - a) / (b - a) : vb;
    }
    return keys[keys.length - 1][1];
  }
  const isOn = () => P()['vflash-on'] === true;
  function value(key) {
    const raw = P()[key], r = info && info.ranges && info.ranges[key];
    if (!r) return 0;
    const n = Number(raw);
    if (raw === undefined || raw === null || String(raw).trim() === '' || !isFinite(n)) return r[2];
    return Math.min(r[1], Math.max(r[0], n));
  }
  function bridgeCall(name, ...args) {
    const b = br();
    if (typeof b[name] !== 'function') return Promise.reject(new Error('This ModMaker build has no ' + name + ' yet. Update ModMaker and try again.'));
    return Promise.resolve(b[name](...args)).then(res => { if (res && typeof res === 'object' && res.ok === false) throw new Error(res.error || 'The change was refused.'); return res; });
  }
  async function commit(key, v) {
    const p = P(), had = Object.prototype.hasOwnProperty.call(p, key), old = p[key];
    p[key] = v;
    try { await bridgeCall('setParam', key, v); const M = MMx(); if (M && M.fire) M.fire('edit', key); setErr(''); return true; }
    catch (e) { if (had) p[key] = old; else delete p[key]; setErr(e && e.message ? e.message : String(e)); render(); return false; }
  }
  function setErr(msg) {
    errText = String(msg || '');
    const box = root && root.querySelector('[data-vfx-err]');
    if (box) { box.hidden = !errText; box.querySelector('.spx-err-text').textContent = errText; }
  }
  async function refresh() {
    try { const res = await bridgeCall('getPluginInfo'); info = res && res.on && res.on.victimFlash ? res.victimFlash || {} : null; }
    catch (e) { info = null; }
    placeLauncher();
    if (root && !root.hidden) render();
  }
  function placeLauncher() {
    if (!info) { if (launcher) launcher.hidden = true; if (root) close(); return; }
    if (!launcher) {
      launcher = document.createElement('button');
      launcher.type = 'button';
      launcher.className = 'chip spx-launch';
      launcher.setAttribute('data-vfx-open', '1');
      launcher.innerHTML = `${ICON.replace(/width="22" height="22"/, 'width="14" height="14"')}<span>Victim flash</span><i class="spx-dot" aria-hidden="true"></i>`;
      launcher.addEventListener('click', open);
      const row = document.querySelector('#preview-stage .ov-tl') || document.querySelector('#preview-stage') || document.body;
      row.appendChild(launcher);
    }
    launcher.hidden = false;
    launcher.classList.toggle('on', isOn());
  }
  function open() {
    if (!info) return;
    if (!root) {
      root = document.createElement('div');
      root.className = 'spx-scrim';
      root.setAttribute('role', 'dialog');
      root.setAttribute('aria-modal', 'true');
      root.setAttribute('aria-labelledby', 'vfx-title');
      document.body.appendChild(root);
      wire(root);
    }
    root.hidden = false; errText = '';
    render(); t0 = performance.now();
    refresh();
    const c = root.querySelector('.spx-close'); if (c) c.focus();
  }
  function close() {
    if (!root) return;
    root.hidden = true; cancelAnimationFrame(raf); raf = 0;
    placeLauncher();
  }
  function render() {
    if (!root || root.hidden || !info) return;
    const sup = String(info.support || '');
    root.innerHTML = `<div class="spx-card vfx-card">
      <header class="spx-head"><span class="spx-badge">${ICON}</span>
        <div class="spx-title"><h2 id="vfx-title">Victim flash <span class="spx-beta">Beta</span></h2><p>The player you kill lights up white for about a second.</p></div>
        <button type="button" class="spx-close" data-vfx-close="1" aria-label="Close"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></header>
      <div class="spx-body vfx-body">
        <div class="spx-side">
          <div class="spx-onrow"><div><b>Add to this pack</b><small>${isOn() ? 'On' : 'Off: the pack is built exactly as before.'}</small></div>
            <span class="spx-seg spx-onseg" role="radiogroup" aria-label="Add to this pack"><button type="button" role="radio" aria-checked="${!isOn()}" class="${isOn() ? '' : 'on'}" data-vfx-on="0">Off</button><button type="button" role="radio" aria-checked="${isOn()}" class="${isOn() ? 'on' : ''}" data-vfx-on="1">On</button></span></div>
          <div class="vfx-support" data-support="${esc(sup || 'none')}">${esc(SUPPORT[sup] || SUPPORT[''])}</div>
          <div class="spx-sliders vfx-sliders">${SLIDERS.map(([k, label, unit]) => {
            const r = info.ranges[k], v = value(k), own = P()[k] !== undefined && P()[k] !== '';
            return `<label class="spx-sl${own ? ' own' : ''}"><span class="spx-sl-top"><b>${esc(label)}</b><output data-vfx-out="${k}">${fmt(k, v)}</output></span>
              <input type="range" min="${r[0]}" max="${r[1]}" step="${r[3]}" value="${v}" data-vfx-k="${k}" aria-label="${esc(label)}"></label>`;
          }).join('')}</div>
          <p class="spx-hint">Strength is the light's brightness (40 is a clear flash at night; daylight needs more). White by default.</p>
        </div>
        <div class="spx-main">
          <div class="spx-stage"><canvas class="spx-canvas" aria-label="Victim flash preview"></canvas><span class="spx-stage-tag">Drawn preview. In-game look can differ.</span></div>
          <div class="spx-err" data-vfx-err="1" role="alert"${errText ? '' : ' hidden'}><span class="spx-err-text">${esc(errText)}</span><button type="button" class="spx-copy" data-vfx-copy="1">Copy</button></div>
        </div>
      </div>
      <footer class="spx-foot"><button type="button" class="spx-go" data-vfx-close="1">Done</button></footer></div>`;
    if (!raf) loop();
  }
  function fmt(k, v) { return k === 'vflash-strength' ? String(Math.round(v)) : Number(v).toFixed(k === 'vflash-length' ? 2 : 2) + ' ' + (k === 'vflash-length' ? 's' : 'm'); }
  function loop() { raf = requestAnimationFrame(loop); if (!root || root.hidden) { cancelAnimationFrame(raf); raf = 0; return; } draw(); }
  function draw() {
    const cv = root.querySelector('.spx-canvas'), S = window.MMSpriteFx && window.MMSpriteFx.scene;
    if (!cv || !S) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cam = S.camera(w, h), len = value('vflash-length'), strength = value('vflash-strength'), glow = value('vflash-glow');
    const t = frozen != null ? frozen : (((performance.now() - t0) / 1000) % (len + 0.9));
    const f = t / len, live = t <= len && (isOn() || root.__forceShow);
    const light = live ? sample(info.intensityKeys || [], f) * strength : 0, alpha = live ? sample(info.colourKeys || [], f) : 0;
    const lift = Math.min(1, light / 80);               // how much the drawn ped whitens (a picture of the light, not its maths)
    const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#121317'); bg.addColorStop(1, '#09090b'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const chest = cam([0, 0, 0.7]), feet = cam([0, 0, 0]);
    if (chest && feet && light > 0) {   // light on the floor and the air around the ped (range ~4 m)
      const rad = feet.s * 4.2 * Math.min(1, 0.35 + lift);
      const fl = g.createRadialGradient(feet.x, feet.y, 0, feet.x, feet.y, rad); fl.addColorStop(0, `rgba(255,255,255,${0.32 * lift})`); fl.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = fl; g.beginPath(); g.ellipse(feet.x, feet.y, rad, rad * 0.32, 0, 0, Math.PI * 2); g.fill();
    }
    for (let i = -6; i <= 6; i++) { line(g, cam, [i * 0.5, -4, 0], [i * 0.5, 3.4, 0]); line(g, cam, [-3, i * 0.5 - 0.6, 0], [3, i * 0.5 - 0.6, 0]); }
    S.victim(g, cam);
    if (lift > 0) { g.save(); g.globalAlpha = lift; whiteBody(g, cam, S.round); g.restore(); }
    if (chest && alpha > 0) {           // the soft glow sprite (width = Glow size, height x 1.43)
      const gw = glow * chest.s, gh = gw * 1.43;
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, alpha);
      const rg = g.createRadialGradient(chest.x, chest.y, 0, chest.x, chest.y, gw / 2); rg.addColorStop(0, 'rgba(255,255,255,.85)'); rg.addColorStop(0.55, 'rgba(255,255,255,.28)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.translate(chest.x, chest.y); g.scale(1, gh / gw); g.translate(-chest.x, -chest.y);
      g.fillStyle = rg; g.beginPath(); g.arc(chest.x, chest.y, gw / 2, 0, Math.PI * 2); g.fill(); g.restore();
    }
    g.fillStyle = 'rgba(161,161,170,.8)'; g.font = '600 11px Inter, "Segoe UI", system-ui, sans-serif'; g.textAlign = 'right';
    g.fillText(isOn() ? `light ${Math.round(light)}` : 'Off', w - 12, h - 12);
  }
  function line(g, cam, a, b) { const p = cam(a), q = cam(b); if (!p || !q) return; g.strokeStyle = 'rgba(255,255,255,0.035)'; g.lineWidth = 1; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke(); }
  function whiteBody(g, cam, round) {
    const feet = cam([0, 0, 0]), hip = cam([0, 0, 0.95]), sh = cam([0, 0, 1.45]), head = cam([0, 0, 1.68]); if (!feet || !hip || !sh || !head) return;
    const s = sh.s; g.fillStyle = '#ffffff';
    round(g, sh.x - 0.22 * s, sh.y, 0.44 * s, hip.y - sh.y + 0.05 * s, 0.1 * s); g.fill();
    round(g, hip.x - 0.17 * s, hip.y, 0.15 * s, feet.y - hip.y, 0.06 * s); g.fill();
    round(g, hip.x + 0.02 * s, hip.y, 0.15 * s, feet.y - hip.y, 0.06 * s); g.fill();
    g.beginPath(); g.arc(head.x, head.y, 0.12 * s, 0, Math.PI * 2); g.fill();
  }
  function wire(el) {
    el.addEventListener('click', ev => {
      const t = ev.target; let b;
      if (ev.target === el || (b = t.closest('[data-vfx-close]'))) { close(); return; }
      if ((b = t.closest('[data-vfx-copy]'))) { const b2 = br(); if (typeof b2.copyText === 'function') b2.copyText(errText); else if (navigator.clipboard) navigator.clipboard.writeText(errText); return; }
      if ((b = t.closest('[data-vfx-on]'))) { commit('vflash-on', b.getAttribute('data-vfx-on') === '1').then(() => { t0 = performance.now(); render(); placeLauncher(); }); }
    });
    el.addEventListener('input', ev => {
      const t = ev.target; if (!t.matches || !t.matches('[data-vfx-k]')) return;
      const k = t.getAttribute('data-vfx-k'); if (!t.__old) t.__old = { had: Object.prototype.hasOwnProperty.call(P(), k), v: P()[k] };
      P()[k] = Number(t.value); const o = el.querySelector(`[data-vfx-out="${k}"]`); if (o) o.textContent = fmt(k, Number(t.value));
    });
    el.addEventListener('change', ev => {
      const t = ev.target; if (!t.matches || !t.matches('[data-vfx-k]')) return;
      const k = t.getAttribute('data-vfx-k'), o = t.__old; delete t.__old;
      if (o) { if (o.had) P()[k] = o.v; else delete P()[k]; }
      commit(k, Number(t.value)).then(() => { t0 = performance.now(); });
    });
    el.addEventListener('keydown', ev => { if (ev.key === 'Escape') { ev.preventDefault(); close(); } });
  }
  function boot() {
    const M = MMx();
    if (M && M.hook) { M.hook('init', refresh); M.hook('designLoaded', refresh); }
    refresh();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.MMVictimFlash = { open, close, refresh, get info() { return info; }, sample, seek(t) { frozen = t == null ? null : Number(t); } };   // seek: QA shots hold one moment (null = play)
})();
