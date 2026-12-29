/* Sky pattern (1.7.6). One white / grey PNG laid over the sky dome and tinted: Starfield, Galaxy, Clouds, Grids,
   or the buyer's own PNG. The list is data (sky/patterns/catalog.json, the same file modmaker/sky_pattern.py reads).
   Every pattern takes the same path: picture -> premultiplied (black = nothing) -> x tint x strength -> one tile
   (sheetDegrees / size) -> repeated round the dome, added on top of the sky (the game's starfield is additive).
   Shows where the game shows the starfield: at night; on the Dark look all day (catalog dome.looks: day 0, sunset 0.25,
   dark 1). The panel section sits under the Cloud Tag card (sky-beta.js calls mount()); the 2D preview (sky-real.js)
   and the 360 view (scene-themes.js) call paintFlat / paint360. No pattern = nothing is drawn and the pack spec has
   no pattern key (the export is then the 1.7.4 export). The pure part at the top loads in node for tests.
   t176fix (Jay, Dec 16): the buyer's own picture (Your PNG) is a GRID, not a night pattern: the picture repeated in rows
   and columns over the sky (horizon up to 45 deg, the Cloud Tag's colour layer in the pack), in its own colours, by day
   and night, its see-through parts showing the sky. gridCells() = sky_pattern.grid_cells. PNG, JPG, WEBP, BMP and GIF.
   t3 sky item 7 (Jay, Dec 17 2026, tester 3): grids are OFF for now (FLAGS.grids false): no Your PNG tile, no drop /
   choose box and no Grids group, and specOf() gives no spec for them (as sky_pattern.SKY_GRIDS on the host). The code
   is kept; FLAGS.grids = true brings it back for testing. */
'use strict';
(function(root){
const DEFAULT_DOME={sheetDegrees:90,looks:{day:0,sunset:0.25,dark:1}};
const LIM={strength:[5,100],scale:[1,4]};
const SIZES=[[1,'Big'],[2,'Medium'],[3,'Small'],[4,'Tiny']];
const USER_MIN=64, USER_MAX=4096, USER_BYTES=16*1024*1024;
/* the buyer's picture as a grid: degrees around per copy for Big / Medium / Small / Tiny (modmaker/sky_pattern.py GRID_*) */
const GRID={deg:{1:30,2:22.5,3:15,4:11.25},bottom:0.5,top:45,gap:0.15};
const FLAGS={grids:false};
const GRIDS_GROUP='grids';
const PIC_TYPES=/^image\/(png|jpeg|webp|bmp|x-ms-bmp|gif)$/i, PIC_EXT=/\.(png|jpe?g|webp|bmp|gif)$/i;
const T={
  title:'Sky pattern',
  blurb:'One picture laid over the whole sky dome and tinted. It is added to the night sky, like the stars.',
  night:'Day and Sunset show the pattern at night, like the stars. Dark shows it all day.',
  see:'See it at night',
  none:'None', yours:'Your PNG', drop:'Drop a picture here, or', choose:'Choose a picture',
  hint:'Patterns: white or grey on black works best. Your picture: PNG, JPG, WEBP, BMP or GIF, 1024 px looks best.',
  hintNoGrid:'Pick one of the patterns above. White or grey on black works best.',
  grid:'Your picture repeats in a grid over the sky, in its own colours, by day and at night. See-through parts show the sky.',
  local:'Browser preview only: the app checks and saves your picture.',
  tint:'Pattern tint', strength:'Strength', size:'Pattern size', copy:'Copy',
  notImage:"That file isn't a picture ModMaker can read. Use a PNG, JPG, WEBP, BMP or GIF picture.", tooBig:'That picture is over 16 MB. Pick a smaller picture.',
  tooSmall:'That picture is smaller than 64 x 64 px. Pick one at least 256 px wide; 1024 looks best.',
  tooLarge:'That picture is bigger than 4096 px. Pick one up to 4096 px; 1024 looks best.',
  readFail:"Couldn't read that picture."
};
function clamp(v,lo,hi,d){ v=+v; return isFinite(v)?Math.min(hi,Math.max(lo,v)):d; }
function hexOk(h){ return /^#[0-9A-Fa-f]{6}$/.test(String(h||'')); }
function dome(cat){ const d=cat&&cat.dome||{}; return {sheetDegrees:clamp(d.sheetDegrees,10,360,90),looks:Object.assign({},DEFAULT_DOME.looks,d.looks||{})}; }
/* how much of the pattern a look shows (the starfield rule) */
function visibility(cat,look){ const L=dome(cat).looks; const v=+L[look==='sunset'||look==='dark'?look:'day']; return isFinite(v)?Math.max(0,Math.min(1,v)):0; }
/* degrees of sky one tile covers (around and up) */
function tileDeg(cat,scale){ return dome(cat).sheetDegrees/clamp(Math.round(scale),LIM.scale[0],LIM.scale[1],1); }
function entryOf(cat,id){ return (cat&&cat.patterns||[]).find(p=>p&&p.id===id)||null; }
/* the state the page keeps -> the pack spec (null = no pattern, so the spec carries no key) */
function specOf(st,cat){ if(!st||!st.id||st.id==='none') return null;
  if(!FLAGS.grids&&(st.id==='user'||(entryOf(cat,st.id)||{}).group===GRIDS_GROUP)) return null;
  if(st.id==='user'){ if(!st.user||!st.user.path) return null; }
  else if(!entryOf(cat,st.id)) return null;
  const e=entryOf(cat,st.id)||{tint:'#FFFFFF',strength:100,scale:1};
  const out={id:st.id,tint:(hexOk(st.tint)?st.tint:e.tint||'#FFFFFF').toUpperCase(),strength:Math.round(clamp(st.strength,LIM.strength[0],LIM.strength[1],e.strength||60)),
    scale:Math.round(clamp(st.scale,LIM.scale[0],LIM.scale[1],e.scale||1))};
  if(st.id==='user'){ out.png=st.user.path; out.name=st.user.name||''; }
  return out; }
/* the same per-channel sum as sky_pattern.tint_strength: v x tint / 255 x strength / 100 */
function tintValue(v,c,strength){ return Math.floor(v*c/255*Math.max(0,Math.min(1,strength/100))+0.5); }
/* a dome direction -> where it reads the tile: u across (azimuth), v down (row 0 = top); the tile's bottom row sits on the horizon */
/* where the copies of the buyer's picture sit, in degrees (the same sums as sky_pattern.grid_cells) */
function gridCells(scale){ const s=Math.round(clamp(scale,LIM.scale[0],LIM.scale[1],1)), wide=GRID.deg[s], span=GRID.top-GRID.bottom, rows=Math.max(1,Math.round(span/wide)), tall=span/rows;
  return {wide:wide,tall:tall,rows:rows,around:Math.round(360/wide),box:Math.min(wide,tall)*(1-GRID.gap),bottom:GRID.bottom,top:GRID.top}; }
/* the picture's box in degrees inside its square: shape kept */
function fitBox(box,aspect){ aspect=aspect>0?aspect:1; return aspect>=1?[box,box/aspect]:[box*aspect,box]; }
function isGrid(s){ return !!(FLAGS.grids&&s&&s.id==='user'); }
/* the pattern groups the panel lists (no Grids while grids are off) */
function groupsShown(cat){ return (cat&&cat.groups||[]).filter(g=>g&&(FLAGS.grids||g.id!==GRIDS_GROUP)); }
function domeUV(az,el,deg){ const a=((az%deg)+deg)%deg, e=((el%deg)+deg)%deg; return [a/deg,1-e/deg]; }
/* the buyer's picture, checked in the page before it is sent (the host checks again) */
function checkFile(f){ if(!f) return {ok:false,message:T.readFail};
  if(f.size>USER_BYTES) return {ok:false,code:'file_too_big',message:T.tooBig};
  if(f.type&&!PIC_TYPES.test(f.type)) return {ok:false,code:'not_png',message:T.notImage};
  if(!f.type&&!PIC_EXT.test(f.name||'')) return {ok:false,code:'not_png',message:T.notImage};
  return {ok:true}; }
function checkSize(w,h){ if(w<USER_MIN||h<USER_MIN) return {ok:false,code:'too_small',message:T.tooSmall};
  if(w>USER_MAX||h>USER_MAX) return {ok:false,code:'over_4096',message:T.tooLarge}; return {ok:true}; }
const pure={T,LIM,SIZES,GRID,FLAGS,groupsShown,clamp,dome,visibility,tileDeg,entryOf,specOf,tintValue,gridCells,fitBox,isGrid,domeUV,checkFile,checkSize};
if(typeof module!=='undefined'&&module.exports){ module.exports=pure; return; }

/* ------------------------------------------------------------------------------------------------ page */
const doc=root.document; if(!doc) return;
const $=id=>doc.getElementById(id);
const P={cat:null,loading:false,st:{id:'none',tint:'',strength:60,scale:1,user:null},imgs:{},tints:{},err:'',advice:[],busy:false,local:false,drag:false};
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function beta(){ return root.MMSkyBeta||null; }
/* 1.8.5: while the Sky dome is live it is the one sky builder and its pack has no pattern, so no card and nothing painted
   here either (the same rule as sky-beta.js unified()). The choice and spec() stay for the Cloud Tag path. */
function domeLive(){ const D=root.MMSkyDome; return !!(D&&D.isLive&&D.isLive()&&D.mount); }
function Q(){ const B=beta(); return B&&B.state?B.state():null; }
/* the tint lives in the Sky tab's own colour box (Q.tag.patternTint), so it uses the same in-page picker */
function tint(){ const q=Q(); const t=q&&q.tag&&q.tag.patternTint; return hexOk(t)?t.toUpperCase():(P.st.tint||'#FFFFFF'); }
function setTint(h){ const q=Q(); if(q&&q.tag) q.tag.patternTint=h; P.st.tint=h; }
function base(){ const s=doc.currentScript&&doc.currentScript.src||''; return s?s.replace(/sky-pattern\.js(\?.*)?$/,''):'sky/'; }
const BASE=base();
function xhr(url){ return new Promise(res=>{ try{ const r=new XMLHttpRequest(); r.open('GET',url); r.onload=()=>res(r.status===200||r.status===0?r.responseText:null); r.onerror=()=>res(null); r.send(); }catch(e){ res(null); } }); }
function load(){ if(P.cat||P.loading) return; P.loading=true;
  xhr(BASE+'patterns/catalog.json').then(t=>{ let c=null; try{ c=JSON.parse(t||'null'); }catch(e){}
    P.cat=c&&Array.isArray(c.patterns)?c:{patterns:[],groups:[]}; P.cat.patterns=P.cat.patterns.filter(p=>p&&/^[a-z0-9-]+$/.test(p.id||'')&&/^[\w.-]+\.png$/.test(p.file||''));
    P.loading=false; rerender(); }); }
function imgFor(id){ if(id==='user') return P.st.user&&P.st.user.url?image(P.st.user.url):null; const e=entryOf(P.cat,id); return e?image(BASE+'patterns/'+e.file):null; }
function image(src){ let i=P.imgs[src]; if(!i){ i=new Image(); i.onload=()=>{ rerender(true); }; i.src=src; P.imgs[src]=i; } return i.complete&&i.naturalWidth?i:null; }
/* premultiplied (on black) and multiplied by the tint; strength is the draw alpha */
function tinted(id,hex){ const im=imgFor(id); if(!im) return null; const key=id+'|'+(im.src.length>200?im.src.length+im.src.slice(-64):im.src)+'|'+hex;
  if(P.tints[key]) return P.tints[key]; const c=doc.createElement('canvas'); c.width=im.naturalWidth; c.height=im.naturalHeight; const g=c.getContext('2d');
  g.fillStyle='#000'; g.fillRect(0,0,c.width,c.height); g.drawImage(im,0,0); g.globalCompositeOperation='multiply'; g.fillStyle=hex; g.fillRect(0,0,c.width,c.height);
  const keys=Object.keys(P.tints); if(keys.length>3) delete P.tints[keys[0]]; P.tints[key]=c; return c; }
/* what the preview draws: the buyer's picture draws as soon as it has a picture (the browser copy has no stored path) */
function current(){ if(domeLive()) return null; const u=P.st.user; return specOf(Object.assign({},P.st,{tint:tint(),user:u&&u.url?Object.assign({},u,{path:u.path||'preview'}):u}),P.cat); }
/* what the pack gets: the buyer's picture only once the app has stored it */
function packSpec(){ return specOf(Object.assign({},P.st,{tint:tint()}),P.cat); }

/* ---- the buyer's picture as a grid (t176fix): its own colours x tint, its own alpha kept (see-through = sky) */
let gridKey='', gridCv=null;
function gridPic(s){ const im=imgFor('user'); if(!im) return null; const hex=String(s.tint||'#FFFFFF').toUpperCase(); if(hex==='#FFFFFF') return im;
  const key=(im.src.length>200?im.src.length+im.src.slice(-64):im.src)+'|'+hex; if(key===gridKey&&gridCv) return gridCv;
  const c=doc.createElement('canvas'); c.width=im.naturalWidth; c.height=im.naturalHeight; const g=c.getContext('2d');
  g.drawImage(im,0,0); g.globalCompositeOperation='multiply'; g.fillStyle=hex; g.fillRect(0,0,c.width,c.height); g.globalCompositeOperation='destination-in'; g.drawImage(im,0,0);
  gridKey=key; gridCv=c; return c; }
function picAspect(p){ return (p.naturalWidth||p.width)/Math.max(1,(p.naturalHeight||p.height)); }
/* 2D: every copy round the 360 degrees, the same cells as the pack, drawn over the sky (not added) */
function gridFlat(g,w,s,y0){ const pic=gridPic(s); if(!pic) return false; const G=gridCells(s.scale), ppd=w/360, box=fitBox(G.box,picAspect(pic)), dw=box[0]*ppd, dh=box[1]*ppd;
  g.save(); g.globalCompositeOperation='source-over'; g.globalAlpha=s.strength/100; g.imageSmoothingQuality='high'; g.beginPath(); g.rect(0,0,w,Math.max(0,y0)); g.clip();
  for(let r=0;r<G.rows;r++){ const cy=y0-(G.bottom+(r+.5)*G.tall)*ppd; for(let c=0;c<G.around;c++){ const cx=(c+.5)*G.wide*ppd; g.drawImage(pic,cx-dw/2,cy-dh/2,dw,dh); } }
  g.restore(); return true; }
/* 360 view: each copy in view drawn in thin upright strips between its projected top and bottom (like the Cloud Tag) */
function grid360(g,C,hy,project,s){ const pic=gridPic(s); if(!pic) return false; const G=gridCells(s.scale), box=fitBox(G.box,picAspect(pic)), PW=pic.naturalWidth||pic.width, PH=pic.naturalHeight||pic.height; let n=0;
  const c0=Math.floor((C.yaw-C.hfov)/G.wide)-1, c1=Math.ceil((C.yaw+C.hfov)/G.wide)+1;
  g.save(); g.globalCompositeOperation='source-over'; g.globalAlpha=s.strength/100; g.imageSmoothingQuality='high'; g.beginPath(); g.rect(0,0,C.W,Math.max(0,hy)); g.clip();
  for(let r=0;r<G.rows;r++){ const ce=G.bottom+(r+.5)*G.tall, top=ce+box[1]/2, bot=ce-box[1]/2;
    for(let c=c0;c<=c1;c++){ const a0=(c+.5)*G.wide-box[0]/2, pl=project(C,a0,ce), pr=project(C,a0+box[0],ce); if(!pl||!pr) continue;
      const N=Math.max(6,Math.min(48,Math.round(Math.abs(pr[0]-pl[0])/3))); // about 3 px per strip: smooth edges, few draws far off
      for(let k=0;k<N;k++){ const az0=a0+box[0]*k/N, az1=a0+box[0]*(k+1)/N, mid=(az0+az1)/2, p0=project(C,az0,top), p1=project(C,az1,top), pt=project(C,mid,top), pb=project(C,mid,bot);
        if(!p0||!p1||!pt||!pb||p1[0]<-C.W||p0[0]>2*C.W) continue;
        g.drawImage(pic,PW*k/N,0,PW/N,PH,p0[0],pt[1],p1[0]-p0[0]+.7,pb[1]-pt[1]); n++; } } }
  g.restore(); return n>0; }

/* ---- drawing: the 2D preview (the whole 360 degrees unrolled, ppd = w / 360, horizon at y0) */
function paintFlat(g,w,h,tag,y0){ const s=current(); if(!s) return false; if(isGrid(s)) return gridFlat(g,w,s,y0); const vis=visibility(P.cat,tag&&tag.look); if(!(vis>0)) return false;
  const src=tinted(s.id,s.tint); if(!src) return false; const ppd=w/360, px=Math.max(4,tileDeg(P.cat,s.scale)*ppd);
  const tile=doc.createElement('canvas'); tile.width=Math.max(1,Math.round(px)); tile.height=tile.width; const tg=tile.getContext('2d'); tg.imageSmoothingQuality='high'; tg.drawImage(src,0,0,tile.width,tile.height);
  const pat=g.createPattern(tile,'repeat'); if(!pat) return false; const top=Math.max(0,Math.floor(y0));
  g.save(); g.globalCompositeOperation='lighter'; g.globalAlpha=(s.strength/100)*vis;
  if(pat.setTransform&&root.DOMMatrix) pat.setTransform(new DOMMatrix().translateSelf(0,y0%tile.height-tile.height));
  g.fillStyle=pat; g.beginPath(); g.rect(0,0,w,top); g.clip(); g.fillRect(0,0,w,top); g.restore(); return true; }
/* ---- the 360 view: the dome cut into cells (7.5 deg around, 3.75 deg up, both divide every tile size), each cell
   drawn as the parallelogram its corners project to, on its own layer, then added to the sky */
let layer=null;
function paint360(g,C,hy,look,project){ const s=current(); if(!s||typeof project!=='function') return false; if(isGrid(s)) return grid360(g,C,hy,project,s); const vis=visibility(P.cat,look); if(!(vis>0)) return false;
  const src=tinted(s.id,s.tint); if(!src) return false; const deg=tileDeg(P.cat,s.scale), W=C.W, H=C.H, SW=src.width, SH=src.height;
  if(!layer) layer=doc.createElement('canvas'); if(layer.width!==W||layer.height!==H){ layer.width=W; layer.height=H; }
  const L=layer.getContext('2d'); L.setTransform(1,0,0,1,0,0); L.clearRect(0,0,W,H); L.imageSmoothingQuality='high';
  const DA=7.5, DE=3.75, a0=Math.floor((C.yaw-C.hfov)/DA)*DA, a1=C.yaw+C.hfov; let n=0;
  for(let az=a0; az<a1; az+=DA) for(let el=0; el<88; el+=DE){
    const p00=project(C,az,el), p10=project(C,az+DA,el), p01=project(C,az,el+DE); if(!p00||!p10||!p01) continue;
    const xs=[p00[0],p10[0],p01[0],p10[0]+p01[0]-p00[0]], ys=[p00[1],p10[1],p01[1],p10[1]+p01[1]-p00[1]];
    if(Math.max(...xs)<0||Math.min(...xs)>W||Math.max(...ys)<0||Math.min(...ys)>hy) continue;
    const uv=domeUV(az,el,deg), u0=uv[0]*SW, du=DA/deg*SW, v1=uv[1]*SH, dv=DE/deg*SH, sy=Math.max(0,v1-dv);
    const k=1.02; // a hair of overlap so cells meet without hairlines (neighbours show the same texels there)
    L.setTransform((p10[0]-p00[0])*k,(p10[1]-p00[1])*k,(p00[0]-p01[0])*k,(p00[1]-p01[1])*k,p01[0],p01[1]);
    L.drawImage(src,u0,sy,Math.max(1,du),Math.max(1,v1-sy),0,0,1,1); n++; }
  L.setTransform(1,0,0,1,0,0);
  // fade in over the lowest 4 degrees (haze at the horizon), and nothing below it
  L.globalCompositeOperation='destination-in'; const fy=Math.min(hy,Math.max(0,hy-Math.tan(4*Math.PI/180)*C.f)); const gr=L.createLinearGradient(0,fy,0,hy);
  gr.addColorStop(0,'rgba(0,0,0,1)'); gr.addColorStop(1,'rgba(0,0,0,0)'); L.fillStyle=gr; L.fillRect(0,0,W,hy); L.fillStyle='#000'; L.fillRect(0,0,W,fy); L.clearRect(0,hy,W,H-hy); L.globalCompositeOperation='source-over';
  g.save(); g.globalCompositeOperation='lighter'; g.globalAlpha=(s.strength/100)*vis; g.drawImage(layer,0,0); g.restore(); return n>0; }

/* ---- the panel section */
function thumb(id,hex){ return `<canvas class="spat-th" data-th="${esc(id)}" data-tint="${esc(hex)}" width="96" height="60" aria-hidden="true"></canvas>`; }
function tileHTML(id,label,hex,on){ return `<button type="button" class="spat-t${on?' on':''}" role="radio" aria-checked="${on}" data-spat="${esc(id)}" title="${esc(label)}">${id==='none'?'<span class="spat-none" aria-hidden="true"></span>':thumb(id,hex)}<span>${esc(label)}</span></button>`; }
function sectionHTML(){ const cat=P.cat, st=P.st, s=current(), look=(Q()&&Q().tag&&Q().tag.look)||'day';
  if(!cat) return `<section class="lcard spat" id="sky-pattern" aria-label="${T.title}"><div class="hd2"><b>${T.title}</b></div><p class="sub">${esc(T.blurb)}</p></section>`;
  const groups=groupsShown(cat).map(gr=>{ const items=cat.patterns.filter(p=>p.group===gr.id); if(!items.length) return '';
    return `<p class="hat-lab spat-g">${esc(gr.label)}</p><div class="spat-grid">${items.map(p=>tileHTML(p.id,p.label,st.id===p.id?tint():p.tint,st.id===p.id)).join('')}</div>`; }).join('');
  const user=st.user, userOn=st.id==='user';
  let h=`<section class="lcard spat" id="sky-pattern" aria-label="${T.title}"><div class="hd2"><b>${T.title}</b></div><p class="sub">${esc(T.blurb)}</p>
    <div role="radiogroup" aria-label="${T.title}" class="spat-pick"><div class="spat-grid">${tileHTML('none',T.none,'',st.id==='none')}${FLAGS.grids&&user&&user.url?tileHTML('user',T.yours,userOn?tint():'#FFFFFF',userOn):''}</div>${groups}</div>
    ${FLAGS.grids?`<div class="spat-drop${P.drag?' over':''}" id="sky-pattern-drop" tabindex="0" aria-label="${esc(T.drop+' '+T.choose)}"><span>${esc(T.drop)}</span> <button type="button" class="btn sm" id="sky-pattern-choose"${P.busy?' disabled':''}>${T.choose}</button>
      ${user&&user.name?`<span class="spat-file" title="${esc(user.name)}">${esc(user.name)}${user.width?' · '+user.width+' × '+user.height+' px':''}</span>`:''}</div>
    <p class="sub">${esc(T.hint)}</p>`:`<p class="sub">${esc(T.hintNoGrid)}</p>`}`;
  if(P.err) h+=`<div class="spat-err" role="alert"><p class="sub warn" id="sky-pattern-err">${esc(P.err)}</p><button type="button" class="link" id="sky-pattern-copy">${T.copy}</button></div>`;
  if(P.advice.length) h+=`<div id="sky-pattern-advice" role="status">${P.advice.map(a=>`<p class="sub warn">${esc(a)}</p>`).join('')}</div>`;
  if(P.local&&userOn) h+=`<p class="sub">${esc(T.local)}</p>`;
  if(s){ const B=beta(), ui=B&&B.ui;
    h+=(ui&&ui.boxHTML?`<div class="cbx-row">${ui.boxHTML('patternTint',T.tint)}</div>${ui.pickerHTML(['patternTint'])}`:'')
      +`<label class="range"><span>${T.strength}</span><b>${s.strength}%</b><input type="range" data-spat-range="strength" min="${LIM.strength[0]}" max="${LIM.strength[1]}" step="1" value="${s.strength}" aria-label="${T.strength}"></label>`
      +`<p class="hat-lab">${T.size}</p><div class="seg" role="radiogroup" aria-label="${T.size}">${SIZES.map(z=>`<button type="button" data-spat-scale="${z[0]}" class="${s.scale===z[0]?'on':''}" aria-pressed="${s.scale===z[0]}">${z[1]}</button>`).join('')}</div>`
      +(isGrid(s)?`<p class="sub" id="sky-pattern-grid">${esc(T.grid)}</p>`:'')
      +(look!=='dark'&&!isGrid(s)?`<p class="sub" id="sky-pattern-night">${esc(T.night)} <button type="button" class="link" id="sky-pattern-see">${T.see}</button></p>`:''); }
  return h+'</section>'; }
let host=null;
function mount(rootEl){ host=rootEl||host; if(!host) return; const old=host.querySelector('#sky-pattern'); if(domeLive()){ if(old) old.remove(); return; } load(); const layers=host.querySelector('#sky-layers')||host;
  const wrap=doc.createElement('div'); wrap.innerHTML=sectionHTML(); const el=wrap.firstElementChild;
  if(old) old.replaceWith(el); else layers.appendChild(el); drawThumbs(el); wire(el); }
function rerender(soft){ if(!host||!host.isConnected){ const r=$('sky-beta'); host=r||null; } if(!host) return; if(soft){ const el=host.querySelector('#sky-pattern'); if(el) drawThumbs(el); redraw(); return; } mount(host); redraw(); }
function redraw(){ const B=beta(); if(B&&B.ui&&B.ui.gate) B.ui.gate(); if(B&&B.ui&&B.ui.draw) B.ui.draw(); const S=root.MMSceneThemes; if(S&&S.is360&&S.is360()&&S.redraw360) S.redraw360(); }
/* thumbnails: a small tinted crop (half the sheet), cached per pattern and tint, so a repaint of the panel is cheap */
const thumbs={};
function thumbArt(id,hex,w,h){ const im=imgFor(id); if(!im) return null; const key=id+'|'+hex+'|'+w+'x'+h+'|'+im.naturalWidth; if(thumbs[key]) return thumbs[key];
  const c=doc.createElement('canvas'); c.width=w; c.height=h; const g=c.getContext('2d'); g.fillStyle='#000'; g.fillRect(0,0,w,h); g.imageSmoothingQuality='high';
  // half the sheet across, from the middle down (a band pattern such as the galaxy runs through the middle)
  const side=Math.min(im.naturalWidth,im.naturalHeight)*.5, sh=side*h/w; g.drawImage(im,0,Math.max(0,(im.naturalHeight-sh)/2),side,sh,0,0,w,h); g.globalCompositeOperation='multiply'; g.fillStyle=hex; g.fillRect(0,0,w,h);
  thumbs[key]=c; return c; }
function drawThumbs(el){ el.querySelectorAll('canvas[data-th]').forEach(c=>{ const id=c.dataset.th, g=c.getContext('2d');
  const gr=g.createLinearGradient(0,0,0,c.height); gr.addColorStop(0,'#03050e'); gr.addColorStop(1,'#141c34'); g.fillStyle=gr; g.fillRect(0,0,c.width,c.height);
  const art=thumbArt(id,c.dataset.tint||'#FFFFFF',c.width,c.height); if(!art) return; g.save(); g.globalCompositeOperation='lighter'; g.drawImage(art,0,0); g.restore(); }); }
function pick(id){ if(id===P.st.id) return; P.st.id=id; P.err=''; if(id!=='user') P.advice=[];
  const e=entryOf(P.cat,id); if(e){ setTint(e.tint||'#FFFFFF'); P.st.strength=e.strength||60; P.st.scale=e.scale||1; }
  else if(id==='user'){ setTint('#FFFFFF'); P.st.strength=100; P.st.scale=1; }
  const q=Q(); if(q&&q.cp&&q.cp.key==='patternTint') q.cp=null; rerender(); }
function fail(msg){ P.busy=false; P.err=msg||T.readFail; rerender(); }
async function importUser(dataUrl,name){ P.busy=true; P.err=''; P.advice=[]; rerender();
  const br=root.MM&&root.MM.bridge; let r=null;
  if(br&&typeof br.importSkyPattern==='function'){ try{ r=await br.importSkyPattern({dataUrl:dataUrl,name:name}); }catch(e){ r=null; } }
  if(r&&r.ok===false){ fail(r.message||T.readFail); return; }
  if(r&&r.ok){ P.local=false; P.st.user={path:r.path,name:r.name||name,url:r.url||dataUrl,width:r.width,height:r.height}; P.advice=(r.advice||[]).map(String).slice(0,4); }
  else{ // no host (the browser copy): check it here; preview only
    const dim=await new Promise(res=>{ const i=new Image(); i.onload=()=>res([i.naturalWidth,i.naturalHeight]); i.onerror=()=>res(null); i.src=dataUrl; });
    if(!dim){ fail(T.notImage); return; } const c=checkSize(dim[0],dim[1]); if(!c.ok){ fail(c.message); return; }
    P.local=true; P.st.user={path:'',name:name,url:dataUrl,width:dim[0],height:dim[1]}; }
  P.busy=false; P.st.id=''; pick('user'); }
function readFile(f){ const c=checkFile(f); if(!c.ok){ fail(c.message); return; } const fr=new FileReader(); fr.onload=()=>importUser(String(fr.result||''),f.name||'pattern.png'); fr.onerror=()=>fail(T.readFail); fr.readAsDataURL(f); }
/* the browser copy (no Qt host): the page's own file input, then the same checks as a drop */
function chooseHere(){ const inp=doc.createElement('input'); inp.type='file'; inp.accept='.png,.jpg,.jpeg,.webp,.bmp,.gif,image/png,image/jpeg,image/webp,image/bmp,image/gif'; inp.onchange=()=>{ const f=inp.files&&inp.files[0]; if(f) readFile(f); }; inp.click(); }
async function choose(){ const br=root.MM&&root.MM.bridge; if(!root.qt||!br||typeof br.pickSkyFile!=='function'){ chooseHere(); return; } let r=null; try{ r=await br.pickSkyFile('pattern'); }catch(e){ r={ok:false,message:T.readFail}; }
  if(!r||r.cancelled) return; if(r.ok===false){ fail(r.message); return; } if(!r.url){ fail(T.readFail); return; } importUser(r.url,r.name||'pattern.png'); }
function copyErr(){ const t=P.err; const br=root.MM&&root.MM.bridge; try{ if(br&&br.copyText){ br.copyText(t); return; } }catch(e){} try{ root.navigator.clipboard.writeText(t); }catch(e){} }
function seeAtNight(){ const S=root.MMSceneThemes; if(!S||!S.open360) return; S.open360({tracers:false}); const b=doc.querySelector('#sky-360 [data-g="look"] [data-v="dark"]'); if(b) b.click(); }
function wire(el){
  el.addEventListener('click',e=>{ const t=e.target.closest('[data-spat]'); if(t){ e.stopPropagation(); pick(t.dataset.spat); return; }
    const sc=e.target.closest('[data-spat-scale]'); if(sc){ e.stopPropagation(); P.st.scale=+sc.dataset.spatScale; rerender(); return; }
    if(e.target.id==='sky-pattern-choose'){ e.stopPropagation(); choose(); return; }
    if(e.target.id==='sky-pattern-copy'){ e.stopPropagation(); copyErr(); return; }
    if(e.target.id==='sky-pattern-see'){ e.stopPropagation(); seeAtNight(); } });
  el.addEventListener('input',e=>{ const r=e.target.closest('[data-spat-range]'); if(!r) return; e.stopPropagation(); P.st.strength=+r.value; const b=r.parentElement.querySelector('b'); if(b) b.textContent=r.value+'%'; redraw(); });
  el.addEventListener('keydown',e=>{ const t=e.target.closest('[data-spat]'); if(!t||!/^Arrow(Left|Right|Up|Down)$/.test(e.key)) return; const all=[...el.querySelectorAll('[data-spat]')], i=all.indexOf(t), n=all[(i+(/Right|Down/.test(e.key)?1:-1)+all.length)%all.length];
    e.preventDefault(); pick(n.dataset.spat); const f=host&&host.querySelector('[data-spat="'+n.dataset.spat+'"]'); if(f) f.focus(); });
  const drop=el.querySelector('#sky-pattern-drop'); if(!drop) return;
  drop.addEventListener('dragover',e=>{ e.preventDefault(); if(e.dataTransfer) e.dataTransfer.dropEffect='copy'; if(!P.drag){ P.drag=true; drop.classList.add('over'); } });
  drop.addEventListener('dragleave',()=>{ P.drag=false; drop.classList.remove('over'); });
  drop.addEventListener('drop',e=>{ e.preventDefault(); e.stopPropagation(); P.drag=false; drop.classList.remove('over'); const f=e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files[0]; if(f) readFile(f); else fail(T.notImage); });
  drop.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ if(e.target===drop){ e.preventDefault(); choose(); } } }); }
function spec(){ return packSpec(); }
function reset(){ P.st={id:'none',tint:'',strength:60,scale:1,user:null}; P.err=''; P.advice=[]; P.local=false; rerender(); }
root.MMSkyPattern=Object.assign({},pure,{mount:mount,spec:spec,paintFlat:paintFlat,paint360:paint360,reset:reset,pick:pick,
  state:()=>({id:P.st.id,tint:tint(),strength:P.st.strength,scale:P.st.scale,user:P.st.user?{name:P.st.user.name,path:P.st.user.path}:null,err:P.err,advice:P.advice.slice(),local:P.local}),
  catalog:()=>P.cat,_import:importUser,_readFile:readFile});
if(doc.readyState==='loading') doc.addEventListener('DOMContentLoaded',load); else load();
})(typeof window!=='undefined'?window:globalThis);
