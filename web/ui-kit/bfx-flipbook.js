/* Animated cutouts (modmaker/bfx_flipbook.py): the "Animation" part of the Confetti card, under Your PNGs. On the regrouped pages
   (library-picker.js) Marbles play it too: one animation per pack, so a card asks for one with its own name (add, use).
   Two tiles: a GIF or short clip, or a sprite sheet (numbered PNGs too); either takes any drop. Then Speed, Loop | Play once, On | Off. The host does the work and answers
   getPluginInfo().bfxFlipbook; this file draws the choices, sends the drops and gives the preview the finished animation
   (preview-sim/bfx-flipbook-sim.js). Nothing is drawn unless the host says the feature is on.
   The Smoke and the Flash card of the regrouped pages (modmaker/fx_flipbook.py, two switches of its own) use the same drop, the same reading and
   the same background here; each has its own animation and its own settings: Speed, and the Flash how many. fx(card) = what the host says of it.
   Public: window.MMBfxFlipbook = {init, html, refresh, within, missing, controls, fresh, add, use, picture, plays, fx}. */
'use strict';
(function(){
const MAX_FILES=16, MAX_TOTAL=32*1024*1024, MAX_FILE=8*1024*1024, MAX_ONE=30*1024*1024;      // = bfx_flipbook_sheet.MOST, MAX_*
const TOO_LARGE_ONE='That file is too big (30 MB at most).', ASK=300, ANSWER=60000;
const TILES=[['clip','Upload GIF or clip','GIF, MP4 or WebM, up to 15 seconds'],['sheet','Upload sprite sheet','4 by 4 PNG, or up to 16 numbered PNGs']];
const TOO_LARGE='Those files are too big (8 MB each and 32 MB together at most).';
const tooMany=n=>`That is ${n} pictures. An animation can have 16 at most.`;
let api=null, info=null, fx=null, error='', busy=false, stopped=false, step=null, seen='', asked=0, told=0, floor=null;
const M=()=>window.MM||null;
const UP=()=>!!(window.MMUiPreview&&MMUiPreview.on());
const params=()=>{ const m=M(); return (m&&m.S&&m.S.params)||{}; };
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
/* an answer the app must give within a time: without it the card would stay busy for ever */
const within=(p,ms)=>{ let t=0; return Promise.race([p, new Promise((_ok,no)=>{ t=setTimeout(()=>no(new Error('no answer')),ms); })]).finally(()=>clearTimeout(t)); };
function seg(label, attr, rows, cur){
  return `<span class="bfx-seg" role="group" aria-label="${esc(label)}">${rows.map(([id,text])=>
    `<button type="button" ${attr}="${esc(id)}" aria-pressed="${id===cur}" class="${id===cur?'on':''}">${esc(text)}</button>`).join('')}</span>`; }
const slide=(label,said,attr,most,now,aria,least)=>`<div class="bfx-range"><div class="bfx-row"><span class="bfx-lab">${label}</span><span class="bfx-val">${said}</span></div>`+
    `<div class="bfx-rt"><input type="range" ${attr} min="${least||1}" max="${most}" step="1" value="${now}" aria-label="${aria}"></div></div>`;
const pace=v=>v+' a second', count=v=>v+(+v===1?' flash':' flashes');
function settings(){
  return slide('Speed',pace(info.fps),'data-bf-fps="1"',60,info.fps,'Pictures a second')+
    `<div class="bfx-row">${seg('When it ends','data-bf-play',[['loop','Loop'],['once','Play once']],info.play)}</div>`+
    (info.tip?`<div class="bfx-cap" role="status">${esc(info.tip)}</div>`:''); }
const background=(i,card)=>`<div class="bfx-row"><span class="bfx-lab">Background</span>${seg('Background',(card?`data-bf-card="${card}" `:'')+'data-bf-back',[['off','Off'],['black','Remove black'],['green','Remove green']],i.back)}</div>`+
      (i.backNote?`<div class="bfx-cap" role="status">${esc(i.backNote)}</div>`:'');
const progress=()=>`<div class="bfx-row bfx-busy"><span class="bfx-cap" role="status">${esc((step&&step.text)||'Reading the pictures…')}</span><button type="button" class="link" data-bf-stop="1">Stop</button></div>`;
function html(card){
  if(!info||card!=='confetti') return '';
  const has=info.mode==='on'||info.frames>0||!!params()['bfxfb-count'];
  let h=`<div class="bfx-sec" data-bf="1"><div class="bfx-st">Animation <small>Beta</small></div>`;
  if(has) h+=`<div class="bfx-row">${seg('Confetti animation','data-bf-mode',[['off','Off'],['on','On']],info.mode)}</div>`;
  if(info.mode==='on'){
    if(info.note) h+=`<div class="bfx-why" role="alert">${esc((window.MMAnimNametag&&window.MMAnimNametag.lost&&window.MMAnimNametag.lost())||info.note)}</div>`;
    else if(!info.active) h+='<div class="bfx-why" role="status">Confetti draws another picture now, so this is not playing. Add the pictures again to use them.</div>';
    else h+=`<div class="bfx-cap" role="status"><b>${info.frames} pictures.</b> The first one is Your PNG above.</div>`+settings();
    if(info.solid&&!busy) h+=background(info); }
  if(window.MMAnimNametag) h+=window.MMAnimNametag.html();   // the "Name tag" tile (anim-nametag.js), when the host has it on
  if(busy) h+=progress();
  else if(!has||info.mode==='on')
    h+=`<div class="bfx-up">${TILES.map(([id,name,what])=>`<div class="drop dz" data-bf-drop="${id}" role="button" tabindex="0" aria-label="${name}"><span class="dz-t"><b>${name}</b><small>${what}</small></span></div>`).join('')}</div>`;
  return h+(error?`<div class="bfx-why" role="alert">${esc(error)}</div>`:'')+'</div>'; }
/* what the animation is made of: when any of it changes (another shape or colour, Undo, a loaded design) the host is asked again */
function mark(){ const p=params();
  return ['bfxfb-mode','bfxfb-marbles','bfxfb-item','bfxfb-play','bfxfb-fps','bfxfb-frames','bfxfb-count','bfxfb-back','hs-confetti-lib','hs-confetti-png','hs-confetti-colour-mode',
    'hs-confetti-cmode','hs-confetti-cycle','hs-confetti-blink','hs-confetti-wobble','hs-confetti-move','hs-confetti-motion','hs-confetti-gravity','hs-confetti-speed','tagfb-mode','sign-on','tagname-mode','tagname-made','tagclip-source','tagclip-made','tagclip-back','tagclip-plays',
    'm3d-shape','m3d-move','c3d-shape'].concat(['lib','png','colour-mode','mode','colour','colour2','colour3','colour-kind','cmode','cycle','blink','strobe','stay','fade'].map(k=>'hs-marbles-'+k))
    .concat(FX.filter(c=>fx&&fx[c]).flatMap(c=>p[c+'fb-mode']==='on'?ASKS[c]:[c+'fb-mode'])).map(k=>p[k]==null?'':String(p[k])).join('|'); }
/* Smoke and Flash: what the host's word on an animation in use depends on, and what a pick changes besides its own settings */
const FX=['smoke','flash'], FX_KEYS=/^((smoke|flash)fb-|texlib-(smoke|flash)$|hs-smoke-ring$|hs-flash-(texture|png)$)/;
const ASKS={smoke:['texlib-smoke','hs-smoke-ring','colour-smoke','smoke-colour-mode','smoke-gradient','hs-smoke-morph','hs-smoke-morph-end','wizard-smoke','smoke-on','fx-effect'],
  flash:['texlib-flash','hs-flash-texture','hs-flash-png','colour-flash','hs-flash-brief','flash-size','wizard-flash','step-flash','hs-firework','hs-firework-model']};
FX.forEach(c=>{ ASKS[c]=ASKS[c].concat(['','-b','-c','-speed'].map(x=>'hs-'+c+'-cmode'+x),['mode','item','frames','back','fps','colour','pieces','opacity'].map(k=>c+'fb-'+k)); });
function still(card){ const T=window.MMTextureLib, Q=window.MMQuickWins; try{ return (T&&T.pngUrl&&T.pngUrl(card))||(Q&&Q.thumbOf&&Q.thumbOf(card,1))||''; }catch(e){ return ''; } }
/* the cards that play it now, as the design says */
const plays=card=>FX.includes(card)?!!(fx&&fx[card])&&fx[card].mode==='on':!!info&&(card==='marbles'?!!info.marbles:info.mode==='on');
const played=i=>{ const c=i&&FX.find(c=>i[c]&&i[c].playing); return c?i[c].sheetUrl:''; };          // the sheet the Smoke or the Flash draws
const tagOn=()=>!!(window.MMAnimNametag&&window.MMAnimNametag.tag&&window.MMAnimNametag.tag());
async function refresh(play){
  const m=M(), sim=window.MMBfxFlipbookSim; seen=mark();
  if(!m||!m.bridge||typeof m.bridge.getPluginInfo!=='function') return null;
  const turn=++asked; let got=null, two=null, ground=null; const over=tagOn();
  try{ const r=await m.bridge.getPluginInfo(); if(r&&r.on&&r.on.confettiFloor===true&&r.confettiFloor) ground=r.confettiFloor.floor||[]; got=r&&r.on&&r.on.bfxFlipbook===true&&r.bfxFlipbook?r.bfxFlipbook:null; if(got&&UP()&&r.on.fxFlipbook===true) two=r.fxFlipbook||null; if(window.MMAnimNametag) window.MMAnimNametag.take(r,api); }catch(e){ got=null; }
  if(turn!==asked) return info;                 // a newer question is out: its answer counts
  const was=info, had=fx; info=got; fx=two; told=turn; if(!had!==!fx) seen=mark();
  if((fx||had)&&window.MMFxFlipbookSim) window.MMFxFlipbookSim.set(fx);
  const moved=JSON.stringify(ground)!==JSON.stringify(floor); floor=ground;
  if(sim){ sim.set(info, still('confetti'), still('marbles')); sim.setFloor(floor); }       // still Confetti at the floor: its own switch (confetti_floor.py)
  if(moved&&!was&&!info) try{ if(m.preview&&m.preview.dirty) m.preview.dirty(); }catch(e){}
  if(!was&&!info){ if(over||tagOn()) if(api&&api.render) api.render(); return null; }     // the pieces are not in this build; the name tag above the head may be
  if(api&&api.render) api.render();
  try{ if(m.preview&&m.preview.dirty) m.preview.dirty(); }catch(e){}
  if(play!==false&&((was&&was.sheetUrl)!==(info&&info.sheetUrl)||played(had)!==played(fx))&&m.replay) Promise.resolve(m.replay()).catch(()=>{});
  away(); return info; }
/* A design from another PC may name an animation of our server that is not on this one yet: it comes by itself, one at a time. When it cannot
   be had the card says why, and it is asked for again a minute later at the earliest. */
const sent=new Map();
async function away(){ if(busy) return; const one=[[info&&(info.mode==='on'?'confetti':'marbles'),info&&info.load]].concat(FX.map(c=>[c,fx&&fx[c]&&fx[c].load])).find(([c,id])=>id&&!(Date.now()-sent.get(c+id)<60000)); if(!one) return;
  sent.set(one.join(''),Date.now()); await use(one[0],'load:'+one[1]); const A=window.MMAnimLibrary; if(A&&A.more) A.more(FX.includes(one[0])?one[0]:'',false,true); }
async function write(k, v){ error=''; if(api&&api.writeKey) await api.writeKey(k,v); await refresh(); }
async function answer(ask, wait){
  if(busy) return; busy=true; stopped=false; error=''; step=null; if(api&&api.render) api.render();
  let r=null;
  try{ r=await (wait?ask():within(ask(),ANSWER));
    if(stopped&&r&&r.working) stop();              // pressed before the app had begun
    while(r&&r.working){ const text=step&&step.text; step=r; if(r.text!==text&&api&&api.render) api.render();
      await new Promise(go=>setTimeout(go,ASK)); r=await within(window.MM.bridge.cutoutImport(),ANSWER); }
  }catch(e){ r=(e&&e.data)||null; if(!r) stop(); }          // app.js turns a refusal into an error that carries it
  busy=false; step=null;
  if(!r||r.ok===false) error=(r&&(r.error||r.reason))||'Those pictures could not be added. Try again.';
  else if(FX.includes(r.card)){ await hear(r); if(r.params) await api.writeKey(r.card+'fb-mode','on'); }      // with a setting it gets, the app works its part of the preview out again
  else if(r.still){ await hear(r); const T=window.MMTextureLib, p=params();
    if(T&&T.given) [['confetti','bfxfb-mode'],['marbles','bfxfb-marbles']].forEach(([card,on])=>{ if(card==='confetti'&&!r.params||p[on]==='on') T.given(card, r.still.url, r.still.name, r.still.path); }); }
  await refresh(); if(api&&api.render) api.render(); return r; }
/* The app changed settings of its own: the page takes them over. The regrouped pages ask for all of them, so that they know what the
   design holds (is there an animation, which library item) also when neither card plays it. */
async function hear(r){ const m=M(), p=params(); let now=r.params||null;
  if(UP()) try{ const h=await m.bridge.getParams(), keys=FX.includes(r.card)?FX_KEYS:/^(bfxfb-|hs-(marbles|confetti)-)/; now=Object.fromEntries(Object.entries(h).filter(([k,v])=>keys.test(k)&&JSON.stringify(v)!==JSON.stringify(p[k]))); }catch(e){}
  if(now&&Object.keys(now).length&&m.applyParams) m.applyParams(now,true); }
const read=f=>new Promise((ok,no)=>{ const rd=new FileReader(); rd.onload=()=>ok({name:f.name,dataUrl:String(rd.result||'')}); rd.onerror=no; rd.readAsDataURL(f); });
async function add(list, card){
  const files=[...(list||[])]; if(!files.length) return;
  const total=files.reduce((n,f)=>n+(f.size||0),0);
  const refused=files.length>MAX_FILES?tooMany(files.length):files.length===1?(total>MAX_ONE?TOO_LARGE_ONE:''):total>MAX_TOTAL||files.some(f=>(f.size||0)>MAX_FILE)?TOO_LARGE:'';
  if(refused){ error=refused; if(api&&api.render) api.render(); return; }
  await answer(async()=>{ const got=await Promise.all(files.map(read)); return stopped?{ok:true,cancelled:true}:window.MM.bridge.addCutoutFrames(card?got.map(f=>({...f,card})):got); }); }
/* what the app has already: the design's own animation ("mine"), or an item of the library */
function use(card, item, name){ return answer(()=>window.MM.bridge.addCutoutFrames([{card,item,name:name||''}])); }
/* a still PNG, ready to be the card's own picture: {path, url, name}, or null (problem() says why, "" = Stop). The design is the caller's. */
async function picture(file, card){
  const r=await answer(async()=>{ const got=await read(file); return stopped?{ok:true,cancelled:true}:window.MM.bridge.addCutoutFrames([{...got,card,item:'png'}]); }); return (r&&r.picture)||null; }
function pick(kind){ return answer(()=>window.MM.bridge.pickCutoutFrames(kind), true); }      // the file window may stay open
function stop(){ stopped=true; try{ Promise.resolve(window.MM.bridge.stopCutoutImport()).catch(()=>{}); }catch(e){} }
/* the Library (library-picker.js): what an animation in use needs on the card. Its tiles, progress and Stop are in the Library. */
const both=()=>plays('confetti')&&plays('marbles')&&params()['hs-confetti']===true&&params()['hs-marbles']===true;
function controls(card, quiet){          // quiet: the card's drop box says how far a file is
  if(!plays(card||'confetti')) return '';
  const mine=FX.includes(card)?fx[card]:null, i=mine||info;
  return `<div class="bfx-sec" data-bf="1">`+(i.note?`<div class="bfx-why" role="alert">${esc(i.note)}</div>`:mine?own(mine,card):settings())+
    (!mine&&both()?'<div class="bfx-cap" data-bf-both="1">Confetti and Marbles play the same animation.</div>':'')+
    (i.solid&&!busy?background(i,mine&&card):'')+(busy&&!quiet?progress():'')+(error?`<div class="bfx-why" role="alert">${esc(error)}</div>`:'')+'</div>'; }
const own=(i,card)=>slide('Speed',pace(i.fps),`data-bf-fps="${card}"`,i.fpsMost,i.fps,'Pictures a second')+(i.pieces?slide('Amount',count(i.pieces),`data-bf-pieces="${card}"`,i.piecesMost,i.pieces,'How many flashes'):'')+(i.opacity?slide('Opacity',i.opacity+'%',`data-bf-opacity="${card}"`,100,i.opacity,'Opacity',i.opacityLeast):'');
const at=(e,sel)=>{ const t=info&&e.target&&e.target.closest?e.target.closest(sel):null; return t&&t.closest('#bfx')?t:null; };
function onClick(e){
  const b=at(e,'[data-bf-mode],[data-bf-play],[data-bf-drop],[data-bf-stop],[data-bf-back]'); if(!b||b.disabled) return;
  const d=b.dataset; if(!d.bfDrop&&!d.bfMode&&!d.bfPlay&&!d.bfStop&&!d.bfBack) return;
  e.preventDefault(); e.stopPropagation();
  if(d.bfStop) return void stop();
  if(busy) return;
  if(d.bfDrop) return void pick(d.bfDrop);
  if(d.bfBack&&d.bfCard) return void (fx&&fx[d.bfCard]&&d.bfBack!==fx[d.bfCard].back&&use(d.bfCard,`back-${d.bfBack}:${fx[d.bfCard].source}`));
  if(d.bfBack) return void (d.bfBack!==info.back&&answer(()=>window.MM.bridge.cutoutBackground(d.bfBack)));
  if(d.bfMode) return void write('bfxfb-mode',d.bfMode);
  write('bfxfb-play',d.bfPlay); }
function onSlide(e){
  const b=at(e,'[data-bf-fps],[data-bf-pieces],[data-bf-opacity]'); if(!b||!(b.dataset.bfFps||b.dataset.bfPieces||b.dataset.bfOpacity)) return;
  const many=b.dataset.bfPieces, seen=b.dataset.bfOpacity, card=many||seen||b.dataset.bfFps, row=b.closest('.bfx-range'), v=row&&row.querySelector?row.querySelector('.bfx-val'):null; if(v) v.textContent=many?count(b.value):seen?b.value+'%':pace(b.value);
  if(e.type!=='change') return;
  e.stopPropagation(); write((FX.includes(card)?card:'bfx')+(many?'fb-pieces':seen?'fb-opacity':'fb-fps'), +b.value); }
function onKey(e){ if((e.key==='Enter'||e.key===' ')&&e.target&&e.target.dataset&&e.target.dataset.bfDrop&&at(e,'[data-bf-drop]')){ e.preventDefault(); if(!busy) pick(e.target.dataset.bfDrop); } }
function onDrag(e){ const z=at(e,'[data-bf-drop]');
  document.querySelectorAll('[data-bf-drop].over').forEach(x=>{ if(x!==z||e.type==='drop') x.classList.remove('over'); });
  if(!z||!z.dataset.bfDrop) return; e.preventDefault();
  if(e.type!=='drop'){ z.classList.add('over'); return; }
  e.stopPropagation(); if(!busy) add(e.dataTransfer&&e.dataTransfer.files); }
/* Another design is open. The host says nothing about an animation that design does not have, and the page would go on with the last one's
   (a shape: marble-3d.js; the name tag's go with it, as in missing). */
const LEFT=/^(bfxfb|tagname|tagclip|smokefb|flashfb)-/;
async function opened(){ const p=params(), was={...p}; if(!Object.keys(p).some(k=>LEFT.test(k))) return; let now=null; try{ now=await M().bridge.getParams(); }catch(e){}
  if(now) Object.keys(p).forEach(k=>{ if(LEFT.test(k)&&now[k]==null&&p[k]===was[k]) delete p[k]; });      // what was picked meanwhile stays
  if(api&&api.render) api.render(); await refresh(); }
function init(a){
  api=a||null;
  if(!init.wired&&typeof document!=='undefined'&&document.addEventListener){ init.wired=true;
    document.addEventListener('click',onClick,true); document.addEventListener('keydown',onKey,true);
    ['input','change'].forEach(t=>document.addEventListener(t,onSlide,true));
    ['dragenter','dragover','drop'].forEach(t=>document.addEventListener(t,onDrag,true));
    const m=M(); let wait=0;
    if(m&&m.hook) m.hook('derived',()=>{ if(!info&&!floor&&!tagOn()||mark()===seen) return; clearTimeout(wait); wait=setTimeout(()=>{ if(mark()===seen) return; if(!busy) error=''; if(window.MMAnimNametag&&window.MMAnimNametag.hush) window.MMAnimNametag.hush(); refresh(); },150); });
    if(m&&m.hook) m.hook('designLoaded',opened); }
  return refresh(false); }
/* Undo of a loaded design (app.js): what the design before did not have goes back to off */
function missing(prev){ const p=params(), out={}; [['bfxfb-mode','off'],['bfxfb-marbles','off'],['smokefb-mode','off'],['flashfb-mode','off'],['tagname-mode','still'],['tagclip-source','text'],['c3d-shape','off']].forEach(([k,off])=>{ if(p[k]!=null&&p[k]!==off&&!(k in prev)) out[k]=off; }); return out; }
window.MMBfxFlipbook={init, html, refresh, within, missing, controls, tiles:TILES, info:()=>info, fx:card=>(fx&&fx[card])||null, fresh:()=>told===asked&&mark()===seen, add, use, picture, plays, pick, busy:()=>busy, text:()=>(step&&step.text)||'Reading the pictures…', problem:()=>error, clear(){ error=''; },
  stop};
})();
