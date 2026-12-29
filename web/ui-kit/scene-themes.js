/* ModMaker UI kit: preview scene themes and the 360 sky view (window.MMSceneThemes; the pure part also loads in node for tests).

   SCENE THEMES. A theme is data: themes/catalog.json lists the themes, themes/<id>/theme.json describes one picture theme (the
   backdrop picture, a vignette, optional lights and falling particles, where the horizon is on the picture and where the tracer
   target stands). Adding a theme = adding a folder and its line in catalog.json. No code. Two catalog rows are built in and have no
   folder: builtin "3d" (the Blood FX 3D scene of preview-camera3d.js) and builtin "classic" (the drawn grid).
   The page reads the catalog itself (XHR, so a file: page in the app's webview reads it as the browser copy does). A catalog that
   cannot be read leaves the two built-ins.
   The choice is remembered on the host (setPreview('preview-theme', id) -> settings previewTheme -> getAppState().preview.theme) and
   in localStorage (the browser copy, and a host that is not up yet).

   Where it shows: whenever the tracer preview is on screen (body[data-trview="1"], tracers-ui.js syncView): the Tracers tab, and the
   Blood FX builder's Extras step when it shows the tracer controls. The theme picture lies under the tracer drawing (#tracer-stage)
   and over the Blood FX frame; falling particles lie over the tracer. tracers-ui.js asks kind() / active() / anchors() and draws the
   gun, the target and the tracer on top.

   360 SKY VIEW. A game-view camera (79 degrees wide: the usual third-person view at 16:9) on the sky the Sky tab design makes: the
   person's own picture (MMSkyBeta.state()), 4 or 8 times around, at the size and height the pack bakes (the same box maths as
   modmaker/sky_ring.py tag_box and sky/sky-real.js tagBox), so one copy is in view at a time. Drag (or arrow keys) to look around,
   or let it turn. Day / Sunset / Dark start on the design's own look. Opened from the tracer preview it also fires tracer shots with
   the current tracer settings (MMTracerLookSim.effective), so a look can be judged against each sky. Nothing here goes into a pack. */
'use strict';
(function(root){
const ID=/^[a-z0-9][a-z0-9-]{0,39}$/, FILE=/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/, LS_KEY='mm-scene-theme';
const LAYER_TYPES=['image','vignette','flicker','snow','dust'];
const FALLBACK={version:1,default:'sunset3d',themes:[{id:'sunset3d',label:'Sunset 3D',builtin:'3d'},{id:'classic',label:'Classic',builtin:'classic'}]};
const num=(v,d,lo,hi)=>{ v=typeof v==='boolean'||v===null||v===''||v===undefined?NaN:+v; return isFinite(v)?Math.min(hi,Math.max(lo,v)):d; };
const label=(s,d)=>String(s==null||s===''?d:s).replace(/[\u0000-\u001f]/g,'').slice(0,40);

/* ---------------------------------------------------------------- theme data (pure) */
// One theme.json, checked. null = not usable (no picture layer, or a file name that is not a plain name inside the theme's own folder).
function cleanTheme(doc,id,base){
  if(!doc||typeof doc!=='object'||!ID.test(String(id||''))) return null;
  const L=(Array.isArray(doc.layers)?doc.layers:[]).filter(l=>l&&typeof l==='object'&&LAYER_TYPES.indexOf(l.type)>=0);
  const img=L.find(l=>l.type==='image'&&typeof l.src==='string'&&FILE.test(l.src)&&l.src.indexOf('..')<0); if(!img) return null;
  const pl=doc.plate&&typeof doc.plate==='object'?doc.plate:{}, tr=doc.tracers&&typeof doc.tracers==='object'?doc.tracers:{}, tg=tr.target||{}, mz=tr.muzzle||{};
  const vg=L.find(l=>l.type==='vignette'), fl=L.find(l=>l.type==='flicker'), pt=L.find(l=>l.type==='snow'||l.type==='dust');
  const points=fl&&Array.isArray(fl.points)?fl.points.filter(p=>Array.isArray(p)&&p.length>=4&&/^#[0-9a-fA-F]{6}$/.test(String(p[3]))).slice(0,12).map(p=>[num(p[0],.5,0,1),num(p[1],.5,0,1),num(p[2],.08,.01,.5),String(p[3])]):[];
  const size=pt&&Array.isArray(pt.size)?[num(pt.size[0],1,.2,8),num(pt.size[1],2,.2,8)]:[1,2];
  return {id:id,label:label(doc.label,id),kind:'image',base:String(base||('themes/'+id+'/')),light:doc.light==='day'?'day':'night',
    plate:{src:img.src,w:num(pl.w,1152,16,8192),h:num(pl.h,864,16,8192),horizon:num(pl.horizon,.58,.05,.95),anchorY:num(img.anchorY,.6,0,1)},
    vignette:num(vg&&vg.strength,.45,0,1),flicker:points,
    particles:pt?{type:pt.type,count:Math.round(num(pt.count,60,0,400)),speed:num(pt.speed,20,0,200),size:size}:null,
    tracers:{target:{x:num(tg.x,.58,.05,.95),foot:num(tg.foot,.75,.1,.98)},camH:num(tr.cameraHeightM,1.5,.3,5),muzzle:{x:num(mz.x,.1,.02,.6),y:num(mz.y,.8,.4,.95)}}};
}
/* catalog.json + the theme.json files -> {default, themes:[...]} in catalog order. A listed folder that is missing or broken is left out.
   Classic is always there, so the list is never empty. */
function normalise(catalog,docs,baseOf){
  catalog=catalog&&typeof catalog==='object'?catalog:{}; docs=docs&&typeof docs==='object'?docs:{};
  const out=[], seen={}, put=e=>{ if(e&&!seen[e.id]){ seen[e.id]=1; out.push(e); } };
  const base=id=>typeof baseOf==='function'?baseOf(id):'themes/'+id+'/';
  (Array.isArray(catalog.themes)?catalog.themes:[]).forEach(row=>{ if(!row||!ID.test(String(row.id||''))) return; const id=row.id;
    if(row.builtin==='3d'||row.builtin==='classic'){ put({id:id,label:label(row.label,row.builtin==='3d'?'Sunset 3D':'Classic'),kind:row.builtin}); return; }
    const t=cleanTheme(docs[id],id,base(id)); if(t){ if(row.label) t.label=label(row.label,id); put(t); } });
  if(!out.some(e=>e.kind==='classic')) put({id:seen.classic?'classic-grid':'classic',label:'Classic',kind:'classic'});
  const dflt=out.some(e=>e.id===catalog.default)?catalog.default:out[0].id;
  return {default:dflt,themes:out};
}
// the first wanted id the list has, else the list's default
function choose(list,wants){ const ids=(list&&list.themes||[]).map(e=>e.id); for(const w of wants||[]) if(w&&ids.indexOf(w)>=0) return w; return list&&list.default||(ids[0]||'classic'); }

/* ---------------------------------------------------------------- where things stand on a picture theme (pure) */
// CSS background-size: cover with background-position 50% anchorY: plate px -> stage px
function cover(W,H,p){ const s=Math.max(W/p.w,H/p.h); return {s:s,ox:(W-p.w*s)/2,oy:(H-p.h*s)*p.anchorY}; }
/* The tracer target and the gun for a W x H stage (stage px). The target stands on the picture's ground at (target.x, target.foot). A
   ground point that far under the horizon is one camera height below the lens, so px per metre there = (foot - horizon) / cameraHeightM.
   The board is 0.42 m across at 1.61 m up (tracers-ui.js TGT_M). The gun is placed on the stage, not on the picture, so it is never cropped. */
function anchors(T,W,H){ const c=cover(W,H,T.plate), hz=c.oy+T.plate.horizon*T.plate.h*c.s;
  let fx=c.ox+T.tracers.target.x*T.plate.w*c.s, fy=c.oy+T.tracers.target.foot*T.plate.h*c.s;
  fy=Math.min(H*0.9,Math.max(hz+6,fy));
  const metre=Math.max(6,(fy-hz)/T.tracers.camH), r=0.42*metre;
  fx=Math.min(W-r-8,Math.max(W*0.45,fx));                                           // keep the board in frame and right of the gun
  return {M:[T.tracers.muzzle.x*W,T.tracers.muzzle.y*H],T:[fx,fy-1.61*metre],foot:[fx,fy],r:r,metre:metre,horizon:hz/H}; }
// a point given on the picture (0..1 of the plate) -> stage px (lights follow the crop of the picture)
function onPlate(T,W,H,x,y){ const c=cover(W,H,T.plate); return [c.ox+x*T.plate.w*c.s,c.oy+y*T.plate.h*c.s,c.s]; }

/* ---------------------------------------------------------------- 360 view maths (pure) */
const HFOV=79, VFOV=50, TAG_TOP_DEG=38, RAD=Math.PI/180;
/* Audit S4: the game keeps the vertical view (50 degrees) and the width follows the shape of the screen; 79 wide is only right at
   16:9. The degrees across a W x H stage. camera360 with this has f = (H/2) / tan 25. */
const hfovFor=(W,H)=>2*Math.atan(W/Math.max(1,H)*Math.tan(VFOV/2*RAD))/RAD;
// the Cloud Tag box in degrees: sky/sky-real.js tagBox and modmaker/sky_ring.py tag_box (tests compare the three)
function tagBox(aspect,tag){ tag=tag||{}; const count=+tag.count===8?8:4, slot=360/count, bottom=num(tag.bottom,5,0,30);
  let wide=slot*num(tag.width,.82,.2,.95), tall=wide/Math.max(+aspect||1,.05); const room=TAG_TOP_DEG-bottom; if(tall>room){ tall=room; wide=tall*(+aspect||1); }
  return {count:count,slot:slot,wide:wide,tall:tall,bottom:bottom,top:bottom+tall,gap:slot-wide}; }
// pinhole camera, no roll: yaw (degrees, wraps), pitch (degrees up). The horizon is a level line at horizonY.
function camera360(W,H,yaw,pitch,hfov){ hfov=hfov||HFOV; const f=(W/2)/Math.tan(hfov/2*RAD); pitch=+pitch||0;
  return {W:W,H:H,f:f,yaw:(((+yaw||0)%360)+360)%360,pitch:pitch,hfov:hfov,vfov:2*Math.atan(H/2/f)/RAD,horizonY:H/2+f*Math.tan(pitch*RAD)}; }
// direction (azimuth, elevation in degrees) -> [x, y] on the stage, or null when it is behind the lens
function project360(C,az,el){ const da=((((az-C.yaw)%360)+540)%360-180)*RAD, e=el*RAD, p=C.pitch*RAD;
  const x=Math.cos(e)*Math.sin(da), y=Math.sin(e), z=Math.cos(e)*Math.cos(da), yc=y*Math.cos(p)-z*Math.sin(p), zc=y*Math.sin(p)+z*Math.cos(p);
  return zc>0.08?[C.W/2+C.f*x/zc,C.H/2-C.f*yc/zc]:null; }
// elevation (degrees) seen at stage row y, in the middle column (single valued for every pitch: atan, not tan)
function elevationAt(C,y){ return C.pitch+Math.atan((C.H/2-y)/C.f)/RAD; }
// sky colours by elevation: [degrees up, '#rrggbb'], horizon first
const LOOKS={
  day:{label:'Day',sky:[[0,'#d9e8f5'],[10,'#a9cbee'],[30,'#5f98dc'],[90,'#2f6fc4']],ground:['#7c8a76','#4a5446'],stars:0},
  sunset:{label:'Sunset',sky:[[0,'#ffb067'],[8,'#f08a6a'],[22,'#b8577a'],[45,'#4a3a78'],[90,'#2a2d5c']],ground:['#4a3b3a','#221a1b'],stars:0},
  dark:{label:'Dark',sky:[[0,'#1f2740'],[14,'#0f1528'],[40,'#070a16'],[90,'#03040a']],ground:['#121418','#060708'],stars:1}};
const lookOf=v=>v==='sunset'||v==='dark'?v:(v==='night'?'dark':'day');
/* t3 sky item 8 (Jay, Dec 17 2026, tester 3): the sim has Sunset and Dark only. The Day look showed no stars or layers
   (patterns show at night), so it is not a sim mode any more; a Day design is shown on Sunset. LOOKS.day stays for the
   ramps and the parity tests. */
const SIM_LOOKS=['sunset','dark'];
const simLook=v=>{ const l=lookOf(v); return SIM_LOOKS.indexOf(l)>=0?l:'sunset'; };
function hexRgb(h){ const n=parseInt(String(h).slice(1),16); return [n>>16&255,n>>8&255,n&255]; }
const toHex=a=>'#'+a.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');
function mix(a,b,k){ return a.map((v,i)=>Math.round(v+(b[i]-v)*k)); }
function skyAt(ramp,el){ el=Math.max(0,Math.min(90,el)); for(let i=1;i<ramp.length;i++) if(el<=ramp[i][0]){ const a=ramp[i-1], b=ramp[i]; return mix(hexRgb(a[1]),hexRgb(b[1]),(el-a[0])/Math.max(1e-6,b[0]-a[0])); } return hexRgb(ramp[ramp.length-1][1]); }
/* The sky ramp for a Sky tab design (MMSkyReal.tagOf(Q) shape) shown in `look`. The design's own custom colours and Sky brightness apply
   only on the design's own look: the other two buttons show the plain looks for comparison. */
function designRamp(tag,look){ tag=tag||{}; look=LOOKS[look]?look:'day'; const own=lookOf(tag.look)===look; let ramp=LOOKS[look].sky;
  if(own&&(tag.skyTop||tag.skyHorizon)){ const dim=look==='dark'?.35:1; ramp=[[0,toHex(hexRgb(tag.skyHorizon||tag.skyTop).map(v=>v*dim))],[90,toHex(hexRgb(tag.skyTop||tag.skyHorizon).map(v=>v*dim))]]; }
  const b=own&&isFinite(+tag.skyBright)?+tag.skyBright:1;
  return b===1?ramp:ramp.map(r=>[r[0],toHex(hexRgb(r[1]).map(v=>v*b))]); }
/* 1.8.1 Sky dome fix 2: the sky the 360 view draws behind the Sky dome on its own look (the look it opens on), sent with
   exportSkyDome as dome.backdrop so the see-through parts of the dome show the same colours in game (modmaker/sky_dome.py). */
function domeBackdrop(tag){ return designRamp(tag,simLook(tag&&tag.look)).map(r=>[r[0],String(r[1]).toUpperCase()]); }
/* What the tracer shots in the 360 view use, from the tracer params: the same reading as the drawn preview (MMTracerLookSim.effective).
   LS = window.MMTracerLookSim (may be missing: then the plain colour). */
function shotLook(P,LS){ P=P||{};
  if(P['tracer-master']==='off') return {colour:'#FFD27A',draw:'legacy',th:1,stay:1,rgb:false,shot:false,start:'white',style:'line',word:'',E:null};
  const E=LS&&LS.effective?LS.effective(P):null;
  if(E) return {colour:E.colour,draw:E.draw,th:(E.thickness||1)*(E.bold||1),stay:(E.stay||1)*(E.lifeScale||1),rgb:!!E.rgb,shot:!!E.shot,start:E.rgbStart==='black'?'black':'white',style:E.style,word:E.word||'',E:E};
  const c=P['tracer-color'], rgb=P['tracer-rgb'];
  return {colour:typeof c==='string'&&/^#[0-9a-fA-F]{6}$/.test(c)?c.toUpperCase():'#FFD27A',draw:'legacy',th:1,stay:1,rgb:rgb==='on',shot:rgb==='shot',start:P['tracer-rgb-start']==='black'?'black':'white',style:'line',word:'',E:null}; }

const api={ID:ID,FALLBACK:FALLBACK,HFOV:HFOV,VFOV:VFOV,hfovFor:hfovFor,TAG_TOP_DEG:TAG_TOP_DEG,LOOKS:LOOKS,cleanTheme:cleanTheme,normalise:normalise,choose:choose,cover:cover,anchors:anchors,onPlate:onPlate,
  tagBox:tagBox,camera360:camera360,project360:project360,elevationAt:elevationAt,skyAt:skyAt,designRamp:designRamp,lookOf:lookOf,shotLook:shotLook,
  SIM_LOOKS:SIM_LOOKS,simLook:simLook,domeBackdrop:domeBackdrop};
if(typeof module!=='undefined'&&module.exports) module.exports=api;
if(typeof window==='undefined'||typeof document==='undefined'){ if(root) root.MMSceneThemes=api; return; }

/* ================================================================ page side */
const $=id=>document.getElementById(id), q=new URLSearchParams(location.search);
const FREEZE=q.has('freeze');                                   // QA and screenshots: nothing moves by itself
let list=null, cur=null, loaded=false, mounted=false;
const subs=[];
const stage=()=>$('preview-stage');
const entry=id=>list&&list.themes.find(e=>e.id===id)||null;
/* 1.7.5 ONE TRACER PREVIEW (Jay, Dec 14 2026: "lets just do this one for tracers the other backdrops shouldnt be there"): the tracer preview always
   draws over the Sunset 3D scene. No scene picker and no 360 view button there (the 360 view stays on the Sky tab). Before, the picker showed on
   every tracer preview (apply: barEl shown when tracerView()) and each PC drew over its own saved theme (LS Night by default, Jay had picked Sunset 3D).
   The saved choice (cur, previewTheme) is kept, it is just not used for tracers. TRACER_THEME is the one theme the tracer preview uses. */
const TRACER_THEME='sunset3d', TRACER_FALLBACK={id:TRACER_THEME,label:'Sunset 3D',kind:'3d'};
const tracerView=()=>document.body.dataset.trview==='1';
const active=()=>tracerView()?(entry(TRACER_THEME)||TRACER_FALLBACK):entry(cur);
// until the catalog is read, the tracer preview keeps what it had before themes: the Blood FX scene choice (3D or Classic)
function kind(){ const e=active(); if(e) return e.kind; const s3=window.MMPreviewCamera&&window.MMPreviewCamera.scene; return s3&&s3.on?'3d':'classic'; }
const skyTab=()=>document.body.classList.contains('sky-beta-on');
/* Audit SP-6: nobody can see the stage (page hidden, app window minimised, stage collapsed or hidden, the build window over it).
   Not ModMakerPreview.covered(): that one is also true when the tracer stage is up, which is when this file's own drawings are ON screen. */
function offScreen(){ if(document.visibilityState==='hidden') return true;
  const root=document.documentElement; if(root&&root.dataset&&root.dataset.mmWin==='hidden') return true;   // webui.py: a minimised app window
  const V=window.ModMakerPreview; if(V&&V.beneath&&V.beneath()) return true;   // other windows cover the app
  if(document.body.classList.contains('bp-open')) return true;
  const st=stage(); if(!st||st.hidden) return true; const r=st.getBoundingClientRect(); if(r.width<2||r.height<2) return true;
  const cs=typeof getComputedStyle==='function'?getComputedStyle(st):null; return !!cs&&(cs.display==='none'||cs.visibility==='hidden'); }
// start whichever loop should be running and is not (safe to call at any time; each loop stops itself when it is off screen)
function wake(){ if(FREEZE||offScreen()) return; if(S360.open&&!raf360) loop360(); if(fxFor&&!fxRaf&&!S360.open) runFx(); }
function emit(){ subs.forEach(fn=>{ try{ fn(cur,active()); }catch(e){} }); }

// XHR, not fetch(): a file: page (the app's webview) cannot fetch() a file, XHR can (status 0 = a file read)
function readJson(url){ return new Promise(res=>{ try{ const x=new XMLHttpRequest(); x.open('GET',url,true); x.overrideMimeType&&x.overrideMimeType('application/json');
  x.onload=()=>{ if(x.status&&x.status!==200){ res(null); return; } try{ res(JSON.parse(x.responseText)); }catch(e){ res(null); } }; x.onerror=()=>res(null); x.send(); }catch(e){ res(null); } }); }
async function readCatalog(){
  const cat=await readJson('themes/catalog.json'); if(!cat||!Array.isArray(cat.themes)) return normalise(FALLBACK,{});
  const docs={}; await Promise.all(cat.themes.filter(t=>t&&ID.test(String(t.id||''))&&!t.builtin).map(async t=>{ const d=await readJson('themes/'+t.id+'/theme.json'); if(d) docs[t.id]=d; }));
  return normalise(cat,docs);
}
/* Called once the app state is in (app.js init hook): st.preview.theme is the host's saved choice. */
async function load(st){
  if(loaded) return list; loaded=true;
  const hostSaved=st&&st.preview&&typeof st.preview.theme==='string'?st.preview.theme:null;
  list=await readCatalog();
  let saved=null; try{ saved=localStorage.getItem(LS_KEY); }catch(e){}
  cur=choose(list,[q.get('theme'),hostSaved,saved]);
  mount(); applied=''; apply(); emit();
  if(q.get('sky360')==='1') open360();
  return list;
}
function set(id,opts){ if(!entry(id)) return false; const changed=id!==cur; cur=id;
  if(!opts||opts.save!==false){ try{ localStorage.setItem(LS_KEY,id); }catch(e){}
    const b=window.MM&&window.MM.bridge; if(b&&typeof b.setPreview==='function'){ try{ Promise.resolve(b.setPreview('preview-theme',id)).catch(()=>{}); }catch(e){} } }
  apply(); if(changed) emit(); return true; }

/* ---------------------------------------------------------------- the picker, the backdrop picture and the particles */
let plateEl=null, fxEl=null, barEl=null, selEl=null, fxRaf=0, fxParts=[], fxFor='', fxLast=0;
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function mount(){ const st=stage(); if(!st||mounted) return; mounted=true;
  const tr=$('tracer-stage');
  plateEl=document.createElement('div'); plateEl.className='st-plate'; plateEl.id='scene-plate'; plateEl.hidden=true; plateEl.setAttribute('aria-hidden','true');
  st.insertBefore(plateEl,tr||st.firstChild);
  fxEl=document.createElement('canvas'); fxEl.className='st-fx'; fxEl.id='scene-fx'; fxEl.hidden=true; fxEl.setAttribute('aria-hidden','true');
  if(tr&&tr.nextSibling) st.insertBefore(fxEl,tr.nextSibling); else st.appendChild(fxEl);
  barEl=document.createElement('div'); barEl.className='ov-scene'; barEl.id='scene-bar'; barEl.hidden=true; barEl.dataset.noShoot='';
  barEl.innerHTML='<div class="st-bar" id="scene-theme" role="radiogroup" aria-label="Preview scene"><span class="st-lab">Scene</span>'
    +list.themes.map(e=>'<button type="button" role="radio" data-theme="'+esc(e.id)+'" aria-checked="false">'+esc(e.label)+'</button>').join('')+'</div>'
    +'<label class="st-sel" id="scene-theme-sel"><span class="st-lab">Scene</span><select id="scene-theme-select" aria-label="Preview scene">'
    +list.themes.map(e=>'<option value="'+esc(e.id)+'">'+esc(e.label)+'</option>').join('')+'</select></label>'
    +'<button type="button" class="st-360" id="btn-sky-360" aria-haspopup="dialog" title="Look around the sky as the game shows it">360° view</button>';
  const bot=st.querySelector('.ov-bot'); if(bot) bot.insertBefore(barEl,bot.firstChild); else st.appendChild(barEl);
  selEl=$('scene-theme-select');
  barEl.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; e.stopPropagation(); if(b.id==='btn-sky-360'){ open360(); return; } if(b.dataset.theme) set(b.dataset.theme); });
  selEl.addEventListener('change',()=>set(selEl.value));
  barEl.addEventListener('keydown',e=>{ if((e.key!=='ArrowRight'&&e.key!=='ArrowLeft')||!e.target.closest('#scene-theme')) return; const bs=[...barEl.querySelectorAll('[data-theme]')]; let i=bs.findIndex(b=>b.dataset.theme===cur);
    i=(i+(e.key==='ArrowRight'?1:-1)+bs.length)%bs.length; bs[i].focus(); bs[i].click(); e.preventDefault(); });
  new MutationObserver(()=>{ apply(); wake(); }).observe(document.body,{attributes:true,attributeFilter:['class','data-trview','data-mod']});
  new MutationObserver(wake).observe(st,{attributes:true,attributeFilter:['hidden','class','style']});
  if(document.documentElement) new MutationObserver(wake).observe(document.documentElement,{attributes:true,attributeFilter:['data-mm-win']});
  ['visibilitychange','mm-win'].forEach(t=>document.addEventListener(t,wake)); window.addEventListener('focus',wake);
  window.addEventListener('resize',()=>{ fit(); if(fxFor) drawFx(performance.now(),true); });
  if(window.ResizeObserver) new ResizeObserver(()=>{ fit(); if(S360.open){ size360(); draw360(); } wake(); }).observe(st);
}
/* Pills when they fit on one row, the drop-down when they do not (a narrow stage, 150-200 % scaling): the picker never covers the scene. */
function fit(){ if(!barEl||barEl.hidden) return; const st=stage(); if(!st) return;
  barEl.classList.remove('compact'); const pills=$('scene-theme'), go=$('btn-sky-360');
  if(pills.hidden) return; const need=pills.scrollWidth+(go&&!go.hidden?go.offsetWidth+8:0), room=st.clientWidth-28;
  barEl.classList.toggle('compact',need>room); }
let applied='';
function apply(){ if(!mounted) return; const T=active(), tv=tracerView(), sky=skyTab()&&!tv, img=tv&&T&&T.kind==='image';
  const key=[cur,tv,sky].join('|');
  barEl.hidden=!sky; $('scene-theme').hidden=true; $('scene-theme-sel').hidden=true; /* 1.7.5: no scene picker or 360 button on the tracer preview; the Sky tab keeps its 360 button */
  const want=tv?kind():''; if((document.body.dataset.trscene||'')!==want){ if(want) document.body.dataset.trscene=want; else delete document.body.dataset.trscene; }
  if(key===applied) return; applied=key;
  if(window.MM&&MM.renderLight) MM.renderLight(); // Day | Sunset | Night shows the light of the scene behind the tracer (app.js lightPick)
  barEl.querySelectorAll('[data-theme]').forEach(b=>{ const on=b.dataset.theme===cur; b.classList.toggle('on',on); b.setAttribute('aria-checked',String(on)); b.tabIndex=on?0:-1; });
  if(selEl&&selEl.value!==cur) selEl.value=cur;
  plateEl.hidden=!img;
  if(img){ plateEl.style.backgroundImage='url("'+T.base+T.plate.src+'")'; plateEl.style.backgroundPosition='50% '+(T.plate.anchorY*100).toFixed(1)+'%'; plateEl.style.setProperty('--vig',String(T.vignette)); plateEl.dataset.theme=T.id; }
  else { plateEl.style.backgroundImage='none'; plateEl.dataset.theme=''; }
  startFx(img&&(T.particles||T.flicker.length)?T:null);
  if(!(tv||skyTab())&&S360.open) close360();
  fit();
}
function rng(seed){ return ()=>{ seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
function startFx(T){ cancelAnimationFrame(fxRaf); fxRaf=0; fxFor=T?T.id:''; if(!fxEl) return; fxEl.hidden=!T; if(!T) return;
  const R=rng(7); fxParts=[]; const P=T.particles; if(P) for(let i=0;i<P.count;i++) fxParts.push({x:R(),y:R(),z:.3+R()*.7,s:P.size[0]+R()*(P.size[1]-P.size[0]),w:R()*6.28});
  fxLast=performance.now(); drawFx(fxLast,true); runFx(); }
function runFx(){ if(FREEZE||fxRaf) return; fxLast=performance.now(); fxRaf=requestAnimationFrame(fxTick); }
function fxTick(now){ fxRaf=0; if(!fxFor||S360.open||offScreen()) return; drawFx(now,false); fxRaf=requestAnimationFrame(fxTick); } // stopped: wake() starts it again
function drawFx(now,still){ const T=active(), c=fxEl; if(!T||T.kind!=='image'||!c) return; const r=c.getBoundingClientRect(), dpr=window.devicePixelRatio||1, W=Math.round(r.width*dpr), H=Math.round(r.height*dpr); if(W<2||H<2) return;
  if(c.width!==W||c.height!==H){ c.width=W; c.height=H; } const g=c.getContext('2d'), dt=still?0:Math.min(.05,(now-fxLast)/1000); fxLast=now; g.clearRect(0,0,W,H);
  if(T.flicker.length){ g.globalCompositeOperation='lighter'; T.flicker.forEach(p=>{ const f=FREEZE?.85:.75+.25*Math.sin(now/180+p[0]*40)*Math.sin(now/530+p[1]*17), at=onPlate(T,W,H,p[0],p[1]), rr=p[2]*W, gr=g.createRadialGradient(at[0],at[1],0,at[0],at[1],rr);
      gr.addColorStop(0,p[3]+'55'); gr.addColorStop(1,p[3]+'00'); g.globalAlpha=f*.5; g.fillStyle=gr; g.fillRect(at[0]-rr,at[1]-rr,rr*2,rr*2); }); g.globalAlpha=1; g.globalCompositeOperation='source-over'; }
  const P=T.particles; if(P){ const snow=P.type==='snow'; g.fillStyle=snow?'rgba(255,255,255,.9)':'rgba(255,190,120,.55)';
    fxParts.forEach(p=>{ p.y+=dt*P.speed*dpr*p.z/H*(snow?3:1); p.w+=dt*(snow?1.2:.4); p.x+=Math.sin(p.w)*dt*.01*p.z+(snow?0:dt*.004); if(p.y>1.02) p.y=-.02; if(p.x>1.02) p.x=-.02;
      g.globalAlpha=.35+.6*p.z; g.beginPath(); g.arc(p.x*W,p.y*H,p.s*p.z*dpr*1.4,0,6.283); g.fill(); }); g.globalAlpha=1; } }

/* ---------------------------------------------------------------- 360 sky view */
const S360={open:false,auto:true,yaw:45,pitch:14,look:'sunset',lookSet:false,tracers:false,img:null,imgUrl:'',stars:[],drag:null};
let el360=null, raf360=0, last360=0, t360=0;
function skyDesign(){ const B=window.MMSkyBeta, R=window.MMSkyReal, Q=B&&B.state?B.state():null;
  if(!Q) return {tag:{look:'day',count:4,width:.82,bottom:5,stars:true,opacity:1,glow:1,tint:''},url:''};
  const tag=R&&R.tagOf?R.tagOf(Q):{look:lookOf(Q.tag&&Q.tag.look),count:Q.tag&&Q.tag.count,width:((Q.tag&&+Q.tag.size)||82)/100,bottom:(Q.tag&&+Q.tag.height)||0,stars:!Q.tag||Q.tag.stars!==false,opacity:1,glow:1,tint:''};
  const dome=Q.layers&&Q.layers.dome;
  return {tag:tag,url:dome&&dome.on!==false&&dome.url||''}; }
function open360(opts){ const st=stage(); if(!st) return; opts=opts||{}; if(!el360) build360(st);
  const D=skyDesign(); S360.tracers=opts.tracers!=null?!!opts.tracers:tracerView(); if(!S360.lookSet) S360.look=simLook(D.tag.look);
  if(!S360.open){ S360.yaw=tagBox(1,D.tag).slot/2; S360.pitch=14; S360.auto=!FREEZE; t360=0; }
  S360.open=true; el360.hidden=false; st.classList.add('s360-open'); size360(); sync360(); loop360(); const x=el360.querySelector('[data-act="close"]'); if(x&&!FREEZE) try{ x.focus({preventScroll:true}); }catch(e){} }
function close360(){ if(!el360) return; S360.open=false; S360.lookSet=false; el360.hidden=true; const st=stage(); if(st) st.classList.remove('s360-open'); cancelAnimationFrame(raf360); raf360=0; wake(); const b=$('btn-sky-360'); if(b&&!b.closest('[hidden]')) try{ b.focus({preventScroll:true}); }catch(e){} }
function build360(st){
  el360=document.createElement('div'); el360.className='s360'; el360.id='sky-360'; el360.hidden=true; el360.setAttribute('role','dialog'); el360.setAttribute('aria-label','360 sky view'); el360.dataset.noShoot='';
  el360.innerHTML='<canvas id="sky-360-canvas" aria-label="The sky as the game shows it"></canvas><div class="s360-hud">'
    +'<span class="s360-grp" role="radiogroup" aria-label="Sky look" data-g="look">'+SIM_LOOKS.map(k=>'<button type="button" role="radio" data-v="'+k+'">'+LOOKS[k].label+'</button>').join('')+'</span>'
    +'<span class="s360-grp" role="radiogroup" aria-label="Rotation" data-g="auto"><button type="button" role="radio" data-v="1">Auto-rotate</button><button type="button" role="radio" data-v="0">Hold</button></span>'
    +'<span class="s360-grp s360-x"><button type="button" data-act="close" aria-label="Close the 360 view">Close</button></span></div>'
    +'<div class="s360-compass" id="sky-360-compass"></div><div class="s360-info"><span id="sky-360-info"></span><span class="s360-hint">Drag to look around</span></div>';
  st.appendChild(el360);
  el360.querySelector('.s360-hud').addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; e.stopPropagation();
    if(b.dataset.act==='close'){ close360(); return; } const g=b.parentElement.dataset.g;
    if(g==='look'){ S360.look=simLook(b.dataset.v); S360.lookSet=true; } else if(g==='auto') S360.auto=b.dataset.v==='1'; sync360(); draw360(); });
  el360.addEventListener('pointerdown',e=>{ if(e.target.closest('.s360-hud')) return; e.stopPropagation(); S360.drag={x:e.clientX,y:e.clientY,yaw:S360.yaw,pitch:S360.pitch}; el360.classList.add('drag'); try{ el360.setPointerCapture(e.pointerId); }catch(_){} S360.auto=false; sync360(); });
  el360.addEventListener('pointermove',e=>{ const d=S360.drag; if(!d) return; const w=el360.clientWidth||1, wide=domeLive()?hfovFor(w,el360.clientHeight||1):HFOV; S360.yaw=d.yaw-(e.clientX-d.x)*wide/w; S360.pitch=Math.max(-10,Math.min(60,d.pitch+(e.clientY-d.y)*wide/w)); draw360(); });
  const up=()=>{ S360.drag=null; el360.classList.remove('drag'); }; el360.addEventListener('pointerup',up); el360.addEventListener('pointercancel',up);
  el360.addEventListener('click',e=>e.stopPropagation()); // the stage under it is "click to shoot"
  el360.addEventListener('keydown',e=>{ if(e.key==='Escape'){ e.stopPropagation(); close360(); return; } const k={ArrowLeft:[-5,0],ArrowRight:[5,0],ArrowUp:[0,3],ArrowDown:[0,-3]}[e.key]; if(!k||e.target.closest('.s360-hud')) return;
    S360.auto=false; S360.yaw+=k[0]; S360.pitch=Math.max(-10,Math.min(60,S360.pitch+k[1])); sync360(); draw360(); e.preventDefault(); });
  el360.tabIndex=-1;
  const R=rng(42); for(let i=0;i<420;i++) S360.stars.push([R()*360,Math.asin(R())/RAD,.3+R()*.9]);
  window.addEventListener('resize',()=>{ if(S360.open){ size360(); draw360(); } });
}
/* A small stage (150-200 % scaling): tighter controls, the info on one line, no compass when there is no room for it. */
function size360(){ if(!el360) return; const w=el360.clientWidth, h=el360.clientHeight; el360.classList.toggle('small',w<560||h<340); el360.classList.toggle('tiny',h<240); }
function sync360(){ if(!el360) return; const on=(g,v)=>el360.querySelectorAll('[data-g="'+g+'"] button').forEach(b=>{ const is=b.dataset.v===v; b.classList.toggle('on',is); b.setAttribute('aria-checked',String(is)); });
  on('look',S360.look); on('auto',S360.auto?'1':'0'); const own=lookOf(skyDesign().tag.look);
  el360.querySelectorAll('[data-g="look"] button').forEach(b=>{ const mine=b.dataset.v===own; b.classList.toggle('mine',mine); b.title=mine?'The look your Sky pack uses':'Compare: the '+LOOKS[b.dataset.v].label+' look'; }); }
function loop360(){ cancelAnimationFrame(raf360); last360=performance.now(); const f=now=>{ raf360=0; if(!S360.open||offScreen()) return; /* stopped: wake() starts it again */ const dt=Math.min(.05,(now-last360)/1000); last360=now; t360+=dt;
    if(S360.auto&&!S360.drag) S360.yaw+=6*dt; draw360(); if(!FREEZE) raf360=requestAnimationFrame(f); }; draw360(); if(!FREEZE) raf360=requestAnimationFrame(f); }
function domeImage(url){ if(url===S360.imgUrl) return S360.img; S360.imgUrl=url; S360.img=null; if(!url) return null;
  const im=new Image(); im.onload=()=>{ if(S360.imgUrl===url){ S360.img=im; if(S360.open) draw360(); } }; im.src=url; return null; }
// the picture multiplied by the tint, its own alpha kept (the pack's colour sheet does the same). No pixels are read back, so a file: picture is fine.
let tintKey='', tintCv=null;
function tinted(im,tint){ if(!tint) return im; const key=im.src+'|'+tint; if(key===tintKey&&tintCv) return tintCv; const c=document.createElement('canvas'); c.width=im.naturalWidth; c.height=im.naturalHeight; const g=c.getContext('2d');
  g.drawImage(im,0,0); g.globalCompositeOperation='multiply'; g.fillStyle=tint; g.fillRect(0,0,c.width,c.height); g.globalCompositeOperation='destination-in'; g.drawImage(im,0,0); tintKey=key; tintCv=c; return c; }
/* 1.8.4: until a look is clicked in the 360 view, its look follows the Sky colours. 1.8.6: with the Sky dome card live there is no look to
   click: its sky is always the card's three colours at its Brightness, as the pack bakes them (sky-dome.js backdrop), and the look's own
   stars are not drawn (the dome is solid, so the game's stars never show) */
/* 1.8.6: show what the panel says again (a Look picked in the view is dropped). The Sky tab calls it when its look changes. */
function follow360(){ S360.lookSet=false; if(!el360||!S360.open) return; S360.look=simLook(skyDesign().tag.look); sync360(); draw360(); }
function domeLive(){ const SD=window.MMSkyDome; try{ return !!(SD&&SD.isLive&&SD.isLive()); }catch(e){ return false; } }
function domeRamp(){ const SD=window.MMSkyDome; try{ const r=domeLive()&&SD.backdrop?SD.backdrop():null; return Array.isArray(r)&&r.length?r:null; }catch(e){ return null; } }
function draw360(){ if(!el360||!S360.open) return; const c=$('sky-360-canvas'), dpr=window.devicePixelRatio||1, W=Math.round(c.clientWidth*dpr), H=Math.round(c.clientHeight*dpr); if(W<2||H<2) return;
  if(c.width!==W||c.height!==H){ c.width=W; c.height=H; }
  const g=c.getContext('2d'), D=skyDesign(), T=D.tag, look=S360.lookSet?S360.look:(S360.look=simLook(T.look)), L=LOOKS[look], live=domeLive(), C=camera360(W,H,S360.yaw,S360.pitch,live?hfovFor(W,H):HFOV), own=lookOf(T.look)===look, wide=C.hfov;
  if(wide<HFOV) C.hfov=HFOV;   // from here on hfov is only how far round the pattern is drawn: a narrow stage still sees as far round overhead
  g.setTransform(1,0,0,1,0,0); g.globalCompositeOperation='source-over'; g.globalAlpha=1; g.filter='none'; g.clearRect(0,0,W,H);
  // sky: one colour per row from its elevation, down to the horizon row
  const hy=Math.max(0,Math.min(H,C.horizonY)), sky=domeRamp(), ramp=sky||designRamp(T,look), glow=sky&&window.MMSkyPack&&window.MMSkyPack.glowCss?window.MMSkyPack.glowCss():'';
  if(hy>0){ const gr=g.createLinearGradient(0,0,0,hy), N=24; for(let i=0;i<=N;i++){ const y=hy*i/N; gr.addColorStop(i/N,'rgb('+skyAt(ramp,elevationAt(C,y)).join(',')+')'); } g.fillStyle=gr; if(glow) g.filter=glow; g.fillRect(0,0,W,hy); g.filter='none'; }
  if(!sky&&L.stars&&T.stars!==false){ g.fillStyle='#fff'; const s=1.5*dpr; S360.stars.forEach(p=>{ if(p[1]<1) return; const xy=project360(C,p[0],p[1]); if(!xy||xy[1]>hy||xy[0]<0||xy[0]>W) return; g.globalAlpha=p[2]*L.stars; g.fillRect(xy[0],xy[1],s,s); }); g.globalAlpha=1; }
  if(window.MMSkyPattern) window.MMSkyPattern.paint360(g,C,hy,look,project360); // 1.7.6 Sky pattern on the dome (nothing when none)
  const pack=window.MMSkyPack, packDrawn=!!(pack&&pack.paint360&&pack.paint360(g,C,hy,look,project360)); // 1.8.1 Sky dome picture + Graphics Pack layers (nothing when none)
  // the person's picture, as the pack places it: count copies around, each box (wide x tall) degrees, bottom degrees above the horizon
  const im=domeImage(D.url), asp=im?im.naturalWidth/Math.max(1,im.naturalHeight):1, B=tagBox(asp,T);
  if(im){ const pic=tinted(im,T.tint), N=40; g.globalAlpha=num(T.opacity,1,.1,1); if(T.glow!==1&&isFinite(+T.glow)) g.filter='brightness('+(live?+T.glow:0.5+0.5*T.glow).toFixed(2)+')';
    for(let i=0;i<B.count;i++){ const a0=i*B.slot+B.gap/2;
      for(let k=0;k<N;k++){ const az0=a0+B.wide*k/N, az1=a0+B.wide*(k+1)/N, mid=(az0+az1)/2, p0=project360(C,az0,B.top), p1=project360(C,az1,B.top), pt=project360(C,mid,B.top), pb=project360(C,mid,B.bottom);
        if(!p0||!p1||!pt||!pb||p1[0]<-W||p0[0]>2*W) continue;
        g.drawImage(pic,pic.width*k/N,0,pic.width/N,pic.height,p0[0],pt[1],p1[0]-p0[0]+.7,pb[1]-pt[1]); } }
    g.globalAlpha=1; g.filter='none'; }
  /* ground under the horizon (Ground brightness of the design on its own look). Audit S1: a Sky dome pack always ships the 12:00
     ground light at every hour (sky_dome.py DAYLIGHT_DEFAULT, sky_daylight.py apply) and sends no Ground brightness, so with the dome live
     the ground is the Day one whatever the sky's look. */
  const ground=live?LOOKS.day.ground:L.ground;
  if(hy<H){ const gg=g.createLinearGradient(0,hy,0,H); gg.addColorStop(0,ground[0]); gg.addColorStop(1,ground[1]); g.fillStyle=gg; g.fillRect(0,hy,W,H-hy);
    const gb=!live&&own&&isFinite(+T.ground)?+T.ground:1; if(gb!==1){ g.fillStyle=gb>1?'rgba(255,255,255,'+((gb-1)*.3).toFixed(3)+')':'rgba(0,0,0,'+((1-gb)*.75).toFixed(3)+')'; g.fillRect(0,hy,W,H-hy); }
    g.fillStyle='rgba(255,255,255,.07)'; g.fillRect(0,hy-dpr/2,W,dpr); }
  if(S360.tracers) drawShots(g,W,H,dpr,look);
  const yaw=C.yaw, dirs=['N','NE','E','SE','S','SW','W','NW']; $('sky-360-compass').textContent=dirs[Math.round(yaw/45)%8]+' · '+yaw.toFixed(0)+'° · up '+S360.pitch.toFixed(0)+'°';
  const packLayers=pack&&typeof pack.layers==='function'?pack.layers().filter(l=>l&&l.visible!==false).length:0;
  const packActive=packDrawn||!!(pack&&((pack.hasSky&&pack.hasSky())||(pack.hasLayers&&pack.hasLayers())));
  const skyText=im
    ?(B.count+' around, '+B.slot+'° apart. Your picture: '+B.wide.toFixed(0)+'° × '+B.tall.toFixed(0)+'°, '+B.bottom.toFixed(0)+'° above the horizon.'+(packLayers?' + Graphics pack ('+packLayers+(packLayers===1?' layer':' layers')+').':''))
    :(packActive?('Graphics pack'+(packLayers?' ('+packLayers+(packLayers===1?' layer':' layers')+')':' sky dome')+' active on the 360° dome.'):'No Sky picture yet. Choose a PNG or add a Graphics pack layer on the Sky tab to see it here.');
  const info=$('sky-360-info'); info.title=info.textContent='Game view, '+Math.round(wide)+'° wide. '+skyText
    +(S360.tracers?' Tracers: your current settings.':'');
  el360.dataset.look=look; el360.dataset.tags=im?String(B.count):'0'; el360.dataset.packLayers=String(packLayers); el360.dataset.yaw=yaw.toFixed(1); el360.dataset.tracers=S360.tracers?'1':'0';
}
/* Tracer shots in the 360 view: the gun low left, the line to the crosshair, as the game draws it: the whole line is up for its life
   (MMTracerLookSim.game.life: 0.06 s x Stay), one shot every 0.55 s. Colour, RGB rainbow (Start: White / Black), RGB Cycle (a colour per
   shot), Glow On (added light with a halo) / Off (normal blending), Thickness. The 360 view is about the sky, so the shot stays simple. */
/* 1.7.6 wordtracer2: Your word in the 360 view is the picture every other preview draws (MMTracerLookSim.picture: the export's own cell from
   the host when it is there, with the gun-end taper; the page's own drawing until then), tinted colour x grey level with its own alpha kept
   (Chrome bands / Neon shading stay, as in the pack), or the rainbow picture for RGB. Laid along the shot in slices that narrow like the
   wedge and bunch toward the far end (GL.along), the same turn as ped-shoot.js drawPicture so the word reads the same way (never mirrored). */
const picTint=typeof WeakMap==='function'?new WeakMap():null;
function wordPic(LS,K,col){ if(!LS||!LS.picture) return null; const band=!(K.E&&K.E.band===false);
  const src=col?LS.picture('word',K.word,band):LS.picture('word',K.word,band,K.start==='black'?'black':true); if(!src||!col) return src||null;
  let m=picTint&&picTint.get(src); if(m&&m[col]) return m[col];
  const c=document.createElement('canvas'); c.width=src.width; c.height=src.height; const q=c.getContext('2d'); q.drawImage(src,0,0);
  q.globalCompositeOperation='multiply'; q.fillStyle=col; q.fillRect(0,0,c.width,c.height); q.globalCompositeOperation='destination-in'; q.drawImage(src,0,0);
  if(picTint){ if(!m){ m={}; picTint.set(src,m); } m[col]=c; } return c; }
function drawPic(g,img,M,ang,len,w0,GL){ const along=GL&&GL.along?GL.along:(v=>v), N=24;
  g.translate(M[0],M[1]); g.rotate(ang); g.transform(0,1,1,0,0,0); g.scale(-1,1);
  for(let i=0;i<N;i++){ const v0=i/N, v1=(i+1)/N, a0=len*along(v0), a1=len*along(v1), q=Math.max(1,w0*(1-0.94*((a0+a1)/2)/len)); /* 0.94: the wedge ends at 6 % */
    g.drawImage(img,0,img.height*v0,img.width,img.height*(v1-v0),-q/2,a0,q,a1-a0+0.5); } }
function drawShots(g,W,H,dpr,look){ const LS=window.MMTracerLookSim, GL=LS&&LS.game, MM=window.MM, K=shotLook(MM&&MM.S&&MM.S.params,LS);
  const P=0.55, now=FREEZE?(+q.get('freeze')||0.02):t360, cyc=Math.floor(now/P), age=now-cyc*P, life=GL?GL.life(K.E):0.06*K.stay, show=Math.max(life,0.12), lr=age/show;
  const M=[W*.16,H*.9], T=[W*.5,H*.46], dx=T[0]-M[0], dy=T[1]-M[1], Dn=Math.hypot(dx,dy), ux=dx/Dn, uy=dy/Dn, u=Math.max(1,W/1000);
  g.save(); g.translate(M[0],M[1]); g.rotate(Math.atan2(dy,dx)); g.fillStyle='#1b1e2b'; g.strokeStyle='#2c3148'; g.lineWidth=2*u; g.beginPath(); g.rect(-150*u,-12*u,150*u,24*u); g.fill(); g.stroke(); g.restore();
  // crosshair
  g.save(); g.strokeStyle='rgba(255,255,255,.75)'; g.lineWidth=1.5*u; g.beginPath(); g.moveTo(T[0]-8*u,T[1]); g.lineTo(T[0]+8*u,T[1]); g.moveTo(T[0],T[1]-8*u); g.lineTo(T[0],T[1]+8*u); g.stroke(); g.restore();
  el360.dataset.shot='0';
  if(!(lr>=0&&lr<=1)) return; const fade=GL&&K.E?Math.max(.25,GL.fade(Math.min(1,age/life),K.E)):1-lr*lr;
  let col=K.colour; if(K.shot&&LS) col=LS.shotHex(cyc); else if(K.rgb) col=null; if(col==='rgb'||col==='shot') col='#FFFFFF';
  const fill=()=>{ if(col) return col; const gr=g.createLinearGradient(M[0],M[1],T[0],T[1]); (LS?LS.rainbowStops(0,29,K.start):[[0,'#fff'],[1,'#a0f']]).forEach(z=>gr.addColorStop(z[0],z[1])); return gr; };
  const glow=K.draw!=='off', w0=Math.max(1.2,(K.style==='word'?7:4.2)*K.th*u*(look==='day'&&glow?0.9:1));
  const wedge=w=>{ g.beginPath(); g.moveTo(M[0]-uy*w/2,M[1]+ux*w/2); g.lineTo(T[0]-uy*w*.06,T[1]+ux*w*.06); g.lineTo(T[0]+uy*w*.06,T[1]-ux*w*.06); g.lineTo(M[0]+uy*w/2,M[1]-ux*w/2); g.closePath(); };
  g.save(); g.globalAlpha=fade; g.globalCompositeOperation=glow?'lighter':'source-over';
  if(glow){ g.save(); g.filter='blur('+(3*u).toFixed(1)+'px)'; g.globalAlpha=fade*.7; g.fillStyle=fill(); wedge(w0*2.4); g.fill(); g.restore(); }
  const pic=K.style==='word'&&K.word?wordPic(LS,K,col):null; /* 1.7.6 wordtracer2: Your word is the export's own picture, not a plain wedge */
  if(pic) drawPic(g,pic,M,Math.atan2(dy,dx),Dn,w0,GL); else { g.fillStyle=fill(); wedge(w0); g.fill(); } g.restore();
  el360.dataset.shotPic=pic?'word':''; el360.dataset.shot='1'; el360.dataset.shotDraw=K.draw||''; el360.dataset.shotWidth=String(K.th); el360.dataset.shotColour=col||('rgb-'+K.start); }

Object.assign(api,{TRACER_THEME:TRACER_THEME,load:load,set:set,list:()=>list,current:()=>cur,active:active,kind:kind,entry:entry,onChange:fn=>{ if(typeof fn==='function') subs.push(fn); },
  open360:open360,close360:close360,is360:()=>S360.open,redraw360:()=>draw360(),follow360:follow360,state360:()=>({open:S360.open,look:S360.look,yaw:S360.yaw,pitch:S360.pitch,auto:S360.auto,tracers:S360.tracers}),refresh:()=>{ applied=''; apply(); },designBackdrop:()=>domeBackdrop(skyDesign().tag)});
window.MMSceneThemes=api;
if(window.MM&&typeof window.MM.hook==='function'){ window.MM.hook('init',st=>{ load(st); });
  // a host that never sends its state (an error before init) still gets the picker, from localStorage and the catalog default
  const late=()=>setTimeout(()=>{ if(!loaded) load(null); },8000); if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',late); else late(); }
else if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',()=>load(null)); else load(null);
})(typeof globalThis!=='undefined'?globalThis:this);
