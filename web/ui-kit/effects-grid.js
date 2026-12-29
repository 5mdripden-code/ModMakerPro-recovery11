/* particles-save-defaults-20261024 (MOCKUP): "All effects" grid. One tile for EVERY effect. State comes from bridge.getFeatureStates()
   ({id:'live'|'soon'}), never hard-coded. Live tiles are buttons that open the effect; soon tiles are plain divs with aria-disabled="true",
   no tabindex, no click handler and no export path (the host also refuses export for a soon id). Unknown / missing id = soon (safe). */
'use strict';
(function(){
const TILES=[
 {id:'bloodfx',name:'Blood FX',ic:'drop',desc:'Blood, smoke, particles and logo'},
 {id:'tracers',name:'Tracers',ic:'tracer',desc:'Bullet tracer colour and size'},
 {id:'particles',name:'Particles',ic:'sparks',desc:'What flies off on hits and kills',subs:[['particles.confetti','Confetti'],['particles.glitter','Glitter'],['particles.money','Money'],['particles.custom-png','Custom PNG'],['particles.bubbles','Bubbles'],['particles.snowflakes','Snowflakes'],['particles.float','Float'],['particles.shimmer-packs','Shimmer packs']]},
 {id:'sky',name:'Sky',ic:'sun',desc:'Change the sky',subs:[['sky.quick','Quick sky (PNG, colour, logo)'],['sky.black-galaxy','Black galaxy sky','assets/sky-galaxy-night-thumb-256.png','Galaxy night'],['sky.presets','Sky presets']]},
 {id:'killfx',name:'Kill FX',ic:'target',desc:'Screen flash on a kill'},
 {id:'sound',name:'Sound pack',ic:'sound',desc:'Swap game sounds'},
 {id:'trees',name:'Trees',ic:'tree',desc:'Trees and plants'}];
const XIC={sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
 sound:'<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/>',
 road:'<path d="M8 3L4 21M16 3l4 18M12 4v3M12 10.5v3M12 17v3"/>',
 tree:'<path d="M12 3l-6 8h3l-4 6h14l-4-6h3z"/><path d="M12 17v4"/>'};
let M,$,FS={};
const icon=(k,s)=>XIC[k]?`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${XIC[k]}</svg>`:M.ic(k,s);
function liveText(id){ const p=M.S.params, V=window.MMParticlesV2;
  if(id==='bloodfx') return M.S.bloodFxOff?'Live · turned off':'Live · on';
  if(id==='particles'){ const s=V&&V.state(); const t=s&&V.TYPES.find(x=>x.id===s.type); const pr=s&&V.PRESETS.find(x=>x.id===s.preset); return 'Live · '+(pr?pr.name:t?t.name:'Confetti'); }
  if(id==='sky') return 'Live · Sky & Graphics pack (beta)'; return 'Live'; }
function render(){ const g=$('eg-grid'); g.innerHTML=TILES.map(t=>{ const ok=FS[t.id]==='live';
  const subs=(t.subs||[]).map(([k,n,th,thn])=>{ const on=FS[k]==='live'; return `<span role="listitem" class="eg-sub${on?'':' soon'}${th?' has-th':''}"${on?'':' aria-disabled="true"'}>${th?`<img class="eg-th" src="${th}" srcset="${th} 256w, ${th.replace('-256','')} 512w" sizes="64px" width="64" height="36" alt=""><span class="eg-thx">`:''}${M.esc(n)}${thn?`<em class="eg-thn">Preset: ${M.esc(thn)}</em>`:''}${on?'':' <span class="pt-tag">Soon</span>'}${th?'</span>':''}</span>`; }).join('');
  const inner=`<span class="eg-ic">${icon(t.ic,20)}</span><span class="eg-t"><b>${t.name}</b><small>${t.desc}</small></span><span class="eg-st ${ok?'live':'soon'}">${ok?M.esc(liveText(t.id)):'Coming soon'}</span>${subs?`<span class="eg-subs" role="list" aria-label="${t.name} parts">${subs}</span>`:''}`;
  return ok?`<button class="eg-tile" id="eg-${t.id}" data-eg="${t.id}">${inner}</button>`:`<div class="eg-tile soon" id="eg-${t.id}" aria-disabled="true">${inner}</div>`; }).join(''); }
function openGrid(){ render(); $('eg-scrim').hidden=false; $('dlg-effects').hidden=false; const f=$('eg-grid').querySelector('button'); f&&f.focus(); }
function closeGrid(){ $('eg-scrim').hidden=true; $('dlg-effects').hidden=true; $('btn-all-effects').focus(); }
function go(id){ if(FS[id]!=='live') return; closeGrid(); if(id!=='sky'){ const fx=$('mode-fx'); if(fx&&fx.getAttribute('aria-selected')!=='true') fx.click(); }
  if(id==='bloodfx'){ $('modtab-bloodfx').click(); }
  else if(id==='tracers'){ $('modtab-tracers').click(); }
  else if(id==='particles'){ $('modtab-bloodfx').click(); window.MMStepper&&window.MMStepper.open('sparks'); }
  else if(id==='sky'){ const tab=$('modtab-sky'); if(tab) tab.click(); }
  else if(id==='trees'){ const tab=$('modtab-trees'); if(tab) tab.click(); }
  else if(id==='sound'){ const tab=$('modtab-sound'); if(tab) tab.click(); } }
async function init(){ M=window.MM; $=M.$;
  try{ FS=await M.bridge.getFeatureStates()||{}; }catch(e){ FS={}; }
  const d=document.createElement('div'); d.innerHTML=`<div class="scrim" id="eg-scrim" hidden></div>
   <section class="pop eg" id="dlg-effects" role="dialog" aria-modal="true" aria-labelledby="eg-title" hidden>
    <div class="eg-h"><div><div class="eyebrow">ModMaker Pro</div><div class="eg-title" id="eg-title">All effects</div></div><span class="ex">example states</span><button class="rb" id="eg-close" aria-label="Close"><i data-ic="x" data-w="2" data-s="16"></i></button></div>
    <div class="eg-grid" id="eg-grid"></div>
    <div class="note"><i data-ic="info" data-s="13"></i><span>Coming soon effects can’t be picked or exported yet.</span></div></section>`;
  [...d.children].forEach(c=>document.body.appendChild(c)); M.injectIcons(document.getElementById('dlg-effects'));
  $('btn-all-effects').addEventListener('click',openGrid); $('eg-close').addEventListener('click',closeGrid); $('eg-scrim').addEventListener('click',closeGrid);
  $('eg-grid').addEventListener('click',e=>{ const b=e.target.closest('button[data-eg]'); if(b) go(b.dataset.eg); });
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&!$('dlg-effects').hidden){ e.stopPropagation(); closeGrid(); } },true);
  window.MMEffects={open:openGrid,close:closeGrid,states:()=>FS}; }
const wait=()=>{ if(window.MM&&document.body.dataset.ready==='1') init(); else setTimeout(wait,60); }; wait();
})();
