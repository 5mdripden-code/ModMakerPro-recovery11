/* ModMaker: ONE place for gta's hardened engine limits (2026-10-22, 128/128 builds pass).
   Read by app.js (clamp before send + engine error line), mock-bridge-ext.js (validates/clamps like the host)
   and qa/make_contract.py (contract "engineLimits" + param min/max). Keep the part after "=" strict JSON.
   engine = the killfx.py value range; ui = what the slider shows (ui = engine x scale). The page clamps to these before sending; the host converts ui -> engine (value / scale) and clamps as a safety net; the mock refuses out-of-range so page bugs show in QA. */
window.ENGINE_LIMITS={"version":"gta-final-ranges-2026-10-22","finalRanges":"gta 2026-10-22 ~9:00 AM PT: hang-time, smoke-drift, spark-amount, spark-drag, glitter-amount, glitter-size are multipliers = UI % / 100, default 1.0; at 1.0 the flag is omitted; out of range = engine exit 2","source":"gta engine hardening, 128/128 builds (2026-10-22 ~5:15 AM PT)",
"params":{
 "smoke-size":     {"engine":[0.05,2.5],"default":1, "scale":100,"unit":"%"},
 "timing-hang":    {"engine":[0.5,2],  "default":1, "scale":100,"unit":"%","flag":"hang-time",    "omitAtDefault":true,"final":true},
 "timing-drift":   {"engine":[0.3,1.5],"default":1, "scale":100,"unit":"%","flag":"smoke-drift",  "omitAtDefault":true,"final":true},
 "spark-amount":   {"engine":[0.1,2],  "default":1, "scale":100,"unit":"%","flag":"spark-amount", "omitAtDefault":true,"final":true},
 "spark-drag":     {"engine":[0.2,2],  "default":1, "scale":1,  "unit":"x","flag":"spark-drag",   "omitAtDefault":true,"final":true,"note":"the page keeps drag as the multiplier itself (0.2-2.0x = UI 20-200%), so stored preset values are unchanged"},
 "glitter-amount": {"engine":[0,2],    "default":1, "scale":100,"unit":"%","flag":"glitter-amount","omitAtDefault":true,"final":true,"zeroLabel":"Off","note":"0 = glitter off"},
 "glitter-size":   {"engine":[0.2,2],  "default":1, "scale":100,"unit":"%","flag":"glitter-size", "omitAtDefault":true,"final":true},
 "smoke-opacity":  {"engine":[0.25,1], "default":1, "scale":100,"unit":"%","note":"below 25% the smoke peak alpha drops under 0.15 and reads as nothing in game"},
 "smoke-glow":     {"engine":[0.3,0.4],"default":0.4,"scale":1, "unit":"x","note":"proven smoke emissive is about 12-14.4; above 0.4 lights the smoke-sheet edges. Also scales the flash; under 0.3 a 30% flash adds too little light to see"},
 "spark-glow":     {"engine":[0.5,2],  "default":1, "scale":1,  "unit":"x","note":"engine accepts lower; under 0.5 a dark glitter (which this also drives) adds too little light to see"},
 "flash-strength": {"engine":[0,1],    "default":1, "scale":100,"unit":"%","note":"0 = no flash"},
 "spark-length":   {"engine":[0.3,2.5],"default":1, "scale":100,"unit":"%"},
 "spark-fall":     {"engine":[0,3],    "default":1, "scale":1,  "unit":"x"},
 "spark-speed":    {"engine":[0.5,2],  "default":1, "scale":100,"unit":"%"},
 "sign-scale":     {"engine":[0.5,2],  "default":1, "scale":100,"unit":"%"},
 "sign-spin-speed":{"engine":[30,1440],"default":360,"scale":1, "unit":"°/s","maxWithTurntableOrFlip":390,"note":"turntable / flip only with sign-motion spin"},
 "sign-light":     {"engine":[0,1],    "default":1, "scale":1,  "exposed":false,"note":"not a UI control; the host leaves it at the engine default"},
 "sign-res":       {"values":[512,1024],"default":1024,"exposed":false,"sendAlways":true,"note":"no control; the UI keeps 1024 and the host passes --sign-res 1024 explicitly"}},
"extraSprite":{"maxPictures":1,"tex":[128],"note":"ranges live in sprite-fields.js (count 1-64 (8), size 0.05-2 (0.3), speed 0.1-3 only for sparks/up, spin-speed 30-1440 (180), spread 0-0.9 (0.15), life 0.2-6 (1.5-2), opacity 0.05-1, fade-in 0-0.5, fade-out 0-0.95)"},
"colours":{"format":"#RRGGBB only","pattern":"^#[0-9A-Fa-f]{6}$"},
"splat":{"format":"exactly 3 integers 0-255 (R,G,B)","from":"colour-splat #RRGGBB; the host converts"},
"neverExpose":["sign-spin-axis","axis-y","axis-z"],"neverExposeNote":"the continuous-emission PNG flag (crashed the game) is never exposed anywhere, by name too: QA checks the page, contract and mock",
"hiddenControls":["extra-sprite-tex"],
"errors":{"engineLine":"killfx: error: <message>","page":"shown in the existing engine-error line (app-msg) with the \"killfx: error:\" prefix stripped"}};

/* Kit 1.21.0: launch-hidden controls (gta update 2026-10-22 ~7:55 AM PT). The engine has no flag for these, so for launch they are
   HIDDEN completely (not "Coming soon"). Each keeps a caps flag so it can come back later (host + mock: off). While hidden the page does
   not send it, the previews draw the engine value ("as") instead, and the host must strip it from the export. Presets that set them
   still load. Everything else that used to be listed here now WORKS in the engine (hang, drift, pulse, spark amount/drag, glitter
   amount/size, smoke gradient 2-3 colours, random shades). Keep the part after "=" strict JSON. */
window.ENGINE_GAPS={"version":"kit-1.21.0","source":"gta engine update 2026-10-22 ~7:55 AM PT (supersedes kit-1.20-host-notes.md Preview gaps 1)","mode":"hide",
"params":{
 "timing-rise":  {"cap":"signRise",    "label":"Logo rise height", "as":100},
 "spark-spread": {"cap":"sparkSpread", "label":"Spark spread",     "as":360,"note":"the Straight / Narrow direction presets stay disabled (they need spread)"},
 "shape-smoke":  {"cap":"smokeShapes", "label":"Smoke shapes",     "as":null}
},
"nowWorking":["timing-hang","timing-drift","timing-pulse","spark-amount","spark-drag","glitter-amount","glitter-size","smoke-gradient","smoke-colour-mode","smoke-random-shades"],
"pulseConflict":{"param":"timing-pulse","motions":["punch","expand","glow-flicker"],"why":"these logo motions write the same sign glow keys as the pulse; the page greys the Pulse toggle and the host ignores timing-pulse with them"}};
/* engineView(params, caps): what the engine actually builds = params with every hidden param whose cap is off replaced by its "as" value,
   and timing-pulse off while a conflicting logo motion is picked. Used by the previews, the mock export and the page's send guard.
   exportParams(): the payload (hidden keys removed; timing-pulse removed under a conflicting motion). dropped(): keys that differ. */
(function(G){
  const off=(k,caps)=>{ const g=G.params[k]; return !!g&&!(caps&&caps[g.cap]); };
  const pc=p=>{ const c=G.pulseConflict; return !!(c&&p&&c.motions.includes(p['sign-motion'])); };
  G.pulseBlocked=p=>pc(p);
  G.isGap=(k,caps,v)=>off(k,caps);
  G.engineView=(p,caps)=>{ const o=Object.assign({},p); for(const k in G.params){ if(off(k,caps)&&k in o) o[k]=G.params[k].as; } if(pc(o)&&'timing-pulse' in o) o['timing-pulse']=false; return o; };
  G.dropped=(p,caps)=>Object.keys(G.params).filter(k=>off(k,caps)&&p&&k in p&&JSON.stringify(p[k])!==JSON.stringify(G.params[k].as)).concat(pc(p)&&p['timing-pulse']?['timing-pulse']:[]);
  G.exportParams=(p,caps)=>{ const o={}; for(const k in p){ if(!off(k,caps)) o[k]=p[k]; } if(pc(p)) delete o['timing-pulse']; return o; };
})(window.ENGINE_GAPS);

/* 1.21.1 (gta final ranges): multiplier flags for export. multiplierFlags(params) -> {param: engineValue} for every "omitAtDefault" param whose
   clamped engine value is not its default (1.0 -> the flag is omitted). The host builds the killfx flags from exactly this; the mock reports it. */
window.ENGINE_LIMITS.multiplierFlags=function(p){ const o={}, P=window.ENGINE_LIMITS.params;
  for(const k in P){ const L=P[k]; if(!L.omitAtDefault||!p||p[k]==null||isNaN(+p[k])) continue; const k2=L.scale||1;
    const v=+Math.min(L.engine[1],Math.max(L.engine[0],(+p[k])/k2)).toFixed(4); if(Math.abs(v-L.default)>1e-9) o[k]=v; } return o; };
