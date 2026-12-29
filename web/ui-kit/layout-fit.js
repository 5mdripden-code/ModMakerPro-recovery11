/* 1.7.5 (Q4) fit and finish at large Windows display scales (150 / 200 %). Layout only: no setting, export or bridge call here.
   1. Slider tick labels (.tl-ticks: Thickness 50..400, Stay 0.02s..0.5s or 0.12s..1.9s for RGB): when they fit, the row is the normal
      spread row. When two would touch (150 / 200 %), .tk-thin puts each label under its own stop (tracer-look.css) and every other label
      is hidden (the first and the last always stay). The hidden ones keep their text (only visibility changes), so readers and tests
      still see all the stops.
   2. Preview stage: on a small stage (150 / 200 % scale) the overlays get the compact layout (.ov-compact, app.css): one line per group,
      smaller chips, the long label on one line with the full text on hover. Nothing is removed; every control stays reachable.
   3. MMFit.pathHTML(path): a folder path whose MIDDLE ellipsises (the drive and the last folder stay readable); the full path is the
      element's text (copy) and its title (hover).
   Public: window.MMFit = {thinTicks, fitStage, pathHTML, COMPACT}. */
(function(){
'use strict';
const COMPACT={w:460,h:240};   // stage smaller than this (CSS px) = compact overlays; 100 % is about 640 x 400, 150 % about 420 x 180
const GAP=4;                   // px a shown tick label needs from the next one
const vis=e=>e.getClientRects().length>0;
function touching(list){ for(let i=1;i<list.length;i++){ if(list[i].getBoundingClientRect().left<list[i-1].getBoundingClientRect().right+GAP) return true; } return false; }
// 1. tick labels: step 1 (all), 2 (every other), 4, ... until no two shown labels touch; the first and the last stay
function thinTicks(box){ if(!box||!vis(box)) return; const s=[...box.children];
  // the normal spread row first: when no two labels touch, it stays exactly as it was
  box.classList.remove('tk-thin'); s.forEach(e=>e.classList.remove('tk-off'));
  if(s.length<3||!touching(s)){ box.dataset.thin='0'; return; }
  box.classList.add('tk-thin'); const last=s.length-1; let step=1;
  for(;;){ s.forEach((e,i)=>e.classList.toggle('tk-off',!(i%step===0||i===last)));
    // the last label stays: if the one before it (on the step) touches it, that one goes
    const shown=s.filter(e=>!e.classList.contains('tk-off'));
    if(shown.length>2&&touching(shown.slice(-2))){ shown[shown.length-2].classList.add('tk-off'); }
    if(!touching(s.filter(e=>!e.classList.contains('tk-off')))||step>=last) break;
    step*=2; }
  box.dataset.thin=String(s.filter(e=>e.classList.contains('tk-off')).length); }
// 2. compact overlays on a small stage
function fitStage(st){ if(!st) return; const r=st.getBoundingClientRect(); if(!r.width||!r.height) return;
  const on=r.width<COMPACT.w||r.height<COMPACT.h; if(st.classList.contains('ov-compact')!==on) st.classList.toggle('ov-compact',on);
  const lab=document.getElementById('preview-label'); if(lab){ const t=lab.textContent.trim(); if(on){ if(lab.title!==t) lab.title=t; } else if(lab.title) lab.removeAttribute('title'); }
  st.querySelectorAll(':scope>.ov-top,:scope>.ov-bot').forEach(s=>{ if(!s.__fit){ s.__fit=1; s.addEventListener('scroll',()=>edges(s),{passive:true}); s.addEventListener('wheel',e=>wheel(s,e),{passive:false}); } edges(s); }); }
// a compact strip that is longer than the stage fades at the side that has more (and scrolls sideways with the mouse wheel)
function edges(s){ const c=s.closest('.ov-compact'), more=c&&s.scrollWidth>s.clientWidth+1;
  s.classList.toggle('ov-more-r',!!more&&s.scrollLeft+s.clientWidth<s.scrollWidth-1); s.classList.toggle('ov-more-l',!!more&&s.scrollLeft>1); }
function wheel(s,e){ if(!s.closest('.ov-compact')||s.scrollWidth<=s.clientWidth+1||Math.abs(e.deltaX)>Math.abs(e.deltaY)) return;
  const before=s.scrollLeft; s.scrollLeft+=e.deltaY; if(s.scrollLeft!==before) e.preventDefault(); }
// 3. middle-ellipsis path markup
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function pathHTML(path){ const p=String(path==null?'':path); const m=/^(.*[\\/])([^\\/]+[\\/]?)$/.exec(p);
  if(!m||!m[1]) return `<span class="mp-t">${esc(p)}</span>`;
  return `<span class="mp-h">${esc(m[1])}</span><span class="mp-t">${esc(m[2])}</span>`; }

let ro=null; const seen=new WeakSet();
function watch(el,fn){ if(!el||seen.has(el)) return; seen.add(el); if(ro) ro.observe(el); fn(el); }
function scan(){ document.querySelectorAll('.tl-ticks').forEach(b=>{ watch(b,thinTicks);
    if(!b.__mo){ b.__mo=new MutationObserver(()=>thinTicks(b)); b.__mo.observe(b,{childList:true,characterData:true,subtree:true}); } });
  watch(document.getElementById('preview-stage'),fitStage); }
function boot(){
  // only a new size re-fits (thinTicks and fitStage change classes, never the observed box's size, but this keeps it from ever looping)
  if(typeof ResizeObserver==='function') ro=new ResizeObserver(es=>{ for(const e of es){ const t=e.target, k=Math.round(e.contentRect.width)+'x'+Math.round(e.contentRect.height);
    if(t.__fitSize===k) continue; t.__fitSize=k; if(t.classList.contains('tl-ticks')) thinTicks(t); else if(t.id==='preview-stage') fitStage(t); } });
  scan();
  // the tracer controls are built after the first render and the label text changes with the tab: look again when the page changes
  new MutationObserver(()=>{ scan(); const st=document.getElementById('preview-stage'); if(st) fitStage(st); }).observe(document.body,{attributes:true,attributeFilter:['data-mod','data-state','data-trview']});
  const pl=document.getElementById('preview-label'); if(pl) new MutationObserver(()=>fitStage(document.getElementById('preview-stage'))).observe(pl,{childList:true,characterData:true,subtree:true});
  setTimeout(scan,500); setTimeout(scan,2000);
  if(document.fonts&&document.fonts.ready) document.fonts.ready.then(()=>document.querySelectorAll('.tl-ticks').forEach(thinTicks)); }
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot,{once:true}); else boot();
window.MMFit={thinTicks,fitStage,pathHTML,COMPACT,scan};
})();
