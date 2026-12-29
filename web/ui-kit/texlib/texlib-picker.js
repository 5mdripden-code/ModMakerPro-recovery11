/* 1.7.6 texture libraries: one simple picker per effect (modmaker/texlib). Drop-in: this file adds a "Texture" row to
   each effect card (card layout, .bfx-cardlayout[data-card]) and to the picked effect in the default builder's
   Primary / Secondary steps (builder-v2, #bfx-s-primary|secondary), one to the Tracers tab (#tr-texlib, tracers-ui.js), and one
   "Texture library" launcher (above the first card, or under builder-v2's Blood splat box: Blood has no card).
   No builder file is edited.
   The stock GTA texture is ALWAYS the default (Jay, Dec 14 2026 4:04 AM): no texlib-<slot> key = stock; Restore stock
   removes the key. A look is opt-in: {category, id, tint ("" = the effect's own colour), opacity 0-100}, written with
   setParam("texlib-<slot>"). Tracers write tracer-style "tex:<id>" (the Tracers tab's own key; stock = "line").
   Tint and opacity are app settings, never baked. The sim draws the chosen picture through MMTexlibSim.paint.
   1.7.6 texmerge (Jay, Dec 17 4:16 AM PT, one library): the earlier texture library (texture-library.js) is imported
   as a category (Shapes; modmaker/texlib/legacy.py) that feeds Flash, Marbles, Confetti and the Firework
   texture. Their entries keep the earlier ids and a pick writes the earlier key (hs-flash-texture, hs-marbles-lib,
   hs-confetti-lib, fw-lib) through MMTextureLib.choose, so saved designs load as that entry and export as before.
   A slot holds one look: picking from one side puts the other back to stock.
   1.8.1 (Jay, Dec 20 2026: no two sets of the same thing): the earlier Bolts & glints, Smoke & haze, Flash & glow and
   Icons groups are not offered any more (their ids map to lib-retired, which the rail never shows: an old project's row
   still names its look, "(retired)", and Restore stock works), and the 55 older built-in looks of the new libraries
   were removed (page.retired): a saved texlib-<slot> naming one reads as Stock.
   1.8.2 multi-texture (Jay, Dec 20 2026; modmaker/texlib/multi.py): Confetti and Marbles mix up to 3 textures in one
   burst. Texture 1 is the card's row above; "+ Add texture" opens this picker for texture 2 / 3 (pseudo-slots
   confetti-2 / confetti-3 / marbles-2 / marbles-3, keys texlib-<card>-2 / -3: a library look or Your PNG). No extra
   key = one texture, exactly as before. The sim lays the burst out as the export does (MIX below: one texture per
   colour layer / gumball copy, the pieces shared evenly) and paints each rule with its texture at frame 0.
   1.8.2 (Jay, Dec 20 2026): virtual slots. Another page module can borrow this picker for a choice that is not a texlib-<slot>
   key: MMTexlib.virtualSlot(id, {cats(list) -> categories, choice() -> {category,id,...}|null, write(value|null), hint}).
   The Tracers tab's Muzzle flash texture (tracers/muzzle-texswap.js, slot "muzzle") is one: Flash looks, tracer-muzzle-texture
   "lib:<id>".
   1.8.2 tracer texture library (Jay, Dec 20 2026: "the textures should have a texture library instead of the style"): the Tracers
   tab's own Texture row (tracer-look.js #tl-tex-row, data-txl-open="tracer") is the one way in; the old second "Tracer texture"
   row (#tr-texlib) is gone. For the tracer the library opens on Tracers, with Stock, Wave (Squiggly) and Your word as built-in
   choices above the grid (data-txl-builtin), and every tracer pick goes through MMTracerLook (pickTexture / pickBuiltin /
   resetTexture), so the Tracers tab, its preview and the export read one value: tracer-style. Fixed: the card rows' signature
   (rowSig) had the same name as the sim's sig(params) below, which won, so every row's signature was "" and a row was never
   drawn again after a pick.
   1.8.3 (Jay, 1.8.2 QA: "each effect should have its own exclusive library"): every effect's picker shows only that
   effect's own categories (EXCLUSIVE below): Flash -> Flash, Smoke -> Smoke, Blood -> Blood, Tracers -> Tracers, ... The
   Hit markers and Glow categories are no longer tabs on the Flash picker (Hit markers has its own picker on the Hit
   Marker card); a look an old design already uses stays reachable (its category shows while it is in use). The legacy
   "Shapes & more" rows stay only on the effects they belong to. With one category the rail is hidden.
   Virtual slots may also bring: builtins() -> [{id,label,sub,url?,on}] + pickBuiltin(id) (built-in choices above the
   grid, like the tracer's Stock / Wave / Your word: Muzzle Stock / Realistic / Cartoon / Chrome, Hit Marker Classic X),
   local {categories, items(cat)} (a list the page already has, not the host's texlib: the Sky elements),
   pick(id) (the pick goes to the page: Sky adds a layer and the picker stays open), addFiles(files) (Your PNG goes to
   the page), stock:false (no generic Stock button), title.
   1.8.3 Bushes (Jay: "i didnt see a texture library or texture swap for bushes"): the Trees & bushes tab's Bush texture row
   (trees/trees-tool.js) borrows this picker as the virtual slot "bushes": the Bushes library only (category "bushes", the live
   R2 bushes manifest; route "veg", modmaker/veg_texswap.py), Stock GTA built in, Your PNG. No other effect lists it: it is
   its own slot, so no card's rail (EXCLUSIVE) and no other virtual slot's cats() takes it. A virtual slot may give tint()
   (a "#RRGGBB" for the grid's faces: the bush colour). */
'use strict';
(function(root){
const C=root.MMTexlibCatalog;
const CARD_SLOT={smoke:'smoke',flash:'flash',sparks:'sparks',glitter:'glitter',marbles:'marbles',confetti:'confetti'};
const SLOT_COLOUR={flash:'colour-flash',smoke:'colour-smoke',sparks:'colour-sparks',glitter:'colour-glitter',
  marbles:'hs-marbles-colour',confetti:'hs-confetti-shade',blood:'',tracer:'tracer-colour'};
const CELL=104, GAP=10, PER=200;
/* 1.8.9 Library (library-picker.js): for an effect that also takes 3D shapes or animations this sheet has tabs at the top; the 2D
   Textures tab is the list below, as one flat list (the effect's own looks and the shapes together, no rail). LP() = null for every
   other effect and whenever the host has it off: nothing in here changes then. */
function LP(slot){ const L=root.MMLibraryPicker; slot=slot||st.slot; return L&&slot&&L.takes(slot)?L:null; }
const OWN_PNG={id:'png',cat:'lib-shapes',label:'Full color PNG',kind:'tintable',png:true};
function sources(slot){ if(!LP(slot)||slot==='tag'&&!VIRT.tag) return null; const list=railCats(slot).concat(legCats(slot)).map(c=>c.id); return [st.cat].concat(list.filter(c=>c!==st.cat)); }
function ref(it){ return it.cat&&it.cat!==st.cat?it.cat+'/'+it.id:it.id; }
const st={slot:'',page:null,loading:null,open:false,cat:'flash',q:'',tags:[],items:[],total:0,pages:1,next:0,busy:false,
  err:'',note:'',thumbs:C?new C.LRU(600):null,want:new Set(),fly:new Set(),bad:new Map(),pk:{},previews:{},sel:null,pending:{}};
function M(){ return root.MM||null; }
function P(){ const m=M(); return (m&&m.S&&m.S.params)||{}; }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function br(){ const m=M(); return (m&&m.bridge)||root.bridge||root.mockBridge||null; }
/* 1.8.8 (the window froze while the library opened): in the app a texlib request carries a reply token. The host answers what it
   has in memory in the call and sends the rest as onTexlibReply (modmaker/texlib/loader.py): {reply, thumbs} for each picture as
   it arrives, then {reply, result}. bridge.texlib still resolves once with the whole answer, so every page file that calls it
   (hitmarker.js, muzzle-texswap.js, trees-tool.js) works as before. Mock and test hosts are passed straight through. */
const TOKEN='t'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)+'-', REPLY_MS=120000;
const waits={}; let tokens=0, replySig=null;
function wireReplies(){ const h=root.MMChannel&&root.MMChannel.bridge, s=h&&h.onTexlibReply; if(!s||typeof s.connect!=='function') return false;
  if(replySig!==s){ s.connect(onReply); replySig=s; } return true; }
function onReply(ev){ const w=ev&&waits[ev.reply]; if(!w) return; w.arm(); if(ev.thumbs) w.take(ev.thumbs); if(ev.result) w.end(ev.result); }
function hostErr(r){ if(typeof root.bridgeErr==='function') return root.bridgeErr(r); const e=new Error(r.error); e.code=r.code||null; e.data=r; return e; }
function askHost(b,raw,op,args,part){ if(b.kind!=='qt'||op==='sync'||!wireReplies()) return raw(op,args||{});
  const id=TOKEN+(++tokens);
  return new Promise((ok,no)=>{ const got={}; let timer=0;
    const drop=()=>{ clearTimeout(timer); delete waits[id]; };
    const w=waits[id]={ take(t){ Object.assign(got,t); if(part) try{ part(t); }catch(e){} },
      end(r){ if(!waits[id]) return; drop(); if(r&&r.thumbs) r=Object.assign({},r,{thumbs:Object.assign(got,r.thumbs)}); if(r&&r.error) no(hostErr(r)); else ok(r); },
      arm(){ clearTimeout(timer); timer=setTimeout(()=>w.end({ok:false,code:'timeout',error:'The texture library did not answer. Try again.'}),REPLY_MS); } };
    w.arm();
    Promise.resolve().then(()=>raw(op,Object.assign({},args,{reply:id}))).then(r=>{ if(!(r&&r.pending===id)){ w.end(r); return; } if(r.thumbs&&waits[id]) w.take(r.thumbs); },e=>{ drop(); no(e); }); }); }
/* The host's bridge.texlib (app.js sets it once, when the host connects) is asked through askHost. Only that first function is
   caught; from then on texlib is an ordinary property, so code that wraps it or puts its own there gets exactly what it set. */
function asyncTexlib(b){ if(!b||!b.kind||b.__txlAsync) return;
  const plain=v=>Object.defineProperty(b,'texlib',{configurable:true,enumerable:true,writable:true,value:v});
  const take=raw=>plain((op,args,part)=>askHost(b,raw,op,args,part));
  Object.defineProperty(b,'__txlAsync',{value:true});
  if(typeof b.texlib==='function') take(b.texlib);
  else Object.defineProperty(b,'texlib',{configurable:true,enumerable:true,get:()=>undefined,set(v){ if(typeof v==='function') take(v); }}); }
function call(op,args,part){ const b=br(); asyncTexlib(b);
  if(!b||typeof b.texlib!=='function') return Promise.resolve({ok:false,code:'no_host',error:'The texture library needs the ModMaker app.'});
  return Promise.resolve().then(()=>part?b.texlib(op,args||{},part):b.texlib(op,args||{})).then(r=>r||{ok:false,error:'No answer from the app.'},
    e=>({ok:false,code:'failed',error:String(e&&e.message||e)})); }
function key(slot){ return 'texlib-'+slot; }
/* 1.8.2: texture 2 / 3 of a mix card is the pseudo-slot <card>-2 / <card>-3 (its key texlib-<card>-2 / -3). */
const MIX_CARDS={confetti:1,marbles:1}, MIX_MAX=3, MIX_EXTRA=[2,3];
function mixOf(slot){ const m=/^(confetti|marbles)-([23])$/.exec(String(slot||'')); return m?{card:m[1],k:+m[2]}:null; }
function baseSlot(slot){ const m=mixOf(slot); return m?m.card:slot; }
function catOf(id){ return st.page&&(st.page.categories||[]).find(c=>c.id===id)||null; }
function slotOf(id){ return st.page&&(st.page.slots||[]).find(s=>s.id===id)||null; }
const VIRT={}; /* 1.8.2 virtual slots (see the header) */
function cats(slot){ if(slot&&VIRT[slot]){ const V=VIRT[slot]; if(V.local) return (V.local.categories||[]).map(c=>Object.assign({local:true,tags:[]},c));
    return st.page?V.cats((st.page.categories||[]).slice()):[]; }
  const b=baseSlot(slot);
  return st.page?(st.page.categories||[]).filter(c=>!slot||(c.legacy?!mixOf(slot)&&(c.slots||[]).indexOf(b)>=0:c.slot===b)):[]; }
/* 1.8.3 exclusive libraries: the categories an effect's own picker offers (its rail). */
const EXCLUSIVE={flash:['flash'],smoke:['smoke'],sparks:['sparks'],glitter:['glitter'],confetti:['confetti'],marbles:['marbles'],
  blood:['blood'],tracer:['tracers'],glow:['glow'],'hit-markers':['hit-markers']};
function railCats(slot){ const list=cats(slot).filter(k=>!k.legacy);
  if(VIRT[slot]||mixOf(slot)) return list;
  const want=EXCLUSIVE[slot]; if(!want) return list;
  const cur=choice(slot);   // an old design's look in another category of this slot stays reachable while it is in use
  return list.filter(k=>want.indexOf(k.id)>=0||(cur&&!cur.legacy&&cur.category===k.id)); }
function legCats(slot){ return VIRT[slot]||mixOf(slot)?[]:cats().filter(k=>k.legacy&&(k.slots||[]).indexOf(slot)>=0); }
/* ---------------------------------------------------------------- the imported earlier library */
function LEG(){ return (st.page&&st.page.legacy)||null; }
function legKey(slot){ const L=LEG(); return L&&L.keys&&L.keys[slot]||null; }
function legChoice(slot){ const k=legKey(slot); if(!k) return null;
  const v=String(P()[k.key]||'').trim().toLowerCase(); if(!v||v===k.stock||v==='classic'||v==='default') return null;
  const cat=(LEG().ids||{})[v]; return cat?{category:cat,id:v,tint:'',opacity:100,legacy:true}:null; }
function TL(){ return root.MMTextureLib||null; }
function removed(c){ const R=st.page&&st.page.retired; const ids=R&&R[c.category]; return !!(ids&&ids.indexOf(String(c.id).toLowerCase())>=0); }
function parse(v){ if(!v) return null; if(typeof v==='string'){ try{ v=JSON.parse(v); }catch(e){ return null; } }
  return v&&typeof v==='object'&&v.id&&!removed(v)?v:null; }   // 1.8.1: a removed built-in look reads as Stock
/* The current look of a slot: null = stock. */
function normStyle(s){ const L=root.MMTracerLookSim; return L&&L.normStyle?L.normStyle(s):s; }   // 1.8.2: "texlib:<id>" etc. = "tex:<id>"
function TRL(){ return root.MMTracerLook||null; }   // the Tracers tab (tracer-look.js): it owns tracer-style
function trInfo(){ const L=TRL(); return L&&L.textureInfo?L.textureInfo():null; }
function choice(slot){
  if(VIRT[slot]){ try{ return VIRT[slot].choice()||null; }catch(e){ return null; } }
  if(slot==='tracer'){ const s=String(normStyle(P()['tracer-style'])||''); return s.indexOf('tex:')===0?{category:'tracers',id:s.slice(4),tint:'',opacity:100}:null; }
  return (slot!=='firework'&&parse(P()[key(slot)]))||legChoice(slot); }
/* ---------------------------------------------------------------- 1.8.2 multi-texture: the model (= texlib.multi) */
function normLook(c){ return c?{category:String(c.category||''),id:String(c.id||'').toLowerCase(),
  tint:/^#[0-9a-f]{6}$/i.test(String(c.tint||''))?String(c.tint).toUpperCase():'',
  opacity:Math.max(0,Math.min(100,Math.round((isFinite(+c.opacity)&&c.opacity!==''&&c.opacity!=null?+c.opacity:100)*10)/10))}:null; }
function sameLook(a,b){ return !!(a&&b&&a.category===b.category&&a.id===b.id&&a.tint===b.tint&&a.opacity===b.opacity); }
/* The 1.8.1 multi-PNG (2-3 Your PNG pictures, bfx_quickwins) already shares its pictures over the same rules: the
   export leaves the mix out on that card (headshot._mix_cards), so the page does too. */
function qwMultiPng(P,card){ P=P||{}; if(String(P['hs-'+card+'-lib']||'classic')!=='png') return false;
  const ks=['hs-'+card+'-png','hs-'+card+'-png2','hs-'+card+'-png3'], first=String(P[ks[0]]||'').trim(); if(!first) return false;
  const got=[first]; ks.slice(1).forEach(k=>{ const v=String(P[k]||'').trim(); if(v&&got.indexOf(v)<0) got.push(v); }); return got.length>1; }
/* [texture 1 (a look, or null = the card's own texture), texture 2, texture 3]; [] for one texture (= texlib.multi.entries). */
function mixEntries(params,card){ if(!MIX_CARDS[card]) return []; const P=params||{};
  if(P['hs-'+card]===false||qwMultiPng(P,card)) return [];
  const mine=c=>c&&c.category===card?normLook(c):null;
  const out=[mine(parse(P[key(card)]))];
  MIX_EXTRA.forEach(k=>{ const c=mine(parse(P[key(card+'-'+k)])); if(c&&!out.some(o=>sameLook(o,c))) out.push(c); });
  return out.length>1?out.slice(0,MIX_MAX):[]; }
/* headshot.split_count: whole shares when the total is whole and at least n (the first take the remainder), else even. */
function splitCount(total,n){ if(total==null||!isFinite(+total)) return Array(n).fill(null); let c=+total;
  if(c===Math.floor(c)&&c>=1){ c=Math.max(c,n); const b=Math.floor(c/n), x=c-b*n; return Array.from({length:n},(_,i)=>b+(i<x?1:0)); }
  return Array(n).fill(Math.round(c/n*1e4)/1e4); }
function shareOut(rows,n,total,field){ const per=splitCount(total,n);
  for(let t=0;t<n;t++){ const mine=rows.filter(r=>r.tex===t); splitCount(per[t],mine.length).forEach((v,i)=>{ mine[i][field]=v; }); }
  return rows; }
/* = texlib.multi.confetti_layout: layer j draws texture j % n; past the colour layers, copies of colour layer j % L. */
function confettiLayout(layers,n,amount){ const L=Math.max(1,layers|0); n=Math.max(1,Math.min(MIX_MAX,n|0));
  const rows=Array.from({length:Math.max(L,n)},(_,j)=>({layer:j%L,tex:j%n,extra:j>=L}));
  return shareOut(rows,n,amount==null?null:amount*L,'amount'); }
/* = texlib.multi.marble_layout: one gumball copy per texture (the 3-colour split's copies take them in turn). */
function marbleLayout(base,n,total){ n=Math.max(1,Math.min(MIX_MAX,n|0));
  const rows=Array.from({length:Math.min(Math.max(base|0,n),3)},(_,j)=>({tex:j%n}));
  return shareOut(rows,n,total,'count'); }
function mixTexName(card,i){ return 'ptfx_sp_tl_'+card+(i?'_'+(i+1):''); }   // = texlib.multi.texture_name
function effectColour(slot){
  const V=VIRT[slot]; if(V&&typeof V.tint==='function'){ let t=''; try{ t=String(V.tint()||''); }catch(e){} if(/^#[0-9a-f]{6}$/i.test(t)) return t; }   // 1.8.3: a page colour (Bushes: the bush colour)
  const k=(V&&V.colourKey)||SLOT_COLOUR[baseSlot(slot)]; const v=k&&P()[k]; return /^#[0-9a-f]{6}$/i.test(String(v||''))?String(v):'#f97316'; }
function tintOf(slot,c){ return (c&&/^#[0-9a-f]{6}$/i.test(c.tint||''))?c.tint:effectColour(slot); }
function legWrite(slot,id){ const k=legKey(slot); if(!k) return Promise.resolve();
  const T=TL(); if(T&&T.choose) return Promise.resolve(T.choose(slot,id)).catch(()=>{});
  const m=M(); if(m&&m.setParam){ m.setParam(k.key,id,{final:true}); if(k.png&&id!=='png') m.setParam(k.png,'',{final:true}); }
  return Promise.resolve(); }
function write(slot,value){
  const m=M(); if(!m||!m.setParam) return;
  if(VIRT[slot]){ const w=VIRT[slot].write(value||null); rows(); if(m.pokeDerived) m.pokeDerived();
    if(w&&typeof w.then==='function') w.then(()=>{ rows(); draw(); },()=>{ rows(); draw(); });   // 1.8.3: an async write (Hit Marker) redraws when done
    return; }
  const lk=legKey(slot);
  if(lk){ // one look per slot: the earlier key and texlib-<slot> never both hold a look
    if(value&&value.legacy){ if(slot!=='firework'&&P()[key(slot)]) m.setParam(key(slot),'',{final:true});
      if(value.id==='png') delete st.previews[value.category+'/png'];
      legWrite(slot,value.id).then(()=>{ rows(); draw(); }); rows(); if(m.pokeDerived) m.pokeDerived(); return; }
    if(legChoice(slot)) legWrite(slot,lk.stock).then(()=>{ rows(); draw(); });
    if(slot==='firework'){ rows(); return; } }
  if(slot==='tracer'){
    const L=TRL();   /* 1.8.2: the Tracers tab applies the pick (its colour, smoke and sliders rules); without it, the bare value */
    if(value){ if(L&&L.pickTexture) L.pickTexture(value.id); else { if(P()['tracer-master']==='off') m.setParam('tracer-master',null,{final:true}); m.setParam('tracer-style','tex:'+value.id,{final:true}); } }
    else if(L&&L.resetTexture) L.resetTexture();
    else m.setParam('tracer-style','line',{final:true});
  } else m.setParam(key(slot), value||'', {final:true});
  rows(); if(m.pokeDerived) m.pokeDerived(); }
/* ---------------------------------------------------------------- data */
/* 1.8.4 (Jay: "wheres the new confettis"): the host checks the server library in the background (app start, then when
   the cache is older than 5 minutes: the picker opening or a list). When looks changed it sends onTexlibSynced; the
   page list, counts and an open grid are drawn again with no restart and no cache wipe. */
let syncHooked=null;
function hookSync(){ const b=br(); if(!b||syncHooked===b) return; syncHooked=b; const prev=b.onTexlibSynced;
  b.onTexlibSynced=function(ev){ try{ if(typeof prev==='function'&&prev!==b.onTexlibSynced) prev.apply(this,arguments); }catch(e){} onSynced(ev); }; }
function onSynced(ev){ if(!ev||!(ev.changed||[]).length) return Promise.resolve();
  return loadPage(true).then(()=>{ rows(); if(st.open){ draw(); const V=VIRT[st.slot]; if(!(V&&V.local)) return loadList(true); } }); }
function askSync(force){ hookSync(); return call('sync',force?{force:true}:{}); }
function loadPage(force){ /* page also carries legacy: {keys, ids, slots} */ hookSync(); if(st.page&&!force) return Promise.resolve(st.page);
  if(st.loading&&!force) return st.loading;
  st.loading=call('page').then(r=>{ st.loading=null; if(r&&r.ok){ st.page=r; } else st.err=(r&&r.error)||''; return st.page; });
  return st.loading; }
/* One list request at a time per view: a reset (new category, search or tags) starts a new view and answers for
   an older one are dropped; "more" waits for the first page and never asks for a page twice. */
function loadList(reset,more){
  if(reset){ st.view=(st.view|0)+1; st.items=[]; st.next=0; st.total=0; st.pages=1; st.busy=false; st.src=sources(st.slot); st.si=0;
    if(st.src&&st.src.indexOf(OWN_PNG.cat)>=0&&(!C||C.filter([OWN_PNG],st.q,[]).length)) st.items=[OWN_PNG];
    st.want.clear(); st.fly=new Set(); st.bad.clear(); }
  const V=VIRT[st.slot];
  if(reset&&V&&V.local&&C){ let all=[]; try{ all=V.local.items(st.cat)||[]; }catch(e){ all=[]; }   // 1.8.3: a page list (Sky)
    const r=C.query(all,st.q,st.tags,0,500); all.forEach(i=>{ if(i.url) st.thumbs.set(st.cat+'/'+i.id,i.url); });
    st.items=r.items; st.total=r.total; st.pages=1; st.next=1; drawGrid(); return Promise.resolve(); }
  if(!reset&&!more&&(st.busy||st.next===0||st.next>=st.pages)) return Promise.resolve();
  const cat=st.src?st.src[st.si]:st.cat, view=st.view, page=st.next; st.busy=true;
  return call('list',{category:cat,slot:st.slot,q:st.q,tags:st.tags,page,perPage:PER}).then(r=>{
    if(view!==st.view) return; st.busy=false;
    if(!r||!r.ok){ st.err=(r&&r.error)||'The looks could not be listed.'; draw(); return; }
    const got=st.src&&cat!==st.cat?(r.items||[]).map(i=>Object.assign({},i,{cat})):r.items||[];
    const have=new Set(st.items.map(ref));
    st.items=st.items.concat(got.filter(i=>!have.has(ref(i)))); st.total=r.total|0; st.pages=r.pages|0; st.next=page+1; drawGrid();
    if(st.src&&view===st.view&&!st.busy&&st.next>=st.pages&&st.si<st.src.length-1){ st.si++; st.next=0; st.pages=1; return loadList(false,true); } }); }
/* 1.8.8: pictures arrive one by one (app) or together. st.fly: asked for in this view and not answered yet, never asked twice.
   st.bad: could not be had; asked again after BAD_MS or when the grid is opened, switched or searched, not on every redraw. The
   host drops what an older view asked for and had not started ("skipped"). */
let thumbTimer=0; const BAD_MS=20000;
function askThumbs(){ clearTimeout(thumbTimer); thumbTimer=setTimeout(()=>{
  const wanted=[...st.want]; st.want.clear(); const lists={}; wanted.forEach(r=>{ const c=st.src?r.indexOf('/'):-1; (lists[c>0?r.slice(0,c):st.cat]=lists[c>0?r.slice(0,c):st.cat]||[]).push(c>0?r.slice(c+1):r); });
  Object.keys(lists).forEach(cat=>askThumbsOf(cat,lists[cat])); },40); }
function askThumbsOf(cat,all){ const main=st.cat, fly=st.fly, b=br(), rid=id=>cat===main?id:cat+'/'+id, named=t=>cat===main?t:Object.keys(t||{}).reduce((o,k)=>{ o[rid(k)]=t[k]; return o; },{});
  while(all.length){ const ids=all.splice(0,60); ids.forEach(id=>fly.add(rid(id)));
    const take=t=>{ Object.keys(t||{}).forEach(id=>st.thumbs.set(cat+'/'+id,t[id])); };
    const args={category:cat,ids}; if(b&&b.kind==='qt') args.view=TOKEN+(st.view|0);
    call('thumbs',args,t=>{ take(t); if(main===st.cat) fillCells(named(t)); }).then(r=>{ ids.forEach(id=>fly.delete(rid(id))); if(!r||!r.ok) return;
      take(r.thumbs); if(fly===st.fly) (r.failed||[]).forEach(id=>st.bad.set(rid(id),Date.now())); if(main===st.cat) drawGrid(); }); } }
/* A picture that arrives goes into its cell: the grid is not built again under the pointer for each one. */
function fillCells(t){ if(typeof document==='undefined') return; const g=document.querySelector('[data-txl-grid]'); if(!g) return;
  const tint=tintOf(slotNow(),choice(slotNow()));
  g.querySelectorAll('.txl-cell').forEach(c=>{ const id=c.getAttribute('data-txl-pick'); if(!t[id]) return; const f=c.querySelector('.txl-face.empty'), it=st.items.find(i=>ref(i)===id); if(!f||!it) return;
    const n=document.createElement('div'); n.innerHTML=face(t[id],it.kind,tint); f.className=n.firstChild.className; f.innerHTML=n.firstChild.innerHTML; }); }
function preview(cat,id,slot){ const k=cat+'/'+id;
  const V=VIRT[slot||st.slot]; if(V&&V.local){ let it=null; try{ it=(V.local.items(cat)||[]).find(i=>i.id===id)||null; }catch(e){}
    return Promise.resolve(it?{url:it.url,kind:it.kind||'fixed',label:it.label,ok:true}:null); }
  if(id==='png'&&catOf(cat)&&catOf(cat).legacy){ const T=TL(), u=T&&T.pngUrl?T.pngUrl(slot||slotNow()):'';
    if(u){ const pv={url:u,kind:'fixed',label:'Your PNG',ok:true,legacy:true}; st.previews[k]=pv; return Promise.resolve(pv); } }
  if(st.previews[k]) return Promise.resolve(st.previews[k]);
  if(st.pending[k]) return st.pending[k];
  st.pending[k]=call('preview',{category:cat,id}).then(r=>{ delete st.pending[k]; if(r&&r.ok){ st.previews[k]=r; return r; } return null; });
  return st.pending[k]; }
/* ---------------------------------------------------------------- faces */
function face(url,kind,tint,big){ const cls='txl-face'+(big?' big':'');
  if(!url) return `<span class="${cls} empty"></span>`;
  if(kind==='fixed') return `<span class="${cls}"><img src="${url}" alt=""></span>`;
  return `<span class="${cls}"><i style="background-color:${tint};-webkit-mask-image:url('${url}');mask-image:url('${url}');background-image:url('${url}')"></i></span>`; }
function stockFace(){ return '<span class="txl-face stock"><b>GTA</b></span>'; }
/* ---------------------------------------------------------------- rows on the cards */
function rowSig(slot){ const L=LP(slot); if(L&&L.current(slot)) return L.sigOf(slot); const c=choice(slot); const prev=c&&st.previews[c.category+'/'+c.id];
  return c?[c.category,c.id,c.tint||'',c.opacity,prev?1:0,tintOf(slot,c)].join('|'):'stock'; }
function rowHtml(slot,label,embed){ const L=LP(slot); if(L&&L.current(slot)) return L.row(slot); if(L&&!UP()) label='Library'; const c=choice(slot); const prev=c&&st.previews[c.category+'/'+c.id];
  const name=c?((prev&&prev.label)||c.id):'Stock';
  return `<div class="txl-row" data-txl-row="${slot}"${embed?' data-txl-embed="1"':''} data-txl-sig="${esc(rowSig(slot))}"><span class="txl-row-lab">${esc(label||'Texture')}</span>`+
    `<button type="button" class="txl-row-btn" data-txl-open="${slot}" aria-haspopup="dialog">${c?face(prev&&prev.url,prev&&prev.kind,tintOf(slot,c)):stockFace()}`+
    `<b>${esc(name)}</b>${c?'':'<small>default</small>'}<em>Change</em></button></div>`; }
const LAUNCH='<div class="txl-launch"><span>Blood texture library</span><small>Splats, sprays and mist, or your own PNG</small><button type="button" class="txl-row-btn sm" data-txl-open="blood">Open</button></div>';
/* One row in a host box for a slot (null slot = remove it). Rebuilt only when its signature changes. */
function place(host,slot,where,label){ const row=host.querySelector(':scope > .txl-row');
  // texmerge: a row the builder drew in place of the earlier Shape picker (MMTextureLib.html) is this slot's row
  const emb=slot&&host.querySelector('.txl-row[data-txl-embed][data-txl-row="'+slot+'"]');
  if(emb){ if(row&&row!==emb) row.remove(); return; }
  if(!slot){ if(row) row.remove(); return; }
  if(row){ if(row.getAttribute('data-txl-row')!==slot||row.getAttribute('data-txl-sig')!==rowSig(slot)) row.outerHTML=rowHtml(slot,label); return; }
  where(rowHtml(slot,label)); }
/* 1.8.2: the "Texture 2 / 3" rows and "+ Add texture" under a mix card's texture row. */
function mixSig(card){ const P0=P(); return [qwMultiPng(P0,card)?'qw':'']
  .concat(MIX_EXTRA.map(k=>{ const s=card+'-'+k, c=choice(s); const pv=c&&st.previews[c.category+'/'+c.id]; return c?[c.id,c.tint||'',c.opacity,pv?1:0,tintOf(s,c)].join(','):'-'; })).join('|'); }
function mixHtml(card){
  const P0=P(), sig=mixSig(card);
  if(qwMultiPng(P0,card)) return `<div class="txl-mix" data-txl-mix="${card}" data-txl-sig="${esc(sig)}"><small class="txl-mix-note">Your PNG pictures already mix on this card (up to 3).</small></div>`;
  const set=MIX_EXTRA.filter(k=>choice(card+'-'+k));
  const rowsH=set.map(k=>{ const s=card+'-'+k, c=choice(s), pv=st.previews[c.category+'/'+c.id];
    return `<div class="txl-row txl-mix-row" data-txl-mixrow="${s}"><span class="txl-row-lab">Texture ${k}</span>`+
      `<button type="button" class="txl-row-btn" data-txl-open="${s}" aria-haspopup="dialog">${face(pv&&pv.url,pv&&pv.kind,tintOf(s,c))}<b>${esc((pv&&pv.label)||c.id)}</b><em>Change</em></button>`+
      `<button type="button" class="txl-mix-x" data-txl-mixrm="${s}" aria-label="Remove texture ${k}" title="Remove texture ${k}">&times;</button></div>`; }).join('');
  const full=1+set.length>=MIX_MAX;
  const add=full?`<small class="txl-mix-note" data-txl-mixfull="1">${MIX_MAX} textures mixed (the most).</small>`:
    `<button type="button" class="txl-mix-add" data-txl-mixadd="${card}">+ Add texture<small>mix up to ${MIX_MAX} in one burst</small></button>`;
  return `<div class="txl-mix" data-txl-mix="${card}" data-txl-sig="${esc(sig)}">${rowsH}${add}</div>`; }
function placeMix(){ if(typeof document==='undefined') return;
  document.querySelectorAll('.txl-mix').forEach(b=>{ const prev=b.previousElementSibling;
    if(!prev||prev.getAttribute('data-txl-row')!==b.getAttribute('data-txl-mix')) b.remove(); });
  document.querySelectorAll('.txl-row[data-txl-row]').forEach(r=>{ const card=r.getAttribute('data-txl-row'); if(!MIX_CARDS[card]) return;
    if(LP(card)&&LP(card).away(card)){ const x=r.nextElementSibling; if(x&&x.classList.contains('txl-mix')) x.remove(); return; }
    const nx=r.nextElementSibling, have=nx&&nx.classList&&nx.classList.contains('txl-mix')?nx:null;
    if(have&&have.getAttribute('data-txl-sig')===mixSig(card)) return;
    if(have) have.outerHTML=mixHtml(card); else r.insertAdjacentHTML('afterend',mixHtml(card)); });
  Object.keys(MIX_CARDS).forEach(card=>MIX_EXTRA.forEach(k=>{ const c=choice(card+'-'+k); if(!c) return; const pk=c.category+'/'+c.id;
    if(st.previews[pk]||st.pending[pk]) return; preview(c.category,c.id).then(p=>{ if(p) placeMix(); }); })); }
/* The next free texture slot of a card (texture 2, then 3), or '' at the cap. */
function mixNext(card){ const k=MIX_EXTRA.find(x=>!choice(card+'-'+x)); return k?card+'-'+k:''; }
/* Remove texture k; texture 3 moves up to 2 so the list has no gap. */
function mixRemove(slot){ const m=mixOf(slot), mm=M(); if(!m||!mm||!mm.setParam) return;
  if(m.k===2&&choice(m.card+'-3')){ mm.setParam(key(m.card+'-2'),choice(m.card+'-3'),{final:true}); mm.setParam(key(m.card+'-3'),'',{final:true}); }
  else mm.setParam(key(slot),'',{final:true});
  rows(); if(mm.pokeDerived) mm.pokeDerived(); }
/* The row the builders draw where the earlier Shape picker was (texture-library.js html(card)). */
function embedRow(slot){ if(!st.page&&!st.loading) loadPage().then(rows); return rowHtml(slot,'Texture',true); }
function rows(){ if(typeof document==='undefined') return;
  const L=st.open&&LP(); if(L&&L.own(st.slot,L.tabOf(st.slot))&&L.sig(st.slot,L.tabOf(st.slot))!==st.libSig) draw();
  document.querySelectorAll('.txl-row[data-txl-embed]').forEach(r=>{ const s=r.getAttribute('data-txl-row');
    if(r.getAttribute('data-txl-sig')!==rowSig(s)) r.outerHTML=rowHtml(s,'Texture',true); });
  // the cards layout: one card per effect
  document.querySelectorAll('.bfx-cardlayout[data-card]').forEach(card=>{
    const slot=CARD_SLOT[card.getAttribute('data-card')]; if(!slot) return;
    const core=card.querySelector(':scope > [data-core-block]'); if(!core) return;
    place(card,slot,h=>core.insertAdjacentHTML('afterend',h)); });
  // the default builder (builder-v2): the Primary and Secondary steps carry the picked effect's row
  ['primary','secondary'].forEach(step=>{
    const sb=document.querySelector('#bfx-s-'+step+' > .bfx-sb'); if(!sb) return;
    const on=sb.querySelector(':scope > .bfx-cards [data-v2-'+step+'].on'); const pick=on?CARD_SLOT[on.getAttribute('data-v2-'+step)]:null;
    const cardsBox=sb.querySelector(':scope > .bfx-cards');
    place(sb,pick||null,h=>cardsBox?cardsBox.insertAdjacentHTML('afterend',h):sb.insertAdjacentHTML('afterbegin',h)); });
  // 1.8.2: no row of its own for the tracer: the Tracers tab's Texture row (tracer-look.js) opens the library
  const first=[...document.querySelectorAll('.bfx-cardlayout[data-card]')].find(c=>!c.closest('[data-layout="v2"]'));      // the Shards card is one inside builder-v2
  if(first&&!(first.previousElementSibling&&first.previousElementSibling.classList.contains('txl-launch')))
    first.insertAdjacentHTML('beforebegin',LAUNCH);
  // builder-v2: under its Blood splat box (Blood has no step of its own)
  const splat=!first&&document.querySelector('[data-layout="v2"] > [data-v2-splat]');
  if(splat&&!(splat.nextElementSibling&&splat.nextElementSibling.classList.contains('txl-launch')))
    splat.insertAdjacentHTML('afterend',LAUNCH);
  ['flash','smoke','sparks','glitter','marbles','confetti','blood','tracer','firework'].concat(Object.keys(VIRT)).forEach(s=>{ const c=choice(s); if(!c) return;
    const k=c.category+'/'+c.id;
    if(st.previews[k]||st.pending[k]) return;
    preview(c.category,c.id,s).then(p=>{ if(p&&st.previews[k]) rows(); }); });
  placeMix(); }
/* ---------------------------------------------------------------- the picker */
const UP=()=>!!(root.MMUiPreview&&root.MMUiPreview.on());   // UI preview: beside the live preview, not over it
function open(slot,cat){ if(slot==='tracer'&&!cat) cat='tracers';   // 1.8.2: the tracer always opens on Tracers
  askSync();   // 1.8.4: a stale server library is checked in the background (the host keeps it to once per 5 minutes)
  const V=VIRT[slot]; (V&&V.local?Promise.resolve(st.page):loadPage()).then(()=>{
  const list=railCats(slot).concat(legCats(slot)); const cur=choice(slot); st.slot=slot;
  const inRail=id=>list.some(k=>k.id===id);
  if(cat&&!inRail(cat)&&list.length) cat=null;   // 1.8.3: never a category of another effect
  st.cat=cat||(cur&&inRail(cur.category)&&cur.category)||(list[0]&&list[0].id)||'flash';   // a retired look is in no rail category
  st.q=''; st.tags=[]; st.err=''; st.note=''; st.open=true;
  st.sel=cur&&cur.category===st.cat?cur.id:null; const L=LP();
  if(L){ st.cat=(EXCLUSIVE[slot]||[st.cat])[0]; draw(); const t=document.querySelector('#txl-modal [role="tab"][aria-selected="true"]'); if(t) t.focus(); if(L.own(slot,L.tabOf(slot))){ st.items=[]; return; } }
  else draw();
  loadList(true); }); }
function close(){ const back=st.open&&LP()?st.slot:''; st.open=false; const el=document.getElementById('txl-modal'); if(el) el.remove(); document.documentElement.classList.remove('txl-open'); rows();
  if(back){ const b=document.querySelector('[data-txl-open="'+back+'"]'); if(b) b.focus(); } }
function catOf2(id){ const V=VIRT[st.slot]; return V&&V.local?cats(st.slot).find(c=>c.id===id)||null:catOf(id); }
function slotNow(){ if(VIRT[st.slot]) return st.slot; const c=catOf(st.cat); if(!c) return st.slot||'flash';
  if(c.legacy){ const ss=c.slots||[]; return ss.indexOf(st.slot)>=0?st.slot:(ss[0]||'flash'); }
  if(mixOf(st.slot)&&baseSlot(st.slot)===c.slot) return st.slot;   // 1.8.2: texture 2 / 3 of the card
  return c.slot; }
const SLOT_LABEL={flash:'Flash',marbles:'Marbles',confetti:'Confetti',firework:'Firework texture'};
function draw(){ if(!st.open||typeof document==='undefined') return;
  let el=document.getElementById('txl-modal');
  if(!el){ el=document.createElement('div'); el.id='txl-modal'; el.className='txl-scrim'; el.setAttribute('role','dialog'); el.setAttribute('aria-modal',String(!UP())); el.setAttribute('aria-label','Texture library');
    document.body.appendChild(el); document.documentElement.classList.add('txl-open'); }
  if(UP()) MMUiPreview.dock();
  const lib=LP(), tab=lib?lib.tabOf(st.slot):'', back=lib||UP()?held(el):null;
  if(lib&&lib.own(st.slot,tab)){ drawLib(el,lib,tab); back(); return; }
  const gone=!!(lib&&lib.away(st.slot));   // the effect draws a 3D shape or an animation now: no flat texture is marked as in use
  const slot=slotNow(), c=catOf2(st.cat)||{label:st.cat,tags:[]}, cur=gone?null:choice(slot), tracer=slot==='tracer', soon=!!c.comingSoon&&!tracer&&!lib;
  const V=VIRT[slot]||null;
  const ti=tracer?trInfo():null, nonStock=tracer?(ti?ti.kind!=='stock':!!cur):!!cur;
  const railBtn=k=>{ const on=k.id===st.cat, has=(choice(k.legacy||VIRT[slot]?slot:k.slot)||{}).category===k.id;
    return `<button type="button" class="txl-rail-i${on?' on':''}" data-txl-cat="${k.id}">${esc(k.label)}${has?'<i class="txl-dot" title="In use"></i>':''}${k.comingSoon?'<small>soon</small>':''}</button>`; };
  const legs=legCats(slot);
  const mx=mixOf(slot), own=railCats(slot);
  const rail=own.map(railBtn).join('')+(legs.length?`<div class="txl-rail-h" data-txl-railh="1">Shapes &amp; more<small>for ${esc(SLOT_LABEL[slot]||slot)}</small></div>`+legs.map(railBtn).join(''):'');
  const oneCat=!!lib||own.length+legs.length<=1;   // 1.8.3: one category = no rail
  const tags=(lib?[]:c.tags||[]).filter(t=>!UP()||!/^[a-z]{1,3}\d+$/i.test(t)).map(t=>`<button type="button" class="txl-tag${st.tags.indexOf(t)>=0?' on':''}" data-txl-tag="${esc(t)}">${esc(t)}</button>`).join('');
  const forWhat=V&&V.title?V.title:mx?`${SLOT_LABEL[mx.card]} texture ${mx.k}`:c.legacy?(SLOT_LABEL[slot]||slot):c.label;
  const lead=V&&V.lead?esc(V.lead):`Pick a look for <b>${esc(forWhat)}</b>. White art is tinted by the app; the stock GTA texture is the default.`;
  /* 1.8.4 B4: a redraw of the sheet (a pick, the tint, the opacity slider, a note) builds a new grid; it keeps the list's scroll
     position (same category and search), so the grid does not jump back to the top under the cell just picked. */
  const og=el.querySelector('[data-txl-grid]'), gv=[st.slot,st.cat,st.q,st.tags.join(',')].join('|'), keepTop=og&&st.gridView===gv?og.scrollTop:0;
  st.gridView=gv;
  el.innerHTML=`<div class="txl-card" data-txl-slot="${esc(slot)}"><div class="txl-head"><div><h2>${esc(lib?'Library':V&&V.title?V.title+' library':'Texture library')}</h2><p>${lib?libLead(lib):lead}</p></div>`+
    `<button type="button" class="txl-x" data-txl-close="1" aria-label="Close">&times;</button></div>`+(lib?lib.tabsHtml(st.slot,tab):'')+
    `<div class="txl-body${oneCat?' one':''}"${lib?' id="lp-panel" role="tabpanel" aria-labelledby="lp-tab-2d"':''}>${oneCat?'':`<nav class="txl-rail" aria-label="Categories">${rail}</nav>`}<section class="txl-main">`+
    (soon?`<div class="txl-soon"><b>${esc(c.label)}: coming soon</b><span>New looks for this effect are on the way. Your effect uses the stock GTA texture.</span></div>`:
    (tracer?trBuiltins(ti):V&&V.builtins?vBuiltins(V):'')+
    `<div class="txl-tools">${mx||tracer||(V&&(V.builtins||V.stock===false))?'':`<button type="button" class="txl-stock${cur||gone?'':' on'}" data-txl-stock="1">${stockFace()}<span><b>Stock</b><small>GTA texture, default</small></span></button>`}`+
    `<input class="txl-q" type="search" placeholder="Search ${esc(lib?'textures':c.label.toLowerCase())}" value="${esc(st.q)}" data-txl-q="1" aria-label="Search looks">`+
    (c.legacy?'':`<label class="txl-add" data-txl-drop="1"><input type="file" accept="image/png" data-txl-file="1"${V&&V.addFiles&&!V.one?' multiple':''} hidden><b>Your PNG</b><small>${V&&V.addFiles&&!V.one?'drop or choose, several at once':'drop or choose'}</small></label>`)+`</div>`+
    (tags?`<div class="txl-tags">${tags}</div>`:'')+`<div class="txl-grid" data-txl-grid="1"><div class="txl-pad"></div><div class="txl-cells"></div><div class="txl-pad2"></div></div>`)+
    `${st.err?`<div class="txl-err" role="alert"><span data-txl-errtext="1">${esc(st.err)}</span><button type="button" class="txl-copy" data-txl-copy="1">Copy</button></div>`:''}`+
    `${st.note?`<div class="txl-note">${esc(st.note)}</div>`:''}</section>${gone?away2d(lib):detail(slot,cur)}</div>`+
    `<div class="txl-foot">${V&&V.stock===false?'<span></span>':`<button type="button" class="txl-alt" data-txl-restore="1"${nonStock?'':' disabled'}>${mx?`Remove texture ${mx.k}`:V&&V.stockLabel?'Restore '+esc(V.stockLabel):'Restore stock'}</button>`}<button type="button" class="txl-go" data-txl-close="1">Done</button></div></div>`;
  if(keepTop){ const ng=el.querySelector('[data-txl-grid]'); if(ng){ drawGrid(keepTop); ng.scrollTop=keepTop; } }
  drawGrid(); if(!gone) drawBig(); if(back) back(); }
/* 1.8.2: the tracer's built-in looks, above the library grid. Stock = tracer-style null / line (the GTA tracer line); Wave and Your
   word are the built-in pictures; a texture the app has from elsewhere (not in the library) is listed after them. */
const TR_BUILTIN=[['stock','Stock','GTA tracer line'],['wave','Wave (Squiggly)','Built-in'],['word','Your word','Type a word']];
function trBuiltins(ti){ const k=ti?ti.kind:(choice('tracer')?'library':'stock'), L=TRL();
  const extra=(L&&L.textures?L.textures():[]).filter(t=>!t.library&&!t.mine);
  const btn=(val,label,sub,face,on)=>`<button type="button" class="txl-bi${on?' on':''}" data-txl-builtin="${esc(val)}" role="radio" aria-checked="${on}" title="${esc(label)}">${face}<span><b>${esc(label)}</b><small>${esc(sub)}</small></span></button>`;
  return `<div class="txl-builtins" role="radiogroup" aria-label="Built-in tracer looks"><span class="txl-bi-h">Built in</span>`+
    TR_BUILTIN.map(([id,label,sub])=>btn(id,label,sub,id==='stock'?stockFace():`<span class="txl-face txl-bi-${id}"><i></i>${id==='word'?'<b>Aa</b>':''}</span>`,k===id)).join('')+
    extra.map(t=>btn(t.style,t.name,'Texture',`<span class="txl-face"><i style="background-color:#fff;-webkit-mask-image:url('${t.src||''}');mask-image:url('${t.src||''}')"></i></span>`,!!ti&&ti.style===t.style)).join('')+`</div>`; }
/* 1.8.3: a virtual slot's own built-in choices (Muzzle: Stock / Realistic / Cartoon / Chrome; Hit Marker: Classic X) */
function vBuiltins(V){ let list=[]; try{ list=V.builtins()||[]; }catch(e){ list=[]; }
  if(!list.length) return '';
  const btn=b=>{ const on=!!b.on, face=b.faceHtml?b.faceHtml:b.stock?stockFace():b.url?`<span class="txl-face"><i style="background-color:#fff;-webkit-mask-image:url('${esc(b.url)}');mask-image:url('${esc(b.url)}')"></i></span>`:`<span class="txl-face txl-bi-${esc(b.id)}"><i></i></span>`;
    return `<button type="button" class="txl-bi${on?' on':''}" data-txl-vbuiltin="${esc(b.id)}" role="radio" aria-checked="${on}" title="${esc(b.label)}">${face}<span><b>${esc(b.label)}</b><small>${esc(b.sub||'')}</small></span></button>`; };
  return `<div class="txl-builtins" role="radiogroup" aria-label="Built-in looks"><span class="txl-bi-h">Built in</span>${list.map(btn).join('')}</div>`; }
function detail(slot,cur){
  const mine=cur&&cur.category===st.cat; const prev=cur&&st.previews[cur.category+'/'+cur.id];
  const tracer=slot==='tracer', virt=VIRT[slot];
  const tint=tintOf(slot,cur), own=!cur||!cur.tint, op=cur?Math.round(+cur.opacity||0):100;
  const item=mine&&st.items.find(i=>i.id===cur.id);
  const ti=tracer&&!cur?trInfo():null, L=TRL();   // 1.8.2: Stock / Wave / Your word on the tracer: the Tracers tab's own name and face
  if(virt&&virt.local) return `<aside class="txl-side"><div class="txl-big" data-txl-big="1"><span class="txl-face big empty"></span></div><div class="txl-name"><b>${esc(virt.sideTitle||'Add to your sky')}</b><small>${esc(virt.sideSub||'')}</small></div><p class="txl-hint">${esc(virt.hint||'')}</p></aside>`;
  const vn=!cur&&virt&&virt.none?virt.none():null;   // 1.8.3: a virtual slot's own name for "no library look" (Muzzle: Realistic; Hit Marker: Classic X)
  return `<aside class="txl-side"><div class="txl-big" data-txl-big="1">${cur?'':ti&&L&&L.faceHtml?L.faceHtml(ti):vn&&vn.url?face(vn.url,vn.kind||'tintable','#ffffff',true):stockFace()}</div>`+
    `<div class="txl-name"><b>${esc(cur?((prev&&prev.label)||cur.id):ti?ti.name:vn?vn.name:(mixOf(slot)?'No texture yet':'Stock GTA texture'))}</b><small>${esc(cur?(prev&&prev.kind==='fixed'?'Fixed colour (metal)':'Tinted by the app'):ti?ti.sub:vn?vn.sub||'':(mixOf(slot)?'Pick a look or drop your own PNG':'In use until you pick a look'))}</small></div>`+
    (virt?`<p class="txl-hint">${esc(virt.hint||'')}</p>`:tracer?`<p class="txl-hint">Colour, glow and thickness for tracers are on the Tracers tab.</p>`:
    cur&&cur.legacy?`<p class="txl-hint" data-txl-leghint="1">${prev&&prev.kind==='fixed'?'A stock GTA picture, drawn as it is.':'Tinted with this effect\'s colour on its card.'}</p>`:
    `<div class="txl-ctl"><span>Tint</span><div class="txl-seg"><button type="button" class="${own?'on':''}" data-txl-tint="own"${cur?'':' disabled'}>Effect colour</button>`+
    `<label class="${own?'':'on'}"><input type="color" value="${tint}" data-txl-colour="1"${cur&&!(prev&&prev.kind==='fixed')?'':' disabled'}> Custom</label></div></div>`+
    `<div class="txl-ctl"><span>Opacity <output>${op}%</output></span><input type="range" min="0" max="100" step="1" value="${op}" data-txl-opacity="1"${cur?'':' disabled'} aria-label="Opacity"></div>`)+
    (item&&item.origin==='user'?`<button type="button" class="txl-link" data-txl-remove="${esc(item.id)}">Remove this PNG</button>`:'')+`</aside>`; }
function libLead(L){ return `Pick what <b>${esc(L.name(st.slot))}</b> is made of.`; }
function away2d(L){ const c=L.current(st.slot); return `<aside class="txl-side"><div class="txl-name"><b>In use now</b><small>${esc(c?c.name:'')}</small></div><p class="txl-hint">It stays until you pick a texture here. Its settings are kept for when you go back.</p>${L.back?L.back(st.slot,'2d'):''}</aside>`; }
/* a tab the library picker draws itself (3D Shapes, Animated, and the name tag's own picture) */
function drawLib(el,L,tab){ const g=el.querySelector('[data-lp-grid]'), view=st.slot+'|'+tab, top=g&&st.libView===view?g.scrollTop:0; st.libView=view;
  el.innerHTML=`<div class="txl-card" data-txl-slot="${esc(st.slot)}"><div class="txl-head"><div><h2>Library</h2><p>${libLead(L)}</p></div><button type="button" class="txl-x" data-txl-close="1" aria-label="Close">&times;</button></div>${L.tabsHtml(st.slot,tab)}${L.body(st.slot,tab)}`+
    `<div class="txl-foot"><span></span><button type="button" class="txl-go" data-txl-close="1">Done</button></div></div>`;
  st.libSig=L.sig(st.slot,tab); const n=el.querySelector('[data-lp-grid]'); if(n&&top) n.scrollTop=top; L.look(); }
/* the sheet is written anew after a pick: the key focus goes back to the same button or field */
function held(el){ const a=document.activeElement, on=a&&a!==el&&el.contains(a)?['data-lp-tab','data-lp-pick','data-txl-pick','data-lp-q','data-txl-q','data-txl-stock','data-txl-restore','data-txl-tint','data-txl-colour','data-txl-opacity','data-txl-close'].filter(n=>a.hasAttribute(n))[0]:'';
  if(!on) return ()=>{}; const sel=`${a.classList.contains('txl-go')?'.txl-go':''}[${on}="${CSS.escape(a.getAttribute(on))}"]`, at=/-q$/.test(on)?a.selectionStart:null;
  return ()=>{ const n=el.querySelector(sel); if(!n) return; n.focus({preventScroll:true}); if(at!=null&&n.setSelectionRange) n.setSelectionRange(at,at); }; }
function libRedraw(){ if(!st.open) return; draw(); const L=LP(); if(L&&!L.own(st.slot,L.tabOf(st.slot))&&!st.items.length) loadList(true); }
function drawBig(){ if(typeof document==='undefined') return; const box=document.querySelector('[data-txl-big]'); if(!box) return; const slot=slotNow(), cur=choice(slot); if(!cur||(VIRT[slot]&&VIRT[slot].local)) return;
  preview(cur.category,cur.id).then(p=>{ if(!p||!document.body.contains(box)) return;
    box.innerHTML=face(p.url,p.kind,tintOf(slot,cur),true); const o=+cur.opacity; const i=box.querySelector('i,img'); if(i&&isFinite(o)) i.style.opacity=String(Math.max(0.06,o/100)); }); }
function drawGrid(at){ if(typeof document==='undefined') return; const g=document.querySelector('[data-txl-grid]'); if(!g||!C) return;
  const cols=C.columns(g.clientWidth-8,CELL,GAP), rowH=CELL+30;
  const w=C.gridWindow(st.items.length,cols,rowH,at!=null?at:g.scrollTop,g.clientHeight||400,2);
  g.querySelector('.txl-pad').style.height=w.padTop+'px'; g.querySelector('.txl-pad2').style.height=w.padBottom+'px';
  const slot=slotNow(), cur=LP()&&LP().away(st.slot)?null:choice(slot), tint=tintOf(slot,cur);
  const cells=st.items.slice(w.first,w.last).map(it=>{ const cat=it.cat||st.cat, rid=ref(it), url=st.thumbs.get(cat+'/'+it.id); if(!url&&!st.fly.has(rid)&&!(Date.now()-(st.bad.get(rid)||0)<BAD_MS)) st.want.add(rid);
    const on=cur&&cur.category===cat&&cur.id===it.id;
    return `<button type="button" class="txl-cell${on?' on':''}" data-txl-pick="${esc(rid)}" title="${esc(it.label)}">${face(url,it.kind,tint)}<b>${esc(it.label)}</b>${it.origin==='user'?'<small>yours</small>':''}</button>`; }).join('');
  const box=g.querySelector('.txl-cells'); box.style.gridTemplateColumns=`repeat(${cols},${CELL}px)`; box.innerHTML=cells||(st.busy?'<p class="txl-empty">Loading looks…</p>':'<p class="txl-empty">No looks match. Clear the search, or drop your own PNG.</p>');
  if(st.want.size) askThumbs();
  if(w.last>=st.items.length-cols*2&&st.next<st.pages&&!st.busy) loadList(false); }
/* ---------------------------------------------------------------- actions */
/* 1.8.8: a pick waits for its picture while the page stays live; only the slot's last choice is written. */
function newest(slot){ const n=st.pk[slot]=(st.pk[slot]|0)+1; return ()=>st.pk[slot]===n; }
function pick(id){ const L=LP();
  if(L&&L.away(st.slot)){ L.to2d(st.slot).then(()=>{ if(L.away(st.slot)){ st.err='That could not be changed. Try again.'; draw(); } else pick(id); }); return; }   // Library: a flat texture takes over from the 3D shape or the animation
  const cut=String(id).indexOf('/'), own=st.cat, at=cut>0?String(id).slice(0,cut):own; if(cut>0) id=String(id).slice(cut+1);   // Library: a look of another list, "list/look"
  if(at===own){ pickIn(id); return; } st.cat=at; try{ pickIn(id); } finally { st.cat=own; } }
function pickIn(id){ const slot=slotNow(), cur=choice(slot), last=newest(slot);
  const V=VIRT[slot]; if(V&&V.pick){ st.err=''; st.note='';   // 1.8.3: the page takes the pick (Sky: a new layer; the picker stays open)
    Promise.resolve(V.pick(id,st.cat)).then(r=>{ if(r&&r.error) st.err=String(r.error); else st.note=String(r&&r.note||''); draw(); },e=>{ st.err=String(e&&e.message||e); draw(); }); return; }
  const lc=catOf(st.cat); if(lc&&lc.legacy){ st.err='';
    if(id==='png'){ const T=TL(); if(!T||!T.choosePng){ st.err='Your PNG needs the ModMaker app.'; draw(); return; }
      Promise.resolve(T.choosePng(slot)).then(r=>{ if(r&&r.ok){ delete st.previews[st.cat+'/png']; if(P()[key(slot)]&&slot!=='firework') M().setParam(key(slot),'',{final:true}); rows(); draw(); }
        else if(r&&r.error){ st.err=String(r.error); draw(); } },e=>{ st.err=String(e&&e.message||e); draw(); }); return; }
    const cat=st.cat; preview(cat,id).then(()=>{ if(!last()) return; write(slot,{category:cat,id,tint:'',opacity:100,legacy:true}); draw(); }); return; }
  const keep=cur&&cur.category===st.cat?cur:null;
  const v={category:st.cat,id,tint:keep?keep.tint:'',opacity:keep?keep.opacity:100};
  st.err=''; preview(st.cat,id).then(p=>{ if(!last()) return; if(!p){ st.err='That look could not be read. Pick another look.'; draw(); return; } write(slot,v); draw(); }); }
function setOpt(patch){ const slot=slotNow(), cur=choice(slot); if(!cur||slot==='tracer'||VIRT[slot]||cur.legacy) return; write(slot,Object.assign({},cur,patch)); }
function addFiles(files){ files=Array.prototype.slice.call(files||[]).filter(Boolean); if(!files.length) return;
  const V=VIRT[st.slot]; if(!(V&&V.addFiles)){ addPng(files[0]); return; }
  st.err=''; st.note=files.length>1?'Adding '+files.length+' pictures…':'Adding your picture…'; draw();
  Promise.resolve(V.addFiles(files)).then(r=>{ st.note=''; if(r&&r.error) st.err=String(r.error); if(r&&r.note) st.note=String(r.note); draw(); },e=>{ st.note=''; st.err=String(e&&e.message||e); draw(); }); }
function addPng(file){ st.err=''; st.note='';
  if(!file) return;
  if(!/\.png$/i.test(file.name||'')&&file.type!=='image/png'){ st.err=`${file.name||'That file'} is not a PNG. Save the picture as PNG and drop it again.`; draw(); return; }
  const rd=new FileReader(); rd.onerror=()=>{ st.err='The file could not be read. Try again.'; draw(); };
  const cat=st.cat;   // 1.8.8: the person may switch category while the app checks the picture
  rd.onload=()=>{ st.note='Checking your PNG…'; draw();
    call('add',{category:cat,name:file.name,dataUrl:rd.result}).then(r=>{ st.note='';
      if(!r||!r.ok){ st.err=(r&&r.error)||'Your PNG could not be added.'; draw(); return; }
      st.previews[cat+'/'+r.entry.id]={url:r.preview,kind:r.entry.kind,label:r.entry.label,ok:true};
      st.note=`${r.entry.label} added. It is fitted, padded and sized for the game automatically.`;
      loadPage(true).then(()=>{ loadList(true).then(()=>{ if(cat===st.cat) pick(r.entry.id); }); }); }); };
  rd.readAsDataURL(file); }
function copyErr(btn){ const t=(document.querySelector('[data-txl-errtext]')||{}).textContent||'';
  const done=()=>{ btn.textContent='Copied'; setTimeout(()=>{ btn.textContent='Copy'; },1400); };
  if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done,()=>{});
  else { const a=document.createElement('textarea'); a.value=t; document.body.appendChild(a); a.select(); try{ document.execCommand('copy'); done(); }catch(e){} a.remove(); } }
function onClick(e){ const t=e.target; const q=s=>t.closest&&t.closest(s);
  const ma=q('[data-txl-mixadd]'); if(ma){ e.preventDefault(); e.stopPropagation(); const nx=mixNext(ma.getAttribute('data-txl-mixadd')); if(nx) open(nx); return; }
  const mr=q('[data-txl-mixrm]'); if(mr){ e.preventDefault(); e.stopPropagation(); mixRemove(mr.getAttribute('data-txl-mixrm')); return; }
  const o=q('[data-txl-open]'); if(o){ e.preventDefault(); e.stopPropagation(); const s=o.getAttribute('data-txl-open'); open(s, s==='blood'&&!choice('blood')?'blood':s==='tracer'?'tracers':null); return; }
  if(!st.open||!q('#txl-modal')) return;
  if(t.id==='txl-modal'||q('[data-txl-close]')){ e.preventDefault(); close(); return; }
  const cat=q('[data-txl-cat]'); if(cat){ st.cat=cat.getAttribute('data-txl-cat'); st.q=''; st.tags=[]; st.err=''; st.note=''; draw(); loadList(true); return; }
  const tag=q('[data-txl-tag]'); if(tag){ const v=tag.getAttribute('data-txl-tag'); const i=st.tags.indexOf(v); if(i>=0) st.tags.splice(i,1); else st.tags.push(v); draw(); loadList(true); return; }
  const vb=q('[data-txl-vbuiltin]'); if(vb){ const V=VIRT[st.slot]; st.err=''; newest(slotNow());   // 1.8.3: a virtual slot's built-in look
    if(V&&V.pickBuiltin) Promise.resolve(V.pickBuiltin(vb.getAttribute('data-txl-vbuiltin'))).then(()=>{ rows(); draw(); }); return; }
  const p=q('[data-txl-pick]'); if(p){ pick(p.getAttribute('data-txl-pick')); return; }
  const bi=q('[data-txl-builtin]'); if(bi){ const v=bi.getAttribute('data-txl-builtin'), L=TRL(); st.err=''; newest('tracer');   // 1.8.2: a built-in tracer look
    if(L){ if(v.indexOf('tex:')===0) L.pickStyle(v); else L.pickBuiltin(v); }
    if(v==='word'){ close(); const w=document.getElementById('tl-word'); if(w&&w.focus) w.focus(); return; }   // Your word: type it on the Tracers tab
    draw(); return; }
  if((q('[data-txl-stock]')||q('[data-txl-restore]'))&&LP()&&LP().away(st.slot)){ const L=LP(); L.to2d(st.slot).then(()=>{ if(!L.away(st.slot)) write(slotNow(),null); draw(); }); return; }
  if(q('[data-txl-stock]')||q('[data-txl-restore]')){ newest(slotNow()); write(slotNow(),null); draw(); return; }
  if(q('[data-txl-tint="own"]')){ setOpt({tint:''}); draw(); return; }
  if(q('[data-txl-copy]')){ copyErr(q('[data-txl-copy]')); return; }
  const rm=q('[data-txl-remove]'); if(rm){ const id=rm.getAttribute('data-txl-remove'), s=slotNow(); call('remove',{category:st.cat,id}).then(r=>{ st.err=r&&r.ok?'':(r&&r.error)||'Your PNG could not be removed.'; if(st.err){ draw(); return; } const cur=choice(s); if(cur&&cur.id===id) write(s,null); loadPage(true).then(()=>{ draw(); loadList(true); }); }); } }
function onInput(e){ const t=e.target; if(!st.open||!t.closest||!t.closest('#txl-modal')) return;
  if(t.matches('[data-txl-q]')){ st.q=t.value; clearTimeout(onInput.q); onInput.q=setTimeout(()=>loadList(true),160); return; }
  if(t.matches('[data-txl-opacity]')){ const out=t.parentNode.querySelector('output'); if(out) out.textContent=t.value+'%';
    const i=document.querySelector('[data-txl-big] i,[data-txl-big] img'); if(i) i.style.opacity=String(Math.max(0.06,t.value/100)); } }
function onChange(e){ const t=e.target; if(!st.open||!t.closest||!t.closest('#txl-modal')) return;
  if(t.matches('[data-txl-opacity]')){ setOpt({opacity:+t.value}); return; }
  if(t.matches('[data-txl-colour]')){ setOpt({tint:String(t.value).toUpperCase()}); draw(); return; }
  if(t.matches('[data-txl-file]')){ addFiles(t.files); t.value=''; } }
function onDrag(e){ if(!st.open||!e.target.closest||!e.target.closest('#txl-modal')) return; e.preventDefault();
  const card=document.querySelector('#txl-modal .txl-card'); if(card) card.classList.toggle('drag', e.type==='dragover');
  if(e.type==='drop'){ if(card) card.classList.remove('drag'); addFiles(e.dataTransfer&&e.dataTransfer.files); } }
function onKey(e){ if(st.open&&e.key==='Escape'){ e.preventDefault(); close(); } }
let obsTimer=0;
function init(){ if(typeof document==='undefined'||init.done) return; init.done=true;
  document.addEventListener('click',onClick,true); document.addEventListener('input',onInput,true); document.addEventListener('change',onChange,true);
  ['dragover','dragleave','drop'].forEach(n=>document.addEventListener(n,onDrag,true)); document.addEventListener('keydown',onKey,true);
  document.addEventListener('scroll',e=>{ if(e.target&&e.target.matches&&e.target.matches('[data-txl-grid]')) drawGrid(); },true);
  root.addEventListener('resize',()=>{ if(st.open) drawGrid(); });
  if(root.MutationObserver) new MutationObserver(()=>{ if(obsTimer) return; obsTimer=setTimeout(()=>{ obsTimer=0; rows(); },30); }).observe(document.body,{childList:true,subtree:true});
  loadPage().then(rows); askSync(); }   // 1.8.4: app start = the session's server library check (host: off the UI thread)
asyncTexlib(M()&&M().bridge);   // 1.8.8: before the host connects, so no page file ever makes the blocking call
if(typeof document!=='undefined'){ if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init); else init(); }
/* ---------------------------------------------------------------- the sim: the export's edit, on the page's rules */
const SLOT_RULES={flash:['sp_flash'],smoke:['sp_smoke','sp_smoke_big'],sparks:['sp_sparks'],glitter:['sp_glitter'],
  marbles:['sp_marbles','sp_marbles_c2','sp_marbles_c3'],confetti:['sp_confetti_w','sp_confetti_g','sp_confetti_r','sp_confetti_y','sp_confetti_b'],
  blood:['blood_headshot_squib','blood_entry_blood_spray','blood_entry_blood_squib','blood_mist','blood_entry_blood_dir']};
const ALPHA_SLOTS={smoke:1,marbles:1,confetti:1,blood:1};
const firstSet=id=>String(id||'').replace(/_back\d*$/,'');   // a motion's later sets (flight.twin_name) draw what their first set draws (1.9.1)
const MINK='ptxu_Colour:m_rgbaMinKFP', MAXK='ptxu_Colour:m_rgbaMaxKFP';
function hexRgb(h){ return [1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255); }
function keys(rows,rgb,aScale,cScale){ return rows.map(q=>{ const o=q.slice(); if(o.length<5) return o;
  if(rgb){ o[1]=rgb[0]; o[2]=rgb[1]; o[3]=rgb[2]; } o[1]*=cScale; o[2]*=cScale; o[3]*=cScale; o[4]*=aScale; return o; }); }
/* 1.8.2 (Jay: "flash also the sim doesnt match the texture from library"):
   - host / real-fx rules already carry the export's texlib edit (the preview worker runs headshot.edit_doc ->
     texlib.export.apply): their colour keys are tinted and dimmed once, so here only the picture is drawn (done=true);
     the opacity used to be applied a second time.
   - a tinted (or fixed-colour) Flash replaces the RGB that carried Flash strength; the export now multiplies the new
     colour by the engine's strength (texlib.export.carry_flash_strength) and so does the sim (flashStrength).
   - the picture arriving after the pick redraws a paused preview (MM.preview.dirty), not only the cards. */
function flashStrength(P){ const v=(P||{})['flash-strength']; let f=v==null||v===''||!isFinite(+v)?1:Math.max(0,Math.min(1,+v/100));
  if(f>0&&f<0.45) f=0.45; return f>0?f:1; }   // = resolve.js flash strength (host FLASH_ON_MIN); 0 = no flash (nothing to tint)
function hostDone(res){ const st=res&&(res.hostSteps||(res.rules&&res.rules.hostSteps));
  return Array.isArray(st)&&st.indexOf('headshot')>=0; }   // the workers always list their steps; no list = paint as 1.8.1
/* 1.8.4 (Jay: "sparks are hard to see ... texture swaps on sparks dont work"): the game's spark is a 2.5-5 cm hairline, so a
   picked look was squeezed into a 1-2 px sliver. = texlib.export.spark_ribbon: a velocity-aligned additive ribbon,
   IsProportional 0, emissive floor. 1.8.5: RIBBON_W is the width as drawn (m, x the Spark length factor), so the key is
   it / the emitter's width scale; picture art is at most ART_ASPECT tall (after a Thickness under 100 %) with no speed
   stretch; streak art keeps its length and stretch. */
const RIBBON_W=[0.10,0.16], RIBBON_F=[0.75,1.4], ART_ASPECT=4, STREAK_ART=3, SHAPE_CUT=8, EMISSIVE_FLOOR=24, SCALEK='ptxEmitterRule:m_sizeScalarKFP', VELK='ptxu_Size:m_tblrVelScalarKFP', SIZEK=['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'], EMK='ptxu_Colour:m_emissiveIntensityKFP';
function ribbonFactor(P){ const v=(P||{})['spark-length']; const pct=v==null||v===''||!isFinite(+v)?130:+v; return Math.max(RIBBON_F[0],Math.min(RIBBON_F[1],pct/130)); }
function thin(P){ P=P||{}; if(P['hs-cone']===true) return 1; const v=P['hs-sparks-thickness'];   // = export._thin
  return v==null||v===''||!isFinite(+v)?1:Math.max(0.25,Math.min(1,+v/100)); }
function sizeScale(r){ const q=r&&r.emitter&&r.emitter.kfp&&r.emitter.kfp[SCALEK], x=q&&q[0]?+q[0][1]/100:0, y=q&&q[0]?+q[0][2]/100:0; return x>0&&y>0?[x,y]:[1,1]; }
/* = export.streak_art: the shape's box in the picture shrunk to 64 px is 3 times as long as wide. d = RGBA bytes. */
function streakArt(d,w,h){ const N=64, sum=new Float64Array(N*N), num=new Float64Array(N*N); let x0=N,x1=-1,y0=N,y1=-1;
  for(let y=0;y<h;y++){ const cy=Math.floor(y*N/h)*N; for(let x=0;x<w;x++){ const c=cy+Math.floor(x*N/w); sum[c]+=d[(y*w+x)*4+3]; num[c]++; } }
  for(let c=0;c<N*N;c++) if(num[c]&&Math.round(sum[c]/num[c])>SHAPE_CUT){ const x=c%N, y=(c-x)/N; x0=Math.min(x0,x); x1=Math.max(x1,x); y0=Math.min(y0,y); y1=Math.max(y1,y); }
  if(x1<0) return false; let bw=x1-x0+1, bh=y1-y0+1; if(bw>bh*1.25){ const t=bw; bw=bh; bh=t; }   // pipeline.prepare stands a wide streak up
  return bh>=STREAK_ART*bw; }
/* Measured once per picture (pv.streak); picture art until then, and when it cannot be read. */
function isStreak(pv){ if(typeof pv.streak==='boolean') return pv.streak; if(pv.measuring) return false;
  if(typeof Image==='undefined'||typeof document==='undefined'||!document.createElement){ pv.streak=false; return false; }
  pv.measuring=true; const im=new Image();
  const end=v=>{ pv.measuring=false; pv.streak=v; if(!v) return; const m=M(); if(!m) return; if(m.pokeDerived) m.pokeDerived();
    try{ if(m.preview&&typeof m.preview.dirty==='function') m.preview.dirty(); }catch(e){} };
  im.onload=()=>{ let v=false; try{ const c=document.createElement('canvas'), w=c.width=im.naturalWidth, h=c.height=im.naturalHeight, g=c.getContext('2d');
    g.drawImage(im,0,0); v=streakArt(g.getImageData(0,0,w,h).data,w,h); }catch(e){} end(v); };
  im.onerror=()=>end(false); im.src=pv.url; return false; }
function sparkRibbon(head,beh,kfp,P,scale,streak){ const f=ribbonFactor(P), sx=scale?scale[0]:1, sy=scale?scale[1]:1;
  const tallest=streak?Infinity:ART_ASPECT*RIBBON_W[0]*f*thin(P)/sx*Math.min(1,sx/sy);
  head.BlendSet=1; beh.Size=Object.assign({},beh.Size||{},{IsProportional:0});
  SIZEK.forEach((n,i)=>{ if(Array.isArray(kfp[n])) kfp[n]=kfp[n].map(q=>{ const o=q.slice(); if(o.length>1) o[1]=+(RIBBON_W[i]*f/sx).toFixed(5); if(o.length>2) o[2]=Math.min(+o[2]||0,tallest); return o; }); });
  if(!streak&&Array.isArray(kfp[VELK])) kfp[VELK]=kfp[VELK].map(q=>{ const o=q.slice(); if(o.length>1) o[1]=0; if(o.length>2) o[2]=0; return o; });
  if(Array.isArray(kfp[EMK])) kfp[EMK]=kfp[EMK].map(q=>{ const o=q.slice(); if(o.length>1) o[1]=Math.max(EMISSIVE_FLOOR,+o[1]||0); if(o.length>2) o[2]=Math.max(EMISSIVE_FLOOR,+o[2]||0); return o; }); }
function paintRule(r,slot,c,pv,P,done,texName){
  const fixed=pv.kind==='fixed', k=Math.max(0,Math.min(100,+c.opacity))/100;
  const head=Object.assign({},r.particle&&r.particle.head,{TexFrameIDMin:0,TexFrameIDMax:0,DiffuseMode:0});   // = the export: alpha material for every look (1.7.6 integ)
  const beh=Object.assign({},r.particle&&r.particle.beh); delete beh.AnimateTexture;
  if(slot==='sparks') beh.Sprite=Object.assign({},beh.Sprite||{},{AlignmentMode:1},done?{}:{FlipChanceV:0});   // 1.8.7: a tail stays on one end (= export)
  const kfp=Object.assign({},r.particle&&r.particle.kfp);
  // 1.8.7: picture art (a star, an arc) is sized against the template streak, so it gets the keys the rule had before the
  // page's 1.8.7 spark size (resolve.js applySparkSize keeps them on size186; host_motion.spark_size skips the size for it).
  const streak=slot==='sparks'&&!done?isStreak(pv):false;
  const S6=r.size186, own=S6&&S6.wrote&&S6.before&&Object.keys(S6.wrote).every(n=>JSON.stringify(kfp[n])===JSON.stringify(S6.wrote[n]));
  if(slot==='sparks'&&!done&&!streak&&own) Object.keys(S6.before).forEach(n=>{ const old=S6.before[n]; if(Array.isArray(old)) kfp[n]=old.map(q=>q.slice()); else delete kfp[n]; });
  if(slot==='sparks'&&!done) sparkRibbon(head,beh,kfp,P,sizeScale(r),streak);   // 1.8.4: = texlib.export.spark_ribbon (host rules already carry it)
  let rgb=fixed?[1,1,1]:(/^#[0-9a-f]{6}$/i.test(c.tint||'')?hexRgb(c.tint):null);
  if(rgb&&slot==='flash'){ const fs=flashStrength(P); if(fs<1-1e-9) rgb=rgb.map(x=>x*fs); }
  const a=ALPHA_SLOTS[slot]?(slot==='smoke'?Math.max(k,0.01):k):1, cs=ALPHA_SLOTS[slot]?1:((slot==='flash'||slot==='glitter')?Math.max(k,0.01):k);
  if(!done&&(rgb||Math.abs(k-1)>1e-9)) [MINK,MAXK].forEach(n=>{ if(Array.isArray(kfp[n])) kfp[n]=keys(kfp[n],rgb,a,cs); });
  const tex=texName||('ptfx_sp_tl_'+slot);
  const out=Object.assign({},r,{previewOnly:true,particle:Object.assign({},r.particle,{head,beh,kfp}),
    texture:{name:tex,key:'tl:'+c.category+'/'+c.id+':'+(fixed?'f':'t'),src:pv.url,grid:{cols:1,rows:1},mask:!fixed}});
  if(slot==='sparks'&&!done) delete out.widthGain;   // the stock cone streak's filmed calibration; a look's width is known
  return out; }
/* ---------------------------------------------------------------- 1.8.2 multi-texture in the sim (= texlib.multi + the
   headshot copies): one texture per Confetti colour layer / Marbles gumball copy, so a piece keeps its texture (frame 0,
   no AnimateTexture) for its whole life, and the pieces are shared evenly between the textures. Works from whatever
   rules arrived (the JS mirror, or host rules that already carry the copies): the layout is made again from the rules'
   own spawn totals, so running it twice gives the same rules. */
const SPAWN='ptxEmitterRule:m_spawnRateOverTimeKFP';
const CONF_RE=/^sp_confetti_[wgryb]$/, CONF_EXTRA_RE=/^sp_confetti_([wgryb])_m(\d+)$/;
function spawnX(r){ const rows=r&&r.emitter&&r.emitter.kfp&&r.emitter.kfp[SPAWN]; return Array.isArray(rows)&&rows.length?+rows[0][1]||0:0; }
function withSpawn(r,id,value){ const old=spawnX(r), k=old>0?value/old:0;
  const em=Object.assign({},r.emitter,{kfp:Object.assign({},r.emitter&&r.emitter.kfp)});
  const rows=em.kfp[SPAWN]; if(Array.isArray(rows)) em.kfp[SPAWN]=rows.map(q=>{ const o=q.slice(); if(o.length>1) o[1]=+o[1]*k; if(o.length>2) o[2]=+o[2]*k; return o; });
  let event=r.event;   // a copied event's own LOD spawn override scales by the same ratio (headshot._scale_lod_spawn)
  if(event&&Array.isArray(event.evo)) event=Object.assign({},event,{evo:event.evo.map(e=>!e||e.kfp!==SPAWN||!Array.isArray(e.keys)?e:
    Object.assign({},e,{keys:e.keys.map(q=>{ const o=q.slice(); if(o.length>1) o[1]=+o[1]*k; if(o.length>2) o[2]=+o[2]*k; return o; })}))});
  return Object.assign({},r,{id,emitterName:id,emitter:em,event}); }
/* {rules, tex: {ruleId: texture index}} for one mix card, or null when the card has no rules here. */
function mixLayout(card,rules,n){
  const tex={}; let out=rules;
  if(card==='confetti'){
    const base=rules.filter(r=>r&&CONF_RE.test(String(r.id||''))); if(!base.length) return null;
    const L=base.length, all=rules.filter(r=>r&&(CONF_RE.test(String(r.id||''))||CONF_EXTRA_RE.test(String(r.id||''))));
    const total=all.reduce((a,r)=>a+spawnX(r),0), lay=confettiLayout(L,n,null);
    shareOut(lay,n,total,'amount');
    const made=lay.map((row,j)=>{ const src=base[row.layer], id=j<L?String(base[j].id):String(src.id)+'_m'+(j+1);
      const have=rules.find(r=>r&&r.id===id)||src; tex[id]=row.tex; return withSpawn(have,id,row.amount); });
    out=[]; let put=false;
    rules.forEach(r=>{ if(all.indexOf(r)>=0){ if(!put){ out.push(...made); put=true; } return; } out.push(r); });
    return {rules:out,tex}; }
  const ids=['sp_marbles','sp_marbles_c2','sp_marbles_c3'];
  const present=ids.map(id=>rules.find(r=>r&&r.id===id)).filter(Boolean); const main=rules.find(r=>r&&r.id==='sp_marbles'); if(!main) return null;
  const total=present.reduce((a,r)=>a+spawnX(r),0), lay=marbleLayout(present.length,n,total);
  const made=lay.map((row,j)=>{ const id=ids[j], have=rules.find(r=>r&&r.id===id)||main; tex[id]=row.tex; return withSpawn(have,id,row.count); });
  out=[]; let put=false;
  rules.forEach(r=>{ if(present.indexOf(r)>=0){ if(!put){ out.push(...made); put=true; } return; } out.push(r); });
  return {rules:out,tex}; }
function paintMix(params,rules,mix){
  let out=rules, hit=false;
  Object.keys(mix).forEach(card=>{ const ent=mix[card], lay=mixLayout(card,out,ent.length); if(!lay) return;
    hit=true;
    out=lay.rules.map(r=>{ const t=r&&lay.tex[firstSet(r.id)]; if(t==null) return r; const c=ent[t]; if(!c) return r;   // texture 1 with no look: the card's own
      const pv=st.previews[c.category+'/'+c.id];
      if(!pv){ preview(c.category,c.id).then(p=>{ const m=M(); if(p&&m&&m.pokeDerived) m.pokeDerived(); }); return r; }
      return paintRule(r,card,c,pv,params,false,mixTexName(card,t)); }); });
  return hit?out:rules; }
function paint(params,res){
  if(!res||!Array.isArray(res.rules)) return res;
  const want={}, mix={};
  Object.keys(MIX_CARDS).forEach(card=>{ const e=mixEntries(params,card); if(e.length>1) mix[card]=e; });
  Object.keys(SLOT_RULES).forEach(slot=>{ if(mix[slot]) return; const c=parse((params||{})[key(slot)]); if(!c) return;
    const pv=st.previews[c.category+'/'+c.id];
    if(!pv){ preview(c.category,c.id).then(p=>{ const m=M(); if(!p||!m) return; if(m.pokeDerived) m.pokeDerived();
      try{ if(m.preview&&typeof m.preview.dirty==='function') m.preview.dirty(); }catch(e){} }); return; }
    SLOT_RULES[slot].forEach(id=>{ want[id]=[slot,c,pv]; }); });
  const mixed=Object.keys(mix).length?paintMix(params,res.rules,mix):res.rules;
  if(!Object.keys(want).length&&mixed===res.rules) return res;
  let hit=mixed!==res.rules; const done=hostDone(res);
  const rules=mixed.map(r=>{ const w=r&&want[firstSet(r.id)]; if(!w) return r; hit=true; return paintRule(r,w[0],w[1],w[2],params,done); });
  if(!hit) return res;
  if(res.rules.hostSteps) rules.hostSteps=res.rules.hostSteps;
  return Object.assign({},res,{rules}); }
/* 1.7.6 t3 (Jay, tester-3: smoke / glitter looks did not swap in the sim): the sim's finished rules are cached on the
   params they read. This is what paint() reads: each chosen look and whether its picture has loaded, so a pick (and the
   picture arriving after it) builds the frame again. "" when no slot has a look. */
function sig(params){ let s='';
  Object.keys(SLOT_RULES).forEach(slot=>{ const c=parse((params||{})[key(slot)]); if(!c) return;
    s+=slot+'\0'+c.category+'/'+c.id+'\0'+(c.tint||'')+'\0'+c.opacity+'\0'+(st.previews[c.category+'/'+c.id]?1:0)+(slot==='flash'?'\0'+flashStrength(params):'')+(slot==='sparks'&&(st.previews[c.category+'/'+c.id]||{}).streak?'\0streak':'')+'\n'; });
  // 1.8.2: textures 2 / 3 of a mix card (absent: the key is the 1.8.1 key)
  Object.keys(MIX_CARDS).forEach(card=>{ const e=mixEntries(params,card); if(e.length<2) return;
    s+=card+'#mix\0'+e.map(c=>c?[c.category+'/'+c.id,c.tint,c.opacity,st.previews[c.category+'/'+c.id]?1:0].join(','):'-').join(';')+'\n'; });
  return s; }
/* 1.7.6 integ: no sky pattern here. Sky patterns are claude/n176-sky's feature (sky/sky-pattern.js, MMSkyPattern). */
function virtualSlot(id,def){ if(!id||!def) return; VIRT[id]=def; }
function redraw(slot){ if(st.open&&(!slot||st.slot===slot)) draw(); }   // 1.8.3: a virtual slot's built-in pictures arrived
const api={open,close,_onSynced:onSynced,_askSync:askSync,redraw,rows,choice,embedRow,slotNow,paint,paintRule,sparkRibbon,streakArt,ribbonFactor,RIBBON_W,SLOT_RULES,virtualSlot,preview,_st:st,_railCats:railCats,_legCats:legCats,_pick:pick,_write:write,_loadPage:loadPage,_loadList:loadList,_drawGrid:drawGrid,_addPng:addPng,
  _rowSig:rowSig,_trBuiltins:trBuiltins, lib:{slot:()=>st.open?st.slot:'',redraw:libRedraw},
  mix:{entries:mixEntries,confettiLayout,marbleLayout,splitCount,layout:mixLayout,texName:mixTexName,next:mixNext,remove:mixRemove,html:mixHtml,MAX:MIX_MAX}};
/* 1.8.4 B4: the sim's colour for a tinted library look on an alpha-blended rule (preview-sim.js): held at 1 with its hue, so the
   look's grey shading (dark stamp, bright ridges; pipeline.sculpt) multiplies through instead of every texel clipping bright. */
function holdShade(rgb){ if(!Array.isArray(rgb)) return rgb; const m=Math.max(rgb[0]||0,rgb[1]||0,rgb[2]||0); return m>1?rgb.map(v=>v/m):rgb; }
api.holdShade=holdShade;
root.MMTexlib=api; root.MMTexlibSim={paint,sig,holdShade};
if(typeof module!=='undefined'&&module.exports) module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
