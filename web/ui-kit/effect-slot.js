/* ModMaker Pro 1.2.5 test1: the Effects step (the slot that was Smoke) (contract 1.34.0; contract-delta-steps.json).
   From design's step-toggles-20261104 kit (Jay approved), wired to the host. The step's top switch (step-toggle.js) turns the
   whole slot on or off. On = exactly ONE effect, picked from single-select cards (role=radiogroup; arrow keys move and pick,
   like radios). Nothing stacks: picking one replaces the other. Smoke is the default, so a 1.2.4 design opens unchanged.
   Costs and "fits" come from the host (getLayerState.kinds: the engine budget); a card that would go over the 7-layer cap is
   greyed with "Needs N". Confetti, Cash burst and Ray blast are hidden this release (catalog flags fx.confetti, fx.cash, fx.ray off; their code stays).
   Settings under the cards, per effect: Smoke = Size 5-250 % (was 10-150 %) + the 1.2.4 opacity / glow / colour rows;
   Snow = Size + Size variation + Colour; Cash burst = Size (2x the stock burst by default, no new control); others = Size.
   Bridge: setEffectSlot({enabled, kind, params}) -> {ok, state} | {ok:false, code:'layer_cap'}. Public: window.MMEffectSlot. */
(function(){
'use strict';
const M=window.MM; if(!M) return;
const $=id=>document.getElementById(id), esc=M.esc;
const svg=p=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ICON={
  smoke:svg('<path d="M7 17a4 4 0 0 1 0-8 5 5 0 0 1 9.6-1.2A3.5 3.5 0 1 1 17 17H7Z"/>'),
  snow:svg('<path d="M12 2v20M4.9 6l14.2 12M19.1 6 4.9 18M9 4l3 2 3-2M9 20l3-2 3 2"/>'),
  emp:svg('<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8" stroke-dasharray="3 3"/>'),
  stun:svg('<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>'),
  ray:svg('<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8"/>'),
  cash:svg('<rect x="3" y="7" width="18" height="10" rx="2"/><circle cx="12" cy="12" r="2.5"/>'),
  confetti:svg('<path d="M4 20 9 8l7 7-12 5Z"/><path d="M14 4h.01M19 9h.01M17 3l1 2M21 6l-2 1"/>')};
const NEW={snow:true};
const SNOW_NAMES={'#F4F6FA':'Snow white','#BFE3FF':'Ice blue','#C4C7CE':'Silver','#FFC9DC':'Rose','#FFDC8F':'Gold'};
const FX_SIZE={min:50,max:100,step:5};                       // 1.2.4 fx-size, unchanged
const P=()=>M.S.params||{};
const LS=()=>(window.MMSteps&&MMSteps.state)||M.S.layerState||null;
let mounted=false;
function kinds(){ const st=LS(); const k=st&&st.kinds; if(k&&Object.keys(k).length){   // st.order = the catalog order (a QVariantMap comes back key-sorted)
    const ids=(Array.isArray(st.order)?st.order:Object.keys(k)).filter(id=>k[id]);
    return ids.map(id=>{ const v=k[id]; return {id,label:v.label||id,layers:v.cost,fits:v.fits!==false}; }); }
  return [{id:'smoke',label:'Smoke',layers:1,fits:true}]; }
function cur(){ const st=LS(); if(st&&st.layers&&st.layers.effect&&st.layers.effect.kind) return st.layers.effect.kind;
  const f=String(P()['fx-effect']||'smoke'); return f==='none'?String(P()['fx-last']||'smoke'):f; }
function enabled(){ return window.MMSteps?MMSteps.isOn('effect'):String(P()['fx-effect']||'smoke')!=='none'; }
function K(id){ return kinds().find(k=>k.id===id)||{id,label:id,layers:1,fits:true}; }
const cost=()=>K(cur()).layers||1;
const label=()=>K(cur()).label;
function snowState(){ const st=LS(), s=(st&&st.snow)||{}; return {variation:s.variation!=null?s.variation:(+P()['fx-snow-var']||40),
  colour:String(s.colour||P()['fx-snow-colour']||'#F4F6FA').toUpperCase(), swatches:s.swatches||Object.keys(SNOW_NAMES)}; }
async function host(body){
  const br=M.bridge; if(!br||typeof br.setEffectSlot!=='function') return {ok:false,error:'This build has no Effects slot.'};
  let r; try{ r=await br.setEffectSlot(body); }catch(e){ r=(e&&e.data)||{ok:false,error:e&&e.message}; }
  if(r&&r.ok!==false&&r.state&&window.MMSteps){ M.S.layerState=r.state; M.S.layers=r.state.layers; }
  if(r&&r.ok!==false){ if(window.MMSteps) await MMSteps.refresh(); try{ if(M.preview&&M.preview.dirty) M.preview.dirty(); }catch(e){}
    if(window.MMSmokeSlot&&MMSmokeSlot.sync) try{ MMSmokeSlot.sync(); }catch(e){} }
  return r||{ok:false};
}
async function setEnabled(on){ if(window.MMSteps) return MMSteps.setEnabled('effect',!!on); return host({enabled:!!on,kind:cur()}); }
async function pick(id){
  const k=K(id); if(id===cur()&&enabled()){ render(); return true; }
  if(!k.fits&&id!==cur()){ render(); return false; }
  const r=await host({enabled:true,kind:id});
  if(r&&r.ok===false){ M.toast(r.error||"That effect doesn't fit.",'err',4200); render(); return false; }
  render(); if(window.MMSteps) MMSteps.paint(); return true;
}
async function setParams(prm){ const r=await host({enabled:enabled(),kind:cur(),params:prm}); if(r&&r.ok===false) M.toast(r.error||"Couldn't change that.",'err',4200); render(); return r; }
function rng(id,label,hint,v,min,max,step,unit,ticks){
  return `<div class="es-row"><div class="t"><span>${label}</span>${hint?`<small>${hint}</small>`:''}<output id="${id}-v">${v}${unit}</output></div>
    <input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${v}" aria-label="${label.replace(/<[^>]*>/g,"").replace(/NEW$/,"")}">${ticks||''}</div>`;
}
function params(){
  const k=cur(), info=svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'), st=LS(), sm=(st&&st.smokeSize)||{min:5,max:250};
  if(k==='smoke'){ const v=Math.round(+P()['smoke-size']||100); const pos=x=>((x-sm.min)/(sm.max-sm.min)*100).toFixed(1)+'%';
    return rng('es-smoke-size','Size','100% = original pack',v,sm.min,sm.max,1,'%',
      `<div class="es-ticks"><span style="left:0">${sm.min}%</span><span style="left:${pos(100)}">100%</span><span class="old" style="left:${pos(150)}">150% old max</span><span style="left:100%">${sm.max}%</span></div>`)
      +`<div class="es-note">${info}<span>Wider range: ${sm.min}–${sm.max}% (was 10–150%). Above 150% the cloud spreads wider instead of drawing bigger puffs, so it stays light on the GPU. Opacity, glow and colour are below.</span></div>`; }
  const size=Math.round(+P()['fx-size']||100);
  if(k==='snow'){ const p=snowState();
    return rng('es-fx-size','Size','',size,FX_SIZE.min,FX_SIZE.max,FX_SIZE.step,'%')
      +rng('es-snow-var','Size variation<span class="es-new">NEW</span>','0% = every flake the same',Math.round(p.variation),0,100,5,'%')
      +`<div class="es-row"><div class="t"><span>Colour<span class="es-new">NEW</span></span><output>${esc(p.colour)}</output></div>
        <div class="es-sw" role="radiogroup" aria-label="Snow colour">${p.swatches.map(h=>{ const n=SNOW_NAMES[h]||h; return `<button type="button" role="radio" aria-checked="${p.colour===h}" aria-label="${n}" title="${n}" data-col="${h}" style="background:${h}"></button>`; }).join('')}
        <label title="Pick any colour"><input type="color" id="es-snow-col" value="${esc(p.colour.toLowerCase())}" aria-label="Custom snow colour">Custom</label></div></div>`; }
  if(k==='cash'){ return rng('es-fx-size','Size','',size,FX_SIZE.min,FX_SIZE.max,FX_SIZE.step,'%')
      +`<div class="es-note">${info}<span><b>Bigger by default.</b> 100% is now twice the 1.2.4 burst, so the notes read at a normal distance. No new setting.</span></div>`; }
  return rng('es-fx-size','Size','',size,FX_SIZE.min,FX_SIZE.max,FX_SIZE.step,'%')
    +`<div class="es-note">${info}<span>Starts at 100%, the size tested in game; smaller is a best guess.</span></div>`;
}
function mount(){
  if(mounted) return; const body=$('step-smoke-body'); if(!body) return;
  if(!(M.S.caps&&M.S.caps.stepToggles)) return;
  const d=document.createElement('div'); d.id='es';
  d.innerHTML=`<div class="es-h"><b id="es-lab">Pick one effect</b><span>Only one plays. Picking one replaces the other.</span></div>
    <div class="es-grid" id="es-grid" role="radiogroup" aria-labelledby="es-lab"></div><div class="es-why" id="es-why" hidden></div><div class="es-p" id="es-p"></div>`;
  const efx=$('efx'), off=body.querySelector('.stg-off');
  body.insertBefore(d,efx?efx.nextSibling:off?off.nextSibling:body.firstChild);
  const g=$('es-grid');
  g.addEventListener('click',e=>{ const c=e.target.closest('.es-card'); if(c&&c.getAttribute('aria-disabled')!=='true') pick(c.dataset.kind); });
  g.addEventListener('keydown',e=>{ const ks=['ArrowRight','ArrowDown','ArrowLeft','ArrowUp']; if(!ks.includes(e.key)) return; e.preventDefault();
    const ok=kinds().filter(k=>k.fits||k.id===cur()).map(k=>k.id); let i=ok.indexOf(cur()); i=(i+(e.key==='ArrowRight'||e.key==='ArrowDown'?1:-1)+ok.length)%ok.length;
    pick(ok[i]).then(()=>{ const c=g.querySelector(`[data-kind="${ok[i]}"]`); c&&c.focus(); }); });
  const p=$('es-p');
  p.addEventListener('input',e=>{ const t=e.target; if(t.type==='range'){ const o=$(t.id+'-v'); if(o) o.textContent=t.value+'%'; } });
  p.addEventListener('change',e=>{ const t=e.target, v=+t.value;
    if(t.id==='es-smoke-size'){ M.S.params['smoke-size']=v; setParams({size:v}); }
    else if(t.id==='es-fx-size'){ M.S.params['fx-size']=v; setParams({size:v}); }
    else if(t.id==='es-snow-var'){ M.S.params['fx-snow-var']=v; setParams({variation:v}); }
    else if(t.id==='es-snow-col'){ M.S.params['fx-snow-colour']=t.value.toUpperCase(); setParams({colour:t.value.toUpperCase()}); } });
  p.addEventListener('click',e=>{ const b=e.target.closest('[data-col]'); if(b){ M.S.params['fx-snow-colour']=b.dataset.col; setParams({colour:b.dataset.col}); } });
  mounted=true; document.body.classList.add('es-on'); render();
}
function render(){
  if(!mounted){ mount(); if(!mounted) return; }
  const g=$('es-grid'); if(!g) return; const st=LS(), cap=(st&&st.cap)||7, u=(st&&st.used)||0, c=cur(), on=enabled();
  const free=Math.max(0,cap-(u-(on?cost():0)));
  const ks=kinds();
  if(!g.contains(document.activeElement)||g.children.length!==ks.length) g.innerHTML=ks.map(k=>{ const sel=k.id===c, ok=k.fits||sel;
    return `<button type="button" class="es-card" role="radio" data-kind="${k.id}" aria-checked="${sel}" ${ok?'':'aria-disabled="true"'} tabindex="${sel?0:-1}"
      aria-label="${esc(k.label)}, ${k.layers} layer${k.layers===1?'':'s'}${ok?'':', needs '+k.layers+', '+free+' free'}" title="${ok?'':`Needs ${k.layers} layers, ${free} free`}">
      <span class="ic">${ICON[k.id]||ICON.smoke}</span><span class="es-rd" aria-hidden="true"></span><span class="n">${esc(k.label)}${NEW[k.id]?'<span class="tag">New</span>':''}</span>
      <span class="l">${ok?`${k.layers} layer${k.layers===1?'':'s'}${k.id==='smoke'?' · default':''}`:`Needs ${k.layers}`}</span></button>`; }).join('');
  else g.querySelectorAll('.es-card').forEach(b=>{ const k=ks.find(x=>x.id===b.dataset.kind)||{}; const sel=k.id===c, ok=k.fits||sel; b.setAttribute('aria-checked',String(sel)); b.tabIndex=sel?0:-1;
    if(ok) b.removeAttribute('aria-disabled'); else b.setAttribute('aria-disabled','true'); b.querySelector('.l').textContent=ok?`${k.layers} layer${k.layers===1?'':'s'}${k.id==='smoke'?' · default':''}`:`Needs ${k.layers}`; });
  const no=ks.filter(k=>!k.fits&&k.id!==c).map(k=>k.label), w=$('es-why');
  w.hidden=!no.length; if(no.length) w.innerHTML=`<b>${esc(no.join(', ').replace(/, ([^,]*)$/,' and $1'))}</b> need more layers than you have free (${free} of ${cap}). Turn another step off to make room.`;
  const ep=$('es-p'); if(!ep.contains(document.activeElement)||ep.dataset.kind!==c){ ep.innerHTML=params(); ep.dataset.kind=c; }
  document.body.classList.toggle('efx-not-smoke',c!=='smoke');
}
function start(){ mount(); }
M.hook('init',()=>setTimeout(start,30));
if(document.body&&document.body.dataset.ready==='1') start();
window.MMEffectSlot={enabled,cost,label,get kind(){ return cur(); },setEnabled,pick,setParams,render,mount,kinds,state:()=>({enabled:enabled(),kind:cur(),snow:snowState()})};
})();
