/* ModMaker UI kit: the 20% code after the free 2 hours (1.9.1). The server makes it, the host checks it (modmaker/entitlement.py) and
   sends it with the licence: trialOffer {code, percentOff, expiresAt, leftMs, plans}. It is shown above the plans in the licence window
   and, without the code, in the line under Build (trial-note.js). Without a trialOffer nothing here is drawn, changed or said.
   No code, price or date is written in this file, and the code goes into no log, no event, no report and nothing that is saved. */
(function(){
'use strict';
const MM=window.MM; if(!MM) return;
const {S,$,esc}=MM;

/* ---------- the words */
/* 199 cents with 20% off are 159 (159.2), always whole cents. "" when the price is not dollars and cents, or when the result ends in half a cent (the
   shop may round that the other way): then the card keeps its price. */
function reduced(price,percent){ const m=typeof price==='string'?/^\$(\d{1,4})\.(\d\d)$/.exec(price):null, cents=m?m[1]*100+Number(m[2]):0, off=cents*percent;
  if(!cents||off%100===50) return '';
  const left=cents-Math.round(off/100); return left<cents?'$'+Math.floor(left/100)+'.'+String(left%100).padStart(2,'0'):''; }
/* It comes off one payment only: the next week or month has the normal price. The last word and the price stay on one line. */
function after(period,price){ const m=/^per (week|month)$/.exec(period||''); return m?'first '+m[1]+', then\u00a0'+price:(period?period+', ':'')+'normally\u00a0'+price; }
/* In the person's own time zone and way of writing it: 00:24 in German, 0:24 in Spanish, 12:24 AM in the US ('numeric' alone never writes the zero).
   It stays on one line. */
const when=(ms,lang)=>{ const nine=new Intl.DateTimeFormat(lang||[],{timeStyle:'short'}).formatToParts(new Date(2026,0,1,9)).find(x=>x.type==='hour');
  return new Date(ms).toLocaleString(lang||[],{month:'short',day:'numeric',hour:nine&&[...nine.value].length>1?'2-digit':'numeric',minute:'2-digit'}).replace(/ /g,'\u00a0'); };

/* ---------- the code the host sent, while it lasts */
/* leftMs is counted by the server's clock, so a wrong clock on this PC does not matter. From the moment it came, the clock here that went
   further counts: one can stand still while the PC sleeps, the other can be put back. */
let came={sig:'',tick:0,wall:0};
function leftMs(o){ const sig=o.code+'|'+o.leftMs; if(came.sig!==sig) came={sig,tick:performance.now(),wall:Date.now()};
  return o.leftMs-Math.max(performance.now()-came.tick,Date.now()-came.wall); }
function offer(){ const L=S.license, o=L&&!L.licensed?L.trialOffer:null; return o&&o.leftMs>0&&leftMs(o)>0?o:null; }
const over=()=>{ const s=MM.trialNote&&MM.trialNote.status(); return !!s&&s.id==='ended'; };
const shown=()=>{ const o=offer(); return o&&over()?o:null; };
/* In place of trial-note.js's own ended line. The code is not in it: this line is on the screen all the time and is the tip of the pill. */
function line(){ const o=offer(); return o?'Your 2 free hours are up. '+o.percentOff+'% off your first purchase until '+when(o.expiresAt)+'.':''; }
/* Plans on sale that the code is not for, by their names on the cards. */
function notFor(){ const o=offer(), names=((o&&S.license.plans)||[]).filter(p=>p&&p.label&&!o.plans.includes(p.id)).map(p=>'the '+p.label);
  return names.length?'Not for '+names.join(' or ')+'.':''; }

/* ---------- the licence window */
const COPY='Copy code';
let told='';
function box(o){ const at=when(o.expiresAt), not=notFor(), says=[o.code,o.percentOff,at,not].join('|'); let n=$('act-offer'); if(n&&told===says) return;
  told=says; if(!n){ n=document.createElement('div'); n.id='act-offer'; n.className='act-buy'; n.setAttribute('role','status'); n.addEventListener('click',copy); $('act-plans').before(n); }
  n.innerHTML='<div class="act-buy-x"><div class="act-buy-t">Your code <b class="mono" id="act-offer-code">'+esc(o.code)+'</b> takes '+esc(o.percentOff)+'% off your first purchase.</div>'
    +'<div class="act-s">It works until <b>'+esc(at)+'</b>. Buy fills it in for you.'+(not?' <span>'+esc(not)+'</span>':'')+'</div></div><button type="button" class="btn" id="btn-offer-copy">'+COPY+'</button>'; }
function copy(e){ const b=e.target.closest('#btn-offer-copy'), o=offer(); if(!b||!o) return;
  const done=()=>{ b.textContent='Copied'; b.classList.add('done'); setTimeout(()=>{ b.textContent=COPY; b.classList.remove('done'); },2000); };
  Promise.resolve().then(()=>MM.bridge.copyText(o.code)).then(done,()=>navigator.clipboard.writeText(o.code).then(done)).catch(()=>{}); } // the code can still be selected
const normal=new WeakMap();   // the price on a card -> what license-ui.js wrote there
function prices(o){ const plans=(o&&S.license.plans)||[];
  document.querySelectorAll('#act-plans .plan').forEach(c=>{ const e=c.querySelector('.pl-p'); if(!e) return;
    if(normal.has(e)){ e.innerHTML=normal.get(e); normal.delete(e); }
    const p=plans.find(x=>x&&x.id===c.dataset.plan), less=p&&o.plans.includes(p.id)?reduced(p.price,o.percentOff):''; if(!less) return;
    normal.set(e,e.innerHTML); e.innerHTML=esc(less)+'<small>('+esc(after(p.period||p.kind,p.price))+')</small>'; }); }
let timer=0;
function draw(){ const d=$('dlg-activate'), n=$('act-offer'), o=d&&!d.hidden?shown():null; if(o) box(o); else if(n) n.remove(); prices(o); watchEnd(); }
/* No countdown: a look once a minute, and at the end itself, puts today's window and line back. */
function watchEnd(){ clearTimeout(timer); const o=offer(); if(!o) return;
  timer=setTimeout(()=>{ if(offer()) return watchEnd(); draw(); if(MM.trialNote) MM.trialNote.render(); },Math.min(leftMs(o)+20,60000)); }

/* ---------- wiring */
/* Each time the window opens, the host may ask the server whether there is a code by now. The host knows when that is worth a question; an
   answer with a code comes as a new licence, any other changes nothing. Not in the kit's bridge list, so an older host is no error.
   refused: an Export was told so just now, and the clock here can still have a little left. */
const refused=()=>{ const g=window.MMLicense&&window.MMLicense.gateState&&window.MMLicense.gateState(); return !!g&&/^trial_(ended|used)$/.test(g.why); };
function ask(){ const b=window.MMChannel&&window.MMChannel.bridge; if(b&&typeof b.askTrialOffer==='function'&&(over()||refused())&&!offer()) b.askTrialOffer(()=>{}); }
/* "Shop plans" has its own title (reskin.js). license-ui.js writes the usual one when a licence comes in: with a code in it, that is undone. */
function keepTitle(L){ const d=$('dlg-activate'); if(!(L&&L.trialOffer)||!d||d.hidden||!d.classList.contains('rs-shopmode')) return ()=>{};
  const was=['act-title','act-sub'].map(id=>[$(id),$(id).textContent]); return ()=>{ if(!d.hidden) was.forEach(x=>{ x[0].textContent=x[1]; }); }; }
MM.hook('init',()=>{ const b=MM.bridge, prev=b.onLicenseChanged, d=$('dlg-activate'), plans=$('act-plans');
  b.onLicenseChanged=function(L){ const back=keepTitle(L); if(typeof prev==='function') prev.apply(this,arguments); back(); draw(); };
  if(!d||!plans) return;
  new MutationObserver(()=>{ if(!d.hidden) ask(); draw(); }).observe(d,{attributes:true,attributeFilter:['hidden']});
  new MutationObserver(()=>draw()).observe(plans,{childList:true}); });
window.MMTrialOffer={shown,line,reduced,after,when,notFor};
})();
