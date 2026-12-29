/* ModMaker Pro test build: parity controls on the Marbles / Confetti cards (modmaker/headshot_parity.py, behind
   MODMAKER_PARITY / settings.json devFlags.parity). Reference looks (C plain confetti, E reverse, M plain marbles,
   I in-then-out, H's motion): while a look is untouched the export writes the studied pack's decoded numbers; any
   moved control hands the copy back to the sliders. Motion (Burst out / Reverse / In, then out), Gravity, Hang and
   Throw speed under Advanced, and on Confetti the palette (no stock mist / dots: both retired). Everything the
   page sets goes through setParam, so the export, the budget and the preview read the same values. Turning a card on
   applies its plain look (Jay 2026-11-07). Parity input v2: birth shell, converge radius / point, fall-off keys, wobble,
   colour cycles, bone follow and trails under Advanced; direction, accel frame, tint and blink in the body.
   Off unless the host says so (getParityControls): then the builder is exactly what it was.
   Wraps window.MMBuilderX (bloodfx-fx.js) so both answer the builder's hooks. */
'use strict';
(function(){
const M=window.MM; if(!M||window.MM_BUILDER_ON===false) return;
const D=window.MM_HEADSHOT_PARITY||{defaults:{},ranges:{},motions:[],palettes:[],presets:{},defaultPreset:{}};
const fx=window.MMBuilderX||null;
const fxOn=()=>!!(fx&&fx.on());
let on=false, api=null;
const P=()=>M.S.params||{};
const esc=s=>M.esc(s);
const CARDS=['confetti','marbles'];
const LBL={'hs-confetti-gravity':'Gravity (extra fall)','hs-confetti-hang':'Hang (drag)','hs-marbles-gravity':'Gravity (extra fall)',
  'hs-marbles-hang':'Hang (drag)','hs-marbles-speed':'Throw speed'};
// parity input v2 (control_map._v2_rows): sliders under Advanced, the rest as segments in the card body
const V2N={shell:'Birth shell (radius)',converge:'Converge radius','converge-z':'Converge point (up)',droop:'Fall-off (accel keys)',
  wobble:'Wobble',cycle:'Colour cycles',follow:'Bone follow',trail:'Trail (per metre moved)'};
const V2S={sign:['Direction',{'as-copied':'As copied',flip:'Reversed'}],frame:['Accel frame',{'as-copied':'As copied','0':'World','1':'Effect'}],
  tint:['Tint',{'as-copied':'As copied',on:'On',off:'Off'}]};
// 1.7.6 fwfix: no Hide layer row and no Mist / Dots extras. Both stock layers are retired (Mist 1.7.1; Dots were the
// white dots on Confetti, Jay Dec 16 2026), and Hide only ever hid one of them. Saved values load as off / none.
const val=k=>P()[k]!=null?P()[k]:D.defaults[k];
const motion=t=>String(val('hs-'+t+'-motion')||'burst');
const same=(a,b)=>typeof b==='number'?Math.abs((+a)-b)<1e-6:typeof b==='boolean'?(a===true)===b:String(a==null?'':a).toUpperCase()===String(b).toUpperCase();
const HSD=()=>((window.MM_HEADSHOT||{}).defaults||{});
const cur=k=>P()[k]!=null?P()[k]:(k in D.defaults?D.defaults[k]:HSD()[k]);
function preset(t){ const p=(D.presets[t]||[]).find(x=>Object.keys(x.v).every(k=>same(cur(k),x.v[k]))); return p?p.id:''; }

function knobs(t,B,A){ if(!on||!CARDS.includes(t)) return;
  // a parity motion writes the copy's own life: Stay would change nothing
  if(t==='marbles'&&motion(t)!=='burst') for(const L of [B,A]) for(let i=L.length-1;i>=0;i--) if(/id="bfx-k-hs-marbles-stay"/.test(L[i])) L.splice(i,1);
  const p='hs-'+t+'-';
  A.push(api.rng(p+'gravity',t,LBL[p+'gravity']),api.rng(p+'hang',t,LBL[p+'hang']));
  if(t==='marbles') A.push(api.rng('hs-marbles-speed',t,LBL['hs-marbles-speed']));
  for(const n of Object.keys(V2N)) if((p+n) in D.defaults) A.push(api.rng(p+n,t,V2N[n])); }
function chip(t){ if(!on||!CARDS.includes(t)) return []; const m=motion(t); return m==='burst'?[]:[(D.motions.find(x=>x.id===m)||{label:m}).label.toLowerCase()]; }
function keys(t){ if(!CARDS.includes(t)) return []; return Object.keys(D.defaults).filter(k=>k.indexOf('hs-'+t+'-')===0); }
function colourBlock(t){ if(t!=='confetti') return '';
  const pal=String(val('hs-confetti-palette')||'stock');
  return `<div data-pm-of="${t}">${api.cards(D.palettes,'data-pm-pal',pal,x=>x.swatch&&x.swatch.length?` style="--sw:linear-gradient(90deg,${x.swatch.map((c,i,a)=>`${c} ${i/a.length*100}% ${(i+1)/a.length*100}%`).join(',')})"`:'')}</div>`; }
function extraBlock(t){
  if(t!=='marbles'&&t!=='confetti') return '';
  const pr=D.presets[t]||[], pc=preset(t), p='hs-'+t+'-';
  if(!pr.length&&t!=='confetti') return '';
  let h=`<div class="bfx-sec" data-pm-of="${t}"><div class="bfx-st">Reference looks</div>${api.cards(pr,'data-pm-preset',pc)}`;
  const gp=pr.find(x=>x.id===pc), ref=String(val(p+'ref')||'none'), lk=(D.looks||{})[ref];
  if(gp&&lk) h+=`<div class="bfx-cap" data-pm-exact>Exact: the export writes ${esc(gp.ref)}'s ${lk.fields} decoded numbers.</div>`;
  else if(ref!=='none'&&lk) h+=`<div class="bfx-cap" data-pm-edited>Edited: your sliders rule now. Pick the look again for its exact numbers.</div>`;
  if(gp&&gp.gap) h+=`<div class="bfx-cap" data-pm-gap>${esc(gp.gap)}</div>`;
  h+=stages(t);
  return h+'</div>'; }
function stages(t){ const p='hs-'+t+'-'; let h='';
  for(const [n,[lab,opts]] of Object.entries(V2S)){ const k=p+n; if(!(k in D.defaults)) continue; const v=String(val(k));
    h+=`<div class="bfx-row"><span class="bfx-lab">${esc(lab)}</span><span class="bfx-seg" role="group" aria-label="${esc(lab)}">${(D.choices[k]||Object.keys(opts)).map(o=>
      `<button type="button" aria-pressed="${o===v}" class="${o===v?'on':''}" data-pm-v2="${k}" data-pm-val="${esc(o)}">${esc(opts[o]||o)}</button>`).join('')}</span></div>`; }
  if((p+'blink') in D.defaults){ const o=val(p+'blink')===true;
    h+=`<div class="bfx-row"><span class="bfx-lab">Blink</span><span class="bfx-seg" role="group" aria-label="Blink"><button type="button" aria-pressed="${o}" class="${o?'on':''}" data-pm-extra="${p}blink">Black step</button></span></div>`; }
  return h; }
function body(k,t){ if(!on||!CARDS.includes(t)) return '';
  if(window.MMPlain&&MMPlain.owns(t)) return '';
  const pr=D.presets[t]||[], pc=preset(t), m=motion(t), p='hs-'+t+'-';
  let h=`<div class="bfx-sec" data-pm-of="${t}"><div class="bfx-st">Reference looks</div>${api.cards(pr,'data-pm-preset',pc)}`;
  const gp=pr.find(x=>x.id===pc), ref=String(val(p+'ref')||'none'), lk=(D.looks||{})[ref];
  if(gp&&lk) h+=`<div class="bfx-cap" data-pm-exact>Exact: the export writes ${esc(gp.ref)}'s ${lk.fields} decoded numbers.</div>`;
  else if(ref!=='none'&&lk) h+=`<div class="bfx-cap" data-pm-edited>Edited: your sliders rule now. Pick the look again for its exact numbers.</div>`;
  if(gp&&gp.gap) h+=`<div class="bfx-cap" data-pm-gap>${esc(gp.gap)}</div>`;
  h+=`<div class="bfx-st">Motion</div>${api.cards(D.motions,'data-pm-motion',m)}`;
  if(m!=='burst') h+=`<div class="bfx-why" data-pm-aim>${esc(D.aimNote||'')}</div>`;
  if(t==='confetti'){ const pal=String(val('hs-confetti-palette')||'stock');
    h+=`<div class="bfx-st">Colours</div>${api.cards(D.palettes,'data-pm-pal',pal,x=>x.swatch&&x.swatch.length?` style="--sw:linear-gradient(90deg,${x.swatch.map((c,i,a)=>`${c} ${i/a.length*100}% ${(i+1)/a.length*100}%`).join(',')})"`:'')}`; }
  h+=`<div class="bfx-st">Motion stages</div>`;
  for(const [n,[lab,opts]] of Object.entries(V2S)){ const k=p+n; if(!(k in D.defaults)) continue; const v=String(val(k));
    h+=`<div class="bfx-row"><span class="bfx-lab">${esc(lab)}</span><span class="bfx-seg" role="group" aria-label="${esc(lab)}">${(D.choices[k]||Object.keys(opts)).map(o=>
      `<button type="button" aria-pressed="${o===v}" class="${o===v?'on':''}" data-pm-v2="${k}" data-pm-val="${esc(o)}">${esc(opts[o]||o)}</button>`).join('')}</span></div>`; }
  if((p+'blink') in D.defaults){ const o=val(p+'blink')===true;
    h+=`<div class="bfx-row"><span class="bfx-lab">Blink</span><span class="bfx-seg" role="group" aria-label="Blink"><button type="button" aria-pressed="${o}" class="${o?'on':''}" data-pm-extra="${p}blink">Black step</button></span></div>`; }
  return h+'</div>'; }

async function put(k,v){ const r=await api.put(k,v); return r||{ok:true}; }
async function apply(t,id){
  const p=(D.presets[t]||[]).find(x=>x.id===id); if(!p) return; const skipped=[];
  const keys=Object.keys(p.v);
  if(M.bridge&&typeof M.bridge.setParams==='function'&&keys.length){
    try{
      const obj={}; keys.forEach(k=>{ obj[k]=p.v[k]; });
      const r=await M.bridge.setParams(obj);
      if(r&&r.ok===false){ M.toast(r.error||"Couldn't change that.",'err',4200); return; }
      keys.forEach(k=>{ if(M.setParam) M.setParam(k,p.v[k],{final:true,silent:true,noHistory:true,noDerived:true}); if(M.sliders&&M.sliders[k]) M.sliders[k].set(p.v[k]); });
      if(M.pokeDerived) M.pokeDerived();
      if(api.refresh) await api.refresh();
      return;
    }catch(e){ /* one refused key falls through to the per-key loop */ } }
  for(const k of keys){ const r=await put(k,p.v[k]);
    if(r.ok===false){ if(r.code==='layer_cap'&&/-(mist|dots)$/.test(k)){ skipped.push(k.endsWith('mist')?'mist':'dots'); continue; }
      M.toast(r.error||"Couldn't change that.",'err',4200); break; }
    if(M.sliders&&M.sliders[k]) M.sliders[k].set(p.v[k]); }
  if(skipped.length) M.toast(`No room for the ${skipped.join(' and ')}: turn another layer off to add ${skipped.length>1?'them':'it'}.`,'info',4200);
  if(api.refresh) await api.refresh(); }
async function onClick(e){
  const b=e.target.closest('[data-pm-preset],[data-pm-motion],[data-pm-pal],[data-pm-extra],[data-pm-v2]'); if(!b||!b.closest('#bfx')||document.body.classList.contains('bfx-busy')) return;
  const d=b.dataset, t=(b.closest('[data-pm-of]')||{dataset:{}}).dataset.pmOf; if(!CARDS.includes(t)) return;
  let r={ok:true};
  if(d.pmPreset) await apply(t,d.pmPreset);
  else if(d.pmMotion) r=await put('hs-'+t+'-motion',d.pmMotion);
  else if(d.pmPal) r=await put('hs-confetti-palette',d.pmPal);
  else if(d.pmExtra) r=await put(d.pmExtra,P()[d.pmExtra]!==true);
  else if(d.pmV2) r=await put(d.pmV2,d.pmVal);
  if(r.ok===false) M.toast(r.error||"Couldn't change that.",'err',4200);
  api.dirty(); api.render(); }
async function cardOn(t){ if(!on||!D.defaultPreset[t]) return;
  const V=window.MMBuilderV2;
  if(V&&V.on&&V.on()&&!(V.failed&&V.failed())&&window.MMBuilder&&MMBuilder.seen&&MMBuilder.seen(t)) return;
  await apply(t,D.defaultPreset[t]);
  // The plain look's studied size is 1. A new marble card starts at 2.5 on the main controls.
  // A design that already stored another size never comes through here.
  if(t==='marbles'){ const n=+P()['hs-marbles-size']; if(!(n>0)||Math.abs(n-1)<1e-6) await put('hs-marbles-size',2.5); } }

async function askHost(){ let r=null; try{ r=await M.bridge.getParityControls(); }catch(e){ r=null; }
  on=!!(r&&r.on===true); document.body.classList.toggle('bfx-parity',on); if(api) api.render(); }
function init(a){ api=a; document.addEventListener('click',onClick); return askHost(); }

window.MMBuilderX={
  on:()=>fxOn()||on,
  get flags(){ return fx?fx.flags:{}; }, get support(){ return fx?fx.support:{}; }, get offered(){ return fx?fx.offered:{}; },
  get parity(){ return on; },
  init:async a=>{ if(fx) await fx.init(a); await init(a); },
  knobs:(t,B,A)=>{ if(fxOn()) fx.knobs(t,B,A); knobs(t,B,A); },
  questions:(k,t)=>fxOn()?fx.questions(k,t):[],
  noShift:t=>fxOn()&&fx.noShift(t),
  chip:t=>(fxOn()?fx.chip(t):[]).concat(chip(t)),
  keys:t=>(fxOn()?fx.keys(t):[]).concat(on?keys(t):[]),
  landed:a=>{ if(fxOn()) fx.landed(a); },
  fxBody:(k,t)=>(fxOn()?fx.fxBody(k,t):'')+body(k,t),
  colours:(k,t)=>on&&window.MMPlain&&MMPlain.owns(t)?colourBlock(t):'',
  extra:(k,t)=>on&&(t==='marbles'||t==='confetti')?extraBlock(t):'',
  answer:async(id,v)=>fxOn()?fx.answer(id,v):false,
  off:async t=>{ if(fxOn()) await fx.off(t); },
  cardOn,
  refreshFlags:async()=>{ if(fx) await fx.refreshFlags(); await askHost(); }};
})();
