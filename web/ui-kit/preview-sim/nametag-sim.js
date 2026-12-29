/* Name tag Height / Opacity / Stick to head in the page's preview sim: the mirror of modmaker/tag_anchor.py apply().
   resolve.js calls applyRule on the tag it builds (the JS mirror) and on host rules whose worker did not run the
   host motion (hostSteps without "motion"); a worker that did already carries these keys (host_motion.apply runs
   tag_anchor.apply). A rule is edited once (tagAnchorBaked). Every control at its default changes nothing.
   - Height: the emitter's creation point z + metres (ptxCreationDomain:m_positionKFP; the sim adds it to the spawn).
   - Opacity: the tag's rgba alpha keys x opacity.
   - Stick to head: MatrixWeight 1 over the whole life (the sim follows the bone by it; a still bone shows no change).
   Public: window.MMTagAnchorSim = {plan, applyRule, READ}. */
'use strict';
(function(){
const H_RANGE=[-0.5,1.5], A_RANGE=[10,100], OPACITY_MIN=0.1;   // = tag_anchor.RANGES / OPACITY_MIN
const POSITION='ptxCreationDomain:m_positionKFP', MATRIX='ptxu_MatrixWeight:m_mtxWeightKFP';
const RGBA=['ptxu_Colour:m_rgbaMinKFP','ptxu_Colour:m_rgbaMaxKFP'];
const READ=['sign-on','sign-height','sign-opacity','sign-stick'];
function clampNum(v,r,d){ const n=+v; if(v==null||v===''||typeof v==='boolean'||!isFinite(n)) return d; return Math.min(r[1],Math.max(r[0],n)); }
const r4=x=>Math.round(x*1e4)/1e4;
/* = tag_anchor.motion(ui): {} with the tag off or every control at its default */
function plan(P){
  P=P||{}; const out={};
  if(P['sign-on']===false) return out;
  const h=r4(clampNum(P['sign-height'],H_RANGE,0)); if(Math.abs(h)>1e-9) out.tagHeight=h;
  const a=r4(clampNum(P['sign-opacity'],A_RANGE,100)/100); if(a<1-1e-9) out.tagOpacity=Math.max(OPACITY_MIN,a);
  const s=P['sign-stick']; if(s===true||s==='true'||s===1||s==='1'||s==='on') out.tagStick=true;
  return out; }
function applyRule(sgn,P){
  if(!sgn||sgn.tagAnchorBaked) return null;
  const q=plan(P); if(!Object.keys(q).length) return null;
  if(q.tagHeight&&sgn.emitter){
    const kfp=sgn.emitter.kfp=sgn.emitter.kfp||{};
    const rows=Array.isArray(kfp[POSITION])&&kfp[POSITION].length?kfp[POSITION]:null;
    kfp[POSITION]=rows?rows.map(k=>{ const o=k.slice(); while(o.length<5) o.push(0); o[3]=+o[3]+q.tagHeight; return o; }):[[0,0,0,q.tagHeight,0]]; }
  if(q.tagOpacity&&sgn.particle&&sgn.particle.kfp){
    RGBA.forEach(n=>{ const rows=sgn.particle.kfp[n]; if(Array.isArray(rows)) sgn.particle.kfp[n]=rows.map(k=>{ const o=k.slice(); if(o.length>4) o[4]=+o[4]*q.tagOpacity; return o; }); }); }
  if(q.tagStick&&sgn.particle){
    sgn.particle.beh=Object.assign({}, sgn.particle.beh, {MatrixWeight:Object.assign({ReferenceSpace:0}, sgn.particle.beh&&sgn.particle.beh.MatrixWeight)});
    sgn.particle.kfp=Object.assign({}, sgn.particle.kfp, {[MATRIX]:[[0,1,1,0,0],[1,1,1,0,0]]}); }
  sgn.tagAnchorBaked=true;
  if(!Array.isArray(sgn.notes)) sgn.notes=[];
  sgn.notes.push('name tag: '+Object.keys(q).map(k=>k+' '+q[k]).join(', '));
  return q; }
window.MMTagAnchorSim={plan, applyRule, READ};
})();
