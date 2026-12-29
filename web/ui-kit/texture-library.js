/* Marbles and Confetti shape picker. Classic leaves the pack as it was.
   A shape is included for every export. There is no pass.
   Tint with my colours is the colour keys on a luminance mask, Keep picture colours is the picture; both draw with
   the picture's alpha (DiffuseMode 0; 1.7.6: DiffuseMode 4 dropped the alpha and drew squares in game). Colour keys are left alone so the sim matches the pack.
   Your PNG is remembered for this session. */
'use strict';
(function(){
const M=window.MM; if(!M) return;
// The shared Shape registry (design mockup 2026-12-03, texture_library.CHOICES): the 3 stock flash textures, the
// live shapes (Classic ... Your PNG, then Diamond), then the library rows (texture-library-data.js; clipped ones left
// out). Heart stays out: its crop is cut (Jay 2026-12-03). The shared pop-out grid is on (Jay OK'd the mockup,
// 2026-12-03 3:26 AM). ?texture_picker=0, or localStorage mm-texture-picker=0, puts back the 7 cells it was.
const STOCK=[['default-glow','Default glow','ptfx_glow_rgb'],['starburst','Starburst sparkle','ptfx_starbursts_rgb'],['flash-star','Star','ptfx_star_rgb']];
const STOCK_TEX={}; STOCK.forEach(s=>{ STOCK_TEX[s[0]]=s[2]; });
const CORE=[['classic','Classic'],['star','Star'],['skull','Skull'],['crown','Crown'],['sparkle','Chrome sparkle'],['sp-logo','SP logo'],['png','Your PNG']];
const ROWS=(window.MM_TEXTURE_LIBRARY&&window.MM_TEXTURE_LIBRARY.rows)||[];
const LIB={}; ROWS.forEach(r=>{ LIB[r[0]]=r[3]==='streak'?'streak':'flat'; });
// 1.8.1 (Jay, Dec 20 2026): the earlier sparks / smoke / flash groups duplicated the new Sparks, Smoke, Flash and Glow
// libraries and are no longer offered, and neither is icons (modmaker/texlib/legacy.py RETIRED_GROUPS). Their ids
// still load (ALL) and export.
const GROUPS=[];
const ALL=STOCK.map(s=>[s[0],s[1]]).concat(CORE,[['diamond','Diamond']],ROWS.map(r=>[r[0],r[1]]));
const V2=(function(){ try{ return !(/[?&]texture_picker=0\b/.test(String(location.search||''))||localStorage.getItem('mm-texture-picker')==='0'); }catch(e){ return true; } })();
const SHAPES=V2?ALL:CORE;
const SCALE=1.75;
const P=()=>M.S.params||{};
const urls={marbles:'',confetti:''};
const paths={};   // 1.8.8: card -> the stored path urls[card] belongs to; another design's path does not draw this picture
const names={marbles:'',confetti:''};
const errs={};   // 1.7.6 squaretex: why the last Your PNG was refused, per card (selectable, with Copy)
const open={};
let api=null;
function key(card){ return card==='marbles'?'hs-marbles-lib':card==='firework'?'fw-lib':card==='flash'?'hs-flash-texture':'hs-confetti-lib'; }
function pngKey(card){ return card==='marbles'?'hs-marbles-png':card==='firework'?'fw-tex-png':card==='flash'?'hs-flash-png':'hs-confetti-png'; }   // quick wins: Flash takes Your PNG
function modeKey(card){ return card==='marbles'?'hs-marbles-colour-mode':card==='firework'?'fw-lib-mode':'hs-confetti-colour-mode'; }
function dflt(card){ return card==='flash'?'default-glow':'classic'; }
function modeOf(params, card){ const s=String((params||P())[key(card)]||''); if(STOCK_TEX[s]) return 'keep'; // a stock picture
  if(LIB[s]||card==='flash') return 'tint'; // white masks: tint-first
  return String((params||P())[modeKey(card)]||'keep')==='tint'?'tint':'keep'; }
function current(card){ let v=String(P()[key(card)]||dflt(card)); if(v==='default') v=dflt(card); return ALL.some(s=>s[0]===v)?v:dflt(card); }
function drawable(v){
  if(!v) return '';
  if(typeof v==='object') return drawable(v.url)||drawable(v.path);
  const s=String(v);
  return /^(data:|blob:|https?:|file:)/i.test(s)?s:''; }
function swatch(card){
  if(card==='marbles') return String(P()['hs-marbles-colour']||'#C6A15A');
  if(card==='flash') return String(P()['colour-flash']||'#FFCC0D');
  if(card==='firework') return String(P()['fw-colour']||'#FF4B6A'); // 1.7.6 fwfix: the Firework default (firework_chain.BURST_PINK)
  const pal=String(P()['hs-confetti-palette']||'stock');
  return {stock:'#E4D2A8','pink-white-grey':'#E8B4C8',white:'#F4F4F4',red:'#E23B3B'}[pal]||'#E4D2A8'; }
function stockSrc(card){
  if(card==='marbles') return 'texture-library/stock-marble.png';
  if(card==='confetti') return 'texture-library/stock-confetti.png';
  if(card==='firework') return 'assets/fx-presets/placeholder-shell.png';
  if(card==='flash') return 'texture-library/default-glow.png';
  return 'texture-library/stock-confetti.png'; }
function face(id, card){
  if(id==='classic') return `<img src="${stockSrc(card)}" alt="">`;
  if(STOCK_TEX[id]) return `<img src="texture-library/${id}.png" alt="">`;   // soft glows: pictures, not masks
  if(id==='png'){ const src=pngUrl(card)||'texture-library/png-icon.png'; return `<img src="${src}" alt="">`; }
  // Library shapes, Diamond and the extras: tint with this slot's own colour (design mockup 2026-12-03).
  // Do not use the current selection's keep/tint mode, and never the session splat colour.
  const src='texture-library/'+id+'-w.png';
  return `<i class="bfx-mask" style="background:${swatch(card)};-webkit-mask-image:url('${src}');mask-image:url('${src}')"></i>`; }
function thumb(shape, card, params){
  if(shape==='classic') return '';
  if(STOCK_TEX[shape]) return 'texture-library/'+shape+'.png';
  if(shape==='png') return pngUrl(card, params);
  return 'texture-library/'+shape+(modeOf(params, card)==='keep'?'':'-w')+'.png'; }
function marbleRule(id){ return /^sp_marbles(_c[23])?(_back\d*)?$/.test(String(id||''))   // _back: a motion's later sets (flight.twin_name)
  ||id==='ent_dst_gen_gobstop_gobstop'||id==='ent_dst_inf_ball_torn'; }
function confettiRule(id){ return /^sp_confetti_[wgryb](?:_|$)/.test(id)||/^ent_dst_inf_ball_clr_[wgryb]/.test(id); }
/* 1.7.6 texmerge (Jay, Dec 17 4:16 AM PT: one library): the Shape picker is now a "Texture" row that opens the one
   texture library sheet (texlib/texlib-picker.js), where this library is listed under Shapes (1.8.1: the Bolts & glints,
   Smoke & haze, Flash & glow and Icons groups are retired, not offered). A pick there writes the same key this picker wrote
   (hs-marbles-lib, hs-confetti-lib, hs-flash-texture, fw-lib), so saved designs load and export as before.
   The earlier pop-out grid is kept below as legacyHtml (not drawn). */
function html(card){
  const T=window.MMTexlib;
  if(T&&typeof T.embedRow==='function') return `<div class="bfx-sec bfx-lib-merged" data-lib-of="${card}">${T.embedRow(card)}</div>`;
  return legacyHtml(card); }
// The picker's write for one earlier-library pick (the same writes a cell click made).
async function choose(card, shape){
  if(!api||!api.writeKey){ const m=window.MM; if(m&&m.setParam){ m.setParam(key(card), shape, {final:true}); if(shape!=='png'&&pngKey(card)) m.setParam(pngKey(card), '', {final:true}); } return; }
  delete errs[card];
  await api.writeKey(key(card), shape);
  if(shape!=='png'&&pngKey(card)) await api.writeKey(pngKey(card), ''); }
// Your PNG on Marbles / Confetti / Firework: the earlier route (the app's file chooser, pickShapePng). {ok, error}
async function choosePng(card){
  if(!pngKey(card)) return {ok:false, error:'Flash has no Your PNG yet.'};
  const r=await M.bridge.pickShapePng(card);
  if(!r||r.cancelled) return {ok:false, cancelled:true};
  if(r.ok&&r.file){ setPicture(card, r.file.path, r.file.url, r.file.name); delete errs[card];
    if(api&&api.writeKey){ await api.writeKey(pngKey(card), r.file.path||''); await api.writeKey(key(card), 'png'); }
    else if(M.setParam){ M.setParam(pngKey(card), r.file.path||'', {final:true}); M.setParam(key(card), 'png', {final:true}); }
    return {ok:true, url:urls[card], name:names[card]}; }
  return {ok:false, error:String(r.error||'That PNG could not be used.')}; }
// 1.8.8: the picture of one stored path: picked here, or read back for a reopened design (bfx-quickwins.js restore)
function setPicture(card, path, url, name){ urls[card]=url||''; paths[card]=String(path||'').trim(); names[card]=name||''; }
// Your PNG came another way (the first picture of an animation): the card and the preview show that one
function given(card,url,name){ urls[card]=url||''; paths[card]=''; names[card]=name||''; delete errs[card]; }
function pngUrl(card, params){
  const path=String((params||P())[pngKey(card)]||'').trim();
  return (urls[card]&&(!path||!paths[card]||paths[card]===path)?urls[card]:'')||drawable(path); }
// which picture each card draws, for the live preview's frame key
function sig(params){ return ['marbles','confetti'].map(c=>{ const u=pngUrl(c, params); return u.length+':'+u.slice(-32); }).join('|'); }
// Your PNG came another way (the first picture of an animation): the card and the preview show that one
function given(card,url,name,path){ setPicture(card,path,url,name); delete errs[card]; }
function legacyHtml(card){
  const cur=current(card);
  const label=cur==='classic'?'Classic / stock':(ALL.find(s=>s[0]===cur)||ALL[0])[1];
  const cell=([id,name])=>`<button type="button" class="bfx-card${id===cur?' on':''}" data-lib="${card}" data-lib-shape="${id}" role="radio" aria-checked="${id===cur}"><span>${face(id, card)}<b>${name}</b></span></button>`;
  const offered=SHAPES;   // quick wins: Your PNG is offered on Flash too (hs-flash-png)
  const buttons=V2?[]:offered.map(cell);
  if(V2){ // the shared grid (design mockup 2026-12-03): Shapes, then the library groups
    const lib=new Set(ROWS.map(r=>r[0])), head=offered.filter(s=>!lib.has(s[0]));
    const grp=(gid,label,items)=>`<div class="bfx-lib-group" data-lib-group="${gid}" data-lib-group-count="${items.length}"><div class="bfx-lib-gh">${label}${gid==='shapes'?'':` <span>${items.length}</span>`}</div><div class="bfx-cards bfx-shapes" role="radiogroup" aria-label="${label}">${items.map(cell).join('')}</div></div>`;
    buttons.push(grp('shapes','Shapes',head));
    GROUPS.forEach(([gid,label])=>{ const items=ROWS.filter(r=>r[2]===gid).map(r=>[r[0],r[1]]); if(items.length) buttons.push(grp(gid,label,items)); }); }
  const mode=modeOf(P(), card);
  let note=card==='flash'?'':'Classic keeps the stock picture.';
  if(card!=='flash'&&cur!=='classic'&&mode==='tint') note=card==='marbles'?'This colour tints the light and dark of the shape. A shape doubles the marble count.':'This colour tints the light and dark of the shape. Pieces are drawn larger so the shape reads.';
  if(card!=='flash'&&cur!=='classic'&&mode==='keep') note='The shape uses its own colours. Pick a colour to tint it.';
  if(cur==='png') note=(mode==='tint'?'Your PNG is tinted from its light and dark. ':'Your PNG keeps its colours. ')+'A soft fringe is trimmed.';
  const picked=names[card]||fileName(P()[pngKey(card)]);
  const png=cur==='png'?`<div class="bfx-lib-png">${urls[card]?`<img src="${urls[card]}" alt="">`:''}<button type="button" class="btn sm" data-lib-png="${card}">Choose PNG</button><span class="bfx-cap">${picked?esc(picked):'No PNG yet. The stock picture stays until you choose one.'}</span></div>${errHtml(card)}`:'';
  const shown=!!open[card];
  if(V2) return popHtml(card, cur, label, shown, buttons, png);
  return `<div class="bfx-sec" data-lib-of="${card}"><div class="bfx-st">Shape</div><button type="button" class="bfx-shape-closed" data-lib-open="${card}" aria-expanded="${shown}" aria-haspopup="true">${face(cur, card)}<b>${label}</b><i aria-hidden="true">▾</i></button><div class="bfx-shape-pop"${shown?'':' hidden'}><div class="bfx-cards bfx-shapes" role="radiogroup" aria-label="Shape">${buttons.join('')}</div></div><div class="bfx-cap">${note}</div>${png}</div>`; }
// The floating pop-out (design mockup 2026-12-03; on, texture_picker=0 turns it off). No helper copy.
function popHtml(card, cur, label, shown, buttons, png){
  if(shown) later(fit);
  return `<div class="bfx-sec bfx-lib-v2sec" data-lib-of="${card}" data-lib-current="${cur}"><div class="bfx-st">Shape</div><div class="bfx-lib-anchor"><button type="button" class="bfx-shape-closed" data-lib-open="${card}" data-lib-current="${cur}" aria-expanded="${shown}" aria-haspopup="true">${face(cur, card)}<b>${label}</b><i class="chev" aria-hidden="true">${shown?'▴':'▾'}</i></button><div class="bfx-shape-pop" data-lib-pop="${card}" data-lib-current="${cur}" role="dialog" aria-label="Texture library"${shown?'':' hidden'}><div class="bfx-pop-bar"><button type="button" class="bfx-pop-close" aria-label="Close" data-lib-close="${card}">×</button></div>${buttons.join('')}</div></div>${png}</div>`; }
function anyOpen(){ return Object.keys(open).some(k=>open[k]); }
// The open pop-out stops above the export bar (and path), scrolls inside, and is wide enough for 8 Shape cells.
function later(f){ if(typeof setTimeout==='function') [0, 50, 200].forEach(ms=>setTimeout(f, ms)); }   // the builder renders async
function exportBarTop(){
  const bar=typeof document!=='undefined'&&document.getElementById&&document.getElementById('export-bar');
  if(!bar) return (typeof window!=='undefined'&&window.innerHeight)||0;
  try{ const cs=getComputedStyle(bar); if(cs.display==='none'||cs.visibility==='hidden'||!bar.getClientRects().length) return window.innerHeight; }catch(e){}
  return bar.getBoundingClientRect().top; }
function snapToWholeRows(pop, cap){
  // Shrink the scroll port so its bottom edge sits under a complete cell row, never mid-cell.
  const box=pop.getBoundingClientRect();
  const cs=getComputedStyle(pop);
  const extra=(parseFloat(cs.paddingBottom)||0)+(parseFloat(cs.borderBottomWidth)||0);
  const cells=[].slice.call(pop.querySelectorAll('.bfx-shapes .bfx-card'));
  if(!cells.length) return cap;
  const rows=[];
  for(let i=0;i<cells.length;i++){
    const r=cells[i].getBoundingClientRect();
    let row=null;
    for(let j=0;j<rows.length;j++){ if(Math.abs(rows[j].top-r.top)<=3){ row=rows[j]; break; } }
    if(!row){ row={top:r.top, bottom:r.bottom}; rows.push(row); }
    else row.bottom=Math.max(row.bottom, r.bottom);
  }
  rows.sort(function(a,b){ return a.top-b.top; });
  let h=cap;
  for(let i=rows.length-1;i>=0;i--){
    const cand=Math.ceil(rows[i].bottom-box.top+extra);
    if(cand<=cap){ h=cand; break; }
  }
  return Math.max(120, h);
}
function fit(){ try{
  const pop=document.querySelector('.bfx-lib-v2sec .bfx-shape-pop:not([hidden])'); if(!pop||typeof getComputedStyle!=='function') return;
  const gap=8, cols=8, gapC=6, cellIdeal=76, pad=16;
  const top=pop.getBoundingClientRect().top, room=exportBarTop()-gap-top;
  const cap=Math.round(Math.max(120, room));
  const host=pop.closest('.bfx-lib-anchor')||pop.parentElement;
  const panel=document.getElementById('panel')||document.querySelector('.panel')||document.getElementById('bfx');
  const hostBox=host.getBoundingClientRect();
  const panelBox=panel?panel.getBoundingClientRect():{left:hostBox.left,right:hostBox.right};
  const left=Math.max(panelBox.left+12, 8), right=Math.min(panelBox.right-8, window.innerWidth-8);
  const need=cols*cellIdeal+(cols-1)*gapC+pad;
  const width=Math.max(hostBox.width, Math.min(need, Math.max(0, right-left)));
  pop.style.left=Math.round(left-hostBox.left)+'px';
  pop.style.right='auto';
  pop.style.width=Math.round(width)+'px';
  const inner=Math.max(0, width-pad), cell=Math.max(56, Math.min(cellIdeal, Math.floor((inner-(cols-1)*gapC)/cols)));
  pop.style.setProperty('--bfx-lib-cell', cell+'px');
  // Firework keeps the previous cap-to-the-bar scroll; Flash, Marbles and Confetti snap to whole rows.
  const card=pop.getAttribute('data-lib-pop')||'';
  const h=(card==='firework')?cap:snapToWholeRows(pop, cap);
  pop.style.height=h+'px'; pop.style.maxHeight=h+'px'; pop.style.overflowY='auto'; pop.style.overflowX='hidden';
}catch(e){} }
if(V2&&typeof window.addEventListener==='function') window.addEventListener('resize', ()=>later(fit));
function syncBody(){ const b=document.body; if(b&&b.classList&&b.classList.toggle) b.classList.toggle('is-pop-open', anyOpen()); }
function closeAll(){ if(!anyOpen()) return; Object.keys(open).forEach(k=>{ open[k]=false; }); syncBody(); if(api&&api.render) api.render(); }
function fileName(v){ const s=String(v||''); if(!s) return ''; const parts=s.split(/[\\/]/); return parts[parts.length-1]; }
function esc(s){ return M.esc?M.esc(s):String(s); }
// 1.7.6 squaretex: a refused Your PNG says why under the button, selectable, with Copy (errors must be copyable).
function errHtml(card){ const m=errs[card]; return m?`<p class="msg bfx-lib-err" role="alert" data-lib-err="${card}"><span>${esc(m)}</span><button type="button" class="btn sm mm-copy" data-lib-copy="${card}">Copy</button></p>`:''; }
function copyErr(card, btn){ const s=String(errs[card]||''); if(!s) return;
  const done=()=>{ btn.textContent='Copied'; setTimeout(()=>{ btn.textContent='Copy'; },1500); };
  Promise.resolve().then(()=>M.bridge.copyText(s)).then(done,()=>{ try{ navigator.clipboard.writeText(s).then(done,()=>{}); }catch(_){} }); }
function scaleRows(rows, f){
  if(!Array.isArray(rows)) return rows;
  return rows.map(q=>{ const o=q.slice(); if(o.length>1) o[1]*=f; if(o.length>2) o[2]*=f; return o; }); }
function paint(P,res){
  if(!res||!Array.isArray(res.rules)) return res;
  const H=window.MMHostSteps;
  if(H&&H.hostListed(res,'texture-lib')&&res.rules.some(r=>r&&r.texture&&String(r.texture.name||'').indexOf('ptfx_sp_lib_')===0)) return res;
  const marble=currentOf(P,'marbles'), conf=currentOf(P,'confetti');
  if(marble==='classic'&&conf==='classic') return res;
  const slider=+P['hs-marbles-count']||60;
  const rules=res.rules.map(r=>{
    if(!r) return r;
    const id=String(r.id||'');
    if(marble!=='classic'&&marbleRule(id)) return paintMarble(r, marble, P, slider);
    if(conf!=='classic'&&confettiRule(id)) return paintConfetti(r, conf, P);
    return r; });
  return Object.assign({},res,{rules}); }
function currentOf(P, card){ const v=String(P&&P[key(card)]||'classic'); return ALL.some(s=>s[0]===v)?v:'classic'; }
/* = texture_library.marble_pieces: twice the number from 20 up, exactly the number to 10 */
const pieces=n=>n>=20?n*2:n<=10?n:10+(n-10)*3;
function paintMarble(r, shape, P, slider){
  let out=point(r, shape, 'marbles', P);
  const rows=out.emitter&&out.emitter.kfp&&out.emitter.kfp['ptxEmitterRule:m_spawnRateOverTimeKFP'];
  if(Array.isArray(rows)&&rows.length&&slider>0&&Math.abs(+rows[0][1]-slider)<0.51){
    const kfp=Object.assign({}, out.emitter.kfp);
    kfp['ptxEmitterRule:m_spawnRateOverTimeKFP']=rows.map(q=>{ const o=q.slice(), k=pieces(slider)/slider; o[1]=+o[1]*k; if(o.length>2) o[2]=+o[2]*k; return o; });
    out=Object.assign({}, out, {emitter:Object.assign({}, out.emitter, {kfp})}); }
  return out; }
function paintConfetti(r, shape, params){
  const name=r.texture&&r.texture.name||'';
  const already=String(name).indexOf('ptfx_sp_lib_')===0;
  let out=point(r, shape, 'confetti', params);
  const pk=Object.assign({}, out.particle&&out.particle.kfp);
  // Colour keys stay as the palette wrote them. Tint multiplies luminance; keep multiplies the picture.
  if(!already) ['ptxu_Size:m_whdMinKFP','ptxu_Size:m_whdMaxKFP'].forEach(n=>{ if(pk[n]) pk[n]=scaleRows(pk[n], SCALE); });
  return Object.assign({}, out, {particle:Object.assign({}, out.particle, {kfp:pk})}); }
function point(r, shape, card, params){
  const src=thumb(shape, card, params);
  if(!src) return r;
  const tex=STOCK_TEX[shape]||(card==='confetti'?('ptfx_sp_lib_'+shape.replace(/-/g,'_')+'_c'):('ptfx_sp_lib_'+shape.replace(/-/g,'_')));
  // One picture, not a cell of the stock sheet. Tint is a brightness mask (mode 4).
  const mask=modeOf(params, card)!=='keep';
  const align=LIB[shape]==='streak'||String((params||P())[card==='marbles'?'hs-marbles-align':'hs-confetti-align']||'flat')==='streak'?1:0;
  const head=Object.assign({}, r.particle&&r.particle.head, {TexFrameIDMin:0,TexFrameIDMax:0,DiffuseMode:mask?4:0});
  const beh=Object.assign({}, r.particle&&r.particle.beh); delete beh.AnimateTexture;
  beh.Sprite=Object.assign({}, beh.Sprite||{}, {AlignmentMode:align});
  const particle=Object.assign({}, r.particle, {head, beh});
  let tune=r.tune;
  if(tune&&tune.class==='streak'){ tune=Object.assign({}, tune, {exposure:1}); delete tune.visibleS; }
  const brief=src&&src.length>64?src.length+':'+src.slice(-32):src;
  return Object.assign({}, r, {previewOnly:true, particle, tune, texture:{name:tex, key:'lib:'+tex+':'+brief, src:src, grid:{cols:1,rows:1}, mask}}); }
async function onClick(e){
  const opener=e.target.closest&&e.target.closest('[data-lib-open]');
  if(opener&&opener.closest('[data-lib-menu]')) return;
  if(V2){ // the pop-out: x closes it, a click outside closes it (and still does what it was for)
    const x=e.target.closest&&e.target.closest('[data-lib-close]');
    if(x){ e.preventDefault(); e.stopPropagation(); closeAll(); return; }
    if(anyOpen()&&!(e.target.closest&&e.target.closest('.bfx-shape-pop,[data-lib-open]'))) closeAll(); }
  if(opener&&opener.closest('#bfx')&&!document.body.classList.contains('bfx-busy')){
    e.preventDefault(); e.stopPropagation();
    const card=opener.getAttribute('data-lib-open');
    if(V2){ const was=!!open[card]; Object.keys(open).forEach(k=>{ open[k]=false; }); open[card]=!was; syncBody(); }   // one at a time
    else open[card]=!open[card];
    if(api&&api.render) api.render();
    return; }
  const cp=e.target.closest&&e.target.closest('[data-lib-copy]');
  if(cp){ e.preventDefault(); e.stopPropagation(); copyErr(cp.getAttribute('data-lib-copy'), cp); return; }
  const png=e.target.closest&&e.target.closest('[data-lib-png]');
  const b=png||(e.target.closest&&e.target.closest('[data-lib]'));
  if(!b||!b.closest('#bfx')||document.body.classList.contains('bfx-busy')) return;
  e.preventDefault(); e.stopPropagation();
  const card=png?png.getAttribute('data-lib-png'):b.getAttribute('data-lib');
  if(png){
    try{
      const r=await M.bridge.pickShapePng(card);
      if(!r||r.cancelled) return;
      if(r.ok&&r.file){ setPicture(card, r.file.path, r.file.url, r.file.name); delete errs[card];
        if(api&&api.writeKey){ await api.writeKey(pngKey(card), r.file.path||''); await api.writeKey(key(card), 'png'); } }
      else if(r.error){ errs[card]=String(r.error); if(api&&api.render) api.render(); }
    }catch(err){ if(M.showError) M.showError(err); }
    return; }
  const shape=b.getAttribute('data-lib-shape');
  if(!shape||!api||!api.writeKey) return;
  delete errs[card];
  if(V2&&open[card]){ open[card]=false; syncBody(); }   // a pick closes the pop-out (the write re-renders)
  await api.writeKey(key(card), shape);
  if(shape!=='png'&&pngKey(card)) await api.writeKey(pngKey(card), '');
}
function init(a){ api=a; document.addEventListener('click', onClick, true);
  if(V2) document.addEventListener('keydown', e=>{ if(e.key==='Escape'&&anyOpen()){ e.preventDefault(); closeAll(); } }, true);
  return true; }
// v2 is always true now (1.7.6 texmerge): the builders draw html(card), the row into the one library, never the old
// inline grid (MMCardLayout.library).
window.MMTextureLib={setPicture, sig, init, html, legacyHtml, paint, shapes:SHAPES, all:ALL, v2:true, scale:SCALE, face,
  choose, choosePng, pngUrl, given, keyOf:key, pngKeyOf:pngKey, stockOf:dflt, current};
})();
