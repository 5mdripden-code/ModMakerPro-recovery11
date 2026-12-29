/* ModMaker UI kit: Blood FX "Sunset 3D" preview scene. CAMERA MATHS + BACKDROP (sky, ground, shadows).
   window.MMBfx3d (also module.exports for the node tests in tests/test_bfx3d_camera.js). No DOM is touched at load.

   Camera: a true pinhole. f = (viewH/2) / tan(vfov/2); the camera stands `ch` metres above the ground, `d` metres in front of
   the ped, pitched down so it aims at AIM_M (1.0 m) on the ped. World: X right, Y up, Z away from the camera; the ped's feet are
   at (0,0,d). Everything on screen (ped, FX, ground, sky, shadows) comes from project() with the same camera, so the ped's pixel
   height follows 1/d and the feet slide up the ground towards the horizon as the camera dollies back.

   Feet rule: the feet and the contact shadow stay FEET_CLEAR_PX CSS px above the bottom edge (the label / timeline overlays).
   That is done with a vertical LENS SHIFT (the principal point cy moves off the centre), never by changing the pitch, so the
   perspective stays true: the horizon and the ground move by the same shift.

   level(): the same projection with pitch 0 and a given focal length / height / horizon. It is the WebGL sim's fixed
   over-the-shoulder rig camera (preview-shooter.js), so the backdrop can be drawn for that camera too.

   Backdrop: drawn to a canvas once per (sky look, camera, size) and handed out as a cached data URL; preview-scene.js embeds it
   as one <image> behind the ped. Sky looks: sunset (default), day, dusk, night. */
(function(root){
'use strict';
const D2R=Math.PI/180;
const PRESETS={near:3.5,mid:5.5,far:9,vfar:14}; // camera -> ped, metres
const MIN_M=2.5, MAX_M=20, PED_M=1.8, AIM_M=1.0, CAM_H=1.1, VFOV=42, FEET_CLEAR_PX=120, TILE=2.0;
const CONTACT_RX=0.42, CONTACT_RZ=0.30, DECAL_R=1.7; // contact shadow radii and crest decal half-size, metres
const SKIES=['sunset','day','dusk','night'];
const SKY={
 sunset:{label:'Sunset',stops:[[90,'#161b45'],[50,'#2c2a66'],[28,'#7a4590'],[14,'#d4608a'],[6,'#ff8a5a'],[0,'#ffc27a']],sun:{az:-15,el:6.5,c:'255,236,190',r:.5,core:1},fog:'#f2a46f',ridge:['#5a3550','#3b2744'],tint:'#c98f78',refl:.42,star:0,shadow:{len:4.6,a:.5},fogR:46,cloud:['#ffb98a','#a85a8a']},
 day:{label:'Day',stops:[[90,'#2c68c0'],[50,'#4d8fdc'],[25,'#86b8ea'],[8,'#c4def4'],[0,'#e6f0f8']],sun:{az:-22,el:34,c:'255,250,230',r:.28,core:.9},fog:'#dce9f4',ridge:['#8aa3b8','#6f8aa0'],tint:'#d6d8dc',refl:.08,star:0,shadow:{len:2.3,a:.42},fogR:80,cloud:['#ffffff','#c9d9ea']},
 night:{label:'Night',stops:[[90,'#02030a'],[50,'#070b1a'],[22,'#0e1530'],[8,'#1a2342'],[0,'#2b3558']],sun:{az:-20,el:20,c:'200,215,255',r:.16,core:.8,moon:1},fog:'#232c4a',ridge:['#0e1224','#090c18'],tint:'#46507a',refl:.1,star:1,shadow:{len:3,a:.3},fogR:36,cloud:['#2d3860','#141a33']},
 dusk:{label:'Dusk',stops:[[90,'#0e1233'],[50,'#241f5c'],[25,'#4f3a86'],[10,'#a3578f'],[3,'#e58a86'],[0,'#f6b08a']],sun:{az:-16,el:3,c:'255,190,160',r:.4,core:.6},fog:'#c97f8e',ridge:['#3a2b52','#271c3d'],tint:'#8c7390',refl:.3,star:.35,shadow:{len:4,a:.42},fogR:42,cloud:['#e892a0','#6b4a8c']}};
/* Sky dome: the elevation gradient from the look's `stops` (true). false = the flat horizon colour under the sun glow.
   The mockup placed each stop with y = cy - f*tan(el + pitch). tan() wraps past 90 deg, so its top stop (89.5 deg) landed far BELOW the
   horizon whenever the pitch was over 0.5 deg (every camera nearer than 11.5 m), the gradient ran backwards and only its last colour
   showed. The dome here goes the other way, ROW -> ELEVATION with atan (single valued for every pitch, lens shift and FOV): see
   elOfY / domeStops. */
const SKY_DOME=true, DOME_STEPS=32;

/* Camera pickers (the approved mockup's "Sky & camera" panel): height above the ground and vertical field of view. Anything else is the default. */
const CAM_HEIGHTS=[0.6,1.1,1.7], VFOVS=[40,42,50];
const pick=(list,v,def)=>{ const n=typeof v==='number'?v:(typeof v==='string'&&v.trim()!==''?+v:NaN); for(const a of list) if(Math.abs(a-n)<1e-6) return a; return def; };
const camHOf=v=>pick(CAM_HEIGHTS,v,CAM_H), fovOf=v=>pick(VFOVS,v,VFOV);

const skyOf=v=>SKIES.indexOf(v)>=0?v:'sunset';
// 'near' | 'mid' | 'far' | 'vfar' | metres (number or numeric string) -> camera metres, clamped to the dolly range; null = not a distance
function metres(v){ if(typeof v==='string'&&Object.prototype.hasOwnProperty.call(PRESETS,v)) return PRESETS[v];
  const m=typeof v==='number'?v:(typeof v==='string'&&v.trim()!==''?+v:NaN); return isFinite(m)&&m>0?Math.min(MAX_M,Math.max(MIN_M,m)):null; }
function presetOf(m){ for(const k in PRESETS) if(Math.abs(PRESETS[k]-m)<1e-6) return k; return null; }

function project(C,X,Y,Z){ const px=X-C.camX, py=Y-C.ch, depth=-py*C.sp+Z*C.cp, up=py*C.cp+Z*C.sp; return [C.cx+C.f*px/depth, C.cy-C.f*up/depth, depth]; }
function projDir(C,az,el){ const x=Math.sin(az*D2R)*Math.cos(el*D2R), y=Math.sin(el*D2R), z=Math.cos(az*D2R)*Math.cos(el*D2R), depth=-y*C.sp+z*C.cp, up=y*C.cp+z*C.sp;
  if(depth<=0.01) return null; return [C.cx+C.f*x/depth, C.cy-C.f*up/depth]; }
const yOfEl=(C,el)=>C.cy-C.f*Math.tan(el*D2R+C.pd);                        // only for small elevations (ridges): el + pitch must stay under 90 deg
const elOfY=(C,y)=>(Math.atan((C.cy-y)/C.f)-C.pd)/D2R;                     // elevation (deg) seen on row y; 0 on the horizon row C.yh, never wraps
const hex3=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
// Sky colour at an elevation (deg above the horizon): linear between the look's stops, which are listed from 90 down to 0.
function skyAt(skyName,el){ const st=SKY[skyOf(skyName)].stops; el=Math.max(0,Math.min(90,+el||0));
  for(let i=1;i<st.length;i++) if(el>=st[i][0]){ const a=st[i-1], b=st[i], t=(el-b[0])/((a[0]-b[0])||1), ca=hex3(a[1]), cb=hex3(b[1]); return 'rgb('+cb.map((v,k)=>Math.round(v+(ca[k]-v)*t)).join(',')+')'; }
  const c=hex3(st[st.length-1][1]); return 'rgb('+c.join(',')+')'; }
/* The dome as gradient stops over the rows 0 (stage top) .. C.yh (horizon): [[offset 0..1, colour]]. Offset 1 is elevation 0, the same row
   the ground starts on, so the sky's horizon and the ground's horizon are one line for every camera. */
function domeStops(C,skyName,n){ n=n||DOME_STEPS; const out=[]; for(let i=0;i<=n;i++) out.push([i/n,skyAt(skyName,elOfY(C,C.yh*i/n))]); return out; }
function finish(C){ C.yh=C.cy-C.f*Math.tan(C.pd); C.feet=project(C,0,0,C.d); C.head=project(C,0,C.pedM,C.d); C.pedPx=C.feet[1]-C.head[1];
  C.low=project(C,0,0,Math.max(0.2,C.d-CONTACT_RZ))[1];                   // near edge of the contact shadow
  C.flat=Math.sin(Math.atan2(C.ch,Math.max(0.01,C.d)));                    // a ground circle at the feet is this flat (depression angle)
  return C; }
// How much room the feet keep above the bottom edge. 120 CSS px; on a very short stage at most 30 % of it, so the ped keeps its room.
const feetClear=H=>Math.min(FEET_CLEAR_PX,0.3*H);
/* o = {W,H (view, CSS px), d (m), ch, vfov, aim, pedM, clearPx, look} look: px the picture may move down to show more above the
   ped (a big shape hovering there, preview-sim.js hoverGeometry); it stops at the feet rule and is 0 for everything else. */
function camera(o){ const W=o.W, H=o.H, d=Math.max(0.5,+o.d||PRESETS.mid), ch=o.ch>0?+o.ch:CAM_H, vfov=o.vfov>0?+o.vfov:VFOV, aim=o.aim!=null?+o.aim:AIM_M;
  const f=(H/2)/Math.tan(vfov/2*D2R), pd=Math.atan((ch-aim)/d);
  const C={W,H,f,pd,sp:Math.sin(pd),cp:Math.cos(pd),d,ch,vfov,aim,pedM:o.pedM>0?+o.pedM:PED_M,cx:W/2,cy:H/2,camX:0,shift:0,level:false};
  const clear=o.clearPx!=null?+o.clearPx:feetClear(H), low=project(C,0,0,Math.max(0.2,d-CONTACT_RZ))[1], limit=H-clear;
  if(low>limit){ C.shift=limit-low; C.cy+=C.shift; }                       // lens shift up: negative, in px
  if(o.look>0){ const room=limit-low-C.shift; if(room>0){ const by=Math.min(+o.look,room); C.shift+=by; C.cy+=by; } }
  C.clear=clear; return finish(C); }
/* o = {W,H,f (px),ch (m),cx,yh (px),camX (m, camera sideways offset),d (m, depth of the ped),pedM} */
function level(o){ return finish({W:o.W,H:o.H,f:o.f,pd:0,sp:0,cp:1,d:Math.max(0.5,+o.d||1),ch:o.ch,vfov:2*Math.atan(o.H/2/o.f)/D2R,aim:o.ch,pedM:o.pedM>0?+o.pedM:PED_M,
  cx:o.cx,cy:o.yh,camX:+o.camX||0,shift:o.yh-o.H/2,level:true,clear:0}); }

/* ------------------------------------------------------------------ backdrop */
function rnd(s){ return ()=>{ s|=0; s=s+0x6D2B79F5|0; let t=Math.imul(s^s>>>15,1|s); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
let tile=null, strips=null, decal=null, decalState=''; const assetFns=[], onAsset=()=>{ for(const fn of assetFns) try{ fn(); }catch(e){} }; // every preview that shows the backdrop asks to be told when it should redraw
const hasDom=()=>typeof document!=='undefined'&&typeof document.createElement==='function';
function mkTile(){ const c=document.createElement('canvas'); c.width=c.height=256; const g=c.getContext('2d'), r=rnd(11);
  g.fillStyle='#8d8d92'; g.fillRect(0,0,256,256);
  for(let i=0;i<5200;i++){ const v=r(); g.fillStyle=v<.5?'rgba(0,0,0,'+(.04+r()*.1)+')':'rgba(255,255,255,'+(.03+r()*.08)+')'; g.fillRect(r()*256,r()*256,1+r()*2.4,1+r()*2.4); }
  for(let i=0;i<9;i++){ const x=r()*256,y=r()*256,rad=20+r()*50,q=g.createRadialGradient(x,y,0,x,y,rad); q.addColorStop(0,'rgba(0,0,0,'+(.05+r()*.07)+')'); q.addColorStop(1,'rgba(0,0,0,0)'); g.fillStyle=q; g.fillRect(x-rad,y-rad,rad*2,rad*2); }
  g.fillStyle='rgba(20,20,24,.85)'; g.fillRect(0,0,256,3); g.fillRect(0,0,3,256); g.fillStyle='rgba(255,255,255,.14)'; g.fillRect(3,3,253,1); g.fillRect(3,3,1,253);
  return c; }
/* The slab texture repeated along X at three sizes (16 x 256 px, 64 x 64 px, 256 x 16 px tiles, each strip 4096 px wide), so a ground row
   is ONE drawImage however many slabs cross it (a draw per slab per row made one backdrop cost about a second). */
function mkStrips(){ return [[256,256],[64,64],[16,16]].map(s=>{ const tw=s[0], th=s[1], n=4096/tw, c=document.createElement('canvas'); c.width=4096; c.height=th;
  const g=c.getContext('2d'); g.imageSmoothingEnabled=true; try{ g.imageSmoothingQuality='high'; }catch(e){} for(let i=0;i<n;i++) g.drawImage(tile,0,0,256,256,i*tw,0,tw,th); return {c,tw,th,n}; }); }
// The crest decal is a data URL (brand/bfx3d-crest.js): a file image would taint the canvas when the app runs from file://.
function loadDecal(){ if(decalState||typeof Image==='undefined') return; const src=root&&root.MM_BFX3D_CREST; if(!src){ decalState='none'; return; }
  decalState='loading'; const im=new Image(); im.onload=()=>{ decal=im; decalState='ok'; URLS.clear(); onAsset(); }; im.onerror=()=>{ decalState='failed'; }; im.src=src; }
/* One ground row (stage row y, CSS px) for the slab texture. The 2 m slab grid is fixed in the WORLD with the ped, not with the camera:
   the ped's ground point (gx,gz) is the exact centre of a slab, so the seams run at X = gx +- TILE/2 and Z = gz +- TILE/2 (and every
   TILE on from there) at every camera distance, height and FOV; the camera dollies over a grid that does not slide. (Before, the seams
   were at Z = multiples of TILE from the CAMERA and X = -0.7 m, so the ped stood at an arbitrary place on a slab and the grid slid
   under it with the distance.) SEAM = the centre of the tile's dark joint line (its first 3 of 256 px) as a fraction of a tile, so it
   is the middle of the drawn line that sits on the seam, not its edge.
   -> {t: depth of the row, Z: world depth, dw: px per slab, xs: stage x of the seam left of the ped, u,v: texture fraction (0..1) at
   the stage's left edge / on this row}; null above the horizon. */
const SEAM=1.5/256, frac=v=>((v%1)+1)%1;
function groundRow(C,y,gx,gz){ const b=-(y-C.cy)/C.f, Dy=-C.sp+b*C.cp; if(Dy>=-1e-4) return null;
  const t=Math.min(500,C.ch/(-Dy)), Z=t*(C.cp+b*C.sp), dw=C.f*TILE/t, xs=C.cx+C.f*(gx-TILE/2-C.camX)/t;
  return {t,Z,dw,xs,u:frac(SEAM-xs/dw),v:frac((Z-gz)/TILE+.5+SEAM)}; }
/* Paints sky + ground + (at `at` = {X,Z}, the ped's ground point) the crest decal and both shadows. g is scaled so 1 unit = 1 CSS px. */
function draw(g,C,skyName,q,at,useDecal){ const P=SKY[skyOf(skyName)], W=C.W, H=C.H, yh=C.yh, big=Math.max(W,H);
  g.globalAlpha=1; g.globalCompositeOperation='source-over'; g.filter='none';
  const skyB=Math.max(0,Math.min(H,yh))+1;
  if(SKY_DOME&&yh>0.5){ const gq=g.createLinearGradient(0,0,0,yh); for(const s of domeStops(C,skyName)) gq.addColorStop(s[0],s[1]); g.fillStyle=gq; }
  else g.fillStyle=P.stops[P.stops.length-1][1];
  g.fillRect(0,0,W,skyB);
  if(P.star){ const r=rnd(5); g.fillStyle='#fff'; for(let i=0;i<260;i++){ const az=-70+r()*140, el=3+r()*70, p=projDir(C,az,el), a=(.25+r()*.7)*P.star, s=1+(r()>.9); if(!p||p[1]>yh-2) continue; g.globalAlpha=a; g.fillRect(p[0],p[1],s,s); } g.globalAlpha=1; }
  const sp=projDir(C,P.sun.az,P.sun.el);
  if(sp){ const R=P.sun.r*big*1.6, q2=g.createRadialGradient(sp[0],sp[1],0,sp[0],sp[1],R); q2.addColorStop(0,'rgba('+P.sun.c+','+(.85*P.sun.core)+')'); q2.addColorStop(.18,'rgba('+P.sun.c+','+(.38*P.sun.core)+')'); q2.addColorStop(1,'rgba('+P.sun.c+',0)');
    g.globalCompositeOperation='lighter'; g.fillStyle=q2; g.fillRect(0,0,W,skyB); g.globalCompositeOperation='source-over';
    const dr=(P.sun.moon?.018:.022)*big*(skyOf(skyName)==='day'?.8:1.1); g.fillStyle='rgba('+P.sun.c+',.96)'; g.beginPath(); g.arc(sp[0],sp[1],dr,0,6.283); g.fill(); }
  { const r=rnd(21); for(let i=0;i<11;i++){ const az=-66+r()*132, el=3+Math.pow(r(),1.5)*36, p=projDir(C,az,el), w=(90+r()*210)*(1-el/90), n=9+(r()*8|0);
      for(let k=0;k<n;k++){ const ox=(r()-.5)*w*1.15, oy=(r()-.5)*w*.035, rw=w*(.1+r()*.2), rh=rw*(.1+r()*.12); if(!p||p[1]>yh-3) continue;
        const x=p[0]+ox, y=p[1]+oy, gq=g.createRadialGradient(x,y,0,x,y,rw); gq.addColorStop(0,P.cloud[0]+'c0'); gq.addColorStop(.5,P.cloud[1]+'77'); gq.addColorStop(1,P.cloud[1]+'00');
        g.save(); g.translate(x,y); g.scale(1,rh/rw); g.translate(-x,-y); g.fillStyle=gq; g.beginPath(); g.arc(x,y,rw,0,6.283); g.fill(); g.restore(); } } }
  for(let L=0;L<2;L++){ const r=rnd(40+L), ph=[r()*6,r()*6,r()*6], base=L?0.4:1.0, amp=L?1.6:3.2; g.beginPath(); g.moveTo(0,yh+2);
    for(let x=0;x<=W+4;x+=4){ const a=(x/W-.5)*90+L*13, e=base+amp*(.5+.5*Math.sin(a*.09+ph[0]))*(.5+.5*Math.sin(a*.23+ph[1]))+.5*Math.sin(a*.7+ph[2]); g.lineTo(x,yOfEl(C,Math.max(0,e))); }
    g.lineTo(W+4,yh+2); g.closePath(); g.fillStyle=P.ridge[L]; g.fill(); }
  if(skyOf(skyName)==='night'){ const r=rnd(77); for(let i=0;i<70;i++){ const x=r()*W, y=yh-2-r()*6; g.fillStyle='rgba(255,'+(170+r()*60|0)+',110,'+(.3+r()*.5)+')'; g.fillRect(x,y,1.6,1.6); } }
  { const hz=g.createLinearGradient(0,yh-H*.07,0,yh+2); hz.addColorStop(0,P.fog+'00'); hz.addColorStop(1,P.fog+'cc'); g.fillStyle=hz; g.fillRect(0,yh-H*.07,W,H*.07+2); }
  // ground: row by row, 2 m slabs receding to the horizon, fog by distance
  const rowH=1/q, y0=Math.max(0,Math.floor(yh)+1), dc=useDecal&&decal&&at?decal:null; g.imageSmoothingEnabled=true;
  const gx=at?at.X:0, gz=at?at.Z:C.d;                                      // the slab grid stands with the ped: it is centred on this ground point
  for(let y=y0;y<H;y+=rowH){ const R=groundRow(C,y+rowH/2,gx,gz); if(!R) continue; const t=R.t, Z=R.Z, dw=R.dw;
    const need=W/dw+1, S=need<=strips[0].n?strips[0]:need<=strips[1].n?strips[1]:need<=strips[2].n?strips[2]:null; // slabs across this row -> strip size
    if(!S){ g.fillStyle='#858589'; g.fillRect(0,y,W,rowH+.4); }
    else g.drawImage(S.c,R.u*S.tw,Math.min(S.th-1,Math.floor(R.v*S.th)),(W/dw)*S.tw,1,0,y,W,rowH+.4);
    if(dc&&Math.abs(Z-at.Z)<DECAL_R){ const sy=(at.Z+DECAL_R-Z)/(2*DECAL_R)*dc.naturalHeight, xw=C.f*DECAL_R/t, xc=C.cx+C.f*(at.X-C.camX)/t;
      g.globalAlpha=.34; g.drawImage(dc,0,Math.max(0,Math.min(dc.naturalHeight-1,sy)),dc.naturalWidth,1,xc-xw,y,xw*2,rowH+.4); g.globalAlpha=1; }
    g.fillStyle=P.fog; g.globalAlpha=Math.min(1,(1-Math.exp(-t/P.fogR))*1.05); g.fillRect(0,y,W,rowH+.4); g.globalAlpha=1; }
  g.globalCompositeOperation='multiply'; g.fillStyle=P.tint; g.fillRect(0,y0,W,H-y0); g.globalCompositeOperation='source-over';
  if(sp&&P.refl){ g.globalCompositeOperation='screen'; const rg=g.createRadialGradient(sp[0],yh,0,sp[0],yh,W*.7); rg.addColorStop(0,'rgba('+P.sun.c+','+P.refl+')'); rg.addColorStop(1,'rgba('+P.sun.c+',0)');
    g.save(); g.beginPath(); g.rect(0,y0,W,H-y0); g.clip(); g.translate(0,yh); g.scale(1,.32); g.translate(0,-yh); g.fillStyle=rg; g.fillRect(sp[0]-W,yh-W,W*2,W*2); g.restore(); g.globalCompositeOperation='source-over'; }
  if(at){ const S=shadowDir(skyName), L=shadowLen(skyName,at.Z), pp=[S[1],-S[0]], w0=.3, w1=.13, pt=(x,z)=>project(C,x,0,Math.max(0.15,z));
    const ex=at.X+S[0]*L, ez=at.Z+S[1]*L, a=pt(at.X+pp[0]*w0,at.Z+pp[1]*w0), b2=pt(at.X-pp[0]*w0,at.Z-pp[1]*w0), c2=pt(ex-pp[0]*w1,ez-pp[1]*w1), d2=pt(ex+pp[0]*w1,ez+pp[1]*w1), e=pt(ex,ez), f0=pt(at.X,at.Z);
    g.save(); try{ g.filter='blur('+Math.max(1.5,C.f*.004).toFixed(1)+'px)'; }catch(err){}
    const sg=g.createLinearGradient(f0[0],f0[1],e[0],e[1]); sg.addColorStop(0,'rgba(8,4,12,'+P.shadow.a+')'); sg.addColorStop(1,'rgba(8,4,12,0)'); g.fillStyle=sg;
    g.beginPath(); g.moveTo(a[0],a[1]); g.lineTo(d2[0],d2[1]); g.lineTo(c2[0],c2[1]); g.lineTo(b2[0],b2[1]); g.closePath(); g.fill();
    g.beginPath(); for(let i=0;i<=28;i++){ const th=i/28*6.283, p=pt(at.X+Math.cos(th)*CONTACT_RX,at.Z+Math.sin(th)*CONTACT_RZ); i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]); } g.closePath(); g.fillStyle='rgba(6,3,10,.62)'; g.fill(); g.restore(); }
}
// The sun shadow runs away from the sun on the ground (unit vector in X,Z) and is capped so it stops 1 m short of the camera.
function shadowDir(skyName){ const az=SKY[skyOf(skyName)].sun.az*D2R; return [-Math.sin(az),-Math.cos(az)]; }
function shadowLen(skyName,depth){ const S=shadowDir(skyName); return Math.min(SKY[skyOf(skyName)].shadow.len,Math.max(.5,(depth-1.0)/Math.max(.2,Math.abs(S[1])))); }

const URLS=new Map(), KEEP=8; let renders=0, lastMs=0, lastQ=0;
const r3=v=>Math.round(v*1000)/1000;
function keyOf(C,skyName,q,at){ return [skyOf(skyName),C.W,C.H,q,C.f,C.pd,C.cx,C.cy,C.ch,C.camX,at?at.X:'-',at?at.Z:'-',decalState].map(v=>typeof v==='number'?r3(v):v).join('|'); }
/* Cached data URL of the backdrop for this camera (null where there is no canvas, e.g. node: the caller draws a plain fallback).
   opts: {dpr, at:{X,Z} | null}. One render per (look, camera, size); the last KEEP are kept so the presets switch at once.
   While the camera keeps moving (the dolly slider, a window resize: a new camera within RAPID_MS of the last new one) the backdrop is
   drawn at half resolution, about 4x cheaper; once it rests the previews are asked to redraw and get the full picture. */
const RAPID_MS=300; let lastNewAt=0, lastLook='', settle=0;
function backdropUrl(C,skyName,opts){ opts=opts||{}; if(!hasDom()||!(C.W>1&&C.H>1)) return null; loadDecal();
  let q=Math.max(0.5,Math.min(1.5,+opts.dpr||1,1400/C.W)); const at=opts.at===undefined?{X:0,Z:C.d}:opts.at, hit=k=>{ const u=URLS.get(k); URLS.delete(k); URLS.set(k,u); return u; };
  let key=keyOf(C,skyName,q,at); if(URLS.has(key)) return hit(key);
  const now=Date.now(), look=skyOf(skyName)+'|'+decalState, rapid=look===lastLook&&now-lastNewAt<RAPID_MS; lastNewAt=now; lastLook=look;
  if(rapid){ q=Math.max(0.5,q/2); key=keyOf(C,skyName,q,at); if(typeof setTimeout==='function'){ clearTimeout(settle); settle=setTimeout(onAsset,RAPID_MS+40); }
    if(URLS.has(key)) return hit(key); }
  let url=null;
  try{ if(!tile){ tile=mkTile(); strips=mkStrips(); } const cv=document.createElement('canvas'); cv.width=Math.max(2,Math.round(C.W*q)); cv.height=Math.max(2,Math.round(C.H*q));
    // willReadFrequently = a CPU canvas: the picture is read straight back (toDataURL), and a GPU canvas made that read the slow part (0.5-1 s on software GL)
    const g=cv.getContext('2d',{willReadFrequently:true})||cv.getContext('2d'); if(!g) return null; const t0=typeof performance!=='undefined'?performance.now():0;
    const paint=useDecal=>{ g.setTransform(q,0,0,q,0,0); draw(g,C,skyName,q,at,useDecal); return cv.toDataURL('image/jpeg',0.82); };
    try{ url=paint(true); }catch(e){ decal=null; decalState='tainted'; url=paint(false); } // a tainted canvas (file image): repaint without the decal
    renders++; lastMs=typeof performance!=='undefined'?Math.round(performance.now()-t0):0; lastQ=q; }
  catch(e){ return null; }
  URLS.set(key,url); while(URLS.size>KEEP) URLS.delete(URLS.keys().next().value);
  return url; }
const api={TILE,SEAM,groundRow,PRESETS,MIN_M,MAX_M,PED_M,AIM_M,CAM_H,VFOV,CAM_HEIGHTS,VFOVS,camHOf,fovOf,FEET_CLEAR_PX,CONTACT_RX,CONTACT_RZ,SKIES,SKY,skyOf,metres,presetOf,camera,level,project,projDir,yOfEl,elOfY,skyAt,domeStops,SKY_DOME,feetClear,
  shadowDir,shadowLen,backdropUrl,draw,stats:()=>({renders,cached:URLS.size,decal:decalState,lastMs,lastQ}),onAsset(fn){ if(typeof fn==='function'&&assetFns.indexOf(fn)<0) assetFns.push(fn); },clearCache(){ URLS.clear(); }};
if(typeof module!=='undefined'&&module.exports) module.exports=api;
if(root) root.MMBfx3d=api;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:null));
