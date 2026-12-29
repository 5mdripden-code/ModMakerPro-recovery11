/* 1.3.0 Combo Controls inside the app: view buttons, colour picker, recipe import, export status.
   Views are the design kit's ?view= pages; the stack is kept by host-bridge.js across them. */
(function(){var B=window.bridge,Q=new URLSearchParams(location.search),NK='mm.combo.name',SK='mm.combo.status',status=null,kfx=null,base='';
try{status=JSON.parse(sessionStorage.getItem(SK)||'null')}catch(e){}
function name(){var i=document.getElementById('cr-name');if(i&&i.value.trim())return i.value.trim();try{return sessionStorage.getItem(NK)||''}catch(e){return ''}}
function go(view,extra){var q=new URLSearchParams();q.set('view',view);var em=new URLSearchParams(location.search).get('embed');if(em)q.set('embed',em);var n=name();if(n)q.set('name',n);Object.keys(extra||{}).forEach(function(k){q.set(k,extra[k])});
 location.search='?'+q.toString()}
/* 1.8.2: Install Kill FX / Undo after a build that wrote a checked Kill FX timecycle. The host (combo-tab.js) runs
   installKillFlash / undoKillFlash (first-original backup with SHA256 sidecar) and posts the state back. */
function kfxOffer(p){var k=p&&p.killfx;return!!(p&&p.ok&&k&&k.ok!==false&&k.file&&k.checked)}
function kfxHtml(){if(!kfx)return'';var h='<div class="kfx-pb">';if(kfx.err)h+='<div class="msg err">'+esc(kfx.err)+'</div>';if(kfx.msg)h+='<span class="dim">'+esc(kfx.msg)+'</span> ';
 h+=kfx.applied?'<button type="button" class="btn sm" data-kfx-act="undo"'+(kfx.busy?' disabled':'')+'>'+(kfx.busy?'Restoring…':'Undo Kill FX (restore original)')+'</button>'
  :'<button type="button" class="btn sm primary" data-kfx-act="install"'+(kfx.busy?' disabled':'')+'>'+(kfx.busy?'Backing up and installing…':'Install Kill FX')+'</button> <span class="dim">Backs up your original timecycle_mods_4.xml first. Undo anytime.</span>';
 return h+'</div>'}
document.addEventListener('click',function(e){var t=e.target&&e.target.closest&&e.target.closest('[data-kfx-act]');if(!t||!kfx||kfx.busy)return;e.preventDefault();
 kfx.busy=true;kfx.err='';setStatus({html:base+kfxHtml(),kfx:kfx,base:base});B.post({type:t.dataset.kfxAct==='undo'?'combo.killfxUndo':'combo.killfxInstall',file:kfx.file})});
function setStatus(s){status=s;try{sessionStorage.setItem(SK,JSON.stringify(s))}catch(e){}paint()}
function esc(t){return String(t).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function paint(){var sb=document.getElementById('sb');if(!sb)return;var el=document.getElementById('cr-status');
 if(!status){if(el)el.remove();return}
 if(!el){el=document.createElement('div');el.id='cr-status';sb.appendChild(el)}
 el.className='note cr-status'+(status.err?' err':'');el.innerHTML=status.html;
 var b=document.getElementById('cr-export');if(b){b.disabled=!!status.busy;b.textContent=status.busy?'Building…':'Export pack'}
 var s=document.getElementById('cr-save-preset');if(s)s.disabled=!!status.busy}
new MutationObserver(function(){if(status&&!document.getElementById('cr-status'))paint()}).observe(document.body,{childList:true,subtree:true});
document.addEventListener('input',function(e){if(e.target.id==='cr-name'){try{sessionStorage.setItem(NK,e.target.value)}catch(_){}
 var sh=document.querySelector('.sheet');if(sh)sh.textContent=sh.textContent.replace(/^PACK  .*/,'PACK  '+(e.target.value.trim()||'Combo Pack'))}});
document.addEventListener('click',function(e){var t=e.target.closest('[data-go],[data-preset],#cr-export,#cr-save,[data-ck],.drop');if(!t)return;
 if(t.dataset.go){e.preventDefault();go(t.dataset.go,t.dataset.save?{save:'1'}:{});return}
 if(t.dataset.preset){go('controls',{preset:t.dataset.preset});return}
 if(t.id==='cr-save'){e.preventDefault();t.querySelector('.tg').classList.toggle('on');return}
 if(t.dataset.ck){pick(t.dataset.cl,t.dataset.ck);return}
 if(t.id==='cr-save-preset'){var n=name()||'Headshot Pack';try{sessionStorage.setItem(NK,n)}catch(_){}
  B.post({type:'combo.savePreset',name:n,stack:B.getLayerStack()});setStatus({html:'<b>Saving preset…</b>'});return}
 if(t.id==='cr-export'){ /* RC1c: no separate Combo export — ask the host to run Blood FX Export */
  B.post({type:'combo.export',name:name()||'Headshot Pack',saveAsPreset:!!document.querySelector('#cr-save .tg.on'),stack:B.getLayerStack()});
  setStatus({busy:true,html:'<b>Using Export blood FX…</b> <span class="dim">same licence check</span>'});return}
 if(t.classList.contains('drop'))file()},true);
function pick(l,k){var cur=B.getLayerStack()[l].k[k],i=document.createElement('input');i.type='color';i.className='cr-pick';i.value=String(cur).toLowerCase();
 i.dataset.l=l;i.dataset.k=k;document.body.appendChild(i);i.addEventListener('change',function(){setTimeout(function(){i.remove()},0)});i.click()}
function load(text,fname){var r=B.loadRecipe(text);if(!r.ok){setStatus({err:true,html:esc(r.error)});return}setStatus(null);go('import',{src:r.name||fname||'recipe.json'})}
function file(){var i=document.createElement('input');i.type='file';i.accept='.json,application/json';i.onchange=function(){var f=i.files[0];if(!f)return;var fr=new FileReader();fr.onload=function(){load(fr.result,f.name)};fr.readAsText(f)};i.click()}
document.addEventListener('dragover',function(e){var d=e.target.closest&&e.target.closest('.drop');if(d){e.preventDefault();d.classList.add('over')}});
document.addEventListener('dragleave',function(e){var d=e.target.closest&&e.target.closest('.drop');if(d)d.classList.remove('over')});
document.addEventListener('drop',function(e){var d=e.target.closest&&e.target.closest('.drop');if(!d)return;e.preventDefault();var f=e.dataTransfer.files[0];if(!f)return;var fr=new FileReader();fr.onload=function(){load(fr.result,f.name)};fr.readAsText(f)});
window.addEventListener('message',function(e){var m=e.data||{};if(m.src!=='mm-host')return;
 if(m.type==='combo.export'){var r=m.result||{};if(!r.ok)setStatus({err:true,html:'<b>Not exported:</b> '+esc(r.error||'unknown error')});
  else{if(r.savedPreset)B.addCustom([r.savedPreset]);setStatus({busy:true,jobId:r.jobId,html:'<b>Queued '+esc(r.name||'')+'</b> <span class="dim">'+(r.position>1?'waits for '+(r.position-1)+' export(s)':'starting')+'</span>'})}}
 else if(m.type==='packBuilder'){var p=m.payload||{};if(status&&status.jobId&&p.jobId&&p.jobId!==status.jobId)return;
  if(m.name==='packBuilder.progress')setStatus({busy:true,jobId:status&&status.jobId,html:'<b>Building…</b> <span class="dim">'+esc(p.line||p.step||'')+'</span>'});
  else if(m.name==='packBuilder.done'){if(p.ok){kfx=kfxOffer(p)?{file:String(p.killfx.file),applied:false,busy:false,msg:'',err:''}:null;
   base='<b>Pack saved.</b> <span class="dim">'+esc(p.outDir||'')+'</span>'+(p.killfx&&p.killfx.file?'<br><span class="dim">Kill FX timecycle: '+esc(p.killfx.file)+'</span>':p.killfx&&p.killfx.missing?'<br><span class="dim">Kill FX not written: choose your timecycle_mods_4.xml on the Kill FX tab.</span>':p.killfx&&p.killfx.ok===false?'<br><span class="dim">Kill FX not written: '+esc(p.killfx.error||'see the Kill FX tab')+' The blood pack itself is fine.</span>':'')
    +(kfx?'':'<br><span class="dim">Nothing was installed. Install it from the folder when you are ready.</span>');setStatus({html:base+kfxHtml(),kfx:kfx,base:base})}
   else setStatus({err:true,html:'<b>Not exported:</b> '+esc(p.error||'the build failed')})}}
 else if(m.type==='combo.killfx'){var ks=m.state||{};if(kfx&&ks.file===kfx.file){kfx=ks;setStatus({html:base+kfxHtml(),kfx:kfx,base:base})}}
 else if(m.type==='combo.presets'){B.addCustom(m.custom||[])}
 else if(m.type==='combo.savedPreset'){if(m.preset)B.addCustom([m.preset]);setStatus({html:'<b>Preset saved.</b> <span class="dim">'+(m.preset&&m.preset.name||'')+'</span>'})}});
if(status&&status.busy&&!status.jobId)setStatus(null);   // a click that never reached the host
if(status&&status.kfx){kfx=status.kfx;kfx.busy=false;base=status.base||'';status.html=base+kfxHtml()}   // 1.8.2: keep Install / Undo working after a view change
setTimeout(paint,200);})();
