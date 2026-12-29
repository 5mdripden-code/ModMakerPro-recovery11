/* ModMaker ped preview: WEBGL LAYER for the ped (CPU-skinned) and the first-person pistol (static mesh).
   Draws into its own offscreen colour+depth target (2x supersampled), then blends onto the render-gl.js HDR target it is
   handed (INTEGRATE.md hook 1). Restores the GL state render-gl.js relies on. Basic diffuse + simple lighting only.
   window.MMPedGL.Layer(gl) -> {setPed(model), setPistol(model|null), pose(t), drawPed(target, viewProj), drawPistol(target, pistolCam), info(), dispose()}
   target = {fbo: WebGLFramebuffer|null, w, h, hdrScale}. */
'use strict';
(function(){
const VS=`attribute vec3 aPos; attribute vec3 aNrm; attribute vec2 aUv; uniform mat4 uMVP; uniform mat4 uModel; varying vec3 vN; varying vec2 vUv;
void main(){ vN=mat3(uModel)*aNrm; vUv=aUv; gl_Position=uMVP*vec4(aPos,1.0); }`;
const FS=`precision mediump float; varying vec3 vN; varying vec2 vUv; uniform sampler2D uTex; uniform vec4 uBase; uniform vec3 uL; uniform vec3 uL2; uniform vec3 uLight; uniform float uCut;
void main(){ vec4 c=texture2D(uTex,vUv)*uBase; if(c.a<uCut) discard; vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n;
  float d=uLight.x+uLight.y*max(dot(n,uL),0.0)+uLight.z*max(dot(n,uL2),0.0); gl_FragColor=vec4(c.rgb*d,1.0); }`;
const SVS=`attribute vec3 aPos; uniform mat4 uMVP; varying vec2 vQ; void main(){ vQ=aPos.xz; gl_Position=uMVP*vec4(aPos.x*0.46,0.003,aPos.z*0.30,1.0); }`;
const SFS=`precision mediump float; varying vec2 vQ; uniform float uA; void main(){ float r=length(vQ); gl_FragColor=vec4(0.0,0.0,0.0,uA*smoothstep(1.0,0.0,r)); }`;
const CVS=`attribute vec2 aPos; varying vec2 vUv; void main(){ vUv=aPos*0.5+0.5; gl_Position=vec4(aPos,0.0,1.0); }`;
const CFS=`precision mediump float; varying vec2 vUv; uniform sampler2D uTex; uniform float uHdr; void main(){ vec4 t=texture2D(uTex,vUv); gl_FragColor=vec4(t.rgb*uHdr,t.a); }`;
const LIGHT={ambient:0.36,key:0.72,rim:0.22,keyDir:[-0.45,0.75,0.55],rimDir:[0.6,0.3,-0.75]}; // ours, night street. TODO-calibrate against the clip
function Layer(gl){
  const isGL2=typeof WebGL2RenderingContext!=='undefined'&&gl instanceof WebGL2RenderingContext, u32=isGL2||!!gl.getExtension('OES_element_index_uint');
  const prog=(vs,fs,attrs)=>{ const p=gl.createProgram(); [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]].forEach(([t,s])=>{ const sh=gl.createShader(t); gl.shaderSource(sh,s); gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)) throw new Error('ped shader: '+gl.getShaderInfoLog(sh)); gl.attachShader(p,sh); });
    attrs.forEach((a,i)=>gl.bindAttribLocation(p,i,a)); gl.linkProgram(p); if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error('ped link: '+gl.getProgramInfoLog(p));
    const u={}; const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS); for(let i=0;i<n;i++){ const nm=gl.getActiveUniform(p,i).name; u[nm]=gl.getUniformLocation(p,nm); } return {p,u}; };
  const PM=prog(VS,FS,['aPos','aNrm','aUv']), PS=prog(SVS,SFS,['aPos']), PC=prog(CVS,CFS,['aPos']);
  const buf=(data,target,usage)=>{ const b=gl.createBuffer(); gl.bindBuffer(target||gl.ARRAY_BUFFER,b); gl.bufferData(target||gl.ARRAY_BUFFER,data,usage||gl.STATIC_DRAW); return b; };
  const quad=buf(new Float32Array([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1])), shadowQ=buf(new Float32Array([-1,0,-1,1,0,-1,1,0,1,-1,0,-1,1,0,1,-1,0,1]));
  const white=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,white); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
  const info={pedPrims:0,pedTris:0,pistolTris:0,textures:0,texErrors:[],ssaa:1,poseT:null};
  let RT=null;
  function target(w,h){ const max=gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), s=Math.max(1,Math.min(2,Math.floor(max/Math.max(w,h)))), W=w*s, H=h*s;
    if(RT&&RT.W===W&&RT.H===H) return RT; if(RT){ gl.deleteFramebuffer(RT.f); gl.deleteTexture(RT.t); gl.deleteRenderbuffer(RT.d); }
    const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER].forEach(k=>gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR)); [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T].forEach(k=>gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE));
    const d=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,d); gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,W,H);
    const f=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw new Error('ped: offscreen target incomplete'); info.ssaa=s; RT={f,t,d,W,H}; return RT; }
  function texFor(gltf,matI,cache){ const m=matI==null?null:gltf.materials[matI]; if(!m||m.image==null) return null; if(cache.has(m.image)) return cache.get(m.image);
    const im=gltf.images[m.image], slot={tex:null}; cache.set(m.image,slot); if(!im) return slot;
    const blob=new Blob([im.bytes],{type:im.mime}); // CSP: blob/ImageBitmap, no network
    const up=src=>{ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);
      const pot=x=>(x&(x-1))===0, mip=isGL2||(pot(src.width)&&pot(src.height)); if(mip) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,src.width<=4?gl.NEAREST:gl.LINEAR);
      if(!mip){ gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); }
      slot.tex=t; info.textures++; if(layer.onChange) layer.onChange(); };
    slot.ready=(typeof createImageBitmap==='function'?createImageBitmap(blob):Promise.reject(new Error('no createImageBitmap'))).then(up).catch(()=>new Promise(res=>{ const url=URL.createObjectURL(blob), i=new Image();
      i.onload=()=>{ up(i); URL.revokeObjectURL(url); res(); }; i.onerror=()=>{ info.texErrors.push('image '+m.image); URL.revokeObjectURL(url); res(); }; i.src=url; }));
    return slot; }
  function upload(model,dynamic){ const gltf=model.gltf, cache=new Map(), geo=model.skin(dynamic?0:null);
    return geo.map(g=>{ const p=g.prim, cnt=p.pos.count, uv=p.uv?p.uv.data:new Float32Array(cnt*2); let idx=p.idx?p.idx.data:null, type=gl.UNSIGNED_SHORT, n=idx?idx.length:cnt;
      if(idx&&idx instanceof Uint32Array){ if(u32) type=gl.UNSIGNED_INT; else if(cnt<65536) idx=Uint16Array.from(idx); else throw new Error('ped: mesh needs 32-bit indices'); }
      if(idx&&idx instanceof Uint8Array) idx=Uint16Array.from(idx);
      const mat=p.material==null?{baseColor:[0.75,0.75,0.78,1],alphaMode:'OPAQUE',alphaCutoff:0.5}:gltf.materials[p.material];
      return {prim:p,pos:buf(g.pos,gl.ARRAY_BUFFER,dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW),nrm:buf(g.nrm,gl.ARRAY_BUFFER,dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW),uv:buf(uv),
        idx:idx?buf(idx,gl.ELEMENT_ARRAY_BUFFER):null,type,n,base:mat.baseColor||[1,1,1,1],cut:mat.alphaMode==='OPAQUE'?-1:(mat.alphaMode==='MASK'?mat.alphaCutoff:0.5),tex:texFor(gltf,p.material,cache)}; }); }
  let ped=null, pedModel=null, pistol=null;
  // our stand-in pistol: plain grey blocks, +X = barrel, metres (no real gun likeness)
  function standIn(){ const P=[],N=[],I=[]; const box=(lo,hi)=>{ const F=[[0,1],[0,-1],[1,1],[1,-1],[2,1],[2,-1]];
      for(const [ax,s] of F){ const b=P.length/3, u=(ax+1)%3, v=(ax+2)%3; for(const [a,c] of [[0,0],[1,0],[1,1],[0,1]]){ const p=[0,0,0]; p[ax]=s>0?hi[ax]:lo[ax]; p[u]=a?hi[u]:lo[u]; p[v]=c?hi[v]:lo[v]; const n=[0,0,0]; n[ax]=s; P.push(...p); N.push(...n); }
        I.push(...(s<0?[b,b+2,b+1,b,b+3,b+2]:[b,b+1,b+2,b,b+2,b+3])); } };
    box([0,0.02,-0.014],[0.19,0.052,0.014]); box([0.012,-0.075,-0.015],[0.055,0.02,0.015]); box([0.055,-0.01,-0.004],[0.075,0.02,0.004]);
    return [{pos:buf(new Float32Array(P)),nrm:buf(new Float32Array(N)),uv:buf(new Float32Array(P.length/3*2)),idx:buf(new Uint16Array(I),gl.ELEMENT_ARRAY_BUFFER),type:gl.UNSIGNED_SHORT,n:I.length,base:[0.42,0.43,0.46,1],cut:-1,tex:null}]; }
  const STANDIN_MUZZLE=[0.195,0.036,0];
  function save(){ return null; }
  function restore(tg){ gl.bindFramebuffer(gl.FRAMEBUFFER,tg&&tg.fbo||null); if(tg) gl.viewport(0,0,tg.w,tg.h);
    gl.useProgram(null); gl.bindBuffer(gl.ARRAY_BUFFER,null); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.depthMask(true);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA); gl.activeTexture(gl.TEXTURE0);
    gl.clearColor(0.02,0.02,0.04,1); gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2); gl.enableVertexAttribArray(0); }
  function begin(tg){ const r=target(tg.w,tg.h); gl.bindFramebuffer(gl.FRAMEBUFFER,r.f); gl.viewport(0,0,r.W,r.H); gl.clearColor(0,0,0,0); gl.clearDepth(1); gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); return r; }
  function meshes(list,mvp,model){ gl.useProgram(PM.p); gl.uniformMatrix4fv(PM.u.uMVP,false,mvp); gl.uniformMatrix4fv(PM.u.uModel,false,model);
    const n=v=>{ const l=Math.hypot(...v); return v.map(x=>x/l); }; gl.uniform3fv(PM.u.uL,n(LIGHT.keyDir)); gl.uniform3fv(PM.u.uL2,n(LIGHT.rimDir)); gl.uniform3f(PM.u.uLight,LIGHT.ambient,LIGHT.key,LIGHT.rim);
    gl.activeTexture(gl.TEXTURE0); gl.uniform1i(PM.u.uTex,0); [0,1,2].forEach(i=>gl.enableVertexAttribArray(i));
    for(const m of list){ gl.bindBuffer(gl.ARRAY_BUFFER,m.pos); gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0); gl.bindBuffer(gl.ARRAY_BUFFER,m.nrm); gl.vertexAttribPointer(1,3,gl.FLOAT,false,0,0);
      gl.bindBuffer(gl.ARRAY_BUFFER,m.uv); gl.vertexAttribPointer(2,2,gl.FLOAT,false,0,0); gl.bindTexture(gl.TEXTURE_2D,m.tex&&m.tex.tex||white); gl.uniform4fv(PM.u.uBase,m.base); gl.uniform1f(PM.u.uCut,m.cut);
      if(m.idx){ gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.idx); gl.drawElements(gl.TRIANGLES,m.n,m.type,0); } else gl.drawArrays(gl.TRIANGLES,0,m.n); }
    gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2); }
  function composite(tg,r){ gl.bindFramebuffer(gl.FRAMEBUFFER,tg.fbo||null); gl.viewport(0,0,tg.w,tg.h); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(PC.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,r.t); gl.uniform1i(PC.u.uTex,0); gl.uniform1f(PC.u.uHdr,tg.hdrScale==null?1:tg.hdrScale);
    gl.bindBuffer(gl.ARRAY_BUFFER,quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,8,0); gl.drawArrays(gl.TRIANGLES,0,6); }
  const I4=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
  const layer={
    setPed(model){ ped=null; pedModel=model||null; info.poseT=null; if(!model) return; ped=upload(model,true); info.pedPrims=ped.length; info.pedTris=ped.reduce((a,m)=>a+m.n/3,0); },
    setPistol(model){ pistol=model?upload(model,false):standIn(); info.pistolTris=pistol.reduce((a,m)=>a+m.n/3,0); info.pistolStandIn=!model; },
    standInMuzzle:STANDIN_MUZZLE,
    pose(t){ if(!ped||!pedModel||t===info.poseT) return; info.poseT=t; const geo=pedModel.skin(t);
      geo.forEach((g,i)=>{ gl.bindBuffer(gl.ARRAY_BUFFER,ped[i].pos); gl.bufferSubData(gl.ARRAY_BUFFER,0,g.pos); gl.bindBuffer(gl.ARRAY_BUFFER,ped[i].nrm); gl.bufferSubData(gl.ARRAY_BUFFER,0,g.nrm); }); },
    drawPed(tg,viewProj,opt){ if(!ped) return false; try{ const r=begin(tg);
        if(!(opt&&opt.noShadow)){ gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(PS.p); gl.uniformMatrix4fv(PS.u.uMVP,false,viewProj); gl.uniform1f(PS.u.uA,0.5);
          gl.bindBuffer(gl.ARRAY_BUFFER,shadowQ); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,12,0); gl.drawArrays(gl.TRIANGLES,0,6); gl.disable(gl.BLEND); gl.depthMask(true); }
        meshes(ped,viewProj,I4); composite(tg,r); } finally { restore(tg); } return true; },
    drawPistol(tg,pc){ if(!pistol) return false; try{ const r=begin(tg); meshes(pistol,pc.mvp,pc.model); composite(tg,r); } finally { restore(tg); } return true; },
    info(){ return Object.assign({},info); },
    dispose(){ if(RT){ gl.deleteFramebuffer(RT.f); gl.deleteTexture(RT.t); gl.deleteRenderbuffer(RT.d); RT=null; } ped=pistol=null; },
    onChange:null
  };
  return layer;
}
window.MMPedGL={Layer,LIGHT};
})();
