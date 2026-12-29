/* ModMaker UI kit 1.24.0: Recent designs ("Start from a look", above step 1). Contract FINAL (contract.json recentDesigns):
   listRecentDesigns / loadRecentDesign / deleteRecentDesign / saveRecentDesign + event onRecentDesignsChanged({count}) -> re-list.
   The page saves the current design (saveRecentDesign(null, thumb)) before a preset or recent design replaces unsaved edits, and on beforeunload.
   The host auto-saves on export and skips duplicates. Shows up to 8 rows; a swatch strip when thumb is null; empty state; a confirm before replacing unsaved edits.
   Mount point: MMRecent.mount(container) (stepper.js puts it in the look block). Screen-only state; nothing here is a param. */
'use strict';
(function(){
const SHOW=8; let box=null, items=[], dirty=false, pending=null, busy=false, loadedOnce=false;
const MMx=()=>window.MM, $=id=>document.getElementById(id);
function ago(iso){ const t=Date.parse(iso); if(!t) return ''; const s=Math.max(0,(Date.now()-t)/1000);
  if(s<60) return 'just now'; if(s<3600) return Math.round(s/60)+' min ago'; if(s<86400) return Math.round(s/3600)+' h ago'; if(s<172800) return 'Yesterday';
  return new Date(t).toLocaleDateString(undefined,{day:'numeric',month:'short'}); }
function thumb(){ // small JPEG of the preview as it looks now; null when the preview cannot be read (the host then shows the swatch)
  try{ const st=$('preview-stage'), cv=document.createElement('canvas'); cv.width=160; cv.height=100; const g=cv.getContext('2d');
    const src=[...st.querySelectorAll('canvas')].find(c=>c.width>0&&c.offsetParent!==null)||(($('preview-frame').complete&&$('preview-frame').naturalWidth)?$('preview-frame'):null);
    if(!src) return null; const w=src.width||src.naturalWidth, h=src.height||src.naturalHeight, k=Math.max(160/w,100/h);
    g.fillStyle='#0b0612'; g.fillRect(0,0,160,100); g.drawImage(src,(160-w*k)/2,(100-h*k)/2,w*k,h*k); const u=cv.toDataURL('image/jpeg',0.7); return u.length>200?u:null; }
  catch(e){ return null; } }
const NOT_KEPT="Your current edits couldn't be saved, so nothing was loaded. Check that the disk isn't full, then try again.";
/* The host answers {ok:false, code} without `error` when the file can't be written, and an exception there arrives as null: neither rejects. */
async function keep(...a){ const r=await MMx().bridge.saveRecentDesign(...a); if(!r||r.ok===false) throw new Error((r&&(r.reason||r.code))||'no answer'); dirty=false; return true; }
async function saveNow(opts){ const M=MMx(); if(!M) return;
  const silent=opts&&opts.silent;
  try{
    if(!silent&&window.MMNamePrompt){
      const picked=await MMNamePrompt.ask({purpose:'design',kind:'design',current:(M.S.params&&M.S.params['pack-name'])||'',bridge:M.bridge});
      if(!picked||picked.ok===false) return false;
      if(!picked.skipped)return await keep(picked.name,thumb(),picked.overwrite?'overwrite':'');
    }
    return await keep(null,thumb());
  }catch(e){ console.warn('[ModMaker] saveRecentDesign',e&&e.message); if(!silent) M.toast(NOT_KEPT,'err',6000); return false; } }
async function refresh(){ const M=MMx(); if(!M||!box) return; try{ const r=await M.bridge.listRecentDesigns(); items=(r&&Array.isArray(r.items)?r.items:[]).slice(0,20); }catch(e){ items=[]; console.warn('[ModMaker] listRecentDesigns',e&&e.message); } loadedOnce=true; render(); }
function v2Grid(){ const V=window.MMBuilderV2; return !!(V&&V.on&&V.on()&&!(V.failed&&V.failed())&&box&&box.closest&&box.closest('#bfx-pop-start')); }
function render(){ if(!box) return; const M=MMx(), esc=M.esc, shown=items.slice(0,SHOW);
  const swatch=it=>{ const sw=(Array.isArray(it.swatch)&&it.swatch.length?it.swatch:['#333','#444','#555']).slice(0,3);
    return it.thumb?`<img class="rd-th" src="${esc(it.thumb)}" alt="">`:`<span class="sw3" aria-hidden="true">${sw.map(c=>`<i style="background:${esc(c)}"></i>`).join('')}</span>`; };
  if(v2Grid()){
    const tile=it=>`<button type="button" class="bfx-tile" data-rid="${esc(it.id)}" id="recent-${esc(it.id)}" title="${esc(it.name)}"><span class="bfx-tile-pic">${swatch(it)}</span><b>${esc(it.name)}</b></button>`;
    const list=!loadedOnce?'<div class="bfx-tile-note">Loading…</div>':shown.length?shown.map(tile).join(''):'<div class="bfx-tile-note" id="recent-empty">No recent designs yet.</div>';
    box.innerHTML=list+(pending?`<div class="bfx-tile-note rd-confirm" id="recent-confirm" role="alertdialog" aria-label="Replace your edits?"><span>Load “${esc(pending.name)}”? Your current edits go to Recent designs first.</span><button class="btn sm primary" id="btn-recent-load">Load</button><button class="btn sm ghost" id="btn-recent-cancel">Cancel</button></div>`:'')+'<div class="msg" id="recent-msg" role="status" hidden></div>';
    showMsg(); if(pending){ const b=$('btn-recent-load'); if(b) b.focus({preventScroll:true}); } return; }
  const row=it=>`<div class="rd-w"><button class="rd" data-rid="${esc(it.id)}" id="recent-${esc(it.id)}" title="${esc(it.name)}">${swatch(it)}<span class="rd-t"><b>${esc(it.name)}</b><small>${esc(ago(it.savedAt))}</small></span></button><button class="rd-x" data-del="${esc(it.id)}" aria-label="Remove ${esc(it.name)} from Recent designs" data-tip="Remove">${M.ic('x',11)}</button></div>`;
  const ex=MMx().bridge.kind==='mock'&&items.some(i=>/EXAMPLE/.test(i.name))?'<span class="ex-tag ex">example data</span>':'';
  const list=!loadedOnce?'<div class="rd-empty">Loading…</div>':shown.length?`<div class="rec-row" id="recent-list">${shown.map(row).join('')}</div>`:'<div class="rd-empty" id="recent-empty">No recent designs yet. Your edits are kept here when you load another look, and every export is saved here.</div>';
  box.innerHTML=`<details class="rec-fold"><summary class="rh">Recent designs${ex}${items.length?`<span class="rd-n">${items.length}</span>`:''}</summary>${list}`
   +(pending?`<div class="rd-confirm" id="recent-confirm" role="alertdialog" aria-label="Replace your edits?"><span>Load “${esc(pending.name)}”? Your current edits go to Recent designs first.</span><button class="btn sm primary" id="btn-recent-load">Load</button><button class="btn sm ghost" id="btn-recent-cancel">Cancel</button></div>`:'')
   +'<div class="msg" id="recent-msg" role="status" hidden></div></details>'; showMsg();
  if(pending){ const b=$('btn-recent-load'); if(b) b.focus({preventScroll:true}); } }
const UP=()=>!!(window.MMUiPreview&&MMUiPreview.on());   // UI preview: the current edits are kept under an automatic name, nothing is asked
let msg=''; // one calm line; survives the re-render that follows a failed load, cleared by the next load
function showMsg(){ const M=MMx(); if(M&&msg&&$('recent-msg')) M.lineMsg('recent-msg',msg); }
async function load(id){ const M=MMx(); if(busy) return; busy=true; msg=''; const it=items.find(x=>x.id===id)||{name:'design'};
  try{ if(dirty){ const kept=await saveNow(UP()?{silent:true}:undefined); if(kept===false){ if(UP()) M.toast(NOT_KEPT,'err',6000); busy=false; return; } } const before=M.snapshot(); const r=await M.bridge.loadRecentDesign(id);
    if(!r||r.ok===false||!r.state){ const code=r&&r.code; msg=code==='recent_missing'?'That design is no longer on this PC.':'That design could not be opened.'; await refresh(); showMsg(); return; }
    const st=r.state; if(st.params) M.applyParams(st.params,true,true); if('sign' in st){ M.S.sign=st.sign||null; M.renderSign(); }
    if(st.preview&&st.preview.gap!=null&&window.ui&&window.ui.setGap) window.ui.setGap(st.preview.gap);
    M.pushHistory({kind:'all',prev:before,opened:r.undoId}); dirty=false; if(r.note) M.toast(r.note,'',4200); /* 1.2.5 test1e: hidden effect -> None */ else M.toast(`Loaded “${it.name}”`,'ok'); M.fire('designLoaded',{recentId:id,name:it.name});
  }catch(e){ M.showError(e); } finally{ busy=false; } }
function onClick(e){ const M=MMx(); const del=e.target.closest('[data-del]');
  if(del){ e.stopPropagation(); const id=del.dataset.del; M.bridge.deleteRecentDesign(id).then(()=>{ items=items.filter(x=>x.id!==id); render(); refresh(); }).catch(M.showError); return; }
  if(e.target.closest('#btn-recent-cancel')){ pending=null; render(); return; }
  if(e.target.closest('#btn-recent-load')){ const p=pending; pending=null; render(); if(p) load(p.id); return; }
  const r=e.target.closest('[data-rid]'); if(!r) return; const it=items.find(x=>x.id===r.dataset.rid); if(!it) return;
  if(dirty&&!UP()){ pending=it; render(); return; }
  const pop=$('bfx-pop-start'); if(!UP()&&pop&&box.closest('#bfx-pop-start')){ pop.hidden=true; pop.dataset.open='0'; const b=$('bfx-start'); if(b) b.setAttribute('aria-expanded','false'); }
  load(it.id); }
const api=window.MMRecent={
  mount(el){ box=el; box.classList.add('rec'); box.id=box.id||'recent-designs'; box.addEventListener('click',onClick); box.addEventListener('keydown',e=>{ if(e.key==='Escape'&&pending){ e.stopPropagation(); pending=null; render(); } }); render(); refresh(); },
  refresh, saveNow, get items(){ return items.slice(); }, get dirty(){ return dirty; }, set dirty(v){ dirty=!!v; }, get pending(){ return pending; }, thumb, NOT_KEPT };
function init(){ const M=MMx(); if(!M) return;
  M.hook('edit',()=>{ dirty=true; });
  M.hook('designLoaded',()=>{ dirty=false; }); M.hook('exportDone',()=>{ dirty=false; setTimeout(refresh,50); }); M.hook('presetSaved',()=>{ dirty=false; });
  M.beforeReplace=async()=>{ if(dirty){ const kept=await saveNow(); if(kept===false) return false; } }; // app.js loadPreset: unsaved edits go to Recent designs first (no confirm: nothing is lost)
  M.hook('init',()=>{ M.bridge.onRecentDesignsChanged=()=>refresh(); });
  window.addEventListener('beforeunload',()=>{ if(dirty) try{ M.bridge.saveRecentDesign(null,thumb()); }catch(e){} }); }
if(window.MM) init(); else document.addEventListener('DOMContentLoaded',init);
})();
