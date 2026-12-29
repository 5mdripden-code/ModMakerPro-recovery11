/* Blood FX quick wins in the page's preview sim: the mirror of modmaker/bfx_quickwins.py apply() and its pictures.
   Runs over finished rules (JS mirror, host or real-fx), last in the finish stage (preview-sim.js).
   - Host rules that already carry the headshot edit (hostSteps lists "headshot": headshot.edit_doc ran
     bfx_quickwins.apply in the preview worker) are not scaled again; host rules that ran the motion step already
     carry the Lightning lifetime (host_motion.apply).
   - Pictures (Secondary Flash Your PNG, the 2nd / 3rd Marbles / Confetti PNG) are drawn from the page's own copy,
     as texture-library.js draws Your PNG: the preview workers only rename the texture. Picture i of the export is the
     i-th shipped slot (MMQuickWins.slots), so a removed or repeated slot draws what the export ships. Slot 1 is drawn
     here only when texture-library.js has no picture for it (a reopened project: the pictures are read back from the
     host, MMQuickWins.restore; claude/181-confetti-nametags).
   1.8.2 size / opacity (claude/182-size-opacity): Flash Size, Sparks / Glitter / Confetti-Marbles-Firework opacity and the
   Extra Sprite size, the mirror of bfx_quickwins.plan / _opacity / _picture_size and gpu_fit.fit_flash + scale_flash.
   The page's own JS rules are not fitted by anyone else, so their sp_flash is fitted here the way gpu_fit fits the
   export (1.2 m, x Flash Size, top 1.4 m); host / real-fx rules already carry the worker's fit.
   Every control at its neutral value returns the rules object itself (nothing is copied or changed), JS rules with a
   flash aside (the fit).
   Public: window.MMQuickWinsSim = {paint, plan, READ, sig, fitFlash, opacityFactor}. */
'use strict';
(function(){
const NEUTRAL={'hs-glitter-life':100,'hs-flash-life':100,'hs-smoke-life':100,'hs-lightning-life':100,
  'hs-sparks-thickness':100,'hs-smoke-soft':0,'hs-smoke-spread':1,'hs-smoke-fall':0,
  'flash-size':100,'spark-opacity':100,'glitter-opacity':100,'fx-opacity':100,'extra-sprite-size':100};   // 1.8.2
const RANGE={'hs-glitter-life':[25,300],'hs-flash-life':[25,300],'hs-smoke-life':[25,300],'hs-lightning-life':[25,300],
  'hs-sparks-thickness':[25,300],'hs-smoke-soft':[0,100],'hs-smoke-spread':[0.5,3],'hs-smoke-fall':[0,5],
  'flash-size':[25,250],'spark-opacity':[10,100],'glitter-opacity':[10,100],'fx-opacity':[10,100],'extra-sprite-size':[25,250]};
// 1.8.2 = bfx_quickwins.OPACITY_KEYS / OPACITY_RULES (a name ending in "_" is a prefix) / PICTURE_RULES / floors
const OPACITY_KEYS={sparks:'spark-opacity',glitter:'glitter-opacity',fx:'fx-opacity'};
const OPACITY_RULES={sparks:['sp_sparks'],glitter:['sp_glitter'],fx:['ent_dst_gen_gobstop_gobstop','sp_marbles','sp_marbles_','sp_confetti_','sp_fw_']};
const PICTURE_RULES=['sp_picture'], PICTURE_PAGE='extra_sprite_';   // the page's own My-picture rules are extra_sprite_*
const ALPHA_FLOOR=0.16, BRIGHT_FLOOR=0.11;
const FLASH_FIT_M=1.2, FLASH_MAX_M=1.4;   // = gpu_fit.FLASH_FIT_M / FLASH_MAX_M
const SPRITE_CAP_M=3.5, OWN_FIT_M=3.49;   // = gpu_fit.SPRITE_CAP_M / OWN_FIT_M
const LIFE_RULES={glitter:['sp_glitter'],flash:['sp_flash'],smoke:['sp_smoke','sp_smoke_big']};
const SMOKE=['sp_smoke','sp_smoke_big'];
const LIGHTNING=['sp_impact','sp_bolt','sp_bolt_b','sp_cloud','sp_ln_impact','sp_bolt_s2','sp_bolt_s3'];   // = bfx_quickwins.LIGHTNING_RULES
const SOFT_ALPHA=0.4, SOFT_EMISSIVE=0.3;   // = bfx_quickwins.SOFT_ALPHA / SOFT_EMISSIVE
const TARGET_POS='ptxTargetDomain:m_positionKFP', FALL_TARGET=0.4;   // = bfx_quickwins.TARGET_POS_KFP / FALL_TARGET
const MARBLE_COPIES=['sp_marbles','sp_marbles_c2','sp_marbles_c3'];
const CONFETTI_LAYERS=['sp_confetti_w','sp_confetti_g','sp_confetti_r','sp_confetti_y','sp_confetti_b'];
const FLASH_PNG_TEX='ptfx_sp_lib_flashpng';
const READ=Object.keys(NEUTRAL).concat(['hs-cone','sparks-on','step-sparks','wizard-spark','motion-preset','hs-flash-texture','hs-flash-png',
  'hs-marbles-lib','hs-confetti-lib','hs-marbles-png','hs-marbles-png2','hs-marbles-png3','hs-confetti-png','hs-confetti-png2','hs-confetti-png3',
  'hs-marbles-colour-mode','hs-confetti-colour-mode','hs-marbles-align','hs-confetti-align']);
function val(P,k){ const r=RANGE[k], n=+(P||{})[k]; if((P||{})[k]==null||(P||{})[k]===''||!isFinite(n)) return NEUTRAL[k]; return Math.min(r[1],Math.max(r[0],n)); }
const off=(k,v)=>Math.abs(v-NEUTRAL[k])>1e-9;
/* The same plan as bfx_quickwins.plan (life factors, thickness, softness, spread, fall). */
function plan(P){
  P=P||{}; const out={}, life={};
  [['glitter','hs-glitter-life'],['flash','hs-flash-life'],['smoke','hs-smoke-life']].forEach(([fx,k])=>{ const v=val(P,k); if(off(k,v)) life[fx]=+(v/100).toFixed(4); });
  if(Object.keys(life).length) out.life=life;
  const th=val(P,'hs-sparks-thickness'); if(off('hs-sparks-thickness',th)&&P['hs-cone']!==true&&P['sparks-on']!==false&&P['step-sparks']!==false) out.sparksThickness=+(th/100).toFixed(4);
  const so=val(P,'hs-smoke-soft'); if(off('hs-smoke-soft',so)) out.smokeSoft=+(so/100).toFixed(4);
  const sp=val(P,'hs-smoke-spread'); if(off('hs-smoke-spread',sp)) out.smokeSpread=+sp.toFixed(4);
  const fa=val(P,'hs-smoke-fall'); if(off('hs-smoke-fall',fa)) out.smokeFall=+fa.toFixed(4);
  const fs=val(P,'flash-size'); if(off('flash-size',fs)) out.flashSize=+(fs/100).toFixed(4);
  const op={}; Object.keys(OPACITY_KEYS).forEach(c=>{ const k=OPACITY_KEYS[c], v=val(P,k); if(off(k,v)) op[c]=+(v/100).toFixed(4); });
  if(Object.keys(op).length) out.opacity=op;
  const ps=val(P,'extra-sprite-size'); if(off('extra-sprite-size',ps)) out.pictureSize=+(ps/100).toFixed(4);
  const ln=val(P,'hs-lightning-life'); if(off('hs-lightning-life',ln)) out.lightningLife=+(ln/100).toFixed(4);
  return out; }
/* ---------------------------------------------------------------- 1.8.2 size / opacity */
function matches(id,list){ id=String(id||''); return list.some(w=>id===w||(w.endsWith('_')&&id.indexOf(w)===0)); }
function cardOf(id){ for(const c of Object.keys(OPACITY_RULES)) if(matches(id,OPACITY_RULES[c])) return c; return ''; }
function additive(r){ const h=r&&r.particle&&r.particle.head; return !!h&&(+h.BlendSet===1); }
// = bfx_quickwins.opacity_factor: k, raised only as far as the pack check's alpha / brightness floor needs
function opacityFactor(r,k,add){
  if(!(k<1-1e-9)) return k;
  const rows=[].concat(rows_(r.particle,'ptxu_Colour:m_rgbaMinKFP')||[], rows_(r.particle,'ptxu_Colour:m_rgbaMaxKFP')||[]).filter(q=>q&&q.length>=5);
  if(!rows.length) return k;
  let level, floor;
  if(add){ const e=rows_(r.particle,'ptxu_Colour:m_emissiveIntensityKFP')||[]; let em=0; e.forEach(q=>{ em=Math.max(em,Math.abs(+q[1]||0),Math.abs(+q[2]||0)); });
    level=Math.max(...rows.map(q=>Math.max(q[1],q[2],q[3])*q[4]))*(em>0?em:1); floor=BRIGHT_FLOOR; }
  else { level=Math.max(...rows.map(q=>q[4])); floor=ALPHA_FLOOR; }
  if(!(level>0)||level*k>=floor) return k;
  return +Math.min(1,floor/level).toFixed(4); }
function rows_(o,name){ return o&&o.kfp&&Array.isArray(o.kfp[name])?o.kfp[name]:null; }
function applyOpacity(c,k){
  const add=additive(c), f=opacityFactor(c,k,add);
  ['ptxu_Colour:m_rgbaMinKFP','ptxu_Colour:m_rgbaMaxKFP'].forEach(n=>{ const q=rows(c.particle,n); if(q) q.forEach(x=>{ if(add){ x[1]*=f; x[2]*=f; x[3]*=f; } else x[4]*=f; }); });
  note(c,'opacity '+Math.round(k*100)+'% ('+(add?'brightness':'alpha')+' x'+f+')'); }
function scaleWhd(c,f){ ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'].forEach(n=>{ const q=rows(c.particle,n); if(q) q.forEach(x=>{ x[1]*=f; x[2]*=f; }); }); }
/* gpu_fit.measure on a page rule: the largest whd x / y key x the emitter's size scalar peak / 100 (event zoom 1) */
function flashEdge(r){ let whd=0; ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'].forEach(n=>{ (rows(r.particle,n)||[]).forEach(x=>{ whd=Math.max(whd,Math.abs(+x[1]||0),Math.abs(+x[2]||0)); }); });
  const sc=rows(r.emitter,'ptxEmitterRule:m_sizeScalarKFP'); let s=0; (sc||[]).forEach(x=>{ s=Math.max(s,Math.abs(+x[1]||0),Math.abs(+x[2]||0)); });
  return whd*(sc&&sc.length?s/100:1); }
/* The size the export gives this flash: gpu_fit.fit_flash (down to 1.2 m), then scale_flash (x Flash Size, top 1.4 m). */
function flashTarget(size,scale){
  let fit=size>FLASH_FIT_M+1e-9?FLASH_FIT_M:size;
  if(!(Math.abs(scale-1)>1e-9)) return fit;
  let want=fit*scale; if(scale>1) want=Math.min(want,Math.max(fit,FLASH_MAX_M));
  return want; }
/* The page's own JS rules: sp_flash sized like the export's (gpu_fit). Host / real-fx rules come fitted. */
function fitFlash(P,res){
  if(!res||res.source!=='js'||!Array.isArray(res.rules)) return res;
  const q=plan(P||{}), scale=q.flashSize||1;
  let hit=false;
  const out=res.rules.map(r=>{
    if(!r||r.id!=='sp_flash') return r;
    const size=flashEdge(r); if(!(size>0)) return r;
    const want=flashTarget(size,scale), k=want/size;
    if(Math.abs(k-1)<1e-6) return r;
    const c=copyRule(r); hit=true; scaleWhd(c,k); note(c,'flash fit '+size.toFixed(3)+' m -> '+want.toFixed(3)+' m'+(scale!==1?' (size x'+scale+')':''));
    return c; });
  if(!hit) return res;
  if(res.rules.hostSteps) out.hostSteps=res.rules.hostSteps;
  return Object.assign({},res,{rules:out}); }
/* = gpu_fit.fit_own (1.9.1), its largest sprite: Size over time and Mixed sizes multiply what the card's Size made (Smoke with Stretch: 5.6 m), and
   the export makes it as large as a pack may have it. Marbles are models. Host rules come fitted. */
function fitOwn(res){
  if(!res||res.source!=='js'||!Array.isArray(res.rules)) return res;
  let hit=false;
  const out=res.rules.map(r=>{
    const id=String(r&&r.id||''); if(id.indexOf('sp_')!==0||id==='sp_flash'||id.indexOf('sp_marbles')===0) return r;
    const size=flashEdge(r); if(!(size>SPRITE_CAP_M+1e-9)) return r;
    const c=copyRule(r); hit=true; scaleWhd(c,OWN_FIT_M/size); note(c,'size fit '+size.toFixed(3)+' m -> '+OWN_FIT_M+' m'); return c; });
  if(!hit) return res;
  if(res.rules.hostSteps) out.hostSteps=res.rules.hostSteps;
  return Object.assign({},res,{rules:out}); }
/* = gpu_fit.fit_smoke (1.8.6): Opacity x Softness x the texture look's Opacity never leaves smoke under the pack check's
   alpha. Host rules come lifted already, so this finds nothing to do there. */
function fitSmoke(res){
  if(!res||!Array.isArray(res.rules)) return res;
  const K=['ptxu_Colour:m_rgbaMinKFP','ptxu_Colour:m_rgbaMaxKFP']; let hit=false;
  const out=res.rules.map(r=>{
    if(!r||SMOKE.indexOf(r.id)<0) return r;
    let peak=0; K.forEach(n=>(rows(r.particle,n)||[]).forEach(x=>{ peak=Math.max(peak,+x[4]||0); }));
    if(!(peak>0)||peak>=ALPHA_FLOOR-1e-9) return r;
    const c=copyRule(r), k=ALPHA_FLOOR/peak; hit=true;
    K.forEach(n=>(rows(c.particle,n)||[]).forEach(x=>{ x[4]=Math.min(1,x[4]*k); }));
    note(c,'smoke fit '+peak.toFixed(3)+' -> '+ALPHA_FLOOR); return c; });
  if(!hit) return res;
  if(res.rules.hostSteps) out.hostSteps=res.rules.hostSteps;
  return Object.assign({},res,{rules:out}); }
/* = gpu_fit.fit_glow (1.8.6): Flash and Glitter add light; a texture look's Opacity never takes them under the check. */
const GLOW=['sp_flash','sp_glitter'];
function fitGlow(res){
  if(!res||!Array.isArray(res.rules)) return res;
  const K=['ptxu_Colour:m_rgbaMinKFP','ptxu_Colour:m_rgbaMaxKFP']; let hit=false;
  const out=res.rules.map(r=>{
    if(!r||GLOW.indexOf(r.id)<0||!additive(r)) return r;
    let peak=0, em=0; K.forEach(n=>(rows(r.particle,n)||[]).forEach(x=>{ peak=Math.max(peak,Math.max(+x[1]||0,+x[2]||0,+x[3]||0)*(+x[4]||0)); }));
    (rows(r.particle,'ptxu_Colour:m_emissiveIntensityKFP')||[]).forEach(x=>{ em=Math.max(em,Math.abs(+x[1]||0),Math.abs(+x[2]||0)); });
    const level=peak*(em>0?em:1);
    if(!(level>0)||level>=BRIGHT_FLOOR-1e-9) return r;
    const c=copyRule(r), k=BRIGHT_FLOOR/level; hit=true;
    K.forEach(n=>(rows(c.particle,n)||[]).forEach(x=>{ x[1]*=k; x[2]*=k; x[3]*=k; }));
    note(c,'glow fit '+level.toFixed(3)+' -> '+BRIGHT_FLOOR); return c; });
  if(!hit) return res;
  if(res.rules.hostSteps) out.hostSteps=res.rules.hostSteps;
  return Object.assign({},res,{rules:out}); }
// 1.8.2: rules that already carry the export's edit: the worker listed "headshot", or a host / real-fx answer with no
// list at all (an older answer: the recolours already ran there, preview-sim.js pageOwns)
function hostApplied(res){ if(hostListed(res,'headshot')) return true; const st=res&&(res.hostSteps||(res.rules&&res.rules.hostSteps));
  if(Array.isArray(st)) return false; const src=res&&res.source; return !!src&&src!=='js'; }
function hostListed(res,name){ const H=window.MMHostSteps; try{ return !!(H&&H.hostListed&&H.hostListed(res,name)); }catch(e){ return false; } }
function copyRule(r){ return JSON.parse(JSON.stringify(r)); }
function rows(o,name){ return o&&o.kfp&&Array.isArray(o.kfp[name])?o.kfp[name]:null; }
function note(r,t){ if(!Array.isArray(r.notes)) r.notes=[]; r.notes.push('quickwins: '+t); }
function scaleLife(r,f){ const k=rows(r.emitter,'ptxEmitterRule:m_particleLifeKFP'); if(!k) return; k.forEach(q=>{ q[1]*=f; q[2]*=f; }); note(r,'life x'+f); }
function editRules(P,res,q,skipXml,skipNew){
  const want=new Set();
  if(!skipXml){
    Object.keys(q.life||{}).forEach(fx=>LIFE_RULES[fx].forEach(id=>want.add(id)));
    if(q.sparksThickness) want.add('sp_sparks');
    if(q.smokeSoft||q.smokeSpread||q.smokeFall) SMOKE.forEach(id=>want.add(id)); }
  const opac=skipNew?{}:(q.opacity||{}), pic=skipNew?0:(q.pictureSize||0);
  if(q.lightningLife&&!hostListed(res,'motion')&&String(P['motion-preset']||'')==='lightning') LIGHTNING.forEach(id=>want.add(id));
  const extra=r=>{ const id=String(r.id||''); return (opac[cardOf(id)]!=null)||(pic&&(matches(id,PICTURE_RULES)||id.indexOf(PICTURE_PAGE)===0)); };
  if(!want.size&&!Object.keys(opac).length&&!pic) return res;
  let hit=false;
  const out=res.rules.map(r=>{
    if(!r||!(want.has(r.id)||extra(r))) return r;
    const c=copyRule(r); hit=true;
    for(const fx in (skipXml?{}:(q.life||{}))) if(LIFE_RULES[fx].indexOf(c.id)>=0) scaleLife(c,q.life[fx]);
    if(!skipXml&&c.id==='sp_sparks'&&q.sparksThickness){ ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'].forEach(n=>{ const k=rows(c.particle,n); if(k) k.forEach(x=>{ x[1]*=q.sparksThickness; }); }); note(c,'thickness x'+q.sparksThickness); }
    if(!skipXml&&SMOKE.indexOf(c.id)>=0){
      if(q.smokeSoft){ const a=1-SOFT_ALPHA*q.smokeSoft, g=1-SOFT_EMISSIVE*q.smokeSoft;
        ['ptxu_Colour:m_rgbaMinKFP','ptxu_Colour:m_rgbaMaxKFP'].forEach(n=>{ const k=rows(c.particle,n); if(k) k.forEach(x=>{ x[4]*=a; }); });
        const e=rows(c.particle,'ptxu_Colour:m_emissiveIntensityKFP'); if(e) e.forEach(x=>{ x[1]*=g; x[2]*=g; });
        if(c.particle&&c.particle.head) c.particle.head.IsSoft=1; note(c,'softness '+Math.round(q.smokeSoft*100)+'%'); }
      if(q.smokeSpread){ const k=rows(c.emitter,'ptxCreationDomain:m_sizeOuterKFP'); if(k) k.forEach(x=>{ x[1]*=q.smokeSpread; x[2]*=q.smokeSpread; x[3]*=q.smokeSpread; }); note(c,'spread x'+q.smokeSpread); }
      if(q.smokeFall){ let n=0;
        ['ptxu_Acceleration:m_xyzMinKFP','ptxu_Acceleration:m_xyzMaxKFP'].forEach(m=>{ const k=rows(c.particle,m); if(k&&k.length){ n+=k.length; k.forEach(x=>{ x[3]-=q.smokeFall; }); } });
        if(!n&&c.emitter){ /* no Acceleration behaviour (the stock smoke): the target centre drops, as bfx_quickwins._fall */
          if(!c.emitter.kfp) c.emitter.kfp={};
          const k=rows(c.emitter,TARGET_POS); const drop=q.smokeFall*FALL_TARGET;
          if(k&&k.length) k.forEach(x=>{ x[3]-=drop; }); else c.emitter.kfp[TARGET_POS]=[[0,0,0,-drop,0]]; }
        note(c,'fall '+q.smokeFall); } }
    if(q.lightningLife&&LIGHTNING.indexOf(c.id)>=0) scaleLife(c,q.lightningLife);
    { const card=cardOf(c.id); if(card&&opac[card]!=null) applyOpacity(c,opac[card]); }
    if(pic&&(matches(c.id,PICTURE_RULES)||String(c.id||'').indexOf(PICTURE_PAGE)===0)){ scaleWhd(c,pic); note(c,'picture size x'+pic); }
    return c; });
  return hit?Object.assign({},res,{rules:out}):res; }
/* ---------------------------------------------------------------- pictures */
// texture-library.js point(): one picture (frame 0), tint = luminance mask (DiffuseMode 4), keep = the picture (0)
function libPicture(r,name,src,mask,align){
  const head=Object.assign({}, r.particle&&r.particle.head, {TexFrameIDMin:0,TexFrameIDMax:0,DiffuseMode:mask?4:0});
  const beh=Object.assign({}, r.particle&&r.particle.beh); delete beh.AnimateTexture;
  if(align!=null) beh.Sprite=Object.assign({}, beh.Sprite||{}, {AlignmentMode:align});
  const brief=src&&src.length>64?src.length+':'+src.slice(-32):src;
  return Object.assign({}, r, {previewOnly:true, particle:Object.assign({}, r.particle, {head, beh}),
    texture:{name, key:'lib:'+name+':'+brief, src, grid:{cols:1,rows:1}, mask:!!mask}}); }
function flashUrl(){ const T=window.MMTextureLib; try{ return T&&T.pngUrl?T.pngUrl('flash'):''; }catch(e){ return ''; } }
function Q(){ return window.MMQuickWins||null; }
function slotsOf(P,card){ const q=Q(); try{ return q&&q.slots?q.slots(card,P):[]; }catch(e){ return []; } }
function thumb(card,slot,P){ const q=Q(); try{ return q&&q.thumbOf?q.thumbOf(card,slot,P):''; }catch(e){ return ''; } }
function tlUrl(card){ const T=window.MMTextureLib; try{ return T&&T.pngUrl?T.pngUrl(card):''; }catch(e){ return ''; } }
function texName(card,i){ return 'ptfx_sp_lib_png'+(i?String(i+1):'')+(card==='confetti'?'_c':''); }   // = bfx_quickwins.png_texture
function paintPictures(P,res){
  const flash=String(P['hs-flash-texture']||'')==='png'&&String(P['hs-flash-png']||'').trim()?flashUrl():'';
  // 1.8.9: a reopened design stores the flash picture's path only: ask for it here, as for the cards below
  if(!flash&&String(P['hs-flash-texture']||'')==='png'&&String(P['hs-flash-png']||'').trim()){ const q=Q(); try{ if(q&&q.restore) q.restore(); }catch(e){} }
  const plan={};
  ['marbles','confetti'].forEach(card=>{
    const s=slotsOf(P,card); if(!s.length) return;
    // 1.8.8: a stored picture the page does not have yet is asked for here (once per path), so it is drawn with the card closed too
    if(s.some(i=>!thumb(card,i,P))){ const q=Q(); try{ if(q&&q.restore) q.restore(); }catch(e){} }
    const first=!tlUrl(card);                    // texture-library.js has no picture for slot 1: draw it here
    if(s.length<2&&!first) return;
    plan[card]={slots:s, first, mask:String(P['hs-'+card+'-colour-mode']||'tint')!=='keep',
      align:String(P['hs-'+card+'-align']||'flat')==='streak'?1:0}; });
  if(!flash&&!plan.marbles&&!plan.confetti) return res;
  let hit=false, rules0=res.rules, confTex=null;
  // 1.8.4 (Jay: "multiple confettis like we can on marbles") = headshot._copy_confetti: 2-3 pictures lay the burst out as
  // the texture mix does (texlib.multi.confetti_layout, MMTexlib.mix.layout): every picture gets an even share, and a
  // picture past the colour layers gets its own layer copy (sp_confetti_<c>_m<j+1>), as each Marbles picture gets a copy.
  if(plan.confetti&&plan.confetti.slots.length>1){
    const T=window.MMTexlib, L=T&&T.mix&&typeof T.mix.layout==='function'?T.mix.layout:null;
    let lay=null; try{ lay=L?L('confetti',rules0,plan.confetti.slots.length):null; }catch(e){ lay=null; }
    if(lay&&Array.isArray(lay.rules)){ hit=lay.rules!==rules0; rules0=lay.rules; confTex=lay.tex; } }
  const out=rules0.map(r=>{
    if(!r) return r;
    if(flash&&r.id==='sp_flash'){ hit=true; return libPicture(r,FLASH_PNG_TEX,flash,true); }
    for(const card of ['marbles','confetti']){
      const c=plan[card]; if(!c) continue;
      const list=card==='marbles'?MARBLE_COPIES:CONFETTI_LAYERS, id=String(r.id||'').replace(/_back\d*$/,'');   // a later set: as the first (flight.twin_name)
      const at=card==='confetti'&&confTex&&confTex[id]!=null?confTex[id]:list.indexOf(id);
      if(at<0) continue;
      const n=c.slots.length, i=at%n;            // rule i draws picture i % n (bfx_quickwins.assign; the layout's texture)
      if(i===0&&!c.first) continue;              // texture-library.js already drew picture 1
      const src=thumb(card,c.slots[i],P); if(!src) continue;
      hit=true;
      return libPicture(r,texName(card,i),src,c.mask,c.align); }
    return r; });
  if(hit&&Array.isArray(res.rules)&&res.rules.hostSteps) out.hostSteps=res.rules.hostSteps;
  return hit?Object.assign({},res,{rules:out}):res; }
/* 1.9.3: Amount of Sparks under 10 % (= bfx_quickwins.share_out / few_sparks): whole sparks, at least one on every layer. The app's
   rules come with it done; the page's own have the wanted share already, in parts of a spark. */
const SPAWN='ptxEmitterRule:m_spawnRateOverTimeKFP';
function shareOut(counts,share){
  const total=counts.reduce((a,b)=>a+b,0), want=Math.max(counts.length,Math.floor(total*share+0.5)), out=[]; let given=0, seen=0;
  counts.forEach((n,i)=>{ seen+=n; const got=Math.max(1,Math.min(want-given-(counts.length-1-i),Math.floor(want*seen/(total||1)+0.5)-given)); out.push(got); given+=got; });
  return out; }
function fewSparks(P,res){
  const pct=+(P['wizard-spark']==null?100:P['wizard-spark']);
  if(!res||res.source!=='js'||!(pct>0&&pct<10)||P['hs-cone']===true) return res;
  const mine=r=>r&&!r.disabled&&/^sp_sparks(_[2-9])?$/.test(String(r.id||''))&&r.emitter&&r.emitter.oneShot&&(rows(r.emitter,SPAWN)||[]).length;
  const list=res.rules.filter(mine); if(!list.length) return res;
  const whole=shareOut(list.map(r=>{ const q=rows(r.emitter,SPAWN)[0]; return (+q[1]+ +q[2])/2; }),1);
  const out=res.rules.map(r=>{ const i=list.indexOf(r); if(i<0) return r; const c=copyRule(r); rows(c.emitter,SPAWN).forEach(q=>{ q[1]=whole[i]; q[2]=whole[i]; }); note(c,whole[i]+' sparks'); return c; });
  if(res.rules.hostSteps) out.hostSteps=res.rules.hostSteps;
  return Object.assign({},res,{rules:out}); }
function paint(P,res){
  if(!res||!Array.isArray(res.rules)) return res;
  P=P||{};
  const q=plan(P);
  let out=Object.keys(q).length?editRules(P,res,q,hostListed(res,'headshot'),hostApplied(res)):res;
  out=paintPictures(P,out);
  out=fewSparks(P,out);
  out=fitFlash(P,out);
  out=fitOwn(out);
  out=fitSmoke(out);
  out=fitGlow(out);
  if(out!==res&&Array.isArray(res.rules)&&res.rules.hostSteps) out.rules.hostSteps=res.rules.hostSteps;
  return out; }
function sig(P){
  // 1.8.8: which picture each slot draws, not only that it has one (a picture that arrives for another path is a new frame)
  return ['marbles','confetti'].map(c=>slotsOf(P||{},c).map(i=>{ const u=String(thumb(c,i,P||{})||''); return i+'='+u.length+':'+u.slice(-32); }).join(',')).join(';')+'|'+(u=>u.length+':'+u.slice(-32))(flashUrl()); }
window.MMQuickWinsSim={paint, plan, READ, sig, NEUTRAL, RANGE, fitFlash, fitOwn, fitSmoke, fitGlow, flashTarget, opacityFactor, shareOut};
})();
