/* ModMaker preview sim: TEXTURES. Order: (1) host getPreviewTextures() = textures read at runtime from the buyer's own game
   install (never shipped); (2) the ORIGINAL lookalike set, assets/ptfx-lookalike/manifest.json (own work); (3) a procedural
   placeholder per name, so the sim always runs (file:// pages that cannot read the manifest or upload file images to WebGL).
   Cells are sampled by grid position (cols/rows), never by pixel cells: 1024/6, 2048/6 and 512/7 are fractional. */
'use strict';
(function(){
const BASE='assets/ptfx-lookalike/';
const EMBEDDED={"ptfx_smoke_billow_anim_rgba":{"file":"mm_lookalike_smoke_billow_anim.png","size":[1024,1024],"grid":{"cols":6,"rows":6}},"ptfx_smoke_sheet_6":{"file":"mm_lookalike_smoke_sheet_6.png","size":[2048,2048],"grid":{"cols":6,"rows":6}},"ptfx_glow_rgb":{"file":"mm_lookalike_glow_rgb.png","size":[512,512],"grid":{"cols":2,"rows":2}},"ptfx_sparks":{"file":"mm_lookalike_sparks.png","size":[128,128],"grid":{"cols":2,"rows":2}},"ptfx_blood_spray":{"file":"mm_lookalike_blood_spray.png","size":[512,512],"grid":{"cols":7,"rows":7}},"ptfx_water_dripping_rgb":{"file":"mm_lookalike_water_dripping_rgb.png","size":[64,256],"grid":{"cols":4,"rows":1}},"ptfx_water_splash_kick":{"file":"mm_lookalike_water_splash_kick.png","size":[512,1024],"grid":{"cols":6,"rows":6}},"ptfx_water_jets":{"file":"mm_lookalike_water_jets.png","size":[256,512],"grid":{"cols":2,"rows":2}}}; // copy of manifest.json (name -> file, size, grid) for pages that cannot fetch JSON (file://)
function loadImg(src){ return new Promise((ok,no)=>{ const im=new Image(); im.onload=()=>ok(im); im.onerror=()=>no(new Error('image failed: '+String(src).slice(0,60))); im.src=src; }); }
async function loadManifest(){ // the page CSP has connect-src 'none' (no fetch), so the sim uses this copy; qa.js checks it equals manifest.json
  return {map:EMBEDDED,source:'embedded copy of manifest.json'};
}
const phCache=new Map();
function placeholder(name,grid){ // procedural stand-in: soft blobs / streaks per cell. Reused: a new canvas per miss was a leak.
  grid=grid||{cols:1,rows:1}; const pid=String(name)+'|'+grid.cols+'x'+grid.rows; if(phCache.has(pid)) return phCache.get(pid);
  const N=256, c=document.createElement('canvas'); c.width=N*grid.cols>1024?1024:N*grid.cols; c.height=Math.round(c.width/grid.cols*grid.rows);
  const x=c.getContext('2d'), cw=c.width/grid.cols, ch=c.height/grid.rows;
  for(let j=0;j<grid.rows;j++) for(let i=0;i<grid.cols;i++){ const cx=(i+.5)*cw, cy=(j+.5)*ch;
    if(/spark|jets/.test(name)){ const g=x.createLinearGradient(cx,j*ch,cx,(j+1)*ch); g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle=g; x.fillRect(cx-cw*.08,j*ch,cw*.16,ch); }
    else { const g=x.createRadialGradient(cx,cy,0,cx,cy,Math.min(cw,ch)*.48); g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(.5,'rgba(255,255,255,.45)'); g.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle=g; x.fillRect(i*cw,j*ch,cw,ch); } }
  phCache.set(pid,c); return c;
}
function whiteMask(im){ // tint: RGB becomes luminance, alpha stays, so DiffuseMode 4 keeps the bevel
  const w=im.width||im.naturalWidth||1, h=im.height||im.naturalHeight||1, c=document.createElement('canvas'); c.width=w; c.height=h;
  const x=c.getContext('2d'); x.drawImage(im,0,0,w,h);
  try{ const d=x.getImageData(0,0,w,h); for(let i=0;i<d.data.length;i+=4){ const L=Math.round(0.2126*d.data[i]+0.7152*d.data[i+1]+0.0722*d.data[i+2]); d.data[i]=d.data[i+1]=d.data[i+2]=L; } x.putImageData(d,0,0); return c; }catch(e){ return im; } }
function paper(r,g,b){ const lo=Math.min(r,g,b), hi=Math.max(r,g,b); return lo>=230 && (hi-lo)<=18; }
function repairRim(im){ // keep-picture export: a white edge takes the nearest picture colour; clear pixels keep alpha 0
  const w=im.width||im.naturalWidth||1, h=im.height||im.naturalHeight||1, c=document.createElement('canvas'); c.width=w; c.height=h;
  const x=c.getContext('2d'); x.drawImage(im,0,0,w,h);
  try{
    const d=x.getImageData(0,0,w,h), a=d.data, n=w*h, colour=new Int32Array(n); colour.fill(-1); const q=[];
    for(let y=0;y<h;y++) for(let x0=0;x0<w;x0++){ const i=(y*w+x0)*4; if(a[i+3]>=24 && !paper(a[i],a[i+1],a[i+2])){ colour[y*w+x0]=i; q.push(y*w+x0); } }
    if(!q.length) return im;
    for(let head=0; head<q.length; head++){ const p=q[head], rgb=colour[p], px=p%w, py=(p/w)|0;
      const nxt=[[px+1,py],[px-1,py],[px,py+1],[px,py-1]];
      for(let k=0;k<4;k++){ const nx=nxt[k][0], ny=nxt[k][1]; if(nx<0||ny<0||nx>=w||ny>=h) continue; const j=ny*w+nx; if(colour[j]!==-1) continue; colour[j]=rgb; q.push(j); } }
    for(let y=0;y<h;y++) for(let x0=0;x0<w;x0++){ const src=colour[y*w+x0]; if(src<0) continue; const i=(y*w+x0)*4;
      if(a[i+3]<24){ a[i]=a[src]; a[i+1]=a[src+1]; a[i+2]=a[src+2]; continue; }
      if(!paper(a[i],a[i+1],a[i+2])) continue;
      let edge=false;
      for(let dy=-2;dy<=2 && !edge;dy++) for(let dx=-2;dx<=2;dx++){ const nx=x0+dx, ny=y+dy; if(nx<0||ny<0||nx>=w||ny>=h||a[(ny*w+nx)*4+3]<24){ edge=true; break; } }
      if(edge){ a[i]=a[src]; a[i+1]=a[src+1]; a[i+2]=a[src+2]; } }
    x.putImageData(d,0,0); return c;
  }catch(e){ return im; } }
async function atlasFromFrames(urls){ // add-on pack frames (data URLs) -> 2x2 atlas canvas
  const ims=await Promise.all(urls.slice(0,4).map(loadImg)); const S=ims[0].width||64, c=document.createElement('canvas'); c.width=c.height=S*2;
  const x=c.getContext('2d'); ims.forEach((im,i)=>x.drawImage(im,(i%2)*S,Math.floor(i/2)*S,S,S)); return c;
}
/* TextureSet: get(key) -> {src: image|canvas, grid, origin:'game'|'lookalike'|'placeholder'|'pack'|'user'} or null while loading */
function TextureSet(opts){
  const cache=new Map(), pending=new Map(); let host=null, manifest=null; const onReady=opts&&opts.onReady||(()=>{});
  const ready=(async()=>{ manifest=await loadManifest();
    try{ if(opts&&opts.getHostTextures){ const h=await opts.getHostTextures(); if(h&&typeof h==='object') host=h.textures||h; } }catch(e){ host=null; } })();
  async function load(key,hint){
    await ready; hint=hint||{};
    if(key.startsWith('realfx:')){ const kp=key.split(':'), nm=kp.slice(kp.length>2?2:1).join(':'); /* 'realfx:<cache>:<name>' or the page's 'realfx:<name>' */ if(hint.src){ try{ return {src:await loadImg(hint.src),grid:hint.grid||{cols:1,rows:1},origin:'game'}; }catch(e){} } key=nm; } // real-fx hook 3
    // lib: is a texture-library shape (Marbles white mask or Confetti colour). It is a page
    // picture, same as shape: and marblelook:, not a name in the lookalike manifest.
    if(key==='sign'||key.startsWith('sign-fb:')||key.startsWith('extra:')||key.startsWith('shape:')||key.startsWith('marblelook:')||key.startsWith('lib:')||key.startsWith('tl:')){ if(!hint.src) return null; try{ let src=await loadImg(hint.src); if(hint.mask) src=whiteMask(src); else if(key.startsWith('lib:')||key.startsWith('tl:')) src=repairRim(src); return {src,grid:hint.grid||{cols:1,rows:1},origin:'user'}; }catch(e){
      return key.startsWith('lib:')?{src:placeholder(key),grid:{cols:1,rows:1},origin:'placeholder'}:null; } }   // 1.8.8: a picture that cannot be read leaves the plain pieces, not an empty burst
    if(key.startsWith('addon:')){ const fr=(window.ADDON_SPRITES||{})[key.slice(6)]||[]; if(!fr.length) return {src:placeholder(key),grid:{cols:1,rows:1},origin:'placeholder'};
      return {src:await atlasFromFrames(fr),grid:{cols:2,rows:2},origin:'pack'}; }
    const m=manifest.map[key], grid=(hint.grid)||(m&&m.grid)||{cols:1,rows:1};
    const h=host&&host[key]; if(h){ const u=typeof h==='string'?h:h.url; try{ return {src:await loadImg(u),grid:(h.grid)||grid,origin:'game'}; }catch(e){} }
    if(m){ try{ return {src:await loadImg(BASE+m.file),grid,origin:'lookalike'}; }catch(e){} }
    return {src:placeholder(key,grid),grid,origin:'placeholder'};
  }
  const CACHE_CAP=48, blocked=new Set();
  function asPlaceholder(key,t){ const grid=(t&&t.grid)||{cols:1,rows:1}; return {src:placeholder(key,grid),grid,origin:'placeholder'}; }
  function remember(id,t){ const key=id.split('|')[0]; if(blocked.has(key)) t=asPlaceholder(key,t); if(cache.has(id)) cache.delete(id); cache.set(id,t); while(cache.size>CACHE_CAP) cache.delete(cache.keys().next().value); }
  const brief=s=>{ s=String(s||''); return s.length>64?s.length+':'+s.slice(-32):s; }, idOf=(key,hint)=>brief(key)+'|'+(hint&&hint.src?brief(hint.src):'')+(hint&&hint.mask?'|mask':'');
  return {
    // 1.9.2: true while its picture is on its way (asks for it when nobody has); false when it is there or can not be had
    loading(key,hint){ return !this.get(key,hint)&&!cache.has(idOf(key,hint)); },
    ready, get(key,hint){ const id=idOf(key,hint); if(cache.has(id)){ const hit=cache.get(id); cache.delete(id); cache.set(id,hit); return hit; }
      // 1.9.2: a finished effect brings its loaded pictures along (realfx-preview.js): drawn in this frame, not after another load from disk
      if(hint&&hint.img&&hint.img.naturalWidth>0&&key.startsWith('realfx:')){ remember(id,{src:hint.img,grid:hint.grid||{cols:1,rows:1},origin:'game'}); return cache.get(id); }
      if(!pending.has(id)) pending.set(id,load(key,hint).then(t=>{ remember(id,t); onReady(key,t); return t; },()=>{ remember(id,null); return null; })); return null; },
    placeholder, info(){ const o={}; cache.forEach((t,k)=>{ o[k.split('|')[0]]=t?t.origin:'missing'; }); return {manifest:manifest&&manifest.source,host:!!host,textures:o}; },
    async reloadHost(){ cache.clear(); try{ if(opts&&opts.getHostTextures){ const h=await opts.getHostTextures(); if(h&&typeof h==='object') host=h.textures||h; } }catch(e){ host=null; } onReady(); return !!host; },
    markPlaceholder(key){ blocked.add(key); for(const [k,t] of [...cache]) if(k.split('|')[0]===key) cache.set(k,asPlaceholder(key,t)); }
  };
}
window.MMSimTextures={TextureSet,placeholder,EMBEDDED};
})();
