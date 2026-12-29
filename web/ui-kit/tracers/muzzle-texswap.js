/* ModMaker 1.8.2: Muzzle flash texture swap on the Tracers tab (Jay, Dec 20 2026 10:40 PM PT: "muzzle flash texture swaps
   in tracer tab ... plus textures for it"). Visual reference: docs/mockups/tracers-muzzle-181-mockup.html.

   One row in the Muzzle flash section (#sec-tr-flash, under Muzzle size / Muzzle colour), built by this file only:
     Texture   [Stock] [Realistic] [Cartoon] [Chrome] [Library] [Your PNG]      + a swatch of the picked picture and its name
     Options   Chrome glint (on / off)  ·  Keep picture colours (a Library / Your PNG pick only)
   Params (host: modmaker/muzzle_flash.py; null = the stock GTA flash, exactly as 1.8.1 and every older design):
     tracer-muzzle-texture   null | realistic | cartoon | chrome | "lib:<id>" (a Flash-library look: user upload, local, live server)
     tracer-muzzle-glint     null | "on"
     tracer-muzzle-colors    null | "original" (keep a library picture's own colours; the export sends white muzzle colour keys)
   Library opens the texture library picker (texlib/texlib-picker.js) on its "muzzle" virtual slot: the Flash looks (and a
   "muzzle" library if the server ever ships one). Your PNG goes through the same texlib "add" check into the Flash library
   (<home>/texlib/user/flash, id my-<sha>) and is picked as lib:my-<sha>.
   Preview: the drawn Tracers preview (tracers-ui.js) asks MMMuzzleTex.svg() for the flash and draws the picked picture,
   tinted with the muzzle colour (or in its own colours), in place of the drawn spikes. The real-gun preview is not changed.
   Picking a look while Muzzle flash is Off (or Tracers Off) turns them back to Stock / On, like the Tracer texture row.
   1.8.3 (Jay, 1.8.2 QA: "muzzle texture should just have one library to open up not a bunch of options then a library"):
   the tile row is gone. One "Texture Library" button (the picked look's face and name) opens the picker on the Muzzle
   (Flash) looks only, with Stock, Realistic, Cartoon and Chrome as built-in choices above the grid and Your PNG in the
   picker's own tools. A small Stock text button beside the row puts the game's flash back. The params, and so every saved
   design (realistic / cartoon / chrome / lib:<id>), load and export exactly as in 1.8.2. */
(function(root){
'use strict';
const TEX='tracer-muzzle-texture', GLINT='tracer-muzzle-glint', COLORS='tracer-muzzle-colors', LIB='lib:', ORIGINAL='original';
const OPACITY='tracer-muzzle-opacity', PIC_K=2.7, GLINT_K=1.6;   // drawn side of the picture / the glint, x the flash radius (both previews)
const KEYS=[TEX,GLINT,COLORS];
const CATS=['flash'];                       // the picker's rail for the muzzle: Flash (+ any "muzzle" category: see cats())
const PRESETS=[['realistic','Realistic','A soft ragged star with a hot core'],['cartoon','Cartoon','A comic-book burst'],['chrome','Chrome','Metal reflection bands and a streak']];
const LIB_ID=/^[a-z0-9][a-z0-9-]{0,63}$/;
const HINT='The muzzle flash takes this picture. Muzzle size and colour are on the Tracers tab; Keep picture colours is there too.';
const st={looks:null,asked:false,pics:{},pending:{},err:'',note:'',built:false};
const M=()=>root.MM||null;
const P=()=>{ const m=M(); return (m&&m.S&&m.S.params)||{}; };
const raw=k=>P()[k]==null?null:P()[k];
const set=(k,v)=>{ const m=M(); if(m&&m.setParam) m.setParam(k,v,{final:true}); };
const br=()=>{ const m=M(); return (m&&m.bridge)||null; };
const $=id=>typeof document!=='undefined'?document.getElementById(id):null;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------------------------------------------------------------- the choice (mirrors muzzle_flash.clean_texture) */
function clean(v){ if(PRESETS.some(p=>p[0]===v)) return v;
  return typeof v==='string'&&v.indexOf(LIB)===0&&LIB_ID.test(v.slice(LIB.length))?v:null; }
function current(){ return clean(raw(TEX)); }
function libId(v){ v=v==null?current():v; return v&&v.indexOf(LIB)===0?v.slice(LIB.length):null; }
function keepColours(){ return !!libId()&&raw(COLORS)===ORIGINAL; }
function glintOn(){ return raw(GLINT)==='on'; }
function flashOff(){ return raw('tracer-muzzle-flash')==='off'; }
function masterOff(){ return raw('tracer-master')==='off'; }
/* null = Stock. Only these params are written (plus Muzzle flash / Tracers back On when they were Off). */
function choose(v){
  if(v==='stock') v=null; if(v!=null&&!clean(v)) return;   /* an unknown id is refused: nothing is written */
  if(v===null){ if(raw(TEX)!=null) set(TEX,null); if(raw(COLORS)!=null) set(COLORS,null); sync(); return; }
  if(masterOff()) set('tracer-master',null);
  if(flashOff()) set('tracer-muzzle-flash',null);
  set(TEX,v); if(v.indexOf(LIB)!==0&&raw(COLORS)!=null) set(COLORS,null);
  st.err=''; picture(v); sync(); }
function setGlint(on){ if(on&&masterOff()) set('tracer-master',null); if(on&&flashOff()) set('tracer-muzzle-flash',null); set(GLINT,on?'on':null); sync(); }
function setKeep(on){ if(!libId()) return; set(COLORS,on?ORIGINAL:null); picture(current()); sync(); }
function reset(){ KEYS.forEach(k=>{ if(raw(k)!=null) set(k,null); }); sync(); }

/* ---------------------------------------------------------------- pictures (thumbnails the export draws) */
function call(op,args){ const b=br(); if(!b||typeof b.texlib!=='function') return Promise.resolve(null);
  return Promise.resolve().then(()=>b.texlib(op,args||{})).catch(()=>null); }
function loadLooks(){ if(st.asked) return; const b=br(); if(!b||typeof b.getMuzzleFlashLooks!=='function') return; st.asked=true;
  Promise.resolve().then(()=>b.getMuzzleFlashLooks()).then(r=>{ if(r&&r.ok){ st.looks=r; (r.textures||[]).forEach(t=>{ if(t.id&&(t.mask||t.thumb)) st.pics[t.id]={url:t.mask||t.thumb,mask:true}; });
    if(r.glint&&(r.glint.mask||r.glint.thumb)) st.pics.glint={url:r.glint.mask||r.glint.thumb,mask:true}; sync(); redraw();
    const X=root.MMTexlib; if(X&&X.redraw) X.redraw('muzzle'); } }).catch(()=>{ st.asked=false; }); }   // 1.8.3: the picker's built-in faces
/* key of a picture: a preset id, or lib:<id> plus "|o" for its own colours */
function picKey(v,keep){ return v&&v.indexOf(LIB)===0&&(keep==null?raw(COLORS)===ORIGINAL:keep)?v+'|o':v; }
/* {url, mask, label}: mask = a grey picture the muzzle colour tints (presets, a tinted library look); else drawn as it is */
function picture(v,keep){ if(!v) return null; const k=picKey(v,keep); if(st.pics[k]) return st.pics[k]; if(st.pending[k]) return null;
  if(PRESETS.some(p=>p[0]===v)){ loadLooks(); return null; }
  const id=libId(v); if(!id) return null; const own=k!==v;
  st.pending[k]=(own?call('thumbs',{category:CATS[0],ids:[id]}).then(r=>r&&r.ok&&r.thumbs&&r.thumbs[id]?{url:r.thumbs[id],mask:false}:null):Promise.resolve(null))
    .then(got=>got||call('preview',{category:CATS[0],id}).then(r=>r&&r.ok&&r.url?{url:r.url,mask:!own,label:r.label}:null))
    .then(got=>{ delete st.pending[k]; if(got){ st.pics[k]=got; if(!own||!got.label) labelFor(id,got); } else st.pics[k]={url:'',mask:true,missing:true}; sync(); redraw(); return got; });
  return null; }
function labelFor(id,got){ if(got.label) return; const p=st.pics[LIB+id]; if(p&&p.label) got.label=p.label; }
function nameOf(v){ if(!v) return 'Stock (GTA)'; const pr=PRESETS.find(p=>p[0]===v); if(pr) return pr[1];
  const pic=st.pics[v]||st.pics[picKey(v)]; const id=libId(v); return (pic&&pic.label)||(id&&id.indexOf('my-')===0?'Your PNG':id); }
function redraw(){ const T=root.MMTracers; if(T&&typeof T.kick==='function'&&T.viewOn&&T.viewOn()) { try{ T.draw(); }catch(e){} } }

/* ---------------------------------------------------------------- the drawn preview's flash (tracers-ui.js) */
/* 1.8.5: as the 1.8.4 export ships it (muzzle_flash._face_camera): the picture faces the camera, upright, square, centred on the muzzle and
   never mirrored, so the caller puts this at the muzzle point with no rotation (the stock spikes still follow the shot).
   SVG around (0,0), radius R, muzzle colour mc. No data-mzt-pic in it (glint only, or a picture that is not here) = the caller draws the
   stock spikes under it, as the pack keeps the stock flash there; null = only the stock spikes. */
function svg(R,mc,n){ const v=current(); if(!v&&!glintOn()) return null; if(flashOff()||masterOff()) return null;
  const out=[], u=n==null?'':'-'+n; const d=+(R*PIC_K).toFixed(1);
  const img=(p,id,size,x=0)=>p.mask
    ? `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="${x-size/2}" y="${-size/2}" width="${size}" height="${size}"><image href="${p.url}" x="${x-size/2}" y="${-size/2}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet"/></mask></defs><rect x="${x-size/2}" y="${-size/2}" width="${size}" height="${size}" fill="${mc}" mask="url(#${id})" style="mix-blend-mode:screen"/>`
    : `<image href="${p.url}" x="${x-size/2}" y="${-size/2}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet" style="mix-blend-mode:screen"/>`;
  if(v){ const p=picture(v);   // not loaded yet / not on this PC: the stock spikes
    if(p&&p.url&&!p.missing) out.push(`<g data-mzt-pic="${esc(v)}" data-mzt-keep="${keepColours()?1:0}">${img(p,'mztm'+u,d)}</g>`); }
  if(glintOn()){ const g=st.pics.glint||(loadLooks(),null); if(g&&g.url) out.push(`<g data-mzt-glint="1">${img(g,'mztg'+u,+(R*GLINT_K).toFixed(1))}</g>`); }
  return out.length?out.join(''):null; }
/* muzzle_flash.clean_opacity as a factor: 0.1-1; null, broken or 100 % and up = 1 */
function opacity(x){ if(x==null||typeof x==='boolean'||String(x).trim()==='') return 1; const n=+x; return isFinite(n)?Math.min(1,Math.max(.1,n/100)):1; }
/* The flash of a design's params for a canvas preview (the click-to-shoot overlay, ped/ped-shoot.js), read as muzzle_flash.request reads them:
   {opacity, pic, glint}; pic / glint = {url, mask, k} (k: side / flash radius) or null: the stock flash, or no glint. */
function flash(p){ p=p||{}; const out={opacity:1,pic:null,glint:null}; if(p['tracer-master']==='off'||p['tracer-muzzle-flash']==='off') return out;
  out.opacity=opacity(p[OPACITY]); const v=clean(p[TEX]), q=v?picture(v,p[COLORS]===ORIGINAL):null; if(q&&q.url&&!q.missing) out.pic={url:q.url,mask:!!q.mask,k:PIC_K};
  if(p[GLINT]==='on'){ const g=st.pics.glint||(loadLooks(),null); if(g&&g.url) out.glint={url:g.url,mask:!!g.mask,k:GLINT_K}; }
  return out; }

/* ---------------------------------------------------------------- the row */
function html(){   /* 1.8.3: one Texture Library button (Stock / Realistic / Cartoon / Chrome / Your PNG are inside the picker) */
  return `<div class="mzt" id="mzt-row" data-mzt-row="1"><div class="tr-row mzt-head"><span class="lab2">Muzzle texture<small>The picture of the flash. Stock keeps the game\u2019s own.</small></span>`
    +`<button class="tr-stock" type="button" id="mzt-stock-btn" data-mzt-reset="1">Stock</button></div>`
    +`<button type="button" class="mzt-lib" id="mzt-lib" data-mzt="library" data-txl-open="muzzle" aria-haspopup="dialog" title="Texture Library: Stock, Realistic, Cartoon, Chrome, flash looks or your own PNG">`
    +`<span class="mzt-sw" id="mzt-swatch" aria-hidden="true"></span><span class="mzt-name"><b id="mzt-name">Stock (GTA)</b><small id="mzt-sub">The game\u2019s own flash</small></span><em>Texture Library</em></button>`
    +`<div class="tr-row mzt-opt" id="mzt-glint-row"><span class="lab2">Chrome glint<small>A four-point sparkle on the muzzle glow</small></span><button type="button" class="tog" id="mzt-glint" role="switch" aria-checked="false" aria-label="Chrome glint"></button></div>`
    +`<div class="tr-row mzt-opt" id="mzt-keep-row" hidden><span class="lab2">Keep picture colours<small>Off: the muzzle colour tints the picture</small></span><button type="button" class="tog" id="mzt-keep" role="switch" aria-checked="false" aria-label="Keep picture colours"></button></div>`
    +`<div class="msg" id="mzt-msg" role="status" hidden><span></span></div></div>`; }
function build(){
  if(typeof document==='undefined') return false;
  const sec=$('sec-tr-flash'), body=sec&&sec.querySelector('.sb'); if(!body) return false;
  if($('mzt-row')) return true;
  body.insertAdjacentHTML('beforeend',html());
  const row=$('mzt-row');
  row.addEventListener('click',e=>{ const t=e.target;
    if(t.closest('[data-mzt-reset]')){ e.stopPropagation(); reset(); return; }
    const b=t.closest('[data-mzt]'); if(!b) return; const id=b.getAttribute('data-mzt');
    if(id==='library'){ if(!(root.MMTexlib&&root.MMTexlib.open)){ e.preventDefault(); msg('The texture library needs the ModMaker app.'); } return; } // the picker's own click handler opens it (data-txl-open)
    choose(id==='stock'?null:id); });
  const tog=(el,fn)=>el.addEventListener('click',()=>fn(!el.classList.contains('on')));
  tog($('mzt-glint'),setGlint); tog($('mzt-keep'),setKeep);
  const all=$('btn-tr-reset-all'); if(all) all.addEventListener('click',reset);   // Reset all to stock clears the texture too
  st.built=true; return true; }
function msg(text){ const m=$('mzt-msg'); if(!m) return; m.hidden=!text; m.querySelector('span').textContent=text||''; }
/* Your PNG: the texture library's own check (texlib add: PNG, 8-4096 px, not empty), saved in the Flash library */
function addPng(file){ if(!file) return; msg('');
  if(!/\.png$/i.test(file.name||'')&&file.type!=='image/png'){ msg((file.name||'That file')+' is not a PNG. Save the picture as PNG and try again.'); return; }
  if(typeof FileReader==='undefined'){ msg('Your PNG needs the ModMaker app.'); return; }
  const rd=new FileReader(); rd.onerror=()=>msg('The file could not be read. Try again.');
  rd.onload=()=>{ msg('Checking your PNG\u2026'); addData(file.name,rd.result); };
  rd.readAsDataURL(file); }
function addData(name,dataUrl){
  return call('add',{category:CATS[0],name,dataUrl}).then(r=>{
    if(!r){ msg('Your PNG needs the ModMaker app.'); return null; }
    if(!r.ok){ msg(r.error||'Your PNG could not be added.'); return null; }
    const v=LIB+r.entry.id; st.pics[v]={url:r.preview,mask:true,label:r.entry.label||'Your PNG'}; msg(''); choose(v);
    const T=root.MMTexlib; if(T&&T._loadPage) T._loadPage(true);
    return v; }); }

function sync(){
  if(typeof document==='undefined'||!$('mzt-row')) return;
  const v=current(), off=flashOff()||masterOff(), sel=v||'stock', lib=!!libId(v);
  const row=$('mzt-row'); row.classList.toggle('mzt-off',off); if(off) row.setAttribute('inert',''); else row.removeAttribute('inert');
  const lb=$('mzt-lib'); if(lb){ lb.classList.toggle('on',!!v); lb.dataset.choice=sel; }
  const mc=String(raw('tracer-muzzle-color')||'#FFC46B');
  const pic=v?picture(v):null, sw=$('mzt-swatch');
  const face=pic&&pic.url?(pic.mask?`<i class="mzt-tint" style="background-color:${esc(mc)};-webkit-mask-image:url('${pic.url}');mask-image:url('${pic.url}')"></i>`:`<img src="${pic.url}" alt="">`):(v?'<i class="mzt-wait"></i>':'<b>GTA</b>');
  const fk=(v||'stock')+'|'+(pic&&pic.url?pic.url.length+':'+pic.url.slice(-24):'')+'|'+(pic&&pic.mask?mc:'own');
  if(sw.dataset.k!==fk){ sw.dataset.k=fk; sw.innerHTML=face; sw.classList.toggle('mzt-stock',!v); }
  sw.dataset.choice=v||'stock';
  $('mzt-name').textContent=nameOf(v);
  $('mzt-sub').textContent=!v?'The game\u2019s own flash':pic&&pic.missing?'Not on this PC: the pack keeps the stock flash until it is back':lib?(keepColours()?'Texture Library, its own colours':'Texture Library, tinted by the muzzle colour'):'Tinted by the muzzle colour';
  const g=glintOn(); $('mzt-glint').classList.toggle('on',g); $('mzt-glint').setAttribute('aria-checked',String(g));
  $('mzt-keep-row').hidden=!lib; const k=keepColours(); $('mzt-keep').classList.toggle('on',k); $('mzt-keep').setAttribute('aria-checked',String(k));
  const stockBtn=$('mzt-stock-btn'); if(stockBtn) stockBtn.disabled=!v&&!g&&raw(COLORS)==null; }

/* ---------------------------------------------------------------- the texture library's "muzzle" slot */
function cats(list){ const mz=list.filter(c=>!c.legacy&&/muzzle/.test(String(c.id))); const fl=list.filter(c=>!c.legacy&&CATS.indexOf(c.id)>=0); return mz.concat(fl); }
/* 1.8.3: Stock and the three built-in pictures, above the picker's grid (their faces are the export's own pictures) */
function builtins(){ const v=current(); loadLooks();
  const mc=esc(String(raw('tracer-muzzle-color')||'#FFC46B'));
  const fh=u=>u?`<span class="txl-face"><i class="mzt-tint" style="background-color:${mc};-webkit-mask-image:url('${u}');mask-image:url('${u}')"></i></span>`:'';   // luminance masks, as the row draws them
  return [{id:'stock',label:'Stock',sub:'GTA flash, default',stock:true,on:!v}].concat(PRESETS.map(p=>{ const u=(st.pics[p[0]]||{}).url||''; return {id:p[0],label:p[1],sub:p[2],url:u,faceHtml:fh(u),on:v===p[0]}; })); }
function register(){ const T=root.MMTexlib; if(!T||typeof T.virtualSlot!=='function') return false;
  T.virtualSlot('muzzle',{cats,colourKey:'tracer-muzzle-color',hint:HINT,title:'Muzzle flash',
    lead:'Pick the muzzle flash picture: Stock, a built-in look, a flash look from the library, or your own PNG.',
    choice:()=>{ const id=libId(); return id?{category:CATS[0],id,tint:'',opacity:100}:null; },
    write:val=>choose(val&&val.id?LIB+val.id:null),
    builtins, pickBuiltin:id=>choose(id==='stock'?null:id),
    none:()=>{ const v=current(), pr=PRESETS.find(p=>p[0]===v); return pr?{name:pr[1],sub:'Built in, tinted by the muzzle colour',url:(st.pics[pr[0]]||{}).url||''}:{name:'Stock (GTA)',sub:'The game\u2019s own flash'}; }});
  return true; }

/* 1.8.9: drawing the built-in pictures takes the app most of a second, so it waits for the loading screen to leave. A design that has a look or
   the glint asks at once (picture, svg, flash). */
function afterStart(f){ if(document.getElementById('sl')) root.addEventListener('startuploader:hidden',()=>setTimeout(f,0),{once:true}); else f(); }
function init(){ register(); if(!build()) return; afterStart(loadLooks); sync(); const v=current(); if(v) picture(v); }
register();          // texlib-picker.js loads first (index.html order): the Library tile works from the first click
const m=M();
if(m&&typeof m.hook==='function'){
  m.hook('init',()=>{ init(); });
  m.hook('renderTracers',id=>{ if(!st.built){ init(); return; } if(id==null||KEYS.indexOf(id)>=0||id==='tracer-muzzle-color'||id==='tracer-muzzle-flash'||id==='tracer-master'){ const v=current(); if(v) picture(v); sync(); } });
}
root.MMMuzzleTex={TEX,GLINT,COLORS,PRESETS,clean,current,choose,setGlint,setKeep,reset,keepColours,libId,picture,svg,flash,opacity,sync,build,register,addData,cats,_st:st};
if(typeof module!=='undefined'&&module.exports) module.exports=root.MMMuzzleTex;
})(typeof window!=='undefined'?window:globalThis);
