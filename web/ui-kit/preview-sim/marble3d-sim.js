/* 3D marbles in the page's preview (the mirror of modmaker/marble_3d.py build()): the marbles keep the card's flight, and draw()
   puts the pack's own triangles on the stage: each piece in its own pose, tumbling on its own axes (natural movement, the default); upright only with it off. Only
   the sides you can see are drawn, the far ones first, so a shape looks whole (both sides of an imported open sheet: mesh.open). The game paints one model
   in its stored order; marble_order.py stores it so that the near parts come last, as far as one order can. The light and the three looks are a plain guess, not the game's.
   A shape that tumbles (info.tumble = marble_3d.tumble_keys) turns on all three axes; the order of the axes is our guess.
   marble-3d.js hands over getPluginInfo().marble3d with set(); null or "off" = every rule is left alone, no mesh = a still picture.
   Public: window.MMMarble3dSim = {params, set, applyRule, applyTo, draw}. */
'use strict';
(function(root){
  const RULE=/^sp_marbles(_[a-z]\w*)?$/, WHD=['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'], SPREAD=0.08;   // = marble_3d.RULES / SPREAD
  const RGBA=['ptxu_Colour:m_rgbaMinKFP','ptxu_Colour:m_rgbaMaxKFP'], SCALAR='ptxEmitterRule:m_sizeScalarKFP', PLAY='ptxEmitterRule:m_playbackRateScalarKFP', LIFE='ptxEmitterRule:m_particleLifeKFP', TEXTURE='ptfx_sp_marble3d', cache=()=>typeof WeakMap!=='undefined'?new WeakMap():null;
  const HEADING=180, TURN='ptxu_Rotation:m_', LIGHT={matte:[.5,.5,0],metal:[.35,.55,.6],glow:[1.25,.15,0]};   // = marble_3d.HEADING; look: base, by angle, highlight
  const meshes=new WeakMap(); let now=null, memo=cache(), tagged=false; const stood=cache();
  /* {faces: per triangle its corners, uv and normal, points, low: the lowest point} */
  function read(info){ const m=info.mesh; if(!m||!m.texture||!Array.isArray(m.verts)||!Array.isArray(m.tris)||m.tris.length<3) return null;
    const v=i=>m.verts.slice(8*i,8*i+8), points=[], faces=[]; for(let i=0;i+7<m.verts.length;i+=8) points.push(m.verts.slice(i,i+3));
    for(let i=0;i+2<m.tris.length;i+=3){ const at=m.tris.slice(i,i+3), c=at.map(v), n=[5,6,7].map(k=>c[0][k]+c[1][k]+c[2][k]), l=Math.hypot(...n)||1;
      faces.push({at,uv:[0,1,2,2].map(k=>[c[k][3],c[k][4]]),n:n.map(x=>x/l)}); }
    return {faces,points,open:m.open===true,low:points.reduce((a,q)=>Math.min(a,q[2]),0),key:'lib:marble3d:'+m.texture.length+':'+m.texture.slice(-24),src:m.texture,light:m.glow?LIGHT.glow:LIGHT[info.look]||LIGHT.matte,additive:m.additive===true,tumble:info.tumble||null}; }
  /* = marble_3d.RADIUS * ball_share(free): half the middle of its three sides, as a share of the longest one */
  function ball(M){ const lo=[0,1,2].map(i=>Math.min(...M.points.map(q=>q[i]))), hi=[0,1,2].map(i=>Math.max(...M.points.map(q=>q[i]))), d=hi.map((h,i)=>h-lo[i]), top=Math.max(...d)||1;
    return 0.5*Math.max(d.reduce((a,x)=>a+x,0)/3/top,0.05); }
  /* Degrees on X, Y, Z of a tumbling piece: its own random start, then its own spin added up along the pack's keys. */
  const lot=(p,k)=>{ const q=p.p0||p.pos, v=Math.sin(q[0]*127.1+q[1]*311.7+q[2]*74.7+k*19.19)*43758.5453; return v-Math.floor(v); };
  function area(rows,k,t){ let s=0; for(let i=0;i<rows.length;i++){ const a=rows[i], b=rows[i+1]; if(t<=a[0]) break;
      if(!b){ s+=a[k]*(t-a[0]); break; } const e=Math.min(t,b[0]), v=a[k]+(b[k]-a[k])*(e-a[0])/(b[0]-a[0]); s+=(a[k]+v)/2*(e-a[0]); } return s; }
  function pose(T,p){ const t=T.fade?(p.turned||0):(p.age||0), g=[1,2,3].map(k=>{ const r=lot(p,k), u=lot(p,k+3); return (T.start[k-1]*(2*r-1)+area(T.min,k,t)*(1-u)+area(T.max,k,t)*u)*Math.PI/180; });
    const [cx,cy,cz]=g.map(Math.cos), [sx,sy,sz]=g.map(Math.sin);
    return q=>{ const y=q[1]*cx-q[2]*sx, z=q[1]*sx+q[2]*cx, x=q[0]*cy+z*sy; return [x*cz-y*sz,x*sz+y*cz,z*cy-q[0]*sy]; }; }
  /* The size slider while it is dragged: the hovering shape at that size, as the host will answer (modmaker/marble_3d.py _hover): without
     a tag its bottom stays where the normal size has it, above a tag the gap stays. With a movement the host says where (sizes = [metres, height, beside]). */
  const along=(g,m)=>{ const i=m>g.sizes[1][0]?1:0, a=g.sizes[i], b=g.sizes[i+1], k=(m-a[0])/(b[0]-a[0]); return {height:a[1]+(b[1]-a[1])*k,beside:a[2]+(b[2]-a[2])*k}; };
  function resize(cm){ const h=now&&now.hover, f=h&&h.on&&h.flight, M=f&&now.mesh?read(now):null, m=+cm/100; if(!M||!(m>0)) return;
    const z=M.points.map(q=>q[2]), tall=Math.max(...z)-Math.min(...z), big=x=>Math.max(0,x-(f.normal||x))*tall/2, over=f.over&&Object.assign({},f.over,f.over.sizes?along(f.over,m):{height:f.over.height+(m-f.metres)*tall/2});
    now=Object.assign({},now,{hover:Object.assign({},h,{flight:Object.assign({},f,{metres:m,over},f.sizes?along(f,m):{height:f.height+big(m)-big(f.metres)})})}); memo=cache(); }
  /* How far the shape reaches from the hit while it hovers and turns: rows of [metres up, metres out], for the camera (preview-sim.js) */
  function reach(M, f, metres){ const up=f.height+f.riseSpeed*f.rise/f.damping*(1-Math.exp(-f.damping*f.life)), at=new Map();
    for(const q of M.points){ const z=Math.round(q[2]*50)/50, r=Math.hypot(q[0],q[1]), was=at.get(z); if(!was||r>was[1]||q[2]>was[0]) at.set(z,[Math.max(q[2],was?was[0]:-9),Math.max(r,was?was[1]:0)]); }
    return [...at.values()].map(([z,r])=>[up+z*metres,r*metres]); }
  function set(info){ now=info&&info.shape&&info.shape!=='off'&&info.pictureUrl&&+info.metres>0?info:null; memo=cache(); return now; }
  /* A piece that slides, rolls, skids or hops (= marble_3d._tumble and _on_the_ground): the host's own numbers in seconds, over the longest life. */
  const tall=M=>{ const s=[0,1,2].map(i=>{ const v=M.points.map(q=>q[i]); return Math.max(...v)-Math.min(...v); }); return s[2]/(Math.max(...s)||1); };
  function realLife(r){ const e=r.emitter.kfp||{}, L=e[LIFE]||[[0,3,3,0,0]], own=((e[PLAY]||[[0,1]])[0][1])||1, q=(r.event&&r.event.playback)||[1,1];   // = marble_3d._real_time
    return Math.round(1e6*Math.max(...L.map(k=>Math.max(k[1],k[2])))/(own*((q[0]+q[1])/2||1)))/1e6; }
  function onTheGround(T, r, kfp, beh, life){
    const last=T.max[T.max.length-1][0], fit=Math.min(1,0.8*life/last), at=t=>t*fit/life;
    ['Min','Max'].forEach((s,i)=>{ kfp[TURN+'initialAngle'+s+'KFP']=[[0,...T.start[i],0]]; kfp[TURN+'angle'+s+'KFP']=T[s.toLowerCase()].map(([t,...v])=>[at(t),...v.map(a=>a/fit),0]);
      const D='ptxu_Dampening:m_xyz'+s+'KFP', air=(kfp[D]||[[0,0,0,0,0]])[0]; kfp[D]=[[0,air[1]],[T.drag[0][0]-0.1,air[1]],...T.drag.map(k=>[k[0],k[1+i]])].map(([t,d])=>[at(t),d,d,air[3],0]); });
    kfp['ptxu_Collision:m_bouncinessKFP']=T.bounce.map(([t,a,b])=>[at(t),a,b,0,0]); beh.Dampening=beh.Dampening||{};
    beh.Rotation=Object.assign({AccumulateAngle:1,SpinBothWays:0,Axes:3},T.link?{Linked:'turn'}:{}); }
  function applyRule(r, info){
    if(!info||!r||!r.particle||!r.emitter||!RULE.test(String(r.id||''))) return r;
    const z=r.zoomApplied==null&&r.event&&Array.isArray(r.event.zoom)?(+r.event.zoom[0]+ +r.event.zoom[r.event.zoom.length-1])/2:1, m=+info.metres/(z>0?z:1);
    const kfp=Object.assign({},r.particle.kfp), beh=Object.assign({},r.particle.beh); delete beh.AnimateTexture; delete beh.Rotation;
    WHD.forEach((k,i)=>{ const s=m*(i?1+SPREAD:1-SPREAD); kfp[k]=[[0,s,s,s,0]]; });
    const c=/^#[0-9a-f]{6}$/i.test(info.tint||'')?[1,3,5].map(i=>parseInt(info.tint.slice(i,i+2),16)/255):null;   // the shape's own colour
    if(!meshes.has(info)) meshes.set(info,read(info)); const mesh=meshes.get(info);
    if(mesh){ const spin=+info.spin||0; ['Min','Max'].forEach((k,i)=>{ const s=i?1:-1; kfp[TURN+'initialAngle'+k+'KFP']=[[0,s*HEADING,0,0,0]]; kfp[TURN+'angle'+k+'KFP']=[[0,s*spin,0,0,0]]; });
      beh.Rotation={AccumulateAngle:1,SpinBothWays:0}; if(mesh.tumble&&mesh.tumble.fade) beh.Rotation.TumbleFade=mesh.tumble.fade; }
    const T=mesh&&mesh.tumble&&mesh.tumble.ground?mesh.tumble:null, life=T?realLife(r):0; if(T) onTheGround(T,r,kfp,beh,life);
    const rests=T?{Ball:0.5*Math.max(tall(mesh),0.05)}:mesh&&mesh.tumble&&mesh.tumble.fade?{Ball:ball(mesh)}:{};   // a tumbling piece rests on the pack's ball (= marble_3d.ball_share), in any pose
    const ek=r.emitter.kfp||{}, one=T?Object.assign({[LIFE]:[[0,life,life,0,0]]},ek[PLAY]?{[PLAY]:[[0,1,.01,.01,.01]]}:{}):mesh&&mesh.tumble&&!mesh.tumble.fade&&Array.isArray(ek[LIFE])?{[LIFE]:ek[LIFE].map(k=>[k[0],Math.max(k[1],k[2]),Math.max(k[1],k[2]),...k.slice(3)])}:{};   // = _one_life
    if(c) RGBA.forEach(k=>{ if(Array.isArray(kfp[k])) kfp[k]=kfp[k].map(r=>[r[0],...c,r[4]]); });
    beh.Collision=Object.assign({},beh.Collision,{CollisionChance:100,KillChance:0},T?{RestSpeed:0.2}:{},rests);
    const head=Object.assign({},r.particle.head,{TexFrameIDMin:0,TexFrameIDMax:0,DiffuseMode:0});
    return Object.assign({},r,T&&r.event?{event:Object.assign({},r.event,{playback:[1,1]})}:{},mesh?{marble3d:mesh}:{},{previewOnly:true, particle:Object.assign({},r.particle,{head,beh,kfp}),
      emitter:Object.assign({},r.emitter,{kfp:Object.assign({},r.emitter.kfp,{[SCALAR]:[[0,100,100,100,100]]},one)}),
      texture:{name:TEXTURE, key:'lib:'+TEXTURE+':'+info.pictureUrl.length+':'+info.pictureUrl.slice(-24), src:info.pictureUrl, grid:{cols:1,rows:1}, mask:false}}); }
  /* Hover above head: the first marble rule flies as the 3D name tag does (nametag3d-sim.js fly), the other marble rules are gone.
     tag = the pack has a name tag: the shape starts above it and rises as fast. */
  const Tag=()=>root&&root.MMNametag3dSim||require('./nametag3d-sim.js');
  function hover(res, tag){
    const f=now.hover.flight, over=tag&&f.over&&res.rules.some(r=>r&&r.id==='sp_sign'&&!r.disabled)?f.over:{}, F=Object.assign({},f,over), T=Tag(); let one=false;
    return res.rules.map(r=>{ if(!r||!/^sp_marbles/.test(String(r.id||''))) return r; if(one||!RULE.test(r.id)) return null; one=true;
      const s=applyRule(r,Object.assign({},now,{tumble:null})), first=((s.particle.kfp||{})[RGBA[0]]||[[0,1,1,1,1]])[0]; delete s.particle.head.AnimateTexture;
      const e=Object.assign({},r.event,{zoom:[1,1],playback:[1,1],startRatio:0,endRatio:1,evo:[]});
      const up=Object.assign({},s,{event:e,zoomApplied:null}), got=T.fly(up,F,+f.metres,first.slice(1,4)); got.emitter.kfp[PLAY]=[[0,1,1,0,0]]; got.emitter.oneShot=true;
      Object.assign(up,got); if(up.marble3d) up.reach=F.rows?T.reach(up,F,+f.metres,up.marble3d.points):reach(up.marble3d,F,+f.metres); return up; }).filter(Boolean); }
  /* A shape above the head when the preview's rules have no marble to make it from (the simplified preview): the flight, size and
     light of hover() are the pack's own and need nothing of the rule but its color. */
  const wants=()=>!!(now&&now.hover&&now.hover.on&&now.hover.flight), real=r=>!!r&&RULE.test(String(r.id||''))&&!r.previewFilled&&!r.disabled;
  function bare(P){ const h=/^#[0-9a-f]{6}$/i.exec(P['hs-marbles-colour']||''), c=h?[1,3,5].map(i=>parseInt(h[0].slice(i,i+2),16)/255):[1,1,1], a=Math.min(1,Math.max(.1,(+P['fx-opacity']||100)/100)), rows=[[0,...c,a]];
    return {id:'sp_marbles',group:'marbles',previewFilled:true,texture:null,effect:{duration:1,playback:1,lodEvoMin:0,lodEvoMax:1},event:{zoom:[1,1],playback:[1,1],startRatio:0,endRatio:1,evo:[]},
      emitter:{oneShot:true,creation:{type:'Box'},target:{type:'Box'},kfp:{}},particle:{head:{},beh:{Age:{},Velocity:{},Colour:{},Size:{}},kfp:{[RGBA[0]]:rows,[RGBA[1]]:rows}}}; }
  function ready(res, P){ if(!wants()||!P||P['m3d-move']!=='hover'||!res||!Array.isArray(res.rules)||res.rules.some(real)) return res;
    const key=JSON.stringify([P['hs-marbles-colour'],P['fx-opacity']]), had=stood&&stood.get(res); if(had&&had.key===key) return had.out;
    const rules=res.rules.filter(r=>!(r&&/^sp_marbles/.test(String(r.id||'')))).concat([bare(P)]); if(res.rules.hostSteps) rules.hostSteps=res.rules.hostSteps;
    const out=Object.assign({},res,{rules}); if(stood) stood.set(res,{key,out}); return out; }
  function applyTo(res, tag, P){
    res=ready(res,P);
    if(!now||!res||!Array.isArray(res.rules)||!res.rules.some(r=>r&&RULE.test(String(r.id||'')))) return res;
    if(tagged!==!!tag){ tagged=!!tag; memo=cache(); }
    if(memo&&memo.has(res)) return memo.get(res);
    const rules=now.hover&&now.hover.on&&now.hover.flight?hover(res,!!tag):res.rules.map(r=>applyRule(r,now)); if(res.rules.hostSteps) rules.hostSteps=res.rules.hostSteps;
    const out=Object.assign({},res,{rules}); if(memo) memo.set(res,out);
    return out; }
  /* One piece p of a rule from applyTo, as draw items: p.w = its size in metres, p.angle = degrees round the upright axis, p.turn = a movement's own.
     cam (render-gl.js camera) = the graphics card draws it: one item instead of its triangles, the same picture. */
  const FROM=[-0.35,-0.78,0.52];   // where the light comes from
  function draw(rule, p, proj, TX, ground, items, cam){
    const M=rule.marble3d, tex=M&&TX.get(M.key,{src:M.src}); if(!tex||!(p.alpha>0.002)) return;
    const z=M.tumble&&(M.tumble.fade||M.tumble.ground)?p.pos[2]:Math.max(p.pos[2],ground-M.low*p.w), mid=proj([p.pos[0],p.pos[1],z]); if(!mid) return;
    const a=(p.angle||0)*Math.PI/180, c=Math.cos(a), s=Math.sin(a), turn=p.turn?Tag().pose(p):M.tumble?pose(M.tumble,p):q=>[q[0]*c-q[1]*s,q[0]*s+q[1]*c,q[2]];
    const solid=cam&&cam.piece(M,turn,[p.pos[0],p.pos[1],z],p.w,p.rgb,p.alpha,{light:M.light,from:FROM,cull:!M.open,sort:true});
    if(solid){ items.push({depth:mid[2],tex,additive:M.additive===true,lum:false,lift:false,solid,fb:0,key:M.key,rule:rule.id}); return; }
    const at=M.points.map(q=>{ const g=turn(q); return proj([p.pos[0]+g[0]*p.w,p.pos[1]+g[1]*p.w,z+g[2]*p.w]); });
    const seen=[]; for(const f of M.faces){ const q=at[f.at[0]], u=at[f.at[1]], v=at[f.at[2]]; if(!q||!u||!v) continue; const away=(u[0]-q[0])*(v[1]-q[1])-(u[1]-q[1])*(v[0]-q[0])>=0; if(away&&!M.open) continue; seen.push([q[2]+u[2]+v[2],f,away?-1:1,q,u,v]); }
    seen.sort((x,y)=>y[0]-x[0]);
    for(const [,f,way,...k] of seen){
      const [nx,ny,nz]=turn(f.n).map(x=>way*x), d=Math.max(0,FROM[0]*nx+FROM[1]*ny+FROM[2]*nz), l=M.light[0]+M.light[1]*d, w=M.light[2]*Math.pow(d,12), o=k.map(q=>[q[0],q[1]]); o.push(o[2]);
      items.push({depth:mid[2],tex,additive:M.additive===true,lum:false,lift:false,corners:o,uv:f.uv,uv1:f.uv,fb:0,col:[p.rgb[0]*l+w*p.rgb[0],p.rgb[1]*l+w*p.rgb[1],p.rgb[2]*l+w*p.rgb[2],p.alpha],key:M.key,rule:rule.id}); } }
  /* The name tag's 3D shape is made out of the marbles' rules (marble_3d.tag_on): the page's params with Marbles on, for the rules only. */
  const params=P=>now&&now.hover&&now.hover.on&&P&&P['m3d-move']==='hover'&&P['hs-marbles']!==true?Object.assign({},P,{'hs-marbles':true}):P;
  const api={params, set, resize, applyRule, applyTo, draw};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  if(root) root.MMMarble3dSim=api;
})(typeof window!=='undefined'?window:null);
