/* Real GTA sky behind the city. Textures live in assets/sky-real/ (see assets.json).
   Timecycle colours are linear HDR: colour * intensity * sky_hdr, then a Reinhard
   curve and an sRGB encode. Missing files are skipped. The sun is a soft glow, not a disc. */
'use strict';
(function(){
const ROOTS=['../../assets/sky-real/','assets/sky-real/'];
const KEYS={bright:'bright_stock_extrasunny_12h', dark:'dark_modmaker_d-e0_12h', night:'dark_modmaker_d-e0_0h'};
let manifest=null, values=null, images={}, domeImg=null, started=false, shadeCache={};

function hexRgb(hex){
  hex=String(hex||'#000').replace('#','');
  if(hex.length===3) hex=hex.split('').map(function(c){ return c+c; }).join('');
  const n=parseInt(hex,16);
  if(!isFinite(n)) return [1,1,1];
  return [((n>>16)&255)/255, ((n>>8)&255)/255, (n&255)/255];
}
function clamp01(n){ n=+n||0; return n<0?0:n>1?1:n; }
function mix(a,b,t){ return a.map(function(v,i){ return v+(b[i]-v)*t; }); }
function css(rgb, a){
  const c=(rgb||[0,0,0]).map(function(v){ return Math.max(0, Math.min(255, Math.round((+v||0)*255))); });
  return a==null?'rgb('+c.join(',')+')':'rgba('+c.join(',')+','+a+')';
}
function bytes(rgb){ return (rgb||[0,0,0]).map(function(v){ return Math.max(0, Math.min(255, Math.round((+v||0)*255))); }); }
function chan(block, name){
  if(!block) return null;
  const r=block[name+'_r'], g=block[name+'_g'], b=block[name+'_b'];
  if(r==null||g==null||b==null) return null;
  return [+r,+g,+b];
}
function num(block, name, fallback){
  const v=block&&+block[name];
  return isFinite(v)?v:fallback;
}
function on(Q,id){ const L=Q&&Q.layers&&Q.layers[id]; return !!(L&&L.on); }
function pack(key){ return values&&values[key]&&values[key].GLOBAL||null; }
function blockFor(Q){ return pack(Q&&Q.base==='dark'?KEYS.dark:KEYS.bright); }
function nightBlock(){ return pack(KEYS.night)||pack(KEYS.dark); }
function srgb(x){
  x=clamp01(x);
  return x<=0.0031308?12.92*x:1.055*Math.pow(x, 1/2.4)-0.055;
}
function tonemap(rgb){
  return (rgb||[0,0,0]).map(function(v){
    const x=Math.max(0, +v||0);
    return srgb(x/(1+x));
  });
}
function lit(block, name, hdrName){
  const c=chan(block, name)||[0,0,0];
  const inten=num(block, name+'_inten', 1);
  const hdr=num(block, hdrName||'sky_hdr', 1);
  return c.map(function(v){ return v*inten*hdr; });
}
/* One curve per channel, fitted to stock noon linears (colour * intensity * sky_hdr).
   1 - exp(-k * x^0.27). A sky_hdr of 0 stays black. No stored sample colours. */
const CURVE_G=0.27;
const CURVE_K=[1.2520, 1.0743, 1.3496];
const HORIZON_AT=0.40;
const STOCK={
  zen:[0.0412,0.2057,0.3821], zI:0.02,
  tr:[0.1509,0.3313,0.6724], tI:0.1698,
  az:[0.3289,0.5215,0.9395], aI:0.5723,
  hdr:38, sunHdr:255
};
function curve(x, i){
  x=Math.max(0, +x||0);
  return 1-Math.exp(-CURVE_K[i]*Math.pow(x, CURVE_G));
}
function show(rgb){
  return rgb.map(function(v, i){ return curve(v, i); });
}
function skyExport(Q){
  const sky=Q&&Q.layers&&Q.layers.sky;
  const bright=sky?Math.max(0, +sky.bright||0):0;
  const hdr=(bright/40)*38;
  const stockCol=sky&&String(sky.col||'').toUpperCase()==='#346781';
  const dark=Q&&Q.base==='dark';
  if(!sky||!sky.on){
    return {zen:[0.02,0.02,0.02], tr:[0.02,0.02,0.02], az:[0.02,0.02,0.02], zI:1, tI:1, aI:1, hdr:0,
      fog:dark?[0.012*0.1,0.051*0.1,0.12*0.1]:[0,0,0], sunHdr:0, sunOn:false};
  }
  if(!dark&&stockCol&&Math.abs(bright-40)<0.5){
    return {zen:STOCK.zen.slice(), tr:STOCK.tr.slice(), az:STOCK.az.slice(), zI:STOCK.zI, tI:STOCK.tI, aI:STOCK.aI,
      hdr:STOCK.hdr, fog:[0,0,0], sunHdr:STOCK.sunHdr, sunOn:!on(Q,'sun')};
  }
  if(!dark&&stockCol){
    return {zen:STOCK.zen.slice(), tr:STOCK.tr.slice(), az:STOCK.az.slice(), zI:STOCK.zI, tI:STOCK.tI, aI:STOCK.aI,
      hdr:hdr, fog:[0,0,0], sunHdr:on(Q,'sun')?0:STOCK.sunHdr, sunOn:!on(Q,'sun')};
  }
  const rgb=hexRgb(sky.col);
  return {zen:rgb.slice(), tr:rgb.slice(), az:rgb.slice(), zI:1, tI:1, aI:1, hdr:hdr,
    fog:dark?[0.012*0.1,0.051*0.1,0.12*0.1]:[0,0,0], sunHdr:(dark||on(Q,'sun'))?0:STOCK.sunHdr, sunOn:!(dark||on(Q,'sun'))};
}
function skyLinear(w, t){
  const z=w.zen.map(function(v){ return v*w.zI*w.hdr; });
  const h=w.az.map(function(v){ return v*w.aI*w.hdr; });
  // Hold the zenith through the top 8% so a y0–6% sample stays the zenith colour.
  if(t<=0.08) return z;
  const u=Math.min(1, Math.max(0, (t-0.08)/0.32));
  const shaped=Math.pow(u, 1.4);
  return mix(z, h, shaped);
}
function skyAt(Q, block, canvasT){
  const w=skyExport(Q);
  let col=show(skyLinear(w, Math.max(0, canvasT)));
  if(block) col=mix(col, tonemap(lit(block,'sky_zenith_col')), 0);
  if(on(Q,'sunset')&&canvasT>0.2){
    const west=hexRgb(Q.layers.sunset.col).map(function(v){ return v*w.aI*Math.max(w.hdr, 1); });
    col=mix(col, show(west), 0.82*Math.min(1,(canvasT-0.2)/(HORIZON_AT-0.2)));
  }
  return col;
}
function cloudBlock(Q){
  if(Q&&(Q.base==='dark'||(on(Q,'hats')&&Q.layers.hats.hats==='dark'))) return nightBlock()||blockFor(Q);
  return blockFor(Q);
}
function cloudVectors(block){
  const hdr=num(block, 'sky_cloud_hdr', 1);
  const overall=num(block, 'sky_cloud_overall_strength', 1)*num(block, 'sky_cloud_overall_color', 1);
  const mid=(chan(block, 'sky_cloud_mid_col')||[0.5,0.5,0.5]).map(function(v){ return v*hdr*overall; });
  const base=(chan(block, 'sky_cloud_base_col')||mid).map(function(v){ return v*num(block, 'sky_cloud_base_strength', 1)*hdr*overall; });
  const sh=num(block, 'sky_cloud_shadow_strength', 0);
  const shadow=(chan(block, 'sky_cloud_shadow_col')||[0,0,0]).map(function(v){ return v*Math.max(0, sh)*hdr*overall; });
  const lift=sh<0?1-sh*0.45:1;
  const edge=num(block, 'sky_cloud_edge_strength', 0);
  const moon=(chan(block, 'sky_moon_col')||[1,1,1]).map(function(v){ return v*num(block, 'sky_moon_scatter_inten', 0)*0.02*hdr; });
  return {mid:mid, base:base, shadow:shadow, lift:lift, edge:edge, moon:moon, sh:sh};
}
function shadeHat(img, mode){
  const key=img.src+'|'+mode;
  if(shadeCache[key]) return shadeCache[key];
  const w=Math.min(640, img.width||640), h=Math.max(1, Math.round((img.height||160)*(w/(img.width||w))));
  const c=document.createElement('canvas'); c.width=w; c.height=h;
  const g=c.getContext('2d');
  g.drawImage(img, 0, 0, w, h);
  const data=g.getImageData(0,0,w,h), d=data.data;
  const body=mode==='bright'?[248,250,252]:[28,36,52];
  const rim=mode==='bright'?[255,255,255]:[186,206,232];
  for(let i=0;i<d.length;i+=4){
    const a=d[i+3]/255;
    if(a<0.02){ d[i+3]=0; continue; }
    const edge=Math.pow(1-a, mode==='bright'?0.65:1.15);
    const col=mix(body.map(function(v){ return v/255; }), rim.map(function(v){ return v/255; }), mode==='bright'?edge*0.35:edge*0.9);
    d[i]=Math.round(col[0]*255); d[i+1]=Math.round(col[1]*255); d[i+2]=Math.round(col[2]*255);
    d[i+3]=Math.round(Math.min(1, a*(mode==='bright'?0.85:1))*255);
  }
  g.putImageData(data, 0, 0);
  shadeCache[key]=c;
  return c;
}
function tintHat(img, tint){
  const key=(img.src||img.width)+'|'+tint.join(',');
  if(shadeCache[key]) return shadeCache[key];
  const c=document.createElement('canvas'); c.width=img.width; c.height=img.height;
  const g=c.getContext('2d');
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation='source-atop';
  g.fillStyle=css(tint);
  g.fillRect(0, 0, c.width, c.height);
  shadeCache[key]=c;
  return c;
}
function hatImages(){
  return (manifest&&manifest.textures||[]).filter(function(t){ return t&&/cloudhat_/.test(t.file||'')&&images[t.file]; }).map(function(t){ return images[t.file]; });
}
function texByRole(role){
  const row=(manifest&&manifest.textures||[]).find(function(t){ return t&&(t.texture===role||(t.layer||'').indexOf(role)>=0); });
  return row&&images[row.file]||null;
}
function paintSky(g, w, h, Q){
  const block=blockFor(Q);
  const grd=g.createLinearGradient(0,0,0,h);
  [0, 0.06, 0.15, 0.22, 0.38, HORIZON_AT, 1].forEach(function(t){ grd.addColorStop(t, css(skyAt(Q, block, t))); });
  g.fillStyle=grd; g.fillRect(0,0,w,h);
}
let starMap=null;
function starField(star){
  if(starMap&&starMap.src===star.src) return starMap;
  const src=document.createElement('canvas'); src.width=star.width; src.height=star.height;
  const sg=src.getContext('2d');
  sg.drawImage(star, 0, 0);
  const data=sg.getImageData(0,0,star.width,star.height).data, dots=[];
  for(let y=0;y<star.height;y++) for(let x=0;x<star.width;x++){
    const a=data[(y*star.width+x)*4+3];
    if(a>90) dots.push([x/star.width, y/star.height, a]);
  }
  starMap={src:star.src, dots:dots};
  return starMap;
}
function starsIten(Q){
  const dome=on(Q,'dome'), stars=on(Q,'stars');
  if(dome){
    if(!stars) return 2.27;
    const dens=clamp01((+Q.layers.stars.dens||0)/100);
    return 2.27+dens*(8-2.27);
  }
  if(!stars) return null;
  return Math.max(0, (+Q.layers.stars.dens||0)/100);
}
function paintStars(){
  // The preview does not draw stars. The pack still writes sky_stars_iten onto starfield.
}
function paintHats(g, w, h, Q){
  if(!on(Q,'hats')||Q.layers.hats.hats==='off') return;
  const hats=hatImages();
  if(!hats.length) return;
  const dark=Q.base==='dark'||Q.layers.hats.hats==='dark';
  const dens=on(Q,'clouds')?clamp01((+Q.layers.clouds.dens||0)/100):0.62;
  const tint=on(Q,'clouds')?hexRgb(Q.layers.clouds.col):null;
  if(dens<0.02) return;
  const streaks=hats.filter(function(img){ return /wispy|horizon|stripey/.test(img.src||''); });
  const puffs=hats.filter(function(img){ return /puff|cloudy|trial/.test(img.src||''); });
  const use=(streaks.length?streaks:hats).concat(dens>0.55?puffs.slice(0,1):[]);
  const skyTop=h*0.08;
  g.save();
  use.forEach(function(img, i){
    const shaded=shadeHat(img, dark?'dark':'bright');
    const y=skyTop+h*0.06*i;
    const hh=Math.max(18, h*(0.05+dens*0.16));
    g.globalAlpha=0.08+dens*0.9;
    g.drawImage(tint?tintHat(shaded, tint):shaded, -w*0.04, y, w*1.08, hh);
  });
  g.restore();
}
function paintMoon(g, w, h, Q){
  if(Q.base!=='dark'||!on(Q,'moon')) return;
  const moon=texByRole('moon-new');
  if(!moon) return;
  const sizeRaw=Q.layers.moon.size, densRaw=Q.layers.moon.dens;
  const sizeNum=sizeRaw==null||sizeRaw===''?50:+sizeRaw;
  const densNum=densRaw==null||densRaw===''?50:+densRaw;
  if(!(sizeNum>0)||!(densNum>0)) return;
  const disc=(sizeNum/100)*6;
  const bright=clamp01(densNum/100);
  const side=Math.max(0, (disc/6)*Math.min(w,h)*0.18);
  const key=moon.src+'|detail';
  let tmp=shadeCache[key];
  if(!tmp){
    tmp=document.createElement('canvas'); tmp.width=moon.width; tmp.height=moon.height;
    const tg=tmp.getContext('2d');
    tg.drawImage(moon, 0, 0);
    const data=tg.getImageData(0,0,tmp.width,tmp.height), d=data.data;
    for(let i=0;i<d.length;i+=4){
      if(d[i+3]<8) continue;
      const lum=Math.max(d[i], d[i+1], d[i+2])/205;
      const k=0.62+0.55*lum;
      d[i]=Math.min(255, Math.round(198*k));
      d[i+1]=Math.min(255, Math.round(216*k));
      d[i+2]=Math.min(255, Math.round(248*k));
    }
    tg.putImageData(data, 0, 0);
    shadeCache[key]=tmp;
  }
  g.save();
  g.globalAlpha=0.82+bright*0.18;
  g.drawImage(tmp, w*0.2, h*0.06, side, side);
  g.restore();
}
function paintSun(g, w, h, Q){
  const wri=skyExport(Q);
  if(!wri.sunOn||!(wri.sunHdr>0)) return;
  const gain=Math.min(1, wri.sunHdr/255);
  const glow=[1.0, 0.86, 0.45];
  const rad=Math.min(w,h)*0.42;
  const rg=g.createRadialGradient(w*0.72, h*0.12, rad*0.02, w*0.72, h*0.16, rad);
  rg.addColorStop(0, css(glow, 0.72*gain));
  rg.addColorStop(0.35, css(glow, 0.28*gain));
  rg.addColorStop(1, css(glow, 0));
  g.fillStyle=rg;
  g.fillRect(0, 0, w, h*0.55);
}
function paintHaze(g, w, h, Q){
  if(!on(Q,'haze')) return;
  const block=blockFor(Q);
  const fog=chan(block, 'fog_col')||[0.9,0.87,0.72];
  const hdr=num(block, 'fog_hdr', 1);
  const col=tonemap(fog.map(function(v){ return v*hdr; }));
  const dens=clamp01((+Q.layers.haze.dens||0)/100);
  g.fillStyle=css(col, dens*0.12);
  g.fillRect(0,0,w,h);
}
function paintTagStars(g, w, h){
  // Plain dots above the horizon band. The city scene stays the preview photo.
  const dots=[[0.07,0.05,1.1],[0.15,0.12,0.7],[0.23,0.04,1],[0.31,0.1,0.6],[0.4,0.06,1.2],[0.48,0.14,0.7],[0.57,0.04,1],[0.66,0.11,0.8],[0.74,0.05,1.3],[0.83,0.1,0.7],[0.91,0.04,0.9],[0.12,0.2,0.5],[0.36,0.18,0.6],[0.62,0.19,0.5],[0.86,0.17,0.7]];
  g.save();
  g.fillStyle='#fff';
  dots.forEach(function(d){
    const y=d[1]*h;
    if(y>h*0.32) return;
    g.globalAlpha=0.55+(d[2]%1)*0.4;
    g.fillRect(d[0]*w, y, d[2], d[2]);
  });
  g.restore();
}
/* Where one tag sits, in degrees. The same sums as tag_box in modmaker/sky_ring.py. */
const TAG_TOP_DEG=38;
function tagBox(aspect, tag){
  const T=tag||{};
  const lim=function(v, lo, hi, d){ v=+v; return isFinite(v)?Math.min(hi, Math.max(lo, v)):d; };
  const count=+T.count===8?8:4, slot=360/count;
  const bottom=lim(T.bottom, 0, 30, 5);
  let wide=slot*lim(T.width, 0.2, 0.95, 0.82), tall=wide/Math.max(aspect, 0.05);
  const room=TAG_TOP_DEG-bottom;
  if(tall>room){ tall=room; wide=tall*aspect; }
  return {count:count, slot:slot, wide:wide, tall:tall, bottom:bottom, top:bottom+tall, gap:slot-wide};
}
/* What the page sends to the pack, as the preview uses it. The same names as modmaker/sky_tune.py.
   A Dark sky is black, so Sky brightness and Colour strength only count there with custom colours. */
function tagOf(Q){
  const T=Q&&Q.tag||{};
  const part=function(v, lo, hi){ v=+v; return isFinite(v)?Math.min(hi, Math.max(lo, v/100)):1; };
  const look=T.look==='sunset'||T.look==='dark'?T.look:'day', custom=!!T.custom, sky=look!=='dark'||custom;
  return {look:look, count:T.count, width:(+T.size||82)/100, bottom:+T.height||0, stars:T.stars!==false,
    opacity:T.opacity==null?1:part(T.opacity, 0.1, 1), glow:T.glow==null?1:part(T.glow, 0.25, 2), tint:T.tintOn&&T.tint?T.tint:'',
    skyBright:sky&&T.skyBright!=null?part(T.skyBright, 0.5, 2):1, skyColour:sky&&T.skyColour!=null?part(T.skyColour, 0, 2):1,
    ground:T.ground==null?1:part(T.ground, 0.5, 2),
    skyTop:custom&&T.skyTop?T.skyTop:'', skyHorizon:custom&&T.skyHorizon?T.skyHorizon:''};
}
/* The look is a wash over the sky part of the preview photo: [place 0..1, rgb 0..1, alpha].
   Day with nothing changed adds nothing. Custom colours take the place of the look's colours
   (a Dark sky stays dim). Colour strength moves each colour away from or towards its own grey. */
function lookStops(T){
  let stops=[];
  if(T.look==='dark') stops=[[0,[3/255,5/255,14/255],0.94],[1,[8/255,14/255,34/255],0.86]];
  else if(T.look==='sunset') stops=[[0,[70/255,90/255,150/255],0.45],[0.6,[240/255,150/255,80/255],0.55],[1,[1,190/255,110/255],0.7]];
  if(T.skyTop||T.skyHorizon){
    const top=hexRgb(T.skyTop||T.skyHorizon), low=hexRgb(T.skyHorizon||T.skyTop), dim=T.look==='dark'?0.35:1, a=T.look==='dark'?0.93:0.8;
    stops=[[0, top.map(function(v){ return v*dim; }), a],[1, low.map(function(v){ return v*dim; }), a]];
  }
  const s=T.skyColour;
  if(s!==1&&!stops.length) stops=s>1?[[0,[0.1,0.36,0.9],(s-1)*0.4],[1,[0.35,0.62,1],(s-1)*0.3]]:[[0,[0.55,0.6,0.66],(1-s)*0.7],[1,[0.72,0.75,0.78],(1-s)*0.7]];
  else if(s!==1) stops=stops.map(function(row){
    const grey=0.299*row[1][0]+0.587*row[1][1]+0.114*row[1][2];
    return [row[0], row[1].map(function(v){ return clamp01(grey+(v-grey)*s); }), row[2]];
  });
  return stops;
}
function paintLook(g, w, h, T){
  const y=h*horizonY(w, h), stops=lookStops(T);
  if(stops.length){
    const wash=g.createLinearGradient(0, 0, 0, y);
    stops.forEach(function(row){ wash.addColorStop(row[0], css(row[1], row[2])); });
    g.fillStyle=wash;
    g.fillRect(0, 0, w, y);
  }
  // Sky brightness: lighter or darker over the sky only. Ground brightness: the same below the horizon.
  [[T.skyBright, 0, y, 0.35, 0.7],[T.ground, y, h-y, 0.3, 0.75]].forEach(function(row){
    const v=row[0]; if(v===1) return;
    g.fillStyle=v>1?'rgba(255,255,255,'+((v-1)*row[3]).toFixed(3)+')':'rgba(0,0,0,'+((1-v)*row[4]).toFixed(3)+')';
    g.fillRect(0, row[1], w, row[2]);
  });
}
/* The preview is the whole horizon unrolled: 360 degrees across, the same scale up and down.
   The horizon is where the scene's ground starts. The scene is 904 x 700 with its ground from
   470 down (W, H and HORIZON in preview-scene.js), scaled to cover the stage. */
function horizonY(w, h){ const s=Math.max(w/904, h/700); return Math.min(0.9, Math.max(0.3, ((h-700*s)/2+470*s)/h)); }
function tagRects(w, h, aspect, tag){
  const B=tagBox(aspect, tag), ppd=w/360, y0=h*horizonY(w, h), out=[];
  for(let i=0;i<B.count;i++) out.push({x:(i*B.slot+B.gap/2)*ppd, y:y0-B.top*ppd, w:B.wide*ppd, h:B.tall*ppd});
  return out;
}
/* The picture multiplied by the tint, like the pack's colour sheet. Its own alpha is kept. */
function tintedTag(img, tint){
  if(!tint) return img;
  const key='tag|'+img.src+'|'+tint;
  if(shadeCache[key]) return shadeCache[key];
  const c=document.createElement('canvas'); c.width=img.naturalWidth; c.height=img.naturalHeight;
  const g=c.getContext('2d');
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation='multiply'; g.fillStyle=tint; g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation='destination-in'; g.drawImage(img, 0, 0);
  shadeCache[key]=c;
  return c;
}
function paintCloudTag(g, w, h, Q){
  if(!(domeImg&&domeImg.complete&&domeImg.naturalWidth)) return;
  const T=tagOf(Q), rects=tagRects(w, h, domeImg.naturalWidth/domeImg.naturalHeight, T), pic=tintedTag(domeImg, T.tint);
  g.save();
  g.globalAlpha=T.opacity;
  if(T.glow!==1) g.filter='brightness('+(0.5+0.5*T.glow).toFixed(2)+')';
  rects.forEach(function(r){ g.drawImage(pic, r.x, r.y, r.w, r.h); });
  g.restore();
}
/* 1.8.6: with the Sky dome live the sky is the card's three colours, solid, as the pack bakes them (not the stock photo with a
   wash over it), straight up at the top edge and the horizon at the ground, the scale paintFlat draws the dome picture on */
function domeSky(){ const D=window.MMSkyDome; try{ const r=D&&D.isLive&&D.isLive()&&D.backdrop?D.backdrop():null; return Array.isArray(r)&&r.length?r:null; }catch(e){ return null; } }
function paintRamp(g, w, h, y, ramp){ const wash=g.createLinearGradient(0, 0, 0, y), P=window.MMSkyPack, glow=P&&P.glowCss?P.glowCss():'';
  ramp.forEach(function(r){ wash.addColorStop(Math.min(1,Math.max(0,1-r[0]/90)), r[1]); });
  g.save(); if(glow) g.filter=glow; g.fillStyle=wash; g.fillRect(0, 0, w, Math.ceil(y)); g.restore();
  // the 360 view's day ground under it (a solid sky would cut the Blood FX ped behind this canvas off at the horizon)
  const S=window.MMSceneThemes, e=S&&S.LOOKS&&S.LOOKS.day&&S.LOOKS.day.ground; if(!e) return;
  const low=g.createLinearGradient(0, y, 0, h); low.addColorStop(0, e[0]); low.addColorStop(1, e[1]); g.fillStyle=low; g.fillRect(0, Math.floor(y), w, h); }
function paint(canvas, Q){
  if(!canvas||!canvas.getContext||!Q) return;
  // 1.8.6: as many pixels as the screen has (a 150 % Windows scale drew this at two thirds and stretched it)
  const w=canvas.clientWidth||640, h=canvas.clientHeight||360, dpr=window.devicePixelRatio||1, g=canvas.getContext('2d');
  canvas.width=Math.round(w*dpr); canvas.height=Math.round(h*dpr); if(dpr!==1) g.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
  g.clearRect(0,0,w,h);
  const T=tagOf(Q), sky=domeSky();
  if(sky) paintRamp(g, w, h, h*horizonY(w, h), sky); else paintLook(g, w, h, T);
  // Stars only show in a dark sky. Day and Sunset are daytime skies.
  if(!sky&&T.stars&&T.look==='dark') paintTagStars(g, w, h);
  if(window.MMSkyPattern) MMSkyPattern.paintFlat(g, w, h, T, h*horizonY(w, h)); // 1.7.6 Sky pattern (draws nothing when none)
  if(window.MMSkyPack&&window.MMSkyPack.paintFlat) window.MMSkyPack.paintFlat(g, w, h, h*horizonY(w, h)); // 1.8.1 Sky dome + Graphics Pack layers
  paintCloudTag(g, w, h, Q);
}
function sample(Q){
  const block=blockFor(Q);
  return {
    top:bytes(skyAt(Q, block, 0)),
    mid:bytes(skyAt(Q, block, 0.185)),
    horizon:bytes(skyAt(Q, block, 0.40))
  };
}
function setDome(url){
  domeImg=null;
  if(!url) return;
  const img=new Image();
  img.onload=function(){ domeImg=img; const c=document.getElementById('sky-beta-view'); if(c&&window.MMSkyBeta) paint(c, MMSkyBeta.state()); };
  img.src=url;
}
function remember(file, img){ images[file]=img; }
function preload(){
  (manifest&&manifest.textures||[]).forEach(function(row){
    if(!row||!row.file) return;
    const img=new Image();
    img.onload=function(){ remember(row.file, img); const c=document.getElementById('sky-beta-view'); if(c&&window.MMSkyBeta) paint(c, MMSkyBeta.state()); };
    img.src=row._url||row.file;
  });
}
function boot(root){
  return fetch(root+'assets.json').then(function(r){ return r.ok?r.json():null; }).then(function(doc){
    if(!doc||!Array.isArray(doc.textures)) return null;
    manifest=doc;
    doc.textures.forEach(function(row){ if(row&&row.file) row._url=root+row.file.replace(/^assets\/sky-real\//,''); });
    const rel=(doc.values&&doc.values.file)||'values/sky-values.json';
    return fetch(root+String(rel).replace(/^assets\/sky-real\//,'')).then(function(r){ return r.ok?r.json():null; });
  }).then(function(v){ values=v||values; preload(); return manifest; }).catch(function(){ return null; });
}
function start(){
  if(started) return;
  started=true;
  let chain=Promise.resolve(null);
  ROOTS.forEach(function(root){ chain=chain.then(function(hit){ return hit||boot(root); }); });
}
window.MMSkyReal={paint:paint, setDome:setDome, start:start, sample:sample, tagBox:tagBox, tagRects:tagRects, tagOf:tagOf, lookStops:lookStops, horizonY:horizonY};
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', start);
else start();
})();
