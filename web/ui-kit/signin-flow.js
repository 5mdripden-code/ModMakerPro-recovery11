/* ModMaker 1.7.6 (claude/n176-signin; Jay, Dec 14-15 2026): the Discord sign-in screens.
   Look and wording = Jay's approved mockup "signin-discord" (dark card, Discord blurple buttons, orange accents).

   SWITCH: the host adds license.signInFlow = {discordOnly:true} only while accounts.discordOnlySignIn is on
   (default OFF). Without it this file draws nothing and changes nothing: the 1.7.4 Discord screen (discord-gate.js)
   and the sign-in popout (reskin.js) work exactly as in 1.7.5.1. With it:
     - the required-Discord screen's "signin" and "link" views are drawn here instead (MMSignInFlow.gate), and
     - the header's Sign in opens these screens instead of the popout (MMSignInFlow.open).

   Screens: signin (Continue with Discord, or email + password) / signup (email + password) -> signup-link (Link
   Discord, required: the account is only created once Discord answers) -> signup-done / link (an account without
   Discord, after an email sign-in: Link Discord or Not now) / wait (Discord is open in the browser) / error.
   A Discord that no account uses: the host answers code discord_no_account + emailFirst with the SERVER's sentence;
   it is shown as it came, copyable, with a button back to email sign-in. Nothing is created.
   Every error is selectable text with a Copy button (Jay's rule). Nothing here signs out, removes a key or touches
   saved designs; the session token never reaches the page. */
(function(){
'use strict';
const COPY={
  signinTitle:'Welcome back', signinSub:'Sign in to your ModMaker Pro account',
  discordBtn:'Continue with Discord', emailBtn:'Sign in',
  below:'Signed up with Discord linked? <b>Continue with Discord</b> is all you need next time.',
  signupTitle:'Create your account', signupSub:'Email and password',
  signupNext:'Next you’ll link Discord. It’s required to finish signing up.',
  pwHint:'Use 8+ characters with a mix of letters and numbers.',
  linkTitle:'Link your Discord', linkSubNew:'Finish creating your account',
  linkLead:'Your account doesn’t have Discord linked yet. Link it to sign in with Discord next time.',
  linkLeadAvatar:'Your account doesn’t have Discord linked yet. Link it to sign in with Discord and use your Discord avatar.',
  linkPaused:'Exports stay paused until Discord is linked.',
  linkHint:'Discord opens in your browser so you can approve the link. You’ll come right back here.',
  notNow:'Not now',
  waitSignin:'Signing in with Discord…', waitLink:'Linking your Discord…',
  waitSub:'Approve the request in the Discord window that opened in your browser. This only takes a moment.',
  doneText:'Your account is created and Discord is linked. Next time, just use <b>Continue with Discord</b>.',
  bar:'Discord not linked: exports are paused.',
  failed:'Discord sign-in didn’t finish. Try again.',
  noAccountDetail:'No account was created.',
  otherAccountDetail:'Each Discord account can only be linked once. Sign in with that Discord instead, or link a different Discord account.',
  netDetail:'Check your connection and try again. Nothing was changed.',
  plainDetail:'Nothing was changed.',
  support:'Still stuck? <a data-sf="support">Contact support</a> and paste the error details.',
};
const TITLES={signin:'Couldn’t sign in with Discord', signup:'Couldn’t create your account', link:'Couldn’t link Discord'};
const STEP={signin:'Sign in with Discord', signup:'Create account: Link Discord', link:'Link Discord'};
const NET=/^(offline|timeout|tls|unavailable|server_slow|server_error|bad_response|discord_timeout|discord_port_busy|discord_browser)$/;

/* ---------------- pure part: tested without a page (tests/test_176_signin_page.js) */
function active(L){ return !!(L&&L.signInFlow&&L.signInFlow.discordOnly===true); }
/* d = MMDiscordGate.decide(...). "checking" (a one-off spinner for sessions from old builds) stays with the old screen. */
function takes(L,d){ return active(L)&&!!d&&!!d.show&&d.view!=='checking'; }
function emailOk(s){ s=String(s||'').trim(); return s.length<=254&&/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s); }
function pwProblem(pw){ pw=String(pw||''); return (pw.length<8||pw.length>128)?'Use a password of 8 to 128 characters.':''; }
function strength(pw){ pw=String(pw||''); if(pw.length<8) return pw?1:0;
  let n=1; if(pw.length>=12) n++; if(/[a-z]/i.test(pw)&&/\d/.test(pw)) n++; if(/[^a-z0-9]/i.test(pw)||(/[a-z]/.test(pw)&&/[A-Z]/.test(pw))) n++; return n; }
/* What a Discord answer from the host leads to. flow: signin | signup | link */
function nextAfter(r,flow){
  r=r||{};
  if(r.ok) return flow==='signup'?'signup-done':(r.needsEmail?'add-email':'close');
  if(r.linkOffer) return 'offer';
  if(r.cancelled) return 'back';
  return 'error';
}
function afterEmail(r){ r=r||{}; return r.ok?(r.needsDiscord?'link':'close'):'error'; }
/* The error card. acts: k = email (back to email sign-in) | signup | retry | signin-discord | back */
function errorView(r,flow){
  r=r||{}; flow=TITLES[flow]?flow:'signin';
  const code=String(r.code||'discord_failed');
  const head=String(r.error||r.message||COPY.failed);
  const back={k:'back',label:flow==='signin'?'Back to sign in':(flow==='signup'?'Back to account details':'Back'),cls:'ghost'};
  if(r.emailFirst||code==='discord_no_account')
    return {title:TITLES[flow],head,detail:COPY.noAccountDetail,emailFirst:true,
      acts:[{k:'email',label:'Sign in with email',cls:'primary'},{k:'signup',label:'Create account',cls:'outline'}]};
  if(code==='email_taken')
    return {title:TITLES[flow],head,detail:COPY.plainDetail,emailFirst:false,acts:[{k:'email',label:'Sign in with email',cls:'primary'},back]};
  if(code==='discord_on_other_account'||code==='discord_other_account')
    return {title:TITLES[flow],head,detail:COPY.otherAccountDetail,emailFirst:false,
      acts:[{k:'signin-discord',label:'Sign in with that Discord',cls:'discord',dc:true},{k:'retry',label:'Try a different Discord account',cls:'outline',dc:true},back]};
  return {title:TITLES[flow],head,detail:NET.test(code)?COPY.netDetail:COPY.plainDetail,emailFirst:false,
    acts:[{k:'retry',label:'Try again',cls:'discord',dc:true},back]};
}
/* The copyable details: the code, the reason when the server gave one, the sentence, the step, when, the version. */
function details(r,flow,ctx){
  r=r||{}; ctx=ctx||{};
  const code=String(r.code||'discord_failed').toUpperCase(), reason=r.reason?' ('+String(r.reason)+')':'';
  return 'Error: '+code+reason+'\n'+String(r.error||r.message||COPY.failed)+'\nStep: '+(STEP[flow]||STEP.signin)
    +'\n'+[ctx.when,ctx.version?'ModMaker '+ctx.version:''].filter(Boolean).join(' · ');
}
window.MMSignInFlow={active,takes,emailOk,pwProblem,strength,nextAfter,afterEmail,errorView,details,COPY,TITLES};

const MM=window.MM; if(!MM||typeof document==='undefined') return;
const S=MM.S;
const F=window.MMSignInFlow;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const br=()=>MM.bridge||{};
const G=()=>window.MMDiscordGate||null;

const DC='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19.54 5.34A16.3 16.3 0 0 0 15.5 4.1l-.2.4a11.6 11.6 0 0 1 3.57 1.8 12.6 12.6 0 0 0-10.74 0A11.6 11.6 0 0 1 11.7 4.5l-.2-.4a16.3 16.3 0 0 0-4.05 1.25C4.9 9.1 4.2 12.76 4.55 16.37a16.4 16.4 0 0 0 4.98 2.52l.4-.55a10.6 10.6 0 0 1-1.57-.75l.38-.3a11.7 11.7 0 0 0 9.98 0l.39.3a10.6 10.6 0 0 1-1.58.76l.4.54a16.4 16.4 0 0 0 4.98-2.52c.4-4.18-.7-7.8-2.97-11.03ZM9.68 14.16c-.98 0-1.79-.9-1.79-2s.79-2 1.79-2 1.8.9 1.79 2c0 1.1-.79 2-1.79 2Zm4.64 0c-.98 0-1.79-.9-1.79-2s.79-2 1.79-2 1.8.9 1.79 2c0 1.1-.79 2-1.79 2Z"/></svg>';
const EYE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
const CHECK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const LINK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.07 0l2.12-2.12a5 5 0 0 0-7.07-7.07L10.9 5.03"/><path d="M14 11a5 5 0 0 0-7.07 0L4.8 13.12a5 5 0 0 0 7.07 7.07l1.21-1.21"/></svg>';
const MAIL='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 8.5 6 8.5-6"/></svg>';
const COPYIC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>';
const WARN='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.2"/><path d="M12 7.5v5.2M12 16.4v.1"/></svg>';
const IMG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/></svg>';
const XIC='<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>';
const CREST='brand/crest-signin.webp';      // the transparent crest from the approved mockup
const TERMS='https://streamproofed.com/terms', PRIVACY='https://streamproofed.com/privacy';

/* screen: '' (closed) | signin | signup | signup-link | signup-done | link | wait | error.  need: the host's Discord gate
   asks for this screen (no close button).  pw: only held between sign-up step 1 and the Discord answer, then dropped. */
const st={screen:'',need:false,flow:'signin',back:'signin',email:'',pw:'',err:null,busy:false,notNow:false,canGrace:false,focusEmail:false,gateErr:'',claim:false};

const avatarOn=()=>!!window.MMDiscordAvatar;       // the Discord avatar job (separate branch): its lines show only when it is in
function acct(){ return (S.license&&S.license.account)||{}; }
function take(r){ if(r&&r.license&&typeof r.license==='object'){ S.license=r.license; try{ if(window.MMLicense&&MMLicense.renderChip) MMLicense.renderChip(); }catch(e){} } }
function when(){ try{ return new Date().toLocaleString('en-US',{year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}); }catch(e){ return new Date().toISOString(); } }
function copyText(text,btn){
  const lab=btn&&btn.querySelector('span'), was=lab?lab.textContent:'';
  const done=()=>{ if(!btn) return; btn.classList.add('ok'); if(lab) lab.textContent='Copied'; setTimeout(()=>{ btn.classList.remove('ok'); if(lab) lab.textContent=was; },1500); };
  const b=br();
  if(typeof b.copyText==='function'){ Promise.resolve(b.copyText(text)).then(done,done); return; }
  try{ navigator.clipboard.writeText(text).then(done,done); }catch(e){ done(); }
}
function openUrl(u){ const b=br(); if(u&&typeof b.openExternal==='function') Promise.resolve(b.openExternal(u)).catch(()=>{}); }

/* ---------------- pieces */
const brand=()=>'<div class="sf-brand"><img src="'+CREST+'" alt=""><div class="sf-wm">ModMaker <span class="sf-pro">PRO</span></div></div>';
const beta=()=>'<span class="sf-beta mm-beta">'+((window.MMBeta&&window.MMBeta.TEXT)||'Beta')+'</span>';   // tester176: the words come from the shared Beta component (beta-badge.js, one shared component)
const betaNote=()=>'<div class="sf-betarow"><span class="sf-beta-note mm-beta-note" role="note">'+((window.MMBeta&&window.MMBeta.NOTE)||'Beta')+'</span></div>';
const closeBtn=()=>st.need?'':'<button type="button" class="sf-x" data-sf="close" aria-label="Close">'+XIC+'</button>';
const btn=(k,label,cls,dc,extra)=>'<button type="button" class="sf-btn '+cls+'" data-sf="'+k+'"'+(extra||'')+'>'+(dc?DC:'')+esc(label)+'</button>';
function steps(n){ return '<div class="sf-steps">'+['Account','Link Discord','Done'].map((l,i)=>{ const k=i+1, cls=k<n?'done':(k===n?'on':'');
  return (i?'<span class="bar"></span>':'')+'<span class="s '+cls+'"><span class="n">'+(k<n?CHECK:k)+'</span>'+l+'</span>'; }).join('')+'</div>'; }
function pwField(id,label,right,ph,ac,val){ return '<div class="sf-field"><label for="'+id+'"><span>'+label+'</span>'+(right||'')+'</label><div class="sf-inp"><input id="'+id+'" class="sf-pw" type="password" maxlength="128" placeholder="'+esc(ph||'••••••••')+'" autocomplete="'+ac+'" value="'+esc(val||'')+'">'
  +'<button type="button" class="sf-eye" data-sf="eye" data-for="'+id+'" aria-label="Show password">'+EYE+'</button></div>'; }
const linkArt=()=>'<div class="sf-linkart" aria-hidden="true"><div class="sf-tile"><img src="'+CREST+'" alt=""></div><div class="sf-linkline"><i></i><span class="k">'+LINK+'</span><i class="r"></i></div><div class="sf-tile dc">'+DC+'</div></div>';
/* a short error line inside a form: selectable, with Copy */
const alertBox=(text)=>text?'<div class="sf-alert" role="alert">'+WARN+'<div class="at sf-errtext">'+esc(text)+'</div><button type="button" class="sf-copy" data-sf="copy-line">'+COPYIC+'<span>Copy</span></button></div>':'';
function graceRow(){ const g=G(); if(!(st.need&&st.canGrace&&g)) return '';
  return '<div class="sf-grace"><p>'+esc(g.COPY.graceLine)+'</p>'+btn('grace',g.COPY.graceBtn,'ghost sm')+'</div>'; }
/* an update stays installable from a required screen (same rule as the 1.7.4 screen) */
function updRow(){ const g=G(); if(!(st.need&&g&&g.updView&&window.MMLicense&&typeof MMLicense.doUpdate==='function')) return '';
  const r=g.updView(S.update); if(!r) return '';
  return '<div class="sf-upd"><span>'+esc(r.text)+'</span>'+(r.btn?btn('update',r.btn,'outline sm'):'')+'</div>'+(r.err?alertBox(r.err):''); }

/* ---------------- screens */
/* 1.9.1 app191.welcome (app-191.js, default off): what a first start shows instead of "Welcome back". */
const hello=()=>window.MM191&&window.MM191.isNew(S.license)?'welcome':'signin';
const V={
  welcome(){ const W=window.MM191.WELCOME; return brand()+'<section class="sf-card" aria-labelledby="sf-title">'+beta()+closeBtn()
    +'<div class="sf-h"><h1 id="sf-title">'+W.title+'</h1><p>'+W.sub+'</p></div>'
    +'<div class="sf-b">'+alertBox(st.gateErr)+btn('dc-signin',COPY.discordBtn,'discord',true)+'<p class="sf-hint sf-center">'+W.below+'</p>'+graceRow()+'</div>'
    +'<div class="sf-f"><a class="sf-quiet" data-sf="to-signup" tabindex="0" role="button">'+W.signup+'</a> · <a class="sf-quiet" data-sf="to-signin" tabindex="0" role="button">'+W.signin+'</a></div></section>'
    +'<p class="sf-below">By continuing you agree to the <a data-sf="terms" tabindex="0" role="button">Terms</a> and <a data-sf="privacy" tabindex="0" role="button">Privacy Policy</a>.</p>'
    +betaNote(); },

  signin(){ return brand()+'<section class="sf-card" aria-labelledby="sf-title">'+beta()+closeBtn()
    +'<div class="sf-h"><h1 id="sf-title">'+COPY.signinTitle+'</h1><p>'+COPY.signinSub+'</p></div>'
    +'<div class="sf-b">'+alertBox(st.gateErr)+btn('dc-signin',COPY.discordBtn,'discord',true)
    +'<div class="sf-or">or</div>'
    +'<form data-form="signin" novalidate><div class="sf-field"><label for="sf-em">Email</label><div class="sf-inp"><input id="sf-em" type="email" maxlength="254" placeholder="you@example.com" autocomplete="username" value="'+esc(st.email)+'"></div></div>'
    +pwField('sf-pw','Password','<a data-sf="forgot" tabindex="0" role="button">Forgot password?</a>','','current-password')+'</div>'
    +'<div class="sf-formmsg"></div>'
    +'<div class="sf-actions"><button type="submit" class="sf-btn primary">'+COPY.emailBtn+'</button></div></form>'+graceRow()+'</div>'
    +'<div class="sf-f">Don’t have an account? <a data-sf="to-signup" tabindex="0" role="button">Create account</a></div></section>'
    +'<p class="sf-below">'+COPY.below+'<span class="sf-extra"><br>By continuing you agree to the <a data-sf="terms" tabindex="0" role="button">Terms</a> and <a data-sf="privacy" tabindex="0" role="button">Privacy Policy</a>.</span></p>'
    +betaNote(); },

  signup(){ const n=strength(st.pw); return brand()+'<section class="sf-card" aria-labelledby="sf-title">'+beta()+closeBtn()
    +'<div class="sf-h">'+steps(1)+'<h1 id="sf-title">'+COPY.signupTitle+'</h1><p>'+COPY.signupSub+'</p></div>'
    +'<div class="sf-b"><form data-form="signup" novalidate>'
    +'<div class="sf-field"><label for="sf-em">Email</label><div class="sf-inp"><input id="sf-em" type="email" maxlength="254" placeholder="you@example.com" autocomplete="username" value="'+esc(st.email)+'"></div></div>'
    +pwField('sf-pw','Password','','At least 8 characters','new-password',st.pw)
    +'<div class="sf-meter" aria-hidden="true">'+[1,2,3,4].map(i=>'<i'+(i<=n?' class="on"':'')+'></i>').join('')+'</div><p class="sf-hint">'+COPY.pwHint+'</p></div>'
    +'<div class="sf-formmsg"></div>'
    +'<div class="sf-actions"><button type="submit" class="sf-btn primary">Continue</button></div></form>'
    +'<p class="sf-hint sf-center">'+COPY.signupNext+'</p></div>'
    +'<div class="sf-f">Already have an account? <a data-sf="to-signin" tabindex="0" role="button">Sign in</a></div></section>'+betaNote(); },

  'signup-link'(){ return brand()+'<section class="sf-card" aria-labelledby="sf-title">'+beta()+closeBtn()
    +'<div class="sf-h">'+steps(2)+'</div>'
    +'<div class="sf-b sf-center" style="padding-top:0"><div class="sf-center"><span class="sf-req">Required</span></div>'+linkArt()
    +'<h1 id="sf-title">'+COPY.linkTitle+'</h1><p class="sf-sub">'+COPY.linkSubNew+'</p>'
    +'<ul class="sf-perks"><li>'+CHECK+'<span>Use <b>Continue with Discord</b> to sign in next time</span></li>'
    +(avatarOn()?'<li>'+IMG+'<span>Your <b>Discord avatar</b> becomes your picture</span></li>':'')
    +'<li>'+LINK+'<span>Your license stays tied to your Discord</span></li></ul>'
    +'<div class="sf-actions">'+btn('dc-signup','Link Discord','discord',true)+'</div>'
    +'<p class="sf-hint">'+COPY.linkHint+'</p></div>'
    +'<div class="sf-f"><a class="sf-quiet" data-sf="to-signup" tabindex="0" role="button">← Back to account details</a></div></section>'+betaNote(); },

  'signup-done'(){ const name=acct().name; return brand()+'<section class="sf-card" aria-labelledby="sf-title">'+beta()
    +'<div class="sf-h">'+steps(3)+'</div>'
    +'<div class="sf-b sf-center" style="padding-top:0"><div class="sf-okic">'+CHECK+'</div>'
    +'<h1 id="sf-title">You’re all set'+(name?', '+esc(name):'')+'</h1>'
    +'<p class="sf-sub">'+COPY.doneText+'</p>'
    +'<div class="sf-actions">'+btn('finish','Open ModMaker','primary')+'</div></div></section>'+betaNote(); },

  link(){ const A=acct(), who=A.email||st.email||A.name||''; return brand()+'<section class="sf-card" aria-labelledby="sf-title">'+beta()+closeBtn()
    +'<div class="sf-b sf-top sf-center">'
    +(who?'<div class="sf-signedas"><span class="ic">'+MAIL+'</span><span class="e">'+esc(who)+'</span><span class="s">Signed in</span></div>':'')
    +alertBox(st.gateErr)+linkArt()+'<h1 id="sf-title">'+COPY.linkTitle+'</h1>'
    +'<p class="sf-sub">'+(avatarOn()?COPY.linkLeadAvatar:COPY.linkLead)+(st.need?' '+COPY.linkPaused:'')+'</p>'
    +'<ul class="sf-perks"><li>'+DC.replace('<svg','<svg class="dc"')+'<span><b>Continue with Discord</b> to sign in next time</span></li>'
    +(avatarOn()?'<li>'+IMG+'<span>Your <b>Discord avatar</b> becomes your profile picture</span></li>':'')+'</ul>'
    +'<div class="sf-stack sf-actions">'+btn('dc-link','Link Discord','discord',true)+btn('not-now',COPY.notNow,'ghost')+'</div>'+graceRow()+'</div></section>'+betaNote(); },

  wait(){ const linking=st.flow!=='signin'; return brand()+'<section class="sf-card" aria-labelledby="sf-title">'+beta()
    +'<div class="sf-b sf-top"><div class="sf-load" role="status"><div class="sf-spin" aria-hidden="true"><div class="ring"></div><div class="core">'+DC+'</div></div>'
    +'<h1 id="sf-title">'+(linking?COPY.waitLink:COPY.waitSignin)+'</h1><p class="sf-sub">'+COPY.waitSub+'</p>'
    +'<div class="sf-lsteps"><div class="sf-ls done"><span class="d">'+CHECK+'</span>Opened Discord</div><div class="sf-ls act"><span class="d">'+CHECK+'</span>Waiting for you to approve</div>'
    +'<div class="sf-ls"><span class="d">'+CHECK+'</span>'+(st.flow==='signin'?'Checking your account':(st.flow==='signup'?'Creating your account':'Linking your Discord'))+'</div></div></div>'
    +'<div class="sf-cancel">'+btn('cancel','Cancel','outline sm')+'</div></div></section>'+betaNote(); },

  error(){ const e=st.err||{r:{},flow:'signin'}, v=errorView(e.r,e.flow); if(st.claim) v.acts=claimActs(v.acts,e.r);
    return brand()+'<section class="sf-card sf-wide" aria-labelledby="sf-title">'+beta()+closeBtn()+'<div class="sf-b sf-top">'
    +'<div class="sf-center sf-errhead"><div class="sf-erric">'+WARN+'</div><h1 id="sf-title">'+esc(v.title)+'</h1></div>'
    +'<div class="sf-alert" role="alert">'+WARN+'<div><div class="at sf-errtext" id="sf-errline">'+esc(v.head)+'</div><div class="ad">'+esc(v.detail)+'</div></div></div>'
    +'<div class="sf-errcode"><div class="eh"><span>Error details · select to copy</span><button type="button" class="sf-copy" data-sf="copy-err">'+COPYIC+'<span>Copy error</span></button></div>'
    +'<pre id="sf-errtext" tabindex="0">'+esc(details(e.r,e.flow,{when:e.when,version:S.appVersion||''}))+'</pre></div>'
    +'<div class="sf-stack sf-two">'+v.acts.map(a=>btn('err-'+a.k,a.label,a.cls,a.dc)).join('')+'</div>'+graceRow()
    +'<p class="sf-support">'+COPY.support+'</p></div></section>'+betaNote(); },
};

/* ---------------- drawing */
function host(){ let n=document.getElementById('mm-signin'); if(n) return n;
  n=document.createElement('div'); n.id='mm-signin'; n.setAttribute('role','dialog'); n.setAttribute('aria-modal','true'); n.setAttribute('aria-labelledby','sf-title');
  n.addEventListener('click',onClick); n.addEventListener('submit',onSubmit); n.addEventListener('input',onInput);
  n.addEventListener('keydown',e=>{ if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches('a[data-sf]')){ e.preventDefault(); e.target.click(); } });
  document.body.appendChild(n); return n; }
function keep(){ const n=document.getElementById('mm-signin'); if(!n) return; const em=n.querySelector('#sf-em'); if(em) st.email=em.value.trim(); }
function paint(){
  if(!st.screen){ const n=document.getElementById('mm-signin'); if(n) n.remove(); document.documentElement.classList.remove('sf-open'); return; }
  const n=host(); n.dataset.view=st.screen; n.dataset.need=st.need?'1':'0'; n.scrollTop=0;
  document.documentElement.classList.add('sf-open');
  const upd=updRow();
  /* tall: this state carries an extra message, so short windows drop the brand row and the hint (signin-flow.css) */
  n.dataset.base=(st.screen==='error'||st.gateErr||(st.need&&st.canGrace&&(st.screen==='signin'||st.screen==='welcome'||st.screen==='link'))||upd)?'1':'0'; n.dataset.tall=n.dataset.base;
  n.innerHTML='<div class="sf-in">'+(V[st.screen]||V.signin)()+'<div class="sf-updbox">'+upd+'</div></div>';
  st.sig=sig();
  let f=null;
  if(st.screen==='welcome') f=n.querySelector('[data-sf="dc-signin"]');
  else if(st.screen==='signin') f=st.focusEmail?n.querySelector('#sf-em'):n.querySelector('[data-sf="dc-signin"]');
  else if(st.screen==='signup') f=n.querySelector('#sf-em');
  else f=n.querySelector('.sf-btn.primary,.sf-btn.discord,.sf-btn');
  st.focusEmail=false;
  if(f) try{ f.focus({preventScroll:true}); }catch(e){}
}
/* what a redraw depends on besides typed text: the host's gate only redraws when one of these changed, so a licence
   refresh in the background never wipes a half-typed email or password */
function sig(){ return [st.screen,st.need?1:0,st.canGrace?1:0,st.gateErr].join('|'); }
function paintUpd(){ const n=document.getElementById('mm-signin'), box=n&&n.querySelector('.sf-updbox'); if(!box) return; const upd=updRow(); box.innerHTML=upd; if(upd) n.dataset.tall='1'; }
function go(screen){ keep(); st.screen=screen; if(screen!=='signin'&&screen!=='welcome'&&screen!=='link') st.gateErr=''; paint(); }
function close(force){ if(st.need&&!force) return; st.claim=false; st.pw=''; st.err=null; st.gateErr=''; st.busy=false; st.screen=''; paint(); }
function bar(on){ let n=document.getElementById('mm-signin-bar');
  if(!on){ if(n) n.remove(); return; }
  if(n) return;
  n=document.createElement('div'); n.id='mm-signin-bar'; n.setAttribute('role','status');
  n.innerHTML='<span class="dot" aria-hidden="true"></span><span>'+esc(COPY.bar)+'</span><button type="button">'+DC+'Link Discord</button>';
  n.querySelector('button').addEventListener('click',()=>{ st.notNow=false; bar(false); st.need=true; go('link'); regate(); });
  document.body.appendChild(n); }
function regate(){ const g=G(); if(g&&g.render) try{ g.render(); }catch(e){} }
function formMsg(text,isErr){ const n=document.getElementById('mm-signin'), box=n&&n.querySelector('.sf-formmsg'); if(!box) return;
  n.dataset.tall=text?'1':(n.dataset.base||'0');
  box.innerHTML=!text?'':(isErr?alertBox(text):'<p class="sf-note" role="status">'+esc(text)+'</p>'); }
function formBusy(on,label){ const n=document.getElementById('mm-signin'); if(!n) return;
  n.querySelectorAll('button,input').forEach(x=>{ x.disabled=!!on; });
  const s=n.querySelector('form button[type=submit]'); if(s){ if(on){ s.dataset.was=s.textContent; s.textContent=label||s.textContent; } else if(s.dataset.was){ s.textContent=s.dataset.was; } } }

/* ---------------- the host's Discord gate (discord-gate.js asks before it draws its own screen) */
function gate(d,local){
  st.canGrace=!!d.canGrace;
  if(local&&local.err){ st.notNow=false; st.gateErr=String(local.err); local.err=''; }     // e.g. an export was refused: the screen comes back
  const want=d.view==='signin'?'signin':'link';
  if(want==='link'&&st.notNow){ if(st.screen&&st.need&&!st.busy){ st.need=false; close(true); } bar(true); return 'bar'; }
  bar(false); st.need=true;
  if(st.busy) return 'screen';
  const fits=want==='signin'?['signin','welcome','signup','signup-link','wait','error']:['link','wait','error','signup-done'];
  if(st.screen==='welcome'&&hello()!=='welcome') st.screen='signin';
  if(fits.indexOf(st.screen)<0){ st.screen=want==='signin'?hello():want; }
  if(!document.getElementById('mm-signin')||st.sig!==sig()) paint(); else paintUpd();
  return 'screen';
}
function release(){
  bar(false); st.notNow=false;
  if(!st.need) return;
  st.need=false;
  if(st.screen==='wait'||st.screen==='signup-done'){ paint(); return; }     // the answer is on its way / the person closes it
  close(true);
}
function open(mode){
  if(!active(S.license)) return false;
  if(st.screen&&st.screen!=='') return true;
  st.need=false; st.err=null; go(mode==='create'||mode==='signup'?'signup':hello()); return true;
}

/* ---------------- actions */
function discord(flow){
  const b=br(); keep();
  st.flow=flow; st.back=st.screen==='error'||st.screen==='wait'?(flow==='signup'?'signup-link':(flow==='link'?'link':hello())):st.screen;
  if(typeof b.discordSignIn!=='function'){ fail({ok:false,code:'old_host',error:'This needs a newer ModMaker.'},flow); return; }
  const args=flow==='signup'?{mode:'create',email:st.email,password:st.pw,confirm:st.pw}:{mode:flow==='link'?'link':'signin'};
  if(st.claim) args.claim=true;
  st.busy=true; st.err=null; go('wait');
  Promise.resolve(b.discordSignIn(args)).then(r=>done(r||{},flow)).catch(e=>done({ok:false,code:(st.claim&&e&&e.code)||'discord_failed',error:(e&&e.message)||COPY.failed},flow));
}
/* 1.9.0: "Claim free" / "Start free trial" (license-ui.js): the same waiting and error screens, then the trial's answer
   (discord-gate.js). Cancel and Back lead to the popup the press came from. */
function claim(flow){
  if(!active(S.license)) return false;
  if(st.busy||st.need) return true;
  st.claim=true; st.screen=''; st.err=null; discord(flow==='link'?'link':'signin'); return true;
}
function claimActs(acts,r){ return acts.map(a=>a.k==='back'?Object.assign({},a,{label:'Back'})
  :(a.k==='retry'&&r.code==='signin_required'?Object.assign({},a,{k:'signin-discord',label:'Sign in with Discord'}):a)); }
function claimBack(){ close(true); if(window.MM.claimFree) MM.claimFree.open(); }
function fail(r,flow){ if(st.claim&&r.code==='signin_required') r=Object.assign({},r,{error:'Sign in again to start your free 2 hours.'}); st.err={r,flow,when:when()}; st.screen='error'; paint(); }
function done(r,flow){
  st.busy=false;
  const g=G(); if(g&&g.local) g.local.lastCode=r.ok?'':(r.cancelled?'':String(r.code||'discord_failed'));    // the offline-grace rule stays the gate's
  const to=nextAfter(r,flow);
  if(r.ok) take(r);
  if(st.claim&&(to==='close'||to==='add-email')&&g&&g.claimAnswer){ st.need=false; close(true); regate(); g.claimAnswer(); return; }
  if(st.claim&&to==='back'){ claimBack(); return; }
  if(to==='signup-done'){ st.pw=''; try{ document.dispatchEvent(new CustomEvent('rs-create',{detail:{email:st.email}})); }catch(x){} st.screen='signup-done'; paint(); return; }
  if(to==='close'){ st.need=false; close(true); regate(); return; }
  if(r.ok&&r.newAccount&&flow==='signin'&&window.MM191&&window.MM191.on('welcome')){ /* 1.9.1: made just now, straight into the app; the email can be added in the account window */
    st.need=false; close(true); regate(); if(MM.toast) MM.toast(window.MM191.WELCOME.done,'ok',4200); return; }
  if(to==='add-email'){ st.need=false; close(true); regate(); if(window.MMAccount&&MMAccount.open) MMAccount.open('add-email'); return; }
  if(to==='offer'){ st.screen=st.back; if(!st.need) close(true); else paint(); if(window.MMAccount&&MMAccount.afterDiscord) MMAccount.afterDiscord(r); return; }
  if(to==='back'){ st.screen=st.back; paint(); return; }
  fail(r,flow); if(st.need) regate();
}
function emailSignIn(){
  const n=document.getElementById('mm-signin'), em=n.querySelector('#sf-em'), pw=n.querySelector('#sf-pw');
  const email=(em.value||'').trim(), pass=pw.value||''; st.email=email; formMsg('');
  if(!emailOk(email)){ formMsg('Enter a valid email address.',true); em.focus(); return; }
  if(!pass){ formMsg('Enter your password.',true); pw.focus(); return; }
  const b=br(); if(typeof b.signIn!=='function'){ formMsg('This needs a newer ModMaker.',true); return; }
  formBusy(true,'Signing in…');
  Promise.resolve(b.signIn({email:email,password:pass})).then(r=>{ r=r||{};
    const to=afterEmail(r);
    if(to==='error'){ formBusy(false); formMsg(r.error||r.message||'Couldn’t sign in. Check your email and password.',true); return; }
    take(r); try{ document.dispatchEvent(new CustomEvent('rs-login',{detail:{email:email}})); }catch(x){}
    if(to==='link'){ st.screen='link'; paint(); regate(); return; }
    st.need=false; close(true); regate();
  }).catch(e=>{ formBusy(false); formMsg((e&&e.message)||'Couldn’t sign in. Try again.',true); });
}
function signupNext(){
  const n=document.getElementById('mm-signin'), em=n.querySelector('#sf-em'), pw=n.querySelector('#sf-pw');
  const email=(em.value||'').trim(), pass=pw.value||''; st.email=email; formMsg('');
  if(!emailOk(email)){ formMsg('Enter a valid email address.',true); em.focus(); return; }
  const p=pwProblem(pass); if(p){ formMsg(p,true); pw.focus(); return; }
  st.pw=pass; st.screen='signup-link'; paint();
}
function forgot(){
  const n=document.getElementById('mm-signin'), em=n.querySelector('#sf-em'), email=(em&&em.value||'').trim(); st.email=email;
  if(!emailOk(email)){ formMsg('Type your email above, then press Forgot password? again.',true); if(em) em.focus(); return; }
  const b=br(); if(typeof b.forgotPassword!=='function'){ if(window.MMAccount&&MMAccount.open) MMAccount.open('forgot'); return; }
  formMsg(''); formBusy(true);
  Promise.resolve(b.forgotPassword({email:email})).then(r=>{ formBusy(false);
    if(r&&r.ok) formMsg(r.message||'If that email has an account, a reset link is on its way.',false);
    else formMsg((r&&r.error)||'Couldn’t send the reset link. Try again.',true);
  }).catch(e=>{ formBusy(false); formMsg((e&&e.message)||'Couldn’t send the reset link. Try again.',true); });
}
function onSubmit(e){ const f=e.target.closest&&e.target.closest('form[data-form]'); if(!f) return; e.preventDefault();
  if(f.dataset.form==='signin') emailSignIn(); else if(f.dataset.form==='signup') signupNext(); }
function onInput(e){ if(st.screen!=='signup'||!e.target||e.target.id!=='sf-pw') return;
  const n=strength(e.target.value), bars=document.querySelectorAll('#mm-signin .sf-meter i'); bars.forEach((b,i)=>b.classList.toggle('on',i<n)); }
function onClick(e){
  const t=e.target.closest&&e.target.closest('[data-sf]'); if(!t||t.disabled) return;
  const k=t.dataset.sf;
  if(k==='eye'){ const i=document.getElementById(t.dataset.for); if(i){ i.type=i.type==='password'?'text':'password'; t.setAttribute('aria-label',i.type==='password'?'Show password':'Hide password'); } return; }
  if(k==='copy-err'){ const p=document.getElementById('sf-errtext'); copyText(p?p.textContent:'',t); return; }
  if(k==='copy-line'){ const box=t.closest('.sf-alert'), s=box&&box.querySelector('.sf-errtext'); copyText(s?s.textContent:'',t); return; }
  if(k==='close'){ close(false); return; }
  if(k==='forgot'){ e.preventDefault(); forgot(); return; }
  if(k==='terms'||k==='privacy'){ e.preventDefault(); openUrl(k==='terms'?TERMS:PRIVACY); return; }
  if(k==='support'){ e.preventDefault(); openUrl((S.license&&S.license.discordUrl)||'https://streamproofed.com/discord'); return; }
  if(k==='to-signup'){ e.preventDefault(); go('signup'); return; }
  if(k==='to-signin'){ e.preventDefault(); st.pw=''; go('signin'); return; }
  if(k==='dc-signin') return discord('signin');
  if(k==='dc-signup') return discord('signup');
  if(k==='dc-link') return discord('link');
  if(k==='cancel'){ const b=br(); if(typeof b.cancelDiscordSignIn==='function') b.cancelDiscordSignIn({}); return; }
  if(k==='finish'){ st.need=false; close(true); regate(); return; }
  if(k==='not-now'){ const asked=st.need; st.need=false; close(true); if(asked){ st.notNow=true; regate(); } return; }
  if(k==='grace'){ const g=G(); if(g&&g.local){ g.local.grace=true; g.local.err=''; regate(); } return; }
  if(k==='update'){ try{ MMLicense.doUpdate(); }catch(x){} return; }
  if(k.indexOf('err-')===0){ const a=k.slice(4), flow=(st.err&&st.err.flow)||'signin';
    if(a==='email'){ st.pw=''; st.focusEmail=true; st.err=null; go('signin'); return; }
    if(a==='signup'){ st.err=null; go('signup'); return; }
    if(a==='signin-discord') return discord('signin');
    if(a==='retry') return discord(flow);
    if(a==='back'&&st.claim){ claimBack(); return; }
    if(a==='back'){ st.err=null; go(flow==='signup'?'signup':(flow==='link'?'link':'signin')); return; }
  }
}

/* ---------------- wiring */
MM.hook('init',()=>{
  const b=br(), prevUpd=b.onUpdate;
  b.onUpdate=function(){ if(typeof prevUpd==='function') prevUpd.apply(this,arguments); setTimeout(paintUpd,0); };
});
/* Escape closes a screen the person opened themselves; a required screen has no way round it (as in 1.7.4). Not while an answer is awaited: the Discord way says so
   in st.busy, an email sign-in and a password reset only switch the form off (formBusy), and their answer needs the screen. */
document.addEventListener('keydown',e=>{ if(e.key!=='Escape'||!document.getElementById('mm-signin')||(document.getElementById('mm-account')||{hidden:true}).hidden===false) return;
  e.stopPropagation(); e.preventDefault(); if(!st.need&&!st.busy&&!document.getElementById('mm-signin').querySelector('form button[type=submit]:disabled')) close(false); },true);
document.addEventListener('focusin',e=>{ const n=document.getElementById('mm-signin'); if(!n||!e.target||!e.target.closest) return;
  if(e.target.closest('#mm-signin,#mm-account,#mm-dtrial,#titlebar,#rs-signin')) return; const f=n.querySelector('button:not([disabled]),input:not([disabled])'); if(f) try{ f.focus(); }catch(x){} },true);
Object.assign(F,{gate,release,open,claim,state:st,paint});
})();
