/* 1.8.8 clouds and Sky colours that look far away, in every sky: always on, one strength, nothing to set (modmaker/sky_distance.py: the
   same numbers and maths, name for name, and why; tests/test_188_sky_distance.py runs both). Jay: "it feels like were in a cyclindar",
   "i dont want the sky to have a slider just make it look far back like its supposed to".
   - shiftRamp: the Sky colours' change sits lower; the three picked colours stay exactly what they are.
   - isDeck layers (the Clouds effect round the sky or as a panorama) are drawn as a flat layer of cloud above a round earth: big overhead,
     smaller and flatter toward the horizon, fading into the horizon's colour.
   - isHazed layers (library clouds placed Flat) only take the horizon's colour with height.
   - everything else is drawn as before, and so is all of it when the host has it switched off (sky_dome.FAR_LOOK: setOn(false)).
   The pure part loads in node for tests; the page part at the bottom reads the host's cloud picture. */
'use strict';
(function(root){
const RAD=Math.PI/180, HAZE_ELEMENTS=['high-wisps','cumulus-bank','storm-cloud'];
const EARTH=60, TILE=5.2, HAZE_RANGE=9, HAZE_MAX=0.95, LOW_FADE=3, OPACITY=0.95, STRIPS=[[60,1],[20,2],[-1,4]];
const TURN_B=2.4, OFFSET_A=[0.5,0.37], OFFSET_B=[0.13,0.71], PATCH=0.42, PATCH_GRID=64, COLOUR_POWER=1.77, RAMP_STEP=6, PATCH_STEP=8;
const smooth=(lo,hi,v)=>{ const t=Math.min(1,Math.max(0,(v-lo)/(hi-lo))); return t*t*(3-2*t); };
const round=(v,n)=>{ const k=Math.pow(10,n); return Math.round(v*k)/k; };
/* ---- Sky colours */
function colourHeight(el){ el=Math.min(90,Math.max(0,el)); return 90*(1-Math.pow(1-el/90,COLOUR_POWER)); }
function drawnHeight(el){ el=Math.min(90,Math.max(0,el)); return 90*(1-Math.pow(1-el/90,1/COLOUR_POWER)); }
const rgb=c=>{ const n=parseInt(String(c).replace('#',''),16); return [(n>>16)&255,(n>>8)&255,n&255]; };
function rampRgb(ramp,el){ for(let i=1;i<ramp.length;i++) if(el<=ramp[i][0]){ const p=ramp[i-1], q=ramp[i], k=(el-p[0])/Math.max(1e-6,q[0]-p[0]), a=rgb(p[1]), b=rgb(q[1]); return [0,1,2].map(c=>a[c]+(b[c]-a[c])*k); }
  return rgb(ramp[ramp.length-1][1]); }
const hex=c=>'#'+c.map(v=>Math.floor(Math.min(255,Math.max(0,v))+0.5).toString(16).padStart(2,'0')).join('').toUpperCase();
function shiftRamp(ramp){ if(!Array.isArray(ramp)||!ramp.length) return ramp;
  const out=ramp.map(s=>[round(drawnHeight(+s[0]),3),String(s[1]).toUpperCase()]), first=out.map(s=>s[0]);
  for(let i=0;i<=Math.floor(90/RAMP_STEP);i++){ const el=i*RAMP_STEP; if(Math.min(...first.map(f=>Math.abs(el-f)))<0.75) continue; out.push([el,hex(rampRgb(ramp,colourHeight(el)))]); }
  return out.sort((a,b)=>a[0]-b[0]); }

/* ---- the layer of cloud */
function isDeck(L){ return !!L&&(L.src||{}).fx==='clouds'&&(L.mode==='band'||L.mode==='panorama'); }
function isHazed(L){ return !!L&&L.mode==='sticker'&&HAZE_ELEMENTS.indexOf((L.src||{}).element)>=0; }
const num=(v,d)=>{ v=+v; return isFinite(v)?v:d; };
function deck(L){ const band=L.mode==='band', size=band?Math.max(0.25,num(L.size,360)/360):1, height=band?0.6+num(L.el,12)/30:1, wide=TILE*size;
  return {height:height,wide:wide,tall:wide*Math.min(4,Math.max(0.25,num(L.stretch==null?1:L.stretch,1))),turn:num(L.az,0)+num(L.rotation,0)}; }
function ground(el,h){ h=h||1; const e=el*RAD, s=EARTH*Math.sin(e); return (Math.sqrt(s*s+2*EARTH*h+h*h)-s)*Math.cos(e); }
function haze(el,h){ return HAZE_MAX*(1-Math.exp(-Math.max(0,ground(Math.max(0,el),h||1))/HAZE_RANGE)); }
const lowFade=el=>Math.min(1,Math.max(0,el/LOW_FADE));
const wrapN=(v,n)=>((v%n)+n)%n;
function patchByte(x,y,seed){ x=wrapN(x,PATCH_GRID); y=wrapN(y,PATCH_GRID); let h=(Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(seed,2246822519))>>>0; h=Math.imul(h^(h>>>13),1274126177)>>>0; return (h^(h>>>16))&255; }
function patch(x,y,seed){ const x0=Math.floor(x), y0=Math.floor(y), fx=x-x0, fy=y-y0, a=patchByte(x0,y0,seed), b=patchByte(x0+1,y0,seed), c=patchByte(x0,y0+1,seed), d=patchByte(x0+1,y0+1,seed);
  return smooth(0.42,0.58,((a+(b-a)*fx)*(1-fy)+(c+(d-c)*fx)*fy)/255); }
const CB=Math.cos(TURN_B), SB=Math.sin(TURN_B);
function tileAt(k,az,el){ const d=ground(el,k.height), a=(az-k.turn)*RAD, x=d*Math.sin(a), y=-d*Math.cos(a), xb=x*CB-y*SB, yb=x*SB+y*CB, p=PATCH*k.wide;
  return [x/k.wide+OFFSET_A[0],y/k.tall+OFFSET_A[1],xb/k.wide+OFFSET_B[0],yb/k.tall+OFFSET_B[1],x/p+0.31,y/p+0.77]; }
function stripOf(el){ for(let i=0;i<STRIPS.length;i++) if(el>=STRIPS[i][0]) return STRIPS[i][1]; return STRIPS[STRIPS.length-1][1]; }
function footprint(k,el,W,H,rows){ const step=90/Math.max(1,H-1)/rows; return Math.max(Math.abs(ground(el-step/2,k.height)-ground(el+step/2,k.height)),Math.abs(ground(el,k.height))*2*Math.PI/W); }

/* ---- the cloud tile: {levels: [{w, h, d: premultiplied grey + alpha bytes}]} */
function levelsOf(w,h,d){ const n=2, out=[{w:w,h:h,d:d}]; while(Math.min(w,h)/2>=128&&!(w%2)&&!(h%2)){ const W=w/2, H=h/2, s=out[out.length-1].d, o=new Uint8Array(W*H*n), row=w*n;
    for(let y=0;y<H;y++) for(let x=0;x<W;x++) for(let c=0;c<n;c++){ const i=2*y*row+2*x*n+c; o[(y*W+x)*n+c]=(s[i]+s[i+n]+s[i+row]+s[i+row+n]+2)>>2; }
    w=W; h=H; out.push({w:w,h:h,d:o}); } return out; }
/* rgba: the host's tile picture (sky_distance.page_tile), the cover above the light, px wide and 2 px high */
function cloudTile(rgba,px){ const d=new Uint8Array(px*px*2), half=px*px*4; for(let i=0;i<px*px;i++){ const a=rgba[i*4]; d[i*2]=Math.round(rgba[half+i*4]*a/255); d[i*2+1]=a; } return {levels:levelsOf(px,px,d)}; }
/* ---- drawing: row(y, acc) writes one row of the dome texture body (W x H) as premultiplied RGBA 0..255, haze in it.
   opt: {W, H, horizon: [r,g,b] or null, quick: one sample per row (the small texture drawn while something moves)} */
function drawer(L,tile,opt){ const W=opt.W, H=opt.H, k=deck(L), n=2, src=L.src||{}, seed=num(src.seed,1), lv=tile.levels, top=lv.length-1, dense=Math.max(lv[0].w/k.wide,lv[0].h/k.tall);
  let col=rgb(src.colour||'#ffffff'); if(L.tint){ const t=rgb(L.tint); col=col.map((c,i)=>Math.floor((c*t[i]+127)/255)); }
  const mul=col.map(c=>c/255), sn=new Float64Array(W), cs=new Float64Array(W), GW=Math.ceil(W/PATCH_STEP), mix=new Float64Array(GW+1), buf=new Float64Array(W*n), hz=L.blend==='normal'||!L.blend?opt.horizon:null;
  for(let x=0;x<W;x++){ const a=(((x+0.5)/W-0.5)*360-k.turn)*RAD; sn[x]=Math.sin(a); cs[x]=-Math.cos(a); }
  function add(P,u,v,w,o){ const x=u*P.w-0.5, y=v*P.h-0.5, xf=Math.floor(x), yf=Math.floor(y), fx=x-xf, fy=y-yf, x0=wrapN(xf,P.w), y0=wrapN(yf,P.h), x1=x0+1===P.w?0:x0+1, y1=y0+1===P.h?0:y0+1, d=P.d;
    const a=(y0*P.w+x0)*n, b=(y0*P.w+x1)*n, c=(y1*P.w+x0)*n, e=(y1*P.w+x1)*n, wa=(1-fx)*(1-fy)*w, wb=fx*(1-fy)*w, wc=(1-fx)*fy*w, we=fx*fy*w;
    for(let i=0;i<n;i++) buf[o+i]+=d[a+i]*wa+d[b+i]*wb+d[c+i]*wc+d[e+i]*we; }
  function row(y,acc){ const el=90*(1-y/Math.max(1,H-1)), rows=opt.quick?1:stripOf(el), p=PATCH*k.wide, dm=ground(el,k.height); buf.fill(0);
    for(let g=0;g<=GW;g++){ const a=((g*PATCH_STEP/W-0.5)*360-k.turn)*RAD; mix[g]=patch(dm*Math.sin(a)/p+0.31,-dm*Math.cos(a)/p+0.77,seed); }
    for(let j=0;j<rows;j++){ const e=90*(1-(y+(j+0.5)/rows-0.5)/Math.max(1,H-1)), d=ground(e,k.height), lod=Math.min(top,Math.max(0,Math.log2(Math.max(1e-9,footprint(k,e,W,H,rows)*dense))));
      const l0=opt.quick?Math.round(lod):Math.floor(lod), f=opt.quick?0:lod-l0, P0=lv[l0], P1=f>0.004?lv[l0+1]:null, w0=(P1?1-f:1)/rows, w1=f/rows;
      for(let x=0,o=0;x<W;x++,o+=n){ const X=d*sn[x], Y=d*cs[x], g=x/PATCH_STEP, gi=g|0, m=mix[gi]+(mix[gi+1]-mix[gi])*(g-gi);
        if(m<0.996){ const u=X/k.wide+OFFSET_A[0], v=Y/k.tall+OFFSET_A[1], q=m>0.004?1-m:1; add(P0,u,v,w0*q,o); if(P1) add(P1,u,v,w1*q,o); }
        if(m>0.004){ const u=(X*CB-Y*SB)/k.wide+OFFSET_B[0], v=(X*SB+Y*CB)/k.tall+OFFSET_B[1], q=m<0.996?m:1; add(P0,u,v,w0*q,o); if(P1) add(P1,u,v,w1*q,o); } } }
    const solid=OPACITY*lowFade(el), air=haze(el,k.height), keep=solid*(1-air), z=hz?solid*air:0;
    for(let x=0,o=0,q=0;x<W;x++,o+=n,q+=4){ const a=buf[o+n-1];
      for(let c=0;c<3;c++) acc[q+c]=buf[o]*mul[c]*keep+(hz?hz[c]/255*a*z:0); acc[q+3]=a*(hz?solid:keep); } }
  return {row:row,k:k}; }

const pure={HAZE_ELEMENTS,STRIPS,colourHeight,drawnHeight,shiftRamp,rgb,rampRgb,isDeck,isHazed,deck,ground,haze,lowFade,patchByte,patch,tileAt,stripOf,footprint,cloudTile,drawer};
if(typeof module!=='undefined'&&module.exports){ module.exports=pure; return; }

/* ------------------------------------------------------------------------------------------------ page */
const doc=root.document; if(!doc) return;
function pixels(im,w,h){ const c=doc.createElement('canvas'); c.width=w; c.height=h; const g=c.getContext('2d',{willReadFrequently:true}); g.imageSmoothingQuality='high'; g.drawImage(im,0,0,w,h); return g.getImageData(0,0,w,h).data; }
function cloudTileOf(im){ const px=im.naturalWidth; return cloudTile(pixels(im,px,im.naturalHeight),px); }
let live=true;   // false when the host has it switched off
root.MMSkyDistance=Object.assign({},pure,{cloudTileOf:cloudTileOf,on:()=>live,setOn:v=>{ live=!!v; }});
})(typeof window!=='undefined'?window:globalThis);
