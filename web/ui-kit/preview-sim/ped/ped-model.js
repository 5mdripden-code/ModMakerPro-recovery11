/* ModMaker ped preview: MODEL + LOADER. Pose sampling, CPU skinning, head-bone lookup, true-scale metadata, host result
   handling and the fallback chain (proposal.md). Needs glb.js. window.MMPedModel = {Model, load, mergeMeta, CODES, LIMITS, mapHostReason}.
   Host shape (coding engineer, built 2026-10-22): getPreviewPed() / getPreviewPistol() ->
     {ok:true, kind, file, glb:'data:model/gltf-binary;base64,...', mime, bytes, sha256, pedHeightM, headBone, clip, muzzle, modmaker:{same}, upAxis:'Y', units:'m', origin, source}
       + cacheKey, finishedAt (either may be null), + warning:{code:'ped_clip_failed', message} when the clip failed (the GLB is static)
     {ok:false, code:'<kind>_preview_off'|'<kind>_not_exported'|'<kind>_glb_missing'|'<kind>_glb_invalid'|'<kind>_export_failed'|'<kind>_codewalker_needed',
      reason:'disabled'|'missing'|'too_large'|'invalid'|'export_failed'|'codewalker_needed', message?}  (no status file + no GLB = <kind>_not_exported / missing)
   Host codes are used as they are; a missing/unknown code falls back to the reason (mapHostReason).
   Metadata: the bridge result wins field by field (modmaker:{} first, then the same keys at the top level); the GLB's
   scene.extras.modmaker fills gaps; then values derived from the mesh. */
'use strict';
(function(){
const G=window.MMGlb, M=G.M;
const LIMITS={ // PROPOSED by gta (Jay to agree): outside -> ped_scale_missing
  pedHeightM:[1.55,2.05], headHeightM:[0.20,0.30], maxBytes:25*1024*1024, headBoneTag:31086, headBoneName:'SKEL_Head', muzzleNode:'Gun_Muzzle',
  staticClipS:0.1,   // a clip shorter than this is a pose: we play a short drop into it
  dropS:0.5          // length of that drop. TODO-calibrate (in game the fall is ragdoll physics, not a clip: it can't match exactly)
};
const CODES={ // kit text per code; note: 'simplified' = effect only + Simplified preview note, 'nomotion' = bind pose line, null = no note
  ped_caps_off:{note:null,figure:false}, ped_preview_off:{note:null,figure:false}, // feature off: today's preview, no note
  ped_not_exported:{note:'simplified',figure:false}, ped_export_failed:{note:'simplified',figure:false}, ped_codewalker_needed:{note:'simplified',figure:false},
  ped_glb_missing:{note:'simplified',figure:false}, ped_glb_invalid:{note:'simplified',figure:false}, ped_scale_missing:{note:'simplified',figure:false},
  ped_clip_failed:{note:'nomotion',figure:true},
  pistol_caps_off:{note:null}, pistol_preview_off:{note:null}, pistol_codewalker_needed:{note:null}, pistol_not_exported:{note:null}, pistol_export_failed:{note:null}, pistol_glb_invalid:{note:null}, pistol_glb_missing:{note:null}
};
const NOTE_TEXT={simplified:{title:'Simplified preview',text:"Effect only. Your game's character couldn't load."},nomotion:{title:null,text:'Figure shown without motion.'}};
const CODEWALKER_ACTION=null; // 1.24.1 DEPRECATED (tools are bundled in ModMaker Pro): no setup link. *_codewalker_needed keeps its code and shows TOOLS_TEXT
const TOOLS_TEXT='Preview tools missing. Reinstall ModMaker Pro.'; // the one generic line for the deprecated tools codes (setup-ui.js TOOLS_MSG)
function mapHost(kind,res){ const c=res&&typeof res.code==='string'?res.code:''; if(c&&CODES[c]&&c.indexOf(kind+'_')===0) return c; return mapHostReason(kind,res&&res.reason); }
function mapHostReason(kind,reason){ const r=String(reason||'').toLowerCase();
  if(r==='disabled') return kind+'_preview_off'; if(r==='missing') return kind+'_not_exported';
  if(r==='too_large'||r==='invalid'||r==='bad_glb') return kind+'_glb_invalid';
  if(/codewalker|^cw/.test(r)) return kind+'_codewalker_needed'; if(r==='export_failed') return kind+'_export_failed'; if(r==='glb_missing'||r==='file_missing') return kind+'_glb_missing'; return kind+'_export_failed'; }

// ---------- Model: pose, skinning, head ----------
function Model(gltf,opts){
  opts=opts||{}; const N=gltf.nodes, self={gltf,log:[]};
  const rest=N.map(n=>n.matrix?{m:n.matrix}:{t:n.t.slice(),r:n.r.slice(),s:n.s.slice()});
  const anim=gltf.anim, clipOk=!!anim&&!gltf.clipError&&!opts.forceBindPose;
  self.clipOk=clipOk; self.clipError=clipOk?null:(gltf.clipError||'clip disabled');
  self.duration=clipOk?anim.duration:0;
  function sample(s,t){ const T=s.times, n=s.n, last=T.length-1;
    if(t<=T[0]) return Array.from(s.values.subarray(0,n)); if(t>=T[last]) return Array.from(s.values.subarray(last*n,last*n+n));
    let i=0; while(i<last&&T[i+1]<t) i++; const a=Array.from(s.values.subarray(i*n,i*n+n)); if(s.interp==='STEP') return a;
    const b=Array.from(s.values.subarray((i+1)*n,(i+1)*n+n)), k=(t-T[i])/(T[i+1]-T[i]||1); return n===4?M.slerp(a,b,k):M.lerp(a,b,k); }
  // local TRS at time t (s since the hit). Static-pose clip: blend from rest into it over dropS.
  function locals(t){ const L=rest.map(r=>r.m?{m:r.m}:{t:r.t.slice(),r:r.r.slice(),s:r.s.slice()}); if(!clipOk||t==null) return L;
    const isPose=anim.duration<LIMITS.staticClipS, ct=isPose?anim.duration:Math.min(Math.max(t,0),anim.duration), k=isPose?Math.min(1,Math.max(0,t/LIMITS.dropS)):1, e=k*k*(3-2*k);
    for(const c of anim.channels){ const l=L[c.node]; if(l.m) continue; const v=sample(c.sampler,ct), key=c.path==='translation'?'t':c.path==='rotation'?'r':'s';
      l[key]=e>=1?v:(key==='r'?M.slerp(l.r,v,e):M.lerp(l[key],v,e)); }
    return L; }
  function worlds(t){ const L=locals(t), W=new Array(N.length);
    const visit=(i,parent)=>{ const l=L[i], m=l.m?l.m:M.trs(l.t,l.r,l.s); W[i]=parent?M.mul(parent,m):m; N[i].children.forEach(c=>visit(c,W[i])); };
    gltf.scene.forEach(i=>visit(i,null)); N.forEach((n,i)=>{ if(!W[i]) visit(i,null); }); return W; }
  self.worlds=worlds;
  // skinned (or static) geometry in model space (glTF Y-up, metres): [{prim, pos:Float32Array, nrm:Float32Array}]
  const drawNodes=N.filter(n=>n.mesh!=null);
  self.skin=function(t){ const W=worlds(t), out=[];
    for(const n of drawNodes){ const mesh=gltf.meshes[n.mesh], sk=n.skin!=null?gltf.skins[n.skin]:null;
      const JM=sk?sk.joints.map((j,k)=>M.mul(W[j],sk.ibm[k])):null;
      for(const p of mesh.primitives){ const P=p.pos.data, Nn=p.nrm&&p.nrm.data, cnt=p.pos.count, pos=new Float32Array(cnt*3), nrm=new Float32Array(cnt*3);
        const skinned=JM&&p.joints&&p.weights, Wm=W[n.index];
        for(let v=0;v<cnt;v++){ const x=P[v*3],y=P[v*3+1],z=P[v*3+2]; let nx=Nn?Nn[v*3]:0, ny=Nn?Nn[v*3+1]:1, nz=Nn?Nn[v*3+2]:0; let ox=0,oy=0,oz=0,mx=0,my=0,mz=0;
          if(skinned){ let ws=0; for(let k=0;k<4;k++){ const w=p.weights.data[v*4+k]; if(!w) continue; const m=JM[p.joints.data[v*4+k]]; if(!m) continue; ws+=w;
              ox+=w*(m[0]*x+m[4]*y+m[8]*z+m[12]); oy+=w*(m[1]*x+m[5]*y+m[9]*z+m[13]); oz+=w*(m[2]*x+m[6]*y+m[10]*z+m[14]);
              mx+=w*(m[0]*nx+m[4]*ny+m[8]*nz); my+=w*(m[1]*nx+m[5]*ny+m[9]*nz); mz+=w*(m[2]*nx+m[6]*ny+m[10]*nz); }
            if(ws>0&&Math.abs(ws-1)>1e-4){ ox/=ws; oy/=ws; oz/=ws; } }
          else { const m=Wm; ox=m[0]*x+m[4]*y+m[8]*z+m[12]; oy=m[1]*x+m[5]*y+m[9]*z+m[13]; oz=m[2]*x+m[6]*y+m[10]*z+m[14]; mx=m[0]*nx+m[4]*ny+m[8]*nz; my=m[1]*nx+m[5]*ny+m[9]*nz; mz=m[2]*nx+m[6]*ny+m[10]*nz; }
          const l=Math.hypot(mx,my,mz)||1; pos[v*3]=ox; pos[v*3+1]=oy; pos[v*3+2]=oz; nrm[v*3]=mx/l; nrm[v*3+1]=my/l; nrm[v*3+2]=mz/l; }
        out.push({prim:p,pos,nrm}); } }
    return out; };
  self.findNode=function(name,tag){ let n=null; if(name) n=N.find(x=>x.name===name); if(!n&&tag!=null) n=N.find(x=>x.extras&&+x.extras.boneTag===tag); return n||null; };
  self.nodePos=function(node,t){ if(!node) return null; const W=worlds(t); return [W[node.index][12],W[node.index][13],W[node.index][14]]; };
  self.bounds=function(t){ let lo=[Infinity,Infinity,Infinity], hi=[-Infinity,-Infinity,-Infinity]; for(const g of self.skin(t)) for(let i=0;i<g.pos.length;i+=3) for(let c=0;c<3;c++){ lo[c]=Math.min(lo[c],g.pos[i+c]); hi[c]=Math.max(hi[c],g.pos[i+c]); } return {min:lo,max:hi}; };
  return self;
}
// ---------- metadata: bridge first, GLB second, derived last ----------
const isNum=x=>typeof x==='number'&&isFinite(x), isV3=a=>Array.isArray(a)&&a.length===3&&a.every(isNum);
const topV=(t,c)=>isNum(t)?(isV3(c)?[c[0],t,c[2]]:[0,t,0]):t; // headTopM may come as a height (number) or a point
/* clip.loop (gta's export): {mode:'reset', periodS, fallEndS, holdUntilS}. Missing fields default to LOOP_DEFAULT.
   The kit's loop-length / gap controls override periodS ('Full' = periodS). mode 'reset' = hard reset to frame 0 on restart. */
const LOOP_DEFAULT={mode:'reset',periodS:2.0,fallEndS:1.60,holdUntilS:2.0};
function loopMeta(bc,gc){ const b=(bc&&bc.loop)||{}, g=(gc&&gc.loop)||{}, o={source:{}}; // loop:null (bind-pose export) = static figure; periodS still drives the effect loop
  for(const k of ['mode','periodS','fallEndS','holdUntilS']){ const ok=k==='mode'?(x=>typeof x==='string'&&!!x):(x=>isNum(x)&&x>=0);
    if(ok(b[k])){ o[k]=b[k]; o.source[k]='bridge'; } else if(ok(g[k])){ o[k]=g[k]; o.source[k]='glb'; } else { o[k]=LOOP_DEFAULT[k]; o.source[k]='default'; } }
  if(o.mode!=='reset'){ o.source.modeNote='unknown mode '+o.mode+' -> reset'; o.mode='reset'; } return o; }
function bridgeMeta(res){ if(!res) return null; const m=res.modmaker||{}, k=['pedHeightM','headBone','clip','muzzle'], o={};
  k.forEach(x=>{ const a=m[x], b=res[x]; o[x]=a&&typeof a==='object'&&b&&typeof b==='object'?Object.assign({},b,a):(a!=null?a:b); }); return o; }
function mergeMeta(bridgeMeta,glbMeta,model){
  const b=bridgeMeta||{}, g=glbMeta||{}, bh=b.headBone||{}, gh=g.headBone||{}, bc=b.clip||{}, gc=g.clip||{}, src={};
  const pick=(k,bv,gv,ok)=>{ if(ok(bv)){ src[k]='bridge'; return bv; } if(ok(gv)){ src[k]='glb'; return gv; } src[k]=null; return undefined; };
  const meta={pedHeightM:pick('pedHeightM',b.pedHeightM,g.pedHeightM,isNum),
    headBone:{name:pick('headBone.name',bh.name,gh.name,x=>typeof x==='string'&&!!x)||LIMITS.headBoneName,
      bindPosM:pick('headBone.bindPosM',bh.bindPosM,gh.bindPosM,isV3),
      headCenterM:pick('headBone.headCenterM',bh.headCenterM,gh.headCenterM,isV3), headTopM:pick('headBone.headTopM',topV(bh.headTopM,bh.headCenterM),topV(gh.headTopM,gh.headCenterM),isV3), hitPosM:pick('headBone.hitPosM',bh.hitPosM,gh.hitPosM,isV3), headHeightM:pick('headBone.headHeightM',bh.headHeightM,gh.headHeightM,isNum)},
    clip:{name:pick('clip.name',bc.name,gc.name,x=>typeof x==='string'),fps:pick('clip.fps',bc.fps,gc.fps,isNum),durationS:pick('clip.durationS',bc.durationS,gc.durationS,isNum),
      hitFrame:pick('clip.hitFrame',bc.hitFrame,gc.hitFrame,isNum),decoded:pick('clip.decoded',bc.decoded,gc.decoded,x=>typeof x==='boolean'),loop:loopMeta(bc,gc)}};
  if(model){ // derive what's still missing (gta's definitions)
    const head=model.findNode(meta.headBone.name,LIMITS.headBoneTag); meta.headNode=head?head.name:null;
    const bb=model.bounds(null);
    if(meta.pedHeightM==null&&isFinite(bb.max[1])){ meta.pedHeightM=bb.max[1]-Math.min(0,bb.min[1]); src.pedHeightM='derived'; }
    if(!meta.headBone.bindPosM&&head){ meta.headBone.bindPosM=model.nodePos(head,null); src['headBone.bindPosM']='derived'; }
    if(!meta.headBone.hitPosM&&meta.headBone.bindPosM){ meta.headBone.hitPosM=meta.headBone.bindPosM.slice(); src['headBone.hitPosM']='derived (hitFrame 0 = bind)'; }
    const hb=meta.headBone;
    if(hb.headHeightM==null&&hb.headCenterM&&hb.headTopM){ hb.headHeightM=2*(hb.headTopM[1]-hb.headCenterM[1]); src['headBone.headHeightM']='derived (headTopM-headCenterM)x2'; }
    if(meta.headBone.headHeightM==null&&meta.headBone.bindPosM&&isFinite(bb.max[1])){ meta.headBone.headHeightM=(bb.max[1]-meta.headBone.bindPosM[1])*2; src['headBone.headHeightM']='derived'; }
  }
  meta.source=src; if(model) meta.anchor=headAnchor(model,meta,effectTime(model,meta)); return meta;
}
/* Head anchor = centre of the head sphere (effect origin + hit sphere), glTF model space, metres. Generic, nothing per-export:
   1. headBone.headCenterM (bridge or GLB) when present ('headCenterM')
   2. else head bone bind position + [0, headHeightM/2, 0] ('headBone+half') -- SKEL_Head can sit at the jaw or the neck
   Either point is carried by the head bone: centre(t) = W_head(t) * inverse(W_head(rest)) * centre(bind). radius = headHeightM/2. */
function headAnchor(model,meta,t){ if(!meta||!meta.headBone) return null; const hb=meta.headBone, hh=hb.headHeightM; let cb=null, from=null;
  if(isV3(hb.headCenterM)){ cb=hb.headCenterM; from='headCenterM'; }
  else if(isV3(hb.bindPosM)&&isNum(hh)){ cb=[hb.bindPosM[0],hb.bindPosM[1]+hh/2,hb.bindPosM[2]]; from='headBone+half'; }
  if(!cb) return null; const node=model&&model.findNode(hb.name,LIMITS.headBoneTag); let c=cb.slice();
  if(node&&t!=null&&model.clipOk){ const Wt=model.worlds(t)[node.index], Wr=model.worlds(null)[node.index]; c=M.point(M.mul(Wt,M.invert(Wr)),cb); }
  return {centerM:c,radiusM:isNum(hh)?hh/2:null,from}; }
// effect time on our timeline (s since the hit): the clip's hitFrame for a real clip, the standing pose (null) otherwise
function effectTime(model,meta){ if(!model||!model.clipOk||!model.duration||model.duration<LIMITS.staticClipS) return null; const c=meta.clip||{};
  return isNum(c.hitFrame)&&isNum(c.fps)&&c.fps>0?Math.min(model.duration,c.hitFrame/c.fps):0; }
function validScale(meta){ const h=meta.pedHeightM, hh=meta.headBone&&meta.headBone.headHeightM, L=LIMITS;
  if(!isNum(h)||h<L.pedHeightM[0]||h>L.pedHeightM[1]) return 'pedHeightM '+(isNum(h)?h.toFixed(3):'missing')+' outside '+L.pedHeightM.join('-');
  if(!isNum(hh)||hh<L.headHeightM[0]||hh>L.headHeightM[1]) return 'headHeightM '+(isNum(hh)?hh.toFixed(3):'missing')+' outside '+L.headHeightM.join('-');
  if(!isV3(meta.headBone.bindPosM)&&!isV3(meta.headBone.headCenterM)) return 'head position missing (no headCenterM, no head bone)'; return null; }
async function sha256hex(u8){ try{ if(!(window.crypto&&crypto.subtle)) return null; const h=await crypto.subtle.digest('SHA-256',u8); return Array.from(new Uint8Array(h)).map(b=>b.toString(16).padStart(2,'0')).join(''); }catch(e){ return null; } }
// host result -> bytes (or a code)
async function bytesFrom(kind,res,log){
  if(!res||res.ok!==true) return {code:mapHost(kind,res)};
  if(res.upAxis&&res.upAxis!=='Y') return {code:kind+'_glb_invalid',why:'upAxis '+res.upAxis+' (page expects Y)'};
  if(res.units&&res.units!=='m') return {code:kind+'_glb_invalid',why:'units '+res.units+' (page expects m)'};
  if(isNum(res.bytes)&&res.bytes>LIMITS.maxBytes) return {code:kind+'_glb_invalid',why:'over 25 MB'};
  const src=res.glb!=null?res.glb:res.base64; // glb = data: URL (decodeBase64 strips the prefix); base64 = earlier draft shape
  if(src==null) return {code:kind+'_glb_missing',why:'no glb in the result'};
  let u8; try{ u8=src instanceof ArrayBuffer||ArrayBuffer.isView(src)?new Uint8Array(src.buffer||src):G.decodeBase64(src); }catch(e){ return {code:kind+'_glb_invalid',why:'base64: '+e.message}; }
  if(!u8.byteLength) return {code:kind+'_glb_invalid',why:'empty'}; if(u8.byteLength>LIMITS.maxBytes) return {code:kind+'_glb_invalid',why:'over 25 MB'};
  if(isNum(res.bytes)&&res.bytes!==u8.byteLength) return {code:kind+'_glb_invalid',why:'bytes mismatch '+res.bytes+' vs '+u8.byteLength};
  if(res.sha256){ const h=await sha256hex(u8); if(h&&h!==String(res.sha256).toLowerCase()) return {code:kind+'_glb_invalid',why:'sha256 mismatch'}; if(!h) log.push(kind+': sha256 not checked (no crypto.subtle)'); }
  return {u8};
}
/* load({bridge, caps, forceBindPose}) -> Promise<state>. Never throws.
   state.ped = {ok, code, model, meta, figure:'animated'|'bindpose'|null}; state.pistol = {ok, code, model, standIn, muzzle:{posM, from:'node'|'tip'|'standin'}}
   state.note = null | {kind, title, text}; state.log = [strings for debug()] */
async function load(o){
  o=o||{}; const b=o.bridge||{}, caps=o.caps||{}, log=[], st={ped:{ok:false,code:null,model:null,meta:null,figure:null},pistol:{ok:false,code:null,model:null,standIn:true,muzzle:null},note:null,log};
  // ped
  try{
    if(caps.previewPed!==true||typeof b.getPreviewPed!=='function') st.ped.code='ped_caps_off';
    else { const res=await b.getPreviewPed(), r=await bytesFrom('ped',res,log);
      if(r.code){ st.ped.code=r.code; if(r.why) log.push('ped: '+r.why); if(res&&res.message) log.push('ped host: '+res.message); }
      else { let gltf; try{ gltf=G.parse(r.u8); }catch(e){ st.ped.code='ped_glb_invalid'; log.push('ped: '+e.message); }
        if(gltf){ if(!gltf.meshes.length){ st.ped.code='ped_glb_invalid'; log.push('ped: no mesh'); }
          else { const model=Model(gltf,{forceBindPose:o.forceBindPose}), meta=mergeMeta(bridgeMeta(res),gltf.modmaker,model), bad=validScale(meta);
            if(meta.clip&&meta.clip.decoded===false&&model.clipOk){ model.clipOk=false; model.clipError='host says clip not decoded'; }
            const w=res.warning; if(w&&w.code==='ped_clip_failed'){ model.clipOk=false; model.clipError='host warning: '+(w.message||'clip failed'); }
            meta.anchor=headAnchor(model,meta,effectTime(model,meta));
            meta.cacheKey=res.cacheKey==null?null:res.cacheKey; meta.finishedAt=res.finishedAt==null?null:res.finishedAt;
            if(bad){ st.ped.code='ped_scale_missing'; log.push('ped: '+bad); }
            else { st.ped.ok=true; st.ped.model=model; st.ped.meta=meta; st.ped.figure=model.clipOk?'animated':'bindpose';
              if(!model.clipOk){ st.ped.code='ped_clip_failed'; log.push('ped: clip -> bind pose ('+model.clipError+')'); } } } } } }
  }catch(e){ st.ped.ok=false; st.ped.model=null; st.ped.code='ped_export_failed'; log.push('ped: '+(e&&e.message||e)); }
  // pistol (core v1; any failure = our stand-in, no note)
  try{
    if(caps.previewPistol!==true||typeof b.getPreviewPistol!=='function') st.pistol.code='pistol_caps_off';
    else { const res=await b.getPreviewPistol(), r=await bytesFrom('pistol',res,log);
      if(r.code){ st.pistol.code=r.code; if(r.why) log.push('pistol: '+r.why); if(res&&res.message) log.push('pistol host: '+res.message); }
      else { let gltf; try{ gltf=G.parse(r.u8); if(!gltf.meshes.length) throw new Error('glb: no mesh'); }catch(e){ gltf=null; st.pistol.code='pistol_glb_invalid'; log.push('pistol: '+e.message); }
        if(gltf){ const model=Model(gltf,{forceBindPose:true}), bm=bridgeMeta(res)||{}, mz=Object.assign({},(gltf.modmaker||{}).muzzle||{},bm.muzzle||{});
          let posM=isV3(mz.posM)?mz.posM:null, from=posM?'meta':null;
          if(!posM){ const n=model.findNode(mz.node||LIMITS.muzzleNode,null); if(n){ posM=model.nodePos(n,null); from='node'; } }
          if(!posM){ const bb=model.bounds(null); let best=null; for(const g of model.skin(null)) for(let i=0;i<g.pos.length;i+=3) if(!best||g.pos[i]>best[0]) best=[g.pos[i],g.pos[i+1],g.pos[i+2]];
            posM=best||[bb.max[0],0,0]; from='tip'; log.push('pistol: no '+LIMITS.muzzleNode+' node, muzzle = mesh +X tip'); }
          st.pistol.ok=true; st.pistol.standIn=false; st.pistol.model=model; st.pistol.muzzle={posM,from}; } } }
  }catch(e){ st.pistol.ok=false; st.pistol.model=null; st.pistol.standIn=true; st.pistol.code='pistol_export_failed'; log.push('pistol: '+(e&&e.message||e)); }
  if(!st.pistol.ok) st.pistol.muzzle={posM:null,from:'standin'};
  const c=st.ped.code&&CODES[st.ped.code]; if(c&&c.note) st.note=Object.assign({kind:c.note},NOTE_TEXT[c.note]);
  if(st.note&&st.ped.code==='ped_codewalker_needed') st.note.text=TOOLS_TEXT; // 1.24.1: generic line, no action
  return st;
}
window.MMPedModel={Model,load,mergeMeta,headAnchor,effectTime,loopMeta,LOOP_DEFAULT,bridgeMeta,validScale,mapHost,mapHostReason,CODES,LIMITS,NOTE_TEXT,CODEWALKER_ACTION,TOOLS_TEXT};
})();
