/* Account screens. Copy and order from the approved mockup.
   No prices and no release numbers. Last 4 until an owner-only lookup exists.
   Example whole keys are only used when a chip is marked data-example (the preview). */
(function(){
const DC='<svg viewBox="0 0 24 24" width="16" fill="currentColor" aria-hidden="true"><path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.3a18.4 18.4 0 0 0-5.6 0L8.6 3a19.7 19.7 0 0 0-4.9 1.5C.6 9.1-.3 13.6.1 18a19.9 19.9 0 0 0 6 3l1.3-2.1a12.9 12.9 0 0 1-2-1l.5-.4a14.2 14.2 0 0 0 12.2 0l.5.4c-.6.4-1.3.7-2 1l1.3 2.1a19.8 19.8 0 0 0 6-3c.5-5.1-.8-9.6-3.6-13.6ZM8.5 15.3c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Zm7 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Z"/></svg>';
const COPY='<svg viewBox="0 0 24 24" width="14" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>';
function chip(last4, example){
  const ex=example?' data-example="'+example+'"':'';
  return '<button type="button" class="keychip'+(example?' big':'')+'" data-key="'+last4+'"'+ex+' title="Click to show and copy the whole key"><span class="kv">…'+last4+'</span>'+COPY+'<span class="kmsg" role="status" aria-live="polite"></span></button>';
}
function pill(kind, text){ return '<span class="pill '+kind+'"><span class="d"></span>'+text+'</span>'; }
function callout(title, text, button){
  return '<div class="callout"><div>'+DC+'</div><div><h3>'+title+'</h3><p>'+text+'</p></div><div class="act">'+button+'</div></div>';
}
function discordBtn(label, id, full){ return '<button type="button" class="btn discord'+(full?' full':'')+'" id="'+id+'">'+DC+label+'</button>'; }
const LINK_BTN=discordBtn('Link Discord','btn-link-discord');
const SCREENS={
signin(){ return '<div class="auth"><img class="crest" src="brand/crest.webp" alt=""><h1>Log in to ModMaker</h1><p class="mut">Use your StreamProofed account to unlock your key in the app.</p><div class="card">'+discordBtn('Login with Discord','btn-discord-login',true)+'<div class="or">OR</div><form id="form-login"><label for="login-email">Email</label><input id="login-email" type="email" autocomplete="username"><label for="login-pw">Password <button type="button" class="link" id="btn-forgot">Forgot password?</button></label><input id="login-pw" type="password" autocomplete="current-password"><button class="btn primary full" style="margin-top:16px" type="submit">Login</button></form><div class="err" id="login-err" role="status" hidden></div></div><div class="below">New here? <button type="button" id="go-create">Create account</button></div><div class="below">Bought before accounts? Create your account with the email on your receipt and your key follows you. <button type="button" id="go-lost-key">Lost your key?</button></div></div>'; },
create(){ return '<div class="auth"><img class="crest" src="brand/crest.webp" alt=""><h1>Create your account</h1><p class="mut">An account needs three things: your email, a password and your Discord. Discord opens in your browser to link.</p><div class="card"><form id="form-create" novalidate><label for="create-email">Email</label><input id="create-email" type="email" autocomplete="username"><label for="create-pw">Password</label><input id="create-pw" type="password" placeholder="At least 8 characters" autocomplete="new-password"><label for="create-pw2">Confirm password</label><input id="create-pw2" type="password" placeholder="Type it again" autocomplete="new-password"><button class="btn discord full" style="margin-top:16px" type="submit" id="btn-create-discord">'+DC+'Create account with Discord</button></form><div class="err" id="create-err" role="status" hidden></div></div><div class="below">Already have an account? <button type="button" id="go-login">Log in</button></div></div>'; },
forgot(){ return '<div class="auth"><img class="crest" src="brand/crest.webp" alt=""><h1>Reset your password</h1><p class="mut">We\'ll email you a link. It works once, and it expires in 45 minutes.</p><div class="card"><form id="form-forgot"><label for="forgot-email">Email</label><input id="forgot-email" type="email"><button class="btn primary full" style="margin-top:16px" type="submit">Send reset link</button></form><div class="err" id="forgot-err" role="status" hidden></div></div><div class="below"><button type="button" id="go-login">Log in</button></div></div>'; },
'add-email'(){ return '<div class="auth"><img class="crest" src="brand/crest.webp" alt=""><h1>Add your email</h1><p class="mut">Your account was made with Discord and has no email yet. Add one and we\'ll send a link to verify it. You need a verified email for the free trial and to get your keys back.</p><div class="card"><form id="form-add-email"><label for="add-email-in">Email</label><input id="add-email-in" type="email" autocomplete="email"><button class="btn primary full" style="margin-top:16px" type="submit">Send verify link</button></form><div class="err" id="add-email-err" role="status" hidden></div></div><div class="below"><button type="button" id="btn-later">Not now</button></div></div>'; },
'old-key'(){ return '<div class="auth"><img class="crest" src="brand/crest.webp" alt=""><h1>Have an old key? Enter it</h1><p class="mut">Paste a key you got before accounts. It is added to your account with the time it has left and the PCs it is on. Nothing is merged or deleted.</p><div class="card"><form id="form-old-key"><label for="old-key-in">Key</label><input id="old-key-in" autocomplete="off" spellcheck="false"><button class="btn primary full" style="margin-top:16px" type="submit">Add my key</button></form><div class="err" id="old-key-err" role="status" hidden></div></div><div class="below">Can\'t find it? <button type="button" id="go-lost-key">Lost your key?</button></div><div class="below"><button type="button" id="btn-later">Close</button></div></div>'; },
'lost-key'(){ return '<div class="auth"><img class="crest" src="brand/crest.webp" alt=""><h1>Find your key</h1><p class="mut">Enter the email on your receipt. We\'ll email the last 4 characters of your key and a link to get back in.</p><div class="card"><form id="form-lost-key"><label for="lost-key-in">Email</label><input id="lost-key-in" type="email" autocomplete="email"><button class="btn primary full" style="margin-top:16px" type="submit">Email me</button></form><div class="err" id="lost-key-err" role="status" hidden></div></div><div class="below"><button type="button" id="btn-later">Back</button></div></div>'; },
account(v){ return account(v,false); },
'account-unlinked'(v){ return account(v,true); },
postpay(v){ return postpay(v); },
'add-key'(v){ return account(v,false)+modal('Add another key','<p class="mut sm" id="add-key-hint">'+addKeyHint(v)+'</p><p class="mut sm">Paste a key from your email or your account page.</p><label for="add-key-in">Key</label><input id="add-key-in" autocomplete="off" spellcheck="false"><div class="err" id="add-key-err" role="status" hidden></div>','<button type="button" class="btn ghost" id="modal-cancel">Cancel</button><button type="button" class="btn primary" id="modal-ok">Add key</button>'); },
'remove-key'(v){ return account(v,false)+modal('Remove key from this PC?','<p>This key will stop working on this PC.</p><div class="err" id="remove-key-err" role="status" hidden></div><p class="mut sm">Your key stays on your account and keeps its time. You can add it back later. This does not cancel or refund anything.</p>','<button type="button" class="btn ghost" id="modal-cancel">Keep it</button><button type="button" class="btn danger" id="modal-ok">Remove from this PC</button>'); }
};
function account(v, unlinked){
  v=v||{};
  const who=v.name||v.email||'';
  const discord=unlinked?pill('bad','Discord not linked'):pill('ok','Discord linked');
  const email=v.emailVerified?pill('ok','Email verified'):'';
  const verify=v.emailVerified?'':(v.needsEmail||!v.email?'<div class="quiet">This account has no email yet. <button type="button" id="go-add-email">Add your email</button></div>':'<div class="quiet">Verify your email. <button type="button" id="btn-resend">Resend</button> · <button type="button" id="go-add-email">Change email</button></div>');
  const offer=unlinked&&v.linkToken?callout('Link this Discord', v.linkOffer||'Link your existing StreamProofed account', '<button type="button" class="btn discord" id="btn-accept-discord">Link this Discord</button><button type="button" class="btn ghost" id="btn-look">Not now</button>'):'';
  // 1.6.7: Login with Discord while signed out, on a PC that already has an account: only the offer, never 'Signed in as'.
  if(!signedIn&&offer) return '<div class="cur"><div><h1>Link this Discord</h1><div class="mut">This PC already has a StreamProofed account'+(who?' ('+String(who).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];})+')':'')+'. Link this Discord to it to sign in.</div></div></div><div class="err" id="acct-err" role="status" hidden></div>'+offer;
  const link=unlinked?callout('Link your Discord','Support, app help and the design community all happen in our Discord. Linking lets us find your key fast when you open a ticket.',LINK_BTN):'';
  const key=v.key||{last4:'',plan:'',time:'',pc:'Not activated',status:'Active',kind:'ok'};
  const others=(v.others||[]).map(function(row){
    return '<div class="row">'+chip(row.last4,row.example)+'<div class="n">'+row.plan+'<div class="dim sm">'+row.detail+'</div></div>'+pill(row.kind,row.status)+'</div>';
  }).join('');
  // claude/181-account-discord: the linked Discord with Switch / Unlink (discord-manage.js, behind accounts.discordManage)
  const manage=unlinked?'':'<div id="discord-manage" hidden></div>';
  return '<div class="cur"><div><h1>Account</h1><div class="mut">Signed in as '+who+'</div>'+verify+'</div><div style="display:flex;gap:8px">'+discord+email+'</div></div><div class="err" id="acct-err" role="status" hidden></div>'+offer+link+manage
    +'<div class="grid"><div><div class="card"><div class="card-h"><h2>Current key</h2>'+pill(key.kind||'ok',key.status||'Active')+'</div><div class="card-b"><div class="cur"><div>'+chip(key.last4,key.example)+'<div class="note">Click the key to show the whole key and copy it.</div></div><div style="display:flex;gap:8px"><button type="button" class="btn" id="btn-add-key">Add another key</button>'+(canRemove(v)?'<button type="button" class="btn danger" id="btn-remove-key">Remove from this PC</button>':'')+'</div></div><div class="meta"><div><span>Plan</span><b>'+(key.plan||'')+'</b></div><div><span>Time left</span><b>'+(key.time||'')+'</b></div><div><span>This PC</span><b>'+(key.pc||'')+'</b></div></div></div></div></div>'
    +'<div><div class="card"><div class="card-h"><h2>Your other keys</h2><span class="dim sm">Last 4 only until you click</span></div><div class="list">'+others+'</div></div></div></div>';
}
function postpay(v){
  v=v||{};
  const linked=!!v.discordLinked;
  const next=linked?'<p class="mut">You\'re all set.</p>':callout('Next: link your Discord','That\'s where you get support, app help and see what the design community is making. Takes a few seconds.','')
    +'<div style="display:flex;gap:8px;margin-top:14px">'+discordBtn('Link your Discord','btn-link-discord')+'<button type="button" class="btn ghost" id="btn-not-now">Not now</button></div>';
  const onPc=v.activated?' It\'s already activated on this PC.':'';
  return '<div style="max-width:560px;margin:10px auto 0"><div class="hero-ok">✓</div><h1>Thanks for your order!</h1><p class="mut">Your key is ready and saved to your account.</p><div class="card" style="margin-top:16px"><div class="card-h"><h2>Your new key</h2>'+pill('ok','Active')+'</div><div class="card-b">'+chip((v.key&&v.key.last4)||'',v.key&&v.key.example)+'<div class="note">Click to show the whole key and copy it.'+onPc+'</div></div></div>'+next+'</div>';
}
function modal(title, body, foot){ return '<div class="scrim"><div class="modal"><div class="card-h"><h2>'+title+'</h2></div><div class="card-b">'+body+'</div><div class="foot">'+foot+'</div></div></div>'; }
let root=null, screen='signin', view={};
function host(){ return document.getElementById('mm-account'); }
function draw(){
  const el=host(); if(!el) return;
  const fn=SCREENS[screen]||SCREENS.signin;
  // 1.6.6: every screen can be left (X or Esc), except the first-launch gate before sign-in.
  const x=(inGate&&!signedIn)?'':'<button type="button" class="acct-x" id="btn-acct-x" aria-label="Close" title="Close">\u00d7</button>';
  el.innerHTML=x+'<div class="main">'+fn(view)+'</div>';
  el.hidden=false;
  bind(el);
  if(window.MMDiscordManage&&document.getElementById('discord-manage')) MMDiscordManage.mount();
}
function showErr(id, text){ const n=document.getElementById(id); if(!n) return; n.hidden=!text; n.textContent=''; if(!text) return;
  /* 1.7.1: the message can be selected and has a Copy button (a line that is still working, ending in an ellipsis, does not). */
  const s=document.createElement('span'); s.className='err-text'; s.textContent=text; n.appendChild(s);
  if(/\u2026$|\.\.\.$/.test(String(text))) return;
  const b=document.createElement('button'); b.type='button'; b.className='err-copy'; b.textContent='Copy';
  b.onclick=function(ev){ ev.preventDefault(); ev.stopPropagation(); const done=function(){ b.textContent='Copied'; setTimeout(function(){ b.textContent='Copy'; },1500); };
    Promise.resolve().then(function(){ return bridge().copyText(text); }).then(done,function(){ try{ navigator.clipboard.writeText(text).then(done,function(){}); }catch(e){} }); };
  n.appendChild(b); }
function bridge(){ return (window.MM&&MM.bridge)||window.bridge||{}; }
const MSG_IDS=['login-err','create-err','forgot-err','acct-err','add-email-err','old-key-err','lost-key-err','add-key-err','remove-key-err'];
/* The message line of whichever screen is showing. */
function say(text){ for(const id of MSG_IDS){ if(document.getElementById(id)){ showErr(id,text); return; } } }
/* One host call that always answers. The Qt bridge rejects a refusal that carries a sentence,
   so a rejection is turned back into {ok:false, code, error} and nothing fails silently. */
function ask(name, arg, where){
  const br=bridge();
  if(typeof br[name]!=='function') return Promise.resolve({ok:false,code:'unavailable',error:'This needs a newer ModMaker. Update and try again.'});
  return Promise.resolve().then(function(){ return where===undefined?br[name](arg||{}):br[name](arg||{}, where); }).then(function(r){ return r||{ok:false,code:'failed',error:'Something went wrong. Try again.'}; }, function(e){
    const d=(e&&e.data)||{};
    return Object.assign({},d,{ok:false,code:(e&&e.code)||d.code||'failed',error:(e&&e.message)||d.error||'Something went wrong. Try again.'});
  });
}
let discordBusy=false, inGate=false, signedIn=false;
/* Discord opens in the browser. The window stays usable: the buttons go busy, a Cancel shows, and every way it can end shows a sentence. */
function discordWait(on){
  discordBusy=on;
  const el=host(); if(!el) return;
  el.querySelectorAll('.btn.discord').forEach(function(b){ b.disabled=on; b.style.opacity=on?'.6':''; });
  let w=document.getElementById('discord-wait');
  if(on&&!w){
    w=document.createElement('div'); w.id='discord-wait'; w.className='quiet'; w.setAttribute('role','status');
    w.innerHTML='Waiting for Discord in your browser… <button type="button" id="btn-discord-cancel">Cancel</button>';
    const anchor=MSG_IDS.map(function(id){ return document.getElementById(id); }).filter(Boolean)[0];
    if(anchor&&anchor.parentNode) anchor.parentNode.insertBefore(w,anchor); else el.querySelector('.main').appendChild(w);
  }
  if(!on&&w) w.remove();
}
function startDiscord(args){
  if(discordBusy) return;
  say(''); discordWait(true);
  ask('discordSignIn',args||{}).then(function(r){ discordWait(false); afterDiscord(r); });
}
function bind(el){
  el.onclick=function(e){
    const t=e.target.closest('button'); if(!t) return;
    const id=t.id;
    if(id==='btn-acct-x') return leave();
    if(id==='go-create') return open('create');
    if(id==='go-login') return open('signin');
    if(id==='btn-email-first'){ if(screen!=='signin') open('signin'); focusEmail(); return; }
    if(id==='btn-forgot') return open('forgot');
    if(id==='btn-not-now'||id==='modal-cancel') return open(view.discordLinked?'account':'account-unlinked');
    if(id==='btn-later') return later();
    if(id==='go-lost-key') return open('lost-key');
    if(id==='go-old-key') return open('old-key');
    if(id==='go-add-email') return open('add-email');
    if(id==='btn-discord-cancel'){ ask('cancelDiscordSignIn',{}); return; }
    if(id==='btn-add-key'){ takeLicense(view.license); return open('add-key'); }
    if(id==='btn-remove-key') return open('remove-key');
    if(id==='modal-ok'&&screen==='add-key'){
      const input=el.querySelector('#add-key-in'); const key=input?(input.value||'').trim():'';
      if(!key){ showErr('add-key-err','Paste a license key first.'); if(input) input.focus(); return; }
      t.disabled=true; showErr('add-key-err','Checking that key…');
      const waiting=waitLicenseOnce(true), had=view.license;
      /* 1.8.9: a refusal keeps the text, selects it and keeps the focus */
      const fail=function(text){ t.disabled=false; showErr('add-key-err',text); if(input){ input.focus(); if(input.select) input.select(); } };
      const from='activateLicenseFrom';
      (typeof bridge()[from]==='function'?ask(from, key, 'account'):ask('activateLicense', key)).then(function(started){
        if(started&&started.ok===false){ waiting.cancel(); fail(started.error||started.message||'That key could not be checked.'); return null; }
        return waiting;
      }).then(function(L){
        t.disabled=false;
        if(!L) return;
        if(L.ok===false||(L.licensed===false&&L.message&&!L.needsRegistration)){
          fail(L.message||L.error||'That key could not be activated.');
          return;
        }
        takeLicense(L);
        if(input) input.value='';
        open(view.discordLinked===false?'account-unlinked':'account');
        const X=window.MMLicense||{}, text=L.message||('Activated: '+(L.planLabel||view.key.plan||'ModMaker')+'.'), fresh=!X.freshKey||X.freshKey(had,L);   // the same key again is no news
        say(fresh&&X.hail?X.hail(text):text);
        if(fresh&&window.MMCelebrate) MMCelebrate.keyActivated();
      });
      return;
    }
    if(id==='modal-ok'&&screen==='remove-key'){
      // 1.6.6: the same host call as the licence chip's Remove from this PC.
      const br=bridge(); if(typeof br.deactivateLicense!=='function'){ showErr('remove-key-err','This needs a newer ModMaker. Update and try again.'); return; }
      t.disabled=true; showErr('remove-key-err','Removing…');
      const waiting=waitLicenseOnce();
      Promise.resolve().then(function(){ return br.deactivateLicense(); }).then(function(r){
        if(r&&r.ok===false){ t.disabled=false; showErr('remove-key-err',r.error||r.message||'Could not remove the key. Try again.'); return null; }
        return waiting;
      },function(e){ t.disabled=false; showErr('remove-key-err',(e&&e.message)||'Could not remove the key. Try again.'); return null; }).then(function(L){
        if(!L) return;
        t.disabled=false; takeLicense(L);
        open(view.discordLinked===false?'account-unlinked':'account');
        say(L.message||'Removed from this PC.');
      });
      return;
    }
    if(id==='btn-look'){ view.linkToken=''; return finishSignedIn(); }   // 1.6.7: Not now drops the offer
    if(id==='btn-accept-discord'){
      t.disabled=true; say('');
      ask('acceptDiscord',{linkToken:view.linkToken,accept:true}).then(function(r){ t.disabled=false; afterDiscord(r); });
      return;
    }
    if(id==='btn-discord-login') return startDiscord({mode:'signin'});
    if(id==='btn-link-discord') return startDiscord({mode:'link'});
    if(id==='btn-resend'){
      t.disabled=true;
      ask('resendVerify',{}).then(function(r){
        t.disabled=false;
        if(r.needsEmail) return open('add-email');
        if(r.ok&&r.emailVerified){ view.emailVerified=true; draw(); say('Your email is verified.'); return; }
        say(r.ok?(r.message||'Check your email for the verify link.'):(r.error||'Could not send the verify link. Try again.'));
      });
      return;
    }
    if(t.classList.contains('keychip')) return reveal(t);
  };
  const login=el.querySelector('#form-login');
  if(login) login.onsubmit=function(e){ e.preventDefault(); showErr('login-err',''); ask('signIn',{email:el.querySelector('#login-email').value,password:el.querySelector('#login-pw').value}).then(function(r){ if(r.ok===false){ showErr('login-err',r.error||r.message||'Check your email and password.'); return; } takeAccount(r); finishSignedIn(); }); };
  const create=el.querySelector('#form-create');
  if(create) create.onsubmit=function(e){ e.preventDefault(); const pw=el.querySelector('#create-pw').value, pw2=el.querySelector('#create-pw2').value; const email=(el.querySelector('#create-email').value||'').trim(); if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){ showErr('create-err','Enter a valid email address.'); return; } if(pw.length<8||pw.length>128){ showErr('create-err','Use a password of 8 to 128 characters.'); return; } if(pw!==pw2){ showErr('create-err',"The two passwords don't match."); return; } showErr('create-err',''); startDiscord({mode:'create',email:email,password:pw,confirm:pw2}); };
  const forgot=el.querySelector('#form-forgot');
  if(forgot) forgot.onsubmit=function(e){ e.preventDefault(); const email=el.querySelector('#forgot-email').value; ask('forgotPassword',{email:email}).then(function(r){ showErr('forgot-err',r.ok?(r.message||'If that email has an account, a reset link is on its way.'):(r.error||'Could not send the link. Try again.')); }); };
  const addEmail=el.querySelector('#form-add-email');
  if(addEmail) addEmail.onsubmit=function(e){ e.preventDefault(); showErr('add-email-err',''); const email=el.querySelector('#add-email-in').value; ask('addEmail',{email:email}).then(function(r){
    if(r.ok){ view.needsEmail=false; view.email=email; view.emailVerified=false; }
    showErr('add-email-err',r.ok?(r.message||'Check your email for the verify link.'):(r.error||'Could not add that email. Try again.')); }); };
  const oldKey=el.querySelector('#form-old-key');
  if(oldKey) oldKey.onsubmit=function(e){ e.preventDefault(); showErr('old-key-err',''); ask('claimOldKey',{key:el.querySelector('#old-key-in').value}).then(function(r){
    if(r.ok) el.querySelector('#old-key-in').value='';
    showErr('old-key-err',r.ok?(r.message||'This key is on your account now.'):(r.error||'Could not add that key. Try again.')); }); };
  const lostKey=el.querySelector('#form-lost-key');
  if(lostKey) lostKey.onsubmit=function(e){ e.preventDefault(); showErr('lost-key-err',''); ask('findLostKey',{email:el.querySelector('#lost-key-in').value}).then(function(r){
    showErr('lost-key-err',r.ok?(r.message||'If that email has a key, we sent its last 4 characters and a link to get back in.'):(r.error||'Could not look that up. Try again.')); }); };
}
/* Live licence on this PC → the account screen's Current key / PCs row. */
function takeLicense(L){
  if(!L||typeof L!=='object') return;
  const a=L.account||{};
  ['name','email','emailVerified','needsEmail','discordLinked'].forEach(function(k){ if(a[k]!==undefined) view[k]=a[k]; });
  if(a.signedIn) signedIn=true;
  const hint=String(L.keyHint||'');
  const last4=hint?hint.replace(/^…/,'').replace(/^\.\.\./,'').slice(-4):'';
  let time='';
  if(L.licensed&&L.expiresAt){
    const ms=new Date(L.expiresAt)-Date.now();
    if(ms>0){
      if(L.activationPass||L.plan==='trial'||L.plan==='daypass'||L.plan==='trial2h'){
        const h=Math.floor(ms/3600e3), m=Math.floor((ms-h*3600e3)/60e3); time=h?(h+'h '+m+'m'):(m+'m');
      }else{
        const d=Math.floor(ms/864e5); time=d>=1?(d+(d===1?' day':' days')):'under a day';
      }
    }else time='ending';
  }else if(L.state==='expired') time='ended';
  view.key={
    last4:last4||((view.key&&view.key.last4)||''),
    plan:L.planLabel||L.plan||((view.key&&view.key.plan)||''),
    time:time||((view.key&&view.key.time)||''),
    pc:hint?(L.licensed?'Activated':'Not activated'):'Not activated',
    status:L.licensed?'Active':(L.state==='expired'?'Expired':(L.keyHint?'Inactive':'None')),
    kind:L.licensed?'ok':(L.state==='expired'?'warn':'bad'),
    planId:L.plan||''
  };
  view.license=L;
}
/* Remove from this PC only for a key that is on this PC and that the host lets go (timed passes keep their seat). */
function canRemove(v){ const L=(v&&v.license)||null; return !!(L&&L.keyHint&&L.canDeactivate!==false); }
function addKeyHint(v){
  const L=(v&&v.license)||null;
  const plan=(L&&L.plan)||(v&&v.key&&v.key.planId)||'';
  if(L&&L.licensed&&plan==='trial2h') return 'A paid key replaces your 2-hour trial. Remaining trial time is not kept.';
  if(L&&L.licensed&&plan&&plan!=='trial2h') return 'If this new key is paid, your remaining time is added onto its length. A free code cannot replace paid time that is still running.';
  return "This key's time starts when you activate it.";
}
/* 1.6.6: the answer comes in onLicenseChanged. The saved licence is also read every 1.5 s, so a key that did
   change on this PC (activated, replaced or removed) still closes the box when that event is late or lost. */
function licenseSig(L){ L=L||{}; return [L.keyHint||'',L.plan||'',L.licensed?1:0,L.expiresAt||'',L.state||'',L.message||''].join('|'); }
/* answerOnly: a licence refresh with no "ok" (time left, account) is passed on and the wait goes on for the real answer. */
function waitLicenseOnce(answerOnly){
  const br=bridge();
  const before=licenseSig(view.license);
  let cancel=null;
  const wait=new Promise(function(resolve){
    const prev=br.onLicenseChanged;
    let done=false, poll=0;
    cancel=function(){ if(done) return; done=true; clearTimeout(tid); clearInterval(poll); if(br.onLicenseChanged===finish) br.onLicenseChanged=prev; resolve(null); };
    const finish=function(L){
      if(done) return;
      if(answerOnly&&L&&!('ok' in L)&&!L.licensed){ if(typeof prev==='function') try{ prev(L); }catch(e){} return; }
      done=true;
      clearTimeout(tid); clearInterval(poll);
      if(br.onLicenseChanged===finish) br.onLicenseChanged=prev;
      if(typeof prev==='function') try{ prev(L); }catch(e){}
      resolve(L||{});
    };
    const read=function(){
      if(done||typeof br.getLicense!=='function') return Promise.resolve(null);
      return Promise.resolve().then(function(){ return br.getLicense(); }).then(function(L){
        if(!done&&L&&typeof L==='object'&&licenseSig(L)!==before){ finish(L); return L; }
        return null;
      },function(){ return null; });
    };
    const tid=setTimeout(function(){
      read().then(function(L){ if(!L) finish({ok:false, message:'That took too long. Try again.'}); });
    }, 45000);
    poll=setInterval(read, 1500);
    br.onLicenseChanged=finish;
  });
  wait.cancel=cancel;
  return wait;
}
/* What the host knows about the signed-in account, kept for the account screens. */
function takeAccount(r){
  const a=(r&&r.account&&typeof r.account==='object')?r.account:((r&&r.license&&r.license.account)||null);
  if(r&&r.ok) signedIn=!(a&&a.signedIn===false);   // 1.6.7: refreshAccount answers ok while signed out (account.signedIn false)
  if(r&&r.license) takeLicense(r.license);
  if(!a) return;
  ['name','email','emailVerified','needsEmail','discordLinked'].forEach(function(k){ if(a[k]!==undefined) view[k]=a[k]; });
}
/* Ask the host about the account now, so an email verified in the browser shows with no restart. */
function refresh(){
  const br=bridge();
  const lic=typeof br.getLicense==='function'?Promise.resolve().then(function(){ return br.getLicense(); }).then(function(L){ if(L) takeLicense(L); return L; }):Promise.resolve(null);
  return Promise.all([ask('refreshAccount',{}), lic]).then(function(pair){
    const r=pair[0]||{};
    if(r.ok&&r.account) takeAccount(r);
    const el=host();
    if(el&&!el.hidden&&(screen==='account'||screen==='account-unlinked'||screen==='add-key'||screen==='remove-key')) draw();
    return r;
  });
}
function accountName(email){
  var local=String(email||'').split('@')[0].replace(/[^0-9A-Za-z .,'-]/g,' ').replace(/\s+/g,' ').trim();
  if(local.length<2) return 'Member';
  return local.slice(0,60);
}
/* Leaving a side screen. Inside the first-launch gate it never lets a signed-out person past the gate. */
function later(){
  if(inGate&&!signedIn) return open('signin');
  if(inGate) return finishSignedIn();
  close();
}
/* X / Esc: a key modal goes back to the account screen; anything else leaves like Later. */
function leave(){
  if(screen==='add-key'||screen==='remove-key') return open(view.discordLinked===false?'account-unlinked':'account');
  later();
}
document.addEventListener('keydown',function(e){ if(e.key!=='Enter'||!e.target||e.target.id!=='add-key-in') return; const b=document.getElementById('modal-ok'); if(b&&!b.disabled){ e.preventDefault(); b.click(); } });
document.addEventListener('keydown',function(e){ const el=host(); if(e.key!=='Escape'||!el||el.hidden||(inGate&&!signedIn)) return; e.stopPropagation(); leave(); },true);
function finishSignedIn(){
  inGate=false; view.linkToken='';
  close();
  if(window.MMLicense&&typeof MMLicense.closeGate==='function') MMLicense.closeGate();
}
/* The live accounts Worker's sentence for a Discord no account uses; shown when the answer carries no sentence. */
const NOT_LINKED='No ModMaker account is linked to this Discord yet. Sign in with your email first, then link Discord in your account.';
const OLD_NO_ACCOUNT='No StreamProofed account uses this Discord yet. Create one with your email, a password and Discord.';
function notLinkedText(r){
  const t=[r.error,r.message].filter(function(x){ return typeof x==='string'&&/ /.test(x.trim())&&x.trim()!==OLD_NO_ACCOUNT; })[0];
  return t?t.trim():NOT_LINKED;
}
/* The button back to email sign-in, under the sign-in screen's message line. */
function emailFirst(){
  const n=document.getElementById('login-err'); if(!n||!n.parentNode||document.getElementById('btn-email-first')) return;
  const b=document.createElement('button'); b.type='button'; b.id='btn-email-first'; b.className='btn full'; b.style.marginTop='10px'; b.textContent='Sign in with email';
  n.parentNode.insertBefore(b,n.nextSibling);
}
function focusEmail(){ const i=document.getElementById('login-email'); if(i&&i.focus) i.focus(); }
function afterDiscord(r){
  r=r||{};
  if(r.manage&&window.MMDiscordManage){ MMDiscordManage.after(r); return; }   // Account tab Link / Switch: never signs in or out
  if(r.linkOffer){ view.linkToken=r.linkToken||''; view.linkOffer=r.message||'Link your existing StreamProofed account'; open('account-unlinked'); return; }
  if(r.ok){
    signedIn=true; view.discordLinked=true; view.linkToken=''; takeAccount(r);
    // A Discord account with no email cannot pass the email check until it adds one.
    if(r.needsEmail){ view.needsEmail=true; open('add-email'); return; }
    finishSignedIn(); return;
  }
  /* Fix (Dec 17 2026): a Discord that no account uses goes to email sign-in with the server's own sentence (copyable)
     and a Sign in with email button. Never the Create your account screen; nothing on this PC is signed out. */
  if(r.emailFirst||r.code==='discord_no_account'){ open('signin'); say(notLinkedText(r)); emailFirst(); return; }
  if(r.code==='email_taken'){ open('signin'); say(r.error||'That email already has an account. Log in with it, then link Discord from your account.'); return; }
  say(r.error||"Discord sign-in didn't finish. Try again.");
}
async function reveal(btn){
  const example=btn.getAttribute('data-example');
  let full=example||'';
  if(!full){
    const br=bridge();
    const r=br.revealKey?await br.revealKey({keyId:btn.getAttribute('data-key')}):null;
    full=r&&r.key||'';
  }
  const msg=btn.querySelector('.kmsg');
  if(!full){ if(msg) msg.textContent='Only the last 4 is available'; return; }
  btn.classList.add('open');
  btn.querySelector('.kv').textContent=full;
  let copied=false;
  try{ if(navigator.clipboard){ await navigator.clipboard.writeText(full); copied=true; } }catch(e){}
  if(msg) msg.textContent=copied?'Copied':'Select and copy';
}
function open(name, data){ screen=name||'signin'; if(data){ if(data.license) takeLicense(data.license); view=Object.assign(view, data); } discordBusy=false; if(screen==='account'||screen==='account-unlinked'||screen==='add-key'||screen==='remove-key'){ const br=bridge(); if(typeof br.getLicense==='function'){ try{ const L=br.getLicense(); if(L&&typeof L.then!=='function') takeLicense(L); }catch(e){} } } draw(); if(screen==='account'||screen==='account-unlinked'||screen==='add-key') refresh(); }
function close(){ const el=host(); if(el){ el.hidden=true; el.innerHTML=''; } }
function takeGate(){ inGate=true; signedIn=false; open('signin'); }
window.MMAccount={open:open, close:close, takeGate:takeGate, refresh:refresh, say:say, afterDiscord:function(r){ afterDiscord(r); }, preview:function(name){
  view={name:'example_user',email:'you@example.com',emailVerified:name!=='account-unlinked',discordLinked:name!=='account-unlinked'&&name!=='postpay',
    key:{last4:'A1B2',example:'EXAMPLE-0000-0000-A1B2',plan:'Week Pass',time:'4 days 5 hours',pc:'Activated',status:'Active',kind:'ok'},
    others:[{last4:'C3D4',example:'EXAMPLE-0000-0000-C3D4',plan:'Monthly',detail:'Paused, 3 days saved',status:'Paused',kind:'warn'}],
    activated:true};
  open(name||'signin');
}};
const q=new URLSearchParams(location.search);
if(q.get('acct')) window.MMAccount.preview(q.get('acct'));
})();
