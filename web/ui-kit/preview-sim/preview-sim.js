/* ModMaker preview sim: GLUE. window.ModMakerSimPreview(opts) has the same API as window.ModMakerPreview (preview-scene.js):
   start, stop, dirty, set(name,value), replay, state, setCalibration, calibration, plus debug() and frameAt(t).
   It draws into a <canvas class="pv-sim"> laid over #preview-stage and reports frames as onFrame(null, meta).
   The ped and city are the drawn scene from preview-scene.js (same PREVIEW_CALIBRATION camera, effects switched off),
   rasterised as the background; the particles are re-simulated from the resolved rules (engine values) in metres and
   projected with a camera that puts 1 m at the ped = the drawn scene's metres, so the scale matches the clip calibration.
   opts: {getParams, getSign, onFrame, label, freeze, hit, calibration, bridge, stage, dev}
   Rules: bridge.getPreviewRules(params) when the host has it, else MMSimRules.resolve(params) (same maths).
   Textures: bridge.getPreviewTextures() (from the buyer's game, runtime only) -> lookalikes -> placeholders. */
'use strict';
(function(){
const DUR=2.0;
// A Firework's burst goes off after its rise, so its hit runs longer (MMSimRules.hitSeconds).
function hitDur(P){ const R=window.MMSimRules; try{ return R&&R.hitSeconds?R.hitSeconds(P||{}):DUR; }catch(e){ return DUR; } }
// 1.8.8: one loop is as long as its motion. LEN: a short breath after the last piece (tail), never so short that a flash strobes (min), and a
// design that hangs in the air much longer (confetti: 12 s) stops at max; the page then says how long the game keeps it (gameEnd).
// A 3D model with a hover movement (whole) is played to its end, which belongs to it. Firework and Lightning keep their own timing. need = what the figure's fall takes (ped-preview.js loopNeed).
const LEN={min:1.2,max:4,tail:0.1};
function hitPlan(P, res, need){ const base=hitDur(P), preset=(P||{})['motion-preset'], S=window.MMSim;
  if(!res||!S||!S.restEnd||ownModel2(P)||preset==='firework'||preset==='lightning') return {D:base,gameEnd:null,falls:false};
  const E=S.restEnd(res); if(!(E.end>0)) return {D:base,gameEnd:null,falls:false};
  const most=Math.max(LEN.max,...res.rules.map(r=>r&&r.whole?S.ruleEnd(r)+LEN.tail:0));
  const D=Math.max(LEN.min,+need||0,Math.min(most,Math.round((E.end+LEN.tail)*10)/10));
  return {D,gameEnd:res.realFx&&E.end>D+LEN.tail?Math.round(E.end*10)/10:null,falls:E.falls}; }
function skyNeed(P){ const R=window.MMSimRules; try{ return R&&R.skyNeed?R.skyNeed(P||{}):0; }catch(e){ return 0; } }
const SIM_CALIBRATION={ // TODO-calibrate (spec sec. 8/9): emissive -> screen, lit smoke, bloom. Dev panel (?dev=1) tunes them live.
  exposure:0.1,         // alpha-blended rules: screen = colour x emissive x exposure (HDR), then soft tonemap. 0.1 fitted by eye to the reference clip (smoke stays saturated yellow, not white)
  exposureAdd:2.6,      // (launch calibration 2026-10-22: 2.0 -> 2.6 so the glitter orbs read like the clip)
  spill:0.55,           // sparks: over-bright channels spill into white (per particle; the final tonemap uses 0.4 x this for everything): hot green sparks read yellow-white like the clip. TODO-calibrate
  smokeAlpha:1.0,       // smoke + smoke_big alpha x this (JS mirror only; real-fx rules use engineAlpha, hook 11). smoke-v16:S6;: 0.5 -> 1.0 with the base-rules smoke retune, fitted to the measured on-screen smoke area
  smokeExposure:0.7,    // smoke emissive x this on top of exposure (clip smoke is pale yellow, not blown out). TODO-calibrate
  sparkVisibleS:0.2,    // sparks fade out by ~0.2 s after birth as in the clip (engine life is 0.8-1.2 s; the in-game cause is unknown: soft/near clip or lighting). TODO-calibrate
  sparkExposure:2.5,
  sparkClip:1.4,        // sparks colour clipped per channel at this HDR value before blending (see clipCol). TODO-calibrate    // sparks emissive x this: in game emissive 24-36 saturates every channel, so green (0.34,1,0) reads yellow (clip). TODO-calibrate
  sparkStretch:0.3,     // tblrVelScalar stretch x this (clip streaks ~1.5-2 m, not 3+ m). TODO-calibrate
  lodScale:0.4,         // LOD evolution x this: clip sign ~1 m wide at ~18 m (engine maths gives ~1.2 m visible). TODO-calibrate
  emptyFrames:6,        // nothing-drawn fallback: this many consecutive black probes while particles exist -> drawn 2D preview
                        // exposureAdd = additive rules (flash, glitter, sparks): same, own factor (glitter orbs read saturated in the clip)
  userArt:0.85,        // sign + Particle PNGs. Was 1.25, about 1.5-2x brighter than light art in game. 0.85 is the game-look guess; one in-game shot should confirm it.
  minPx:0.75,           // sub-pixel sprites keep this half-width (px); brightness falls with sqrt(coverage). Sparks are ~1 cm wide
  sparkMinPx:1.1,       // 1.8.4 (Jay: "sparks are hard to see on the sim"): a stock spark keeps at least this half-width (px)
  sparkTexMinPx:2.2,    // 1.8.4: a texture-library spark (the export's wider ribbon) keeps at least this half-width (px), so the look reads
  sparkMinCov:0.85,     // 1.8.4: a sub-pixel spark's brightness never falls under this share (the sqrt(coverage) dim made them vanish)
  litAmbient:0.35,      // soft lit glow (smoke) and additive lit sprites: colour x this on top of emissive x exposure
  litAlbedo:1,          // hard-lit alpha sprites (confetti, marbles): the authored RGB is the surface colour. Day light, not the 0.35 night ambient
  bloom:0.6, bloomThreshold:1.0, knee:0.8,
  bloodSizeScale:0.15,  // host/engine blood only (the neutral fallback is authored in metres). TODO-calibrate (biggest blood unknown): stock stab blood whd x sizeScalar reads 3-24 m as metres; bloodfx.dat calls it with a size evo/scale we do not have. 0.15 = by eye
  distanceM:null        // camera->effect distance override for the LOD evolution (sign far-grow 10..70 m); null = Near/Mid/Far camera
};
const W=904,H=700,hx=402,hy=206,FEET_X=392,FEET_Y=612,HEAD_TOP=hy-38,PED_H=FEET_Y-HEAD_TOP,HORIZON=470; // = preview-scene.js drawn scene
function viewBox(stageW,aspect){ const a=aspect>0?aspect:W/H, w=a>=W/H?W:H*a, h=a>=W/H?W/a:H; return {x:(W-w)/2,y:(H-h)/2,w,h}; }
/* 1.25.0 VICTIM DISTANCE (6:51 PM PT): rig = {distM, cxM, victimM} from MMShooter.rig() when the optional shooter is on. The camera is then
   TODAY'S NEAR CAMERA (same lens f, height hc, horizon and principal column tx), fixed over the shooter's shoulder; only the victim moves:
   dist = camera -> victim depth, cx = camera sideways offset, victimM = the real shooter -> victim distance (also the LOD / far-grow distance). */
/* 1.25.0 victim distance: RIG_NEXT = a one-shot fixed rig for the NEXT geometry() call (set by the frame loop just before it). The ped hook lines
   stay verbatim (qa-realfx / qa-ped check them), so the rig is handed over here instead of as a new argument. */
let RIG_NEXT=null;
/* 1.2.0 Firework: SKY_NEXT = metres above the hit the NEXT geometry() call keeps in frame (the burst), handed over like RIG_NEXT.
   The camera backs off from the chosen distance only as far as that needs (preview-scene.js skyDist is the same maths). */
let SKY_NEXT=0;
function skyDist(CAL,V,d,need,UPM,hitZ){ if(!(need>0)) return d; const cam=CAL.camera, dMid=cam.distanceM.mid;
  const top=x=>{ const place=window.MMPreviewCamera&&MMPreviewCamera.place(CAL,V,x);
    const m2v=place?place.cs*UPM:cam.pedScreenFractionAtMid*dMid/x*V.h/PED_H*UPM;
    const ty=place?place.ty:Math.min(HORIZON+cam.feetBelowHorizonAtMid*V.h*dMid/x, V.y+V.h*(1-cam.minFeetMargin)); return (ty-V.y)/m2v; };
  for(let i=0;i<60&&d<150&&top(d)<hitZ+need;i++) d*=1.08; return d; }
/* 1.8.9 a 3D shape hovering above the head: FIT_NEXT = {back (m), look (viewBox units)} for the NEXT geometry() call, handed over like
   RIG_NEXT. back: that much farther than the chosen camera. look: the picture that much lower, never past the feet rule, only where
   the ground is drawn for this camera (the 3D scene). hoverGeometry() works both out; for everything else they are 0. */
const NOFIT={back:0,look:0}; let FIT_NEXT=NOFIT;
function geometry(CAL,distance,aspect,ped){ const PS=ped&&ped.scale?ped.scale():null; // ped preview hook 2 // mirrors frameSVG() camera maths in preview-scene.js
  const need=SKY_NEXT; SKY_NEXT=0; const fit=FIT_NEXT; FIT_NEXT=NOFIT;
  { const rig=RIG_NEXT; RIG_NEXT=null; if(rig&&rig.distM>0){ const camApi=window.MMPreviewCamera; if(camApi) camApi.stock=true;
    let g; try{ g=geometry(CAL,'near',aspect,ped); } finally { if(camApi) camApi.stock=false; }
    const dist=rig.distM+fit.back, m2v=g.f/dist;
    const gr=Object.assign(g,{dist,cx:rig.cxM||0,m2v,cs:m2v/g.UPM,victimM:rig.victimM,rig:true});
    const aimed=window.MMRigAim&&typeof MMRigAim.apply==='function'?MMRigAim.apply(gr,CAL,rig,ped):gr;
    if(fit.look>0&&aimed.aim==='xy'){ const by=Math.max(0,Math.min(fit.look,lowRoom(aimed))); aimed.hz+=by; aimed.ty+=by; } return aimed; } } // 1.7.6: the rig camera looks at the victim (preview-rig-aim.js: the middle column, and in the 3D scene the middle row + the feet rule)
  const U0=PED_H/(PS?PS.calibration.ped.heightM:CAL.ped.heightM);
  const V=viewBox(0,aspect), cam=CAL.camera, dMid=cam.distanceM.mid, named=cam.distanceM[distance], metres=+distance, camApi=window.MMPreviewCamera;
  const d0=camApi&&camApi.dist?camApi.dist(CAL,distance):(named!=null?named:(isFinite(metres)&&metres>0?metres:dMid)); // 3D scene: Near 3.5 / Mid 5.5 / Far 9 / Very far 14 or metres
  const dist=skyDist(CAL,V,d0,need,U0,PS?PS.hitM[2]:(FEET_Y-hy)/U0)+fit.back;
  const place=window.MMPreviewCamera&&MMPreviewCamera.place(CAL,V,dist,fit.look);
  const frac=cam.pedScreenFractionAtMid*dMid/dist, cs=place?place.cs:frac*V.h/PED_H, tx=place?place.tx:V.x+cam.pedX*V.w;
  const ty=place?place.ty:Math.min(HORIZON+cam.feetBelowHorizonAtMid*V.h*dMid/dist, V.y+V.h*(1-cam.minFeetMargin));
  // hz = the horizon row. Classic: the drawn scene's 470. 3D scene: the pinhole camera's own horizon (it moves with the dolly and the lens shift).
  const hz=place&&place.hz!=null?place.hz:HORIZON, scene3d=!!(place&&place.scene3d);
  const UPM=PED_H/(PS?PS.calibration.ped.heightM:CAL.ped.heightM), m2v=cs*UPM, f=m2v*dist, hc=(ty-hz)/m2v;
  const hit=PS?PS.hitM.slice():[(hx-FEET_X)/UPM,0,(FEET_Y-hy)/UPM]; // effect origin = drawn head centre (m from the feet)
  return {V,dist,cs,tx,ty,UPM,m2v,f,hc,hit,cx:0,hz,scene3d};
}
// viewBox units between the shadow under the victim and the row the feet rule keeps it above (preview-rig-aim.js frame)
function lowRoom(G){ const A=window.MMRigAim, api=window.MMPreviewCamera, k=api&&api.stageH>0?api.stageH/G.V.h:0; return A&&k?G.V.y+G.V.h-A.feetClear(api.stageH)/k-(G.hz+G.f*G.hc/Math.max(0.2,G.dist-A.contactRz())):0; }
/* The camera for a hovering shape (owner, 24 Dec: a 150 cm skull must not be cut off at the top). reach = rows of [m above the hit, m out
   from its axis] (marble3d-sim.js) and for a movement [.., m towards the camera, 1 = it falls to the ground] (nametag3d-sim.js), or null. The whole turning shape stays HOVER_TOP_PX under the top edge (below the preview's
   buttons) and 4 % off the sides, and the victim keeps his feet rule. If it fits, this is the chosen camera, untouched. Else
   the picture moves down first, and only when that is not enough the camera moves back, by the least that fits: both grow smoothly
   with the size. o = {distance, aspect, ped, rig, need (skyNeed)} -> {G, fit}. */
const HOVER_TOP_PX=90, HOVER_TOP_SHARE=0.14, HOVER_SIDE=0.04, HOVER_LOW=0.02;
const hoverReach=res=>{ const all=((res&&res.rules)||[]).filter(x=>x&&x.reach&&x.reach.length&&!x.disabled).map(x=>x.reach); return all.length>1?[].concat(...all):all[0]||null; };
function hoverGeometry(CAL,o,reach){
  const at=(back,look)=>{ FIT_NEXT=back||look?{back,look}:NOFIT; RIG_NEXT=o.rig||null; SKY_NEXT=o.need||0; return geometry(CAL,o.rig&&o.rig.distM>0?'near':o.distance,o.aspect,o.ped); };
  const G0=at(0,0); if(!reach) return {G:G0,fit:NOFIT};
  const css=(window.MMPreviewCamera&&MMPreviewCamera.stageH)||G0.V.h, head=Math.min(HOVER_TOP_PX,HOVER_TOP_SHARE*css)*G0.V.h/css;
  const high=G=>{ let y=1e9; for(const [z,r,near=r] of reach){ const Z=G.hit[2]+z-G.hc, d=G.dist+G.hit[1]; y=Math.min(y,G.hz-G.f*Z/Math.max(0.2,Z>0?d-near:d+r)); } return G.V.y+head-y; };   // > 0: that much too high
  const wide=G=>{ let w=0; const d=G.dist+G.hit[1]; for(const [,r] of reach) w=Math.max(w,d>r+0.2?r/Math.sqrt(d*d-r*r):1e6);
    const mid=G.tx+G.f*(G.hit[0]-(G.cx||0))/d-G.V.x; return Math.max(G.f*w-mid,mid+G.f*w-G.V.w)+HOVER_SIDE*G.V.w; };   // > 0: out at a side
  const falls=reach.filter(q=>q[3]), low=G=>{ let y=-1e9; const d=G.dist+G.hit[1]; for(const [z,r,near] of falls){ const Z=Math.max(0,G.hit[2]+z)-G.hc; y=Math.max(y,G.hz-G.f*Z/Math.max(0.2,Z<0?d-near:d+r)); } return y-G.V.y-(1-HOVER_LOW)*G.V.h; };   // > 0: on the ground, out at the bottom
  if(high(G0)<=0&&wide(G0)<=0&&low(G0)<=0) return {G:G0,fit:NOFIT};
  const down=back=>Math.max(0,high(at(back,0))), fits=back=>{ const G=at(back,1e6); return high(G)<=1e-6&&wide(G)<=0&&(!falls.length||low(at(back,down(back)))<=0); }; let back=0;
  if(!fits(0)){ let lo=0, hi=1; while(hi<256&&!fits(hi)){ lo=hi; hi*=2; } for(let i=0;i<26;i++){ const m=(lo+hi)/2; if(fits(m)) hi=m; else lo=m; } back=hi; }
  const look=down(back), G=at(back,look); G.lodM=G.dist-back; return {G,fit:{back,look}}; }
/* One camera at a chosen v2 fill. The effects camera uses the default fill. The tracer
   call passes the ad44529 fill so the streak and the puff stay where they were. */
function geometryAt(CAL, distance, aspect, ped, fill){
  const api=window.MMPreviewCamera, prev=api?api.fill:0;
  if(api) api.fill=fill;
  try{ return geometry(CAL, distance, aspect, ped); }
  finally{ if(api) api.fill=prev; }
}
const cl=(x,a,b)=>Math.max(a,Math.min(b,x));
/* Logo motion (engine param sign-motion, gta's final ids): rise|float|zoom-pop|punch|spin|spin-in|wobble|shake|pulse|tumble|shrink-out|glow-flicker|expand.
   Same curves as the drawn preview's logoMotion() (preview-scene.js), applied to the engine sign particle; 'float' = the drawn 'float-high'.
   No engine maths on the box for these: approximation. TODO-calibrate all, especially the rotations (spin, spin-in, wobble, shake, tumble). */
/* sign-spin (gta FINAL, tested): flat|turntable|flip, default flat; applies only when sign-motion is spin, spin-in or tumble;
   turntable/flip only with spin (otherwise flat). sign-spin-speed deg/s 30-1440, default 360, max 390 for turntable/flip. Returns null = no spin override. */
const SIGN_SPIN_MOTIONS=['spin','spin-in','tumble'];
function streakHeading(dx,dy,angleDeg,on){ if(!on||!isFinite(angleDeg)||Math.abs(angleDeg)<1e-6) return [dx,dy];
  const ang=angleDeg*Math.PI/180, ca=Math.cos(ang), sa=Math.sin(ang); return [dx*ca-dy*sa, dx*sa+dy*ca]; }
function signSpin(P){ const m=P['sign-motion']||P['sign.motion']||P.sign_motion; if(!SIGN_SPIN_MOTIONS.includes(m)) return null;
  const g=k=>P['sign-'+k]!=null?P['sign-'+k]:P['sign_'+k.replace(/-/g,'_')];
  let axis=['flat','turntable','flip'].includes(g('spin'))?g('spin'):'flat'; if(axis!=='flat'&&m!=='spin') axis='flat';
  const raw=+g('spin-speed'), speed=Math.max(30,Math.min(axis==='flat'?1440:390,isFinite(raw)&&raw>0?raw:360));
  return {motion:m,axis,speed}; }
/* 1.8.4 (Jay: "sparks are hard to see on the sim"): the stock spark is a 2.5-5 cm hairline, under a pixel at the kill
   camera, and the sub-pixel rule dimmed it by sqrt(coverage) on top: it all but vanished. A spark now keeps a clean
   minimum half-width (wider for a texture-library look, so its picture reads on the ribbon) and most of its brightness. */
function sparkFit(hw,cov,textured,cal){ cal=cal||{}; const mp=textured?(cal.sparkTexMinPx>0?cal.sparkTexMinPx:2.2):(cal.sparkMinPx>0?cal.sparkMinPx:1.1);
  const floor=cal.sparkMinCov>0?cal.sparkMinCov:0.85;
  return {hw:Math.max(hw,mp),cov:Math.max(Math.min(1,cov),Math.min(1,floor))}; }
function clipCol(c,m){ return m>0?c.map(v=>Math.min(v,m)):c; } // per-channel clip of the sprite colour before blending (in game hot sparks clip per channel: green-hot (0.34,1,0) x30 -> yellow). TODO-calibrate
function hueHeld(rgb){ const m=Math.max(rgb[0],rgb[1],rgb[2]); if(!(m>1.15)) return rgb; const k=1.15/m; return rgb.map(v=>v*k); } // kept for the hue test. Sparks on screen use clipCol at 1: emissive drives every channel over 1 to white, which is what a red ramp does in game.
function spillCol(c,k){ const m=Math.max(c[0],c[1],c[2]); if(!(k>0)||m<=1) return c; const w=(m-1)*k; return [c[0]+w,c[1]+w,c[2]+w]; } // per-particle highlight spill (before blending, so thin sparks turn yellow-white too). TODO-calibrate
function spinSquash(deg){ return Math.max(0.02,Math.abs(Math.cos(deg*Math.PI/180))); } // turntable/flip fake: width/height scale 1 -> ~0 -> 1 every 180 deg, never negative (no mirrored back). TODO-calibrate
/* 13 killfx presets (--sign-motion) + the 15 host tag moves (tag-move, host_motion.TAG_MOVES). */
const SIGN_MOTIONS=['rise','float','zoom-pop','punch','spin','spin-in','wobble','shake','pulse','tumble','shrink-out','glow-flicker','expand'];
const TAG_MOVE_IDS=['sway','heartbeat','jelly','grow','hang','tilt','slam','snap','pendulum','spring','glitch','twirl','unfold','tada','popout','popin','hover','suck','jukeflip','rocket','blink','windup'];
/* FLASH-2 / TAGMOVE (1.7.4): the sim draws the name tag from the export's own keys. resolve.js bakes the killfx
   sign-motion keys (SIGN_MOTION_KEYS) and the host tag-move keys (applyTagMove) on the JS rules, the host's preview
   rules come keyed from killfx (preview_engine passes --sign-motion), and real-fx rules are the export. Such a rule has
   signMotionBaked and this overlay is skipped. signMotion() is the fallback for a sign rule without those keys: it
   reads the same key tables (window.MMSimRules), so even the fallback follows the export (no separate approximation).
   Size cases return the factor over the template's sp_sign size keys; glow comes from the emissive keys over the
   template baseline 2 (the sign shading in frame() is emissive / 2). Spin speed = sign-spin-speed (default 360 deg/s,
   killfx sm_tps), not the 240 deg/s this function had: that number came from the drawn 2D preview (preview-scene.js
   logoMotion), written before killfx's spin preset existed. */
const SIGN_TEMPLATE_SIZE=[[0,0.575],[0.05,1.15],[0.1,1.035],[0.78,1.081],[1,1.242]];
function signMotion(id,prog,age,P){
  P=P||{}; prog=cl(+prog||0,0,1); age=Math.max(0,+age||0);
  const R=window.MMSimRules||{}, K=Object.assign({},(R.SIGN_MOTION_KEYS||{})[id],(R.SIGN_LONGER||{})[id]), life=prog>1e-3?age/prog:1.6;
  const eo=x=>1-Math.pow(1-cl(x,0,1),2), m={id,rise:eo(prog),sc:1,sxs:1,rot:0,dx:0,op:1,glow:0};
  const at=(ks,t)=>R.keyAt?R.keyAt(ks,t):ks[0][1], spun=ks=>R.rateAngle?R.rateAngle(ks,prog,life):0;
  const sizeK=()=>K.size?at(K.size,prog)/Math.max(1e-3,at(SIGN_TEMPLATE_SIZE,prog)):1;
  const glowK=()=>K.emis?Math.max(0,at(K.emis,prog)/2-1):0;
  const sp=R.signSpinScale?R.signSpinScale(P,id):1, S=k=>R.tagSlider?R.tagSlider(P,k):0;
  switch(id==='float-high'?'float':id){
    case 'float': m.rise=2.1*(1-Math.pow(1-prog,1.4)); break;                                   // killfx: speed x0.7, damp 3 (a level hover)
    case 'zoom-pop': m.sc=sizeK(); break;
    case 'punch': m.sc=sizeK(); m.glow=glowK(); break;                                           // emissive 14 at birth: a flash by design
    case 'spin': m.rot=age*360*sp; break;                                                        // killfx rate 360 x sign-spin-speed/360
    case 'spin-in': m.rot=(K.init?K.init[0]*sp:0)+(K.rate?spun(K.rate)*sp:0); break;             // -324 + 1440->0 deg/s over 25 % of life
    case 'wobble': m.rot=K.rate?spun(K.rate):0; break;
    case 'shake': m.rot=K.rate?spun(K.rate):0; break;
    case 'pulse': m.sc=sizeK(); break;
    case 'tumble': m.rot=30*sp*age; break;                                                      // killfx: start -180..180, -30..30 deg/s (no squash)
    case 'shrink-out': m.sc=sizeK(); break;
    case 'glow-flicker': m.glow=glowK(); break;
    case 'expand': m.sc=sizeK(); m.op=K.alpha?at(K.alpha,prog):1; m.glow=glowK(); break;         // emissive 4 at birth (killfx.py SIGN_MOTION expand)
    case 'sway': { const ks=R.tagSway?R.tagSway(S('tag-sway-angle'),S('tag-sway-speed'),life):[[0,0]]; m.rot=spun(ks); break; }
    case 'heartbeat': { const pts=R.tagBeats?R.tagBeats(S('tag-beat-count'),S('tag-beat-size')):[[0,1]]; m.sc=at(pts,prog); break; }
    case 'jelly': { const pair=R.tagJelly?R.tagJelly(S('tag-jelly-squash'),S('tag-jelly-wobbles')):[[[0,1]],[[0,1]]];
      const w=at(pair[0],prog), h=at(pair[1],prog); m.sc=h; m.sxs=w/Math.max(0.05,h); break; }
    case 'grow': { const a=S('tag-grow-start')/100, b=S('tag-grow-end')/100; m.sc=a+(b-a)*prog; break; }
    case 'hang': m.rise=eo(prog/Math.max(1,S('tag-hang-time')/100)); break;                    // the export only lengthens the life (x hang time)
    case 'tilt': m.rot=S('tag-tilt-angle')+S('tag-tilt-turn')*age; break;
    // 1.8.2: the same factor / rate tables resolve.js writes as keys (host_motion.tag_slam / tag_spring / tag_snap / tag_pendulum)
    case 'slam': case 'spring': { const pair=id==='slam'?(R.tagSlam?R.tagSlam(S('tag-slam-size'),S('tag-slam-squash')):null):(R.tagSpring?R.tagSpring(S('tag-spring-stretch')):null);
      if(!pair) break; const end=pair[0][pair[0].length-1][0], w=prog<=end?at(pair[0],prog):1, h=prog<=end?at(pair[1],prog):1; m.sc=h; m.sxs=w/Math.max(0.05,h); break; }
    case 'snap': { const r=R.tagSnap?R.tagSnap(S('tag-snap-angle'),S('tag-snap-overshoot'),life):null; if(r) m.rot=r[0]+spun(r[1]); break; }
    case 'pendulum': { const ks=R.tagPendulum?R.tagPendulum(S('tag-pend-angle'),S('tag-pend-keep'),life):null; if(ks) m.rot=spun(ks); break; }
    // 1.8.4: host_motion.tag_glitch / tag_unfold / tag_popout (size factors), tag_twirl (rate lobes), tag_tada (both)
    case 'glitch': case 'unfold': { const pair=id==='glitch'?(R.tagGlitch?R.tagGlitch(S('tag-glitch-amount'),S('tag-glitch-count')):null):(R.tagUnfold?R.tagUnfold(S('tag-unfold-time'),S('tag-unfold-overshoot')):null);
      if(!pair) break; const w=at(pair[0],prog), h=at(pair[1],prog); m.sc=h; m.sxs=w/Math.max(0.05,h); break; }
    case 'popout': { const pts=R.tagPopout?R.tagPopout(S('tag-popout-size'),S('tag-popout-at')):null; if(pts) m.sc=at(pts,prog); break; }
    case 'twirl': { const ks=R.tagTwirl?R.tagTwirl(S('tag-twirl-turns'),S('tag-twirl-windup'),life):null; if(ks) m.rot=spun(ks); break; }
    case 'tada': { const r=R.tagTada?R.tagTada(S('tag-tada-size'),S('tag-tada-angle'),life):null; if(r){ m.sc=at(r[0],prog); m.rot=spun(r[1]); } break; }
    case 'popin': case 'hover': case 'suck': case 'jukeflip': case 'rocket': case 'blink': case 'windup': { const t=((((window.MM_CONTROL_MAP||{}).flights||{}).tags)||{})[id]; if(!t) break;   // 1.8.6 flight.TAGS
      const w=at(t.size.map(r=>[r[0],r[1]]),prog), h=at(t.size.map(r=>[r[0],r[2]]),prog); m.sc=h; m.sxs=w/Math.max(0.05,h); break; }
    default: m.id='rise';
  }
  return m;
}
// 1.2.5 test1: module level (pure) so the step-switch fuzz can read what the sim would draw (ModMakerSimPreview.activeRules)
  // Smoke/Sparks off is absolute in the preview, whoever built the rules (JS mirror or host): never draw an emitter the user switched off.
  const OFF={'smoke-on':['sp_smoke','sp_smoke_big'],'sparks-on':['sp_sparks'],'sign-on':['sp_sign']};
  // Firework model 2 ships its tag pop (the white crest unless a PNG is dropped) in the sp_sign rule, name tag on or off (primary_fx._install_pop).
  const fwPopOwnsSign=P=>!!P&&P['hs-firework']===true&&+P['hs-firework-model']>=2&&!(P['fw-tag-pop']!=null&&P['fw-tag-pop']!==''&&+P['fw-tag-pop']<0.5);
  function enforceOff(P,r){ if(r&&Array.isArray(r.rules)){ const popSign=fwPopOwnsSign(P); for(const k in OFF) if(P[k]===false) r.rules.forEach(x=>{ if(x&&OFF[k].includes(x.id)&&!(popSign&&x.id==='sp_sign')) x.disabled=true; });
    const drop=(key,id)=>{ if(P[key]!=null&&+P[key]<=0) r.rules.forEach(x=>{ if(x&&x.id===id) x.disabled=true; }); };
    const kind=String(P['glitter-kind']||P['glitter-layer']||'');
    drop('wizard-smoke','sp_smoke'); if(P['wizard-smoke']!=null) r.rules.forEach(x=>{ if(x&&x.id==='sp_smoke_big') x.disabled=true; }); else drop('wizard-smoke-big','sp_smoke_big');
    if(window.MMSimRules&&window.MMSimRules.clampSmokeFrames) r.rules.forEach(x=>window.MMSimRules.clampSmokeFrames(x));
    // test4c: the Glitter switch. OFF = no stock glitter anywhere; a PNG hides it unless the switch was turned back ON.
    if(P['glitter-on']===false) r.rules.forEach(x=>{ if(x&&x.id==='sp_glitter') x.disabled=true; });
    if(kind==='png'){ if(P['glitter-on']!==true) r.rules.forEach(x=>{ if(x&&x.id==='sp_glitter') x.disabled=true; }); const amt=P['wizard-burst']!=null?+P['wizard-burst']:(P['glitter-amount']!=null?+P['glitter-amount']:100); if(!(amt>0)) r.rules.forEach(x=>{ if(x&&x.picture) x.disabled=true; }); }
    else drop('wizard-burst','sp_glitter');
    // The firework burst is a child of the shell. It is not the glitter layer the switches above turn off.
    if(P['motion-preset']==='firework'||(window.MMSimOwnModel2&&MMSimOwnModel2(P)&&(P['hs-firework']===true||P['hs-firework']==='true'))) r.rules.forEach(x=>{ if(x&&(x.apex!=null||x.fireworkBurst)) x.disabled=false; }); // model 2 too: Glitter / Particles off must not hide the Firework burst
    // FLASH-1 (1.7.4): Flash 0 from any path is no sp_flash in the export (webbridge.ui_to_params omits it), so an old
    // design with only flash-strength 0 draws no flash either (host rules arrive with the 1 % build value, not disabled).
    drop('wizard-flash','sp_flash'); drop('flash-strength','sp_flash'); drop('wizard-spark','sp_sparks');
    // test4: another effect (EMP, Snow, ... or None) in the smoke slot replaces smoke, so the preview draws no smoke either
    const fx=P['fx-effect']; if(fx&&fx!=='smoke') r.rules.forEach(x=>{ if(x&&(x.id==='sp_smoke'||x.id==='sp_smoke_big')) x.disabled=true; });
    if(P['particles-on']===false) r.rules.forEach(x=>{ if(x&&!x.picture&&(String(x.id||'').indexOf('extra_sprite')===0||x.extra)) x.disabled=true; });
    // 1.2.5 test1: Blood off = "Tracers only": the pack has no kill-effect events, so nothing is drawn on the hit (My picture included)
    if(P['blood-off']===true) r.rules.forEach(x=>{ if(x) x.disabled=true; });
    if(window.MMSimRules){
      r.rules.forEach(x=>{ if(!x||x.id!=='sp_glitter'||kind==='png') return;
        if(window.MMSimRules.applyBurstMotion) window.MMSimRules.applyBurstMotion(x,P); }); } }
    return r; }
  // test4b: without real-fx the picked Effect (Snow, EMP, ...) draws its stand-in look, not an empty smoke slot
  function withFx(P,r,dbg){ if(!r||!Array.isArray(r.rules)||!window.MMSimRules||!window.MMSimRules.fxStandIns) return r;
    // test4c: the stand-in follows the slot (fx-effect), not smoke-on: smoke is OFF whenever an effect is picked
    r.rules=r.rules.filter(x=>!(x&&x.fxStandIn)); { const fx=P['fx-effect']; if(!fx||fx==='smoke'||fx==='none') return r; }
    try{ r.rules=r.rules.concat(window.MMSimRules.fxStandIns(P)); }catch(e){ if(dbg) dbg.errors.push('fx: '+(e&&e.message||e)); } return r; }
/* Screen multiplier for one sprite, before the texture multiply and the tonemap.
   Soft lit smoke keeps emissive x exposure + the night ambient: its emissive is about 10-30, and that
   calibration is what keeps stock smoke yellow instead of white. Hard-lit alpha sprites (IsLit, not soft,
   BlendSet 0: confetti and marbles) have little or no emissive. The old night ambient (0.35) turned white
   confetti grey and pure red (1,0,0) maroon. Those use litAlbedo (1) so the export RGB is the colour drawn.
   Blood stays on the night ambient. Additive rules keep exposureAdd. */
function shadeMul(head, emissive, group, cal){
  head=head||{}; cal=cal||{};
  const blend=(+head.BlendSet||0)===1, lit=head.IsLit?1:0, soft=head.IsSoft?1:0;
  const exposure=blend?(cal.exposureAdd!=null?cal.exposureAdd:2.6):(cal.exposure!=null?cal.exposure:0.1);
  const glow=(+emissive||0)*exposure, night=cal.litAmbient!=null?cal.litAmbient:0.35, day=cal.litAlbedo!=null?cal.litAlbedo:1;
  const albedo=lit&&!soft&&!blend&&group!=='blood'?day:(lit?night:0);
  return glow+albedo;
}
const SMOOTH={on:false,frames:[],marks:[],last:0};
function smoothWant(){ return SMOOTH.on||(typeof location!=='undefined'&&/[?&]smooth=1(?:&|$)/.test(location.search)); }
function smoothMark(kind){ if(!smoothWant()) return; SMOOTH.marks.push({t:(typeof performance!=='undefined'?performance.now():Date.now()),kind:kind||'input',painted:null}); if(SMOOTH.marks.length>240) SMOOTH.marks.shift(); }
function smoothFrame(now){ if(!smoothWant()) return; if(SMOOTH.last){ const dt=now-SMOOTH.last; SMOOTH.frames.push(dt); if(SMOOTH.frames.length>600) SMOOTH.frames.shift(); } SMOOTH.last=now; }
function smoothPaint(now){ if(!smoothWant()) return; SMOOTH.marks.forEach(m=>{ if(m.painted==null) m.painted=now; }); }
function pct(xs,p){ if(!xs.length) return null; const s=xs.slice().sort((a,b)=>a-b); const i=Math.min(s.length-1,Math.max(0,Math.ceil(p*s.length)-1)); return s[i]; }
function smoothSummary(){ const dts=SMOOTH.frames, lags=SMOOTH.marks.filter(m=>m.painted!=null).map(m=>m.painted-m.t);
  return {enabled:smoothWant(),frames:dts.length,medianMs:pct(dts,.5),p95Ms:pct(dts,.95),longFrames:dts.filter(d=>d>20).length,
    inputs:SMOOTH.marks.length,inputMedianMs:pct(lags,.5),inputP95Ms:pct(lags,.95)}; }
// One stage's last output, keyed by the rules object it was given and the params it reads.
// A later frame with the same inputs gets that same object, so the sim can keep its run.
// Draw order of the sim's items: smoke (0) before the tracer line, then decals, then flash, then the Hit Marker, then the sign.
// 1.8.4 (Jay: "hitmarker doesnt show in sim"): the marker sorted with the smoke (0), under the opaque smoke and the white
// flash, which washed it out; it is the crisp top layer of the kill effect, only the name tag draws over it.
function drawLayer(it){ return it.key==='sign'?4:it.rule==='sp_hitmarker'?3.5:it.rule==='sp_flash'?3:it.key==='decal'?2:it.key==='tracer'?1:0; }
window.MMSimDrawLayer=drawLayer;
function memoStage(){
  let seen=false, inn=null, key='', out=null;
  return function(input, keyNow, run){
    if(seen&&input===inn&&keyNow===key) return out;
    seen=true; inn=input; key=keyNow; out=run();
    return out; }; }
function picked(P, keys){
  let s='';
  for(let i=0;i<keys.length;i++){ const v=P?P[keys[i]]:undefined;
    s+=keys[i]+'\0'+(v==null?'':(typeof v==='object'?JSON.stringify(v):String(v)))+'\n'; }
  return s; }
const STAGE_READ={
  marble:[],
  confetti:['hs-confetti-palette','hs-confetti-colour-mode','hs-confetti-shade','hs-confetti-shade2','hs-confetti-shade3'],
  extras:['hs-confetti-mist-size','hs-confetti-mist-duration','hs-confetti-mist-colour','hs-confetti-dots-size','hs-confetti-dots-duration','hs-confetti-dots-colour'],
  pull:['hs-sparks-reverse','hs-smoke-reverse','hs-reverse-ring','hs-reverse-speed'],
  texture:['hs-marbles-lib','hs-confetti-lib','hs-marbles-colour-mode','hs-confetti-colour-mode','hs-marbles-png','hs-confetti-png','hs-marbles-count','hs-marbles-align','hs-confetti-align','hs-marbles-colour','hs-confetti-palette'],
  curves:['hs-marbles-size-morph','hs-confetti-size-morph','hs-sparks-size-morph','hs-smoke-size-morph','hs-smoke-shrink','hs-sparks-align','hs-smoke-align','hs-marbles-align','hs-confetti-align','hs-marbles-spin','hs-confetti-spin','hs-sparks-spin','hs-smoke-spin','hs-marbles-fade','hs-confetti-fade','hs-sparks-fade','hs-smoke-fade',
    'hs-marbles-size-strength','hs-confetti-size-strength','hs-sparks-size-strength','hs-smoke-size-strength','hs-marbles-mixed','hs-confetti-mixed','hs-sparks-mixed','hs-smoke-mixed',
    'hs-marbles-flicker','hs-confetti-flicker','hs-sparks-flicker','hs-smoke-flicker','hs-marbles-fade-in','hs-confetti-fade-in','hs-sparks-fade-in','hs-smoke-fade-in']};
function hostStepsOf(res){ const steps=res&&res.hostSteps; return Array.isArray(steps)?steps:null; }
// bloodfx-fx.js MMBuilderX: the host's Strobe / Reverse dev flags and template support (the export gates on them)
function strobeFlagKey(){ const BX=window.MMBuilderX; if(!BX) return 'none'; const f=BX.flags||{}, s=BX.support||{}; return (f.strobe?'S':'s')+(f.reverse?'R':'r')+(s.sparks===false?'n':'y'); }
// Shapes (hs-spark-shape Starburst, hs-marbles-shape sphere): drawn over whichever rules came, unless the host already did.
function withShape(P,res){ const SA=window.MMShapeArt; if(!SA||typeof SA.paint!=='function') return res;
  if(hostListed(res,'shape-art')&&res.rules&&res.rules.some(r=>r&&r.texture&&(r.texture.key==='shape:star'||r.texture.key==='shape:sphere'))) return res;
  try{ return SA.paint(P,res)||res; }catch(e){ return res; } }
function hostListed(res, name){ const steps=hostStepsOf(res); return !!(steps&&steps.indexOf(name)>=0); }
// No list: the JS mirror still draws its own edits, and an older host answer is left as it was.
// A list that omits the name means the worker did not apply that edit, so the page draws it.
function pageOwns(res, name){
  const steps=hostStepsOf(res);
  if(!steps){ const src=res&&res.source; return src==='js'||src==null||src===''; }
  return steps.indexOf(name)<0; }
function wantEffect(P, name){
  P=P||{};
  if(name==='marbles') return P['hs-marbles']===true||P['hs-marbles']==='true';
  if(name==='confetti') return P['hs-confetti']===true||P['hs-confetti']==='true';
  if(name==='name-tag') return P['sign-on']===true||P['sign-on']==='true';
  return false; }
function hasEffect(res, name){
  const rules=(res&&res.rules)||[];
  const test=name==='marbles'?function(id){ return /^sp_marbles/.test(id); }:name==='confetti'?function(id){ return /^sp_confetti_/.test(id); }:function(id){ return id==='sp_sign'; };
  // A named host step with no drawable rule is not on screen. The tracer is drawn
  // from the page settings, so a missing rule used to leave only the tracer.
  return rules.some(function(r){ return r&&test(String(r.id||''))&&!r.disabled&&ruleDrawn(r); }); }
function ruleDrawn(r){
  if(!r||!r.emitter||!r.particle) return false;
  const pk=r.particle.kfp&&Object.keys(r.particle.kfp).length;
  const ek=(r.emitter.kfp&&Object.keys(r.emitter.kfp).length)||r.emitter.creation||r.emitter.target;
  return !!(pk||ek); }
function ownCount(P, name){
  if(name==='name-tag') return 1;
  const raw=name==='marbles'?P['hs-marbles-count']:name==='confetti'?P['hs-confetti-amount']:null;
  const fallback=name==='marbles'?60:20;
  const n=+raw;
  return raw==null||raw===''||!isFinite(n)||n<=0?fallback:n; }
function fillMissing(P, res){
  if(!res||!Array.isArray(res.rules)||!hostStepsOf(res)) return res;
  const drawn=res.rules.filter(ruleDrawn);
  const donor=drawn.filter(function(r){ return !r.disabled; })[0]||drawn[0]||res.rules.filter(function(r){ return r&&r.emitter&&r.particle; })[0];
  if(!donor) return res;
  const rules=res.rules.slice();
  let added=false;
  ['marbles','confetti','name-tag'].forEach(function(name){
    if(!wantEffect(P, name)||hasEffect(res, name)) return;
    const copy=JSON.parse(JSON.stringify(donor));
    copy.id=name==='marbles'?'sp_marbles':name==='confetti'?'sp_confetti_w':'sp_sign';
    copy.previewFilled=true;
    copy.disabled=false;
    if(name==='name-tag') copy.texture={key:'sign',role:'sign',grid:{cols:1,rows:1}}; // the uploaded picture, or nothing without one (sign-sprite.js), never the donor's own
    // The donor is whatever effect the host still sent. Each stand-in keeps its own burst.
    if(name==='marbles'||name==='confetti'||name==='name-tag'){
      const n=ownCount(P||{}, name);
      copy.emitter=copy.emitter||{};
      copy.emitter.oneShot=1;
      copy.emitter.kfp=copy.emitter.kfp||{};
      copy.emitter.kfp['ptxEmitterRule:m_spawnRateOverTimeKFP']=[[0,n,n,0,0]]; }
    rules.push(copy);
    added=true; });
  return added?Object.assign({}, res, {rules:rules}):res; }
window.MMHostSteps={hostListed:hostListed,pageOwns:pageOwns,fillMissing:fillMissing};
function createFinish(dbg){
  const stage={marble:memoStage(),confetti:memoStage(),extras:memoStage(),pull:memoStage(),tex:memoStage(),strobe:memoStage(),flash:memoStage(),shift:memoStage(),curves:memoStage(),wrap:memoStage(),fill:memoStage(),whole:memoStage()};
  const SHIFT_READ=(window.MMColourShift&&window.MMColourShift.READ)||[];
  const STROBE_READ=(window.MMSimRules&&window.MMSimRules.SPARK_STROBE_READ)||[];
  const READ=['hs-flash-texture','hs-marbles','hs-confetti','sign-on','sparkThrowM','spark-speed','spark-drag'].concat(STAGE_READ.marble,STAGE_READ.confetti,STAGE_READ.extras,STAGE_READ.pull,STAGE_READ.texture,STAGE_READ.curves,SHIFT_READ,STROBE_READ);
  return function finishPreview(P, res){
    const stepKey=(hostStepsOf(res)||[]).join(',');
    const src=String(dbg&&dbg.rulesSource||'');
    // The whole finish is one object. A frame whose rules object and params did not change
    // must not build a new one, or the sim drops its run and pays the frame again.
    // The builder's dev flags (Strobe) arrive from the host after the first frame: part of the key.
    // 1.7.6 t3: the texture-library looks (texlib-*, and whether each look's picture has loaded) are part of the key too,
    // or a picked smoke / glitter look never reached the frame (the stock texture stayed).
    const TXK=window.MMTexlibSim, texKey=TXK&&typeof TXK.sig==='function'?(function(){ try{ return TXK.sig(P); }catch(e){ return ''; } })():'';
    // Blood FX quick wins (preview-sim/quickwins-sim.js, loaded after this file): its keys and picture state join the key
    const QWS=window.MMQuickWinsSim, qwKey=QWS&&typeof QWS.sig==='function'?(function(){ try{ return picked(P, QWS.READ||[])+'|'+QWS.sig(P); }catch(e){ return ''; } })():'';
    // 1.8.2 Colour Mode (preview-sim/colour-modes.js, loaded after this file): its keys join the key too
    const CMS=window.MMColourModes, cmKey=CMS&&typeof CMS.sig==='function'?(function(){ try{ return CMS.sig(P); }catch(e){ return ''; } })():'';
    // 1.8.2 Hit Marker (preview-sim/hitmarker-sim.js, loaded after this file): its keys and picture state join the key
    const HMS=window.MMHitMarkerSim, hmKey=HMS&&typeof HMS.sig==='function'?(function(){ try{ return picked(P, HMS.READ||[])+'|'+HMS.sig(P); }catch(e){ return ''; } })():'';
    const SHS=window.MMShardsSim, shKey=SHS?picked(P, SHS.READ()):'';      // 1.9.3 Shards (preview-sim/shards-sim.js, loaded after this file)
    return stage.whole(res, picked(P, READ)+'|'+stepKey+'|'+src+'|'+strobeFlagKey()+'|'+texKey+'|'+qwKey+'|'+cmKey+'|'+hmKey+'|'+shKey, function(){ return finishBody(P, res, stage, dbg); });
  };
  function finishBody(P, res, stage, dbg){
    res=stage.fill(res, picked(P, ['hs-marbles','hs-confetti','sign-on'])+'|'+(hostStepsOf(res)||[]).join(','), function(){ return fillMissing(P, res); });
    const M=window.MMRealFxModel;
    const real=String(dbg&&dbg.rulesSource||'').startsWith('realfx');
    const steps=hostStepsOf(res);
    if(res&&Array.isArray(res.rules)&&steps) res.rules.hostSteps=steps;
    // An older realfx answer has no list: those recolours already ran inside realfx.
    // A list that omits the name means this hook still has to draw the effect.
    const runHook=function(name){ if(hostListed(res, name)) return false; if(real&&!steps) return false; return true; };
    if(res&&M){
      let rules=res.rules;
      if(M.marblePreview&&runHook('marble-stand-in')) rules=stage.marble(rules, picked(P, STAGE_READ.marble), function(){ return M.marblePreview(rules); });
      if(runHook('confetti-palette')&&M.paintConfetti) rules=stage.confetti(rules, picked(P, STAGE_READ.confetti), function(){ return M.paintConfetti(rules, P); });
      if(runHook('confetti-extras')&&M.paintExtras) rules=stage.extras(rules, picked(P, STAGE_READ.extras), function(){ return M.paintExtras(rules, P); });
      if(runHook('pull-in')&&M.applyPullIn) rules=stage.pull(rules, picked(P, STAGE_READ.pull), function(){ return M.applyPullIn(rules, P); });
      res=rules===res.rules?res:stage.wrap(rules, (real?'1':'0')+'|'+(steps?steps.join(','):''), function(){ return Object.assign({}, res, {rules:rules}); }); }
    // 1.7.4 sparks: Strobe colour on the Directional cone (headshot_fx.extend -> fx_types strobe rows). Before the colour
    // shift and the shape curves, in the export's order (the type's colour first, then shape_art).
    const SR0=window.MMSimRules;
    if(res&&SR0&&typeof SR0.paintSparkStrobe==='function') res=stage.strobe(res, picked(P, SR0.SPARK_STROBE_READ||[])+'|'+strobeFlagKey(), function(){ try{ return SR0.paintSparkStrobe(res, P)||res; }catch(e){ if(dbg&&dbg.errors) dbg.errors.push('strobe: '+(e&&e.message||e)); return res; } });
    const TL=window.MMTextureLib;
    if(res&&TL&&typeof TL.paint==='function'&&runHook('texture-lib')) res=stage.tex(res, picked(P, STAGE_READ.texture)+'|'+String(res.source||'')+'|'+(typeof TL.sig==='function'?TL.sig(P):''), function(){ try{ return TL.paint(P, res)||res; }catch(e){ return res; } });
    // The flash picture (hs-flash-texture) is not in the host or real-fx rules: draw it over whichever rules came, as the export does.
    const SR=window.MMSimRules;
    if(res&&SR&&typeof SR.paintFlash==='function') res=stage.flash(res, picked(P, ['hs-flash-texture']), function(){ try{ return SR.paintFlash(res, P)||res; }catch(e){ return res; } });
    // F10 colour shift (Pulse dark / Theme ramp, cone shift): the export's colour keys (colour-shift.js), after the page's
    // colour paints and before Fade, as the export orders them. Rules that already carry the export's keys come back equal.
    const CS=window.MMColourShift;
    if(res&&CS&&typeof CS.apply==='function'&&Array.isArray(res.rules)) res=stage.shift(res, picked(P, CS.READ), function(){
      try{ const rules=CS.apply(res.rules, P); if(rules===res.rules) return res; if(steps) rules.hostSteps=steps; return Object.assign({}, res, {rules:rules}); }
      catch(e){ if(dbg&&dbg.errors) dbg.errors.push('colour shift: '+(e&&e.message||e)); return res; } });
    const SA=window.MMShapeArt;
    if(res&&SA&&typeof SA.curves==='function'&&runHook('shape-curves')) res=stage.curves(res, picked(P, STAGE_READ.curves)+'|'+String(res.source||'')+'|'+(steps?steps.join(','):''), function(){ try{ return SA.curves(P, res)||res; }catch(e){ return res; } });
    const TX=window.MMTexlibSim; if(res&&TX&&typeof TX.paint==='function'){ try{ res=TX.paint(P, res)||res; }catch(e){} }   // 1.7.6 texture-library looks (no texlib-* key: unchanged)
    const QW=window.MMQuickWinsSim; if(res&&QW&&typeof QW.paint==='function'){ try{ res=QW.paint(P, res)||res; }catch(e){ if(dbg&&dbg.errors) dbg.errors.push('quickwins: '+(e&&e.message||e)); } }   // neutral controls: unchanged
    const HM=window.MMHitMarkerSim; if(res&&HM&&typeof HM.paint==='function'){ try{ res=HM.paint(P, res)||res; }catch(e){ if(dbg&&dbg.errors) dbg.errors.push('hitmarker: '+(e&&e.message||e)); } }   // 1.8.2 Hit Marker: off = unchanged
    const SHM=window.MMShardsSim; if(res&&SHM){ try{ res=SHM.paint(P, res)||res; }catch(e){ if(dbg&&dbg.errors) dbg.errors.push('shards: '+(e&&e.message||e)); } }   // 1.9.3 Shards: off = unchanged
    const CMO=window.MMColourModes; if(res&&CMO&&typeof CMO.paint==='function'){ try{ res=CMO.paint(P, res)||res; }catch(e){ if(dbg&&dbg.errors) dbg.errors.push('colour mode: '+(e&&e.message||e)); } }   // 1.8.2 Colour Mode, last as in the export (Solid: unchanged)
    return applySparkThrow(P, res); }; }
// 1.8.8: the moves that write their own speed, as in the export (modmaker/flight.py, host_motion: implode, in and out, stick). Throw does not
// reach them there; putting the radial speed (5-9 m/s) back made 13 of the 19 spark moves play up to 6 x too fast.
function ownSparkSpeed(P){ const R=window.MMSimRules, m=P&&P['hs-sparks-move']; if(!R||!m) return false;
  return m==='inout'||m==='implode'||!!(R.sparksFlightOn&&R.sparksFlightOn(P))||!!(R.stickMode&&R.stickMode(P)); }
function applySparkThrow(P, res){
  // Host rules keep the speed they were exported with. Throw has to rewrite that
  // speed here or the slider does not move the sparks until a later export, and
  // a held export never shows the change at all.
  if(!res||!Array.isArray(res.rules)||!window.MMMotion||typeof MMMotion.sparkThrow!=='function') return res;
  if(res.motionP) P=res.motionP;   // an old motion held until the picked one is exported (realfx-preview.js) keeps its own speed
  if(ownSparkSpeed(P)) return res;
  // Cone speed and the firework shell already wrote this key. Throw must not put the radial speed back.
  if(P['hs-cone']===true||P['hs-cone']==='true'||P['motion-preset']==='firework'||P['motion-preset']==='lightning') return res;
  // The export's keys (webbridge._scaled_throw -> killfx _throw_speeds), the same function resolve.js uses.
  let th;
  try{ th=MMMotion.sparkThrow(P); }catch(e){ return res; }
  if(!th||!isFinite(th.min)||!isFinite(th.max)) return res;
  let changed=false;
  const rules=res.rules.map(function(r){
    if(!r||r.id!=='sp_sparks'||!r.emitter||!r.emitter.kfp) return r;
    const k=r.emitter.kfp['ptxEmitterRule:m_speedScalarKFP'];
    if(!Array.isArray(k)||!k.length) return r;
    changed=true;
    const nk=k.map(function(row){ const o=row.slice(); o[1]=th.min; o[2]=th.max; return o; });
    const kfp=Object.assign({}, r.emitter.kfp);
    kfp['ptxEmitterRule:m_speedScalarKFP']=nk;
    return Object.assign({}, r, {emitter:Object.assign({}, r.emitter, {kfp:kfp})});
  });
  return changed?Object.assign({}, res, {rules:rules}):res; }
window.MMHostSteps.applySparkThrow=applySparkThrow; window.MMHostSteps.hitPlan=hitPlan;
// Boolean true only, the same test as resolve.js (P['hs-firework']===true) and the writer (primary_fx.firework_on: `is True`).
// A string 'true' used to take the model-2 route with no model-2 rules.
function ownModel2(P){ const on=(k,m)=>!!P&&P[k]===true&&Number(P[m])>=2; return on('hs-firework','hs-firework-model')||on('hs-lightning','hs-lightning-model'); }
// Model 2 rules cache: a shallow compare of the params instead of JSON.stringify(P) every frame (P can hold data-URL pictures).
// Object values (gradients, colour lists) are compared by their JSON; strings, numbers and booleans by value.
function snapParams(P){ const o={}; for(const k in P){ const v=P[k]; o[k]=v&&typeof v==='object'?JSON.stringify(v):v; } return o; }
function sameParams(P,snap){ if(!P||!snap) return false; let n=0;
  for(const k in P){ n++; if(!(k in snap)) return false; const v=P[k], w=snap[k]; if(v&&typeof v==='object'){ if(JSON.stringify(v)!==w) return false; } else if(v!==w) return false; }
  return n===Object.keys(snap).length; }
window.MMSimSameParams={snap:snapParams,same:sameParams};
window.MMSimOwnModel2=ownModel2; // Firework / Lightning model 2: always the page's own drawing (rulesFor)
window.ModMakerSimPreview=function(opts){
  opts=opts||{}; const stage=opts.stage||document.getElementById('preview-stage');
  if(opts.freeze==null){ const fm=/[?&]freeze=([\d.]+)/.exec(location.search); if(fm) opts=Object.assign({},opts,{freeze:+fm[1]}); } // ?freeze=<s> for screenshots, same as the mock's drawn preview
  const pv={playing:true,loop:true,gap:0,speed:1,distance:'mid',light:'day',t:opts.freeze!=null?opts.freeze:0,hit:opts.hit||1,idle:0,dirty:true};
  const FREEZE=opts.freeze!=null?opts.freeze:null; let raf=0, running=false, last=performance.now();
  const SM_=window.ModMakerPreview&&window.ModMakerPreview.seedMode; let seedMode=SM_?SM_(opts.seedMode,FREEZE):(FREEZE!=null?'fixed':'random'); pv.seed=pv.hit; // 1.25.0: 'random' = new seed each loop from loop 2 (live) | 'fixed' = seed = hit number (as before: QA, exports, screenshots)
  const nextHit=()=>{ pv.hit++; pv.seed=seedMode==='random'?(window.ModMakerPreview&&window.ModMakerPreview.newSeed?window.ModMakerPreview.newSeed():1+Math.floor(Math.random()*2147483646)):pv.hit; };
  const MP=window.ModMakerPreview; let CAL=MP?MP.mergeCalibration(opts.calibration||null):null; let SC=Object.assign({},SIM_CALIBRATION,(opts.calibration&&opts.calibration.sim)||{});
  const canvas=opts.canvas||document.createElement('canvas'); canvas.className='pv-sim'; canvas.setAttribute('aria-hidden','true');
  if(!opts.canvas&&stage){ Object.assign(canvas.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',zIndex:'1'}); const img=stage.querySelector('#preview-frame'); if(img&&img.nextSibling) stage.insertBefore(canvas,img.nextSibling); else stage.appendChild(canvas); }
  const R=window.MMSimGL.Renderer(canvas); if(!R.ok){ canvas.remove(); throw new Error('sim: '+R.reason); }
  const dbg={rulesSource:'js',errors:[],frames:0,lastCounts:{},hostRules:false,bgOk:false};
  // 1.9.2: a host that needs time answers {pending, key} at once (a slot that waits holds every other answer to the page) and says
  // onPreviewAssets {rules|textures: 'ready'|'failed', key} later (hostSays). Resolves with the real answer, or null after 'failed'.
  const hostNews={}; let hostWaits=[];
  function hostAsk(what,call){ hostNews[what]={};
    return Promise.resolve(call()).then(r=>{ if(!r||!r.pending) return r;
      const said=hostNews[what][r.key]; // the news can come before the answer
      return (said?Promise.resolve(said):new Promise(go=>hostWaits.push({what,key:r.key,go}))).then(s=>s==='ready'?hostAsk(what,call):null); }); }
  function hostSays(ev){ if(ev) ['rules','textures'].forEach(what=>{ if(!ev[what]) return; if(hostNews[what]) hostNews[what][ev.key]=ev[what];
      const mine=w=>w.what===what&&w.key===ev.key, due=hostWaits.filter(mine); hostWaits=hostWaits.filter(w=>!mine(w)); due.forEach(w=>w.go(ev[what])); }); }
  const TX=window.MMSimTextures.TextureSet({getHostTextures:opts.bridge&&typeof opts.bridge.getPreviewTextures==='function'?()=>hostAsk('textures',()=>opts.bridge.getPreviewTextures()):null,onReady:()=>{ pv.dirty=true; kick(); }}); // 1.7.5 (Q9): same for a texture that lands while paused
  // ---- rules: host first, JS mirror otherwise
  let rulesKey='', rules=null, hostPending=false, own2Snap=null;
  const finishPreview=createFinish(dbg);
  const hasTag=()=>{ const s=(window.MM&&MM.S||{}).sign; return !!(s&&(s.cutoutUrl||s.rawUrl))||!!(window.MMNametag3dSim&&MMNametag3dSim.on&&MMNametag3dSim.on()); };
  function getRules(P){ if(window.MMMarble3dSim&&MMMarble3dSim.params) P=MMMarble3dSim.params(P); /* the name tag's 3D shape */ let res=finishPreview(P,withShape(P,rulesFor(P))); if(window.MMTagFlipbookSim) res=MMTagFlipbookSim.applyTo(res); /* 1.8.7 animated name tag */ if(window.MMBfxFlipbookSim) res=MMBfxFlipbookSim.applyTo(res); /* 1.8.9 animated cutouts */ if(window.MMMarble3dSim) res=MMMarble3dSim.applyTo(res,hasTag(),P); /* 3D marbles: scatter, or one above the head (over the name tag) */ if(window.MMNametag3dSim) res=MMNametag3dSim.applyTo(res); /* 3D name tag */ return !firstDone&&firstWait(P)?withoutBlood(res):res; }
  // ---- the length of one loop (hitPlan), from the rules of the last drawn frame
  let shown=null; const plan=P=>hitPlan(P||opts.getParams()||{},shown,opts.ped&&opts.ped.loopNeed?opts.ped.loopNeed():0);
  // Start the hit again at 0. pv.over = it played to its end with Loop off: Play, Loop on or a new motion start it again.
  function startOver(){ pv.t=0; pv.idle=0; pv.over=false; pv.playing=true; nextHit(); pv.dirty=true; }
  // Something picked is in (1.9.2: any pick, 1.8.8: a motion): play it from 0 now, not halfway through the old one's loop.
  function newMotion(P){ if(window.MMMarble3dSim&&MMMarble3dSim.params) P=MMMarble3dSim.params(P); /* the settings as getRules asks with them */ const fx=opts.realFx; if(FREEZE!=null||!(pv.playing||pv.over)||!fx||!fx.moveReady||ownModel2(P)||!fx.moveReady(P)) return; startOver(); }
  // ---- first loop (1.8.5): until the first real game effects are in (realfx-preview.js first()), the page's hand-written blood and its
  // floor splats are left out: they are not in the design. The rest plays. When the data lands, or fails, the loop starts again at 0.
  const firstState=()=>{ const fx=opts.realFx; return fx&&typeof fx.first==='function'?fx.first():''; };
  const firstWait=P=>!ownModel2(P)&&firstState()!==''; // model 2 is always the page's own drawing: nothing to wait for
  let firstDone=!firstState(), noBloodOf=null, noBlood=null;
  // Switched off, not removed: a rule's place in the list seeds its randoms, so the other rules draw as they always did.
  function withoutBlood(res){ if(!res||!Array.isArray(res.rules)) return res; if(noBloodOf===res) return noBlood;
    const soft=window.MMSim.SOFT_BLOOD, rules=res.rules.map(r=>r&&!r.disabled&&(soft(r)||(r.particle&&r.particle.beh&&r.particle.beh.Decal))?Object.assign({},r,{disabled:true}):r);
    if(res.rules.hostSteps) rules.hostSteps=res.rules.hostSteps;
    noBloodOf=res; noBlood=Object.assign({},res,{rules}); return noBlood; }
  function firstLoop(P){ if(firstDone||ownModel2(P)||firstState()==='loading') return;
    firstDone=true; noBloodOf=noBlood=null; pv.dirty=true;
    if(FREEZE==null&&(pv.playing||pv.ranOut)){ pv.playing=true; pv.t=0; pv.idle=0; pv.over=false; } pv.ranOut=false; }
  // Firework and Lightning model 2 are drawn by the page's own storm / firework rules (resolve.js applyStorm / applyMotionPreset),
  // with Real game effects on too: the exported model-2 data draws nothing (Firework) or only the cloud (Lightning) in the sim,
  // and the host's rules name the pack's pictures without a url. The page rules carry the same pictures (mm_sp_*, lightning9-cloud).
  function rulesFor(P){ const own2=ownModel2(P); if(opts.realFx&&opts.realFx.ownDraw) try{ opts.realFx.ownDraw(own2); }catch(e){}
    if(own2){ if(rulesKey==='own2'&&rules&&sameParams(P,own2Snap)) return rules; dbg.emptyRun=0; rulesKey='own2'; own2Snap=snapParams(P);
      rules=withFx(P,enforceOff(P,window.MMSimRules.resolve(P)),dbg); dbg.rulesSource='js (model 2)'; return rules; }
    const RX=opts.realFx?opts.realFx.rules(P,{hit:pv.hit,playing:pv.playing&&FREEZE==null,t:pv.t}):null; // real-fx hook 1
    if(RX){ hostWant=null; let merged=RX; try{ merged=withPageSprites(P,RX); }catch(e){ dbg.errors.push('sprite: '+(e&&e.message||e)); }
      if(window.MMSimRules.dressPreview) merged=window.MMSimRules.dressPreview(merged,P)||merged;
      // real-fx rules are the export itself: its sp_sign already carries the killfx motion and host tag-move keys
      (merged&&merged.rules||[]).forEach(r=>{ if(r&&r.id==='sp_sign'&&!r.signMotionBaked) r.signMotionBaked='export'; });
      dbg.rulesSource='realfx ('+(opts.realFx.status().source||'?')+')'; return enforceOff(P,merged); } if(String(dbg.rulesSource).startsWith('realfx')) rulesKey=null;
    const key=JSON.stringify(P); if(key===rulesKey&&rules) return rules;
    if(key!==rulesKey) dbg.emptyRun=0; // a motion change is not a black frame
    rulesKey=key;
    // A Marbles / Confetti slider drag: the last host rules, patched to the new value (the real-fx live patch maths), and
    // one host request once the drag pauses. Asking per input kept a ~220 ms host call running through the drag.
    const RM=window.MMRealFxModel, near=!!(hostLast&&RM&&RM.hsPatch&&onlyPatched(hostLast.P,P,RM.HS_PATCH));
    const marblesOn=!!(P&&(P['hs-marbles']===true||P['hs-marbles']==='true'||P['hs-marbles']===1));
    const held=!!(hostLast&&hostLast.res&&(hostLast.res.rules||[]).some(r=>r&&/^sp_marbles/.test(String(r.id||''))));
    if(near||(held&&marblesOn)){ let next=hostLast.res.rules; if(RM&&RM.hsPatch) next=RM.hsPatch(next,hostLast.P,P);
      if(RM&&RM.paintMarbles) next=RM.paintMarbles(next,P);
      rules=Object.assign({},hostLast.res,{rules:next}); dbg.rulesSource=near?'host (live patch)':'host (held)'; }
    else { rules=withFx(P,enforceOff(P,window.MMSimRules.resolve(P)),dbg); dbg.rulesSource=rules.neutral?'js (neutral fallback)':'js'; }
    hostWant={P,key}; clearTimeout(hostTimer); hostTimer=0; if(near||(held&&marblesOn)) hostTimer=setTimeout(()=>{ hostTimer=0; askHost(); },150); else askHost();
    return rules; }
  let hostLast=null, hostWant=null, hostTimer=0;
  function onlyPatched(a,b,HP){ for(const k in b) if(a[k]!==b[k]&&!(HP[k]&&a[k]!==''&&b[k]!==''&&isFinite(+a[k])&&isFinite(+b[k]))) return false;
    for(const k in a) if(!(k in b)) return false; return true; }
  // one request at a time; a reply for an older value is dropped and the latest value is asked for next
  function askHost(){ const b=opts.bridge; if(hostPending||!hostWant||!b||typeof b.getPreviewRules!=='function') return;
    // 1.9.2: the first real effects are still on their way and will replace these rules: ask only when they fail or take too long.
    // Looked at on a timer: a paused preview draws no frame that could notice it.
    if(firstState()){ if(!hostTimer) hostTimer=setTimeout(()=>{ hostTimer=0; askHost(); },250); return; }
    const {P,key}=hostWant; hostWant=null; hostPending=true;
    hostAsk('rules',()=>b.getPreviewRules(P)).then(r=>{ hostPending=false;
      if(key===rulesKey&&r&&Array.isArray(r.rules)&&r.source!=='js'){ let hosted=keepPageSprites(rules,r); if(window.MMSimRules.dressPreview) hosted=window.MMSimRules.dressPreview(hosted,P)||hosted; if(window.MMSimRules.keyHostSign) hosted=window.MMSimRules.keyHostSign(hosted,P)||hosted; rules=withFx(P,enforceOff(P,hosted),dbg); hostLast={P,res:rules}; dbg.rulesSource='host'; dbg.hostRules=true; pv.dirty=true; kick(); } // 1.7.5 (Q9): a paused preview's loop is idle; kick() draws the host rules now, not on the next input
      else if(r&&r.source==='js') dbg.rulesSource='js (host mirror)';
      if(hostWant&&hostWant.key===rulesKey&&!hostTimer) askHost(); },
      e=>{ hostPending=false; dbg.errors.push('getPreviewRules: '+(e&&e.message||e)); }); }
  // Host rules sometimes come back with a path and no picture url. Swapping those in made the
  // confetti (and the next type) disappear. Keep the page's drawable extra-sprite rules.
  function keepPageSprites(page,host){
    // Particles off drops confetti. My picture is its own burst and stays.
    const off=!!(page&&page.params&&page.params['particles-on']===false);
    const drawn=(page.rules||[]).filter(r=>r&&String(r.id||'').indexOf('extra_sprite_')===0&&r.texture&&r.texture.src&&(!off||r.picture));
    if(off&&!drawn.length){ const rules=(host.rules||[]).filter(r=>r&&String(r.id||'').indexOf('extra_sprite_')!==0&&!r.extra); return Object.assign({},host,{rules}); }
    if(!drawn.length) return host; const theirs=(host.rules||[]).filter(r=>r&&(String(r.id||'').indexOf('extra_sprite_')===0||r.extra));
    if(!off&&theirs.some(r=>r.texture&&r.texture.src)) return host;
    const rules=(host.rules||[]).filter(r=>r&&String(r.id||'').indexOf('extra_sprite_')!==0&&!r.extra);
    const at=rules.findIndex(r=>r.id==='sp_sign'); rules.splice(at<0?rules.length:at,0,...drawn);
    return Object.assign({},host,{rules}); }
  // 1.8.8: the page's rules are only wanted here for its own picture rules, so they are worked out once per design, not on every frame, and
  // the merged list stays the same object while nothing changed (a new one made the sim replay the hit from 0 on every frame).
  // Firework and Lightning dress the merged list again on every frame (dressPreview), so there a page picture is still merged anew.
  let pageSnap=null, pageRules=null, pageUsed=false, mergedOf=null, mergedList=null, mergedRes=null;
  function withPageSprites(P,host){
    if(!sameParams(P,pageSnap)){ pageRules=window.MMSimRules.resolve(P); pageSnap=snapParams(P); mergedOf=null;
      pageUsed=P['particles-on']===false||pageRules.rules.some(r=>r&&String(r.id||'').indexOf('extra_sprite_')===0); }
    if(!pageUsed) return host;
    if(P['motion-preset']==='firework'||P['motion-preset']==='lightning') return keepPageSprites(window.MMSimRules.resolve(P),host);
    const list=host.rules||[]; if(mergedOf===host&&mergedList.length===list.length&&mergedList.every((r,i)=>r===list[i])) return mergedRes;
    mergedOf=host; mergedList=list.slice(); mergedRes=keepPageSprites(pageRules,host); return mergedRes; }
  // ---- background: the drawn scene with every effect off
  let bgKey='', bgPv=null, bgUrl=null, rigCam=null, hoverFit=NOFIT;
  const scene3dOn=()=>!!(window.MMPreviewCamera&&MMPreviewCamera.scene&&MMPreviewCamera.scene.on&&window.MMBfx3d);
  const rigOn=()=>{ try{ const r=typeof opts.rig==='function'?opts.rig():null; return !!(r&&r.distM>0); }catch(e){ return false; } }; // 1.25.0: the drawn 2D victim only knows today's camera
  const pedShown=()=>{ const s=opts.ped&&opts.ped.status(); return !!s&&(s.figure==='animated'||s.figure==='bindpose'); }; // ped preview hook 3
  function sceneParams(P){ return Object.assign({},P,{'preview-ped-hidden':pedShown(),'smoke-on':false,'sparks-on':false,'flash-strength':0,'addon-look':null,'glitter-amount':0,'particles-on':false,'extra-sprite':[],'sim-backdrop':true,'preview-rig':rigCam,'preview-fit':hoverFit===NOFIT||rigCam?null:hoverFit}); }
  function ensureBg(P,aspect){
    const skyTab=document.body&&document.body.classList.contains('sky-beta-on');
    const cityLight=skyTab?'day':(pv.light||'day');
    const hole=skyTab?'hole':'fill';
    const key=cityLight+'|'+pv.distance+'|'+aspect.toFixed(4)+'|'+JSON.stringify(CAL&&CAL.camera)+'|'+pedShown()+'|'+skyNeed(P)+'|'+hole+(scene3dOn()?'|3d|'+MMPreviewCamera.scene.sky+'|'+MMPreviewCamera.scene.ch+'|'+MMPreviewCamera.scene.vfov+'|'+Math.round(MMPreviewCamera.stageH||0)+'|'+JSON.stringify(rigCam):'')+(hoverFit===NOFIT?'':'|fit|'+hoverFit.back.toFixed(3)+'|'+hoverFit.look.toFixed(1));
    const bgD=rigOn()?'near':pv.distance, key2=key+'|'+rigOn(); if(key2===bgKey||!MP) return; bgKey=key2; // 1.25.0: the rig keeps today's Near background
    if(!bgPv){ bgPv=MP({getParams:()=>{ const o=sceneParams(opts.getParams()||{}); if(rigOn()) o['preview-ped-hidden']=true; return o; }, // 1.25.0: the drawn 2D victim only knows today's camera
      getSign:()=>null,freeze:0,hit:1,label:'scene',calibration:opts.calibration||null,getStage:()=>stage,
      onFrame:url=>{ if(url===bgUrl) return; bgUrl=url; const im=new Image(); im.onload=()=>{ const cw=canvas.width,ch=canvas.height, V=viewBox(0,cw/ch), c=document.createElement('canvas'); c.width=cw; c.height=ch;
          const s=cw/V.w; c.getContext('2d').drawImage(im,-V.x*s,-V.y*s,W*s,H*s); try{ R.setBackground(c); dbg.bgOk=true; }catch(e){ dbg.errors.push('background: '+e.message); } pv.dirty=true; kick(); }; im.src=url; }}); bgPv.start(); }
    bgPv.set('preview-distance',bgD); if(bgPv.set) bgPv.set('preview-light',cityLight); bgPv.dirty(); // Sky tab keeps the city at daylight.
  }
  // ---- projection + batching
  const boltAvg=new Map();
  function sampleBolt(src){
    if(!src) return null;
    if(boltAvg.has(src)) return boltAvg.get(src);
    // The burst already loaded this picture. A second cache key stayed empty for the first bolt frames.
    let got=TX.get('shape:my-picture',{src:src,grid:{cols:1,rows:1}});
    if(!(got&&got.src)) got=TX.get('shape:bolt-picture',{src:src,grid:{cols:1,rows:1}});
    const im=got&&got.src; if(!im) return null;
    try{
      const w=im.width||im.naturalWidth, h=im.height||im.naturalHeight;
      if(!(w>0&&h>0)||!window.MMSimRules||!MMSimRules.opaqueAverage) return null;
      const S=32, c=document.createElement('canvas'); c.width=c.height=S;
      const g=c.getContext('2d',{willReadFrequently:true});
      g.drawImage(im,0,0,S,S);
      const avg=MMSimRules.opaqueAverage(g.getImageData(0,0,S,S).data);
      if(avg){ boltAvg.set(src, avg); if(window.MMSimRules&&MMSimRules.rememberBolt) MMSimRules.rememberBolt(src, avg); }
      return avg;
    }catch(e){ return null; }
  }
  function stampBoltColours(res){
    // Write the picture average into the bolt keys before the first simulate, so frame 0 is already tinted.
    if(!res||!res.rules||!window.MMSimRules||!MMSimRules.nudgeBolt) return;
    res.rules.forEach(r=>{
      if(!r||r.simBright!=='bolt'||!r.pictureSrc||(r.boltRgb&&!r.awaitTint)) return;
      const avg=sampleBolt(r.pictureSrc);
      const tint=avg?MMSimRules.nudgeBolt(avg):null;
      if(!tint) return;
      const shown=tint.map(v=>Math.min(1, Math.max(0, v)));
      const keys=[[0,shown[0],shown[1],shown[2],1],[0.70,shown[0],shown[1],shown[2],1],[0.85,shown[0],shown[1],shown[2],0.75],[1,shown[0],shown[1],shown[2],0]];
      if(r.particle&&r.particle.kfp){
        r.particle.kfp['ptxu_Colour:m_rgbaMinKFP']=keys.map(k=>k.slice());
        r.particle.kfp['ptxu_Colour:m_rgbaMaxKFP']=keys.map(k=>k.slice());
      }
      r.boltRgb=shown.slice(); r.awaitTint=false;
      MMSimRules.rememberBolt(r.pictureSrc, shown);
    });
  }
  // 1.9.2 NO BLANK FRAME: a picked look whose pictures still load (a few ms from disk): the last frame stays up until they are there, 400 ms at most.
  let readyOf=null, waitFrom=0;
  function notYet(res){ const wait=!!(shown&&TX.loading&&res&&Array.isArray(res.rules))&&(()=>{ const s=opts.getSign&&opts.getSign(), src=s&&(((s.bgRemoved||s.source==='text')&&s.cutoutUrl)||s.rawUrl)||null;
      return res.rules.some(r=>{ if(!r||r.disabled) return false; const d=r.marble3d||r.tag3d; if(d) return TX.loading(d.key,{src:d.src}); if(!r.texture) return false;
        const c=window.MMSimSign.choose(r.texture,src,src&&window.MMTagFlipbookSim?MMTagFlipbookSim.flipFor(r):null); return !!c&&TX.loading(c.key,c.hint)&&!!(dbg.waitsFor=String(c.key).slice(0,60)); }); })();
    if(wait){ const at=performance.now(); if(!waitFrom) waitFrom=at; if(at-waitFrom<400){ pv.dirty=true; return true; } } if(waitFrom) dbg.waited=Math.round(performance.now()-waitFrom); readyOf=res; waitFrom=0; return false; }
  function frame(t,blank,now){ // now: the params the loop already read. blank: the hit is over (a gap, or Loop off): the figure keeps its pose, nothing hangs in the air
    dbg.shade={};
    const P=now||opts.getParams()||{}, rect=stage?stage.getBoundingClientRect():{width:canvas.width,height:canvas.height};
    const dpr=Math.min(1.5,window.devicePixelRatio||1), cw=Math.max(16,Math.round((rect.width||904)*dpr)), ch=Math.max(16,Math.round((rect.height||700)*dpr));
    if(canvas.width!==cw||canvas.height!==ch){ canvas.width=cw; canvas.height=ch; bgKey=''; dbg.drawnOk=false; }
    if(window.MMPreviewCamera) MMPreviewCamera.stageH=rect.height||0; // 3D scene: CSS px of the stage, for the feet-clear lens shift
    const res=getRules(P); if(res===readyOf) waitFrom=0; else if(notYet(res)) return null; const {G,fit}=hoverGeometry(CAL,{distance:pv.distance,aspect:cw/ch,ped:opts.ped,rig:typeof opts.rig==='function'?opts.rig():null,need:skyNeed(P)},hoverReach(res)); hoverFit=fit; ensureBg(P,cw/ch); /* the backdrop for this same camera */
    rigCam=G.rig&&scene3dOn()?{f:G.f,hc:G.hc,tx:G.tx,hz:G.hz,dist:G.dist,cx:G.cx||0}:null; /* 3D scene + rig: the backdrop is drawn for this camera (next frame) */ if(opts.ped) opts.ped.frame({G,cw,ch,t}); stampBoltColours(res); const camDist=SC.distanceM||(G.rig?G.victimM:G.lodM!=null?G.lodM:G.dist); // 1.25.0: with the rig the LOD / far-grow distance = the real shooter -> victim distance
    shown=res; const sim=window.MMSim.simulate(res,{t,blank:!!blank,seed:pv.seed,camDist,groundZ:-G.hit[2],groupSize:{blood:res.neutral?1:SC.bloodSizeScale},lodScale:SC.lodScale,stretchScale:SC.sparkStretch,aim:'auto'}); dbg.lastCounts=sim.counts; dbg.frames++;
    const k=cw/G.V.w; // px per viewBox unit
    const proj=p=>{ const X=p[0]+G.hit[0], Y=p[1]+G.hit[1], Z=p[2]+G.hit[2], d=G.dist+Y; if(d<0.2) return null;
      return [(G.tx+G.f*(X-G.cx)/d-G.V.x)*k,(G.hz-G.f*(Z-G.hc)/d-G.V.y)*k,d]; };
    const toClip=(x,y)=>[x/cw*2-1,1-y/ch*2];
    const items=[]; const sign=opts.getSign&&opts.getSign();
    const signSrc=sign&&(((sign.bgRemoved||sign.source==='text')&&sign.cutoutUrl)||sign.rawUrl)||null;
    if(signSrc) TX.get('sign',{src:signSrc});
    // decals first (ground), tinted with the splat colour (bloodfx.dat COL_TINT)
    const rawDist=P['blood-distance'], metres=res.bloodMetres!=null?res.bloodMetres:(rawDist==null||rawDist===''||rawDist==='stock'?null:+rawDist);
    const bloodK=metres==null||!isFinite(metres)?1:Math.max(0.35,Math.min(1.35,metres/100));
    for(const d of sim.decals){ const r=res.rules[d.rule]; const tx=TX.get('ptfx_blood_spray'); if(!tx) continue; const s=d.size/2*bloodK;
      const cs=[[-s,-s],[s,-s],[s,s],[-s,s]].map(([a,b])=>proj([d.pos[0]+a,d.pos[1]+b,d.pos[2]])); if(cs.some(c=>!c)) continue;
      items.push({depth:1e6,tex:tx,additive:false,lum:false,corners:cs.map(c=>[c[0],c[1]]),uv:cellUv(tx,0,false,false),uv1:null,fb:0,col:[...res.splat.map(x=>x*0.85),Math.min(1,0.92*d.alpha*Math.max(0.55,bloodK))],key:'decal'}); }
    let cam; const card=()=>cam===undefined?(cam=R.solids?window.MMSimGL.camera(G,k,cw,ch):null):cam; // the graphics card draws the 3D pieces whole (render-gl.js); null = it can't, they come as triangles
    for(const p of sim.particles){ const r=res.rules[p.rule], H_=r.particle.head;
      if(r.marble3d){ MMMarble3dSim.draw(r,p,proj,TX,-G.hit[2],items,card()); continue; } // 3D marbles: their own triangles
      if(r.tag3d){ MMNametag3dSim.draw(r,p,proj,TX,SC.userArt,items,card()); continue; } // 3D name tag: its own triangles; the host gives them only when the pack has it
      const picked=window.MMSimSign.choose(r.texture,signSrc,signSrc&&window.MMTagFlipbookSim?MMTagFlipbookSim.flipFor(r):null); // the user's upload, or no sign at all
      if(!picked) continue;
      let key=picked.key, hint=picked.hint;
      const tx=TX.get(key,hint); if(!tx) continue; if(picked.signRole) key='sign'; // real-fx hook 2
      let pos=p.pos, pw=p.w, ph=p.h, pang=p.angle||0, LMop=1, LMglow=0;
      const bloodish=r.group==='blood'||String(r.id||'').indexOf('blood')===0;
      if(bloodish&&bloodK!==1){ pw*=bloodK; ph*=bloodK; }
      const tmId=TAG_MOVE_IDS.includes(P['tag-move'])?P['tag-move']:null, smId=tmId||P['sign-motion']||P['sign.motion'], SS=key==='sign'&&!tmId?signSpin(P):null; let spinAx=key==='sign'?null:(r.extra&&r.extra.spinAxis), spinAng=pang;
      if(key==='sign'&&smId&&smId!=='rise'&&!r.signMotionBaked){ // Logo motion fallback (no export keys on this rule), see signMotion() above
        const age=Math.max(0,p.age||p.lr*(p.life||1)), LM=signMotion(smId,cl(p.lr,0,1),age,P), base=1-Math.pow(1-cl(p.lr,0,1),2);
        let rot=LM.rot;
        if(SS){ // sign-spin / sign-spin-speed (gta final): only for spin, spin-in, tumble; turntable/flip only with spin. TODO-calibrate
          if(SS.motion==='spin'){ const ks=r.particle&&r.particle.kfp&&r.particle.kfp['ptxu_Rotation:m_angleMinKFP'];
            const baked=!!(r.signSpinBaked||(ks&&ks.length&&Math.abs(+ks[0][1])>1));
            if(SS.axis==='flat') rot=baked?0:age*SS.speed; else { rot=0; spinAx=SS.axis; spinAng=age*SS.speed; } }
          else rot=LM.rot; } // spin-in / tumble: signMotion() already scales the killfx keys by sign-spin-speed / 360
        const rf=base>0.02?LM.rise/base:1; pos=[pos[0]+LM.dx*p.w*4,pos[1],pos[2]*rf]; pw*=LM.sc*LM.sxs; ph*=LM.sc; pang+=rot; LMop=LM.op; LMglow=LM.glow; }
      const fU=p.flipU, fV=p.flipV;
      if(spinAx==='turntable'||spinAx==='flip'){ // in game these are FAKED on camera-facing sprites: width (turntable) or height (flip) squashes to ~0 and back, no mirrored back side. TODO-calibrate
        const sq=spinSquash(spinAng); if(spinAx==='turntable') pw*=sq; else ph*=sq; if(key!=='sign') pang=0; }
      const c=proj(pos); if(!c) continue; const sc=G.f/c[2]*k; // px per metre at this depth
      let corners;
      let hw=pw/2*sc, hh=ph/2*sc, cov=1, thinU=false, thinV=false;
      // Confetti keeps the world size and full brightness. Other sprites still widen to minPx and dim with sqrt(coverage).
      const fit=window.MMSimRules&&MMSimRules.fitSprite?MMSimRules.fitSprite(hw, hh, r.simBright, SC.minPx):null;
      if(fit){ hw=fit.hw; hh=fit.hh; cov=fit.cov; thinU=fit.thinU; thinV=fit.thinV; }
      else { const mp=SC.minPx; if(hw<mp){ cov*=Math.sqrt(hw/mp); hw=mp; thinU=true; } if(hh<mp){ cov*=Math.sqrt(hh/mp); hh=mp; thinV=true; } }
      if(r.id==='sp_sparks'){ const sf=sparkFit(hw,cov,String(key).startsWith('tl:'),SC); hw=sf.hw; cov=sf.cov; }   // 1.8.4: readable sparks
      let streakOk=false;
      if(p.align===1){ const sp=Math.hypot(p.vel[0],p.vel[1],p.vel[2]);
        if(isFinite(sp)&&sp>1e-3){ const vn=p.vel.map(x=>x/sp), ahead=p.pos.map((x,i)=>x+vn[i]*0.05), c2=ahead.every(isFinite)?proj(ahead):null;
          let dx=c2&&isFinite(c2[0])?c2[0]-c[0]:0, dy=c2&&isFinite(c2[1])?c2[1]-c[1]:-1; const l=Math.hypot(dx,dy);
          if(isFinite(l)&&l>1e-3){ dx/=l; dy/=l; const turned=streakHeading(dx,dy,p.angle||0,r.sparkSpin); dx=turned[0]; dy=turned[1]; const nx=-dy, ny=dx;
            const quad=[[c[0]+dx*hh-nx*hw,c[1]+dy*hh-ny*hw],[c[0]+dx*hh+nx*hw,c[1]+dy*hh+ny*hw],[c[0]-dx*hh+nx*hw,c[1]-dy*hh+ny*hw],[c[0]-dx*hh-nx*hw,c[1]-dy*hh-ny*hw]];
            if(quad.every(q=>isFinite(q[0])&&isFinite(q[1]))){ corners=quad; streakOk=true; } } } }
      if(!streakOk){ const a=-pang*Math.PI/180, ca=Math.cos(a), sa=Math.sin(a);
        corners=[[-hw,-hh],[hw,-hh],[hw,hh],[-hw,hh]].map(([x,y])=>[c[0]+x*ca-y*sa,c[1]+x*sa+y*ca]); }
      const B=r.particle.beh, an=B.AnimateTexture, f0=Math.floor(p.frame), fb=an&&an.DoFrameBlending?p.frame-f0:0, last=an?an.LastFrameID:(H_.TexFrameIDMax||0);
      let fr0=f0, fr1=an&&an.LoopFrom!=null&&f0>=last?an.LoopFrom:Math.min(f0+1,last);
      if(r.texture.randomFrame){ fr0=fr1=Math.floor(p.frame)%Math.max(1,(tx.grid.cols*tx.grid.rows)); }
      const userArt=key==='sign'||String(key).startsWith('extra:')||r.texture.role==='art'/* real-fx hook 10 */;
      let em=userArt?SC.userArt:shadeMul(H_,p.emissive,r.group,SC);
      if(key==='sign'){ const glow=signGlow(P, p.lr); // uploaded picture and typed text both draw as the sign
        if(glow!=null){ em=SC.userArt*glow; if(glow>1.02) LMglow=Math.max(LMglow,(glow-1)*1.35); }
        else em=SC.userArt*Math.max(0.45,(p.emissive||2)/2); } // template baseline is 2
      let aMul=1, eMul=1; // launch calibration against the reference clip (TODO-calibrate)
      if(r.id==='sp_smoke'||r.id==='sp_smoke_big'){ aMul=r.engineAlpha?1:SC.smokeAlpha; eMul=SC.smokeExposure; } /* real-fx hook 11 */
      else if(r.id==='sp_sparks'){ eMul=SC.sparkExposure; }
      const coneSparks=r.id==='sp_sparks'&&(P['hs-cone']===true||P['hs-cone']==='true');
      // Cone streaks are additive in the pack, including when the spark sheet has alpha.
      if(coneSparks&&(+H_.BlendSet||0)!==1) em=shadeMul(Object.assign({},H_,{BlendSet:1}),p.emissive,r.group,SC);
      if(r.stickHaloHidden) continue;
      if(r.id==='sp_sparks'){ const ag=p.age||0, life=Math.max(0.45, p.life||0.9); aMul=ag<life*0.85?1:Math.max(0,1-(ag-life*0.85)/Math.max(0.05,life*0.15)); }
      if(r.tune){ const T_=r.tune; if(T_.alpha!=null) aMul*=T_.alpha; if(T_.exposure!=null&&!(r.id==='sp_sparks'&&T_.class==='streak')) eMul*=T_.exposure; if(T_.visibleS>0&&r.id!=='sp_sparks'){ const ag=p.age||0, v=T_.visibleS; aMul*=ag<v*0.5?1:Math.max(0,1-(ag-v*0.5)/(v*0.5)); } }
      if(r.saPx){ const K_=r.saPx, x_=p.lr||0; let v_=K_[K_.length-1][1]; for(let i_=0;i_<K_.length;i_++){ if(x_<=K_[i_][0]){ v_=i_?K_[i_-1][1]+(K_[i_][1]-K_[i_-1][1])*(x_-K_[i_-1][0])/Math.max(1e-6,K_[i_][0]-K_[i_-1][0]):K_[0][1]; break; } } aMul*=Math.max(0,v_); } /* real-fx hook 12 */
      // Firework PNG / confetti glow / non-spark bolt. This wins over the donor's additive exposure (0.13), which was drawing the picture as flat grey.
      if(r.simGain>0){ em=+r.simGain; eMul=1; }
      if(bloodish&&bloodK!==1) aMul*=bloodK;
      if(aMul<=0.002) continue;
      // 1.8.2: a texture-library spark (tl:) keeps its whole width on a sub-pixel streak (the game's mips average it);
      // the centre column alone dropped a look's side detail (two lines drew as none) and read as the stock spark.
      if(thinU&&r.id==='sp_sparks'&&String(key).startsWith('tl:')) thinU=false;
      const thin=uv=>{ if(thinU){ const m=(uv[0][0]+uv[1][0])/2; uv.forEach(q=>q[0]=m); } if(thinV){ const m=(uv[0][1]+uv[2][1])/2; uv.forEach(q=>q[1]=m); } return uv; }; // sub-pixel: sample the cell's centre line, no mips
      const stockGlow=(r.id==='sp_sparks'||(r.id==='sp_glitter'&&!(r.texture&&r.texture.role==='art')&&r.simBright!=='glow'));
      const additiveDraw=(r.texture&&r.texture.role==='art')?false:(H_.BlendSet===1||coneSparks);
      let tintRgb=p.rgb;
      if(r.simBright==='bolt'){
        // One solid layer, logical colour at or under 1. Never a white or grey core on top of the tint.
        const drawn=window.MMSimRules&&MMSimRules.boltDrawRgb?MMSimRules.boltDrawRgb(r):null;
        if(!drawn) continue;
        tintRgb=drawn;
      }
      const drawnPiece=({depth:c[2],tex:tx,additive:additiveDraw,lum:(r.simBright==='glow'||r.simBright==='bolt')?false:((stockGlow||H_.DiffuseMode===4)&&!(r.texture&&r.texture.mask)),lift:stockGlow&&r.simBright!=='glow',streak:streakOk,corners,uv:thin(cellUv(tx,fr0,fU,fV)),uv1:thin(cellUv(tx,fr1,fU,fV)),fb,
        col:(()=>{ let rgb=[tintRgb[0]*em*eMul*(1+LMglow),tintRgb[1]*em*eMul*(1+LMglow),tintRgb[2]*em*eMul*(1+LMglow)]; if((r.id==='sp_sparks'||r.id==='sp_glitter')&&!(r.texture&&r.texture.role==='art')&&Math.max(rgb[0],rgb[1],rgb[2])<0.08) rgb=[0.55,0.58,0.66]; let screen=r.id==='sp_sparks'?clipCol(rgb,1):spillCol(clipCol(rgb,0),0);
          // 1.8.4 B4 (Jay: "the pills with m30 its just the circle shape"): a tinted library look on an alpha-blended rule carries its
          // bevels and stamp in its grey (texlib pipeline.sculpt); a colour over 1 lifted the dark stamp to the body's brightness and
          // the piece read as a flat disc. Its colour is held at 1 (hue kept), so dark stays dark and highlights stay bright.
          if(!additiveDraw&&r.texture&&r.texture.mask&&String(key).startsWith('tl:')&&window.MMTexlibSim&&MMTexlibSim.holdShade) screen=MMTexlibSim.holdShade(screen);
          if(!dbg.shade) dbg.shade={}; if(!dbg.shade[r.id]) dbg.shade[r.id]={isLit:H_.IsLit?1:0,isSoft:H_.IsSoft?1:0,blend:+H_.BlendSet||0,diffuse:+H_.DiffuseMode||0,group:r.group||'',tune:r.tune&&r.tune.class||null,texture:(r.texture&&r.texture.name)||'',rgba:[+p.rgb[0].toFixed(4),+p.rgb[1].toFixed(4),+p.rgb[2].toFixed(4)],emissive:+(+p.emissive||0).toFixed(3),screen:screen.map(x=>+x.toFixed(4))};
          return screen.concat([p.alpha*cov*LMop*aMul]); })(),key,rule:r.id,pick:r.id==='sp_sparks'});
      if(r.floorSoft&&window.MMBfxFlipbookSim) items.push(...MMBfxFlipbookSim.soften(drawnPiece,r.floorSoft,p.lr,{depth:c[2],camera:G.hc,floorY:(G.hz+G.f*G.hc/c[2]-G.V.y)*k,perMetre:sc})); /* 1.8.9 animated cutouts */
      else items.push(drawnPiece); }
    // Blood FX tab tracer. The Tracers tab has its own gun camera; this is the streak on the kill preview.
    /* 1.7.5 tracerpreview 4 (Jay: "the tracer that plays before the blood hit looks janky"): OFF on the Blood FX preview (BFX_TRACER.on).
       It was not the gun's tracer: a 0.9 m stub from a fixed point beside the head (look.tail), not from the pistol on screen, up for
       0.06 s x Stay (2-4 frames, fewer on a slow PC, so it blinked or was skipped), and its smoke wisp is drawn from t=0, before any blood
       (blood starts about 0.02 s in) and frozen on screen while the page holds the pre-hit frame during a Gap. The tracer has one preview,
       the Tracers tab (also lent to the builder's tracer step); a click on the Blood FX preview still fires the pistol tracer (ped-shoot.js). */
    const look=BFX_TRACER.on?tracerLook(P, t, pv.light):null;
    if(look){
      let tx=window.MMSimTextures&&MMSimTextures.placeholder?{src:MMSimTextures.placeholder('tracer-line'),grid:{cols:1,rows:1}}:null;
      if(!tx) tx=TX.get('ptfx_glow_rgb');
      if(tx){
        // The streak is the ad44529 camera. The effects zoom must not move it or thin the line.
        let GT=G, kT=k;
        if(!G.rig&&!G.scene3d){ const tf=window.ModMakerPreview&&+ModMakerPreview.tracerFill; if(tf>0){ SKY_NEXT=skyNeed(P); GT=geometryAt(CAL,pv.distance,cw/ch,opts.ped,tf); kT=cw/GT.V.w; } }
        const projT=p=>{ const X=p[0]+GT.hit[0], Y=p[1]+GT.hit[1], Z=p[2]+GT.hit[2], d=GT.dist+Y; if(d<0.2) return null;
          return [(GT.tx+GT.f*(X-(GT.cx||0))/d-GT.V.x)*kT,(GT.hz-GT.f*(Z-GT.hc)/d-GT.V.y)*kT,d]; };
        const head=projT(look.head), tail=projT(look.tail);
        if(head&&tail){ const dx=tail[0]-head[0], dy=tail[1]-head[1], L=Math.hypot(dx,dy)||1;
          const ppm=GT.f/Math.max(0.3,(head[2]+tail[2])/2)*kT, half=tracerHalfPx(look.width, ppm, tracerZoom(GT, CAL)), nx=-dy/L*half, ny=dx/L*half;
          const soft=cellUv(tx,0,false,false), flat=[[0.5,0.5],[0.5,0.5],[0.5,0.5],[0.5,0.5]], depth=(head[2]+tail[2])/2;
          /* GAME LOOK (Dec 13 2026, MMTracerLookSim.game): the smoke is one faint thin wisp along the line (look.wisp), tinted by the smoke
             preset. The old puff cluster is drawn only when the look table is not loaded (look.wisp undefined). */
          if(look.wisp){ const hw=tracerHalfPx(look.wisp.width, ppm, tracerZoom(GT, CAL)), wx=-dy/L*hw, wy=dx/L*hw;
            items.push({depth:depth+1,tex:tx,additive:false,lum:false,lift:false,corners:[[head[0]+wx,head[1]+wy],[head[0]-wx,head[1]-wy],[tail[0]-wx,tail[1]-wy],[tail[0]+wx,tail[1]+wy]],uv:flat,uv1:flat,fb:0,col:look.wisp.rgb.concat([look.wisp.alpha]),key:'tracer-smoke',rule:'bullet_tracer_smoke'}); }
          else if(look.smoke&&look.wisp===undefined){ const smoke=tracerSmokeScreen(GT,CAL,kT,look);
            if(smoke){ const a=smoke.alpha, s=smoke.size;
            for(const c of smoke.centres){ const x=c[0], y=c[1];
              const corners=[[x-s,y-s],[x+s,y-s],[x+s,y+s],[x-s,y+s]];
              items.push({depth:depth+1,tex:tx,additive:false,lum:false,lift:false,corners,uv:soft,uv1:soft,fb:0,col:smoke.rgb.concat([a]),key:'tracer-smoke',rule:'bullet_tracer_smoke'}); } } }
          if(look.line&&look.pic&&window.MMTracerLookSim){ const pic={src:MMTracerLookSim.picture(look.pic.style,look.pic.word,look.pic.band,look.pic.rgb),grid:{cols:1,rows:1}}, puv=[[0,1],[1,1],[1,0],[0,0]], pa=look.game?look.fade:Math.min(0.9,0.55+0.2*Math.min(look.glow,1.5))*look.fade;
            const pc=[[head[0]+nx,head[1]+ny],[head[0]-nx,head[1]-ny],[tail[0]-nx,tail[1]-ny],[tail[0]+nx,tail[1]+ny]];
            items.push({depth:depth,tex:pic,additive:!look.alphaBlend,lum:false,lift:false,corners:pc,uv:puv,uv1:puv,fb:0,col:look.tint.concat([look.alphaBlend?look.fade*look.alpha:pa]),key:'tracer',rule:'bullet_tracer'}); }
          else if(look.line){ const uv=look.flat?flat:soft, alpha=look.game?look.fade:Math.min(0.72,0.4+0.18*Math.min(look.glow,1.5))*look.fade;
            /* 1.7.4 (C.9): the pack's Line fades in at the gun end (the tail here): the quad in slices with the taper's alpha at each corner */
            const quads=(cx,cy)=>look.taper?taperQuads(head,tail,cx,cy):[{corners:[[head[0]+cx,head[1]+cy],[head[0]-cx,head[1]-cy],[tail[0]-cx,tail[1]-cy],[tail[0]+cx,tail[1]+cy]],am:null}];
            for(const q of quads(nx,ny)) items.push({depth:depth,tex:tx,additive:!look.alphaBlend,lum:!!look.lum,lift:false,corners:q.corners,am:q.am,uv,uv1:uv,fb:0,col:look.tint.concat([look.alphaBlend?look.fade*look.alpha:alpha]),key:'tracer',rule:'bullet_tracer'}); /* Glow Off: normal blending, the line covers what is behind it */
            if(look.core){ const cx=nx*look.coreFrac, cy=ny*look.coreFrac; /* Glow On: the burnt pale core over the coloured edge */
              for(const q of quads(cx,cy)) items.push({depth:depth,tex:tx,additive:true,lum:!!look.lum,lift:false,corners:q.corners,am:q.am,uv,uv1:uv,fb:0,col:look.core.concat([alpha]),key:'tracer',rule:'bullet_tracer'}); } } } } }
    // sort far -> near (alpha correctness); batch consecutive items that share texture + blend
    const layerOf=drawLayer;
    const ordered=items.slice().sort((a,b)=>(layerOf(a)-layerOf(b))||(b.depth-a.depth));
    const batches=[]; for(const it of ordered){ let b=batches[batches.length-1];
      if(!b||b.solid||it.solid||b.src!==it.tex.src||b.additive!==it.additive||b.lum!==it.lum||b.lift!==it.lift){ b={src:it.tex.src,additive:it.additive,lum:it.lum,lift:!!it.lift,list:[],key:it.key,onTaint:e=>{ if(dbg.errors.length<12) dbg.errors.push('texture '+it.key+': '+e.message); TX.markPlaceholder(it.key); }}; if(it.solid) b.solid=it.solid; batches.push(b); }
      b.list.push(it); }
    for(const b of batches){ if(b.solid) continue; const v=new Float32Array(b.list.length*66); let o=0;
      for(const it of b.list){ const u=it.uv, u1=it.uv1||it.uv; const idx=[0,1,2,0,2,3];
        for(const i of idx){ const [x,y]=toClip(it.corners[i][0],it.corners[i][1]); v[o++]=x; v[o++]=y; v[o++]=u[i][0]; v[o++]=u[i][1]; v[o++]=u1[i][0]; v[o++]=u1[i][1]; v[o++]=it.col[0]; v[o++]=it.col[1]; v[o++]=it.col[2]; v[o++]=it.col[3]*(it.am?it.am[i]:1); v[o++]=it.fb; } } /* am: an alpha multiplier per corner (the tracer's gun-end taper) */
      b.verts=v; }
    if(R.lost()){ fallBack('context lost'); return sim; }
    const skyHole=!!(document.body&&document.body.classList.contains('sky-beta-on'));
    R.draw(batches,Object.assign({},SC,opts.ped?opts.ped.drawHooks():null,{clearSky:skyHole})); if(cam&&!R.solids) pv.dirty=true; // ped preview hook 4; the card refused the 3D pieces: once more, as triangles
    // nothing-drawn fallback: particles should be on screen but the canvas reads black (lost context, broken driver/compositor path)
    // readPixels waits for the GPU to finish the frame, so once a frame at this canvas size reads non-black it stops probing
    const live=items.filter(i=>i.key!=='decal').length;
    if(live>0&&!FB){ if(R.lost()){ fallBack('context lost'); }
      else if(dbg.bgOk&&!dbg.drawnOk){ const pr=R.probe(cw*0.3,ch*0.2,cw*0.4,ch*0.5); dbg.probe=pr; dbg.probes=(dbg.probes||0)+1;
        if(pr===0){ const drawn=items.filter(i=>i.key!=='decal'); const streakLive=drawn.length>0&&drawn.every(i=>i.streak);
          if(streakLive) dbg.emptyRun=0; else { dbg.emptyRun=(dbg.emptyRun||0)+1; pv.dirty=true; if(dbg.emptyRun>=SC.emptyFrames) fallBack('nothing drawn for '+dbg.emptyRun+' frames'); } }
        else { dbg.emptyRun=0; if(pr>0) dbg.drawnOk=true; } } }
    dbg.items=items.length; dbg.batches=batches.length; dbg.geo={dist:G.dist,camDist,pxPerM:G.m2v*k,hit:G.hit,cx:G.cx,rig:!!G.rig,victimM:G.rig?G.victimM:null,f:G.f,hc:G.hc,tx:G.tx,hz:G.hz,aim:G.aim||null}; // 1.7.6: hz + aim ('x' | 'xy' = the rig camera looks at the victim, preview-rig-aim.js)
    return sim;
  }
  function cellUv(tx,f,fu,fv){ const g=tx.grid||{cols:1,rows:1}, n=g.cols*g.rows; f=((Math.round(f)%n)+n)%n; const cx=f%g.cols, cy=Math.floor(f/g.cols);
    const w=tx.src.width||1, h=tx.src.height||1, iu=0.5/w, iv=0.5/h; // half-texel inset, cells by grid position (fractional cells ok)
    let u0=cx/g.cols+iu, u1=(cx+1)/g.cols-iu, v0=cy/g.rows+iv, v1=(cy+1)/g.rows-iv; if(fu) [u0,u1]=[u1,u0]; if(fv) [v0,v1]=[v1,v0];
    return [[u0,v0],[u1,v0],[u1,v1],[u0,v1]]; }
  let FB=null; // drawn 2D preview after a fallback
  function fallBack(why){ if(FB||!MP) return; dbg.fallback=why; console.warn('[ModMaker sim] falling back to the drawn preview:',why);
    running=false; if(raf){ cancelAnimationFrame(raf); raf=0; } if(bgPv) bgPv.stop(); canvas.remove(); const dv=document.getElementById('pv-sim-dev'); if(dv) dv.remove();
    FB=MP(Object.assign({},opts,{label:'Drawn preview. In-game look can differ.'})); FB.set('preview-playing',pv.playing); FB.set('preview-loop',pv.loop); FB.set('preview-gap',pv.gap); FB.set('preview-distance',pv.distance); FB.start(); api.kind='drawn-fallback'; }
  const send=P=>{ pv.dirty=false; const D0=plan(P).D; try{ frame(pv.idle>0?D0:Math.min(pv.t,D0),pv.idle>0||pv.over,P); }catch(e){ dbg.errors.push('frame: '+e.message); console.warn('[ModMaker sim]',e); }
    const L=plan(P), D=L.D; opts.onFrame&&opts.onFrame(null,{t:Math.min(pv.t,D),duration:D,gameEnd:L.gameEnd,falls:L.falls,hit:pv.hit,playing:pv.playing,label:opts.label||'Live sim · engine values. In-game look can differ.'}); };
  const tick=(now)=>{ now=now||performance.now(); const dt=Math.min(.1,(now-last)/1000), P=opts.getParams()||{}; last=now; // 1.8.8: read once a frame (app.js builds a new object each time)
    if(FREEZE!=null&&pv.playing){ if(pv.t!==FREEZE||pv.idle){ pv.t=FREEZE; pv.idle=0; pv.dirty=true; } }
    else if(pv.playing&&waitFrom&&performance.now()-waitFrom<400) pv.dirty=true; // 1.9.2: the last frame is held (notYet), so the time stands still: the pick is seen from its first moment
    else if(pv.playing){ if(pv.idle>0){ pv.idle-=dt*pv.speed; if(pv.idle<=0){ pv.idle=0; pv.t=0; nextHit(); } pv.dirty=true; }
      else { const D=plan(P).D; pv.t+=dt*pv.speed; if(pv.t>=D){
        // Gap 0 means the hit restarts at once. Leaving t pinned at the end waited on the page, and a blocked bridge call never got there.
        if(pv.loop&&!(+pv.gap>0)){ pv.t=0; pv.idle=0; nextHit(); }
        else { pv.t=D; if(pv.loop) pv.idle=pv.gap; else { pv.playing=false; pv.over=true; pv.ranOut=!firstDone; } } } pv.dirty=true; } }
    else { const k=JSON.stringify(P); if(k!==pv.holdKey){ pv.holdKey=k; pv.dirty=true; } } // real-fx used to miss the cache and redraw the same frame for seconds after a drag
    if(!firstDone) firstLoop(P);
    newMotion(P);
    if(pv.dirty) send(P); };
  function kick(){ if(running&&!raf) raf=requestAnimationFrame(loop); }
  const covered=()=>window.ModMakerPreview&&ModMakerPreview.covered&&ModMakerPreview.covered();
  const rests=()=>covered()||!!(window.ModMakerPreview&&ModMakerPreview.beneath&&ModMakerPreview.beneath()); // the loop also stops while other windows cover the app; frameAt() does not
  let wanted=false, lastStep=0;
  function loop(now){
    raf=0;
    if(!running||rests()) return;
    const t=now||performance.now();
    if(t-lastStep<16){ kick(); return; } // cap at 60fps; a hidden window never schedules this
    lastStep=t;
    const wall=performance.now(); smoothFrame(wall); if(pv.dirty) smoothPaint(wall); tick(t);
    if(running&&(pv.playing||pv.dirty||pv.idle>0||(!firstDone&&firstState()==='loading'))) kick();
  }
  if(window.ModMakerPreview&&ModMakerPreview.watchIdle) ModMakerPreview.watchIdle(off=>{ if(off){ if(raf){ cancelAnimationFrame(raf); raf=0; } } else if(wanted){ last=performance.now(); pv.dirty=true; kick(); } });
  if(opts.dev||/[?&]dev=1\b/.test(location.search)) devPanel();
  function devPanel(){ // internal only: fake-HDR / emissive tuning (TODO-calibrate items)
    const box=document.createElement('div'); box.className='pv-sim-dev'; box.id='pv-sim-dev';
    Object.assign(box.style,{position:'absolute',right:'8px',top:'8px',zIndex:'5',background:'rgba(10,10,20,.88)',color:'#dfe3ff',font:'11px/1.4 system-ui,sans-serif',padding:'8px 10px',borderRadius:'8px',pointerEvents:'auto',width:'210px'});
    const rows=[['exposure','Exposure (alpha rules)',0.02,1,0.01],['exposureAdd','Exposure (additive rules)',0.05,3,0.05],['minPx','Min sprite half-width px',0.3,2,0.05],['sparkMinPx','Spark min half-width px',0.3,4,0.05],['sparkTexMinPx','Texture spark min half-width px',0.5,6,0.1],['sparkMinCov','Spark min brightness share',0.2,1,0.05],['userArt','Sign + PNG brightness',0.2,2,0.05],['spill','Highlight spill to white',0,1.5,0.05],['smokeAlpha','Smoke alpha x',0.05,1.5,0.05],['smokeExposure','Smoke glow x',0.1,2,0.05],['sparkVisibleS','Spark visible s',0.05,1.2,0.01],['sparkStretch','Spark stretch x',0,1.5,0.05],['sparkExposure','Spark glow x',0.2,8,0.1],['sparkClip','Spark channel clip',0.5,4,0.05],['lodScale','LOD grow x',0,1,0.05],['bloom','Bloom (fake HDR)',0,2,0.05],['bloomThreshold','Bloom threshold',0.2,3,0.05],['litAmbient','Lit ambient',0,1.5,0.05],['bloodSizeScale','Blood size scale',0.02,1,0.01],['knee','Tonemap knee',0.3,0.98,0.01],['distanceM','LOD distance m (0 = camera)',0,90,1]];
    box.innerHTML='<b>Sim dev (internal)</b>'+rows.map(([k,l,a,b,s])=>`<label style="display:block;margin-top:4px">${l} <span id="pv-sim-dev-${k}-v"></span><input id="pv-sim-dev-${k}" type="range" min="${a}" max="${b}" step="${s}" style="width:100%"></label>`).join('')+'<pre id="pv-sim-dev-info" style="margin:4px 0 0;white-space:pre-wrap;font-size:10px;opacity:.8"></pre>';
    (stage||document.body).appendChild(box);
    rows.forEach(([k])=>{ const i=box.querySelector('#pv-sim-dev-'+k), out=box.querySelector('#pv-sim-dev-'+k+'-v'); i.value=SC[k]==null?0:SC[k]; out.textContent=i.value;
      i.addEventListener('input',()=>{ SC[k]=k==='distanceM'?(+i.value||null):+i.value; out.textContent=i.value; pv.dirty=true; }); });
    setInterval(()=>{ const inf=box.querySelector('#pv-sim-dev-info'); if(inf){ const sm=smoothSummary(); inf.textContent=`rules: ${dbg.rulesSource}\nGL${R.version} ${R.hdrFormat}\nparticles: ${Object.values(dbg.lastCounts).reduce((a,b)=>a+b,0)} · batches ${dbg.batches}\n`+(sm.enabled?`frame ms median ${sm.medianMs==null?'':sm.medianMs.toFixed(1)} p95 ${sm.p95Ms==null?'':sm.p95Ms.toFixed(1)} long ${sm.longFrames}\ninput ms median ${sm.inputMedianMs==null?'':sm.inputMedianMs.toFixed(1)} p95 ${sm.inputP95Ms==null?'':sm.inputP95Ms.toFixed(1)}`:'frame timing off (?smooth=1)'); } },500);
  }
  const api={
    start(){ wanted=true; if(!running){ running=true; last=performance.now(); pv.dirty=true; } if(!covered()) kick(); },
    stop(){ wanted=false; running=false; if(raf){ cancelAnimationFrame(raf); raf=0; } if(bgPv) bgPv.stop(); },
    dirty(){ pv.dirty=true; kick(); },
    rulesNow(P){ try{ const r=getRules(P||(opts.getParams?opts.getParams():{})); return (r&&r.rules||[]).filter(Boolean).map(x=>({id:x.id,disabled:!!x.disabled,aim:!!(window.MMSim&&window.MMSim.aimFor(x))})); }catch(e){ return null; } },   // checks only (aim: the sim's own velocity-model pick)
    setCalibration(over){ CAL=MP.mergeCalibration(over||null); if(over&&over.sim) Object.assign(SC,over.sim); bgKey=''; pv.dirty=true; return {ok:true}; },
    calibration(){ return Object.assign(JSON.parse(JSON.stringify(CAL)),{sim:Object.assign({},SC)}); },
    state(){ const s3=window.MMPreviewCamera&&MMPreviewCamera.scene; return {playing:pv.playing,loop:pv.loop,gap:pv.gap,speed:pv.speed,distance:pv.distance,hit:pv.hit,seedMode,seed:pv.seed,scene:s3&&s3.on?'3d':'classic',sky:s3?s3.sky:'sunset',camHeight:s3?s3.ch:1.1,fov:s3?s3.vfov:42}; },
    set(name,value){
      if(name==='preview-seed'){ seedMode=value==='fixed'?'fixed':'random'; if(seedMode==='fixed') pv.seed=pv.hit; FB&&FB.set('preview-seed',seedMode); pv.dirty=true; kick(); return {ok:true}; }
      if(name==='preview-seed-value'){ seedMode='fixed'; pv.seed=Math.max(1,Math.round(+value)||1); pv.dirty=true; kick(); return {ok:true}; }   // webui --record-preview
      if(name==='preview-playing'||name==='preview-time') pv.ranOut=false;
      // Play after the end (Loop off, or the timeline dragged to its end) and Loop on after the end play the hit again; a paused hit goes on
      if(name==='preview-playing'){ if(value&&!pv.playing&&FREEZE==null&&!(pv.idle>0)&&(pv.over||pv.t>=plan().D-1e-6)) startOver(); else pv.playing=!!value; }
      else if(name==='preview-loop'){ pv.loop=!!value; if(pv.loop&&pv.over&&FREEZE==null) startOver(); }
      else if(name==='preview-gap') pv.gap=+value;
      else if(name==='preview-speed') pv.speed=+value; else if(name==='preview-distance') pv.distance=value;
      else if(name==='preview-light'){ pv.light=value==='night'?'night':'day'; bgKey=''; }
      else if(name==='preview-scene'||name==='preview-sky'||name==='preview-cam-height'||name==='preview-fov'){ const r=MP&&MP.setScene?MP.setScene(name,value):{ok:false,error:'Unknown preview setting '+name}; if(!r.ok) return r; bgKey=''; } // Blood FX 3D scene (shared state in preview-scene.js)
      else if(name==='preview-time'){ pv.t=Math.max(0,Math.min(plan().D,+value)); pv.idle=0; pv.playing=false; pv.over=false; }
      else return {ok:false,error:'Unknown preview setting '+name};
      pv.dirty=true; kick(); return {ok:true}; },
    replay(){ pv.ranOut=false; startOver(); kick(); return {ok:true}; },
    // Resizing the canvas clears it. While the build screen covers the preview, leave the last picture (the loop looks before every tick).
    frameAt(t){ if(covered()) return null; return frame(t); },
    rules(){ return getRules(opts.getParams()||{}); }, hostSays,
    setRealFx(fx){ opts.realFx=fx||null; firstDone=!firstState(); rulesKey=''; rules=null; hostLast=null; if(TX&&TX.reloadHost) Promise.resolve(TX.reloadHost()).catch(function(){}); pv.dirty=true; kick(); return {ok:true}; },
    debug(){ return Object.assign({glVersion:R.version,hdr:R.hdrFormat,textures:TX.info(),simCalibration:Object.assign({},SC),smooth:smoothSummary()},JSON.parse(JSON.stringify(dbg))); },
    canvas, kind:'sim', fallBack
  };
  // after a fallback every call goes to the drawn preview
  ['start','stop','dirty','setCalibration','calibration','state','set','replay'].forEach(k=>{ const own=api[k]; api[k]=(...a)=>FB&&FB[k]?FB[k](...a):own(...a); });
  return api;
};
window.ModMakerSimPreview.finish=createFinish;
window.ModMakerSimPreview.supported=()=>!!(window.MMSimGL&&window.MMSimGL.supported()&&window.MMSimRules&&window.MMSim&&window.MM_SIM_BASE);
window.ModMakerSimPreview.signMotion=signMotion; window.ModMakerSimPreview.spinSquash=spinSquash; window.ModMakerSimPreview.signSpin=signSpin; window.ModMakerSimPreview.streakHeading=streakHeading; window.ModMakerSimPreview.sparkFit=sparkFit; window.ModMakerSimPreview.SIGN_MOTIONS=SIGN_MOTIONS;
window.ModMakerSimPreview.defaults=()=>Object.assign({},SIM_CALIBRATION);
window.ModMakerSimPreview.shadeMul=shadeMul;
window.ModMakerSimPreview.hueHeld=hueHeld;
window.ModMakerSimPreview.smooth={enable(on){ SMOOTH.on=!!on; if(!on){ SMOOTH.frames.length=0; SMOOTH.marks.length=0; SMOOTH.last=0; } return smoothSummary(); },mark:smoothMark,summary:smoothSummary};
/* 1.7.5: the Blood FX kill preview draws no tracer streak / wisp (see frame()). tracerLook stays: tests and a dev check can flip .on. */
const BFX_TRACER={on:false};
window.ModMakerSimPreview.bfxTracer=BFX_TRACER;
function tracerSet(P, key){ const v=P[key]; return v!=null&&v!==''; }
/* Picked RGB with the brightest channel at 1, same as the game tracer. */
function tracerRgb(colour){
  if(colour==='rgb') return [1,1,1]; /* RGB Cycle: the colour keys are white, the rainbow is in the picture (white at the gun end) */
  const m=/^#?([0-9a-fA-F]{6})$/.exec(String(colour||''));
  let rgb=[1,0.824,0.478];
  if(m){ const n=parseInt(m[1],16); rgb=[(n>>>16&255)/255,(n>>>8&255)/255,(n&255)/255]; }
  const peak=Math.max(rgb[0],rgb[1],rgb[2]);
  return peak>0?rgb.map(c=>c/peak):[1,1,1];
}
/* Screen half-width of the streak. width is metres (the game quad is about 0.03 m).
   ppm is this camera's pixels per metre. zoom (default 1) is the v2 magnification of the stock scene,
   so the hairline pad grows with the rest of the 19e06a3 picture. */
function tracerHalfPx(widthM, ppm, zoom){
  const z=zoom>0?zoom:1, ppm0=(+ppm||0)/z;
  return (Math.max(0.7,(+widthM||0)*ppm0*0.5)+0.5)*z;
}
/* How many times this camera magnifies the stock framing. 1 on the stock camera, V2_FILL when v2 is on. */
function tracerZoom(G, CAL){
  const cam=CAL&&CAL.camera;
  if(!G||!cam||!(G.cs>0)||!G.V) return 1;
  const dMid=cam.distanceM&&cam.distanceM.mid, dist=G.dist>0?G.dist:dMid;
  if(!(dMid>0)||!(dist>0)||!(cam.pedScreenFractionAtMid>0)) return 1;
  const stock=cam.pedScreenFractionAtMid*dMid/dist*G.V.h/PED_H;
  return stock>0?G.cs/stock:1;
}
/* Puff centres in screen pixels. head is the impact, tail is the muzzle.
   The run is the 19e06a3 cluster: 24 px long, at least 22 px off the line, behind the
   muzzle and clear of the head. Nothing here is scaled by the camera zoom.
   With the city in view the cluster sits on the grey building at the muzzle end of the
   streak. The roof edge is not enough: the core is set 24 px into the wall so it is on
   the building, still inside the frame. */
function tracerPuffCentres(head, tail, smokeAmt, zoom, scene){
  const hx=head[0], hy=head[1], tx=tail[0], ty=tail[1];
  const dx=tx-hx, dy=ty-hy, L=Math.hypot(dx,dy)||1, ux=dx/L, uy=dy/L, px=-uy, py=ux;
  const n=Math.max(2,Math.min(6,Math.round(3*(+smokeAmt>0?+smokeAmt:1))));
  const keep=L*(0.05/0.07), gap=tracerPuffCentres.clear+10, step=24;
  const placed=scene&&scene.G&&scene.k&&placeAtMuzzle(hx,hy,ux,uy,L,n,step,gap,scene);
  if(placed) return placed;
  const out=[];
  for(let i=0;i<n;i++){ const f=n===1?0:i/(n-1); let along=L+8+f*step; if(along<keep+tracerPuffCentres.clear) along=keep+tracerPuffCentres.clear;
    out.push([hx+ux*along+px*gap, hy+uy*along+py*gap]); }
  return out;
}
tracerPuffCentres.clear=12;
function placeAtMuzzle(hx,hy,ux,uy,L,n,step,gap,scene){
  const api=window.ModMakerPreview, bands=api&&api.cityBands?api.cityBands():null;
  if(!bands||!bands.length) return null;
  const G=scene.G, k=scene.k, cw=G.V.w*k, ch=G.V.h*k, pad=scene.pad>4?scene.pad:8;
  let px=uy, py=-ux; if(py<0){ px=-px; py=-py; } // the building side of the line
  const onWall=(x,y)=>{ const sx=G.V.x+x/k, sy=G.V.y+y/k; if(sy<0||sy>=468) return false;
    for(let i=0;i<bands.length;i++){ const b=bands[i]; if(sx<b.x||sx>=b.x+b.w||sy<b.y||sy>=b.y+b.h) continue;
      let hole=false; for(let w=0;w<b.wins.length;w++){ const r=b.wins[w]; if(sx>=r[0]&&sx<r[0]+7&&sy>=r[1]&&sy<r[1]+9) hole=true; }
      if(!hole) return true; }
    return false; };
  const spot=t=>{ const x=hx+ux*L*t, y=hy+uy*L*t; let side=null;
    // The first wall pixel is the roof edge. A few pixels further puts the 24 px core on the grey wall, not in the sky.
    for(let d=gap;d<=88;d++) if(onWall(x+px*d, y+py*d)){ side=d+24; break; }
    if(side==null) return null;
    const cx=x+px*side, cy=y+py*side;
    if(cx<pad||cy<pad||cx>cw-pad||cy>ch-pad) return null;
    if(Math.hypot(cx-hx,cy-hy)<pad+16) return null;
    return {t:t, side:side, cx:cx, cy:cy}; };
  const hits=[];
  for(let t=0.97;t>=0.4;t-=0.01){ const s=spot(+t.toFixed(4)); if(s) hits.push(s); }
  if(!hits.length) return null;
  // The muzzle-most grey building the streak actually passes. A deeper side is a lower roof past the tail, in the sky gap.
  let best=hits[0].side; for(const h of hits) if(h.side<best) best=h.side;
  let anchor=null; for(const h of hits) if(h.side<=best+8){ anchor=h; break; }
  const out=[];
  for(let i=0;i<n;i++){
    const f=n===1?0:i/(n-1);
    let s=spot(anchor.t-(f*step)/L);
    if(!s){ for(let g=1;g<=6&&!s;g++) s=spot(anchor.t-(f*step)/L-g*0.01); }
    const p=s||anchor;
    out.push([p.cx,p.cy]);
  }
  return out;
}
/* White at 0.84, half-size exactly the 19e06a3 size (24 at amount 1). The camera zoom does not grow it:
   a 2.7 puff covered the head and the line. */
function tracerPuffStyle(smokeAmt, smokeFade, zoom){
  const amt=+smokeAmt>0?+smokeAmt:1, fade=smokeFade==null?1:+smokeFade;
  return {rgb:[1,1,1], alpha:Math.min(0.88,0.84*amt)*fade, size:16+8*amt};
}
/* Screen point of a world point. Same projection the kill-preview streak uses. */
function worldProj(G, k){
  return p=>{ const X=p[0]+G.hit[0], Y=p[1]+G.hit[1], Z=p[2]+G.hit[2], d=G.dist+Y; if(d<0.2) return null;
    return [(G.tx+G.f*(X-(G.cx||0))/d-G.V.x)*k,(G.hz-G.f*(Z-G.hc)/d-G.V.y)*k,d]; };
}
/* The puff is a screen-space sprite on the same camera as the streak, at the 19e06a3 half-size,
   anchored on the building at the muzzle. The line width still follows the camera zoom. */
function tracerSmokeScreen(G, CAL, k, look){
  if(!look||!look.smoke||!G) return null;
  const proj=worldProj(G, k), head=proj(look.head), tail=proj(look.tail);
  if(!head||!tail) return null;
  const z=tracerZoom(G, CAL), puff=tracerPuffStyle(look.smokeAmt, look.smokeFade, z);
  return {rgb:puff.rgb.slice(), alpha:puff.alpha, size:puff.size, zoom:z, centres:tracerPuffCentres([head[0],head[1]],[tail[0],tail[1]], look.smokeAmt, z, {G:G,k:k,pad:puff.size})};
}
/* Blood FX kill preview. The effect origin is the ped's head, so the streak ends there.
   GAME LOOK (Dec 13 2026): the numbers come from MMTracerLookSim.game (tracer-look-sim.js), the one table every tracer preview reads.
   The whole line is there for the game's tracer life (0.06 s x Stay) and fades with the rule's own opacity keys; it does not fly.
   Width is the game quad (0.024 m) times the share of it that shows. New look, Glow On: a coloured edge with a burnt pale core
   (two additive quads); Glow Off or a dark colour: normal blending, the colour lit by Day / Night (light). The old look (glow slider)
   keeps its lifted tint. The line runs across the view: a line that only changes Y sits on the camera axis and draws no pixels.
   Smoke is one faint thin wisp along the line for about 0.3 s (wisp), tinted by the smoke preset; none when tracer-smoke is off.
   The Tracers tab keeps its own gun camera. */
function tracerLook(P, t, light){
  P=P||{};
  const LS=typeof window!=='undefined'&&window.MMTracerLookSim, GL=LS&&LS.game||null;
  const E=LS?LS.effective(P):null; /* 1.7.1: Style / Thickness / Stay */
  const asked=!!(E||P['tracer-color']||P['tracer-rgb']==='on'||P['tracer-rgb']==='shot'||tracerSet(P,'tracer-length')||tracerSet(P,'tracer-glow-pct')||tracerSet(P,'tracer-glow')||tracerSet(P,'tracer-smoke')||tracerSet(P,'tracer-smoke-amount')||tracerSet(P,'tracer-smoke-preset')||P['tracer-plain-smoke']==='on');
  /* flash = seconds the line is up: MMTracerLookSim.game.LIFE_S x Stay (0.06 is that same number, used only where the table is not loaded) */
  const flash=GL?GL.life(E):0.06*(E?E.stay*(E.lifeScale||1):1), smokeHold=GL?GL.SMOKE.lifeS:0.3;
  if(!asked||!(t<Math.max(smokeHold,flash))) return null;
  const plain=P['tracer-plain-smoke']==='on';
  let glow=1;
  if(tracerSet(P,'tracer-glow-pct')&&isFinite(+P['tracer-glow-pct'])) glow=Math.max(0,Math.min(100,+P['tracer-glow-pct']))/100;
  else if(tracerSet(P,'tracer-glow')&&isFinite(+P['tracer-glow'])) glow=+P['tracer-glow'];
  const length=Math.max(0.25,Math.min(4,(tracerSet(P,'tracer-length')?+P['tracer-length']:1)*(E&&E.lengthScale||1))); /* a server texture's lengthScale multiplies the person's length (tracer_ui.view) */
  const amt=tracerSet(P,'tracer-smoke-amount')?+P['tracer-smoke-amount']:1;
  const SM=GL?GL.smoke(P):null;
  const smoke=t<smokeHold&&(SM?SM.on:(P['tracer-smoke']!=='off'&&P['tracer-smoke']!==false&&isFinite(amt)&&amt>0));
  const line=!plain&&t<flash;
  if(!line&&!smoke) return null;
  const shotSeed=Math.round(((typeof performance!=='undefined'?performance.now():0)/1000-t)*20); /* the same number for the whole life of one shot */
  const isShot=!!(LS&&(E?E.shot:P['tracer-rgb']==='shot'));
  const colour=isShot?LS.shotHex(shotSeed):E?E.colour:(P['tracer-rgb']==='on'?'rgb':(P['tracer-color']||'#FFD27A')); /* 1.7.3 RGB Cycle (tracer-rgb shot): one colour per shot */
  const fade=GL?GL.fade(t/flash,E):(t<=flash*0.4?1:Math.max(0,(flash-t)/(flash*0.6)));
  const smokeFade=t<0.18?1:Math.max(0,(smokeHold-t)/(smokeHold-0.18));
  /* Glow switch (new look): on = additive, burnt core; no switch saved = additive at the pack's low glow; off = normal blending, the
     colour lit by the scene, so black is black. The old look keeps its slider. */
  let alphaBlend=!!(E&&E.draw==='off'); /* Glow Off, or a dark colour whatever the switch says */
  if(E) glow=E.draw==='on'?1:0;
  const g=Math.min(Math.max(glow,0),1.6);
  const lift=0.58+0.28*g, cap=0.72+0.22*g, raw=tracerRgb(colour).map(c=>c*lift), peak=Math.max(raw[0],raw[1],raw[2],1e-4);
  const rainbow=!!(E?E.rgb:(P['tracer-rgb']==='on'&&LS)); /* 1.7.4 standard RGB (clip A): the line is drawn with the rainbow picture (the hue wheel along it, the white band at the gun end unless Start: Black) times the colour key at this moment of the life (rgbKey). Also the old look with RGB saved */
  const rgbKey=rainbow&&LS&&LS.rgbKeyAt?LS.rgbKeyAt(Math.min(1,t/flash)):[1,1,1];
  let tint=rainbow?rgbKey.map(c=>c*(alphaBlend?1:cap)):alphaBlend?tracerRgb(colour):(peak>cap?raw.map(c=>c*cap/peak):raw);
  const pic=E&&(E.style!=='line'||rainbow)?{style:E.style,word:E.word,band:E.band,rgb:rainbow?(E.rgbPic||true):false}:(!E&&rainbow)?{style:'line',word:'',band:true,rgb:'black'}:null, tk=E?E.thickness*E.bold*(pic&&E.style!=='line'?(E.tex?E.tex.simWidth:2.6):1):1; /* only where the game table is not loaded; with it the width is GL.widthFrac (a server texture's sim.width included) */ /* E.bold: a dark colour's wider baseline, the standard RGB's zoom 6 */
  let width=0.028*(0.85+0.35*Math.min(Math.max(glow,0),1.8))*tk, core=null, coreFrac=1, alpha=1, game=false, wisp;
  if(GL){
    const QUAD_M=GL.QUAD_M, sp=GL.smokePaint(smoke?SM:null,light,t);
    wisp=sp?{rgb:sp.rgb,alpha:sp.alpha,width:QUAD_M*sp.widthFrac/GL.CELL_FRAC}:null;
    if(E){ game=true; const PT=GL.paint(E,rainbow?[1,1,1]:(GL.hexRgb(colour)||[1,1,1]),light,{ageS:t,flash:P['tracer-muzzle-flash']!=='off',own:isShot});
      alphaBlend=PT.blend==='normal'; alpha=PT.alpha; width=QUAD_M*PT.widthFrac/GL.CELL_FRAC;
      if(rainbow) tint=PT.core.map((c,i)=>c*rgbKey[i]); /* the rainbow picture carries the hues along the line, the tint its colour key over the life and its strength (weak by day when it glows) */
      else if(pic||alphaBlend) tint=PT.core.slice();
      else { tint=PT.edge.slice(); core=PT.core.slice(); coreFrac=PT.coreFrac; } }
    else width=QUAD_M*GL.SHOWN.add*(0.85+0.35*Math.min(Math.max(glow,0),1.8)); /* the old look: the glow slider still widens and lifts the line */ }
  const taper=!pic&&!rainbow&&!!(LS&&LS.tapers&&LS.tapers(P)); /* 1.7.4 (C.9) the gun-end taper of the plain line (Wave / Your word carry it in their picture) */
  return {line, colour, length, glow, pic, alphaBlend, width, smoke, smokeAmt:isFinite(amt)&&amt>0?amt:1, fade, smokeFade, lum:false, flat:true, flash, tint, core, coreFrac, alpha, game, wisp, taper, head:[0.02,-0.03,0], tail:[-length*0.9,-0.16,-0.15]};
}
/* the streak quad (head = the hit end, tail = the gun end, half-width cx / cy) in slices: GUN_TAPER of it from the tail in 6 slices whose corners
   carry the taper's alpha (am, MMTracerLookSim.taperAt), then the rest at full strength */
function taperQuads(head,tail,cx,cy){ const LS=window.MMTracerLookSim, T=LS.GUN_TAPER, N=6, at=s=>[tail[0]+(head[0]-tail[0])*s,tail[1]+(head[1]-tail[1])*s];
  const q=(a,b,fa,fb)=>{ const A=at(a), B=at(b); return {corners:[[B[0]+cx,B[1]+cy],[B[0]-cx,B[1]-cy],[A[0]-cx,A[1]-cy],[A[0]+cx,A[1]+cy]],am:[fb,fb,fa,fa]}; };
  const out=[]; for(let i=0;i<N;i++){ const a=T*i/N, b=T*(i+1)/N; out.push(q(a,b,LS.taperAt(a),LS.taperAt(b))); } out.push(q(T,1,1,1)); return out; }
/* Name-tag glow pulse. Real-fx often has one huge emissive key, so scaling it stays clipped white.
   This is the same curve as the export (baseline 2), played over the tag's life, for a picture or typed text.
   Motions that already write the glow keys stay off. 1.7.4 tagglow: the export's pulse keys with the opening steadied
   (host_motion.steady_sign_glow; resolve.js signGlowKeys + steadySignGlow): the tag opens at 1, not 2 (a flash). */
function signGlow(P, lr){
  if(!P||P['timing-pulse']!==true) return null;
  const m=P['sign-motion']||'rise';
  if(m==='punch'||m==='expand'||m==='glow-flicker'||m==='grow') return null;
  const R=window.MMSimRules;
  const keys=R&&R.signGlowKeys&&R.steadySignGlow?R.steadySignGlow(R.signGlowKeys(P)).map(k=>[k[0],k[1]]):[[0,2],[0.15,2],[0.35,2.7],[0.55,1.8],[0.75,2.5],[1,1.5]];
  const t=Math.max(0,Math.min(1,+lr||0));
  let g=keys[keys.length-1][1];
  for(let i=1;i<keys.length;i++){ const a=keys[i-1], b=keys[i]; if(t<=b[0]){ const f=(t-a[0])/Math.max(1e-6,b[0]-a[0]); g=a[1]+(b[1]-a[1])*f; break; } }
  return g/2;
}
window.ModMakerSimPreview.geometry=geometry;
window.ModMakerSimPreview.hoverGeometry=hoverGeometry; window.ModMakerSimPreview.hoverReach=hoverReach;   // tests: the frame loop's camera
window.ModMakerSimPreview.rigGeometry=function(CAL,rig,aspect,ped){ RIG_NEXT=rig; return geometry(CAL,'near',aspect,ped); }; // tests: the frame loop's rig camera (frame() hands the rig over the same way)
window.ModMakerSimPreview.tracerLook=tracerLook;
window.ModMakerSimPreview.taperQuads=taperQuads;   /* 1.7.4: the gun-end taper slices (tests/test_174_tracer_taper.js) */
window.ModMakerSimPreview.tracerHalfPx=tracerHalfPx;
window.ModMakerSimPreview.tracerZoom=tracerZoom;
window.ModMakerSimPreview.tracerPuffCentres=tracerPuffCentres;
window.ModMakerSimPreview.tracerPuffStyle=tracerPuffStyle;
window.ModMakerSimPreview.tracerSmokeScreen=tracerSmokeScreen;
window.ModMakerSimPreview.signGlow=signGlow;
// 1.2.5 test1: the rules the JS sim would draw for P (no GL needed): enabled ids only
// 1.7.4: the same stages the drawn frame runs (getRules: rules, shapes, finishPreview). It used to stop after the JS mirror,
// so a control drawn by a later stage (Starburst, Strobe, the shape curves, the spark throw) read as "the sim ignores it".
let ACTIVE_FINISH=null;
window.ModMakerSimPreview.activeRules=P=>{ P=P||{}; let r=withFx(P,enforceOff(P,window.MMSimRules.resolve(P)),null);
  try{ if(!ACTIVE_FINISH) ACTIVE_FINISH=createFinish({rulesSource:'js',errors:[]}); r=ACTIVE_FINISH(P,withShape(P,r)); }catch(e){}
  return ((r&&r.rules)||[]).filter(x=>x&&!x.disabled); };
})();
