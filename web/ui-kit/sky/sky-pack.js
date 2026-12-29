/* 1.8.1 Sky Graphics Pack (Beta): extra PNG layers on the Sky dome (modmaker/sky_pack.py builds them into the pack).
   Lives inside the Sky dome card (sky-dome.js mounts it into #sky-pack-slot). The pack is still the Sky dome pack: the
   layers ride in exportSkyDome's options as dome.layers, so the same gates, piece, lock and self-check apply.

   - Layers: add a picture (pickSkyFile('layer')) or an effect (skyPackFx: a still picture the host draws, the very
     pixels the pack uses), remove, duplicate, move up / down, show / hide, rename.
   - Placement diagram: the dome texture's own layout (360 degrees round, centre = north before Turn, straight up at the
     top, the horizon at the bottom), with the base picture and every layer composited as the pack will be. Drag a
     layer to move it, the corner handle to resize, the round handle to turn it; arrow keys move the selected layer.
     The number boxes follow every drag and the 360 game view (scene-themes.js) redraws at once.
   - The maths below (toLayer / fromLayer / texelDir / texelOf / blend) is the same as sky_pack.py's, name for name
     (tests/test_181_sky_graphics_pack.py runs both on the same numbers).
   - The project (picture, Turn, Brightness, name, layers) is kept by the host (saveSkyPack / loadSkyPack); an old or
     missing project loads as no layers.
   1.8.2 Sky Elements (sky-elements.js): a layer's picture may be a built-in element ({element:id}); any layer may carry a
   tint (#rrggbb multiplied in; none / white = its own colours); an element layer also keeps x / y / scale (its place on
   the stretched 360 canvas, = sky_pack.canvas_of). The library strip sits above the diagram (#sky-elements-slot): click
   an element to add it, or drag it onto the diagram (the drop point is where it goes). The mouse wheel on the diagram
   resizes the selected layer.
   1.8.3 (Jay, 1.8.2 QA): this is THE sky editor (the old Cloud Tag builder above it is gone from the tab).
   - Any size PNG: the host scales a layer picture into 8 .. 4096 px instead of refusing it (sky_pack.fit_layer_size).
   - Several pictures at once: "Add pictures" picks many (pickSkyFile('layers')), and PNG files dropped from Windows
     Explorer anywhere on the Sky tab become one layer each (addSkyLayerData: the page reads the file, the host keeps it).
     A wide panorama (2:1 or wider, 2048 px+) starts as a Full panorama wrap; anything else starts as a flat picture.
   - Stretch: a layer's picture height x 0.25 .. 4 (stretch, saved only when not 1; = sky_pack.stretched), so a picture
     can be stretched freely, plus Fill whole dome (panorama / drape) to stretch one over the whole sky.
   - Texture Library: the strip of Sky elements is replaced by one "Texture Library" button that opens the shared picker
     (texlib-picker.js) on the Sky library only (virtual slot "sky": the built-in Sky elements, tagged by kind, plus Your
     PNG). Each pick adds a layer; the picker stays open so several can be added.
   1.8.4 (Jay, 1.8.3 QA: "the png on skys i cant remove and i should be able to drag it and resize it"): the selected
   layer shows 8 resize handles on the flat canvas (4 corners resize it evenly, the left / right edges widen it, the top /
   bottom edges stretch its height) plus the turn dot, and a Remove button sits on the canvas over it. Delete or
   Backspace removes the selected layer from anywhere on the Sky tab, except while typing in a text box.
   The pure part at the top loads in node for tests (tests/test_181_sky_graphics_pack.js, tests/test_182_sky_elements_library.js,
   tests/test_184_sky_dome_controls.js). */
'use strict';
(function(root){
const BLENDS=['normal','multiply','screen','add','overlay'], SHAPES=['sticker','band'], FILLS=['panorama','drape'], MODES=SHAPES.concat(FILLS), MAX_LAYERS=16, CELL=8;
/* 1.8.2 Sky Dome upgrade (= sky_pack.py): dome bending of a high band, Fill whole dome (panorama / drape), 4-Grid */
const BEND_START=45, BEND_FULL=80, AE_MAX=175, GRID4=[0,90,180,270], LOOK=256;
const LIMITS={az:[-180,180],el:[0,90],size:[1,360],stickerSize:[1,120],rotation:[-180,180],opacity:[0,1],stretch:[0.25,4]};
const DEFAULT_LAYER={name:'Layer',visible:true,az:0,el:30,size:20,rotation:0,opacity:1,blend:'normal',mode:'sticker'};
/* 1.8.8 clouds and Sky colours that look far away (sky-distance.js, loaded before this file; null when the host has it switched off) */
const farMaths=()=>{ const X=root.MMSkyDistance||(typeof require==='function'?require('./sky-distance.js'):null); return X&&(!X.on||X.on())?X:null; };
const PW=1024, PH=248;    // the canvas's own units, and the quick texture drawn while something moves: a quarter of the dome texture's 4096 x 992
const HI=4;               // 1.8.6: x this = the texture the previews show once nothing moves: every pixel the pack has
const DOME_COLS=96, DOME_ROW_DEG=3;   // the dome model's faces (= sky_dome.SEGMENTS, sky_dome.ROW_DEG): 3.75 x 3 degrees each
const RAD=Math.PI/180;
const T={
  title:'Graphics pack', blurb:'Put more pictures on your sky: a moon, clouds, a nebula, your logo. They go into the same sky dome picture, so the pack stays one sky dome pack.',
  diagram:'Where each layer sits on the dome: 360° round, straight up at the top, the horizon at the bottom. Click a picture to select it, drag it to move it, drag a corner to resize it, an edge to stretch it, the dot to turn it. Delete removes it.',
  ovDel:'Remove', ovDelLabel:'Remove the selected picture from the sky',
  addPic:'Add picture', addFx:'Add effect', none:'No layers yet. The pack is just your sky picture.', onlyLayers:'No sky picture: the game\'s own sky shows round your layers.', onlyLayersColours:'No 360 panorama: your Sky colours show round your pictures.',
  up:'Up', down:'Down', dup:'Copy', del:'Remove', show:'Show', name:'Name',
  shape:'Shape', sticker:'Flat', band:'Round the sky', across:'Size', round:'Left / right', high:'Height', turn:'Rotate', opacity:'Opacity', blend:'Blend', colour:'Colour', reroll:'New look',
  blends:{normal:'Normal',multiply:'Multiply',screen:'Screen',add:'Add (glow)',overlay:'Overlay'},
  stickerSub:'Flat: drawn the way you see it from the ground, so a moon stays round at any height.', bandSub:'Round the sky: laid straight along the horizon, up to all the way round.',
  tint:'Tint', noTint:'No tint', scale:'Scale',
  bend:'Curve over the top', bendSub:'Drag it high and it bends over the dome instead of squeezing into the top row.', bending:'Bending over the top: ',
  fill:'Fill whole dome', fillOff:'Off', panorama:'Full panorama wrap', drape:'Overhead dome drape',
  panoramaSub:'Full panorama wrap: one picture all the way round, the horizon at its bottom edge, straight up at its top. Best for panoramas, nebulas and cloudscapes.',
  drapeSub:'Overhead dome drape: the picture centred straight overhead and draped down to the horizon on every side, with no pinch at the top. Best for one big graphic or logo.',
  /* 1.8.8 the Clouds effect round the sky / as a panorama covers it all (wholeDome) */
  cloudsBand:'Round the sky: clouds over the whole sky, big overhead and smaller toward the horizon.',
  cloudsPanorama:'Full panorama wrap: clouds over the whole sky, big overhead and smaller toward the horizon, at their normal size and height.',
  spin:'Spin', grid4:'4-Grid', grid4Sub:'4-Grid: the layer 4 times round the dome, 90° apart.',
  lookUp:'Look up', lookFlat:'Flat view', lookSub:'Look up: straight overhead, as you see it facing north with your head tipped back (S at the top, E on the right).', overTop:'over the top',
  still:'Effects are still pictures on the dome; nothing in them moves.', notAvail:'Not in this pack', full:'A sky pack can have up to 16 layers.', readFail:"Couldn't read that picture.",
  /* 1.8.3 */
  addPics:'Add pictures', library:'Texture Library', libSub:'Sky elements (stars, nebulas, moons, clouds, lightning, rings) or your own PNG.',
  rec:'Any size PNG works: it is scaled to fit, and you can stretch it. 512 to 2048 px with a see-through background looks best. Drop one or more PNG files on the sky to add them, one layer each.',
  stretch:'Stretch (height)', dropHere:'Drop your PNG files to add them to the sky, one layer each.', adding:'Adding your pictures…', reading:'Reading your pictures…',
  added:n=>n===1?'Added 1 picture as a new layer.':'Added '+n+' pictures, one layer each.', libTitle:'Sky',
  libLead:'Pick sky elements to add to your sky. Each one becomes its own layer you can move, resize and stretch. Your PNG adds your own pictures.',
  libHint:'Click a look to add it. Add as many as you like (up to 16 layers), then click Done.'
};

/* ------------------------------------------------------------------------------------------ pure: options */
const num=(v,d)=>{ v=+v; return isFinite(v)?v:d; };
const clamp=(v,lo,hi,d)=>Math.min(hi,Math.max(lo,num(v,d)));
function wrapAz(v){ v=((num(v,0)+180)%360+360)%360-180; return v===0?0:v; }
const round=(v,n)=>{ const k=Math.pow(10,n); return Math.round(v*k)/k; };
const ELEMENT_ID=/^[a-z0-9][a-z0-9-]{0,47}$/, ELEMENT_SIZE={};
/* the element catalog's own sizes (scale 1), as sky_elements.default_size: sky-elements.js sets them from catalog.json */
function setElementSizes(map){ Object.keys(map||{}).forEach(k=>{ const v=+map[k]; if(isFinite(v)&&v>0) ELEMENT_SIZE[k]=v; }); }
const elementSize=id=>ELEMENT_SIZE[id]||20;
function cleanTint(v){ const t=/^#?[0-9a-f]{6}$/i.test(String(v||'').trim())?'#'+String(v).trim().replace('#','').toLowerCase():''; return t==='#ffffff'?'':t; }
function cleanSource(s){ if(!s||typeof s!=='object') return null;
  if(s.element){ const e=String(s.element).trim().toLowerCase(); return ELEMENT_ID.test(e)?{element:e}:null; }
  if(s.fx) return {fx:String(s.fx),seed:Math.round(num(s.seed,1))%1000000,colour:/^#?[0-9a-f]{6}$/i.test(String(s.colour||''))?'#'+String(s.colour).replace('#','').toLowerCase():''};
  return s.png?{png:String(s.png).slice(0,1024)}:null; }
const finite=v=>v!==null&&v!==''&&v!==undefined&&typeof v!=='boolean'&&isFinite(+v);
/* az / el / size from x / y / scale when only those were given (= sky_pack._from_canvas) */
function fromCanvas(r,src){ if(!('x' in r||'y' in r||'scale' in r)) return r; r=Object.assign({},r);
  if(!finite(r.az)&&finite(r.x)) r.az=(+r.x-0.5)*360;
  if(!finite(r.el)&&finite(r.y)) r.el=(1-Math.min(1,Math.max(0,+r.y)))*90;
  if(!finite(r.size)&&finite(r.scale)&&src.element) r.size=Math.max(0,+r.scale)*elementSize(src.element);
  return r; }
function canvasOf(L){ return {x:round(wrapAz(L.az)/360+0.5,5),y:round(1-L.el/90,5),scale:round(L.size/Math.max(1e-6,elementSize(L.src.element)),4)}; }
/* an on / off option as a page or project may send it (= sky_pack._flag) */
function flag(v){ if(typeof v==='boolean') return v; if(typeof v==='number') return v===1; return ['1','true','on','yes'].indexOf(String(v==null?'':v).trim().toLowerCase())>=0; }
/* 1.8.8 clouds have no use for Curve over the top and 4-Grid any more: the page does not offer them, and a saved value is left alone in every mode */
const keepsUnused=L=>!!farMaths()&&!!L&&!!L.src&&L.src.fx==='clouds';
function cleanLayer(r,i){ if(!r||typeof r!=='object') return null; const src=cleanSource(r.src); if(!src) return null; i=i||0; r=fromCanvas(r,src);
  const isClouds=src.fx==='clouds', rawMode=MODES.indexOf(r.mode)>=0?r.mode:'';
  const mode=isClouds?(FILLS.indexOf(rawMode)>=0?rawMode:'band'):(rawMode||'sticker'), blend=BLENDS.indexOf(r.blend)>=0?r.blend:'normal', sz=mode==='sticker'?LIMITS.stickerSize:LIMITS.size;
  const sizeVal=(isClouds&&rawMode!=='band')?360:r.size, sizeDef=isClouds?360:DEFAULT_LAYER.size;
  const id=String(r.id||'').toLowerCase().replace(/[^a-z0-9-]/g,'').slice(0,24)||('layer-'+(i+1));
  const name=String(r.name||'').replace(/[\x00-\x1f]/g,'').trim().slice(0,40)||('Layer '+(i+1));
  const out={id:id,name:name,visible:r.visible!==false&&r.visible!=='false'&&r.visible!==0,src:src,mode:mode,blend:blend,
    az:round(wrapAz(r.az),3),el:round(clamp(r.el,0,90,DEFAULT_LAYER.el),3),size:round(clamp(sizeVal,sz[0],sz[1],sizeDef),3),
    rotation:round(clamp(r.rotation,-180,180,0),3),opacity:round(clamp(r.opacity,0,1,1),4)};
  const tint=cleanTint(r.tint); if(tint) out.tint=tint;
  const kept=keepsUnused({src:src});
  if((mode==='band'||kept)&&flag(r.bend)) out.bend=true;           // 1.8.2: saved only when on (old layers: unchanged)
  if((SHAPES.indexOf(mode)>=0||kept)&&flag(r.grid4)) out.grid4=true;
  const stretch=round(stretchOf(r),4); if(Math.abs(stretch-1)>1e-3) out.stretch=stretch;   // 1.8.3: saved only when not 1
  if(src.element) Object.assign(out,canvasOf(out));
  return out; }
/* 1.8.3 per-layer stretch: the picture's height x this (= sky_pack.stretch_of) */
function stretchOf(L){ const v=+(L&&L.stretch!=null?L.stretch:1); return isFinite(v)?Math.min(LIMITS.stretch[1],Math.max(LIMITS.stretch[0],v)):1; }
function cleanLayers(list){ const out=[], seen={}; (Array.isArray(list)?list:[]).forEach((r,i)=>{ if(out.length>=MAX_LAYERS) return; const L=cleanLayer(r,i); if(!L) return;
  const base=L.id; let n=2; while(seen[L.id]){ L.id=base.slice(0,20)+'-'+n; n++; } seen[L.id]=1; out.push(L); }); return out; }
const visibleLayers=ls=>(ls||[]).filter(l=>l.visible&&l.opacity>0);
function newId(ls){ const used={}; (ls||[]).forEach(l=>used[l.id]=1); let n=(ls||[]).length+1; while(used['layer-'+n]) n++; return 'layer-'+n; }
function addLayer(ls,src,extra,fx){ ls=ls||[]; if(ls.length>=MAX_LAYERS) throw new Error(T.full);
  const raw=Object.assign({},DEFAULT_LAYER,{bend:true},fx?{name:fx.label,size:fx.size,el:fx.el,mode:fx.mode,blend:fx.blend}:{},extra||{},{src:src,id:newId(ls)});
  return ls.concat([cleanLayer(raw,ls.length)]); }
const indexOf=(ls,id)=>(ls||[]).findIndex(l=>l.id===id);
function removeLayer(ls,id){ const i=indexOf(ls,id); return i<0?ls.slice():ls.slice(0,i).concat(ls.slice(i+1)); }
function duplicateLayer(ls,id){ if(ls.length>=MAX_LAYERS) throw new Error(T.full); const i=indexOf(ls,id); if(i<0) return ls.slice();
  const t=JSON.parse(JSON.stringify(ls[i])); t.id=newId(ls); t.name=(t.name+' copy').slice(0,40); t.az=round(wrapAz(t.az+10),3);
  return ls.slice(0,i+1).concat([t],ls.slice(i+1)); }
function moveLayer(ls,id,to){ const i=indexOf(ls,id); if(i<0) return ls.slice(); const out=ls.slice(), L=out.splice(i,1)[0]; to=Math.max(0,Math.min(out.length,Math.round(to))); out.splice(to,0,L); return out; }
/* what exportSkyDome gets: the clean layers, nothing the page only uses for drawing */
function exportLayers(ls){ return cleanLayers(ls).map(l=>{ const o={id:l.id,name:l.name,visible:l.visible,src:l.src,mode:l.mode,blend:l.blend,az:l.az,el:l.el,size:l.size,rotation:l.rotation,opacity:l.opacity};
  if(l.tint) o.tint=l.tint; if(l.bend) o.bend=true; if(l.grid4) o.grid4=true; if(l.stretch) o.stretch=l.stretch; if(l.src.element){ o.x=l.x; o.y=l.y; o.scale=l.scale; } return o; }); }

/* ------------------------------------------------------------------------------------------ pure: dome maths (= sky_pack.py) */
function direction(az,el){ const a=az*RAD, e=el*RAD; return [Math.cos(e)*Math.sin(a),Math.cos(e)*Math.cos(a),Math.sin(e)]; }
function angles(d){ const n=Math.hypot(d[0],d[1],d[2])||1, el=Math.asin(Math.max(-1,Math.min(1,d[2]/n)))/RAD;
  const az=Math.abs(d[0])+Math.abs(d[1])>1e-12?Math.atan2(d[0],d[1])/RAD:0; return [wrapAz(az),el]; }
function basis(az,el){ const a=az*RAD, e=el*RAD;
  return [[Math.cos(e)*Math.sin(a),Math.cos(e)*Math.cos(a),Math.sin(e)],[Math.cos(a),-Math.sin(a),0],[-Math.sin(e)*Math.sin(a),-Math.sin(e)*Math.cos(a),Math.cos(e)]]; }
const smooth=(lo,hi,v)=>{ const t=Math.min(1,Math.max(0,(v-lo)/(hi-lo))); return t*t*(3-2*t); };
/* 1.8.2 dome bending weight: 0 = the flat texture layout, 1 = fully dome-facing (= sky_pack.bend_weight) */
function bendWeight(L,aspect){ if(L.mode!=='band'||!L.bend||L.size>=360-1e-6) return 0; return smooth(BEND_START,BEND_FULL,Math.min(90,L.el+L.size/2*aspect)); }
/* [kind, centre az, centre el, half width, half height, rotation, bend] (= sky_pack._proj) */
function proj(L,aspect){ if(L.mode==='sticker'){ const hw=Math.tan(L.size/2*RAD); return ['gnomonic',L.az,L.el,hw,hw*aspect,L.rotation,0]; }
  if(L.mode==='panorama') return ['band',wrapAz(L.az+L.rotation),45,180,45,0,0];
  if(L.mode==='drape'){ const e=aspect>=1?[90,90*aspect]:[90/aspect,90]; return ['ae',L.az,90,e[0],e[1],L.rotation,0]; }
  const hw=L.size/2, w=bendWeight(L,aspect); return [w>0?'bent':'band',L.az,L.el,hw,hw*aspect,L.rotation,w]; }
function extents(L,aspect){ const p=proj(L,aspect); return [p[3],p[4]]; }
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function aeXY(B,d){ const dc=Math.max(-1,Math.min(1,dot(d,B[0]))), th=Math.acos(dc)/RAD; if(th>AE_MAX) return null;
  const xt=dot(d,B[1]), yt=dot(d,B[2]), s=Math.hypot(xt,yt); if(s<1e-12) return [0,0]; return [th*xt/s,th*yt/s]; }
function aeDir(B,x,y){ const rho=Math.hypot(x,y); if(rho<1e-12) return B[0]; const t=rho*RAD, ux=x/rho, uy=y/rho, ct=Math.cos(t), st=Math.sin(t);
  return [0,1,2].map(i=>ct*B[0][i]+st*(ux*B[1][i]+uy*B[2][i])); }
function rawXY(p,B,az,el,dx){ const kind=p[0];
  if(kind==='gnomonic'){ const d=direction(az,el), dc=dot(d,B[0]); if(dc<=1e-3) return null; return [dot(d,B[1])/dc,dot(d,B[2])/dc]; }
  const xb=dx==null?wrapAz(az-p[1]):dx, yb=el-p[2]; if(kind==='band') return [xb,yb];
  const a=aeXY(B,direction(az,el)); if(!a) return null; if(kind==='ae') return a; const w=p[6]; return [(1-w)*xb+w*a[0],(1-w)*yb+w*a[1]]; }
/* the per-layer part of toLayer, worked out once (composite passes it in) */
function prep(L,aspect){ const p=proj(L,aspect); return {p:p,B:p[0]==='band'?null:basis(p[1],p[2])}; }
function toLayer(L,aspect,az,el,K){ K=K&&K.p?K:prep(L,aspect); const p=K.p, h=rawXY(p,K.B,az,el); if(!h) return null;
  const t=p[5]*RAD, ct=Math.cos(t), st=Math.sin(t), xr=h[0]*ct-h[1]*st, yr=h[0]*st+h[1]*ct;
  return [xr/(2*p[3])+0.5,0.5-yr/(2*p[4])]; }
/* a bent band's inverse: Newton steps on the azimuthal equidistant plane (= sky_pack._bent_inverse) */
function bentInverse(p,B,tx,ty){ let u=tx, v=ty; const at=(uu,vv)=>{ const a=angles(aeDir(B,uu,vv)); return rawXY(p,B,a[0],a[1]); };
  for(let i=0;i<40;i++){ const f=at(u,v); if(!f) break; const fx=f[0]-tx, fy=f[1]-ty; if(Math.abs(fx)+Math.abs(fy)<1e-11) break;
    const h=1e-5, a=at(u+h,v), b=at(u,v+h); if(!a||!b) break;
    const j11=(a[0]-f[0])/h, j21=(a[1]-f[1])/h, j12=(b[0]-f[0])/h, j22=(b[1]-f[1])/h, det=j11*j22-j12*j21; if(Math.abs(det)<1e-12) break;
    let du=(j22*fx-j12*fy)/det, dv=(-j21*fx+j11*fy)/det; const n=Math.hypot(du,dv); if(n>20){ du=du*20/n; dv=dv*20/n; } u-=du; v-=dv; }
  return aeDir(B,u,v); }
function fromLayer(L,aspect,lx,ly){ const p=proj(L,aspect), xr=(lx-0.5)*2*p[3], yr=(0.5-ly)*2*p[4], t=p[5]*RAD, ct=Math.cos(t), st=Math.sin(t);
  const x=xr*ct+yr*st, y=-xr*st+yr*ct;
  if(p[0]==='gnomonic'){ const B=basis(p[1],p[2]); return angles([B[0][0]+x*B[1][0]+y*B[2][0],B[0][1]+x*B[1][1]+y*B[2][1],B[0][2]+x*B[1][2]+y*B[2][2]]); }
  if(p[0]==='band') return [wrapAz(p[1]+x),p[2]+y];
  const B=basis(p[1],p[2]); return angles(p[0]==='ae'?aeDir(B,x,y):bentInverse(p,B,x,y)); }
function radiusDeg(L,aspect){ const E=extents(L,aspect); return L.mode==='sticker'?Math.atan(Math.hypot(E[0],E[1]))/RAD:Math.hypot(E[0],E[1]); }
/* 1.8.2 4-Grid: the layer at az + 0, 90, 180, 270 (= sky_pack.grid_copies) */
function gridCopies(L){ if(!L.grid4||SHAPES.indexOf(L.mode)<0) return [L]; return GRID4.map(t=>Object.assign({},L,{az:round(wrapAz(L.az+t),3)})); }
const domeFacing=(L,aspect)=>FILLS.indexOf(L.mode)>=0||bendWeight(L,aspect||1)>0;
function texelDir(x,y,w,h){ return [(x/w-0.5)*360,90*(1-(y-0.5)/Math.max(1,h-1))]; }
function texelOf(az,el,w,h){ return [(wrapAz(az)/360+0.5)*w,(1-el/90)*(h-1)+0.5]; }

/* ------------------------------------------------------------------------------------------ pure: editing by pointer */
/* move: the drag's change in direction, added to where the layer started (az wraps, el stays on the dome) */
function dragTo(L0,from,to){ return Object.assign({},L0,{az:round(wrapAz(L0.az+wrapAz(to[0]-from[0])),3),el:round(clamp(L0.el+(to[1]-from[1]),0,90,L0.el),3)}); }
/* 1.8.8 a layer that covers the whole sky whatever its values are (the Clouds effect round the sky / as a panorama, sky-distance.js): its frame is
   the canvas itself, so it stays put while a handle is dragged and the values follow how far the pointer went from the canvas's middle */
const wholeDome=L=>{ const X=farMaths(); return !!X&&X.isDeck(L); };
const EDGE=1.5, GRIP=10, TURN_R=70, canvasDir=(x,y)=>texelDir(x,y,PW,PH);
/* a handle of a whole-dome layer dragged from one canvas point to another {x, y}: L0 = the layer at the press */
function dragWhole(kind,L0,from,to){ const cx=PW/2, cy=PH/2, far=(a,b)=>Math.abs(a)/Math.max(1,Math.abs(b)), kx=far(to.x-cx,from.x-cx), ky=far(to.y-cy,from.y-cy), lim=(v,r,d)=>clamp(v,r[0],r[1],d);
  if(kind==='rotate'){ const turn=p=>Math.atan2(p.x-cx,cy-p.y)/RAD; return Object.assign({},L0,{rotation:round(wrapAz(L0.rotation+turn(to)-turn(from)),3)}); }
  if(kind==='stretch') return Object.assign({},L0,{stretch:round(lim(stretchOf(L0)*ky,LIMITS.stretch,1),4)});
  const size=round(lim(L0.size*(kind==='width'?kx:Math.max(kx,ky)),LIMITS.size,L0.size),3); if(kind!=='width') return Object.assign({},L0,{size:size});
  return Object.assign({},L0,{size:size,stretch:round(lim(stretchOf(L0)*L0.size/size,LIMITS.stretch,1),4)}); }
/* resize: the size that puts the pointer on the layer's edge (the corner handle follows the pointer) */
function resizeTo(L,aspect,az,el){ if(FILLS.indexOf(L.mode)>=0) return L; const p=toLayer(L,aspect,az,el); if(!p) return L; const k=Math.max(Math.abs(p[0]-0.5),Math.abs(p[1]-0.5))/0.5; if(!(k>0)) return L;
  const sz=L.mode==='sticker'?LIMITS.stickerSize:LIMITS.size, E=extents(L,aspect);
  const size=L.mode==='sticker'?2*Math.atan(E[0]*k)/RAD:L.size*k; return Object.assign({},L,{size:round(clamp(size,sz[0],sz[1],L.size),3)}); }
/* rotate: the pointer's angle round the layer's centre, clockwise from up */
function rotateTo(L,aspect,az,el){ if(L.mode==='panorama') return L; const flat=Object.assign({},L,{rotation:0}), p=toLayer(flat,aspect,az,el); if(!p) return L; const E=extents(L,aspect);
  const dx=(p[0]-0.5)*2*E[0], dy=(0.5-p[1])*2*E[1]; if(Math.hypot(dx,dy)<1e-9) return L; return Object.assign({},L,{rotation:round(wrapAz(Math.atan2(dx,dy)/RAD),3)}); }
/* 1.8.2 wheel / Scale: the size times k, kept in the shape's limits */
function scaleBy(L,k){ k=+k; if(FILLS.indexOf(L.mode)>=0) return L; if(!(k>0)||!isFinite(k)) return L; const sz=L.mode==='sticker'?LIMITS.stickerSize:LIMITS.size; return Object.assign({},L,{size:round(clamp(L.size*k,sz[0],sz[1],L.size),3)}); }
/* 1.8.4 a left / right edge handle: the width that puts the pointer on that edge, the height kept (stretch makes up for it) */
function widthTo(L,aspect,az,el){ if(!resizable(L)) return L; const p=toLayer(L,aspect,az,el); if(!p) return L; const kx=Math.abs(p[0]-0.5)/0.5; if(!(kx>0)) return L;
  const sz=L.mode==='sticker'?LIMITS.stickerSize:LIMITS.size, E=extents(L,aspect);
  const size=round(clamp(L.mode==='sticker'?2*Math.atan(E[0]*kx)/RAD:L.size*kx,sz[0],sz[1],L.size),3);
  const got=L.mode==='sticker'?Math.tan(size/2*RAD)/Math.max(1e-9,E[0]):size/Math.max(1e-9,L.size);
  return Object.assign({},L,{size:size,stretch:round(clamp(stretchOf(L)/Math.max(1e-9,got),LIMITS.stretch[0],LIMITS.stretch[1],1),4)}); }
/* 1.8.4 a top / bottom edge handle: the stretch (height) that puts the pointer on that edge, the width kept */
function stretchTo(L,aspect,az,el){ if(!resizable(L)) return L; const p=toLayer(L,aspect,az,el); if(!p) return L; const ky=Math.abs(p[1]-0.5)/0.5; if(!(ky>0)) return L;
  return Object.assign({},L,{stretch:round(clamp(stretchOf(L)*ky,LIMITS.stretch[0],LIMITS.stretch[1],1),4)}); }
/* 1.8.4 the handle under a canvas point {x, y} (texels of a W x H canvas) within px: {kind: resize | width | stretch |
   rotate, key} or null. The nearest wins; distances wrap round the 360 seam. */
function pickHandle(L,aspect,pt,px,W,H){ if(!L) return null; W=W||PW; H=H||PH; const Hs=handles(L,aspect), list=[];
  Object.keys(Hs.corners).forEach(k=>list.push({kind:'resize',key:k,dir:Hs.corners[k]}));
  Object.keys(Hs.edges).forEach(k=>list.push({kind:k==='w'||k==='e'?'width':'stretch',key:k,dir:Hs.edges[k]}));
  if(L.mode!=='panorama') list.push({kind:'rotate',key:'rotate',dir:Hs.rotate});
  let best=null, bd=Infinity; list.forEach(h=>{ const q=texelOf(h.dir[0],h.dir[1],W,H); let dx=Math.abs(q[0]-pt.x); dx=Math.min(dx,W-dx); const d=Math.hypot(dx,q[1]-pt.y);
    if(d<=px&&d<bd){ bd=d; best={kind:h.kind,key:h.key}; } }); return best; }
/* 1.8.4 where the canvas Remove button sits for a layer: [x, y] as parts of the canvas (0..1), by its top-right corner */
function overlayAt(L,aspect,W,H){ W=W||PW; H=H||PH; if(wholeDome(L)) return [0.93,0.03]; const d=resizable(L)?fromLayer(L,aspect,1,0):[L.az,L.mode==='panorama'?60:75], q=texelOf(d[0],Math.min(90,d[1]),W,H);
  const lim=v=>Math.min(0.97,Math.max(0.03,v)); return [round(lim(q[0]/W),4),round(lim(q[1]/H),4)]; }
/* 1.8.4 Delete / Backspace: ignored while the key goes to a text box (a name, a hex box, a number box) */
const TEXTLESS=['checkbox','radio','range','button','color','submit','reset','file','image'];
function isTyping(t){ if(!t) return false; if(t.isContentEditable) return true; const tag=String(t.tagName||'').toUpperCase();
  if(tag==='TEXTAREA'||tag==='SELECT') return true; if(tag!=='INPUT') return false; return TEXTLESS.indexOf(String(t.type||'text').toLowerCase())<0; }
/* 1.8.2 a drop on the diagram: the pointer's place on the canvas (client px, the canvas's box) as [az, el] */
function dropDir(cx,cy,rect){ const x=(cx-rect.left)*PW/Math.max(1,rect.width), y=(cy-rect.top)*PH/Math.max(1,rect.height);
  const d=texelDir(Math.min(PW,Math.max(0,x)),Math.min(PH,Math.max(0,y)),PW,PH); return [round(wrapAz(d[0]),3),round(Math.min(90,Math.max(0,d[1])),3)]; }
/* the top visible layer under a direction (any of its 4-Grid copies). 1.8.8: a layer over the whole sky leaves a smaller one under it its place */
function hitTest(ls,aspects,az,el){ const v=visibleLayers(ls); let whole=null; for(let i=v.length-1;i>=0;i--){ const L0=v[i]; if(wholeDome(L0)){ whole=whole||L0.id; continue; } if(whole&&FILLS.indexOf(L0.mode)>=0) continue; const cs=gridCopies(L0);
  for(let j=0;j<cs.length;j++){ const L=cs[j], p=toLayer(L,aspects[L0.id]||1,az,el);
    if(p&&p[0]>=0&&p[0]<=1&&p[1]>=0&&p[1]<=1) return L0.id; if(p&&(L.mode==='panorama'||L.mode==='band'&&L.size>=360)&&p[1]>=0&&p[1]<=1) return L0.id; } } return whole; }
/* the layer's edge as [az, el] points (for the outline on the diagram) */
function outline(L,aspect,n){ n=n||16; const pts=[], side=(a,b)=>{ for(let i=0;i<n;i++){ const t=i/n; pts.push(fromLayer(L,aspect,a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t)); } };
  side([0,0],[1,0]); side([1,0],[1,1]); side([1,1],[0,1]); side([0,1],[0,0]); return pts; }
/* 1.8.2 the true footprint of a layer on the flat (unwrapped) editor, every 4-Grid copy: {segs: polylines of [x, y]
   canvas points (split where the edge crosses the 360 seam), overTop: the layer covers straight up (it bends over the
   ceiling: the area above its edge, up to the top of the canvas, is the layer), bend: the bend weight 0..1} */
function footprint(L,aspect,n,W,H){ W=W||PW; H=H||PH; const segs=[]; let overTop=false;
  if(wholeDome(L)) return {segs:[[[EDGE,EDGE],[W-EDGE,EDGE],[W-EDGE,H-EDGE],[EDGE,H-EDGE],[EDGE,EDGE]]],overTop:true,bend:0,whole:true};
  gridCopies(L).forEach(C=>{ const pts=outline(C,aspect,n||24).map(q=>texelOf(q[0],Math.min(90,q[1]),W,H)); let cur=[];
    pts.concat([pts[0]]).forEach((q,i)=>{ if(i&&Math.abs(q[0]-cur[cur.length-1][0])>W/2){ if(cur.length>1) segs.push(cur); cur=[]; } cur.push(q); });
    if(cur.length>1) segs.push(cur); const z=toLayer(C,aspect,0,90); if(z&&z[0]>=0&&z[0]<=1&&z[1]>=0&&z[1]<=1) overTop=true; });
  return {segs:segs,overTop:overTop,bend:bendWeight(L,aspect)}; }
/* 1.8.2 "Look up": a round n x n view straight overhead (zenith in the middle, the horizon on the rim), as seen facing
   north with the head tipped back: south at the top, north at the bottom, east on the right (the same way up as a
   sticker or a drape at the zenith). lookupDir -> [az, el] of a canvas point, or null outside the rim. */
function lookupDir(x,y,n){ n=n||LOOK; const R=n/2, dx=x-R, dy=y-R, rho=Math.hypot(dx,dy)/R; if(rho>1) return null;
  return [rho<1e-12?0:wrapAz(Math.atan2(dx,dy)/RAD),90*(1-rho)]; }
function lookupOf(az,el,n){ n=n||LOOK; const R=n/2, rho=(90-Math.min(90,Math.max(0,el)))/90*R, a=az*RAD; return [R+rho*Math.sin(a),R+rho*Math.cos(a)]; }
/* 1.8.4 the resize handles (layer coordinates): 4 corners resize evenly, the left / right edges widen, the top / bottom edges stretch */
const CORNERS={nw:[0,0],ne:[1,0],sw:[0,1],se:[1,1]}, EDGES={n:[0.5,0],s:[0.5,1],w:[0,0.5],e:[1,0.5]};
const resizable=L=>!!L&&FILLS.indexOf(L.mode)<0;
function wholeHandles(L){ const t=L.rotation*RAD, on=p=>canvasDir(GRIP+p[0]*(PW-2*GRIP),GRIP+p[1]*(PH-2*GRIP)), out={resize:on([1,1]),rotate:canvasDir(PW/2+TURN_R*Math.sin(t),PH/2-TURN_R*Math.cos(t)),centre:canvasDir(PW/2,PH/2),corners:{},edges:{}};
  if(resizable(L)){ Object.keys(CORNERS).forEach(k=>out.corners[k]=on(CORNERS[k])); Object.keys(EDGES).forEach(k=>out.edges[k]=on(EDGES[k])); } return out; }
function handles(L,aspect){ if(wholeDome(L)) return wholeHandles(L); const out={resize:fromLayer(L,aspect,1,1),rotate:fromLayer(L,aspect,0.5,-0.18),centre:[L.az,L.el],corners:{},edges:{}};
  if(resizable(L)){ Object.keys(CORNERS).forEach(k=>out.corners[k]=fromLayer(L,aspect,CORNERS[k][0],CORNERS[k][1]));
    Object.keys(EDGES).forEach(k=>out.edges[k]=fromLayer(L,aspect,EDGES[k][0],EDGES[k][1])); }
  return out; }

/* ------------------------------------------------------------------------------------------ pure: compositing (= sky_pack.composite) */
function blendC(mode,b,s){ switch(mode){ case 'multiply': return b*s; case 'screen': return b+s-b*s; case 'add': return Math.min(1,b+s);
  case 'overlay': return b<0.5?2*b*s:1-2*(1-b)*(1-s); default: return s; } }
/* bilinear sample of a premultiplied RGBA picture P={w,h,data} at continuous (x, y); outside = see-through. wrapX: a band all the way round */
function sample(P,x,y,wrapX,out){ x-=0.5; y-=0.5; const x0=Math.floor(x), y0=Math.floor(y), fx=x-x0, fy=y-y0, W=P.w, H=P.h, d=P.data; out[0]=out[1]=out[2]=out[3]=0;
  for(let j=0;j<2;j++){ const yy=y0+j; if(yy<0||yy>=H) continue; const wy=j?fy:1-fy;
    for(let i=0;i<2;i++){ let xx=x0+i; if(wrapX) xx=((xx%W)+W)%W; else if(xx<0||xx>=W) continue; const w=wy*(i?fx:1-fx); if(!w) continue; const k=(yy*W+xx)*4;
      out[0]+=d[k]*w; out[1]+=d[k+1]*w; out[2]+=d[k+2]*w; out[3]+=d[k+3]*w; } } return out; }
function premultiply(data){ const out=new Float32Array(data.length); for(let k=0;k<data.length;k+=4){ const a=data[k+3]/255; out[k]=data[k]*a; out[k+1]=data[k+1]*a; out[k+2]=data[k+2]*a; out[k+3]=data[k+3]; } return out; }
/* the texture rows / columns one layer (copy) can touch: everything for a dome-facing layer */
function bounds(L,aspect,W,H){ if(domeFacing(L,aspect)) return {y0:0,y1:H-1,c0:0,c1:W-1};
  const r=radiusDeg(L,aspect), elHi=Math.min(90,L.el+r), elLo=Math.max(0,L.el-r); if(elHi<0||elLo>90) return null;
  const y0=Math.max(0,Math.floor(texelOf(0,elHi,W,H)[1]-1)), y1=Math.min(H-1,Math.ceil(texelOf(0,elLo,W,H)[1]+1));
  const span=L.mode==='sticker'?(elHi>=89?180:Math.min(180,r/Math.max(1e-3,Math.cos(elHi*RAD))+1)):Math.min(180,r+1);
  const cx=texelOf(L.az,0,W,H)[0], c0=span>=180?0:Math.floor(cx-span/360*W)-1, c1=span>=180?W-1:Math.min(Math.floor(cx-span/360*W)-1+W-1,Math.ceil(cx+span/360*W)+1);
  return {y0:y0,y1:y1,c0:c0,c1:c1}; }
/* base: {w,h,data} straight RGBA bytes (changed in place). pics: {id: {w,h,data: premultiplied Float32Array}}.
   A layer's 4-Grid copies are laid together first (later copies over earlier ones, = sky_pack.warp_layer), then blended once.
   Row by row, so the full-size texture below can be drawn a little at a time.
   1.8.8 far: {horizon: [r,g,b] | null, quick, kept} (sky_pack.composite's far; none = every layer as before): the Clouds effect is drawn
   from its tile (P.tile) as a layer of cloud overhead. kept: {id: {key, rows}}, clouds already drawn, for the small texture. */
function* compositeRows(base,layers,pics,far){ const W=base.w, H=base.h, D=base.data, s=[0,0,0,0], acc=new Float32Array(W*4), list=visibleLayers(layers), X=far?farMaths():null;
  for(let l=0;l<list.length;l++){ const L=list[l], P=pics&&pics[L.id]; if(!P||!P.w) continue;
    if(X&&X.isDeck(L)&&P.tile){ const rows=deckRows(X,L,P,W,H,far); for(let y=0;y<H;y++){ blendRow(D,W,y,rows(y,acc),L.blend,L.opacity,null); yield y; } continue; }
    const air=!!X&&X.isHazed(L), aspect=P.h/P.w*stretchOf(L); let Y0=H, Y1=-1;
    const copies=[]; gridCopies(L).forEach(C=>{ const b=bounds(C,aspect,W,H); if(!b) return; Y0=Math.min(Y0,b.y0); Y1=Math.max(Y1,b.y1);
      copies.push({C:C,b:b,K:prep(C,aspect),full:C.mode==='panorama'||C.mode==='band'&&C.size>=360-1e-6}); });
    const op=L.opacity, tn=L.tint?[parseInt(L.tint.slice(1,3),16)/255,parseInt(L.tint.slice(3,5),16)/255,parseInt(L.tint.slice(5,7),16)/255]:null;
    for(let y=Y0;y<=Y1;y++){ acc.fill(0);
      copies.forEach(q=>{ const b=q.b, full=q.full; if(y<b.y0||y>b.y1) return;
        for(let xu=b.c0;xu<=b.c1;xu++){ const x=((xu%W)+W)%W, dir=texelDir(x+0.5,y+0.5,W,H), p=toLayer(q.C,aspect,dir[0],dir[1],q.K); if(!p) continue;
          if(p[1]<-0.01||p[1]>1.01) continue; if(!full&&(p[0]<-0.01||p[0]>1.01)) continue;
          sample(P,p[0]*P.w,p[1]*P.h,full,s); if(s[3]<=0) continue; const k=x*4, keep=1-s[3]/255;
          acc[k]=s[0]+acc[k]*keep; acc[k+1]=s[1]+acc[k+1]*keep; acc[k+2]=s[2]+acc[k+2]*keep; acc[k+3]=s[3]+acc[k+3]*keep; } });
      if(air) airRow(X,acc,W,90*(1-y/Math.max(1,H-1)),far.horizon,L.blend,tn);
      blendRow(D,W,y,acc,L.blend,op,air?null:tn); yield y; } } }
/* one row of a layer (premultiplied RGBA) onto the base: W3C blend, then source-over */
function blendRow(D,W,y,acc,blend,op,tn){ const s=[0,0,0,0];
      for(let x=0;x<W;x++){ const k=(y*W+x)*4, q=x*4; s[3]=acc[q+3]; const as=s[3]/255*op; if(as<=0) continue; s[0]=acc[q]; s[1]=acc[q+1]; s[2]=acc[q+2];
        const ab=D[k+3]/255;
        if(tn){ s[0]*=tn[0]; s[1]*=tn[1]; s[2]*=tn[2]; }   // 1.8.2 tint (= sky_pack.tint_picture)
        const ao=as+ab*(1-as);
        for(let c=0;c<3;c++){ const Cs=s[c]/Math.max(1e-6,s[3]), Cb=D[k+c]/255, Cr=blend==='normal'?Cs:(1-ab)*Cs+ab*blendC(blend,Cb,Cs);
          D[k+c]=Math.max(0,Math.min(255,Math.round((as*Cr+ab*(1-as)*Cb)/ao*255))); }
        D[k+3]=Math.round(ao*255); } }
/* 1.8.8 the rows of a layer of cloud overhead; far.kept keeps them, so moving a logo does not draw the clouds again */
function deckRows(X,L,P,W,H,far){ const draw=()=>X.drawer(L,P.tile,{W:W,H:H,horizon:far.horizon,quick:far.quick}); if(!far.kept){ const d=draw(); return (y,acc)=>{ d.row(y,acc); return acc; }; }
  const key=JSON.stringify([P.url,L.src,L.tint,L.mode,L.blend,L.az,L.el,L.size,L.rotation,L.stretch,far.horizon,W,H]); let k=far.kept[L.id];
  if(!k||k.key!==key){ const d=draw(); k=far.kept[L.id]={key:key,rows:new Float32Array(W*H*4)}; for(let y=0;y<H;y++) d.row(y,k.rows.subarray(y*W*4,(y+1)*W*4)); }
  return y=>k.rows.subarray(y*W*4,(y+1)*W*4); }
/* 1.8.8 the air in front of a library cloud placed Flat (= sky_distance.add_haze), after its tint */
function airRow(X,acc,W,el,horizon,blend,tn){ const f=X.haze(el), hz=blend==='normal'?horizon:null, t=tn||[1,1,1];
  for(let q=0;q<W*4;q+=4){ const a=acc[q+3]; if(!a) continue; for(let c=0;c<3;c++) acc[q+c]=acc[q+c]*t[c]*(1-f)+(hz?hz[c]/255*a*f:0); if(!hz) acc[q+3]=a*(1-f); } }
function composite(base,layers,pics,far){ const it=compositeRows(base,layers,pics,far); while(!it.next().done); return base; }

/* ------------------------------------------------------------------------------------------ pure: 1.8.2 controls (HTML) */
const escH=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* the bend line under the Curve over the top switch: how far the band bends now */
function bendText(L,aspect){ const w=bendWeight(L,aspect); return w>0?T.bending+Math.round(w*100)+'%':T.bendSub; }
/* Fill whole dome (one click: Full panorama wrap / Overhead dome drape / Off), Curve over the top (a band), 4-Grid (a sticker / band) */
function domeControlsHTML(L,aspect){ if(!L) return ''; const fill=FILLS.indexOf(L.mode)>=0, whole=wholeDome(L);   // 1.8.8 clouds over the whole sky: neither does anything
  return `<div class="spk-fill" id="sky-pack-fill"><span>${T.fill}</span><div class="seg" role="radiogroup" aria-label="${T.fill}">${FILLS.map(m=>`<button type="button" role="radio" data-spk-fill="${m}" class="${L.mode===m?'on':''}" aria-checked="${L.mode===m}">${T[m]}</button>`).join('')}${fill?`<button type="button" data-spk-fill="off">${T.fillOff}</button>`:''}</div></div>
    ${L.mode==='band'&&!whole?`<label class="spk-check"><input type="checkbox" data-spk-bend${L.bend?' checked':''}> ${T.bend}</label><p class="sub" id="sky-pack-bend">${escH(L.bend?bendText(L,aspect):T.bendSub)}</p>`:''}
    ${fill||whole?'':`<label class="spk-check" title="${escH(T.grid4Sub)}"><input type="checkbox" data-spk-grid4${L.grid4?' checked':''}> ${T.grid4}</label>`}`; }
/* the line under Shape: what the layer's mode does (1.8.8: true for clouds, that cover the whole sky, too) */
const modeText=L=>wholeDome(L)?(L.mode==='band'?T.cloudsBand:T.cloudsPanorama):T[L.mode+'Sub'];
/* the Look up switch in the dome editor's canvas area (the flat editor stays; the round view shows under it) */
function lookHTML(on){ return `<div class="spk-view"><button type="button" class="btn sm${on?' on':''}" id="sky-pack-lookup-btn" aria-pressed="${!!on}" title="${escH(T.lookSub)}">${on?T.lookFlat:T.lookUp}</button></div>`+
  (on?`<canvas id="sky-pack-lookup" class="spk-lookup" width="${LOOK}" height="${LOOK}" role="img" aria-label="${escH(T.lookSub)}"></canvas><p class="sub" id="sky-pack-lookup-sub">${escH(T.lookSub)}</p>`:''); }
/* a layer after a Fill whole dome / Shape click (= what the page stores; cleanLayer keeps only what the mode uses) */
function withMode(L,mode){ if(mode==='off') mode='sticker'; if(MODES.indexOf(mode)<0||mode===L.mode) return L;
  const n=Object.assign({},L,{mode:mode}); if(mode==='sticker') n.size=Math.min(120,L.size); if(mode==='band'){ n.size=Math.min(360,L.size); if(!keepsUnused(L)) n.bend=true; }
  if(FILLS.indexOf(mode)>=0&&!keepsUnused(L)) delete n.grid4; return n; }

/* The Sky dome Brightness (25-200 %) as a canvas filter for the previews: '' at 100 %. The pack scales the dome's emissive
   light in step with it (sky_ring.colour_shader: emissiveMultiplier = 8 x glow), so the page does too: 200 % = x 2, 25 % = x 0.25
   (Audit S2; it was 0.5 + 0.5 x glow, half the slope). */
function glowFilter(pct){ const v=+pct; if(!isFinite(v)||Math.abs(v-100)<1e-9) return ''; const g=Math.min(200,Math.max(25,v))/100; return 'brightness('+g.toFixed(2)+')'; }
/* Audit S5: how many pixels wide a layer's picture has to be for a W x H texture (= sky_pack._warp / _warp_wide target) */
function needPx(L,aspect,W,H){ W=W||PW; H=H||PH; const p=proj(L,aspect), per=Math.max(W/360,H/90); let t;
  if(L.mode==='sticker') t=L.size*per/Math.max(0.26,Math.cos(Math.min(75,L.el)*RAD));
  else if(p[0]==='ae') t=Math.min(2*Math.max(p[3],p[4])*per,2*W); else t=2*p[3]*W/360;
  return Math.max(8,Math.ceil(t*1.25)); }
const pure={wholeDome,dragWhole,modeText,CORNERS,EDGES,resizable,widthTo,stretchTo,pickHandle,overlayAt,isTyping,stretchOf,setElementSizes,elementSize,cleanTint,fromCanvas,canvasOf,glowFilter,needPx,DOME_COLS,DOME_ROW_DEG,BLENDS,MODES,SHAPES,FILLS,BEND_START,BEND_FULL,AE_MAX,GRID4,LOOK,flag,bendWeight,proj,prep,gridCopies,domeFacing,bounds,footprint,lookupDir,lookupOf,bendText,domeControlsHTML,lookHTML,withMode,MAX_LAYERS,CELL,LIMITS,DEFAULT_LAYER,PW,PH,T,wrapAz,cleanSource,cleanLayer,cleanLayers,visibleLayers,newId,addLayer,removeLayer,duplicateLayer,moveLayer,
  exportLayers,scaleBy,dropDir,direction,angles,basis,extents,toLayer,fromLayer,radiusDeg,texelDir,texelOf,dragTo,resizeTo,rotateTo,hitTest,outline,handles,blendC,sample,premultiply,composite};
if(typeof module!=='undefined'&&module.exports){ module.exports=pure; return; }

/* ================================================================================================ page */
const doc=root.document; if(!doc) return;
const S={look:false,lookData:null,lookKey:'',dropAt:null,info:null,layers:[],sel:null,pics:{},base:{url:'',img:null,data:null},turn:0,glow:100,host:null,drag:null,err:'',busy:false,reads:null,reading:false,booted:false,syncing:false,synced:'',saveT:0,raf:0,tex:null,texKey:''};
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function bridge(){ return root.MM&&root.MM.bridge||null; }
async function call(n,a){ const b=bridge(); if(!b||typeof b[n]!=='function') return null;
  try{ const r=arguments.length<2?await b[n]():await b[n](a); return r==null?{ok:true}:r; }catch(e){ return {ok:false,message:e&&e.message}; } }
function badge(){ const B=root.MMBeta; return B&&B.badgeHtml?B.badgeHtml():'<span class="mm-beta">Beta</span>'; }
const fxList=()=>S.info&&Array.isArray(S.info.fx)?S.info.fx:[];
const fxOf=id=>fxList().find(f=>f.id===id)||null;
const selLayer=()=>S.layers.find(l=>l.id===S.sel)||null;
const aspectOf=id=>{ const p=S.pics[id], L=S.layers.find(l=>l.id===id); return (p&&p.w?p.h/p.w:1)*stretchOf(L); };   // 1.8.3: x the layer's stretch
const aspects=()=>{ const o={}; S.layers.forEach(l=>o[l.id]=aspectOf(l.id)); return o; };

/* pictures: an <img> per layer, read back as premultiplied pixels near the size the preview draws it */
function loadImg(url){ return new Promise(res=>{ if(!url){ res(null); return; } const im=new Image(); im.onload=()=>res(im); im.onerror=()=>res(null); im.src=url; }); }
function pixelsOf(im,longest){ const k=Math.min(1,longest/Math.max(im.naturalWidth,im.naturalHeight)), w=Math.max(1,Math.round(im.naturalWidth*k)), h=Math.max(1,Math.round(im.naturalHeight*k));
  const c=doc.createElement('canvas'); c.width=w; c.height=h; const g=c.getContext('2d'); g.imageSmoothingQuality='high'; g.drawImage(im,0,0,w,h);
  return {w:w,h:h,data:premultiply(g.getImageData(0,0,w,h).data)}; }
async function setPic(id,r){ if(!r||!r.url){ delete S.pics[id]; return; } const im=await loadImg(r.url); if(!im){ delete S.pics[id]; return; }
  const P=pixelsOf(im,512); S.pics[id]={url:r.url,img:im,w:P.w,h:P.h,data:P.data,name:r.name||'',width:r.width||im.naturalWidth,height:r.height||im.naturalHeight}; S.texKey='';
  const p=S.pics[id], X=farMaths(); if(r.tile&&X&&X.cloudTileOf){ const t=await loadImg(r.tile); if(t) try{ p.tile=X.cloudTileOf(t); }catch(e){} S.texKey=''; } }   // 1.8.8 the same clouds, for the layer overhead
async function setBase(url){ if(url===S.base.url) return; S.base={url:url||'',img:null,data:null}; S.texKey='';
  if(url){ const im=await loadImg(url); if(S.base.url!==url) return; S.base.img=im; S.texKey=''; } paintAll(); }   // 1.8.8: S.texKey again, a paint while it loaded kept the sky without it

/* Audit S5: 512 px is plenty for a small layer; one drawn wider than that (a panorama, a wide band) is read again at the size it needs */
function sharpen(L){ const p=S.pics[L.id]; if(!p||!p.img) return; const need=Math.min(p.img.naturalWidth,Math.ceil(needPx(L,aspectOf(L.id))/256)*256); if(p.w>=need) return;
  const P=pixelsOf(p.img,Math.min(2*PW,Math.round(need*Math.max(1,p.img.naturalHeight/p.img.naturalWidth)))); if(P.w>p.w){ p.w=P.w; p.h=P.h; p.data=P.data; } }
/* 1.8.8 what far clouds are drawn with: null when no layer needs it. The colour they fade into (= sky_dome.far_colour): the 360 picture's own
   lowest 5 degrees, with the Sky colours where it is see-through; no picture: the Horizon colour. g: the base picture, drawn. */
function farOf(g,quick){ const X=farMaths(); if(!X||!visibleLayers(S.layers).some(L=>X.isDeck(L)||X.isHazed(L))) return null; const ramp=skyRamp(); let hz=X.rgb(ramp[0][1]);
  if(S.base.img){ const n=Math.round(PH*5/90), d=g.getImageData(0,PH-n,PW,n).data, sum=[0,0,0]; let top=0;
    for(let y=0;y<n;y++){ const c=X.rampRgb(ramp,90*(1-(PH-n+y)/(PH-1))); for(let x=0;x<PW;x++){ const k=(y*PW+x)*4, a=d[k+3]/255; top=Math.max(top,d[k+3]); for(let i=0;i<3;i++) sum[i]+=d[k+i]*a+c[i]*(1-a); } }
    if(top>=8) hz=sum.map(v=>Math.round(v/(n*PW))); }
  return {horizon:hz,quick:quick,kept:quick?S.kept||(S.kept={}):null}; }
const farKey=()=>{ const X=farMaths(); return X&&visibleLayers(S.layers).some(L=>X.isDeck(L)||X.isHazed(L))?'|'+JSON.stringify(skyRamp())+S.layers.map(L=>S.pics[L.id]&&S.pics[L.id].tile?1:0).join(''):''; };
/* the preview texture: base (resized to the picture rows, as sky_dome.texture does) + layers */
function texture(){ const key=S.base.url+'|'+JSON.stringify(S.layers)+'|'+Object.keys(S.pics).join(',')+farKey(); if(key===S.texKey&&S.tex) return S.tex;
  const c=S.tex||doc.createElement('canvas'); c.width=PW; c.height=PH; const g=c.getContext('2d'); g.clearRect(0,0,PW,PH);
  if(S.base.img){ g.imageSmoothingQuality='high'; g.drawImage(S.base.img,0,0,PW,PH); }
  S.far=farOf(g,true);
  if(visibleLayers(S.layers).length){ visibleLayers(S.layers).forEach(sharpen); const img=g.getImageData(0,0,PW,PH); composite({w:PW,h:PH,data:img.data},S.layers,S.pics,S.far); g.putImageData(img,0,0); }
  S.tex=c; S.texKey=key; S.rev=(S.rev||0)+1; refine(); return c; }
/* 1.8.6 the same picture at the pack's own size (Jay, 1.8.5: "Sky PNGs lose a lot of sharpness even inside the live preview sim": the
   quarter-size texture was all the previews ever drew from). Started once nothing has changed for a moment, drawn in short turns so the
   page never waits for it, and dropped as soon as something changes. shown() is what every preview draws. */
const REFINE_WAIT=140, REFINE_TURN=10;
function refine(){ clearTimeout(S.hiT); S.hiT=0; if(!hasSky()) return; const rev=S.rev; let run=null;
  const step=()=>{ S.hiT=0; if(rev!==S.rev) return; if(S.drag){ S.hiT=setTimeout(step,REFINE_WAIT); return; }
    const end=Date.now()+REFINE_TURN; if(!run) run=hiRows(); let r; do r=run.next(); while(!r.done&&Date.now()<end);
    if(!r.done){ S.hiT=setTimeout(step,0); return; } if(!r.value) return; S.hi=r.value; S.hiRev=rev; schedule(); };
  S.hiT=setTimeout(step,REFINE_WAIT); }
function* hiRows(){ const W=PW*HI, H=PH*HI, c=doc.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d'); if(!g) return null;
  if(S.base.img){ g.imageSmoothingQuality='high'; g.drawImage(S.base.img,0,0,W,H); yield 0; }
  const list=visibleLayers(S.layers).filter(L=>S.pics[L.id]&&S.pics[L.id].img); if(!list.length) return c;
  const img=g.getImageData(0,0,W,H), base={w:W,h:H,data:img.data}, far=S.far?{horizon:S.far.horizon,quick:false}:null; yield 0;
  for(const L of list){ const im=S.pics[L.id].img, P=pixelsOf(im,Math.ceil(needPx(L,aspectOf(L.id),W,H)*Math.max(1,im.naturalHeight/im.naturalWidth))); yield 0;   // read for this pass, not kept
    P.tile=S.pics[L.id].tile; yield* compositeRows(base,[L],{[L.id]:P},far); }
  g.putImageData(img,0,0); return c; }
const shown=()=>{ const low=texture(); return S.hi&&S.hiRev===S.rev?S.hi:low; };
const hasSky=()=>!!(S.base.img||visibleLayers(S.layers).some(l=>S.pics[l.id]));

/* ---- the diagram */
/* 1.8.4 the Sky colours behind the canvas, as the pack bakes them (sky-dome.js backdrop: the three Sky colours; else
   scene-themes.js designBackdrop; else the plain night of before): [[el, colour], ...] horizon first */
function skyRamp(){ const ST=root.MMSceneThemes, B=root.MMSkyBeta, SD=root.MMSkyDome;
  try{ const r=SD&&SD.backdrop?SD.backdrop():ST&&ST.designBackdrop?ST.designBackdrop():null; if(Array.isArray(r)&&r.length) return r; }catch(e){}
  try{ const g=B&&B.gradient?B.gradient():null; if(g&&root.MMSkyGradient) return root.MMSkyGradient.backdrop(g); }catch(e){}
  return [[0,'#26344f'],[90,'#0a1030']]; }
function drawDiagram(){ const cv=S.host&&S.host.querySelector('#sky-pack-diagram'); if(!cv) return; const css=cv.clientWidth||PW, wide=Math.min(PW*HI,Math.max(1,Math.round(css*(root.devicePixelRatio||1)))), high=Math.max(1,Math.round(wide*PH/PW));
  if(cv.width!==wide||cv.height!==high){ cv.width=wide; cv.height=high; }   // 1.8.6: the screen's own pixels (it was 1024 wide and scaled by the page)
  const g=cv.getContext('2d'), k=PW/Math.max(1,css);
  g.setTransform(wide/PW,0,0,high/PH,0,0); g.clearRect(0,0,PW,PH); g.imageSmoothingQuality='high';
  const sky=g.createLinearGradient(0,0,0,PH), ramp=skyRamp(); ramp.forEach(r=>sky.addColorStop(Math.min(1,Math.max(0,texelOf(0,r[0],PW,PH)[1]/PH)),r[1])); g.fillStyle=sky; g.fillRect(0,0,PW,PH);
  if(!S.base.img){ g.fillStyle='rgba(255,255,255,.035)'; for(let x=0;x<PW;x+=32) for(let y=(x/32)%2?16:0;y<PH;y+=32) g.fillRect(x,y,16,16); }
  g.drawImage(shown(),0,0,PW,PH);
  // grid: 30 and 60 degrees up, the compass (world directions: the dome's Turn moves the picture round)
  g.strokeStyle='rgba(255,255,255,.16)'; g.lineWidth=k; g.setLineDash([4*k,4*k]);
  [30,60].forEach(e=>{ const y=texelOf(0,e,PW,PH)[1]; g.beginPath(); g.moveTo(0,y); g.lineTo(PW,y); g.stroke(); });
  g.setLineDash([]); g.font=(10*k).toFixed(1)+'px sans-serif'; g.fillStyle='rgba(255,255,255,.65)'; g.textAlign='center';
  [['N',0],['E',90],['S',180],['W',-90]].forEach(c=>{ const x=texelOf(c[1]-S.turn,0,PW,PH)[0]; g.fillText(c[0],x,PH-4*k); g.fillRect(x-k/2,PH-18*k,k,5*k); });
  g.textAlign='left'; g.fillText('Up',4*k,12*k); g.fillText('30°',4*k,texelOf(0,30,PW,PH)[1]-3*k); g.fillText('60°',4*k,texelOf(0,60,PW,PH)[1]-3*k);
  // outlines
  // 1.8.2: the true footprint (curved / widened as a layer bends over the top; every 4-Grid copy)
  S.layers.forEach(L=>{ if(!S.pics[L.id]) return; const on=L.id===S.sel, F=footprint(L,aspectOf(L.id),24,PW,PH);
    g.strokeStyle=on?'#f97316':(L.visible?'rgba(255,255,255,.45)':'rgba(255,255,255,.18)'); g.lineWidth=(on?2:1)*k; g.setLineDash(L.visible?[]:[3*k,3*k]);
    g.beginPath(); F.segs.forEach(seg=>{ seg.forEach((p,i)=>{ if(i===0) g.moveTo(p[0],p[1]); else g.lineTo(p[0],p[1]); }); }); g.stroke(); g.setLineDash([]);
    if(on&&F.overTop&&!F.whole){ g.fillStyle='rgba(249,115,22,.16)'; g.fillRect(0,0,PW,4*k); g.fillStyle='#f97316'; g.textAlign='right'; g.fillText(T.overTop+(F.bend>0?' · '+Math.round(F.bend*100)+'%':''),PW-4*k,14*k); g.textAlign='left'; } });
  const L=selLayer(); if(L&&S.pics[L.id]){ const H=handles(L,aspectOf(L.id)), o=texelOf(H.rotate[0],H.rotate[1],PW,PH), c=texelOf(H.centre[0],H.centre[1],PW,PH);
    g.fillStyle='#f97316'; g.strokeStyle='#fff'; g.lineWidth=k;
    if(L.mode!=='panorama'){ if(Math.abs(o[0]-c[0])<PW/2){ g.beginPath(); g.moveTo(c[0],c[1]); g.lineTo(o[0],o[1]); g.strokeStyle='rgba(249,115,22,.7)'; g.stroke(); g.strokeStyle='#fff'; }
      g.beginPath(); g.arc(o[0],o[1],5.5*k,0,6.283); g.fill(); g.stroke(); }
    // 1.8.4: 4 corner handles (resize) and 4 edge handles (widen / stretch)
    Object.keys(H.corners).forEach(n=>{ const r=texelOf(H.corners[n][0],H.corners[n][1],PW,PH); g.fillRect(r[0]-5*k,r[1]-5*k,10*k,10*k); g.strokeRect(r[0]-5*k,r[1]-5*k,10*k,10*k); });
    Object.keys(H.edges).forEach(n=>{ const r=texelOf(H.edges[n][0],H.edges[n][1],PW,PH), wv=n==='w'||n==='e'; g.fillRect(r[0]-(wv?3:6)*k,r[1]-(wv?6:3)*k,(wv?6:12)*k,(wv?12:6)*k); g.strokeRect(r[0]-(wv?3:6)*k,r[1]-(wv?6:3)*k,(wv?6:12)*k,(wv?12:6)*k); }); }
  overlay();
  if(S.dropAt){ const c=texelOf(S.dropAt[0],S.dropAt[1],PW,PH); g.strokeStyle='#f97316'; g.lineWidth=2*k; g.setLineDash([5*k,4*k]);
    g.beginPath(); g.arc(c[0],c[1],14*k,0,6.283); g.stroke(); g.setLineDash([]); g.beginPath(); g.moveTo(c[0]-22*k,c[1]); g.lineTo(c[0]+22*k,c[1]); g.moveTo(c[0],c[1]-22*k); g.lineTo(c[0],c[1]+22*k); g.stroke();
    g.fillStyle='#f97316'; g.textAlign='left'; g.fillText(Math.round(S.dropAt[0])+'°, '+Math.round(S.dropAt[1])+'° up',c[0]+18*k,c[1]-8*k); }
  cv.dataset.layers=String(S.layers.length); cv.dataset.sel=S.sel||''; cv.dataset.drop=S.dropAt?S.dropAt.join(','):''; drawLookup(); }
/* 1.8.4 the Remove button on the canvas, over the selected layer's top-right corner */
function overlay(){ const b=S.host&&S.host.querySelector('#sky-pack-ov-del'); if(!b) return; const L=selLayer();
  if(!L||!S.pics[L.id]){ b.hidden=true; return; } const q=overlayAt(L,aspectOf(L.id),PW,PH); b.hidden=false; b.style.left=(q[0]*100).toFixed(2)+'%'; b.style.top=(q[1]*100).toFixed(2)+'%'; b.dataset.id=L.id; if(b.classList) b.classList.toggle('below',q[1]<0.2); }
/* 1.8.4 one remove for the list's ✕, the canvas Remove button and Delete / Backspace */
function removeById(id){ if(!id||indexOf(S.layers,id)<0) return false; S.layers=removeLayer(S.layers,id); delete S.pics[id]; if(S.sel===id) S.sel=null; if(S.drag&&S.drag.id===id) S.drag=null; changed(true); return true; }
/* 1.8.2 Look up: the composited dome texture seen straight overhead (lookupDir), with the layers' edges on it */
function drawLookup(){ const cv=S.look&&S.host&&S.host.querySelector('#sky-pack-lookup'); if(!cv) return; const n=LOOK, g=cv.getContext('2d'), src=shown(), TW=src.width, TH=src.height, key=S.rev+'|'+TW, ramp=skyRamp(), ST=root.MMSceneThemes;
  if(S.lookKey!==key||!S.lookData){ S.lookData=src.getContext('2d').getImageData(0,0,TW,TH).data; S.lookKey=key; }
  const T0=S.lookData, out=g.createImageData(n,n), O=out.data;
  for(let y=0;y<n;y++) for(let x=0;x<n;x++){ const d=lookupDir(x+0.5,y+0.5,n), k=(y*n+x)*4; if(!d){ O[k+3]=0; continue; }
    const t=texelOf(d[0]-S.turn,d[1],TW,TH), tx=Math.min(TW-1,Math.max(0,Math.floor(t[0])))%TW, ty=Math.min(TH-1,Math.max(0,Math.floor(t[1]))), j=(ty*TW+tx)*4, a=T0[j+3]/255, f=d[1]/90;
    const bg=ST&&ST.skyAt?ST.skyAt(ramp,d[1]):[10+16*(1-f),16+20*(1-f),48+31*(1-f)];   // 1.8.6: the Sky colours behind the picture, as everywhere
    for(let c=0;c<3;c++) O[k+c]=Math.round(T0[j+c]*a+bg[c]*(1-a)); O[k+3]=255; }
  g.putImageData(out,0,0); const gf=glowFilter(S.glow); cv.style.filter=gf||'';
  g.lineWidth=1; S.layers.forEach(L=>{ if(!S.pics[L.id]) return; const on=L.id===S.sel; g.strokeStyle=on?'#f97316':'rgba(255,255,255,.5)'; g.lineWidth=on?2:1;
    if(wholeDome(L)){ g.beginPath(); g.arc(n/2,n/2,n/2-1,0,6.283); g.stroke(); return; }   // 1.8.8 all of it: the rim is the horizon
    gridCopies(L).forEach(C=>{ const pts=outline(C,aspectOf(L.id),24).map(q=>lookupOf(q[0]+S.turn,q[1],n)); g.beginPath(); pts.forEach((p,i)=>{ if(i) g.lineTo(p[0],p[1]); else g.moveTo(p[0],p[1]); }); g.closePath(); g.stroke(); }); });
  g.fillStyle='rgba(255,255,255,.8)'; g.font='bold 11px sans-serif'; g.textAlign='center'; g.textBaseline='middle';
  [['N',0],['E',90],['S',180],['W',-90]].forEach(c=>{ const p=lookupOf(c[1],7,n); g.fillText(c[0],p[0],p[1]); });
  cv.dataset.turn=String(S.turn); cv.dataset.layers=String(S.layers.length); }
function paintAll(){ drawDiagram(); const ST=root.MMSceneThemes; if(ST&&ST.is360&&ST.is360()&&ST.redraw360) ST.redraw360();
  const SB=root.MMSkyBeta, SR=root.MMSkyReal, cv=doc.getElementById('sky-beta-view'); if(cv&&SR&&SB&&SB.state) SR.paint(cv,SB.state()); }
function schedule(){ if(S.raf) return; const f=()=>{ S.raf=0; paintAll(); }; S.raf=root.requestAnimationFrame?root.requestAnimationFrame(f):setTimeout(f,16); }

/* ---- the 360 game view: the dome texture on the dome, as the game shows it (scene-themes.js draw360 calls this) */
let layer360=null, round360=null, roundKey='';
/* the texture with its first columns again on the right, so a face over the back seam reads on across it (the game's texture wraps).
   1.8.6: with the Sky dome live the Sky colours are under it, as the pack bakes them: the faces overlap a little, and see-through parts
   drawn twice there showed as a grid of thin lines. */
function wrapped(src,pad){ const W=src.width, H=src.height, SD=root.MMSkyDome, ramp=SD&&SD.isLive&&SD.isLive()?skyRamp():null, key=S.rev+'|'+W+'|'+JSON.stringify(ramp); if(round360&&roundKey===key) return round360; const c=round360||doc.createElement('canvas'); c.width=W+pad; c.height=H; const g=c.getContext('2d');
  g.clearRect(0,0,W+pad,H); if(ramp){ const sky=g.createLinearGradient(0,0,0,H); ramp.forEach(r=>sky.addColorStop(Math.min(1,Math.max(0,texelOf(0,r[0],W,H)[1]/H)),r[1])); g.fillStyle=sky; g.fillRect(0,0,W+pad,H); }
  g.drawImage(src,0,0); g.drawImage(src,0,0,pad,H,W,0,pad,H); round360=c; roundKey=key; return c; }
/* how many degrees either side of the middle the stage shows, down to the horizon (all the way round once straight up is in view); a camera with
   no lens (f) says it itself (hfov) */
function reachOf(C){ if(!C.f) return C.hfov; const ty=C.H/2/C.f, c=Math.cos(C.pitch*RAD), s=Math.sin(C.pitch*RAD), fwd=Math.min(c-s*ty,c+s*ty); return fwd<=0.05?180:Math.min(180,Math.atan(C.W/2/C.f/fwd)/RAD); }
function paint360(g,C,hy,look,project){ if(!hasSky()||typeof project!=='function') return false; const DA=360/DOME_COLS, DE=DOME_ROW_DEG, tex=shown(), TW=tex.width, TH=tex.height, sw=DA/360*TW, over=1.04, src=wrapped(tex,Math.ceil(sw*over)+1), W=C.W, H=C.H;
  if(!layer360) layer360=doc.createElement('canvas'); if(layer360.width!==W||layer360.height!==H){ layer360.width=W; layer360.height=H; }
  const Lg=layer360.getContext('2d'); Lg.setTransform(1,0,0,1,0,0); Lg.clearRect(0,0,W,H); Lg.imageSmoothingQuality='high';
  const reach=reachOf(C), a0=Math.floor((C.yaw-reach)/DA)*DA, cols=Math.min(DOME_COLS,Math.ceil((C.yaw+reach-a0)/DA)); let n=0;
  for(let i=0;i<cols;i++) for(let el=0;el<90;el+=DE){ const az=a0+i*DA; const p00=project(C,az,el), p10=project(C,az+DA,el), p01=project(C,az,el+DE); if(!p00||!p10||!p01) continue;
    const xs=[p00[0],p10[0],p01[0],p10[0]+p01[0]-p00[0]], ys=[p00[1],p10[1],p01[1],p10[1]+p01[1]-p00[1]];
    if(Math.max(...xs)<0||Math.min(...xs)>W||Math.max(...ys)<0||Math.min(...ys)>hy) continue;
    const t0=texelOf(az-S.turn,el+DE,TW,TH), t1=texelOf(az-S.turn,el,TW,TH), sx=((t0[0]%TW)+TW)%TW, sy=Math.max(0,t0[1]-0.5), sh=Math.max(1,t1[1]-t0[1]);
    // each face goes a little over the next one so no gap shows, with the picture that belongs there (it was the face stretched by 2 %: lines jogged)
    Lg.setTransform(p10[0]-p00[0],p10[1]-p00[1],p00[0]-p01[0],p00[1]-p01[1],p01[0],p01[1]); const high=Math.min(sh*over,TH-sy);
    Lg.drawImage(src,sx,sy,sw*over,high,0,0,over,high/sh); n++; }
  Lg.setTransform(1,0,0,1,0,0); Lg.clearRect(0,hy,W,H-hy);
  g.save(); g.globalCompositeOperation='source-over'; const gf=glowFilter(S.glow); if(gf) g.filter=gf; g.drawImage(layer360,0,0); g.restore(); return n>0; }
function paintFlat(g,w,h,hy){ if(!hasSky()||!w||!hy) return false; const src=shown(), TW=src.width, TH=src.height;
  const shift=(((-S.turn)%360)+360)%360/360*w;
  g.save(); g.globalCompositeOperation='source-over'; const gf=glowFilter(S.glow); if(gf) g.filter=gf;
  g.imageSmoothingQuality='high'; g.drawImage(src,0,0,TW,TH,shift,0,w,hy);
  if(shift>0) g.drawImage(src,0,0,TW,TH,shift-w,0,w,hy);
  g.restore(); return true; }

/* ---- the section */
function rangeHTML(key,label,value,min,max,step,unit){ return `<label class="range"><span>${esc(label)}</span><input type="number" class="spk-num" data-spk-num="${key}" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${esc(label)}"><input type="range" data-spk="${key}" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${esc(label)}">${unit?`<b>${esc(unit)}</b>`:''}</label>`; }
function rowHTML(L,i){ const on=L.id===S.sel, miss=!S.pics[L.id];
  return `<li class="spk-row${on?' on':''}${miss?' miss':''}" data-spk-id="${esc(L.id)}" role="option" aria-selected="${on}">
    <input type="checkbox" data-spk-vis ${L.visible?'checked':''} aria-label="${T.show} ${esc(L.name)}">
    <button type="button" class="spk-pick" data-spk-sel>${esc(L.name)}</button>
    <span class="spk-tools"><button type="button" class="spk-ic" data-spk-act="up" ${i===S.layers.length-1?'disabled':''} title="${T.up}" aria-label="${T.up}">▲</button><button type="button" class="spk-ic" data-spk-act="down" ${i===0?'disabled':''} title="${T.down}" aria-label="${T.down}">▼</button><button type="button" class="spk-ic" data-spk-act="dup" ${S.layers.length>=MAX_LAYERS?'disabled':''} title="${T.dup}" aria-label="${T.dup}">⧉</button><button type="button" class="spk-ic" data-spk-act="del" title="${T.del}" aria-label="${T.del}">✕</button></span></li>`; }
function selHTML(){ const L=selLayer(); if(!L) return ''; const sz=L.mode==='sticker'?LIMITS.stickerSize:LIMITS.size, fx=L.src.fx?fxOf(L.src.fx):null, fill=FILLS.indexOf(L.mode)>=0;
  return `<div class="spk-sel" id="sky-pack-sel">
    <label class="spk-name">${T.name} <input type="text" data-spk-name value="${esc(L.name)}" maxlength="40" spellcheck="false"></label>
    <div class="seg spk-mode" role="radiogroup" aria-label="${T.shape}">${SHAPES.map(m=>`<button type="button" role="radio" data-spk-mode="${m}" class="${L.mode===m?'on':''}" aria-checked="${L.mode===m}">${T[m]}</button>`).join('')}</div>
    <p class="sub">${esc(modeText(L))}</p>
    ${domeControlsHTML(L,aspectOf(L.id))}
    ${fill?'':rangeHTML('size',T.across,L.size,sz[0],sz[1],0.5,'°')}
    ${rangeHTML('stretch',T.stretch,Math.round(stretchOf(L)*100),25,400,1,'%')}
    ${rangeHTML('az',fill?T.spin:T.round,L.az,-180,180,0.5,'°')}
    ${fill?'':rangeHTML('el',T.high,L.el,0,90,0.5,'°')}
    ${L.mode==='panorama'?'':rangeHTML('rotation',T.turn,L.rotation,-180,180,1,'°')}
    ${L.src.element&&!fill?rangeHTML('scale',T.scale,Math.round((L.scale||1)*100),5,Math.round(sz[1]/elementSize(L.src.element)*100),1,'%'):''}
    ${rangeHTML('opacity',T.opacity,Math.round(L.opacity*100),0,100,1,'%')}
    ${fx?'':`<div class="spk-fx spk-tint"><label>${T.tint} <input type="color" data-spk-tint value="${esc(L.tint||'#ffffff')}" aria-label="${T.tint}"></label><input type="text" class="spk-hex" data-spk-tinthex value="${esc((L.tint||'#ffffff').toUpperCase())}" maxlength="7" spellcheck="false" aria-label="${T.tint} hex"><button type="button" class="link" data-spk-untint${L.tint?'':' hidden'}>${T.noTint}</button></div>`}
    <label class="spk-blend">${T.blend} <select data-spk-blend>${BLENDS.map(b=>`<option value="${b}"${L.blend===b?' selected':''}>${T.blends[b]}</option>`).join('')}</select></label>
    ${fx?`<div class="spk-fx"><label>${T.colour} <input type="color" data-spk-colour value="${esc(L.src.colour||fx.colour)}"></label><button type="button" class="btn sm" data-spk-reroll>${T.reroll}</button></div><p class="sub">${esc(fx.note)}</p>`:''}
  </div>`; }
const help=(id,h)=>root.MMUiPreview&&root.MMUiPreview.on()?root.MMUiPreview.help(id,h):h;      // UI preview: the long lines are one tap away
const long=()=>root.MMUiPreview&&root.MMUiPreview.on();
function sectionHTML(){ const list=S.layers.slice().reverse().map((L)=>rowHTML(L,S.layers.indexOf(L))).join(''), full=S.layers.length>=MAX_LAYERS, U=(S.info&&S.info.unsupported)||[];
  return `<div class="spk" id="sky-pack">
    <div class="hd2"><b>${T.title} ${badge()}</b></div>
    ${long()?help('sky-pack',[T.blurb,T.libSub,T.diagram,T.rec].concat(fxList().length?[T.still]:[]).map(x=>`<p class="sub">${esc(x)}</p>`).join('')):`<p class="sub">${esc(T.blurb)}</p>`}
    <div class="spk-lib-row"><button type="button" class="btn sm primary" id="sky-pack-lib"${full?' disabled':''} aria-haspopup="dialog">${T.library}</button>${long()?'':`<span class="sub">${esc(T.libSub)}</span>`}</div>
    <div class="spk-stage" id="sky-pack-stage"><canvas id="sky-pack-diagram" class="spk-diagram" width="${PW}" height="${PH}" tabindex="0" role="img" aria-label="${esc(T.diagram)}"></canvas><button type="button" class="spk-ov-del" id="sky-pack-ov-del" hidden title="${esc(T.ovDelLabel)}" aria-label="${esc(T.ovDelLabel)}">✕ ${T.ovDel}</button></div>
    ${long()?'':`<p class="sub">${esc(T.diagram)}</p>`}
    ${lookHTML(S.look)}
    ${!S.base.url&&visibleLayers(S.layers).length?`<p class="sub" id="sky-pack-only">${esc(root.MMSkyDome&&root.MMSkyDome.backdrop&&root.MMSkyGradient?T.onlyLayersColours:T.onlyLayers)}</p>`:''}
    ${long()?'':`<p class="sub" id="sky-pack-rec">${esc(T.rec)}</p>`}
    <div class="spk-add"><button type="button" class="btn sm" id="sky-pack-addpic"${full||S.busy?' disabled':''}>${T.addPics}</button>
      <label class="spk-addfx"><span class="sr">${T.addFx}</span><select id="sky-pack-addfx"${full||!fxList().length?' disabled':''} aria-label="${T.addFx}"><option value="">${T.addFx}…</option>${fxList().map(f=>`<option value="${esc(f.id)}">${esc(f.label)}</option>`).join('')}</select></label></div>
    ${S.err?`<div class="spk-err" role="alert"><p class="sub warn" id="sky-pack-err">${esc(S.err)}</p><button type="button" class="link" id="sky-pack-copy">Copy</button></div>`:''}
    ${S.layers.length?`<ul class="spk-list" id="sky-pack-list" role="listbox" aria-label="Layers, top first">${list}</ul>`:`<p class="sub" id="sky-pack-none">${esc(S.reading?T.reading:T.none)}</p>`}
    ${selHTML()}
    ${fxList().length&&!long()?`<p class="sub">${esc(T.still)}</p>`:''}
    ${U.length?`<details class="spk-na" id="sky-pack-na"><summary>${T.notAvail}</summary>${U.map(u=>`<p class="sub" data-na="${esc(u.id)}"><b>${esc(u.label)}:</b> not available. ${esc(u.why)}</p>`).join('')}</details>`:''}
  </div>`; }
/* the diagram canvas is kept across paints, so a drag (pointer capture) and keyboard focus survive a selection change */
function render(){ if(!S.host) return; const card=S.host.closest&&S.host.closest('#sky-dome'); if(card) card.inert=S.reading;
  const old=S.host.querySelector('#sky-pack-diagram'), strip=S.host.querySelector('#sky-elements'); S.host.innerHTML=sectionHTML();
  const neu=S.host.querySelector('#sky-pack-diagram'); if(old&&neu) neu.replaceWith(old);
  const slot=S.host.querySelector('#sky-elements-slot'), E=root.MMSkyElements; if(slot&&E&&E.mount) E.mount(slot,{full:S.layers.length>=MAX_LAYERS,old:strip}); drawDiagram(); }
/* the number boxes follow a drag without redrawing the section (focus and the drag stay) */
function syncInputs(){ const L=selLayer(), el=S.host&&S.host.querySelector('#sky-pack-sel'); if(!L||!el) return;
  const v={size:L.size,az:L.az,el:L.el,rotation:L.rotation,opacity:Math.round(L.opacity*100),stretch:Math.round(stretchOf(L)*100)}; if(L.src.element) v.scale=Math.round((L.scale||1)*100);
  Object.keys(v).forEach(k=>{ el.querySelectorAll(`[data-spk="${k}"],[data-spk-num="${k}"]`).forEach(i=>{ if(doc.activeElement!==i) i.value=String(round(v[k],2)); }); });
  const b=el.querySelector('#sky-pack-bend'); if(b) b.textContent=L.bend?bendText(L,aspectOf(L.id)):T.bendSub; }
function changed(rerender){ S.err=''; if(rerender) render(); else { syncInputs(); schedule(); } notifyDome(); queueSave(); }
function setLayer(L){ const i=indexOf(S.layers,L.id); if(i<0) return; S.layers[i]=cleanLayer(L,i)||S.layers[i]; }

/* ---- the project, kept by the host */
function project(){ const D=root.MMSkyDome&&root.MMSkyDome.state?root.MMSkyDome.state():{}; const pic=D.pic||null;
  const dome={png:pic&&pic.path||'',turn:+D.turn||0,glow:(+D.glow||100)/100,name:D.name||'my-dome',size:'standard'};
  if(D.detail==='8k') dome.detail='8k';   // 1.8.7 Sky detail 8K (Beta), kept with the design (Standard: the project of before)
  const out={kind:'modmaker-sky-pack',version:1,dome:dome,layers:exportLayers(S.layers)};
  const B=root.MMSkyBeta, g=B&&B.gradient?B.gradient():null; if(g) out.gradient=g;   // 1.8.2 Sky Gradient kept with the project
  return out; }
function queueSave(){ clearTimeout(S.saveT); S.saveT=setTimeout(()=>{ S.saveT=0; S.synced=layersKey(S.layers); call('saveSkyPack',project()).then(r=>{ if(r&&r.kept) S.mark=r.kept; notKept(r); }); },600); }   // kept: the host's mark of the project we show
function say(text){ const M=root.MM; if(M&&M.toast) M.toast(String(text),'err',8000); }
/* 1.9.1: a full drive. Said once, not at every change */
function notKept(r){ const bad=!!(r&&r.ok===false), M=root.MM; if(bad&&!S.unkept&&M&&M.toast) M.toast(String(r.message||T.readFail),'err',6000); S.unkept=bad; }
/* the layers as the host keeps them (what was last loaded or saved), to tell a newer kept project from our own */
const layersKey=ls=>JSON.stringify(exportLayers(ls||[]));
function notifyDome(){ const D=root.MMSkyDome; if(D&&D.layersChanged) D.layersChanged(); }

/* 1.8.3: one picked / dropped picture as a new layer (r = what pickSkyFile('layer') / addSkyLayerData answer). A wide
   panorama (2:1 or wider, 2048 px+) starts as a Full panorama wrap; anything else as a flat picture. at: [az, el] or none. */
async function addPicLayer(r,at){ if(!r||r.ok===false||!r.path) return false; if(S.layers.length>=MAX_LAYERS) throw new Error(T.full);
  const w=+r.width||0, h=+r.height||0, pano=w>=2048&&h>0&&w/h>=1.9;
  const n=S.layers.filter(l=>l.src&&l.src.png).length, extra={name:String(r.name||'Picture').replace(/\.[a-z0-9]+$/i,'').slice(0,40)};
  if(pano) extra.mode='panorama'; else if(Array.isArray(at)){ extra.az=at[0]; extra.el=at[1]; } else extra.az=wrapAz(n*30);   // side by side, not on top of each other
  S.layers=addLayer(S.layers,{png:r.path},extra); const L=S.layers[S.layers.length-1]; S.sel=L.id; await setPic(L.id,r); return true; }
async function addResults(list,at){ await ready(); let added=0; const errs=[];
  for(const r of list){ if(!r||r.cancelled) continue; if(r.ok===false){ errs.push(String(r.message||T.readFail)); continue; }
    try{ if(await addPicLayer(r,added?null:at)) added++; }catch(e){ errs.push(e.message); break; } }
  if(added) changed(true);
  S.err=errs.length?errs.slice(0,3).join(' '):''; if(errs.length||!added) render();
  return {added,errs}; }
async function addPicture(){ if(S.layers.length>=MAX_LAYERS){ S.err=T.full; render(); return; }
  const r=await call('pickSkyFile','layers'); if(!r||r.cancelled) return;   // 1.8.3: several at once (an older host answers one)
  if(r.ok===false&&!r.files){ S.err=String(r.message||T.readFail); render(); return; }
  await addResults(Array.isArray(r.files)?r.files:[r]); }
/* 1.8.3: files from Windows Explorer (a drop, or the Texture Library's Your PNG): the page reads each one, the host keeps it */
function readFile(f){ return new Promise(res=>{ try{ const rd=new FileReader(); rd.onload=()=>res(String(rd.result||'')); rd.onerror=()=>res(''); rd.readAsDataURL(f); }catch(e){ res(''); } }); }
async function addFiles(files,at){ files=Array.prototype.slice.call(files||[]).filter(Boolean); if(!files.length) return {added:0,errs:[]};
  const room=MAX_LAYERS-S.layers.length; if(room<=0){ S.err=T.full; render(); return {added:0,errs:[T.full]}; }
  const out=[];
  for(const f of files.slice(0,room)){ const nm=String(f.name||'picture.png');
    if(!/\.(png|jpe?g)$/i.test(nm)&&!/^image\/(png|jpeg)$/.test(String(f.type||''))){ out.push({ok:false,message:nm+" isn't a PNG picture. Save it as PNG and drop it again."}); continue; }
    const data=await readFile(f); if(!data){ out.push({ok:false,message:"Couldn't read "+nm+'.'}); continue; }
    const r=await call('addSkyLayerData',{name:nm,dataUrl:data}); out.push(r||{ok:false,message:'Adding pictures needs the ModMaker app.'}); }
  if(files.length>room) out.push({ok:false,message:T.full});
  return addResults(out,at); }
async function addEffect(id){ await ready(); const fx=fxOf(id); if(!fx) return; if(S.layers.length>=MAX_LAYERS){ S.err=T.full; render(); return; }
  const seed=1+Math.floor(Math.random()*9999), r=await call('skyPackFx',{fx:id,seed:seed,colour:fx.colour}); if(!r||r.ok===false){ S.err=String(r&&r.message||T.readFail); render(); return; }
  S.layers=addLayer(S.layers,r.src||{fx:id,seed:seed,colour:fx.colour},{},fx); const L=S.layers[S.layers.length-1]; S.sel=L.id; await setPic(L.id,r); changed(true); }
/* 1.8.2 Sky Elements: a built-in element as a new layer, at its own place or where it was dropped ([az, el]) */
async function elementPic(id){ const r=await call('skyElementPicture',id); if(r&&r.ok!==false&&r.url) return r;
  const E=root.MMSkyElements, row=E&&E.byId?E.byId(id):null; return row?{ok:true,url:E.fileUrl(row),width:row.width,height:row.height,name:row.name}:null; }
async function addElement(id,at){ await ready(); const E=root.MMSkyElements, row=E&&E.byId?E.byId(id):null; if(!row) return null;
  if(S.layers.length>=MAX_LAYERS){ S.err=T.full; render(); return null; }
  try{ S.layers=addLayer(S.layers,{element:row.id},E.layerExtra(row,at,S.layers)); }catch(e){ S.err=e.message; render(); return null; }
  const L=S.layers[S.layers.length-1]; S.sel=L.id; S.dropAt=null; await setPic(L.id,await elementPic(row.id)); changed(true); return L.id; }
async function refx(L,src){ const r=await call('skyPackFx',src); if(!r||r.ok===false) return; const now=S.layers.find(l=>l.id===L.id); if(!now) return;
  setLayer(Object.assign({},now,{src:r.src||src})); await setPic(L.id,r); changed(false); }

/* ---- pointer on the diagram */
function at(cv,e){ const r=cv.getBoundingClientRect(), x=(e.clientX-r.left)*PW/Math.max(1,r.width), y=(e.clientY-r.top)*PH/Math.max(1,r.height); return {x:x,y:y,dir:texelDir(x,y,PW,PH)}; }
function near(p,dir,px){ const q=texelOf(dir[0],dir[1],PW,PH); return Math.hypot(q[0]-p.x,q[1]-p.y)<=px; }
function onDown(e){ const cv=e.target, p=at(cv,e), k=PW/Math.max(1,cv.clientWidth||PW), L=selLayer();
  if(L&&S.pics[L.id]){ const h=pickHandle(L,aspectOf(L.id),p,9*k,PW,PH); if(h) S.drag={kind:h.kind,key:h.key,id:L.id,at:{x:p.x,y:p.y},L0:Object.assign({},L)}; }
  if(!S.drag){ const id=hitTest(S.layers.filter(l=>S.pics[l.id]),aspects(),p.dir[0],p.dir[1]); if(!id){ if(S.sel){ S.sel=null; render(); } return; }
    if(id!==S.sel){ S.sel=id; render(); } S.drag={kind:'move',id:id,from:p.dir,L0:Object.assign({},selLayer())}; }
  try{ cv.setPointerCapture(e.pointerId); }catch(_){} cv.classList.add('drag'); e.preventDefault(); e.stopPropagation(); }
const CURSORS={resize:{nw:'nwse-resize',se:'nwse-resize',ne:'nesw-resize',sw:'nesw-resize'},width:'ew-resize',stretch:'ns-resize',rotate:'grab'};
/* 1.8.4 the pointer shows what a press there does (a handle, a layer to drag) */
function hover(e){ const cv=e.target; if(!cv||!cv.style) return; const p=at(cv,e), k=PW/Math.max(1,cv.clientWidth||PW), L=selLayer(); let c='';
  const h=L&&S.pics[L.id]?pickHandle(L,aspectOf(L.id),p,9*k,PW,PH):null;
  if(h) c=h.kind==='resize'?CURSORS.resize[h.key]:CURSORS[h.kind]; else if(hitTest(S.layers.filter(l=>S.pics[l.id]),aspects(),p.dir[0],p.dir[1])) c='move';
  cv.style.cursor=c; }
function onMove(e){ const d=S.drag; if(!d){ hover(e); return; } const cv=e.target, p=at(cv,e), L=S.layers.find(l=>l.id===d.id); if(!L) return;
  const a=aspectOf(L.id); let n=L;
  if(d.kind==='move') n=dragTo(d.L0,d.from,p.dir); else if(wholeDome(L)) n=dragWhole(d.kind,d.L0,d.at,p); else if(d.kind==='resize') n=resizeTo(L,a,p.dir[0],p.dir[1]);
  else if(d.kind==='width') n=widthTo(L,a,p.dir[0],p.dir[1]); else if(d.kind==='stretch') n=stretchTo(L,a,p.dir[0],p.dir[1]); else n=rotateTo(L,a,p.dir[0],p.dir[1]);
  setLayer(n); changed(false); e.stopPropagation(); }
function onUp(e){ if(!S.drag) return; S.drag=null; e.target.classList.remove('drag'); queueSave(); }
function onKey(e){ const L=selLayer(); if(!L) return; const st=e.shiftKey?5:1, k={ArrowLeft:[-st,0],ArrowRight:[st,0],ArrowUp:[0,st],ArrowDown:[0,-st]}[e.key];
  if(k){ setLayer(Object.assign({},L,{az:wrapAz(L.az+k[0]),el:clamp(L.el+k[1],0,90,L.el)})); changed(false); e.preventDefault(); e.stopPropagation(); return; }
  if(e.key==='Delete'||e.key==='Backspace'){ removeById(L.id); e.preventDefault(); e.stopPropagation(); } }
/* 1.8.4 Delete / Backspace anywhere on the open Sky tab removes the selected layer (not while typing in a text box) */
function wireKeys(){ if(wireKeys.done||!doc||typeof doc.addEventListener!=='function') return; wireKeys.done=true;
  doc.addEventListener('keydown',e=>{ if(e.key!=='Delete'&&e.key!=='Backspace') return; if(e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey) return;
    const t=e.target; if(isTyping(t)||t&&t.closest&&t.closest('#txl-modal')) return; const L=selLayer(); if(!L||!skyOpen()) return;
    if(removeById(L.id)&&e.preventDefault) e.preventDefault(); }); }

function wire(){ wireDrop(); wireKeys(); const h=S.host; if(!h||h.dataset.spkWired) return; h.dataset.spkWired='1';
  h.addEventListener('click',e=>{ const t=e.target; if(!t.closest('#sky-pack')) return; e.stopPropagation();
    if(t.id==='sky-pack-addpic'){ addPicture(); return; }
    if(t.closest('#sky-pack-ov-del')){ const L=selLayer(); if(L) removeById(L.id); return; }   // 1.8.4 the canvas Remove button
    if(t.id==='sky-pack-lib'){ openLibrary(); return; }
    if(t.id==='sky-pack-lookup-btn'){ S.look=!S.look; render(); return; }
    const fb=t.closest('[data-spk-fill]'); if(fb){ const L=selLayer(); if(L){ const n=withMode(L,fb.dataset.spkFill); if(n!==L){ setLayer(n); changed(true); } } return; }
    if(t.id==='sky-pack-copy'){ const b=bridge(); try{ if(b&&b.copyText) b.copyText(S.err); else root.navigator.clipboard.writeText(S.err); }catch(_){} return; }
    const row=t.closest('[data-spk-id]'); if(row){ const id=row.dataset.spkId, act=t.closest('[data-spk-act]');
      if(act){ const i=indexOf(S.layers,id), a=act.dataset.spkAct;
        try{ if(a==='up') S.layers=moveLayer(S.layers,id,i+1); else if(a==='down') S.layers=moveLayer(S.layers,id,i-1);
          else if(a==='dup'){ S.layers=duplicateLayer(S.layers,id); const twin=S.layers[i+1]; if(S.pics[id]) S.pics[twin.id]=S.pics[id]; S.sel=twin.id; }
          else if(a==='del'){ removeById(id); return; } }catch(err){ S.err=err.message; }
        changed(true); return; }
      if(t.closest('[data-spk-sel]')){ S.sel=S.sel===id?null:id; render(); } return; }
    const m=t.closest('[data-spk-mode]'); if(m){ const L=selLayer(); if(L&&L.mode!==m.dataset.spkMode){ setLayer(withMode(L,m.dataset.spkMode)); changed(true); } return; }
    if(t.closest('[data-spk-untint]')){ const L=selLayer(); if(L){ setLayer(Object.assign({},L,{tint:''})); changed(true); } return; }
    if(t.closest('[data-spk-reroll]')){ const L=selLayer(); if(L&&L.src.fx) refx(L,Object.assign({},L.src,{seed:1+Math.floor(Math.random()*9999)})); } });
  h.addEventListener('input',e=>{ const t=e.target; if(!t.closest('#sky-pack')) return; e.stopPropagation(); const L=selLayer();
    const key=t.dataset.spk||t.dataset.spkNum; if(L&&key){ let v=+t.value; if(!isFinite(v)) return; if(key==='opacity'||key==='stretch') v/=100;
      if(key==='scale'&&L.src.element){ const n=Object.assign({},L,{size:v/100*elementSize(L.src.element)}); delete n.x; delete n.y; delete n.scale; setLayer(n); changed(false); return; }
      setLayer(Object.assign({},L,{[key]:v})); changed(false); return; }
    if(L&&(t.hasAttribute('data-spk-tint')||t.hasAttribute('data-spk-tinthex'))){ const v=cleanTint(t.value); if(!v&&!/^#?f{6}$/i.test(String(t.value).trim())) return;
      setLayer(Object.assign({},L,{tint:v})); const o=h.querySelector(t.hasAttribute('data-spk-tint')?'[data-spk-tinthex]':'[data-spk-tint]'); if(o) o.value=t.hasAttribute('data-spk-tint')?(v||'#ffffff').toUpperCase():(v||'#ffffff');
      const u=h.querySelector('[data-spk-untint]'); if(u) u.hidden=!v; changed(false); return; }
    if(L&&t.hasAttribute('data-spk-name')){ setLayer(Object.assign({},L,{name:t.value})); const b=h.querySelector(`[data-spk-id="${L.id}"] [data-spk-sel]`); if(b) b.textContent=selLayer().name; queueSave(); } });
  h.addEventListener('change',e=>{ const t=e.target; if(!t.closest('#sky-pack')) return; e.stopPropagation(); const L=selLayer();
    if(t.id==='sky-pack-addfx'){ const v=t.value; t.value=''; if(v) addEffect(v); return; }
    if(t.hasAttribute('data-spk-vis')){ const id=t.closest('[data-spk-id]').dataset.spkId, X=S.layers.find(l=>l.id===id); if(X){ setLayer(Object.assign({},X,{visible:t.checked})); changed(true); } return; }
    if(L&&(t.hasAttribute('data-spk-bend')||t.hasAttribute('data-spk-grid4'))){ setLayer(Object.assign({},L,t.hasAttribute('data-spk-bend')?{bend:t.checked}:{grid4:t.checked})); changed(true); return; }
    if(L&&t.hasAttribute('data-spk-blend')){ setLayer(Object.assign({},L,{blend:t.value})); changed(false); return; }
    if(L&&t.hasAttribute('data-spk-colour')&&L.src.fx){ refx(L,Object.assign({},L.src,{colour:t.value})); } });
  h.addEventListener('pointerdown',e=>{ if(e.target.id==='sky-pack-diagram') onDown(e); });
  h.addEventListener('pointermove',e=>{ if(e.target.id==='sky-pack-diagram') onMove(e); });
  h.addEventListener('pointerup',e=>{ if(e.target.id==='sky-pack-diagram') onUp(e); });
  h.addEventListener('pointercancel',e=>{ if(e.target.id==='sky-pack-diagram') onUp(e); });
  h.addEventListener('keydown',e=>{ if(e.target.id==='sky-pack-diagram') onKey(e); });
  h.addEventListener('wheel',e=>{ if(e.target.id!=='sky-pack-diagram') return; const L=selLayer(); if(!L) return; e.preventDefault(); setLayer(scaleBy(L,e.deltaY<0?1.06:1/1.06)); changed(false); },{passive:false});
  // 1.8.2 Sky Elements: drag an element from the strip onto the diagram (HTML5 drag and drop; the drop point is where it goes)
  const MIME='application/x-mm-sky-element', isEl=e=>{ const t=e.dataTransfer&&e.dataTransfer.types; return !!t&&Array.prototype.indexOf.call(t,MIME)>=0||(root.MMSkyElements&&root.MMSkyElements.dragging()); };
  h.addEventListener('dragover',e=>{ if(e.target.id!=='sky-pack-diagram'||!isEl(e)) return; e.preventDefault(); if(e.dataTransfer) e.dataTransfer.dropEffect='copy';
    S.dropAt=dropDir(e.clientX,e.clientY,e.target.getBoundingClientRect()); drawDiagram(); });
  h.addEventListener('dragleave',e=>{ if(e.target.id==='sky-pack-diagram'&&S.dropAt){ S.dropAt=null; drawDiagram(); } });
  h.addEventListener('drop',e=>{ if(e.target.id!=='sky-pack-diagram') return; const id=(e.dataTransfer&&e.dataTransfer.getData(MIME))||(root.MMSkyElements&&root.MMSkyElements.dragging()); if(!id) return;
    e.preventDefault(); e.stopPropagation(); addElement(id,dropDir(e.clientX,e.clientY,e.target.getBoundingClientRect())); }); }

/* 1.8.3: PNG files dropped from Explorer anywhere on the Sky tab (not on the Texture Library, which has its own drop) */
const hasFiles=e=>{ const t=e.dataTransfer&&e.dataTransfer.types; return !!t&&Array.prototype.indexOf.call(t,'Files')>=0; };
function skyOpen(){ const el=doc.getElementById('sky-beta'); return !!(el&&!el.hidden&&el.isConnected&&S.host&&S.host.isConnected); }
function dropZone(on){ const el=doc.getElementById('sky-dome'); if(el) el.classList.toggle('spk-dropping',!!on); }
function wireDrop(){ if(wireDrop.done||!doc||typeof doc.addEventListener!=='function') return; wireDrop.done=true;
  doc.addEventListener('dragover',e=>{ if(!hasFiles(e)||!skyOpen()||e.target.closest&&e.target.closest('#txl-modal')) return; e.preventDefault(); if(e.dataTransfer) e.dataTransfer.dropEffect='copy'; dropZone(true);
    const cv=S.host.querySelector('#sky-pack-diagram'); if(cv&&e.target===cv){ S.dropAt=dropDir(e.clientX,e.clientY,cv.getBoundingClientRect()); drawDiagram(); } });
  doc.addEventListener('dragleave',e=>{ if(!hasFiles(e)) return; if(!e.relatedTarget){ dropZone(false); if(S.dropAt){ S.dropAt=null; drawDiagram(); } } });
  doc.addEventListener('drop',e=>{ if(!hasFiles(e)||!skyOpen()||e.target.closest&&e.target.closest('#txl-modal')) return; e.preventDefault(); e.stopPropagation(); dropZone(false);
    const cv=S.host.querySelector('#sky-pack-diagram'), at=cv&&e.target===cv?dropDir(e.clientX,e.clientY,cv.getBoundingClientRect()):null; S.dropAt=null;
    S.err=''; const n=S.host.querySelector('#sky-pack-none,#sky-pack-rec'); if(n) n.textContent=T.adding;
    addFiles(e.dataTransfer&&e.dataTransfer.files,at); }); }
/* 1.8.3 Sky Texture Library: the shared picker, Sky only (virtual slot "sky") */
function libItems(){ const E=root.MMSkyElements, cat=E&&E.catalog?E.catalog():{categories:[],elements:[]}, lab={};
  (cat.categories||[]).forEach(c=>lab[c.id]=c.label);
  return (cat.elements||[]).map(e=>({id:e.id,label:e.name,tags:[String(lab[e.category]||e.category).toLowerCase()],kind:'fixed',url:E.thumbUrl?E.thumbUrl(e):E.fileUrl(e)})); }   // 1.8.7: the 160 px copy (24 pictures of 2048 px are 13 MB)
function libTags(){ const E=root.MMSkyElements, cat=E&&E.catalog?E.catalog():{categories:[]}; return (cat.categories||[]).map(c=>String(c.label||c.id).toLowerCase()); }
function registerLibrary(){ const X=root.MMTexlib; if(!X||typeof X.virtualSlot!=='function') return false;
  X.virtualSlot('sky',{title:T.libTitle, lead:T.libLead, hint:T.libHint, sideTitle:'Add to your sky', sideSub:'Each pick is a new layer', stock:false,
    cats:()=>[], local:{categories:[{id:'sky',label:'Sky',tags:libTags()}], items:id=>id==='sky'?libItems():[]},
    choice:()=>null, write:()=>{},
    pick:async id=>{ if(S.layers.length>=MAX_LAYERS) return {error:T.full}; const E=root.MMSkyElements, row=E&&E.byId?E.byId(id):null; const got=await addElement(id); return got?{note:'Added '+(row?row.name:id)+' to your sky. Pick more, or click Done.'}:{error:S.err||T.readFail}; },
    addFiles:async files=>{ const r=await addFiles(files); return r.errs.length&&!r.added?{error:r.errs.join(' ')}:{note:T.added(r.added)+(r.errs.length?' '+r.errs.join(' '):'')}; }});
  return true; }
async function openLibrary(){ const E=root.MMSkyElements; if(E&&E.load) await E.load(); if(!registerLibrary()){ S.err='The Texture Library needs the ModMaker app.'; render(); return; } root.MMTexlib.open('sky','sky'); }
/* Big pictures take seconds to read (8192 x 4096: 4). Until the kept sky is there the card says so and takes no click, and what
   was already on its way (a picture, Save pack) waits for ready(): it would write over the kept sky or leave it out. */
const ready=()=>S.reads||Promise.resolve();
function boot(){ return S.reads||(S.reads=bootOnce().catch(()=>{})); }
async function bootOnce(){ const slow=setTimeout(()=>{ S.reading=true; render(); },400);
  try{ await readKept(); S.synced=layersKey(S.layers); S.booted=true; }
  finally{ clearTimeout(slow); S.reading=false; render(); notifyDome(); } }
async function readKept(){
  registerLibrary(); { const E=root.MMSkyElements; if(E&&E.load) E.load(); }   // 1.8.3: element sizes for saved element layers
  const info=await call('getSkyPackInfo'); if(info&&info.ok!==false) S.info=info;
  if(info&&root.MMSkyDistance&&root.MMSkyDistance.setOn) root.MMSkyDistance.setOn(info.farLook!==false);   // 1.8.8: the host's switch
  let got=await call('loadSkyPack');
  /* 1.9.1: another program (a backup, an antivirus) has the kept sky for itself. That is not "no sky": an empty card would be kept over it with the next
     change. So the card waits like for big pictures, and asks again */
  for(let n=0;got&&got.code==='sky_in_use';n++){ S.reading=true; S.err=String(got.message||T.readFail); render(); if(n===8) say(S.err);
    await new Promise(r=>setTimeout(r,n<8?500:2000)); got=await call('loadSkyPack'); if(!got||got.code!=='sky_in_use') S.err=''; }
  if(got&&got.unreadable&&got.message) say(got.message);
  if(got&&got.project){ const ls=cleanLayers(got.project.layers); S.layers=ls; S.mark=got.kept||''; const pics=got.pictures||{};
    await Promise.all(ls.map(L=>setPic(L.id,pics[L.id]&&pics[L.id].ok!==false?pics[L.id]:null)));
    const B=root.MMSkyBeta; if(got.project.gradient&&B&&B.setGradient) B.setGradient(got.project.gradient,true);   // 1.8.2 Sky Gradient
    const D=root.MMSkyDome; if(D&&D.restore) D.restore(got.project.dome||{},got.base||null); } }
/* 1.8.1 sim QA (Bug 5): a mount after the first boot reads the kept project again, so a project saved by saveSkyPack
   since (another card, the sim, a restore) shows at once, without a page reload. Our own edits win: nothing is read
   while a save is waiting or a drag is on, and the answer is dropped if the layers changed while it was on its way. */
async function resync(){ if(!S.booted||S.syncing||S.saveT||S.drag) return; S.syncing=true;
  try{ const before=layersKey(S.layers), got=S.mark?await call('loadSkyPack',S.mark):await call('loadSkyPack');   // the same one: no picture is read again
    if(!got||!got.project||got.found===false||S.saveT||S.drag||layersKey(S.layers)!==before) return;   // 1.9.1: no file, or one that can't be read: ours stays
    S.mark=got.kept||''; const ls=cleanLayers(got.project.layers), key=layersKey(ls); if(key===S.synced) return;   // nothing newer kept
    if(key===before){ S.synced=key; return; }                                  // kept = what we show
    const pics=got.pictures||{};
    S.layers=ls; S.synced=key; S.pics={}; S.texKey='';
    await Promise.all(ls.map(L=>setPic(L.id,pics[L.id]&&pics[L.id].ok!==false?pics[L.id]:null)));
    if(S.sel&&!ls.some(l=>l.id===S.sel)) S.sel=null; S.err='';
    render(); notifyDome(); }
  finally{ S.syncing=false; } }
/* sky-dome.js: mount(slot, {base, turn, glow}) after each paint of its card; setTurn / setGlow while a slider moves */
function mount(slot,ctx){ if(!slot) return; ctx=ctx||{}; S.host=slot; S.turn=num(ctx.turn,0); S.glow=num(ctx.glow,100); wire(); setBase(ctx.base||''); render(); if(S.booted) resync(); else boot(); }
function setTurn(t){ S.turn=num(t,0); schedule(); }
function setGlow(p){ S.glow=num(p,100); schedule(); }
root.MMSkyPack=Object.assign({},pure,{sharp:()=>!!(S.hi&&S.hiRev===S.rev),shownSize:()=>{ const c=shown(); return [c.width,c.height]; },glowCss:()=>glowFilter(S.glow),mount:mount,setTurn:setTurn,setGlow:setGlow,paint360:paint360,paintFlat:paintFlat,hasSky:hasSky,setBase:setBase,
  layers:()=>exportLayers(S.layers),hasLayers:()=>visibleLayers(S.layers).length>0,project:project,
  state:()=>({look:S.look,layers:S.layers.map(l=>Object.assign({},l)),sel:S.sel,err:S.err,turn:S.turn,glow:S.glow,pics:Object.keys(S.pics)}),
  select:id=>{ S.sel=id; render(); },remove:removeById,removeSelected:()=>removeById(S.sel),redraw:()=>schedule(),setLook:on=>{ S.look=!!on; render(); },addElement:addElement,addFiles:addFiles,addResults:addResults,ready:ready,openLibrary:openLibrary,queueSave:()=>{ if(S.booted) queueSave(); },_addEffect:addEffect,_addPicture:addPicture,_setLayer:L=>{ setLayer(L); changed(false); }});
})(typeof window!=='undefined'?window:globalThis);
