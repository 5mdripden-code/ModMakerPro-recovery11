/* Brief flash, short smoke, rise, shrink, colour keys, blink, and a name-tag grow-in.
   Starburst and shaded sphere drawings show only when the host says art is on (getShapeArt).
   Defaults match the pack from before these controls. No extra emitter. */
'use strict';
(function(){
const M=window.MM; if(!M||window.MM_BUILDER_ON===false) return;
let api=null, data={art:false,thumbs:{}};
const P=()=>M.S.params||{};
const on=k=>P()[k]===true;
function seg(key,label,choices){
  const cur=String(P()[key]==null?choices[0][0]:P()[key]);
  return `<div class="bfx-row"><span class="bfx-lab">${label}</span><span class="bfx-seg" role="radiogroup" aria-label="${label}">${choices.map(([v,l])=>`<button type="button" role="radio" aria-checked="${cur===v}" class="${cur===v?'on':''}" data-sa="${key}" data-sa-val="${v}">${l}</button>`).join('')}</span></div>`; }
function tog(key,label){
  const o=on(key);
  return `<div class="bfx-row"><span class="bfx-lab">${label}</span><span class="bfx-seg" role="group" aria-label="${label}"><button type="button" aria-pressed="${o}" class="${o?'on':''}" data-sa="${key}" data-sa-val="${o?'0':'1'}">${o?'On':'Off'}</button></span></div>`; }
function html(t){
  if(!api) return '';
  let h='';
  if(t==='flash') h+=`<div class="bfx-sec" data-sa-of="flash"><div class="bfx-st">Flash timing</div>${tog('hs-flash-brief','Brief flash')}<div class="bfx-cap">A short small flash that fades out. Off keeps the usual flash.</div></div>`;
  if(t==='smoke') h+=`<div class="bfx-sec" data-sa-of="smoke"><div class="bfx-st">Smoke motion</div>${tog('hs-smoke-brief','Brief puff')}${api.rng('hs-smoke-rise',t,'Rise')}${tog('hs-smoke-shrink','Shrink away')}<div class="bfx-cap">Off, and rise at 0, leaves the smoke as it is.</div></div>`;
  if(t==='sparks'){
    h+=`<div class="bfx-sec" data-sa-of="sparks"><div class="bfx-st">Colour over life</div>${api.rng('hs-spark-keys',t,'Colour keys')}${tog('hs-spark-blink','Blink')}<div class="bfx-cap">0 keys keeps the spark colour. 2 or more spreads it toward white, twice over the life. Blink adds a near-black step.</div>`;
    if(data.art) h+=`${seg('hs-spark-shape','Shape',[['streak','Streak'],['star','Starburst']])}<div class="bfx-cap">Starburst uses our own drawing. Streak is the usual spark.</div>`;
    h+='</div>'; }
  if(t==='marbles'&&data.art) h+=`<div class="bfx-sec" data-sa-of="marbles"><div class="bfx-st">Marble drawing</div>${seg('hs-marbles-shape','Drawing',[['sheet','Patterned'],['sphere','Shaded sphere']])}<div class="bfx-cap">Shaded sphere is our own drawing of a lit ball. Patterned is the usual marble.</div></div>`;
  return h; }
function atSize(rows, t){
  const v=i=>+rows[0][i]||0;
  if(t<=+rows[0][0]) return [v(1), v(2), v(3), v(4)];
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1], b=rows[i];
    if(t<=+b[0]){
      const span=+b[0]-+a[0], f=span>1e-9?(t-+a[0])/span:0;
      return [+a[1]+(+b[1]-+a[1])*f, +a[2]+(+b[2]-+a[2])*f, +a[3]+(+b[3]-+a[3])*f, +a[4]+(+b[4]-+a[4])*f]; }
  }
  const last=rows[rows.length-1];
  return [+last[1]||0, +last[2]||0, +last[3]||0, +last[4]||0]; }
function grownIn(rows){
  if(!rows||!rows.length||Math.abs(+rows[0][0])>1e-4) return false;
  if(Math.abs(+rows[0][1]||0)>1e-4) return false;
  for(let i=0;i<rows.length;i++){ if(Math.abs(+rows[i][0]-0.28)<=1e-3&&Math.abs(+rows[i][1]||0)>1e-6) return true; }
  return false; }
// Same rule as shape_art.grow_rows: 0 at birth, the existing width/height from 28% of life on.
function signRows(rows){
  if(grownIn(rows)) return rows.map(r=>r.slice());
  const times=[];
  [0, 0.28].concat(rows.map(r=>+r[0])).map(t=>Math.max(0, Math.min(1, t))).sort((a,b)=>a-b).forEach(t=>{
    if(!times.length||t-times[times.length-1]>1e-4) times.push(t); });
  return times.map(t=>{
    const v=atSize(rows, t), s=t<=0?0:(t>=0.28-1e-9?1:t/0.28);
    return [t, v[0]*s, v[1]*s, v[2], v[3]]; }); }
function swellStart(full){ return Math.max(0.02, Math.abs(+full||0)*0.15); }
function alreadySwell(rows){
  if(!rows||rows.length<2) return false;
  const a=rows[0], b=rows[rows.length-1];
  if(Math.abs(+a[0])>1e-4||Math.abs(+b[0]-1)>1e-3) return false;
  const endX=Math.abs(+b[1]||0), endY=Math.abs(+b[2]||endX);
  if(!(endX>1e-6)) return false;
  return Math.abs(Math.abs(+a[1]||0)-swellStart(endX))<1e-3&&Math.abs(Math.abs(+a[2]||endX)-swellStart(endY))<1e-3; }
// 1.8.8 "Size over time" and the on/off extras: the page's copy of shape_art.SIZE_MOVES / MIXED / FADE_IN / FLICKER
// (tests/test_188_size_toggles.py runs both on the same keys).
const SIZE_MOVES={
  pop:[[0,.3,.3],[.08,1.6,1.6],[.2,.9,.9],[.3,1,1],[1,1,1]],
  pulse:[[0,.7,.7],[.17,1.45,1.45],[.33,.7,.7],[.5,1.45,1.45],[.67,.7,.7],[.83,1.45,1.45],[1,.7,.7]],
  bloom:[[0,.15,.15],[.45,1.25,1.25],[1,.1,.1]],
  flip:[[0,1,1],[.17,.08,1],[.33,1,1],[.5,.08,1],[.67,1,1],[.83,.08,1],[1,1,1]],
  stretch:[[0,1,1],[1,.8,2.6]]};
const MIXED=[0.4,1.4], FADE_IN=[[0,0],[.25,1],[1,1]], MAX_COLOUR_KEYS=16, MAX_SIZE_KEYS=12;
const FLICKER=[[0,1],[.15,.05],[.28,1],[.4,.05],[.53,1],[.65,.05],[.78,1],[1,1]];
function sizeRows(rows, kind, strength, largest){
  if(!Array.isArray(rows)||!rows.length) return rows;
  // Smoke is born at about a third of its size, so its biggest key is the full size. The others are born at theirs.
  const base=largest?rows.reduce((m,r)=>Math.abs(+r[1]||0)>Math.abs(+m[1]||0)?r:m, rows[0]):rows[0];
  const x=Math.abs(+base[1]||0), y=Math.abs(+base[2]||x), z=base[3], w=base[4];
  const k=Math.max(0,Math.min(1,(strength==null?100:+strength)/100)), near=(full,far)=>full+(far-full)*k;
  const move=SIZE_MOVES[kind];
  if(move){                                        // on top of the piece's own size, so Pop settles at the usual size
    const at=move.map(m=>m[0]); let times=Array.from(new Set(at.concat(rows.map(r=>+r[0]).filter(t=>t>=0&&t<=1)))).sort((a,b)=>a-b);
    if(times.length>MAX_SIZE_KEYS) times=at;
    const by=(i,t)=>1+(curveAt(move.map(m=>[m[0],m[i]]),t)-1)*k;
    const own=rows.map(r=>[+r[0],+r[1]||0,r[2]==null?+r[1]||0:+r[2],+r[3]||0,+r[4]||0]);
    return times.map(t=>{ const v=atSize(own,t); return [t,v[0]*by(1,t),v[1]*by(2,t),v[2],v[3]]; }); }
  const gone=n=>Math.min(n, Math.max(0.05,n*0.02));
  if(kind==='shrink') return [[0,x,y,z,w],[1,near(x,gone(x)),near(y,gone(y)),z,w]];
  if(kind==='grow'){
    if(alreadySwell(rows)) return rows.map(r=>r.slice());
    return [[0,near(x,swellStart(x)),near(y,swellStart(y)),z,w],[1,x,y,z,w]]; }
  if(kind==='sign') return signRows(rows);
  return rows; }
function strengthOf(P, card){ const n=+(P||{})['hs-'+card+'-size-strength']; return isFinite(n)&&n>0?Math.max(10,Math.min(100,Math.round(n))):100; }
function curveAt(points, t){
  for(let i=1;i<points.length;i++){ const a=points[i-1], b=points[i];
    if(t<=b[0]) return a[1]+(b[1]-a[1])*(b[0]>a[0]?(t-a[0])/(b[0]-a[0]):1); }
  return points[points.length-1][1]; }
function alphaRows(rows, shape){
  if(!Array.isArray(rows)||!rows.length) return rows;
  const uniq=l=>Array.from(new Set(l)).sort((a,b)=>a-b), own=uniq([0,1].concat(rows.map(r=>+r[0]).filter(t=>t>=0&&t<=1)));
  let times=uniq(own.concat(shape.map(p=>p[0])));
  if(times.length>MAX_COLOUR_KEYS) times=own;
  const full=rows.map(r=>[+r[0],+r[1]||0,+r[2]||0,+r[3]||0,r[4]==null?1:+r[4]]);
  return times.map(t=>{ const v=atSize(full, t); return [t,v[0],v[1],v[2],v[3]*curveAt(shape,t)]; }); }
function morphOf(P, card){
  const name=String((P||{})['hs-'+card+'-size-morph']||'none');
  if(name==='shrink'||name==='grow'||SIZE_MOVES[name]) return name;
  if(card==='smoke'&&(P||{})['hs-smoke-shrink']===true) return 'shrink';
  return 'none'; }
const MARBLE=/^sp_marbles(_c[23])?(_back\d*)?$/;   // with the 3-colour copies (headshot.MARBLE_COLOUR_COPIES) and a motion's later sets (flight.twin_name)
function cardOf(id){
  if(/^sp_confetti_/.test(String(id||''))) return 'confetti';
  if(MARBLE.test(String(id||''))) return 'marbles';
  return {sp_sparks:'sparks',sp_smoke:'smoke',sp_smoke_big:'smoke'}[id]||''; }
function sliderOf(P, key){ const n=+(P||{})[key]; return n>0?n:0; }
function fadeRows(rows, hold){
  // Same curve as shape_art._fade_rows. A cone colour key that starts at alpha 0
  // (fade-in, then a bright plateau) must not paint the rest of the life with 0.
  if(!Array.isArray(rows)||!rows.length||!(hold>0)) return rows;
  const alpha=q=>Number.isFinite(+q[4])?+q[4]:1;
  const vec=(q,a)=>[q[1],q[2],q[3],a];
  const visible=rows.reduce((m,q)=>Math.max(m, alpha(q)), 0);
  let rise=0;
  for(let i=0;i<rows.length;i++){ if(alpha(rows[i])>=visible-1e-4){ rise=+rows[i][0]; break; } }
  const timed=[];
  rows.forEach(q=>{ const t=+q[0]; if(t>hold+1e-6) return;
    if(t+1e-6<rise) timed.push([t].concat(vec(q, alpha(q))));
    else timed.push([t].concat(vec(q, visible))); });
  if(!timed.length) timed.push([0].concat(vec(rows[0], visible)));
  if(Math.abs(timed[timed.length-1][0]-hold)>1e-4){
    const a=hold+1e-6>=rise?visible:+timed[timed.length-1][4];
    timed.push([hold].concat(vec(timed[timed.length-1], a))); }
  const aFrom=+timed[timed.length-1][4];
  const span=1-hold;
  rows.forEach(q=>{ const t=+q[0]; if(t>hold+1e-6&&t<1-1e-6){ const k=span<=1e-9?0:(t-hold)/span; timed.push([t].concat(vec(q, aFrom*(1-k)))); } });
  timed.push([1].concat(vec(rows[rows.length-1], 0)));
  return timed; }
/* = shape_art.own_turn: '' no turn (or all 0), 'loose' each piece its own (min and max differ), 'same' every piece alike */
function ownTurn(r){ const p=r&&r.particle||{}, k=p.kfp||{}; if(!(p.beh&&p.beh.Rotation)) return '';
  const j=n=>JSON.stringify((k['ptxu_Rotation:m_'+n+'KFP']||[]).map(v=>v.slice(1,4)));
  if(j('initialAngleMin')!==j('initialAngleMax')||j('angleMin')!==j('angleMax')) return 'loose';
  return ['initialAngleMin','initialAngleMax','angleMin','angleMax'].some(n=>(k['ptxu_Rotation:m_'+n+'KFP']||[]).some(v=>v.slice(1,4).some(x=>+x)))?'same':''; }
/* natural movement is on unless the host says its developer switch is off (webbridge getPluginInfo naturalMotion false: marble-3d.js
   keeps it in window.MMNatural). There is no customer option. */
function naturalOn(){ return !(typeof window!=='undefined'&&window&&window.MMNatural===false); }
/* = natural_motion.both_ways: a rate every piece had alike, as [min, max] = -1.3 and +1.3 times it (sign kept), capped at 845.5814 */
function bothWays(v){ const most=Math.min(845.5814,Math.abs(+v||0)*1.3), s=(+v||0)>=0?most:-most, r=x=>Math.round(x*1e4)/1e4+0; return [r(-s),r(s)]; }
function ownRates(r){ const k=(r&&r.particle&&r.particle.kfp)||{}; return ['angleMin','angleMax'].some(n=>(k['ptxu_Rotation:m_'+n+'KFP']||[]).some(v=>v.slice(1,4).some(x=>Math.abs(+x)>1e-9))); }
function curves(P,res){
  if(!res||!Array.isArray(res.rules)) return res;
  // Morph Grow is applied here for the JS mirror. The name tag is not: rewriting its size
  // keys (0 at birth, a new key at 28% of life) is the grid the shipped exe exported with
  // KeyframeTime y of 0, and the game steps that. Shrink, align, spin and fade still apply.
  const H=window.MMHostSteps;
  const morphOwns=!H||H.pageOwns(res,'morph');
  const rules=res.rules.map(r=>{
    if(!r||!r.particle) return r;
    const card=cardOf(r.id);
    let kind=null, align=null;
    if(r.id==='sp_sign') kind=null;
    else if(card){ const morph=morphOf(P, card); kind=morph==='none'||(morph!=='shrink'&&!morphOwns)?null:morph; }
    const on=k=>!!card&&(P||{})['hs-'+card+'-'+k]===true;
    const mixed=morphOwns&&on('mixed'), appear=morphOwns&&on('fade-in'), flicker=morphOwns&&on('flicker');
    // shape_art.apply writes the Starburst after the align edit, and _point_texture(square) sets AlignmentMode 0:
    // a star is always flat. Setting 1 here drew it as a velocity streak (a stretched star) that the game never shows.
    if(r.id==='sp_sparks') align=r.texture&&r.texture.key==='shape:star'?0:String((P||{})['hs-sparks-align']||'streak')==='flat'?0:1;
    else if(r.id==='sp_smoke'||r.id==='sp_smoke_big') align=String((P||{})['hs-smoke-align']||'flat')==='streak'?1:0;
    else if((card==='marbles'||card==='confetti')&&String((P||{})['hs-'+card+'-align']||'flat')==='streak') align=1;
    const spin=card?sliderOf(P,'hs-'+card+'-spin'):0;
    // A second Fade out over keys the host already gave a flicker or a fade-in would paint them out again.
    const fade=card&&(morphOwns||!(on('fade-in')||on('flicker')))?sliderOf(P,'hs-'+card+'-fade'):0;
    const nat=naturalOn();     // the host's developer switch off (tests only): the 1.9.2 preview
    const turned=nat?ownTurn(r):'';   // = shape_art.own_turn: a rule whose pieces already turn each their own way keeps its turn
    const drift=nat&&!spin&&(card==='marbles'||card==='confetti')&&(P||{})['hs-'+card]===true&&turned!=='loose';   // = shape_art.drifting (natural movement, Spin at 0)
    if(!kind&&align==null&&!spin&&!drift&&!fade&&!mixed&&!appear&&!flicker) return r;
    const particle=Object.assign({}, r.particle);
    const kfp=Object.assign({}, particle.kfp||{});
    if(kind){
      ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'].forEach(n=>{ if(kfp[n]) kfp[n]=sizeRows(kfp[n], kind, strengthOf(P, card), card==='smoke'); }); }
    if(mixed) ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'].forEach((n,i)=>{
      if(kfp[n]) kfp[n]=kfp[n].map(q=>[q[0],q[1]*MIXED[i],q[2]*MIXED[i],q[3],q[4]]); });
    if(fade){
      const hold=Math.max(0.05, Math.min(0.85, fade/100));
      ['ptxu_Colour:m_rgbaMinKFP','ptxu_Colour:m_rgbaMaxKFP'].forEach(n=>{ if(kfp[n]) kfp[n]=fadeRows(kfp[n], hold); }); }
    [[appear,FADE_IN],[flicker,FLICKER]].forEach(([yes,shape])=>{ if(yes) ['ptxu_Colour:m_rgbaMinKFP','ptxu_Colour:m_rgbaMaxKFP'].forEach(n=>{
      if(kfp[n]) kfp[n]=alphaRows(kfp[n], shape); }); });
    if(spin&&!nat){
      // 1.9.2 (natural movement switched off on the host): the +-14% band, one way. Same cap as shape_art.PROVEN_SPIN_DPS.
      const rate=Math.min(spin, 845.5814/1.14);
      const beh=Object.assign({}, particle.beh);
      beh.Rotation=Object.assign({}, beh.Rotation||{}, {AccumulateAngle:1, InitRotationMode:0, UpdateRotationMode:0});
      particle.beh=beh;
      kfp['ptxu_Rotation:m_initialAngleMinKFP']=[[0,-180,0,0,0]];
      kfp['ptxu_Rotation:m_initialAngleMaxKFP']=[[0,180,0,0,0]];
      kfp['ptxu_Rotation:m_angleMinKFP']=[[0, rate*0.86,0,0,0]];
      kfp['ptxu_Rotation:m_angleMaxKFP']=[[0, rate*1.14,0,0,0]]; }
    else if(spin||drift){
      // natural movement (modmaker/natural_motion.py): any start angle; the Spin both ways up to 1.3 x the slider (capped at 845.5814 deg/s),
      // or with Spin at 0 a slow drift of 40 deg/s either way. The pack has the same min and max, so no SpinBothWays here.
      const most=spin?Math.min(845.5814, Math.min(spin, 845.5814/1.14)*1.3):40;
      const beh=Object.assign({}, particle.beh);
      beh.Rotation=Object.assign({}, beh.Rotation||{}, {AccumulateAngle:1, InitRotationMode:0, UpdateRotationMode:0, SpinBothWays:0});
      particle.beh=beh;
      kfp['ptxu_Rotation:m_initialAngleMinKFP']=[[0,-180,0,0,0]];
      kfp['ptxu_Rotation:m_initialAngleMaxKFP']=[[0,180,0,0,0]];
      if(!spin&&turned==='same'&&ownRates(r)){
        // = shape_art.loosen_turn: every piece turned alike; now each takes that curve x -1.3 to +1.3 (its own speed and way), key by key
        ['angleMin','angleMax'].forEach((n,side)=>{ kfp['ptxu_Rotation:m_'+n+'KFP']=(kfp['ptxu_Rotation:m_'+n+'KFP']||[]).map(k=>[k[0],...k.slice(1,4).map(v=>bothWays(v)[side]),...k.slice(4)]); }); }
      else { kfp['ptxu_Rotation:m_angleMinKFP']=[[0,-most,0,0,0]];
        kfp['ptxu_Rotation:m_angleMaxKFP']=[[0,most,0,0,0]]; } }
    particle.kfp=kfp;
    if(align!=null){
      const beh=Object.assign({}, particle.beh);
      beh.Sprite=Object.assign({}, beh.Sprite||{}, {AlignmentMode:align});
      particle.beh=beh; }
    let tune=r.tune;
    const streak=align===1||(particle.beh&&particle.beh.Sprite&&particle.beh.Sprite.AlignmentMode===1);
    if(streak&&r.id!=='sp_sparks'&&tune&&tune.class==='streak'){ tune=Object.assign({}, tune, {exposure:1}); delete tune.visibleS; }
    return Object.assign({}, r, {particle, tune, sparkSpin: !!spin || !!r.sparkSpin}); });
  return Object.assign({}, res, {rules}); }
function square(kfp){
  if(!kfp) return kfp;
  const out={};
  Object.keys(kfp).forEach(n=>{ out[n]=kfp[n]; });
  ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'].forEach(n=>{
    if(!Array.isArray(out[n])) return;
    out[n]=out[n].map(row=>{ const x=Math.abs(+row[1]||0), y=Math.abs(+row[2]||x), side=Math.min(x,y)||x;
      return [row[0], side, side, row[3], row[4]]; }); });
  return out; }
function paint(P,res){
  if(!data.art||!res||!Array.isArray(res.rules)) return res;
  const star=String(P&&P['hs-spark-shape']||'')==='star', sphere=String(P&&P['hs-marbles-shape']||'')==='sphere';
  if(!star&&!sphere) return res;
  const H=window.MMHostSteps;
  if(H&&H.hostListed(res,'shape-art')&&res.rules.some(r=>r&&r.texture&&(r.texture.key==='shape:star'||r.texture.key==='shape:sphere'))) return res;
  const thumbs=data.thumbs||{};
  const rules=res.rules.map(r=>{
    if(!r) return r;
    if(star&&r.id==='sp_sparks'&&thumbs.star){
      const particle=r.particle?Object.assign({},r.particle,{kfp:square(r.particle.kfp)}):r.particle;
      const beh=particle&&particle.beh?Object.assign({},particle.beh):null;
      if(beh){ beh.Sprite=Object.assign({},beh.Sprite||{},{AlignmentMode:0}); particle.beh=beh; }
      return Object.assign({},r,{particle,texture:{name:'starburst',key:'shape:star',src:thumbs.star,grid:{cols:1,rows:1}}}); }
    if(sphere&&MARBLE.test(String(r.id||''))&&thumbs.sphere){
      return Object.assign({},r,{texture:{name:'shaded-sphere',key:'shape:sphere',src:thumbs.sphere,grid:{cols:1,rows:1}}}); }
    return r; });
  return Object.assign({},res,{rules}); }
async function onClick(e){
  const b=e.target.closest&&e.target.closest('[data-sa]'); if(!b||!b.closest('#bfx')||document.body.classList.contains('bfx-busy')) return;
  e.preventDefault(); e.stopPropagation();
  const key=b.dataset.sa, val=b.dataset.saVal;
  const next=(val==='0'||val==='1')?(val==='1'):val;
  if(api&&api.writeKey) await api.writeKey(key,next);
}
async function init(a){ api=a;
  try{ const r=M.bridge&&typeof M.bridge.getShapeArt==='function'?await M.bridge.getShapeArt():null;
    if(r&&r.ok) data=r; }catch(err){ data={art:false,thumbs:{}}; }
  document.addEventListener('click',onClick,true);
  return true; }
window.MMShapeArt={init,html,paint,curves,get art(){ return !!data.art; }};
})();
