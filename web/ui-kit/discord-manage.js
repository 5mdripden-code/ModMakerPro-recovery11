/* Account tab: the linked Discord, Switch Discord and Unlink Discord (claude/181-account-discord, Jay Dec 19 2026).
   Behind accounts.discordManage (default off): the host's discordAccount answers {enabled:false} and nothing shows.
   Jay's rules, as the page shows them:
   1. Unlink never signs out and never touches a key: the confirm box says so, and the host keeps the session.
   2. Discord-only account (no verified email): no Unlink button. The card says why and offers Switch Discord
      or Add your email. The server refuses an unlink there too.
   3. The Discord stays in the account's history; the confirm box says it can't be moved for a new free trial.
   account-screens.js draws an empty #discord-manage on the Account screen and calls MMDiscordManage.mount(). */
(function(){
const S={st:null, confirm:false, busy:false, msg:'', at:0};
function br(){ return (window.MM&&MM.bridge)||window.bridge||{}; }
function esc(t){ return String(t==null?'':t).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function ask(name, arg){
  const b=br();
  if(typeof b[name]!=='function') return Promise.resolve({ok:false,code:'unavailable',error:'This needs a newer ModMaker. Update and try again.'});
  return Promise.resolve().then(function(){ return b[name](arg||{}); }).then(function(r){ return r||{ok:false,code:'failed',error:"That didn't finish. Try again."}; }, function(e){
    const d=(e&&e.data)||{};
    return Object.assign({},d,{ok:false,code:(e&&e.code)||d.code||'failed',error:(e&&e.message)||d.error||"That didn't finish. Try again."});
  });
}
function host(){ return document.getElementById('discord-manage'); }
function btn(id, label, cls){ return '<button type="button" class="btn'+(cls?' '+cls:'')+'" id="'+id+'"'+(S.busy?' disabled':'')+'>'+label+'</button>'; }
function card(){
  const st=S.st||{};
  const who=st.username?'Linked as <b>'+esc(st.username)+'</b>':'Your Discord is linked.';
  let body='<p class="mut" id="dm-who">'+who+'</p>';
  if(S.confirm){
    body+='<div class="dm-confirm" id="dm-confirm"><p><b>Unlink Discord?</b></p><p class="mut sm">'+esc(st.unlinkNote||'')+'</p>'
      +'<div class="dm-row">'+btn('dm-keep','Keep Discord','ghost')+btn('dm-unlink-yes','Unlink Discord','danger')+'</div></div>';
  }else{
    let row=btn('dm-switch','Switch Discord','discord');
    if(st.canUnlink) row+=btn('dm-unlink','Unlink Discord','danger');
    body+='<div class="dm-row">'+row+'</div>';
    if(st.onlyLogin){
      body+='<p class="note" id="dm-only">'+esc(st.onlyLoginNote||'')+'</p>';
      if(!st.emailPending) body+='<div class="dm-row">'+btn('dm-add-email','Add your email','')+'</div>';
    }
    body+='<p class="dim sm" id="dm-switch-note">'+esc(st.switchNote||'')+'</p>';
  }
  if(S.busy==='switch') body+='<div class="quiet" id="dm-wait" role="status">Waiting for Discord in your browser… <button type="button" id="dm-cancel">Cancel</button></div>';
  body+='<div class="err" id="dm-err" role="status"'+(S.msg?'':' hidden')+'>'+(S.msg?'<span class="err-text">'+esc(S.msg)+'</span>':'')+'</div>';
  return '<div class="card dm-card"><div class="card-h"><h2>Discord</h2><span class="pill ok"><span class="d"></span>Linked</span></div><div class="card-b">'+body+'</div></div>';
}
function render(){
  const el=host(); if(!el) return;
  if(!S.st||!S.st.ok||!S.st.enabled||!S.st.linked){ el.hidden=true; el.innerHTML=''; return; }
  el.hidden=false; el.innerHTML=card();
  el.onclick=click;
}
function say(text){ S.msg=text||''; render(); }
function reopen(r){
  /* the account screen redraws itself from the licence the host sends back; the card is mounted again there */
  if(window.MMAccount&&typeof MMAccount.open==='function') MMAccount.open(r&&r.discordLinked===false?'account-unlinked':'account', r&&r.license?{license:r.license}:null);
  if(window.MMAccount&&typeof MMAccount.say==='function'&&r&&(r.message||r.error)) MMAccount.say(r.message||r.error);
}
function click(e){
  const t=e.target.closest('button'); if(!t||!t.id||t.id.indexOf('dm-')!==0) return;
  e.stopPropagation();
  const id=t.id;
  if(id==='dm-cancel'){ ask('cancelDiscordSignIn',{}); return; }
  if(S.busy) return;
  if(id==='dm-unlink'){ S.confirm=true; S.msg=''; render(); return; }
  if(id==='dm-keep'){ S.confirm=false; S.msg=''; render(); return; }
  if(id==='dm-add-email'){ if(window.MMAccount) MMAccount.open('add-email'); return; }
  if(id==='dm-unlink-yes'){
    S.busy='unlink'; S.msg='Unlinking…'; render();
    ask('unlinkDiscord',{confirm:true}).then(function(r){
      S.busy=false; S.confirm=false;
      if(r&&r.ok){ S.st=null; S.at=0; reopen({discordLinked:false,license:r.license,message:r.message}); return; }
      if(r&&r.onlyLogin&&S.st){ S.st.canUnlink=false; S.st.onlyLogin=true; S.st.onlyLoginNote=r.error; S.st.emailPending=!!r.emailPending; }
      say((r&&r.error)||"That didn't finish. Try again.");
    });
    return;
  }
  if(id==='dm-switch'){
    S.busy='switch'; S.msg=''; render();
    ask('discordSignIn',{mode:'switch'}).then(function(r){ S.busy=false; after(r); });
  }
}
/* Link (from account-screens.js) and Switch answers: stay on the Account screen with a sentence; never sign out. */
function after(r){
  r=r||{};
  if(r.pending) return;
  if(r.ok){ S.confirm=false; S.msg=''; S.at=0; if(r.username&&S.st) S.st.username=r.username; reopen(r); return; }
  if(r.manage==='link'||!host()){ reopen(r); return; }
  say(r.error||"That didn't finish. Try again.");
}
/* Draws the card from what is known, and asks the host again when the last answer is older than 3 s (the account
   screen redraws often; one status call per opening is enough). */
function mount(){
  const el=host(); if(!el) return;
  render();
  if(S.busy||Date.now()-S.at<3000) return;
  S.at=Date.now();
  ask('discordAccount',{}).then(function(r){
    S.st=r||null;
    if(r&&r.ok===false&&r.code==='signin_required') S.st=null;
    render();
  });
}
window.MMDiscordManage={mount:mount, after:after, state:function(){ return S; }};
})();
