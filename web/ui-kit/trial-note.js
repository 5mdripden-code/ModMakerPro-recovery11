/* ModMaker UI kit: the one always-visible trial / plan status (1.8.9). A line under the Build row and the header pill
   (reskin.js) both read status(), so they can never disagree. It says exactly one of:
     none     no free trial started and no key     -> Start free trial / Enter a key, right by the Build button
     running  the free 2 hours are running         -> the time left, counting down here from the host's signed end time
     ready    the free 2 hours wait for the first export (1.9.1, app191.trialAtExport)
     ended    the free 2 hours are over            -> Pick a plan
     paid     a key is active                      -> the plan name
     expired  the plan has run out                 -> Pick a plan
     inactive the key was turned off               -> the host's sentence
     offline  could not check just now             -> what still works
   Only words: what may be exported is decided by the host and the server, as before. No server call is made to count down.
   The host sends trialActive / trialEnded / trialUsed / trialOffline / trialLeftMs / trialMinutesLeft / trialCopy with the licence. */
(function(){
'use strict';
const MM=window.MM; if(!MM) return;
const {S,$}=MM;
const paid=()=>!!(S.license&&S.license.licensed);
const TRIAL_ENDED='Your 2 free hours are up. Pick a plan to keep exporting.';
const LINES={
  none:'Exporting needs the free trial or a key. Free trial: 2 hours of exporting. The time starts when you start the trial.',
  asked:'Discord opened in your browser. Press Free trial there, then enter the trial key here.',
  trialOffline:'Could not check your free trial. Connect to the internet and press Build again. Preview and editing still work.',
  planOffline:'Could not check online just now. Exporting needs the internet. Preview and editing still work.',
  recheck:'Could not check your key. Connect to the internet and press Re-check. Preview and editing still work.' };
const now=()=>(window.performance&&performance.now)?performance.now():Date.now();
/* Time left. The host works it out with the server's clock (trialLeftMs), so a wrong PC clock does not show a wrong time.
   Counted from the moment that number arrived. */
let anchor={sig:'',at:0,ms:0};
function leftMs(L){ let ms=null, sig='';
  if(typeof L.trialLeftMs==='number'){ ms=L.trialLeftMs; sig='h'+L.trialEndsAt+'|'+ms; }
  else if(L.trialEndsAt>0) return L.trialEndsAt-Date.now();
  else if(typeof L.trialMinutesLeft==='number'){ ms=L.trialMinutesLeft*60000; sig='m'+ms; }
  if(ms==null) return null;
  if(anchor.sig!==sig) anchor={sig,at:now(),ms};
  return anchor.ms-(now()-anchor.at); }
function span(ms){ const s=Math.max(0,Math.ceil(ms/1000)); if(s<300) return Math.floor(s/60)+' min '+(s%60)+' s';
  const m=Math.ceil(s/60), h=Math.floor(m/60); return h?h+' h '+(m%60)+' min':m+' min'; }
/* The plan's name without its price, e.g. "Day Pass $5.99 (24 hours)" -> "Day Pass". */
const planName=L=>String(L.planLabel||'').replace(/\s*[(·].*$/,'').replace(/\s*\$[\d.,]+.*$/,'').trim();
const planWords=n=>n&&!/(pass|key|plan)$/i.test(n)?n+' plan':n; // "Weekly plan", "Day Pass"
const isTrialKey=L=>L.plan==='trial2h';
let asked=false;
const CLOCK=' The time starts when you start the trial.';
const none=()=>window.MM191&&!window.MM191.clockLine(CLOCK)?LINES.none.replace(CLOCK,''):LINES.none;
function running(ms,off){ const t=ms==null?'':span(ms), whole=ms==null?'':' '+(ms<300000?Math.ceil(ms/60000)+' min':t); // the pill keeps whole minutes
  return {id:'running',tone:'ok',short:'Trial'+whole,
    line:(t?'Free trial: '+t+' left.':'Your free trial is running.')+(off?' '+LINES.planOffline:'')}; }
const ENDED=line=>({id:'ended',tone:'bad',short:'Trial ended',line:(window.MMTrialOffer&&window.MMTrialOffer.line())||line||TRIAL_ENDED,act:'plans'}); // 1.9.1: with a 20% code, trial-offer.js says so
function status(L){ L=L===undefined?S.license:L; if(!L) return null;
  const name=planWords(planName(L));
  if(L.licensed){
    if(isTrialKey(L)){ const ms=L.expiresAt?new Date(L.expiresAt)-Date.now():null; return ms!=null&&ms<=0?ENDED():running(ms,L.state==='offline'); }
    if(L.state==='offline') return {id:'offline',tone:'ok',short:'Active',line:(name?name+' is active. ':'Your key is active. ')+LINES.planOffline};
    return {id:'paid',tone:'ok',short:'Active',line:name?name+' is active.':'Your key is active.'}; }
  if(L.state==='offline_expired') return {id:'offline',tone:'bad',short:'Not checked',line:LINES.recheck,act:'recheck'};
  /* a trial that runs beats an old key that ran out: it is what lets them export now */
  if(L.trialActive){ const ms=leftMs(L); return ms!=null&&ms<=0?ENDED():running(ms,L.trialOffline); }
  if(L.trialReady&&window.MM191) return {id:'ready',tone:'ok',short:'Trial ready',line:window.MM191.READY};
  if(L.keyHint&&L.state==='expired') return isTrialKey(L)?ENDED():
    {id:'expired',tone:'bad',short:'Expired',line:(name?'Your '+name+' has expired.':'Your key has expired.')+' Renew or pick a plan to export again.',act:'plans'};
  if(L.keyHint&&(L.state==='revoked'||L.state==='invalid')) return {id:'inactive',tone:'bad',short:'Not active',line:String(L.message||'This key is not active.'),act:'plans'};
  if(L.trialEnded||L.trialUsed) return ENDED(L.trialCopy);
  if(L.trialOffline) return {id:'offline',tone:'dim',short:'Not checked',line:LINES.trialOffline,act:'start'};
  return {id:'none',tone:'dim',short:'No trial yet',line:asked?LINES.asked:none(),act:'start'}; }

function copy(L){ L=L||S.license; if(!L||L.licensed) return '';
  if(L.trialReady&&window.MM191) return window.MM191.READY;
  if(L.trialCopy) return String(L.trialCopy);
  if(L.trialEnded) return TRIAL_ENDED;
  if(L.trialActive&&typeof L.trialLeftMs==='number'){ const ms=leftMs(L); return ms<=0?TRIAL_ENDED:'Free trial: '+Math.ceil(ms/60000)+' min left'; }
  if(typeof L.trialMinutesLeft==='number'&&L.trialMinutesLeft>0) return 'Free trial: '+L.trialMinutesLeft+' min left';
  return ''; }
const ended=()=>!!(S.license&&!paid()&&S.license.trialEnded);
function take(r){ if(!(r&&typeof r==='object'&&r.state&&'licensed' in r)) return;
  const L=Object.assign({},S.license||{},r); if(!r.trialOffer) delete L.trialOffer; S.license=L; } // a code the host has dropped does not stay
async function refresh(){ const b=MM.bridge; let r=null;
  try{ r=await b.getLicenseState(); }catch(e){ try{ r=await b.getLicense(); }catch(e2){} }
  take(r); render(); if(window.MMLicense&&window.MMLicense.renderChip) window.MMLicense.renderChip(); }
function el(){ let n=$('trial-note'); if(n) return n; const row=$('export-slim'); if(!row) return null;
  n=document.createElement('div'); n.className='note trial-note'; n.id='trial-note'; n.hidden=true; row.after(n);
  n.addEventListener('click',onClick); return n; }
const BTN={start:[['start','Start free trial'],['key','Enter a key']],plans:[['plans','Pick a plan'],['key','Enter a key']],recheck:[['recheck','Re-check']]};
let drawn='';
function render(){ const n=el(); if(!n) return; const s=status(); n.hidden=!s; if(!s){ drawn=''; return; }
  const btns=(BTN[s.act]||[]).filter(b=>b[0]!=='start'||startUrl()||canStartInApp()), kind=s.id+'|'+btns.map(b=>b[0]).join();
  if(kind!==drawn||!$('trial-note-text')){ drawn=kind; n.dataset.state=s.id;
    n.innerHTML=MM.ic(s.id==='running'||s.id==='paid'?'check':'key',13)+'<span id="trial-note-text"></span>'
      +(btns.length?'<span class="tn-acts">':'')+btns.map(b=>'<button type="button" class="btn sm" id="btn-trial-'+b[0]+'" data-tn="'+b[0]+'">'+MM.esc(b[1])+'</button>').join('')+(btns.length?'</span>':''); }
  const t=$('trial-note-text'); if(t.textContent!==s.line){ t.textContent=s.line; t.title=s.line; }
  if(window.MMTrialPill) window.MMTrialPill(); }
/* The free trial is started in the StreamProofed Discord: the page the host names, opened in the browser. */
function startUrl(){ const L=S.license||{}; return [L.claimUrl,L.trialUrl].map(u=>String(u||'')).find(u=>/^https:\/\//.test(u))||''; }
/* 1.9.0 leak 2: "Start free trial" works without a claim link: it starts the Discord sign-in inside the app, like "Claim free". */
function canStartInApp(){ const b=MM.bridge||{}; return typeof b.discordSignIn==='function'&&!!(MM.claimFree&&MM.claimFree.start); }
function onClick(e){ const b=e.target&&e.target.closest?e.target.closest('[data-tn]'):null; if(!b) return; const k=b.dataset.tn, br=MM.bridge||{};
  if(k==='start'){ if(canStartInApp()){ MM.claimFree.start(); return; } asked=true; Promise.resolve().then(()=>br.openExternal(startUrl())).catch(()=>{ asked=false; render(); }); render(); return; }
  if(k==='recheck'){ Promise.resolve().then(()=>br.refreshLicense()).catch(()=>{}); return; }
  if(window.MMLicense) window.MMLicense.openActivate(false); }
// chip text when there is no key (license-ui.js asks): the trial sentence, or null for "Free preview"
function chip(){ return copy()||null; }
MM.trialNote={copy,ended,refresh,render,chip,status,span,LINES};
MM.hook('init',st=>{ take(st&&st.license); render();
  setInterval(()=>{ const L=S.license; if(L&&(L.trialActive||isTrialKey(L))) render(); },1000); }); // the clock only: nothing is asked of the host
MM.hook('derived',()=>render());
MM.hook('exportDone',info=>{ if(!paid()&&(!info||info.ok!==false)) refresh(); });
})();
