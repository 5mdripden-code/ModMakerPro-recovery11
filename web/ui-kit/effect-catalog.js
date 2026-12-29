/* One tile for every effect. Coming soon tiles stay visible and cannot be selected. */
(function(){
'use strict';
const MM=window.MM; if(!MM) return;
const {$,esc}=MM;
function tile(f){
  const soon=f.status!=='live';
  const img=f.preview?`<img src="${esc(f.preview)}" alt="">`:'';
  const desc=f.description?`<span class="fx-desc">${esc(f.description)}</span>`:'';
  return `<button type="button" class="fx-tile${soon?' soon':''}" data-feature="${esc(f.id)}" ${soon?'disabled':''} aria-disabled="${soon}">
    ${img}<span class="fx-name">${esc(f.label)}</span>${desc}<span class="fx-flag">${soon?'Coming soon':'Ready'}</span></button>`;
}
function render(rows){
  const host=$('fx-catalog'); if(!host) return;
  const groups=[];
  rows.forEach(f=>{ let g=groups.find(x=>x.name===f.group); if(!g){ g={name:f.group||'Effects',items:[]}; groups.push(g); } g.items.push(f); });
  host.innerHTML=groups.map(g=>`<h2>${esc(g.name)}</h2><div class="fx-grid">${g.items.map(tile).join('')}</div>`).join('');
}
async function load(){
  try{
    const r=await MM.bridge.listFeatures();
    render((r&&r.features)||[]);
  }catch(e){ /* an older host has no catalog; the editor stays as it is */ }
}
MM.hook('init',load);
document.addEventListener('click',async ev=>{
  const btn=ev.target.closest&&ev.target.closest('#fx-catalog .fx-tile');
  if(!btn||btn.disabled) return;
  try{
    const r=await MM.bridge.selectFeature(btn.getAttribute('data-feature'));
    if(r&&r.ok===false){ MM.showError(r.error||'Coming soon'); return; }
    document.querySelectorAll('#fx-catalog .fx-tile.on').forEach(el=>el.classList.remove('on'));
    btn.classList.add('on');
  }catch(e){ MM.showError(e); }
});
const scroll=document.getElementById('panel-scroll');
if(scroll){
  const box=document.createElement('section');
  box.className='fx-cat'; box.id='fx-catalog'; box.setAttribute('aria-label','Effects');
  const anchor=document.getElementById('tracers-body')||scroll.firstChild;
  scroll.insertBefore(box, anchor);
}
})();
