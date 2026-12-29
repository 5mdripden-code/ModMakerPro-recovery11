/* ModMaker Pro Sky preview renderer (kit 1.26.0, from the design mockup kit). APPROXIMATE preview. 100% procedural, our own art: gradients, blob clouds, seeded stars, drawn moon, drawn city.
   No game textures. All looks are EXAMPLE values. */
(function(){
const hx=h=>{h=h.replace('#','');return[parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)]};
const toHex=c=>'#'+c.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('').toUpperCase();
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const rgba=(c,a)=>`rgba(${c.map(Math.round).join(',')},${a})`;
function rng(seed){let s=seed>>>0||1;return()=>{s^=s<<13;s>>>=0;s^=s>>17;s^=s<<5;s>>>=0;return s/4294967296}}
/* keyframes: [hour, zenith, horizon, glow(sun side), light] */
const P={
 spdusk:{name:'StreamProofed Dusk',k:[[0,'#06041A','#170C38','#2C1260'],[5,'#0A0722','#2A1442','#4A1F5A'],[6.5,'#2B1A5A','#FF7AB8','#FFB38A'],[9,'#2A4AA8','#9FC4FF','#FFE7C2'],[12,'#1E56C8','#A9D2FF','#FFF3D6'],[16,'#3A3FA8','#C9A0FF','#FFD0A0'],[18,'#3A1290','#FF5FA8','#FF9A4D'],[19,'#2A0F6E','#FF3FB8','#FF8A3D'],[20,'#160A40','#8A1FA8','#D02AD0'],[22,'#0A0626','#2A1250','#5A1A8A']],cloud:.45,fog:.18,stars:.9,moon:'#ECE4FF',city:'#0C0A1C'},
 golden:{name:'Golden Sunset',k:[[0,'#070A1C','#1A1A34','#2A2440'],[6,'#3A3A78','#FFB070','#FFD08A'],[12,'#2E6CD0','#B8DCFF','#FFF6DC'],[17,'#3C4A9A','#FFC46A','#FFB347'],[18.5,'#4A2A6A','#FF8A3A','#FF6A1F'],[20,'#1A1438','#6A3050','#A04A30'],[22,'#090B20','#1E1A36','#2E2448']],cloud:.35,fog:.12,stars:.6,moon:'#FFF1D6',city:'#120C10'},
 deepspace:{name:'Deep Space Night',k:[[0,'#020110','#120A34','#2A0E5A'],[6,'#1A1240','#5A3A8A','#8A5AB0'],[12,'#1A2A70','#5A6AC0','#B0A0E0'],[18,'#140A3A','#4A1A7A','#7A2AA0'],[22,'#03021A','#160C40','#2E1066']],cloud:.08,fog:.05,stars:1.6,milky:1,moon:'#DCD6FF',city:'#07061A'},
 neon:{name:'Neon City',k:[[0,'#0A0420','#3A0A5A','#00C8E0'],[6,'#1A1A50','#6A50A0','#FF8AD0'],[12,'#204A9A','#80B8F0','#E0F0FF'],[18,'#200A50','#C0209A','#20D0FF'],[22,'#0C0428','#5A0C78','#00B8F0']],cloud:.3,fog:.32,stars:.4,moon:'#C8F6FF',city:'#08061A',neonCity:1},
 bigmoon:{name:'Big Moon',k:[[0,'#04051A','#141838','#22284A'],[6,'#2A3060','#8A90C0','#D0C8E0'],[12,'#2A5AB8','#A8C8F0','#F0F4FF'],[18,'#1E1A50','#5A4A8A','#A080B0'],[22,'#05061C','#161A3C','#262C50']],cloud:.12,fog:.08,stars:.8,moon:'#F4F0FF',moonScale:3.2,city:'#080A18'},
 galaxy:{name:'Galaxy',k:[[0,'#010008','#07031A','#12062A'],[6,'#181040','#4A3A80','#8A6AB0'],[12,'#1A2A70','#5A6AC0','#B0A0E0'],[18,'#0C0628','#2A1050','#4A1A70'],[22,'#010008','#07031A','#14062E']],cloud:0,fog:.03,stars:1.8,milky:1.6,moon:'#E0DAFF',city:'#05040F'}
};
function sampleKeys(k,h){h=((h%24)+24)%24;const n=k.length;let i=0;while(i<n-1&&k[i+1][0]<=h)i++;const a=k[i],b=i+1<n?k[i+1]:[k[0][0]+24,...k[0].slice(1)];const t=(h-a[0])/((b[0]-a[0])||1);
 return[1,2,3].map(j=>mix(hx(a[j]),hx(b[j]),t))}
function nightF(h){h=((h%24)+24)%24;if(h>=20.5||h<4.5)return 1;if(h<7)return 1-(h-4.5)/2.5;if(h>18)return (h-18)/2.5;return 0}
function palette(id,h){const p=P[id]||P.spdusk;const[z,hz,g]=sampleKeys(p.k,h);return{z,hz,g,night:nightF(h),p}}
function horizonStops(id){const out=[];for(let i=0;i<=48;i++){const h=i/2;const{hz,z}=palette(id,h);out.push(`${toHex(mix(hz,z,.35))} ${(i/48*100).toFixed(1)}%`)}return out.join(',')}

/* hue over the textures made from the user's PNGs: c' = c*(1-s) + c*hue*s (multiply). White = no hue. */
const TC=new Map();
function tinted(img,hex,s,px){ if(!img) return null; const k=(img.__id||(img.__id=Math.random().toString(36).slice(2)))+'|'+hex+'|'+(+s).toFixed(2)+'|'+px;
 if(TC.has(k)) return TC.get(k); const w=px||img.naturalWidth||img.width||256, h=px?Math.round(px*(img.naturalHeight||img.height||w)/(img.naturalWidth||img.width||w)):(img.naturalHeight||img.height||256);
 const c=document.createElement('canvas'); c.width=w; c.height=h; const x=c.getContext('2d'); x.drawImage(img,0,0,w,h);
 if(hex&&s>0&&!/^#?fff(fff)?$/i.test(hex)){ x.globalCompositeOperation='multiply'; x.globalAlpha=Math.min(1,s); x.fillStyle=hex; x.fillRect(0,0,w,h); x.globalAlpha=1; x.globalCompositeOperation='destination-in'; x.drawImage(img,0,0,w,h); }
 if(TC.size>40) TC.clear(); TC.set(k,c); return c; }

function draw(cv,o){
 o=Object.assign({hue:null,preset:'spdusk',hour:19,weather:'clear',layers:{},cloud:null,seed:7,small:false},o);{const pp=P[o.preset]||P.spdusk;if(o.moonScale==null)o.moonScale=pp.moonScale||1;if(o.hue&&!o.starTint&&!/^#?fff(fff)?$/i.test(o.hue[0]))o.starTint=o.hue}
 const L=Object.assign({sky:1,clouds:1,sun:1,moon:1,stars:1,fog:1,light:1},o.layers);
 const ctx=cv.getContext('2d'),W=cv.width,H=cv.height,HY=H*.68,s=W/1200;
 const pal=palette(o.preset,o.hour),P0=pal.p;let{z,hz,g,night}=pal;
 if(o.zenith) z=hx(o.zenith); if(o.horizon) hz=hx(o.horizon);
 const wet=o.weather==='rain'||o.weather==='storm';
 let cover=o.cloud!=null?o.cloud:P0.cloud; if(o.weather==='clouds')cover=Math.max(cover,.75); if(wet)cover=Math.max(cover,.92); if(o.weather==='snow')cover=Math.max(cover,.8); if(o.weather==='fog')cover=Math.max(cover,.55);
 if(o.dome==='none') cover=0; else if(o.dome==='light') cover=Math.min(cover,.22); else if(o.dome==='heavy') cover=Math.max(cover,.82);
 if(wet||o.weather==='snow'){const grey=wet?[70,78,92]:[150,156,170];const t=wet?.55:.45;z=mix(z,grey.map(v=>v*(1-night*.75)),t);hz=mix(hz,grey.map(v=>v*1.25*(1-night*.7)),t);g=mix(g,hz,.6)}
 let fogA=(o.weather==='fog'?.85:P0.fog)*(L.fog?1:0); if(wet)fogA=Math.max(fogA,.35);
 // sky
 if(L.sky){const gr=ctx.createLinearGradient(0,0,0,HY);gr.addColorStop(0,toHex(z));gr.addColorStop(.62,toHex(mix(z,hz,.55)));gr.addColorStop(1,toHex(hz));ctx.fillStyle=gr}else ctx.fillStyle='#0b0c12';
 ctx.fillRect(0,0,W,HY);
 // sun position
 const hr=((o.hour%24)+24)%24; let sun=null,moon=null;
 if(hr>5.6&&hr<19.4){const t=(hr-6)/12;sun={x:W*(.12+.76*t),y:HY-Math.sin(Math.PI*Math.max(0,Math.min(1,t)))*HY*.78+HY*.04}}
 {const mh=hr<12?hr+24:hr;if(mh>18.2&&mh<30){const t=(mh-18)/12;moon={x:W*(.86-.72*t),y:HY-Math.sin(Math.PI*t)*HY*.82+HY*.05}}}
 // sun-side glow
 if(L.sky&&L.light){const gx=sun?sun.x:(moon?moon.x:W*.5),gy=HY;const rg=ctx.createRadialGradient(gx,gy,0,gx,gy,W*.6);rg.addColorStop(0,rgba(g,(wet?.25:.75)*(1-night*.5)));rg.addColorStop(.5,rgba(g,.18*(1-night*.4)));rg.addColorStop(1,rgba(g,0));ctx.fillStyle=rg;ctx.fillRect(0,0,W,HY)}
 // milky band
 if(L.stars&&(P0.milky||o.milky)&&night>.2){ctx.save();ctx.translate(W*.5,HY*.45);ctx.rotate(-.42);const mg=ctx.createLinearGradient(0,-HY*.22,0,HY*.22);mg.addColorStop(0,'rgba(120,60,220,0)');const mt=o.starTint?hx(o.starTint[0]):null,mT=c=>mt?mix(c,c.map((v,i)=>v*mt[i]/255*1.6),o.starTint[1]).map(v=>Math.min(255,Math.round(v))):c;mg.addColorStop(.45,`rgba(${mT([170,110,255])},${.22*night})`);mg.addColorStop(.55,`rgba(${mT([255,120,220])},${.16*night})`);mg.addColorStop(1,'rgba(120,60,220,0)');ctx.fillStyle=mg;ctx.fillRect(-W,-HY*.22,W*2,HY*.44);ctx.restore()}
 // stars
 const lgOff=o.logo&&o.logo.on&&!o.logo.overStars; /* layer-over OFF: the grid replaces the star image, so no stars */
 const sv=night*(P0.stars)*(o.starScale==null?1:o.starScale)*(L.stars?1:0)*(wet||o.weather==='snow'?.15:1)*(1-fogA*.6)*(lgOff?0:1);
 if(sv>.02){const r=rng(o.seed*31+3);const n=Math.round((o.small?160:520)*Math.min(1.6,P0.stars)*(W/1200));for(let i=0;i<n;i++){const x=r()*W,y=Math.pow(r(),1.25)*HY*.95,sz=(r()<.06?1.8:r()*1.1+.35)*Math.max(.7,s),a=Math.min(1,(r()*.7+.3)*sv*(1-y/HY*.55));let tint=r()<.2?'255,190,250':r()<.3?'190,210,255':'255,255,255';if(o.starTint){const tc=hx(o.starTint[0]);tint=mix(tint.split(',').map(Number),tint.split(',').map(Number).map((v,i)=>v*tc[i]/255),o.starTint[1]).map(Math.round).join(',')}ctx.fillStyle=`rgba(${tint},${a})`;ctx.beginPath();ctx.arc(x,y,sz,0,7);ctx.fill();if(sz>1.6&&!o.small){ctx.strokeStyle=`rgba(${tint},${a*.45})`;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x-6*s,y);ctx.lineTo(x+6*s,y);ctx.moveTo(x,y-6*s);ctx.lineTo(x,y+6*s);ctx.stroke()}}}
 // the user's own star texture (stars slot), additive like the game (black = night sky)
 if(o.starImg&&L.stars&&!lgOff){const nf=night*(wet||o.weather==='snow'?.15:1)*(1-fogA*.6);if(nf>.02){const t=tinted(o.starImg,o.hue&&o.hue[0],o.hue?o.hue[1]:0,512);ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=Math.min(1,nf);const tw=HY;for(let x=0;x<W;x+=tw)ctx.drawImage(t,x,0,tw,HY);ctx.restore()}}
 // logo grid (EXAMPLE): baked into the starfield texture in the real build, so it follows the stars' night fade
 if(o.logo&&o.logo.on&&o.logo.img&&L.stars){const g0=o.logo,nf=night*(wet||o.weather==='snow'?.15:1)*(1-fogA*.6);
  if(nf>.02){let li=g0.img;if(g0.tint)li=tinted(li,g0.tint,1,256);if(o.hue)li=tinted(li,o.hue[0],o.hue[1],256);const n=g0.across||6,cw=W/n,rs=(g0.spacing||1)*cw,ts=cw*(g0.size||.55);let row=0;
   ctx.save();ctx.beginPath();ctx.rect(0,0,W,HY);ctx.clip();ctx.globalCompositeOperation='screen';
   for(let y=rs*.5;y<HY*.98;row++){const k=1-.42*(y/HY);/* rows squash toward the horizon (dome) */
    const off=(g0.stagger&&row%2)?cw*.5:0;const sz=ts*k;
    for(let x=-cw+off+cw*.5;x<W+cw;x+=cw){const a=(g0.opacity||.7)*nf*(1-y/HY*.5);if(a<.01)continue;
     ctx.save();ctx.globalAlpha=Math.min(1,a);ctx.translate(x,y);ctx.rotate((g0.rot||0)*Math.PI/180);ctx.scale(1,k*1.05);ctx.drawImage(li,-sz/2,-sz/2,sz,sz);ctx.restore()}
    y+=rs*k}
   ctx.restore()}}
 // sun
 if(sun&&L.sun){const a=wet?.25:1;const R=W*.028;const sg=ctx.createRadialGradient(sun.x,sun.y,0,sun.x,sun.y,R*7);sg.addColorStop(0,rgba(mix(g,[255,255,240],.6),.95*a));sg.addColorStop(.15,rgba(g,.55*a));sg.addColorStop(1,rgba(g,0));ctx.fillStyle=sg;ctx.fillRect(sun.x-R*7,sun.y-R*7,R*14,R*14);ctx.fillStyle=rgba(mix(g,[255,252,235],.75),a);ctx.beginPath();ctx.arc(sun.x,sun.y,R,0,7);ctx.fill()}
 // moon (drawn: disc + soft maria + rim)
 if(moon&&L.moon&&night>.15){const R=W*.03*o.moonScale;let mc=hx(o.moonCol||P0.moon);if(o.starTint){const tc=hx(o.starTint[0]);mc=mix(mc,mc.map((v,i)=>v*tc[i]/255),o.starTint[1])}const a=Math.min(1,night*1.2)*(wet?.35:1);const mg=ctx.createRadialGradient(moon.x,moon.y,R*.8,moon.x,moon.y,R*5);mg.addColorStop(0,rgba(mc,.35*a));mg.addColorStop(1,rgba(mc,0));ctx.fillStyle=mg;ctx.fillRect(moon.x-R*5,moon.y-R*5,R*10,R*10);
  if(o.moonImg){const mi=tinted(o.moonImg,o.hue&&o.hue[0],o.hue?o.hue[1]:0,256);ctx.save();ctx.globalAlpha=a;ctx.drawImage(mi,moon.x-R,moon.y-R,R*2,R*2);ctx.restore()}
  else {
  ctx.save();ctx.beginPath();ctx.arc(moon.x,moon.y,R,0,7);ctx.clip();const md=ctx.createRadialGradient(moon.x-R*.35,moon.y-R*.35,R*.1,moon.x,moon.y,R*1.05);md.addColorStop(0,rgba(mix(mc,[255,255,255],.5),a));md.addColorStop(1,rgba(mix(mc,[120,110,170],.45),a));ctx.fillStyle=md;ctx.fillRect(moon.x-R,moon.y-R,R*2,R*2);
  const r=rng(99);for(let i=0;i<9;i++){const cx=moon.x+(r()-.5)*R*1.5,cy=moon.y+(r()-.5)*R*1.5,cr=R*(.08+r()*.22);ctx.fillStyle=rgba(mix(mc,[90,80,140],.6),.32*a);ctx.beginPath();ctx.arc(cx,cy,cr,0,7);ctx.fill()}
  ctx.restore()}}
 // light rays
 if(sun&&L.light&&!wet&&hr>15.5&&hr<19.6&&!o.small){ctx.save();ctx.globalCompositeOperation='lighter';for(let i=0;i<9;i++){const ang=Math.PI*(.55+i*.1)+.05;ctx.fillStyle=rgba(g,.035);ctx.beginPath();ctx.moveTo(sun.x,sun.y);ctx.lineTo(sun.x+Math.cos(ang)*W,sun.y-Math.sin(ang)*W*.2+W*.3);ctx.lineTo(sun.x+Math.cos(ang+.04)*W,sun.y-Math.sin(ang+.04)*W*.2+W*.3);ctx.fill()}ctx.restore()}
 // clouds: flat layered banks + wispy streaks (procedural, ours)
 if(L.clouds&&cover>.03){const r=rng(o.seed*7+11);const lit=mix(mix(hz,[255,255,255],.3*(1-night)),g,.45),shade=mix(z,[14,10,30],.25+night*.35);
  ctx.save();ctx.filter=`blur(${Math.max(1.5,(o.small?2:7)*s)}px)`;
  const n=Math.round(3+cover*9);
  for(let c=0;c<n;c++){const cy=HY*(.18+Math.pow(r(),.7)*.6),cx=r()*W*1.2-W*.1,cw=W*(.18+r()*.3)*(.7+cover*.5);const bl=12+Math.floor(r()*8);
   for(let b=0;b<bl;b++){const bx=cx+(r()-.5)*cw,by=cy+(r()-.5)*HY*.05,br=HY*(.03+r()*.05)*(.8+cover*.6);const al=(.16+cover*.3)*(.55+r()*.45);
    const lg=ctx.createRadialGradient(bx,by+br*.45,br*.1,bx,by,br*2.4);lg.addColorStop(0,rgba(lit,al));lg.addColorStop(.45,rgba(mix(lit,shade,.6),al*.75));lg.addColorStop(1,rgba(shade,0));
    ctx.fillStyle=lg;ctx.beginPath();ctx.ellipse(bx,by,br*2.6,br*.8,0,0,7);ctx.fill()}}
  ctx.filter=`blur(${Math.max(1,(o.small?1:2.5)*s)}px)`;
  for(let i=0;i<Math.round(4+cover*8);i++){const y=HY*(.25+r()*.6),x=r()*W,w=W*(.12+r()*.3),h=(1.5+r()*3)*s;ctx.fillStyle=rgba(lit,.18+r()*.25);ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,7);ctx.fill()}
  ctx.filter='none';
  if(cover>.75){const og=ctx.createLinearGradient(0,0,0,HY);og.addColorStop(0,rgba(shade,(cover-.75)*3));og.addColorStop(1,rgba(shade,(cover-.75)*1.2));ctx.fillStyle=og;ctx.fillRect(0,0,W,HY)}
  ctx.restore()}
 // lightning
 if(o.weather==='storm'&&!o.small){ctx.save();ctx.strokeStyle='rgba(220,200,255,.95)';ctx.shadowColor='#C79BFF';ctx.shadowBlur=18;ctx.lineWidth=2.2*s;ctx.beginPath();let x=W*.7,y=HY*.08;ctx.moveTo(x,y);const r=rng(5);while(y<HY*.8){x+=(r()-.5)*W*.05;y+=HY*.06;ctx.lineTo(x,y)}ctx.stroke();ctx.restore()}
 // far city
 const r2=rng(o.seed+40);const cityC=hx(P0.city);
 const far=mix(cityC,hz,.45+fogA*.3);ctx.fillStyle=toHex(far);for(let x=0;x<W;){const bw=W*(.02+r2()*.045),bh=HY*(.05+r2()*.16);ctx.fillRect(x,HY-bh,bw-1,bh);x+=bw}
 // near city with windows
 for(let x=-10;x<W;){const bw=W*(.035+r2()*.07),bh=HY*(.1+r2()*.36);const by=HY-bh;const bc=mix(cityC,hz,.06+fogA*.15);ctx.fillStyle=toHex(bc);ctx.fillRect(x,by,bw-2*s,bh);
  // rim light
  ctx.fillStyle=rgba(g,.18*(1-night*.5));ctx.fillRect(x,by,bw-2*s,1.5*s);
  const lit=.12+night*.55;const wc=P0.neonCity?(r2()<.5?'0,220,255':'255,60,210'):'255,205,130';
  for(let wy=by+6*s;wy<HY-6*s;wy+=9*s)for(let wx=x+5*s;wx<x+bw-8*s;wx+=8*s){if(r2()<lit*.5){ctx.fillStyle=`rgba(${wc},${.35+r2()*.5})`;ctx.fillRect(wx,wy,3*s,4*s)}}
  if(P0.neonCity&&r2()<.25&&!o.small){ctx.save();ctx.shadowBlur=14;const nc=r2()<.5?'#20E0FF':'#FF3FD0';ctx.shadowColor=nc;ctx.fillStyle=nc;ctx.fillRect(x+bw*.2,by+bh*.25,bw*.5,3*s);ctx.restore()}
  x+=bw}
 // fog band
 if(fogA>.02){const fc=mix(hz,[200,200,215],.25);const fg=ctx.createLinearGradient(0,HY-HY*.55,0,HY+(H-HY)*.6);fg.addColorStop(0,rgba(fc,0));fg.addColorStop(.6,rgba(fc,fogA*.75));fg.addColorStop(1,rgba(fc,fogA*.35));ctx.fillStyle=fg;ctx.fillRect(0,HY-HY*.55,W,HY*.55+(H-HY)*.6)}
 // floor
 const fl=ctx.createLinearGradient(0,HY,0,H);fl.addColorStop(0,toHex(mix(cityC,hz,wet?.35:.18)));fl.addColorStop(1,'#05050B');ctx.fillStyle=fl;ctx.fillRect(0,HY,W,H-HY);
 // reflection
 const rf=ctx.createRadialGradient(W*.5,HY,0,W*.5,HY,W*.55);rf.addColorStop(0,rgba(g,wet?.28:.14));rf.addColorStop(1,rgba(g,0));ctx.fillStyle=rf;ctx.fillRect(0,HY,W,H-HY);
 // grid
 ctx.strokeStyle=rgba(mix(g,[160,90,255],.5),wet?.16:.11);ctx.lineWidth=1;for(let i=-24;i<=24;i++){ctx.beginPath();ctx.moveTo(W/2+i*W*.012,HY);ctx.lineTo(W/2+i*W*.11,H);ctx.stroke()}for(let j=1;j<9;j++){const y=HY+(H-HY)*Math.pow(j/9,1.8);ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()}
 // rain / snow
 if(wet){const r=rng(3);ctx.strokeStyle='rgba(200,215,240,.32)';ctx.lineWidth=1.1*s;ctx.beginPath();const n=o.small?120:620;for(let i=0;i<n;i++){const x=r()*W*1.1,y=r()*H,l=(14+r()*16)*s;ctx.moveTo(x,y);ctx.lineTo(x-l*.28,y+l)}ctx.stroke();
  ctx.strokeStyle='rgba(200,215,240,.25)';for(let i=0;i<(o.small?20:90);i++){const x=r()*W,y=HY+r()*(H-HY);const w=(3+r()*7)*s*(y-HY)/(H-HY)+2;ctx.beginPath();ctx.ellipse(x,y,w,w*.25,0,0,7);ctx.stroke()}}
 if(o.weather==='snow'){const r=rng(4);for(let i=0;i<(o.small?80:380);i++){ctx.fillStyle=`rgba(255,255,255,${.4+r()*.5})`;ctx.beginPath();ctx.arc(r()*W,r()*H,(1+r()*2)*s,0,7);ctx.fill()}}
 return{sun,moon,horizonY:HY}
}
window.MMSkyRender={P,draw,palette,horizonStops,toHex,nightF,tinted};
})();
