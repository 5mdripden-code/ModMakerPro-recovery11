/* ModMaker Pro: build loading screen (MOCKUP, 2026-11-03). Shown while a pack builds so the wait never looks like a crash.
   Bridge (contract.json "buildProgress"): calls startBuild(config) / cancelBuild(buildId) / retryBuild(buildId);
   Qt signals onBuildStarted / onBuildStep / onBuildStepDone / onBuildFailed / onBuildDone
   (wire aliases build.started / build.step / build.stepDone / build.failed / build.done).
   Steps: check, textures, particles, pack, verify, done. Gated by caps.buildProgress; off = the 1.2.3 export flow is untouched.
   Public: window.MMBuild.start(config), .state(). */
'use strict';
(function(){
// REAL BUILD: add these names to the CALLS / EVENTS lists inside app.js (they're private to its IIFE, so this kit can't).
// In the browser kit, wire() below wraps the mock directly; mock events already reach bridge[evt] by name.
const BUILD_CALLS=['startBuild','cancelBuild','retryBuild'], BUILD_EVENTS=['onBuildStarted','onBuildStep','onBuildStepDone','onBuildFailed','onBuildDone'];
function shimCalls(br){ BUILD_CALLS.forEach(n=>{ if(typeof br[n]==='function') return;
  br[n]=(...a)=>{ const mk=window.mockBridge; if(br.kind!=='mock'||!mk||typeof mk[n]!=='function') return Promise.reject(Object.assign(new Error('bridge.'+n+' is not available'),{code:'engine_missing'}));
    return Promise.resolve().then(()=>mk[n](...a)).then(r=>{ if(r&&typeof r==='object'&&r.error) throw Object.assign(new Error(r.error),{code:r.code,data:r}); return r; }); }; }); }
const STEPS=[ // default labels + weights for the overall bar; the host's build.started list wins
  {id:'check',label:'Check settings and PNGs',weight:5},
  {id:'textures',label:'Prepare textures',weight:20},
  {id:'particles',label:'Build particles',weight:45},
  {id:'pack',label:'Pack the .rpf file',weight:15},
  {id:'verify',label:'Verify the pack',weight:13},
  {id:'done',label:'Save and finish',weight:2}];
const STALL_MS=10000;
// The true licence, key and trial refusals: the key window. Same list as build_session.LICENCE_REFUSALS minus trial_ended and trial_required.
const CLAIM_REFUSALS=['license_inactive','device_mismatch','expired','unactivated','unknown','revoked','suspended','paused','deactivated',
  'device_limit','free_export_ended','trial_not_started','trial_key_pending','trial_used','trial_off'];
// 1.8.8 (customer 4oh7): every other refusal. Never the key window; failure-next.js shows what to do. Same list as failure_next.NOT_LICENCE.
const NOT_LICENCE=['bundle_mismatch','trial_offline','export_offline','unavailable','could_not_check','skipped','bad_request','forbidden','no_keys','bad_sig',
  'malformed','old_kid','recipe_required','design_mismatch','unknown_token','not_reserved','too_late','recipe_replayed','rate_limited',
  'trial_rate_limited','busy','clock_wrong','hwid_incomplete','email_unverified','install_other_account','discord_required'];
const CODES={ // plain-language fallbacks when the host sends no reason
  settings_invalid:'A setting is out of range. Go back to the editor and check the highlighted control.',
  png_invalid:"One of your PNGs couldn't be read. Re-save it as a normal PNG and drop it in again.",
  png_too_large:'A picture is too big. Use a PNG up to 2048 px and 8 MB.',
  layer_cap:'This design uses more than the 7 effect layers the game allows. Turn one layer off and retry.',
  texture_failed:"The textures couldn't be prepared. Retry; if it happens again, copy the details for support.",
  particles_failed:'The particle builder stopped. Retry; if it happens again, copy the details for support.',
  pack_write_failed:"Couldn't write the pack file. Another program may have it open, or the folder is read-only.",
  disk_full:'The disk is full. Free some space and retry.',
  verify_failed:"The pack didn't reopen cleanly, so nothing was saved. Retry the build.",
  engine_missing:'Part of ModMaker is missing. Reinstall ModMaker Pro.',
  internal_error:'Something went wrong inside ModMaker. Retry, or copy the details for support.',
  setup_failed:'The one-time setup stopped, so nothing was exported. Retry, or copy the details for support.',
  templates_damaged:'Some setup files were damaged. Run setup again.',
  build_running:'Another build is still running. Wait for it to finish, then retry.'};
// 1.7.5 (Q2, Katsu SP-ISSUE-017): a failure that is not a settings or PNG problem is titled with its real reason,
// never "Stopped at 'Check settings and PNGs'". The step name stays as detail on the progress line.
const TITLES={
  build_running:'Another build is still running',     // the reason line below says to wait, then retry
  internal_error:'Something went wrong inside ModMaker',
  engine_missing:'Part of ModMaker is missing',
  blocked_by_windows:'Windows blocked a ModMaker file',
  disk_full:'The disk is full',
  setup_failed:'The one-time setup stopped',
  templates_damaged:'Setup needs to run again',       // the button runs it and then this build (the host does both)
  unknown_build:'There is no build to retry'};
function failTitle(f){ const fs=B.steps[idx(f&&f.stepId)];
  const t=f&&TITLES[f.code]; if(t) return t;
  return fs?'Stopped at “'+fs.label+'”':'The build stopped'; }
let M,$,root;
// 1.2.4 (m7): after Install to FiveM the screen turns into the full "Installed, restart the game" Done view.
// Set INSTALLED_UI='toast' to go back to 1.30.0's toast-only install message (Jay: view chosen Nov 3).
const INSTALLED_UI='view';
const B={state:'idle',buildId:null,steps:[],cur:null,pct:{},doneAt:{},t0:0,tEnd:0,last:0,timer:0,fail:null,result:null,config:null,installed:false};
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const clock=ms=>{ const s=Math.max(0,Math.floor(ms/1000)); return Math.floor(s/60)+':'+String(s%60).padStart(2,'0'); };
const icon=(n,s,w)=>M.ic(n,s||14,w||2.4);
function packName(){ return (B.config&&B.config.packName)||(M.S.params&&M.S.params['pack-name'])||'Your pack'; }
function kindLabel(){ const k=(B.config&&B.config.kind)||'bloodfx'; return k==='tracers'?'Tracers':k==='killfx'?'Kill FX':'Blood FX'; }

function build(){
  const d=document.createElement('section'); d.id='bp'; d.hidden=true; d.setAttribute('role','dialog'); d.setAttribute('aria-modal','true'); d.setAttribute('aria-labelledby','bp-title');
  // 1.7.5 Q4: everything but the footer is in .bp-body, the part that scrolls; the footer (Cancel build / Retry / Install) stays pinned
  // at the bottom of the card, so at 150 / 200 % scale Cancel build is never below the fold
  d.innerHTML=`<div class="bp-card"><div class="bp-body" id="bp-body">
  <div class="bp-h"><div class="bp-badge" id="bp-badge" aria-hidden="true"></div>
    <div class="bp-ht"><div class="bp-kicker" id="bp-kicker"></div><h2 id="bp-title"></h2><div class="bp-sub" id="bp-sub"></div></div>
    <div class="bp-time"><span>Elapsed</span><b id="bp-elapsed">0:00</b></div></div>
  <div class="bp-overall"><div class="bp-ol"><span id="bp-ol-text" aria-live="polite"></span><b id="bp-ol-pct">0%</b></div>
    <div class="bp-bar" id="bp-bar" role="progressbar" aria-label="Overall progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div></div>
  <ol class="bp-steps" id="bp-steps"></ol>
  <div class="bp-stall" id="bp-stall" role="status" hidden></div>
  <div class="bp-err" id="bp-err" role="alert" hidden><p class="bp-err-r" id="bp-err-r"></p><div class="bp-err-c" id="bp-err-c"></div>
    <details id="bp-err-more"><summary>Technical details</summary><pre id="bp-err-d"></pre></details></div>
  <div class="bp-done" id="bp-done" hidden><div class="bp-path"><i data-ic="folder" data-s="15"></i><span id="bp-path"></span><button class="ib icon" id="bp-copy-path" aria-label="Copy path"><i data-ic="copy" data-s="13"></i></button></div><div class="bp-files" id="bp-files"></div></div>
  </div><div class="bp-foot" id="bp-foot"></div></div>`;
  (document.getElementById('app')||document.body).appendChild(d); root=d; M.injectIcons(d);
  d.addEventListener('click',onClick);
}
function rowHTML(s,i){ return `<li class="bp-s" id="bp-s-${esc(s.id)}" data-step="${esc(s.id)}" data-state="waiting"><span class="bp-si"><span>${i+1}</span></span>
  <span class="bp-sb"><b>${esc(s.label)}</b><small class="bp-sd"></small><span class="bp-sm"><i></i></span></span><span class="bp-ss">Waiting</span></li>`; }
function sameSteps(list){
  if(!B.steps||B.steps.length!==list.length) return false;
  for(let i=0;i<list.length;i++) if(B.steps[i].id!==list[i].id||B.steps[i].label!==list[i].label) return false;
  return true; }
function setSteps(list){ const next=(list&&list.length?list:STEPS).map(s=>Object.assign({weight:(STEPS.find(d=>d.id===s.id)||{}).weight||10},s));
  // Rebuilding the step list restarts every icon. The same steps stay mounted.
  const box=$('bp-steps'), kids=box&&box.children;
  if(sameSteps(next)&&box&&kids&&kids.length===next.length){ B.pct={}; B.doneAt={}; B.cur=null; return; }
  B.steps=next;
  $('bp-steps').innerHTML=B.steps.map(rowHTML).join(''); B.pct={}; B.doneAt={}; B.cur=null; }
function idx(id){ return B.steps.findIndex(s=>s.id===id); }
function overall(){ const tot=B.steps.reduce((a,s)=>a+s.weight,0)||1; let got=0;
  B.steps.forEach(s=>{ if(B.doneAt[s.id]!=null) got+=s.weight; else if(s.id===B.cur) got+=s.weight*Math.min(100,B.pct[s.id]||0)/100; });
  return B.state==='done'?100:Math.min(99,Math.round(got/tot*100)); }
function paintRow(id,state,live,pct){ const li=$('bp-s-'+id); if(!li) return; const prev=li.dataset.state; li.dataset.state=state; const s=B.steps[idx(id)];
  const si=li.querySelector('.bp-si'), ss=li.querySelector('.bp-ss'), sd=li.querySelector('.bp-sd');
  // Replacing the active icon restarts its animation, which reads as a flash on every progress tick.
  if(state==='done'){ if(prev!=='done') si.innerHTML=icon('check',14,3); const t=B.doneAt[id]; ss.textContent='Done'+(t!=null&&t>=1000?' · '+Math.round(t/1000)+' s':''); sd.textContent=''; }
  else if(state==='failed'){ if(prev!=='failed') si.innerHTML=icon('alert',14,2.6); ss.textContent='Failed'; }
  else if(state==='active'){ if(prev!=='active') si.innerHTML='<span></span>'; ss.textContent=(pct==null?'…':Math.round(pct)+'%'); if(live!=null) sd.textContent=live; li.querySelector('.bp-sm').style.setProperty('--p',(pct||0)+'%'); li.setAttribute('aria-current','step'); }
  else if(state==='skipped'){ ss.textContent='Not run'; sd.textContent=''; }
  else { si.innerHTML='<span>'+(idx(id)+1)+'</span>'; ss.textContent='Waiting'; sd.textContent=''; }
  if(state!=='active') li.removeAttribute('aria-current'); }
let badgeMark='', footMark='';
const five=()=>!!(window.MM191&&MM191.on('firstFive'));   // 1.9.1 app191.firstFive
function paintHead(){ const st=B.state, n=B.cur?idx(B.cur)+1:0, s=B.cur?B.steps[idx(B.cur)]:null;
  root.dataset.state=st; const badge=$('bp-badge');
  let mark;
  if(st==='done'&&B.installed&&INSTALLED_UI==='view'){ mark=icon('check',26,3); $('bp-kicker').textContent='Installed';
    $('bp-title').textContent='Installed, restart the game'; $('bp-sub').textContent=packName()+' is in FiveM. Restart FiveM to load it.';
    if(five()){ $('bp-title').textContent=MM191.DONE; $('bp-sub').textContent=packName()+' is in FiveM.'; } }
  else if(st==='done'){ mark=icon('check',26,3); $('bp-kicker').textContent='Congratulations! Pack built'; $('bp-title').textContent=packName();
    $('bp-sub').textContent=(B.result&&B.result.pack&&B.result.pack.check&&B.result.pack.check.text)||'Check passed. The pack reopens and the effects are in it.'; }
  else if(st==='failed'){ mark=icon('alert',26,2.6); $('bp-kicker').textContent='Build stopped';
    $('bp-title').textContent=failTitle(B.fail);
    $('bp-sub').textContent=packName()+' · '+kindLabel()+' · nothing was saved, your design is safe'; }
  else { mark='<div class="bp-logo"><i><img src="brand/sp-emblem-turn.webp" alt="" decoding="async"></i></div>'; $('bp-kicker').textContent='Building pack'; $('bp-title').textContent=packName();
    $('bp-sub').textContent=kindLabel()+' · keep ModMaker open, this usually takes under a minute'; }
  if(badge&&mark!==badgeMark){ badgeMark=mark; badge.innerHTML=mark; }
  const p=overall(); $('bp-ol-pct').textContent=p+'%'; $('bp-bar').style.setProperty('--p',p+'%'); $('bp-bar').setAttribute('aria-valuenow',p);
  $('bp-ol-text').textContent=st==='done'&&B.installed&&INSTALLED_UI==='view'?'Installed to FiveM':st==='done'?`All ${B.steps.length} steps done`:st==='failed'?`Step ${idx(B.fail.stepId)+1} of ${B.steps.length} failed`+(TITLES[B.fail.code]&&B.steps[idx(B.fail.stepId)]?' · '+B.steps[idx(B.fail.stepId)].label:''):s?`Step ${n} of ${B.steps.length} · ${s.label}`:'Starting…';
  tick(); paintFoot(); }
function paintFoot(){ const st=B.state, f=$('bp-foot'); if(!f) return;
  let html;
  if(st==='failed') html=`<button class="btn sm" id="bp-copy">${icon('copy',14,2.2)}Copy details</button><span class="sp"></span><button class="btn sm" id="bp-back">Back to editor</button><button class="btn sm primary" id="bp-retry">${icon('refresh',14,2.4)}${B.fail&&B.fail.code==='templates_damaged'?'Run setup again':'Retry'}</button>`;
  else if(st==='done'){ const inst=B.result&&B.result.pack&&B.result.pack.install, en=!inst||inst.enabled!==false;
    html=`${B.result&&B.result.example?'<span class="bp-ex">example data</span>':''}<span class="sp"></span><button class="btn sm${B.installed&&INSTALLED_UI==='view'?' primary':''}" id="bp-close">Done</button><button class="btn sm" id="bp-open">${icon('folder',15,2.2)}Open folder</button><button class="btn sm${B.installFix||B.installed&&INSTALLED_UI==='view'?'':' primary'}" id="bp-install" ${en&&!B.installed&&!B.installing?'':'disabled'}${B.installing?' aria-busy="true"':''}>${B.installing?'<span class="spin"></span>':icon(B.installed?'check':'game',15,2.2)}${B.installed?'Installed':B.installing?'Installing…':'Install to FiveM'}</button>`; }
  else html=`<span class="bp-note">Your design stays open. You can cancel any time; nothing is saved until the check passes.</span><span class="sp"></span><button class="btn sm" id="bp-cancel"${B.state==='cancelling'?' disabled':''}>${B.state==='cancelling'?'Cancelling…':'Cancel build'}</button>`;
  if(html===footMark) return; footMark=html; f.innerHTML=html; }
function tick(){ if(!root||root.hidden) return; const end=B.tEnd||Date.now(); $('bp-elapsed').textContent=clock(end-B.t0);
  const run=B.state==='running', quiet=run&&Date.now()-B.last>=STALL_MS, el=$('bp-stall');
  if(quiet){ const s=B.cur?B.steps[idx(B.cur)]:null;
    el.innerHTML=`${icon('info',16,2.2)}<div><b>Still working.</b> ${esc(s?s.label:'This step')} hasn't reported for ${Math.round((Date.now()-B.last)/1000)} s. Big packs can take a minute or two here. ModMaker hasn't frozen.<br><span class="bp-dots"><i></i><i></i><i></i></span></div>`; }
  el.hidden=!quiet; }
// 1.9.3: the emblem in the badge turns by CSS alone (build-progress.css). Minimised, hidden or under other windows it stands still;
// done and failed take it out of the page, a closed screen is display:none.
function rest(){ const V=window.ModMakerPreview, away=document.hidden||(V&&((V.windowHidden&&V.windowHidden())||(V.beneath&&V.beneath())));
  if(away) root.dataset.away='1'; else delete root.dataset.away; }
function show(on){ const open=!!on; if(open) rest();
  if(root.hidden===!open&&document.body.classList.contains('bp-open')===open){ if(open&&!B.timer) B.timer=setInterval(tick,500); if(!open) clearInterval(B.timer); return; }
  root.hidden=!open; document.body.classList.toggle('bp-open',open); clearInterval(B.timer); if(open){ B.timer=setInterval(tick,500); } }
function reset(config){ if(window.MM191) MM191.clearFix(); B.installFix=false; if(root) delete root.dataset.installed; B.state='running'; B.routed=false; B.buildId=null; B.fail=null; B.result=null; B.installed=false; B.t0=Date.now(); B.tEnd=0; B.last=Date.now(); if(config) B.config=config;
  setSteps(null); $('bp-err').hidden=true; $('bp-done').hidden=true; $('bp-body').scrollTop=0; show(true); paintHead(); }
function lock(on){ ['btn-export','btn-export-again'].forEach(id=>{ const b=$(id); if(b) b.disabled=on?true:b.disabled; }); }

/* ---- calls */
async function start(config){ if(B.state==='running') return; if(window.MMPress){ MMPress.ensure((config&&config.kind)==='tracers'?'tracers':'bloodfx','', 'retry'); MMPress.sent(); } reset(Object.assign({kind:'bloodfx'},config||{})); lock(true);
  try{ const r=await M.bridge.startBuild(B.config); if(r&&r.buildId&&!B.buildId) B.buildId=r.buildId;
    if(r&&r.ok===false) failLocal(r); }
  catch(e){ failLocal(e&&e.data?e.data:{code:e&&e.code,error:e&&e.message}); } }
function refusalText(r){ return String((r&&(r.error||r.reason||r.message))||'').trim(); }
function say(text){ const msg=String(text||'').trim()||'The export stopped. Nothing was saved.';
  M._exportNotice=msg;
  if(M.lineMsg) M.lineMsg('app-msg', msg);
  if(M.toast) try{ M.toast(msg,'err',6400); }catch(e){}
  return msg; }
/* Licence, key and trial refusals open the same licence dialog as trial_ended; every other refusal gets its own message. The event arrives before the
   startBuild reply, so onFailed has to do it too. One route per build: the second caller is a no-op. */
// 1.7: failures route to their fix (failure-next.js, docs/FAILURE-NEXT-STEP.md): countdown + one retry, stale-lock release +
// one retry, verify email, Windows unblock help, save the pack again. Licence / trial / sign-up keep their screens below.
function fixRoute(code, text, extra){ const F=window.MMFail; if(!F) return false;
  const r=Object.assign({}, extra||{}, {code:code, error:text||(extra&&extra.error)||''});
  const s=F.stepOf(r); if(['retry_after','release_retry','verify_email','unblock_help','retry_install'].indexOf(s)<0) return false;
  if(s==='verify_email'&&r.needsEmail) return false;
  const cfg=B.config, again=()=>{ F.close(); start(cfg); };
  return F.route(r, {kind:'build', retry:again}); }
function routeClaim(code, text, extra){
  if(B.routed) return true;
  if(extra&&extra.preflight&&window.MMFail){ const cfg=B.config; B.routed=true; close();   // 1.8.9: this PC stopped it before the build
    if(!MMFail.preflight(Object.assign({}, extra, {code:code, error:text}),'build',()=>start(cfg))) say(text); return true; }
  // 1.6.10: a rate limit is not a licence problem. Say so and keep the licence dialog shut.
  if(code==='rate_limited'||code==='trial_rate_limited'){ B.routed=true; close(); if(!fixRoute(code, text, extra)) say(text||'Too many exports right now. Try again in a moment.'); return true; }
  // 1.8.4.1 (ticket #38): this PC's id could not be read. Not a licence problem: show the real reason, never the activate / buy screen.
  if(code==='hwid_incomplete'){ B.routed=true; close(); const msg=text||'This PC could not be checked. Update ModMaker if this keeps happening.';
    const F=window.MMFail; if(F&&F.show) F.show(Object.assign({}, extra||{}, {code:code, error:msg}), {text:msg, buttons:[{label:'OK',primary:true,run:()=>F.close()}]}); else say(msg); return true; }
  if(code==='busy'||code==='blocked_by_windows'||code==='pack_write_failed'||(window.MMFail&&MMFail.stepOf(Object.assign({},extra,{code:code}))==='verify_email'&&!(extra&&extra.needsEmail))){
    if(fixRoute(code, text, extra)){ B.routed=true; close(); return true; } }
  if(NOT_LICENCE.indexOf(code)>=0){ B.routed=true; close();
    const msg=text||'The export stopped. Nothing was saved.', F=window.MMFail, cfg=B.config, r=Object.assign({}, extra||{}, {code:code, error:msg});
    if(code==='email_unverified'&&r.needsEmail&&window.MMAccount&&MMAccount.open){ MMAccount.open('add-email'); say(text||'Add your email to continue.'); return true; }
    if(!(F&&F.route(r, {kind:'build', retry:()=>{ F.close(); start(cfg); }}))) say(msg);
    return true; }
  const update=code==='update_required'; // an outdated app is told to update, never asked for a key
  const claim=code==='license_required'||code==='signup_required'||code==='trial_ended'||code==='trial_required'||CLAIM_REFUSALS.indexOf(code)>=0;
  const setup=code==='setup_required'||code==='gta_path_invalid';
  const picture=code==='picture_missing';
  if(!claim&&!setup&&!update&&!picture) return false;
  B.routed=true; close();
  const payload=Object.assign({code:code, error:text||''}, extra||{});
  if(picture){ if(M.fire('pictureMissing', payload)!==true) say(text||'Your picture is missing. Upload it again.'); return true; }
  if(update){ if(M.showUpdateRequired) M.showUpdateRequired(payload); else say('Update required. Install the latest ModMaker Pro to export.'); return true; }
  if(setup){ M.fire('setupRequired', payload); say(text||'Finish setup first.'); return true; }
  if(code==='trial_not_started'){ M.fire('claimTrial', payload); return true; }
  M.fire('licenseRequired', payload);
  return true; }
function failLocal(r){ r=r||{}; const code=r.code||'';
  const text=refusalText(r);
  // 1.2.4 (m6 follow-up): My picture is gone and the host could not relink it: the Picture missing pop-up, not 'Build stopped'.
  if(code==='picture_missing'){ close(); if(M.fire('pictureMissing',r)===true) return; say(text||'Your picture is missing. Upload it again.'); return; }
  if(routeClaim(code, text, r)) return;
  try{ onFailed({buildId:B.buildId,stepId:r.stepId||'check',code:code||'internal_error',reason:text,detail:r.detail||''}); }
  catch(e){ close(); say(text||'The export stopped. Nothing was saved.'); return; }
  if(B.state==='running'){ B.state='failed'; say(text||'The export stopped. Nothing was saved.'); } }
async function retry(){ if(window.MMPress){ MMPress.begin((B.config&&B.config.kind)==='tracers'?'tracers':'bloodfx','','retry'); MMPress.sent(); } const old=B.buildId; const cfg=B.config; reset(cfg);
  try{ const r=await M.bridge.retryBuild(old); if(r&&r.buildId&&!B.buildId) B.buildId=r.buildId; if(r&&r.ok===false) failLocal(r); }
  catch(e){ failLocal(e&&e.data?e.data:{code:e&&e.code,error:e&&e.message}); } }
async function cancel(){ if(B.state!=='running') return; B.state='cancelling'; paintFoot();
  try{ await M.bridge.cancelBuild(B.buildId); }catch(e){ B.state='running'; paintFoot(); M.toast("Couldn't cancel. The build is still running.",'err'); } }
function close(){ if(window.MM191) MM191.clearFix(); B.installFix=false; show(false); B.state='idle'; lock(false); if(M.renderExportNote) try{ M.renderExportNote(); }catch(e){} }

/* ---- events */
const mine=e=>e&&(!B.buildId||!e.buildId||e.buildId===B.buildId);
function onStarted(e){ if(!e||B.routed) return; if(B.state==='idle'){ reset(B.config||{kind:'bloodfx'}); } if(B.buildId&&e.buildId&&e.buildId!==B.buildId&&B.state!=='running') return;
  B.buildId=e.buildId||B.buildId; if(e.startedAt){ const t=Date.parse(e.startedAt); if(!isNaN(t)) B.t0=t; } if(e.packName) B.config=Object.assign({},B.config,{packName:e.packName});
  setSteps(e.steps); B.last=Date.now(); paintHead(); }
function onStep(e){ if(!mine(e)||(B.state!=='running'&&B.state!=='cancelling')) return; B.last=Date.now(); const i=idx(e.stepId); if(i<0) return;
  B.steps.slice(0,i).forEach(s=>{ if(B.doneAt[s.id]==null){ B.doneAt[s.id]=0; paintRow(s.id,'done'); } }); // a skipped stepDone still reads as done
  if(B.cur&&B.cur!==e.stepId&&B.doneAt[B.cur]==null){ B.doneAt[B.cur]=0; paintRow(B.cur,'done'); }
  if(B.cur!==e.stepId){ B.cur=e.stepId; B.steps[i].t=Date.now(); }
  B.pct[e.stepId]=e.percent==null?B.pct[e.stepId]:Math.max(0,Math.min(100,+e.percent));
  paintRow(e.stepId,'active',e.label||'',B.pct[e.stepId]); const li=$('bp-s-'+e.stepId); if(li&&e.detail) li.title=e.detail; paintHead(); keepInView(li); }
// 1.7.5 Q4: when the card body scrolls (150 / 200 % scale), the running step stays in view (only .bp-body moves, never the page)
function keepInView(li){ const body=$('bp-body'); if(!li||!body||typeof body.getBoundingClientRect!=='function'||typeof li.getBoundingClientRect!=='function') return;
  if(!(body.scrollHeight>body.clientHeight+1)) return;
  const b=body.getBoundingClientRect(), r=li.getBoundingClientRect();
  if(r.bottom>b.bottom) body.scrollTop+=r.bottom-b.bottom+6; else if(r.top<b.top) body.scrollTop-=b.top-r.top+6; }
function onStepDone(e){ if(!mine(e)) return; B.last=Date.now(); const s=B.steps[idx(e.stepId)]; if(!s) return;
  B.doneAt[s.id]=s.t?Date.now()-s.t:0; paintRow(s.id,'done'); if(B.cur===s.id){ B.cur=null; } paintHead(); }
function onFailed(e){ if(!mine(e)||B.routed) return; B.tEnd=Date.now();
  if(e.code==='cancelled'){ close(); M.toast('Build cancelled. Nothing was saved.','info'); return; }
  if(String(e.detail||'').indexOf('picture_missing')===0){ close(); return; } // m6: startBuild's reply opens the Picture missing pop-up
  if(routeClaim(e.code, e.reason||e.error||'', e)) return;
  B.state='failed'; B.fail=e; const i=Math.max(0,idx(e.stepId));
  B.steps.forEach((s,j)=>{ if(j<i){ if(B.doneAt[s.id]==null) B.doneAt[s.id]=0; paintRow(s.id,'done'); } else if(j===i) paintRow(s.id,'failed'); else paintRow(s.id,'skipped'); });
  const sd=$('bp-s-'+B.steps[i].id); if(sd) sd.querySelector('.bp-sd').textContent=e.label||'';
  $('bp-err-r').textContent=e.reason||CODES[e.code]||CODES.internal_error;
  $('bp-err-c').textContent='Code: '+(e.errorCode?e.errorCode+' ('+(e.code||'internal_error')+')':(e.code||'internal_error'))+(B.buildId?' · build '+B.buildId:'');
  $('bp-err-d').textContent=e.detail||'No extra details.'; $('bp-err-more').hidden=!e.detail;
  $('bp-err').hidden=false; paintHead(); keepInView($('bp-err')); lock(false); setTimeout(()=>{ const r=$('bp-retry'); r&&r.focus(); },30); }
function onDone(e){ if(!mine(e)) return; B.tEnd=Date.now(); B.state='done'; B.result=e; B.cur=null;
  B.steps.forEach(s=>{ if(B.doneAt[s.id]==null) B.doneAt[s.id]=0; paintRow(s.id,'done'); });
  const pk=e.pack||{}; if(pk.name) B.config=Object.assign({},B.config,{packName:pk.name});
  { const bp=$('bp-path'), op=e.outputPath||''; if(window.MMFit){ bp.classList.add('mp'); bp.innerHTML=MMFit.pathHTML(op); } else bp.textContent=op; bp.title=op; } // 1.7.5 Q4: middle ellipsis, full path on hover / Copy
  const files=pk.files||[]; $('bp-files').innerHTML=files.map(f=>`<span>${icon(f.ok===false?'alert':'check',12,3)}${esc(f.name)}</span>`).join('');
  $('bp-done').hidden=false; keepInView($('bp-done')); M.S.lastExport={ok:true,folder:e.outputPath,verified:true,finishedAt:new Date().toISOString(),files}; paintHead(); lock(false); M.fire('buildDone',e);
  setTimeout(()=>{ const b=$('bp-install'); b&&!b.disabled&&b.focus(); },30); }

/* ---- buttons */
function details(){ const f=B.fail||{}, s=B.steps[idx(f.stepId)]||{};
  const ver=f.appVersion||(M.S&&M.S.appVersion)||'-';
  return ['ModMaker Pro build report','Problem: '+failTitle(f),'Pack: '+packName()+' ('+kindLabel()+')','Version: '+ver,
    'Build: '+(B.buildId||'-'),'Run: '+(f.runSession||'-'),'Failed step: '+(f.stepId||'-')+' ('+(s.label||'')+')',
    'Stage: '+(f.failStage||'-'),'Code: '+(f.errorCode?f.errorCode+' ('+(f.code||'-')+')':(f.code||'-')),'Reason: '+(f.reason||CODES[f.code]||''),
    'Cause: '+(f.cause||f.reason||'-'),'Elapsed: '+clock((B.tEnd||Date.now())-B.t0),'Time: '+new Date().toISOString(),'Detail:',f.detail||'-'].join('\n'); }
/* 1.9.1: why the install stopped, with Retry and Pick FiveM folder, in the window itself */
function stopped(r){ if(!five()) return false; B.installFix=true; MM191.installFix($('bp-done'),r,()=>{ B.installFix=false; footMark=''; paintFoot(); const x=$('bp-install'); if(x) x.click(); }); return true; }
async function onClick(ev){ const b=ev.target.closest('button'); if(!b) return; const id=b.id;
  if(id==='bp-cancel') cancel();
  else if(id==='bp-retry') retry();
  else if(id==='bp-back'||id==='bp-close') close();
  else if(id==='bp-copy'){ try{ await M.bridge.copyText(details()); M.toast('Details copied','ok'); }catch(e){ M.toast("Couldn't copy",'err'); } }
  else if(id==='bp-copy-path'){ try{ await M.bridge.copyText(B.result.outputPath); M.toast('Path copied','ok'); }catch(e){} }
  else if(id==='bp-open'){ try{ await M.bridge.openFolder(B.result.outputPath); }catch(e){ M.toast("Couldn't open the folder",'err'); } }
  else if(id==='bp-install'){ // 1.6.10: one install at a time; the button shows Installing… until it ends (Jay: repeat clicks froze the app)
    if(B.installing||B.installed) return; B.installing=true; b.disabled=true; if(B.installFix){ B.installFix=false; MM191.clearFix(); } paintFoot();
    try{ const r=await M.bridge.installFromFolder({folder:B.result.outputPath,target:'fivem'});
      if(r&&r.ignored) return;
      if(r&&r.ok){ B.installed=true; if(INSTALLED_UI==='view'){ root.dataset.installed='1'; paintHead(); setTimeout(()=>{ const c=$('bp-close'); c&&c.focus(); },30); }
        else M.toast('Installed. Restart FiveM to load it.','ok'); }
      else if(!stopped(r)) M.toast('Install failed: '+((r&&r.error)||'nothing was changed.'),'err'); }
    catch(e){ if(!stopped(Object.assign({code:e&&e.code},e&&e.data))) M.toast('Install failed: '+((e&&e.message)||'nothing was changed.'),'err'); }
    finally{ B.installing=false; paintFoot(); } } }
function onKey(ev){ if(root.hidden||ev.key!=='Escape') return; if(B.state==='done'||B.state==='failed') close(); }

/* ---- Export button: with caps.buildProgress the build screen replaces the busy line + result dialog */
async function exportClick(ev){ if(!(M.S.caps&&M.S.caps.buildProgress)) return; ev.stopImmediatePropagation(); ev.preventDefault(); return flow(); }
// 1.2.4 test4b: MM.doExport (Export options Save, licence / tracers "continue") comes here too, so every export gets the build screen + timings
async function flow(){
  const PR=window.MMPress, stop=c=>{ if(PR) PR.end(c); }; if(PR) PR.ensure(PR.barTool(),'','resume');   // 1.8.9: no press ends without its reason
  if(B.state==='running') return stop('build_running'); if(M.fire('beforeExport')===false) return stop(PR&&PR.gate()); // licence + setup gates first
  const bar=M.barKind?M.barKind():{req:'bloodfx'}; if(bar.nothing) return stop('nothing_to_export');
  let cfg={kind:bar.req,packName:M.S.params['pack-name']};
  if(window.MMNamePrompt){ const p=await MMNamePrompt.ask({purpose:bar.req,kind:bar.req,current:M.S.params['pack-name'],bridge:M.bridge}); if(!p||p.ok===false) return stop('name_cancelled');
    if(!p.skipped) Object.assign(cfg,{chosenName:p.name,overwrite:!!p.overwrite,packName:p.token||p.name}); }
  const t=M.askTracers?await M.askTracers(bar.req):undefined; if(t===null) return stop('options_closed'); if(typeof t==='boolean') cfg.tracers=t;
  if(window.MMParticlesV2) Object.assign(cfg,MMParticlesV2.args());
  start(cfg); }
function init(){ M=window.MM; if(!M) return; $=M.$; build();
  M.hook('wire',()=>{ const br=M.bridge; shimCalls(br); br.onBuildStarted=onStarted; br.onBuildStep=onStep; br.onBuildStepDone=onStepDone; br.onBuildFailed=onFailed; br.onBuildDone=onDone; });
  // window capture runs before export-v2.js's document capture handler, so with caps.buildProgress the build screen takes the click
  window.addEventListener('click',e=>{ if(e.target&&e.target.closest&&e.target.closest('#btn-export,#btn-export-again')) exportClick(e); },true);
  document.addEventListener('keydown',onKey);
  ['visibilitychange','mm-win'].forEach(n=>document.addEventListener(n,rest));
  window.MMBuild={start,retry,cancel,close,exportFlow:flow,state:()=>JSON.parse(JSON.stringify({state:B.state,buildId:B.buildId,cur:B.cur,pct:B.pct,overall:overall()}))}; }
if(window.MM) init(); else document.addEventListener('DOMContentLoaded',init,{once:true});
})();
