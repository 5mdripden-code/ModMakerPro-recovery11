/* Blood FX quick wins (modmaker/bfx_quickwins.py): the page side.
   - Sparks shape / style chips: each chip writes Thickness (hs-sparks-thickness), Length (spark-length) and
     Streak or flat (hs-sparks-align), the same numbers as bfx_quickwins.SPARK_STYLES.
   - Up to 3 Your PNG pictures per Confetti / Marbles pack (hs-<card>-png, -png2, -png3). The strip shows only while
     Your PNG is the picked shape: the stock GTA texture stays the default and a picture is opt-in. A reopened project
     reads its stored pictures back from the host (restore, Bridge.shapePngUrl; claude/181-confetti-nametags).
   The sliders themselves are the builder's own (api.rng), with the limits headshot-data.js carries.
   Public: window.MMQuickWins. */
'use strict';
(function(){
const MAX=3;
// = modmaker/bfx_quickwins.py SPARK_STYLES (tests/test_bfx_quickwins.py keeps them equal)
const STYLES=[
  ['classic','Classic',{'hs-sparks-thickness':100,'spark-length':130,'hs-sparks-align':'streak'}],
  ['needle','Needle',{'hs-sparks-thickness':40,'spark-length':180,'hs-sparks-align':'streak'}],
  ['streak','Streak',{'hs-sparks-thickness':75,'spark-length':160,'hs-sparks-align':'streak'}],
  ['chunky','Chunky',{'hs-sparks-thickness':200,'spark-length':100,'hs-sparks-align':'streak'}],
  ['comet','Comet',{'hs-sparks-thickness':150,'spark-length':180,'hs-sparks-align':'streak'}],
  ['dots','Dots',{'hs-sparks-thickness':150,'spark-length':100,'hs-sparks-align':'flat'}]
];
const urls={marbles:{},confetti:{}};      // slot (1-3) -> the picture's data URL (picked this session or read back)
const paths={marbles:{},confetti:{}};     // slot -> the stored path that URL belongs to (a changed path drops it)
const asked={};                           // "key|path" already asked of the host (Bridge.shapePngUrl)
const read={};                            // 1.8.9: "key|path" -> what the host answered, so a design opened again after another one keeps its picture
const names={marbles:{},confetti:{}};
const errs={};
let api=null;
function M(){ return window.MM||null; }
function P(){ const m=M(); return (m&&m.S&&m.S.params)||{}; }
function esc(s){ const m=M(); return m&&m.esc?m.esc(s):String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function pngKeys(card){ return ['hs-'+card+'-png','hs-'+card+'-png2','hs-'+card+'-png3']; }
function libKey(card){ return 'hs-'+card+'-lib'; }
function num(v,d){ const n=+v; return v==null||v===''||!isFinite(n)?d:n; }
/* ---------------------------------------------------------------- sparks style */
function styleOf(p){
  p=p||P();
  for(const [id,,vals] of STYLES){
    let ok=true;
    for(const k in vals){
      if(k==='hs-sparks-align') ok=ok&&String(p[k]||'streak')===vals[k];
      else ok=ok&&Math.abs(num(p[k], k==='spark-length'?130:100)-vals[k])<1e-6; }
    if(ok) return id; }
  return ''; }
function sparkStyleRow(){
  const cur=styleOf();
  return `<div class="bfx-row" data-plain-row="spark-style" data-qw-styles="1"><span class="bfx-lab">Style</span><span class="bfx-seg" role="radiogroup" aria-label="Spark style">${STYLES.map(([id,label])=>`<button type="button" role="radio" aria-checked="${cur===id}" class="${cur===id?'on':''}" data-qw-style="${id}">${esc(label)}</button>`).join('')}</span></div>`; }
function stylePairs(id){ const row=STYLES.find(s=>s[0]===id); return row?Object.keys(row[2]).map(k=>[k,row[2][k]]):[]; }
/* ---------------------------------------------------------------- pictures */
// The slots (1-3) whose pictures ship, in the export's order: headshot / bfx_quickwins.pngs keeps slot 1, then each
// later slot whose path is set and not a repeat. Picture i of the export is slot slots[i] here (a removed slot 2 or a
// repeated picture shifts slot 3 down to the second texture, so the sim must look it up by slot, not by position).
function slots(card, p){
  p=p||P();
  if(String(p[libKey(card)]||'classic')!=='png') return [];
  const keys=pngKeys(card), first=String(p[keys[0]]||'').trim();
  if(!first) return [];
  const seen=[first], out=[1];
  keys.slice(1).forEach((k,j)=>{ const v=String(p[k]||'').trim(); if(v&&seen.indexOf(v)<0){ seen.push(v); out.push(j+2); } });
  return out.slice(0,MAX); }
function pictures(card, p){ p=p||P(); const keys=pngKeys(card); return slots(card, p).map(s=>String(p[keys[s-1]]||'').trim()); }
// headshot.marbles_cost: one more gumball copy per extra picture (the 3-colour split already has three)
function marbleExtra(p){ return Math.max(0, pictures('marbles', p).length-1); }
// 1.8.4 = bfx_quickwins.confetti_picture_count: the layers 2-3 Confetti pictures need at least (one per picture)
function confettiPictures(p){ return Math.max(1, pictures('confetti', p).length); }
function fileName(v){ const s=String(v||''); const parts=s.split(/[\\/]/); return parts[parts.length-1]; }
function drawable(v){ const s=String(v||''); return /^(data:|blob:|https?:|file:)/i.test(s)?s:''; }
// The picture of slot i: picked this session or read back for the path the design stores now; slot 1 also from
// texture-library.js (its own Your PNG); a path that already is a URL (the web build) as it is.
function thumbOf(card, i, p){
  p=p||P();
  const path=String(p[pngKeys(card)[i-1]]||'').trim();
  if(urls[card][i]&&(!(i in paths[card])||paths[card][i]===path)) return urls[card][i];
  if(i===1){ const T=window.MMTextureLib; const u=T&&T.pngUrl?T.pngUrl(card):''; if(u) return u; }
  return drawable(path); }
// A reopened project stores each slot's path but the page has no picture for it, so the sim drew picture 1 on every
// copy. Ask the host once per stored path; render again when one arrives. Resolves to the number of pictures read.
function restore(p){
  const m=M(); if(!m||!m.bridge||typeof m.bridge.shapePngUrl!=='function') return Promise.resolve(0);
  p=p||P();
  const jobs=[], T=window.MMTextureLib;
  const put=(card,i,path,r)=>{
    if(i===1&&T&&T.setPicture) T.setPicture(card, path, r.url, r.name);   // 1.8.8: picture 1 is texture-library.js's own
    if(urls[card]){ urls[card][i]=r.url; paths[card][i]=path; if(r.name) names[card][i]=r.name; } };
  // 1.8.9: the Secondary Flash's one picture too (only texture-library.js holds it)
  const flash=String(p['hs-flash-texture']||'')==='png'&&T&&T.pngUrl?[1]:[];
  ['marbles','confetti','flash'].forEach(card=>{
    (card==='flash'?flash:slots(card, p)).forEach(i=>{
      const key=pngKeys(card)[i-1], path=String(p[key]||'').trim();
      if(!path||(card==='flash'?T.pngUrl(card, p):thumbOf(card, i, p))) return;
      const had=read[key+'|'+path]; if(had){ put(card,i,path,had); jobs.push(1); return; }
      if(asked[key+'|'+path]) return;
      asked[key+'|'+path]=1;
      jobs.push(Promise.resolve().then(()=>m.bridge.shapePngUrl(key)).then(r=>{
        if(!r||!r.ok||!r.url) return 0;
        read[key+'|'+path]=r;
        if(String(P()[key]||'').trim()!==path&&String(p[key]||'').trim()!==path) return 0;   // changed meanwhile
        put(card,i,path,r);
        return 1; }, ()=>0)); }); });
  if(!jobs.length) return Promise.resolve(0);
  return Promise.all(jobs).then(got=>{ const n=got.reduce((a,b)=>a+b,0); if(n&&api&&api.render) api.render();
    if(n&&m.pokeDerived) m.pokeDerived();   // 1.8.8: the live preview draws it too, not only the card
    return n; }); }
function pngStrip(card){
  if(card!=='marbles'&&card!=='confetti') return '';
  const p=P();
  if(String(p[libKey(card)]||'classic')!=='png') return '';
  const keys=pngKeys(card), filled=keys.map(k=>!!String(p[k]||'').trim());
  if(!filled[0]) return '';
  const count=filled.filter(Boolean).length;
  restore(p);
  const tiles=keys.map((k,j)=>{
    const i=j+1; if(!filled[j]) return '';
    const src=thumbOf(card,i), nm=names[card][i]||fileName(p[k]);
    const rm=i>1?`<button type="button" class="link" data-qw-png-remove="${card}:${i}" aria-label="Remove picture ${i}">Remove</button>`:'';
    return `<div class="bfx-qw-png" data-qw-png="${card}:${i}">${src?`<img src="${esc(src)}" alt="">`:'<i class="bfx-ph"></i>'}<small>${esc(nm||('Picture '+i))}</small>${rm}</div>`; }).join('');
  const next=filled.indexOf(false)+1;
  const add=count<MAX&&next>1?`<button type="button" class="btn sm" data-qw-png-add="${card}:${next}" aria-label="Add another PNG" title="Add another PNG (up to ${MAX})">+</button>`:'';
  const how=card==='marbles'?'Each picture is its own set of marbles (one more layer each).':'Each picture gets an even share of the confetti.';
  const err=errs[card]?`<p class="msg bfx-lib-err" role="alert" data-qw-err="${card}"><span>${esc(errs[card])}</span></p>`:'';
  return `<div class="bfx-sec bfx-qw-pngs" data-qw-pngs="${card}"><div class="bfx-st">Your PNGs <span class="bfx-cap">${count} of ${MAX}</span></div><div class="bfx-qw-row">${tiles}${add}</div><div class="bfx-cap">${how}</div>${err}</div>`; }
async function pickExtra(card, i){
  const m=M(); if(!m||!m.bridge||!m.bridge.pickShapePng) return;
  delete errs[card];
  let r; try{ r=await m.bridge.pickShapePng(card+':'+i); }catch(e){ r={ok:false,error:String(e&&e.message||e)}; }   // 1.9.1: a no with a reason comes as an error (app.js wrapQt)
  if(!r||r.cancelled) return;
  if(r.ok&&r.file){
    urls[card][i]=r.file.url||''; paths[card][i]=String(r.file.path||'').trim(); names[card][i]=r.file.name||'';
    if(api&&api.writeKey) await api.writeKey(r.key||pngKeys(card)[i-1], r.file.path||'');
    else if(m.setParam) m.setParam(r.key||pngKeys(card)[i-1], r.file.path||'', {final:true}); }
  else if(r.error) errs[card]=String(r.error);
  if(api&&api.render) api.render(); }
async function removeExtra(card, i){
  delete urls[card][i]; delete paths[card][i]; delete names[card][i]; delete errs[card];
  if(api&&api.writeKey) await api.writeKey(pngKeys(card)[i-1], '');
  else { const m=M(); if(m&&m.setParam) m.setParam(pngKeys(card)[i-1], '', {final:true}); }
  if(api&&api.render) api.render(); }
async function onClick(e){
  const t=e.target&&e.target.closest&&e.target.closest('[data-qw-style],[data-qw-png-add],[data-qw-png-remove]');
  if(!t||!t.closest('#bfx')||(document.body&&document.body.classList.contains('bfx-busy'))) return;
  e.preventDefault(); e.stopPropagation();
  if(t.dataset.qwStyle){ const pairs=stylePairs(t.dataset.qwStyle); if(pairs.length&&api&&api.writeMany) await api.writeMany(pairs); return; }
  const spec=String(t.dataset.qwPngAdd||t.dataset.qwPngRemove||'').split(':'), card=spec[0], i=+spec[1];
  if((card!=='marbles'&&card!=='confetti')||!(i>=1&&i<=MAX)) return;
  if(t.dataset.qwPngAdd) await pickExtra(card, i); else await removeExtra(card, i); }
function init(a){ api=a||null; if(!init.wired&&typeof document!=='undefined'){ init.wired=true; document.addEventListener('click', onClick, true); } return true; }
window.MMQuickWins={init, sparkStyleRow, styleOf, stylePairs, STYLES, MAX, pictures, slots, marbleExtra, confettiPictures, pngStrip, pngKeys, urls, thumbOf, restore};
})();
