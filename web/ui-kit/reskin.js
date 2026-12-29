/* ModMaker Pro 1.6.8 reskin (graphite / silver), Jay's approved design. Loaded last.
   Production copy of the handoff reskin.js wired to the real host: no example data, no preview hooks.
   Every account value comes from the host's license view (MMLicense.state() = S.license); every price from product_config. */

/* 1.8.8: one way to watch the page and to tick, for every block in this file.
   RS_WATCH(fn, what): fn runs at once on a change of the page. The playing preview writes its time, hit count and label on every frame; a
   change that is only that waits and runs fn once, 0.25 s later.
   RS_EVERY(fn, ms): a timer that stops while the window is minimised or hidden; when it is back, fn runs at once and the timer goes on. */
var RS_WATCH=function(fn, what){
  var due=0;
  function own(r){ var n=r.target, el=n&&(n.nodeType===1?n:n.parentElement); return !!(el&&el.closest&&el.closest('.card.pv')); }
  new MutationObserver(function(list){
    if(!list.length||!list.every(own)){ fn(); return; }
    if(!due) due=setTimeout(function(){ due=0; fn(); },250);
  }).observe(document.documentElement,what);
};
var RS_EVERY=function(fn, ms){
  var id=0, V=window.ModMakerPreview;
  function away(){ return !!(document.hidden||(V&&V.windowHidden&&V.windowHidden())); }
  function set(){ if(away()){ if(id){ clearInterval(id); id=0; } } else if(!id){ id=setInterval(fn,ms); return true; } }
  function turn(){ if(set()) fn(); }
  document.addEventListener('visibilitychange',turn); document.addEventListener('mm-win',turn); set();
};

/* Firework + Lightning buttons inside the Primary tab (same action as the Start-from tiles).
   1.6.8: off by default (Lightning was removed and Firework is being rebuilt). Turn one on by listing it in PRIMARY_FX. */
(function(){
  var PRIMARY_FX=[]; /* e.g. [['firework','Firework']] */
  function add(){
    if(!PRIMARY_FX.length) return;
    var g=document.querySelector('#bfx-s-primary .bfx-cards'); if(!g||g.querySelector('.rs-fxbtn')) return;
    PRIMARY_FX.forEach(function(p){
      var b=document.createElement('button'); b.type='button'; b.className='bfx-card rs-fxbtn'; b.setAttribute('data-rs-fx',p[0]);
      b.innerHTML='<b>'+p[1]+'</b>';
      b.addEventListener('click',function(e){e.stopPropagation();
        if(window.MMBuilderV2&&MMBuilderV2.applyCatalog) MMBuilderV2.applyCatalog(p[0]);});
      g.appendChild(b); });
  }
  RS_WATCH(add,{childList:true,subtree:true});
  add();
})();
/* top-right chip: placeholder for the signed-in account */
(function(){
  function fix(){ var t=document.getElementById('lic-chip-text'); var a=document.getElementById('acct-chip'); var want=(a&&!a.hidden)?'Plan & key':'Your account'; if(t&&t.textContent!==want){ t.textContent=want; var c=document.getElementById('lic-chip'); if(c){c.hidden=false;} } }
  RS_WATCH(fix,{childList:true,subtree:true,characterData:true});
  fix();
})();

/* Color group next to Shape (1.6.8 wiring). The slots are a view of the effect's real colours (MMCardLayout.colourKeys):
   filled = the colours the design has, blank dashed = room to add one, up to that effect's own limit (Flash 1,
   Sparks 1 without the cone / 2 with it, Marbles / Confetti / Smoke 3). Picking, adding and removing use the same
   params and the same colour wheel as the native swatches, so saved designs load and export exactly as before. */
(function(){
  var NATIVE=/^(marbles|sparks|glitter|flash|smoke|confetti)$/;
  function CL(){ return window.MMCardLayout||null; }
  function P(){ try{ return (window.MM&&MM.P)?MM.P():((window.MM&&MM.S&&MM.S.params)||{}); }catch(e){ return {}; } }
  function limitOf(t){ var C=CL(); if(!C) return 0; if(typeof C.colourLimit==='function') return C.colourLimit(t)||0;
    var m=C.maxColours?C.maxColours(t):0; return (t==='sparks'&&P()['hs-cone']!==true)?Math.min(1,m):m; }
  function keysOf(t){ var C=CL(); try{ return C&&C.colourKeys?C.colourKeys(t)||[]:[]; }catch(e){ return []; } }
  function nativeBox(t){ return document.querySelector('.bfx-colours[data-colour-card="'+t+'"]'); }
  function clickNative(t, attr){ var n=nativeBox(t), b=n&&n.querySelector('['+attr+'="'+t+'"]'); if(b){ b.click(); return true; } return false; }
  function fire(t){ try{document.dispatchEvent(new CustomEvent('rs-colors',{detail:{effect:t,colors:keysOf(t).map(function(k){return k.value;})}}));}catch(e){} }
  function pick(t, key, dot){
    var C=CL(); if(!C||!C.colourTarget||!(window.MM&&MM.openWheel)) return;
    var target=C.colourTarget(key, dot), set=target.set;
    target.set=function(hex, final){ set.call(target, hex, final); if(final){ fire(t); redraw(t); } };
    MM.openWheel(target);
  }
  function remove(t, i){
    var C=CL(), k=keysOf(t); if(!C||k.length<2) return;
    for(var j=i;j<k.length-1;j++){ var tg=C.colourTarget(k[j].key, null); tg.set(k[j+1].value, true); } /* shift the later colours down */
    if(!clickNative(t,'data-colour-remove')&&C.removeColour) C.removeColour(t);
    fire(t); setTimeout(function(){ redraw(t); },0);
  }
  function addOne(t){
    var C=CL(); if(!C) return;
    if(!clickNative(t,'data-colour-add')&&C.addColour) C.addColour(t);
    fire(t); setTimeout(function(){ redraw(t); },0);
  }
  function draw(g, t){
    var k=keysOf(t), mx=limitOf(t), dots=g.querySelector('.rs-dots'), sig=mx+'|'+k.map(function(x){return x.key+'='+x.value;}).join(',');
    g.hidden=!mx||!k.length; /* stock confetti keeps its named palette: no colour, same as the native card */
    if(!mx||!k.length||g.getAttribute('data-sig')===sig) return; g.setAttribute('data-sig',sig); dots.innerHTML='';
    for(var i=0;i<mx;i++){ (function(i){
      var c=k[i], d=document.createElement('button'); d.type='button'; d.className='rs-dot'+(c?'':' rs-empty'); if(c) d.style.background=c.value;
      d.title=c?'Change color':'Add a color'; d.setAttribute('aria-label',c?(c.label||'Colour'):'Add a color');
      d.addEventListener('click',function(e){ e.preventDefault(); e.stopPropagation(); if(c) pick(t, c.key, d); else addOne(t); });
      if(c&&k.length>1){ var x=document.createElement('span'); x.className='rs-x'; x.setAttribute('role','button'); x.textContent='\u00d7'; x.title='Remove';
        x.addEventListener('click',function(e){ e.preventDefault(); e.stopPropagation(); remove(t, i); }); d.appendChild(x); }
      dots.appendChild(d); })(i); }
  }
  function redraw(t){ document.querySelectorAll('.rs-colors[data-rs-of="'+t+'"]').forEach(function(g){ g.removeAttribute('data-sig'); draw(g,t); }); }
  function build(drop){
    var key=drop.getAttribute('data-lib-of')||drop.getAttribute('data-rs-of'); if(!key||!NATIVE.test(key)) return;
    var g=drop.querySelector('.rs-colors');
    if(!g){ g=document.createElement('div'); g.className='rs-colors'; g.setAttribute('data-rs-of',key); g.innerHTML='<label class="bfx-lab">Color</label><span class="rs-dots" style="display:contents"></span>'; drop.appendChild(g); }
    draw(g,key);
  }
  function native(){
    document.querySelectorAll('.bfx-colours[data-colour-card]').forEach(function(n){
      var key=n.getAttribute('data-colour-card'); if(!NATIVE.test(key)) return;
      var host=n.closest('.bfx-core')||n;
      if(!document.querySelector('.rs-row[data-rs-of="'+key+'"]') && !document.querySelector('.bfx-lib-drop[data-lib-of="'+key+'"]')){
        var r=document.createElement('div'); r.className='rs-row'; r.setAttribute('data-rs-of',key); if(key!=='sparks') r.classList.add('rs-solo'); host.parentNode.insertBefore(r,host); }
      host.style.display='none'; }); /* hidden, not deleted: the native swatches stay the source of the params */
  }
  function scan(){ native(); document.querySelectorAll('.bfx-lib-drop, .rs-row').forEach(build); }
  RS_WATCH(scan,{childList:true,subtree:true}); scan();
  /* A loaded design (Recents, preset, import) changes the params without touching our DOM: re-read every second while visible. */
  RS_EVERY(function(){ document.querySelectorAll('.rs-colors[data-rs-of]').forEach(function(g){ draw(g,g.getAttribute('data-rs-of')); }); },1000);
})();

/* t1208u: Movement joins the Shape/Color row; "How many" -> Amount, "How big" -> Size */
(function(){
  var REN={'How many':'Amount','How big':'Size'};
  function fix(){
    document.querySelectorAll('.bfx-lab').forEach(function(l){ var t=l.textContent.trim(); if(REN[t]&&l.children.length===0) l.textContent=REN[t]; });
    if(window.MMUiPreview&&MMUiPreview.on()) return;   /* UI preview: Color, Texture, Movement, each on its own row */
    document.querySelectorAll('.bfx-lib-drop, .rs-row').forEach(function(d){
      var key=d.getAttribute('data-lib-of')||d.getAttribute('data-rs-of'); var sec=d.parentNode&&d.parentNode.querySelector('.bfx-sec[data-plain-of="'+key+'"]');
      if(!sec||d.querySelector('.rs-move')) return;
      var row=sec.querySelector('label.bfx-row'); if(!row||!row.querySelector('select[data-plain-move-select]')) return;
      row.classList.add('rs-move'); d.appendChild(row);
    });
  }
  RS_WATCH(fix,{childList:true,subtree:true,characterData:true}); fix();
})();

/* Sample PNGs for Firework and Lightning always show the StreamProofed crest */
(function(){
  function fix(){ document.querySelectorAll('.bfx-slot-pic img[src*="placeholder"]').forEach(function(i){ i.setAttribute('src','brand/crest-sp.png'); i.setAttribute('data-rs-crest','1'); }); }
  RS_WATCH(fix,{childList:true,subtree:true,attributes:true,attributeFilter:['src']}); fix();
})();

/* t1219u + 1.6.8: account popout (the only account UI in the app), built from the host's license view. */
(function(){
  var COPY='<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>';
  var DC='<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true"><path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.3a18.4 18.4 0 0 0-5.6 0L8.6 3a19.7 19.7 0 0 0-4.9 1.5C.6 9.1-.3 13.6.1 18a19.9 19.9 0 0 0 6 3l1.3-2.1a12.9 12.9 0 0 1-2-1l.5-.4a14.2 14.2 0 0 0 12.2 0l.5.4c-.6.4-1.3.7-2 1l1.3 2.1a19.8 19.8 0 0 0 6-3c.5-5.1-.8-9.6-3.6-13.6ZM8.5 15.3c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Zm7 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Z"/></svg>';
  var MAIL='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>';
  var PCI='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>';
  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
  function lic(){ try{ return (window.MMLicense&&MMLicense.state&&MMLicense.state())||(window.MM&&MM.S&&MM.S.license)||null; }catch(e){ return null; } }
  function acc(L){ return (L&&L.account)||{}; }
  function signedIn(L){ var A=acc(L); return !!(A.name&&!(L&&L.needsRegistration)&&!A.signedOut&&!A.sessionStale); } /* same rule as the account chip */
  function last4(L){ return String((L&&L.keyHint)||'').replace(/[^A-Za-z0-9]/g,'').slice(-4); }
  function planName(L){ var t=(L&&(L.planLabel||L.plan))||''; t=String(t).replace(/\s+\$[\d.,]+.*$/,'').trim(); return t?t.charAt(0).toUpperCase()+t.slice(1):'Key'; }
  function timeLeft(L){
    if(!L||!L.expiresAt) return L&&L.licensed?'Active':'';
    var ms=new Date(L.expiresAt)-Date.now(); if(!(ms>0)) return '';
    var d=Math.floor(ms/864e5), h=Math.floor((ms-d*864e5)/36e5), m=Math.floor((ms%36e5)/6e4);
    return d>=1?d+(d===1?' day ':' days ')+h+(h===1?' hour':' hours'):h+'h '+m+'m'; }
  function keyState(L){ if(!L||!L.keyHint) return null; if(L.licensed) return L.state==='offline'?['offline','warn']:['active','ok'];
    if(L.state==='expired'||(L.expiresAt&&new Date(L.expiresAt)<=Date.now())) return ['expired','bad']; if(L.state==='revoked') return ['disabled','bad']; return ['not active','warn']; }
  function pillk(t,k){ return '<span class="rs-pill rs-'+k+'"><i></i>'+esc(t)+'</span>'; }
  var lastMsg=null;
  function say(p, text, bad){ lastMsg=text?{text:text,bad:!!bad,at:Date.now()}:null; var m=p.querySelector('.rs-amsg'); if(!m) return; m.textContent=text||''; m.hidden=!text; m.classList.toggle('rs-err',!!bad); }
  function build(p){
    var L=lic()||{}, A=acc(L), host=p.querySelector('.rs-acct');
    if(!host){ host=document.createElement('div'); host.className='rs-acct'; var h=p.querySelector('.lp-h'); if(h) h.after(host); else p.prepend(host); }
    var k4=last4(L), ks=keyState(L), si=signedIn(L), email=A.email||'', canRemove=!!L.keyHint&&L.canDeactivate!==false;
    var sig=JSON.stringify([k4,L.plan,L.planLabel,L.licensed,L.state,L.expiresAt,si,A.name,email,A.emailVerified,A.needsEmail,A.discordLinked,canRemove,Math.floor(Date.now()/6e4)]);
    if(host.getAttribute('data-sig')===sig) return; host.setAttribute('data-sig',sig);
    var nm=si?(A.name||email||'Your account'):(k4?planName(L):'Not signed in'), ini=String(nm).trim().charAt(0).toUpperCase()||'?';
    var pills='';
    if(si) pills+=A.discordLinked?pillk('Discord linked','ok'):pillk('Discord not linked','warn');
    if(si) pills+=email?(A.emailVerified?pillk('Email verified','ok'):pillk('Email added','dim')):pillk('No email yet','warn');
    if(k4) pills+=L.licensed?pillk('This PC activated','ok'):pillk('This PC not activated','dim');
    var left=timeLeft(L);
    var html='<div class="rs-id"><div class="rs-av">'+esc(ini)+'</div><div class="rs-who"><b>'+esc(nm)+'</b><span>'+esc(si?(email||'Signed in on this PC'):'Sign in to keep your keys with your account')+'</span></div></div>'
      +(pills?'<div class="rs-pills">'+pills+'</div>':'')
      +'<div class="rs-card"><div class="rs-ch">Current key</div>'
      +(k4?'<div class="rs-big"><b>'+esc(left||(ks?ks[0].charAt(0).toUpperCase()+ks[0].slice(1):''))+'</b><span>'+(left&&L.expiresAt?'left':'')+'</span></div>'
          +'<div class="rs-kr"><button type="button" class="rs-key" data-rs-copy="1" title="Copy the whole key"><span class="rs-k4">\u2026'+esc(k4)+'</span><span class="rs-cp">'+COPY+'</span></button><span class="rs-prod">'+esc(planName(L))+'</span>'+(ks?pillk(ks[0],ks[1]):'')+'</div>'
        :'<div class="rs-big"><b>No key yet</b><span>Add a key, or pick a plan in Shop plans</span></div>')
      +'<div class="rs-sw rs-lks"><button type="button" data-rs-a="oldkey">Have an old key?</button>'+(canRemove?'<button type="button" data-rs-a="remove">Remove from this PC</button>':'')+'</div>'
      +'</div>';
    if(si){
      html+='<div class="rs-card"><div class="rs-ch">Connections</div>'
        +'<div class="rs-cn"><span class="rs-ic">'+DC+'</span><div><b>Discord</b><small>'+(A.discordLinked?'Linked':'Not linked')+'</small></div>'+(A.discordLinked?pillk('linked','ok'):'<button type="button" class="rs-dc" id="rs-link-discord">Link Discord</button>')+'</div>'
        +'<div class="rs-cn"><span class="rs-ic">'+MAIL+'</span><div><b>Email</b><small>'+esc(email||'Add one to finish your account')+'</small></div>'+(email?(A.emailVerified?pillk('verified','ok'):''):'')+'</div>'
        +(email?'':'<div class="rs-create"><input type="email" placeholder="Your email" aria-label="Email" autocomplete="email"><button type="button" class="rs-go" data-rs-a="addemail">Add email</button></div>')
        +'<div class="rs-cn"><span class="rs-ic">'+PCI+'</span><div><b>ModMaker app</b><small>'+(k4?(L.licensed?'This PC \u00b7 activated':'This PC \u00b7 not activated'):'This PC')+'</small></div>'+(k4&&L.licensed?pillk('linked','ok'):'')+'</div></div>';
    }
    else html+='<div class="rs-sw"><button type="button" data-rs-a="signin">Log in</button> \u00b7 <button type="button" data-rs-a="create">Create account</button></div>';
    html+='<div class="rs-amsg" role="status" hidden></div>';
    host.innerHTML=html;
    if(lastMsg&&Date.now()-lastMsg.at<8000){ var mm=host.querySelector('.rs-amsg'); if(mm){ mm.textContent=lastMsg.text; mm.hidden=false; mm.classList.toggle('rs-err',lastMsg.bad); } }
  }
  document.addEventListener('click',function(e){
    var p=document.getElementById('pop-license'); if(!p||!e.target.closest) return;
    var host=e.target.closest('#pop-license .rs-acct'); if(!host) return;
    var cp=e.target.closest('[data-rs-copy]'), a=e.target.closest('[data-rs-a]'), dc=e.target.closest('#rs-link-discord'), br=(window.MM&&MM.bridge)||{};
    if(cp){ e.preventDefault();
      if(typeof br.copyCurrentKey!=='function'){ say(p,'Copying the key needs a newer ModMaker.',true); return; }
      Promise.resolve(br.copyCurrentKey()).then(function(r){ if(r&&r.ok){ cp.classList.add('rs-done'); setTimeout(function(){cp.classList.remove('rs-done');},1200); say(p,'Key copied.'); setTimeout(function(){ say(p,''); },1800); }
        else say(p,(r&&r.error)||"Couldn't copy the key.",true); }).catch(function(x){ say(p,(x&&x.message)||"Couldn't copy the key.",true); });
      try{document.dispatchEvent(new CustomEvent('rs-copy-key',{detail:{last4:last4(lic())}}));}catch(x){}
      return; }
    if(dc){ e.preventDefault(); linkDiscord(p, dc); return; }
    if(!a) return; e.preventDefault(); var k=a.getAttribute('data-rs-a');
    if(k==='oldkey'||k==='remove'){ if(window.MMLicense&&MMLicense.closePop) MMLicense.closePop(); if(window.MMAccount&&MMAccount.open) MMAccount.open(k==='oldkey'?'old-key':'remove-key'); return; }
    if(k==='discord-cancel'){ if(typeof br.cancelDiscordSignIn==='function') br.cancelDiscordSignIn({}); return; }
    if(k==='signin'||k==='create'){ if(window.MMLicense&&MMLicense.closePop) MMLicense.closePop(); if(window.MMReskin) MMReskin.openSignIn(k==='create'?'create':'login'); return; }
    if(k==='addemail'){ var inp=host.querySelector('.rs-create input'), v=(inp&&inp.value||'').trim();
      if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)){ say(p,'Enter a valid email address.',true); return; }
      if(typeof br.addEmail!=='function'){ say(p,'This needs a newer ModMaker.',true); return; }
      a.disabled=true; say(p,'Saving\u2026');
      Promise.resolve(br.addEmail({email:v})).then(function(r){ a.disabled=false; if(r&&r.ok){ say(p,r.message||'Email added.'); if(window.MMLicense&&MMLicense.renderChip) MMLicense.renderChip(); } else say(p,(r&&r.error)||"Couldn't add that email. Try again.",true); })
        .catch(function(x){ a.disabled=false; say(p,(x&&x.message)||"Couldn't add that email. Try again.",true); });
    }
  },true);
  function linkDiscord(p, btn){
    var br=(window.MM&&MM.bridge)||{};
    if(typeof br.discordSignIn!=='function'){ say(p,'Discord linking is not available.',true); return; }
    btn.disabled=true; say(p,'Waiting for Discord in your browser\u2026'); var mm=p.querySelector('.rs-amsg'); if(mm&&typeof br.cancelDiscordSignIn==='function'){ var c=document.createElement('button'); c.type='button'; c.className='rs-lk'; c.setAttribute('data-rs-a','discord-cancel'); c.textContent='Cancel'; mm.appendChild(document.createTextNode(' ')); mm.appendChild(c); }
    Promise.resolve(br.discordSignIn({mode:'link'})).then(function(r){
      btn.disabled=false; r=r||{};
      if(r.linkOffer&&window.MMAccount&&MMAccount.afterDiscord){ if(window.MMLicense) MMLicense.closePop(); MMAccount.afterDiscord(r); return; }
      if(!r.ok){ say(p,r.error||r.message||"Discord didn't finish linking. Try again.",true); return; }
      if(window.MM&&MM.S){ if(r.license) MM.S.license=r.license; else if(r.account&&MM.S.license) MM.S.license=Object.assign({},MM.S.license,{account:Object.assign({},MM.S.license.account||{},r.account,{discordLinked:true})}); }
      if(window.MMLicense){ if(MMLicense.renderChip) MMLicense.renderChip(); if(MMLicense.renderPop) MMLicense.renderPop(); }
      say(p,'Discord linked.');
      if(r.needsEmail&&window.MMAccount&&MMAccount.open){ if(window.MMLicense) MMLicense.closePop(); MMAccount.open('add-email'); }
    }).catch(function(x){ btn.disabled=false; say(p,(x&&x.message)||"Discord didn't finish linking. Try again.",true); });
  }
  function scan(){ var p=document.getElementById('pop-license'); if(p&&!p.hidden) build(p); }
  RS_WATCH(scan,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']}); scan();
  RS_EVERY(scan,15000); /* time left */
})();

/* t1223u + 1.6.8: Add key, Shop plans (the activate dialog in store mode, real plans from the host),
   Active / Expired / No key status pill in the top bar, red Sign out. */
(function(){
  function lic(){ try{ return (window.MMLicense&&MMLicense.state&&MMLicense.state())||(window.MM&&MM.S&&MM.S.license)||null; }catch(e){ return null; } }
  /* 1.8.9: the words come from trial-note.js, the same source as the line by the Build button. The rest is the fallback. */
  function statusOf(){
    var L=lic(); var s=L&&window.MM&&MM.trialNote&&MM.trialNote.status?MM.trialNote.status(L):null; if(s) return [s.short,s.tone,s.line];
    if(!L) return ['No key','dim'];
    var ended=L.state==='expired'||L.state==='offline_expired'||(L.expiresAt&&!L.licensed&&new Date(L.expiresAt)<=Date.now());
    if(L.licensed) return ['Active','ok'];
    if(ended) return ['Expired','bad'];
    if(L.keyHint&&(L.state==='revoked'||L.state==='invalid')) return ['Not active','bad'];
    if(L.trialActive) return ['Trial','ok'];
    return ['No key','dim']; }
  function ensureBar(){
    var chip=document.getElementById('lic-chip'); if(!chip) return;
    var st=document.getElementById('rs-status'); if(!st){ st=document.createElement('span'); st.id='rs-status'; st.className='rs-status'; chip.parentNode.insertBefore(st,chip); }
    var s=statusOf(), cls='rs-status rs-s-'+s[1]; if(st.className!==cls) st.className=cls; if(st.textContent!==s[0]) st.innerHTML='<i></i>'+s[0]; if(s[2]&&st.title!==s[2]) st.title=s[2];
    var sp=document.getElementById('rs-shop'); if(!sp){ sp=document.createElement('button'); sp.type='button'; sp.id='rs-shop'; sp.className='rs-shop'; sp.textContent='Shop plans'; var help=document.getElementById('btn-help'); (help||chip).parentNode.insertBefore(sp,help||chip.nextSibling);
      sp.addEventListener('click',function(e){ e.stopPropagation(); openShop(); }); }
  }
  window.MMTrialPill=ensureBar;
  function openShop(){
    if(window.MMLicense&&MMLicense.openActivate) MMLicense.openActivate(false); else { var c=document.getElementById('btn-lp-activate'); if(c) c.click(); }
    setTimeout(function(){ var t=document.getElementById('act-title'),u=document.getElementById('act-sub'),d=document.getElementById('dlg-activate');
      if(d){ d.classList.add('rs-shopmode'); watchClose(d); } if(t) t.textContent='Shop plans'; if(u) u.textContent='Pick a plan. Checkout opens in your browser. Already have a key? Paste it below.'; },60);
  }
  /* 1.6.8: store mode ends only when the dialog closes (a click inside it, e.g. the key box, keeps the layout). */
  var watched=null;
  function watchClose(d){ if(watched===d) return; watched=d;
    new MutationObserver(function(){ if(d.hidden) d.classList.remove('rs-shopmode'); }).observe(d,{attributes:true,attributeFilter:['hidden']}); }
  function pop(){
    var p=document.getElementById('pop-license'); if(!p||p.hidden) return;
    var ch=p.querySelector('.rs-acct .rs-card .rs-ch');
    if(ch&&!ch.querySelector('.rs-addkey')){ ch.classList.add('rs-chrow'); var b=document.createElement('button'); b.type='button'; b.className='rs-addkey'; b.textContent='Add key'; b.addEventListener('click',function(){ if(window.MMLicense&&MMLicense.openActivate) MMLicense.openActivate(false); else { var a=document.getElementById('btn-lp-activate'); if(a) a.click(); } }); ch.appendChild(b); }
    var foot=p.querySelectorAll('.lp-act'); var f=foot[foot.length-1], L=lic(), A=(L&&L.account)||{}, si=!!(A.name&&!(L&&L.needsRegistration)&&!A.signedOut&&!A.sessionStale);
    var o=f&&f.querySelector('.rs-signout');
    if(f&&!o){ o=document.createElement('button'); o.type='button'; o.className='rs-signout'; o.textContent='Sign out'; o.addEventListener('click',function(){ var s=document.getElementById('btn-lp-signout'); if(s) s.click(); }); f.appendChild(o); }
    if(o) o.hidden=!si;
  }
  function scan(){ ensureBar(); pop(); }
  RS_WATCH(scan,{childList:true,subtree:true,characterData:true}); scan();
  RS_EVERY(ensureBar,5000); /* a key that runs out while the app is open */
})();

/* t1225u + 1.6.8: signed-out account popout. Log in (email + password, or Discord), Create account (Discord + email
   + password: the host opens Discord in the browser and creates the account only when all three are there), Forgot password.
   Success shows only after the host answers. */
(function(){
  var DC='<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true"><path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.3a18.4 18.4 0 0 0-5.6 0L8.6 3a19.7 19.7 0 0 0-4.9 1.5C.6 9.1-.3 13.6.1 18a19.9 19.9 0 0 0 6 3l1.3-2.1a12.9 12.9 0 0 1-2-1l.5-.4a14.2 14.2 0 0 0 12.2 0l.5.4c-.6.4-1.3.7-2 1l1.3 2.1a19.8 19.8 0 0 0 6-3c.5-5.1-.8-9.6-3.6-13.6ZM8.5 15.3c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Zm7 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Z"/></svg>';
  function signedOut(){ var a=document.getElementById('acct-chip'), L=(window.MM&&MM.S&&MM.S.license)||null; return (!a||a.hidden)&&!(L&&L.keyHint); }
  function br(){ return (window.MM&&MM.bridge)||{}; }
  function err(m,t){ var er=m.querySelector('.rs-err'); if(!er) return; er.textContent=t||''; er.hidden=!t; }
  function busy(m,on,text,cancel){ m.querySelectorAll('button,input').forEach(function(x){ x.disabled=!!on; }); var w=m.querySelector('.rs-wait'); if(w){ w.hidden=!on; w.textContent=text||'';
    if(on&&cancel){ var c=document.createElement('button'); c.type='button'; c.setAttribute('data-a','discord-cancel'); c.textContent='Cancel'; w.appendChild(document.createTextNode(' ')); w.appendChild(c); } } }
  function done(m,title,line,discord){
    m.innerHTML='<div class="rs-sih"><b>'+title+'</b><span>'+line+'</span></div>'+(discord?'<button type="button" class="rs-dc rs-dcw" data-a="discord-link">'+DC+'Link Discord</button>':'')+'<div class="rs-err" hidden></div><div class="rs-sw rs-wait" role="status" hidden></div><div class="rs-sw"><button type="button" data-a="close">'+(discord?'Not now':'Close')+'</button></div>';
  }
  function refresh(r){ try{ if(r&&r.license&&window.MM&&MM.S) MM.S.license=r.license; if(window.MMLicense&&MMLicense.renderChip) MMLicense.renderChip(); }catch(e){} }
  function view(m,mode){
    var login=mode==='login';
    m.setAttribute('data-mode',mode);
    m.innerHTML='<div class="rs-sih"><b>'+(login?'Log in':'Create your account')+'</b><span>'+(login?'Use your StreamProofed account to unlock your key in the app.':'One account for the app, your keys and support. It needs your Discord, an email and a password.')+'</span></div>'
    +(login?'<button type="button" class="rs-dc rs-dcw" data-a="discord">'+DC+'Login with Discord</button><div class="rs-or"><i></i>OR<i></i></div>':'')
    +'<form class="rs-form" novalidate><label>Email<input type="email" autocomplete="username"></label>'
    +'<label>Password<input type="password" '+(login?'autocomplete="current-password"':'placeholder="At least 8 characters" autocomplete="new-password"')+'></label>'
    +(login?'':'<label>Confirm password<input type="password" placeholder="Type it again" autocomplete="new-password"></label>')
    +'<div class="rs-err" hidden></div><div class="rs-sw rs-wait" role="status" hidden></div>'
    +(login?'<button type="submit" class="rs-go rs-gow">Log in</button>':'<button type="submit" class="rs-dc rs-dcw">'+DC+'Link Discord and create account</button>')+'</form>'
    +'<div class="rs-sw">'+(login?'New here? <button type="button" data-a="create">Create account</button>':'Already have an account? <button type="button" data-a="login">Log in</button>')+'</div>'
    +(login?'<div class="rs-sw rs-key"><button type="button" data-a="forgot">Forgot password?</button></div>':'');
    m.querySelector('form').addEventListener('submit',function(e){ e.preventDefault(); var i=m.querySelectorAll('form input'); err(m,'');
      var email=(i[0].value||'').trim(), pw=i[1].value||'';
      if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){ err(m,'Enter a valid email address.'); return; }
      if(login){
        if(!pw){ err(m,'Enter your password.'); return; }
        if(typeof br().signIn!=='function'){ err(m,'This needs a newer ModMaker.'); return; }
        busy(m,true,'Signing in\u2026');
        Promise.resolve(br().signIn({email:email,password:pw})).then(function(r){ busy(m,false);
          if(r&&r.ok){ refresh(r); try{document.dispatchEvent(new CustomEvent('rs-login',{detail:{email:email}}));}catch(x){} done(m,'Signed in','Your keys are back on this PC.'); }
          else err(m,(r&&(r.error||r.message))||"Couldn't sign in. Check your email and password."); })
          .catch(function(x){ busy(m,false); err(m,(x&&x.message)||"Couldn't sign in. Try again."); });
        return; }
      if(pw.length<8||pw.length>128){ err(m,'Use a password of 8 to 128 characters.'); return; }
      if(pw!==i[2].value){ err(m,'The passwords don\u2019t match.'); return; }
      if(typeof br().discordSignIn!=='function'){ err(m,'This needs a newer ModMaker.'); return; }
      busy(m,true,'Finish linking Discord in your browser\u2026',true);
      Promise.resolve(br().discordSignIn({mode:'create',email:email,password:pw,confirm:i[2].value})).then(function(r){ busy(m,false); r=r||{};
        if(r.ok){ refresh(r); try{document.dispatchEvent(new CustomEvent('rs-create',{detail:{email:email}}));}catch(x){}
          done(m,'Account created','Your Discord, email and password are set. You\u2019re signed in on this PC.'); return; }
        if(r.linkOffer&&window.MMAccount&&MMAccount.afterDiscord){ m.remove(); MMAccount.afterDiscord(r); return; }
        if(r.code==='email_taken'){ view(m,'login'); m.querySelector('form input').value=email; err(m,r.error||'That email already has an account. Log in with it.'); return; }
        err(m,r.error||r.message||"Discord didn't finish. Your account wasn't created. Try again."); })
        .catch(function(x){ busy(m,false); err(m,(x&&x.message)||"Discord didn't finish. Your account wasn't created. Try again."); });
    });
  }
  function discordLogin(m, mode){
    if(typeof br().discordSignIn!=='function'){ err(m,'This needs a newer ModMaker.'); return; }
    busy(m,true,'Waiting for Discord in your browser\u2026',true);
    Promise.resolve(br().discordSignIn({mode:mode||'signin'})).then(function(r){ busy(m,false); r=r||{};
      if(r.ok){ refresh(r); if(r.needsEmail&&window.MMAccount&&MMAccount.open){ m.remove(); MMAccount.open('add-email'); return; } done(m,mode==='link'?'Discord linked':'Signed in',mode==='link'?'Your Discord is linked to your account.':'Your keys are back on this PC.'); return; }
      if(window.MMAccount&&MMAccount.afterDiscord&&(r.linkOffer||r.code==='discord_no_account'||r.code==='email_taken')){ m.remove(); MMAccount.afterDiscord(r); return; }
      err(m,r.error||r.message||"Discord sign-in didn't finish. Try again."); })
      .catch(function(x){ busy(m,false); err(m,(x&&x.message)||"Discord sign-in didn't finish. Try again."); });
  }
  function forgot(m){
    var i=m.querySelector('form input[type=email]'), email=(i&&i.value||'').trim();
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){ err(m,'Type your email above, then press Forgot password? again.'); if(i) i.focus(); return; }
    if(typeof br().forgotPassword!=='function'){ m.remove(); if(window.MMAccount&&MMAccount.open) MMAccount.open('forgot'); return; }
    err(m,''); busy(m,true,'Sending\u2026'); // 1.6.8 audit: clear the old hint so the real answer is what shows
    Promise.resolve(br().forgotPassword({email:email})).then(function(r){ busy(m,false);
      if(r&&r.ok){ err(m,''); var w=m.querySelector('.rs-wait'); if(w){ w.hidden=false; w.textContent=r.message||'If that email has an account, a reset link is on its way.'; } }
      else err(m,(r&&r.error)||"Couldn't send the reset link. Try again."); })
      .catch(function(x){ busy(m,false); err(m,(x&&x.message)||"Couldn't send the reset link. Try again."); });
  }
  /* 1.7.6 (accounts.discordOnlySignIn, default off): with the switch on, Sign in opens the new screens (signin-flow.js) */
  function flow(mode){ var F=window.MMSignInFlow, L=(window.MM&&MM.S&&MM.S.license)||null; return !!(F&&F.open&&F.active(L)&&F.open(mode)); }
  function open(){ var m=document.getElementById('rs-signin'); if(m){ m.remove(); return; }
    if(flow('login')) return;
    m=document.createElement('div'); m.id='rs-signin'; m.className='rs-plans rs-signin'; view(m,'login'); document.body.appendChild(m);
    var ac=document.getElementById('acct-chip'), a=((ac&&!ac.hidden)?ac:document.getElementById('lic-chip')).getBoundingClientRect(); m.style.top=(a.bottom+8)+'px'; m.style.left=Math.max(8,a.right-m.offsetWidth)+'px';
    m.addEventListener('click',function(e){ var b=e.target.closest('[data-a]'); if(!b) return; var k=b.getAttribute('data-a');
      if(k==='create'||k==='login') view(m,k); else if(k==='discord') discordLogin(m,'signin'); else if(k==='discord-link') discordLogin(m,'link'); else if(k==='forgot') forgot(m); else if(k==='close') m.remove(); else if(k==='discord-cancel'&&typeof br().cancelDiscordSignIn==='function') br().cancelDiscordSignIn({}); }); }
  document.addEventListener('click',function(e){ var c=e.target.closest&&e.target.closest('#lic-chip'); if(c&&signedOut()){ e.stopPropagation(); e.preventDefault(); e.stopImmediatePropagation(); open(); } },true);
  document.addEventListener('pointerdown',function(e){ var m=document.getElementById('rs-signin'); if(m&&!e.target.closest('#rs-signin,#lic-chip')&&!m.querySelector('[disabled]')) m.remove(); },true);
  document.addEventListener('keydown',function(e){ if(e.key!=='Escape') return; var m=document.getElementById('rs-signin'); if(m&&!m.querySelector('[disabled]')){ m.remove(); e.stopPropagation(); } },true); // 1.6.8 audit: Esc closes the sign-in popout like the other popouts
  window.MMReskin={openSignIn:function(mode){ if(flow(mode)) return; if(!document.getElementById('rs-signin')) open(); var m=document.getElementById('rs-signin'); if(m&&mode) view(m,mode); }};
})();
