/* Sky beta (top-nav Sky tab). Cloud Tag packs the PNG as a colour tag round the horizon.
   Bright, Dark, Grid, Opacity, the On/Off pill, Remove and the other layer cards
   stay in the file and render only while SHOW_PREVIEW_ONLY_CONTROLS is true.
   The Cloud Tag pack ignores them. Save and Install wait for a PNG, so the
   hidden layers never write a pack on their own.
   Look, Tags around, Size, Height, Stars, Opacity, Glow, Tag tint, Custom colours,
   Sky brightness, Colour strength and Ground brightness are shown: each one changes
   the pack and the preview. Colours are at most three boxes. A box opens the picker under
   it, inside the page: a square, a hue bar and a hex box. No swatches and no window.
   1.8.2 Sky Gradient (sky-gradient.js): the Look buttons (Day / Sunset / Dark) and the Custom colours switch are one slim
   selector. 1.8.6: three colours the person picks (Top, Middle, Horizon; this file's colour boxes and picker, keys sky:top /
   sky:middle / sky:bottom) and a live bar; no presets and no Day / Night. Q.tag.gradient is the truth; look / custom / skyTop /
   skyHorizon are derived from it (MMSkyGradient.toTag), so the preview, the 360 view and both packs read the fields they always
   read. Old states (a look, custom colours, a 2-colour sky) load through setGradient / loadTag.
   1.8.3 (Jay, 1.8.2 QA: "two ways to do it and it needs to be one which is the bottom version"): while the Sky dome is live
   (features.json sky.dome) the tab shows ONE sky builder: the Sky dome card with its Graphics pack editor (sky-dome.js,
   sky-pack.js). The Cloud Tag card (Dome texture, Sky colours, Tags around, the sliders, its Save pack / Install row) and
   the Sky pattern card are not drawn any more. Their code stays (Q, spec(), exportSky / installSky): an old caller and
   the preview still read them, and with the Sky dome off the tab falls back to them so it is never empty. The preview
   canvas is drawn the same way (MMSkyReal.paint, which draws the dome editor's sky through MMSkyPack.paintFlat). */
'use strict';
(function(){
const MM=window.MM; if(!MM) return;
const $=id=>document.getElementById(id);
const SHOW_PREVIEW_ONLY_CONTROLS=false;
const TAG_LINE='Cloud Tag puts your PNG in the sky around the horizon in its own colours, 4 or 8 times around.';
const PACK_NOTE='You get one .rpf file to drop in your FiveM mods folder. Servers in pure mode block mods-folder packs.';
const GLOW='A blue sun glow (about 23%) can remain even with the sun fields at 0.';
const CONFLICT='Another sky pack is in your FiveM folder and may stop yours from showing.';
const NEED_PNG='Choose a picture first: a Cloud Tag picture, or Your PNG under Sky pattern.'; // t176fix: Your PNG alone is a pack
const NEED_TAG_PNG='Choose a Cloud Tag picture first.'; // t3 sky item 7: grids (Your PNG) are off, so only the Cloud Tag picture makes a pack
function gridsOn(){ const P=window.MMSkyPattern; return !!(P&&P.FLAGS&&P.FLAGS.grids); }
// modmaker/sky_image.py TAG_SIZE_LINE
const SIZE_LINE='Use a PNG with a transparent background, 1024 to 2048 px on its longest side. Bigger pictures are shrunk to 2048 px. Smaller ones look soft in the sky.';
const OTHER_MODS='Remove other sky mods first, they override ModMaker skies.';
const CATALOG=[
  {id:'dome', name:'Dome texture', blurb:'Your PNG goes in the sky around the horizon, in its own colours.', kind:'png'},
  {id:'sky', name:'Sky colour', blurb:'Zenith and azimuth colour, plus sky_hdr as brightness.', kind:'colour-bright'},
  {id:'sunset', name:'Sunset / horizon', blurb:'A horizon colour for the west and transition band.', kind:'colour'},
  {id:'clouds', name:'Dome clouds', blurb:'Procedural sky-dome clouds. Low impact next to hats.', kind:'colour-density'},
  {id:'hats', name:'Cloud-hats', blurb:'The visible weather clouds. Off sets cloud density to 0. Dark or stock leave the hat files.', kind:'hats'},
  {id:'stars', name:'Stars', blurb:'Starfield brightness (sky_stars_iten).', kind:'density', densLabel:'Brightness'},
  {id:'sun', name:'Sun', blurb:'Turns the disc, flare and lens-artefact fields off.', kind:'toggle'},
  {id:'moon', name:'Moon', blurb:'Moon disc size and brightness.', kind:'size-bright'},
  {id:'haze', name:'Fog / haze', blurb:'Haze amount. This also touches the world.', kind:'density', densLabel:'Haze amount'}
];
const DEFAULTS={
  sky:{on:true, col:'#346781', bright:40},
  sunset:{on:false, col:'#E8A060'},
  clouds:{on:false, col:'#E8EEF4', dens:40},
  hats:{on:true, hats:'stock'},
  stars:{on:true, dens:100},
  sun:{on:false},
  moon:{on:false, size:50, dens:50},
  dome:{on:true, grid:4, opacity:70, png:'', file:'', url:''},
  haze:{on:false, dens:20}
};
const Q={live:false, on:false, base:'bright', addOpen:false, order:CATALOG.map(c=>c.id),
  layers:Object.fromEntries(CATALOG.map(c=>[c.id, Object.assign({}, DEFAULTS[c.id])])),
  tag:{gradient:{top:'#2E6FD1',middle:'#80B2E9',bottom:'#A9D4F5'}, look:'day', count:4, size:82, height:5, stars:true, opacity:100, glow:100, tintOn:false, tint:'#FFFFFF',
    custom:false, skyTop:'#2E6FD1', skyHorizon:'#F2A65A', skyBright:100, skyColour:100, ground:100},
  cp:null, name:'my-sky', note:'', busy:false, done:false, conflict:''};
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function slug(v){ return String(v||'my-sky').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,32)||'my-sky'; }
async function call(n, a){ const b=MM.bridge; if(!b||typeof b[n]!=='function') return null;
  try{ const r=arguments.length<2?await b[n]():await b[n](a); return r==null?{ok:true}:r; }catch(e){ return {ok:false, message:e&&e.message}; } }
function spec(){
  const layers={};
  CATALOG.forEach(c=>{ const L=Q.layers[c.id]; const row={on:!!L.on&&Q.order.includes(c.id)};
    if(L.col) row.col=L.col;
    if(L.bright!=null) row.bright=L.bright;
    if(L.dens!=null) row.dens=L.dens;
    if(L.size!=null) row.size=L.size;
    if(L.hats) row.hats=L.hats;
    if(c.id==='dome'){ row.grid=L.grid; row.opacity=(+L.opacity||0)/100; row.png=L.png||''; }
    layers[c.id]=row; });
  const out={base:Q.base, order:Q.order.slice(), layers:layers, tag:tagSpec()};
  const pat=window.MMSkyPattern&&MMSkyPattern.spec(); if(pat) out.pattern=pat; // 1.7.6 Sky pattern (sky-pattern.js); none = no key
  return out;
}
/* What the pack bakes: tags around, share of one slot the picture fills, degrees above the horizon. */
const LOOKS=[['day','Day','The game\'s own sky.'],['sunset','Sunset','A sunset-coloured sky all day.'],['dark','Dark','A dark starry sky all day. The ground stays lit.']];
/* A Dark sky is black, so Sky brightness and Colour strength only do something there with custom colours. */
function skyLive(){ return Q.tag.look!=='dark'||!!Q.tag.custom; }
function part(v, d){ v=+v; return isFinite(v)?v/100:d; }
function tagSpec(){ const T=Q.tag, live=skyLive(); return {look:LOOKS.some(l=>l[0]===T.look)?T.look:'day', gradient:SG()?SG().clean(T.gradient):undefined, count:T.count===8?8:4, width:(+T.size||82)/100, bottom:+T.height||0, stars:!!T.stars,
  opacity:part(T.opacity,1), glow:part(T.glow,1), tint:T.tintOn?T.tint:'',
  skyBright:live?part(T.skyBright,1):1, skyColour:live?part(T.skyColour,1):1, ground:part(T.ground,1),
  skyTop:T.custom?T.skyTop:'', skyHorizon:T.custom?T.skyHorizon:''}; }
function pillHTML(id, label, on){ return `<div class="hd2"><b>${esc(label)}</b><button type="button" class="pill${on?' on':''}" id="${id}" role="switch" aria-checked="${!!on}" aria-label="${esc(label)} ${on?'on':'off'}">${on?'On':'Off'}</button></div>`; }
/* a picker key's colour: 'sky:top' | 'sky:middle' | 'sky:bottom' are the Sky colours, any other key is Q.tag's own */
function colOf(key){ return key.slice(0,4)==='sky:'?Q.tag.gradient[key.slice(4)]:Q.tag[key]; }
function tagBoxHTML(key, label){ const hex=String(colOf(key)||'#FFFFFF').toUpperCase(), open=!!(Q.cp&&Q.cp.key===key);
  return `<button type="button" class="cbx${open?' open':''}" data-tagcol="${key}" aria-expanded="${open}" aria-label="${esc(label)} colour"><span class="sw" style="--c:${esc(hex)}"></span><span><b>${esc(label)}</b><code>${esc(hex)}</code></span></button>`; }
/* The picker for the open box. Q.cp keeps hue, strength and brightness, so a grey or black colour keeps its hue. */
function hsvHex(h, s, v){ const f=n=>{ const k=(n+h/60)%6; return Math.round(255*(v-v*s*Math.max(0, Math.min(k, 4-k, 1)))).toString(16).padStart(2,'0'); }; return ('#'+f(5)+f(3)+f(1)).toUpperCase(); }
function hexHsv(hex){ const n=parseInt(String(hex).slice(1), 16), r=(n>>16&255)/255, g=(n>>8&255)/255, b=(n&255)/255, mx=Math.max(r,g,b), d=mx-Math.min(r,g,b);
  const h=!d?0:mx===r?((g-b)/d+6)%6:mx===g?(b-r)/d+2:(r-g)/d+4; return {h:h*60, s:mx?d/mx:0, v:mx}; }
function pickerHTML(keys){ const c=Q.cp; if(!c||!keys.includes(c.key)) return '';
  return `<div class="cpick" role="group" aria-label="Colour picker"><div class="cp-sq" data-cp="sq" style="--h:${Math.round(c.h)}"><i style="left:${(c.s*100).toFixed(1)}%;top:${((1-c.v)*100).toFixed(1)}%"></i></div>
    <input type="range" class="cp-hue" data-cp="hue" min="0" max="359" step="1" value="${Math.round(c.h)}" aria-label="Hue">
    <div class="cp-row"><input type="text" class="cp-hex" data-cp="hex" maxlength="7" spellcheck="false" value="${esc(colOf(c.key))}" aria-label="Hex colour"><button type="button" class="btn sm" data-cp="done">Done</button></div></div>`; }
function pickerToggle(key){ if(Q.cp&&Q.cp.key===key) Q.cp=null; else Q.cp=Object.assign({key:key}, hexHsv(colOf(key)||'#FFFFFF')); pickerPaint(key); }
/* open / close the picker: in the Sky dome card only the colours are drawn again (the card, its canvas and the scroll place stay) */
function pickerPaint(key){ const el=unified()&&$('sky-gradient'); if(!el){ paint(); return; } el.outerHTML=coloursHTML();
  const b=document.querySelector('#sky-beta [data-tagcol="'+key+'"]'); if(b) b.focus({preventScroll:true}); }
/* A drag sends many colours, so only the box, the picker and the preview are updated, not the whole card. */
function pickerSet(hex, from){ const c=Q.cp; if(!c) return;
  const col=hex||hsvHex(c.h, c.s, c.v), sky=c.key.slice(0,4)==='sky:';
  if(sky) applyGradient(Object.assign({}, Q.tag.gradient, {[c.key.slice(4)]:col})); else Q.tag[c.key]=col;
  const root=$('sky-beta'), q=sel=>root&&root.querySelector?root.querySelector(sel):null, box='[data-tagcol="'+c.key+'"] ';
  const sq=q('.cp-sq'), knob=q('.cp-sq i'), hue=q('.cp-hue'), text=q('.cp-hex'), sw=q(box+'.sw'), code=q(box+'code');
  if(sq) sq.style.setProperty('--h', Math.round(c.h));
  if(knob){ knob.style.left=(c.s*100).toFixed(1)+'%'; knob.style.top=((1-c.v)*100).toFixed(1)+'%'; }
  if(hue&&from!=='hue') hue.value=Math.round(c.h);
  if(text&&from!=='hex') text.value=col;
  if(sw) sw.style.setProperty('--c', col); if(code) code.textContent=col;
  if(sky){ if(SG()) SG().sync($('sky-gradient'),Q.tag.gradient); keep(); }
  draw(); }
function onDown(e){
  const sq=e.target.closest&&e.target.closest('[data-cp]'); if(!sq||sq.dataset.cp!=='sq'||!Q.cp) return;
  if(e.preventDefault) e.preventDefault();
  const lim=v=>v<0?0:v>1?1:v;
  const at=ev=>{ const r=sq.getBoundingClientRect(); if(!Q.cp||!(r.width>0&&r.height>0)) return; Q.cp.s=lim((ev.clientX-r.left)/r.width); Q.cp.v=1-lim((ev.clientY-r.top)/r.height); pickerSet('', 'sq'); };
  const names=['pointerup','pointercancel','lostpointercapture'];
  const end=()=>{ sq.removeEventListener('pointermove', move); names.forEach(n=>sq.removeEventListener(n, end)); };
  const move=ev=>{ if(ev.buttons===0){ end(); return; } at(ev); };
  try{ sq.setPointerCapture(e.pointerId); }catch(_){}
  sq.addEventListener('pointermove', move); names.forEach(n=>sq.addEventListener(n, end));
  at(e);
}
/* 1.8.2 Sky Gradient */
function SG(){ return window.MMSkyGradient||null; }
function applyGradient(g){ const G=SG(); if(!G) return; const c=G.clean(g), t=G.toTag(c); Q.tag.gradient=c; Q.tag.look=t.look; Q.tag.custom=t.custom;
  if(t.custom){ Q.tag.skyTop=t.skyTop; Q.tag.skyHorizon=t.skyHorizon; } }
function coloursHTML(){ return SG()?SG().html(Q.tag.gradient,{box:tagBoxHTML,picker:pickerHTML}):''; }
/* set the sky ({top,middle,bottom}, an old {top,bottom} or preset name, or an old state: {look, custom, skyTop, skyHorizon}). quiet: no repaint, no save */
function setGradient(g,quiet){ const G=SG(); if(!G) return; const legacy=!!g&&typeof g==='object'&&!('top' in g)&&!('middle' in g)&&!('bottom' in g)&&!('preset' in g);
  applyGradient(legacy?(G.fromAny(g)||G.clean(g)):G.clean(g)); if(quiet===true){ draw(); return; } Q.cp=null; paint(); keep(); }
function loadTag(tag){ const G=SG(); if(!G||!tag) return; const g=G.fromAny(tag); if(g) applyGradient(g); }
function keep(){ const P=window.MMSkyPack; if(P&&P.queueSave) P.queueSave(); }   // the gradient is kept with the sky project
function tagHTML(){
  const T=Q.tag;
  const look=LOOKS.find(l=>l[0]===T.look)||LOOKS[0];
  if(SG()) return coloursHTML()
    +`<p class="hat-lab">Tags around</p><div class="seg" role="radiogroup" aria-label="Tags around">${[4,8].map(n=>`<button type="button" data-tag-count="${n}" class="${T.count===n?'on':''}" aria-pressed="${T.count===n}">${n}</button>`).join('')}</div>`
    +tagSliders();
  return `<p class="hat-lab">Look</p><div class="seg" role="radiogroup" aria-label="Look">${LOOKS.map(l=>`<button type="button" data-tag-look="${l[0]}" class="${look[0]===l[0]?'on':''}" aria-pressed="${look[0]===l[0]}">${l[1]}</button>`).join('')}</div><p class="sub" id="sky-look-sub">${esc(look[2])} A pack is one look, always.</p>
    <p class="hat-lab">Tags around</p><div class="seg" role="radiogroup" aria-label="Tags around">${[4,8].map(n=>`<button type="button" data-tag-count="${n}" class="${T.count===n?'on':''}" aria-pressed="${T.count===n}">${n}</button>`).join('')}</div>`
    +pillHTML('sky-tag-custom','Custom colours',T.custom)
    +(T.custom?`<div class="cbx-row">${tagBoxHTML('skyTop','Sky top')}${tagBoxHTML('skyHorizon','Horizon')}</div>${pickerHTML(['skyTop','skyHorizon'])}<p class="sub">Your colours take the place of the look's sky colours. Sky brightness sets how light they are.</p>`:'')
    +tagSliders();
}
function tagSliders(){ const T=Q.tag;
  return (skyLive()?rangeHTML('tag:skyBright','Sky brightness',T.skyBright,50,200,1,T.skyBright+'%')+rangeHTML('tag:skyColour','Colour strength',T.skyColour,0,200,1,T.skyColour+'%'):'')
    +rangeHTML('tag:ground','Ground brightness',T.ground,50,200,1,T.ground+'%')
    +`<p class="sub">How strongly the sun and sky light the ground. 100% is the game's own light.</p>`
    +rangeHTML('tag:size','Size',T.size,20,95,1,T.size+'%')
    +rangeHTML('tag:height','Height',T.height,0,30,1,T.height+'°')
    +rangeHTML('tag:opacity','Opacity',T.opacity,10,100,1,T.opacity+'%')
    +rangeHTML('tag:glow','Glow',T.glow,25,200,1,T.glow+'%')
    +pillHTML('sky-tag-tint','Tint the tag',T.tintOn)
    +(T.tintOn?`<div class="cbx-row">${tagBoxHTML('tint','Tag tint')}</div>${pickerHTML(['tint'])}`:'')
    +`<div class="hd2"><b>Stars</b><button type="button" class="pill${T.stars?' on':''}" id="sky-tag-stars" role="switch" aria-checked="${T.stars}" aria-label="Stars ${T.stars?'on':'off'}">${T.stars?'On':'Off'}</button></div><p class="sub">Off hides the stars at night too.</p>`;
}
function rangeHTML(id, label, value, min, max, step, out){
  return `<label class="range"><span>${esc(label)}</span><b>${out}</b><input type="range" data-range="${id}" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${esc(label)}"></label>`;
}
function boxHTML(id, label, hex){
  return `<label class="cbx"><input type="color" data-col="${id}" value="${String(hex).toLowerCase()}" aria-label="${esc(label)} colour"><span class="sw" style="--c:${esc(hex)}"></span><span><b>${esc(label)}</b><code>${esc(hex)}</code></span></label>`;
}
function layerBody(id){
  const L=Q.layers[id], C=CATALOG.find(c=>c.id===id);
  if(C.kind==='colour-bright') return boxHTML(id,'Sky colour',L.col)+rangeHTML(id+':bright','Brightness',L.bright,0,100,1,L.bright+'%');
  if(C.kind==='colour') return boxHTML(id,'Horizon colour',L.col);
  if(C.kind==='colour-density') return boxHTML(id,'Cloud colour',L.col)+rangeHTML(id+':dens','Density',L.dens,0,100,1,L.dens+'%');
  if(C.kind==='hats') return `<p class="hat-lab">Cloud hats: Off / Dark / Stock</p><div class="seg" role="radiogroup" aria-label="Cloud hats: Off / Dark / Stock">${[['off','Off'],['dark','Dark'],['stock','Stock']].map(([v,l])=>`<button type="button" data-hats="${v}" class="${L.hats===v?'on':''}">${l}</button>`).join('')}</div>`;
  if(C.kind==='density') return rangeHTML(id+':dens', C.densLabel||'Amount', L.dens,0,100,1,L.dens+'%');
  if(C.kind==='toggle') return `<p class="sub">On turns the disc off. Flare is not a separate control. ${esc(GLOW)}</p>`;
  if(C.kind==='size-bright') return rangeHTML(id+':size','Size',L.size,0,100,1,L.size+'%')+rangeHTML(id+':dens','Brightness',L.dens,0,100,1,L.dens+'%');
  if(C.kind==='png'){
    const pick=`<div class="png-row"><button type="button" class="btn sm" id="sky-dome-pick">Choose a picture</button><span class="name">${L.file?esc(L.file):'No picture yet'}</span>${L.png?'<button type="button" class="link" id="sky-dome-clear">Remove picture</button>':''}</div>${L.file?'':`<p class="sub" id="sky-dome-hint">${esc(TAG_LINE)}</p>`}<p class="sub" id="sky-dome-size">${esc(SIZE_LINE)}</p>${(L.advice||[]).length?`<div id="sky-dome-advice" role="status">${L.advice.map(a=>`<p class="sub warn">${esc(a)}</p>`).join('')}</div>`:''}`;
    if(!SHOW_PREVIEW_ONLY_CONTROLS) return pick+tagHTML();
    return pick+tagHTML()
      +rangeHTML(id+':grid','Grid',L.grid,1,8,1,L.grid+'×'+L.grid)
      +rangeHTML(id+':opacity','Opacity',L.opacity,0,100,1,L.opacity+'%');
  }
  return '';
}
function unified(){ const D=window.MMSkyDome; return !!(D&&D.isLive&&D.isLive()&&D.mount); }
function paint(){
  const root=$('sky-beta'); if(!root) return;
  document.documentElement.classList.toggle('sky-unified',unified());   // 1.8.3: the 360 view hides Cloud Tag's "4 / 8 around"
  if(unified()){   // 1.8.3: one sky builder (see the header)
    if(!root.querySelector(':scope > #sky-unified-note')) root.innerHTML=`<p class="note" id="sky-unified-note">${esc(OTHER_MODS)}</p>`;
    MMSkyDome.mount(root); draw(); return; }
  const order=SHOW_PREVIEW_ONLY_CONTROLS?Q.order:Q.order.filter(id=>id==='dome');
  const missing=CATALOG.filter(c=>!Q.order.includes(c.id));
  const ready=hasPng(), off=Q.busy||!ready?' disabled':'';
  const cards=order.map(id=>{ const C=CATALOG.find(c=>c.id===id), L=Q.layers[id];
    return `<section class="lcard${L.on?'':' dim'}" data-layer="${id}" aria-label="${esc(C.name)}"><div class="hd2"><b>${esc(C.name)}</b>${SHOW_PREVIEW_ONLY_CONTROLS?`<button type="button" class="pill${L.on?' on':''}" data-tog="${id}" role="switch" aria-checked="${L.on}" aria-label="${esc(C.name)} ${L.on?'on':'off'}">${L.on?'On':'Off'}</button><button type="button" class="link" data-remove="${id}">Remove</button>`:''}</div><p class="sub">${esc(C.blurb)}</p><div class="lbody">${layerBody(id)}</div></section>`;
  }).join('');
  const base=SHOW_PREVIEW_ONLY_CONTROLS?`<section class="block" aria-label="Sky base"><b>Sky base</b>
      <div class="seg" role="radiogroup" aria-label="Sky base" id="sky-base">${[['bright','Bright sky'],['dark','Dark sky']].map(([v,l])=>`<button type="button" data-base="${v}" class="${Q.base===v?'on':''}">${l}</button>`).join('')}</div></section>`:'';
  const add=SHOW_PREVIEW_ONLY_CONTROLS?`<div class="add-wrap"><button type="button" class="add-btn" id="sky-add"${missing.length?'':' disabled'}>${missing.length?'+ Add layer':'All layers added'}</button>
      <div class="add-menu" id="sky-add-menu"${Q.addOpen&&missing.length?'':' hidden'}>${missing.map(c=>`<button type="button" data-add="${c.id}"><b>${esc(c.name)}</b><small>${esc(c.blurb)}</small></button>`).join('')}</div></div>`:'';
  root.innerHTML=`<p class="flag"><span class="beta">Cloud Tag (beta)</span> ${esc(TAG_LINE)}</p>
    <p class="note">${esc(OTHER_MODS)}</p>
    ${base}
    ${add}
    <div id="sky-layers">${cards}</div>
    <section class="export" aria-label="Cloud Tag (beta)"><b>Cloud Tag (beta)</b>
      <label>Pack name <input type="text" id="sky-pack" value="${esc(Q.name)}" maxlength="32" spellcheck="false" aria-label="Pack name"></label>
      <p class="note">You get <code id="sky-pack-file">zz_modmaker_sky_${esc(slug(Q.name))}.rpf</code></p>
      <div class="btns"><button type="button" class="btn" id="sky-save"${off}>Save pack</button><button type="button" class="btn primary" id="sky-install"${off}>Install</button></div>
      <p class="note${Q.busy?' busy':Q.done?' ok':''}" id="sky-beta-note" role="status" aria-live="polite">${esc(ready?(Q.note||PACK_NOTE):(gridsOn()?NEED_PNG:NEED_TAG_PNG))}</p>${ready&&Q.done&&Q.noteFile?`
      <p class="note file" id="sky-beta-notefile">${esc(Q.noteFile)}</p>`:''}</section>`;
  if(window.MMSkyPattern) MMSkyPattern.mount(root); // 1.7.6 Sky pattern card under the Cloud Tag card
  if(window.MMSkyDome) MMSkyDome.mount(root); // 1.7.6 Sky dome card (Beta, own pack, Always daytime light): sky-dome.js, last in the panel
  draw();
}
/* t176fix: a pack needs a Cloud Tag picture or the buyer's own picture as a Sky pattern grid (stored by the app) */
function gridReady(){ const P=window.MMSkyPattern, s=P&&typeof P.spec==='function'?P.spec():null; return !!(s&&s.id==='user'&&s.png); }
function hasPng(){ return SHOW_PREVIEW_ONLY_CONTROLS||!!(Q.layers.dome.on&&Q.layers.dome.png)||gridReady(); }
/* Save / Install and the note under them, without repainting the panel (the Sky pattern card calls this after a pick) */
function gate(){ const ready=hasPng(), off=Q.busy||!ready; ['sky-save','sky-install'].forEach(id=>{ const b=$(id); if(b) b.disabled=off; });
  const n=$('sky-beta-note'); if(n&&!Q.busy&&!Q.done) n.textContent=ready?(Q.note||PACK_NOTE):(gridsOn()?NEED_PNG:NEED_TAG_PNG); }
function applyBase(base){
  Q.base=base==='dark'?'dark':'bright';
  Q.layers.sky.on=Q.base!=='dark';
  Q.layers.stars.on=true;
  Q.layers.haze.on=Q.base==='dark';
}
function ensureHats(){
  const H=Q.layers.hats;
  if(!H) return;
  if(H.on&&H.hats!=='off') return;
  H.on=true;
  H.hats=Q.base==='dark'?'dark':'stock';
  const card=document.querySelector('#sky-beta [data-layer="hats"]');
  if(!card) return;
  card.classList.remove('dim');
  const pill=card.querySelector('[data-tog]');
  if(pill){ pill.classList.add('on'); pill.setAttribute('aria-checked','true'); pill.textContent='On'; }
  card.querySelectorAll('[data-hats]').forEach(function(b){ b.classList.toggle('on', b.dataset.hats===H.hats); });
}
function turnOn(id){
  const L=Q.layers[id];
  if(!L||L.on) return;
  L.on=true;
  const card=document.querySelector('#sky-beta [data-layer="'+id+'"]');
  if(!card) return;
  card.classList.remove('dim');
  const pill=card.querySelector('[data-tog]');
  if(pill){ pill.classList.add('on'); pill.setAttribute('aria-checked','true'); pill.textContent='On'; }
}
function loadDome(url){
  Q.layers.dome.url=url||'';
  if(window.MMSkyReal) MMSkyReal.setDome(url);
  draw();
}
function draw(){
  // 1.8.4: the Sky dome card's canvas and the 360 view follow the Sky colours at once (sky-pack.js redraw: rAF-coalesced)
  if(unified()&&window.MMSkyPack&&MMSkyPack.redraw) MMSkyPack.redraw();
  else{ const ST=window.MMSceneThemes; if(ST&&ST.is360&&ST.is360()&&ST.redraw360) ST.redraw360(); }
  const c=$('sky-beta-view'); if(!c) return;
  if(window.MMSkyReal) MMSkyReal.paint(c, Q);
  const chip=$('sky-beta-chip'); if(chip&&SHOW_PREVIEW_ONLY_CONTROLS) chip.textContent='Locked · '+(Q.base==='dark'?'Dark sky':'Bright sky');
}
function ensure(){
  if($('sky-beta')) return;
  const scroll=$('panel-scroll'); if(!scroll) return;
  const el=document.createElement('div'); el.id='sky-beta'; el.hidden=true; el.setAttribute('aria-label','Cloud Tag (beta)');
  scroll.insertBefore(el, scroll.firstChild);
  const stage=$('preview-stage');
  if(stage&&!$('sky-beta-view')){
    const c=document.createElement('canvas'); c.id='sky-beta-view'; c.setAttribute('aria-label','Sky preview');
    stage.appendChild(c);
    const chip=document.createElement('span'); chip.className='chip'; chip.id='sky-beta-chip'; chip.hidden=true; chip.textContent='Locked · Bright sky';
    const tl=stage.querySelector('.ov-tl'); if(tl) tl.appendChild(chip);
  }
  scroll.addEventListener('click', onClick);
  scroll.addEventListener('input', onInput);
  scroll.addEventListener('change', onChange);
  scroll.addEventListener('pointerdown', onDown);
}
function live(){ return !!Q.live; }
function dayNight(hidden){ const el=$('preview-light'); if(el) el.hidden=hidden; }
function enter(){ Q.on=true; document.body.classList.add('sky-beta-on'); const chip=$('sky-beta-chip'); if(chip) chip.hidden=!SHOW_PREVIEW_ONLY_CONTROLS; dayNight(true); ensure(); paint(); }
function leave(){ Q.on=false; document.body.classList.remove('sky-beta-on'); const chip=$('sky-beta-chip'); if(chip) chip.hidden=true; dayNight(false); }
async function refreshConflict(){
  const st=await call('getSkyInstallState');
  const names=st&&st.otherSkyPacks||[];
  Q.conflict=names.length?(CONFLICT+' ('+names.join(', ')+').'):'';
  if(Q.on) paint();
}
async function run(install){ const PR=window.MMPress; if(PR) PR.begin('sky');
  if(Q.busy||!hasPng()) return PR&&PR.end(Q.busy?'busy':'nothing_to_change'); Q.busy=true; Q.done=false; Q.noteFile=''; Q.note=install?'Installing…':'Saving…'; paint();
  const opts={name:Q.name, beta:spec()};
  const r=await call(install?'installSky':'exportSky', opts);
  if(!r){ if(PR) PR.end('unavailable'); Q.busy=false; Q.note='Sky is not available in this build.'; paint(); return; }
  if(r.ok===false){ Q.busy=false; Q.note=r.message||r.error||'That did not work.'; paint(); if(window.MMFail) MMFail.preflight(r,'sky',()=>run(install)); return; }
  if(install&&r.started){ Q.note='Installing…'; paint(); return; }
  Q.busy=false; Q.done=true;
  Q.note=savedNote(r);
  paint();
}
function savedNote(r){ return 'Saved '+(r&&r.path?r.path:'the pack')+'. Drop it in your FiveM mods folder.'; }
/* 1.8.7: the same words as the Sky dome card; the file name goes on a smaller line under it */
function installedNote(){ return 'Installed to FiveM. Restart FiveM to see your sky.'; }
function installedFile(){ return 'File: zz_modmaker_sky_'+slug(Q.name)+'.rpf in your FiveM mods folder'; }
function onClick(e){
  if(!$('sky-beta')||$('sky-beta').hidden) return;
  const base=e.target.closest('[data-base]');
  if(base){ applyBase(base.dataset.base); Q.addOpen=false; paint(); return; }
  if(e.target.id==='sky-add'){ Q.addOpen=!Q.addOpen; paint(); return; }
  const add=e.target.closest('[data-add]');
  if(add){ const id=add.dataset.add; if(!Q.order.includes(id)){ Q.order.push(id); Q.layers[id]=Object.assign({}, DEFAULTS[id], Q.layers[id], {on:true}); } Q.addOpen=false; paint(); return; }
  const rem=e.target.closest('[data-remove]');
  if(rem){ Q.order=Q.order.filter(x=>x!==rem.dataset.remove); Q.addOpen=false; paint(); return; }
  const tog=e.target.closest('[data-tog]');
  if(tog){ const id=tog.dataset.tog; Q.layers[id].on=!Q.layers[id].on; paint(); return; }
  const hats=e.target.closest('[data-hats]');
  if(hats){ Q.layers.hats.hats=hats.dataset.hats; Q.layers.hats.on=true; paint(); return; }
  if(e.target.id==='sky-dome-clear'){ Q.layers.dome.png=''; Q.layers.dome.file=''; Q.layers.dome.advice=[]; loadDome(''); paint(); return; }
  if(e.target.id==='sky-dome-pick'){ pick(); return; }
  const look=e.target.closest('[data-tag-look]');
  if(look){ Q.tag.look=look.dataset.tagLook; paint(); return; }
  const count=e.target.closest('[data-tag-count]');
  if(count){ Q.tag.count=+count.dataset.tagCount===8?8:4; paint(); return; }
  if(e.target.id==='sky-tag-stars'){ Q.tag.stars=!Q.tag.stars; paint(); return; }
  if(e.target.id==='sky-tag-custom'){ Q.tag.custom=!Q.tag.custom; Q.cp=null; paint(); return; }
  if(e.target.id==='sky-tag-tint'){ Q.tag.tintOn=!Q.tag.tintOn; Q.cp=null; paint(); return; }
  const box=e.target.closest('[data-tagcol]');
  if(box){ pickerToggle(box.dataset.tagcol); return; }
  const cp=e.target.closest('[data-cp]');
  if(cp&&cp.dataset.cp==='done'){ const key=Q.cp?Q.cp.key:''; Q.cp=null; pickerPaint(key); return; }
  if(e.target.id==='sky-save'){ run(false); return; }
  if(e.target.id==='sky-install'){ run(true); return; }
}
async function pick(){
  const r=await call('pickSkyFile','logo_grid');
  if(!r||r.cancelled) return;
  if(r.ok===false){ Q.layers.dome.advice=[r.message||"Couldn't read that picture."]; paint(); return; }
  Q.layers.dome.png=r.path||''; Q.layers.dome.file=r.name||'picture.png'; Q.layers.dome.on=true;
  Q.layers.dome.advice=Array.isArray(r.advice)?r.advice.map(String).slice(0,3):[];
  Q.layers.dome.url=r.url||'';
  paint();
  const name=document.querySelector('#sky-beta .png-row .name');
  if(name) name.textContent=Q.layers.dome.file;
  if(window.MMSkyReal) MMSkyReal.setDome(Q.layers.dome.url);
}
function onInput(e){
  const t=e.target;
  if(t.id==='sky-pack'){ Q.name=t.value; const f=$('sky-pack-file'); if(f) f.textContent='zz_modmaker_sky_'+slug(t.value)+'.rpf'; return; }
  if(t.dataset&&t.dataset.cp&&Q.cp){
    if(t.dataset.cp==='hue'){ Q.cp.h=+t.value||0; pickerSet('', 'hue'); }
    if(t.dataset.cp==='hex'){ const v=String(t.value||'').trim().toUpperCase(), hex=v[0]==='#'?v:'#'+v;
      if(/^#[0-9A-F]{6}$/.test(hex)){ const c=hexHsv(hex); if(c.s>0&&c.v>0) Q.cp.h=c.h; Q.cp.s=c.s; Q.cp.v=c.v; pickerSet(hex, 'hex'); } }
    return; }
  const r=t.closest&&t.closest('[data-range]'); if(!r||!$('sky-beta')||$('sky-beta').hidden) return;
  const parts=r.dataset.range.split(':'); const id=parts[0], key=parts[1];
  if(id==='tag'){ Q.tag[key]=+r.value; const out=r.parentElement.querySelector('b'); if(out) out.textContent=Q.tag[key]+(key==='height'?'°':'%'); draw(); return; }
  const L=Q.layers[id]; if(!L) return;
  L[key]=+r.value;
  turnOn(id);
  if(id==='clouds'&&key==='dens') ensureHats();
  const b=r.parentElement.querySelector('b');
  if(b) b.textContent=key==='grid'?(L.grid+'×'+L.grid):(L[key]+'%');
  draw();
}
function onChange(e){
  const t=e.target; if(!t||!t.dataset) return;
  if(!t.dataset.col) return;
  const L=Q.layers[t.dataset.col]; if(!L) return;
  L.col=t.value.toUpperCase(); L.on=true; paint();
}
function onDone(r){
  if(!Q.on||!r||!['installSky','undoSky','importSky'].includes(r.task)) return false;
  if(r.task==='installSky'&&r.code==='confirm_loose'&&!Q.looseAsked){
    Q.looseAsked=true;
    const files=(r.loose||[]).join('\n');
    const yes=window.confirm('Restore or remove only these files from an earlier sky install?\n'+files);
    if(yes){ call('installSky', {name:Q.name, beta:spec(), confirmLoose:true}); return true; }
    Q.busy=false; Q.note='Install cancelled.'; paint(); return true;
  }
  Q.busy=false; Q.done=r.ok!==false;
  Q.noteFile=r.ok!==false&&r.task==='installSky'?installedFile():'';
  Q.note=r.ok===false?(r.message||r.error||'That did not work.'):r.task==='installSky'?installedNote():r.task==='undoSky'?'Sky install undone.':PACK_NOTE;
  paint(); return true;
}
window.MMSkyBeta={live:live, enter:enter, leave:leave, repaint:()=>{ if(Q.on) paint(); }, unified:unified, spec:spec, state:()=>Q, gradient:()=>Object.assign({},Q.tag.gradient), setGradient:setGradient, coloursHTML:coloursHTML, loadTag:loadTag, ui:{boxHTML:tagBoxHTML, pickerHTML:pickerHTML, draw:draw, gate:gate}};
MM.hook('init', function(){
  ensure();
  const br=MM.bridge; if(br){ const pd=br.onInstallDone, pp=br.onInstallProgress;
    br.onInstallDone=function(r){ if(onDone(r)) return; if(pd) pd(r); };
    br.onInstallProgress=function(p){ if(Q.on&&p&&p.task==='installSky'){ Q.note=p.message||'Installing…'; const n=$('sky-beta-note'); if(n) n.textContent=Q.note; return; } if(pp) pp(p); }; }
  // The startup loader waits for this: an app that opens on the Sky tab must not show the earlier Sky page first.
  const free=MM.startupHold?MM.startupHold():()=>{};
  boot().then(free,free);
});
async function boot(){
  const q=new URLSearchParams(location.search);
  let on=q.get('skybeta')==='1';
  if(!on){ const feat=await call('getFeatureStates'); const eng=await call('getSkyEngine');
    on=!!(feat&&feat.sky==='live'&&(!eng||eng.sky!==false)); }
  Q.live=on;
  document.documentElement.classList.toggle('sky-beta', on);
  const soon=$('modtab-sky-soon'), badge=$('modtab-sky-beta');
  if(soon) soon.hidden=on; if(badge) badge.hidden=!on;
  if(on) refreshConflict();
  if(on&&(q.get('skybeta')==='1'||document.body.dataset.mod==='sky')&&window.MMTracers) window.MMTracers.setMod('sky');
}
})();
