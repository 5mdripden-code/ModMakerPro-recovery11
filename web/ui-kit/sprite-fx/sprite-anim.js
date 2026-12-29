/* 1.7.6 sprite animation: the page's port of modmaker/sprite_anim.py (the algorithm only; the numbers come from the
   generated sprite-anim-data.js). Parity: tests/test_176_sprite_parity.js compares every function's output with
   goldens written by the Python module (tests/goldens/sprite/spec_goldens.json).

   Game rules the preview follows (SPEC.md sections 2 and 5):
   * one particle rule per frame; a frame is visible only inside its alpha windows (hard cuts of EPS life);
   * keyframes are linear between keys (KeyframeMode 0), so the 0.0004 cuts read as steps;
   * a copy is a point emitter: v0 = target (unit) x speed, the target relative to the spawn point (pointRel 1);
   * after the brake key the dampening slows it: v' = -D v (the game's exact law and the speed unit are [RIG?]).
   Works in the browser (window.MMSpriteAnim) and in node (module.exports). */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MMSpriteAnim = api;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';
  let D = root && root.MMSpriteAnimData;
  function data() { if (!D && typeof require === 'function') { try { const vm = require('vm'), fs = require('fs'), path = require('path'); const box = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'sprite-anim-data.js'), 'utf8'), box); D = box.window.MMSpriteAnimData; } catch (e) { D = null; } } return D; }

  class SpriteError extends Error { constructor(m) { super(m); this.name = 'SpriteError'; } }

  const r6 = x => { const v = Math.round(Number(x) * 1e6) / 1e6; return Object.is(v, -0) ? 0 : (v === 0 ? 0 : v); };
  const num = (raw, d) => { const v = Number(raw); return (raw === null || raw === undefined || raw === '' || !isFinite(v)) ? d : v; };
  const clampKey = (key, v) => { const r = data().RANGES[key]; return Math.min(r[1], Math.max(r[0], v)); };
  const copyObj = o => JSON.parse(JSON.stringify(o));

  function presetIds() { return Object.keys(data().PRESETS); }
  function presetConfig(id) {
    const d = data(), pid = d.PRESETS[id] ? id : d.DEFAULT_PRESET;
    const cfg = Object.assign(copyObj(d.BASE), copyObj(d.PRESETS[pid].values));
    cfg.preset = pid; return cfg;
  }
  function framePeriod(cfg) { return 1 / (Number(cfg.fps) * Number(cfg.life)); }
  function arriveBrake(cfg) {
    const speed = Number(cfg.speed); if (speed <= 0) return 0.5;
    const reach = Number(cfg.distance) + Number(cfg.spread || 0);
    return clampKey('brake', reach / (speed * Number(cfg.life)));
  }

  /* ---- frame switching ---- */
  function frameWindows(n, fd, walk, playback, holdFrame) {
    n = Math.trunc(n); if (n < 1) throw new SpriteError('Add at least one frame.');
    const out = Array.from({ length: n }, () => []);
    if (n === 1) { out[0].push([0, 1]); return out; }
    let slots, endWalk;
    if (playback === 'loop') { slots = Math.ceil(1 / fd - 1e-9); endWalk = 1; }
    else {
      slots = Math.max(1, Math.round(Number(walk) / fd)); endWalk = Math.min(1, slots * fd);
      if (endWalk >= 1 - 1e-9) { slots = Math.ceil(1 / fd - 1e-9); endWalk = 1; }
    }
    for (let k = 0; k < slots; k++) {
      const a = k * fd, b = Math.min(endWalk, (k + 1) * fd);
      if (a >= endWalk - 1e-12) break;
      out[k % n].push([a, b]);
    }
    if (endWalk < 1) {
      const hold = (holdFrame === null || holdFrame === undefined || Math.trunc(holdFrame) < 0) ? n - 1 : Math.min(n - 1, Math.trunc(holdFrame));
      out[hold].push([endWalk, 1]);
    }
    return out.map(spans => {
      spans.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
      const joined = [];
      for (const [a, b] of spans) {
        if (joined.length && Math.abs(joined[joined.length - 1][1] - a) < 1e-9) joined[joined.length - 1] = [joined[joined.length - 1][0], b];
        else joined.push([a, b]);
      }
      return joined;
    });
  }
  function alphaKeysFromWindows(spans, eps) {
    eps = eps === undefined ? data().EPS : eps;
    const keys = [];
    if (!spans.length || spans[0][0] > 1e-12) keys.push([0, 0]);
    for (const [a, b] of spans) {
      if (a <= 1e-12) keys.push([0, 1]); else { keys.push([a, 0]); keys.push([a + eps, 1]); }
      if (b >= 1 - 1e-12) keys.push([1, 1]); else { keys.push([b - eps, 1]); keys.push([b, 0]); }
    }
    if (keys[keys.length - 1][0] < 1 - 1e-12) keys.push([1, 0]);
    return keys.map(([t, v]) => [r6(t), r6(v)]);
  }
  function sample(keys, t) {
    if (!keys || !keys.length) return 0;
    if (t <= keys[0][0]) return Number(keys[0][1]);
    for (let i = 0; i + 1 < keys.length; i++) {
      const [t0, v0] = keys[i], [t1, v1] = keys[i + 1];
      if (t0 <= t && t <= t1) { if (t1 - t0 <= 1e-12) return Number(v1); return v0 + (v1 - v0) * (t - t0) / (t1 - t0); }
    }
    return Number(keys[keys.length - 1][1]);
  }
  function applyFade(keys, start) {
    if (start >= 1 - 1e-9) return keys.slice();
    start = Math.max(0, start);
    const out = keys.filter(([t]) => t < start - 1e-9);
    out.push([r6(start), r6(sample(keys, start))]);
    for (const [t, v] of keys) if (t > start + 1e-9) out.push([r6(t), r6(v * (1 - t) / (1 - start))]);
    if (out[out.length - 1][0] < 1 - 1e-9) out.push([1, 0]);
    return out;
  }
  function frameAlphaKeys(cfg) {
    const n = Math.trunc(cfg.frames), fd = framePeriod(cfg);
    const spans = frameWindows(n, fd, Number(cfg.walk), String(cfg.playback), cfg.hold_frame === undefined ? -1 : Number(cfg.hold_frame));
    let keys = spans.map(s => alphaKeysFromWindows(s));
    const fade = Number(cfg.fade || 0);
    if (fade > 0) { const start = 1 - Math.min(1, fade / Number(cfg.life)); keys = keys.map(k => applyFade(k, start)); }
    return keys;
  }
  function brakeKeys(cfg) {
    const s = Number(cfg.brake_strength);
    if (s <= 0 || Number(cfg.speed) <= 0) return [[0, 0], [1, 0]];
    const b = Number(cfg.brake);
    return [[0, 0], [r6(b), 0], [r6(Math.min(1, b + data().BRAKE_RAMP)), r6(s)], [1, r6(s)]];
  }

  /* ---- copies ---- */
  function unit(v) { const n = Math.hypot(v[0], v[1], v[2]); return n <= 1e-9 ? [0, 0, 0] : v.map(c => r6(c / n)); }
  function copyLayout(cfg) {
    const n = Math.trunc(cfg.copies), layout = String(cfg.layout), aim = String(cfg.aim);
    const dist = Number(cfg.distance), spread = Number(cfg.spread), height = Number(cfg.height);
    const jitter = (cfg.jitter || [0, 0, 0]).concat([0, 0, 0]);
    const world = String(cfg.space) === 'world';
    const out = [];
    for (let c = 0; c < n; c++) {
      let spawn;
      if (layout === 'line') {
        const x = c === 2 ? 0 : (c % 2 === 0 ? -spread : spread) * (1 + Math.floor(c / 3) * 0.6);
        spawn = [x, -dist, height + jitter[c % 3]];
      } else if (layout === 'ring') {
        const rr = dist + spread, ang = (2 * Math.PI * c / Math.max(1, n)) + (n === 2 ? Math.PI / 2 : 0);
        spawn = world ? [rr * Math.cos(ang), rr * Math.sin(ang), height] : [rr * Math.cos(ang), rr * Math.sin(ang) + height, 0];
      } else spawn = world ? [0, 0, height] : [0, height, 0];
      spawn = spawn.map(r6);
      let target;
      if (aim === 'none' || Number(cfg.speed) <= 0) target = [0, 0, 0];
      else if (aim === 'parallel') target = unit(cfg.aim_vector || [0, 0, 1]);
      else {
        let radial = world ? [spawn[0], spawn[1], 0] : (layout === 'ring' ? [spawn[0], spawn[1] - height, spawn[2]] : spawn.slice());
        if (Math.hypot(radial[0], radial[1], radial[2]) <= 1e-9) radial = c < 2 ? [c % 2 === 0 ? 1 : -1, 0, 0] : [0, c % 2 === 0 ? 1 : -1, 0];
        target = aim === 'outward' ? unit(radial) : unit(radial.map(v => -v));
      }
      out.push({ copy: c, spawn, target });
    }
    return out;
  }

  /* ---- config from the design ---- */
  function check(cfg) {
    const d = data(), n = Math.trunc(cfg.frames), c = Math.trunc(cfg.copies);
    if (n > d.MAX_FRAMES) throw new SpriteError(`${n} frames is too many. One effect can switch at most ${d.MAX_FRAMES} frames; remove ${n - d.MAX_FRAMES}.`);
    if (n < d.MIN_FRAMES) throw new SpriteError('Add at least one frame.');
    if (c < 1) throw new SpriteError('Use at least one copy.');
    if (n * c > d.MAX_EVENTS) {
      const most = Math.max(1, Math.floor(d.MAX_EVENTS / n));
      throw new SpriteError(`${n} frames x ${c} copies needs ${n * c} layers; the limit is ${d.MAX_EVENTS}. With ${n} frames use at most ${most} ${most === 1 ? 'copy' : 'copies'}.`);
    }
    if (!d.LAYOUTS.includes(String(cfg.layout)) || !d.AIMS.includes(String(cfg.aim)) || !d.PLAYBACK.includes(String(cfg.playback)) || !d.SPACES.includes(String(cfg.space)))
      throw new SpriteError('This animation preset is not valid.');
    if (n > 1 && 1 / Number(cfg.fps) < d.MIN_FRAME_S - 1e-9) throw new SpriteError(`${fmtG(cfg.fps)} fps is too fast for the game; use ${fmtG(1 / d.MIN_FRAME_S)} fps or less.`);
  }
  const fmtG = v => String(Number(Number(v).toPrecision(6)));
  function resolve(ui, frameCount) {
    ui = ui || {}; const d = data();
    const cfg = presetConfig(String(ui['sprite-preset'] || d.DEFAULT_PRESET));
    for (const [key, field] of Object.entries(d.UI_KEYS)) {
      const raw = ui[key]; if (raw === null || raw === undefined || String(raw).trim() === '') continue;
      cfg[field] = clampKey(field, num(raw, typeof cfg[field] === 'string' ? 0.5 : cfg[field]));
    }
    for (const [key, [field, allowed]] of Object.entries(d.CHOICE_KEYS)) {
      const raw = String(ui[key] || '').trim().toLowerCase(); if (allowed.includes(raw)) cfg[field] = raw;
    }
    if (frameCount !== undefined && frameCount !== null) cfg.frames = Math.trunc(frameCount);
    cfg.frames = Math.round(Number(cfg.frames)); cfg.copies = Math.round(Number(cfg.copies));
    if (cfg.brake === 'arrive') cfg.brake = arriveBrake(cfg);
    check(cfg);
    return cfg;
  }

  /* ---- spec ---- */
  const ruleName = j => `${data().RULE_PREFIX}_f${j + 1}`;
  const emitterName = (c, j) => `${data().RULE_PREFIX}_c${c + 1}` + (j === undefined ? '' : `_f${j + 1}`);
  const textureName = j => `ptfx_${data().RULE_PREFIX}_f${j + 1}`;
  function buildSpec(cfg, aspects) {
    check(cfg);
    const n = Math.trunc(cfg.frames);
    const asp = (aspects || []).slice(0, n).map(Number); while (asp.length < n) asp.push(1);
    const aspect = asp.length ? Math.max(...asp) : 1, width = Number(cfg.size);
    const alphas = frameAlphaKeys(cfg), brake = brakeKeys(cfg), copies = copyLayout(cfg);
    const emitters = copies.map(c => ({
      name: emitterName(c.copy), spawn: c.spawn, target: c.target, world: cfg.space === 'world' ? 1 : 0, pointRel: 1,
      speed: (c.target[0] || c.target[1] || c.target[2]) ? r6(cfg.speed) : 0, life: r6(cfg.life), spawnRate: 1, sizeScalar: 100,
    }));
    const frames = alphas.map((a, j) => ({ name: ruleName(j), texture: textureName(j), alpha: a, brake: brake.map(k => k.slice()), whd: [r6(width), r6(width * aspect), 0], aspect: r6(asp[j]) }));
    const events = [];
    emitters.forEach((e, c) => frames.forEach((f, j) => events.push({ emitter: emitterName(c, j), particle: f.name, copy: c, frame: j })));
    return { version: 1, preset: cfg.preset || data().DEFAULT_PRESET, frames, emitters, events, frame_period: r6(framePeriod(cfg)), life: r6(cfg.life), config: cfg };
  }
  function visibleFrame(spec, t) {
    let best = -1, bestA = 0.5;
    spec.frames.forEach((f, j) => { const a = sample(f.alpha, t); if (a > bestA) { best = j; bestA = a; } });
    return best;
  }
  /* Position of one copy at `seconds` (same integration as the Python preview model: dt 1/240 s). */
  function position(spec, copyIndex, seconds, dt) {
    dt = dt || 1 / 240;
    const e = spec.emitters[copyIndex], life = Number(spec.life), brake = spec.frames[0].brake;
    const p = e.spawn.slice(), v = e.target.map(c => c * Number(e.speed));
    let t = 0; const end = Math.min(Number(seconds), life);
    while (t < end - 1e-12) {
      const h = Math.min(dt, end - t), k = Math.exp(-sample(brake, t / life) * h);
      for (let i = 0; i < 3; i++) { p[i] += v[i] * h; v[i] *= k; }
      t += h;
    }
    return p;
  }
  /* Everything the preview draws at `seconds`: per copy its position, the visible frame and its alpha. */
  function frameAt(spec, seconds) {
    const life = Number(spec.life), t = seconds / life;
    if (seconds < 0 || seconds > life) return spec.emitters.map(() => null);
    return spec.emitters.map((e, c) => {
      let frame = -1, alpha = 0;
      spec.frames.forEach((f, j) => { const a = sample(f.alpha, t); if (a > alpha) { alpha = a; frame = j; } });
      return { copy: c, pos: position(spec, c, seconds), frame, alpha };
    });
  }
  /* The frame strip: [{frame, from, to}] in seconds (visible windows of every frame, merged). */
  function timeline(spec) {
    const life = Number(spec.life), fd = Number(spec.frame_period);
    const cfg = spec.config, n = spec.frames.length;
    const spans = frameWindows(n, fd, Number(cfg.walk), String(cfg.playback), cfg.hold_frame === undefined ? -1 : Number(cfg.hold_frame));
    const out = [];
    spans.forEach((s, j) => s.forEach(([a, b]) => out.push({ frame: j, from: a * life, to: b * life })));
    return out.sort((p, q) => p.from - q.from);
  }

  return { SpriteError, data, presetIds, presetConfig, framePeriod, frameWindows, alphaKeysFromWindows, sample, applyFade,
    frameAlphaKeys, brakeKeys, copyLayout, check, resolve, buildSpec, visibleFrame, position, frameAt, timeline,
    ruleName, emitterName, textureName };
});
