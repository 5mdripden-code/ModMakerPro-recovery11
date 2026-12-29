/* ModMaker Pro 1.2.5 test1: ONE on/off switch at the top of every wizard step (contract 1.34.0; contract-delta-steps.json).
   From design's step-toggles-20261104 kit (Jay approved), wired to the host: the host owns every switch (setLayerEnabled) and
   keeps the settings (it never zeroes an amount), and getLayerState gives the real engine costs (the stock_effects budget).
   Same place, same look on every step: the step header row (name left, switch right). Off = the header dims, the step's
   controls collapse to "Off: this layer won't be in your pack.", the preview drops the layer (slotView reads the same flags),
   the step bar shows a hollow segment and a dim ring dot. On = the controls come back as they were.
   Blood: one more switch at the top of the step bar. Off = "Tracers only" (Blood FX off; the export is a tracers-only pack).
   The 7-layer cap: a turn-on that does not fit is refused inline (under that step's header), with the count and two ways out.
   Gate: caps.stepToggles. Loads after stepper.js and effects-ui.js, before effect-slot.js. Public: window.MMSteps. */
(function(){
'use strict';
const M=window.MM; if(!M) return;
const $=id=>document.getElementById(id), esc=M.esc;
let CAP=7;
// step id (stepper.js / wizard-steps.js) -> layer id (config + bridge)
const STEP={sign:{layer:'sign',name:'Name tag'},burst:{layer:'glitter',name:'Glitter'},smoke:{layer:'effect',name:'Effects'},flash:{layer:'flash',name:'Flash'},sparks:{layer:'sparks',name:'Sparks'}};
const LAYER=Object.fromEntries(Object.entries(STEP).map(([k,v])=>[v.layer,k]));
const svg=p=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const IC={off:svg('<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>'),cap:svg('<path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17h.01"/>'),
  drop:svg('<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z"/>')};
const P=()=>M.S.params||{};
const caps=()=>(M.S&&M.S.caps)||{};
const slot=()=>window.MMEffectSlot||null;
let ST=null;                            // host getLayerState()
let refused=null;                       // {step, need, used, free}
const num=v=>{ const n=+v; return v==null||v===''||isNaN(n)?null:n; };
/* the page-side rule (same as modmaker/step_layers.enabled) for the moments before the host answers */
function localOn(layer){
  const p=P();
  if(layer==='sign') return p['sign-on']!==false;
  if(layer==='glitter') return M.glitterOnNow?M.glitterOnNow(p):true;
  if(layer==='flash'||layer==='sparks'){ if(p['step-'+layer]===false) return false; const n=num(p[layer==='flash'?'wizard-flash':'wizard-spark']); return n==null||n>0; }
  if(layer==='effect'){ const fx=String(p['fx-effect']||'smoke'); if(fx==='none') return false; if(fx!=='smoke') return true; const n=num(p['wizard-smoke']); return n==null?p['smoke-on']!==false:n>0; }
  return true;
}
function isOn(layer){ const L=ST&&ST.layers&&ST.layers[layer]; return L&&typeof L.enabled==='boolean'?L.enabled:localOn(layer); }
function cost(layer){ const L=ST&&ST.layers&&ST.layers[layer]; if(L&&L.cost>0) return L.cost; if(layer==='effect'&&slot()) return slot().cost(); return 1; }
function used(){ return ST&&typeof ST.used==='number'?ST.used:Object.values(STEP).reduce((n,s)=>n+(isOn(s.layer)?cost(s.layer):0),0); }
function parts(){ return Object.values(STEP).filter(s=>isOn(s.layer)).map(s=>(s.layer==='effect'&&slot()?slot().label():s.name)+' '+cost(s.layer)); }
async function refresh(){
  const br=M.bridge; if(caps().stepToggles!==true||!br||typeof br.getLayerState!=='function') return ST;
  try{ const r=await br.getLayerState();
    if(r&&r.layers){ ST=r; CAP=r.cap||7; M.S.layers=r.layers; M.S.layerState=r; }
    else if(r&&r.ok===false){ ST=Object.assign({}, r, {ok:false, used:null}); M.S.layerState=ST; }
  }catch(e){ ST=Object.assign({}, ST, {ok:false, used:null}); if(M.S) M.S.layerState=Object.assign({}, M.S.layerState, {ok:false, used:null}); }
  paint(); if(slot()&&slot().render) try{ slot().render(); }catch(e){}
  if(typeof M.renderExportNote==='function') try{ M.renderExportNote(); }catch(e){} // the bar follows the layer count (all off = nothing)
  return ST;
}
async function setEnabled(layer,on){
  const k=LAYER[layer]; if(!k||isOn(layer)===on){ paint(); return true; }
  const br=M.bridge; if(caps().stepToggles!==true||!br||typeof br.setLayerEnabled!=='function') return false;
  let r; try{ r=await br.setLayerEnabled(layer,on); }catch(e){ r=(e&&e.data)||{ok:false,error:e&&e.message}; }
  if(r&&r.ok===false){
    if(r.code==='layer_cap'){ refuse(k,r.need||cost(layer),(r.budget&&r.budget.count)||used()); return false; }
    M.toast(r.error||"Couldn't change that step.",'err',4200); return false; }
  if(r&&r.state){ ST=r.state; M.S.layers=ST.layers; M.S.layerState=ST; }
  if(refused&&refused.step===k) refused=null;
  try{ if(M.preview&&M.preview.dirty) M.preview.dirty(); }catch(e){}
  if(window.MMSmokeSlot&&MMSmokeSlot.sync) try{ MMSmokeSlot.sync(); }catch(e){}
  if(window.MMStepper) try{ MMStepper.render(); }catch(e){}
  if(slot()&&slot().render) try{ slot().render(); }catch(e){}
  paint(); return true;
}
/* Blood: on = Blood FX pack, off = "Tracers only" (the existing Blood FX off export kind: tracer flags, no bloodfx.dat) */
function bloodOn(){ return !M.S.bloodFxOff; }   // the page's S.bloodFxOff is the live value (the host state agrees after refresh)
async function setBlood(on){
  // the page's own Blood FX off switch (app.js setBloodFxOff -> host setPreview('bloodFx.off')), so the export bar,
  // the mod tabs and the old switch in the export options all stay in step; then the host's state is read back
  if(M.setBloodFxOff){ try{ M.setBloodFxOff(!on); }catch(e){} }
  else if(M.bridge&&typeof M.bridge.setLayerEnabled==='function'){ try{ await M.bridge.setLayerEnabled('blood',!!on); }catch(e){} }
  if(ST&&ST.blood){ ST.blood.enabled=!!on; ST.blood.label=on?'Blood FX':'Tracers only'; }
  paint(); setTimeout(refresh,120); return true;
}
function refuse(k,need,u){
  refused={step:k,need,used:u,free:Math.max(0,CAP-u)};
  paint(); const sw=document.querySelector(`#step-${k} .stg-sw`); if(sw){ sw.classList.remove('refused'); void sw.offsetWidth; sw.classList.add('refused'); }
}
function capHtml(r){
  const name=STEP[r.step].name, offable=Object.entries(STEP).filter(([k,s])=>k!==r.step&&s.layer!=='effect'&&isOn(s.layer)).map(([k,s])=>s);
  const big=slot()&&isOn('effect')&&cost('effect')>1;
  return `${IC.cap}<div><b>${esc(name)} needs ${r.need} layer${r.need===1?'':'s'}.</b> All ${CAP} of ${CAP} are in use (${esc(parts().join(' · '))}). Turn another step off${big?', or pick a smaller effect':''}.
    <div class="acts">${big?'<button type="button" data-act="fx">Pick a smaller effect</button>':''}${offable.slice(0,2).map(s=>`<button type="button" data-act="off" data-layer="${s.layer}">Turn off ${esc(s.name)}</button>`).join('')}</div></div>`;
}
function ensure(k){
  const sec=$('step-'+k), hd=sec&&sec.querySelector('.sth'), bd=$('step-'+k+'-body'); if(!hd||!bd) return null;
  let sw=hd.querySelector('.stg-sw');
  if(!sw){
    sw=document.createElement('button'); sw.type='button'; sw.className='stg-sw'; sw.setAttribute('role','switch'); sw.id='stg-sw-'+k;
    sw.innerHTML='<span class="lb"></span><span class="tr" aria-hidden="true"></span>';
    sw.addEventListener('click',e=>{ e.stopPropagation(); setEnabled(STEP[k].layer,sw.getAttribute('aria-checked')!=='true'); });
    sw.addEventListener('keydown',e=>e.stopPropagation());
    const ed=hd.querySelector('.ed'); hd.insertBefore(sw,ed?ed.nextSibling:null);
    const off=document.createElement('div'); off.className='stg-off'; off.id='stg-off-'+k;
    off.innerHTML=`${IC.off}<span><b>Off:</b> this layer won't be in your pack.<small>Turn it on with the switch above. Your settings are kept.</small></span>`;
    const cap=document.createElement('div'); cap.className='stg-cap'; cap.id='stg-cap-'+k; cap.hidden=true; cap.setAttribute('role','alert');
    cap.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return;
      if(b.dataset.act==='fx'){ refused=null; paint(); window.MMStepper&&MMStepper.open('smoke'); }
      if(b.dataset.act==='off'){ const want=STEP[k].layer; setEnabled(b.dataset.layer,false).then(ok=>ok&&setEnabled(want,true)); } });
    bd.insertBefore(cap,bd.firstChild); bd.insertBefore(off,cap.nextSibling);
    if(k==='burst'){ const n=document.createElement('div'); n.className='stg-note'; n.id='stg-note-burst'; n.hidden=true; bd.insertBefore(n,off.nextSibling); }
  }
  return sw;
}
function ensureBlood(){
  const host=$('stp-prog'); if(!host) return null;
  let row=$('stg-blood');
  if(!row){
    row=document.createElement('div'); row.id='stg-blood'; row.className='stg-blood';
    row.innerHTML=`<span class="ic">${IC.drop}</span><span class="t"><b id="stg-blood-lab">Blood FX</b><small id="stg-blood-sub"></small></span>
      <button type="button" class="stg-sw" role="switch" id="stg-sw-blood"><span class="lb"></span><span class="tr" aria-hidden="true"></span></button>`;
    host.insertBefore(row,host.firstChild);
    row.querySelector('#stg-sw-blood').addEventListener('click',e=>{ e.stopPropagation(); setBlood(!bloodOn()); });
  }
  return row;
}
function hideDupes(){
  ['wiz-smoke-on','wiz-flash-on','wiz-glitter-on'].forEach(id=>{ const b=$(id), r=b&&b.closest('.wiz-amt'); if(r) r.classList.add('stg-dupe'); });
  const sb=$('sign-on-btn'); if(sb) sb.classList.add('stg-dupe');
  const fs=$('wiz-smoke-state'); if(fs) fs.classList.add('stg-dupe');
}
function paint(){
  if(caps().stepToggles!==true) return;
  document.body.classList.add('stg-on'); hideDupes();
  const u=used();
  Object.keys(STEP).forEach(k=>{
    const sw=ensure(k); if(!sw) return; const on=isOn(STEP[k].layer), sec=$('step-'+k);
    sw.setAttribute('aria-checked',String(on)); sw.setAttribute('aria-label',`${STEP[k].name}: ${on?'on':'off'}`); sw.querySelector('.lb').textContent=on?'On':'Off';
    // Glitter auto-off with a PNG sign: the switch shows off, with the reason, and the PNG picker stays open (the picture still ships)
    const pngOff=k==='burst'&&!on&&ST&&ST.layers&&ST.layers.glitter&&ST.layers.glitter.png;
    sec.classList.toggle('stg-is-off',!on&&!pngOff); sec.classList.toggle('stg-png-off',!!pngOff);
    if(k==='burst'){ const n=$('stg-note-burst'); if(n){ n.hidden=!pngOff; if(pngOff) n.innerHTML=`${IC.off}<span><b>Off: PNG sign selected.</b><small>Your PNG still goes in the pack. Turn Glitter on to add the stock glitter beside it.</small></span>`; } }
    const cap=$('stg-cap-'+k); const show=refused&&refused.step===k&&!on; cap.hidden=!show; if(show) cap.innerHTML=capHtml(refused);
    const lb=$('stp-lbl-'+k); if(lb){ lb.classList.toggle('stg-offl',!on); lb.title=on?'':STEP[k].name+' is off'; if(k==='smoke') lb.textContent='Effects'; }
  });
  const bar=document.querySelectorAll('#stp-prog .stp-bar span'); const ks=(window.MMStepper&&MMStepper.STEPS)||Object.keys(STEP);
  bar.forEach((s,i)=>{ const k=ks[i]; if(STEP[k]) s.classList.toggle('stg-offb',!isOn(STEP[k].layer)); });
  const t=$('stp-title'); if(t&&t.textContent==='Smoke') t.textContent='Effects';
  const r1=document.querySelector('#stp-prog .r1'); if(r1){ let m=$('stg-meter'); if(!m){ m=document.createElement('span'); m.id='stg-meter'; m.setAttribute('role','status'); const of=$('stp-of'); r1.insertBefore(m,of?of.nextSibling:null); }
    m.classList.toggle('full',u>=CAP); m.innerHTML=`<span class="c" aria-hidden="true">${Array.from({length:CAP},(_,i)=>`<i class="${i<u?'u':''}"></i>`).join('')}</span>${u}/${CAP} layers`; }
  const sm=document.querySelector('#step-smoke .ttl b'); if(sm) sm.textContent=sm.textContent.replace(/Smoke$/,'Effects');
  const ss=document.querySelector('#step-smoke .ttl small'); if(ss&&/puff/.test(ss.textContent)) ss.textContent='One effect off a hit';
  const sn=document.querySelector('#step-smoke .nm'); if(sn) sn.textContent='Effects';
  const row=ensureBlood(); if(row){ const on=bloodOn(), sw=$('stg-sw-blood');
    sw.setAttribute('aria-checked',String(on)); sw.setAttribute('aria-label',`Blood FX: ${on?'on':'off, tracers only'}`); sw.querySelector('.lb').textContent=on?'On':'Off';
    $('stg-blood-lab').textContent=on?'Blood FX':'Tracers only'; $('stg-blood-sub').textContent=on?'Blood on every hit':'No blood: the pack has your tracers only';
    row.classList.toggle('off',!on); }
}
let pend=0;
function soon(){ clearTimeout(pend); pend=setTimeout(refresh,60); }
function start(){
  if(!window.MMStepper||start.done) return; start.done=true;
  const r=MMStepper.render; MMStepper.render=function(){ const x=r.apply(this,arguments); try{ paint(); }catch(e){} return x; };
  ['open','next','back','collapse','showAll'].forEach(n=>{ const f=MMStepper[n]; if(typeof f==='function') MMStepper[n]=function(){ const x=f.apply(this,arguments); try{ paint(); }catch(e){} return x; }; });
  // any host param change (undo, load, another control) can move a step on/off or the count: ask the host again
  const br=M.bridge; if(br){ const prev=br.onParams; br.onParams=p=>{ if(prev) prev(p); soon(); }; }
  if(M.hook) try{ M.hook('exportsChanged',soon); }catch(e){}
  // the stepper's own internal render() (param edits -> 'derived') rebuilds #stp-prog without going through MMStepper.render:
  // put the Blood row, meter and off-dots straight back so they never vanish, then ask the host for the new count
  const pg=$('stp-prog'); if(pg&&window.MutationObserver) new MutationObserver(()=>{ if(!$('stg-blood')||!$('stg-meter')){ try{ paint(); }catch(e){} soon(); } }).observe(pg,{childList:true});
  paint(); refresh();
}
M.hook('init',()=>setTimeout(start,0));
if(document.body&&document.body.dataset.ready==='1') start();
window.MMSteps={setEnabled,setBlood,bloodOn,isOn,used,cost,paint,refresh,start,STEP,get CAP(){ return CAP; },get state(){ return ST; },get refused(){ return refused; }};
})();
