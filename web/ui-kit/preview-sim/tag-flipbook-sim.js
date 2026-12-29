/* Animated name tag in the page's preview sim (the mirror of modmaker/tag_flipbook.py apply()).
   The host builds one picture with 6 x 6 cells; the pack walks the first 16 over the tag's life, or, with info.plays (a one-click effect), goes
   round so many times while the tag is there, as a clip does. Here the same cells are drawn on
   the rules that carry the name tag picture: the tag, and the picture at the top of a Firework that flies the tag's
   picture. The small copy that climbs (sp_fw_trail_png) stays still, as in the pack. The pictures are smaller in their cells than the
   still one in its own, so both kinds are drawn larger by info.scale.
   tag-flipbook.js hands over getPluginInfo().tagFlipbook with set(); null or "off" = every rule is left alone.
   Rules are cached by the sim and by getRules, so a changed rule is a new object, and the same input gives the same output.
   setHover() does the same for the newer kind (modmaker/anim_nametag_tag.py, anim-nametag.js): pictures a second, and Loop. It wins.
   A clip of the customer's own also starts over the chest, climbs evenly and plays info.plays times in the tag's own time.
   Public: window.MMTagFlipbookSim = {set, setHover, flip, flipFor, applyRule, applyTo}. */
'use strict';
(function(root){
  const RULES=['sp_sign','sp_fw_pop'], GAME_NAME='ptfx_fire_white', RATE='ptxu_AnimateTexture:m_animRateKFP';
  const ANIM={KeyframeMode:0,LastFrameID:15,LoopMode:0,IsRandomised:0,IsScaledOverParticleLife:1,IsHeldOnLastFrame:1,DoFrameBlending:0};
  const SIZES=['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'], LARGEST=3.498;   // anim_nametag_tag.py SIZES, LARGEST
  const POSITION='ptxCreationDomain:m_positionKFP', LAUNCH='ptxEmitterRule:m_speedScalarKFP', LIFE='ptxEmitterRule:m_particleLifeKFP';
  const DRAG=['ptxu_Dampening:m_xyzMinKFP','ptxu_Dampening:m_xyzMaxKFP'], PUSH=['ptxu_Acceleration:m_xyzMinKFP','ptxu_Acceleration:m_xyzMaxKFP'], LIGHT=['ptxu_Colour:m_rgbaMinKFP','ptxu_Colour:m_rgbaMaxKFP'];
  let now=null, old=null, hover=null, last=null, oldScale=1, scale=1, start=0, memo=typeof WeakMap!=='undefined'?new WeakMap():null;
  const usable=i=>!!(i&&i.sheetUrl&&(i.mode==='animated'?i.playing&&i.fps>0:i.mode&&i.mode!=='off'&&i.mode!=='still'));
  function renew(){ now=hover||old; last=now||last; memo=typeof WeakMap!=='undefined'?new WeakMap():null; return now; }
  function set(info){ old=usable(info)?info:null; if(old) oldScale=+old.scale||1; return renew(); }
  function setHover(info){ scale=info&&+info.scale>0?+info.scale:scale; start=info?+info.start||0:start; hover=usable(info)?info:null; return renew(); }
  // what the pack is told: the older kind goes once over the tag's life, unless it plays so many times; the newer one has its own pictures a second
  const timed=i=>i.mode==='animated'||+i.plays>0, once=i=>i.mode==='animated'?i.play==='once':+i.plays===1;
  const animOf=i=>timed(i)?Object.assign({},ANIM,{IsScaledOverParticleLife:0,LoopMode:once(i)?0:1,IsHeldOnLastFrame:once(i)?1:0}):ANIM;
  const isSign=t=>!!t&&(t.role==='sign'||t.key==='sign'||t.name===GAME_NAME);
  const wears=r=>!!(r&&r.particle&&RULES.indexOf(r.id)>=0&&isSign(r.texture));
  function flipFor(r){ return now&&wears(r)?now:null; }
  // shown larger than the still picture, so the name is as large (anim_nametag_tag.py _larger)
  function sized(kfp, times){
    const top=Math.max(0,...SIZES.map(k=>Math.max(0,...(kfp[k]||[]).map(x=>Math.max(+x[1]||0,+x[2]||0)))));
    if(times>1&&top>0) times=Math.min(times,Math.max(1,LARGEST/top));
    const out=Object.assign({},kfp);
    for(const k of SIZES) if(Array.isArray(kfp[k])) out[k]=kfp[k].map(x=>[x[0],x[1]*times,x[2]*times].concat(x.slice(3)));
    return out; }
  const keys=(part,k)=>{ const q=part&&part.kfp&&part.kfp[k]; return Array.isArray(q)?q:[]; };
  const raised=(kfp,dz)=>Object.assign({},kfp,{[POSITION]:(Array.isArray(kfp[POSITION])&&kfp[POSITION].length?kfp[POSITION]:[[0,0,0,0,0]]).map(q=>[q[0],+q[1]||0,+q[2]||0,(+q[3]||0)+dz,+q[4]||0])});
  // pictures a second: a look's own, or a clip's (anim_nametag_tag.py pace, _times)
  function pace(r, i){
    if(!i.plays) return +i.fps;
    const lives=[].concat(...keys(r.emitter,LIFE).map(q=>[+q[1],+q[2]])).filter(v=>v>0), fast=Math.max(1,...((r.event&&r.event.playback)||[]).map(v=>+v||0)), clear=[1];
    LIGHT.forEach(k=>{ const q=keys(r.particle,k), top=Math.max(0,...q.map(x=>+x[4]||0)); if(top>0&&+q[q.length-1][4]<.9*top) clear.push(Math.max(...q.filter(x=>+x[4]>=.9*top).map(x=>+x[0]))); });
    const lasts=(lives.length?Math.min(...lives):1.8)/fast;
    return Math.round((+i.plays===1?16/(lasts*Math.max(.2,Math.min(...clear))):16*i.plays/lasts)*1e4)/1e4; }
  // a clip starts lower and gets as far up evenly (anim_nametag_tag.py _smooth); a movement with a path of its own keeps it
  function lowered(r, i){
    const E=Object.assign({},r.emitter&&r.emitter.kfp), K=Object.assign({},r.particle.kfp), launch=keys(r.emitter,LAUNCH), drags=DRAG.map(k=>keys(r.particle,k));
    const lasts=+(keys(r.emitter,LIFE)[0]||[])[1]||0, drag=+(drags[0][0]||[])[3]||0, steered=PUSH.some(k=>keys(r.particle,k).some(q=>+q[1]||+q[2]||+q[3]));
    if(!steered&&launch.length===1&&lasts>0&&drags.every(q=>q.length===1)&&drag>i.climb+1e-6){
      const far=d=>(1-Math.exp(-d*lasts))/d, speed=far(drag)/far(i.climb), less=i.climb/drag;
      E[LAUNCH]=launch.map(q=>[q[0],q[1]*speed,q[2]*speed].concat(q.slice(3)));
      DRAG.forEach((k,n)=>{ K[k]=drags[n].map(q=>[q[0],q[1]*less,q[2]*less,q[3]*less].concat(q.slice(4))); }); }
    return {emitter:Object.assign({},r.emitter,{kfp:raised(E,+i.start)}), kfp:K}; }
  function applyRule(r, info){
    if(!wears(r)) return r;
    const beh=r.particle.beh||{}, an=beh.AnimateTexture, head=r.particle.head||{};
    if(!usable(info)){   // Animation was just switched off and the exported rules still carry it: the still picture
      if(!an||(r.texture.name!==GAME_NAME&&!r.tagFlipbookBaked)) return r;
      const rest=Object.assign({},beh); delete rest.AnimateTexture;
      const host=r.texture.name===GAME_NAME, older=+an.IsScaledOverParticleLife===1||!!last&&last.mode!=='animated', was=host?(older?oldScale:scale):r.tagScale||1, low=r.id==='sp_sign'?(host?(older?0:start):r.tagStart||0):0;
      return Object.assign({},r,{tagFlipbookBaked:false, tagScale:0, tagStart:0},low?{emitter:Object.assign({},r.emitter,{kfp:raised(r.emitter&&r.emitter.kfp||{},-low)})}:null,{particle:Object.assign({},r.particle,{beh:rest},was!==1&&r.particle.kfp?{kfp:sized(r.particle.kfp,1/was)}:null)}); }
    const want=animOf(info), kfp=r.particle.kfp||{}, own=timed(info), still=!r.tagScale&&r.texture.name!==GAME_NAME, times=still&&+info.scale>0?+info.scale:1, fps=pace(r,info), at=Array.isArray(kfp[RATE])?+kfp[RATE][0][1]:-1;
    const paced=!own?at<0||at===1:(info.plays?Math.abs(at-fps)<.001:info.play==='once'?at>=info.fps:at===+info.fps), low=still&&+info.start&&r.id==='sp_sign'?lowered(r,info):null;
    if(an&&paced&&!low&&times===1&&Object.keys(want).every(k=>+an[k]===want[k])&&!+head.TexFrameIDMin&&!+head.TexFrameIDMax) return r;
    return Object.assign({},r,{tagFlipbookBaked:true, tagScale:r.tagScale||times}, low?{emitter:low.emitter, tagStart:+info.start}:null, {particle:Object.assign({},r.particle,
      {head:Object.assign({},head,{TexFrameIDMin:0,TexFrameIDMax:0}), beh:Object.assign({},beh,{AnimateTexture:Object.assign({},an,want)}), kfp:Object.assign({},sized(low?low.kfp:kfp,times),own?{[RATE]:[[0,fps,fps,0,0]]}:at<0?null:{[RATE]:[[0,1,1,0,0]]})})}); }
  function applyTo(res){
    if(!res||!Array.isArray(res.rules)||!res.rules.some(wears)) return res;
    if(memo&&memo.has(res)) return memo.get(res);
    let out=res; const rules=res.rules.map(r=>applyRule(r,now));
    if(rules.some((r,i)=>r!==res.rules[i])){ if(res.rules.hostSteps) rules.hostSteps=res.rules.hostSteps; out=Object.assign({},res,{rules}); }
    if(memo) memo.set(res,out);
    return out; }
  const api={set, setHover, flip:()=>now, flipFor, applyRule, applyTo};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  if(root) root.MMTagFlipbookSim=api;
})(typeof window!=='undefined'?window:null);
