/* A shape of the 3D Library as Confetti's pieces in the page's preview (the mirror of modmaker/confetti_3d.py finish()).
   The pieces keep Confetti's flight, colors, fade and life. What a piece is comes from the marbles' preview (marble3d-sim.js): the shape, its size,
   turn and look, and that it lands; it draws them too. Two things are Confetti's: the size keeps its course over time (info.grow), and one
   burst has at most info.most pieces.
   confetti-3d.js hands over getPluginInfo().confetti3d with set(); null or "off" = every rule is left alone, no mesh = a still picture.
   bfx-flipbook-sim.js passes its rules on to applyTo(): an animation on the pieces rests while they are a shape.
   Public: window.MMConfetti3dSim = {set, applyRule, applyTo, fewer}. */
'use strict';
(function(root){
  const RULE=/^sp_confetti_[wgryb](_\w+)?$/, SPAWN='ptxEmitterRule:m_spawnRateOverTimeKFP', WHD=['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'];     // RULE = confetti_3d.RULES
  const fresh=()=>typeof WeakMap!=='undefined'?new WeakMap():null, marbles=()=>root?root.MMMarble3dSim:require('./marble3d-sim.js');
  let now=null, memo=fresh();
  function set(info){ now=info&&info.shape&&info.shape!=='off'&&info.pictureUrl&&+info.metres>0?info:null; memo=fresh(); return now; }
  const mine=r=>!!(r&&r.particle&&r.emitter&&RULE.test(String(r.id||'')));
  const spawn=r=>((r.emitter.kfp||{})[SPAWN]||[]), amount=r=>spawn(r).reduce((m,q)=>Math.max(m,+q[1]||0,+q[2]||0),0);
  /* = confetti_3d.fewer(): above the limit every layer gives up the same share */
  function fewer(amounts, most){ const total=amounts.reduce((a,n)=>a+n,0); return amounts.map(n=>total<=most?Math.trunc(n):Math.max(1,Math.trunc(n*most/total))); }
  /* = marble_3d._sizes(grow): the card's own rows, as shares of their largest */
  function course(was, one){ const top=(was||[]).reduce((m,q)=>Math.max(m,Math.abs(+q[1]||0)),0), s=one[0][1]; return top>0?was.map(q=>{ const v=s*Math.abs(+q[1]||0)/top; return [q[0],v,v,v,0]; }):one; }
  function applyRule(r, info, many){
    const S=marbles(); if(!info||!S||!mine(r)) return r;
    const got=S.applyRule(Object.assign({},r,{id:'sp_marbles'}),info), kfp=Object.assign({},got.particle.kfp), rows=spawn(r);
    if(info.grow) WHD.forEach(k=>{ kfp[k]=course(r.particle.kfp[k],kfp[k]); });
    const cut=many>0&&rows.length?{[SPAWN]:rows.map(q=>[q[0],Math.min(many,q[1]),Math.min(many,q[2]),...q.slice(3)])}:{};
    return Object.assign({},got,{id:r.id,floorSoft:undefined,cutoutBaked:undefined,particle:Object.assign({},got.particle,{kfp}),emitter:Object.assign({},got.emitter,{kfp:Object.assign({},got.emitter.kfp,cut)})}); }
  function applyTo(res){
    if(!now||!res||!Array.isArray(res.rules)||!res.rules.some(mine)) return res;
    if(memo&&memo.has(res)) return memo.get(res);
    const all=res.rules.filter(r=>mine(r)&&!r.disabled), many=new Map(fewer(all.map(amount),+now.most||60).map((n,i)=>[all[i],n]));
    const rules=res.rules.map(r=>applyRule(r,now,many.get(r))); if(res.rules.hostSteps) rules.hostSteps=res.rules.hostSteps;
    const out=Object.assign({},res,{rules}); if(memo) memo.set(res,out);
    return out; }
  const api={set, applyRule, applyTo, fewer};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  if(root) root.MMConfetti3dSim=api;
})(typeof window!=='undefined'?window:null);
