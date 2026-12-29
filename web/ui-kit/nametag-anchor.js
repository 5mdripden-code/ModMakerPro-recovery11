/* Name tag Size / Height / Opacity / Stick to head (modmaker/tag_anchor.py; Size is sign-scale, the builder's own row): the builder rows.
   Drawn under "How it moves" on every Blood FX layout (bloodfx-builder.js tagMoves). Each row writes its own key
   (sign-height, sign-opacity, sign-stick) through the builder's writeKey, the same route as Size; the defaults
   (0 m, 100 %, off) write nothing to a pack. The page sim draws the same edit (preview-sim/nametag-sim.js).
   Public: window.MMTagAnchor = {init, html, SPEC, valueOf, label}. */
'use strict';
(function(){
// = modmaker/tag_anchor.py page_spec() (tests/test_181_nametag.py keeps them equal)
const SPEC={
  defaults:{'sign-height':0,'sign-opacity':100,'sign-stick':false},
  ranges:{'sign-height':[-0.5,1.5],'sign-opacity':[10,100]},
  steps:{'sign-height':0.05,'sign-opacity':5},
  units:{'sign-height':' m','sign-opacity':'%'},
  labels:{'sign-height':'Height','sign-opacity':'Opacity','sign-stick':'Stick to head'}};
let api=null;
function M(){ return window.MM||null; }
function P(){ const m=M(); return (m&&m.S&&m.S.params)||{}; }
function esc(s){ const m=M(); return m&&m.esc?m.esc(s):String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function valueOf(k, p){
  p=p||P();
  const d=SPEC.defaults[k], v=p[k];
  if(k==='sign-stick') return v===true||v==='true'||v===1||v==='1';
  const n=+v; if(v==null||v===''||typeof v==='boolean'||!isFinite(n)) return d;
  const r=SPEC.ranges[k]; return Math.min(r[1],Math.max(r[0],n)); }
function label(k, v){
  if(k==='sign-height'){ const n=+v; return (n>0?'+':n<0?'−':'')+Math.abs(n).toFixed(2)+' m'; }
  if(k==='sign-opacity') return Math.round(+v)+'%';
  return v?'On':'Off'; }
function slider(k){
  const r=SPEC.ranges[k], s=SPEC.steps[k], v=valueOf(k), lb=SPEC.labels[k], w=r[1]-r[0];
  const mark=(SPEC.defaults[k]-r[0])/w*100;
  return `<div class="bfx-range" id="bfx-ta-${k}"><div class="bfx-row"><span class="bfx-lab">${esc(lb)}</span><span class="bfx-val" data-ta-shown="${k}">${esc(label(k,v))}</span></div>
    <div class="bfx-rt"><i class="bfx-band pt" title="As before" style="left:${mark}%;width:0%"></i><input type="range" data-ta-key="${k}" min="${r[0]}" max="${r[1]}" step="${s}" value="${v}" aria-label="${esc('Name tag '+lb.toLowerCase())}"></div></div>`; }
function toggle(){
  const on=valueOf('sign-stick');
  return `<div class="bfx-row" data-ta-row="sign-stick"><span class="bfx-lab">${esc(SPEC.labels['sign-stick'])}</span><span class="bfx-seg" role="group" aria-label="Stick to head"><button type="button" aria-pressed="${on}" class="${on?'on':''}" data-ta-stick="1">On</button><button type="button" aria-pressed="${!on}" class="${on?'':'on'}" data-ta-stick="0">Off</button></span></div>`; }
/* the customer's own GIF starts over the chest (modmaker/anim_nametag_tag.py START), every other tag at the hit point */
function chest(){ const t=window.MMAnimNametag&&window.MMAnimNametag.info&&window.MMAnimNametag.info('tag'); return !!(t&&t.mode==='animated'&&t.playing&&+t.start<0); }
/* size: the row that goes on top. solid: a 3D name, which turns and so does not stick to the head (hover_3d) */
function html(size, solid){
  if(P()['sign-on']===false) return '';
  const low=chest();
  return `<div class="bfx-sec" data-ta="1"><div class="bfx-st">Position and look</div>${size||''}${slider('sign-height')}${slider('sign-opacity')}${solid?'':toggle()}`+
    `<div class="bfx-cap">Height moves where the tag starts, above (+) or below (−) the ${low?'chest':'hit point'}.${solid?'':` Stick to head ${low?'lets it follow':'keeps it on'} the head when the player moves or falls.`}</div></div>`; }
async function write(k, v){
  if(api&&api.writeKey){ await api.writeKey(k, v); return; }
  const m=M(); if(m&&m.setParam) m.setParam(k, v, {final:true}); }
function onInput(e){
  const t=e.target; if(!t||!t.dataset||!t.dataset.taKey) return;
  const k=t.dataset.taKey, shown=document.querySelector&&document.querySelector(`[data-ta-shown="${k}"]`);
  if(shown) shown.textContent=label(k, +t.value); }
async function onChange(e){
  const t=e.target; if(!t||!t.dataset||!t.dataset.taKey) return;
  const k=t.dataset.taKey, r=SPEC.ranges[k]; if(!r) return;
  let v=Math.min(r[1],Math.max(r[0],+t.value)); if(!isFinite(v)) return;
  v=k==='sign-opacity'?Math.round(v):Math.round(v*1000)/1000;
  await write(k, v); }
async function onClick(e){
  const b=e.target&&e.target.closest&&e.target.closest('[data-ta-stick]');
  if(!b||!b.closest('#bfx')||(document.body&&document.body.classList.contains('bfx-busy'))) return;
  e.preventDefault(); e.stopPropagation();
  await write('sign-stick', b.dataset.taStick==='1'); }
function init(a){
  api=a||null;
  if(!init.wired&&typeof document!=='undefined'&&document.addEventListener){ init.wired=true;
    document.addEventListener('input', onInput, true); document.addEventListener('change', onChange, true);
    document.addEventListener('click', onClick, true); }
  return true; }
window.MMTagAnchor={init, html, SPEC, valueOf, label};
})();
