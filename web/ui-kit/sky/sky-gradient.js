/* The Sky tab's own colours. 1.8.6 (Jay): "Remove ALL Sky color presets and the Day/Night mode selector", three colours the
   person picks instead: Top (straight up), Middle (MIDDLE_EL degrees up) and Horizon. The colour boxes and the picker under them
   are the Sky tab's own (sky-beta.js tagBoxHTML / pickerHTML, passed in as `ui`), with a live bar of the exact sky under them.
   A sky is {top, middle, bottom} (bottom = the Horizon colour, the name saved files already use).
   sky-beta.js keeps it on Q.tag.gradient; the 360 view, All around, the canvas and the pack (dome picture and weather files)
   all read it through backdrop().
   Old saved skies still open: a 2-colour sky gets the colour its old top-to-horizon line had at MIDDLE_EL, so it looks the same;
   an old Day / Sunset / Dark / Night look, or an old preset name (Neon, Void), opens as that sky's colours (LEGACY).
   toTag: the fields the Cloud Tag pack reads (look / skyTop / skyHorizon). That pack has no Middle colour; its card is only drawn
   while the Sky dome is off.
   modmaker/sky_gradient.py is the same, number for number (tests/test_182_sky_elements_library.py, tests/test_186_sky_colours.py).
   Pure: loads in node for tests; the page uses window.MMSkyGradient. */
'use strict';
(function(root){
const MIDDLE_EL=30;                                    // degrees above the horizon where the Middle colour sits
const KEYS=['top','middle','bottom'];
/* what old saved files mean by a preset name: [top, horizon] */
const LEGACY={day:['#2E6FD1','#A9D4F5'],sunset:['#2A2D5C','#FF8A4C'],night:['#000000','#050712'],neon:['#B000FF','#00E5FF'],void:['#000000','#000000']};
const LEGACY_LOOK={day:'day',sunset:'sunset',night:'dark'};
const LOOK_SKY={day:'day',sunset:'sunset',dark:'night',night:'night'};
const DEFAULT='day', DARK_LUMA=0.08;
const T={label:'Sky colours',top:'Top',middle:'Middle',bottom:'Horizon',
  sub:'These colours only change the sky. The ground always stays bright like daytime, even under a black sky.'};
function cleanHex(v){ const m=/^#?([0-9a-f]{6})$/i.exec(String(v==null?'':v).trim()); return m?'#'+m[1].toUpperCase():''; }
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const hex=a=>'#'+a.map(v=>v.toString(16).padStart(2,'0')).join('').toUpperCase();
const mix=(a,b,t)=>rgb(a).map((v,j)=>Math.floor(v+(rgb(b)[j]-v)*t+0.5));
function luma(h){ const c=rgb(cleanHex(h)||'#000000').map(v=>v/255); return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2]; }
/* the Middle colour of an old 2-colour sky: its own line at MIDDLE_EL */
function middleOf(top,bottom){ return hex(mix(bottom,top,MIDDLE_EL/90)); }
function make(top,middle,bottom){ return {top:top,middle:middle||middleOf(top,bottom),bottom:bottom}; }
function legacy(k){ k=String(k==null?'':k).trim().toLowerCase(); const c=Object.prototype.hasOwnProperty.call(LEGACY,k)?LEGACY[k]:LEGACY[DEFAULT]; return make(c[0],'',c[1]); }
function clean(raw){ if(typeof raw==='string') return legacy(raw); raw=raw&&typeof raw==='object'?raw:{};
  const top=cleanHex(raw.top), middle=cleanHex(raw.middle), bottom=cleanHex(raw.bottom); if(!top&&!middle&&!bottom) return legacy(raw.preset);
  return make(top||middle||bottom,middle,bottom||middle||top); }
/* custom: undefined/null = the colours count when there are any */
function fromLegacy(look,skyTop,skyHorizon,custom){ const top=cleanHex(skyTop), bottom=cleanHex(skyHorizon);
  if((custom==null||custom)&&(top||bottom)) return make(top||bottom,'',bottom||top);
  look=String(look==null?'':look).trim().toLowerCase(); return legacy(Object.prototype.hasOwnProperty.call(LOOK_SKY,look)?LOOK_SKY[look]:DEFAULT); }
function toTag(raw){ const g=clean(raw);
  for(const k of Object.keys(LEGACY_LOOK)){ const p=legacy(k); if(KEYS.every(c=>p[c]===g[c])) return {look:LEGACY_LOOK[k],skyTop:'',skyHorizon:'',custom:false}; }
  const dark=Math.max(luma(g.top),luma(g.middle),luma(g.bottom))<DARK_LUMA; return {look:dark?'dark':'day',skyTop:g.top,skyHorizon:g.bottom,custom:true}; }
/* the sky as the previews draw it and the pack bakes it: [[degrees up, colour], ...], horizon first */
function backdrop(raw){ const g=clean(raw); return [[0,g.bottom],[MIDDLE_EL,g.middle],[90,g.top]]; }
function colourAt(raw,el){ const g=clean(raw); el=Math.min(90,Math.max(0,+el||0));
  return el<=MIDDLE_EL?mix(g.bottom,g.middle,el/MIDDLE_EL):mix(g.middle,g.top,(el-MIDDLE_EL)/(90-MIDDLE_EL)); }
function fromAny(doc){ if(!doc||typeof doc!=='object') return null;
  for(const k of ['gradient','skyGradient']) if(doc[k]&&(typeof doc[k]==='object'||typeof doc[k]==='string')) return clean(doc[k]);
  let look=null; for(const k of ['look','skyMode','mode','skyLook']){ const v=String(doc[k]==null?'':doc[k]).trim().toLowerCase(); if(Object.prototype.hasOwnProperty.call(LOOK_SKY,v)){ look=v; break; } }
  if(look!==null||doc.skyTop||doc.skyHorizon) return fromLegacy(look||'day',doc.skyTop,doc.skyHorizon,doc.custom==null?null:!!doc.custom);
  for(const k of ['sky','tag']) if(doc[k]&&typeof doc[k]==='object'){ const g=fromAny(doc[k]); if(g) return g; }
  return null; }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
/* the bar: left = straight up, right = the horizon, the Middle colour where it really sits */
const bar=g=>'linear-gradient(90deg,'+g.top+' 0%,'+g.middle+' '+((90-MIDDLE_EL)/90*100).toFixed(1)+'%,'+g.bottom+' 100%)';
const barLabel=g=>KEYS.map(k=>T[k]+' '+g[k]).join(', ');
/* the selector. ui = {box(key,label,hex), picker(keys)}: the Sky tab's colour box and picker; key = 'sky:top' | 'sky:middle' | 'sky:bottom' */
function html(raw,ui){ const g=clean(raw), box=ui&&ui.box||((key,label,h)=>`<button type="button" class="cbx" data-tagcol="${key}" aria-label="${label} colour"><b>${label}</b><code>${h}</code></button>`);
  return `<div class="sgr" id="sky-gradient">
    <p class="hat-lab">${T.label}</p>
    <div class="cbx-row">${KEYS.map(k=>box('sky:'+k,T[k],g[k])).join('')}</div>
    ${ui&&ui.picker?ui.picker(KEYS.map(k=>'sky:'+k)):''}
    <div class="sgr-bar" id="sky-gradient-bar" style="background:${bar(g)}" role="img" aria-label="${esc(barLabel(g))}"></div>
    <p class="sub" id="sky-gradient-sub">${esc(T.sub)}</p></div>`; }
/* the bar of an open selector, in place (a colour drag sends many values; the boxes and the picker update themselves) */
function sync(el,raw){ if(!el) return; const g=clean(raw), b=el.querySelector('#sky-gradient-bar'); if(b){ b.style.background=bar(g); b.setAttribute('aria-label',barLabel(g)); } }
const api={MIDDLE_EL,KEYS,LEGACY,LEGACY_LOOK,LOOK_SKY,DEFAULT,DARK_LUMA,T,cleanHex,luma,middleOf,legacy,clean,fromLegacy,toTag,backdrop,colourAt,fromAny,bar,html,sync};
if(typeof module!=='undefined'&&module.exports){ module.exports=api; return; }
root.MMSkyGradient=api;
})(typeof window!=='undefined'?window:globalThis);
