/* UI preview (modmaker/ui_preview.py, flag uiPreview): what the regrouped pages of the UI flow audit share. On since 1.9.1 (product_config.json app191.uiPreview);
   off, every function here answers as if it were not on the page.

   1. One "stays open" rule for every list, picker and box that shows in the live preview: LAYERS. A pick never closes one. A click
      outside, Escape (wherever the focus is) or Done does, the pick is kept, and the focus goes back to what opened it.
   2. A <select> opens our own list (Windows' own closes on every pick); a <input type=color> opens our own color box. Both write into
      the same element and fire its own events, so no card knows the difference.
   3. The libraries sit over the controls' side, so the live preview stays in view.
   4. The words of the cards, and the closed "More" fold.
   Public: window.MMUiPreview. The Name tag step is in ui-preview-tag.js. */
'use strict';
(function(){
let on=false, api=null, cfg={};
const W=window, D=document, $=id=>D.getElementById(id), M=()=>W.MM||null;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const seen=e=>!!(e&&e.isConnected&&e.getClientRects().length), hit=(t,sel)=>!!(t&&t.closest&&t.closest(sel));
const fire=(e,type)=>e.dispatchEvent(new Event(type,{bubbles:true}));
/* an element that a redraw may replace: found again by its id or its data-* (the same place in the list, if there are several) */
function handle(el){
  const attrs=[...el.attributes].filter(a=>/^data-/.test(a.name)&&!/^data-(hexv|boxes|mm)/.test(a.name));
  const sel=el.id?'#'+CSS.escape(el.id):el.tagName.toLowerCase()+attrs.map(a=>`[${a.name}="${CSS.escape(a.value)}"]`).join('');
  const all=()=>[...D.querySelectorAll(sel)], at=Math.max(0,all().indexOf(el));
  return ()=>seen(el)?el:all()[at]||all()[0]||null; }

/* ---------------------------------------------------------------- 1. what is open, topmost first */
let list=null, from={}, by={}, clicks=0;           // from: what opened each layer; by: with which click
const LAYERS=[
  {id:'list', open:()=>!!list, inside:t=>hit(t,'#uip-list')||t===list.el(), close:()=>closeList()},
  {id:'color', open:()=>!!$('pop-colour')&&!$('pop-colour').hidden, inside:t=>hit(t,'#pop-colour')||hit(t,'[data-cw],.crow')||!!t&&t.type==='color', close:()=>M().closeWheel(true)},
  {id:'library', open:()=>!!$('txl-modal'), inside:t=>hit(t,'#txl-modal .txl-card')||hit(t,'[data-txl-open]'), close:()=>W.MMTexlib.close()},
  {id:'moves', open:()=>!!(W.MMMotionBrowser&&W.MMMotionBrowser._ui.open), inside:t=>hit(t,'[data-mb-panel],[data-mb-open]'),
    opener:()=>D.querySelector(`[data-mb-row="${CSS.escape(W.MMMotionBrowser._ui.open)}"] [data-mb-open]`), close:()=>W.MMMotionBrowser.close(W.MMMotionBrowser._ui.open,false)},
  {id:'options', open:()=>!!$('bfx-pvo')&&!$('bfx-pvo').hidden, inside:t=>hit(t,'#bfx-pvo,#bfx-pvo-btn'), opener:()=>$('bfx-pvo-btn'), close(){ $('bfx-pvo').hidden=true; $('bfx-pvo-btn').setAttribute('aria-expanded','false'); }},
  {id:'start', open:()=>!!$('bfx-pop-start')&&!$('bfx-pop-start').hidden, inside:t=>hit(t,'#bfx-pop-start,#bfx-start'), opener:()=>$('bfx-start'), close:()=>api&&api.closeStart&&api.closeStart()}];
const OPENERS='[data-mb-open],[data-txl-open],[data-cw],.crow,select,input[type=color],[aria-haspopup],button';
function shut(L,refocus){ const get=from[L.id], back=(L.opener&&L.opener())||(get&&get()); L.close();
  if(refocus&&back) setTimeout(()=>{ const a=D.activeElement; if(a&&a!==D.body&&seen(a)&&!hit(a,'#txl-modal,#uip-list,#pop-colour')) return;
    const b=back.isConnected?back:get&&get(); if(b&&b.focus) b.focus({preventScroll:true}); },60); }
/* a dialog of the app or a message is not "outside" */
const apart=t=>hit(t,'.toast,.toasts,#toasts,#dlg-export,dialog,[role=alertdialog],.dlg,.modal');
function onClick(e){
  if(!on) return; const t=e.target; if(!seen(t)) return;        // a pick makes the page press hidden buttons of its own
  if(!apart(t)) for(const L of LAYERS){ if(!L.open()) continue; if(L.inside(t)) break; shut(L,true); }
  const b=t.closest&&t.closest(OPENERS); if(b&&!hit(b,'#uip-list')){ const h=handle(b), n=++clicks, was=LAYERS.filter(L=>L.open()).map(L=>L.id);
    const note=()=>LAYERS.forEach(L=>{ if(L.open()&&was.indexOf(L.id)<0){ was.push(L.id); if(by[L.id]>n) return;      // opened by a click after this one
      by[L.id]=n; from[L.id]=h; if(L.id==='library') dock(); if(L.id==='color') respell($('pop-colour')); } });
    [0,150,500].forEach(ms=>setTimeout(note,ms)); }        // a library opens after the host answered
  if(t.tagName==='SELECT'&&!t.disabled&&!t.multiple&&t.size<2){ e.preventDefault(); if(list&&list.el()===t) closeList(); else openList(t); }
  else if(t.tagName==='INPUT'&&t.type==='color'&&!t.disabled&&M()&&M().openWheel){ e.preventDefault(); e.stopImmediatePropagation(); wheel(t); } }   // app.js closes the box on a click that is not on one of its own swatches
function onDown(e){ if(on&&e.target.tagName==='SELECT'&&!e.target.multiple&&e.target.size<2){ e.preventDefault(); e.target.focus({preventScroll:true}); } }
function onKey(e){
  if(!on) return; const t=e.target;
  if(e.key==='Escape'){ const L=LAYERS.find(x=>x.open()); if(L){ e.preventDefault(); e.stopImmediatePropagation(); shut(L,true); } return; }
  if(t&&t.tagName==='SELECT'&&!list&&/^(Enter| |ArrowDown|ArrowUp)$/.test(e.key)){ e.preventDefault(); e.stopPropagation(); from.list=handle(t); openList(t); return; }
  if(list&&hit(t,'#uip-list')){ const all=[...$('uip-list').querySelectorAll('[role=option]:not([disabled])')], i=all.indexOf(t);
    const n={ArrowDown:i+1,ArrowUp:i-1,Home:0,End:all.length-1}[e.key]; if(n==null) return;
    e.preventDefault(); e.stopPropagation(); const to=all[Math.max(0,Math.min(all.length-1,n))]; if(to) to.focus(); } }

/* ---------------------------------------------------------------- 2. our own list, our own color box */
const nameOf=el=>{ const l=el.closest('label'); return words(el.getAttribute('aria-label')||el.title||l&&l.innerText.trim()||'Color'); };
const rowsOf=el=>[...el.options].map((o,i)=>o.value===''&&/(\u2026|\.\.\.)$/.test(o.text)?'':`<button type="button" class="mi${o.selected?' on':''}" role="option" data-uip-opt="${esc(o.value)}" data-uip-i="${i}" aria-selected="${o.selected}"${o.disabled?' disabled':''}>${esc(o.text)}</button>`).join('');
function openList(el){
  closeList(); list={el:handle(el)}; const box=D.createElement('div'); box.id='uip-list'; box.className='pop menu uip-list';
  box.innerHTML=`<div class="uip-rows" role="listbox" aria-label="${esc(nameOf(el))}">${rowsOf(el)}</div><div class="uip-foot"><button type="button" class="btn sm primary" data-uip-done="1">Done</button></div>`;
  D.body.appendChild(box); box.addEventListener('click',e=>{ if(e.target.closest('[data-uip-done]')){ shut(LAYERS[0],true); return; } const b=e.target.closest('[data-uip-opt]'); if(b) choose(b); });
  place(); const cur=box.querySelector('.on')||box.querySelector('[role=option]'); if(cur){ cur.scrollIntoView({block:'nearest'}); cur.focus({preventScroll:true}); } }
function closeList(){ list=null; const b=$('uip-list'); if(b) b.remove(); }
function place(){ const box=$('uip-list'), el=list&&list.el(); if(!box||!el) return; const r=el.getBoundingClientRect(), h=box.offsetHeight, H=W.innerHeight;
  box.style.minWidth=Math.max(170,r.width)+'px'; box.style.left=Math.max(8,Math.min(r.left,W.innerWidth-box.offsetWidth-8))+'px';
  box.style.top=(r.bottom+6+h<H-8?r.bottom+6:Math.max(48,r.top-6-h))+'px'; }
function choose(b){ const el=list.el(), i=+b.dataset.uipI; if(!el||el.disabled) return closeList();
  el.selectedIndex=i; fire(el,'input'); fire(el,'change');
  const again=()=>{ if(!list) return; const now=list.el(), rows=$('uip-list').querySelector('.uip-rows'); if(!now||now.disabled) return shut(LAYERS[0],true);
    rows.querySelectorAll('[role=option]').forEach(x=>{ const sel=!!(now.options[+x.dataset.uipI]||{}).selected; x.classList.toggle('on',sel); x.setAttribute('aria-selected',String(sel)); }); place(); };
  again(); [150,600,1300].forEach(ms=>setTimeout(again,ms)); }       // the card is drawn again when the host has answered
function wheel(el){
  const h=handle(el), start=String(el.value).toUpperCase(); let now=start; from.color=h;
  const put=(hex,done)=>{ now=String(hex).toUpperCase(); const x=h(); if(!x) return; x.value=now.toLowerCase(); fire(x,'input'); if(done) fire(x,'change'); };
  const spot=seen(el)&&el.offsetWidth>4?el:el.closest('label')||el;
  M().openWheel({key:'uip', title:nameOf(el), anchor:spot, begin(){}, get:()=>now, fresh:()=>false, set:put, cancel(){ if(now!==start) put(start,true); }, keep:()=>now});
  const pop=$('pop-colour'), p=$('panel').getBoundingClientRect(); if(p.width) return;     // else beside the controls of the tab in view
  pop.style.left=Math.max(8,spot.getBoundingClientRect().left-pop.offsetWidth-24)+'px'; }

/* ---------------------------------------------------------------- 3. the libraries on the controls' side */
function dock(){ const modal=$('txl-modal'); if(!on||!modal) return;
  let r=null; for(let x=from.library&&from.library();x&&x!==D.body;x=x.parentElement){ const q=x.getBoundingClientRect(); if(q.width&&q.left<W.innerWidth*.3) break; if(q.width) r=q; }
  const s=[...D.querySelectorAll('.card.pv')].find(seen), sr=s&&s.getBoundingClientRect();
  let left=r?r.left:sr?sr.right+16:W.innerWidth/2, top=Math.max(48,sr?sr.top:r?r.top:60);
  if(sr&&left<sr.right){ if(sr.right<W.innerWidth*.75) left=sr.right+8; else { left=16; top=sr.bottom+8; } }
  modal.style.setProperty('--uip-l',left+'px'); modal.style.setProperty('--uip-t',top+'px'); }

/* ---------------------------------------------------------------- 4. words and folds */
const WORDS=[[/>How many</g,'>Amount<'],[/>How big</g,'>Size<'],[/>(?:How long|Lifetime)</g,'>Life<']];
const spell=s=>s.replace(/\bColour/g,'Color').replace(/\bcolour/g,'color');
/* only what is read: the text between tags, aria-label and title. Never a data-* or an id. */
const respell=box=>{ const w=D.createTreeWalker(box,NodeFilter.SHOW_TEXT); for(let n;n=w.nextNode();) if(spell(n.data)!==n.data) n.data=spell(n.data); };
const words=html=>!on?html:WORDS.reduce((h,[a,b])=>h.replace(a,b),String(html||'')).replace(/>[^<]+</g,spell).replace(/ (?:aria-label|title)="[^"]*"/g,spell).replace(/^[^<]*$/,spell);
/* a card's rows that are not the five everyone uses, in one closed fold. bloodfx-builder.js remembers that it is open. */
const fold=(id,inner)=>on&&inner?`<details class="bfx-fold uip-more" data-fold="uip-${esc(id)}"${api&&api.st&&api.st.fold&&api.st.fold['uip-'+id]?' open':''}><summary>More</summary>${inner}</details>`:inner;
const help=(id,inner)=>on&&inner?`<details class="spk-na uip-help" data-uip-help="${esc(id)}"${help[id]?' open':''}><summary>How it works</summary>${inner}</details>`:inner;

/* ---------------------------------------------------------------- start */
async function init(a){
  api=a||api; const m=M(); if(!m||!m.bridge||typeof m.bridge.getPluginInfo!=='function') return false;
  try{ const r=await m.bridge.getPluginInfo(); on=!!(r&&r.on&&r.on.uiPreview===true); cfg=on&&r.uiPreview||{}; }catch(e){ on=false; }
  D.documentElement.classList.toggle('uip',on);
  if(on&&!init.wired){ init.wired=true;
    W.addEventListener('click',onClick,true); W.addEventListener('mousedown',onDown,true); W.addEventListener('keydown',onKey,true);
    W.addEventListener('resize',()=>{ place(); dock(); }); D.addEventListener('scroll',()=>place(),true);
    D.addEventListener('toggle',e=>{ const id=e.target.dataset&&e.target.dataset.uipHelp; if(id) help[id]=e.target.open; },true); }
  return on; }
W.MMUiPreview={init, on:()=>on, offers:name=>cfg[name]!==false, words, fold, help, dock, api:()=>api};
})();
