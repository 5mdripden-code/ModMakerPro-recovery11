/* 1.9.1: the page's half of the 1.9.1 switches (modmaker/product_config.json "app191"; the host sends caps.app191 only while one is on,
   so without it every call here answers "off" and the page is 1.9.0).
   firstFive: a stopped install shows why, with Retry and "Pick FiveM folder"; the line after an install; Update in "Update required". */
'use strict';
(function(){
const DONE='Restart FiveM, join a server, shoot';
const EMPTY='Your pack is empty. Turn on one effect, like the name tag or smoke, then build.';
const PICK='Pick FiveM folder';
const M=()=>window.MM||{}, $=id=>document.getElementById(id);
function on(name){ const c=((M().S||{}).caps||{}).app191; return !!(c&&c[name]===true); }
/* why an install stopped, by the host's code. The host's own words stay in the log. */
const WHY={
  fivem_running:'FiveM is open. Close it, then press Retry.',
  process_check_failed:'ModMaker couldn\u2019t check if FiveM is open. Close FiveM, then press Retry.',
  fivem_not_found:'Couldn\'t find FiveM. Press Pick FiveM folder and choose the folder with FiveM.exe in it.',
  no_write_access:'ModMaker can\u2019t write to that FiveM folder. Press Retry, or pick another folder.',
  pack_in_use:'Your old pack is in use. Close FiveM and GTA V, then press Retry.',
  backup_failed:'Your old files couldn\u2019t be backed up, so nothing was changed. Press Retry.',
  disk_full:'The drive with FiveM is full. Free some space, then press Retry.',
  no_pack:'The pack isn\u2019t in its folder any more. Build it again.',
  check_failed:'The file in FiveM doesn\u2019t match your pack. Press Retry.'};
const OTHER='The install didn\u2019t finish. Your pack is saved. Press Retry.';
function why(r){ return WHY[(r&&r.code)||'']||OTHER; }
const answer=e=>Object.assign({ok:false,code:e&&e.code,error:e&&e.message},(e&&e.data)||{});
/* The box under ``after``: one reason and the two buttons. The folder that helps is the main button when FiveM was not found. */
function clearFix(){ const x=$('fix191'); if(x) x.remove(); }
function installFix(after,r,retry){ clearFix(); if(!after) return;
  const lost=!!r&&r.code==='fivem_not_found', d=document.createElement('div'); d.id='fix191'; d.className='fix191'; d.setAttribute('role','alert');
  d.innerHTML='<p id="fix191-t"></p><div class="fix191-b"><button type="button" class="btn sm'+(lost?' primary':'')+'" id="fix191-pick">'+PICK+'</button>'
    +'<button type="button" class="btn sm'+(lost?'':' primary')+'" id="fix191-retry">Retry</button></div>';
  after.after(d); $('fix191-t').textContent=why(r);
  $('fix191-retry').addEventListener('click',()=>{ clearFix(); retry(); });
  $('fix191-pick').addEventListener('click',async ev=>{ const b=ev.currentTarget; b.disabled=true; let got;
    try{ got=await M().bridge.pickFivemFolder(); }catch(e){ got=answer(e); }
    if(b.isConnected===false) return; b.disabled=false;
    if(got&&got.ok!==false&&got.found!==false){ clearFix(); retry(); return; }      // checked and saved by the host
    if(got&&got.error&&!/cancel/i.test(got.error)) $('fix191-t').textContent=M().friendly?M().friendly(got.error):got.error; });
  if(d.scrollIntoView) d.scrollIntoView({block:'nearest'});
  setTimeout(()=>{ const f=d.querySelector('.primary'); if(f) f.focus(); },30); }
/* "Update required": the app's own updater, from the message. It asks for the new version first when the app does not know one yet. */
const NO_UPDATE='Couldn\u2019t get the update. Check your internet, then press Update again.';
let updating=false;
async function update(){ if(updating) return true; updating=true;
  try{ const S=M().S, known=()=>!!(S.update&&S.update.updateAvailable);
    if(!known()){ await M().bridge.checkForUpdate(); for(let i=0;i<80&&!known();i++) await new Promise(r=>setTimeout(r,250)); }
    if(!known()) return false;
    window.MMLicense.doUpdate(); return true; }
  catch(e){ return false; } finally{ updating=false; } }
function updateDialog(e,text){ const F=window.MMFail; if(!on('firstFive')||!F||!F.show) return false;
  return F.show(Object.assign({},e||{},{code:'update_required'}),{text:text,body:'Your design is kept. ModMaker restarts by itself.',buttons:[{label:'Later',run:()=>F.close()},
    {label:'Update',id:'upd191',primary:true,run:async b=>{ b.disabled=true; b.textContent='Updating\u2026'; if(await update()) F.close(); else { b.disabled=false; b.textContent='Update'; $('fail-b').textContent=NO_UPDATE; } }}]}); }
/* keyBox: the row of buttons under the key box. Two keys in one paste: one button each. A key that is on another PC: move it, or the
   free 2 hours, whichever the host says is possible (license.keyHelp). */
const MOVE='Move my key to this PC', TRIAL='Start my 2 free hours', MOVE_NOTE='The other PC stops exporting with it.';
function keyRow(note,list){ if(!on('keyBox')) return; let x=$('key191'); if(x) x.remove(); if(!note&&!(list&&list.length)) return; const at=$('act-msg'); if(!at) return;
  x=document.createElement('div'); x.id='key191'; x.className='key191'; at.after(x);
  (list||[]).forEach((b,i)=>{ const e=document.createElement('button'); e.type='button'; e.className='btn sm'+(b.primary?' primary':''); e.textContent=b.label;
    e.addEventListener('click',()=>{ keyRow(); b.run(i); }); x.appendChild(e); });
  if(note){ const n=document.createElement('p'); n.className='note'; n.textContent=note; x.appendChild(n); } }
function keyChoices(r,pick){ if(!on('keyBox')||!r||!r.choices) return false; keyRow('',r.choices.map(label=>({label,run:pick}))); return true; }
function keyHelp(L,act){ const h=on('keyBox')&&L&&L.ok===false&&L.keyHelp; if(!h){ return false; }
  const t=M().trialNote&&M().trialNote.status?M().trialNote.status(L).id:'', free=h.trial===true||(h.trial==null&&(t==='none'||t==='ready')), list=[];
  if(h.move) list.push({label:MOVE,primary:true,run:act.move}); else if(free) list.push({label:TRIAL,primary:true,run:act.trial});
  keyRow(h.move?MOVE_NOTE:h.line,list); return true; }
/* trialAtExport: words only. "ready" comes from the host (license.trialReady), so a server that starts the clock at the sign-in never
   shows this line. Before the sign-in nobody knows which one it is: no word about when the time starts. */
const READY='Your 2 hours start with your first export.';
const clockLine=s=>on('trialAtExport')?'':s;
/* welcome: the first screen for somebody this PC does not know (no account now or before, no key). signin-flow.js draws it. */
const WELCOME={title:'Welcome to ModMaker Pro',sub:'Make your own kill effects for FiveM',below:'New here? This makes your account.',
  signup:'Sign up with email',signin:'Sign in with email',done:'Welcome. Your account is ready.'};
function isNew(L){ const A=(L&&L.account)||{}; return on('welcome')&&!!L&&!A.signedUp&&!A.signedOut&&!L.licensed&&!L.keyHint; }
window.MM191={WELCOME,isNew,READY,clockLine,on,DONE,EMPTY,why,installFix,clearFix,updateDialog,keyRow,keyChoices,keyHelp};
if(typeof module!=='undefined'&&module.exports) module.exports=window.MM191;
})();
