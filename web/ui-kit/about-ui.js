/* Help menu (Open help / About ModMaker) + About dialog (contract 1.20.0: getAbout()).
   Credits are text links only (no third-party logos). 1.24.1 (Jay, 4:06 PM PT): the kit shows NO built-in credit; third-party notices live only in
   THIRD-PARTY-NOTICES.txt in the download (host). Host credits naming the bundled preview tools are dropped; with none left the Credits block is hidden. */
(()=>{
const MM=window.MM; if(!MM) return;
const {S,$}=MM;
const KIT_CREDITS=[]; const HIDE_CREDIT=/code\s*walker|dexyfex/i;
const esc=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// 1.7.5 hdrcrest: kept inside the window (the Q8 menu is wider than 210 px; an icon-only Help near the right edge pushed it out). Same spot when it fits.
function placeMenu(){ const b=$('btn-help').getBoundingClientRect(), m=$('pop-help'); m.style.top=(b.bottom+6)+'px'; const w=m.offsetWidth||0, vw=document.documentElement.clientWidth||innerWidth; let x=Math.max(8,b.right-210); if(w&&x+w>vw-8) x=Math.max(8,vw-8-w); m.style.left=x+'px'; }
function closeMenu(){ $('pop-help').hidden=true; }
function renderCredits(list){ list=(Array.isArray(list)&&list.length?list:KIT_CREDITS).filter(c=>c&&(c.text||c.name)&&!HIDE_CREDIT.test([c.name,c.author,c.url,c.text].join(' ')));
  $('about-credits').hidden=!list.length; const h=$('about-credits-h'); if(h) h.hidden=!list.length;
  $('about-credits').innerHTML=list.map(c=>{ const t=esc(c.text||(c.name+(c.author?' by '+c.author:'')));
    return /^https:\/\//.test(c.url||'')?`<li><button class="link" data-url="${esc(c.url)}">${t}</button></li>`:`<li>${t}</li>`; }).join(''); }
// tester2: appVersionLabel ("1.7.6 tester 3") when the host sends one; else the plain version.
async function openAbout(){ closeMenu(); const sv=S.appVersionLabel||S.appVersion; $('about-version').textContent=sv?'Version '+sv:''; renderCredits(null);
  $('lic-scrim').hidden=false; $('dlg-about').hidden=false;
  if(typeof MM.bridge.getAbout==='function'){ try{ const a=await MM.bridge.getAbout(); if(a){ const v=a.appVersionLabel||a.appVersion; if(v) $('about-version').textContent='Version '+v; renderCredits(a.credits); } }catch(e){} } }
function closeAbout(){ $('dlg-about').hidden=true; $('lic-scrim').hidden=true; }
/* 1.7.5 Q8 Copy log / diagnostics (Help menu and About): the host puts the app version, Windows version, last error code and the
   last 200 log lines on the clipboard with keys, tokens and e-mails masked (modmaker/diagnostics.py). The text never comes back to
   the page. "Copied" shows as a toast, and in About also on the button for 2.5 s. */
const DIAG_NOTE='Version, Windows version, last error and the end of the log. Keys and e-mails are hidden. Paste it into your support ticket.';
let diagT=0;
async function copyDiag(){ closeMenu(); const b=$('btn-about-diag'), s=$('about-diag-s');
  if(typeof MM.bridge.copyDiagnostics!=='function'){ MM.showError({message:"This version can't copy diagnostics. Use Open log folder and attach modmaker.log.",code:'not_available'}); return; }
  if(b) b.disabled=true;
  try{ const r=await MM.bridge.copyDiagnostics({lastError:S.lastError||null});
    if(r&&r.ok===false){ MM.showError(r); if(s) s.textContent=r.error||DIAG_NOTE; return; }
    MM.toast('Copied. Paste it into your support ticket.','ok',3200);
    if(b){ b.classList.add('done'); const t=b.querySelector('span'); if(t) t.textContent='Copied'; }
    if(s) s.textContent='Copied'+(r&&r.lines!=null?` ${r.lines} log line${r.lines===1?'':'s'}`:'')+'. Paste it into your support ticket.';
    clearTimeout(diagT); diagT=setTimeout(()=>{ if(b){ b.classList.remove('done'); const t=b.querySelector('span'); if(t) t.textContent='Copy log / diagnostics'; } if(s) s.textContent=DIAG_NOTE; },2500); }
  catch(e){ MM.showError(e); }
  finally{ if(b) b.disabled=false; } }
function openLogs(){ closeMenu(); if(MM.bridge.openLogFolder) MM.bridge.openLogFolder().then(r=>{ if(r&&r.ok===false){ MM.showError(r); return; } MM.toast('Log folder opened. Attach modmaker.log when you contact us.','info',3200); }).catch(MM.showError); }
MM.hook('help',()=>{ const m=$('pop-help'); if(m.hidden){ m.hidden=false; placeMenu(); } else m.hidden=true; return true; });
MM.hook('state',name=>{ if(name==='about'){ openAbout(); return true; } });
function boot(){
  $('btn-help-open').addEventListener('click',()=>{ closeMenu(); MM.bridge.openHelp().catch(MM.showError); });
  $('btn-help-about').addEventListener('click',openAbout);
  const logs=$('btn-help-logs'); if(logs) logs.addEventListener('click',openLogs);
  ['btn-help-diag','btn-about-diag'].forEach(id=>{ const b=$(id); if(b) b.addEventListener('click',copyDiag); });
  const al=$('btn-about-logs'); if(al) al.addEventListener('click',openLogs);
  $('btn-about-close').addEventListener('click',closeAbout);
  $('about-credits').addEventListener('click',e=>{ const b=e.target.closest('button[data-url]'); if(b) MM.bridge.openExternal(b.dataset.url).catch(()=>{}); });
  $('lic-scrim').addEventListener('click',()=>{ if(!$('dlg-about').hidden) closeAbout(); });
  document.addEventListener('click',e=>{ if(!$('pop-help').hidden&&!e.target.closest('#pop-help,#btn-help')) closeMenu(); });
  document.addEventListener('keydown',e=>{ if(e.key!=='Escape') return; if(!$('dlg-about').hidden) closeAbout(); else closeMenu(); });
}
if(document.readyState==='complete') boot(); else document.addEventListener('DOMContentLoaded',boot);
window.MMAbout={openAbout,closeAbout,copyDiag,openLogs,KIT_CREDITS};
})();
