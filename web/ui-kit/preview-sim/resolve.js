/* ModMaker preview sim: RESOLVE the particle rules for the current params (mirror of the engine maths).
   MMSimRules.resolve(params, {signVariant}) -> ResolvedRules (same shape getPreviewRules() returns from the host).
   Base values: opts.base || window.MM_SIM_BASE (preview-sim/base-rules.js = NEUTRAL FALLBACK, hand-authored, no game data).
   The real look comes from the host's getPreviewRules() (engine maths on the buyer's own install); this mirror only runs
   when the host has nothing. Tests pass a test-only engine fixture as opts.base (internal-ref/fixtures, not shipped).
   Engine maths mirrored from engine/tools/killfx.py (recolour/xform, emissive glow, shape()) and the contract's
   params.*.engine.op entries (build_neb ops). Verified 2026-10-22: resolve(Neon Violet params) reproduces pack 16
   (preview-sim-spec.md sec. 6, from the packed XML) for every edited value; see qa "sim: Neon Violet == pack 16".
   Items not in the engine yet (needsEngine) are applied the way the contract proposes and flagged previewOnly. */
'use strict';
(function(){
const REF={smoke:[1,0.8,0],sparks:[1,0.9,0.25],flash:[1,0.8,0.05],glitter:[1,0.82,0.05]};   // killfx.py REF
const GROUP={sp_smoke:'smoke',sp_smoke_big:'smoke',sp_flash:'flash',sp_sparks:'sparks',sp_glitter:'glitter'}; // killfx.py RULES
const clone=o=>JSON.parse(JSON.stringify(o));
const hexRgb=h=>{ if(Array.isArray(h)) return h.map(Number); h=String(h||'').replace('#',''); if(!/^[0-9a-f]{6}$/i.test(h)) return null; const n=parseInt(h,16); return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]; };
const snap=(c,ref)=>c.every((a,i)=>Math.abs(a-ref[i])<=0.5/255+1e-9)?ref:c;                // killfx.py snap()
function xform(old,R,T){                                                                     // killfx.py xform()
  if(T===R||T.every((t,i)=>t===R[i])) return old.slice();
  const d=old.map((o,i)=>o-R[i]), u=R.map(r=>1-r), uu=u.reduce((s,x)=>s+x*x,0);
  const w=uu>1e-9?d.reduce((s,a,i)=>s+a*u[i],0)/uu:0, res=d.map((a,i)=>a-w*u[i]);
  return T.map((t,i)=>Math.min(1,Math.max(0,t+w*(1-t)+res[i])));
}
const num=(v,d)=>{ const n=+v; return v==null||v===''||!isFinite(n)?d:n; };
// KFP helpers: a KFP is [[t,x,y,z,w],...]
const mapKeys=(k,fn)=>{ if(k) k.forEach(r=>fn(r)); };
function emKfp(rule,name){ return rule.emitter.kfp['ptxEmitterRule:'+name]; }
function ptKfp(rule,name){ return rule.particle.kfp[name]; }
// Real-fx rules store notes as a string. Every push goes through this so a frame cannot throw.
function notesOf(r){ if(!r) return []; if(!Array.isArray(r.notes)) r.notes=[]; return r.notes; }

function baseRules(variant,B){
  B=B||window.MM_SIM_BASE; if(!B) throw new Error('MM_SIM_BASE missing (load preview-sim/base-rules.js)');
  const out=[];
  for(const [grp,eff] of Object.entries(B.effects)) for(const ev of eff.events){
    let rule=clone(B.rules[ev.emitter+'|'+ev.particle]), event=clone(ev);
    if(ev.particle==='sp_sign'&&variant==='same'){ rule=clone(B.backup.signRule); event=clone(B.backup.signEvent); }
    out.push({id:ev.particle,emitterName:ev.emitter,group:grp,effect:{duration:eff.head.DurationMin,playback:eff.head.PlaybackRateScalarMin,
      lodEvoMin:eff.head.LodEvoDistanceMin,lodEvoMax:eff.head.LodEvoDistanceMax},
      event:{startRatio:event.StartRatio,endRatio:event.EndRatio,playback:[event.PlaybackRateScalarMin,event.PlaybackRateScalarMax],zoom:[event.ZoomScalarMin,event.ZoomScalarMax],evo:event.evo},
      emitter:rule.emitter,particle:rule.particle,texture:{name:rule.particle.texture},notes:[]});
  }
  return out;
}

/* ---- pack 16 chrome-skull rule (spec 6.6, VERIFIED values; not in the template: the add-on "Snow method" one-shot) ---- */
function skullRule(texKey,frames){
  const k=(...v)=>[[0,...v]];
  return {id:'sp_skull_chrome',emitterName:'sp_skull_chrome',group:'kill',effect:{duration:0.4,playback:1,lodEvoMin:10,lodEvoMax:70},
    event:{startRatio:0,endRatio:1,playback:[1,1],zoom:[1,1],evo:[]},
    emitter:{oneShot:1,creation:{type:'Cylinder',world:1,pointRel:0},target:{type:'Sphere',world:1,pointRel:1},kfp:{
      'ptxCreationDomain:m_rotationKFP':k(90,0,0,0),'ptxCreationDomain:m_sizeOuterKFP':k(0.2,0.2,0.2,0),'ptxCreationDomain:m_sizeInnerKFP':k(0,0,0,0),
      'ptxTargetDomain:m_sizeOuterKFP':k(1.6,0,0,0),'ptxTargetDomain:m_sizeInnerKFP':k(0,0,0,0),
      'ptxEmitterRule:m_spawnRateOverTimeKFP':k(8,8,0,0),'ptxEmitterRule:m_particleLifeKFP':k(1.5,2,0.01,0.01),'ptxEmitterRule:m_sizeScalarKFP':k(100,100,100,0)}},
    particle:{head:{BlendSet:0,TexFrameIDMin:0,TexFrameIDMax:frames-1,DiffuseMode:0,IsLit:0,IsSoft:1,SortType:1,ShaderTechnique:'RGBA_soft'},
      beh:{Age:{},Acceleration:{EnableGravity:0},Velocity:{},Size:{IsProportional:1},Dampening:{},MatrixWeight:{},Colour:{RGBAMaxEnable:1,RGBAProportional:1},Sprite:{AlignmentMode:0}},
      kfp:{'ptxu_Size:m_whdMinKFP':[[0,0.255,0.255,1,1],[1,0.255,0.255,1,1]],'ptxu_Size:m_whdMaxKFP':[[0,0.345,0.345,1,1],[1,0.345,0.345,1,1]],
        // sp_glitter clone drag. killfx does not rewrite ptxu_Dampening; the clone's own value is 1.712.
        'ptxu_Dampening:m_xyzMinKFP':k(1.712,1.712,1.712,0),'ptxu_Dampening:m_xyzMaxKFP':k(1.712,1.712,1.712,0),
        'ptxu_Colour:m_rgbaMinKFP':[[0,1,1,1,1],[1,1,1,1,0]],'ptxu_Colour:m_rgbaMaxKFP':[[0,1,1,1,1],[1,1,1,1,0]],'ptxu_Colour:m_emissiveIntensityKFP':k(1,1,0,0)},
      shaderVars:{superalpha:[[0,1]]},texture:'ptfx_sp_skull_chrome'},
    texture:{name:'ptfx_sp_skull_chrome',key:texKey,grid:frames>1?{cols:2,rows:2}:{cols:1,rows:1},randomFrame:true},notes:['pack 16 skull rule (spec 6.6)']};
}
/* extra-sprite direction (extra-sprite-dir / extraSprite.direction; engine --extra-sprite-dir, gta). sparks = along the spark
   directions with the spark gravity; random = omnidirectional burst; up = slow rise with drift.
   TODO-calibrate: speeds/accelerations below are preview choices until gta's builder output (pack XML) lands. */
function pictureThrow(D,lifeMean){
  if(D==null||!window.MMMotion) return null;
  try{ return window.MMMotion.speeds('pictures', D, {life:lifeMean}); }
  catch(e){ return null; } // a zero life or drag used to throw and stop the whole frame
}
function applyDirection(r,dir,sparks,o){
  o=o||{}; const K=r.emitter.kfp, spd=num(o.speed,1);
  if(dir==='random'){ K['ptxTargetDomain:m_sizeOuterKFP']=[[0,1,0,0,0]]; K['ptxTargetDomain:m_sizeInnerKFP']=[[0,0.85,0,0,0]]; r.emitter.target={type:'Sphere',world:1,pointRel:1};
    if(o.throwM==null) K['ptxEmitterRule:m_speedScalarKFP']=[[0,spd,spd,0,0]]; }
  else if(dir==='up'){ K['ptxTargetDomain:m_positionKFP']=[[0,0,0,1,0]]; K['ptxTargetDomain:m_sizeOuterKFP']=[[0,0.15,0,0,0]]; r.emitter.target={type:'Sphere',world:1,pointRel:1};
    // killfx --extra-sprite-dir up writes 0.4-0.6 m/s, then --extra-sprite-speed scales those keys.
    if(o.throwM==null) K['ptxEmitterRule:m_speedScalarKFP']=[[0,0.4*spd,0.6*spd,0,0]]; }
  else { const S=sparks; K['ptxTargetDomain:m_sizeOuterKFP']=clone(S.emitter.kfp['ptxTargetDomain:m_sizeOuterKFP']); K['ptxTargetDomain:m_sizeInnerKFP']=clone(S.emitter.kfp['ptxTargetDomain:m_sizeInnerKFP']);
    if(S.emitter.kfp['ptxTargetDomain:m_positionKFP']) K['ptxTargetDomain:m_positionKFP']=clone(S.emitter.kfp['ptxTargetDomain:m_positionKFP']);
    r.emitter.target=clone(S.emitter.target);
    if(o.throwM==null&&o.legacy){ const sv=S.emitter.kfp['ptxEmitterRule:m_speedScalarKFP'][0]; K['ptxEmitterRule:m_speedScalarKFP']=[[0,sv[1]*spd,sv[2]*spd,0,0]]; }
    else if(o.throwM==null&&spd!==1) K['ptxEmitterRule:m_speedScalarKFP']=[[0,spd,spd,0,0]]; }
  const th=pictureThrow(o.throwM,o.lifeMean);
  if(th) K['ptxEmitterRule:m_speedScalarKFP']=[[0,th.min,th.max,0,0]];
  r.extraDirection=dir; notesOf(r).push('direction '+dir+(th?' throw '+th.D+' m':'')+(o.legacy?' legacy speed':''));
}
function applyFan(r,spread,spray,creationOnly){
  // Same cone as modmaker/particle_burst.py fan_shape. Max grows the domain, it does not skip the patch.
  // exit aims +Z (up), back aims -Z, burst sits on the wound. Not the bullet vector.
  spread=Math.max(20,Math.min(360,num(spread,140)));
  const span=(spread-20)/340, halfDeg=Math.min(spread*0.5,80), half=halfDeg*Math.PI/180;
  let outer=0.35+(4-0.35)*span, off=outer/Math.max(0.15,Math.sin(half));
  if(off>8){ off=8; outer=Math.min(outer,off*Math.sin(half)); }
  const inner=outer*0.85, creation=0.05+(2.5-0.05)*span, K=r.emitter.kfp;
  const aim=spray==='back'?-off:spray==='burst'?0:off;
  if(!creationOnly){ K['ptxTargetDomain:m_positionKFP']=[[0,0,0,aim,0]];
    K['ptxTargetDomain:m_sizeOuterKFP']=[[0,outer,0,0,0]];
    K['ptxTargetDomain:m_sizeInnerKFP']=[[0,inner,0,0,0]]; }
  K['ptxCreationDomain:m_sizeOuterKFP']=[[0,creation,creation,creation,0]];
  K['ptxCreationDomain:m_sizeInnerKFP']=[[0,0,0,0,0]];
  r.emitter.target={type:'Sphere',world:1,pointRel:1};
  r.emitter.creation={type:'Sphere',world:1,pointRel:0};
  notesOf(r).push('fan '+spread+' deg '+(spray||'exit'));
}
/* = glitter_png apply with natural movement (modmaker/natural_motion.py): every piece its own start angle; the Spin both ways up to 1.3 x
   (capped at 845.5814 deg/s), or a slow 40 deg/s drift either way when it does not spin. The pack has this min and max, so SpinBothWays is 0. */
/* natural movement is on unless the host says its developer switch is off (getPluginInfo naturalMotion false, kept in window.MMNatural) */
function naturalOn(){ return !(typeof window!=='undefined'&&window&&window.MMNatural===false); }
function naturalTurn(gl, spin){ gl.particle.beh=gl.particle.beh||{};
  if(!naturalOn()){ if(!(spin>0)) return;      // 1.9.2's preview: the +-14% band, both ways drawn by the sim, nothing without spin
    gl.particle.beh.Rotation={AccumulateAngle:1,SpinBothWays:1};
    gl.particle.kfp['ptxu_Rotation:m_initialAngleMinKFP']=[[0,-180,0,0,0]]; gl.particle.kfp['ptxu_Rotation:m_initialAngleMaxKFP']=[[0,180,0,0,0]];
    gl.particle.kfp['ptxu_Rotation:m_angleMinKFP']=[[0,spin*0.86,0,0,0]]; gl.particle.kfp['ptxu_Rotation:m_angleMaxKFP']=[[0,spin*1.14,0,0,0]]; return; }
  gl.particle.beh.Rotation={AccumulateAngle:1,SpinBothWays:0}; const most=spin>0?Math.min(845.5814,spin*1.3):40;
  gl.particle.kfp['ptxu_Rotation:m_initialAngleMinKFP']=[[0,-180,0,0,0]]; gl.particle.kfp['ptxu_Rotation:m_initialAngleMaxKFP']=[[0,180,0,0,0]];
  gl.particle.kfp['ptxu_Rotation:m_angleMinKFP']=[[0,-most,0,0,0]]; gl.particle.kfp['ptxu_Rotation:m_angleMaxKFP']=[[0,most,0,0,0]]; }
/* = picture_rule.turn (natural movement): each picture its own start tilt (25 deg either way) and a slow turn its own way (25 deg/s) */
function pictureTurn(r){ if(!naturalOn()) return r; const beh=r.particle.beh=r.particle.beh||{}; if(beh.Rotation) return r; beh.Rotation={AccumulateAngle:1,SpinBothWays:0};
  const K=r.particle.kfp; K['ptxu_Rotation:m_initialAngleMinKFP']=[[0,-25,0,0,0]]; K['ptxu_Rotation:m_initialAngleMaxKFP']=[[0,25,0,0,0]];
  K['ptxu_Rotation:m_angleMinKFP']=[[0,-25,0,0,0]]; K['ptxu_Rotation:m_angleMaxKFP']=[[0,25,0,0,0]]; return r; }
function gravityKfp(r,g){ const P=r.particle.kfp;
  // killfx GRAVITY: one constant key at t=0. fall ((0,0,-4),(0,0,-2)), float ((0,0,0.3),(0,0,0.8)).
  if(g==='fall'){ P['ptxu_Acceleration:m_xyzMinKFP']=[[0,0,0,-4,0]]; P['ptxu_Acceleration:m_xyzMaxKFP']=[[0,0,0,-2,0]]; }
  else if(g==='float'){ P['ptxu_Acceleration:m_xyzMinKFP']=[[0,0,0,0.3,0]]; P['ptxu_Acceleration:m_xyzMaxKFP']=[[0,0,0,0.8,0]]; }
  else if(g==='none'){ delete P['ptxu_Acceleration:m_xyzMinKFP']; delete P['ptxu_Acceleration:m_xyzMaxKFP']; } }
/* Particle PNGs (extra sprites). Engine names = gta's final set (2026-10-22 3:47 AM). Each picture becomes one camera-facing,
   alpha-blended ONE-SHOT rule cloned from the pack 16 skull rule (burst only, no continuous emission, no spin).
   Per picture: count (1-64, default 8), size_m (0.05-2.0 m, default 0.3) + the image (file.url | url | src | dataUrl).
   Shared by all pictures: extra-sprite-dir random|sparks|up, extra-sprite-speed 0.1-3.0 (every direction; random is absolute m/s),
   extra-sprite-spread size randomness 0-0.9 (0.15), extra-sprite-life "MIN-MAX" s (1.5-2), extra-sprite-gravity none|fall|float,
   extra-sprite-tint #hex, extra-sprite-opacity, extra-sprite-fade-in (fraction of life), extra-sprite-fade-out (fade start
   fraction; 0 = fade over the whole life), extra-sprite-tex 128|256 (build only; the preview samples the source PNG).
   No copy of the engine maths for these is on the box (no killfx.py there has extra-sprite / sign-motion), so the KFPs below are
   an approximation: TODO-calibrate against gta's killfx.py. Older per-picture UI fields (size %, sizeVar, speed %, life, direction,
   gravity, tint, opacity, fade %) are read as fallbacks when the shared engine params are absent. */
function strHash(t){ let h=2166136261; for(let i=0;i<t.length;i+=Math.max(1,t.length>>12)) h=Math.imul(h^t.charCodeAt(i),16777619); return (h>>>0).toString(36)+'_'+t.length; }
function lifeRange(v,d){ if(Array.isArray(v)&&v.length>=2) return [num(v[0],d[0]),num(v[1],d[1])]; if(typeof v==='number') return [v,v];
  const m=/^\s*([\d.]+)\s*(?:-|–|\.\.|to)\s*([\d.]+)\s*$/.exec(String(v==null?'':v)); if(m) return [+m[1],+m[2]]; const n=parseFloat(v); return isFinite(n)?[n,n]:d; }
function sharedSprite(P){ const g=k=>P['extra-sprite-'+k]!=null?P['extra-sprite-'+k]:P['extra_sprite_'+k.replace(/-/g,'_')]; const S={};
  S.dir=['random','sparks','up'].includes(g('dir'))?g('dir'):null;
  S.speed=g('speed')!=null?Math.max(0.1,Math.min(3,num(g('speed'),1))):null;
  S.spread=g('spread')!=null?Math.max(0,Math.min(0.9,num(g('spread'),0.15))):null;
  S.life=g('life')!=null?lifeRange(g('life'),[1.5,2]):null;
  S.gravity=['none','fall','float'].includes(g('gravity'))?g('gravity'):null;
  S.tint=g('tint')||null; S.opacity=g('opacity')!=null?num(g('opacity'),1):null;
  S.fadeIn=g('fade-in')!=null?num(g('fade-in'),0):null; S.fadeOut=g('fade-out')!=null?num(g('fade-out'),0.6):null;
  const ax=g('spin')!=null?g('spin'):g('spin-axis'); S.spinAxis=['none','flat','turntable','flip'].includes(ax)?ax:null;
  S.spinSpeed=g('spin-speed')!=null?num(g('spin-speed'),180):null; // clamped 30-1440 in extraSpriteRule
  S.tex=g('tex')!=null?(+g('tex')===256?256:128):null; return S; }
function extraSpriteRule(es,i,sparks,SH){
  SH=SH||{}; const f=es.file||{}, tex=SH.tex||(+es.texRes===128?128:256), src=(tex===128&&f.url128)||f.url||f.url128||es.src||es.url||es.dataUrl||null;
  const r=skullRule('extra:'+i,1); r.id='extra_sprite_'+(i+1); r.emitterName=r.id; r.texture={name:'extra_sprite_'+(i+1),key:'extra:'+i+':'+strHash(String(src||'')),src,grid:{cols:1,rows:1}};
  r.emitter.oneShot=1; const K=r.emitter.kfp, P=r.particle.kfp;
  const n=Math.max(1,Math.min(SH.count!=null?24:64,Math.round(num(SH.count!=null?SH.count:es.count,8)))); K['ptxEmitterRule:m_spawnRateOverTimeKFP']=[[0,n,n,0,0]]; // burst count (IsOneShot 1)
  const sz=SH.size_m!=null?Math.max(0.05,Math.min(2,num(SH.size_m,0.55))):es.size_m!=null?Math.max(0.05,Math.min(2,num(es.size_m,0.3))):es.size!=null?(num(es.size,100)>5?0.3*num(es.size,100)/100:num(es.size,0.3)):0.3;
  let sp=SH.spread!=null?SH.spread:es.sizeVar!=null?num(es.sizeVar,15):0.15; if(sp>1) sp/=100; sp=Math.max(0,Math.min(0.9,sp));
  P['ptxu_Size:m_whdMinKFP']=[[0,sz*(1-sp),sz*(1-sp),1,1]]; P['ptxu_Size:m_whdMaxKFP']=[[0,sz*(1+sp),sz*(1+sp),1,1]]; // TODO-calibrate: spread = +/- fraction of size_m
  const L=SH.life||(es.life!=null?lifeRange(es.life,[1.5,2]):[1.5,2]); K['ptxEmitterRule:m_particleLifeKFP']=[[0,Math.max(0.1,Math.min(L[0],L[1])),Math.max(0.1,L[0],L[1]),0.01,0.01]];
  let op=SH.opacity!=null?SH.opacity:num(es.opacity,1); if(op>1) op/=100; op=Math.max(0,Math.min(1,op));
  const tint=hexRgb(SH.tint||es.tint)||[1,1,1];
  let fin=SH.fadeIn!=null?SH.fadeIn:0, fo=SH.fadeOut!=null?SH.fadeOut:es.fade!=null&&isFinite(+es.fade)?1-(+es.fade>1?+es.fade/100:+es.fade):0; // engine default 0 = fade over the whole life
  fin=Math.max(0,Math.min(0.95,fin)); fo=Math.max(0,Math.min(0.99,fo));
  const a=t=>Math.max(0,Math.min(fin>0?t/fin:1,t<=fo?1:(1-t)/(1-fo))), ts=[...new Set([0,fin,fo,1].map(x=>+x.toFixed(4)))].sort((x,y)=>x-y);
  P['ptxu_Colour:m_rgbaMinKFP']=ts.map(t=>[t,...tint,a(t)*op]); P['ptxu_Colour:m_rgbaMaxKFP']=clone(P['ptxu_Colour:m_rgbaMinKFP']); // TODO-calibrate fade keys
  delete r.particle.beh.Rotation; ['m_initialAngleMinKFP','m_initialAngleMaxKFP','m_angleMinKFP','m_angleMaxKFP'].forEach(k=>delete P['ptxu_Rotation:'+k]);
  /* Spin (new, engine side not built): axis flat = in-screen roll, turntable = around the vertical axis (sprite width ~ |cos|),
     flip = around the horizontal axis (height ~ |cos|); in game turntable/flip are faked by squashing the camera-facing sprite (no mirrored back); speed in deg/s (default 180, max 1440), each particle a random direction
     and +/-14 % speed. Param names (gta, being tested): extra-sprite-spin none|flat|turntable|flip, extra-sprite-spin-speed (per-picture
     spinAxis / spinSpeed read as fallback). TODO-calibrate all (names, speed units, start angle) against gta's engine. */
  // gta FINAL (tested): extra-sprite-spin none|flat|turntable|flip, default none; the engine refuses flat for pictures -> none here.
  // extra-sprite-spin-speed 30-1440 deg/s, default 180; the engine's speed varies ~+/-14 % with life -> +/-14 % per particle. TODO-calibrate
  let spAx=SH.spinAxis||(['flat','turntable','flip'].includes(es.spinAxis)?es.spinAxis:'none'); if(spAx==='flat') spAx='none';
  const spV=Math.max(30,Math.min(1440,SH.spinSpeed!=null&&SH.spinSpeed>0?SH.spinSpeed:num(es.spinSpeed,180)));
  if(spAx!=='none'&&spV>0){ r.particle.beh.Rotation={AccumulateAngle:1,SpinBothWays:1}; P['ptxu_Rotation:m_initialAngleMinKFP']=[[0,-180,0,0,0]]; P['ptxu_Rotation:m_initialAngleMaxKFP']=[[0,180,0,0,0]];
    P['ptxu_Rotation:m_angleMinKFP']=[[0,spV*0.86,0,0,0]]; P['ptxu_Rotation:m_angleMaxKFP']=[[0,spV*1.14,0,0,0]]; }
  const dir=SH.dir||(['sparks','random','up'].includes(es.direction)?es.direction:'sparks');
  let spd=SH.speed!=null?SH.speed:num(es.speed,1); if(spd>5) spd/=100;
  applyDirection(r,dir,sparks,{speed:spd,throwM:SH.throwM,lifeMean:(L[0]+L[1])/2,legacy:SH.legacy});
  if(SH.fan!=null) applyFan(r,SH.fan,SH.spray);
  gravityKfp(r,SH.gravity||es.gravity||'none');
  r.extra={spinAxis:spAx,spinSpeed:spV,count:n,size_m:sz,spread:sp,life:L,dir,speed:spd,gravity:SH.gravity||es.gravity||'none',tint:SH.tint||es.tint||null,opacity:op,fadeIn:fin,fadeOut:fo,tex,src:src?(String(src).slice(0,40)+(String(src).length>40?'…':'')):null};
  r.previewOnly=true; notesOf(r).push('extra sprite '+(i+1)+' (approximation, TODO-calibrate vs killfx.py)');
  return r;
}

function resolve(P,opts){
  P=P||{}; opts=opts||{};
  const variant=P['sign-size']==='same'?'same':'grow';
  const BASE=opts.base||window.MM_SIM_BASE, rules=baseRules(variant,BASE), by=id=>rules.find(r=>r.id===id);
  const log=[]; const note=(r,s)=>{ if(!r) return; notesOf(r).push(s); log.push((r.id||'?')+': '+s); };
  /* 1. colours + emissive (killfx.py build(): targets, follow rules, recolour()) */
  const c=k=>hexRgb(P['colour-'+k]);
  const glitterKind=String(P['glitter-kind']||P['glitter-layer']||'');
  const smoke=c('smoke')?snap(c('smoke'),REF.smoke):REF.smoke, sparks=c('sparks')?snap(c('sparks'),REF.sparks):REF.sparks;
  const flash=c('flash')?snap(c('flash'),REF.flash):(c('smoke')?smoke:REF.flash);
  const glitter=glitterKind==='png'?(c('sparks')?sparks:REF.glitter):(c('glitter')?snap(c('glitter'),REF.glitter):(c('sparks')?sparks:REF.glitter));
  const T={smoke,sparks,flash,glitter};
  if(!c('flash')&&c('smoke')&&smoke===REF.smoke) T.flash=REF.flash;
  if(!c('glitter')&&c('sparks')&&sparks===REF.sparks) T.glitter=REF.glitter;
  // Glow layers add light; black adds none. Lift like the export (visibility.js / modmaker/visibility.py).
  const VIS=window.MMVisibility;
  if(VIS) VIS.ADDITIVE.forEach(g=>{ const tg=T[g]; if(!tg) return; const m=Math.max(tg[0],tg[1],tg[2]); if(m<VIS.FLOOR-1e-9) T[g]=m<=1/255?[VIS.FLOOR,VIS.FLOOR,VIS.FLOOR]:tg.map(x=>x*VIS.FLOOR/m); });
  // Proven smoke and flash sit near emissive 12-14.4. Glow above 0.4 lights the cut-off cells of the billow sheet (measured about 43-51 at 1.4). Flash uses this same multiplier.
  let sg=num(P['smoke-glow'],1); if(sg>0.4) sg=0.4; if(sg<0.3) sg=0.3; const kg=num(P['spark-glow'],1), glow={smoke:sg,flash:sg,sparks:kg,glitter:kg};
  for(const [id,grp] of Object.entries(GROUP)){ const r=by(id); const R=REF[grp], Tg=T[grp], g=glow[grp];
    for(const nm of ['ptxu_Colour:m_rgbaMinKFP','ptxu_Colour:m_rgbaMaxKFP']) mapKeys(ptKfp(r,nm),k=>{ const n=xform(k.slice(1,4),R,Tg); k[1]=n[0]; k[2]=n[1]; k[3]=n[2]; });
    if(g!==1) mapKeys(ptKfp(r,'ptxu_Colour:m_emissiveIntensityKFP'),k=>{ k[1]*=g; k[2]*=g; });
    if(Tg!==R||g!==1) note(r,`colour ${grp} -> ${Tg.map(x=>x.toFixed(3)).join(',')}${g!==1?`, emissive x${g}`:''}`); }
  /* 2. flash strength (killfx --flash-strength): flash RGB and emissive x s (inferred from pack 16: 0.2 -> rgb (0.2,0.026,0.166), emissive 5 x 0.4 x 0.2 = 0.4). 0 = no flash */
  let fs=Math.max(0,Math.min(1,num(P['flash-strength'],100)/100)); if(fs>0&&fs<0.45) fs=0.45; const fr=by('sp_flash'); // host FLASH_ON_MIN
  if(fs<1){ for(const nm of ['ptxu_Colour:m_rgbaMinKFP','ptxu_Colour:m_rgbaMaxKFP']) mapKeys(ptKfp(fr,nm),k=>{ k[1]*=fs; k[2]*=fs; k[3]*=fs; });
    mapKeys(ptKfp(fr,'ptxu_Colour:m_emissiveIntensityKFP'),k=>{ k[1]*=fs; k[2]*=fs; }); fr.disabled=fs<=0; note(fr,'flash strength x'+fs); }
  /* 2b. flash texture (shape_art.flash_texture): the one sp_flash particle draws the starburst / star sprite. default = stock glow */
  { const sw=flashSwap(fr,P); if(sw!==fr){ Object.assign(fr,sw); note(fr,'flash texture '+sw.texture.name); } }
  /* 3. smoke (build_neb ops via killfx.py shape()) */
  const S=[by('sp_smoke'),by('sp_smoke_big')];
  if(P['smoke-on']===false) S.forEach(r=>{ mapKeys(emKfp(r,'m_spawnRateOverTimeKFP'),k=>{ k[1]=0; k[2]=0; }); r.disabled=true; note(r,'smoke off (spawn 0)'); });
  // engine (killfx.py shape, test_sign_scale SmokeBigSizeTests): m_sizeScalarKFP x ss where it has keys; sp_smoke_big has none, so its particle whd (x,y,z) x ss
  // 1.2.5 GPU guard (step_layers.smoke_split): puffs never draw past 150 % (the 1.2.4 max); the rest spreads the cloud
  const ssAll=Math.min(2.5,Math.max(0.05,num(P['smoke-size'],100)/100)), ss=Math.min(ssAll,SMOKE_SPRITE_MAX), smokeSpread=ssAll/ss;
  if(ss!==1) S.forEach(r=>{ const k=emKfp(r,'m_sizeScalarKFP'); if(k&&k.length){ k.forEach(x=>{ x[1]*=ss; x[2]*=ss; x[3]*=ss; }); note(r,'smoke size x'+ss); }
    else { for(const nm of ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP']) mapKeys(ptKfp(r,nm),x=>{ x[1]*=ss; x[2]*=ss; x[3]*=ss; }); note(r,'smoke size x'+ss+' (no size scalar keys: whd scaled, as the engine)'); } });
  S.forEach(r=>clampSmokeEdge(r,smokeSpread));
  const so=num(P['smoke-opacity'],100)/100; if(so!==1) S.forEach(r=>{ for(const nm of ['ptxu_Colour:m_rgbaMinKFP','ptxu_Colour:m_rgbaMaxKFP']) mapKeys(ptKfp(r,nm),k=>{ k[4]=Math.min(1,Math.max(0,k[4]*so)); }); note(r,'smoke opacity x'+so); });
  const hang=num(P['timing-hang'],100)/100; if(hang!==1) S.forEach(r=>{ mapKeys(emKfp(r,'m_particleLifeKFP'),k=>{ k[1]*=hang; k[2]*=hang; }); note(r,'hang x'+hang); });
  const drift=num(P['timing-drift'],100)/100; if(drift!==1) S.forEach(r=>{ mapKeys(emKfp(r,'m_speedScalarKFP'),k=>{ k[1]*=drift; k[2]*=drift; }); note(r,'drift x'+drift); });
  // smoke gradient / random shades: the same stops killfx --smoke-gradient / --smoke-random-shades write. Preview uses them too.
  if(P['smoke-colour-mode']==='gradient'&&Array.isArray(P['smoke-gradient'])&&P['smoke-gradient'].length===3){ const G=P['smoke-gradient'].map(hexRgb);
    if(G.every(Boolean)) S.forEach(r=>{ for(const nm of ['ptxu_Colour:m_rgbaMinKFP','ptxu_Colour:m_rgbaMaxKFP']){ const old=ptKfp(r,nm); if(!old) continue;
      const times=[...new Set([0,0.5,1,...old.map(k=>k[0])])].sort((a,b)=>a-b);
      ptKfp(r,nm).splice(0,old.length,...times.map(t=>{ const a=evalKfp(old,t)[3], g=t<=0.5?lerp3(G[0],G[1],t*2):lerp3(G[1],G[2],(t-.5)*2); return [t,...g,a]; })); }
      note(r,'smoke gradient (exported as colour over life)'); }); }
  if(P['smoke-random-shades']) S.forEach(r=>{ mapKeys(ptKfp(r,'ptxu_Colour:m_rgbaMinKFP'),k=>{ for(let i=1;i<4;i++) k[i]*=0.88; }); mapKeys(ptKfp(r,'ptxu_Colour:m_rgbaMaxKFP'),k=>{ for(let i=1;i<4;i++) k[i]=Math.min(1,k[i]*1.12); });
    r.particle.beh.Colour.RGBAMaxEnable=1; note(r,'random shades +-12% (exported when the engine has the flag)'); });
  /* 4. sparks */
  const sp=by('sp_sparks');
  if(P['sparks-on']===false){ mapKeys(emKfp(sp,'m_spawnRateOverTimeKFP'),k=>{ k[1]=0; k[2]=0; }); sp.disabled=true; note(sp,'sparks off'); }
  const sparkAmt=(P['wizard-spark']!=null?num(P['wizard-spark'],0):num(P['spark-amount'],100))/100; if(sparkAmt!==1){ mapKeys(emKfp(sp,'m_spawnRateOverTimeKFP'),k=>{ k[1]*=sparkAmt; k[2]*=sparkAmt; }); note(sp,'amount x'+sparkAmt); }
  // Speed with a Throw distance: the export scales the METRES by Speed, caps them at 4 m and converts them with the drag
  // (MMMotion.sparkThrow = webbridge._scaled_throw + killfx _throw_speeds). This stage used to multiply the 2.5 m speeds
  // by Speed instead (x2 = 10-18 m/s where the export writes 7.78-14.01), so it disagreed with the export and with the
  // finish stage (preview-sim.js applySparkThrow), which already used the capped metres.
  // Without a Throw distance the export's --spark-speed (0.5-2, webbridge NUMERIC_MAP) multiplies the template keys.
  const spd=Math.min(2,Math.max(0.5,num(P['spark-speed'],100)/100));
  let th=null;
  if(P.sparkThrowM!=null&&window.MMMotion&&window.MMMotion.sparkThrow){ try{ th=window.MMMotion.sparkThrow(P); }catch(e){ th=null; } }
  if(th){ mapKeys(emKfp(sp,'m_speedScalarKFP'),k=>{ k[1]=th.min; k[2]=th.max; }); note(sp,'throw '+th.D+' m ('+P.sparkThrowM+' m x'+spd+') -> '+th.min+'-'+th.max); }
  else if(spd!==1){ mapKeys(emKfp(sp,'m_speedScalarKFP'),k=>{ k[1]*=spd; k[2]*=spd; }); note(sp,'speed x'+spd); }
  const len=sparkLengthFactor(P['spark-length']==null?100:P['spark-length']); if(Math.abs(len-1)>1e-9&&P['hs-cone']!==true){ for(const nm of ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP']) mapKeys(ptKfp(sp,nm),k=>{ k[2]*=len; }); note(sp,'streak length x'+len); }
  // Directional cone writes the pt32 streak (types-v1 dir_sparks). Thickness is the filmed
  // curve (8 -> 0.05, 50 -> 0.5, 100 -> 1). Length 130 keeps that Y; 30 and 250 scale it.
  if(P['hs-cone']===true){
    const sz=thicknessFactor(num(P['hs-cone-size'],35)), w=num(P['hs-cone-width'],0.6), spdC=clampConeSpeed(num(P['hs-cone-speed'],2.6)), lifeC=num(P['hs-cone-life'],2.2), rateC=num(P['hs-cone-rate'],80);
    sp.particle.kfp['ptxu_Size:m_whdMinKFP']=[[0,0.8*sz,1.2*sz,0,0],[0.7,0.8*sz,1.2*sz,0,0],[1,0.2*sz,0.2*sz,0,0]];
    sp.particle.kfp['ptxu_Size:m_whdMaxKFP']=[[0,1.8*sz,3*sz,0,0],[0.4,1.8*sz,2.2*sz,0,0],[0.7,1.8*sz,2.2*sz,0,0],[1,0.5*sz,0.5*sz,0,0]];
    const yScale=coneLengthScale(P['spark-length']);
    if(Math.abs(yScale-1)>1e-9){ for(const nm of ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP']) mapKeys(sp.particle.kfp[nm],k=>{ k[2]*=yScale; }); note(sp,'cone length x'+yScale); }
    sp.emitter.kfp['ptxEmitterRule:m_sizeScalarKFP']=[[0,14.38379,18,0,0]];
    sp.emitter.kfp['ptxTargetDomain:m_sizeOuterKFP']=[[0,w,w*3,w,0]];
    sp.emitter.kfp['ptxEmitterRule:m_speedScalarKFP']=[[0,spdC,spdC*1.2/2.6,0,0]];
    sp.emitter.kfp['ptxEmitterRule:m_particleLifeKFP']=[[0,lifeC*0.8/2.2,lifeC,0.01,0.01]];
    sp.emitter.kfp['ptxEmitterRule:m_spawnRateOverTimeKFP']=[[0,rateC*50/80,rateC,0,0]];
    if(sp.emitter.target) sp.emitter.target=Object.assign({}, sp.emitter.target, {type:'Box'});
    // dir_sparks base (types-v1.json): continuous emitter, tiny creation sphere just below the hit, and a Box target 5 m up (2 m by the end) rotated 90 deg:
    // velocity is speed x that target vector, which is what sends the streaks up in a tall fan (the sim had the stock radial burst, so they stayed a puff at the head).
    sp.emitter.oneShot=0;
    sp.emitter.kfp['ptxCreationDomain:m_positionKFP']=[[0,0,0,-0.1,0]];
    sp.emitter.kfp['ptxCreationDomain:m_sizeOuterKFP']=[[0,0.02,0.02,0.02,0]];
    sp.emitter.kfp['ptxCreationDomain:m_sizeInnerKFP']=[[0,0,0,0,0]];
    sp.emitter.kfp['ptxTargetDomain:m_positionKFP']=[[0,0,0,5,0],[1,0,0,2,0]];
    sp.emitter.kfp['ptxTargetDomain:m_rotationKFP']=[[0,90,0,0,0]];
    sp.emitter.kfp['ptxTargetDomain:m_sizeInnerKFP']=[[0,0,0,0,0]];
    sp.emitter.kfp['ptxEmitterRule:m_dampeningScalarKFP']=[[0,100,100,0,0]];
    if(sp.emitter.creation) sp.emitter.creation=Object.assign({}, sp.emitter.creation, {type:'Sphere'});
    // The pack's dir_sparks type (types-v1.json, proven in game 2026-11-05): colour ramp with the alpha fade, emissive 16 -> 0..5, velocity stretch
    // 0.2 -> 0, gravity -2..-1.5, damping. Without these the cone kept the stock yellow, 25-35 emissive and blew out to a white hairline.
    // Default tint = the filmed streak colour (pink-red, sampled from the in-game cone clips); a picked colour replaces it.
    const coneHex=String(P['colour-sparks']||'').toUpperCase(), picked=/^#[0-9A-F]{6}$/.test(coneHex)&&coneHex!=='#8CA6FF'?hexRgb(coneHex):null, ct=picked||CONE_FILM_RGB;
    for(const nm of ['ptxu_Colour:m_rgbaMinKFP','ptxu_Colour:m_rgbaMaxKFP']) sp.particle.kfp[nm]=[[0,ct[0],ct[1],ct[2],1],[0.7,ct[0],ct[1],ct[2],1],[1,ct[0],ct[1],ct[2],0]];
    sp.particle.kfp['ptxu_Colour:m_emissiveIntensityKFP']=[[0,CONE_EMISSIVE[0],CONE_EMISSIVE[0],0,0],[1,0,CONE_EMISSIVE[1],0,0]];
    sp.particle.kfp['ptxu_Size:m_tblrVelScalarKFP']=[[0,0.2,0,0,0],[0.6,0,0,0,0]];
    sp.particle.kfp['ptxu_Acceleration:m_xyzMinKFP']=[[0,0,0,-2.0,0]]; sp.particle.kfp['ptxu_Acceleration:m_xyzMaxKFP']=[[0,0,0,-1.5,0]];
    // Streak length is speed x 0.2 x the Length slider, as the game draws it (filmed 1.8-2.4 m, 20x the width): no 0.3 spark calibration and no 8x-width cap for this rule.
    sp.stretchScale=yScale; sp.streakCap=400; // the Length slider scales the whole streak (130 = the filmed one)
    sp.widthGain=CONE_WIDTH_GAIN; // drawn width only: the whd keys stay the writer's (tests/test_proven_nametag_sparks.js pins them). Filmed 35 is ~0.18 m, the sim drew 0.064
    sp.simGain=1; // the colour reaches the screen as authored (hue held): the red sheet in game stays red, the stock emissive x exposure would clip it to white
    if(picked) note(sp,'cone colour '+coneHex);
    note(sp,'cone size x'+sz);
  }
  const sparkSpin=num(P['hs-sparks-spin'],0);
  if(sparkSpin>1e-6){ const rate=Math.min(sparkSpin, 845.5814/1.14);
    const B=sp.particle.beh=sp.particle.beh||{};
    B.Rotation=Object.assign({}, B.Rotation||{}, {AccumulateAngle:1, InitRotationMode:0, UpdateRotationMode:0});
    const K=sp.particle.kfp;
    K['ptxu_Rotation:m_initialAngleMinKFP']=[[0,-180,0,0,0]];
    K['ptxu_Rotation:m_initialAngleMaxKFP']=[[0,180,0,0,0]];
    const nat=naturalOn();
    K['ptxu_Rotation:m_angleMinKFP']=[[0,nat?-Math.min(845.5814,rate*1.3):rate*0.86,0,0,0]];   // natural movement: both ways (= natural_motion.flat_rates); off: 1.9.2
    K['ptxu_Rotation:m_angleMaxKFP']=[[0,nat? Math.min(845.5814,rate*1.3):rate*1.14,0,0,0]];
    sp.sparkSpin=true; note(sp,'spin '+rate+' deg/s'); }
  /* spark fall = acceleration z x fall on keys whose z is not 0. spark-drag multiplies ptxu_Dampening (killfx --spark-drag). */
  const fall=num(P['spark-fall'],1);
  if(fall!==1){ for(const nm of ['ptxu_Acceleration:m_xyzMinKFP','ptxu_Acceleration:m_xyzMaxKFP']) mapKeys(ptKfp(sp,nm),k=>{ if(k[3]!==0) k[3]*=fall; }); note(sp,'fall x'+fall); }
  const drag=num(P['spark-drag'],1);
  if(drag!==1){ for(const nm of ['ptxu_Dampening:m_xyzMinKFP','ptxu_Dampening:m_xyzMaxKFP']) mapKeys(ptKfp(sp,nm),k=>{ k[1]*=drag; k[2]*=drag; k[3]*=drag; }); note(sp,'drag x'+drag); }
  const lifePct=num(P['spark-duration'],150), lifeScale=Math.max(0.5,Math.min(3,lifePct/100));
  if(lifeScale!==1){ mapKeys(emKfp(sp,'m_particleLifeKFP'),k=>{ k[1]*=lifeScale; k[2]*=lifeScale; }); note(sp,'duration x'+lifeScale); }
  // Straight / Narrow: the cone is written last (applySparkCone in applyMotionPreset), as the export does, so the picture copies keep the round burst.
  const gl=by('sp_glitter');
  // PNG mode draws only the picture. Amount counts those copies. The glitter glow stays off.
  // test4c: with a PNG the stock glitter is off unless the Glitter switch is ON (glitter-on true); then both are drawn, as the pack ships both.
  if(glitterKind==='png'&&P['glitter-on']!==true){ if(gl){ gl.disabled=true; note(gl,'png: glitter is not drawn (Glitter switch off)'); } }
  else if(glitterKind==='png'){ if(gl){ applyBurstMotion(gl, P); clampGlitterSpawn(gl); note(gl,'png + Glitter ON: stock glitter drawn too'); } }
  else if(P['motion-preset']!=='firework'){
    const ga=(P['wizard-burst']!=null?num(P['wizard-burst'],0):num(P['glitter-amount'],100))/100; if(ga!==1){ mapKeys(emKfp(gl,'m_spawnRateOverTimeKFP'),k=>{ k[1]*=ga; k[2]*=ga; }); if(ga<=0) gl.disabled=true; note(gl,'amount x'+ga); }
    const gs=num(P['glitter-size'],100)/100;
    if(gs!==1){ for(const nm of ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP']) mapKeys(ptKfp(gl,nm),k=>{ k[1]*=gs; k[2]*=gs; }); note(gl,'size x'+gs); }
    applyBurstMotion(gl, P);
    clampGlitterSpawn(gl);
  }
  /* 5. sign */
  const sgn=by('sp_sign');
  if(P['sign-on']===false){ if(sgn) sgn.disabled=true; }
  else if(sgn){
  // engine template: sign creation-domain rotation 0 (the box's copy of the template had z 90; engine rules are the truth)
  if(sgn.emitter.kfp['ptxCreationDomain:m_rotationKFP']) sgn.emitter.kfp['ptxCreationDomain:m_rotationKFP']=[[0,0,0,0,0]];
  if(variant==='same') note(sgn,'--backup: one fixed size at all distances');
  const sc=Math.min(2,Math.max(0.5,num(P['sign-scale'],100)/100)); if(sc!==1){ for(const nm of ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP']) mapKeys(ptKfp(sgn,nm),k=>{ k[1]*=sc; k[2]*=sc; }); note(sgn,'sign size x'+sc); }
  { // the export's glow keys: the template's, or killfx SIGN_PULSE (two glow pulses) with timing-pulse, opening steadied as
    // host_motion.steady_sign_glow does (1.7.4 tagglow). Template baseline is 2, so the preview shows the curve as a brightness ratio.
    // Punch / expand / glow-flicker get their own keys from bakeSignMotion below, as killfx writes them.
    sgn.particle.kfp['ptxu_Colour:m_emissiveIntensityKFP']=steadySignGlow(signGlowKeys(P));
    if(P['timing-pulse']===true) note(sgn,'pulse (two glow pulses)'); }
  // Float height: the export scales the same launch speed (modmaker/host_motion.py sign_float). Launch and Float set their own.
  const rise=Math.max(0,Math.min(2,num(P['timing-rise'],100)/100)); if(rise!==1&&!['launch','float'].includes(P['motion-preset'])){ signFloat(sgn,rise); note(sgn,'float height x'+rise); } // the export clamps timing-rise to 200 %
  { const TA=window.MMTagAnchorSim; if(TA) TA.applyRule(sgn,P); }   // name tag Height / Opacity / Stick (tag_anchor.py), after the float
  sgn.texture.key='sign';
  }
  /* 6. shape substitutions (needsEngine: retarget TextureName; TexFrameID 0..0, AnimateTexture off) */
  const SD=window.SHAPES_DATA, item=id=>id&&SD&&(SD.items||[]).find(i=>i.id===id);
  const sm=item(P['shape-smoke']); if(sm&&(sm.texturePng256||sm.tex256)){ S.forEach(r=>{ r.texture={name:'shape_'+sm.id,key:'shape:'+sm.id,src:sm.texturePng256||sm.tex256,grid:{cols:1,rows:1}}; r.particle.head.TexFrameIDMin=0; r.particle.head.TexFrameIDMax=0; delete r.particle.beh.AnimateTexture; r.previewOnly=true; note(r,'shape '+sm.id+' (needsEngine)'); }); }
  const sk=item(P['shape-sparks']); if(sk&&!sk.spritePreset&&(sk.texturePng256||sk.tex256)){ /* ui-kit-spark-type.patch: a Particles type (spritePreset) is the engine's ADDED kill emitter, not a spark/glitter retexture */ const r=/^sp_sparks/.test(sk.rule||'')?sp:gl; r.texture={name:'shape_'+sk.id,key:'shape:'+sk.id,src:sk.texturePng256||sk.tex256,grid:{cols:1,rows:1}}; r.particle.head.TexFrameIDMin=0; r.particle.head.TexFrameIDMax=0; r.previewOnly=true; note(r,'shape '+sk.id+' (needsEngine)'); }
  /* 7. add-on look (pack 16 skull rule) + extraSprites[] — inserted before the sign, like pack 16's event order */
  const extras=[]; const look=P['addon-look'];
  const dirP=P['extra-sprite-dir']||(P.extraSprite&&P.extraSprite.direction)||P['extraSprite.direction']||'sparks';
  if(look){ const fr=(window.ADDON_SPRITES&&window.ADDON_SPRITES[look])||[]; const r=skullRule('addon:'+look,Math.max(1,fr.length)); r.texture.frames=fr.length;
    if(dirP!=='sparks'||true) applyDirection(r,dirP,sp); if(dirP==='random') gravityKfp(r,'none'); if(dirP==='up') gravityKfp(r,'float'); r.addon=look; extras.push(r); log.push('addon '+look+' dir '+dirP); }
  const ES=Array.isArray(P.extraSprites)?P.extraSprites:Array.isArray(P['extra-sprites'])?P['extra-sprites']:Array.isArray(P['extra-sprite'])?P['extra-sprite']:Array.isArray(P.extra_sprite)?P.extra_sprite:[]; // 'extra-sprite' = gta's final list param (sprite-fields.js)
  const SHX=sharedSprite(P); SHX.throwM=P.pictureThrowM!=null?num(P.pictureThrowM,1):null; SHX.legacy=!!P['extra-sprite-legacy-speed'];
  // Particle-step sliders (particle-gravity / flow / speed / spin / size-var / motion). They used to
  // update the host only, so the sim kept the old burst, or a later host rewrite dropped the picture
  // url and the particles vanished. Fold them onto the sprite that is already there. Never clear src.
  const particleStep=P['particle-kind']!=null||P['particle-category']!=null||P['particle-speed']!=null||P['particle-flow']!=null||P['particle-gravity']!=null||P['particle-spin']!=null||P['particle-size-var']!=null||P['particle-size']!=null||P['particle-opacity']!=null||P['particle-spread']!=null||P['particle-motion']!=null||P['particle-spray']!=null;
  if(particleStep&&P['particles-on']!==false){
    const spray=['exit','back','burst'].includes(P['particle-spray'])?P['particle-spray']:'exit';
    SHX.spray=spray;
    SHX.dir=spray==='burst'?'random':'sparks';
    SHX.fan=Math.max(20,Math.min(360,num(P['particle-spread'],140)));
    SHX.count=Math.min(24,Math.max(1,Math.round(num(P['particle-flow'],100)/100*12)));
    const speed=Math.max(0.1,Math.min(3,num(P['particle-speed'],1)));
    SHX.speed=speed; SHX.spread=Math.max(0,Math.min(0.9,num(P['particle-size-var'],0.3)));
    SHX.size_m=Math.max(0.05,Math.min(2,num(P['particle-size'],0.55)));
    let op=num(P['particle-opacity'],100); if(op>1) op/=100; SHX.opacity=Math.max(0.4,Math.min(1,op));
    SHX.fadeOut=0.95; // engine fade-out 0 fades across the whole life, so 100% would still look see-through
    const g=num(P['particle-gravity'],1), motion=P['particle-motion']||'fall';
    SHX.gravity=!(g>0)?'none':motion==='float'?'float':'fall';
    const spin=Math.max(0,Math.min(540,num(P['particle-spin'],0)));
    SHX.spinAxis=spin>0?'flip':'none'; if(spin>0) SHX.spinSpeed=spin;
    SHX.throwM=Math.max(0.2,Math.min(4,speed)); if(!SHX.life) SHX.life=[1.5,2];
  }
  if(P['particles-on']!==false) ES.slice(0,3).forEach((es,i)=>{ if(es&&es.enabled!==false){ const local=Object.assign({},SHX);
    if(es.count!=null) local.count=+es.count; if(es.size_m!=null) local.size_m=+es.size_m; if(es.tint) local.tint=es.tint;
    if(es.opacity!=null) local.opacity=+es.opacity>1?+es.opacity/100:+es.opacity;
    extras.push(extraSpriteRule(es,i,sp,local)); } });
  if(glitterKind==='png'){
    const url=s=>/^(data:|blob:|https?:|file:)/i.test(String(s||''))?String(s):'';
    const fileSrc=value=>{ if(!value) return ''; if(typeof value==='object') return url(value.url)||url(value.path); return url(value); };
    const src=fileSrc(P['particle-png'])||fileSrc(P['glitter-png']);
    const amt=pictureAmount(P);
    if(src&&amt>0){
      const PIC=window.MMPicture;
      const size=PIC?PIC.metres(P):Math.max(0.1,Math.min(0.8,num(P['particle-size'],0.3))); // controls.json, as exported
      const count=PIC?PIC.count(P):Math.max(1,Math.min(24,Math.round(8*Math.max(0,Math.min(300,amt))/100)));
      const speed=Math.max(0.1,Math.min(3,num(P['particle-speed'],1)));
      // Solid, like the export: the picture ignores Opacity (ref-17 skull alpha 1).
      const rule=extraSpriteRule({name:'picture',file:{url:src},count:count,size_m:size}, extras.length, sp, {count:count,size_m:size,spread:0,tint:'#FFFFFF',opacity:1,dir:'random',gravity:'none',speed:speed,life:[1.5,2],spinAxis:'none'});
      const band=PIC?PIC.band(P):skullBand(size), pic=rule.particle.kfp, z=1, w=1;
      pic['ptxu_Size:m_whdMinKFP']=[[0,band[0],band[0],z,w],[1,band[0],band[0],z,w]];
      pic['ptxu_Size:m_whdMaxKFP']=[[0,band[1],band[1],z,w],[1,band[1],band[1],z,w]];
      pic['ptxu_Colour:m_emissiveIntensityKFP']=[[0,1,1,0,0]];
      rule.particle.head.BlendSet=0; rule.particle.head.DiffuseMode=0; rule.particle.head.IsLit=0;
      rule.particle.head.LightingMode=2; rule.particle.head.ShaderTemplateTechniqueID=3; rule.particle.head.ShaderTechnique='RGBA_soft';
      // The export's picture rule (modmaker/picture_rule.py align): start 0.05, throw sphere 1 / 0.85, 3.21671-5.79369 m/s
      // (a 2.5 m throw, the in-game spreadfix1 candidate),
      // 1.5-2 s. The shared Speed slider does not reach the picture (align resets it); My picture has its own sliders.
      const EK=rule.emitter.kfp;
      EK['ptxCreationDomain:m_rotationKFP']=[[0,90,0,0,0]];
      EK['ptxCreationDomain:m_sizeOuterKFP']=[[0,0.05,0.05,0.05,0]];
      EK['ptxCreationDomain:m_sizeInnerKFP']=[[0,0,0,0,0]];
      EK['ptxTargetDomain:m_sizeOuterKFP']=[[0,1,0,0,0]];
      EK['ptxTargetDomain:m_sizeInnerKFP']=[[0,0.85,0,0,0]];
      EK['ptxTargetDomain:m_positionKFP']=[[0,0,0,0,0]];
      EK['ptxEmitterRule:m_speedScalarKFP']=[[0,3.21671,5.79369,0,0]];
      EK['ptxEmitterRule:m_particleLifeKFP']=[[0,1.5,2,0.01,0.01]];
      rule.emitter.creation={type:'Cylinder',world:1,pointRel:0};
      rule.emitter.target={type:'Sphere',world:1,pointRel:1};
      applyPictureControls(rule,P);
      pictureTurn(rule);
      rule.texture.name='ptfx_sp_picture'; rule.particle.texture='ptfx_sp_picture';
      rule.picture=true;
      extras.push(rule);
    }
  }
  if(sgn) rules.splice(rules.indexOf(sgn),0,...extras); else rules.push(...extras);
  applyMotionPreset(rules,P,log);
  rules.forEach(clampSmokeFrames);
  if(window.MMEventBudget){ const pics=ES.map(es=>es&&es.name).filter(Boolean);
    const budget=window.MMEventBudget.assess({hasSign:!!(P.sign&&P.sign.path), flashOn:num(P['flash-strength'],100)!==0, glitterZero:num(P['glitter-amount'],100)===0, pictures:pics, keep:P['event-keep']||[]});
    const drop={}; (budget.dropped||[]).forEach(id=>{ drop[id]=1; }); rules.forEach(r=>{ if(r&&drop[r.id]) r.disabled=true; }); }
  /* 8. blood: bloodfx.dat COL_TINT is the DECAL tint (splat colour); the blood particles keep their own colours (RGBCanTint 0) */
  const splat=hexRgb(P['colour-splat']);
  const rawDist=P['blood-distance'];
  const bloodMetres=(rawDist==null||rawDist===''||rawDist==='stock')?null:+rawDist;
  return {version:1,source:'js',neutral:!!(BASE&&BASE.neutral),baseSource:BASE&&BASE.source,params:P,signVariant:variant,splat:splat||[200/255,170/255,0],bloodMetres:isFinite(bloodMetres)?bloodMetres:null,rules,log};
}
// Stock ent_brk_banknotes size key is about 0.98 m. Glitter size % is a multiplier
// (UI 100 -> 1), so the default Money burst stays near a metre, not 0.98 x 100.
const STOCK_NOTE_M=0.98;
function burstTouched(P){
  // Present-but-default sliders are not a burst edit. Real-fx rules already carry the export;
  // rewriting them on every frame added spin and crushed the glitter amount.
  const d={'particle-speed':1,'particle-spin':360,'particle-gravity':1,'particle-motion':'fall','particle-flow':100,
    'particle-spread':140,'particle-spray':'exit','particle-opacity':100,'particle-size':0.3,'particle-size-var':0.3};
  return Object.keys(d).some(k=>{ if(!P||P[k]==null) return false; const v=P[k], b=d[k];
    if(typeof b==='number') return Math.abs(+v-b)>1e-6; return String(v)!==String(b); });
}
function applyBurstMotion(gl, P, picture){   // picture: the slot shows My picture (= glitter_png._apply_motion picture=True)
  if(!gl||!gl.particle||!gl.particle.kfp||gl._burstMotion) return gl;
  P=P||{};
  // The export aims the fan on every glitter pack, including an untouched look. Match it
  // before the default early-out, which only skips size, flow and gravity rewrites.
  // 1.9.3: a Glitter movement (burst_moves.write) is written after the burst sliders, so its birth place, aim, speed and push win.
  const flies=!picture&&gl.id==='sp_glitter'&&!!layerMoveOf(P,'glitter');
  const firework=P['motion-preset']==='firework', presetOwns=firework||flies||['launch','float'].includes(P['motion-preset']);
  if(!gl._fanAimed&&!firework&&!flies){
    const spray=['exit','back','burst'].includes(P['particle-spray'])?P['particle-spray']:'exit';
    applyFan(gl, num(P['particle-spread'],140), spray, presetOwns);
    gl._fanAimed=1;
  }
  const spinNow=Math.max(0,Math.min(540,num(P['particle-spin'],0)));
  const styleNow=['none','flat','turntable','flip'].includes(P['particle-spin-style'])?P['particle-spin-style']:(spinNow>0&&Math.abs(spinNow-360)>1e-6?'flat':'none');
  if(picture||(styleNow!=='none'&&spinNow>0)) naturalTurn(gl,styleNow!=='none'&&spinNow>0?spinNow:0);   // natural movement (= glitter_png apply): any start angle, both ways; a picture drifts without spin
  if(styleNow!=='none'&&spinNow>0){
    if(styleNow==='turntable'||styleNow==='flip') gl.extra=Object.assign({},gl.extra,{spinAxis:styleNow,spinSpeed:spinNow}); }
  if(!presetOwns){ const g0=num(P['particle-gravity'],1), mot=P['particle-motion']||'fall';
    const grav0=!(g0>0)?'none':mot==='float'?'float':'fall';
    gravityKfp(gl, grav0);
    if(grav0!=='none'&&g0!==1){ for(const nm of ['ptxu_Acceleration:m_xyzMinKFP','ptxu_Acceleration:m_xyzMaxKFP']) mapKeys(ptKfp(gl,nm),k=>{ k[3]*=g0; }); } }
  if(!burstTouched(P)) return gl;
  gl._burstMotion=1;
  // Launch / Float / Firework: the export writes the burst motion first and the preset last (host_motion.apply), so
  // the preset's speed, gravity and target win. Host rules already carry the preset; leave those to it. Firework
  // also owns the count and both domains.
  const sizeMul=num(P['particle-size'],0.55)/0.55;
  if(Math.abs(sizeMul-1)>1e-3){ for(const nm of ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP']) mapKeys(ptKfp(gl,nm),k=>{ k[1]*=sizeMul; k[2]*=sizeMul; }); }
  const vary=Math.max(0,Math.min(0.9,num(P['particle-size-var'],0.3)));
  fitWhd(gl, vary);
  const speed=Math.max(0.1,Math.min(3,num(P['particle-speed'],1)));
  // Stock glitter has no speed key. Cone and Exit/Back/Burst aim a direction; without a speed they sit still.
  const speedKeys=emKfp(gl,'m_speedScalarKFP');
  if(presetOwns){}
  else if(!speedKeys) gl.emitter.kfp['ptxEmitterRule:m_speedScalarKFP']=[[0,speed,speed,0,0]];
  else if(speed!==1) mapKeys(speedKeys,k=>{ k[1]*=speed; k[2]*=speed; });
  const g=num(P['particle-gravity'],1), motion=P['particle-motion']||'fall';
  const grav=!(g>0)?'none':motion==='float'?'float':'fall';
  if(!presetOwns){ gravityKfp(gl, grav);
    if(grav!=='none'&&g!==1){ for(const nm of ['ptxu_Acceleration:m_xyzMinKFP','ptxu_Acceleration:m_xyzMaxKFP']) mapKeys(ptKfp(gl,nm),k=>{ k[3]*=g; }); } }
  const spin=Math.max(0,Math.min(540,num(P['particle-spin'],0)));
  const spinStyle=['none','flat','turntable','flip'].includes(P['particle-spin-style'])?P['particle-spin-style']:(spin>0&&Math.abs(spin-360)>1e-6?'flat':'none');
  if(picture||(spinStyle!=='none'&&spin>0)) naturalTurn(gl,spinStyle!=='none'&&spin>0?spin:0);   // natural movement (= glitter_png apply): any start angle, both ways; a picture drifts without spin
  if(spinStyle!=='none'&&spin>0){
    if(spinStyle==='turntable'||spinStyle==='flip') gl.extra=Object.assign({},gl.extra,{spinAxis:spinStyle,spinSpeed:spin}); }
  const flow=Math.max(0.05,Math.min(3,num(P['particle-flow'],100)/100));
  if(!firework){
    if(flow!==1) mapKeys(emKfp(gl,'m_spawnRateOverTimeKFP'),k=>{ k[1]*=flow; k[2]*=flow; });
    clampGlitterSpawn(gl);
    const spray=['exit','back','burst'].includes(P['particle-spray'])?P['particle-spray']:'exit';
    if(!flies) applyFan(gl, num(P['particle-spread'],140), spray, presetOwns); }
  let op=num(P['particle-opacity'],100); if(op>1) op/=100; op=Math.max(0.4,Math.min(1,op));
  if(op!==1){ for(const nm of ['ptxu_Colour:m_rgbaMinKFP','ptxu_Colour:m_rgbaMaxKFP']) mapKeys(ptKfp(gl,nm),k=>{ k[4]=Math.min(1,Math.max(0,k[4]*op)); }); }
  gl.previewOnly=true;
  if(!Array.isArray(gl.notes)) gl.notes=[];
  gl.notes.push('burst '+grav+' spin '+spin+' flow x'+flow);
  return gl;
}
function applyPictureBurst(gl, gs, P){
  if(!gl||!gl.particle||!gl.particle.kfp) return gl;
  P=P||{};
  gs=isFinite(gs)?Math.max(0.08,Math.min(2,gs)):1;
  if(!gl._burstMotion){ for(const nm of ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP']) mapKeys(ptKfp(gl,nm),k=>{ k[1]*=gs; k[2]*=gs; }); }
  applyBurstMotion(gl, P, true);
  const fileSrc=value=>{ if(!value) return ''; if(typeof value==='string') return value; if(typeof value==='object') return value.url||value.path||''; return ''; };
  const src=fileSrc(P['glitter-png'])||fileSrc(P['particle-png']);
  if(src) gl.texture={name:'ptfx_sp_picture',key:'shape:my-picture',src:src,grid:{cols:1,rows:1},role:'art'};
  if(gl.particle.head){ gl.particle.head.BlendSet=0; gl.particle.head.DiffuseMode=0; }
  if(!Array.isArray(gl.notes)) gl.notes=[];
  gl.notes.push('my picture x'+gs);
  return gl;
}
function applyMoneyBurst(){ return null; }
/* My picture controls: the same value-only sp_picture edits modmaker/picture_controls.py writes after align.
   Defaults change nothing. Speed <= 12 m/s, alpha keeps its peak 1, the flip's size keys stay inside 12. */
const PICTURE_SLIDERS={'picture-spread':[25,300,100],'picture-speed':[20,120,100],'picture-gravity':[-100,100,0],'picture-drag':[25,300,100],
  'picture-life':[50,200,100],'picture-fade':[0,90,0],'picture-flip':[0,360,0]};
function pictureSlider(P,k){ const s=PICTURE_SLIDERS[k]; let v=num(P[k],s[2]); if(!Number.isFinite(v)) v=s[2]; return Math.min(s[1],Math.max(s[0],v)); }
function spinWave(tps,life){ const q=1/(4*tps*life), ks=[]; let i=0; while(i*q<1-1e-6){ ks.push([r6(i*q),i%2===0?1:0]); i++; }
  const f=1/q-(i-1), a=ks[ks.length-1][1]; ks.push([1,a+((a===1?0:1)-a)*f]); return ks; }
function mergedWave(wave,base){ const ts=wave.map(k=>k[0]); base.forEach(t=>{ if(ts.every(u=>Math.abs(t-u)>0.01)) ts.push(t); }); return ts.sort((a,b)=>a-b); }
function flipSpeed(deg,life,base){ let best=0; for(let d=15; d<=deg+1e-9; d+=15){ if(mergedWave(spinWave(d/360,life),base).length>12) break; best=d; } return best?Math.min(deg,best):0; }
function applyPictureControls(r,P){
  if(!r||!r.emitter||!r.particle) return r; P=P||{}; const c=k=>pictureSlider(P,k), EK=r.emitter.kfp, K=r.particle.kfp;
  const life=c('picture-life')/100; if(Math.abs(life-1)>1e-9) mapKeys(EK['ptxEmitterRule:m_particleLifeKFP'],k=>{ k[1]*=life; k[2]*=life; });
  const L=EK['ptxEmitterRule:m_particleLifeKFP'], lifeS=L&&L.length?(L[0][1]+L[0][2])/2:1.75;
  const f=c('picture-spread')/100; if(Math.abs(f-1)>1e-9) ['ptxTargetDomain:m_sizeOuterKFP','ptxTargetDomain:m_sizeInnerKFP','ptxCreationDomain:m_sizeOuterKFP'].forEach(nm=>mapKeys(EK[nm],k=>{ k[1]*=f; k[2]*=f; k[3]*=f; }));
  const sp=c('picture-speed')/100; if(Math.abs(sp-1)>1e-9) mapKeys(EK['ptxEmitterRule:m_speedScalarKFP'],k=>{ k[1]=Math.min(12,k[1]*sp); k[2]=Math.min(12,k[2]*sp); });
  const g=c('picture-gravity')/100; if(Math.abs(g)>1e-9){ const a=Math.abs(g), lo=g<0?[0,0,-4,0]:[0,0,0.3,0], hi=g<0?[0,0,-2,0]:[0,0,0.8,0];
    K['ptxu_Acceleration:m_xyzMinKFP']=[[0,...lo.map(x=>x*a)]]; K['ptxu_Acceleration:m_xyzMaxKFP']=[[0,...hi.map(x=>x*a)]]; }
  // Air drag is not written. The game ignores it, so the preview leaves the exported dampening alone.
  const fade=c('picture-fade')/100; if(fade>1e-9) ['ptxu_Colour:m_rgbaMinKFP','ptxu_Colour:m_rgbaMaxKFP'].forEach(nm=>{ const ks=K[nm]; if(!ks||!ks.length) return; const k0=ks[0];
    K[nm]=[[0,k0[1],k0[2],k0[3],k0[4]],[r6(fade),k0[1],k0[2],k0[3],k0[4]],[1,k0[1],k0[2],k0[3],0]]; });
  let flip=c('picture-flip');
  let spinStyle=['none','turntable','flip','random'].includes(P['picture-spin-style'])?P['picture-spin-style']:'';
  if((spinStyle===''||spinStyle==='none')&&flip>1e-9) spinStyle='flip';
  if(!spinStyle) spinStyle='none';
  if(spinStyle==='none') flip=0;
  if(flip>1e-9){ const base=(K['ptxu_Size:m_whdMinKFP']||[]).map(k=>k[0]), speed=flipSpeed(flip,lifeS,base);
    if(speed>0){ const half=spinStyle==='random'?flipSpeed(Math.max(15,speed*0.5),lifeS,base):speed;
      ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'].forEach(nm=>{ const ks=K[nm]; if(!ks||!ks.length) return; const comp=i=>ks.map(k=>[k[0],k[i]]);
        const other=spinStyle==='random'&&nm.indexOf('Max')>=0, tall=spinStyle==='turntable'||other, wave=spinWave((other?half:speed)/360,lifeS);
        K[nm]=mergedWave(wave,ks.map(k=>k[0])).map(t=>{ const w=interpPts(comp(1),t), h=interpPts(comp(2),t), raw=interpPts(wave,t), s=other?1-raw:raw;
          return [t,tall?w:r6(w*s),tall?r6(h*s):h,interpPts(comp(3),t),interpPts(comp(4),t)]; }); }); } }
  return r; }
function lerp3(a,b,t){ return a.map((v,i)=>v+(b[i]-v)*t); }
function evalKfp(keys,t){ // linear between keys, clamped (spec sec. 2)
  if(!keys||!keys.length) return null; if(t<=keys[0][0]) return keys[0].slice(1);
  for(let i=1;i<keys.length;i++){ const a=keys[i-1], b=keys[i]; if(t<=b[0]){ const f=b[0]>a[0]?(t-a[0])/(b[0]-a[0]):1; return [1,2,3,4].map(j=>a[j]+(b[j]-a[j])*f); } }
  return keys[keys.length-1].slice(1);
}
function skullBand(metres){
  // Reference 0.255-0.345 m at 0.3 m, scaled, and kept inside 0.25-2.
  metres=Math.max(0.25,Math.min(2,num(metres,0.3)));
  const ratio=0.345/0.255, scale=metres/0.3;
  let lo=0.255*scale, hi=0.345*scale;
  if(lo<0.25){ lo=0.25; hi=Math.min(2,0.25*ratio); }
  if(hi>2){ hi=2; lo=Math.max(0.25,2/ratio); }
  return [lo, hi];
}
/* Motion presets and the name-tag float height: the same value-only edits modmaker/host_motion.py writes
   after killfx (launch / shake / float; Classic changes nothing). Speeds stay at or under 12 m/s. */
const MOTION_SLIDERS={'launch-height':[1.5,30,3.5],'launch-width':[0,100,30],'launch-hang':[100,250,150],'shake-strength':[25,200,100],
  'shake-length':[50,300,100],'float-height':[1,8,3],'float-drift':[25,200,100],
  'fw-height':[2,30,3.5],'fw-rise':[50,100,80],'fw-burst-size':[2,6,4],'fw-burst-width':[1,2,1],'fw-burst-shape':[0,1,0],
  'fw-variety':[0,100,0],'fw-burst-count':[12,100,60],'fw-life':[0.7,3,1.8],'fw-crackle':[0,100,50],'fw-delay':[0,1,0],'fw-trail':[0,1,1],'fw-tag-pop':[0,1,1],'fw-tag-hold':[0.2,1.2,0.6],'fw-in-out':[0,1,0],
  'ln-height':[0,12,6]};
function motionSlider(P,k){ const s=MOTION_SLIDERS[k]; let v=num(P[k],s[2]); if(!Number.isFinite(v)) v=s[2]; return Math.min(s[1],Math.max(s[0],v)); }
function launchSpeed(h,k,T){ return h*k/(1-Math.exp(-k*T)); }
function launchDrag(h,T){ let lo=0.05,hi=3; for(let i=0;i<60;i++){ const m=(lo+hi)/2; if(launchSpeed(h,m,T)>12) hi=m; else lo=m; } return Math.floor(lo*1e4)/1e4; }
/* Firework (host_motion.apply_firework): the shell (sparks) rises for t s, the burst and the flash go off at tb s.
   The kill effect is lengthened to cover it and every event keeps its timing in seconds. */
const r4=x=>Math.round(x*1e4)/1e4;
const SHELL_CLIMB=0.45, SHELL_LIFE=0.55, SHELL_SPEED_CAP=14.5, SHELL_MIN_DURATION=1.8, PEAK_END=0.90;
// Model 2 locks the height as the writer does (primary_fx.apply_h12: 1.2, no slider clamp, host_motion.firework_timing).
function fireworkTiming(P){ const lock=P&&P.__fwHeightLock, h=Number.isFinite(+lock)&&lock!=null?Math.max(0,+lock):motionSlider(P,'fw-height'), delay=motionSlider(P,'fw-delay');
  const climb=Math.max(SHELL_CLIMB, h/SHELL_SPEED_CAP), speed=r4(Math.min(SHELL_SPEED_CAP, climb?h/climb:0));
  const life=r4(climb);
  return {h,t:life,drag:0,speed,delay,tb:delay+climb,climb,burstLife:motionSlider(P,'fw-life')}; }
function g6(v){ const n=Number(Number(v).toPrecision(6)); return n===0?0:n; }
function shellSpawn(life){ if(life<=SHELL_LIFE+1e-6) return [80,120]; const k=SHELL_LIFE/life; return [g6(80*k),g6(120*k)]; }
function burstAim(shape){ const oz=shape<0.5?0.15:1; return {z:-0.15,outer:[1,1,oz],inner:[0.85,0.85,0.85*oz]}; }
function varietyFactor(v){ v=+v; if(!Number.isFinite(v)) v=0; return Math.min(1,Math.max(0,v/100)); }
function fireworkBurst(P,picture,window_){
  const scale=motionSlider(P,'fw-burst-size')*motionSlider(P,'fw-burst-width')/4, count=Math.floor(motionSlider(P,'fw-burst-count')+0.5);
  const hi=Math.min(12,r4(3.6*scale)), lo=Math.min(hi,r4(3*scale));
  const n=picture?Math.min(24,count):r4(count/Math.max(1e-3,window_));
  const v=varietyFactor(motionSlider(P,'fw-variety')), aim=burstAim(motionSlider(P,'fw-burst-shape'));
  // variety 0 keeps 3.0-3.6 scaled; 100 pulls the slow end to 35% of the fast end (chaos.adjust).
  const sLo=Math.min(hi, lo*(1-v)+0.35*hi*v);
  return {speed:[r4(sLo),r4(hi)],life:[r4(1.2*(1-0.15*v)),r4(1.5*(1+0.15*v))],spawn:[n,n],
    aim,inner:aim.inner.map(x=>x*(1-v)),creation:(0.2)*(1-v)+0.45*v,tumble:0.45*v,
    accel:[0-1.2*v,0-1.2*v,-1.6-0.8*v,0+1.2*v,0+1.2*v,-0.8+0.8*v]}; }
function crackleTimes(){ const ts=[0,0.35]; let t=0.4; while(t<0.97&&ts.length<11){ ts.push(r6(t)); t+=0.08; } return ts.concat([1]); }
function crackleKeys(ks,crackle){ if(!(crackle>1e-9)||!ks||!ks.length) return ks; const [x,y,z,w]=ks[0].slice(1), c=v=>r6(Math.min(6,Math.max(0.6,v)));
  return crackleTimes().map((t,i)=>{ const f=t<=0.35?1:t>=1?0.5:((i-2)%2===0?1-0.85*crackle:1+0.5*crackle); return [t,c(x*f),c(y*f),z,w]; }); }
function hitSeconds(P){ const id=(P||{})['motion-preset']; if(id==='lightning') return 2; if(id!=='firework') return 2; return Math.max(2,Math.ceil((fireworkTiming(P).tb+2)*10)/10); }
// Metres above the hit the previews keep in frame: the burst's height plus its reach.
// 1.8.6: the kill-effect Firework too (its burst used to open above the top of the preview): the height plus half the burst size.
function skyNeed(P){ const id=(P||{})['motion-preset']; if(id!=='firework'&&id!=='lightning'&&P&&P['hs-firework']===true&&Number(P['hs-firework-model'])>=2) return fwM2Height(P)+motionSlider(P,'fw-burst-size')/2+0.3;
  if(id==='lightning') return motionSlider(P,'ln-height')+1.5; return id==='firework'?motionSlider(P,'fw-height')+motionSlider(P,'fw-burst-size')+1.5:0; }
/* Cone thickness and length, the same factors modmaker/headshot.py writes. 8/50/100 and 30/130/250. */
const BOLT_GAIN=2.2, BOLT_WIDTH_GAIN=0.45; // quick match to FB9-LN (2026-12-03): brighter, a little wider than the 1.3 / 0.3 first fit
// Lightning model 2 storm, quick match to the FB9-LN film: bolts about 6 m from the hit up, on screen 0.15-0.4 s, a brief sky flash, cloud at the bolt top.
// The pack's storm (primary_fx / the preset XML): bolts 3.5 m from 0.7 to 4.2 m (centre 2.45 m), cloud at 4.7 m. FABLE-SIM-SYNC.md part 1.
const STORM_BOLT_H=3.5, STORM_BOLT_Z=0.7+STORM_BOLT_H/2, STORM_CLOUD_Z=4.7, STORM_DUR=1.6;
const STORM_BOLT_A=[0.20,0.32], STORM_BOLT_B=[0.28,0.42]; // the pack's event windows in seconds (bolt A, bolt B); each bolt lives its window (film: on 0.20 to about 0.38 s)
const FW_SHAPE_DAMP=0.7; // model-2 Texture / Confetti / PNG burst: the writer's dampening (firework_chain burst_particle damp 0.7)
// 1.6.10: Burst height (fw-burst-h 1.2-2.2 m, default 1.6) and Pop size (fw-pop-size 0.5-1.5 m, default 0.9) sliders, the pop
// born FW_POP_LIFT above the burst: primary_fx.BURST_H / POP_SIZE / POP_LIFT. A design without the key draws the default.
const FW_BURST_H=[1.2,2.2,1.6], FW_POP_SIZE=[0.5,1.5,0.9], FW_POP_LIFT=0.6, FW_TAG_POP_TO=1.44;
function fwRanged(v,R){ const n=+v; return v==null||String(v).trim()===''||!Number.isFinite(n)?R[2]:Math.min(R[1],Math.max(R[0],n)); }
function fwM2Height(P){ return fwRanged((P||{})['fw-burst-h'],FW_BURST_H); }
function fwPopSize(P){ return fwRanged((P||{})['fw-pop-size'],FW_POP_SIZE); }
/* Firework PNG shell (firework_chain.TRAIL_PNG*, primary_fx._pop_from_trail). Jay, Dec 12 2026: "the firework shell uses the selected
   PNG, starting small and growing into the burst". Drawn only when the user selected it (fw-trail-png on; the app holds that key only
   with the fireworkShellPng flag) and the pop plays (own Pop PNG, "Pops at the top" on): the same rule as the writer. */
/* 1.8.6 signature motions (modmaker/flight.py): the page reads the export's own tables, MM_CONTROL_MAP.flights. */
const FLIGHT_RATE='ptxEmitterRule:m_spawnRateOverTimeKFP', FLIGHT_SPEED='ptxEmitterRule:m_speedScalarKFP', FLIGHT_ACC=['ptxu_Acceleration:m_xyzMinKFP','ptxu_Acceleration:m_xyzMaxKFP'];
function flights(){ return ((typeof window!=='undefined'&&window.MM_CONTROL_MAP)||{}).flights||{}; }
function flightGrown(spec,k){ k=Math.max(0.5,Math.min(1.5,k)); const s=clone(spec), mul=(o,n)=>{ o[n]=o[n].map(r=>[r[0]].concat(r.slice(1).map(v=>v*k))); };   // flight.grown
  if(spec.grow==='shell') ['ptxCreationDomain:m_sizeOuterKFP','ptxCreationDomain:m_sizeInnerKFP'].forEach(n=>mul(s.E,n)); else { mul(s.E,FLIGHT_SPEED); FLIGHT_ACC.forEach(n=>mul(s.P,n)); }
  return s; }
// flight.write on a page rule. centre: how high the flight sits (the Firework burst); the pack's burst is born there by its spawner.
function flyRule(r,spec,centre){ const E=r.emitter.kfp=r.emitter.kfp||{}, K=r.particle.kfp=r.particle.kfp||{}, e=spec.E, amount=(spec.amount==null?1:spec.amount)/(spec.stream||1);
  for(const n in e) E[n]=clone(e[n]); for(const n in spec.P) K[n]=clone(spec.P[n]);
  (E[FLIGHT_RATE]||[]).forEach(x=>{ x[1]*=amount; x[2]*=amount; });
  r.emitter.oneShot=spec.one; r.emitter.target=Object.assign({},r.emitter.target||{},{type:'Sphere'}); r.emitter.creation=Object.assign({},r.emitter.creation||{},{type:'Sphere'});
  if(centre!=null){ const cp='ptxCreationDomain:m_positionKFP', tp='ptxTargetDomain:m_positionKFP', shell=spec.E['ptxCreationDomain:m_sizeOuterKFP'][0][1]>0.3;
    E[cp].forEach(x=>{ x[3]+=centre; }); r.aimInOut=shell; if(shell) E[tp].forEach(x=>{ x[3]+=centre; }); }
  return r; }
function flightCopy(r,id){ const c=clone(r); c.id=id; c.emitterName=id; return c; }
function sparksFlightOn(P){ const t=flights().sparks||{}, m=P&&P['hs-sparks-move']; return t[m]&&sparksInOutOn(Object.assign({},P,{'hs-sparks-move':'inout'}))?m:''; }
// flight.write_sparks: sp_sparks and two copies, one arm each. Runs last, so the copies have the card's colour, size and glow.
function applySparksFlight(rules,P){ const m=sparksFlightOn(P); if(!m) return false; const sp=rules.find(r=>r&&r.id==='sp_sparks'); if(!sp||!sp.emitter||!sp.particle||rules.some(r=>r&&r!==sp&&r.id==='sp_sparks')) return false;
  // The copies keep the id sp_sparks, so everything the page does to Sparks (switches, glow, picking) covers all three.
  const specs=flights().sparks[m], at=rules.indexOf(sp), all=specs.map((s,i)=>i?Object.assign(clone(sp),{emitterName:'sp_sparks_'+(i+1)}):sp);
  all.forEach((r,i)=>flyRule(r,specs[i])); rules.splice.apply(rules,[at+1,0].concat(all.slice(1)));
  if(specs.some(s=>s.play)) playFlights(rules,all,specs);   // 1.8.7 hand-offs (flight.write_sparks times them like a card)
  return true; }
// flight._play: sets that start at their own moment. The effect stays open as long as the last one needs, each event gets
// its own start and end, and plays in metres and seconds (zoom 1, the size scalar takes the zoom over; playback 1).
function playFlights(rules,all,specs){ const need=Math.max.apply(null,specs.map(s=>Math.ceil((s.start+(s.stream||0.05))*100)/100)), dur=growDuration(rules,need);
  all.forEach((r,i)=>{ const s=specs[i], E=r.emitter.kfp, ev=r.event||{}, z=Array.isArray(ev.zoom)?(ev.zoom[0]+ev.zoom[1])/2:1, lo=s.start/dur;
    if(Math.abs(z-1)>1e-9&&E['ptxEmitterRule:m_sizeScalarKFP']) E['ptxEmitterRule:m_sizeScalarKFP']=E['ptxEmitterRule:m_sizeScalarKFP'].map(x=>[x[0]].concat(x.slice(1).map(v=>v*z)));
    if(E['ptxEmitterRule:m_playbackRateScalarKFP']) E['ptxEmitterRule:m_playbackRateScalarKFP']=[[0,1,0.01,0.01,0.01]];
    r.event=Object.assign({},ev,{startRatio:lo,endRatio:s.stream?Math.min(1,lo+s.stream/dur):1,zoom:[1,1],playback:[1,1]}); }); }
/* 1.9.3: the movements of Smoke (smoke_moves.write), Glitter and Flash (burst_moves.write) on the page's own rules: one layer, the card's own
   rule. Until then the page's smoke stayed the plain puff whatever movement was picked. */
const LAYER_MOVES={glitter:'hs-glitter-move',flash:'hs-flash-move',smoke:'hs-smoke-move'}, LAYER_LIFE={glitter:'hs-glitter-life',flash:'hs-flash-life',smoke:'hs-smoke-life'};
const LAYER_WHD=['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'], LAYER_RGBA=['ptxu_Colour:m_rgbaMinKFP','ptxu_Colour:m_rgbaMaxKFP'], LAYER_DAMP=['ptxu_Dampening:m_xyzMinKFP','ptxu_Dampening:m_xyzMaxKFP'];
function layerMoveOf(P,card){ const t=(flights().layers||{})[card], m=P&&P[LAYER_MOVES[card]];
  if(!t||!t.moves[m]||P['hs-firework']===true||P['motion-preset']==='firework'||P['motion-preset']==='lightning'||P['hs-lightning']===true) return '';
  if(card==='smoke'){ const a=['wizard-smoke','wizard-smoke-big'].map(k=>P[k]).filter(v=>v!=null); if(P['smoke-on']===false||(a.length&&!a.some(v=>+v))) return ''; }
  if(card==='glitter'&&String(P['glitter-kind']||P['glitter-layer']||'')==='png'&&P['glitter-on']!==true) return '';
  if(card==='flash'&&layerAnimation()&&!(t.ways||[]).includes(m)) return '';
  return m; }
function layerAnimation(){ const F=typeof window!=='undefined'&&window.MMFxFlipbookSim; return F&&F.flashLife?F.flashLife():0; }
function rowAt(rows,t){ if(t<=rows[0][0]) return rows[0].slice(1); for(let i=1;i<rows.length;i++){ const a=rows[i-1], b=rows[i]; if(t<=b[0]){ const k=b[0]>a[0]?(t-a[0])/(b[0]-a[0]):1; return a.slice(1).map((v,j)=>v+(b[j+1]-v)*k); } } return rows[rows.length-1].slice(1); }
// the Lifetime slider: the same way flown slower or faster (burst_moves.spec, smoke_moves.spec)
function layerSpec(t,card,m){ const s=clone(t.moves[m]), E=s.E=Object.assign(clone(t.base.E),s.E), K=s.P=Object.assign(clone(t.base.P),s.P);
  [FLIGHT_ACC,LAYER_DAMP].forEach(([a,b])=>{ if(!K[b]) K[b]=clone(K[a]); });
  let k=lifeFactor(t.life); const over=card==='flash'?layerAnimation():0, LIFE_='ptxEmitterRule:m_particleLifeKFP';
  if(over){ const own=0.3/((E[LIFE_][0][1]+E[LIFE_][0][2])/2); E[LIFE_]=E[LIFE_].map(r=>[r[0],r[1]*own,r[2]*own].concat(r.slice(3))); k*=over*own; }
  if(k===1) return s;
  const by=(o,n,d)=>{ o[n]=o[n].map(r=>[r[0]].concat(r.slice(1).map(v=>v/d))); }, whole=(t.whole||[]).includes(m);
  if(whole){ s.stream*=k; by(E,FLIGHT_RATE,k); }
  if(card!=='smoke'||whole||(k>1&&(t.drifts||[]).includes(m))){ by(E,FLIGHT_SPEED,k); FLIGHT_ACC.forEach(n=>by(K,n,k*k)); LAYER_DAMP.forEach(n=>by(K,n,k)); return s; }
  FLIGHT_ACC.concat(LAYER_DAMP).forEach(n=>{ const r=K[n]; if(r.length<2) return; const kept=r.filter(q=>q[0]<k).map(q=>[q[0]/k].concat(q.slice(1))); K[n]=k>=1?kept:kept.concat([[1].concat(rowAt(r,k))]); });
  if(k>1){ const [lo,hi]=FLIGHT_ACC.map(n=>K[n]); lo.forEach((q,j)=>{ for(let i=1;i<4;i++){ const m_=(q[i]+hi[j][i])/2, own=(hi[j][i]-q[i])/2/(k*k); q[i]=m_-own; hi[j][i]=m_+own; } }); }   // = smoke_moves.spec: no puff wanders further
  return s; }
function lifeFactor(v){ v=+v; return isFinite(v)&&v>0?Math.max(0.25,Math.min(3,v/100)):1; }
function applyLayerMove(rules,P,card){ const m=layerMoveOf(P,card); if(!m) return ''; const t=flights().layers[card], r=rules.find(q=>q&&q.id===t.rule); if(!r||r.disabled||!r.emitter||!r.particle) return '';
  const E=r.emitter.kfp=r.emitter.kfp||{}, K=r.particle.kfp=r.particle.kfp||{}, s=layerSpec(Object.assign({},t,{life:P[LAYER_LIFE[card]]}),card,m), first=(E['ptxEmitterRule:m_sizeScalarKFP']||[])[0];
  if(card==='flash') s.E[FLIGHT_RATE]=[[0,s.pieces,s.pieces,0,0]];
  s.start=s.start||0; if(card==='smoke'){ s.one=0; s.amount=s.stream; } else s.amount=card==='flash'?(s.stream||1):s.pieces/t.rate;
  flyRule(r,s); if(s.shape&&s.shape!=='Sphere') r.emitter.target.type=s.shape; if(card!=='smoke'&&r.emitter.creation) r.emitter.creation.type='Sphere';
  if(first){ const f=first.slice(), flat=k=>f.slice(1,4).map(v=>v*k).concat(f.slice(4)); if(Array.isArray(s.scale)) E['ptxEmitterRule:m_sizeScalarKFP']=s.scale.map(([at,k])=>[at].concat(flat(k))); else if(s.scale) E['ptxEmitterRule:m_sizeScalarKFP']=[[0].concat(flat(s.scale))]; }
  if(s.spin&&!(r.particle.beh&&r.particle.beh.Rotation)){ r.particle.beh=Object.assign({},r.particle.beh,{Rotation:{AccumulateAngle:1,SpinBothWays:0}});
    K['ptxu_Rotation:m_initialAngleMinKFP']=[[0,-180,0,0,0]]; K['ptxu_Rotation:m_initialAngleMaxKFP']=[[0,180,0,0,0]]; K['ptxu_Rotation:m_angleMinKFP']=[[0,-s.spin[0],0,0,0]]; K['ptxu_Rotation:m_angleMaxKFP']=[[0,s.spin[1],0,0,0]]; }
  if(s.size) LAYER_WHD.forEach(n=>{ const old=K[n]; if(!old||!old.length) return; const w=Math.max(...old.map(q=>q[1])), h=Math.max(...old.map(q=>q[2])), z=old[0]; K[n]=s.size.map(([at,a,b])=>[at,w*a,h*b,z[3],z[4]]); });
  LAYER_RGBA.forEach(n=>{ const old=K[n]; if(!old||!old.length) return; const top=Math.max(...old.map(q=>q[4])), at=[...new Set(s.fade.map(q=>q[0]).concat(old.map(q=>q[0])))].sort((a,b)=>a-b);
    K[n]=at.map(x=>[x].concat(rowAt(old,x).slice(0,3),[top*rowAt(s.fade,x)[0]])); });
  playFlights(rules,[r],[s]); return m; }
// firework_chain.motion_of / burst_specs
function fwMotion(P){ const n=Math.trunc(+((P||{})['fw-motion']||0)); return ['','shell','juke','implode'][n]||(motionSlider(P,'fw-in-out')>=0.5?'implode':'shell'); }
function fwPicture(P){ return popPngReady(P)||P['sign-on']!==false; }   // primary_fx.has_picture: its own, else the name tag's
function fwWithTag(P){ return +((P||{})['fw-with-tag'])>=0.5&&fwPopPlays(P)&&popPngReady(P)&&P['sign-on']!==false; }   // primary_fx.with_name_tag
function applyFireworkFlight(rules,P,H,F){ const t=flights().firework, bur=rules.find(r=>r&&r.id==='sp_fw_sparks'); if(!t||!bur) return '';
  const m=fwMotion(P), k=motionSlider(P,'fw-burst-size')*motionSlider(P,'fw-burst-width')/t.size, specs=t[m].map(s=>flightGrown(s,k)), dur=bur.effect.duration, life=s=>s.E['ptxEmitterRule:m_particleLifeKFP'][0][2];
  const need=F.tb+Math.max.apply(null,specs.map(s=>s.start+life(s)))+0.15; const all=specs.map((s,i)=>i?flightCopy(bur,'sp_fw_sparks_'+(i+1)):bur);
  all.forEach((r,i)=>{ flyRule(r,specs[i],H); r.fireworkBurst=true; r.event=Object.assign({},r.event,{startRatio:Math.min(1,(F.tb+specs[i].start)/dur),endRatio:1}); });
  rules.splice.apply(rules,[rules.indexOf(bur)+1,0].concat(all.slice(1))); if(need>dur) growDuration(rules,need);
  if(m==='juke'){ const fl=rules.find(r=>r&&r.id==='sp_flash'); if(fl) fl.disabled=true; }   // its layer is one of the arms
  return m; }
const FW_SHELL_PNG={start:0.15,end:0.15,min:0.05,max:0.40,hold:0.90,z0:0.20,
  ramps:{0:[[0,0],[1,1]],1:[[0,0],[0.6,0.15],[0.85,0.45],[1,1]],2:[[0,0],[0.3,0.8],[0.6,1],[1,1]]}};
function fwPopPlays(P){ return fwPicture(P)&&!(P['fw-tag-pop']!=null&&String(P['fw-tag-pop']).trim()!==''&&!(+P['fw-tag-pop']>=0.5)); }
function fwShellPngOn(P){ return motionSlider(P||{},'fw-trail')>=0.5; }   // 1.8.6: the shell is always a small copy of the picture
function fwShellPngSizes(P){ const m=(k,d)=>{ const v=+(P||{})[k]; const n=(P||{})[k]==null||String((P||{})[k]).trim()===''||!Number.isFinite(v)?d:v;
    return Math.min(FW_SHELL_PNG.max,Math.max(FW_SHELL_PNG.min,n)); };
  return [m('fw-trail-png-start',FW_SHELL_PNG.start),m('fw-trail-png-end',FW_SHELL_PNG.end)]; }
function fwShellPngKeys(P){ const [a,b]=fwShellPngSizes(P); let ramp=Math.trunc(+((P||{})['fw-trail-png-ramp']));
  if(!(ramp in FW_SHELL_PNG.ramps)) ramp=1; return FW_SHELL_PNG.ramps[ramp].map(([t,g])=>[t,Math.round((a+(b-a)*g)*1e5)/1e5]); }
function fwShellPng(rules,pop,P,F){
  const shell=rules.find(r=>r&&r.id==='sp_fw_apex'); if(!shell||!pop||!pop.particle) return null;
  let tp=rules.find(r=>r&&r.id==='sp_fw_trail_png');
  if(!tp){ tp=clone(pop); rules.push(tp); }
  tp.id='sp_fw_trail_png'; tp.emitterName='sp_fw_trail_png'; tp.notes=['firework PNG shell']; tp.disabled=false; tp.group='kill'; tp.previewSynthesized=true;
  // The shell's own emitter (same speed, life, start point and timing: _add_trail_png clones sp_fw_shell), drawn at full size.
  tp.emitter=clone(shell.emitter); tp.emitter.kfp=clone(shell.emitter.kfp); tp.emitter.oneShot=1;
  tp.emitter.kfp['ptxEmitterRule:m_sizeScalarKFP']=[[0,100,100,100,100]];
  // firework_chain.carrier_emitter: a point start at SHELL_Z0 and a zero-size target straight up, so the picture climbs the
  // centre line to the apex (the stock sparks target sphere left in the clone sent it about 1.5x too fast and off-centre).
  const E=tp.emitter.kfp; E['ptxCreationDomain:m_positionKFP']=[[0,0,0,FW_SHELL_PNG.z0,0]]; E['ptxTargetDomain:m_positionKFP']=[[0,0,0,1,0]];
  ['ptxTargetDomain:m_sizeOuterKFP','ptxTargetDomain:m_sizeInnerKFP','ptxCreationDomain:m_sizeOuterKFP','ptxCreationDomain:m_sizeInnerKFP'].forEach(nm=>{ E[nm]=[[0,0,0,0,0]]; });
  tp.effect=Object.assign({},shell.effect||{}); tp.event=Object.assign({},shell.event||{});
  // The pop's picture (a clone of sp_sign) with its own size ramp in metres, no flight, opaque until 0.9 of the climb.
  tp.particle=clone(pop.particle); tp.particle.kfp=clone(pop.particle.kfp||{}); tp.texture=pop.texture?Object.assign({},pop.texture):tp.texture;
  const keys=fwShellPngKeys(P), K=tp.particle.kfp;
  ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'].forEach(nm=>{ const ks=K[nm]||[], z=ks.length?ks[0][3]:0, w=ks.length?ks[0][4]:0; K[nm]=keys.map(([t,s])=>[t,s,s,z,w]); });
  const solid=[[0,1,1,1,1],[FW_SHELL_PNG.hold,1,1,1,1],[1,1,1,1,0]];
  K['ptxu_Colour:m_rgbaMinKFP']=solid.map(k=>k.slice()); K['ptxu_Colour:m_rgbaMaxKFP']=solid.map(k=>k.slice());
  ['ptxu_Acceleration:m_xyzMinKFP','ptxu_Acceleration:m_xyzMaxKFP','ptxu_Dampening:m_xyzMinKFP','ptxu_Dampening:m_xyzMaxKFP'].forEach(nm=>{ K[nm]=[[0,0,0,0,0],[1,0,0,0,0]]; });
  if(K['ptxu_MatrixWeight:m_mtxWeightKFP']) K['ptxu_MatrixWeight:m_mtxWeightKFP']=[[0,0,0,0,0],[1,0,0,0,0]];
  // The PNG replaces the streak dots unless fw-trail-png-dots keeps them (firework_chain.apply, test pack R4).
  const dots=+(P||{})['fw-trail-png-dots']>=0.5;
  if(!dots) rules.forEach(r=>{ if(r&&(r.id==='sp_fw_trail'||r.id==='sp_fw_trail_streak'||r.id==='sp_fw_shell')) r.disabled=true; });
  // primary_fx._pop_from_trail: the pop's first size is the shell's apex size, so the same PNG grows on from there.
  const end=keys[keys.length-1][1];
  ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'].forEach(nm=>{ const ks=pop.particle.kfp&&pop.particle.kfp[nm]; if(ks&&ks.length){ ks[0]=ks[0].slice(); ks[0][1]=end; ks[0][2]=end; } });
  return {rule:tp,sizes:keys.map(k=>k[1])}; }
const FW_M2_PREVIEW_H=1.6; // the default; was the fixed Firework model 2 burst height above the hit: the pack's (writer: fw-height 1.2 + APEX_LIFT 0.2 from 0.2 m = 1.6 m) and the H12 film's 1.62 m (FABLE-SIM-SYNC.md part 1). Not slider-clamped.
// Model-2 Sparks burst: the writer's own numbers (firework_chain: SPARK_LIFE, burst_speed, no dampening), checked against the H12 film
// (FABLE-SIM-SYNC.md part 1, tests/test_model2_sim_sync.js). The fitted 40 / dampening 8 drew it about twice as wide as the game.
const FW_SPARK_LIFE=[0.45,0.70], FW_BURST_GAIN=2.0, FW_BURST_HEX='#FF4B6A'; // firework_chain.BURST_PINK: what the writer paints a Confetti / Texture burst with no colour picked
function fwBurstSpeed(P){ return r4(Math.min(12,Math.max(0.4,motionSlider(P,'fw-burst-size')*motionSlider(P,'fw-burst-width')*0.9))/0.5); } // firework_chain.burst_speed
const CONE_FILM_RGB=[1,0.36,0.42], CONE_EMISSIVE=[16,5], CONE_WIDTH_GAIN=2.8; // TODO-calibrate against the filmed cone clips (cone-thickness/)
function thicknessFactor(pct){ let p=+pct; if(!isFinite(p)) p=35; p=Math.min(35,Math.max(5,p)); if(p<8) return 0.05*p/8; const t=(p-8)/42; return 0.05+0.45*Math.pow(t,0.72); }
function clampConeSpeed(v){ let p=+v; if(!isFinite(p)) p=2.6; return Math.min(2.6,Math.max(1,p)); }
function sparkLengthFactor(pct){ let v=+pct; if(!isFinite(v)||v<=0) v=100; return Math.min(2.5,Math.max(0.3,v/100)); }
function coneLengthScale(pct){ if(pct==null||pct==='') return 1; return sparkLengthFactor(pct)/1.3; }
/* Name tag movements (param tag-move): the same value-only sp_sign edits modmaker/host_motion.py apply_tag writes
   after killfx, before the preset. Sliders and ids: logo-motions.js items with host:true. Alpha is never touched. */
const TAG_SLIDERS={'tag-sway-angle':[5,40,20],'tag-sway-speed':[50,200,100],'tag-beat-count':[1,3,2],'tag-beat-size':[5,40,20],
  'tag-jelly-squash':[5,40,20],'tag-jelly-wobbles':[1,3,2],'tag-grow-start':[30,100,50],'tag-grow-end':[100,200,150],
  'tag-hang-time':[120,250,160],'tag-tilt-angle':[-30,30,15],'tag-tilt-turn':[0,90,0],
  'tag-slam-size':[150,250,200],'tag-slam-squash':[0,40,20],'tag-snap-angle':[15,90,45],'tag-snap-overshoot':[0,40,20],
  'tag-pend-angle':[10,45,25],'tag-pend-keep':[30,90,60],'tag-spring-stretch':[20,80,50],
  // 1.8.4 Pass A: glitch / twirl / unfold / tada / popout (host_motion.TAG_MOVES)
  'tag-glitch-amount':[10,50,30],'tag-glitch-count':[1,3,2],'tag-twirl-turns':[1,2,1],'tag-twirl-windup':[0,30,15],
  'tag-unfold-time':[8,30,14],'tag-unfold-overshoot':[0,30,10],'tag-tada-size':[5,30,15],'tag-tada-angle':[3,15,8],
  'tag-popout-size':[30,150,80],'tag-popout-at':[60,90,80]};
const TAG_MOVES=['sway','heartbeat','jelly','grow','hang','tilt','slam','snap','pendulum','spring','glitch','twirl','unfold','tada','popout','popin','hover','suck','jukeflip','rocket','blink','windup'];
function tagSlider(P,k){ const s=TAG_SLIDERS[k]; let v=num(P[k],s[2]); if(!Number.isFinite(v)) v=s[2]; return Math.min(s[1],Math.max(s[0],v)); }
const r6=x=>Math.round(x*1e6)/1e6;
function interpPts(pts,t){ if(t<=pts[0][0]) return pts[0][1]; for(let i=1;i<pts.length;i++){ const [t0,v0]=pts[i-1],[t1,v1]=pts[i]; if(t0<=t&&t<=t1) return t1<=t0?v0:v0+(v1-v0)*(t-t0)/(t1-t0); } return pts[pts.length-1][1]; }
function mergeTimes(...groups){ const out=[]; groups.flat().map(Number).sort((a,b)=>a-b).forEach(t=>{ t=Math.min(1,Math.max(0,r6(t))); if(!out.length||t-out[out.length-1]>1e-4) out.push(t); }); return out; }
function tagSizeKeys(sgn,times,fw,fh){ ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'].forEach(nm=>{ const ks=ptKfp(sgn,nm); if(!ks||!ks.length) return;
  const keys=mergeTimes(ks.map(k=>k[0]),times); const comp=i=>ks.map(k=>[k[0],k[i]]);
  sgn.particle.kfp[nm]=keys.map(t=>{ const w=interpPts(comp(1),t),h=interpPts(comp(2),t),d=interpPts(comp(3),t),x=interpPts(comp(4),t); return [t,r6(w*fw(t)),r6(h*fh(t)),d,x]; }); }); }
// 1.9.3: these take most of the tag's 1.8 s, as host_motion's (BEATS, SWAY_LOBE, SLAM_SETTLE, SNAP_*, SPRING_END, GLITCH_*, TADA_RATTLE, POPOUT_BREATH)
const JELLY=[0.1,0.78], BEATS=[0.12,0.90], SWAY_LOBE=[0.18,0.22];
function tagBeats(n,size){ n=Math.round(n); const a=BEATS[0], w=BEATS[1]-a, pts=[[a,1]]; for(let i=0;i<n;i++) pts.push([a+(i+0.35)*w/n,1+size/100],[a+(i+1)*w/n,1]); return pts; }
function tagJelly(squash,wobbles){ const n=Math.round(wobbles), s=squash/100, half=2*n, a=JELLY[0], b=JELLY[1], w=[[a,1]], h=[[a,1]];
  for(let k=0;k<half;k++){ const t=a+(k+1)*(b-a)/(half+1), amp=s*(1-0.6*k/half)*(k%2===0?1:-1); w.push([t,1+amp]); h.push([t,1-amp]); }
  w.push([b,1]); h.push([b,1]); return [w,h]; }
function tagSway(angle,speed,life){ const lobe=Math.min(SWAY_LOBE[1],SWAY_LOBE[0]*100/Math.max(1,speed)), rate=2*angle/(lobe*life); const keys=[[0,0],[0.08,0]]; let t=0.08;
  [1,-1,-1,1].forEach(sg=>{ keys.push([r6(t+lobe/2),Math.round(sg*rate*1e4)/1e4],[r6(t+lobe),0]); t+=lobe; }); keys.push([1,0]); return keys; }
// 1.8.2 movements: host_motion.tag_slam / _slam_keys / _lobe_keys / tag_snap / tag_pendulum / tag_spring.
const SLAM_SETTLE=0.46, SNAP_LOBES=[0.13,0.09], SNAP_AGAIN=[0.46,0.16,0.6], PEND_START=0.08, PEND_LOBE=0.20, SPRING_END=0.62;
function tagSlam(size,squash){ const big=size/100, q=squash/100;
  return [[[0,big],[0.16,1+q],[0.26,1-q/2],[0.36,1+q/4],[SLAM_SETTLE,1],[1,1]],[[0,big],[0.16,1-q],[0.26,1+q/2],[0.36,1-q/4],[SLAM_SETTLE,1],[1,1]]]; }
function lobeKeys(start,width,areas,life){ const keys=start<=0?[[0,0]]:[[0,0],[r6(start),0]]; let t=start;
  areas.forEach(a=>{ keys.push([r6(t+width/2),Math.round(2*a/(width*life)*1e4)/1e4],[r6(t+width),0]); t+=width; });
  if(t<1-1e-6) keys.push([1,0]); return keys; }
function lobes(parts,life){ const keys=[[0,0]]; parts.forEach(([start,width,area])=>{ if(start>keys[keys.length-1][0]+1e-6) keys.push([r6(start),0]);
  keys.push([r6(start+width/2),Math.round(2*area/(width*life)*1e4)/1e4],[r6(start+width),0]); }); return keys; }
function tagSnap(angle,overshoot,life){ const o=overshoot/100, wide=(area,least)=>Math.min(0.24,Math.max(least,2*Math.abs(area)/(TWIRL.rate*life))), parts=[]; let t=0;
  [[angle,0],[-SNAP_AGAIN[2]*angle,SNAP_AGAIN[0]]].forEach(([size,at])=>{ t=Math.max(t,at); if(at){ parts.push([t,SNAP_AGAIN[1],-size]); t+=SNAP_AGAIN[1]; }
    [[size*(1+o),SNAP_LOBES[0]],[-size*o,SNAP_LOBES[1]]].forEach(([area,least])=>{ const w=wide(area,least); parts.push([t,w,area]); t+=w; }); });
  return [-angle,lobes(parts,life)]; }
function tagPendulum(angle,keep,life){ const k=keep/100, peaks=[angle,-k*angle,k*k*angle,0], prev=[0].concat(peaks.slice(0,-1));
  return lobeKeys(PEND_START,PEND_LOBE,peaks.map((p,i)=>p-prev[i]),life); }
function tagSpring(stretch){ const s=stretch/100;
  return [[[0,1-s/2],[0.16,1+s/2],[0.32,1-s/3],[0.48,1+s/5],[SPRING_END,1]],[[0,1+s],[0.16,1-s/2],[0.32,1+s/3],[0.48,1-s/5],[SPRING_END,1]]]; }
function slamSizeKeys(sgn,fw,fh){ ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'].forEach(nm=>{ const ks=ptKfp(sgn,nm); if(!ks||!ks.length) return;
  const keys=mergeTimes(fw.map(p=>p[0]),ks.map(k=>k[0]).filter(t=>t>SLAM_SETTLE+1e-6)), comp=i=>ks.map(k=>[k[0],k[i]]);
  sgn.particle.kfp[nm]=fitKeys(keys.map(t=>{ const u=Math.max(t,SLAM_SETTLE); return [t,r6(interpPts(comp(1),u)*interpPts(fw,t)),r6(interpPts(comp(2),u)*interpPts(fh,t)),interpPts(comp(3),u),interpPts(comp(4),u)]; })); }); }
// 1.8.4 movements: host_motion.tag_glitch / _factor_keys / tag_twirl / tag_unfold / tag_tada / tag_popout.
const GLITCH={from:0.10,step:0.20,hold:0.17,jump:0.02,most:3}, POPOUT_BREATH=0.84, TWIRL={start:0.22,wind:0.10,spin:0.26,extra:0.10,settle:0.06,over:10,rate:840,ramp:0.04},
  UNFOLD_SHUT=0.18, UNFOLD_CLOSE=0.74, TADA_RATTLE=[0.16,0.105];
function tagGlitch(amount,count){ const G=GLITCH, g=amount/100, n=Math.max(1,Math.min(G.most,Math.round(count))), w=[[0,1],[G.from,1]], h=[[0,1],[G.from,1]];
  for(let i=0;i<n;i++){ const pw=i%2===0?1+g:1-0.6*g, ph=i%2===0?1-0.6*g:1+g, on=r6(G.from+G.jump+i*G.step), off=r6(on+G.hold);
    w.push([on,r6(pw)],[off,r6(pw)]); h.push([on,r6(ph)],[off,r6(ph)]); }
  const end=r6(w[w.length-1][0]+G.jump); w.push([end,1],[1,1]); h.push([end,1],[1,1]); return [w,h]; }
function tagTwirl(turns,windup,life){ let n=Math.max(1,Math.min(2,Math.round(turns))), area, width; const o=TWIRL.over;
  const wind=lobeKeys(TWIRL.start,TWIRL.wind,[-windup],life).slice(0,-1), t1=TWIRL.start+TWIRL.wind;
  for(;;){ area=360*n+windup+o; width=Math.max(TWIRL.spin+TWIRL.extra*(n-1),area/(TWIRL.rate*life)+TWIRL.ramp); if(n===1||t1+width+TWIRL.settle<=0.98) break; n--; }
  width=Math.min(width,0.98-TWIRL.settle-t1); const top=Math.round(area/((width-TWIRL.ramp)*life)*1e4)/1e4;
  const spin=[[r6(t1+TWIRL.ramp),top],[r6(t1+width-TWIRL.ramp),top],[r6(t1+width),0]], back=lobeKeys(t1+width,TWIRL.settle,[-o],life).slice(2);
  return wind.concat(spin,back); }
function tagUnfold(openTime,overshoot){ const t=openTime/100, o=overshoot/100;
  return [[[0,UNFOLD_SHUT],[r6(t),r6(1+o)],[r6(t+0.06),1],[UNFOLD_CLOSE,1],[1,UNFOLD_SHUT]],[[0,1],[1,1]]]; }
function tagTada(size,angle,life){ const s=r6(1+size/100);
  return [[[0,1],[0.08,1],[0.16,s],[0.6,s],[0.72,1],[1,1]],lobeKeys(TADA_RATTLE[0],TADA_RATTLE[1],[angle,-2*angle,2*angle,-angle],life)]; }
function tagPopout(size,at){ const a=at/100, p=size/100; return [[0,1],[r6(a-0.42),1],[r6(a-0.28),POPOUT_BREATH],[r6(a),r6(1+p*0.75)],[1,r6(1+p)]]; }
function factorSizeKeys(sgn,fw,fh){ ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'].forEach(nm=>{ const ks=ptKfp(sgn,nm); if(!ks||!ks.length) return;
  const keys=mergeTimes(ks.map(k=>k[0]),fw.map(p=>p[0]),fh.map(p=>p[0])), comp=i=>ks.map(k=>[k[0],k[i]]);
  sgn.particle.kfp[nm]=fitKeys(keys.map(t=>[t,r6(interpPts(comp(1),t)*interpPts(fw,t)),r6(interpPts(comp(2),t)*interpPts(fh,t)),interpPts(comp(3),t),interpPts(comp(4),t)])); }); }
function signLife(sgn){ const ks=emKfp(sgn,'m_particleLifeKFP'), life=ks&&ks.length?(ks[0][1]+ks[0][2])/2:1.6; return life>0?life:1.6; }
const TAG_REF_M=1.06, SMOOTH_BASE=[[0,0.55],[0.08,0.82],[0.18,1],[1,1]];
function overlayTagSize(sgn,fw,fh){ ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'].forEach(nm=>{ const ks=ptKfp(sgn,nm); if(!ks||!ks.length) return;
  const z=ks[0][3], w=ks[0][4], base=SMOOTH_BASE.map(p=>[p[0], r6(TAG_REF_M*p[1]), r6(TAG_REF_M*p[1])]);
  const times=mergeTimes(base.map(k=>k[0]), fw.map(p=>p[0]), fh.map(p=>p[0]));
  sgn.particle.kfp[nm]=times.map(t=>{ const bx=interpPts(base.map(k=>[k[0],k[1]]),t), by=interpPts(base.map(k=>[k[0],k[2]]),t);
    return [t, r6(bx*interpPts(fw,t)), r6(by*interpPts(fh,t)), z, w]; }); }); }
/* FLASH-2 (1.7.4): the export's name tag motion keys, the same numbers killfx --sign-motion writes on sp_sign
   (killfx.py SIGN_MOTION, _lobes, _sign_motion; tests/test_174_tags_motion.py keeps them equal). The host's preview
   rules now run killfx with --sign-motion (preview_engine.py) and arrive keyed; this mirror keys the JS rules the same
   way, so the sim draws the export's keys through sim.js and preview-sim's signMotion() is only a fallback. */
function signLobes(amp,w,t0){ t0=t0||0; const ks=t0===0?[[0,0]]:[[0,0],[t0,0]]; let t=t0;
  [1,-1,-1,1].forEach(s=>{ ks.push([r6(t+w/2),s*amp],[r6(t+w),0]); t+=w; }); if(t<1) ks.push([1,0]); return ks; }
const SIGN_MOTION_KEYS={
  'rise':{},
  'float':{speed_mul:0.7,damp:3.0},
  'zoom-pop':{size:[[0,0.05],[0.06,1.5],[0.14,1.035],[0.78,1.081],[1,1.242]]},
  'punch':{size:[[0,0.575],[0.03,1.6],[0.1,1.035],[0.78,1.081],[1,1.242]],emis:[[0,14],[0.15,2],[1,1.5]]},
  'spin':{rate:[[0,360]]},
  'spin-in':{init:[-324,-324],rate:[[0,1440],[0.25,0],[1,0]]},
  'wobble':{rate:signLobes(120,0.2)},
  'shake':{rate:signLobes(500,0.04)},
  'pulse':{size:[[0,0.575],[0.05,1.15],[0.2,0.95],[0.35,1.15],[0.5,0.95],[0.65,1.15],[0.78,1.081],[1,1.242]]},
  'tumble':{init:[-180,180],rate_mm:[-30,30]},
  'shrink-out':{size:[[0,0.575],[0.05,1.15],[0.1,1.035],[0.78,1.081],[1,0]]},
  'expand':{size:[[0,0.31],[0.25,0.8],[0.5,1.29],[0.78,1.84],[1,2.28]],alpha:[[0,1],[0.4,1],[1,0]],emis:[[0,4],[0.4,2],[1,0]]},
  'glow-flicker':{emis:[[0,4],[0.08,1],[0.16,3.5],[0.24,1],[0.36,3],[0.5,1.2],[0.65,2.5],[0.8,1.2],[1,1.5]]},
};
// host_motion.SIGN_LONGER: the four above that were over in 0.15 to 0.3 s, written again with more time
const SIGN_LONGER={'zoom-pop':{size:[[0,0.05],[0.1,1.6],[0.2,0.86],[0.3,1.16],[0.4,1.035],[0.78,1.081],[1,1.242]]},
  'punch':{size:[[0,0.575],[0.06,1.75],[0.22,0.92],[0.34,1.12],[0.44,1.035],[0.78,1.081],[1,1.242]]},
  'shrink-out':{size:[[0,0.575],[0.05,1.15],[0.1,1.035],[0.42,1.06],[0.56,1.3],[0.8,0.45],[1,0]]},
  'shake':{lobes:[[0,0.09,20],[0.09,0.09,-38],[0.18,0.09,32],[0.27,0.09,-22],[0.36,0.09,8]]}};
/* 1.7.4 tagglow (FLASH-3): the name tag opens at its steady glow, as the export does (modmaker/host_motion.py
   steady_sign_glow, after killfx, on every export and in the preview workers). The template sign's glow 0:4 0.15:2 1:1.5
   and killfx SIGN_PULSE (same 0:4 opening) opened at twice the brightness for 15 % of the life, a flash on every kill;
   the opening key takes the next key's value. Only these two key sets change, so punch / expand / glow-flicker
   (SIGN_MOTION_KEYS emis) keep their flash. tests/test_174_tagglow.py keeps this equal to host_motion. */
const SIGN_GLOW_OPENINGS=[[[0,4],[0.15,2],[1,1.5]],[[0,4],[0.15,2],[0.35,2.7],[0.55,1.8],[0.75,2.5],[1,1.5]]];
function steadySignGlow(ks){ if(!Array.isArray(ks)) return ks;
  for(const sh of SIGN_GLOW_OPENINGS){ if(ks.length===sh.length&&ks.every((k,i)=>Math.abs(k[0]-sh[i][0])<1e-6&&Math.abs(k[1]-sh[i][1])<1e-6&&Math.abs((k.length>2?k[2]:k[1])-sh[i][1])<1e-6)){
    const o=ks[0].slice(); o[1]=ks[1][1]; if(o.length>2) o[2]=ks[1].length>2?ks[1][2]:ks[1][1]; ks[0]=o; break; } }
  return ks; }
// the sign's glow keys as killfx leaves them: SIGN_PULSE with timing-pulse, else the template's (before steadySignGlow)
function signGlowKeys(P){ return SIGN_GLOW_OPENINGS[P&&P['timing-pulse']===true?1:0].map(([t,v])=>[t,v,v,0,0]); }
// killfx sm_tps: --sign-spin-speed / 360 (default 360 deg/s), only for the spin family (kitparams sends it only there)
function signSpinScale(P,id){ if(!['spin','spin-in','tumble'].includes(id)) return 1; let v=+P['sign-spin-speed']; if(!isFinite(v)||v<=0) v=360; return Math.max(30,Math.min(1440,v))/360; }
/* killfx _sign_motion on the JS sign rule. Skipped (left to the sim's overlay) for the faked turntable / flip spin
   axes and with a tag move (the host forces sign-motion rise) or the firework preset (it owns the tag pop). */
function bakeSignMotion(sgn,P){
  if(!sgn||!sgn.particle||!sgn.particle.kfp||sgn.signMotionBaked) return null;
  if(P['tag-move']&&P['tag-move']!=='none') return null;
  if(P['motion-preset']==='firework') return null;
  const id=P['sign-motion'], long=SIGN_LONGER[id]; let pr=SIGN_MOTION_KEYS[id]; if(!pr||id==='rise') return null;
  if(long) pr=Object.assign({},pr,long.size?{size:long.size}:{rate:lobes(long.lobes,signLife(sgn))});      // host_motion.apply_sign_longer
  const axis=P['sign-spin']||'flat'; if(axis!=='flat'&&(pr.rate||pr.init||pr.rate_mm)) return null; // faked by size keys: overlay squash
  const K=sgn.particle.kfp, sp=signSpinScale(P,id);
  if(pr.size) ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'].forEach(nm=>{ K[nm]=pr.size.map(([t,v])=>[t,v,v,0,0]); });
  if(pr.alpha) ['ptxu_Colour:m_rgbaMinKFP','ptxu_Colour:m_rgbaMaxKFP'].forEach(nm=>{ const ks=K[nm]; const rgb=ks&&ks.length?ks[0].slice(1,4):[1,1,1]; K[nm]=pr.alpha.map(([t,a])=>[t,rgb[0],rgb[1],rgb[2],a]); });
  if(pr.emis) K['ptxu_Colour:m_emissiveIntensityKFP']=pr.emis.map(([t,v])=>[t,v,v,0,0]);
  if(pr.init||pr.rate||pr.rate_mm){ const B=sgn.particle.beh=sgn.particle.beh||{}; B.Rotation=Object.assign({},B.Rotation||{},{AccumulateAngle:1});
    if(pr.init){ const k=pr.rate?sp:1; K['ptxu_Rotation:m_initialAngleMinKFP']=[[0,r6(pr.init[0]*k),0,0,0]]; K['ptxu_Rotation:m_initialAngleMaxKFP']=[[0,r6(pr.init[1]*k),0,0,0]]; }
    else { K['ptxu_Rotation:m_initialAngleMinKFP']=K['ptxu_Rotation:m_initialAngleMinKFP']||[[0,0,0,0,0]]; K['ptxu_Rotation:m_initialAngleMaxKFP']=K['ptxu_Rotation:m_initialAngleMaxKFP']||[[0,0,0,0,0]]; }
    if(pr.rate) ['ptxu_Rotation:m_angleMinKFP','ptxu_Rotation:m_angleMaxKFP'].forEach(nm=>{ K[nm]=pr.rate.map(([t,v])=>[t,r6(v*sp),0,0,0]); });
    if(pr.rate_mm){ K['ptxu_Rotation:m_angleMinKFP']=[[0,r6(pr.rate_mm[0]*sp),0,0,0]]; K['ptxu_Rotation:m_angleMaxKFP']=[[0,r6(pr.rate_mm[1]*sp),0,0,0]]; } }
  if(pr.damp!=null) ['ptxu_Dampening:m_xyzMinKFP','ptxu_Dampening:m_xyzMaxKFP'].forEach(nm=>{ const ks=K[nm]; const d=pr.damp; K[nm]=ks&&ks.length?ks.map(k=>[k[0],d,d,d,k[4]]):[[0,d,d,d,0]]; });
  if(pr.speed_mul!=null){ const ks=sgn.emitter&&sgn.emitter.kfp&&sgn.emitter.kfp['ptxEmitterRule:m_speedScalarKFP']; if(ks) ks.forEach(k=>{ k[1]*=pr.speed_mul; k[2]*=pr.speed_mul; }); }
  sgn.signMotionBaked=id; if(id==='spin') sgn.signSpinBaked=true; if(id==='float') sgn.signFloatBaked=true; if(id==='tumble') sgn.signTumbleBaked=true;
  return id; }
/* Host preview rules (killfx only, no host step): the tag move keys host_motion.apply_tag writes after killfx, and the
   motion keys when this host did not bake them. Real-fx rules are the export itself, so they are only marked.
   1.7.4 tagglow: the steady opening too (host_motion.steady_sign_glow), for a worker in the engine folder that predates
   it; exact match only, so keys a newer worker already steadied, or punch / expand / glow-flicker keys, are unchanged. */
function keyHostSign(res,P){ const sgn=res&&Array.isArray(res.rules)&&res.rules.find(r=>r&&r.id==='sp_sign'); if(!sgn||!P||P['sign-on']===false) return res;
  const ek=sgn.particle&&sgn.particle.kfp&&sgn.particle.kfp['ptxu_Colour:m_emissiveIntensityKFP']; if(ek) steadySignGlow(ek);
  const popped=P['motion-preset']==='firework'&&motionSlider(P,'fw-tag-pop')>=0.5&&POP_SIZE_MOVES.includes(P['tag-move']);
  if(!popped) applyTagMove(sgn,P); bakeSignMotion(sgn,P);
  // name tag Height / Opacity / Stick: a worker that ran the host motion already wrote them (tag_anchor.apply)
  { const TA=window.MMTagAnchorSim, HS=window.MMHostSteps; if(TA&&!(HS&&HS.hostListed&&HS.hostListed(res,'motion'))) TA.applyRule(sgn,P); }
  return res; }
/* Fallback-only helpers for preview-sim.js signMotion(): the rotation a deg/s key list gives after prog of the life
   (AccumulateAngle: angle = integral of the rate), and a key list's value at prog. */
function rateAngle(keys,prog,life){ prog=Math.max(0,Math.min(1,+prog||0)); let a=0;
  for(let i=1;i<keys.length;i++){ const [t0,v0]=keys[i-1],[t1,v1]=keys[i]; if(prog<=t0) break; const e=Math.min(prog,t1), ve=t1>t0?v0+(v1-v0)*(e-t0)/(t1-t0):v1; a+=(v0+ve)/2*(e-t0); }
  const last=keys[keys.length-1]; if(prog>last[0]) a+=last[1]*(prog-last[0]); return a*life; }
function keyAt(keys,prog){ return interpPts(keys,Math.max(0,Math.min(1,+prog||0))); }
function evenTimes(n){ const out=[]; for(let i=0;i<n;i++) out.push(r6(i/(n-1))); return out; }
function smoothstep(t){ t=Math.max(0,Math.min(1,+t||0)); return t*t*(3-2*t); }
function deploy(t){ t=Math.max(0,Math.min(1,+t||0)); if(t>=0.18) return 1; return 0.55+0.45*smoothstep(t/0.18); }
function growFactor(t,a,b){ const birth=0.55*a; return birth+(b-birth)*smoothstep(t); }
function beatFactor(t,count,sizePct){ const n=Math.max(1,Math.round(count)), amp=sizePct/100; t=Math.max(0,Math.min(1,+t||0)); if(t<=0.15||t>=0.75) return 1; const u=(t-0.15)/0.6; return 1+amp*0.5*(1-Math.cos(u*n*2*Math.PI)); }
function jellyAmp(t,squash,wobbles){ const n=Math.max(1,Math.round(wobbles)), s=squash/100; t=Math.max(0,Math.min(1,+t||0)); if(t<=JELLY[0]||t>=JELLY[1]) return 0; const u=(t-JELLY[0])/(JELLY[1]-JELLY[0]); return s*Math.sin(Math.PI*u)*Math.sin(u*n*2*Math.PI); }
function isStockPop(ks){ if(!ks||ks.length!==5) return false; const times=ks.map(k=>r6(+k[0])); if(times.join(',')!==[0,0.05,0.1,0.78,1].map(r6).join(',')) return false; const v0=+ks[0][1], v1=+ks[1][1], v2=+ks[2][1], vend=+ks[4][1]; return v1>v0+0.2 && v2<v1-0.05 && vend>v0+0.2; }
function easeStock(ks){ if(!isStockPop(ks)) return null; const z=ks[0][3], w=ks[0][4], sx=+ks[0][1], sy=+ks[0][2], ex=+ks[4][1], ey=+ks[4][2]; return evenTimes(12).map(t=>{ const u=t>=0.2?1:t/0.2, s=smoothstep(u); return [t, r6(sx+(ex-sx)*s), r6(sy+(ey-sy)*s), z, w]; }); }
function writeSquare(sgn,times,fn){ ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'].forEach(nm=>{ const ks=ptKfp(sgn,nm); if(!ks||!ks.length) return; const z=ks[0][3], w=ks[0][4]; sgn.particle.kfp[nm]=times.map(t=>{ const s=r6(fn(t)); return [t,s,s,z,w]; }); }); }
function easePop(sgn){ ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'].forEach(nm=>{ const ks=ptKfp(sgn,nm); const eased=easeStock(ks); if(eased) sgn.particle.kfp[nm]=eased; }); }
// host_motion._opaque_until: solid through the pop hold, then the template's last alpha. RGB follows the curve.
function opaqueUntil(sgn,holdT){ holdT=Math.min(0.98,Math.max(0,+holdT||0));
  ['ptxu_Colour:m_rgbaMinKFP','ptxu_Colour:m_rgbaMaxKFP'].forEach(nm=>{ const ks=ptKfp(sgn,nm); if(!ks||ks.length<2) return;
    const ch=i=>ks.map(k=>[k[0],k[i]]), endA=ks[ks.length-1][4], at=(t,a)=>[r6(t),r6(interpPts(ch(1),t)),r6(interpPts(ch(2),t)),r6(interpPts(ch(3),t)),r6(a)];
    const keys=[at(0,1)]; if(holdT>1e-4) keys.push(at(holdT,1)); keys.push(at(1,endA)); sgn.particle.kfp[nm]=keys; }); }
// host_motion.heartbeat_keys: held beats after the pop has grown.
const BEAT_HOLD=0.10, POP_SIZE_MOVES=['heartbeat','jelly','grow','slam','spring','glitch','unfold','popout'];
function heartbeatKeys(n,size){ n=Math.max(1,Math.min(3,Math.round(n))); const amp=1+size/100, a0=0.18, a1=0.92, slot=(a1-a0)/n, keys=[[0,1]];
  for(let i=0;i<n;i++){ const start=a0+i*slot, hold=Math.min(BEAT_HOLD,slot*0.40), peak=start+slot*0.30;
    keys.push([Math.round(peak*1e4)/1e4,amp],[Math.round((peak+hold)*1e4)/1e4,amp],[Math.round((start+slot)*1e4)/1e4,1]); }
  keys.push([1,1]); const out=[]; keys.forEach(k=>{ if(out.length&&Math.abs(out[out.length-1][0]-k[0])<1e-4) out[out.length-1]=k; else out.push(k); }); return out; }
// host_motion._fit_keys: drop the key a straight line misses least until 12 are left.
function fitKeys(keys){ keys=keys.map(k=>k.slice());
  while(keys.length>12){ let drop=1, score=Infinity;
    for(let i=1;i<keys.length-1;i++){ const [t0,,v0]=keys[i-1], [t1,,v1]=keys[i], [t2,,v2]=keys[i+1], span=t2-t0, f=span<=1e-9?0:(t1-t0)/span, err=Math.abs(v1-(v0+(v2-v0)*f)); if(err<score){ score=err; drop=i; } }
    keys.splice(drop,1); }
  return keys; }
function popFactors(P){ const S=k=>tagSlider(P,k), id=P['tag-move'];
  if(id==='heartbeat'){ const p=heartbeatKeys(S('tag-beat-count'),S('tag-beat-size')); return [p,p]; }
  if(id==='jelly') return tagJelly(S('tag-jelly-squash'),S('tag-jelly-wobbles'));
  if(id==='slam') return tagSlam(S('tag-slam-size'),S('tag-slam-squash'));
  if(id==='spring'){ const [w,h]=tagSpring(S('tag-spring-stretch')); return [w.concat([[1,1]]),h.concat([[1,1]])]; }
  if(id==='glitch') return tagGlitch(S('tag-glitch-amount'),S('tag-glitch-count'));
  if(id==='unfold') return tagUnfold(S('tag-unfold-time'),S('tag-unfold-overshoot'));
  if(id==='popout'){ const p=tagPopout(S('tag-popout-size'),S('tag-popout-at')); return [p,p]; }
  const a=S('tag-grow-start')/100, b=S('tag-grow-end')/100, p=[0,0.25,0.5,0.75,1].map(t=>[t,a+(b-a)*t]); return [p,p]; }
// host_motion.overlay_pop: the movement times the pop already on sp_sign.
function overlayPop(sgn,P){ if(!sgn||!sgn.particle||!sgn.particle.kfp||sgn.signMotionBaked) return false; const [fw,fh]=popFactors(P); sgn.signMotionBaked=P['tag-move'];
  ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'].forEach(nm=>{ const ks=ptKfp(sgn,nm); if(!ks||!ks.length) return;
    const z=ks[0][3], w=ks[0][4], xs=ks.map(k=>[k[0],k[1]]), ys=ks.map(k=>[k[0],k[2]]);
    const times=mergeTimes(ks.map(k=>k[0]), fw.map(p=>p[0]), fh.map(p=>p[0]));
    sgn.particle.kfp[nm]=fitKeys(times.map(t=>[t, r6(interpPts(xs,t)*interpPts(fw,t)), r6(interpPts(ys,t)*interpPts(fh,t)), z, w])); });
  return true; }
// host_motion._signature_tag on the page's name tag rule (flight.TAGS)
function signatureTag(sgn,id){ const t=(flights().tags||{})[id]; if(!t) return; const E=sgn.emitter.kfp, K=sgn.particle.kfp;
  ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'].forEach(nm=>{ const ks=ptKfp(sgn,nm); if(!ks||!ks.length) return; const full=[1,2,3,4].map(i=>interpPts(ks.map(k=>[k[0],k[i]]),0.5));
    K[nm]=t.size.map(([at,w,h])=>[at,r6(full[0]*w),r6(full[1]*h),full[2],full[3]]); });
  if(!t.accel) return; FLIGHT_ACC.forEach(n=>{ K[n]=clone(t.accel); }); ['ptxu_Dampening:m_xyzMinKFP','ptxu_Dampening:m_xyzMaxKFP'].forEach(n=>{ K[n]=t.damp?clone(t.damp):[[0,0,0,0,0]]; });   // 1.8.7: a hold (flight.tag_damp)
  sgn.particle.beh=Object.assign({},sgn.particle.beh||{},{Acceleration:Object.assign({EnableGravity:0},(sgn.particle.beh||{}).Acceleration||{})});
  E[FLIGHT_SPEED]=[[0,t.speed,t.speed,0,0]]; ['ptxEmitterRule:m_accnScalarKFP','ptxEmitterRule:m_dampeningScalarKFP'].forEach(n=>{ if((E[n]||[]).length) E[n]=[[0,100,100,100,100]]; });
  E['ptxEmitterRule:m_particleLifeKFP']=[[0,t.life,t.life,0.01,0.01]];
  if(t.spin){ const B=sgn.particle.beh; B.Rotation=Object.assign({},B.Rotation||{},{AccumulateAngle:1});   // 1.8.7: a turn (flight.tag_spin, host_motion._rotation)
    ['ptxu_Rotation:m_angleMinKFP','ptxu_Rotation:m_angleMaxKFP'].forEach(n=>{ K[n]=t.spin.map(k=>[k[0],k[1],0,0,0]); }); } }
function applyTagMove(sgn,P){
  const id=TAG_MOVES.includes(P['tag-move'])?P['tag-move']:null; if(!id||!sgn||!sgn.particle||!sgn.particle.kfp) return null;
  if(sgn.signMotionBaked) return null; // keys already on this rule (a second pass would multiply the size keys again)
  sgn.signMotionBaked=id; // TAGMOVE (1.7.4): the sim draws these keys; preview-sim's signMotion() overlay is skipped
  const S=k=>tagSlider(P,k);
  if((flights().tags||{})[id]) signatureTag(sgn,id);
  else if(id==='heartbeat'){ const pts=tagBeats(S('tag-beat-count'),S('tag-beat-size')), f=t=>t>=BEATS[0]&&t<=BEATS[1]?interpPts(pts,t):1; tagSizeKeys(sgn,pts.map(p=>p[0]),f,f); }
  else if(id==='jelly'){ const pair=tagJelly(S('tag-jelly-squash'),S('tag-jelly-wobbles')); const inn=t=>t>=JELLY[0]&&t<=JELLY[1]; tagSizeKeys(sgn,pair[0].map(p=>p[0]),t=>inn(t)?interpPts(pair[0],t):1,t=>inn(t)?interpPts(pair[1],t):1); }
  else if(id==='grow'){ const a=S('tag-grow-start')/100, b=S('tag-grow-end')/100, f=t=>a+(b-a)*t; tagSizeKeys(sgn,[0,0.25,0.5,0.75,1],f,f); }
  else if(id==='hang'){ const ks=emKfp(sgn,'m_particleLifeKFP'), f=S('tag-hang-time')/100; if(ks) ks.forEach(k=>{ k[1]*=f; k[2]*=f; }); }
  else if(id==='sway'||id==='tilt'){ const B=sgn.particle.beh=sgn.particle.beh||{}; B.Rotation=Object.assign({}, B.Rotation||{}, {AccumulateAngle:1}); // deg/s keys, one swing then settle
    const K=sgn.particle.kfp;
    if(id==='sway'){ const ks=emKfp(sgn,'m_particleLifeKFP'), life=ks&&ks.length?(ks[0][1]+ks[0][2])/2:1.6; const keys=tagSway(S('tag-sway-angle'),S('tag-sway-speed'),life>0?life:1.6);
      K['ptxu_Rotation:m_angleMinKFP']=keys.map(k=>[k[0],k[1],0,0,0]); K['ptxu_Rotation:m_angleMaxKFP']=keys.map(k=>[k[0],k[1],0,0,0]); }
    else { const a=S('tag-tilt-angle'), turn=S('tag-tilt-turn'); K['ptxu_Rotation:m_initialAngleMinKFP']=[[0,a,0,0,0]]; K['ptxu_Rotation:m_initialAngleMaxKFP']=[[0,a,0,0,0]];
      K['ptxu_Rotation:m_angleMinKFP']=[[0,turn,0,0,0]]; K['ptxu_Rotation:m_angleMaxKFP']=[[0,turn,0,0,0]]; } }
  else if(id==='slam'){ const [fw,fh]=tagSlam(S('tag-slam-size'),S('tag-slam-squash')); slamSizeKeys(sgn,fw,fh); }
  else if(id==='spring'){ const [wp,hp]=tagSpring(S('tag-spring-stretch')); tagSizeKeys(sgn,wp.map(p=>p[0]),t=>t<=SPRING_END?interpPts(wp,t):1,t=>t<=SPRING_END?interpPts(hp,t):1); }
  else if(id==='snap'||id==='pendulum'){ const B=sgn.particle.beh=sgn.particle.beh||{}; B.Rotation=Object.assign({}, B.Rotation||{}, {AccumulateAngle:1});
    const K=sgn.particle.kfp, life=signLife(sgn);
    let keys; if(id==='snap'){ const [init,ks]=tagSnap(S('tag-snap-angle'),S('tag-snap-overshoot'),life); keys=ks;
      K['ptxu_Rotation:m_initialAngleMinKFP']=[[0,init,0,0,0]]; K['ptxu_Rotation:m_initialAngleMaxKFP']=[[0,init,0,0,0]]; }
    else keys=tagPendulum(S('tag-pend-angle'),S('tag-pend-keep'),life);
    K['ptxu_Rotation:m_angleMinKFP']=keys.map(k=>[k[0],k[1],0,0,0]); K['ptxu_Rotation:m_angleMaxKFP']=keys.map(k=>[k[0],k[1],0,0,0]); }
  else if(id==='glitch'||id==='unfold'||id==='popout'){ const [fw,fh]=popFactors(P); factorSizeKeys(sgn,fw,fh); }
  else if(id==='twirl'||id==='tada'){ const B=sgn.particle.beh=sgn.particle.beh||{}; B.Rotation=Object.assign({}, B.Rotation||{}, {AccumulateAngle:1});
    const K=sgn.particle.kfp, life=signLife(sgn); let keys;
    if(id==='twirl') keys=tagTwirl(S('tag-twirl-turns'),S('tag-twirl-windup'),life);
    else { const [pts,rate]=tagTada(S('tag-tada-size'),S('tag-tada-angle'),life); factorSizeKeys(sgn,pts,pts); keys=rate; }
    K['ptxu_Rotation:m_angleMinKFP']=keys.map(k=>[k[0],k[1],0,0,0]); K['ptxu_Rotation:m_angleMaxKFP']=keys.map(k=>[k[0],k[1],0,0,0]); }
  return id; }
function streakKeys(ks,born,end){ if(!ks||!ks.length) return ks; const x=ks[0][1], z=ks[0][3], w=ks[0][4]; return [[0,x,born,z,w],[1,x,end,z,w]]; }
function particleKind(P,key,fallback){
  const raw=P&&P[key];
  if(raw==null||String(raw).trim()===''){
    if(key==='fw-particle'&&String((P&&(P['glitter-kind']||P['glitter-layer']))||'')==='png') return 'png';
    return fallback;
  }
  const v=String(raw); return ['sparks','confetti','png','texture'].includes(v)?v:fallback; }
function fireworkBurstId(kind){ return kind==='sparks'?'sp_fw_sparks':kind==='png'?'sp_picture':kind==='texture'?'sp_fw_texture':'sp_glitter'; }
function findFireworkBurst(rules, kind){
  const ids=kind==='sparks'?['sp_fw_sparks']:kind==='png'?['sp_picture','sp_fw_png']:kind==='texture'?['sp_fw_texture']:['sp_glitter'];
  for(const id of ids){ const r=rules.find(x=>x&&x.id===id&&x.id!=='sp_fw_shell'&&x.id!=='sp_fw_apex'); if(r) return r; }
  return null; }
function pinCarrier(r, F, H, dur, setE){
  r.disabled=false; r.group='kill';
  if(r.emitter) r.emitter.oneShot=1;
  setE(r,'ptxEmitterRule:m_speedScalarKFP',[[0,F.speed,F.speed,0,0]]);
  setE(r,'ptxEmitterRule:m_particleLifeKFP',[[0,F.t,F.t,0.01,0.01]]);
  setE(r,'ptxEmitterRule:m_sizeScalarKFP',[[0,0,0,0,0]]);
  setE(r,'ptxEmitterRule:m_spawnRateOverTimeKFP',[[0,1,1,0,0]]);
  setE(r,'ptxCreationDomain:m_positionKFP',[[0,0,0,0.20,0]]);
  setE(r,'ptxTargetDomain:m_positionKFP',[[0,0,0,1,0]]);
  r.effect=Object.assign({},r.effect||{duration:dur},{duration:dur});
  r.event={startRatio:F.delay/dur,endRatio:Math.min(1,F.tb/dur),playback:[1,1],zoom:[1,1]};
}
const BURST_PINK=[1,75/255,106/255]; // #FF4B6A, the same lift firework_chain._bright writes
function fileSrc(value){ if(!value) return ''; if(typeof value==='string') return value; if(typeof value==='object') return value.url||value.path||''; return ''; }
function pictureSrc(P){ return fileSrc(P&&P['glitter-png'])||fileSrc(P&&P['particle-png']); }
function burstRgb(P){
  // Unset colour-glitter exports as white. A near-black tint is lifted so an additive sheet is not a black ring.
  const rgb=hexRgb(P&&P['colour-glitter'])||[1,1,1];
  return Math.max(rgb[0],rgb[1],rgb[2])<0.35?BURST_PINK.slice():rgb.slice();
}
function burstLook(P, kind){
  const src=pictureSrc(P), pictured=kind==='png'&&!!src, rgb=pictured?[1,1,1]:burstRgb(P);
  const hex='#'+rgb.map(v=>Math.max(0,Math.min(255,Math.round(v*255))).toString(16).padStart(2,'0')).join('');
  return {rgb:rgb, hex:hex, blend:pictured?0:1, pictured:pictured, src:pictured?src:'', texture:pictured?'ptfx_sp_picture':'ptfx_glow_rgb'};
}
function fadeKeys(rgb, hold){ const h=hold==null?0.7:hold; return [[0,rgb[0],rgb[1],rgb[2],1],[h,rgb[0],rgb[1],rgb[2],1],[1,rgb[0],rgb[1],rgb[2],0]]; }
function lightningGameTop(snapped){
  // Filmed tops of the export bolt. 3 / 6 / 12 m dials read about 3.5 / 7.5 / 12.8 m in game.
  if(!(snapped>0)) return 0;
  if(snapped>=11) return 12.8;
  if(snapped>=5) return 7.5;
  return 3.5;
}
const LIGHTNING_W=0.13;
// A picked PNG is alpha-blended. 0.8 puts a fully opaque pixel at the top of the filmed 0.3–0.8 band.
// Confetti's white glow peaks near 249/255 once the tonemap (knee 0.8) sees a 1.24 pre-value.
const PNG_GAIN=0.8, GLOW_GAIN=1.24;
const CONFETTI_BOLT=[250/255,229/255,180/255]; // filmed warm of a white confetti bolt on the game spark sheet
const BOLT_WHITE='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAAAFklEQVR4nGP8////fwYkwMSABggLAAAGXQQE3kxYjAAAAABJRU5ErkJggg==';
function tonemapChannel(x){ const k=0.8; if(!(x>k)) return x; return k+(1-k)*(1-Math.exp(-(x-k)/(1-k))); }
function preTonemapChannel(x){ const k=0.8; if(!(x>k)) return x; const u=Math.min(0.999,(x-k)/(1-k)); return k-(1-k)*Math.log(1-u); }
function preTonemap(rgb){ return rgb.map(preTonemapChannel); }
function opaqueAverage(data){
  if(!data||data.length<4) return null;
  let n=0, r=0, g=0, b=0;
  for(let i=0;i+3<data.length;i+=4){ if(data[i+3]<128) continue; n++; r+=data[i]; g+=data[i+1]; b+=data[i+2]; }
  if(!n) return null;
  return [r/n/255, g/n/255, b/n/255];
}
function b64Bytes(s){
  if(typeof Buffer!=='undefined') return new Uint8Array(Buffer.from(s,'base64'));
  if(typeof atob!=='function') return null;
  const bin=atob(s), out=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++) out[i]=bin.charCodeAt(i)&255;
  return out;
}
function inflateZlib(bytes){
  if(typeof require!=='function') return null;
  try{ return new Uint8Array(require('zlib').inflateSync(Buffer.from(bytes))); }catch(e){ return null; }
}
function decodePng(bytes){
  if(!bytes||bytes.length<8) return null;
  let p=8, w=0, h=0, color=6, parts=[];
  while(p+12<=bytes.length){
    const len=((bytes[p]<<24)|(bytes[p+1]<<16)|(bytes[p+2]<<8)|bytes[p+3])>>>0;
    const type=String.fromCharCode(bytes[p+4],bytes[p+5],bytes[p+6],bytes[p+7]);
    const data=bytes.subarray(p+8, p+8+len);
    if(type==='IHDR'){
      w=((data[0]<<24)|(data[1]<<16)|(data[2]<<8)|data[3])>>>0;
      h=((data[4]<<24)|(data[5]<<16)|(data[6]<<8)|data[7])>>>0;
      color=data[9];
      if(data[8]!==8||data[12]!==0||(color!==6&&color!==2)) return null;
    } else if(type==='IDAT') parts.push(data);
    else if(type==='IEND') break;
    p+=12+len;
  }
  if(!(w>0&&h>0)||!parts.length) return null;
  let n=0; parts.forEach(x=>n+=x.length);
  const idat=new Uint8Array(n); let o=0; parts.forEach(x=>{ idat.set(x,o); o+=x.length; });
  const raw=inflateZlib(idat); if(!raw) return null;
  const bpp=color===6?4:3, stride=w*bpp, out=new Uint8Array(w*h*4);
  let s=0, prev=new Uint8Array(stride);
  for(let y=0;y<h;y++){
    const filter=raw[s++]; if(s+stride>raw.length) return null;
    const row=new Uint8Array(stride);
    for(let x=0;x<stride;x++){
      const left=x>=bpp?row[x-bpp]:0, up=prev[x], ul=x>=bpp?prev[x-bpp]:0;
      let v=raw[s+x];
      if(filter===1) v+=left;
      else if(filter===2) v+=up;
      else if(filter===3) v+=(left+up)>>1;
      else if(filter===4){ const p0=left+up-ul, pa=Math.abs(p0-left), pb=Math.abs(p0-up), pc=Math.abs(p0-ul); v+=pa<=pb&&pa<=pc?left:pb<=pc?up:ul; }
      row[x]=v&255;
    }
    s+=stride; prev=row;
    for(let x=0;x<w;x++){
      const i=(y*w+x)*4, j=x*bpp;
      out[i]=row[j]; out[i+1]=row[j+1]; out[i+2]=row[j+2]; out[i+3]=bpp===4?row[j+3]:255;
    }
  }
  return out;
}
function pngAverage(src){
  const s=String(src||''), at=s.indexOf('base64,');
  if(at<0) return null;
  const bytes=b64Bytes(s.slice(at+7));
  const rgba=bytes&&decodePng(bytes);
  return rgba?opaqueAverage(rgba):null;
}
const boltMemo=new Map();
function rememberBolt(src, rgb){ if(src&&rgb&&rgb.length>=3) boltMemo.set(String(src), rgb.slice(0,3)); }
function rememberedBolt(src){ return src?boltMemo.get(String(src))||null:null; }
function boltTint(P, kind, src){
  // Confetti bolts export onto the spark sheet, which reads warm. A PNG bolt exports the picture, so the tint is its opaque average.
  if(kind==='png'){ const avg=pngAverage(src||pictureSrc(P))||rememberedBolt(src||pictureSrc(P)); return avg?nudgeBolt(avg):null; }
  if(kind==='confetti'){ const picked=hexRgb(P&&P['ln-colour'])||[1,1,1]; return [0,1,2].map(i=>Math.min(1, picked[i]*CONFETTI_BOLT[i])); }
  return (hexRgb(P&&P['ln-colour'])||[1,1,1]).slice();
}
function fitSprite(hw, hh, bright, minPx){
  // Confetti (glow) keeps its world size. Expanding a far piece to minPx was turning h12 into the largest coverage.
  if(bright==='glow') return {hw:hw, hh:hh, cov:1, thinU:false, thinV:false};
  const mp=minPx>0?minPx:0.75;
  let cov=1, thinU=false, thinV=false;
  if(hw<mp){ cov*=Math.sqrt(Math.max(hw,0)/mp); hw=mp; thinU=true; }
  if(hh<mp){ cov*=Math.sqrt(Math.max(hh,0)/mp); hh=mp; thinV=true; }
  return {hw:hw, hh:hh, cov:cov, thinU:thinU, thinV:thinV};
}
function boltDrawRgb(rule){
  // null means "do not draw". A PNG bolt that is still grey-white has not been tinted yet.
  if(!rule||rule.awaitTint) return null;
  const tint=rule.boltRgb;
  if(!tint||tint.length<3) return null;
  const hi=Math.max(tint[0],tint[1],tint[2]), lo=Math.min(tint[0],tint[1],tint[2]);
  if(!(hi>0)||hi>1.001) return null;
  if(rule.kind==='png'&&hi>0.65&&hi-lo<0.04) return null;
  return tint.slice(0,3);
}
// The filmed PNG bolt sits brighter than a flat mean of every opaque pixel. Lift toward 240, and stop at 1 so the core cannot clip to white.
function nudgeBolt(rgb){
  if(!rgb) return null;
  const m=Math.max(rgb[0],rgb[1],rgb[2]);
  if(!(m>0)) return rgb.slice();
  const k=m>=240/255?1:Math.min(1.25,(240/255)/m);
  return rgb.map(v=>Math.min(1, v*k));
}
function paintBurstColour(bur, P, kind){
  const look=burstLook(P, kind), K=bur.particle&&bur.particle.kfp; if(!K) return look;
  const keys=fadeKeys(look.rgb, kind==='confetti'?0.85:0.7);
  K['ptxu_Colour:m_rgbaMinKFP']=keys.map(k=>k.slice());
  K['ptxu_Colour:m_rgbaMaxKFP']=keys.map(k=>k.slice());
  bur.particle.head=Object.assign({}, bur.particle.head||{}, {BlendSet:look.blend, IsSoft:0, IsLit:0, DiffuseMode:0, TexFrameIDMin:0, TexFrameIDMax:0});
  if(look.pictured){
    bur.texture={name:'ptfx_sp_picture', key:'shape:my-picture', src:look.src, grid:{cols:1,rows:1}, role:'art', blank:false};
    // The donor's additive class (exposure 0.13) was flattening the picture. Alpha blend keeps the PNG's own pixels.
    bur.simGain=PNG_GAIN; bur.tune={class:'art', exposure:1};
  } else if(kind==='confetti'){
    // The glow lookalike's white core is ~1% of the cell. A small sprite mips that to ~90/255, and the luminance cut multiplies it again.
    // A solid piece keeps the gain: tonemap(1.24) is about 249, which is the filmed peak.
    bur.texture={name:'shape:confetti-piece', key:'shape:confetti-piece', src:BOLT_WHITE, grid:{cols:1,rows:1}, blank:false};
    bur.simGain=GLOW_GAIN; bur.simBright='glow'; bur.tune={class:'glow', exposure:1};
    K['ptxu_Colour:m_emissiveIntensityKFP']=[[0,1,1,0,0]];
  } else {
    bur.texture={name:'ptfx_glow_rgb', blank:false, grid:{cols:2,rows:2}};
    K['ptxu_Colour:m_emissiveIntensityKFP']=[[0,4,4,0,0]];
  }
  return look;
}
function paintSparkColour(bur, P){
  const spark=hexRgb(P&&P['colour-sparks']); if(!spark||!bur.particle||!bur.particle.kfp) return;
  const keys=[[0,spark[0],spark[1],spark[2],1],[1,spark[0],spark[1],spark[2],0]];
  bur.particle.kfp['ptxu_Colour:m_rgbaMinKFP']=keys;
  bur.particle.kfp['ptxu_Colour:m_rgbaMaxKFP']=keys.map(k=>k.slice());
  bur.particle.head=Object.assign({}, bur.particle.head||{}, {BlendSet:1, IsSoft:0});
  if(!(bur.texture&&bur.texture.src)) bur.texture={name:'ptfx_glow_rgb', blank:false, grid:{cols:2,rows:2}};
}
function paintLightningBolt(r, P, z, seg, kind){
  kind=kind||'confetti';
  const prior=r.texture&&r.texture.src||'';
  const src=kind==='png'?(pictureSrc(P)||prior):'';
  const logical=boltTint(P, kind, src);
  // Stay at or under 1. A missing PNG average is invisible, not white: a white quad under the tint clipped the core.
  const known=!!logical;
  const shown=known?logical.map(v=>Math.min(1, Math.max(0, v))):[0,0,0];
  const keys=known?fadeKeys(shown):[[0,0,0,0,0],[1,0,0,0,0]];
  const E=r.emitter&&r.emitter.kfp, K=r.particle&&r.particle.kfp;
  if(E){
    E['ptxEmitterRule:m_speedScalarKFP']=[[0,0,0,0,0]];
    E['ptxEmitterRule:m_sizeScalarKFP']=[[0,100,100,100,100]];
    E['ptxEmitterRule:m_particleLifeKFP']=[[0,0.80,0.80,0.01,0.01]];
    // One layer. Two additive copies of the same quad stacked past 1 and the core clipped to white.
    E['ptxEmitterRule:m_spawnRateOverTimeKFP']=[[0,1,1,0,0]];
    E['ptxCreationDomain:m_positionKFP']=[[0,0,0,z,0]];
    E['ptxTargetDomain:m_positionKFP']=[[0,0,0,z,0]];
    E['ptxCreationDomain:m_sizeOuterKFP']=[[0,0,0,0,0]];
    E['ptxCreationDomain:m_sizeInnerKFP']=[[0,0,0,0,0]];
  }
  if(K){
    // A full white quad. The glow sheet's bright core was about a third of the cell, so 0.13 m drew as 0.05 m.
    K['ptxu_Size:m_whdMinKFP']=[[0,LIGHTNING_W,seg,0,0],[1,LIGHTNING_W,seg,0,0]];
    K['ptxu_Size:m_whdMaxKFP']=[[0,LIGHTNING_W,seg,0,0],[1,LIGHTNING_W,seg,0,0]];
    K['ptxu_Size:m_tblrScalarKFP']=[[0,1,1,1,1],[1,1,1,1,1]];
    K['ptxu_Colour:m_rgbaMinKFP']=keys.map(k=>k.slice());
    K['ptxu_Colour:m_rgbaMaxKFP']=keys.map(k=>k.slice());
    K['ptxu_Colour:m_emissiveIntensityKFP']=[[0,1,1,0,0]];
  }
  if(r.particle){
    r.particle.head=Object.assign({}, r.particle.head||{}, {IsSoft:0, BlendSet:1, IsLit:0, DiffuseMode:0});
    r.particle.beh=r.particle.beh||{};
    r.particle.beh.Sprite=Object.assign({}, r.particle.beh.Sprite||{}, {AlignmentMode:0});
  }
  r.pictureSrc=src;
  r.boltRgb=known?shown.slice():null;
  r.awaitTint=kind==='png'&&!known;
  r.simGain=1;
  r.simBright='bolt';
  r.texture={name:'shape:bolt-solid', key:'shape:bolt-solid', src:BOLT_WHITE, grid:{cols:1,rows:1}, blank:false};
}
// 1.8.6: the trail as firework_chain writes it (TRAIL_SPAWN, TRAIL_SCALAR, the size keys and TRAIL_GLOW), so the preview's line is the pack's.
const FW_TRAIL={rate:[60,66],scalar:80,min:[[0,0.10,0.55,0,0],[1,0.08,0.36,0,0]],max:[[0,0.16,0.90,0,0],[1,0.12,0.55,0,0]],glow:[2.5,3]};
function applyFirework(rules,P,setE,setP,aim){
  const F=fireworkTiming(P), H=F.h, kind=particleKind(P,'fw-particle','confetti'), trailOn=motionSlider(P,'fw-trail')>=0.5;
  const by=id=>rules.find(r=>r&&r.id===id);
  const carried=!!by('sp_fw_shell');
  const src=by('sp_sparks')||by('sp_fw_shell'); if(!src) return F;
  const burstId=fireworkBurstId(kind);
  // A carried export already swapped the hook for the invisible carriers. The sim has no
  // child spawner, so the trail and the burst have to be drawn on the kill timeline.
  if(!carried) rules.forEach(r=>{ if(r&&r.group==='kill'&&r.id!=='sp_sign'&&r.id!=='sp_flash') r.disabled=true; });
  const dur=Math.max(SHELL_MIN_DURATION, F.tb+Math.max(kind==='sparks'?0.7:F.burstLife, 0.9)+0.15);
  if(!carried) growDuration(rules, dur);
  let shell=by('sp_fw_shell');
  if(!shell){
    shell=clone(src); shell.id='sp_fw_shell'; shell.emitterName='sp_fw_carrier'; shell.notes=['firework carrier'];
    shell.emitter=clone(src.emitter); shell.emitter.kfp=clone(src.emitter.kfp);
    shell.particle=clone(src.particle); shell.particle.kfp=clone(src.particle.kfp);
    rules.push(shell);
  }
  pinCarrier(shell, F, H, dur, setE);
  let apex=by('sp_fw_apex');
  if(!apex){
    apex=clone(shell); apex.id='sp_fw_apex'; apex.emitterName='sp_fw_apex'; apex.notes=['firework apex'];
    apex.emitter=clone(shell.emitter); apex.emitter.kfp=clone(shell.emitter.kfp);
    apex.particle=clone(shell.particle); apex.particle.kfp=clone(shell.particle.kfp);
    rules.push(apex);
  }
  pinCarrier(apex, F, H, dur, setE);
  if(trailOn){
    let tr=by('sp_fw_trail')||by('sp_fw_trail_streak');
    if(!tr){
      tr=clone(shell); tr.id='sp_fw_trail'; tr.notes=['firework trail'];
      tr.emitter=clone(shell.emitter); tr.emitter.kfp=clone(shell.emitter.kfp);
      tr.particle=clone(shell.particle); tr.particle.kfp=clone(shell.particle.kfp);
      rules.push(tr);
    }
    tr.disabled=false; tr.group=tr.group||'kill';
    if(tr.emitter) tr.emitter.oneShot=0;
    // The export's trail is a child of the carrier. The sim has no child spawner, so the birth point rides 0.20 m to the
    // apex and each piece lives the whole climb, as in the pack.
    const climb=Math.max(0.05, F.climb||(F.tb-(F.delay||0)));
    const hold=Math.max(climb,0.45);
    setE(tr,'ptxEmitterRule:m_spawnRateOverTimeKFP',[[0,FW_TRAIL.rate[0],FW_TRAIL.rate[1],0,0]]);
    setE(tr,'ptxEmitterRule:m_particleLifeKFP',[[0,hold,hold,0.01,0.01]]);
    setE(tr,'ptxEmitterRule:m_sizeScalarKFP',[[0,FW_TRAIL.scalar,FW_TRAIL.scalar,FW_TRAIL.scalar,100]]);
    setE(tr,'ptxEmitterRule:m_speedScalarKFP',[[0,0,0,0,0]]);
    setE(tr,'ptxCreationDomain:m_positionKFP',[[0,0,0,0.20,0],[1,0,0,H,0]]);
    setE(tr,'ptxCreationDomain:m_sizeOuterKFP',[[0,0,0,0,0]]);
    setE(tr,'ptxCreationDomain:m_sizeInnerKFP',[[0,0,0,0,0]]);
    setE(tr,'ptxTargetDomain:m_positionKFP',[[0,0,0,1,0]]);
    if(tr.particle&&tr.particle.kfp){
      tr.particle.kfp['ptxu_Size:m_whdMinKFP']=clone(FW_TRAIL.min);
      tr.particle.kfp['ptxu_Size:m_whdMaxKFP']=clone(FW_TRAIL.max);
      tr.particle.kfp['ptxu_Colour:m_emissiveIntensityKFP']=[[0,FW_TRAIL.glow[0],FW_TRAIL.glow[1],0,0]];
      tr.particle.kfp['ptxu_Acceleration:m_xyzMinKFP']=[[0,0,0,0,0]];
      tr.particle.kfp['ptxu_Acceleration:m_xyzMaxKFP']=[[0,0,0,0,0]];
    }
    tr.effect=Object.assign({},tr.effect||{duration:dur},{duration:dur});
    tr.event={startRatio:F.delay/dur,endRatio:Math.min(1,F.tb/dur),playback:[1,1],zoom:[1,1]};
  }
  // PNG burst is the picture rule (extra_sprite / sp_picture), not a glitter clone.
  // The host's real-fx list is only the shell, the apex and the trail. Synthesize the burst
  // from the apex in that case. The fw-particle setting picks the look. It does not need a
  // burst rule to already be in the list.
  let bur=kind==='png'?rules.find(r=>r&&(r.picture||r.id==='sp_picture'||r.id==='sp_fw_png')):findFireworkBurst(rules, kind);
  if(!bur) bur=findFireworkBurst(rules, kind);
  // 1.8.6: the Sparks burst is a copy of Sparks, as firework_chain.burst_rule writes it, so its streaks point along the flight. The page
  // copied the glitter dot here, so the streaks lay at random angles. Sparks itself stays as the user set it.
  const ownSparks=!bur&&kind==='sparks'&&!!by('sp_sparks'); if(ownSparks) bur=by('sp_sparks');
  if(!bur) bur=by('sp_glitter')||by('sp_sparks');
  const carrierDonor=!bur||ownSparks;
  if(!bur) bur=by('sp_fw_apex')||by('sp_fw_shell');
  if(bur){ const inplace=!carrierDonor&&kind==='png'&&(bur.picture||bur.id==='sp_picture'||bur.id==='sp_fw_png');
    if(!inplace){ const donor=bur; const nextId=burstId==='sp_picture'?(donor.id==='sp_fw_png'?'sp_fw_png':burstId):burstId;
      bur=clone(donor); bur.id=nextId;
      bur.previewSynthesized=true;
      bur.emitter=clone(donor.emitter); bur.emitter.kfp=clone(donor.emitter&&donor.emitter.kfp);
      bur.particle=clone(donor.particle); bur.particle.kfp=clone(donor.particle&&donor.particle.kfp);
      // The glitter amount owns the stock sp_glitter rule. The firework burst is its own rule,
      // so a zero Glitter amount cannot leave a disabled count-0 rule in its place.
      if(!carrierDonor&&donor.id===nextId){ const at=rules.indexOf(donor); if(at>=0) rules.splice(at,1); }
      else if(!carrierDonor&&donor.id!=='sp_fw_shell'&&donor.id!=='sp_fw_apex'&&donor.id!=='sp_fw_trail'&&donor.id!=='sp_fw_trail_streak') donor.disabled=true;
      rules.push(bur); }
    bur.disabled=false; bur.fireworkBurst=true; bur.group=bur.group||'kill'; bur.notes=['firework burst'];
    if(bur.emitter){ bur.emitter=clone(bur.emitter); bur.emitter.kfp=clone(bur.emitter.kfp); bur.emitter.oneShot=1;
      bur.emitter.target=Object.assign({}, bur.emitter.target||{}, {type:'Sphere'}); }
    if(bur.particle){ bur.particle=clone(bur.particle); bur.particle.kfp=clone(bur.particle.kfp); }
    const life=kind==='sparks'?[0.32,0.48]:[F.burstLife,F.burstLife], picked=Math.floor(motionSlider(P,'fw-burst-count')+0.5);
    const count=kind==='png'?Math.min(24,picked):picked; // host_motion.PICTURE_COUNT_MAX, as firework_chain writes
    // 3D starburst at the burst size. A 0.5 sphere times (size / 0.5) reaches fw-burst-size in about a second.
    const sphere=0.5, oz=sphere;
    const world=Math.min(12, motionSlider(P,'fw-burst-size')*motionSlider(P,'fw-burst-width'));
    const spd=r4(world/sphere);
    setE(bur,'ptxCreationDomain:m_positionKFP',[[0,0,0,H,0]]);
    setE(bur,'ptxCreationDomain:m_sizeOuterKFP',[[0,0.02,0.02,0.02,0]]);
    setE(bur,'ptxCreationDomain:m_sizeInnerKFP',[[0,0,0,0,0]]);
    setE(bur,'ptxTargetDomain:m_positionKFP',[[0,0,0,0,0]]);
    setE(bur,'ptxTargetDomain:m_sizeOuterKFP',[[0,sphere,sphere,oz,0]]);
    setE(bur,'ptxTargetDomain:m_sizeInnerKFP',[[0,r4(sphere*0.98),r4(sphere*0.98),r4(oz*0.98),0]]);
    setE(bur,'ptxEmitterRule:m_speedScalarKFP',[[0,spd,spd,0,0]]);
    setE(bur,'ptxEmitterRule:m_spawnRateOverTimeKFP',[[0,count,count,0,0]]);
    setE(bur,'ptxEmitterRule:m_particleLifeKFP',[[0,life[0],life[1],0.01,0.01]]);
    setE(bur,'ptxEmitterRule:m_sizeScalarKFP',[[0,kind==='confetti'?100:80,kind==='confetti'?100:80,kind==='confetti'?100:80,100]]);
    if(bur.particle&&bur.particle.kfp){
      const grav=kind==='sparks'?0:-1;
      bur.particle.kfp['ptxu_Dampening:m_xyzMinKFP']=[[0,0,0,0,0]];
      bur.particle.kfp['ptxu_Dampening:m_xyzMaxKFP']=[[0,0,0,0,0]];
      bur.particle.kfp['ptxu_Acceleration:m_xyzMinKFP']=[[0,0,0,grav,0]];
      bur.particle.kfp['ptxu_Acceleration:m_xyzMaxKFP']=[[0,0,0,grav,0]];
      if(kind==='sparks'){
        bur.particle.kfp['ptxu_Size:m_whdMinKFP']=[[0,0.03,0.22,0,0],[1,0.02,0.08,0,0]];
        bur.particle.kfp['ptxu_Size:m_whdMaxKFP']=[[0,0.05,0.34,0,0],[1,0.03,0.12,0,0]];
        paintSparkColour(bur, P);
      } else {
        paintBurstColour(bur, P, kind);
        bur.particle.beh=bur.particle.beh||{};
        bur.particle.beh.Sprite=Object.assign({}, bur.particle.beh.Sprite||{}, {AlignmentMode:kind==='texture'?1:0});
        if(kind==='png'){
          bur.particle.kfp['ptxu_Size:m_whdMinKFP']=[[0,0.18,0.18,0,0],[1,0.18,0.18,0,0]];
          bur.particle.kfp['ptxu_Size:m_whdMaxKFP']=[[0,0.28,0.28,0,0],[1,0.28,0.28,0,0]];
        } else if(kind==='texture'){
          bur.particle.kfp['ptxu_Size:m_whdMinKFP']=[[0,0.06,0.42,0,0],[1,0.04,0.22,0,0]];
          bur.particle.kfp['ptxu_Size:m_whdMaxKFP']=[[0,0.10,0.64,0,0],[1,0.06,0.32,0,0]];
        } else {
          // Half the r9 linear size, a quarter of that area. The filmed world area is about 0.11–0.18 m² of dots, not the 0.47–0.76 m² those quads covered.
          bur.particle.kfp['ptxu_Size:m_whdMinKFP']=[[0,0.030,0.048,0,0],[1,0.030,0.048,0,0]];
          bur.particle.kfp['ptxu_Size:m_whdMaxKFP']=[[0,0.042,0.066,0,0],[1,0.042,0.066,0,0]];
        }
      }
    }
    bur.effect=Object.assign({},bur.effect||{duration:dur},{duration:dur});
    bur.event={startRatio:F.tb/dur,endRatio:Math.min(1,(F.tb+life[1])/dur),playback:[1,1],zoom:[1,1]};
    bur.apex=H; }
  const fl=by('sp_flash');
  if(fl&&fl.emitter){ fl.disabled=false; setE(fl,'ptxCreationDomain:m_positionKFP',[[0,0,0,H,0]]); setE(fl,'ptxTargetDomain:m_positionKFP',[[0,0,0,H,0]]);
    fl.effect=Object.assign({},fl.effect||{duration:dur},{duration:dur});
    fl.event=Object.assign({},fl.event||{},{startRatio:F.tb/dur,endRatio:Math.min(1,(F.tb+0.4)/dur)}); }
  const pop=motionSlider(P,'fw-tag-pop')>=0.5, sgn=by('sp_sign');
  if(pop&&sgn){ sgn.disabled=false; setE(sgn,'ptxCreationDomain:m_positionKFP',[[0,0,0,H,0]]);
    const hold=motionSlider(P,'fw-tag-hold'), tagLife=0.15+hold+0.15;
    setE(sgn,'ptxEmitterRule:m_speedScalarKFP',[[0,0,0,0,0]]);
    setE(sgn,'ptxEmitterRule:m_particleLifeKFP',[[0,r4(tagLife),r4(tagLife),0.01,0.01]]);
    const grow=r6(0.15/tagLife), held=r6((0.15+hold)/tagLife);
    ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'].forEach(nm=>{ const ks=ptKfp(sgn,nm); if(!ks||!ks.length) return;
      const pts=ks.map(k=>[k[0],k[2]]), mid=interpPts(pts,0.5); if(ks.length<=4&&ks[0][2]<0.5*Math.max(mid,1e-6)) return;
      const scale=mid>1e-6?mid/1.06:1, start=0.36*scale, full=1.44*scale, z=ks[0][3], w=ks[0][4];
      sgn.particle.kfp[nm]=[[0,r6(start),r6(start),z,w],[grow,r6(full),r6(full),z,w],[held,r6(full),r6(full),z,w],[1,r6(full),r6(full),z,w]]; });
    opaqueUntil(sgn,held);
    sgn.effect=Object.assign({},sgn.effect||{duration:dur},{duration:dur});
    sgn.event=Object.assign({},sgn.event||{},{startRatio:F.tb/dur,endRatio:Math.min(1,(F.tb+tagLife)/dur)}); }
  return F; }
function growDuration(rules,seconds){
  const kill=rules.filter(r=>r&&r.group==='kill'&&r.effect&&r.effect.duration>0);
  const old=kill.length?kill[0].effect.duration:0.4;
  if(old>=seconds-1e-9) return old;
  const k=old/seconds;
  kill.forEach(r=>{ const e=r.event||{}; r.effect=Object.assign({},r.effect,{duration:seconds});
    r.event=Object.assign({},e,{startRatio:(e.startRatio||0)*k,endRatio:(e.endRatio!=null?e.endRatio:1)*k}); });
  return seconds;
}
// hs-flash-texture: null for default, else {name, src} of the sprite the sim draws on sp_flash.
const FLASH_TEX={starburst:{name:'ptfx_starbursts_rgb',src:'shapes/particles/starburst.png'},'flash-star':{name:'ptfx_star_rgb',src:'texture-library/flash-star.png'}};
function flashTexture(P){
  const id=String((P&&P['hs-flash-texture'])||'default-glow').trim().toLowerCase();
  if(!id||id==='default'||id==='default-glow'||id==='classic') return null;
  if(FLASH_TEX[id]) return FLASH_TEX[id];
  // a library shape (texture_library.FLASH_LIBRARY): the tint mask the export points sp_flash at
  const lib=window.MM_TEXTURE_LIBRARY&&window.MM_TEXTURE_LIBRARY.rows||[];
  if(['star','skull','crown','sparkle','sp-logo','diamond'].indexOf(id)>=0||lib.some(function(r){ return r[0]===id; }))
    return {name:'ptfx_sp_lib_'+id.replace(/-/g,'_'), src:'texture-library/'+id+'-w.png'};
  return null; }
// The sp_flash rule drawing the chosen picture, the way the export builds it: one picture (frame 0, no cell animation), tinted
// by the flash colour (DiffuseMode 4). The texture carries a page key (shape:/lib:), so the renderer loads src instead of looking
// the name up as a game texture. Library masks are white (mask:true, like Marbles); the two stock sprites tint by luminance.
// Returns r itself when the flash is the default, so the stock rule is untouched.
function flashSwap(r,P){
  const ft=flashTexture(P); if(!r||!ft) return r;
  const lib=!FLASH_TEX[String(P['hs-flash-texture']).trim().toLowerCase()];
  const head=Object.assign({}, r.particle&&r.particle.head, {TexFrameIDMin:0,TexFrameIDMax:0,DiffuseMode:4});
  const beh=Object.assign({}, r.particle&&r.particle.beh); delete beh.AnimateTexture;
  const particle=Object.assign({}, r.particle, {head, beh});
  return Object.assign({}, r, {previewOnly:true, particle, texture:{name:ft.name, key:(lib?'lib:':'shape:')+ft.name+':'+ft.src, src:ft.src, grid:{cols:1,rows:1}, mask:lib}}); }
// The same swap over a finished rules object (the host / real-fx rules replace the page's own, and know nothing of this key).
function paintFlash(res,P){
  if(!res||!Array.isArray(res.rules)||!flashTexture(P)) return res;
  let hit=false;
  const rules=res.rules.map(function(r){ if(!r||r.id!=='sp_flash') return r; const n=flashSwap(r,P); if(n!==r) hit=true; return n; });
  return hit?Object.assign({}, res, {rules}):res; }
/* 1.7.4 sparks: Strobe colour on Sparks · Directional cone (hs-sparks-strobe). The export writes it through
   headshot_fx.extend -> fx_types.colour_rows('strobe') on the dir_sparks colour target: hard switches between
   hs-sparks-strobe-a and -b, every particle in sync, the type's own alpha (the target's "alpha" list, not the rule's),
   rgbaMin = rgbaMax, RGBAMaxEnable 0. It ships only with the cone on, the strobe flag on and the sparks not pulled in
   (headshot_fx.summary sparksStrobe). The sim had no strobe for sparks, so the cone kept its own colour.
   Run over finished rules (JS mirror, host or real-fx): the rows do not depend on the rule's own keys, so rules that
   already carry the export's strobe come back equal. */
const STROBE_ALPHA=[[0,0],[0.05,1],[0.7,1],[1,0]];          // effect_registry dir_sparks colour.targets[0].alpha
const STROBE_DEFAULT={a:'#D933FF',b:'#26CCFF',steps:8,least:2,rate:3}; // headshot_fx.DEFAULTS / STROBE_STEPS / STROBE_LEAST / STROBE_MAX_RATE
const CONE_LIFE={def:2.2,lo:1.0,hi:2.2,min:0.8/2.2};          // headshot hs-cone-life default / RANGES; pt32 life min = 0.8/2.2 x v
function strobeFlags(){ const BX=typeof window!=='undefined'?window.MMBuilderX:null; // bloodfx-fx.js: the host's dev flags and template support
  if(!BX) return {strobe:true,reverse:true,sparks:true};
  const f=BX.flags||{}, s=BX.support||{}; return {strobe:f.strobe===true,reverse:f.reverse===true,sparks:s.sparks!==false}; }
function sparkStrobeOn(P){ P=P||{}; const fl=strobeFlags(), on=v=>v===true||v==='true';
  if(!fl.strobe||!on(P['hs-sparks-strobe'])||!on(P['hs-cone'])||P['sparks-on']===false) return false;
  return !(fl.reverse&&fl.sparks&&on(P['hs-sparks-reverse'])); } // headshot_fx.summary: the pull-in owns sp_sparks
// headshot_fx.strobe_switches(shortest_life('dir_sparks', knobs)): the page table first (headshot_fx.switch_table), else the same maths
function sparkStrobeSteps(P){ const D=(typeof window!=='undefined'&&window.MM_HEADSHOT_FX)||{}, steps=D.strobeSteps||STROBE_DEFAULT.steps, least=D.strobeLeast||STROBE_DEFAULT.least, rate=D.strobeMaxRate||STROBE_DEFAULT.rate;
  let v=num(P&&P['hs-cone-life'],CONE_LIFE.def); v=Math.min(CONE_LIFE.hi,Math.max(CONE_LIFE.lo,v));
  const tb=D.strobeSwitches&&D.strobeSwitches.sparks, n=tb&&tb.by?tb.by[String(+v.toFixed(4))]:null;
  if(n!=null&&isFinite(+n)) return +n;
  return Math.max(least,Math.min(steps,Math.floor(CONE_LIFE.min*v*rate+1e-9))); }
// fx_types.colour_rows mode 'strobe' (5-decimal key times), as [t, r, g, b, a] rows
function strobeRows(cols,steps,alpha){ const r5=x=>Math.round(x*1e5)/1e5, ts=new Set(alpha.map(k=>r5(k[0])));
  for(let k=0;k<steps;k++){ if(k){ ts.add(r5(k/steps)); ts.add(r5(k/steps+0.001)); } else ts.add(0); }
  const pal=cols.length>=3?cols.slice(0,3):[cols[0],cols[1]||cols[0]];
  const aAt=t=>{ if(t<=alpha[0][0]) return alpha[0][1]; for(let i=1;i<alpha.length;i++){ const p=alpha[i-1], q=alpha[i]; if(t<=q[0]) return q[0]===p[0]?q[1]:p[1]+(q[1]-p[1])*(t-p[0])/(q[0]-p[0]); } return alpha[alpha.length-1][1]; };
  return [...ts].filter(t=>t<=1).sort((a,b)=>a-b).map(t=>{ const k=t>0.001?Math.min(steps-1,Math.floor((t-0.001)*steps+1e-9)):0, c=pal[k%pal.length]; return [t,c[0],c[1],c[2],aAt(t)]; }); }
function sparkStrobeRows(P){ const D=((typeof window!=='undefined'&&window.MM_HEADSHOT_FX)||{}).defaults||{};
  const a=hexRgb(P['hs-sparks-strobe-a'])||hexRgb(D['hs-sparks-strobe-a'])||hexRgb(STROBE_DEFAULT.a), b=hexRgb(P['hs-sparks-strobe-b'])||hexRgb(D['hs-sparks-strobe-b'])||hexRgb(STROBE_DEFAULT.b);
  return strobeRows([a,b],sparkStrobeSteps(P),STROBE_ALPHA); }
function paintSparkStrobe(res,P){
  if(!res||!Array.isArray(res.rules)||!sparkStrobeOn(P)) return res;
  const rows=sparkStrobeRows(P); let hit=false;
  const rules=res.rules.map(function(r){ if(!r||r.id!=='sp_sparks'||!r.particle) return r; hit=true;
    const kfp=Object.assign({}, r.particle.kfp, {'ptxu_Colour:m_rgbaMinKFP':rows.map(k=>k.slice()),'ptxu_Colour:m_rgbaMaxKFP':rows.map(k=>k.slice())});
    const beh=Object.assign({}, r.particle.beh); beh.Colour=Object.assign({}, beh.Colour, {RGBAMaxEnable:0});
    return Object.assign({}, r, {particle:Object.assign({}, r.particle, {kfp, beh}), colourShift:'strobe '+(rows.length)+' keys'}); });
  if(!hit) return res;
  if(Array.isArray(res.rules.hostSteps)) rules.hostSteps=res.rules.hostSteps;
  return Object.assign({}, res, {rules}); }
const SPARK_STROBE_READ=['hs-sparks-strobe','hs-sparks-strobe-a','hs-sparks-strobe-b','hs-cone','hs-cone-life','hs-sparks-reverse','sparks-on'];
/* 1.8.2 Stick at the head = shards (host_motion.apply_stick_shards, SHARD_*): one radial burst from the hit point,
   stopped by dampening after ~0.15 m, then held on the head bone; the dampening ends at SHARD_HOLD so each shard keeps a
   few mm/s of outward velocity and the velocity-aligned sprite keeps pointing out of the head. The filmed halo below is
   only the harness's motion-preset "stick" and the R0-08 hs-stick-halo-model 2 key now. */
const SHARD={count:[14,18],speed:[4.1,5.5],speed186:[3.6,3.6],shell:0.5,damp:12,hold:0.24,life:[1.6,2.0],born:0.02,len:[0.28,0.32],width:[0.020,0.030]};
/* 1.8.7 spark and shard sizes (host_motion SPARK_LEN_M / SPARK_WIDTH_M / SPARK_STRETCH_S / SHARD_LEN_M / SHARD_WIDTH_M,
   spark_size, spark_size_keys, apply_spark_size): metres AS DRAWN, so a key is the size / the emitter's size scalar.
   A flying spark is 1-1.6 cm wide, 9-11 cm long at birth and 4.5-5.5 cm at the end, plus 0.035 s x its speed of streak
   (it was the template's 1.9-2.8 m streak). A shard is a rigid 0.28-0.32 m x 2-3 cm with no speed stretch.
   Spark length (130 % = these numbers) scales the length and the stretch. The keys the rule had are kept on
   sp.size186 ({before, wrote}), so the texture picker can put them back for a picture-art look (the host plan skips the
   size for one); it does so only while the keys are still the ones written here. */
const SPARK187={on:true,len:[[0.09,0.11],[0.045,0.055]],width:[0.010,0.016],stretch:0.035,pct:130,flies:[1.6,2.0]};   // flies: host_motion SPARK_FLIES (width, length of a spark that flies its own way)
const SIZE187=['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP','ptxu_Size:m_tblrVelScalarKFP'];
const r5=x=>x;   // full precision on the page (the export writes 6 significant figures); tests/test_174_sparksfix.py reads Spark length to 1e-6
function sparkLenFactor(P){ const raw=(P||{})['spark-length']; let v=raw==null||raw===''||typeof raw==='boolean'?NaN:+raw; if(!isFinite(v)) v=SPARK187.pct;
  return Math.min(250,Math.max(30,v))/SPARK187.pct; }
function sparkSize(P){ P=P||{};
  if(!SPARK187.on||P['sparks-on']===false||P['hs-sparks']===false||P['hs-cone']===true) return null;
  if(['launch','float','firework','lightning','stick'].includes(P['motion-preset'])) return null;
  if((modelOn(P,'hs-firework-model')&&P['hs-firework']===true)||(modelOn(P,'hs-lightning-model')&&P['hs-lightning']===true)) return null;
  return sparkLenFactor(P); }
function sparkSizeScale(sp){ const q=sp&&sp.emitter&&sp.emitter.kfp&&sp.emitter.kfp['ptxEmitterRule:m_sizeScalarKFP'], x=q&&q[0]?+q[0][1]/100:0, y=q&&q[0]?+q[0][2]/100:0; return x>0&&y>0?[x,y]:[1,1]; }
function sparkFlies(P){ return !!(sparksFlightOn(P)||sparksInOutOn(P)||(P['hs-sparks-move']==='implode'&&sparksInOutOn(Object.assign({},P,{'hs-sparks-move':'inout'})))); }
function sparkSizeKeys(scale,f,shard,flies){ const sx=scale[0], sy=scale[1];
  if(shard){ const row=i=>[[0,r5(SHARD.width[i]/sx),r5(SHARD.len[i]*f/sy)],[1,r5(SHARD.width[i]/sx),r5(SHARD.len[i]*f/sy)]]; return {min:row(0),max:row(1),vel:[[0,0,0]]}; }
  const kw=flies?SPARK187.flies[0]:1, kl=flies?SPARK187.flies[1]:1, L=SPARK187.len.map(r=>r.map(v=>v*kl)), W=SPARK187.width.map(v=>v*kw), st=r5(SPARK187.stretch*f), row=i=>[[0,r5(W[i]/sx),r5(L[0][i]*f/sy)],[1,r5(W[i]/sx),r5(L[1][i]*f/sy)]];
  return {min:row(0),max:row(1),vel:[[0,st,0],[1,st,0]]}; }
function writeSparkSize(sp,f,shard,flies){ const K=sp.particle.kfp=sp.particle.kfp||{}, keys=sparkSizeKeys(sparkSizeScale(sp),f,shard,flies), rows=[keys.min,keys.max,keys.vel];
  const before={}; SIZE187.forEach((n,i)=>{ const old=K[n]; before[n]=Array.isArray(old)?old.map(q=>q.slice()):null;
    const z=Array.isArray(old)&&old[0]?+old[0][3]||0:0, w=Array.isArray(old)&&old[0]?+old[0][4]||0:0; K[n]=rows[i].map(q=>[q[0],q[1],q[2],z,w]); });
  const wrote={}; SIZE187.forEach(n=>{ wrote[n]=K[n].map(q=>q.slice()); });
  return {before,wrote}; }
function applySparkSize(rules,P){ const f=sparkSize(P); if(f==null||stickMode(P)) return false;
  const sp=rules.find(r=>r&&r.id==='sp_sparks'); if(!sp||!sp.particle) return false;
  sp.size186=writeSparkSize(sp,f,false,sparkFlies(P)); sp.sparkSize=f; return true; }
function shardDampKeys(){ const d=SHARD.damp; return [[0,d,d,d,0],[SHARD.hold,d,d,d,0],[Math.round((SHARD.hold+0.02)*1e4)/1e4,0,0,0,0],[1,0,0,0,0]]; }
function stickMode(P){ if(P['hs-sparks-move']!=='stick'||P['hs-cone']===true||P['motion-preset']==='firework'||P['motion-preset']==='lightning'||P['sparks-on']===false||P['hs-sparks']===false) return null;
  return String(P['hs-stick-halo-model'])==='2'||P['motion-preset']==='stick'?'halo':'shards'; }
function applyStickShards(rules,P){
  if(stickMode(P)!=='shards') return false;
  const sp=rules.find(r=>r&&r.id==='sp_sparks'); if(!sp||!sp.emitter||!sp.particle) return false;
  sp.disabled=false; sp.emitter.oneShot=1;
  const E=sp.emitter.kfp=sp.emitter.kfp||{}, b=SHARD.born, o=SHARD.shell, i=r6(SHARD.shell*0.98);
  E['ptxCreationDomain:m_positionKFP']=[[0,0,0,0,0]];
  E['ptxCreationDomain:m_sizeOuterKFP']=[[0,b,b,b,0]]; E['ptxCreationDomain:m_sizeInnerKFP']=[[0,0,0,0,0]];
  E['ptxTargetDomain:m_positionKFP']=[[0,0,0,0,0]];
  E['ptxTargetDomain:m_sizeOuterKFP']=[[0,o,o,o,0]]; E['ptxTargetDomain:m_sizeInnerKFP']=[[0,i,i,i,0]];
  const spd=SPARK187.on?SHARD.speed:SHARD.speed186;   // the 1.8.7 range goes with the 1.8.7 shard (host_motion.apply_stick_shards)
  E['ptxEmitterRule:m_speedScalarKFP']=[[0,spd[0],spd[1],0,0]];
  E['ptxEmitterRule:m_dampeningScalarKFP']=[[0,100,100,0,0]]; E['ptxEmitterRule:m_accnScalarKFP']=[[0,100,100,0,0]];
  const lk=E['ptxEmitterRule:m_particleLifeKFP'], zw=lk&&lk.length?[lk[0][3],lk[0][4]]:[0,0];
  E['ptxEmitterRule:m_particleLifeKFP']=[[0,SHARD.life[0],SHARD.life[1],zw[0],zw[1]]];
  E['ptxEmitterRule:m_spawnRateOverTimeKFP']=[[0,SHARD.count[0],SHARD.count[1],0,0]];
  const K=sp.particle.kfp=sp.particle.kfp||{};
  K['ptxu_Dampening:m_xyzMinKFP']=shardDampKeys(); K['ptxu_Dampening:m_xyzMaxKFP']=shardDampKeys();
  K['ptxu_Acceleration:m_xyzMinKFP']=[[0,0,0,0,0],[1,0,0,0,0]]; K['ptxu_Acceleration:m_xyzMaxKFP']=[[0,0,0,0,0],[1,0,0,0,0]];
  K['ptxu_MatrixWeight:m_mtxWeightKFP']=[[0,1,1,0,0],[1,1,1,0,0]];
  sp.particle.beh=sp.particle.beh||{}; sp.particle.beh.MatrixWeight=sp.particle.beh.MatrixWeight||{};
  if(SPARK187.on){ writeSparkSize(sp,sparkLenFactor(P),true); delete sp.size186; sp.shardSize=sparkLenFactor(P); }   // 1.8.7: one foot long
  sp.stickShards=true; sp.stickHalo=false; sp.stickHaloHidden=false; // shards draw with smoke on too
  return true; }
/* 1.8.2 In, then out (host_motion.in_out_shell / in_out_domains / apply_sparks_in_out, firework_chain._in_out): a shell
   outside a point target on the centre, so the sim's aim model (sim.js aimFor, control_map.VELOCITY) flies every piece in,
   through the centre at 1 / speed seconds, and out the other side. */
const IO={target:0.04,inner:0.9,flatZ:0.1,minOut:0.5,speedMax:12,sparkConverge:0.18,sparkReach:1.5,fwConverge:0.22};
function inOutShell(reach,life,converge){ const s=1/Math.max(0.05,converge), out=Math.max(IO.minOut,s*life-1);
  return [r4(Math.min(Math.max(0.05,reach)/out,IO.speedMax/s)), r4(s)]; }
function inOutDomains(r,radius,speed,flat,centre){ const E=r.emitter.kfp=r.emitter.kfp||{}, c=centre||[0,0,0], rz=flat?radius*IO.flatZ:radius, k=IO.inner, t=IO.target;
  E['ptxCreationDomain:m_positionKFP']=[[0,c[0],c[1],c[2],0]];
  E['ptxCreationDomain:m_sizeOuterKFP']=[[0,radius,radius,r4(rz),0]];
  E['ptxCreationDomain:m_sizeInnerKFP']=[[0,r4(radius*k),r4(radius*k),r4(rz*k),0]];
  E['ptxTargetDomain:m_positionKFP']=[[0,c[0],c[1],c[2],0]];
  E['ptxTargetDomain:m_sizeOuterKFP']=[[0,t,t,t,0]]; E['ptxTargetDomain:m_sizeInnerKFP']=[[0,0,0,0,0]];
  E['ptxEmitterRule:m_speedScalarKFP']=[[0,speed,speed,0,0]];
  r.emitter.target=Object.assign({},r.emitter.target||{},{type:'Sphere'}); r.emitter.creation=Object.assign({},r.emitter.creation||{},{type:'Sphere'});
  r.aimInOut=true; return r; }
function sparksInOutOn(P){ return P['hs-sparks-move']==='inout'&&P['hs-cone']!==true&&P['motion-preset']!=='firework'&&P['motion-preset']!=='lightning'&&P['sparks-on']!==false&&P['hs-sparks']!==false; }
function applySparksInOut(rules,P){
  if(!sparksInOutOn(P)) return false;
  const sp=rules.find(r=>r&&r.id==='sp_sparks'); if(!sp||!sp.emitter||!sp.particle) return false;
  const lk=sp.emitter.kfp&&sp.emitter.kfp['ptxEmitterRule:m_particleLifeKFP'], life=lk&&lk.length?(lk[0][1]+lk[0][2])/2:0.6;
  const [radius,speed]=inOutShell(IO.sparkReach,life>0?life:0.6,IO.sparkConverge);
  sp.emitter.oneShot=1; inOutDomains(sp,radius,speed,false);
  const K=sp.particle.kfp=sp.particle.kfp||{}, z=[[0,0,0,0,0],[1,0,0,0,0]];
  ['ptxu_Dampening:m_xyzMinKFP','ptxu_Dampening:m_xyzMaxKFP','ptxu_Acceleration:m_xyzMinKFP','ptxu_Acceleration:m_xyzMaxKFP'].forEach(k=>{ if(k in K) K[k]=z.map(x=>x.slice()); });
  sp.sparksInOut=true; return true; }
/* 1.8.6 Implode (host_motion.apply_sparks_implode): a deep shell pulled into one point, braked there by a dampening key. */
const IMPLODE={radius:2.4,inner:0.6,arrive:0.3,life:0.42,brakeAt:0.28,brake:60};
function applySparksImplode(rules,P){
  if(P['hs-sparks-move']!=='implode'||!sparksInOutOn(Object.assign({},P,{'hs-sparks-move':'inout'}))) return false;
  const sp=rules.find(r=>r&&r.id==='sp_sparks'); if(!sp||!sp.emitter||!sp.particle) return false;
  const I=IMPLODE, k=r4(I.radius*I.inner), at=r4(I.brakeAt/I.life), b=I.brake;
  sp.emitter.oneShot=1; inOutDomains(sp,I.radius,r4(1/I.arrive),false);
  sp.emitter.kfp['ptxCreationDomain:m_sizeInnerKFP']=[[0,k,k,k,0]]; sp.emitter.kfp['ptxEmitterRule:m_particleLifeKFP']=[[0,I.life,I.life,0.01,0.01]];
  const K=sp.particle.kfp=sp.particle.kfp||{};
  ['ptxu_Acceleration:m_xyzMinKFP','ptxu_Acceleration:m_xyzMaxKFP'].forEach(n=>{ if(n in K) K[n]=[[0,0,0,0,0],[1,0,0,0,0]]; });
  ['ptxu_Dampening:m_xyzMinKFP','ptxu_Dampening:m_xyzMaxKFP'].forEach(n=>{ if(n in K) K[n]=[[0,0,0,0,0],[at,0,0,0,0],[r4(at+0.02),b,b,b,0],[1,b,b,b,0]]; });
  sp.sparksImplode=true; return true; }
/* Sparks Straight / Narrow = host_motion.spark_cone + particle_burst.spark_cone_shape: a thin disc cut from the unit sphere
   around world up. Same gates, same keys (tests/test_185_spark_cone.py compares the two). */
const SPARK_CONE={min:20,max:60,thin:0.02,picks:['straight','narrow'],moves:['','falling','straight','wide','narrow']};
function sparkCone(P){
  const move=String(P['hs-sparks-move']||''), dir=String(P['spark-direction']||''), C=SPARK_CONE;
  if(!C.moves.includes(move)||!(C.picks.includes(move)||C.picks.includes(dir))) return null;
  if(P['hs-cone']===true||P['hs-sparks-reverse']===true||P['sparks-on']===false||P['hs-sparks']===false) return null;
  if(['stick','launch','float','firework','lightning'].includes(P['motion-preset'])) return null;
  if(modelOn(P,'hs-firework-model')&&P['hs-firework']===true||modelOn(P,'hs-lightning-model')&&P['hs-lightning']===true) return null;
  const s=P['spark-spread']==null?NaN:+P['spark-spread']; if(!isFinite(s)||!(s>0&&s<360)) return null;
  return Math.max(C.min,Math.min(C.max,s)); }
function sparkConeShape(spread){ const h=spread*Math.PI/360; return [r6(Math.cos(h)),r6(Math.sin(h)),SPARK_CONE.thin]; }
function applySparkCone(rules,P){
  const spread=sparkCone(P); if(spread==null) return false;
  const sp=rules.find(r=>r&&r.id==='sp_sparks'); if(!sp||!sp.emitter) return false;
  const [z,radius,thin]=sparkConeShape(spread), E=sp.emitter.kfp=sp.emitter.kfp||{};
  E['ptxTargetDomain:m_positionKFP']=[[0,0,0,z,0]]; E['ptxTargetDomain:m_sizeOuterKFP']=[[0,radius,radius,thin,0]];
  E['ptxTargetDomain:m_sizeInnerKFP']=[[0,0,0,0,0]]; return true; }
// firework_chain._in_out on the sim's burst stand-in: the plain burst's reach (speed x 0.5 x mean life), centred at its height.
function fireworkInOut(rules,P){
  if(!(motionSlider(P,'fw-in-out')>=0.5)) return false;
  const bur=rules.find(r=>r&&r.fireworkBurst&&!r.disabled); if(!bur||!bur.emitter||!bur.emitter.kfp) return false;
  const E=bur.emitter.kfp, sk=E['ptxEmitterRule:m_speedScalarKFP'], lk=E['ptxEmitterRule:m_particleLifeKFP'], cp=E['ptxCreationDomain:m_positionKFP'];
  const spd=sk&&sk.length?sk[0][1]:1, life=lk&&lk.length?(lk[0][1]+lk[0][2])/2:1, centre=cp&&cp.length?cp[0].slice(1,4):[0,0,0];
  const flat=motionSlider(P,'fw-burst-shape')<0.5, [radius,speed]=inOutShell(spd*0.5*life,life,IO.fwConverge);
  inOutDomains(bur,radius,speed,flat,centre); bur.notes=(bur.notes||[]).concat(['in, then out']); return true; }
function applyStickHalo(rules,P){
  if(stickMode(P)!=='halo') return;
  const sp=rules.find(r=>r&&r.id==='sp_sparks'); if(!sp||!sp.emitter) return;
  const dur=growDuration(rules,1);
  sp.disabled=false; sp.emitter.oneShot=0;
  const set=(k,v)=>{ sp.emitter.kfp[k]=v; };
  set('ptxEmitterRule:m_speedScalarKFP',[[0,0.40,0.40,0,0]]);
  set('ptxCreationDomain:m_sizeOuterKFP',[[0,0.22,0.22,0.22,0]]);
  set('ptxCreationDomain:m_sizeInnerKFP',[[0,0.10,0.10,0.10,0]]);
  set('ptxCreationDomain:m_positionKFP',[[0,0,0,0.18,0]]);
  set('ptxTargetDomain:m_positionKFP',[[0,0,0,1,0]]);
  set('ptxEmitterRule:m_particleLifeKFP',[[0,0.16,0.22,0.01,0.01]]);
  set('ptxEmitterRule:m_spawnRateOverTimeKFP',[[0,50,70,0,0]]);
  const K=sp.particle.kfp; K['ptxu_Dampening:m_xyzMinKFP']=[[0,6,6,6,0]]; K['ptxu_Dampening:m_xyzMaxKFP']=[[0,6,6,6,0]];
  K['ptxu_Acceleration:m_xyzMinKFP']=[[0,0,0,0,0],[1,0,0,0,0]]; K['ptxu_Acceleration:m_xyzMaxKFP']=[[0,0,0,0,0],[1,0,0,0,0]];
  K['ptxu_MatrixWeight:m_mtxWeightKFP']=[[0,1,1,0,0],[1,1,1,0,0]];
  sp.particle.beh=sp.particle.beh||{}; sp.particle.beh.MatrixWeight=sp.particle.beh.MatrixWeight||{};
  const end=Math.min(1,1/Math.max(dur,1e-6));
  sp.event=Object.assign({},sp.event,{startRatio:0,endRatio:end});
  const big=String(P['hs-stick-halo-model'])==='2';
  if(big){
    const key='ptxEmitterRule:m_sizeScalarKFP', rows=sp.emitter.kfp[key];
    if(Array.isArray(rows)&&rows.length) sp.emitter.kfp[key]=rows.map(function(row){
      const n=row.slice(); for(let i=1;i<=3;i++) if(typeof n[i]==='number') n[i]*=3; return n; });
  }
  const smoke=rules.some(function(x){ return x&&(x.id==='sp_smoke'||x.id==='sp_smoke_big')&&!x.disabled; });
  sp.stickHalo=true;
  sp.stickHaloHidden=!big&&smoke;
}
function boltSegments(height){ const n=Math.max(1,Math.round(height/3)); const seg=height/n; const names=['sp_bolt','sp_bolt_b','sp_bolt_s2','sp_bolt_s3'];
  return names.slice(0,n).map((id,i)=>({id,z:(i+0.5)*seg,seg})); }
function applyBoltColumn(rules,P){
  const h=+P['tag-bolt-height']; if(![3,6,12].includes(h)) return;
  const src=rules.find(r=>r&&r.id==='sp_sparks'); if(!src) return;
  const dur=growDuration(rules,1.6), lo=0.08/dur, hi=Math.min(0.95,(0.08+0.80)/dur);
  const lead=rules.find(r=>r&&r.group==='kill'&&r.effect);
  boltSegments(h).forEach(seg=>{
    const r=clone(src); r.id=seg.id; r.emitterName=seg.id; r.disabled=false; r.group='kill'; r.stickHalo=false; r.notes=['bolt '+h+' m'];
    r.emitter=clone(src.emitter); r.emitter.oneShot=1; r.emitter.kfp=clone(src.emitter.kfp);
    r.particle=clone(src.particle); r.particle.kfp=clone(src.particle.kfp); r.particle.head=Object.assign({},src.particle.head,{IsSoft:0,BlendSet:1});
    const E=r.emitter.kfp, K=r.particle.kfp;
    E['ptxEmitterRule:m_particleLifeKFP']=[[0,0.80,0.80,0.01,0.01]]; E['ptxEmitterRule:m_speedScalarKFP']=[[0,0,0,0,0]];
    E['ptxEmitterRule:m_sizeScalarKFP']=[[0,100,100,100,100]]; E['ptxEmitterRule:m_spawnRateOverTimeKFP']=[[0,2,2,0,0]];
    E['ptxCreationDomain:m_positionKFP']=[[0,0,0,seg.z,0]]; E['ptxTargetDomain:m_positionKFP']=[[0,0,0,seg.z,0]];
    K['ptxu_Size:m_whdMinKFP']=[[0,0.50,seg.seg,0,0],[1,0.50,seg.seg,0,0]];
    K['ptxu_Size:m_whdMaxKFP']=[[0,0.50,seg.seg,0,0],[1,0.50,seg.seg,0,0]];
    const white=[[0,1,1,1,1],[0.70,1,1,1,1],[0.85,1,1,1,0.75],[1,1,1,1,0]];
    K['ptxu_Colour:m_rgbaMinKFP']=white.map(k=>k.slice()); K['ptxu_Colour:m_rgbaMaxKFP']=white.map(k=>k.slice());
    r.effect=Object.assign({},(lead&&lead.effect)||{duration:dur},{duration:dur});
    r.event={startRatio:lo,endRatio:hi,playback:[1,1],zoom:[1,1]};
    rules.push(r);
  });
}
function applyLightning(rules,P){
  const raw=motionSlider(P,'ln-height'), snapped=raw<1.5?0:(raw<4.5?3:(raw<9?6:12));
  const kind=particleKind(P,'ln-particle','sparks');
  const src=rules.find(r=>r&&r.id==='sp_sparks');
  if(!src) return {h:snapped,kind};
  rules.forEach(r=>{ if(r&&r.group==='kill'&&r.id!=='sp_flash'&&r.id!=='sp_sign') r.disabled=true; });
  const dur=growDuration(rules,1.6), lo=0.08/dur, hi=Math.min(0.95,(0.08+0.80)/dur);
  const n=snapped?Math.max(1,Math.round(snapped/3)):0, seg=n?snapped/n:0;
  const names=['sp_bolt','sp_bolt_b','sp_bolt_s2','sp_bolt_s3'];
  for(let i=0;i<n;i++){
    const r=clone(src); r.id=names[i]; r.emitterName=names[i]; r.disabled=false; r.group='kill'; r.notes=['lightning bolt'];
    r.emitter=clone(src.emitter); r.emitter.oneShot=1; r.emitter.kfp=clone(src.emitter.kfp);
    r.particle=clone(src.particle); r.particle.kfp=clone(src.particle.kfp);
    const z=(i+0.5)*seg, E=r.emitter.kfp, K=r.particle.kfp;
    E['ptxEmitterRule:m_particleLifeKFP']=[[0,0.80,0.80,0.01,0.01]];
    E['ptxEmitterRule:m_speedScalarKFP']=[[0,0,0,0,0]];
    E['ptxEmitterRule:m_sizeScalarKFP']=[[0,100,100,100,100]];
    E['ptxEmitterRule:m_spawnRateOverTimeKFP']=[[0,2,2,0,0]];
    E['ptxCreationDomain:m_positionKFP']=[[0,0,0,z,0]];
    E['ptxTargetDomain:m_positionKFP']=[[0,0,0,z,0]];
    K['ptxu_Size:m_whdMinKFP']=[[0,0.50,seg,0,0],[1,0.50,seg,0,0]];
    K['ptxu_Size:m_whdMaxKFP']=[[0,0.50,seg,0,0],[1,0.50,seg,0,0]];
    r.effect=Object.assign({},r.effect||{duration:dur},{duration:dur});
    r.event={startRatio:lo,endRatio:hi,playback:[1,1],zoom:[1,1]};
    r.bolt=snapped; r.kind=kind;
    // Sparks keep the tall additive streak (3 m reads as a column). The other
    // particles use that same column, drawn with a texture the preview has.
    if(kind!=='sparks'){
      const gameTop=lightningGameTop(snapped), bolt=gameTop/n;
      paintLightningBolt(r, P, (i+0.5)*bolt, bolt, kind);
    }
    rules.push(r);
  }
  const impact=clone(src); impact.id='sp_ln_impact'; impact.disabled=false; impact.group='kill'; impact.notes=['lightning impact'];
  impact.emitter=clone(src.emitter); impact.emitter.oneShot=1; impact.emitter.kfp=clone(src.emitter.kfp);
  impact.particle=clone(src.particle); impact.particle.kfp=clone(src.particle.kfp);
  const E=impact.emitter.kfp;
  E['ptxCreationDomain:m_positionKFP']=[[0,0,0,0.2,0]];
  E['ptxTargetDomain:m_positionKFP']=[[0,0,0,0,0]];
  E['ptxEmitterRule:m_speedScalarKFP']=[[0,5,5,0,0]];
  E['ptxEmitterRule:m_spawnRateOverTimeKFP']=[[0,16,16,0,0]];
  E['ptxEmitterRule:m_particleLifeKFP']=[[0,0.45,0.70,0.01,0.01]];
  impact.effect=Object.assign({},impact.effect||{duration:dur},{duration:dur});
  impact.event={startRatio:0.02,endRatio:0.55,playback:[1,1],zoom:[1,1]};
  impact.kind=kind;
  if(kind==='png') impact.disabled=true; // one bolt layer; the picture spray was the white core and the magenta fringe
  if(kind!=='sparks'&&impact.particle&&impact.particle.kfp){
    impact.particle.kfp['ptxu_Size:m_whdMinKFP']=[[0,0.08,0.08,0,0],[1,0.08,0.08,0,0]];
    impact.particle.kfp['ptxu_Size:m_whdMaxKFP']=[[0,0.14,0.14,0,0],[1,0.14,0.14,0,0]];
    impact.particle.head=Object.assign({},impact.particle.head||{},{BlendSet:0,IsSoft:0});
    impact.particle.beh=impact.particle.beh||{};
    impact.particle.beh.Sprite=Object.assign({},impact.particle.beh.Sprite||{},{AlignmentMode:0});
  }
  rules.push(impact);
  return {h:snapped,kind};
}
function boltHeightOf(P){ const raw=motionSlider(P,'ln-height'); return raw<1.5?0:(raw<4.5?3:(raw<9?6:12)); }
function stripBolts(rules){
  for(let i=rules.length-1;i>=0;i--){ if(/^sp_bolt/.test(String(rules[i]&&rules[i].id||''))) rules.splice(i,1); } }
function stripImpact(rules){
  for(let i=rules.length-1;i>=0;i--){ if(String(rules[i]&&rules[i].id||'')==='sp_ln_impact') rules.splice(i,1); } }
function stripSynthesized(rules){
  for(let i=rules.length-1;i>=0;i--){ if(rules[i]&&rules[i].previewSynthesized) rules.splice(i,1); } }
function dressLightning(rules,P){
  const kind=particleKind(P,'ln-particle','sparks');
  const snapped=boltHeightOf(P);
  if(!snapped){ stripBolts(rules); return; }
  const bolts=rules.filter(r=>r&&/^sp_bolt/.test(String(r.id||'')));
  if(!bolts.length){ applyLightning(rules,P); return; }
  if(kind==='sparks'){
    // A previous non-spark dress spread the domain past the segment. Sparks stay on the segment.
    bolts.forEach(r=>{ const E=r.emitter&&r.emitter.kfp; if(!E) return;
      const row=E['ptxCreationDomain:m_sizeOuterKFP'];
      if(row&&row[0]&&row[0][3]>0.2){ E['ptxCreationDomain:m_sizeOuterKFP']=[[0,0,0,0,0]]; E['ptxCreationDomain:m_sizeInnerKFP']=[[0,0,0,0,0]]; } });
    return; }
  const gameTop=lightningGameTop(snapped), bolt=gameTop/Math.max(1,bolts.length);
  bolts.forEach((r,i)=>{
    r.disabled=false; r.kind=kind; r.bolt=snapped;
    paintLightningBolt(r, P, (i+0.5)*bolt, bolt, kind);
  });
  // The impact keeps the PNG sheet. White times that sheet blows the glyph centre and leaves a magenta edge on the bolt.
  if(kind==='png'){
    const impact=rules.find(r=>r&&r.id==='sp_ln_impact');
    if(impact) impact.disabled=true;
  }
}
function dressPreview(res,P){
  if(!res||!Array.isArray(res.rules)||!P) return res;
  res.rules.forEach(r=>{ if(r&&/^sp_sparks_[2-9]$/.test(r.id)){ r.emitterName=r.id; r.id='sp_sparks'; } });   // 1.8.6: the extra arms are Sparks to the page
  const preset=P['motion-preset'];
  stripSynthesized(res.rules);
  // Bolts are lightning-only. They stay in a cached host list after the motion changes,
  // and after the bolt height is turned off, until the preview is restarted.
  // Height 0 still draws the impact, which is what the export writes.
  if(preset!=='lightning'){ stripBolts(res.rules); stripImpact(res.rules); }
  else if(!(boltHeightOf(P)>0)) stripBolts(res.rules);
  const setE=(r,k,v)=>{ if(r&&r.emitter&&r.emitter.kfp) r.emitter.kfp[k]=v; };
  const setP=(r,k,v)=>{ if(r&&r.particle&&r.particle.kfp) r.particle.kfp[k]=v; };
  if(preset==='firework'){ applyFirework(res.rules,P,setE,setP); fireworkInOut(res.rules,P); }
  else if(preset==='lightning') dressLightning(res.rules,P);
  return res;
}
function applyConfettiFlight(rules,P){
  const move=P['hs-confetti-move']; if(P['hs-confetti']!==true||(move!=='fountain'&&move!=='fall')) return;
  if(rules.some(r=>r&&/^sp_confetti_/.test(r.id))) return;
  const src=rules.find(r=>r&&r.id==='sp_glitter'); if(!src) return;
  const fountain=move==='fountain', g=num(P['hs-confetti-gravity'],fountain?-0.75:1.2), hang=num(P['hs-confetti-hang'],fountain?1.6:0.7);
  const r=clone(src); r.id='sp_confetti_w'; r.emitterName=r.id; r.disabled=false; r.group='kill'; r.notes=['confetti '+move];
  r.emitter.oneShot=0;
  const E=r.emitter.kfp, K=r.particle.kfp;
  // Fountain lift follows gravity (negative gravity floats). Fall is pulled down hard enough
  // that the short preview reads as a descending cluster, the way the filmed fall does.
  const acc=fountain?(-0.65-g):-3.6, damp=fountain?0.45*hang:0.8;
  E['ptxEmitterRule:m_spawnRateOverTimeKFP']=[[0,28,36,0,0]];
  E['ptxEmitterRule:m_particleLifeKFP']=[[0,1.6,2.0,0.01,0.01]];
  E['ptxEmitterRule:m_speedScalarKFP']=fountain?[[0,4.2,4.6,0,0]]:[[0,0.05,0.15,0,0]];
  E['ptxCreationDomain:m_positionKFP']=fountain?[[0,0,0,0.9,0]]:[[0,0,0,2.4,0]];
  E['ptxCreationDomain:m_sizeOuterKFP']=fountain?[[0,0.25,0.25,0.15,0]]:[[0,0.18,0.18,0.12,0]];
  E['ptxTargetDomain:m_positionKFP']=[[0,0,0,1,0]];
  E['ptxTargetDomain:m_sizeOuterKFP']=fountain?[[0,0.35,0.35,0.15,0]]:[[0,0.12,0.12,0.05,0]];
  K['ptxu_Acceleration:m_xyzMinKFP']=[[0,0,0,acc,0]]; K['ptxu_Acceleration:m_xyzMaxKFP']=[[0,0,0,acc,0]];
  K['ptxu_Dampening:m_xyzMinKFP']=[[0,damp,damp,damp,0]]; K['ptxu_Dampening:m_xyzMaxKFP']=[[0,damp,damp,damp,0]];
  if(r.particle.head) r.particle.head=Object.assign({},r.particle.head,{BlendSet:0});
  if(r.particle.beh&&r.particle.beh.Sprite) r.particle.beh.Sprite=Object.assign({},r.particle.beh.Sprite,{AlignmentMode:0});
  const lead=rules.find(x=>x&&x.group==='kill'&&x.effect);
  r.effect=Object.assign({},(lead&&lead.effect)||{duration:2},{duration:Math.max(2,(lead&&lead.effect&&lead.effect.duration)||2)});
  r.event={startRatio:0,endRatio:0.85,playback:[1,1],zoom:[1,1]};
  const at=rules.findIndex(x=>x&&x.id==='sp_sign'); if(at>=0) rules.splice(at,0,r); else rules.push(r);
}
function modelOn(P,key){ const n=+P[key]; return n>=2; }
// primary_fx.has_pop_png: a pop only with the user's own PNG whose file exists. A freshly dropped picture has its page url.
function popPngReady(P){ return !!P&&(!!P['fw-pop-png-url']||(!!P['fw-pop-png']&&P['fw-pop-png-missing']!==true)); }
const FW_STOCK_TEX={'default-glow':'ptfx_glow_rgb','starburst':'ptfx_starbursts_rgb','flash-star':'ptfx_star_rgb'}; // texture_library.STOCK_TEX
/* Lightning and Firework model 2 pictures and colour bubbles, as the export writes them (primary_fx.py).
   Pictures are copies of modmaker/assets/primary and the baked bolt/impact DDS, in preview-sim/primary/. */
const PRIMARY_ART='preview-sim/primary/';
function modelColours(P,keys){ // same rule as primary_fx.colours(): empty stops the list, white is skipped
  const out=[]; for(const k of keys){ const h=String(P&&P[k]||'').toUpperCase(); if(/^#[0-9A-F]{6}$/.test(h)){ if(h!=='#FFFFFF') out.push(h); } else break; } return out; }
// 1.7.6 fwfix: firework_chain.colour_plan. trail: colour 1, black or none -> colour 2, else pink. additive: colour 2 / 1 when
// bright (>= 0.35), else pink. blended: colour 2 (near-black with a brighter colour 1 -> colour 1), else colour 1, else pink.
function fwColourPlan(c1,c2){ const t=c1?hexRgb(c1):null, b=c2?hexRgb(c2):null, mx=x=>x?Math.max(x[0],x[1],x[2]):-1;
  return {trail:mx(t)>1/255?c1:mx(b)>1/255?c2:FW_BURST_HEX, additive:mx(b)>=0.35?c2:mx(t)>=0.35?c1:FW_BURST_HEX,
    blended:(b&&t&&mx(b)<0.35&&mx(t)>mx(b))?c1:b?c2:t?c1:FW_BURST_HEX}; }
// 1.7.6 fwfix: primary_fx.burst_shape_mode. stock glow sheet / library mask (tint) / Your PNG (keep) / a Shape: tint with a colour, else keep.
function fwShapeMode(shape,coloured){ if(FW_STOCK_TEX[shape]) return 'stock';
  const rows=(typeof window!=='undefined'&&window.MM_TEXTURE_LIBRARY&&window.MM_TEXTURE_LIBRARY.rows)||[];
  if(rows.some(r=>r&&String(r.id)===shape&&!r.hidden)) return 'tint';
  if(shape==='png') return 'keep';
  return coloured?'tint':'keep'; }
function paintRule(r,hex){ const rgb=hexRgb(hex)||[1,1,1]; if(!r||!r.particle) return;
  r.particle.kfp=r.particle.kfp||{};
  for(const nm of ['ptxu_Colour:m_rgbaMinKFP','ptxu_Colour:m_rgbaMaxKFP']){ const rows=r.particle.kfp[nm];
    r.particle.kfp[nm]=rows&&rows.length?rows.map(k=>{ const n=k.slice(); n[1]=rgb[0]; n[2]=rgb[1]; n[3]=rgb[2]; return n; }):[[0,rgb[0],rgb[1],rgb[2],1]]; } }
// key 'realfx:<name>' + src is the only form the texture loader reads a picture from (textures.js); a bare name gets a placeholder.
function primaryTexture(r,name,url,art){ if(!r) return; r.texture={name:name, key:'realfx:'+name, src:url, grid:{cols:1,rows:1}, mask:false}; if(art) r.texture.role='art'; }
function applyStorm(rules,P){
  // The filmed storm: cloud at 4.7 m, two bolts, impact. Not the bolt column.
  const src=rules.find(r=>r&&r.id==='sp_sparks'); if(!src) return;
  rules.forEach(r=>{ if(r&&r.group==='kill') r.disabled=true; });
  function add(id,z,life,wh,start,end){
    const r=clone(src); r.id=id; r.emitterName=id; r.disabled=false; r.group='kill'; r.previewSynthesized=true; r.notes=['storm '+id];
    r.emitter=clone(src.emitter); r.emitter.oneShot=1; r.emitter.kfp=clone(src.emitter.kfp);
    r.particle=clone(src.particle); r.particle.kfp=clone(src.particle.kfp);
    // 1.6.10: camera-facing like the pack (AlignmentMode 0). The sparks clone is velocity-aligned, and gravity pulls the
    // zero-speed sprite down, so the cloud picture (and the bolt sheets) drew upside down in the preview.
    r.particle.beh=Object.assign({},r.particle.beh||{}); r.particle.beh.Sprite=Object.assign({},r.particle.beh.Sprite||{},{AlignmentMode:0,FlipChanceU:0,FlipChanceV:0});
    const E=r.emitter.kfp, K=r.particle.kfp;
    E['ptxEmitterRule:m_particleLifeKFP']=[[0,life,life,0.01,0.01]];
    E['ptxEmitterRule:m_speedScalarKFP']=[[0,0,0,0,0]];
    E['ptxEmitterRule:m_sizeScalarKFP']=[[0,100,100,100,100]];
    E['ptxEmitterRule:m_spawnRateOverTimeKFP']=[[0,1,1,0,0]];
    E['ptxCreationDomain:m_positionKFP']=[[0,0,0,z,0]];
    K['ptxu_Size:m_whdMinKFP']=wh.min; K['ptxu_Size:m_whdMaxKFP']=wh.max;
    r.effect=Object.assign({},r.effect||{duration:1.6},{duration:1.6});
    r.event={startRatio:start,endRatio:end,playback:[1,1],zoom:[1,1]};
    rules.push(r); return r;
  }
  add('sp_impact',0.7,0.15,{min:[[0,0.77,0.77,0,0],[0.6,1.056,1.056,0,0],[1,1.1,1.1,0,0]],max:[[0,0.77,0.77,0,0],[0.6,1.056,1.056,0,0],[1,1.1,1.1,0,0]]},0.125,0.375);
  const bh=STORM_BOLT_H, sec=t=>t/STORM_DUR;
  add('sp_bolt',STORM_BOLT_Z,STORM_BOLT_A[1]-STORM_BOLT_A[0],{min:[[0,0.6,bh,0,0],[1,0.6,bh,0,0]],max:[[0,0.6,bh,0,0],[1,0.6,bh,0,0]]},sec(STORM_BOLT_A[0]),sec(STORM_BOLT_A[1]));
  add('sp_bolt_b',STORM_BOLT_Z,STORM_BOLT_B[1]-STORM_BOLT_B[0],{min:[[0,0.7,bh,0,0],[1,0.7,bh,0,0]],max:[[0,0.7,bh,0,0],[1,0.7,bh,0,0]]},sec(STORM_BOLT_B[0]),sec(STORM_BOLT_B[1]));
  // No sky flash: the pack has no such rule (FABLE-SIM-SYNC.md part 1). The old 30 m sp_ln_sky sprite is gone.
  const impact=rules.find(r=>r&&r.id==='sp_impact'), boltA=rules.find(r=>r&&r.id==='sp_bolt'), boltB=rules.find(r=>r&&r.id==='sp_bolt_b');
  const cloud=add('sp_cloud',STORM_CLOUD_Z,1.6,{min:[[0,2.944,1.2236,0,0],[0.125,3.2,1.33,0,0],[1,3.328,1.3832,0,0]],max:[[0,2.944,1.2236,0,0],[0.125,3.2,1.33,0,0],[1,3.328,1.3832,0,0]]},0,0.25);
  // Pictures: the preset's bolt, bolt_b and impact sheets and the cloud picture (the buyer's own PNG when one is dropped).
  primaryTexture(impact,'ptfx_sp_impact',PRIMARY_ART+'mm_sp_impact.png');
  primaryTexture(boltA,'ptfx_sp_bolt',PRIMARY_ART+'mm_sp_bolt.png');
  primaryTexture(boltB,'ptfx_sp_bolt_b',PRIMARY_ART+'mm_sp_bolt_b.png');
  primaryTexture(cloud,'ptfx_sp_cloud',P['ln-cloud-url']||PRIMARY_ART+'lightning9-cloud.png',true);
  const ownCloud=!!P['ln-cloud-url'];
  // Colour 1 = bolts, colour 2 = cloud and smoke, colour 3 = impact and flash. No bubble set = the picture's own colours.
  const picked=modelColours(P,['ln-colour','ln-colour2','ln-colour3']);
  const bolts=picked[0]||'#FFFFFF', cloudC=picked.length?(picked[1]||picked[0]):'#FFFFFF', impactC=picked.length?(picked[2]||picked[0]):'#FFFFFF';
  paintRule(boltA,bolts); paintRule(boltB,bolts); paintRule(cloud,ownCloud?'#FFFFFF':cloudC); paintRule(impact,impactC); // 1.6.10: the buyer's own cloud PNG keeps its colours (primary_fx.apply_storm)
  // Filmed: thin blue bolts (a few cm wide lines, not a white 0.5 m column) and a yellow crackle at the hit. The storm rules are clones of the stock
  // sparks rule, whose emissive x exposure clips every colour to white, so they draw the authored colour as it is (simGain) and the bolt art narrower.
  // Bolts and impact are BlendSet 0 in the pack (alpha-blended, the baked sheets have genuine alpha), not additive.
  [boltA,boltB,impact].forEach(function(r){ if(r&&r.particle) r.particle.head=Object.assign({},r.particle.head||{},{BlendSet:0}); });
  boltA.simGain=BOLT_GAIN; boltB.simGain=BOLT_GAIN; impact.simGain=1; boltA.widthGain=BOLT_WIDTH_GAIN; boltB.widthGain=BOLT_WIDTH_GAIN;
  // Extras are the preset's own rules when the template already has them. No invented sizes.
  const extras=[];
  if(P['hs-lightning-smoke']===true) extras.push('sp_smoke');
  if(P['hs-lightning-flash']===true) extras.push('sp_flash');
  if(P['hs-lightning-stun']===true) extras.push('bul_stungun_smoke','blood_stungun_arcs','blood_stungun_glow_lit');
  extras.forEach(function(id){ const hit=rules.find(r=>r&&r.id===id); if(hit){ hit.disabled=false; if(picked.length&&id==='sp_smoke') paintRule(hit,cloudC); if(picked.length&&id==='sp_flash') paintRule(hit,impactC); } });
}
function applyMotionPreset(rules,P,log){
  if(modelOn(P,'hs-firework-model')&&P['hs-firework']===true){
    // No pop picture = no pop, as the writer (primary_fx.has_pop_png: the file must exist). A saved path whose file is gone
    // ('fw-pop-png-missing', set by the bridge's getParams) draws no pop, the same as the pack.
    // 1.8.6: with no picture of its own the firework flies the name tag's (primary_fx.has_picture).
    const ownPop=fwPicture(P), both=fwWithTag(P), kept=both&&rules.find(r=>r&&r.id==='sp_sign');
    if(kept){ const copy=flightCopy(kept,'sp_sign_kept'); rules.push(copy); }
    const burstH=fwM2Height(P), locked=Object.assign({},P,{'fw-height':burstH,'__fwHeightLock':burstH,'motion-preset':'firework','fw-particle':P['fw-particle']||'sparks'},ownPop?{}:{'fw-tag-pop':0}); // empty particle = sparks, as host_motion.plan writes for model 2; the pack and the H12 film burst at 1.6 m
    const setE=(r,k,v)=>{ if(r&&r.emitter&&r.emitter.kfp) r.emitter.kfp[k]=v; };
    const setP=(r,k,v)=>{ if(r&&r.particle&&r.particle.kfp) r.particle.kfp[k]=v; };
    const aim=(r,off,w)=>{ const sign=off>=0?1:-1, radius=w/(Math.abs(off)||1); setE(r,'ptxTargetDomain:m_positionKFP',[[0,0,0,sign,0]]); setE(r,'ptxTargetDomain:m_sizeOuterKFP',[[0,radius,radius,radius,0]]); setE(r,'ptxTargetDomain:m_sizeInnerKFP',[[0,radius*.5,radius*.5,radius*.5,0]]); };
    const F=applyFirework(rules,locked,setE,setP,aim);
    const pop=rules.find(r=>r&&r.id==='sp_sign');
    if(pop&&pop.particle&&pop.particle.kfp){ ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'].forEach(function(k){
      const f=fwPopSize(P)/FW_TAG_POP_TO; // primary_fx._scale_pop: the held pop is the Pop size in metres
      const rows=pop.particle.kfp[k]; if(!rows) return; pop.particle.kfp[k]=rows.map(function(row){ const n=row.slice(); if(typeof n[1]==='number') n[1]*=f; if(typeof n[2]==='number') n[2]*=f; return n; }); }); }
    // 1.7.4 fw job, root cause of "the PNG shell showed up at random": the pop PNG was put on sp_sign whenever a Pop PNG was
    // picked (ownPop), also with "Pops at the top" Off. applyFirework leaves sp_sign alone when the pop is off, so the rule kept
    // the name tag's own event (from 0 s, rising at 1 m/s) and drew the user's picture from launch, riding up like a shell.
    // The pack never does that: primary_fx.apply_h12 installs the pop only when it plays, and firework_chain.apply replaces the
    // hook's events with the carriers, so model 2 draws no sp_sign at all without the pop. The picture goes on only when the pop plays.
    const popPlays=fwPopPlays(P);
    if(pop&&!popPlays) pop.disabled=true;
    // firework_chain fw-pop-lift: the pop is born above the burst so the sparks show (own PNG only, as the writer)
    if(popPlays&&pop&&pop.emitter&&pop.emitter.kfp) pop.emitter.kfp['ptxCreationDomain:m_positionKFP']=[[0,0,0,burstH+FW_POP_LIFT,0]];
    // The pop only plays with the user's own PNG (ownPop). The crest is a stand-in picture for a saved path whose page url is not loaded yet.
    if(popPlays&&popPngReady(P)) primaryTexture(pop,'ptfx_sp_snow',P['fw-pop-png-url']||PRIMARY_ART+'streamproofed_crest_white.png',true);
    // The PNG shell (firework_chain.TRAIL_PNG, only when the user selected it: fw-trail-png, behind the fireworkShellPng flag in the app).
    if(popPlays&&pop&&fwShellPngOn(P)){ const tp=fwShellPng(rules,pop,P,F); if(tp) log.push('firework PNG shell '+tp.sizes.join(' -> ')+' m, pop from '+tp.sizes[tp.sizes.length-1]+' m'); }
    const kind=String(P['fw-particle']||'sparks');
    // The writer sends colour 1 to the trail and colour 2 (else colour 1) to the burst (host_motion.plan). Colour 3 is not written yet.
    const fc=modelColours(P,['fw-colour','fw-colour2','fw-colour3']);
    const cp=fwColourPlan(fc[0], fc[1]||fc[0]);
    const shape=String(P['fw-lib']||''), shapeMode=kind==='texture'&&shape&&shape!=='classic'?fwShapeMode(shape, fc.length>0):'';
    if(kind==='texture'){
      const bur=rules.find(r=>r&&r.id==='sp_fw_texture');
      if(bur&&shapeMode){
        // The pack's texture name (texture_library.texture_name): the stock sheets keep the game's name, drawn with the page's own art.
        const stock=FW_STOCK_TEX[shape], name=stock||('ptfx_sp_lib_'+shape.replace(/-/g,'_')+'_c');
        // Tint draws the white mask (the colour keys are its colour), keep the shape's own colours (primary_fx.burst_shape_mode).
        const art=shape==='png'?(P['fw-tex-png-url']||'texture-library/png-icon.png'):('texture-library/'+shape+(shapeMode==='tint'?'-w':'')+'.png');
        primaryTexture(bur,name,art,false);
        // 1.7.6 fwfix: a stock glow sheet stays additive (DXT1, no alpha); a Shape is alpha-blended with its own alpha
        // (primary_fx._point_burst_shape: BlendSet 0, RGBA technique, DiffuseMode 0). It was additive: a ghost box per star.
        if(bur.particle) bur.particle.head=Object.assign({},bur.particle.head||{},{BlendSet:shapeMode==='stock'?1:0,DiffuseMode:0});
        // 1.7.6 fwtest: an alpha-blended Shape draws its colour as authored, like the PNG burst (PNG_GAIN). Without it the
        // sim used the smoke exposure (emissive 4 x 0.1 = 0.4): a red star drew dark brown / black and the no-colour star
        // dull, where Catalyst (the game's renderer) draws the same pack bright red / pink.
        // The pack draws a picture Shape camera-facing at its own 0.1 m square (AlignmentMode 0, whd 0.1, as Catalyst shows),
        // not the stock sheet's 0.06 x 0.42 m velocity streak: stretched thin, mostly the sticker's dark outline showed.
        if(shapeMode!=='stock'){ bur.simGain=PNG_GAIN; bur.tune={class:'art', exposure:1};
          if(bur.particle){ bur.particle.beh=bur.particle.beh||{}; bur.particle.beh.Sprite=Object.assign({},bur.particle.beh.Sprite||{},{AlignmentMode:0});
            if(bur.particle.kfp){ bur.particle.kfp['ptxu_Size:m_whdMinKFP']=[[0,0.1,0.1,0,0],[1,0.1,0.1,0,0]]; bur.particle.kfp['ptxu_Size:m_whdMaxKFP']=[[0,0.1,0.1,0,0],[1,0.1,0.1,0,0]]; } } } } }
    if(kind==='png'&&P['fw-png-url']){
      const bur=rules.find(r=>r&&(r.id==='sp_picture'||r.id==='sp_fw_png'));
      if(bur) primaryTexture(bur,'ptfx_sp_picture',P['fw-png-url'],true); }
    // 1.7.6 fwfix (firework_chain.colour_plan): the trail, shell and apex always take the trail colour (no colour = the burst
    // pink; was the filmed gold on the trail and the Sparks violet on the carriers), the Sparks burst the additive colour (no
    // colour = pink; was the pack's Sparks colour), a tinted Shape the picked colour as it is (black draws black), a kept
    // Shape its own colours. A PNG burst is the picture's own colours.
    rules.forEach(function(r){ if(r&&(r.id==='sp_fw_trail'||r.id==='sp_fw_trail_streak'||r.id==='sp_fw_shell'||r.id==='sp_fw_apex')) paintRule(r,cp.trail); });
    const tinted=(kind==='confetti'||kind==='texture'||kind==='sparks')&&rules.find(r=>r&&r.fireworkBurst&&!r.disabled);
    if(tinted) paintRule(tinted,shapeMode==='tint'?cp.blended:shapeMode==='keep'?'#FFFFFF':cp.additive);
    // Filmed (IG-FW-SNOWFLAKE2-H12 clip, measured against the victim's height): the Sparks burst is 0.8 m out 0.13 s after the pop and
    // 1.4 m out at 0.43 s, on screen 0.6 s, streaks about 0.4-0.65 m long. That is the writer's speed and life, so those are drawn as written.
    // Texture / Confetti / PNG bursts flew on at full speed for their whole life, a 14 m disc that reached the ground and read as
    // a burst at head height. Damped like the sparks burst they stop near the burst size, around the burst height.
    const shapeBurst=kind!=='sparks'&&rules.find(r=>r&&r.fireworkBurst&&!r.disabled);
    if(shapeBurst){ setP(shapeBurst,'ptxu_Dampening:m_xyzMinKFP',[[0,FW_SHAPE_DAMP,FW_SHAPE_DAMP,FW_SHAPE_DAMP,0]]); setP(shapeBurst,'ptxu_Dampening:m_xyzMaxKFP',[[0,FW_SHAPE_DAMP,FW_SHAPE_DAMP,FW_SHAPE_DAMP,0]]); }
    const fwb=rules.find(r=>r&&r.id==='sp_fw_sparks');
    if(fwb&&kind==='sparks'){
      const spd=fwBurstSpeed(locked);
      setE(fwb,'ptxEmitterRule:m_speedScalarKFP',[[0,spd,spd,0,0]]);
      setE(fwb,'ptxEmitterRule:m_sizeScalarKFP',[[0,100,100,100,100]]);
      setE(fwb,'ptxEmitterRule:m_particleLifeKFP',[[0,FW_SPARK_LIFE[0],FW_SPARK_LIFE[1],0.01,0.01]]);
      // 1.8.6: the pack's own streak (flight.FIREWORK_STREAK), drawn as wide as the pack draws it
      const ST=(flights().firework||{}).streak; if(ST){ setE(fwb,'ptxEmitterRule:m_sizeScalarKFP',[[0,ST.scalar,ST.scalar,ST.scalar,100]]); setP(fwb,'ptxu_Size:m_whdMinKFP',clone(ST.min)); setP(fwb,'ptxu_Size:m_whdMaxKFP',clone(ST.max)); }
      setP(fwb,'ptxu_Dampening:m_xyzMinKFP',[[0,0,0,0,0]]); setP(fwb,'ptxu_Dampening:m_xyzMaxKFP',[[0,0,0,0,0]]);
      fwb.event=Object.assign({},fwb.event,{endRatio:Math.min(1,fwb.event.startRatio+FW_SPARK_LIFE[1]/fwb.effect.duration)});
      fwb.simGain=FW_BURST_GAIN; fwb.stretchScale=0;
      paintRule(fwb,cp.additive); } // 1.7.6 fwfix: firework_chain.colour_plan (a near-black colour 2 falls back to colour 1, none = pink)
    if(kind!=='sparks'&&fireworkInOut(rules,P)) log.push('firework burst: in, then out');
    if(kind==='sparks'){ const m=applyFireworkFlight(rules,P,burstH,F); if(m) log.push('firework motion '+m); }
    if(!both&&popPlays&&pop&&P['sign-on']!==false&&POP_SIZE_MOVES.includes(P['tag-move'])&&overlayPop(pop,P)) log.push('name tag '+P['tag-move']+' on the pop');
    if(both){ if(pop) pop.id='sp_fw_pop'; const tag=rules.find(r=>r&&r.id==='sp_sign_kept');   // primary_fx.keep_name_tag
      if(tag){ tag.id='sp_sign'; tag.emitterName='sp_sign'; tag.disabled=false; applyTagMove(tag,P); bakeSignMotion(tag,P); log.push('name tag plays too'); } }
    log.push('primary firework '+burstH+' m, burst at '+(F&&F.tb?F.tb.toFixed(2):'?')+' s');
    return; }
  if(modelOn(P,'hs-lightning-model')&&P['hs-lightning']===true){
    applyStorm(rules,P); log.push('primary lightning bolts '+STORM_BOLT_H+' m, cloud '+STORM_CLOUD_Z.toFixed(1)+' m'); return; }
  const preset=['launch','shake','float','firework','lightning'].includes(P['motion-preset'])?P['motion-preset']:'classic';
  const by=id=>rules.find(r=>r&&r.id===id), burst=rules.filter(r=>r&&(r.id==='sp_sparks'||r.id==='sp_glitter'||r.picture));
  const smoke=['sp_smoke','sp_smoke_big'].map(by).filter(Boolean), sgn=by('sp_sign');
  const popped=preset==='firework'&&motionSlider(P,'fw-tag-pop')>=0.5, popMove=popped&&P['sign-on']!==false&&POP_SIZE_MOVES.includes(P['tag-move']);
  if(P['sign-on']!==false&&!popMove){ const moved=applyTagMove(sgn,P); if(moved) log.push('name tag '+moved);
    // FLASH-2 (1.7.4): the export's killfx sign-motion keys (was: spin only here, float / tumble with preview-only numbers at the end)
    const keyed=bakeSignMotion(sgn,P); if(keyed) log.push('name tag motion '+keyed+' (killfx keys)'); if(sgn&&sgn.signSpinBaked) log.push('name tag spin '+sgn.particle.kfp['ptxu_Rotation:m_angleMinKFP'][0][1]+' deg/s'); }
  const setE=(r,k,v)=>{ if(r&&r.emitter&&r.emitter.kfp) r.emitter.kfp[k]=v; };
  // My picture's clone has no acceleration (gravity none deletes it). Launch and Float still write those keys, as Firework's forceP does, so the PNG rises in the preview.
  const setP=(r,k,v)=>{ if(r&&r.particle&&r.particle.kfp&&(k in r.particle.kfp||r.picture)) r.particle.kfp[k]=v; };
  const scaleE=(r,k,f)=>{ const ks=r&&r.emitter&&r.emitter.kfp&&r.emitter.kfp[k]; if(ks) ks.forEach(x=>{ x[1]*=f; x[2]*=f; }); };
  const aim=(r,off,w)=>{ const sign=off>=0?1:-1, radius=w/(Math.abs(off)||1); setE(r,'ptxTargetDomain:m_positionKFP',[[0,0,0,sign,0]]); setE(r,'ptxTargetDomain:m_sizeOuterKFP',[[0,radius,radius,radius,0]]); setE(r,'ptxTargetDomain:m_sizeInnerKFP',[[0,radius*.5,radius*.5,radius*.5,0]]); };
  const lifeOf=r=>{ const ks=r&&r.emitter&&r.emitter.kfp&&r.emitter.kfp['ptxEmitterRule:m_particleLifeKFP']; return ks&&ks.length?Math.max(...ks.map(x=>Math.max(x[1],x[2]))):1.2; };
  let signF=null;
  if(preset==='launch'){ const h=motionSlider(P,'launch-height'), w=0.05+1.2*motionSlider(P,'launch-width')/100, hang=motionSlider(P,'launch-hang')/100;
    burst.forEach(r=>{ const base=lifeOf(r), life=Math.max(base*hang,h/12), s=h/life;
      aim(r,4,w); setE(r,'ptxEmitterRule:m_speedScalarKFP',[[0,s,s,0,0]]); scaleE(r,'ptxEmitterRule:m_particleLifeKFP',life/base);
      setP(r,'ptxu_Dampening:m_xyzMinKFP',[[0,0,0,0,0]]); setP(r,'ptxu_Dampening:m_xyzMaxKFP',[[0,0,0,0,0]]);
      setP(r,'ptxu_Acceleration:m_xyzMinKFP',[[0,0,0,0,0]]); setP(r,'ptxu_Acceleration:m_xyzMaxKFP',[[0,0,0,0,0]]); });
    smoke.forEach(r=>{ aim(r,4,w*2); scaleE(r,'ptxEmitterRule:m_particleLifeKFP',Math.min(2,hang)); });
    signF=Math.min(3,h/10); log.push('motion launch '+h+' m'); }
  else if(preset==='float'){ const h=motionSlider(P,'float-height'), drift=motionSlider(P,'float-drift')/100;
    burst.concat(smoke).forEach(r=>{ aim(r,3,0.6); const life=lifeOf(r)*1.6, s=Math.min(12,h/life*drift);
      setE(r,'ptxEmitterRule:m_speedScalarKFP',[[0,s,s,0,0]]); scaleE(r,'ptxEmitterRule:m_particleLifeKFP',1.6);
      setP(r,'ptxu_Acceleration:m_xyzMinKFP',[[0,0,0,0,0]]); setP(r,'ptxu_Acceleration:m_xyzMaxKFP',[[0,0,0,0,0]]);
      setP(r,'ptxu_Dampening:m_xyzMinKFP',[[0,0,0,0,0]]); setP(r,'ptxu_Dampening:m_xyzMaxKFP',[[0,0,0,0,0]]); });
    signF=Math.min(3,h/10); log.push('motion float '+h+' m'); }
  else if(preset==='shake'&&sgn){ const amp=500*motionSlider(P,'shake-strength')/100, lobe=0.1*motionSlider(P,'shake-length')/100; const ks=[[0,0,0,0,0]]; let t=0;
    [1,-1,-1,1].forEach(s=>{ ks.push([+(t+lobe/2).toFixed(6),s*amp,0,0,0],[+(t+lobe).toFixed(6),0,0,0,0]); t+=lobe; }); if(t<1) ks.push([1,0,0,0,0]);
    setP(sgn,'ptxu_Rotation:m_angleMinKFP',ks.map(x=>x.slice())); setP(sgn,'ptxu_Rotation:m_angleMaxKFP',ks.map(x=>x.slice())); log.push('motion shake'); }
  else if(preset==='firework'){ const F=applyFirework(rules,P,setE,setP,aim); log.push('motion firework '+F.h+' m, burst at '+F.tb.toFixed(2)+' s'); if(fireworkInOut(rules,P)) log.push('firework burst: in, then out'); }
  else if(preset==='lightning'){ const L=applyLightning(rules,P); log.push('motion lightning '+(L.h||0)+' m'); }
  if(popMove&&overlayPop(sgn,P)) log.push('name tag '+P['tag-move']+' on the pop');
  if(signF!=null&&sgn&&!popped) signFloat(sgn,signF);
  if(preset!=='firework'&&preset!=='lightning'){ applyStickHalo(rules,P); applyStickShards(rules,P); if(applySparkSize(rules,P)) log.push('sparks 1.8.7 size x'+sparkSize(P)); applySparksInOut(rules,P); applySparksImplode(rules,P); }
  if(preset!=='lightning') applyBoltColumn(rules,P);
  if(applySparkCone(rules,P)) log.push('sparks cone '+sparkCone(P)+' deg');
  applyConfettiFlight(rules,P);
  if(applySparksFlight(rules,P)) log.push('sparks motion '+P['hs-sparks-move']);
  for(const card in LAYER_MOVES){ const m=applyLayerMove(rules,P,card); if(m) log.push(card+' motion '+m); }
}
/* Name tag float height: speed up to 12 m/s, the rest by lower dampening (host_motion.sign_float). */
function signFloat(sgn,f){ f=Math.max(0,Math.min(3,f)); const ks=sgn.emitter&&sgn.emitter.kfp&&sgn.emitter.kfp['ptxEmitterRule:m_speedScalarKFP']; if(!ks) return;
  const peak=Math.max(0,...ks.map(x=>Math.max(Math.abs(x[1]),Math.abs(x[2])))), bySpeed=f<=1||peak<=0?f:Math.min(f,Math.max(1,12/peak)), byDamp=bySpeed>0?f/bySpeed:1;
  ks.forEach(x=>{ x[1]*=bySpeed; x[2]*=bySpeed; });
  if(byDamp>1+1e-9) ['ptxu_Dampening:m_xyzMinKFP','ptxu_Dampening:m_xyzMaxKFP'].forEach(n=>{ const d=sgn.particle&&sgn.particle.kfp&&sgn.particle.kfp[n]; if(d) d.forEach(x=>{ x[1]/=byDamp; x[2]/=byDamp; x[3]/=byDamp; }); }); }
function pictureAmount(P){
  // Same rule the export uses (picture-rules.js / kitparams._picture_amount): wizard-burst when set,
  // otherwise a saved glitter-amount above 0, otherwise 100.
  if(window.MMPicture) return window.MMPicture.amount(P);
  if(P&&P['wizard-burst']!=null) return num(P['wizard-burst'],0);
  const saved=P&&P['glitter-amount']!=null?num(P['glitter-amount'],0):0;
  return saved>0?saved:100;
}
function pinPair(lo, hi, cap){
  let loR=Math.round(lo*10000)/10000, hiR=Math.round(hi*10000)/10000;
  if(hiR<loR){ const t=loR; loR=hiR; hiR=t; }
  if(loR>0 && cap && hiR>loR*cap){
    hiR=Math.floor(loR*cap*10000+1e-6)/10000;
    if(hiR<loR) hiR=loR;
  }
  return [loR, hiR];
}
function fitPair(lo, hi, vary){
  const cap=2;
  if(lo>hi){ const t=lo; lo=hi; hi=t; }
  if(!(hi>0)) return pinPair(lo, hi, cap);
  if(!(lo>1e-9)) lo=hi/cap;
  vary=Math.max(0,Math.min(0.9,vary));
  const stock=Math.min(cap, Math.max(1, hi/lo));
  if(Math.abs(vary-0.3)<=1e-6 && hi/lo<=cap+1e-9) return pinPair(lo, hi, cap);
  let ratio=vary<=0.3 ? 1+(stock-1)*(vary/0.3) : stock+(cap-stock)*((vary-0.3)/0.6);
  ratio=Math.min(cap, Math.max(1, ratio));
  const mid=(lo+hi)/2, a=(2*mid)/(1+ratio);
  return pinPair(a, a*ratio, cap);
}
function fitWhd(gl, vary){
  const mins=ptKfp(gl,'ptxu_Size:m_whdMinKFP'), maxs=ptKfp(gl,'ptxu_Size:m_whdMaxKFP');
  const n=Math.max(mins.length, maxs.length);
  for(let i=0;i<n;i++){
    const a=mins[Math.min(i, mins.length-1)], b=maxs[Math.min(i, maxs.length-1)];
    if(!a||!b) continue;
    for(const axis of [1,2]){ const pair=fitPair(a[axis], b[axis], vary); a[axis]=pair[0]; b[axis]=pair[1]; }
  }
}
const SMOKE_SPREAD_MAX=4, SMOKE_SPRITE_MAX=1.5;
function clampSmokeEdge(r,spread){
  // Stock billows already sit near 3.3 m. A high Smoke size must stay inside the 3.5 m sprite cap.
  if(!r) return;
  const sc=emKfp(r,'m_sizeScalarKFP');
  let scalar=1;
  if(sc&&sc.length) scalar=Math.max(...sc.map(k=>Math.max(Math.abs(k[1]||0),Math.abs(k[2]||0),Math.abs(k[3]||0))))/100;
  let whd=0;
  for(const nm of ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP']) (ptKfp(r,nm)||[]).forEach(k=>{ whd=Math.max(whd,Math.abs(k[1]||0),Math.abs(k[2]||0)); });
  spread=Math.max(1,+spread||1);
  const edge=whd*(scalar||1); if(!(edge>0)) return;
  const f=edge>3.5?3.5/edge:1; if(f>=1&&spread<=1) return;
  if(f<1){ if(sc&&sc.length) sc.forEach(k=>{ k[1]*=f; k[2]*=f; k[3]*=f; });
    else for(const nm of ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP']) mapKeys(ptKfp(r,nm),k=>{ k[1]*=f; k[2]*=f; k[3]*=f; }); }
  // test4d (Jay 6:48 PM 'Smoke size changes nothing'): stock sp_smoke already sits at the 3.5 m cap, so the size above it was
  // thrown away. The capped part now widens the cloud instead (creation + target domain and speed x (1/f)^1.5, at most x3), as the export does.
  const g=Math.min(SMOKE_SPREAD_MAX,Math.pow(spread/f,1.5));   // 1.2.5: + the Size above 150 % (smoke_frames.clamp_smoke_edges spread)   // 1.2.5: x4 max (smoke_frames.SPREAD_MAX), Size now goes to 250%   // spread grows faster than the sprite would have, so +50% Size reads as a clearly bigger cloud
  for(const nm of ['ptxCreationDomain:m_sizeOuterKFP','ptxTargetDomain:m_sizeOuterKFP']) mapKeys(r.emitter.kfp[nm],k=>{ k[1]*=g; k[2]*=g; k[3]*=g; });
  mapKeys(emKfp(r,'m_speedScalarKFP'),k=>{ k[1]*=g; k[2]*=g; }); (r.notes=r.notes||[]).push((f<1?'smoke size past the 3.5 m sprite cap':'smoke size above 150 %')+': cloud spread x'+g.toFixed(2));
}
function clampGlitterSpawn(gl){
  if(!gl||gl.id!=='sp_glitter') return;
  // 100% sits on the template rate. Glitter amount goes to 200%, so the ceiling is the 360/s band.
  const floor=8, ceil=360;
  mapKeys(emKfp(gl,'m_spawnRateOverTimeKFP'),k=>{
    for(const i of [1,2]){ if(!(k[i]>0)) continue; if(k[i]<floor) k[i]=floor; else if(k[i]>ceil) k[i]=ceil; }
  });
}
function clampSmokeFrames(r){
  if(!r||r.id!=='sp_smoke'||!r.particle||!r.particle.head) return r;
  const H=r.particle.head;
  let lo=+H.TexFrameIDMin||0, hi=+H.TexFrameIDMax||0;
  if(lo>hi){ const t=lo; lo=hi; hi=t; }
  let a, b;
  if(lo>=25&&hi<=35){ a=lo; b=hi; }
  else if(lo<=8&&hi<=8){ a=Math.max(0,lo); b=hi; }
  else if(lo<=8){ a=Math.max(0,lo); b=8; }
  else if(lo>=25){ a=Math.max(25,lo); b=Math.min(35,hi); }
  else if(hi>=25){ a=25; b=Math.min(35,hi); }
  else { a=0; b=8; }
  H.TexFrameIDMin=a; H.TexFrameIDMax=b;
  const an=r.particle.beh&&r.particle.beh.AnimateTexture;
  if(an&&an.LastFrameID!=null){
    const bandLo=a>=25?25:0, bandHi=a>=25?35:8;
    let last=+an.LastFrameID;
    if(last<bandLo||last>bandHi) last=b;
    an.LastFrameID=last;
  }
  return r;
}

/* ---- test4b: the Effect dropdown in the drawn (JS / host-rules) preview. The pack gets the game's own effect (Snow,
   EMP, ...); the real-fx preview plays that. Without real-fx, these stand-ins give each effect its own look instead of
   an empty smoke slot: copies of the base flash / smoke / sparks / glitter rules, recoloured and reshaped. ---- */
// test4c (Jay 4:28 PM): each stand-in at Size 100% covers about the smoke puff it replaces (smoke is the engine-calibrated layer),
// 50% about half that area. The PC draws the real game effect instead when real-fx is ready.
const FX_LOOKS={
  // 1.2.5: snow pieces take the Snow colour (x stock shade) and the size variation (whdMin), as the pack's sp_snow_bits / sp_snow_chunks
  snow:[{from:'sp_glitter',rgb:[0.93,0.96,1],spawn:1.3,life:[1.4,2],fall:0.6,size:0.85,glow:0.8,snow:'pieces'},{from:'sp_smoke',rgb:[0.86,0.9,0.96],spawn:0.6,size:0.75,snow:'puff'}],
  emp:[{from:'sp_flash',rgb:[0.35,0.75,1],size:1.7,glow:1.5},{from:'sp_sparks',rgb:[0.4,0.82,1],spawn:1.6,speed:1.3},{from:'sp_glitter',rgb:[0.55,0.85,1],spawn:0.5,size:0.7},{from:'sp_smoke',rgb:[0.3,0.62,1],spawn:0.5,size:0.75,glow:1.6}],
  stun:[{from:'sp_sparks',rgb:[0.78,0.86,1],spawn:1.4,speed:1.6,life:[0.3,0.5]},{from:'sp_flash',rgb:[0.6,0.7,1],size:1.0,glow:1.3},{from:'sp_smoke',rgb:[0.62,0.66,0.78],spawn:0.8,size:0.95,glow:1.1}],
  ray:[{from:'sp_flash',rgb:[0.3,1,0.45],size:1.3,glow:1.4},{from:'sp_sparks',rgb:[0.35,1,0.5],spawn:1.2},{from:'sp_glitter',rgb:[0.45,1,0.6],spawn:0.6,size:0.8},{from:'sp_smoke',rgb:[0.3,0.95,0.45],spawn:0.5,size:0.75,glow:1.6}],
  // 1.2.5 (Jay: 'cash burst 2x forsure'): zoom 2 = the pack's event ZoomScalar x2 (catalog cash.zoom), spread, travel and notes
  // test1d (Jay 6:48 PM 'still way too small'): the pack's notes are 3x bigger (sp_cash_notes 33 %) and 2x as many: ~0.65 m notes,
  // which the stand-in (glitter sprite 0.12-0.24 m x 2.4 x zoom 2) already matches; twice the notes (spawn 1.3 -> 2.6)
  cash:[{from:'sp_glitter',rgb:[0.42,0.72,0.38],spawn:2.6,life:[1.6,2.2],fall:0.9,size:2.4,glow:0.6,zoom:2,note:true}],
  confetti:[{from:'sp_glitter',rgb:[1,0.25,0.3],spawn:0.8,life:[1.4,2],fall:0.7,size:1.8,glow:0.7},{from:'sp_glitter',rgb:[0.25,0.55,1],spawn:0.8,life:[1.4,2],fall:0.7,size:1.8,glow:0.7},
    {from:'sp_glitter',rgb:[1,0.85,0.2],spawn:0.8,life:[1.4,2],fall:0.7,size:1.8,glow:0.7}]};
FX_LOOKS['snow-native']=FX_LOOKS.snow;
const FX_ALPHA_FLOOR=0.92;
// 1.2.5 Snow colour / size variation, same maths as stock_effects.tint_rgb / variation_factor (stock = first swatch, 40)
const SNOW_STOCK_COLOUR='#F4F6FA', SNOW_STOCK_VAR=0.4;
function snowTint(hex){ const c=String(hex||'').toUpperCase(); if(!/^#[0-9A-F]{6}$/.test(c)||c===SNOW_STOCK_COLOUR) return null; return hexRgb(c); }
function snowVariationFactor(val,minK,maxK){ let v=+val; if(!isFinite(v)) return 1; v=v>1?v/100:v; v=Math.min(1,Math.max(0,v));
  if(Math.abs(v-SNOW_STOCK_VAR)<1e-9) return 1; if(v>SNOW_STOCK_VAR) return 1-0.7*(v-SNOW_STOCK_VAR)/(1-SNOW_STOCK_VAR);
  const lo=minK&&minK.length?Math.abs(minK[0][1]):0, hi=maxK&&maxK.length?Math.abs(maxK[0][1]):0; const r0=lo>0?hi/lo:1;
  return 1+(r0-1)*(SNOW_STOCK_VAR-v)/SNOW_STOCK_VAR; }
function fxStandIns(P,opts){
  P=P||{}; const fx=String(P['fx-effect']||'smoke'), looks=FX_LOOKS[fx]; if(!looks) return [];
  const base=baseRules('grow',(opts&&opts.base)||window.MM_SIM_BASE), by=id=>base.find(r=>r.id===id);
  let sz=+P['fx-size']; sz=isFinite(sz)&&sz>0?Math.min(1,Math.max(0.5,sz>2?sz/100:sz)):1; if(!(P['fx-size']>0)) sz=1;
  // test4d (Jay 6:48 PM 'Size should resize, clearly visible'): Size scales each side, as the export does (event ZoomScalar x size).
  // test4c drew sqrt(size) (area), so 50 -> 100% only doubled the area and the sim showed 50% bigger than the pack builds it.
  const one=hexRgb(P['fx-colour']);
  return looks.map((L,i)=>{ const src=by(L.from); if(!src) return null; const r=clone(src);
    r.id='sp_fx_'+fx.replace(/[^a-z0-9]/g,'_')+'_'+i; r.emitterName=r.id; r.fxStandIn=fx; r.disabled=false; r.notes=['effect stand-in: '+fx];
    let rgb=(fx==='confetti'&&one)?one:L.rgb;
    const snowRgb=L.snow?snowTint(P['fx-snow-colour']):null; if(snowRgb) rgb=rgb.map((c,j)=>Math.min(1,c*snowRgb[j]));
    for(const nm of ['ptxu_Colour:m_rgbaMinKFP','ptxu_Colour:m_rgbaMaxKFP']) mapKeys(ptKfp(r,nm),k=>{ k[1]=rgb[0]; k[2]=rgb[1]; k[3]=rgb[2]; });
    if(L.glow) mapKeys(ptKfp(r,'ptxu_Colour:m_emissiveIntensityKFP'),k=>{ k[1]*=L.glow; k[2]*=L.glow; });
    // test4d (Jay 6:48 PM 'a little see-through'): the stock sources are additive (flash/sparks/glitter, BlendSet 1) or soft smoke
    // (key alpha ~0.25), so the stand-ins read as glassy. In game these effects draw as solid cards/bursts: alpha blend + alpha floor.
    r.particle.head=Object.assign({},r.particle.head,{BlendSet:0}); const af=L.alpha!=null?L.alpha:FX_ALPHA_FLOOR;
    // stock alpha is a straight 1 -> 0 fade over life (mean ~0.5), smoke also has superalpha ~0.25: hold af to 85% of life, then fade
    for(const nm of ['ptxu_Colour:m_rgbaMinKFP','ptxu_Colour:m_rgbaMaxKFP']){ const K=ptKfp(r,nm); if(K&&K.length){ const c=K[0]; r.particle.kfp[nm]=[[0,c[1],c[2],c[3],af],[0.85,c[1],c[2],c[3],af],[1,c[1],c[2],c[3],0]]; } }
    if(r.particle.shaderVars&&r.particle.shaderVars.superalpha){ r.particle.shaderVars=Object.assign({},r.particle.shaderVars); delete r.particle.shaderVars.superalpha; }
    r.fxSolid=true;
    if(L.note){ r.texture={name:'banknote',key:'realfx:banknote',src:'shapes/particles/cash-usd-flat.png',grid:{cols:1,rows:1},standIn:'banknote'}; // test1d: drawn as bank notes, not glow dots
      r.particle.head=Object.assign({},r.particle.head,{DiffuseMode:0}); for(const nm of ['ptxu_Colour:m_rgbaMinKFP','ptxu_Colour:m_rgbaMaxKFP']) mapKeys(ptKfp(r,nm),k=>{ k[1]=1; k[2]=1; k[3]=1; }); }
    if(L.spawn) mapKeys(emKfp(r,'m_spawnRateOverTimeKFP'),k=>{ k[1]*=L.spawn; k[2]*=L.spawn; });
    if(L.speed) mapKeys(emKfp(r,'m_speedScalarKFP'),k=>{ k[1]*=L.speed; k[2]*=L.speed; });
    if(L.life) mapKeys(emKfp(r,'m_particleLifeKFP'),k=>{ k[1]=L.life[0]; k[2]=L.life[1]; });
    const z=sz*(L.zoom||1);
    const s=(L.size||1)*z;
    // ZoomScalar in game scales the whole effect: spread (domains) and travel (speed) as well as the sprites
    if(z!==1){ for(const nm of ['ptxCreationDomain:m_sizeOuterKFP','ptxTargetDomain:m_sizeOuterKFP','ptxCreationDomain:m_positionKFP','ptxTargetDomain:m_positionKFP']) mapKeys(r.emitter.kfp[nm],k=>{ k[1]*=z; k[2]*=z; k[3]*=z; });
      mapKeys(emKfp(r,'m_speedScalarKFP'),k=>{ k[1]*=z; k[2]*=z; }); if(L.zoom&&L.zoom!==1) r.notes.push('zoom x'+L.zoom+' (catalog)'); }
    for(const nm of ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP']) mapKeys(ptKfp(r,nm),k=>{ k[1]*=s; k[2]*=s; });
    if(L.snow==='pieces'){ const vf=snowVariationFactor(P['fx-snow-var'],ptKfp(r,'ptxu_Size:m_whdMinKFP'),ptKfp(r,'ptxu_Size:m_whdMaxKFP'));
      if(vf!==1){ mapKeys(ptKfp(r,'ptxu_Size:m_whdMinKFP'),k=>{ k[1]*=vf; k[2]*=vf; k[3]*=vf; }); r.notes.push('snow size variation: smallest x'+vf.toFixed(2)); } }
    if(L.fall){ r.particle.beh=r.particle.beh||{}; r.particle.beh.Acceleration=r.particle.beh.Acceleration||{EnableGravity:0};
      r.particle.kfp['ptxu_Acceleration:m_xyzMinKFP']=[[0,0,0,-L.fall*1.2,0]]; r.particle.kfp['ptxu_Acceleration:m_xyzMaxKFP']=[[0,0,0,-L.fall*0.8,0]]; }
    return r; }).filter(Boolean); }
window.MMSimRules={SIGN_LONGER,sparkFlies,applyLayerMove,layerMoveOf,applySparkSize,sparkSize,sparkSizeKeys,sparkLenFactor,SPARK187,applySparksFlight,sparksFlightOn,flights,fwMotion,fwWithTag,sharedSprite,applyStickShards,applySparksInOut,applySparksImplode,sparkCone,sparkConeShape,applySparkCone,fireworkInOut,inOutShell,IO,shardDampKeys,stickMode,SHARD,fxStandIns,FX_LOOKS,snowTint,snowVariationFactor,SMOKE_SPREAD_MAX,SMOKE_SPRITE_MAX,clampSmokeEdge,FX_ALPHA_FLOOR,resolve,evalKfp,xform,REF,hexRgb,burstLook,burstRgb,lightningGameTop,boltTint,boltDrawRgb,fitSprite,rememberBolt,rememberedBolt,nudgeBolt,pngAverage,opaqueAverage,preTonemap,tonemapChannel,PNG_GAIN,GLOW_GAIN,CONFETTI_BOLT,applyMoneyBurst,applyPictureBurst,applyBurstMotion,clampSmokeFrames,pictureAmount,STOCK_NOTE_M,launchDrag,launchSpeed,applyMotionPreset,applyTagMove,heartbeatKeys,overlayPop,TAG_MOVES,SIGN_MOTION_KEYS,SIGN_GLOW_OPENINGS,steadySignGlow,signGlowKeys,bakeSignMotion,keyHostSign,signSpinScale,rateAngle,keyAt,tagSway,tagBeats,tagJelly,tagSlam,tagSnap,tagPendulum,tagSpring,tagGlitch,tagTwirl,tagUnfold,tagTada,tagPopout,tagSlider,applyPictureControls,pictureTurn,naturalTurn,naturalOn,PICTURE_SLIDERS,fireworkTiming,fireworkBurst,hitSeconds,skyNeed,thicknessFactor,sparkLengthFactor,coneLengthScale,overlayTagSize,SMOOTH_BASE,TAG_REF_M,dressPreview,flashSwap,paintFlash,paintSparkStrobe,sparkStrobeOn,sparkStrobeRows,strobeRows,SPARK_STROBE_READ,STROBE_ALPHA};
})();
