/* ModMaker preview sim: PARTICLE SIMULATION of resolved rules (spec preview-sim-spec.md sec. 1-4).
   MMSim.simulate(resolved, {t, seed, camDist, dt}) -> {particles:[...], counts:{ruleId:n}, spawned:{ruleId:n}}
   Stateless: replays from 0 to t with a fixed step every call (2 s x 60 Hz, a few hundred particles), so scrubbing,
   freeze frames and replays are exact and deterministic for a seed. World: metres, z up, origin = hit point.
   Items marked TODO-calibrate are the spec's REPORTED/GUESS semantics (sec. 8 "approximate").
   opt.cal (CALIBRATION below; docs/build-book/TOLERANCE.md section 8): the explicit unit / scale calibration, never
   fitted to the clip it is judged on. Its defaults change nothing. Parity v2 (Noise, MatrixWeight follow,
   spawnRateOverDist trails, the Acceleration frame, event tint, the blank texture) is drawn only where the export
   carries it, from streams of its own, so a rule without those behaviours replays exactly as before. */
'use strict';
(function(){
const ev=(k,t)=>window.MMSimRules.evalKfp(k,t);
function rng(seed){ return function(){ seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const L=(a,b,r)=>a+(b-a)*r, cl=(x,a,b)=>Math.max(a,Math.min(b,x));
function rotEuler(v,deg){ if(!deg) return v; let [x,y,z]=v; const [a,b,c]=deg.map(d=>d*Math.PI/180); // TODO-calibrate: axis order X,Y,Z (spec sec. 3 GUESS)
  if(a){ const ca=Math.cos(a),sa=Math.sin(a); [y,z]=[y*ca-z*sa,y*sa+z*ca]; }
  if(b){ const cb=Math.cos(b),sb=Math.sin(b); [x,z]=[x*cb+z*sb,-x*sb+z*cb]; }
  if(c){ const cc=Math.cos(c),sc=Math.sin(c); [x,y]=[x*cc-y*sc,x*sc+y*cc]; }
  return [x,y,z]; }
// domain sample: uniform in volume between inner and outer (TODO-calibrate: volume vs surface, spec sec. 3)
function sampleDomain(type,outer,inner,R){
  const o=outer||[0,0,0,0], i=inner||[0,0,0,0];
  if(type==='Box') return [L(-1,1,R())*o[0],L(-1,1,R())*o[1],L(-1,1,R())*o[2]];
  if(type==='Cylinder'){ // local y = height axis, x/z radii; shell from inner.x/outer.x
    const ri=o[0]>0?cl(i[0]/o[0],0,1):0, rr=Math.sqrt(L(ri*ri,1,R())), a=R()*Math.PI*2;
    return [Math.cos(a)*rr*o[0],L(-.5,.5,R())*o[1],Math.sin(a)*rr*(o[2]||o[0])]; }
  // Sphere: x = radius (y/z = ellipsoid radii when set), inner.x = inner radius (shell)
  const rx=o[0], ry=o[1]||o[0], rz=o[2]||o[0]; if(!(rx||ry||rz)) return [0,0,0];
  const ri=rx>0?cl(i[0]/rx,0,1):0, rr=Math.cbrt(L(ri*ri*ri,1,R()));
  const u=L(-1,1,R()), a=R()*Math.PI*2, s=Math.sqrt(1-u*u);
  return [s*Math.cos(a)*rr*rx,s*Math.sin(a)*rr*ry,u*rr*rz];
}
// opt.aim 'auto': the velocity model from the rule's own exported domains (modmaker/control_map.py velocity_model).
// Filmed: a point target on the hit, with the shell outside it, aims velocity at the target and pulls in.
// An offset target (the old reverse ellipsoid) uses the target vector and scatters. No UI key decides it.
function aimFor(rule){ if(rule&&rule.aimInOut===true) return true; // 1.8.2 In, then out: resolve.js marks its own stand-in (the burst sits at its height, not on the origin)
  const V=((typeof window!=='undefined'&&window.MM_CONTROL_MAP)||{}).velocity; if(!V) return false;
  const id=String(rule&&rule.id||'').replace(/^sp_sparks_[2-9]$/,'sp_sparks');   // 1.8.7: a copy of the Sparks rule (flight.is_spark_rule) is read as Sparks
  if(!V.rules.some(p=>new RegExp(p).test(id))) return false;
  const K=(rule.emitter&&rule.emitter.kfp)||{}, f=k=>{ const r=K[k]; return r&&r.length?r[0]:null; };
  const mx=k=>{ const v=f(k); return v?Math.max(Math.abs(v[1]||0),Math.abs(v[2]||0),Math.abs(v[3]||0)):0; };
  const nrm=k=>{ const v=f(k); return v?Math.hypot(v[1]||0,v[2]||0,v[3]||0):0; };
  const tout=mx('ptxTargetDomain:m_sizeOuterKFP'), tpos=nrm('ptxTargetDomain:m_positionKFP');
  const reach=tout+tpos; if(!(reach>0)) return false;
  const ci=Math.abs((f('ptxCreationDomain:m_sizeInnerKFP')||[0,0])[1]||0), co=mx('ptxCreationDomain:m_sizeOuterKFP')+nrm('ptxCreationDomain:m_positionKFP');
  if(ci>reach) return true;
  return tout>0&&tpos<=0.5*tout&&co>=V.aimRatio*tout; }
function emitterEval(rule,name,er,evoLod){ // emitter KFP at emitter-life ratio with LOD evolution blend (spec sec. 1)
  const full=name.includes(':')?name:'ptxEmitterRule:'+name;
  let v=ev(rule.emitter.kfp[full],er);
  const o=(rule.event.evo||[]).find(e=>e.kfp===full&&(e.isLod||e.evo==='LOD'));
  if(o&&o.keys&&o.keys.length&&evoLod>0){ const ov=ev(o.keys,er), b=evoLod*(o.blend||1); v=v?v.map((x,i)=>L(x,ov[i],b)):ov; } // TODO-calibrate: linear in distance
  return v; }
// A real effect can ask for millions of births (one-shots of 10000, or a bad rate). Each birth is a
// JS object on the UI thread inside ModMakerPro. Uncapped, that allocates gigabytes, the window
// stops responding, then the garbage collector frees it and RAM falls back. These caps keep one
// frame small. Infinity must not spin: past 2^53, subtracting 1 does not move the number.
const MAX_LIVE=1200, MAX_BIRTH_STEP=64, MAX_ONESHOT=256, MAX_DRAW=2000;
// The game treats the target vector as velocity and ignores the old drag/time fudge (1.8x drag, 2.3x time).
// Height is speed x |target| x life when drag is 0. Exported dampening still slows a particle that has some.
const ENGINE_CAL={picture:{drag:1,time:1},other:{drag:1,time:1}};
// Unit / scale calibration (parity input v2: I's decoded speed predicts travel 7-15x slower than its clip; the cause
// is not known). callScale: x every distance, size and speed (the DAT entry's / weapon's call scale, unknown);
// timeScale: x the clock; motionAtPlayback 1: motion steps at the particle playback too (HANDBOOK "Playback vs
// motion"); matrixVel: the hit bone's velocity (m/s; MatrixWeight follow and spawnRateOverDist trails need it);
// frames: {ReferenceSpace: [x, y, z] degrees} rotates the Acceleration of a rule in that frame. TODO-calibrate all.
const CALIBRATION={callScale:1,timeScale:1,motionAtPlayback:0,matrixVel:[0,0,0],frames:{}};
const isPicture=rule=>!!(rule&&(rule.picture||/(^|[:_])sp_picture$/.test(String(rule.id||''))));
function finitePos(n){ return typeof n==='number'&&isFinite(n)?n:0; }
/* One per-piece random r (0..1) as three on X, Y and Z: the first is r itself, the others follow from it. No new R() is drawn, so no other rule's stream moves. */
function axisLot(r,i){ if(!i) return r; const v=Math.sin((r*1000+i)*12.9898)*43758.5453; return v-Math.floor(v); }
// Proven spin key is ±845.5814 deg/s (parity E). A non-finite rate used to poison the frame.
function finiteSpin(n){ n=+n; if(!isFinite(n)) return 0; return Math.max(-845.5814, Math.min(845.5814, n)); }
// 60 fps (1.2.0): a frame later than the last one for the same rules continues from the saved state instead of
// replaying from 0 (that replay cost 12-27 ms a frame). t snaps to the dt grid, so a continued run equals a fresh
// replay exactly. Scrubbing back, new rules or other options start over. opt.noCache turns it off.
const CACHE=typeof WeakMap!=='undefined'?new WeakMap():null;
const BLOOD_RAMP=0.08, DECAL_FADE_MIN=0.25;
// the page's own blood rules (blood_burst, blood_spray, blood_drops, ...): not the stock stun-gun blood or an effect's stock emitter
function SOFT_BLOOD(rule){ const id=String(rule&&rule.id||''); if(!rule||rule.fxStandIn||rule.fxStock||id.indexOf('blood_stungun')===0) return false;
  return rule.group==='blood'||id.indexOf('blood')===0; }
function simulate(res,opt){
  opt=opt||{}; const dt=opt.dt||1/60, T=Math.round(Math.max(0,opt.t||0)/dt)*dt, camDist=opt.camDist||5.5, groundZ=opt.groundZ!=null?opt.groundZ:-1.65;
  const out=[], counts={}, spawned={}, decals=[]; let capped=false;
  const CB=Object.assign({},CALIBRATION,opt.cal||{}), CS=+CB.callScale>0?+CB.callScale:1, TS=+CB.timeScale>0?+CB.timeScale:1, MAP=!!+CB.motionAtPlayback;
  const MV=[0,1,2].map(i=>finitePos(+(CB.matrixVel||[])[i])), MVs=Math.hypot(MV[0],MV[1],MV[2]), FR=CB.frames||{};
  const ckey=[opt.seed||1,dt,camDist,groundZ,opt.lodScale,JSON.stringify(opt.groupSize||null),res.rules.length,String(opt.aim||''),JSON.stringify(CB)].join('|');
  let cache=CACHE&&!opt.noCache?CACHE.get(res):null;
  if(!cache||cache.key!==ckey||cache.T>T+1e-9||cache.rules.some((r,i)=>r!==res.rules[i])){ cache={key:ckey,T:0,rules:res.rules.slice(),st:[]}; if(CACHE&&!opt.noCache) CACHE.set(res,cache); }
  cache.T=T;
  res.rules.forEach((rule,ri)=>{
   try{
    counts[rule.id]=0; spawned[rule.id]=0; if(rule.disabled) return;
    let st=cache.st[ri];
    if(!st){ const R0=rng((opt.seed||1)*7919+13+ri*104729); // one stream per rule: a rule's randoms never depend on t or on other rules
      const zp=rule.event.zoom, z0=Array.isArray(zp)&&isFinite(+zp[0])?+zp[0]:1, z1=Array.isArray(zp)&&zp.length>1&&isFinite(+zp[1])?+zp[1]:z0;
      // the event ZoomScalar scales the whole event (sprites, domains, travel); once per event, and not twice where realfx-model applied it
      const zm=rule.zoomApplied!=null?1:L(z0,z1,R0());
      st=cache.st[ri]={R:R0,evPB:L(rule.event.playback[0],rule.event.playback[1],R0()),zoom:(zm>0?zm:1)*CS,acc:0,shot:false,ps:[],spawned:0,decals:[],capped:false,s:0,
        RN:rng((opt.seed||1)*7919+977+ri*104729),RM:rng((opt.seed||1)*7919+1777+ri*104729),accD:0,
        aim:opt.aim==='auto'?aimFor(rule):!!(opt.aim&&opt.aim.test&&opt.aim.test(String(rule.id||'')))}; }
    const R=st.R;
    const E=rule.effect, dur=E.duration*((rule.event.endRatio||1)-(rule.event.startRatio||0));
    const effPB=E.playback||1, evPB=st.evPB, start=(rule.event.startRatio||0)*E.duration;
    const evo=cl((camDist-E.lodEvoMin)/Math.max(1e-6,E.lodEvoMax-E.lodEvoMin),0,1)*(opt.lodScale!=null?opt.lodScale:1); // lodScale: TODO-calibrate (clip: sign ~1 m at ~18 m)
    const H=rule.particle.head, B=rule.particle.beh, K=rule.particle.kfp, SV=rule.particle.shaderVars||{};
    const oneShot=!!rule.emitter.oneShot; const ps=st.ps;
    const CAL=isPicture(rule)?ENGINE_CAL.picture:ENGINE_CAL.other;
    const cr=rule.emitter.creation, tg=rule.emitter.target;
    const NZ=B.Noise, MW=B.MatrixWeight, AF=B.Acceleration&&FR[String(+B.Acceleration.ReferenceSpace||0)], RN=st.RN;
    let tNow=0;
    const birth=(er)=>{
      const g=k=>emitterEval(rule,k,er,evo);
      const life=(v=>v?L(v[0],v[1],R()):1)(g('m_particleLifeKFP'));
      const pbk=g('m_playbackRateScalarKFP'); const pb=pbk?(pbk[1]<pbk[0]?pbk[0]:L(pbk[0],pbk[1],R())):1; // TODO-calibrate: stock (2, 0.01) read as x
      let sp=sampleDomain(cr.type,g('ptxCreationDomain:m_sizeOuterKFP'),g('ptxCreationDomain:m_sizeInnerKFP'),R);
      sp=rotEuler(sp,(g('ptxCreationDomain:m_rotationKFP')||[0,0,0]).slice(0,3)); const cp=g('ptxCreationDomain:m_positionKFP'); if(cp) sp=sp.map((x,i)=>x+cp[i]);
      let tp=sampleDomain(tg.type,g('ptxTargetDomain:m_sizeOuterKFP'),g('ptxTargetDomain:m_sizeInnerKFP'),R);
      tp=rotEuler(tp,(g('ptxTargetDomain:m_rotationKFP')||[0,0,0]).slice(0,3)); const tpos=g('ptxTargetDomain:m_positionKFP'); if(tpos) tp=tp.map((x,i)=>x+tpos[i]);
      const spd=(v=>v?L(v[0],v[1],R()):0)(g('m_speedScalarKFP')); // no speed KFP -> 0 (TODO-calibrate: spec 6.6 skull/flash default speed)
      // Velocity is speed times the target vector itself (the game does not normalise it, and does not aim at the point).
      // opt.aim ('auto' = aimFor, or a RegExp on the rule id; unfilmed hypothesis, parity motions): speed x (target point -
      // creation point). The two agree for a small creation domain; only aim makes E's 38-unit sphere fly in and I's
      // shell pass through the centre.
      const Z=st.zoom, aim=st.aim; const vel=aim?tp.map((x,i)=>(x-sp[i])*spd*Z):tp.map(x=>x*spd*Z); sp=sp.map(x=>x*Z);
      if(MVs>0) sp=sp.map((x,i)=>x+MV[i]*tNow); // the emitter rides the hit bone
      // m_sizeScalarKFP is percent per axis (x width, y height, z depth), not a random min / max: sp_sparks 28 / 32 / 30,
      // stock blood_entry_shot_spray 201 / 73 / 201 (track 8). R() is still drawn, so no other random of the rule moves.
      const ssk=g('m_sizeScalarKFP'); if(ssk) R(); const gs=((opt.groupSize&&opt.groupSize[rule.group])||1)*Z, sW=(ssk?ssk[0]/100:1)*gs, sH=(ssk?ssk[1]/100:1)*gs;
      const ak=g('m_accnScalarKFP'), aS=ak?L(ak[0],ak[1],R())/100:1, dk=g('m_dampeningScalarKFP'), dS=dk?L(dk[0],dk[1],R())/100:1;
      const fmin=H.TexFrameIDMin||0, fmax=H.TexFrameIDMax||0, f0=fmin+Math.floor(R()*(fmax-fmin+1));
      const rot=B.Rotation, rInit=R(), rRate=R();
      const p={pos:sp,p0:sp.slice(),vel,age:0,life:finitePos(life)||0.01,pb:pb*evPB*effPB,sW,sH,aS,dS,rSize:R(),rCol:R(),rAcc:[R(),R(),R()],rDamp:R(),rEmis:R(),rAnim:R(),
        flipU:R()<((B.Sprite||{}).FlipChanceU||0),flipV:R()<((B.Sprite||{}).FlipChanceV||0),frame:f0,frame0:f0,angle:0,rRate};
      // CollisionChance (percent of particles that collide); only drawn when it is under 100, so other rules' streams are unchanged
      const cc=B.Collision&&B.Collision.CollisionChance!=null?+B.Collision.CollisionChance:100; if(cc<100) p.noHit=R()*100>=cc;
      if(NZ) p.rN=st.RN(); if(MW&&MVs>0) p.rMw=st.RM();
      if(rot){ const a0=ev(K['ptxu_Rotation:m_initialAngleMinKFP'],0), a1=ev(K['ptxu_Rotation:m_initialAngleMaxKFP'],0); p.angle=a0&&a1?L(finiteSpin(a0[0]),finiteSpin(a1[0]),rInit):0; if(!isFinite(p.angle)) p.angle=0; p.angle0=p.angle; p.spinDir=rot.SpinBothWays&&R()<0.5?-1:1; }
      if(rot&&rot.Linked==='push') p.rAcc=[rInit,rInit,rInit]; // the pack's BiasLinks (modmaker/ground_3d.py link): one pick for the push and the heading ...
      if(rot&&rot.Linked==='turn') p.rRate=rInit; // ... or for the start and the turn
      if(rot&&rot.Axes===3){ const t0=ev(K['ptxu_Rotation:m_initialAngleMinKFP'],0)||[0,0,0], t1=ev(K['ptxu_Rotation:m_initialAngleMaxKFP'],0)||t0; // a 3D model with a hover movement (nametag3d-sim.js): degrees about X, Y and Z
        p.turn=[0,1,2].map(i=>L(t0[i],t1[i],rot.Linked?rInit:axisLot(rInit,i))); } // min = max (the name tag): exactly its own; a min and a max (natural movement): its own pick on each axis
      if(ps.length>=MAX_LIVE){ st.capped=true; return false; }
      ps.push(p); st.spawned++; return true;
    };
    const step=(p,h0)=>{
      const lr=cl(p.age/p.life,0,1), h=MAP?h0*p.pb:h0;
      const a0=ev(K['ptxu_Acceleration:m_xyzMinKFP'],lr), a1=ev(K['ptxu_Acceleration:m_xyzMaxKFP'],lr)||a0;
      if(a0){ let a=[0,1,2].map(i=>L(a0[i],a1[i],p.rAcc[i])*p.aS); if(AF) a=rotEuler(a,AF); // EnableGravity 0 everywhere: no -9.8 (spec sec. 4)
        for(let i=0;i<3;i++) p.vel[i]+=a[i]*h; }
      const d0=ev(K['ptxu_Dampening:m_xyzMinKFP'],lr), d1=ev(K['ptxu_Dampening:m_xyzMaxKFP'],lr)||d0;
      if(d0) for(let i=0;i<3;i++) p.vel[i]*=Math.exp(-L(d0[i],d1[i],p.rDamp)*p.dS*CAL.drag*h); // TODO-calibrate: v' = -k v (spec sec. 4 GUESS)
      if(NZ){ // velocity / position noise: a uniform kick per step, sqrt(h) so the walk does not depend on the step (TODO-calibrate)
        const n0=ev(K['ptxu_Noise:m_velNoiseMinKFP'],lr), n1=ev(K['ptxu_Noise:m_velNoiseMaxKFP'],lr)||n0, q=Math.sqrt(h);
        if(n0){ const s0=Math.hypot(p.vel[0],p.vel[1],p.vel[2]); for(let i=0;i<3;i++) p.vel[i]+=L(n0[i],n1[i],p.rN)*(2*RN()-1)*q;
          if(NZ.KeepConstantSpeed){ const s1=Math.hypot(p.vel[0],p.vel[1],p.vel[2]); if(s1>1e-9) for(let i=0;i<3;i++) p.vel[i]*=s0/s1; } }
        const m0=ev(K['ptxu_Noise:m_posNoiseMinKFP'],lr), m1=ev(K['ptxu_Noise:m_posNoiseMaxKFP'],lr)||m0;
        if(m0) for(let i=0;i<3;i++) p.pos[i]+=L(m0[i],m1[i],p.rN)*(2*RN()-1)*q; }
      for(let i=0;i<3;i++) p.pos[i]+=p.vel[i]*h;
      if(MW&&MVs>0){ const w=ev(K['ptxu_MatrixWeight:m_mtxWeightKFP'],lr); if(w){ const ww=L(w[0],w[1],p.rMw); for(let i=0;i<3;i++) p.pos[i]+=ww*MV[i]*h0; } } // follows the bone by its weight
      if(p.turn){ const q=ev(K['ptxu_Rotation:m_angleMinKFP'],lr), q1=ev(K['ptxu_Rotation:m_angleMaxKFP'],lr)||q; if(q) for(let i=0;i<3;i++) p.turn[i]+=finitePos(L(q[i],q1[i],B.Rotation.Linked?p.rRate:axisLot(p.rRate,i)))*h; }
      const rot=p.turn?null:B.Rotation; if(rot){ const r0=ev(K['ptxu_Rotation:m_angleMinKFP'],lr), r1=ev(K['ptxu_Rotation:m_angleMaxKFP'],lr);
        if(r0&&r1){ const a=L(finiteSpin(r0[0]),finiteSpin(r1[0]),p.rRate)*(p.spinDir||1); if(!isFinite(a)) p.angle=p.angle0||0; else if(rot.AccumulateAngle) p.angle+=a*h; else p.angle=p.angle0+a; if(!isFinite(p.angle)) p.angle=0; }
        if(rot.TumbleFade>0) p.turned=(p.turned||0)+h*cl(Math.hypot(p.vel[0],p.vel[1],p.vel[2])/rot.TumbleFade,0,1); } // a tumbling 3D marble: its spin dies as it slows
      const an=B.AnimateTexture; if(an){ const last=an.LastFrameID||0;
        if(an.IsScaledOverParticleLife) p.frame=p.frame0+(last-p.frame0)*lr;
        else { const rk=ev(K['ptxu_AnimateTexture:m_animRateKFP'],lr); const rate=rk?L(rk[0],rk[1],p.rAnim):0; p.frame+=rate*h; // TODO-calibrate: frames/s
          if(p.frame>last){ const lo=an.LoopFrom!=null?an.LoopFrom:p.frame0; p.frame=an.LoopMode?lo+((p.frame-lo)%Math.max(1,last-lo+1)):last; } } }
      p.age+=h*p.pb;
    };
    // fixed-step replay
    const steps=Math.round(T/dt);
    for(let s=st.s;s<steps;s++){
      const h=dt*TS, tt=s*dt*TS, effT=tt*effPB-start, er=effT*evPB/Math.max(1e-6,dur); tNow=tt;
      if(effT>=0&&er<1){
        if(oneShot){ if(!st.shot){ st.shot=true; const k=emitterEval(rule,'m_spawnRateOverTimeKFP',0,evo); let n=k?Math.round(L(k[0],k[1],R())):1; // flash: no KFP -> 1 (TODO-calibrate)
          if(!isFinite(n)||n<0) n=0; if(n>MAX_ONESHOT){ n=MAX_ONESHOT; st.capped=true; }
          for(let i=0;i<n;i++) if(!birth(0)) break; } }
        else { const k=emitterEval(rule,'m_spawnRateOverTimeKFP',cl(er,0,1),evo); let rate=k?L(k[0],k[1],.5):0; if(!isFinite(rate)||rate<0){ rate=0; st.capped=true; } // TODO-calibrate: rate integration
          st.acc+=rate*h*effPB*evPB; if(!isFinite(st.acc)||st.acc<0){ st.acc=0; st.capped=true; }
          let born=0; while(st.acc>=1&&born<MAX_BIRTH_STEP){ const prev=st.acc; st.acc-=1; if(!(st.acc<prev)){ st.acc=0; st.capped=true; break; } born++; if(!birth(cl(er,0,1))){ st.acc=0; break; } }
          if(st.acc>=1){ st.acc=0; st.capped=true; } }
        if(MVs>0){ const kd=emitterEval(rule,'m_spawnRateOverDistKFP',cl(er,0,1),evo), rd=kd?L(kd[0],kd[1],.5):0; // pieces per metre the emitter moves
          if(rd>0&&isFinite(rd)){ st.accD+=rd*MVs*h; let born=0; while(st.accD>=1&&born<MAX_BIRTH_STEP){ st.accD-=1; born++; if(!birth(cl(er,0,1))){ st.accD=0; break; } }
            if(st.accD>=1){ st.accD=0; st.capped=true; } } }
      }
      for(let i=ps.length-1;i>=0;i--){ const p=ps[i]; step(p,h*CAL.time);
        const ball=B.Collision&&B.Collision.Ball>0?B.Collision.Ball*(ev(K['ptxu_Size:m_whdMaxKFP'],cl(p.age/p.life,0,1))||[0])[0]*p.sW:0; // a 3D model that falls stands on the ground: the pack's RadiusMult of its longest side
        if(B.Collision&&!p.noHit&&p.pos[2]-ball<=groundZ){ // ground hit: KillChance 100 -> die and leave decal 1017 (bloodfx.dat COL_TINT = splat colour). TODO-calibrate decal look
          if((B.Collision.KillChance||0)>=50){ const dm=ev(K['ptxu_Decal:m_dimensionsKFP'],0); if(B.Decal) st.decals.push({rule:ri,pos:[p.pos[0],p.pos[1],groundZ],size:dm?dm[0]:0.4,born:(s+1)*dt,life:B.Decal.TotalLife||10,fadeIn:B.Decal.FadeInTime||0.1}); ps.splice(i,1); continue; }
          // bounce: the rule's own Collision bounciness (percent) reflects the fall; none -> it settles. TODO-calibrate vs film
          const bk=ev(K['ptxu_Collision:m_bouncinessKFP'],cl(p.age/p.life,0,1)), bo=bk?cl(L(bk[0],bk[1],p.rCol)/100,0,1):0;
          p.pos[2]=groundZ+ball; p.vel[2]=p.vel[2]<0?(ball&&-p.vel[2]<=B.Collision.RestSpeed?0:-p.vel[2]*bo):p.vel[2]; }
        if(p.age>=p.life) ps.splice(i,1); }
    }
    st.s=Math.max(st.s,steps); spawned[rule.id]=st.spawned; if(st.capped) capped=true;
    st.decals.forEach(d=>decals.push(Object.assign({},d)));
    // render state at T
    for(const p of ps){
      const lr=cl(p.age/p.life,0,1);
      const w0=ev(K['ptxu_Size:m_whdMinKFP'],lr)||[1,1,0,0], w1=ev(K['ptxu_Size:m_whdMaxKFP'],lr)||w0;
      const prop=(B.Size||{}).IsProportional!==0; const rs=prop?[p.rSize,p.rSize]:[p.rSize,p.rAcc[0]];
      const tb=ev(K['ptxu_Size:m_tblrScalarKFP'],lr)||[1,1,1,1];
      let sw=L(w0[0],w1[0],rs[0])*p.sW*(tb[2]+tb[3])/2*(rule.widthGain>0?rule.widthGain:1), sh=L(w0[1],w1[1],rs[1])*p.sH*(tb[0]+tb[1])/2;
      const tv=ev(K['ptxu_Size:m_tblrVelScalarKFP'],lr), speed=Math.hypot(...p.vel);
      const align=((B.Sprite||{}).AlignmentMode||0);
      if(align===1&&tv&&isFinite(speed)){ const add=speed*(+tv[0]||0)*(rule.stretchScale!=null?rule.stretchScale:(opt.stretchScale!=null?opt.stretchScale:1)); const cap=Math.max(Math.abs(sw),0.05)*(rule.streakCap>0?rule.streakCap:8); if(isFinite(add)) sh+=Math.max(-cap,Math.min(cap,add)); }
      const C=B.Colour||{}, c0=ev(K['ptxu_Colour:m_rgbaMinKFP'],lr)||[1,1,1,1], c1=C.RGBAMaxEnable?(ev(K['ptxu_Colour:m_rgbaMaxKFP'],lr)||c0):c0;
      const col=c0.map((v,i)=>L(v,c1[i],p.rCol)); const tn=rule.event.tint; if(tn&&C.RGBCanTint) for(let i=0;i<3;i++) col[i]*=tn[i]; // event tint reaches RGBCanTint 1 only
      const em=ev(K['ptxu_Colour:m_emissiveIntensityKFP'],lr); const emis=em?L(em[0],em[1],p.rEmis):1;
      const sa=SV.superalpha&&SV.superalpha.length?ev(SV.superalpha.map(k=>[k[0],k[1],0,0,0]),lr)[0]:1; // TODO-calibrate: alpha x superalpha, clamped
      // test4c (Jay 2:54 PM, "blood splat from head pops"): a page blood particle grows in over its first 80 ms
      // (alpha 0 -> full, size 55% -> full) instead of appearing full size at the head. Preview only; the pack is unchanged.
      let soft=1; if(SOFT_BLOOD(rule)&&p.age<BLOOD_RAMP){ soft=cl(p.age/BLOOD_RAMP,0,1); const k=0.55+0.45*soft; sw*=k; sh*=k; }
      out.push({rule:ri,id:rule.id,pos:p.pos.slice(),p0:p.p0,vel:p.vel.slice(),w:sw,h:sh,rgb:col.slice(0,3),alpha:rule.texture&&rule.texture.blank?0:cl(col[3]*sa*soft,0,1),emissive:emis,
        angle:p.angle||0,...(p.turned!=null?{turned:p.turned}:{}),...(p.turn?{turn:p.turn.slice()}:{}),frame:p.frame,flipU:p.flipU,flipV:p.flipV,align,lr,age:p.age,life:p.life});
      counts[rule.id]++;
    }
   }catch(err){ if(rule&&rule.id) counts[rule.id]=counts[rule.id]||0; }
  });
  if(out.length>MAX_DRAW){ out.length=MAX_DRAW; capped=true; } // one frame never draws more than this
  decals.forEach(d=>{ d.alpha=cl((T-d.born)/Math.max(DECAL_FADE_MIN,d.fadeIn),0,1); });   // test4c: the splat on the ground fades in (>= 0.25 s), no pop
  return {particles:opt.blank?[]:out,counts,spawned,decals,capped};
}
// 1.8.8: when the last piece of a design dies, in seconds after the hit, from the rules' own times (no simulation): the preview's length follows
// it (preview-sim.js). Floor splats stay for minutes in the game and are not counted; blood counts for 2 s at most.
// -> {end, falls}: falls = the piece that lives longest is pulled down.
const BLOOD_END=2, REST=typeof WeakMap!=='undefined'?new WeakMap():null;
function ruleEnd(r){ const E=r&&r.emitter&&r.emitter.kfp, T=r&&r.effect, V=r&&r.event; if(!E||!T||!V||r.disabled||(r.texture&&r.texture.blank)) return 0;
  const beh=r.particle&&r.particle.beh||{}, id=String(r.id||''); if(beh.Decal||r.group==='decal') return 0;
  const rows=n=>Array.isArray(E['ptxEmitterRule:'+n])&&E['ptxEmitterRule:'+n].length?E['ptxEmitterRule:'+n]:null, top=q=>Math.max(...q.map(k=>Math.max(+k[1]||0,+k[2]||0)));
  const rate=rows('m_spawnRateOverTimeKFP'); if(rate&&top(rate)<=0) return 0;
  const life=rows('m_particleLifeKFP'), slow=rows('m_playbackRateScalarKFP'), pb=slow?Math.min(...slow.map(k=>+k[1]||0)):1;
  const eff=T.playback||1, ev=Math.min(+V.playback[0]||1,+V.playback[1]||1), start=(V.startRatio||0)*T.duration, open=r.emitter.oneShot?0:T.duration*((V.endRatio||1)-(V.startRatio||0))/ev;
  const end=(start+open)/eff+(life?top(life):1)/((pb>0?pb:1)*ev*eff); if(!isFinite(end)) return 0;
  return SOFT_BLOOD(r)||r.group==='blood'||id.indexOf('blood')===0?Math.min(BLOOD_END,end):end; }
function restEnd(res){ const rules=res&&res.rules; if(!Array.isArray(rules)) return {end:0,falls:false}; const had=REST&&REST.get(rules); if(had) return had;
  let end=0, last=null; for(const r of rules){ const e=ruleEnd(r); if(e>end){ end=e; last=r; } }
  const pull=n=>{ const k=last&&last.particle&&last.particle.kfp&&last.particle.kfp['ptxu_Acceleration:'+n]; return Array.isArray(k)&&k.length?+k[k.length-1][3]||0:0; };
  const out={end,falls:pull('m_xyzMinKFP')+pull('m_xyzMaxKFP')<0}; if(REST) REST.set(rules,out); return out; }
window.MMSim={ruleEnd,restEnd,SOFT_BLOOD,BLOOD_RAMP,DECAL_FADE_MIN,simulate,aimFor,rng,sampleDomain,MAX_LIVE,MAX_BIRTH_STEP,MAX_ONESHOT,MAX_DRAW,ENGINE_CAL,CALIBRATION};
})();
