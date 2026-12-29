/* 1.9.3 Shards in the page's preview sim: the mirror of modmaker/shards.py.
   The card adds one rule, sp_shards. keys(d) makes the same keyframe rows as shards.keys() does for the pack, from the same numbers
   (window.MM_SHARDS, shards-data.js, generated), and tests/test_193_shards.py holds the two together. So a slider or a Movement shows at
   once, and what shows is what the pack gets. When the host's rules already carry sp_shards only its drawing settings are used.
   Card off, or the app's switch for it off: the rules object comes back as it was.
   Public: window.MMShardsSim = {paint, design, keys, READ, sig}. */
'use strict';
(function(){
const ON='hs-shards', D=()=>window.MM_SHARDS||null, C='ptxCreationDomain:m_', T='ptxTargetDomain:m_', E='ptxEmitterRule:m_';
const r5=x=>{ const v=Math.round(x*1e5)/1e5; return v===0?0:v; };
const one=(...v)=>[[0].concat([0,1,2,3].map(i=>r5(v[i]||0)))];
const READ=()=>Object.keys((D()||{}).defaults||{}).concat(['sprite-on','blood-off']);
/* the values the card stands on = shards.values */
function values(P){ const d=D(), out={}; P=P||{};
  Object.keys(d.defaults).forEach(k=>{ const def=d.defaults[k], v=P[k]; let x=def;
    if(v!=null&&v!==''){
      if(typeof def==='boolean') x=v===true||v==='true';
      else if(d.ranges[k]){ const n=+v; if(isFinite(n)) x=Math.min(d.ranges[k][1],Math.max(d.ranges[k][0],n)); }
      else if(k===ON+'-texture') x=d.textures.some(t=>t.id===v)?v:def;
      else if(k===ON+'-move') x=d.moves.some(m=>m.id===v)?v:def;
      else if(k===ON+'-align') x=v==='streak'?'streak':'flat';
      else x=/^#[0-9a-f]{6}$/i.test(v)?String(v).toUpperCase():def; }
    out[k]=x; });
  return out; }
function design(P){ const d=D(); if(!d||!P||P['sprite-on']===true) return null; const v=values(P); if(!v[ON]) return null;
  const out={}; Object.keys(v).forEach(k=>{ if(k!==ON) out[k.slice(ON.length+1)]=v[k]; }); return out; }
/* = shards._on_life */
function onLife(rows,stay){ const out=[];
  for(let i=0;i<rows.length;i++){ const row=rows[i], t=row[0]/stay;
    if(t>1){ const a=rows[i-1], k=(stay-a[0])/(row[0]-a[0]); if(out[out.length-1][0]<1-1e-6) out.push([1].concat(a.slice(1).map((x,j)=>x+(row[j+1]-x)*k))); break; }
    out.push([t].concat(row.slice(1))); }
  return out; }
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
/* = shards.shades */
function shades(d){ if(!d.colour) return [[0.8,0.8,0.8],[1,1,1]]; const a=rgb(d.colour); return d.colour2?[a,rgb(d.colour2)]:[a.map(x=>x*0.8),a]; }
/* = shards.keys */
function keys(d){ const S=D(), own=S.moves.find(x=>x.id===d.move)||S.moves[0], rows=own.rows||{}, m=own.rows?Object.assign({},S.moves[0],own):own, N=S.natural;
  const v=k=>+(d[k]==null?S.defaults[ON+'-'+k]:d[k]), spread=v('spread'), stay=v('stay'), stream=+m.stream||0;
  const fan=(Array.isArray(m.fan)?m.fan:[m.fan,m.fan,m.fan]).map(f=>f*spread), aim=m.aim;
  let reach=Math.hypot(aim[0],aim[1],Math.max(...(m.climb||[aim[2]]).map(Math.abs)))+Math.max(...fan), where=[0,0,0], half=[0.05,0.05,0.05], hollow=0;
  if(m.birth){ where=m.birth[0]; half=m.birth[1].map(h=>h*spread); hollow=m.birth[2]; if(!aim.some(Boolean)) reach=Math.max(reach,Math.max(...half)); }
  const speed=m.speed.map(s=>Math.min(S.speedCap/reach,s*v('speed'))), rate=v('count')/(stream||1), aims=[];
  if(m.turns) for(let i=0;i<S.streamKeys;i++){ const f=i/(S.streamKeys-1), a=2*Math.PI*m.turns*f; aims.push([r5(f),r5(Math.cos(a)),r5(Math.sin(a)),r5(m.climb[0]+(m.climb[1]-m.climb[0])*f),0]); }
  const emitter={[C+'positionKFP']:one(...where), [C+'sizeOuterKFP']:one(...half), [C+'sizeInnerKFP']:one(...half.map(h=>h*hollow)), [C+'rotationKFP']:one(0),
    [T+'positionKFP']:aims.length?aims:one(...aim), [T+'sizeOuterKFP']:one(...fan), [T+'sizeInnerKFP']:one(...fan.map(f=>f*m.inner)), [T+'rotationKFP']:one(0),
    [E+'spawnRateOverTimeKFP']:one(rate,rate), [E+'particleLifeKFP']:one(m.life[0]*stay,m.life[1]*stay,0.01,0.01), [E+'playbackRateScalarKFP']:one(1,0.01,0.01,0.01),
    [E+'speedScalarKFP']:one(...speed), [E+'sizeScalarKFP']:one(100,100,100), [E+'accnScalarKFP']:one(100,100,100,100), [E+'dampeningScalarKFP']:one(100,100,100,100)};
  const push=rows=>onLife(rows,stay).map(([t,x,y,z,g])=>[r5(t),r5(x),r5(y),r5(z-g*v('gravity')),0]), drag=onLife(m.drag,stay).map(([t,k])=>[r5(t),r5(k),r5(k),r5(k),0]);
  const size=S.length*v('size'), turned=Math.min(1,v('spin')/S.fullTurn), whd=(i,share)=>S.flip.map(row=>[r5(row[0]),r5(size*share*S.wide*(1-(1-row[i])*turned)),r5(size*share),0,0]);
  const [a,b]=shades(d), fade=v('fade')/100, alpha=v('opacity')/100, glint=v('glint')/100;
  const rgba=c=>[[0,...c.map(r5),r5(alpha)],[r5(fade),...c.map(r5),r5(alpha)],[1,...c.map(r5),0]];
  const spin=v('spin')*(m.turn==null?1:+m.turn), along=d.align==='streak', hi=along?0:spin?Math.min(N.cap,spin*N.bothWays):(N.on?N.drift:0), from=along?0:N.heading;
  return {one:stream?0:1, stream, E:Object.assign(emitter,rows.E), P:Object.assign({
    'ptxu_Acceleration:m_xyzMinKFP':push(m.lo), 'ptxu_Acceleration:m_xyzMaxKFP':push(m.hi), 'ptxu_Dampening:m_xyzMinKFP':drag, 'ptxu_Dampening:m_xyzMaxKFP':drag,
    'ptxu_Rotation:m_initialAngleMinKFP':one(-from), 'ptxu_Rotation:m_initialAngleMaxKFP':one(from), 'ptxu_Rotation:m_angleMinKFP':one(-hi), 'ptxu_Rotation:m_angleMaxKFP':one(hi),
    'ptxu_Size:m_whdMinKFP':whd(1,S.small), 'ptxu_Size:m_whdMaxKFP':whd(2,S.large), 'ptxu_Colour:m_rgbaMinKFP':rgba(a), 'ptxu_Colour:m_rgbaMaxKFP':rgba(b),
    'ptxu_Colour:m_emissiveIntensityKFP':S.glints.map(([t,x,y])=>[r5(t),r5(1+x*glint),r5(1+y*glint),0,0])},rows.P)}; }
/* The rule as the pack's copy of the game's layer has it, for as long as the host has not sent its own. */
const sphere=()=>({type:'Sphere',world:1,pointRel:0});
function blank(id){ return {id,emitterName:id,group:'kill',effect:{duration:0.4,playback:null,lodEvoMin:40,lodEvoMax:100},event:{startRatio:0,endRatio:1,playback:[1,1],zoom:[1,1],evo:[]},
  emitter:{oneShot:1,creation:sphere(),target:sphere(),kfp:{}},
  particle:{head:{CullMode:0,BlendSet:0,LightingMode:2,DepthWrite:0,DepthTest:1,AlphaBlend:1,TexFrameIDMin:0,TexFrameIDMax:0,DiffuseMode:0,ProjectionMode:0,IsLit:1,IsSoft:0,IsScreenSpace:0,ShaderTechnique:'RGBA_lit'},
    beh:{Age:{},Acceleration:{ReferenceSpace:0,IsAffectedByZoom:0,EnableGravity:0},Velocity:{},Rotation:{InitRotationMode:0,UpdateRotationMode:0,AccumulateAngle:1},Size:{KeyframeMode:0,IsProportional:1},
      Dampening:{ReferenceSpace:0,EnableAirResistance:0},Collision:{RadiusMult:1,RestSpeed:0.02,CollisionChance:100,KillChance:0,OverrideMinRadius:0},Colour:{KeyframeMode:0,RGBAMaxEnable:1,RGBAProportional:1,RGBCanTint:0},Sprite:{AlignmentMode:0}},
    kfp:{'ptxu_Collision:m_bouncinessKFP':[[0,30,55,0,0]],'ptxu_Collision:m_bounceDirVarKFP':[[0,0,0.4,0.2,0.6]]}}}; }
function picture(d){ const S=D(), tex=S.textures.some(t=>t.id===d.texture)?d.texture:S.defaults[ON+'-texture']; return S.assets+'/'+tex+(d.colour?'-tint':'')+'.webp'; }
function rule(base,d,P){ const k=keys(d), src=picture(d), name=D().tex+d.texture+(d.colour?'_t':''), b=base||blank(D().event);
  const beh=Object.assign({},b.particle.beh); delete beh.AnimateTexture;
  beh.Colour=Object.assign({},beh.Colour,{RGBAMaxEnable:1}); beh.Sprite=Object.assign({},beh.Sprite,{AlignmentMode:d.align==='streak'?1:0});
  const out=Object.assign({},b,{emitter:Object.assign({},b.emitter,{oneShot:k.one,kfp:Object.assign({},b.emitter.kfp,k.E)}),
    particle:Object.assign({},b.particle,{beh,head:Object.assign({},b.particle.head,{TexFrameIDMin:0,TexFrameIDMax:0,DiffuseMode:0}),kfp:Object.assign({},b.particle.kfp,k.P)}),
    texture:{name,key:'lib:'+name,src,grid:{cols:1,rows:1},mask:false},previewOnly:true});
  // born over the same seconds as in the pack, which makes the effect at least that long
  if(k.stream){ out.effect=Object.assign({},b.effect,{duration:k.stream}); out.event=Object.assign({},b.event,{startRatio:0,endRatio:1}); }
  delete out.tune; delete out.livePatchOff; out.disabled=(P||{})['blood-off']===true; return out; }
function paint(P,res){ const S=D(); if(!S||!res||!Array.isArray(res.rules)) return res;
  const d=design(P), i=res.rules.findIndex(r=>r&&r.id===S.event); if(!d&&i<0) return res;
  const rules=res.rules.slice(); if(res.rules.hostSteps) rules.hostSteps=res.rules.hostSteps;
  if(!d) rules.splice(i,1); else if(i<0) rules.push(rule(null,d,P)); else rules[i]=rule(res.rules[i],d,P);
  return Object.assign({},res,{rules}); }
window.MMShardsSim={paint,design,keys,picture,READ,sig:()=>''};
})();
