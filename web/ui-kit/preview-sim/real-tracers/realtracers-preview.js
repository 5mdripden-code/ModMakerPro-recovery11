/* ModMaker preview: REAL TRACERS CONTROLLER (Tracers tab). Shows the buyer's own weapon + stock tracer effects when the host can export them,
   and falls back to the drawn sim tracer (tracers-ui.js SVG, unchanged and still first-class for the website) when it cannot.
   Self-contained for the Tracers export kind (alone or combined with blood FX; the preview never exports): reads ONLY tracer-* params; its own prefs are
   setPreview('tracers.weapon','pistol'|'ar') + setPreview('tracers.fireMode','semi'|'auto') (old single value 'pistol'|'auto' is migrated) and the shared rig distance setPreview('victim.distanceM', m) (1.25.0: shooter fixed, victim moves).
   Wiring without editing app.js logic: MM.hook('wire') wraps bridge.onPreviewAssets ({tracers:'ready'|'failed'|'stale'}), MM.hook('init') creates the
   controller from getAppState() caps / prefs, MM.hook('renderTracers') re-applies the tracer flags locally (no host call per slider move),
   and a MutationObserver on body[data-mod] shows / hides the real view with the Tracers tab. Needs 'getPreviewTracers' in app.js CALLS (patch T3).
   Note (same look as real-fx): 'Real game effects' (active) / 'Simplified preview' (fallback) / 'ModMaker preview · loading'; nothing when the cap is off.
   A missing weapon model alone keeps the real effects on a stand-in gun (title says so). QA: window.__MM_TRACERS_OVERRIDE (function(req) -> answer)
   replaces the bridge call (private real-asset tests only).
   window.MMRealTracers = {create, NOTE_REAL, NOTE_SIMPLE, NOTE_OWN, current()} */
'use strict';
(function(){
const NOTE_REAL='Real game effects', NOTE_SIMPLE='Simplified preview', NOTE_OWN='ModMaker preview', NOTE_LOAD=' · loading';
const LABEL_REAL='Tracer from your game files. Scene lighting can differ.';
const WEAPON_PREF='tracers.weapon', FIRE_PREF='tracers.fireMode';
function loadImg(src,ms){ return new Promise(ok=>{ const im=new Image(); let done=false; const fin=v=>{ if(!done){ done=true; ok(v); } };
  im.onload=()=>fin(im.naturalWidth>0?im:null); im.onerror=()=>fin(null); setTimeout(()=>fin(null),ms||8000); im.src=src; }); }
function placeholder(name){ const c=document.createElement('canvas'); c.width=c.height=64; const x=c.getContext('2d'), g=x.createRadialGradient(32,32,0,32,32,30);
  g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(0.5,'rgba(255,255,255,.4)'); g.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle=g; x.fillRect(0,0,64,64); c.__placeholder=name||true; return c; }
function css(){ if(document.getElementById('mm-rtr-css')) return; const s=document.createElement('style'); s.id='mm-rtr-css';
  s.textContent='#preview-stage .mm-rtr-note{position:absolute;left:14px;top:50px;z-index:5;pointer-events:none;display:flex;align-items:center;gap:5px;font:500 11px/1.3 system-ui,"Segoe UI",sans-serif;'+
    'color:#e8ecf2;background:rgba(14,16,22,.82);border:1px solid rgba(255,255,255,.16);border-radius:4px;padding:2px 7px;letter-spacing:.01em;white-space:nowrap}'+
    '#preview-stage .mm-rtr-note i{width:6px;height:6px;border-radius:50%;display:inline-block}'+
    '#preview-stage .mm-rtr-bar{position:absolute;right:12px;bottom:12px;z-index:5;display:flex;gap:8px;align-items:center;font:500 11px/1.3 system-ui,"Segoe UI",sans-serif;color:#e8ecf2}'+
    '#preview-stage .mm-rtr-bar[hidden]{display:none}#preview-stage .mm-rtr-bar .seg{display:inline-flex;background:rgba(14,16,22,.82);border:1px solid rgba(255,255,255,.16);border-radius:5px;overflow:hidden}'+
    '#preview-stage .mm-rtr-bar button{all:unset;cursor:pointer;padding:3px 9px;color:#c9d0db}#preview-stage .mm-rtr-bar button.on{background:rgba(255,255,255,.14);color:#fff}'+
    '#preview-stage .mm-rtr-bar button:focus-visible{outline:2px solid #7aa7ff;outline-offset:-2px}'+
    'body:not([data-mod="tracers"]):not([data-trview="1"]) #preview-stage .mm-rtr-note,body:not([data-mod="tracers"]):not([data-trview="1"]) #preview-stage .mm-rtr-bar,body:not([data-mod="tracers"]):not([data-trview="1"]) #preview-stage .mm-rtr-canvas{display:none!important}';
  document.head.appendChild(s); }
/* 1.7.5 ONE TRACER PREVIEW (Jay, Dec 14 2026: "his sim looks diff than mine lets just do this one for tracers"). o.drawnOnly: the controller never
   asks the host and never shows the real view (gray room, ped, pistol, Pistol/AR + Semi/Full auto bar, 'Tracer from your game files'), whatever
   caps.previewTracers, getPreviewTracers or __MM_TRACERS_OVERRIDE say. Only the 'Simplified preview' note shows, the same on every PC, over the
   drawn tracer (tracers-ui.js). Root cause of the two looks: the mode followed the HOST. caps.previewTracers = tracer_preview.cap_on(ready), ready =
   first-run setup done with a game folder (or MODMAKER_PREVIEW_TRACERS=1); then getPreviewTracers() answers ok only when
   templates/preview/tracers/effects.json was exported (export-preview with templates/core.ypt.xml present). Exported = 'Real game effects' (Katsu);
   missing / invalid / failed = 'Simplified preview' (Jay); cap off = no note at all. The kit wiring below passes drawnOnly:true. */
function create(o){ o=o||{}; const RT=window.MMRealTracersModel, bridge=o.bridge||{}, caps=o.caps||{}, stage=o.stage||document.getElementById('preview-stage');
  const drawn=o.drawnOnly===true;
  const override=()=>!drawn&&typeof window.__MM_TRACERS_OVERRIDE==='function'?window.__MM_TRACERS_OVERRIDE:null;
  const cap=!drawn&&(!!override()||(caps.previewTracers===true&&typeof bridge.getPreviewTracers==='function'));
  const getP=o.getParams||(()=>{ const P={}, S=window.MM&&window.MM.S&&window.MM.S.params||{}; Object.keys(S).forEach(k=>{ if(k.startsWith('tracer-')) P[k]=S[k]; }); return P; });
  const getDist=o.getDist||(()=>window.ui&&window.ui.shooterDist||10);
  // Real game effects use the victim distance as saved. The long streak (about 3.5x) is the simplified SVG only.
  const st={state:drawn?'drawn':cap?'loading':'off',code:null,message:null,requests:0,loads:0,gun:'pistol',fire:'semi',mode:'pistol-semi',source:null,missingEffects:[],textureMissing:[],weapons:{},flagsLog:[],frames:0,lastReason:null};
  { const pr=RT.prefsFrom(o.prefs&&o.prefs.tracersWeapon,o.prefs&&o.prefs.tracersFireMode); st.gun=pr.gun; st.fire=pr.fire; st.mode=RT.modeId(pr.gun,pr.fire);
    if(pr.migrated&&cap&&bridge.setPreview) Promise.resolve().then(()=>{ bridge.setPreview(WEAPON_PREF,pr.gun); bridge.setPreview(FIRE_PREF,pr.fire); }).catch(()=>{}); st.migrated=pr.migrated; }
  let view=null, raw=null, base=null, reqId=0, raf=0, t0=performance.now(), destroyed=false, flagT=0, on=false;
  if(stage) css();
  // note
  let note=null, bar=null; if(stage&&(cap||drawn)){ note=document.createElement('div'); note.className='mm-rtr-note'; note.setAttribute('role','status'); note.setAttribute('aria-live','polite'); note.innerHTML='<i aria-hidden="true"></i><span></span>'; stage.appendChild(note); }
  function noteText(){ if(drawn) return NOTE_SIMPLE; if(!cap) return ''; if(st.state==='real') return NOTE_REAL; if(st.state==='loading') return NOTE_OWN+NOTE_LOAD; if(st.state==='fallback') return NOTE_SIMPLE; return ''; }
  function paint(){ if(note){ const t=noteText(); note.querySelector('span').textContent=t; note.style.display=t?'flex':'none'; note.querySelector('i').style.background=st.state==='real'?'#5ad19a':'#9aa3b2';
      note.dataset.state=st.state==='real'?'real':(st.state==='fallback'||drawn)?'simplified':(t?'own':'none');
      const w=st.weapons[RT.MODES[st.mode].weapon]; note.title=drawn?'Drawn tracer preview. In-game look can differ.':st.state==='real'?('Tracer and muzzle effects from your game files'+(w&&w.standIn?'; weapon model not available, a simple stand-in gun is shown':'; weapon: '+(w&&w.model||'?'))+(st.textureMissing.length?'; '+st.textureMissing.length+' texture(s) simplified':'')):
        st.state==='fallback'?('Simplified tracer'+(st.message?': '+st.message:'')):''; }
    if(bar){ bar.hidden=!(st.state==='real'); bar.querySelectorAll('button').forEach(b=>{ const s=b.dataset.gun?b.dataset.gun===st.gun:b.dataset.fire===st.fire; b.classList.toggle('on',s); b.setAttribute('aria-checked',String(s)); }); }
    visible(); }
  function visible(){ const tr=document.body.dataset.mod==='tracers'||document.body.dataset.trview==='1', /* 1.7.4 trview: the tracer preview is on screen (tracers-ui.js syncView), also in the Blood FX builder */ real=tr&&st.state==='real'&&!!view; if(view) view.show(real); const svg=document.getElementById('tracer-stage');
    if(svg) svg.style.visibility=real?'hidden':''; const lab=document.getElementById('preview-label');
    if(lab&&tr){ if(real){ if(lab.dataset.rtrPrev==null) lab.dataset.rtrPrev=lab.textContent; lab.textContent=LABEL_REAL; } else if(lab.dataset.rtrPrev!=null){ lab.textContent=lab.dataset.rtrPrev; delete lab.dataset.rtrPrev; } }
    else if(lab&&lab.dataset.rtrPrev!=null){ lab.textContent=lab.dataset.rtrPrev; delete lab.dataset.rtrPrev; }
    if(real&&!on){ on=true; loop(); } else if(!real&&on){ on=false; cancelAnimationFrame(raf); } }
  // Gun + Fire toggles (the only new controls; each changes the preview: gun = model / muzzle fx, fire = cadence / eject fx). Victim distance = the kit's own 1.25.0 slider (#preview-shooter-dist), read through ui.shooterDist.
  if(stage&&cap){ bar=document.createElement('div'); bar.className='mm-rtr-bar'; bar.hidden=true;
    bar.innerHTML='<span class="seg" role="radiogroup" aria-label="Gun"><button data-gun="pistol" role="radio">Pistol</button><button data-gun="ar" role="radio">AR</button></span>'+
      '<span class="seg" role="radiogroup" aria-label="Fire mode"><button data-fire="semi" role="radio">Semi</button><button data-fire="auto" role="radio">Full auto</button></span>';
    stage.appendChild(bar); bar.querySelectorAll('[data-gun]').forEach(b=>b.addEventListener('click',()=>setGun(b.dataset.gun,true)));
    bar.querySelectorAll('[data-fire]').forEach(b=>b.addEventListener('click',()=>setFire(b.dataset.fire,true))); }
  function save(n,v){ if(bridge.setPreview) Promise.resolve().then(()=>bridge.setPreview(n,v)).catch(()=>{}); }
  function apply(){ st.mode=RT.modeId(st.gun,st.fire); t0=performance.now(); paint(); return status(); }
  function setGun(g,sv){ if(!RT.GUNS[g]) return status(); st.gun=g; if(sv) save(WEAPON_PREF,g); return apply(); }
  function setFire(f,sv){ if(!RT.FIRES[f]) return status(); st.fire=f; if(sv) save(FIRE_PREF,f); return apply(); }
  // setMode: a combined id ('ar-semi') or a legacy id ('pistol' = pistol semi, 'auto' = AR full auto)
  function setMode(m,sv){ const M=RT.MODES[m]; if(!M) return status(); st.gun=M.gun; st.fire=M.fireMode; if(sv){ save(WEAPON_PREF,M.gun); save(FIRE_PREF,M.fireMode); } return apply(); }
  function fallback(code,msg){ st.state=cap?'fallback':'off'; st.code=code||null; st.message=msg||null; if(view) view.show(false); paint(); if(o.onChange) try{ o.onChange(status()); }catch(e){} }
  function applyFlags(){ if(!base||!view) return; const j=RT.applyFlags(base.json,getP()); st.flagsLog=j.__flagsLog||[]; const c=RT.capCounts(j);
    const mc=RT.hexRgb(getP()['tracer-muzzle-color']);
    let texs=base.textures; const L=j.__tracerLook, ts=RT.tracerSpec(c.json,RT.TRACER); // 1.7.1: Wave / Your word swap the tracer picture
    if(L&&L.style!=='line'&&ts&&ts.texture&&window.MMTracerLookSim){ texs=Object.assign({},base.textures); const LS=window.MMTracerLookSim; texs[ts.texture]=LS.atlas?{src:LS.atlas(L.style,L.word,L.band,L.rgbPic||L.rgb),grid:Object.assign({},LS.ATLAS_GRID)}:{src:LS.picture(L.style,L.word,L.band,L.rgbPic||L.rgb),grid:{cols:1,rows:1}}; } // the shipped layout: word in frame 3, the smoke rule's frame 0 clear (as in game)
    const spec={tracer:RT.tracerSpec(c.json,RT.TRACER),smoke:RT.tracerSpec(c.json,RT.TSMOKE)};
    /* RGB preset, Line: the pack ships the rainbow in the tracer cell and KEEPS the template's smoke frames (tracer_word.py render_rainbow), so only the
       streak gets the rainbow picture here (its own texture entry, frame 3) and the smoke rule keeps the real one. */
    if(L&&L.rgb&&L.style==='line'&&spec.tracer&&window.MMTracerLookSim&&window.MMTracerLookSim.atlas){ const LS=window.MMTracerLookSim; texs=Object.assign({},texs); texs.__mm_rainbow={src:LS.atlas('line','',L.band,L.rgbPic||true),grid:Object.assign({},LS.ATLAS_GRID)}; spec.tracer.texture='__mm_rainbow'; spec.tracer.frame=LS.ATLAS_FRAME; }
    /* 1.7.4 (C.9): Line in any colour (RGB Cycle too) ships the template's own picture with the gun-end taper (tracer_word.line_dds): the
       streak gets that picture here (its own texture entry), the smoke rule keeps the real one (the pack keeps the smoke frames as they are) */
    else if((!L||L.style==='line')&&spec.tracer&&window.MMTracerLookSim&&window.MMTracerLookSim.taperAtlas&&window.MMTracerLookSim.tapers(getP())){ const LS=window.MMTracerLookSim, own=texs[spec.tracer.texture];
      if(own&&own.src&&!own.placeholder){ texs=Object.assign({},texs); texs.__mm_taper={src:LS.taperAtlas(own.src,own.grid,spec.tracer.frame!=null?spec.tracer.frame:LS.ATLAS_FRAME),grid:Object.assign({},own.grid)}; spec.tracer.texture='__mm_taper'; } }
    view.setAssets({json:c.json,scale:c.scale,textures:texs,weapons:base.weapons,key:base.key+'|'+JSON.stringify(getP()),
      spec,muzzleTint:mc||null}); }
  async function reload(reason){ if(!cap||destroyed) return status(); const my=++reqId; st.requests++; st.lastReason=reason||'load'; if(st.state!=='real') st.state='loading'; paint();
    let r; try{ const req={weapon:null,requestId:my,reason:st.lastReason}; const ov=override(); r=await (ov?ov(req):bridge.getPreviewTracers(req)); }catch(e){ r={ok:false,code:(e&&e.code)||'tracers_failed',message:e&&e.message}; }
    if(my!==reqId||destroyed) return status(); const v=RT.validate(r); if(!v.ok){ fallback(v.code,v.message); return status(); }
    st.missingEffects=v.missing||[]; st.source=r.source||null;
    // textures: name -> url | {url}; missing -> flagged placeholder (the effect still plays)
    const meta=r.json.textures||{}, names=new Set(r.json.sim.map(s=>s.render&&s.render.texture).filter(Boolean)), tex={}; st.textureMissing=[];
    await Promise.all([...names].map(async n=>{ const u=r.textures&&r.textures[n], url=typeof u==='string'?u:u&&u.url; const im=url?await loadImg(url,o.textureTimeoutMs):null;
      const g=(meta[n]&&meta[n].grid)||{cols:1,rows:1}; if(im) tex[n]={src:im,grid:{cols:g.cols||1,rows:g.rows||1}}; else { st.textureMissing.push(n); tex[n]={src:placeholder(n),grid:{cols:g.cols||1,rows:g.rows||1},placeholder:true}; } }));
    tex.__placeholder={src:placeholder('none'),grid:{cols:1,rows:1},placeholder:true};
    if(my!==reqId||destroyed) return status();
    // weapons: base64 / data: / bytes glTF; missing or broken -> our stand-in gun (title says so)
    const weapons={}; st.weapons={};
    for(const w of ['pistol','rifle']){ const e=r.weapons&&r.weapons[w]; let g=null, info=null, err=null;
      if(e&&e.ok!==false&&e.glb){ try{ g=window.MMGlb.parse(e.glb); info=RT.weaponInfo(g); if(!info.muzzleNode&&!info.bboxMax) throw new Error('no Gun_Muzzle node'); }catch(x){ g=null; err=x.message; } }
      else err=e&&e.message||'not sent';
      weapons[w]=g?{glb:g,info,timeBetweenShotsS:e.timeBetweenShotsS}:(e&&e.timeBetweenShotsS?{timeBetweenShotsS:e.timeBetweenShotsS}:null);
      st.weapons[w]=g?{model:info.model,muzzle:info.muzzleNode,grip:info.grip||null,standIn:false}:{model:'stand-in',standIn:true,reason:err}; }
    if(!view){ view=window.MMRealTracersView&&window.MMRealTracersView.create({stage}); if(!view||!view.ok){ const why=view&&view.reason; view=null; fallback('tracers_render',why||'renderer unavailable'); return status(); } }
    base={json:r.json,textures:tex,weapons,key:String(r.cacheKey||r.json.cacheKey||'nokey')}; applyFlags(); st.loads++;
    st.state='real'; st.code=null; st.message=null; t0=performance.now(); paint(); if(o.onChange) try{ o.onChange(status()); }catch(e){} return status(); }
  function frame(t){ if(!view||!base) return null; const P=getP(); let i=null;
    try{ const m=RT.MODES[st.mode], w=base.weapons[m.weapon]; i=view.render({mode:st.mode,distM:getDist(),t,P,cadence:RT.cadence(st.mode,w)}); st.frames++; }
    catch(e){ console.warn('[ModMaker] real tracer preview failed, using the simplified tracer:',e&&e.message); fallback('tracers_render',e&&e.message); }
    if(i&&view.lost&&view.lost()) fallback('tracers_render','graphics context lost'); return i; }
  let fixedT=null; // QA / screens: setTime(t) holds the loop at t seconds (null = live)
  function loop(){ if(!on||destroyed) return; frame(fixedT!=null?fixedT:(performance.now()-t0)/1000);
    const lab=document.getElementById('preview-label'); if(lab&&lab.textContent!==LABEL_REAL){ lab.dataset.rtrPrev=lab.textContent; lab.textContent=LABEL_REAL; } // the sim relabels per frame
    raf=requestAnimationFrame(loop); }
  /* LIVE (preview fixes, extra b): a changed tracer setting is applied on the next frame, and again every LIVE_MS while a slider keeps
     moving. Before, this was an 80 ms wait that started over on every change, so nothing moved until the slider stopped. */
  const LIVE_MS=16; function input(){ if(!base||flagT) return; flagT=setTimeout(()=>{ flagT=0; applyFlags(); },LIVE_MS); }
  async function onPreviewAssets(ev){ const e=ev&&ev.tracers; if(!cap||!e) return status(); if(e==='failed'){ fallback('tracers_failed',ev.message||'the host could not export the tracer'); return status(); }
    return reload(e==='stale'?'stale':'ready'); }
  function status(){ return JSON.parse(JSON.stringify({cap,state:st.state,code:st.code,message:st.message,mode:st.mode,gun:st.gun,fire:st.fire,migrated:!!st.migrated,source:st.source,requests:st.requests,loads:st.loads,missingEffects:st.missingEffects,
    textureMissing:st.textureMissing,weapons:st.weapons,flagsLog:st.flagsLog,frames:st.frames,note:noteText(),lastReason:st.lastReason})); }
  const mo=new MutationObserver(()=>visible()); mo.observe(document.body,{attributes:true,attributeFilter:['data-mod','data-trview']});
  const svg=document.getElementById('tracer-stage'); const mo2=svg?new MutationObserver(()=>visible()):null; if(mo2) mo2.observe(svg,{attributes:true,attributeFilter:['hidden']});
  const labEl=document.getElementById('preview-label'); const mo3=labEl?new MutationObserver(()=>{ if(on&&!destroyed&&labEl.textContent!==LABEL_REAL){ labEl.dataset.rtrPrev=labEl.textContent; labEl.textContent=LABEL_REAL; } }):null; // the sim relabels per frame: keep ours in place between frames too
  if(mo3) mo3.observe(labEl,{childList:true,characterData:true,subtree:true});
  paint(); const ready=cap?reload('init'):Promise.resolve(status());
  return {ready,reload,status,setMode,setGun,setFire,input,setTime(t){ fixedT=t==null?null:+t; return fixedT; },onPreviewAssets,frame,info:()=>view?view.info():null,view:()=>view,
    destroy(){ destroyed=true; on=false; cancelAnimationFrame(raf); mo.disconnect(); if(mo2) mo2.disconnect(); if(mo3) mo3.disconnect(); if(view) view.destroy(); if(note) note.remove(); if(bar) bar.remove(); const s=document.getElementById('tracer-stage'); if(s) s.style.visibility=''; }}; }
let cur=null;
window.MMRealTracers={create,NOTE_REAL,NOTE_SIMPLE,NOTE_OWN,NOTE_LOAD,LABEL_REAL,current:()=>cur};
// kit wiring (no app.js logic edits): hooks run in app order wire -> init; idempotent (one wrap, one controller)
const MM=window.MM; if(MM&&MM.hook&&!MM.__rtrWired){ MM.__rtrWired=true;
  MM.hook('wire',()=>{ const b=MM.bridge; if(!b||b.__rtrWrapped) return; const prev=b.onPreviewAssets; b.onPreviewAssets=function(ev){ let r; if(typeof prev==='function') r=prev.apply(this,arguments); if(cur&&ev&&ev.tracers) cur.onPreviewAssets(ev); return r; }; b.__rtrWrapped=true; });
  MM.hook('init',st=>{ if(cur) return; try{ cur=create({drawnOnly:true /* 1.7.5: one tracer preview for everyone (see create) */,bridge:MM.bridge,caps:Object.assign({},MM.S&&MM.S.caps||{},st&&st.caps||{}),prefs:Object.assign({},st&&st.tracers&&st.tracers.weapon?{tracersWeapon:st.tracers.weapon}:{},st&&st.tracers&&st.tracers.fireMode?{tracersFireMode:st.tracers.fireMode}:{},st&&st.preview||{})}); /* 1.26.0 app state (PR #4) sends tracers.weapon 'pistol'|'rifle'; 'rifle' migrates to 'ar' */ }catch(e){ console.warn('[ModMaker] real tracers unavailable:',e&&e.message); cur=null; } });
  MM.hook('renderTracers',()=>{ if(cur) cur.input(); });
  // .mmconfig import (config-share.js fires 'configImported' with the re-read app state): Gun / Fire re-read tracers.weapon / tracers.fireMode, no save back (the host already has them)
  MM.hook('configImported',e=>{ const s=e&&e.state||{}, t=s.tracers||{}, p=s.preview||{}, w=p.tracersWeapon||t.weapon, f=p.tracersFireMode||t.fireMode; /* same order as the init hook: preview prefs win */ if(!cur||(!w&&!f)) return;
    const pr=window.MMRealTracersModel.prefsFrom(w,f); if(w) cur.setGun(pr.gun,false); if(f||w==='auto') cur.setFire(pr.fire,false); }); }
})();
