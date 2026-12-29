/* 1.9.2: the page's half of the 1.9.2 switches (modmaker/product_config.json "app192"; the host sends caps.app192 only while one is on,
   so without it nothing here draws anything and the page is 1.9.1).
   firstLook: somebody who has never made a pack picks one of a few finished looks (modmaker/first_look.py) at the top of Blood FX and
     builds it with one more click: the name window is answered with the look's own name. It covers nothing, "Not now" ends it for good on
     this PC (the host keeps it: closeFirstLook), and it is gone after the first pack, whichever tab made it.
     And one line under the tabs, in the place of export-guide.js (which stays quiet then): after the preview was played once it names the
     one next step of this person: sign in, start the free trial, pick a finished look (nothing is on yet, so there is nothing to build), press
     this tab's own button, or pick a plan. In the week of Dec 19 to 26 2026, 42 of
     83 new installs never pressed Build; 40 of the 42 had played the preview. Closed = never again on this PC.
   referLine: one quiet line in the window after an export. It opens Discord, where the links are made. Nothing about friends is sent. */
'use strict';
(function(){
const FIRST={head:'New here? Start with a finished look.',sub:'Pick one, then build it. You can change everything later.',close:'Not now',
  ready:' picked.',build:'Build my pack',wait:'Building takes about a minute.',group:'Finished looks',
  next:{export:'Build it now, or change it first.',signin:'Sign in to build it.',trial:'Start the free trial to build it.',key:'Pick a plan to build it.',offline:'Connect to the internet to build it.'}};
/* the one next step: what the line says, and its button. trial and key: the words of 1.9.1 */
const HINT={lead:'Like what you see? ',close:'Not now',export:b=>['Press '+b+(b==='Build pack'?' to put it in your game.':' to see it in FiveM.'),b],where:'Show me where',signin:['Sign in, then exporting is free for 2 hours.','Sign in'],
  trial:['Exporting is free for 2 hours.','Start free trial'],key:['Pick a plan to put it in your game.','See plans'],empty:'Nothing is on yet. ',look:['Pick a finished look to start.','Show me']};
const REFER={line:'Know someone who would like this? Get your invite link in #free-rewards on our Discord.',open:'Open Discord'};
const SEEN='looks', HINTED='line', DISCORD='https://streamproofed.com/discord';
const M=()=>window.MM||{}, $=id=>document.getElementById(id), esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const on=name=>(((M().S||{}).caps||{}).app192||{})[name]||false;
const shut=new Set(), closed=k=>shut.has(k)||(on('closed')||[]).includes(k), close=k=>{ shut.add(k); const f=M().bridge&&M().bridge.closeFirstLook; if(f) Promise.resolve(f(k)).catch(()=>{}); };
const st={open:false,busy:false,picked:null,auto:''};
const G=()=>window.MMExportGuide;
/* signin, trial, key or export. The same words as the pill and the line under Build (trial-note.js); signed in as license-ui.js reads it. */
function step(){ const g=G(), T=M().trialNote, L=(M().S||{}).license, A=(L&&L.account)||{}, s=g&&g.stepOf?g.stepOf(T&&T.status?T.status():null):'export';
  return s==='trial'&&!(A.signedIn||A.linked&&!A.signedOut&&!A.sessionStale&&A.name)?'signin':s; }
/* a pack is made with the internet only: a key or a trial that could not be checked just now */
const offline=()=>{ const L=(M().S||{}).license||{}; return L.licensed?L.state==='offline':L.state==='offline_expired'||!!L.trialOffline; };
/* Blood FX as it comes has nothing on: Build cannot be pressed then */
function empty(){ try{ return ['bloodfx','tracers'].includes(G().tool())&&!!M().barKind().nothing; }catch(e){ return false; } }
const next=()=>{ const s=step(); return s==='export'&&empty()?'look':s; };
function lead(s){ const g=G();
  if(s==='look') return show();
  if(s==='key') return window.MMLicense&&window.MMLicense.openActivate(false);
  if(s==='export') return g.lead();
  const b=$('btn-trial-start'); return b?b.click():M().fire('claimTrial',{license:(M().S||{}).license||undefined}); }      // the sign-in asks for the free 2 hours itself
/* above the cards. They are put into the panel later than this, so the place is looked at each time. */
function box(){ let b=$('first192'); const cards=$('bfx'), at=$('panel-scroll');
  if(b){ if(cards&&cards.previousElementSibling!==b) cards.before(b); return b; } if(!at) return null;
  b=document.createElement('section'); b.id='first192'; b.className='first192'; b.setAttribute('aria-label',FIRST.head); if(cards) cards.before(b); else at.prepend(b); b.addEventListener('click',click); return b; }
const shows=()=>st.open&&((document.body.dataset.mod||M().S.modType||'bloodfx')==='bloodfx');
function paint(){ const b=st.open?box():$('first192'); if(!b) return; b.hidden=!shows(); if(b.hidden) return;
  const p=st.picked, s=step(), off=s==='export'&&offline(); st.step=s+off;
  b.innerHTML=`<div class="f192-h"><span role="status"><b>${p?esc(p.label)+FIRST.ready:FIRST.head}</b> ${p?FIRST.next[off?'offline':s]:FIRST.sub}</span><button type="button" class="f192-x" data-f192="close">${FIRST.close}</button></div>`+
    `<div class="f192-r" role="group" aria-label="${FIRST.group}">${on('firstLook').map(l=>`<button type="button" data-f192="look" data-id="${esc(l.id)}" aria-pressed="${!!p&&p.id===l.id}"${st.busy?' disabled':''}><img src="${esc(l.picture)}" alt=""><span>${esc(l.label)}</span></button>`).join('')}</div>`+
    (p?`<div class="f192-b"><button type="button" class="btn primary" data-f192="build"${st.busy?' disabled':''}>${s==='export'?FIRST.build:HINT[s][1]}</button>${s==='export'&&!off?`<span>${FIRST.wait}</span>`:''}</div>`:''); }
/* asked for by a press: also after Not now */
function show(){ if(window.MMTracers&&G().tool()!=='bloodfx') window.MMTracers.setMod('bloodfx'); st.open=true; named(); paint(); const b=$('first192'); if(!b) return;
  b.scrollIntoView({block:'nearest'}); b.classList.add('xg-look'); setTimeout(()=>b.classList.remove('xg-look'),2400); const f=b.querySelector('[data-f192=look]'); if(f) f.focus({preventScroll:true}); }
function end(){ st.open=false; st.picked=null; close(SEEN); paint(); }
async function look(id){ const l=on('firstLook').find(x=>x.id===id); if(!l||st.busy) return; st.busy=true; paint();
  const R=window.MMRecent; st.loaded=false;                        // the design that is open goes to Recent designs first, and no window asks for its name
  try{ if(R&&R.dirty&&await R.saveNow({silent:true})===false) return M().toast(R.NOT_KEPT,'err',6000); await M().loadPreset(id); if(st.loaded) st.picked=l; } finally{ st.busy=false; paint(); const b=document.querySelector('#first192 [data-f192=build]'); if(b) b.focus({preventScroll:true}); } }
/* The app's own Build button, with its gates (sign-in, trial, setup). Only the name window is answered for them, once. */
function build(){ if(step()!=='export') return lead(step()); const b=$('btn-export'); if(!b||b.disabled||!st.picked) return; st.auto=st.picked.label;
  const P=window.MMPress; if(P) P.by('guide'); b.click(); if(P) P.by(''); setTimeout(()=>{ st.auto=''; },1500); }
function named(){ const N=window.MMNamePrompt; if(!N||N.f192) return; const ask=N.ask; N.f192=true;
  N.ask=async function(opts){ const name=st.auto; st.auto=''; const br=(opts&&opts.bridge)||M().bridge, purpose=(opts&&(opts.purpose||opts.kind))||'bloodfx';
    if(name&&!(opts&&opts.taken)&&br&&br.checkName) try{ const r=await br.checkName({name,purpose,kind:(opts&&opts.kind)||purpose,choice:'suffix'});
      if(r&&r.ok!==false&&r.name) return {ok:true,name:r.name,token:r.token,overwrite:false}; }catch(e){ /* the window asks */ }
    return ask.apply(this,arguments); }; }
function click(e){ const b=e.target.closest&&e.target.closest('[data-f192]'); if(!b) return; const w=b.dataset.f192;
  if(w==='look') look(b.dataset.id); else if(w==='build') build(); else if(w==='close') end(); }
function refer(after){ let p=$('refer192'); if(p) p.remove(); if(!on('referLine')||!after) return;
  p=document.createElement('p'); p.id='refer192'; p.className='refer192'; p.innerHTML=`<span>${REFER.line}</span> <button type="button" class="link">${REFER.open}</button>`; if(after.id==='bp-done') after.append(p); else after.after(p);      // inside: gone with it when the next build starts
  p.querySelector('button').addEventListener('click',()=>{ const u=((M().S||{}).license||{}).discordUrl||DISCORD; Promise.resolve(M().bridge.openExternal(u)).catch(()=>M().toast("Couldn't open Discord",'err')); }); }
/* The line. It comes 3 seconds after the preview was played, or when the line of 1.9.1 would have come (after a change, after a minute). */
const hint={played:0,sig:'',said:{},done:{}}, PAUSE=3;
const inView=q=>{ const e=document.querySelector(q), r=e&&e.getClientRects()[0]; return !!r&&r.bottom>0&&r.top<window.innerHeight; };
const say=s=>{ if(s!=='export') return HINT[s]; const w=HINT.export(G().TARGET[G().tool()][1]); return G().button()?w:[w[0],HINT.where]; };      // the button of this tab, as it is called there
const log=(name,s)=>M().track&&M().track(name,{tool:G().tool(),step:s,after_s:G().state.secs,group:G().state.group});
function hush(){ if(!hint.sig) return; hint.sig=''; const n=$('export-guide'); if(n&&!G().state.shown){ n.hidden=true; n.parentElement.classList.remove('xg-on'); } }
function tick(){ const g=G(), x=g&&g.state; if(!x||!g.room||!Array.isArray(on('firstLook'))) return;
  if(x.shown!=='next') x.over=true;                                  // the line of 1.9.1: this one is there for it
  const s=next(); st.none=st.picked&&!st.busy&&s==='look'?(st.none||0)+1:0;
  if(st.open&&x.ready&&x.done) end();                                // the first pack, made on any tab
  if(st.open){ box(); if(st.none>2) other(); else if(st.picked&&!st.none&&st.step!==s+(s==='export'&&offline())) paint(); }      // none: its effects were switched off again, for seconds, not just being read
  if(!x.ready||x.done||x.shown||x.group==='off'||closed(HINTED)||hint.done[s]||!g.room()||!(hint.played&&x.secs>=hint.played+PAUSE||g.due(x))||inView('#first192 [data-f192=build]')) return hush();
  const w=say(s), sig=[s,...w].join(); if(hint.sig===sig) return; hint.sig=sig; const n=$('export-guide'); if(!n) return;
  n.innerHTML=`<span class="xg-t">${s==='look'?HINT.empty:HINT.lead}<b>${w[0]}</b></span><button type="button" class="xg-go" id="hint192-go">${w[1]}</button><button type="button" class="xg-x" id="hint192-x" aria-label="${HINT.close}" title="${HINT.close}">×</button>`;
  n.hidden=false; n.parentElement.classList.add('xg-on'); if(!hint.said[s]){ hint.said[s]=true; log('guide.shown',s); }
  $('hint192-go').onclick=()=>{ log('guide.clicked',s); hint.done[s]=true; hush(); lead(s); };
  $('hint192-x').onclick=()=>{ log('guide.dismissed',s); close(HINTED); hush(); }; }
function played(e){ if(!hint.played&&e.target&&e.target.closest&&e.target.closest('#btn-replay,#btn-play,#preview-timeline')) hint.played=((G()||{}).state||{}).secs||1; }
function start(){ if(!Array.isArray(on('firstLook'))) return;
  if(!st.ticks){ st.ticks=setInterval(tick,1000); document.addEventListener('pointerdown',played,true); document.addEventListener('click',played,true); }
  if(closed(SEEN)||st.open) return; st.open=true; st.picked=on('firstLook').find(l=>l.id===on('picked'))||null; named(); paint(); }
/* another design is open now: the picked look is not what Build would make */
function other(look){ if(!st.busy&&st.picked!==(look||null)){ st.picked=look||null; paint(); } }
const opened=()=>{ const h=M().S.history, e=h[h.length-1]; return e&&e.opened?e:null; };
function init(){ if(!M().hook) return;
  M().hook('init',start); M().hook('undone',e=>{ if(e&&e.opened) other(e.look192); }); M().hook('designLoaded',()=>{ const e=opened(); if(e) e.look192=st.picked; st.loaded=true; other(); }); M().hook('buildDone',()=>{ if(st.open) end(); refer($('bp-done')); });
  M().hook('exportDone',r=>{ if(r&&r.verified){ if(st.open) end(); refer($('xr-layers')); } });
  new MutationObserver(paint).observe(document.body,{attributes:true,attributeFilter:['data-mod']}); }
window.MM192={FIRST,REFER,HINT,on,state:st,hint,step,start,refer,tick};
if(typeof module!=='undefined'&&module.exports) module.exports=window.MM192;
else init();
})();
