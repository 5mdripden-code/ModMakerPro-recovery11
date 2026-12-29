/* 1.8.2 Hit Marker in the page's preview sim: the mirror of modmaker/hitmarker.py apply().
   - The Hit Marker card adds the sp_hitmarker rule: a clone of the sp_flash rule (as the export clones the template's
     sp_flash emitter and particle) with the marker's life, size, colour, glow, opacity (alpha x opacity / 100) and motion keys, and its picture
     (the built-in Classic X, a hit-markers library look or Your PNG).
   - Flash Hit Marker Punch / Double-Pulse re-keys sp_flash's size and alpha; Smoke Impact Ring / Stamp gives sp_smoke
     the ring (or stamp) picture and its outward bloom.
   Every number comes from window.MM_HEADSHOT.hitmarker (headshot-data.js, generated from hitmarker.page_data), so the
   sim draws the export's envelopes. Host rules that already carry the headshot edit (hostSteps lists "headshot":
   the preview worker ran hitmarker.apply) keep their keys; only the pictures are drawn here (the worker only renames
   the texture). Card off and both boosts off: the rules object comes back as it was.
   Public: window.MMHitMarkerSim = {paint, plan, keys, READ, sig}. */
'use strict';
(function(){
const ON='hs-hitmarker', COLOUR='hs-hitmarker-colour', CORE='hs-hitmarker-core', SIZE='hs-hitmarker-size', OPACITY='hs-hitmarker-opacity',
  MOTION='hs-hitmarker-motion', TEXTURE='hs-hitmarker-texture', LIB='hs-hitmarker-lib', PNG='hs-hitmarker-png',
  PUNCH='hs-flash-punch', RING='hs-smoke-ring';
const READ=[ON,COLOUR,CORE,SIZE,OPACITY,MOTION,TEXTURE,LIB,PNG,PUNCH,RING,'hs-firework','hs-firework-model','hs-lightning',
  'hs-lightning-model','motion-preset','sprite-on','blood-off'];
const EVENT='sp_hitmarker', SOURCE='sp_flash', TEX='ptfx_sp_hitmarker', SMOKE=['sp_smoke'];
const RING_TEX={ring:'ptfx_sp_hm_ring', stamp:'ptfx_sp_hm_stamp'};
const SIZE_KFPS=['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'], RGBA_KFPS=['ptxu_Colour:m_rgbaMinKFP','ptxu_Colour:m_rgbaMaxKFP'];
const EMISSIVE='ptxu_Colour:m_emissiveIntensityKFP';
const ROT=['ptxu_Rotation:m_initialAngleMinKFP','ptxu_Rotation:m_initialAngleMaxKFP','ptxu_Rotation:m_angleMinKFP','ptxu_Rotation:m_angleMaxKFP'];
function D(){ const H=window.MM_HEADSHOT; return H&&H.hitmarker?H.hitmarker:null; }
function defaults(){ const H=window.MM_HEADSHOT; return (H&&H.defaults)||{}; }
function choice(P,k,ids){ const v=String((P||{})[k]==null?'':(P||{})[k]).trim().toLowerCase(); return ids.indexOf(v)>=0?v:String(defaults()[k]); }
function hex(v){ const s=String(v||'').trim(); return /^#[0-9A-Fa-f]{6}$/.test(s)?s.toUpperCase():String(defaults()[COLOUR]||'#FF2D2D'); }
function rgbOf(h){ return [1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255); }
function r5(x){ return Math.round(x*1e5)/1e5; }
function size(P){ const H=window.MM_HEADSHOT, R=(H&&H.ranges&&H.ranges[SIZE])||[0.15,1], d=+defaults()[SIZE]||0.45, n=+(P||{})[SIZE];
  if((P||{})[SIZE]==null||(P||{})[SIZE]===''||!isFinite(n)) return d; return Math.round(Math.min(R[1],Math.max(R[0],n))*1e4)/1e4; }
/* = hitmarker._opacity: a whole percent in the range; missing / broken = 100 (every older design and plan) */
function opacity(P,k){ const H=window.MM_HEADSHOT, R=(H&&H.ranges&&H.ranges[OPACITY])||[20,100], v=(P||{})[k||OPACITY], n=+v;
  if(v==null||String(v).trim()===''||!isFinite(n)) return 100; return Math.round(Math.min(R[1],Math.max(R[0],n))); }
function model(P,k){ const n=parseFloat((P||{})[k]); return isFinite(n)&&Math.trunc(n)>=2; }
/* = hitmarker.support: the Primary Firework / Lightning (and the sprite animation) own the kill effect. */
function support(P){
  P=P||{};
  if(P['hs-firework']===true&&model(P,'hs-firework-model')) return 'firework';
  if(P['hs-lightning']===true&&model(P,'hs-lightning-model')) return 'lightning';
  const mp=String(P['motion-preset']||''); if(mp==='firework'||mp==='lightning') return mp;
  if(P['sprite-on']===true) return 'sprite';
  return 'template'; }
/* = hitmarker.plan (the library look id and the PNG are drawn from what the page has, see paint) */
function plan(P){
  P=P||{}; const d=D(); if(!d) return {};
  const out={};
  if(P[ON]===true&&support(P)==='template'){
    const tex=choice(P,TEXTURE,['classic-x','library','png']);
    const m={colour:hex(P[COLOUR]), core:P[CORE]===true, size:size(P), opacity:opacity(P), motion:choice(P,MOTION,(d.motions||[]).map(x=>x.id)), texture:'classic-x'};
    if(tex==='library'&&/^[a-z0-9][a-z0-9-]{0,63}$/.test(String(P[LIB]||'').trim().toLowerCase())){ m.texture='library'; m.lib=String(P[LIB]).trim().toLowerCase(); }
    else if(tex==='png'&&String(P[PNG]||'').trim()){ m.texture='png'; m.png=String(P[PNG]).trim(); }
    out.marker=m; }
  const pu=choice(P,PUNCH,(d.punch||[]).map(x=>x.id)); if(pu!=='off') out.flashPunch=pu;
  const ri=choice(P,RING,(d.ring||[]).map(x=>x.id)); if(ri!=='none') out.smokeRing=ri;
  return out; }
/* = hitmarker.marker_colour */
function colourOf(m){ const d=D(); let c=rgbOf(hex(m.colour)), glow=d.emissive;
  if(m.core){ c=c.map(x=>x+(1-x)*d.coreMix); glow=d.emissive*d.coreGlow; }
  return {rgb:c.map(r5), glow:r5(glow)}; }
/* = hitmarker.marker_keys: rows [t, x, y, z, w] (the sim's KFP layout) */
function keys(m){
  const d=D(), mo=(d.envelopes||{})[m.motion]||d.envelopes.pop, s=+m.size||+defaults()[SIZE], c=colourOf(m), life=+mo.life, op=opacity(m,'opacity')/100;
  const out={life:[[0,life,life,0.01,0.01]], spawn:[[0,1,1,0,0]], scalar:[[0,100,100,100,100]],
    whd:mo.size.map(([t,e])=>[t,r5(s*e),r5(s*e),0,0]),
    rgba:mo.alpha.map(([t,a])=>[t,c.rgb[0],c.rgb[1],c.rgb[2],r5(a*op)]),
    emissive:[[0,c.glow,c.glow,0,0]]};
  if(m.motion==='spin'){ const sp=d.spin, rate=Math.round(2*Math.abs(sp.from)/(sp.lock*life)*1e4)/1e4;
    out.rotation={initial:[[0,sp.from,0,0,0]], rate:[[0,rate,0,0,0],[sp.lock,0,0,0,0],[1,0,0,0,0]]}; }
  return out; }
function hostListed(res,name){ const H=window.MMHostSteps; try{ return !!(H&&H.hostListed&&H.hostListed(res,name)); }catch(e){ return false; } }
function copy(r){ return JSON.parse(JSON.stringify(r)); }
function rowsOf(o,n){ return o&&o.kfp&&Array.isArray(o.kfp[n])?o.kfp[n]:null; }
function note(r,t){ if(!Array.isArray(r.notes)) r.notes=[]; r.notes.push('hitmarker: '+t); }
/* the 4 components of [t,x,y,z,w] rows at t (linear, held at the ends) = hitmarker._at */
function at(rows,t){
  if(!rows||!rows.length) return [0,0,0,0];
  const v=rows.map(r=>[1,2,3,4].map(i=>+r[i]||0));
  if(t<=rows[0][0]) return v[0];
  for(let i=1;i<rows.length;i++) if(t<=rows[i][0]){ const t0=rows[i-1][0], t1=rows[i][0], k=t1<=t0?0:(t-t0)/(t1-t0); return v[i-1].map((a,j)=>a+(v[i][j]-a)*k); }
  return v[v.length-1]; }
/* = hitmarker.reshape: size = the rule's own peak edge x the envelope, alpha = its own peak alpha x the envelope */
function reshape(r,env){
  const k=r.particle&&r.particle.kfp; if(!k) return;
  SIZE_KFPS.forEach(n=>{ const rows=k[n]; if(!rows||!rows.length) return;
    const px=Math.max(...rows.map(x=>Math.abs(+x[1]||0))), py=Math.max(...rows.map(x=>Math.abs(+(x[2]!=null?x[2]:x[1])||0)));
    const z=+rows[0][3]||0, w=+rows[0][4]||0;
    k[n]=env.size.map(([t,e])=>[t,r5(px*e),r5(py*e),z,w]); });
  RGBA_KFPS.forEach(n=>{ const rows=k[n]; if(!rows||!rows.length) return;
    let peak=Math.max(...rows.map(x=>+x[4]||0)); if(!(peak>0)) peak=1;
    k[n]=env.alpha.map(([t,a])=>{ const c=at(rows,t); return [t,Math.round(c[0]*1e6)/1e6,Math.round(c[1]*1e6)/1e6,Math.round(c[2]*1e6)/1e6,r5(peak*a)]; }); }); }
/* tl (1.8.4): the marker's picture goes through the texlib route ("tl:" key), the only one MMSimSign.choose hands the
   mask flag to: a mask (Classic X, Your PNG, a tintable look) loads as the export's luminance mask (textures.js
   whiteMask), a fixed-colour look as the picture. The "lib:" route dropped the flag, so Your PNG drew in its own colours. */
function picture(r,name,src,mask,tl){
  const head=Object.assign({}, r.particle&&r.particle.head, {TexFrameIDMin:0,TexFrameIDMax:0,DiffuseMode:mask?4:0});
  const beh=Object.assign({}, r.particle&&r.particle.beh); delete beh.AnimateTexture;
  const brief=src&&src.length>64?src.length+':'+src.slice(-32):src;
  r.particle=Object.assign({}, r.particle, {head, beh});
  r.texture={name, key:(tl?'tl:':'lib:')+name+':'+(mask?'m':'f')+':'+brief, src, grid:{cols:1,rows:1}, mask:!!mask};
  r.previewOnly=true; }
/* 1.8.4 (Jay: "hitmarker doesnt show in sim"): the marker is its own rule, not the page's flash. The clone of sp_flash
   carried the flash's preview-only state: Flash off left it disabled (nothing simulated; the export clones the
   template's sp_flash even with the flash event off), and the real-fx flash tune (additive exposure 0.13) and
   superalpha curve dimmed it to a smudge. These keys are the page's look of one rule, never the marker's. */
const FLASH_ONLY=['disabled','tune','saPx','simGain','simBright','stickHaloHidden','stickHalo','fxStandIn','fxStock','engineAlpha','widthGain','streakCap','stretchScale','sparkSpin'];
const MARKER_TUNE={class:'marker', exposure:1};
function ownLook(r,P){ FLASH_ONLY.forEach(k=>{ delete r[k]; }); r.tune=Object.assign({}, MARKER_TUNE);
  if((P||{})['blood-off']===true) r.disabled=true;   // All FX off still hides everything
  return r; }
/* = hitmarker.install_marker for a fixed-colour library look: white colour keys, the alpha envelope kept */
function whiteKeys(r){ const k=r.particle&&r.particle.kfp; if(!k) return;
  RGBA_KFPS.forEach(n=>{ if(Array.isArray(k[n])) k[n]=k[n].map(x=>[x[0],1,1,1,x[4]]); }); }
function assets(){ const d=D(); return (d&&d.assets)||{}; }
function page(){ return window.MMHitMarker||null; }
/* the marker's picture: {src, mask}. A library look or Your PNG the page has no picture for yet draws the Classic X
   (the page asks the host and draws again when it arrives). */
function markerPicture(m,P){
  const H=page();
  if(m.texture==='library'&&H&&H.libUrl){ const u=H.libUrl(m.lib); if(u&&u.url) return {src:u.url, mask:u.kind!=='fixed', fixed:u.kind==='fixed', key:m.lib}; }
  if(m.texture==='png'&&H&&H.pngUrl){ const u=H.pngUrl(P); if(u) return {src:u, mask:true, key:'png'}; }
  return {src:assets()['classic-x']||'', mask:true, key:'classic-x'}; }
function sourceRule(rules){
  const f=rules.find(r=>r&&r.id===SOURCE); if(f) return copy(f);
  const B=window.MM_SIM_BASE, b=B&&B.rules&&B.rules[SOURCE+'|'+SOURCE]; if(!b) return null;
  return {id:SOURCE, emitterName:SOURCE, group:'kill', effect:{duration:0.4,playback:1,lodEvoMin:12,lodEvoMax:60},
    event:{startRatio:0,endRatio:1,playback:[1,1],zoom:[1,1],evo:[]}, emitter:copy(b.emitter), particle:copy(b.particle),
    texture:{name:b.particle.texture}, notes:[]}; }
function markerRule(m,src){
  const kk=keys(m), r=src; r.id=EVENT; r.emitterName=EVENT; r.notes=[];
  r.event={startRatio:0,endRatio:1,playback:[1,1],zoom:[1,1],evo:[]};
  r.emitter=Object.assign({}, r.emitter, {oneShot:1}); r.emitter.kfp=Object.assign({}, r.emitter.kfp);
  r.emitter.kfp['ptxEmitterRule:m_spawnRateOverTimeKFP']=kk.spawn; r.emitter.kfp['ptxEmitterRule:m_particleLifeKFP']=kk.life;
  r.emitter.kfp['ptxEmitterRule:m_sizeScalarKFP']=kk.scalar;
  const p=r.particle=Object.assign({}, r.particle); p.kfp=Object.assign({}, p.kfp);
  SIZE_KFPS.forEach(n=>{ p.kfp[n]=kk.whd.map(x=>x.slice()); }); RGBA_KFPS.forEach(n=>{ p.kfp[n]=kk.rgba.map(x=>x.slice()); });
  p.kfp[EMISSIVE]=kk.emissive;
  p.head=Object.assign({}, p.head, {BlendSet:1}); p.beh=Object.assign({}, p.beh);
  if(kk.rotation){ p.beh.Rotation=Object.assign({}, p.beh.Rotation||{}, {AccumulateAngle:1});
    p.kfp[ROT[0]]=kk.rotation.initial; p.kfp[ROT[1]]=kk.rotation.initial; p.kfp[ROT[2]]=kk.rotation.rate; p.kfp[ROT[3]]=kk.rotation.rate; }
  note(r,'sp_hitmarker '+m.motion+' '+m.size+' m '+m.colour+(m.core?' core':''));
  return r; }
function paint(P,res){
  if(!res||!Array.isArray(res.rules)||!D()) return res;
  P=P||{};
  const q=plan(P);
  if(!q.marker&&!q.flashPunch&&!q.smokeRing) return res;
  const done=hostListed(res,'headshot');      // the worker ran hitmarker.apply: keys are in, pictures are not
  const d=D(); let rules=res.rules.slice(), hit=false;
  if(q.flashPunch&&!done){ const i=rules.findIndex(r=>r&&r.id===SOURCE);
    if(i>=0){ const c=copy(rules[i]); reshape(c,d.punchEnvelopes[q.flashPunch]); note(c,'flash '+q.flashPunch); rules[i]=c; hit=true; } }
  if(q.smokeRing){ const src=assets()[q.smokeRing]||'';
    rules=rules.map(r=>{ if(!r||SMOKE.indexOf(r.id)<0) return r;
      const c=copy(r); if(!done){ reshape(c,d.ringEnvelope);
        if(q.smokeRing==='stamp') ROT.forEach(n=>{ if(rowsOf(c.particle,n)) c.particle.kfp[n]=[[0,0,0,0,0]]; }); }
      if(src) picture(c,RING_TEX[q.smokeRing],src,false); note(c,'smoke '+q.smokeRing); hit=true; return c; }); }
  if(q.marker){
    const pic=markerPicture(q.marker,P);
    let i=rules.findIndex(r=>r&&r.id===EVENT), r=null;
    if(i>=0&&done) r=copy(rules[i]);
    else { const src=sourceRule(rules); if(src) r=markerRule(q.marker,src); }
    if(r){ ownLook(r,P);
      if(pic.src){ picture(r,TEX,pic.src,pic.mask,true); if(pic.fixed){ r.particle.kfp=Object.assign({}, r.particle.kfp); whiteKeys(r); } }
      if(i>=0) rules[i]=r; else rules.push(r); hit=true; } }
  if(!hit) return res;
  if(res.rules.hostSteps) rules.hostSteps=res.rules.hostSteps;
  return Object.assign({}, res, {rules}); }
/* the page's picture state joins the frame key (preview-sim.js), so an arriving library look / PNG redraws */
function sig(P){ const q=plan(P||{}); if(!q.marker) return ''; const pic=markerPicture(q.marker,P||{}); return pic.key+':'+(pic.fixed?'f':'m')+':'+(pic.src?pic.src.length:0); }
window.MMHitMarkerSim={paint, plan, keys, support, reshape, READ, sig, FLASH_ONLY};
})();
