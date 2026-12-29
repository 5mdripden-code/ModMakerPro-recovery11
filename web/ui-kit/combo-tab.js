/* 1.3.0 Headshot layers inside Blood FX (Jay, 2026-11-05: was a separate Combo Controls tab).
   The design kit page (combo/index.html, v2) sits in a frame inside #headshot-layers-body.
   Preview stays the Blood FX sim (unchanged size); the panel section scrolls.
   Export goes through the normal Blood FX Export button (licence + 2-hour trial), not a
   separate Combo export. QWebChannel "combo" still holds the stack and recipes. */
'use strict';
(function(){
let fr=null, sendT=0, linked=false, statusEl=null;
const $=id=>document.getElementById(id);
function obj(){ return window.MMChannel&&window.MMChannel.combo; }
function call(name,...a){ return new Promise((res,rej)=>{ const o=obj();
  if(!o||typeof o[name]!=='function') return rej(new Error('Headshot layers need the ModMaker Pro app (no "combo" object on the web channel).'));
  o[name](...a,r=>res(r)); }); }
function toFrame(m){ if(fr&&fr.contentWindow){ m.src='mm-host'; fr.contentWindow.postMessage(m,'*'); } }
function link(){ if(linked) return; const b=window.MMChannel&&window.MMChannel.bridge;
  if(b&&b.onPackBuilder&&b.onPackBuilder.connect){ b.onPackBuilder.connect((name,payload)=>toFrame({type:'packBuilder',name,payload})); linked=true; } }
function anyOn(stack){ return !!stack && Object.keys(stack).some(k=>stack[k]&&stack[k].on); }
async function mount(){ if(fr) return; const host=$('headshot-layers-body'); if(!host) return;
  let init={}; try{ const [st,pr]=await Promise.all([call('getLayerStack'),call('listPresets')]); init={stack:st,custom:(pr&&pr.custom)||[]}; }catch(e){}
  if(fr) return;
  fr=document.createElement('iframe'); fr.id='combo-frame'; fr.title='Headshot layers';
  fr.setAttribute('style','display:block;width:100%;min-height:720px;height:720px;border:0;background:transparent;border-radius:10px');
  fr.src='combo/index.html?view=controls&embed=bloodfx#init='+encodeURIComponent(JSON.stringify(init));
  host.appendChild(fr); link(); }
function sync(){ const onBlood=(document.body.dataset.mod||'bloodfx')==='bloodfx';
  document.body.classList.toggle('combo-on', false);   // never cover the main area
  const sec=$('sec-headshot-layers');
  if(window.MM_BUILDER_ON){ if(sec) sec.hidden=true; return; }   // 1.3.0 rc3: the Blood FX builder carries the headshot layers
  if(sec) sec.hidden=!onBlood;
  if(onBlood) mount();
  if(fr) fr.hidden=!onBlood; }
/* 1.8.2: Install Kill FX / Undo after a Pack Builder or Combo build that wrote a checked Kill FX timecycle
   (<out>/killfx/timecycle_mods_4.xml). Same bridge path as the Kill FX tab: installKillFlash backs up the first
   original (SHA256 sidecar, never overwritten) and writes the checked copy; undoKillFlash puts the original back. */
const KF={file:'',base:'',applied:false,busy:false,msg:'',err:''};
const kfxEsc=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function kfxOffer(p){ const k=p&&p.killfx; return !!(p&&p.ok&&k&&k.ok!==false&&k.file&&k.checked); }
function kfxBridge(){ return window.MM&&window.MM.bridge; }
async function kfxInstall(file){ const b=kfxBridge(); if(!b||!b.installKillFlash) return {ok:false,error:'Install needs the ModMaker Pro app.'};
  let r=await b.installKillFlash({path:file});
  if(r&&r.code==='no_timecycle'&&b.pickTimecycleFile){ let p=null; try{ p=await b.pickTimecycleFile(); }catch(e){ p=null; }
    if(p&&p.ok&&p.path) r=await b.installKillFlash({path:file,target:p.path}); else if(p&&p.error) r=p; }
  return r||{ok:false,error:'No answer from the app.'}; }
async function kfxUndo(){ const b=kfxBridge(); if(!b||!b.undoKillFlash) return {ok:false,error:'Undo needs the ModMaker Pro app.'}; return (await b.undoKillFlash())||{ok:false,error:'No answer from the app.'}; }
function kfxHtml(){ if(!KF.file) return '';
  let h='<div class="kfx-pb" id="kfx-pb">';
  if(KF.err) h+='<div class="msg err">'+kfxEsc(KF.err)+'</div>';
  if(KF.msg) h+='<span class="dim">'+kfxEsc(KF.msg)+'</span> ';
  if(KF.applied) h+='<button type="button" class="btn sm" data-kfx-act="undo"'+(KF.busy?' disabled':'')+'>'+(KF.busy?'Restoring…':'Undo Kill FX (restore original)')+'</button>';
  else h+='<button type="button" class="btn sm primary" data-kfx-act="install"'+(KF.busy?' disabled':'')+'>'+(KF.busy?'Backing up and installing…':'Install Kill FX')+'</button>'
    +' <span class="dim">Backs up your original timecycle_mods_4.xml first. Undo anytime.</span>';
  return h+'</div>'; }
function kfxPaint(){ if(!KF.file) return; setStatus(KF.base+kfxHtml(), false); toFrame({type:'combo.killfx',state:{file:KF.file,applied:KF.applied,busy:KF.busy,msg:KF.msg,err:KF.err}}); }
async function kfxAct(act){ if(KF.busy||!KF.file) return; KF.busy=true; KF.err=''; kfxPaint();
  let r; try{ r=act==='undo'?await kfxUndo():await kfxInstall(KF.file); }catch(e){ r={ok:false,error:String(e&&e.message||e)}; }
  KF.busy=false;
  if(r&&r.ok){ KF.applied=act!=='undo'; KF.msg=act==='undo'?'Original restored. Your game has its normal kill effect again.':'Kill FX installed in your game. Start FiveM again to see it.'; }
  else { KF.err=String((r&&r.error)||(act==='undo'?'Undo failed. Your backup is kept.':'Install failed.'));
    if(act!=='undo'&&!/untouched/i.test(KF.err)) KF.err+=' Your original is untouched.'; }
  kfxPaint(); }
document.addEventListener('click',e=>{ const t=e.target&&e.target.closest&&e.target.closest('[data-kfx-act]'); if(!t||!t.closest('#headshot-export-status')) return; e.preventDefault(); kfxAct(t.dataset.kfxAct); });
function setStatus(html, err){ let el=$('headshot-export-status');
  if(!html){ if(el) el.remove(); return; }
  if(!el){ el=document.createElement('div'); el.id='headshot-export-status'; el.className='note';
    const host=$('headshot-layers-body'); if(host) host.appendChild(el); }
  el.className='note'+(err?' err':''); el.innerHTML=html; }
window.addEventListener('message',e=>{ const m=e.data||{}; if(m.src!=='mm-combo'||!fr||e.source!==fr.contentWindow) return;
  if(m.type==='combo.stack'){ clearTimeout(sendT); sendT=setTimeout(()=>call('setLayerStack',m.stack).catch(()=>{}),250); }
  else if(m.type==='combo.savePreset'){ call('setLayerStack',m.stack||{}).then(()=>call('savePreset',m.name||'Headshot Pack'))
      .then(r=>{ if(r&&r.preset) toFrame({type:'combo.savedPreset',preset:r.preset});
        else toFrame({type:'combo.savedPreset',error:(r&&r.error)||'save failed'}); })
      .catch(err=>toFrame({type:'combo.savedPreset',error:String(err&&err.message||err)})); }
  else if(m.type==='combo.export'){ /* frame asked to export → Blood FX Export (licence applies) */
    clearTimeout(sendT); link();
    if(window.MM&&typeof window.MM.doExport==='function'){ window.MM.doExport(); toFrame({type:'combo.export',result:{ok:true,pending:true,via:'bloodfx'}}); }
    else call('exportPack',m.name,!!m.saveAsPreset,m.stack||{}).then(r=>toFrame({type:'combo.export',result:r||{ok:false,error:'no answer'}}))
      .catch(err=>toFrame({type:'combo.export',result:{ok:false,error:String(err&&err.message||err)}})); }
  else if(m.type==='combo.killfxInstall'||m.type==='combo.killfxUndo'){ kfxAct(m.type==='combo.killfxUndo'?'undo':'install'); }
  else if(m.type==='combo.ready'){ /* frame booted */ } });
async function layersOn(){ try{ return anyOn(await call('getLayerStack')); }catch(e){ return false; } }
async function exportViaBloodFx(name, saveAsPreset){ link();
  return call('exportPack', name||'', !!saveAsPreset, null); }
function place(){ const sec=$('sec-headshot-layers'), ps=$('panel-scroll');   // once, before the frame mounts (moving an iframe reloads it)
  if(sec&&ps&&sec.parentElement===ps&&!fr) ps.appendChild(sec); }
function init(){ place(); new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['data-mod']});
  // Old deep-link ?tab=combo now opens Blood FX with the layers section expanded.
  if(new URLSearchParams(location.search).get('tab')==='combo'&&window.MMTracers) window.MMTracers.setMod('bloodfx');
  sync(); document.body.dataset.combo='1';
  window.MMCombo={sync,frame:()=>fr,call,layersOn,exportViaBloodFx,anyOn,setStatus,kfx:KF,kfxAct,kfxOffer};
  // Blood FX Export: when any headshot layer is on, build through the gated combo path (same licence / 2-hour trial).
  if(window.MM&&window.MM.hook){ window.MM.hook('beforeClassicExport', async ()=>{
    if(!(await layersOn())) return; // fall through to classic Blood FX
    return false; // signal divert (see wrap below)
  }); }
  wrapDoExport(); }
function wrapDoExport(){ const MM=window.MM; if(!MM||MM._comboExportWrapped) return; MM._comboExportWrapped=true;
  const orig=MM.doExport; if(typeof orig!=='function') return;
  MM.doExport=async function(){ const PR=window.MMPress; if(MM.S&&MM.S.exporting) return PR&&PR.end('busy');
    if(PR) PR.ensure(PR.barTool(),'','resume');
    // Licence / onboarding gate (same as classic): beforeExport opens Activate when needed.
    if(typeof MM.fire==='function' && MM.fire('beforeExport')===false) return PR&&PR.end(PR.gate());
    let on=false; try{ on=!window.MM_BUILDER_ON&&await layersOn(); }catch(e){ on=false; }   // the builder ships its layers on the Blood FX export
    if(!on){ // classic Blood FX path (re-run beforeExport is idempotent when already cleared)
      // Call orig but skip its own beforeExport by temporarily no-op'ing? orig calls beforeExport again.
      // Safe: gate already passed; calling orig re-checks the same gate.
      return orig.apply(this, arguments); }
    // Headshot layers on → Pack Builder path, gated in Python (ComboBridge.exportPack).
    const name=(MM.S&&MM.S.params&&MM.S.params['pack-name'])||'Headshot Pack';
    if(MM.closeDialog) MM.closeDialog();
    const bar=document.getElementById('export-bar'); if(bar) bar.classList.remove('done','fail');
    if(MM.showExportRow) MM.showExportRow(false);
    if(MM.setExportBusy) MM.setExportBusy(true,'Exporting…');
    link(); if(PR) PR.sent();
    try{
      const r=await call('exportPack', String(name), false, null);
      if(r&&r.ok===false){ if(MM.setExportBusy) MM.setExportBusy(false);
        const text=(r.error||r.message||"The pack didn't save.");
        if(r.code==='update_required'){ if(typeof MM.showUpdateRequired==='function') MM.showUpdateRequired(r); else if(typeof MM.lineMsg==='function') MM.lineMsg('app-msg','Update required. Install the latest ModMaker Pro to export.'); return; }
        if((r.code==='license_required'||r.code==='signup_required')&&typeof MM.fire==='function'){ MM.fire('licenseRequired',r); return; } // Batch 1 A2: one gate for both
        if(window.MMFail&&MMFail.preflight(r,'export')) return;   // 1.8.9
        if(r.code==='bundle_mismatch'&&window.MMFail&&MMFail.route(r,{kind:'export'})) return; // 1.8.8: ModMaker's own files, not the design
        if(typeof MM.lineMsg==='function') MM.lineMsg('app-msg', text);
        setStatus('<b>Not exported:</b> '+String(text).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])), true);
        toFrame({type:'combo.export',result:r}); return; }
      toFrame({type:'combo.export',result:r||{ok:true}});
      setStatus('<b>Building…</b> <span class="dim">headshot layers · same licence check as Blood FX</span>', false);
    }catch(e){ if(MM.setExportBusy) MM.setExportBusy(false);
      if(e&&(e.code==='update_required'||(e.data&&e.data.code==='update_required'))){ if(typeof MM.showUpdateRequired==='function') MM.showUpdateRequired(e.data||e); return; }
      if(typeof MM.showError==='function') MM.showError(e); }
  };
  // Pack Builder done → mirror classic export UI
  const tryLinkDone=()=>{ const b=window.MMChannel&&window.MMChannel.bridge;
    if(!b||!b.onPackBuilder||!b.onPackBuilder.connect||b._comboDoneLinked) return;
    b._comboDoneLinked=true;
    b.onPackBuilder.connect((name,payload)=>{
      if(name==='packBuilder.done'){ const p=payload||{};
        if(MM.setExportBusy) MM.setExportBusy(false);
        if(p.ok){ const bar=document.getElementById('export-bar'); if(bar){ bar.classList.remove('fail'); bar.classList.add('done'); }
          if(MM.showExportRow) MM.showExportRow(true);
          const path=document.getElementById('out-path'); if(path&&p.outDir){ path.textContent=p.outDir; path.title=p.outDir; }
          const note=document.getElementById('export-note'); if(note){ note.className='note ok';
            note.innerHTML=(window.MM&&MM.ic?MM.ic('check',13,2.2):'')+'<span id="export-note-text">Exported · headshot layers pack verified</span>'; }
          KF.file=''; KF.applied=false; KF.msg=''; KF.err='';
          KF.base='<b>Pack saved.</b> <span class="dim">'+kfxEsc(p.outDir||'')+'</span>';
          if(kfxOffer(p)){ KF.file=String(p.killfx.file); KF.base+='<br><span class="dim">Kill FX timecycle: '+kfxEsc(p.killfx.file)+'</span>'; kfxPaint(); }
          else setStatus(KF.base, false);
          MM.S.lastExport={folder:p.outDir,verified:true,files:[]}; }
        else { setStatus('<b>Not exported:</b> '+(p.error||'the build failed'), true);
          if(typeof MM.lineMsg==='function') MM.lineMsg('app-msg', p.error||'the build failed'); }
      } else if(name==='packBuilder.progress'){ setStatus('<b>Building…</b> <span class="dim">'+(payload&&payload.line||payload&&payload.step||'')+'</span>', false); }
    }); };
  const waitLink=()=>{ if(window.MMChannel&&window.MMChannel.bridge) tryLinkDone(); else setTimeout(waitLink,80); }; waitLink();
}
const wait=()=>{ if(window.MM&&document.body.dataset.ready==='1') init(); else setTimeout(wait,60); }; wait();
})();
