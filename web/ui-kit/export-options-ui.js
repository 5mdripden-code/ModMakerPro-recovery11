/* ModMaker UI kit 1.25.0: Export options (Jay OK'd 4:25 PM PT, Oct 22 2026: "Yes, build it"). Design: mockups/export-options/ (A-F).
   Export pack / Export again opens one screen with two cards:
     1. Save to a folder  (default, tag Simple): export() -> Pack saved -> openFolder.
     2. Install for me    (tag Setup): detectFivem (Found automatically / Change folder) -> getInstallState().plan.changes + plan.backupDir
        ("What will change") -> locked while FiveM runs (Re-check = detectFivem on press, card open and window focus; no polling)
        -> Back up and install = export() then installPack({folder:lastExport.folder, replaceDat:true}) -> Undo / Restore previous.
   No new host calls are required: it reuses the install contract (1.15). NEW but optional: plan.changes, plan.backupDir,
   setExportMode('folder'|'install') + getAppState().exportMode, error codes backup_failed / no_write_access / disk_full.
   Gated on caps.fivemInstall (without it Export pack works exactly as before). Direct paths (ui.setState('export'), the
   continue-after-activation) still use the old export dialog. Example data only in the mock; FiveM appears as plain text.
   Split export (host PR #8, mockups/export-two/): with MM.splitOn() the screen opens on the hub first (export-split.js:
   Blood FX card + Tracers card, two buttons or one Export), then these two cards for the picked pack. The install card
   shows plan.replaces ("Replaces <file> · <kind> · installed <time>" or "Replaces: nothing"); Done and Undo name the
   pack Undo puts back (onInstallDone.replaced). Without the split export this file works exactly as in 1.25.0.
   2026-12-24 (owner): no folder choice here. Blood FX and Tracers packs always go to Documents\ModMaker\packs, so the Desktop /
   Downloads / Other folder / Change folder buttons did nothing. The card names the place instead. */
(function(){
'use strict';
const MM=window.MM; if(!MM) return;
const {S,$,esc}=MM;
const I={folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
 wand:'<path d="M4 20 16 8M14 4v3M18 6h3M19 10v2M10 4H8"/>', check:'<path d="M5 12.5 10 17 19 7"/>', warn:'<path d="M12 3 2 20h20zM12 9v5M12 17.2v.3"/>',
 shield:'<path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>', undo:'<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
 back:'<path d="M15 18 9 12l6-6"/>', refresh:'<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>', lock:'<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
 help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17v.2"/>', file:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
 pin:'<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>'};
const ic=(n,s=18,w=2)=>`<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;
// one line per code (notes.md table; host message is the fallback). act = the one action button under the line.
const CODE={
  fivem_running:['FiveM is running. Close it first.','recheck'],
  process_check_failed:["ModMaker couldn't check whether FiveM is running, so nothing was changed. Close FiveM if it's open, then press Retry.",'again'], fivem_not_found:["Couldn't find FiveM. Pick its folder.",'pick'],
  wrong_folder:["That folder isn't FiveM. Pick the FiveM.app folder or its mods folder.",'pick'], no_pack:['Export a pack first.','retry'],
  install_failed:["The install didn't finish. Everything was put back.",'retry'], backup_failed:["Couldn't back up your files, so nothing was changed.",'retry'],
  no_write_access:["ModMaker Pro can't write to that folder. Pick another one.",'change'], disk_full:['Not enough space on that drive.','change'],
  save_no_write_access:["ModMaker can't write to Documents\\ModMaker. Check that the folder isn't read-only, then try again.",'retry'], save_disk_full:['The drive with Documents\\ModMaker is full. Free some space, then try again.','retry'], // card 1: the place is fixed
  nothing_to_undo:['Nothing to undo.',null], not_latest:['Only the newest install can be undone. Use Restore original instead.','original'],
  verify_failed:["The restore check didn't pass, so nothing was changed. Your backup is safe.",'backup'], export_failed:["The pack didn't save. Try again.",'retry'] };
const ACT={recheck:['refresh','Re-check'],pick:['folder','Change folder'],change:['folder','Change folder'],retry:['refresh','Try again'],again:['refresh','Retry'],original:['undo','Restore original'],backup:['folder','Open backup folder']};
const NO_ANSWER='That step stopped before it started. Try again.'; // an exception in the host arrives as null
const XS={open:false,view:'modes',replacesBefore:null,mode:'folder',c1:'sel',c2:'ready',info:null,state:null,save:null,inst:null,err:null,pending:null,busy:null,prog:{p:0,m:''},seen:false};
const on=()=>!!(S.caps&&S.caps.fivemInstall);
const split=()=>!!(MM.splitOn&&MM.splitOn()&&window.MMExportSplit);
const KX=()=>window.MMExportKind||{};
const kindOf=n=>{ const K=KX(); return K.kindOfFile?K.kindOfFile(n):'bloodfx'; };
const kindLabel=k=>(KX().KIND_LABEL||{})[k]||'blood FX';
const hm=t=>{ if(!t) return ''; const d=new Date(t); if(isNaN(d)) return ''; const now=new Date(), same=d.toDateString()===now.toDateString();
  return (same?'today ':d.toLocaleDateString([], {month:'short',day:'numeric'})+', ')+d.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}); };
// the install record that put this file in mods (newest live one), for "installed <time>"
function installedAt(name){ const st=XS.state||{}, low=String(name||'').toLowerCase(); const r=(st.installs||[]).filter(i=>!i.undone&&String(i.pack||'').toLowerCase()===low).pop(); return r?r.time:null; }
function replacesName(){ const pl=XS.state&&XS.state.plan; return pl&&('replaces' in pl)?(pl.replaces||null):undefined; } // undefined = older host (no plan.replaces)
function replacesRow(){ const n=replacesName(); if(n===undefined) return '';
  if(!n) return `<div class="ex2-repl" id="xo-replaces" data-replaces="">${ic('file',15)}<span><b>Replaces:</b> nothing. This adds a new pack.</span></div>`;
  const t=hm(installedAt(n));
  return `<div class="ex2-repl" id="xo-replaces" data-replaces="${esc(n)}">${ic('undo',15)}<span><b>Replaces</b> ${code(n)} · ${esc(kindLabel(kindOf(n)))}${t?' · installed '+esc(t):''}</span></div>`; }
// the pack Undo puts back: the host's onInstallDone.replaced (the .rpf), else the plan's replaces from before the install
function putBack(r){ const rp=((r&&r.replaced)||[]).filter(n=>/\.rpf$/i.test(n)); const K=KX(), pref=[K.OLD_FX_RPF,K.TRACERS_RPF,K.BLOOD_RPF].filter(Boolean);
  return rp.find(n=>pref.includes(String(n).toLowerCase()))||rp[0]||XS.replacesBefore||null; }
const packWord=n=>{ const k=kindOf(n); return k==='both'?'Blood FX + tracers pack':k==='tracers'?'Tracers pack':'Blood FX pack'; };
const pname=()=>String(S.params['pack-name']||'').trim();
// 1.7.4: the pack files this export keeps (Blood FX first; both = streamproofed_blood.rpf + streamproofed_tracers.rpf)
const packFiles=()=>{ const k=S.exportKind||{}; return (k.files&&k.files.length)?k.files.slice():[k.kind==='tracers'?(KX().TRACERS_RPF||'streamproofed_tracers.rpf'):'streamproofed_blood.rpf']; };
const packFile=()=>packFiles()[0];
const fileWord=n=>/tracers\.rpf$/i.test(n)?'the tracer pack':'the effect pack';
const baseName=p=>String(p||'').split(/[\\/]/).pop();
const saveDir=()=>'Documents\\ModMaker\\packs\\'+(pname()||'PACK');
const savedFolder=()=>{ const f=S.lastExport; return f&&f.verified!==false&&f.folder?f.folder:''; };
const short=p=>String(p||'').replace(/^.*?([\\/]backups[\\/])/i,'…$1');
const code=t=>`<code>${esc(t)}</code>`;
// 1.7.5 Q4: the path ellipsises in the MIDDLE (layout-fit.js MMFit.pathHTML), so the pack folder at the end stays readable at 150 / 200 %;
// the full path is the text (copy) and the title (hover)
const fld=(path,btn,id)=>`<div class="fld">${ic('folder',17)}<span class="p mp" title="${esc(path)}">${window.MMFit?MMFit.pathHTML(path):esc(path)}</span>${btn?`<button class="b" id="${id}">${btn}</button>`:''}</div>`;
const row=(k,cls,body,small)=>`<div class="r"><span class="k ${cls}">${k}</span><span class="v">${body}</span>${small?`<small>${esc(small)}</small>`:''}</div>`;
const stable=`<div class="stable">${ic('pin',14)}Same file name every time, so a new version replaces the old one.</div>`;
function errLine(card){ const e=XS.err; if(!e||e.card!==card) return ''; const known=(card===1&&CODE['save_'+e.code])||CODE[e.code];
  const specific=e.code==='export_failed'&&e.message&&known&&e.message!==known[0]; // an engineError is the reason, not the generic "Try again"
  const c=specific?[e.message,known[1]]:(known||[e.message||'That did not work.','retry']), a=ACT[c[1]];
  return `<div class="xerr" role="alert" data-code="${esc(e.code||'')}">${ic('warn',18)}<span>${esc(c[0])}</span>${a?`<button class="btn" data-act="${c[1]}">${ic(a[0],15)}${a[1]}</button>`:''}</div>`; }
function progLine(){ return `<div class="xprog"><div class="bar"><i style="width:${Math.round(XS.prog.p)}%"></i></div><span>${esc(XS.prog.m||'')}</span></div>`; }

function card1(){ const m=XS.mode==='folder'?(XS.c1==='done'?'done':'sel'):'mini';
  const head=`<div class="h"><span class="oci">${ic('folder',22)}</span><div><div class="t">Save to a folder</div><div class="s">Get the files. Install them yourself.</div></div><span class="tag">Simple</span></div>`;
  const pts=`<ul class="pts"><li>${ic('check',16,2.4)}We save your pack in Documents</li><li>${ic('check',16,2.4)}Open the folder when it's done</li></ul>`;
  if(m==='mini') return `<section class="oc lite" id="xo-c1" data-state="mini">${head}${pts}<div class="sp1"></div><div class="acts"><button class="btn" id="xo-to-folder">Save to a folder instead</button></div></section>`;
  if(m==='done'){ const f=XS.save||{}, files=(f.files||[]).filter(x=>!/^CHANGES/i.test(x.name));
    if(f.verified===false){ const why=(MM.plainEngineReason?MM.plainEngineReason(f.engineError||f.message||''):String(f.engineError||f.message||''))||"The pack didn't save. The check failed.";
      return `<section class="oc sel wide" id="xo-c1" data-state="fail">${head}
      <div class="xerr" role="alert" data-code="export_failed">${ic('warn',18)}<span>${esc(why)}</span><button class="btn" data-act="retry">${ic('refresh',15)}Try again</button></div>
      <div class="sp1"></div></section>`; }
    return `<section class="oc sel wide" id="xo-c1" data-state="done">${head}
    <div class="done"><span class="ok">${ic('check',20,2.8)}</span><div><b>Congratulations! Pack saved</b><small>${files.length+' file'+(files.length===1?' is':'s are')+' in your folder.'}</small></div></div>
    <div class="lbl">Saved to</div>${fld(f.folder||saveDir(),'')}
    <div class="chg files">${files.map(x=>row('Saved','add',code(x.name),/\.rpf$/i.test(x.name)?'the effect pack':/bloodfx/i.test(x.name)?'blood colour':(x.desc||''))).join('')}</div>
    ${stable}<div class="sp1"></div>
    <div class="acts"><button class="btn primary" id="xo-open">${ic('folder',18)}Open folder</button><button class="btn" id="xo-save-again">Save again</button></div>
    <div class="hint">${ic('help',14)}Want it installed for you? Use Install for me.</div></section>`; }
  const busy=XS.busy==='save';
  return `<section class="oc sel wide" id="xo-c1" data-state="sel">${head}${pts}
    <div class="lbl">Your pack goes to</div>${fld(saveDir(),'')}
    <div class="lbl">You get</div>
    <div class="chg">${packFiles().map(n=>row('File','add',code(n),fileWord(n))).join('')}${S.exportKind&&S.exportKind.includeDat===false?'':row('File','add',code('bloodfx.dat'),'blood colour')}</div>
    ${split()&&S.exportKind&&S.exportKind.note?`<div class="hint" id="xo-c1-combine">${esc(S.exportKind.note)}</div>`:''}
    ${stable}${errLine(1)}<div class="sp1"></div>${busy?progLine():''}
    <div class="acts"><button class="btn primary" id="xo-save" ${busy||!pname()?'disabled':''}>${busy?'<span class="spin"></span>Exporting…':ic('folder',18)+'Export'}</button></div></section>`; }

function changeRows(){ const pl=(XS.state&&XS.state.plan)||{}, f=XS.info||{};
  if(Array.isArray(pl.changes)&&pl.changes.length) return pl.changes.map(c=>c.action==='backup'?row('Back up','bak','Your current files are copied first',short(pl.backupDir||(XS.state&&XS.state.backupsDir)||''))
    :row(c.action==='add'?'Add':'Replace',c.action==='add'?'add':'rep',code(c.name)+(c.with?' <span class="w">with your pack</span>':''),c.where==='effects'?'blood colour':'in your mods folder')).join('');
  // older host (no plan.changes): build it from plan.replace + the dat
  const wantDat=!(S.exportKind&&S.exportKind.includeDat===false)&&(pl.replaceDat!==false);
  return row('Back up','bak','Your current files are copied first',short(pl.backupDir||(XS.state&&XS.state.backupsDir)||''))+(pl.replace||[]).map(m=>row('Replace','rep',code(m.name),'in your mods folder')).join('')
    +packFiles().map(n=>row((pl.replace||[]).some(m=>m.name===n)?'Replace':'Add','add',code(n),'in your mods folder')).join('')+(wantDat?row(f.datExists?'Replace':'Add','rep',code('bloodfx.dat'),'blood colour'):''); }
function backsList(st){ const rows=((st&&st.installs)||[]).filter(i=>!i.undone);
  if(!rows.length) return '';
  return `<div class="lbl">Backups</div><div class="chg" id="xo-backs">${rows.map(i=>`<button class="lnk" data-undo="${esc(i.id)}" ${XS.busy?'disabled':''}>Restore ${esc(i.time||i.id)}</button>`).join('')}</div>`; }
function card2(){ const head=`<div class="h"><span class="oci">${ic('wand',22)}</span><div><div class="t">Install for me</div><div class="s">We put it in FiveM for you.</div></div><span class="tag">Setup</span></div>`;
  if(XS.mode!=='install') return `<section class="oc" id="xo-c2" data-state="idle">${head}
    <ul class="pts"><li>${ic('check',16,2.4)}Finds your FiveM mods folder</li><li>${ic('check',16,2.4)}Backs up your current files first</li><li>${ic('check',16,2.4)}One-click Undo if you don't like it</li></ul>
    <div class="sp1"></div><div class="hint">${ic('help',14)}Close FiveM before you install.</div><div class="acts"><button class="btn" id="xo-to-install" style="flex:1">${ic('wand',18)}Set up install</button></div></section>`;
  const st=XS.state||{}, r=XS.inst||{};
  if(XS.c2==='done'){ const live=(st.installs||[]).filter(i=>!i.undone).length, pb=split()?putBack(r):null, sp=split();
    return `<section class="oc sel wide" id="xo-c2" data-state="done">${head}
    <div class="done"><span class="ok">${ic('check',20,2.8)}</span><div><b>Installed. Launch FiveM to test.</b><small>Your old files were backed up first.</small></div></div>
    <div class="lbl">What happened</div>
    <div class="chg">${row('Backed up','bak','Your old files',short(r.backupDir||''))}${sp?(pb?row('Replaced','rep',code(pb),kindLabel(kindOf(pb))+' · Undo puts it back'):row('Replaced','add','Nothing','this was a new pack')):''}${((r.targets&&r.targets.length)?r.targets.map(baseName):[(st.lastInstall&&st.lastInstall.pack)||packFile()]).map(n=>row('Installed','rep',code(n),'mods folder')).join('')}${r.datReplaced!==false?row('Installed','rep',code('bloodfx.dat'),'blood colour'):''}${(r.kept||[]).map(n=>row('Kept','add',code(n),'not touched')).join('')}</div>
    ${errLine(2)}${backsList(st)}<div class="sp1"></div>${XS.busy==='undo'?progLine():''}
    <div class="acts"><button class="btn undo" id="xo-undo" ${XS.busy?'disabled':''}>${ic('undo',18)}${sp?(pb?'Undo · put back '+esc(pb):'Undo · remove this pack'):'Undo · original backup'}</button><button class="btn" id="xo-open-mods">${ic('folder',17)}Open mods folder</button><button class="btn primary" id="xo-done" style="flex:0 0 120px">Done</button></div>
    <div class="hint">${ic('help',14)}Undo puts your old files back. You can also undo later from the pack menu.${live>1?` <button class="lnk" id="xo-restore-orig">Restore original</button>`:''}</div></section>`; }
  if(XS.c2==='undone'){ const rs=r.restored||[], pb=split()?putBack({replaced:r.undoReplaced}):null;
    return `<section class="oc sel wide" id="xo-c2" data-state="undone">${head}
    <div class="done rest"><span class="ok">${ic('undo',20,2.6)}</span><div><b>${pb?esc(packWord(pb))+' put back.':'Previous files restored.'}</b><small>${pb?esc(pb)+' is active again. ':''}FiveM is back to how it was before this install.</small></div></div>
    <div class="lbl">What happened</div>
    <div class="chg">${rs.map(n=>row('Restored','res',code(n)+' <span class="w">(your old version)</span>',/\.dat$/i.test(n)?'blood colour':'mods folder')).join('')||row('Restored','res','Your previous files','mods folder')}${row('Kept','add','The pack you undid',short(XS.lastBackup||'')+(XS.lastBackup?'\\undone':''))}</div>
    <div class="sp1"></div>
    <div class="acts"><button class="btn primary" id="xo-install-again">${ic('wand',18)}Install again</button><button class="btn" id="xo-done" style="flex:0 0 120px">Done</button></div>
    <div class="hint">${ic('help',14)}Nothing was deleted. Your pack is kept in the backup folder.</div></section>`; }
  const f=XS.info||{}, run=(f.running||[]).length>0, busy=XS.busy==='install', found=!!f.found, nochk=found&&!run&&!!f.runningUnknown;
  const gate=!found?`<div class="gate warn" id="xo-gate" data-gate="missing">${ic('warn',22)}<div><b>Couldn't find FiveM. Pick its folder.</b><small>Pick the FiveM.app folder or its mods folder.</small></div><button class="btn" id="xo-pick2">${ic('folder',16)}Pick folder</button></div>`
   :run?`<div class="gate warn" id="xo-gate" data-gate="running">${ic('warn',22)}<div><b>FiveM is running. Close it first.</b><small>Install unlocks once FiveM is closed.</small></div><button class="btn" id="xo-recheck">${ic('refresh',16)}Re-check</button></div>`
   :nochk?`<div class="gate warn" id="xo-gate" data-gate="unchecked">${ic('warn',22)}<div><b>Couldn't check whether FiveM is running.</b><small>Close FiveM if it's open, then press Retry.</small></div><button class="btn" id="xo-recheck">${ic('refresh',16)}Retry</button></div>`
   :`<div class="gate" id="xo-gate" data-gate="ok">${ic('shield',22)}<div><b>FiveM is closed. Good to go.</b><small>Keep it closed until the install finishes.</small></div></div>`;
  const unk=((st.plan&&st.plan.unknown)||[]).length;
  return `<section class="oc sel wide" id="xo-c2" data-state="${!found?'missing':run?'running':nochk?'unchecked':busy?'busy':'ready'}">${head}
    <div class="lbl">FiveM mods folder ${found?`<span class="found">${ic('check',13,3)}${f.source==='picked'?'Picked by you':'Found automatically'}</span>`:''}</div>${fld(found?(f.modsDir||f.appDir||''):'FiveM folder not found',found?'Change folder':'Pick folder','xo-pick')}
    ${found&&split()?replacesRow():''}${found?`<div class="lbl">What will change</div><div class="chg" id="xo-changes">${changeRows()}</div>${((st.plan&&st.plan.note)||(S.exportKind&&S.exportKind.installNote))?`<div class="hint" id="xo-combine">${esc((st.plan&&st.plan.note)||S.exportKind.installNote)}</div>`:''}${unk?`<div class="hint">${ic('help',14)}${unk} other file${unk>1?'s':''} in your mods folder ${unk>1?'stay':'stays'} untouched.</div>`:''}`:''}
    ${gate}${errLine(2)}<div class="sp1"></div>${busy?progLine():''}
    <div class="acts">${run?`<button class="btn primary" id="xo-install" disabled>${ic('lock',17)}Install (close FiveM first)</button>`
      :`<button class="btn primary" id="xo-install" ${busy||!found||nochk||!savedFolder()?'disabled':''}>${busy?'<span class="spin"></span>Installing…':ic('game',18)+'Install to FiveM'}</button>`}<button class="btn" id="xo-cancel" style="flex:0 0 120px" ${busy?'disabled':''}>Cancel</button></div>
    <details class="xo-inst-more"><summary>What this does</summary><div class="hint">${ic('help',14)}Your current files are backed up first, and Undo puts them back. The effect pack goes in your FiveM mods folder. bloodfx.dat goes in the citizen effects folder.</div></details>
    ${stable}</section>`; }

function render(){ const d=$('dlg-xo'); if(!d||!XS.open) return;
  d.dataset.mode=XS.mode; d.dataset.view=XS.view;
  if(XS.view==='hub'&&split()){ d.innerHTML=window.MMExportSplit.hub(); return; }
  const sk=split()?(S.exportKind||{}):null, title=sk?(sk.kind==='both'?(sk.withInstalled?sk.button:'Export blood FX + tracers'):(sk.button||'Export your pack')):'Export your pack';
  d.innerHTML=`<div class="xo-top"><div><h1 id="xo-title">${esc(title)}</h1><p>${sk&&sk.kind==='both'?'Two packs, one export. Pick how you want them.':'Pick one. You can switch any time.'}</p></div><span class="sp"></span>
    ${sk?`<button class="back" id="xo-to-hub" ${XS.busy?'disabled':''}>${ic('back',16)}Change what to export</button>`:''}<span class="packchip">${ic('file',15)}Pack <b>${esc(pname()||'(no name)')}</b></span><button class="back" id="xo-back" ${XS.busy?'disabled':''}>${ic('back',16)}Back to editing</button></div>
    <div class="cards">${card1()}${on()?card2():''}</div>`; }
async function recheck(){ try{ const br=MM.bridge; XS.info=await br.detectFivem(); XS.state=await br.getInstallState(); if(XS.state&&XS.state.fivem) XS.info=XS.state.fivem; }catch(e){ XS.err={card:2,code:e.code,message:MM.friendly(e)}; }
  if(XS.err&&XS.err.code==='fivem_running'&&!(XS.info&&(XS.info.running||[]).length)) XS.err=null; render(); }
// 1.7.5 (Q3): Retry after process_check_failed checks again, then repeats the install or undo that stopped
async function again(){ XS.err=null; await recheck(); const f=XS.info||{}; if(f.runningUnknown||(f.running||[]).length) return; (XS.again||install)(); }
function setMode(m){ if(XS.busy) return; XS.mode=m; XS.err=null; if(m==='install'){ if(XS.c2!=='done'&&XS.c2!=='undone') XS.c2='ready'; recheck(); } else { XS.c1=XS.c1==='done'?'done':'sel'; }
  try{ const br=MM.bridge; if(br.setExportMode) Promise.resolve(br.setExportMode(m)).catch(()=>{}); }catch(e){} render(); }
function top(){ const hd=document.querySelector('#app > .hd'), w=$('app'); const t=hd?hd.offsetTop+hd.offsetHeight:0; $('dlg-xo').style.top=t+'px'; }
async function open(mode){ if(!on()&&!split()) return false; if(MM.fire('beforeExport')===false){ if(window.MMPress) MMPress.end(MMPress.gate()); return true; } // setup + licence gates first (setup-ui.js / license-ui.js)
  MM.closeDialog(); XS.open=true; XS.err=null; XS.busy=null; XS.pending=null; XS.c1='sel'; XS.c2='ready'; XS.save=null; XS.inst=null;
  XS.view=split()&&!mode?'hub':'modes'; if(XS.view==='modes'&&split()&&!mode) S.exportReq=null;
  let m=mode; if(!m){ try{ const st=await MM.bridge.getAppState(); m=st&&st.exportMode; }catch(e){} } XS.mode=m==='install'?'install':'folder';
  top(); $('dlg-xo').hidden=false; document.body.classList.add('xo-open'); render(); if(XS.view==='hub'){ recheck(); const h=document.querySelector('#dlg-xo [data-ex2-export]:not(:disabled)'); h&&h.focus&&h.focus(); return true; }
  if(XS.mode==='install') await recheck(); else recheck();
  const f=document.getElementById(XS.mode==='install'?'xo-install':'xo-save'); f&&f.focus&&f.focus(); return true; }
// hub -> the two cards for the picked pack (kind = 'bloodfx' | 'tracers'; with both set up the host builds both packs)
function pick(kind){ if(XS.busy) return; S.exportReq=kind; MM.renderExportNote(); XS.view='modes'; XS.err=null; XS.c1='sel'; if(XS.c2!=='done'&&XS.c2!=='undone') XS.c2='ready'; render(); recheck();
  const f=document.getElementById(XS.mode==='install'?'xo-install':'xo-save'); f&&f.focus&&f.focus(); }
function toHub(){ if(XS.busy) return; XS.view='hub'; XS.err=null; XS.c1='sel'; XS.c2='ready'; XS.save=null; XS.inst=null; render(); }
function close(){ if(XS.busy) return; if(window.MMPress) MMPress.end('options_closed'); XS.open=false; XS.pending=null; $('dlg-xo').hidden=true; document.body.classList.remove('xo-open'); const b=$('btn-export').hidden?$('btn-export-again'):$('btn-export'); b&&b.focus&&b.focus(); }
function save(){ if(XS.busy) return; XS.err=null; XS.busy='save'; XS.pending='save'; XS.prog={p:5,m:'Saving your pack…'}; render(); MM.doExport(); }
function install(){ if(XS.busy) return; const f=XS.info||{}; if(!f.found||(f.running||[]).length||f.runningUnknown) return; XS.again=install; const folder=savedFolder(); if(!folder){ fail(2,'no_pack','Export a pack first.'); return; } XS.err=null; XS.replacesBefore=replacesName()||null; XS.busy='install'; XS.pending=null; startInstall(folder,'fivem'); }
function citizen(){ if(XS.busy) return; XS.again=citizen; const folder=savedFolder(); if(!folder){ fail(2,'no_pack','Export a pack first.'); return; } XS.err=null; XS.busy='citizen'; XS.pending=null; startInstall(folder,'citizen'); }
async function startInstall(folder, scope){ XS.prog={p:8,m:'Backing up your current files…'}; render(); XS.instActive=true;
  try{ const k=S.exportKind, replaceDat=scope==='citizen'||(scope!=='mods'&&!(k&&k.includeDat===false)); const r=await MM.bridge.installPack({folder,replaceDat,scope:scope||'both'}); if(r&&r.ignored) return; if(!r) fail(2,'',NO_ANSWER); else if(r.ok===false) fail(2,r.code,r.error); }catch(e){ fail(2,e.code,e.message); } }
async function undo(id){ if(XS.busy) return; XS.again=()=>undo(id); XS.err=null; XS.busy='undo'; XS.instActive=true; XS.prog={p:10,m:'Putting your previous files back…'}; render();
  try{ const r=await MM.bridge.undoInstall(id); if(!r) fail(2,'',NO_ANSWER); else if(r.ok===false) fail(2,r.code,r.error); }catch(e){ fail(2,e.code,e.message); } }
function fail(card,c,m){ XS.busy=null; XS.pending=null; XS.instActive=false; XS.err={card,code:c||null,message:m||''}; render(); }
async function pickFivem(){ try{ const r=await MM.bridge.pickFivemFolder(); if(r&&r.ok===false&&r.error!=='cancelled'){ XS.err={card:2,code:r.code||'wrong_folder',message:r.error}; } else XS.err=null; }catch(e){ if(!/cancel/i.test(e.message||'')) XS.err={card:2,code:e.code||'wrong_folder',message:MM.friendly(e)}; } await recheck(); }
function act(a){ const card=XS.err&&XS.err.card; if(a==='recheck') return recheck(); if(a==='pick') return pickFivem(); if(a==='change') return pickFivem();
  if(a==='retry'){ XS.err=null; return card===1?save():(XS.again||install)(); } /* the step that stopped: an undo is retried as an undo */ if(a==='again') return again(); if(a==='original') return undo('original'); if(a==='backup'){ const p=XS.inst&&XS.inst.backupDir; if(p) MM.bridge.openFolder(p).catch(MM.showError); } }

/* hooks into app.js */
MM.hook('exportClick',()=>{ if(!on()&&!split()) return; open(); return true; });
MM.hook('buildTakeover',()=>{ if(!XS.open) return; XS.busy=null; XS.pending=null; XS.instActive=false; close(); }); // test4b: the build screen shows this export
MM.hook('exportResult',info=>{ if(!XS.open||!XS.pending) return; const p=XS.pending; XS.pending=null;
  if(info&&info.verified===false){
    const why=(MM.plainEngineReason?MM.plainEngineReason(info.engineError||info.message||''):String(info.engineError||info.message||''))||"The pack didn't save. The check failed.";
    fail(p==='save'?1:2,'export_failed', why); return true; }
  if(p==='save'){ XS.busy=null; XS.save=info; XS.c1='done'; render(); return true; }
  if(p==='install'){ startInstall(info.folder); return true; } });
MM.hook('nothingToExport',e=>{ if(!XS.open) return; XS.busy=null; XS.pending=null; XS.instActive=false; XS.view='hub'; if(window.MMExportSplit) window.MMExportSplit.nothing(e); render(); return true; });
MM.hook('exportsChanged',()=>{ if(XS.open&&XS.view==='hub') render(); });
MM.hook('exportError',e=>{ if(!XS.open||!XS.pending) return; const card=XS.pending==='save'?1:2; fail(card,e.code||'export_failed',e.message); return true; });
['setupRequired','licenseRequired'].forEach(h=>MM.hook(h,()=>{ if(XS.open){ XS.busy=null; XS.pending=null; XS.instActive=false; close(); } })); // a gate opened instead: step aside
MM.hook('state',name=>{ if(name==='export-options'){ open('folder'); return true; } if(name==='export-install'){ open('install'); return true; } });
MM.hook('init',()=>{ const br=MM.bridge, prevDone=br.onInstallDone, prevProg=br.onInstallProgress; // after install-ui.js (script order): wrap its handlers while this screen drives an install
  br.onInstallProgress=p=>{ if(MM.jobFromInstall) MM.jobFromInstall(p); if(XS.open&&XS.instActive&&p){ if(p.stage!=='failed'){ XS.prog={p:p.pct||0,m:p.message||''}; const b=document.querySelector('#dlg-xo .xprog'); if(b){ b.querySelector('i').style.width=Math.round(XS.prog.p)+'%'; b.querySelector('span').textContent=XS.prog.m; } } return; } if(prevProg&&prevProg!==MM.jobFromInstall) prevProg(p); };
  br.onInstallDone=async r=>{ if(!(XS.open&&XS.instActive&&r&&r.task)){ if(prevDone) prevDone(r); return; }
    XS.instActive=false; XS.busy=null;
    if(r.ok){ XS.err=null; if(r.task==='install'){ XS.inst=r; XS.lastBackup=r.backupDir; XS.c2='done'; } else { XS.inst=Object.assign({},XS.inst||{},{restored:r.restored||[],undoReplaced:r.replaced||XS.inst&&XS.inst.replaced||[]}); XS.c2='undone'; } }
    else { XS.err={card:2,code:r.code||'install_failed',message:r.message||''}; if(r.task==='install') XS.c2='ready'; }
    try{ XS.state=await br.getInstallState(); XS.info=XS.state.fivem||XS.info; }catch(e){}
    render(); if(window.MMInstall) window.MMInstall.refresh(); }; // keeps the pack menu's later Undo in sync
});
function boot(){ const d=$('dlg-xo'); if(!d) return;
  d.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b||b.disabled) return; const id=b.id;
    if(b.dataset.undo!=null) return undo(b.dataset.undo);
    if(b.dataset.act) return act(b.dataset.act);
    if(b.dataset.ex2Export!=null) return pick(b.dataset.ex2Export);
    ({'xo-back':close,'xo-to-hub':toHub,'xo-done':close,'xo-cancel':()=>setMode('folder'),'xo-to-folder':()=>setMode('folder'),'xo-to-install':()=>setMode('install'),'xo-save':save,'xo-save-again':()=>{ XS.c1='sel'; save(); },
      'xo-open':()=>{ const p=(XS.save&&XS.save.folder)||(S.lastExport&&S.lastExport.folder); if(p) MM.bridge.openFolder(p).catch(MM.showError); },
      'xo-pick':pickFivem,'xo-pick2':pickFivem,'xo-recheck':recheck,'xo-install':install,'xo-citizen':citizen,'xo-undo':()=>undo(''),'xo-restore-orig':()=>undo('original'),
      'xo-open-mods':()=>{ const p=(XS.inst&&XS.inst.target)||(XS.info&&XS.info.modsDir); if(p) MM.bridge.openFolder(p).catch(MM.showError); },
      'xo-install-again':()=>{ XS.c2='ready'; XS.err=null; recheck().then(install); }}[id]||(()=>{}))(); });
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&XS.open) close(); });
  window.addEventListener('focus',()=>{ if(XS.open&&XS.mode==='install'&&!XS.busy&&XS.c2!=='done'&&XS.c2!=='undone') recheck(); }); // Re-check on window focus (no polling)
  window.addEventListener('resize',()=>{ if(XS.open) top(); });
}
if(document.readyState==='complete') boot(); else document.addEventListener('DOMContentLoaded',boot);
window.MMExportOptions={open,close,render,recheck,setMode,pick,toHub,XS,CODE};
})();
