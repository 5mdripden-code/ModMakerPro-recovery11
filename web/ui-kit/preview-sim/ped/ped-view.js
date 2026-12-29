/* ModMaker ped preview: TRUE SCALE + CAMERAS + RAYCAST. Pure maths, no DOM. window.MMPedView.
   Axes: the GLB is Y-up, metres, origin at the feet, facing +Z (towards the camera). The sim is X right, Y depth (away), Z up,
   metres from the feet. toSim([x,y,z]) = [x, -z, y].
   forSim(meta)  -> the numbers the sim needs instead of its 1.8 m / 0.166 constants (INTEGRATE.md hook 2).
   camera(G,cw,ch) -> the sim's own projection (preview-sim.js proj()) as a mat4 for GLB model space, plus project/ray. */
'use strict';
(function(){
const HORIZON=470; // = preview-sim.js / preview-scene.js drawn scene (viewBox units)
const toSim=v=>[v[0],-v[2],v[1]], fromSim=v=>[v[0],v[2],-v[1]];
function forSim(meta){ if(!meta) return null; const h=meta.pedHeightM, hh=meta.headBone.headHeightM, A=meta.anchor;
  // effect origin = head centre (MMPedModel.headAnchor: headCenterM, else SKEL_Head + headHeightM/2) at the hit, sim metres from the feet (replaces G.hit)
  const c=A&&A.centerM?A.centerM:(meta.headBone.headCenterM||[meta.headBone.bindPosM[0],meta.headBone.bindPosM[1]+hh/2,meta.headBone.bindPosM[2]]);
  return {calibration:{ped:{heightM:h,headFractionOfPed:hh/h}}, // -> sim.setCalibration(...) (existing API)
    hitM:toSim(c), anchorFrom:A?A.from:(meta.headBone.headCenterM?'headCenterM':'headBone+half'),
    headRadiusM:hh/2, pedHeightM:h, headHeightM:hh}; }
// the sim camera: pinhole at (cx,-dist,hc) looking +Y. G = preview-sim geometry() result {V,dist,tx,f,hc,cx}. cx (1.25.0, default 0) = the camera's
// sideways offset from the victim in metres (the fixed over-the-shoulder rig of the Victim distance slider); 0 = today's camera straight in front.
function camera(G,cw,ch,near,far){ near=near||0.3; far=far||200; const HZ=G.hz!=null?G.hz:HORIZON /* 3D scene: the camera's own horizon row (preview-scene.js place3d) */, k=cw/G.V.w, A=2*G.f*k/cw, Ay=2*G.f*k/ch, Bx=2*(G.tx-G.V.x)*k/cw-1, By=1-2*(HZ-G.V.y)*k/ch,
    a=(far+near)/(far-near), b=-2*far*near/(far-near), d=G.dist, hc=G.hc, cx=G.cx||0;
  // clip = M * [x,y,z,1] for GLB model coords (xc=x, yc=y-hc, zc=dist-z)
  const m=new Float32Array([A,0,0,0, 0,Ay,0,0, -Bx,-By,-a,-1, Bx*d-A*cx,-Ay*hc+By*d,a*d+b,d]); // xc = x - cx
  return {viewProj:m,k,
    project(sim){ const X=sim[0],Y=sim[1],Z=sim[2], dd=G.dist+Y; if(dd<0.05) return null; return [(G.tx+G.f*(X-cx)/dd-G.V.x)*k,(HZ-G.f*(Z-G.hc)/dd-G.V.y)*k,dd]; },
    ray(px,py){ const a=(px-(G.tx-G.V.x)*k)/(G.f*k), b=((HZ-G.V.y)*k-py)/(G.f*k), l=Math.hypot(a,1,b); return {o:[cx,-G.dist,G.hc],d:[a/l,1/l,b/l]}; },
    pxPerM(depth){ return G.f*k/depth; }}; }
function raySphere(o,d,c,r){ const oc=[o[0]-c[0],o[1]-c[1],o[2]-c[2]], bq=oc[0]*d[0]+oc[1]*d[1]+oc[2]*d[2], cq=oc[0]*oc[0]+oc[1]*oc[1]+oc[2]*oc[2]-r*r, disc=bq*bq-cq;
  if(disc<0) return null; const s=Math.sqrt(disc), t0=-bq-s, t1=-bq+s; return t0>0?t0:(t1>0?t1:null); }
// first-person pistol camera (ours: not the game's viewmodel FOV). TODO-calibrate fovDeg / place.
const FP={fovDeg:50,place:[0.205,-0.18,-0.70],near:0.02,far:50};
function perspective(fovDeg,aspect,n,f){ const t=1/Math.tan(fovDeg*Math.PI/360); return new Float32Array([t/aspect,0,0,0, 0,t,0,0, 0,0,(f+n)/(n-f),-1, 0,0,2*f*n/(n-f),0]); }
/* pistol model matrix in FP camera space: barrel (+X) aimed at the screen pixel (aimPx,aimPy); returns {proj, model, muzzlePx(posM)} */
function pistolCamera(cw,ch,aimPx,aimPy,opt){ opt=Object.assign({},FP,opt||{}); const asp=cw/ch, P=perspective(opt.fovDeg,asp,opt.near,opt.far), th=Math.tan(opt.fovDeg*Math.PI/360);
  const nx=aimPx/cw*2-1, ny=1-aimPy/ch*2, tgt=[nx*th*asp*10,ny*th*10,-10], p=opt.place;
  let f=[tgt[0]-p[0],tgt[1]-p[1],tgt[2]-p[2]]; const fl=Math.hypot(...f); f=f.map(x=>x/fl);
  let up=[0,1,0]; const dot=up[0]*f[0]+up[1]*f[1]+up[2]*f[2]; up=up.map((u,i)=>u-dot*f[i]); const ul=Math.hypot(...up); up=up.map(x=>x/ul);
  const z=[f[1]*up[2]-f[2]*up[1],f[2]*up[0]-f[0]*up[2],f[0]*up[1]-f[1]*up[0]];
  const model=new Float32Array([f[0],f[1],f[2],0, up[0],up[1],up[2],0, z[0],z[1],z[2],0, p[0],p[1],p[2],1]), M=window.MMGlb.M, mvp=M.mul(P,model);
  return {proj:P,model,mvp,muzzlePx(posM){ const q=M.point(model,posM), w=-q[2]; if(w<=0) return null; const c=M.point(P,q); return [(c[0]/w*0.5+0.5)*cw,(0.5-c[1]/w*0.5)*ch]; }}; }
window.MMPedView={toSim,fromSim,forSim,camera,raySphere,pistolCamera,perspective,FP,HORIZON};
})();
