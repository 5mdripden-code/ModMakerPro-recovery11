/* ModMaker 1.7.4 (claude/n174-discord, Jay Dec 13 2026): Discord is required to use ModMaker, and the in-app free 2 hours.

   The host sends license.discordGate = {on, required, reason, offline, checked} with every licence view:
     reason ""        nothing to do (Discord linked, or the switch accounts.discordRequired is off)
     reason "link"     signed in, no Discord on the account yet        -> Link Discord
     reason "signin"   no account on this PC, or signed out           -> Sign in with Discord / Create account / Log in
     reason "checking" a session from an older build that never recorded Discord: the page asks the host to check now
   There is no Skip and no close button. The only way past the screen without Discord is "Continue offline", shown
   only when the server could not be reached (gate.offline, or the last Discord attempt failed for that reason).
   In that grace the app keeps working for designing, exports stay refused (discord_required) and a slim bar keeps
   the Link Discord button in view; once the server answers again the screen comes back.
   Nothing here signs out, removes a key or touches saved designs: the screen only reads the licence view.

   The free 2 hours: after a Discord link the host asks the server (accounts.discordTrial) and keeps one note.
   This file reads it once (discordTrialNotice) and shows the "2 hours started" screen with a live countdown, or the
   reason no time was added as copyable text. Errors are copyable everywhere (Jay's rule). */
(function(){
'use strict';
const NET=/^(offline|timeout|tls|unavailable|server_slow|server_error|bad_response|discord_timeout|trial_offline|discord_port_busy|discord_browser)$/;
const BUY='https://streamproofed.com/modmaker';
const DC='<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.3a18.4 18.4 0 0 0-5.6 0L8.6 3a19.7 19.7 0 0 0-4.9 1.5C.6 9.1-.3 13.6.1 18a19.9 19.9 0 0 0 6 3l1.3-2.1a12.9 12.9 0 0 1-2-1l.5-.4a14.2 14.2 0 0 0 12.2 0l.5.4c-.6.4-1.3.7-2 1l1.3 2.1a19.8 19.8 0 0 0 6-3c.5-5.1-.8-9.6-3.6-13.6ZM8.5 15.3c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Zm7 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Z"/></svg>';
const CLOCK='<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
const INFO='<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/></svg>';
const TICK='<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7"/></svg>';
const COPY={
  linkTitle:'Link your Discord to keep using ModMaker',
  linkLead:'ModMaker now needs Discord linked on every account, including accounts with a key. It takes about 30 seconds in your browser.',
  signinTitle:'Sign in with Discord to use ModMaker',
  signinLead:'ModMaker now needs a StreamProofed account with Discord linked. Sign in with Discord, or create your account. A key on this PC stays active.',
  checkingTitle:'Checking your account…',
  checkingLead:'One moment while ModMaker checks your account with StreamProofed.',
  safe:['Your key and its time stay on this PC','Your designs and settings are kept','You stay signed in'],
  why:'Discord is where you get help, updates and your free 2 hours (once per Discord).',
  wait:'Finish in your browser, then come back here…',
  graceLine:'Can’t reach StreamProofed right now? You can keep designing offline. Exports stay paused until Discord is linked, and ModMaker asks again when you’re back online.',
  graceBtn:'Continue offline',
  bar:'Discord not linked: exports are paused.',
  exportLine:'Link your Discord to export. Your key, your time and your designs are all still here: nothing was removed.',
  failed:'Discord sign-in didn’t finish. Try again.',
  update:'A ModMaker update is ready.',
};
// The "2 hours started" screen, one entry per note kind from the host (_discord_trial_view).
const TRIAL={
  granted:{title:'Congratulations! 2 free hours started',icon:CLOCK,clock:true},
  running:{title:'Your free time is running',icon:CLOCK,clock:true},
  key:{title:'Happy to have you!',done:true},   // 1.9.1: a new key (showKey); the owner's words, Dec 25 2026
  ready:{title:'Your free 2 hours are ready',icon:CLOCK,line:window.MM191?window.MM191.READY:''}, // 1.9.1 app191.trialAtExport
  paid:{title:'Discord linked',icon:INFO,line:'Your key keeps working. Free time is never added on top of a paid key.'},
  used:{title:'This Discord already had its free 2 hours',icon:INFO,buy:true},
  off:{title:'No free time was added',icon:INFO},
  discord:{title:'Discord couldn’t be verified for the free 2 hours',icon:INFO,buy:true},
  retry:{title:'Couldn’t add your free 2 hours',icon:INFO,retry:true},
  refused:{title:'No free time was added',icon:INFO},
  wait:{title:'Starting your free 2 hours…',wait:true},   // 1.9.0: "Claim free", signed in, the server is being asked
};

/* The top of the congratulations cards: the SP crest in the closed ring of the loading screen (celebrations.css). */
const HERO='<div class="cg-hero" aria-hidden="true"><i class="cg-glow"></i><svg viewBox="0 0 200 200" focusable="false"><circle class="cg-soft" cx="100" cy="100" r="94"/><circle class="cg-ring" cx="100" cy="100" r="94"/></svg><img src="startup/assets/crest-chrome.webp" alt="" width="512" height="497"></div>';

/* What to show. Pure, so it is tested without a page (tests/test_174_discord_gate.js). */
function decide(gate, local){
  local=local||{};
  if(!gate||!gate.on||!gate.required) return {show:false,view:'',canGrace:false,bar:false};
  /* "checking" waits for one answer only: once the page's check came back (checkDone), it is the Link screen */
  const view=gate.reason==='checking'&&!local.checkDone?'checking':(gate.reason==='signin'?'signin':'link');
  const canGrace=view!=='checking'&&!!(gate.offline||NET.test(String(local.lastCode||'')));
  if(local.grace&&canGrace) return {show:false,view,canGrace,bar:true};
  return {show:true,view,canGrace,bar:false};
}
/* Countdown text H:MM:SS from the host's end time (ms or s since 1970), else minutes left when the note came. */
function endsAt(note, now){
  const t=Number(note&&note.trialEndsAt);
  if(t>1e12) return t;
  if(t>1e9) return t*1000;
  const m=Number(note&&note.trialMinutesLeft);
  return m>0?now+m*60000:0;
}
function clock(ms){
  ms=Math.max(0,Math.floor(ms/1000)); const h=Math.floor(ms/3600), m=Math.floor(ms%3600/60), s=ms%60;
  return h+':'+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
}
/* The update row on the required screen, from the host's update state (null: no row). */
function updView(u){
  const st=u&&u.stage, v=u&&u.version?' '+u.version:'';
  if(st==='downloading') return {text:'Downloading ModMaker'+v+'… '+Math.round(Number(u.pct)||0)+'%',btn:''};
  if(st==='installing') return {text:'Installing… ModMaker will restart by itself.',btn:''};
  if(st==='failed') return {text:"The update didn't finish.",btn:'Retry update',err:String(u.message||u.error||'Nothing was changed.')};
  if(u&&u.updateAvailable) return {text:COPY.update,btn:'Update now'};
  return null;
}
window.MMDiscordGate={decide,endsAt,clock,COPY,TRIAL,updView};

const MM=window.MM; if(!MM||typeof document==='undefined') return;
const S=MM.S;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const br=()=>MM.bridge||{};
const local={grace:false,lastCode:'',busy:false,err:'',checkAsked:false,checkDone:false};
let recheck=0, tick=0;

function gateNow(){ return (S.license&&S.license.discordGate)||null; }
function take(r){ if(r&&r.license&&typeof r.license==='object'){ S.license=r.license; try{ if(window.MMLicense&&MMLicense.renderChip) MMLicense.renderChip(); }catch(e){} } }

function copyText(text, btn){
  const done=()=>{ if(btn){ btn.textContent='Copied'; setTimeout(()=>{ btn.textContent='Copy'; },1400); } };
  const b=br();
  if(typeof b.copyText==='function'){ Promise.resolve(b.copyText(text)).then(done,done); return; }
  try{ navigator.clipboard.writeText(text).then(done,done); }catch(e){ done(); }
}
function errBox(text){
  if(!text) return '';
  return '<div class="dg-err" role="alert"><span class="dg-err-text">'+esc(text)+'</span><button type="button" class="dg-copy" data-dg="copy">Copy</button></div>';
}

/* ---------------- the required-Discord screen */
function host(){ let n=document.getElementById('mm-dgate'); if(n) return n;
  n=document.createElement('div'); n.id='mm-dgate'; n.className='dg-scrim'; n.setAttribute('role','dialog'); n.setAttribute('aria-modal','true'); n.setAttribute('aria-labelledby','dg-title');
  n.addEventListener('click',onClick); document.body.appendChild(n); return n; }
function bar(){ let n=document.getElementById('mm-dgate-bar'); if(n) return n;
  n=document.createElement('div'); n.id='mm-dgate-bar'; n.className='dg-bar'; n.setAttribute('role','status');
  n.innerHTML='<span class="dg-bar-dot" aria-hidden="true"></span><span>'+esc(COPY.bar)+'</span><button type="button" class="dg-bar-btn" data-dg="reopen">'+DC+'Link Discord</button>';
  n.addEventListener('click',onClick); document.body.appendChild(n); return n; }

function render(){
  const gate=gateNow(), d=decide(gate,local);
  const g=document.getElementById('mm-dgate'), b=document.getElementById('mm-dgate-bar');
  /* 1.7.6 (accounts.discordOnlySignIn, default off): with the switch on the host sends license.signInFlow and the new
     sign-in screens (signin-flow.js) draw the signin / link views instead. Switch off: takes() is false, nothing changes. */
  const F=window.MMSignInFlow;
  if(F&&F.gate&&F.takes(S.license,d)){ if(g) g.remove(); if(b) b.remove(); armRecheck(false); document.documentElement.classList.remove('dg-open'); F.gate(d,local); return; }
  if(F&&F.release) F.release();
  if(!d.show){ if(g) g.remove(); if(d.bar) bar(); else if(b) b.remove(); armRecheck(d.bar); document.documentElement.classList.remove('dg-open');
    if(!d.show&&!d.bar) pullTrial(); return; }
  if(b) b.remove(); armRecheck(false);
  document.documentElement.classList.add('dg-open');
  const n=host(); n.dataset.view=d.view;
  const A=(S.license&&S.license.account)||{};
  const name=A.name?'<div class="dg-who">Signed in as <b>'+esc(A.name)+'</b></div>':'';
  let title, lead, acts='';
  if(d.view==='checking'){
    title=COPY.checkingTitle; lead=COPY.checkingLead;
    acts='<div class="dg-spin" aria-hidden="true"></div>';
    askCheck();
  } else if(d.view==='signin'){
    title=COPY.signinTitle; lead=COPY.signinLead;
    acts='<button type="button" class="dg-go" data-dg="signin">'+DC+'Sign in with Discord</button>'
      +'<div class="dg-row"><button type="button" class="dg-alt" data-dg="create">Create account</button><button type="button" class="dg-alt" data-dg="login">Log in with email</button></div>';
  } else {
    title=COPY.linkTitle; lead=COPY.linkLead;
    acts='<button type="button" class="dg-go" data-dg="link">'+DC+'Link Discord</button>';
  }
  n.innerHTML='<div class="dg-card">'
    +'<div class="dg-badge" aria-hidden="true">'+DC+'</div>'
    +'<h2 id="dg-title">'+esc(title)+'</h2>'+name
    +'<p class="dg-lead">'+esc(lead)+'</p>'
    +(d.view==='checking'?'':'<ul class="dg-safe">'+COPY.safe.map(t=>'<li><span class="dg-ok">'+TICK+'</span>'+esc(t)+'</li>').join('')+'</ul>')
    +'<div class="dg-acts">'+acts+'</div>'
    +'<div class="dg-wait" role="status"'+(local.busy?'':' hidden')+'>'+esc(COPY.wait)+' <button type="button" class="dg-link" data-dg="cancel">Cancel</button></div>'
    +errBox(local.busy?'':local.err)
    +(d.canGrace&&!local.busy?'<div class="dg-grace"><p>'+esc(COPY.graceLine)+'</p><button type="button" class="dg-alt" data-dg="grace">'+esc(COPY.graceBtn)+'</button></div>':'')
    +updateRow()
    +'<p class="dg-why">'+esc(COPY.why)+'</p>'
    +'</div>';
  n.querySelectorAll('button[data-dg]').forEach(x=>{ if(local.busy&&x.dataset.dg!=='cancel'&&x.dataset.dg!=='copy') x.disabled=true; });
  /* t3fixes (Jay, Dec 17 2026): never take focus from a screen opened above the gate (email sign-in popout, account
     screens). A redraw used to move focus to "Sign in with Discord" while the person typed their email, so the next
     Enter started the Discord flow from the email screen. */
  const first=n.querySelector('.dg-go:not([disabled])'), at=document.activeElement;
  const above=at&&at.closest&&at.closest(ABOVE);
  if(first&&!n.contains(at)&&!above) try{ first.focus(); }catch(e){}
}
/* Screens that open above the gate and keep their own focus (the focus trap below lets the first three through). */
const ABOVE='#mm-account,#rs-signin,#mm-dtrial,#mm-signin';

/* An update stays installable from the screen: the in-page banner and the header button are under it. Follows the update
   state (S.update, same rule as the header button), not the banner, so "Later" does not hide it; progress and a copyable
   failure show here too. */
function updateRow(){
  if(!(window.MMLicense&&typeof MMLicense.doUpdate==='function')) return '';
  const r=updView(S.update); if(!r) return '';
  return '<div class="dg-upd"><span>'+esc(r.text)+'</span>'+(r.btn?'<button type="button" class="dg-alt" data-dg="update">'+esc(r.btn)+'</button>':'')+'</div>'
    +(r.err?errBox(r.err):'');
}
function askCheck(){
  if(local.checkAsked) return; local.checkAsked=true;
  const b=br(); if(typeof b.refreshAccount!=='function'){ local.checkDone=true; render(); return; }
  Promise.resolve(b.refreshAccount({})).catch(()=>null).then(r=>{
    local.checkDone=true;            // whatever came back, the screen stops waiting; the host's gate.offline says if grace is allowed
    return refreshLicense();
  });
}
function refreshLicense(){
  const b=br(); const get=typeof b.getLicenseState==='function'?b.getLicenseState:b.getLicense;
  if(typeof get!=='function'){ render(); return Promise.resolve(); }
  return Promise.resolve(get.call(b)).then(L=>{ if(L&&typeof L==='object'&&'licensed' in L) S.license=L; }).catch(()=>{}).then(render);
}
/* In the offline grace: ask the server again every 2 minutes. Back online and still not linked: the screen returns. */
function armRecheck(on){
  if(!on){ if(recheck){ clearInterval(recheck); recheck=0; } return; }
  if(recheck) return;
  recheck=setInterval(()=>{
    const b=br(); if(typeof b.refreshAccount!=='function') return;
    Promise.resolve(b.refreshAccount({})).then(r=>{ if(r&&r.checked){ local.lastCode=''; } }).catch(()=>{}).then(()=>refreshLicense())
      .then(()=>{ const g=gateNow(); if(local.lastCode&&g&&g.on&&!g.offline&&g.reason!=='checking'){ local.lastCode=''; render(); } });
  },120000);
}

function discord(mode){
  const b=br(); if(typeof b.discordSignIn!=='function'){ local.err='This needs a newer ModMaker.'; render(); return; }
  local.busy=true; local.err=''; render();
  Promise.resolve(b.discordSignIn({mode})).then(r=>{
    local.busy=false; r=r||{};
    if(r.ok){ local.lastCode=''; local.grace=false; take(r); render(); return; }
    if(r.linkOffer||r.code==='discord_no_account'||r.code==='email_taken'){
      render(); if(window.MMAccount&&MMAccount.afterDiscord){ MMAccount.afterDiscord(r); return; } }
    local.lastCode=String(r.code||'discord_failed');
    local.err=r.cancelled?'':String(r.error||r.message||COPY.failed);
    render();
  }).catch(e=>{ local.busy=false; local.lastCode='discord_failed'; local.err=(e&&e.message)||COPY.failed; render(); });
}

function onClick(e){
  const t=e.target.closest&&e.target.closest('[data-dg]'); if(!t) return;
  const k=t.dataset.dg;
  if(k==='copy'){ const box=t.closest('.dg-err,.dt-err'); const txt=box&&box.querySelector('.dg-err-text'); copyText(txt?txt.textContent:'',t); return; }
  if(k==='link') return discord('link');
  if(k==='signin') return discord('signin');
  if(k==='create'||k==='login'){ if(window.MMReskin&&MMReskin.openSignIn) MMReskin.openSignIn(k==='create'?'create':'login'); else if(window.MMAccount&&MMAccount.open) MMAccount.open(k==='create'?'create':'signin'); return; }
  if(k==='cancel'){ const b=br(); if(typeof b.cancelDiscordSignIn==='function') b.cancelDiscordSignIn({}); return; }
  if(k==='grace'){ local.grace=true; local.err=''; render(); return; }
  if(k==='reopen'){ local.grace=false; render(); return; }
  if(k==='update'){ try{ MMLicense.doUpdate(); }catch(x){} return; }
}

/* ---------------- the "2 hours started" screen */
function pullTrial(){
  const b=br(); if(typeof b.discordTrialNotice!=='function') return;
  if(document.getElementById('mm-dgate')) return;          // shown after the Discord screen closes
  Promise.resolve(b.discordTrialNotice({})).then(r=>{ const note=r&&r.notice; if(note&&!note.quiet) showTrial(note); }).catch(()=>{});
}
/* 1.9.0: after "Claim free" / "Start free trial" and its Discord sign-in: the person sees that the server is asked, then the
   answer. The host marks these notes (note.claim), so a refusal is never quiet. The note is read once: the redraw after a
   licence change (pullTrial) may show it first, and then this stops. */
let answers=0, watching=0;
function claimAnswer(){ clearTimeout(watching); showTrial({kind:'wait'}); const mine=answers; let idle=0;
  const ask=()=>{ const b=br(); if(answers!==mine) return;
    Promise.resolve(typeof b.discordTrialNotice==='function'?b.discordTrialNotice({}):null).catch(()=>null).then(r=>{
      if(answers!==mine) return;
      if(r&&r.notice){ showTrial(r.notice); return; }
      if(!(r&&r.busy)&&++idle>4){ showTrial({ok:false,kind:'refused',claim:true,error:'No answer about your free 2 hours came back. Try again.'}); return; }
      watching=setTimeout(ask,300); }); };
  ask(); }
function closeTrial(){ const n=document.getElementById('mm-dtrial'); if(n) n.remove(); if(tick){ clearInterval(tick); tick=0; } }
function showTrial(note){
  closeTrial(); answers++;
  const kind=TRIAL[note.kind]?note.kind:(note.ok?'running':'refused');
  const T=TRIAL[kind];
  const n=document.createElement('div'); n.id='mm-dtrial'; n.className='dg-scrim dt-scrim'; n.dataset.kind=kind;
  n.setAttribute('role','dialog'); n.setAttribute('aria-modal','true'); n.setAttribute('aria-labelledby','dt-title');
  const ends=T.clock?endsAt(note,Date.now()):0, hero=T.clock||T.done;
  const line=T.done?note.message:T.clock?(note.message||'Thanks for linking Discord. Enjoy your free 2 hours.'):(T.line||'');
  n.innerHTML='<div class="dg-card dt-card'+(hero?' cg-card':'')+'">'
    +(T.wait?'<div class="dg-spin" aria-hidden="true"></div>':hero?HERO:'<div class="dg-badge dt-badge" aria-hidden="true">'+T.icon+'</div>')
    +(note.plan?'<span class="chip cg-plan"><i class="dot" aria-hidden="true"></i><span>'+esc(note.plan)+'</span></span>':'')
    +'<h2 id="dt-title"'+(T.wait?' role="status" style="margin:0"':'')+'>'+esc(kind==='paid'&&note.claim?'You already have a key':T.title)+'</h2>'
    +(line?'<p class="dg-lead">'+(T.done?line.split(/(?<=\.) (?=Thank)/).map(x=>'<span>'+esc(x)+'</span>').join(' '):esc(line))+'</p>':'')
    +(T.clock&&ends?'<div class="dt-clock"><div class="dt-time" id="dt-time" aria-live="off">'+clock(ends-Date.now())+'</div><div class="dt-sub">left</div>'
      +'<div class="dt-bar"><i id="dt-fill"></i></div></div>'
      +'<p class="dt-note">The clock runs from now, whether or not you export. Free time is never added on top of a paid key.</p>':'')
    +(!T.clock&&note.error?'<div class="dt-err dg-err" role="alert"><span class="dg-err-text">'+esc(note.error)+'</span><button type="button" class="dg-copy" data-dt="copy">Copy</button></div>':'')
    +(T.wait?'':'<div class="dg-acts dt-acts">'
    +(note.needsEmail?'<button type="button" class="dg-go" data-dt="email">Add your email</button>':'')
    +(T.retry?'<button type="button" class="dg-go" data-dt="retry">Try again</button>':'')
    +(T.clock||T.done?'<button type="button" class="dg-go" data-dt="close">Start creating</button>':'')
    +(kind==='off'&&note.trialUrl?'<button type="button" class="dg-alt" data-dt="url">Get it in Discord</button>':'')
    +(T.buy?'<button type="button" class="dg-alt" data-dt="buy">Get a key</button>':'')
    +(!T.clock&&!T.done?'<button type="button" class="'+(T.retry||T.buy||kind==='off'?'dg-alt':'dg-go')+'" data-dt="close">'+(T.retry?'Continue without free time':'Continue')+'</button>':'')
    +'</div>')+'</div>';
  n.addEventListener('click',e=>{
    const t=e.target.closest&&e.target.closest('[data-dt]'); if(!t) return; const k=t.dataset.dt;
    if(k==='copy'){ const s=n.querySelector('.dg-err-text'); copyText(s?s.textContent:'',t); return; }
    if(k==='close'){ closeTrial(); return; }
    if(k==='email'){ closeTrial(); if(window.MMAccount&&MMAccount.open) MMAccount.open('add-email'); return; }
    if(k==='buy'||k==='url'){ const u=k==='url'?note.trialUrl:BUY; const b=br(); if(u&&typeof b.openExternal==='function') Promise.resolve(b.openExternal(u)).catch(()=>{}); return; }
    if(k==='retry'){ const b=br(); t.disabled=true; t.textContent='Trying…';
      Promise.resolve(typeof b.discordTrialRetry==='function'?b.discordTrialRetry({}):null).then(r=>{ if(!r||!r.ok){ t.disabled=false; t.textContent='Try again'; return; } if(note.claim) claimAnswer(); else closeTrial(); }).catch(()=>{ t.disabled=false; t.textContent='Try again'; }); }
  });
  document.body.appendChild(n);
  if((kind==='granted'||T.done)&&window.MMCelebrate) MMCelebrate.keyActivated();
  const go=n.querySelector('.dg-go'); if(go) try{ go.focus(); }catch(e){}
  if(T.clock&&ends){
    const total=2*3600e3;
    const paint=()=>{ const left=ends-Date.now(); const tm=document.getElementById('dt-time'), f=document.getElementById('dt-fill');
      if(tm) tm.textContent=clock(left); if(f) f.style.width=Math.max(0,Math.min(100,left/total*100)).toFixed(2)+'%'; if(left<=0) clearInterval(tick); };
    paint(); tick=setInterval(paint,1000);
  }
}

/* 1.9.1: the congratulations for a new key, on the same card. Not over another window, a build or a running trial note: then it is false, and the
   caller says it in a toast. line: "Your Lifetime plan is active."; plan: its name for the chip, or "" */
function showKey(line,plan){
  const busy=[...document.querySelectorAll('[role=dialog],#bp,#job-overlay,.dg-scrim')].some(e=>e.getClientRects().length); if(busy) return false;
  showTrial({ok:true,kind:'key',plan,message:line+' Thank you for being part of StreamProofed.'}); return true; }

/* ---------------- wiring */
function onLicense(){ render(); }
MM.hook('init',st=>{
  const b=br(); const prev=b.onLicenseChanged;
  b.onLicenseChanged=function(st2){ if(typeof prev==='function') prev.apply(this,arguments); onLicense(st2); };
  const prevUpd=b.onUpdate;
  b.onUpdate=function(){ if(typeof prevUpd==='function') prevUpd.apply(this,arguments); if(document.getElementById('mm-dgate')) setTimeout(render,0); };
  render();
});
// An export refused because Discord is not linked brings the screen back (also from the offline grace).
MM.hook('exportError',e=>{ const code=e&&(e.code||(e.data&&e.data.code)); if(code!=='discord_required') return;
  const g=(e.data&&e.data.discordGate)||null; if(g&&S.license) S.license=Object.assign({},S.license,{discordGate:g});
  local.grace=false; if(!local.err) local.err=String((e.data&&e.data.error)||e.message||COPY.exportLine); render(); return true; });
// The card about the free 2 hours or a new key: Escape is its last button ("Start creating", "Continue"), and Tab goes round on it.
const over=()=>[...document.querySelectorAll('#mm-account,#rs-signin')].some(e=>e.getClientRects().length);
document.addEventListener('keydown',e=>{ const n=document.getElementById('mm-dtrial'); if(!n||over()) return;
  if(e.key==='Escape'&&n.querySelector('[data-dt=close]')){ e.stopPropagation(); e.preventDefault(); closeTrial(); }
  if(e.key==='Tab'){ const f=[...n.querySelectorAll('button:not([disabled])')]; if(f.length){ e.preventDefault(); f[(f.indexOf(document.activeElement)+(e.shiftKey?f.length-1:1))%f.length].focus(); } } },true);
document.addEventListener('focusin',e=>{ const n=document.getElementById('mm-dtrial'); if(!n||!e.target.closest||e.target.closest('#mm-dtrial,#mm-account,#rs-signin,#titlebar')) return;
  const f=n.querySelector('button:not([disabled])'); if(f) try{ f.focus(); }catch(x){} },true);
// No skip: Escape does nothing while the screen is up, and focus stays inside it (account screens open above it).
document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&document.getElementById('mm-dgate')&&!document.getElementById('mm-account')&&!document.getElementById('rs-signin')){ e.stopPropagation(); e.preventDefault(); } },true);
document.addEventListener('focusin',e=>{ const g=document.getElementById('mm-dgate'); if(!g||!e.target||!e.target.closest) return;
  if(e.target.closest('#mm-dgate,#mm-account,#rs-signin,#mm-dtrial,#titlebar')) return; const f=g.querySelector('button:not([disabled])'); if(f) try{ f.focus(); }catch(x){} },true);
window.MMDiscordGate.render=render; window.MMDiscordGate.showTrial=showTrial; window.MMDiscordGate.showKey=showKey; window.MMDiscordGate.closeTrial=closeTrial; window.MMDiscordGate.claimAnswer=claimAnswer; window.MMDiscordGate.asking=()=>{ const n=document.getElementById('mm-dtrial'); return !!n&&n.dataset.kind==='wait'; }; window.MMDiscordGate.local=local;
})();
