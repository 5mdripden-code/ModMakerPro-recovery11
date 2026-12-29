/* 1.8.2 Sky Elements library: built-in transparent PNGs the buyer adds to the Sky dome (modmaker/sky_elements.py).
   A strip with category pills and dark thumbnails sits right above the stretched 360 diagram (sky-pack.js mounts it into
   #sky-elements-slot). Click an element to add it at its own place, or drag it onto the diagram: the drop point is where
   it goes (sky-pack.js draws the drop marker and adds the layer). A placed element is an ordinary Graphics Pack layer
   ({element:id} picture): move / resize / rotate / tint / opacity / reorder / copy / remove there, and the flat view and
   the 360 view redraw at once.
   The list is data: sky/elements/catalog.json (made by tools/sky-elements/make_sky_elements.py; the host reads the same
   file). The pure part at the top loads in node for tests (tests/test_182_sky_elements_library.js). */
'use strict';
(function(root){
const CATEGORY_IDS=['stars','nebulas','moons','clouds','lightning','rings'];
const MIME='application/x-mm-sky-element';
const FOLDER='elements', FOLDER_186='elements-186';   // the pictures' folder under sky/ (sky_elements.folder)
const T={title:'Sky elements', all:'All', hint:'Click to add, or drag onto the sky above.', full:'A sky pack can have up to 16 layers.', empty:'No sky elements in this build.'};
const ID=/^[a-z0-9][a-z0-9-]{0,47}$/, FILE=/^[a-z0-9-]+\/[a-z0-9-]+\.(?:png|webp)$/;
const num=(v,d)=>{ v=+v; return isFinite(v)?v:d; };

/* ------------------------------------------------------------------------------------------ pure */
/* catalog.json -> {categories, elements} with bad rows dropped (= sky_elements.catalog) */
function cleanCatalog(doc){ doc=doc&&typeof doc==='object'?doc:{};
  const cats=(Array.isArray(doc.categories)?doc.categories:[]).filter(c=>c&&CATEGORY_IDS.indexOf(c.id)>=0).map(c=>({id:c.id,label:String(c.label||c.id),blurb:String(c.blurb||'')}));
  const known={}; cats.forEach(c=>known[c.id]=1); const seen={};
  const els=(Array.isArray(doc.elements)?doc.elements:[]).filter(e=>e&&ID.test(e.id||'')&&FILE.test(e.file||'')&&known[e.category]&&!seen[e.id]&&(seen[e.id]=1))
    .map(e=>({id:e.id,name:String(e.name||e.id).slice(0,40),category:e.category,file:e.file,width:num(e.width,0)|0,height:num(e.height,0)|0,blurb:String(e.blurb||'').slice(0,120),defaults:Object.assign({},e.defaults||{})}));
  return {categories:cats,elements:els}; }
function byCategory(cat,id){ return (cat&&cat.elements||[]).filter(e=>!id||id==='all'||e.category===id); }
function sizes(cat){ const o={}; (cat&&cat.elements||[]).forEach(e=>{ const s=num(e.defaults&&e.defaults.size,0); if(s>0) o[e.id]=s; }); return o; }
/* the extra fields sky-pack's addLayer gets for an element: its catalog defaults, at the drop point when there is one.
   A click (no drop point) staggers each new element 15 degrees round from the last so they never land on top of each other. */
function layerExtra(row,at,layers){ const d=row&&row.defaults||{}, out={name:row.name};
  ['el','size','rotation','opacity','mode','blend'].forEach(k=>{ if(d[k]!=null) out[k]=d[k]; });
  const t=String(d.tint||'').toLowerCase(); if(/^#[0-9a-f]{6}$/.test(t)&&t!=='#ffffff') out.tint=t;
  if(Array.isArray(at)&&at.length===2&&isFinite(+at[0])&&isFinite(+at[1])){ out.az=+at[0]; out.el=Math.min(90,Math.max(0,+at[1])); }
  else { const n=(layers||[]).filter(l=>l&&l.src&&l.src.element).length; out.az=num(d.az,0)+((n*15+180)%360-180); }
  return out; }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
/* the strip: category pills (All + the six) and a dark tile per element of the open category */
/* opts.folder: 'elements' (the 1.8.7 pictures, with their 160 px copies in elements-thumbs/), or 'elements-186' when the
   host says the 1.8.6 pictures are switched back (sky_pack.ADDON_ART_HIRES off): those are small, a tile shows the picture itself */
function folderOf(v){ return v===FOLDER_186?FOLDER_186:FOLDER; }
function stripHTML(cat,open,opts){ opts=opts||{}; const base=opts.base||'sky/', full=!!opts.full, cats=cat&&cat.categories||[], folder=folderOf(opts.folder), thumbs=folder===FOLDER;
  if(!cats.length) return `<div class="sel" id="sky-elements"><p class="sub">${T.empty}</p></div>`;
  open=open==='all'||cats.some(c=>c.id===open)?open:'all';
  const pills=[{id:'all',label:T.all}].concat(cats).map(c=>`<button type="button" class="sel-pill${open===c.id?' on':''}" data-sel-cat="${esc(c.id)}" role="tab" aria-selected="${open===c.id}">${esc(c.label)}</button>`).join('');
  const tiles=byCategory(cat,open).map(e=>`<button type="button" class="sel-tile" data-sel-el="${esc(e.id)}" draggable="${full?'false':'true'}" title="${esc(e.name+(e.blurb?' — '+e.blurb:''))}" aria-label="Add ${esc(e.name)}"${full?' disabled':''}><img src="${esc(thumbs?base+'elements-thumbs/'+e.id+'.png':base+folder+'/'+e.file)}"${thumbs?` data-sel-full="${esc(base+'elements/'+e.file)}"`:''} alt="" loading="lazy" draggable="false"><span>${esc(e.name)}</span></button>`).join('');
  return `<div class="sel" id="sky-elements" data-open="${esc(open)}">
    <div class="sel-hd"><b>${T.title}</b><span class="sub">${esc(full?T.full:T.hint)}</span></div>
    <div class="sel-pills" role="tablist" aria-label="${T.title}">${pills}</div>
    <div class="sel-strip" role="list">${tiles}</div></div>`; }
const pure={CATEGORY_IDS,MIME,T,FOLDER,FOLDER_186,folderOf,cleanCatalog,byCategory,sizes,layerExtra,stripHTML};
if(typeof module!=='undefined'&&module.exports){ module.exports=pure; return; }

/* ------------------------------------------------------------------------------------------ page */
const doc=root.document; if(!doc) return;
const E={cat:{categories:[],elements:[]},open:'all',host:null,loading:null,drag:'',full:false,folder:FOLDER};
function base(){ const s=doc.currentScript&&doc.currentScript.src||''; return s?s.replace(/sky-elements\.js(\?.*)?$/,''):'sky/'; }
const BASE=base();
function bridge(){ return root.MM&&root.MM.bridge||null; }
async function call(n,a){ const b=bridge(); if(!b||typeof b[n]!=='function') return null; try{ const r=arguments.length<2?await b[n]():await b[n](a); return r==null?{ok:true}:r; }catch(e){ return null; } }
function xhr(url){ return new Promise(res=>{ try{ const r=new XMLHttpRequest(); r.open('GET',url); r.onload=()=>res(r.status===200||r.status===0?r.responseText:null); r.onerror=()=>res(null); r.send(); }catch(e){ res(null); } }); }
/* the host's list first (the same file), else the kit's own catalog.json (the mock / a plain browser) */
function load(){ if(E.loading) return E.loading;
  E.loading=(async()=>{ let doc0=await call('getSkyElements'); if(!doc0||doc0.ok===false||!Array.isArray(doc0.elements)){ const t=await xhr(BASE+'elements/catalog.json'); try{ doc0=JSON.parse(t||'null'); }catch(e){ doc0=null; } }
    E.folder=folderOf(doc0&&doc0.folder); E.cat=cleanCatalog(doc0); const P=root.MMSkyPack; if(P&&P.setElementSizes) P.setElementSizes(sizes(E.cat)); paint(); return E.cat; })();
  return E.loading; }
function paint(){ const h=E.host; if(!h||!h.isConnected) return; h.innerHTML=stripHTML(E.cat,E.open,{base:BASE,full:E.full,folder:E.folder}); }
function wire(h){ if(h.dataset.selWired) return; h.dataset.selWired='1';
  /* 1.8.7: a tile shows the 160 px copy (elements-thumbs/); if that file is missing it shows the picture itself */
  h.addEventListener('error',e=>{ const im=e.target; if(im&&im.tagName==='IMG'&&im.dataset&&im.dataset.selFull){ const f=im.dataset.selFull; delete im.dataset.selFull; im.src=f; } },true);
  h.addEventListener('click',e=>{ const t=e.target; const c=t.closest('[data-sel-cat]'); if(c){ e.stopPropagation(); E.open=c.dataset.selCat; paint(); return; }
    const el=t.closest('[data-sel-el]'); if(el&&!el.disabled){ e.stopPropagation(); const P=root.MMSkyPack; if(P&&P.addElement) P.addElement(el.dataset.selEl); } });
  h.addEventListener('dragstart',e=>{ const el=e.target.closest&&e.target.closest('[data-sel-el]'); if(!el||el.disabled) return; E.drag=el.dataset.selEl;
    try{ e.dataTransfer.setData(MIME,E.drag); e.dataTransfer.setData('text/plain',E.drag); e.dataTransfer.effectAllowed='copy';
      const im=el.querySelector('img'); if(im&&e.dataTransfer.setDragImage) e.dataTransfer.setDragImage(im,24,24); }catch(_){}
    el.classList.add('dragging'); });
  h.addEventListener('dragend',e=>{ E.drag=''; const el=e.target.closest&&e.target.closest('[data-sel-el]'); if(el) el.classList.remove('dragging'); }); }
/* sky-pack.js render(): mount(slot, {full, old}); the strip's sideways scroll is kept across a repaint */
function mount(slot,ctx){ if(!slot) return; ctx=ctx||{}; E.host=slot; E.full=!!ctx.full; wire(slot);
  const was=ctx.old&&ctx.old.querySelector?ctx.old.querySelector('.sel-strip'):null, left=was?was.scrollLeft:0;
  paint(); const now=slot.querySelector('.sel-strip'); if(now&&left) now.scrollLeft=left;
  load(); }
const byId=id=>E.cat.elements.find(e=>e.id===id)||null;
root.MMSkyElements=Object.assign({},pure,{mount:mount,load:load,byId:byId,catalog:()=>E.cat,dragging:()=>E.drag,
  fileUrl:row=>BASE+E.folder+'/'+row.file,
  /* the small copy for a tile (the Texture Library's grid): 24 pictures of 2048 px are 13 MB to load and draw */
  thumbUrl:row=>E.folder===FOLDER?BASE+'elements-thumbs/'+row.id+'.png':BASE+E.folder+'/'+row.file,open:id=>{ E.open=id; paint(); },layerExtra:layerExtra});
})(typeof window!=='undefined'?window:globalThis);
