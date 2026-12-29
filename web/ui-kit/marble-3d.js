/* 3D shapes (modmaker/marble_3d.py) in two places: Marbles (html: the falling pieces: Flat and the built-in shapes, size, look) and the
   Name tag step (tagTop: what hovers above the head; tagHtml: the shape, color, look, size, spin). Never both: marble_3d.ONE_SHAPE.
   The host reads the model, answers getPluginInfo().marble3d and writes the pack; this file draws the choices, sends the
   dropped file and gives the preview the shape's triangles (preview-sim/marble3d-sim.js). Nothing is drawn unless the
   host says the feature is on. Public: window.MMMarble3d = {init, html, refresh, solid, tagTop, tagHtml, tagMode, tagShape, tagOff}. Import shows only when the host offers it:
   it is off as the app comes (marble_3d.IMPORT_DEFAULT). A design that has a model of its own keeps it either way (model). */
'use strict';
(function(){
const MAX_FILE=20*1024*1024;                                         // = model_import.MAX_BYTES
const TOO_BIG='That model is too big (max 20 MB). Make it smaller and add it again.';
/* said before a file is dropped (1.9.1). = marble_mesh.HEAVIEST, model_import.MAX_BYTES and MAX_SOURCE_TRIS */
const LIMIT='3D models: up to 544 triangles in game. Bigger ones are simplified, so detail can be lost.', FILE_LIMIT='The file itself: up to 20 MB and 100,000 triangles.';
const OFF='Your own 3D models are not in this version. Pick a shape from the 3D library.';      // = marble_3d.NOT_READY
const imports=()=>!!(info&&info.shapes.some(s=>s.id==='custom'));
const UP=()=>!!(window.MMUiPreview&&MMUiPreview.on());
const ONE_FILE='Add one model at a time.';
let api=null, info=null, error='', busy=false, seen='', asked=0;
const M=()=>window.MM||null;
const params=()=>((M()&&M().S)||{}).params||{};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* the customer's model in use: its picture, Rotate 90° and what the host says about it. With the import off: one line, and the way to the library */
const made=link=>`<div class="bfx-cap" data-m3-made="1">Made with your own 3D model.${info.ask?'':' It still works and exports as it is.'}${link?` <button type="button" class="link" ${link}>Replace with a library shape</button>`:''}</div>`;
function model(link){ const on=imports();
  return `<div class="m3-model" role="status"><img src="${esc(info.pictureUrl)}" alt=""><span><b>${esc(info.model)}</b>${on?`<small>${count(info.before)}${+info.before===+info.triangles?'':' → '+count(info.triangles)} triangles</small>`:''}</span>`+
    `<button type="button" class="btn sm" data-m3-turn="1"${busy?' disabled':''}>Rotate 90°</button></div>`+(on?'':made(link))+
    (on&&info.sides?`<div class="bfx-cap" data-m3-sides="1">${esc(info.sides)}</div>`:'')+
    (info.ask?`<div class="bfx-why" role="alert">${on?esc(info.says):'A lot of its detail is lost.'} <button type="button" class="link" data-m3-keep="1">Use it anyway</button></div>`:on&&info.says?`<div class="bfx-cap" data-m3-says="${esc(info.grade)}">${esc(info.says)}</div>`:''); }
function drop(){ if(!imports()) return info.model&&info.pictureUrl?model():'';
  let h=`<div class="drop dz sgn-drop" data-m3-drop="1" role="button" tabindex="0" aria-label="Import 3D Model: drop a GLB or OBJ file, or choose one"${busy?' aria-busy="true"':''}>`+
    `<b>${busy?'Simplifying your model…':info.model?'Drop another model':'Import 3D Model'}</b>${busy?' <span class="sgn-or">A big one can take up to a minute.</span>':` <span class="sgn-or">${info.model?'':'Drop a GLB or OBJ file, '}or <button type="button" class="link" data-m3-pick="1">Choose file</button></span>`}</div><div class="bfx-cap" data-m3-rights="1">Only use models you have the right to use.${UP()?` ${LIMIT} ${FILE_LIMIT}`:''}</div>`;
  if(info.model&&info.pictureUrl) h+=model();
  else if(!info.note) h+='<div class="bfx-cap">We center it, size it, simplify it and stand it up for you. Colors and pictures in the file are not used. '+(onTag()?'Nothing hovers':'The marbles stay flat')+' until you add one.</div>';
  return h; }
const count=n=>String(Math.round(+n||0)).replace(/\B(?=(\d{3})+$)/g,',');
const solid=()=>!!(info&&info.shape!=='off'&&(info.shape!=='custom'||info.model));
/* The Name tag step's three choices, read from the design: m3d-move = hover is a shape above the head, sign-on the flat tag. */
const onTag=()=>!!info&&params()['m3d-move']==='hover';
const tagMode=()=>!onTag()?'flat':params()['sign-on']===false?'shape':'both';
const tagShape=()=>{ if(!onTag()||!solid()) return ''; const s=info.shapes.find(x=>x.id===info.shape); return info.shape==='custom'?info.model:s?s.label:''; };
const cm=v=>String(+(+v).toFixed(1));
function size(){ const s=info.size; if(!s) return '';
  return `<div class="bfx-range"><div class="bfx-row"><span class="bfx-lab">Size</span><span class="bfx-val"><output id="m3-cm">${cm(s.cm)}</output><span class="bfx-unit">cm</span></span></div>`+
    `<div class="bfx-rt"><input type="range" data-m3-size="1" min="${s.min}" max="${s.max}" step="${s.step}" value="${s.cm}" aria-label="Size in centimeters"></div></div>`; }
function looks(){ if(!info.looks) return '';
  return `<div class="bfx-row"><span class="bfx-lab">Look</span><span class="bfx-seg" role="radiogroup" aria-label="Look">${info.looks.map(l=>`<button type="button" role="radio" data-m3-look="${esc(l.id)}" aria-checked="${l.id===info.look}" class="${l.id===info.look?'on':''}">${esc(l.label)}</button>`).join('')}</span></div>`; }
/* The shape above the head is one big piece that flies like the 3D name tag (modmaker/hover_3d.py) */
const UNIT={size:' cm',speed:' degrees a second',life:' s',height:' m'};
const says=(id,v)=>id==='height'&&window.MMTagAnchor?MMTagAnchor.label('sign-height',v):v+UNIT[id];      // Height reads as the flat name tag's does
function range(id,name){ const h=info.hover, r=h.ranges[id], k='m3d-hover-'+id;
  return `<div class="bfx-range"><div class="bfx-row"><span class="bfx-lab">${name}</span><span class="bfx-val" data-m3-shown="${k}">${esc(says(id,h[id]))}</span></div>`+
    `<div class="bfx-rt"><input type="range" data-m3-key="${k}" min="${r[0]}" max="${r[1]}" step="${r[2]}" value="${h[id]}" aria-label="${name}"></div></div>`; }
const pair=(attr,label,rows,cur)=>`<div class="bfx-row"><span class="bfx-lab">${label}</span><span class="bfx-seg" role="radiogroup" aria-label="${label}">${rows.map(([v,l])=>`<button type="button" role="radio" ${attr}="${v}" aria-checked="${v===cur}" class="${v===cur?'on':''}">${l}</button>`).join('')}</span></div>`;
/* Its movement and Spin stand as they do for the 3D name tag (nametag-3d.js) */
const hoverRows=()=>{ const h=info.hover, T=window.MMNametag3d, spin=pair('data-m3-spin','Spin',[['1','On'],['0','Off']],h.spin?'1':'0'), speed=range('speed','Spin speed');
  return range('size','Size')+(T&&T.moves?T.moves(h.moves,h.move,'data-m3-key="m3d-hover-move"','shape')+T.spins(h.moves,h.move,h.spin,spin,speed,12):spin+(h.spin?speed:''))+(h.ranges.height?range('height','Height'):'')+range('life','How long'); };      // under the list: a movement on the ground has no Height, and the list must not jump
/* Its color is kept in the marbles' color keys: the pack is made out of the marbles' rules */
const OWN=[['hs-marbles-colour3',''],['hs-marbles-mode','solid'],['hs-marbles-cmode','solid']];
const hex=v=>/^#[0-9a-f]{6}$/i.test(v||'')?String(v).toLowerCase():'#ffffff';
const colour=()=>`<div class="bfx-row"><span class="bfx-lab">Color</span><span class="m3-colour"><input type="color" data-m3-colour="1" value="${hex(info.tint||params()['hs-marbles-colour'])}" aria-label="Color of the 3D shape">`+
  `${info.tint?`<small>${info.shape==='custom'?'White':'Its own color'}</small>`:`<button type="button" class="link" data-m3-own="1">${info.shape==='custom'?'Back to white':'Its own color'}</button>`}</span></div>`;
const colourSays=()=>!info.tint?'It takes the color you picked above.':info.shape==='custom'?'It is white until you pick a color above.':'It has its own color until you pick one above.';
const img=url=>`<img src="${esc(url)}" alt="">`;
const row=list=>`<div class="m3-row" role="radiogroup" aria-label="3D shape">${list.map(s=>`<button type="button" role="radio" data-m3-shape="${esc(s.id)}" aria-checked="${s.id===info.shape}" class="m3-tile${s.id===info.shape?' on':''}">`+
      `<span class="m3-pic">${s.url?img(s.url):s.wait?'<i class="m3-wait" aria-hidden="true"></i>':s.id==='custom'?'<i class="m3-plus" aria-hidden="true"></i>':'<i class="m3-flat" aria-hidden="true"></i>'}</span><span>${esc(s.label)}</span></button>`).join('')}</div>`;
const wrong=()=>info.note||error?`<div class="bfx-why" role="alert">${esc(error||info.note)}</div>`:'';
/* 1.9.2 (app192.streetMoves, marble_3d.FALLS): how the pieces come down. The host sends the choices only while the switch is on. */
const falls=()=>info.fall?pair('data-m3-fall','Fall',info.fall.list,info.fall.now)+(info.fall.now?`<div class="bfx-cap">${info.fall.says||'Every piece turns over while it falls and ends upright on the ground.'}</div>`:''):'';
/* Marbles: falling pieces only */
function html(){
  if(!info||onTag()) return '';
  return `<div class="bfx-sec" data-m3="1"><div class="bfx-st">3D shape <small>Beta</small></div>`+row(info.shapes)+
    (info.shape==='custom'?drop():'')+
    (solid()?size()+looks()+falls()+`<div class="bfx-cap">${info.fall&&info.fall.says?'':'Every piece falls, bounces and comes to rest facing its own way. '}${colourSays()} The texture is not used. ${info.mesh?'The light in the game can differ from the preview.':'The preview shows a still picture.'}</div>`:'')+
    wrong()+'</div>'; }
/* Name tag: what hovers above the head */
const SAY={flat:'',shape:'The 3D shape is the whole name tag. No picture and no name needed.',both:'The 3D shape floats above the picture or name.'};
const grounded=()=>(((info&&info.hover)||{}).moves||[]).some(m=>m.id===info.hover.move&&m.under==='On the ground');   // 1.9.3: it moves on the ground, beside the tag (hover_3d.listed)
function tagTop(){
  if(!info||!info.hover) return '';
  const cur=tagMode();
  return pair('data-m3-tag','Above the head',[['flat','Picture or name'],['shape','3D shape'],['both','Both']],cur)+
    (SAY[cur]?`<div class="bfx-cap">${cur==='both'&&grounded()?'The 3D shape moves on the ground, the picture or name stays above the head.':SAY[cur]}</div>`:'')+(cur==='flat'&&error?wrong():''); }
function tagHtml(){
  if(!onTag()||!info.hover) return '';
  return `<div class="bfx-sec" data-m3-tagbox="1"><div class="bfx-st">3D shape <small>Beta</small></div>`+row(info.shapes.filter(s=>s.id!=='off'))+(info.shape==='custom'?drop():'')+settings()+'</div>'; }
const settings=()=>(solid()?colour()+looks()+hoverRows()+(api&&api.opacity?api.opacity():'')+'<div class="bfx-cap">One piece per kill: it plays its movement once and is gone. The light in the game can differ from the preview.</div>':
      info.shape==='off'?'<div class="bfx-why" role="status">Pick a 3D shape.</div>':'')+
    wrong();
/* UI preview: the 3D Library in the Name tag step (ui-preview-tag.js), under 3D Shape: Import 3D Model, the customer's
   model, the shapes. What the picked one needs follows only while it is the tag. The step's drop zone takes the file. */
let find='';
const hit=name=>!find||String(name).toLowerCase().indexOf(find)>=0;
function shelf(){
  if(!info||!info.hover) return '';
  const own=info.shapes.find(s=>s.id==='custom'), now=onTag();
  const cell=(attr,name,pic,on)=>`<button type="button" ${attr} data-m3-name="${esc(name)}" title="${esc(name)}"${hit(name)?'':' hidden'} class="m3-tile${on?' on':''}"><span class="m3-pic">${pic}</span><span>${esc(name)}</span></button>`;
  const pick=(s,name,url)=>cell(`role="radio" data-m3-shape="${esc(s.id)}" aria-checked="${now&&s.id===info.shape}"`, name, url?img(url):s.wait?'<i class="m3-wait" aria-hidden="true"></i>':'<i class="m3-flat" aria-hidden="true"></i>', now&&s.id===info.shape);
  return `<div class="bfx-sec" data-m3-tagbox="1" data-uip-slot="1"><div class="bfx-st">3D Shapes <small>Beta</small></div><input class="field uip-find" type="search" data-m3-find="1" value="${esc(find)}" placeholder="Search shapes" aria-label="Search shapes" spellcheck="false" autocomplete="off">`+
    `<div class="m3-row" role="radiogroup" aria-label="3D shape">${own?cell('data-uip-pick="3d"','Import 3D Model','<i class="m3-plus" aria-hidden="true"></i>',false):''}${own&&info.model?pick(own,info.model,own.url||info.pictureUrl):''}`+
    `${info.shapes.filter(s=>s.id!=='off'&&s.id!=='custom').map(s=>pick(s,s.label,s.url)).join('')}</div>`+
    (now?(info.shape==='custom'&&info.model&&info.pictureUrl?model('data-m3-library="1"')+(own?'<div class="bfx-cap" data-m3-rights="1">Only use models you have the right to use.</div>':''):'')+settings():'')+'</div>'; }
function onFind(e){ const q=at(e,'[data-m3-find]'); if(!q) return; e.stopPropagation(); find=q.value.trim().toLowerCase();
  document.querySelectorAll('#bfx [data-m3-name]').forEach(b=>{ b.hidden=!hit(b.dataset.m3Name); }); }
/* the Library (library-picker.js) hosts the shapes: the card then has what a picked shape needs, and no row of shapes.
   spinRow = the Marbles card's own Spin. */
function controls(spinRow){
  if(!info||onTag()) return '';
  const why=error||info.note;
  return `<div class="bfx-sec" data-m3="1">`+(info.shape==='custom'&&info.model&&info.pictureUrl?model('data-txl-open="marbles"'):'')+(solid()?looks()+size()+falls()+(spinRow||''):'')+(info.shape==='custom'&&!info.model?drop():'')+
    (why?`<div class="bfx-why" role="alert">${esc(why)}</div>`:'')+'</div>'; }
const mark=()=>{ const p=params(); return [p['m3d-shape'],p['m3d-model'],p['m3d-size'],p['m3d-look'],p['m3d-turn'],p['m3d-keep'],p['m3d-fall'],p['hs-marbles-move'],...Object.keys(p).filter(k=>/^(m3d-(move|hover-)|tag3d-|sign-(on|height|scale)|timing-rise)/.test(k)).sort().map(k=>k+p[k]),p['hs-marbles-colour'],p['hs-marbles-colour2'],p['hs-marbles-cmode'],p['hs-marbles-spin'],p['hs-marbles-colour-kind'],p['hs-marbles-mode'],p['hs-marbles-colour3']].map(v=>v==null?'':String(v)).join('|'); };
const moveOf=i=>i&&i.hover&&i.hover.on?i.hover.move:'';
async function refresh(){
  const m=M(), sim=window.MMMarble3dSim; seen=mark();
  if(!m||!m.bridge||typeof m.bridge.getPluginInfo!=='function') return null;
  const turn=++asked; let got=null;
  try{ const r=await m.bridge.getPluginInfo(); got=r&&r.on&&r.on.marble3d===true&&r.marble3d?r.marble3d:null;
    if(r&&typeof r.naturalMotion==='boolean') window.MMNatural=r.naturalMotion; }catch(e){ got=null; }   // the host's developer switch only (no customer option)
  if(turn!==asked) return info;                 // a newer question is out: its answer counts
  const was=info; info=got;
  if(info) info.shapes.forEach(s=>{ if(!s.url&&pics[s.id]) Object.assign(s,{url:pics[s.id],wait:false}); });
  if(sim) sim.set(info);
  if(!was&&!info) return null;                  // not in this build
  if(api&&api.render) api.render();
  keepRow(); fill();
  try{ if(m.preview&&m.preview.dirty) m.preview.dirty(); }catch(e){}
  if(was&&(was.pictureUrl!==(info&&info.pictureUrl)||moveOf(was)!==moveOf(info))&&m.replay) Promise.resolve(m.replay()).catch(()=>{});
  return info; }
// The host draws the row's pictures after the page call (modmaker/shape_pictures.py): each goes into its tile when it is ready.
const pics={}; let filling=false;
// 1.9.2: not while the loading screen is up, nobody sees them then and the drawing holds up its emblem.
function afterStart(f){ if(typeof document!=='undefined'&&document.getElementById&&document.getElementById('sl')) window.addEventListener('startuploader:hidden',()=>setTimeout(f,0),{once:true}); else f(); }
function fill(){ if(filling||!info||!info.shapes.some(s=>s.wait)) return; filling=true; afterStart(()=>setTimeout(more,60)); }
async function more(){
  const ids=info?info.shapes.filter(s=>s.wait).map(s=>s.id):[], m=M(); let r=null;
  if(ids.length&&m&&m.bridge&&m.bridge.getShapePictures) try{ r=await m.bridge.getShapePictures(ids); }catch(e){ r=null; }
  const got=(r&&r.pictures)||{};
  for(const id of Object.keys(got)){ pics[id]=got[id]; const s=info&&info.shapes.find(x=>x.id===id); if(!s) continue; s.url=got[id]; s.wait=false;
    const at=typeof document==='undefined'?null:document.querySelector(`#bfx [data-m3-shape="${id}"] .m3-pic`); if(at) at.innerHTML=img(got[id]); }
  if(r&&r.waiting) setTimeout(more,250); else filling=false; }
async function answer(ask){
  if(busy) return; busy=true; error=''; if(api&&api.render) api.render();
  let r=null; try{ r=await ask(); }catch(e){ r=(e&&e.data)||null; }   // app.js throws a refusal and keeps the host's answer on .data
  busy=false;
  if(!r||r.ok===false) error=(r&&(r.error||r.reason))||'That model could not be added. Try again.';
  await refresh(); if(api&&api.render) api.render(); }
// The row scrolls by itself. The page is drawn anew after a pick: put the row back, or show the picked shape.
let rowAt=null;
function keepRow(){ if(typeof document==='undefined'||!document.querySelector) return; const row=document.querySelector('#bfx .m3-row'), on=row&&row.querySelector('.on'); if(!row) return;
  if(rowAt!=null) row.scrollTop=rowAt; else if(on&&on.offsetTop!=null) row.scrollTop=Math.max(0,on.offsetTop-row.offsetTop-row.clientHeight/2); }
async function write(k,v){ const row=document.querySelector('#bfx .m3-row'); if(row) rowAt=row.scrollTop; error='';
  const own=k==='m3d-shape'&&v!=='off'&&v!=='custom'&&!imports()&&info&&info.shape==='custom'&&info.model;      // Import is off: Undo is the only way back to the design's own model
  let r=null; try{ if(api&&api.writeKey) r=await api.writeKey(k,v); }catch(e){ r=(e&&e.data)||null; } if(r&&r.ok===false&&r.error) error=r.error;
  if(own&&r&&r.ok!==false) M().pushHistory({kind:'all',part:true,prev:{[k]:'custom'}});
  const host=M();
  if(host&&host.bridge&&typeof host.bridge.getParams==='function'){
    let now=null; try{ now=await host.bridge.getParams(); }catch(e){ now=null; }
    if(now){ const p=params(); if(now['m3d-size']==null) delete p['m3d-size']; else p['m3d-size']=now['m3d-size']; }
  }
  await refresh(); return r; }
/* A shape taken off the head is remembered until the app closes: picking 3D shape again brings it back. */
let last='';
const START_CM=60;           // a new pick (owner, 24 Dec). A saved design without a size is still 30 cm: marble_3d.HOVER_DEFAULTS
async function tagOff(){ if(!onTag()) return; if(info.shape!=='off') last=info.shape; await write('m3d-shape','off'); await write('m3d-move','scatter'); }
async function setTag(which){
  if(which==='flat'){ await tagOff(); if(api&&api.sign) await api.sign(true); return; }
  if(!onTag()){ const r=await write('m3d-move','hover'); if(!r||r.ok===false) return; if(params()['m3d-hover-size']==null) await write('m3d-hover-size',START_CM); if(last&&info&&info.shape==='off'&&(last!=='custom'||imports()||params()['m3d-model'])) await write('m3d-shape',last); }
  if(api&&api.sign) await api.sign(which==='both');
  await refresh(); }
async function setColour(v){ const rows=v?[...OWN,['hs-marbles-colour-kind','solid'],['hs-marbles-colour-mode','tint'],['hs-marbles-colour',v.toUpperCase()]]
    :[...OWN,['hs-marbles-strobe',false],['hs-marbles-cycle',false],['hs-marbles-colour-kind','stock'],['hs-marbles-colour','#7C7C7C']];
  if(api&&api.writeMany) await api.writeMany(rows.filter(([k,x])=>x!==false||params()[k])); await refresh(); }
const read=f=>new Promise((ok,no)=>{ const rd=new FileReader(); rd.onload=()=>ok({name:f.name,dataUrl:String(rd.result||'')}); rd.onerror=no; rd.readAsDataURL(f); });
async function add(list){
  const files=[...(list||[])]; if(!files.length) return;
  const refused=!imports()?OFF:files.length>1?ONE_FILE:(files[0].size||0)>MAX_FILE?TOO_BIG:'';
  if(refused){ error=refused; if(api&&api.render) api.render(); return; }
  await answer(async()=>{ const f=await read(files[0]); f.dataUrl='data:application/octet-stream;base64,'+f.dataUrl.split(',')[1]; return M().bridge.addMarbleModel([f]); }); }
const pick=async()=>{ if(imports()) return answer(()=>M().bridge.pickMarbleModel()); error=OFF; if(api&&api.render) api.render(); };
const at=(e,sel)=>{ const t=e.target&&e.target.closest?e.target.closest(sel):null; return t&&t.closest('#bfx')?t:null; };
async function onClick(e){
  const b=at(e,'[data-m3-shape],[data-m3-look],[data-m3-drop],[data-m3-turn],[data-m3-keep],[data-m3-tag],[data-m3-own],[data-m3-spin],[data-m3-fall],[data-m3-library]'); if(!b) return;
  e.preventDefault(); e.stopPropagation(); if(busy) return;
  if(b.dataset.m3Drop) return void pick();
  if(b.dataset.m3Library){ const f=document.querySelector('#bfx [data-m3-find]'); if(f){ f.scrollIntoView({block:'center'}); f.focus({preventScroll:true}); } return; }
  if(b.dataset.m3Shape&&b.closest('[data-uip-slot]')&&window.MMUiPreviewTag) return void MMUiPreviewTag.shape(b.dataset.m3Shape);
  if(b.dataset.m3Tag) return void setTag(b.dataset.m3Tag);
  if(b.dataset.m3Own) return void setColour('');
  const d=b.dataset, [k,v]=d.m3Turn?['m3d-turn',((+info.turn||0)+1)%(+info.turns||6)]:d.m3Keep?['m3d-keep',info.file]:d.m3Look?['m3d-look',d.m3Look]:d.m3Spin?['m3d-hover-spin',d.m3Spin==='1']:d.m3Fall!=null?['m3d-fall',d.m3Fall]:['m3d-shape',d.m3Shape];
  await write(k,v); }
function onHover(e){ const r=at(e,'[data-m3-key]'); if(!r) return; e.stopPropagation(); const k=r.dataset.m3Key; if(r.tagName==='SELECT'){ if(e.type==='change') write(k,r.value); return; }
  const o=document.querySelector(`[data-m3-shown="${k}"]`);
  if(o) o.textContent=says(k.slice(10),+r.value);
  const m=M(), sim=window.MMMarble3dSim; if(k==='m3d-hover-size'&&sim&&sim.resize){ sim.resize(+r.value); try{ if(m&&m.preview&&m.preview.dirty) m.preview.dirty(); }catch(err){} }
  if(e.type==='change') write(k,+r.value); }
function onColour(e){ const r=at(e,'[data-m3-colour]'); if(!r) return; e.stopPropagation(); setColour(r.value); }
function onSize(e){ const r=at(e,'[data-m3-size]'); if(!r) return; e.stopPropagation();
  const o=document.getElementById('m3-cm'); if(o) o.textContent=cm(r.value);
  if(e.type==='change'&&api&&api.writeKey) Promise.resolve(api.writeKey('m3d-size',+r.value)).then(refresh); }
function onKey(e){ if((e.key==='Enter'||e.key===' ')&&e.target&&e.target.dataset&&e.target.dataset.m3Drop&&at(e,'[data-m3-drop]')){ e.preventDefault(); if(!busy) pick(); } }
function onDrag(e){ const z=at(e,'[data-m3-drop]');
  document.querySelectorAll('[data-m3-drop].over').forEach(x=>{ if(x!==z||e.type==='drop') x.classList.remove('over'); });
  if(!z) return; e.preventDefault();
  if(e.type!=='drop'){ z.classList.add('over'); return; }
  e.stopPropagation(); add(e.dataTransfer&&e.dataTransfer.files); }
/* Another design is open. The host says nothing about a 3D setting that design does not have, and the page would go on with the last one's shape or model. */
async function opened(){ last=''; const was={...params()}; let now=null; try{ now=await M().bridge.getParams(); }catch(e){}
  const p=params(); if(now) Object.keys(p).forEach(k=>{ if(k.startsWith('m3d-')&&now[k]==null&&p[k]===was[k]) delete p[k]; });      // what was picked meanwhile stays
  await refresh(); }
function init(a){
  api=a||null;
  if(!init.wired&&typeof document!=='undefined'&&document.addEventListener){ init.wired=true;
    document.addEventListener('click',onClick,true); document.addEventListener('keydown',onKey,true); document.addEventListener('change',onColour,true); document.addEventListener('input',onFind,true); ['input','change'].forEach(t=>{ document.addEventListener(t,onSize,true); document.addEventListener(t,onHover,true); });
    ['dragenter','dragover','drop'].forEach(t=>document.addEventListener(t,onDrag,true));
    const m=M(); let wait=0;
    if(m&&m.hook){ m.hook('derived',()=>{ if(!info||mark()===seen) return; clearTimeout(wait); wait=setTimeout(()=>{ if(mark()!==seen) refresh(); },150); }); m.hook('designLoaded',opened); } }
  return refresh(); }
window.MMMarble3d={LIMIT, FILE_LIMIT, OFF, imports, shelf, init, html, refresh, solid, tagTop, tagHtml, tagMode, tagShape, tagOff, setTag, onTag, controls, info:()=>info, write, add, pick, problem:()=>error, busy:()=>busy, clear(){ error=''; }};
})();
