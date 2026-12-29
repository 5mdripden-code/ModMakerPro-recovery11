/* ModMaker UI kit: licence + updates (contract 1.14; coding-contracts/licensing-contract.md, plus the Day Pass plan).
   Rule (Jay): the app opens and every feature works and previews without a key. Only EXPORT needs a licence.
   Not naggy: no popup on launch, no countdown timer, no urgency copy. The Activate panel opens only when Export is pressed
   without a valid licence (or from the small licence chip). Plans, prices, tags and checkout links always come from the host (license.plans = lemon.plans). */
(function(){
'use strict';
const MM=window.MM; if(!MM) return;
const {S,$,esc,toast,lineMsg}=MM;
const COPY={ // UI copy for licence states (one place). Host messages win when present.
  none:'Free preview', offline:'offline', ended:'Plan ended', revoked:'Key disabled', recheck:'Re-check needed',
  keyNote:'Paste the key from your receipt email. One key works on one PC.' };
const fmtDate=iso=>new Date(iso).toLocaleDateString([], {month:'short',day:'numeric'});
function left(iso){ const ms=new Date(iso)-Date.now(); if(ms<=0) return null; const h=ms/3600e3; return h>=1?Math.floor(h)+' h left':Math.max(1,Math.round(ms/60e3))+' min left'; }
function passLeft(iso){ const ms=new Date(iso)-Date.now(); if(!(ms>0)) return null; const h=Math.floor(ms/3600e3), m=Math.floor((ms-h*3600e3)/60e3); return h+'h '+m+'m left'; }
function daysLeft(iso){ const ms=new Date(iso)-Date.now(); if(!(ms>0)) return null; const d=Math.floor(ms/864e5); return d>=1?d+(d===1?' day':' days'):passLeft(iso); }
const fmtDay=iso=>new Date(iso).toLocaleDateString([], {month:'short',day:'numeric',year:'numeric'});
const isCreator=L=>!!(L&&L.plan==='creator');
const shortLabel=t=>t?String(t).replace(/\s+\$[\d.,]+.*$/,'').trim():t; // "<name> $<price> (<kind>)" -> "<name>" for the small chip (price stays in the panel)
const isDay=L=>L&&(L.plan==='trial'||L.plan==='daypass'); // contract: the 24 h plan id is "trial"; it is sold as the Day Pass
// No key means the 2-hour trial (trial-note.js). An active Day Pass key reads as "24-hour key" on the chip (wording kept from 1.7.2; the Day Pass card itself is back in 1.7.3).
const DAYNAME='24-hour key';
function chipText(L){
  if(!L) return COPY.none;
  if(L.needsRegistration) return L.activationPass===false?'Register this key':'Register this pass';
  if(L.activationPass){
    const name=shortLabel(L.planLabel)||'Day pass';
    if(L.activationUsed) return /already been used/.test(L.message||'')?L.message:'This day pass has already been used.';
    if(L.state==='expired') return name+' ended';
    if(L.state==='offline_expired') return COPY.recheck;
    if(L.state==='revoked') return COPY.revoked;
    if(L.licensed&&L.expiresAt&&isCreator(L)) return name+' · until '+fmtDate(L.expiresAt); // 30 days: a date, not a hour count
    if(L.licensed&&L.expiresAt){ const l=passLeft(L.expiresAt); return name+': '+(l||'0h 0m left'); }
  }
  if(L.state==='none'||L.state==='invalid'){ const c=MM.trialNote&&MM.trialNote.chip(); return c||COPY.none; }
  if(L.state==='revoked') return COPY.revoked;
  if(L.state==='offline_expired') return COPY.recheck;
  if(L.state==='expired') return isDay(L)?DAYNAME+' ended':COPY.ended;
  const lab=(isDay(L)?DAYNAME:shortLabel(L.planLabel))||'Licensed';
  if(L.state==='offline') return lab+' · '+COPY.offline;
  if(isDay(L)&&L.expiresAt){ const l=left(L.expiresAt); return lab+(l?' · '+l:''); }
  if(L.expiresAt) return lab+' · '+(L.renews?'renews ':'until ')+fmtDate(L.expiresAt);
  return lab; }
function renderChip(){ const L=S.license, c=$('lic-chip'); if(!c) return; c.hidden=!L; if(!L) return;
  $('lic-chip-text').textContent=chipText(L); c.classList.toggle('ok',!!L.licensed); c.classList.toggle('ended',['expired','revoked','offline_expired'].includes(L.state));
  c.dataset.state=L.state; renderAcct(); }

/* ---------- account chip (top right): name · key …last4 · plan type · time or exports left. Local data only. ---------- */
const PLAN_TYPE={trial:'Paid',daypass:'Paid',weekly:'Paid',monthly:'Paid',sixmonth:'Paid',lifetime:'Paid',
  tester:'Tester Week',friends:'Friends Day',creator:'Creator',trial2h:'2-hour trial'};
const planType=L=>(L&&L.plan&&(PLAN_TYPE[L.plan]||'Paid'))||'';
function leftText(L){
  if(!L.licensed) return L.state==='offline_expired'?'re-check':'ended';
  if(!L.expiresAt) return '';
  if(L.renews) return 'renews '+fmtDate(L.expiresAt);
  const t=L.activationPass&&!isCreator(L)?passLeft(L.expiresAt):daysLeft(L.expiresAt);
  return t?(/left$/.test(t)?t:t+' left'):'ending'; }
const TRIAL_ENDED='Your 2 free hours are up. Pick a plan to keep exporting.';
function trialCopy(L){ if(!L) return ''; if(L.trialCopy) return String(L.trialCopy);
  if(L.trialEnded) return TRIAL_ENDED;
  if(typeof L.trialMinutesLeft==='number'&&L.trialMinutesLeft>0) return 'Free trial: '+L.trialMinutesLeft+' min left';
  return ''; }
const TRIAL_OFFER='2-hour trial';
const TRIAL_CLOCK='The time starts when you start the trial.'; // as the server does it: sign-in or the trial key, not the first export (tests/test_189_trial_start.js; the same words as trial-note.js)
const trialClock=()=>window.MM191&&!MM191.clockLine(TRIAL_CLOCK)?'':' '+TRIAL_CLOCK; // 1.9.1 app191.trialAtExport
// 1.2.0 (Jay): the chip is the ACCOUNT (the user's name). Its Account view lists the key in use, plan,
// time left and exports done (renderPop).
function acctText(L){ const A=L&&L.account;
  if(!A||!A.name||L.needsRegistration||A.signedOut||A.sessionStale) return '';
  return A.name; }
const acctSignedIn=L=>{ const A=(L&&L.account)||{}; return !!(A.signedIn||(A.linked&&!A.signedOut&&acctText(L))); };
function acctSummary(L){
  if(!L||!L.keyHint) return ['Free', trialCopy(L)||TRIAL_OFFER].filter(Boolean).join(' \u00b7 '); // signed up, no key yet
  return [L.keyHint, planType(L), leftText(L)].filter(Boolean).join(' \u00b7 '); }
function renderAcct(){ const c=$('acct-chip'), L=S.license; if(!c) return; const t=acctText(L);
  c.hidden=!t; $('acct-chip-text').textContent=t; c.title=t?t+' \u00b7 '+acctSummary(L)+' \u00b7 open your account':'';
  if(!t) return;
  $('lic-chip').hidden=true; // the account chip carries the same key, plan and time left
  c.classList.toggle('ok',!!L.licensed); c.classList.toggle('ended',!L.licensed); }

/* ---------- Activate panel ---------- */
let pending=false, waiting=false;
/* t3fixes 10a (Jay, Dec 17 2026): once a key is typed or pasted, act-msg shows only the latest attempt's answer
   (attemptMsg), never the saved key's old line ("This license key has expired...") next to the new key. */
let keyEdited=false, attemptMsg='';
function keyEdit(){ if(window.MM191) MM191.keyRow(); keyEdited=true; attemptMsg=''; refusalLine=''; renderActivate(); gateOnce(S.license); }
/* Batch 1 A2 (TI-062/TI-041): the first export the host blocks (license_required / signup_required) opens ONE plain
   screen with Sign up free and Get a pass. From then on Export re-opens that screen and does not call the host again
   (no automatic re-attempt, one telemetry event per user action) until a key is activated or the sign-up is done. */
let gateBlock=null, gateResume=false;
const GATE_URL_FALLBACK='https://streamproofed.com/modmaker?utm_source=app&utm_medium=gate#pricing';
function gateUrl(L){ return (L&&L.gateUrl)||GATE_URL_FALLBACK; }
function signedUp(L){ return !!(L&&L.account&&L.account.signedUp); }
function renderGateBlock(L){ const box=$('act-gate'); if(!box) return; const on=!!(gateBlock&&!(L&&L.licensed)); box.hidden=!on; if(!on) return;
  const su=$('btn-gate-signup'); const claim=signedUp(L)&&canClaim(L); if(su){ su.hidden=signedUp(L)&&!claim; su.textContent=claim?'Start free trial':'Sign up free'; }
  const trial=trialCopy(L);
  $('act-gate-line').textContent=trial?trial:(signedUp(L)?'Exporting needs the free trial, a pass or a key. Free trial: 2 hours of exporting.'+trialClock()+' Preview and editing stay free.'
    :'Exporting needs a free account or a pass. Sign up free to start your 2-hour trial, or get a pass. Preview and editing stay free.');
  gateOnce(L);
  if(!signedUp(L)) $('act-title').textContent='Sign up free or get a pass to export'; }
/* 1.9.1: after the free 2 hours the line under the headline says it and the cards below sell every plan. So the sentence stands here only when the
   headline says something else, "Get a pass" only when no card has a Buy button, and with nothing left in it the block goes away. */
function gateOnce(L){ const box=$('act-gate'); if(!box||box.hidden) return; const trial=trialCopy(L), line=$('act-gate-line'), pass=$('btn-gate-pass');
  line.hidden=!!trial&&$('act-sub').textContent===trial; pass.hidden=!!trial&&plansOf(L).some(p=>p.url); box.hidden=line.hidden&&pass.hidden&&$('btn-gate-signup').hidden; }
/* 1.9.0: the free trial can still be started: the same rule as the line under Build (trial-note.js). */
function canClaim(L){ const s=L&&MM.trialNote&&MM.trialNote.status?MM.trialNote.status(L):null; return !!(s&&s.act==='start'); }
function gateFree(){ if(signedUp(S.license)&&canClaim(S.license)) claimHere(); else gateSignupFree(); }
function gatePass(){ const u=gateUrl(S.license); if(MM.bridge&&MM.bridge.openExternal) Promise.resolve(MM.bridge.openExternal(u)).catch(()=>{}); }
function gateSignupFree(){ gateResume=true; closeActivate(); openGate(true); gateStep('signup'); }
function gateCleared(){ gateBlock=null; }
/* An active key that the Worker refuses with signup_required still has a good key. Ask for the
   account, and do not show the key field again. Missing, unknown and expired keys keep that field. */
function keyActive(L){ return !!(L&&L.licensed&&(L.state==='active'||L.state==='offline')); }
function accountHold(L){ return !!(gateBlock&&gateBlock.code==='signup_required'&&keyActive(L)); }
function hoursLeftPhrase(iso){ if(!iso) return ''; const ms=new Date(iso)-Date.now(); if(!(ms>0)) return '';
  const h=Math.floor(ms/3600e3); if(h>=1) return h===1?'1 hour left':h+' hours left';
  const m=Math.max(1,Math.round(ms/60e3)); return m===1?'1 minute left':m+' minutes left'; }
function accountPromptCopy(L){ const bit=hoursLeftPhrase(L&&L.expiresAt);
  return bit?'Your key is active ('+bit+'). Sign in or create a free account to export.'
    :'Your key is active. Sign in or create a free account to export.'; }
function renderAccountHold(L){ const on=accountHold(L); const box=$('act-account'); if(box) box.hidden=!on;
  const row=$('act-key-row'); if(row) row.hidden=!!on; const note=$('act-key-note'); if(note) note.hidden=!!on;
  const plans=$('act-plans'); if(plans) plans.hidden=!!on; const refund=$('act-refund'); if(refund) refund.hidden=!!on;
  if(!on) return;
  const gate=$('act-gate'); if(gate) gate.hidden=true; const form=$('act-signin'); if(form) form.hidden=true;
  const btns=$('act-account-btns'); if(btns) btns.hidden=false;
  const sign=$('btn-acct-signin'); if(sign){ sign.hidden=false; sign.textContent='Sign in'; }
  const up=$('btn-acct-signup'); if(up){ up.hidden=false; up.textContent='Sign up'; }
  const line=accountPromptCopy(L); $('act-title').textContent='Your key is active'; $('act-sub').textContent=line;
  const shown=$('act-account-line'); if(shown) shown.textContent=line; }
function openAccountSignIn(){ const form=$('act-signin'); if(form) form.hidden=false;
  const btns=$('act-account-btns'); if(btns) btns.hidden=true; lineMsg('act-signin-msg','');
  setTimeout(()=>{ const e=$('act-signin-email'); if(e&&e.focus) e.focus(); },30); }
function closeAccountSignIn(){ const form=$('act-signin'); if(form) form.hidden=true;
  const btns=$('act-account-btns'); if(btns) btns.hidden=false;
  ['act-signin-email','act-signin-pw'].forEach(id=>{ const i=$(id); if(i) i.value=''; }); }
const REFUND_FALLBACK='No refunds once your key is activated.'; // ONLY when the host sends no refundLine (host config lemon.refundLine wins)
function refundOf(L,D){ return (D&&D.refundLine)||(L&&L.refundLine)||(L&&L.dayPass&&L.dayPass.refundLine)||REFUND_FALLBACK; }
function dayPassOf(L){ return (L&&L.dayPass)||null; } // licensing-contract: Day Pass wording comes ONLY from license.dayPass {label, freeLine, url}
// 1.24.0: every plan card (Day Pass included) renders from the host's license.plans = lemon.plans [{id,label,price,period,tag?,checkoutUrl}].
// The kit holds no prices, plan names or tags. Older hosts: buyUrl/kind are read as checkoutUrl/period, and a Day Pass sent only as license.dayPass.label is still shown.
function card(p,refund){ const id=p.id;
  return `<div class="plan${p.tag?' tagged':''}" data-plan="${esc(id)}">${p.tag?`<div class="pl-tag" id="plan-tag-${esc(id)}">${esc(p.tag)}</div>`:''}<div class="pl-l">${esc(p.label||'')}</div><div class="pl-p">${esc(p.price||'')}${p.period?`<small>(${esc(p.period)})</small>`:''}</div>
    ${p.blurb?`<div class="pl-b">${esc(p.blurb)}</div>`:''}${refund?`<div class="pl-r" id="${esc(id)}-refund">${esc(refund)}</div>`:''}${p.url?`<button class="btn sm" data-buy="${esc(id)}">Buy</button>`:''}</div>`; }
function plansOf(L){ const D=dayPassOf(L);
  const P=((L&&L.plans)||[]).filter(p=>p&&p.id).map(p=>({id:p.id==='trial'?'daypass':p.id,label:p.label,price:p.price,period:p.period||p.kind,tag:p.tag,url:p.checkoutUrl||p.buyUrl,blurb:p.blurb,example:!!(p.example||p.pending)}));
  if(!P.some(p=>p.id==='daypass')&&D&&D.label&&D.offered!==false){ const m=/^(.*?)\s+(\$[\d.,]+)\s*\((.*)\)\s*$/.exec(D.label); // legacy host: display split only; the words are the host's
    P.unshift(m?{id:'daypass',label:m[1],price:m[2],period:m[3],url:D.buyUrl||D.checkoutUrl}:{id:'daypass',label:D.label,url:D.buyUrl||D.checkoutUrl}); }
  return P; } // 1.7.3 (Jay, Dec 13 2026 3:18 PM PT): the Day Pass card is on sale here again, so four Buy cards: Day Pass, Weekly, Monthly, Lifetime. dayPass.offered:false (price set 2026-12-26) = not on sale, no card
function planCards(L){ const P=plansOf(L);
  $('act-plans').innerHTML=P.map(p=>card(p,null)).join(''); // 1.7.3: the Day Pass card looks like the other three; the refund line is said once for every plan by #act-refund (a second copy inside the card made the four-card dialog too tall at 150 %)
  $('act-plans').style.setProperty('--plan-cols',String(Math.max(1,Math.min(P.length,4))));
  const ex=P.some(p=>p.example); $('act-price-note').hidden=!(ex&&L&&L.priceNote); $('act-price-note').textContent=(L&&L.priceNote)||''; }
function stateMsg(L){ if(!L) return ''; if(L.state==='none') return ''; if(L.licensed) return ''; return L.message||''; }
function passEnded(L){ return !!(L&&L.activationPass&&(L.state==='expired'||L.activationUsed)); }
/* An ended pass sends only a signed-out person straight to the Activate screen. A signed-in account always gets the account
   panel (Discord, key, plan, when it ended); its Activate button is the way to renew or extend. */
const passGate=L=>passEnded(L)&&!acctSignedIn(L);
function renderPassEnded(L){ const box=$('act-pass-ended'); if(!box) return;
  const on=passEnded(L); box.hidden=!on; if(!on) return;
  const used=!!(L.activationUsed||/already been used/.test(L.message||''));
  const endedTitle=used
    ? ((/already been used/.test(L.message||'')&&L.message)||'This day pass has already been used.')
    : ((/has ended/.test(L.message||'')&&L.message)||'This day pass has ended');
  $('act-pass-ended-title').hidden=true;
  $('act-pass-ended-body').hidden=true;
  $('act-pass-ended-title').textContent=endedTitle;
  $('act-pass-ended-body').textContent='The '+(L.activationHours||24)+' hours started when this key was activated.';
  const url=(L.expiredUrl)||'https://streamproofed.com/modmaker';
  const a=$('act-pass-ended-link'); a.href=url; a.dataset.url=url; }
/* A purchase made in the app: license.checkout = {state: waiting | later | ready | failed, plan, message?}, only while there is one. */
let readyTold=false;
const buyLabel=(L,C)=>{ const p=plansOf(L||{}).find(x=>x.id===C.plan); return (p&&p.label)||'new'; };
function renderBuy(L){ const box=$('act-buy'), C=L&&L.checkout; if(!box) return; box.hidden=!C; $('btn-act-use').disabled=false; if(!C) return;
  const n=buyLabel(L,C), mail='The key is also in your receipt email.';
  const [t,s]={ waiting:['Waiting for your purchase…','Finish paying in your browser. Your '+n+' key turns on here by itself. '+mail],
    later:['If you paid, your '+n+' key turns on here by itself.','It can take a few minutes. You can also paste the key from your receipt email.'],
    ready:['Your '+n+' key is ready.','This PC still has paid time on its current key. The new key starts when you use it.'],
    failed:['Your '+n+' key could not be turned on.',String(C.message||'').trim()+' '+mail] }[C.state]||['',''];
  $('act-buy-t').textContent=t; $('act-buy-s').textContent=s.trim(); $('act-buy-spin').hidden=C.state!=='waiting'; $('btn-act-use').hidden=C.state!=='ready'; }
function useBought(){ const b=$('btn-act-use'); if(b.disabled) return; b.disabled=true;
  Promise.resolve().then(()=>MM.bridge.useCheckoutKey()).then(r=>{ if(r&&r.ok===false){ b.disabled=false; lineMsg('act-msg',r.error); } }).catch(e=>{ b.disabled=false; lineMsg('act-msg',MM.friendly(e)); }); }
function renderActivate(){ const L=S.license; renderBuy(L);
  planCards(L); renderPassEnded(L); const m=passEnded(L)?'':(keyEdited?attemptMsg:stateMsg(L)); lineMsg('act-msg',m); $('act-refund').textContent=refundOf(L); /* separate from act-msg (which stays hidden on a fresh screen) */ $('btn-act-recheck').hidden=!(L&&L.state==='offline_expired');
  const free=!!(L&&!L.licensed&&!gateBlock&&canClaim(L)); $('btn-act-trial').textContent='Start free trial'; $('btn-act-trial').hidden=!free; $('act-dot-trial').hidden=!free;
  if(passEnded(L)){
    const used=!!(L.activationUsed||/already been used/.test(L.message||''));
    $('act-title').textContent=used
      ? ((/already been used/.test(L.message||'')&&L.message)||'This day pass has already been used.')
      : ((/has ended/.test(L.message||'')&&L.message)||'This day pass has ended');
    $('act-sub').textContent=used?'':'The '+(L.activationHours||24)+' hours started when this key was activated.';
  } else {
    $('act-title').textContent=L&&['expired','revoked','offline_expired'].includes(L.state)?(L.state==='offline_expired'?'Re-check your licence':'Activate ModMaker Pro to export'):'Activate ModMaker Pro to export';
    const trial=trialCopy(L);
    $('act-sub').textContent=refusalLine||(trial?trial:(!(L&&L.licensed)&&!(L&&L.keyHint)?'Preview and editing stay free. Free trial: 2 hours of exporting.'+trialClock():'Preview and editing stay free. Exporting a pack needs a key.'));
  } }
function openActivate(fromExport){ if(window.MM191){ MM191.keyRow(); pasteButton(); } pending=!!fromExport; keyEdited=false; attemptMsg=''; if(!keepRefusal) refusalLine=''; keepRefusal=false; closePop(); const claim=$('dlg-claim'); if(claim) claim.hidden=true; renderActivate(); renderGateBlock(S.license); renderAccountHold(S.license); $('lic-scrim').hidden=false; $('dlg-activate').hidden=false;
  if(accountHold(S.license)) return; // the key is already active: do not focus, or show, the key field
  setTimeout(()=>{ const k=$('act-key'); if(k&&k.focus) k.focus(); },30); }
function closeActivate(){ if(testerRequired) return; $('lic-scrim').hidden=true; $('dlg-activate').hidden=true; pending=false; setWaiting(false); }
function setWaiting(on){ if(on) hadBefore=S.license; waiting=on; const b=$('btn-act-activate'); b.disabled=on; b.innerHTML=on?'<span class="spin"></span>Checking…':'Activate'; }
/* 1.8.9: the host tidies the text and checks its shape, so what was typed is sent as it is. A refusal keeps the text,
   selects it and keeps the focus: the next paste or key press replaces it. */
function keyFail(text){ setWaiting(false); attemptMsg=text; lineMsg('act-msg',text); const k=$('act-key'); if(k&&k.focus) k.focus(); if(k&&k.select) k.select(); }
function sendKey(key){ const br=MM.bridge, d=$('dlg-activate'), shop=!!(d&&d.classList&&d.classList.contains('rs-shopmode'));
  return typeof br.activateLicenseFrom==='function'?br.activateLicenseFrom(key,shop?'shop':'activate'):br.activateLicense(key); }
/* 1.9.1 app191.keyBox (app-191.js): Paste, which of two keys, and what to do with a key that is on another PC */
function pasteButton(){ const row=$('act-key-row'); if(!MM191.on('keyBox')||!row||$('btn-act-paste')) return;
  const b=document.createElement('button'); b.type='button'; b.className='btn sm'; b.id='btn-act-paste'; b.textContent='Paste'; $('btn-act-activate').before(b);
  b.addEventListener('click',()=>{ Promise.resolve().then(()=>MM.bridge.pasteKey()).then(r=>{ const k=$('act-key'); if(r&&r.text) k.value=r.text; keyEdit(); if(!(r&&r.text)) lineMsg('act-msg',attemptMsg='Nothing to paste. Copy your key first.'); k.focus(); }).catch(()=>{}); }); }
function pickKey(i){ const text=$('act-key').value; keyEdited=true; attemptMsg=''; setWaiting(true); lineMsg('act-msg','');
  Promise.resolve().then(()=>MM.bridge.activateLicensePick(text,'activate',i)).then(r=>{ if(r&&r.ok===false) keyFail(r.error); }).catch(e=>keyFail(MM.friendly(e))); }
const keyActs={ move(){ keyEdited=true; attemptMsg=''; setWaiting(true); lineMsg('act-msg',''); Promise.resolve().then(()=>MM.bridge.moveKeyHere()).then(r=>{ if(r&&r.ok===false) keyFail(r.error); }).catch(e=>keyFail(MM.friendly(e))); },
  trial(){ closeActivate(); if(MM.claimFree&&MM.claimFree.start) MM.claimFree.start(); else openClaim(); } };
async function activate(){ if(waiting) return; if(window.MM191) MM191.keyRow(); const key=$('act-key').value.trim(); if(!key){ if(window.MM191&&MM191.on('keyBox')) Promise.resolve(sendKey('')).catch(()=>{}); lineMsg('act-msg','Paste your key first.'); $('act-key').focus(); return; }
  keyEdited=true; attemptMsg=''; setWaiting(true); lineMsg('act-msg','');
  try{ const r=await sendKey(key); if(r&&r.ok===false) keyFail(r.error||'That key could not be checked.'); }
  catch(e){ keyFail(MM.friendly(e)); if(window.MM191) MM191.keyChoices(e&&e.data,pickKey); } }
const TESTER_LINE='So we can contact you about bugs in this test build.';
const REGISTER_COPY='Register this pass: Name / Email. We use this to contact you about bugs and updates.';
const REGISTER_KEY_COPY='Register this key: Name / Email. We use this to contact you about bugs and updates.';
const testerEmailOk=s=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s||'').trim());
const passEmailOk=s=>{ const e=String(s||'').trim(); return e.length<=120&&/^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]{1,63}(\.[A-Za-z0-9-]{1,63})*\.[A-Za-z]{2,24}$/.test(e); };
const testerNameOk=s=>/^[\p{L}\p{M}\p{N} .,'_-]{2,60}$/u.test(String(s||'').trim().replace(/\s+/g,' '));
const PASS_NAME_ERROR="Enter your name (2-60 letters, numbers, spaces or . , ' _ -).";
const PW_NOTE='Creates your StreamProofed account. At least 8 characters.';
const PW_ERROR='Use a password of 8 to 128 characters.', PW_MISMATCH="The two passwords don't match.";
let accountBusy=false;
function submitAccountSignIn(){
  if(accountBusy) return;
  const email=($('act-signin-email').value||'').trim(), pw=$('act-signin-pw').value||'';
  if(!passEmailOk(email)){ lineMsg('act-signin-msg','Enter a valid email.'); $('act-signin-email').focus(); return; }
  if(pw.length<8||pw.length>128){ lineMsg('act-signin-msg',PW_ERROR); $('act-signin-pw').focus(); return; }
  const br=MM.bridge;
  if(!br||typeof br.signIn!=='function'){ lineMsg('act-signin-msg','Sign-in needs the latest ModMaker. Use Sign up.'); return; }
  accountBusy=true; const btn=$('btn-acct-signin-go'); if(btn){ btn.disabled=true; btn.textContent='Signing in…'; }
  const done=()=>{ accountBusy=false; if(btn){ btn.disabled=false; btn.textContent='Sign in'; } };
  Promise.resolve().then(()=>br.signIn({email:email, password:pw})).then(r=>{
    done();
    if(!r||r.ok===false){ const code=r&&r.code;
      lineMsg('act-signin-msg', code==='unknown_account'?'No account with that email. Use Sign up.':((r&&(r.error||r.message))||'Connect to the internet to sign in.'));
      return; }
    if(r.license){ S.license=r.license; renderChip(); }
    const resume=gateResume||pending; gateCleared(); closeActivate(); toast(r.message||'Signed in.','ok',2600);
    if(resume&&MM.doExport) setTimeout(()=>MM.doExport(),60);
  }).catch(e=>{ done(); const r=e&&e.data?e.data:e; lineMsg('act-signin-msg',(r&&(r.error||r.message))||'Connect to the internet to sign in.'); });
}
const PW_TITLE='Add a password to your account', PW_LINE='Your sign-up on this PC is from an older version. Add a password once to create your StreamProofed account.';
const DISCORD_URL='https://streamproofed.com/discord';
function ensureTester(){
  if($('dlg-tester')) return;
  const d=document.createElement('div');
  d.className='pop dlg'; d.id='dlg-tester'; d.hidden=true; d.setAttribute('role','dialog'); d.setAttribute('aria-modal','true'); d.setAttribute('aria-labelledby','tester-title');
  d.innerHTML='<button type="button" class="ib icon dlg-x" id="btn-tester-x" aria-label="Skip">\u00d7</button>'
    +'<div class="act-h"><span class="act-i"><i data-ic="key" data-s="20"></i></span><div><div class="act-t" id="tester-title">One optional note</div>'
    +'<div class="act-s" id="tester-line">'+TESTER_LINE+'</div></div></div>'
    +'<label>Name<input class="cw-in" id="tester-name" maxlength="80" autocomplete="name" spellcheck="false"></label>'
    +'<label>Email<input class="cw-in" id="tester-email" maxlength="120" autocomplete="email" inputmode="email" spellcheck="false"></label>'
    +'<label id="tester-pw-row">Password<input class="cw-in" id="tester-pw" type="password" maxlength="128" autocomplete="new-password"></label>'
    +'<label id="tester-pw2-row">Confirm password<input class="cw-in" id="tester-pw2" type="password" maxlength="128" autocomplete="new-password"></label>'
    +'<div class="act-s pw-note" id="tester-pw-note">'+PW_NOTE+'</div>'
    +'<div class="msg" id="tester-msg" role="status" hidden><span id="tester-msg-text"></span></div>'
    +'<div class="inst-btns"><button type="button" class="btn sm" id="btn-tester-skip">Skip</button><span class="sp"></span>'
    +'<button type="button" class="btn sm primary" id="btn-tester-send">Send</button></div>';
  document.body.appendChild(d); if(MM.injectIcons) MM.injectIcons(d);
}
let testerOpen=false, testerDone=null, testerRequired=false, testerMode='note', discordOpen=false, discordSeen=false, discordNext=null;
function testerScrim(on){ const s=$('lic-scrim'); if(!s) return; if(on) s.hidden=false; else if($('dlg-activate').hidden) s.hidden=true; }
function clearPw(){ ['tester-pw','tester-pw2'].forEach(id=>{ const i=$(id); if(i) i.value=''; }); }
function showPw(on){ ['tester-pw-row','tester-pw2-row','tester-pw-note'].forEach(id=>{ const r=$(id); if(r) r.hidden=!on; }); }
function closeTester(){ const d=$('dlg-tester'); if(d) d.hidden=true; clearPw(); testerOpen=false; testerRequired=false; testerMode='note'; const x=$('btn-act-close'); if(x) x.hidden=false; testerScrim(false); const go=testerDone; testerDone=null; if(go) go(); }
/* Before the sign-up form: "Join our Discord" (help, updates and bug reports). Skip allowed. */
/* Discord linking is browser OAuth (discordSignIn). Browser OAuth only — never a typed snowflake field. */
function discordLinkFields(prefix){
  return '<div class="act-s">Link Discord in your browser. Open Discord in your browser to link.</div>'
    +'<div class="msg" id="'+prefix+'-discord-msg" role="status" hidden><span id="'+prefix+'-discord-msg-text"></span></div>'
    +'<div class="inst-btns"><button type="button" class="btn sm" id="btn-'+prefix+'-discord-link">Link Discord</button></div>'; }
function submitDiscord(prefix){
  const br=MM.bridge;
  if(!br||typeof br.discordSignIn!=='function'){
    if(window.MMAccount&&MMAccount.open){ openAccountScreen(prefix==='lp'?'account-unlinked':'signin'); return; }
    lineMsg(prefix+'-discord-msg','Discord linking is not available.'); return;
  }
  lineMsg(prefix+'-discord-msg','Waiting for Discord in your browser…');
  const prev=br.onDiscordSignIn;
  const finish=r=>{
    if(typeof prev==='function') try{ prev(r); }catch(e){}
    br.onDiscordSignIn=prev;
    if(!r||r.ok===false){
      if(r&&r.linkOffer&&window.MMAccount&&MMAccount.open){ closePop(); MMAccount.open('account-unlinked', {linkToken:r.linkToken||'', linkOffer:r.message||'Link your existing StreamProofed account'}); return; }
      lineMsg(prefix+'-discord-msg',(r&&(r.error||r.message))||"Discord sign-in didn't finish. Try again."); return;
    }
    if(r.license){ S.license=r.license; renderChip(); }
    else if(r.account&&S.license){ S.license=Object.assign({},S.license,{account:Object.assign({},S.license.account||{},r.account)}); renderChip(); }
    lineMsg(prefix+'-discord-msg','');
    toast('Discord linked.','ok',2200);
    if(!$('pop-license').hidden) renderPop();
    if(r.needsEmail&&window.MMAccount&&MMAccount.open){ closePop(); MMAccount.open('add-email'); }
  };
  br.onDiscordSignIn=finish;
  Promise.resolve().then(()=>br.discordSignIn({mode:'link'})).then(r=>{
    if(r&&r.ok===false) finish(r);
  }).catch(e=>{ finish(e&&e.data?e.data:e); });
}
function ensureDiscord(){
  if($('dlg-discord')) return;
  const d=document.createElement('div');
  d.className='pop dlg'; d.id='dlg-discord'; d.hidden=true; d.setAttribute('role','dialog'); d.setAttribute('aria-modal','true'); d.setAttribute('aria-labelledby','discord-title');
  d.innerHTML='<div class="act-h"><span class="act-i"><i data-ic="user" data-s="20"></i></span><div><div class="act-t" id="discord-title">Link your Discord</div>'
    +'<div class="act-s" id="discord-line">Support, app help and the design community all happen in our Discord.</div></div></div>'
    +discordLinkFields('dlg')
    +'<div class="inst-btns"><button type="button" class="btn sm" id="btn-discord-skip">Skip</button><span class="sp"></span>'
    +'<button type="button" class="btn sm primary" id="btn-discord-join">Join Discord</button></div>';
  document.body.appendChild(d); if(MM.injectIcons) MM.injectIcons(d);
  d.addEventListener('click',e=>{ const id=e.target&&e.target.id;
    if(id==='btn-discord-join'&&MM.track) MM.track('onboard.step',{stage:'discord_clicked'});
    if(id==='btn-discord-join'){ const L=S.license||{}; const u=L.discordUrl||DISCORD_URL; if(MM.bridge&&MM.bridge.openExternal) Promise.resolve(MM.bridge.openExternal(u)).catch(()=>{}); discordDone(); }
    if(id==='btn-discord-skip'){ if(MM.track) MM.track('onboard.step',{stage:'discord_skipped'}); discordDone(); }
    if(id==='btn-dlg-discord-link') submitDiscord('dlg'); });
}
function openDiscord(next){ ensureDiscord(); discordOpen=true; discordSeen=true; discordNext=next; $('dlg-discord').hidden=false; testerScrim(true);
  if(MM.track) MM.track('onboard.step',{stage:'discord_shown'}); }
function discordDone(){ const d=$('dlg-discord'); if(d) d.hidden=true; discordOpen=false; const go=discordNext; discordNext=null; if(go) go(); }
function openPasswordPrompt(){
  const L=S.license||{}, A=L.account||{};
  if(testerOpen||discordOpen||!A.needsPassword||L.needsRegistration) return;
  ensureTester(); testerOpen=true; testerRequired=false; testerMode='password'; testerDone=null; lineMsg('tester-msg','');
  $('tester-name').value=A.name||''; $('tester-email').value=A.email||''; $('tester-name').maxLength=60; clearPw(); showPw(true);
  $('tester-title').textContent=PW_TITLE; $('tester-line').textContent=PW_LINE;
  $('btn-tester-skip').hidden=false; $('btn-tester-skip').textContent='Later'; $('btn-tester-x').hidden=false;
  $('btn-tester-send').textContent='Save';
  $('dlg-tester').hidden=false; testerScrim(true);
  setTimeout(()=>{ const n=$(A.name&&A.email?'tester-pw':'tester-name'); if(n) n.focus(); },30);
}
/* ---------- first launch (1.2.0): "Join our Discord", then the required sign-up. Every user, key or not.
   Until submitSignup succeeds the rest of the window is inert (title bar excepted) and the host refuses exports. ---------- */
let gateOn=false, gateBusy=false;
const GATE_LINE='Sign up once to use ModMaker. We use your email to contact you about bugs and updates.';
function lockApp(on){ const app=$('app'); if(app&&app.children) [...app.children].forEach(c=>{ if(c.id!=='titlebar') c.inert=!!on; });
  if(document.body&&document.body.classList) document.body.classList.toggle('onboarding',!!on); }
function ensureGate(){
  if($('onboard-gate')) return;
  const g=document.createElement('div'); g.id='onboard-gate'; g.className='onboard'; g.hidden=true;
  g.innerHTML='<div class="pop dlg ob-card" id="ob-discord" role="dialog" aria-modal="true" aria-labelledby="ob-discord-title">'
    +'<div class="act-h"><span class="act-i"><i data-ic="user" data-s="20"></i></span><div><div class="act-t" id="ob-discord-title">Link your Discord</div>'
    +'<div class="act-s">Support, app help and the design community all happen in our Discord.</div></div></div>'
    +discordLinkFields('ob')
    +'<div class="inst-btns"><button type="button" class="btn sm" id="btn-ob-continue">Continue</button><span class="sp"></span>'
    +'<button type="button" class="btn sm primary" id="btn-ob-join">Join Discord</button></div></div>'
    +'<div class="pop dlg ob-card" id="ob-signup" role="dialog" aria-modal="true" aria-labelledby="ob-signup-title" hidden>'
    +'<div class="act-h"><span class="act-i"><i data-ic="key" data-s="20"></i></span><div><div class="act-t" id="ob-signup-title">Create your StreamProofed account</div>'
    +'<div class="act-s">'+GATE_LINE+'</div></div></div>'
    +'<label>Name<input class="cw-in" id="ob-name" maxlength="60" autocomplete="name" spellcheck="false"></label>'
    +'<label>Email<input class="cw-in" id="ob-email" maxlength="120" autocomplete="email" inputmode="email" spellcheck="false"></label>'
    +'<label>Password<input class="cw-in" id="ob-pw" type="password" maxlength="128" autocomplete="new-password"></label>'
    +'<label>Confirm password<input class="cw-in" id="ob-pw2" type="password" maxlength="128" autocomplete="new-password"></label>'
    +'<div class="act-s pw-note">At least 8 characters.</div>'
    +'<div class="msg" id="ob-msg" role="status" hidden><span id="ob-msg-text"></span></div>'
    +'<div class="inst-btns"><button type="button" class="btn sm" id="btn-ob-continue-free" hidden>Continue for now</button><button type="button" class="btn sm" id="btn-ob-notnow" hidden>Not now</button><span class="sp"></span>'
    +'<button type="button" class="btn sm primary" id="btn-ob-signup">Create account</button></div></div>';
  document.body.appendChild(g); if(MM.injectIcons) MM.injectIcons(g);
  g.addEventListener('click',e=>{ const id=e.target&&e.target.id;
    if(id==='btn-ob-join'){ const u=(S.onboarding&&S.onboarding.discordUrl)||(S.license&&S.license.discordUrl)||DISCORD_URL; if(MM.bridge&&MM.bridge.openExternal) Promise.resolve(MM.bridge.openExternal(u)).catch(()=>{}); gateStep('signup'); }
    if(id==='btn-ob-discord-link') submitDiscord('ob');
    if(id==='btn-ob-continue') gateStep('signup');
    if(id==='btn-ob-signup') gateSignup();
    if(id==='btn-ob-continue-free') continueFree();
    if(id==='btn-ob-notnow') closeGate(); });
  g.addEventListener('keydown',e=>{ if(e.key==='Enter'&&/^ob-/.test((e.target&&e.target.id)||'')) gateSignup(); });
}
function gateStep(step){ $('ob-discord').hidden=step!=='discord'; $('ob-signup').hidden=step!=='signup'; discordSeen=true;
  setTimeout(()=>{ const f=$(step==='signup'?'ob-name':'btn-ob-join'); if(f&&f.focus) f.focus(); },30); }
function openGate(fromExport){ ensureGate(); gateOn=true; closePop(); lockApp(true);
  if(window.MMAccount&&MMAccount.takeGate){ MMAccount.takeGate(); const g=$('onboard-gate'); if(g) g.hidden=true; return; }
  const nn=$('btn-ob-notnow'); if(nn) nn.hidden=!fromExport;
  const tb=$('titlebar'), top=tb&&tb.getBoundingClientRect?tb.getBoundingClientRect().bottom:0;
  const g=$('onboard-gate'); g.style.setProperty('--ob-top',(top||0)+'px'); g.hidden=false; lineMsg('ob-msg',''); gateStep('discord'); }
function closeGate(){ gateOn=false; gateResume=false; lockApp(false); const g=$('onboard-gate'); if(g) g.hidden=true; if(window.MMAccount&&MMAccount.close) MMAccount.close(); ['ob-pw','ob-pw2'].forEach(id=>{ const i=$(id); if(i) i.value=''; }); }
function gateSignup(){
  if(gateBusy) return;
  const name=($('ob-name').value||'').trim(), email=($('ob-email').value||'').trim(), pw=$('ob-pw').value||'', pw2=$('ob-pw2').value||'';
  if(!testerNameOk(name)){ lineMsg('ob-msg',PASS_NAME_ERROR); $('ob-name').focus(); return; }
  if(!passEmailOk(email)){ lineMsg('ob-msg','Enter a valid email.'); $('ob-email').focus(); return; }
  if(pw.length<8||pw.length>128){ lineMsg('ob-msg',PW_ERROR); $('ob-pw').focus(); return; }
  if(pw!==pw2){ lineMsg('ob-msg',PW_MISMATCH); $('ob-pw2').focus(); return; }
  const btn=$('btn-ob-signup'); gateBusy=true; btn.disabled=true; btn.textContent='Creating account…';
  const go=$('btn-ob-continue-free'); if(go) go.hidden=true;
  const done=()=>{ gateBusy=false; btn.disabled=false; btn.textContent='Create account'; };
  const fail=r=>{ lineMsg('ob-msg',(r&&(r.error||r.message))||'Connect to the internet to finish sign-up.'); if(r&&/password/.test(r.code||'')) $('ob-pw').focus();
    if(go) go.hidden=!(r&&r.canContinue); };
  Promise.resolve().then(()=>MM.bridge.submitSignup({name:name, email:email, password:pw, confirm:pw2})).then(r=>{
    done();
    if(!r||r.ok===false){ fail(r); return; }
    if(r.license){ S.license=r.license; renderChip(); }
    S.onboarding=r.onboarding||{required:false};
    const resume=gateResume; gateCleared();
    closeGate(); toast(r.message||'Signed up.','ok',2600);
    if(resume&&MM.doExport) setTimeout(()=>MM.doExport(),60); // Batch 1 A2: the export the gate stopped, once
  }).catch(e=>{ done(); fail(e&&e.data?e.data:e); }); // Qt bridge: an answer with .error arrives as a rejection
}
function continueFree(){
  if(gateBusy) return;
  const name=($('ob-name').value||'').trim(), email=($('ob-email').value||'').trim();
  const br=MM.bridge; if(!br||typeof br.continueFreeSignup!=='function') return;
  gateBusy=true;
  Promise.resolve().then(()=>br.continueFreeSignup({name:name, email:email})).then(r=>{
    gateBusy=false;
    if(!r||r.ok===false){ lineMsg('ob-msg',(r&&(r.error||r.message))||'Check your name and email and try again.'); return; }
    if(r.license){ S.license=r.license; renderChip(); }
    S.onboarding=r.onboarding||{required:false};
    closeGate(); toast(r.message||'The account was not created.','ok',3200);
  }).catch(e=>{ gateBusy=false; const r=e&&e.data?e.data:e; lineMsg('ob-msg',(r&&(r.error||r.message))||'Check your name and email and try again.'); });
}
// Every key type signs up once per PC (host: needsRegistration). The host prefills Lemon's customer email (signupEmail);
// it sends none for the Creator Pass, whose orders carry the owner's email.
function openTester(onDone, required, email){
  if(testerOpen||discordOpen) return;
  if(required&&!discordSeen){ openDiscord(()=>openTester(onDone, required, email)); return; }
  ensureTester(); testerOpen=true; testerRequired=!!required; testerMode=testerRequired?'register':'note'; testerDone=onDone||null; lineMsg('tester-msg','');
  const L=S.license||{}, pass=L.activationPass!==false;
  clearPw(); showPw(testerRequired); $('btn-tester-skip').textContent='Skip';
  $('tester-name').value=''; $('tester-email').value=testerRequired?String(email!=null?email:(L.signupEmail||'')):'';
  $('tester-title').textContent=testerRequired?(pass?'Register this pass':'Register this key'):'One optional note';
  $('tester-line').textContent=testerRequired?(pass?REGISTER_COPY:REGISTER_KEY_COPY):TESTER_LINE;
  $('tester-name').maxLength=testerRequired?60:80;
  $('btn-tester-skip').hidden=!!testerRequired;
  $('btn-tester-x').hidden=!!testerRequired;
  const actX=$('btn-act-close'); if(actX) actX.hidden=!!testerRequired;
  $('btn-tester-send').textContent=testerRequired?'Register':'Send';
  $('dlg-tester').hidden=false; testerScrim(true);
  setTimeout(()=>{ const n=$('tester-name'); if(n) n.focus(); },30);
}
function afterActivate(cont){
  const go=()=>{ if(cont) setTimeout(()=>MM.doExport(),60); };
  const br=MM.bridge;
  if(!br||typeof br.testerProfileState!=='function'){ go(); return; }
  Promise.resolve().then(()=>br.testerProfileState()).then(st=>{
    if(st&&st.required){ openTester(go, true, st.signupEmail); return; }
    go(); // signed up on this PC already: nothing more to ask
  }).catch(()=>go());
}
function skipTester(){ if(testerRequired) return; const br=MM.bridge; const done=()=>closeTester();
  if(testerMode==='password'){ if(br&&typeof br.skipAccountPassword==='function') Promise.resolve(br.skipAccountPassword()).then(r=>{ if(r&&r.license){ S.license=r.license; renderChip(); } }).catch(()=>{}); done(); return; }
  if(!br||typeof br.skipTesterProfile!=='function'){ done(); return; }
  Promise.resolve().then(()=>br.skipTesterProfile()).then(r=>{
    if(r&&r.ok===false&&r.code==='required'){ lineMsg('tester-msg', r.error||REGISTER_COPY); return; }
    done();
  },done); }
let sending=false;
/* 1.9.1 "Happy to have you!" is for a key that is new on this PC. The same key put in again is answered plainly. A key that still asks for an
   account is celebrated once, when the account is made; the account form on its own never is. */
let hadBefore=null, regNew=false;
const freshKey=(before,L)=>!(before&&before.licensed&&L&&L.keyHint&&before.keyHint===L.keyHint&&before.plan===L.plan);
const planName=L=>(isDay(L)?DAYNAME:shortLabel(L&&L.planLabel))||'';                       // as the chip in the header calls it
const activeLine=L=>{ const n=planName(L); return n?'Your '+n+(/\b(pass|trial|key|plan)$/i.test(n)?'':' plan')+' is active.':'Your key is active.'; };
const hail=()=>'Happy to have you! '+activeLine(S.license);
/* on a card of its own; with an export waiting for this key, or another window open, in the toast. busy: do not open a card */
const cheer=(ms,busy)=>{ if(!busy&&window.MMDiscordGate&&MMDiscordGate.showKey&&MMDiscordGate.showKey(activeLine(S.license),planName(S.license))) return; toast(hail(),'ok',ms); if(window.MMCelebrate) MMCelebrate.keyActivated(); };
function sendTester(){
  if(sending) return;
  const name=($('tester-name').value||'').trim(), email=($('tester-email').value||'').trim();
  const pwMode=testerMode==='password', strict=testerRequired||pwMode;
  const emailErr=strict?'Enter a valid email.':'Enter a valid email, or press Skip.';
  if(strict&&!testerNameOk(name)){ lineMsg('tester-msg',PASS_NAME_ERROR); $('tester-name').focus(); return; }
  if(!(strict?passEmailOk(email):testerEmailOk(email))){ lineMsg('tester-msg', emailErr); $('tester-email').focus(); return; }
  const info={name:name, email:email};
  if(strict){ const pw=$('tester-pw').value||'', pw2=$('tester-pw2').value||'';
    if(pw.length<8||pw.length>128){ lineMsg('tester-msg',PW_ERROR); $('tester-pw').focus(); return; }
    if(pw!==pw2){ lineMsg('tester-msg',PW_MISMATCH); $('tester-pw2').focus(); return; }
    info.password=pw; info.confirm=pw2; }
  const br=MM.bridge;
  const required=testerRequired;
  const cont=pending;
  const btn=$('btn-tester-send'), label=btn.textContent; sending=true; btn.disabled=true; btn.textContent=pwMode?'Saving…':(required?'Registering…':label);
  const done=()=>{ sending=false; btn.disabled=false; btn.textContent=label; };
  const fail=r=>{ lineMsg('tester-msg', (r&&(r.error||r.message))||emailErr); if(r&&/password/.test(r.code||'')) $('tester-pw').focus(); };
  Promise.resolve().then(()=>pwMode?br.submitAccountPassword(info):br.submitTesterProfile(info)).then(r=>{
    done();
    if(r&&r.ok===false){ fail(r); return; }
    if(r&&r.license){ S.license=r.license; renderChip(); }
    closeTester();
    if(pwMode){ toast((r&&r.message)||'Account saved.','ok',2600); return; }
    if(required){ closeActivate(); $('act-key').value=''; const fresh=regNew; regNew=false; if(fresh) cheer(2600,cont); else toast((r&&r.message)||'Activated.','ok',2600); if(cont) setTimeout(()=>MM.doExport(),60); }
  }).catch(e=>{ done(); fail(e&&e.data?e.data:e); }); // Qt bridge: an answer with .error arrives as a rejection
}
function onLicense(L){ if(!L) return; const wasOpen=!$('dlg-activate').hidden, action='ok' in L, had=waiting?hadBefore:S.license;
  S.license=L; if(L.licensed||L.trialActive) gateCleared(); /* 1.9.0: a trial that runs lets them export, so the licence screen is not in the way any more */ renderChip(); if(MM.trialNote) MM.trialNote.render(); if(window.MMStepper) MMStepper.render(); if(!$('pop-license').hidden) renderPop();
  if(wasOpen){ const asked=waiting; if(action&&keyEdited) attemptMsg=String(L.message||''); if(action) setWaiting(false); /* 1.8.9: only the answer ends "Checking", not a refresh that came between */ renderActivate(); renderGateBlock(L);
    if(action&&L.ok&&L.needsRegistration){ regNew=freshKey(had,L); openTester(null, true); }
    else if(testerRequired&&testerOpen){ /* the register form closes itself once the pass unlocks */ }
    else if(L.licensed&&action&&L.ok){ const cont=pending; closeActivate(); $('act-key').value=''; const fresh=!!L.purchase||freshKey(had,L), text=L.message||('Activated: '+(L.planLabel||'')); if(fresh) cheer(2600,cont); else toast(text,'ok',2600); afterActivate(cont); }
    else if(action&&L.message){ if(asked&&!L.ok) keyFail(L.message); else lineMsg('act-msg',L.message); if(asked&&window.MM191) MM191.keyHelp(L,keyActs); } }
  else if(L.purchase&&L.ok){ const text=L.message||'Your purchase is active.', later=!!L.needsRegistration; if(later){ toast(text,'ok',4200); regNew=true; openTester(null, true); } else { cheer(4200); afterActivate(false); } }
  else if(action&&L.message&&!$('pop-license').hidden) lineMsg('lp-msg',L.message);
  const isReady=!!(L.checkout&&L.checkout.state==='ready'); if(isReady&&!readyTold&&$('dlg-activate').hidden) toast('Your '+buyLabel(L,L.checkout)+' key is ready. Open the key window to use it.','ok',5000); readyTold=isReady; }

/* ---------- licence chip popover ---------- */
function signOutAccount(){
  const br=MM.bridge;
  if(!br||typeof br.signOut!=='function') return;
  Promise.resolve().then(()=>br.signOut({})).then(r=>{
    if(r&&r.license){ S.license=r.license; renderChip(); }
    closePop(); toast((r&&r.message)||'Signed out.','ok',2200);
  }).catch(()=>{});
}
function renderPop(){ const L=S.license||{}, name=acctText(L), A=L.account||{};
  const signed=!!(A.signedIn||(A.linked&&!A.signedOut&&name));
  $('lp-plan').textContent=name||(L.licensed||L.planLabel?(shortLabel(L.planLabel)||'Licensed'):'Not activated');
  const pop=$('pop-license'); if(pop&&pop.setAttribute) pop.setAttribute('aria-label',signed?'Account':'Licence');
  $('lp-state').textContent=L.licensed?(L.state==='offline'?'offline':'active'):(L.state==='expired'?'Your key expired':({revoked:'disabled',offline_expired:'re-check',invalid:'not active'}[L.state]||'free preview'));
  $('lp-state').className='lp-state'+(L.licensed?' ok':'');
  const rows=[]; if(L.keyHint) rows.push(signed?['Key in use',L.keyHint+' · '+planType(L)]:['Key',L.keyHint]);
  if(L.expiresAt&&isCreator(L)){ if(L.licensed) rows.push(['Time left',daysLeft(L.expiresAt)||'ending']); rows.push([L.licensed?'Expires':'Ended',fmtDay(L.expiresAt)]); }
  else if(L.expiresAt) rows.push([L.licensed?(L.activationPass||isDay(L)?'Time left':(L.renews?'Renews':'Until')):'Ended',L.licensed?(L.activationPass?(passLeft(L.expiresAt)||'ending'):(isDay(L)?(left(L.expiresAt)||'ending'):fmtDate(L.expiresAt))):fmtDate(L.expiresAt)]);
  if(L.state==='offline'&&L.graceEndsAt) rows.push(['Works offline until',fmtDate(L.graceEndsAt)]);
  if(!L.licensed&&!L.keyHint) rows.push(['Export',trialCopy(L)||TRIAL_OFFER+' · preview is free']);
  if(signed&&L.exportsDone!=null) rows.push(['Exports done',String(Math.max(0,Number(L.exportsDone)||0))]);
  if(signed&&A.email) rows.push(['Email',A.email]);
  if(signed&&A.needsEmail) rows.push(['Email','Not added yet']);
  else if(signed&&A.emailVerified===false) rows.push(['Email','Not verified yet']);
  if(signed) rows.push(['Discord',A.discordLinked?'Linked':'Not linked']);
  // One PC per key today: show this PC clearly (no typed Discord ID list).
  if(L.keyHint) rows.push(['PCs', L.licensed?'This PC · activated':'This PC · not activated']);
  if(A.suggestions&&A.suggestions.length) rows.push(['This PC','Another account matches this PC']);
  $('lp-rows').innerHTML=rows.map(r=>`<div><span>${esc(r[0])}</span><b>${esc(r[1])}</b></div>`).join('');
  lineMsg('lp-msg',L.licensed?'':(L.state==='none'?'':L.message||''));
  $('btn-lp-remove').hidden=!L.keyHint||L.canDeactivate===false; $('btn-lp-activate').hidden=!!L.licensed; $('btn-lp-recheck').hidden=!L.keyHint;
  const out=$('btn-lp-signout'); if(out) out.hidden=!signed;
  const auth=$('lp-auth'); if(auth) auth.hidden=signed||!window.MMAccount;
  const disc=$('lp-discord'); if(disc) disc.hidden=!(signed&&!A.discordLinked);
  const acct=$('lp-acct'); if(acct){ acct.hidden=!signed; const v=$('btn-lp-verify'), ae=$('btn-lp-addemail');
    if(v) v.hidden=!(signed&&A.emailVerified===false&&!A.needsEmail); if(ae) ae.hidden=!(signed&&(A.needsEmail||!A.email)); } }
/* The person verifies in their browser. Opening the account menu asks the host once, so the row updates with no restart
   (the host also checks by itself every 20 seconds for 15 minutes after a sign-in or a resend). */
function recheckAccount(){ const A=(S.license&&S.license.account)||{}, br=MM.bridge;
  if(A.signedIn&&A.emailVerified===false&&br&&typeof br.refreshAccount==='function') Promise.resolve().then(()=>br.refreshAccount({})).catch(()=>{}); }
function resendVerify(){ const br=MM.bridge; if(!br||typeof br.resendVerify!=='function') return;
  Promise.resolve().then(()=>br.resendVerify({})).then(r=>lineMsg('lp-msg',(r&&r.message)||'Check your email for the verify link.'),e=>lineMsg('lp-msg',MM.friendly(e))); }
function openAccountScreen(name){ if(window.MMAccount&&MMAccount.open){ closePop(); MMAccount.open(name); } }
function openPop(){ renderPop(); recheckAccount(); const a=$('acct-chip')&&!$('acct-chip').hidden?$('acct-chip'):$('lic-chip'); const p=$('pop-license'), r=a.getBoundingClientRect(); p.hidden=false; p.style.top=(r.bottom+8)+'px'; p.style.left=Math.max(8,r.right-p.offsetWidth)+'px'; }
function closePop(){ $('pop-license').hidden=true; }

/* ---------- update banner ---------- */
let updDismissed=false;
function onUpdate(u){ if(!u) return; S.update=u; const b=$('update-banner'), st=u.stage;
  const show=(t,n,btns,pct)=>{ b.hidden=false; $('update-title').textContent=t; $('update-notes').textContent=n||''; $('update-notes').hidden=!n;
    $('btn-update-now').hidden=!btns; $('btn-update-later').hidden=!btns; $('btn-update-now').textContent=st==='failed'?'Retry':'Update now';
    const pb=$('update-progress'); pb.hidden=pct==null; if(pct!=null) pb.style.setProperty('--p',pct+'%'); b.dataset.stage=st||''; };
  if(st==='checked'){ if(u.updateAvailable&&!updDismissed) show(`ModMaker ${u.version} is available`,u.notes,true); else b.hidden=true; }
  else if(st==='downloading') show(`Downloading ModMaker ${u.version}… ${Math.round(u.pct||0)}%`,'',false,u.pct||0);
  else if(st==='installing') show('Installing… ModMaker will restart by itself.','',false,100);
  else if(st==='failed') show("The update didn't finish",u.message||u.error||'Nothing was changed.',true);
  renderHdUpdate(u); }
/* Batch 1 A7 (ticket-0027): one visible Update now button in the header whenever an update is available, even after
   the banner's Later. One click runs the same download + install as the banner (installUpdate). */
function renderHdUpdate(u){ const btn=$('btn-hd-update'); if(!btn) return; const st=u&&u.stage;
  const avail=!!(u&&(u.updateAvailable||st==='downloading'||st==='installing'||st==='failed'));
  btn.hidden=!avail; if(!avail) return;
  const busy=st==='downloading'||st==='installing'; btn.disabled=busy;
  $('btn-hd-update-text').textContent=st==='downloading'?('Updating… '+Math.round(u.pct||0)+'%'):st==='installing'?'Restarting…':st==='failed'?'Retry update':'Update now'; }
let updRunning=false;
function doUpdate(){ if(updRunning) return; updRunning=true; onUpdate(Object.assign({},S.update||{},{stage:'downloading',pct:0}));
  return Promise.resolve().then(()=>MM.bridge.installUpdate()).then(r=>{ updRunning=false; if(r&&r.ok===false) onUpdate(Object.assign({},S.update||{},{stage:'failed',message:r.error})); })
    .catch(e=>{ updRunning=false; onUpdate(Object.assign({},S.update||{},{stage:'failed',message:MM.friendly?MM.friendly(e):String(e)})); }); }

/* ---------- wiring ---------- */
/* 1.8.9: each branch that stops says why, in a code (stopCode, read by export-press.js). host: the code of the host's own refusal. */
let stopCode='';
function whyNot(L,host){ if(!L) return 'license_required';
  if(L.trialEnded) return 'trial_ended';
  if(L.state==='expired'||L.state==='revoked') return L.state;
  if(L.state==='invalid') return 'invalid_key';
  if(L.state==='offline_expired') return 'could_not_check';
  if(L.trialUsed) return 'trial_used';
  if(host&&host!=='license_required') return host;
  if(L.trialActive) return 'license_required';
  return L.keyHint?'unactivated':'trial_not_started'; }
MM.hook('beforeExport',()=>{ const L=S.license, stop=(code,open)=>{ stopCode=code; open(); return false; }; stopCode='';
  if(gateOn) return stop('signup_required',()=>openGate()); /* setup is not a page gate: the host runs it inline during the export */
  if(accountHold(L)) return stop('signup_required',()=>openActivate(true)); // active key, account still required: the account prompt again, never the key field
  if(L&&L.trialReady&&!L.keyHint) return; // 1.9.1: the 2 hours are ready and wait for an export
  if(gateBlock&&!(L&&L.licensed)) return stop(whyNot(L,gateBlock.why),()=>openActivate(true)); // Batch 1 A2: blocked once -> the gate again, not the host
  if(L&&!L.licensed&&(L.trialEnded||L.keyHint&&!['expired','revoked','invalid'].includes(L.state))) return stop(whyNot(L),()=>openActivate(true));
  if(L&&(L.trialActive||L.trialReady)) return; // the 2 hours are already running
  if(!L||!L.licensed) return stop(whyNot(L),openClaim); }); // no key, or a key that has expired: the Discord claim popup, not a silent export
let refusalLine='', keepRefusal=false;
function claimUrl(L){ const u=String((L&&L.claimUrl)||''); return /^https:\/\//.test(u)?u:''; }
function openClaim(){ const d=$('dlg-claim'); if(!d) return; closePop();
  if($('dlg-activate')) $('dlg-activate').hidden=true;
  const btn=$('btn-claim-here'); if(btn) btn.disabled=claimBusy; /* 1.9.0 leak 2: grey only while its own browser sign-in is open, and it says so */
  d.hidden=false; const s=$('lic-scrim'); if(s) s.hidden=false;
  const focus=btn&&!btn.disabled?btn:$('btn-claim-buy'); if(focus) focus.focus(); }
function closeClaim(){ const d=$('dlg-claim'); if(d) d.hidden=true;
  const act=$('dlg-activate'), tester=$('dlg-tester');
  if($('lic-scrim')&&(!act||act.hidden)&&(!tester||tester.hidden)) $('lic-scrim').hidden=true; }
/* 1.9.0 leak 2 (Dec 25 2026): "Claim free" starts the Discord sign-in inside the app. That sign-in asks the server for the free
   2 hours afterwards, and the answer (started, or the reason) is shown. Signed in without Discord: link Discord to this account.
   Only an app without the Discord sign-in falls back to the old claim link. */
function claimDiscordInApp(){ return !!(MM.bridge&&typeof MM.bridge.discordSignIn==='function'); }
function claimMode(L){ const A=(L&&L.account)||{}; return A.signedIn&&!A.signedOut&&A.discordLinked===false?'link':'signin'; }
/* signin-flow.js shows the waiting and error screens, discord-gate.js the trial's answer. With the new sign-in screens switched off
   (accounts.discordOnlySignIn) the popup itself waits. One press at a time. */
let claimBusy=false; const G0=()=>window.MMDiscordGate;
function claimHere(){ if(G0()&&G0().asking&&G0().asking()) return; // the server is being asked already
  if(!claimDiscordInApp()){ const u=claimUrl(S.license); if(u&&MM.bridge.openExternal) Promise.resolve(MM.bridge.openExternal(u)).catch(()=>{}); else toast('This needs a newer ModMaker.','bad',4200); return; }
  const F=window.MMSignInFlow, G=G0(), mode=claimMode(S.license);
  if(F&&F.claim&&F.claim(mode)){ closeClaim(); closeActivate(); return; }
  if(claimBusy) return; openClaim(); claimWait(true);
  Promise.resolve().then(()=>MM.bridge.discordSignIn({mode,claim:true})).catch(e=>({ok:false,error:MM.friendly(e)})).then(r=>{ r=r||{}; claimWait(false);
    if(r.license) S.license=r.license;
    if(r.ok){ closeClaim(); if(G&&G.claimAnswer) G.claimAnswer(); return; }
    if(!r.cancelled) toast(String(r.error||r.message||'Discord sign-in didn\u2019t finish. Try again.'),'bad',6000); }); }
function claimWait(on){ claimBusy=on; const b=$('btn-claim-here'); if(!b) return; b.disabled=on; const t=b.lastChild; if(t) t.textContent=on?'Finish in your browser…':'Claim free'; }
MM.claimFree={start(){ claimHere(); }, open(){ openClaim(); }};
function claimBuy(){ gatePass(); }
function claimKey(){ closeClaim(); openActivate(true); }
MM.hook('claimTrial',d=>{ if(d&&d.license){ S.license=Object.assign({},S.license||{},d.license); renderChip(); } openClaim(); });
MM.hook('licenseRequired',d=>{ if(d&&d.license){ S.license=d.license; renderChip(); }
  refusalLine=String((d&&(d.error||d.reason||d.message))||'');
  keepRefusal=!!refusalLine;
  gateBlock={code:(d&&d.code==='signup_required')?'signup_required':'license_required',why:String((d&&d.code)||'')}; openActivate(true); });
MM.hook('init',st=>{ S.license=st.license||null; S.licensePlans=st.licensePlans||[]; S.appVersion=st.appVersion||''; S.appVersionLabel=st.appVersionLabel||''; renderChip();
  const br=MM.bridge; br.onLicenseChanged=onLicense; br.onUpdate=onUpdate;
  if(st.update&&st.update.updateAvailable) onUpdate(Object.assign({},st.update,{stage:'checked'}));
  S.onboarding=st.onboarding||null;
  if(st.onboarding&&st.onboarding.required) openGate();
  else if(st.license&&st.license.account&&st.license.account.needsPassword) setTimeout(openPasswordPrompt,400);
  setInterval(renderChip,60e3); }); // time left refreshes once a minute (not a ticking countdown)
MM.hook('state',name=>{
  if(name==='activate'){ MM.openOnly(['smoke','sparks']); openActivate(true); return true; }
  if(name==='license-chip'){ openPop(); return true; } });
function boot(){
  $('btn-act-close').addEventListener('click',closeActivate);
  $('lic-scrim').addEventListener('click',()=>{ if($('dlg-claim')&&!$('dlg-claim').hidden){ closeClaim(); return; } if($('dlg-tester')&&!$('dlg-tester').hidden){ if(!testerRequired) skipTester(); return; } closeActivate(); });
  if($('btn-claim-x')) $('btn-claim-x').addEventListener('click',closeClaim);
  if($('btn-claim-here')) $('btn-claim-here').addEventListener('click',claimHere);
  if($('btn-claim-buy')) $('btn-claim-buy').addEventListener('click',claimBuy);
  if($('btn-claim-key')) $('btn-claim-key').addEventListener('click',claimKey);
  $('btn-act-activate').addEventListener('click',activate); if($('btn-act-use')) $('btn-act-use').addEventListener('click',useBought);
  if($('btn-gate-pass')) $('btn-gate-pass').addEventListener('click',gatePass);
  if($('btn-gate-signup')) $('btn-gate-signup').addEventListener('click',gateFree);
  if($('btn-acct-signin')) $('btn-acct-signin').addEventListener('click',openAccountSignIn);
  if($('btn-acct-signup')) $('btn-acct-signup').addEventListener('click',gateSignupFree);
  if($('btn-acct-signin-back')) $('btn-acct-signin-back').addEventListener('click',closeAccountSignIn);
  if($('btn-acct-signin-go')) $('btn-acct-signin-go').addEventListener('click',submitAccountSignIn);
  $('act-key').addEventListener('keydown',e=>{ if(e.key==='Enter') activate(); if(e.key==='Escape') closeActivate(); });
  $('act-key').addEventListener('input',keyEdit); $('act-key').addEventListener('paste',keyEdit); // 10a: a new key clears the old key's line
  $('act-plans').addEventListener('click',e=>{ const b=e.target.closest('[data-buy]'); if(!b) return; const p=plansOf(S.license||{}).find(x=>x.id===b.dataset.buy);
    if(!p||!p.url) return;
    // 1.6.8: the host may add the signed-in account to the link (accounts.checkoutRef, off by default); else the plain link.
    const br=MM.bridge, want=(br&&typeof br.checkoutUrlFor==='function')?Promise.resolve(br.checkoutUrlFor(p.id)).catch(()=>null):Promise.resolve(null);
    want.then(c=>{ const u=(c&&c.ok&&/^https:\/\//.test(String(c.url||'')))?c.url:p.url;
      return MM.bridge.openExternal(u); }).then(r=>{ if(r&&r.ok===false) lineMsg('act-msg',r.error); }).catch(e=>lineMsg('act-msg',MM.friendly(e))); });
  $('btn-act-trial').addEventListener('click',claimHere);
  $('act-pass-ended-link').addEventListener('click',e=>{ e.preventDefault(); const u=e.currentTarget.href||'https://streamproofed.com/modmaker'; if(MM.bridge&&MM.bridge.openExternal) MM.bridge.openExternal(u).catch(()=>{}); });
  $('btn-act-support').addEventListener('click',()=>{ const L=S.license; if(L&&L.supportUrl) MM.bridge.openExternal(L.supportUrl).catch(()=>{}); });
  const recheck=()=>MM.bridge.refreshLicense().catch(e=>lineMsg('act-msg',MM.friendly(e)));
  $('btn-act-recheck').addEventListener('click',recheck); $('btn-lp-recheck').addEventListener('click',recheck);
  const chipClick=e=>{ e.stopPropagation(); const L=S.license; if(L&&L.needsRegistration){ openTester(null, true); return; } if(passGate(L)){ openActivate(false); return; } if(!L) openActivate(false); else if($('pop-license').hidden) openPop(); else closePop(); }; // 1.6.6: no key yet still opens the account panel (Activate…, Sign in, Create account)
  $('lic-chip').addEventListener('click',chipClick); if($('acct-chip')) $('acct-chip').addEventListener('click',chipClick);
  $('btn-lp-activate').addEventListener('click',()=>openActivate(false));
  $('btn-lp-remove').addEventListener('click',()=>MM.bridge.deactivateLicense().catch(e=>lineMsg('lp-msg',MM.friendly(e))));
  if($('btn-lp-signout')) $('btn-lp-signout').addEventListener('click',signOutAccount);
  if($('btn-lp-signin')) $('btn-lp-signin').addEventListener('click',()=>openAccountScreen('signin'));
  if($('btn-lp-create')) $('btn-lp-create').addEventListener('click',()=>openAccountScreen('create'));
  if($('btn-lp-account')) $('btn-lp-account').addEventListener('click',()=>{ const A=(S.license&&S.license.account)||{}; openAccountScreen(A.discordLinked===false?'account-unlinked':'account'); });
  if($('btn-lp-oldkey')) $('btn-lp-oldkey').addEventListener('click',()=>openAccountScreen('old-key'));
  if($('btn-lp-addemail')) $('btn-lp-addemail').addEventListener('click',()=>openAccountScreen('add-email'));
  if($('btn-lp-verify')) $('btn-lp-verify').addEventListener('click',resendVerify);
  if($('btn-lp-discord')) $('btn-lp-discord').addEventListener('click',()=>submitDiscord('lp'));
  document.addEventListener('pointerdown',e=>{ if(!$('pop-license').hidden&&!e.target.closest('#pop-license,#lic-chip,#acct-chip')) closePop(); },true);
  document.addEventListener('click',e=>{
    if(!$('dlg-tester')||$('dlg-tester').hidden) return;
    if(e.target.id==='btn-tester-skip'||e.target.id==='btn-tester-x') skipTester();
    if(e.target.id==='btn-tester-send') sendTester();
  });
  document.addEventListener('keydown',e=>{ if(e.key==='Enter'&&e.target&&/^act-signin-/.test(e.target.id||'')&&$('act-signin')&&!$('act-signin').hidden){ submitAccountSignIn(); return; }
    if(e.key==='Enter'&&e.target&&/^tester-(pw2?|name|email)$/.test(e.target.id||'')&&$('dlg-tester')&&!$('dlg-tester').hidden){ sendTester(); return; }
    if(gateOn) return; // the first-launch sign-up has no skip
    if(e.key==='Escape'&&discordOpen){ discordDone(); return; }
    if(e.key==='Escape'){ if($('dlg-claim')&&!$('dlg-claim').hidden){ closeClaim(); return; } if($('dlg-tester')&&!$('dlg-tester').hidden){ if(!testerRequired) skipTester(); return; } if(!$('dlg-activate').hidden) closeActivate(); closePop(); } });
  $('btn-update-now').addEventListener('click',doUpdate);
  if($('btn-hd-update')) $('btn-hd-update').addEventListener('click',doUpdate);
  $('btn-update-later').addEventListener('click',()=>{ updDismissed=true; $('update-banner').hidden=true; });
}
if(document.readyState==='complete') boot(); else document.addEventListener('DOMContentLoaded',boot);
window.MMLicense={freshKey,hail,onUpdate:u=>onUpdate(u),doUpdate:()=>doUpdate(),gateState:()=>gateBlock&&Object.assign({},gateBlock),gateUrl,gatePass,gateSignupFree,openActivate,closeActivate,openPop,closePop,chipText,acctSummary,renderChip,renderPop,COPY,REGISTER_COPY,REGISTER_KEY_COPY,openTester,afterActivate,
  passGate,acctSignedIn,acctText,openDiscord,discordDone,openPasswordPrompt,sendTester,skipTester,closeTester,openGate,closeGate,gateSignup,continueFree,gateStep,isGated:()=>gateOn,stopCode:()=>stopCode,
  accountPromptCopy,openAccountSignIn,closeAccountSignIn,submitAccountSignIn,
  state:()=>S.license?Object.assign({},S.license,{account:Object.assign({},(S.license&&S.license.account)||{})}):null}; // 1.6.8 reskin: read-only license view
})();
