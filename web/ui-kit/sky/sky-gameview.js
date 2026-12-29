/* ModMaker UI kit 1.7.6 (skysim): the Sky tab's sim IS the game view, as in the web UI and the website sim.
   Jay (1.7.5, Dec 14 2026): "the sky sim isn't updated like the web UI with the auto rotate skies and the new sim".

   ROOT CAUSE. The 79 degree game view (scene-themes.js open360 / draw360: perspective camera on the dome, one copy of the picture in view at a
   time, auto-rotate, Hold, drag, Day / Sunset / Dark) has been in the app since 1.7.4, but only as an overlay behind a small "360 view"
   button. The web UI Jay looked at opens it at once (?sky360=1) and the website sim shows it with its own HUD. Without a click the app's Sky tab
   kept the 1.7.3 sim (sky-real.js paint): the whole 360 degrees unrolled across the stage, all copies at once (each about 4.5x too small), the
   horizon fixed at 73.6 %, the Blood FX ped and orbs drawn over the sky.

   WHAT THIS FILE DOES (no other logic changed; scene-themes.js, sky-beta.js and sky-real.js are untouched):
   - Sky tab on screen -> the game view opens, auto-rotating (the same open360, so the picture, box maths, looks and stars stay the ones the
     1.7.4 parity tests pin against modmaker/sky_ring.py).
   - HUD gets "4 around / 8 around" (the design's own Tags around: the click goes to the panel's Tags around button, the same Q.tag.count the
     pack is built from, so the view never shows a count the pack does not have) and "Game view / All around" in place of Close.
     All around = the old flat sim, kept for checking the spacing (website mockup: "All around (sim today)"). Escape = All around too. The
     "360 view" button on the stage brings the game view back. The choice is remembered (localStorage mm-sky-view; default Game view).
   - A Look change in the panel shows that look in the view (the view otherwise keeps a look picked in its HUD for comparison).
   Nothing here goes into a pack. The pure part loads in node for tests (tests/test_176_skysim.js). */
'use strict';
(function(root){
const LS_KEY='mm-sky-view', MODES=['game','all'];
const cleanMode=m=>MODES.indexOf(m)>=0?m:'game';
/* What the Sky tab should do now. sky = the Sky tab is on screen (not the tracer view), mode = the chosen view, open = the game view is open. */
function action(sky,mode,open){ if(!sky) return null; mode=cleanMode(mode); if(mode==='game'&&!open) return 'open'; if(mode==='all'&&open) return 'close'; return null; }
/* The game view opened or closed by itself (Escape, the stage's "360 view" button) while the Sky tab is on screen: that is the new choice. */
function modeFromView(sky,open,mode){ return sky?(open?'game':'all'):cleanMode(mode); }
// the design's Tags around (sky-beta.js Q.tag.count: 4 or 8, as tagSpec() sends it to the pack)
const designCount=Q=>Q&&Q.tag&&+Q.tag.count===8?8:4;
const designLook=Q=>{ const l=Q&&Q.tag&&Q.tag.look; return l==='sunset'||l==='dark'?l:'day'; };
// t3 sky item 8: the sim has Sunset and Dark only (scene-themes.js SIM_LOOKS), so a Day design is followed on Sunset
const simLook=Q=>{ const l=designLook(Q); return l==='dark'?'dark':'sunset'; };
const api={LS_KEY:LS_KEY,action:action,modeFromView:modeFromView,designCount:designCount,designLook:designLook,simLook:simLook,cleanMode:cleanMode};
if(typeof module!=='undefined'&&module.exports) module.exports=api;
if(typeof window==='undefined'||typeof document==='undefined'){ if(root) root.MMSkyGameView=api; return; }

/* ================================================================ page side */
const $=id=>document.getElementById(id);
let mode='game'; try{ mode=cleanMode(localStorage.getItem(LS_KEY)||'game'); }catch(e){}
let hudDone=false, el=null, tick=0, lastLook=null, busy=false;
const T=()=>window.MMSceneThemes&&typeof window.MMSceneThemes.open360==='function'?window.MMSceneThemes:null;
const B=()=>window.MMSkyBeta&&window.MMSkyBeta.state?window.MMSkyBeta.state():null;
const skyOn=()=>document.body.classList.contains('sky-beta-on')&&document.body.dataset.trview!=='1';
const isOpen=()=>{ const t=T(); return !!(t&&t.is360&&t.is360()); };
function save(m){ mode=cleanMode(m); try{ localStorage.setItem(LS_KEY,mode); }catch(e){} document.body.dataset.skyView=mode; }

function sync(){ const t=T(), sky=skyOn(); if(!t||!$('preview-stage')) return;
  document.body.classList.toggle('sky-gv',sky);
  if(sky) document.body.dataset.skyView=mode; else delete document.body.dataset.skyView;
  const a=action(sky,mode,isOpen());
  busy=true; try{ if(a==='open') t.open360({tracers:false}); else if(a==='close') t.close360(); } finally{ busy=false; }
  watch(); decorate(); pills(); run(sky&&isOpen()); }

/* The game view's own element: a change of its hidden flag that this file did not make is the person's choice (Escape, the 360 button). */
function watch(){ const v=$('sky-360'); if(!v||v===el) return; el=v;
  new MutationObserver(()=>{ if(busy) return; const sky=skyOn(); if(!sky) return; const m=modeFromView(sky,isOpen(),mode); if(m!==mode) save(m); pills(); run(isOpen()); })
    .observe(v,{attributes:true,attributeFilter:['hidden']}); }

function decorate(){ const v=$('sky-360'); if(!v||hudDone) return; const hud=v.querySelector('.s360-hud'); if(!hud) return; hudDone=true;
  const auto=hud.querySelector('[data-g="auto"]');
  const cnt=document.createElement('span'); cnt.className='s360-grp s360-gv-count'; cnt.dataset.gv='count'; cnt.setAttribute('role','radiogroup'); cnt.setAttribute('aria-label','Tags around');
  cnt.innerHTML='<button type="button" role="radio" data-v="4" title="Your pack: 4 copies around the horizon">4 around</button><button type="button" role="radio" data-v="8" title="Your pack: 8 copies around the horizon">8 around</button>';
  if(auto&&auto.nextSibling) hud.insertBefore(cnt,auto.nextSibling); else hud.appendChild(cnt);
  const md=document.createElement('span'); md.className='s360-grp s360-gv-mode'; md.dataset.gv='mode'; md.setAttribute('role','radiogroup'); md.setAttribute('aria-label','Sky view');
  md.innerHTML='<button type="button" role="radio" data-v="game" title="What a player sees: 79° wide, one copy at a time">Game view</button><button type="button" role="radio" data-v="all" title="The whole sky unrolled: every copy at once, to check the spacing">All around</button>';
  hud.appendChild(md);
  cnt.addEventListener('click',e=>{ const b=e.target.closest('button[data-v]'); if(!b) return; e.stopPropagation(); setCount(+b.dataset.v); });
  md.addEventListener('click',e=>{ const b=e.target.closest('button[data-v]'); if(!b) return; e.stopPropagation(); setMode(b.dataset.v); }); }

/* Tags around goes through the panel's own button (sky-beta.js onClick: Q.tag.count + repaint), so the pack and the view read one value. */
function setCount(n){ n=n===8?8:4; const btn=document.querySelector('#sky-beta [data-tag-count="'+n+'"]');
  if(btn) btn.click(); else { const Q=B(); if(Q&&Q.tag){ Q.tag.count=n; if(window.MMSkyBeta.enter) window.MMSkyBeta.enter(); } }
  pills(); const t=T(); if(t&&isOpen()){ busy=true; try{ t.open360({tracers:false}); } finally{ busy=false; } } } // open360 on an open view = one redraw, yaw kept
function setMode(m){ save(m); sync(); if(mode==='all'){ const b=$('btn-sky-360'); if(b&&b.getClientRects().length) try{ b.focus({preventScroll:true}); }catch(e){} } }

function pills(){ const v=$('sky-360'); if(!v) return; const Q=B(), n=String(designCount(Q));
  const on=(g,val)=>v.querySelectorAll('[data-gv="'+g+'"] button').forEach(b=>{ const is=b.dataset.v===val; b.classList.toggle('on',is); b.setAttribute('aria-checked',String(is)); });
  on('count',n); on('mode',isOpen()?'game':'all'); v.dataset.view=isOpen()?'game':'all'; }

/* While the game view is up on the Sky tab: follow the panel (Look, Tags around). 4 checks a second, nothing drawn here. */
function run(on){ if(!on){ if(tick){ clearInterval(tick); tick=0; } lastLook=null; return; } if(tick) return;
  lastLook=designLook(B());
  // a change of the panel's Look (Day included) is shown; Day has no sim mode, so it is shown on Sunset (simLook)
  tick=setInterval(()=>{ if(!skyOn()||!isOpen()){ run(false); return; } const Q=B(), look=designLook(Q);
    if(look!==lastLook){ lastLook=look; const t=T(); if(t&&t.follow360) t.follow360(); }   // 1.8.6: not a click on the view's Look button (that froze the view on its own sky)
    pills(); },250); }

function start(){ new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['class','data-trview']}); sync(); }
Object.assign(api,{mode:()=>mode,setMode:setMode,setCount:setCount,sync:sync,state:()=>({mode:mode,sky:skyOn(),open:isOpen(),count:designCount(B()),look:designLook(B())})});
window.MMSkyGameView=api;
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start); else start();
})(typeof globalThis!=='undefined'?globalThis:this);
