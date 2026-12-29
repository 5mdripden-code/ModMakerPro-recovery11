/* 1.8.2 animated Colour Mode in the preview sim: the mirror of modmaker/color_modes.py (same maths, same keys).
   hs-<card>-cmode = solid | pulse | cycle | shift | strobe on Sparks, Smoke, Flash, Glitter, Marbles and Confetti.
   The export rewrites ptxu_Colour:m_rgbaMinKFP / m_rgbaMaxKFP of the card's own particle rules, last of the headshot
   edits; this file does the same to the finished rules (JS mirror, host or real-fx), last in preview-sim.js's finish
   stage. Each property starts on its own first colour and keeps its own alpha curve; at most 16 keys (the mode slows
   down a step when the alpha keys leave no room); a hard switch is two keys 0.001 of life apart. Running it on rules
   that already carry these keys (the host's preview rules ran color_modes.apply) gives the same keys back.
   Every card on Solid returns the rules object itself (nothing copied or changed).
   Public: window.MMColourModes = {paint, apply, plan, spec, stops, ruleRows, alphaTimes, colourAt, READ, sig, ...}. */
(function(root){
'use strict';
const CARDS=['sparks','smoke','flash','glitter','marbles','confetti'];
const MODES=['solid','pulse','cycle','shift','strobe'];
const SPEEDS=['slow','normal','fast'];
const RULES={sparks:['sp_sparks'],smoke:['sp_smoke','sp_smoke_big'],flash:['sp_flash'],glitter:['sp_glitter'],
  marbles:['sp_marbles','sp_marbles_c2','sp_marbles_c3'],confetti:['sp_confetti_w','sp_confetti_g','sp_confetti_r','sp_confetti_y','sp_confetti_b']};
const sets=(rules,id)=>[...new Set(rules.map(r=>String(r&&r.id||'')).filter(x=>x.replace(/_back\d*$/,'')===id))];   // with a motion's later sets (flight.every_set)
const MIN='ptxu_Colour:m_rgbaMinKFP', MAX='ptxu_Colour:m_rgbaMaxKFP', PROPS=[MIN,MAX], LIFE='ptxEmitterRule:m_particleLifeKFP';
const MAX_KEYS=16, STEP_EPS=0.001, LINE_TOL=1e-5, DP=6;          // = color_modes.MAX_KEYS / STEP_EPS / LINE_TOL / DP
const PULSES={slow:1,normal:2,fast:3}, HUE_STEPS={slow:6,normal:9,fast:12}, STROBE_WANT={slow:4,normal:6,fast:8};
const STROBE_MAX=8, STROBE_LEAST=2, STROBE_MAX_RATE=3, GREY_SAT=0.2, DEFAULT_B='#FFFFFF';
const key=(card,part)=>'hs-'+card+'-cmode'+(part?'-'+part:'');
const READ=[].concat(...CARDS.map(c=>[key(c),key(c,'b'),key(c,'c'),key(c,'speed')]));
const isArr=Array.isArray;
const rnd=v=>{ const k=1e6; return Math.round(+v*k)/k; };
function hex(v){ const s=String(v==null?'':v).trim(); return /^#[0-9A-Fa-f]{6}$/.test(s)?s.toUpperCase():''; }
function hexRgb(h){ h=h.replace('#',''); return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255); }
function spec(P,card){
  P=P||{}; const mode=String(P[key(card)]||'solid').trim().toLowerCase();
  if(MODES.indexOf(mode)<0||mode==='solid') return null;
  let speed=String(P[key(card,'speed')]||'normal').trim().toLowerCase(); if(SPEEDS.indexOf(speed)<0) speed='normal';
  const out={mode, b:hex(P[key(card,'b')])||DEFAULT_B, speed};
  const third=hex(P[key(card,'c')]); if(mode==='shift'&&third) out.c=third;
  return out; }
function plan(P){ const out={}; CARDS.forEach(c=>{ const s=spec(P,c); if(s) out[c]=s; }); return Object.keys(out).length?out:null; }
// colorsys.hsv_to_rgb (s = v = 1) and colorsys.rgb_to_hsv, as Python computes them
function vivid(h){ h=((h%1)+1)%1; let i=Math.trunc(h*6.0); const f=(h*6.0)-i, p=0, q=1-f, t=f; i=i%6;
  return [[1,t,p],[q,1,p],[p,1,t],[p,q,1],[t,p,1],[1,p,q]][i]; }
function hsv(r,g,b){ const mx=Math.max(r,g,b), mn=Math.min(r,g,b), rc0=mx-mn, v=mx; if(mn===mx) return [0,0,v];
  const s=rc0/mx, rc=(mx-r)/rc0, gc=(mx-g)/rc0, bc=(mx-b)/rc0; let h;
  if(r===mx) h=bc-gc; else if(g===mx) h=2.0+rc-bc; else h=4.0+gc-rc;
  h=h/6.0; h=((h%1)+1)%1; return [h,s,v]; }
function startHue(a){ const c=a.slice(0,3).map(x=>Math.min(1,Math.max(0,+x))); const [h,s]=hsv(c[0],c[1],c[2]); return s<GREY_SAT?0:h; }
function strobeSwitches(life){ if(life==null||!isFinite(life)||life<=0) return STROBE_LEAST;
  return Math.max(STROBE_LEAST, Math.min(STROBE_MAX, Math.floor(life*STROBE_MAX_RATE+1e-9))); }
function stops(sp,a,level,life){
  a=a.slice(0,3).map(Number); const b=hexRgb(sp.b), speed=SPEEDS[level];
  if(sp.mode==='pulse'){ const n=2*PULSES[speed]; return Array.from({length:n+1},(_,k)=>[k/n, k%2===0?a.slice():b.slice()]); }
  if(sp.mode==='cycle'){ const n=HUE_STEPS[speed], h0=startHue(a); return Array.from({length:n+1},(_,k)=>[k/n, k===0?a.slice():vivid(h0+k/6.0)]); }
  if(sp.mode==='shift') return sp.c?[[0,a.slice()],[0.5,b],[1,hexRgb(sp.c)]]:[[0,a.slice()],[1,b]];
  if(sp.mode==='strobe'){ const n=Math.max(STROBE_LEAST, Math.min(STROBE_WANT[speed], strobeSwitches(life))), cols=[a.slice(),b];
    const out=[[0,cols[0]]]; for(let k=1;k<n;k++){ out.push([k/n, cols[(k-1)%2]]); out.push([k/n+STEP_EPS, cols[k%2]]); }
    out.push([1,cols[(n-1)%2]]); return out; }
  throw new Error('colour mode '+sp.mode); }
const mix=(a,b,f)=>[0,1,2].map(i=>a[i]+(b[i]-a[i])*f);
function colourAt(st,t){ if(t<=st[0][0]) return st[0][1].slice();
  for(let j=1;j<st.length;j++){ const [t0,c0]=st[j-1], [t1,c1]=st[j]; if(t<=t1) return mix(c0,c1,t1<=t0?0:(t-t0)/(t1-t0)); }
  return st[st.length-1][1].slice(); }
// rows here are [t, r, g, b, a] (the sim's key shape)
function alphaAt(rows,t){ if(!rows.length) return 1; if(t<=rows[0][0]) return +rows[0][4];
  for(let j=1;j<rows.length;j++){ const a=rows[j-1], b=rows[j]; if(t<=b[0]){ const f=b[0]<=a[0]?0:(t-a[0])/(b[0]-a[0]); return +a[4]+(+b[4]-a[4])*f; } }
  return +rows[rows.length-1][4]; }
function uniq(ts){ const m=new Map(); ts.forEach(t=>m.set(t,t)); return [...m.values()].sort((x,y)=>x-y); }
function alphaTimes(rows){
  const pts=rows.map(k=>[rnd(k[0]),+k[4]]).sort((x,y)=>x[0]-y[0]||x[1]-y[1]);
  if(pts.length<=2) return uniq(pts.map(p=>p[0]));
  const keep=[pts[0]];
  for(let i=1;i<pts.length-1;i++){ const [t0,a0]=keep[keep.length-1], [t1,a1]=pts[i], [t2,a2]=pts[i+1];
    const line=t2<=t0?a0:a0+(a2-a0)*(t1-t0)/(t2-t0);
    if(Math.abs(a1-line)>LINE_TOL||t1===t0||t1===t2) keep.push(pts[i]); }
  keep.push(pts[pts.length-1]);
  return uniq(keep.map(p=>p[0])); }
const timesOf=(st,al)=>uniq(st.map(s=>rnd(s[0])).concat(al));
function ruleRows(sp,props,life){
  const have={}; PROPS.forEach(p=>{ const r=props[p]; if(isArr(r)&&r.length) have[p]=r.slice().sort((x,y)=>x[0]-y[0]); });
  const ps=Object.keys(have); if(!ps.length) return {rows:null,level:-1};
  const al={}; ps.forEach(p=>{ al[p]=alphaTimes(have[p]); });
  let level=sp.mode!=='shift'?SPEEDS.indexOf(sp.speed||'normal'):0;
  for(;level>=0;level--){
    const built={}; ps.forEach(p=>{ built[p]=stops(sp,have[p][0].slice(1,4),level,life).map(s=>[rnd(s[0]),s[1]]); });   // stop times on the written grid
    if(ps.every(p=>timesOf(built[p],al[p]).length<=MAX_KEYS)){
      const out={}; ps.forEach(p=>{ out[p]=timesOf(built[p],al[p]).map(t=>{ const c=colourAt(built[p],t); return [t,rnd(c[0]),rnd(c[1]),rnd(c[2]),rnd(alphaAt(have[p],t))]; }); });
      return {rows:out,level}; } }
  return {rows:null,level:-1}; }
function shortestLife(rows){ const v=[]; (rows||[]).forEach(k=>[k[1],k[2]].forEach(x=>{ x=+x; if(isFinite(x)&&x>0) v.push(x); })); return v.length?Math.min(...v):null; }
// rules -> rules with the export's Colour Mode keys; the same array when nothing applies
function apply(rules,P){
  if(!isArr(rules)) return rules; const pl=plan(P); if(!pl) return rules;
  let out=rules, changed=false;
  CARDS.forEach(card=>{ const sp=pl[card]; if(!sp) return;
    RULES[card].flatMap(id=>sets(rules,id)).forEach(id=>{ const i=out.findIndex(r=>r&&r.id===id&&r.particle&&r.particle.kfp); if(i<0) return; const r=out[i];
      const life=sp.mode==='strobe'?shortestLife(r.emitter&&r.emitter.kfp&&r.emitter.kfp[LIFE]):null;
      const got=ruleRows(sp,r.particle.kfp,life); if(!got.rows) return;
      if(!changed){ out=rules.slice(); changed=true; if(isArr(rules.hostSteps)) out.hostSteps=rules.hostSteps; }
      out[i]=Object.assign({},r,{particle:Object.assign({},r.particle,{kfp:Object.assign({},r.particle.kfp,got.rows)}),colourMode:sp.mode+' '+SPEEDS[got.level]}); }); });
  return out; }
function paint(P,res){
  if(!res||!isArr(res.rules)) return res;
  const rules=apply(res.rules,P);
  return rules===res.rules?res:Object.assign({},res,{rules}); }
function sig(P){ P=P||{}; return READ.map(k=>String(P[k]==null?'':P[k])).join('|'); }
root.MMColourModes={paint,apply,plan,spec,stops,ruleRows,alphaTimes,colourAt,alphaAt,strobeSwitches,vivid,startHue,
  READ,sig,CARDS,MODES,SPEEDS,RULES,MAX_KEYS,STEP_EPS,key};
})(typeof window!=='undefined'?window:globalThis);
