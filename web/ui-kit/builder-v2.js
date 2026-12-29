/* Builder v2. This is the layout a fresh open uses. ?layout=cards keeps the
   1.5.2 cards, and ?layout=classic keeps the older builder. ?layout=v2 forces
   this column even when a saved choice says otherwise. A throw falls back
   without writing a layout. The preview stays where the host put it.
   State and host writes stay in bloodfx-builder.js. Colour boxes stay in
   card-layout.js. Public: window.MMBuilderV2. */
'use strict';
(function(){
const PRIMARY=['confetti','marbles','sparks','glitter','shards'];   // shards (1.9.3): only where the host offers it
// Firework and Lightning are host cards (cardOn writes hs-*-model=2 and the Firework H12 values). They are Primary effects too,
// but only where the host offers them (getLayerState().headshot lists them), so a build without them shows the four above.
const STORM=['lightning'];   // 1.8.6: Firework is a Name Tag motion
const SECONDARY=['flash','smoke'];
// 1.7.6 tracerstab (approved mockup, Dec 14 2026): three steps. The Extras step (tracers On / Off) is gone: Tracers is its own top tab.
const STEPS=[{id:'tag',label:'Name tag'},{id:'primary',label:'Primary'},{id:'secondary',label:'Secondary'}];
// Catalog numbers only, copied from the shipped preset packs. Nothing here is a new value.
// Lightning: modmaker/assets/stock_effects/presets/lightning/preset.json (Lightning v2, approved structure),
// also listed in web/ui-kit/effects_catalog.json presets.lightning. Pictures: the pack's placeholder-cloud.png.
// Firework: modmaker/assets/stock_effects/presets/firework/preset.json (Firework v4, approved structure),
// also presets.firework. Pictures: placeholder-shell.png and placeholder-logo.png.
// The copies under web/ui-kit/assets/fx-presets/ are those same files so the kit and the browser preview can load them.
const CATALOG={
  lightning:{
    label:'Lightning', duration:1.6, layers:6,
    source:'modmaker/assets/stock_effects/presets/lightning/preset.json',
    events:[
      {emitter:'sp_smoke',start:0.125,end:0.375,zoom:1},
      {emitter:'sp_impact',start:0.125,end:0.375,zoom:1},
      {emitter:'sp_bolt',start:0.125,end:0.375,zoom:1},
      {emitter:'sp_bolt_b',start:0.175,end:0.425,zoom:1},
      {emitter:'sp_cloud',start:0,end:0.25,zoom:1},
      {emitter:'sp_flash',start:0.125,end:0.375,zoom:1}
    ],
    omit:['sp_smoke_big','sp_sparks','sp_glitter','sp_sign','sp_picture'],
    art:{emitter:'sp_cloud',start:0,end:0.25,zoom:1,aspect:[3.2,1.33],src:'assets/fx-presets/placeholder-cloud.png',label:'Cloud PNG'}
  },
  firework:{
    label:'Firework', duration:1.65, layers:4,
    source:'modmaker/assets/stock_effects/presets/firework/preset.json',
    events:[
      {emitter:'sp_flash',start:0.69697,end:0.939394,zoom:1},
      {emitter:'sp_sparks',start:0.242424,end:0.484848,zoom:1},
      {emitter:'sp_picture',start:0.69697,end:0.939394,zoom:1},
      {emitter:'sp_sign',start:0.606061,end:0.848485,zoom:1}
    ],
    omit:['sp_smoke_big','sp_smoke','sp_glitter'],
    art:{emitter:'sp_picture',start:0.69697,end:0.939394,zoom:1,aspect:[1,1],src:'assets/fx-presets/placeholder-shell.png',label:'Shell / burst PNG'},
    logo:{label:'Name tag (uses the export\'s sign when empty)',src:'assets/fx-presets/placeholder-logo.png',aspect:[1,1]}
  }
};
let api=null, wired=false, broken=false;
function search(){ try{ return String(location.search||''); }catch(e){ return ''; } }
function on(){
  const q=search();
  if(/[?&]layout=v2\b/.test(q)) return true;
  if(/[?&]layout=(?:cards|classic)\b/.test(q)) return false;
  try{ const v=localStorage.getItem('mm.layout'); if(v==='cards'||v==='classic') return false; }catch(e){}
  return true;
}
function failed(){ return broken; }
function fail(err){
  broken=true;
  try{ console.warn('[ModMaker] builder v2 failed; using the current layout', err&&(err.message||err)); }catch(e){}
}
// Host types land on one section. The name tag is always the first section and is not an effect.
// A type this column does not offer (picture, snow, emp, stock confetti) stays in overflow: it has no step here.
// 'tracer' is not a Blood FX effect (Tracers is its own tab) and is never counted.
function sections(types){
  const list=Array.isArray(types)?types.filter(t=>t!=null&&t!==''):[];
  const primary=[], secondary=[], overflow=[];
  list.forEach(t=>{
    if(PRIMARY.indexOf(t)>=0||STORM.indexOf(t)>=0) primary.push(t);
    else if(SECONDARY.indexOf(t)>=0) secondary.push(t);
    else if(t==='tracer'||t==='stun') {}
    else overflow.push(t);
  });
  return {
    order:['tag','primary','secondary'],
    tag:'Name tag',
    primary:primary[0]||null,
    secondary:secondary[0]||'none',
    overflow:primary.slice(1).concat(secondary.slice(1), overflow)
  };
}
function used2(types){
  const s=sections(types);
  let n=0;
  if(s.primary) n+=1;
  if(s.secondary&&s.secondary!=='none') n+=1;
  n+=(s.overflow||[]).length;
  return n;
}
function counterText(types){ const n=used2(types); return n>2?n+' effects (max 2)':n+' of 2'; }
function esc(s){ return api&&api.esc?api.esc(s):String(s==null?'':s); }
function types(){ return api&&api.hostTypes?api.hostTypes():[]; }
function current(){
  const id=api&&api.st&&api.st.v2open;
  return STEPS.some(s=>s.id===id)?id:'tag';
}
function labelOf(t){
  if(!t||t==='none') return 'None';
  const T=api&&api.TYPES&&api.TYPES[t];
  return T&&T.label?T.label:String(t);
}
function summary(id){
  const s=sections(types());
  if(id==='tag') return !(window.MMMarble3d&&MMMarble3d.tagMode&&MMMarble3d.tagMode()!=='flat')&&api&&api.P&&api.P()['sign-on']===false&&api.P()['hs-firework']!==true?'Off':'On';
  if(id==='primary'){ const p=presetId(); if(p&&!s.primary) return CATALOG[p].label; return s.primary?labelOf(s.primary):'None'; }
  return labelOf(s.secondary);
}
function presetId(){
  const id=api&&api.P?api.P()['fx-preset']:'';
  return CATALOG[id]?id:'';
}
function pngSlot(){
  const id=presetId(), C=CATALOG[id];
  if(!C) return '';
  const file=api.st&&api.st.v2png&&api.st.v2png.png;
  const src=file&&file.url?file.url:C.art.src;
  return `<div class="bfx-sec" data-v2-slot="${id}"><div class="bfx-st">${esc(C.art.label)}</div><div class="bfx-tile-pic bfx-slot-pic"><img src="${esc(src)}" alt=""></div><div class="bfx-qb"><button type="button" class="btn sm" data-v2-png="png">Choose ${esc(C.art.label)}</button></div></div>`;
}
function logoSlot(){
  if(presetId()!=='firework') return '';
  const C=CATALOG.firework, file=api.st&&api.st.v2png&&api.st.v2png.logo;
  const src=file&&file.url?file.url:C.logo.src;
  return `<div class="bfx-sec" data-v2-slot="logo"><div class="bfx-st">${esc(C.logo.label)}</div><div class="bfx-tile-pic bfx-slot-pic"><img src="${esc(src)}" alt=""></div><div class="bfx-qb"><button type="button" class="btn sm" data-v2-png="logo">Choose logo PNG</button></div></div>`;
}
function stormOffered(id){
  if(!api||typeof api.offered!=='function'||!api.TYPES||!api.TYPES[id]) return false;
  try{ return !!api.offered(id); }catch(e){ return false; }
}
function primaryChoices(){
  const now=sections(types()).primary;
  const choices=[['confetti','Confetti'],['marbles','Marbles'],['sparks','Sparks'],['glitter','Glitter']];
  if(now==='shards'||stormOffered('shards')) choices.splice(2,0,['shards','Shards']);      // beside Confetti and Marbles
  STORM.forEach(id=>{ if(id===now||stormOffered(id)) choices.push([id,labelOf(id)]); });
  return choices;
}
// The Firework / Lightning panel the cards layout shows for the same card (MMLightning draws both).
function stormPanel(t){
  const ln=window.MMLightning, CL=window.MMCardLayout;
  let p='';
  try{
    if(t==='firework') p=ln&&ln.fireworkPanel?ln.fireworkPanel(api):(CL&&CL.fireworkPanel?CL.fireworkPanel():'');
    else p=ln&&ln.panel?ln.panel(api):(CL&&CL.coreOf?CL.coreOf(t):'');
  }catch(e){ p=''; }
  return `<div class="bfx-cardlayout" data-plain-of="${esc(t)}" data-card="${esc(t)}"><div data-core-block="1">${p}</div></div>`;
}
const UP=()=>!!(window.MMUiPreview&&MMUiPreview.on());      // UI preview (ui-preview.js)
// UI preview: a refused effect (Marbles beside a 3D shape above the head, no free layer) says why under the choices
const refused=()=>UP()&&api&&api.st&&api.st.lock&&api.st.lock.text?`<div class="bfx-why" role="alert">${esc(api.st.lock.text)}</div>`:'';
function primaryBody(){
  const t=sections(types()).primary;
  const choices=(UP()?[['none','None']]:[]).concat(primaryChoices());
  let h=pngSlot()+`<div class="bfx-cards" role="radiogroup" aria-label="Primary">${choices.map(([id,label])=>`<button type="button" class="bfx-card${(t||UP()&&'none')===id?' on':''}" role="radio" aria-checked="${(t||UP()&&'none')===id}" data-v2-primary="${id}"><b>${esc(label)}</b></button>`).join('')}</div>`+refused();
  if(!t){
    if(presetId()==='firework'&&window.MMTextureLib&&MMTextureLib.v2&&MMTextureLib.html){
      h+=MMTextureLib.html('firework');
      if(window.MMCardLayout&&MMCardLayout.colours) h+=MMCardLayout.colours('firework');
      return h;
    }
    return h+(presetId()?'':'<div class="bfx-cap">Pick a primary effect.</div>');
  }
  if(STORM.indexOf(t)>=0) return h+stormPanel(t)+(t==='lightning'&&api&&api.rng?api.rng('hs-lightning-life','lightning','Lifetime'):'');
  if(t==='shards') return h+(window.MMShards?MMShards.html():'');
  const look=s=>UP()&&window.MMTexlib&&MMTexlib.embedRow?MMTexlib.embedRow(s):'';      // UI preview: the texture row under Color
  const moves=s=>window.MMPlain&&MMPlain.pickMoves?MMPlain.pickMoves(s):'';      // 1.9.3: Glitter's own movements
  if(t==='glitter'&&UP()&&window.MMCardLayout) return h+MMCardLayout.coreOf('glitter',['Colour'])+look('glitter')+moves('glitter')+MMCardLayout.coreOf('glitter',['Amount','Size','Life'])+(api&&api.rng?api.rng('spark-glow','glitter','Glow'):'');
  if(t==='glitter'){
    if(window.MMCardLayout&&MMCardLayout.coreOf) h+=MMCardLayout.coreOf('glitter',['Colour'])+moves('glitter')+MMCardLayout.coreOf('glitter',['Amount','Size','Life']);
    if(api&&api.rng) h+=api.rng('spark-glow','glitter','Glow');
    return h;
  }
  const LP=window.MMLibraryPicker;   // Library (library-picker.js): one picker for flat textures, 3D shapes and animations, only when the host has it on
  if(LP&&LP.takes(t)) return h+LP.card(t,{texture:()=>MMTextureLib.html(t), colours:()=>window.MMCardLayout&&MMCardLayout.colours?MMCardLayout.colours(t):'',
    strip:()=>window.MMQuickWins&&MMQuickWins.pngStrip?MMQuickWins.pngStrip(t):'', plain:()=>window.MMPlain?MMPlain.html(t,{slot:0}):''});
  if(window.MMCardLayout&&MMCardLayout.colours) h+=MMCardLayout.colours(t);
  if(UP()&&t==='marbles'&&window.MMMarble3d&&MMMarble3d.solid()) return h+MMMarble3d.html()+(window.MMPlain?MMPlain.html(t,{slot:0}):'');
  // The shared Shape pop-out (the same component and grid as Flash and Firework); the old inline grid without it.
  if((t==='confetti'||t==='marbles'||t==='firework')&&window.MMTextureLib&&MMTextureLib.v2&&MMTextureLib.html) h+=MMTextureLib.html(t);
  else if((t==='confetti'||t==='marbles')&&window.MMCardLayout&&MMCardLayout.library) h+=MMCardLayout.library(t);
  // quick wins: up to 3 Your PNG pictures per pack (only while Your PNG is the shape; stock stays the default)
  if((t==='confetti'||t==='marbles')&&window.MMQuickWins&&MMQuickWins.pngStrip) h+=MMQuickWins.pngStrip(t);
  if(t==='marbles'&&window.MMMarble3d) h+=MMMarble3d.html();   // 3D shape (marble-3d.js), only when the host has it on
  if(window.MMBfxFlipbook) h+=MMBfxFlipbook.html(t);   // 1.8.9 animated cutouts, Confetti only (bfx-flipbook.js)
  if(t==='sparks') h+=look('sparks');
  // Effect 1 / Primary. slot 0 is the Firework movement, the same preset the cards layout writes.
  if(window.MMPlain&&typeof MMPlain.html==='function') h+=MMPlain.html(t,{slot:0});
  return h;
}
function secondaryFits(id){
  if(!api||typeof api.used!=='function'||typeof api.CAP!=='function'||typeof api.cost!=='function') return true;
  const now=sections(types()).secondary;
  if(id===now) return true;
  let free=api.CAP()-api.used();
  if(now&&now!=='none') free+=api.cost(now);
  return free>=api.cost(id);
}
function secondaryNote(){
  const pri=sections(types()).primary;
  if(!pri||!api||typeof api.CAP!=='function') return '';
  if(secondaryFits('flash')||secondaryFits('smoke')) return '';
  const names={confetti:'Confetti',marbles:'Marbles',sparks:'Sparks',glitter:'Glitter',shards:'Shards',firework:'Firework',lightning:'Lightning'};
  const rest=['confetti','marbles','sparks','glitter'].filter(id=>id!==pri).map(id=>names[id]);
  const list=rest.slice(0,-1).join(', ')+' or '+rest[rest.length-1];
  return `${names[pri]||pri} uses all ${api.CAP()} layers, so pick ${list} to add a second effect.`;
}
function secondaryBody(){
  const cur=sections(types()).secondary;
  const choices=[['none','None'],['flash','Flash'],['smoke','Smoke']];
  const note=secondaryNote();
  let h=`<div class="bfx-cards" role="radiogroup" aria-label="Secondary">${choices.map(([id,label])=>{
    const off=id!=='none'&&!secondaryFits(id);
    return `<button type="button" class="bfx-card${cur===id?' on':''}" role="radio" aria-checked="${cur===id}" data-v2-secondary="${id}"${off?' disabled aria-disabled="true"':''}><b>${esc(label)}</b></button>`;
  }).join('')}</div>`;
  h+=refused();
  if(note) h+=`<div class="bfx-why" data-v2-layer-note="1">${esc(note)}</div>`;
  const flashMoves=()=>window.MMPlain&&MMPlain.pickMoves?MMPlain.pickMoves('flash'):'';      // 1.9.3
  if(UP()&&cur==='smoke'&&window.MMCardLayout&&window.MMPlain) h+=smokeCard();
  else if(UP()&&cur==='flash'&&window.MMCardLayout){ const C=MMCardLayout, colour=C.coreOf('flash',['Colour']);
    h+=picked('flash',colour,window.MMTextureLib&&MMTextureLib.v2?MMTextureLib.html('flash'):'',flashMoves()+C.coreOf('flash').replace(colour,'')); }
  else {
  // The shared Shape pop-out (design mockup 2026-12-03): the flash texture, above Colour and Strength.
  if(cur==='flash'&&window.MMTextureLib&&MMTextureLib.v2&&MMTextureLib.html) h+=MMTextureLib.html('flash');
  if((cur==='flash'||cur==='smoke')&&window.MMCardLayout&&MMCardLayout.coreOf){
    if(cur==='flash') h+=flashMoves();
    const core=MMCardLayout.coreOf(cur), colour=cur==='smoke'&&window.MMPlain&&MMPlain.smokeMoves?MMCardLayout.coreOf(cur,['Colour']):'';
    // 1.8.8: smoke's own movements, under Colour as on the Primary cards
    h+=colour&&core.indexOf(colour)===0?colour+MMPlain.smokeMoves(STORM.indexOf(sections(types()).primary)>=0)+core.slice(colour.length):core;
    // 1.8.8: Size over time and the on/off switches, the same rows as the Primary cards
    if(cur==='smoke'&&window.MMPlain&&MMPlain.sizeRows) h+=`<div class="bfx-sec bfx-plain" data-plain-of="smoke">${MMPlain.sizeRows('smoke')}${MMPlain.extraRows('smoke')}</div>`; }
  }
  const LP=window.MMLibraryPicker;
  if(window.MMHitMarker&&MMHitMarker.html) h+=MMHitMarker.html(LP&&LP.away(cur)?'none':cur);   // 1.8.2: Punch / Impact ring row (not for an animation, which takes the place of what they change) + the Hit Marker card (stacks, works with None)
  return h;
}
/* the Library's row and drop box on top, when the host has an animated Smoke or Flash (library-picker.js); else the card's parts one after the other */
function picked(t,colours,texture,plain){ const LP=window.MMLibraryPicker;
  return LP&&LP.takes(t)?LP.card(t,{colours:()=>colours,texture:()=>texture,strip:()=>'',plain:()=>plain}):colours+texture+plain; }
// UI preview: Color, Movement, Size and Amount in view, the rest of the same rows in "More"
function smokeCard(){
  const C=MMCardLayout, parts=['Colour','Size','Amount'].map(x=>C.coreOf('smoke',[x])); let rest=C.coreOf('smoke');
  parts.forEach(x=>{ if(x) rest=rest.replace(x,''); });
  return picked('smoke',parts[0],window.MMTexlib&&MMTexlib.embedRow?MMTexlib.embedRow('smoke'):'',MMPlain.smokeMoves(STORM.indexOf(sections(types()).primary)>=0)+parts[1]+parts[2]+MMUiPreview.fold('smoke',rest+`<div class="bfx-sec bfx-plain" data-plain-of="smoke">${MMPlain.sizeRows('smoke')}${MMPlain.extraRows('smoke')}</div>`)); }
function body(id){
  if(id==='tag') return logoSlot()+(api&&api.tagBody?api.tagBody():'');
  if(id==='primary') return primaryBody();
  return secondaryBody();
}
function step(id, label, index){
  const isOpen=current()===id;
  return `<section class="bfx-step${isOpen?' open':''}" id="bfx-s-${id}" data-step="${id}" data-v2-step="${id}"><div class="bfx-sh" role="button" tabindex="0" data-v2-open="${id}" aria-expanded="${isOpen}"><span class="bfx-nb">${index+1}</span><b>${esc(label)}</b><span class="bfx-chip">${esc(summary(id))}</span>${isOpen?'':'<span class="bfx-ed">Edit</span>'}</div>${isOpen?`<div class="bfx-sb">${body(id)}</div>`:''}</section>`;
}
function splatHex(){
  const raw=api&&api.P?api.P()['colour-splat']:'';
  const s=String(raw||'#FF0000').trim();   // a new design's blood splat is red (webbridge DEFAULT_UI)
  return (s.charAt(0)==='#'?s:'#'+s).toUpperCase();
}
// The classic review step carries the splat colour. v2 replaces that column, so it needs its own swatch.
function splatRow(){
  const hex=splatHex();
  return `<div class="bfx-sec" data-v2-splat="1"><div class="bfx-st">Blood splat</div><div class="bfx-row"><span class="bfx-lab">Colour</span><button type="button" class="bfx-sw bfx-colour" data-cw data-box="colour-splat" data-hexv="${esc(hex)}" aria-label="Blood splat colour" style="background:${esc(hex)}"></button></div><div class="bfx-cap">Saved in bloodfx.dat with the pack. The tag and the splat keep their own colours.</div></div>`;
}
function shell(){
  const strip=STEPS.map(s=>`<button type="button" data-v2-open="${s.id}" role="tab" aria-selected="${current()===s.id}">${esc(s.label)}</button>`).join('');
  return (UP()?MMUiPreview.words:String)(`<div class="bfx-v2-col" data-layout="v2"><div class="bfx-strip" role="tablist" aria-label="Builder">${strip}</div>${STEPS.map((s,i)=>step(s.id,s.label,i)).join('')}${splatRow()}</div>`);
}
function paint(root, next){
  api=next||api;
  if(!on()||broken||!root) return false;
  root.innerHTML=shell();
  return true;
}
function redraw(){ if(api&&api.render) api.render(); }
async function pickPrimary(id){
  if(!api) return;
  const now=sections(types()).primary;
  if(id==='none'&&UP()){ api.st.lock=null; const i=now&&api.st&&api.st.fx?api.st.fx.indexOf(now):-1; if(i>=0&&api.removeType) await api.removeType(i); redraw(); return; }
  if(id==='shards'&&!stormOffered(id)) return;
  if(PRIMARY.indexOf(id)<0&&!(STORM.indexOf(id)>=0&&(id===now||stormOffered(id)))) return;
  if(id===now) return;
  const fx=api.st&&api.st.fx||[];
  if(fx.indexOf(id)>=0) return;
  const at=now?fx.indexOf(now):-1;
  if(at>=0){ await api.pickType(at, id); return; }
  if(fx[0]&&fx[1]){ if(api.toast) api.toast('Two effects are already on. Remove one first.'); return; }
  await api.pickType(fx[0]?1:0, id);
}
async function pickSecondary(id){
  if(!api) return;
  const now=sections(types()).secondary;
  if(id===now) return;
  const fx=api.st&&api.st.fx||[];
  if(id==='none'){
    const i=fx.indexOf(now);
    if(i>=0&&api.removeType) await api.removeType(i);
    else if(now==='flash'&&api.layerSet) await api.layerSet('flash', false);
    else if(now==='smoke'&&api.layerSet) await api.layerSet('effect', false);
    redraw();
    return;
  }
  if(fx.indexOf(id)>=0) return;
  if(!secondaryFits(id)) return;
  const at=fx.indexOf(now);
  if(at>=0){ await api.pickType(at, id); return; }
  if(fx[0]&&fx[1]){ if(api.toast) api.toast('Two effects are already on. Remove one first.'); return; }
  await api.pickType(fx[0]?1:0, id);
}
function localParam(key, value){
  const M=window.MM;
  if(M&&M.S&&M.S.params) M.S.params[key]=value;
}
async function clearCatalog(){
  if(!presetId()) return;
  localParam('fx-preset','');
  localParam('fx-preset-art','');
  const M=window.MM;
  if(M&&M.setParam){ try{ await M.setParam('fx-preset','',{final:true}); }catch(e){} }
  localParam('fx-preset','');
  if(api&&api.st) api.st.v2png=null;
}
async function applyCatalog(id){
  const C=CATALOG[id];
  if(!C||!api) return;
  const M=window.MM;
  localParam('fx-preset', id);
  localParam('fx-preset-art', C.art.src);
  if(M&&M.setParam){ try{ await M.setParam('fx-preset', id, {final:true}); }catch(e){ localParam('fx-preset', id); } }
  localParam('fx-preset', id);
  if(!api.st.v2png) api.st.v2png={};
  api.st.v2png.png=null; api.st.v2png.logo=null;
  const omit=C.omit||[];
  const has=em=>C.events.some(e=>e.emitter===em);
  if(omit.indexOf('sp_sign')>=0&&api.layerSet) await api.layerSet('sign', false);
  if(api.writeKey){
    await api.writeKey('sparks-on', omit.indexOf('sp_sparks')<0&&has('sp_sparks'));
    await api.writeKey('glitter-on', omit.indexOf('sp_glitter')<0&&has('sp_glitter'));
    await api.writeKey('smoke-on', omit.indexOf('sp_smoke')<0&&has('sp_smoke'));
  }
  if(has('sp_flash')&&api.layerSet) await api.layerSet('flash', true);
  api.st.v2open='primary';
  if(M&&M.preview&&M.preview.dirty) M.preview.dirty();
  redraw();
}
async function pickPng(kind){
  const slot=kind==='logo'?'logo':'png';
  const M=window.MM;
  let file=null;
  if(M&&M.bridge&&M.bridge.pickPresetPng){
    try{ const r=await M.bridge.pickPresetPng(slot); if(r&&r.ok!==false&&r.file) file=r.file; if(r&&r.hint&&M.toast) M.toast(r.hint,'info',4200); /* 1.7 N1 */ }catch(e){}
  }
  if(!api||!api.st) return;
  if(!api.st.v2png) api.st.v2png={};
  if(file) api.st.v2png[slot]=file;
  if(slot==='png'&&file&&file.url) localParam('fx-preset-art', file.url);
  if(M&&M.preview&&M.preview.dirty) M.preview.dirty();
  redraw();
}
function onClick(e){
  if(!on()||broken||!e.target||!e.target.closest) return;
  const open=e.target.closest('[data-v2-open]');
  const pri=e.target.closest('[data-v2-primary]');
  const sec=e.target.closest('[data-v2-secondary]');
  const png=e.target.closest('[data-v2-png]');
  if(!open&&!pri&&!sec&&!png) return;
  if(open&&open.closest&&!open.closest('#bfx')&&!open.closest('.bfx-strip')) return;
  e.preventDefault();
  if(e.stopPropagation) e.stopPropagation();
  if(open){
    const id=open.getAttribute('data-v2-open');
    if(!api||!api.st||!STEPS.some(s=>s.id===id)) return;
    api.st.v2open=id; if(UP()) api.st.lock=null;
    redraw();
    return;
  }
  if(png){ pickPng(png.getAttribute('data-v2-png')); return; }
  if(pri){ clearCatalog().then(function(){ pickPrimary(pri.getAttribute('data-v2-primary')); }); return; }
  if(sec) clearCatalog().then(function(){ pickSecondary(sec.getAttribute('data-v2-secondary')); });
}
function mount(next){
  api=next||api;
  if(wired||!document||!document.addEventListener) return;
  wired=true;
  document.addEventListener('click', onClick, true);
}
window.MMBuilderV2={on:on, failed:failed, fail:fail, sections:sections, used2:used2, counterText:counterText,
  PRIMARY:PRIMARY, STORM:STORM, SECONDARY:SECONDARY, catalog:CATALOG, applyCatalog:applyCatalog,
  paint:paint, mount:mount, shell:shell};
})();
