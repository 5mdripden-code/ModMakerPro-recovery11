/* 1.5.2 card layout. One primary effect, then the same core rows on every card.
   Add-ons sit under the card. A fresh open uses Builder v2. These cards stay
   available with ?layout=cards, and the older builder with ?layout=classic. */
'use strict';
(function(){
const SHAPES=[['classic','Stock'],['star','Star'],['skull','Skull'],['crown','Crown'],['sparkle','Chrome sparkle'],['sp-logo','SP logo'],['png','Your PNG']];
const SPARK_B='#26CCFF';
const MAX_COLOURS={smoke:3,marbles:3,sparks:2,flash:1,glitter:1,confetti:3};
const CORE=['Colour','Size','Amount','Speed','Fall','Life'];
let api=null, wired=false;
function search(){ try{ return String(location.search||''); }catch(e){ return ''; } }
function on(){
  const q=search();
  if(/[?&]layout=classic\b/.test(q)) return false;
  if(/[?&]layout=cards\b/.test(q)) return true;
  try{ const v=localStorage.getItem('mm.layout'); if(v==='classic') return false; if(v==='cards') return true; }catch(e){}
  return true; }
function P(){ return api&&api.P?api.P():{}; }
function esc(s){ return api&&api.esc?api.esc(s):String(s==null?'':s); }
function num(v){ const n=+v; return v==null||v===''||isNaN(n)?null:n; }
function rng(key, t, label){ return api&&api.rng?api.rng(key, t, label):''; }
function hasRange(key, t){ return !!(api&&api.lim&&api.lim(key, t)); }
function used(){ return api&&api.used?api.used():0; }
function cap(){ return api&&api.CAP?api.CAP():7; }
function free(){ return cap()-used(); }
function costOf(t){ return api&&api.cost?api.cost(t):1; }
function fits(need, already){ return !!already||free()>=need; }
function row(label, body){
  if(!body) return '';
  return `<div class="bfx-core" data-core="${esc(label)}">${body}</div>`; }
function hexOf(v, fallback){
  const s=String(v||fallback||'#FFFFFF').trim();
  return (s.charAt(0)==='#'?s:'#'+s).toUpperCase(); }
function shiftHex(hex){
  const h=hexOf(hex).slice(1);
  const n=i=>parseInt(h.slice(i,i+2),16)||0;
  const c=v=>Math.max(0,Math.min(255,v)).toString(16).padStart(2,'0');
  return ('#'+c(n(4))+c(n(0))+c(n(2))).toUpperCase(); }
/* 1.8.2 (Jay: "it looks like you have 3 separate selected" but one colour shows): shiftHex turns the channels, so a white
   or grey colour (stock confetti opens white, stock marbles grey) shifted to itself and Add colour made 3 white bubbles.
   The added colour is the shift when it is new, else the first of these not already picked. */
const ADD_FALLBACK=['#FF2BD6','#2BD6FF','#FFCC0D','#2BFF6B'];
function nextColour(have){ const used=have.map(h=>hexOf(h)), last=used[used.length-1]||'#FFFFFF', s=shiftHex(last);
  if(used.indexOf(s)<0) return s;
  return ADD_FALLBACK.find(h=>used.indexOf(h)<0)||s; }
function maxColours(t){ return MAX_COLOURS[t]||0; }
function coneOn(){ return P()['hs-cone']===true; }
function colourLimit(t){ return t==='sparks'&&!coneOn()?1:maxColours(t); }
function colourKeys(t){
  const p=P();
  if(t==='marbles'){
    const third=/^#[0-9A-F]{6}$/i.test(String(p['hs-marbles-colour3']||''));
    const out=[{key:'hs-marbles-colour',label:'Colour',value:hexOf(p['hs-marbles-colour'])}];
    if(String(p['hs-marbles-mode']||'')==='multi'||third) out.push({key:'hs-marbles-colour2',label:'Colour 2',value:hexOf(p['hs-marbles-colour2'])});
    if(third) out.push({key:'hs-marbles-colour3',label:'Colour 3',value:hexOf(p['hs-marbles-colour3'])});
    return out.slice(0,3); }
  if(t==='sparks'){
    const out=[{key:'colour-sparks',label:'Colour',value:hexOf(p['colour-sparks'],'#C7E0FF')}];
    const second=coneOn()&&(p['hs-sparks-strobe']===true||hexOf(p['hs-sparks-strobe-b'],SPARK_B)!==SPARK_B||(api&&api.st&&api.st.colourN&&api.st.colourN.sparks>=2));
    if(second) out.push({key:'hs-sparks-strobe-b',label:'Colour 2',value:hexOf(p['hs-sparks-strobe-b'],SPARK_B)});
    return out.slice(0,3); }
  if(t==='smoke'){
    const g=p['smoke-gradient'];
    if(p['smoke-colour-mode']==='gradient'&&Array.isArray(g)&&g.length>=2) return g.slice(0,3).map((hex,i)=>({key:'smoke-gradient:'+i,label:'Colour '+(i+1),value:hexOf(hex)}));
    return [{key:'colour-smoke',label:'Colour',value:hexOf(p['colour-smoke'],'#1E6BFF')}]; }
  if(t==='flash') return [{key:'colour-flash',label:'Colour',value:hexOf(p['colour-flash'],'#FFCC0D')}];
  if(t==='glitter') return [{key:'colour-glitter',label:'Colour',value:hexOf(p['colour-glitter'],'#FFFFFF')}];
  // 1.7.1: the same colour bubbles on stock confetti (they tint the stock pieces) and on a library shape (a white mask the colour tints).
  // Until one is picked, stock confetti keeps its named palette.
  if(t==='confetti'){
    const hexKey=k=>/^#[0-9A-F]{6}$/i.test(String(p[k]||''));
    const out=[{key:'hs-confetti-shade',label:'Colour',value:hexOf(p['hs-confetti-shade'],'#FFFFFF')}];
    if(hexKey('hs-confetti-shade2')) out.push({key:'hs-confetti-shade2',label:'Colour 2',value:hexOf(p['hs-confetti-shade2'])});
    if(hexKey('hs-confetti-shade3')) out.push({key:'hs-confetti-shade3',label:'Colour 3',value:hexOf(p['hs-confetti-shade3'])});
    return out.slice(0,3); }
  return []; }
function readHex(key){
  if(key==='ln-colour'||key==='fw-trail-colour') return hexOf(P()[key],'#FFFFFF');
  if(key==='colour-splat') return hexOf(P()['colour-splat'],'#FF0000');
  const id0=String(key);
  const card=id0.indexOf('smoke-gradient:')===0?'smoke':id0.indexOf('hs-marbles')===0?'marbles':id0.indexOf('hs-confetti-shade')===0?'confetti':id0.indexOf('spark')>=0||key==='colour-sparks'?'sparks':key==='colour-smoke'?'smoke':id0.indexOf('flash')>=0?'flash':id0.indexOf('glitter')>=0?'glitter':'';
  const hit=colourKeys(card).find(k=>k.key===key);
  return hit?hexOf(hit.value):'#FFFFFF'; }
function effectOf(key, anchor){
  const box=anchor&&anchor.closest&&anchor.closest('[data-colour-card],[data-card]');
  if(box&&box.dataset&&(box.dataset.colourCard||box.dataset.card)) return box.dataset.colourCard||box.dataset.card;
  const id=String(key);
  if(id.indexOf('smoke')>=0) return 'smoke';
  if(id.indexOf('confetti-shade')>=0) return 'confetti';
  if(id.indexOf('marbles')>=0) return 'marbles';
  if(id.indexOf('spark')>=0) return 'sparks';
  if(id.indexOf('flash')>=0) return 'flash';
  if(id.indexOf('glitter')>=0) return 'glitter';
  return ''; }
function writeLive(key, hex, final, anchor){
  hex=hexOf(hex);
  const M=window.MM, opt={final:!!final,noHistory:!final};
  const put=(k,v)=>{ if(M&&M.setParam) M.setParam(k,v,opt); else if(api&&api.P) api.P()[k]=v; };
  if(String(key).indexOf('smoke-gradient:')===0){
    const i=+key.split(':')[1];
    const cur=P()['smoke-gradient'];
    const next=(Array.isArray(cur)?cur.slice(0,3):[readHex('colour-smoke')]).slice();
    while(next.length<i+1) next.push(shiftHex(next[next.length-1]||hex));
    next[i]=hex;
    put('smoke-colour-mode','gradient');
    put('smoke-gradient', next);
  } else {
    put(key, hex);
    if(key==='hs-confetti-shade'||key==='hs-confetti-shade2'||key==='hs-confetti-shade3') put('hs-confetti-colour-mode','tint');
  }
  const card=effectOf(key, anchor);
  if(card&&P()['hs-'+card+'-strobe']===true){
    const picked=colourKeys(card);
    if(picked.length){ put('hs-'+card+'-strobe-a', picked[0].value); put('hs-'+card+'-strobe-b', picked[1]?picked[1].value:'#FFFFFF'); } }
  return hex; }
/* 1.7.6 t3 (Jay, tester-3): the colour wheel's brightness opened low on a new / reset effect (the stock marble grey
   #7C7C7C is 49% brightness, and Add colour shifts that grey into colours 2 and 3). fresh(): this colour is the effect's
   default, empty, or was just added and not picked yet, so the wheel (app.js openWheel) starts it at full brightness. A colour
   the user picked or saved (a solid grey included) keeps its own brightness. */
const ADDED=new Set();
function freshColour(key){
  if(ADDED.has(key)) return true;
  if(String(key).indexOf('smoke-gradient:')===0) return false;
  const p=P(), v=p[key];
  if(v==null||String(v).trim()==='') return true;
  const D=(window.MM_HEADSHOT&&window.MM_HEADSHOT.defaults)||{};
  if(!D[key]||hexOf(v)!==hexOf(D[key])) return false;
  return !(key==='hs-marbles-colour'&&p['hs-marbles-colour-kind']==='solid'); }
function colourTarget(key, anchor){
  let start=readHex(key);
  return {key:key, title:(anchor&&anchor.getAttribute&&anchor.getAttribute('aria-label'))||'Colour', anchor:anchor,
    begin(){ start=readHex(key); },
    get(){ return readHex(key); },
    fresh(){ return freshColour(key); },
    set(hex, final){ hex=hexOf(hex); if(final) ADDED.delete(key); if(anchor&&anchor.style) anchor.style.background=hex; if(anchor&&anchor.dataset) anchor.dataset.hexv=hex; writeLive(key, hex, !!final, anchor); },
    cancel(){ writeLive(key, start, true, anchor); if(anchor&&anchor.style) anchor.style.background=start; if(anchor&&anchor.dataset) anchor.dataset.hexv=start; },
    keep(){ const hex=readHex(key); writeLive(key, hex, true, anchor); return hex; } }; }
function openBox(btn){
  const M=window.MM;
  if(!M||!M.openWheel||!btn) return;
  M.openWheel(colourTarget(btn.dataset.box, btn)); }
function addColour(t){
  const now=colourKeys(t);
  if(now.length>=colourLimit(t)||!now.length) return now.length;
  const last=now[now.length-1].value, next=nextColour(now.map(k=>k.value));
  if(t==='marbles'){
    const M=window.MM, opt={final:true,noHistory:true};
    const put=(k,v)=>{ if(M&&M.setParam) M.setParam(k,v,opt); else if(api&&api.P) api.P()[k]=v; };
    if(now.length>=2) writeLive('hs-marbles-colour3', next, true);
    else writeLive('hs-marbles-colour2', P()['hs-marbles-colour2']&&hexOf(P()['hs-marbles-colour2'])!=='#FFFFFF'?P()['hs-marbles-colour2']:next, true);
    put('hs-marbles-mode','multi'); put('hs-marbles-colour-kind','legacy'); put('hs-marbles-colour-mode','tint'); }
  else if(t==='confetti'){
    if(now.length>=2) writeLive('hs-confetti-shade3', next, true);
    else writeLive('hs-confetti-shade2', next, true);
    const M=window.MM, opt={final:true,noHistory:true};
    const put=(k,v)=>{ if(M&&M.setParam) M.setParam(k,v,opt); else if(api&&api.P) api.P()[k]=v; };
    put('hs-confetti-colour-mode','tint');
    if(!/^#[0-9A-F]{6}$/i.test(String(P()['hs-confetti-shade']||''))) writeLive('hs-confetti-shade', now[0].value, true);
    // 1.8.2: each colour paints its own torn layer (headshot.confetti_layers). The Reverse preset and a tight layer
    // budget leave 1 or 2 layers, so colours 2 and 3 had nothing to paint; the Colour layers knob follows the colours.
    const want=now.length+1, layers=+P()['hs-confetti-colours'];
    if(!(layers>=want)) put('hs-confetti-colours', want); }
  else if(t==='sparks'){
    if(api&&api.st){ api.st.colourN=api.st.colourN||{}; api.st.colourN.sparks=2; }
    if(hexOf(P()['hs-sparks-strobe-b'],SPARK_B)===SPARK_B) writeLive('hs-sparks-strobe-b', next, true); }
  else if(t==='smoke'){
    const g=now.map(k=>k.value);
    g.push(next);
    const M=window.MM, opt={final:true,noHistory:true};
    const put=(k,v)=>{ if(M&&M.setParam) M.setParam(k,v,opt); else if(api&&api.P) api.P()[k]=v; };
    put('smoke-colour-mode','gradient'); put('smoke-gradient', g.slice(0,3)); }
  const after=colourKeys(t), had=now.map(k=>k.key);
  after.forEach(k=>{ if(had.indexOf(k.key)<0) ADDED.add(k.key); });   // a new box opens the wheel at full brightness
  return after.length; }
function removeColour(t){
  const now=colourKeys(t);
  if(now.length<2) return now.length;
  const M=window.MM, opt={final:true,noHistory:true};
  const put=(k,v)=>{ if(M&&M.setParam) M.setParam(k,v,opt); else if(api&&api.P) api.P()[k]=v; };
  if(t==='marbles'){
    if(now.length>=3){ put('hs-marbles-colour3',''); put('hs-marbles-mode','multi'); put('hs-marbles-colour-kind','legacy'); }
    else { put('hs-marbles-mode','solid'); put('hs-marbles-colour-kind','solid'); put('hs-marbles-colour3',''); } }
  else if(t==='confetti'){
    if(now.length>=3) put('hs-confetti-shade3','');
    else { put('hs-confetti-shade2',''); put('hs-confetti-shade3',''); } }
  else if(t==='sparks'){ if(api&&api.st&&api.st.colourN) api.st.colourN.sparks=1; put('hs-sparks-strobe-b', SPARK_B); put('hs-sparks-strobe', false); }
  else if(t==='smoke'){
    const g=now.map(k=>k.value);
    g.pop();
    if(g.length<2){ put('colour-smoke', g[0]||now[0].value); put('smoke-colour-mode','single'); }
    else { put('smoke-colour-mode','gradient'); put('smoke-gradient', g); } }
  return colourKeys(t).length; }
function strobeOn(t){
  if(t==='sparks'&&!coneOn()) return false;
  const X=window.MMBuilderX;
  if(!X||typeof X.offered!=='object'||!X.offered) return false;
  const row=t==='sparks'?X.offered['sparks-cone']:X.offered[t];
  return !!(row&&row.strobe===true); }
function strobeToggle(t){
  if(!strobeOn(t)) return '';
  const on=P()['hs-'+t+'-strobe']===true;
  return `<label class="bfx-addon" data-strobe-row="${esc(t)}"><input type="checkbox" data-strobe="${esc(t)}"${on?' checked':''}> <span>Strobe</span></label>`; }
function colours(t){
  const keys=colourKeys(t).slice(0,3);
  if(!keys.length) return strobeToggle(t);
  const boxes=keys.map(k=>`<button type="button" class="bfx-sw bfx-colour" data-cw data-box="${esc(k.key)}" data-hexv="${esc(k.value)}" data-boxes="${esc(k.key)}" aria-label="${esc(k.label)}" title="${esc(k.label)}" style="background:${esc(k.value)}"></button>`).join('');
  const add=keys.length<colourLimit(t)?'<button type="button" class="link" data-colour-add="'+esc(t)+'">Add colour</button>':'';
  const remove=keys.length>1?'<button type="button" class="link" data-colour-remove="'+esc(t)+'">Remove colour</button>':'';
  return `<div class="bfx-colours" data-colour-card="${esc(t)}"><div class="bfx-row"><span class="bfx-lab">Colour</span></div>${boxes}${add}${remove}</div>`+strobeToggle(t); }
function sizeKey(t){
  if(t==='sparks') return coneOn()?'hs-cone-size':'';
  return {marbles:'hs-marbles-size',confetti:'hs-confetti-size',smoke:'smoke-size',flash:'wizard-flash',glitter:'glitter-size',picture:'particle-size'}[t]||''; }
function sizeLabel(t){ return t==='sparks'&&coneOn()?'Thickness':t==='flash'?'Opacity':'Size'; }
function amountKey(t){
  if(t==='sparks') return coneOn()?'hs-cone-rate':'wizard-spark';
  return {marbles:'hs-marbles-count',confetti:'hs-confetti-amount',glitter:'wizard-burst',picture:'wizard-burst'}[t]||''; }
function speedKey(t){
  if(t==='sparks') return coneOn()?'hs-cone-speed':'sparkThrowM';
  return {marbles:'hs-marbles-speed',confetti:'hs-confetti-speed',picture:'picture-speed'}[t]||''; }
function speedLabel(t){ return t==='sparks'?(coneOn()?'Throw':'Height'):'Speed'; }
function fallKey(t){
  return {marbles:'hs-marbles-gravity',confetti:'hs-confetti-gravity',sparks:'spark-fall',picture:'picture-gravity'}[t]||''; }
function lifeKey(t){
  if(t==='sparks') return coneOn()?'hs-cone-life':'spark-duration';
  // quick wins: Glitter, Flash and Smoke get a Lifetime (modmaker/bfx_quickwins.py); the others keep their own
  return {marbles:'hs-marbles-stay',confetti:'hs-confetti-hang',picture:'picture-life',glitter:'hs-glitter-life',flash:'hs-flash-life',smoke:'hs-smoke-life'}[t]||''; }
function slider(t, key, label){ if(!key||!hasRange(key, t)) return ''; return rng(key, t, label); }
/* 1.8.2 size / opacity (modmaker/bfx_quickwins.py): the slider that sits beside the card's Size (Flash: its own is the Opacity) */
function besideSize(t){
  if(t==='flash') return slider(t, 'flash-size', 'Size');
  if(t==='glitter') return slider(t, 'glitter-opacity', 'Opacity');
  if(t==='smoke') return window.MMBfxFlipbook&&MMBfxFlipbook.plays&&MMBfxFlipbook.plays('smoke')?'':slider(t, 'smoke-opacity', 'Opacity');      // an animated smoke has its own (bfx-flipbook.js)
  if(t==='marbles'||t==='confetti') return slider(t, 'fx-opacity', 'Opacity');
  if(t==='picture') return slider(t, 'extra-sprite-size', 'Scale');
  return ''; }
function coreOf(t, which){
  const want=which||CORE;
  const body={
    Colour:t==='picture'&&api&&api.slot?api.slot('burst-picture'):colours(t),
    Size:slider(t, sizeKey(t), sizeLabel(t))+besideSize(t),
    Amount:slider(t, amountKey(t), 'Amount'),
    Speed:slider(t, speedKey(t), speedLabel(t)),
    Fall:(t==='sparks'&&coneOn())?'':slider(t, fallKey(t), 'Fall'),
    Life:slider(t, lifeKey(t), 'Life') };
  let html=want.map(label=>row(label, body[label])).filter(Boolean).join('');
  if(t==='sparks'&&(!which||which===CORE)){
    if(coneOn()){ html+=row('Length', slider(t, 'spark-length', 'Length')); html+=row('Spread', slider(t, 'hs-cone-width', 'Spread')); }
    html+=row('Glow', slider(t, 'spark-glow', 'Glow'));
    html+=row('Opacity', slider(t, 'spark-opacity', 'Opacity'));   // 1.8.2
    html+=row('Fade', slider(t, 'hs-sparks-fade', 'Fade out')); }
  if(t==='smoke'&&(!which||which===CORE)){   // quick wins: a softer look, spread and fall
    html+=row('Softness', slider(t, 'hs-smoke-soft', 'Softness'));
    html+=row('Spread', slider(t, 'hs-smoke-spread', 'Spread'));
    html+=row('Fall', slider(t, 'hs-smoke-fall', 'Fall')); }
  return html; }
function shapeFace(id, t){
  const lib=window.MMTextureLib;
  if(lib&&lib.face) return lib.face(id, t);
  return '<i class="bfx-ph"></i>'; }
function library(t){
  if(t!=='marbles'&&t!=='confetti') return '';
  const key=t==='marbles'?'hs-marbles-lib':'hs-confetti-lib';
  const cur=String(P()[key]||'classic');
  const known=SHAPES.some(s=>s[0]===cur);
  const shown=known?cur:'classic';
  const stock=t==='confetti'?'Stock confetti':'Stock';
  const labelOf=id=>id==='classic'?stock:(SHAPES.find(s=>s[0]===id)||['',id])[1];
  const opts=SHAPES.map(([id,name])=>`<option value="${id}"${(cur===id||(id==='classic'&&!known))?' selected':''}>${id==='classic'?stock:name}</option>`).join('');
  const rows=SHAPES.map(([id])=>`<button type="button" class="bfx-lib-row${shown===id?' on':''}" data-lib-pick="${id}" data-lib-card="${t}">${shapeFace(id, t)}<b>${esc(labelOf(id))}</b></button>`).join('');
  const png=cur==='png'?`<button type="button" class="btn sm" data-lib-png="${t}">Choose PNG</button>`:'';
  return `<div class="bfx-sec bfx-lib-drop" data-lib-of="${t}"><label class="bfx-lab" for="bfx-lib-${t}">Shape</label><div class="bfx-lib-menu" data-lib-menu="${t}"><button type="button" class="bfx-lib-face" data-lib-open="${t}" aria-haspopup="listbox">${shapeFace(shown, t)}<b>${esc(labelOf(shown))}</b></button><div class="bfx-lib-list" hidden>${rows}</div></div><select id="bfx-lib-${t}" class="bfx-lib-native" data-lib-select="${t}">${opts}</select>${png}</div>`; }
function nameTag(){
  const slot=id=>api.slot?api.slot(id):'';
  let h=`<div class="bfx-sec"><div class="bfx-st">Your tag</div>${slot('sign-mode')}${slot('sign-msg')}${slot('bfx-sgn-main')}${slot('sign-text-opts')}${slot('sign-cutout-group')}${slot('bfx-sgn-foot')}</div>`;
  if(api.tagMoves) h+=api.tagMoves();
  else h+=row('Size', slider('tag', 'sign-scale', 'Size'));
  return h; }
function checkbox(name, label, onNow, need, note){
  const ok=fits(need, onNow);
  return `<label class="bfx-addon"${ok?'':' aria-disabled="true"'}><input type="checkbox" data-addon="${esc(name)}"${onNow?' checked':''}${ok?'':' disabled'}> <span>${esc(label)}</span> <small>+${need}</small></label>${note&&!ok?`<div class="bfx-cap">${esc(note)}</div>`:''}`; }
function flashOn(){ const L=api&&api.layer?api.layer('flash'):{}; return !!(L&&L.enabled)||(api&&api.st&&api.st.fx||[]).indexOf('flash')>=0; }
function tagOn(){ return P()['sign-on']!==false; }
function meter(){
  const bits=['flash '+costOf('flash'),'sparks '+costOf('sparks'),'glitter '+costOf('glitter'),'picture '+costOf('picture'),'name tag 1','smoke '+costOf('smoke'),'stun '+costOf('stun'),'marbles '+costOf('marbles'),'confetti '+costOf('confetti')];
  return `<p class="bfx-cap" data-card-meter>Layers ${used()} of ${cap()}. ${bits.join(', ')}.</p>`; }
function addons(i, primary){
  const st=api.st, second=st.fx[1]||'';
  let h='<div class="bfx-addons" data-addons="1">';
  const flashNeed=costOf('flash')||1;
  h+=checkbox('flash','Flash', flashOn(), flashNeed, 'Flash needs a free layer.');
  if(flashOn()&&primary!=='flash') h+=`<div class="bfx-addon-body" data-addon-body="flash">${coreOf('flash',['Colour','Size'])}</div>`;
  h+=checkbox('tag','Name tag', tagOn(), 1, 'The name tag needs a free layer.');
  if(tagOn()) h+=`<div class="bfx-addon-body" data-addon-body="tag">${nameTag()}</div>`;
  const secondNeed=second?costOf(second):1;
  h+=checkbox('second','Second effect', !!second, secondNeed, 'A second effect needs a free layer.');
  if(second) h+=`<div class="bfx-addon-body" data-addon-body="second"><div class="bfx-locked"><b>${esc((api.TYPES[second]||{}).label||second)}</b> <button type="button" class="link" data-addon-clear="1">Remove</button></div>${coreOf(second,['Colour','Size','Amount'])}</div>`;
  else if(st.addonSecond) h+=`<div class="bfx-addon-body" data-addon-body="second">${miniGrid()}</div>`;
  // 1.7.6 tracerstab: no Tracers add-on. Tracers is its own top tab with its own Build tracer pack; Blood FX has no tracer option.
  h+='</div>';
  return h; }
function miniGrid(){
  const list=(api.MAIN||[]).filter(t=>api.offered?api.offered(t):true).concat(api.listedStock?api.listedStock():[]);
  const fx=api.st&&api.st.fx||[];
  return `<div class="bfx-cards bfx-grid" role="radiogroup">${list.map(t=>{
    const T=api.TYPES[t]||{label:t};
    const need=api.minCost?api.minCost(t):costOf(t);
    const usedAt=fx.findIndex((x,j)=>j!==1&&x===t);
    const why=usedAt>=0?`Used in Effect ${usedAt+1}`:(need>free()?`Needs ${need} layers`:'');
    return `<button type="button" class="bfx-card bfx-fx" data-addon-type="${esc(t)}"${why?` aria-disabled="true" title="${esc(why)}"`:''}><b>${esc(T.label)}</b><small>${esc(why||T.sub||'')}</small><span class="bfx-cost">+${costOf(t)}</span></button>`; }).join('')}</div>`; }
const FW={
  launch:[['fw-height','Launch height',2,30,0.5,'m',3.5],['fw-delay','Launch delay',0,1,0.1,'s',0]],
  burst:[['fw-burst-size','Burst size',2,6,0.5,'m',4],['fx-opacity','Opacity',10,100,5,'%',100],['fw-burst-width','Burst width',1,2,0.1,'×',1],['fw-life','Burst life',0.7,3,0.1,'s',1.8]],
  after:[['fw-variety','Variety',0,100,5,'%',0],['fw-burst-count','Burst particles',12,100,4,'',60],['fw-crackle','Crackle',0,100,10,'%',50]],
  hold:['fw-tag-hold','Tag hold',0.2,1.2,0.1,'s',0.6]
};
const PARTICLE_PICK=[['sparks','Sparks'],['confetti','Confetti'],['png','PNG'],['texture','Texture']];
function fwNum(key, fallback){ const n=+P()[key]; return Number.isFinite(n)?n:fallback; }
function fwSlider(key, label, min, max, step, unit, def){
  const v=Math.min(max, Math.max(min, fwNum(key, def)));
  const shown=+v.toFixed(2);
  return `<div class="bfx-range" id="bfx-k-${esc(key)}"><div class="bfx-row"><span class="bfx-lab">${esc(label)}</span><span class="bfx-val"><input type="number" class="bfx-num" data-rn="${esc(key)}" min="${min}" max="${max}" step="${step}" value="${shown}" inputmode="decimal" aria-label="${esc(label)} value"><span class="bfx-unit">${esc(unit)}</span></span></div>
    <div class="bfx-rt"><input type="range" data-rk="${esc(key)}" min="${min}" max="${max}" step="${step}" value="${v}" data-unit="${esc(unit)}" aria-label="${esc(label)}"></div></div>`; }
function capOn(name){ const c=window.MM&&MM.S&&MM.S.caps; return !!(c&&c[name]===true); }
function fireworkOn(){ return capOn('firework')&&(String(P()['motion-preset']||'')==='firework'||P()['hs-firework']===true); }
function lightningOn(){ return capOn('lightning')&&String(P()['motion-preset']||'')==='lightning'; }
function particleSeg(key, current){
  const cur=String(current||'');
  return `<div class="bfx-row"><span class="bfx-lab">Particles</span><span class="bfx-seg" role="group" aria-label="Particles">${PARTICLE_PICK.map(([id,label])=>`<button type="button" data-fw-pick="${esc(key)}" data-fw-str="${id}" class="${cur===id?'on':''}">${label}</button>`).join('')}</span></div>`; }
function fireworkPanel(){
  const shape=fwNum('fw-burst-shape',0)>=0.5, pop=fwNum('fw-tag-pop',1)>=0.5, trail=fwNum('fw-trail',1)>=0.5, inOut=fwNum('fw-in-out',0)>=0.5;
  const pngLook=String(P()['glitter-kind']||P()['glitter-layer']||'')==='png';
  // Model 2 (Hit Sounds firework) writes and previews Sparks when nothing is picked; model 1 keeps Confetti (2026-12-03)
  const model2=(P()['hs-firework']===true||P()['hs-firework']==='true')&&Number(P()['hs-firework-model'])>=2;
  const kind=String(P()['fw-particle']||(pngLook?'png':(model2?'sparks':'confetti')));
  const rows=list=>list.map(s=>fwSlider(...s)).join('');
  let h='<div class="bfx-cap">A shell rises. The burst at the top is the particle you pick.</div>';
  h+='<div class="bfx-st">Launch</div>'+rows(FW.launch);
  h+=`<div class="bfx-row"><span class="bfx-lab">Trail</span><span class="bfx-seg" role="group" aria-label="Trail"><button type="button" data-fw="fw-trail" data-fw-val="0" class="${trail?'':'on'}">Off</button><button type="button" data-fw="fw-trail" data-fw-val="1" class="${trail?'on':''}">On</button></span></div>`;
  h+='<div class="bfx-st">Burst</div>'+particleSeg('fw-particle', kind);
  h+=rows(FW.burst);
  h+=`<div class="bfx-row"><span class="bfx-lab">Burst shape</span><span class="bfx-seg" role="group" aria-label="Burst shape"><button type="button" data-fw="fw-burst-shape" data-fw-val="0" class="${shape?'':'on'}">Flat</button><button type="button" data-fw="fw-burst-shape" data-fw-val="1" class="${shape?'on':''}">Round</button></span></div>`;
  // 1.8.2: In, then out (host_motion fw-in-out, firework_chain._in_out): the burst pulls in to the centre first, then bursts out.
  h+=`<div class="bfx-row"><span class="bfx-lab">In, then out</span><span class="bfx-seg" role="group" aria-label="In, then out"><button type="button" data-fw="fw-in-out" data-fw-val="0" class="${inOut?'':'on'}">Off</button><button type="button" data-fw="fw-in-out" data-fw-val="1" class="${inOut?'on':''}">On</button></span></div>`;
  h+=rows(FW.after);
  h+='<div class="bfx-st">Name tag</div>';
  h+=`<div class="bfx-row"><span class="bfx-lab">Pops at the top</span><span class="bfx-seg" role="group" aria-label="Name tag pops at the top"><button type="button" data-fw="fw-tag-pop" data-fw-val="0" class="${pop?'':'on'}">Off</button><button type="button" data-fw="fw-tag-pop" data-fw-val="1" class="${pop?'on':''}">On</button></span></div>`;
  if(pop) h+=fwSlider(...FW.hold);
  return `<div class="bfx-firework" data-firework="1">${h}</div>`; }
function lightningPanel(){
  const hgt=fwNum('ln-height',6), kind=String(P()['ln-particle']||'sparks');
  const heights=[[0,'Off'],[3,'3 m'],[6,'6 m'],[12,'12 m']];
  let h='<div class="bfx-cap">A bolt and the impact use the particle you pick.</div>';
  h+=particleSeg('ln-particle', kind);
  h+=`<div class="bfx-row"><span class="bfx-lab">Bolt height</span><span class="bfx-seg" role="group" aria-label="Bolt height">${heights.map(([v,label])=>`<button type="button" data-fw="ln-height" data-fw-val="${v}" class="${Math.abs(hgt-v)<0.1?'on':''}">${label}</button>`).join('')}</span></div>`;
  const colour=hexOf(P()['ln-colour'],'#FFFFFF');
  h+=`<div class="bfx-row"><span class="bfx-lab">Bolt colour</span><button type="button" class="bfx-sw bfx-colour" data-cw data-box="ln-colour" data-hexv="${esc(colour)}" aria-label="Bolt colour" title="Bolt colour" style="background:${esc(colour)}"></button></div>`;
  return `<div class="bfx-lightning" data-lightning="1">${h}</div>`; }
// 1.8.7: a card's Movement menu is drawn by the motion browser (motion-browser.js): a button and tiles over the same
// <select>, which stays the thing a pick changes. The one-option "Classic" menu of a card with no motions stays a menu.
function browse(t, slot, plain, row){
  const MB=window.MMMotionBrowser;
  return plain&&MB&&MB.card?MB.card(row,{card:t,slot:slot,free:free()}):row; }
function effect1Motion(t){
  const fw=fireworkOn(), ln=lightningOn();
  const plain=window.MMPlain&&MMPlain.owns&&MMPlain.owns(t)&&MMPlain.movesOf;
  let opts='';
  if(plain){
    const cur=MMPlain.moveOf?MMPlain.moveOf(t):'';
    opts=MMPlain.moveOptions(t, fw||ln?'':cur);
  } else opts=`<option value="classic"${fw||ln?'':' selected'}>Classic</option>`;
  if(capOn('lightning')) opts+=`<option value="lightning"${ln?' selected':''}>Lightning</option>`;
  let h=`<div class="bfx-st">Movement</div>`+browse(t,0,!!plain,`<label class="bfx-row" data-plain-of="${esc(t)}"><span class="bfx-lab">Movement</span><select data-plain-move-select="1" data-plain-card="${esc(t)}" data-effect-slot="0" aria-label="Movement">${opts}</select></label>`);
  if(fw) h+=fireworkPanel();
  if(ln) h+=lightningPanel();
  return `<div class="bfx-sec bfx-move">${h}</div>`; }
function more(t, i){
  const st=api.st, id='more-'+t, open=!!(st.fold&&st.fold[id]);
  let inner='';
  if(api.presets) inner+=`<div class="bfx-st">Looks</div>${api.presets(t)}`;
  if(window.MMPlain&&MMPlain.owns&&MMPlain.owns(t)&&MMPlain.movesOf){
    if(i!==0){
      const cur=MMPlain.moveOf?MMPlain.moveOf(t):'';
      const opts=MMPlain.moveOptions(t, cur);
      inner+=`<div class="bfx-st">Movement</div>`+browse(t,i,true,`<label class="bfx-row" data-plain-of="${esc(t)}"><span class="bfx-lab">Movement</span><select data-plain-move-select="1" data-plain-card="${esc(t)}" aria-label="Movement">${opts}</select></label>`); }
    inner+=`<div data-plain-of="${esc(t)}">${MMPlain.sizeRows?MMPlain.sizeRows(t):''}${MMPlain.extraRows?MMPlain.extraRows(t):''}</div>`;
    inner+=slider(t,'hs-'+t+'-spin', t==='sparks'?'Lightspeed / Spin':'Spin');
    if(t==='sparks') inner+=`<div class="bfx-cap" data-lightspeed="1">Lightspeed / Spin is off for a normal spark. Turn it on for the radial warp-speed beam.</div>`;
    if(t!=='sparks') inner+=slider(t,'hs-'+t+'-fade','Fade'); }
  ['smoke-glow','hs-marbles-spread','hs-confetti-spread','hs-marbles-bounce','picture-spread','picture-gravity','picture-fade','spark-glow','spark-drag'].forEach(k=>{
    if(t==='sparks'&&(k==='spark-glow'||k==='spark-drag')) return;
    if(k===sizeKey(t)||k===amountKey(t)||k===speedKey(t)||k===fallKey(t)||k===lifeKey(t)) return;
    const bit=slider(t,k);
    if(bit) inner+=bit; });
  // 1.7.6 fwfix (Jay, Dec 16): Confetti has no Dots option. The stock dots were the white dots on Confetti packs.
  return `<details class="bfx-fold" data-fold="${id}"${open?' open':''}><summary>More</summary>${inner}</details>`; }
function fxBody(i, next){
  api=next||api;
  const st=api.st, k='e'+(i+1), t=st.fx[i];
  if(!t||st.grid[k]) return (api.grid?api.grid(i):'')+(i>0?'':meter());
  const T=api.TYPES[t]||{label:t,ic:'shapes'};
  let h=`<div class="bfx-cardlayout" data-plain-of="${esc(t)}" data-card="${esc(t)}">`;
  h+=`<div class="bfx-locked"><span><b>${esc(T.label)}</b><small>+${costOf(t)} layer${costOf(t)===1?'':'s'}</small></span><button type="button" class="link" data-grid="${k}">Change effect</button></div>`;
  const ln=window.MMLightning;
  const body=t==='firework'?(ln&&ln.fireworkPanel?ln.fireworkPanel(api):fireworkPanel()):t==='lightning'&&ln&&ln.panel?ln.panel(api):coreOf(t);
  h+=`<div data-core-block="1">${body}</div>`;
  const storm=t==='firework'||t==='lightning';
  if(i===0&&!storm) h+=effect1Motion(t);
  if(!storm) h+=library(t);
  if(i===0) h+=addons(i, t);
  if(!storm) h+=more(t, i);
  if((t==='flash'||t==='smoke')&&window.MMHitMarker&&MMHitMarker.html) h+=MMHitMarker.html(t);   // 1.8.2 Hit Marker
  h+=meter();
  h+='</div>';
  return h; }
async function writeBox(key, value){
  if(!api||!api.writeMany) return;
  if(key==='hs-confetti-palette'){ await api.writeMany([[key, value]]); return; }
  if(key.indexOf('smoke-gradient:')===0){
    const i=+key.split(':')[1];
    const cur=P()['smoke-gradient'];
    const next=(Array.isArray(cur)&&cur.length>=3?cur.slice(0,3):['#1E6BFF','#9D3BFF','#FF5CC8']).slice();
    next[i]=value;
    await api.writeMany([['smoke-colour-mode','gradient'],['smoke-gradient', next]]);
    return; }
  const pairs=[[key, value]];
  if(key==='hs-marbles-colour'||key==='hs-marbles-colour2'||key==='hs-marbles-colour3'){
    pairs.push(['hs-marbles-colour-mode','tint']);
    if(key==='hs-marbles-colour2'||key==='hs-marbles-colour3') pairs.push(['hs-marbles-mode','multi'],['hs-marbles-colour-kind','legacy']);
    else pairs.push(['hs-marbles-colour-kind','solid']); }
  if(key==='hs-confetti-shade'||key==='hs-confetti-shade2'||key==='hs-confetti-shade3') pairs.push(['hs-confetti-colour-mode','tint']);
  const card=(document.querySelector('[data-card]')||{dataset:{}}).dataset.card;
  if(card&&P()['hs-'+card+'-strobe']===true&&window.MMFx&&MMFx.boxStrobe){
    MMFx.boxStrobe(card, key, value).forEach(p=>pairs.push(p)); }
  await api.writeMany(pairs); }
async function chooseShape(card, id){
  if(!card||!id||!api) return;
  const key=card==='marbles'?'hs-marbles-lib':'hs-confetti-lib';
  const png=card==='marbles'?'hs-marbles-png':'hs-confetti-png';
  const pairs=[[key, id]];
  if(id!=='png') pairs.push([png, '']);
  if(card==='confetti') pairs.push(['hs-confetti-colour-mode', id==='classic'?'keep':'tint']);
  if(api.writeMany) await api.writeMany(pairs);
  else if(api.writeKey){ for(const pair of pairs) await api.writeKey(pair[0], pair[1]); }
  if(api.render) api.render(); }
async function toggle(name, onNow){
  const st=api.st;
  if(name==='flash'){
    if(st.fx[0]==='flash'&&!onNow){ await api.removeType(0); return; }
    if(st.fx.indexOf('flash')>=0&&!onNow){ await api.removeType(st.fx.indexOf('flash')); return; }
    await api.layerSet('flash', onNow); await api.refresh(); api.render(); return; }
  if(name==='tag'){ await api.answer('tag.show', onNow); return; }
  if(name==='second'){
    if(!onNow){ if(st.fx[1]) await api.removeType(1); st.addonSecond=false; api.render(); return; }
    st.addonSecond=true; api.render(); return; }
}
function mount(next){
  api=next;
  if(!wired){ wired=true;
  document.addEventListener('click', async function(e){
    const inLib=e.target.closest&&e.target.closest('[data-lib-menu]');
    if(!inLib&&document.querySelectorAll) document.querySelectorAll('[data-lib-menu]').forEach(menu=>{ const list=menu.querySelector('.bfx-lib-list'); if(list) list.hidden=true; });
    const add=e.target.closest&&e.target.closest('[data-colour-add]');
    if(add&&add.closest('#bfx')){ e.preventDefault(); e.stopPropagation(); addColour(add.getAttribute('data-colour-add')); if(api&&api.render) api.render(); return; }
    const drop=e.target.closest&&e.target.closest('[data-colour-remove]');
    if(drop&&drop.closest('#bfx')){ e.preventDefault(); e.stopPropagation(); removeColour(drop.getAttribute('data-colour-remove')); if(api&&api.render) api.render(); return; }
    const fwPick=e.target.closest&&e.target.closest('[data-fw-pick]');
    if(fwPick&&fwPick.closest('#bfx')&&!document.body.classList.contains('bfx-busy')){
      e.preventDefault(); e.stopPropagation();
      const key=fwPick.getAttribute('data-fw-pick'), val=fwPick.getAttribute('data-fw-str');
      if(api&&api.writeMany) await api.writeMany([[key, val]]);
      else if(api&&api.put) await api.put(key, val);
      if(api&&api.render) api.render();
      return; }
    const fw=e.target.closest&&e.target.closest('[data-fw]');
    if(fw&&fw.closest('#bfx')&&!document.body.classList.contains('bfx-busy')){
      e.preventDefault(); e.stopPropagation();
      const key=fw.getAttribute('data-fw'), val=+fw.getAttribute('data-fw-val');
      const pairs=[[key, val]];
      if(key==='ln-height') pairs.push(['tag-bolt-height', val]);
      if(api&&api.writeMany) await api.writeMany(pairs);
      else if(api&&api.put) await api.put(key, val);
      if(api&&api.render) api.render();
      return; }
    const box=e.target.closest&&e.target.closest('[data-box]');
    if(box&&box.closest('#bfx')&&!document.body.classList.contains('bfx-busy')){
      e.preventDefault(); e.stopPropagation();
      openBox(box); return; }
    const libOpen=e.target.closest&&e.target.closest('[data-lib-open]');
    if(libOpen&&libOpen.closest('#bfx')){
      const menu=libOpen.closest('[data-lib-menu]');
      if(!menu) return;
      e.preventDefault();
      if(e.stopImmediatePropagation) e.stopImmediatePropagation();
      const list=menu.querySelector('.bfx-lib-list');
      if(list) list.hidden=!list.hidden;
      return; }
    const libPick=e.target.closest&&e.target.closest('[data-lib-pick]');
    if(libPick&&libPick.closest('#bfx')){
      e.preventDefault(); e.stopPropagation();
      await chooseShape(libPick.getAttribute('data-lib-card'), libPick.getAttribute('data-lib-pick'));
      return; }
    const pick=e.target.closest&&e.target.closest('[data-addon-type]');
    if(pick&&pick.closest('#bfx')){
      e.preventDefault(); e.stopPropagation();
      if(pick.getAttribute('aria-disabled')==='true') return;
      api.st.addonSecond=false;
      await api.pickType(1, pick.dataset.addonType); return; }
    const clear=e.target.closest&&e.target.closest('[data-addon-clear]');
    if(clear){ e.preventDefault(); e.stopPropagation(); await api.removeType(1); return; }
  }, true);
  document.addEventListener('change', async function(e){
    const t=e.target;
    if(!t.closest||!t.closest('#bfx')) return;
    if(t.dataset.addon!=null){ e.stopPropagation(); await toggle(t.dataset.addon, t.checked); return; }
    if(t.dataset.extra){ e.stopPropagation(); if(api.put) await api.put(t.dataset.extra, t.checked); if(api.render) api.render(); return; }
    if(t.dataset.strobe){
      e.stopPropagation();
      const card=t.dataset.strobe, key='hs-'+card+'-strobe', picked=colourKeys(card);
      const pairs=[[key, !!t.checked]];
      if(t.checked){
        const a=picked[0]?picked[0].value:'#FFFFFF';
        const b=picked[1]?picked[1].value:'#FFFFFF';
        pairs.push([key+'-a', a],[key+'-b', b]);
        if(card==='sparks') pairs.push(['hs-sparks-morph', false]); }
      if(api.writeMany) await api.writeMany(pairs);
      return; }
    if(t.dataset.fwColour){
      e.stopPropagation();
      const hex=String(t.value||'').toUpperCase();
      if(/^#[0-9A-F]{6}$/.test(hex)){
        if(api.writeMany) await api.writeMany([[t.dataset.fwColour, hex]]);
        else if(api.put) await api.put(t.dataset.fwColour, hex);
        if(api.render) api.render(); }
      return; }
    if(t.dataset.libSelect){
      e.stopPropagation();
      await chooseShape(t.dataset.libSelect, t.value);
      return; }
  }, true);
  }
}
window.MMCardLayout={on, mount, fxBody, coreOf, colours, colourKeys, addons, meter, library, sizeKey, CORE, addColour, removeColour, colourTarget, openBox, maxColours, colourLimit, fireworkPanel, lightningPanel, fwSlider};
})();
