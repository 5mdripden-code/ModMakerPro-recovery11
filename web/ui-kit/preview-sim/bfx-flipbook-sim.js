/* Animated cutouts in the page's preview sim (the mirror of modmaker/bfx_flipbook.py apply()).
   The host builds one picture with every frame in its own cell; the pack steps through them at the design's own speed.
   Here the same cells play on the Confetti pieces, and since 1.9.1 on the Marbles, that draw the card's first Your PNG. Pictures 2 and 3
   stay still, as in the pack. bfx-flipbook.js hands over getPluginInfo().bfxFlipbook and each card's still picture with set().
   Rules are cached by the sim and by getRules, so a changed rule is a new object, and the same input gives the same output.
   The soft floor (bfx_flipbook.py floor_keys) is drawn by soften(): the preview has no depth, so it works out how far the floor is behind
   each part of a piece from the camera. Only the floor; in the game a wall or a body close behind counts too.
   setFloor() gives the same floor to the still pieces (confetti_floor.py): null = that switch is off, [] = these pieces do not land.
   Larger: the pictures lie well inside their cells, so a piece is as much wider and higher than a still one (bfx_flipbook.py _larger). The
   exported rules have it already; it is written once into the page's own ones, and taken out again when the animation goes.
   Public: window.MMBfxFlipbookSim = {set, setFloor, applyRule, applyTo, soften}. */
'use strict';
(function(root){
  // = bfx_flipbook.CARD: the names of a card's rules, the texture they draw for its first Your PNG, and what the host says about the card
  const CARDS=[{id:'confetti',rule:/^sp_confetti/,still:'ptfx_sp_lib_png_c',says:i=>i.mode==='on'&&i},{id:'marbles',rule:/^sp_marbles/,still:'ptfx_sp_lib_png',says:i=>i.marbles}];
  const GAME_NAMES=['ptfx_fire_white','ptfx_steam_anim'], RATE='ptxu_AnimateTexture:m_animRateKFP', SIZES=['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'],
    COLOURS=['ptxu_Colour:m_rgbaMinKFP','ptxu_Colour:m_rgbaMaxKFP'];
  const fresh=()=>typeof WeakMap!=='undefined'?new WeakMap():null;
  let now=null, pictures={}, ground=null, grown=1, memo=fresh();       // grown = the last animation's larger: exported rules can still have it
  const usable=(i,c)=>{ const own=i&&c.says(i); return !!(own&&own.active&&i.sheetUrl&&i.frames>1); };
  const largerOf=i=>i&&+i.larger>0?+i.larger:1;
  function set(info, still, marble){ now=CARDS.some(c=>usable(info,c))?info:null; if(now) grown=largerOf(now); pictures={confetti:String(still||''),marbles:String(marble||'')}; memo=fresh(); return now; }
  function setFloor(floor){ ground=Array.isArray(floor)?floor:null; memo=fresh(); }
  const name=r=>String(r&&r.texture&&r.texture.name||'');
  const cardOf=r=>r&&r.particle?CARDS.find(c=>c.rule.test(String(r.id||''))):undefined;
  const exported=r=>GAME_NAMES.indexOf(name(r))>=0, baked=r=>!!cardOf(r)&&(r.cutoutBaked===true||exported(r));
  const sized=(kfp,times)=>{ if(Math.abs(times-1)>1e-6) SIZES.forEach(k=>{ if(Array.isArray(kfp[k])) kfp[k]=kfp[k].map(q=>[q[0],q[1]*times,q[2]*times].concat(q.slice(3))); }); return kfp; };
  const wears=r=>!!cardOf(r)&&(name(r)===cardOf(r).still||baked(r));
  // bfx_flipbook.py _rate(): Play once is never too slow for the last picture before the piece fades
  function rate(r, info){
    const fps=+info.fps; if(info.play!=='once') return fps;
    const E=(r.emitter&&r.emitter.kfp)||{}, V=(r.event&&r.event.playback)||[], fades=[1];
    const lives=[].concat(...(E['ptxEmitterRule:m_particleLifeKFP']||[]).map(q=>[+q[1],+q[2]])).filter(v=>v>0);
    COLOURS.forEach(k=>{ const q=r.particle.kfp&&r.particle.kfp[k]; if(!Array.isArray(q)||!q.length) return;
      const top=Math.max(...q.map(x=>+x[4])); if(top>0&&+q[q.length-1][4]<.9*top) fades.push(Math.max(...q.filter(x=>+x[4]>=.9*top).map(x=>+x[0]))); });
    const seconds=(lives.length?Math.min(...lives):4)*Math.max(.2,Math.min(...fades))/Math.max(1,...V.map(v=>+v||0));
    return Math.max(fps, Math.ceil(info.frames/seconds-1e-9)); }
  // The host's rules carry the soft shader. The sim shades every lit soft rule as smoke, so the pieces are handed over hard.
  const hard=(r,head)=>{ const out={head:Object.assign({}, head, {IsSoft:0})}; if(r.tune&&r.tune.class==='litSmoke') out.tune=null; return out; };
  // the name stays the still one: the sim takes the 4 x 4 game name for the animated name tag (sign-sprite.js)
  function wear(r, part, src, grid, key, on, larger, floor){
    const plain=hard(r, Object.assign({}, r.particle.head, {TexFrameIDMin:0,TexFrameIDMax:0})), head=plain.head;
    return Object.assign({}, r, 'tune' in plain?{tune:null}:null, {cutoutBaked:on, cutoutLarger:larger, floorSoft:on&&floor&&floor.length?floor:undefined, particle:Object.assign({}, r.particle, {head}, part),
      texture:{name:cardOf(r).still, key:'shape:'+key+':'+src.length+':'+src.slice(-32), src, grid, mask:+head.DiffuseMode===4}}); }
  function rest(r){       // switched off while the exported rules still carry it: the still picture, whole
    const beh=Object.assign({}, r.particle.beh), kfp=Object.assign({}, r.particle.kfp), picture=pictures[cardOf(r).id]; delete beh.AnimateTexture; delete kfp[RATE];
    sized(kfp, 1/(r.cutoutLarger||(exported(r)?grown:1)));
    return picture?wear(r, {beh,kfp}, picture, {cols:1,rows:1}, 'cutout-still', false, 0):r; }
  const flat=r=>!!(r&&r.particle&&/^sp_confetti_[wgryb](_m\d+)?$/.test(String(r.id||'')));
  function lay(r){      // a still piece on the floor
    if(!ground||!flat(r)) return r;
    const plain=hard(r, r.particle.head);
    return Object.assign({}, r, 'tune' in plain?{tune:null}:null, {floorSoft:ground.length?ground:undefined, particle:Object.assign({}, r.particle, {head:plain.head})}); }
  function applyRule(r, info){
    if(!wears(r)) return lay(r);
    const card=cardOf(r); if(!usable(info,card)) return lay(baked(r)?rest(r):r);
    const loop=info.play!=='once', pace=rate(r,info), larger=largerOf(info);
    const an={KeyframeMode:0,LastFrameID:info.frames-1,LoopMode:loop?1:0,IsRandomised:0,IsScaledOverParticleLife:0,IsHeldOnLastFrame:loop?0:1,DoFrameBlending:0};
    const kfp=Object.assign({}, r.particle.kfp, {[RATE]:[[0,pace,pace,0,0]]});
    if(card.says(info).own) COLOURS.forEach(k=>{ if(Array.isArray(kfp[k])) kfp[k]=kfp[k].map(q=>[q[0],1,1,1,q[4]]); });   // own colours: only the fade stays
    sized(kfp, larger/(r.cutoutLarger||(exported(r)?larger:1)));
    return wear(r, {beh:Object.assign({}, r.particle.beh, {AnimateTexture:an}), kfp},
      info.sheetUrl, {cols:info.cols,rows:info.rows}, 'cutout', true, larger, card.id==='confetti'?info.floor:undefined); }
  function played(res){
    if(!res||!Array.isArray(res.rules)||!res.rules.some(r=>wears(r)||ground&&flat(r))) return res;
    if(memo&&memo.has(res)) return memo.get(res);
    let out=res; const rules=res.rules.map(r=>applyRule(r,now));
    if(rules.some((r,i)=>r!==res.rules[i])){ if(res.rules.hostSteps) rules.hostSteps=res.rules.hostSteps; out=Object.assign({},res,{rules}); }
    if(memo) memo.set(res,out);
    return out; }
  /* then, in the order of the pack: the animated Smoke and Flash, in the room these pieces leave (fx-flipbook-sim.js), and last a 3D shape as
     Confetti's pieces, over whatever they drew (confetti3d-sim.js) */
  function applyTo(res){ return [root&&root.MMFxFlipbookSim, root&&root.MMConfetti3dSim].reduce((out,next)=>next?next.applyTo(out):out, played(res)); }
  const CUTS=6;
  function level(keys, x){ let i=1; while(i<keys.length-1&&x>keys[i][0]) i++; const a=keys[i-1], b=keys[i];
    return a[1]+(b[1]-a[1])*Math.max(0,Math.min(1,(x-a[0])/Math.max(1e-6,b[0]-a[0]))); }
  /* One drawn piece -> itself, or 6 x 6 parts with a see-through value at each corner. life = the share of its life that is gone;
     view = {depth, camera: metres above the floor, floorY: the floor's pixel row at that depth, perMetre: pixels}. */
  function soften(item, keys, life, view){
    if(!Array.isArray(keys)||keys.length<2||!(view&&view.perMetre>0&&view.camera>0)) return [item];
    const soft=level(keys, life);
    const at=q=>{ const h=(view.floorY-q[1])/view.perMetre; if(h>=view.camera) return 1;
      return Math.max(0,Math.min(1,soft*view.depth*h/(view.camera-h))); };
    if(item.corners.every(q=>at(q)>=1)) return [item];
    const mix=(c,u,v)=>[0,1].map(k=>(c[0][k]*(1-u)+c[1][k]*u)*(1-v)+(c[3][k]*(1-u)+c[2][k]*u)*v), out=[];
    for(let y=0;y<CUTS;y++) for(let x=0;x<CUTS;x++){
      const uv=[[x,y],[x+1,y],[x+1,y+1],[x,y+1]].map(q=>[q[0]/CUTS,q[1]/CUTS]), cut=c=>uv.map(q=>mix(c,q[0],q[1])), corners=cut(item.corners);
      out.push(Object.assign({}, item, {corners, uv:cut(item.uv), uv1:cut(item.uv1||item.uv), am:corners.map(at)})); }
    return out; }
  const api={set, setFloor, applyRule, applyTo, soften};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  if(root) root.MMBfxFlipbookSim=api;
})(typeof window!=='undefined'?window:null);
