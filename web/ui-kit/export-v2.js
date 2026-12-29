/* particles-save-defaults-20261024: ONE Export button. The page asks the licence and setup gates first
   (beforeExport), then exportToFolder. The real host builds and checks a temp copy and only then moves a
   good pack into Documents\ModMaker\packs\<Pack name>\. A failed check leaves the last good copy untouched
   and this dialog says nothing new was saved. Install (mods / Citizen) copies from the saved folder.
   bridge.exportToFolder(args) -> {ok, folderCopy, check, install}; bridge.installFromFolder({folder,target}). */
'use strict';
(function(){
let M,$,last=null;
function dlg(){ const d=document.createElement('div'); d.innerHTML=`<section class="pop xr" id="dlg-xr" role="dialog" aria-modal="true" aria-labelledby="xr-title" hidden>
  <div class="xr-h"><span class="xr-dot" id="xr-dot"></span><div><div class="xr-title" id="xr-title"></div><div class="xr-sub" id="xr-sub"></div></div></div>
  <div class="msg xr-reason" id="xr-reason" role="alert" hidden></div>
  <div class="path xr-path" id="xr-path-row"><i data-ic="folder" data-s="15"></i><span class="p" id="xr-path"></span><button class="b" id="xr-copy" aria-label="Copy path"><i data-ic="copy" data-s="13"></i></button></div>
  <div class="xr-files" id="xr-files"></div>
  <div class="note xr-layers" id="xr-layers" hidden></div>
  <div class="note xr-notinst" id="xr-notinst" role="status" hidden></div>
  <div class="xr-inst" id="xr-inst"><div class="xr-inst-h"><b>Install</b><span>optional · your folder copy stays either way</span></div>
    <div class="xr-inst-b"><button class="btn sm primary" id="xr-install"><i data-ic="game" data-s="15"></i>Install to FiveM</button></div>
    <details class="xr-inst-more" id="xr-inst-more"><summary>What this does</summary>
      <div class="note" id="xr-inst-note"></div></details></div>
  <div class="xr-foot" id="xr-foot"><span class="ex">example data</span><span style="flex:1"></span><button class="btn sm" id="xr-done">Done</button><button class="btn sm primary" id="xr-open"><i data-ic="folder" data-s="15"></i>Open folder</button></div>
  <div id="xr-installed" hidden>
    <p class="xr-sub" id="xr-installed-where"></p>
    <p class="xr-sub">You can open FiveM now. If FiveM is already running, restart it so it loads this pack.</p>
    <div class="xr-foot"><button class="btn sm" id="xr-close-app" disabled>Close ModMaker</button><button class="btn sm primary" id="xr-continue" disabled>Continue creating</button></div>
    <p class="note" id="xr-installed-wait">Buttons unlock in a few seconds.</p>
  </div></section>`;
  document.body.appendChild(d.firstElementChild); M.injectIcons($('dlg-xr')); }
let lockUntil=0, lockT=0;
function showExportBody(on){ ['xr-reason','xr-path-row','xr-files','xr-inst','xr-foot'].forEach(id=>{ const el=$(id); if(el&&id!=='xr-reason') el.hidden=!on&&id!=='xr-reason'; });
  if(on){ const box=$('xr-installed'); if(box) box.hidden=true; } }
function show(r){ last=r; clearTimeout(lockT); lockUntil=0; showExportBody(true); const fc=r.folderCopy||{}, ck=r.check, wf=!fc.ok, pass=!wf&&ck&&ck.ok;
  $('dlg-xr').dataset.state=wf?'writefail':pass?'pass':'fail';
  $('xr-dot').innerHTML=M.ic(pass?'check':'alert',22,2.6);
  $('xr-title').textContent=wf?'Export failed':pass?'Exported · check passed':'Exported · check failed';
  $('xr-sub').textContent=wf?'Nothing was saved. Fix the reason below and export again.':pass?'Your folder copy is saved. '+ck.text:'Your folder copy is saved and kept. Install is off until the check passes.';
  const reason=wf?fc.error:(!pass&&ck?ck.reason:''); $('xr-reason').hidden=!reason; $('xr-reason').innerHTML=reason?M.ic('alert',15,2.2)+'<span>'+M.esc(reason)+'</span>':'';
  $('xr-path-row').hidden=wf; $('xr-path').textContent=fc.path||'';
  $('xr-files').innerHTML=wf?'':(fc.files||[]).map(f=>`<div class="xr-f"><span class="xr-fi">${M.ic('file',15)}</span><span class="xr-fn"><b>${M.esc(f.name)}</b><small>${M.esc(f.desc||'')}</small></span><span class="${f.ok===false?'bad':'ok'}" aria-label="${f.ok===false?'failed check':'ok'}">${M.ic(f.ok===false?'alert':'check',15,2.2)}</span></div>`).join('');
  const en=!!(r.install&&r.install.enabled);
  const b=$('xr-install'); b.disabled=!en; b.setAttribute('aria-disabled',String(!en));
  $('xr-inst').hidden=wf; $('xr-inst').classList.toggle('off',!en);
  const hasDat=(fc.files||[]).some(f=>/bloodfx\.dat$/i.test(String(f&&f.name||'')));
  const where=hasDat?'The effect pack goes in your FiveM mods folder. bloodfx.dat goes in the citizen effects folder.':'The effect pack goes in your FiveM mods folder. This pack has no bloodfx.dat.';
  $('xr-inst-note').innerHTML=M.ic('info',13)+'<span>'+(en?'Your current files are backed up first, and you can undo it. '+where:M.esc((r.install&&r.install.reason)||'Install is off until the check passes.'))+'</span>';
  const ly=r.layers||{}, lyEl=$('xr-layers');
  lyEl.hidden=wf||!(ly.on&&ly.on.length);
  lyEl.innerHTML=lyEl.hidden?'':M.ic('check',13)+'<span><b>Draws in game:</b> '+M.esc(ly.on.join(', '))+(ly.off&&ly.off.length?' · <b>Off:</b> '+M.esc(ly.off.join(', ')):'')+'</span>';
  const st=r.installStatus, ni=$('xr-notinst');
  ni.hidden=wf||!st||!st.message||st.lastExportInstalled===true;
  ni.textContent=ni.hidden?'':st.message;
  if(st) paintStatus(st);
  if(window.MM191) MM191.clearFix();
  const lead=!!(en&&window.MM191&&MM191.on('firstFive'));   // 1.9.1: Install is the main button, Open folder a plain one
  $('xr-open').classList.toggle('primary',!lead); $('xr-install').classList.add('primary');
  $('xr-open').hidden=wf; $('dlg-scrim').hidden=false; $('dlg-xr').hidden=false; (wf?$('xr-done'):lead?$('xr-install'):$('xr-open')).focus(); }
/* What FiveM has right now, shown under the export button: the installed pack and its times,
   or plainly that the last export was never installed. The host reads this from the files. */
function paintStatus(st){ const el=$('install-status'); if(!el||!st) return;
  el.hidden=!st.message; el.textContent=st.message||'';
  el.dataset.state=st.lastExportInstalled===false?'not-installed':st.installed?'installed':'none'; }
async function refreshStatus(){ try{ if(M.bridge&&M.bridge.getInstallStatus) paintStatus(await M.bridge.getInstallStatus()); }catch(e){} }
function close(){ $('dlg-xr').hidden=true; $('dlg-scrim').hidden=true; }
let pending=0, kept=null;
function fromInfo(info){
  const verified=!!(info&&info.verified);
  let reason=(info&&(info.engineError||info.error||(info.folderCopy&&info.folderCopy.error)||info.banner))||'The check failed.';
  if(String(reason).indexOf('Export OK')===0) reason=(info&&(info.engineError||info.error))||'The check failed.';
  // The host's own lines: what draws in game, and what FiveM has now (show() paints both).
  const extra={layers:info&&info.layers,installStatus:info&&info.installStatus};
  if(!verified) return Object.assign({ok:false,code:info&&info.code,name:info&&info.name,suffix:info&&info.suffix,error:reason,folderCopy:{ok:false,error:reason},check:{ok:false,reason:reason},install:{enabled:false,targets:['mods','citizen'],reason:'Install is off until the check passes.'}},extra);
  return Object.assign({ok:true,folderCopy:{ok:true,path:info.folder||'',files:info.files||[]},check:{ok:true,text:info.banner||'The pack reopens and the effects are in it.'},install:{enabled:true,targets:['mods','citizen']}},extra);
}
let naming=false;
async function askAgain(info){
  if(naming) return; naming=true; pending=0; M.setExportBusy(false);
  try{
    if(!window.MMNamePrompt){ show(fromInfo(info||{})); return; }
    const reason=(info&&(info.engineError||info.error||(info.folderCopy&&info.folderCopy.error)))||'That name is already there.';
    const picked=await MMNamePrompt.ask({purpose:'bloodfx',kind:'bloodfx',current:(info&&info.name)||M.S.params['pack-name'],bridge:M.bridge,taken:{error:reason,suffix:info&&info.suffix,name:info&&info.name}});
    if(!picked||picked.ok===false) return;
    if(picked.skipped){ show(fromInfo(info||{})); return; }
    await run({chosenName:picked.name,overwrite:!!picked.overwrite,packName:picked.token});
  }finally{ naming=false; }
}
function finish(r){ pending=0; M.setExportBusy(false); show(r&&r.folderCopy?r:fromInfo(r||{}));
  if(r&&r.ok===false&&kept&&kept.verified) M.S.lastExport=kept; // the failed attempt must not replace the last good pack
  if(r&&r.ok) kept=M.S.lastExport; }
async function run(preset){ const PR=window.MMPress, stop=c=>{ if(PR) PR.end(c); };
  if(M.S.exporting) return stop('busy');
  if(PR) PR.ensure(PR.barTool(),'',preset?'retry':'resume');
  if(M.fire('beforeExport')===false) return stop(PR&&PR.gate()); // licence and setup, before any folder write
  const bar=M.barKind?M.barKind():{req:'bloodfx',button:'Export blood FX',files:['streamproofed_blood.rpf','bloodfx.dat'],nothing:false,note:''};
  if(bar.req!=='bloodfx'&&bar.req!=='tracers') return stop('bad_kind'); // Kill FX, Sky and Soon use their own controls
  if(bar.nothing){ const note=$('export-note-text'); if(note) note.textContent=bar.note||''; const box=$('export-note'); if(box) box.className='note err'; return stop('nothing_to_export'); }
  let named={};
  if(preset&&preset.chosenName) named={chosenName:preset.chosenName,overwrite:!!preset.overwrite,packName:preset.packName};
  else if(window.MMNamePrompt){
    const picked=await MMNamePrompt.ask({purpose:bar.req,kind:bar.req,current:M.S.params['pack-name'],bridge:M.bridge});
    if(!picked||picked.ok===false) return stop('name_cancelled');
    if(!picked.skipped) named={chosenName:picked.name,overwrite:!!picked.overwrite,packName:picked.token};
  }
  const tracersChoice=M.askTracers?await M.askTracers(bar.req):undefined; // 1.2.0: Tracers On / Off, one pack
  if(tracersChoice===null) return stop('options_closed');
  if(typeof tracersChoice==='boolean') named.tracers=tracersChoice;
  if(PR) PR.sent();
  const token=++pending;
  if(M.S.lastExport&&M.S.lastExport.verified) kept=M.S.lastExport;
  M.setExportBusy(true,'Saving folder copy…');
  try{
    const rpf=(bar.files||[]).find(n=>/\.rpf$/i.test(n))||null;
    const r=await M.bridge.exportToFolder(Object.assign({kind:bar.req,rpfName:rpf},named,window.MMParticlesV2?window.MMParticlesV2.args():{}));
    if(pending!==token) return; // onExportDone already showed the result
    if(r&&r.code==='name_taken'){ if(pending) askAgain(r); return; }
    if(r&&r.code==='picture_missing'&&M.fire('pictureMissing',r)===true){ pending=0; M.setExportBusy(false); return; } // fix plan #4: straight to Upload PNG
    if(r&&r.code==='update_required'){ pending=0; M.setExportBusy(false); if(M.showUpdateRequired) M.showUpdateRequired(r); return; }
    if(r&&r.started&&!r.folderCopy) return; // threaded host: wait for exportDone
    finish(r);
  }catch(e){
    if(pending!==token) return;
    pending=0; M.setExportBusy(false);
    if(e&&e.code==='name_taken'){ askAgain(e.data||{error:e.message,code:'name_taken'}); return; }
    if(e&&e.code==='picture_missing'&&M.fire('pictureMissing',e.data||e)===true) return;
    if(e&&e.data&&e.data.folderCopy){ show(e.data); return; }
    if(e&&(e.code==='update_required'||(e.data&&e.data.code==='update_required'))){ if(M.showUpdateRequired) M.showUpdateRequired(e.data||e); return; }
    if(e&&(e.code==='license_required'||e.code==='signup_required')&&M.fire('licenseRequired',Object.assign({code:e.code},e.data||{}))===true) return;
    if(e&&(e.code==='setup_required'||e.code==='gta_path_invalid')&&M.fire('setupRequired',e.data||e)===true) return;
    if(e&&e.code==='nothing_to_export'&&M.fire('nothingToExport',e)===true) return;
    if(M.fire('exportError',e)===true) return;
    M.showError(e);
  } }
function installedView(r){
  const folder=(r&&(r.folder||r.folderName||r.path))||'';
  const name=(r&&r.folderName)||(folder?String(folder).split(/[\\/]/).filter(Boolean).pop():'')||folder;
  ['xr-path-row','xr-files','xr-inst','xr-foot','xr-reason'].forEach(id=>{ const el=$(id); if(el) el.hidden=true; });
  $('dlg-xr').dataset.state='pass';
  $('xr-dot').innerHTML=M.ic('check',22,2.6);
  $('xr-title').textContent='Installed to FiveM';
  $('xr-sub').textContent='The installed pack matches the export.';
  if(window.MM191&&MM191.on('firstFive')) $('xr-title').textContent=MM191.DONE;
  const box=$('xr-installed'); box.hidden=false;
  const cur=r&&r.installStatus&&r.installStatus.installed;
  $('xr-installed-where').textContent=cur?('“'+cur.packName+'” is now in FiveM ('+cur.file+'). Exported '+clock(cur.exportedAt)+', installed '+clock(cur.installedAt)+'.')
    :(name?('It went into '+name+'.'):'It went into your FiveM folder.');
  if(r&&r.installStatus) paintStatus(r.installStatus);
  const closeBtn=$('xr-close-app'), cont=$('xr-continue');
  closeBtn.disabled=true; cont.disabled=true;
  closeBtn.setAttribute('aria-disabled','true'); cont.setAttribute('aria-disabled','true');
  const wait=$('xr-installed-wait'); wait.hidden=false; wait.textContent='Buttons unlock in 3 seconds.';
  lockUntil=Date.now()+3000;
  clearTimeout(lockT);
  lockT=setTimeout(()=>{ closeBtn.disabled=false; cont.disabled=false; closeBtn.removeAttribute('aria-disabled'); cont.removeAttribute('aria-disabled'); wait.hidden=true; cont.focus(); },3000);
}
function clock(stamp){ if(!stamp) return 'just now'; const d=new Date(String(stamp)); return isNaN(d)?String(stamp):d.toLocaleString([], {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}); }
function installFailed(why,r){
  const box=$('xr-installed'); if(box) box.hidden=true;
  showExportBody(true);
  $('dlg-xr').dataset.state='fail';
  $('xr-dot').innerHTML=M.ic('alert',22,2.6);
  $('xr-title').textContent='It did not install';
  $('xr-sub').textContent='The export folder is still there. FiveM was not changed.';
  const reason=$('xr-reason'); reason.hidden=false;
  reason.innerHTML=M.ic('alert',15,2.2)+'<span>'+M.esc(why||'Install failed.')+'</span>';
  if(window.MM191&&MM191.on('firstFive')){ reason.hidden=true; $('xr-install').classList.remove('primary'); MM191.installFix(reason,r,()=>{ $('xr-install').classList.add('primary'); install(); }); }
}
let installing=false; // 1.6.10: repeat clicks are ignored while one install runs (Jay: they froze the app)
async function install(){ if(installing||!last||!last.install||!last.install.enabled) return; // disabled = never runs
  installing=true; if(window.MM191) MM191.clearFix();
  const b=$('xr-install'); if(b){ b.disabled=true; b.setAttribute('aria-disabled','true'); b.dataset.label=b.dataset.label||b.innerHTML; b.innerHTML='<span class="spin"></span>Installing…'; }
  try{
    const r=await M.bridge.installFromFolder({folder:last.folderCopy.path,target:'fivem'});
    if(r&&r.ignored) return;
    if(r&&r.ok&&r.verified){ installedView(r); return; }
    installFailed((r&&r.error)||'The installed file did not match the export.',r&&r.ok?{code:'check_failed'}:r);
  }catch(e){ installFailed((e&&e.message)||String(e),Object.assign({code:e&&e.code},e&&e.data)); }
  finally{ installing=false; if(b&&b.dataset.label){ b.innerHTML=b.dataset.label; if(M.icons) try{ M.icons(b); }catch(_){} } if(b&&$('xr-installed').hidden){ const en=!!(last&&last.install&&last.install.enabled); b.disabled=!en; b.setAttribute('aria-disabled',String(!en)); } } }
function init(){ M=window.MM; $=M.$; dlg();
  M.hook('exportResult',()=>pending?true:undefined); // this dialog is the result; skip the older export card
  M.hook('exportDone',info=>{ if(!pending) return; if(info&&info.code==='name_taken'){ askAgain(info); return; } finish(fromInfo(info||{})); });
  M.hook('exportError',e=>{ const reason=(e&&(e.message||e.error))||'The pack did not save.'; try{ if(M.bridge&&M.bridge.log) M.bridge.log('error', reason); }catch(_){}
    if(e&&e.code==='name_taken') return true; pending=0; M.setExportBusy(false);
    show({ok:false,folderCopy:{ok:false,error:reason},check:{ok:false,reason:reason},install:{enabled:false,targets:['mods','citizen'],reason:'Install is off until the check passes.'}}); return true; });
  document.addEventListener('click',e=>{ if(e.target.closest('#btn-export,#btn-export-again')){ e.stopImmediatePropagation(); e.preventDefault(); run(); } },true);
  $('xr-done').addEventListener('click',close); $('xr-open').addEventListener('click',()=>last&&M.bridge.openFolder(last.folderCopy.path).catch(()=>M.toast("Couldn't open the folder",'err')));
  $('xr-copy').addEventListener('click',()=>last&&M.bridge.copyText(last.folderCopy.path).catch(()=>{}));
  $('xr-install').addEventListener('click',()=>install());
  $('xr-continue').addEventListener('click',()=>{ if(Date.now()<lockUntil) return; close(); });
  $('xr-close-app').addEventListener('click',()=>{ if(Date.now()<lockUntil) return; const go=M.bridge.windowClose?M.bridge.windowClose():Promise.resolve(); Promise.resolve(go).catch(()=>{}); });
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&!$('dlg-xr').hidden){ e.stopPropagation(); if(Date.now()<lockUntil) return; if(!$('xr-installed').hidden){ close(); return; } close(); } },true);
  M.hook('installDone',r=>{ if(r&&r.installStatus) paintStatus(r.installStatus); else refreshStatus(); });
  refreshStatus();
  window.MMExportV2={run,show,close,refreshStatus,fromInfo}; }
const wait=()=>{ if(window.MM&&document.body.dataset.ready==='1') init(); else setTimeout(wait,60); }; wait();
})();
