/* 1.7: a failure never dead-ends (Jay, Dec 10 2026). Each failure code has one next step (docs/FAILURE-NEXT-STEP.md);
   the host adds nextStep / errorCode to every failure (modmaker/failure_next.py) and the server's next_step wins on
   new responses. Older hosts and responses only have a code, so NEXT below maps it.
   One small dialog (#dlg-fail, the same .pop.dlg / .btn as the other dialogs): one plain sentence, the short code with
   Copy, and the button that fixes it. Account, licence, trial and plans steps open their existing screens. */
(function(){
'use strict';
const NEXT={signup_required:'signup',signin_required:'signup',session_expired:'signup',install_other_account:'other_account',
  discord_required:'link_discord',email_unverified:'verify_email',email_missing:'verify_email',trial_not_started:'start_trial',
  license_inactive:'activate',license_required:'activate',unactivated:'activate',expired:'activate',revoked:'activate',
  deactivated:'activate',suspended:'activate',paused:'activate',key_other_account:'activate',
  free_export_used:'plans',free_export_ended:'plans',trial_ended:'plans',trial_used:'plans',
  rate_limited:'retry_after',trial_rate_limited:'retry_after',release_limit:'retry_after',could_not_check:'retry_after',
  unavailable:'retry_after',trial_busy:'retry_after',too_late:'retry_after',unknown_token:'retry_after',not_reserved:'retry_after',
  busy:'release_retry',pack_write_failed:'retry_install',blocked_by_windows:'unblock_help',
  recipe_replayed:'retry_after',export_offline:'retry_online',trial_offline:'retry_online',skipped:'retry_online',bundle_mismatch:'reinstall',
  bad_request:'try_again',forbidden:'try_again',no_keys:'try_again',bad_sig:'try_again',malformed:'try_again',old_kid:'try_again',
  recipe_required:'try_again',design_mismatch:'try_again'};
const OWN={clock_wrong:'try_again'};   // the host sends no step for it; the page still never makes it the key window
/* 1.8.8 (customer 4oh7): these are not licence, key or trial problems, so no server next_step may turn them into the key window. */
const NO_KEY_STEP=/^(retry_after|retry_online|reinstall|try_again|other_account|link_discord|release_retry|verify_email)$/, KEY_STEP=/^(signup|activate|plans|start_trial|)$/;
/* The server's next_step names -> ours. contact_support stays with the page's own error line (message, code, Copy). */
const SERVER={open_signup:'signup',resend_verify:'verify_email',start_trial:'start_trial',open_activate:'activate',open_buy:'plans',
  retry_after:'retry_after',auto_release:'release_retry',retry_or_save:'retry_install',unblock_help:'unblock_help',
  update_app:'update',contact_support:''};
const WAIT_DEFAULT={rate_limited:60,release_limit:900,could_not_check:30,unavailable:30,trial_busy:10,too_late:1,unknown_token:1,not_reserved:1,recipe_replayed:1};
/* 1.8.8: an export limit can be minutes or hours, so say the real wait. No countdown past 15 minutes. */
const AUTO_MAX=900, waitOf=r=>{ const g=r.retryAfterS!=null?r.retryAfterS:r.retry_after_s;
  return Math.max(1,Math.min(r.code==='rate_limited'?86400:AUTO_MAX,(g!=null&&g!==''?+g:WAIT_DEFAULT[r.code])||30)); };
function waitText(r,n){ const c=r.code, w=n||waitOf(r);
  if(c==='rate_limited'&&w>90) return 'Too many exports. Try again in '+Math.ceil(w/60)+' min.';
  if(c==='could_not_check'||c==='unavailable') return n?'Couldn\u2019t reach the server. Trying again in '+n+' s.':'Couldn\u2019t reach the server. Try again in a minute.';
  if(c==='trial_busy'||c==='too_late'||c==='unknown_token'||c==='not_reserved'||c==='recipe_replayed') return n?'Starting the export again in '+n+' s.':'Export again.';
  return n?'Too many exports in a short time. Trying again in '+n+' s.':'Too many exports in a short time. Try again in a minute.'; }
const COPY={
  blocked_by_windows:"Windows blocked a ModMaker file, so the pack wasn't built. Your settings and PNGs are fine.",
  rate_limited:'Too many exports in a short time.', busy:'Another export was still running.',
  email_unverified:'Verify your email to export. We sent you a link.',
  pack_write_failed:"The pack couldn't be saved into FiveM."};
const OFFLINE_T='Couldn\u2019t reach StreamProofed, so nothing was built. Check your internet, then try again.';
const CLOCK_T='This PC\u2019s date or time looks wrong. Set the clock to the right time, then try again.';
const REFUSED_T='StreamProofed didn\u2019t accept this export, so nothing was built. Try again. If it happens again, press Copy and send it to support.';
const FILES_T='ModMaker\u2019s files don\u2019t match the official release';
const FILES_WHY='A file in the install folder is missing or changed. Most often antivirus removed it, or files from another copy of ModMaker are mixed in.';
const FILES_DO=['Close ModMaker and run the installer again. Your designs and settings are kept.','If this comes back, look for ModMaker in your antivirus history and restore the file.'];
const LOCKED_T='Another program is using ModMaker\u2019s files, so they could not be checked. Try again in a moment.';
const SITE='https://streamproofed.com/modmaker';   // the product page the app already opens (license-ui.js, discord-gate.js)
const ANSWER_T='The answer from StreamProofed couldn\u2019t be checked, so nothing was built. Try again. If it happens again, update ModMaker or press Copy and send it to support.';
// 1.7.5 (Q7): never tell anyone to turn Smart App Control off. Windows can't turn it back on without a reinstall.
// Signed files are the real fix; until then: update, Microsoft's help, or StreamProofed support with the copied error.
const UNBLOCK=['Update ModMaker Pro to the newest version, then retry.',
  'Still blocked? Press Microsoft help to learn about Smart App Control.',
  'Or press Copy and send the error to StreamProofed support.'];
const UNBLOCK_HELP='https://support.microsoft.com/windows/what-is-smart-app-control-285ea03d-fa88-4d56-882e-6698afdb7003';
const MANUAL=['Open the folder with your pack.','Copy the .rpf file.','Paste it into FiveM Application Data \u203a mods (%LOCALAPPDATA%\\FiveM\\FiveM.app\\mods).',
  'Restart FiveM.'];
/* 1.8.9 this PC stopped the export before it was built (host: modmaker/preflight.py). One sentence, one fix. */
const PRE={
  free_space:{label:'Free up space',body:'Your design is kept. The button clears ModMaker\u2019s old build files. If that isn\u2019t enough, it opens Windows storage settings.'},
  allow_write:{label:'Open Windows Security',body:'Your design is kept. This can happen when Windows Security protects the folder.',
    steps:['In Windows Security, open Ransomware protection.','Under Controlled folder access, choose Allow an app and add ModMaker Pro.','Come back and press Try again.']},
  pick_fivem:{label:'Find FiveM',body:'It is the folder with FiveM.exe and FiveM.app in it.'},
  retry:{label:'',body:'Your design is kept.'}};
const AUTO_WINDOW_MS=60000, BUSY_WAIT_MS=3000;
const tried={}; let timer=0, cur=null, back=null;
const M=()=>window.MM||{}; const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function stepOf(r){ r=r||{}; const g=r.nextStep||r.next_step, own=NEXT[r.code]||OWN[r.code]||'';
  if(g){ const s=SERVER.hasOwnProperty(g)?SERVER[g]:g; if(!(NO_KEY_STEP.test(own)&&KEY_STEP.test(s))) return s; } return own; }
function owns(r){ const s=stepOf(r); return !!s&&HANDLERS.hasOwnProperty(s); }
function canAuto(kind){ const t=tried[kind]; return !t||Date.now()-t>AUTO_WINDOW_MS; }
function ok(kind){ delete tried[kind]; }
function sentence(r){ if(r.code==='email_unverified'&&(r.verify_sent===false||r.verifySent===false)) return 'Verify your email to export. Press Resend email for a new link.';
  if(r.code==='bundle_mismatch') return r.unreadable?(r.error||r.reason||LOCKED_T):FILES_T;
  return COPY[r.code]||r.error||r.message||r.reason||'That didn\u2019t work.'; }
function filesLine(r,max){ const all=Array.isArray(r.changed)?r.changed:[]; if(!all.length) return '';
  const extra=Array.isArray(r.extra)?r.extra:[], few=all.slice(0,max), more=Math.max(+r.changedCount||0,all.length)-few.length;
  return 'Files: '+few.map(f=>f+(extra.indexOf(f)>=0?' (extra file)':'')).join(', ')+(more>0?' and '+more+' more':''); }
function details(r){ return ['ModMaker Pro','Code: '+(r.errorCode||'-')+' ('+(r.code||'-')+')',
  'What happened: '+sentence(r), r.causeCode?'Cause: '+r.causeCode:'', filesLine(r,10), r.detail?'Detail: '+r.detail:'',
  'Time: '+new Date().toISOString()].filter(Boolean).join('\n'); }

function el(){ let d=$('dlg-fail'); if(d) return d;
  d=document.createElement('div'); d.className='pop dlg mm-fail'; d.id='dlg-fail'; d.hidden=true;
  d.setAttribute('role','alertdialog'); d.setAttribute('aria-modal','true'); d.setAttribute('aria-labelledby','fail-t'); d.setAttribute('aria-describedby','fail-b');
  d.innerHTML='<button type="button" class="ib icon dlg-x" id="fail-x" aria-label="Close">\u00d7</button>'
    +'<p class="mm-fail-t" id="fail-t"></p><p class="mm-fail-b" id="fail-b" hidden></p><p class="mm-fail-b mm-fail-n" id="fail-n" hidden></p><ol class="mm-fail-s" id="fail-s" hidden></ol>'
    +'<div class="mm-fail-c"><span id="fail-c"></span><button type="button" class="btn sm" id="fail-copy">Copy</button></div>'
    +'<div class="dlg-foot" id="fail-foot" style="display:flex;flex-wrap:wrap;gap:10px;justify-content:flex-end"></div>';
  document.body.appendChild(d);
  d.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return;
    if(b.id==='fail-x') return close();
    if(b.id==='fail-copy') return copy();
    const a=cur&&cur.actions&&cur.actions[b.dataset.act]; if(a) a(b); });
  document.addEventListener('keydown',e=>{ if(d.hidden) return; if(e.key==='Escape'){ close(); return; }
    if(e.key!=='Tab') return; const f=[...d.querySelectorAll('button:not([disabled])')]; if(!f.length) return; // Tab stays in the dialog
    const at=f.indexOf(document.activeElement); if(at<0||(e.shiftKey?at===0:at===f.length-1)){ e.preventDefault(); f[e.shiftKey?f.length-1:0].focus(); } });
  const sc=$('lic-scrim'); if(sc) sc.addEventListener('click',e=>{ if(d.hidden) return; e.stopImmediatePropagation(); close(); },true);
  return d; }
function show(r, o){ const d=el(); clearInterval(timer); if(d.hidden) back=document.activeElement; cur={r:r,actions:{}};
  $('fail-t').textContent=o.text||sentence(r);
  if(d.classList) d.classList.toggle('roomy',!!o.body);
  [['fail-b',o.body],['fail-n',o.files]].forEach(x=>{ const p=$(x[0]); if(p){ p.hidden=!x[1]; p.textContent=x[1]||''; } });
  $('fail-c').textContent='Code: '+(r.errorCode||r.code||'MM-X900');
  const s=$('fail-s'); s.hidden=!(o.steps&&o.steps.length); s.innerHTML=(o.steps||[]).map(x=>'<li>'+esc(x)+'</li>').join('');
  $('fail-foot').innerHTML=(o.buttons||[]).map((b,i)=>{ cur.actions['a'+i]=b.run;
    return '<button type="button" class="btn sm'+(b.primary?' primary':'')+'" data-act="a'+i+'"'+(b.id?' id="'+b.id+'"':'')+'>'+esc(b.label)+'</button>'; }).join('');
  const sc=$('lic-scrim'); if(sc) sc.hidden=false; d.hidden=false;
  const f=d.querySelector('.dlg-foot .primary')||$('fail-copy'); if(f) f.focus(); return true; }
function close(){ clearInterval(timer); const d=$('dlg-fail'); const was=d&&!d.hidden; if(d) d.hidden=true; cur=null;
  if(was&&back&&back!==document.body&&back.focus) try{ back.focus(); }catch(e){} back=null;
  if(was&&d.contains&&d.contains(document.activeElement)){ const x=$('btn-export'); document.activeElement.blur(); if(x) x.focus(); } // what had the focus is gone (the build screen)
  const sc=$('lic-scrim'), busy=['dlg-activate','dlg-install','dlg-claim','dlg-tester'].some(id=>$(id)&&!$(id).hidden);
  if(sc&&!busy) sc.hidden=true; }
async function copy(){ if(!cur) return; const t=details(cur.r);
  try{ await M().bridge.copyText(t); M().toast&&M().toast('Copied','ok',1400); }
  catch(e){ try{ await navigator.clipboard.writeText(t); }catch(_){} } }
const say=(t,k)=>{ if(M().toast) M().toast(t,k||'info',4200); };
function again(r,ctx,text){ const b=[{label:'Close',run:close}];
  if(ctx&&ctx.retry) b.push({label:'Try again',primary:true,run:()=>{ close(); ctx.retry(); }}); else b[0].primary=true;
  return show(r,{text:text,buttons:b}); }
function openLink(u){ return Promise.resolve().then(()=>M().bridge.openExternal(u)).then(x=>{ if(x&&x.ok===false) throw x; }).catch(()=>say('Couldn\u2019t open the browser. Go to '+SITE,'err')); }
function openLogs(){ return Promise.resolve().then(()=>M().bridge.openLogFolder()).then(x=>{ if(x&&x.ok===false) throw x; say('Log folder opened. Attach modmaker.log when you contact us.'); }).catch(()=>say('Couldn\u2019t open the log folder.','err')); }
function fire(n,p){ return M().fire?M().fire(n,p):undefined; }

const HANDLERS={
  signup(r){ fire('licenseRequired',Object.assign({},r,{code:'signup_required'})); return true; },
  start_trial(r){ fire('claimTrial',r); return true; },
  activate(r){ fire('licenseRequired',Object.assign({},r,{code:'license_required'})); return true; },
  plans(r){ fire('licenseRequired',r); return true; }, // the activate dialog shows the plans with the refusal line
  verify_email(r,ctx){ if((r.needsEmail||r.needs_email||r.code==='email_missing')&&window.MMAccount&&MMAccount.open){ MMAccount.open('add-email'); return true; }
    return show(r,{buttons:[
      {label:'Resend email',run:async b=>{ b.disabled=true; let x={}; try{ x=await M().bridge.resendVerify({}); }catch(e){ x=(e&&e.data)||{ok:false}; }
        b.disabled=false; $('fail-t').textContent=x&&x.ok!==false?(x.message||'Sent. Check your email for the link.'):(x.error||'Couldn\u2019t send it. Try again.'); }},
      {label:'I\u2019ve verified',primary:true,run:async b=>{ b.disabled=true; let x={}; try{ x=await M().bridge.refreshAccount({}); }catch(e){ x={}; }
        b.disabled=false; const a=(x&&x.account)||{};
        if(a.emailVerified){ close(); if(ctx&&ctx.retry) ctx.retry(); else say('Email verified. Export again.','ok'); }
        else $('fail-t').textContent='Not verified yet. Open the link in the email, then press I\u2019ve verified.'; }}]}); },
  retry_online(r,ctx){ return again(r,ctx,OFFLINE_T); },
  try_again(r,ctx){ return again(r,ctx,r.code==='bad_request'||r.code==='forbidden'?REFUSED_T:r.code==='clock_wrong'?CLOCK_T:ANSWER_T); },
  /* the app's own files differ from the release (modmaker/bundle_hash.py). Not a licence problem, and a reinstall is the fix. */
  reinstall(r,ctx){ const log={label:'Open log folder',run:openLogs};
    if(r.unreadable) return show(r,{text:sentence(r),buttons:[{label:'Close',run:close},log].concat(ctx&&ctx.retry?[{label:'Try again',primary:true,run:()=>{ close(); ctx.retry(); }}]:[])});
    const L=(M().S||{}).license, key=!!(L&&L.licensed);
    return show(r,{text:FILES_T,body:FILES_WHY+(key?' Your key is fine and doesn\u2019t need entering again.':' This is not about a key or your free trial.'),files:filesLine(r,3),steps:FILES_DO,
      buttons:[{label:'Close',run:close},log,{label:'Download the installer again',primary:true,run:()=>openLink(/^https:\/\/[^\s]+$/.test(r.reinstallUrl||'')?r.reinstallUrl:SITE)}]}); },
  preflight(r,ctx){ const p=r.preflight||{}, f=PRE[p.fix]||PRE.retry, again=ctx&&ctx.retry?()=>{ close(); ctx.retry(); }:null;
    const b=[{label:'Close',run:close}];
    const fix=async btn=>{ btn.disabled=true; let x={};
      try{ x=p.fix==='pick_fivem'?await M().bridge.pickFivemFolder():await M().bridge.preflightFix(p.fix); }catch(e){ x=(e&&e.data)||{ok:false}; }
      btn.disabled=false; if(!cur) return;
      const ready=x&&x.ok!==false&&(p.fix==='pick_fivem'||x.ready);
      if(ready){ if(again) return again(); close(); return say('Fixed. Export again.','ok'); }
      if(x&&x.ok===false&&x.error!=='cancelled') say(p.fix==='pick_fivem'?(x.error||'That folder isn\u2019t FiveM.'):'Couldn\u2019t open Windows settings. Open them from the Start menu.','err'); };
    if(again) b.push({label:'Try again',primary:!f.label,id:'fail-again',run:again});
    if(f.label) b.push({label:f.label,primary:true,id:'fail-fix',run:fix});
    if(b.length===1) b[0].primary=true;
    const own=!r.code||!p.code||r.code===p.code;     // the build screen's code can be a wider one than the check's
    return show(own?r:Object.assign({},r,{code:p.code,errorCode:p.code}),{text:r.error||r.message||r.reason,body:f.body,steps:f.steps,buttons:b}); },
  other_account(r){ return show(r,{text:sentence(r),buttons:[{label:'Close',run:close},{label:'Sign in',primary:true,run:()=>{ close();
    if(window.MMReskin&&MMReskin.openSignIn) MMReskin.openSignIn('login'); else if(window.MMAccount&&MMAccount.open) MMAccount.open('signin'); }}]}); },
  link_discord(r){ const G=window.MMDiscordGate, g=r.discordGate||((M().S||{}).license||{}).discordGate; // the Link Discord screen (discord-gate.js)
    if(G&&G.render&&G.decide&&G.decide(g,{}).show){ G.local.grace=false; if(!G.local.err) G.local.err=String(r.error||r.reason||''); G.render(); return true; }
    return show(r,{text:'Link your Discord in your account to export.',buttons:[{label:'OK',primary:true,run:close}]}); },
  retry_after(r,ctx){ const kind=(ctx&&ctx.kind)||'export';
    let left=waitOf(r);
    if(!(ctx&&ctx.retry)||!canAuto(kind)||left>AUTO_MAX) return show(r,{text:waitText(r,0),buttons:[{label:'OK',primary:true,run:close}]});
    show(r,{text:waitText(r,left),buttons:[{label:'Cancel',run:close}]});
    timer=setInterval(()=>{ left-=1; if(!cur){ clearInterval(timer); return; }
      if(left>0){ $('fail-t').textContent=waitText(r,left); return; }
      clearInterval(timer); tried[kind]=Date.now(); close(); ctx.retry(); },1000);
    return true; },
  release_retry(r,ctx){ const kind=(ctx&&ctx.kind)||'export';
    if(!(ctx&&ctx.retry)||!canAuto(kind)) return show(r,{text:'Another export is still running. Wait for it to finish, then retry.',
      buttons:ctx&&ctx.retry?[{label:'Retry',primary:true,run:()=>{ close(); ok(kind); ctx.retry(); }}]:[{label:'OK',primary:true,run:close}]});
    tried[kind]=Date.now(); say('Another export was still running. Trying again\u2026');
    Promise.resolve().then(()=>M().bridge.releaseStaleBusy&&M().bridge.releaseStaleBusy()).catch(()=>null)
      .then(()=>setTimeout(()=>ctx.retry(),BUSY_WAIT_MS));
    return true; },
  retry_install(r,ctx){ const kind=(ctx&&ctx.kind)||'install';
    if(ctx&&ctx.retry&&canAuto(kind)){ tried[kind]=Date.now(); say('Saving the pack again\u2026'); setTimeout(()=>ctx.retry(),800); return true; }
    const S=M().S||{}, folder=(S.lastExport&&S.lastExport.folder)||'';
    const b=folder?[{label:'Open folder',run:()=>{ Promise.resolve(M().bridge.openFolder(folder)).catch(()=>{}); }}]:[];
    if(ctx&&ctx.retry) b.push({label:'Retry',primary:true,run:()=>{ close(); ok(kind); ctx.retry(); }});
    return show(r,{text:sentence(r)+' Add it yourself:',steps:MANUAL,buttons:b}); },
  unblock_help(r,ctx){ const b=[{label:'Microsoft help',run:()=>{ Promise.resolve(M().bridge.openExternal(UNBLOCK_HELP)).catch(()=>{}); }}];
    if(ctx&&ctx.retry) b.push({label:'Retry',primary:true,run:()=>{ close(); ctx.retry(); }});
    return show(r,{text:COPY.blocked_by_windows,steps:UNBLOCK,buttons:b}); }
};
/* route(result, {kind, retry}) -> true when this module took the failure. */
function route(r,ctx){ r=r||{}; const s=stepOf(r); const h=HANDLERS[s]; if(!h) return false;
  try{ return h(r,ctx||{})!==false; }catch(e){ console.warn('[ModMaker] failure route',e); return false; } }
/* The line after launch when the app's own files differ (host: getFileCheck, onFileCheck once). Dismissed = gone until the next start. */
let checked=null, dismissed=false;
function fileCheck(c){ const l=$('files-msg'); if(!l||!c||!c.differs||dismissed) return; checked=c.files||{code:'bundle_mismatch'};
  $('files-msg-text').textContent=FILES_T+', so exports won\u2019t work yet.'; l.hidden=false; }
function wireCheck(){ const b=M().bridge, l=$('files-msg'); if(!b||!l) return; b.onFileCheck=fileCheck;
  $('btn-files-open').addEventListener('click',()=>route(checked,{kind:'startup'}));
  $('btn-files-x').addEventListener('click',()=>{ dismissed=true; l.hidden=true; });
  if(typeof b.getFileCheck==='function') Promise.resolve().then(()=>b.getFileCheck()).then(fileCheck).catch(()=>{}); }
if(window.MM&&MM.hook) MM.hook('wire',wireCheck);
/* A tool's page asks this first with a refused export: true when the preflight stopped it and its dialog is open. */
function preflight(r,kind,retry){ return !!(r&&r.preflight)&&route(r,{kind:kind,retry:retry}); }
window.MMFail={route,preflight,owns,stepOf,ok,close,copy,details,NEXT,SERVER,show:(r,o)=>show(r||{},o||{})};
})();
