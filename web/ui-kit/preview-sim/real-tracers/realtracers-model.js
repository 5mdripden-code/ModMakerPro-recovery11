/* ModMaker preview: REAL TRACERS MODEL (pure, no DOM, no game data in this file; the data arrives at runtime from the host).
   The Tracers tab can show the buyer's OWN game tracer: the weapon model + the stock tracer / muzzle / casing / impact effects,
   exported by the host from the buyer's install (same effects.json v1 contract as real-fx, plus one glTF per weapon).
   Bridge (proposal, contract-delta-tracers.json):  caps.previewTracers === true
     getPreviewTracers({weapon:'pistol'|'rifle'|null, requestId, reason}) -> {ok, cacheKey, source, json:<effects.json v1 object>,
       textures:{name:url|{url}}, weapons:{pistol:{ok, glb:<base64|data:|Uint8Array>, model?, timeBetweenShotsS?, code?, message?}, rifle:{...}},
       status?, requestId?, code?, message?}
     onPreviewAssets({tracers:'ready'|'failed'|'stale'})
   MODES = GUNS x FIRES (4 combinations, ids 'pistol-semi' | 'pistol-auto' | 'ar-semi' | 'ar-auto'): gun pistol = muz_pistol, gun AR = muz_assault_rifle
   (gta, 2026-10-22 7:41 PM); fire semi = eject_pistol + single shots (PREVIEW pacing, not game data), full auto = eject_auto + ~600 rpm = 0.1 s
   (gta's figure; for the AR the host's timeBetweenShotsS from weapons.meta wins). All use bullet_tracer and bul_concrete as the fixed preview impact.
   applyFlags(json, P) mirrors the engine's tracers.py on the export (same rule lists, same maths) so the Tracers sliders change the real rules live.
   window.MMRealTracersModel = {KIND, MODES, EFFECTS, MUZZLE_FLASH, TRACER, TSMOKE, CAP, validate, applyFlags, capCounts, hexRgb, hue,
     cadence, shotsAt, tracerSpec, weaponInfo, rng} */
'use strict';
(function(){
const KIND='modmaker-preview-effects';
const TRACER='bullet_tracer', TSMOKE='bullet_tracer_smoke';
// tracers.py MUZZLE_FLASH (the bright rules; smoke / distortion stay): kept verbatim so the preview edits the same rules the export edits
const MUZZLE_FLASH=['muz_pistol_flare','muz_pistol_glow_lit','muz_pistol_core_fp','muz_pis_core_burst','muz_pistol_glow_lit_fp',
  'muz_smg_glow_lit','muz_smg_core','muz_smg_flare_fp','muz_smg_core_fp','muz_smg_core_burst',
  'muz_assault_flare','muz_assault_glow_lit_fp','muz_shotgun_glow_lit','muz_shotgun_core','muz_shotgun_sparks'];
// tracers.py RAINBOW / RGB_*: --tracer-rgb. on = clip A's recipe (1.7.4): seven colour keys over the particle's life (rgbaMax shifted one
// step), life 0.18-0.30 s, zoom 6, a 2 s effect; the hue wheel is in the picture (white band at the gun end unless Start: Black).
// shot = one rgbaMin and one rgbaMax key with RGBAProportional 1 (one random number per shot), stock life and width. Emissive base 15-20.
const RGB_START=[1,1,1]; /* the white band of the standard RGB tracer's picture (at the gun); tracers.py RGB_START */
const RGB_STARTS={white:RGB_START,black:[0,0,0]}; /* Start: White | Black (tracer-rgb-start): only the PICTURE differs (the band); the colour keys are the same */
const RAINBOW=[[1,0,0],[1,0.501961,0],[1,1,0],[0,1,0],[0,0.627451,1],[0.294118,0,1],[0.627451,0,1]], RGB_CYCLE=RAINBOW;
const RGB_LIFE=[0.18117,0.30195], RGB_ZOOM=6, RGB_EFFECT_DURATION=2;
const RGB_SHOT_MIN=[5,-2.5,-7.5], RGB_SHOT_MAX=[-5,7.5,2.5], RGB_EMISSIVE_BASE=[15,20];
/* Gun x Fire (Jay 2026-10-22 10:07 PM: toggle AR / pistol AND semi / full auto, all 4 combinations).
   GUN picks the weapon slot (host weapons[slot] GLB, Gun_Muzzle / eject points) and the muzzle fx. FIRE picks the cadence and the eject fx
   (semi -> eject_pistol, full auto -> eject_auto; stock findings: both use the same casing rule, they differ in the eject smoke). */
const GUNS={pistol:{id:'pistol',label:'Pistol',slot:'pistol',muzzle:'muz_pistol'},ar:{id:'ar',label:'AR',slot:'rifle',muzzle:'muz_assault_rifle'}};
const FIRES={semi:{id:'semi',label:'Semi',fire:'single',eject:'eject_pistol',
    intervalS:0.6},  // PREVIEW pacing for single shots (a calm loop that shows each tracer, flash and casing on its own), not game data
  auto:{id:'auto',label:'Full auto',fire:'auto',eject:'eject_auto',
    intervalS:0.1}}; // ~600 rpm (gta's figure, REPORTED); for the AR the host's weapons[rifle].timeBetweenShotsS wins when sent
const CYCLE_S=2.4;   // the loop restarts every CYCLE_S so the preview stays deterministic
function modeId(gun,fire){ return (GUNS[gun]?gun:'pistol')+'-'+(FIRES[fire]?fire:'semi'); }
const MODES={}; for(const g of Object.keys(GUNS)) for(const f of Object.keys(FIRES)){ const G=GUNS[g], F=FIRES[f];
  MODES[g+'-'+f]={id:g+'-'+f,gun:g,fireMode:f,label:G.label+' · '+F.label,weapon:G.slot,muzzle:G.muzzle,eject:F.eject,tracer:TRACER,impact:'bul_concrete',fire:F.fire,intervalS:F.intervalS,cycleS:CYCLE_S}; }
MODES.pistol=MODES['pistol-semi']; MODES.auto=MODES['ar-auto']; // legacy ids (the old single switch)
/* prefs: tracers.weapon = 'pistol'|'ar', tracers.fireMode = 'semi'|'auto'. Migration from the old single value tracers.weapon = 'pistol'|'auto'. */
function prefsFrom(weapon,fireMode){ let gun=weapon==='ar'||weapon==='rifle'?'ar':weapon==='pistol'?'pistol':null, fire=FIRES[fireMode]?fireMode:null, migrated=false;
  if(weapon==='auto'){ gun='ar'; fire=fire||'auto'; migrated=true; } else if(weapon==='rifle'){ migrated=true; }
  return {gun:gun||'pistol',fire:fire||'semi',migrated}; }
const EFFECTS=['bullet_tracer','muz_pistol','muz_assault_rifle','bul_concrete','eject_pistol','eject_auto'];
const CAP=32; // one-shot particle count cap per emitter (perf): the 300 / 10000-count glow bursts are drawn as CAP sprites at their own alpha.
              // capCounts() still reports scale = n/CAP; the view only compensates up to opts.compMax (default 1 = none): summing 10000 lit glows whites
              // the frame out, and the game's per-emitter particle pool limit is not known (GUESS, TODO-calibrate vs an in-game clip).
const isArr=Array.isArray, num=x=>typeof x==='number'&&isFinite(x);
function glowFrom(P){ if(num(P['tracer-glow-pct'])) return Math.max(0,Math.min(100,P['tracer-glow-pct']))/100; if(num(P['tracer-glow'])) return P['tracer-glow']; return 1; }
const keysOf=v=>isArr(v)?v:(v&&isArr(v.keys)?v.keys:null);
function clone(o){ return JSON.parse(JSON.stringify(o)); }
function rng(seed){ return function(){ seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
function hexRgb(h){ const m=/^#?([0-9a-f]{6})$/i.exec(String(h||'').trim()); if(!m) return null; const n=parseInt(m[1],16); return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]; }
function hue(rgb,T){ const m=Math.max(rgb[0],rgb[1],rgb[2]), mt=Math.max(T[0],T[1],T[2])||1, k=m/mt; return T.map(t=>Math.min(1,t*k)); } // muzzle colour only: target hue at the key's brightness
function absolute(rgb){ const m=Math.max(rgb[0],rgb[1],rgb[2]); if(!(m>0)) return [0,0,0]; return rgb.map(c=>c/m); } // bullet_tracer colour: picked RGB, max channel = 1

function validate(r){
  if(!r||typeof r!=='object') return {ok:false,code:'tracers_invalid',message:'no answer'};
  if(r.ok===false) return {ok:false,code:r.code||'tracers_failed',message:r.message||'the host could not export the tracer'};
  const j=r.json; if(!j||typeof j!=='object'||j.kind!==KIND||j.version!==1||!isArr(j.sim)) return {ok:false,code:'tracers_invalid',message:'json is not an effects.json v1 export'};
  const have=new Set(j.sim.map(s=>s&&s.effect)); if(!have.has(TRACER)) return {ok:false,code:'tracers_missing',message:'bullet_tracer is not in the export'};
  const missing=EFFECTS.filter(e=>!have.has(e));
  return {ok:true,missing}; }

/* tracers.py mirror. P = Tracers tab params (null = stock). Returns a NEW json; the log lists what changed (QA). */
function mapKeys(k,fn){ const a=keysOf(k); if(!a) return k; const out=a.map(x=>{ const v=fn(x[1],x[2],x[3],x[4]); return [x[0],v[0],v[1],v[2],v[3]]; }); return isArr(k)?out:{keys:out}; }
function applyFlags(json,P){ P=P||{}; const P0=P, j=clone(json), log=[]; const by=n=>j.sim.filter(s=>s.particleRule===n);
  /* 1.7.1: the Tracer look (Style / Thickness / Stay) as the export resolves it (tracer_ui.view): its colour and glow replace the old ones */
  const LK=typeof window!=='undefined'&&window.MMTracerLookSim, E=LK?LK.effective(P):null;
  if(E){ P=Object.assign({},P,{'tracer-color':E.rgb?null:E.colour,'tracer-glow':E.glow,'tracer-glow-pct':null,'tracer-rgb':E.rgb?'on':E.shot?'shot':null,'tracer-plain-smoke':null}); j.__tracerLook=E;
    if(E.lengthScale&&E.lengthScale!==1){ const own=num(P['tracer-length'])?P['tracer-length']:1; P['tracer-length']=Math.min(Math.max(own*E.lengthScale,0.25),4); } } /* a server texture's lengthScale (tracer_ui.view) */
  const each=(names,fn,label)=>names.forEach(n=>by(n).forEach(s=>{ fn(s); log.push(n+': '+label); }));
  const col=(s,fn)=>{ const c=s.behaviours&&s.behaviours.colour; if(!c) return; c.rgbaMin=mapKeys(c.rgbaMin,fn); if(c.rgbaMax) c.rgbaMax=mapKeys(c.rgbaMax,fn); };
  const mf=P['tracer-muzzle-flash'], ms=P['tracer-muzzle-size'], mc=hexRgb(P['tracer-muzzle-color']);
  if(mf==='off') each(MUZZLE_FLASH,s=>{ col(s,()=>[0,0,0,0]); const c=s.behaviours&&s.behaviours.colour; if(c&&c.emissive) c.emissive=mapKeys(c.emissive,()=>[0,0,0,0]); s.lightOff=true; },'muzzle flash off');
  else { if(num(ms)&&ms!==1) each(MUZZLE_FLASH,s=>{ const z=s.behaviours&&s.behaviours.size; if(!z) return; z.whdMin=mapKeys(z.whdMin,(x,y,a,b)=>[x*ms,y*ms,a,b]); if(z.whdMax) z.whdMax=mapKeys(z.whdMax,(x,y,a,b)=>[x*ms,y*ms,a,b]); },'muzzle size x'+ms);
    if(mc) each(MUZZLE_FLASH,s=>{ col(s,(r,g,b,a)=>hue([r,g,b],mc).concat([a])); s.lightTint=mc; },'muzzle colour'); }
  const tl=P['tracer-length'], tc=hexRgb(P['tracer-color']), rgbShot=P['tracer-rgb']==='shot', rgbOn=P['tracer-rgb']==='on'||rgbShot, plain=P['tracer-plain-smoke']==='on';
  const glow=glowFrom(P), streak=!plain&&(!!tc||rgbOn||num(tl)||num(P['tracer-glow'])||num(P['tracer-glow-pct']));
  if(!plain&&num(tl)&&tl!==1) each([TRACER],s=>{ const z=s.behaviours.size; if(!z) return; z.whdMin=mapKeys(z.whdMin,(x,y,a,b)=>[x,y*tl,a,b]); if(z.whdMax) z.whdMax=mapKeys(z.whdMax,(x,y,a,b)=>[x,y*tl,a,b]); },'tracer length x'+tl);
  if(plain) each([TRACER],s=>{ col(s,()=>[0,0,0,0]); const c=s.behaviours&&s.behaviours.colour; if(c&&c.emissive) c.emissive=mapKeys(c.emissive,()=>[0,0,0,0]); },'plain smoke, coloured line off');
  else if(streak) each([TRACER],s=>{ const c=s.behaviours&&s.behaviours.colour; if(!c) return;
    if(rgbShot){ c.rgbaMin=[[0].concat(RGB_SHOT_MIN,[1])]; c.rgbaMax=[[0].concat(RGB_SHOT_MAX,[1])]; c.rgbaMaxEnable=true; c.rgbaProportional=true; c.rgbaClamp=true; } /* tracers.py "shot" (1.7.4): one key each, ONE random number per shot (RGBAProportional 1), never dark */
    else if(rgbOn){ [['rgbaMin',0],['rgbaMax',1]].forEach(([k,shift])=>{ if(!keysOf(c[k])) return; const n=RAINBOW.length; /* tracers.py rainbow_keys: seven keys over the life, the max list shifted one step */
      c[k]=RAINBOW.map((_c,i)=>{ const h=RAINBOW[(i+shift)%n]; return [i/(n-1),h[0],h[1],h[2],1]; }); }); c.rgbaMaxEnable=true; }
    else if(tc){ const abs=E&&E.blend==='alpha'?tc:absolute(tc); col(s,()=>abs.concat([1])); } /* Glow Off (--tracer-blend alpha): the colour as picked, black stays black */
    else col(s,(r,g,b)=>[r,g,b,1]);
    const eb=rgbOn?RGB_EMISSIVE_BASE:[456,457]; if(c.emissive) c.emissive=mapKeys(c.emissive,(_x,_y,a,b)=>[eb[0]*glow,eb[1]*glow,a,b]);
  },rgbShot?'random colour per shot, opacity 1, emissive '+(RGB_EMISSIVE_BASE[0]*glow):rgbOn?'rainbow (seven colour keys over life), opacity 1, emissive '+(RGB_EMISSIVE_BASE[0]*glow):'visible tracer opacity 1, emissive '+(456*glow));
  /* The standard RGB (tracers.py _rainbow_effect / _rainbow_life): the pack's particle life, its 2 s effect, and the streak emitter's zoom 6 (drawn here as the width). Stay multiplies the life below */
  if(rgbOn&&!rgbShot&&!plain) each([TRACER],s=>{ const e=s.emitter; if(e&&keysOf(e.particleLifeS)) e.particleLifeS=mapKeys(e.particleLifeS,(_x,_y,a,b)=>[RGB_LIFE[0],RGB_LIFE[1],a,b]);
    if(s.timing&&isArr(s.timing.durationS)) s.timing.durationS=s.timing.durationS.map(()=>RGB_EFFECT_DURATION);
    const z=s.behaviours&&s.behaviours.size; if(z){ z.whdMin=mapKeys(z.whdMin,(x,y,a,b)=>[x*RGB_ZOOM,y,a,b]); if(z.whdMax) z.whdMax=mapKeys(z.whdMax,(x,y,a,b)=>[x*RGB_ZOOM,y,a,b]); } },'rainbow life '+RGB_LIFE.join('-')+' s, effect '+RGB_EFFECT_DURATION+' s, zoom '+RGB_ZOOM);
  /* Glow Off (tracers.py _alpha_blend): the streak takes the draw settings of the pack's own smoke rule (normal blending) */
  if(E&&E.blend==='alpha'&&!plain){ const donor=by(TSMOKE)[0], dr=donor&&donor.render;
    if(dr&&(dr.blendSet|0)===0) each([TRACER],s=>{ s.render=Object.assign({},s.render,{blendSet:dr.blendSet,diffuseMode:dr.diffuseMode==null?0:dr.diffuseMode}); if(dr.shaderTechnique!=null) s.render.shaderTechnique=dr.shaderTechnique; },'tracer normal blending like bullet_tracer_smoke, glow off');
    else log.push(TRACER+': blend not changed (bullet_tracer_smoke missing or not normal blending)'); }
  /* 1.7.6 every colour solid (tracers.py _bold): once the streak is normally blended it gets the bold baseline, width x E.bold (DARK_WIDTH) and superalpha held at
     DARK_SUPERALPHA. Thickness multiplies on top below. The standard RGB (zoom 6 above) gets the opaque part only (tracers.py _bold with widen False). */
  if(E&&!E.rgb&&E.superAlpha>1&&!plain) each([TRACER],s=>{ if(((s.render&&s.render.blendSet)|0)!==0) return; const z=s.behaviours&&s.behaviours.size; if(z){ z.whdMin=mapKeys(z.whdMin,(x,y,a,b)=>[x*E.bold,y,a,b]); if(z.whdMax) z.whdMax=mapKeys(z.whdMax,(x,y,a,b)=>[x*E.bold,y,a,b]); } s.superAlpha=E.superAlpha; },'tracer solid colour, bold baseline width x'+E.bold+', superalpha '+E.superAlpha);
  if(E&&E.rgb&&E.superAlpha>1&&!plain) each([TRACER],s=>{ if(((s.render&&s.render.blendSet)|0)!==0) return; s.superAlpha=E.superAlpha; },'tracer solid rainbow, superalpha '+E.superAlpha);
  if(E&&E.thickness!==1) each([TRACER],s=>{ const z=s.behaviours&&s.behaviours.size; if(!z) return; z.whdMin=mapKeys(z.whdMin,(x,y,a,b)=>[x*E.thickness,y,a,b]); if(z.whdMax) z.whdMax=mapKeys(z.whdMax,(x,y,a,b)=>[x*E.thickness,y,a,b]); },'tracer thickness x'+E.thickness);
  if(E&&E.stay!==1) each([TRACER],s=>{ const e=s.emitter; if(!e||!keysOf(e.particleLifeS)) return; e.particleLifeS=mapKeys(e.particleLifeS,(x,y,a,b)=>[x*E.stay,y*E.stay,a,b]); },'tracer stay x'+E.stay+' (particle life)');
  if(E&&E.style!=='line'&&!(E.tex&&E.tex.flipU)) each([TRACER],s=>{ const sp=s.behaviours&&s.behaviours.sprite; if(sp) sp.FlipChanceU=0; },'tracer picture: '+E.style+(E.word?' '+E.word:'')); /* a server texture with flipU true keeps the stock random mirror (--tracer-style wave) */ /* 1.7.1: the rule keeps its own frame (3): the picture sits in column 4 of the swapped texture (MMTracerLookSim.atlas), as tools/tracer_word.py ships it; frame 0 (bullet_tracer_smoke) is clear */
  /* Smoke (preview fixes #11b): the Smoke switch as the export resolves it (tracer_ui.view; MMTracerLookSim.game.smoke). A smoke preset
     (cyan / red) owns the smoke: its colour replaces the grey on every colour key and the emissive becomes SMOKE.glow (3; stock 0.01-0.02,
     tools/tracers.py --tracer-smoke-color / --tracer-smoke-glow), and the old smoke on / off no longer applies. The amount still does. */
  const SMK=LK&&LK.game?LK.game.smoke(P0):null, pre=SMK&&SMK.preset?SMK:null;
  if(pre) each([TSMOKE],s=>{ col(s,(_r,_g,_b,a)=>[pre.rgb[0],pre.rgb[1],pre.rgb[2],a]); const c=s.behaviours&&s.behaviours.colour; if(c){ const ek=keysOf(c.emissive); c.emissive=ek&&ek.length?mapKeys(c.emissive,(_x,_y,a,b)=>[pre.glow,pre.glow,a,b]):[[0,pre.glow,pre.glow,0,0]]; } },'tracer smoke colour '+pre.preset+' ('+pre.rgb.map(v=>+v.toFixed(3)).join(', ')+'), emissive '+pre.glow+' (stock 0.01-0.02)');
  const so=pre?null:((SMK&&!SMK.on)?'off':P['tracer-smoke']), sa=P['tracer-smoke-amount'];
  if(so==='off') each([TSMOKE],s=>col(s,(r,g,b)=>[r,g,b,0]),'tracer smoke off');
  else if(num(sa)&&sa!==1){ each([TSMOKE],s=>col(s,(r,g,b,a)=>[r,g,b,Math.min(1,a*sa)]),'tracer smoke amount x'+sa+' (alpha)');
    if(sa>1) each([TSMOKE],s=>{ s.emitter.spawnRateOverTime=mapKeys(s.emitter.spawnRateOverTime,(x,y,a,b)=>[x*sa,y*sa,a,b]); },'tracer smoke amount x'+sa+' (count)'); }
  j.__flagsLog=log; return j; }

/* perf cap for huge one-shot counts (see CAP) -> {json, scale:{rule: n/CAP}} */
function capCounts(json){ const scale={}; json.sim.forEach(s=>{ const e=s.emitter||{}; if(!e.isOneShot) return; const k=keysOf(e.spawnRateOverTime); if(!k||!k.length) return;
    const mx=Math.max(...k.map(x=>Math.max(+x[1]||0,+x[2]||0))); if(mx>CAP){ const f=mx/CAP; scale[s.particleRule]=f; e.spawnRateOverTime=k.map(x=>[x[0],x[1]/f,x[2]/f,x[3],x[4]]); } });
  return {json,scale}; }

/* cadence: shot times inside the loop. weaponOpt = the host's weapons[w] entry (timeBetweenShotsS optional). */
function cadence(mode,weaponOpt){ const M=MODES[mode]||MODES['pistol-semi'], tbs=M.weapon==='rifle'&&weaponOpt&&num(weaponOpt.timeBetweenShotsS)&&weaponOpt.timeBetweenShotsS>0.02?weaponOpt.timeBetweenShotsS:null;
  const interval=M.fire==='auto'&&tbs?tbs:M.intervalS; const n=Math.max(1,Math.floor(M.cycleS/interval+1e-9));
  return {mode:M.id,fire:M.fire,intervalS:interval,cycleS:M.cycleS,shots:Array.from({length:n},(_,i)=>+(i*interval).toFixed(6)),source:M.fire==='auto'?(tbs?'host timeBetweenShotsS':'default 600 rpm (gta, REPORTED)'):'preview pacing',gun:M.gun,fireMode:M.fireMode}; }
/* shots alive at loop time t (incl. the previous loop's tail so smoke / casings do not pop at the loop seam) */
function shotsAt(cad,t,maxLifeS){ const out=[], c=cad.cycleS, tl=((t%c)+c)%c, loop=Math.floor(t/c);
  for(const k of [0,-1,-2]){ for(let i=0;i<cad.shots.length;i++){ const ts=cad.shots[i]+k*c, age=tl-ts; if(age>=0&&age<=maxLifeS) out.push({index:i,loop:loop+k,age,seed:((loop+k)*131+i*7+3)|0}); } }
  return out; }

/* the tracer quad values straight from the rule (after applyFlags): life, size, tblr, colour keys, emissive, frame, blend, LOD size evolution */
function evalK(k,t){ const a=keysOf(k); if(!a||!a.length) return null; if(t<=a[0][0]) return a[0].slice(1,5); const n=a.length; if(t>=a[n-1][0]) return a[n-1].slice(1,5);
  for(let i=1;i<n;i++) if(t<=a[i][0]){ const p=a[i-1], q=a[i], f=(t-p[0])/Math.max(1e-9,q[0]-p[0]); return [1,2,3,4].map(c=>p[c]+(q[c]-p[c])*f); } return a[n-1].slice(1,5); }
/* LINES PER SHOT (preview fixes #13, Dec 13 2026). The stock bullet_tracer and bullet_tracer_smoke emitters are one-shot with a spawn
   rate of 2. This file used to read that as 2 overlapping quads per shot (twice the light, twice the opacity); the engine's
   tools/tracers.py reads the same number as "about 0.2 per shot". The rig films show ONE line per shot at every setting, so the ONE
   reading used everywhere is: a one-shot tracer emitter draws LINES_PER_SHOT = 1 line per shot. modmaker/tracer_ui.py carries the
   same number (TRACER_LINES_PER_SHOT; tests/test_175_tracer_preview.py compares them). spawnRate keeps the rule's own numbers. */
const LINES_PER_SHOT=1;
function tracerSpec(json,rule){ const s=json.sim.find(x=>x.particleRule===rule); if(!s) return null; const b=s.behaviours||{}, e=s.emitter||{}, r=s.render||{}, t=s.timing||{};
  const lifeK=evalK(e.particleLifeS,0)||[0.06,0.06], cnt=evalK(e.spawnRateOverTime,0), spr=b.sprite||{};
  return {rule,effect:s.effect,life:[lifeK[0],lifeK[1]],count:LINES_PER_SHOT,spawnRate:cnt?[cnt[0],cnt[1]]:null,
    whdMin:keysOf(b.size&&b.size.whdMin)||[[0,1,1,1,1]],whdMax:keysOf(b.size&&b.size.whdMax)||keysOf(b.size&&b.size.whdMin)||[[0,1,1,1,1]],tblr:keysOf(b.size&&b.size.tblrScalar)||[[0,1,1,1,1]],
    rgbaMin:keysOf(b.colour&&b.colour.rgbaMin)||[[0,1,1,1,1]],rgbaMax:keysOf(b.colour&&(b.colour.rgbaMaxEnable?b.colour.rgbaMax:b.colour.rgbaMin))||keysOf(b.colour&&b.colour.rgbaMin)||[[0,1,1,1,1]],
    proportional:!(b.colour&&(b.colour.rgbaProportional===false||b.colour.rgbaProportional===0)), clampRgb:!!(b.colour&&b.colour.rgbaClamp), /* false = one random number per colour channel (RGB Random per shot) */
    emissive:keysOf(b.colour&&b.colour.emissive)||null,texture:r.texture||null,frame:isArr(r.texFrameRange)?r.texFrameRange[0]|0:0,additive:(r.blendSet|0)===1,lit:!!r.isLit,
    glowMode:rule===TRACER&&json.__tracerLook?(json.__tracerLook.draw||json.__tracerLook.glowMode||'legacy'):null, /* how the view draws the streak: on / off / legacy (new look, no switch saved); a dark colour is off whatever the switch says; null = the old look */
    superAlpha:rule===TRACER&&s.superAlpha>0?s.superAlpha:1, /* dark colour: the pack's superalpha baseline (opacity multiplier, capped at 1 by the shader) */
    superalphaKeys:(k=>k&&k.length?k.map(x=>[+x[0],+x[1]]):null)(keysOf(r.shaderVars&&r.shaderVars.superalpha)), /* the rule's own opacity keys over the particle's life [life ratio, multiplier] (stock bullet_tracer: 0 -> 1 at 0.15 -> 0). The export never changes them; the view fades the streak with them unless superAlpha holds it opaque */
    alignAxis:spr.AlignAxis||null,alignMode:spr.AlignmentMode|0,flipU:spr.FlipChanceU||0,lodEvoM:isArr(t.lodEvoDistanceM)?t.lodEvoDistanceM:null, /* #14: the LOD RANGE only. The size the rule grows to over it (timing.evolutions, scalar 200 between 20 and 80 m) is not read: no lodSize, so the view's lod() is 1. Left until a long-range clip exists */
    durationS:(t.durationS||[0.1])[0]};
}
/* weapon glTF facts (MMGlb.parse output): muzzle node, barrel axis, optional grip / eject nodes, bbox (contract: scene.extras.modmaker) */
/* Weapon VFX points per weapon SLOT (gta 2026-10-22 ~9:50 PM PT, VERIFIED from the export-pistol bone log): glTF model space = metres, Y-up,
   barrel +X, +Z = the gun's right side. Used only when the sent GLB has no eject node AND its own Gun_Muzzle matches 'muzzle' within MUZZLE_TOL_M
   (so another weapon in the same slot falls back to the GUESS). Eject direction = +Z (out of the right side), +Y up. */
const WEAPON_VFX={pistol:{eject:[0,0.0435,-0.0011],muzzle:[0.1215,0.0423,0]},rifle:{eject:[0.0290,0.0235,0.0066],muzzle:[0.4005,0.0175,0]}}, MUZZLE_TOL_M=0.002;
function weaponInfo(g){ if(!g) return null; const mm=g.modmaker||{}, byName=n=>g.nodes.find(x=>x.name===n)||null;
  const mz=byName((mm.muzzle&&mm.muzzle.node)||'Gun_Muzzle')||byName('Gun_Muzzle'); const grip=byName('Gun_Grip')||byName('grip')||byName('Gun_GripR')||null, ej=byName('Gun_VFX_Eject')||byName('Gun_Vfx_Eject')||byName('Gun_Eject')||null;
  return {model:mm.model||(g.nodes[g.scene[0]]||{}).name||'weapon',muzzleNode:mz?mz.name:null,barrelAxis:mm.barrelAxis||'+X',upAxis:mm.upAxis||'Y',bboxMin:mm.bboxMinM||null,bboxMax:mm.bboxMaxM||null,
    grip:grip?grip.name:null,eject:ej?ej.name:null,fallbackTip:!!(mm.muzzle&&mm.muzzle.fallbackTip),source:mm.source||null}; }

window.MMRealTracersModel={LINES_PER_SHOT,RAINBOW,RGB_START,RGB_STARTS,RGB_CYCLE,RGB_LIFE,RGB_ZOOM,RGB_EFFECT_DURATION,RGB_SHOT_MIN,RGB_SHOT_MAX,RGB_EMISSIVE_BASE,GUNS,FIRES,modeId,prefsFrom,WEAPON_VFX,MUZZLE_TOL_M,KIND,MODES,EFFECTS,MUZZLE_FLASH,TRACER,TSMOKE,CAP,validate,applyFlags,capCounts,hexRgb,hue,absolute,cadence,shotsAt,tracerSpec,weaponInfo,evalK,rng,keysOf};
})();
