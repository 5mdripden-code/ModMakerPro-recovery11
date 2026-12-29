/* 3D name tag (modmaker/nametag_3d.py): the "3D name tag" part of the Name tag step, under "Your tag".
   Off | Plaque | Block letters, the name, size, colors, thickness and the spin. The host builds the model and answers
   getPluginInfo().nametag3d with a front and a turned picture of it; this file draws the choices. The name starts as the
   one typed in "Type a name". Nothing is drawn unless the host says the feature is on.
   Public: window.MMNametag3d = {init, html, refresh, empty, moves, spins}. */
'use strict';
(function(){
// = nametag_3d.SIZE_RANGE, THICK_RANGE, SPEED_RANGE (tests/test_189_nametag_3d.py keeps them equal)
const RANGES={'tag3d-size':[14,40],'tag3d-thick':[2,10],'tag3d-speed':[45,360]};
const STEPS={'tag3d-size':1,'tag3d-thick':1,'tag3d-speed':15};
const COLOURS=[['ink','Text'],['plate','Plate'],['side','Sides']];
let api=null, info=null, seen='', asked=0;
const M=()=>window.MM||null;
const params=()=>((M()&&M().S)||{}).params||{};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const label=(k,v)=>k==='tag3d-speed'?`${(v/360).toFixed(2)} turns/s`:`${v} cm`;
function seg(name, attr, rows, cur){
  return `<span class="bfx-seg" role="group" aria-label="${esc(name)}">${rows.map(([id,text])=>`<button type="button" ${attr}="${esc(id)}" aria-pressed="${id===cur}" class="${id===cur?'on':''}">${esc(text)}</button>`).join('')}</span>`; }
function slider(k, name, v){
  const r=RANGES[k];
  return `<div class="bfx-range"><div class="bfx-row"><span class="bfx-lab">${esc(name)}</span><span class="bfx-val" data-n3-shown="${k}">${esc(label(k,v))}</span></div>`+
    `<div class="bfx-rt"><input type="range" data-n3-key="${k}" min="${r[0]}" max="${r[1]}" step="${STEPS[k]}" value="${v}" aria-label="${esc('3D name tag '+name.toLowerCase())}"></div></div>`; }
/* The Movement of a hovering 3D model, here and for the shape above the head (marble-3d.js): one flat list in the flat tag's own picker
   (motion-browser.js), which stays open while the movements are clicked through. Names, order and sentences come from the host (hover_3d.py). */
function moves(list, cur, key, slot){ if(!list||!list.length) return '';
  const row=`<label class="bfx-row"><span class="bfx-lab">Movement</span><select data-plain-move-select="3d" ${key} aria-label="Movement">${list.map(m=>`<option value="${esc(m.id)}" data-desc="${esc(m.says)}"${m.under?` data-under="${esc(m.under)}"`:''}${m.id===cur?' selected':''}>${esc(m.label)}</option>`).join('')}</select></label>`;
  return window.MMMotionBrowser?MMMotionBrowser.card(row,{card:'hover3d',slot,title:'Movement'}):row; }
/* Spin and its speed, for the movements they count in. The others say what comes of it and keep the room, so nothing jumps between two clicks. */
const STILL='Without spin it always faces the same way, so you can see it from the side.';
function spins(list, cur, on, spin, speed, below){ const m=(list||[]).find(x=>x.id===cur), counts=!m||m.spin, still=m&&m.still||STILL;   // still: 1.9.3, on the ground (ground_3d.OWN)
  return `<div style="display:grid;gap:inherit;margin-bottom:${below||0}px"><div class="n3-spin" style="grid-area:1 / 1;display:flex;flex-direction:column;gap:inherit${counts?'">':';visibility:hidden" aria-hidden="true" inert>'}${spin}${on?speed:`<div class="bfx-cap">${still}</div>`}</div>`+
    `${counts?'':`<div class="bfx-cap" style="grid-area:1 / 1">${still}</div>`}</div>`; }
function body(){
  const plaque=info.style==='plaque';
  let h=`<div class="bfx-row"><span class="bfx-lab">Name</span><input class="field n3-name" data-n3-key="tag3d-text" value="${esc(info.text)}" maxlength="24" spellcheck="false" autocomplete="off" aria-label="Name on the 3D tag"></div>`;
  if(info.note) h+=`<div class="bfx-why" role="alert">${esc(info.note)}</div>`;
  if(info.frontUrl) h+=`<div class="n3-pics"><img src="${esc(info.frontUrl)}" alt="The 3D name tag from the front"><img src="${esc(info.sideUrl)}" alt="The 3D name tag turned"></div>`;
  if(info.frontUrl&&info.letterCm<info.size) h+=`<div class="bfx-cap">This name is long, so its letters are ${esc(info.letterCm)} cm high.</div>`;
  if(plaque) h+=`<div class="bfx-row"><span class="bfx-lab">Font</span><select class="field n3-font" data-n3-key="tag3d-font" aria-label="Font">${(info.fonts||[]).map(f=>`<option value="${esc(f.id)}"${f.id===info.font?' selected':''}>${esc(f.label)}</option>`).join('')}</select></div>`;
  h+=`<div class="bfx-row"><span class="bfx-lab">Colors</span><span class="n3-cols">${COLOURS.map(([id,name])=>`<label class="bfx-cin"><input type="color" data-n3-key="tag3d-${id}" value="${esc(String(info[id]||'').toLowerCase())}" aria-label="${esc(name)} color"><span>${esc(name)}</span></label>`).join('')}</span></div>`;
  h+=slider('tag3d-size','Size',info.size)+slider('tag3d-thick','Thickness',info.thick);
  h+=moves(info.moves,info.move,'data-n3-key="tag3d-move"','tag');
  h+=spins(info.moves,info.move,info.spin,`<div class="bfx-row"><span class="bfx-lab">Spin</span>${seg('Spin','data-n3-spin',[['1','On'],['0','Off']],info.spin?'1':'0')}</div>`,slider('tag3d-speed','Spin speed',info.speed));
  return h+'<div class="bfx-cap">It takes the place of a flat tag, and needs no picture. It stays for 3 seconds. From one side the name reads backwards, as it does in the game. The light in the game can differ from the kill preview. The flat tag\'s own Movement, Size and Stick to head do not change it.</div>'; }
function html(){
  if(!info||params()['sign-on']===false) return '';
  const cur=info.on?info.style:'off';
  return `<div class="bfx-sec" data-n3="1"><div class="bfx-st">3D name tag <small>Beta</small></div><div class="bfx-row">${seg('3D name tag','data-n3-style',[['off','Off']].concat(info.styles.map(s=>[s.id,s.label])),cur)}</div>${info.on?body():''}</div>`; }
const mark=()=>{ const p=params(); return Object.keys(p).filter(k=>/^(tag3d-|fw-|sign-(on|height)|timing-rise|motion-preset|m3d-(move|shape|model|turn|hover-))/.test(k)).sort().map(k=>k+'='+p[k]).join('|'); };
async function refresh(){
  const m=M(), sim=window.MMNametag3dSim; seen=mark();
  if(!m||!m.bridge||typeof m.bridge.getPluginInfo!=='function') return null;
  const turn=++asked; let got=null;
  try{ const r=await m.bridge.getPluginInfo(); got=r&&r.on&&r.on.nametag3d===true&&r.nametag3d?r.nametag3d:null; }catch(e){ got=null; }
  if(turn!==asked) return info;                 // a newer question is out: its answer counts
  const was=info; info=got;
  if(!was&&!info) return null;                  // not in this build
  if(sim) sim.set(info);
  if(api&&api.render) api.render();
  try{ if(m.preview&&m.preview.dirty) m.preview.dirty(); }catch(e){}
  if(was&&info&&was.move!==info.move&&m.replay) Promise.resolve(m.replay()).catch(()=>{});      // another movement: shown from its start
  return info; }
async function write(rows){ for(const [k,v] of rows){ if(api&&api.writeKey) await api.writeKey(k,v); } await refresh(); }
/* "Type a name" already has a name and a font: start from them */
function typed(){
  const t=document.getElementById('sign-text'), f=document.querySelector('#sign-font [aria-checked="true"]'), name=t?t.value.trim():'';
  return name?[['tag3d-text',name]].concat(f&&f.dataset.font?[['tag3d-font',f.dataset.font]]:[]):[]; }
const at=(e,sel)=>{ const t=e.target&&e.target.closest?e.target.closest(sel):null; return t&&t.closest('#bfx')?t:null; };
function onClick(e){
  const b=at(e,'[data-n3-style],[data-n3-spin]'); if(!b||!info) return;
  e.preventDefault(); e.stopPropagation();
  if(b.dataset.n3Spin) return void write([['tag3d-spin',b.dataset.n3Spin==='1']]);
  const style=b.dataset.n3Style;
  if(style==='off') return void write([['tag3d-on',false]]);
  start(style); }
function onInput(e){
  const t=at(e,'[data-n3-key]'), shown=t&&document.querySelector(`[data-n3-shown="${t.dataset.n3Key}"]`);
  if(shown) shown.textContent=label(t.dataset.n3Key,+t.value); }
function onChange(e){
  const t=at(e,'[data-n3-key]'); if(!t) return;
  e.stopPropagation();
  const k=t.dataset.n3Key; write([[k, RANGES[k]?+t.value:t.type==='color'?t.value.toUpperCase():t.value]]); }
function onKey(e){ if(e.key==='Enter'&&at(e,'[data-n3-key="tag3d-text"]')) e.target.blur(); }
function init(a){
  api=a||null;
  if(!init.wired&&typeof document!=='undefined'&&document.addEventListener){ init.wired=true;
    document.addEventListener('click',onClick,true); document.addEventListener('input',onInput,true);
    document.addEventListener('change',onChange,true); document.addEventListener('keydown',onKey,true);
    const m=M(); let wait=0;
    if(m&&m.hook) m.hook('derived',()=>{ if(!info||mark()===seen) return; clearTimeout(wait); wait=setTimeout(()=>{ if(mark()!==seen) refresh(); },150); }); }
  return refresh(); }
/* the Library (library-picker.js): a style picked there, and the settings without the Off | Plaque | Block letters row */
const start=style=>write((info.text?[]:typed()).concat([['tag3d-style',style],['tag3d-on',true]]));
const controls=()=>info&&info.on?`<div class="bfx-sec" data-n3="1">${body()}</div>`:'';
/* On, with no name on it and no picture: the host refuses such an export (nametag_3d.missing) */
const empty=()=>{ const s=((M()&&M().S)||{}).sign; return !!(info&&info.on&&!info.text&&params()['sign-on']!==false&&!(s&&(s.name||s.rawUrl||s.cutoutUrl))); };
window.MMNametag3d={init, html, refresh, empty, start, controls, moves, spins, info:()=>info};
})();
