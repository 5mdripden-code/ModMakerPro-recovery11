/* A 3D shape as Confetti's pieces (modmaker/confetti_3d.py). The host reads the shape, answers getPluginInfo().confetti3d and writes the pack;
   this file has the two settings of its own (Look, Size) and gives the preview the shape's triangles (preview-sim/confetti3d-sim.js). The shapes,
   their names, pictures and looks are the 3D Library's (marble-3d.js); which one is picked, and when, is library-picker.js, which also starts
   this file. Nothing is drawn unless the host says the feature is on.
   Public: window.MMConfetti3d = {init, refresh, info, shape, solid, write, controls}. */
'use strict';
(function(){
let api=null, info=null, seen='', asked=0;
const M=()=>window.MM||null, params=()=>((M()&&M().S)||{}).params||{};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* by the design: after Undo or another design the host's word comes later */
const shape=()=>info?String(params()['c3d-shape']||'off'):'off', solid=()=>shape()!=='off';
const cm=v=>String(+(+v).toFixed(1));
/* what the host's answer depends on: the shape's own settings and, while there is one, the card's that turn, grow and color it */
const DRESS=/^hs-confetti-(colour-mode|cmode|cycle|blink|strobe|wobble|spin|size-morph)$/;
const mark=()=>{ const p=params(); return Object.keys(p).filter(k=>p[k]!=null&&p[k]!==''&&(k.startsWith('c3d-')||solid()&&DRESS.test(k))).sort().map(k=>k+'='+p[k]).join('|'); };
function looks(){ const all=((window.MMMarble3d&&window.MMMarble3d.info())||{}).looks||[], now=params()['c3d-look']||'matte';
  return all.length?`<div class="bfx-row"><span class="bfx-lab">Look</span><span class="bfx-seg" role="radiogroup" aria-label="Look">${all.map(l=>`<button type="button" role="radio" data-c3-look="${esc(l.id)}" aria-checked="${l.id===now}" class="${l.id===now?'on':''}">${esc(l.label)}</button>`).join('')}</span></div>`:''; }
function size(){ const s=info.size, now=+params()['c3d-size']||s.cm;
  return `<div class="bfx-range"><div class="bfx-row"><span class="bfx-lab">Size</span><span class="bfx-val"><output id="c3-cm">${cm(now)}</output><span class="bfx-unit">cm</span></span></div>`+
    `<div class="bfx-rt"><input type="range" data-c3-size="1" min="${s.min}" max="${s.max}" step="${s.step}" value="${now}" aria-label="Size in centimeters"></div></div>`; }
function controls(){ return !solid()?'':`<div class="bfx-sec" data-c3="1">${looks()+size()}<div class="bfx-cap">Up to ${+info.most} pieces in one burst.</div>${info.note?`<div class="bfx-why" role="alert">${esc(info.note)}</div>`:''}</div>`; }
/* the host's answer; what was known before it */
function told(r){ const was=info, sim=window.MMConfetti3dSim; info=r&&r.on&&r.on.confetti3d===true&&r.confetti3d?r.confetti3d:null; if(!was) seen=mark(); if(sim) sim.set(info); return was; }
async function refresh(){
  const m=M(); seen=mark();
  if(!m||!m.bridge||typeof m.bridge.getPluginInfo!=='function') return null;
  const turn=++asked; let r=null;
  try{ r=await m.bridge.getPluginInfo(); }catch(e){ r=null; }
  if(turn!==asked) return info;                 // a newer question is out: its answer counts
  const was=told(r); if(!was&&!info) return null;                  // not in this build
  if(api&&api.render) api.render();
  try{ if(m.preview&&m.preview.dirty) m.preview.dirty(); }catch(e){}
  if(was&&was.pictureUrl!==(info&&info.pictureUrl)&&m.replay) Promise.resolve(m.replay()).catch(()=>{});
  return info; }
async function takeHostSize(){ const m=M(); if(!m||!m.bridge||typeof m.bridge.getParams!=='function') return;
  let now=null; try{ now=await m.bridge.getParams(); }catch(e){ return; }
  if(!now) return;
  const p=params();
  if(now['c3d-size']==null) delete p['c3d-size']; else p['c3d-size']=now['c3d-size']; }
async function write(k,v){ if(api&&api.writeMany) await api.writeMany([[k,v]]); await takeHostSize(); await refresh(); }
/* Another design is open. The host says nothing about a shape that design does not have, and the page would go on with the last one's. */
async function opened(){ const was={...params()}; let now=null; try{ now=await M().bridge.getParams(); }catch(e){}
  const p=params(); if(now) Object.keys(p).forEach(k=>{ if(k.startsWith('c3d-')&&now[k]==null&&p[k]===was[k]) delete p[k]; });      // what was picked meanwhile stays
  await refresh(); }
const at=(e,sel)=>{ const t=e.target&&e.target.closest?e.target.closest(sel):null; return t&&t.closest('#bfx')?t:null; };
function onClick(e){ const b=at(e,'[data-c3-look]'); if(!b) return; e.preventDefault(); e.stopPropagation(); write('c3d-look',b.dataset.c3Look); }
function onSize(e){ const r=at(e,'[data-c3-size]'); if(!r) return; e.stopPropagation(); const o=document.getElementById('c3-cm'); if(o) o.textContent=cm(r.value);
  if(e.type==='change') write('c3d-size',+r.value); }
/* r: the answer the library picker has just had from the host */
function init(a,r){
  api=a||null;
  if(!init.wired&&typeof document!=='undefined'&&document.addEventListener){ init.wired=true;
    document.addEventListener('click',onClick,true); ['input','change'].forEach(t=>document.addEventListener(t,onSize,true));
    const m=M(); let wait=0;
    if(m&&m.hook){ m.hook('derived',()=>{ if(!info||mark()===seen) return; clearTimeout(wait); wait=setTimeout(()=>{ if(mark()!==seen) refresh(); },150); }); m.hook('designLoaded',opened); } }
  told(r); return info; }
window.MMConfetti3d={init, refresh, info:()=>info, shape, solid, write, controls};
})();
