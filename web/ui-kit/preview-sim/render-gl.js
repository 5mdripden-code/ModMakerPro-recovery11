/* ModMaker preview sim: WEBGL RENDERER. Scene (drawn ped/city from preview-scene.js) -> HDR buffer, particles composited
   with their real blend (BlendSet 1 additive, 0 premultiplied alpha), fake-HDR bloom + soft tonemap -> canvas.
   GLSL 1.00 so it runs on WebGL2 and WebGL1. HDR target: RGBA16F when the GPU can render to it, else RGBA8 with the
   values pre-scaled (hdrScale) so >1 emissive still blooms. */
'use strict';
(function(){
const VS_Q='attribute vec2 aP; varying vec2 vUv; void main(){ vUv=aP*0.5+0.5; gl_Position=vec4(aP,0.,1.); }';
const FS_BG='precision mediump float; uniform sampler2D uTex; uniform float uHdr; uniform float uKeepA; varying vec2 vUv; void main(){ vec4 t=texture2D(uTex,vec2(vUv.x,1.-vUv.y)); gl_FragColor=vec4(t.rgb*uHdr, uKeepA>0.5?t.a:1.); }';
const VS_P='attribute vec2 aP; attribute vec4 aUv; attribute vec4 aCol; attribute float aFb; varying vec2 vUv0; varying vec2 vUv1; varying vec4 vCol; varying float vFb;'+
  'void main(){ vUv0=aUv.xy; vUv1=aUv.zw; vCol=aCol; vFb=aFb; gl_Position=vec4(aP,0.,1.); }';
const FS_P='precision highp float; uniform sampler2D uTex; uniform float uLum; uniform float uPick; uniform float uCore; uniform float uAdd; uniform float uHdr; uniform float uCov; varying vec2 vUv0; varying vec2 vUv1; varying vec4 vCol; varying float vFb;'+
  'void main(){ vec4 t=mix(texture2D(uTex,vUv0),texture2D(uTex,vUv1),vFb); float lum=max(t.r,max(t.g,t.b)); float srcA=t.a;'+
  // Glow sheets are DXT1, so the dark padding has alpha 1. Luminance alpha drops that padding.
  // A white lift on the same pixels paints solid squares. Black stamps stay black.
  ' if(uLum>0.5){ t.a=min(srcA,lum); }'+
  // Sparks: the sheet's baked hue (warm white) was shifting a picked blue toward pale tan and pink toward orange.
  // The sheet still cuts the shape. The vertex colour is the colour the user picked.
  // Tracer core (batch.core = how bright the picture's core is, 0 = off): a glowing tracer in game has a narrow pale core and a
  // thin coloured edge (rig films, Dec 13 2026). The streak texture alone gave one wide flat band, so its light is weighted by
  // its own brightness once more: full at the core, falling off faster toward the edge. A flat white picture is not changed.
  ' vec3 srcRgb=uPick>0.5?vec3(1.0):t.rgb; if(uCore>0.){ srcRgb*=clamp(lum/uCore,0.,1.); } vec3 c=vCol.rgb*srcRgb*uHdr; if(uAdd>0.5){ float cov=clamp(vCol.a*t.a,0.,1.); gl_FragColor=vec4(c*cov, uCov>0.5?cov:0.); /* real-fx hook 13 */ } else { float a=clamp(vCol.a*t.a,0.,1.); gl_FragColor=vec4(c*a,a); } }';
/* 3D pieces (marble3d-sim.js, nametag3d-sim.js). The shape lies in a buffer on the card, per piece only its turn, place, size, colour and light
   are sent. The formulas are the ones of the two draw() functions and of proj in preview-sim.js, the picture part is FS_P itself, so the picture
   is the one their triangles give. Which sides show, and in which order, is still worked out here (facesOf): with a depth buffer the see-through,
   fading and glowing pieces would look different. */
const VS_S='attribute vec3 aP; attribute vec2 aUv; attribute vec3 aN; uniform mat3 uTurn; uniform vec3 uAt; uniform float uSize; uniform vec4 uView; uniform vec4 uCol; uniform vec3 uLight; uniform vec3 uFrom; uniform float uSheet; varying vec2 vUv0; varying vec2 vUv1; varying vec4 vCol; varying float vFb;'+
  'void main(){ vec3 q=uAt+uTurn*aP*uSize; vec3 n=uTurn*aN; if(uSheet>0.5&&n.y>0.) n=-n; float d=max(0.,dot(n,uFrom)), d4=d*d*d*d; vUv0=aUv; vUv1=aUv; vFb=0.; vCol=vec4(uCol.rgb*(uLight.x+uLight.y*d+uLight.z*d4*d4*d4),uCol.a);'+
  ' gl_Position=vec4(uView.x+uView.y*q.x/q.y,uView.z+uView.w*q.z/q.y,0.,1.); }';
const NEAR=0.2, MOST=10922, flat=new WeakMap();   // NEAR = proj; MOST = 65535 corner numbers / 3 / 2 sides
function shapeOf(M){ let s=flat.get(M); if(s) return s; const F=M.faces.length, pts=new Float64Array(M.points.length*3), idx=new Uint16Array(F*3); M.points.forEach((q,i)=>pts.set(q,3*i)); M.faces.forEach((f,i)=>idx.set(f.at||f.i,3*i));
  s={F,pts,idx,n:M.points.length,x:new Float64Array(M.points.length),y:new Float64Array(M.points.length),d:new Float64Array(M.points.length),keys:new Float64Array(F),of:new Float64Array(F)}; flat.set(M,s); return s; }
/* x y z, u v, normal of the three corners of every side; for a shape seen from both sides all of them once more with the normal turned round */
function corners(M){ const F=M.faces.length, both=M.open===true, v=new Float32Array(F*24*(both?2:1)); let o=0;
  for(let way=1;way>=(both?-1:1);way-=2) for(const f of M.faces){ const at=f.at||f.i; for(let j=0;j<3;j++){ const q=M.points[at[j]]; v[o++]=q[0]; v[o++]=q[1]; v[o++]=q[2]; v[o++]=f.uv[j][0]; v[o++]=f.uv[j][1]; v[o++]=way*f.n[0]; v[o++]=way*f.n[1]; v[o++]=way*f.n[2]; } } return v; }
/* The sides of one piece that show, as corner numbers from out[end] on; gives back the new end. Same choice and order as draw(): a side with a
   corner too near is left out, away sides are left out (o.cull) or shown from behind, the far ones first (o.sort). */
function facesOf(o,out,end){ const s=shapeOf(o.shape), {pts,idx,x,y,d,keys,of,F}=s, [a,b,c,e,f,g,h,i,j]=o.turn, w=o.size, [px,py,pz]=o.at; let near=false, n=0, lo=Infinity, hi=-Infinity;
  for(let q=0,r=0;q<s.n;q++,r+=3){ const X=pts[r], Y=pts[r+1], Z=pts[r+2], D=py+(b*X+f*Y+i*Z)*w; d[q]=D; if(D<NEAR) near=true; x[q]=(px+(a*X+e*Y+h*Z)*w)/D; y[q]=(pz+(c*X+g*Y+j*Z)*w)/D; }
  const both=o.shape.open===true;
  for(let q=0,r=0;q<F;q++,r+=3){ const A=idx[r], B=idx[r+1], C=idx[r+2]; if(near&&(d[A]<NEAR||d[B]<NEAR||d[C]<NEAR)) continue;
    const away=(x[B]-x[A])*(y[C]-y[A])-(y[B]-y[A])*(x[C]-x[A])<=0; if(away&&o.cull) continue; const k=d[A]+d[B]+d[C]; if(k<lo) lo=k; if(k>hi) hi=k; keys[n]=k; of[n++]=2*q+(away&&both?1:0); }
  if(o.sort&&n>1){ const m=Math.pow(2,Math.ceil(Math.log2(2*F))), by=hi>lo?4503599627370496/m/(hi-lo):0; for(let q=0;q<n;q++) keys[q]=Math.floor((hi-keys[q])*by)*m+of[q]; keys.subarray(0,n).sort(); for(let q=0;q<n;q++) of[q]=keys[q]-Math.floor(keys[q]/m)*m; }
  for(let q=0;q<n;q++){ const v=of[q], r=3*((v>>1)+(v&1?F:0)); out[end++]=r; out[end++]=r+1; out[end++]=r+2; } return end; }
/* The preview's camera for one picture: G, k, cw, ch as in frame() of preview-sim.js. piece() is what a 3D piece hands over instead of its triangles:
   turn = the function its pose() gives back. null = too large for it, the piece is drawn the old way. */
function camera(G,k,cw,ch){ const sx=2*k/cw, sy=2*k/ch, view=[(G.tx-G.V.x)*sx-1,G.f*sx,1-(G.hz-G.V.y)*sy,G.f*sy];
  return {piece(shape,turn,pos,size,rgb,alpha,o){ if(shape.faces.length>MOST) return null;
    return Object.assign({shape,turn:[...turn([1,0,0]),...turn([0,1,0]),...turn([0,0,1])],at:[pos[0]+G.hit[0]-G.cx,G.dist+pos[1]+G.hit[1],pos[2]+G.hit[2]-G.hc],size,rgb,alpha,view},o); }}; }
const FS_BRIGHT='precision highp float; uniform sampler2D uTex; uniform float uThr; uniform float uHdr; varying vec2 vUv; void main(){ vec3 c=min(texture2D(uTex,vUv).rgb/uHdr,vec3(uThr+1.5)); gl_FragColor=vec4(max(c-vec3(uThr),0.)*uHdr,1.); }'; // per-channel clamp before bloom: saturated hues bloom like their clipped colour (green-hot sparks -> yellow halo, as in game). TODO-calibrate
const FS_BLUR='precision highp float; uniform sampler2D uTex; uniform vec2 uDir; varying vec2 vUv; void main(){ vec3 s=texture2D(uTex,vUv).rgb*0.227;'+
  ' s+=(texture2D(uTex,vUv+uDir*1.385).rgb+texture2D(uTex,vUv-uDir*1.385).rgb)*0.316; s+=(texture2D(uTex,vUv+uDir*3.231).rgb+texture2D(uTex,vUv-uDir*3.231).rgb)*0.070; gl_FragColor=vec4(s,1.); }';
const FS_OUT='precision highp float; uniform sampler2D uHdrT; uniform sampler2D uB1; uniform sampler2D uB2; uniform float uBloom; uniform float uHdr; uniform float uKnee; uniform float uSpill; uniform float uKeepA; varying vec2 vUv;'+
  'vec3 tm(vec3 x){ vec3 k=vec3(uKnee); return mix(x, k+(1.-k)*(1.-exp(-(x-k)/(1.-k))), step(k,x)); }'+
  'void main(){ vec3 c=texture2D(uHdrT,vUv).rgb/uHdr + uBloom*(texture2D(uB1,vUv).rgb+texture2D(uB2,vUv).rgb)/uHdr; c=max(c,0.); float m=max(c.r,max(c.g,c.b)); c+=vec3(max(m-1.,0.)*uSpill); float a=uKeepA>0.5?texture2D(uHdrT,vUv).a:1.; gl_FragColor=vec4(tm(c),a); }'; // uSpill: over-bright channels spill into white (GTA-like highlight desaturation: hot green sparks read yellow-white). TODO-calibrate

function Renderer(canvas){
  const attrs={alpha:true,antialias:false,premultipliedAlpha:false,preserveDrawingBuffer:true};
  let gl=canvas.getContext('webgl2',attrs), v=2; if(!gl){ gl=canvas.getContext('webgl',attrs)||canvas.getContext('experimental-webgl',attrs); v=1; }
  if(!gl) return {ok:false,reason:'no WebGL'};
  // A lost GPU context used to take the offscreen view down with it. Swallow the loss, stop drawing, and let the page fall back.
  let gone=false;
  canvas.addEventListener('webglcontextlost', function(ev){ if(ev&&ev.preventDefault) ev.preventDefault(); gone=true; }, false);
  let hdrType=gl.UNSIGNED_BYTE, hdrInt=gl.RGBA, hdrScale=0.125, hdrFmt='RGBA8 (scaled)';
  if(v===2&&gl.getExtension('EXT_color_buffer_float')){ hdrType=gl.HALF_FLOAT; hdrInt=gl.RGBA16F; hdrScale=1; hdrFmt='RGBA16F'; }
  else if(v===1){ const h=gl.getExtension('OES_texture_half_float'); if(h&&(gl.getExtension('EXT_color_buffer_half_float')||true)){ hdrType=h.HALF_FLOAT_OES; hdrInt=gl.RGBA; hdrScale=1; hdrFmt='RGBA half (WebGL1)'; } }
  const sh=(t,s)=>{ const o=gl.createShader(t); gl.shaderSource(o,s); gl.compileShader(o); if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const prog=(vs,fs)=>{ const p=gl.createProgram(); gl.attachShader(p,sh(gl.VERTEX_SHADER,vs)); gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs)); gl.bindAttribLocation(p,0,'aP'); gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u={}; const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS); for(let i=0;i<n;i++){ const a=gl.getActiveUniform(p,i); u[a.name]=gl.getUniformLocation(p,a.name); } return {p,u}; };
  let P; try{ P={bg:prog(VS_Q,FS_BG),pt:prog(VS_P,FS_P),br:prog(VS_Q,FS_BRIGHT),bl:prog(VS_Q,FS_BLUR),out:prog(VS_Q,FS_OUT)}; }catch(e){ return {ok:false,reason:'shader: '+e.message}; }
  const quad=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,quad); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
  const vbuf=gl.createBuffer(); const aLoc={uv:gl.getAttribLocation(P.pt.p,'aUv'),col:gl.getAttribLocation(P.pt.p,'aCol'),fb:gl.getAttribLocation(P.pt.p,'aFb')};
  function tex(w,h,type,int,filter){ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texImage2D(gl.TEXTURE_2D,0,int||gl.RGBA,w,h,0,gl.RGBA,type||gl.UNSIGNED_BYTE,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter||gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); return t; }
  function fbo(w,h){ const t=tex(w,h,hdrType,hdrInt); const f=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){ gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.deleteFramebuffer(f); gl.deleteTexture(t); throw new Error('fbo incomplete'); } return {f,t,w,h}; }
  let T=null, W=0, H=0;
  function dropFbo(x){ if(!x) return; gl.deleteFramebuffer(x.f); gl.deleteTexture(x.t); }
  function dropTargets(){ if(!T) return; ['hdr','a1','b1','a2','b2'].forEach(k=>dropFbo(T[k])); T=null; }
  function makeTargets(w,h){ return {hdr:fbo(w,h),a1:fbo(w>>1||1,h>>1||1),b1:fbo(w>>1||1,h>>1||1),a2:fbo(w>>2||1,h>>2||1),b2:fbo(w>>2||1,h>>2||1)}; }
  function ensure(w,h){ if(T&&w===W&&h===H) return; dropTargets(); W=w; H=h;
    try{ T=makeTargets(w,h); }
    catch(e){ dropTargets(); hdrType=gl.UNSIGNED_BYTE; hdrInt=gl.RGBA; hdrScale=0.125; hdrFmt='RGBA8 (scaled, fallback)'; T=makeTargets(w,h); } }
  /* The program for 3D pieces is made when the first one comes (a design without them does not wait for it). A card that refuses it, or
     that reports an error at the first piece, keeps getting triangles. */
  let S3=null, tried=false, asked=false, ibuf=null, picks=new Uint16Array(0); const SHAPES=12, shapes=new Map();
  function solids(){ if(!tried){ tried=true; try{ S3=prog(VS_S,FS_P); S3.uv=gl.getAttribLocation(S3.p,'aUv'); S3.n=gl.getAttribLocation(S3.p,'aN'); ibuf=gl.createBuffer(); gl.getError(); /* an old one is not this program's */ }catch(e){ S3=null; } } return !!S3&&!gone; }
  function shapeBuffer(M){ let b=shapes.get(M); if(b){ shapes.delete(M); shapes.set(M,b); return b; }
    b=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b); gl.bufferData(gl.ARRAY_BUFFER,corners(M),gl.STATIC_DRAW); shapes.set(M,b); while(shapes.size>SHAPES){ const [old,was]=shapes.entries().next().value; shapes.delete(old); gl.deleteBuffer(was); } return b; }
  /* every visible side of every piece goes over in one go, before the first one is drawn */
  function sides(batches){ let most=0; for(const b of batches) if(b.solid) most+=3*b.solid.shape.faces.length; if(!most) return; if(picks.length<most) picks=new Uint16Array(most);
    let end=0; for(const b of batches) if(b.solid){ b.from=end; end=facesOf(b.solid,picks,end); b.count=end-b.from; } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,picks.subarray(0,end),gl.STREAM_DRAW); }
  function solid(b,t,hole,was){ const o=b.solid, u=S3.u, w=was&&was.solid; // was = the 3D piece drawn just before, null after a flat one: what is the same is not sent again
    if(!w){ gl.useProgram(S3.p); for(const k of ['uLum','uPick','uCore']) gl.uniform1f(u[k],0); gl.uniform1f(u.uHdr,hdrScale); gl.uniform1f(u.uCov,hole?1:0); }
    if(!w||w.shape!==o.shape){ gl.bindBuffer(gl.ARRAY_BUFFER,shapeBuffer(o.shape)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,32,0); gl.enableVertexAttribArray(S3.uv); gl.vertexAttribPointer(S3.uv,2,gl.FLOAT,false,32,12); gl.enableVertexAttribArray(S3.n); gl.vertexAttribPointer(S3.n,3,gl.FLOAT,false,32,20); }
    if(!w||was.src!==b.src) bind(0,t,u.uTex);
    if(!w||w.light!==o.light||w.from!==o.from||w.sheet!==o.sheet||w.view!==o.view||was.additive!==b.additive){ blend(b.additive,hole); gl.uniform1f(u.uAdd,b.additive?1:0); gl.uniform4f(u.uView,o.view[0],o.view[1],o.view[2],o.view[3]);
      gl.uniform3f(u.uLight,o.light[0],o.light[1],o.light[2]); gl.uniform3f(u.uFrom,o.from[0],o.from[1],o.from[2]); gl.uniform1f(u.uSheet,o.sheet?1:0); }
    gl.uniformMatrix3fv(u.uTurn,false,o.turn); gl.uniform3f(u.uAt,o.at[0],o.at[1],o.at[2]); gl.uniform1f(u.uSize,o.size); gl.uniform4f(u.uCol,o.rgb[0],o.rgb[1],o.rgb[2],o.alpha);
    gl.drawElements(gl.TRIANGLES,b.count,gl.UNSIGNED_SHORT,2*b.from); if(!asked){ asked=true; if(gl.getError()) S3=null; } }
  const TEX_CAP=32, texCache=new Map(); let bgTex=null;
  function upload(src){ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src); // throws SecurityError for tainted file:// images -> caller falls back
    const pot=x=>(x&(x-1))===0, w=src.width||src.naturalWidth, h=src.height||src.naturalHeight, mip=v===2||(pot(w)&&pot(h));
    if(mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); return t; }
  function glTex(src){ if(texCache.has(src)){ const hit=texCache.get(src); texCache.delete(src); texCache.set(src,hit); return hit; }
    const t=upload(src); texCache.set(src,t);
    while(texCache.size>TEX_CAP){ const oldest=texCache.keys().next().value; const old=texCache.get(oldest); texCache.delete(oldest); if(old) gl.deleteTexture(old); }
    return t; }
  function full(p){ gl.bindBuffer(gl.ARRAY_BUFFER,quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,8,0); gl.drawArrays(gl.TRIANGLES,0,6); }
  function pass(dst,p,setup){ gl.bindFramebuffer(gl.FRAMEBUFFER,dst?dst.f:null); gl.viewport(0,0,dst?dst.w:W,dst?dst.h:H); gl.disable(gl.BLEND); gl.useProgram(p.p); setup&&setup(p.u); full(p); }
  function blend(additive,hole){ if(additive){ if(hole) gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA); else gl.blendFunc(gl.ONE,gl.ONE); }
    else gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA); }
  function bind(unit,t,loc){ gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(gl.TEXTURE_2D,t); gl.uniform1i(loc,unit); }
  return {ok:true,version:v,get hdrFormat(){ return hdrFmt; },get solids(){ return solids(); },gl,
    setBackground(src){ if(bgTex) gl.deleteTexture(bgTex); bgTex=upload(src); },
    /* batches: [{src (image/canvas), additive, lum, pick?, core? (tracer core weighting, see FS_P), verts: Float32Array of 6 verts x 11 floats (x,y,u0,v0,u1,v1,r,g,b,a,fb)}], or solid: one 3D piece (camera().piece) instead of verts */
    draw(batches,S){
      if(gone||gl.isContextLost()) return;
      ensure(canvas.width,canvas.height);
      const hole=!!(S&&S.clearSky);
      gl.bindFramebuffer(gl.FRAMEBUFFER,T.hdr.f); gl.viewport(0,0,W,H); gl.clearColor(hole?0:0.02,hole?0:0.02,hole?0:0.04,hole?0:1); gl.clear(gl.COLOR_BUFFER_BIT);
      const scene=()=>{ gl.bindFramebuffer(gl.FRAMEBUFFER,T.hdr.f); gl.viewport(0,0,W,H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.depthMask(false); };
      if(bgTex){ gl.useProgram(P.bg.p); bind(0,bgTex,P.bg.u.uTex); gl.uniform1f(P.bg.u.uHdr,hdrScale); if(P.bg.u.uKeepA) gl.uniform1f(P.bg.u.uKeepA,hole?1:0); gl.disable(gl.BLEND); full(P.bg); }
      if(S&&S.under){ S.under(gl,{fbo:T.hdr.f,w:W,h:H,hdrScale}); scene(); } // ped preview hook 1a
      if(S3) sides(batches); let was=null; const flatAgain=()=>{ was=null; gl.disableVertexAttribArray(S3?S3.uv:1); gl.disableVertexAttribArray(S3?S3.n:2); gl.useProgram(P.pt.p); gl.bindBuffer(gl.ARRAY_BUFFER,vbuf); };
      gl.useProgram(P.pt.p); gl.enable(gl.BLEND); gl.uniform1f(P.pt.u.uHdr,hdrScale);
      gl.bindBuffer(gl.ARRAY_BUFFER,vbuf);
      for(const b of batches){ let t; try{ t=glTex(b.src); }catch(e){ if(b.onTaint) b.onTaint(e); continue; }
        if(b.solid){ if(S3&&b.count){ solid(b,t,hole,was); was=b; } continue; }
        if(was) flatAgain();
        bind(0,t,P.pt.u.uTex); gl.uniform1f(P.pt.u.uLum,b.lum?1:0); if(P.pt.u.uPick) gl.uniform1f(P.pt.u.uPick,b.pick?1:0); if(P.pt.u.uCore) gl.uniform1f(P.pt.u.uCore,b.core>0?b.core:0); gl.uniform1f(P.pt.u.uAdd,b.additive?1:0);
        if(P.pt.u.uCov) gl.uniform1f(P.pt.u.uCov,hole?1:0);
        blend(b.additive,hole);
        gl.bufferData(gl.ARRAY_BUFFER,b.verts,gl.STREAM_DRAW); const st=44;
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,st,0);
        gl.enableVertexAttribArray(aLoc.uv); gl.vertexAttribPointer(aLoc.uv,4,gl.FLOAT,false,st,8);
        gl.enableVertexAttribArray(aLoc.col); gl.vertexAttribPointer(aLoc.col,4,gl.FLOAT,false,st,24);
        gl.enableVertexAttribArray(aLoc.fb); gl.vertexAttribPointer(aLoc.fb,1,gl.FLOAT,false,st,40);
        gl.drawArrays(gl.TRIANGLES,0,b.verts.length/11); }
      if(was) flatAgain();
      gl.disableVertexAttribArray(aLoc.uv); gl.disableVertexAttribArray(aLoc.col); gl.disableVertexAttribArray(aLoc.fb);
      if(S&&S.over){ S.over(gl,{fbo:T.hdr.f,w:W,h:H,hdrScale}); scene(); } // ped preview hook 1b
      // bloom
      pass(T.a1,P.br,u=>{ bind(0,T.hdr.t,u.uTex); gl.uniform1f(u.uThr,S.bloomThreshold); gl.uniform1f(u.uHdr,hdrScale); });
      pass(T.b1,P.bl,u=>{ bind(0,T.a1.t,u.uTex); gl.uniform2f(u.uDir,1/T.a1.w,0); }); pass(T.a1,P.bl,u=>{ bind(0,T.b1.t,u.uTex); gl.uniform2f(u.uDir,0,1/T.a1.h); });
      pass(T.a2,P.bl,u=>{ bind(0,T.a1.t,u.uTex); gl.uniform2f(u.uDir,1/T.a2.w,0); }); pass(T.b2,P.bl,u=>{ bind(0,T.a2.t,u.uTex); gl.uniform2f(u.uDir,0,1/T.a2.h); });
      pass(null,P.out,u=>{ bind(0,T.hdr.t,u.uHdrT); bind(1,T.a1.t,u.uB1); bind(2,T.b2.t,u.uB2); gl.uniform1f(u.uBloom,S.bloom); gl.uniform1f(u.uHdr,hdrScale); gl.uniform1f(u.uKnee,S.knee); gl.uniform1f(u.uSpill,S.spill!=null?S.spill*0.4:0); if(u.uKeepA) gl.uniform1f(u.uKeepA,hole?1:0); });
    },
    probe(x,y,w,h){ // sum of RGB in a canvas-pixel rect of the last drawn frame (preserveDrawingBuffer); used by the nothing-drawn fallback
      try{ x=Math.max(0,Math.floor(x)); y=Math.max(0,Math.floor(y)); w=Math.max(1,Math.min(gl.drawingBufferWidth-x,Math.floor(w))); h=Math.max(1,Math.min(gl.drawingBufferHeight-y,Math.floor(h)));
        const px=new Uint8Array(w*h*4); gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.readPixels(x,gl.drawingBufferHeight-y-h,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);
        let sum=0; for(let i=0;i<px.length;i+=4) sum+=px[i]+px[i+1]+px[i+2]; return sum/(w*h); }catch(e){ return -1; } },
    lost(){ return gone||gl.isContextLost(); },
    forget(src){ const t=texCache.get(src); if(t){ gl.deleteTexture(t); texCache.delete(src); } }
  };
}
window.MMSimGL={Renderer,camera,facesOf,corners,supported(){ try{ const c=document.createElement('canvas'); return !!(c.getContext('webgl2')||c.getContext('webgl')); }catch(e){ return false; } }};
})();
