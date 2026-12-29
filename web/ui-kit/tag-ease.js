/* Name-tag motion curves shared by the drawn preview and the live sim.
   Slope is 0 at every join, so a frame step cannot spike. The tag stays opaque
   except Grow-and-fade, whose fade is one smoothstep. */
(function () {
  function clamp01(t) { t = +t; if (!(t > 0)) return 0; if (t > 1) return 1; return t; }
  function smoothstep(t) { t = clamp01(t); return t * t * (3 - 2 * t); }
  function easeOut(t) { t = clamp01(t); return 1 - Math.pow(1 - t, 2); }
  function deploy(t) {
    t = clamp01(t);
    if (t >= 0.18) return 1;
    return 0.55 + 0.45 * smoothstep(t / 0.18);
  }
  function growFactor(t, start, end) {
    const birth = 0.55 * start;
    return birth + (end - birth) * smoothstep(t);
  }
  function beatFactor(t, count, sizePct) {
    const n = Math.max(1, Math.round(count)), amp = sizePct / 100;
    t = clamp01(t);
    if (t <= 0.12 || t >= 0.9) return 1;
    const u = (t - 0.12) / 0.78;
    return 1 + amp * 0.5 * (1 - Math.cos(u * n * 2 * Math.PI));
  }
  function jellyAmp(t, squash, wobbles) {
    const n = Math.max(1, Math.round(wobbles)), s = squash / 100;
    t = clamp01(t);
    if (t <= 0.1 || t >= 0.78) return 0;
    const u = (t - 0.1) / 0.68;
    return s * Math.sin(Math.PI * u) * Math.sin(u * n * 2 * Math.PI);
  }
  function slider(P, key, lo, hi, d) {
    const v = P && P[key] != null && P[key] !== "" ? +P[key] : d;
    if (!isFinite(v)) return d;
    return Math.max(lo, Math.min(hi, v));
  }
  function zoomSc(t) {
    if (t < 0.16) return 0.12 + (1.35 - 0.12) * smoothstep(t / 0.16);
    if (t < 0.32) return 1.35 + (1 - 1.35) * smoothstep((t - 0.16) / 0.16);
    return 1;
  }
  function punchSc(t) {
    if (t < 0.14) return 1 + (2.2 - 1) * smoothstep(t / 0.14);
    if (t < 0.36) return 2.2 + (1 - 2.2) * smoothstep((t - 0.14) / 0.22);
    return 1;
  }
  function motion(id, prog, age, P) {
    prog = clamp01(prog); age = +age || 0; P = P || {};
    const id0 = id === "float-high" ? "float" : id;
    const m = { id: id0, rise: easeOut(prog), sc: 1, sxs: 1, rot: 0, dx: 0, op: 1, glow: 0 };
    if (id0 === "sway") {
      const A = slider(P, "tag-sway-angle", 5, 40, 20);
      const lobe = Math.min(0.22, 0.18 * 100 / slider(P, "tag-sway-speed", 50, 200, 100));
      const x = (prog - 0.08) / (4 * lobe);
      m.rot = x > 0 && x < 1 ? A * Math.sin(x * Math.PI * 2) : 0;
      return m;
    }
    if (id0 === "heartbeat") {
      m.sc = deploy(prog) * beatFactor(prog, slider(P, "tag-beat-count", 1, 3, 2), slider(P, "tag-beat-size", 5, 40, 20));
      return m;
    }
    if (id0 === "jelly") {
      const amp = jellyAmp(prog, slider(P, "tag-jelly-squash", 5, 40, 20), slider(P, "tag-jelly-wobbles", 1, 3, 2));
      const h = Math.max(0.05, 1 - amp);
      m.sc = deploy(prog) * h;
      m.sxs = (1 + amp) / h;
      return m;
    }
    if (id0 === "grow") {
      const a = slider(P, "tag-grow-start", 30, 100, 50) / 100;
      const b = slider(P, "tag-grow-end", 100, 200, 150) / 100;
      m.sc = growFactor(prog, a, b);
      return m;
    }
    if (id0 === "hang") return m;
    if (id0 === "tilt") {
      m.rot = slider(P, "tag-tilt-angle", -30, 30, 15) + slider(P, "tag-tilt-turn", 0, 90, 0) * age;
      return m;
    }
    if (id0 === "float") { m.rise = 2.1 * (1 - Math.pow(1 - prog, 1.4)); return m; }
    if (id0 === "zoom-pop") { m.sc = zoomSc(prog); return m; }
    if (id0 === "punch") {
      m.sc = punchSc(prog); m.rise *= 0.5;
      m.glow = prog < 0.25 ? 0.8 * Math.sin(Math.PI * prog / 0.25) : 0;
      return m;
    }
    if (id0 === "spin") { m.rot = age * 240; return m; }
    if (id0 === "spin-in") {
      const k = smoothstep(Math.min(1, prog / 0.35));
      m.rot = 720 * (1 - k); m.sc = 0.35 + 0.65 * k; return m;
    }
    if (id0 === "wobble") { m.rot = 14 * Math.sin(age * Math.PI * 2 * 1.6); return m; }
    if (id0 === "shake") {
      if (prog < 0.2) {
        const f = 1 - prog / 0.2;
        m.rot = 9 * f * Math.sin(age * 95);
        m.dx = 0.05 * f * Math.sin(age * 137);
      }
      return m;
    }
    if (id0 === "pulse") { m.sc = 1 + 0.08 * Math.sin(age * Math.PI * 2 * 2.2); return m; }
    if (id0 === "tumble") { m.rot = -22 + age * 110; m.sxs = Math.max(0.25, Math.abs(Math.cos(age * 3.2))); return m; }
    if (id0 === "shrink-out") { m.sc = prog > 0.55 ? 1 - smoothstep((prog - 0.55) / 0.45) : 1; return m; }
    if (id0 === "glow-flicker") {
      const f = 0.5 + 0.5 * Math.sin(prog * Math.PI * 2 * 3);
      m.glow = 0.15 + 0.55 * f;
      return m;
    }
    if (id0 === "expand") {
      m.sc = 0.4 + 1.4 * smoothstep(prog);
      m.op = prog <= 0.4 ? 1 : 1 - smoothstep((prog - 0.4) / 0.6);
      m.rise *= 0.6;
      return m;
    }
    m.id = "rise";
    return m;
  }
  function riseRatio(id, prog) {
    prog = clamp01(prog);
    const base = easeOut(prog);
    const want = motion(id, prog, 0, {}).rise;
    if (base < 1e-4) {
      const h = 1e-3;
      const db = easeOut(h) - easeOut(0);
      return db > 1e-9 ? (motion(id, h, 0, {}).rise - motion(id, 0, 0, {}).rise) / db : 1;
    }
    return want / base;
  }
  window.MMTagEase = { motion, riseRatio, smoothstep, easeOut };
})();
