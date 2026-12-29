/* Blood FX › Particles step. Category dropdown first, that category's presets directly under it,
   then the fine motion controls. Coins (the gold star coin; the Bitcoin / Litecoin designs were retired in 1.7.5, preset ids kept for saved designs) and Money (cash) are separate categories.
   Confetti / Classic is the default. A preset applies at once and the simulator keeps the picture. */
'use strict';
(function(){
let M,$,FS={};
const ctl=id=>(window.MM_CONTROLS||{})[id]||{min:0.1,max:0.8,default:0.3};
const TYPES=[
 {id:'none',name:'None',sub:'No pictures',img:"data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='28' height='28'/>",hint:'Picture particles stay off.',feat:''},
 {id:'confetti',name:'Confetti',sub:'Colour on glitter and sparks',img:'shapes/particles/confetti.png',hint:'Confetti is a colour on the glitter and the sparks already in the template. It does not add a picture.',feat:'particles.confetti'},
 {id:'glitter',name:'Glitter',sub:'Colour on the glitter layer',img:'shapes/particles/v2/gold-flake.png',hint:'Glitter colour, amount and size edit the glitter already in the template.',feat:'particles.glitter'}];
const HIDDEN={bubbles:1,snowflakes:1,coins:1,money:1,'custom-png':1};
const DROPPED_NOTE='That picture was removed. Confetti is a colour on the glitter and the sparks. The name tag is unchanged.';
const LAYERS={bubbles:3,snowflakes:2,confetti:3};
const PRESETS=[
 {id:'confetti-clean',name:'Classic',cat:'confetti',img:'shapes/particles/confetti.png',slot:'confetti',v:{g:1,f:100,s:1,spin:360,sz:0.3,size:0.3,op:100,fan:140,m:'fall'}},
 {id:'confetti-pastel',name:'Pastel',cat:'confetti',img:'shapes/particles/confetti.png',slot:'confetti',v:{g:0.55,f:80,s:0.7,spin:200,sz:0.45,size:0.22,op:100,fan:100,m:'fall'}},
 {id:'confetti-gold',name:'Gold',cat:'confetti',img:'shapes/particles/confetti.png',slot:'confetti',v:{g:1.1,f:90,s:1.1,spin:420,sz:0.2,size:0.38,op:100,fan:160,m:'fall'}},
 {id:'confetti-rainbow',name:'Rainbow',cat:'confetti',img:'shapes/particles/confetti.png',slot:'confetti',v:{g:0.8,f:160,s:1.4,spin:480,sz:0.55,size:0.24,op:100,fan:220,m:'fall'}},
 {id:'bubbles-soap',name:'Soap',cat:'bubbles',img:'shapes/particles/v2/bubble.png',slot:'bubbles',sprite:'bubble',v:{g:0.4,f:70,s:0.6,spin:40,sz:0.25,size:0.44,op:100,fan:80,m:'float'}},
 {id:'bubbles-neon',name:'Neon',cat:'bubbles',img:'shapes/particles/v2/bubble.png',slot:'bubbles',sprite:'bubble',v:{g:0.3,f:120,s:0.9,spin:80,sz:0.4,size:0.32,op:100,fan:120,m:'float'}},
 {id:'bubbles-slow',name:'Slow Float',cat:'bubbles',img:'shapes/particles/v2/bubble.png',slot:'bubbles',sprite:'bubble',v:{g:0.15,f:40,s:0.35,spin:20,sz:0.35,size:0.5,op:100,fan:60,m:'float'}},
 {id:'snowflakes-soft',name:'Soft',cat:'snowflakes',img:'shapes/particles/v2/snowflake.png',slot:'snowflakes',sprite:'snowflake',v:{g:0.35,f:60,s:0.45,spin:30,sz:0.25,size:0.38,op:100,fan:80,m:'fall'}},
 {id:'snowflakes-flurry',name:'Flurry',cat:'snowflakes',img:'shapes/particles/v2/snowflake.png',slot:'snowflakes',sprite:'snowflake',v:{g:0.7,f:140,s:0.8,spin:50,sz:0.4,size:0.24,op:100,fan:160,m:'fall'}},
 {id:'snowflakes-drift',name:'Drift',cat:'snowflakes',img:'shapes/particles/v2/snowflake.png',slot:'snowflakes',sprite:'snowflake',v:{g:0.2,f:50,s:0.35,spin:20,sz:0.3,size:0.46,op:100,fan:60,m:'float'}},
 {id:'glitter-gold',name:'Gold',cat:'glitter',img:'shapes/particles/v2/gold-flake.png',slot:'glitter',sprite:'gold-flakes',v:{g:0.4,f:120,s:0.8,spin:0,sz:0.35,size:0.2,op:100,fan:180,m:'fall'}},
 {id:'glitter-silver',name:'Silver',cat:'glitter',img:'shapes/particles/v2/glint.png',slot:'glitter',sprite:'glints',v:{g:0.5,f:100,s:0.7,spin:0,sz:0.2,size:0.16,op:100,fan:150,m:'fall'}},
 {id:'glitter-holo',name:'Holo',cat:'glitter',img:'shapes/particles/v2/glint.png',slot:'glitter',sprite:'glints',v:{g:0.3,f:150,s:1,spin:180,sz:0.55,size:0.22,op:100,fan:200,m:'fall'}},
 {id:'coins-bitcoin',name:'Coin Rain',cat:'coins',img:'shapes/particles/coin.png',slot:'coins',design:'star-coin',v:{g:1.2,f:120,s:1.2,spin:540,sz:0.2,size:0.28,op:100,fan:130,m:'fall'}},
 {id:'coins-mixed',name:'Coin Shower',cat:'coins',img:'shapes/particles/coin.png',slot:'coins',design:'star-coin',v:{g:1,f:150,s:1.4,spin:400,sz:0.35,size:0.24,op:100,fan:170,m:'fall'}},
 {id:'money-rain',name:'Cash Rain',cat:'money',img:'shapes/particles/cash-usd-tilt.png',slot:'cash',design:'cash-usd-tilt',v:{g:0.6,f:140,s:0.8,spin:180,sz:0.25,size:0.38,op:100,fan:110,m:'fall'}},
 {id:'money-burst',name:'Burst',cat:'money',img:'shapes/particles/cash-stack.png',slot:'cash',design:'cash-stack',v:{g:1.4,f:70,s:1.6,spin:90,sz:0.15,size:0.46,op:100,fan:200,m:'fall'}},
 {id:'png-gentle',name:'Gentle',cat:'custom-png',img:'shapes/particles/v2/glint.png',v:{g:0.5,f:60,s:0.6,spin:80,sz:0.2,size:0.28,op:100,fan:90,m:'fall'}},
 {id:'png-burst',name:'Burst',cat:'custom-png',img:'shapes/particles/v2/glint.png',v:{g:1.3,f:160,s:1.8,spin:200,sz:0.4,size:0.32,op:100,fan:240,m:'fall'}},
 {id:'png-spin',name:'Spin',cat:'custom-png',img:'shapes/particles/v2/glint.png',v:{g:0.8,f:90,s:1,spin:540,sz:0.3,size:0.3,op:100,fan:140,m:'fall'}}];
const live=k=>FS[k]==='live';
const P=()=>M.S.params;
const send=(id,v)=>M.setParam(id,v,{final:true,noHistory:true});
function rawCategory(){ const p=P(); if(p['particles-on']===false) return 'none'; if(p['particle-category']) return p['particle-category'];
  if(p['particle-custom-png']) return 'custom-png';
  if(p['particle-kind']==='money') return String(p['particle-design']||'').indexOf('cash')===0?'money':'coins';
  return p['particle-kind']||'confetti'; }
function category(){ const cat=rawCategory(); return HIDDEN[cat]?'confetti':cat; }
function state(){ const p=P(); const raw=p['particle-picks'];
  if(Array.isArray(raw)&&raw.length){ const i=Math.max(0,Math.min(raw.length-1,+p['particle-edit']||0)); const pick=raw[i]||raw[0];
    return {cat:pick.cat,preset:pick.preset||null,design:pick.design||null,png:pick.png||(pick.cat==='custom-png'?p['particle-png']:null)}; }
  return {cat:category(),preset:p['particle-preset']||null,design:p['particle-design']||null,png:p['particle-png']||null}; }
function presetsFor(cat){ return PRESETS.filter(p=>p.cat===cat); }
function selectedCats(){ return [category()]; }
function renderMenu(){ const cat=category(), m=$('pv2-menu');
  m.innerHTML=TYPES.filter(t=>!HIDDEN[t.id]).map(t=>{ const ok=!t.feat||live(t.feat), sel=t.id===cat;
    return `<div class="pv2-opt${sel?' sel':''}${ok?'':' soon'}" role="option" id="pv2-opt-cat-${t.id}" data-cat="${t.id}" aria-selected="${sel}" aria-checked="${sel}" aria-disabled="${!ok}"><img src="${t.img}" alt="" width="28" height="28"><span class="pv2-ot"><b>${M.esc(t.name)}</b><small>${M.esc(t.sub)}</small></span>${ok?(sel?M.ic('check',15,2.4):''):'<span class="pt-tag">Soon</span>'}</div>`; }).join(''); }
function renderPresets(){ const s=state(), row=$('pv2-presets');
  row.innerHTML=presetsFor(s.cat).map(p=>{ const on=s.preset===p.id;
    return `<button type="button" class="pv2-card${on?' on':''}" role="option" id="pv2-preset-${p.id}" data-preset="${p.id}" aria-selected="${on}"><img src="${p.img}" alt=""><span><b>${M.esc(p.name)}</b><small>${on?'In the preview':'Click to preview'}</small></span></button>`; }).join(''); }
function render(){ if(!M) return; const s=state(), t=TYPES.find(x=>x.id===s.cat)||TYPES[0], pr=PRESETS.find(p=>p.id===s.preset);
  const cats=selectedCats(); const label=cats.map(id=>((TYPES.find(x=>x.id===id)||{}).name)||id).filter(Boolean).join(' + ');
  $('pv2-type-name').textContent=label||t.name; $('pv2-type-sub').textContent=pr?pr.name:t.sub;
  $('pv2-type-img').src=s.cat==='custom-png'&&s.png&&s.png.url?s.png.url:t.img;
  $('pv2-hint').textContent=HIDDEN[rawCategory()]?DROPPED_NOTE:t.hint;
  const phys=$('pv2-size-physics'); const burstKind=String(P()['glitter-kind']||P()['glitter-layer']||'glitter'); if(phys) phys.hidden=burstKind!=='png'&&burstKind!=='glitter';
  const optFor=s.cat==='glitter'||s.cat==='bubbles'||s.cat==='snowflakes'?s.cat:'';
  document.querySelectorAll('#pv2 .pv2-opts').forEach(e=>{ e.hidden=e.dataset.for!==optFor; });
  const look=$('pv2-look-sub'); if(look){ const title={bubbles:'Bubbles',snowflakes:'Snowflakes',glitter:'Glitter options','custom-png':'Custom PNG'}[s.cat]||'';
    look.hidden=!title; if(title) look.textContent=title; }
  const spin=$('particle-spin'); if(spin){ const l=spin.querySelector('.lab span'); if(l) l.textContent=s.cat==='coins'?'Coin spin':'Spin'; }
  const fok=live('particles.float'), fb=$('particle-motion')&&$('particle-motion').querySelector('[data-value="float"]');
  if(fb){ fb.setAttribute('aria-disabled',String(!fok)); fb.disabled=!fok; fb.innerHTML=fok?'Float':'Float <span class="pt-tag">Soon</span>';
    $('particle-motion').querySelectorAll('button').forEach(b=>{ const on=b.dataset.value===(P()['particle-motion']||'fall'); b.classList.toggle('on',on); b.setAttribute('aria-checked',on); }); }
  const custom=s.cat==='custom-png'; if($('pv2-png-row')) $('pv2-png-row').hidden=true;
  if($('pv2-spr-box')) $('pv2-spr-box').hidden=true; if($('pv2-opts-confetti')) $('pv2-opts-confetti').hidden=true; if($('pv2-opts-money')) $('pv2-opts-money').hidden=true;
  $('pv2-png').hidden=!custom; const tintOn=!!P()['particle-tint-on'];
  const tintLab=$('pv2-png-tint'); if(tintLab) tintLab.hidden=true;
  const f=s.png; $('pv2-png-name').textContent=f?f.name+(f.example?' (example)':''):'No PNG yet';
  $('pv2-png-img').hidden=!f||!f.url; if(f&&f.url) $('pv2-png-img').src=f.url;
  const tint=$('pv2-png-tint-input'); if(tint){ tint.hidden=true; if(document.activeElement!==tint){ const hex=String(P()['particle-tint']||P()['extra-sprite-tint']||'#FFFFFF'); if(/^#[0-9a-fA-F]{6}$/.test(hex)&&hex.toUpperCase()!=='#000000') tint.value=hex; } }
  const tintCk=$('pv2-tint-on'); if(tintCk) tintCk.checked=tintOn;
  const tintTx=$('pv2-tint-label'); if(tintTx) tintTx.textContent=tintOn?'Tint':'Original colors';
  const spray=P()['particle-spray']||'exit';
  document.querySelectorAll('#particle-spray button').forEach(b=>{ const on=b.dataset.value===spray; b.classList.toggle('on',on); b.setAttribute('aria-checked',on); });
  renderMenu(); renderPresets(); renderLayers(); renderEditTabs(); }
function gravityOf(p){ const g=+p['particle-gravity']; if(!(g>0)) return 'none'; if(p['particle-motion']==='float') return 'float'; return 'fall'; }
function pickSnapshot(cat, preset){ const p=P(), v=preset&&preset.v||{};
  return {cat:cat,preset:preset&&preset.id||null,design:(preset&&preset.design)||null,sprite:(preset&&preset.sprite)||null,
    png:cat==='custom-png'?p['particle-png']:null, size:v.size!=null?v.size:+p['particle-size']||ctl('particle-size').default, flow:v.f!=null?v.f:+p['particle-flow']||100,
    opacity:v.op!=null?v.op:+p['particle-opacity']||100, tint:String(p['extra-sprite-tint']||'#FFFFFF'),
    speed:v.s!=null?v.s:+p['particle-speed']||1, gravity:v.g!=null?v.g:+p['particle-gravity']||1,
    motion:(v.m==='float'||p['particle-motion']==='float')?'float':'fall', spin:v.spin!=null?v.spin:+p['particle-spin']||0}; }
function currentPicks(){ const raw=P()['particle-picks']; if(Array.isArray(raw)&&raw.length) return raw.slice(0,3);
  const cat=category(); return [pickSnapshot(cat, PRESETS.find(p=>p.id===P()['particle-preset'])||presetsFor(cat)[0])]; }
let pickLock=false;
function sendPicks(list, editAt){ pickLock=true; send('particle-picks', list);
  const edit=editAt!=null?Math.max(0, Math.min(list.length-1, editAt)):Math.max(0, Math.min(list.length-1, +P()['particle-edit']||0)); send('particle-edit', edit);
  const active=list[edit]; if(active){ send('particle-size', active.size); send('particle-flow', active.flow); send('particle-opacity', active.opacity);
    send('particle-speed', active.speed); send('particle-gravity', active.gravity); send('particle-motion', active.motion); send('particle-spin', active.spin);
    send('extra-sprite-tint', active.tint||'#FFFFFF');
    if(active.cat==='custom-png'){ send('particle-custom-png', true); if(active.png) send('particle-png', active.png); }
    previewPick(active); }
  pickLock=false; render(); }
function previewPick(active){ if(!active) return; const preset=PRESETS.find(p=>p.id===active.preset)||presetsFor(active.cat)[0]; if(preset) showInSim(preset); }
function layerCount(){ return 0; }
function budgetNow(keep){ const B=window.MMEventBudget; if(!B) return null; const n=layerCount(); const pics=n?Array.from({length:n},(_,i)=>category()+(i?i:'')):[];
  const sign=M.S.sign&&M.S.sign.path, lic=M.S.license||{};
  return B.assess({hasSign:!!sign, flashOn:+P()['flash-strength']!==0, glitterZero:+P()['glitter-amount']===0, pictures:pics, tagged:!!lic.tagged, keep:keep||P()['event-keep']||[]}); }
function renderLayers(){ const b=budgetNow(), el=$('pv2-layers'); if(el) el.textContent=b?b.label:'Layers 0/6';
  const note=$('pv2-drops'); if(!note) return; if(!b||!b.dropped||!b.dropped.length){ note.textContent=''; return; }
  const names={sp_glitter:'Stock glitter',sp_flash:'Flash',sp_smoke:'Smoke',sp_smoke_big:'Big smoke',sp_sparks:'Sparks'};
  const room=b.count<b.cap;
  note.innerHTML='Dropped to fit: '+b.dropped.map(id=>M.esc(names[id]||id)+(room?'':'')).join(', ')+(room?'':' — no room to bring one back.')
    +(room?b.dropped.map(id=>` <button type="button" class="link" data-keep="${id}">Keep ${M.esc(names[id]||id)}</button>`).join(''):''); }
function renderEditTabs(){ const row=$('pv2-edit-tabs'); if(!row) return; row.hidden=true; row.innerHTML=''; }
function mirrorSliderIntoPick(){ if(pickLock) return; const list=P()['particle-picks']; if(!Array.isArray(list)||!list.length) return;
  const i=Math.max(0, Math.min(list.length-1, +P()['particle-edit']||0)); const cur=list[i]; if(!cur) return;
  const next=Object.assign({}, cur, {size:+P()['particle-size'], flow:+P()['particle-flow'], opacity:+P()['particle-opacity'],
    speed:+P()['particle-speed'], gravity:+P()['particle-gravity'], motion:P()['particle-motion']||'fall', spin:+P()['particle-spin'],
    tint:String(P()['extra-sprite-tint']||cur.tint||'#FFFFFF')});
  if(next.size===cur.size&&next.flow===cur.flow&&next.opacity===cur.opacity&&next.speed===cur.speed&&next.gravity===cur.gravity&&next.motion===cur.motion&&next.spin===cur.spin&&next.tint===cur.tint) return;
  const copy=list.slice(); copy[i]=next; pickLock=true; send('particle-picks', copy); pickLock=false; }
let LIB=[];
async function renderLibrary(){ const box=$('pv2-library'); if(!box||!M.bridge.listParticleLibrary) return;
  try{ const r=await M.bridge.listParticleLibrary(); LIB=(r&&r.items)||[]; }catch(e){ LIB=[]; }
  box.hidden=!LIB.length; if(!LIB.length){ box.innerHTML=''; return; }
  box.innerHTML='<div class="lab2">My particles</div>'+LIB.map(it=>`<button type="button" class="pv2-lib-row" data-lib="${M.esc(it.id)}"><img src="${it.url||''}" alt=""><span><b>${M.esc(it.name)}</b><small>${M.esc(it.tint||'#FFFFFF')} · remove is beside</small></span></button><button type="button" class="link" data-lib-del="${M.esc(it.id)}">Remove</button>`).join(''); }
function showInSim(preset){ return; /* stock picture tiles are gone; My picture fills sp_glitter, never extra-sprite */ const p=P(); let url=preset.img, name=preset.slot||preset.cat;
  if(preset.cat==='custom-png'){ const f=p['particle-png']; if(!f||!f.url){ if(M.preview&&M.preview.dirty) M.preview.dirty(); return; } url=f.url; name=f.name||'png'; }
  const count=Math.min(24,Math.max(1,Math.round((+p['particle-flow']||100)/100*12)));
  const size=Math.max(ctl('particle-size').min,Math.min(ctl('particle-size').max,+p['particle-size']||ctl('particle-size').default));
  const file={name:String(name).split('/').pop(),url:url,path:url,hasTransparency:true};
  // Local only. The host already has the real PNG from the category; sending this preview path makes it reject the picture.
  M.setParam('extra-sprite',[{name:name,file:file,count:count,size_m:size}],{final:true,noHistory:true,silent:true});
  const speed=Math.max(0.1,Math.min(3,+p['particle-speed']||1));
  const op=Math.max(0.05,Math.min(1,(+p['particle-opacity']||100)/100));
  send('extra-sprite-dir',(p['particle-spray']||'exit')==='burst'?'random':'sparks'); send('extra-sprite-speed',speed); send('extra-sprite-gravity',gravityOf(p));
  send('extra-sprite-opacity',op); send('extra-sprite-fade-out',0.95);
  send('pictureThrowM',Math.max(0.2,Math.min(4,speed)));
  const spin=+p['particle-spin']||0; send('extra-sprite-spin',spin>0?'flip':'none'); if(spin>0) send('extra-sprite-spin-speed',Math.min(540,spin));
  if(M.replay) M.replay().catch(()=>{}); else if(M.preview&&M.preview.dirty) M.preview.dirty(); pullSpritesSoon(); }
async function pullSprites(){ if(!M||!M.bridge||!M.bridge.getParams) return; try{ const p=await M.bridge.getParams(); const pics=p&&p['extra-sprite']; if(!Array.isArray(pics)||!pics.length) return;
    const usable=pics.filter(s=>s&&s.file&&(s.file.url||s.file.url128)); if(!usable.length) return;
    M.setParam('extra-sprite', usable, {silent:true,noHistory:true}); }catch(e){} }
function pullSpritesSoon(){ setTimeout(pullSprites, 120); }
function applyPreset(preset){ if(!preset||!live((TYPES.find(t=>t.id===preset.cat)||{}).feat)) return;
  const raw=P()['particle-picks'];
  if(Array.isArray(raw)&&raw.length){ const i=Math.max(0,Math.min(raw.length-1,+P()['particle-edit']||0)); const next=raw.slice(); next[i]=pickSnapshot(preset.cat,preset); sendPicks(next); return; }
  const before=P()['particle-kind'];
  send('particle-category',preset.cat); send('particle-preset',preset.id);
  if(preset.cat==='custom-png') send('particle-custom-png',true);
  else { send('particle-custom-png',false);
    const kind=preset.cat==='coins'||preset.cat==='money'?'money':preset.cat;
    send('particle-kind',kind); send('particle-design',preset.design||null); send('particle-sprite',preset.sprite||null); }
  const v=preset.v; send('particle-gravity',v.g); send('particle-flow',v.f); send('particle-speed',v.s); send('particle-spin',v.spin); send('particle-size-var',v.sz);
  send('particle-size',v.size!=null?v.size:ctl('particle-size').default); send('particle-opacity',v.op!=null?v.op:100); send('particle-spread',v.fan!=null?v.fan:140);
  send('particle-motion',v.m==='float'&&live('particles.float')?'float':'fall');
  if(preset.cat==='glitter'&&+P()['glitter-amount']===0) send('glitter-amount',100);
  if(preset.cat!=='glitter'&&before==='glitter') send('glitter-amount',0);
  showInSim(preset); render(); }
function setCategory(cat){ if(cat==='none'){ send('particles-on', false); send('particle-picks', null); render(); return; }
  const t=TYPES.find(x=>x.id===cat); if(!t||(t.feat&&!live(t.feat))){ if(t) M.toast(t.name+' is coming soon','info',2000); return; }
  send('particles-on', true); send('particle-picks', null);
  const first=presetsFor(cat)[0]; if(first) applyPreset(first); }
function choose(el){ if(!el||el.getAttribute('aria-disabled')==='true') return; const cat=el.dataset.cat;
  setCategory(cat); close(); $('pv2-type-btn').focus(); }
let act=-1; const opts=()=>[...$('pv2-menu').querySelectorAll('.pv2-opt:not([aria-disabled="true"])')];
function open(){ renderMenu(); $('pv2-menu').hidden=false; $('pv2-type-btn').setAttribute('aria-expanded','true'); const o=opts(); act=Math.max(0,o.findIndex(x=>x.classList.contains('sel'))); focusOpt(); $('pv2-menu').focus(); }
function close(){ $('pv2-menu').hidden=true; $('pv2-type-btn').setAttribute('aria-expanded','false'); }
function focusOpt(){ const o=opts(); o.forEach((x,i)=>x.classList.toggle('act',i===act)); if(o[act]){ $('pv2-menu').setAttribute('aria-activedescendant',o[act].id); o[act].scrollIntoView({block:'nearest'}); } }
async function init(){ M=window.MM; $=M.$;
  try{ FS=await M.bridge.getFeatureStates()||{}; }catch(e){ FS={}; }
  document.body.classList.add('pv2-on');
  $('pv2-type-btn').addEventListener('click',()=>$('pv2-menu').hidden?open():close());
  $('pv2-menu').addEventListener('click',e=>choose(e.target.closest('.pv2-opt')));
  $('pv2-menu').addEventListener('keydown',e=>{ const o=opts(); if(e.key==='ArrowDown'){ act=Math.min(o.length-1,act+1); focusOpt(); } else if(e.key==='ArrowUp'){ act=Math.max(0,act-1); focusOpt(); }
    else if(e.key==='Home'){ act=0; focusOpt(); } else if(e.key==='End'){ act=o.length-1; focusOpt(); } else if(e.key==='Enter'||e.key===' ') choose(o[act]); else if(e.key==='Escape'){ close(); $('pv2-type-btn').focus(); } else return; e.preventDefault(); });
  document.addEventListener('pointerdown',e=>{ if(!$('pv2-menu').hidden&&!e.target.closest('#pv2-dd')) close(); });
  $('pv2-presets').addEventListener('click',e=>{ const b=e.target.closest('[data-preset]'); if(!b) return; const p=PRESETS.find(x=>x.id===b.dataset.preset); if(p) applyPreset(p); });
  $('particle-motion').addEventListener('click',e=>{ const b=e.target.closest('button'); if(b&&!b.disabled){ send('particle-motion',b.dataset.value); const pr=PRESETS.find(x=>x.id===P()['particle-preset']); if(pr) showInSim(pr); render(); } });
  const sprayBox=$('particle-spray'); if(sprayBox) sprayBox.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; send('particle-spray',b.dataset.value); const pr=PRESETS.find(x=>x.id===P()['particle-preset'])||presetsFor(category())[0]; if(pr) showInSim(pr); render(); });
  $('pv2-png-pick').addEventListener('click',async()=>{ try{ const r=await M.bridge.pickParticlePng(); if(r&&r.cancelled) return; if(r&&r.ok&&r.file){ send('particles-on',true); send('particle-picks',null); send('particle-category','custom-png'); send('particle-png',r.file); send('particle-custom-png',true); send('particle-tint-on',false); const pr=presetsFor('custom-png')[0]; if(pr) showInSim(pr); render(); pullSprites(); } else if(r&&r.error) M.toast(r.error,'err',3600); }catch(e){ M.showError(e); } });
  const tintCk=$('pv2-tint-on'); if(tintCk) tintCk.addEventListener('change',()=>{ send('particle-tint-on',!!tintCk.checked); render(); pullSprites(); });
  const tintIn=$('pv2-png-tint-input'); if(tintIn) tintIn.addEventListener('input',()=>{ const lab=$('pv2-png-tint'); if((lab&&lab.hidden)||tintIn.hidden) return; const hex=String(tintIn.value||'#FFFFFF').toUpperCase(); if(hex==='#000000') return; send('particle-tint-on',true); send('particle-tint',hex); if(M.preview&&M.preview.dirty) M.preview.dirty(); });
  const args=()=>{ const p=P(), cat=category(); return {particleCategory:cat,particleKind:p['particle-kind'],particlePreset:p['particle-preset']||null,particleDesign:p['particle-design']||null,particleSprite:p['particle-custom-png']?null:p['particle-sprite'],particlePng:p['particle-custom-png']&&p['particle-png']?p['particle-png'].path:null,particleMotion:{gravity:p['particle-gravity'],flow:p['particle-flow'],speed:p['particle-speed'],spin:p['particle-spin'],sizeVariation:p['particle-size-var'],motion:p['particle-motion'],size:p['particle-size'],opacity:p['particle-opacity'],spread:p['particle-spread'],spray:p['particle-spray']||'exit'}}; };
  M.hook('exportArgs',()=>args());
  const first=state(); if(!live((TYPES.find(t=>t.id===first.cat)||TYPES[0]).feat)) setCategory('confetti');
  else { const pr=PRESETS.find(p=>p.id===first.preset)||presetsFor(first.cat)[0];
    const pics=P()['extra-sprite']||[]; const hasUrl=pics.some(s=>s&&s.file&&(s.file.url||s.file.url128));
    if(pr&&!hasUrl) showInSim(pr); render(); }
  M.hook('derived',()=>{ const t=$('pv2-png-tint-input'); if(t&&document.activeElement!==t){ const hex=String(P()['particle-tint']||P()['extra-sprite-tint']||'#FFFFFF'); if(/^#[0-9a-fA-F]{6}$/.test(hex)) t.value=hex; }
    mirrorSliderIntoPick(); renderLayers(); renderEditTabs(); });
  const drops=$('pv2-drops'); if(drops) drops.addEventListener('click',e=>{ const b=e.target.closest('[data-keep]'); if(!b) return; const id=b.dataset.keep; const have=P()['event-keep']||[]; if(have.indexOf(id)>=0) return;
    const next=have.concat([id]); const trial=budgetNow(next); if(trial&&trial.refusedKeep&&trial.refusedKeep.indexOf(id)>=0){ M.toast('No room for that layer','info',1800); return; } send('event-keep', next); render(); });
  const lib=$('pv2-library'); if(lib) lib.addEventListener('click',async e=>{ const del=e.target.closest('[data-lib-del]'); if(del){ e.stopPropagation(); try{ await M.bridge.removeParticleLibrary(del.dataset.libDel); }catch(err){ M.showError(err); } renderLibrary(); return; }
    const row=e.target.closest('[data-lib]'); if(!row) return; const item=LIB.find(x=>x.id===row.dataset.lib); if(!item) return;
    send('particles-on', true); send('particle-picks', null); send('particle-category', 'custom-png');
    send('particle-png', {name:item.name, path:item.path, url:item.url}); send('particle-custom-png', true);
    const tint=String(item.tint||'').toUpperCase();
    if(tint&&tint!=='#000000'){ send('particle-tint-on', true); send('particle-tint', tint); }
    else send('particle-tint-on', false);
    if(item.size!=null) send('particle-size', item.size);
    const pr=presetsFor('custom-png')[0]; if(pr) showInSim(pr); render(); pullSprites(); });
  renderLibrary();
  window.MMParticlesV2={args,render,setCategory,applyPreset,open,close,state,category,features:()=>FS,TYPES,PRESETS};
}
const go=()=>{ if(window.MM&&document.body.dataset.ready==='1') init(); else setTimeout(go,60); }; go();
})();
