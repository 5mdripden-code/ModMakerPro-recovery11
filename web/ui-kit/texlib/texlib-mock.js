/* EXAMPLE DATA for the mock bridge only (web preview / screenshots; not used in the app): mockBridge.texlib(op, args).
   Looks come from texlib/demo/demo.json when a test or the shots harness wrote one (tools/texlib_content.py --demo);
   without it every library is empty, so the picker shows "Coming soon". Your PNG is kept for this page only. */
'use strict';
(function(){
const M=window.mockBridge; if(!M||typeof M.texlib==='function') return;
const CATS=[['tracers','Tracers','tracer'],['flash','Flash','flash'],['hit-markers','Hit markers','flash'],['glow','Glow','flash'],
  ['smoke','Smoke','smoke'],['sparks','Sparks','sparks'],['glitter','Glitter','glitter'],['confetti','Confetti','confetti'],
  ['blood','Blood','blood'],['marbles','Marbles','marbles'],['bushes','Bushes','bushes']];   // 1.8.3: Bushes = the Trees tab's Bush texture only
let demo=null, loading=null;
function load(){ if(demo) return Promise.resolve(demo); if(loading) return loading;
  loading=(typeof fetch==='function'?fetch('texlib/demo/demo.json').then(r=>r.ok?r.json():null).catch(()=>null):Promise.resolve(null))
    .then(d=>{ demo=d&&d.entries?d:{entries:{}}; return demo; });
  return loading; }
// 1.7.6 texmerge: the imported earlier library (modmaker/texlib/legacy.py), from texture-library-data.js
const LEG_KEYS={flash:{key:'hs-flash-texture',stock:'default-glow',png:''},marbles:{key:'hs-marbles-lib',stock:'classic',png:'hs-marbles-png'},
  confetti:{key:'hs-confetti-lib',stock:'classic',png:'hs-confetti-png'},firework:{key:'fw-lib',stock:'classic',png:'fw-tex-png'}};
// 1.8.1: Bolts & glints, Smoke & haze and Flash & glow are retired (they duplicated Sparks, Smoke, Flash / Glow), and
// so is Icons (Jay, Dec 20 2026): their ids map to lib-retired (never on the rail, lists nothing) so an old project's
// row still names its look
const LEG_CATS=[['lib-shapes','Shapes',null]];
const RETIRED='lib-retired', RETIRED_GROUPS=['sparks','smoke','flash','icons'];
// 1.8.1: the 55 older built-in looks removed from texlib-content (modmaker/texlib/effects.py REMOVED): read as Stock
const REMOVED={flash:['soft-burst','starburst-cross','muzzle-star','impact-sparks','ring-shock','anamorphic','ember-pop'],
  'hit-markers':['classic-x','thick-x','crosshair-tick','headshot-x','headshot-skull','ring-pop'],
  glow:['soft-glow','hot-core','bokeh-disc','halo-ring','hex-flare'],
  smoke:['billow-puff','dense-cluster','soft-cloud','torn-puff','wisp','curl','rising-plume','smoke-ring'],
  sparks:['bolt','comet','ember','needle','twin'],
  glitter:['star-twinkle-4','star-twinkle-8','star-twinkle-6','diamond-dust'],
  confetti:['foil-heart','foil-rect','foil-star','money','paper-fold','paper-rect','sequin','streamer-crepe','streamer-foil'],
  blood:['splat','splat-fine','heavy-splat','spray-mist-side','fine-mist','drip'],
  marbles:['catseye','chrome','galaxy','glass','pearl']};
function legRows(cat){
  if(cat==='lib-shapes') return [['default-glow','Default glow (GTA)',1],['starburst','Starburst sparkle (GTA)',1],['flash-star','Star (GTA)',1],['star','Star'],['skull','Skull'],['crown','Crown'],
    ['sparkle','Chrome sparkle'],['sp-logo','SP logo'],['png','Your PNG'],['diamond','Diamond']].map(([id,label,stock])=>({id,label,kind:stock?'fixed':'tintable',origin:'builtin',legacy:true,
      png:id==='png'||undefined,tags:[stock?'stock':id==='png'?'yours':'shape'],thumb:'texture-library/'+(id==='png'?'png-icon':id+(stock?'':'-w'))+'.png'}));
  const R=(window.MM_TEXTURE_LIBRARY&&window.MM_TEXTURE_LIBRARY.rows)||[];
  if(cat===RETIRED) return R.filter(r=>RETIRED_GROUPS.indexOf(r[2])>=0).map(r=>({id:r[0],label:r[1]+' (retired)',kind:'tintable',origin:'builtin',
    legacy:true,retired:true,tags:[r[2]],thumb:'texture-library/'+r[0]+'-w.png'}));
  const g=(LEG_CATS.find(c=>c[0]===cat)||[])[2];
  return g?R.filter(r=>r[2]===g).map(r=>({id:r[0],label:r[1],kind:'tintable',origin:'builtin',legacy:true,tags:[g].concat(r[3]==='streak'?['streak']:[]),thumb:'texture-library/'+r[0]+'-w.png'})):[]; }
function isLeg(cat){ return cat===RETIRED||LEG_CATS.some(c=>c[0]===cat); }
/* 1.8.2: the Tracers library = the mock's tracer textures marked library (getTracerTextures), as the app lists the same store in both */
function tracerRows(){ let st=null; try{ st=M.getTracerTextures&&M.getTracerTextures(); }catch(e){ st=null; }
  return ((st&&st.textures)||[]).filter(r=>r&&r.library).map(r=>({id:r.id,label:r.name||r.id,kind:'tintable',tags:r.mine?['mine']:['tracer'],
    origin:r.mine?'user':'local',thumb:r.cell,preview:r.cell})); }
function rows(cat,slot){ if(isLeg(cat)){ let r=legRows(cat); if(slot==='flash') r=r.filter(e=>!e.png&&e.id!=='default-glow'); return r; }
  if(cat==='tracers'){ const own=demo.entries.tracers||[], have=new Set(own.map(e=>e.id)); return own.concat(tracerRows().filter(e=>!have.has(e.id))); }
  return (demo.entries[cat]||[]); }
function listed(cat,slot){ return cat===RETIRED?[]:rows(cat,slot); }   // lib-retired lists nothing
function page(){ const C=window.MMTexlibCatalog;
  return {ok:true,slots:[...new Set(CATS.map(c=>c[2]))].map(id=>({id,key:'texlib-'+id})),problems:[],
    categories:CATS.map(([id,label,slot])=>{ const r=rows(id); return {id,label,slot,status:'live',count:r.length,
      mine:r.filter(e=>e.origin==='user').length,tags:C?C.tagCounts(r).slice(0,12).map(t=>t[0]):[],comingSoon:!r.length}; }).concat(
    LEG_CATS.map(([id,label])=>{ const r=legRows(id); return {id,label,slot:'flash',slots:Object.keys(LEG_KEYS),legacy:true,status:'live',count:r.length,mine:0,
      tags:C?C.tagCounts(r).slice(0,12).map(t=>t[0]):[],comingSoon:!r.length}; })),
    legacy:{keys:LEG_KEYS,slots:Object.keys(LEG_KEYS),ids:LEG_CATS.map(c=>c[0]).concat([RETIRED]).reduce((m,id)=>{ legRows(id).forEach(e=>{ m[e.id]=id; }); return m; },{})},
    retired:REMOVED}; }
const OPS={
  page:()=>page(),
  list:a=>{ const C=window.MMTexlibCatalog; const r=C.query(listed(a.category,a.slot),a.q||'',a.tags||[],a.page|0,a.perPage|0);
    r.items=r.items.map(e=>({id:e.id,label:e.label,kind:e.kind,tags:e.tags,origin:e.origin||'local',legacy:e.legacy,png:e.png})); return Object.assign(r,{ok:true,category:a.category}); },
  thumbs:a=>{ const out={}; (a.ids||[]).forEach(id=>{ const e=rows(a.category).find(x=>x.id===id); if(e) out[id]=e.thumb||e.preview; }); return {ok:true,thumbs:out,failed:[]}; },
  preview:a=>{ const e=rows(a.category).find(x=>x.id===a.id); return e?{ok:true,url:e.preview||e.thumb,kind:e.kind,label:e.label,category:a.category,id:a.id}
    :{ok:false,code:'unknown',error:`The look ${a.id} is not on this PC any more. Pick another look or press Restore stock.`}; },
  add:a=>{ if(!/^data:image\/png/i.test(String(a.dataUrl||''))) return {ok:false,code:'bad_png',error:'That file is not a PNG. Save the picture as PNG and drop it again.'};
    const id='my-'+Math.random().toString(16).slice(2,14); const e={id,label:String(a.name||'My texture').replace(/\.png$/i,''),kind:'tintable',tags:['mine'],origin:'user',thumb:a.dataUrl,preview:a.dataUrl};
    if(a.category==='tracers'&&M.__addTracerTexture){ e.tags=['mine']; M.__addTracerTexture({id,style:'tex:'+id,name:e.label,version:1,sha256:'mock-'+id,
      settings:{defaultColour:'#FFFFFF',flipU:true},defaultColour:'#FFFFFF',smoke:null,cell:a.dataUrl,library:true,mine:true}); return {ok:true,category:a.category,entry:{id,label:e.label,kind:e.kind,origin:'user'},preview:a.dataUrl}; }
    (demo.entries[a.category]=demo.entries[a.category]||[]).unshift(e); return {ok:true,category:a.category,entry:{id,label:e.label,kind:e.kind,origin:'user'},preview:a.dataUrl}; },
  remove:a=>{ const r=rows(a.category); const i=r.findIndex(e=>e.id===a.id); if(i>=0) r.splice(i,1); return {ok:true,removed:i>=0}; },
  sync:()=>({ok:true,started:false})};   // 1.8.4: the mock has no server to check
M.texlib=function(op,args){ return load().then(()=>{ const f=OPS[op]; return f?f(args||{}):{ok:false,code:'bad_op',error:'Unknown texture library request '+op+'.'}; }); };
})();
