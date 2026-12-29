/* ModMaker preview: REAL TRACERS VIEW (WebGL). Draws the Tracers tab "gun cam": the buyer's weapon model held at a FIXED muzzle point,
   the victim at the 1.25.0 Victim distance, a concrete wall behind the victim, and the real tracer / muzzle / casing / impact effects.
   Reuses the kit's own particle stack: MMRealFxModel.toRules (effects.json -> rules, v15 TUNE), MMSim.simulate (stateless replay)
   and MMSimGL.Renderer (HDR, real blend, bloom, tonemap), so a real tracer reads with the same calibration as real-fx.
   RIG (1.25.0 rule kept: the shooter is fixed and only the victim moves): camera + gun never move; Victim distance moves the victim
   and the wall. The tracer quad starts EXACTLY at the projected Gun_Muzzle of the drawn model (info().muzzlePx, QA checks <= 0.5 px).
   Effect frames (from the export's domains; GUESS until checked in game): muzzle fx local +X = barrel, +Z = up (weapon space);
   impact fx local +Z = surface normal; eject fx local +X = out of the gun's right side, +Y = barrel, +Z = up.
   Tracer quad (gta): ONE stretched quad per spawned particle, aimed from Gun_Muzzle to the impact point, life from the rule (0.05-0.07 s
   stock), width = whd.x x tblr(l,r) with the LOD size evolution, the texture cell stretched along the trace (TODO-calibrate vs an in-game clip).
   No shooter body is drawn on this tab (gun cam). Nothing here is game data: the model and effects arrive at runtime.
   MMRealTracersView.create({stage}) -> {ok, reason?, canvas, setAssets(a), render(o), info(), show(on), destroy()}
   MMRealTracersView.PARTS / standIn(kind): our own procedural stand-in gun (used when the host has no weapon model). */
'use strict';
(function(){
const V3={sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],mul:(a,k)=>[a[0]*k,a[1]*k,a[2]*k],
  dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len:a=>Math.hypot(a[0],a[1],a[2])};
V3.norm=a=>{ const l=V3.len(a)||1; return [a[0]/l,a[1]/l,a[2]/l]; };
const cl=(x,a,b)=>Math.max(a,Math.min(b,x)), L=(a,b,r)=>a+(b-a)*r;
/* world: metres, x right, y downrange, z up, ground z=0. Shooter / camera FIXED.
   CAMERA (Dec 13 2026, preview fixes #9): the game's third-person aim camera, solved from the rig films (1920x1080: Gun_Muzzle at
   (755,628), the line running to the frame centre). The eye is 1.9 m behind the muzzle, 0.375 m to its RIGHT and 0.205 m above it
   (over the right shoulder, so the gun sits left of and under the centre), 50 degree lens, looking AT the aim point: the point on the
   wall the gun is aimed at is the frame centre, like the crosshair. The old close-up gun camera (0.8 m, 38 degrees) made everything
   near the muzzle 2-3x bigger than in game. aim = [x, z] of the aim point on the wall (just left of the victim figure, so the
   impact is not hidden behind it).
   STRAIGHT EVERY SHOT (preview fixes, extra c): every shot ends AT the aim point, the frame centre, as the game ends the line at the
   crosshair. Before, the impact alternated left / right of the figure by 0.55-0.85 m from shot to shot (shot.index % 2) with a
   random spread on top, so every other tracer left the gun in a different direction (about 100 px apart at 1080p).
   DAY SCENE (#10): Day / Night colours the wall, the ground and the figure and sets the ambient light (SCENE), so a black tracer
   shows against a bright wall by day as it shows against the bright sky in game. Before, Day changed only the sky. */
const RIG={muzzle:[0,0,1.40],eyeOff:[0.375,-1.9,0.205],fovY:50,aim:[0.1,1.2],victimX:0.6,wallBehindM:2.5,wallHalfW:7,wallH:4.5};
const PIC_SLICES=48; /* Wave / Your word: the streak quad is cut into this many slices along the line (see streakItems) */
const SCENE={night:{ground:[0.06,0.06,0.07],wall:[0.15,0.15,0.16],figure:[0.22,0.21,0.24],amb:0.42},
  day:{ground:[0.45,0.45,0.44],wall:[0.55,0.55,0.54],figure:[0.30,0.29,0.31],amb:1.0}};
function lightNow(){ const lb=typeof document!=='undefined'&&document.querySelector&&document.querySelector('#preview-light button.on'); return lb&&/day|sunset/i.test((lb.dataset&&lb.dataset.value)||lb.textContent||'')?'day':'night'; } /* the Day / Sunset / Night picker (1.7.4: Sunset lights as Day) */
/* our own stand-in parts (boxes in glTF model space: +X barrel, +Y up, +Z right; metres). Not game geometry. */
const PARTS={
  pistol:{muzzle:[0.105,0.045,0],grip:[-0.06,-0.03,0],eject:[0.02,0.07,0.012],boxes:[
    {c:[0.02,0.045,0],s:[0.17,0.032,0.026],col:[0.16,0.16,0.18]},{c:[-0.055,-0.02,0],s:[0.034,0.10,0.024],col:[0.10,0.10,0.11],r:-0.28},
    {c:[0.0,0.012,0],s:[0.05,0.012,0.02],col:[0.12,0.12,0.13]}]},
  rifle:{muzzle:[0.52,0.04,0],grip:[-0.05,-0.06,0],eject:[0.05,0.06,0.02],boxes:[
    {c:[0.28,0.04,0],s:[0.48,0.022,0.022],col:[0.14,0.14,0.15]},{c:[0.02,0.035,0],s:[0.34,0.07,0.04],col:[0.18,0.18,0.19]},
    {c:[-0.30,0.01,0],s:[0.26,0.08,0.035],col:[0.12,0.12,0.13]},{c:[0.08,-0.06,0],s:[0.035,0.12,0.03],col:[0.10,0.10,0.11],r:0.25},
    {c:[-0.05,-0.05,0],s:[0.03,0.09,0.026],col:[0.10,0.10,0.11],r:-0.3},{c:[0.2,0.085,0],s:[0.16,0.02,0.02],col:[0.08,0.08,0.09]}]}};
function boxTris(b){ const [cx,cy,cz]=b.c, [sx,sy,sz]=b.s.map(v=>v/2), r=b.r||0, cr=Math.cos(r), sr=Math.sin(r); const P=[],N=[];
  const rot=v=>[v[0]*cr-v[1]*sr,v[0]*sr+v[1]*cr,v[2]];
  const F=[[[1,0,0],[[1,-1,-1],[1,1,-1],[1,1,1],[1,-1,1]]],[[-1,0,0],[[-1,-1,1],[-1,1,1],[-1,1,-1],[-1,-1,-1]]],[[0,1,0],[[-1,1,-1],[-1,1,1],[1,1,1],[1,1,-1]]],
    [[0,-1,0],[[-1,-1,1],[-1,-1,-1],[1,-1,-1],[1,-1,1]]],[[0,0,1],[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]],[[0,0,-1],[[1,-1,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1]]]];
  for(const [n,q] of F){ const v=q.map(k=>{ const p=rot([k[0]*sx,k[1]*sy,k[2]*sz]); return [p[0]+cx,p[1]+cy,p[2]+cz]; }), nn=rot(n);
    for(const i of [0,1,2,0,2,3]){ P.push(...v[i]); N.push(...nn); } } return {P,N}; }
function standIn(kind){ const d=PARTS[kind]||PARTS.pistol, prims=d.boxes.map(b=>{ const t=boxTris(b); return {pos:new Float32Array(t.P),nrm:new Float32Array(t.N),uv:null,col:b.col.concat([1]),image:null,mask:false}; });
  return {prims,muzzle:d.muzzle.slice(),eject:d.eject.slice(),grip:d.grip.slice(),model:'stand-in '+kind,standIn:true}; }
/* MMGlb parse output -> flat triangle prims in the model root space (node transforms baked; skins ignored: weapons are rigid) */
function fromGlb(g,info,slot){ const M=window.MMGlb.M, prims=[]; const world=new Map();
  const local=n=>{ if(n.matrix) return n.matrix; const m=M.ident(); const [x,y,z,w]=n.r, s=n.s, t=n.t; // TRS
    m[0]=(1-2*(y*y+z*z))*s[0]; m[1]=(2*(x*y+z*w))*s[0]; m[2]=(2*(x*z-y*w))*s[0]; m[4]=(2*(x*y-z*w))*s[1]; m[5]=(1-2*(x*x+z*z))*s[1]; m[6]=(2*(y*z+x*w))*s[1];
    m[8]=(2*(x*z+y*w))*s[2]; m[9]=(2*(y*z-x*w))*s[2]; m[10]=(1-2*(x*x+y*y))*s[2]; m[12]=t[0]; m[13]=t[1]; m[14]=t[2]; return m; };
  const W=i=>{ if(world.has(i)) return world.get(i); const n=g.nodes[i], l=local(n), m=n.parent>=0?M.mul(W(n.parent),l):l; world.set(i,m); return m; };
  const xp=(m,p)=>[m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]];
  const xn=(m,p)=>V3.norm([m[0]*p[0]+m[4]*p[1]+m[8]*p[2],m[1]*p[0]+m[5]*p[1]+m[9]*p[2],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]]);
  g.nodes.forEach((n,i)=>{ if(n.mesh==null) return; const m=W(i); for(const pr of g.meshes[n.mesh].primitives){ const cnt=pr.idx?pr.idx.count:pr.pos.count, P=new Float32Array(cnt*3), N=new Float32Array(cnt*3), U=pr.uv?new Float32Array(cnt*2):null;
      for(let k=0;k<cnt;k++){ const v=pr.idx?pr.idx.data[k]:k, p=xp(m,[pr.pos.data[v*3],pr.pos.data[v*3+1],pr.pos.data[v*3+2]]); P.set(p,k*3);
        N.set(pr.nrm?xn(m,[pr.nrm.data[v*3],pr.nrm.data[v*3+1],pr.nrm.data[v*3+2]]):[0,1,0],k*3); if(U) U.set([pr.uv.data[v*2],pr.uv.data[v*2+1]],k*2); }
      const mat=pr.material!=null?g.materials[pr.material]:null, img=mat&&mat.image!=null?g.images[mat.image]:null;
      prims.push({pos:P,nrm:N,uv:U,col:mat?mat.baseColor:[0.6,0.6,0.6,1],image:img,mask:!!mat&&mat.alphaMode!=='OPAQUE',cutoff:mat?mat.alphaCutoff:0.5}); } });
  const nodeP=name=>{ const i=g.nodes.findIndex(n=>n.name===name); return i<0?null:xp(W(i),[0,0,0]); };
  let mz=info&&info.muzzleNode?nodeP(info.muzzleNode):null; if(!mz&&info&&info.bboxMax) mz=[info.bboxMax[0],(info.bboxMin[1]+info.bboxMax[1])*0.75,0];
  const bmin=info&&info.bboxMin||[-0.1,-0.05,-0.02], bmax=info&&info.bboxMax||[0.1,0.05,0.02];
  // eject point: the GLB's own eject node > the slot's verified Gun_VFX_Eject (only when this GLB's Gun_Muzzle matches the reference) > GUESS
  const RTM=window.MMRealTracersModel, ref=RTM&&RTM.WEAPON_VFX&&RTM.WEAPON_VFX[slot], dmz=ref&&mz&&info&&info.muzzleNode?V3.len(V3.sub(mz,ref.muzzle)):null, match=dmz!=null&&dmz<=(RTM.MUZZLE_TOL_M||0.002);
  let ej, ejSrc; if(info&&info.eject){ ej=nodeP(info.eject); ejSrc='node'; } else if(match){ ej=ref.eject.slice(); ejSrc='verified'; }
  else { ej=[mz[0]-(bmax[0]-bmin[0])*0.45,bmax[1]*0.8,0.01]; ejSrc='guess'; } // GUESS: port ~45% back from the muzzle, top of the slide/receiver
  return {prims,muzzle:mz,eject:ej,ejectSource:ejSrc,muzzleCheck:ref&&dmz!=null?{refM:ref.muzzle.slice(),nodeM:mz.slice(),deltaMm:+(dmz*1000).toFixed(2),match}:null,
    grip:info&&info.grip?nodeP(info.grip):null,model:info&&info.model||'weapon',standIn:false}; }
/* our own stand-in brass casing (NOT the game's casing model): an 8-sided cylinder along +X, ~0.05 x 0.015 m (size from the stock rule's whd, gta) */
const CASING={len:0.05,dia:0.015,col:[0.78,0.58,0.26,1],gravity:-9.81,restitution:0.35,friction:0.55,lifeS:1.6,
  v:{right:[1.6,2.6],up:[0.9,1.8],back:[0.0,0.5]},spin:[14,28]}; // GUESS throw / bounce / spin values (our art; TODO-calibrate vs an in-game clip)
function casingMesh(){ const n=8, r=CASING.dia/2, h=CASING.len/2, P=[], N=[]; for(let i=0;i<n;i++){ const a0=i/n*Math.PI*2, a1=(i+1)/n*Math.PI*2, c0=Math.cos(a0), s0=Math.sin(a0), c1=Math.cos(a1), s1=Math.sin(a1);
    const q=[[-h,c0*r,s0*r],[h,c0*r,s0*r],[h,c1*r,s1*r],[-h,c1*r,s1*r]], nm=[[0,c0,s0],[0,c0,s0],[0,c1,s1],[0,c1,s1]]; for(const k of [0,1,2,0,2,3]){ P.push(...q[k]); N.push(...nm[k]); }
    for(const sx of [-1,1]){ P.push(sx*h,0,0, sx*h,c0*r,s0*r, sx*h,c1*r,s1*r); N.push(sx,0,0, sx,0,0, sx,0,0); } }
  return {prims:[{pos:new Float32Array(P),nrm:new Float32Array(N),uv:null,col:CASING.col,image:null}]}; }
/* deterministic casing flight: thrown out of the right side (+eject X), gravity, ground bounce, tumble. Returns a model matrix or null (gone). */
function casingAt(o,ax,shot,age,rngF){ if(age<0||age>CASING.lifeS) return null; const r=rngF(shot.seed*53+19), Lr=(a)=>a[0]+(a[1]-a[0])*r();
  let v=V3.add(V3.add(V3.mul(ax.x,Lr(CASING.v.right)),V3.mul(ax.z,Lr(CASING.v.up))),V3.mul(ax.y,-Lr(CASING.v.back))), p=o.slice(), t=0; const dt=1/240;
  const spin=Lr(CASING.spin)*Math.PI*2, axis=V3.norm([r()-0.5,r()-0.5,r()-0.5]); let ang=0, w=spin;
  while(t<age){ const d=Math.min(dt,age-t); v[2]+=CASING.gravity*d; p=V3.add(p,V3.mul(v,d)); ang+=w*d;
    if(p[2]<CASING.dia/2){ p[2]=CASING.dia/2; if(v[2]<0){ v[2]=-v[2]*CASING.restitution; v[0]*=CASING.friction; v[1]*=CASING.friction; w*=0.6; if(Math.abs(v[2])<0.15) v[2]=0; } } t+=d; }
  const c=Math.cos(ang), s=Math.sin(ang), [x,y,z]=axis, C=1-c; // axis-angle tumble on top of the eject frame
  const Rm=[c+x*x*C, y*x*C+z*s, z*x*C-y*s, x*y*C-z*s, c+y*y*C, z*y*C+x*s, x*z*C+y*s, y*z*C-x*s, c+z*z*C];
  const B=[ax.y,ax.z,ax.x]; // casing +X along the barrel at spawn, +Y up, +Z right
  const col=k=>[0,1,2].map(i=>B[0][i]*Rm[k*3]+B[1][i]*Rm[k*3+1]+B[2][i]*Rm[k*3+2]);
  const X=col(0), Y=col(1), Z=col(2), m=new Float32Array(16); m.set([X[0],X[1],X[2],0,Y[0],Y[1],Y[2],0,Z[0],Z[1],Z[2],0,p[0],p[1],p[2],1]); return {m,p}; }

/* camera */
function perspective(fovY,a,n,f){ const t=1/Math.tan(fovY*Math.PI/360), m=new Float32Array(16); m[0]=t/a; m[5]=t; m[10]=(f+n)/(n-f); m[11]=-1; m[14]=2*f*n/(n-f); return m; }
function lookAt(e,c,up){ const z=V3.norm(V3.sub(e,c)), x=V3.norm(V3.cross(up,z)), y=V3.cross(z,x), m=new Float32Array(16);
  m[0]=x[0]; m[4]=x[1]; m[8]=x[2]; m[1]=y[0]; m[5]=y[1]; m[9]=y[2]; m[2]=z[0]; m[6]=z[1]; m[10]=z[2]; m[12]=-V3.dot(x,e); m[13]=-V3.dot(y,e); m[14]=-V3.dot(z,e); m[15]=1; return m; }
function mul(a,b){ const o=new Float32Array(16); for(let i=0;i<4;i++) for(let j=0;j<4;j++){ let s=0; for(let k=0;k<4;k++) s+=a[k*4+j]*b[i*4+k]; o[i*4+j]=s; } return o; }

const VS_M='attribute vec3 aP; attribute vec3 aN; attribute vec2 aU; uniform mat4 uVP; uniform mat4 uM; varying vec3 vN; varying vec2 vU; varying vec3 vW;'+
  'void main(){ vec4 w=uM*vec4(aP,1.); vW=w.xyz; vN=mat3(uM)*aN; vU=aU; gl_Position=uVP*w; }';
const FS_M='precision mediump float; uniform sampler2D uT; uniform float uUseT; uniform vec4 uC; uniform float uMask; uniform float uCut; uniform float uHdr; uniform vec3 uL; uniform vec3 uFP; uniform vec3 uFC; uniform float uAmb;'+
  'varying vec3 vN; varying vec2 vU; varying vec3 vW; void main(){ vec4 c=uC; if(uUseT>.5) c*=texture2D(uT,vU); if(uMask>.5&&c.a<uCut) discard; vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n;'+
  ' float d=max(dot(n,normalize(uL)),0.); vec3 fd=uFP-vW; float fl=1./(1.+dot(fd,fd)*6.); float fdl=max(dot(n,normalize(fd)),0.)*.7+.3;'+
  ' vec3 col=c.rgb*(uAmb+d*.55)+c.rgb*uFC*fl*fdl; gl_FragColor=vec4(col*uHdr,1.); }';

function create(o){ o=o||{}; const stage=o.stage; if(!window.MMSimGL||!window.MMSim||!window.MMRealFxModel||!window.MMRealTracersModel) return {ok:false,reason:'kit modules missing'};
  /* Tracers-tab calibration against the stock fx (stock bullet_tracer: rgba (1,0.6,0.2-0.3) x emissive 15-16 -> ~40x over white with the real-fx
     exposure, so the per-channel tonemap clipped it to white). Each sprite's HDR colour is scaled down, hue kept, so its brightest channel is <= peak:
     the stock tracer then reads orange-yellow and the muzzle glow amber, as the stock textures / colours say. peak = GUESS (TODO-calibrate vs an in-game clip). */
  /* Glow switch (new Tracer look): the cap is what makes a tracer bloom here (bloomThreshold 1), and it used to be 1.6 whatever the pack's
     emissive was, so the preview glowed while the pack did not. On keeps 1.6 (it blooms). A design with no switch saved exports the old low
     glow, which does not bloom in game: capped at the bloom threshold, no halo. Off is normal blending: lit colour, never above 1. */
  /* GAME LOOK (Dec 13 2026, preview fixes #3 #4 #6 #8): a streak of the new Tracer look is drawn from the shared table
     MMTracerLookSim.game (the rig films), not from the cap:
       Glow On (additive): the colour (brightest channel 1) x BURN (3.8 at night, 0.09 by day) at the brightest texel of the streak
         picture, added to what is behind it and cut off at 1 per channel. The middle of the stock streak texture is its brightest
         part, so red burns to pink-white along the core and keeps a thin red edge, orange burns yellow, white is white. The
         texture's light is weighted by its own brightness once more (render-gl batch.core): the films show a 2 px pale core in a
         4-5 px line, the texture alone gave one wide flat band. No white
         spill on top (CAL.spill 0: the films show none, an orange line keeps blue at the sky's own level).
       Glow Off / a dark colour (normal blending): the colour as picked x the scene light (LIT: Day / Night, + the muzzle flash on
         the first frame), the texture only cuts the shape (pick). A bright colour keeps the stock soft opacity (SOFT_ALPHA).
       Fade: the rule's own superalpha keys over the particle's life (spec.superalphaKeys), or held at spec.superAlpha (dark, pure
         white and the rainbow with Glow Off: opaque for the whole life). A multiplier above 1 is a per-pixel gain, cut off at 1:
         it is what makes a held line wider than a glowing one out of the same texture.
       Width: the rule's own quad (stock 0.6 x a 0.04 scalar = 0.024 m = MMTracerLookSim.game.QUAD_M), no factor. The filmed widths
         (5.5 px glowing, 6.5-7.5 px held, 12 px dark at 1080p) come out of that quad, the texture and the burn / the gain.
       Far end: the filmed line narrows to about TAPER (0.3) of its muzzle width, less than a plain world-space quad would in
         perspective, so the far end is never drawn thinner than that share (why the game does it is not known: GUESS LOD size).
     The old look (no new Tracer control used) and the rainbow keep the cap below. */
  /* MUZZLE FLASH (preview fixes #15) and the muzzle / eject / impact smoke by day.
     With the real stock rules and the game's aim camera the pistol flash was not there: the flare rule (normal blending, picture
     brightness as its opacity, emissive 12-16) was drawn about 0.5 m across at 10-20 % opacity, a brown haze at night and a DARK
     cloud against the day wall. The films show a small clear orange-white flash at the muzzle (about 40 px of 1080) for a frame or
     two, faint by day. Until the game's own scale for a weapon's muzzle effect is known (GUESS), CAL.muzzle compensates:
       size 0.06  the whole muzzle effect (sprite size and spread) is drawn at this share of the rules' numbers: a blob of about 30 px
                  of 1080 AT the muzzle. It must not reach along the line: the films read the clean tracer 15 % of the way along
                  (33 px from the muzzle) in every frame. With 0.12 and the picture pushed 0.6 of its half length forward the flash
                  was a tongue about 90 px long that covered the first part of the line (a black tracer read yellow there).
       along      a flash rule's picture lies along the barrel, its narrow end at the muzzle, pushed forward by 0.25 of its half
                  length (it was drawn upright, standing on the gun)
       addLum     a flash rule whose opacity is its picture's brightness is light: it is added, it can never darken what is behind it
       gain 4     opacity of the flash rules (RT.MUZZLE_FLASH), cut off at 1
       day 0.12   the flash by day (filmed: a faint glow)
     litDay: lit smoke takes the Day scene's light (0.9) instead of the night ambient, so smoke is light grey by day, not black.
     flashLight: the flash light on the gun, the casing and the scene (was 2.2: the brass stand-in glowed orange; filmed: barely lit). */
  const CAL={peak:1.6,peakLegacy:1,peakOff:1,spill:0,muzzle:{size:0.06,addLum:true,along:true,gain:4,day:0.12},litDay:0.9,flashLight:0.6}; const peakFor=spec=>spec&&spec.glowMode==='off'?CAL.peakOff:spec&&spec.glowMode==='legacy'?CAL.peakLegacy:CAL.peak; const capHue=(c,pk)=>{ const m=Math.max(c[0],c[1],c[2]); if(!(m>pk)) return c; const k=pk/m; return [c[0]*k,c[1]*k,c[2]*k,c[3]]; };
  const GLK=()=>{ const LS=window.MMTracerLookSim; return LS&&LS.game||null; };
  /* how bright a texture cell's core is (brightest channel x alpha, 0-1): the mean of the 3 brightest texels of each row across the
     streak, then the 75th percentile along it, so one hot row does not count. The stock streak's middle is 0.58, our own pictures are 1 */
  const peakCache=new WeakMap(); function cellPeak(tx,frame,alphaOnly){ const src=tx&&tx.src; if(!src||!(src.width>0)) return 1; let m=peakCache.get(src); if(!m){ m={}; peakCache.set(src,m); } const ck=frame+(alphaOnly?'a':''); if(m[ck]!=null) return m[ck]; let pk=1; /* alphaOnly: how opaque the cell's core is (the smoke wisp) */
    try{ const g=tx.grid||{cols:1,rows:1}, n=g.cols*g.rows, f=((Math.round(frame)%n)+n)%n, w=Math.max(1,Math.floor(src.width/g.cols)), h=Math.max(1,Math.floor(src.height/g.rows));
      const c=document.createElement('canvas'); c.width=w; c.height=h; const q=c.getContext('2d'); q.drawImage(src,(f%g.cols)*w,Math.floor(f/g.cols)*h,w,h,0,0,w,h);
      const d=q.getImageData(0,0,w,h).data, rows=[]; for(let y=0;y<h;y++){ const t3=[0,0,0]; for(let x=0;x<w;x++){ const i=(y*w+x)*4, v=(alphaOnly?255:Math.max(d[i],d[i+1],d[i+2]))*d[i+3]; if(v>t3[2]){ t3[2]=v; t3.sort((a,b)=>b-a); } } rows.push((t3[0]+t3[1]+t3[2])/3); } /* the 3 brightest texels: about what one screen pixel of so thin a line covers */
      rows.sort((a,b)=>a-b); const mx=rows[Math.min(rows.length-1,Math.floor(rows.length*0.75))]; if(mx>0.02*65025) pk=mx/65025; }catch(e){ pk=1; }
    m[ck]=pk; return pk; }
  const RT=window.MMRealTracersModel, RFX=window.MMRealFxModel, SC=Object.assign({},window.ModMakerSimPreview&&window.ModMakerSimPreview.defaults?window.ModMakerSimPreview.defaults():{exposure:0.1,exposureAdd:2.6,litAmbient:0.35,minPx:0.75,bloom:0.6,bloomThreshold:1,knee:0.8,spill:0.55});
  const canvas=document.createElement('canvas'); canvas.className='mm-rtr-canvas'; canvas.setAttribute('aria-hidden','true');
  Object.assign(canvas.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',zIndex:'1',display:'none'});
  const R=window.MMSimGL.Renderer(canvas); if(!R.ok) return {ok:false,reason:R.reason||'no WebGL'};
  if(stage){ const svg=stage.querySelector('#tracer-stage'); stage.insertBefore(canvas,svg?svg.nextSibling:null); }
  const gl=R.gl; let prog=null; try{ prog=meshProg(gl); }catch(e){ return {ok:false,reason:'mesh shader: '+e.message}; }
  let A=null, last={}, depth=null, depthFor=null, bgFor='';
  const meshes={}; // key -> {bufs, prims}
  function meshProg(gl){ const sh=(t,s)=>{ const x=gl.createShader(t); gl.shaderSource(x,s); gl.compileShader(x); if(!gl.getShaderParameter(x,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const p=gl.createProgram(); gl.attachShader(p,sh(gl.VERTEX_SHADER,VS_M)); gl.attachShader(p,sh(gl.FRAGMENT_SHADER,FS_M)); gl.bindAttribLocation(p,0,'aP'); gl.bindAttribLocation(p,1,'aN'); gl.bindAttribLocation(p,2,'aU'); gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u={}; ['uVP','uM','uT','uUseT','uC','uMask','uCut','uHdr','uL','uFP','uFC','uAmb'].forEach(n=>u[n]=gl.getUniformLocation(p,n)); return {p,u}; }
  function upload(m){ return m.prims.map(pr=>{ const b={n:pr.pos.length/3,col:pr.col,mask:pr.mask,cutoff:pr.cutoff||0.5,tex:null};
      b.p=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b.p); gl.bufferData(gl.ARRAY_BUFFER,pr.pos,gl.STATIC_DRAW);
      b.nb=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b.nb); gl.bufferData(gl.ARRAY_BUFFER,pr.nrm,gl.STATIC_DRAW);
      if(pr.uv&&pr.image){ b.u=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b.u); gl.bufferData(gl.ARRAY_BUFFER,pr.uv,gl.STATIC_DRAW);
        const url=URL.createObjectURL(new Blob([pr.image.bytes],{type:pr.image.mime})), im=new Image(); im.onload=()=>{ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT); b.tex=t; URL.revokeObjectURL(url); last.texLoaded=(last.texLoaded||0)+1; }; im.src=url; }
      return b; }); }
  function sceneMesh(D,lt){ const k='scene:'+D.toFixed(2)+':'+lt, SCN=SCENE[lt]||SCENE.night; if(meshes[k]) return meshes[k]; Object.keys(meshes).filter(x=>x.startsWith('scene:')).forEach(x=>delete meshes[x]);
    const wy=D+RIG.wallBehindM, prims=[]; const quad=(a,b,c,d,n,col)=>{ const P=[...a,...b,...c,...a,...c,...d], N=[...n,...n,...n,...n,...n,...n]; prims.push({pos:new Float32Array(P),nrm:new Float32Array(N),uv:null,col,image:null}); };
    quad([-40,-5,0],[40,-5,0],[40,wy+30,0],[-40,wy+30,0],[0,0,1],SCN.ground.concat([1])); // ground (our own flat concrete stand-in)
    quad([-RIG.wallHalfW,wy,0],[RIG.wallHalfW,wy,0],[RIG.wallHalfW,wy,RIG.wallH],[-RIG.wallHalfW,wy,RIG.wallH],[0,-1,0],SCN.wall.concat([1])); // concrete wall (bul_concrete target)
    const vx=RIG.victimX; [[[vx-0.09,D,0.45],[0.13,0.13,0.9]],[[vx+0.09,D,0.45],[0.13,0.13,0.9]],[[vx,D,1.2],[0.42,0.22,0.62]],[[vx,D,1.64],[0.2,0.2,0.24]],[[vx-0.28,D,1.18],[0.1,0.1,0.58]],[[vx+0.28,D,1.18],[0.1,0.1,0.58]]]
      .forEach(([c,s])=>{ const t=boxTris({c:[c[0],c[2],c[1]],s:[s[0],s[2],s[1]]}); const P=new Float32Array(t.P.length), N=new Float32Array(t.N.length); // boxTris is y-up: swap to z-up
        for(let i=0;i<t.P.length;i+=3){ P[i]=t.P[i]; P[i+1]=t.P[i+2]; P[i+2]=t.P[i+1]; N[i]=t.N[i]; N[i+1]=t.N[i+2]; N[i+2]=t.N[i+1]; } prims.push({pos:P,nrm:N,uv:null,col:SCN.figure.concat([1]),image:null}); });
    meshes[k]={bufs:upload({prims})}; return meshes[k]; }
  let casingB=null; function casingBufs(){ return casingB||(casingB=upload(casingMesh())); }
  function weaponMesh(w){ const k='w:'+w; if(meshes[k]) return meshes[k]; const src=A&&A.weapons&&A.weapons[w]; const m=src&&src.glb?fromGlb(src.glb,src.info,w):standIn(w);
    meshes[k]={m,bufs:upload(m)}; return meshes[k]; }
  /* the fixed rig for this frame */
  function rig(D,w,aspect,shotSeed){ const M=RIG.muzzle, eye=V3.add(M,RIG.eyeOff), aimAt=[RIG.aim[0],D+RIG.wallBehindM,RIG.aim[1]], view=lookAt(eye,aimAt,[0,0,1]), proj=perspective(RIG.fovY,aspect,0.05,400), vp=mul(proj,view);
    const victim=[RIG.victimX,D,0], f=V3.norm(V3.sub(aimAt,M)), u0=[0,0,1], r=V3.norm(V3.cross(f,u0)), u=V3.cross(r,f);
    return {M,eye,view,proj,vp,victim,aimAt,f,r,u,wallY:D+RIG.wallBehindM}; }
  function modelMatrix(G,mz){ // model (+X barrel,+Y up,+Z right) -> world, Gun_Muzzle pinned at G.M
    const m=new Float32Array(16); const X=G.f, Y=G.u, Z=G.r; m[0]=X[0]; m[1]=X[1]; m[2]=X[2]; m[4]=Y[0]; m[5]=Y[1]; m[6]=Y[2]; m[8]=Z[0]; m[9]=Z[1]; m[10]=Z[2]; m[15]=1;
    const t=V3.sub(G.M,[X[0]*mz[0]+Y[0]*mz[1]+Z[0]*mz[2],X[1]*mz[0]+Y[1]*mz[1]+Z[1]*mz[2],X[2]*mz[0]+Y[2]*mz[1]+Z[2]*mz[2]]); m[12]=t[0]; m[13]=t[1]; m[14]=t[2]; return m; }
  const xform=(m,p)=>[m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]];
  function project(G,p,cw,ch){ const v=G.vp, x=v[0]*p[0]+v[4]*p[1]+v[8]*p[2]+v[12], y=v[1]*p[0]+v[5]*p[1]+v[9]*p[2]+v[13], w=v[3]*p[0]+v[7]*p[1]+v[11]*p[2]+v[15]; if(w<0.05) return null;
    return [(x/w*0.5+0.5)*cw,(0.5-y/w*0.5)*ch,w]; }
  function impactPoint(G){ return [G.aimAt[0],G.aimAt[1],G.aimAt[2]]; } /* extra (c): the aim point, every shot. No side, no spread */
  function background(cw,ch){ const lt=lightNow(), SK=((window.MMSceneSky||{})[lt]||{}).sky; /* rebrand v2: brand/scene-sky.js; follows the Day/Night toggle */
    const key=cw+'x'+ch+lt; if(bgFor===key) return; bgFor=key; const c=document.createElement('canvas'); c.width=Math.max(2,cw>>2); c.height=Math.max(2,ch>>2); const x=c.getContext('2d');
    const g=x.createLinearGradient(0,0,0,c.height); (SK||[[0,'#141127'],[0.55,'#0d0e18'],[1,'#08090d']]).forEach(z=>g.addColorStop(z[0],z[1])); x.fillStyle=g; x.fillRect(0,0,c.width,c.height); R.setBackground(c); }
  function cellUv(tx,f,fu,fv){ const g=tx.grid||{cols:1,rows:1}, n=g.cols*g.rows; f=((Math.round(f)%n)+n)%n; const cx=f%g.cols, cy=Math.floor(f/g.cols), w=tx.src.width||1, h=tx.src.height||1, iu=0.5/w, iv=0.5/h;
    let u0=cx/g.cols+iu, u1=(cx+1)/g.cols-iu, v0=cy/g.rows+iv, v1=(cy+1)/g.rows-iv; if(fu) [u0,u1]=[u1,u0]; if(fv) [v0,v1]=[v1,v0]; return [[u0,v0],[u1,v0],[u1,v1],[u0,v1]]; }
  /* assets: {json (flags applied by the controller), textures:{name:{src:Image|Canvas, grid, placeholder?}}, weapons:{pistol:{glb, info}|null, rifle:...}, key} */
  function setAssets(a){ A=a; Object.keys(tintCache).forEach(k=>delete tintCache[k]); Object.keys(meshes).filter(k=>k.startsWith('w:')).forEach(k=>delete meshes[k]); rulesCache={}; }
  let rulesCache={};
  function rulesFor(effect){ const k=effect+'|'+(A&&A.key); if(rulesCache[k]!==undefined) return rulesCache[k]; let res=null;
    try{ const tex={}; Object.keys(A.textures||{}).forEach(n=>{ tex[n]='rtr:'+n; }); res=RFX.toRules(A.json,{play:[effect],textures:tex,cacheKey:A.key,camDist:12}); }catch(e){ res=null; last.ruleErrors=(last.ruleErrors||[]).concat(effect+': '+e.message); }
    rulesCache[k]=res; return res; }
  /* event colour tint from the export (timing.colourTint: two 0xAARRGGBB ends, one random pick per shot). Read as ARGB: an INTERPRETATION (0xA0FFD280 = orange
     at a=0.63 reads right); the kit's real-fx v15 does not apply it yet. Without it the rifle's muzzle core (a=0.35..0.63) whites the close-up frame out. */
  const tintCache={}, tintAlphaUnverified=new Set(); function tintOf(effect,ruleId,seed){ const k=effect+'|'+ruleId+'|'+(A&&A.key); let T=tintCache[k];
    if(T===undefined){ T=null; const s=(A&&A.json&&A.json.sim||[]).find(x=>x.effect===effect&&x.particleRule===ruleId), ct=s&&s.timing&&s.timing.colourTint;
      const dec=h=>{ const n=typeof h==='string'?parseInt(h.replace(/^0x/i,''),16):h; return Number.isFinite(n)?[(n>>>16&255)/255,(n>>>8&255)/255,(n&255)/255,(n>>>24&255)/255]:null; };
      if(Array.isArray(ct)&&ct.length){ const a=dec(ct[0]), b=dec(ct[1]!=null?ct[1]:ct[0]); if(a&&b) T=[a,b]; }
      // 0xAARRGGBB VERIFIED (gta). RGB only where the rule allows tinting (behaviours.colour.rgbCanTint); every stock tracer / muzzle / eject / impact rule has 0.
      // The tint ALPHA is still applied: UNVERIFIED whether the game applies it when rgbCanTint=0 (TODO: in-game clip).
      const co=s&&s.behaviours&&s.behaviours.colour, canTint=!(co&&(co.rgbCanTint===0||co.rgbCanTint===false));
      if(T&&!canTint){ T=T.map(c=>[1,1,1,c[3]]); if(T[0][3]<1||T[1][3]<1) tintAlphaUnverified.add(ruleId); } tintCache[k]=T; }
    if(!T) return [1,1,1,1]; const u=RT.rng(seed*131+7)(); return [0,1,2,3].map(i=>T[0][i]+(T[1][i]-T[0][i])*u); }
  function texOf(name){ return A&&A.textures&&name&&A.textures[name]||(A&&A.textures&&A.textures.__placeholder)||null; }
  /* effect particles -> items. frame = {o (origin), x, y, z (unit axes of the effect's local frame in world)} */
  function effectItems(items,effect,frame,shot,G,cw,ch,scale,counts,cal,light){ const res=rulesFor(effect); if(!res) return; const sz=cal&&cal.size>0?cal.size:1, litAmb=light==='day'?CAL.litDay:SC.litAmbient; /* cal: CAL.muzzle for the muzzle effect, else null */ const sim=window.MMSim.simulate(res,{t:shot.age,seed:shot.seed+1,camDist:12,groundZ:-frame.o[2]});
    for(const p of sim.particles){ const r=res.rules[p.rule], H=r.particle.head, B=r.particle.beh, tx=r.texture&&r.texture.name?texOf(r.texture.name):null; if(!tx) continue; // model rules (casing) have no texture: drawn as our own casing mesh
      const wp=[0,1,2].map(i=>frame.o[i]+(frame.x[i]*p.pos[0]+frame.y[i]*p.pos[1]+frame.z[i]*p.pos[2])*sz); if(effect.startsWith('eject')&&wp[2]<0.005) wp[2]=0.005;
      const c=project(G,wp,cw,ch); if(!c) continue; const f=G.proj[5]*ch/2/c[2]; let hw=p.w/2*f*sz, hh=p.h/2*f*sz, cov=1, thinU=false, thinV=false; const mp=SC.minPx;
      const flashRule=!!cal&&RT.MUZZLE_FLASH.indexOf(r.id)>=0, add=H.BlendSet===1||(flashRule&&cal.addLum&&H.DiffuseMode===4); /* #15: a flash rule is light */
      if(hw<mp){ cov*=Math.sqrt(Math.max(hw,1e-4)/mp); hw=mp; thinU=true; } if(hh<mp){ cov*=Math.sqrt(Math.max(hh,1e-4)/mp); hh=mp; thinV=true; }
      let corners; const vw=[0,1,2].map(i=>frame.x[i]*p.vel[0]+frame.y[i]*p.vel[1]+frame.z[i]*p.vel[2]), sp=V3.len(vw);
      if(flashRule&&cal.along){ const c2=project(G,V3.add(wp,V3.mul(frame.x,0.05)),cw,ch); let dx=c2?c2[0]-c[0]:1, dy=c2?c2[1]-c[1]:0; const l=Math.hypot(dx,dy)||1; dx/=l; dy/=l; const nx=-dy, ny=dx, ox=c[0]+dx*hw*0.25, oy=c[1]+dy*hw*0.25; /* the picture's left edge leads (GUESS from the rule's -93 degree start angle) */
        corners=[[ox+dx*hw-nx*hh,oy+dy*hw-ny*hh],[ox-dx*hw-nx*hh,oy-dy*hw-ny*hh],[ox-dx*hw+nx*hh,oy-dy*hw+ny*hh],[ox+dx*hw+nx*hh,oy+dy*hw+ny*hh]]; }
      else if(p.align===1&&sp>1e-3){ const c2=project(G,V3.add(wp,V3.mul(vw,0.05/sp)),cw,ch); let dx=c2?c2[0]-c[0]:0, dy=c2?c2[1]-c[1]:-1; const l=Math.hypot(dx,dy)||1; dx/=l; dy/=l; const nx=-dy, ny=dx;
        corners=[[c[0]+dx*hh-nx*hw,c[1]+dy*hh-ny*hw],[c[0]+dx*hh+nx*hw,c[1]+dy*hh+ny*hw],[c[0]-dx*hh+nx*hw,c[1]-dy*hh+ny*hw],[c[0]-dx*hh-nx*hw,c[1]-dy*hh-ny*hw]]; }
      else { const a=-(p.angle||0)*Math.PI/180, ca=Math.cos(a), sa=Math.sin(a); corners=[[-hw,-hh],[hw,-hh],[hw,hh],[-hw,hh]].map(([x,y])=>[c[0]+x*ca-y*sa,c[1]+x*sa+y*ca]); }
      const an=B.AnimateTexture, f0=Math.floor(p.frame), fb=an&&an.DoFrameBlending?p.frame-f0:0, lastF=an?an.LastFrameID:(H.TexFrameIDMax||0);
      const lit=H.IsLit?litAmb:0, em=p.emissive*(add?SC.exposureAdd:SC.exposure)+lit; let aMul=1, eMul=1;
      if(r.tune){ const T=r.tune; if(T.alpha!=null) aMul*=T.alpha; if(T.exposure!=null) eMul*=T.exposure; if(T.visibleS>0){ const ag=p.age||0, v=T.visibleS; aMul*=ag<v*0.5?1:Math.max(0,1-(ag-v*0.5)/(v*0.5)); } }
      if(r.saPx){ const K=r.saPx, x=p.lr||0; let v=K[K.length-1][1]; for(let i=0;i<K.length;i++){ if(x<=K[i][0]){ v=i?K[i-1][1]+(K[i][1]-K[i-1][1])*(x-K[i-1][0])/Math.max(1e-6,K[i][0]-K[i-1][0]):K[0][1]; break; } } aMul*=Math.max(0,v); }
      const ti=tintOf(effect,r.id,shot.seed); let alpha=p.alpha*cov*aMul*ti[3]; const sc=Math.min(scale[r.id]||1,A.compMax||1); /* GUESS: no light compensation for capped counts by default: the game's per-emitter particle pool limit is unknown and summing 10000 lit glows whites the frame out. TODO-calibrate vs an in-game clip */ if(sc>1) alpha=add?alpha*sc:1-Math.pow(1-Math.min(alpha,0.999),sc);
      if(flashRule) alpha=Math.min(1,alpha*cal.gain)*(light==='day'?cal.day:1);
      if(alpha<=0.002) continue; const thin=uv=>{ if(thinU){ const m=(uv[0][0]+uv[1][0])/2; uv.forEach(q=>q[0]=m); } if(thinV){ const m=(uv[0][1]+uv[2][1])/2; uv.forEach(q=>q[1]=m); } return uv; };
      items.push({depth:c[2],tex:tx,additive:add,lum:H.DiffuseMode===4,corners,uv:thin(cellUv(tx,f0,p.flipU,p.flipV)),uv1:thin(cellUv(tx,Math.min(f0+1,lastF),p.flipU,p.flipV)),fb,
        col:capHue([p.rgb[0]*ti[0]*em*eMul,p.rgb[1]*ti[1]*em*eMul,p.rgb[2]*ti[2]*em*eMul,alpha],CAL.peak),key:effect}); counts[effect]=(counts[effect]||0)+1; } }
  /* the tracer + tracer smoke: one stretched quad per spawned particle, Gun_Muzzle -> impact */
  function streakItems(items,spec,shot,M,I,G,cw,ch,counts,isSmoke,light,flashOn){ if(!spec) return null; const r=RT.rng(shot.seed*31+(isSmoke?7:3)); const res=rulesFor(RT.TRACER), rule=res&&res.rules.find(x=>x.id===spec.rule);
    const tx=texOf(spec.texture); if(!tx) return null; let out=null;
    const GLg=GLK(), E=(!isSmoke&&GLg&&A.json&&A.json.__tracerLook)||null, kind=E?GLg.kind(E):null, tab=!!E&&!(E.rgb&&kind==='add'); /* tab: drawn from the shared table (see CAL). The glowing rainbow keeps the cap: its game look is being changed elsewhere */
    const dM=V3.len(V3.sub(M,G.eye)), dI=V3.len(V3.sub(I,G.eye)), farK=GLg&&!isSmoke?Math.max(1,GLg.TAPER*dI/Math.max(1e-6,dM)):1; /* far end: at least TAPER of the muzzle end's screen width */
    const dayK=GLg&&light==='day'?GLg.BURN.day/GLg.BURN.night:1; /* an additive streak by day adds only this share (the game's day exposure) */
    for(let k=0;k<spec.count;k++){ const life=L(spec.life[0],spec.life[1],r()), lr=shot.age/life; if(lr<0||lr>1) continue; const rc=r(), rs=r(), re=r();
      const c0=RT.evalK(spec.rgbaMin,lr)||[1,1,1,1], c1=RT.evalK(spec.rgbaMax,lr)||c0, rch=spec.proportional===false?[r(),r(),r(),rc]:null, col=c0.map((v,i)=>{ const x=L(v,c1[i],rch?rch[i]:rc); return (rch||spec.clampRgb)?Math.min(1,Math.max(0,x)):x; }); /* RGBAProportional 0: a random number per channel, clamped; RGB Cycle (1.7.4) is one number per shot with keys outside 0-1, clamped as the game does */ const ek=spec.emissive?RT.evalK(spec.emissive,lr):null, emis=ek?L(ek[0],ek[1],re):1;
      const w0=RT.evalK(spec.whdMin,lr)||[1,1], w1=RT.evalK(spec.whdMax,lr)||w0, tb=RT.evalK(spec.tblr,lr)||[1,1,1,1]; let wM=L(w0[0],w1[0],rs)*(tb[2]+tb[3])/2;
      let aMul=1, eMul=1; if(rule&&rule.tune){ if(rule.tune.alpha!=null) aMul*=rule.tune.alpha; if(rule.tune.exposure!=null) eMul*=rule.tune.exposure; }
      const em=spec.glowMode==='off'?1:emis*(spec.additive?SC.exposureAdd:SC.exposure)+(spec.lit?SC.litAmbient:0); /* Glow Off: normal blending, drawn in the colour as picked */
      /* #14 NOT APPLIED YET: spec.lodSize is never set (tracerSpec returns the LOD range lodEvoM only), so lod() is always 1. The effect rule
         has a LOD size scalar of 200 between 20 and 80 m (timing.evolutions); whether that is what keeps the filmed line from narrowing
         (see TAPER above) cannot be told from the 10 m clips. Left until a long-range clip exists. */
      const lod=d=>{ const e=spec.lodEvoM; if(!e||!(spec.lodSize>1)) return 1; const a=Math.min(e[0],e[1]), b=Math.max(e[0],e[1]); return L(1,spec.lodSize,cl((d-a)/Math.max(1e-6,b-a),0,1)); };
      const sa=spec.superAlpha>1?spec.superAlpha:Math.max(0,(RT.evalK(spec.superalphaKeys||(isSmoke||!GLg?null:GLg.SUPERALPHA.map(q=>[q[0],q[1],0,0,0])),lr)||[1])[0]); /* #3 the rule's opacity keys over the life, or held (spec.superAlpha) */
      let rgb, pick=false, aK=1, core=0;
      if(tab&&kind==='add'){ const b=GLg.burn(E,light)/Math.max(1,spec.count), pk=cellPeak(tx,spec.frame), m=E.shot?1:Math.max(col[0],col[1],col[2]); /* 1.7.3 RGB Cycle: that shot's own colour as it is (burn 1), like the 2D previews */ rgb=m>0?[col[0]/m*b/pk,col[1]/m*b/pk,col[2]/m*b/pk]:[0,0,0]; core=pk; } /* #6 Glow On: colour x BURN at the picture's brightest texel; the particles of one shot share it */
      else if(tab){ const l=GLg.lit(light,shot.age,flashOn); rgb=[col[0]*l[0],col[1]*l[1],col[2]*l[2]]; pick=!E.rgb; if(kind==='soft') aK=GLg.SOFT_ALPHA; } /* #8 Glow Off: the colour lit by the scene; the texture cuts the shape (the rainbow picture keeps its own hues) */
      else { const c4=capHue([col[0]*em*eMul,col[1]*em*eMul,col[2]*em*eMul,1],isSmoke?CAL.peak:peakFor(spec)), dk=spec.additive&&!isSmoke?dayK:1; rgb=[c4[0]*dk,c4[1]*dk,c4[2]*dk]; }
      const dir=V3.norm(V3.sub(I,M)), ends=[M,I].map((P,ei)=>{ const vd=V3.sub(P,G.eye), side=V3.norm(V3.cross(dir,vd)), hw=wM/2*lod(V3.len(vd))*(ei?farK:1); return [V3.add(P,V3.mul(side,hw)),V3.sub(P,V3.mul(side,hw))]; });
      const pM=project(G,M,cw,ch), pI=project(G,I,cw,ch); if(!pM||!pI) continue; const cs=[ends[0][0],ends[0][1],ends[1][1],ends[1][0]].map(P=>project(G,P,cw,ch)); if(cs.some(x=>!x)) continue;
      const wpx=Math.min(Math.hypot(cs[0][0]-cs[1][0],cs[0][1]-cs[1][1]),Math.hypot(cs[2][0]-cs[3][0],cs[2][1]-cs[3][1])); let cov=1, thin=false; // sub-pixel: widen to minPx, keep the light (sqrt coverage, as the sim)
      if(wpx/2<SC.minPx){ cov=Math.sqrt(Math.max(wpx/2,1e-3)/SC.minPx); thin=true; const fix=(a,b)=>{ const mx=(a[0]+b[0])/2, my=(a[1]+b[1])/2; let dx=a[0]-b[0], dy=a[1]-b[1]; const l=Math.hypot(dx,dy)||1; dx/=l; dy/=l; return [[mx+dx*SC.minPx,my+dy*SC.minPx],[mx-dx*SC.minPx,my-dy*SC.minPx]]; };
        const s0=fix(cs[0],cs[1]), s1=fix(cs[3],cs[2]); cs[0]=s0[0]; cs[1]=s0[1]; cs[3]=s1[0]; cs[2]=s1[1]; }
      /* 1.7.4: the streak's picture is turned half a turn (U and V) so its BOTTOM rows are at the muzzle, as in game (filmed Dec 13: the bottom
         of the cell, y = 255, is where the line leaves the gun; tools/tracer_word.py). Before, the top was at the muzzle: the rainbow ran from
         purple at the gun to white at the target (the other previews and the game start white at the gun), the typed word started at the target
         and the gun-end taper (C.9) would have faded the far end. Half a turn, not a mirror: the word still reads, from the muzzle. The smoke is not turned. */
      const uv=cellUv(tx,spec.frame,!isSmoke,!isSmoke); if(thin){ const m=(uv[0][0]+uv[1][0])/2; uv.forEach(q=>q[0]=m); } /* extra (c): no random left-right mirror per shot (the rule's FlipChanceU): every shot is drawn the same way */
      const alpha=col[3]*cov*(tab?1:aMul)*aK*(isSmoke?1:sa); if(alpha<=0.002) continue; /* the real-fx class tune (aMul) is not for a table-drawn streak */ /* spec.superAlpha (dark colour, held opaque) or the keys: the sprite shader clamps vertex alpha x texture alpha to 1, as the game's does */
      /* WAVE / YOUR WORD AT FULL LENGTH (preview fixes, extra a). The picture runs along the line. One quad of two triangles maps it
         unevenly (each triangle stretches the picture its own way, so the wave came out sheared, with fewer and lopsided waves, as if
         cut in half). The quad is cut into PIC_SLICES slices along the line: slice i shows the picture from i/N to (i+1)/N and sits
         where MMTracerLookSim.game.along() puts that part of the line on film (the waves bunch toward the aim point), inside the same
         outline as before. All 4 waves / the whole word show from the muzzle to the aim point. A Line stays one quad. */
      const base={depth:(pM[2]+pI[2])/2,tex:tx,additive:spec.additive,lum:false,pick,core,uv1:null,fb:0,col:[rgb[0],rgb[1],rgb[2],alpha],key:isSmoke?'tracer-smoke':'tracer'};
      const slices=!isSmoke&&GLg&&E&&E.style&&E.style!=='line'?PIC_SLICES:1;
      if(slices>1){ const lp=(a,b,f)=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f], vv=a=>uv[0][1]+(uv[3][1]-uv[0][1])*a;
        for(let i=0;i<slices;i++){ const a0=i/slices, a1=(i+1)/slices, f0=GLg.along(a0), f1=GLg.along(a1);
          items.push(Object.assign({},base,{corners:[lp(cs[0],cs[3],f0),lp(cs[1],cs[2],f0),lp(cs[1],cs[2],f1),lp(cs[0],cs[3],f1)],uv:[[uv[0][0],vv(a0)],[uv[1][0],vv(a0)],[uv[1][0],vv(a1)],[uv[0][0],vv(a1)]]})); } }
      else items.push(Object.assign(base,{corners:cs.map(x=>[x[0],x[1]]),uv}));
      counts[isSmoke?'tracer-smoke':'tracer']=(counts[isSmoke?'tracer-smoke':'tracer']||0)+1; out={start:[pM[0],pM[1]],end:[pI[0],pI[1]],widthPx:wpx,widthM:wM,life,kind:kind||'old',table:tab,fade:sa,rgb:rgb.slice(),alpha,pick,peak:tab&&kind==='add'?cellPeak(tx,spec.frame):null,slices}; }
    return out; }
  /* TRACER SMOKE (preview fixes #11c): one faint thin wisp along the line, from the shared table (MMTracerLookSim.game.smokePaint: 6.5 %
     opacity, 0.9 % of the frame height, about 0.3 s; +7 of 255 at night and -10 by day on film). Before, the smoke rule was drawn with the
     streak code as a quad 0.13 to 1 m wide for up to 0.9 s. The COLOUR is the smoke rule's own after applyFlags (stock grey 0.83, or the
     cyan / red smoke preset with its glow), lit by Day / Night, or at the preset's own strength when it glows (emissive >= 1). */
  function wispItems(items,spec,shot,M,I,G,cw,ch,counts,light,SMK){ const GLg=GLK(); if(!GLg||!spec) return null; const sp=GLg.smokePaint(SMK,light,shot.age); if(!sp) return null; const tx=texOf(spec.texture); if(!tx) return null;
    const c0=RT.evalK(spec.rgbaMin,0.3)||[0.83,0.83,0.83,1], em=spec.emissive?(RT.evalK(spec.emissive,0)||[0])[0]:0, glows=em>=1, l=glows?[GLg.SMOKE.tintLit,GLg.SMOKE.tintLit,GLg.SMOKE.tintLit]:GLg.LIT[light==='day'?'day':'night'];
    const wM=sp.widthFrac/GLg.CELL_FRAC*GLg.QUAD_M, dM=V3.len(V3.sub(M,G.eye)), dI=V3.len(V3.sub(I,G.eye)), farK=Math.max(1,GLg.TAPER*dI/Math.max(1e-6,dM)), dir=V3.norm(V3.sub(I,M));
    const ends=[M,I].map((P,ei)=>{ const vd=V3.sub(P,G.eye), side=V3.norm(V3.cross(dir,vd)), hw=wM/2*(ei?farK:1); return [V3.add(P,V3.mul(side,hw)),V3.sub(P,V3.mul(side,hw))]; });
    const pM=project(G,M,cw,ch), pI=project(G,I,cw,ch); if(!pM||!pI) return null; const cs=[ends[0][0],ends[0][1],ends[1][1],ends[1][0]].map(P=>project(G,P,cw,ch)); if(cs.some(x=>!x)) return null;
    const alpha=Math.min(1,sp.alpha/Math.max(0.05,cellPeak(tx,spec.frame,true))); if(alpha<=0.002) return null;
    items.push({depth:(pM[2]+pI[2])/2,tex:tx,additive:false,lum:false,pick:true,core:0,corners:cs.map(x=>[x[0],x[1]]),uv:cellUv(tx,spec.frame,false,false),uv1:null,fb:0,col:[c0[0]*l[0],c0[1]*l[1],c0[2]*l[2],alpha],key:'tracer-smoke'});
    counts['tracer-smoke']=(counts['tracer-smoke']||0)+1; return {alpha:sp.alpha,widthM:wM,rgb:[c0[0]*l[0],c0[1]*l[1],c0[2]*l[2]],glows,preset:SMK&&SMK.preset||null}; }
  function render(ro){ if(!A) return null; const cw=canvas.width=Math.max(2,Math.round((canvas.clientWidth||900)*(window.devicePixelRatio||1))), ch=canvas.height=Math.max(2,Math.round((canvas.clientHeight||560)*(window.devicePixelRatio||1)));
    const mode=RT.MODES[ro.mode]||RT.MODES['pistol-semi'], w=mode.weapon, D=cl(+ro.distM||10,2,80), G=rig(D,w,cw/ch), light=lightNow(); background(cw,ch);
    const wm=weaponMesh(w), mm=modelMatrix(G,wm.m.muzzle), muzzleW=xform(mm,wm.m.muzzle), ejectW=xform(mm,wm.m.eject), sc=sceneMesh(D,light);
    const cad=ro.cadence||RT.cadence(mode.id,A.weapons&&A.weapons[w]); const shots=RT.shotsAt(cad,ro.t,3.2);
    const items=[], counts={}, scale=A.scale||{}; let tracerOut=null, smokeOut=null, flash=0;
    const GLr=GLK(), SMK=GLr?GLr.smoke(ro.P||{}):null; /* the Smoke switch as every preview reads it */
    const tl=ro.P?+ro.P['tracer-length']:NaN, lenK=tl>0&&tl<1?Math.max(0.05,tl):1; /* #5 tracer-length under 1: a shorter line that still ENDS at the aim point (the game ends the line at the crosshair); 1 and above is the whole line */
    const fMuz={o:muzzleW,x:G.f,y:V3.mul(G.r,-1),z:G.u}, fEj={o:ejectW,x:G.r,y:G.f,z:G.u};
    const spT=A.spec&&A.spec.tracer, spS=A.spec&&A.spec.smoke, flashOn=!(ro.P&&ro.P['tracer-muzzle-flash']==='off');
    for(const s of shots){ const I=impactPoint(G), fImp={o:I,x:[1,0,0],y:[0,0,1],z:[0,-1,0]};
      effectItems(items,mode.muzzle,fMuz,s,G,cw,ch,scale,counts,CAL.muzzle,light); effectItems(items,mode.eject,fEj,s,G,cw,ch,scale,counts,null,light); effectItems(items,mode.impact,fImp,s,G,cw,ch,scale,counts,null,light);
      if(GLr){ if(SMK.on){ const w=wispItems(items,spS,s,muzzleW,I,G,cw,ch,counts,light,SMK); if(w) smokeOut=w; } }
      else if(ro.P&&ro.P['tracer-smoke']!=='off') streakItems(items,spS,s,muzzleW,I,G,cw,ch,counts,true,light,flashOn); /* the table is not loaded: the old smoke quad */
      const Ms=lenK<1?V3.add(I,V3.mul(V3.sub(muzzleW,I),lenK)):muzzleW;
      const tr=streakItems(items,spT,s,Ms,I,G,cw,ch,counts,false,light,flashOn); if(tr) tracerOut=Object.assign(tr,{shot:s.index,impact:I});
      if(s.age<0.05&&!(ro.P&&ro.P['tracer-muzzle-flash']==='off')) flash=Math.max(flash,1-s.age/0.05); }
    const casings=[]; { const cm=casingBufs(); for(const s of shots){ const c=casingAt(ejectW,fEj,s,s.age,RT.rng); if(c) casings.push({bufs:cm,m:c.m,p:c.p}); } }
    const dec=[], parts=items.sort((a,b)=>b.depth-a.depth), batches=[];
    for(const it of parts){ let b=batches[batches.length-1]; if(!b||b.src!==it.tex.src||b.additive!==it.additive||b.lum!==it.lum||!!b.pick!==!!it.pick||(b.core||0)!==(it.core||0)){ b={src:it.tex.src,additive:it.additive,lum:it.lum,pick:!!it.pick,core:it.core||0,list:[],key:it.key}; batches.push(b); } b.list.push(it); }
    const toClip=(x,y)=>[x/cw*2-1,1-y/ch*2];
    for(const b of batches){ const v=new Float32Array(b.list.length*66); let o=0; for(const it of b.list){ const u=it.uv, u1=it.uv1||it.uv; for(const i of [0,1,2,0,2,3]){ const [x,y]=toClip(it.corners[i][0],it.corners[i][1]);
        v[o++]=x; v[o++]=y; v[o++]=u[i][0]; v[o++]=u[i][1]; v[o++]=u1[i][0]; v[o++]=u1[i][1]; v[o++]=it.col[0]; v[o++]=it.col[1]; v[o++]=it.col[2]; v[o++]=it.col[3]; v[o++]=it.fb; } } b.verts=v; }
    const tint=(A.muzzleTint||[1,0.62,0.36]), FC=tint.map(c=>c*flash*CAL.flashLight);
    R.draw(batches,Object.assign({},SC,{spill:CAL.spill,under:(g,tg)=>drawMeshes(tg,G,[{bufs:sc.bufs,m:null},{bufs:wm.bufs,m:mm}].concat(casings),muzzleW,FC,(SCENE[light]||SCENE.night).amb)}));
    last={light,smoke:smokeOut,smokeLook:SMK,lengthK:lenK,aimPx:(p=>p&&[p[0],p[1]])(project(G,G.aimAt,cw,ch)),eyeWorld:G.eye,mode:mode.id,gun:mode.gun,fireMode:mode.fireMode,muzzleEffect:mode.muzzle,ejectEffect:mode.eject,weapon:w,distM:D,cw,ch,items:items.length,batches:batches.length,counts,shots:shots.length,cadence:cad,muzzleWorld:muzzleW,muzzlePx:(p=>p&&[p[0],p[1]])(project(G,muzzleW,cw,ch)),
      ejectWorld:ejectW,aimDir:G.f,tracer:tracerOut,victimPx:(p=>p&&[p[0],p[1]])(project(G,[RIG.victimX,D,1.2],cw,ch)),weaponModel:wm.m.model,standIn:!!wm.m.standIn,ejectSource:wm.m.ejectSource||'stand-in',muzzleCheck:wm.m.muzzleCheck||null,casings:casings.length,casingPx:casings.map(c=>(p=>p&&[p[0],p[1]])(project(G,c.p,cw,ch))),tintAlphaUnverified:[...tintAlphaUnverified],flash,texLoaded:last.texLoaded||0,ruleErrors:last.ruleErrors||null};
    return last; }
  function drawMeshes(tg,G,list,FP,FC,amb){ if(!depth||depthFor!==tg.w+'x'+tg.h){ if(depth) gl.deleteRenderbuffer(depth); depth=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,depth); gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,tg.w,tg.h); depthFor=tg.w+'x'+tg.h; }
    gl.bindFramebuffer(gl.FRAMEBUFFER,tg.fbo); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth); gl.viewport(0,0,tg.w,tg.h);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    gl.useProgram(prog.p); const u=prog.u; gl.uniformMatrix4fv(u.uVP,false,G.vp); gl.uniform1f(u.uHdr,tg.hdrScale); gl.uniform3f(u.uL,0.35,-0.6,0.8); gl.uniform3fv(u.uFP,FP); gl.uniform3fv(u.uFC,FC); gl.uniform1f(u.uAmb,amb||SCENE.night.amb); gl.uniform1i(u.uT,0);
    const I=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
    for(const e of list){ gl.uniformMatrix4fv(u.uM,false,e.m||I); for(const b of e.bufs){ gl.uniform4fv(u.uC,b.col); gl.uniform1f(u.uMask,b.mask?1:0); gl.uniform1f(u.uCut,b.cutoff);
        gl.bindBuffer(gl.ARRAY_BUFFER,b.p); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0); gl.bindBuffer(gl.ARRAY_BUFFER,b.nb); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,3,gl.FLOAT,false,0,0);
        if(b.u&&b.tex){ gl.bindBuffer(gl.ARRAY_BUFFER,b.u); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2,2,gl.FLOAT,false,0,0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,b.tex); gl.uniform1f(u.uUseT,1); }
        else { gl.disableVertexAttribArray(2); gl.vertexAttrib2f(2,0,0); gl.uniform1f(u.uUseT,0); }
        gl.drawArrays(gl.TRIANGLES,0,b.n); } }
    gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2); gl.disable(gl.DEPTH_TEST); gl.depthMask(true); }
  return {ok:true,canvas,setAssets,render,info:()=>Object.assign({},last),show(on){ canvas.style.display=on?'block':'none'; },
    project:(p)=>{ const cw=canvas.width, ch=canvas.height, mode=RT.MODES[last.mode]||RT.MODES['pistol-semi']; return project(rig(last.distM||10,mode.weapon,cw/ch),p,cw,ch); },
    destroy(){ canvas.remove(); }, lost:()=>R.lost(), probe:(x,y,w,h)=>R.probe(x,y,w,h)}; }
window.MMRealTracersView={create,PARTS,standIn,RIG,SCENE,CASING,casingAt};
})();
