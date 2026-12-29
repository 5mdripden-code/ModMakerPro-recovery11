(function(){var cv=document.getElementById('cv'),x=cv.getContext('2d'),crest=new Image();crest.src='brand/crest-outline-white.png';
function hx(h){h=h.replace('#','');return[parseInt(h.substr(0,2),16),parseInt(h.substr(2,2),16),parseInt(h.substr(4,2),16)]}
function mix(a,b,t){a=hx(a);b=hx(b);return'rgb('+a.map(function(v,i){return Math.round(v+(b[i]-v)*t)}).join(',')+')'}
function rnd(s){return function(){s=(s*9301+49297)%233280;return s/233280}}
window.CR_PREVIEW={draw:function(st,T){var W=cv.width=cv.clientWidth,H=cv.height=cv.clientHeight;var g=x.createRadialGradient(W/2,H/2,20,W/2,H/2,W*.7);g.addColorStop(0,'#1a1a20');g.addColorStop(1,'#030304');x.fillStyle=g;x.fillRect(0,0,W,H);
 x.strokeStyle='rgba(255,255,255,.04)';for(var i=0;i<W;i+=40){x.beginPath();x.moveTo(i,H*.72);x.lineTo(W/2+(i-W/2)*3,H);x.stroke()}
 var cx=W/2,cy=H*.46;x.fillStyle='#0b0b0d';x.beginPath();x.ellipse(cx,cy+170,70,18,0,0,7);x.fill();
 x.fillStyle='#111';x.beginPath();x.arc(cx,cy-40,26,0,7);x.fill();x.fillRect(cx-34,cy-12,68,170);x.strokeStyle='rgba(200,205,215,.25)';x.strokeRect(cx-34,cy-12,68,170);
 var hy=cy-40,M=st.color_morph,cs=M.on?M.k.start:'#E6E8EC',ce=M.on?M.k.end:'#E6E8EC',mt=M.on?M.k.morph_time:1;x.globalCompositeOperation='lighter';var r=rnd(7);
 if(st.dir_sparks.on){var k=st.dir_sparks.k,n=Math.round(k.rate*2.4);for(i=0;i<n;i++){var a=(k.direction-90)*Math.PI/180-Math.PI/2+(r()-.5)*k.cone_width*Math.PI*2.2,life=r()*(T%1+.3),d=life*k.speed*150*(.4+r()*.6),f=Math.min(1,life/mt);
  var px=cx+Math.cos(a)*d,py=hy+Math.sin(a)*d+life*life*60;x.strokeStyle=mix(cs,ce,f);x.lineWidth=2;x.globalAlpha=1-life/(k.life+.4);x.beginPath();x.moveTo(px,py);x.lineTo(px-Math.cos(a)*10,py-Math.sin(a)*10);x.stroke()}}
 if(st.reverse.on){var q=st.reverse.k;for(i=0;i<110;i++){var aa=r()*7,t=(r()+T*q.inward_speed*.3)%1,rr=q.spawn_ring*110*(1-Math.pow(t,1+q.strength_ramp));x.globalAlpha=t>1-q.fade_window?(1-t)/q.fade_window:.9;x.fillStyle=mix(cs,ce,Math.min(1,t/mt));x.beginPath();x.arc(cx+Math.cos(aa)*rr,hy+Math.sin(aa)*rr,1.8,0,7);x.fill()}
  x.globalAlpha=.25;x.strokeStyle='#d4d7dd';x.setLineDash([4,6]);x.beginPath();x.arc(cx,hy,q.spawn_ring*110,0,7);x.stroke();x.setLineDash([])}
 if(st.color_morph.on&&!st.dir_sparks.on&&!st.reverse.on){for(i=0;i<60;i++){var b=r()*7,dd=r()*90;x.globalAlpha=.8;x.fillStyle=mix(cs,ce,dd/90);x.beginPath();x.arc(cx+Math.cos(b)*dd,hy+Math.sin(b)*dd,2,0,7);x.fill()}}
 x.globalAlpha=1;if(st.crest.on){var c=st.crest.k,s=c.size*120,oy=c.placement==='Above'?-90:c.placement==='Behind'?20:0;var lg=x.createRadialGradient(cx,hy+oy,0,cx,hy+oy,s);lg.addColorStop(0,'rgba(255,255,255,'+(c.light*.35)+')');lg.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=lg;x.fillRect(cx-s,hy+oy-s,s*2,s*2);if(crest.complete)x.drawImage(crest,cx-s/2,hy+oy-s/2,s,s)}
 x.globalCompositeOperation='source-over';if(st.kill_fx.on){var kk=st.kill_fx.k;x.fillStyle=kk.timecycle==='Flash'?'rgba(255,255,255,.12)':kk.timecycle==='Chroma'?'rgba(140,166,255,.10)':'rgba(0,0,0,.35)';x.fillRect(0,0,W,H);var v=x.createRadialGradient(W/2,H/2,H*.3*kk.size,W/2,H/2,W*.65);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,.8)');x.fillStyle=v;x.fillRect(0,0,W,H)}
}};})();
