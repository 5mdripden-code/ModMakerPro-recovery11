/* ModMaker ped preview: MINIMAL GLB / glTF 2.0 PARSER (plain JS, no network). Reads only what the engine export writes
   (proposal.md): positions, normals, UVs, JOINTS_0/WEIGHTS_0, indices, skins, the node tree (TRS or matrix), one animation
   (LINEAR / STEP samplers; anything else = clip not decodable), PNG/JPEG images embedded as bufferViews, base colour,
   alpha mode, scene.extras.modmaker and node extras.boneTag.
   Input: Uint8Array | ArrayBuffer | base64 string (with or without a data: prefix). Throws Error('glb: ...') on bad input.
   window.MMGlb = {parse, decodeBase64, M (mat4/quat helpers)}. */
'use strict';
(function(){
// ---------- math (column-major mat4 as Float32Array(16), quats [x,y,z,w]) ----------
const M={
  ident(){ const m=new Float32Array(16); m[0]=m[5]=m[10]=m[15]=1; return m; },
  mul(a,b,o){ o=o||new Float32Array(16); const r=new Float32Array(16);
    for(let c=0;c<4;c++) for(let rI=0;rI<4;rI++){ let s=0; for(let k=0;k<4;k++) s+=a[k*4+rI]*b[c*4+k]; r[c*4+rI]=s; } o.set(r); return o; },
  trs(t,q,s){ const [x,y,z,w]=q, x2=x+x,y2=y+y,z2=z+z, xx=x*x2,xy=x*y2,xz=x*z2,yy=y*y2,yz=y*z2,zz=z*z2,wx=w*x2,wy=w*y2,wz=w*z2, m=new Float32Array(16);
    m[0]=(1-(yy+zz))*s[0]; m[1]=(xy+wz)*s[0]; m[2]=(xz-wy)*s[0];
    m[4]=(xy-wz)*s[1]; m[5]=(1-(xx+zz))*s[1]; m[6]=(yz+wx)*s[1];
    m[8]=(xz+wy)*s[2]; m[9]=(yz-wx)*s[2]; m[10]=(1-(xx+yy))*s[2];
    m[12]=t[0]; m[13]=t[1]; m[14]=t[2]; m[15]=1; return m; },
  point(m,p){ const x=p[0],y=p[1],z=p[2]; return [m[0]*x+m[4]*y+m[8]*z+m[12], m[1]*x+m[5]*y+m[9]*z+m[13], m[2]*x+m[6]*y+m[10]*z+m[14]]; },
  invert(m){ const a=m, o=new Float32Array(16);
    const b00=a[0]*a[5]-a[1]*a[4], b01=a[0]*a[6]-a[2]*a[4], b02=a[0]*a[7]-a[3]*a[4], b03=a[1]*a[6]-a[2]*a[5], b04=a[1]*a[7]-a[3]*a[5], b05=a[2]*a[7]-a[3]*a[6],
          b06=a[8]*a[13]-a[9]*a[12], b07=a[8]*a[14]-a[10]*a[12], b08=a[8]*a[15]-a[11]*a[12], b09=a[9]*a[14]-a[10]*a[13], b10=a[9]*a[15]-a[11]*a[13], b11=a[10]*a[15]-a[11]*a[14];
    let d=b00*b11-b01*b10+b02*b09+b03*b08-b04*b07+b05*b06; if(!d) return null; d=1/d;
    o[0]=(a[5]*b11-a[6]*b10+a[7]*b09)*d; o[1]=(a[2]*b10-a[1]*b11-a[3]*b09)*d; o[2]=(a[13]*b05-a[14]*b04+a[15]*b03)*d; o[3]=(a[10]*b04-a[9]*b05-a[11]*b03)*d;
    o[4]=(a[6]*b08-a[4]*b11-a[7]*b07)*d; o[5]=(a[0]*b11-a[2]*b08+a[3]*b07)*d; o[6]=(a[14]*b02-a[12]*b05-a[15]*b01)*d; o[7]=(a[8]*b05-a[10]*b02+a[11]*b01)*d;
    o[8]=(a[4]*b10-a[5]*b08+a[7]*b06)*d; o[9]=(a[1]*b08-a[0]*b10-a[3]*b06)*d; o[10]=(a[12]*b04-a[13]*b02+a[15]*b00)*d; o[11]=(a[9]*b02-a[8]*b04-a[11]*b00)*d;
    o[12]=(a[5]*b07-a[4]*b09-a[6]*b06)*d; o[13]=(a[0]*b09-a[1]*b07+a[2]*b06)*d; o[14]=(a[13]*b01-a[12]*b03-a[14]*b00)*d; o[15]=(a[8]*b03-a[9]*b01+a[10]*b00)*d; return o; },
  slerp(a,b,t){ let [ax,ay,az,aw]=a, [bx,by,bz,bw]=b, c=ax*bx+ay*by+az*bz+aw*bw; if(c<0){ c=-c; bx=-bx; by=-by; bz=-bz; bw=-bw; }
    let k0=1-t, k1=t; if(c<0.9995){ const o=Math.acos(c), s=Math.sin(o); k0=Math.sin(k0*o)/s; k1=Math.sin(t*o)/s; }
    const r=[ax*k0+bx*k1, ay*k0+by*k1, az*k0+bz*k1, aw*k0+bw*k1], l=Math.hypot(...r)||1; return r.map(v=>v/l); },
  lerp(a,b,t){ return a.map((v,i)=>v+(b[i]-v)*t); }
};
function decodeBase64(s){
  s=String(s||''); const i=s.indexOf('base64,'); if(i>=0) s=s.slice(i+7); s=s.replace(/\s+/g,'');
  if(typeof atob==='function'){ const bin=atob(s), u=new Uint8Array(bin.length); for(let k=0;k<bin.length;k++) u[k]=bin.charCodeAt(k); return u; }
  return new Uint8Array(Buffer.from(s,'base64')); // node (tests)
}
const COMP={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
const NUM={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT2:4,MAT3:9,MAT4:16};
const NORM={5120:127,5121:255,5122:32767,5123:65535};
function toU8(input){
  if(input instanceof Uint8Array) return input; if(input instanceof ArrayBuffer) return new Uint8Array(input);
  if(ArrayBuffer.isView(input)) return new Uint8Array(input.buffer,input.byteOffset,input.byteLength);
  if(typeof input==='string') return decodeBase64(input); throw new Error('glb: unsupported input');
}
function parse(input){
  const u8=toU8(input); if(u8.byteLength<20) throw new Error('glb: too short');
  const dv=new DataView(u8.buffer,u8.byteOffset,u8.byteLength);
  if(dv.getUint32(0,true)!==0x46546C67) throw new Error('glb: bad magic'); if(dv.getUint32(4,true)!==2) throw new Error('glb: not glTF 2.0');
  const total=dv.getUint32(8,true); if(total>u8.byteLength) throw new Error('glb: truncated');
  let off=12, json=null, bin=null;
  while(off+8<=total){ const len=dv.getUint32(off,true), type=dv.getUint32(off+4,true), start=off+8; if(start+len>total) throw new Error('glb: chunk overruns');
    if(type===0x4E4F534A&&!json){ json=JSON.parse(new TextDecoder('utf-8').decode(u8.subarray(start,start+len))); }
    else if(type===0x004E4942&&!bin){ bin=u8.subarray(start,start+len); }
    off=start+len+((4-len%4)%4); }
  if(!json) throw new Error('glb: no JSON chunk');
  const J=json; if(!J.asset||String(J.asset.version||'').split('.')[0]!=='2') throw new Error('glb: asset.version must be 2.x');
  const bufs=(J.buffers||[]).map((b,i)=>{ if(i===0&&b.uri==null){ if(!bin) throw new Error('glb: missing BIN chunk'); return bin; }
    if(b.uri&&/^data:/.test(b.uri)) return decodeBase64(b.uri); throw new Error('glb: external buffers are not supported'); });
  const view=i=>{ const v=J.bufferViews[i]; if(!v) throw new Error('glb: bad bufferView '+i); const b=bufs[v.buffer]; const o=v.byteOffset||0; if(o+v.byteLength>b.byteLength) throw new Error('glb: bufferView overruns'); return {u8:b.subarray(o,o+v.byteLength),stride:v.byteStride||0}; };
  const accCache=new Map();
  function accessor(i){ if(i==null) return null; if(accCache.has(i)) return accCache.get(i); const a=J.accessors[i]; if(!a) throw new Error('glb: bad accessor '+i);
    const C=COMP[a.componentType], n=NUM[a.type]; if(!C||!n) throw new Error('glb: unsupported accessor type');
    const out=new (a.normalized||C===Float32Array?Float32Array:C)(a.count*n);
    if(a.bufferView!=null){ const v=view(a.bufferView), es=C.BYTES_PER_ELEMENT, stride=v.stride||es*n, base=a.byteOffset||0, d=new DataView(v.u8.buffer,v.u8.byteOffset,v.u8.byteLength);
      if(base+stride*(a.count-1)+es*n>v.u8.byteLength) throw new Error('glb: accessor overruns');
      const rd={5120:'getInt8',5121:'getUint8',5122:'getInt16',5123:'getUint16',5125:'getUint32',5126:'getFloat32'}[a.componentType], nk=a.normalized?NORM[a.componentType]:0;
      for(let e=0;e<a.count;e++) for(let c=0;c<n;c++){ let x=d[rd](base+e*stride+c*es,true); if(nk) x=Math.max(x/nk,-1); out[e*n+c]=x; } }
    if(a.sparse) throw new Error('glb: sparse accessors are not supported');
    const r={data:out,count:a.count,n,min:a.min,max:a.max}; accCache.set(i,r); return r; }
  // nodes
  const nodes=(J.nodes||[]).map((n,i)=>({index:i,name:n.name||('node'+i),children:n.children||[],parent:-1,mesh:n.mesh,skin:n.skin,extras:n.extras||{},
    matrix:n.matrix?new Float32Array(n.matrix):null,t:n.translation||[0,0,0],r:n.rotation||[0,0,0,1],s:n.scale||[1,1,1]}));
  nodes.forEach(n=>n.children.forEach(c=>{ if(!nodes[c]) throw new Error('glb: bad child'); nodes[c].parent=n.index; }));
  const sceneI=J.scene||0, scene=(J.scenes||[])[sceneI]||{nodes:nodes.filter(n=>n.parent<0).map(n=>n.index)};
  // images (embedded bufferViews only; data: URIs accepted too)
  const images=(J.images||[]).map(im=>{ if(im.bufferView!=null) return {mime:im.mimeType||'image/png',bytes:view(im.bufferView).u8};
    if(im.uri&&/^data:/.test(im.uri)) return {mime:(/^data:([^;,]+)/.exec(im.uri)||[])[1]||'image/png',bytes:decodeBase64(im.uri)}; return null; });
  const materials=(J.materials||[]).map(m=>{ const p=m.pbrMetallicRoughness||{}, tx=p.baseColorTexture?((J.textures||[])[p.baseColorTexture.index]||{}).source:null;
    return {name:m.name||'',baseColor:p.baseColorFactor||[1,1,1,1],image:tx==null?null:tx,alphaMode:m.alphaMode||'OPAQUE',alphaCutoff:m.alphaCutoff==null?0.5:m.alphaCutoff,doubleSided:!!m.doubleSided}; });
  const meshes=(J.meshes||[]).map(m=>({name:m.name||'',primitives:(m.primitives||[]).map(p=>{ if(p.mode!=null&&p.mode!==4) throw new Error('glb: only triangle primitives');
    const A=p.attributes||{}; if(A.POSITION==null) throw new Error('glb: primitive without POSITION');
    const pos=accessor(A.POSITION); return {pos,nrm:accessor(A.NORMAL),uv:accessor(A.TEXCOORD_0),joints:accessor(A.JOINTS_0),weights:accessor(A.WEIGHTS_0),
      idx:accessor(p.indices),material:p.material==null?null:p.material}; })}));
  const skins=(J.skins||[]).map(s=>{ const ibm=accessor(s.inverseBindMatrices); return {joints:s.joints.slice(),skeleton:s.skeleton,
    ibm:s.joints.map((_,k)=>ibm?ibm.data.slice(k*16,k*16+16):M.ident())}; });
  // one animation (the first); unsupported interpolation -> clipError (the page shows bind pose: ped_clip_failed)
  let anim=null, clipError=null;
  try{ const a=(J.animations||[])[0];
    if(a){ const samplers=a.samplers.map(s=>{ const interp=s.interpolation||'LINEAR'; if(interp!=='LINEAR'&&interp!=='STEP') throw new Error('unsupported interpolation '+interp);
        const inp=accessor(s.input), out=accessor(s.output); if(!inp||!out||inp.count<1||out.count!==inp.count) throw new Error('bad sampler'); return {interp,times:inp.data,values:out.data,n:out.n}; });
      const channels=a.channels.map(c=>{ const p=c.target&&c.target.path; if(!['translation','rotation','scale'].includes(p)) throw new Error('unsupported path '+p);
        if(!nodes[c.target.node]) throw new Error('bad channel node'); return {node:c.target.node,path:p,sampler:samplers[c.sampler]}; });
      let dur=0; samplers.forEach(s=>{ dur=Math.max(dur,s.times[s.times.length-1]); }); anim={name:a.name||'',channels,duration:dur}; }
    else clipError='no animation';
  }catch(e){ anim=null; clipError=e.message||String(e); }
  return {json:J,nodes,scene:scene.nodes||[],sceneExtras:((J.scenes||[])[sceneI]||{}).extras||{},meshes,skins,materials,images,anim,clipError,
    modmaker:(((J.scenes||[])[sceneI]||{}).extras||{}).modmaker||null,byteLength:u8.byteLength};
}
window.MMGlb={parse,decodeBase64,M};
})();
