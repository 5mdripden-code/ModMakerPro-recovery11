/* ModMaker UI kit: Blood FX › Particles picker (ui-kit-spark-type.patch, 2026-10-23). One choice: Sparks | Confetti | Bubbles | Coins | Cash.
   - Drives the EXISTING substitution: bridge.setShapePreset(<type>|'none','sparks') fills / clears the engine's ONE added kill emitter (extra-sprite slot,
     TECHNIQUE-confetti-bubbles-visibility.md Method B). The engine ADDS that emitter on kills; stock blood and hit sparks stay.
   - Gating (gta engine facts, 12:49 AM PT): Confetti / Coins / Cash are enabled ONLY when the host sends caps.shapeTextures === true AND marks the type's
     listShapePresets item available:true (the host's shapes.json flag; no new cap). Bubbles stays Coming soon always (no negative gravity). Sparks always works.
     features.particleCoins / particleCash (default true) can only turn a type OFF; they never enable it.
   - The label is derived from the real state (extra-sprite slot), so it always matches what exports. param particle-type ('sparks'|'confetti'|'bubbles'|'coins'|'cash')
     goes to the host when caps.shapeTextures === true; exportPack({kind, particleType}); .mmconfig carries particleType (host).
   - Old configs / prefs: particle-type, particleType, sparkType, spark-type, spark_type; then old flags confetti / bubbles / bubble: true; then shape-sparks /
     look-sparks (confetti, confetti-pop, bubbles, bubble-float, coins, cash); then a preset extra-sprite; else Sparks. A type that is not ready falls back to Sparks.
   - Designs (Jay 2026-10-23 2:37 AM PT; ETH dropped 2:38 AM): Coins = star-coin (1.7.5: btc-coin / ltc-coin retired, they load as star-coin), Cash = cash-usd-tilt (default) | cash-usd-flat | cash-stack
     (shapes.json designs[]). One design at a time = one texture per pack: bridge.setShapePreset(type,'sparks',design). param particle-design (null for types
     without designs) goes to the host with particle-type; exportPack({kind, particleType, particleDesign}); .mmconfig carries particleDesign (host).
     Old configs: the v1 coin.png / cash.png in the slot (item.legacyPngs) or no design key -> the type's defaultDesign. */
'use strict';
(function(){
const TYPES=['sparks','confetti','bubbles','coins','cash'];
const NAME={sparks:'Sparks',confetti:'Confetti',bubbles:'Bubbles',coins:'Coins',cash:'Cash'};
const HINT={sparks:'Sparks fly off every hit.',confetti:'Confetti bursts out on kills. Hit sparks still fly.',bubbles:'Bubbles burst out on kills. Hit sparks still fly.',
  coins:'Coins burst out on kills. Hit sparks still fly.',cash:'Cash bills drift down on kills. Hit sparks still fly.'};
const ALIAS={sparks:'sparks',spark:'sparks',original:'sparks',default:'sparks',none:'sparks',stock:'sparks',
  confetti:'confetti','confetti-pop':'confetti',confetti_pop:'confetti',bubbles:'bubbles',bubble:'bubbles','bubble-float':'bubbles',bubble_float:'bubbles',
  coins:'coins',coin:'coins',cash:'cash',bill:'cash',bills:'cash',money:'cash'};
const EXPLICIT=['particle-type','particleType','particle_type','spark-type','sparkType','spark_type'];
const FLAGS=[['confetti','confetti'],['confetti-on','confetti'],['spark-confetti','confetti'],['sparks-confetti','confetti'],['bubbles','bubbles'],['bubble','bubbles'],['bubbles-on','bubbles'],['spark-bubbles','bubbles']];
const DKEYS=['particle-design','particleDesign','particle_design'];
const LEGACY=EXPLICIT.filter(k=>k!=='particle-type').concat(FLAGS.map(f=>f[0]),DKEYS.filter(k=>k!=='particle-design'));
const st={busy:false,sent:null,sentD:undefined,toastFor:null,rowFor:null};
let M,$;
const norm=v=>{ if(v==null||v==='') return null; if(typeof v==='object') v=v.id||v.type||v.name; return ALIAS[String(v).toLowerCase().trim()]||null; };
const items=()=>((window.ui&&window.ui.SH&&window.ui.SH.items)||[]);
const item=t=>items().find(i=>i.id===t&&i.spritePreset);
const fileIs=(x,png)=>{ png=String(png||''); return !!png&&(x.file.path===png||String(x.file.name||'')===png.split('/').pop()); };
const designs=t=>{ const it=item(t); return it&&Array.isArray(it.designs)?it.designs:[]; };
const defDesign=t=>{ const it=item(t), d=designs(t); return d.length?((it.defaultDesign&&d.find(x=>x.id===it.defaultDesign))?it.defaultDesign:d[0].id):null; };
const validDesign=(t,d)=>d!=null&&designs(t).some(x=>x.id===d)?d:null;
// the slot holds this type's picture: the preset png, one of its designs, or (old configs) one of its legacyPngs (v1 coin.png / cash.png)
const isPresetSprite=(x,t)=>{ const it=item(t); if(!it||!x||!x.file) return false;
  return fileIs(x,it.spritePreset.png)||designs(t).some(d=>fileIs(x,d.png))||(it.legacyPngs||[]).some(p=>fileIs(x,p)); };
const slotDesign=(x,t)=>{ const d=x&&x.file?designs(t).find(d=>fileIs(x,d.png)):null; return d?d.id:null; }; // null for a legacy png -> re-pick to the default
function mapType(p){ p=p||{};
  for(const k of EXPLICIT){ if(p[k]==null||p[k]==='') continue; return {type:norm(p[k])||'sparks',from:k}; }
  for(const [k,t] of FLAGS) if(p[k]===true||p[k]==='true'||p[k]===1) return {type:t,from:k};
  for(const k of ['shape-sparks','look-sparks']){ const t=norm(p[k]); if(t&&t!=='sparks') return {type:t,from:k}; }
  for(const x of (Array.isArray(p['extra-sprite'])?p['extra-sprite']:[])){ const t=x&&norm(x.name); if(t&&t!=='sparks'&&isPresetSprite(x,t)) return {type:t,from:'extra-sprite'}; }
  return {type:'sparks',from:null}; }
function mapDesign(p,t){ p=p||{}; if(!designs(t).length) return null; // explicit key, then the slot's picture, else the default (picked in pick())
  for(const k of DKEYS){ const d=validDesign(t,p[k]); if(d) return d; }
  for(const x of (Array.isArray(p['extra-sprite'])?p['extra-sprite']:[])){ const d=x&&norm(x.name)===t?slotDesign(x,t):null; if(d) return d; }
  return defDesign(t); }
function actual(p){ p=p||M.S.params;
  for(const x of (Array.isArray(p['extra-sprite'])?p['extra-sprite']:[])){ const t=x&&norm(x.name); if(t&&t!=='sparks'&&isPresetSprite(x,t)) return t; }
  return 'sparks'; }
function actualDesign(p){ p=p||M.S.params; const t=actual(p); if(!designs(t).length) return null;
  for(const x of (Array.isArray(p['extra-sprite'])?p['extra-sprite']:[])){ if(x&&norm(x.name)===t&&isPresetSprite(x,t)) return slotDesign(x,t); }
  return null; }
const dName=(t,d)=>{ const x=designs(t).find(x=>x.id===d); return x?x.name:''; };
function avail(t){ if(t==='sparks') return {ok:true};
  if(t==='bubbles') return {ok:false,why:'Coming soon: the engine can’t make things float up yet.'};
  const F=window.MM_FEATURES||{};
  if((t==='coins'&&F.particleCoins===false)||(t==='cash'&&F.particleCash===false)) return {ok:false,why:'Coming soon: switched off for now.'};
  if(!M||(M.S.caps||{}).shapeTextures!==true) return {ok:false,why:'Coming soon: waiting on the engine update.'};
  const it=item(t); if(!it||it.available!==true) return {ok:false,why:'Coming soon: not ready in the engine yet.'};
  return {ok:true}; }
const hostTakesType=()=>(M.S.caps||{}).shapeTextures===true;
function sendType(t){ M.S.params['particle-type']=t; if(st.sent===t) return; st.sent=t; if(hostTakesType()) Promise.resolve(M.bridge.setParam('particle-type',t)).catch(()=>{}); }
function sendDesign(d){ d=d||null; M.S.params['particle-design']=d; if(st.sentD===d) return; st.sentD=d; if(hostTakesType()) Promise.resolve(M.bridge.setParam('particle-design',d)).catch(()=>{}); }
async function pick(t,o){ o=o||{}; if(!TYPES.includes(t)||st.busy) return false;
  if(M.S.params['sparks-on']===false&&!o.force) return false;
  const a=avail(t); if(!a.ok){ if(!o.quiet) M.toast(`${NAME[t]}: ${a.why.replace(/^Coming soon: /,'coming soon. ')}`,'info',2400); return false; }
  // design: the asked one, else keep the current one when staying on this type, else the type's default (one texture per pack)
  const cur=actual(), curD=actualDesign(), d=designs(t).length?(validDesign(t,o.design)||(cur===t&&curD)||defDesign(t)):null;
  if(cur===t&&curD===d){ sendType(t); sendDesign(d); render(); return true; }
  const onlyDesign=cur===t&&d!=null;
  st.busy=true; const before=o.noHistory?null:M.snapshot();
  try{ const r=await (d?M.bridge.setShapePreset(t,'sparks',d):M.bridge.setShapePreset(t==='sparks'?'none':t,'sparks'))||{};
    if(r.ok===false){ if(!o.quiet) M.toast(r.error||`Could not switch to ${NAME[t]}`,'err',3000); return false; }
    M.applyParams(Object.assign(t==='sparks'?{'shape-sparks':null,'look-sparks':null}:{},r.params||{}),true);
    sendType(actual()); sendDesign(actualDesign()); if(before) M.pushHistory({kind:'all',prev:before});
    if(!o.quiet) M.toast(t==='sparks'?'Sparks only':onlyDesign?`${NAME[t]}: ${dName(t,d)}`:d?`${NAME[t]} (${dName(t,d)}) on kills`:`${NAME[t]} on kills`,'ok',1600);
    if(M.replay) M.replay().catch(()=>{}); else if(M.preview&&M.preview.dirty) M.preview.dirty();
    return true;
  }catch(e){ if(!o.quiet) M.showError(e); return false; }
  finally{ st.busy=false; render(); } }
// ---- Throw distance (Jay 2026-10-23 1:10 AM PT via manager; SPEC-spark-spread-and-sim-calibration.md §2b). Metres, step 0.1, NOT size.
// Bridge fields sparkThrowM (hit sparks, 0.3-4, default 2.5 = the template) and pictureThrowM (picture particles: confetti / coins / cash and own PNGs, 0.2-4, default 1).
// Shown only when caps.throwDistance === true (kit proposal, contract-delta-spark-type.json). Old configs / prefs without the fields: pictures 1 m;
// sparks from the old Speed alias D = 2.5 x spark-speed/100 (SPEC: "Spark Speed stays as an alias for old presets"), else 2.5 m.
const THROW={sparkThrowM:{min:.3,max:4,def:2.5},pictureThrowM:{min:.2,max:4,def:1}};
const throwOn=()=>!!(M&&M.S.caps&&M.S.caps.throwDistance===true);
// A saved value is kept as saved, only held to the range: boot / reopen / preset / reload must not put 2.75 on the
// slider's 0.1 grid and write 2.8 back to the host. Only the old Speed alias (a derived value) is rounded to 0.1.
const r1=v=>Math.round(v*10)/10, clampT=(f,v)=>Math.min(THROW[f].max,Math.max(THROW[f].min,v));
function throwFrom(raw){ const o={};
  for(const f of Object.keys(THROW)){ const v=raw[f]; if(typeof v==='number'&&isFinite(v)){ o[f]=clampT(f,v); continue; }
    if(typeof v==='string'&&v!==''&&isFinite(+v)){ o[f]=clampT(f,+v); continue; }
    if(f==='sparkThrowM'&&raw['spark-speed']!=null&&isFinite(+raw['spark-speed'])&&+raw['spark-speed']!==100){ o[f]=clampT(f,r1(THROW[f].def*(+raw['spark-speed'])/100)); continue; }
    o[f]=THROW[f].def; }
  return o; }
async function reconcileThrow(host,page){ // host = the host's own params (the page's slider defaults must not count as a saved value)
  if(!throwOn()){ Object.keys(THROW).forEach(f=>{ delete M.S.params[f]; }); return; } // older host: no field, preview keeps Speed
  const o=throwFrom(Object.assign({'spark-speed':page['spark-speed']},host)), ch={};
  Object.keys(o).forEach(f=>{ if(M.S.params[f]!==o[f]||host[f]!==o[f]) ch[f]=o[f]; });
  if(!Object.keys(ch).length) return; M.applyParams(ch,true);
  for(const f of Object.keys(ch)){ try{ const r=await M.bridge.setParam(f,ch[f]); if(r&&r.ok===false) console.warn('throw distance:',r.error); }catch(e){} } }
async function reconcile(why){ if(!M) return; st.recon=true; try{ await reconcile1(why); } finally{ st.recon=false; } }
async function reconcile1(why){ const p=M.S.params, cur=actual();
  // boot / load: map from the HOST's raw params (old prefs and old .mmconfig keys such as sparkType or confetti:true never reach S.params, applyParams drops unknown names)
  let raw=p, host=null; if(why==='boot'||why==='load'){ try{ const h=await M.bridge.getParams(); if(h&&typeof h==='object'){ host=h; raw=Object.assign({},p,h); } }catch(e){} }
  const want=mapType(raw); if(host) await reconcileThrow(host,p);
  LEGACY.forEach(k=>{ if(k in p) delete p[k]; });
  let t=want.type; const ok=avail(t).ok;
  if(t!=='sparks'&&!ok){ if(why==='load') M.toast(`${NAME[t]} is coming soon, so this design uses Sparks for now.`,'info',3200); t='sparks'; }
  const wd=t!=='sparks'?mapDesign(raw,t):null; // a legacy coin.png / cash.png slot has no design -> wd = the default -> re-pick swaps the texture
  if(t!==cur||(wd&&wd!==actualDesign())) await pick(t,{noHistory:true,quiet:true,force:true,design:wd});
  else if(cur!=='sparks'&&!avail(cur).ok) await pick('sparks',{noHistory:true,quiet:true,force:true});
  sendType(actual()); sendDesign(actualDesign()); render(); }
function hideLegacyPicker(){
  // The v2 dropdown is the picker. The old Sparks | Confetti | Bubbles | Coins | Cash row stays in the DOM
  // for throw-distance and preview helpers, and it must not paint "Coins Soon" next to that dropdown.
  if(!$('pv2')) return false;
  ['particle-type-label','particle-type','particle-design-box','particle-type-hint','particle-type-soon'].forEach(id=>{ const el=$(id); if(el) el.hidden=true; });
  return true;
}
function render(){ if(!M||!$('particle-type')) return; const cur=actual(), off=M.S.params['sparks-on']===false; M.S.params['particle-type']=cur; const legacyHidden=hideLegacyPicker();
  // deferred: an import re-renders BEFORE designLoaded fires; sending the old type then would overwrite the file's old keys before reconcile reads them
  if(st.sent!=null&&st.sent!==cur) setTimeout(()=>{ const c=actual(); if(!st.recon&&st.sent!==c) sendType(c); },0);
  const soon=[];
  $('particle-type').querySelectorAll('button[data-value]').forEach(b=>{ const t=b.dataset.value, a=avail(t), on=t===cur;
    b.classList.toggle('on',on); b.setAttribute('aria-checked',on); b.tabIndex=on?0:-1;
    const dis=!a.ok||off; b.setAttribute('aria-disabled',dis); b.classList.toggle('soon',!a.ok);
    if(!legacyHidden) b.innerHTML=a.ok?NAME[t]:`${NAME[t]}<span class="pt-tag" aria-hidden="true">Soon</span>`;
    b.setAttribute('aria-label',a.ok?NAME[t]:`${NAME[t]}, coming soon`); b.title=a.ok?(on?`${NAME[t]} · in use`:NAME[t]):a.why;
    if(!a.ok) soon.push(t); });
  renderDesigns(cur,off);
  if(!legacyHidden) $('particle-type-hint').textContent=off?'Particles are off. Turn them on to pick a type.':HINT[cur];
  { const on=throwOn(), sp=$('spark-speed'), pt=$('pictureThrowM'), sh=$('xs-shared'), box=$('particle-type-box');
    if(sp) sp.hidden=on; // Throw distance REPLACES Speed in the build (SPEC §2b), so Speed would not change the pack
    if(pt){ const home=cur!=='sparks'?box:(sh||box); if(home&&pt.parentElement!==home) home.appendChild(pt); pt.hidden=true; } } // 1.2.0: removed. My picture ignores throw distance; its Speed and Air drag move it
  const n=$('particle-type-soon'); if(!legacyHidden) n.hidden=!soon.length||off; else n.hidden=true;
  if(!legacyHidden&&soon.length){ const by={}; soon.forEach(t=>{ const w=avail(t).why.replace(/^Coming soon: /,'').replace(/\.$/,''); (by[w]=by[w]||[]).push(NAME[t]); });
    const and=l=>l.length>1?l.slice(0,-1).join(', ')+' and '+l[l.length-1]:l[0];
    n.innerHTML=`<span class="pt-tag">Coming soon</span><span>${Object.keys(by).map(w=>M.esc(`${and(by[w])}: ${w}.`)).join(' ')}</span>`; }
  // Particle PNGs: the one picture slot is in use by a Particles type -> say so instead of showing an upload card that would replace it
  const sec=$('sec-sprites'); if(sec){ let l=$('xs-lock'); const lock=cur!=='sparks';
    if(lock&&!l){ l=document.createElement('div'); l.className='xs-lock'; l.id='xs-lock'; l.setAttribute('role','note'); const sb=sec.querySelector('.sb'); sb.insertBefore(l,sb.firstChild); }
    sec.classList.toggle('pt-locked',lock); if(l){ l.hidden=!lock; if(lock) l.innerHTML=`<b>In use by Particles: ${NAME[cur]}.</b> Pick Sparks under Particles to add your own PNG.`; } }
  hideLegacyPicker(); }
// Design row: thumbnails of the type's built-in designs (the same 128 PNGs the pack uses); only while Coins / Cash is the active type
function renderDesigns(cur,off){ const box=$('particle-design-box'), row=$('particle-design'); if(!box||!row) return;
  const ds=designs(cur), show=ds.length>0&&avail(cur).ok&&!off; box.hidden=!show; if(!show){ st.rowFor=null; return; }
  if(st.rowFor!==cur){ st.rowFor=cur; row.setAttribute('aria-label',`${NAME[cur]} design`);
    row.innerHTML=ds.map(d=>`<button type="button" role="radio" data-design="${M.esc(d.id)}" id="particle-design-${M.esc(d.id)}" aria-checked="false"><img src="${M.esc(d.png)}" alt="" width="32" height="32"><span>${M.esc(d.name)}</span></button>`).join(''); }
  const ad=actualDesign()||defDesign(cur);
  row.querySelectorAll('button[data-design]').forEach(b=>{ const on=b.dataset.design===ad; b.classList.toggle('on',on); b.setAttribute('aria-checked',on); b.tabIndex=on?0:-1; b.title=on?`${b.textContent} · in use`:b.textContent; }); }
function pickDesign(d){ const t=actual(); if(!validDesign(t,d)) return Promise.resolve(false); return pick(t,{design:d}); }
function onDesignClick(e){ const b=e.target.closest('button[data-design]'); if(!b) return; pickDesign(b.dataset.design); }
function onDesignKey(e){ const k=e.key; if(!['ArrowLeft','ArrowRight','Home','End'].includes(k)) return; e.preventDefault();
  const bs=[...$('particle-design').querySelectorAll('button[data-design]')], i=bs.indexOf(document.activeElement);
  const j=k==='Home'?0:k==='End'?bs.length-1:(Math.max(0,i)+(k==='ArrowRight'?1:-1)+bs.length)%bs.length; bs[j].focus(); pickDesign(bs[j].dataset.design); }
function onClick(e){ const b=e.target.closest('button[data-value]'); if(!b) return; pick(b.dataset.value); }
function onKey(e){ const k=e.key; if(!['ArrowLeft','ArrowRight','Home','End'].includes(k)) return; e.preventDefault();
  const bs=[...$('particle-type').querySelectorAll('button[data-value]')], i=bs.indexOf(document.activeElement);
  const j=k==='Home'?0:k==='End'?bs.length-1:(Math.max(0,i)+(k==='ArrowRight'?1:-1)+bs.length)%bs.length; bs[j].focus(); }
function init(){ M=window.MM; if(!M) return; $=M.$;
  M.hook('init',()=>{ const seg=$('particle-type'); if(!seg) return; seg.addEventListener('click',onClick); seg.addEventListener('keydown',onKey);
    const dr=$('particle-design'); if(dr){ dr.addEventListener('click',onDesignClick); dr.addEventListener('keydown',onDesignKey); }
    const bb=$('blood-body'), cs=$('colour-splat'); if(bb&&cs&&!bb.contains(cs)) bb.appendChild(cs); // non-stepper layout; the stepper moves it to its Blood step
    st.sent=TYPES.includes(M.S.params['particle-type'])?M.S.params['particle-type']:null; st.sentD=('particle-design' in M.S.params)?(M.S.params['particle-design']||null):undefined; reconcile('boot'); }); // st.sent = what the host already has
  M.hook('designLoaded',()=>{ reconcile('load'); });
  M.hook('derived',()=>render());
  M.hook('exportArgs',()=>{ const t=actual(), d=actualDesign(); sendType(t); sendDesign(d); return {particleType:t,particleDesign:d}; });
  window.MMParticles={ TYPES, NAME, mapType, mapDesign, designs:t=>designs(t), defDesign:t=>defDesign(t), actualDesign:()=>actualDesign(), pickDesign:d=>pickDesign(d), THROW, throwFrom, actual:()=>actual(), avail:t=>avail(t), pick:(t,o)=>pick(t,o), reconcile:w=>reconcile(w), get state(){ return {type:actual(),design:actualDesign(),sent:st.sent,sentDesign:st.sentD}; } };
}
if(window.MM) init(); else document.addEventListener('DOMContentLoaded',init);
})();
