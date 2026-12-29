/* ModMaker Pro UI kit: config Share / Import (.mmconfig). Jay approved 2026-10-22 11:40 PM PT (via manager). Host side: Cursor PR #13.
   UI only. Every piece is hidden unless getAppState().caps.configShare === true (Jay: controls that don't work are hidden).
   Calls (names fixed by PR #13; contract-delta-config.json):
     exportConfig({name, includeImages}) -> {ok, file?, path?, warnings?:[string]} | {ok:false, code:'cancelled'} | {ok:false, error, code?}
     importConfig()                      -> {ok, name?, warnings?:[string]}      | {ok:false, code:'cancelled'} | {ok:false, error, code?}
     importConfig({name, dataUrl})       -> same; ONLY sent for a dropped file and only when caps.configDrop === true (kit proposal; see HANDOFF-CONFIG-SHARE.md)
   Event: onConfigImported({name?, warnings?}) -> the page re-reads the whole design from the host (getAppState + getParams) and re-renders every control.
   Placement: header, in the slot Presets + Save left (features.js presets:false). Hidden on the Sky tab. Prefix cfg-. */
'use strict';
(function(){
const DROP_MAX=64*1024*1024; // page pre-check only (kit proposal); the host enforces its own limit
const EXT=/\.mmconfig$/i;
let M, $, dlg=null, scrim=null, lastFocus=null, busy=false, toastT=null;
const on=()=>!!(M&&M.S.caps&&M.S.caps.configShare===true);
const dropOn=()=>on()&&M.S.caps.configDrop===true;
const esc=s=>M.esc(String(s==null?'':s));

/* ---------- header buttons (built hidden; shown only with caps.configShare) */
function build(){
  if($('cfg-btns')) return;
  const help=$('btn-help'); if(!help) return;
  const box=document.createElement('span'); box.className='cfg-btns'; box.id='cfg-btns'; box.hidden=true;
  box.innerHTML=`<button class="ib outline" id="btn-cfg-share" aria-haspopup="dialog" aria-label="Share design" data-tip="Save this design as a .mmconfig file to share">${M.ic('upload',16)}<span class="cfg-l">Share</span></button>`
    +`<button class="ib outline" id="btn-cfg-import" aria-label="Import design" data-tip="Open a .mmconfig file · or drop one on the window">${M.ic('download',16)}<span class="cfg-l">Import</span></button>`;
  help.parentNode.insertBefore(box,help);
  $('btn-cfg-share').addEventListener('click',openShare);
  $('btn-cfg-import').addEventListener('click',()=>runImport());
  const hint=document.createElement('div'); hint.className='cfg-drop'; hint.id='cfg-drop-hint'; hint.hidden=true; hint.setAttribute('aria-hidden','true');
  hint.innerHTML=`${M.ic('download',16)}<span>Drop a <b>.mmconfig</b> file to import a design</span>`;
  const t=document.createElement('div'); t.className='cfg-toast'; t.id='cfg-toast'; t.hidden=true;
  const app=$('app')||document.body; app.appendChild(hint); app.appendChild(t);
  sync();
}
function sync(){ const b=$('cfg-btns'); if(!b) return; b.hidden=!on(); document.body.classList.toggle('cfg-on',on()); if(!on()){ closeShare(); hideHint(); } }

/* ---------- Share dialog */
function designName(){ const s=window.MMStepper&&window.MMStepper.state; const n=(s&&s.lookName)||((M.S.params['pack-name']||'').trim())||'My design'; return String(n).slice(0,40); }
function openShare(){
  if(!on()||busy) return; closeShare(); lastFocus=document.activeElement;
  scrim=document.createElement('div'); scrim.className='scrim cfg-scrim'; scrim.id='cfg-scrim'; scrim.addEventListener('pointerdown',e=>{ e.preventDefault(); closeShare(); });
  dlg=document.createElement('div'); dlg.className='pop cfg-dlg'; dlg.id='dlg-cfg-share'; dlg.setAttribute('role','dialog'); dlg.setAttribute('aria-modal','true'); dlg.setAttribute('aria-labelledby','cfg-title'); dlg.setAttribute('aria-describedby','cfg-sub');
  dlg.innerHTML=`<div class="cfg-h"><span class="cfg-ic">${M.ic('upload',18)}</span><div><div class="cfg-t" id="cfg-title">Share this design</div><div class="cfg-s" id="cfg-sub">Saves a .mmconfig file. Anyone with ModMaker Pro can import it.</div></div></div>`
   +`<label class="cfg-f" for="cfg-name"><span>Name</span><input class="cw-in" id="cfg-name" maxlength="40" spellcheck="false" autocomplete="off"></label>`
   +`<div class="cfg-err" id="cfg-name-err" role="alert" hidden>Give it a name.</div>`
   +`<label class="cfg-c" for="cfg-images"><input type="checkbox" id="cfg-images"><span class="cfg-box" aria-hidden="true">${M.ic('check',12,3)}</span><span><b>Include my images</b><small>Your logo and PNGs go in the file. Off: settings only.</small></span></label>`
   +`<div class="cfg-a"><button class="btn sm" id="btn-cfg-cancel">Cancel</button><button class="btn sm primary" id="btn-cfg-go">${M.ic('upload',15)}Share</button></div>`;
  ($('app')||document.body).appendChild(scrim); ($('app')||document.body).appendChild(dlg);
  const nm=$('cfg-name'); nm.value=designName(); $('cfg-images').checked=false; // OFF by default, every time
  nm.addEventListener('input',()=>{ const ok=!!nm.value.trim(); $('btn-cfg-go').disabled=!ok; nm.classList.toggle('invalid',!ok); $('cfg-name-err').hidden=ok; });
  nm.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); share(); } });
  $('btn-cfg-cancel').addEventListener('click',closeShare); $('btn-cfg-go').addEventListener('click',share);
  dlg.addEventListener('keydown',trap);
  nm.focus(); nm.select();
}
function focusables(){ return dlg?[...dlg.querySelectorAll('input,button,[tabindex]:not([tabindex="-1"])')].filter(e=>!e.disabled&&!e.hidden&&e.offsetParent!==null):[]; }
function trap(e){
  if(e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); closeShare(); return; }
  if(e.key!=='Tab') return; const f=focusables(); if(!f.length) return; const a=f[0], z=f[f.length-1];
  if(e.shiftKey&&(document.activeElement===a||!dlg.contains(document.activeElement))){ e.preventDefault(); z.focus(); }
  else if(!e.shiftKey&&(document.activeElement===z||!dlg.contains(document.activeElement))){ e.preventDefault(); a.focus(); }
}
function closeShare(){ if(!dlg) return; dlg.remove(); if(scrim) scrim.remove(); dlg=null; scrim=null;
  const back=lastFocus&&document.contains(lastFocus)?lastFocus:$('btn-cfg-share'); lastFocus=null; if(back&&back.focus) back.focus({preventScroll:true}); }
// The size lines are said here: M.friendly turns every "too big" into the logo's 8 MB / 4096 px, which is not the limit of a shared design.
const SHARE_BIG='Your pictures are too big to share: 1 MB each, 3 MB together. Turn off Include my images to share the settings only.';
const OPEN_BIG={too_large:'That file is over 4 MB, the most a shared design can be.',image_too_large:'The pictures in that file are too big to open.'};
const why=(e,big)=>big||M.friendly(e);
const cancelled=r=>!!(r&&(r.cancelled||r.code==='cancelled'));
async function share(){
  if(!dlg||busy) return; const name=$('cfg-name').value.trim(); if(!name){ $('cfg-name-err').hidden=false; $('cfg-name').classList.add('invalid'); $('cfg-name').focus(); return; }
  const includeImages=$('cfg-images').checked===true; busy=true; $('btn-cfg-go').disabled=true;
  try{ const r=await M.bridge.exportConfig({name,includeImages}); busy=false;
    if(cancelled(r)){ if(dlg) $('btn-cfg-go').disabled=false; return; } // the user closed the host's save dialog: stay in ours
    if(!r||r.ok===false){ throw Object.assign(new Error((r&&r.error)||'The file was not saved. Try again.'),{code:r&&r.code}); } // null = an exception in the host
    closeShare(); const file=(r&&(r.file||(r.path&&String(r.path).split(/[\\/]/).pop())))||name+'.mmconfig';
    show({kind:'ok',title:`Saved ${file}`,sub:'Send this file to share your design.',warnings:r&&r.warnings,path:r&&r.path});
  }catch(e){ busy=false; if(dlg) $('btn-cfg-go').disabled=false; show({kind:'err',title:"Couldn't share this design",sub:why(e,/^(image_)?too_large$/.test((e&&e.code)||'')&&SHARE_BIG)}); }
}

/* ---------- Import (button + drop) */
// One refresh per import: the host may emit onConfigImported before or after importConfig returns (PR #13 order not fixed).
// While an import the page asked for is in flight (and for 2 s after), the event refreshes at most once and never toasts; the call result toasts.
let pend=null; // {refreshed, doneAt}
const mine=()=>!!pend&&(!pend.doneAt||Date.now()-pend.doneAt<2000);
async function runImport(drop){
  if(!on()||busy) return; busy=true;
  try{ if(M.beforeReplace&&(await M.beforeReplace())===false) return; // recent-ui.js: unsaved edits go to Recent designs first
    pend={refreshed:false,doneAt:0};
    const r=drop?await M.bridge.importConfig({name:drop.name,dataUrl:drop.dataUrl}):await M.bridge.importConfig();
    if(cancelled(r)){ pend=null; return; }
    if(!r||r.ok===false) throw Object.assign(new Error((r&&r.error)||'Nothing was changed. Try again.'),{code:r&&r.code});
    const name=(r&&r.name)||(drop&&drop.name.replace(EXT,''))||'design';
    if(!pend.refreshed){ pend.refreshed=true; await refreshDesign({name,warnings:r&&r.warnings,undoId:r&&r.undoId}); }
    pend.doneAt=Date.now();
    show({kind:'ok',title:`Imported “${name}”`,sub:subFor(r&&r.warnings),warnings:r&&r.warnings});
  }catch(e){ pend=null; show({kind:'err',title:"Couldn't import that file",sub:why(e,OPEN_BIG[e&&e.code])}); }
  finally{ busy=false; }
}
// onConfigImported / any import: re-read EVERYTHING from the host so every control shows the imported state.
async function refreshDesign(info){ info=info||{};
  const before=M.snapshot(); const st=await M.bridge.getAppState()||{}; const p=await M.bridge.getParams()||{};
  M.applyParams(p,true,true);
  if('sign' in st){ M.S.sign=st.sign||null; M.renderSign(); }
  if('bloodFxOff' in st){ M.S.bloodFxOff=!!st.bloodFxOff; if(M.toggles&&M.toggles['bloodfx-off']) M.toggles['bloodfx-off'].set(M.S.bloodFxOff); }
  if(typeof M.setExports==='function'&&st.exports&&typeof st.exports==='object'){ M.setExports(st.exports); M.S.exportsKnown=true; }
  if(Array.isArray(st.recentColours)) M.S.recent=st.recentColours.slice(0,8);
  if(typeof M.renderExportNote==='function') M.renderExportNote();
  M.pushHistory({kind:'all',prev:before,opened:info.undoId});
  M.fire('designLoaded',{name:info.name||'Imported design',imported:true});
  M.fire('configImported',{name:info.name||null,warnings:info.warnings||[],state:st});
  if(M.preview&&M.preview.dirty) M.preview.dirty();
  document.body.dataset.cfgRefresh=String((+document.body.dataset.cfgRefresh||0)+1); // QA: counts full refreshes
}
const subFor=w=>Array.isArray(w)&&w.length?'Imported with a few changes. Check them below.':'Every setting now matches the file.';
async function onEvent(info){ info=info||{};
  if(info.ok===false){ if(!mine()) show({kind:'err',title:"Couldn't import that file",sub:OPEN_BIG[info.code]||'Nothing was changed.'}); return; } // refused: the design on screen did not change
  if(mine()){ if(pend.refreshed) return; pend.refreshed=true; try{ await refreshDesign(info); }catch(e){ M.showError(e); } return; }
  try{ await refreshDesign(info); }catch(e){ M.showError(e); return; }
  show({kind:'ok',title:`Imported “${info.name||'design'}”`,sub:subFor(info.warnings),warnings:info.warnings}); // e.g. a .mmconfig opened from Explorer
}

/* drops: the kit reads dropped files in the page and sends name + data URL (same as loadSignData / loadSpriteData; the browser
   never exposes a local path). A .mmconfig drop is taken here, in the window capture phase, before app.js's logo / PNG zones. */
const fileDrag=e=>[...((e.dataTransfer&&e.dataTransfer.types)||[])].includes('Files');
const allImages=e=>{ const it=[...((e.dataTransfer&&e.dataTransfer.items)||[])]; return it.length>0&&it.every(i=>/^image\//.test(i.type||'')); };
const overZone=e=>{ const t=e.target&&e.target.closest?e.target:null; return !!(t&&t.closest('#sec-sprites,#sign-src-upload,.xs-drop,[data-lp-box],[data-uip-drop],#txl-modal')); };
function showHint(){ const h=$('cfg-drop-hint'); if(h) h.hidden=false; }
function hideHint(){ const h=$('cfg-drop-hint'); if(h) h.hidden=true; }
let hintT=null;
function bindDrops(){
  window.addEventListener('dragover',e=>{ if(!dropOn()||!fileDrag(e)) return; if(allImages(e)||overZone(e)||document.body.classList.contains('app-sky')) hideHint(); else showHint(); clearTimeout(hintT); hintT=setTimeout(hideHint,400); },true);
  window.addEventListener('dragleave',e=>{ if(!e.relatedTarget) hideHint(); },true);
  window.addEventListener('drop',e=>{ hideHint(); if(!dropOn()) return; const f=[...((e.dataTransfer&&e.dataTransfer.files)||[])].find(x=>EXT.test(x.name)); if(!f) return;
    e.preventDefault(); e.stopPropagation();
    if(f.size>DROP_MAX){ show({kind:'err',title:"Couldn't import that file",sub:'That file is too big.'}); return; }
    const rd=new FileReader(); rd.onload=()=>runImport({name:f.name,dataUrl:rd.result}); rd.onerror=()=>show({kind:'err',title:"Couldn't import that file",sub:"That file couldn't be read."}); rd.readAsDataURL(f); },true);
}

/* ---------- toast: success / error, with the host's warnings as a list (stays until closed when there are warnings) */
function show(o){
  const t=$('cfg-toast'); if(!t) return; clearTimeout(toastT);
  const w=(Array.isArray(o.warnings)?o.warnings:[]).map(x=>typeof x==='string'?x:(x&&(x.message||x.text))||'').filter(Boolean);
  const err=o.kind==='err', sticky=w.length>0;
  t.className='cfg-toast'+(err?' err':'')+(w.length?' warn':''); t.setAttribute('role',err?'alert':'status'); t.setAttribute('aria-live',err?'assertive':'polite');
  t.innerHTML=`<div class="cfg-tr"><i class="cfg-ti">${M.ic(err?'x':w.length?'alert':'check',13,2.6)}</i><div class="cfg-tt"><b id="cfg-toast-title">${esc(o.title)}</b>${o.sub?`<span id="cfg-toast-sub">${esc(o.sub)}</span>`:''}</div>`
   +`<button class="ib icon cfg-tx" id="btn-cfg-toast-x" aria-label="Close message">${M.ic('x',13)}</button></div>`
   +(w.length?`<div class="cfg-wh" id="cfg-warn-head">${w.length===1?'1 thing to check':w.length+' things to check'}</div><ul class="cfg-wl" id="cfg-warnings" aria-labelledby="cfg-warn-head">${w.slice(0,8).map(x=>`<li>${esc(x)}</li>`).join('')}${w.length>8?`<li class="more">+${w.length-8} more</li>`:''}</ul>`:'');
  t.hidden=false; t.dataset.kind=err?'err':w.length?'warn':'ok';
  $('btn-cfg-toast-x').addEventListener('click',hideToast);
  if(!sticky) toastT=setTimeout(hideToast,err?6000:3200);
}
function hideToast(){ const t=$('cfg-toast'); if(t){ t.hidden=true; t.innerHTML=''; delete t.dataset.kind; } clearTimeout(toastT); }

window.MMConfig={ openShare, closeShare, runImport, refreshDesign, show, hideToast, get open(){ return !!dlg; }, on, dropOn };
function init(){ M=window.MM; if(!M) return; $=M.$;
  M.hook('init',()=>{ build(); M.bridge.onConfigImported=onEvent; });
  M.hook('derived',()=>sync()); // ui.setCaps -> renderAllDerived -> derived
  M.hook('wire',()=>{ M.bridge.onConfigImported=onEvent; });
  bindDrops();
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&!dlg){ const t=$('cfg-toast'); if(t&&!t.hidden&&t.contains(document.activeElement)){ e.stopPropagation(); hideToast(); } } },true);
}
if(window.MM) init(); else document.addEventListener('DOMContentLoaded',init);
})();
