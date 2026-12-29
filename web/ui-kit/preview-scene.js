/* ModMaker UI kit — DRAWN PREVIEW (no engine needed). Port of ../src/scene.py: an original stylised character (not game art)
   taking a headshot, animated over a 2.0 s hit and re-coloured/re-shaped from the params. It is an approximation:
   "In-game look can differ" must stay visible wherever it is shown.
   Used by mock-bridge.js, and by app.js itself when the host reports caps.previewFrames === false.
   API: const pv = ModMakerPreview({getParams, getSign, onFrame(dataUrl, meta), label, freeze, hit, calibration});
        calibration = optional overrides deep-merged over PREVIEW_CALIBRATION (see below); pv.setCalibration(over), pv.calibration()
        pv.start(); pv.stop(); pv.dirty(); pv.set(name, value)  (preview-playing|preview-loop|preview-gap|preview-speed|preview-distance|preview-time)
        pv.replay(); pv.state() */
'use strict';
(function(){

const DUR=2.0;
// A Firework runs longer (its burst goes off after the rise) and the camera backs off to keep the burst in frame.
// test4b: drawn-preview stand-ins for the Effect dropdown, from the same MMSimRules.FX_LOOKS the live sim uses.
// Own RNG, so the rest of the scene keeps its fixed look. Shapes: snow flakes, EMP ring, stun arcs, ray beam, notes, confetti.
function fx2D(o,P,t,hx,hy,SO){
  const fx=String(P['fx-effect']||'smoke'), R0=window.MMSimRules, looks=R0&&R0.FX_LOOKS&&R0.FX_LOOKS[fx];
  if(!looks||fx==='none'||(fx==='smoke'&&P['smoke-on']===false)) return; // test1d: slotView sets smoke-on false for every non-smoke effect, so smoke-on only gates smoke
  const R=rng(9191+(SO|0)+fx.length*131), u=(a,b)=>a+(b-a)*R(), hexOf=c=>'#'+c.map(v=>Math.round(Math.max(0,Math.min(1,v))*255).toString(16).padStart(2,'0')).join('');
  let sz=+P['fx-size']; sz=isFinite(sz)&&sz>0?Math.min(1,Math.max(.5,sz>2?sz/100:sz)):1; sz*=2.6; // scene units
  const rel=sz/2.6; // 1.2.5 test1d (Jay: stun does not get smaller): Size scales the travel / spread too, as the event ZoomScalar does in game
  const one=R0.hexRgb?R0.hexRgb(P['fx-colour']):null, ox=hx+4, oy=hy-6, k=fx==='snow-native'?'snow':fx;
  const ev=Math.max(0,t-.05), fade=(life)=>1-ss(life*.6,life,ev);
  looks.forEach((L,li)=>{ const col=hexOf(fx==='confetti'&&one?one:L.rgb), sp=L.spawn||1, sc=(L.size||1)*sz;
    if(L.from==='sp_flash'){ const life=.45*(L.glow||1), f=fade(life); if(f<=0) return;
      if(k==='emp'){ const r=(40+520*ss(0,life,ev))*sc; o.push(`<circle data-k="fx" data-fx="${fx}" cx="${ox}" cy="${oy}" r="${r.toFixed(0)}" fill="none" stroke="${col}" stroke-width="${(10*sc).toFixed(1)}" opacity="${(.85*f).toFixed(3)}" filter="url(#glow)"/>`);
        o.push(`<circle data-k="fx" cx="${ox}" cy="${oy}" r="${(r*.62).toFixed(0)}" fill="none" stroke="${col}" stroke-width="${(4*sc).toFixed(1)}" opacity="${(.55*f).toFixed(3)}"/>`); }
      else if(k==='ray'){ const len=900*ss(0,.15,ev); o.push(`<line data-k="fx" data-fx="${fx}" x1="${ox-len}" y1="${oy-len*.18}" x2="${ox}" y2="${oy}" stroke="${col}" stroke-width="${(18*sc).toFixed(1)}" stroke-linecap="round" opacity="${(.8*f).toFixed(3)}" filter="url(#glow)"/>`);
        o.push(`<circle data-k="fx" cx="${ox}" cy="${oy}" r="${(110*sc).toFixed(0)}" fill="${col}" opacity="${(.35*f).toFixed(3)}" filter="url(#blur)"/>`); }
      else o.push(`<circle data-k="fx" data-fx="${fx}" cx="${ox}" cy="${oy}" r="${(90*sc).toFixed(0)}" fill="${col}" opacity="${(.45*f).toFixed(3)}" filter="url(#blur)"/>`);
      return; }
    if(L.from==='sp_sparks'){ const n=Math.round(10*sp), life=L.life?L.life[1]:.6;
      for(let i=0;i<n;i++){ const a=u(0,Math.PI*2), d=rel*(L.speed||1)*u(120,340)*ss(0,life*.5,ev), f=fade(life*u(.7,1.1)); if(f<=0) continue;
        const ex=ox+Math.cos(a)*d, ey=oy+Math.sin(a)*d*.8;
        if(k==='stun'){ const segs=5, pts=[[ox,oy]]; for(let j=1;j<=segs;j++){ const q=j/segs; pts.push([ox+(ex-ox)*q+rel*u(-18,18),oy+(ey-oy)*q+rel*u(-18,18)]); }
          o.push(`<polyline data-k="fx" data-fx="${fx}" points="${pts.map(p=>p[0].toFixed(0)+','+p[1].toFixed(0)).join(' ')}" fill="none" stroke="#2a3550" stroke-width="${(7*sc).toFixed(1)}" stroke-linejoin="bevel" opacity="${(.35*f).toFixed(3)}"/><polyline points="${pts.map(p=>p[0].toFixed(0)+','+p[1].toFixed(0)).join(' ')}" fill="none" stroke="${col}" stroke-width="${(4*sc).toFixed(1)}" stroke-linejoin="bevel" opacity="${f.toFixed(3)}" filter="url(#glow)"/>`); }
        else o.push(`<line data-k="fx" data-fx="${fx}" x1="${(ox+(ex-ox)*.6).toFixed(0)}" y1="${(oy+(ey-oy)*.6).toFixed(0)}" x2="${ex.toFixed(0)}" y2="${ey.toFixed(0)}" stroke="${col}" stroke-width="${(5*sc).toFixed(1)}" stroke-linecap="round" opacity="${(.9*f).toFixed(3)}" filter="url(#glow)"/>`); }
      return; }
    if(L.from==='sp_smoke'){ const n=Math.round(8*sp)+2, life=1.6;
      for(let i=0;i<n;i++){ const a=u(-2.8,-.3), d=rel*u(30,140)*ss(0,1,ev), f=fade(life*u(.8,1.1)); if(f<=0) continue;
        o.push(`<circle data-k="fx" data-fx="${fx}" cx="${(ox+Math.cos(a)*d).toFixed(0)}" cy="${(oy+Math.sin(a)*d-30*rel*ev).toFixed(0)}" r="${(u(40,80)*sc).toFixed(0)}" fill="${col}" filter="url(#blur)" opacity="${(.28*f).toFixed(3)}"/>`); }
      return; }
    // sp_glitter: falling bits (snow flakes, bank notes, confetti, EMP / ray motes)
    const n=Math.round(30*sp)+4, life=L.life?L.life[1]:1.2, g=rel*(L.fall||.2)*260;
    for(let i=0;i<n;i++){ const a=u(-Math.PI*.95,-Math.PI*.05), v=rel*u(380,900), tl=ev*u(.85,1), f=fade(life*u(.75,1.05)); if(f<=0) continue;
      const vx=Math.cos(a)*v, vy=Math.sin(a)*v, damp=1/(1+1.4*tl), R1=rel*u(70,300)*ss(0,.25,ev), x=ox+Math.cos(a)*R1*1.3+vx*tl*damp, y=oy+Math.sin(a)*R1+vy*tl*damp+.5*g*tl*tl, rot=(u(0,360)+tl*u(-400,400)).toFixed(0);
      if(k==='cash'){ const w=44*sc, h=22*sc; o.push(`<g data-k="fx" data-fx="${fx}" transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) rotate(${rot})" opacity="${f.toFixed(3)}"><rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}" rx="1.5" fill="${col}" stroke="#d9e8d0" stroke-width="1"/><circle r="${(h*.3).toFixed(1)}" fill="none" stroke="#d9e8d0" stroke-width="1"/></g>`); }
      else if(k==='confetti'){ const w=10*sc, h=5*sc; o.push(`<rect data-k="fx" data-fx="${fx}" x="${(x-w/2).toFixed(1)}" y="${(y-h/2).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${col}" transform="rotate(${rot} ${x.toFixed(0)} ${y.toFixed(0)})" opacity="${f.toFixed(3)}"/>`); }
      else if(k==='snow'){ const r=u(10,17)*sc, X=x.toFixed(1), Y=y.toFixed(1), arm=[0,60,120].map(d=>`<line x1="${-r}" y1="0" x2="${r}" y2="0" transform="rotate(${d})"/>`).join('');
        o.push(`<g data-k="fx" data-fx="${fx}" transform="translate(${X} ${Y}) rotate(${rot})" opacity="${(.95*f).toFixed(3)}" stroke="${col}" stroke-width="${(2.2*sc).toFixed(1)}" stroke-linecap="round" filter="url(#glow)"><g stroke="#5d6675" stroke-width="${(3.6*sc).toFixed(1)}" opacity=".35">${arm}</g>${arm}</g>`); }
      else o.push(`<circle data-k="fx" data-fx="${fx}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(3*sc).toFixed(1)}" fill="${col}" opacity="${(.8*f).toFixed(3)}" filter="url(#glow)"/>`); }
  });
}
function catalogOf(P){ const V=window.MMBuilderV2, id=P&&P['fx-preset']; return V&&V.catalog&&V.catalog[id]||null; }
function catalogOn(P,t,emitter){ const C=catalogOf(P); if(!C) return true; const ev=(C.events||[]).find(e=>e.emitter===emitter); if(!ev) return false;
  const ratio=t/(C.duration||1); return ratio>=ev.start&&ratio<=ev.end; }
function hitDur(P){ const C=catalogOf(P); if(C&&C.duration) return C.duration; const R=window.MMSimRules; try{ return R&&R.hitSeconds?R.hitSeconds(P||{}):DUR; }catch(e){ return DUR; } }
function skyNeed(P){ const R=window.MMSimRules; try{ return R&&R.skyNeed?R.skyNeed(P||{}):0; }catch(e){ return 0; } }

/* ======================================================================================================================
   PREVIEW_CALIBRATION: every number that ties this drawn preview to the real game, in one place.
   Calibrated 2026-10-22 to an in-game clip of the reference pack: third-person camera about
   5–6 m away, ped about 1/4 of the screen height, the sign at 100 % only about HALF the head's size, rising, visible for
   about 1 s; sparks are round glowing ORBS that burst out radially and then arc down (not streaks); smoke at 27 % opacity
   is a barely visible haze.
   Overrides: the host can send getAppState().previewCalibration (any subset, same shape); it is deep-merged over these
   defaults, so the Python builder can feed true-scale numbers without editing the page files. Units: metres, seconds,
   fractions of the preview height/width; "%" = the params' own units. Times are seconds after the hit (the hit lasts DUR).
   ====================================================================================================================== */
const PREVIEW_CALIBRATION={
  camera:{
    distanceM:{near:3.5,mid:5.5,far:9.0},  // camera -> ped for the Near / Mid / Far buttons (clip: ~5–6 m = Mid)
    pedScreenFractionAtMid:0.25,           // ped height / preview height at Mid (clip: ~1/4); other distances scale by mid/distance
    feetBelowHorizonAtMid:0.17,            // feet sit this fraction of the preview height below the horizon at Mid (scales the same way)
    pedX:0.47,                             // ped centre, fraction of the preview width
    minFeetMargin:0.05                     // keep the feet at least this fraction of the preview height above the bottom edge
  },
  ped:{
    heightM:1.8,                           // real ped height; sets metres -> pixels for sparks and gravity
    headFractionOfPed:0.166                // head height (with hair) / ped height; the sign size reference (the drawn head is 0.166)
  },
  sign:{
    sizeRelHead:0.5,                       // sign quad edge at Logo size 100 % and Mid, relative to the head height (clip: ~half)
    growWithDistance:{near:0.85,mid:1,far:1.55}, // "Grows with distance" (v9 far-grow) multiplier per distance
    sameSize:1.3,                          // "Same size (1.3×)" (--backup) multiplier at every distance
    startS:0.22,                           // appears this long after the hit
    visibleS:1.0,                          // total time on screen (clip: ~1 s), fades included
    fadeInS:0.12, fadeOutS:0.25,
    startAboveHeadHeads:0.35,              // gap between the head top and the sign bottom when it appears, in head heights
    riseHeads:1.2,                         // how far it rises while visible at Sign rise 100 %, in head heights (eases out)
    padPx:16                               // screen px kept clear around the sign at any Logo size (in-view clamp)
  },
  sparks:{
    count:22,                              // orbs at Amount 35 % (scales with spark-amount)
    startS:0.04,                           // burst starts this long after the hit
    lifeS:1.1,                             // each orb lives ~this long (randomised 75–110 %)
    speedMps:2.6,                          // launch speed at Speed 100 % (randomised 55–100 %), radial within the spread
    dragPerS:2.4,                          // air drag: orbs slow down after the burst (max reach ≈ speed / drag)
    gravityMps2:3.2,                       // multiplied by Fall (spark-fall): orbs arc down
    curlRadPerS:1.4,                       // sideways curl at Curve 1.0
    orbRadiusM:0.03,                       // orb core radius
    orbGlowM:0.07,                         // glow halo radius around the core (scaled by Spark glow)
    orbMaxLengthPct:160,                   // spark-length up to this draws pure orbs (template 100 and example 130 = orbs, like the clip)
    streakFullLengthPct:220,               // spark-length from this draws full streaks; in between orbs blend into streaks
    streakTailS:0.16,                      // streak tail = the last this-many seconds of the path at Length 100 % (× length/100)
    groundStop:true,                       // falling orbs/streaks land on the ground plane at the ped's feet (never drop past it)
    groundFadeS:0.25,                      // after landing: tiny squash + glow, then fade out over this long (no bounce)
    groundSquash:0.5,                      // landed orb height × this (and width × 1/this, capped at 1.6) for the squash
    groundGlow:1.6                         // glow boost at the moment of contact, eases back as it fades
  },
  flash:{                                  // flash-strength (0–100 %) scales the burst only. The wall spotlight is off.
    burstRadiusM:0.19,                     // flash burst radius around the hit at strength 100 % (scaled by Smoke glow)
    wallSplashAlpha:0,                     // no light thrown on the wall
    wallSplashRadiusM:0,
    groundSplashAlpha:0,                   // no light pool on the ground
    groundSplashRadiusM:0
  },
  smoke:{
    alphaAt100:0.55,                       // alpha = alphaAt100 × (opacity/100)^gamma:
    gamma:1.5,                             //   27 % -> 0.08 (barely visible haze, clip), 38 % -> 0.13, 60 % -> 0.26, 100 % -> 0.55
    puffGain:1.0                           // extra gain per puff (puffs overlap)
  }
};
function mergeCalibration(base,over){ // deep merge of plain objects; only known keys with matching types are taken
  const out={}; for(const k in base){ const b=base[k], v=over&&over[k];
    if(b&&typeof b==='object'&&!Array.isArray(b)) out[k]=mergeCalibration(b,v&&typeof v==='object'?v:null);
    else out[k]=(typeof v===typeof b&&(typeof v!=='number'||isFinite(v)))?v:b; }
  return out;
}
const smokeAlpha=(CAL,pct)=>CAL.smoke.alphaAt100*Math.pow(cl01((+pct||0)/100),CAL.smoke.gamma);

/* ---------- drawn preview scene (port of ../src/scene.py, animated) ---------- */
const W=904,H=700,hx=402,hy=206;
function rng(seed){ return function(){ seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const BG={};
// The seeded street. Same rectangles the backdrop paints, so the tracer can sit on a building.
function cityBands(){
  if(cityBands.cache) return cityBands.cache;
  const R=rng(7), u=(a,b)=>a+(b-a)*R(), ri=(a,b)=>Math.floor(u(a,b+1)), blocks=[];
  let x=-20; while(x<W){ const bw=ri(70,140), bh=ri(120,300), y0=470-bh, wins=[];
    for(let wy=y0+14;wy<460;wy+=22) for(let wx=x+10;wx<x+bw-10;wx+=18) if(R()<.18) wins.push([wx,wy,ri(0,3)]);
    const gap=ri(6,22); blocks.push({x:x,y:y0,w:bw,h:bh+10,wins:wins,gap:gap}); x+=bw+gap; }
  return cityBands.cache=blocks;
}
function background(light, opts){
  const day=light!=='night'; const clear=!!(opts&&opts.clearSky);
  const key=(day?'day':'night')+(clear?'|clear':''); if(BG[key]) return BG[key];
  const o=[];
  const T=(window.MMSceneSky||{})[key.split('|')[0]]||{}; /* rebrand v2: brand/scene-sky.js */
  const bld=T.bld||(day?'#5c6778':'#131527'), win=T.win||(day?['#d7e4f2','#f4e2c4','#c9d6e6','#efe6d4']:['#3a3456','#4b3f6e','#5d4a2e','#2c3a5a']);
  if(!clear) o.push(`<rect width="${W}" height="${H}" fill="url(#sky)"/>`);
  // The Sky tab (clear) shows the whole sky down to the ground: no buildings and no lamp post in front of the tag.
  if(!clear){ for(const b of cityBands()){ o.push(`<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="${bld}"/>`);
    for(const w of b.wins) o.push(`<rect x="${w[0]}" y="${w[1]}" width="7" height="9" fill="${win[w[2]]}"/>`); }
  if(!day) o.push('<circle cx="120" cy="300" r="160" fill="url(#lamp)"/>');
  o.push(`<rect x="116" y="300" width="5" height="190" fill="${T.pole||'#1d2030'}"/><rect x="104" y="294" width="30" height="8" rx="3" fill="${T.poleCap||'#2a2d3e'}"/>`); }
  o.push(`<rect x="0" y="470" width="${W}" height="${H-470}" fill="url(#gnd)"/>`);
  for(let i=-8;i<16;i++) o.push(`<line x1="${430+i*16}" y1="470" x2="${430+i*120}" y2="${H}" stroke="#fff" stroke-opacity=".035"/>`);
  [500,540,600,680].forEach(y=>o.push(`<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="#fff" stroke-opacity=".03"/>`));
  return BG[key]=o.join('');
}
const PED_PARTS=['<ellipse cx="392" cy="612" rx="96" ry="14" fill="#000" opacity=".55"/>',
 '<path d="M352 400 L338 600 L372 604 L388 452 L400 452 L414 604 L448 600 L436 400 Z" fill="url(#jean)"/><path d="M392 452 L400 452 L404 520 Z" fill="#141a2b"/>',
 '<path d="M330 598 h48 q8 0 8 10 v6 h-62 q-4 -16 6 -16z" fill="#e3e6ee"/><path d="M406 596 h48 q10 2 10 12 v6 h-60 z" fill="#d3d7e2"/><path d="M324 610 h62 v5 h-62z M404 610 h60 v5 h-60z" fill="#8b93a6"/>',
 '<path d="M344 268 Q392 250 446 270 L456 410 Q398 424 340 410 Z" fill="url(#hood)"/><path d="M362 262 Q400 240 432 262 Q400 288 362 262Z" fill="#23262f"/>',
 '<path d="M352 300 Q392 312 440 300" stroke="#1f222b" stroke-width="3" fill="none"/><path d="M376 360 h44 v30 h-44z" fill="#2c303b"/>',
 '<path d="M346 276 Q318 300 312 360 L306 420 L328 424 L336 360 Q342 320 356 300Z" fill="#2c303c"/><circle cx="316" cy="430" r="13" fill="url(#skin)"/>',
 '<path d="M440 278 Q472 300 482 356 L490 410 L468 416 L458 360 Q450 322 432 302Z" fill="#4a5470"/><circle cx="480" cy="424" r="13" fill="url(#skin)"/>',
 `<g transform="rotate(-14 ${hx} ${hy+46})"><rect x="${hx-12}" y="${hy+20}" width="24" height="30" rx="6" fill="#7a4e38"/><ellipse cx="${hx}" cy="${hy}" rx="30" ry="36" fill="url(#skin)"/>`,
 `<path d="M${hx-30} ${hy-6} Q${hx-30} ${hy-40} ${hx} ${hy-38} Q${hx+30} ${hy-38} ${hx+30} ${hy-10} Q${hx+12} ${hy-24} ${hx-30} ${hy-6}Z" fill="#15131c"/>`,
 `<path d="M${hx+14} ${hy-2} q6 0 8 3" stroke="#3b2418" stroke-width="2.4" fill="none" stroke-linecap="round"/><ellipse cx="${hx-27}" cy="${hy+4}" rx="5" ry="8" fill="#9a6a4e"/></g>`];
const PED=PED_PARTS.join(''), PED_NO_SHADOW=PED_PARTS.slice(1).join(''); // 3D scene: the contact shadow is on the ground backdrop (true perspective)
const ss=(a,b,x)=>{ const t=Math.min(1,Math.max(0,(x-a)/(b-a))); return t*t*(3-2*t); };
const env=(t,a,b,c,d)=>ss(a,b,t)*(1-ss(c,d,t));
const SD=window.SHAPES_DATA||{items:[],art:{}};
const h2=h=>{ h=String(h||'#ffffff').replace('#',''); if(h.length===3) h=h.split('').map(c=>c+c).join(''); const n=parseInt(h,16); return [(n>>16)&255,(n>>8)&255,n&255]; };
const r2=a=>'#'+a.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');
const mix=(a,b,t)=>{ const A=h2(a),B=h2(b); return r2(A.map((v,i)=>v+(B[i]-v)*t)); };
const cl01=x=>Math.max(0,Math.min(1,x));
const gradAt=(g,f)=>{ f=cl01(f); return f<.5?mix(g[0],g[1],f*2):mix(g[1],g[2],(f-.5)*2); };
function shapeSym(id,colour,key){ // white/grey tint texture -> tinted <symbol>; ids made unique per copy
  const body=SD.art&&SD.art[id]; if(!body) return '';
  const b=body.replace(/#FFFFFF/g,colour).replace(/#BFBFBF/g,mix(colour,'#000000',.45)).replace(/id="(\w+)"/g,`id="$1_${key}"`).replace(/url\(#(\w+)\)/g,`url(#$1_${key})`);
  return `<symbol id="${key}" viewBox="0 0 512 512">${b}</symbol>`;
}
const shapeItem=id=>id&&(SD.items||[]).find(i=>i.id===id);
// ui-kit-spark-type.patch: the Particles type held in the one extra-sprite slot (a preset picture), or null = Sparks only
function particleOf(P){ for(const x of (Array.isArray(P['extra-sprite'])?P['extra-sprite']:[])){ const it=x&&x.file&&shapeItem(x.name); if(!it||!it.spritePreset) continue;
  const is=png=>{ png=String(png||''); return !!png&&(x.file.path===png||x.file.name===png.split('/').pop()); };
  const d=(it.designs||[]).find(d=>is(d.png)); if(d) return {item:it,x,design:d.id};
  if(is(it.spritePreset.png)||(it.legacyPngs||[]).some(is)) return {item:it,x,design:(it.designs&&it.designs.length)?(it.defaultDesign||it.designs[0].id):null}; } return null; }
function designSym(id,key){ const u=window.PARTICLE_DESIGN_PNG&&window.PARTICLE_DESIGN_PNG[id]; return u?`<symbol id="${key}" viewBox="0 0 128 128"><image href="${u}" width="128" height="128"/></symbol>`:''; }
function eff(P,k){ const v=P['colour-'+k]; if(v==null) return k==='flash'?eff(P,'smoke'):k==='glitter'?eff(P,'sparks'):'#ffffff'; return v; }
// Glow layers (flash, glitter, sparks) add light. The export lifts near-black the same way (visibility.js).
// Launch / Float motion presets on the drawn preview (same numbers as preview-sim/resolve.js and modmaker/host_motion.py).
function motion2D(P){ const id=P['motion-preset'], R=window.MMSimRules, n=(k,lo,hi,d)=>{ let v=+P[k]; if(!Number.isFinite(v)) v=d; return Math.min(hi,Math.max(lo,v)); };
  if(id==='launch'&&R){ const h=n('launch-height',1.5,30,3.5), hang=n('launch-hang',100,250,150)/100, life=Math.max(1.2*hang,h/12);
    const w=0.05+1.2*n('launch-width',0,100,30)/100; return {launch:true,h,hang,drag:0,speed:h/life,half:Math.atan(w/4)}; }
  if(id==='float') return {float:true,h:n('float-height',1,8,3),drift:n('float-drift',25,200,100)/100,drag:0};
  if(id==='firework'&&R&&R.fireworkTiming){ const F=R.fireworkTiming(P), b=R.fireworkBurst?R.fireworkBurst(P,true,0.4):{speed:[3,3.6],life:[1.2,1.5]};
    return {firework:true,h:F.h,t:F.t,tb:F.tb,delay:F.delay,drag:0,speed:F.speed,speedLo:b.speed[0],speedHi:b.speed[1],lifeLo:b.life[0],lifeHi:b.life[1],
      shape:1,size:n('fw-burst-size',2,6,4),count:Math.floor(n('fw-burst-count',12,100,60)+0.5),crackle:n('fw-crackle',0,100,50)/100,
      kind:String(P['fw-particle']||(String(P['glitter-kind']||P['glitter-layer']||'')==='png'?'png':'confetti'))}; }
  if(id==='lightning'){ const raw=n('ln-height',0,12,6), h=raw<1.5?0:(raw<4.5?3:(raw<9?6:12));
    const game=R&&R.lightningGameTop?R.lightningGameTop(h):h;
    const kind=String(P['ln-particle']||'sparks');
    let colour=String(P['ln-colour']||'#FFFFFF');
    if(R&&R.boltTint&&kind!=='sparks'){ const rgb=R.boltTint(P, kind); if(rgb) colour='#'+rgb.map(v=>Math.max(0,Math.min(255,Math.round(v*255))).toString(16).padStart(2,'0')).join(''); }
    return {lightning:true,h,game:game||h,kind,colour}; }
  return {}; }
// Firework burst on the drawn preview: particles fly out from the burst point with drag 2 and a little fall, crackle flickers them.
function fireworkBurst2D(o,FW,t,UPM,u,n,draw){ const tau=t-FW.tb; if(tau<0) return; const cx=hx, cy=hy-FW.h*UPM;
  const sparkLife=FW.kind==='sparks';
  for(let i=0;i<n;i++){ const a=u(0,2*Math.PI), life=sparkLife?u(0.32,0.48):u(FW.lifeLo||1.2,FW.lifeHi||1.5); if(tau>=life) continue;
    const reach=(FW.size||4)*UPM, d=reach*Math.min(1, tau/0.45);
    const x=cx+Math.cos(a)*d, y=cy+Math.sin(a)*d+0.15*tau*tau*UPM;
    const flick=FW.crackle>0&&tau>life*.35&&((i+Math.floor(tau*12))%2)?1-0.6*FW.crackle:1;
    draw(x,y,Math.max(0,Math.min(1,tau/.05,(life-tau)/(life*.4)))*flick,i); } }
function see(hex){ const m=/^#?([0-9a-fA-F]{6})$/.exec(String(hex||'')); if(!m) return hex||'#ffffff'; const V=window.MMVisibility; return V?V.lift('#'+m[1]).hex:'#'+m[1]; }
// visible (alpha) box of a sign image inside its square, as fractions [l,t,r,b]; full square until measured
const CB=new Map(), LIVE=new Set();
function contentBox(url){
  if(CB.has(url)) return CB.get(url)||[0,0,1,1];
  CB.set(url,null); const im=new Image();
  im.onload=()=>{ try{ const N=128, c=document.createElement('canvas'); c.width=c.height=N; const x=c.getContext('2d',{willReadFrequently:true}), sc=N/Math.max(im.width,im.height);
      x.drawImage(im,(N-im.width*sc)/2,(N-im.height*sc)/2,im.width*sc,im.height*sc); const d=x.getImageData(0,0,N,N).data; let l=N,t=N,r=-1,b=-1;
      for(let y=0;y<N;y++) for(let i=0;i<N;i++) if(d[(y*N+i)*4+3]>16){ if(i<l)l=i; if(i>r)r=i; if(y<t)t=y; if(y>b)b=y; }
      CB.set(url,r<0?[0,0,1,1]:[l/N,t/N,(r+1)/N,(b+1)/N]); }catch(e){ CB.set(url,[0,0,1,1]); }
    LIVE.forEach(p=>p.dirty=true); };
  im.onerror=()=>CB.set(url,[0,0,1,1]); im.src=url; return [0,0,1,1];
}
function viewBox(pv){ // part of the W x H scene that is visible in the stage (img object-fit: cover = SVG slice)
  const a=pv.aspect>0?pv.aspect:W/H, k=pv.stageW>0?Math.max(pv.stageW/W,pv.stageW/a/H):1;
  const w=a>=W/H?W:H*a, h=a>=W/H?W/a:H; return {x:(W-w)/2,y:(H-h)/2,w,h,k};
}
// drawn ped geometry (ped units): feet / shadow centre, head top, horizon of the background
const FEET_X=392, FEET_Y=612, HEAD_TOP=hy-38, PED_H=FEET_Y-HEAD_TOP, HORIZON=470;
// v2 framing. The ped stays centred. Effects use V2_EFFECTS_FILL so the burst, the spread
// and the rising name tag stay in the picture. The tracer keeps V2_FILL (2.7): its line
// width and the puff on the building are the ad44529 framing, not this zoom.
// MMPreviewCamera.fill, when set above 0, is that one camera's fill (the tracer call).
const V2_FILL=2.7;
const V2_EFFECTS_FILL=2.2;
function layoutV2(){
  const V=window.MMBuilderV2;
  if(V&&V.on) return !!(V.on()&&!(V.failed&&V.failed()));
  try{ return /[?&]layout=v2\b/.test(String(location.search||'')); }catch(e){ return false; }
}
/* ---- Blood FX 3D scene (preview-camera3d.js, window.MMBfx3d). One shared state for every preview on the page (the drawn preview,
   the WebGL sim and the sim's backdrop instance): set with pv.set('preview-scene','3d'|'classic') / pv.set('preview-sky', look) /
   pv.set('preview-cam-height', 0.6|1.1|1.7) / pv.set('preview-fov', 40|42|50).
   Off by default here, so a standalone frame() / QA sheet is the Classic scene; the app turns it on from the host's saved setting.
   The 3D camera is not used for the stock rig camera (api.stock), the tracer camera (api.fill > 0) or the Sky tab. */
const S3={on:false,sky:'sunset',ch:1.1,vfov:42}; // ch: camera height (0.6 / 1.1 / 1.7 m), vfov: vertical field of view (40 / 42 / 50 deg)
function use3d(){ const api=window.MMPreviewCamera, M=window.MMBfx3d; if(!S3.on||!M||(api&&(api.stock||+api.fill>0))) return false;
  return !(typeof document!=='undefined'&&document.body&&document.body.classList.contains('sky-beta-on')); }
// stage px per viewBox unit: the drawn preview measures it (V.k); the sim hands over the stage height (MMPreviewCamera.stageH)
function stageK(V){ if(V.k>0) return V.k; const api=window.MMPreviewCamera; return api&&api.stageH>0?api.stageH/V.h:1; }
/* Pinhole camera `dist` metres from the ped (MMBfx3d.camera): feet and head are projected, so cs is exactly ped px / PED_H and the
   ped's height on screen follows 1/dist. hz = the horizon row (viewBox units); the sim and the ped view project with it. */
function place3d(CAL,V,dist,look){ const M=window.MMBfx3d, k=stageK(V), C=M.camera({W:V.w*k,H:V.h*k,d:dist,ch:S3.ch,vfov:S3.vfov,pedM:CAL.ped.heightM,look:look>0?look*k:0});
  return {cs:C.pedPx/k/PED_H,tx:V.x+C.feet[0]/k,ty:V.y+C.feet[1]/k,hz:V.y+C.yh/k,flat:C.flat,scene3d:true,C:C,k:k}; }
// Camera metres for a distance setting. 3D: Near 3.5 / Mid 5.5 / Far 9 / Very far 14 or metres (2.5-20). Classic: the calibration's
// near / mid / far (Very far = far x 14/9) or metres, as before.
function camDist(CAL,distance){ const cam=CAL.camera, M=window.MMBfx3d;
  if(use3d()){ const m=M.metres(distance); return m!=null?m:M.PRESETS.mid; }
  const named=distance==='vfar'?cam.distanceM.far*14/9:cam.distanceM[distance], metres=+distance;
  return named!=null?named:(isFinite(metres)&&metres>0?metres:cam.distanceM.mid); }
function setScene(name,value){ const M=window.MMBfx3d;
  if(name==='preview-scene') S3.on=value==='3d'||value===true; else if(name==='preview-sky') S3.sky=M?M.skyOf(value):'sunset';
  else if(name==='preview-cam-height') S3.ch=M?M.camHOf(value):1.1; else if(name==='preview-fov') S3.vfov=M?M.fovOf(value):42; else return {ok:false,error:'Unknown preview setting '+name};
  LIVE.forEach(p=>p.dirty=true); return {ok:true}; }
// horizon of the last frame as a fraction of the stage height (null = Classic); app.js lines the tiled watermark up with it
function horizonIs(frac){ const api=window.MMPreviewCamera; if(!api) return; const was=api.horizon; if(was===frac||(was!=null&&frac!=null&&Math.abs(was-frac)<5e-4)) return;
  api.horizon=frac; try{ if(typeof document!=='undefined'&&typeof CustomEvent==='function') document.dispatchEvent(new CustomEvent('mm-pv-horizon',{detail:frac})); }catch(e){} }
/* The 3D backdrop as one <image> over the visible part of the scene. rig = the sim's fixed over-the-shoulder camera
   {f,hc,tx,hz (viewBox units), dist, cx (m)}: the same sky and ground drawn for that camera, shadows under the victim. */
/* 1.7.6 pole: the camera the 3D backdrop was LAST drawn with (stage px), published next to the horizon; null = Classic. The tracer
   preview stands its target with it (tracer-look-sim.js view o.cam), so the post meets THIS ground: the Blood FX dolly camera, or the
   shooter's rig camera below (before, the tracer rebuilt the dolly camera and the target floated over the rig scene). */
function camIs(C){ const api=window.MMPreviewCamera; if(!api) return;
  api.live=C?{W:C.W,H:C.H,f:C.f,pd:C.pd,sp:C.sp,cp:C.cp,ch:C.ch,cx:C.cx,cy:C.cy,camX:C.camX||0,d:C.d,yh:C.yh,pedM:C.pedM,shift:C.shift||0,level:!!C.level}:null; }
function backdrop3d(place,V,rig){ const M=window.MMBfx3d, k=place.k; let C=place.C;
  if(rig&&rig.f>0&&rig.hc>0&&rig.dist>0) C=M.level({W:V.w*k,H:V.h*k,f:rig.f*k,ch:rig.hc,cx:(rig.tx-V.x)*k,yh:(rig.hz-V.y)*k,camX:rig.cx||0,d:rig.dist,pedM:C.pedM});
  horizonIs(C.yh/C.H); camIs(C);
  const url=M.backdropUrl(C,S3.sky,{dpr:typeof window!=='undefined'?window.devicePixelRatio:1,at:{X:0,Z:C.d}});
  const tag=`data-k="bfx3d" data-sky="${S3.sky}" data-horizon="${(V.y+C.yh/k).toFixed(2)}" data-shift="${(C.shift||0).toFixed(1)}"`;
  if(url) return `<image ${tag} href="${url}" x="${V.x.toFixed(2)}" y="${V.y.toFixed(2)}" width="${V.w.toFixed(2)}" height="${V.h.toFixed(2)}" preserveAspectRatio="none"/>`;
  const P=M.SKY[M.skyOf(S3.sky)], hz=Math.max(V.y,Math.min(V.y+V.h,V.y+C.yh/k)); // no canvas here: plain sky and ground at the same horizon
  return `<g ${tag}><rect x="${V.x.toFixed(2)}" y="${V.y.toFixed(2)}" width="${V.w.toFixed(2)}" height="${(hz-V.y).toFixed(2)}" fill="${P.stops[P.stops.length-1][1]}"/><rect x="${V.x.toFixed(2)}" y="${hz.toFixed(2)}" width="${V.w.toFixed(2)}" height="${(V.y+V.h-hz).toFixed(2)}" fill="${mix('#8d8d92',P.fog,.45)}"/></g>`; }
function cameraPlace(CAL,V,dist,look){   // look: viewBox units, 3D scene only (preview-camera3d.js camera)
  if(use3d()) return place3d(CAL,V,dist,look);
  const cam=CAL.camera, dMid=cam.distanceM.mid, api=window.MMPreviewCamera;
  const v2=layoutV2()&&!(api&&api.stock);
  const asked=api&&+api.fill>0?+api.fill:0;
  const fill=v2?(asked||V2_EFFECTS_FILL):1;
  const frac=cam.pedScreenFractionAtMid*fill*dMid/dist, cs=frac*V.h/PED_H;
  const tx=V.x+(v2?0.5:cam.pedX)*V.w;
  let ty=Math.min(HORIZON+cam.feetBelowHorizonAtMid*V.h*dMid/dist, V.y+V.h*(1-cam.minFeetMargin));
  if(v2){ const body=PED_H*cs; ty=V.y+V.h*0.5+body*0.5;
    const maxTy=V.y+V.h*(1-cam.minFeetMargin); if(ty>maxTy) ty=maxTy;
    if(ty-body<V.y+V.h*0.04) ty=V.y+V.h*0.04+body; }
  return {cs:cs,tx:tx,ty:ty};
}
window.MMPreviewCamera={stock:false, fill:0, place:cameraPlace, dist:camDist, scene:S3, stageH:0, horizon:null, live:null};
if(window.MMBfx3d&&window.MMBfx3d.onAsset) window.MMBfx3d.onAsset(()=>LIVE.forEach(p=>p.dirty=true)); // the crest decal finished loading: redraw the backdrop
// The camera distance that keeps ``need`` metres above the head in frame (preview-sim.js skyDist is the same maths).
function skyDist(CAL,V,d,need){ if(!(need>0)) return d; const UPM=PED_H/CAL.ped.heightM, hitZ=(FEET_Y-hy)/UPM;
  const top=x=>{ const p=cameraPlace(CAL,V,x); return (p.ty-V.y)/(p.cs*UPM); };
  for(let i=0;i<60&&d<150&&top(d)<hitZ+need;i++) d*=1.08; return d; }
// Logo motion (sign-motion, ids in logo-motions.js) over the logo's visible life: prog 0..1, age in s since it appeared.
// Returns rise (0..k, multiplies the template rise), sc (scale), sxs (extra x-scale for the tumble roll), rot (deg), dx (x shift in logo widths), op (opacity x), glow (extra glow layer).
function logoMotion(id,prog,age,P){
  const eo=x=>1-Math.pow(1-Math.max(0,Math.min(1,x)),2), m={id,rise:eo(prog),sc:1,sxs:1,rot:0,dx:0,op:1,glow:0};
  P=P||{}; const tv=(k,lo,hi,d)=>{ const v=+P[k]; return isFinite(v)&&P[k]!=null&&P[k]!==''?Math.max(lo,Math.min(hi,v)):d; };
  const lerpPts=(pts,t)=>{ if(t<=pts[0][0]) return pts[0][1]; for(let i=1;i<pts.length;i++) if(t<=pts[i][0]) return pts[i-1][1]+(pts[i][1]-pts[i-1][1])*(t-pts[i-1][0])/Math.max(1e-6,pts[i][0]-pts[i-1][0]); return pts[pts.length-1][1]; };
  switch(id){ // 1.2.0 name tag movements (tag-move): rough 2D versions of host_motion.apply_tag for this drawn fallback
    case 'sway': { const A=tv('tag-sway-angle',5,40,20), lobe=Math.min(0.22,0.18*100/tv('tag-sway-speed',50,200,100)), x=(prog-0.08)/(4*lobe); m.rot=x>0&&x<1?A*Math.sin(x*Math.PI*2):0; return m; }
    case 'heartbeat': { const n=Math.round(tv('tag-beat-count',1,3,2)), s=tv('tag-beat-size',5,40,20)/100, pts=[[0.12,1]];
      for(let i=0;i<n;i++) pts.push([0.12+(i+0.35)*0.78/n,1+s],[0.12+(i+1)*0.78/n,1]); m.sc=lerpPts(pts,prog); return m; }
    case 'jelly': { const n=Math.round(tv('tag-jelly-wobbles',1,3,2)), s=tv('tag-jelly-squash',5,40,20)/100, half=2*n, pts=[[0.1,0]];
      for(let k=0;k<half;k++) pts.push([0.1+(k+1)*0.68/(half+1),s*(1-0.6*k/half)*(k%2===0?1:-1)]); pts.push([0.78,0]);
      const a=lerpPts(pts,prog); m.sc=1-a; m.sxs=(1+a)/Math.max(0.05,1-a); return m; }
    case 'grow': { const a=tv('tag-grow-start',30,100,50)/100, b=tv('tag-grow-end',100,200,150)/100; m.sc=a+(b-a)*prog; return m; }
    // 1.8.6 signature moves: the size points the pack writes (modmaker/flight.py TAGS), and a rough bob for the two that travel
    case 'popin': case 'hover': case 'suck': case 'jukeflip': case 'rocket': case 'blink': case 'windup': { const t=((((window.MM_CONTROL_MAP||{}).flights||{}).tags)||{})[id]; if(!t) return m;
      const h=lerpPts(t.size.map(r=>[r[0],r[2]]),prog); m.sc=h; m.sxs=lerpPts(t.size.map(r=>[r[0],r[1]]),prog)/Math.max(0.05,h);
      if(id==='hover') m.rise=lerpPts([[0,0],[0.17,1],[0.38,0.45],[0.6,1],[0.85,0.3],[1,0.3]],prog); if(id==='jukeflip') m.rise=lerpPts([[0,0],[0.09,0.4],[0.24,-0.2],[0.5,1.2],[1,1.1]],prog);
      if(id==='rocket') m.rise=lerpPts([[0,0],[0.19,1.5],[0.33,0.65],[1,0.65]],prog);   // 1.8.7, as rough as the two above
      if(id==='blink') m.rise=lerpPts([[0,0],[0.11,0.4],[0.4,0.4],[0.52,0.8],[1,0.8]],prog);
      if(id==='windup'){ m.rise=lerpPts([[0,0],[0.4,1.2],[0.64,0.5],[1,0.5]],prog); m.rot=lerpPts([[0,0],[0.08,0],[0.25,-30],[0.3,0],[0.55,330],[0.58,360],[1,360]],prog); }
      return m; }
    case 'hang': return m;
    case 'tilt': m.rot=tv('tag-tilt-angle',-30,30,15)+tv('tag-tilt-turn',0,90,0)*age; return m;
    // 1.8.2 rough 2D versions of host_motion tag_slam / tag_snap / tag_pendulum / tag_spring
    case 'slam': { const big=tv('tag-slam-size',150,250,200)/100, q=tv('tag-slam-squash',0,40,20)/100;
      const w=lerpPts([[0,big],[0.16,1+q],[0.26,1-q/2],[0.36,1+q/4],[0.46,1]],prog), h=lerpPts([[0,big],[0.16,1-q],[0.26,1+q/2],[0.36,1-q/4],[0.46,1]],prog); m.sc=h; m.sxs=w/Math.max(0.05,h); return m; }
    case 'snap': { const A=tv('tag-snap-angle',15,90,45), o=tv('tag-snap-overshoot',0,40,20)/100; m.rot=lerpPts([[0,-A],[0.13,A*o],[0.22,0],[0.46,0],[0.62,A*0.6],[0.75,-A*0.6*o],[0.84,0]],prog); return m; }
    case 'pendulum': { const A=tv('tag-pend-angle',10,45,25), k=tv('tag-pend-keep',30,90,60)/100; m.rot=lerpPts([[0.08,0],[0.28,A],[0.48,-k*A],[0.68,k*k*A],[0.88,0]],prog); return m; }
    // 1.8.4 rough 2D versions of host_motion tag_glitch / tag_twirl / tag_unfold / tag_tada / tag_popout
    case 'glitch': { const g=tv('tag-glitch-amount',10,50,30)/100, n=Math.round(tv('tag-glitch-count',1,3,2)); let w=1,h=1;
      for(let i=0;i<n;i++) if(prog>=0.11+i*0.2&&prog<0.31+i*0.2){ w=i%2===0?1+g:1-0.6*g; h=i%2===0?1-0.6*g:1+g; }
      m.sc=h; m.sxs=w/Math.max(0.05,h); return m; }
    case 'twirl': { const n=Math.round(tv('tag-twirl-turns',1,2,1)), A=tv('tag-twirl-windup',0,30,15), e=0.32+0.26+0.10*(n-1);
      m.rot=lerpPts([[0.22,0],[0.32,-A],[e,360*n+10],[e+0.06,360*n]],prog); return m; }
    case 'unfold': { const t=tv('tag-unfold-time',8,30,14)/100, o=tv('tag-unfold-overshoot',0,30,10)/100;
      m.sxs=lerpPts([[0,0.18],[t,1+o],[t+0.06,1],[0.74,1],[1,0.18]],prog); return m; }
    case 'tada': { const s=tv('tag-tada-size',5,30,15)/100, A=tv('tag-tada-angle',3,15,8);
      m.sc=lerpPts([[0,1],[0.08,1],[0.16,1+s],[0.6,1+s],[0.72,1]],prog); m.rot=lerpPts([[0.16,0],[0.265,A],[0.37,-A],[0.475,A],[0.58,0]],prog); return m; }
    case 'popout': { const p=tv('tag-popout-size',30,150,80)/100, a=tv('tag-popout-at',60,90,80)/100;
      m.sc=lerpPts([[0,1],[a-0.42,1],[a-0.28,0.84],[a,1+p*0.75],[1,1+p]],prog); return m; }
    case 'spring': { const s=tv('tag-spring-stretch',20,80,50)/100;
      const w=lerpPts([[0,1-s/2],[0.16,1+s/2],[0.32,1-s/3],[0.48,1+s/5],[0.62,1]],prog), h=lerpPts([[0,1+s],[0.16,1-s/2],[0.32,1+s/3],[0.48,1-s/5],[0.62,1]],prog); m.sc=h; m.sxs=w/Math.max(0.05,h); return m; }
  }
  const known=(typeof window!=='undefined'&&window.LOGO_MOTIONS)?window.LOGO_MOTIONS.items.filter(i=>i.ready).map(i=>i.id):null;
  if(known&&!known.includes(id)){ m.id='rise'; return m; }
  switch(id){
    case 'float': m.rise=2.1*(1-Math.pow(1-prog,1.4)); break;
    case 'zoom-pop': m.sc=prog<.12?.1+1.2*eo(prog/.12):prog<.26?1.3-.3*((prog-.12)/.14):1; break;
    case 'punch': m.sc=prog<.12?1+1.2*(prog/.12):2.2-.9*eo((prog-.12)/.22); m.glow=prog<.2?.8*(1-prog/.2):0; m.rise*=.5; break;
    case 'spin': m.rot=age*360; break; // killfx spin preset: 360 deg/s (was 240 here, the number preview-sim.js copied)
    case 'spin-in': { const k=eo(prog/.35); m.rot=720*(1-k); m.sc=.35+.65*k; break; }
    case 'wobble': m.rot=14*Math.sin(age*Math.PI*2*1.6); break;
    case 'shake': if(prog<.2){ const f=1-prog/.2; m.rot=9*f*Math.sin(age*95); m.dx=.05*f*Math.sin(age*137); } break;
    case 'pulse': m.sc=1+.16*Math.max(0,Math.sin(age*Math.PI*2*2.2)); break;
    case 'tumble': m.rot=-22+age*110; m.sxs=Math.max(.25,Math.abs(Math.cos(age*3.2))); break;
    case 'expand': m.sc=.4+1.4*prog; m.op=Math.max(0,1-Math.pow(prog,1.2)); m.rise*=.6; break; // Grow and fade (needs engine: caps.signMotions)
    case 'shrink-out': m.sc=prog>.55?Math.max(0,1-eo((prog-.55)/.45)):1; break;
    case 'glow-flicker': { const f=Math.sin(age*47)+Math.sin(age*31.3)+Math.sin(age*73.1); m.op=f>1.1?.3:1; m.glow=f<-.8?.7:.15; break; }
    default: m.id='rise';
  }
  return m;
}
function signPulse(on, prog){
  if(!on) return 1;
  const keys=[[0,2],[0.15,2],[0.35,2.7],[0.55,1.8],[0.75,2.5],[1,1.5]]; // killfx SIGN_PULSE, baseline 2, opening steadied as the export (1.7.4 tagglow, host_motion.steady_sign_glow)
  const t=Math.max(0,Math.min(1,prog));
  let g=keys[keys.length-1][1];
  for(let i=1;i<keys.length;i++){ const a=keys[i-1], b=keys[i]; if(t<=b[0]){ const f=(t-a[0])/Math.max(1e-6,b[0]-a[0]); g=a[1]+(b[1]-a[1])*f; break; } }
  return g/2;
}
function frameSVG(P,sign,pv,CAL){
  CAL=CAL||PREVIEW_CALIBRATION;
  const t=pv.idle>0||pv.over?hitDur(P)+1:pv.t, SO=pv.seedOff|0, R=rng(7*977+SO), u=(a,b)=>a+(b-a)*R(); // 1.25.0: SO = per-loop seed offset (0 = the fixed look)
  const smoke=eff(P,'smoke'), flash=see(eff(P,'flash')), spark=see(eff(P,'sparks')), glit=see(eff(P,'glitter'));
  const grad=P['smoke-colour-mode']==='gradient'&&Array.isArray(P['smoke-gradient'])?P['smoke-gradient']:null, shades=!!P['smoke-random-shades'];
  const smokeShape=shapeItem(P['shape-smoke']), sparkShape=shapeItem(P['shape-sparks']);
  let gl=+P['smoke-glow']; if(!isFinite(gl)) gl=1; if(gl>0.4) gl=0.4; const sg=+P['spark-glow'];
  // camera: ped height = pedScreenFractionAtMid × preview height at Mid, scaled by mid/distance
  // 3D scene (place.scene3d): a pinhole camera at the chosen metres; the ped scale and feet come from projecting its feet and head
  const V=viewBox(pv), dMid=CAL.camera.distanceM.mid;
  const fit=P['preview-fit']||null, dist=skyDist(CAL,V,camDist(CAL,pv.distance),skyNeed(P))+(fit?fit.back:0);   // preview-fit: the sim's camera for a hovering shape (hoverGeometry)
  const place=cameraPlace(CAL,V,dist,fit?fit.look:0), cs=place.cs, tx=place.tx, ty=place.ty, s3=!!place.scene3d;
  const toV=(x,y)=>[tx+(x-FEET_X)*cs, ty+(y-FEET_Y)*cs];
  const UPM=PED_H/CAL.ped.heightM, headH=CAL.ped.headFractionOfPed*PED_H; // ped units per metre, head height in ped units
  const A=smokeAlpha(CAL,P['smoke-opacity']);
  const skyTab=typeof document!=='undefined'&&document.body&&document.body.classList.contains('sky-beta-on');
  const day=skyTab||(pv.light||'day')!=='night';
  const SK=(window.MMSceneSky||{})[day?'day':'night']||{}, stops=a=>Array.isArray(a)?a.map(z=>`<stop offset="${z[0]}" stop-color="${z[1]}"/>`).join(''):''; /* rebrand v2: brand/scene-sky.js */
  const o=[`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">${stops(SK.sky)||(day?'<stop offset="0" stop-color="#8ec5f2"/><stop offset=".62" stop-color="#d7ebfb"/><stop offset="1" stop-color="#f4f8fc"/>':'<stop offset="0" stop-color="#0b0a1a"/><stop offset=".62" stop-color="#151228"/><stop offset="1" stop-color="#0a0b12"/>')}</linearGradient>
<linearGradient id="gnd" x1="0" y1="0" x2="0" y2="1">${stops(SK.gnd)||(day?'<stop offset="0" stop-color="#bac2cc"/><stop offset="1" stop-color="#7a828e"/>':'<stop offset="0" stop-color="#11131d"/><stop offset="1" stop-color="#07080d"/>')}</linearGradient>
<radialGradient id="lamp" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffcf8a" stop-opacity="${day?0:.35}"/><stop offset="1" stop-color="#ffcf8a" stop-opacity="0"/></radialGradient>
<radialGradient id="fl" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff"/><stop offset=".25" stop-color="${flash}" stop-opacity=".9"/><stop offset="1" stop-color="${flash}" stop-opacity="0"/></radialGradient>
<radialGradient id="sm" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${smoke}" stop-opacity="${Math.min(1,gl/1.3)}"/><stop offset=".6" stop-color="${smoke}" stop-opacity=".4"/><stop offset="1" stop-color="${smoke}" stop-opacity="0"/></radialGradient>
<radialGradient id="rim" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${smoke}" stop-opacity=".35"/><stop offset="1" stop-color="${smoke}" stop-opacity="0"/></radialGradient>
<radialGradient id="orb" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${spark}" stop-opacity=".9"/><stop offset=".45" stop-color="${spark}" stop-opacity=".35"/><stop offset="1" stop-color="${spark}" stop-opacity="0"/></radialGradient>
<linearGradient id="hood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2b2f3b"/><stop offset=".7" stop-color="#3a3f4d"/><stop offset="1" stop-color="#5a6a8f"/></linearGradient>
<linearGradient id="jean" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1c2438"/><stop offset="1" stop-color="#2e3b5c"/></linearGradient>
<linearGradient id="skin" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a5a40"/><stop offset="1" stop-color="#c08a68"/></linearGradient>
<filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10"/></filter>
<filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${(3*sg).toFixed(1)}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="sg" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${Math.max(.6,6*cs).toFixed(2)}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>`];
  const clearSky=skyTab;
  const cityLight=skyTab?'day':pv.light; // Sky tab: the sky is the Sky tab's own, over a daylight ground with no buildings.
  if(s3) o.push(backdrop3d(place,V,P['preview-rig'])); else { horizonIs(null); camIs(null); o.push(background(cityLight, {clearSky:clearSky})); }
  o.push(`<g transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${cs.toFixed(4)}) translate(${-FEET_X} ${-FEET_Y})">`);
  const hang=+P['timing-hang']/100;
  const eSmoke=P['smoke-on']&&catalogOn(P,t,'sp_smoke')&&!(P['fx-effect']&&P['fx-effect']!=='smoke')&&!(P['wizard-smoke']!=null&&+P['wizard-smoke']<=0)?env(t,.1,.45,1.2*hang,1.2*hang+.45):0;
  // flash strength (0–100 %): scales the burst and the light it throws on the wall and the ground; 0 = none
  const FL=CAL.flash, fStr=cl01((P['flash-strength']==null?100:+P['flash-strength'])/100);
  const FW=motion2D(P), tFl=FW.firework?t-FW.tb:t, flY=FW.firework?hy-FW.h*UPM:hy-6; // Firework: the flash is the bang at the top
  if(FW.lightning&&FW.h>0&&!P['sim-backdrop']){ const top=hy-FW.h*UPM, gameTop=hy-(FW.game||FW.h)*UPM, col=FW.colour||'#FFFFFF', lk=FW.kind||'sparks';
    if(lk==='sparks') o.push(`<polyline data-k="bolt" data-type="sparks" points="${hx},${hy-8} ${hx-8},${((hy+top)/2).toFixed(1)} ${hx+4},${(top+18).toFixed(1)} ${hx},${top.toFixed(1)}" stroke="${col}" stroke-width="3.2" fill="none" stroke-linejoin="round" opacity="0.95"/>`);
    else { const bw=0.13*UPM; o.push(`<rect data-k="bolt" data-type="${lk}" x="${(hx-bw/2).toFixed(1)}" y="${gameTop.toFixed(1)}" width="${bw.toFixed(1)}" height="${(hy-8-gameTop).toFixed(1)}" fill="${col}" opacity="0.95"/>`); } }
  if(FW.firework&&FW.h>0&&!P['sim-backdrop']){ const top=hy-FW.h*UPM, climb=Math.max(0.05,FW.t||0.45), uClimb=Math.max(0,Math.min(1,(t-(FW.delay||0))/climb));
    if(uClimb>0.02){ const yNow=hy-8-(hy-8-top)*uClimb;
      o.push(`<line data-k="fw-trail" data-type="column" x1="${hx.toFixed(1)}" y1="${(hy-8).toFixed(1)}" x2="${hx.toFixed(1)}" y2="${yNow.toFixed(1)}" stroke="${spark}" stroke-width="3.4" stroke-linecap="round" opacity="0.9"/>`);
      const n=Math.max(16, Math.round(FW.h*3)); for(let i=0;i<n;i++){ const f=(i+0.5)/n*uClimb, yy=hy-8-(hy-8-top)*f;
      const fade=uClimb>=1?Math.max(0,1-(t-FW.tb)/0.35):1, al=(0.3+0.65*f)*fade;
      if(al>0.02) o.push(`<circle data-k="fw-trail" cx="${hx.toFixed(1)}" cy="${yy.toFixed(1)}" r="2.4" fill="${spark}" opacity="${al.toFixed(2)}"/>`); } }
    if(t>=(FW.tb||0)){ const fk=FW.kind||'confetti';
      fireworkBurst2D(o,FW,t,UPM,u,Math.min(24,FW.count||12),(x,y,al,i)=>{ if(!(al>0)) return;
        const rules=window.MMSimRules, look=rules&&rules.burstLook?rules.burstLook(P,fk):{hex:'#FFFFFF',pictured:false,src:''};
        if(fk==='sparks') o.push(`<circle data-k="fw-burst" data-type="sparks" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.2" fill="${spark}" opacity="${al.toFixed(2)}"/>`);
        else if(look.pictured) o.push(`<image data-k="fw-burst" data-type="png" href="${look.src}" x="${(x-6).toFixed(1)}" y="${(y-6).toFixed(1)}" width="12" height="12" opacity="${al.toFixed(2)}"/>`);
        else if(fk==='png') o.push(`<rect data-k="fw-burst" data-type="png" x="${(x-6).toFixed(1)}" y="${(y-6).toFixed(1)}" width="12" height="12" fill="${look.hex}" opacity="${al.toFixed(2)}"/>`);
        else if(fk==='confetti') o.push(`<rect data-k="fw-burst" data-type="confetti" x="${(x-6).toFixed(1)}" y="${(y-3).toFixed(1)}" width="12" height="6" fill="${look.hex}" opacity="${al.toFixed(2)}" transform="rotate(${(i*37)%70-35} ${x.toFixed(1)} ${y.toFixed(1)})"/>`);
        else o.push(`<line data-k="fw-burst" data-type="texture" x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x+Math.cos(i)*14).toFixed(1)}" y2="${(y+Math.sin(i)*14).toFixed(1)}" stroke="${look.hex}" stroke-width="2.4" opacity="${al.toFixed(2)}"/>`); }); } }
  const eFlash=fStr>0?Math.max(env(tFl,0,.04,.12,.3),.55*env(tFl,0,.1,.9,1.3)):0; let fI=eFlash*fStr; if(!catalogOn(P,t,'sp_flash')) fI=0;
  if(fI>0&&!FW.firework){ // light splash: behind the ped on the wall, and a pool on the ground at its feet (drawn before the ped)
    o.push(`<radialGradient id="fls" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${mix(flash,'#ffffff',.25)}" stop-opacity="1"/><stop offset=".55" stop-color="${flash}" stop-opacity=".45"/><stop offset="1" stop-color="${flash}" stop-opacity="0"/></radialGradient>`);
    const wr=FL.wallSplashRadiusM*UPM, gr=FL.groundSplashRadiusM*UPM;
    o.push(`<ellipse data-k="splash" cx="${hx}" cy="${(hy-20).toFixed(0)}" rx="${(wr*1.25).toFixed(0)}" ry="${wr.toFixed(0)}" fill="url(#fls)" opacity="${(FL.wallSplashAlpha*fI).toFixed(3)}" style="mix-blend-mode:screen"/>`);
    o.push(`<ellipse data-k="splash" cx="${FEET_X}" cy="${FEET_Y}" rx="${gr.toFixed(0)}" ry="${(gr*(s3?place.flat:.16)).toFixed(0)}" fill="url(#fls)" opacity="${(FL.groundSplashAlpha*fI).toFixed(3)}" style="mix-blend-mode:screen"/>`); }
  o.push(`<circle cx="${hx}" cy="${hy+20}" r="230" fill="url(#rim)" opacity="${Math.min(1,.25*fStr*env(t,0,.1,.3,.7)+Math.min(1,A/.25)*.6*eSmoke).toFixed(2)}"/>`);
  if(!P['preview-ped-hidden']) o.push(s3?PED_NO_SHADOW:PED); // ped preview hook 3b
  // smoke: opacity % -> alpha through the calibration curve (27 % = faint haze)
  if(eSmoke>0&&!FW.firework&&!FW.lightning){ const sz=+P['smoke-size']/100*1.43, drift=+P['timing-drift']/100;
    const life=cl01((t-.1)/(1.2*hang+.35)), RS=rng(4242+SO);
    const pcol=i=>{ let c=grad?gradAt(grad,life*.8+(i/13)*.35-.1):smoke; const j=RS(), k=RS(); if(shades) c=mix(c,j<.5?'#000000':'#ffffff',.08+.25*k); return c; };
    const centre=grad?gradAt(grad,life*.85):smoke;
    if(grad||shades||smokeShape){ o.push(`<radialGradient id="smc" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${centre}" stop-opacity="${Math.min(1,gl/1.3)}"/><stop offset=".6" stop-color="${centre}" stop-opacity=".4"/><stop offset="1" stop-color="${centre}" stop-opacity="0"/></radialGradient>`); }
    for(let i=0;i<14;i++){ const a=u(-2.8,.1), d=u(20,150)*(.6+.4*eSmoke)*(1+.25*drift*ss(.45,2,t)), r=u(40,100)*sz*(.5+.5*eSmoke), opc=u(.55,.95);
      const cx=hx+Math.cos(a)*d*1.2+20, cy=hy+Math.sin(a)*d-10-20*drift*ss(.45,2,t), al=Math.min(1,opc*A*CAL.smoke.puffGain*eSmoke);
      let fill='url(#sm)';
      if(grad||shades||smokeShape){ const c=pcol(i);
        if(smokeShape&&SD.art[smokeShape.id]){ const w=r*1.25; o.push(shapeSym(smokeShape.id,c,'ssm'+i)+`<use href="#ssm${i}" x="${(cx-w/2).toFixed(0)}" y="${(cy-w/2).toFixed(0)}" width="${w.toFixed(0)}" height="${w.toFixed(0)}" opacity="${Math.min(1,al*2.5).toFixed(3)}" transform="rotate(${(i*37%50-25)} ${cx.toFixed(0)} ${cy.toFixed(0)})"/>`); continue; }
        o.push(`<radialGradient id="sm${i}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${c}" stop-opacity="${Math.min(1,gl/1.3)}"/><stop offset=".6" stop-color="${c}" stop-opacity=".4"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`); fill=`url(#sm${i})`; }
      o.push(`<circle data-k="smoke" cx="${cx.toFixed(0)}" cy="${cy.toFixed(0)}" r="${r.toFixed(0)}" fill="${fill}" filter="url(#blur)" opacity="${al.toFixed(3)}"/>`); }
    o.push(`<circle cx="${hx+6}" cy="${hy-4}" r="${(140*sz).toFixed(0)}" fill="${grad||shades||smokeShape?'url(#smc)':'url(#sm)'}" opacity="${Math.min(1,(smokeShape?.4:.8)*A*eSmoke).toFixed(3)}"/>`);
  } else { for(let i=0;i<14*4;i++) R(); }
  fx2D(o,P,t,hx,hy,SO); // test4b: the picked effect (Snow, EMP, Stun gun, Ray, Cash burst, Confetti) is drawn in place of the smoke
  // flash
  if(fI>0) o.push(`<circle data-k="flash" cx="${hx+10}" cy="${flY.toFixed(1)}" r="${(FL.burstRadiusM*UPM*(0.8+0.4*gl/1.3)).toFixed(1)}" fill="url(#fl)" opacity="${fI.toFixed(3)}"/>`);
  // sparks: round glowing orbs burst out radially, slow down (drag) and arc down (gravity × Fall); long Length blends them into streaks
  let iconShape=null;
  if(P['sparks-on']&&catalogOn(P,t,'sp_sparks')&&!FW.firework&&!FW.lightning){
    const MP=motion2D(P), S=CAL.sparks, sparkAmt=P['wizard-spark']!=null?+P['wizard-spark']:(+P['spark-amount']||100), n=MP.firework?5:Math.max(4,Math.round(S.count*(sparkAmt/35))), half=(+P['spark-spread'])*Math.PI/360;
    const lenPct=+P['spark-length'], blend=MP.firework?1:ss(S.orbMaxLengthPct,S.streakFullLengthPct,lenPct);
    const dragN=+P['spark-drag']||1, g=S.gravityMps2*(+P['spark-fall'])*UPM, tau=t-S.startS-(MP.firework?MP.delay:0);
    // The export's launch speed: Speed scales the Throw metres (capped at 4 m), then the drag converts them (motion.js sparkThrow).
    let th=null; try{ th=P.sparkThrowM!=null&&window.MMMotion&&window.MMMotion.sparkThrow?window.MMMotion.sparkThrow(P):null; }catch(e){ th=null; }
    const k=MP.launch||MP.firework?MP.drag:(th?th.k:S.dragPerS*dragN), gL=MP.firework?0:MP.launch?0.4*UPM:MP.float?-0.35*UPM:g;
    const tailS=MP.firework?0.3:S.streakTailS*(lenPct/100)*blend, orbR=S.orbRadiusM*UPM, glowR=S.orbGlowM*UPM*Math.max(.3,sg);
    const stretchShape=sparkShape&&SD.art[sparkShape.id]&&/^sp_sparks/.test(sparkShape.rule||'')?sparkShape:null;
    iconShape=sparkShape&&SD.art[sparkShape.id]&&!stretchShape&&!sparkShape.spritePreset?sparkShape:null; // a Particles type is its own emitter (drawn below), not a glitter swap
    if(stretchShape) o.push(shapeSym(stretchShape.id,mix(spark,'#ffffff',.35),'sspk'));
    if(iconShape){ o.push(shapeSym(iconShape.id,glit,'sgl0')); o.push(shapeSym(iconShape.id,spark,'sgl1')); }
    const core=mix(spark,'#ffffff',.65), ox=hx+4, oy=hy-6, dt=1/60;
    for(let i=0;i<n;i++){
      const spdK=(+P['spark-speed']||100)/100, lifeScale=Math.max(0.5,Math.min(3,(P['spark-duration']==null?150:+P['spark-duration'])/100));
      let a=-Math.PI/2+u(-half,half), v0=th?(th.min+(th.max-th.min)*u(0,1))*UPM:S.speedMps*spdK*UPM*u(.55,1), life=S.lifeS*u(.75,1.1)*lifeScale; const hr=u(.8,1.25);
      if(MP.firework){ a=-Math.PI/2+u(-.02,.02); v0=MP.speed*UPM; life=MP.t; }
      else if(MP.launch){ a=-Math.PI/2+u(-MP.half,MP.half); v0=MP.speed*UPM; life=MP.speed>0?MP.h/MP.speed:life; }
      else if(MP.float){ a=-Math.PI/2+u(-.2,.2); v0=Math.min(12,MP.h/(S.lifeS*1.6)*MP.drift)*UPM; life*=1.6; }
      const gY=FEET_Y-u(0,10), rFly=orbR*hr*(1-.45*blend); // ground contact line for this orb (at or just behind the feet, never below them)
      if(tau<=0||tau>=life) continue;
      let x=ox,y=oy,vx=Math.cos(a)*v0,vy=Math.sin(a)*v0, tt=0, land=-1; const pts=[[x,y,0]];
      while(tt<tau-1e-6){ const h=Math.min(dt,tau-tt);
        if(land>=0){ tt+=h; continue; }
        vx=vx-vx*k*h; vy=vy+gL*h-vy*k*h; x+=vx*h; y+=vy*h; tt+=h;
        if(S.groundStop&&y+rFly>=gY&&vy>0){ y=gY-rFly; land=tt; } pts.push([x,y,tt]); }
      if(land>=0) pts.push([x,y,tau]);
      const sinceLand=land>=0?tau-land:-1, gF=land>=0?1-ss(0,Math.max(.01,S.groundFadeS),sinceLand):1; // ground fade
      const fadeLife=1-ss(life*.6,life,tau), fade=fadeLife*gF;
      const burstLife=1+.5*(1-ss(0,.2,tau)), burst=burstLife*(land>=0?1+(S.groundGlow-1)*(1-ss(0,S.groundFadeS,sinceLand)):1);
      const sq=land>=0?S.groundSquash+(1-S.groundSquash)*(1-ss(0,.04,sinceLand)):1; // squashes flat within 40 ms of contact
      // Core radius depends on Length and age only. Throw distance moves the orb; it does not resize it or drop it from the frame.
      const rc=orbR*hr*burstLife*(1-.45*blend);
      if(fade>0&&blend>.02){ const tail=pts.filter(p=>p[2]>=tau-tailS); if(tail.length>1){ const p0=tail[0];
        o.push(`<linearGradient id="sp${i}" gradientUnits="userSpaceOnUse" x1="${p0[0].toFixed(1)}" y1="${p0[1].toFixed(1)}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"><stop offset="0" stop-color="${spark}" stop-opacity="0"/><stop offset=".7" stop-color="${spark}" stop-opacity=".75"/><stop offset="1" stop-color="#fff"/></linearGradient>`);
        o.push(`<polyline data-k="streak" points="${tail.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ')}" stroke="url(#sp${i})" stroke-width="${(orbR*1.1*hr).toFixed(1)}" fill="none" stroke-linecap="round" opacity="${(fade*blend).toFixed(2)}"/>`); } }
      if(stretchShape){ if(fade<=0) continue; const deg=Math.atan2(vy,vx)*180/Math.PI+90, sw=orbR*hr*5, sh=sw*1.7;
        o.push(`<use href="#sspk" x="${(x-sw/2).toFixed(1)}" y="${(y-sh/2).toFixed(1)}" width="${sw.toFixed(1)}" height="${sh.toFixed(1)}" preserveAspectRatio="none" transform="rotate(${deg.toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})" opacity="${fade.toFixed(2)}"/>`); continue; }
      if(land>=0&&fade>0){ // landed: glow squashes on the ground line; the core circle keeps its size
        const gr=glowR*hr*burst, yb=y+rFly;
        o.push(`<ellipse cx="${x.toFixed(1)}" cy="${(yb-gr*sq).toFixed(1)}" rx="${(gr*Math.min(1.6,1/sq)).toFixed(1)}" ry="${(gr*sq).toFixed(1)}" fill="url(#orb)" opacity="${(fade*Math.min(1,.55+.35*sg)).toFixed(2)}"/>`); }
      else if(fade>0) o.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(glowR*hr*burst).toFixed(1)}" fill="url(#orb)" opacity="${(fade*Math.min(1,.55+.35*sg)).toFixed(2)}"/>`);
      o.push(`<circle data-k="orb" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rc.toFixed(1)}" fill="${core}" opacity="${fade.toFixed(2)}"/>`);
    }
  }
  const pngKind=String(P['glitter-kind']||P['glitter-layer']||'')==='png';
  const glitterOn=pngKind?true:(P['glitter-amount']==null?100:+P['glitter-amount'])>0;
  const url=s=>/^(data:|blob:|https?:|file:)/i.test(String(s||''))?String(s):'';
  const fileSrc=value=>{ if(!value) return ''; if(typeof value==='object') return url(value.url)||url(value.path); return url(value); };
  const pngSrc=pngKind?(fileSrc(P['particle-png'])||fileSrc(P['glitter-png'])):'';
  // test4c: the Glitter switch. OFF = none; with a PNG, glitter draws beside it only when the switch was turned back ON.
  const gSw=P['glitter-on'], drawGlitter=gSw===false?false:(pngKind?gSw===true:glitterOn);
  if(pngKind&&pngSrc){
    // Same count and size band as the export (picture-rules.js). Amount is the count only; size variety spreads sizes.
    const PIC=window.MMPicture;
    const n=PIC?PIC.count(P):8;
    const band=PIC?PIC.band(P):[0.255,0.345];
    const eG=env(t,.05,.15,1.3,1.8);
    const href=String(pngSrc).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
    if(FW.firework){ /* the shell block above draws this burst */ }
    else if(!FW.lightning) for(let i=0;i<n;i++){ const a=u(0,2*Math.PI), d=u(16,64), w=u(band[0],band[1])*UPM;
      if(eG<=0) continue;
      const ML=motion2D(P), lift=ML.launch?ML.h*UPM*ss(.05,1.2,t):ML.float?ML.h*UPM*ss(.05,2,t):0;
      const gx=hx+Math.cos(a)*d, gy=hy-16+Math.sin(a)*d*0.75-lift;
      o.push(`<image data-k="picture" href="${href}" x="${(gx-w/2).toFixed(1)}" y="${(gy-w/2).toFixed(1)}" width="${w.toFixed(1)}" height="${w.toFixed(1)}" opacity="${Math.min(1,eG).toFixed(2)}"/>`); }
  }
  if(drawGlitter&&!FW.lightning){
    // Stock glitter only. My picture does not draw this glow; Amount counts the PNG copies.
    const gAmt=pngKind?100:(P['glitter-amount']==null?100:+P['glitter-amount']);
    const ng=Math.round(34*(gAmt/100)), gs=pngKind?1:+P['glitter-size']/100, eG=env(t,.1,.35,1.3,1.9);
    let pOp=pngKind?100:+P['particle-opacity']; if(!(pOp>0)) pOp=100; if(pOp>1) pOp/=100; pOp=Math.max(0.4,Math.min(1,pOp));
    const pSpd=pngKind?1:Math.max(0.2,+P['particle-speed']||1), pSpin=pngKind?0:(P['particle-spin']==null?0:+P['particle-spin']);
    const gRaw=pngKind?1:(P['particle-gravity']==null?1:+P['particle-gravity']);
    const grav=pngKind?1:(P['particle-motion']==='float'?-1:1)*gRaw;
    const fan=pngKind?1:Math.max(20,Math.min(360,+P['particle-spread']||140))/360;
    const cs=(window.MM_CONTROLS||{})['particle-size']||{min:0.1,max:0.8,default:0.3};
    const pSize=pngKind?1:Math.max(cs.min,Math.min(cs.max,+P['particle-size']||cs.default))/0.55; // glitter template drawn at 0.55 m (glitter_png.TEMPLATE_SIZE_M)
    if(FW.firework){ /* the shell block above draws this burst */ }
    else for(let i=0;i<ng;i++){ const a=u(0,2*Math.PI), d=u(30,190)*fan, r=u(.8,2)*gs*pSize, op=u(.5,1)*pOp, pick=R()<.5, c=pick?(pngKind?spark:glit):spark;
      if(eG<=0) continue;
      const ML=motion2D(P), lift=ML.launch?ML.h*UPM*ss(.05,1.2,t):ML.float?ML.h*UPM*ss(.05,2,t):0;
      const gx=hx+Math.cos(a)*d*1.1*pSpd, gy=hy-20+Math.sin(a)*d*.8+(ML.launch||ML.float?0:grav*46*ss(.15,1.6,t)*pSpd)-lift;
      const rot=((i*53)%80-40)+t*pSpin*(i%3-1);
      if(iconShape){ if(i%2) continue; const w=(9+r*7)*1.2; o.push(`<use href="#sgl${pick?0:1}" x="${(gx-w/2).toFixed(1)}" y="${(gy-w/2).toFixed(1)}" width="${w.toFixed(1)}" height="${w.toFixed(1)}" transform="rotate(${rot.toFixed(0)} ${gx.toFixed(1)} ${gy.toFixed(1)})" opacity="${(Math.min(1,op+.2)*eG).toFixed(2)}" filter="url(#glow)"/>`); }
      else { const rr=Math.max(1.2,r), spin=pSpin?` transform="rotate(${rot.toFixed(0)} ${gx.toFixed(0)} ${gy.toFixed(0)})"`:'';
        o.push(`<g opacity="${(Math.min(1,op)*eG).toFixed(2)}"${spin}><circle data-k="glitter" cx="${gx.toFixed(0)}" cy="${gy.toFixed(0)}" r="${rr.toFixed(1)}" fill="${c}"/>${pSpin?`<line x1="${gx.toFixed(0)}" y1="${gy.toFixed(0)}" x2="${(gx+rr).toFixed(0)}" y2="${gy.toFixed(0)}" stroke="#fff" stroke-width="1.2"/>`:''}</g>`); } }
  }
  // Particles type (ui-kit-spark-type.patch): the engine ADDS one emitter on kills (extra-sprite slot); hit sparks above stay. Engine values (gta 2026-10-23 12:49 AM PT):
  // one-shot on the kill, 12-20 per kill (24 max), falls with gravity, NO spin. Coin ~0.4 m, glow 2.5 fading to 1.5. Bill ~0.5-0.6 m, slower, life ~2.5 s, falls
  // flat-facing. Confetti per TECHNIQUE-confetti-bubbles-visibility.md (0.5-0.6 m, 16-24, random direction, speed 0.5, fall, ~2 s). All 4 textures are 128 with colour baked in (white tint).
  // Far distance: the engine's size boost (LOD sizeScalar 350) keeps them readable, approximated here as x(distance / mid).
  const particlesOn=P['particles-on']!==false;
  const XSP=particlesOn&&Array.isArray(P['extra-sprite'])?P['extra-sprite']:[];
  const pngLive=XSP.some(sp=>sp&&sp.file&&(sp.file.url||sp.file.url128));
  const PT=particlesOn&&!pngLive?particleOf(P):null;
  if(PT){ const kind=PT.item.id, x=PT.x, spp=PT.item.spritePreset||{}, n=Math.min(24,Math.max(1,Math.round(+x.count||spp.count||16))), sizeM=+x.size_m||spp.size_m||.5;
    const lr=String(P['extra-sprite-life']||spp.life||'1.8-2.2').split('-').map(Number), spd=+P['extra-sprite-speed']||spp.speed||.5;
    const gM=P['extra-sprite-gravity']==='none'?0:P['extra-sprite-gravity']==='float'?-.4:kind==='cash'?.45:1.0, g=gM*UPM; // m/s^2 -> ped units
    const boost=Math.max(1,dist/dMid), RP=rng(9001+SO), up=(a,b)=>a+(b-a)*RP(), tau=t-CAL.sparks.startS;
    const tint=P['extra-sprite-tint']||spp.tint||'#FFFFFF', tint2=P['extra-sprite-tint-range']?(P['extra-sprite-tint2']||tint):tint;
    if(kind==='confetti'){ o.push(shapeSym('confetti',tint,'ptc0')); o.push(shapeSym('confetti',tint2,'ptc1')); } else o.push((PT.design&&designSym(PT.design,'ptc0'))||shapeSym(kind,'#FFFFFF','ptc0'));
    if(kind==='coins') o.push(`<radialGradient id="ptglow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFE27A" stop-opacity=".9"/><stop offset="1" stop-color="#FFC21A" stop-opacity="0"/></radialGradient>`);
    const TD=((lr[0]||0)+(lr[1]||lr[0]||0))/2; let pTh=null; try{ pTh=P.pictureThrowM!=null&&window.MMMotion?window.MMMotion.speeds('pictures',+P.pictureThrowM||window.MMMotion.map().groups.pictures.defaultM,{life:TD||null}):null; }catch(e){ pTh=null; }
    for(let i=0;i<n;i++){ const a=up(0,2*Math.PI), v0=pTh?(pTh.min+(pTh.max-pTh.min)*up(0,1))*UPM:spd*UPM*up(.6,1.4)*(kind==='cash'?.7:1), life=Math.max(.3,up(lr[0],lr[1]||lr[0])), w=sizeM*UPM*boost*up(.88,1.12);
      const rot=kind==='confetti'?up(-70,70):0, pick=RP()<.5, ph=up(0,6.28);
      if(tau<=0||tau>=life) continue;
      const vx=Math.cos(a)*v0, vy=Math.sin(a)*v0*(kind==='cash'?.6:1)-.25*v0;
      const tr=pTh&&pTh.k>0?(1-Math.exp(-pTh.k*tau))/pTh.k:tau; // drag: coasts about D metres, then stops
      const px=hx+4+vx*tr+(kind==='cash'?Math.sin(tau*2.2+ph)*.06*UPM:0), py=Math.min(hy-6+vy*tr+.5*g*tau*tau,FEET_Y-w*.35);
      const fade=(1-ss(life*.7,life,tau))*ss(0,.06,tau); if(fade<=.01) continue;
      if(kind==='coins'){ const em=2.5-1.0*cl01(tau/life); o.push(`<circle data-k="ptglow" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${(w*.75).toFixed(1)}" fill="url(#ptglow)" opacity="${(fade*em/2.5*.7).toFixed(2)}"/>`); }
      o.push(`<use data-k="ptype" data-type="${kind}"${PT.design?` data-design="${PT.design}"`:''} href="#ptc${kind==='confetti'&&pick?1:0}" x="${(px-w/2).toFixed(1)}" y="${(py-w/2).toFixed(1)}" width="${w.toFixed(1)}" height="${w.toFixed(1)}"${rot?` transform="rotate(${rot.toFixed(0)} ${px.toFixed(1)} ${py.toFixed(1)})"`:''} opacity="${fade.toFixed(2)}"/>`); } }
  // add-on pack look (e.g. Chrome Skulls): its own camera-facing, normal-alpha rule; random atlas frame per particle, white tint (colour is baked in)
  const ASP=P['addon-look']&&typeof window!=='undefined'&&window.ADDON_SPRITES&&window.ADDON_SPRITES[P['addon-look']];
  // add-on look always shoots out like sparks (in-game proven, pack 16); Particle PNGs direction (extra-sprite-dir) is below
  if(ASP){ const DIR='sparks', eA=DIR==='up'?env(t,.12,.45,1.6,2.0):env(t,.08,.3,1.45,1.95), tt=ss(.08,1.9,t), R=rng(4242+SO), u=(a,b)=>a+(b-a)*R();
    for(let i=0;i<16;i++){ const a=u(0,2*Math.PI), d=u(30,175), fr=ASP[Math.floor(R()*ASP.length)%ASP.length], w=u(22,32)*(i<3?1.6:1), r0=u(-30,30), sx=u(-1,1), sp=u(.6,1.4);
      if(eA<=0) continue;
      let gx,gy,rot=r0;
      if(DIR==='random'){ const k=1-Math.pow(1-ss(.06,1.2,t),2); gx=hx+Math.cos(a)*d*1.2*(.15+.85*k); gy=hy-24+Math.sin(a)*d*1.05*(.15+.85*k); rot=r0+t*140*sx; }
      else if(DIR==='up'){ const k=ss(.1,2.0,t); gx=hx+sx*45+Math.sin(t*2.2+i)*10*k+sx*22*k; gy=hy-10-k*u(70,170)*sp; rot=r0*.5+Math.sin(t*1.7+i)*12; }
      else { gx=hx+Math.cos(a)*d*1.15*(.35+.65*tt); gy=hy-24+Math.sin(a)*d*.8*(.35+.65*tt)+38*tt*tt; }
      o.push(`<image data-k="addon" href="${fr}" x="${(gx-w/2).toFixed(1)}" y="${(gy-w/2).toFixed(1)}" width="${w.toFixed(1)}" height="${w.toFixed(1)}" transform="rotate(${rot.toFixed(0)} ${gx.toFixed(1)} ${gy.toFixed(1)})" opacity="${Math.min(1,eA*1.3).toFixed(2)}"/>`); } }
  // Particle PNGs (gta final contract; table in sprite-fields.js). Per picture: extra-sprite {name,file,count,size_m}. Shared by all pictures:
  // extra-sprite-dir sparks = outward along spark paths (eases out) | random = even burst every way (speed ignored) | up = slow rise, slight drift;
  // -speed 0.1-3 x; -spread size variation +-; -life "MIN-MAX" s (each particle picks one); -gravity none|fall|float; -tint multiplies the PNG;
  // -opacity; -fade-in = share of life to fade in; -fade-out = share of life where the fade starts (0 = fades over the whole life); -tex 128|256.
  const xd=P['extra-sprite-dir']||'sparks', xspd=+P['extra-sprite-speed']||1, xvar=+P['extra-sprite-spread']||0;
  // Same metres/second² the pack writes: fall about 3 (killfx −4..−2), float about 0.55 (killfx +0.3..+0.8). Screen Y grows downward.
  const gMul=Math.max(0,Math.min(2,+(P['particle-gravity']==null?1:P['particle-gravity'])));
  const gMps=P['extra-sprite-gravity']==='float'?-0.55:(P['extra-sprite-gravity']==='none'?0:3);
  const xgrav=0.5*gMps*(P['extra-sprite-gravity']==='none'?0:(gMul||1))*UPM;
  const xlife=String(P['extra-sprite-life']||'1.5-2').split('-').map(Number), xop=Math.max(0,Math.min(1,+(P['extra-sprite-opacity']??1))), xfi=+P['extra-sprite-fade-in']||0, xfo=+P['extra-sprite-fade-out']||0;
  const xaxis=P['extra-sprite-spin']||'none', xspin=xaxis!=='none', xsps=+P['extra-sprite-spin-speed']||180; // spin: flat = in-screen rotate, turntable = x squash |cos|, flip = y squash |cos| (no mirroring)
  const xtint=String(P['particle-tint-on']? (P['particle-tint']||P['extra-sprite-tint']||'#FFFFFF') : '#FFFFFF').toUpperCase(), xtex=+P['extra-sprite-tex']||128; // size in metres x UPM. Tint off keeps the PNG.
  let xfilt='';
  const baked=XSP.some(sp=>sp&&sp.file&&String(sp.file.url||'').indexOf('data:')===0);
  if(XSP.length&&P['particle-tint-on']&&!baked&&xtint!=='#FFFFFF'&&xtint!=='#000000'){ const c=[1,3,5].map(k=>(parseInt(xtint.substr(k,2),16)/255).toFixed(3)); o.push(`<filter id="xst" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${c[0]} 0 0 0 0 0 ${c[1]} 0 0 0 0 0 ${c[2]} 0 0 0 0 0 1 0"/></filter>`); xfilt=` filter="url(#xst)"`; }
  XSP.forEach((sp,si)=>{ if(!sp||!sp.file||!(sp.file.url||sp.file.url128)) return;
    const url=xtex===128&&sp.file.url128?sp.file.url128:sp.file.url, id='xsimg'+si, R=rng(777+si*101+SO), u=(a,b)=>a+(b-a)*R();
    o.push(`<defs><image id="${id}" href="${url}" x="-0.5" y="-0.5" width="1" height="1"/></defs>`);
    const n=Math.round(+sp.count||0), base=UPM*(+sp.size_m||0.3);
    for(let i=0;i<n;i++){ const a=u(0,2*Math.PI), d0=u(40,180), w=base*Math.max(.05,1+xvar*u(-1,1)), r0=u(-180,180), sx=u(-1,1), t0=xd==='up'?.1+u(0,.35):.08+u(0,.08), L=Math.max(.2,u(xlife[0],xlife[1]));
      const lifeMean=((+xlife[0]||0)+(+xlife[1]||+xlife[0]||0))/2;
      let xTh=null; try{ xTh=P.pictureThrowM!=null&&window.MMMotion&&xd!=='up'?window.MMMotion.speeds('pictures',+P.pictureThrowM||window.MMMotion.map().groups.pictures.defaultM,{life:lifeMean||null}):null; }catch(e){ xTh=null; }
      const d=xTh&&xTh.k>0?((xTh.min+(xTh.max-xTh.min)*u(0,1))/xTh.k)*(1-Math.exp(-xTh.k*Math.min(Math.max(t-t0,0),L)))*UPM:d0;
      const age=t-t0; if(age<0||age>L) continue;
      const kL=age/L, fin=xfi>0?Math.min(1,kL/xfi):Math.min(1,age/.06), fout=xfo>0?(kL>xfo?(1-kL)/(1-xfo):1):(1-kL), alpha=xop*fin*Math.max(0,fout); if(alpha<=0.01) continue;
      let gx,gy;
      const fan=+P['particle-spread'];
      const spray=P['particle-spray']||'exit';
      const useCone=(P['particle-kind']!=null||P['particle-category']!=null)&&isFinite(fan)&&fan>0;
      // Side view: the shot travels left to right. Exit continues right, Back returns left.
      // Burst is a circle. In the pack, Exit is up and Back is down; this drawing follows the shot.
      if(useCone){ const spread=Math.max(20,Math.min(360,fan)), span=(spread-20)/340, full=Math.min(spread,160);
        const born=(0.05+(2.5-0.05)*span)*UPM*u(.35,1);
        const reach=(xTh?d:d0*Math.min(1,age*xspd))*(spray==='burst'?(0.35+0.65*span):1)+born;
        const aim=spray==='back'?Math.PI:spray==='burst'?a:0;
        const ang=spray==='burst'?aim:aim+(u(0,1)-0.5)*full*Math.PI/180;
        gx=hx+Math.cos(ang)*reach; gy=hy-24+Math.sin(ang)*reach*0.85; }
      else if(xTh){ gx=hx+Math.cos(a)*d; gy=hy-24+Math.sin(a)*d*0.85; }
      else if(xd==='random'){ const k=1-Math.pow(1-Math.min(1,age/.7),2); gx=hx+Math.cos(a)*d*1.15*k; gy=hy-24+Math.sin(a)*d*1.0*k; }
      else if(xd==='up'){ gx=hx+sx*40+sx*20*age+Math.sin(age*2.4+i)*8; gy=hy-10-age*85*xspd*u(.7,1.3); }
      else { const k=1-Math.pow(1-Math.min(1,age*xspd/1.1),3), aa=-Math.PI/2+(a-Math.PI)*.8; gx=hx+Math.cos(aa)*d*1.2*k; gy=hy-24+Math.sin(aa)*d*.85*k; }
      gy+=xgrav*age*age;
      const sg=R()<.5?-1:1, ang=xspin?sg*xsps*age:0; let rot=r0, kx=1, ky=1;
      if(xspin){ if(xaxis==='turntable') kx=Math.max(.04,Math.abs(Math.cos(ang*Math.PI/180))); else if(xaxis==='flip') ky=Math.max(.04,Math.abs(Math.cos(ang*Math.PI/180))); else rot=r0+ang; }
      o.push(`<use data-k="xsp" data-si="${si}" href="#${id}" transform="translate(${gx.toFixed(1)} ${gy.toFixed(1)}) rotate(${rot.toFixed(0)}) scale(${(w*kx).toFixed(2)} ${(w*ky).toFixed(2)})" opacity="${alpha.toFixed(2)}"${xfilt}/>`); }
  });
  const C=catalogOf(P);
  if(C&&C.art&&catalogOn(P,t,C.art.emitter)){
    const src=String(P['fx-preset-art']||C.art.src||'');
    if(src){ const safe=src.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
      const aspect=C.art.aspect||[1,1], head=hy-HEAD_TOP, ih=head*(C.art.zoom||1), iw=ih*(aspect[0]/aspect[1]);
      o.push(`<image data-k="fx-preset" href="${safe}" x="${(hx-iw/2).toFixed(1)}" y="${(hy-head*0.15-ih*0.5).toFixed(1)}" width="${iw.toFixed(1)}" height="${ih.toFixed(1)}" preserveAspectRatio="xMidYMid meet"/>`); }
  }
  o.push('</g>');
  // sign: appears above the head, rises (eases out), visible ~1 s, size = sizeRelHead × head height × grow × Logo size
  const SG=CAL.sign, a0=SG.startS, vis=SG.visibleS, eSign=env(t,a0,a0+SG.fadeInS,a0+vis-SG.fadeOutS,a0+vis);
  const grow=P['sign-size']!=='same'?(SG.growWithDistance[pv.distance==='vfar'?'far':pv.distance]||1):SG.sameSize;
  const sign100=SG.sizeRelHead*headH*grow*cs; // viewBox units at Logo size 100 %
  o.push(`<g id="calib" data-cs="${cs.toFixed(5)}" data-ped-h="${(PED_H*cs).toFixed(2)}" data-head-h="${(headH*cs).toFixed(3)}" data-vh="${V.h.toFixed(2)}" data-sign100="${sign100.toFixed(3)}" data-ground="${FEET_Y}" data-scene="${s3?'3d':'classic'}" data-dist="${dist.toFixed(3)}" data-feet-x="${tx.toFixed(2)}" data-feet-y="${ty.toFixed(2)}" data-esign="${eSign.toFixed(3)}"></g>`);
  if(eSign>0&&P['sign-on']!==false&&sign&&(sign.rawUrl||sign.cutoutUrl)){ // 1.2.5: Sign step off / Tracers only = no sign
    const ls=Math.min(2,Math.max(.5,(+P['sign-scale']||100)/100)); // Logo size (sign-scale) multiplies on top of grow/same
    const sPed=SG.sizeRelHead*headH*grow*ls, prog=cl01((t-a0)/vis), LM=logoMotion(P['tag-move']&&P['tag-move']!=='none'?P['tag-move']:(P['sign-motion']||'rise'),prog,Math.max(0,t-a0),P), rise=Math.max(0,Math.min(2,(P['timing-rise']==null?100:+P['timing-rise']||0)/100))*SG.riseHeads*headH*LM.rise;
    const pulse=signPulse(!!P['timing-pulse'], prog);
    const [cx,cy]=toV(hx-10,HEAD_TOP-SG.startAboveHeadHeads*headH-sPed/2-rise), s=sPed*cs;
    const cut=(sign.bgRemoved||sign.source==='text')&&sign.cutoutUrl, url=cut?sign.cutoutUrl:sign.rawUrl;
    // keep the whole sign in view (padPx on screen) at any Logo size, distance and rise: lower the anchor / limit the rise, never shrink
    // (clamps the visible part of the sign, measured from its alpha, so transparent margins don't push it down)
    const pad=SG.padPx/V.k, cb=contentBox(url);
    const fit=(p,lo,hi)=>hi<lo?(lo+hi)/2:Math.min(hi,Math.max(lo,p));
    const sx=fit(cx-s/2,V.x+pad-cb[0]*s,V.x+V.w-pad-cb[2]*s), sy=fit(cy-s/2,V.y+pad-cb[1]*s,V.y+V.h-pad-cb[3]*s);
    const X=sx.toFixed(2), Y=sy.toFixed(2), S_=s.toFixed(2);
    const mx=sx+s/2+LM.dx*s, my=sy+s/2;
    // Logo spin (gta FINAL): only for motions spin / spin-in / tumble. spin: flat = rot speed·age (replaces 240°/s); turntable / flip = width / height |cos| squash (simulated, no back face).
    // spin-in / tumble (flat only): their rotation rates scale by speed/360.
    const mot=LM.id, ssp=['spin','spin-in','tumble'].includes(mot)?(P['sign-spin']||'flat'):'none', sspd=+P['sign-spin-speed']||360, sage=Math.max(0,t-a0); let sys=1;
    if(mot==='spin'){ const ang=sspd*sage; if(ssp==='turntable'){ LM.rot=0; LM.sxs=Math.max(.04,Math.abs(Math.cos(ang*Math.PI/180))); } else if(ssp==='flip'){ LM.rot=0; sys=Math.max(.04,Math.abs(Math.cos(ang*Math.PI/180))); } else LM.rot=ang; }
    else if(ssp!=='none') LM.rot*=sspd/360;
    o.push(`<g data-k="logo" data-motion="${LM.id}" data-lm="${[LM.sc,LM.sxs,LM.rot,LM.op,LM.rise].map(v=>(+v).toFixed(3)).join(' ')}" transform="translate(${mx.toFixed(2)} ${my.toFixed(2)}) rotate(${LM.rot.toFixed(1)}) scale(${(LM.sc*LM.sxs).toFixed(3)} ${(LM.sc*sys).toFixed(3)}) translate(${(-sx-s/2).toFixed(2)} ${(-sy-s/2).toFixed(2)})" data-spin="${ssp}">`);
    o.push(`<image href="${url}" x="${X}" y="${Y}" width="${S_}" height="${S_}" filter="url(#sg)" data-cb="${cb.map(v=>v.toFixed(4)).join(' ')}" opacity="${(eSign*LM.op).toFixed(2)}" preserveAspectRatio="xMidYMid meet"/>`);
    if(pulse>1.04) o.push(`<image data-k="pulse" href="${url}" x="${X}" y="${Y}" width="${S_}" height="${S_}" opacity="${Math.min(0.85,(pulse-1)*0.9*eSign*LM.op).toFixed(2)}" style="mix-blend-mode:screen"/>`);
    if(LM.glow>0.01) o.push(`<image href="${url}" x="${X}" y="${Y}" width="${S_}" height="${S_}" opacity="${Math.min(1,LM.glow*eSign).toFixed(2)}" filter="url(#sg)" style="mix-blend-mode:screen"/>`);
    o.push('</g>');
  }
  o.push('</svg>');
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(o.join(''));
}

window.ModMakerPreview=function(opts){
  opts=opts||{};
  if(opts.freeze==null&&typeof location!=='undefined'){ const fm=/[?&]freeze=([\d.]+)/.exec(location.search); if(fm) opts.freeze=+fm[1]; }
  const pv={playing:true,loop:true,gap:0,speed:1,distance:'mid',light:'day',t:opts.freeze!=null?opts.freeze:0,hit:opts.hit||1,idle:0,dirty:true,seedOff:0};
  const FREEZE=opts.freeze!=null?opts.freeze:null; let timer=null, last=performance.now();
  let seedMode=window.ModMakerPreview.seedMode(opts.seedMode,FREEZE); // 1.25.0: 'random' = a new seed every loop (live default) | 'fixed' = the same look every loop (QA, exports, screenshots, freeze)
  const nextHit=()=>{ pv.hit++; pv.seedOff=seedMode==='random'?window.ModMakerPreview.newSeed():0; };
  let CAL=mergeCalibration(PREVIEW_CALIBRATION,opts.calibration||null); // host overrides (getAppState().previewCalibration)
  const measure=()=>{ const st=opts.getStage?opts.getStage():document.getElementById('preview-stage'); const r=st&&st.getBoundingClientRect();
    if(r&&r.width>0&&r.height>0&&(Math.abs(r.width-pv.stageW)>.5||Math.abs(r.width/r.height-pv.aspect)>.001)){ pv.stageW=r.width; pv.aspect=r.width/r.height; pv.dirty=true; } };
  pv.stageW=0; pv.aspect=0; LIVE.add(pv); window.addEventListener('resize',()=>{ measure(); });
  const send=()=>{ measure(); pv.dirty=false; const D=hitDur(opts.getParams()||{}); try{ opts.onFrame(frameSVG(opts.getParams()||{},opts.getSign(),pv,CAL),{t:Math.min(pv.t,D),duration:D,hit:pv.hit,playing:pv.playing,label:opts.label}); }catch(e){ console.warn('[ModMaker preview]',e); } };
  const tick=()=>{
    const now=performance.now(), dt=Math.min(.1,(now-last)/1000); last=now;
    if(FREEZE!=null&&pv.playing){ if(pv.t!==FREEZE||pv.idle){ pv.t=FREEZE; pv.idle=0; pv.dirty=true; } }
    else if(pv.playing){
      // 1.2.4 (m2): the gap between loops shows one still frame (t = end + 1 s, same seed), so it is drawn once, not every 66 ms.
      if(pv.idle>0){ pv.idle-=dt*pv.speed; if(pv.idle<=0){ pv.idle=0; pv.t=0; nextHit(); pv.dirty=true; } else if(!pv.gapDrawn){ pv.gapDrawn=true; pv.dirty=true; } }
      else { const D=hitDur(opts.getParams()||{}); pv.t+=dt*pv.speed; if(pv.t>=D){ pv.t=D; if(pv.loop){ pv.idle=pv.gap; pv.gapDrawn=false; } else { pv.playing=false; pv.over=true; } } pv.dirty=true; }
    }
    if(pv.dirty) send();
  };
  const startOver=()=>{ pv.t=0; pv.idle=0; pv.over=false; pv.playing=true; nextHit(); };   // 1.8.8: Play / Loop on after the end (as in preview-sim.js)
  // No timer while the preview is not on screen. It picks up where it was when shown again.
  let wanted=false;
  const run=()=>{ if(!timer){ last=performance.now(); timer=setInterval(tickShown,66); } };
  const halt=()=>{ if(timer){ clearInterval(timer); timer=null; } };
  const hidden=()=>under||(window.ModMakerPreview.covered?window.ModMakerPreview.covered():false);
  const tickShown=()=>{ if(hidden()){ halt(); return; } tick(); };
  if(window.ModMakerPreview.watchIdle) window.ModMakerPreview.watchIdle(covered=>{ if(covered) halt(); else if(wanted){ pv.dirty=true; run(); } });
  return {
    start(){ wanted=true; if(!hidden()) run(); },
    stop(){ wanted=false; halt(); },
    running(){ return !!timer; },
    dirty(){ pv.dirty=true; },
    setCalibration(over){ CAL=mergeCalibration(PREVIEW_CALIBRATION,over||null); pv.dirty=true; return {ok:true}; },
    calibration(){ return JSON.parse(JSON.stringify(CAL)); },
    state(){ return {playing:pv.playing,loop:pv.loop,gap:pv.gap,speed:pv.speed,distance:pv.distance,hit:pv.hit,seedMode,seed:pv.seedOff,scene:S3.on?'3d':'classic',sky:S3.sky,camHeight:S3.ch,fov:S3.vfov}; },
    set(name,value){
      if(name==='preview-seed'){ seedMode=value==='fixed'?'fixed':'random'; if(seedMode==='fixed') pv.seedOff=0; pv.dirty=true; return {ok:true}; }
      if(name==='preview-playing'){ if(value&&!pv.playing&&FREEZE==null&&!(pv.idle>0)&&(pv.over||pv.t>=hitDur(opts.getParams()||{})-1e-6)) startOver(); else pv.playing=!!value; }
      else if(name==='preview-loop'){ pv.loop=!!value; if(pv.loop&&pv.over&&FREEZE==null) startOver(); }
      else if(name==='preview-gap') pv.gap=+value;
      else if(name==='preview-speed') pv.speed=+value;
      else if(name==='preview-distance') pv.distance=value;
      else if(name==='preview-light') pv.light=value==='night'?'night':'day';
      else if(name==='preview-scene'||name==='preview-sky'||name==='preview-cam-height'||name==='preview-fov') return setScene(name,value);
      else if(name==='preview-time'){ pv.t=Math.max(0,Math.min(hitDur(opts.getParams()||{}),+value)); pv.idle=0; pv.playing=false; pv.over=false; }
      else return {ok:false,error:'Unknown preview setting '+name};
      pv.dirty=true; return {ok:true}; },
    replay(){ pv.t=FREEZE!=null?FREEZE:0; pv.idle=0; pv.over=false; pv.playing=true; if(FREEZE==null) nextHit(); pv.dirty=true; return {ok:true}; }
  };
};
// 1.25.0 per-loop variation (Jay, 4:13 PM PT: "ours looked the same every time, orbs wouldn't change"). Loop 1 always uses the fixed seed (offset 0), so a
// first frame / freeze / standalone frame() is exactly as before; from loop 2 on, 'random' picks a new seed each cycle. 'fixed' keeps every loop identical.
window.ModMakerPreview.seedMode=(m,freeze)=>{ const q=(typeof location!=='undefined'?new URLSearchParams(location.search).get('seed'):null); if(m==='fixed'||m==='random') return m; if(q==='fixed'||q==='random') return q; return freeze!=null?'fixed':'random'; };
window.ModMakerPreview.newSeed=()=>{ try{ const a=new Uint32Array(1); crypto.getRandomValues(a); return (a[0]%2147483646)+1; }catch(e){ return 1+Math.floor(Math.random()*2147483646); } };
window.ModMakerPreview.frame=(P,sign,pvOver,cal)=>{ const api=window.MMPreviewCamera, keep=api?api.live:null; // standalone frame at a given t (QA, sheets, the Kill FX backdrop)
  /* 1.7.6 revpole: a standalone frame is not the live scene: it must not replace MMPreviewCamera.live (the tracer target stands on that
     camera's ground). killfx-tab.js draws one at 'mid', its own stage size and no shooter rig, and the sim's cached backdrop does not
     publish again, so the target would float over the rig scene after a visit to Kill FX. */
  try{ return frameSVG(P,sign,Object.assign({distance:'mid',hit:1,stageW:900,aspect:1.6,t:0},pvOver||{}),mergeCalibration(PREVIEW_CALIBRATION,cal||null)); }
  finally{ if(api) api.live=keep; } };
window.ModMakerPreview.defaults=()=>JSON.parse(JSON.stringify(PREVIEW_CALIBRATION));
window.ModMakerPreview.cityBands=cityBands;
window.ModMakerPreview.setScene=setScene; // 'preview-scene' | 'preview-sky' | 'preview-cam-height' | 'preview-fov' (shared by every preview on the page)
window.ModMakerPreview.effectsFill=V2_EFFECTS_FILL;
window.ModMakerPreview.tracerFill=V2_FILL;
window.ModMakerPreview.mergeCalibration=over=>mergeCalibration(PREVIEW_CALIBRATION,over||null);
// True when the 3D preview is not on screen: the page is hidden, the host minimised the window,
// the stage is collapsed or covered, or another tab owns the stage (Tracers, Kill FX).
window.ModMakerPreview.sceneBackground=background;
window.ModMakerPreview.covered=function(){
  if(typeof document==='undefined') return false;
  if(document.visibilityState==='hidden') return true;
  const root=document.documentElement;
  if(root&&root.dataset&&root.dataset.mmWin==='hidden') return true;
  const byId=document.getElementById?document.getElementById.bind(document):()=>null;
  const stage=byId('preview-stage');
  if(stage){
    if(stage.hidden) return true;
    try{
      const cs=typeof getComputedStyle==='function'?getComputedStyle(stage):null;
      if(cs&&(cs.display==='none'||cs.visibility==='hidden')) return true;
      const r=stage.getBoundingClientRect&&stage.getBoundingClientRect();
      if(r&&(r.width<2||r.height<2)) return true;
    }catch(e){}
  }
  const body=document.body;
  if(body&&body.classList&&body.classList.contains('bp-open')) return true;
  const mod=body&&body.dataset&&body.dataset.mod;
  if(mod==='killfx'){ const kfx=byId('kfx-stage'); if(kfx&&kfx.hidden===false) return true; }
  if(mod==='tracers'||(body&&body.dataset&&body.dataset.trview==='1')){ const tr=byId('tracer-stage'); /* 1.7.4: also the tracer controls in the Blood FX builder (tracers-ui.js syncView) */ if(tr&&tr.hasAttribute&&!tr.hasAttribute('hidden')) return true; }
  return false;
};
// The window itself is out of sight (minimised, or the page is hidden). covered() is also true while Tracers or Kill FX own the stage.
window.ModMakerPreview.windowHidden=()=>{ const r=document.documentElement; return document.visibilityState==='hidden'||!!(r&&r.dataset&&r.dataset.mmWin==='hidden'); };
/* Other windows cover the app completely (webui.py arm_cover_watch says so, and again every 2 s): what draws on the stage rests. Not the same as
   windowHidden(): timers, sound, an export and the loading screen do not look here. Without a new word from the host it plays on by itself, and
   frameAt() draws all the same, so a picture or a recording gets its frames. */
let under=false, underTimer=0;
window.ModMakerPreview.beneath=()=>under;
window.ModMakerPreview.cover=function(on){ clearTimeout(underTimer); on=!!on&&!document.getElementById('sl'); if(on) underTimer=setTimeout(()=>window.ModMakerPreview.cover(false),5000);
  if(on!==under){ under=on; document.dispatchEvent(new Event('mm-win')); } return under; };
window.ModMakerPreview.watchIdle=function(fn){
  if(typeof document==='undefined'||typeof fn!=='function') return;
  const list=document.__mmPreviewIdleFns||(document.__mmPreviewIdleFns=[]);
  list.push(fn);
  if(document.__mmPreviewIdle) return;
  document.__mmPreviewIdle=true;
  const fire=()=>{ const covered=window.ModMakerPreview.covered()||under; list.forEach(f=>{ try{ f(covered); }catch(e){} }); };
  document.addEventListener('visibilitychange',fire);
  document.addEventListener('mm-win',fire);
  if(typeof MutationObserver==='function'){
    const mo=new MutationObserver(fire);
    if(document.body) mo.observe(document.body,{attributes:true,attributeFilter:['class','data-mod','data-trview']});
    if(document.documentElement) mo.observe(document.documentElement,{attributes:true,attributeFilter:['data-mm-win']});
  }
};
})();
