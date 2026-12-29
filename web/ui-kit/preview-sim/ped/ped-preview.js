/* ModMaker ped preview: ORCHESTRATOR. One object the sim and app.js talk to (see INTEGRATE.md for the exact hooks).
   window.MMPedPreview.create(opts) -> api
   opts = {stage, bridge, caps, forceBindPose?, getParams()->params, onHeadshot()->void (sim.replay), onChange(status)}
   api.ready            Promise<status> (load + fallback chain done)
   api.frame({G,cw,ch,t})  call once per sim frame before R.draw (G = preview-sim geometry(), t = s since the hit)
   api.drawHooks()      {under(gl,tg), over(gl,tg)} -> merge into the render-gl.js draw() S argument
   api.scale()          null | {calibration:{ped:{heightM,headFractionOfPed}}, hitM:[x,y,z] sim m, headRadiusM}
   api.setFigure(bool)  Figure On/Off (persisting 'previewPed.on' is app.js's job, INTEGRATE.md hook 5)
   api.status()         {figure:'animated'|'bindpose'|'off'|'none', pistol:'real'|'standin', note, codes:{ped,pistol}, log}
   api.loop()           {mode:'reset', periodS, fallEndS, holdUntilS, source} (clip.loop or defaults). app.js: 'Full' loop length = periodS; the kit's loop-length/gap override it.
   api.loopEnd(userLoopLen) userLoopLen when set, else periodS.   api.poseTime(t) clip time shown at sim time t (hard reset: t<=0 -> frame 0; plays to holdUntilS / the clip end, then holds until restart)
   opts.effectFollowsHead (default false): false = the effect origin is FIXED in world space at the head centre at the hit (engine spawns at the hit point);
                        true = the origin rides the head through the fall. api.setEffectFollowsHead(bool) flips it live.
   api.shoot(xCss,yCss) same as a stage click (tests); api.onPreviewAssets(ev) host event -> reload; api.debug(); api.destroy() */
'use strict';
(function(){
const PM=()=>window.MMPedModel, PV=()=>window.MMPedView;
const DRAWN_HEAD_R=0.166*1.8/2; // effect-only fallback hit radius = the sim's own drawn-head constants (PREVIEW_CALIBRATION.ped)
function create(opts){
  opts=opts||{}; const stage=opts.stage||null;
  let followsHead=opts.effectFollowsHead===true, st=null, layer=null, layerGl=null, figureOn=opts.figureOn!==false, fr=null, aim=null, shots=0, heads=0, overlay=null, loading=null;
  const log=[];
  function status(){ if(!st) return {figure:'none',pistol:'standin',note:null,codes:{},loading:true,log};
    const fig=st.ped.ok?(figureOn?st.ped.figure:'off'):'none';
    return {figure:fig,pistol:st.pistol.ok?'real':'standin',note:st.note,codes:{ped:st.ped.code,pistol:st.pistol.code},muzzleFrom:st.pistol.muzzle&&st.pistol.muzzle.from,effectOrigin:followsHead?'follows-head':'fixed',loop:api.loop(),
      meta:st.ped.meta?{pedHeightM:st.ped.meta.pedHeightM,headHeightM:st.ped.meta.headBone.headHeightM,anchor:st.ped.meta.anchor,source:st.ped.meta.source}:null,log:st.log.concat(log)}; }
  function load(){ loading=PM().load({bridge:opts.bridge,caps:opts.caps,forceBindPose:opts.forceBindPose}).then(s=>{ st=s; if(layer){ layer.setPed(st.ped.ok?st.ped.model:null); layer.setPistol(st.pistol.ok?st.pistol.model:null); }
      st.log.forEach(l=>console.info('[ModMaker ped]',l)); opts.onChange&&opts.onChange(status()); return status(); }); return loading; }
  const api={ready:load()};
  function ensureLayer(gl){ if(layer&&layerGl===gl) return layer; try{ layer=window.MMPedGL.Layer(gl); layerGl=gl; layer.onChange=()=>{ opts.onDirty&&opts.onDirty(); };
      layer.setPed(st&&st.ped.ok?st.ped.model:null); layer.setPistol(st&&st.pistol.ok?st.pistol.model:null); }catch(e){ log.push('gl: '+e.message); layer=null; } return layer; }
  // head centre in sim metres at the current pose (figure shown) or the effect origin
  function headNow(){ const sc=api.scale(); if(!fr) return null;
    if(st&&st.ped.ok&&figureOn){ const m=st.ped.model, A=PM().headAnchor(m,st.ped.meta,m.clipOk?api.poseTime(fr.t):null); // head centre, carried by the head bone
      return {c:A?PV().toSim(A.centerM):sc.hitM,r:sc.headRadiusM,from:A&&A.from}; }
    return {c:sc?sc.hitM:fr.G.hit,r:sc?sc.headRadiusM:DRAWN_HEAD_R}; }
  function cam(){ return fr?PV().camera(fr.G,fr.cw,fr.ch):null; }
  function pistolCam(){ if(!fr) return null; let a=aim; if(!a){ const h=headNow(), c=cam(), p=h&&c.project(h.c); a=p?[p[0],p[1]]:[fr.cw*0.47,fr.ch*0.35]; } return PV().pistolCamera(fr.cw,fr.ch,a[0],a[1]); }
  api.frame=function(f){ fr={G:f.G,cw:f.cw,ch:f.ch,t:Math.max(0,f.t||0)}; };
  api.drawHooks=function(){ return {
    under(gl,tg){ if(!st||!st.ped.ok||!figureOn||!fr) return; const L=ensureLayer(gl); if(!L) return; L.pose(st.ped.model.clipOk?api.poseTime(fr.t):null); L.drawPed(tg,cam().viewProj); },
    over(gl,tg){ if(!st||!fr) return; const L=ensureLayer(gl); if(!L) return; L.drawPistol(tg,pistolCam()); } }; };
  function standStill(){ const V=window.MMBuilderV2; return !!(V&&V.on&&V.on()&&!(V.failed&&V.failed())); }
  api.scale=function(){ if(!st||!st.ped.ok) return null; const s=PV().forSim(st.ped.meta); s.effectOrigin='fixed';
    if(standStill()){ const A=PM().headAnchor(st.ped.model,st.ped.meta,st.ped.model.clipOk?0:null); if(A&&A.centerM){ s.hitM=PV().toSim(A.centerM); s.effectOrigin='standing'; } return s; }
    if(followsHead&&figureOn&&fr&&st.ped.model.clipOk){ const A=PM().headAnchor(st.ped.model,st.ped.meta,api.poseTime(fr.t)); if(A){ s.hitM=PV().toSim(A.centerM); s.effectOrigin='follows-head'; } }
    return s; };
  api.setEffectFollowsHead=function(on){ followsHead=!!on; opts.onDirty&&opts.onDirty(); return status(); };
  api.loop=function(){ const L=st&&st.ped.ok&&st.ped.meta&&st.ped.meta.clip.loop; return Object.assign(L?Object.assign({},L):Object.assign({source:'default'},PM().LOOP_DEFAULT),{static:!(st&&st.ped.ok&&st.ped.model.clipOk)}); };
  api.poseTime=function(t){ if(standStill()) return 0; /* v2: stay on the standing frame. No fall, ragdoll, drop or knockback. */ if(!(t>0)) return 0; const L=api.loop(), m=st&&st.ped.model, LM=PM().LIMITS; if(m&&m.duration&&m.duration<LM.staticClipS) return Math.min(t,LM.dropS); /* pose clip: drop blend */ const end=Math.min(Math.max(L.fallEndS,L.holdUntilS),m&&m.duration?m.duration:L.holdUntilS); return Math.min(t,end); }; // plays the fall + baked hold, holds the last frame past the clip end; restart = t 0 (no crossfade)
  api.loopEnd=function(userLoopLen){ return userLoopLen!=null&&isFinite(userLoopLen)?+userLoopLen:api.loop().periodS; }; // user's loop length wins; 'Full' (null) = periodS
  // 1.8.8: seconds the figure on screen needs for its own movement (the fall). 0 = it stands still or is off, so the effect alone sets the length.
  api.loopNeed=function(){ return st&&st.ped.ok&&figureOn&&st.ped.model.clipOk&&!standStill()?+api.loop().periodS||0:0; };
  api.setFigure=function(on){ figureOn=!!on; opts.onChange&&opts.onChange(status()); opts.onDirty&&opts.onDirty(); return status(); };
  api.status=status;
  api.muzzlePx=function(){ const pc=pistolCam(); if(!pc) return null; const mz=st&&st.pistol.ok?st.pistol.muzzle.posM:(layer?layer.standInMuzzle:[0.195,0.036,0]); return pc.muzzlePx(mz); };
  // click: px in canvas pixels; returns {hit, at:[px,py]}
  api.shootPx=function(px,py){ if(!fr) return null; shots++; aim=[px,py]; const c=cam(), r=c.ray(px,py), h=headNow(), t=h?PV().raySphere(r.o,r.d,h.c,h.r):null, hit=t!=null;
    const hp=hit?c.project(h.c):null, to=hp?[hp[0],hp[1]]:[px,py], from=api.muzzlePx()||[fr.cw*0.8,fr.ch*0.9];
    if(hit) heads++; const res={hit,to,from,shot:shots};
    if(overlay&&stage){ const rc=stage.getBoundingClientRect(), s=rc.width/fr.cw; overlay.fire({from:[from[0]*s,from[1]*s],to:[to[0]*s,to[1]*s],params:window.MMPedShoot.params(opts.getParams&&opts.getParams()),
        onDone:()=>{ if(hit&&opts.onHeadshot) opts.onHeadshot(); }}); }
    else if(hit&&opts.onHeadshot) opts.onHeadshot();
    opts.onDirty&&opts.onDirty(); return res; };
  api.shoot=function(x,y){ if(!fr||!stage) return null; const rc=stage.getBoundingClientRect(); return api.shootPx(x*fr.cw/rc.width,y*fr.ch/rc.height); };
  /* 1.7.5 (Jay: "click-to-shoot and auto-shoot can run two different things at once"): on the tracer preview (body[data-trview="1"], the
     Tracers tab or the tracer controls in the builder) the drawn tracer auto-fires (tracers-ui.js) and a stage click fired THIS overlay's own
     tracer from the first-person pistol on top of it, with the Blood FX frame's stale camera. The tracer preview keeps auto-shoot only. */
  const onClick=e=>{ if(document.body&&document.body.dataset&&document.body.dataset.trview==='1') return; if(e.button!==0||e.target.closest('button,a,input,select,label,.seg,.chip,.ped-note,.pv-sim-dev,[role="radiogroup"],[data-no-shoot]')) return;
    const rc=stage.getBoundingClientRect(); api.shoot(e.clientX-rc.left,e.clientY-rc.top); };
  if(stage){ overlay=window.MMPedShoot.Overlay(stage); stage.addEventListener('click',onClick); stage.classList.add('ped-shoot'); }
  api.onPreviewAssets=function(ev){ ev=ev||{}; if(ev.ped==='ready'||ev.pistol==='ready'||ev.ped==='failed'||ev.pistol==='failed') api.ready=load(); return api.ready; };
  api.debug=function(){ return Object.assign(status(),{shots,headshots:heads,gl:layer?layer.info():null,frame:fr?{cw:fr.cw,ch:fr.ch,t:fr.t,dist:fr.G.dist}:null,
    head:(()=>{ const h=headNow(); return h?{simM:h.c,r:h.r,from:h.from||null,px:cam().project(h.c)}:null; })(),muzzlePx:api.muzzlePx(),pedRect:rect(),pistolRect:pistolRect()}); };
  // debug only: screen rects (canvas px) of the posed ped and the first-person pistol, for framing checks
  function rect(){ if(!fr||!st||!st.ped.ok||!figureOn) return null; const c=cam(), m=st.ped.model; let r=[1e9,1e9,-1e9,-1e9];
    for(const g of m.skin(m.clipOk?api.poseTime(fr.t):null)) for(let i=0;i<g.pos.length;i+=9){ const p=c.project(PV().toSim([g.pos[i],g.pos[i+1],g.pos[i+2]])); if(!p) continue; r=[Math.min(r[0],p[0]),Math.min(r[1],p[1]),Math.max(r[2],p[0]),Math.max(r[3],p[1])]; } return r; }
  function pistolRect(){ const pc=pistolCam(); if(!pc) return null; const b=st&&st.pistol.ok?st.pistol.model.bounds(null):{min:[0,-0.075,-0.015],max:[0.19,0.052,0.015]}; let r=[1e9,1e9,-1e9,-1e9];
    for(let k=0;k<8;k++){ const p=pc.muzzlePx([k&1?b.max[0]:b.min[0],k&2?b.max[1]:b.min[1],k&4?b.max[2]:b.min[2]]); if(!p) continue; r=[Math.min(r[0],p[0]),Math.min(r[1],p[1]),Math.max(r[2],p[0]),Math.max(r[3],p[1])]; } return r; }
  api.destroy=function(){ if(stage){ stage.removeEventListener('click',onClick); stage.classList.remove('ped-shoot'); } if(overlay) overlay.remove(); if(layer) layer.dispose(); };
  return api;
}
window.MMPedPreview={create};
})();
