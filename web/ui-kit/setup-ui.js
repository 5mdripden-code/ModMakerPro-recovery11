/* ModMaker first-run setup (contract 1.20.0; coding-contracts/setup-contract.md, host notes kit-1.19-host-notes.md).
   The engine imports the templates it needs from the buyer's OWN GTA V (ModMaker ships no game files).
   3-second screen: detected GTA folder + Change, one Start button, progress, done / one calm line.
   Stages: ready | needs_engine | needs_resetup | needs_gta | needs_templates (+ the deprecated tools stage, below).
   Host messages win when the host sends detail (hostCode / errors[]); our lines are the fallback. Always one calm line.
   1.24.1 (Jay, 4:06 PM PT): the preview/extract tools are BUNDLED in ModMaker Pro; their credit lives only in THIRD-PARTY-NOTICES.txt (host).
   The UI never names them. The old tools step, its links and its copy are gone. Every tools code the host may still send
   (stage needs_codewalker, codes codewalker_*, hostCodes cw_*, caps.codewalkerStep/codewalkerExternal, codewalker.passedBefore) is
   accepted and IGNORED or mapped to ONE generic line, TOOLS_MSG; host detail for those codes is never shown. */
(()=>{
const MM=window.MM; if(!MM) return;
const {S,$,lineMsg}=MM;
const CODE_MSG={ // one calm line per onSetupDone code (used when the host sends no detail)
  engine_missing:"ModMaker's engine files are missing. Reinstall ModMaker.",
  gta_not_found:"Couldn't find GTA V. Pick the folder with GTA5.exe.",
  extractor_not_ready:"Setup can't run in this build yet. Editing and previews still work.",
  extract_failed:"Couldn't copy the templates from GTA V. Nothing was changed.",
  xbox_import_failed:"Couldn't read GTA V's files in this Xbox app (Game Pass) install, even from a copy. Close GTA V and the Xbox app, then try again.",
  game_files_locked:"GTA V's files are in use. Close GTA V, FiveM and the game launcher, then try again.",
  verify_failed:"The copied templates didn't pass the check. Nothing was changed.",
  setup_failed:'Setup stopped. Nothing was changed.' };
const RETRY=new Set(['extract_failed','xbox_import_failed','game_files_locked','verify_failed','setup_failed','disk_full','no_write_access']);
const RESETUP_MSG={ gta_updated:'Game updated. Run setup again.', engine_patch:'ModMaker was updated. Run setup again.', templates_version:'ModMaker was updated. Run setup again.',
  templates_damaged:'Some setup files were damaged. Run setup again.' }; // 1.9.2
const TOOLS_MSG='Preview tools missing. Reinstall ModMaker Pro.'; // 1.24.1: the one line for every deprecated tools code (no action: there is no generic reinstall button)
const isToolsCode=c=>typeof c==='string'&&/^(codewalker_|cw_)/.test(c);
const HOST_TOOLS=['cw_not_found','cw_dll_missing','cw_unreadable','cw_incompatible','cw_check_failed','cw_wrong_version','cw_version_too_old','cw_version_too_new']; // -> TOOLS_MSG
const TOOLS_CODES=['codewalker_not_found','codewalker_wrong_folder','codewalker_too_old']; // -> TOOLS_MSG
const NAMES_TOOL=/code\s*walker|dexyfex/i; // safety net: a host line that names the bundled tools is replaced by TOOLS_MSG
const oneLine0=t=>{ t=String(t||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean)[0]||''; t=t.replace(/^(yptool|killfx):\s*error:\s*/i,''); return t.length>160?t.slice(0,157).replace(/\s+\S*$/,'')+'…':t; };
const oneLine=t=>{ const l=oneLine0(t); return NAMES_TOOL.test(l)?TOOLS_MSG:l; };
const ST={phase:'idle',state:null,code:null,done:null};
const st=()=>ST.state||S.setup||null;
// Templates are the only missing piece and the GTA folder is already known: one copy, then the main UI.
const templatesReady=s=>{ const g=s&&s.gta||{}; return !!s&&!s.ready&&s.stage==='needs_templates'&&!!g.found&&!!g.dir&&s.extractorReady!==false; };
const strip=r=>{ if(!r||typeof r!=='object') return r; const {ok,error,code,hostCode,message,errors,...rest}=r; return rest; };

async function refresh(){ try{ const next=await MM.bridge.getSetupState(); if(ST.phase==='running'||ST.phase==='done') return; ST.state=next; S.setup=ST.state; }catch(e){} render(); }
// 1.9.2: the host found a damaged setup file while the app is open (after a failed export or preview, or just after the start).
async function damaged(){ try{ const next=await MM.bridge.getSetupState(); if(ST.phase==='running'||!next||next.ready) return; ST.phase='idle'; ST.code=null; ST.state=next; S.setup=next; }catch(e){ return; } render(); }
const toolsStage=s=>!!s&&(s.stage==='needs_codewalker'||isToolsCode(s.code)||isToolsCode(s.hostCode)); // deprecated tools stage -> like needs_engine (one line, no Start)
function render(){ const s=st()||{}, ph=ST.phase, g=s.gta||{}, stage=s.stage;
  const busy=ph==='running', done=ph==='done'||(s.ready&&ph!=='error');
  const tools=toolsStage(s)||ST.code&&isToolsCode(ST.code);
  const resetup=stage==='needs_resetup';
  $('setup-sub').textContent=resetup?'ModMaker copies the effect templates from your own GTA V again. Your packs are kept.':'ModMaker copies a few effect templates from your own GTA V. This happens once.';
  $('setup-path').textContent=g.found?g.dir:(g.savedMissing&&g.saved?'Not found: '+g.saved:'GTA V folder not found'); $('setup-path').title=g.dir||g.saved||'';
  $('btn-setup-change').textContent=g.found?'Change':'Browse for folder'; $('btn-setup-change').disabled=busy;
  $('setup-path-row').hidden=done||stage==='needs_engine'||tools;
  $('setup-borrow').hidden=$('setup-path-row').hidden; // 1.21.2: plain-words note on the game-folder step (no marks/logos; 'game' wording)
  let line='';
  if(tools&&!busy&&!done) line=TOOLS_MSG;
  else if(ph==='error') line=errLine();
  else if(!busy&&!done&&stage==='needs_engine') line=s.message||CODE_MSG.engine_missing;
  else if(!busy&&!done&&resetup) line=resetupLine(s);
  else if(!busy&&!done&&stage==='needs_gta') line=s.message||CODE_MSG.gta_not_found;
  else if(!busy&&!done&&templatesReady(s)) line='Your GTA V folder is already set. Copy the effect templates to finish. This happens once.';
  else if(!busy&&!done&&s.extractorReady===false) line=CODE_MSG.extractor_not_ready;
  lineMsg('setup-line',line);
  $('setup-prog').hidden=!busy; $('setup-done').hidden=!done;
  const canStart=!busy&&!done&&stage!=='needs_engine'&&!tools&&!!g.found&&s.extractorReady!==false;
  const go=$('btn-setup-go'); go.hidden=busy||done||stage==='needs_engine'||tools; go.disabled=!canStart;
  go.lastChild.textContent=ph==='error'&&RETRY.has(ST.code)?'Try again':resetup?'Run setup again':templatesReady(s)?'Copy templates':'Start setup';
  const later=$('btn-setup-later'); later.textContent=done?'Done':'Later'; later.classList.toggle('primary',done); later.disabled=busy;
  $('btn-setup-close').hidden=busy;
  $('setup-title').textContent=done?'Setup done':resetup?'Run setup again':templatesReady(s)?'Copy templates from your GTA V':'One-time setup';
  renderReminder(); }
function resetupLine(s){ const r=(s.resetupReasons||[]), one=s.resetupReason; // host 1.20: resetupReason "game" | "modmaker" + resetupReasons[]
  if(one==='game') return RESETUP_MSG.gta_updated; if(one==='modmaker') return RESETUP_MSG.engine_patch; if(one==='damaged') return RESETUP_MSG.templates_damaged;
  return RESETUP_MSG[r.includes('gta_updated')?'gta_updated':r[0]]||RESETUP_MSG.gta_updated; }
function errLine(){ const d=ST.done||{}; if(isToolsCode(ST.code)||isToolsCode(d.hostCode)) return TOOLS_MSG;
  if((d.hostCode||(d.errors&&d.errors.length))&&d.message) return oneLine(d.message); // detailed host message wins
  return CODE_MSG[ST.code]||oneLine(d.message)||'Setup stopped. Nothing was changed.'; }
function renderReminder(){ const s=st(); if(!s||s.ready||!$('dlg-setup').hidden){ lineMsg('setup-msg',''); return; }
  const resetup=s.stage==='needs_resetup';
  $('btn-setup-open').lastChild.textContent=resetup?'Run setup again':'Finish setup';
  lineMsg('setup-msg',resetup?resetupLine(s):(ST.remind?'Finish setup first. Exporting needs a one-time setup.':'')); }
function setProg(p,m){ $('setup-bar').style.setProperty('--p',(p||0)+'%'); $('setup-stage').textContent=oneLine(m); }
function open(){ MM.closeDialog&&MM.closeDialog(); const s=st()||{};
  if(ST.phase!=='running'&&!s.ready){ ST.phase=ST.phase==='error'?'error':'idle'; }
  $('lic-scrim').hidden=false; $('dlg-setup').hidden=false; render(); refresh(); }
function close(){ if(ST.phase==='running') return; $('dlg-setup').hidden=true; $('lic-scrim').hidden=true; const s=st(); ST.remind=!!(s&&!s.ready); renderReminder(); }
async function start(){ const s=st()||{}; ST.phase='running'; ST.code=null; ST.done=null; setProg(2,'Starting…'); render();
  const opt={}; if(s.gta&&s.gta.dir) opt.gtaDir=s.gta.dir; // 1.24.1: codewalkerDir is never sent (tools are bundled)
  try{ const r=await MM.bridge.runFirstRunSetup(opt); if(r&&r.ok===false){ ST.phase='error'; ST.code=r.code||'setup_failed'; ST.done=r; render(); } }
  catch(e){ ST.phase='error'; ST.code=e.code||'setup_failed'; ST.done=Object.assign({message:MM.friendly(e)},e.data||{}); render(); } }
async function pick(){ try{ const r=await MM.bridge.pickGtaFolder(); if(r){ ST.state=strip(r); S.setup=ST.state; } if(ST.phase==='error'&&ST.code==='gta_not_found') ST.phase='idle'; }
  catch(e){ if(!/cancel/i.test(e.message||'')){ ST.phase='error'; ST.code=null; ST.done={message:e.message}; } } render(); }
function onProgress(p){ if(!p||p.task&&p.task!=='setup') return; if(p.stage==='failed') return; setProg(p.pct,p.stage==='codewalker'?'Checking preview tools…':p.message); } // 1.24.1: the old tools stage gets a neutral line
function onDone(r){ if(!r) return; const state=strip(r); ST.state=state; S.setup=state; ST.done=r;
  if(r.ok&&state.ready){ ST.phase='done'; ST.remind=false; $('setup-done-sub').textContent=state.templates&&state.templates.dir?'Templates saved in '+state.templates.dir:'';
    if(ST.autoClose){ ST.autoClose=false; close(); MM.toast(r.message||'Setup done. You can export now.','ok',3000); }
    else if($('dlg-setup').hidden) MM.toast(r.message||'Setup done. You can export now.','ok',3000);
    if(typeof MM.HOOK==='function') MM.HOOK('setupReady', state); }
  else { ST.phase='error'; ST.code=r.code||'setup_failed'; if($('dlg-setup').hidden){ ST.remind=true; } }
  render(); }

MM.hook('init',app=>{ const br=MM.bridge; br.onSetupProgress=onProgress; br.onSetupDone=onDone;
  ST.state=app&&app.setup||null; S.setup=ST.state; if(ST.state&&!ST.state.ready){ open();
    if(templatesReady(ST.state)&&ST.phase!=='running'){ ST.autoClose=true; start(); } } });
// Export is never stopped here: the host runs the one-time setup inline and then this export, or answers
// gta_path_invalid / setup_required, which opens the folder picker below (setupRequired).
MM.hook('beforeExport',()=>{ ST.remind=false; renderReminder(); }); // the old "Finish setup first" line goes; nothing is blocked
MM.hook('setupRequired',d=>{ if(d&&d.setup){ ST.state=d.setup; S.setup=d.setup; }
  const g=(d&&d.setup&&d.setup.gta)||{};
  // No game folder (detection failed or the saved one is gone): open setup on its Browse for folder picker.
  if(d&&(d.code==='gta_path_invalid'||(d.setup&&d.setup.stage==='needs_gta')||g.savedMissing)){ ST.remind=false; open(); return true; }
  ST.remind=true; renderReminder(); });
MM.hook('state',name=>{ if(name==='setup'){ open(); return true; } });
function boot(){
  $('btn-setup-close').addEventListener('click',close); $('btn-setup-later').addEventListener('click',close);
  $('lic-scrim').addEventListener('click',()=>{ if(!$('dlg-setup').hidden) close(); });
  $('btn-setup-go').addEventListener('click',start); $('btn-setup-change').addEventListener('click',pick);
  $('btn-setup-open').addEventListener('click',()=>{ ST.remind=false; open(); });
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&!$('dlg-setup').hidden) close(); });
}
if(document.readyState==='complete') boot(); else document.addEventListener('DOMContentLoaded',boot);
window.MMSetup={open,close,refresh,damaged,ST,CODE_MSG,RESETUP_MSG,TOOLS_MSG,HOST_TOOLS,TOOLS_CODES,isToolsCode};
})();
