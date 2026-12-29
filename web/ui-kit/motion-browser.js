/* 1.8.7 motion browser: one picker for every Movement menu (Sparks, Confetti, Marbles, Smoke) and the Name Tag.
   A compact button shows the motion in use. It opens an inline panel under the control: a search box and one compact grid
   of small tiles with every motion of that effect (1.8.8: one flat list, no groups), one tile per motion (its name, a
   "+N layers" badge when it costs extra layers, a favourite star). Starred motions come first; the order is set when the
   panel opens and stays while it is open. The motion in use is marked and scrolled into view. One line under the grid says what the motion under
   the pointer or the focus does. There are no pictures: the big live preview is the demo.

   It holds no motion table of its own. The list is read each time it is drawn:
   - cards: the options of the Movement <select> the card already makes (MMPlain.moveOptions), so the browser offers
     exactly what the menu offered. The <select> stays on the page, out of sight, and a pick sets its value and fires its
     "change" event: the same path as before (plain-stack.js onChange: layer check, bundle, motion-preset).
   - Name Tag: the rows bloodfx-builder.js passes in from its own GROUPS / LOGO_MOTIONS. A tile is a button with
     data-motion, which the builder's own click handler already picks.
   A sentence comes from the table ("desc") when it has one, else from motion-descriptions.js.

   The whole panel is in the card's HTML every time, hidden while closed. Opening, search and favourites only change
   attributes, so the builder's drawn-HTML patch (bloodfx-builder.js patchNow) stays in step and nothing is re-rendered.

   Try-out: resting on a tile (pointer or arrow keys) plays that motion in the big preview without changing the design,
   where the preview is the page's own sim and for the motions that sim can draw (see canTry). It ends when the pointer or
   focus leaves or the panel closes. Elsewhere resting on a tile only shows its sentence. */
'use strict';
(function(){
const W=window, D=W.document;
const FAV_KEY='mm.motion.favourites';
const ui={open:'', q:{}, first:null, top:0};   // top: how far the open grid is scrolled, put back when the card is drawn again; first: the favourites as they were when the open panel opened, so a star moves nothing under the pointer
const tables={layers:null, moves:null};   // optional tables handed over with tables(); the card rows themselves come from MMPlain.movesOf
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const unesc=s=>String(s==null?'':s).replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&');
const stays=()=>!!(W.MMUiPreview&&W.MMUiPreview.on());      // UI preview: a pick leaves the panel open; ui-preview.js closes it (a click outside, Escape), or Done
const idOf=key=>'mb-p-'+String(key).replace(/[^a-z0-9]+/gi,'-');
function tablesFrom(t){ if(t&&typeof t==='object') Object.keys(t).forEach(k=>{ tables[k]=t[k]; }); }

/* ------------------------------------------------------------ favourites (local storage, like mm.layout) */
let favCache=null;
function favs(){
  if(favCache) return favCache;
  let list=[];
  try{ const raw=W.localStorage&&W.localStorage.getItem(FAV_KEY); const v=raw?JSON.parse(raw):[]; if(Array.isArray(v)) list=v.filter(x=>typeof x==='string'); }catch(e){ list=[]; }
  favCache=list; return list; }
function isFav(scope,id){ return favs().indexOf(scope+':'+id)>=0; }
function toggleFav(scope,id){
  const k=scope+':'+id, list=favs().slice(), i=list.indexOf(k);
  if(i>=0) list.splice(i,1); else list.push(k);
  favCache=list;
  try{ if(W.localStorage) W.localStorage.setItem(FAV_KEY, JSON.stringify(list)); }catch(e){}
  return i<0; }

/* ------------------------------------------------------------ words */
function sentence(s){ s=String(s||'').trim(); if(!s) return ''; s=s.charAt(0).toUpperCase()+s.slice(1); return /[.!?]$/.test(s)?s:s+'.'; }
// The card's own rows, as plain-stack.js gives them: [id, label, group, sentence] with .desc and .layers (1.8.7 motions).
function rowOfMove(card,id){
  const P=W.MMPlain; if(!P||typeof P.movesOf!=='function') return null;
  try{ return (P.movesOf(card)||[]).filter(x=>x&&x[0]===id)[0]||null; }catch(e){ return null; } }
const rowDesc=r=>r?(typeof r.desc==='string'&&r.desc)||(typeof r[3]==='string'&&r[3])||'':'';
function tableDesc(card,id){
  const rows=tables.moves&&tables.moves[card];   // a table handed over with tables() comes first
  if(Array.isArray(rows)){ const d=rowDesc(rows.filter(x=>x&&(x[0]===id||x.id===id))[0]); if(d) return d; }
  const d=rowDesc(rowOfMove(card,id)); if(d) return d;
  const P=W.MMPlain;
  if(P&&typeof P.descOf==='function'){ try{ const x=P.descOf(card,id); if(x) return x; }catch(e){} }
  return ''; }
// Layers a motion adds on top of its card: the row's own number, else the table handed over ("card:id" before "id")
function layersOf(card,id){
  const r=rowOfMove(card,id); if(r&&typeof r.layers==='number'&&isFinite(r.layers)) return r.layers;
  const L=tables.layers||{}, own=L[card+':'+id];
  return +(own!=null?own:L[id])||0; }
// The table's own sentence wins (plain-stack.js MOVE_DESC, logo-motions.js desc). motion-descriptions.js fills in for a motion that has none.
function describe(scope,id,own){
  if(own) return sentence(own);
  const M=W.MM_MOTION_DESC||{};
  if(scope==='tag') return sentence((M.tag||{})[id]);
  const t=tableDesc(scope,id); if(t) return sentence(t);
  const C=M.cards||{};
  return sentence((C[scope]||{})[id]||(C.any||{})[id]); }

/* ------------------------------------------------------------ the list */
function parseOptions(html){
  const out=[], re=/<option\b([^>]*)>([^<]*)<\/option>/g;
  let m;
  while((m=re.exec(String(html||'')))){
    const a=m[1]||'', v=/\bvalue="([^"]*)"/.exec(a), d=/\bdata-desc="([^"]*)"/.exec(a), u=/\bdata-under="([^"]*)"/.exec(a);
    out.push(Object.assign({id:unesc(v?v[1]:m[2]), label:unesc(m[2]), selected:/\bselected\b/.test(a), desc:d?unesc(d[1]):''},u?{under:unesc(u[1])}:{})); }
  return out; }
function words(q){ return String(q||'').toLowerCase().split(/\s+/).filter(Boolean); }
function shows(q,text){ return words(q).every(x=>String(text).indexOf(x)>=0); }   // an empty search shows every motion
// Starred motions first, then the rest, each in menu order (n). A list with small headings (data-under, 3D shape movements) keeps them: gOf = the heading's number
function inOrder(list,key,scope,idOf,nOf,gOf){
  const first=ui.open===key&&ui.first?ui.first:favs(), rank=x=>first.indexOf(scope+':'+idOf(x))>=0?0:1;
  return list.slice().sort((a,b)=>(gOf?gOf(a)-gOf(b):0)||rank(a)-rank(b)||nOf(a)-nOf(b)); }

/* ------------------------------------------------------------ what the big preview can play before a pick */
// The page's own sim mirrors these from the settings a pick writes (preview-sim/resolve.js); a flight table on the page adds its own.
// The other Confetti, all Marbles and all Smoke motions reach the page only as rules the host makes from the saved design,
// so they cannot be shown before they are picked.
const SIM_SPARKS=['classic','falling','narrow','cone','cone-shift','confetti-spark','implode','inout','stick'];
const SIM_CONFETTI=['fountain','fall'];
const SIM_TAGS=['rise','float','zoom-pop','punch','spin','spin-in','wobble','shake','pulse','tumble','shrink-out','glow-flicker','expand','sway','heartbeat','jelly','grow','hang','tilt','slam','snap','pendulum','spring','glitch','twirl','unfold','tada','popout'];
function flightsOf(name){ return ((W.MM_CONTROL_MAP||{}).flights||{})[name]||{}; }
function params(){ const M=W.MM; return M&&M.S&&M.S.params?M.S.params:null; }
function previewOf(){ try{ const M=W.MM, p=M&&M.preview; return p&&typeof p.replay==='function'?p:null; }catch(e){ return null; } }
// Only where the big preview is the page's own drawing of the page's settings. When it plays the real exported effects
// (rules source "realfx": the usual case in the installed app) the picture is built from the saved design, so a try-out
// could not be shown truthfully without changing the design: resting on a tile then only shows its sentence.
function pageDrawn(){
  const p=previewOf(); if(!p) return false;
  let src=null; try{ const d=typeof p.debug==='function'?p.debug():null; if(d&&d.rulesSource!=null) src=String(d.rulesSource); }catch(e){}
  if(src!=null) return src.indexOf('realfx')!==0;
  const M=W.MM, caps=M&&M.S&&M.S.caps||{}; return caps.previewEffects!==true; }
function canTry(scope,id){
  if(!params()||!W.MMSimRules||!pageDrawn()) return false;
  if(scope==='tag') return SIM_TAGS.indexOf(id)>=0||!!flightsOf('tags')[id];
  if(scope==='sparks') return SIM_SPARKS.indexOf(id)>=0||!!flightsOf('sparks')[id];
  return scope==='confetti'&&SIM_CONFETTI.indexOf(id)>=0; }
// The settings a pick of this motion writes (plain-stack.js bundle; for the tag, the two the builder sets)
function tryKeys(scope,id){
  if(scope==='tag'){ const it=((W.LOGO_MOTIONS||{}).items||[]).filter(x=>x.id===id)[0], host=!!(it&&it.host)||(!it&&!!flightsOf('tags')[id]);
    return {'sign-motion':host?'rise':id, 'tag-move':host?id:'none'}; }
  const P=W.MMPlain; if(!P||typeof P.bundle!=='function') return null;
  try{ const o={}; (P.bundle(scope,id)||[]).forEach(p=>{ o[p[0]]=p[1]; }); return o; }catch(e){ return null; } }
/* A try-out: the page's own copy of the settings (MM.S.params, what the big preview reads every frame) gets the motion's
   values, and the preview plays from the start. Nothing is sent to the app, so the design is not changed, and the old values
   go back when the pointer or the focus leaves, the browser closes, or just before a pick. */
let trying=null, tryTimer=0;
function replay(){ const p=previewOf(); if(!p) return; try{ const s=typeof p.state==='function'?p.state():null; if(!s||s.playing!==false) p.replay(); }catch(e){} }
function tryOn(scope,id){
  if(trying&&trying.scope===scope&&trying.id===id) return true;
  tryOff(true);
  const P=params(); if(!P||busy()||!canTry(scope,id)) return false;
  const o=tryKeys(scope,id); if(!o) return false;
  const was={};
  Object.keys(o).forEach(k=>{ was[k]=[Object.prototype.hasOwnProperty.call(P,k), P[k]]; P[k]=o[k]; });
  trying={scope:scope, id:id, set:o, was:was};
  replay(); return true; }
function tryOff(quiet){
  if(tryTimer){ W.clearTimeout(tryTimer); tryTimer=0; }
  if(!trying) return;
  const P=params(), t=trying; trying=null;
  if(P) Object.keys(t.set).forEach(k=>{ if(P[k]!==t.set[k]) return;   // the app has since sent its own value: that one stays
    if(t.was[k][0]) P[k]=t.was[k][1]; else delete P[k]; });
  if(!quiet) replay(); }

/* ------------------------------------------------------------ HTML */
const plural=n=>n===1?'':'s';
function tileHtml(x,o,q){
  const on=x.id===o.cur, fav=isFav(o.scope,x.id), hide=!shows(q,x.text);
  const why=x.off?'Not in this build yet.':x.need>0?`Needs ${x.need} more free layer${plural(x.need)}.`:'';
  const line=[x.desc, x.extra>0?`Uses ${x.extra} more layer${plural(x.extra)}.`:'', why].filter(Boolean).join(' ');
  const pick=o.tag?`data-motion="${esc(x.id)}"`:`data-mb-pick="${esc(x.id)}"`;
  return `<div class="mb-tile${on?' on':''}${why?' mb-dim':''}" data-mb-id="${esc(x.id)}" data-mb-n="${x.n}"${x.under?` data-mb-g="${x.g}"`:''} data-mb-s="${esc(x.text)}"${hide?' hidden':''}>`
    +`<button type="button" class="mb-pick" ${pick} role="radio" aria-checked="${on}"${x.off?' aria-disabled="true"':''} aria-label="${esc(x.label)}" aria-description="${esc(line)}" title="${esc(line)}">`
    +`<b>${esc(x.label)}</b>`+(x.extra>0?`<em class="mb-badge mb-layers">+${x.extra} layer${plural(x.extra)}</em>`:'')+(x.beta?'<em class="mb-badge">Beta</em>':'')+'</button>'
    +`<button type="button" class="mb-fav" data-mb-fav="${esc(x.id)}" aria-pressed="${fav}" aria-label="${esc((fav?'Remove ':'Add ')+x.label+(fav?' from':' to')+' favourites')}" title="Favourite">&#9733;</button></div>`; }
function browserHtml(o){
  const key=o.key, list=o.list, cur=list.filter(x=>x.id===o.cur)[0]||list[0];
  const q=ui.q[key]||'', open=ui.open===key, pid=idOf(key), say=cur?cur.desc:'';
  const heads=list.map(x=>x.under||'').filter((u,i,a)=>u&&a.indexOf(u)===i);
  list.forEach((x,i)=>{ x.n=i; x.g=heads.indexOf(x.under); x.text=[x.label,x.desc,x.id].join(' ').toLowerCase(); });
  const head=g=>`<div class="mb-under" data-mb-head="${g}"${list.some(x=>x.g===g&&shows(q,x.text))?'':' hidden'}>${esc(heads[g])}</div>`;
  const btn=`<button type="button" class="mb-btn" data-mb-open="${esc(key)}" aria-haspopup="true" aria-expanded="${open}" aria-controls="${pid}" aria-label="${esc(o.title+': '+(cur?cur.label:'')+'. Change')}">`
    +`<span class="mb-cur"><b>${esc(cur?cur.label:'')}</b></span><span class="mb-go">Change</span></button>`;
  const any=list.some(x=>shows(q,x.text));
  if(open&&ui.top) Promise.resolve().then(()=>{ const g=q1(panelOf(key),'.mb-grid'); if(g&&ui.open===key) g.scrollTop=ui.top; });   // once the caller has put this on the page, before it is painted
  const panel=`<div class="mb-panel" id="${pid}" data-mb-panel="${esc(key)}" data-mb-scope="${esc(o.scope)}" role="group" aria-label="${esc(o.title+' browser')}"${open?'':' hidden'}>`
    +`<div class="mb-top"><input type="search" class="mb-q" data-mb-q="${esc(key)}" value="${esc(q)}" placeholder="Search motions" aria-label="Search motions by name or what they do" autocomplete="off" spellcheck="false">${stays()?`<button type="button" class="btn sm" data-mb-done="${esc(key)}">Done</button>`:''}</div>`
    +`<div class="mb-grid" role="radiogroup" aria-label="${esc(o.title)}">${inOrder(list,key,o.scope,x=>x.id,x=>x.n,x=>x.g).map((x,i,a)=>(x.g>=0&&(!i||a[i-1].g!==x.g)?head(x.g):'')+tileHtml(x,o,q)).join('')}</div>`
    +`<div class="mb-empty"${any?' hidden':''}>No motion matches that. Try another word.</div>`
    +`<div class="mb-say" aria-live="polite" data-mb-say0="${esc(say)}">${esc(say)}</div></div>`;   // one line for the motion under the pointer or the focus; the motion in use otherwise
  return {btn, panel}; }
// A card's Movement row (the <label> with its <select>) comes in; the same row with the button in it and the panel after it goes out.
function card(rowHtml,o){
  o=o||{}; rowHtml=String(rowHtml||'');
  if(o.layers||o.moves) tablesFrom({layers:o.layers||tables.layers, moves:o.moves||tables.moves});
  const t=String(o.card||''), HEAD='<label class="bfx-row"';
  const sel=/<select\b[^>]*data-plain-move-select[^>]*>([\s\S]*?)<\/select>/.exec(rowHtml), at=rowHtml.indexOf(HEAD);
  if(!t||!sel||at<0||at>sel.index) return rowHtml;
  const opts=parseOptions(sel[1]); if(!opts.length) return rowHtml;
  const key='card:'+t+':'+(o.slot==null?'x':o.slot);
  const cur=(opts.filter(x=>x.selected)[0]||opts[0]).id, free=typeof o.free==='number'&&isFinite(o.free)?o.free:null;
  const list=opts.map(x=>{ const extra=layersOf(t,x.id), need=free==null?0:extra-layersOf(t,cur)-free;
    return {id:x.id, label:x.label, desc:describe(t,x.id,x.desc), under:x.under, extra:extra, need:need>0&&x.id!==cur?need:0}; });
  const b=browserHtml({key:key, scope:t, title:o.title||'Movement', list:list, cur:cur});
  return rowHtml.slice(0,at)+'<label class="bfx-row mb-row" data-mb-row="'+esc(key)+'"'+rowHtml.slice(at+HEAD.length, sel.index)+b.btn+rowHtml.slice(sel.index)+b.panel; }
// The Name Tag. rows: [{id,label,desc,beta,off}] in menu order, from the builder's own lists.
function tag(o){
  o=o||{};
  const list=(o.rows||[]).map(x=>({id:x.id, label:x.label||x.id, desc:describe('tag',x.id,x.desc), extra:0, need:0, beta:!!x.beta, off:!!x.off}));
  if(!list.length) return '';
  const b=browserHtml({key:'tag', scope:'tag', title:o.title||'Name tag motion', list:list, cur:o.cur, tag:true});
  return '<div class="mb-row mb-tagrow" data-mb-row="tag">'+b.btn+'</div>'+b.panel; }

/* ------------------------------------------------------------ the page: open, search, favourites, pick */
const all=(root,sel)=>root&&root.querySelectorAll?Array.prototype.slice.call(root.querySelectorAll(sel)):[];
const q1=(root,sel)=>root&&root.querySelector?root.querySelector(sel):null;
const attrEq=(name,v)=>'['+name+'="'+String(v).replace(/["\\]/g,'\\$&')+'"]';
const panelOf=key=>q1(D,attrEq('data-mb-panel',key));
const rowOf=key=>q1(D,attrEq('data-mb-row',key));
// Puts one browser on the page in step with ui: attributes only (see the header)
function syncPanel(p){
  const key=p.getAttribute('data-mb-panel'), scope=p.getAttribute('data-mb-scope')||'', open=ui.open===key;
  const q=ui.q[key]||'';
  if(open) p.removeAttribute('hidden'); else p.setAttribute('hidden','');
  const btn=q1(rowOf(key),'[data-mb-open]'); if(btn) btn.setAttribute('aria-expanded',String(open));
  const heads=all(p,'[data-mb-head]'), under=t=>+(t.getAttribute('data-mb-g')||0);
  const tiles=all(p,'.mb-tile'), sorted=inOrder(tiles,key,scope,t=>t.getAttribute('data-mb-id'),t=>+t.getAttribute('data-mb-n'),heads.length?under:null);
  if(sorted.some((t,i)=>t!==tiles[i])) sorted.forEach((t,i)=>{ const h=heads.length&&(!i||under(sorted[i-1])!==under(t))?heads[under(t)]:null; if(h) t.parentNode.appendChild(h); t.parentNode.appendChild(t); });   // never while it is open: ui.first holds the order
  let any=false;
  tiles.forEach(t=>{ const id=t.getAttribute('data-mb-id'), fav=isFav(scope,id), see=shows(q,t.getAttribute('data-mb-s')||'');
    if(see){ t.removeAttribute('hidden'); any=true; } else t.setAttribute('hidden','');
    const f=q1(t,'[data-mb-fav]'); if(f){ f.setAttribute('aria-pressed',String(fav)); const name=(q1(t,'b')||{}).textContent||id; f.setAttribute('aria-label',(fav?'Remove ':'Add ')+name+(fav?' from':' to')+' favourites'); } });
  heads.forEach((h,g)=>{ if(tiles.some(t=>under(t)===g&&!t.hasAttribute('hidden'))) h.removeAttribute('hidden'); else h.setAttribute('hidden',''); });
  const e=q1(p,'.mb-empty'); if(e){ if(any) e.setAttribute('hidden',''); else e.removeAttribute('hidden'); }
  const inp=q1(p,'[data-mb-q]'); if(inp&&inp.value!==q&&D.activeElement!==inp) inp.value=q; }
function sync(){ all(D,'[data-mb-panel]').forEach(syncPanel); }
function focusEl(el){ if(el&&el.focus) try{ el.focus({preventScroll:false}); }catch(e){ try{ el.focus(); }catch(e2){} } }
// Scrolls the grid alone, so the motion in use is in its middle; a search starts at the top of what it found
function reveal(p){
  const g=q1(p,'.mb-grid'), on=q1(g,'.mb-tile.on'); if(!g||!g.getBoundingClientRect) return;
  if(words(ui.q[p.getAttribute('data-mb-panel')]).length||!on){ g.scrollTop=ui.top=0; return; }
  const a=on.getBoundingClientRect(), b=g.getBoundingClientRect();
  g.scrollTop+=a.top-b.top-(b.height-a.height)/2; ui.top=g.scrollTop; }
function open(key){
  point(null); ui.q[key]=''; ui.first=favs().slice(); ui.open=key; resting=mouse; sync();
  const p=panelOf(key); if(!p) return;
  reveal(p);
  focusEl(q1(p,'[data-mb-q]'));   // on the search box, so opening tries nothing out; Arrow down goes to the tiles
  if(p.scrollIntoView) try{ p.scrollIntoView({block:'nearest'}); }catch(e){} }
function close(key,focus){
  point(null);
  if(ui.open===key){ ui.open=''; ui.first=null; }
  sync();
  if(focus) focusEl(q1(rowOf(key),'[data-mb-open]')); }
function setQuery(key,q){ point(null); ui.q[key]=String(q||''); sync(); const p=panelOf(key); if(p) reveal(p); }
function busy(){ return !!(D.body&&D.body.classList&&D.body.classList.contains('bfx-busy')); }
function fire(el,type){
  let ev=null;
  if(typeof W.Event==='function') ev=new W.Event(type,{bubbles:true});
  else if(D.createEvent){ ev=D.createEvent('Event'); ev.initEvent(type,true,false); }
  if(ev&&el.dispatchEvent) el.dispatchEvent(ev); }
// A card pick: the old <select>, its value and its change event. A motion the layers refuse puts the value back
// (plain-stack.js onChange) and the panel stays open under the message.
function pick(key,id){
  point(null);   // the try-out goes first: the old handler must see the design as it is
  const row=rowOf(key), sel=q1(row,'select[data-plain-move-select]'), mine=inPanel(key), btn=q1(row,'[data-mb-open]');
  if(!sel||busy()) return false;
  const was=sel.value;
  if(was===id){ if(!stays()) close(key,true); return true; }   // the menu fired no change for the value it already had
  sel.value=id;
  if(sel.value!==id){ sel.value=was; return false; }
  fire(sel,'change');
  if(sel.value!==id) return false;
  const lab=q1(row,'.mb-cur b'), tile=q1(panelOf(key),attrEq('data-mb-id',id)+' b');   // the card is redrawn when the write lands; until then the button already says it
  if(lab&&tile) lab.textContent=tile.textContent;
  if(stays()){ if(mine) retile(key,id); return true; }
  close(key,true); if(mine) refocus(key,btn); return true; }
// The card is drawn again when a pick lands, which drops the focus. A pick made from inside the panel (keyboard or a real
// click) gets the focus put back on the new button, once, without scrolling. Anything else is left alone: stealing the focus
// later broke a slider drag that started within a second of a pick (tests/test_186_slider_scroll.py, Name tag: spin).
function inPanel(key){ const p=panelOf(key), a=D.activeElement; return !!(p&&a&&p.contains&&p.contains(a)); }
// The panel stays open: the focus goes back to the same tile of the redrawn panel
function retile(key,id){ [60,200,500,1000,1600].forEach(ms=>W.setTimeout(()=>{ const a=D.activeElement; if(ui.open!==key||a&&a!==D.body&&a.isConnected!==false) return;
  const b=q1(q1(panelOf(key),attrEq('data-mb-id',id)),'.mb-pick'); if(b) try{ b.focus({preventScroll:true}); }catch(e){} },ms)); }
function refocus(key,was){
  const until=Date.now()+1500;
  const go=()=>{
    const now=q1(rowOf(key),'[data-mb-open]');
    if(now&&now!==was){ const a=D.activeElement; if(ui.open===''&&(!a||a===D.body||a.isConnected===false)){ try{ now.focus({preventScroll:true}); }catch(e){} } return; }
    if(Date.now()<until) W.setTimeout(go,100); };
  W.setTimeout(go,60); }
/* The tile under the pointer or the focus (null: none): its sentence goes in the panel's one line, and after a short rest
   the big preview tries the motion out. */
const DWELL=160;
let pointed=null;
function point(pk){
  if(pk===pointed){ if(!pk) tryOff(false); return; }
  const old=pointed&&pointed.closest?pointed.closest('[data-mb-panel]'):null, oldSay=q1(old,'.mb-say');
  pointed=pk||null;
  tryOff(false);
  if(oldSay){ const t=oldSay.getAttribute('data-mb-say0')||''; if(oldSay.textContent!==t) oldSay.textContent=t; }
  if(!pk) return;
  const p=pk.closest('[data-mb-panel]'), say=q1(p,'.mb-say'), scope=p?p.getAttribute('data-mb-scope')||'':'';
  const id=pk.getAttribute('data-mb-pick')||pk.getAttribute('data-motion')||'', text=pk.getAttribute('aria-description')||'';
  if(say&&say.textContent!==text) say.textContent=text;
  if(pk.getAttribute('aria-disabled')==='true'||pk.getAttribute('aria-checked')==='true'||!canTry(scope,id)) return;
  tryTimer=W.setTimeout(()=>{ tryTimer=0; if(pointed===pk) tryOn(scope,id); },DWELL); }
function stop(e){ if(e.preventDefault) e.preventDefault(); if(e.stopPropagation) e.stopPropagation(); }
const keyAt=t=>{ const p=t.closest('[data-mb-panel]'); if(p) return p.getAttribute('data-mb-panel'); const r=t.closest('[data-mb-row]'); return r?r.getAttribute('data-mb-row'):''; };
const tileAt=t=>t&&t.closest?(t.closest('.mb-pick')||q1(t.closest('.mb-tile'),'.mb-pick')):null;
// Opening can scroll the column, which slides a tile under a resting pointer: that is not pointing at it, so nothing is
// said or tried until the pointer itself moves.
let mouse=null, resting=null;
const moved=e=>!resting||e.clientX!==resting[0]||e.clientY!==resting[1];
function onMove(e){ if(resting&&moved(e)){ resting=null; onOver(e); } mouse=[e.clientX,e.clientY]; }
function onOver(e){ if(!moved(e)) return; const pk=tileAt(e.target); if(pk||pointed) point(pk); }
function onFocus(e){ const pk=tileAt(e.target); if(pk||pointed) point(pk); }
function onBlur(e){ if(pointed&&!tileAt(e.relatedTarget)) point(null); }
function onClick(e){
  const t=e.target; if(!t||!t.closest) return;
  const o=t.closest('[data-mb-open]');
  if(o){ stop(e); const key=o.getAttribute('data-mb-open'); if(ui.open===key) close(key,false); else open(key); return; }
  const p=t.closest('[data-mb-panel]'); if(!p) return;
  const key=p.getAttribute('data-mb-panel'), scope=p.getAttribute('data-mb-scope')||'';
  if(t.closest('[data-mb-done]')){ stop(e); close(key,true); return; }
  const fav=t.closest('[data-mb-fav]'); if(fav){ stop(e); toggleFav(scope,fav.getAttribute('data-mb-fav')); sync(); return; }
  const pk=t.closest('[data-mb-pick]'); if(pk){ stop(e); if(pk.getAttribute('aria-disabled')!=='true') pick(key,pk.getAttribute('data-mb-pick')); return; }
  // Name Tag: the builder's own click handler picks a data-motion button and redraws. Only end the try-out and close here.
  const mo=t.closest('[data-motion]'); if(mo){ if(mo.getAttribute('aria-disabled')==='true'||busy()) return; point(null); if(stays()){ if(inPanel(key)) retile(key,mo.getAttribute('data-motion')); return; } if(inPanel(key)) refocus(key,q1(rowOf(key),'[data-mb-open]')); ui.open=''; ui.first=null; return; }
  if(!t.closest('input')) stop(e); }   // a click on the panel itself is not a builder button
function onInput(e){
  const t=e.target; if(!t||!t.getAttribute||t.getAttribute('data-mb-q')==null) return;
  if(e.stopPropagation) e.stopPropagation();
  if(e.type!=='change') setQuery(t.getAttribute('data-mb-q'), t.value); }
function onScroll(e){ const t=e.target; if(t&&t.classList&&t.classList.contains('mb-grid')&&t.isConnected) ui.top=t.scrollTop; }
function picks(p){ return all(p,'.mb-tile:not([hidden]) .mb-pick'); }
function onKey(e){
  const t=e.target; if(!t||!t.closest) return;
  const key=keyAt(t); if(!key) return;
  const k=e.key, p=panelOf(key);
  if(k==='Escape'){ if(ui.open===key){ stop(e); close(key,true); } return; }
  if(t.getAttribute('data-mb-open')!=null){ if(k==='ArrowDown'&&ui.open!==key){ stop(e); open(key); } return; }
  if(!p||ui.open!==key) return;
  const list=picks(p);
  if(t.getAttribute('data-mb-q')!=null){
    if(k==='ArrowDown'&&list.length){ stop(e); focusEl(list[0]); }
    else if(k==='Enter'&&list.length){ stop(e); if(list[0].click) list[0].click(); }
    return; }
  const tile=t.closest('.mb-tile'); if(!tile) return;
  const cell=q1(tile,'.mb-pick'), i=list.indexOf(cell); if(i<0) return;
  const top=el=>el.getBoundingClientRect?Math.round(el.getBoundingClientRect().top):0;
  const cols=Math.max(1, list.filter(el=>top(el)===top(list[0])).length);
  let n=-1;
  if(k==='ArrowRight') n=i+1; else if(k==='ArrowLeft') n=i-1; else if(k==='ArrowDown') n=i+cols; else if(k==='ArrowUp') n=i-cols;
  else if(k==='Home') n=0; else if(k==='End') n=list.length-1; else return;
  stop(e);
  if(k==='ArrowUp'&&n<0){ focusEl(q1(p,'[data-mb-q]')); return; }
  focusEl(list[Math.max(0,Math.min(list.length-1,n))]); }
function boot(){
  if(!D||!D.addEventListener) return;
  D.addEventListener('click',onClick,true); D.addEventListener('keydown',onKey,true);
  D.addEventListener('input',onInput,true); D.addEventListener('change',onInput,true); D.addEventListener('search',onInput,true);
  D.addEventListener('mouseover',onOver,true); D.addEventListener('mousemove',onMove,true); D.addEventListener('scroll',onScroll,true); D.addEventListener('focusin',onFocus,true); D.addEventListener('focusout',onBlur,true);
  if(D.documentElement&&D.documentElement.addEventListener) D.documentElement.addEventListener('mouseleave',()=>point(null)); }
boot();
W.MMMotionBrowser={card, tag, tables:tablesFrom, describe, canTry, tryOn, tryOff, favs, isFav, toggleFav, open, close, setQuery, pick, parseOptions, shows, sync,
  _ui:ui, _onClick:onClick, _onKey:onKey, _onInput:onInput, _onOver:onOver, _onMove:onMove, _onBlur:onBlur, _trying:()=>trying, _reset(){ point(null); ui.open=''; ui.first=null; ui.q={}; favCache=null; }, FAV_KEY, DWELL};
})();
