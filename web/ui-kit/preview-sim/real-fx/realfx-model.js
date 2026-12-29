/* ModMaker preview sim: REAL-FX MODEL. Turns the host's effects export (effects-export-spec.md, effects.json v1, kind
   'modmaker-preview-effects') into the ResolvedRules shape MMSim.simulate() replays, so the preview runs the effect values
   the game itself uses. Plain JS, no network, no game data in this file (the data arrives at runtime from the host).
   Reads the compact per-emitter `sim` block; falls back to the lossless `particles[rule]` section for what `sim` does not
   carry (Collision / Decal behaviours, superalpha keys). Unknown or empty KFPs are left out, so MMSim's own defaults apply
   (the same TODO-calibrate defaults the JS mirror uses).
   MMRealFxModel.validate(json) -> {ok, code, message}
   MMRealFxModel.toRules(json, {textures, play, cacheKey, groupOf, signRule, exit, camDist, lod, decals, angleEvo, sizeEvo}) -> ResolvedRules ({rules, log, realFx:{...}})
     effects-1.1: preview.play[] by role (entry always; exit only with exit:true, marked unconfirmed), particleScale, per-event
     evolutions from evolutionSummary, far-grow LOD weight baked from camDist (or lod:'near'|'mid'|'far'), calibrationRaw fill-ins,
     grids (usedFrames / uvClip) from textures.<name>.grid, a FLAGGED placeholder decal from decals (decal textures TODO).
     Own sprite art (BC7 = ModMaker's own texture, unlit, BlendSet 0) -> texture.role 'art' (user-art brightness, hook 10); every
     rule carries engineAlpha:true so the kit's mirror-fitted smokeAlpha does not stack on the engine's alpha keys (hook 11).
     Without camDist / lod the LOD evolution is left to MMSim (event.evo, today's behaviour).
   v13 (in-game calibration, 2026-10-22, against one private daytime clip at ~9 m): every non-blood, non-sign/art rule carries
     rule.tune {exposure, alpha, visibleS} by render class (TUNE below; renderer hook 12 applies it). Class factors are CALIBRATION
     constants (screen look), not game data; toRules(j,{tune:false}) turns them off (v12 look), {tune:{additive:{exposure:..}}} overrides.
   v14: superalpha keys above 1 are a PER-PIXEL alpha gain (alpha x texture x superalpha, then clamped), not a per-particle alpha clamped
     to 1: a glow sprite with superalpha ~19 reads in game as a large flat soft disc, not a small bright dot. Such rules carry rule.saPx (keys
     over particle life) instead of shaderVars.superalpha; renderer hook 12 multiplies it into the item alpha and hook 13 clamps per pixel in
     the additive shader branch. toRules(j,{superalphaPx:false}) restores the v13 per-particle clamp.
     v14 also: Cylinder domains get +90 deg on X (game height axis z vs MMSim y; cylinderZ:false to disable) and a rule with no speed KFP,
     a sized Sphere target and Dampening gets speed = target radius x [0.5, 1] (defaultSpeed:false to disable). Additive exposure 0.42.
   v15: TUNE re-fitted with renderer hook 12 applied exactly once (see TUNE). tune.saPow (per class) raises the per-pixel superalpha keys to
     a power (resampled, rule.saPxPow set; hook 12 unchanged). Role 'art' rules get class 'art' (exposure only). No hook or app.js change.
   MMRealFxModel.applyOff(P, res) -> res with smoke-on / sparks-on off rules disabled (and re-enabled when back on) */
'use strict';
(function(){
const KIND='modmaker-preview-effects';
const OFF={'smoke-on':['sp_smoke','sp_smoke_big'],'sparks-on':['sp_sparks'],'sign-on':['sp_sign']}; // same map as preview-sim.js enforceOff
const isArr=Array.isArray, num=x=>typeof x==='number'&&isFinite(x);
const keys=v=>{ // KFP in any spec form -> [[t,x,y,z,w]] or undefined (empty = engine default)
  if(v&&!isArr(v)&&isArr(v.keys)) v=v.keys; if(!isArr(v)||!v.length) return undefined;
  const o=v.filter(k=>isArr(k)&&k.length>=2&&k.every(num)).map(k=>{ const r=k.slice(0,5); while(r.length<5) r.push(0); return r; });
  return o.length?o:undefined; };
const pair=v=>isArr(v)&&v.length>=2&&num(v[0])&&num(v[1])?[v[0],v[1]]:(num(v)?[v,v]:null);
const first=v=>isArr(v)?(num(v[0])?v[0]:null):(num(v)?v:null);
function validate(j){
  if(!j||typeof j!=='object') return {ok:false,code:'effects_pack_invalid',message:'effects data is not an object'};
  if(j.kind!==KIND) return {ok:false,code:'effects_pack_invalid',message:'kind is not '+KIND};
  if(j.version!==1) return {ok:false,code:'effects_pack_invalid',message:'unsupported effects version '+j.version};
  if(!isArr(j.sim)||!j.sim.length) return {ok:false,code:'effects_pack_invalid',message:'no sim entries'};
  for(const s of j.sim){ if(!s||!s.effect||!s.particleRule||!s.emitter||!s.render||!s.timing) return {ok:false,code:'effects_pack_invalid',message:'sim entry missing effect/particleRule/emitter/render/timing'}; }
  return {ok:true}; }
function domain(d){ d=d||{}; const t=/^(Box|Sphere|Cylinder)$/i.test(String(d.type))?String(d.type)[0].toUpperCase()+String(d.type).slice(1).toLowerCase():'Sphere'; return {type:t,world:d.isWorldSpace?1:0,pointRel:d.isPointRelative?1:0}; }
function emitterKfp(e){ const k={}, put=(n,v)=>{ const x=keys(v); if(x) k[n]=x; };
  [['spawnRateOverTime','m_spawnRateOverTimeKFP'],['spawnRateOverDist','m_spawnRateOverDistKFP'],['particleLifeS','m_particleLifeKFP'],['playbackRateScalar','m_playbackRateScalarKFP'],
   ['speedScalar','m_speedScalarKFP'],['sizeScalarPct','m_sizeScalarKFP'],['accnScalarPct','m_accnScalarKFP'],['dampeningScalar','m_dampeningScalarKFP'],['matrixWeightScalar','m_matrixWeightScalarKFP'],
   ['inheritVelocity','m_inheritVelocityKFP']].forEach(([a,b])=>put('ptxEmitterRule:'+b,e[a]));
  [['creationDomain','ptxCreationDomain'],['targetDomain','ptxTargetDomain']].forEach(([a,b])=>{ const d=e[a]||{}; ['position','rotation','sizeOuter','sizeInner'].forEach(n=>put(b+':m_'+n+'KFP',d[n])); });
  return k; }
const strip=o=>{ if(!o||typeof o!=='object') return undefined; const r={}; for(const [k,v] of Object.entries(o)) if(!/KFP$/.test(k)&&(v===null||typeof v!=='object')) r[k]=v; return r; };
function lossless(j,rule){ const p=j.particles&&j.particles[rule]; return p&&(p.AllBehaviours||p.allBehaviours||p.behaviours)||null; }
function particle(j,s){
  const r=s.render||{}, b=s.behaviours||{}, kfp={}, put=(n,v)=>{ const x=keys(v); if(x) kfp[n]=x; };
  const fr=isArr(r.texFrameRange)?r.texFrameRange:[0,0];
  const head={BlendSet:num(r.blendSet)?r.blendSet:0,TexFrameIDMin:fr[0]|0,TexFrameIDMax:(fr[1]!=null?fr[1]:fr[0])|0,DiffuseMode:r.diffuseMode|0,IsLit:r.isLit?1:0,IsSoft:r.isSoft?1:0,
    SortType:r.sortType|0,ShaderTechnique:r.technique||r.shader||'',LightingMode:r.lightingMode|0};
  const ac=b.acceleration, dm=b.dampening, sz=b.size, co=b.colour, an=b.animateTexture, ro=b.rotation;
  const beh={};
  if(ac){ let mn=keys(ac.xyzMin), mx=keys(ac.xyzMax)||mn;
    if(ac.enableGravity){ const g=k=>k?k.map(x=>[x[0],x[1],x[2],x[3]-9.8,x[4]]):[[0,0,0,-9.8,0]]; mn=g(mn); mx=g(mx); } // engine gravity (sim.js never adds it)
    if(mn) kfp['ptxu_Acceleration:m_xyzMinKFP']=mn; if(mx) kfp['ptxu_Acceleration:m_xyzMaxKFP']=mx; beh.Acceleration={EnableGravity:ac.enableGravity?1:0}; }
  if(dm){ put('ptxu_Dampening:m_xyzMinKFP',dm.xyzMin); put('ptxu_Dampening:m_xyzMaxKFP',dm.xyzMax||dm.xyzMin); beh.Dampening={}; }
  if(sz){ put('ptxu_Size:m_whdMinKFP',sz.whdMin); put('ptxu_Size:m_whdMaxKFP',sz.whdMax); put('ptxu_Size:m_tblrScalarKFP',sz.tblrScalar); put('ptxu_Size:m_tblrVelScalarKFP',sz.tblrVelScalar); beh.Size={IsProportional:sz.isProportional===0?0:1}; }
  if(co){ put('ptxu_Colour:m_rgbaMinKFP',co.rgbaMin); put('ptxu_Colour:m_rgbaMaxKFP',co.rgbaMax||co.rgbaMin); put('ptxu_Colour:m_emissiveIntensityKFP',co.emissive);
    beh.Colour={RGBAMaxEnable:co.rgbaMaxEnable?1:0,RGBAProportional:co.rgbaProportional?1:0,RGBCanTint:co.rgbCanTint?1:0}; }
  if(an){ beh.AnimateTexture=strip(an); put('ptxu_AnimateTexture:m_animRateKFP',an.AnimRateKFP||an.animRate); }
  if(ro){ beh.Rotation=strip(ro); [['InitialAngleMinKFP','m_initialAngleMinKFP'],['InitialAngleMaxKFP','m_initialAngleMaxKFP'],['AngleMinKFP','m_angleMinKFP'],['AngleMaxKFP','m_angleMaxKFP']].forEach(([a,n])=>put('ptxu_Rotation:'+n,ro[a])); }
  if(b.sprite) beh.Sprite=strip(b.sprite);
  const L=lossless(j,s.particleRule)||{}, col=L.Collision||L.collision, dc=L.Decal||L.decal;
  if(col){ beh.Collision=strip(col); put('ptxu_Collision:m_bouncinessKFP',col.BouncinessKFP||col.bounciness); } if(dc){ beh.Decal=strip(dc); put('ptxu_Decal:m_dimensionsKFP',dc.DimensionsKFP||dc.dimensions); }
  // parity v2: Noise, MatrixWeight, the Acceleration frame and the tint flag from the lossless behaviours
  const nz=L.Noise; if(nz){ beh.Noise={ReferenceSpace:+nz.ReferenceSpace||0,KeepConstantSpeed:+nz.KeepConstantSpeed?1:0};
    [['PosNoiseMinKFP','m_posNoiseMinKFP'],['PosNoiseMaxKFP','m_posNoiseMaxKFP'],['VelNoiseMinKFP','m_velNoiseMinKFP'],['VelNoiseMaxKFP','m_velNoiseMaxKFP']].forEach(([a,n])=>put('ptxu_Noise:'+n,nz[a])); }
  const mw=L.MatrixWeight; if(mw){ beh.MatrixWeight={ReferenceSpace:+mw.ReferenceSpace||0}; put('ptxu_MatrixWeight:m_mtxWeightKFP',mw.MtxWeightKFP||mw.mtxWeightKFP); }
  if(beh.Acceleration&&L.Acceleration&&L.Acceleration.ReferenceSpace!=null) beh.Acceleration.ReferenceSpace=+L.Acceleration.ReferenceSpace||0;
  if(beh.Colour&&L.Colour&&L.Colour.RGBCanTint!=null) beh.Colour.RGBCanTint=+L.Colour.RGBCanTint?1:0;
  const shaderVars={}, sa=r.shaderVars&&r.shaderVars.superalpha; let saK=sa&&keys(sa);
  if(!saK){ const p=j.particles&&j.particles[s.particleRule], sv=p&&(p.ShaderVars||p.shaderVars), lsa=sv&&(sv.superalpha||sv.SuperAlpha); saK=lsa&&keys(lsa); }
  if(saK) shaderVars.superalpha=saK.map(k=>[k[0],k[1]]);
  return {head,beh,kfp,shaderVars}; }
function evo(t){ const out=[], e=t&&t.evolutions, L=e&&(e.EvolvedKeyframeProps||e.evolvedKeyframeProps)||[];
  for(const p of L){ for(const it of (p.Items||p.items||[])){ if(!(it.IsLodEvolution||it.isLodEvolution)) continue; const k=keys(it.Keyframes||it.keyframes); if(!k) continue;
    const n=String(p.Name||p.name||''), full=n.includes(':')?n:'ptxEmitterRule:'+n; out.push({kfp:full,isLod:1,evo:'LOD',keys:k,blend:1,blendMode:p.BlendMode!=null?p.BlendMode:null}); } }
  return out; }
const BLANK_TEXTURE='ptfx_sp_blank'; // modmaker/control_map.py BLANK_TEXTURE
const MARBLE_TEXTURE='texture-library/stock-marble.png'; // 1.7.5: was shapes/particles/marble.png, a byte copy (removed). // only when the export has no texture for the gumball: DrawType 0 is a sprite, so its own sheet (ptfx_model_multi_objects_02 in every RE marble pack) is what the game draws
const NOTE_TEXTURE='shapes/particles/cash-usd-flat.png'; // 1.2.5 test1d: the cash burst's notes are a model in game; the preview draws the app's banknote sprite
function defaultGroup(effect){ return /blood/i.test(effect)?'blood':'kill'; } // 'blood' keeps the kit's blood size calibration (SIM_CALIBRATION.bloodSizeScale)
// ---- effects-1.1 helpers ----
const LOD_PRESET={near:5,mid:25,far:80}; // camera distance (m) for the Near / Mid / Far control: UI presets, not game data
const cl=(x,a,b)=>Math.min(b,Math.max(a,x)), lerp=(a,b,t)=>a+(b-a)*t;
function lodWeight(d,a,b){ // 0 at the near end .. 1 at the far end; the two ends may come in either order (rows swap them)
  if(!num(d)||!num(a)||!num(b)) return 0; const lo=Math.min(a,b), hi=Math.max(a,b); if(!(hi>lo)) return d>=hi?1:0; return cl((d-lo)/(hi-lo),0,1); }
function camDistOf(o){ if(num(o.camDist)) return o.camDist; const p=o.lod!=null?String(o.lod).toLowerCase():null; if(p&&LOD_PRESET[p]!=null) return LOD_PRESET[p]; if(p&&isFinite(+p)) return +p; return null; }
function evalK(k,t){ if(!k||!k.length) return null; if(t<=k[0][0]) return k[0].slice(1,5); const n=k.length; if(t>=k[n-1][0]) return k[n-1].slice(1,5);
  for(let i=1;i<n;i++) if(t<=k[i][0]){ const a=k[i-1], b=k[i], f=(t-a[0])/Math.max(1e-9,b[0]-a[0]); return [1,2,3,4].map(j=>lerp(a[j],b[j],f)); } return k[n-1].slice(1,5); }
function lerpKeys(base,evo,w){ if(!(w>0)) return base; const ts=[...new Set(base.map(k=>k[0]).concat(evo.map(k=>k[0])))].sort((a,b)=>a-b);
  return ts.map(t=>{ const a=evalK(base,t), b=evalK(evo,t); return [t].concat(a.map((x,i)=>lerp(x,b[i],w))); }); }
const PCT_DEFAULT=/m_(sizeScalar|accnScalar|dampeningScalar)KFP$/; // engine default 100 % when the KFP has no keys
function baseDefault(prop){ if(PCT_DEFAULT.test(prop)) return [[0,100,100,100,100]]; if(/m_playbackRateScalarKFP$/.test(prop)) return [[0,1,1,1,1]]; return null; }
function playEntries(j,o,effects){ // -> [{effect, role, fxProb, when, play, unconfirmed, particleScale, ...}]
  if(o.play&&o.play.length) return o.play.map(e=>({effect:e,role:'opts',play:effects.includes(e)}));
  const P=j.preview&&isArr(j.preview.play)&&j.preview.play.length?j.preview.play:null;
  if(!P) return effects.map(e=>({effect:e,role:null,play:true}));
  return P.map(x=>typeof x==='string'?{effect:x,role:null}:(x&&x.effect?Object.assign({},x):null)).filter(Boolean).map(x=>{
    const exit=x.role==='exit', ps=num(x.particleScale)&&x.particleScale>0?x.particleScale:1;
    return Object.assign(x,{particleScale:ps,unconfirmed:exit||!!x.unconfirmed,play:effects.includes(x.effect)&&x.inPack!==false&&(!exit||o.exit===true)}); }); }
function summaryFor(j,s){ const L=isArr(j.evolutionSummary)?j.evolutionSummary:[];
  return L.find(e=>e&&String(e.event||'').split('/')[0]===s.effect&&(e.emitterRule===s.emitterRule||e.particleRule===s.particleRule))||null; }
function evolutionsOf(j,s){ const S=summaryFor(j,s), t=s.timing||{};
  if(S) return {source:'evolutionSummary',event:S.event,names:(S.evolutions||[]).slice(),ptxu:!!(S.evolvesPtxuKeyframes||S.appliesToPtxuKeyframes),values:S.values||null,
    targets:(S.evolvedTargets||[]).map(x=>({prop:String(x.prop),evolution:x.evolution||(x.isLod?'LOD':'?'),isLod:x.isLod?1:0,ptxu:!!x.ptxuKeyframe||/^ptxu_/.test(String(x.prop)),blendMode:x.blendMode!=null?x.blendMode:1,keys:keys(x.keysAtEvo1)})).filter(x=>x.keys)};
  const e=t.evolutions||{}, names=(e.Evolutions||e.evolutions||[]).map(n=>typeof n==='string'?n:(n&&(n.Name||n.name))).filter(Boolean), out=[];
  for(const p of (e.EvolvedKeyframeProps||e.evolvedKeyframeProps||[])){ const n=String(p.Name||p.name||''), full=n.includes(':')?n:'ptxEmitterRule:'+n;
    for(const it of (p.Items||p.items||[])){ const k=keys(it.Keyframes||it.keyframes); if(!k) continue; const id=it.EvolutionID!=null?it.EvolutionID:0, lod=!!(it.IsLodEvolution||it.isLodEvolution);
      out.push({prop:full,evolution:lod?'LOD':(names[id]||'?'),isLod:lod?1:0,ptxu:/^ptxu_/.test(full),blendMode:p.BlendMode!=null?p.BlendMode:1,keys:k}); } }
  return {source:'timing',event:null,names,ptxu:out.some(x=>x.ptxu),values:null,targets:out}; }
function bakeEvolutions(rule,E,wts,log){ // evolved keys are the value at evolution 1; BlendMode 1 = lerp(base, evolved, w) (assumption, calibrate)
  const applied=[], skipped=[];
  for(const x of E.targets){ const w=wts[x.evolution]; if(!num(w)){ skipped.push(x.prop+' ('+x.evolution+': no value)'); continue; }
    if(x.blendMode!==1&&x.blendMode!=null){ skipped.push(x.prop+' (blend mode '+x.blendMode+')'); continue; }
    if(!(w>0)){ applied.push({prop:x.prop,evolution:x.evolution,w:0}); continue; }
    const bag=/^(ptxEmitterRule|ptxCreationDomain|ptxTargetDomain):/.test(x.prop)?rule.emitter.kfp:rule.particle.kfp;
    let base=bag[x.prop]||baseDefault(x.prop); if(!base){ base=x.keys.map(k=>[k[0],0,0,0,0]); log.push('evolution base missing for '+x.prop+' on '+rule.id+': 0 used (guess)'); }
    bag[x.prop]=lerpKeys(base,x.keys,w); applied.push({prop:x.prop,evolution:x.evolution,w}); }
  return {applied,skipped}; }
// calibrationRaw: verbatim pack values; fill what the compact sim block lacks, keep the rest for calibration
const RAW_HEAD=[['ShaderTechnique','ShaderTechnique',v=>String(v)],['BlendSet','BlendSet',v=>v|0],['LightingMode','LightingMode',v=>v|0],['IsLit','IsLit',v=>v?1:0],['IsSoft','IsSoft',v=>v?1:0],['SortType','SortType',v=>v|0],['DrawType','DrawType',v=>v|0]];
const RAW_RENDER={ShaderTechnique:['technique','shader'],BlendSet:['blendSet'],LightingMode:['lightingMode'],IsLit:['isLit'],IsSoft:['isSoft'],SortType:['sortType'],DrawType:['drawType']};
const RAW_NOT_APPLIED=['softness','softnesscurve','camerabias','camerashrink','ambientmult','directionalmult','extralightmult','shadowamount','wraplightingterm','normalarc','dirnormalbias','ZoomLevel','zoomScalar','Wind'];
function rawKfps(o,out,pre){ if(!o||typeof o!=='object') return out; for(const [k,v] of Object.entries(o)){ if(v&&typeof v==='object'&&!isArr(v)){ if(typeof v.prop==='string'&&isArr(v.keys)) out.push({path:(pre||'')+k,prop:v.prop,keys:keys(v.keys)}); else if(!pre) rawKfps(v,out,k+'.'); } } return out; }
function applyCalibrationRaw(j,s,rule){ const C=j.calibrationRaw; if(!C||typeof C!=='object') return null;
  const raw={effect:(C.effects||{})[s.effect]||null,emitter:(C.emitters||{})[s.emitterRule]||(C.emitters||{})[s.particleRule]||null,particle:(C.particles||{})[s.particleRule]||null};
  const used=[], same=[], notApplied=[], r=s.render||{}, t=s.timing||{}, e=s.emitter||{}, H=rule.particle.head;
  if(raw.particle) for(const [rk,hk,f] of RAW_HEAD){ if(raw.particle[rk]==null) continue; const has=(RAW_RENDER[rk]||[]).some(n=>r[n]!=null&&r[n]!=='');
    if(!has){ H[hk]=f(raw.particle[rk]); used.push('particles.'+rk); } else same.push('particles.'+rk); }
  if(raw.effect){ const ld=t.lodEvoDistanceM; if(!(isArr(ld)&&num(ld[0])&&num(ld[1]))&&num(raw.effect.LodEvoDistanceMin)&&num(raw.effect.LodEvoDistanceMax)){
      rule.effect.lodEvoMin=Math.min(raw.effect.LodEvoDistanceMin,raw.effect.LodEvoDistanceMax); rule.effect.lodEvoMax=Math.max(raw.effect.LodEvoDistanceMin,raw.effect.LodEvoDistanceMax); used.push('effects.LodEvoDistanceMin/Max'); }
    if(first(t.effectPlayback)==null&&num(raw.effect.PlaybackRateScalarMin)&&raw.effect.PlaybackRateScalarMin>0){ rule.effect.playback=raw.effect.PlaybackRateScalarMin; used.push('effects.PlaybackRateScalarMin'); }
    if(raw.effect.ZoomLevel!=null) notApplied.push('effects.ZoomLevel'); }
  if(raw.emitter){ if(e.isOneShot==null&&raw.emitter.IsOneShot!=null){ rule.emitter.oneShot=raw.emitter.IsOneShot?1:0; used.push('emitters.IsOneShot'); } }
  for(const [bag,src,lab] of [[rule.emitter.kfp,raw.emitter,'emitters'],[rule.particle.kfp,raw.particle,'particles']]) for(const x of rawKfps(src,[])){
    if(!x.keys) continue; const isEm=/^(ptxEmitterRule|ptxCreationDomain|ptxTargetDomain):/.test(x.prop); if((bag===rule.emitter.kfp)!==isEm) continue;
    if(!bag[x.prop]){ bag[x.prop]=x.keys; used.push(lab+'.'+x.path); } else same.push(lab+'.'+x.path); }
  const sv=raw.particle&&raw.particle['ShaderVars.superalpha'];
  if(sv&&isArr(sv.Items)&&!rule.particle.shaderVars.superalpha){ const k=sv.Items.filter(i=>i&&num(i.Unknown0)&&num(i.Unknown10)).map(i=>[i.Unknown0,i.Unknown10]); if(k.length){ rule.particle.shaderVars.superalpha=k; used.push('particles.ShaderVars.superalpha'); } }
  if(raw.particle) for(const n of RAW_NOT_APPLIED) if(raw.particle['ShaderVars.'+n]!=null) notApplied.push('particles.ShaderVars.'+n);
  return {used,same:same.length,notApplied}; }
// ModMaker's own textures: the exporter marks them BC7 ("ModMaker's own textures only: the host already has the source PNG"); an explicit own:true wins.
// Only unlit (IsLit 0), normal-blend (BlendSet 0), non-luminance (DiffuseMode != 4) rules get the user-art treatment, i.e. the sign's own set-up.
function isOwnArt(tm,r){ r=r||{}; const own=tm&&(tm.own===true||/BC7/i.test(String(tm.format||''))); return !!own&&!(+r.isLit)&&(+r.blendSet||0)===0&&(+r.diffuseMode||0)!==4; }
function gridOf(tm){ const g=tm&&tm.grid||{}, cols=Math.max(1,g.cols|0||1), rows=Math.max(1,g.rows|0||1), out={cols,rows};
  if(num(g.frames)) out.frames=g.frames; if(num(g.usedFrames)&&g.usedFrames>0) out.usedFrames=Math.min(g.usedFrames,cols*rows); if(g.uvClip!=null) out.uvClip=g.uvClip; if(g.source) out.source=g.source; return out; }
const GUESSED=['emissive -> screen brightness (kit exposure / tonemap, not the game HDR + bloom)','superalpha = alpha multiplier (alpha x superalpha, clamped to 1; meaning unconfirmed)',
  'own sprite art (BC7, unlit, BlendSet 0): drawn at the kit user-art brightness like the sign; its emissive is not used (game HDR unknown)',
  'IsLit / LightingMode (kit lit ambient, no sun / time of day)','IsSoft + softness (no depth fade)','camerabias / camerashrink (not applied)','dampening formula (v\' = -k v)',
  'tblrVelScalar streak length','spawn-rate integration (continuous emitters)','LOD evolution blend: linear in camera distance, lerp to the evolved keys (BlendMode 1)',
  'angle evolution value (set by the game from the hit; 0 here)','size evolution (SIZE_EVO) not applied (no effect in the scenario has a size evolution)',
  'wind (not applied)','sort order (SortType; the sign draws last)','engine RNG (distribution only)','default speed when m_speedScalarKFP has no keys',
  'uvClip (passed on, not drawn; only matters where Sprite.UVClip is 1)','exit effect: only when the game makes an exit wound (fxProb from the row); off unless exit:true',
  'superalpha > 1 = per-pixel alpha gain clamped after the texture (v14; fitted to one private clip, engine shader not read)',
  'Cylinder domain height axis = local z (v14: +90 deg on the domain X rotation for MMSim, which puts the height on local y)',
  'no speed KFP + sized Sphere target + Dampening -> speed = target radius x [0.5, 1] (v14; engine default speed scalar 1 guessed)',
  'v13 class tuning (additive exposure, lit smoke alpha, streak exposure + visible window): fitted to one daytime clip, not game data',
  'v15 tuning: hook 12 applied once; additive superalpha^1.3, lit smoke alpha only (no hue tint), real-fx art at texture colour: fitted screen look, not game data',
  'decals: placeholder only (decal id -> texture TODO; placement, NORM vs SOAK, growth curve, hi / lo LOD blend are guesses)'];
const DECAL_KINDS=[['splat','decalSplatNorm','A','probeDistA'],['spray','decalSprayNorm','B','probeDistB'],['mist','decalMistNorm','B','probeDistB']];
function decalPlaceholders(j,o,roles,d,log){ const D=j.decals; if(!D||o.decals===false) return {rules:[],info:null};
  const rows=D.previewRows||(j.preview&&j.preview.rows)||{}, out=[], items=[];
  for(const role of roles){ const R=rows[role]; if(!R) continue;
    const hiNear=Math.min(R.lodRangeHi,R.lodRangeLo), loFar=Math.max(R.lodRangeHi,R.lodRangeLo); // rows store the two ends in either order
    const wHi=d==null?1:1-lodWeight(d,R.lodRangeHi,R.lodRangeLo), pick=(hi,lo)=>num(hi)&&num(lo)?lerp(lo,hi,wHi):(num(hi)?hi:(num(lo)?lo:null));
    for(const [kind,col,AB,pd] of DECAL_KINDS){ const id=R[col]; if(!id||id==='0') continue;
      const mn=pick(R['size'+AB+'HiMin'],R['size'+AB+'LoMin']), mx=pick(R['size'+AB+'HiMax'],R['size'+AB+'LoMax']), size=num(mn)&&num(mx)?(mn+mx)/2:0.5;
      const count=kind==='splat'?Math.max(1,Math.round(pick(R.numProbesHi,R.numProbesLo)||1)):1, spread=num(R[pd])?Math.max(0.01,R[pd]):0.3;
      const life=num(R.lifeMax)&&R.lifeMax>0?R.lifeMax:30, fade=num(R.fadeInTime)?R.fadeInTime:0.1, growth=[R.growth0,R.growth1,R.growth2].filter(num);
      const it={role,kind,decalId:String(id),size,count,spread,life,lifePermanent:!(num(R.lifeMax)&&R.lifeMax>0),fadeIn:fade,growth,lodNearM:hiNear,lodFarM:loFar,hiWeight:wHi,
        tint:[R.colTintR,R.colTintG,R.colTintB].every(num)&&(R.colTintR||R.colTintG||R.colTintB)?[R.colTintR/255,R.colTintG/255,R.colTintB/255]:null,drawn:kind!=='mist'};
      items.push(it); if(!it.drawn) continue; // mist: no placement data, listed only
      out.push({id:'realfx_decal_'+role+'_'+kind,emitterName:'decal-placeholder',group:'decal',effectName:'decals ('+role+')',placeholder:true,role,unconfirmed:role==='exit',
        effect:{duration:2,playback:1,lodEvoMin:0,lodEvoMax:1},event:{startRatio:0,endRatio:1,playback:[1,1],zoom:null,evo:[],evolutions:null},
        emitter:{oneShot:1,creation:{type:'Sphere',world:1,pointRel:0},target:{type:'Sphere',world:1,pointRel:1},
          kfp:{'ptxEmitterRule:m_spawnRateOverTimeKFP':[[0,count,count,0,0]],'ptxEmitterRule:m_particleLifeKFP':[[0,5,5,0,0]],'ptxCreationDomain:m_sizeOuterKFP':[[0,spread,spread,0.01,0]]}},
        particle:{head:{BlendSet:0,TexFrameIDMin:0,TexFrameIDMax:0,DiffuseMode:0,IsLit:0,IsSoft:0,SortType:0,ShaderTechnique:'placeholder',LightingMode:0},
          beh:{Acceleration:{EnableGravity:0},Collision:{KillChance:100,CollisionChance:100},Decal:{DecalID:it.decalId,TotalLife:life,FadeInTime:fade,placeholder:true}},
          kfp:{'ptxu_Acceleration:m_xyzMinKFP':[[0,0,0,-200,0]],'ptxu_Acceleration:m_xyzMaxKFP':[[0,0,0,-200,0]],'ptxu_Colour:m_rgbaMinKFP':[[0,0,0,0,0]],'ptxu_Decal:m_dimensionsKFP':[[0,size,size,0,0]]},shaderVars:{}},
        texture:{name:'none',grid:{cols:1,rows:1}},disabled:false,notes:'real-fx PLACEHOLDER decal (textures TODO)'}); } }
  if(items.length) log.push('decals: flagged placeholder ('+items.filter(i=>i.drawn).length+' drawn); decal textures TODO');
  return {rules:out,info:{status:'placeholder',flagged:true,source:D.status||null,decalIds:(D.decalIds||[]).map(String),todo:D.todo||null,texturesTodo:true,items}}; }
// ---- v13 class tuning (renderer hook 12). TODO-calibrate: fitted by eye + pixel metrics to ONE private daytime clip (~9 m, 2026-10-22; data kept outside the kit).
// additive (BlendSet 1: glow orbs, flash): engine emissive x exposureAdd blew the overlapping orbs to a white core the game never shows -> exposure down.
// litSmoke (IsLit, BlendSet 0, soft): the engine alpha keys over-darken on our lit-ambient model (dark magenta haze; in game the smoke is a light glow) -> alpha down.
// streak (Sprite.AlignmentMode 1, BlendSet 0): in game the streaks are faint and gone ~0.1 s after the hit -> exposure down, visible window shorter.
// v15: re-fitted with hook 12 applied ONCE (the v13/v14 renders ran on a kit with hook 12 already baked in plus the patch again, so every
// factor was squared: what we saw as v14 was additive 0.18 / smoke alpha 0.30 / streak 0.09). Host builds apply it once -> v12-like white core.
// additive: exposure 0.13 + saPow 1.3 (superalpha^1.3: the soft discs reach the clip's size without the white core).
// litSmoke keeps the alpha cut (0.55) so a soft cloud is not an opaque haze. The old tint [0.6, 1, 1] pulled every
// user colour toward violet (pink #FF2060 read as plum, yellow #FFCC0D as olive). The game shows the export RGB,
// so the tint is off. A caller can still pass tune.litSmoke.tint as three numbers. Art exposure is 1: the sim's
// userArt 0.85 is the game-look brightness for light art (it was 1.25, about 1.5-2x too bright). The sign keeps that too.
const TUNE={additive:{exposure:0.13,saPow:1.3},litSmoke:{alpha:0.55,exposure:1,tint:null},streak:{exposure:0.09,visibleS:0.11},art:{exposure:1}};
function saPowKeys(k,p){ const xs=[...new Set(k.map(q=>q[0]).concat(Array.from({length:21},(_,i)=>i/20)))].sort((a,b)=>a-b); // v15: piecewise-linear superalpha^p
  const at=x=>{ if(x<=k[0][0]) return k[0][1]; for(let i=1;i<k.length;i++) if(x<=k[i][0]) return k[i-1][1]+(k[i][1]-k[i-1][1])*(x-k[i-1][0])/Math.max(1e-6,k[i][0]-k[i-1][0]); return k[k.length-1][1]; };
  return xs.map(x=>[+x.toFixed(4),+Math.pow(Math.max(0,at(x)),p).toFixed(4)]); }
function mergeTune(t){ if(t===false) return null; const r=JSON.parse(JSON.stringify(TUNE)); if(t&&typeof t==='object') for(const k of Object.keys(r)) if(t[k]&&typeof t[k]==='object') Object.assign(r[k],t[k]); return r; }
function tuneClass(rule,s){ const H=rule.particle.head, spr=(s.behaviours||{}).sprite||{}, role=rule.texture&&rule.texture.role;
  const id=String(rule.id||''), key=String(rule.texture&&rule.texture.key||'');
  const card=key.indexOf('lib:')===0||/^sp_(marbles|confetti|smoke|shards)/.test(id);
  if(rule.group==='blood'||role==='sign') return null; if(role==='art') return 'art'; // v15: art gets its own class (exposure only)
  if((+H.BlendSet||0)===1) return 'additive';
  // Sparks, including the cone, are velocity-aligned. That is not the blood streak: the blood
  // cut (exposure 0.09, gone in 0.11 s) made the cone thin and dark. They draw additive.
  if(id==='sp_sparks') return 'additive';
  // A library or card streak is alignment, not the blood streak fade. Lit smoke on those rules still cuts alpha.
  if(+spr.AlignmentMode===1&&!card) return 'streak';
  if(H.IsLit&&H.IsSoft) return 'litSmoke'; // fitted on soft lit smoke only: hard lit sprites (the torn confetti) keep their own colour
  return null; }
function toRules(j,o){ o=o||{}; const v=validate(j); if(!v.ok){ const e=new Error(v.message); e.code=v.code; throw e; }
  const tex=o.textures||{}, meta=j.textures||{}, ck=String(o.cacheKey||j.cacheKey||'nokey'), log=[], missing=[];
  const effects=[...new Set(j.sim.map(s=>s.effect))], entries=playEntries(j,o,effects), play=[...new Set(entries.filter(x=>x.play).map(x=>x.effect))];
  const roleOf=e=>entries.find(x=>x.effect===e&&x.play)||null, exitE=entries.find(x=>x.role==='exit')||null;
  const groupOf=o.groupOf||defaultGroup, signRe=o.signRule||/(^|_)sign$/, d=camDistOf(o);
  const CYLZ=o.cylinderZ!==undefined?o.cylinderZ!==false:!(typeof window!=='undefined'&&window.MMRealFxCylZ===false);
  const DSPD=o.defaultSpeed===false?null:Array.isArray(o.defaultSpeed)?o.defaultSpeed:(typeof window!=='undefined'&&window.MMRealFxDefaultSpeed!==undefined?window.MMRealFxDefaultSpeed:[0.5,1]);
  const SAPX=o.superalphaPx!==undefined?o.superalphaPx!==false:!(typeof window!=='undefined'&&window.MMRealFxSaPx===false);
  const TU=mergeTune(o.tune!==undefined?o.tune:(typeof window!=='undefined'&&window.MMRealFxTune!==undefined?window.MMRealFxTune:undefined));
  const ZOOM_BLOOD=/^blood_stungun$/; // the Stun gun slot effect lives in the blood group; its Size is the event zoom (Jay test1c: stun did not shrink)
  const ZOOM=o.zoom!==undefined?o.zoom!==false:!(typeof window!=='undefined'&&window.MMRealFxZoom===false);
  const sizeEvo=num(o.sizeEvo)?o.sizeEvo:null, wts=s=>({LOD:lodWeight(d,(s.timing||{}).lodEvoDistanceM&&s.timing.lodEvoDistanceM[0],(s.timing||{}).lodEvoDistanceM&&s.timing.lodEvoDistanceM[1]),angle:num(o.angleEvo)?o.angleEvo:0,size:sizeEvo});
  const rules=[], lodInfo=[];
  for(const s of j.sim){ if(!play.includes(s.effect)) continue;
    const t=s.timing||{}, e=s.emitter||{}, r=s.render||{}, tn=r.texture||null, tm=tn&&meta[tn]||{}, role=roleOf(s.effect);
    const url=tn&&tex[tn]?(typeof tex[tn]==='string'?tex[tn]:tex[tn].url):null;
    const texture={name:tn||'none',grid:gridOf(tm)}; if(tn===BLANK_TEXTURE) texture.blank=true; // parity v2: our own alpha-0 texture (the layer plays, draws nothing)
    if(!url&&MARBLE_ID.test(String(s.particleRule||''))&&o.marbleTexture!==false){ texture.name='marble'; texture.key='realfx:marble'; texture.src=o.marbleTexture||MARBLE_TEXTURE; texture.grid={cols:1,rows:1}; texture.standIn='marble'; log.push('marble: no exported gumball texture, the app ball sprite stands in'); }
    else if(url){ texture.key='realfx:'+ck+':'+tn; texture.src=url; }
    else if(!tn&&/^(ent_brk_banknotes|sp_cash_notes)$/.test(String(s.particleRule||''))&&o.noteTexture!==false){ texture.name='banknote'; texture.key='realfx:banknote'; texture.src=o.noteTexture||NOTE_TEXTURE; texture.standIn='banknote'; log.push('banknote: no exported texture, the app banknote sprite is drawn (1.2.5 test1d)'); }
    else { missing.push(tn); log.push('texture missing: '+tn+' (simplified texture used)'); }
    if(signRe.test(s.particleRule)){ texture.role='sign'; if(!url){ texture.key='sign'; delete texture.src; } } // no exported sign texture -> the app's own sign image
    else if(isOwnArt(tm,r)){ texture.role='art'; texture.ownArt=true; } // ModMaker's own unlit sprite art (same shader set-up as the sign) -> user-art brightness (renderer hook 10)
    const spr=(s.behaviours||{}).sprite; if(spr&&num(spr.UVClip)) texture.uvClipUsed=spr.UVClip===1; // what the effect says; the game uses the clip regions either way (filmed Dec 25: 0 and still cut)
    const dur=first(t.durationS), ep=first(t.effectPlayback), ld=isArr(t.lodEvoDistanceM)&&num(t.lodEvoDistanceM[0])&&num(t.lodEvoDistanceM[1])?t.lodEvoDistanceM:null;
    const E=evolutionsOf(j,s);
    const rule={id:s.particleRule,emitterName:s.emitterRule,group:groupOf(s.effect),effectName:s.effect,role:role&&role.role||null,unconfirmed:!!(role&&role.unconfirmed),
      effect:{duration:dur!=null&&dur>0?dur:2,playback:ep!=null&&ep>0?ep:1,lodEvoMin:ld?Math.min(ld[0],ld[1]):0,lodEvoMax:ld?Math.max(ld[0],ld[1]):1},
      event:{startRatio:num(t.startRatio)?t.startRatio:0,endRatio:num(t.endRatio)?t.endRatio:1,playback:pair(t.eventPlayback)||[1,1],zoom:t.zoom||null,evo:evo(t),evolutions:E,
        tint:isArr(t.tint)&&t.tint.length>=3&&t.tint.slice(0,3).every(num)?t.tint.slice(0,3):null},
      emitter:{oneShot:e.isOneShot?1:0,creation:domain(e.creationDomain),target:domain(e.targetDomain),kfp:emitterKfp(e)},
      particle:particle(j,s),texture,disabled:false,notes:'real-fx',engineAlpha:true}; // engineAlpha: the alpha keys are the engine's own; the kit's mirror-fitted alpha factors (smokeAlpha) must not stack (renderer hook 11)
    const g=texture.grid; if(g.usedFrames&&g.usedFrames<g.cols*g.rows){ const H=rule.particle.head, mx=g.usedFrames-1, an=rule.particle.beh.AnimateTexture; // frames past the clip regions do not exist in game
      if(H.TexFrameIDMax>mx||H.TexFrameIDMin>mx){ H.TexFrameIDMin=Math.min(H.TexFrameIDMin,mx); H.TexFrameIDMax=Math.min(H.TexFrameIDMax,mx); texture.clampedToUsedFrames=true; }
      if(an&&num(an.LastFrameID)&&an.LastFrameID>mx){ an.LastFrameID=mx; texture.clampedToUsedFrames=true; } }
    rule.calibration=applyCalibrationRaw(j,s,rule);
    if(TU){ const cls=tuneClass(rule,s); if(cls){ rule.tune=Object.assign({class:cls},TU[cls]); const tn=rule.tune.tint; // v13: renderer hook 12
      if(Array.isArray(tn)&&tn.length===3){ for(const ck of ['ptxu_Colour:m_rgbaMinKFP','ptxu_Colour:m_rgbaMaxKFP']){ const kk=rule.particle.kfp[ck]; if(kk) rule.particle.kfp[ck]=kk.map(x=>[x[0],x[1]*tn[0],x[2]*tn[1],x[3]*tn[2],x[4]]); } } } } // v14: calibrated colour tint (model only)
    if(SAPX){ const sk=rule.particle.shaderVars&&rule.particle.shaderVars.superalpha; if(sk&&sk.some(k=>k[1]>1)){ const pw=rule.tune&&num(rule.tune.saPow)&&rule.tune.saPow>0?rule.tune.saPow:1; // v14: per-pixel superalpha (hooks 12 + 13)
      rule.saPx=pw===1?sk.map(k=>[k[0],k[1]]):saPowKeys(sk,pw); if(pw!==1) rule.saPxPow=pw; delete rule.particle.shaderVars.superalpha; } } // v15: tune.saPow = superalpha^p over life (resampled keys, hook 12 unchanged)
    const ps=role&&num(role.particleScale)?role.particleScale:1; rule.particleScale=ps;
    if(ps!==1){ const k='ptxEmitterRule:m_sizeScalarKFP', b=rule.emitter.kfp[k]||baseDefault(k); rule.emitter.kfp[k]=b.map(x=>[x[0],x[1]*ps,x[2]*ps,x[3]*ps,x[4]]); }
    if(d!=null){ const W=wts(s); W.LOD=lodWeight(d,rule.effect.lodEvoMin,rule.effect.lodEvoMax); const bk=bakeEvolutions(rule,E,W,log);
      rule.event.evo=[]; rule.event.lod={camDist:d,weight:W.LOD,min:rule.effect.lodEvoMin,max:rule.effect.lodEvoMax,baked:true,applied:bk.applied,skipped:bk.skipped}; }
    else rule.event.lod={camDist:null,weight:null,min:rule.effect.lodEvoMin,max:rule.effect.lodEvoMax,baked:false};
    if(CYLZ){ for(const [dk,pre] of [['creation','ptxCreationDomain'],['target','ptxTargetDomain']]){ if(rule.emitter[dk].type!=='Cylinder') continue; // v14: cylinder height = local z in game, local y in MMSim
        const k=pre+':m_rotationKFP', b=rule.emitter.kfp[k]; rule.emitter.kfp[k]=b&&b.length?b.map(x=>[x[0],x[1]+90,x[2],x[3],x[4]]):[[0,90,0,0,0]]; rule.emitter[dk].heightAxisZ=true; } } // MMSim rotEuler = Rz.Ry.Rx, so +90 on X = game R x Rx(90): exact
    if(DSPD){ const sk='ptxEmitterRule:m_speedScalarKFP', tk=rule.emitter.kfp['ptxTargetDomain:m_sizeOuterKFP'], tr=tk&&tk.length?Math.max(...tk.map(x=>+x[1]||0)):0;
      const dmp=rule.particle.kfp['ptxu_Dampening:m_xyzMinKFP'], role_=rule.texture.role; // only motion-intended rules: a Dampening behaviour, not the sign / own art
      if(!(rule.emitter.kfp[sk]&&rule.emitter.kfp[sk].length)&&rule.emitter.target.type==='Sphere'&&tr>0&&dmp&&dmp.length&&role_!=='sign'&&role_!=='art'){ rule.emitter.kfp[sk]=[[0,tr*DSPD[0],tr*DSPD[1],0,0]]; rule.emitter.defaultSpeed=true; } } // v14: no speed KFP + a sized target -> |target - spawn| speed (engine default speed scalar 1, GUESS)
    if(ZOOM){ const zp=rule.event.zoom, z0=isArr(zp)&&num(+zp[0])?+zp[0]:1, z1=isArr(zp)&&zp.length>1&&num(+zp[1])?+zp[1]:z0, z=(z0+z1)/2; // 1.2.5 test1d: the event ZoomScalar
      if(num(z)&&z>0&&Math.abs(z-1)>1e-6&&(rule.group!=='blood'||ZOOM_BLOOD.test(rule.effectName||''))&&rule.texture.role!=='sign'){ const K=rule.emitter.kfp, sc=(k,cs)=>{ const b=K[k]||(cs?null:baseDefault(k)); if(b) K[k]=b.map(x=>x.map((v,i)=>(cs||[1,2,3]).includes(i)?v*z:v)); };
        sc('ptxEmitterRule:m_sizeScalarKFP'); // in game the zoom scales the whole event: sprites, spread (domains) and travel (Jay test1c: stun Size, cash size). Travel = target point x speed (sim.js), so the zoomed target domain carries it once; zooming the speed too gave z²
        for(const pre of ['ptxCreationDomain','ptxTargetDomain']) for(const n of ['position','sizeOuter','sizeInner']) sc(pre+':m_'+n+'KFP',[1,2,3]);
        if(!rule.event.lod.baked&&isArr(rule.event.evo)) rule.event.evo.forEach(x=>{ if(x.kfp==='ptxEmitterRule:m_sizeScalarKFP'&&x.keys) x.keys=x.keys.map(k=>k.map((v,i)=>i>=1&&i<=3?v*z:v)); });
        rule.zoomApplied=+z.toFixed(4); } }
    lodInfo.push({id:rule.id,weight:rule.event.lod.weight,min:rule.effect.lodEvoMin,max:rule.effect.lodEvoMax});
    rules.push(rule);
  }
  if(!rules.length){ const er=new Error('none of the effects to play are in the export'); er.code='effects_pack_invalid'; throw er; }
  const playedRoles=[...new Set(entries.filter(x=>x.play&&x.role&&x.role!=='opts').map(x=>x.role))];
  const dec=decalPlaceholders(j,o,playedRoles.length?playedRoles:['entry'],d,log); dec.rules.forEach(x=>rules.push(x));
  const tint=dec.info&&dec.info.items.find(i=>i.tint&&i.drawn), splat=o.splat||(tint?tint.tint:[200/255,170/255,0]);
  const todo=isArr(j.todoCalibrate)?j.todoCalibrate.slice():[];
  return {version:1,source:'realfx',neutral:false,params:null,signVariant:null,splat,rules,log,hostSteps:Array.isArray(j.hostSteps)?j.hostSteps.slice():undefined,
    realFx:{cacheKey:ck,source:o.source||j.source||null,play,effects,textureMissing:missing.filter(Boolean),exporter:j.exporter||null,
      roles:entries.map(x=>({effect:x.effect,role:x.role,play:!!x.play,fxProb:num(x.fxProb)?x.fxProb:null,when:x.when||null,unconfirmed:!!x.unconfirmed,particleScale:x.particleScale||1,sizeEvo:num(x.sizeEvo)?x.sizeEvo:null})),
      exit:{available:!!exitE,on:!!(exitE&&exitE.play),unconfirmed:true,effect:exitE&&exitE.effect||null,fxProb:exitE&&num(exitE.fxProb)?exitE.fxProb:null,when:exitE&&exitE.when||null},
      lod:{camDist:d,preset:o.lod!=null?String(o.lod):null,baked:d!=null,rules:lodInfo},decals:dec.info,
      art:rules.filter(x=>x.texture&&x.texture.role==='art').map(x=>x.id),engineAlpha:true,
      superalphaPx:rules.filter(x=>x.saPx).map(x=>x.id),
      tune:TU?{version:'v15',classes:TU,rules:rules.filter(x=>x.tune).map(x=>({id:x.id,class:x.tune.class}))}:null,
      guessed:GUESSED.slice(),todoCalibrate:todo}}; }
function fwPopOwnsSign(P){ return !!P&&P['hs-firework']===true&&+P['hs-firework-model']>=2&&!(P['fw-tag-pop']!=null&&P['fw-tag-pop']!==''&&+P['fw-tag-pop']<0.5); }
function applyOff(P,res){ P=P||{}; const off=new Set(); for(const [k,ids] of Object.entries(OFF)) if(P[k]===false) ids.forEach(i=>off.add(i));
  // Firework model 2 ships its tag pop (the white crest unless a PNG is dropped) in the sp_sign rule, name tag on or off (primary_fx._install_pop). Keep it drawn.
  if(fwPopOwnsSign(P)) off.delete('sp_sign');
  const drop=(key,id)=>{ if(P[key]!=null&&+P[key]<=0) off.add(id); };
  drop('wizard-smoke','sp_smoke'); if(P['wizard-smoke']!=null) off.add('sp_smoke_big'); else drop('wizard-smoke-big','sp_smoke_big');
  // My picture is its own event. Amount counts only that burst. PNG mode does not draw the glitter glow.
  if(P['glitter-on']===false) off.add('sp_glitter');   // test4c: the Glitter switch
  if(String(P['glitter-kind']||P['glitter-layer']||'')==='png'){ if(P['glitter-on']!==true) off.add('sp_glitter'); const amt=P['wizard-burst']!=null?+P['wizard-burst']:(P['glitter-amount']!=null?+P['glitter-amount']:100); if(!(amt>0)) off.add('sp_picture'); }
  else drop('wizard-burst','sp_glitter');
  drop('wizard-flash','sp_flash'); drop('wizard-spark','sp_sparks');
  res.rules.forEach(r=>{
    // Glitter amount and wizard-burst own the classic glitter layer. A firework burst keeps fw-burst-count.
    if(P['motion-preset']==='firework'&&r&&(r.fireworkBurst||r.apex!=null)){ r.disabled=false; return; }
    r.disabled=off.has(r.id); }); return res; }
// The Marbles / Confetti copies (hs-* sliders) are not in the JS mirror, so the live patch moves the held real rules by
// the control map's law (modmaker/control_map.py, generated into control-map-data.js): ratio = new / old, offset =
// + k (new - old), playback = the event playback x new / old, until the export with the exact values swaps in. Rows
// without a patch (Stay, Colour layers, palette, motion) change the rule list or recipe and wait for the export.
const MARBLE_ID=/^(ent_dst_gen_gobstop_gobstop|sp_marbles(_c[23])?(_back\d*)?)$/;   // every rule that draws the gumball sheet
const HS_PATCH=(()=>{ const M=(typeof window!=='undefined'&&window.MM_CONTROL_MAP)||{}, out={};
  for(const [k,p] of Object.entries(M.patch||{})) out[k]=Object.assign({},p,{id:new RegExp(p.id),playback:p.kind==='playback',
    offset:p.kind==='offset',k:p.k==null?1:+p.k});
  return out; })();
const STOCK_RGB=[0x7c/255,0x7c/255,0x7c/255];
function hexRgb(h){ const m=/^#?([0-9a-f]{6})$/i.exec(String(h||'').trim()); if(!m) return null; const n=parseInt(m[1],16); return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]; }
function nearRgb(a,b){ return a&&b&&a.length>=3&&b.length>=3&&[0,1,2].every(i=>Math.abs(a[i]-b[i])<1.5/255); }
// What the preview should draw for the marble colour the page is showing. Same cases as headshot._copy_marbles:
// kind "solid" paints that hex, including #7C7C7C; kind "stock" and a legacy solid #7C7C7C keep the grey-to-white ramp.
function alphaAt(rows,t){ if(!isArr(rows)||!rows.length) return 1; const ks=rows.slice().sort((a,b)=>a[0]-b[0]);
  if(t<=ks[0][0]) return ks[0][4]; if(t>=ks[ks.length-1][0]) return ks[ks.length-1][4];
  for(let i=1;i<ks.length;i++){ if(t<=ks[i][0]){ const s=ks[i-1], e=ks[i], k=e[0]===s[0]?0:(t-s[0])/(e[0]-s[0]); return s[4]+(e[4]-s[4])*k; } }
  return ks[ks.length-1][4]; }
function lifeKeys(old, rgbAt){ const times=[0,0.5,1]; if(isArr(old)) old.forEach(k=>{ if(typeof k[0]==='number') times.push(k[0]); });
  const uniq=[...new Set(times.map(t=>Math.round(t*1e5)/1e5))].filter(t=>t>=0&&t<=1).sort((a,b)=>a-b);
  return uniq.map(t=>{ const g=rgbAt(t); return [t,g[0],g[1],g[2],alphaAt(old,t)]; }); }
function marblePaint(P){ P=P||{}; const mode=String(P['hs-marbles-mode']||'solid'), kind=String(P['hs-marbles-colour-kind']||'legacy');
  const c1=hexRgb(P['hs-marbles-colour'])||STOCK_RGB.slice(), c2=hexRgb(P['hs-marbles-colour2'])||[1,1,1], c3=hexRgb(P['hs-marbles-colour3']);
  if(c3&&P['hs-marbles-strobe']===true){ const a=hexRgb(P['hs-marbles-strobe-a'])||c1, b=hexRgb(P['hs-marbles-strobe-b'])||c2; return {mode:'strobe',colours:[a,b,c3]}; }
  // 1.7.4 (MARBLE-1/2/4): three colours are a per-marble mix, one solid gumball copy per colour (headshot.
  // MARBLE_COLOUR_COPIES, marble_colour_split); the stock ramp (kind "stock") keeps the single copy, as the export does.
  if(c3) return kind==='stock'?{mode:'stock'}:{mode:'mix3',colours:[c1,c2,c3]};
  if(mode==='multi') return {mode:'multi',min:c1,max:c2};
  if(kind==='solid') return {mode:'solid',min:c1,max:c1.slice()};
  if(kind==='stock'||nearRgb(c1,STOCK_RGB)) return {mode:'stock'};
  return {mode:'solid',min:c1,max:c1.slice()}; }
// The 3-colour split (headshot.MARBLE_COLOUR_COPIES): sp_marbles draws colour 1, sp_marbles_c2 / _c3 colours 2 / 3.
const MARBLE_COPIES=['sp_marbles','sp_marbles_c2','sp_marbles_c3'];
const SPAWN_KFP='ptxEmitterRule:m_spawnRateOverTimeKFP';
// headshot.split_count: whole marbles when the count is whole (the first copies take the remainder), else even shares
function splitCount(c,n){ c=+c; if(!isFinite(c)) return Array(n).fill(c);
  if(c===Math.floor(c)&&c>=1){ c=Math.max(c,n); const b=Math.floor(c/n), x=c-b*n; return Array.from({length:n},(_,i)=>b+(i<x?1:0)); }
  return Array(n).fill(c/n); }
// fn(row, index) on the x / y keys of the emitter's spawn rate and of the event's LOD spawn override (sim.js emitterEval)
function mapSpawn(r,emFn,evoFn){ const em=Object.assign({},r.emitter,{kfp:Object.assign({},r.emitter&&r.emitter.kfp)});
  const rows=em.kfp[SPAWN_KFP]; if(isArr(rows)) em.kfp[SPAWN_KFP]=rows.map((q,i)=>emFn(q.slice(),i));
  let event=r.event;
  if(event&&isArr(event.evo)) event=Object.assign({},event,{evo:event.evo.map(e=>!e||e.kfp!==SPAWN_KFP||!isArr(e.keys)?e:
    Object.assign({},e,{keys:e.keys.map((q,i)=>evoFn(q.slice(),i))}))});
  return Object.assign({},r,{emitter:em,event}); }
function spawnRows(r){ const rows=r&&r.emitter&&r.emitter.kfp&&r.emitter.kfp[SPAWN_KFP]; return isArr(rows)?rows:[]; }
function spawnEvo(r){ const e=r&&r.event&&isArr(r.event.evo)?r.event.evo.find(x=>x&&x.kfp===SPAWN_KFP&&isArr(x.keys)):null; return e?e.keys:[]; }
const XY=[1,2];
// The rule list the export ships for this paint: three copies for mix3 (a held sp_marbles from a 1-2 colour export is
// split here, its count shared as headshot.split_count does and its event LOD override by the same ratio, as
// headshot._scale_lod_spawn writes it, until the export's own copies swap in), else the one sp_marbles (copies held
// from a 3-colour export fold their count back into it).
function marbleCopies(rules,paint){
  const main=rules.findIndex(r=>r&&r.id==='sp_marbles'), isCopy=r=>!!r&&(r.id==='sp_marbles_c2'||r.id==='sp_marbles_c3');
  if(paint.mode==='mix3'){
    if(main<0||(rules.some(r=>r&&r.id==='sp_marbles_c2')&&rules.some(r=>r&&r.id==='sp_marbles_c3'))) return rules;
    const base=rules[main], rows=spawnRows(base), x0=rows.length?+rows[0][1]:0;
    const copy=i=>{ const ratio=x0>0?splitCount(x0,3)[i]/x0:1/3;
      const c=mapSpawn(base,q=>{ XY.forEach(k=>{ if(q.length>k) q[k]=splitCount(+q[k],3)[i]; }); return q; },
                            q=>{ XY.forEach(k=>{ if(q.length>k) q[k]=+q[k]*ratio; }); return q; });
      return Object.assign(c,{id:MARBLE_COPIES[i]}); };
    const out=rules.filter(r=>!isCopy(r)), k=out.indexOf(base);
    out.splice(k,1,copy(0),copy(1),copy(2));
    return out; }
  const extra=rules.filter(isCopy);
  if(!extra.length) return rules;
  const kept=rules.filter(r=>!isCopy(r));
  if(main<0) return kept;
  const sum=(get,i,k)=>extra.reduce((s,r)=>{ const q=get(r)[i]; return s+(q&&q.length>k?+q[k]||0:0); },0);
  const merged=mapSpawn(rules[main],(q,i)=>{ XY.forEach(k=>{ if(q.length>k) q[k]=+q[k]+sum(spawnRows,i,k); }); return q; },
                                    (q,i)=>{ XY.forEach(k=>{ if(q.length>k) q[k]=+q[k]+sum(spawnEvo,i,k); }); return q; });
  return kept.map(r=>r===rules[main]?merged:r); }
function paintMarbles(rules,P){ const paint=marblePaint(P); if(!isArr(rules)) return rules;
  const set=(pk,name,rgb)=>{ const rows=pk[name]; if(!isArr(rows)) return; pk[name]=rows.map(q=>{ const o=q.slice(); o[1]=rgb[0]; o[2]=rgb[1]; o[3]=rgb[2]; return o; }); };
  const both=(pk,keys)=>{ pk['ptxu_Colour:m_rgbaMinKFP']=keys; pk['ptxu_Colour:m_rgbaMaxKFP']=keys.map(k=>k.slice()); };
  rules=marbleCopies(rules,paint);
  return rules.map(r=>{ if(!r||!/^sp_marbles/.test(String(r.id||''))) return r;
    const pk=Object.assign({},r.particle&&r.particle.kfp), behC=Object.assign({},r.particle&&r.particle.beh&&r.particle.beh.Colour);
    if(paint.mode==='mix3'){ const ci=MARBLE_COPIES.indexOf(String(r.id).replace(/_back\d*$/,''));   // a later set: the colour of its first one
      if(ci<0) return r;   // the gumball's other events (sp_marbles_2 / _3: glass, dust) keep their stock colours
      set(pk,'ptxu_Colour:m_rgbaMinKFP',paint.colours[ci]); set(pk,'ptxu_Colour:m_rgbaMaxKFP',paint.colours[ci]); behC.RGBAMaxEnable=0; }
    else if(paint.mode==='strobe'){ const steps=8, cols=paint.colours; both(pk, lifeKeys(pk['ptxu_Colour:m_rgbaMinKFP'], t=>{ const k=t>0.001?Math.min(steps-1,Math.floor((t-0.001)*steps+1e-9)):0; return cols[k%cols.length]; })); behC.RGBAMaxEnable=0; behC.RGBAProportional=0; }
    else if(paint.mode==='stock'){ set(pk,'ptxu_Colour:m_rgbaMinKFP',[0.486275,0.486275,0.486275]); set(pk,'ptxu_Colour:m_rgbaMaxKFP',[1,1,1]); behC.RGBAMaxEnable=1; }
    else if(paint.mode==='multi'){ set(pk,'ptxu_Colour:m_rgbaMinKFP',paint.min); set(pk,'ptxu_Colour:m_rgbaMaxKFP',paint.max); behC.RGBAMaxEnable=1; behC.RGBAProportional=1; }
    else { set(pk,'ptxu_Colour:m_rgbaMinKFP',paint.min); set(pk,'ptxu_Colour:m_rgbaMaxKFP',paint.max); behC.RGBAMaxEnable=0; }
    return Object.assign({},r,{particle:Object.assign({},r.particle,{kfp:pk,beh:Object.assign({},r.particle&&r.particle.beh,{Colour:behC})})}); }); }
// Confetti palette (headshot_parity.PALETTES). Stock keeps the held export colours.
// One entry repeated covers every layer. Alpha keys stay the rule's own.
const CONFETTI_ORDER=['w','g','r','y','b'];
const CONFETTI_PALETTES={
  'pink-white-grey':[
    [[1,1,1],[1,1,1],0],
    [[0.984314,0.254902,0.815686],[0.874437,0.226448,0.724633],0],
    [[0.984314,0.254902,0.815686],[0.787451,0.203922,0.652549],1],
    [[0.94902,0.94902,0.94902],[0.94902,0.94902,0.94902],1],
    [[0.984314,0.254902,0.815686],[0.787451,0.203922,0.652549],0]],
  white:[[[1,1,1],[1,1,1],0]],
  red:[[[0.9,0.08,0.08],[0.75,0.05,0.05],1]]};
function hookListed(rules, name){ return !!(rules&&Array.isArray(rules.hostSteps)&&rules.hostSteps.indexOf(name)>=0); }
function confettiTints(P){ P=P||{};
  if(String(P['hs-confetti-colour-mode']||'keep')!=='tint') return null; // 1.7.1: stock confetti too (the bubbles write tint), as headshot.copies does
  const a=hexRgb(P['hs-confetti-shade']); if(!a) return null;
  const out=[a];
  const b=hexRgb(P['hs-confetti-shade2']); if(!b) return out;
  out.push(b);
  const c=hexRgb(P['hs-confetti-shade3']); if(c) out.push(c);
  return out; }
// 1.8.2 (Jay: "can't add more than one colour even though it looks like you have 3 selected"): each picked colour paints
// its own torn layer (layer i takes colour i % n). Rules with fewer layers than picked colours (a held 1-layer answer,
// the page's own stand-in) get the missing layers as copies of the first, as headshot.confetti_layers adds them.
function confettiLayers(rules,n){ if(!isArr(rules)) return rules;
  const re=/^sp_confetti_([wgryb])$/, have={}; let first=null;
  rules.forEach(r=>{ const m=re.exec(String(r&&r.id||'')); if(m){ have[m[1]]=1; if(!first) first=r; } });
  if(!first) return rules;
  const want=CONFETTI_ORDER.slice(0,Math.min(n,CONFETTI_ORDER.length)).filter(l=>!have[l]); if(!want.length) return rules;
  const out=rules.concat(want.map(l=>Object.assign(JSON.parse(JSON.stringify(first)),{id:'sp_confetti_'+l,previewFilled:true})));
  if(rules.hostSteps) out.hostSteps=rules.hostSteps;
  return out; }
function paintConfetti(rules,P){ const tints=confettiTints(P);
  if(tints){ if(!isArr(rules)) return rules; rules=confettiLayers(rules,tints.length);
    const paintRow=(rows,rgb)=>{ if(!isArr(rows)) return rows; return rows.map(q=>{ const o=q.slice(); o[1]=rgb[0]; o[2]=rgb[1]; o[3]=rgb[2]; return o; }); };
    return rules.map(r=>{ const m=/^sp_confetti_([wgryb])(?:_|$)/.exec(String(r&&r.id||'')); if(!m) return r;
      const rgb=tints[Math.max(0, CONFETTI_ORDER.indexOf(m[1]))%tints.length];
      const pk=Object.assign({}, r.particle&&r.particle.kfp), behC=Object.assign({}, r.particle&&r.particle.beh&&r.particle.beh.Colour);
      pk['ptxu_Colour:m_rgbaMinKFP']=paintRow(pk['ptxu_Colour:m_rgbaMinKFP'], rgb);
      pk['ptxu_Colour:m_rgbaMaxKFP']=paintRow(pk['ptxu_Colour:m_rgbaMaxKFP'], rgb);
      behC.RGBAMaxEnable=0;
      return Object.assign({}, r, {particle:Object.assign({}, r.particle, {kfp:pk, beh:Object.assign({}, r.particle&&r.particle.beh, {Colour:behC})})}); }); }
  if(hookListed(rules,'confetti-palette')) return rules; const layers=CONFETTI_PALETTES[String((P||{})['hs-confetti-palette']||'stock')];
  if(!layers||!isArr(rules)) return rules;
  const paintRow=(rows,rgb)=>{ if(!isArr(rows)) return rows; return rows.map(q=>{ const o=q.slice(); o[1]=rgb[0]; o[2]=rgb[1]; o[3]=rgb[2]; return o; }); };
  return rules.map(r=>{ const m=/^sp_confetti_([wgryb])(?:_|$)/.exec(String(r&&r.id||'')); if(!m) return r;
    const layer=layers[Math.min(CONFETTI_ORDER.indexOf(m[1]), layers.length-1)]; if(!layer) return r;
    const pk=Object.assign({}, r.particle&&r.particle.kfp), behC=Object.assign({}, r.particle&&r.particle.beh&&r.particle.beh.Colour);
    pk['ptxu_Colour:m_rgbaMinKFP']=paintRow(pk['ptxu_Colour:m_rgbaMinKFP'], layer[0]);
    pk['ptxu_Colour:m_rgbaMaxKFP']=paintRow(pk['ptxu_Colour:m_rgbaMaxKFP'], layer[1]);
    behC.RGBAMaxEnable=layer[2]?1:0;
    return Object.assign({}, r, {particle:Object.assign({}, r.particle, {kfp:pk, beh:Object.assign({}, r.particle&&r.particle.beh, {Colour:behC})})}); }); }
// Pull in has no numeric patch. Until the export arrives, sparks and smoke spawn on the ring and aim at the hit.
function truthy(v){ return v===true||v==='true'||v===1; }
// Batch 1: Smoke Pull in is off in this build (headshot_fx.SMOKE_PULL_IN, via headshot-fx-data.js smokePullIn): a saved
// design that still carries hs-smoke-reverse previews Burst out, like its export.
const smokePullIn=()=>!!(typeof window!=='undefined'&&window.MM_HEADSHOT_FX&&window.MM_HEADSHOT_FX.smokePullIn===true);
// 1.3.3: Pull in is hidden (headshot_fx.RC_DEFAULT reverse off). The preview draws it only where the host offers it
// (MMBuilderX.offered), so a saved design that still carries the keys previews Burst out, like its export.
const offeredRev=k=>{ const X=typeof window!=='undefined'&&window.MMBuilderX; if(!X) return true; try{ return !!((X.offered||{})[k]||{}).reverse; }catch(e){ return false; } };
function applyPullIn(rules,P){ if(hookListed(rules,'pull-in')) return rules; P=P||{}; const sparks=truthy(P['hs-sparks-reverse'])&&offeredRev('sparks-cone'), smoke=truthy(P['hs-smoke-reverse'])&&smokePullIn()&&offeredRev('smoke');
  if((!sparks&&!smoke)||!isArr(rules)) return rules;
  const ring=Math.max(0.2, +P['hs-reverse-ring']||1.5), speed=Math.max(0.2, +P['hs-reverse-speed']||2.5);
  return rules.map(r=>{ const id=String(r&&r.id||'');
    if(!((sparks&&id==='sp_sparks')||(smoke&&(id==='sp_smoke'||id==='sp_smoke_big')))) return r;
    const kfp=Object.assign({}, r.emitter&&r.emitter.kfp);
    const row=(x,y,z)=>[0,x,y,z,0];
    kfp['ptxCreationDomain:m_sizeOuterKFP']=[row(ring,ring,ring)];
    kfp['ptxCreationDomain:m_sizeInnerKFP']=[row(ring*0.92,ring*0.92,ring*0.92)];
    kfp['ptxCreationDomain:m_positionKFP']=[row(0,0,0)];
    kfp['ptxTargetDomain:m_sizeOuterKFP']=[row(0.05,0.05,0.05)];
    kfp['ptxTargetDomain:m_positionKFP']=[row(0,0,0)];
    kfp['ptxEmitterRule:m_speedScalarKFP']=[[0,speed,speed,0,0]];
    const em=Object.assign({}, r.emitter, {kfp,
      creation:Object.assign({}, r.emitter&&r.emitter.creation, {type:'Sphere', world:1}),
      target:Object.assign({}, r.emitter&&r.emitter.target, {type:'Sphere', world:1})});
    return Object.assign({}, r, {emitter:em, previewPullIn:true}); }); }
// The gumball sheet is one image of many objects. With no cell grid the preview draws that whole
// sheet on a square. The round ball stands in until a real cell grid arrives. A library look keeps its own texture.
function paintExtras(rules,P){ if(hookListed(rules,'confetti-extras')) return rules; P=P||{}; if(!isArr(rules)) return rules;
  const hex=h=>{ const m=/^#?([0-9a-f]{6})$/i.exec(String(h||'').trim()); if(!m) return null; const n=parseInt(m[1],16); return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]; };
  const scale=(rows,f)=>{ if(!isArr(rows)||!(f>0)||Math.abs(f-1)<1e-9) return rows; return rows.map(q=>{ const o=q.slice(); o[1]*=f; o[2]*=f; return o; }); };
  return rules.map(r=>{ const id=String(r&&r.id||''), layer=id==='sp_confetti_mist'?'mist':id==='sp_confetti_dots'?'dots':''; if(!layer) return r;
    const size=+P['hs-confetti-'+layer+'-size'], dur=+P['hs-confetti-'+layer+'-duration'], rgb=hex(P['hs-confetti-'+layer+'-colour']);
    let pk=r.particle&&r.particle.kfp, ek=r.emitter&&r.emitter.kfp, beh=r.particle&&r.particle.beh, changed=false;
    pk=Object.assign({}, pk); ek=Object.assign({}, ek);
    if(size>0&&Math.abs(size-1)>1e-9){ ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'].forEach(n=>{ if(pk[n]){ pk[n]=scale(pk[n],size); changed=true; } }); }
    if(dur>0&&Math.abs(dur-1)>1e-9){ const n='ptxEmitterRule:m_particleLifeKFP'; if(ek[n]){ ek[n]=scale(ek[n],dur); changed=true; } }
    if(rgb){ const paint=rows=>isArr(rows)?rows.map(q=>{ const o=q.slice(); o[1]=rgb[0]; o[2]=rgb[1]; o[3]=rgb[2]; return o; }):rows;
      pk['ptxu_Colour:m_rgbaMinKFP']=paint(pk['ptxu_Colour:m_rgbaMinKFP']); pk['ptxu_Colour:m_rgbaMaxKFP']=paint(pk['ptxu_Colour:m_rgbaMaxKFP']);
      beh=Object.assign({}, beh, {Colour:Object.assign({}, beh&&beh.Colour, {RGBAMaxEnable:0})}); changed=true; }
    return changed?Object.assign({}, r, {emitter:Object.assign({}, r.emitter, {kfp:ek}), particle:Object.assign({}, r.particle, {kfp:pk, beh})}):r; }); }
function marbleCell(texture){ const g=texture&&texture.grid||{}, n=Math.max(1,(g.cols|0)||1)*Math.max(1,(g.rows|0)||1); return n; }
// 1.8.8: so do the second and later sets of a motion with a hand-off (modmaker/flight.py: sp_marbles_back, _back2), which were flat squares.
// 1.7.6 t3 (Jay, tester-3): the 3-colour copies sp_marbles_c2 / _c3 draw the same gumball sheet, so they take the same
// stand-in; before, only sp_marbles did and colours 2 / 3 drew the flat sheet as a square. Glass / dust (_2 / _3) keep theirs.
function marblePreview(rules){ if(hookListed(rules,'marble-stand-in')||!isArr(rules)) return rules;
  return rules.map(r=>{ if(!r||!MARBLE_ID.test(String(r.id||''))) return r;
    const tx=r.texture||{}; if(tx.standIn==='marble') return r;
    const name=String(tx.name||'');
    if(name&&name!=='ptfx_model_multi_objects_02'&&name!=='none') return r;
    if(marbleCell(tx)>1) return r;
    return Object.assign({}, r, {texture:{name:'marble', key:'realfx:marble', src:MARBLE_TEXTURE, grid:{cols:1,rows:1}, standIn:'marble'}}); }); }
function hsPatch(rules,a,b){ a=a||{}; b=b||{};
  const ks=Object.keys(HS_PATCH).filter(k=>num(+a[k])&&num(+b[k])&&+a[k]!==+b[k]&&(HS_PATCH[k].offset||+a[k]!==0));
  if(!ks.length) return rules;
  return rules.map(r=>{ let c=null; const id=String(r&&r.id||'');
    const cl=()=>c||(c=Object.assign({},r,{emitter:Object.assign({},r.emitter,{kfp:Object.assign({},r.emitter&&r.emitter.kfp)}),
      particle:Object.assign({},r.particle,{kfp:Object.assign({},r.particle&&r.particle.kfp)}),event:Object.assign({},r.event)}));
    for(const k of ks){ const h=HS_PATCH[k], x=+a[k], y=+b[k]; if(!h.id.test(id)) continue;
      if(h.playback){ const pb=(c||r).event&&(c||r).event.playback; if(isArr(pb)) cl().event.playback=pb.map(v=>v*y/x); continue; }
      for(const nm of h.kfp){ const rows=((c||r)[h.part]&&(c||r)[h.part].kfp||{})[nm]; if(!isArr(rows)) continue;
        cl()[h.part].kfp[nm]=rows.map(q=>{ const o=q.slice(); for(const j of h.comps) if(j<o.length) o[j]=h.offset?o[j]+h.k*(y-x):o[j]*y/x; return o; }); } }
    return c||r; }); }
function texturesUsed(res){ const m={}; res.rules.forEach(r=>{ if(r.texture&&r.texture.src) m[r.texture.key]={src:r.texture.src,grid:r.texture.grid,name:r.texture.name}; }); return m; }
window.MMRealFxModel={KIND,OFF,fwPopOwnsSign,LOD_PRESET,TUNE,BLANK_TEXTURE,validate,toRules,applyOff,texturesUsed,keys,lodWeight,lerpKeys,hsPatch,HS_PATCH,hexRgb,marblePaint,paintMarbles,marbleCopies,splitCount,MARBLE_COPIES,paintConfetti,confettiLayers,paintExtras,applyPullIn,marblePreview,CONFETTI_PALETTES};
})();
