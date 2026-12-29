/* ModMaker UI kit: Tracer look (1.7). Texture (1.8.2: was the Style chips), typed word, Thickness, Stay, Colour, Smoke, and the Tracers On/Off switch.
   Built like the approved tracer-sliders mockup (Expanded layout). Every param starts null = stock tracer untouched; nothing is sent
   until a control is used. Tracers Off sends tracer-master=off, which means no tracer changes in the pack at all.
   Smoke On/Off (preview fixes, extra e): On sends a smoke preset (cyan or red) and clears the old tracer-smoke value. Off sends no
   preset AND tracer-smoke "off", so the pack has NO smoke wisp at all (the engine's --tracer-smoke off) and no preview draws one.
   Assumption: Off means no smoke. The first change to the tracer line also writes tracer-smoke "off" when smoke was never set, so
   a new design whose switch shows Off really has none. A design saved earlier (tracer-smoke null, no preset) keeps the stock grey
   wisp in its pack, and the previews show it, until the switch is used. Host rules live in modmaker/tracer_ui.py.
   Thickness and Stay follow the slider WHILE it moves (extra b): each step is sent as a not-final change, the release is the final one.
   No Glow switch (1.7.6, Jay Dec 15 2026: "customers just pick a colour and the app handles the rest"). The colour alone decides the
   look: every colour is exported solid (normal blending, opaque for its life, the bold width; modmaker/tracer_ui.py view). The old
   tracer-glow-mode an earlier design saved is left in the design as it is and ignored; nothing on this page reads or writes it.
   Black and dark colours are colours like any other: the page takes them with no message.
   Colour presets (approved mockup, Dec 13 2026): the Colour row starts with four bubbles, Black / White / RGB / Custom, then the quick
   swatches (red, cyan, green, purple, gold). Every bubble and swatch has data-tip (an instant tooltip with its name) and a title.
     Black  = tracer-color #000000 (the dark path above)          White = tracer-color #FFFFFF
     RGB    = tracer-rgb "on" or "shot" and tracer-color null      Custom = the colour wheel input (#tl-pick-in), any other colour
   RGB has two options (Jay Dec 13, 1:50 PM), a small choice under the bubbles shown only while RGB is selected (#tl-rgb-mode):
     RGB        tracer-rgb "on":   the standard one (1.7.4: rig clip A). The whole tracer is a rainbow along the line, red at the
                                   gun (the bubble's swatch follows the Start). In the code this mode is "on" / "cycle"
     RGB Cycle  tracer-rgb "shot": every shot is a different colour (in the code: "shot" / "Random per shot")
   The names a person sees are RGB and RGB Cycle; each chip has a hover tooltip (data-tip and title).
   Start: White | Black (tracer-rgb-start, Jay Dec 13, 1:55 PM): a second small row (#tl-rgb-start), shown only while the standard
     RGB is chosen (not for RGB Cycle). Black (the default; null and "black", 1.7.4) is clip A's picture:
     the hue wheel from red at the gun; the colour keys over the life light it. White (saved only) adds a white band at the gun end,
     which shows the key's own colour there, so the gun end never goes dark. Tooltips "Start: White" / "Start: Black". The RGB bubble's swatch follows.
   A colour bubble, a quick swatch or the picker clears tracer-rgb. A saved colour that is not black, white or a quick swatch shows as
   the Custom bubble filled with that colour (so old saved custom colours load as Custom). No popups, no messages.
   The presets only pick the colour: Thickness, Stay and Smoke are never changed or locked by them.
   Texture styles (Dec 13 2026): the Style row lists Line, Wave (Squiggly), Your word and then every tracer texture the host has
   (getTracerTextures: loaded from the server, kept on this PC, modmaker/tracer_textures.py). A texture chip saves tracer-style
   "tex:<id>". Nothing about a texture is written in this file: its name, default colour, smoke default and picture come with it, so a
   new texture on the server shows up here with no app build. The list is asked for at start and every time the Tracers tab opens
   (syncTracerTextures; the answer arrives as onTracerTextures). A design whose texture is not on this PC shows and exports as Line,
   and #tl-tex-note says so; the saved style is not changed, so the design uses the texture again when it is back.
   1.8.2 tracer texture library (Jay, Dec 20 2026: "the textures should have a texture library instead of the style"): the Style chip
   row is gone. One Texture row (#tl-tex-row) shows the tracer's picture (thumbnail + name) with a Texture Library button and, when it
   is not Stock, Reset to Stock. The button opens the shared Texture Library (texlib/texlib-picker.js) on its Tracers category: the
   library's tracers (texlib-content, the live R2 library, Your PNG uploads) in the grid, and Stock, Wave and Your word as built-in
   choices above it. The saved value is still tracer-style (null / line = Stock, wave, word, tex:<id>), so every saved design, preset
   and .mmconfig loads as before; a legacy name ("default", "solid", ...) is read as the look it means (MMTracerLookSim.normStyle =
   tracer_ui.normalise_style). Stock on a design nobody changed writes nothing (the pack stays byte for byte the stock one). */
(function(){
'use strict';
const MM=window.MM, TF=window.TRACER_FIELDS; if(!MM||!TF) return;
const {S,$}=MM;
const THICK=[25,50,100,150,200,250,300,400], STAY=[50,100,150,200,400,800], STAY_LABEL=['0.02s','0.06s','0.08s','0.11s','0.23s','0.5s'];
/* 1.7.4 rgblook: the standard RGB (clip A) lives RGB_LIFE (0.18-0.30 s, the export's own numbers in tracer-look-sim.js), not the
   stock 0.06 s, so its Stay readout and ticks are that life x Stay */
const rgbStayLabels=()=>{ const L=window.MMTracerLookSim, life=L&&L.RGB_LIFE?(L.RGB_LIFE[0]+L.RGB_LIFE[1])/2:0.24156; return STAY.map(p=>{ const v=life*p/100; return (v<1?v.toFixed(2):v.toFixed(1))+'s'; }); };
const stayLabels=()=>rgbMode()==='on'?rgbStayLabels():STAY_LABEL;
// 1.7.6.1 (Jay, Dec 19): the quick swatch row is gone: Black, White, RGB, Custom only. A saved red/cyan/... now shows as Custom.
const COLOURS=[]; // quick swatches (was red, cyan, green, purple, gold)
const PRESETS=[['black','Black','#000000'],['white','White','#FFFFFF'],['rgb','RGB',null]]; // the Custom bubble is the picker (4th)
const RGB_MODES=[['on','RGB','RGB: rainbow along the whole tracer'],['shot','RGB Cycle','RGB Cycle: a different colour every shot']]; // [tracer-rgb value, name shown, hover tooltip]
const RGB_STARTS=[['white','White','Start: White'],['black','Black','Start: Black']]; // [tracer-rgb-start value, name shown, hover tooltip]; standard RGB only
const BLACK='#000000', WHITE='#FFFFFF';
const DEFAULT_COLOUR={line:'red',wave:'white',word:'white'};
const SMOKES={cyan:'#00E5FF',red:'#FF2A2A'}; // the two names older designs saved (tracer_ui.SMOKE_PRESETS). 1.8.6 (Jay): no swatches, one colour bubble that opens the wheel
const smokeHex=v=>SMOKES[v]||(/^#[0-9A-Fa-f]{6}$/.test(String(v||''))?String(v).toUpperCase():null);
const STYLES=[['line','Line'],['wave','Wave (Squiggly)'],['word','Your word']]; // built in; the server's textures follow them (LS.textures())
const LS=window.MMTracerLookSim||{}, texOf=s=>LS.texture?LS.texture(s):null, texId=s=>LS.texId?LS.texId(s):null, texList=()=>LS.textures?LS.textures():[];
const defaultHex=s=>{ const T=texOf(s); return T?T.defaultColour:hexOf(DEFAULT_COLOUR[s]); };
const WORD_MAX=16, DEFAULT_WORD='SP'; // 1.7.6.1 (Jay): default SP (was NEB). 1.7.6: 16 characters (tracer_ui.WORD_MAX; 12 before)
/* 1.7.6 word tracer (Jay's mockup, Dec 14 2026): WORD, glowing tracer line, WORD ... Two small chip rows under the Word box, shown only
   for Your word. [saved value, name shown, hover tooltip]; nothing saved = the first default (tracer_ui.WORD_STYLE_DEFAULT / WORD_SPACING_DEFAULT) */
const WORD_STYLES=[['condensed','Bold condensed','Bold condensed (default): thick, narrow letters'],['chrome','Chrome','Chrome: tall letters with metal bands'],['neon','Neon outline','Neon outline: hollow glowing letters']];
const WORD_SPACINGS=[['short','Short','Short: half a word of tracer line between words'],['medium','Medium','Medium (default): a word of tracer line between words'],['long','Long','Long: two words of tracer line between words']];
const wordStyle=()=>WORD_STYLES.some(s=>s[0]===raw('tracer-word-style'))?raw('tracer-word-style'):'condensed';
const wordSpacing=()=>WORD_SPACINGS.some(s=>s[0]===raw('tracer-word-spacing'))?raw('tracer-word-spacing'):'medium';
const raw=id=>S.params[id]==null?null:S.params[id];
const set=(id,val,final)=>MM.setParam(id,val,{final:final!==false});
const hexOf=name=>name==='white'?WHITE:name==='black'?BLACK:(COLOURS.find(c=>c[0]===name)||[])[1];
const rgbMode=()=>{ const m=raw('tracer-rgb'); return (m==='on'||m==='shot')&&!raw('tracer-color')?m:null; }; // the RGB preset: a saved colour wins (modmaker/tracer_ui.py rgb_mode)
const rgbOn=()=>rgbMode()!==null;
const rgbStart=()=>raw('tracer-rgb-start')==='white'?'white':'black'; // no value saved: black, clip A's look (1.7.4; modmaker/tracer_ui.py rgb_start / RGB_START_DEFAULT)
const nearestIndex=(list,val,dflt)=>{ if(val==null) return dflt; let b=dflt,bd=1e9; list.forEach((x,i)=>{ const d=Math.abs(x-Number(val)); if(d<bd){ bd=d; b=i; } }); return b; };
let lastSmoke=SMOKES.cyan, booted=false, texKnown=false, texState=null;

const masterOff=()=>raw('tracer-master')==='off';
const normStyle=s=>LS.normStyle?LS.normStyle(s):s; // 1.8.2: a legacy name is the look it means (tracer_ui.normalise_style)
const savedStyle=()=>normStyle(raw('tracer-style'));
const style=()=>{ const s=savedStyle(); return (STYLES.some(x=>x[0]===s)||texOf(s))?s:'line'; }; // a texture that is not here is Line, as it exports
const missingTex=()=>{ const s=savedStyle(), id=texId(s); return id&&texKnown&&!texOf(s)?id:null; };
const touched=()=>['tracer-style','tracer-word','tracer-thickness-pct','tracer-duration-pct','tracer-glow-mode'].some(k=>k==='tracer-style'?savedStyle()!=null:raw(k)!=null);
// any change to the tracer line writes the style too, so the host knows the new look owns the colour (and draws it solid)
function touch(){ if(savedStyle()==null){ set('tracer-style',style()); if(raw('tracer-smoke')==null&&raw('tracer-smoke-preset')==null) set('tracer-smoke','off'); /* the Smoke switch shows Off: really no smoke */ } }
// Smoke switch: On = the last smoke colour; Off = no smoke at all (tracer-smoke off). A preset and tracer-smoke off never stay set together.
function setSmoke(on){ if(smokeWheel){ smokeWheel=false; MM.closeWheel(true); } if(on){ if(raw('tracer-smoke')!=null) set('tracer-smoke',null); set('tracer-smoke-preset',lastSmoke); } else { if(raw('tracer-smoke-preset')!=null) set('tracer-smoke-preset',null); set('tracer-smoke','off'); } }
/* The Smoke bubble: the app's own colour wheel. Every step shows in the previews; Done is one undo step, Cancel puts the saved value back. */
let smokeWheel=false;
function openSmokeWheel(){
  const id='tracer-smoke-preset', b=$('tl-smoke-pick'), was=raw(id); if(!MM.openWheel||was==null) return;
  MM.openWheel({key:id,title:'Smoke colour',anchor:b,begin(){ smokeWheel=true; },get(){ return smokeHex(raw(id))||lastSmoke; },fresh(){ return false; },
    set(hex,final){ MM.setParam(id,String(hex).toUpperCase(),{final:!!final,noHistory:true}); sync(); },
    cancel(){ smokeWheel=false; MM.setParam(id,was,{final:true,noHistory:true}); sync(); },
    keep(){ smokeWheel=false; const now=raw(id); if(now!=null&&now!==was){ S.dragStart[id]=was; set(id,now); } return smokeHex(now); }}); }
// while a slider moves: the previews follow every step (not final), and the release makes one undo step from the value before the drag
function live(id,val){ if(S.dragStart&&!(id in S.dragStart)) S.dragStart[id]=raw(id); set(id,val,false); }

const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* 1.8.2: the Texture row. What the tracer's picture is now: {kind, style, id, name, sub, src}. kind: stock | wave | word | library |
   png (Your PNG) | texture (a server texture) | missing (a tex:<id> this PC cannot use: it shows and exports as Stock) | pending
   (picked in the Texture Library a moment ago; its picture is on its way from the app). */
function libLabel(id){ const X=window.MMTexlib, pv=X&&X._st&&X._st.previews&&X._st.previews['tracers/'+id]; return pv&&pv.label?String(pv.label):null; }
function textureInfo(){
  const s=savedStyle(), st=style(), T=texOf(st), id=texId(s);
  if(T) return {kind:T.mine?'png':T.library?'library':'texture',style:st,id:T.id,name:T.name,sub:T.mine?'Your PNG':T.library?'Texture Library':'Texture',src:T.src||null};
  if(id) return {kind:texKnown&&!pendingTex?'missing':'pending',style:s,id,name:libLabel(id)||id,sub:texKnown&&!pendingTex?'Not on this PC: shows and exports as Stock':'Loading the picture…',src:null};
  if(st==='wave') return {kind:'wave',style:'wave',id:null,name:'Wave (Squiggly)',sub:'Built-in',src:null};
  if(st==='word') return {kind:'word',style:'word',id:null,name:'Your word',sub:raw('tracer-word')||DEFAULT_WORD,src:null};
  return {kind:'stock',style:s==null?null:'line',id:null,name:'Stock',sub:touched()?'GTA tracer line':'GTA tracer, default',src:null}; }
const faceColour=()=>{ if(rgbOn()) return null; const c=raw('tracer-color'); return /^#[0-9A-Fa-f]{6}$/.test(String(c||''))?String(c).toUpperCase():touched()?defaultHex(style()):'#FFD27A'; };
const RAINBOW_CSS='linear-gradient(90deg,#FF0000,#FF8000,#FFFF00,#00FF00,#00A0FF,#4B00FF,#A000FF)';
function faceHtml(info){ const c=faceColour(), paint=c||RAINBOW_CSS;
  if(info.kind==='stock') return '<span class="tl-face stock" aria-hidden="true"><b>GTA</b></span>';
  if(info.kind==='wave') return `<span class="tl-face wave" aria-hidden="true"><i style="background:${paint}"></i></span>`;
  if(info.kind==='word') return `<span class="tl-face word" aria-hidden="true"><b style="${c?'color:'+c:'background:'+RAINBOW_CSS+';-webkit-background-clip:text;background-clip:text;color:transparent'}">${esc(String(info.sub).slice(0,6))}</b></span>`;
  if(info.src) return `<span class="tl-face tex" aria-hidden="true"><i style="background:${paint};-webkit-mask-image:url('${info.src}');mask-image:url('${info.src}')"></i></span>`;
  return `<span class="tl-face empty" aria-hidden="true"><b>${info.kind==='pending'?'…':'?'}</b></span>`; }
/* the list changed (or arrived): the Texture row is drawn again, nothing is saved. (1.8.2: was the Style chips; the name is kept for callers) */
function renderChips(){ if(booted) syncTexture(); }
function syncTexture(){ const row=$('tl-tex-row'); if(!row) return;
  const info=textureInfo(), h=faceHtml(info), f=$('tl-tex-face');
  if(f.dataset.h!==h){ f.innerHTML=h; f.dataset.h=h; }
  $('tl-tex-name').textContent=info.name; $('tl-tex-sub').textContent=info.sub;
  row.dataset.kind=info.kind; row.dataset.style=info.style==null?'':info.style; row.dataset.textures=String(texList().length);
  $('tl-tex-open').title='Texture Library: '+info.name; $('tl-tex-open').setAttribute('aria-label','Tracer texture: '+info.name+'. Open the Texture Library');
  $('tl-tex-reset').hidden=info.kind==='stock'; }
let pendingTex=null; // {style, colour}: a Texture Library pick the page has no picture for yet (a new upload, or the list is on its way)
function settlePending(){ if(!pendingTex) return; const p=pendingTex, T=texOf(p.style);
  if(savedStyle()!==p.style){ pendingTex=null; return; }
  if(!T) return;
  pendingTex=null; /* the picture arrived: the texture's own defaults, unless the person changed the colour meanwhile */
  if(!rgbOn()&&raw('tracer-color')===p.colour&&T.defaultColour!==p.colour) set('tracer-color',T.defaultColour);
  if(T.smoke&&raw('tracer-smoke-preset')==null) set('tracer-smoke-preset',T.smoke); }
function refreshTextures(){ const br=MM.bridge; if(!br||typeof br.getTracerTextures!=='function') return;
  Promise.resolve().then(()=>br.getTracerTextures()).then(st=>{ applyTextures(st); if(pendingTex&&!texOf(pendingTex.style)) askTextures('tab'); }).catch(()=>{}); }
function applyTextures(st){ if(!st||st.ok===false||!LS.setTextures) return; texState=st; texKnown=true; LS.setTextures(st.textures||[]); }
function askTextures(reason){ const br=MM.bridge; if(!br||typeof br.syncTracerTextures!=='function') return; Promise.resolve().then(()=>br.syncTracerTextures({reason})).catch(()=>{}); }
function afterStart(f){ if(document.getElementById('sl')) window.addEventListener('startuploader:hidden',()=>setTimeout(f,0),{once:true}); else f(); }   // 1.9.2: nobody sees these pictures while the loading screen is up
function loadTextures(){ const br=MM.bridge; if(!br||typeof br.getTracerTextures!=='function'||!LS.setTextures) return;
  LS.onTextures(()=>{ settlePending(); renderChips(); if(booted){ MM.fire('renderTracers'); if(MM.preview&&MM.preview.dirty) MM.preview.dirty(); } });
  br.onTracerTextures=applyTextures;
  afterStart(()=>Promise.resolve().then(()=>br.getTracerTextures()).then(applyTextures).catch(()=>{}).then(()=>askTextures('start')));
  new MutationObserver(()=>{ if(document.body.dataset.mod==='tracers') askTextures('tab'); }).observe(document.body,{attributes:true,attributeFilter:['data-mod']}); }
function html(){
  const dots=COLOURS.map(c=>`<button type="button" class="tl-dot tp-q" data-colour="${c[0]}" data-tip="${c[2]}" title="${c[2]}" aria-label="${c[2]}" aria-pressed="false" style="background:${c[1]}"></button>`).join('');
  const bubbles=PRESETS.map(b=>`<button type="button" class="tp-b tp-${b[0]}" data-preset="${b[0]}" data-tip="${b[1]}" title="${b[1]}" aria-label="${b[1]}" aria-pressed="false"></button>`).join('');
  const modes=RGB_MODES.map(m=>`<button type="button" class="tl-chip tp-m" data-rgbmode="${m[0]}" role="radio" aria-checked="false" data-tip="${m[2]}" title="${m[2]}" aria-label="${m[2]}">${m[1]}</button>`).join('');
  const starts=RGB_STARTS.map(m=>`<button type="button" class="tl-chip tp-m" data-rgbstart="${m[0]}" role="radio" aria-checked="false" data-tip="${m[2]}" title="${m[2]}" aria-label="${m[2]}">${m[1]}</button>`).join('');
  const ticks=a=>a.map((t,i)=>`<span style="left:${+(i/(a.length-1)*100).toFixed(3)}%">${t}</span>`).join(''); // 1.7.5 Q4: each label under its own stop; layout-fit.js thins them when they would touch
  const wchips=(list,attr)=>list.map(m=>`<button type="button" class="tl-chip tl-wchip" data-${attr}="${m[0]}" role="radio" aria-checked="false" data-tip="${m[2]}" title="${m[2]}" aria-label="${m[2]}">${m[1]}</button>`).join('');
  return `<section class="sec open tr-sec" id="sec-tr-look" data-sec="tr-look"><div class="sh"><span class="si"><i data-ic="tracer"></i></span><span class="st">Tracer</span><span class="ss"></span></div><div class="sb">
  <div class="tl-row" id="tl-master-row"><span class="tl-lab">Tracers</span><button type="button" class="tog on" id="tl-master" role="switch" aria-checked="true" aria-label="Tracers"></button></div>
  <div class="tl-main" id="tl-main">
   <div class="tl-row tl-tex-row" id="tl-tex-row" data-kind="stock"><span class="tl-lab">Texture</span><div class="tl-tex">
    <button type="button" class="tl-texbtn" id="tl-tex-open" data-txl-open="tracer" aria-haspopup="dialog"><span class="tl-tex-face" id="tl-tex-face"></span><span class="tl-tex-txt"><b id="tl-tex-name">Stock</b><small id="tl-tex-sub">GTA tracer, default</small></span><em>Texture Library</em></button>
    <button type="button" class="tr-stock tl-tex-reset" id="tl-tex-reset" hidden>Reset to Stock</button></div></div>
   <div class="tl-row tl-note" id="tl-tex-note" role="status" hidden><span class="tl-lab"></span><span class="tl-msg" id="tl-tex-msg"></span></div>
   <div class="tl-row" id="tl-word-row" hidden><label for="tl-word">Word</label><div class="tl-word"><input id="tl-word" maxlength="${WORD_MAX}" spellcheck="false" autocomplete="off" value=""><span class="tl-cnt" id="tl-cnt">0/${WORD_MAX}</span></div></div>
   <div class="tl-row" id="tl-wstyle-row" hidden><span class="tl-lab">Word style</span><div class="tl-chips" id="tl-wstyles" role="radiogroup" aria-label="Word style">${wchips(WORD_STYLES,'wstyle')}</div></div>
   <div class="tl-row" id="tl-wspace-row" hidden><span class="tl-lab">Spacing</span><div class="tl-chips" id="tl-wspaces" role="radiogroup" aria-label="Spacing between words">${wchips(WORD_SPACINGS,'wspace')}</div></div>
   <div class="tl-row"><label for="tl-thick">Thickness</label><div class="tl-sl"><input id="tl-thick" type="range" min="0" max="${THICK.length-1}" step="1" value="${THICK.indexOf(100)}" aria-label="Thickness"><div class="tl-ticks">${ticks(THICK)}</div></div><div class="tl-val" id="tl-thick-val">100%</div></div>
   <div class="tl-row"><label for="tl-stay">Stay</label><div class="tl-sl"><input id="tl-stay" type="range" min="0" max="${STAY.length-1}" step="1" value="1" aria-label="Stay"><div class="tl-ticks">${ticks(STAY_LABEL)}</div></div><div class="tl-val" id="tl-stay-val">0.06s</div></div>
   <div class="tl-row"><span class="tl-lab">Colour</span><div class="tl-sw tp-row" id="tl-colours"><div class="tp-grp" role="group" aria-label="Colour presets">${bubbles}<label class="tl-pick tp-b tp-custom" id="tl-pick" data-preset="custom" data-tip="Custom" title="Custom" aria-label="Custom colour">+<input type="color" id="tl-pick-in" value="#ff8800" aria-label="Custom colour"></label></div><div class="tp-mode" id="tl-rgb-mode" role="radiogroup" aria-label="RGB mode" hidden>${modes}</div><div class="tp-mode tp-start" id="tl-rgb-start" role="radiogroup" aria-label="RGB start colour" hidden><span class="tp-lab">Start</span>${starts}</div>${dots?'<span class="tp-sep" aria-hidden="true"></span>'+dots:''}</div></div>
   <div class="tl-row"><span class="tl-lab">Smoke</span><button type="button" class="tog" id="tl-smoke" role="switch" aria-checked="false" aria-label="Smoke"></button><div class="tl-sw" id="tl-smokes" hidden><button type="button" class="tp-b on" id="tl-smoke-pick" data-cw data-tip="Smoke colour" title="Smoke colour" aria-label="Smoke colour" aria-haspopup="dialog"></button></div></div>
  </div></div></section>`;
}

function build(){
  const body=$('tracers-body'); if(!body||$('sec-tr-look')) return;
  const anchor=$('sec-tr-line')||body.querySelector('.tr-sec');
  const tmp=document.createElement('div'); tmp.innerHTML=html();
  const sec=tmp.firstElementChild;
  if(anchor) body.insertBefore(sec,anchor); else body.appendChild(sec);
  ['sec-tr-line','sec-tr-smoke'].forEach(id=>{ const el=$(id); if(el){ el.hidden=true; el.classList.add('tl-legacy'); } }); // the old Tracer and Tracer smoke controls: replaced by this one
  MM.injectIcons&&MM.injectIcons(sec);
  MM.buildToggle($('tl-master'),on=>set('tracer-master',on?null:'off'));
  MM.buildToggle($('tl-smoke'),on=>setSmoke(on));
  $('tl-tex-reset').addEventListener('click',()=>resetTexture());
  /* the Texture Library button: texlib-picker.js opens on it (data-txl-open="tracer", a capture listener). Without the library: nothing to open */
  const wordIn=$('tl-word');
  wordIn.addEventListener('input',()=>{ const w=cleanWord(wordIn.value); if(wordIn.value!==w) wordIn.value=w; $('tl-cnt').textContent=w.length+'/'+WORD_MAX; touch(); set('tracer-word',w||null,false); });
  wordIn.addEventListener('change',()=>{ set('tracer-word',cleanWord(wordIn.value)||null); });
  $('tl-wstyles').addEventListener('click',e=>{ const b=e.target.closest('[data-wstyle]'); if(b) pickWordStyle(b.dataset.wstyle); });
  $('tl-wspaces').addEventListener('click',e=>{ const b=e.target.closest('[data-wspace]'); if(b) pickWordSpacing(b.dataset.wspace); });
  $('tl-thick').addEventListener('input',()=>{ const p=THICK[$('tl-thick').value]; $('tl-thick-val').textContent=p+'%'; touch(); live('tracer-thickness-pct',p); });
  $('tl-thick').addEventListener('change',()=>{ touch(); set('tracer-thickness-pct',THICK[$('tl-thick').value]); });
  $('tl-stay').addEventListener('input',()=>{ $('tl-stay-val').textContent=stayLabels()[$('tl-stay').value]; touch(); live('tracer-duration-pct',STAY[$('tl-stay').value]); });
  $('tl-stay').addEventListener('change',()=>{ touch(); set('tracer-duration-pct',STAY[$('tl-stay').value]); });
  $('tl-colours').addEventListener('click',e=>{ const md=e.target.closest('[data-rgbmode]'); if(md){ chooseRgbMode(md.dataset.rgbmode); return; }
    const sb=e.target.closest('[data-rgbstart]'); if(sb){ chooseRgbStart(sb.dataset.rgbstart); return; }
    const p=e.target.closest('[data-preset]'); if(p){ choosePreset(p.dataset.preset); return; }
    const b=e.target.closest('[data-colour]'); if(!b) return; setColour(hexOf(b.dataset.colour)); });
  const pickIn=$('tl-pick-in'); pickIn.addEventListener('input',()=>applyCustom(pickIn.value)); pickIn.addEventListener('change',()=>applyCustom(pickIn.value));
  $('tl-smoke-pick').addEventListener('click',openSmokeWheel);
}
function cleanWord(s){ return String(s==null?'':s).toUpperCase().replace(/[^A-Z0-9 ]/g,'').slice(0,WORD_MAX); }
// A colour (bubble, quick swatch or picker) leaves RGB; RGB clears the colour. Only these two params are written.
function setColour(h){ touch(); if(raw('tracer-rgb')!=null) set('tracer-rgb',null); set('tracer-color',h); }
function choosePreset(p){
  if(p==='rgb'){ touch(); const keep=rgbMode(); set('tracer-color',null); set('tracer-rgb',keep||'on'); } /* the RGB bubble starts on standard RGB (the rainbow); clicking the bubble again keeps the chosen option */
  else if(p==='black'||p==='white') setColour(hexOf(p));
  /* 'custom': the bubble is the label of the colour wheel input, so the click opens the picker; its input event calls applyCustom */
}
function chooseRgbMode(m){ if(m!=='on'&&m!=='shot') return; touch(); set('tracer-color',null); set('tracer-rgb',m); }
function chooseRgbStart(s){ if(s!=='white'&&s!=='black') return; touch(); set('tracer-rgb-start',s); } /* only this param is written: sliders and Smoke are not touched */
function pickStyle(s){
  const T=texOf(s); if(!T&&!STYLES.some(x=>x[0]===s)) return; /* a texture that is not here cannot be picked (pickTexture can: the Texture Library) */
  pendingTex=null;
  touch(); set('tracer-style',s);
  if(!rgbOn()) set('tracer-color',defaultHex(s)); /* RGB stays RGB when the style changes */
  if(T&&T.smoke) set('tracer-smoke-preset',T.smoke); /* a texture may bring a smoke default; none = the smoke stays as it is */
  const stop=s==='word'&&!rgbOn()?200:100; /* 1.7.6 decision 8C: the RGB word starts at 100 % / 100 % (zoom 6 already makes it wide); a plain word keeps 200 % */
  set('tracer-thickness-pct',stop); set('tracer-duration-pct',stop);
  if(s==='word'&&!raw('tracer-word')) set('tracer-word',DEFAULT_WORD);
}
/* 1.8.2: a tracer picked in the Texture Library (texlib-picker.js): "tex:<id>" of a library tracer, Your PNG or the live library.
   Tracers come back On. A picture the page already has is picked like before (its own colour, smoke, 100 % / 100 %); one that is new
   (a PNG just added) is saved at once and drawn as soon as the app hands its picture over (getTracerTextures again). */
function pickTexture(id){ const s='tex:'+String(id||''); if(!texId(s)) return false;
  if(masterOff()) set('tracer-master',null);
  if(texOf(s)){ pickStyle(s); return true; }
  touch(); set('tracer-style',s);
  const colour=rgbOn()?null:(raw('tracer-color')||WHITE); if(colour&&raw('tracer-color')==null) set('tracer-color',colour);
  set('tracer-thickness-pct',100); set('tracer-duration-pct',100);
  pendingTex={style:s,colour}; refreshTextures(); syncTexture(); return true; }
/* 1.8.2: a built-in look from the Texture Library (Stock / Wave / Your word). Tracers come back On. */
function pickBuiltin(s){ if(s==='stock'||s==='line'||s==null) return resetTexture(); if(!STYLES.some(x=>x[0]===s)) return false;
  if(masterOff()) set('tracer-master',null); pickStyle(s); return true; }
/* Reset to Stock: the tracer's picture goes back to the stock line. A design nobody changed writes nothing (stock stays byte for
   byte stock). Otherwise it is the Line look (tracer-style "line": the colour, sliders and smoke the person set still apply). */
function resetTexture(){ pendingTex=null; const s=savedStyle();
  if(s==null&&!touched()){ syncTexture(); return true; }
  if((s==null||s==='line')&&!texId(raw('tracer-style'))){ if(raw('tracer-style')!=null&&raw('tracer-style')!=='line') set('tracer-style','line'); syncTexture(); return true; }
  pickStyle('line'); return true; }
/* 1.7.6: the word's look and the gap between words. Only this param is written: colour, sliders and Smoke stay as they are */
function pickWordStyle(s){ if(!WORD_STYLES.some(x=>x[0]===s)) return; touch(); set('tracer-word-style',s); }
function pickWordSpacing(s){ if(!WORD_SPACINGS.some(x=>x[0]===s)) return; touch(); set('tracer-word-spacing',s); }
// Any #RRGGBB is taken, black and dark colours included, with no message.
function applyCustom(h){
  h=String(h||'').toUpperCase(); if(!/^#[0-9A-F]{6}$/.test(h)) return;
  setColour(h);
}

function sync(){
  if(!$('sec-tr-look')) return;
  const off=masterOff(), st=style(), tc=raw('tracer-color');
  $('tl-master').classList.toggle('on',!off); $('tl-master').setAttribute('aria-checked',String(!off));
  $('tl-main').hidden=off;
  const body=$('tracers-body'); body.classList.toggle('tl-off',off);
  body.querySelectorAll('.tr-sec:not(#sec-tr-look)').forEach(el=>{ if(off) el.setAttribute('inert',''); else el.removeAttribute('inert'); });
  syncTexture();
  const isWord=st==='word'; $('tl-word-row').hidden=!isWord;
  const w=raw('tracer-word')||''; if(document.activeElement!==$('tl-word')) $('tl-word').value=w; $('tl-cnt').textContent=w.length+'/'+WORD_MAX;
  $('tl-wstyle-row').hidden=!isWord; $('tl-wspace-row').hidden=!isWord;
  const ws=wordStyle(), wp=wordSpacing();
  document.querySelectorAll('#tl-wstyles [data-wstyle]').forEach(b=>{ const on=b.dataset.wstyle===ws; b.classList.toggle('on',on); b.setAttribute('aria-checked',String(on)); });
  document.querySelectorAll('#tl-wspaces [data-wspace]').forEach(b=>{ const on=b.dataset.wspace===wp; b.classList.toggle('on',on); b.setAttribute('aria-checked',String(on)); });
  const ti=nearestIndex(THICK,raw('tracer-thickness-pct'),THICK.indexOf(100)), si=nearestIndex(STAY,raw('tracer-duration-pct'),1);
  $('tl-thick').value=ti; $('tl-thick-val').textContent=THICK[ti]+'%';
  $('tl-stay').value=si; const sl=stayLabels(); $('tl-stay-val').textContent=sl[si];
  { const tk=$('tl-stay').parentNode.querySelector('.tl-ticks'); if(tk) [...tk.children].forEach((e,i)=>{ if(sl[i]!=null) e.textContent=sl[i]; }); }
  const miss=pendingTex?null:missingTex(), note=$('tl-tex-note'); note.hidden=!miss; if(miss) $('tl-tex-msg').textContent='The texture "'+miss+'" is not on this PC, so this tracer shows and exports as the Stock line. It comes back by itself when the app can load it.'; $('tl-tex-row').dataset.missing=miss||'';
  const rgbM=rgbMode(), rgb=rgbM!==null, shown=rgb?null:(tc||(touched()?defaultHex(st):null)), up=shown?String(shown).toUpperCase():null;
  let matched=false;
  document.querySelectorAll('#tl-colours [data-colour]').forEach(b=>{ const on=!!up&&hexOf(b.dataset.colour)===up; if(on) matched=true; b.classList.toggle('on',on); b.setAttribute('aria-pressed',String(on)); });
  document.querySelectorAll('#tl-colours button[data-preset]').forEach(b=>{ const p=b.dataset.preset, on=p==='rgb'?rgb:(!!up&&up===hexOf(p)); if(on) matched=true; b.classList.toggle('on',on); b.setAttribute('aria-pressed',String(on)); });
  /* Custom: any other colour (an old saved custom colour too) lights the Custom bubble, filled with that colour */
  const pick=$('tl-pick'), custom=!!up&&!matched, tip=custom?'Custom '+up:'Custom'; pick.classList.toggle('on',custom); pick.style.background=custom?up:'transparent'; pick.firstChild.nodeValue=custom?'':'+';
  $('tl-rgb-mode').hidden=!rgb; document.querySelectorAll('#tl-rgb-mode [data-rgbmode]').forEach(b=>{ const on=b.dataset.rgbmode===rgbM; b.classList.toggle('on',on); b.setAttribute('aria-checked',String(on)); });
  const stt=rgbStart(), sttShown=rgbM==='on'; $('tl-rgb-start').hidden=!sttShown; document.querySelectorAll('#tl-rgb-start [data-rgbstart]').forEach(b=>{ const on=b.dataset.rgbstart===stt; b.classList.toggle('on',on); b.setAttribute('aria-checked',String(on)); });
  const rb=document.querySelector('#tl-colours .tp-rgb'); if(rb){ if(sttShown&&stt==='black') rb.style.setProperty('--tp-rgb-start','#000000'); else rb.style.removeProperty('--tp-rgb-start'); rb.dataset.start=sttShown?stt:'white'; } /* the bubble's swatch starts on the chosen colour */
  pick.dataset.tip=tip; pick.title=tip; $('tl-colours').dataset.selected=rgb?'rgb':custom?'custom':up===BLACK?'black':up===WHITE?'white':(up?'quick':'');
  if(custom) $('tl-pick-in').value=up.toLowerCase();
  const sm=raw('tracer-smoke-preset'), smOn=sm!=null; if(smOn) lastSmoke=smokeHex(sm)||lastSmoke;
  $('tl-smoke').classList.toggle('on',smOn); $('tl-smoke').setAttribute('aria-checked',String(smOn));
  $('tl-smokes').hidden=!smOn;
  const sb=$('tl-smoke-pick'), smTip='Smoke colour '+lastSmoke; sb.style.background=lastSmoke; if(sb.dataset.tip!==smTip){ sb.dataset.tip=smTip; sb.title=smTip; sb.setAttribute('aria-label',smTip); }
}
MM.hook('renderTracers',()=>{ if(booted) sync(); });
MM.hook('init',()=>{ build(); booted=true; sync(); loadTextures(); MM.bridge.getParams().then(()=>sync()).catch(()=>{}); });
window.MMTracerLook={sync,renderChips,applyTextures,askTextures,refreshTextures,missingTex,textures:()=>texList(),textureState:()=>texState,STYLES,pickStyle,applyCustom,
  pickTexture,pickBuiltin,resetTexture,textureInfo,faceHtml,style,savedStyle,setSmoke,cleanWord,choosePreset,chooseRgbMode,chooseRgbStart,setColour,rgbOn,rgbMode,rgbStart,RGB_MODES,RGB_STARTS,THICK,STAY,STAY_LABEL,COLOURS,PRESETS,SMOKES,smokeHex,openSmokeWheel,masterOff,
  WORD_MAX,WORD_STYLES,WORD_SPACINGS,pickWordStyle,pickWordSpacing,wordStyle,wordSpacing};
})();
