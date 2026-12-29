/* Animated name tag (modmaker/tag_flipbook.py): the "Animation" part of the Name tag step, under "Your tag".
   Off | Auto style (we animate the tag picture) | My frames (the customer's pictures, or one GIF). The host does the
   work and answers getPluginInfo().tagFlipbook; this file draws the choices, sends the drops and gives the preview the
   finished animation (preview-sim/tag-flipbook-sim.js). Nothing is drawn unless the host says the feature is on.
   Auto style is a flat grid with a tile for each effect: the customer's own picture, still at rest, playing under the mouse, with the key
   focus and while it is the one in use (tag-flipbook.css). The host draws the tiles, and a new effect, beside the window and says wait
   until it has them: the page asks again, and the preview keeps what it shows.
   Where Animated is a kind of its own (ui-preview-tag.js: one drop box for every file) My frames is not offered beside it; a design that has it keeps it.
   Public: window.MMTagFlipbook = {init, html, refresh, offer}. */
'use strict';
(function(){
const MODES=[['off','Off'],['style','Auto style'],['frames','My frames']];
const SPEEDS=[['normal','Normal'],['slow','Slow'],['slower','Slower']];
const TIMES=[['1','1× (Play once)'],['2','2×'],['3','3×'],['4','Fast loop (4×)']], LASTS=1.8;      // as for a clip (anim-tag-clip.js); how long a tag is there
const MAX_FILES=64, MAX_TOTAL=32*1024*1024, MAX_FILE=8*1024*1024;      // = tag_flipbook.MAX_*
const TOO_MUCH='That is too much at once (max 64 files, 32 MB).';
const TOO_BIG='One of those files is too big (max 8 MB each). Make it smaller and add it again.';
const NO_TAG='Add a name tag picture first.';
const TOLD=['mode','style','speed','plays','frames','scale','sheetUrl'];
let api=null, info=null, error='', busy=false, seen='', asked=0;
let going=null, writes=0, told=null, later=0, tries=0, painted='';      // going: what was clicked, until the host has it. told: what the preview plays
const M=()=>window.MM||null;
const S=()=>{ const m=M(); return (m&&m.S)||{}; };
const params=()=>S().params||{};
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function hasPicture(){ const s=S().sign; return !!(s&&(s.name||s.rawUrl||s.cutoutUrl)); }
const draw=()=>{ if(api&&api.render) api.render(); };
const now=k=>going&&('tagfb-'+k) in going?going['tagfb-'+k]:info[k];
function seg(label, attr, rows, cur, off){
  return `<span class="bfx-seg" role="group" aria-label="${esc(label)}">${rows.map(([id,text])=>
    `<button type="button" ${attr}="${esc(id)}" aria-pressed="${id===cur}" class="${id===cur?'on':''}"${off?' disabled':''}>${esc(text)}</button>`).join('')}</span>`; }
/* The pictures of the tiles stand in one rule: they are large, and the HTML of the card is compared on every change. all: the host's, a row
   for each effect. Until they are there every tile shows the name tag picture itself. */
const link=u=>`url("${String(u).replace(/["\\\n\r\f]/g,'')}")`;
function paint(all){
  const s=S().sign||{}, own=s.bgRemoved&&s.cutoutUrl||s.rawUrl||s.cutoutUrl||'', css=all?`.tfx-face i{background-image:${link(all)}}`:own?`.tfx-face{background-image:${link(own)}}`:'';
  if(css===painted) return; painted=css;
  let el=document.getElementById('tfx-pictures'); if(!el){ el=document.createElement('style'); el.id='tfx-pictures'; document.head.append(el); }
  el.textContent=css; }
function styles(){
  const none=!hasPicture(), cur=none?'':now('style'), plays=+now('plays')||0, all=!none&&(info.tiles||{}).url||''; if(!none) paint(all);
  return `<div class="tfx${none?' tfx-none':all?' tfx-ready':''}${info.styles.length>12?' tfx-16':''}" role="radiogroup" aria-label="Animation style">${info.styles.map((s,row)=>{ const on=s.id===cur;
    return `<button type="button" role="radio" data-fb-style="${esc(s.id)}" aria-checked="${on}" class="tfx-tile${on?' on':''}" style="--row:${row};--rest:${+s.still||0};--t:${+(LASTS/(on&&plays||+s.plays||1)).toFixed(3)}s"${none?' disabled':''}>`+
      `<span class="tfx-face"><i></i></span><span>${esc(s.label)}</span></button>`; }).join('')}</div>`+
    (none?'':`<div class="bfx-row"><span class="bfx-lab">Playback</span>${seg('How often it plays','data-fb-plays',TIMES,String(plays||1))}</div>`)+
    `<div class="bfx-cap">${none?NO_TAG:'We animate your name tag picture for you.'}</div>`+(!none&&info.note&&info.note!==NO_TAG?`<div class="bfx-why" role="alert">${esc(info.note)}</div>`:''); }
function frames(){
  const n=info.frames||0;
  let h=`<div class="drop dz sgn-drop" data-fb-drop="1" role="button" tabindex="0" aria-label="Drop 2 or more pictures, or a GIF, or choose files"${busy?' aria-busy="true"':''}>`+
    `<b>${busy?'Working on your pictures…':'Drop 2 or more pictures, or a GIF'}</b>${busy?'':' <span class="sgn-or">or <button type="button" class="link" data-fb-pick="1">Choose files</button></span>'}</div>`+
    `<div class="bfx-cap">We line them up, resize them and set the speed for you.</div>`;
  if(n) h+=`<div class="bfx-cap" role="status"><b>Using ${n} frames.</b>${info.note?' '+esc(info.note):''}</div>`+
    `<div class="bfx-row"><span class="bfx-lab">Speed</span>${seg('Animation speed','data-fb-speed',SPEEDS,info.speed)}</div>`;
  else if(info.note) h+=`<div class="bfx-cap" role="status">${esc(info.note)}</div>`;
  return h; }
const modes=()=>MODES.filter(([id])=>id!=='frames'||info.mode==='frames'||!(window.MMUiPreview&&window.MMUiPreview.on()&&window.MMTagClip&&window.MMTagClip.on()));
function html(){
  if(!info||params()['sign-on']===false) return '';
  const mode=now('mode');
  return `<div class="bfx-sec" data-fb="1"><div class="bfx-st">Animation <small>Beta</small></div><div class="bfx-row">${seg('Name tag animation','data-fb-mode',modes(),mode)}</div>`+
    (mode==='style'?styles():mode==='frames'?frames():'')+(error?`<div class="bfx-why" role="alert">${esc(error)}</div>`:'')+'</div>'; }
/* what the animation is made of: when any of it changes (a new picture, Undo, a loaded design) the host is asked again */
function mark(){ const p=params(), s=S().sign||{}, tail=u=>u?String(u).length+String(u).slice(-40):'';
  return [p['tagfb-mode'],p['tagfb-style'],p['tagfb-plays'],p['tagfb-speed'],p['tagfb-frames'],p['sign-on'],s.bgRemoved,tail(s.rawUrl),tail(s.cutoutUrl)].map(v=>v==null?'':String(v)).join('|'); }
async function refresh(play){
  const m=M(), sim=window.MMTagFlipbookSim; seen=mark();
  if(!m||!m.bridge||typeof m.bridge.getPluginInfo!=='function') return null;
  const turn=++asked; let got=null;
  try{ const r=await m.bridge.getPluginInfo(); got=r&&r.on&&r.on.tagFlipbook===true&&r.tagFlipbook?r.tagFlipbook:null; }catch(e){ got=null; }
  if(turn!==asked) return info;                 // a newer question is out: its answer counts
  const was=info, late=!!(got&&got.wait); info=late&&was?{...got,frames:was.frames,scale:was.scale,sheetUrl:was.sheetUrl,tiles:was.tiles}:got;
  again();
  if(!was&&!info){ if(sim) sim.set(null); return null; }                // not in this build
  draw();
  if(late||told&&info&&TOLD.every(k=>told[k]===info[k])) return info;   // nothing new for the preview: it is still being drawn, or only the tiles have come
  const before=told; told=info; if(sim) sim.set(info);
  try{ if(m.preview&&m.preview.dirty) m.preview.dirty(); }catch(e){}
  if(play!==false&&['sheetUrl','plays'].some(k=>(before&&before[k])!==(info&&info[k]))&&m.replay) Promise.resolve(m.replay()).catch(()=>{});
  return info; }
/* asked again until the host has drawn it, each time a little later. After half a minute the still pictures stay */
function again(){ clearTimeout(later); if(!info||!(info.wait||info.tiles&&info.tiles.wait)) tries=0; else if(tries<30) later=setTimeout(()=>refresh(),Math.min(2000,120*Math.pow(1.2,tries++))); }
/* What one click changes is one step of Undo. It is seen at once, before the host has drawn anything */
async function write(pairs){
  const mine=++writes, keys=Object.keys(pairs), T=window.MMUiPreviewTag; error=''; going={...going,...pairs}; draw();
  const all=async()=>{ for(const k of keys) if(api&&api.writeKey) await api.writeKey(k,pairs[k]); return ''; };
  if(keys.length>1&&T&&T.step) await T.step(all); else await all();
  await refresh(); if(mine===writes){ going=null; draw(); } }
/* an effect brings the speed it looks best at, unless the customer has chosen another one */
const best=id=>+(info.styles.find(s=>s.id===id)||{}).plays||0;
const speed=id=>{ const has=+now('plays')||0, to=best(id); return to&&to!==has&&(!has||has===best(now('style')))?{'tagfb-plays':to}:{}; };
/* a picture was dropped while Animated was open (ui-preview-tag.js), so it is to move: the first effect plays, and the tiles are there for
   another one. A part of that drop, and of its step of Undo. A name tag that moves already keeps what it has. */
async function offer(){
  await refresh(false); if(!info||info.mode!=='off') return false;
  const pairs={...speed(info.style),'tagfb-mode':'style'}; for(const k of Object.keys(pairs)) await api.writeKey(k,pairs[k]);
  await refresh(); return true; }
async function answer(ask){
  if(busy) return; busy=true; error=''; draw();
  let r=null; try{ r=await ask(); }catch(e){ r=null; }
  busy=false;
  if(!r||r.ok===false) error=(r&&(r.error||r.reason))||'Those pictures could not be added. Try again.';
  await refresh(); draw(); }
const read=f=>new Promise((ok,no)=>{ const rd=new FileReader(); rd.onload=()=>ok({name:f.name,dataUrl:String(rd.result||'')}); rd.onerror=no; rd.readAsDataURL(f); });
async function add(list){
  const files=[...(list||[])]; if(!files.length) return;
  const total=files.reduce((n,f)=>n+(f.size||0),0);
  const refused=files.length>MAX_FILES||total>MAX_TOTAL?TOO_MUCH:files.some(f=>(f.size||0)>MAX_FILE)?TOO_BIG:'';
  if(refused){ error=refused; draw(); return; }
  await answer(async()=>window.MM.bridge.addTagFrames(await Promise.all(files.map(read)))); }
function pick(){ return answer(()=>window.MM.bridge.pickTagFrames()); }
const at=(e,sel)=>{ const t=e.target&&e.target.closest?e.target.closest(sel):null; return t&&t.closest('#bfx')?t:null; };
function onClick(e){
  const b=at(e,'[data-fb-mode],[data-fb-style],[data-fb-plays],[data-fb-speed],[data-fb-drop]'); if(!b||b.disabled||!info) return;
  e.preventDefault(); e.stopPropagation(); if(busy) return;
  const d=b.dataset;
  if(d.fbDrop) return void pick();
  if(d.fbMode) return void (d.fbMode!==now('mode')&&write({...(d.fbMode==='style'?speed(now('style')):{}),'tagfb-mode':d.fbMode}));
  if(d.fbStyle) return void (d.fbStyle!==now('style')&&write({...speed(d.fbStyle),'tagfb-style':d.fbStyle}));       // the speed first: the slow part is the new effect
  if(d.fbPlays) return void (+d.fbPlays!==(+now('plays')||0)&&write({'tagfb-plays':+d.fbPlays}));
  if(d.fbSpeed) write({'tagfb-speed':d.fbSpeed}); }
function onKey(e){ if((e.key==='Enter'||e.key===' ')&&e.target&&e.target.dataset&&e.target.dataset.fbDrop&&at(e,'[data-fb-drop]')){ e.preventDefault(); if(!busy) pick(); } }
function onDrag(e){ const z=at(e,'[data-fb-drop]');
  document.querySelectorAll('[data-fb-drop].over').forEach(x=>{ if(x!==z||e.type==='drop') x.classList.remove('over'); });
  if(!z) return; e.preventDefault();
  if(e.type!=='drop'){ z.classList.add('over'); return; }
  e.stopPropagation(); add(e.dataTransfer&&e.dataTransfer.files); }
function init(a){
  api=a||null;
  if(!init.wired&&typeof document!=='undefined'&&document.addEventListener){ init.wired=true;
    document.addEventListener('click',onClick,true); document.addEventListener('keydown',onKey,true);
    ['dragenter','dragover','drop'].forEach(t=>document.addEventListener(t,onDrag,true));
    const m=M(); let wait=0;
    if(m&&m.hook) m.hook('derived',()=>{ if(!info||mark()===seen) return; clearTimeout(wait); wait=setTimeout(()=>{ if(mark()!==seen) refresh(); },150); }); }
  return refresh(false); }
window.MMTagFlipbook={init, html, refresh, offer};
})();
