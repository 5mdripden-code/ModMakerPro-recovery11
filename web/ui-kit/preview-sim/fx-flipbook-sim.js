/* The animated Smoke and Flash in the page's preview sim (the mirror of modmaker/fx_flipbook.py finish()).
   The app gives the page the finished rules of a design, but this step is the last one of an export, so the page makes it too: with the
   numbers of fx_flipbook.info() and the same formulas (_smoke, _flash, held, grown). tests/test_192_smoke_flash_page.py compares the two.
   bfx-flipbook.js hands over getPluginInfo().fxFlipbook with set(); bfx-flipbook-sim.js calls applyTo(). Rules are cached by the sim and by
   getRules, so a changed rule is a new object, and the same input gives the same output.
   Only the light is the page's own matter: on the Smoke a picture is drawn as bright as it is, and more with the Glow slider; the Flash
   as bright as the game's own flash is drawn (real-fx/realfx-model.js, additive).
   Public: window.MMFxFlipbookSim = {set, applyTo}. */
'use strict';
(function(root){
  const RULE={smoke:/^sp_smoke(_big)?(_back\d*)?$/, flash:/^sp_flash(_back\d*)?$/};      // = fx_flipbook.CARD and flight.every_set
  const MODEL=/^(sp_marbles(_c[23])?|ent_dst_gen_gobstop_gobstop)(_back\d*)?$/;          // = pack_validator._model_rules: their size is not in metres
  const SIZES=['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'], COLOURS=['ptxu_Colour:m_rgbaMinKFP','ptxu_Colour:m_rgbaMaxKFP'],
    LIGHT='ptxu_Colour:m_emissiveIntensityKFP', RATE='ptxu_AnimateTexture:m_animRateKFP', FOLLOW='ptxu_MatrixWeight:m_mtxWeightKFP',
    TURN=['initialAngleMin','initialAngleMax','angleMin','angleMax'].map(n=>'ptxu_Rotation:m_'+n+'KFP'), BORN='ptxCreationDomain:m_sizeOuterKFP',
    [SPAWN,LIFE,SCALAR]=['spawnRateOverTime','particleLife','sizeScalar'].map(n=>'ptxEmitterRule:m_'+n+'KFP');
  const PLAIN=1.6, ADDITIVE={class:'additive',exposure:0.13};      // the light a picture of ours is drawn with as it is; realfx-model.js TUNE.additive
  const fresh=()=>typeof WeakMap!=='undefined'?new WeakMap():null;
  let info=null, memo=fresh();
  const now=()=>info&&info.numbers?['smoke','flash'].find(c=>info[c]&&info[c].playing&&info[c].sheetUrl&&info[c].frames>1):undefined;     // the order of fx_flipbook.plan()
  function set(i){ info=i||null; memo=fresh(); return now()||null; }
  const top=(q,cols)=>Math.max(0,...(q||[]).map(k=>Math.max(...cols.map(c=>+k[c]||0))));
  function at(q,t){ if(t<=q[0][0]) return q[0].slice(1);
    for(let i=1;i<q.length;i++) if(t<=q[i][0]){ const a=q[i-1], b=q[i], f=(t-a[0])/(b[0]-a[0]); return a.slice(1).map((v,k)=>v+(b[k+1]-v)*f); }
    return q[q.length-1].slice(1); }
  // ---- how much of the pack's limits each layer takes (pack_validator.layer_particles, particle_size, particle_area)
  function under(q,c){ const p=q.map(k=>[Math.max(0,Math.min(1,k[0])),k[c]]).sort((a,b)=>a[0]-b[0]), end=p[p.length-1];
    if(p[0][0]>0) p.unshift([0,p[0][1]]); if(end[0]<1) p.push([1,end[1]]);
    return p.slice(1).reduce((sum,b,i)=>sum+(b[0]-p[i][0])*(p[i][1]+b[1])/2,0); }
  function counted(r){
    const k=r.emitter.kfp||{}, ev=r.event||{}, spawn=k[SPAWN]||[], sizes=SIZES.flatMap(n=>r.particle.kfp[n]||[]);
    const seconds=(r.effect&&r.effect.duration||1)*Math.max(0,(ev.endRatio==null?1:ev.endRatio)-(ev.startRatio||0));
    const number=!spawn.length?1:r.emitter.oneShot?top(spawn,[1,2]):Math.max(under(spawn,1),under(spawn,2))*seconds;
    const zoom=r.zoomApplied!=null?1:top([[0].concat(ev.zoom||1).map(Math.abs)],[1,2])||1, scalar=((k[SCALAR]||[]).length?top(k[SCALAR],[1,2]):100)/100*zoom;
    return {r, number, size:top(sizes,[1,2])*scalar, fill:number*Math.max(0,...sizes.map(q=>q[1]*q[2]))*scalar*scalar, model:MODEL.test(String(r.id))}; }
  const plays=r=>!!(r&&!r.disabled&&r.group==='kill'&&r.emitter&&r.particle&&r.particle.kfp);
  const left=(others,N)=>Math.max(1,N.area-others.reduce((sum,q)=>sum+(q.model?0:q.fill),0));
  function grown(own,others,most,N){      // rule -> how much larger its puffs are drawn: fx_flipbook.grown
    // edgeFit: smoke that the app had to make smaller already ends there, just under the limit, and so it does in the pack (1.9.2: it grew back to the limit here)
    const room=size=>Math.abs(size-N.edgeFit)<.001?1:N.edgeMost/Math.max(.01,size);
    const times=own.map(q=>Math.max(1,Math.min(most,room(Math.max(...own.filter(o=>o.r.id===q.r.id).map(o=>o.size))))));
    let a=0, b=0, c=-left(others,N); own.forEach((q,i)=>{ const more=times[i]-1; a+=q.fill*more*more; b+=2*q.fill*more; c+=q.fill; });
    const part=a+b+c<=0?1:c<0?(Math.sqrt(b*b-4*a*c)-b)/(2*a):0;
    return times.map(t=>1+(t-1)*part); }
  function held(q,N){                     // the same fade, but stronger and there for longer: fx_flipbook.held
    const most=top(q,[4]), times=q.map(k=>k[0]); if(!(most>0)) return q;
    [.5,.25,.75].forEach(t=>{ if(times.length<N.fadeKeys&&times.every(k=>Math.abs(t-k)>.05)) times.push(t); });
    const strong=1-Math.pow(1-Math.min(1,most),N.layers);
    return times.sort((x,y)=>x-y).map(t=>{ const v=at(q,t); return [t,v[0],v[1],v[2],strong*Math.pow(Math.max(0,v[3])/most,N.hold)]; }); }
  // ---- the rule draws the animation in a loop; anywhere = each piece starts at a picture of its own (fx_flipbook._plays)
  function wear(r,c,N,anywhere,more){
    const last=c.frames-1, was=r.particle, kfp=Object.assign({},was.kfp,{[RATE]:[[0,c.fps,c.fps,0,0]]}), out=Object.assign({},r);
    if(c.own) COLOURS.forEach(n=>{ if(kfp[n]) kfp[n]=kfp[n].map(q=>[q[0],1,1,1,q[4]]); });
    delete out.saPx;
    const beh=Object.assign({},was.beh,{AnimateTexture:{KeyframeMode:0,LastFrameID:last,LoopMode:1,LoopFrom:0,IsRandomised:0,IsScaledOverParticleLife:0,IsHeldOnLastFrame:0,DoFrameBlending:c.fade?1:0}});
    more(kfp,beh,out);
    return Object.assign(out,{engineAlpha:true, texture:{name:N.texture,key:'shape:fx:'+c.sheetUrl.length+':'+c.sheetUrl.slice(-32),src:c.sheetUrl,grid:{cols:N.grid[0],rows:N.grid[1]},mask:!!c.tint},
      particle:Object.assign({},was,{kfp,beh,head:Object.assign({},was.head,{TexFrameIDMin:0,TexFrameIDMax:anywhere?last:0},out.head),shaderVars:Object.assign({},was.shaderVars,{superalpha:[[0,1]]})})}); }
  function cloud(full,opacity,N){         // the cloud's own Opacity, on every puff: fx_flipbook.cloud
    if(!(opacity<100)||full<=N.faintest) return 1;
    const up=(opacity-N.cloudLeast)/(100-N.cloudLeast); return Math.pow(N.faintest/full,1-Math.pow(up,1.6)); }
  function smoke(own,others,c,N){
    const times=grown(own,others,c.grow,N);
    return own.map((q,i)=>wear(q.r,c,N,true,(kfp,_beh,out)=>{
      SIZES.forEach(n=>{ if(kfp[n]) kfp[n]=kfp[n].map(k=>[k[0],k[1]*times[i],k[2]*times[i],k[3],k[4]]); });
      const most=Math.max(...COLOURS.map(n=>top(kfp[n],[4]))), up=most>0?Math.max(1,N.faintest/most):1;
      COLOURS.forEach(n=>{ if(kfp[n]) kfp[n]=held(kfp[n].map(k=>k.slice(0,4).concat(Math.min(1,k[4]*up))),N); });
      const thin=cloud(Math.max(...COLOURS.map(n=>top(kfp[n],[4]))),c.opacity,N); if(thin<1) COLOURS.forEach(n=>{ if(kfp[n]) kfp[n]=kfp[n].map(k=>k.slice(0,4).concat(k[4]*thin)); });
      const light=[1,2].map(side=>top(kfp[LIGHT],[side])*N.smokeLight); if(kfp[LIGHT]) kfp[LIGHT]=[[0,light[0],light[1],0,0]];
      if(c.turn) [-180,180].forEach((angle,k)=>{ if(kfp[TURN[k]]) kfp[TURN[k]]=[[0,angle,0,0,0]]; });
      Object.assign(out,{tune:null,simGain:kfp[LIGHT]?(light[0]+light[1])/2/PLAIN:1}); })); }
  function flash(own,others,c,N){
    const n=Math.max(1,Math.min(c.pieces,Math.floor(N.count-others.reduce((sum,q)=>sum+q.number,0)+1e-6)));
    const usual=Math.min(N.edge,N.spread/Math.sqrt(n))*c.share, drawn=c.scale<=1?usual*c.scale:Math.min(usual*c.scale,Math.max(usual,N.grownEdge));
    const fits=Math.min(1,Math.sqrt(left(others,N)/n)/Math.max(drawn,.01)), edge=usual*fits, seen=c.scale<=1?edge*c.scale:Math.min(edge*c.scale,Math.max(edge,N.grownEdge));
    return own.map(q=>{ const out=wear(q.r,c,N,n>1,(kfp,beh,made)=>{
        SIZES.forEach((k,i)=>{ const s=edge*(i||n<2?1:N.smallest); if(kfp[k]) kfp[k]=[[0,s,s,0,0]]; });
        COLOURS.forEach(k=>{ const was=kfp[k]; if(was) kfp[k]=N.stays.map(([t,share])=>[t].concat(at(was,t).slice(0,3),top(was,[4])*share)); });
        if(kfp[LIGHT]) kfp[LIGHT]=kfp[LIGHT].map(k=>[k[0],k[1]*N.flashLight,k[2]*N.flashLight].concat(k.slice(3)));
        if(kfp[FOLLOW]) kfp[FOLLOW]=[[0,0,0,0,0]];
        if(n>1){ beh.Rotation=Object.assign({AccumulateAngle:1},beh.Rotation); [-180,180,-N.spin,N.spin].forEach((angle,k)=>{ kfp[TURN[k]]=[[0,angle,0,0,0]]; }); }
        Object.assign(made,{tune:ADDITIVE,head:{DiffuseMode:0}}); });
      delete out.head;
      const kfp=Object.assign({},q.r.emitter.kfp,{[SPAWN]:[[0,n,n,0,0]],[SCALAR]:[[0,100,100,100,100].map((v,i)=>i&&i<4?v*seen/edge:v)]});       // the Size slider: after this step in an export
      if(kfp[LIFE]) kfp[LIFE]=kfp[LIFE].map(k=>[k[0],k[1]*c.life,k[2]*c.life].concat(k.slice(3)));
      if(n>1) kfp[BORN]=[[0,N.ball,0,0,0]];
      return Object.assign(out,{emitter:Object.assign({},q.r.emitter,{oneShot:1,kfp})}); }); }
  function applyTo(res){
    const card=now(); if(!card||!res||!Array.isArray(res.rules)) return res;
    if(memo&&memo.has(res)) return memo.get(res);
    const layers=res.rules.filter(plays).map(counted), mine=q=>RULE[card].test(String(q.r.id)), own=layers.filter(mine); let out=res;
    if(own.length){ const made=(card==='smoke'?smoke:flash)(own,layers.filter(q=>!mine(q)),info[card],info.numbers), rules=res.rules.slice();
      own.forEach((q,i)=>{ rules[res.rules.indexOf(q.r)]=made[i]; });
      if(res.rules.hostSteps) rules.hostSteps=res.rules.hostSteps;
      out=Object.assign({},res,{rules}); }
    if(memo) memo.set(res,out);
    return out; }
  // how much longer an animated Flash is there than the plain one, 0 = none is playing (burst_moves._animation)
  const flashLife=()=>now()==='flash'?+info.flash.life||0:0;
  const api={set, applyTo, flashLife};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  if(root) root.MMFxFlipbookSim=api;
})(typeof window!=='undefined'?window:null);
