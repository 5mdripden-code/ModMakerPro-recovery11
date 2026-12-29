/* Library (modmaker/library_picker.py): one picker for what an effect is made of, with tabs at the top:
   2D Textures | 3D Shapes | Animated. The sheet is the texture library's own (texlib/texlib-picker.js draws it and keeps the
   2D tab); this file says which effect takes which tab, draws the two other tabs, and composes the card so that it holds only
   the settings of the kind in use. The kinds themselves stay where they were: marble-3d.js, bfx-flipbook.js, anim-nametag.js,
   nametag-3d.js. A pick writes the same keys their own choices write.

     Confetti  2D Textures, Animated; 3D Shapes on the regrouped pages, with the switch confetti3d (confetti-3d.js)
     Marbles   2D Textures, 3D Shapes (falling pieces only), Animated on the regrouped pages
     Name tag  2D Textures, 3D Shapes, Animated; none on the regrouped pages, whose step holds the shapes itself (ui-preview-tag.js)
     Smoke, Flash  2D Textures, Animated, on the regrouped pages, while the host has them on (modmaker/fx_flipbook.py)
     every other effect: flat textures only, as before

   The Animated tab of the regrouped pages is one flat grid: the drop box, the design's own animation, then the animated particles that
   come with the app (anim-library.js has their list and moves the tiles).
   The card itself has one drop box for every kind of file, the Name tag's: what the file is decides the side (take).
   There only the side in use is ever on the page (owner, 25 Dec): the card has the settings of that side and one button to the Library,
   whose tabs are the only place where the kind is chosen (owner, 27 Dec: the card's own row 2D | 3D | Animated is gone). An open sheet
   stands on that side's tab, whoever changed it (a pick, a file, Undo, another design), from the click or the drop on, not from
   the host's answer (ahead). Only somebody who chooses another tab sees another one, until the side changes again. A pick never closes
   the sheet.

   A tab shows only while its feature is on; an effect with one tab left is drawn as before. Nothing here runs unless the host
   says libraryPicker is on, and only on the default column (builder-v2.js).
   Public: window.MMLibraryPicker. */
'use strict';
(function(){
const NAMES={'2d':'2D Textures','3d':'3D Shapes',anim:'Animated'}, SLOTS={confetti:'Confetti',marbles:'Marbles',tag:'Name tag',smoke:'Smoke',flash:'Flash'};
const TAB='mm.library.tab.', RIGHTS='Only use models you have the right to use.', AT_ONCE=4;
// settings two kinds share: each kind gets its own back when it is picked again
const SHARED={
  marbles:['hs-marbles-colour','hs-marbles-colour2','hs-marbles-colour3','hs-marbles-mode','hs-marbles-cmode','hs-marbles-colour-kind','hs-marbles-spin','hs-marbles-png2','hs-marbles-png3','texlib-marbles-2','texlib-marbles-3'],
  confetti:['hs-confetti-lib','hs-confetti-png','hs-confetti-png2','hs-confetti-png3','hs-confetti-colour-mode','texlib-confetti','texlib-confetti-2','texlib-confetti-3'], tag:[]};
// what the regrouped pages keep as well: an animation takes the place of a card's own picture there, on both cards, and each side has its colors
const MORE={marbles:['hs-marbles-lib','hs-marbles-png','hs-marbles-colour-mode','texlib-marbles','hs-marbles-cmode-b','hs-marbles-cmode-c','hs-marbles-cmode-speed'],
  confetti:['hs-confetti-colours','hs-confetti-shade','hs-confetti-shade2','hs-confetti-shade3','hs-confetti-cmode','hs-confetti-cmode-b','hs-confetti-cmode-c','hs-confetti-cmode-speed'],tag:[]};
/* Smoke and Flash: each plays an animation of its own, and the app keeps the customer's own pictures of it beside an item of the library */
const FX={smoke:'smokefb-mode',flash:'flashfb-mode'}, LOOKS={smoke:['texlib-smoke','hs-smoke-ring'],flash:['hs-flash-texture','hs-flash-png','texlib-flash']};
const COLOURS={smoke:['colour-smoke','smoke-colour-mode','smoke-gradient','hs-smoke-morph'],flash:['colour-flash']};
Object.keys(FX).forEach(s=>{ SHARED[s]=COLOURS[s].concat(['','-b','-c','-speed'].map(x=>'hs-'+s+'-cmode'+x)); MORE[s]=LOOKS[s]; });
const shared=slot=>UP()?MORE[slot].concat(SHARED[slot]):SHARED[slot];        // a card's kind of picture stands before its paths: the host clears them with it
// flat extras that draw nothing on the other kind but still cost layers: put away while it is in use
const FLAT={marbles:['hs-marbles-png2','hs-marbles-png3','texlib-marbles-2','texlib-marbles-3'],confetti:['hs-confetti-png2','hs-confetti-png3','texlib-confetti','texlib-confetti-2','texlib-confetti-3'],tag:[],smoke:[],flash:[]};
let api=null, on=false, find='', said={}, kept={}, waits=false, still={}, tabs0={};
const pics=new Map(), asking=new Set();
const M=()=>window.MM||null, P=()=>((M()&&M().S)||{}).params||{}, T=()=>window.MMTexlib||null, sheet=()=>(T()&&T().lib)||{slot:()=>'',redraw(){}};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const m3=()=>window.MMMarble3d, c3=()=>window.MMConfetti3d, fb=()=>window.MMBfxFlipbook, an=()=>window.MMAnimNametag, n3=()=>window.MMNametag3d, al=()=>window.MMAnimLibrary;
const UP=()=>!!(window.MMUiPreview&&MMUiPreview.on());
const infoOf=(x,...a)=>x&&x.info?x.info(...a):null;
const PLAYS={confetti:'bfxfb-mode',marbles:'bfxfb-marbles'}, fxOf=slot=>FX[slot]&&UP()&&fb()&&fb().fx?fb().fx(slot):null;
const column=()=>{ const B=window.MMBuilderV2; return !!(B&&B.on&&B.on()&&!(B.failed&&B.failed())); };

/* ---------------------------------------------------------------- which tabs, and which kind is in use */
function tabs(slot){
  if(!on||!SLOTS[slot]||!column()||slot==='tag'&&UP()||FX[slot]&&!fxOf(slot)) return [];
  const out=['2d'];
  if(slot==='marbles'&&infoOf(m3())||slot==='confetti'&&UP()&&infoOf(c3())&&infoOf(m3())||slot==='tag'&&infoOf(n3())) out.push('3d');
  if((slot==='confetti'||slot==='marbles'&&UP())&&infoOf(fb())||slot==='tag'&&infoOf(an(),'tag')||FX[slot]) out.push('anim');
  return out; }
const takes=slot=>tabs(slot).length>1;
function kind(slot){ const p=P(); if(early===slot) return going[slot];
  if(slot==='marbles') return p['m3d-move']!=='hover'&&shapeOf()!=='off'?'3d':UP()&&infoOf(fb())&&p[PLAYS.marbles]==='on'?'anim':'2d';
  if(slot==='confetti') return shapeOf(slot)!=='off'?'3d':p['bfxfb-mode']==='on'?'anim':'2d';
  if(FX[slot]) return p[FX[slot]]==='on'&&fxOf(slot)?'anim':'2d';
  if(slot==='tag') return p['tag3d-on']===true?'3d':p['tagname-mode']==='animated'?'anim':'2d';
  return '2d'; }
const away=slot=>takes(slot)&&kind(slot)!=='2d';
let going={}, stood={};       // the side somebody just asked for, until it is made; the side that was in use when the sheet's tab was chosen
let early='', aim='';         // the card that is drawn before the host has answered, and what it will be made of (a shape, an animation)
let soon={}, drew={};         // that card's row, until it is made; the side each card on the page was drawn with
/* the regrouped pages go by the design: the host's word comes later (Undo, another design) */
const shapeOf=slot=>slot==='confetti'?(UP()&&c3()?c3().shape():'off'):String((UP()?'':(infoOf(m3())||{}).shape)||P()['m3d-shape']||'off');
const sideOf=slot=>going[slot]||kind(slot);
function tabOf(slot){ const all=tabs(slot), k=sideOf(slot); let t=tabs0[slot]; if(!t) try{ t=localStorage.getItem(TAB+slot); }catch(e){}
  if(sided(slot)&&stood[slot]!==k){ stood[slot]=k; t=tabs0[slot]=k; }
  return all.indexOf(t)>=0?t:all.indexOf(k)>=0?k:'2d'; }
function setTab(slot,t){ if(tabs(slot).indexOf(t)<0) return; tabs0[slot]=t; stood[slot]=sideOf(slot); find=''; try{ localStorage.setItem(TAB+slot,t); }catch(e){} }
/* whoever changed the side: the card is drawn at once, not when the host has answered, and the open sheet goes along; one whose effect is off now closes */
function follow(){ if(typeof document==='undefined') return; if(api&&api.render&&Object.keys(drew).some(s=>sided(s)&&drew[s]!==sideOf(s))){ drew={}; api.render(); }
  const slot=sheet().slot(); if(!slot||!sided(slot)) return;
  if(!shown(slot)){ T().close(); return; }
  const t=document.querySelector('#txl-modal [data-lp-tab][aria-selected="true"]'); if(t&&t.dataset.lpTab!==tabOf(slot)) sheet().redraw(); }
/* the effect of an open sheet is still one of the design's */
function shown(slot){ if(!FX[slot]) return P()['hs-'+slot]===true; const all=((M().S.layerState)||{}).layers||{}, l=slot==='flash'?all.flash:all.effect;
  return !l||!!l.enabled&&(slot==='flash'||(l.kind||P()['fx-effect'])==='smoke'); }
function nextTab(slot,t,k){ const all=tabs(slot), i=all.indexOf(t), n=all.length;
  return k==='ArrowRight'?all[(i+1)%n]:k==='ArrowLeft'?all[(i+n-1)%n]:k==='Home'?all[0]:k==='End'?all[n-1]:''; }
function tabsHtml(slot,tab){ const now=sideOf(slot);
  return `<div class="lp-tabs" role="tablist" aria-label="Library">${tabs(slot).map(t=>`<button type="button" role="tab" id="lp-tab-${t}" data-lp-tab="${t}" aria-controls="lp-panel" aria-selected="${t===tab}" tabindex="${t===tab?0:-1}" class="${t===tab?'on':''}">${NAMES[t]}${t===now?'<i class="txl-dot" title="In use"></i>':''}</button>`).join(' ')}</div>`; }

/* ---------------------------------------------------------------- switching: each kind keeps its own settings */
const flip=slot=>{ const T=window.MMTextureLib; return T&&T.pngUrl?T.pngUrl(slot||'confetti'):''; };
function keep(slot){ const p=P(), k=kind(slot), o={}; const mine=FX[slot]&&k==='anim'; if(!mine||!fxOf(slot).own) (mine?SHARED[slot].concat(slot+'fb-colour'):shared(slot)).forEach(n=>{ o[n]=p[n]==null?FX[slot]?null:'':p[n]; });      // in its own colors an animation takes no color along
  (kept[slot]=kept[slot]||{})[k]=o; if(slot==='confetti') still[k]=flip(); else if(UP()&&(slot==='marbles'||slot==='flash')) still[slot+k]=flip(slot); }
async function put(rows){ const p=P(), all=rows.filter(([k,v])=>(p[k]==null?'':p[k])!==v); if(all.length&&api) await api.writeMany(all); }
async function settle(slot,k){           // after the kind changed: its own settings, or on a first visit the ones on screen
  const had=(kept[slot]||{})[k]; if(had) await put(Object.keys(had).map(n=>[n,had[n]]));
  else if(k!=='2d') await put(FLAT[slot].map(n=>[n,'']));
  const T=window.MMTextureLib; if(!had||!T||!T.given) return;
  if(UP()&&(PLAYS[slot]||slot==='flash')) T.given(slot,still[slot==='confetti'?k:slot+k]||'','',had['hs-'+slot+'-png']);       // the picture belongs to this path: Undo shows another one
  else if(slot==='confetti') T.given('confetti',still[k]||'',''); }
async function stop(slot,to){            // what turns the other kinds off
  const p=P();
  if(slot==='tag'){ if(to!=='3d'&&p['tag3d-on']===true) await api.writeKey('tag3d-on',false); if(to!=='anim'&&p['tagname-mode']==='animated') await an().setMode('still'); if(to!=='3d'&&n3()) await n3().refresh(); }
  else if(slot==='marbles'&&kind(slot)==='anim'){ await api.writeKey(PLAYS.marbles,'off'); await fb().refresh(); }
  else if(slot==='marbles'){ lastShape[slot]=String(P()['m3d-shape']||''); await m3().write('m3d-shape','off'); }
  else if(FX[slot]){ await api.writeKey(FX[slot],'off'); await fb().refresh(); }
  else if(kind(slot)==='3d'){ lastShape[slot]=shapeOf(slot); await c3().write('c3d-shape','off'); }
  else { await api.writeKey('bfxfb-mode','off'); await fb().refresh(); } }
async function to2d(slot){
  if(sided(slot)&&!working&&kind(slot)!=='2d') return toSide('2d',slot);          // a flat texture was picked in the sheet
  said[slot]=''; if(slot==='confetti'&&waits){ waits=false; an().close(); }
  if(slot==='marbles'&&m3()) m3().clear(); if((slot==='confetti'||UP()&&slot==='marbles'||FX[slot])&&fb()) fb().clear();
  if(kind(slot)!=='2d'){ keep(slot); await stop(slot,'2d'); if(PLAYS[slot]&&kind(slot)!=='2d') await stop(slot,'2d'); if(kind(slot)==='2d') await settle(slot,'2d'); }       // a design can hold a shape and an animation
  paint(); }
/* The regrouped pages: another kind, or another animation. Every change goes over 2D, so each kind's settings are put away and come back.
   id: a shape, or an animation the app has ("mine" = the design's own, else an item of the library). '' or what went wrong; ' ' = stopped. */
async function change(slot,to,id,files){
  ownNow(); const was=kind(slot); if(was!=='2d'&&was!==to) await to2d(slot);
  if(to==='2d') return files?ownPicture(slot,files[0]):'';
  if(FX[slot]) return fxPlay(slot,id,files);
  if(to==='3d'){ await pick(slot,'3d',id,files); return said[slot]; }
  const x=fb(), had=was==='anim'?null:(kept[slot]||{}).anim, before=JSON.stringify(P()['bfxfb-frames']); x.clear(); if(was!=='anim') keep(slot);
  if(id==='mine') await ownBack();
  await (files?x.add(files,slot):x.use(slot,id,nameOf(id)));
  if(x.problem()) return x.problem(); if(kind(slot)!=='anim'||files&&was==='anim'&&JSON.stringify(P()['bfxfb-frames'])===before) return ' ';
  await put(FLAT[slot].concat('texlib-'+slot).map(n=>[n,'']));
  if(id==='mine'&&had) await put(shared(slot).filter(n=>!/^texlib-|-(lib|png\d?)$/.test(n)).map(n=>[n,had[n]]));       // its colors on this card
  return ''; }
/* Smoke and Flash: the app takes the card's other look away itself, and brings the own pictures back with their speed. AGAIN: what the design has */
const AGAIN='again';
async function fxPlay(slot,id,files){ const x=fb(), was=kind(slot), had=was==='anim'?null:(kept[slot]||{}).anim, at=()=>P()[slot+'fb-frames'], before=at(); x.clear(); if(was!=='anim') keep(slot);
  await (files?x.add(files,slot):x.use(slot,id===AGAIN?'mine':id==='mine'?'own':id,nameOf(id,slot)));
  if(x.problem()) return x.problem(); if(kind(slot)!=='anim'||files&&was==='anim'&&at()===before) return ' ';
  if(id===AGAIN&&had&&Object.keys(had).length){ await put(SHARED[slot].concat(slot+'fb-colour').filter(n=>n in had).map(n=>[n,had[n]])); await x.refresh(); }       // the colors it had on this card
  return ''; }
/* a flat picture on the Smoke is a texture of the customer's own in the texture library, as "Your PNG" in the sheet makes it */
async function ownTexture(slot,file){ const dataUrl=await new Promise(ok=>{ const r=new FileReader(); r.onload=()=>ok(r.result); r.onerror=()=>ok(''); r.readAsDataURL(file); });
  let r=null; try{ r=dataUrl&&await M().bridge.texlib('add',{category:slot,name:file.name,dataUrl}); }catch(e){ r=e&&e.data; }
  if(!r||!r.ok) return (r&&r.error)||BROKEN; await put([['texlib-'+slot,{category:slot,id:r.entry.id,tint:'',opacity:100}]]); return ''; }
/* the customer's own PNG on a card: in its own colors until one is picked, as an animation. The first of the card's pictures. */
async function ownPicture(slot,file){ if(slot==='smoke') return ownTexture(slot,file); const x=fb(), r=await x.picture(file,slot), k='hs-'+slot; if(!r) return x.problem()||' ';
  window.MMTextureLib.given(slot,r.url,r.name,r.path); await put(slot==='flash'?[[k+'-texture','png'],[k+'-png',r.path],['texlib-'+slot,'']]:[[k+'-lib','png'],[k+'-png',r.path],[k+'-colour-mode','keep'],['texlib-'+slot,'']]); return ''; }
/* the animated particle of the library the design holds, and the first one there is. Smoke and Flash have a list each */
const group=slot=>FX[slot]?slot:'', item=slot=>String(P()[(FX[slot]?slot+'fb':'bfxfb')+'-item']||'').split(':')[0], inLib=(id,slot)=>al()&&id?al().find(id,group(slot)):null;
const nameOf=(id,slot)=>(inLib(id==='mine'&&!FX[slot]||id===AGAIN?item(slot):id,slot)||{}).label||'', first=slot=>((al()?al().items(group(slot)):[])[0]||{}).id||'';
/* The customer's own animation: the design has room for one, so it is kept here while an item of the library takes its place. */
let mine=null;
const RIM=256/224;            // the sheet's cells have a clear rim (bfx_flipbook_sheet.lay: this one, times larger), the still picture of see-through ones has none
function ownNow(){ const p=P(), i=infoOf(fb()), at=p['bfxfb-frames'], who=Object.keys(PLAYS).find(s=>kind(s)==='anim');
  if(!at||item()) return mine;
  if(!mine||mine.at!==at) mine={at,keys:{},still:'',path:'',clip:null};
  if(!who||!i||i.note) return mine;
  ['frames','from','back','fps','play','item'].forEach(k=>{ mine.keys['bfxfb-'+k]=p['bfxfb-'+k]==null?'':p['bfxfb-'+k]; });
  const url=flip(who); if(url) Object.assign(mine,{still:url,path:p['hs-'+who+'-png']});
  if(i.sheetUrl&&url&&Object.keys(PLAYS).every(s=>kind(s)!=='anim'||(p['hs-'+s+'-colour-mode']||'keep')==='keep'))       // not in the card's colors: the still has its own
    mine.clip={url:i.sheetUrl,cols:i.cols,rows:i.rows,frames:i.frames,hero:i.hero||1,fps:i.fps,zoom:(i.solid&&i.back==='off'?1:RIM)*(i.larger||1)};
  return mine; }
/* the same for Smoke and Flash, whose own pictures the app keeps: the still it gives, and what the tile plays since they were last in use in their own colors */
const played={};
function fxOwn(slot){ const i=fxOf(slot); if(!i||!i.mine) return null; const n=fb().fx('numbers')||{}, g=n.grid||[7,7];
  if(i.sheetUrl&&!i.item&&i.own) played[slot]={still:i.still,clip:{url:i.sheetUrl,cols:g[0],rows:g[1],frames:i.frames,hero:i.hero||1,fps:i.fps,zoom:n.zoom||1}};
  const c=played[slot]; return {still:i.still,clip:c&&c.still===i.still?c.clip:null}; }
async function ownBack(){ const m=ownNow(), p=P(); if(!m||p['bfxfb-frames']===m.at) return;
  for(const s of Object.keys(PLAYS)) if(kind(s)==='anim'&&m.path){ await put([['hs-'+s+'-png',m.path]]); window.MMTextureLib.given(s,m.still,'',m.path); }       // the picture of a card says which animation is meant
  await put(Object.entries(m.keys)); }
function made(){ if(!waits) return; waits=false; put(FLAT.confetti.map(n=>[n,''])).then(paint); }      // the name typed on the card is an animation now

async function pick(slot,tab,id,files){
  if(!takes(slot)) return;
  said[slot]=''; const was=kind(slot), before=JSON.stringify([P()['bfxfb-frames'],P()['hs-confetti-png'],P()['bfxfb-mode']]);
  if(tab==='2d'){ await to2d(slot); if(slot==='tag') tagSource(id); return paint(); }
  if(was!==tab) keep(slot);
  if(slot==='marbles'){
    const x=m3(), i=infoOf(x); x.clear();
    if(id==='import'||id==='custom'&&(files||!i.model)) await (files?x.add(files):x.pick()); else await x.write('m3d-shape',id==='mine'?'custom':id);      // mine = the model the design has
    said[slot]=x.problem()||''; if(kind(slot)==='3d'&&was!=='3d') await settle(slot,'3d'); }
  else if(slot==='confetti'&&tab==='3d'){ await c3().write('c3d-shape',id); if(kind(slot)==='3d'&&was!=='3d') await settle(slot,'3d'); }
  else if(slot==='tag'){
    if(was!=='2d'&&was!==tab) await stop(slot,tab);
    if(tab==='3d') await n3().start(id); else { const ready=await an().start('tag'); if(!ready) toField('tag'); } }
  else if(id==='name'){ waits=true; const ready=await an().start('');
    if(ready){ waits=false; if(kind(slot)==='anim') await put(FLAT.confetti.map(n=>[n,''])); } else toField(''); }
  else if(id==='mine'){ if(was==='anim') return; const f=String(P()['bfxfb-frames']||''), png=f+(f.indexOf('\\')>=0?'\\':'/')+'still.png', had=(kept.confetti||{}).anim;
    await settle(slot,'anim'); if(!had||had['hs-confetti-png'].replace(/\\/g,'/')!==png.replace(/\\/g,'/')) await put([['hs-confetti-lib','png'],['hs-confetti-png',png],['hs-confetti-colour-mode','keep']]);
    await api.writeKey('bfxfb-mode','on'); await fb().refresh(); waits=false; an()&&an().close&&an().close(); }
  else { const x=fb(); x.clear(); await (files?x.add(files):x.pick(id)); said[slot]=x.problem()||'';
    if(kind(slot)==='anim'&&JSON.stringify([P()['bfxfb-frames'],P()['hs-confetti-png'],P()['bfxfb-mode']])!==before){ waits=false; await put(FLAT.confetti.map(n=>[n,''])); } }
  paint(); }
function toField(place){ if(typeof document==='undefined') return; const t=T(); if(t&&t.close) t.close();
  // the card is drawn a few times while the host answers: the cursor stays with the name unless the customer went elsewhere
  [60,250,600,1200].forEach(ms=>setTimeout(()=>{ const a=document.activeElement, f=document.querySelector(`[data-an-key="text"]${place?'[data-an-at="tag"]':':not([data-an-at])'}`);
    if(f&&f.focus&&(!a||a===document.body||a.hasAttribute('data-txl-open'))) f.focus(); },ms)); }
function tagSource(id){ const b=typeof document!=='undefined'&&document.querySelector(`#sign-mode [data-value="${id}"]`); if(b&&b.click) b.click();
  const t=T(); if(t&&t.close) t.close();
  if(id==='text') setTimeout(()=>{ const f=document.getElementById('sign-text'); if(f&&f.focus) f.focus(); },60); }

/* ---------------------------------------------------------------- UI preview: back to a kind with what it had (toSide). 3D puts the last
   shape back (the customer's model, else a ball, on Confetti a star), 2D the last texture, Animated the design's animation. A pack has room for
   one, so both cards play the same. One step of Undo. In the Library the tab of a kind that is not in use offers it: "Back to Skull". */
let lastShape={}, space=0;
const FAILED='That did not work. Try again.';
const sided=slot=>UP()&&!!(PLAYS[slot]||FX[slot])&&tabs(slot).length>1;
/* what a kind that is not in use had last, in words; '' = nothing, then there is only the choice below its tab */
const PLAIN=['','classic','default','default-glow'];
function last(slot,tab){ if(!sided(slot)||sideOf(slot)===tab||tabs(slot).indexOf(tab)<0) return '';
  if(tab==='2d'){ const p=(kept[slot]||{})['2d']||(kind(slot)==='3d'?P():{}), v=n=>String(p[n]==null?'':p[n]), lib=v(slot==='flash'?'hs-flash-texture':`hs-${slot}-lib`);
    return lib==='png'&&v(`hs-${slot}-png`)?'your picture':v('texlib-'+slot)||lib!=='png'&&PLAIN.indexOf(lib)<0?'the last texture':''; }
  if(tab==='3d'){ const own=slot==='marbles'&&P()['m3d-model']&&m3().imports(); if(!lastShape[slot]&&!own) return ''; const id=shapeNow(slot), i=infoOf(m3()); return id==='mine'?i.model||'your model':(i.shapes.find(s=>s.id===id)||{}).label||''; }
  if(FX[slot]) return item(slot)?nameOf(AGAIN,slot):(fxOf(slot)||{}).mine?'your animation':'';
  return item()?nameOf('mine'):P()['bfxfb-frames']||mine?'your animation':''; }
const back=(slot,tab)=>{ const name=last(slot,tab); return name?`<button type="button" class="txl-alt" data-lp-last="${tab}">Back to ${esc(name)}</button>`:''; };
function shapeNow(slot){ const i=infoOf(m3()), balls=slot==='marbles', mine=balls&&P()['m3d-model']?'mine':'', last=lastShape[slot], has=id=>id==='mine'||id&&id!=='off'&&id!=='custom'&&i.shapes.some(s=>s.id===id);
  return [last==='custom'?mine:last,m3().imports()?mine:'',balls?'ball':'star'].find(has)||(i.shapes.find(s=>has(s.id))||{}).id; }
async function toSide(to,of){ const slot=of||'marbles', press=['side',slot,to].join(' '); if(!sided(slot)||tabs(slot).indexOf(to)<0) return;
  if(working) return later(press,toSide,to,slot); if(kind(slot)===to) return;
  const has=FX[slot]?item(slot)||(fxOf(slot)||{}).mine:P()['bfxfb-frames']||mine, list=to==='anim'?[has?FX[slot]?AGAIN:'mine':'',first(slot)].filter(Boolean):to==='3d'?[shapeNow(slot)]:[''], at=list[0]===AGAIN?item(slot)||'mine':list[0];
  if(!list.length){ setTab(slot,'anim'); T().open(slot); return; }           // nothing to play yet: the Library, where one is added
  working=true; doing=press; said[slot]=''; go(slot,to,at); picking=to==='anim'?at:''; paint();
  const work=async()=>{ let why=''; for(const id of list){ why=await change(slot,to,id); if(kind(slot)===to) return ''; } return (why||'').trim()||FAILED; };
  try{ said[slot]=await window.MMUiPreviewTag.step(work); } finally { working=false; picking=''; there(slot); } setTab(slot,kind(slot)); paint(); return after(); }
/* The side that was asked for stands at once, with its own settings as far as they are known here; the host's come under its row. The card
   keeps its height meanwhile. */
const there=slot=>{ going[slot]=soon[slot]=''; };
function go(slot,to,id){ going[slot]=to; soon[slot]=''; aim=id||''; space=0; const q=s=>typeof document==='undefined'?null:document.querySelector(`#bfx [data-${s}="${slot}"]`), b=q('lp-box')||q('txl-open'), top=b&&(b.closest('.bfx-row')||b), last=top&&top.parentElement.lastElementChild;
  if(last&&last!==top) space=Math.max(0,Math.round(last.getBoundingClientRect().bottom-top.getBoundingClientRect().bottom)-12); }
function ahead(t,b){ const to=going[t], p=P(), set=(kept[t]||{})[to]||{}, was=Object.keys(set).map(k=>[k,k in p,p[k]]); early=t; Object.assign(p,set);
  try{ const r=(to==='2d'?b.texture():row(t)).replace(/ data-txl-sig="[^"]*"/,' data-txl-sig="soon"'); soon[t]=(r.match(/<div class="txl-row"[^]*?<\/div>/)||[r])[0];
    return to==='2d'?b.colours()+r+b.strip()+b.plain():`<div class="lp-ahead" style="min-height:${space}px">${b.colours()+r}</div>`; }
  finally{ early=''; was.forEach(([k,had,v])=>{ if(had) p[k]=v; else delete p[k]; }); } }
const LONG='Simplifying your model… A big one can take up to a minute.';
/* one box for every kind of file, in the Name tag's dress; how far a file is and what does not work stand right under it */
let filing='';                // the card whose file is being read
function boxHtml(slot){ if(!sided(slot)||!infoOf(fb())) return ''; const own3d=models(slot), what=own3d?'a picture, a GIF or clip, or a 3D model':'a picture, a GIF or a clip', now=filing===slot;
  return `<div class="drop dz sgn-drop uip-drop" data-lp-box="${slot}" role="button" tabindex="0" aria-label="Drop ${what}, or choose one"${now?' aria-busy="true"':''}><b>Drop ${what}</b><small class="sgn-hint">PNG &middot; GIF, MP4 or WebM${own3d?' &middot; GLB or OBJ':''}</small>${own3d?`<small class="sgn-hint">${m3().LIMIT}</small>`:''}<span class="sgn-or">or <button type="button" class="link" data-lp-file="${slot}">Choose file</button></span></div>`+
    (now&&fb().busy()?`<div class="bfx-row bfx-busy"><span class="bfx-cap" role="status">${esc(fb().text())}</span><button type="button" class="link" data-bf-stop="1">Stop</button></div>`:now&&m3()&&m3().busy()?`<div class="bfx-cap" role="status">${LONG}</div>`:''); }

/* ---------------------------------------------------------------- the row on the card */
const glyph=t=>`<span class="txl-face lp-word"><b>${t}</b></span>`, img=u=>u?`<span class="txl-face"><img src="${esc(u)}" alt=""></span>`:'<span class="txl-face empty"></span>';
const shapeName=s=>s.id==='custom'?(infoOf(m3()).model||'Import 3D Model'):s.label;
function sign(){ const s=((M()&&M().S)||{}).sign; return s&&(s.name||s.rawUrl||s.cutoutUrl)?s:null; }
function current(slot){            // null = a flat texture (texlib-picker.js names it)
  const k=kind(slot);
  const soon=early===slot;
  if(PLAYS[slot]&&k==='3d'){ const i=infoOf(m3()), its=slot==='marbles'?i:infoOf(c3()); if(!i) return null; const id=!soon?UP()?shapeOf(slot):i.shape:aim==='mine'||aim==='import'?'custom':aim, s=i.shapes.find(x=>x.id===id); return {name:s?shapeName(s):its.model||(soon?'Your model':'Missing'),face:img(s&&s.url||pics.get(id)||its.pictureUrl),kind:k}; }
  if(PLAYS[slot]&&k==='anim'){ const a=slot==='confetti'&&!soon&&infoOf(an(),''), file=soon&&aim==='clip', r=file?null:inLib(soon&&aim!=='mine'?aim:item());
    return {name:a&&a.playing?'Animated Name Tag':r?r.label:UP()?'Your animation':'Animation',face:file?play:img(r?al().still(r,true):soon&&mine?mine.still:flip(slot)),kind:k}; }
  if(FX[slot]&&k==='anim'){ const i=fxOf(slot)||{}, r=soon&&aim==='clip'?null:inLib(soon?aim:item(slot),slot);
    return {name:r?r.label:'Your animation',face:soon&&aim==='clip'?play:r?img(al().still(r,true)):i.still?img(i.still):play,kind:k}; }
  if(slot!=='tag') return null;
  if(k==='3d'){ const i=infoOf(n3())||{styles:[]}, s=i.styles.find(x=>x.id===i.style); return {name:s?s.label:'3D name tag',face:i.frontUrl?img(i.frontUrl):glyph('3D'),kind:k}; }
  if(k==='anim') return {name:'Animated Name Tag',face:glyph('Aa'),kind:k};
  const s=sign(); return {name:s?s.name||'Your tag':'Your tag',face:s&&(s.cutoutUrl||s.rawUrl)?img(s.cutoutUrl||s.rawUrl):glyph('Aa'),kind:k}; }
const sigOf=slot=>{ const c=current(slot); return c?[c.kind,c.name,c.face.length].join('|'):''; };
function row(slot){ const c=current(slot);
  return `<div class="txl-row" data-txl-row="${slot}" data-txl-embed="1" data-txl-sig="${esc(sigOf(slot))}"><span class="txl-row-lab">${UP()?({'3d':'3D shape',anim:'Animation'})[c.kind]||'Library':'Library'}</span><button type="button" class="txl-row-btn" data-txl-open="${slot}" aria-haspopup="dialog">${c.face}<b>${esc(c.name)}</b><em>Change</em></button></div>`; }
const held=()=>working||!!(fb()&&fb().busy()), says=slot=>said[slot]===NOT_YET&&!held()?'':said[slot]||'';          // "still reading" is true only as long as something is read
const why=slot=>says(slot)?`<div class="bfx-why" role="alert">${esc(says(slot))}</div>`:'';

/* ---------------------------------------------------------------- the card: the settings of the kind in use, nothing else */
function card(t,b){
  const k=kind(t); if(UP()){ along(); return neat(t,k,b); } const top=b.texture()+(k==='3d'?'':why(t));
  if(t==='marbles'&&k==='3d') return top+b.colours()+m3().controls(api&&api.rng?api.rng('hs-marbles-spin','marbles','Spin'):'');
  if(t==='confetti'&&waits) return top+'<div class="bfx-cap" role="status">Confetti stays as it is until your name is ready.</div>'+an().panel('');
  if(t==='confetti'&&k==='anim'){ const i=infoOf(fb()), a=infoOf(an(),''), name=!!(a&&a.playing);
    return top+(i&&!i.active&&!i.note?'<div class="bfx-why" role="status">Confetti draws another picture now, so this is not playing. Pick it again in the Library.</div>':'')+(name?an().panel(''):b.colours())+fb().controls()+b.plain(); }
  return top+b.colours()+b.strip()+b.plain(); }
/* the card was drawn: an open sheet goes with the side it shows */
let due=false; const along=()=>{ if(due) return; due=true; Promise.resolve().then(()=>{ due=false; follow(); }); };
/* UI preview: Color, Texture, Movement in that order; a 3D shape and an animation have no flat texture rows */
const OLD='<div class="bfx-cap" data-uip-typed="1">Made with the old typed name. It still works and exports as it is.</div>';
const isFx=t=>{ const i=fxOf(t); return i&&{note:i.note,active:i.playing,own:i.own,rest:i.rest}; }, about=t=>{ const i=FX[t]?isFx(t):infoOf(fb()); return [i,t==='marbles'?i&&i.marbles:i]; };
const rests=t=>{ const [i,x]=about(t); return i&&!i.note&&i.rest?`<div class="bfx-why" role="status">${esc(i.rest)}</div>`:i&&fb().fresh()&&!i.note&&!(x&&x.active)?`<div class="bfx-why" role="status">${SLOTS[t]} draws another picture now, so this is not playing. Pick it again in the Library.</div>`:''; };
const ownColours=t=>{ const x=about(t)[1]; return x&&x.active&&x.own?'<div class="bfx-cap" data-lp-own="1">The animation keeps its own colors until you pick one here.</div>':''; };
const ownColour=()=>infoOf(c3()).tint?'<div class="bfx-cap" data-lp-own="1">The shape keeps its own color until you pick one here.</div>':'';
function neat(t,k,b){
  drew[t]=sideOf(t); const box=boxHtml(t), top=box+(box?why(t):''), said=box?'':why(t); if(going[t]) return top+ahead(t,b);
  if(k==='3d') return top+b.colours()+(t==='marbles'?row(t)+m3().controls(''):ownColour()+row(t)+c3().controls())+b.plain();
  if(k==='anim'){ const a=t==='confetti'&&infoOf(an(),''); return top+b.colours()+ownColours(t)+row(t)+(a&&a.playing?OLD:'')+rests(t)+said+fb().controls(t,filing===t)+b.plain(); }
  return top+b.colours()+b.texture()+said+b.strip()+b.plain(); }
function tag(b){
  const k=kind('tag'), top=row('tag')+why('tag');
  if(k==='3d') return top+(sign()?'':b.source())+n3().controls()+(P()['motion-preset']==='firework'?b.moves():'');
  return top+(k==='anim'?an().panel('tag'):b.source()+b.flip())+b.moves(); }

/* ---------------------------------------------------------------- the two other tabs in the sheet */
const tile=(id,face,name,sub,o)=>`<button type="button" class="txl-cell lp-tile${o&&o.on?' on':''}${o&&o.add?' lp-add':''}" data-lp-pick="${esc(id)}"${o&&o.drop?' data-lp-drop="1"':''}${o&&o.busy?' disabled':''} aria-pressed="${!!(o&&o.on)}" title="${esc(name)}">${face}<b>${esc(name)}</b>${sub?`<small>${esc(sub)}</small>`:''}</button>`;
const plus='<span class="txl-face lp-plus"><i></i></span>', play='<span class="txl-face lp-play"><i></i></span>';
function list(slot,tab){             // [id, face, name, sub, options]
  const k=kind(slot), here=k===tab;
  if(tab==='anim'&&UP()) return clips(slot,here);
  if(slot==='marbles'||slot==='confetti'&&tab==='3d'){ const i=infoOf(m3()), q=find.trim().toLowerCase(), balls=slot==='marbles', own=balls&&i.shapes.find(s=>s.id==='custom'), busy=m3().busy(), now=balls?i.shape:early===slot?aim:shapeOf(slot);
    return (own&&!q?[[i.model?'import':'custom',plus,'Import 3D Model','GLB or OBJ',{add:true,drop:true,busy}]]:[])
      .concat(own&&i.model&&(!q||i.model.toLowerCase().indexOf(q)>=0)?[['custom',i.shape==='custom'&&i.pictureUrl?img(i.pictureUrl):img(own.url||pics.get('custom')),i.model,'',{on:here&&i.shape==='custom',busy}]]:[])
      .concat(i.shapes.filter(s=>s.id!=='off'&&s.id!=='custom'&&(!q||s.label.toLowerCase().indexOf(q)>=0)).map(s=>[s.id,img(s.url||pics.get(s.id)),s.label,'',{on:here&&s.id===now}])); }
  if(slot==='confetti'){ const a=infoOf(an(),''), busy=fb().busy(), named=here&&!!(a&&a.playing);
    return (a?[['name',glyph('Aa'),'Animated Name Tag','Type a name, pick a look',{on:named,busy}]]:[])
      .concat(fb().tiles.map(([id,name,what])=>[id,id==='clip'?play:plus,name,what,{add:true,drop:true,busy}]))
      .concat(P()['bfxfb-frames']||P()['bfxfb-count']?[['mine',flip()&&here?img(flip()):still.anim?img(still.anim):play,a&&a.text&&(named||!here&&a.text)?a.text:'Your animation','In this design',{on:here&&!named||named,busy}]]:[]); }
  if(tab==='3d'){ const i=infoOf(n3()); return i.styles.map(s=>[s.id,here&&s.id===i.style&&i.frontUrl?img(i.frontUrl):glyph(s.id==='plaque'?'<u>Aa</u>':'Aa'),s.label,'',{on:here&&s.id===i.style}]); }
  if(tab==='anim') return [['name',glyph('Aa'),'Animated Name Tag','Type a name, pick a look',{on:here}]];
  return [['upload',plus,'Upload PNG','Your own picture',{add:true}],['text',glyph('Aa'),'Type a name','Pick a font and color',{}]]; }
/* the regrouped pages: one flat grid, the same for both cards. No typed name and no sprite sheet (old designs that have one keep it). */
function clips(slot,here){ const busy=reading(), [id,name]=fb().tiles[0], own=FX[slot]?fxOwn(slot):ownNow(), now=picking||(here?item(slot)||'mine':'');
  return [[id,play,name,'',{add:true,drop:true,busy}]]
    .concat(own?[['mine',own.still&&al()?al().face('mine',own.still,own.clip):play,'Your animation','',{on:now==='mine',busy}]]:[])
    .concat((al()?al().items(group(slot)):[]).map(r=>[r.id,al().face(r.id,al().still(r),al().clip(r)),r.label,'',{on:now===r.id,busy}])); }
function side(slot,tab){ const c=current(slot), here=kind(slot)===tab;
  if(!here) return `<aside class="txl-side"><div class="txl-name"><b>In use now</b><small>${esc(c?c.name+', '+NAMES[c.kind]:'A flat texture, 2D Textures')}</small></div><p class="txl-hint">It stays until you pick something here. Its settings are kept for when you go back.</p>${back(slot,tab)}</aside>`;
  return `<aside class="txl-side"><div class="txl-big">${c.face.replace('class="txl-face','class="txl-face big')}</div><div class="txl-name"><b>${esc(c.name)}</b><small>In use</small></div><p class="txl-hint">${esc(tab==='3d'&&PLAYS[slot]?'Color, look, size and spin are on the card.':'Its settings are on the card.')}</p></aside>`; }
let picking='';               // the animation that was just clicked: its tile is marked at once, and nothing else on the sheet moves
const reading=()=>fb().busy()&&!picking, reads=slot=>!!(PLAYS[slot]||FX[slot])&&!!infoOf(fb())&&reading();
function error(slot,tab){ return tab==='2d'&&slot!=='tag'?'':says(slot); }
const own=(slot,tab)=>slot==='tag'||tab!=='2d';       // drawn here; the other 2D tabs are the texture library's
function body(slot,tab){ if(going[slot]&&!early){ early=slot; try{ return body(slot,tab); } finally{ early=''; } }
  const rows=list(slot,tab), shapes=!!PLAYS[slot]&&tab==='3d', balls=shapes&&slot==='marbles', imports=balls&&infoOf(m3()).shapes.some(s=>s.id==='custom'), busy=slot==='confetti'?reading():UP()&&reads(slot), flat=UP()&&tab==='anim'&&!!(PLAYS[slot]||FX[slot]), e=error(slot,tab);
  return `<div class="txl-body one lp-body" id="lp-panel" role="tabpanel" aria-labelledby="lp-tab-${tab}"><section class="txl-main">`+
    (shapes?`<div class="txl-tools"><input class="txl-q" type="search" placeholder="Search shapes" value="${esc(find)}" data-lp-q="1" aria-label="Search shapes"></div>`:'')+(imports?`<div class="lp-rights">${RIGHTS}${UP()?` ${m3().LIMIT}`:''}</div>`:'')+(flat?`<div class="lp-rights">${esc(fb().tiles[0][2])}</div>`:'')+(balls&&m3().busy()?`<div class="lp-busy"><span role="status">${LONG}</span></div>`:'')+
    (busy?`<div class="lp-busy"><span role="status">${esc(fb().text())}</span><button type="button" class="txl-alt" data-lp-stop="1">Stop</button></div>`:'')+(e?`<div class="txl-err" role="alert"><span>${esc(e)}</span></div>`:'')+
    `<div class="txl-grid lp-grid" data-lp-grid="1"><div class="lp-cells${flat?' lp-clips':shapes?'':' lp-wide'}">${rows.map(r=>tile(...r)).join('')||'<p class="txl-empty">No shapes match.</p>'}</div></div></section>${side(slot,tab)}</div>`; }
/* what the sheet shows, without the pictures: when it changes the sheet is drawn again; a picture goes into its own tile */
const sig=(slot,tab)=>body(slot,tab).replace(/src="[^"]*"/g,'').replace(/txl-face empty"><\/span>/g,'txl-face"><img  alt=""></span>');
async function ask(slot,first,last){ if(!PLAYS[slot]||tabs(slot).indexOf('3d')<0) return;
  const rows=list(slot,'3d').filter(r=>r[0]!=='custom'&&r[0]!=='import'), have=new Map(infoOf(m3()).shapes.map(s=>[s.id,s.url]));
  const want=rows.slice(first,last).map(r=>r[0]).filter(id=>!have.get(id)&&!pics.has(id)&&!asking.has(id)); want.forEach(id=>asking.add(id));
  while(want.length){ const ids=want.splice(0,AT_ONCE); let r=null; try{ r=await M().bridge.getShapePictures(ids); }catch(e){ r=null; }
    ids.forEach(id=>asking.delete(id)); Object.entries((r&&r.pictures)||{}).forEach(([id,u])=>{ pics.set(id,u); fill(id,u); }); } }
function fill(id,url){ if(typeof document==='undefined') return; document.querySelectorAll('#txl-modal [data-lp-pick]').forEach(c=>{ if(c.dataset.lpPick!==id) return; const f=c.querySelector('.txl-face'); if(f) f.outerHTML=img(url); }); }
function look(){ if(typeof document==='undefined') return; const g=document.querySelector('#txl-modal [data-lp-grid]'); if(!g||!g.getBoundingClientRect) return;
  if(g.querySelector('[data-al]')){ al().more(group(sheet().slot()),true); al().look(); return; }
  const box=g.getBoundingClientRect(), cells=[...g.querySelectorAll('[data-lp-pick]')].filter(c=>c.dataset.lpPick!=='custom'&&c.dataset.lpPick!=='import'), seen=cells.map((c,i)=>[c.getBoundingClientRect(),i]).filter(([r])=>r.bottom>box.top-60&&r.top<box.bottom+60).map(x=>x[1]);
  if(seen.length) ask(sheet().slot(),seen[0],seen[seen.length-1]+1); }
function paint(){ if(api&&api.render) api.render(); sheet().redraw(); }

/* ---------------------------------------------------------------- clicks and keys inside the sheet */
const at=(e,sel)=>{ const t=e.target&&e.target.closest?e.target.closest(sel):null; return t&&t.closest('#txl-modal')?t:null; };
let working=false;
/* One press at a time. One that comes while the press before is still being made is done right after it: the last one counts, and none is made
   twice. While a file is being read no press is taken. */
let doing='', next=null;
const file=()=>!!filing||!!(fb()&&reading())||!!(m3()&&m3().busy());
function later(press,...a){ if(!file()) next=press===doing?null:a; }
function after(){ const n=next; next=null; return n?n[0](...n.slice(1)):undefined; }
async function run(slot,tab,id,files){ const press=['pick',slot,tab,id].join(' '); if(working) return files?undefined:later(press,run,slot,tab,id);
  if(UP()&&(PLAYS[slot]||FX[slot])&&tab!=='2d'&&(tab==='anim'||kind(slot)!==tab)) return stepped(slot,tab,id,files);
  working=true; doing=press; try{ await pick(slot,tab,id,files); } finally { working=false; } return after(); }
/* a pick that changes the kind, or the animation: one step of Undo, and a file that does not work leaves everything as it was */
async function stepped(slot,tab,id,files){
  if(tab==='anim'&&!files&&id!=='mine'&&fb().tiles.some(t=>t[0]===id)) return choose(slot);
  if(tab==='anim'&&!files&&kind(slot)==='anim'&&id===(item(slot)||'mine')) return;
  const was=tabOf(slot); working=true; doing=['pick',slot,tab,id].join(' '); said[slot]=''; if(kind(slot)!==tab) go(slot,tab,id); if(files) filing=slot; else if(tab==='anim') picking=id; paint();
  try{ const why=await window.MMUiPreviewTag.step(async()=>{ const w=await change(slot,tab,id,files); return w||(kind(slot)===tab?'':FAILED); }); said[slot]=why.trim(); } finally { working=false; filing=picking=''; there(slot); }
  if(fb()) fb().clear(); if(kind(slot)!==tab) setTab(slot,own(slot,was)?was:tab);          // it did not work: everything is as it was, and the reason stands where it can be read
  paint(); return after(); }
/* the page's own file window: the host's does not know the card */
function choose(slot,all){ const i=document.createElement('input'); i.type='file'; i.accept=(all?'.png,.webp,':'')+'.gif,.mp4,.webm'+(all&&models(slot)?',.glb,.obj':''); i.onchange=()=>take(slot,i.files); i.click(); }
/* a file, wherever it was dropped or chosen: what it is decides the side. The look at it is the Name tag's own (ui-preview-tag.js). */
const ONE='Drop one file at a time.', NO_FILE='That was not a file. Save it on your PC first, then drop it here.', NOT_YET='Still reading the file before. Drop the next one when it is done.', models=slot=>slot==='marbles'&&!!infoOf(m3())&&m3().imports();
const wrong=slot=>`That file does not work here. Use PNG, GIF, MP4 or WebM${models(slot)?', GLB or OBJ':''}.`;
const SQUARE='A JPG has no see-through background, so every piece would be a solid square in game. Use a PNG with a transparent background.', BROKEN='That picture could not be read. Save it again as a PNG and try again.';
/* the host takes PNG: a WebP becomes one here */
async function asPng(file){ if(!/webp$/i.test(file.type)) return file; let im; try{ im=await createImageBitmap(file); }catch(e){ return null; }
  const c=document.createElement('canvas'); c.width=im.width; c.height=im.height; c.getContext('2d').drawImage(im,0,0);
  const b=await new Promise(ok=>c.toBlob(ok,'image/png')); return b&&new File([b],file.name.replace(/\.webp$/i,'.png'),{type:'image/png'}); }
const isModel=f=>/\.(glb|gltf|obj)$/i.test(f.name||''), noModel=slot=>tabs(slot).indexOf('3d')<0||slot!=='marbles'&&m3().imports()?wrong(slot):m3().OFF;       // a model is Marbles' only
async function take(slot,list){ const files=[...(list||[])], say=text=>{ said[slot]=text; paint(); }; if(!sided(slot)) return; if(held()||!files.length) return say(held()?NOT_YET:NO_FILE);
  if(!models(slot)&&files.some(isModel)&&tabs(slot).indexOf('3d')>=0) return say(noModel(slot));
  if(files.length>1) return say(ONE);
  const got=await window.MMUiPreviewTag.sniff(files[0]), k=got?got.kind:'', f=got&&got.file; if(held()) return say(NOT_YET);          // another drop was quicker
  if(k==='3d') return models(slot)?stepped(slot,'3d','import',[f]):say(noModel(slot));
  if(!infoOf(fb())) return;          // nobody takes a picture or a clip in this build
  if(k==='still'){ if(/jpe?g$/i.test(f.type)) return say(SQUARE); const png=await asPng(f); return held()?say(NOT_YET):png?stepped(slot,'2d','png',[png]):say(BROKEN); }
  return k?stepped(slot,'anim','clip',[f]):say(wrong(slot)); }
const onCard=(e,sel)=>e.target&&e.target.closest?e.target.closest(sel.split(',').map(s=>'#bfx '+s).join()):null;
function onSide(e){ const t=onCard(e,'[data-txl-open],[data-lp-box]'); if(!t) return;
  const slot=t.dataset.txlOpen||t.dataset.lpBox; if(!sided(slot)) return;
  if(t.dataset.lpBox){ e.preventDefault(); e.stopPropagation(); if(!working) choose(slot,true); return; }
  setTab(slot,kind(slot)); }          // the sheet opens on the side in use
function onClick(e){ const slot=sheet().slot(); if(!takes(slot)) return;
  const tb=at(e,'[data-lp-tab]'); if(tb){ e.preventDefault(); setTab(slot,tb.dataset.lpTab); sheet().redraw(); return; }
  const to=at(e,'[data-lp-last]'); if(to){ e.preventDefault(); toSide(to.dataset.lpLast,slot); return; }
  if(at(e,'[data-lp-stop]')){ e.preventDefault(); fb().stop(); return; }
  const c=at(e,'[data-lp-pick]'); if(c&&!c.disabled){ e.preventDefault(); run(slot,tabOf(slot),c.dataset.lpPick); } }
let typing=0;
function onInput(e){ const q=at(e,'[data-lp-q]'); if(!q||!q.matches) return; find=q.value; clearTimeout(typing); typing=setTimeout(()=>sheet().redraw(),120); }
function onKey(e){ const z=(e.key==='Enter'||e.key===' ')&&onCard(e,'[data-lp-box]'); if(z&&z===e.target){ e.preventDefault(); if(!working) choose(z.dataset.lpBox,true); return; }
  const slot=sheet().slot(); if(!slot||!takes(slot)) return;
  const tb=at(e,'[data-lp-tab]'), to=tb?nextTab(slot,tb.dataset.lpTab,e.key):'';
  if(to){ e.preventDefault(); setTab(slot,to); sheet().redraw(); const n=document.getElementById('lp-tab-'+to); if(n) n.focus(); return; }
  if(e.key!=='Tab'||window.MMUiPreview&&MMUiPreview.on()) return;                       // Tab stays inside the sheet
  const box=document.getElementById('txl-modal'); if(!box) return; const all=[...box.querySelectorAll('button:not([disabled]):not([tabindex="-1"]),input:not([disabled]):not([hidden])')].filter(x=>x.getClientRects().length); if(!all.length) return;
  const a=document.activeElement, i=all.indexOf(a); if(e.shiftKey?i<=0:i===all.length-1||i<0){ e.preventDefault(); all[e.shiftKey?all.length-1:0].focus(); } }
const moves=f=>isModel(f)||/\.(gif|mp4|webm)$/i.test(f.name||'')||/^(image\/gif|video\/)/.test(f.type||'');
function onDrag(e){ const box=onCard(e,'[data-lp-box]'); document.querySelectorAll('[data-lp-box].over').forEach(x=>{ if(x!==box||e.type==='drop') x.classList.remove('over'); });
  if(box){ e.preventDefault(); e.stopImmediatePropagation(); if(e.type==='drop') take(box.dataset.lpBox,e.dataTransfer&&e.dataTransfer.files); else box.classList.add('over'); return; }
  const slot=sheet().slot(); if(!slot||!takes(slot)||!at(e,'#txl-modal')) return; if(sided(slot)) return onSheet(e,slot); if(!own(slot,tabOf(slot))) return;
  e.preventDefault(); e.stopImmediatePropagation(); const z=at(e,'[data-lp-drop]'); document.querySelectorAll('#txl-modal .lp-over').forEach(x=>x.classList.remove('lp-over'));
  const f=[...((e.dataTransfer&&e.dataTransfer.files)||[])];
  if(!z&&e.type==='drop'&&slot==='marbles'&&!m3().imports()&&f.some(x=>/\.(glb|gltf|obj)$/i.test(x.name))){ said[slot]=m3().OFF; return paint(); }      // Import 3D Model is off
  if(!z||z.disabled) return; if(e.type!=='drop'){ z.classList.add('lp-over'); return; }
  if(f.length) run(slot,tabOf(slot),z.dataset.lpPick,f); }
/* the regrouped pages: the whole sheet takes a file, on every tab. Pictures on the 2D tab are that tab's own (Your PNG). */
function onSheet(e,slot){ const f=[...((e.dataTransfer&&e.dataTransfer.files)||[])]; if(!own(slot,tabOf(slot))&&!(e.type==='drop'&&f.some(moves))) return;
  e.preventDefault(); e.stopImmediatePropagation(); const c=at(e,'.txl-card'); if(c) c.classList.toggle('drag',e.type!=='drop'); if(e.type==='drop') take(slot,f); }
if(typeof document!=='undefined'&&document.addEventListener){ window.addEventListener&&window.addEventListener('click',onSide,true); document.addEventListener('click',onClick,true); document.addEventListener('input',onInput,true); document.addEventListener('keydown',onKey,true);
  ['dragenter','dragover','drop'].forEach(n=>document.addEventListener(n,onDrag,true)); document.addEventListener('scroll',e=>{ if(e.target&&e.target.matches&&e.target.matches('[data-lp-grid]')) look(); },true); }

async function init(a){ api=a||null; const m=M();
  if(m&&m.hook&&!init.done){ init.done=true; m.hook('designLoaded',()=>{ next=null; kept={}; still={}; said={}; lastShape={}; going={}; soon={}; waits=false; mine=null; follow(); }); m.hook('derived',follow); }
  let two=false; try{ const r=await m.bridge.getPluginInfo(); on=!!(r&&r.on&&r.on.libraryPicker===true); two=!!(on&&r.on.fxFlipbook===true); if(on&&UP()&&c3()) c3().init(a,r); }catch(e){ on=false; }
  if(on&&UP()&&al()&&!init.list){ init.list=true; al().load(['animated'].concat(two?Object.keys(FX):[]),paint).then(paint); }
  return on; }
/* The texture library watches the rows on the page and puts one back that is not as the settings say (texlib-picker.js rows, place). While a
   card is ahead of the host it hears about the new side as well: else the old one's row would come back beside it. */
const told=(f,then)=>(slot,...a)=>soon[slot]?then(slot):f(slot,...a);
window.MMLibraryPicker={init, toSide, run, take, takes, tabs, kind, tabOf, setTab, nextTab, tabsHtml, own, body, sig, card, tag, pick, made,
  away:told(away,slot=>going[slot]!=='2d'), current:told(current,slot=>({kind:going[slot],name:'',face:''})), sigOf:told(sigOf,()=>'soon'), row:told(row,slot=>soon[slot]), back, to2d:slot=>working&&sided(slot)?Promise.resolve():to2d(slot), ask, look, search(q){ find=String(q||''); }, problem:says, name:slot=>SLOTS[slot]||''};
})();
