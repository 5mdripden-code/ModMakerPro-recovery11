/* 1.8.2 Colour Mode control on each Blood FX card (Sparks, Smoke, Flash, Glitter, Marbles, Confetti).
   One compact row under the card's Shape / Color row: a mode menu (Solid, Color Pulse, Color Cycle, Color Shift,
   Strobe Flash), then only what that mode needs: Colour 2 (Pulse, Shift, Strobe), an optional Colour 3 (Shift) and
   a Slow / Normal / Fast speed (Pulse, Cycle, Strobe). It writes hs-<card>-cmode / -b / -c / -speed through MM.setParam,
   so the host stores them with the design (.mmconfig, recents, saved designs) and the page's sim repaints at once
   (preview-sim/colour-modes.js). The export is modmaker/color_modes.py. Solid writes nothing.
   Standalone: it finds the card rows the reskin (reskin.js .rs-row / .bfx-lib-drop) or the plain cards
   (.bfx-colours[data-colour-card]) draw, and adds its row after them; it never edits those rows.
   1.8.4 (Pass A): the ONE colour-over-life section of a card. The Primary card's older "Colour shift" row (Pulse dark /
   Theme ramp, plain-stack.js) and the Sparks "Cone colour shift" movement repeated these modes, so they are gone; a
   design that holds one keeps its keys (it exports exactly as saved) and this menu shows it as its twin
   (twin(), = modmaker/color_modes.legacy_twin). The first edit here turns the older keys off (clearPairs(),
   = color_modes.legacy_clear) and writes the twin as hs-<card>-cmode*; Twinkle's blink is never touched. */
(function(){
'use strict';
if(typeof document==='undefined') return;
const CARDS=['sparks','smoke','flash','glitter','marbles','confetti'];
const MODES=[['solid','Solid'],['pulse','Color Pulse'],['cycle','Color Cycle'],['shift','Color Shift'],['strobe','Strobe Flash']];
const HINT={solid:'',pulse:'Breathes between the color and Color 2.',cycle:'Rainbow: runs round the color wheel from the color.',
  shift:'Birth color to Color 2 (and Color 3) over the life.',strobe:'Hard flashes between the color and Color 2. Capped at 3 a second.'};
const SPEEDS=[['slow','Slow'],['normal','Normal'],['fast','Fast']];
const NEEDS={pulse:{b:1,speed:1},cycle:{speed:1},shift:{b:1,c:1},strobe:{b:1,speed:1}};
const key=(t,part)=>'hs-'+t+'-cmode'+(part?'-'+part:'');
const M=()=>window.MM||null;
function P(){ try{ const m=M(); return (m&&m.P)?m.P():((m&&m.S&&m.S.params)||{}); }catch(e){ return {}; } }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function hexOk(v){ return /^#[0-9A-F]{6}$/i.test(String(v||'').trim()); }
function hexOf(v,d){ return hexOk(v)?String(v).trim().toUpperCase():d; }
function ownMode(t){ const m=String(P()[key(t)]||'solid').toLowerCase(); return MODES.some(x=>x[0]===m)?m:'solid'; }
function ownSpeed(t){ const s=String(P()[key(t,'speed')]||'normal').toLowerCase(); return SPEEDS.some(x=>x[0]===s)?s:'normal'; }
// 1.8.4: the older colour choice and its twin (= modmaker/color_modes.legacy_shift / legacy_twin / legacy_clear)
const NEAR_BLACK='#0A0A0A', MORPH_END='#26CCFF', STROBE_B='#26CCFF';
const LEGACY_LABEL={pulse:'Pulse dark',ramp:'Theme ramp','cone-shift':'Cone colour shift',strobe:'Strobe'};
function twinkleOn(t,q){ const p=q||P(), n=v=>(isFinite(+v)?+v:0);
  if(t==='marbles'||t==='confetti') return p['hs-'+t+'-blink']===true&&n(p['hs-'+t+'-wobble'])>0.05;
  if(t==='sparks') return p['hs-spark-blink']===true&&n(p['spark-glow'])>=1.15;
  return false; }
function legacyShift(t,q){ const p=q||P(), n=v=>(isFinite(+v)?+v:0);
  if((t==='marbles'||t==='sparks')&&p['hs-'+t+'-strobe']===true&&(t==='marbles'||p['hs-cone']===true)) return 'strobe';
  if(t==='sparks'&&p['hs-cone']===true&&p['hs-sparks-morph']===true) return 'cone-shift';
  if(t==='marbles'||t==='confetti'){ if(n(p['hs-'+t+'-cycle'])>0) return 'ramp'; if(p['hs-'+t+'-blink']===true&&!twinkleOn(t,p)) return 'pulse'; }
  if(t==='sparks'){ if(n(p['hs-spark-keys'])>=2) return 'ramp'; if(p['hs-spark-blink']===true&&!twinkleOn(t,p)) return 'pulse'; }
  if(t==='smoke'&&p['hs-smoke-morph']===true) return 'ramp';
  return ''; }
function twin(t){ const p=P(), kind=legacyShift(t), hx=(v,d)=>hexOk(v)?String(v).trim().toUpperCase():d;
  if(!kind) return null;
  if(kind==='strobe') return {mode:'strobe',b:hx(p['hs-'+t+'-strobe-b'],STROBE_B),speed:'normal'};
  if(kind==='cone-shift') return {mode:'shift',b:hx(p['hs-sparks-morph-end'],MORPH_END),speed:'normal'};
  if(kind==='pulse') return {mode:'pulse',b:NEAR_BLACK,speed:'slow'};
  if(t==='marbles'||t==='confetti') return {mode:'cycle',b:'#FFFFFF',speed:'normal'};
  if(t==='sparks') return {mode:'pulse',b:p['hs-sparks-strobe']===true?hx(p['hs-sparks-strobe-b'],'#FFFFFF'):'#FFFFFF',speed:'normal'};
  return {mode:'shift',b:hx(p['hs-smoke-morph-end'],MORPH_END),speed:'normal'}; }
// every older choice of the card off (a Strobe over a Theme ramp: both) = color_modes.legacy_clear
function clearPairs(t){ const p=Object.assign({},P()), out=[];   // worked out on a copy; adopt() writes them
  for(let i=0;i<4;i++){ const step=clearOne(t,p); if(!step.length) break; step.forEach(([k,v])=>{ p[k]=v; out.push([k,v]); }); }
  return out; }
function clearOne(t,p){ const kind=legacyShift(t,p); if(!kind) return [];
  if(kind==='strobe') return [['hs-'+t+'-strobe',false]];
  if(kind==='cone-shift') return [['hs-sparks-morph',false]];
  const tw=twinkleOn(t,p);
  if(t==='marbles'||t==='confetti') return [['hs-'+t+'-cycle',0]].concat(tw?[]:[['hs-'+t+'-blink',false]]);
  if(t==='sparks') return [['hs-spark-keys',0]].concat(tw?[]:[['hs-spark-blink',false]]);
  return [['hs-smoke-morph',false]]; }
// what the menu shows: the card's own mode, else the older choice's twin, else Solid
function shown(t){ return ownMode(t)==='solid'?twin(t):null; }
function modeOf(t){ const w=shown(t); return w?w.mode:ownMode(t); }
function speedOf(t){ const w=shown(t); return w?w.speed:ownSpeed(t); }
function colourB(t){ const w=shown(t); return w?w.b:hexOf(P()[key(t,'b')],'#FFFFFF'); }
// the first edit on an older design: its keys off, the twin written as this card's mode (then the edit itself)
function adopt(t){ const w=shown(t); if(!w) return false;
  clearPairs(t).forEach(([k,v])=>put(k,v,true));
  put(key(t),w.mode,true); put(key(t,'b'),w.b,true); put(key(t,'speed'),w.speed,true); put(key(t,'c'),'',true);
  return true; }
function put(k,v,final){ const m=M(); if(m&&m.setParam) m.setParam(k,v,{final:final!==false,noHistory:final===false}); else P()[k]=v; }
function busy(){ return !!(document.body&&document.body.classList.contains('bfx-busy')); }
// the older colour writers this mode replaces on the same rules (color_modes runs last)
function legacy(t){ const p=P(), n=v=>+v||0;
  if(t==='marbles'||t==='confetti') return n(p['hs-'+t+'-cycle'])>0||p['hs-'+t+'-blink']===true||(t==='marbles'&&p['hs-marbles-strobe']===true);
  if(t==='sparks') return n(p['hs-spark-keys'])>=2||p['hs-spark-blink']===true||(p['hs-cone']===true&&(p['hs-sparks-strobe']===true||p['hs-sparks-morph']===true));
  if(t==='smoke') return p['hs-smoke-morph']===true;
  return false; }
function sig(t){ const p=P(); return [modeOf(t),speedOf(t),colourB(t),hexOf(p[key(t,'c')],''),legacy(t)?1:0,legacyShift(t)].join('|'); }
function html(t){
  const mode=modeOf(t), need=NEEDS[mode]||{}, p=P();
  let h=`<label class="bfx-lab" for="cm-mode-${t}">Color mode</label><select id="cm-mode-${t}" class="cm-mode" data-cm-mode="${t}" aria-label="Color mode">`+
    MODES.map(([id,l])=>`<option value="${id}"${id===mode?' selected':''}>${esc(l)}</option>`).join('')+'</select>';
  if(need.b){ const b=colourB(t);
    h+=`<button type="button" class="rs-dot cm-dot" data-cm-colour="${esc(key(t,'b'))}" data-cm-card="${t}" style="background:${b}" title="Color 2" aria-label="Color 2"></button>`; }
  if(need.c){ const c=hexOf(p[key(t,'c')],'');
    h+=c?`<button type="button" class="rs-dot cm-dot" data-cm-colour="${esc(key(t,'c'))}" data-cm-card="${t}" style="background:${c}" title="Color 3" aria-label="Color 3"><span class="rs-x" role="button" data-cm-clear="${esc(key(t,'c'))}" title="Remove">\u00d7</span></button>`
         :`<button type="button" class="rs-dot rs-empty cm-dot" data-cm-add="${esc(key(t,'c'))}" data-cm-card="${t}" title="Add Color 3" aria-label="Add Color 3"></button>`; }
  if(need.speed){ const s=speedOf(t);
    h+=`<span class="bfx-seg cm-speed" role="radiogroup" aria-label="Speed">`+SPEEDS.map(([id,l])=>`<button type="button" role="radio" aria-checked="${id===s}" class="${id===s?'on':''}" data-cm-speed="${t}" data-cm-val="${id}">${esc(l)}</button>`).join('')+'</span>'; }
  const old=shown(t)?LEGACY_LABEL[legacyShift(t)]:'';
  const cap=mode==='solid'?'':old?(HINT[mode]+' From an older design ('+old+'): kept as saved until you change it here.')
    :(HINT[mode]+(legacy(t)?' Replaces this card\u2019s older Colour shift / Strobe.':''));
  if(cap) h+=`<div class="bfx-cap cm-cap">${esc(cap)}</div>`;
  return h; }
function anchorOf(t){
  return document.querySelector('.rs-row[data-rs-of="'+t+'"]')||document.querySelector('.bfx-lib-drop[data-lib-of="'+t+'"]')||
    Array.from(document.querySelectorAll('.bfx-colours[data-colour-card="'+t+'"]')).find(n=>n.offsetParent!==null)||null; }
function draw(row,t){ const s=sig(t); if(row.getAttribute('data-cm-sig')===s) return; row.setAttribute('data-cm-sig',s); row.innerHTML=html(t); }
function scan(){
  CARDS.forEach(t=>{
    const a=anchorOf(t), rows=document.querySelectorAll('.cm-row[data-cm-of="'+t+'"]');
    if(!a){ rows.forEach(r=>r.remove()); return; }
    let row=a.nextElementSibling&&a.nextElementSibling.matches&&a.nextElementSibling.matches('.cm-row[data-cm-of="'+t+'"]')?a.nextElementSibling:null;
    rows.forEach(r=>{ if(r!==row) r.remove(); });
    if(!row){ row=document.createElement('div'); row.className='cm-row'; row.setAttribute('data-cm-of',t); a.parentNode.insertBefore(row,a.nextSibling); }
    draw(row,t); }); }
function redraw(t){ document.querySelectorAll('.cm-row[data-cm-of="'+t+'"]').forEach(r=>{ r.removeAttribute('data-cm-sig'); draw(r,t); }); }
function shiftHex(hex){ const h=hexOf(hex,'#FFFFFF').slice(1), n=i=>parseInt(h.slice(i,i+2),16)||0, c=v=>v.toString(16).padStart(2,'0');
  return ('#'+c(n(4))+c(n(0))+c(n(2))).toUpperCase(); }
function wheel(k,t,anchor){
  const m=M(); if(!m||!m.openWheel) return;
  let start=hexOf(P()[k],'#FFFFFF');
  m.openWheel({key:k,title:/-c$/.test(k)?'Color 3':'Color 2',anchor,
    begin(){ start=hexOf(P()[k],'#FFFFFF'); }, get(){ return hexOf(P()[k],'#FFFFFF'); }, fresh(){ return false; },
    set(hex,final){ hex=hexOf(hex,start); if(anchor&&anchor.style) anchor.style.background=hex; put(k,hex,!!final); if(final) redraw(t); },
    cancel(){ put(k,start,true); redraw(t); },
    keep(){ const hex=hexOf(P()[k],start); put(k,hex,true); redraw(t); return hex; } }); }
function onClick(e){
  const el=e.target&&e.target.closest?e.target.closest('[data-cm-colour],[data-cm-add],[data-cm-clear],[data-cm-speed]'):null;
  if(!el||!el.closest('.cm-row')||busy()) return;
  e.preventDefault(); e.stopPropagation();
  const t=el.getAttribute('data-cm-card')||el.getAttribute('data-cm-speed')||(el.closest('.cm-row').getAttribute('data-cm-of'));
  adopt(t);   // 1.8.4: an older design's colour choice becomes this mode first
  if(el.hasAttribute('data-cm-clear')){ put(el.getAttribute('data-cm-clear'),'',true); redraw(t); return; }
  if(el.hasAttribute('data-cm-speed')){ put(key(t,'speed'),el.getAttribute('data-cm-val'),true); redraw(t); return; }
  if(el.hasAttribute('data-cm-add')){ const k=el.getAttribute('data-cm-add'); put(k,shiftHex(P()[key(t,'b')]),true); redraw(t);
    const dot=document.querySelector('.cm-row[data-cm-of="'+t+'"] [data-cm-colour="'+k+'"]'); wheel(k,t,dot||el); return; }
  wheel(el.getAttribute('data-cm-colour'),t,el); }
function onChange(e){
  const s=e.target; if(!s||!s.getAttribute||!s.hasAttribute('data-cm-mode')||busy()) return;
  const t=s.getAttribute('data-cm-mode');
  if(s.value==='solid') clearPairs(t).forEach(([k,v])=>put(k,v,true)); else adopt(t);   // 1.8.4: the older keys off
  put(key(t),s.value,true); redraw(t); }
let wired=false;
function init(){
  if(wired) return true; wired=true;
  document.addEventListener('click',onClick,true); document.addEventListener('change',onChange,true);
  // 1.8.8: the playing preview writes its time, hit count and label on every frame; a change that is only that looks once, 0.25 s later
  let due=0;
  const own=r=>{ const n=r.target, el=n&&(n.nodeType===1?n:n.parentElement); return !!(el&&el.closest&&el.closest('.card.pv')); };
  new MutationObserver(function(list){ if(!list||!list.length||!list.every(own)){ scan(); return; }
    if(!due) due=setTimeout(function(){ due=0; scan(); },250); }).observe(document.documentElement,{childList:true,subtree:true});
  scan();
  // a loaded design (Recents, preset, .mmconfig) changes the params without touching this row: re-read while visible.
  // 1.8.8: no timer while the window is minimised or hidden; one look at once when it is back
  let every=0; const V=window.ModMakerPreview, away=()=>!!(document.hidden||(V&&V.windowHidden&&V.windowHidden()));
  const set=()=>{ if(away()){ if(every){ clearInterval(every); every=0; } return false; } if(every) return false; every=setInterval(scan,1000); return true; };
  ['visibilitychange','mm-win'].forEach(n=>document.addEventListener(n,()=>{ if(set()) scan(); })); set();
  return true; }
window.MMColourModesUI={init,html,sig,modeOf,speedOf,legacy,legacyShift,twin,clearPairs,adopt,anchorOf,scan,CARDS,MODES,SPEEDS,NEEDS};
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init); else init();
})();
