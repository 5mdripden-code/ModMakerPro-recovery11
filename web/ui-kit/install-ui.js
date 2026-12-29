/* ModMaker UI kit: Install to FiveM step (contract 1.15; names/shapes/codes from coding-contracts/install-contract.md).
   Opens right after a successful export (button in the export dialog). Gated on caps.fivemInstall; without it the legacy
   "Install in 3 steps" + installToFiveM stay as they were. Calm, 3-second readable: one path, one list, one button.
   Nothing is deleted silently: known/ModMaker packs are replaced (after a verified backup); unknown .rpf files are unchecked
   checkboxes -> installPack({alsoReplace:[names]}). Undo / Restore original here and later from the pack menu. */
(function(){
'use strict';
const MM=window.MM; if(!MM) return;
const {S,$,esc,lineMsg}=MM;
const CODE_MSG={ // calm one-liners per error code (host message is the fallback)
  fivem_running:'Close FiveM first, then press Retry.',
  // 1.7.5 (Q3): the running-program list could not be read, so the host stopped instead of going ahead
  process_check_failed:"ModMaker couldn't check whether FiveM is running, so nothing was changed. Close FiveM if it's open, then press Retry.",
  fivem_not_found:"Couldn't find FiveM. Pick its folder.",
  no_pack:'Export a pack first.',
  install_failed:"The copy didn't finish. Everything was put back.",
  nothing_to_undo:'Nothing to undo.',
  not_latest:'Only the newest install can be undone. Use Restore original instead.',
  verify_failed:"The restore check didn't pass, so nothing was changed. Your backup is safe." };
const ST={phase:'idle',info:null,state:null,also:new Set(),replaceDat:true,last:null};
function wantDat(){ const k=S.exportKind; if(k&&k.includeDat===false) return false; const pl=ST.state&&ST.state.plan; if(pl&&pl.replaceDat===false) return false; return true; }
function installNote(){ const pl=ST.state&&ST.state.plan; if(pl&&pl.note) return pl.note; const k=S.exportKind; return (k&&k.installNote)||''; }
const fmtMB=b=>b>=1048576?(b/1048576).toFixed(b>=10485760?0:1)+' MB':Math.max(1,Math.round(b/1024))+' KB';
const on=()=>!!(S.caps&&S.caps.fivemInstall);
const ck=c=>`<span class="ck${c?' on':''}">${c?MM.ic('check',11,3):''}</span>`;

async function refresh(){ try{ ST.state=await MM.bridge.getInstallState(); ST.info=ST.state.fivem||await MM.bridge.detectFivem(); }catch(e){ lineMsg('inst-msg',MM.friendly(e)); } render(); renderPackMenu(); }
function msg(code,host,running){ let t=CODE_MSG[code]||host||''; if(code==='fivem_running'&&running&&running.length) t+=' (running: '+running.join(', ')+')';
  lineMsg('inst-msg',t); $('btn-inst-retry').hidden=!(code==='fivem_running'||code==='process_check_failed'||code==='install_failed'); $('btn-inst-pick').hidden=code!=='fivem_not_found';
  if(code&&five()){ lineMsg('inst-msg',MM191.why({code})); $('btn-inst-retry').hidden=$('btn-inst-pick').hidden=false; } }
const five=()=>!!(window.MM191&&MM191.on('firstFive'));   // 1.9.1
/* 1.9.1: the build window or the result window is open and shows the reason in its own box, so no toast beside it */
const boxed=()=>{ const x=$('dlg-xr'); return five()&&(document.body.classList.contains('bp-open')||!!(x&&x.getClientRects().length)); };
function render(){ const f=ST.info||{}, s=ST.state||{}, ph=ST.phase, mods=s.mods||[];
  $('inst-path').textContent=f.found?(f.modsDir||f.appDir||''):'FiveM folder not found'; $('inst-path').title=f.modsDir||'';
  $('btn-inst-change').textContent=f.found?'Change':'Pick folder';
  const busy=ph==='installing'||ph==='undoing', done=ph==='done'||ph==='undone';
  if(ph==='idle'||ph==='error'){
    if(!f.found) msg('fivem_not_found',f.message);
    else if((f.running||[]).length) msg('fivem_running',f.message,f.running);
    else if(f.runningUnknown) msg('process_check_failed',f.message);
    else if(ph!=='error') msg(null);
  }
  const rep=mods.filter(m=>m.kind!=='unknown'), unk=mods.filter(m=>m.kind==='unknown'), dat=wantDat(), note=installNote();
  if(!dat) ST.replaceDat=false;
  const combine=$('inst-combine'); if(combine){ combine.hidden=!note; combine.textContent=note||''; }
  $('inst-list').hidden=busy||done||!f.found;
  $('inst-list').innerHTML=(rep.length?`<div class="ih">Old packs that will be replaced</div>`+rep.map(m=>`<div class="ir">${ck(true)}<code>${esc(m.name)}</code><small>${m.kind==='modmaker'?'made with ModMaker':'blood FX pack'} · ${fmtMB(m.bytes||0)}</small></div>`).join(''):`<div class="ih">No old effect packs found</div>`)
    +(dat?`<label data-dat>${ck(ST.replaceDat)}<code>bloodfx.dat</code><small>blood colour · swapped</small></label>`:'')
    +(unk.length?`<div class="ih">Other files in your mods folder · kept unless you tick them</div>`+unk.map(m=>`<label data-also="${esc(m.name)}"><input type="checkbox" ${ST.also.has(m.name)?'checked':''} aria-label="Also replace ${esc(m.name)}">${ck(ST.also.has(m.name))}<code>${esc(m.name)}</code><small>not made by ModMaker · ${fmtMB(m.bytes||0)}</small></label>`).join(''):'');
  $('inst-prog').hidden=!busy; $('inst-done').hidden=!done;
  $('btn-inst-go').hidden=done; $('btn-inst-go').disabled=busy||!f.found||!f.canInstall;
  $('btn-inst-go').innerHTML=busy?'Installing…':MM.ic('download',15)+'Install';
  const backs=$('inst-backs'); if(backs){ const rows=(s.installs||[]).filter(i=>!i.undone);
    backs.hidden=!rows.length||busy; backs.innerHTML=rows.length?`<div class="ih">Backups</div>`+rows.map(i=>`<div class="ir"><code>${esc(i.time||i.id)}</code><small>${i.thisSession?'this session':'earlier'}</small><button class="link" data-undo-id="${esc(i.id)}">Restore this</button></div>`).join(''):''; }
  $('btn-inst-cancel').textContent=done?'Done':'Cancel'; $('btn-inst-cancel').classList.toggle('primary',done); $('btn-inst-cancel').disabled=busy;
  $('btn-inst-change').disabled=busy;
  $('btn-inst-undo').hidden=!(ph==='done'&&s.canUndo); $('btn-inst-restore').hidden=!(done&&s.canRestoreOriginal);
  $('inst-title').textContent=ph==='undone'?'Restored':'Install to FiveM';
}
async function open(){ ST.phase='idle'; ST.also.clear(); ST.replaceDat=true; lineMsg('inst-msg',''); MM.closeDialog();
  $('lic-scrim').hidden=false; $('dlg-install').hidden=false; await refresh(); }
function close(){ if(ST.phase==='installing'||ST.phase==='undoing') return; $('dlg-install').hidden=true; $('lic-scrim').hidden=true; }
async function install(){ if(ST.phase==='installing'||ST.phase==='undoing') return; ST.again=install; ST.phase='installing'; lineMsg('inst-msg',''); $('btn-inst-retry').hidden=true; setProg(0,'Starting…'); render();
  try{ const r=await MM.bridge.installPack({alsoReplace:[...ST.also],replaceDat:ST.replaceDat}); if(r&&r.ignored) return; if(r&&r.ok===false){ ST.phase='error'; const F=window.MMFail; if(F&&F.owns(r)&&F.route(r,{kind:'install',retry:()=>{ ST.phase='idle'; install(); }})){ render(); return; } msg(r.code,r.error); render(); } }
  catch(e){ ST.phase='error'; const d=Object.assign({ok:false,code:e&&e.code,error:e&&e.message},(e&&e.data)||{}), F=window.MMFail;
    if(F&&F.owns(d)&&F.route(d,{kind:'install',retry:()=>{ ST.phase='idle'; install(); }})){ render(); return; } msg(e.code,e.message); render(); } }
async function undo(id){ const wasOpen=!$('dlg-install').hidden; ST.again=()=>undo(id); ST.phase='undoing'; setProg(10,'Putting your original files back…'); if(wasOpen) render();
  try{ await MM.bridge.undoInstall(id); }catch(e){ ST.phase='error'; msg(e.code,e.message); render(); } }
function setProg(p,m){ $('inst-bar').style.setProperty('--p',p+'%'); $('inst-stage').textContent=m||''; }
function onProgress(p){ if(!p) return; if(MM.jobFromInstall) MM.jobFromInstall(p); if(p.stage==='failed') return; setProg(p.pct||0,p.message||''); }
// split export: the pack Undo puts back (onInstallDone.replaced), named in Done / Undo
function putBackName(r){ const rp=((r&&r.replaced)||[]).filter(n=>/\.rpf$/i.test(n)); return rp.find(n=>/^streamproofed_(fx|tracers)\.rpf$/i.test(n))||rp[0]||null; }
function packWord(n){ const K=window.MMExportKind, k=K&&K.kindOfFile?K.kindOfFile(n):'bloodfx'; return k==='both'?'Blood FX + tracers pack':k==='tracers'?'Tracers pack':'Blood FX pack'; }
function onDone(r){ if(!r||!r.task) return false; const dlg=!$('dlg-install').hidden, sp=!!(MM.splitOn&&MM.splitOn()), pb=sp?putBackName(r):null;
  if(r.ok){ ST.last=r; ST.phase=r.task==='undo'?'undone':'done';
    $('inst-done-title').textContent=r.task==='undo'?(pb?packWord(pb)+' put back: '+pb:(r.message||'Original files restored.')):five()?MM191.DONE:'Installed. Launch FiveM to test.';
    $('inst-done-sub').textContent=r.task==='undo'?((r.restored||[]).length?'Back in place: '+r.restored.join(', '):''):[pb?'Undo puts back '+pb:(r.replaced||[]).length?'Replaced '+r.replaced.length+' old pack'+(r.replaced.length>1?'s':''):'',(r.kept||[]).length?'kept '+r.kept.join(', '):'','backup saved'].filter(Boolean).join(' · ');
    lineMsg('inst-msg',''); if(!dlg&&!(r.task!=='undo'&&document.body.classList.contains('bp-open'))) MM.toast(r.task==='undo'?(pb?packWord(pb)+' put back: '+pb:(r.message||'Original files restored.')):five()?MM191.DONE:'Installed. Launch FiveM to test.','ok',3200); }
  else { ST.phase='error';
    // 1.7: pack_write_failed retries the install once, then offers the folder with steps (failure-next.js)
    const F=window.MMFail; if(r.task!=='undo'&&F&&F.owns(r)&&F.route(r,{kind:'install',retry:()=>{ ST.phase='idle'; install(); }})){ if(dlg) msg(null); }
    else if(dlg) msg(r.code,r.message,r.running); else if(r.task!=='undo'&&boxed()) {} else MM.toast(CODE_MSG[r.code]||r.message||'That did not work','info',3600); }
  refresh(); return true; }
function renderPackMenu(){ const s=ST.state, box=$('pack-installed'); if(!box) return; const show=on()&&s&&s.canUndo&&s.lastInstall;
  box.hidden=!show; if(!show) return; const li=s.lastInstall; $('pack-installed-text').textContent=li.pack+' · '+new Date(li.time).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}); }

MM.hook('init',st=>{ const br=MM.bridge, legacy=br.onInstallDone; br.onInstallDone=r=>{ if(!onDone(r)&&legacy) legacy(r); }; br.onInstallProgress=onProgress;
  if(on()) refresh(); });
MM.hook('exportDone',()=>{ const g=on(); $('btn-install-fivem').hidden=!g; $('btn-install').hidden=g; });
MM.hook('state',name=>{ if(name==='install'){ open(); return true; } });
function boot(){
  $('btn-install-fivem').addEventListener('click',open);
  $('btn-inst-close').addEventListener('click',close); $('btn-inst-cancel').addEventListener('click',close);
  $('lic-scrim').addEventListener('click',()=>{ if(!$('dlg-install').hidden) close(); });
  $('btn-inst-go').addEventListener('click',install); $('btn-inst-retry').addEventListener('click',async()=>{ await refresh(); ST.phase='idle'; (ST.again||install)(); }); // 1.7.5: Retry repeats the install or the undo that stopped
  const pick=async()=>{ try{ const r=await MM.bridge.pickFivemFolder(); if(r&&r.ok===false&&r.error!=='cancelled') lineMsg('inst-msg',r.error); }catch(e){ if(!/cancel/i.test(e.message)) lineMsg('inst-msg',MM.friendly(e)); } ST.phase='idle'; refresh(); };
  $('btn-inst-change').addEventListener('click',pick); $('btn-inst-pick').addEventListener('click',pick);
  $('inst-list').addEventListener('click',e=>{ const l=e.target.closest('label'); if(!l) return; e.preventDefault();
    if(l.dataset.also!=null){ const n=l.dataset.also; ST.also.has(n)?ST.also.delete(n):ST.also.add(n); } else if(l.hasAttribute('data-dat')) ST.replaceDat=!ST.replaceDat; render(); });
  $('btn-inst-undo').addEventListener('click',()=>undo('')); $('btn-inst-restore').addEventListener('click',()=>undo('original'));
  const backs=$('inst-backs'); if(backs) backs.addEventListener('click',e=>{ const b=e.target.closest('[data-undo-id]'); if(b) undo(b.dataset.undoId); });
  $('btn-pack-undo').addEventListener('click',()=>undo('')); $('btn-pack-restore').addEventListener('click',()=>undo('original'));
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&!$('dlg-install').hidden) close(); });
}
if(document.readyState==='complete') boot(); else document.addEventListener('DOMContentLoaded',boot);
window.MMInstall={open,close,refresh,ST,CODE_MSG};
})();
