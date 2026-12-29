/* ModMaker preview: the 1.7 Tracer look as the sims see it (1.7.1). Style (Line / Wave / Your word), Thickness and Stay.
   effective(P) is modmaker/tracer_ui.py view() for the sim: the same colour default per style, the same clamps, the same
   thickness and stay multipliers (tests/test_171_tracer_sim.py compares the two on a matrix). picture(style, word) draws the
   wave ribbon or the typed word the way tools/tracer_word.py does (one 32 x 256 cell, the word reading along the line,
   first letter at the muzzle), so the sim shows the picture the pack will draw.
   1.7.6 (Jay Dec 15 2026, tracercolor-auto): there is no Glow switch any more. EVERY colour (bright, dark, white, RGB, textures) is
   exported solid: normal blending like the smoke, the colour as picked, the Glow Off value, the word without its grey band
   (tracer_ui.picture_request "wordplain") and the engine's baseline (width x DARK_WIDTH, superalpha DARK_SUPERALPHA held for the whole
   life; the standard RGB keeps its zoom-6 width instead). effective() says so: glowMode is only what an old design SAVED in the removed
   switch (on / off / null, ignored), blend is always 'alpha', draw is always 'off' (how every preview must draw it: normal blending),
   dark is true / false (information only), bold is the baseline width multiplier (DARK_WIDTH; RGB_ZOOM for the standard RGB) and
   superAlpha the opacity multiplier. thickness and stay are always the person's own sliders; the previews multiply thickness by bold.
   (Up to 1.7.5 only a dark colour or Glow Off drew like this; a never-touched switch drew 'legacy' additive light, invisible by day.)
   Colour presets (Dec 13): RGB is tracer-rgb = 'on' or 'shot' with no saved colour (tracer_ui.rgb_mode / is_rgb).
     'on'   the standard RGB (1.7.4: rig clip A's recipe, tools/tracers.py). effective() has rgb true and colour 'rgb' (NOT a paint: every
            preview asks rainbowAt / rainbowCss / rainbowStops or the rainbow picture instead). The pack ships the hue wheel along the tracer
            cell (picAt / picStops / picture(..., rgb)) and writes seven saturated colour keys over the particle's life (RAINBOW, rgbKeyAt):
            what the game draws at a point of the line is key(life) x picture(pos) (rainbowAt), so the whole line changes colour over its
            life. Start: White (the default) paints RGB_WHITE_BAND at the gun end of the picture (it shows the key's colour); Start: Black
            is clip A's picture (no band) and the default when nothing is saved. It is drawn RGB_ZOOM times wider (the effect's zoom 6: bold) for RGB_LIFE (lifeScale).
     'shot' Random per shot: effective() has shot true and colour 'shot' (NOT a paint either: ask shotHex(seed) with one seed per shot).
            The pack writes random colour keys (RGB_SHOT_MIN / RGB_SHOT_MAX, RGBAProportional 1: one number per shot); shotRgb is that maths.
            Stock life (lifeScale 1); 1.7.6: the solid baseline width like any colour (bold DARK_WIDTH).
   Both (1.7.6) are drawn solid like every colour, at RGB_GLOW_OFF: normal blending, held opaque (superAlpha). RGB Cycle is widened like
   any colour; the standard RGB keeps its zoom 6. RGB_GLOW (the old additive scale) is no longer used by an export.
   window.MMTracerLookSim = {effective, isDark, picture, atlas, ATLAS_GRID, ATLAS_FRAME, DEFAULT_COLOUR, GLOW, GLOW_ON, GLOW_OFF,
                             DARK_MAX_CHANNEL, DARK_WIDTH, DARK_SUPERALPHA, cleanWord, RGB_CYCLE, RAINBOW, RGB_WHITE_BAND, RGB_LIFE, RGB_ZOOM,
                             RGB_EFFECT_DURATION, RGB_SHOW_LIFE, RGB_SHOT_MIN, RGB_SHOT_MAX, RGB_GLOW, RGB_GLOW_OFF, RGB_EMISSIVE_BASE, rgbKeyAt,
                             picAt, picStops, rainbowAt, rainbowCss, rainbowStops, waveAmp, shotRgb, shotHex, presetOf} */
'use strict';
(function(){
const STYLES=['line','wave','word'];
const DEFAULT_COLOUR={line:'#FF2A2A',wave:'#FFFFFF',word:'#FFFFFF'};
const GLOW={line:0.05,wave:0.003,word:0.003};          // the engine's own glow per style (tracer_ui.GLOW), no Glow switch saved
const GLOW_ON={line:0.25,wave:0.015,word:0.015};       // Glow On (tracer_ui.GLOW_ON)
const GLOW_OFF=0.003;                                  // Glow Off, normal blending (tracer_ui.GLOW_OFF)
// Dark colours: the same three numbers as modmaker/tracer_ui.py and the engine's tools/tracers.py (tests/test_173_tracer_dark.py compares them).
const DARK_MAX_CHANNEL=128;                            // of 255: dark = max(R, G, B) <= 128. Brightest channel, because that is what the additive export scales to 1
const DARK_WIDTH=1.5;                                  // bold baseline: width multiplier, before Thickness
const DARK_SUPERALPHA=3;                               // bold baseline: opacity multiplier held for the whole life
// RGB preset: the same numbers as the engine's tools/tracers.py (RAINBOW, RGB_LIFE, RGB_TRACER_EMITTER zoom, RGB_EFFECT_DURATION,
// RGB_SHOT_*, RGB_EMISSIVE_BASE), tools/tracer_word.py (RGB_WHITE_BAND) and modmaker/tracer_ui.py (RGB_GLOW*); tests/test_174_tracer_presets.py compares them.
const RGB_START=[1,1,1];                               // the start colour of the standard RGB tracer: the picture's band at the gun end; the engine's tracers.py RGB_START
const RGB_STARTS={white:RGB_START,black:[0,0,0]};      // the choice "Start: White | Black" (tracer-rgb-start; tracers.py RGB_STARTS). Black = no band (clip A's picture): the wheel's magenta / red gun end times a key without red is black
const RAINBOW=[[1,0,0],[1,0.501961,0],[1,1,0],[0,1,0],[0,0.627451,1],[0.294118,0,1],[0.627451,0,1]]; // the colour keys over the particle's life (rgbaMin; rgbaMax is shifted one step)
const RGB_CYCLE=RAINBOW;                               // old name
const RGB_WHITE_BAND=[0.08,0.04];                      // Start: White: white over the first 8 % of the line from the gun, then a 4 % blend into the wheel (tracer_word.RGB_WHITE_BAND)
const RGB_LIFE=[0.18117,0.30195];                      // particle life (stock 0.05-0.07)
const RGB_ZOOM=6;                                      // the streak emitter's zoom: the wide line
const RGB_EFFECT_DURATION=2;                           // the effect rule lasts 2 s (stock 0.1)
const RGB_SHOW_LIFE=0.149759;                          // a still preview draws the line at this life ratio: the stock superalpha peak, the brightest moment
const RGB_SHOT_MIN=[5,-2.5,-7.5], RGB_SHOT_MAX=[-5,7.5,2.5];   // RGB Cycle (1.7.4): the rgbaMin / rgbaMax key, ONE random number per shot for all channels (RGBAProportional 1), clamped to 0-1: red, yellow, green or cyan, never dark
const RGB_GLOW={line:1,wave:1,word:0.1}, RGB_GLOW_OFF=0.08;   // tracer_ui.RGB_GLOW / RGB_GLOW_OFF (1.7.4: Wave = Line; Your word 0.1 keeps its letters off the band)
const RGB_EMISSIVE_BASE=[15,20];                       // emissive at glow 1 with --tracer-rgb (456-457 otherwise)
const QUICK=['#FF2A2A','#00E5FF','#2BFF4A','#A64DFF','#FFC21A'];  // the quick swatches (tracer_ui.SWATCHES)
function hsv1(h){ h=((h%1)+1)%1; const i=Math.floor(h*6), f=h*6-i, q=1-f; return [[1,f,0],[q,1,0],[0,1,f],[0,q,1],[f,0,1],[1,0,q]][i%6]; }
/* the colour key at life ratio lr (0-1) for a particle whose own mix of rgbaMin / rgbaMax is mix (0-1): [r,g,b] (tracers.key_rgb) */
function rgbKeyAt(lr,mix){ const t=Math.min(1,Math.max(0,+lr||0)), n=RAINBOW.length, x=t*(n-1), i=Math.min(n-2,Math.floor(x)), f=x-i, m=Math.min(1,Math.max(0,+mix||0));
  const lo=[0,1,2].map(c=>RAINBOW[i][c]+(RAINBOW[i+1][c]-RAINBOW[i][c])*f), hi=[0,1,2].map(c=>RAINBOW[(i+1)%n][c]+(RAINBOW[(i+2)%n][c]-RAINBOW[(i+1)%n][c])*f);
  return [0,1,2].map(c=>lo[c]+(hi[c]-lo[c])*m); }
/* the PICTURE's colour at pos along the line (0 = where it leaves the gun, 1 = the far end): the hue wheel (tracer_word.hue_rgb; the gun end
   is the bottom of the pack's cell, hue 1 = red, the far end hue 0 = red), with the white band at the gun end unless start is 'black' */
function bandWeight(pos){ const s=RGB_WHITE_BAND[0], b=RGB_WHITE_BAND[1]; return pos<=s?1:pos>=s+b?0:1-(pos-s)/b; }
function picAt(pos,start){ const p=Math.min(1,Math.max(0,+pos||0)), h=hsv1(1-p); if(start!=='white') return h; const w=bandWeight(p); return h.map(c=>c+(1-c)*w); } /* start 'white': the band; anything else (null, 'black'): clip A's picture, the default */
function picStops(n,start){ n=n||49; const out=[]; for(let i=0;i<n;i++){ const p=i/(n-1), c=picAt(p,start).map(v=>Math.round(v*255)); out.push([p,'rgb('+c.join(',')+')']); } return out; }
/* what the game draws at pos along the line at life ratio lr: key(lr) x picture(pos) x the exposure x, cut off at 1 per channel, [r,g,b] 0-1.
   lr null = RGB_SHOW_LIFE (a still preview). x: the additive exposure the drawn previews show the product at, RGB_SHOW_EXPOSURE by default:
   the Line's emissive at glow 1 (RGB_EMISSIVE_BASE, about 17) over the level where the soft edge reads full (1.5). Every key has a zero
   channel, so the over-exposed product stays a saturated colour; it is black only where the key and the picture share no channel. */
const RGB_SHOW_EXPOSURE=17.5/1.5;
function rainbowAt(pos,lr,start,mix,x){ const k=rgbKeyAt(lr==null?RGB_SHOW_LIFE:lr,mix), p=picAt(pos,start), e=x==null?RGB_SHOW_EXPOSURE:+x; return [0,1,2].map(c=>Math.min(1,k[c]*p[c]*e)); }
function rainbowCss(pos,lr,a,start,x){ const c=rainbowAt(pos,lr,start,0,x).map(v=>Math.round(v*255)); return a==null?'rgb('+c.join(',')+')':'rgba('+c.join(',')+','+a+')'; }
function rainbowStops(lr,n,start,x){ n=n||29; const out=[]; for(let i=0;i<n;i++){ const p=i/(n-1); out.push([p,rainbowCss(p,lr,null,start,x)]); } return out; } /* lr: the life ratio (null = RGB_SHOW_LIFE); start 'white': the white band, anything else: clip A's picture; x: the exposure (RGB_SHOW_EXPOSURE) */
/* The Wave's swing for a thickness (tools/tracer_word.py wave_amplitude, RGBLOOK-5): over 100 % the picture's amplitude is divided by the
   thickness, so the drawn swing stays the 100 % one while the ribbon still widens. A multiplier on the drawn swing. */
function waveAmp(thickness){ const t=+thickness; return 1/Math.max(1,isFinite(t)&&t>0?t:1); }
/* tracer_ui.wave_thickness: the Wave picture's second request field, the thickness when it is over 1 ("2.5"), else "" */
function waveThickness(t){ t=+t; return isFinite(t)&&t>1?String(Math.round(t*1e6)/1e6):''; }
/* Random per shot: the colour one shot gets. seed = any number that is the same for the whole life of that shot. */
function shotRgb(seed){ let s=(Math.imul((seed|0)^0x9E3779B9,0x85EBCA6B)^0x5bd1e995)>>>0; const r=()=>{ s^=s<<13; s>>>=0; s^=s>>>17; s^=s<<5; s>>>=0; return s/4294967296; }; r();
  const u=r(); return [0,1,2].map(c=>Math.min(1,Math.max(0,RGB_SHOT_MIN[c]+(RGB_SHOT_MAX[c]-RGB_SHOT_MIN[c])*u))); }
function shotHex(seed){ return '#'+shotRgb(seed).map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('').toUpperCase(); }
/* which colour bubble a design shows (tracer_ui.preset_of): 'rgb' | 'black' | 'white' | 'custom' | null (a quick swatch, or nothing picked) */
function presetOf(P){ P=P||{}; const c=P['tracer-color'], hex=(typeof c==='string'&&HEX.test(c))?c.toUpperCase():null;
  if((P['tracer-rgb']==='on'||P['tracer-rgb']==='shot')&&!hex) return 'rgb'; if(!hex) return null; if(hex==='#000000') return 'black'; if(hex==='#FFFFFF') return 'white';
  return QUICK.indexOf(hex)>=0?null:'custom'; }
function isDark(hex){ const m=/^#([0-9a-f]{6})$/i.exec(String(hex||'')); if(!m) return false; const n=parseInt(m[1],16); return Math.max(n>>16&255,n>>8&255,n&255)<=DARK_MAX_CHANNEL; }
const THICK=[25,400], STAY=[50,800], WORD_MAX=16;   // 1.7.6: Thickness floor 25 % (tracer_ui.THICKNESS_RANGE), word up to 16 characters (tracer_ui.WORD_MAX)
const HEX=/^#[0-9A-Fa-f]{6}$/;
function cleanWord(t){ if(t==null) return ''; return String(t).toUpperCase().replace(/[^A-Z0-9 ]/g,'').slice(0,WORD_MAX).trim(); }
/* 1.7.6 word tracer: Bold condensed / Chrome / Neon outline and Short / Medium / Long (tracer_ui.WORD_STYLES / WORD_SPACINGS; null = the first of
   each default). wordField is tracer_ui.word_field: the default look keeps the bare word, the 1.7.4 request. */
const WORD_STYLES=['condensed','chrome','neon'], WORD_SPACINGS=['short','medium','long'];
function wordField(word,style,spacing){ const st=WORD_STYLES.indexOf(style)>=0?style:'condensed', sp=WORD_SPACINGS.indexOf(spacing)>=0?spacing:'medium'; return st==='condensed'&&sp==='medium'?word:word+'|'+st+'|'+sp; }
function wordSplit(f){ const p=String(f==null?'':f).split('|'); return {word:p[0]||'',style:WORD_STYLES.indexOf(p[1])>=0?p[1]:'condensed',spacing:WORD_SPACINGS.indexOf(p[2])>=0?p[2]:'medium'}; }
function clamp(v,r){ const n=parseFloat(v); if(v==null||v===''||!isFinite(n)) return null; return Math.round(Math.min(Math.max(n,r[0]),r[1])); }
const set=v=>v!==null&&v!==undefined&&v!=='';
/* Server texture styles (Dec 13, modmaker/tracer_textures.py): tracer-style "tex:<id>". The host hands the page each usable texture
   with its settings and its cell, the picture the pack is made from (1.8.2: 128 x 1024, 4x; was 32 x 256), as a PNG data URL (getTracerTextures / onTracerTextures);
   tracer-look.js passes that list to setTextures(). Nothing about a texture is hard-coded here: colour default, glow per Glow switch
   position, thickness and length scale, the left-right mirror and the drawn width all come from its settings, like tracer_ui.view().
   A "tex:<id>" that is not in the list is Line here too (effective().missing names it), exactly as it exports.
   The cell is in the pack's layout (y = 255 is the muzzle end). picture() turns it over for the drawn sims, which read a cell with the
   muzzle end at the top (like the typed word); atlas() turns it back, so the real-gun preview gets the pack's own picture.
   1.8.2 tracer-crisp-sizing: the cell is kept at its own (4x) size, not squeezed to 32 x 256, so the previews draw it sharp. Its alpha is the
   pack's, stored for the held superalpha (tracer_textures.pack_alpha: a / 3): the game shows min(1, alpha x superalpha), so T.cell (and
   T.along / T.mask) are that game look (superAlphaCell, SUPERALPHA_GAME = DARK_SUPERALPHA); T.pack keeps the pack's own pixels. */
const TEX={}, TEX_ID=/^tex:([a-z0-9][a-z0-9-]{0,39})$/, texSubs=[]; const ENGINE_SCALE=[0.25,4];
/* 1.7.6 wordthick (tracer_ui.WORD_THICKNESS_SCALE / WORD_ENGINE_MIN / word_thickness): the word picture fills the whole streak quad (a Line
   lights about 38 % of it), so for Your word the Thickness slider runs from thin (50 % -> 0.0625) to what 50 % used to be (400 % -> 0.5).
   1.7.6 integ: wordtracer's new word pictures light ~34 % of the cell (the 1.7.5 one ~75 %), so the scale is 0.275 (400 % -> 1.1 = the
   1.7.5 lowest look again on the new pictures); = tracer_ui.WORD_THICKNESS_SCALE.
   1.8.2 tracer-crisp-sizing: 0.235, and no bold widening on Your word or a texture (tracer_ui.unbold): the engine is sent the thickness / DARK_WIDTH,
   so its x DARK_WIDTH nets out. effective() mirrors it: thickness is the value sent, bold stays DARK_WIDTH, so thickness x bold is the net width. */
const WORD_THICK_SCALE=0.235, WORD_ENGINE_MIN=0.03125;
function wordThickness(pct){ const p=pct==null?100:pct; return Math.round(Math.min(Math.max(p/100*WORD_THICK_SCALE,WORD_ENGINE_MIN),ENGINE_SCALE[1])*1e6)/1e6; }
function unbold(net){ const v=net==null?1:+net; return Math.round(Math.min(Math.max(v/DARK_WIDTH,WORD_ENGINE_MIN),ENGINE_SCALE[1])*1e6)/1e6; } /* tracer_ui.unbold */
/* 1.8.2: the alpha the game shows for a texture cell: min(1, alpha x SUPERALPHA_GAME), the held superalpha of every 1.7 streak (tracers.py
   DARK_SUPERALPHA). gameAlpha is the number (0-255 in, 0-255 out, = tracer_textures.game_alpha); superAlphaCell a copy of a canvas with it applied. */
const SUPERALPHA_GAME=DARK_SUPERALPHA;
function gameAlpha(a,k){ return Math.min(255,Math.round((+a||0)*(k==null?SUPERALPHA_GAME:+k))); }
function superAlphaCell(src,k){ const c=document.createElement('canvas'); c.width=src.width; c.height=src.height; const g=c.getContext('2d',{willReadFrequently:true}); g.drawImage(src,0,0);
  try{ const d=g.getImageData(0,0,c.width,c.height), px=d.data; for(let i=3;i<px.length;i+=4) px[i]=gameAlpha(px[i],k); g.putImageData(d,0,0); }catch(e){} return c; }
function texId(style){ const m=typeof style==='string'?TEX_ID.exec(style):null; return m?m[1]:null; }
/* 1.8.2 tracer texture library: a legacy tracer-style name in an older design is the look it means (tracer_ui.LEGACY_STYLES /
   normalise_style, the same table): null = Stock. "texlib:<id>" and the like are "tex:<id>". Anything else is returned as saved. */
const LEGACY_STYLES={'default':null,'stock':null,'none':null,'gta':null,'solid':'line','dashed':'line','dots':'line','dotted':'line','neon':'line','spark':'line',
  'sparks':'line','plain':'line','laser':'line','classic':'line','wavy':'wave','text':'word','your-word':'word'};
const LEGACY_TEX_PREFIXES=['texlib:','lib:','tracers/','tracers:'];
function normStyle(s){ if(typeof s!=='string'||STYLES.indexOf(s)>=0||s.indexOf('tex:')===0) return s;
  const k=s.trim().toLowerCase(); if(STYLES.indexOf(k)>=0) return k; if(Object.prototype.hasOwnProperty.call(LEGACY_STYLES,k)) return LEGACY_STYLES[k];
  for(const p of LEGACY_TEX_PREFIXES){ if(k.indexOf(p)===0){ const t='tex:'+k.slice(p.length); return texId(t)?t:s; } }
  if(k.indexOf('tex:')===0) return texId(k)?k:s;
  return s; }
function texture(style){ const id=texId(style), t=id?TEX[id]:null; return t&&t.cell?t:null; }
function textures(){ return Object.keys(TEX).map(k=>TEX[k]).filter(t=>t.cell).sort((a,b)=>a.order-b.order); }
function onTextures(fn){ texSubs.push(fn); }
/* the cell laid along x for an SVG mask: x = 0 is the muzzle end, the grey level is the mask's brightness, the shape its alpha */
function alongX(cell){ const c=document.createElement('canvas'); c.width=cell.height; c.height=cell.width; const g=c.getContext('2d',{willReadFrequently:true}); g.setTransform(0,-1,-1,0,cell.height,cell.width); g.drawImage(cell,0,0); return c; }
let texGen=0;
function setTextures(rows){ rows=Array.isArray(rows)?rows:[]; const keep={}, gen=++texGen; let waiting=0; /* a newer list wins: pictures still decoding for an older one are dropped */
  const tell=()=>{ if(waiting>0) return; texSubs.forEach(f=>{ try{ f(); }catch(e){} }); };
  rows.forEach((r,i)=>{ if(!r||!texId('tex:'+r.id)||typeof r.cell!=='string'||r.cell.indexOf('data:image/png;base64,')!==0) return;
    const S=r.settings||{}, key=[r.id,r.version,r.sha256||'',JSON.stringify(S),r.cell.length].join('|'), old=TEX[r.id]; keep[r.id]=1;
    if(old&&old.key===key){ old.order=i; old.name=String(r.name||r.id); old.library=!!r.library; old.mine=!!r.mine; return; }
    const glow=S.glow||{}, sim=S.sim||{}, n=(v,d)=>typeof v==='number'&&isFinite(v)?v:d;
    const t={id:r.id,style:'tex:'+r.id,name:String(r.name||r.id),version:r.version,key,order:i,settings:S,
      defaultColour:HEX.test(S.defaultColour||'')?S.defaultColour.toUpperCase():'#FFFFFF',smoke:S.smoke==='cyan'||S.smoke==='red'?S.smoke:null,
      glow:{on:n(glow.on,0.015),off:n(glow.off,0.003),legacy:n(glow.legacy,0.003),rgb:n(glow.rgb,0.06),rgbOff:n(glow.rgbOff,0.08)},
      thicknessScale:n(S.thicknessScale,1),lengthScale:n(S.lengthScale,1),flipU:S.flipU!==false,simWidth:n(sim.width,2.6),periods:n(sim.periods,0),cell:null,along:null,mask:null,
      src:r.cell,library:!!r.library,mine:!!r.mine}; /* 1.8.2: the cell as sent (the Texture control's thumbnail) and where it came from (Texture Library / Your PNG) */
    if(typeof Image!=='function'){ t.cell=r.cell; TEX[r.id]=t; return; } /* no picture decoder (the node checks of effective / applyFlags): the settings still apply */
    waiting++; const im=new Image();
    im.onload=()=>{ const w=im.naturalWidth||im.width||32, h=im.naturalHeight||im.height||256, c=document.createElement('canvas'); c.width=w; c.height=h; c.getContext('2d',{willReadFrequently:true}).drawImage(im,0,0,w,h); /* 1.7.6: CPU canvases - the toDataURL read-back no longer waits ~0.4 s on a busy GPU at start-up. 1.8.2: the cell's own size (4x) */
      t.pack=c; t.cell=superAlphaCell(c); t.along=alongX(t.cell); try{ t.mask=t.along.toDataURL('image/png'); }catch(e){ t.mask=null; }
      if(gen===texGen){ TEX[r.id]=t; waiting--; tell(); } };
    im.onerror=()=>{ if(gen===texGen){ waiting--; tell(); } }; im.src=r.cell; });
  Object.keys(TEX).forEach(id=>{ if(!keep[id]) delete TEX[id]; });
  if(!waiting) tell(); }
/* null = the old look (nothing new is set, or Tracers is off); else {style, word, colour, thickness, stay, glow, glowMode, blend, band, draw, dark, bold, superAlpha, rgb, shot, rgbMode, white, rgbStart, rgbPic, lifeScale,
   tex, missing, lengthScale}. tex = the server texture drawn (null for Line / Wave / Your word); missing = the id of a texture the design names that is not here (it is Line);
   thickness then already holds the texture's thicknessScale and lengthScale is its length multiplier (1 otherwise), as tracer_ui.view() sends them to the engine. */
function effective(P){ P=P||{};
  if(P['tracer-style']!=null&&normStyle(P['tracer-style'])!==P['tracer-style']) P=Object.assign({},P,{'tracer-style':normStyle(P['tracer-style'])}); /* 1.8.2: tracer_ui.view's normalise_style */
  if(P['tracer-master']==='off') return null;
  const streak=['tracer-style','tracer-word','tracer-thickness-pct','tracer-duration-pct','tracer-glow-mode'].some(k=>set(P[k]));
  const mode=P['tracer-glow-mode']==='on'||P['tracer-glow-mode']==='off'?P['tracer-glow-mode']:null;
  if(!streak) return null;
  const T=texture(P['tracer-style']);
  let style=T?T.style:STYLES.indexOf(P['tracer-style'])>=0?P['tracer-style']:'line';
  if(!T&&set(P['tracer-word'])&&P['tracer-style']==null) style='word';
  const word=cleanWord(P['tracer-word']);
  if(style==='word'&&!word) style='line';
  const c=P['tracer-color'], picked=(typeof c==='string'&&HEX.test(c))?c.toUpperCase():null; // the RGB preset: a saved colour wins
  const rgbMode=!picked&&(P['tracer-rgb']==='on'||P['tracer-rgb']==='shot')?P['tracer-rgb']:null, rgb=rgbMode==='on', shot=rgbMode==='shot', any=rgb||shot; // rgb = Cycle (the rainbow picture), shot = Random per shot
  const colour=rgb?'rgb':shot?'shot':(picked||(T?T.defaultColour:DEFAULT_COLOUR[style])); // as picked, black included ('rgb' / 'shot' are not paints)
  const dark=!any&&isDark(colour), white=!any&&colour==='#FFFFFF';
  const normal=true; /* 1.7.6 (Jay Dec 15: no Glow switch, every colour solid): EVERY colour is exported with normal blending at the Glow Off value,
                        whatever tracer-glow-mode holds (tracer_ui.view); mode is read only to report what an old design saved */
  const solid=normal; // held opaque for the whole life (tracers.py _bold): every normally blended streak
  const th=clamp(P['tracer-thickness-pct'],THICK), st=clamp(P['tracer-duration-pct'],STAY);
  const glow=T?(any?(normal?T.glow.rgbOff:T.glow.rgb):(normal?T.glow.off:mode==='on'?T.glow.on:T.glow.legacy)) /* tracer_ui.glow_for: the texture's own values (a dark colour takes the Off one, like every style; the RGB preset, both kinds, takes the rgb ones) */
    :any?(normal?RGB_GLOW_OFF:RGB_GLOW[style]):(normal?GLOW_OFF:(mode==='on'?GLOW_ON:GLOW)[style]);
  let thickness=(th!==null&&th!==100)?th/100:1;
  if(T&&T.thicknessScale!==1) thickness=Math.round(Math.min(Math.max(thickness*T.thicknessScale,ENGINE_SCALE[0]),ENGINE_SCALE[1])*1e4)/1e4;
  if(!T&&style==='word') thickness=wordThickness(th); /* 1.7.6 wordthick: the word's own scale (tracer_ui.word_thickness) */
  if((T||style==='word')&&!rgb) thickness=unbold(thickness); /* 1.8.2: no bold widening on a texture or Your word (tracer_ui.unbold; the standard RGB is never widened) */
  const missing=!T&&texId(P['tracer-style'])?texId(P['tracer-style']):null;
  const wf=style==='word'?wordField(word,P['tracer-word-style'],P['tracer-word-spacing']):'', WT=window.MMWordTracer; /* 1.7.6: "NEB" or "NEB|chrome|long", tracer_ui.picture_request's field */
  if(wf&&WT) WT.request(wf,normal); /* the host draws the export's own picture (word-tracer-sim.js); while it is on its way the field carries "|~", so every cache keyed by the word takes the real picture once it is here */
  return {style, word:style==='word'?wf+(WT&&WT.waiting(wf,normal)?'|~':''):style==='wave'&&!T?waveThickness(thickness):'', /* a Wave's word is its thickness over 100 % ("2.5"), as tracer_ui.picture_request sends it: picture() draws the swing for it (RGBLOOK-5) */
    text:style==='word'?word:'', wordStyle:style==='word'?wordSplit(wf).style:null, wordSpacing:style==='word'?wordSplit(wf).spacing:null,
    colour, thickness, stay:(st!==null&&st!==100)?st/100:1,
    glow, glowMode:mode, blend:normal?'alpha':null, band:!normal,
    draw:normal?'off':(mode==='on'||any)?'on':'legacy', /* RGB glows at the pack's own strength even with no switch saved */
    dark, bold:rgb?RGB_ZOOM:DARK_WIDTH, superAlpha:solid?DARK_SUPERALPHA:1, rgb, shot, rgbMode, white, /* 1.7.6: the bold width for every colour (RGB Cycle too); the standard RGB keeps its zoom 6 */
    rgbStart:rgb&&P['tracer-rgb-start']==='white'?'white':'black', /* Start: White | Black, standard RGB only (tracer_ui.rgb_start); a design without the value is black: clip A (1.7.4) */
    rgbPic:rgb?(P['tracer-rgb-start']==='white'?true:'black'):false, /* what picture() / atlas() take as their rgb argument: true = the white band, 'black' = clip A's picture */
    lifeScale:rgb?(RGB_LIFE[0]+RGB_LIFE[1])/0.12:1, /* the standard RGB lives RGB_LIFE (stock 0.05-0.07); RGB Cycle is stock life */
    tex:T, missing, lengthScale:T?T.lengthScale:1};
}
/* the drawn line's length: the person's Tracer length x a texture's lengthScale, held to the engine's range (tracer_ui.view: only a texture that
   has one changes the length) */
function scaledLength(len,E){ const k=E&&E.lengthScale; return typeof k!=='number'||k===1?len:Math.round(Math.min(Math.max(len*k,ENGINE_SCALE[0]),ENGINE_SCALE[1])*1e4)/1e4; }
const cache={};
/* The picture cell as a canvas (32 wide x 256 tall): V runs along the bullet. White art on a clear cell, tinted by the tracer colour. */
/* rgb true: the rainbow picture (tools/tracer_word.py render_rainbow): the same cell with RGB_CYCLE painted along V. In THIS cell the top
   is the muzzle end (as for the word), so white is at the top and purple at the bottom; atlas() turns it over the way the pack ships it.
   Style 'line' exists only as a rainbow: the stock line's own proportions (an opaque core about a quarter of the cell, soft edges). */
/* Gun-end taper (1.7.4, C.9; tools/tracer_word.py TAPER_ROWS / taper_at / taper). The pack's Line, Wave and Your word pictures (any colour,
   RGB Cycle too) fade in over the last TAPER_ROWS of the cell's 256 rows at the gun end: alpha x smoothstep, 0 at the gun, 1 from
   GUN_TAPER of the line on. The standard RGB rainbow and the server textures keep their own pictures. Every preview draws this same curve:
   taperAt(s), s = position along the line from the gun end (0) to the far end (1); taper(P) says whether the design's pack has it
   (tracer_ui.picture_request is "line", "wave", "word" or "wordplain"; tests/test_174_tracer_taper.py compares the two). */
const TAPER_ROWS=16, GUN_TAPER=TAPER_ROWS/256;
function taperAt(s){ const t=(+s||0)/GUN_TAPER; if(t>=1) return 1; const u=Math.max(0,t); return u*u*(3-2*u); }
/* [[offset 0-1 over the taper span, alpha]] for a gradient that runs from the gun end to GUN_TAPER along the line (pads at 1 beyond it) */
function taperStops(n){ n=Math.max(2,n||9); const out=[]; for(let i=0;i<n;i++){ const p=i/(n-1); out.push([p,taperAt(p*GUN_TAPER)]); } return out; }
function tapers(P){ P=P||{}; if(P['tracer-master']==='off') return false;
  if(!Object.keys(P).some(k=>k.indexOf('tracer-')===0&&P[k]!==null&&P[k]!==undefined)) return false; /* tracer_ui.has_tracers: an untouched design keeps the stock picture */
  const E=effective(P); if(E) return !E.rgb&&!E.tex; /* the rainbow and a server texture keep their own pictures */
  return !(P['tracer-rgb']==='on'&&P['tracer-plain-smoke']!=='on'); } /* the old look: RGB saved is the rainbow picture */
/* the taper on a canvas cell whose gun end is at the TOP (gunAtTop) or the bottom; in place */
function taperCell(c,gunAtTop){ const g=c.getContext('2d'), h=c.height, span=h*GUN_TAPER, gr=gunAtTop?g.createLinearGradient(0,0,0,span):g.createLinearGradient(0,h,0,h-span);
  if(!gr||typeof gr.addColorStop!=='function') return c; /* no 2D canvas here (the node checks' stub) */
  taperStops(17).forEach(z=>gr.addColorStop(z[0],'rgba(0,0,0,'+z[1].toFixed(4)+')')); g.save(); g.globalCompositeOperation='destination-in'; g.fillStyle=gr; g.fillRect(0,0,c.width,h); g.restore(); return c; }
/* the real-gun preview's Line: the template's own atlas with the taper on the tracer frame (gun end = the bottom rows, the pack's layout); the smoke frames as they are */
const taperAtlasCache=typeof WeakMap==='function'?new WeakMap():null;
function taperAtlas(img,grid,frame){ if(!img||!img.width) return img; const hit=taperAtlasCache&&taperAtlasCache.get(img), key=JSON.stringify([grid,frame]); if(hit&&hit[key]) return hit[key];
  const cols=(grid&&grid.cols)||1, rows=(grid&&grid.rows)||1, cw=img.width/cols, ch=img.height/rows, fx=(frame|0)%cols, fy=Math.floor((frame|0)/cols)%rows;
  const c=document.createElement('canvas'); c.width=img.width; c.height=img.height; const g=c.getContext('2d'); g.drawImage(img,0,0);
  const cell=document.createElement('canvas'); cell.width=Math.max(1,Math.round(cw)); cell.height=Math.max(1,Math.round(ch)); cell.getContext('2d').drawImage(img,fx*cw,fy*ch,cw,ch,0,0,cell.width,cell.height); taperCell(cell,false);
  g.clearRect(fx*cw,fy*ch,cw,ch); g.drawImage(cell,fx*cw,fy*ch,cw,ch);
  if(taperAtlasCache){ const m=hit||{}; m[key]=c; taperAtlasCache.set(img,m); } return c; }
function picture(style,word,band,rgb,raw){ band=band!==false; const blk=rgb==='black'; /* rgb 'black': the black-start rainbow */ rgb=!!rgb; const T=texture(style);
  if(!T&&!rgb&&!raw){ const tk='taper|'+style+'|'+(style==='word'||style==='wave'?word:'')+(band?'':'|plain'); if(cache[tk]) return cache[tk]; /* Wave / Your word: the pack's picture fades in at the gun end (the TOP of this cell) */
    const src=picture(style,word,band,false,true), c=document.createElement('canvas'); c.width=src.width; c.height=src.height; c.getContext('2d').drawImage(src,0,0); cache[tk]=taperCell(c,true); return cache[tk]; }
  if(T){ /* a server texture: the host's own cell (the pixels the pack is made from, y = 255 is the muzzle end), turned so the muzzle end is at the top. rgb = the hue wheel painted along it, as tracer_textures.rainbow paints the pack's picture (white band at the gun end unless Start: Black) */
    const tk='tex|'+T.key+(rgb?(blk?'|rgbblack':'|rgb'):''); if(cache[tk]) return cache[tk];
    const TW=T.cell.width||32, TH=T.cell.height||256; /* 1.8.2: the cell's own (4x) size, at game look (T.cell: min(1, alpha x SUPERALPHA_GAME)) */
    const p=document.createElement('canvas'); p.width=TW; p.height=TH; const q=p.getContext('2d'); q.drawImage(T.cell,0,0);
    if(rgb){ const hw=q.createLinearGradient(0,TH,0,0); picStops(49,blk?'black':'white').forEach(z=>hw.addColorStop(z[0],z[1])); /* the gun end is the bottom of the host's cell (tracer_textures.rainbow: tracer_word.rgb_row) */
      q.globalCompositeOperation='multiply'; q.fillStyle=hw; q.fillRect(0,0,TW,TH); q.globalCompositeOperation='destination-in'; q.drawImage(T.cell,0,0); q.globalCompositeOperation='source-over'; }
    const o=document.createElement('canvas'); o.width=TW; o.height=TH; const og=o.getContext('2d'); og.translate(0,TH); og.scale(1,-1); og.drawImage(p,0,0); cache[tk]=o; return o; }
  const key=style+'|'+(style==='word'||style==='wave'?word:'')+(band?'':'|plain')+(rgb?(blk?'|rgbblack':'|rgb'):''); if(cache[key]) return cache[key];
  const W=32,H=256,c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d'); g.clearRect(0,0,W,H);
  if(rgb){ /* tools/tracer_word.py render_rainbow (clip A's drawing): the untapered shape (the rainbow pictures have no taper) times the hue
       wheel along V, with the white band at the gun end (the TOP of this cell) unless Start: Black. Line, Glow On: a 3 px white core on a
       9 px band at 0.32 with soft 6 px edges; Line, Glow Off: a 9 px stroke. Wave / Your word: their own white shapes (the Wave's swing for
       its thickness, carried in word). */
    const src=style==='line'?null:picture(style,word,band,false,true);
    const shape=src||(()=>{ const m=document.createElement('canvas'); m.width=W; m.height=H; const q=m.getContext('2d'), gr=q.createLinearGradient(0,0,W,0);
      if(band){ const h='rgba(82,82,82,'; gr.addColorStop(0.17,h+'0)'); gr.addColorStop(0.36,h+'1)'); gr.addColorStop(0.64,h+'1)'); gr.addColorStop(0.83,h+'0)'); q.fillStyle=gr; q.fillRect(0,0,W,H); q.fillStyle='#fff'; q.fillRect(W/2-1.5,0,3,H); }
      else { gr.addColorStop(0.31,'rgba(255,255,255,0)'); gr.addColorStop(0.36,'#fff'); gr.addColorStop(0.64,'#fff'); gr.addColorStop(0.69,'rgba(255,255,255,0)'); q.fillStyle=gr; q.fillRect(0,0,W,H); }
      return m; })();
    g.drawImage(shape,0,0);
    const hw=g.createLinearGradient(0,0,0,H); picStops(49,blk?'black':'white').forEach(z=>hw.addColorStop(z[0],z[1]));
    g.globalCompositeOperation='multiply'; g.fillStyle=hw; g.fillRect(0,0,W,H);
    g.globalCompositeOperation='destination-in'; g.drawImage(shape,0,0);
    g.globalCompositeOperation='source-over'; cache[key]=c; return c; }
  if(style==='wave'){ const PW=PIC_WAVE, amp=PW.amp*waveAmp(word); g.strokeStyle='#fff'; g.lineWidth=PW.stroke; g.lineCap='round'; g.lineJoin='round'; g.shadowColor='rgba(255,255,255,.9)'; g.shadowBlur=PW.soften*2; g.beginPath();
    for(let y=-6;y<=H+6;y+=1){ const x=PW.centre+amp*Math.sin(2*Math.PI*PW.periods*y/H); if(y===-6) g.moveTo(x,y); else g.lineTo(x,y); } g.stroke(); }
  else { const WT=window.MMWordTracer, hc=WT&&WT.image?WT.image(String(word).replace(/\|~$/,''),!band):null;
    if(hc){ /* 1.7.6: the export's own cell (tools/tracer_word.py render_word, drawn by the host; the pack's layout, gun end at the bottom),
      turned so the muzzle end is at the top like every cell here. atlas() turns it back and the non-raw picture() adds the export's taper */
      g.save(); g.translate(0,H); g.scale(1,-1); g.drawImage(hc,0,0,W,H); g.restore(); cache[key]=c; return c; }
    word=wordSplit(word).word; /* no host picture (yet): the page's own drawing of the plain word */
    // the word on a grey band, rotated so it reads along V with the first letter at the top (the muzzle end)
    const t=document.createElement('canvas'); t.width=H; t.height=W; const q=t.getContext('2d');
    q.fillStyle=band?'rgb(96,96,96)':'rgba(0,0,0,0)'; const r=3; q.beginPath(); /* Glow Off: letters only (tools/tracer_word.py word_dds with a clear band) */ q.moveTo(r,1); q.lineTo(H-r,1); q.quadraticCurveTo(H,1,H,1+r); q.lineTo(H,W-1-r); q.quadraticCurveTo(H,W-1,H-r,W-1); q.lineTo(r,W-1); q.quadraticCurveTo(0,W-1,0,W-1-r); q.lineTo(0,1+r); q.quadraticCurveTo(0,1,r,1); q.fill();
    const fam='"Barlow Condensed","Arial Narrow","Impact",sans-serif'; let px=W-6; q.font='700 '+px+'px '+fam; q.textBaseline='middle'; q.fillStyle='#fff';
    let w=q.measureText(word).width; const gap=px*0.9, avail=H-8; let n=Math.max(1,Math.min(6,Math.floor((avail+gap)/(w+gap))));
    let total=n*w+(n-1)*gap, sx=1; if(total>avail) sx=avail/total;
    q.save(); q.translate(H/2,W/2+1); q.scale(sx,1); const x0=-(n*w+(n-1)*gap)/2; for(let i=0;i<n;i++) q.fillText(word,x0+i*(w+gap),0); q.restore();
    g.save(); g.translate(0,0); g.rotate(Math.PI/2); g.translate(0,-W); g.drawImage(t,0,0); g.restore(); }
  cache[key]=c; return c; }
/* The whole ptfx_bullet_tracer picture as the pack ships it (tools/tracer_word.py render_word / render_wave): 128 x 256, four 32-wide
   columns, the wave / word in column 4 (TexFrameID 3, the bullet_tracer rule) and columns 1-3 clear. The same texture also feeds the
   bullet_tracer_smoke rule (TexFrameID 0, alpha blend, lit); in game that frame is clear, so the smoke sprite draws nothing. The real-tracer
   preview must swap this atlas with grid 4 x 1 (ATLAS_GRID), not the single cell: a 1 x 1 grid made the smoke rule draw the word too,
   alpha-blended and lit, which read as a dark grey band behind a thick word instead of the glowing letters seen in game (1.7.1). */
const ATLAS_GRID={cols:4,rows:1}, ATLAS_FRAME=3;
/* The Wave picture's numbers, the engine's own (tools/tracer_word.py WAVE_PERIODS / WAVE_AMPLITUDE / WAVE_STROKE / WAVE_SOFTEN, and
   WAVE_CENTRE 111.6 less the cell's left edge 96): 4 WHOLE waves in the cell. Before (preview fixes, extra a) this picture had 3.2
   waves, 8.5 swing and a 9 px stroke: the last wave was cut off part-way and the picture did not tile like the pack's. */
const PIC_WAVE={periods:4,amp:9.9,stroke:7,soften:1.25,centre:15.6};
const atlasCache={};
function atlas(style,word,band,rgb){ band=band!==false; rgb=rgb==='black'?'black':!!rgb; const T=texture(style), key=(T?'tex|'+T.key:style)+'|'+(style==='word'||style==='wave'?word:'')+(band?'':'|plain')+(rgb?(rgb==='black'?'|rgbblack':'|rgb'):''); if(atlasCache[key]) return atlasCache[key];
  const cell=picture(style,word,band,rgb), c=document.createElement('canvas'); c.width=cell.width*ATLAS_GRID.cols; c.height=cell.height;
  const g=c.getContext('2d');
  if(style==='word'||rgb){ g.translate(0,cell.height); g.scale(1,-1); } // tracer_word.py (see below)
  else if(style==='wave'){ g.translate(0,cell.height); g.scale(1,-1); } // 1.7.4: the Wave too, so its gun-end taper (the top of picture()) lands on the bottom rows like the pack's; the ribbon is the same, mirrored, and the rule mirrors it at random anyway: rotate(-90) then FLIP_TOP_BOTTOM; the cell above is the unflipped one (the drawn sims read it that way). The rainbow too: the pack has white (the gun end) at the bottom of the cell
  else if(T){ g.translate(0,cell.height); g.scale(1,-1); } // a server texture: picture() turned the host's cell over for the drawn sims, this turns it back to the pack's own layout (its rainbow is already covered by the line above)
  g.drawImage(cell,cell.width*ATLAS_FRAME,0); atlasCache[key]=c; return c; }
/* 1.7.6: Your word as an SVG mask like a server texture's (T.mask: laid along x, x = 0 the muzzle end), from the export's own cell; null while
   there is none (tracers-ui.js then draws its own text). E = effective(P). Untapered: the drawn line adds the taper (tapers / taperStops). */
const maskCache={};
function wordMask(E){ const WT=window.MMWordTracer; if(!E||E.style!=='word'||!WT||!WT.image) return null;
  const f=String(E.word||'').replace(/\|~$/,''), plain=!E.band, k=f+(plain?'|plain':''); if(k in maskCache) return maskCache[k];
  const hc=WT.image(f,plain); if(!hc) return null;
  const c=document.createElement('canvas'); c.width=32; c.height=256; c.getContext('2d').drawImage(hc,0,0,32,256);
  let m=null; try{ m=alongX(c).toDataURL('image/png'); }catch(e){ m=null; } maskCache[k]=m; return m; }
/* a host picture arrived: the previews that listen for new textures draw again (tracer-look.js: renderTracers + preview.dirty) */
if(window.MMWordTracer&&window.MMWordTracer.onReady) window.MMWordTracer.onReady(()=>{ texSubs.forEach(f=>{ try{ f(); }catch(e){} }); });
window.MMTracerLookSim={effective,wordField,wordSplit,wordMask,WORD_STYLES,WORD_SPACINGS,isDark,picture,atlas,TAPER_ROWS,GUN_TAPER,taperAt,taperStops,scaledLength,tapers,taperCell,taperAtlas,ATLAS_GRID,ATLAS_FRAME,PIC_WAVE,DEFAULT_COLOUR,GLOW,GLOW_ON,GLOW_OFF,DARK_MAX_CHANNEL,DARK_WIDTH,DARK_SUPERALPHA,SUPERALPHA_GAME,gameAlpha,superAlphaCell,unbold,WORD_THICK_SCALE,cleanWord,
  RGB_START,RGB_STARTS,RGB_CYCLE,RAINBOW,RGB_WHITE_BAND,RGB_LIFE,RGB_ZOOM,RGB_EFFECT_DURATION,RGB_SHOW_LIFE,RGB_SHOW_EXPOSURE,RGB_SHOT_MIN,RGB_SHOT_MAX,RGB_GLOW,RGB_GLOW_OFF,RGB_EMISSIVE_BASE,QUICK,rgbKeyAt,picAt,picStops,rainbowAt,rainbowCss,rainbowStops,waveAmp,waveThickness,shotRgb,shotHex,presetOf,
  texId,texture,textures,setTextures,onTextures,ENGINE_SCALE,LEGACY_STYLES,LEGACY_TEX_PREFIXES,normStyle};
})();

/* =====================================================================================================================
   GAME LOOK (Dec 13 2026, branch claude/tracer-preview-fixes). ONE table of what the rig films show, read by EVERY tracer
   preview: the drawn Tracers tab (tracers-ui.js), the ped overlay (ped/ped-shoot.js), the kill-preview streak
   (preview-sim.js tracerLook) and the real-gun view (real-tracers/*). tests/test_175_tracer_preview.py pins every number.
   Where the numbers come from (1920 x 1080, 60 fps rig films of Dec 13 2026, pistol, third-person aim camera; the measured table is
   in CHANGELOG-claude-tracer-preview-fixes.md):
     - the tracer does NOT fly. The whole line is there in the first frame, muzzle to crosshair, for the particle's life, then gone.
     - life: the stock rule's 0.05-0.07 s x Stay. Films: 3-4 frames at Stay 100 %.
     - fade over life: the rule's own shader keys "superalpha" 0 -> 1 (at 0.15 of the life) -> 0, which the export never touches
       (effects.json render.shaderVars.superalpha.keys). A dark colour, pure white with Glow Off and the rainbow with Glow Off
       are held opaque by the pack (superalpha 3): solid for the whole life, then a hard cut.
     - width at the muzzle end, as a share of the frame height: the streak quad is the rule's own 0.6 x a 0.04 scalar = 0.024 m,
       1.35 % of the frame height from the film camera (14.6 px at 1080p). Of that quad a Line shows 38 % when it glows (5.5 px:
       the burn reaches into the texture's soft edge), 26 % as a soft normally blended line (3.8 px) and 58 % held opaque (8.5 px:
       the pack's opacity x3 is a per-pixel gain that fills the soft edge; a dark colour is x1.5 wider on top = 12.7 px).
       (1/5 took the quad for 2.5 % from the Wave ribbon's thickness. The Wave film's SWING says otherwise: the ribbon's centre
       moves only +-1.8 px, so the quad is the small one and the ribbon is fat because it is burnt. Corrected in 3/5; every
       filmed line width is unchanged.)
       Those are at the muzzle end; the films were measured 15 % of the way along (5.5 / 3-4 / 6.5-7.5 / 11-13 px).
       The line narrows toward the crosshair (white Glow On 5.5 px -> 2.5 px at 80 % of the way; black x4: 37 px -> 28 px half way).
     - Glow On is additive and over-exposed: colour x 3.8, cut off at 1 per channel, on top of what is behind it. Red #FF2A2A
       is 255/160/160 and reads pink-white on the night sky (filmed 255/207/210 over 21/32/59) with a thin red edge, orange #FF8800
       is 255/255/0 and reads yellow (filmed 255/255/56), white is white. By day the
       same line adds only about 9 % (white on the noon sky: 228/235/247 on 205/218/235), so it is nearly invisible.
     - Glow Off is normal blending, lit by the scene: at night x (0.60, 0.62, 0.66), plus the muzzle flash on the first frame
       (white reads 221/200/189, a pinkish white); by day x (0.36, 0.33, 0.25) under the game's day exposure (white reads a dim
       tan, 101/94/74). A bright colour keeps the stock soft opacity (about a third: red reads 86/43/53 at night).
     - halo: 1-2 px, Glow On only.
     - smoke: a faint thin wisp along the line for about 0.3 s (6 % opacity, lit grey; +7 of 255 at night, -10 by day).
   Not from a film (said so in the report): the smoke presets' tint, the RGB preset (1.7.4: clip A's recipe, the hue-wheel picture
   times seven colour keys over the life, zoom 6 and 0.18-0.30 s life, white band at the gun end unless Start: Black; RGB Cycle's one
   colour per shot at stock width and stock life; both drawn at the pack's own RGB glow scale, see burn()) and Your word's width (the picture fills the streak quad like the filmed Wave, so it uses the quad's 2.5 %).
   window.MMTracerLookSim.game = {LIFE_S, SUPERALPHA, CELL_FRAC, QUAD_M, SHOWN, TAPER, HALO_PX, BURN, EDGE, LIT, FLASH_LIT, FLASH_S, SOFT_ALPHA,
                                  SMOKE, WAVE, along, keyAt, hexRgb, css, life, fade, kind, widthFrac, burn, lit, paint, smoke, smokePaint}
   ===================================================================================================================== */
(function(){
const LS=window.MMTracerLookSim; if(!LS) return;
const LIFE_S=0.06;                                   // stock bullet_tracer particle life 0.05-0.07 s (the midpoint). Hang time = LIFE_S x Stay
const SUPERALPHA=[[0,0],[0.149759,1],[1,0]];         // stock bullet_tracer shader keys [life ratio, opacity multiplier]
const CELL_FRAC=0.0135;                              // the streak quad's width at the muzzle end / frame height (14.6 px at 1080p)
const QUAD_M=0.024;                                  // the same quad in metres: the stock rule's width 0.6 x its 0.04 side scalar (CELL_FRAC at 1.9 m with a 50 deg lens)
const SHOWN={add:0.38,soft:0.26,solid:0.58};         // how much of the quad a Line shows: Glow On / Glow Off bright / held opaque
const TAPER=0.3;                                     // width at the far end / width at the muzzle end (the line runs to the crosshair)
const HALO_PX=1.5;                                   // Glow On halo beyond the line, px at 1080p
const BURN={night:3.8,day:0.09};                     // additive exposure at the Glow On emissive (114 for Line)
const EDGE=0.3;                                      // the soft edge of an additive line is this share of the core's light
const LIT={night:[0.60,0.62,0.66],day:[0.36,0.33,0.25]}; // scene light on a normally blended streak
const FLASH_LIT=[0.27,0.16,0.08], FLASH_S=0.02;      // the muzzle flash lights it on the first frame, at night
const SOFT_ALPHA=0.33;                               // a bright colour with Glow Off keeps the stock soft opacity
const SMOKE={alpha:0.065,tintAlpha:0.10,widthFrac:0.009,lifeS:0.3,grey:[0.83,0.83,0.83],tintLit:0.55,presets:{cyan:'#00E5FF',red:'#FF2A2A'},glow:3};
/* Wave (film run-20261210-181704 01-CL-WV-white): the ribbon runs the WHOLE line. The pack's picture (tools/tracer_word.py
   render_wave) has 4 waves along the streak. On screen the ribbon is FAT and the swing is GENTLE: at 1080p the ribbon is 7.5-8 px
   wide by the muzzle (0.53 of the 14.6 px quad: the 7-of-32 stroke burnt out into its soft edge) and its centre swings only
   +-1.8 px (0.12 of the quad; the picture's own 9.9 of 32 is flattened by the game's texture filtering on so thin a quad).
   The streak is a long quad seen in perspective, so the waves bunch toward the far end: screen place = v x R / (1 + v x R),
   normalised. R = 3 fits the film: the first wave takes 57 % of the line (filmed 56 %), the second 23 % (filmed 24 %). */
const WAVE={periods:4,amp:0.12,stroke:0.53,R:3};
function along(v){ v=Math.max(0,Math.min(1,v)); return (v*WAVE.R/(1+v*WAVE.R))/(WAVE.R/(1+WAVE.R)); }
const c01=x=>Math.max(0,Math.min(1,x));
const isNum=x=>typeof x==='number'&&isFinite(x);
function hexRgb(h){ const m=/^#?([0-9a-f]{6})$/i.exec(String(h||'').trim()); if(!m) return null; const n=parseInt(m[1],16); return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]; }
function keyAt(keys,t){ if(!keys||!keys.length) return 1; if(t<=keys[0][0]) return keys[0][1]; const n=keys.length; if(t>=keys[n-1][0]) return keys[n-1][1];
  for(let i=1;i<n;i++) if(t<=keys[i][0]){ const a=keys[i-1], b=keys[i]; return a[1]+(b[1]-a[1])*(t-a[0])/Math.max(1e-9,b[0]-a[0]); } return keys[n-1][1]; }
const css=(c,a)=>{ const v=c.map(x=>Math.round(c01(x)*255)); return a==null?'rgb('+v.join(',')+')':'rgba('+v.join(',')+','+(+a).toFixed(3)+')'; };
const lightOf=l=>l==='day'?'day':'night';
/* seconds the line is on screen. E = effective(P) (null = the old look: stock life). E.lifeScale: the standard RGB's longer life (RGB_LIFE), 1 otherwise */
function life(E){ return LIFE_S*(E?(E.stay||1)*(E.lifeScale||1):1); }
/* opacity over the life (lr 0-1); keys = the export's own superalpha keys when the caller has them */
function fade(lr,E,keys){ if(!(lr>=0&&lr<=1)) return 0; if(E&&E.superAlpha>1) return 1; return c01(keyAt(keys||SUPERALPHA,lr)); }
/* how the pack draws it: 'add' (Glow On, or the old low glow), 'solid' (normal blending held opaque), 'soft' (normal blending, bright colour) */
function kind(E){ if(!E||E.draw!=='off') return 'add'; return E.superAlpha>1?'solid':'soft'; }
/* line width at the muzzle end as a share of the frame height. Wave / Your word: the picture fills the quad. */
function widthFrac(E){ const th=E?(E.thickness||1)*(E.bold||1):1; if(E&&E.tex) return CELL_FRAC*th; /* a server texture fills the quad like Wave. 1.8.5: its settings sim.width is not used, the pack never reads it */
  if(E&&E.style&&E.style!=='line') return CELL_FRAC*th; return CELL_FRAC*SHOWN[kind(E)]*th; }
/* additive exposure. glow = the engine multiplier (emissive 456 x glow); the Glow On value of the style is the filmed reference */
/* The RGB preset, both kinds (the rainbow and RGB Cycle's colour per shot), burns on the pack's own RGB scale: emissive RGB_EMISSIVE_BASE
   x glow (tracer_ui.RGB_GLOW per style). Its colours are saturated (every colour key has a zero channel), so over-exposing them keeps the
   colour and fills the picture's soft edge (clip A's line at glow 1: emissive about 17). The drawn previews show the colours as they are
   once the exposure reaches RGB_FULL and dim in proportion below it: the old Wave / Your word at glow 0.06 (exposure about 1) drew at 0.7
   of the line, the dim wave seen in game (1.7.4 RGBLOOK-1); the Wave at 1 and Your word at 0.1 draw at full colour like the Line. */
const RGB_FULL=1.5;
function rgbExposure(E,glow){ const g=E&&isNum(E.glow)?E.glow:isNum(glow)?glow:(LS.RGB_GLOW.line); const base=LS.RGB_EMISSIVE_BASE; return g*(base[0]+base[1])/2; }
function burn(E,light,glow,own){ const b=BURN[lightOf(light)]; if(own||(E&&(E.rgb||E.shot))) return b/BURN.night*Math.min(1,rgbExposure(E,own&&!E?null:glow)/RGB_FULL);
  if(E){ const ref=E.tex&&E.tex.glow&&E.tex.glow.on>0?E.tex.glow.on:(LS.GLOW_ON[E.style]||LS.GLOW_ON.line); /* a server texture: its own Glow On value is the reference (settings glow.on) */ return b*(isNum(E.glow)?E.glow:ref)/ref; }
  return b*(isNum(glow)?glow:1)/LS.GLOW_ON.line; }
/* scene light on a normally blended streak, [r,g,b] */
function lit(light,ageS,flash){ const l=LIT[lightOf(light)].slice(); if(lightOf(light)==='night'&&flash!==false&&isNum(ageS)&&ageS<FLASH_S) for(let i=0;i<3;i++) l[i]+=FLASH_LIT[i]; return l; }
/* 1.8.5: a texture's own Glow Off value (settings glow.off, or glow.rgbOff with the RGB preset) against the value every built-in style ships
   with: the pack's emissive is 456 x glow (RGB: 15-20 x glow), so the lit colour scales with it. 1 for Line / Wave / Your word and for a
   texture on the defaults. How bright a value far above the default looks in game is not measured; here it clips at full colour. */
function emissiveK(E){ if(!E||!E.tex||!isNum(E.glow)) return 1; return Math.max(0,E.glow)/(E.rgb||E.shot?LS.RGB_GLOW_OFF:LS.GLOW_OFF); }
/* what a 2D preview paints. rgb = the colour [0-1] (the rainbow: [1,1,1], the gradient carries the colours; RGB Cycle: that shot's colour, shotRgb). o: {ageS, flash, glow (old look), own} */
function paint(E,rgb,light,o){ o=o||{}; const k=kind(E), wf=widthFrac(E), own=!!(o.own||(E&&(E.rgb||E.shot))); rgb=rgb||[1,1,1]; /* own: the colour is drawn as it is (the RGB preset; o.own = the old look with tracer-rgb shot saved) */
  if(k==='add'){ const pk=Math.max(rgb[0],rgb[1],rgb[2]), abs=own?rgb:(pk>0?rgb.map(c=>c/pk):[0,0,0]), b=burn(E,light,o.glow,own), core=abs.map(c=>c01(c*b)), edge=abs.map(c=>c01(c*b*EDGE));
    return {kind:k,blend:'add',core,edge,alpha:1,coreFrac:0.5,haloPx:b>=1?HALO_PX:0,widthFrac:wf,burn:b}; }
  const l=lit(light,o.ageS,o.flash), ek=emissiveK(E), col=rgb.map((c,i)=>c01(c*l[i]*ek));
  return {kind:k,blend:'normal',core:col,edge:col,alpha:k==='solid'?1:SOFT_ALPHA,coreFrac:1,haloPx:0,widthFrac:wf,burn:0}; }
/* the Smoke switch as every preview and the export read it: {on, preset, rgb, amount, glow} */
function smoke(P){ P=P||{}; const a=+P['tracer-smoke-amount'], amount=P['tracer-smoke-amount']!=null&&P['tracer-smoke-amount']!==''&&isFinite(a)?a:1;
  if(P['tracer-master']==='off') return {on:true,preset:null,rgb:null,amount:1,glow:null};
  const v=P['tracer-smoke-preset'], hex=SMOKE.presets[v]||(/^#[0-9A-Fa-f]{6}$/.test(String(v||''))?v:null); /* 1.8.6: any colour; cyan / red are older designs (tracer_ui.smoke_colour) */
  if(hex) return {on:amount>0,preset:SMOKE.presets[v]?v:'custom',rgb:hexRgb(hex),amount,glow:SMOKE.glow};
  if(P['tracer-smoke']==='off'||P['tracer-smoke']===false) return {on:false,preset:null,rgb:null,amount:0,glow:null};
  return {on:amount>0,preset:null,rgb:null,amount,glow:null}; }
/* the wisp a 2D preview paints at ageS after the shot: null = nothing */
function smokePaint(S,light,ageS){ if(!S||!S.on||!(ageS>=0)||ageS>SMOKE.lifeS) return null; const k=1-ageS/SMOKE.lifeS, l=LIT[lightOf(light)];
  const rgb=S.rgb?S.rgb.map(c=>c01(c*SMOKE.tintLit)):SMOKE.grey.map((c,i)=>c01(c*l[i]));
  return {rgb,alpha:c01((S.rgb?SMOKE.tintAlpha:SMOKE.alpha)*Math.min(3,S.amount)*k),widthFrac:SMOKE.widthFrac*(1+0.6*(1-k))}; }
/* 1.7.5 TARGET DISTANCE (Jay, Dec 14 2026: "target for tracers farther back? or adjustable?"). The drawn Tracers tab stands its target
   board TARGET.defaultM game metres from the shooter (was the Blood FX camera distance, 'mid' = 5.5 m, read from S.pvDistance and hidden
   on the tracer preview), adjustable TARGET.minM-TARGET.maxM in steps of TARGET.stepM: the same 5-60 m / 0.5 m range as the 1.25.0
   Victim distance (shooter -> victim in game metres). The gun is held at the lens, so this is also the camera -> target distance the
   Sunset 3D pinhole camera (preview-camera3d.js) projects with: the board shrinks with 1/d and stands on the ground, as before.
   What the distance does NOT change, because the game does not (the rig films above): the tracer does not fly (the whole line is there
   from the first frame: no flight time at any distance, travelS 0), its life is LIFE_S x Stay at every distance, the line still runs
   muzzle -> target (Tracer length 1 = the whole shot, d metres; under 1 the last share of it, #5), its muzzle-end width is the same quad
   at the gun, and its far end keeps the filmed TAPER floor (a plain world quad would be thinner; the films say it is not).
   shot(d, E, len) is that model; view(B, o) is where the 3D scene puts the target and the muzzle (tracers-ui.js draws with it). */
/* 1.7.5 item 6 (Jay: "like the website hero sim"): the tracer preview is drawn over the LIVE Blood FX scene, so view() can take that scene's
   own camera (o.camD = the Blood FX camera distance, metres camera -> ped) and stands the board o.side x stage width right of the lens axis
   (TARGET.side: beside the standing ped, upper right as on the hero, never on him). Without o.camD: the item 5 camera (aimed at the board). */
const TARGET={minM:5,maxM:60,stepM:0.5,defaultM:25,beforeM:5.5,boardR:0.42,boardCentreM:1.61,muzzle:{x:-0.33,y:0.19},side:0.3,fadeMs:300};
function targetM(v){ const n=typeof v==='number'?v:(typeof v==='string'&&v.trim()!==''?+v:NaN); if(!isFinite(n)) return TARGET.defaultM;
  return Math.min(TARGET.maxM,Math.max(TARGET.minM,Math.round(n/TARGET.stepM)*TARGET.stepM)); }
function shot(d,E,len){ const m=targetM(d), k=isNum(len)?Math.min(1,Math.max(0.05,len)):1;
  return {targetM:m,travelS:0,lifeS:life(E),lengthK:k,streakM:m*k,widthFrac:widthFrac(E),farWidthK:TAPER}; }
/* 1.7.6 pole (Jay, Dec 14 2026: "the pole is like halfway in the air on the target"). ROOT CAUSE: view() rebuilt the scene's camera from the
   Blood FX camera distance (B.camera at o.camD), but the live Blood FX scene is not always drawn with that camera: with the optional shooter
   on (caps.previewShooter, on once setup is ready) preview-sim draws it with the 1.25.0 fixed over-the-shoulder RIG camera (MMBfx3d.level:
   today's Near lens, height and horizon, the camera off to one side), and a firework / high logo can back the camera off (skyDist). The board
   was then projected onto a ground the scene does not have: at 100 % the shooter scene's horizon is 434 px down, the target's was 307 px, so
   the 25 m post ended 90 px above the drawn horizon. Now o.cam = the camera the scene's backdrop was LAST drawn with (preview-scene.js
   publishes it as MMPreviewCamera.live, stage px), so the target stands on THAT ground whatever camera drew it; o.camD is only the fallback
   before a 3D backdrop has been drawn. sceneCam(B,cam,W,H) brings it to this stage's size (the same stage: normally k = 1). */
function sceneCam(B,s,W,H){ const k=H/s.H, C={W,H,f:s.f*k,pd:+s.pd||0,sp:+s.sp||0,cp:s.cp!=null?+s.cp:1,ch:+s.ch,cx:W/2+(s.cx-s.W/2)*k,cy:H/2+(s.cy-s.H/2)*k,camX:+s.camX||0,
  d:+s.d,pedM:s.pedM>0?+s.pedM:1.8,level:!!s.level,shift:(+s.shift||0)*k,live:true};
  C.yh=C.cy-C.f*Math.tan(C.pd); C.feet=B.project(C,0,0,C.d); C.head=B.project(C,0,C.pedM,C.d); C.pedPx=C.feet[1]-C.head[1]; return C; }
const camOk=s=>!!(s&&s.f>0&&s.H>0&&s.W>0&&s.ch>0&&s.d>0&&isNum(s.cx)&&isNum(s.cy));
/* B = window.MMBfx3d, o = {W,H (stage px),d,ch,vfov,camD,cam}: the camera, the target board's centre / radius / foot and the muzzle, in stage px.
   foot: the post's ground point (X, 0, d) seen through the same camera; the drawn post ends exactly there (tracers-ui.js), so its base is on
   the ground at every distance, camera and stage size (no fixed post length: a pitched camera makes the centre and the foot different depths).
   The muzzle is the first-person gun held at the lens (lower left), a stage anchor and not part of the scene: it stays where 1.7.5 put it
   (the dolly camera C0's lens), also over the shooter's rig scene. */
function view(B,o){ const d=targetM(o.d), sc=camOk(o.cam)?o.cam:null, live=!!sc||o.camD>0;
  const C0=o.camD>0?B.camera({W:o.W,H:o.H,d:+o.camD,ch:o.ch,vfov:o.vfov}):B.camera({W:o.W,H:o.H,d,ch:o.ch,vfov:o.vfov}), C=sc?sceneCam(B,sc,o.W,o.H):C0;
  const X=live?(C.camX||0)+(o.side!=null?+o.side:TARGET.side)*o.W*d/C.f:0, t=B.project(C,X,TARGET.boardCentreM,d), foot=B.project(C,X,0,d);
  return {C,d,camD:live?C.d:null,scene:sc?'live':live?'dolly':'own',X,T:{x:t[0],y:t[1]},r:TARGET.boardR*C.f/t[2],foot:{x:foot[0],y:foot[1]},footY:foot[1],M:{x:C0.cx+TARGET.muzzle.x*C0.f,y:o.H/2+TARGET.muzzle.y*C0.f}}; }
/* 1.7.5 item 6: the board fades in (ease-out cubic over TARGET.fadeMs) when the tracer preview comes on screen or the Target slider moves.
   ms = time since then; returns 0..1 (null / not a number = fully in) */
function targetFade(ms){ if(typeof ms!=='number'||!isFinite(ms)) return 1; const k=Math.min(1,Math.max(0,ms/TARGET.fadeMs)); return 1-Math.pow(1-k,3); }
/* 1.7.5 item 6: the auto-cycle rhythm of the website hero sim: Single = one shot per CYCLE_S loop, Full auto = AUTO_RPM */
const CYCLE_S=1.1, AUTO_RPM=680;
/* t176fix item 5 (Jay's tester feedback, Dec 16 2026: "tracers look better and more realistic"). The soft Line: tools/tracer_word.py
   SOFT_* / soft_line_at / render_soft_line, the same numbers (tests/test_t176fix_tracer.py compares them). A 1.7 Line (normal blending,
   held opaque) is ModMaker's own picture: a narrow opaque core, a Gaussian glow the held x3 turns back into a smooth falloff (a little
   darker at its edge), a slight extra taper toward the far end and a streak fade (the glow fainter by the gun). Before it the template's
   picture burnt out to one flat hard-edged strip. Numbers are px of the 32-px cell; the cell is the quad (CELL_FRAC x thickness).
   softOn(E): the design's pack has it (tracer_ui.picture_request ("line","soft")); softAt(d,pos) = [brightness, shown opacity]. */
const SOFT_LINE={on:true,cellPx:32,core:3.5,sigma:6.0,edgeRgb:0.72,taper:0.25,streak:0.6};
function softOn(E){ return !!(SOFT_LINE.on&&E&&E.draw==='off'&&(!E.style||E.style==='line')&&!E.rgb&&!E.tex); }
function softAt(d,pos){ const S=SOFT_LINE, k=1-S.taper*pos, core=S.core*k, sg=S.sigma*k; if(d<=core) return [1,1];
  const g=Math.exp(-Math.pow((d-core)/sg,2)), st=S.streak+(1-S.streak)*pos; return [S.edgeRgb+(1-S.edgeRgb)*g,g*st]; }
LS.game={SOFT_LINE,softOn,softAt,RGB_FULL,rgbExposure,LIFE_S,SUPERALPHA,CELL_FRAC,QUAD_M,SHOWN,TAPER,HALO_PX,BURN,EDGE,LIT,FLASH_LIT,FLASH_S,SOFT_ALPHA,SMOKE,WAVE,along,keyAt,hexRgb,css,life,fade,kind,widthFrac,burn,lit,paint,smoke,smokePaint,
  TARGET,targetM,shot,view,targetFade,CYCLE_S,AUTO_RPM};
})();