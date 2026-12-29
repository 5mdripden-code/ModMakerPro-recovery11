/* ModMaker Pro 1.3.0 rc3: the Blood FX builder (OPUS-REVIEW.md, combo/flow, combo/data/effects-spec.json).
   One column: Name tag -> Effect 1 -> Effect 2 -> Build pack (1.7.6: no Tracers step, Tracers is its own top tab): at most two effects on top of the name
   tag (Jay, 2026-11-06, docs/build-book/CONSERVATIVE.md; the layer meter stays as the backstop). One step is open at a time; finished
   steps fold into chips and answered questions fold into lines. Every effect starts from a preset; "Adjust" (closed) holds
   the basic knobs and "Advanced" inside it the rest. One "Layers N/7" meter.
   The builder borrows the kit's colour and choice controls (same ids, same params, same bridge calls), draws its own
   sliders with hard limits from headshot-data.js (effects-spec.json builder.safe: moderate, studied bands only) and writes
   everything through the step switches the host already owns (setLayerEnabled / setEffectSlot / setParam), so the
   preview and the export read the same values. A control with no write path in this host is not shown.
   Off with ?builder=0 (the 1.2.5 stepper comes back). Needs caps.stepToggles (getLayerState). Public: window.MMBuilder. */
'use strict';
(function(){
const ON=!/[?&]builder=0\b/.test(location.search);
window.MM_BUILDER_ON=ON;
if(!ON) return;
const M=window.MM; if(!M) return;
const $=id=>document.getElementById(id), esc=M.esc;
const HS=window.MM_HEADSHOT||{defaults:{},tested:{},ranges:{}};
const P=()=>M.S.params||{};
const LS=()=>M.S.layerState||null;
const caps=()=>M.S.caps||{};
const F=window.MM_FEATURES||{};
const X=()=>window.MMBuilderX&&window.MMBuilderX.on()?window.MMBuilderX:null;   // bloodfx-fx.js: flagged rc3 layers (modmaker/headshot_fx.py)
const store={get(k,d){ try{ const v=localStorage.getItem(k); return v==null?d:JSON.parse(v); }catch(e){ return d; } },
  set(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} }};
const sess={get(k,d){ try{ const v=sessionStorage.getItem(k); return v==null?d:JSON.parse(v); }catch(e){ return d; } },
  set(k,v){ try{ sessionStorage.setItem(k,JSON.stringify(v)); }catch(e){} }};

/* ---------------------------------------------------------------- data */
// headshot-data.js "builder" (from combo/data/effects-spec.json): slider limits, presets, controls per effect, pairs, crest
const BD=Object.assign({effects:[],safe:{},units:{},byEffect:{},byMotion:{},motions:{},presets:{},controls:{},pairs:[],crest:[],colourDefaults:{},
  colourWarnBelow:0.35,marblesLongStay:2.5,marblesEvents:3},HS.builder||{});
const SLOT=['smoke','snow','emp','stun','stock-confetti'];
const HS_LAYER_KEYS=['hs-crest','hs-marbles','hs-marbles-stay','hs-confetti','hs-confetti-colours','hs-shards'];   // webbridge _HS_LAYER_KEYS: can be refused at the 7-layer cap
// ev = where the effect fires on the preview timeline (same spots as the kit's Flash / Sparks / Effects / Logo labels)
const TYPES={
  picture:{label:'My picture',ic:'image',sub:'Your PNG bursts out',ev:9},
  glitter:{label:'Glitter',ic:'sparks',sub:'Bright specks',ev:9},
  sparks:{label:'Sparks',ic:'sparks',sub:'Streaks off the hit',ev:20,shift:true},
  flash:{label:'Flash',ic:'target',sub:'Quick light pop',ev:0},
  smoke:{label:'Smoke',ic:'smoke',sub:'Soft puff',ev:36,shift:true},
  marbles:{label:'Marbles',ic:'shapes',sub:'Bouncy balls',ev:36,hs:'hs-marbles'},
  confetti:{label:'Confetti',ic:'colours',sub:'Colour layers pop',ev:36,hs:'hs-confetti'},
  shards:{label:'Shards',ic:'sparks',sub:'Glass, ice and metal splinters',ev:36,hs:'hs-shards'},   // 1.9.3 (shards.js)
  firework:{label:'Firework',ic:'sparks',sub:'Your PNG launches and bursts',ev:36,hs:'hs-firework'},
  lightning:{label:'Lightning',ic:'sparks',sub:'Storm cloud, 2 bolts, impact',ev:20,hs:'hs-lightning'},
  snow:{label:'Snow',ic:'sky',sub:'Stock snow burst',ev:36,stock:true},
  emp:{label:'EMP',ic:'target',sub:'Stock EMP blast',ev:36,stock:true},
  stun:{label:'Stun gun',ic:'target',sub:'Stock stun sparks',ev:36,stock:true},
  'stock-confetti':{label:'Stock confetti',ic:'shapes',sub:'From an older design',ev:36,stock:true,kind:'confetti'}};
// EMP and Snow are cut from 1.3 (Jay, 2026-11-05/06, catalog flags fx.emp / fx.snow): no card; the host loads an
// older design that has one with the Effects step on None
// 1.8.6: Firework has no card, it is a Name Tag motion (firework-tag.js), so it no longer takes one of the two effect places
const MAIN=['picture','glitter','sparks','flash','smoke','marbles','confetti','shards','lightning'], STOCK=['stun'];
const CARDS=['marbles','confetti','shards','lightning'];
const offered=t=>!CARDS.includes(t)||!!((LS()||{}).headshot||{})[t];
const MAX_FX=2;
// every shipping effect in effects-spec.json needs a card in MAIN or STOCK, or users can't pick it
const NO_CARD=(BD.effects||[]).filter(t=>!TYPES[t]||!MAIN.concat(STOCK).includes(t));
if(NO_CARD.length) console.error('Blood FX builder: no picker card for '+NO_CARD.join(', '));
// A preset is a full state for its effect (v: host keys; match: the keys that decide which card is lit; slot: Snow / EMP / Stun)
const PRESETS=Object.assign({'stock-confetti':[{id:'stock',label:'Stock',slot:{}}]},BD.presets);
const LABEL={'wizard-burst':'Amount','wizard-spark':'Amount','wizard-flash':'Opacity','spark-duration':'Life',
  'particle-size':'Size','particle-size-var':'Size variety','picture-spread':'Spread','picture-speed':'Speed (exact)','picture-gravity':'Gravity',
  'picture-life':'Life','picture-fade':'Fade','picture-flip':'Spin speed','glitter-size':'Glitter size','spark-glow':'Glow','spark-length':'Length',
  'spark-speed':'Speed','sparkThrowM':'Throw distance','spark-fall':'Fall','spark-drag':'Drag','smoke-size':'Size','smoke-opacity':'Opacity',
  'smoke-glow':'Glow','fx-size':'Size','fx-snow-var':'Size variety','sign-scale':'Size','timing-rise':'Height','sign-spin-speed':'Spin speed',
  'hs-cone-size':'Thickness','hs-cone-width':'Spread','hs-cone-speed':'Throw','hs-cone-life':'Life','hs-cone-rate':'Amount',
  'hs-sparks-morph-hold':'Hold start colour','hs-smoke-morph-hold':'Hold start colour',
  'hs-crest-size':'Size','hs-crest-light':'Light','hs-crest-range':'Light range','hs-crest-life':'Duration',
  'hs-marbles-count':'Count','hs-marbles-size':'Size','hs-marbles-stay':'Stay time','hs-marbles-bounce':'Bounce','hs-marbles-spread':'Spread',
  'hs-confetti-colours':'Colour layers','hs-confetti-size':'Size','hs-confetti-speed':'Speed','hs-confetti-spread':'Spread','hs-confetti-amount':'Amount',
  // Blood FX quick wins (modmaker/bfx_quickwins.py)
  'hs-glitter-life':'Lifetime','hs-flash-life':'Lifetime','hs-smoke-life':'Lifetime','hs-lightning-life':'Lifetime',
  'hs-sparks-thickness':'Thickness','hs-smoke-soft':'Softness','hs-smoke-spread':'Spread','hs-smoke-fall':'Fall',
  // 1.8.2 size / opacity (modmaker/bfx_quickwins.py SIZE_OPACITY_KEYS)
  'flash-size':'Size','spark-opacity':'Opacity','glitter-opacity':'Opacity','fx-opacity':'Opacity','extra-sprite-size':'Scale'};
const UNIT={'hs-marbles-size-strength':'%','hs-confetti-size-strength':'%','hs-sparks-size-strength':'%','hs-smoke-size-strength':'%','hs-cone-size':'%','hs-cone-width':' m','hs-cone-speed':' m/s','hs-cone-life':' s','hs-cone-rate':'/s','hs-sparks-morph-hold':' of life','hs-smoke-morph-hold':' of life',
  'hs-crest-size':' m','hs-crest-light':'×','hs-crest-range':' m','hs-crest-life':' s','hs-marbles-stay':' s','hs-marbles-bounce':'%',
  'hs-marbles-size':'×','hs-marbles-spread':'×','hs-confetti-size':'×','hs-confetti-speed':'×','hs-confetti-spread':'×','hs-confetti-amount':' per colour',
  'hs-glitter-life':'%','hs-flash-life':'%','hs-smoke-life':'%','hs-lightning-life':'%','hs-sparks-thickness':'%','hs-smoke-soft':'%',
  'hs-smoke-spread':'×','hs-smoke-fall':' m/s²',
  'flash-size':'%','spark-opacity':'%','glitter-opacity':'%','fx-opacity':'%','extra-sprite-size':'%'};
const PAIRS=BD.pairs, CREST=BD.crest.map(c=>({id:c.id,label:c.label,v:c.values}));
// Name tag motions: six up front, the rest grouped (logo-motions.js ids; the kit's own buttons do the wiring).
const POPULAR=['rise','float','popin','hover','slam','firework'];
// 1.8.6: the lists Jay approved (docs/motions-186/CATALOG.md), and zoom-pop, the one a new design starts on. A design on a motion that left them still shows it, first.
const GROUPS=[['Classic',['rise','float','grow','zoom-pop','hang','sway','tilt','spin']],
  ['Signature',['popin','hover','suck','jukeflip','rocket','windup','slam','snap','firework']],
  ['Complex',['twirl','glitch','unfold','tada','popout','heartbeat','pendulum','spring','blink']]];
// 1.8.8: the page shows them as one flat list; the group names above only set the order
const movesFor=cur=>{ const ids=[].concat(...GROUPS.map(g=>g[1])); return ids.includes(cur)?ids:[cur].concat(ids); };
const HEIGHT_MOTIONS=['rise','float','shrink-out'], SPIN_MOTIONS=['spin','spin-in','tumble'];
// 1.7.6 tracerstab: no 'tracers' step. Tracers is its own top tab with its own Build tracer pack; Blood FX has no tracer option.
const STEPS=['tag','e1','e2','build'];
const NAMES={tag:'Name tag',e1:'Effect 1',e2:'Effect 2',build:'Build pack'};

/* ---------------------------------------------------------------- state (screen only; the design lives in the host) */
const st={built:false,open:'tag',taken:['tag'],fx:[],extra:[],ans:{},adj:{},adv:store.get('mm.bfx.adv',false),
  more:false,fold:{},grid:{},undo:null,lock:null,note:{},gpu:null,lastBuild:null};

/* ---------------------------------------------------------------- host state */
const num=v=>{ const n=+v; return v==null||v===''||isNaN(n)?null:n; };
const layer=k=>{ const s=LS(); return s&&s.layers&&s.layers[k]||{}; };
const used=()=>{ const s=LS(); if(s&&s.ok===false) return null; return s&&typeof s.used==='number'?s.used:0; };
const CAP=()=>{ const s=LS(); return (s&&s.cap)||7; };
const tagOn=()=>P()['sign-on']!==false;
const M3=()=>window.MMMarble3d&&MMMarble3d.tagMode?MMMarble3d:null, shapeTag=()=>!!M3()&&M3().tagMode()!=='flat';   // Name tag > 3D shape (marble-3d.js)
const crestOn=()=>false;   // rc3 (Jay audit): the crest is not offered in public builds (headshot.CREST_OFFERED)
const kindNow=()=>String(P()['glitter-kind']||P()['glitter-layer']||'glitter');
const burstOn=()=>{ const n=num(P()['wizard-burst']); return n==null||n>0; };
const picFile=()=>{ const f=P()['glitter-png']; return f&&(typeof f==='string'||f.path||f.url)?f:null; };
const knownKind=t=>!!(t&&TYPES[t]);
function effectKind(){
  const L=(LS()||{}).layers||{};
  if(!(L.effect&&L.effect.enabled)) return '';
  const k=L.effect.kind||P()['fx-effect']||'';
  if(!k||k==='none') return '';
  return k==='confetti'?'stock-confetti':k; }
function hostTypes(){
  const out=[], seen={}, L=(LS()||{}).layers||{};
  const add=t=>{ if(knownKind(t)&&!seen[t]){ seen[t]=1; out.push(t); } };
  if(kindNow()==='png'&&burstOn()) add('picture');
  if(L.glitter&&L.glitter.enabled&&!(kindNow()==='png'&&P()['glitter-on']!==true)) add('glitter');
  if(L.sparks&&L.sparks.enabled) add('sparks');
  if(L.flash&&L.flash.enabled) add('flash');
  const slotKind=effectKind(); if(slotKind) add(slotKind);
  CARDS.filter(offered).forEach(t=>{ if(P()[TYPES[t].hs]===true) add(t); });
  if(String(P()['hs-effect']||'')==='confetti'&&out.indexOf('confetti')>0){ out.splice(out.indexOf('confetti'),1); out.unshift('confetti'); }
  return out; }
function unknownKinds(){ const k=effectKind(); return k&&!knownKind(k)?[k]:[]; }
function kindLabel(t){
  const row=((LS()||{}).kinds||{})[t];
  if(row&&row.label) return row.label;
  if(TYPES[t]&&TYPES[t].label) return TYPES[t].label;
  return String(t||'').replace(/[_-]+/g,' '); }
function cardCost(t){ const h=((LS()||{}).headshot||{})[t]; if(h&&h.cost>0) return h.cost;
  if(t==='firework') return 2+1+1+(num(P()['fw-tag-pop'])===0?0:1)+(num(P()['fw-trail'])===0?0:1);
  if(t==='lightning') return 4+(P()['hs-lightning-stun']===true?3:0)+(P()['hs-lightning-smoke']===true?1:0)+(P()['hs-lightning-flash']===true?1:0);
  return t==='shards'?1:t==='marbles'?BD.marblesEvents+((num(P()['hs-marbles-stay'])||2.5)>BD.marblesLongStay+1e-9?1:0)+marbleSplitCost():Math.max(confettiLayers(),confettiPictures()); }
// 1.8.4 = headshot.confetti_cost: 2-3 Your PNG pictures need a layer each (a copy past the colour layers), like Marbles
function confettiPictures(){ return window.MMQuickWins&&MMQuickWins.confettiPictures?MMQuickWins.confettiPictures(P()):1; }
// 1.8.2 = headshot.confetti_layers: the Colour layers knob, raised to the picked colours (each paints its own layer)
function confettiLayers(){ const p=P(); let n=Math.round(num(p['hs-confetti-colours'])||4);
  if(String(p['hs-confetti-colour-mode']||'')==='tint'){ let k=0;
    for(const key of ['hs-confetti-shade','hs-confetti-shade2','hs-confetti-shade3']){ if(!/^#[0-9A-F]{6}$/i.test(String(p[key]||'').trim())) break; k++; }
    n=Math.max(n,k); }
  return Math.max(1,Math.min(5,n)); }
// headshot.marbles_cost: three colours ship one gumball copy per colour (+2 layers); the stock ramp keeps one. Only the
// fallback before the host's count arrives (LS().headshot.marbles.cost, which also knows the rc3 colour flags).
function marbleSplitCost(){ const p=P(); if(/^#[0-9A-Fa-f]{6}$/.test(String(p['hs-marbles-colour3']||'').trim())&&String(p['hs-marbles-colour-kind']||'legacy')!=='stock') return 2;
  // quick wins (headshot.marbles_cost): a 2nd / 3rd Your PNG is one gumball copy each, only while Your PNG is the shape
  return window.MMQuickWins&&MMQuickWins.marbleExtra?MMQuickWins.marbleExtra(p):0; }
function cost(t){ const s=LS()||{};
  if(SLOT.includes(t)){ const k=s.kinds&&s.kinds[TYPES[t].kind||t]; return k&&k.cost>0?k.cost:1; }
  if(CARDS.includes(t)) return cardCost(t);
  if(t==='picture') return 1;
  const L=layer(t==='glitter'?'glitter':t); return L.cost>0?L.cost:1; }
// the fewest layers an effect can be added with: Confetti shrinks to the colour layers that fit, Marbles drops a long stay
const minCost=t=>t==='marbles'&&cardCost(t)===1?1:t==='confetti'?(BD.safe['hs-confetti-colours']||{min:2}).min:t==='marbles'?BD.marblesEvents:t==='lightning'?4:t==='firework'?4:cost(t);
function listedStock(){ const k=(LS()||{}).kinds||{}; return STOCK.filter(t=>k[t]); }
async function refresh(){
  if(window.MMSteps&&MMSteps.refresh){ try{ await MMSteps.refresh(); }catch(e){} return LS(); }
  try{ const r=await M.bridge.getLayerState();
    if(r&&r.ok===false){ M.S.layerState=Object.assign({}, r, {ok:false, used:null}); return LS(); }
    if(r&&r.layers){ M.S.layerState=r; M.S.layers=r.layers; }
  }catch(e){ M.S.layerState=Object.assign({}, M.S.layerState, {ok:false, used:null}); }
  return LS(); }
const hostErr=e=>(e&&e.data)||{ok:false,error:(e&&e.message)||String(e)};
async function call(name,...a){ try{ return await M.bridge[name](...a); }catch(e){ return hostErr(e); } }
// one param, sent now and awaited (setParam's throttle does not wait for the host)
async function put(id,v){ const r=await call('setParam',id,v); if(r&&r.ok===false) return r; M.setParam(id,v,{final:true,silent:true,noHistory:true}); return r||{ok:true}; }
function mirror(id,v){ const S=P(); // what the stepper's amount rows mirror locally, so the preview follows before the host answers
  if(id==='wizard-burst') S['glitter-amount']=v<=0?0:Math.min(200,v);
  else if(id==='wizard-flash') S['flash-strength']=v<=0?0:Math.min(100,v);
  else if(id==='wizard-spark'){ S['sparks-on']=v>0; if(v>0) S['spark-amount']=Math.min(200,Math.max(10,v)); } }
function setv(id,v){ if(id.startsWith('wizard-')) mirror(id,+v); M.setParam(id,v,{final:true}); }
function dirty(){ try{ if(M.preview&&M.preview.dirty) M.preview.dirty(); }catch(e){} }

/* ---------------------------------------------------------------- effect picks -> the host's switches */
function absorb(r){
  if(!r||r.ok===false) return false;
  const ls=r.state&&r.state.layers?r.state:(r.layers?r:null);
  if(!ls||!ls.layers) return false;
  M.S.layerState=ls; M.S.layers=ls.layers;
  if(r.params&&M.applyParams) M.applyParams(r.params,true);
  return true;
}
function mirrorLocal(k,v){
  if(String(k).startsWith('wizard-')) mirror(k,+v);
  const hs=String(k).indexOf('hs-')===0;
  if(M.setParam) M.setParam(k,v,{final:true,silent:true,noHistory:hs,local:!hs,noDerived:true});
  else if(P()) P()[k]=v;
}
async function commitPairs(pairs, opt){
  const list=(pairs||[]).filter(p=>p&&p[0]!=null);
  const toastOn=!(opt&&opt.toast===false);
  const notes=[];
  if(!list.length) return notes;
  if(M.bridge&&typeof M.bridge.setParams==='function'){
    const obj={};
    list.forEach(p=>{ obj[p[0]]=p[1]; });
    const r=await call('setParams', obj);
    if(r&&r.ok!==false){ list.forEach(p=>mirrorLocal(p[0],p[1])); absorb(r); if(M.pokeDerived) M.pokeDerived(); return notes; }
    if(!r||(r.code!=='feature_soon'&&r.code!=='not_supported')){
      const msg=(r&&r.error)||"Couldn't change that.";
      if(toastOn&&M.toast) M.toast(msg,'err',4200);
      notes.push(msg); return notes; }
  }
  for(const pair of list){
    const k=pair[0], v=pair[1];
    if(String(k).indexOf('hs-')===0){
      const one=await put(k,v);
      if(one&&one.ok===false){
        if(one.code==='feature_soon'||one.code==='not_supported'){ if(one.error) notes.push(one.error); continue; }
        const msg=one.error||"Couldn't change that.";
        if(toastOn&&M.toast) M.toast(msg,'err',4200);
        notes.push(msg); break; }
    } else setv(k,v);
  }
  return notes;
}
async function layerSet(name,on){ const r=await call('setLayerEnabled',name,!!on); const out=r||{ok:false}; absorb(out); return out; }
async function glitterTo(on){ if(!!layer('glitter').enabled===!!on&&!(on&&kindNow()==='png'&&P()['glitter-on']!==true)) return {ok:true}; return layerSet('glitter',on); }
async function typeOff(t,keep){
  if(X()) await X().off(t);
  if(t==='picture'){ await put('glitter-kind','glitter'); await refresh(); return glitterTo(keep.includes('glitter')); }
  if(t==='glitter') return glitterTo(false);
  if(t==='sparks'){ if(P()['hs-cone']) await put('hs-cone',false); if(P()['hs-sparks-morph']) await put('hs-sparks-morph',false); return layerSet('sparks',false); }
  if(t==='flash') return layerSet('flash',false);
  if(t==='smoke'&&P()['hs-smoke-morph']) await put('hs-smoke-morph',false);
  if(CARDS.includes(t)) return put(TYPES[t].hs,false);
  if(SLOT.includes(t)) return layerSet('effect',false);
  return {ok:true}; }
async function cardOn(t){ // Marbles / Confetti: hs-* switches; they start at the most layers that fit
  const free=CAP()-used();
  if(free<minCost(t)) return {ok:false,code:'layer_cap',need:minCost(t)};
  if(t==='confetti'&&cardCost(t)>free){ const r=await put('hs-confetti-colours',free); if(r&&r.ok===false) return r; st.note.confetti=`${free} colour layers fit, so Confetti starts with ${free}.`; }
  if(t==='marbles'&&cardCost(t)>free){ const r=await put('hs-marbles-stay',BD.marblesLongStay); if(r&&r.ok===false) return r; }
  if(t==='firework'||t==='lightning'){
    const other=t==='firework'?'lightning':'firework';
    if(P()['hs-'+other]===true){ const off=await put('hs-'+other,false); if(off&&off.ok===false) return off; }
    const model=await put('hs-'+t+'-model',2); if(model&&model.ok===false) return model;
    if(t==='firework'){
      const h12=[['fw-height',1.2],['fw-delay',0],['fw-trail',1],['fw-tag-pop',1],['fw-tag-hold',0.6],['fw-particle','sparks'],['fw-burst-count',60],['fw-burst-size',4],['fw-burst-width',1],['fw-life',1.8],['fw-variety',0],['fw-burst-shape',0],['fw-crackle',0]];
      for(const pair of h12){ const w=await put(pair[0],pair[1]); if(w&&w.ok===false) return w; } } }
  const r=await put(TYPES[t].hs,true);
  if(r&&r.ok!==false&&X()&&X().cardOn&&!(v2On()&&st.seen&&st.seen.has(t))) await X().cardOn(t);
  return r; }
async function typeOn(t,keep){
  if(t==='picture'){
    if(used()+1>CAP()) return {ok:false,code:'layer_cap',need:1};
    await put('glitter-kind','png');
    if(!burstOn()){ mirror('wizard-burst',100); await put('wizard-burst',100); }
    if(window.MMStepper&&MMStepper.pictureDefaults) MMStepper.pictureDefaults();
    await refresh(); return glitterTo(keep.includes('glitter')); }
  if(t==='glitter'){ const r=await layerSet('glitter',true); if(r.ok!==false&&kindNow()!=='png'&&!burstOn()){ mirror('wizard-burst',100); await put('wizard-burst',100); } return r; }
  if(t==='sparks'||t==='flash') return layerSet(t,true);
  if(CARDS.includes(t)) return offered(t)?cardOn(t):{ok:false,code:'feature_soon',error:TYPES[t].label+" isn't in this version."};
  if(SLOT.includes(t)){ const r=await call('setEffectSlot',{enabled:true,kind:TYPES[t].kind||t}); absorb(r); return r||{ok:false}; }
  return {ok:false,error:'Unknown effect'}; }
function capText(r,t){ const need=r&&r.need&&!SLOT.includes(t)?r.need:cost(t), own=fwTag()?cardCost('firework'):0;   // setEffectSlot's need = the layers that are missing
  if(own&&own+need>CAP()) return `Firework needs ${own} of the ${CAP()} layers and ${TYPES[t].label} needs ${need}. Use one or the other.`;   // as Bridge._beside_firework
  return `${TYPES[t].label} needs ${need} layer${need===1?'':'s'}. ${used()} of ${CAP()} are in use. Remove an effect or pick a smaller one first.`; }
let budgetHold=0;
const SLIDERS={
  flash:['colour-flash','wizard-flash'],
  smoke:['colour-smoke','smoke-size','smoke-opacity','smoke-colour-mode','smoke-gradient'],
  sparks:['colour-sparks','spark-length','wizard-spark','sparkThrowM','spark-fall','spark-duration','spark-glow'],
  glitter:['colour-glitter','glitter-size','wizard-burst','spark-glow']
};
function fxStock(k,v){
  // Flag keys still sitting on the value the host shipped. Sending one the host refuses
  // comes back feature_soon, the whole setParams fails, and the restore falls through into one setParam per key.
  const fx=window.MM_HEADSHOT_FX&&MM_HEADSHOT_FX.defaults;
  if(!fx||!Object.prototype.hasOwnProperty.call(fx,k)) return false;
  const d=fx[k];
  if(typeof d==='boolean') return !!v===d;
  if(typeof d==='number'){ const n=+v; return n===n&&Math.abs(n-d)<1e-6; }
  return String(v==null?'':v).toUpperCase()===String(d==null?'':d).toUpperCase();
}
function keepNow(t){
  if(!t||!TYPES[t]||!P()) return;
  if(!st.kept) st.kept={};
  const o={}, skip=TYPES[t].hs;
  const put=k=>{ if(k!==skip&&P()[k]!==undefined&&!fxStock(k,P()[k])) o[k]=P()[k]; };
  presetKeys(t).forEach(put);
  Object.keys(P()).forEach(k=>{ if(k.indexOf('hs-'+t+'-')===0) put(k); });
  (SLIDERS[t]||[]).forEach(put);
  st.kept[t]=o;
}
/* An effect that is switched on starts as its first look, with the larger particles of a new design (headshot.NEW_DESIGN_SIZES). The looks keep their own sizes. */
const START=BD.startSizes||{}, sizeOwner={'hs-marbles-size':'marbles','hs-confetti-size':'confetti','hs-sparks-thickness':'sparks','spark-length':'sparks','glitter-size':'glitter'};
function startLook(t){ const p=(PRESETS[t]||[])[0]; if(!p||!p.v) return p;
  const v=Object.assign({},p.v); Object.keys(START).forEach(k=>{ if(sizeOwner[k]===t) v[k]=START[k]; }); return Object.assign({},p,{v}); }
async function pickType(i,t){
  const prev=st.fx[i]||null; if(prev===t) return true;
  if(!st.seen) st.seen=new Set();
  if(prev){ st.seen.add(prev); keepNow(prev); }
  const other=st.fx.findIndex((x,j)=>j!==i&&x===t);
  if(other>=0){ if(M.toast) M.toast(TYPES[t].label+' is already in Effect '+(other+1)+'.','info',3200); return false; }
  const keep=st.fx.filter((x,j)=>j!==i&&x).concat([t]);
  const snap=prev?snapshot(prev):null, prevAns={shift:st.ans['e'+(i+1)+'.shift'],crest:st.ans['e'+(i+1)+'.crest']};
  st.lock=null; busy(true); budgetHold++;
  let fresh=false;
  try{
    if(prev){ const off=await typeOff(prev,keep); if(off&&off.ok===false){ M.toast(off.error||"Couldn't change that effect.",'err',4200); return false; } fresh=absorb(off); if(!fresh) await refresh(); }
    const r=await typeOn(t,keep);
    if(r&&r.ok===false){
      if(prev){ await typeOn(prev,st.fx.filter(Boolean)); }
      if(!absorb(r)) await refresh();
      st.lock={step:'e'+(i+1),text:r.code==='layer_cap'?capText(r,t):(r.error||"That effect couldn't be added.")};
      render(); return false; }
    fresh=absorb(r);
    st.fx[i]=t; saveOrder();
    let held=false;
    if(v2On()&&st.seen.has(t)){
      const kept=st.kept&&st.kept[t];
      const pairs=kept?Object.keys(kept).map(k=>[k,kept[k]]):[];
      if(pairs.length){ await commitPairs(pairs,{toast:false}); held=true; }
    } else held=await applyPreset(t,startLook(t),true);
    await clampDesign();
    if(!fresh&&!held) await refresh();
    const k='e'+(i+1); delete st.ans[k+'.shift']; delete st.ans[k+'.crest']; st.grid[k]=false;
    st.undo=prev?{step:k,from:prev,to:t,snap,ans:{shift:prevAns.shift,crest:prevAns.crest}}:null;
    dirty(); render(); return true;
  } finally { budgetHold=Math.max(0,budgetHold-1); busy(false);
    if(!budgetHold&&window.MMSmokeSlot&&MMSmokeSlot.refresh){ try{ MMSmokeSlot.refresh(); }catch(e){} } } }
async function removeType(i){
  const t=st.fx[i]; if(!t) return;
  busy(true);
  try{ const keep=st.fx.filter((x,j)=>j!==i&&x); const off=await typeOff(t,keep); if(!absorb(off)) await refresh();
    st.fx.splice(i,1); saveOrder(); st.undo=null; dirty(); } finally { busy(false); }
  render(); }
function presetKeys(t){ const s=new Set(); (PRESETS[t]||[]).forEach(p=>Object.keys(p.v||{}).forEach(k=>s.add(k))); return [...s]; }
function snapshot(t){ const o={}; presetKeys(t).concat(X()?X().keys(t):[]).forEach(k=>{ o[k]=P()[k]; }); return o; }
async function undoChange(){ const u=st.undo; if(!u) return; st.undo=null; const i=STEPS.indexOf(u.step)-1;
  if(await pickType(i,u.from)){ busy(true); try{ for(const k of Object.keys(u.snap||{})) if(u.snap[k]!==undefined) await sendKey(k,u.snap[k]); } finally { busy(false); }
    if(u.ans.shift) st.ans[u.step+'.shift']=true; if(u.ans.crest) st.ans[u.step+'.crest']=true; st.undo=null; dirty(); render(); } }
async function sendKey(k,v){ if(k.startsWith('hs-')){ const r=await put(k,v); return r; } setv(k,v); return {ok:true}; }
async function applyPreset(t,pr,freshPick){
  if(!pr) return false;
  if(pr.slot){ const r=await call('setEffectSlot',{enabled:true,kind:TYPES[t].kind||t,params:pr.slot}); const got=absorb(r); if(!got) await refresh(); return true; }
  const v=Object.assign({},pr.v||{}), notes=[];
  if(t==='glitter'&&(kindNow()==='png'||st.fx.includes('picture'))) delete v['wizard-burst'];   // My picture sets the amount
  if(t==='glitter'&&st.fx.includes('sparks')) delete v['spark-glow'];   // one glow for both: Sparks keeps its own
  let held=false;
  if(CARDS.includes(t)){ await refresh(); held=true; }   // the card was just switched on: fit to the host's own count
  const free=()=>CAP()-used();
  if(t==='confetti'){ const now=cardCost('confetti'), n=v['hs-confetti-colours'];
    if(n>now+free()){ v['hs-confetti-colours']=now+free(); notes.push(`${pr.label} uses ${n} colour layers; ${now+free()} fit, so it has ${now+free()}.`); } }
  if(t==='marbles'&&v['hs-marbles-stay']>BD.marblesLongStay&&cardCost('marbles')===BD.marblesEvents+marbleSplitCost()&&free()<1){
    v['hs-marbles-stay']=BD.marblesLongStay; notes.push(`A stay over ${BD.marblesLongStay} s needs one more layer, so ${pr.label} stays ${BD.marblesLongStay} s.`); }
  const i=st.fx.indexOf(t);
  const pairs=[];
  for(const k of Object.keys(v)){ const cur=P()[k]; if(!freshPick&&same(cur,v[k])) continue; pairs.push([k,v[k]]); }
  const refused=await commitPairs(pairs,{toast:false});
  refused.forEach(n=>{ if(n) notes.push(n); });
  st.note[t]=notes.length?notes.join(' '):(t==='confetti'&&freshPick?st.note.confetti||'':'');
  const mk=t==='sparks'?'hs-sparks-morph':t==='smoke'?'hs-smoke-morph':null;
  if(i>=0&&mk&&v[mk]===true) st.ans['e'+(i+1)+'.shift']=true;
  if(pairs.some(p=>STRUCTURAL.has(p[0]))){ await refresh(); held=true; }
  dirty();
  return held; }
async function pickPreset(i,id){
  const ty=st.fx[i]; if(!ty) return false;
  const pr=(PRESETS[ty]||[]).find(x=>x.id===id); if(!pr) return false;
  busy(true);
  try{ await applyPreset(ty,pr,true); }
  finally { busy(false); }
  render();
  return true; }
const same=(a,b)=>typeof b==='number'?Math.abs((+a)-b)<1e-6:typeof b==='boolean'?(a===true)===b:String(a==null?'':a).toUpperCase()===String(b==null?'':b).toUpperCase();
function presetOf(t){
  const p=P(), list=PRESETS[t]||[];
  if(t==='snow'){ const s=(LS()||{}).snow||{}, size=num(p['fx-size'])||100, v=s.variation!=null?s.variation:(num(p['fx-snow-var'])||40), col=s.colour||p['fx-snow-colour']||'#F4F6FA';
    const hit=list.find(x=>same(size,x.slot.size)&&same(v,x.slot.variation)&&same(col,x.slot.colour)); return hit?hit.id:'custom'; }
  if(!list.length||!list[0].v) return list[0]?list[0].id:'custom';
  const skip=k=>(t==='glitter'&&k==='wizard-burst'&&st.fx.includes('picture'))||(t==='glitter'&&k==='spark-glow'&&st.fx.includes('sparks'))
    ||(k==='spark-drag'&&caps().sparkDrag!==true);
  const hit=list.find(x=>(x.match||Object.keys(x.v)).filter(k=>!skip(k)).every(k=>same(p[k],x.v[k])||(START[k]!=null&&same(p[k],START[k]))));
  return hit?hit.id:'custom'; }
function presetLabel(t){ const id=presetOf(t); const p=(PRESETS[t]||[]).find(x=>x.id===id); return p?p.label:'Custom'; }
function saveOrder(){ sess.set('mm.bfx.order',st.fx); }
function syncTypes(){ // the host's layers -> Effect 1, 2 (order kept from this session); more = extra, Build pack asks to remove them
  const have=hostTypes(), order=sess.get('mm.bfx.order',[]);
  const extra=(cardsOn()&&!v2On())?have.filter(t=>t!=='flash'&&!order.includes(t)):have.filter(t=>!order.includes(t));
  const list=[];
  order.filter(t=>have.includes(t)&&knownKind(t)).concat(extra).forEach(t=>{ if(knownKind(t)&&list.indexOf(t)<0) list.push(t); });
  st.fx=list.slice(0,MAX_FX); st.extra=list.slice(MAX_FX); st.unknown=unknownKinds(); }
function unknownRows(){
  return (st.unknown||[]).map(t=>`<div class="bfx-sumr bfx-over" data-unknown="${esc(t)}"><span>From your design</span><b>${esc(kindLabel(t))}</b><button type="button" class="link" data-remove-unknown="${esc(t)}">Remove</button></div>`).join(''); }
async function removeUnknown(t){
  if(!(st.unknown||[]).includes(t)) return;
  busy(true);
  try{
    const L=(LS()||{}).layers||{};
    let got=false;
    if(L.effect&&L.effect.enabled&&(L.effect.kind===t||(t==='stock-confetti'&&L.effect.kind==='confetti'))) got=absorb(await layerSet('effect',false));
    if(!got) await refresh(); syncTypes(); dirty();
  } finally { busy(false); }
  render(); }
async function removeExtra(t){ if(!st.extra.includes(t)) return; busy(true);
  try{ const off=await typeOff(t,st.fx.concat(st.extra).filter(x=>x!==t)); if(!absorb(off)) await refresh(); syncTypes(); dirty(); } finally { busy(false); }
  render(); }

/* ---------------------------------------------------------------- borrowed kit controls */
const parked=new Set();
let park=null;
function grab(id){ const el=$(id); if(!el) return null; parked.add(id); return el; }
function prepare(){
  park=document.createElement('div'); park.id='bfx-park'; park.hidden=true; document.body.appendChild(park);
  const sb=$('sign-body');
  const name=(el,id)=>{ if(el&&!el.id) el.id=id; return el; };
  if(sb){ name(sb.querySelector('.sgn-main'),'bfx-sgn-main'); name(sb.querySelector('.sgn-foot'),'bfx-sgn-foot'); }
  const ss=$('sign-size'); if(ss) name(ss.closest('.group'),'bfx-sign-size-group');
}
const slot=(id,cls)=>`<div class="bfx-slot${cls?' '+cls:''}" data-node="${id}"></div>`;
// 1.7.6 tracerstab: the tracer panel (#tracers-body) is no longer lent to a builder step, so every borrowed node is a Blood FX node and parks here
function parkAll(){ if(!park) return; parked.forEach(id=>{ const el=$(id); if(!el||el.parentElement===park||!el.closest('#bfx,#bfx-pop-start')) return;
  park.appendChild(el); }); }
function placeAll(root){ root.querySelectorAll('.bfx-slot[data-node]').forEach(s=>{ const id=s.dataset.node, el=grab(id); if(!el){ s.remove(); return; }
  if(el.parentElement!==s) s.appendChild(el); }); }

/* ---------------------------------------------------------------- limits: every slider stops at its studied band */
const FWT=()=>window.MMFireworkTag, fwTag=()=>!!(FWT()&&FWT().on());   // 1.8.6: the Firework motion (firework-tag.js)
const motionNow=()=>fwTag()?'firework':($('logo-motion-th')||{dataset:{}}).dataset.m||'rise';
function moveItem(){ if(fwTag()) return null; const t=P()['tag-move']; return t&&t!=='none'&&(window.LOGO_MOTIONS&&LOGO_MOTIONS.items||[]).find(i=>i.host&&i.id===t)||null; }
function moveSlider(k){ const it=moveItem(); return it&&(it.sliders||[]).find(s=>s.key===k)||null; }
// hard limits {min,max,def,step} for a key, per effect (Amount) and per name tag motion (Height)
function lim(k,t){ const m=motionNow();
  const s=(t&&BD.byEffect[t]&&BD.byEffect[t][k])||(BD.byMotion[m]&&BD.byMotion[m][k])||BD.safe[k];
  if(s) return s; const ms=moveSlider(k); return ms?{min:ms.min,max:ms.max,def:ms.default,step:ms.step}:null; }
const dec=s=>{ const t=String(s); return t.includes('.')?t.split('.')[1].length:0; };
// Jay RC3 smooth sliders: the same band on a finer grid (whole units, or a tenth of a decimal step, never under 0.01)
const pow10=x=>Math.abs(Math.log10(x)-Math.round(Math.log10(x)))<1e-9;
function fine(L){ const s=+L.step||1; if(s>=1) return 1; return Math.max(0.01,+(pow10(s)?s/10:Math.pow(10,-dec(s))).toFixed(4)); }
const fitUi=(v,L)=>fit(v,Object.assign({},L,{step:fine(L)}));
function fit(v,L){ v=Math.min(L.max,Math.max(L.min,+v)); const n=L.min+Math.round((v-L.min)/L.step)*L.step; return +Math.min(L.max,Math.max(L.min,n)).toFixed(dec(L.step)); }
const inBand=(v,L)=>v>=L.min-1e-9&&v<=L.max+1e-9;
const unitOf=k=>UNIT[k]!=null?UNIT[k]:(BD.units[k]?(/^[a-z]/i.test(BD.units[k])?' ':'')+BD.units[k]:(moveSlider(k)||{}).unit||'');
const labelOf=k=>LABEL[k]||(moveSlider(k)||{}).label||k;
function valueOf(k,t){ const s=(LS()||{}).snow||{}, p=P();
  if(k==='fx-snow-var'&&s.variation!=null) return +s.variation;
  const v=num(p[k]); if(v!=null) return v;
  const ms=moveSlider(k); if(ms) return ms.default;
  return k==='fx-size'?100:(lim(k,t)||{}).def; }
function viewLim(k,t){
  // The studied band is what a new edit offers. A saved number outside it still has to show as itself.
  const L=lim(k,t); if(!L) return null; const raw=num(P()[k]);
  if(raw==null||inBand(raw,L)) return L;
  return {min:Math.min(L.min,raw),max:Math.max(L.max,raw),def:L.def,step:L.step}; }
function rng(k,t,label){ if(k==='hs-marbles-size'&&window.MMMarble3d&&MMMarble3d.solid()) return '';   // a 3D shape has its own size in cm (marble-3d.js)
  const L=viewLim(k,t); if(!L) return '';
  // an in-band value between steps (a proven preset such as smoke opacity 38 or flash 75) is shown and kept as is;
  // dragging the slider moves on the step grid
  const fs=fine(L), raw=+valueOf(k,t), v=inBand(raw,L)?+raw.toFixed(Math.max(2,dec(fs))):fitUi(raw,L), u=unitOf(k), w=L.max-L.min||1, tb=(HS.tested||{})[k], lb=label||labelOf(k);
  const band=tb?(()=>{ const lo=Math.max(L.min,tb[0]), hi=Math.min(L.max,tb[1]); return `<i class="bfx-band${hi-lo<=1e-9?' pt':''}" title="Filmed" style="left:${(lo-L.min)/w*100}%;width:${(hi-lo)/w*100}%"></i>`; })():'';
  const shown=+v.toFixed(dec(fs));
  return `<div class="bfx-range" id="bfx-k-${k}"><div class="bfx-row"><span class="bfx-lab">${esc(lb)}</span><span class="bfx-val"><input type="number" class="bfx-num" data-rn="${k}" data-fx="${t||''}" min="${L.min}" max="${L.max}" step="${fs}" value="${shown}" inputmode="decimal" aria-label="${esc(lb)} value"><span class="bfx-unit">${esc(u.trim())}</span><output id="bfx-k-${k}-v" class="bfx-sr">${shown.toFixed(dec(fs))}${esc(u)}</output></span></div>
    <div class="bfx-rt">${band}<input type="range" data-rk="${k}" data-fx="${t||''}" min="${L.min}" max="${L.max}" step="${fs}" value="${v}" data-unit="${esc(u)}" aria-label="${esc(lb)}"></div></div>`; }
const SNOWK={'fx-size':'size','fx-snow-var':'variation'};
// Adding or removing a layer can take a moment. A size, colour or spread change must not show the busy cursor or lock the card.
const STRUCTURAL=new Set(['hs-firework','fw-motion','fw-with-tag','fw-pop-png','fw-trail','fw-tag-pop','hs-lightning','hs-lightning-stun','hs-lightning-smoke','hs-lightning-flash','hs-crest','hs-marbles','hs-marbles-stay','hs-confetti','hs-confetti-colours','hs-confetti-mist','hs-confetti-dots','hs-hitmarker','hs-shards','m3d-move','m3d-shape']);   // m3d-: one hovering shape is one layer, the marbles three
async function writeMany(pairs){
  const stay=st.open;
  writes++; try{ await commitPairs(pairs); } finally { writes--; }
  if((pairs||[]).some(p=>p&&STRUCTURAL.has(p[0]))) await refresh();
  keepStep(stay); dirty(); render(); }
async function writeKey(k,v){
  const stay=st.open;
  if(SNOWK[k]) return slotParams({[SNOWK[k]]:v});
  const lock=STRUCTURAL.has(k);
  // 1.8.3: the host's answer goes back to the caller (the Hit Marker card shows a refusal on the card itself)
  if(k.startsWith('hs-')||k==='m3d-move'||k==='m3d-shape'){ let res; writes++; if(lock) busy(true); try{ const r=await put(k,v); res=r; if(r&&r.ok===false) M.toast(r.error||"Couldn't change that.",'err',4200); if(lock) await refresh(); } finally { writes--; if(lock) busy(false); } keepStep(stay); dirty(); render(); return res; }
  setv(k,v); keepStep(stay); dirty(); render(); }
// keys a picked effect shows as sliders (section 1 matrix), for the clamp on load / pick
function sliderKeys(t){ const key=t==='sparks'&&P()['hs-cone']===true?'sparks-cone':t, c=BD.controls[key]||{};
  const out=[].concat(c.B||[],c.A||[]).map(x=>x.split(':')[0]).filter(k=>lim(k,t)&&!/^colour-|^hs-sparks-morph$|^hs-smoke-morph$/.test(k));
  if(t==='glitter'&&st.fx.includes('picture')) return out.filter(k=>k!=='wizard-burst');
  return out; }
function tagKeys(){ const m=motionNow(), out=['sign-scale'];
  if(HEIGHT_MOTIONS.includes(m)) out.push('timing-rise'); if(SPIN_MOTIONS.includes(m)) out.push('sign-spin-speed');
  const it=moveItem(); (it&&it.sliders||[]).forEach(s=>out.push(s.key)); return out; }
// a value outside its band moves inside: the kit's own default (or neutral) goes to the safe default, anything else to the nearest edge
function kitDefaults(k){ const c=(window.MM_CONTROLS||{})[k]||{}, ms=moveSlider(k); return [c.default,c.neutral,ms&&ms.default].filter(x=>x!=null).map(Number); }
// Load and preset apply keep a saved number that the engine accepts. The studied band and the step
// grid apply when the user drags a slider, not when a design is opened. spark-length 90 and
// sparkThrowM 2.75 are inside the engine range and used to come back as 100 and 2.8.
function engineLim(k){ const c=(window.MM_CONTROLS||{})[k];
  if(c&&c.min!=null&&c.max!=null&&isFinite(+c.min)&&isFinite(+c.max)) return {min:+c.min,max:+c.max}; return null; }
function edge(v,L){ return Math.min(L.max, Math.max(L.min, +v)); }
async function clampDesign(){
  const todo=[], chk=(k,t)=>{ const L=engineLim(k)||lim(k,t); if(!L||SNOWK[k]) return; const raw=P()[k];
    const v=raw==null?(kitDefaults(k)[0]):+raw; if(v==null||isNaN(v)||inBand(v,L)) return;
    todo.push([k, edge(v,L)]); };
  st.fx.forEach(t=>sliderKeys(t).forEach(k=>chk(k,t)));
  ['sparks','smoke'].forEach(t=>{ if(st.fx.includes(t)) chk(`hs-${t}-morph-hold`,t); });
  if(crestOn()) ['hs-crest-size','hs-crest-light','hs-crest-range','hs-crest-life'].forEach(k=>chk(k));
  if(tagOn()) tagKeys().forEach(k=>chk(k));
  for(const [k,v] of todo) await sendKey(k,v);
  if(st.fx.includes('snow')){ const s=(LS()||{}).snow||{}, prm={};
    [['fx-size','size',num(P()['fx-size'])],['fx-snow-var','variation',s.variation!=null?+s.variation:num(P()['fx-snow-var'])]].forEach(([k,n,v])=>{ const L=engineLim(k)||lim(k); if(L&&v!=null&&!inBand(v,L)) prm[n]=edge(v,L); });
    if(Object.keys(prm).length){ const r=await call('setEffectSlot',{enabled:true,kind:'snow',params:prm}); absorb(r); todo.push(['snow',prm]); } }
  if(todo.length) dirty();
  return todo.length; }

/* ---------------------------------------------------------------- knobs per effect (effects-spec.json builder.controls) */
function knobs(t){
  const key=t==='sparks'&&P()['hs-cone']===true?'sparks-cone':t, c=BD.controls[key]||{}, out={B:[],A:[]};
  ['B','A'].forEach(tier=>(c[tier]||[]).forEach(id=>{ const h=knob(t,id); if(h) out[tier].push(h); }));
  if(X()) X().knobs(t,out.B,out.A);
  return out; }
function knob(t,id){ const [k,mode]=id.split(':'), p=P();
  if(mode==='normal-slow') return speedSeg(k,100,80);
  if(t==='glitter'&&k==='wizard-burst'&&st.fx.includes('picture')) return `<div class="bfx-why">Amount follows My picture: the glitter beside a picture is always full.</div>`;
  if(k==='picture-flip'&&String(p['picture-spin-style']||'none')==='none') return '';
  if(k==='spark-drag'&&caps().sparkDrag!==true) return '';
  if(k==='spark-glow'&&st.fx.includes('glitter')&&st.fx.includes('sparks')) return t==='sparks'?rng(k,t,'Glow (Sparks and Glitter)'):`<div class="bfx-why">Glow is shared with Sparks: set it under Sparks.</div>`;
  if(k==='hs-marbles-mode') return marblesMode();
  if(k==='hs-marbles-hits') return marblesHits();
  if(k==='hs-marbles-colour') return marbleKind()==='stock'?'':colourRow(k,p['hs-marbles-mode']==='multi'?'Colour 1':'Colour');
  if(k==='hs-marbles-colour2') return p['hs-marbles-mode']==='multi'?colourRow(k,'Colour 2'):'';
  if(k==='fx-snow-colour') return snowColours();
  if(k==='colour-smoke'){ const exp=caps().smokeGradient===true;
    const line=exp?'Single exports as one smoke colour. Gradient exports as start, middle and end across the puff. Change colours over time is a separate two-colour morph.'
      :'Single exports as one smoke colour. Gradient is preview only on this engine: the pack keeps the single colour. Change colours over time is the two-colour morph, and that one does export.';
    return slot('smoke-colour')+`<div class="bfx-cap" id="bfx-smoke-colour-note">${line}</div>`; }
  if(/^colour-/.test(k)||k==='picture-spin-style') return slot(k);
  return rng(k,t); }
function marbleKind(){ const p=P(), k=String(p['hs-marbles-colour-kind']||'legacy'), mode=p['hs-marbles-mode']==='multi'?'multi':'solid';
  if(mode==='multi') return 'multi';
  if(k==='stock') return 'stock';
  if(k==='solid') return 'solid';
  return String(p['hs-marbles-colour']||'#7C7C7C').toUpperCase()==='#7C7C7C'?'stock':'solid'; }
function marblesMode(){ const cur=marbleKind();
  const note=cur==='stock'?'Stock range exports a random grey-to-white on each marble. It is not a flat grey.'
    :cur==='solid'?'One solid colour exports that exact colour on every marble, including grey.'
    :'Two colours: each marble is a blend of the two. This is not the stock grey-to-white range.';
  return `<div class="bfx-row"><span class="bfx-lab">Colours</span><span class="bfx-seg" role="radiogroup" aria-label="Marble colours">${[['stock','Stock range'],['solid','One solid colour'],['multi','Two colours']].map(([v,l])=>`<button type="button" role="radio" aria-checked="${cur===v}" class="${cur===v?'on':''}" data-mmode="${v}">${l}</button>`).join('')}</span></div><div class="bfx-cap" id="bfx-marble-colour-note">${note}</div>`; }
// CollisionChance 20 or 100: the two the RE marble packs use (headshot.MARBLES_HITS)
function marblesHits(){ const cur=P()['hs-marbles-hits']==='all'?'all':'some';
  return `<div class="bfx-row"><span class="bfx-lab">Ground hits</span><span class="bfx-seg" role="radiogroup" aria-label="Marbles that hit the ground">${[['some','1 in 5'],['all','All']].map(([v,l])=>`<button type="button" role="radio" aria-checked="${cur===v}" class="${cur===v?'on':''}" data-mhits="${v}">${l}</button>`).join('')}</span></div>`; }
function colourRow(k,label){ const v=String(P()[k]||HS.defaults[k]||'#FFFFFF').toUpperCase();
  return `<div class="bfx-row"><span class="bfx-lab">${esc(label)}</span><label class="bfx-cin"><input type="color" data-col="${k}" value="${esc(v.toLowerCase())}" aria-label="${esc(label)}"></label><input class="bfx-hex" data-hex="${k}" value="${esc(v)}" maxlength="7" spellcheck="false" aria-label="${esc(label)} hex"></div>`; }
function snowColours(){ const s=(LS()||{}).snow||{}, col=String(s.colour||P()['fx-snow-colour']||'#F4F6FA').toUpperCase();
  return `<div class="bfx-row"><span class="bfx-lab">Colour</span><span class="bfx-sw" role="radiogroup" aria-label="Snow colour">${(s.swatches||['#F4F6FA','#BFE3FF','#C4C7CE','#FFC9DC','#FFDC8F']).map(h=>`<button type="button" role="radio" aria-checked="${col===h}" aria-label="${h}" data-snow="${h}" style="background:${h}"></button>`).join('')}<label class="bfx-cin" title="Pick any colour"><input type="color" id="bfx-snow-col" value="${esc(col.toLowerCase())}" aria-label="Custom snow colour"></label></span></div>`; }
// rig 2026-11-05: a colour whose brightest channel is under 0.35 did not show on a third-person camera
const level=h=>{ const m=/^#?([0-9a-f]{6})$/i.exec(String(h||'')); if(!m) return 1; const n=parseInt(m[1],16); return Math.max(n>>16&255,n>>8&255,n&255)/255; };
function darkNote(t){ const p=P(), keys={glitter:['colour-glitter'],sparks:['colour-sparks'],flash:['colour-flash'],smoke:['colour-smoke'],
    marbles:['hs-marbles-colour'].concat(p['hs-marbles-mode']==='multi'?['hs-marbles-colour2']:[]).concat(/^#[0-9A-Fa-f]{6}$/.test(String(p['hs-marbles-colour3']||''))?['hs-marbles-colour3']:[])}[t]||[];
  const mk=t==='sparks'&&p['hs-sparks-morph']===true&&p['hs-cone']===true?'hs-sparks-morph':t==='smoke'&&p['hs-smoke-morph']===true?'hs-smoke-morph':null;
  const all=keys.concat(mk?[mk+'-start',mk+'-end']:[]).filter(k=>p[k]!=null&&level(p[k])<BD.colourWarnBelow);
  return all.length?`<div class="bfx-why bfx-dark" role="note">${M.ic('alert',13)}<span>That colour is very dark and may not show in game. Pick a brighter one.</span></div>`:''; }
function speedSeg(id,normal,slow){ const v=num(P()[id]), cur=v==null||v>=normal?'normal':Math.abs(v-slow)<1e-6?'slow':'';
  return `<div class="bfx-row"><span class="bfx-lab">Speed</span><span class="bfx-seg" role="radiogroup" aria-label="Speed">${[['normal','Normal',normal],['slow','Slow',slow]].map(([k,l,val])=>`<button type="button" role="radio" aria-checked="${cur===k}" class="${cur===k?'on':''}" data-speed="${id}" data-val="${val}">${l}</button>`).join('')}</span></div>`; }
function adjust(key,title,basic,adv){ if(!basic.length&&!adv.length) return '';
  const open=!!st.adj[key]||st.adv, aopen=st.adv||!!st.adj[key+'.adv'];
  return `<div class="bfx-adj${open?' open':''}" data-adj="${key}"><button type="button" class="bfx-adj-h" data-toggle="${key}" aria-expanded="${open}">${M.ic(open?'chevd':'chev',14)}<span>Adjust ${esc(title)}</span></button>
    <div class="bfx-adj-b"${open?'':' hidden'}>${basic.join('')}${adv.length?`<div class="bfx-adv${aopen?' open':''}"><button type="button" class="bfx-adv-h" data-toggle="${key}.adv" aria-expanded="${aopen}">${M.ic(aopen?'chevd':'chev',13)}<span>Advanced</span></button><div class="bfx-adv-b"${aopen?'':' hidden'}>${adv.join('')}</div></div>`:''}</div></div>`; }

/* ---------------------------------------------------------------- steps */
let cardsHold=true, cardsBroken=false;
function cardsWanted(){ return !!(window.MMCardLayout&&MMCardLayout.on&&MMCardLayout.on()); }
function cardsOn(){ return !cardsBroken&&!cardsHold&&cardsWanted(); }
function v2On(){ return !!(window.MMBuilderV2&&MMBuilderV2.on&&MMBuilderV2.on()&&!(MMBuilderV2.failed&&MMBuilderV2.failed())); }
function keepStep(stay){
  if(!stay||st.open===stay) return false;
  st.open=stay;
  if(!st.taken.includes(stay)) st.taken.unshift(stay);
  return true; }
function useClassic(err){
  if(cardsBroken) return;
  const stay=st.open;
  cardsBroken=true; cardsHold=true;
  try{ console.warn('[ModMaker] card layout failed; using the classic layout', err&&(err.message||err)); }catch(e){}
  if(!st.built) return;
  try{ landing(false); if(stay==='tag') keepStep(stay); render(); }catch(e2){ try{ console.warn('[ModMaker] builder render failed', e2&&e2.message); }catch(e){} }
}
function afterLoad(fn){
  let n=0;
  (function tick(){
    if(document.body&&document.body.dataset.ready==='1'){ setTimeout(fn,50); return; }
    if(++n>80){ setTimeout(fn,50); return; }
    setTimeout(tick,50);
  })();
}
function armCards(){
  if(cardsBroken||!cardsHold) return;
  if(!cardsWanted()){ cardsHold=false; return; }
  const stay=st.open;
  cardsHold=false;
  if(!st.built) return;
  try{ landing(true); if(stay==='tag') keepStep(stay); render(); }
  catch(err){ useClassic(err); }
}
function cardApi(){
  return {st:st, P:P, esc:esc, rng:rng, lim:lim, slot:slot, writeMany:writeMany, writeKey:writeKey, put:put,
    refresh:refresh, render:render, dirty:dirty, layer:layer, layerSet:layerSet, answer:answer, pickType:pickType,
    removeType:removeType, cost:cost, minCost:minCost, used:used, CAP:CAP, MAIN:MAIN, TYPES:TYPES, offered:offered,
    hostTypes:hostTypes, tagBody:tagBody,
    listedStock:listedStock, grid:function(i){ return grid(i); },
    presets:function(t){ return cards(PRESETS[t]||[],'data-preset',presetOf(t)); },
    tagMoves:function(){ return tagMoves(); },
    toast:function(m){ if(M.toast) M.toast(m,'err',4200); } }; }
function visibleSteps(){
  if(cardsOn()){
    const base=['e1','build'].filter(k=>st.taken.includes(k)||k===st.open);
    if(st.open==='tag'&&base.indexOf('tag')<0) base.unshift('tag');
    return base; }
  const out=['tag','e1'];
  if(st.fx[0]||st.taken.includes('e2')) out.push('e2');
  out.push('build');
  return out.filter(k=>st.taken.includes(k)||k===st.open); }
function nextOf(k){
  if(cardsOn()){ if(k==='tag') return 'e1'; return k==='e1'?'build':null; }
  if(k==='e1') return st.fx[0]?'e2':'build';
  return STEPS[STEPS.indexOf(k)+1]||null; }
function questions(k){ // unanswered questions block the step's button
  if(k==='tag') return [];
  if(k[0]==='e'){ const i=+k[1]-1, t=st.fx[i]; if(!t) return [k+'.pick'];
    const q=[]; if(shiftOk(t)&&!(window.MMPlain&&MMPlain.owns(t))&&!cardsOn()) q.push(k+'.shift'); if(X()) q.push(...X().questions(k,t)); return q; }
  return []; }
const answered=k=>questions(k).every(q=>st.ans[q]);
const shiftOk=t=>(t==='smoke'||(t==='sparks'&&P()['hs-cone']===true))&&!(X()&&X().noShift(t));
function open(k){ if(!STEPS.includes(k)) return; if(!st.taken.includes(k)) st.taken.push(k); st.open=k; st.lock=st.lock&&st.lock.step===k?st.lock:null; render(); scrollTo(k); }
function next(){ const k=st.open, n=nextOf(k); if(!n) return; if(k[0]==='e'&&!st.fx[+k[1]-1]) st.ans[k+'.pick']=true; open(n); }
function back(){ const vis=STEPS.filter(k=>st.taken.includes(k)); const i=vis.indexOf(st.open); if(i>0) open(vis[i-1]); }
function scrollTo(k){ requestAnimationFrame(()=>{ const el=$('bfx-s-'+k), sc=$('panel-scroll'); if(!el||!sc) return; const top=el.offsetTop-sc.offsetTop-6; if(top<sc.scrollTop||top>sc.scrollTop+sc.clientHeight-80) sc.scrollTop=Math.max(0,top); }); }

/* ---------------------------------------------------------------- summaries (chips) */
function motionName(){ if(fwTag()) return 'Firework'; const lm=$('logo-motion-name'); return lm?lm.textContent.replace(/\s*Beta$/,''):'Rise'; }
function lod(){ return 100; }
function tagChip(){ if(shapeTag()) return ['3D '+(M3().tagShape()||'shape')].concat(tagOn()&&(M.S.sign||{}).name?[motionName()]:[]).join(' + '); return tagOn()||fwTag()?`${motionName()} · ${Math.round(num(P()['sign-scale'])||100)}%`:'Off'; }
function fxChip(i){ const t=st.fx[i]; if(!t) return st.ans['e'+(i+1)+'.pick']?'None':'';
  const bits=[TYPES[t].label,presetLabel(t)], said=/colour shift/i.test(bits[1]);
  if(!said&&t==='sparks'&&P()['hs-sparks-morph']&&P()['hs-cone']) bits.push('colour shift'); if(!said&&t==='smoke'&&P()['hs-smoke-morph']) bits.push('colour shift');
  if(X()) bits.push(...X().chip(t));
  if(i===0&&crestOn()) bits.push('crest');
  return bits.join(' · ')+' · +'+cost(t)+(i===0&&crestOn()?'+1':''); }
function chip(k){ if(k==='tag') return tagChip(); if(k[0]==='e') return fxChip(+k[1]-1); return ''; }

/* ---------------------------------------------------------------- render */
let root=null, head=null, nav=null, busyN=0;
let busyShow=0;
function busy(on){ busyN+=on?1:-1; const held=busyN>0; document.body.classList.toggle('bfx-busy',held);
  if(!held){ clearTimeout(busyShow); busyShow=0; document.body.classList.remove('bfx-wait'); return; }
  if(!busyShow&&!document.body.classList.contains('bfx-wait')) busyShow=setTimeout(()=>{ busyShow=0; if(busyN>0) document.body.classList.add('bfx-wait'); },200); }
function render(){
  if(!st.built) return;
  // A pack build covers the page. Rebuilding the card behind that screen flashes it.
  if(document.body&&document.body.classList.contains('bp-open')){ try{ paintLive(); }catch(e){} return; }
  try{ renderNow(); }
  catch(err){
    if(!cardsBroken&&cardsOn()){ useClassic(err); return; }
    throw err;
  }
}
/* A slider write changes the page in place. The column's HTML is made as always, compared with the HTML drawn last, and only the
   differences go to the page: the slider under the pointer stays the same element, keeps its focus, and nothing scrolls. Replacing
   the whole column took the borrowed controls and the texture rows out for a moment, the panel got shorter and it scrolled up.
   drawn.at: a node of that HTML -> its node on the page, noted before other scripts (reskin.js, texlib) add their own to it. */
let drawn=null, writes=0;   // writes: slider values still on their way to the host
// another step, effect or motion is another card: that one is drawn whole, so the rows other scripts add belong to it
const shown=()=>JSON.stringify([st.v2open,hostTypes(),tagOn(),motionNow(),P()['fx-preset']]);
const parse=html=>{ const t=document.createElement('template'); t.innerHTML=html; return t.content||null; };
function pair(a,el,at){ at.set(a,el); for(let x=a.firstChild,y=el.firstChild;x&&y;x=x.nextSibling,y=y.nextSibling) pair(x,y,at); }
function draw2(html){ drawn=null; root.innerHTML=html;
  const tree=parse(html); if(!tree||typeof tree.isEqualNode!=='function') return;
  const at=new Map(); pair(tree,root,at); drawn={tree,at,first:root.firstChild,of:shown()}; }
const alike=(a,b)=>a.nodeName===b.nodeName&&(a.nodeType!==1||(a.id===b.id&&a.getAttribute('data-node')===b.getAttribute('data-node')));
function patch(a,b,from,at){
  const el=from.get(a); at.set(b,el);
  if(a.nodeType!==1&&a.nodeType!==11){ if(a.data!==b.data){ if(!el.isConnected) throw new Error('node gone'); el.data=b.data; } return; }
  if(a.nodeType===1) new Set([...a.getAttributeNames(),...b.getAttributeNames()]).forEach(n=>{ const was=a.getAttribute(n), now=b.getAttribute(n); if(was===now) return;
    if(n==='class'){ a.classList.forEach(c=>{ if(!b.classList.contains(c)) el.classList.remove(c); }); b.classList.forEach(c=>el.classList.add(c)); }   // reskin.js adds classes of its own
    else if(now==null) el.removeAttribute(n); else el.setAttribute(n,now); });
  const x=[...a.childNodes], y=[...b.childNodes]; let i=0, j=0;
  if(x.length===1&&y.length===1&&x[0].nodeType===3&&y[0].nodeType===3){   // words only: the drag has already put its own text node in the value
    const t=y[0].data; if((x[0].data!==t||el.closest('.bfx-val'))&&el.textContent!==t) el.textContent=t;
    at.set(y[0],el.firstChild); return; }
  while(i<x.length&&i<y.length&&alike(x[i],y[i])){ patch(x[i],y[i],from,at); i++; }
  while(j<x.length-i&&j<y.length-i&&alike(x[x.length-1-j],y[y.length-1-j])){ patch(x[x.length-1-j],y[y.length-1-j],from,at); j++; }
  const prev=i?from.get(x[i-1]):null, next=j?from.get(x[x.length-j]):null;
  const add=y.slice(i,y.length-j).map(n=>{ const c=document.importNode(n,true); pair(n,c,at); return c; });
  if(add.length){ if(prev&&prev.parentNode===el) prev.after(...add); else if(next&&next.parentNode===el) next.before(...add); else if(!prev&&!next) el.append(...add); else throw new Error('place gone'); }
  x.slice(i,x.length-j).forEach(n=>{ const old=from.get(n);
    if(old.querySelectorAll) parked.forEach(id=>{ const p=$(id); if(p&&old.contains(p)) park.appendChild(p); });
    old.remove(); }); }
function patchNow(html){
  const f=document.activeElement;
  if(!drawn||!f||f.type!=='range'||!root.contains(f)||drawn.first!==root.firstChild||drawn.of!==shown()) return false;
  const tree=parse(html), at=new Map();
  try{ patch(drawn.tree,tree,drawn.at,at); }catch(e){ drawn=null; return false; }
  tree.querySelectorAll('input,select,textarea').forEach(n=>{ const el=at.get(n); if(!el||n.type==='file') return;
    if(n.type==='checkbox'||n.type==='radio'){ el.checked=n.checked; return; }
    if(el.value!==n.value&&!(el===f&&(writes>0||el.matches(':active')))) el.value=n.value; });   // never pull the thumb out of the user's hand
  drawn={tree,at,first:root.firstChild,of:shown()}; return true; }
function renderNow(){
  problems();
  const sc=$('panel-scroll'), top=sc?sc.scrollTop:0;   // read before parkAll: with the borrowed controls out, the panel is shorter
  const useV2=v2On(); let v2html=null;
  if(useV2){ const box={innerHTML:''};
    try{ if(MMBuilderV2.paint(box, cardApi())!==false) v2html=box.innerHTML; }catch(err){ MMBuilderV2.fail(err); } }
  const kept=v2html!=null&&patchNow(v2html);
  if(!kept) parkAll();
  const fa=document.activeElement, ds=fa&&root&&root.contains(fa)?fa.dataset:null;
  const fk=ds&&(ds.rk||ds.rn||(cardsOn()?ds.box:''));
  const fsel=ds&&ds.rn?'rn':ds&&ds.box&&cardsOn()?'box':'rk';
  if(cardsOn()){ if(sc) st.scroll=top; if(fk) st.focus={sel:fsel,key:fk,hex:ds.hexv||''}; }
  const vis=visibleSteps();
  const sig=cardsOn()?[st.open,(st.fx||[]).join(','),vis.join(','),st.grid[st.open]?'1':''].join('|'):'';
  const painted=v2html!=null;
  document.body.classList.toggle('bfx-v2', painted);
  if(painted&&!kept) draw2(v2html);
  let bodyEl=null;
  if(!painted){
    bodyEl=cardsOn()&&root.dataset.cardSig===sig&&!M.S.bloodFxOff?root.querySelector('#bfx-s-'+st.open+' .bfx-sb'):null;
    if(bodyEl) bodyEl.innerHTML=body(st.open);
    else {
      root.innerHTML=(M.S.bloodFxOff?`<div class="bfx-note">${M.ic('info',13)}<span>Blood FX is off: this pack has your tracers only. Turn it back on under Build pack.</span></div>`:'')
        +vis.map((k,i)=>stepHtml(k,i)).join('');
      if(cardsOn()) root.dataset.cardSig=sig; }
  }
  const scope=bodyEl||root;
  placeAll(scope);
  if(scope.querySelector('[data-node="sign-mode"],[data-addon-body="tag"]')) syncSignSource();
  const focus=cardsOn()?st.focus:(fk?{sel:fsel,key:fk,hex:''}:null);
  if(!kept&&focus&&focus.key){
    const key=String(focus.key).replace(/"/g,'');
    const hex=focus.hex?`[data-hexv="${String(focus.hex).replace(/"/g,'')}"]`:'';
    let el=null;
    try{ el=scope.querySelector(`[data-${focus.sel}="${key}"]${hex}`)||root.querySelector(`[data-${focus.sel}="${key}"]${hex}`); }catch(e){ el=null; }
    if(el&&el.focus){ const node=el; setTimeout(function(){ try{ node.focus({preventScroll:true}); }catch(e){ try{ node.focus(); }catch(e2){} } },0); } }
  if(!kept&&sc&&sc.scrollTop!==top) sc.scrollTop=top;   // in the same frame; the timer below is for rows other scripts add after this
  if(!kept&&cardsOn()&&st.scroll!=null){ const top=st.scroll; setTimeout(function(){ try{ const again=$('panel-scroll'); if(again) again.scrollTop=top; }catch(e){} },0); }
  M.injectIcons&&M.injectIcons(scope);
  root.querySelectorAll('details.bfx-fold').forEach(d=>{ if(d.bfxFold) return; d.bfxFold=1; d.addEventListener('toggle',()=>{ const id=d.dataset.fold; if(id) st.fold[id]=d.open; }); });
  paintHead(); paintNav(); paintTimeline(); paintLive(); remember();
  tab();
  document.body.classList.toggle('bfx-at-build',st.open==='build');
  document.body.classList.toggle('bfx-adv-on',!!st.adv);
}
const lockOf=k=>(st.lock&&st.lock.step===k&&st.lock)||(st.blk&&st.blk.step===k&&st.blk)||null;
function stepHtml(k,idx){
  const isOpen=st.open===k;
  const over=lockOf(k)?' bfx-over':'', c=isOpen?'':chip(k);
  const hd=`<div class="bfx-sh" role="button" tabindex="0" data-open="${k}" aria-expanded="${isOpen}"><span class="bfx-nb">${!isOpen&&c?M.ic('check',12,2.6):idx+1}</span><b>${NAMES[k]}</b>${k==='e2'?'<small>optional</small>':''}<span class="bfx-chip" id="bfx-chip-${k}">${esc(c)}</span>${isOpen?'':'<span class="bfx-ed">Edit</span>'}</div>`;
  return `<section class="bfx-step${isOpen?' open':''}${over}" id="bfx-s-${k}" data-step="${k}">${hd}${isOpen?`<div class="bfx-sb">${body(k)}</div>`:''}</section>`; }
function body(k){ if(k==='tag') return tagBody(); if(k[0]==='e') return fxBody(+k[1]-1); return buildBody(); }
function q(id,title,yes,no,val,why){ // a yes / no question; answered = folded line with Change
  if(st.ans[id]&&st.editing!==id) return `<div class="bfx-qa" data-q="${id}"><span>${esc(title)}</span><b>${esc(val?yes:no)}</b><button type="button" class="link" data-edit-q="${id}">Change</button></div>`;
  return `<div class="bfx-q" data-q="${id}"><div class="bfx-qt">${esc(title)}</div>${why?`<div class="bfx-why">${esc(why)}</div>`:''}<div class="bfx-qb"><button type="button" class="btn sm${val&&st.ans[id]?' primary':''}" data-ans="${id}" data-val="1">${esc(yes)}</button><button type="button" class="btn sm${!val&&st.ans[id]?' primary':''}" data-ans="${id}" data-val="0">${esc(no)}</button></div></div>`; }
function cards(list,attr,cur,extra){ return `<div class="bfx-cards" role="radiogroup">${list.map(x=>`<button type="button" class="bfx-card${x.id===cur?' on':''}" role="radio" aria-checked="${x.id===cur}" ${attr}="${esc(x.id)}"${extra?extra(x):''}><b>${esc(x.label)}</b>${x.sub?`<small>${esc(x.sub)}</small>`:''}</button>`).join('')}</div>`; }

function syncSignSource(){
  const mode=document.querySelector('#sign-mode button.on');
  const text=!!(mode&&mode.dataset.value==='text');
  const up=$('sign-src-upload'), tx=$('sign-src-text'), opts=$('sign-text-opts'), cut=$('sign-cutout-group');
  if(up) up.hidden=text;
  if(tx) tx.hidden=!text;
  if(opts) opts.hidden=!text;
  if(cut) cut.hidden=text; }
function tagSource(){
  return `<div class="bfx-sec"><div class="bfx-st">Your tag</div>${slot('sign-mode')}${slot('sign-msg')}${slot('bfx-sgn-main')}${slot('sign-text-opts')}${slot('sign-cutout-group')}${slot('bfx-sgn-foot')}</div>`; }
function motionCard(id, cur){
  if(id==='firework') return FWT()&&(FWT().offered()||cur===id)?`<button type="button" class="bfx-card bfx-mc${id===cur?' on':''}" data-motion="${id}" role="radio" aria-checked="${id===cur}"><i class="lm-th" data-m="${id}"></i><b>Firework</b></button>`:'';
  const it=(window.LOGO_MOTIONS&&LOGO_MOTIONS.items||[]).find(x=>x.id===id); const b=$('lm-'+id); if(!it||!it.ready) return '';
  const off=b&&b.disabled; return `<button type="button" class="bfx-card bfx-mc${id===cur?' on':''}" data-motion="${id}" role="radio" aria-checked="${id===cur}"${off?' aria-disabled="true" title="Not in this build yet"':''}><i class="lm-th" data-m="${id}"></i><b>${esc(it.label)}</b>${it.beta?'<small>Beta</small>':''}</button>`; }
function motionKnobs(m){
  if(m==='firework') return num(P()['fw-with-tag'])>=0.5&&tagOn()?[rng('sign-scale',null,'Name tag size')]:[];
  const out=window.MMTagAnchor&&MMTagAnchor.html?[]:[rng('sign-scale')];         // 1.9.3: Size stands with Height and Opacity (tagPlace)
  if(HEIGHT_MOTIONS.includes(m)&&caps().signRise!==false) out.push(rng('timing-rise',null,'Float height'));
  if(SPIN_MOTIONS.includes(m)) out.push(slot('sign-spin-wrap'),rng('sign-spin-speed'));
  const it=moveItem(); (it&&it.sliders||[]).forEach(s=>out.push(rng(s.key)));
  if(caps().timingPulse===true){ const pc=window.ENGINE_GAPS&&ENGINE_GAPS.pulseConflict, blocked=['punch','grow','glow-flicker'].concat(pc&&pc.motions||[]).includes(m);
    out.push(blocked?`<div class="bfx-why">Glow pulse is off with ${esc(motionName())}: the motion already drives the glow and size.</div>`:slot('timing-pulse-row')); }
  return out; }
// 1.8.7: the motion browser (motion-browser.js) lists the same motions as the tiles below, from the same GROUPS and
// motionCard(): what motionCard leaves out is left out here too. Its tiles are data-motion buttons, picked by onClick as before.
function tagBrowser(cur){
  const MB=window.MMMotionBrowser; if(!MB||!MB.tag) return '';
  const rows=[];
  movesFor(cur).forEach(id=>{ const c=motionCard(id,cur); if(!c) return;
    const it=(window.LOGO_MOTIONS&&LOGO_MOTIONS.items||[]).find(x=>x.id===id)||{};
    rows.push({id:id, label:id==='firework'?'Firework':it.label, desc:it.desc, beta:!!it.beta, off:c.indexOf('aria-disabled="true"')>=0}); });
  return MB.tag({cur:cur, rows:rows}); }
const tagPlace=(solid)=>window.MMTagAnchor&&MMTagAnchor.html?MMTagAnchor.html(solid||motionNow()==='firework'?'':rng('sign-scale'),solid):'';
function tagMoves(){
  const cur=motionNow();
  const browser=tagBrowser(cur);
  if(browser) return `<div class="bfx-sec"><div class="bfx-st">How it moves</div>${browser}${cur==='firework'?FWT().html():''}${(k=>k.length?adjust('tag',motionName(),k,[]):'')(motionKnobs(cur))}</div>${tagPlace()}`;
  // v2 shows every motion already in POPULAR / GROUPS (ready cards only; motionCard drops anything not shipped).
  const every=()=>`<div class="bfx-cards bfx-motions" role="radiogroup">${movesFor(cur).map(id=>motionCard(id,cur)).join('')}</div>`;
  const open=v2On()
    ? every()+(cur==='firework'?FWT().html():'')
    : `<div class="bfx-cards bfx-motions" role="radiogroup">${POPULAR.map(id=>motionCard(id,cur)).join('')}</div>
    <button type="button" class="bfx-more" data-toggle="motions" aria-expanded="${!!st.more}">${M.ic(st.more?'chevd':'chev',13)}More motions</button>
    ${st.more?every():''}`;
  return `<div class="bfx-sec"><div class="bfx-st">How it moves</div>${open}
    ${v2On()||cur!=='firework'?'':FWT().html()}${(k=>k.length?adjust('tag',motionName(),k,[]):'')(motionKnobs(cur))}</div>${tagPlace()}`; }   // + name tag Height / Opacity / Stick (nametag-anchor.js)
function tagBody(){
  const on=tagOn()||fwTag()||shapeTag(), only=!!M3()&&M3().tagMode()==='shape';   // only: the 3D shape is the whole tag
  let h=`<div class="bfx-row"><span class="bfx-lab">Name tag</span><span class="bfx-seg" role="group" aria-label="Name tag"><button type="button" aria-pressed="${on}" class="${on?'on':''}" data-tag="1">On</button><button type="button" aria-pressed="${!on}" class="${on?'':'on'}" data-tag="0">Off</button></span></div>`;
  if(st.note.tag) h+=`<div class="bfx-why">${esc(st.note.tag)}</div>`;
  if(UP()&&M3()&&window.MMAnimNametag) return h+MMUiPreviewTag.html({source:tagSource, slot, flip:()=>(window.MMTagFlipbook&&MMTagFlipbook.html?MMTagFlipbook.html():'')+(window.MMShapeArt?MMShapeArt.html('sign'):''), moves:tagMoves, place:tagPlace});   // UI preview (ui-preview-tag.js)
  if(!on) return h;
  const LP=window.MMLibraryPicker;   // Library (library-picker.js), only when the host has it on
  if(!M3()&&LP&&LP.takes('tag')) return h+LP.tag({source:tagSource, flip:()=>window.MMTagFlipbook&&MMTagFlipbook.html?MMTagFlipbook.html():'', moves:tagMoves})+(window.MMShapeArt&&LP.kind('tag')!=='3d'?MMShapeArt.html('sign'):'');
  if(M3()) h+=M3().tagTop()+M3().tagHtml();
  if(only) return h;
  const live=window.MMAnimNametag&&MMAnimNametag.tag?MMAnimNametag.tag():null;   // 1.8.9 Still | Animated (anim-nametag.js), only when the host has it on
  h+=(live?live.html:'')+(live&&live.animated?'':tagSource()+(window.MMTagFlipbook&&MMTagFlipbook.html?MMTagFlipbook.html():'')+(window.MMNametag3d?MMNametag3d.html():''))+tagMoves();   // + 1.8.7 Animation (tag-flipbook.js), only when the host has it on
  if(window.MMShapeArt) h+=MMShapeArt.html('sign');
  return h; }

function fxBody(i){
  if(cardsOn()) return MMCardLayout.fxBody(i, cardApi());
  const k='e'+(i+1), t=st.fx[i];
  const lk=lockOf(k); let h=lk?`<div class="bfx-lock" role="alert">${M.ic('alert',14)}<span>${esc(lk.text)}</span></div>`:'';
  if(!t||st.grid[k]){
    if(t) h+=`<div class="bfx-why">Changing the effect resets its settings. You can undo it.</div>`;
    h+=grid(i);
    if(t) h+=`<div class="bfx-qb"><button type="button" class="btn sm" data-grid-close="${k}">Keep ${esc(TYPES[t].label)}</button></div>`;
    else if(i>0) h+=`<div class="bfx-qb"><button type="button" class="btn sm" data-skip="${k}">No more effects</button></div>`;
    else if(tagOn()||shapeTag()) h+=`<div class="bfx-qb"><button type="button" class="link" data-skip="${k}">Name tag only, no effects</button></div>`;
    return h; }
  h+=`<div class="bfx-locked"><span class="bfx-li">${M.ic(TYPES[t].ic,16)}</span><span><b>${NAMES[k]} · ${esc(TYPES[t].label)}</b><small>+${cost(t)} layer${cost(t)===1?'':'s'}</small></span><button type="button" class="link" data-grid="${k}" aria-haspopup="true">Change effect ▾</button><button type="button" class="link dim" data-remove="${i}">Remove</button></div>`;
  if(st.undo&&st.undo.step===k) h+=`<div class="bfx-undo">Changed from ${esc(TYPES[st.undo.from].label)}. <button type="button" class="link" data-undo="1">Undo</button></div>`;
  if(t==='picture') h+=`<div class="bfx-sec"><div class="bfx-st">Your picture</div>${slot('burst-picture')}${slot('burst-kept')}${picFile()?'':'<div class="bfx-why" id="bfx-picture-missing">Upload a PNG. Until then this effect is not in the pack.</div>'}</div>`;
  const cur=presetOf(t), kn=knobs(t);
  const why=t==='marbles'?`Stays ${BD.marblesLongStay} s or less for ${BD.marblesEvents} layers; a longer stay adds one. Ground hits 1 in 5: the rest fall through the ground, so Bounce shows on one marble in five.`
    :t==='confetti'?'One layer per colour layer.':'';
  if(window.MMPlain&&MMPlain.owns(t)){
    if(window.MMTextureLib&&(t==='marbles'||t==='confetti'||t==='firework')) h+=MMTextureLib.html(t);
    else h+=MMPlain.classicShape();
    if((t==='marbles'||t==='confetti')&&window.MMQuickWins&&MMQuickWins.pngStrip) h+=MMQuickWins.pngStrip(t);   // up to 3 Your PNG (bfx-quickwins.js)
    if(t==='marbles'&&window.MMMarble3d) h+=MMMarble3d.html();   // 3D shape (marble-3d.js), only when the host has it on
    if(window.MMBfxFlipbook) h+=MMBfxFlipbook.html(t);   // 1.8.9 animated cutouts, Confetti only (bfx-flipbook.js)
    // Flash: the shared Shape picker above Colour and Strength, only behind the flag until Jay OKs the mockup
    if(t==='flash'&&window.MMTextureLib&&MMTextureLib.v2) h+=MMTextureLib.html('flash');
    MMPlain.take(kn, t);
    h+=MMPlain.html(t);
    h+=MMPlain.colours(t, kn, '');
    h+=darkNote(t);
    const rest=[].concat(kn.B||[], kn.A||[]);
    const look=cards(PRESETS[t]||[],'data-preset',cur);
    const extra='';
    const art=window.MMShapeArt?MMShapeArt.html(t):'';
    h+=`<details class="bfx-fold"${st.fold[k]?' open':''} data-fold="${k}"><summary>More</summary>${look}${rest.join('')}${extra}${art}${why?`<div class="bfx-cap">${esc(why)}</div>`:''}</details>`;
    if((t==='flash'||t==='smoke')&&window.MMHitMarker&&MMHitMarker.html) h+=MMHitMarker.html(t);   // 1.8.2 Hit Marker
    if(X()) h+=X().fxBody(k,t);
    return h; }
  // The preset cards are named looks. Smoke's own colour stays on the card, the same swatch wheel Sparks and
  // Flash use (colour-smoke, which the export sends as --smoke). It is not inside Adjust, which starts closed.
  const smokePick=t==='smoke'?slot('colour-smoke'):'';
  // Size used to sit under Advanced, which starts closed. It stays on the open card. Adjust does not draw it again.
  let sizeMain='';
  if(t==='marbles'){ const i=kn.B.findIndex(x=>/id="bfx-k-hs-marbles-size"/.test(x)); if(i>=0) sizeMain=kn.B.splice(i,1)[0]; }
  h+=`<div class="bfx-sec"><div class="bfx-st">Look</div>${cards(PRESETS[t]||[],'data-preset',cur)}${smokePick}${sizeMain}${cur==='custom'?'<div class="bfx-cap">Custom: this is not one of the looks.</div>':''}${st.note[t]?`<div class="bfx-why">${esc(st.note[t])}</div>`:''}${darkNote(t)}${adjust(k,TYPES[t].label,kn.B,kn.A)}${why?`<div class="bfx-cap">${esc(why)}</div>`:''}</div>`;
  // Shape is part of Look. It stays above Motion stages so it is on screen when the card opens.
  if(window.MMTextureLib&&(t==='marbles'||t==='confetti'||t==='firework')) h+=MMTextureLib.html(t);
  if((t==='marbles'||t==='confetti')&&window.MMQuickWins&&MMQuickWins.pngStrip) h+=MMQuickWins.pngStrip(t);   // up to 3 Your PNG (bfx-quickwins.js)
  if(t==='marbles'&&window.MMMarble3d) h+=MMMarble3d.html();   // 3D shape (marble-3d.js), only when the host has it on
  if(window.MMBfxFlipbook) h+=MMBfxFlipbook.html(t);   // 1.8.9 animated cutouts, Confetti only (bfx-flipbook.js)
  if(t==='flash'&&window.MMTextureLib&&MMTextureLib.v2) h+=MMTextureLib.html('flash');   // the shared picker (off only with texture_picker=0)
  if((t==='flash'||t==='smoke')&&window.MMHitMarker&&MMHitMarker.html) h+=MMHitMarker.html(t);   // 1.8.2 Hit Marker
  if(shiftOk(t)) h+=shiftQ(k,t);
  else if(t==='sparks'&&st.note.shift) h+=`<div class="bfx-why">${esc(st.note.shift)}</div>`;
  if(X()) h+=X().fxBody(k,t);
  if(window.MMShapeArt) h+=MMShapeArt.html(t);
  return h; }
function grid(i){
  const k='e'+(i+1), cur=st.fx[i], free=CAP()-used()+(cur?cost(cur):0);
  const slotHeld=st.fx.findIndex((x,j)=>j!==i&&SLOT.includes(x));
  const card=t=>{ const T=TYPES[t], c=cost(t); let why='';
    const usedAt=st.fx.findIndex((x,j)=>j!==i&&x===t);
    if(usedAt>=0) why='Used in Effect '+(usedAt+1);
    else if(SLOT.includes(t)&&slotHeld>=0) why=`One of Smoke or Stun gun per pack: Effect ${slotHeld+1} has ${TYPES[st.fx[slotHeld]].label}`;
    else if(minCost(t)>free) why=`Needs ${minCost(t)} layer${minCost(t)===1?'':'s'}, ${Math.max(0,free)} free`;
    const badge=T.shift?'<em class="bfx-badge">Colour shift ✓</em>':'';
    return `<button type="button" class="bfx-card bfx-fx${t===cur?' on':''}" data-type="${t}" role="radio" aria-checked="${t===cur}"${why?` aria-disabled="true" title="${esc(why)}"`:''}>
      <span class="bfx-li">${M.ic(T.ic,18)}</span><b>${esc(T.label)}</b><small>${why?esc(why):esc(T.sub)}</small><span class="bfx-cost">+${c}</span>${badge}</button>`; };
  const stock=listedStock();
  return `<div class="bfx-st">Pick an effect</div><div class="bfx-cards bfx-grid" role="radiogroup">${MAIN.filter(offered).map(card).join('')}</div>
    ${stock.length?`<div class="bfx-st sub">Stock effects</div><div class="bfx-cards bfx-grid stock">${stock.map(card).join('')}</div>`:''}`; }
function shiftQ(k,t){ const key=t==='smoke'?'hs-smoke-morph':'hs-sparks-morph', on=P()[key]===true;
  let h=q(k+'.shift','Change colours over time?','Yes','No',on);
  if(t==='smoke') h+=`<div class="bfx-cap">This morph exports. It is not the Colour gradient: that one is start, middle and end on the smoke itself.</div>`;
  if(on&&st.ans[k+'.shift']&&st.editing!==k+'.shift'){
    const a=String(P()[key+'-start']||'#D933FF').toUpperCase(), b=String(P()[key+'-end']||'#26CCFF').toUpperCase();
    const curPair=(PAIRS.find(p=>p.a===a&&p.b===b)||{}).id||'';
    h+=`<div class="bfx-sec sub"><div class="bfx-cards bfx-pairs">${PAIRS.map(p=>`<button type="button" class="bfx-card${p.id===curPair?' on':''}" data-pair="${p.id}" data-key="${key}"><i class="bfx-grad" style="background:linear-gradient(90deg,${p.a},${p.b})"></i><b>${esc(p.label)}</b></button>`).join('')}</div>
      ${adjust(k+'.shift','colour shift',[`<div class="bfx-row"><span class="bfx-lab">Start</span><label class="bfx-cin"><input type="color" data-col="${key}-start" value="${a.toLowerCase()}" aria-label="Start colour"></label><span class="bfx-lab">End</span><label class="bfx-cin"><input type="color" data-col="${key}-end" value="${b.toLowerCase()}" aria-label="End colour"></label></div>`],[rng(key+'-hold',t)])}</div>`; }
  return h; }
function crestQ(k){ const on=P()['hs-crest']===true, fits=on||CAP()-used()>=1;
  let h=q(k+'.crest','Add a crest above the head?','Yes, +1 layer','No',on,fits?'':'No layer free for the crest. Remove an effect first.');
  if(on&&st.ans[k+'.crest']&&st.editing!==k+'.crest'){
    const cur=(CREST.find(c=>Object.keys(c.v).every(x=>same(P()[x],c.v[x])))||{}).id||'custom';
    const cc=BD.controls.crest||{B:['hs-crest-size','hs-crest-light','hs-crest-range'],A:['hs-crest-life']};
    h+=`<div class="bfx-sec sub">${cards(CREST,'data-crest',cur)}${adjust(k+'.crestadj','crest',(cc.B||[]).map(x=>rng(x)),(cc.A||[]).map(x=>rng(x)))}</div>`; }
  return h; }
function includesLine(){ const n=st.fx.length+st.extra.length;
  const fx=M.S.bloodFxOff?'':n?`Blood FX (${n} effect${n===1?'':'s'}${tagOn()||shapeTag()?' + name tag':''})`:tagOn()||shapeTag()||crestOn()?`Blood FX (${tagOn()||shapeTag()?'name tag':'crest'} only)`:'';
  return 'Includes: '+(fx||'nothing yet'); }
function buildBody(){
  const u=used(), cap=CAP(), issues=problems();
  const rows=[['tag',tagOn()||shapeTag()?'Name tag':'Name tag off',tagChip()]].concat(st.fx.map((t,i)=>['e'+(i+1),NAMES['e'+(i+1)],fxChip(i)]));
  const g=st.gpu, C=(g&&g.caps)||{particles:300,fillM2:320,largestM:3.5,flashM:1.5,events:7};
  const gl=[['Particles per kill',g&&g.particles,C.particles,''],['Sprite fill',g&&g.fillM2,C.fillM2,' m²'],['Largest sprite',g&&g.largestM,C.largestM,' m'],['Flash',g&&g.flashM,C.flashM,' m'],['Events',g&&g.events,C.events,'']];
  const fmt=v=>Math.round(v*100)/100;
  let h=`<div class="bfx-incl" id="bfx-includes">${esc(includesLine())}</div>`;
  h+=`<div class="bfx-sum">${rows.map(([k,n,v])=>`<div class="bfx-sumr${lockOf(k)?' bfx-over':''}"><span>${esc(n)}</span><b>${esc(v||'—')}</b><button type="button" class="link" data-open="${k}">Edit</button></div>`).join('')}
    ${st.extra.map(t=>`<div class="bfx-sumr bfx-over"><span>From your design</span><b>${esc(TYPES[t].label)} · +${cost(t)}</b><button type="button" class="link" data-remove-extra="${t}">Remove</button></div>`).join('')}
    ${unknownRows()}</div>`;
  if(F.killfx) h+=`<div class="bfx-sumr dim"><span>Kill FX (own tab)</span><b>${esc(killFxLine())}</b><button type="button" class="link" data-killfx="1">Open Kill FX ▸</button></div>`;
  const known=u!=null;
  h+=`<div class="bfx-budget"><div class="bfx-st">GPU budget</div>
    <div class="bfx-brow${known&&u>cap?' bad':''}"><span>Layers</span><span class="bfx-bar"><i style="width:${known?Math.min(100,u/cap*100):0}%"></i></span><b>${known?u:'?'} / ${cap}</b></div>
    ${gl.map(([n,v,c,unit])=>v==null?`<div class="bfx-brow pend"><span>${n}</span><span class="bfx-bar"><i style="width:0"></i></span><b>${g?'none':'≤ '+c+unit}</b></div>`
      :`<div class="bfx-brow${v>c?' bad':''}"><span>${n}</span><span class="bfx-bar"><i style="width:${Math.min(100,v/c*100)}%"></i></span><b>${fmt(v)}${unit} / ${c}${unit}</b></div>`).join('')}
    ${g&&g.stockEvents?`<div class="bfx-brow pend" id="bfx-stock-gpu"><span>Stock effects</span><span class="bfx-bar"><i style="width:0"></i></span><b>${g.stockEvents} event${g.stockEvents===1?'':'s'} · ${fmt(g.stockParticles||0)} particles · counted</b></div>
      <div class="bfx-cap">Stun gun, Marbles and Confetti use the game's own effects: they count toward every cap above (the Marbles balls are models, so they count as particles, not sprite fill).</div>`:''}
    <div class="bfx-cap">${g?'Measured on your last build'+(st.lastBuild?' ('+esc(st.lastBuild)+')':'')+'. Every build is checked against these caps; a pack over any cap is not saved.':'Measured when you build. A pack over any cap is not saved.'}</div></div>`;
  if(issues.length) h+=`<div class="bfx-lock" role="alert">${M.ic('alert',14)}<span>${issues.map(esc).join(' ')}</span></div>`;
  h+=`<div class="bfx-qb">${F.presets?'<button type="button" class="btn sm" data-save="preset">Save as my preset</button>':''}${caps().configShare&&window.MMConfig?'<button type="button" class="btn sm" data-save="share">Save recipe file</button>':''}<button type="button" class="link" data-toggle="recipe" aria-expanded="${!!st.adj.recipe}">Show recipe ${st.adj.recipe?'▾':'▸'}</button></div>`;
  if(st.adj.recipe) h+=`<pre class="bfx-recipe" id="bfx-recipe">${esc(recipeText())}</pre><div class="bfx-qb"><button type="button" class="btn sm" data-copy-recipe="1">Copy recipe</button></div>`;
  h+=adjust('blood','blood',[slot('colour-splat'),slot('blood-distance')],[]);
  return h; }
function killFxLine(){ const K=window.MMKillFx&&MMKillFx.K; if(!K) return 'Off'; return K.on===false?'Off':String(K.design||'Flash').replace(/^./,c=>c.toUpperCase()); }
function problems(){ const out=[]; st.blk=null;   // st.blk: what blocks the build, shown on the step that causes it
  if(used()>CAP()){ const big=st.fx.concat(st.extra).reduce((a,t)=>!a||cost(t)>cost(a)?t:a,null); const i=st.fx.indexOf(big);
    out.push(`Over ${CAP()} layers (${used()}). Remove an effect${big?`: ${TYPES[big].label} uses ${cost(big)}`:''}.`); if(i>=0) st.blk={step:'e'+(i+1),text:'This effect puts the pack over '+CAP()+' layers.'}; }
  if(st.extra.length) out.push(`Up to ${MAX_FX} effects on top of the name tag. Remove ${st.extra.map(t=>TYPES[t].label).join(' and ')} first.`);
  if((st.unknown||[]).length) out.push(`Remove ${(st.unknown||[]).map(kindLabel).join(' and ')} first. That effect is not in this builder.`);
  const pi=st.fx.indexOf('picture'); if(pi>=0&&!picFile()){ out.push('My picture has no PNG yet.'); if(!st.blk) st.blk={step:'e'+(pi+1),text:'Upload a PNG for My picture, or remove it.'}; }
  const none=(LS()||{}).used===0;   // the host's own count: e.g. My picture rides on the name tag, so tag off ships nothing
  const preset=v2On()&&(P()['fx-preset']==='lightning'||P()['fx-preset']==='firework')?P()['fx-preset']:'';
  const bare=shapeTag()&&!M3().tagShape();
  if(bare){ out.push('Pick a 3D shape for the name tag, or turn it off.'); if(!st.blk) st.blk={step:'tag',text:'Pick a 3D shape.'}; }
  else if(!shapeTag()&&window.MMNametag3d&&MMNametag3d.empty&&MMNametag3d.empty()){ out.push('The 3D name tag needs a name tag. Add a picture, or type a name, under Your tag.'); if(!st.blk) st.blk={step:'tag',text:'Type a name for the 3D name tag, or turn it off.'}; }
  else if(!preset&&((!tagOn()&&!shapeTag()&&!fwTag()&&!st.fx.length&&!st.extra.length&&!crestOn())||none)) out.push(none&&st.fx.includes('picture')&&!tagOn()?'My picture needs the name tag on: turn the name tag on or add another effect.':'Nothing is on: turn on the name tag or add an effect.');
  // Same sentences as modmaker/stock_effects.py preset_missing (slot label, and the Firework minPngs note).
  if(preset==='lightning'&&!(st.v2png&&st.v2png.png)) out.push('Add your Cloud PNG to export.');
  if(preset==='firework'&&!(st.v2png&&st.v2png.png)) out.push('Add your Shell / burst PNG to export.');
  if(preset==='firework'&&!(st.v2png&&st.v2png.logo)&&!tagOn()) out.push('Firework needs a name tag: add a logo PNG or turn the name tag on.');
  return out; }
function recipe(){ const p=P(), o={recipe:'modmaker.bloodfx/1',tag:tagOn()?{motion:($('logo-motion-th')||{dataset:{}}).dataset.m||'rise',size:p['sign-scale']}:null,viewDistance:lod(),effects:[]};
  st.fx.concat(st.extra).forEach(t=>{ const keys=Object.keys(snapshot(t)).concat(TYPES[t].hs?[TYPES[t].hs]:[]); const v={}; keys.forEach(k=>{ if(p[k]!=null) v[k]=p[k]; }); if(SLOT.includes(t)) ['fx-size','fx-snow-var','fx-snow-colour'].forEach(k=>{ if(t==='snow'||k==='fx-size') v[k]=p[k]; }); o.effects.push({type:t,preset:presetOf(t),values:v}); });
  if(crestOn()) o.crest={size:p['hs-crest-size'],light:p['hs-crest-light'],range:p['hs-crest-range'],life:p['hs-crest-life']};
  return o; }
function recipeText(){ const r=recipe(); const L=[];
  L.push('Name tag: '+(r.tag?motionName()+', size '+r.tag.size+'%':'off')); L.push('View distance: '+r.viewDistance+' m');
  r.effects.forEach((e,i)=>{ L.push(`Effect ${i+1}: ${TYPES[e.type].label} (${presetLabel(e.type)})`); Object.keys(e.values).forEach(k=>L.push('  '+k+' = '+JSON.stringify(e.values[k]))); });
  if(r.crest) L.push('Crest: size '+r.crest.size+' m, light '+r.crest.light+', range '+r.crest.range+' m, '+r.crest.life+' s');
  return L.join('\n'); }

/* ---------------------------------------------------------------- pinned head + nav, timeline, live paint */
function paintOf2(){
  if(!v2On()){ const old=$('bfx-of2'); if(old&&old.remove) old.remove(); return; }
  const m=$('bfx-meter'); if(!m||!m.parentElement) return;
  let el=$('bfx-of2');
  if(!el){ el=document.createElement('span'); el.id='bfx-of2'; el.className='bfx-of2'; m.insertAdjacentElement('afterend', el); }
  const n=window.MMBuilderV2.used2(hostTypes());
  el.textContent=window.MMBuilderV2.counterText(hostTypes());
  el.classList.toggle('over', n>2);
}
function paintHead(){
  const u=used(), cap=CAP(), s=LS()||{}, L=s.layers||{};
  const parts=[]; if(L.sign&&L.sign.enabled) parts.push('Name tag 1'); if(crestOn()) parts.push('Crest 1'); st.fx.concat(st.extra).forEach(t=>parts.push(TYPES[t].label+' '+cost(t)));
  const known=u!=null;
  const m=$('bfx-meter'); if(m){ m.classList.toggle('full',known&&u>=cap); m.classList.toggle('over',known&&u>cap); m.title=parts.join(' · ')||'Nothing on';
    m.innerHTML=`<span class="c" aria-hidden="true">${Array.from({length:cap},(_,i)=>`<i class="${known&&i<u?'u':''}"></i>`).join('')}</span><b>Layers ${known?u:'?'}/${cap}</b>`; }
  paintOf2();
  const a=$('bfx-adv-btn'); if(a){ a.setAttribute('aria-pressed',String(!!st.adv)); a.classList.toggle('on',!!st.adv); } }
function paintNav(){
  if(!nav) return;
  if(v2On()){ nav.hidden=true; return; }
  const k=st.open, n=nextOf(k), vis=STEPS.filter(x=>st.taken.includes(x));
  const b=$('bfx-back'), go=$('bfx-next');
  b.hidden=vis.indexOf(k)<=0;
  const ready=answered(k)&&!(k[0]==='e'&&st.grid[k]);
  go.hidden=k==='build'||!ready||(k[0]==='e'&&!st.fx[+k[1]-1]);
  go.textContent=n?'Next: '+NAMES[n]+' →':'';
  nav.hidden=k==='build'&&b.hidden; }
function paintTimeline(){
  const bar=document.querySelector('#preview-timeline .labels'); if(!bar) return;
  let box=$('bfx-marks'); if(!box){ box=document.createElement('div'); box.id='bfx-marks'; box.className='bfx-marks'; } if(box.parentElement!==bar) bar.appendChild(box);
  const marks=[]; if(tagOn()||shapeTag()||crestOn()) marks.push({k:'tag',n:crestOn()?'Crest':'Name tag',x:52});
  st.fx.forEach((t,i)=>marks.push({k:'e'+(i+1),n:'Effect '+(i+1),x:TYPES[t].ev}));
  marks.sort((a,b)=>a.x-b.x); let last=-99; marks.forEach(m=>{ if(m.x-last<9) m.x=last+9; last=m.x; });
  box.innerHTML=marks.map(m=>`<span class="${m.k===st.open?'cur':''}" style="left:${m.x}%">${esc(m.n)}</span>`).join('');
  spreadMarks(box); }
/* 1.7.5: the 9 % gap above is a share of the bar, not of the words: on a narrow timeline (150-200 % scaling, a wide builder column) "Effect 1"
   at 36 % ran into "Name tag" at 52 %. Once laid out, each mark starts at least its left neighbour's width + 4 px further on; when the last one
   would leave the bar, the row slides back left (never before 0). No layout (hidden tab, tests): the % positions stay. */
function spreadMarks(box){ const sp=[...box.children], W=box.clientWidth; if(sp.length<2||!(W>0)) return;
  const x=sp.map(s=>parseFloat(s.style.left)/100*W), w=sp.map(s=>s.offsetWidth); if(w.some(v=>!(v>0))) return;
  for(let i=1;i<x.length;i++) x[i]=Math.max(x[i],x[i-1]+w[i-1]+4);
  const over=x[x.length-1]+w[w.length-1]-W; if(over>0){ x[x.length-1]-=over; for(let i=x.length-2;i>=0;i--) x[i]=Math.min(x[i],x[i+1]-w[i]-4); const lo=x[0]<0?-x[0]:0; if(lo) for(let i=0;i<x.length;i++) x[i]+=lo; }
  sp.forEach((s,i)=>{ s.style.left=(x[i]/W*100).toFixed(2)+'%'; }); }
if(typeof window!=='undefined'&&typeof window.addEventListener==='function') window.addEventListener('resize',()=>{ const b=document.getElementById('bfx-marks'); if(b&&b.isConnected) paintTimeline(); });
function paintLive(){ // cheap: on every param change
  if(!st.built) return;
  ['tag','e1','e2'].forEach(k=>{ const c=$('bfx-chip-'+k); if(c&&st.open!==k){ const t=chip(k); if(c.textContent!==t) c.textContent=t; } });
  paintHead(); paintTimeline();
  // 1.7.6 tracerstab: the bar is the builder's only while the Blood FX tab is open. On the Tracers tab it is "Build Blood FX + Tracers pack"
  // (app.js barKind) and a Blood FX problem (nothing on, over the layer cap) must not lock it or put its words in the note.
  // 1.8.4 B2: on the Blood FX tab #btn-export is hidden behind "Next: Tracers →" (app.js paintFlow); its name and lock are kept for the Tracers tab.
  const own=(document.body.dataset.mod||'bloodfx')==='bloodfx';
  const b=$('btn-export-text'); if(b&&own&&!M.S.exporting&&b.textContent!=='Build pack') b.textContent='Build pack';
  const inc=$('bfx-includes'); if(inc){ const t=includesLine(); if(inc.textContent!==t) inc.textContent=t; }
  const x=$('btn-export'); if(x&&own&&(st.open==='build'||v2On())&&!M.S.exporting){
    const issues=problems();
    if(v2On()){
      if(issues.length){ x.disabled=true; const note=$('export-note-text'); if(note) note.textContent=issues[0]; }
      else if(M.renderExportNote) M.renderExportNote();
    } else if(issues.length) x.disabled=true;
  } }

/* ---------------------------------------------------------------- events */
async function onClick(e){
  const t=e.target.closest('button,[data-open],[role="button"]'); if(!t||t.closest('.bfx-slot')||document.body.classList.contains('bfx-busy')&&!t.dataset.open) return;
  const d=t.dataset, stay=st.open;
  let moved=false;
  try{
  if(d.open&&!t.closest('.bfx-slot')){ e.preventDefault(); if(st.open===d.open&&t.classList.contains('bfx-sh')) return; moved=true; open(d.open); return; }
  if(d.toggle){ const k=d.toggle; if(k==='motions') st.more=!st.more; else st.adj[k]=!st.adj[k]; render(); return; }
  if(d.tag!=null){ await answer('tag.show', d.tag==='1'); return; }
  if(d.ans){ const on=d.val==='1'; await answer(d.ans,on); return; }
  if(d.editQ){ st.editing=d.editQ; render(); return; }
  if(d.motion==='firework'){ busy(true); try{ await FWT().pick(); } finally { busy(false); } dirty(); render(); if(M.replay) M.replay(); return; }
  if(d.motion){ if(t.getAttribute('aria-disabled')==='true') return; if(fwTag()) await FWT().off(); const b=$('lm-'+d.motion); if(b&&!b.disabled) b.click();
    setTimeout(async()=>{ await clampDesign(); render(); },30); return; }
  if(d.mmode){ if(window.ModMakerSimPreview&&ModMakerSimPreview.smooth) ModMakerSimPreview.smooth.mark('marble-colour');
    if(d.mmode==='stock'){ await writeKey('hs-marbles-colour-kind','stock'); await writeKey('hs-marbles-mode','solid'); await writeKey('hs-marbles-colour','#7C7C7C'); }
    else if(d.mmode==='solid'){ await writeKey('hs-marbles-mode','solid'); await writeKey('hs-marbles-colour-kind','solid'); }
    else { await writeKey('hs-marbles-mode','multi'); await writeKey('hs-marbles-colour-kind','legacy'); }
    return; }
  if(d.mhits){ await writeKey('hs-marbles-hits',d.mhits); return; }
  if(d.lod){ M.setParam('hs-lod',+d.lod,{final:true}); render(); return; }
  if(d.type){ if(t.getAttribute('aria-disabled')==='true'){ M.toast(t.title,'info',3200); return; } const i=+st.open[1]-1; await pickType(i,d.type); return; }
  if(d.grid){ st.grid[d.grid]=true; render(); return; }
  if(d.gridClose){ st.grid[d.gridClose]=false; render(); return; }
  if(d.remove!=null){ await removeType(+d.remove); return; }
  if(d.removeExtra){ await removeExtra(d.removeExtra); return; }
  if(d.removeUnknown){ await removeUnknown(d.removeUnknown); return; }
  if(d.undo){ await undoChange(); return; }
  if(d.skip){ st.ans[d.skip+'.pick']=true; moved=true; open('build'); return; }
  if(d.preset){ moved=true; await pickPreset(+st.open[1]-1, d.preset); return; }
  if(d.speed){ setv(d.speed,+d.val); render(); return; }
  if(d.snow){ await slotParams({colour:d.snow}); return; }
  if(d.pair){ const p=PAIRS.find(x=>x.id===d.pair); if(p){ busy(true); try{ await put(d.key+'-start',p.a); await put(d.key+'-end',p.b); } finally { busy(false); } dirty(); render(); } return; }
  if(d.crest){ const c=CREST.find(x=>x.id===d.crest); if(c){ busy(true); try{ for(const k of Object.keys(c.v)) await put(k,c.v[k]); } finally { busy(false); } dirty(); render(); } return; }
  if(d.save==='preset'){ const b=$('btn-save'); if(b) b.click(); return; }
  if(d.save==='share'){ if(window.MMConfig&&MMConfig.openShare) MMConfig.openShare(); return; }
  if(d.copyRecipe){ try{ await navigator.clipboard.writeText(recipeText()); M.toast('Recipe copied','ok',1600); }catch(err){ M.toast("Couldn't copy. Select the text instead.",'info',2600); } return; }
  if(d.killfx){ if(window.MMTracers) MMTracers.setMod('killfx'); return; }
  } finally { if(!moved&&keepStep(stay)) render(); }
}
/* The flat name tag on or off, for the choice in the Name tag step (marble-3d.js) */
async function signTo(on){
  if(!on&&fwTag()) await FWT().off();
  if(on&&crestOn()) await put('hs-crest',false);
  if(tagOn()!==on){ busy(true); try{ const r=await layerSet('sign',on); if(r&&r.ok===false) M.toast(r.error||"Couldn't change the name tag.",'err',4200); else if(!absorb(r)) await refresh(); } finally { busy(false); } }
  dirty(); render(); }
async function answer(id,on){
  const stay=st.open;
  try{
  st.editing=null;
  if(X()&&await X().answer(id,on)) return;
  if(id==='tag.show'){
    if(on&&shapeTag()&&!tagOn()) return;      // the 3D shape is the name tag: it is on
    if(!on&&shapeTag()) await M3().tagOff();
    if(on&&crestOn()){ await put('hs-crest',false); st.note.tag='The crest was removed: it shows only with the name tag off.'; } else st.note.tag='';
    if(!on&&fwTag()) await FWT().off();
    if(tagOn()!==on){ busy(true); try{ const r=await layerSet('sign',on); if(r&&r.ok===false){ M.toast(r.error||"Couldn't change the name tag.",'err',4200); return; } if(!absorb(r)) await refresh(); } finally { busy(false); } }
    st.ans[id]=true; dirty(); render(); return; }
  if(/\.shift$/.test(id)){ const t=st.fx[+id[1]-1], key=t==='smoke'?'hs-smoke-morph':'hs-sparks-morph';
    const r=await put(key,on); if(r&&r.ok===false){ M.toast(r.error||"Couldn't change that.",'err',4200); return; }
    st.ans[id]=true; dirty(); render(); return; }
  if(/\.crest$/.test(id)){
    const r=await put('hs-crest',on);
    if(r&&r.ok===false){ st.lock={step:id.split('.')[0],text:r.code==='layer_cap'?'No layer free for the crest. Remove an effect first.':(r.error||"Couldn't add the crest.")}; render(); return; }
    await refresh(); st.ans[id]=true; dirty(); render(); return; }
  } finally { if(keepStep(stay)) render(); }
}
async function slotParams(prm){ const t=st.fx.find(x=>SLOT.includes(x)); if(!t) return;
  const r=await call('setEffectSlot',{enabled:true,kind:t,params:prm});
  if(r&&r.ok===false){ M.toast(r.error||"Couldn't change that.",'err',4200); return; }
  if(!absorb(r)) await refresh(); dirty(); render(); }
let dragT=0, dragV=null;
function onInput(e){ const t=e.target, k=t.dataset.rk; if(window.ModMakerSimPreview&&ModMakerSimPreview.smooth) ModMakerSimPreview.smooth.mark(k||'slider'); if(!k) return;   // typed numbers (data-rn) go on Enter / leaving the box
  const L=lim(k,t.dataset.fx||undefined), v=L?fitUi(+t.value,L):+t.value, d=L?dec(fine(L)):2, o=$('bfx-k-'+k+'-v'), n=root.querySelector(`input[data-rn="${k}"]`);
  if(o) o.textContent=v.toFixed(d)+(t.dataset.unit||''); if(n) n.value=+v.toFixed(d);
  if(!k.startsWith('hs-')&&!SNOWK[k]){ if(k.startsWith('wizard-')) mirror(k,v); M.setParam(k,v); return; }   // the preview follows the drag
  // the host only clamps these (no layer change), so the preview reads the dragged value now instead of after the round trip
  if(k.startsWith('hs-')&&!HS_LAYER_KEYS.includes(k)) M.setParam(k,v,{silent:true,noHistory:true});
  dragV=[k,v]; if(!dragT) dragTick(); }   // hs-* / slot keys: the host gets the first move at once, then a few times a second
function dragTick(){ const [dk,dv]=dragV||[]; dragV=null; if(dk==null){ dragT=0; return; }
  const sk=st.fx.find(x=>SLOT.includes(x)); if(!SNOWK[dk]) put(dk,dv); else if(sk) call('setEffectSlot',{enabled:true,kind:sk,params:{[SNOWK[dk]]:dv}});
  dragT=setTimeout(dragTick,180); }
async function onChange(e){ const t=e.target;
  if(t.dataset.rk||t.dataset.rn){ const k=t.dataset.rk||t.dataset.rn, L=lim(k,t.dataset.fx||undefined); clearTimeout(dragT); dragT=0; dragV=null;
    const raw=String(t.value).trim()===''||isNaN(+t.value)?+valueOf(k,t.dataset.fx||undefined):+t.value;
    const v=L?fitUi(raw,L):raw;
    if(t.dataset.plainPair){ const pk=t.dataset.plainPair, Lp=lim(pk,t.dataset.fx||undefined); await put(pk, Lp?fitUi(raw,Lp):raw); }
    await writeKey(k,v); }
  else if(t.id==='bfx-snow-col') await slotParams({colour:t.value.toUpperCase()});
  else if(t.dataset.col||t.dataset.hex){ if(window.ModMakerSimPreview&&ModMakerSimPreview.smooth) ModMakerSimPreview.smooth.mark('colour');
    let hex=String(t.value||'').trim();
    if(t.dataset.hex){ if(!hex){ if(/^hs-confetti-(mist|dots)-colour$/.test(t.dataset.hex)){ await put(t.dataset.hex,''); dirty(); render(); } return; } if(!/^#?[0-9a-fA-F]{6}$/.test(hex)) return; if(hex[0]!=='#') hex='#'+hex; }
    hex=hex.toUpperCase(); const key=t.dataset.col||t.dataset.hex; await put(key,hex);
    if(key==='hs-marbles-colour'&&marbleKind()==='stock') await put('hs-marbles-colour-kind','solid');
    dirty(); render(); } }

/* ---------------------------------------------------------------- frame: head, nav, splitter, preview options, start from */
function frame(){
  const panel=$('panel'), scroll=$('panel-scroll');
  document.body.classList.add('bfx-on');
  head=document.createElement('div'); head.id='bfx-head'; head.className='bfx-head';
  head.innerHTML=`${startHas()?'<button type="button" class="btn sm" id="bfx-start" aria-haspopup="menu" aria-expanded="false">Start from… ▾</button>':''}<span class="sp"></span>
    <span class="bfx-meter" id="bfx-meter" role="status"></span>${v2On()?'':'<button type="button" class="btn sm ghost" id="bfx-adv-btn" aria-pressed="false" title="Open every Adjust and Advanced section">Advanced</button>'}`;
  panel.insertBefore(head,scroll);
  root=document.createElement('div'); root.id='bfx'; root.className='bfx';
  scroll.insertBefore(root,scroll.firstChild);
  nav=document.createElement('div'); nav.id='bfx-nav'; nav.className='bfx-nav';
  nav.innerHTML='<button type="button" class="btn sm" id="bfx-back">← Back</button><span class="sp"></span><button type="button" class="btn primary" id="bfx-next"></button>';
  panel.insertBefore(nav,$('export-bar'));
  $('bfx-back').addEventListener('click',back); $('bfx-next').addEventListener('click',next);
  const advBtn=$('bfx-adv-btn'); if(advBtn) advBtn.addEventListener('click',()=>{ st.adv=!st.adv; store.set('mm.bfx.adv',st.adv); render(); });
  const startBtn=$('bfx-start'); if(startBtn) startBtn.addEventListener('click',e=>{ e.stopPropagation(); startMenu(); });
  root.addEventListener('click',onClick); root.addEventListener('input',onInput); root.addEventListener('change',onChange);
  root.addEventListener('keydown',e=>{ if(e.key==='Enter'&&e.target.dataset&&e.target.dataset.rn){ e.preventDefault(); e.target.blur(); return; } const h=e.target.closest('.bfx-sh'); if(h&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); h.click(); } });
  splitter(); previewOptions();
  document.addEventListener('keydown',e=>{ if(e.key!=='Escape') return; closeStart(); const p=$('bfx-pvo'); if(p&&!p.hidden){ p.hidden=true; $('bfx-pvo-btn').setAttribute('aria-expanded','false'); } });
  new MutationObserver(()=>{ tab(); if(document.body.classList.contains('bfx-tab')) render(); else parkAll(); }).observe(document.body,{attributes:true,attributeFilter:['data-mod']});
}
function tab(){ document.body.classList.toggle('bfx-tab',(document.body.dataset.mod||'bloodfx')==='bloodfx'); }
function splitter(){
  const main=document.querySelector('.main'), pv=document.querySelector('.main > .card.pv'), pn=$('panel'); if(!main||!pv||!pn) return;
  const sp=document.createElement('div'); sp.id='bfx-split'; sp.className='bfx-split'; sp.setAttribute('role','separator'); sp.setAttribute('aria-orientation','vertical'); sp.setAttribute('aria-label','Resize the builder'); sp.tabIndex=0;
  main.insertBefore(sp,pn);
  const setW=w=>{ w=Math.max(30,Math.min(55,w)); main.style.setProperty('--bfx-w',w+'%'); sp.setAttribute('aria-valuenow',String(Math.round(w))); return w; };
  let w=setW(store.get('mm.bfx.split',40));
  sp.addEventListener('pointerdown',e=>{ e.preventDefault(); sp.setPointerCapture(e.pointerId); sp.classList.add('drag');
    const r=main.getBoundingClientRect();
    const mv=ev=>{ w=setW((r.right-ev.clientX)/r.width*100); };
    const up=()=>{ sp.classList.remove('drag'); sp.removeEventListener('pointermove',mv); sp.removeEventListener('pointerup',up); store.set('mm.bfx.split',Math.round(w)); };
    sp.addEventListener('pointermove',mv); sp.addEventListener('pointerup',up); });
  sp.addEventListener('keydown',e=>{ if(e.key==='ArrowLeft'||e.key==='ArrowRight'){ e.preventDefault(); w=setW(w+(e.key==='ArrowLeft'?2:-2)); store.set('mm.bfx.split',Math.round(w)); } });
  sp.addEventListener('dblclick',()=>{ w=setW(40); store.set('mm.bfx.split',40); });
}
function previewOptions(){
  const tp=document.querySelector('.card.pv > .tp'); if(!tp) return;
  const btn=document.createElement('button'); btn.type='button'; btn.className='rb bfx-pvo-btn'; btn.id='bfx-pvo-btn'; btn.setAttribute('aria-haspopup','dialog'); btn.setAttribute('aria-expanded','false'); btn.title='Preview options'; btn.textContent='⋯';
  tp.appendChild(btn);
  const pop=document.createElement('div'); pop.id='bfx-pvo'; pop.className='pop bfx-pvo'; pop.hidden=true; pop.setAttribute('role','dialog'); pop.setAttribute('aria-label','Preview options');
  pop.innerHTML='<div class="mh">Preview options</div><div class="bfx-pvo-b" id="bfx-pvo-b"></div>';
  document.body.appendChild(pop);
  const b=$('bfx-pvo-b'); ['preview-scene','preview-sky','preview-cam-height','preview-fov','preview-figure','preview-shooter-dist','preview-looplen','preview-gap'].forEach(id=>{ const el=$(id); if(el){ const w=document.createElement('div'); w.className='bfx-pvo-row'; w.appendChild(el); b.appendChild(w); } });
  /* Above the ⋯ button, right edges lined up, and always inside the window. It used to be placed by bottom / right only: on a narrow preview column it
     hung off the left edge of the window (the Sky row was cut off), and on a short one it rose over the stage's Day / Night and distance buttons.
     Now: left is clamped to the window, and the height is the room between those top controls and the button (it scrolls inside) whenever that room
     is at least PVO_MIN px; on a stage shorter than that it may use the whole window height above the button. */
  const PVO_MIN=120, place=()=>{ if(pop.hidden) return; const r=btn.getBoundingClientRect(), m=8, tr=document.querySelector('#preview-stage .ov-tr'), trR=tr&&tr.offsetParent?tr.getBoundingClientRect():null;
    const under=r.top-8-(trR?trR.bottom+m:m), room=under>=PVO_MIN?under:r.top-8-m;
    Object.assign(pop.style,{position:'fixed',top:'auto',right:'auto',left:'0px',bottom:(innerHeight-r.top+8)+'px',maxHeight:Math.max(PVO_MIN,room)+'px',maxWidth:(innerWidth-2*m)+'px',overflow:'auto'});
    pop.style.left=Math.max(m,Math.min(innerWidth-m-pop.offsetWidth,r.right-pop.offsetWidth))+'px'; };
  btn.addEventListener('click',e=>{ e.stopPropagation(); const open=pop.hidden; pop.hidden=!open; btn.setAttribute('aria-expanded',String(open)); place(); });
  window.addEventListener('resize',place);
  document.addEventListener('pointerdown',e=>{ if(!pop.hidden&&!(e.target.closest&&e.target.closest('#bfx-pvo,#bfx-pvo-btn'))){ pop.hidden=true; btn.setAttribute('aria-expanded','false'); } },true);
}
function fxPresetOn(){ return !!(window.MM_FEATURES&&window.MM_FEATURES.fxPresets===true); }
function startRows(){
  const items=[];
  if(F.presets) items.push('<button class="mi" role="menuitem" data-start="presets">My presets</button>');
  if(caps().configShare&&window.MMConfig) items.push('<button class="mi" role="menuitem" data-start="import">Import recipe…</button>');
  return items;
}
function startTiles(){
  const recent=window.MMRecent?slot('recent-designs'):'';
  if(!v2On()) return recent;
  // Lightning and Firework write fx-preset. The host refuses that unless the feature is on.
  // The browser preview turns the same flag on with ?fxPresets=1. Recent designs and Import recipe stay.
  const pics=fxPresetOn()?'<button type="button" class="bfx-tile" data-start="lightning"><span class="bfx-tile-pic"><img src="assets/fx-presets/placeholder-cloud.png" alt=""></span><b>Lightning</b></button><button type="button" class="bfx-tile" data-start="firework"><span class="bfx-tile-pic"><img src="assets/fx-presets/placeholder-shell.png" alt=""></span><b>Firework</b></button>':'';
  if(!pics&&!recent) return '';
  return `<div class="bfx-start-grid">${pics}${recent}</div>`;
}
function startHas(){ return startRows().length>0||!!startTiles(); }
const UP=()=>!!(window.MMUiPreview&&MMUiPreview.on());
function startMenu(){
  let pop=$('bfx-pop-start');
  if(!pop){ pop=document.createElement('div'); pop.id='bfx-pop-start'; pop.className='pop menu bfx-start'; pop.setAttribute('role','menu'); document.body.appendChild(pop);
    pop.addEventListener('click',e=>{ const b=e.target.closest('[data-start]'); if(!b) return; const k=b.dataset.start; if(!(UP()&&/^(lightning|firework)$/.test(k))) closeStart();
      if(k==='presets'){ const x=$('btn-presets'); if(x) x.click(); }
      if(k==='import'&&window.MMConfig) MMConfig.runImport();
      if((k==='lightning'||k==='firework')&&window.MMBuilderV2&&MMBuilderV2.applyCatalog) MMBuilderV2.applyCatalog(k); });
    document.addEventListener('pointerdown',e=>{ if(!pop.hidden&&!(e.target.closest&&e.target.closest('#bfx-pop-start,#bfx-start'))) closeStart(); },true); }
  if(!pop.hidden&&pop.dataset.open==='1'){ closeStart(); return; }
  if(!startHas()){ closeStart(); return; }
  const rd=$('recent-designs'); if(rd&&park&&pop.contains(rd)) park.appendChild(rd);   // only what this menu borrows: the open step keeps its controls
  const items=startRows(), tiles=startTiles();
  pop.innerHTML=`<div class="mh">Start from…</div>${items.join('')}${tiles}`;
  placeAll(pop); if(window.MMRecent&&MMRecent.refresh) try{ MMRecent.refresh(); }catch(e){}
  pop.hidden=false; pop.dataset.open='1'; const go=$('bfx-start'); if(go) go.setAttribute('aria-expanded','true'); if(M.placeBelow&&go) M.placeBelow(pop,go); }
function closeStart(){ const pop=$('bfx-pop-start'); if(!pop) return; pop.hidden=true; pop.dataset.open='0'; const b=$('bfx-start'); if(b) b.setAttribute('aria-expanded','false');
  const rd=$('recent-designs'); if(rd&&park) park.appendChild(rd); }

/* ---------------------------------------------------------------- lifecycle */
function fresh(){ return !hostTypes().length&&!unknownKinds().length&&!crestOn()&&tagOn()&&!shapeTag(); }
function showUnknown(){
  if(!(st.unknown||[]).length) return;
  if(!st.taken.includes('build')) st.taken.push('build');
  st.open='build'; }
function landing(useSaved){ // a design with content opens on Build pack with every step taken; a blank one starts at the name tag
  syncTypes();
  const saved=useSaved&&sess.get('mm.bfx.ui',null);
  if(cardsOn()){
    if(saved&&Array.isArray(saved.taken)){ st.taken=['e1','build']; st.open=saved.open==='build'?'build':'e1'; st.ans=cleanAns(saved.ans); }
    else if(fresh()){ st.taken=['e1']; st.open='e1'; st.ans={}; }
    else {
      st.taken=['e1','build']; st.ans={'tag.show':true}; ['e1','e2'].forEach(k=>{ st.ans[k+'.shift']=true; st.ans[k+'.crest']=true; st.ans[k+'.pick']=true; });
      if(X()) X().landed(st.ans);
      st.open='build'; }
    showUnknown(); return; }
  if(saved&&Array.isArray(saved.taken)){ st.taken=saved.taken.filter(k=>STEPS.includes(k)); st.open=STEPS.includes(saved.open)?saved.open:(saved.open==='tracers'?'build':'tag'); st.ans=cleanAns(saved.ans);
    if(!st.taken.includes(st.open)) st.taken.push(st.open); }
  else if(fresh()){ st.taken=['tag']; st.open='tag'; st.ans={}; }
  else {
    st.taken=STEPS.slice(); st.ans={'tag.show':true}; ['e1','e2'].forEach(k=>{ st.ans[k+'.shift']=true; st.ans[k+'.crest']=true; st.ans[k+'.pick']=true; });
    if(X()) X().landed(st.ans);
    st.open='build'; }
  showUnknown(); }
// the old tracers On / Off answer (1.7.5 and older sessions) is not a Blood FX answer any more: it is dropped, never read
function cleanAns(a){ const o=Object.assign({},a||{}); delete o.tracers; return o; }
function remember(){ sess.set('mm.bfx.ui',{taken:st.taken,open:st.open,ans:st.ans}); }
let pend=0;
function soon(){ clearTimeout(pend); pend=setTimeout(async()=>{
  await refresh(); if(busyN>0){ paintLive(); return; }
  const had=st.fx.slice(), now=hostTypes();
  if(had.includes('glitter')&&!now.includes('glitter')&&now.includes('picture')){
    // a picture upload switches stock glitter off on the host; the user picked both, so both stay
    busy(true); try{ await glitterTo(true); await refresh(); } finally { busy(false); } }
  const before=st.fx.join(','); syncTypes();
  const lost=had.filter(t=>!st.fx.includes(t)&&!st.extra.includes(t));
  if(lost.length&&!st.loading&&knownKind(lost[0])){ const i=had.indexOf(lost[0]); st.lock={step:'e'+(i+1),text:TYPES[lost[0]].label+' is off now. Pick it again or choose another effect.'}; }
  const picShown=!!(root&&root.querySelector('#bfx-picture-missing'));
  const picNeed=st.fx.includes('picture')&&!picFile();
  if(st.fx.join(',')!==before||lost.length||picShown!==picNeed) render(); else paintLive(); },120); }
// The page shows the column only once it is final (columnReady), or says it did not load (columnFailed): app.js.
async function start(){
  if(st.built) return;
  try{ await draw(); }catch(err){ if(M.columnFailed) M.columnFailed(); throw err; }
}
const columnDone=()=>{ if(M.columnReady) M.columnReady(); };
async function draw(){
  if(caps().stepToggles!==true||!M.bridge||typeof M.bridge.getLayerState!=='function'){ window.MM_BUILDER_ON=false; if(window.MMCombo&&MMCombo.sync) MMCombo.sync(); columnDone(); return; }
  await refresh();
  if(window.MMUiPreview) await MMUiPreview.init({st, render, closeStart, writeKey, writeMany, sign:signTo, shapeTag, tagOn});   // UI preview (ui-preview.js), on since 1.9.1
  if(window.MMBuilderX) await MMBuilderX.init({st:()=>st,put,render,dirty,q,cards,adjust,slot,rng,refresh});
  if(window.MMShapeArt) await MMShapeArt.init({rng,writeKey});
  if(window.MMPlain) MMPlain.init({rng, writeMany, lim, esc, slot, CAP, used, marbleColours:()=>marblesMode()+ (marbleKind()==='stock'?'':colourRow('hs-marbles-colour', P()['hs-marbles-mode']==='multi'?'Colour 1':'Colour'))+(P()['hs-marbles-mode']==='multi'?colourRow('hs-marbles-colour2','Colour 2'):'')});
  if(FWT()) FWT().init({put, writeMany, refresh, used, CAP, card:cardApi, offered:()=>!!((LS()||{}).headshot||{}).firework});
  if(window.MMCardLayout) MMCardLayout.mount(cardApi());
  if(window.MMBuilderV2) MMBuilderV2.mount(cardApi());
  if(window.MMTextureLib) await MMTextureLib.init({writeKey, render});
  if(window.MMQuickWins) MMQuickWins.init({writeKey, writeMany, render});   // Blood FX quick wins (bfx-quickwins.js)
  if(window.MMHitMarker) MMHitMarker.init({writeKey, writeMany, render});   // 1.8.2 Hit Marker (hitmarker.js)
  if(window.MMShards) MMShards.init({writeKey, writeMany, rng});   // 1.9.3 Shards (shards.js)
  if(window.MMTagAnchor) MMTagAnchor.init({writeKey, render});   // name tag Height / Opacity / Stick (nametag-anchor.js)
  if(window.MMLibraryPicker) await MMLibraryPicker.init({writeKey, writeMany, render, rng});   // Library: one picker (library-picker.js)
  if(window.MMMarble3d) MMMarble3d.init({writeKey, writeMany, render, sign:signTo, opacity:()=>rng('fx-opacity','marbles','Opacity')});   // 3D marbles (marble-3d.js)
  if(window.MMNametag3d) MMNametag3d.init({writeKey, render});   // 3D name tag (nametag-3d.js)
  if(window.MMBfxFlipbook) MMBfxFlipbook.init({writeKey, render});   // 1.8.9 animated cutouts (bfx-flipbook.js)
  if(window.MMTagFlipbook) MMTagFlipbook.init({writeKey, render});   // animated name tag (tag-flipbook.js)
  prepare(); frame();
  if(window.MMCardLayout) MMCardLayout.mount(cardApi());
  landing(true); st.built=true;
  render();
  if(await clampDesign()){ await refresh(); render(); }
  let style=String(P()['picture-spin-style']||'none');
  M.hook('derived',()=>{ paintLive();
    const s=String(P()['picture-spin-style']||'none'); if(s===style) return; const was=style; style=s;
    if(!st.fx.includes('picture')) return;
    if(was==='none'&&s!=='none'&&!(num(P()['picture-flip'])>0)) setv('picture-flip',90);   // a rotation style starts at the filmed 90°/s coin flip
    setTimeout(render,0); });
  M.hook('edit',()=>soon());   // an upload or a switch the kit sends itself: the layer meter follows the host
  M.hook('undone',async()=>{ await refresh(); syncTypes(); st.lock=null; st.undo=null; render(); });
  const br=M.bridge, prev=br.onParams; br.onParams=p=>{ if(prev) prev(p); soon(); };
  M.hook('designLoaded',info=>{ st.loading=true; st.addonSecond=false; st.grid={}; st.seen=new Set(); st.kept={}; st.v2png=null;
    document.body.dataset.bfxLoading='1';
    setTimeout(async()=>{ await refresh(); st.lock=null; st.undo=null; sess.set('mm.bfx.order',[]);
      landing(false);   // 1.7.6 tracerstab: a loaded design's tracer-* settings stay as loaded and show on the Tracers tab; nothing here answers for them
      st.loading=false; render();
      // Import already has the file's numbers. The studied band must not pull them to its edge
      // (amount 70 became 75, length 90 became 100, drag 1.3 / glow 1.5 / speed 130 became 1.2 / 1.2 / 120).
      if(!(info&&info.imported)&&await clampDesign()){ await refresh(); render(); }
      delete document.body.dataset.bfxLoading; },150); });
  const gotGpu=g=>{ if(g){ st.gpu=g; st.lastBuild=new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}); } if(st.open==='build') render(); };
  M.hook('exportDone',info=>gotGpu(info&&info.gpu));
  M.hook('buildDone',e=>gotGpu(e&&e.pack&&e.pack.gpu));
  // The cards are the last redraw: done before the startup hold is freed, so they never swap in during the fade.
  if(document.body.dataset.ready==='1'){ armCards(); columnDone(); } else afterLoad(()=>{ armCards(); columnDone(); });
}
// The startup loader stays up until this column is drawn (or is off), so the page's older column is never what it fades into.
M.hook('init',()=>{ const free=M.startupHold?M.startupHold():()=>{}; setTimeout(()=>{ Promise.resolve().then(start).then(free,free); },80); });
if(document.body&&document.body.dataset.ready==='1') setTimeout(start,80);
window.MMBuilder={spreadMarks,open,next,back,pickType,pickPreset,removeType,removeUnknown,answer,render,refresh,recipe,recipeText,problems,useClassic,land:landing,tagBody,
  holdingBudget(){ return budgetHold>0; }, seen(t){ return !!(st.seen&&st.seen.has(t)); },
  review(){ syncTypes(); return {fx:st.fx.slice(),extra:st.extra.slice(),unknown:(st.unknown||[]).slice(),rows:unknownRows(),open:st.open}; },
  get state(){ return JSON.parse(JSON.stringify({open:st.open,taken:st.taken,fx:st.fx,extra:st.extra,unknown:st.unknown||[],ans:st.ans,used:used(),cap:CAP(),gpu:st.gpu})); }};
})();
