/* ModMaker Pro 1.3.0 rc3: two builder layers that still need in-game film, both behind a flag (modmaker/headshot_fx.py).
   "Pull it back in?" (Reverse, RC1c combo method): Smoke and Sparks · Directional cone spawn on a ring around the head and
   fly in. Adjust holds the spawn ring and inward speed, Advanced the life and fade. One set for every effect pulled in.
   Only where the buyer's template can take it (the host's support: dampening on the rule, effect playback beside the cone).
   Strobe colour (type data strobe mode, up to 8 hard switches) on Sparks · Directional cone and on Marbles; fewer on
   short-lived particles so none changes colour more than ~3 times a second (D.strobeSwitches, from the host's plan).
   What is offered comes from the host (headshot_fx.offered: the flag, then the template), keyed by the
   effects-spec builder.controls entry it rides on: smoke, sparks-cone, marbles.
   Off unless the host says a flag is on: MODMAKER_FX_REVERSE=1 / MODMAKER_FX_STROBE=1, the dev setting
   (settings.json devFlags.fx_reverse / fx_strobe), or ?fx_reverse=1&fx_strobe=1 in a source run.
   The builder calls window.MMBuilderX (knobs, questions, fxBody, answer, off, keys, chip, noShift, landed) only while
   a flag is on, so with both off the builder is exactly what it was. */
'use strict';
(function(){
const M=window.MM; if(!M||window.MM_BUILDER_ON===false) return;
const D=window.MM_HEADSHOT_FX||{defaults:{},ranges:{},steps:{},reversePresets:[],devParam:'hs-fx-dev'};
const flags={reverse:false,strobe:false};
let api=null;
const P=()=>M.S.params||{};
const esc=s=>M.esc(s);
const KEY={smoke:'hs-smoke-reverse',sparks:'hs-sparks-reverse'};
const KNOBS=['hs-reverse-ring','hs-reverse-speed','hs-reverse-life','hs-reverse-fade'];
const SL={'hs-reverse-ring':['Spawn ring','m'],'hs-reverse-speed':['Inward speed','m/s'],'hs-reverse-life':['Life','s'],
  'hs-reverse-fade':['Fade','of life']};
const SK={sparks:'hs-sparks-strobe',marbles:'hs-marbles-strobe'};
const STROBE=t=>SK[t]?[SK[t],SK[t]+'-a',SK[t]+'-b']:[];
const same=(a,b)=>typeof b==='number'?Math.abs((+a)-b)<1e-6:String(a==null?'':a).toUpperCase()===String(b==null?'':b).toUpperCase();

const sup={smoke:false,sparks:false,split:false};
const NONE={reverse:false,strobe:false};
let offer={};
const cone=()=>P()['hs-cone']===true;
const ctl=t=>offer[t==='sparks'?(cone()?'sparks-cone':''):t]||NONE;
// smoke beside the cone needs the template's effect playback (the cone runs at 2x, the cloud in real time)
const smokeBlocked=()=>!sup.split&&!!api&&api.st().fx.includes('sparks')&&cone()&&!reverseOn('sparks');
// what the host ships (headshot_fx.summary): a key only counts where its effect is in the pack the way it needs
const reverseOk=t=>!!KEY[t]&&ctl(t).reverse&&!(t==='smoke'&&smokeBlocked());
const reverseOn=t=>reverseOk(t)&&P()[KEY[t]]===true;
const strobeOk=t=>!!SK[t]&&ctl(t).strobe&&!reverseOn(t);
const strobeOn=t=>strobeOk(t)&&P()[SK[t]]===true;
const pulled=()=>['smoke','sparks'].filter(t=>api&&api.st().fx.includes(t)&&reverseOn(t));

function sliders(){
  const park=document.getElementById('bfx-park'); if(!park) return;
  KNOBS.forEach(id=>{ if(document.getElementById(id)) return; const [label,unit]=SL[id], r=D.ranges[id]||[0,1];
    const el=document.createElement('div'); el.className='sl'; el.id=id;
    Object.assign(el.dataset,{label,min:r[0],max:r[1],step:D.steps[id]||0.05,default:D.defaults[id],unit});
    park.appendChild(el); const cur=P()[id]; M.buildSlider(el); M.sliders[id].set(cur!=null?cur:D.defaults[id]); }); }

async function put(id,v){ const r=await api.put(id,v); return r||{ok:true}; }

/* ---------------------------------------------------------------- what the builder asks */
function knobs(t,B,A){
  const drop=re=>{ for(const L of [B,A]) for(let i=L.length-1;i>=0;i--) if(re.test(L[i])) L.splice(i,1); };
  // Reverse writes the ring, speed, life, alpha and glow itself: only the knobs that still reach the pack stay
  if(t==='smoke'&&reverseOn('smoke')) drop(/(data-node="|id="bfx-k-)smoke-(opacity|glow)"|timing-(drift|hang)/);
  if(t==='sparks'&&reverseOn('sparks')) drop(/(data-node="|id="bfx-k-)hs-cone-/);
  if(t==='sparks'&&!cone()&&(P()['hs-sparks-reverse']===true||P()['hs-sparks-strobe']===true)) setTimeout(leftCone,0); }
let leaving=false;
async function leftCone(){ if(leaving||cone()) return; leaving=true;
  try{ if(P()['hs-sparks-reverse']===true) await put('hs-sparks-reverse',false); if(P()['hs-sparks-strobe']===true) await put('hs-sparks-strobe',false); }
  finally{ leaving=false; } }
function questions(){ return []; }   // Direction defaults to Burst out: nothing to answer before Next
function noShift(t){ return strobeOn(t); }
function chip(t){ const out=[]; if(reverseOn(t)) out.push('pulled in'); if(strobeOn(t)) out.push('strobe'); return out; }
function keys(t){ const out=[]; if(KEY[t]){ out.push(KEY[t]); out.push(...KNOBS); } out.push(...STROBE(t)); return out; }
function landed(ans){ ['e1','e2'].forEach(k=>{ ans[k+'.reverse']=true; }); }

function reverseHtml(k,t){
  const id=k+'.reverse', on=reverseOn(t), st=api.st();
  const what=t==='smoke'?'The smoke':'The cone sparks';
  // Jay RC3: "Direction: Burst out / Pull in" on the card, always shown; Burst out is the default and never blocks Next
  let h=`<div class="bfx-q bfx-dir" data-q="${id}"><div class="bfx-qt">Direction</div><div class="bfx-qb" role="radiogroup" aria-label="Direction">`
    +`<button type="button" class="btn sm${on?'':' primary'}" role="radio" aria-checked="${!on}" data-ans="${id}" data-val="0">Burst out</button>`
    +`<button type="button" class="btn sm${on?' primary':''}" role="radio" aria-checked="${on}" data-ans="${id}" data-val="1">Pull in</button></div>`
    +`<div class="bfx-why">${on?`${what} start on a ring around the head and fly back in, then fade.`:'Pull in: '+what.toLowerCase()+' start on a ring around the head and fly back in, then fade.'} Same layer, +0.</div></div>`;
  if(on){
    const cur=(D.reversePresets.find(p=>Object.keys(p.v).every(x=>same(P()[x]==null?D.defaults[x]:P()[x],p.v[x])))||{}).id||'custom';
    const both=pulled().length>1;
    h+=`<div class="bfx-sec sub" data-fx="reverse">${api.cards(D.reversePresets,'data-fx-rev',cur)}${cur==='custom'?'<div class="bfx-cap">Custom: you changed it under Adjust.</div>':''}
      ${api.adjust(k+'.rev','pull-in',[api.slot('hs-reverse-ring'),api.slot('hs-reverse-speed')],[api.slot('hs-reverse-life'),api.slot('hs-reverse-fade')])}
      <div class="bfx-cap">${both?'Smoke and sparks share these settings: they land together. ':''}Checked against the GPU caps on every build.</div></div>`; }
  return h; }
// the export's switch count for this effect's life knob now (headshot_fx.switch_table)
function switches(t){ const tb=(D.strobeSwitches||{})[t]; if(!tb) return D.strobeLeast||2;
  const v=P()[tb.key]!=null?+P()[tb.key]:+(HSD()[tb.key]); const n=tb.by[String(+v.toFixed(4))];
  return n!=null?n:(D.strobeLeast||2); }
const HSD=()=>((window.MM_HEADSHOT||{}).defaults||{});
function pickedPair(t){
  if(t==='marbles'){
    const multi=String(P()['hs-marbles-mode']||'')==='multi';
    const a=String(P()['hs-marbles-colour']||'#FFFFFF');
    return [a, multi?String(P()['hs-marbles-colour2']||'#FFFFFF'):'#FFFFFF']; }
  if(t==='sparks') return [String(P()['colour-sparks']||'#FFFFFF'), String(P()['hs-sparks-strobe-b']||'#FFFFFF')];
  return ['#FFFFFF','#FFFFFF']; }
function boxStrobe(t, key, hex){
  if(P()['hs-'+t+'-strobe']!==true) return [];
  const sk='hs-'+t+'-strobe';
  if(t==='marbles'&&key==='hs-marbles-colour') return [[sk+'-a', hex]];
  if(t==='marbles'&&key==='hs-marbles-colour2') return [[sk+'-b', hex]];
  if(t==='sparks'&&key==='colour-sparks') return [[sk+'-a', hex]];
  if(t==='sparks'&&key==='hs-sparks-strobe-b') return [[sk+'-b', hex]];
  return []; }
function strobeHtml(k,t){
  const sk=SK[t], on=P()[sk]===true, n=switches(t);
  const list=[{id:'steady',label:'Steady',sub:'Your colours'},{id:'strobe',label:'Strobe',sub:`${n} hard switch${n===1?'':'es'}`}];
  let h=`<div class="bfx-sec" data-fx="strobe" data-fx-of="${t}"><div class="bfx-st">Colour mode</div>${api.cards(list,'data-fx-strobe',on?'strobe':'steady')}`;
  if(on) h+=`<div class="bfx-cap">Strobe cycles the colours in the boxes. One colour cycles with white. Same layer, +0.</div>
      <div class="bfx-cap" data-fx-rate>${n<(D.strobeSteps||8)?`${n} switches, not ${D.strobeSteps||8}: `:''}no particle changes colour more than ${D.strobeMaxRate||3} times a second.</div>`;
  return h+'</div>'; }
function fxBody(k,t){ let h='';
  if(t==='smoke'&&ctl('smoke').reverse&&smokeBlocked()) h+=`<div class="bfx-why">Pull it back in is off for Smoke while the Directional cone is in this pack: this template can't run the cone and the cloud at their own speeds.</div>`;
  if(reverseOk(t)){ sliders(); h+=reverseHtml(k,t); } if(strobeOk(t)) h+=strobeHtml(k,t); return h; }

async function answer(id,on){
  if(!/\.reverse$/.test(id)) return false;
  const st=api.st(), t=st.fx[+id[1]-1]; if(!KEY[t]) return false;
  st.editing=null;
  const r=await put(KEY[t],on); if(r.ok===false){ M.toast(r.error||"Couldn't change that.",'err',4200); return true; }
  if(on&&t==='sparks'&&P()['hs-sparks-strobe']===true) await put('hs-sparks-strobe',false);
  st.ans[id]=true; api.dirty(); api.render(); return true; }
async function off(t){
  const st=api.st(), i=st.fx.indexOf(t); if(i>=0) delete st.ans['e'+(i+1)+'.reverse'];
  if(t==='smoke'&&P()[KEY.smoke]===true) await put(KEY.smoke,false);
  if(t==='sparks'&&P()[KEY.sparks]===true) await put(KEY.sparks,false);
  if(SK[t]&&P()[SK[t]]===true) await put(SK[t],false); }

async function onClick(e){
  const b=e.target.closest('[data-fx-rev],[data-fx-strobe]'); if(!b||!b.closest('#bfx')||document.body.classList.contains('bfx-busy')) return;
  const d=b.dataset; let v=null;
  if(d.fxRev){ const p=D.reversePresets.find(x=>x.id===d.fxRev); if(p) v=p.v; }
  else{ const sk=SK[(b.closest('[data-fx-of]')||{dataset:{}}).dataset.fxOf]; if(!sk) return;
    if(d.fxStrobe){ v={[sk]:d.fxStrobe==='strobe'}; if(v[sk]&&sk==='hs-sparks-strobe'&&P()['hs-sparks-morph']===true) v['hs-sparks-morph']=false;
      if(v[sk]){ const which=(b.closest('[data-fx-of]')||{dataset:{}}).dataset.fxOf; const pair=pickedPair(which); v[sk+'-a']=pair[0]; v[sk+'-b']=pair[1]; } } }
  if(!v) return;
  for(const k of Object.keys(v)){ const r=await put(k,v[k]); if(r.ok===false){ M.toast(r.error||"Couldn't change that.",'err',4200); break; } if(M.sliders&&M.sliders[k]) M.sliders[k].set(v[k]); }
  api.dirty(); api.render(); }

/* ---------------------------------------------------------------- flags */
function urlFlags(){ const q=location.search, out=[]; if(/[?&]fx_reverse=1\b/.test(q)) out.push('reverse'); if(/[?&]fx_strobe=1\b/.test(q)) out.push('strobe'); return out.join(','); }
async function askHost(){
  let r=null; try{ r=await M.bridge.setParam(D.devParam,urlFlags()); }catch(e){ r=null; }
  const f=(r&&r.flags)||{}, s=(r&&r.support)||{}; flags.reverse=f.reverse===true; flags.strobe=f.strobe===true;
  sup.smoke=s.smoke===true; sup.sparks=s.sparks===true; sup.split=s.split===true; offer=(r&&r.offered)||{};
  document.body.classList.toggle('bfx-fx-reverse',flags.reverse); document.body.classList.toggle('bfx-fx-strobe',flags.strobe);
  if(api) api.render(); }

function init(a){ api=a; document.addEventListener('click',onClick); return askHost(); }

window.MMBuilderX={on:()=>flags.reverse||flags.strobe,get flags(){ return Object.assign({},flags); },get support(){ return Object.assign({},sup); },get offered(){ return JSON.parse(JSON.stringify(offer)); },
  init,knobs,questions,noShift,chip,keys,landed,fxBody,answer,off,boxStrobe,cardOn:()=>{},refreshFlags:askHost};
window.MMFx={boxStrobe};
})();
