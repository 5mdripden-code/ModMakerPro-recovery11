/* ModMaker UI kit 1.24.1: OPTIONAL shooter for the ped preview (gta shooter.glb, scene.extras.modmaker.shooter).
   window.MMShooter.attach(ped, {bridge, caps, calibration}) -> ctl. A no-op unless caps.previewShooter === true, bridge.getPreviewShooter exists
   and returns {ok:true, glb} with modmaker.shooter.muzzleWorldM. When present: the shooter figure is drawn (same GL layer type as the ped)
   and tracers fire from the shooter's muzzle instead of the first-person pistol. Anything missing or failing = today's first-person pistol.
   Frame (TODO-calibrate with gta's real export): shooter.glb is read in the SAME Y-up metre frame as ped.glb (target feet at the origin,
   +Z towards the camera). Optional page-side meta originM [x,y,z] + yawDeg place it when it is not.
   1.24.1 (Jay, 3:55 PM PT: "literally right in front of the target"): SHOOTER DISTANCE. calibration = getAppState().previewCalibration.shooter
   (all optional): {distanceM:10, screenX:0.8, marginFrac:0.03, bodyHalfWidthM:0.35, minCameraClearM:1.5}.
   The GLB's shooter is moved along its own line to the target (target feet, ground plane) so its feet are distanceM from the target, turned to
   face the target, and muzzleWorldM / aimDir are recomputed towards the target's head centre (meta.targetM). If that spot is behind the camera
   or outside the frame (the common case: the GLB puts the shooter between the camera and the target), the shooter is swung round the target,
   same distance, same side, to stand deeper in the scene with his feet centre at screenX of the frame width (0.8 = right side; 0.2 when the
   GLB's shooter is on the left). Recomputed per camera (Near / Mid / Far, stage size); the target and camera never move. distanceM 0/null = the GLB as is.
   1.25.0 VICTIM DISTANCE (Jay, 6:51 PM PT: the shooter and camera stay put, Near / Mid / Far only move the victim farther back): the 'rig' placement
   replaces the swing. The shooter stands distanceM in front of the victim on the aim line (facing it), and the camera is fixed cameraBackM behind his
   feet and shoulderM to his left (over the shoulder; he reads on the right, as before). ctl.rig() hands that camera to preview-sim geometry(), which keeps
   today's Near lens / height / horizon. Everything is computed in the victim's frame, so in CAMERA space the shooter never moves or turns: only the victim
   goes farther back. calibration (all optional): {distanceM:10 (Near), cameraBackM:2.6, shoulderM:1.0, presetsM:{near,mid,far}} + the 1.24.1 keys. */
'use strict';
(function(){
const isV3=v=>Array.isArray(v)&&v.length===3&&v.every(n=>typeof n==='number'&&isFinite(n));
const DEFAULTS={distanceM:10,screenX:0.8,marginFrac:0.03,bodyHalfWidthM:0.35,minCameraClearM:1.5,cameraBackM:2.6,shoulderM:1.0,placement:'rig',aim:'victim'}; // 1.25.0: placement 'rig' (fixed camera + shooter) | 'swing' (1.24.1). 1.7.6: aim 'victim' (the rig camera looks at the victim: preview-rig-aim.js) | 'fixed' (the 1.25.0 camera)
function modelMatrix(o,yawDeg){ const a=(yawDeg||0)*Math.PI/180, c=Math.cos(a), s=Math.sin(a); o=o||[0,0,0];
  return new Float32Array([c,0,-s,0, 0,1,0,0, s,0,c,0, o[0],o[1],o[2],1]); } // column-major: yaw about +Y, then translate
function pt(m,v){ return [m[0]*v[0]+m[4]*v[1]+m[8]*v[2]+m[12], m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13], m[2]*v[0]+m[6]*v[1]+m[10]*v[2]+m[14]]; }
function mul(a,b){ const r=new Float32Array(16); for(let c=0;c<4;c++) for(let i=0;i<4;i++){ let s=0; for(let k=0;k<4;k++) s+=a[k*4+i]*b[c*4+k]; r[c*4+i]=s; } return r; }
const ang=(x,z)=>Math.atan2(x,z); // bearing: 0 = +Z (towards the camera), +90° = +X (screen right)
function cfgOf(over){ const c=Object.assign({},DEFAULTS); if(over&&typeof over==='object') for(const k of Object.keys(DEFAULTS)){ const v=over[k]; if(v===null&&k==='distanceM') c[k]=null; else if(k==='placement'){ if(v==='rig'||v==='swing') c[k]=v; } else if(k==='aim'){ if(v==='victim'||v==='fixed') c[k]=v; } else if(typeof v==='number'&&isFinite(v)) c[k]=v; } return c; }
async function load(bridge,caps,log){
  if(!caps||caps.previewShooter!==true||!bridge||typeof bridge.getPreviewShooter!=='function'){ log.push('shooter: off (caps/call missing)'); return null; }
  let res; try{ res=await bridge.getPreviewShooter(); }catch(e){ log.push('shooter: host threw '+(e&&e.message||e)); return null; }
  if(!res||res.ok!==true||res.glb==null){ log.push('shooter: '+(res&&(res.code||res.reason)||'no result')); return null; }
  let g; try{ g=window.MMGlb.parse(window.MMGlb.decodeBase64(res.glb)); if(!g.meshes.length) throw new Error('no mesh'); }catch(e){ log.push('shooter: glb '+e.message); return null; }
  const meta=Object.assign({},(g.modmaker||{}).shooter||{},(res.modmaker||{}).shooter||{},res.shooter||{});
  if(!isV3(meta.muzzleWorldM)){ log.push('shooter: no muzzleWorldM'); return null; }
  const model=window.MMPedModel.Model(g,{}), play=model.clipOk&&(!meta.clipName||(g.anim&&g.anim.name===meta.clipName));
  const M0=modelMatrix(isV3(meta.originM)?meta.originM:null,meta.yawDeg);
  // GLB placement as sent: feet (bind-pose bounds: centre x/z, lowest y) and facing (aimDir, else the model's +Z) in the target's frame
  let feet=pt(M0,[0,0,0]); try{ const b=model.bounds(null); if(isV3(b.min)&&isV3(b.max)) feet=pt(M0,[(b.min[0]+b.max[0])/2,b.min[1],(b.min[2]+b.max[2])/2]); }catch(e){}
  const head=isV3(meta.targetM)?meta.targetM:[0,(meta.pedHeightM||1.8)*0.94,0], T=[head[0],0,head[2]];
  const fz=isV3(meta.aimDir)&&Math.hypot(meta.aimDir[0],meta.aimDir[2])>1e-3?ang(meta.aimDir[0],meta.aimDir[2]):ang(M0[8],M0[10]);
  const dx=feet[0]-T[0], dz=feet[2]-T[2], r0=Math.hypot(dx,dz);
  return {model,meta,play,M0,M:M0,feet,head,T,face0:fz,r0,b0:r0>1e-3?ang(dx,dz):ang(-Math.sin(fz),-Math.cos(fz)),place:null}; }
function attach(ped,o){ o=o||{}; const log=[], PV=window.MMPedView; let sh=null, layer=null, layerGl=null, fr=null, enabled=true, cfg=cfgOf(o.calibration), placeKey='';
  const ctl={log,active:()=>!!(sh&&enabled),ready:null,setEnabled(on){ enabled=!!on; },defaults:()=>Object.assign({},DEFAULTS)};
  ctl.info=()=>{ if(!sh) return null; place(); const p=sh.place||{};
    return {muzzleWorldM:p.muzzleWorldM||pt(sh.M,sh.meta.muzzleWorldM),aimDir:p.aimDir||sh.meta.aimDir||null,play:sh.play,tris:layer&&layer.info().pedTris||0,
      distanceM:p.distanceM!=null?p.distanceM:sh.r0,glbDistanceM:sh.meta.distanceM!=null?sh.meta.distanceM:sh.r0,glbFeetDistanceM:+sh.r0.toFixed(3),
      bearingDeg:p.b!=null?+(p.b*180/Math.PI).toFixed(2):null,placement:p.mode||'glb',feetM:p.feet||sh.feet,rectPx:p.rect||null,calibration:Object.assign({},cfg),
      camera:camInfo(p),victimM:p.mode==='rig'?cfg.distanceM:null}; };
  // 1.25.0 QA: where the camera is, in the SHOOTER's frame (feet origin, metres; x right, y forward = towards the victim, z up) + the shooter in camera space.
  // With the rig these never change with the victim distance (the proof that the shooter and camera stay put).
  function camInfo(p){ if(!fr||!p||!p.feet) return null; const G=fr.G, F=PV.toSim(p.feet), c=[G.cx||0,-G.dist,G.hc];
    const r=v=>+v.toFixed(4); return {inShooterFrameM:[c[0]-F[0],c[1]-F[1],c[2]-F[2]].map(v=>r(v)+0),f:r(G.f),hc:r(G.hc),tx:r(G.tx),rig:!!G.rig,victimDepthM:r(G.dist),victimCxM:r(G.cx||0)}; }
  ctl.setCalibration=c=>{ cfg=cfgOf(c); placeKey=''; o.onDirty&&o.onDirty(); return ctl.info(); };
  ctl.setDistance=m=>{ m=+m; if(!(m>0)||!isFinite(m)) return ctl.info(); cfg=Object.assign({},cfg,{distanceM:m}); placeKey=''; o.onDirty&&o.onDirty(); return ctl.info(); }; // 1.24.1 slider: live, same placement rule
  ctl.distance=()=>cfg.distanceM;
  const rigOn=()=>!!(sh&&enabled&&cfg.placement==='rig'&&cfg.distanceM>0);
  // 1.25.0: the fixed rig camera for preview-sim geometry(): victim-frame (sim) camera depth distM and sideways cxM; victimM = shooter feet -> victim (head ground point)
  // 1.7.6 (Jay: "the camera/frame is not centred on him"): where the rig stands when its camera looks at the victim (preview-rig-aim.js). null = the 1.25.0 rig (aim 'fixed', or the module is not on the page)
  const rigAim=()=>{ const A=window.MMRigAim; if(!sh||cfg.aim!=='victim'||!A||typeof A.rig!=='function') return null; const r=A.rig({D:cfg.distanceM,T:[sh.T[0],sh.T[2]],cameraBackM:cfg.cameraBackM,shoulderM:cfg.shoulderM,aim:cfg.aim}); return r&&r.aim==='victim'?r:null; };
  ctl.rig=()=>{ if(!rigOn()) return null; const D=cfg.distanceM, A=rigAim(); if(A) return {victimM:D,distM:A.distM,cxM:A.cxM,cameraBackM:cfg.cameraBackM,shoulderM:cfg.shoulderM,aim:'victim',bearingRad:A.b};
    return {victimM:D,distM:sh.T[2]+D+cfg.cameraBackM,cxM:sh.T[0]-cfg.shoulderM,cameraBackM:cfg.cameraBackM,shoulderM:cfg.shoulderM,aim:'fixed'}; };
  if(!ped) return ctl;
  ctl.reload=()=>{ ctl.ready=load(o.bridge,o.caps,log).then(s=>{ sh=s; placeKey=''; if(layer) layer.setPed(sh?sh.model:null); o.onDirty&&o.onDirty(); return ctl.info(); }).catch(e=>{ log.push('shooter: '+e.message); sh=null; return null; }); return ctl.ready; };
  ctl.reload();
  const frame0=ped.frame; ped.frame=function(f){ fr=f; return frame0.apply(ped,arguments); };
  const cam=()=>fr?PV.camera(fr.G,fr.cw,fr.ch):null;
  // shooter transform for a bearing b (radians, round the target): feet at T + D*(sin b, 0, cos b), facing the target
  function matFor(b,D){ const F=[sh.T[0]+D*Math.sin(b),0,sh.T[2]+D*Math.cos(b)], yaw=(b+Math.PI)-sh.face0; // face0 -> towards the target
    const c=Math.cos(yaw), s=Math.sin(yaw), R=new Float32Array([c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]);
    const toO=new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, -sh.feet[0],-sh.feet[1],-sh.feet[2],1]), toF=new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, F[0],F[1],F[2],1]);
    return {M:mul(toF,mul(R,mul(toO,sh.M0))),F}; }
  function rectFor(C,F){ const h=(sh.meta.pedHeightM||1.8), w=cfg.bodyHalfWidthM; let r=[1e9,1e9,-1e9,-1e9], minD=1e9;
    for(const dx of [-w,w]) for(const dz of [-w,w]) for(const y of [0,h]){ const p=C.project(PV.toSim([F[0]+dx,y,F[2]+dz])); if(!p) return null; minD=Math.min(minD,p[2]); r=[Math.min(r[0],p[0]),Math.min(r[1],p[1]),Math.max(r[2],p[0]),Math.max(r[3],p[1])]; }
    return {r,minD}; }
  function fits(R){ const m=cfg.marginFrac*fr.cw; return !!R&&R.minD>=cfg.minCameraClearM&&R.r[0]>=m&&R.r[2]<=fr.cw-m; }
  function place(){ if(!sh||!fr) return; const G=fr.G, key=[G.dist,G.f,G.tx,G.hc,G.hz,G.V.x,G.V.y,G.V.w,fr.cw,fr.ch,JSON.stringify(cfg)].join('|'); if(key===placeKey) return; placeKey=key;
    const D=cfg.distanceM; if(!(D>0)){ sh.M=sh.M0; sh.place={mode:'glb',distanceM:sh.r0}; finish(); return; }
    const C=cam(); let b=sh.b0, P, R, mode='aim-line';
    if(cfg.placement==='rig'){ const A=rigAim(); b=A?A.b:0; P=matFor(b,D); R=rectFor(C,P.F); mode='rig'; } // 1.25.0: straight in front of the victim (towards the rig camera), facing it. 1.7.6 aim 'victim': shoulderM beside the camera's line to the victim, still D away and facing him
    else { P=matFor(b,D); R=rectFor(C,P.F); }
    if(cfg.placement!=='rig'&&!fits(R)){ // swing round the target on the GLB's side: phi 0 = straight behind the target (b = 180°), growing towards the camera side
      const side=Math.sin(sh.b0)<-1e-6?-1:1, bOf=phi=>side>0?Math.PI-phi:phi-Math.PI, cx=phi=>{ const q=rectFor(C,matFor(bOf(phi),D).F); return q&&q.minD>=cfg.minCameraClearM?(q.r[0]+q.r[2])/2:null; };
      const want=(side>0?cfg.screenX:1-cfg.screenX)*fr.cw; let hi=0; for(let d=1;d<=179;d++){ const phi=d*Math.PI/180, x=cx(phi); if(x==null||(side>0?x>=want:x<=want)){ hi=phi; break; } hi=phi; }
      let lo=0; for(let i=0;i<30;i++){ const mid=(lo+hi)/2, x=cx(mid); if(x!=null&&(side>0?x<want:x>want)) lo=mid; else hi=mid; }
      b=bOf(lo); P=matFor(b,D); R=rectFor(C,P.F); mode='swung'; }
    sh.M=P.M; sh.place={mode,b,distanceM:+Math.hypot(P.F[0]-sh.T[0],P.F[2]-sh.T[2]).toFixed(3),feet:P.F.map(v=>+v.toFixed(3)),rect:R?R.r.map(v=>+v.toFixed(1)):null}; finish(); }
  function finish(){ const m=pt(sh.M,sh.meta.muzzleWorldM), d=[sh.head[0]-m[0],sh.head[1]-m[1],sh.head[2]-m[2]], l=Math.hypot(...d)||1;
    sh.place.muzzleWorldM=m.map(v=>+v.toFixed(4)); sh.place.aimDir=d.map(v=>+(v/l).toFixed(4)); }
  ctl.muzzlePx=()=>{ if(!ctl.active()||!fr) return null; place(); const p=cam().project(PV.toSim(sh.place.muzzleWorldM)); return p?[p[0],p[1]]:null; };
  function ensure(gl){ if(layer&&layerGl===gl) return layer; try{ layer=window.MMPedGL.Layer(gl); layerGl=gl; layer.setPed(sh?sh.model:null); }catch(e){ log.push('shooter gl: '+e.message); layer=null; } return layer; }
  ctl.draw=(gl,tg)=>{ if(!ctl.active()||!fr) return; place(); const L=ensure(gl); if(!L) return; const t=Math.max(0,fr.t||0);
    L.pose(sh.play?Math.min(t,sh.model.duration||0):null); L.drawPed(tg,window.MMGlb.M.mul(cam().viewProj,sh.M),{noShadow:false}); };
  return ctl; }
window.MMShooter={attach,modelMatrix,DEFAULTS};
})();
