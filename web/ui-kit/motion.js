/* Shared throw-distance maths. Every number comes from motion-map.json (one file for the exporter and the sim). */
'use strict';
(function (g) {
  function map() {
    if (g.MM_MOTION) return g.MM_MOTION;
    if (typeof process !== 'undefined' && process.versions && process.versions.node) {
      const fs = require('fs');
      const path = require('path');
      const here = typeof __dirname !== 'undefined' ? __dirname : process.cwd();
      g.MM_MOTION = JSON.parse(fs.readFileSync(path.join(here, 'motion-map.json'), 'utf8'));
      return g.MM_MOTION;
    }
    const x = new XMLHttpRequest();
    x.open('GET', 'motion-map.json', false);
    x.send(null);
    if (x.status && x.status !== 200 && x.status !== 0) throw new Error('motion-map.json ' + x.status);
    g.MM_MOTION = JSON.parse(x.responseText);
    return g.MM_MOTION;
  }
  function speeds(group, D, opt) {
    opt = opt || {};
    const m = map();
    const G = m.groups[group];
    if (!G) throw new Error('motion-map has no group ' + group);
    D = +D;
    const drag = opt.drag == null ? 1 : +opt.drag;
    const k = +G.k * (G.kFrom === 'sparkDrag' ? drag : 1);
    let T = opt.life == null || !isFinite(+opt.life) ? +(G.T != null ? G.T : G.defaultT) : +opt.life;
    if (!(k > 0) || !(T > 0)) throw new Error(G.flag + ': drag and life must be above 0');
    const snap = G.snap;
    if (snap && Math.abs(D - +snap.D) <= 1e-6 && Math.abs(drag - +snap.drag) <= 1e-6) {
      return { min: +snap.min, max: +snap.max, omit: true, risky: false, k: k, T: T, D: D, v: (+snap.min + +snap.max) / 2 };
    }
    const v = D * k / (1 - Math.exp(-k * T));
    let lo = v * +m.ratio.min, hi = v * +m.ratio.max;
    const risky = Math.max(lo, hi) > +m.riskyAboveMps;
    const c0 = +m.clampMps[0], c1 = +m.clampMps[1];
    lo = Math.min(Math.max(lo, c0), c1);
    hi = Math.min(Math.max(hi, c0), c1);
    return { min: lo, max: hi, omit: false, risky: risky, k: k, T: T, D: D, v: v };
  }
  function reach(speed, k, T) { return speed / k * (1 - Math.exp(-k * T)); }
  // webbridge._scaled_throw: the Speed slider (50-200 %) scales the Throw metres, which then stay inside the group's
  // range (sparks 0.3-4 m; past the cap a faster Speed writes the same keys). Rounded to 4 places like the host, so the
  // 2.5 m snap in speeds() hits on the same inputs. Returns null when there is no throw to scale.
  function scaledThrow(group, metres, speedPct) {
    const G = map().groups[group];
    if (!G) throw new Error('motion-map has no group ' + group);
    const d = +metres;
    if (metres == null || metres === '' || !isFinite(d)) return null;
    let s = +speedPct;
    if (speedPct == null || speedPct === '' || !isFinite(s)) s = 100;
    const f = Math.min(2, Math.max(0.5, s / 100));
    const lo = +G.rangeM[0], hi = +G.rangeM[1];
    return Math.round(Math.min(hi, Math.max(lo, d * f)) * 1e4) / 1e4;
  }
  // The sp_sparks speed keys the export writes for these params (webbridge._scaled_throw -> killfx --spark-throw ->
  // _throw_speeds), or null without a Throw distance (then the export's --spark-speed multiplies the template keys).
  function sparkThrow(P) {
    P = P || {};
    const D = scaledThrow('sparks', P.sparkThrowM, P['spark-speed']);
    if (D == null) return null;
    let drag = +P['spark-drag'];
    if (P['spark-drag'] == null || !isFinite(drag) || !(drag > 0)) drag = 1;
    const th = speeds('sparks', D, { drag: drag });
    return isFinite(th.min) && isFinite(th.max) ? th : null;
  }
  const api = { map: map, speeds: speeds, reach: reach, scaledThrow: scaledThrow, sparkThrow: sparkThrow };
  g.MMMotion = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
