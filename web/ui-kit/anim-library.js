/* Animated particles that come with the app (anim-library/, modmaker/bfx_flipbook_library.py): their list, and how a tile of the
   Library's Animated tab moves. One list each for Confetti and Marbles together ("animated"), Smoke ("smoke") and Flash ("flash").
   At rest a tile is one still picture, its own file. Under the mouse, with the key focus, and while it is the one in use it plays: the
   sheet is loaded once, laid over the still and moved from picture to picture, starting with the one the still shows. Until the sheet is
   there the still stays, and it is back at once when nobody looks any more. A tile that does not play is one picture with nothing behind
   it: no timer, no animation. Reduced motion: only the stills.
   The later ones lie on our server (modmaker/bfx_flipbook_server.py) and stand after the app's own in the same lists. The app is asked for them
   when a tab with tiles is on the page, for a still when its tile is on screen, for a sheet when it is to play; what has no picture yet is an
   empty tile with its name. No server, or nothing on it: only the app's own.
   library-picker.js draws the tiles with face() and calls look() when it has drawn them.
   Public: window.MMAnimLibrary = {load, items, find, face, clip, look, still, steps, more}. */
'use strict';
(function(){
const FOLDER='anim-library/', ALL='animated', ID=/^(?!(mine|own|again|png|clip|sheet)$)[a-z0-9][a-z0-9-]{0,63}$/, FILE=/^[a-z]+\/[a-z0-9][a-z0-9-]*\.webp$/;
let rows={}, over='', far={}, changed=()=>{};           // far: the server's, by list
const clips=new Map(), live=new Map();        // tile id -> the sheet it can play; tile id -> the one that plays now
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------------------------------------------------------------- the list. The six words an ID may not be mean something else in an item's place */
const whole=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
/* the rows that are right, in order (= bfx_flipbook_library.items): one broken row never takes the others with it */
function read(doc,group){ const seen=new Set();
  return (doc&&doc.category===(group||ALL)&&Array.isArray(doc.entries)?doc.entries:[]).filter(r=>r&&ID.test(r.id)&&r.label&&FILE.test(r.source)&&FILE.test(r.thumb)&&r.columns===4&&r.rows===4&&whole(r.frames,2,16)&&whole(r.hero,1,r.frames)&&whole(r.fps,1,60)&&!seen.has(r.id)&&seen.add(r.id)); }
/* a page in the app is a file: fetch() may not read one, XMLHttpRequest may */
const get=url=>new Promise(done=>{ try{ const r=new XMLHttpRequest(); r.open('GET',url); r.onload=()=>done(r.status===200||r.status===0?r.responseText:''); r.onerror=()=>done(''); r.send(); }catch(e){ done(''); } });
async function load(groups,then){ if(then) changed=then; await Promise.all((groups||[ALL]).map(async g=>{ let doc=null; try{ doc=JSON.parse(await get(FOLDER+g+'/manifest.json')); }catch(e){} rows[g]=read(doc,g).map(r=>({...r,group:g})); })); (groups||[ALL]).forEach(g=>more(g)); }
const items=group=>{ const own=rows[group||ALL]||[], more=far[group||ALL]||[]; return more.length?own.concat(more.filter(r=>!own.some(o=>o.id===r.id))):own; }, find=(id,group)=>items(group).find(r=>r.id===String(id||'').split(':')[0])||null;
const at=r=>FOLDER+(r.group||ALL)+'/';
/* a row's still. now: it stands on the page outside the tiles, so one of the server's is asked for */
const still=(r,now)=>{ if(!r.far) return at(r)+r.thumb; if(now){ shown.add(key(r,'still')); need(r,'still'); } return pics.get(key(r,'still'))||''; };
const clip=r=>({url:r.far?pics.get(key(r,'sheet'))||'':at(r)+r.source,cols:r.columns,rows:r.rows,frames:r.frames,hero:r.hero,fps:r.fps,zoom:1,...(r.far?{far:r}:{})});

/* ---------------------------------------------------------------- the server's */
const AGAIN=60000, pics=new Map(), out=new Set(), tried=new Map(), shown=new Set();       // key -> data URL; what is being asked for; when it was asked for last; the stills outside the tiles
const key=(r,what)=>[r.group,r.id,r.version||1,what].join('/'), soon=k=>out.has(k)||Date.now()-(tried.get(k)||-AGAIN)<AGAIN;
async function ask(k,args){ out.add(k); tried.set(k,Date.now()); try{ const r=await window.MM.bridge.texlib('animated',args); return r&&r.ok?r:null; }catch(e){ return null; } finally{ out.delete(k); } }
/* fresh: with a look at the server, when the app finds that due. A minute at least between two looks */
async function more(group,fresh,now){ const g=group||ALL, k='list/'+g+(fresh?'/fresh':''); if(!rows[g]||(now?out.has(k):soon(k))) return; const r=await ask(k,{group:g,...(fresh?{fresh:true}:{})}); if(!r||!Array.isArray(r.items)) return;
  const next=read({category:g,entries:r.items.map(i=>({...i,source:'sheet/x.webp',thumb:'thumb/x.webp'}))},g).map(i=>({...i,group:g,far:true}));
  if(JSON.stringify(next)!==JSON.stringify(far[g]||[])){ far[g]=next; changed(); } }
async function need(r,what){ const k=key(r,what); if(pics.has(k)||soon(k)) return; const got=await ask(k,{group:r.group,id:r.id,what}); if(!got||!got.url) return; pics.set(k,got.url);
  if(what==='sheet'){ clips.forEach(c=>{ if(c&&c.far&&key(c.far,what)===k) c.url=got.url; }); return look(); }
  const box=sheet(); if(box) box.querySelectorAll('[data-al]').forEach(f=>{ const c=clips.get(f.dataset.al), pic=f.querySelector('img'); if(c&&c.far&&key(c.far,what)===k&&pic) pic.src=got.url; });
  if(shown.has(k)) changed(); }

/* ---------------------------------------------------------------- a tile */
/* picture: the still's address. c: what it plays {url, cols, rows, frames, hero, fps, zoom}, or null. zoom: how much larger the still is
   drawn than its cell of the sheet (a still without the sheet's clear rim) */
function face(id,picture,c){ clips.set(id,c||null); return `<span class="txl-face al-face" data-al="${esc(id)}"><img ${picture?`src="${esc(picture)}"`:''} alt="" draggable="false"></span>`; }
const place=(c,k)=>`translate(${-100*(k%c.cols)/c.cols}%,${-100*Math.floor(k/c.cols)/c.rows}%)`;
/* one round: every picture for its time, from the still's own on */
const steps=c=>Array.from({length:c.frames+1},(_v,i)=>({offset:i/c.frames,transform:place(c,(c.hero-1+i)%c.frames),easing:'steps(1,end)'}));

const calm=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):{matches:false};
const sheet=()=>document.getElementById('txl-modal');
const faceOf=id=>{ const box=sheet(); return box?[...box.querySelectorAll('[data-al]')].find(f=>f.dataset.al===id)||null:null; };
const tileOf=f=>f.closest('button');
const seen=f=>{ const g=f.closest('[data-lp-grid]'), b=g&&g.getBoundingClientRect(), r=f.getBoundingClientRect(); return !b||r.bottom>b.top-60&&r.top<b.bottom+60; };
const wanted=f=>{ if(!f||calm.matches) return false; const t=tileOf(f); return t.classList.contains('on')||f.dataset.al===over||t===document.activeElement&&t.matches(':focus-visible'); };
function drop(id){ const p=live.get(id); if(!p) return; live.delete(id); if(p.moves){ p.moves.onfinish=null; p.moves.cancel(); } const f=p.box.parentNode; if(f) f.classList.remove('al-on'); p.box.remove(); }
function start(f){ const id=f.dataset.al, c=clips.get(id), box=document.createElement('span'), pic=document.createElement('img'), p={url:c.url,box,moves:null};
  box.className='al-clip'; if(c.zoom!==1) box.style.transform=`scale(${c.zoom})`;
  pic.alt=''; pic.draggable=false; pic.style.width=c.cols*100+'%'; pic.style.height=c.rows*100+'%'; pic.style.transform=place(c,c.hero-1); pic.src=c.url;
  box.append(pic); f.append(box); live.set(id,p);
  pic.decode().then(()=>{ if(live.get(id)!==p) return; if(!wanted(faceOf(id))) return drop(id); round(id,p,pic,c); box.parentNode.classList.add('al-on'); },()=>{ if(live.get(id)===p) drop(id); }); }
/* it ends after every round and goes on only while somebody looks: a closed Library leaves nothing running */
function round(id,p,pic,c){ const time=c.frames/c.fps*1000; p.moves=pic.animate(steps(c),{duration:time});
  p.moves.onfinish=()=>{ if(!wanted(faceOf(id))) return drop(id); const end=p.moves.startTime+time; p.moves.play(); if(document.timeline.currentTime-end<time) p.moves.startTime=end; }; }
const rest=()=>[...live.keys()].forEach(id=>{ if(!wanted(faceOf(id))) drop(id); });
function look(){ const box=sheet(); let left=false; [...live].forEach(([id,p])=>{ const f=faceOf(id), c=clips.get(id);
    if(f&&(calm.matches||!c||c.url!==p.url)) return drop(id);
    if(!wanted(f)){ left=true; return; }
    if(p.box.parentNode!==f){ f.append(p.box); if(p.moves) f.classList.add('al-on'); } });         // the sheet was written anew: it goes on where it was
  if(left) requestAnimationFrame(rest);                                                             // with the next picture: a sheet written anew gives the key focus back first
  if(box) box.querySelectorAll('[data-al]').forEach(f=>{ const c=clips.get(f.dataset.al); if(c&&c.far){ if(seen(f)) need(c.far,'still'); if(!c.url&&wanted(f)) need(c.far,'sheet'); } if(c&&c.url&&!live.has(f.dataset.al)&&wanted(f)) start(f); }); }

function onOver(e){ if(!sheet()) return; const t=e.target&&e.target.closest?e.target.closest('#txl-modal button'):null, f=t&&t.querySelector('[data-al]'), id=f?f.dataset.al:''; if(id!==over){ over=id; look(); } }
function onLeave(e){ if(!e.relatedTarget&&over){ over=''; look(); } }
if(typeof document!=='undefined'&&document.addEventListener){ document.addEventListener('mouseover',onOver,true); document.addEventListener('mouseout',onLeave,true);
  ['focusin','focusout'].forEach(n=>document.addEventListener(n,()=>{ if(sheet()) look(); },true)); if(calm.addEventListener) calm.addEventListener('change',look); }

window.MMAnimLibrary={load, items, find, face, clip, look, still, steps, read, more};
})();
