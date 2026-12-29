/* Colour shift in the preview sim (1.7.4, TEST-PLAN F10): the Blood FX card's "Colour shift" (None / Pulse dark /
   Theme ramp, plain-stack.js shiftPairs) and the cone's colour shift, drawn with the export's own colour keys.

   The export writes (and the desktop host's preview rules carry, through headshot.edit_doc):
     Marbles / Confetti  hs-<t>-cycle N (Theme ramp: 2)  control_map.cycle: the card's own colours then white, N times
                         hs-<t>-blink   (Pulse dark)     control_map.cycle once: own, near-black (0.04) at 50 %, own
                         + hs-<t>-blink-model 2          control_map.blink_dark: rgb 0 from 40 % to 60 % of life
     Sparks              hs-spark-keys N (Theme ramp: 4) shape_art.palette_rows: N keys colour-sparks -> colour 2, twice
                         hs-spark-blink (Pulse dark)     shape_art.palette_rows: colour, near-black at 50 %, colour
     Smoke               hs-smoke-morph (Theme ramp)     headshot.apply_morphs + fx_types.colour_rows 'fade':
                                                         start held, then the end colour (model 2: 0.12 -> 0.45 of life)
     Sparks cone shift   hs-sparks-morph + hs-cone       the same morph on sp_sparks (model 2 also emissive 2 -> 1)
   Every writer reads the rule's own first colour and keeps its alpha curve, so running it on rules that already carry
   the export's keys (host or real-fx rules) gives the same keys back, and running it on rules a page step repainted
   (paintMarbles while a slider is held, paintConfetti, a stand-in copy, the JS mirror) gives what the export writes.
   preview-sim.js runs apply() in finishPreview, after the page's colour paints and before the shape curves (Fade), in the
   export's order: morphs, then the copies' cycle, then the spark palette, then Fade. */
(function(root){
'use strict';
const MIN='ptxu_Colour:m_rgbaMinKFP', MAX='ptxu_Colour:m_rgbaMaxKFP', EMIS='ptxu_Colour:m_emissiveIntensityKFP', PROPS=[MIN,MAX];
const BLINK_RGB=0.04;                                // control_map.BLINK_RGB = shape_art.BLINK_RGB (G's blink key)
const DEFAULT_ALPHA=[[0,1,1,1,1],[1,1,1,1,0]];       // control_map.DEFAULT_ALPHA
const BLINK_MARKS=[0,0.3,0.4,0.6,0.7,1];             // control_map.blink_dark
const MORPH_COMPLETE=0.85;                           // combo.MORPH_COMPLETE (the 1.6.8 morph)
const MORPH_V2={sparks:[0.12,0.40],smoke:[0.12,0.45]}; // headshot.plan: model 2 hold, complete
const MORPH_LAYERS={sparks:['sp_sparks'],smoke:['sp_smoke','sp_smoke_big']}; // headshot.MORPH_LAYERS
const MORPH_DEFAULT={start:'#D933FF',end:'#26CCFF',hold:0.38}; // headshot.DEFAULTS hs-<fx>-morph-*
const HOLD_RANGE=[0.35,0.40];                        // headshot.RANGES hs-<fx>-morph-hold
const SPARK_EMISSIVE_V2=[[0,2,2,0,0],[1,1,1,0,0]];   // headshot.SPARK_EMISSIVE_V2
const SPARK_A=[0.78,0.88,1.0];                       // shape_art.pack: colour-sparks fallback
const CYCLE_MAX=4, SPARK_KEYS_MAX=17;                // headshot_parity.SPECS cycle (0..4), headshot.RANGES hs-spark-keys
const CONFETTI_ORDER=['w','g','r','y','b'];          // headshot.confetti_names (copy order = the cycle's colour order)
const isArr=Array.isArray;
const rnd=(v,dp)=>{ const k=Math.pow(10,dp); return Math.round(v*k)/k; };
const num=(v,d)=>{ const n=+v; return v===''||v==null||!isFinite(n)?d:n; };
const on=v=>v===true||v==='true';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
function hexRgb(h){ const m=/^#?([0-9a-f]{6})$/i.exec(String(h||'').trim()); if(!m) return null; const n=parseInt(m[1],16); return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]; }
function model2(raw){ if(raw==null||raw===false) return false; const n=parseFloat(raw); return isFinite(n)?Math.trunc(n)>=2:String(raw).trim()==='2'; } // headshot._opt_model / headshot_parity._model_on
function rows(r,p){ const k=r&&r.particle&&r.particle.kfp; const v=k&&k[p]; return isArr(v)?v.slice().sort((a,b)=>a[0]-b[0]):null; }
// control_map._at / fx_types._alpha_at: component i of the value (sim row [t, v0, v1, v2, v3])
function at(rs,t,i,d){ if(!rs||!rs.length) return d; if(t<=rs[0][0]) return rs[0][i+1];
  for(let j=1;j<rs.length;j++){ const a=rs[j-1], b=rs[j]; if(t<=b[0]){ const f=b[0]>a[0]?(t-a[0])/(b[0]-a[0]):1; return a[i+1]+(b[i+1]-a[i+1])*f; } }
  return rs[rs.length-1][i+1]; }
const key3=c=>c.map(x=>rnd(+x,6)).join(',');
function uniqTimes(list){ const s=new Map(); list.forEach(t=>s.set(String(t),t)); return [...s.values()].sort((a,b)=>a-b); }
// one rule with new colour rows (and optional Colour flags / emissive); the input rule is never changed
function withKeys(r,kfp,colour){ const pk=Object.assign({},r.particle&&r.particle.kfp,kfp);
  const beh=colour?Object.assign({},r.particle&&r.particle.beh,{Colour:Object.assign({},r.particle&&r.particle.beh&&r.particle.beh.Colour,colour)}):(r.particle&&r.particle.beh);
  return Object.assign({},r,{particle:Object.assign({},r.particle,{kfp:pk},beh?{beh}:{})}); }

// ---- Marbles / Confetti: control_map.cycle_sequence / cycle_rows / cycle / blink_dark
function cycleSequence(own,blink){ const seq=[], seen=new Set();
  own.concat([[1,1,1]]).forEach(c=>{ const t=c.slice(0,3).map(x=>rnd(+x,6)), k=key3(t); if(!seen.has(k)){ seen.add(k); seq.push(t); } });
  if(blink) seq.push([BLINK_RGB,BLINK_RGB,BLINK_RGB]);
  return seq; }
function cycleRows(seq,start,repeats,alpha){ seq=seq.slice(start).concat(seq.slice(0,start)); const L=seq.length, n=L*repeats;
  const times=uniqTimes(Array.from({length:n},(_,k)=>rnd(k/n,6)).concat([1],(alpha||[]).map(k=>rnd(+k[0],6))));
  return times.map(t=>{ const u=t*n, i=Math.min(Math.floor(u+1e-9),n), f=Math.max(0,u-i), a=seq[i%L], b=seq[(i+1)%L];
    return [t].concat([0,1,2].map(j=>rnd(a[j]+(b[j]-a[j])*f,6)),[rnd(at(alpha,t,3,1),6)]); }); }
function cycle(list,repeats,blink){ const once=Math.round(repeats)<=0; if(once&&!blink) return null; repeats=Math.max(Math.round(repeats),1);
  const own=list.map(r=>{ const lo=rows(r,MIN); if(!lo) return null; return lo.length?lo[0].slice(1,4):[1,1,1]; });
  const seq=cycleSequence(own.filter(Boolean),blink), out=new Map();
  list.forEach((r,i)=>{ const c=own[i]; if(!c) return; const mine=c.map(x=>rnd(+x,6));
    const sq=once?[mine,[BLINK_RGB,BLINK_RGB,BLINK_RGB]]:seq, start=once?0:Math.max(0,seq.findIndex(s=>key3(s)===key3(mine)));
    const kfp={}; PROPS.forEach(p=>{ const own=rows(r,p), base=own&&own.length?own:(rows(r,MIN)||[]).length?rows(r,MIN):DEFAULT_ALPHA;
      kfp[p]=cycleRows(sq,start,repeats,base); });
    out.set(r,kfp); });
  return out; }
function blinkDark(list){ const out=new Map();
  list.forEach(r=>{ const lo=rows(r,MIN); if(!lo) return; const own=(lo.length?lo[0].slice(1,4):[1,1,1]).map(x=>rnd(+x,6));
    const rgb=t=>(0.4-1e-9<=t&&t<0.7-1e-9)?[0,0,0]:own;
    const kfp={}; PROPS.forEach(p=>{ const mine=rows(r,p), alpha=mine&&mine.length?mine:(lo.length?lo:DEFAULT_ALPHA);
      const times=uniqTimes(BLINK_MARKS.map(t=>rnd(t,6)).concat(alpha.map(k=>rnd(+k[0],6))));
      kfp[p]=times.map(t=>[t].concat(rgb(t),[rnd(at(alpha,t,3,1),6)])); });
    out.set(r,kfp); });
  return out; }
function cardRules(rules,t){
  if(t==='marbles') return rules.filter(r=>r&&/^sp_marbles(_c\d+)?$/.test(String(r.id||''))).sort((a,b)=>(a.id==='sp_marbles'?0:1)-(b.id==='sp_marbles'?0:1)||String(a.id).localeCompare(String(b.id)));
  const ix=r=>{ const m=/^sp_confetti_([wgryb])$/.exec(String(r&&r.id||'')); return m?CONFETTI_ORDER.indexOf(m[1]):-1; };
  return rules.filter(r=>ix(r)>=0).sort((a,b)=>ix(a)-ix(b)); }
function cardShift(P,t){ const p='hs-'+t+'-';
  const cyc=clamp(Math.round(num(P[p+'cycle'],0)),0,CYCLE_MAX), blink=on(P[p+'blink']);
  if(cyc<=0&&!blink) return null;
  return {cycle:cyc,blink,dark:model2(P[p+'blink-model'])&&blink&&cyc<=0}; }

// ---- Sparks: shape_art.palette_rows (written with dp 5, shape_art._write_rows)
function paletteRows(n,blink,a,b){ n=Math.trunc(n); if(n<2&&!blink) return [];
  let times, cols; const B=[BLINK_RGB,BLINK_RGB,BLINK_RGB];
  if(n<2){ times=[0,0.5,1]; cols=[a,B,a]; }
  else { times=Array.from({length:n},(_,i)=>i===0?0:i===n-1?1:rnd(i/(n-1),6));
    cols=times.map(t=>{ let u=(t*2)%1; if(t>=1) u=0; return [0,1,2].map(i=>rnd(a[i]+(b[i]-a[i])*u,6)); });
    if(blink){ const used=new Set(); (n>=8?[0.375,0.875]:[0.5]).forEach(target=>{
      const inner=times.map((t,k)=>k).filter(k=>!used.has(k)&&times[k]!==0&&times[k]!==1); if(!inner.length) return;
      const pick=inner.reduce((best,k)=>Math.abs(times[k]-target)<Math.abs(times[best]-target)?k:best,inner[0]);
      used.add(pick); cols[pick]=B; }); } }
  return times.map((t,i)=>[rnd(t,5),rnd(cols[i][0],5),rnd(cols[i][1],5),rnd(cols[i][2],5),1]); }
function sparkShift(P){ const keys=clamp(Math.trunc(num(P['hs-spark-keys'],0)),0,SPARK_KEYS_MAX), blink=on(P['hs-spark-blink']);
  if(keys<2&&!blink) return null;
  const a=(hexRgb(P['colour-sparks'])||SPARK_A).map(x=>rnd(x,6));
  const b=(on(P['hs-sparks-strobe'])?(hexRgb(P['hs-sparks-strobe-b'])||[1,1,1]):[1,1,1]).map(x=>rnd(x,6));
  return paletteRows(keys,blink,a,b); }

// ---- Smoke / sparks cone: headshot.apply_morphs -> fx_types.colour_rows('fade') (written with dp 5)
function morphOf(P,eff){
  if(eff==='smoke'&&!on(P['hs-smoke-morph'])) return null;
  if(eff==='sparks'&&!(on(P['hs-sparks-morph'])&&on(P['hs-cone']))) return null;
  const v2=model2(P[eff==='smoke'?'hs-morph-model':'hs-spark-morph-model']), p='hs-'+eff+'-morph-';
  const start=hexRgb(P[p+'start'])||hexRgb(MORPH_DEFAULT.start), end=hexRgb(P[p+'end'])||hexRgb(MORPH_DEFAULT.end);
  const hold=v2?MORPH_V2[eff][0]:clamp(num(P[p+'hold'],MORPH_DEFAULT.hold),HOLD_RANGE[0],HOLD_RANGE[1]);
  return {eff,v2,start,end,hold,complete:v2?MORPH_V2[eff][1]:MORPH_COMPLETE}; }
function fadeRows(m,alpha){ const atT=m.complete, hold=m.hold!=null?Math.min(m.hold,atT-0.01):0;
  const times=uniqTimes((alpha.length?alpha.map(k=>rnd(+k[0],5)):[0,1]).concat([0,atT],hold>0?[hold]:[]));
  const f=t=>t<=hold?m.start:(t<atT?[0,1,2].map(i=>m.start[i]+(m.end[i]-m.start[i])*Math.min(1,(t-hold)/(atT-hold))):m.end);
  return times.map(t=>{ const c=f(t); return [rnd(t,5),rnd(c[0],5),rnd(c[1],5),rnd(c[2],5),rnd(at(alpha,t,3,1),5)]; }); }

// rules -> rules with the export's shift keys; the same array when nothing applies
function apply(rules,P){ if(!isArr(rules)) return rules; P=P||{};
  let out=rules, changed=false;
  const swap=(r,next)=>{ if(!changed){ out=rules.slice(); changed=true; } const i=out.indexOf(r); if(i>=0) out[i]=next; return next; };
  // 1. headshot.apply_morphs (smoke, sparks cone)
  ['sparks','smoke'].forEach(eff=>{ const m=morphOf(P,eff); if(!m) return;
    out.filter(r=>r&&MORPH_LAYERS[eff].indexOf(r.id)>=0).forEach(r=>{ const lo=rows(r,MIN); if(!lo) return;
      const keys=fadeRows(m,lo), kfp={[MIN]:keys,[MAX]:keys.map(k=>k.slice())};
      if(m.v2&&eff==='sparks') kfp[EMIS]=SPARK_EMISSIVE_V2.map(k=>k.slice());
      swap(r,Object.assign(withKeys(r,kfp,{RGBAMaxEnable:0}),{colourShift:'morph'+(m.v2?' v2':'')})); }); });
  // 2. headshot.apply_copies -> headshot_parity.apply (cycle / blink) on each card's copies, in copy order
  ['marbles','confetti'].forEach(t=>{ if(!on(P['hs-'+t])) return; const s=cardShift(P,t); if(!s) return;
    const list=cardRules(out,t); if(!list.length) return;
    const keyed=s.dark?blinkDark(list):cycle(list,s.cycle,s.blink); if(!keyed) return;
    keyed.forEach((kfp,r)=>swap(r,Object.assign(withKeys(r,kfp),{colourShift:s.dark?'blink-dark':(s.cycle>0?'cycle '+s.cycle:'blink')}))); });
  // 3. shape_art.apply: spark colour keys / blink on sp_sparks
  const pal=sparkShift(P);
  if(pal&&pal.length) out.filter(r=>r&&r.id==='sp_sparks').forEach(r=>{ if(!rows(r,MIN)) return;
    swap(r,Object.assign(withKeys(r,{[MIN]:pal.map(k=>k.slice()),[MAX]:pal.map(k=>k.slice())}),{colourShift:'spark-keys'})); });
  return out; }
// The params apply() reads (preview-sim.js memoises the stage on them).
const READ=['hs-marbles','hs-confetti','hs-marbles-cycle','hs-marbles-blink','hs-marbles-blink-model','hs-confetti-cycle','hs-confetti-blink',
  'hs-confetti-blink-model','hs-spark-keys','hs-spark-blink','colour-sparks','hs-sparks-strobe','hs-sparks-strobe-b','hs-smoke-morph',
  'hs-smoke-morph-start','hs-smoke-morph-end','hs-smoke-morph-hold','hs-morph-model','hs-sparks-morph','hs-cone','hs-sparks-morph-start',
  'hs-sparks-morph-end','hs-sparks-morph-hold','hs-spark-morph-model'];
root.MMColourShift={apply,READ,cycleRows,cycleSequence,paletteRows,fadeRows,blinkDark,cycle,BLINK_RGB};
})(typeof window!=='undefined'?window:globalThis);
