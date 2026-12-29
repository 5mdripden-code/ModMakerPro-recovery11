/* ModMaker UI kit 1.7.6: WHERE THE SHOOTER RIG CAMERA LOOKS (window.MMRigAim; also module.exports for the node tests). Pure maths, no DOM.

   The bug (Jay, Dec 14 2026: "the camera/frame is not centred on him"). With the optional shooter on (a set-up install), the preview
   uses the 1.25.0 over-the-shoulder rig (preview-shooter.js ctl.rig -> preview-sim.js geometry()). That camera had no aim at all:
     - sideways it stood shoulderM (1 m) left of the victim's line and looked straight down-range, and its lens axis was the old drawn
       scene's ped column (PREVIEW_CALIBRATION.camera.pedX = 0.47 of the width), so the victim came out at 0.47 W + f / depth: off the
       middle, by an amount that changed with the Victim distance, the window size and the display scale;
     - up and down its horizon was the old drawn scene's row (470 of 700, cropped by the stage shape), so on a short stage (150 / 200 %)
       the victim stood at the bottom edge under the labels.
   Without the shooter (the website hero sim) the camera is MMBfx3d.camera: it aims at the ped and keeps his feet clear of the bottom.

   The fix: the rig camera aims at the victim, like the game's own third-person aim camera (the crosshair is the frame centre).
     rig()    the camera stands ON the victim's line (cx = 0). The shooter keeps his place in front of the camera (cameraBackM ahead,
              shoulderM to its right), still distanceM from the victim, turned to face him. So on screen the shooter does not move
              when the Victim distance changes; only the victim goes farther back, straight up the middle column.
     frame()  the lens axis column is the middle of the stage. In the 3D scene the horizon row is the middle row (the camera is level,
              so the victim's chest is the frame centre), the camera stands at its calibrated height on every stage shape
              (camHeight(): 1.224 m) and the hero camera's feet rule applies: the near edge of his contact shadow stays
              MMBfx3d.feetClear(stage height) px above the bottom edge (a lens shift, as in preview-camera3d.js camera()).
              In the Classic scene and on the Sky tab the ground is the old drawing, so the horizon row and height stay the drawing's.
              The tracer preview (body[data-trview="1"]) has no camera of its own for the figures: the sim is paused there
              (ModMakerPreview.covered) and its last Blood FX frame stays as the backdrop, so it shows this same frame.
   The victim never moves: he stands at the origin, the slab grid is centred on him (preview-scene.js backdrop3d at:{X:0,Z:d}).

   previewCalibration.shooter.aim = "fixed" gives the 1.25.0 camera back unchanged (no page change needed). Default "victim". */
(function(root){
'use strict';
const DEFAULT='victim', MAX_SIN=0.9;
const CONTACT_RZ=0.30, FEET_CLEAR_PX=120;                    // = preview-camera3d.js; used only when MMBfx3d is not loaded (node)
const modeOf=v=>v==='fixed'?'fixed':DEFAULT;
const bfx=()=>root&&root.MMBfx3d||null;
const feetClear=H=>{ const B=bfx(); return B&&typeof B.feetClear==='function'?B.feetClear(H):Math.min(FEET_CLEAR_PX,0.3*H); };
const contactRz=()=>{ const B=bfx(); return B&&B.CONTACT_RZ>0?B.CONTACT_RZ:CONTACT_RZ; };

/* Where the rig stands, in the victim's frame (GLB axes: x right, z towards the camera, victim feet at the origin).
   o = {D: shooter feet -> the victim's ground point (m), T:[x,z] that ground point (the head's, preview-shooter.js sh.T), cameraBackM,
   shoulderM, aim}. -> {aim, b: the shooter's bearing round T in radians (0 = straight towards the camera; preview-shooter.js matFor),
   distM: camera -> victim feet depth, cxM: camera x, victimM: D}.
   aim "victim": camera x = 0 (the victim's feet column), shooter x = shoulderM, camera cameraBackM behind the shooter's feet. */
function rig(o){ o=o||{}; const D=+o.D, Tx=+(o.T&&o.T[0])||0, Tz=+(o.T&&o.T[1])||0, back=+o.cameraBackM||0, sh=+o.shoulderM||0;
  if(modeOf(o.aim)==='fixed'||!(D>0)) return {aim:'fixed',b:0,victimM:D,distM:Tz+D+back,cxM:Tx-sh};
  const s=Math.max(-MAX_SIN,Math.min(MAX_SIN,(sh-Tx)/D)), b=Math.asin(s);   // under about 1.1 m the shooter cannot be both D away and shoulderM aside: frame() still centres the victim
  return {aim:'victim',b:b,victimM:D,distM:Tz+D*Math.cos(b)+back,cxM:Tx+D*s-sh}; }

/* The rig camera's height above the ground, from the calibration alone: the stock camera puts the feet feetBelowHorizonAtMid of the
   view height under the horizon when the ped is pedScreenFractionAtMid of it tall, so the lens stands that share of the ped's height
   up (0.17 / 0.25 x 1.8 m = 1.224 m). The stock camera's own number (g.hc) is this on a normal stage, but its feet row is clamped to
   the bottom margin (minFeetMargin), which on a wide or short stage (150 / 200 %) pulled the "camera height" down to 0.8 m, 0.2 m
   and below the ground: a layout clamp of the old drawn ped, not a camera. null = the calibration cannot say. */
function camHeight(CAL,pedM){ const c=CAL&&CAL.camera||{}, a=+c.feetBelowHorizonAtMid, b=+c.pedScreenFractionAtMid, h=+pedM>0?+pedM:+(CAL&&CAL.ped&&CAL.ped.heightM);
  const v=a/b*h; return isFinite(v)&&v>0.2&&v<5?v:null; }

/* The frame for that camera. g = preview-sim.js geometry() of the rig: {V (visible viewBox), f, hc (m), dist (m), cx (m), tx, hz, ty}
   in viewBox units. o = {stageH: stage height in CSS px, scene3d: the 3D backdrop is drawn for this camera, hc: camHeight() or null}.
   -> {tx, hz, ty, hc, aimed:'x'|'xy'}: the victim's feet column (X = 0) is the middle column for every cx, depth and stage shape. */
function frame(g,o){ o=o||{}; const V=g.V, out={tx:V.x+V.w/2+g.f*(g.cx||0)/g.dist,hz:g.hz,ty:g.ty,hc:g.hc,aimed:'x'};
  if(!o.scene3d) return out;
  const hc=o.hc>0?+o.hc:g.hc, k=o.stageH>0?o.stageH/V.h:0;                   // k: CSS px per viewBox unit
  let hz=V.y+V.h/2;
  if(k>0){ const low=hz+g.f*hc/Math.max(0.2,g.dist-contactRz()), limit=V.y+V.h-feetClear(o.stageH)/k; if(low>limit) hz-=low-limit; }
  out.hz=hz; out.hc=hc; out.ty=hz+g.f*hc/g.dist; out.aimed='xy'; return out; }

/* preview-sim.js geometry() hook: g is the rig geometry (stock camera + rig depth and cx), rigInfo = ctl.rig(), ped = the ped preview
   (its scale() carries the real figure's height). Only an aimed rig (rigInfo.aim === 'victim') is touched. The 3D scene is asked
   through the public MMPreviewCamera.place(): its own rule (scene on, not the Sky tab, not a stock / tracer camera) decides whether
   the backdrop is drawn for this camera. */
function apply(g,CAL,rigInfo,ped){ if(!g||!rigInfo||rigInfo.aim!=='victim'||!(g.dist>0)||!g.V) return g;
  const api=root&&root.MMPreviewCamera||null; let s3=false, pedM=0;
  try{ const p=api&&typeof api.place==='function'?api.place(CAL,g.V,g.dist):null; s3=!!(p&&p.scene3d); }catch(e){ s3=false; }
  try{ const PS=ped&&typeof ped.scale==='function'?ped.scale():null; pedM=PS&&PS.calibration&&PS.calibration.ped?+PS.calibration.ped.heightM:0; }catch(e){ pedM=0; }
  const F=frame(g,{stageH:api?+api.stageH||0:0,scene3d:s3,hc:camHeight(CAL,pedM)}); g.tx=F.tx; g.hz=F.hz; g.ty=F.ty; g.hc=F.hc; g.aim=F.aimed; return g; }

// Where a point of the victim's frame lands on the stage (CSS px, origin top left of the stage): the same projection as preview-sim.js proj().
function stagePx(g,stageW,X,Y,Z){ const k=stageW/g.V.w, d=g.dist+Y; return [(g.tx+g.f*(X-(g.cx||0))/d-g.V.x)*k,(g.hz-g.f*(Z-g.hc)/d-g.V.y)*k]; }

const api={DEFAULT:DEFAULT,MAX_SIN:MAX_SIN,modeOf:modeOf,rig:rig,camHeight:camHeight,frame:frame,apply:apply,stagePx:stagePx,feetClear:feetClear,contactRz:contactRz};
if(typeof module!=='undefined'&&module.exports) module.exports=api;
if(root) root.MMRigAim=api;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:null));
