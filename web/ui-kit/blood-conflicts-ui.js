/* 1.9.2: Sky beside the player's own FPS pack: one sentence (fpsNote), then it goes on.
   1.8.9: Sky too, before its saves and installs, for its own files (scanBloodConflicts {kind:"sky"}).
   1.8.9: also before an export, for every pack with an override inside (a renamed ModMaker export too). Keeping one says what
   that means, at every install; a pack that could not be read is named in a short line (app-msg, or in the
   window when there is one anyway), never passed off as clean.
   1.2.0: before Install to FiveM, look for another blood FX pack that would stop ours from showing.
   The host reads every .rpf's contents (scanBloodConflicts). Move it aside copies the pack to ModMaker's backups, then moves it into
   FiveM.app/mods_disabled_by_modmaker (Restore puts it back); Keep it continues anyway. A scan error never
   blocks the install. */
(function(){
'use strict';
const MM=window.MM; if(!MM) return;
const {$,esc,toast,lineMsg}=MM;
const kept=new Set(); // "Keep it": not asked again for that pack in this session
let open=null;
const WORD={blood:'blood FX',sky:'sky'};
const SKY_CALLS=['exportSky','installSky','exportSkyDome','installSkyDomePack'];
const keyOf=(kind,c)=>kind+':'+c.path;

function ensure(){
  if($('dlg-blood')) return;
  const d=document.createElement('div');
  d.className='pop dlg'; d.id='dlg-blood'; d.hidden=true; d.setAttribute('role','dialog'); d.setAttribute('aria-modal','true'); d.setAttribute('aria-labelledby','blood-title');
  d.innerHTML='<div class="act-h"><span class="act-i"><i data-ic="drop" data-s="20"></i></span><div><div class="act-t" id="blood-title">Another blood FX pack</div>'
    +'<div class="act-s" id="blood-text"></div></div></div>'
    +'<ul class="blood-list" id="blood-list"></ul>'
    +'<div class="act-s" id="blood-keepnote" hidden></div><div class="act-s" id="blood-unread" hidden></div>'
    +'<div class="msg" id="blood-msg" role="status" hidden><span id="blood-msg-text"></span></div>'
    +'<div class="inst-btns" id="blood-ask"><button type="button" class="btn sm" id="btn-blood-keep">Keep it</button><span class="sp"></span>'
    +'<button type="button" class="btn sm primary" id="btn-blood-move">Move it aside</button></div>'
    +'<div class="inst-btns" id="blood-moved" hidden><button type="button" class="btn sm" id="btn-blood-restore">Restore</button><span class="sp"></span>'
    +'<button type="button" class="btn sm primary" id="btn-blood-continue">Continue</button></div>';
  document.body.appendChild(d); if(MM.injectIcons) MM.injectIcons(d);
  d.addEventListener('click',e=>{ const id=e.target&&e.target.id; if(!open) return;
    if(id==='btn-blood-keep'){ open.list.forEach(c=>kept.add(keyOf(open.kind,c))); sayKept(open.list); finish(); }
    if(id==='btn-blood-move') move();
    if(id==='btn-blood-continue') finish();
    if(id==='btn-blood-restore') restore(); });
}
const line=(id,text)=>{ const el=$(id); el.textContent=text||''; el.hidden=!text; };
function sayKept(list){ if(list.length) toast(list.map(c=>c.name).join(', ')+(list.length>1?' stay':' stays')+' in FiveM and '+(list.some(c=>c.wins)?'will':'can')+' override your new export.','',6000); }
/* app.js puts a toast in the middle of the preview; at the large interface size that is narrower than this sentence */
function sayFps(text){ toast(text,'',6000); const s=$('toast').style; if(parseFloat(s.left)<8) s.left='8px'; }
function show(r,list,unread,kind){
  ensure(); const word=WORD[kind]||WORD.blood;
  $('blood-title').textContent='Another '+word+' pack';
  line('blood-keepnote',r.keepNote); line('blood-unread',unread.length?r.uncheckedNote:'');
  $('blood-text').textContent=r.message||('Another '+word+' pack was found and may stop yours from showing: '+list.map(c=>c.name).join(', '));
  $('blood-list').innerHTML=list.map(c=>`<li><b>${esc(c.path)}</b> <small>${esc((c.entries||[]).join(', '))}${c.ours?', made with ModMaker':''}</small></li>`).join('');
  $('blood-ask').hidden=false; $('blood-moved').hidden=true; lineMsg('blood-msg','');
  $('dlg-blood').hidden=false; const s=$('lic-scrim'); if(s) s.hidden=false;
  setTimeout(()=>{ const b=$('btn-blood-move'); if(b&&b.focus) b.focus(); },30);
}
function finish(){ const d=$('dlg-blood'); if(d) d.hidden=true; const s=$('lic-scrim'); if(s&&$('dlg-activate')&&$('dlg-activate').hidden) s.hidden=true;
  const go=open&&open.resolve; open=null; if(go) go(true); }
async function move(){
  try{ const r=await MM.bridge.moveBloodConflictsAside({paths:open.list.map(c=>c.path),kind:open.kind});
    if(r&&r.ok===false){ lineMsg('blood-msg',r.error||'Could not move it.'); return; }
    open.moved=(r&&r.moved)||[]; $('blood-ask').hidden=true; $('blood-moved').hidden=false; line('blood-keepnote','');
    lineMsg('blood-msg',(r&&r.message)||'Moved aside.');
  }catch(e){ lineMsg('blood-msg',(e&&e.data&&e.data.error)||(e&&e.message)||'Could not move it.'); } }
async function restore(){
  try{ const r=await MM.bridge.restoreBloodConflicts({ids:(open.moved||[]).map(m=>m.id),kind:open.kind});
    if(r&&r.ok===false){ lineMsg('blood-msg',r.error||'Could not put it back.'); return; }
    $('blood-ask').hidden=false; $('blood-moved').hidden=true; line('blood-keepnote',open.note); lineMsg('blood-msg','Put back.');
  }catch(e){ lineMsg('blood-msg',(e&&e.data&&e.data.error)||(e&&e.message)||'Could not put it back.'); } }

async function preflight(args,kind){ kind=kind||'blood';
  const br=MM.bridge; if(open||!br||typeof br.scanBloodConflicts!=='function') return true;
  let r; try{ r=await br.scanBloodConflicts(kind==='sky'?{kind}:{folder:(args&&args.folder)||''}); }catch(e){ r={uncheckedNote:'ModMaker could not check your FiveM mods for other '+WORD[kind]+' packs.'}; }
  r=r||{}; const all=r.conflicts||[], bad=r.unchecked||[]; if(r.fpsNote) sayFps(r.fpsNote);
  const list=all.filter(c=>!kept.has(keyOf(kind,c))), unread=bad.filter(c=>!kept.has(keyOf(kind,c)));
  if(!list.length&&!unread.length){ const still=all.filter(c=>kept.has(keyOf(kind,c)));
    if(still.length) sayKept(still); else if(r.uncheckedNote&&!bad.length) toast(r.uncheckedNote,'',6000);
    return true; }
  unread.forEach(c=>kept.add(keyOf(kind,c)));   // told once per session
  if(!list.length){ lineMsg('app-msg',r.uncheckedNote); return true; }
  return new Promise(resolve=>{ open={list,resolve,note:r.keepNote,kind}; show(r,list,unread,kind); });
}
function wrap(name,kind){ const br=MM.bridge, orig=br&&br[name]; if(typeof orig!=='function'||orig.__bloodChecked) return;
  const fn=async(...a)=>{ const arg=a[0]&&typeof a[0]==='object'?a[0]:{folder:a[0]}; await preflight(arg,kind); return orig(...a); };
  fn.__bloodChecked=true; br[name]=fn; }
MM.hook('init',()=>{ ['installPack','installFromFolder','installToFiveM'].forEach(n=>wrap(n)); SKY_CALLS.forEach(n=>wrap(n,'sky'));
  const run=MM.doExport; if(typeof run==='function'&&!run.__bloodChecked){ const f=async(...a)=>{ if(!(MM.S&&MM.S.exporting)) await preflight({}); return run(...a); }; f.__bloodChecked=true; MM.doExport=f; } });
window.MMBloodConflicts={preflight,show,finish,kept};
})();
