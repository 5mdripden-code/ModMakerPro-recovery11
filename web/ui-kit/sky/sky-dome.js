/* Sky dome (1.7.6, Beta). Jay, Dec 17 2026 4:07 AM PT: "always daytiuem needs to be switched on" - the Sky dome and its
   "Always daytime light" switch are on, no mockup step.
   One 360 picture over the whole sky, clouds included (modmaker/sky_dome.py). A card at the bottom of the Sky tab
   (#sky-beta; sky-beta.js paint() calls mount()), with its own Save pack: the dome is its own pack, not part of the
   Cloud Tag pack. Choose a PNG (pickSkyFile('dome'): the host checks it with sky_dome's own rules and sends the plain
   sentences and advice), Turn / Brightness / Sharpness, "Always daytime light" (Beta badge, ON by default; sent as
   dome.daylight), pack name, Save pack (exportSkyDome: same licence / Discord / sign-up checks, export lock and
   telemetry as the Sky tab's Save pack). The Sky tab keeps no settings between launches, so the switch starts ON
   every time. Shown only while features.json "sky.dome" is live (getFeatureStates) or with ?skydome=1.
   t3 sky (Jay, Dec 17 2026, tester 3): Always daytime light is always on, with no switch (item 8): one line says so and
   the options always carry daylight:true (sky_dome.clean ignores anything else). One texture size (item 9), 4096 x 1024, until
   1.8.7 added Sky detail 8K (Beta), so the Sharpness choice is gone; an old 'sharp' is sent as 'standard'. A picture of another shape is
   fitted by the host and comes back with a "resized" line in its advice (item 6).
   1.8.1 Sky Graphics Pack (sky-pack.js): its layers section sits in #sky-pack-slot; the layers ride in the options as
   dome.layers only when there are any (no layers = the options of before), and layers alone (no picture) can be saved.
   1.8.2 Save pack also installs the pack into FiveM's mods folder (exportSkyDome autoInstall, the installSky installer). The
   saved .rpf always stays in Documents\ModMaker\packs\<name>\; saveNote() words the answer: saved & installed, FiveM
   running (close it to install), or saved with the install's own reason.
   1.8.3 (Jay, 1.8.2 QA: "its still only giving a save pack not an install option"): two buttons. Save pack only saves
   (autoInstall false). Install to game saves and installs straight into FiveM's mods folder (autoInstall). With FiveM
   running nothing is stopped: the card says so and waits; once FiveM is closed it installs the pack it already saved
   (installSkyDomePack, no second build). It shows the installed path and "Restart FiveM to see it". Any size picture
   (sky_dome no longer refuses a small or very wide one). This card is now the only sky builder on the tab.
   1.8.4 (Jay, 1.8.3 QA: "sky colors are gone cant gradient anymore"): the Sky colours (sky-gradient.js) are inside this card.
   1.8.6: three colours the person picks (Top, Middle, Horizon) and the live bar; no presets, no Day / Night.
   sky-beta.js keeps the gradient (MMSkyBeta.gradient / setGradient), so the flat preview, the 360 view and the pack's
   backdrop follow it at once; the options carry dome.gradient, and the colours alone (no picture, no layer) save as a sky
   (dome.coloursOnly, sky_dome.export).
   1.8.4 ("the png on skys i cant remove and i should be able to drag it and resize it"): Add PNG puts a picture straight on
   the canvas as a layer (drag, resize, Remove; sky-pack.js). The base picker is the 360 panorama background, labelled as
   such, with its own Remove. A picture picked there that is not a panorama (narrower than 1.9:1) goes on the canvas as a
   layer instead (skyLayerFromPath), so it can be dragged, resized and removed.
   The pure part at the top loads in node for tests (tests/test_176_sky_dome_page.js, tests/test_182_sky_dome_upgrade.js,
   tests/test_184_sky_dome_controls.js). */
'use strict';
(function(root){
const T={
  title:'Sky dome',
  blurb:'One 360 picture over the whole sky, clouds included. It takes the place of the game\'s sky and clouds, the same at every hour and in every weather.',
  other:'One sky pack at a time: it replaces the game\'s sky and clouds.',
  choose:'Choose 360 panorama', change:'Choose another panorama', none:'No 360 panorama (optional)',
  /* 1.8.4 */
  baseLabel:'360 panorama background', removeBase:'Remove', removeBaseLabel:'Remove the 360 panorama background',
  addPng:'Add PNG', addPngSub:'Add PNG puts your picture on the sky canvas below: drag it to move it, drag a corner or edge to resize it, Remove or Delete takes it off.',
  asLayer:'That picture is not a 360 panorama, so it was added to the canvas as a picture you can drag, resize and remove.',
  colours:'Sky colours', coloursOnly:'No picture yet: Save pack makes a sky of your three colours.',
  spec:'Any size PNG works: it is stretched over the whole sky. A 360 panorama looks best: 2:1 (horizon on the middle line) or 4:1 (sky only), 4096 x 2048. Another shape is resized to fit. Centre = north. See-through parts show your Sky colours. For a small picture (a logo, a moon) use Add PNG above instead: it stays a picture you can drag, resize and remove.',
  sphere:'full 360, top half used', sky:'sky only',
  turn:'Turn', glow:'Brightness', size:'Texture',
  sizes:[['standard','4K (4096 x 1024)']],
  /* 1.8.7 Sky detail: Standard (4096 x 1024, uncompressed since 1.8.8: sky_dome.PLAIN_4096) or 8K (Beta): 8192 x 2048, which the host builds
     only for a sky that gains from it (sky_dome.pick_size). Kept with the design; an old design opens as Standard. */
  detail:'Sky detail', details:[['standard','Standard'],['8k','8K (Beta)']],
  detailSub:'Standard is 4096 x 1024 with no compression, so your sky stays exactly as drawn. 8K is new and only used for a sky with add-ons or a picture wider than 4096. If your sky does not show in game, switch back to Standard.',
  daylight:'Always daytime light',
  dayOn:'Always daytime light is on: the ground, roads, buildings, people and cars stay lit like daytime at every hour, even under a dark sky picture. Street lights, car lights and lit windows still come on at night.',
  name:'Pack name', save:'Save pack', saving:'Building your sky dome pack… this can take a minute.',
  pack:'Save pack saves one .rpf file. Install to game puts it into your FiveM mods folder (FiveM must be closed). Servers in pure mode block mods-folder packs.',
  installed:'Saved & installed to FiveM mods', closeFivem:'close FiveM to install into FiveM mods', dropIt:'. Drop it in your FiveM mods folder.',
  needPic:'Choose a picture first.', copy:'Copy', readFail:"Couldn't read that picture.",
  saved:'Saved ', notAvail:'Sky dome is not available in this build.', failed:'That did not work.', realErr:'Error:', again:'Press Save pack or Install to game to try again.',
  /* 1.8.3 Install to game */
  install:'Install to game', installing:'Building your sky and installing it into FiveM… this can take a minute.',
  /* 1.8.7: no folder path in the sentence; the pack's file name goes on a smaller line under it (saveFile) */
  installedTo:'Installed to FiveM.', restart:' Restart FiveM to see your sky.', fileLine:'File: ', fileWhere:' in your FiveM mods folder',
  running:'FiveM is running, so it was not installed yet (ModMaker never closes FiveM). Close FiveM and it installs on its own, or close it and click Install to game again.',
  waiting:'Waiting for FiveM to close…', stopWait:'Stop waiting', saveOnly:'Saves the pack to Documents\\ModMaker\\packs. Install to game also puts it in your FiveM mods folder.'
};
const LIM={turn:[0,359],glow:[25,200]};
const DEFAULTS={daylight:true,turn:0,glow:100,size:'standard',detail:'standard',name:'my-dome'};
function clamp(v,lo,hi,d){ v=+v; return isFinite(v)?Math.min(hi,Math.max(lo,v)):d; }
function slug(v){ return String(v||'my-dome').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,32)||'my-dome'; }
function fresh(){ return {daylight:DEFAULTS.daylight,turn:DEFAULTS.turn,glow:DEFAULTS.glow,size:DEFAULTS.size,detail:DEFAULTS.detail,name:DEFAULTS.name,pic:null,err:'',busy:false,note:'',noteFile:'',done:null}; }
/* 1.8.7 Sky detail: '8k' only when that is what was picked. Anything else (a design saved before 1.8.7, an old "sharp")
   is Standard. */
function detailOf(v){ return String(v==null?'':v).trim().toLowerCase()==='8k'?'8k':'standard'; }
function detailHTML(cur,busy){ cur=detailOf(cur);
  return `<div class="sdome-detail"><p class="hat-lab" id="sky-dome-detail-lab">${T.detail}</p>
    <div class="seg" role="radiogroup" aria-label="${T.detail}" id="sky-dome-detail">${T.details.map(d=>`<button type="button" data-sdome-detail="${d[0]}" class="${cur===d[0]?'on':''}" aria-pressed="${cur===d[0]}"${busy?' disabled':''}>${d[1]}</button>`).join('')}</div>
    <p class="sub" id="sky-dome-detail-sub">${T.detailSub}</p></div>`; }
/* 1.8.4 a picked picture that is a 360 panorama (2:1 / 4:1 / wider: the base) or not (a picture for the canvas) */
const PANO_RATIO=1.9;
function isPanorama(r){ const f=r&&r.resized&&Array.isArray(r.resized.from)?r.resized.from:null;   // the picture's own size (the host fits it to 2:1 / 4:1)
  const w=+(f?f[0]:r&&r.width)||0, h=+(f?f[1]:r&&r.height)||0; return !(w>0&&h>0)||w/h>=PANO_RATIO; }
/* 1.8.4 the Sky colours as the card shows them: {top, middle, bottom} or null */
function cleanGradient(g){ if(!g||typeof g!=='object') return null; const hx=v=>{ const m=/^#?([0-9a-f]{6})$/i.exec(String(v==null?'':v).trim()); return m?'#'+m[1].toUpperCase():''; };
  const top=hx(g.top), middle=hx(g.middle), bottom=hx(g.bottom); if(!top&&!middle&&!bottom) return null;
  return Object.assign({top:top||middle||bottom,bottom:bottom||middle||top},middle?{middle:middle}:{}); }   // no Middle (an old 2-colour sky): the host and the page work it out
/* the page's state -> exportSkyDome options. daylight is always true (no switch); size is always standard (the host picks
   the texture size); detail is sent only when it is 8K (Beta), so a Standard sky's options are the options of before. */
function optionsOf(st){ st=st||fresh();
  const out={png:st.pic&&st.pic.path||'',name:slug(st.name),
    dome:{turn:Math.round(clamp(st.turn,LIM.turn[0],LIM.turn[1],0)),glow:clamp(st.glow,LIM.glow[0],LIM.glow[1],100)/100,
      size:'standard',daylight:true}};   // 1.8.2: the host installs the saved pack into FiveM mods (autoInstall defaults on)
  if(detailOf(st.detail)==='8k') out.dome.detail='8k';                      // 1.8.7 Sky detail 8K (Beta) (Standard: unchanged)
  if(Array.isArray(st.layers)&&st.layers.length) out.dome.layers=st.layers; // 1.8.1 Graphics Pack (none: unchanged)
  if(Array.isArray(st.backdrop)&&st.backdrop.length) out.dome.backdrop=st.backdrop; // 1.8.1 fix: the 360 view's sky colours behind the dome
  const g=cleanGradient(st.gradient); if(g){ out.dome.gradient=g;   // 1.8.4 the Sky colours (sky_dome.clean)
    if(!out.png&&!out.dome.layers) out.dome.coloursOnly=true; }                           // the colours alone are the sky
  return out; }
/* 1.8.1 fix (FiveM capture f28_3): the sky the 360 view draws behind the dome (scene-themes.js designBackdrop), so the
   see-through parts of the dome show the same colours in game. [] when the page has no 360 view (the pack of before). */
/* 1.8.4: the Sky colours ARE the backdrop: Horizon, Middle and Top, exactly the card's bar (the 1.8.3 ramp
   was the 360 view's own look, so a Neon or custom pair never reached the pack). Without the selector: as before. */
/* 1.8.8: every preview draws backdrop(), the colours as they sit in a sky that looks far away (sky-distance.js shiftRamp). The pack is sent
   them as picked (rawBackdrop) and the host moves them the same way (sky_dome.texture). */
function backdrop(){ const X=root.MMSkyDistance, r=rawBackdrop(); return X&&X.on()?X.shiftRamp(r):r; }
function rawBackdrop(){ const g=gradientNow(), SG=root.MMSkyGradient; if(g&&SG&&SG.backdrop) return SG.backdrop(g); return lookBackdrop(); }
function lookBackdrop(){ const ST=root.MMSceneThemes; try{ const r=ST&&ST.designBackdrop?ST.designBackdrop():null; return Array.isArray(r)?r:[]; }catch(e){ return []; } }
function daylightLine(){ return T.dayOn; }
function facts(pic){ if(!pic) return ''; const lay=pic.layout==='sky'?T.sky:pic.layout==='sphere'?T.sphere:'';
  return [pic.width&&pic.height?pic.width+' x '+pic.height:'',lay].filter(Boolean).join(' · '); }
/* 1.8.2 the line under Save pack for an exportSkyDome answer that saved a pack (r.ok); 1.8.3: an install says where and
   to restart FiveM */
function saveNote(r){ r=r||{}; const path=String(r.path||'the pack');
  if(r.installed===true) return T.installedTo+T.restart;
  if(r.installCode==='fivem_running') return 'Saved to '+path+' \u2014 '+T.closeFivem;
  if(r.installCode) return 'Saved to '+path+' \u2014 '+String(r.installMessage||'it could not be installed into FiveM mods.');
  return T.saved+path+T.dropIt; }   // an older host (no install): as before
/* 1.8.7 the smaller line under an install: the pack's file name, never its folder. '' when nothing was installed. */
function fileName(p){ return String(p||'').split(/[\\/]/).pop(); }
function saveFile(r){ r=r||{}; if(r.installed!==true) return ''; const n=fileName(r.installedPath||r.path); return n?T.fileLine+n+T.fileWhere:''; }
/* 1.8.3: the exportSkyDome options of a Save pack (install false) or an Install to game (install true) */
function exportOptions(st,install){ const o=optionsOf(st); o.autoInstall=!!install; return o; }
/* 1.8.4 can the card save: a picture, a layer, or the Sky colours alone */
function canSave(st,hasLayers,hasColours){ st=st||{}; return !!(st.pic&&st.pic.ok!==false&&st.pic.path)||!!hasLayers||!!hasColours; }
const pure={T,LIM,DEFAULTS,PANO_RATIO,clamp,slug,fresh,detailOf,detailHTML,optionsOf,exportOptions,daylightLine,facts,saveNote,saveFile,isPanorama,cleanGradient,canSave};
if(typeof module!=='undefined'&&module.exports){ module.exports=pure; return; }

/* ------------------------------------------------------------------------------------------------ page */
const doc=root.document; if(!doc) return;
const D=fresh();
let live=false, host=null;
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function bridge(){ return root.MM&&root.MM.bridge||null; }
async function call(n,a){ const b=bridge(); if(!b||typeof b[n]!=='function') return null;
  try{ const r=arguments.length<2?await b[n]():await b[n](a); return r==null?{ok:true}:r; }catch(e){ return {ok:false,message:e&&e.message}; } }
function badge(){ const B=root.MMBeta; return B&&B.badgeHtml?B.badgeHtml():'<span class="mm-beta">Beta</span>'; }
function rangeHTML(key,label,value,min,max,step,out){
  return `<label class="range"><span>${esc(label)}</span><b>${esc(out)}</b><input type="range" data-sdome-range="${key}" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${esc(label)}"></label>`; }
const long=()=>!!(root.MMUiPreview&&root.MMUiPreview.on());      // UI preview: the long lines are one tap away
function sectionHTML(){
  const p=D.pic, ready=!!(p&&p.ok!==false&&p.path), can=canSave(D,packHas(),coloursOn()), off=D.busy||!can?' disabled':'';
  return `<section class="lcard" id="sky-dome" aria-label="${T.title}">
    <div class="hd2"><b>${T.title} ${badge()}</b></div>
    ${long()?root.MMUiPreview.help('sky-dome',[T.blurb,root.MMSkyPack?T.addPngSub:'',ready?'':T.spec,daylightLine(),T.other].filter(Boolean).map(x=>`<p class="sub">${esc(x)}</p>`).join('')):`<p class="sub">${esc(T.blurb)}</p>`}
    ${coloursHTML()}
    ${root.MMSkyPack?`<div class="png-row sdome-add"><button type="button" class="btn sm primary" id="sky-dome-addpng"${D.busy?' disabled':''}>${T.addPng}</button>${long()?'':`<span class="sub">${esc(T.addPngSub)}</span>`}</div>`:''}
    <p class="hat-lab" id="sky-dome-base-lab">${T.baseLabel}</p>
    <div class="png-row" id="sky-dome-base"><button type="button" class="btn sm" id="sky-dome-choose"${D.busy?' disabled':''}>${ready?T.change:T.choose}</button><span class="name" id="sky-dome-file">${esc(p&&p.name||T.none)}</span>${ready?`<button type="button" class="btn sm sdome-remove" id="sky-dome-remove" title="${T.removeBaseLabel}" aria-label="${T.removeBaseLabel}"${D.busy?' disabled':''}>✕ ${T.removeBase}</button>`:''}</div>
    ${ready&&p.url?`<img class="sdome-thumb" id="sky-dome-thumb" alt="Your sky picture, sky half" src="${esc(p.url)}">`:''}
    ${ready?`<p class="sub" id="sky-dome-facts">${esc(facts(p))}</p>`:long()?'':`<p class="sub" id="sky-dome-spec">${esc(T.spec)}</p>`}
    ${D.err?`<div class="sdome-err" role="alert"><div class="sdome-err-t"><p class="sub warn" id="sky-dome-err">${esc(D.err)}</p>${D.errDetail?`<p class="sub" id="sky-dome-err-detail">${T.realErr} ${esc(D.errDetail)}</p>`:''}</div><button type="button" class="link" id="sky-dome-copy">${T.copy}</button></div>`:''}
    ${ready&&(p.advice||[]).length?`<div id="sky-dome-advice" role="status">${p.advice.map(a=>`<p class="sub warn">${esc(a)}</p>`).join('')}</div>`:''}
    ${root.MMSkyPack?'<div id="sky-pack-slot"></div>':''}
    ${long()?'':`<p class="sub" id="sky-dome-daylight-sub">${esc(daylightLine())}</p>`}
    ${rangeHTML('turn',T.turn,D.turn,LIM.turn[0],LIM.turn[1],1,D.turn+'°')}
    ${rangeHTML('glow',T.glow,D.glow,LIM.glow[0],LIM.glow[1],5,D.glow+'%')}
    ${detailHTML(D.detail,D.busy)}
    <div class="export sdome-x"><label>${T.name} <input type="text" id="sky-dome-name" value="${esc(D.name)}" maxlength="32" spellcheck="false" aria-label="${T.name}"></label>
      <p class="note">You get <code id="sky-dome-pack">zz_modmaker_sky_${esc(slug(D.name))}.rpf</code></p>
      ${long()?'':`<p class="sub">${esc(T.other)}</p>`}</div>
    <div class="export sdome-x sdome-bar">
      <div class="btns"><button type="button" class="btn" id="sky-dome-save"${off}>${T.save}</button><button type="button" class="btn primary" id="sky-dome-install"${off}>${T.install}</button></div>
      <p class="note${D.busy?' busy':D.done?' ok':''}" id="sky-dome-note" role="status" aria-live="polite">${esc(D.busy?(D.mode==='install'?T.installing:T.saving):D.note||idleNote(ready))}</p>
      ${!D.busy&&D.noteFile?`<p class="note sdome-file" id="sky-dome-notefile">${esc(D.noteFile)}</p>`:''}
      ${D.wait?`<p class="note busy" id="sky-dome-wait">${esc(T.waiting)} <button type="button" class="link" id="sky-dome-stopwait">${T.stopWait}</button></p>`:''}
      ${D.done&&(D.done.notes||[]).length?`<div id="sky-dome-notes">${D.done.notes.map(n=>`<p class="sub">${esc(n)}</p>`).join('')}</div>`:''}
    </div>
  </section>`; }
function mount(rootEl){ host=rootEl||host; if(!host) return; const old=host.querySelector('#sky-dome');
  if(!live){ if(old) old.remove(); return; }
  const wrap=doc.createElement('div'); wrap.innerHTML=sectionHTML(); const el=wrap.firstElementChild;
  if(old) old.replaceWith(el); else host.appendChild(el); wire(el);
  if(root.MMSkyPack) root.MMSkyPack.mount(el.querySelector('#sky-pack-slot'),{base:D.pic&&D.pic.url||'',turn:D.turn,glow:D.glow}); }
/* 1.8.4 Sky colours: the selector is sky-gradient.js's, the gradient is sky-beta.js's (one truth for every preview and pack) */
function coloursOn(){ const G=root.MMSkyGradient, B=root.MMSkyBeta; return !!(G&&G.html&&B&&B.gradient); }
function gradientNow(){ const B=root.MMSkyBeta; try{ return B&&B.gradient?cleanGradient(B.gradient()):null; }catch(e){ return null; } }
function coloursHTML(){ if(!coloursOn()) return ''; return `<div class="sdome-colours" id="sky-dome-colours">${root.MMSkyBeta.coloursHTML?root.MMSkyBeta.coloursHTML():root.MMSkyGradient.html(root.MMSkyBeta.gradient())}</div>`; }
function idleNote(ready){ const can=canSave(D,packHas(),coloursOn()); if(!can) return T.needPic; return !ready&&!packHas()?T.coloursOnly:T.pack; }
/* 1.8.1 Graphics Pack */
function packHas(){ const P=root.MMSkyPack; return !!(P&&P.hasLayers&&P.hasLayers()); }
function packLayers(){ const P=root.MMSkyPack; return P&&P.hasLayers&&P.hasLayers()?P.layers():[]; }
function layersChanged(){ const ready=!!(D.pic&&D.pic.path), can=canSave(D,packHas(),coloursOn());
  ['#sky-dome-save','#sky-dome-install'].forEach(q=>{ const el=host&&host.querySelector(q); if(el) el.disabled=D.busy||!can; }); const n=host&&host.querySelector('#sky-dome-note'); if(n&&!D.busy&&!D.note) n.textContent=idleNote(ready); }
function restore(dome,base){ dome=dome||{}; if(isFinite(+dome.turn)) D.turn=Math.round(clamp(dome.turn,LIM.turn[0],LIM.turn[1],0));
  if(isFinite(+dome.glow)) D.glow=Math.round(clamp(+dome.glow*100,LIM.glow[0],LIM.glow[1],100)); if(dome.name) D.name=String(dome.name).slice(0,32);
  D.detail=detailOf(dome.detail);   // 1.8.7 Sky detail: a design saved before it (no choice) opens as Standard
  if(base&&base.ok!==false&&base.path&&!D.pic) D.pic={ok:true,path:base.path,name:base.name||'sky.png',url:base.url||'',width:base.width,height:base.height,layout:base.layout,alpha:!!base.alpha,
    advice:Array.isArray(base.advice)?base.advice.map(String).slice(0,5):[]};
  rerender(); }
function rerender(){ if(!host||!host.isConnected) host=doc.getElementById('sky-beta'); if(host) mount(host); }
function fail(msg,detail){ D.err=String(msg||T.readFail); D.errDetail=String(detail||'').slice(0,400); rerender(); }
async function choose(){
  const r=await call('pickSkyFile','dome');
  if(!r||r.cancelled) return;
  await packReady();
  D.done=null; D.note=''; D.noteFile='';
  // 1.8.4: not a 360 panorama (or refused as one, e.g. a logo whose top half is see-through): it goes on the canvas as a
  // layer (drag, resize, remove), not stretched round the whole sky
  const P=root.MMSkyPack; if(r.path&&(r.ok===false||!isPanorama(r))&&P&&P.addResults){ const lr=await call('skyLayerFromPath',r.path);
    if(lr&&lr.ok!==false&&lr.path){ const got=await P.addResults([lr]); if(got&&got.added){ D.err=''; D.note=T.asLayer; rerender(); return; } } }
  if(r.ok===false){ D.pic=null; fail(r.message||T.readFail); return; }
  D.err='';
  D.pic={ok:true,path:r.path||'',name:r.name||'sky.png',url:r.url||'',width:r.width,height:r.height,layout:r.layout,alpha:!!r.alpha,
    advice:Array.isArray(r.advice)?r.advice.map(String).slice(0,5):[]};
  rerender(); keepProject(); }
/* 1.8.4 Remove the 360 panorama background: gone from the card, the previews and the next pack */
function removeBase(){ if(D.busy) return false; const had=!!D.pic; D.pic=null; D.err=''; D.done=null; D.note=''; D.noteFile=''; rerender(); keepProject(); return had; }
function keepProject(){ const P=root.MMSkyPack; if(P&&P.queueSave) P.queueSave(); }
async function addPng(){ const P=root.MMSkyPack; if(D.busy||!P||!P._addPicture) return; await P._addPicture(); }
function setDaylight(){ D.daylight=true; rerender(); } // t3 sky item 8: always on; kept so old callers do nothing harmful
const packReady=()=>{ const P=root.MMSkyPack; return P&&P.ready?P.ready():null; };   // the kept sky is read (sky-pack.js)
async function save(install){ const PR=window.MMPress; if(PR) PR.begin('sky');
  await packReady();
  if(D.busy||!canSave(D,packHas(),coloursOn())) return PR&&PR.end(D.busy?'busy':'nothing_to_change');
  stopWait(); D.busy=true; D.mode=install?'install':'save'; D.done=null; D.note=''; D.noteFile=''; D.err=''; rerender();
  D.layers=packLayers();   // 1.8.1 Graphics Pack: [] = no layers, the options of before
  D.backdrop=rawBackdrop();   // 1.8.1 fix: the 360 view's sky colours (see backdrop())
  D.gradient=gradientNow();   // 1.8.4 the Sky colours (alone: a sky of the three colours)
  const r=await call('exportSkyDome',exportOptions(D,install===true));   // 1.8.3: Save pack saves only; Install to game installs too
  D.busy=false;
  if(!r){ if(PR) PR.end('unavailable'); D.note=T.notAvail; rerender(); return; }
  if(r.ok===false){ D.note=T.again; fail(r.message||r.error||T.failed,r.detail); if(window.MMFail) MMFail.preflight(r,'sky',()=>save(install)); return; }   // TI-228: not the idle line, which says to close FiveM
  D.done={path:r.path||'',notes:Array.isArray(r.notes)?r.notes.map(String).slice(0,6):[]};
  if(install===true&&r.installCode==='fivem_running'){ D.note='Saved to '+String(r.path||'the pack')+'. '+T.running; startWait(String(r.path||'')); rerender(); return; }
  D.note=saveNote(r); D.noteFile=saveFile(r); rerender(); if(install===true) stopped191(String(r.path||''),r); }
/* 1.9.1: the sky was saved but not installed: why, with Retry and Pick FiveM folder (app-191.js). The install alone runs again. */
function stopped191(path,r){ const X=root.MM191; if(!X||!X.on('firstFive')||!path||r.installed===true) return;
  D.note=T.saved+path; rerender(); const n=host&&host.querySelector('#sky-dome-note');
  X.installFix(n,{code:r.installCode||r.code||'install_failed'},async()=>{ D.busy=true; D.mode='install'; rerender(); const done=await call('installSkyDomePack',{path})||{}; D.busy=false;
    if(done.installed===true){ D.note=saveNote(done); D.noteFile=saveFile(Object.assign({path},done)); rerender(); } else stopped191(path,done); }); }
/* 1.8.3: FiveM was running: look every 4 s (never touching FiveM); once it is closed, install the saved pack */
function stopWait(){ if(D.wait&&D.wait.timer) clearTimeout(D.wait.timer); const had=!!D.wait; D.wait=null; return had; }
function startWait(path){ stopWait(); if(!path) return; D.wait={path,timer:0,tries:0};
  const tick=async()=>{ const w=D.wait; if(!w) return; w.tries++;
    const r=await call('skyFivemRunning'); if(D.wait!==w) return;
    if(r&&r.ok!==false&&r.running===false){ D.wait=null; D.busy=true; D.mode='install'; rerender();
      const done=await call('installSkyDomePack',{path:w.path}); D.busy=false;
      if(done&&done.installed===true){ D.note=saveNote(done); D.noteFile=saveFile(Object.assign({path:w.path},done)); }
      else D.note=saveNote({path:w.path,installCode:done&&(done.installCode||done.code)||'install_failed',installMessage:done&&(done.installMessage||done.message)});   // FiveM is named only when it is running
      rerender(); return; }
    if(w.tries>=450){ D.wait=null; rerender(); return; }   // 30 minutes: stop looking (Install to game starts again)
    w.timer=setTimeout(tick,4000); };
  D.wait.timer=setTimeout(tick,4000); }
function copyErr(){ const t=D.err+(D.errDetail?'\n'+T.realErr+' '+D.errDetail:''), b=bridge(); try{ if(b&&b.copyText){ b.copyText(t); return; } }catch(e){} try{ root.navigator.clipboard.writeText(t); }catch(e){} }
function wire(el){
  el.addEventListener('click',e=>{ const t=e.target;
    if(t.id==='sky-dome-choose'){ e.stopPropagation(); choose(); return; }
    if(t.closest&&t.closest('#sky-dome-remove')){ e.stopPropagation(); removeBase(); return; }   // 1.8.4
    if(t.id==='sky-dome-addpng'){ e.stopPropagation(); addPng(); return; }                        // 1.8.4
    if(t.id==='sky-dome-save'){ e.stopPropagation(); save(false); return; }
    if(t.id==='sky-dome-install'){ e.stopPropagation(); save(true); return; }
    if(t.id==='sky-dome-stopwait'){ e.stopPropagation(); stopWait(); D.note=''; D.noteFile=''; rerender(); return; }
    if(t.id==='sky-dome-copy'){ e.stopPropagation(); copyErr(); return; }
    const dt=t.closest&&t.closest('[data-sdome-detail]');                                         // 1.8.7 Sky detail
    if(dt){ e.stopPropagation(); if(D.busy) return; D.detail=detailOf(dt.dataset.sdomeDetail);
      el.querySelectorAll('[data-sdome-detail]').forEach(b=>{ const on=b.dataset.sdomeDetail===D.detail; b.classList.toggle('on',on); b.setAttribute('aria-pressed',on?'true':'false'); });
      keepProject(); } });
  el.addEventListener('input',e=>{ const t=e.target;
    if(t.id==='sky-dome-name'){ e.stopPropagation(); D.name=t.value; const f=el.querySelector('#sky-dome-pack'); if(f) f.textContent='zz_modmaker_sky_'+slug(t.value)+'.rpf'; return; }
    const r=t.closest('[data-sdome-range]'); if(!r) return; e.stopPropagation();
    const k=r.dataset.sdomeRange; D[k]=Math.round(clamp(r.value,LIM[k][0],LIM[k][1],DEFAULTS[k]));
    const b=r.parentElement.querySelector('b'); if(b) b.textContent=D[k]+(k==='turn'?'°':'%');
    if(k==='turn'&&root.MMSkyPack) root.MMSkyPack.setTurn(D[k]);
    if(k==='glow'&&root.MMSkyPack&&root.MMSkyPack.setGlow) root.MMSkyPack.setGlow(D[k]); });   // the live 360 / flat preview follows Brightness
  el.addEventListener('change',e=>{ if(e.target.closest('#sky-dome')) e.stopPropagation(); }); }
async function boot(){
  const q=new URLSearchParams(root.location&&root.location.search||'');
  if(q.get('skydome')==='1') live=true;
  else if(q.get('skydome')==='0') live=false;
  else{ const f=await call('getFeatureStates'); live=!!(f&&f['sky.dome']==='live'); }
  const r=doc.getElementById('sky-beta'), B=root.MMSkyBeta;
  if(r&&!r.hidden){ if(live&&B&&B.repaint) B.repaint(); else mount(r); } }   // 1.8.3: the tab redraws as the one sky builder
root.MMSkyDome=Object.assign({},pure,{mount:mount,backdrop:backdrop,removeBase:removeBase,_addPng:addPng,_html:sectionHTML,isLive:()=>live,state:()=>({daylight:D.daylight,turn:D.turn,glow:D.glow,size:D.size,detail:D.detail,name:D.name,
  pic:D.pic?{name:D.pic.name,path:D.pic.path}:null,err:D.err,busy:D.busy,note:D.note,waiting:!!D.wait}),options:()=>optionsOf(Object.assign({},D,{layers:packLayers(),backdrop:rawBackdrop(),gradient:gradientNow()})),setDaylight:setDaylight,_choose:choose,_save:save,_install:()=>save(true),_stopWait:stopWait,
  layersChanged:layersChanged,restore:restore});
if(root.MM&&root.MM.hook) root.MM.hook('init',()=>{ boot(); });
})(typeof window!=='undefined'?window:globalThis);
