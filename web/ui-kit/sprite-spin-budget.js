/* Turntable / coin-flip speed cap, and the plain words for a killfx export error.
   The cap is killfx._fake_spin_size's stated max, not "any speed with <= 12 keys".
   The search walks steps of 30 deg/s and stops when the merged size-key count is
   greater than SIGN_FAKE_MAX_KEYS (12). A requested speed above that step is refused
   even when its own count equals the budget: at 1.75 s, 540 passes with 12 keys,
   and 550 / 560 also need 12 keys but fail (max 540). Glitter's size keys at t=0
   and t=1 are already in the wave, so an empty base matches the engine.
   Same walk as modmaker/limits.py sprite_spin_max. The logo uses the documented
   1.8 s life and size-key times 0, 0.05, 0.1, 0.78, 1 (max 390). Keep them together. */
(function(root, factory){
  const api=factory();
  if(typeof module==='object'&&module.exports) module.exports=api;
  root.MMSpriteSpin=api;
})(typeof window!=='undefined'?window:globalThis, function(){
  const BUDGET=12;
  function lifeMean(life){
    const text=(life==null||life==='')?'1.5-2.5':String(life);
    const nums=[], parts=text.split('-');
    for(let p=0;p<parts.length&&nums.length<2;p++){
      const s=parts[p].trim();
      if(!s) continue;
      const n=parseFloat(s);
      if(!isFinite(n)) return 2;
      nums.push(n);
    }
    if(!nums.length) return 2;
    if(nums.length===1) return nums[0];
    return (nums[0]+nums[1])/2;
  }
  function spinKeyCount(tps, life, base){
    const q=1/(4*tps*life);
    const times=[];
    let i=0;
    while(i*q<1-1e-6){ times.push(Math.round(i*q*1e6)/1e6); i++; }
    times.push(1);
    (base||[]).forEach(t=>{
      t=+t;
      if(times.every(u=>Math.abs(t-u)>0.01)) times.push(t);
    });
    return times.length;
  }
  function spinMax(life, base){
    if(typeof life==='string'||life==null) life=lifeMean(life);
    life=+life;
    if(!(life>0)) life=2;
    let mx=0;
    for(let d=30; d<=1440; d+=30){
      if(spinKeyCount(d/360, life, base)>BUDGET) break;
      mx=d;
    }
    return mx;
  }
  const SIGN_LIFE=1.8;
  const SIGN_SIZE_KEYS=[0, 0.05, 0.1, 0.78, 1];
  function signSpinMax(){ return spinMax(SIGN_LIFE, SIGN_SIZE_KEYS); }
  function clampSpin(spin, speed, life){
    const on=spin==='turntable'||spin==='flip';
    const cap=spinMax(life);
    const cur=+speed;
    const over=on&&isFinite(cur)&&cur>cap+1e-9;
    return {on:on, cap:on?cap:null, speed:over?cap:(isFinite(cur)?cur:speed), clamped:over};
  }
  function plainEngineReason(raw){
    const s=String(raw==null?'':raw).trim();
    if(!s) return '';
    if(/unknown engine error/i.test(s)) return "The engine didn't say what failed. Details are in the ModMaker log.";
    if(/^The pack didn't save\./i.test(s)) return s;
    const m=s.replace(/^\s*(?:Error:\s*)?(?:killfx|yptool):\s*error:\s*/i,'').trim();
    const spin=m.match(/^--(?:extra-sprite-spin|sign-spin)\s+(turntable|flip):\s*([\d.]+)\s*deg\/s needs \d+ size keys \(budget \d+\);\s*max\s*([\d.]+)\s*deg\/s over the\s*([\d.]+)\s*s life\.?$/i);
    if(spin){
      const name=/^flip$/i.test(spin[1])?'Coin flip':'Turntable';
      const num=x=>String(+x);
      return name+' spin at '+num(spin[2])+' °/s is too fast for a '+num(spin[4])+' s life. The fastest this pack can build is '+num(spin[3])+' °/s.';
    }
    if(/--extra-sprite-fade-out must be later than --extra-sprite-fade-in/i.test(m))
      return 'Fade out has to come after fade in. Use 0 to fade over the whole life, or a point later than fade in.';
    if(/--extra-sprite-spin flat/i.test(m))
      return "Spin (flat) can't be built for burst pictures. Turntable and Coin flip can.";
    const small=m.match(/image too small \((\d+)x(\d+), needs at least 16x16\)/i);
    if(small) return 'That image is '+small[1]+'×'+small[2]+'. It needs to be at least 16×16.';
    if(/file not found:/i.test(m)) return "That file couldn't be found, so the pack wasn't built.";
    const outside=m.match(/([\d.]+) m is outside ([\d.]+)-([\d.]+)/);
    if(outside) return 'Throw distance of '+outside[1]+' m is outside '+outside[2]+'–'+outside[3]+' m.';
    if(!m) return "The pack didn't save. Try again.";
    if(!/^(?:killfx|yptool):/i.test(s) && !/^--/.test(m) && !/structural check failed|yptool failed|must be between|must be a number/i.test(m))
      return s;
    return "The pack didn't save. "+m.replace(/\.$/,'')+'.';
  }
  return {BUDGET, lifeMean, spinKeyCount, spinMax, signSpinMax, SIGN_LIFE, SIGN_SIZE_KEYS, clampSpin, plainEngineReason};
});
