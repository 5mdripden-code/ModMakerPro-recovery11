/* Motion presets: pick one, then tune it with its own sliders. Each is layered on the chosen look (colours and
   layers stay); Classic changes nothing. The host owns the list (bridge.getMotionPresets, modmaker/host_motion.py)
   and applies it to the export; the simulator applies the same numbers (preview-sim/resolve.js applyMotionPreset). */
'use strict';
(function(){
let M,$,list=null;
const FALLBACK=[
  {id:'classic',label:'Classic',blurb:'The look as it is. No extra motion.',sliders:[]},
  {id:'launch',label:'Launch',blurb:'The burst shoots straight up into the sky.',sliders:[
    {key:'launch-height',label:'Height',min:1.5,max:30,step:0.5,default:3.5,unit:'m'},
    {key:'launch-width',label:'Column width',min:0,max:100,step:5,default:30,unit:'%'},
    {key:'launch-hang',label:'Hang in the sky',min:100,max:250,step:10,default:150,unit:'%'}]},
  {id:'shake',label:'Shake',blurb:'The name tag shakes hard at the kill, then holds still.',sliders:[
    {key:'shake-strength',label:'Shake strength',min:25,max:200,step:5,default:100,unit:'%'},
    {key:'shake-length',label:'Shake length',min:50,max:300,step:10,default:100,unit:'%'}]},
  {id:'float',label:'Float',blurb:'Everything drifts slowly upward, like embers.',sliders:[
    {key:'float-height',label:'Float height',min:1,max:8,step:0.5,default:3,unit:'m'},
    {key:'float-drift',label:'Drift speed',min:25,max:200,step:5,default:100,unit:'%'}]},
  {id:'firework',label:'Firework',blurb:'A shell rises on a bright trail, then bursts at the top.',sliders:[
    {key:'fw-height',label:'Launch height',min:2,max:30,step:0.5,default:3.5,unit:'m'},
    {key:'fw-rise',label:'Rise speed',min:50,max:100,step:5,default:80,unit:'%',hidden:true},
    {key:'fw-burst-size',label:'Burst size',min:2,max:6,step:0.5,default:4,unit:'m'},
    {key:'fw-burst-width',label:'Burst width',min:1,max:2,step:0.1,default:1,unit:'×'},
    {key:'fw-burst-shape',label:'Burst shape',min:0,max:1,step:1,default:0,unit:'',style:'choice',off:'Flat',on:'Round'},
    {key:'fw-variety',label:'Variety',min:0,max:100,step:5,default:0,unit:'%'},
    {key:'fw-burst-count',label:'Burst particles',min:12,max:100,step:4,default:60,unit:''},
    {key:'fw-life',label:'Burst life',min:0.7,max:3,step:0.1,default:1.8,unit:'s'},
    {key:'fw-crackle',label:'Crackle',min:0,max:100,step:10,default:50,unit:'%'},
    {key:'fw-delay',label:'Launch delay',min:0,max:1,step:0.1,default:0,unit:'s'},
    {key:'fw-trail',label:'Trail',min:0,max:1,step:1,default:1,unit:'',style:'toggle'},
    {key:'fw-tag-pop',label:'Name tag pops at the top',min:0,max:1,step:1,default:1,unit:'',style:'toggle'},
    {key:'fw-tag-hold',label:'Tag hold',min:0.2,max:1.2,step:0.1,default:0.6,unit:'s'},
    {key:'fw-in-out',label:'In, then out',min:0,max:1,step:1,default:0,unit:'',style:'toggle'}],
   colours:[{param:'colour-sparks',label:'Trail colour'},{param:'colour-glitter',label:'Burst colour'}]},
  {id:'lightning',label:'Lightning',blurb:'A bolt drops onto the hit. Pick the particle for the bolt and the impact.',sliders:[
    {key:'ln-height',label:'Bolt height',min:0,max:12,step:3,default:6,unit:'m'}],
   colours:[{param:'ln-colour',label:'Bolt colour'}]}];
const HEX=/^#[0-9a-f]{6}$/i;
function colourOf(param){ const p=M.S.params||{}; const v=p[param]!=null?p[param]:param==='colour-glitter'?p['colour-sparks']:null; return HEX.test(String(v||''))?String(v).toLowerCase():'#ffffff'; }
function current(){ return String((M.S.params||{})['motion-preset']||'classic'); }
function render(){
  const box=$('motion-presets'); if(!box||!list) return;
  const cur=current(), p=list.find(x=>x.id===cur)||list[0];
  if(!p) return;
  box.querySelector('.mp-seg').innerHTML=list.map(x=>`<button type="button" data-mp="${M.esc(x.id)}" id="mp-${M.esc(x.id)}" class="${x.id===cur?'on':''}" aria-pressed="${x.id===cur}">${M.esc(x.label)}</button>`).join('');
  box.querySelector('.mp-blurb').textContent=p.blurb||'';
  box.querySelector('.mp-sliders').innerHTML=(p.sliders||[]).filter(s=>!s.hidden).map(s=>{ const v=(M.S.params||{})[s.key]; const val=v==null?s.default:v;
    if(s.key==='fw-tag-hold'){ const pop=(M.S.params||{})['fw-tag-pop']; if((pop==null?1:+pop)<0.5) return ''; }
    if(s.style==='toggle'){ const on=+val>=0.5; return `<div class="row2 mp-sl"><span class="lab2">${M.esc(s.label)}</span><button type="button" class="tog${on?' on':''}" data-toggle="${M.esc(s.key)}" aria-pressed="${on}" aria-label="${M.esc(s.label)}">${on?'On':'Off'}</button></div>`; }
    if(s.style==='choice'){ const round=+val>=0.5; return `<div class="row2 mp-sl"><span class="lab2">${M.esc(s.label)}</span><span class="seg" role="group" aria-label="${M.esc(s.label)}"><button type="button" data-choice="${M.esc(s.key)}" data-value="0" class="${round?'':'on'}">${M.esc(s.off||'Flat')}</button><button type="button" data-choice="${M.esc(s.key)}" data-value="1" class="${round?'on':''}">${M.esc(s.on||'Round')}</button></span></div>`; }
    return `<div class="wiz-amt mp-sl"><div class="row2"><span class="lab2">${M.esc(s.label)}</span><output id="mp-out-${M.esc(s.key)}">${M.esc(String(val))}${M.esc(s.unit||'')}</output></div>
      <input type="range" id="mp-range-${M.esc(s.key)}" data-key="${M.esc(s.key)}" data-unit="${M.esc(s.unit||'')}" min="${s.min}" max="${s.max}" step="${s.step}" value="${val}" aria-label="${M.esc(s.label)}"></div>`; }).join('')
    +(p.colours||[]).map(c=>`<label class="wiz-amt mp-col row2"><span class="lab2">${M.esc(c.label)}</span>
      <input type="color" id="mp-colour-${M.esc(c.param)}" data-colour="${M.esc(c.param)}" value="${colourOf(c.param)}" aria-label="${M.esc(c.label)}"></label>`).join('');
}
function place(){
  // One Motion picker for every look, in the burst step next to My picture (PNG upload stays above it).
  const host=$('burst-motion')||document.querySelector('#stp-look .look-open'); if(!host) return null;
  let box=$('motion-presets');
  if(!box){
    box=document.createElement('div'); box.id='motion-presets'; box.className='motion-presets';
    box.innerHTML='<div class="lh">Motion <small>· every look, including My picture</small></div><div class="seg full mp-seg" role="group" aria-label="Motion preset"></div><div class="note mp-blurb"></div><div class="mp-sliders"></div>';
    host.insertBefore(box, host.firstChild);
    return box;
  }
  if(box.parentElement!==host) host.insertBefore(box, host.firstChild);
  return box;
}
function mount(){
  const box=place(); if(!box||box.dataset.wired) return;
  box.dataset.wired='1';
  box.addEventListener('click',e=>{ const b=e.target.closest('[data-mp]'); if(b){ M.setParam('motion-preset', b.dataset.mp, {final:true}); M.S.params['motion-preset']=b.dataset.mp; render(); return; }
    const t=e.target.closest('[data-toggle]'); if(t){ const key=t.dataset.toggle, cur=+(M.S.params[key]==null?1:M.S.params[key])>=0.5?0:1; M.setParam(key, cur, {final:true}); M.S.params[key]=cur; render(); return; }
    const c=e.target.closest('[data-choice]'); if(c){ M.setParam(c.dataset.choice, +c.dataset.value, {final:true}); M.S.params[c.dataset.choice]=+c.dataset.value; render(); } });
  box.addEventListener('input',e=>{ const c=e.target.closest('input[data-colour]'); if(c){ M.setParam(c.dataset.colour, c.value.toUpperCase()); return; }
    const r=e.target.closest('input[data-key]'); if(!r) return; const out=$('mp-out-'+r.dataset.key); if(out) out.textContent=r.value+r.dataset.unit; M.setParam(r.dataset.key, +r.value); });
  box.addEventListener('change',e=>{ const c=e.target.closest('input[data-colour]'); if(c){ M.setParam(c.dataset.colour, c.value.toUpperCase(), {final:true}); return; }
    const r=e.target.closest('input[data-key]'); if(!r) return; M.setParam(r.dataset.key, +r.value, {final:true}); });
  render();
}
function offered(rows){ const c=(M.S&&M.S.caps)||{};
  return (rows||[]).filter(x=>x.id!=='firework'&&(x.id!=='lightning'||c.lightning===true)); }
async function load(){ try{ const r=M.bridge.getMotionPresets?await M.bridge.getMotionPresets():null; list=offered((r&&r.presets)||FALLBACK); }catch(e){ list=offered(FALLBACK); } mount(); render(); }
function init(){ M=window.MM; if(!M) return; $=M.$;
  M.hook('init',()=>setTimeout(load,0));
  M.hook('derived',()=>{ if(!list) return; mount(); if(!document.activeElement||!document.activeElement.closest('#motion-presets')) render(); }); }
window.MMMotionPresets={get list(){ return list||FALLBACK; }, FALLBACK};
if(window.MM) init(); else document.addEventListener('DOMContentLoaded',init);
})();
