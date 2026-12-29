/* 1.2.4 (H2) Effects dropdown + Lightning / Firework presets. Blood FX step "Smoke" gets an Effects block on top.
   Jay 2026-11-01: no auto-drop. Every layer the user left on ships; the Layers N/7 meter counts them and an effect
   or layer that would go over 7 is greyed with the reason. The host refuses the same thing (getEffectBudget is the
   engine's own budget), so the page and the pack cannot disagree. Size is 50-100 % (capped at 100 %), starts at 100 % (Jay 8:29 PM, caps.fxSizeDefault).
   Bridge: listEffects(), getEffectBudget(), pickPresetPng(slot), setParam('fx-effect'|'fx-size'|'fx-preset').
   Gate: caps.effects. Without it (older host) this file does nothing. LOOK NEEDS JAY'S OK (h2-shots).
   test4 (Jay 2026-11-03 12:31 PM): the Effect list is the ONE pick for the smoke slot. Picking EMP / Snow / ... replaces
   smoke (page, preview and export); None = the slot is off (wizard-smoke 0, nothing ships there). The Smoke step's
   switch is the same on/off: off = None, on = the last effect (Smoke by default). Smoke's own size / opacity / glow /
   colour show only while Smoke is the pick, and are never made unclickable.
   Presets (None / Lightning / Firework) are shelved behind MM_FEATURES.fxPresets (off; ?fxPresets=1 for dev). While off
   the page shows no preset row, never calls pickPresetPng or setParam('fx-preset') except to clear a saved preset. */
// test4d: the default Size is the host's FX_SIZE_DEFAULT (modmaker/webbridge.py), sent as caps.fxSizeDefault; 100 for an older host.
const fxSizeDef=()=>{ const c=(window.MM&&MM.S&&MM.S.caps)||{}; return +c.fxSizeDefault||100; };
if(window.MM) MM.fxSizeDef=fxSizeDef;
'use strict';
(function(){
let M,$,esc, list=null, bud=null, mounted=false, files={png:null,logo:null}, busy=false;
const on=()=>!!(M&&M.S.caps&&M.S.caps.effects===true);
const P=()=>M.S.params||{};
const lay=n=>n+' layer'+(n===1?'':'s');
const NEW={snow:'New',confetti:'New'};
const PRESETS=()=>!!(window.MM_FEATURES&&window.MM_FEATURES.fxPresets===true);   // shelved (Jay 12:31 PM): presets come back later as the FIRST page
let lastFx='smoke', cleared=false;   // Confetti: fixed 5-event form (m8), not yet looked at in game   // Soft snow: the puff-toned-down version Jay asked for, not yet looked at in game
function block(){
  const d=document.createElement('div'); d.className='efx'; d.id='efx';
  const pr=PRESETS();
  d.innerHTML=`<div class="efx-row"><span class="lab2">${pr?'Presets':'Effect'}</span><span class="efx-meter" id="efx-meter" role="status" aria-live="polite"><span class="efx-cells" id="efx-cells" aria-hidden="true"></span><b id="efx-meter-text">Layers</b></span></div>
    ${pr?'<div class="efx-presets" id="efx-presets" role="radiogroup" aria-label="Preset"></div><div class="efx-slots" id="efx-slots" hidden></div>':''}
    <div id="efx-pick">
      <label class="lab2${pr?'':' efx-sr'}" for="efx-select">${pr?'Effect':'Smoke or an effect in its place'}</label>
      <select id="efx-select" class="efx-select" aria-describedby="efx-why"></select>
      <div class="efx-size" id="efx-size-row"><span class="lab2">Size</span><input type="range" id="efx-size" min="50" max="100" step="5" aria-label="Effect size"><b id="efx-size-v">100%</b></div>
      <div class="note efx-tested" id="efx-tested">${M.ic('info',13)}<span>Starts at 100%, the size tested in game; smaller is a best guess.</span></div>
      <div class="note efx-pv" id="efx-pv" hidden>${M.ic('info',13)}<span id="efx-pv-text"></span></div>
    </div>
    <div class="efx-why" id="efx-why" role="status"></div>`;
  return d;
}
function mount(){
  if(mounted||!on()) return;
  const body=$('step-smoke-body'); if(!body) return;
  body.insertBefore(block(), body.firstChild); mounted=true;
  $('efx-select').addEventListener('change',e=>pickEffect(e.target.value));
  const sz=$('efx-size');
  sz.addEventListener('input',()=>{ $('efx-size-v').textContent=sz.value+'%'; });
  sz.addEventListener('change',()=>send('fx-size',+sz.value));
  refresh();
}
async function send(name,value){
  if(busy) return false; busy=true; let ok=false;
  try{
    const r=await M.bridge.setParam(name,value);
    if(r&&r.ok===false){ M.toast(r.error||'That does not fit.','err',4200); }
    else { ok=true; M.S.params[name]=name==='fx-size'?Math.min(100,Math.max(50,+value||fxSizeDef())):value; try{ if(M.preview&&M.preview.dirty) M.preview.dirty(); }catch(e){} }
    if(r&&r.budget) bud=r.budget; else await pull();
  }catch(e){ const d=e&&e.data; if(d&&d.code==='layer_cap'){ M.toast(d.error,'err',4200); if(d.budget) bud=d.budget; else await pull(); } else M.showError(e); }
  busy=false; render(); return ok;
}
const smokeAmt=()=>{ const v=P()['wizard-smoke']; return v==null?(P()['smoke-on']===false?0:100):(+v||0); };   // no wizard amount yet = smoke-on decides
function current(){ const e=P()['fx-effect']||'smoke'; return e==='smoke'&&smokeAmt()<=0?'none':e; }   // test4c: an effect is ON by itself (smoke stays 0)   // what the smoke slot ships
function label(id){ const e=list&&list.effects.find(x=>x.id===id); return e?e.label:(id==='smoke'?'Smoke':id==='none'?'None':id); }
function setSmoke(n){ const S=P(); S['smoke-on']=n>0; M.setParam('wizard-smoke',n,{final:true}); }
/* The one pick for the smoke slot. None turns the slot off (smoke amount 0 too, so the 1.2.3 smoke-off path ships);
   any other pick turns the slot on (smoke amount 100 when it was off) and replaces smoke with that effect. */
async function pickEffect(v){
  v=String(v||'smoke');
  if(v==='none'){ if((P()['fx-effect']||'smoke')!=='none'&&!await send('fx-effect','none')) return false; if(smokeAmt()>0) setSmoke(0); P()['smoke-on']=false; render(); paintStep(); return true; }   // test4c: None = slot empty, smoke OFF too
  if(!await send('fx-effect',v)) return false;
  // test4c: one truth for the slot. Smoke picked = smoke ON; any other effect = smoke OFF (the host set the same).
  lastFx=v; if(v==='smoke'){ if(smokeAmt()<=0) setSmoke(100); } else { const S=P(); S['smoke-on']=false; S['wizard-smoke']=0; if(S['wizard-smoke-big']!=null) S['wizard-smoke-big']=0; }
  render(); paintStep(); return true;
}
// light repaint the Smoke step calls on every render (undo, load, wizard amounts): select value + smoke-control visibility
// smoke controls hide only while another effect holds the slot; when the slot is off they stay (for the smoke you would turn back on)
const slotFx=sh=>sh==='none'?(P()['fx-effect']&&P()['fx-effect']!=='none'?P()['fx-effect']:lastFx):sh;
function sync(){ if(!mounted||!list) return; const sh=current(), sel=$('efx-select'); if(sel&&sel.value!==sh&&[...sel.options].some(o=>o.value===sh)) sel.value=sh;
  if(!document.body.classList.contains('efx-preset-on')) document.body.classList.toggle('efx-not-smoke',slotFx(sh)!=='smoke'); document.body.dataset.fx=sh; }
function toggle(){ return current()==='none'?pickEffect(lastFx&&lastFx!=='none'?lastFx:'smoke'):pickEffect('none'); }
function paintStep(){ if(window.MMStepper&&window.MMStepper.render) try{ window.MMStepper.render(); }catch(e){} }
// the bridge wrappers throw any reply carrying .error (bridgeErr keeps it on e.data): a refused budget is still a budget
async function pull(force){
  if(!force&&bud&&window.MMBuilder&&MMBuilder.holdingBudget&&MMBuilder.holdingBudget()) return;
  if(!going) return ask();
  if(!after) after=going.then(()=>{ after=null; return ask(); });
  return after; }
/* 1.8.9: many changes at once (the builder's first draw: about 45) share the answers. A question that comes while one is on
   its way waits for it, then one new question is asked for all of them, so everyone ends on a count newer than its change. */
let going=null, after=null;
function ask(){ going=(async()=>{
  try{ bud=await M.bridge.getEffectBudget(); }catch(e){ bud=(e&&e.data&&'count' in e.data)?e.data:null; }
  going=null; })(); return going; }
async function refresh(){
  if(!on()) return;
  if(!list){ try{ list=await M.bridge.listEffects(); }catch(e){ list=null; return; } }
  // presets shelved: a design saved with a preset would export it with no control on screen, so clear it once
  if(!PRESETS()&&!cleared){ cleared=true; if((P()['fx-preset']||'none')!=='none') await send('fx-preset','none');
    // an older design with EMP / Snow picked and smoke amount 0: the effect shows ON, so ship it on the tested path (smoke slot on)
    // test4c: an older design with smoke ON plus an effect: the effect holds the slot, smoke is OFF (the host normalised it too)
    const e=P()['fx-effect']||'smoke'; if(e!=='smoke'&&e!=='none'){ const S=P(); S['smoke-on']=false; S['wizard-smoke']=0; } }
  await pull(); render();
}
function presetId(){ if(!PRESETS()) return 'none'; const v=P()['fx-preset']; return v&&v!=='none'?v:'none'; }
function render(){
  if(!mounted||!list) return;
  const pid=presetId(), eff=P()['fx-effect']||'smoke', b=bud||{}, cap=list.cap||7, n=b.count||0;
  // meter
  const cells=$('efx-cells'); cells.innerHTML=''; for(let i=0;i<cap;i++){ const c=document.createElement('i'); if(i<n) c.className='on'; cells.appendChild(c); }
  $('efx-meter-text').textContent=`Layers ${n}/${cap}`; if(list.fileSizeCap) $('efx-meter').title=`Packs stay under ${Math.round(list.fileSizeCap/1048576)} MB (FiveM-safe size). The export log shows the real size.`; $('efx-meter').dataset.full=String(n>=cap);
  // presets (shelved unless MM_FEATURES.fxPresets)
  const pr=$('efx-presets');
  if(pr){ pr.innerHTML='';
  list.presets.forEach(p=>{ const bt=document.createElement('button'); bt.type='button'; bt.className='efx-pr'+(p.id===pid?' sel':''); bt.id='efx-pr-'+p.id;
    bt.setAttribute('role','radio'); bt.setAttribute('aria-checked',String(p.id===pid));
    bt.innerHTML=`<b>${esc(p.label)}</b><small>${p.id==='none'?'Build your own':lay(p.layers)}</small>`;
    bt.addEventListener('click',()=>send('fx-preset',p.id)); pr.appendChild(bt); });
  // preset PNG slots
  const slots=$('efx-slots'), cur=list.presets.find(p=>p.id===pid);
  slots.hidden=pid==='none'; slots.innerHTML='';
  if(cur&&cur.slots){ Object.entries(cur.slots).forEach(([k,s])=>{ const key=s.required?'png':'logo', f=files[key];
      const w=document.createElement('div'); w.className='efx-slot';
      w.innerHTML=`<span class="efx-slot-t"><b>${esc(String(s.label||k).split(' (')[0])}</b><small>${s.required?'Needed':'Optional: uses your name tag when empty'}</small></span>
        ${f?`<img alt="" src="${esc(f.url)}"><span class="efx-fn">${esc(f.name)}</span>`:''}<button type="button" class="btn sm" id="efx-slot-${key}">${f?'Change':'Choose PNG'}</button>`;
      w.querySelector('button').addEventListener('click',()=>pick(key)); slots.appendChild(w); }); }
  // test build: a studied reference's numbers over the preset (headshot_parity.FX_LOOKS), only with the host's parity flag
  const fxl=(((window.MM_HEADSHOT_PARITY||{}).fxLooks||{})[pid]||[]).filter(x=>!x.study);   // study looks are never offered
  if(fxl.length&&document.body.classList.contains('bfx-parity')){ const lk=P()['fx-preset-look']||'none', w=document.createElement('div'); w.className='efx-slot';
    w.innerHTML=`<span class="efx-slot-t"><b>Reference look</b><small>${esc((fxl.find(x=>x.id===lk)||{sub:'The preset as it is'}).sub)}</small></span>
      <select id="efx-look">${[{id:'none',label:'None'}].concat(fxl).map(x=>`<option value="${esc(x.id)}"${x.id===lk?' selected':''}>${esc(x.label)}</option>`).join('')}</select>`;
    w.querySelector('select').addEventListener('change',e=>send('fx-preset-look',e.target.value)); slots.appendChild(w); }
  }
  $('efx-pick').hidden=pid!=='none';
  // effect select: every effect that fits is pickable; the others say how many layers to free
  const shown=current(); if(shown!=='none') lastFx=shown;
  const sel=$('efx-select'), fits=b.fits||{}, others=Math.max(0,n-(shown==='none'?0:(list.effects.find(e=>e.id===eff)||{layers:0}).layers));
  sel.innerHTML=list.effects.map(e=>{ const ok=e.id===shown||e.id==='none'||fits[e.id]!==false, need=others+e.layers-cap;
    const tag=NEW[e.id]?` · ${NEW[e.id]}`:'';
    return `<option value="${esc(e.id)}"${e.id===shown?' selected':''}${ok?'':' disabled'}>${esc(e.label)}${tag} (${lay(e.layers)})${ok?'':` · turn ${need} off first`}</option>`; }).join('');
  const sz=$('efx-size'), v=Math.min(100,Math.max(50,+P()['fx-size']||fxSizeDef())); sz.value=v; $('efx-size-v').textContent=v+'%';
  $('efx-size-row').hidden=$('efx-tested').hidden=(shown==='smoke'||shown==='none');
  const pv=$('efx-pv'); pv.hidden=(shown==='smoke'||shown==='none'); if(!pv.hidden) $('efx-pv-text').textContent=(M&&M.realFx)?`${label(shown)} replaces smoke. The preview plays the game's own ${label(shown)}, as the pack will.`:`${label(shown)} replaces smoke. The preview draws a ${label(shown)} look; the pack uses the game's own effect.`;
  // reason line: what is missing / why something is greyed. Calm text, no popups.
  let why='';
  if(b.ok===false&&b.error) why=b.error;
  else if(pid==='none'&&b.free===0) why=`All ${cap} layers are in use. Turn a layer down to switch another on.`;
  $('efx-why').textContent=why;
  document.body.classList.toggle('efx-preset-on',pid!=='none');
  document.body.classList.toggle('efx-not-smoke',pid==='none'&&slotFx(shown)!=='smoke');
  document.body.dataset.fx=pid==='none'?shown:'preset';
}
async function pick(slot){
  try{ const r=await M.bridge.pickPresetPng(slot); if(r&&r.cancelled) return;
    if(r&&r.ok){ files[slot]=r.file; if(r.budget) bud=r.budget; render(); if(r.hint) M.toast(r.hint,'info',4200); /* 1.7 N1 */ } else if(r&&r.error) M.toast(r.error,'err',4200); }
  catch(e){ M.showError(e); }
}
function init(){ M=window.MM; if(!M) return; $=M.$; esc=M.esc;
  M.hook('init',()=>{ mount(); });
  M.hook('derived',()=>{ if(!mounted) mount(); else if(on()) refresh(); });
}
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init); else init();
// window.MMSmokeSlot: the Smoke step's switch + summary use it (window.MMEffects is also set by effects-grid.js, so it is not reliable)
const API={ refresh, render, sync, pickEffect, toggle, current, label, get ready(){ return mounted&&!!list; }, get budget(){ return bud; } };
window.MMSmokeSlot=API; if(!window.MMEffects||!window.MMEffects.open) window.MMEffects=API;
})();
