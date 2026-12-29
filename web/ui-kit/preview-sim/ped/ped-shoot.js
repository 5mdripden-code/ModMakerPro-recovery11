/* ModMaker ped preview: CLICK-TO-SHOOT visuals. A 2D overlay canvas (pointer-events: none) above the sim canvas draws the
   tracer, muzzle flash and tracer smoke from the Tracers tab settings (window.ui.state.params; null = stock).
   Our own drawing, but with the game's look (Dec 13 2026): every number comes from MMTracerLookSim.game (preview-sim/tracer-look-sim.js),
   the same table the drawn Tracers tab reads. The tracer does not fly: the whole line muzzle -> aim point is there for 0.06 s x Stay,
   fades with the rule's own opacity keys and is gone; a thin wedge (about 0.5 % of the stage height at the muzzle), burnt core + 1-2 px
   halo for Glow On, lit by Day / Night for Glow Off; smoke is one faint thin wisp, tinted by the smoke preset.
   window.MMPedShoot = {params(P), Overlay(stage)} ; Overlay -> {fire({from,to,params,onDone}), clear(), el} (coords = CSS px in the stage) */
'use strict';
(function(){
const STOCK={muzzleColor:'#FFC46B',tracerColor:'#FFD27A'}; // contract.json tracers stockSwatch
const num=(v,d)=>{ const n=+v; return v==null||!isFinite(n)?d:n; };
function absoluteHex(hex){ const m=/^#?([0-9a-f]{6})$/i.exec(String(hex||'')); if(!m) return hex; const n=parseInt(m[1],16), rgb=[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255], peak=Math.max(...rgb); if(!(peak>0)) return '#000000';
  return '#'+rgb.map(c=>Math.round(c/peak*255).toString(16).padStart(2,'0')).join(''); }
const GAME=()=>window.MMTracerLookSim&&window.MMTracerLookSim.game;
function smokeLook(P){ const G=GAME(); return G?G.smoke(P):null; }
function lightNow(){ const b=typeof document!=='undefined'&&document.querySelector&&document.querySelector('#preview-light button.on'); return b&&/day|sunset/i.test((b.dataset&&b.dataset.value)||b.textContent||'')?'day':'night'; } /* the Day / Sunset / Night picker, as tracers-ui.js reads it (1.7.4: Sunset lights as Day) */
function rgbOf(col){ const G=GAME(), h=G&&G.hexRgb(col); if(h) return h; const m=/^hsl\((\d+)/.exec(String(col||'')), L=window.MMTracerLookSim; return m&&L?L.picAt(1-(+m[1]/360),'black'):[1,1,1]; } /* an hsl() colour: the hue wheel (picAt runs it backwards along the line) */
function lookParams(P){ P=P||{}; const g=k=>P[k]==null?null:P[k], rgbShot=g('tracer-rgb')==='shot', rgb=g('tracer-rgb')==='on'||rgbShot, LSp=window.MMTracerLookSim, seed=()=>Math.floor(Math.random()*1e9), E=LSp&&LSp.effective(P);
  if(E) return {flash:g('tracer-muzzle-flash')!=='off',msize:num(g('tracer-muzzle-size'),1),mcol:g('tracer-muzzle-color')||STOCK.muzzleColor,tcol:E.shot?LSp.shotHex(seed()):E.colour,len:num(g('tracer-length'),1),glow:1, /* 1.7.3 RGB Cycle (tracer-rgb shot): params() is asked once per shot, so each shot gets its own colour */
    smoke:g('tracer-smoke')!=='off'&&g('tracer-smoke')!==false&&num(g('tracer-smoke-amount'),1)>0,smokeAmt:num(g('tracer-smoke-amount'),1),rgb:false,
    look:E.style,word:E.word,thick:E.thickness*E.bold,stay:E.stay*(E.lifeScale||1),glowMode:E.draw==='legacy'?null:E.draw,dark:E.dark,band:E.band,rainbow:!!E.rgb,rgbStart:E.rgbStart,rgbPic:E.rgbPic,shot:!!E.shot,E:E,smokeLook:smokeLook(P),taper:!!(LSp.tapers&&LSp.tapers(P))}; /* 1.7.1: Style, Thickness and Stay (Wave / Your word draw their picture). glowMode here is how it is DRAWN: on = additive + halo, null = additive, off = normal blending (Glow Off, or a dark colour whatever the switch says, with the bold baseline width) */
  return {flash:g('tracer-muzzle-flash')!=='off',msize:num(g('tracer-muzzle-size'),1),mcol:g('tracer-muzzle-color')||STOCK.muzzleColor,
    rainbow:rgb&&!rgbShot&&!!LSp,rgbStart:'black',rgbPic:'black', /* the old look with RGB saved: clip A's rainbow along the line (no start saved = Black, --tracer-rgb-start black), as the pack ships it */
    tcol:rgbShot&&LSp?LSp.shotHex(seed()):rgb?'#FFFFFF':absoluteHex(g('tracer-color')||STOCK.tracerColor),len:num(g('tracer-length'),1),glow:num(g('tracer-glow'),1),
    smoke:g('tracer-smoke')!=='off'&&g('tracer-smoke')!==false&&num(g('tracer-smoke-amount'),1)>0,smokeAmt:num(g('tracer-smoke-amount'),1),rgb,shot:rgbShot&&!!LSp,E:null,smokeLook:smokeLook(P),taper:!!(LSp&&LSp.tapers&&LSp.tapers(P))}; } // off, false or amount 0 = no tracer smoke
/* 1.8.5: what the export does on top: Tracers Off = the stock look (tracer_ui.view), a texture's lengthScale, and the muzzle picture, glint and
   opacity (MMMuzzleTex.flash, tracers/muzzle-texswap.js; mz null = the stock flash). The pictures start decoding here, before the first frame. */
function params(P){ if(P&&P['tracer-master']==='off') P={'tracer-master':'off'}; const R=lookParams(P), LS=window.MMTracerLookSim, MZ=window.MMMuzzleTex;
  if(LS&&LS.scaledLength) R.len=LS.scaledLength(R.len,R.E);
  R.mz=MZ&&MZ.flash?MZ.flash(P):null; if(R.mz&&R.flash){ sprite(R.mz.pic,R.mcol); sprite(R.mz.glint,R.mcol); } return R; }
/* A muzzle picture as light on a clear canvas, or null while it decodes. The pack draws it additive, so black adds nothing: a mask picture is the
   muzzle colour with the grey level x alpha as its alpha (the SVG luminance mask of the Tracers tab), one with its own colours takes its brightest channel. */
const mzImg={}, mzSprite={}; let mzCount=0;
function sprite(q,colour){ if(!q||!q.url||typeof Image!=='function') return null; let I=mzImg[q.url];
  if(!I){ I=mzImg[q.url]={im:new Image(),ok:false}; I.im.onload=()=>{ I.ok=true; }; I.im.src=q.url; }
  if(!I.ok) return null; const key=(q.mask?colour:'own')+'|'+q.url; if(mzSprite[key]) return mzSprite[key];
  if(mzCount>=24){ Object.keys(mzSprite).forEach(k=>delete mzSprite[k]); mzCount=0; } /* a colour drag must not pile them up */
  const w=I.im.naturalWidth||I.im.width, h=I.im.naturalHeight||I.im.height, c=document.createElement('canvas'); c.width=w; c.height=h; const x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(I.im,0,0,w,h);
  const m=/^#?([0-9a-f]{6})$/i.exec(String(colour||'')), n=parseInt(m?m[1]:'FFFFFF',16), rgb=[n>>16&255,n>>8&255,n&255];
  try{ const d=x.getImageData(0,0,w,h), p=d.data; for(let i=0;i<p.length;i+=4){ const l=q.mask?0.2126*p[i]+0.7152*p[i+1]+0.0722*p[i+2]:Math.max(p[i],p[i+1],p[i+2]);
      for(let j=0;j<3;j++) p[i+j]=q.mask?rgb[j]:l>0?p[i+j]*255/l:0; p[i+3]=l*p[i+3]/255; } x.putImageData(d,0,0); }
  catch(e){ if(q.mask){ x.globalCompositeOperation='multiply'; x.fillStyle=colour; x.fillRect(0,0,w,h); x.globalCompositeOperation='destination-in'; x.drawImage(I.im,0,0,w,h); } } /* a picture whose pixels cannot be read: tinted, its own alpha */
  mzCount++; return mzSprite[key]=c; }
function drawSprite(ctx,c,side){ const k=side/Math.max(c.width,c.height,1), w=c.width*k, h=c.height*k; ctx.drawImage(c,-w/2,-h/2,w,h); } /* centred, its proportions kept */
/* 1.7.4 (C.9) the gun-end taper: a fill that fades in from the muzzle end of the drawn line over GUN_TAPER of it (G.along: the same
   bunching as the pictures), the colour as it is beyond; the pack's picture does the same (tools/tracer_word.py taper) */
function taperFill(ctx,G,m,ux,uy,s0,L,rgb){ const LS=window.MMTracerLookSim, e=s0+(L-s0)*G.along(LS.GUN_TAPER), gr=ctx.createLinearGradient(m[0]+ux*s0,m[1]+uy*s0,m[0]+ux*e,m[1]+uy*e);
  LS.taperStops(9).forEach(z=>gr.addColorStop(z[0],G.css(rgb,z[1]))); return gr; }
/* travelMs 0: the game's tracer is there at once (no flying bullet), so the hit lands with the shot. lingerMs / smokeMs are the
   shared table's life (0.06 s x Stay) and wisp time; they are filled in from MMTracerLookSim.game when the overlay draws. */
const SHOT={travelMs:0,flashMs:70,smokeMs:300,lingerMs:60};
const tintCache={};
function tinted(style,word,colour,band,rgbPic,lr){ const L=window.MMTracerLookSim; if(!L||!L.picture) return null;
  if(colour==='rgb'){ /* the RGB preset: the rainbow picture (rgbPic 'black' = Start: Black) times the colour key at life ratio lr (L.rgbKeyAt; 24 steps over the life), as the game draws it */
    const src=L.picture(style,word,band,rgbPic||true); if(!(lr>=0)||!L.rgbKeyAt) return src; const st=Math.round(Math.min(1,lr)*24), rk='rgb|'+style+'|'+word+'|'+(band===false?'plain':'')+'|'+rgbPic+'|'+st; if(tintCache[rk]) return tintCache[rk];
    const k=L.rgbKeyAt(st/24).map(v=>Math.round(v*255)), c=document.createElement('canvas'); c.width=src.width; c.height=src.height; const q=c.getContext('2d'); q.drawImage(src,0,0);
    q.globalCompositeOperation='multiply'; q.fillStyle='rgb('+k.join(',')+')'; q.fillRect(0,0,c.width,c.height); q.globalCompositeOperation='destination-in'; q.drawImage(src,0,0); tintCache[rk]=c; return c; } const T=L.texture?L.texture(style):null, key=(T?'tex|'+T.key:style)+'|'+word+'|'+colour+(band===false?'|plain':''); if(tintCache[key]) return tintCache[key];
  const src=L.picture(style,word,band), c=document.createElement('canvas'); c.width=src.width; c.height=src.height; const q=c.getContext('2d'); q.drawImage(src,0,0);
  /* every picture keeps its grey levels: colour x level, its own alpha kept (the pack's DiffuseMode; the game multiplies the picture by the
     tracer colour). 1.7.6 wordtracer2: Wave / Your word used source-in, which painted every lit pixel the flat colour, so the word's Chrome bands
     and Neon tube shading were lost in the ped preview. A white picture (the Wave, plain letters) comes out the same either way. */
  q.globalCompositeOperation='multiply'; q.fillStyle=colour; q.fillRect(0,0,c.width,c.height); q.globalCompositeOperation='destination-in'; q.drawImage(src,0,0); tintCache[key]=c; return c; }
/* Wave / Your word / a server texture: the picture along the WHOLE line (image V = along the bullet, first letter at the muzzle end), in slices so it
   narrows toward the aim point and bunches there like the long streak quad seen in perspective (G.along, G.TAPER). */
function drawPicture(ctx,P,m,to,w0,colour,add,G,taper,lr){ taper=taper>0?Math.min(1,taper):G.TAPER; const img=tinted(P.look,P.word,P.rainbow?'rgb':colour,P.band,P.rgbPic,lr); if(!img) return false; const dx=to[0]-m[0], dy=to[1]-m[1], len=Math.hypot(dx,dy); if(len<2) return true;
  ctx.save(); ctx.globalCompositeOperation=add?'lighter':'source-over'; ctx.translate(m[0],m[1]); ctx.rotate(Math.atan2(dy,dx)); ctx.transform(0,1,1,0,0,0); ctx.scale(-1,1);
  const N=32; for(let i=0;i<N;i++){ const v0=i/N, v1=(i+1)/N, a0=len*G.along(v0), a1=len*G.along(v1), q=Math.max(1,w0*(1-(1-taper)*((a0+a1)/2)/len));
    ctx.drawImage(img,0,img.height*v0,img.width,img.height*(v1-v0),-q/2,a0,q,a1-a0+0.5); }
  ctx.restore(); return true; }
function wedge(ctx,m,ux,uy,L,s0,w0,taper){ const h=s=>Math.max(0.5,w0*(1-(1-taper)*s/L))/2, a=h(s0), b=h(L);
  ctx.beginPath(); ctx.moveTo(m[0]+ux*s0-uy*a,m[1]+uy*s0+ux*a); ctx.lineTo(m[0]+ux*L-uy*b,m[1]+uy*L+ux*b); ctx.lineTo(m[0]+ux*L+uy*b,m[1]+uy*L-ux*b); ctx.lineTo(m[0]+ux*s0+uy*a,m[1]+uy*s0-ux*a); ctx.closePath(); }
function Overlay(stage){
  const c=document.createElement('canvas'); c.className='ped-fx'; c.setAttribute('aria-hidden','true');
  Object.assign(c.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',zIndex:'1'}); stage.appendChild(c);
  const ctx=c.getContext('2d'); let shots=[], raf=0, last=null;
  function size(){ const r=stage.getBoundingClientRect(), d=Math.min(2,window.devicePixelRatio||1), w=Math.max(1,Math.round(r.width*d)), h=Math.max(1,Math.round(r.height*d));
    if(c.width!==w||c.height!==h){ c.width=w; c.height=h; } return d; }
  function draw(now){ const d=size(), G=GAME(), FH=c.height/d, light=lightNow(); last=null; ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,c.width,c.height); ctx.setTransform(d,0,0,d,0,0);
    if(G){ SHOT.smokeMs=G.SMOKE.lifeS*1000; SHOT.lingerMs=G.LIFE_S*1000; }
    const lifeMs=s=>G?G.life(s.p.E)*1000:SHOT.lingerMs, smokeOn=s=>!!(s.p.smokeLook?s.p.smokeLook.on:s.p.smoke);
    shots=shots.filter(s=>now-s.t0<Math.max(SHOT.flashMs,smokeOn(s)?SHOT.smokeMs:0,lifeMs(s))+20);
    for(const s of shots){ const age=Math.max(0,now-s.t0), m=s.from, dx=s.to[0]-m[0], dy=s.to[1]-m[1], L=Math.hypot(dx,dy)||1, ux=dx/L, uy=dy/L, P=s.p, E=P.E||null;
      if(G){
        // smoke: one faint thin wisp along the whole line (tinted by the smoke preset; none when the Smoke switch is Off)
        const SP=G.smokePaint(P.smokeLook,light,age/1000);
        if(SP){ ctx.save(); ctx.globalAlpha=SP.alpha; ctx.fillStyle=G.css(SP.rgb); ctx.filter='blur('+Math.max(1,FH*0.0035).toFixed(1)+'px)'; wedge(ctx,m,ux,uy,L,0,Math.max(1.5,SP.widthFrac*FH),G.TAPER); ctx.fill(); ctx.restore(); }
        // tracer: the whole line for its life, fading with the rule's opacity keys; no travel
        const lr=age/lifeMs(s);
        if(lr<=1){ const rgb=P.rainbow?[1,1,1]:rgbOf(P.tcol), PT=G.paint(E,rgb,light,{ageS:age/1000,flash:P.flash,glow:P.glow,own:!!P.shot}), add=PT.blend==='add', w0=Math.max(1,PT.widthFrac*FH);
          const fade=G.fade(lr,E)*PT.alpha*(P.rainbow&&add?PT.core[0]:1), s0=L*(1-Math.min(1,Math.max(0.05,P.len||1))), look=E?P.look:'line'; /* Tracer length under 1 (every look): a shorter line that still ends at the aim point */
          last={kind:PT.kind,blend:PT.blend,w0:w0,life:lifeMs(s)/1000,fade:fade,core:G.css(PT.core),edge:G.css(PT.edge),look:look,from:m,to:s.to,s0:s0,len:L,shot:!!P.shot,tcol:P.tcol};
          ctx.save(); ctx.globalAlpha=fade; ctx.globalCompositeOperation=add?'lighter':'source-over';
          if(look==='line'){ let edge=G.css(PT.edge), core=G.css(PT.core); const LS=window.MMTracerLookSim;
            if(P.rainbow&&LS){ const gr=ctx.createLinearGradient(m[0]+ux*s0,m[1]+uy*s0,s.to[0],s.to[1]); LS.rainbowStops(lr,29,P.rgbStart).forEach(z=>gr.addColorStop(z[0],z[1])); edge=core=gr; last.rainbow={start:P.rgbStart||'black',stops:29,lr:lr}; } /* 1.7.4 standard RGB (clip A): the hue wheel along the line times the colour key at this moment of the life (rainbowStops(lr)), the white band at the gun end unless Start: Black */
            else if(P.taper&&LS&&LS.taperStops){ edge=taperFill(ctx,G,m,ux,uy,s0,L,PT.edge); core=taperFill(ctx,G,m,ux,uy,s0,L,PT.core); last.taper=LS.GUN_TAPER; } /* 1.7.4: fades in at the gun end */
            if(add&&PT.haloPx){ ctx.save(); ctx.filter='blur('+Math.max(0.6,PT.haloPx*FH/1080).toFixed(2)+'px)'; ctx.globalAlpha=fade*0.6; ctx.fillStyle=edge; wedge(ctx,m,ux,uy,L,s0,w0+2*PT.haloPx*FH/1080,G.TAPER); ctx.fill(); ctx.restore(); } /* Glow On: the 1-2 px halo */
            if(!P.rainbow&&G.softOn&&G.softOn(E)){ /* t176fix item 5: the soft Line (G.SOFT_LINE, the pack's render_soft_line): a blurred glow, a little darker, then the core; the cell is the whole quad */
              const SL=G.SOFT_LINE, px=w0/(G.SHOWN[PT.kind]||1)/SL.cellPx, glow=PT.edge.map(c=>c*(SL.edgeRgb+(1-SL.edgeRgb)*0.5));
              ctx.save(); ctx.filter='blur('+Math.max(0.5,SL.sigma*0.5*px).toFixed(2)+'px)'; ctx.globalAlpha=fade*0.85*(SL.streak+1)/2; ctx.fillStyle=P.taper&&LS&&LS.taperStops?taperFill(ctx,G,m,ux,uy,s0,L,glow):G.css(glow);
              wedge(ctx,m,ux,uy,L,s0,2*(SL.core+0.9*SL.sigma)*px,G.TAPER*(1-SL.taper)); ctx.fill(); ctx.restore();
              ctx.fillStyle=core; wedge(ctx,m,ux,uy,L,s0,Math.max(0.8,2*SL.core*px),G.TAPER*(1-SL.taper)); ctx.fill(); last.soft=true; }
            else { ctx.fillStyle=edge; wedge(ctx,m,ux,uy,L,s0,w0,G.TAPER); ctx.fill(); }
            if(PT.coreFrac<1&&!P.rainbow){ ctx.fillStyle=core; wedge(ctx,m,ux,uy,L,s0,w0*PT.coreFrac,G.TAPER); ctx.fill(); } }
          else if(look==='wave'&&!P.rainbow){ /* extra (a): the Wave as the filmed ribbon over the WHOLE line (G.WAVE: 4 whole waves, a fat ribbon, a gentle swing; G.along bunches them toward the aim point), the shape the Tracers tab draws. Before: the picture's thin stroke and wide swing */
            const W=G.WAVE, N=96, up=[], dn=[], LS0=window.MMTracerLookSim; /* 1.7.4 RGBLOOK-5: over 100 % the swing stays the 100 % one (waveAmp), only the ribbon widens */ for(let i=0;i<=N;i++){ const vv=i/N, sx=s0+(L-s0)*G.along(vv), q=Math.max(0.5,w0*(1-(1-G.TAPER)*sx/L)), off=q*W.amp*(LS0&&LS0.waveAmp&&E?LS0.waveAmp(E.thickness):1)*Math.sin(2*Math.PI*W.periods*vv), hw=Math.max(0.35,q*W.stroke/2);
              up.push([m[0]+ux*sx-uy*(off+hw),m[1]+uy*sx+ux*(off+hw)]); dn.push([m[0]+ux*sx-uy*(off-hw),m[1]+uy*sx+ux*(off-hw)]); }
            const LSw=window.MMTracerLookSim, tw=P.taper&&LSw&&LSw.taperStops, pts=up.concat(dn.reverse()), ribbon=()=>{ ctx.beginPath(); pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])); ctx.closePath(); }, edge=tw?taperFill(ctx,G,m,ux,uy,s0,L,PT.edge):G.css(PT.edge), core=tw?taperFill(ctx,G,m,ux,uy,s0,L,PT.core):G.css(PT.core); /* 1.7.4: the Wave fades in at the gun end too */
            if(tw) last.taper=LSw.GUN_TAPER;
            if(add&&PT.haloPx){ ctx.save(); ctx.filter='blur('+Math.max(0.6,PT.haloPx*FH/1080).toFixed(2)+'px)'; ctx.globalAlpha=fade*0.7; ctx.fillStyle=edge; ribbon(); ctx.fill(); ctx.restore(); }
            ctx.fillStyle=core; ribbon(); ctx.fill(); if(add){ ctx.strokeStyle=edge; ctx.lineWidth=0.6; ctx.lineJoin='round'; ctx.stroke(); }
            last.ribbon={periods:W.periods,points:pts.length,span:L-s0}; }
          else { const k0=1-(1-G.TAPER)*s0/L; drawPicture(ctx,P,[m[0]+ux*s0,m[1]+uy*s0],s.to,w0*k0,G.css(PT.core),add,G,G.TAPER/k0,lr); }
          ctx.restore(); } }
      if(P.flash&&age<SHOT.flashMs){ const r=34*P.msize*(1-0.4*age/SHOT.flashMs), a=Math.atan2(uy,ux);
        const mz=P.mz||null, pic=mz&&sprite(mz.pic,P.mcol), gl=mz&&sprite(mz.glint,P.mcol);
        ctx.save(); ctx.globalAlpha=mz?mz.opacity:1; ctx.globalCompositeOperation='lighter'; ctx.translate(m[0],m[1]);
        if(pic) drawSprite(ctx,pic,r*mz.pic.k); /* the picked picture faces the camera: upright, centred on the muzzle */
        if(gl) drawSprite(ctx,gl,r*mz.glint.k);
        if(!pic){ ctx.rotate(a); const rg=ctx.createRadialGradient(0,0,0,0,0,r);
        rg.addColorStop(0,'#fff'); rg.addColorStop(0.35,P.mcol); rg.addColorStop(1,'rgba(0,0,0,0)'); ctx.fillStyle=rg; ctx.scale(1,0.6); ctx.beginPath(); ctx.arc(0,0,r,0,7); ctx.fill(); } ctx.restore(); }
      if(!s.done&&age>=SHOT.travelMs){ s.done=true; s.onDone&&s.onDone(); } }
    raf=shots.length?requestAnimationFrame(draw):0; if(!raf){ ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,c.width,c.height); } }
  return {el:c,
    fire(o){ shots.push({t0:o.t0!=null?o.t0:performance.now(),from:o.from,to:o.to,p:o.params||params(null),onDone:o.onDone}); if(!raf) raf=requestAnimationFrame(draw); },
    drawAt(now){ cancelAnimationFrame(raf); raf=0; draw(now); cancelAnimationFrame(raf); raf=0; return last; }, /* tests / screenshots: one frame at a given clock time */
    last(){ return last; },
    clear(){ shots=[]; },
    active(){ return shots.length; },
    remove(){ cancelAnimationFrame(raf); c.remove(); }};
}
window.MMPedShoot={params,Overlay,SHOT,STOCK};
})();
