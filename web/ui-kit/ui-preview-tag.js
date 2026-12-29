/* UI preview: the Name tag step (ui-preview.js; drawn only while uiPreview is on). One row, Still | Animated | 3D Shape, and one drop
   box for every kind of file. The box looks at the file itself, not only at its name, and turns the row to the right kind: PNG or JPG is
   the still picture, GIF, MP4 or WebM the animated tag, GLB or OBJ the 3D shape (only while Import 3D Model is on: MMMarble3d.imports; it
   is off as the app comes, and such a file gets one sentence). Only the panel of the open tab is drawn, and none while no tab is
   open: the 3D Library (marble-3d.js shelf) stands under 3D Shape. The tab opens with the click or the drop, before the host has answered (going).
   The kinds stay where they were (app.js, anim-tag-clip.js, marble-3d.js) and write the same design keys. Each drop and each pick is one
   step of Undo; a file that does not work leaves everything as it was.
   There is no library of flat pictures here (owner, 25 Dec): a design that holds one shows it as its picture.
   Typed names are not offered either. A design that has one, or a 3D shape above its picture, opens, plays and exports as before; the step says so.
   Public: window.MMUiPreviewTag. */
'use strict';
(function(){
const W=window, D=document, U=()=>W.MMUiPreview, M=()=>W.MM, P=()=>(M()&&M().S&&M().S.params)||{};
const m3=()=>W.MMMarble3d, an=()=>W.MMAnimNametag, clip=()=>W.MMTagClip;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KINDS=[['still','Still'],['anim','Animated <small>Beta</small>'],['3d','3D Shape <small>Beta</small>']];
const ACCEPT={still:'.png,.jpg,.jpeg,.webp',anim:'.gif,.mp4,.webm','3d':'.glb,.obj'};
const WRONG='That file does not work here. Use PNG or JPG, GIF, MP4 or WebM, GLB or OBJ.', ONE='Drop one file at a time.',
  WRONG_STILL='That file does not work here. Use PNG or JPG, GLB or OBJ.', BROKEN='That picture could not be read. Save it again as a PNG and try again.', NOT_NOW='That did not work. Try again.',
  NO_FILE='That was not a file. Save it on your PC first, then drop it here.', NOT_YET='Still reading the file before. Drop the next one when it is done.';
let said='', busy=false, reading='', going='';      // going: the tab that was just picked, until all of it is written
let doing='', next=null;                            // the press that is being written; the last one that came meanwhile
const api=()=>U().api(), sign=()=>{ const s=M().S.sign; return s&&(s.name||s.rawUrl||s.cutoutUrl)?s:null; };
const stacked=()=>m3().tagMode()==='both', shapeOnly=()=>m3().tagMode()==='shape', shown=()=>api().tagOn()||api().shapeTag();
function kind(){ if(shapeOnly()) return '3d'; if(!shown()&&P()['motion-preset']!=='firework') return ''; return P()['tagname-mode']==='animated'?'anim':'still'; }
const tab=()=>going||kind(), words3d=()=>P()['tag3d-on']===true;
/* Animated is a choice while its maker is on (the clip; the typed one only when it is offered), and in a design that has one already */
const moving=()=>{ const i=an()&&an().info('tag'); return !!i&&(U().offers('animText')||!!(clip()&&clip().on())); }, kinds=()=>KINDS.filter(([id])=>id!=='anim'||moving()||kind()==='anim');
const own3d=()=>m3().imports();
const takes=()=>!own3d()?moving()?'a picture, a GIF or a clip':'a picture':moving()?'a picture, a GIF or clip, or a 3D model':'a picture or a 3D model';
const accept=k=>ACCEPT[k]||ACCEPT.still+(moving()?','+ACCEPT.anim:'')+(own3d()?','+ACCEPT['3d']:'');
const wrong=()=>{ const t=moving()?WRONG:WRONG_STILL; return own3d()?t:t.replace(', GLB or OBJ',''); };

/* ---------------------------------------------------------------- what the file is: its first bytes; the name only gets the right ending */
async function sniff(file){
  let b; try{ b=new Uint8Array(await file.slice(0,65536).arrayBuffer()); }catch(e){ return null; }
  const has=(text,i)=>[...text].every((c,n)=>b[(i||0)+n]===c.charCodeAt(0));
  let kind='', ext='';
  if(b[0]===0x89&&has('PNG',1)) [kind,ext]=['still','png'];
  else if(b[0]===0xFF&&b[1]===0xD8&&b[2]===0xFF) [kind,ext]=['still','jpg'];
  else if(has('GIF8')) [kind,ext]=['anim','gif'];
  else if(has('RIFF')&&has('WEBP',8)){ if(!(has('VP8X',12)&&b[20]&2)) [kind,ext]=['still','webp']; }       // one that moves plays nowhere here
  else if(has('ftyp',4)){ if(!/^(avif|avis|hei|mif1|msf1)/.test(String.fromCharCode(...b.slice(8,12)))) [kind,ext]=['anim','mp4']; }    // the same box starts a phone's photo
  else if(b[0]===0x1A&&b[1]===0x45&&b[2]===0xDF&&b[3]===0xA3) [kind,ext]=['anim','webm'];
  else if(has('glTF')) [kind,ext]=['3d','glb'];
  else if(b.length&&!b.includes(0)){ const text=new TextDecoder().decode(b); if(/^\s*v\s+-?[\d.]/m.test(text)||/\.obj$/i.test(file.name||'')&&/^\s*(#|o\s|g\s|mtllib\s)/m.test(text)) [kind,ext]=['3d','obj']; }
  if(!kind) return null;
  const name=file.name||'file', stem=name.replace(/\.[a-z0-9]{1,5}$/i,'')||'file', good=ext==='jpg'?/\.jpe?g$/i:new RegExp('\\.'+ext+'$','i');
  const type={png:'image/png',jpg:'image/jpeg',gif:'image/gif',webp:'image/webp',mp4:'video/mp4',webm:'video/webm'}[ext]||'';
  return {kind, file:good.test(name)&&(!type||file.type===type)?file:new File([file],good.test(name)?name:stem+'.'+ext,{type})}; }

/* ---------------------------------------------------------------- what is drawn */
const limits=()=>!own3d()?'':`<small class="sgn-hint">${m3().LIMIT}</small>`+(tab()==='3d'?`<small class="sgn-hint">${m3().FILE_LIMIT}</small>`:'');
function zone(){
  const wait=reading==='3d'?'Simplifying your model\u2026 A big one can take up to a minute.':reading==='still'?'Reading your picture\u2026':'';
  return `<div class="drop dz sgn-drop uip-drop" data-uip-drop="1" role="button" tabindex="0" aria-label="Drop ${takes()}, or choose one"${busy?' aria-busy="true"':''}><b>Drop ${takes()}</b>`+
    `<small class="sgn-hint">PNG${moving()?' &middot; GIF, MP4 or WebM':''}${own3d()?' &middot; GLB or OBJ':''}</small>${limits()}<span class="sgn-or">or <button type="button" class="link" data-uip-pick="">Choose file</button></span></div>`+
    (wait?`<div class="bfx-cap" role="status">${wait}</div>`:'')+(said?`<div class="bfx-why" role="alert">${esc(said)}</div>`:''); }
const typed=(what,to)=>`<div class="bfx-cap" data-uip-typed="1">Made with the old typed name. It still works and exports as it is. <button type="button" class="link" data-uip-pick="${to}">Replace with a ${what}</button></div>`;
function still(b){
  const s=sign(), typing=U().offers('typedStill'), text3d=U().offers('text3d'); let h='';
  if(words3d()&&!text3d) h+=typed('picture','still')+W.MMNametag3d.controls().replace(/<div class="bfx-row"><span class="bfx-lab">Name<\/span>[\s\S]*?<\/div>/,'').replace(/<div class="bfx-row"><span class="bfx-lab">Font<\/span>[\s\S]*?<\/div>/,'');
  else if(!words3d()){
    if(typing) h+=b.source();
    else h+=`<div class="bfx-sec uip-pic${s?'':' uip-none'}">${s?'<div class="bfx-st">Your picture</div>':''}${b.slot('sign-msg')}<div${s?'':' hidden'}>${b.slot('bfx-sgn-main')}</div>${s?(s.source==='text'||s.typed?typed('picture','still'):'')+(s.source==='text'?'':b.slot('sign-cutout-group'))+b.slot('bfx-sgn-foot'):''}</div>`; }
  if(text3d) h+=W.MMNametag3d.html();
  return h+(words3d()?'':b.flip()); }
function animated(){ const over=an().info('tag'), text=U().offers('animText'), c=clip()&&clip().on();
  if(!over) return '';
  const old=!!(over.playing&&P()['tagclip-source']!=='clip');      // it plays a typed name
  if(text||!c) return an().part('text');
  return an().part(old?'old':'clip')+(old?typed('GIF or clip','anim'):''); }
function html(b){
  const k=tab(), on=!!k; let h=`<div class="bfx-row"><span class="bfx-lab">Kind</span><span class="bfx-seg uip-kinds" role="radiogroup" aria-label="What is above the head">${kinds().map(([id,label])=>`<button type="button" role="radio" data-uip-kind="${id}" aria-checked="${id===k}" class="${id===k?'on':''}">${label}</button>`).join('')}</span></div>`+zone();
  if(!on) return h;
  if(k==='3d') return h+m3().shelf();
  h+=k==='anim'?animated():still(b);
  if(!going&&stacked()) h+='<div class="bfx-cap" data-uip-stacked="1">This design also has a 3D shape above it. It still works and exports as it is. <button type="button" class="link" data-uip-unstack="1">Remove the 3D shape</button></div>';
  if(words3d()&&P()['motion-preset']!=='firework') return h+(b.place?b.place(true):'');          // the movements of a flat tag do nothing for it; Height and Opacity do
  return h+b.moves(); }

/* ---------------------------------------------------------------- what is picked */
const draw=()=>api().render();
async function setKind(k){
  if(kind()===k) return; const was=m3().tagMode();
  if(k==='3d'){ await m3().setTag('shape'); return; }
  if(was==='shape') await m3().setTag('flat'); else if(!api().tagOn()) await api().sign(true);
  const want=k==='anim'?'animated':'still';
  if((P()['tagname-mode']||'still')!==want||k==='anim') await an().setMode(want);
  if(k==='anim'&&!U().offers('animText')&&clip()&&clip().on()&&!clip().chosen()&&!an().info('tag').playing) await clip().source('clip'); }
/* One step of Undo for everything ``work`` changes, the picture too. It answers '' or what went wrong: then all of it is put back. */
async function step(work){
  const m=M(), end=m.ownStep?(await m.ownStep(true),()=>m.ownStep(false)):()=>{};
  try{ return await steps1(m,work); } finally { end(); } }
async function steps1(m,work){
  const was=await m.bridge.getParams(), pic=(sign()||{}).id||0, steps=m.S.history.slice();
  let why; try{ why=await work(); }catch(e){ why=NOT_NOW; }
  const now=await m.bridge.getParams(), prev={}, same=(a,b)=>JSON.stringify(a==null?null:a)===JSON.stringify(b==null?null:b);
  new Set([...Object.keys(was),...Object.keys(now)]).forEach(k=>{ if(!same(was[k],now[k])&&!(k==='sign-motion'&&was[k]==null)) prev[k]=was[k]==null?null:was[k]; });
  const other=((sign()||{}).id||0)!==pic, e={kind:'all',part:true,prev};      // part: only the settings named here
  if(other) e.back=()=>m.bridge.putTagBack(pic);
  m.S.history.splice(0,m.S.history.length,...steps);          // what the parts wrote down one by one is this one step
  if(why){ if(other||Object.keys(prev).length) await m.putBack(e); await Promise.all([m3().refresh(),W.MMBfxFlipbook&&MMBfxFlipbook.refresh()]); m3().clear(); if(clip()) clip().hush(); }
  else if(other||Object.keys(prev).length) m.pushHistory(e);
  return why||''; }
/* One press at a time. One that comes while the press before is still being written is done right after it: the last one counts, and none is
   written twice. While a file is being read no press is taken. */
async function working(press,to,work,what){
  if(busy){ if(!reading&&!what){ next=press===doing?null:[press,to,work]; going=to; draw(); } return; }
  busy=true; doing=press; said=''; going=to; reading=what||''; m3().clear(); draw();
  try{ said=(await step(work)).trim(); } catch(e){ said=NOT_NOW; }
  const then=next; next=null; busy=false; reading=going=''; return then?working(...then):draw(); }

/* the host's name tag takes PNG and JPG: a WebP becomes a PNG here. Read once before anything changes, so a broken one costs nothing. */
async function picture(file){
  let im; try{ im=await createImageBitmap(file); }catch(e){ return null; }
  if(!/webp$/i.test(file.type)){ im.close(); return file; }
  const c=D.createElement('canvas'); c.width=im.width; c.height=im.height; c.getContext('2d').drawImage(im,0,0); im.close();
  const b=await new Promise(ok=>c.toBlob(ok,'image/png')); return b&&new File([b],file.name.replace(/\.webp$/i,'.png'),{type:'image/png'}); }
const START={
  async still(file,from){
    const f=await picture(file); if(!f) return BROKEN;
    const typing=D.querySelector('#sign-mode [data-value="text"].on'), up=typing&&D.querySelector('#sign-mode [data-value="upload"]'); if(up) up.click();
    const only=shapeOnly(), why=await M().loadSignFile(f); if(why) return why;
    if(only) await m3().setTag('flat');
    if(words3d()) await api().writeKey('tag3d-on',false);
    await setKind('still'); if(from==='anim'&&W.MMTagFlipbook) await W.MMTagFlipbook.offer(); return ''; },      // dropped on Animated: it is to move
  async anim(file){ if(words3d()) await api().writeKey('tag3d-on',false); await setKind('anim'); if(kind()!=='anim') return m3().problem()||NOT_NOW; await clip().source('clip'); return await clip().add([file])?'':clip().problem()||' '; },      // ' ' = Stop was pressed
  async '3d'(file){ await setKind('3d'); if(kind()!=='3d') return m3().problem()||NOT_NOW; await m3().add([file]); return m3().problem(); }};
async function take(list){
  const files=[...(list||[])]; if(busy||files.length!==1){ said=busy?NOT_YET:files.length?ONE:NO_FILE; return draw(); }
  const got=await sniff(files[0]); if(busy) return take(list);        // another drop was quicker
  if(!got||got.kind==='anim'&&!moving()){ said=wrong(); return draw(); }
  if(got.kind==='3d'&&!own3d()){ said=m3().OFF; return draw(); }
  const from=kind(); await working('file',got.kind,()=>START[got.kind](got.file,from),got.kind); }
/* a shape of the 3D Library: the tag is that shape. In a design with a shape above its picture it changes that shape. */
const shape=id=>working('shape '+id,tab()!=='3d'&&stacked()?'':'3d',async()=>{ if(!stacked()) await setKind('3d'); if(m3().tagMode()==='flat') return m3().problem()||NOT_NOW; await m3().write('m3d-shape',id); return m3().problem(); });
function choose(k){ const i=D.createElement('input'); i.type='file'; i.accept=accept(k); i.onchange=()=>take(i.files); i.click(); }
const at=(e,sel)=>{ const t=U()&&U().on()&&e.target&&e.target.closest?e.target.closest(sel):null; return t&&t.closest('#bfx')?t:null; };
function onClick(e){
  const b=at(e,'[data-uip-kind],[data-uip-unstack],[data-uip-pick],[data-uip-drop]'); if(!b) return;
  e.preventDefault(); e.stopPropagation(); const d=b.dataset;
  if(d.uipKind){ if(d.uipKind!==tab()) working('tab '+d.uipKind,d.uipKind,async()=>{ await setKind(d.uipKind); return kind()===d.uipKind?'':m3().problem()||NOT_NOW; }); }
  else if(d.uipUnstack) working('unstack','',async()=>{ await m3().setTag('flat'); return ''; });
  else if(!busy) choose(d.uipPick||''); }
/* A card is drawn anew while it writes. When that happens between the mouse's down and up, what it went down on is gone and the browser sends
   no click: the same choice that stands there now is pressed then. The tabs and the shapes here, the sides and the looks of the other cards. */
let down=null;
function onPointer(e){ const b=at(e,'[data-uip-kind],[data-m3-shape],[data-lp-side],[data-m3-look],[data-c3-look]'), id=b&&JSON.stringify(b.dataset), was=down; down=e.type==='pointerdown'&&!e.button&&b?[b,id]:null;
  if(e.type==='pointerup'&&was&&b&&!was[0].isConnected&&was[1]===id) b.click(); }
function onKey(e){ if((e.key==='Enter'||e.key===' ')&&e.target&&e.target.dataset&&e.target.dataset.uipDrop&&at(e,'[data-uip-drop]')){ e.preventDefault(); if(!busy) choose(''); } }
function onDrag(e){ const z=at(e,'[data-uip-drop]'); D.querySelectorAll('[data-uip-drop].over').forEach(x=>{ if(x!==z||e.type==='drop') x.classList.remove('over'); });
  if(!z) return; e.preventDefault(); if(e.type!=='drop'){ z.classList.add('over'); return; }
  e.stopPropagation(); take(e.dataTransfer&&e.dataTransfer.files); }
D.addEventListener('click',onClick,true); ['pointerdown','pointerup'].forEach(t=>D.addEventListener(t,onPointer,true)); D.addEventListener('keydown',onKey,true); ['dragenter','dragover','drop'].forEach(t=>D.addEventListener(t,onDrag,true));
/* Undo changes the design without a press in this step: the tab of that design is open at once, not when the host has answered. Only this step's
   own tabs count: the row of the Confetti, Marbles, Smoke and Flash cards looks the same. */
function follow(){ const row=busy?[]:[...D.querySelectorAll('#bfx [data-uip-kind]')], on=row.find(b=>b.getAttribute('aria-checked')==='true'); if(row.length&&(on?on.dataset.uipKind:'')!==kind()) draw(); }
if(M()&&M().hook){ M().hook('derived',follow);
  M().hook('designLoaded',()=>{ said=''; next=null; }); }      // another design is open: the sentence and the press were about the one before
W.MMUiPreviewTag={html, kind, setKind, take, shape, step, sniff, choose, busy:()=>busy, reading:()=>reading, said:()=>said, typed:()=>!!(sign()&&sign().source==='text')};
})();
