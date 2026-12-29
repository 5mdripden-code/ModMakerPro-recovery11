/* 3D name tag in the page's preview (the mirror of modmaker/nametag_3d.py): the tag's rule flies as the pack writes it, and
   draw() puts the export's own triangles on the stage. In the game nothing is sorted by depth inside one particle model
   (owner's tests, Dec 24), so the triangles go down in the model's own order, the later over the earlier. cull = the pack hides
   the insides, so a side seen from behind is left out here too and the name reads from both sides. The light is a plain guess, not the game's.
   nametag-3d.js hands over getPluginInfo().nametag3d with set(); without a model every rule is left alone.
   Public: window.MMNametag3dSim = {set, on, applyTo, draw, fly, pose, reach}. */
'use strict';
(function(root){
  const RULE='sp_sign', E='ptxEmitterRule:', DROP=/^ptxu_(Acceleration|Noise|Collision|MatrixWeight|AnimateTexture|Rotation|Dampening|Decal):/;
  const cache=()=>typeof WeakMap!=='undefined'?new WeakMap():null, isTag=r=>!!(r&&r.id===RULE&&!r.disabled&&r.particle&&r.emitter);
  let now=null, memo=cache();
  function usable(m){ return !!(m&&m.texture&&m.flight&&+m.metres>0&&Array.isArray(m.tris)&&m.tris.length>2&&Array.isArray(m.verts)); }
  /* {tris: per triangle its three corners, uv and normal} */
  function read(m){
    const at=i=>m.verts.slice(5*i,5*i+5), faces=[];
    for(let i=0;i+2<m.tris.length;i+=3){ const v=[at(m.tris[i]),at(m.tris[i+1]),at(m.tris[i+2])], a=[0,1,2].map(k=>v[1][k]-v[0][k]), b=[0,1,2].map(k=>v[2][k]-v[0][k]);
      const n=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], l=Math.hypot(n[0],n[1],n[2])||1;
      const uv=v.map(q=>[q[3],q[4]]); uv.push(uv[2]); faces.push({i:m.tris.slice(i,i+3),uv,n:n.map(x=>x/l)}); }
    const points=[]; for(let i=0;i+4<m.verts.length;i+=5) points.push(m.verts.slice(i,i+3));
    return {faces,points,key:'lib:nametag3d:'+m.texture.length+':'+m.texture.slice(-24),src:m.texture,metres:+m.metres,cull:+m.cull===2,flight:m.flight}; }
  function set(info){ const m=info&&info.on&&info.model; now=usable(m)?read(m):null; memo=cache(); return now; }
  /* The one hover flight (modmaker/hover_3d.py), for the name tag and for a hovering 3D shape (marble3d-sim.js): the rule's particle and
     emitter, rising from f.height, held, turning, gone after f.life. metres = the model's size, rgb = its colour.
     f.rows = another movement: its finished lists come from the host and are flown as they are, there is no number of it here. */
  function fly(r, f, metres, rgb){
    const z=r.zoomApplied==null&&r.event&&Array.isArray(r.event.zoom)?(+r.event.zoom[0]+ +r.event.zoom[r.event.zoom.length-1])/2:1, m=metres/(z>0?z:1), c=rgb||[1,1,1];
    const w=f.rows||{launch:f.riseSpeed*f.rise,drag:[[0,f.damping]],size:f.pop,alpha:[[0,1],[f.fade,1],[1,0]]};
    const kfp={}; Object.keys(r.particle.kfp||{}).forEach(k=>{ if(!DROP.test(k)) kfp[k]=r.particle.kfp[k]; });
    const alpha=Math.max(0,...(kfp['ptxu_Colour:m_rgbaMinKFP']||[[0,1,1,1,1]]).map(k=>+k[4]||0));
    ['Min','Max'].forEach(s=>{ kfp[`ptxu_Size:m_whd${s}KFP`]=w.size.map(([t,k])=>[t,m*k,m*k,m*k,0]); kfp[`ptxu_Dampening:m_xyz${s}KFP`]=w.drag.map(([t,...v])=>[t,...(v.length===3?v:[v[0],v[0],v[0]]),0]);
      kfp[`ptxu_Rotation:m_angle${s}KFP`]=w.turn?w.turn.map(k=>[...k,0]):[[0,f.speed,0,0,0]]; kfp[`ptxu_Colour:m_rgba${s}KFP`]=w.alpha.map(([t,a])=>[t,...c,alpha*a]);
      if(w.from) kfp[`ptxu_Rotation:m_initialAngle${s}KFP`]=[[0,...w.from,0]]; if(w.pull) kfp[`ptxu_Acceleration:m_xyz${s}KFP`]=(s==='Max'&&w.pullTo||w.pull).map(([t,...v])=>[t,...(v.length===3?v:[0,0,v[0]]),0]); });
    const N=f.natural; if(N) ['Min','Max'].forEach((s,i)=>{ kfp[`ptxu_Rotation:m_initialAngle${s}KFP`]=[[0,...N.from[i],0]]; kfp[`ptxu_Rotation:m_angle${s}KFP`]=N.turn[i].map(k=>[...k,0]); });   // natural movement (hover_3d.natural): each kill's own pose and speed
    const beh={}; ['Age','Velocity','Size','Colour'].forEach(k=>{ if(r.particle.beh&&r.particle.beh[k]) beh[k]=r.particle.beh[k]; });
    beh.Dampening={}; beh.Rotation=Object.assign({AccumulateAngle:1,SpinBothWays:0},w.turn||N?{Axes:3}:{},w.link?{Linked:'push'}:{});
    if(w.pull) beh.Acceleration={};
    if(w.bounce!=null){ beh.Collision={CollisionChance:100,KillChance:0,Ball:f.ball,RestSpeed:f.rest}; kfp['ptxu_Collision:m_bouncinessKFP']=(Array.isArray(w.bounce)?w.bounce:[[0,w.bounce]]).map(([t,v])=>[t,v,v,0,0]); }
    const v=w.launch, G=w.ring, em=Object.assign({},r.emitter.kfp), none=[[0,0,0,0,0]];
    Object.assign(em,{[E+'m_speedScalarKFP']:[[0,v,w.launchTo!=null?w.launchTo:v,0,0]],[E+'m_particleLifeKFP']:[[0,f.life,f.life,0.01,0.01]],[E+'m_sizeScalarKFP']:[[0,100,100,100,100]],[E+'m_spawnRateOverTimeKFP']:[[0,1,1,0,0]],
      'ptxCreationDomain:m_positionKFP':[[0,f.beside||0,0,f.height,0]],'ptxCreationDomain:m_sizeOuterKFP':none,'ptxCreationDomain:m_sizeInnerKFP':none,
      'ptxTargetDomain:m_positionKFP':[[0,0,0,1,0]],'ptxTargetDomain:m_sizeOuterKFP':none,'ptxTargetDomain:m_sizeInnerKFP':none});
    if(G) Object.assign(em,{'ptxTargetDomain:m_rotationKFP':[[0,90,0,0,0]],'ptxTargetDomain:m_sizeOuterKFP':[[0,G[1],0.02,G[1],0]],'ptxTargetDomain:m_sizeInnerKFP':[[0,G[0],0,G[0],0]]});   // thrown to any side (= ground_3d.ring_rows)
    else if(em['ptxTargetDomain:m_rotationKFP']) em['ptxTargetDomain:m_rotationKFP']=none;
    return Object.assign({particle:Object.assign({},r.particle,{beh,kfp,shaderVars:{}}), emitter:Object.assign({},r.emitter,{kfp:em},G?{target:Object.assign({},r.emitter.target,{type:'Cylinder'})}:{})},f.rows?{whole:true}:{}); }      // whole: the preview's loop shows its end (preview-sim.js hitPlan)
  /* How one model p of a flight stands: p.turn = degrees about X, then Y, then Z; without it only about the upright axis (p.angle). The game's
     own order is not known: every movement ends upright in all of them (tests/test_191_hover_movements.py). */
  function pose(p){ const g=(p.turn||[0,0,p.angle||0]).map(a=>a*Math.PI/180), [cx,cy,cz]=g.map(Math.cos), [sx,sy,sz]=g.map(Math.sin);
    return q=>{ const y=q[1]*cx-q[2]*sx, z=q[1]*sx+q[2]*cx, x=q[0]*cy+z*sy; return [x*cz-y*sz,x*sz+y*cz,z*cy-q[0]*sy]; }; }
  /* Where the model r flies gets to, for the camera (preview-sim.js): rows of [metres above the hit, metres out from its axis, metres towards the
     camera, 1 = it falls to the ground]. The name tag always has them; a hovering shape brings its own for Hover spin (marble3d-sim.js). */
  const been=new Map();
  function reach(r, f, metres, points){
    const S=root&&root.MMSim; if(!S) return null;
    const key=JSON.stringify([f,metres,points.length,points[0]]), had=been.get(r.id); if(had&&had.key===key) return had.rows;
    const res={rules:[r]}, N=1600, up=new Float64Array(N).fill(-1e9), out=new Float64Array(N), near=new Float64Array(N).fill(-1e9), rows=[];      // by height, in steps of 2 cm
    for(const seed of f.natural?[1,2,3,4,5,6,7,8,9,10,11,12]:[1]) for(let n=1,p;(p=S.simulate(res,{t:n/60,seed}).particles[0]);n+=2){ const turn=pose(p), [Xx,Xy,Xz]=turn([1,0,0]), [Yx,Yy,Yz]=turn([0,1,0]), [Zx,Zy,Zz]=turn([0,0,1]), w=p.w, [px,py,pz]=p.pos;
      for(const q of points){ const a=q[0]*w, b=q[1]*w, c=q[2]*w, x=px+a*Xx+b*Yx+c*Zx, y=py+a*Xy+b*Yy+c*Zy, z=pz+a*Xz+b*Yz+c*Zz;
        const k=Math.min(N-1,Math.max(0,Math.round((z+20)*50))), r2=x*x+y*y; if(z>up[k]) up[k]=z; if(r2>out[k]) out[k]=r2; if(-y>near[k]) near[k]=-y; } }
    for(let k=0;k<N;k++) if(up[k]>-1e9) rows.push([up[k],Math.sqrt(out[k]),near[k],f.ball?1:0]);
    been.set(r.id,{key,rows}); return rows; }
  function applyRule(r){ if(!now||!isTag(r)) return r;
    const up=Object.assign({},r,{tag3d:now},fly(r,now.flight,now.metres)), rows=reach(up,now.flight,now.metres,now.points); return rows?Object.assign(up,{reach:rows}):up; }
  function applyTo(res){
    if(!now||!res||!Array.isArray(res.rules)||!res.rules.some(isTag)) return res;
    if(memo&&memo.has(res)) return memo.get(res);
    const rules=res.rules.map(applyRule); if(res.rules.hostSteps) rules.hostSteps=res.rules.hostSteps;
    const out=Object.assign({},res,{rules}); if(memo) memo.set(res,out);
    return out; }
  /* One particle p of a rule from applyTo, as draw items: p.w = the tag's width in metres. */
  const FROM=[-0.35,-0.72,0.60];   // where the light comes from
  function draw(rule, p, proj, TX, gain, items, cam){   // cam: the graphics card draws it, see marble3d-sim.js draw()
    const T=rule.tag3d, tex=T&&TX.get(T.key,{src:T.src}); if(!tex) return;
    const mid=proj(p.pos); if(!mid) return;
    const turn=pose(p), solid=cam&&cam.piece(T,turn,p.pos,p.w,[gain,gain,gain],p.alpha,{light:[0.55,0.45,0],from:FROM,cull:T.cull,sort:false,sheet:true});
    if(solid){ items.push({depth:mid[2],tex,additive:false,lum:false,lift:false,solid,fb:0,key:'sign',rule:RULE}); return; }
    const at=T.points.map(q=>{ const g=turn(q); return proj([p.pos[0]+g[0]*p.w,p.pos[1]+g[1]*p.w,p.pos[2]+g[2]*p.w]); });
    for(const f of T.faces){
      const k=f.i.map(i=>at[i]); if(k.some(q=>!q)) continue;
      if(T.cull&&(k[1][0]-k[0][0])*(k[2][1]-k[0][1])-(k[1][1]-k[0][1])*(k[2][0]-k[0][0])>=0) continue;
      let [nx,ny,nz]=turn(f.n); if(ny>0){ nx=-nx; ny=-ny; nz=-nz; }
      const l=gain*(0.55+0.45*Math.max(0,FROM[0]*nx+FROM[1]*ny+FROM[2]*nz)), o=k.map(q=>[q[0],q[1]]); o.push(o[2]);
      items.push({depth:mid[2],tex,additive:false,lum:false,lift:false,corners:o,uv:f.uv,uv1:f.uv,fb:0,col:[l,l,l,p.alpha],key:'sign',rule:RULE}); } }
  const on=()=>!!now;           // the pack has a 3D name tag, with or without a picture under it
  const api={set, on, applyTo, draw, fly, pose, reach};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  if(root) root.MMNametag3dSim=api;
})(typeof window!=='undefined'?window:null);
