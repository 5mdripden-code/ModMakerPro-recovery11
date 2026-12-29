/* 1.8.2 Hit Marker (modmaker/hitmarker.py): the page side.
   - The Hit Marker card: on / off (one more layer), colour, White-hot core, size and opacity (side by side), motion (Pop-In, Expand, Spin-Lock,
     Double-Tap Pulse) and the picture (the built-in Classic X, a hit-markers texture-library look, or Your PNG).
     It stacks on Flash and Smoke and works with either of them off.
   - Flash card: Hit Marker Punch (off / punch / double_pulse). Smoke card: Impact ring / Hit stamp (none / ring / stamp).
   Writes go through the builder's own writeKey / writeMany (setParam: the host refuses a layer past 7 with its own
   sentence). The live sim draws all of it (preview-sim/hitmarker-sim.js).
   Public: window.MMHitMarker = {init, html, card, boostRow, libUrl, pngUrl}.
   1.8.3 (Jay, 1.8.2 QA: "cant click a hitmarker" / "hit marker should be in texture library as well; each effect should
   have its own exclusive library"):
   - Root cause of the dead click: with the 7-layer budget full, the host refuses hs-hitmarker (layer_cap) and the builder
     only flashed a 4-second toast; the card itself did not change, so On looked dead. The refusal now stays on the card
     (role=alert) until the next click, and the On button stays clickable.
   - The Picture row is one Texture Library button (the shared picker, texlib-picker.js virtual slot "hitmarker"): the
     Hit markers category only, Classic X as the built-in default, Your PNG in the picker's own tools (it lands in the
     Hit markers library and is picked as a library look). The inline thumbnail grid is gone. An older design's
     hs-hitmarker-texture "png" (a host file) still loads, shows as "Your PNG (file)" and exports as before. */
'use strict';
(function(){
const ON='hs-hitmarker', COLOUR='hs-hitmarker-colour', CORE='hs-hitmarker-core', SIZE='hs-hitmarker-size', OPACITY='hs-hitmarker-opacity',
  MOTION='hs-hitmarker-motion', TEXTURE='hs-hitmarker-texture', LIB='hs-hitmarker-lib', PNG='hs-hitmarker-png',
  PUNCH='hs-flash-punch', RING='hs-smoke-ring';
const CATEGORY='hit-markers', PER=48;
let api=null;
const lib={items:null, busy:false, err:'', thumbs:{}, previews:{}, pending:{}};
const png={url:'', path:'', name:'', asked:{}};
let err='';
function M(){ return window.MM||null; }
function P(){ const m=M(); return (m&&m.S&&m.S.params)||{}; }
function D(){ const H=window.MM_HEADSHOT; return H&&H.hitmarker?H.hitmarker:{motions:[],punch:[],ring:[]}; }
function DEF(k){ const H=window.MM_HEADSHOT; return H&&H.defaults?H.defaults[k]:undefined; }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function br(){ const m=M(); return (m&&m.bridge)||window.bridge||null; }
function call(op,args){ const b=br();
  if(!b||typeof b.texlib!=='function') return Promise.resolve({ok:false,error:'The texture library needs the ModMaker app.'});
  return Promise.resolve().then(()=>b.texlib(op,args||{})).then(r=>r||{ok:false}, e=>({ok:false,error:String(e&&e.message||e)})); }
function val(k){ const p=P(); return p[k]==null?DEF(k):p[k]; }
function seg(key, list, cur, label){
  return `<span class="bfx-seg" role="radiogroup" aria-label="${esc(label)}">${list.map(([id,lb])=>`<button type="button" role="radio" aria-checked="${cur===id}" class="${cur===id?'on':''}" data-hm-set="${key}" data-hm-val="${esc(id)}">${esc(lb)}</button>`).join('')}</span>`; }
/* ---------------------------------------------------------------- pictures the sim draws */
function libUrl(id){ id=String(id||''); if(!id) return null; const got=lib.previews[id]; if(got) return got; askPreview(id); return null; }
function askPreview(id){
  if(lib.pending[id]) return; lib.pending[id]=1;
  call('preview',{category:CATEGORY,id}).then(r=>{ if(r&&r.ok&&r.url){ lib.previews[id]={url:r.url,kind:r.kind||'tintable',label:r.label||''}; if(api&&api.render) api.render(); poke(); } }); }
/* 1.8.4: a picture that arrives redraws the live sim too (its frame key reads MMHitMarkerSim.sig), not only the card */
function poke(){ const m=M(); try{ if(m&&typeof m.pokeDerived==='function') m.pokeDerived(); }catch(e){} }
function pngUrl(p){
  p=p||P(); const path=String(p[PNG]||'').trim(); if(!path) return '';
  if(png.url&&png.path===path) return png.url;
  if(/^(data:|blob:|https?:|file:)/i.test(path)) return path;
  const b=br();
  if(!png.asked[path]&&b&&typeof b.shapePngUrl==='function'){ png.asked[path]=1;
    Promise.resolve().then(()=>b.shapePngUrl(PNG)).then(r=>{ if(r&&r.ok&&r.url&&String(P()[PNG]||'').trim()===path){ png.url=r.url; png.path=path; png.name=r.name||''; if(api&&api.render) api.render(); poke(); } }, ()=>0); }
  return ''; }
function loadLib(){
  if(lib.items||lib.busy) return; lib.busy=true;
  call('list',{category:CATEGORY,page:1,perPage:PER}).then(r=>{ lib.busy=false;
    if(!r||!r.ok){ lib.err=(r&&r.error)||'The hit-marker library could not be read.'; lib.items=[]; if(api&&api.render) api.render(); return; }
    lib.items=(r.items||[]).map(it=>({id:it.id,label:it.label||it.id}));
    const ids=lib.items.map(i=>i.id);
    if(ids.length) call('thumbs',{category:CATEGORY,ids}).then(t=>{ if(t&&t.ok){ Object.assign(lib.thumbs,t.thumbs||{}); if(api&&api.render) api.render(); } });
    if(api&&api.render) api.render(); }); }
/* 1.8.3: the Picture row: one button that opens the Hit markers library (texlib-picker.js, virtual slot "hitmarker") */
function picNow(p){ p=p||P(); const tex=String((p[TEXTURE]==null?DEF(TEXTURE):p[TEXTURE])||'classic-x'), id=String(p[LIB]==null?'':p[LIB]);
  if(tex==='library'&&id){ const pv=lib.previews[id]; return {kind:'library',id,name:(pv&&pv.label)||id.replace(/^hitmarker-\d+-/,'').replace(/-/g,' '),sub:'Hit markers library',url:libUrl(id)&&libUrl(id).url||''}; }
  if(tex==='png') return {kind:'png',name:png.name||'Your PNG (file)',sub:'Your own picture',url:pngUrl(p)};
  return {kind:'classic-x',name:'Classic X',sub:'Built in, default',url:''}; }
function picRow(){ const c=picNow(), colour=String(val(COLOUR)||'#FF2D2D');
  const face=c.url?(c.kind==='png'?`<span class="txl-face"><img src="${esc(c.url)}" alt=""></span>`:`<span class="txl-face"><i style="background-color:${esc(colour)};-webkit-mask-image:url('${esc(c.url)}');mask-image:url('${esc(c.url)}')"></i></span>`)
    :`<span class="txl-face hm-x" style="color:${esc(colour)}"><b>&#x2715;</b></span>`;
  return `<div class="bfx-row hm-pic"><span class="bfx-lab">Picture</span><button type="button" class="txl-row-btn" data-txl-open="hitmarker" data-hm-libopen="1" aria-haspopup="dialog" title="Hit marker Texture Library">${face}<b>${esc(c.name)}</b><small>${esc(c.sub)}</small><em>Texture Library</em></button></div>`; }
/* the "hitmarker" virtual slot of the shared picker: Hit markers looks only, Classic X built in */
function register(){ const T=window.MMTexlib; if(!T||typeof T.virtualSlot!=='function') return false;
  T.virtualSlot('hitmarker',{title:'Hit marker', stockLabel:'Classic X', colourKey:COLOUR,
    lead:'Pick the Hit Marker picture: Classic X (built in), a hit-marker look, or your own PNG. Colour, size and motion are on the Hit Marker card.',
    hint:'The Hit Marker takes this picture, tinted with its colour. Colour, size, opacity and motion are on the card.',
    cats:list=>list.filter(c=>!c.legacy&&c.id===CATEGORY),
    choice:()=>{ const p=P(), tex=String(p[TEXTURE]||''), id=String(p[LIB]||''); return tex==='library'&&id?{category:CATEGORY,id,tint:'',opacity:100}:null; },
    write:v=>{ if(v&&v.id){ if(val(ON)!==true) return write([[ON,true],[LIB,v.id],[TEXTURE,'library']]).then(()=>refused()); return write([[LIB,v.id],[TEXTURE,'library']]); } return one(TEXTURE,'classic-x'); },
    builtins:()=>{ const tex=String(val(TEXTURE)||'classic-x'), out=[{id:'classic-x',label:'Classic X',sub:'Built in, default',on:tex!=='library'&&tex!=='png'}];
      if(String(P()[PNG]||'').trim()) out.push({id:'png',label:'Your PNG (file)',sub:'The picture you chose before',url:pngUrl(),on:tex==='png'}); return out; },
    pickBuiltin:id=>one(TEXTURE,id==='png'?'png':'classic-x'),
    none:()=>{ const c=picNow(); return {name:c.name,sub:c.sub}; }});
  return true; }
/* 1.8.3: turning On was refused (no free layer): the host's sentence stays on the card */
function refused(r){ if(val(ON)===true) return; err=(r&&r.error)||'The Hit Marker needs 1 free layer. Turn another layer off first, then click On again.';
  if(api&&api.render) api.render(); }
/* ---------------------------------------------------------------- rows */
function boostRow(t){
  const d=D();
  if(t==='flash'){ const cur=String(val(PUNCH)||'off');
    return `<div class="bfx-row" data-hm-boost="flash"><span class="bfx-lab">Hit Marker Punch</span>${seg(PUNCH,(d.punch||[]).map(x=>[x.id,x.label]),cur,'Hit Marker Punch')}</div>`; }
  if(t==='smoke'){ const cur=String(val(RING)||'none');
    return `<div class="bfx-row" data-hm-boost="smoke"><span class="bfx-lab">Impact ring</span>${seg(RING,(d.ring||[]).map(x=>[x.id,x.label]),cur,'Impact ring or stamp')}</div>`; }
  return ''; }
function blocked(p){
  if(p['hs-firework']===true) return 'Firework owns the kill effect, so the Hit Marker is left out.';
  if(p['hs-lightning']===true) return 'Lightning owns the kill effect, so the Hit Marker is left out.';
  if(p['sprite-on']===true) return 'The sprite animation owns the kill effect, so the Hit Marker is left out.';
  return ''; }
function card(){
  const p=P(), on=val(ON)===true, d=D();
  let h=`<div class="bfx-sec" data-hm-card="1"><div class="bfx-st">Hit Marker <span class="bfx-cap">+1 layer</span></div>`;
  h+=`<div class="bfx-row"><span class="bfx-lab">Hit Marker</span><span class="bfx-seg" role="radiogroup" aria-label="Hit Marker"><button type="button" role="radio" aria-checked="${!on}" class="${on?'':'on'}" data-hm-set="${ON}" data-hm-val="0">Off</button><button type="button" role="radio" aria-checked="${on}" class="${on?'on':''}" data-hm-set="${ON}" data-hm-val="1">On</button></span></div>`;
  if(!on){ h+='<div class="bfx-cap">A crisp marker on every kill, on top of Flash and Smoke.</div>'+(err?`<p class="msg bfx-lib-err" role="alert"><span>${esc(err)}</span></p>`:'')+'</div>'; return h; }
  const why=blocked(p); if(why) h+=`<div class="bfx-why">${esc(why)}</div>`;
  const colour=String(val(COLOUR)||'#FF2D2D'), core=val(CORE)===true;
  const HS=window.MM_HEADSHOT||{}, R=(HS.ranges||{})[SIZE]||[0.15,1], step=(HS.steps||{})[SIZE]||0.05, sz=+val(SIZE)||0.45;
  const RO=(HS.ranges||{})[OPACITY]||[20,100], so=(HS.steps||{})[OPACITY]||5, ov=val(OPACITY);
  const op=ov==null||String(ov).trim()===''||!isFinite(+ov)?100:Math.round(Math.min(RO[1],Math.max(RO[0],+ov)));   // = hitmarker._opacity
  h+=`<div class="bfx-row"><span class="bfx-lab">Colour</span><input type="color" data-hm-colour="${COLOUR}" value="${esc(colour.toLowerCase())}" aria-label="Hit Marker colour"></div>`;
  h+=`<div class="bfx-row"><span class="bfx-lab">White-hot core</span>${seg(CORE,[['0','Off'],['1','On']],core?'1':'0','White-hot core')}</div>`;
  /* Size and Opacity side by side (one row, two sliders) */
  h+=`<div class="hm-pair" data-hm-pair="1" style="display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:end">`
    +`<div class="bfx-range"><div class="bfx-row"><span class="bfx-lab">Size</span><span class="bfx-val">${sz.toFixed(2)} m</span></div><div class="bfx-rt"><input type="range" data-hm-range="${SIZE}" min="${R[0]}" max="${R[1]}" step="${step}" value="${sz}" aria-label="Hit Marker size"></div></div>`
    +`<div class="bfx-range" style="margin-top:0"><div class="bfx-row"><span class="bfx-lab">Opacity</span><span class="bfx-val">${op}%</span></div><div class="bfx-rt"><input type="range" data-hm-range="${OPACITY}" min="${RO[0]}" max="${RO[1]}" step="${so}" value="${op}" aria-label="Hit Marker opacity"></div></div>`
    +`</div>`;
  h+=`<div class="bfx-row"><span class="bfx-lab">Motion</span>${seg(MOTION,(d.motions||[]).map(x=>[x.id,x.label]),String(val(MOTION)||'pop'),'Hit Marker motion')}</div>`;
  register(); h+=picRow();
  if(err) h+=`<p class="msg bfx-lib-err" role="alert"><span>${esc(err)}</span></p>`;
  h+='</div>';
  return h; }
function html(t){ const UP=window.MMUiPreview&&MMUiPreview.on(); if(!UP) return boostRow(t)+card();
  // UI preview: one "Hit marker" heading: the marker, then what the effect adds (Punch, Impact ring)
  return card().replace('<div class="bfx-sec" data-hm-card="1">','<div class="bfx-sec" data-hm-card="1" data-hm-group="1">').replace('Hit Marker <span','Hit marker <span').replace(/<\/div>$/,boostRow(t).replace('>Hit Marker Punch<','>Punch<')+'</div>'); }
/* ---------------------------------------------------------------- writes */
async function write(pairs){
  err='';
  if(api&&api.writeMany) return api.writeMany(pairs);
  const m=M(); if(m&&m.setParam) for(const [k,v] of pairs) m.setParam(k,v,{final:true}); }
async function one(k,v){
  err='';
  if(api&&api.writeKey) return api.writeKey(k,v);
  return write([[k,v]]); }
async function pickPng(){
  const b=br(); if(!b||typeof b.pickShapePng!=='function') return;
  err='';
  const r=await b.pickShapePng('hitmarker');
  if(!r||r.cancelled) return;
  if(r.ok&&r.file){ png.url=r.file.url||''; png.path=String(r.file.path||'').trim(); png.name=r.file.name||'';
    await write([[TEXTURE,'png'],[PNG,r.file.path||'']]); }
  else if(r.error){ err=String(r.error); if(api&&api.render) api.render(); } }
async function onClick(e){
  const t=e.target&&e.target.closest&&e.target.closest('[data-hm-set],[data-hm-tex],[data-hm-lib],[data-hm-png]');
  if(!t||(document.body&&document.body.classList.contains('bfx-busy'))) return;
  e.preventDefault(); e.stopPropagation();
  if(t.dataset.hmSet){ const k=t.dataset.hmSet, raw=t.dataset.hmVal;
    const v=(k===ON||k===CORE)?raw==='1':raw; const r=await one(k,v);
    if(k===ON&&v===true) refused(r);   // 1.8.3: a refusal (no free layer) is shown on the card, not only as a toast
    return r; }
  if(t.dataset.hmTex){ const id=t.dataset.hmTex;
    if(id==='png'){ if(String(P()[PNG]||'').trim()) return one(TEXTURE,'png'); return pickPng(); }
    return one(TEXTURE,id); }
  if(t.dataset.hmLib) return write([[LIB,t.dataset.hmLib],[TEXTURE,'library']]);
  if(t.dataset.hmPng) return pickPng(); }
function onChange(e){
  const t=e.target; if(!t||!t.dataset) return;
  if(t.dataset.hmColour) one(t.dataset.hmColour, String(t.value||'').toUpperCase());
  else if(t.dataset.hmRange) one(t.dataset.hmRange, +t.value); }
function init(a){ api=a||api; register();
  if(!init.wired&&typeof document!=='undefined'){ init.wired=true; document.addEventListener('click', onClick, true); document.addEventListener('change', onChange, true); }
  return true; }
register();   // texlib-picker.js loads first: the library button works from the first click
window.MMHitMarker={init, html, card, boostRow, libUrl, pngUrl, register, picNow, _err:()=>err};
})();
