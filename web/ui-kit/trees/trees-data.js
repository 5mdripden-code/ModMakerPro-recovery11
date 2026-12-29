/* 1.7.6 Trees & bushes tool: page data (the approved simplified mockup, Jay Dec 14 2026).
   Two things a pack can change: one Tint colour for trees and bushes together (the full tint once a colour is
   picked), and the Remove toggle (off by default): it takes the leaves off trees and palms (trunks and branches
   stay) and hides bushes (Jay, Dec 14 2026 6:01 PM PT). Nothing else.
   The words for the Remove toggle and its warning are the exact ones of modmaker/veg_pack.py (REMOVE_LABEL,
   REMOVE_WARNING); the host sends them too and tests/test_176_treesui.py checks both sides say the same.
   The tint here is only for the Before / After preview picture. It is the pack builder's own rule
   (modmaker/veg_recolour.py): only leaf hues (55-170 deg, 10 deg soft edge) take the tint, so bark browns,
   white bark, flowers and greys never change, and near-greys (saturation 0.15-0.30) move less. */
'use strict';
(function(root){
  const D={
    version:5,
    items:[
      {id:'tint',  label:'Tint colour', short:'Tint'},
      {id:'remove',label:'Remove',      short:'Remove'}
    ],
    defaults:{tint:'#e0762a', tinted:false, removeProps:false},
    words:{removeLabel:'Remove leaves and bushes', removeWarning:'Some servers may kick you for using this.'},
    packName:'My trees pack',
    leafBand:[55,170], edge:10,
    /* the rest of the pack's leaf rule: typical leaf hue, grey limit, strength, brightness floor, blend steps per colour pair;
       hueKeep, vivid, vividFrom, lift = veg_pack.TINT_HUE_KEEP, TINT_VIVID, TINT_VIVID_FROM, TINT_LIFT */
    leaf:{ref:85, minSat:0.15, strength:1, floor:0.5, steps:12, hueKeep:0.35, vivid:0.65, vividFrom:0.35, lift:0.6}
  };
  /* with Remove on the tint is left out of the pack: "Remove is on, so the tint won't show" */
  const made=s=>({ tint:!!s.tinted&&!s.removeProps, remove:!!s.removeProps });
  function madeCount(s){ const m=made(s); return D.items.filter(i=>m[i.id]).length; }
  function rgb2hsv(r,g,b){ r/=255; g/=255; b/=255; const mx=Math.max(r,g,b), mn=Math.min(r,g,b), d=mx-mn; let h=0;
    if(d){ if(mx===r) h=((g-b)/d)%6; else if(mx===g) h=(b-r)/d+2; else h=(r-g)/d+4; h*=60; if(h<0) h+=360; }
    return [h, mx?d/mx:0, mx]; }
  function hsv2rgb(h,s,v){ const c=v*s, x=c*(1-Math.abs((h/60)%2-1)), m=v-c; let r=0,g=0,b=0;
    if(h<60){r=c;g=x;} else if(h<120){r=x;g=c;} else if(h<180){g=c;b=x;} else if(h<240){g=x;b=c;} else if(h<300){r=x;b=c;} else {r=c;b=x;}
    return [Math.round((r+m)*255),Math.round((g+m)*255),Math.round((b+m)*255)]; }
  function bandWeight(h){ const [a,b]=D.leafBand, e=D.edge; if(h<a-e||h>b+e) return 0; if(h<a) return (h-(a-e))/e; if(h>b) return ((b+e)-h)/e; return 1; }
  function hex2rgb(hex){ const n=parseInt(String(hex||'#000000').slice(1),16)||0; return [(n>>16)&255,(n>>8)&255,n&255]; }
  function tintPixel(r,g,b,hex){ return tintRgb(r,g,b,hex2rgb(hex)); }
  /* The pack's leaf tint, step for step (modmaker/veg_recolour.py make_transform with veg_pack.tint_look): the leaf's hue
     lands on the picked hue plus hueKeep of its own offset from 85 (a typical leaf); its saturation is raised by vivid towards
     full, then scaled by the pick's; its mid-tones are lifted, then scaled by floor + (1 - floor) x the pick's brightness. So
     the pick is recognisable and leaves keep some of their own spread of hues and their own light and shade.
     tests/test_184_bush_tint_parity.py + .js hold this to the export's own answers with no error allowed. */
  const posMod=(x,m)=>{ const y=x%m; return y<0?y+m:y; };
  /* picked colour [r,g,b] -> the change it makes (= LeafLook): hue 0-360, sat and bri multipliers, vivid and lift, strength 0-1 */
  function leafLook(rgb,strength,floor){ const L=D.leaf, f=floor==null?L.floor:floor, r=rgb[0]/255, g=rgb[1]/255, b=rgb[2]/255;
    const mx=Math.max(r,g,b), mn=Math.min(r,g,b), d=mx-mn; let h=0;
    if(d){ const rc=(mx-r)/d, gc=(mx-g)/d, bc=(mx-b)/d; h=posMod((r===mx?bc-gc:g===mx?2+rc-bc:4+gc-rc)/6,1); }
    const s=d?d/mx:0;
    return {hue:(h*360)%360, sat:s, bri:f+(1-f)*mx, vivid:L.vivid*Math.min(1,mx/L.vividFrom), lift:L.lift*Math.min(1,2*s)*mx, strength:strength==null?L.strength:strength}; }
  /* place `key` on the ramp of 2-3 looks, D.leaf.steps steps per pair (= veg_multicolour Palette.lut / blend_look) */
  function rampLook(looks,key){ const S=D.leaf.steps, k=Math.floor(key/S), t=(key%S)/S, a=looks[k];
    if(k>=looks.length-1) return looks[looks.length-1]; if(!t) return a;
    const b=looks[k+1], d=posMod(b.hue-a.hue+180,360)-180;
    return {hue:posMod(a.hue+d*t,360), sat:a.sat+(b.sat-a.sat)*t, bri:a.bri+(b.bri-a.bri)*t, vivid:a.vivid+(b.vivid-a.vivid)*t, lift:a.lift+(b.lift-a.lift)*t, strength:a.strength}; }
  /* Python's round(): a half goes to the even number */
  function roundEven(x){ const n=Math.floor(x), f=x-n; return f>0.5||(f===0.5&&(n&1))?n+1:n; }
  /* tint one pixel in place: p[i..i+2] = r,g,b 0-255. No objects made: this runs for every pixel of a preview picture */
  function tintLeaf(p,i,look){ const L=D.leaf, r8=p[i], g8=p[i+1], b8=p[i+2], r=r8/255, g=g8/255, b=b8/255;
    const mx=r>g?(r>b?r:b):(g>b?g:b), mn=r<g?(r<b?r:b):(g<b?g:b), d=mx-mn; if(!d) return;
    const s=d/mx; let w=(s-L.minSat)/L.minSat; if(w<=0) return; if(w>1) w=1;
    const rc=(mx-r)/d, gc=(mx-g)/d, bc=(mx-b)/d; let h=(r===mx?bc-gc:g===mx?2+rc-bc:4+gc-rc)/6; if(h<0) h+=1;
    const hd=h*360, lo=D.leafBand[0], hi=D.leafBand[1];
    if(hd<lo) w*=1-(lo-hd)/D.edge; else if(hd>hi) w*=1-(hd-hi)/D.edge;
    w*=look.strength; if(!(w>0)) return;
    const nh=posMod(look.hue+(hd-L.ref)*L.hueKeep,360)/360;
    const ns=Math.min(1,(s+look.vivid*(1-s))*look.sat), v=Math.min(1,mx*(1+look.lift*(1-mx))*look.bri); let R=v, G=v, B=v;
    if(ns){ const x=nh*6, k=Math.floor(x), f=x-k, lowv=v*(1-ns), q=v*(1-ns*f), t=v*(1-ns*(1-f));
      if(k===1){ R=q; B=lowv; } else if(k===2){ R=lowv; B=t; } else if(k===3){ R=lowv; G=q; } else if(k===4){ R=t; G=lowv; }
      else if(k===5){ G=lowv; B=q; } else { G=t; B=lowv; } }
    p[i]=roundEven(r8+(R*255-r8)*w); p[i+1]=roundEven(g8+(G*255-g8)*w); p[i+2]=roundEven(b8+(B*255-b8)*w); }
  function tintRgb(r,g,b,target){ const p=[r,g,b]; tintLeaf(p,0,leafLook(target)); return p; }
  /* the look the preview draws: null = game colours */
  function tintLook(s){ return s.tinted?{hex:s.tint}:null; }
  /* the name the pack file gets (= modmaker/veg_pack.py pack_filename) */
  function packFile(name){ let raw=String(name||'').trim().toLowerCase().replace(/[^a-z0-9]/g,'-'); while(raw.includes('--')) raw=raw.replace('--','-');
    raw=raw.replace(/^-+|-+$/g,'').slice(0,32)||'custom'; return 'zz_modmaker_veg_'+raw+'.rpf'; }
  /* ---------------- 1.8.2 multi-colour bushes (Jay, Dec 20 2026). Same lists as modmaker/veg_multicolour.py
     (MODES, PATTERNS, COMBOS, DEFAULT_COLOURS; tests/test_182_multicolor_bushes.py checks they match).
     Single = the Tint colour goes on trees and bushes, exactly as before. Multi per bush = 2-3 colours on every bush
     (Mottled patches or a top-to-bottom Gradient). Random mix = each bush one of the colours, dealt by the shuffle. */
  D.bushModes=[{id:'single',label:'Single'},{id:'multi',label:'Multi per bush'},{id:'random',label:'Random mix'}];
  D.bushPatterns=[{id:'mottled',label:'Mottled'},{id:'gradient',label:'Gradient'}];
  D.bushCombos=[
    {id:'pink-purple',label:'Pink / Purple',colours:['#FF5FA2','#8B5CF6']},
    {id:'cyan-magenta',label:'Cyan / Magenta',colours:['#22D3EE','#E040FB']},
    {id:'gold-red',label:'Gold / Red',colours:['#FFC233','#E53935']},
    {id:'neon-green-blue',label:'Neon Green / Blue',colours:['#39FF14','#2979FF']},
    {id:'cotton-candy',label:'Cotton Candy',colours:['#FF8AD8','#A78BFA','#7DD3FC']},
    {id:'sunset',label:'Sunset',colours:['#FFB020','#FF5A36','#C2185B']}];
  D.bushDefaults={mode:'single',colours:['#ff5fa2','#8b5cf6'],pattern:'mottled',seed:0};
  D.seedMax=2147483647;
  const HEX=/^#[0-9a-f]{6}$/i;
  /* a page change -> new bush settings, or {error} (the host and the mock answer the same) */
  function bushPatch(b,p){
    if(!p||typeof p!=='object'||Array.isArray(p)||!Object.keys(p).length) return {error:'Those bush colours could not be read.'};
    const o=Object.assign({},b,{colours:b.colours.slice()});
    for(const k of Object.keys(p)){ const v=p[k];
      if(k==='mode'){ if(!D.bushModes.some(m=>m.id===v)) return {error:'Bush colours can be Single, Multi per bush or Random mix.'}; o.mode=v; }
      else if(k==='colours'){ if(!Array.isArray(v)||v.length<2||v.length>3) return {error:'Pick 2 or 3 bush colours.'};
        if(!v.every(c=>typeof c==='string'&&HEX.test(c.trim()))) return {error:'That bush colour could not be read.'}; o.colours=v.map(c=>c.trim().toLowerCase()); }
      else if(k==='pattern'){ if(!D.bushPatterns.some(m=>m.id===v)) return {error:'The bush pattern can be Mottled or Gradient.'}; o.pattern=v; }
      else if(k==='seed'){ if(!Number.isInteger(v)||v<0||v>D.seedMax) return {error:'That shuffle could not be read.'}; o.seed=v; }
      else return {error:'Unknown bush setting: '+String(k).slice(0,40)}; }
    return {bushes:o}; }
  /* Multi per bush / Random mix change the pack; with Remove on the bushes are hidden */
  const bushMade=(s,b)=>!!b&&(b.mode==='multi'||b.mode==='random')&&!s.removeProps;
  /* Bush texture only (= veg_texswap.ramp_rgb; the plain leaf tint blends with rampLook):
     the blended colour at a place on the colour ramp (0 = colour 1 ... n-1 = last): hue the short way round */
  function rampColour(cols,pos){ const n=cols.length; const k=Math.max(0,Math.min(n-1,Math.floor(pos))), t=Math.max(0,Math.min(1,pos-k));
    const a=rgb2hsv(...hex2rgb(cols[k])); if(k>=n-1||t<=0) return hsv2rgb(a[0],a[1],a[2]);
    const b=rgb2hsv(...hex2rgb(cols[k+1])); const d=((b[0]-a[0]+540)%360)-180;
    return hsv2rgb((a[0]+d*t+360)%360,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t); }
  const smooth=(e0,e1,x)=>x<=e0?0:x>=e1?1:((x-e0)/(e1-e0))**2*(3-2*(x-e0)/(e1-e0));
  function ramp(x,n,edge){ let p=0; for(let b=1;b<n;b++) p+=smooth(b-edge,b+edge,x); return p; }
  function hash01(...parts){ let h=2166136261>>>0; const s=parts.join('|'); for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; }
    h^=h>>>15; h=Math.imul(h,2246822519)>>>0; h^=h>>>13; h=Math.imul(h,3266489917)>>>0; h^=h>>>16; return (h>>>0)/4294967296; }
  /* preview of the pack's pattern (modmaker/veg_multicolour.Field): pos(u,v) on the colour ramp, u,v 0..1 */
  function bushField(n,pattern,seed,salt){
    const corner=(o,ix,iy)=>hash01('m',seed,salt,o,ix,iy);
    const value=(o,x,y)=>{ const ix=Math.floor(x), iy=Math.floor(y), fx=x-ix, fy=y-iy, sx=fx*fx*(3-2*fx), sy=fy*fy*(3-2*fy);
      const a=corner(o,ix,iy), b=corner(o,ix+1,iy), c=corner(o,ix,iy+1), d=corner(o,ix+1,iy+1), t=a+(b-a)*sx, u=c+(d-c)*sx; return t+(u-t)*sy; };
    const noise=(u,v)=>0.62*value(0,u*3,v*3)+0.38*value(1,u*7+0.37,v*7+0.61);
    let cdf=[]; if(pattern!=='gradient'&&n>1){ const N=24; for(let j=0;j<N;j++) for(let i=0;i<N;i++) cdf.push(noise((i+.5)/N,(j+.5)/N)); cdf.sort((a,b)=>a-b); }
    const rank=f=>{ let lo=0,hi=cdf.length; while(lo<hi){ const m=(lo+hi)>>1; if(cdf[m]<f) lo=m+1; else hi=m; } if(lo<=0) return 0; if(lo>=cdf.length) return 1;
      const a=cdf[lo-1], b=cdf[lo]; return (lo-1+.5+(b>a?(f-a)/(b-a):0))/cdf.length; };
    return (u,v)=>n<2?0:pattern==='gradient'?ramp(v*n,n,0.5):ramp(rank(noise(u,v))*n,n,0.16); }
  /* Random mix preview: which of `count` bushes gets which colour. Shuffled by the seed, dealt in turn, so with as many
     bushes as colours every colour is on a bush (the pack deals its bush models the same way) */
  function dealBushes(count,cols,seed){ const order=[...Array(count).keys()].sort((a,b)=>hash01('d',seed,a)-hash01('d',seed,b)||a-b);
    const start=Math.floor(hash01('s',seed)*cols.length)%cols.length, out=new Array(count);
    order.forEach((slot,i)=>{ out[slot]=cols[(start+i)%cols.length]; }); return out; }
  /* the look the preview draws for the bushes: null = same as the trees (Single) */
  function bushLook(s,b){ return bushMade(s,b)?{mode:b.mode,colours:b.colours.slice(),pattern:b.pattern,seed:b.seed}:null; }
  function bushSummary(b){ const m=D.bushModes.find(x=>x.id===b.mode); if(!m||b.mode==='single') return 'Same as the tint';
    return m.label+' · '+b.colours.length+' colours'+(b.mode==='multi'?' · '+(b.pattern==='gradient'?'Gradient':'Mottled'):''); }
  /* ---------------- Bush texture (1.8.3; two styles since 1.8.7, plan-187/bushes.md).
     One Texture Library button in the Bushes section opens the shared picker (texlib/texlib-picker.js) on the Bushes
     library only (virtual slot "bushes": Stock GTA, the R2 bushes looks, Your PNG). The setting is the host's
     'bushTexture': null (Stock GTA, the default: the pack is the 1.8.2 pack) or {category:'bushes', id, label}, plus
     mode:'leafcard' for the Leaf card style (no mode = Pattern, also for designs saved before 1.8.7).
     The numbers and texRgb are the export's (modmaker/veg_texswap.py: GAP, GLINT_FROM, GLINT, TILES, LEAF_GRID, EDGE_*):
     gaps in the picture take `gap` of its average colour; a picked colour gives hue and saturation at full strength and
     the picture gives the brightness, with a white glint on the brightest parts; no colour = the picture's own colours.
     tests/test_187_bush_modes.py checks both sides match. */
  D.tex={category:'bushes',gap:0.6,glintFrom:0.78,glint:0.55,tiles:8,leafGrid:2,edgeFrom:0.1,edgeTo:0.5,side:512};
  D.texModes=[
    {id:'pattern',label:'Pattern',about:'Your picture repeats inside the game\u2019s own leaves. Bushes keep their shape.'},
    {id:'leafcard',label:'Leaf card',about:'Every leaf becomes your picture. A picture with lots of empty space makes a see-through bush.'}];
  const bushTexOn=bt=>!!(bt&&(bt.id||bt.png));
  /* the style of a Bush texture: Pattern unless Leaf card is picked */
  const bushTexMode=bt=>bt&&bt.mode==='leafcard'?'leafcard':'pattern';
  /* a picked Bush texture changes the pack; with Remove on the bushes are hidden, so it does not */
  const bushTexMade=(s,bt)=>bushTexOn(bt)&&!s.removeProps;
  function bushTexLabel(bt){ if(!bushTexOn(bt)) return 'Stock GTA'; return String(bt.label||'').trim()||(bt.png?'Your PNG':String(bt.id).indexOf('my-')===0?'Your PNG':bt.id); }
  /* a page pick -> the host value: null = Stock; a Bushes library look (also Your PNG added in the picker, id my-<sha>).
     Pattern adds no key, so the value is the 1.8.3 one. */
  function bushTexValue(v,label){ if(!v||!v.id) return null; const id=String(v.id).trim().toLowerCase();
    if(!/^[a-z0-9][a-z0-9-]{0,63}$/.test(id)||(v.category&&v.category!==D.tex.category)) return null;
    const o={category:D.tex.category,id,label:String(label||v.label||'').trim().slice(0,60)}; if(v.mode==='leafcard') o.mode='leafcard'; return o; }
  /* the same texture in another style (null stays null) */
  function bushTexWithMode(bt,mode){ if(!bushTexOn(bt)) return null; const o=Object.assign({},bt); delete o.mode; if(mode==='leafcard') o.mode='leafcard'; return o; }
  const texLum=(r,g,b)=>Math.floor((r*299+g*587+b*114+500)/1000);              /* = Pillow's "L" */
  const texGlint=v=>D.tex.glint*Math.max(0,(v/255-D.tex.glintFrom)/(1-D.tex.glintFrom))**2;
  /* a picked colour at full brightness: only its hue and saturation count (a dark pick cannot make black bushes) */
  function texFull(c){ const [h,s]=rgb2hsv(c[0],c[1],c[2]); return hsv2rgb(h,s,1).map(x=>x/255); }
  /* one texel: lum = the picture's brightness (0-255), colour [r,g,b] or null, own = the picture's own [r,g,b] */
  function texRgb(lum,colour,own){ if(!colour) return own.slice(0,3);
    const m=texGlint(lum), f=texFull(colour); return f.map(c=>{ const base=Math.floor(c*lum+0.5); return Math.min(255,Math.max(0,Math.round(255*m+base*(1-m)))); }); }
  /* Leaf card: the picture's alpha made crisp (under edgeFrom cut, from edgeTo solid) */
  const texSteep=a=>Math.min(255,Math.max(0,Math.round(255*(a/255-D.tex.edgeFrom)/(D.tex.edgeTo-D.tex.edgeFrom))));
  /* 1.8.8 Palm fronds: where each copy starts along a frond (= modmaker/veg_palm.py starts): whole copies centred, cut
     copies at both ends. `frond` = a feather frond's length in widths, measured on the game's palms. */
  D.palm={frond:4};
  function palmStarts(length,step){ const whole=Math.max(1,Math.floor(length/step+0.05)), out=[]; let first=(length-whole*step)/2;
    first-=step*Math.max(0,Math.ceil(first/step-0.02)); while(first<length-0.02*step){ out.push(first); first+=step; } return out; }
  /* a picture's RGBA pixels -> what the export lays on the sheets: own (the picture over `gap` of its average colour),
     lum (its brightness) and alpha (crisp). = veg_texswap.Art */
  function texArt(rgba,W,H){ const n=W*H, own=new Uint8ClampedArray(n*3), lum=new Uint8ClampedArray(n), alpha=new Uint8ClampedArray(n);
    let sr=0,sg=0,sb=0,c=0; for(let i=0,j=0;i<n;i++,j+=4) if(rgba[j+3]>=128){ sr+=rgba[j]; sg+=rgba[j+1]; sb+=rgba[j+2]; c++; }
    if(!c) for(let i=0,j=0;i<n;i++,j+=4) if(rgba[j+3]>0){ sr+=rgba[j]; sg+=rgba[j+1]; sb+=rgba[j+2]; c++; }
    c=c||1; const gap=[sr/c,sg/c,sb/c].map(x=>Math.round(Math.round(x)*D.tex.gap));
    for(let i=0,j=0;i<n;i++,j+=4){ const a=rgba[j+3]/255, r=Math.round(gap[0]+(rgba[j]-gap[0])*a), g=Math.round(gap[1]+(rgba[j+1]-gap[1])*a), b=Math.round(gap[2]+(rgba[j+2]-gap[2])*a);
      own[i*3]=r; own[i*3+1]=g; own[i*3+2]=b; lum[i]=texLum(r,g,b); alpha[i]=texSteep(rgba[j+3]); }
    return {W,H,own,lum,alpha,gap}; }
  /* Leaf card preview: where the picture-leaves sit on the bush picture (x, y 0-1, size and turn), the same every time */
  function texCards(count,seed){ const out=[]; for(let i=0;i<count;i++) out.push({x:hash01('cx',seed,i),y:hash01('cy',seed,i),s:0.8+0.5*hash01('cs',seed,i),a:(hash01('ca',seed,i)-0.5)*1.1}); return out; }
  /* where a bush leaf texel reads the picture: it repeats `reps` times across a bush picture (the preview's scale) */
  function texUV(x,y,W,H,reps){ const r=reps||2; const u=(x+.5)/W*r, v=(y+.5)/H*r; return [u-Math.floor(u),v-Math.floor(v)]; }
  /* Bush texture: how much a preview pixel is leaf. Bark, stems and greys keep their colour. (Looser on pale leaves than
     the tint: the pack lays the picture over the whole leaf map.) */
  function leafWeight(r,g,b){ const [h,s]=rgb2hsv(r,g,b); return bandWeight(h)*Math.min(1,s/0.18); }
  Object.assign(D,{made,madeCount,tintPixel,tintRgb,leafLook,rampLook,tintLeaf,tintLook,rgb2hsv,hsv2rgb,bandWeight,hex2rgb,packFile,
    bushPatch,bushMade,rampColour,ramp,hash01,bushField,dealBushes,bushLook,bushSummary,
    bushTexOn,bushTexMode,bushTexMade,bushTexLabel,bushTexValue,bushTexWithMode,texLum,texGlint,texFull,texRgb,texSteep,texArt,texCards,texUV,leafWeight,palmStarts});
  root.MM_TREES_DATA=D;
  if(typeof module!=='undefined'&&module.exports) module.exports=D;
})(typeof window!=='undefined'?window:globalThis);
