/* ModMaker Pro UI kit 1.26.0: the Sky tab = QUICK SKY (option B, Jay 5:43 PM PT "i think more like b"). Mockups: mockups/sky/quick/ Q1-Q4.
   4 steps, one open at a time: 1 Your PNG -> 2 Colour -> 3 Logo grid -> 4 Export. Every choice moves you on; Next/Skip/Back are always there.
   Calls = the SkyBridge names (INTEGRATE-SKY.md §3); every range comes from getSkyLimits().
   Left out on purpose ("Later", notes.md): sun, clouds, fog, lightning, star brightness, dome clouds, night background, "More sky settings".
   KIT PROPOSALS for the host: setSky('textures.hue' | 'textures.hueStrength'), presets big_moon + galaxy, pickSkyFile(slot). See HANDOFF-CODING.md 1.26.0. */
'use strict';
(function(){
const MM=window.MM; if(!MM) return;
const $=id=>document.getElementById(id), esc=MM.esc;
const LOOKS=[['streamproofed_dusk','StreamProofed Dusk','spdusk',22,'dft'],['big_moon','Big Moon','bigmoon',22,'nw'],['galaxy','Galaxy','galaxy',22],
  ['deep_space_night','Deep Space','deepspace',22],['golden_sunset','Sunset','golden',18],['neon_city','Neon Night','neon',22],
  ['black_sky_galaxies','Galaxy night','img:assets/sky-galaxy-night-thumb-256.png',22]]; // host preset id is black_sky_galaxies (not galaxy_night). Thumb is procedural original art. Soon unless that preset is listed AND sky.black-galaxy is live
const SIMPLE=[['clear_blue','Clear Blue'],['sunset','Sunset'],['night_stars','Night Stars'],['overcast','Overcast'],['custom','Custom']];
const SIMPLE_LOOK={
  clear_blue:{day:{primary:'#3D7FD9',secondary:'#BFE3FF',blend:0.6},night:null,stars:50,clouds:'light'},
  sunset:{day:{primary:'#2B3A67',secondary:'#FF7A3D',blend:0.8},night:null,stars:50,clouds:'normal'},
  night_stars:{day:null,night:{primary:'#04060E',secondary:'#18203A',blend:0.4},stars:100,clouds:'none'},
  overcast:{day:{primary:'#858B94',secondary:'#B4B8BE',blend:0.3},night:null,stars:0,clouds:'heavy'},
  custom:null};
const SKY_HELP='Cloud Tag puts your PNG in the sky around the horizon in its own colours, 4 or 8 times around. Servers in pure mode block mods-folder packs.';
const RKEY={streamproofed_dusk:'spdusk',big_moon:'bigmoon',galaxy:'galaxy',deep_space_night:'deepspace',golden_sunset:'golden',neon_city:'neon'};
const SW=[['#8A5CFF','Violet'],['#FF21D4','Pink'],['#20D0FF','Cyan'],['#B7FF32','Lime'],['#FF8A3D','Orange'],['#FFD84D','Gold'],['#FF4D6A','Red'],['#FFFFFF','White']];
const STEPS=[['png','Your PNG','PNG','Pick a ready look, or upload your own PNG','up'],['colour','Colour','Colour','A hue over your PNG','pip'],
  ['logo','Logo grid','Logo grid','Your logo or name, tiled in the night sky','looks'],['export','Export','Export','Save or install your sky pack','down2']];
const LG_UP=['tilesAcross','opacity'], LG_MORE=['tileSize','spacing','rotation','stagger','tint']; // texturePx + mode stay host defaults in Quick sky (1024, logos_only)
const OKEY='mm.sky.open', MKEY='mm.app';
const I={up:'<path d="M12 16V4M6 10l6-6 6 6M4 20h16"/>',pip:'<path d="m14 4 6 6M17 3l4 4-9 9H8v-4z"/><path d="M8 16 3 21"/>',looks:'<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/>',
 down2:'<path d="M12 4v12M6 10l6 6 6-6M4 20h16"/>',check:'<path d="M5 12.5 10 17 19 7"/>',chev:'<path d="m9 6 6 6-6 6"/>',moon:'<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',fx:'<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/>',
 sky:'<path d="M3 16a9 9 0 0 1 18 0"/><path d="M2 19h20"/><circle cx="12" cy="16" r="2.5"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.2"/>',play:'<path d="M7 5v14l12-7z" fill="currentColor"/>',
 pause:'<path d="M8 5v14M16 5v14"/>',folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',wand:'<path d="M4 20 16 8M14 4v3M18 6h3M19 10v2M10 4H8"/>',
 shield:'<path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',down:'<path d="m6 9 6 6 6-6"/>',undo:'<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'};
const ic=(n,s=16,w=2)=>`<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;
const CODE_MSG={sky_not_imported:"Couldn't find your game folder. Pick it in setup first.",gta_not_found:"Couldn't find your game folder. Pick it in setup first.",over_2048:'That PNG is bigger than 2048 px.',not_png:'Use a PNG or JPEG file.',bad_png:"That image couldn't be read. Try saving it again as PNG.",
  logo_empty:'That logo is fully transparent. Pick a PNG with something on it.',bad_base:"Couldn't read your star image. Upload it again.",stock_stars_missing:"Your game's stars weren't in the game folder.",
  ytd_missing:"Your sky textures weren't in the game folder.",engine_missing:"This ModMaker build can't make sky packs yet (update needed).",
  export_failed:"Couldn't save the pack. Try another folder.",pack_selftest_failed:"The pack didn't pass its self-check. Nothing was installed.",
  fivem_running:"Close FiveM first. ModMaker can't swap files while FiveM or GTA V is running.",
  process_check_failed:"ModMaker couldn't check whether FiveM is running, so nothing was changed. Close FiveM if it's open, then try again.",fivem_not_found:"Couldn't find FiveM. Pick its folder.",
  backup_failed:"Couldn't back up your current sky pack. Nothing was changed.",no_write_access:"ModMaker Pro can't write to that folder. Pick another one.",disk_full:'Not enough space on that drive.',
  nothing_to_undo:'Nothing to undo.',unknown_preset:"That look isn't available yet.",sky_codewalker_needed:'Preview tools missing. Reinstall ModMaker Pro.'};
const TOOLS_RE=/code\s*walker|dexyfex|^cw_/i;
const friendly=r=>{ const c=r&&r.code; if(c&&CODE_MSG[c]) return CODE_MSG[c]; const m=String((r&&(r.message||r.error))||'That did not work.'); return TOOLS_RE.test(m)||TOOLS_RE.test(String(c||''))?'Preview tools missing. Reinstall ModMaker Pro.':m; };
const Q={on:false,loaded:false,open:0,reached:0,look:'streamproofed_dusk',lookPicked:false,presets:[],lim:{},imported:true,caps:{sky:true,skyTextures:true},
  tex:{stars:null,moon:null},logo:null,lg:{},hue:'#FFFFFF',hs:0.6,overSent:false,more:false,hour:22,play:null,quick:[],samples:[],
  simple:null,half:'day',
  x:{mode:'install',state:null,busy:null,pct:0,pmsg:'',done:null,err:null,folder:null},msg:{},name:'my-sky',ss:{on:true,ok:true},pending:null};
window.MMSky=Q; // QA reads this
const B=()=>MM.bridge;
async function call(n,...a){ const b=B(); if(!b||typeof b[n]!=='function') return {ok:false,code:'not_available',message:'Sky is not available in this build.'};
  try{ const r=await b[n](...a); return r==null?{ok:true}:r; }catch(e){ return Object.assign({ok:false,code:e&&e.code||null,message:e&&e.message},e&&e.data||{}); } }
const imgs=new Map(); function img(src){ if(!src) return null; let i=imgs.get(src); if(!i){ i=new Image(); i.onload=()=>drawAll(); i.src=src; imgs.set(src,i); } return i.complete&&i.naturalWidth?i:null; }
const lim=k=>Q.lim[k]||null;
const pct=v=>Math.round(v*100)+'%';
function fmtV(k,v){ const L=lim(k)||{}; if(k==='logo_grid.opacity'||k==='textures.hueStrength'||k==='logo_grid.tileSize') return pct(v); if(k==='logo_grid.rotation') return Math.round(v)+'°'; if(k==='logo_grid.spacing') return (+v).toFixed(2)+'×'; return L.kind==='int'?String(Math.round(v)):String(v); }
function rangeText(k){ const L=lim(k); if(!L||L.min==null) return ''; return k==='logo_grid.opacity'||k==='textures.hueStrength'||k==='logo_grid.tileSize'?`${pct(L.min)}–${pct(L.max)}`:k==='logo_grid.rotation'?`${L.min}°–${L.max}°`:`${L.min}–${L.max}`; }
const remember=()=>{ try{ sessionStorage.setItem(OKEY,String(Q.open)); }catch(e){} };

/* ---------- header switch + Sky screen shell ---------- */
function shell(){
  const hd=document.querySelector('.hd'), by=hd&&hd.querySelector('.by'); if(!hd||$('mode-sw')) return;
  by.insertAdjacentHTML('afterend',`<span class="modesw" id="mode-sw" role="tablist" aria-label="Mode"><button role="tab" id="mode-fx" aria-selected="true" class="on">${ic('fx',15)}Effects</button><button role="tab" id="mode-sky" aria-selected="false">${ic('sky',15)}Sky<span class="new">New</span></button></span>
    <span class="proj sky-proj sky-only" id="sky-proj">${ic('sky',15)}<b id="sky-proj-name">my-sky</b><span class="ex">Example</span></span>`);
  const sp=hd.querySelector('.sp'); if(sp) sp.insertAdjacentHTML('afterend',`<button class="ib outline sky-only" id="btn-sky-looks">${ic('looks')}Sky looks</button>`);
  const main=document.querySelector('.main');
  main.insertAdjacentHTML('afterend',`<div class="main" id="sky-main" aria-label="Sky"><div class="card pv"><div class="stage" id="sky-stage"><canvas class="sky" id="sky-canvas" aria-label="Sky preview"></canvas>
      <div class="ov-tl"><span class="chip" id="sky-live"><span class="dot"></span><span id="sky-live-text">Live preview · night</span></span></div>
      <div class="ov-bl"><span class="exlabel" style="color:var(--text-2)">Approximate preview, check in game. EXAMPLE art.</span></div>
      <div class="lgtag" id="sky-tag">${ic('moon',13)}<span id="sky-tag-text">Look: StreamProofed Dusk · shows in the night sky</span></div></div>
    <div class="tq"><span class="qk" role="group" aria-label="Jump to" id="sky-quick"></span><span class="sp"></span></div>
    <div class="tod"><button class="rb play" id="sky-play" aria-label="Play day">${ic('play',16)}</button><span class="pl"><b>Play day</b>1 day = 20 s</span>
      <div class="tt" id="sky-tt" role="slider" tabindex="0" aria-label="Preview time" aria-valuemin="0" aria-valuemax="24"></div></div></div>
    <div class="card pn sky fl qsk" id="sky-panel"><div class="stp-prog"><div class="r1"><b>Quick sky</b><span class="of" id="sky-of">Step 1 of 4</span></div><div class="stp-bar" id="sky-bar"></div><div class="stp-lbl" id="sky-lbl"></div></div>
      <div class="scroll" id="sky-scroll"></div><div class="stp-nav" id="sky-nav"></div></div></div>`);
  $('mode-fx').addEventListener('click',()=>setMode('fx')); $('mode-sky').addEventListener('click',()=>setMode('sky'));
  $('btn-sky-looks').addEventListener('click',()=>{ goStep(0); setTimeout(()=>{ const r=document.querySelector('#sky-scroll .qlr'); if(r) r.scrollIntoView({block:'nearest'}); },0); });
  wire();
}
const skyFlag=()=>!(window.MM_FEATURES&&window.MM_FEATURES.sky===false);
function setMode(m){ if(m==='sky'&&(!Q.caps.sky||!skyFlag())) return; Q.on=m==='sky'; document.body.classList.toggle('app-sky',Q.on);
  if(Q.on&&window.MM){ MM.S.modType='sky'; document.body.dataset.mod='sky'; if(MM.renderModTabs) MM.renderModTabs(); }
  $('mode-fx').classList.toggle('on',!Q.on); $('mode-sky').classList.toggle('on',Q.on); $('mode-fx').setAttribute('aria-selected',String(!Q.on)); $('mode-sky').setAttribute('aria-selected',String(Q.on));
  try{ sessionStorage.setItem(MKEY,m); }catch(e){}
  if(Q.on){ if(!Q.loaded) load(); else render(); } else stopPlay(); }

/* ---------- load ---------- */
async function load(){ Q.loaded=true;
  const [eng,pres,lims]=await Promise.all([call('getSkyEngine'),call('listSkyPresets'),call('getSkyLimits')]);
  if(eng&&eng.ok!==false){ if(eng.sky===false) Q.caps.sky=false; if(eng.skyTextures===false) Q.caps.skyTextures=false; }
  Q.presets=Array.isArray(pres)?pres:(pres&&pres.presets)||[];
  Q.lim=(lims&&lims.limits)||{};
  Object.keys(Q.lim).filter(k=>k.startsWith('logo_grid.')).forEach(k=>{ Q.lg[k.slice(10)]=Q.lim[k].default; });
  if(lim('textures.hueStrength')) Q.hs=lim('textures.hueStrength').default; if(lim('textures.hue')&&lim('textures.hue').default) Q.hue=lim('textures.hue').default;
  await readState(); renderTimes(); render(); }
async function readState(){ const s=await call('getSkyState','',22);
  Q.imported=!(s&&s.ok===false&&s.code==='sky_not_imported');
  if(s&&s.ok!==false){ if(s.presetId) Q.look=s.presetId; if(s.serverSafe) Q.ss=s.serverSafe; if(s.canEditTextures===false) Q.caps.skyTextures=false;
    const t=s.textures||{}; ['stars','moon'].forEach(k=>{ if(t[k]&&t[k].custom&&!Q.tex[k]) Q.tex[k]={name:t[k].file||k+'.png',px:t[k].px,png:t[k].previewPng,warn:[]}; });
    const look=s.look; if(look&&(look.day||look.night||look.stars==='off'||(look.stars!=null&&+look.stars!==50)||(look.clouds&&look.clouds!=='normal'))) Q.simple=look;
    const g=t.logo_grid; if(g){ if(g.params) Object.assign(Q.lg,g.params); if(g.custom&&!Q.logo) Q.logo={name:g.file||'logo.png',px:g.px,png:g.png,warn:[]}; } }
  const ts=await call('getTimeSamples'); if(ts&&ts.ok!==false){ Q.samples=(ts.samples||[]).map(x=>x.hour); Q.quick=ts.quickTimes||[]; } }

/* ---------- step panel ---------- */
const done=i=>i<Q.reached||i<Q.open;
function summary(i){
  if(i===0) return Q.tex.stars?`${Q.tex.stars.name} → star texture ${Q.tex.stars.px} px${Q.tex.moon?' · moon PNG':''}`:'Look: '+lookName(Q.look)+(Q.tex.moon?' · moon PNG':'');
  if(i===1){ const none=/^#FFFFFF$/i.test(Q.hue)||Q.hs<=0; const n=(SW.find(s=>s[0].toUpperCase()===Q.hue.toUpperCase())||[0,Q.hue])[1]; return none?'No hue':`${n} hue · ${pct(Q.hs)}`; }
  if(i===2) return Q.logo?`Logo grid · ${Q.lg.tilesAcross} across · ${pct(Q.lg.opacity)}`:'No logo grid';
  return ''; }
const lookName=id=>{ const l=LOOKS.find(x=>x[0]===id); if(l) return l[1]; const p=Q.presets.find(x=>x.id===id); return p?p.name:id; };
const featOK=id=>id!=='black_sky_galaxies'||((window.MMEffects&&window.MMEffects.states()['sky.black-galaxy'])==='live'); // feature-state gate for the Black galaxy sky preset
const avail=id=>featOK(id)&&Q.presets.some(p=>p.id===id);
function render(){ if(!$('sky-scroll')) return; const o=Q.open, cur=o<0?-1:o;
  $('sky-of').textContent=cur<0?'All steps':`Step ${cur+1} of 4`;
  $('sky-bar').innerHTML=STEPS.map((s,i)=>`<span class="${i===cur?'cur':done(i)?'done':''}"></span>`).join('');
  $('sky-lbl').innerHTML=STEPS.map((s,i)=>`<button type="button" data-go="${i}" id="sky-lbl-${s[0]}" class="${i===cur?'cur':done(i)?'done':''}" aria-current="${i===cur?'step':'false'}">${s[2]}</button>`).join('');
  let h='';
  if(!Q.caps.sky) h+=`<div class="readsky"><b>Sky isn't available in this build</b><span>Update ModMaker Pro to make sky packs.</span></div>`;
  STEPS.forEach((s,i)=>{
    if(i===cur){ h+=`<div class="fopen q" id="sky-step-${s[0]}" data-step="${s[0]}"><div class="sth" role="button" tabindex="0" aria-expanded="true" data-toggle="${i}" title="Click to fold this step"><span class="ni">${ic(s[4],18)}</span><span class="ttl"><b>${i+1} · ${s[1]}</b><small>${s[3]}</small></span></div><div class="bd">${body(i)}</div></div>`; return; }
    if(done(i)) h+=`<div class="fdone" id="sky-row-${s[0]}" data-go="${i}" role="button" tabindex="0" aria-expanded="false"><span class="nb">${ic('check',13,3)}</span><span class="nm">${s[1]}</span><span class="sum">${esc(summary(i))}</span><button type="button" class="ed" data-go="${i}">Edit</button></div>`;
    else if(cur<0) h+=`<button type="button" class="frow" id="sky-row-${s[0]}" data-go="${i}" aria-expanded="false"><span class="nb">${i+1}</span><span class="nm">${s[1]}</span><span class="sum">${s[3]}</span><span class="ed">Open</span></button>`; });
  const later=cur<0?[]:STEPS.map((s,i)=>[s,i]).filter(([s,i])=>i>cur&&!done(i));
  if(later.length&&cur<2) h+=`<div class="fnext" id="sky-then"><span class="th2">Then</span>${later.map(([s,i])=>`<span>${i+1} ${s[1]}</span>`).join('')}</div>`;
  const sc=$('sky-scroll'), top=sc.scrollTop; sc.innerHTML=h; sc.scrollTop=top;
  renderNav(); afterRender(); drawAll(); }
function renderNav(){ const o=Q.open; let n;
  if(o<0) n=['','',`Open step 1 →`,'go0'];
  else if(o===0) n=Q.lookPicked&&!Q.tex.stars?['','Use my own PNG','Export this look →','export','up-stars']:['','Export this look','Next: Colour →','next','export'];
  else if(o===1) n=['Back','Skip','Next: Logo grid →','next','skip'];
  else if(o===2) n=['Back',Q.logo?'':'Skip logo grid','Next: Export →','next','skip-logo'];
  else n=['Back','',Q.x.mode==='install'?'Back up and install':'Save pack','go-export'];
  const busy=!!Q.x.busy||!Q.caps.sky;
  $('sky-nav').innerHTML=`${n[0]?`<button type="button" class="btn sm" id="sky-back">Back</button>`:''}<span class="sp"></span>${n[1]?`<button type="button" class="btn sm ghost" id="sky-ghost" data-act="${n[4]}">${n[1]}</button>`:''}<button type="button" class="btn primary next" id="sky-next" data-act="${n[3]}"${busy||(o===3&&xBlocked())?' disabled':''}>${o===3?ic('wand',16):''}${n[2]}</button>`; }
function body(i){ return [bPng,bColour,bLogo,bExport][i](); }
const vs=(k,label,val,dis,o={})=>{ const L=lim(k); if(!L) return ''; const p=(val-L.min)/(L.max-L.min)*100, kp=`calc(${p.toFixed(1)}% + ${((.5-p/100)*50).toFixed(1)}px)`, dp=L.default!=null?((L.default-L.min)/(L.max-L.min)*100):null;
  return `<div class="vs${dis?' dis':''}" data-key="${k}"><div class="lab"><span>${esc(label||L.label)}</span><span class="lr"><em>${[o.hint,rangeText(k)].filter(Boolean).join(' · ')}</em></span></div>
   <input type="range" id="${o.id}" data-key="${k}" min="${L.min}" max="${L.max}" step="${L.step}" value="${val}" aria-label="${esc(label||L.label)}" aria-valuetext="${fmtV(k,val)}"${dis?' disabled':''}>
   <div class="tr"><span class="f" style="width:${p}%"></span>${dp!=null?`<span class="tk" style="left:${dp}%"></span>`:''}<span class="k" style="left:${kp}">${fmtV(k,val)}</span></div></div>`; };
const tog=(id,on,dis,label)=>`<button type="button" class="tog${on?' on':''}" id="${id}" role="switch" aria-checked="${on}" aria-label="${esc(label)}"${dis?' disabled':''}></button>`;
const cue=t=>`<div class="cue">${ic('chev',13)}<span>${t}</span></div>`;
function bPng(){ const st=Q.tex.stars, mo=Q.tex.moon, noTex=!Q.caps.skyTextures;
  return `<div class="qlh">${ic('looks',13)}Start from a look<small>${LOOKS.length} looks · scroll →</small></div>
  <div class="qlr" role="listbox" aria-label="Sky looks" id="sky-looks">${LOOKS.map(l=>{ const a=avail(l[0]), sel=a&&l[0]===Q.look&&!st;
    return `<button type="button" class="qlk${sel?' sel':''}" id="sky-look-${l[0]}" data-look="${l[0]}" role="option" aria-selected="${sel}"${a?'':' disabled title="Coming soon"'}>${String(l[2]).startsWith('img:')?`<img class="qlk-img" src="${l[2].slice(4)}" srcset="${l[2].slice(4)} 256w, ${l[2].slice(4).replace('-256','')} 512w" sizes="84px" width="84" height="54" alt="">`:`<canvas data-mini="${l[2]}" data-h="${l[3]}" width="168" height="108"></canvas>`}<b>${l[1]}</b>${!a?'<span class="soon2">Soon</span>':l[4]==='dft'?'<span class="dft">Default</span>':l[4]==='nw'?'<span class="nw">New</span>':''}</button>`; }).join('')}</div>
  <div class="qor"><span>or</span></div>
  <div class="qup${st?' has':Q.lookPicked?'':' ready'}" id="sky-up-card"><span class="qth">${st?`<img src="${st.png}" alt="">`:'<canvas data-tex="1" width="108" height="108"></canvas>'}</span>
   <span class="lgt"><b>${st?esc(st.name):'Use my own PNG'}</b>${st?`<small class="${(st.warn||[]).length?'warn':''}">${st.px} px star texture${(st.warn||[]).includes('resized')?' · resized':''}${(st.warn||[]).includes('not_square')?' · not square, stretched':''}</small>`:'<small>Makes the star texture · stars on black</small>'}</span>
   ${st?`<span class="lgb"><button type="button" class="btn sm" id="sky-up-stars"${noTex?' disabled':''}>Replace</button><button type="button" class="lnk" id="sky-rm-stars">Remove</button></span>`:`<button type="button" class="btn sm${Q.lookPicked?'':' primary'}" id="sky-up-stars"${noTex?' disabled':''}>${ic('up',14)}Upload PNG</button>`}
   <span class="qmoon">${ic('moon',12)}Moon: ${mo?esc(mo.name):'built-in'}<button type="button" class="lnk" id="sky-up-moon"${noTex?' disabled':''}>${mo?'Replace':'Add moon PNG'}</button>${mo?'<button type="button" class="lnk" id="sky-rm-moon">Remove</button>':'<em>· optional</em>'}</span></div>
  <div class="smsg${Q.msg.pngBad?' bad':''}" id="sky-msg-png">${Q.msg.png||''}</div>
  ${noTex?`<div class="lghint">${ic('info',14)}<span><b>Looks only in this build.</b> Your own PNGs need an app update.</span></div>`:`<div class="lghint">${ic('info',14)}<span><b>Transparent parts become night sky.</b> PNG recommended (JPEG has no transparency) · 1024 px best · max 2048. Shows in the night sky. Fades at dawn and dusk.</span></div>`}
  ${simpleBlock()}
  ${cue(Q.lookPicked&&!st?'<b>Export this look</b>, or upload a PNG to keep going':'Uploading takes you to <b>Colour</b>')}`; }
function simpleBlock(){ const L=Q.simple||{day:null,night:null,stars:50,clouds:'normal'}, half=Q.half==='night'?'night':'day', h=L[half];
  const pri=(h&&h.primary)||'#808080', sec=(h&&h.secondary)||pri, blend=h?+h.blend:0.5, stars=L.stars==='off'?0:+L.stars, clouds=L.clouds||'normal';
  return `<div id="sky-simple"><div class="qlh">${ic('pip',13)}Sky colour<small>Your own weather files · not checked in game yet</small></div>
    <div class="presets" role="radiogroup" aria-label="Sky presets" id="sky-simple-presets">${SIMPLE.map(([id,name])=>`<button type="button" class="spreset${Q.look===id?' on':''}" data-simple="${id}" role="radio" aria-checked="${Q.look===id}">${name}</button>`).join('')}</div>
    <div class="seg" role="radiogroup" aria-label="Half of the day" id="sky-half"><button type="button" data-half="day" class="${half==='day'?'on':''}" aria-pressed="${half==='day'}">Day</button><button type="button" data-half="night" class="${half==='night'?'on':''}" aria-pressed="${half==='night'}">Night</button><span class="qn">The server owns the clock</span></div>
    <div class="cr pick"><label class="sw${h?'':' none'}" style="background:${pri}"><input type="color" id="sky-pri" value="${pri.toLowerCase()}" aria-label="${half==='day'?'Day':'Night'} sky colour"></label><span class="cl"><b>${half==='day'?'Day':'Night'} sky colour</b><small>${h?'Primary':'Game default'}</small></span><input class="hexin" id="sky-pri-hex" value="${h?pri:''}" placeholder="Game default" maxlength="7" aria-label="Sky colour hex" spellcheck="false">${h?'<button type="button" class="lnk" id="sky-half-default">Game default</button>':''}</div>
    <div class="cr"><label class="sw${h?'':' none'}" style="background:${sec}"><input type="color" id="sky-sec" value="${sec.toLowerCase()}" aria-label="Secondary colour"${h?'':' disabled'}></label><span class="cl"><b>Secondary</b><small>Horizon blend</small></span><input class="hexin" id="sky-sec-hex" value="${h?sec:''}" maxlength="7" aria-label="Secondary hex" spellcheck="false"${h?'':' disabled'}></div>
    <div class="vs${h?'':' dis'}"><div class="lab"><span>Blend</span><span class="lr"><em>${h?Math.round(blend*100)+'%':'Game default'}</em></span></div><input type="range" id="sky-blend" data-sky="blend" min="0" max="1" step="0.01" value="${blend}" aria-label="Colour blend"${h?'':' disabled'}></div>
    <div class="vs"><div class="lab"><span>Stars</span><span class="lr"><em id="sky-stars-em">${L.stars==='off'?'Off':stars+'%'}</em></span></div><input type="range" id="sky-stars" data-sky="stars" min="0" max="100" step="1" value="${stars}" aria-label="Stars"${L.stars==='off'?' disabled':''}><button type="button" class="lnk" id="sky-stars-off">${L.stars==='off'?'50%':'Off'}</button></div>
    <div class="seg" role="radiogroup" aria-label="Dome clouds" id="sky-clouds">${[['none','None'],['light','Light'],['normal','Normal'],['heavy','Heavy']].map(([id,name])=>`<button type="button" data-clouds="${id}" class="${clouds===id?'on':''}" aria-pressed="${clouds===id}">${name}</button>`).join('')}</div>
    <div class="lghint" id="sky-simple-help">${ic('info',14)}<span>${SKY_HELP}</span></div></div>`; }
function hexRgb(h){ h=String(h).replace('#',''); return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)); }
function rgbHex(c){ return '#'+c.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('').toUpperCase(); }
function mixHex(a,b,t){ const A=hexRgb(a), B=hexRgb(b); return rgbHex(A.map((v,i)=>v+(B[i]-v)*t)); }
function halfView(half){ if(!half||!half.primary) return null; const b=+half.blend||0; return {z:half.primary, h:mixHex(half.primary, half.secondary||half.primary, b)}; }
function bColour(){ const st=Q.tex.stars, hx=Q.hue.toUpperCase(), white=hx==='#FFFFFF';
  return `${st?`<div class="tst">${ic('check',13,3)}<b>${esc(st.name)}</b> → star texture ${st.px} px</div>`:`<div class="tst none">${ic('info',13)}<span>No PNG yet. The hue colours your logo grid and any PNG you add.</span></div>`}
  <div class="cr pick"><label class="sw${white?' none':''}" style="background:${hx}" title="Pick a colour"><input type="color" id="sky-hue-pick" value="${hx.toLowerCase()}" aria-label="Hue colour"></label><span class="cl"><b>Hue</b><small>Tints your star texture, moon and logo grid</small></span><input class="hexin" id="sky-hue-hex" value="${hx}" maxlength="7" aria-label="Hue hex" spellcheck="false"></div>
  <div class="qsw" role="radiogroup" aria-label="Quick colours" id="sky-swatches">${SW.map(s=>`<button type="button" class="${s[0]===hx?'on':''}" role="radio" aria-checked="${s[0]===hx}" data-hex="${s[0]}" style="background:${s[0]}" aria-label="${s[1]}" title="${s[1]}"></button>`).join('')}<span class="qn">White = no hue</span></div>
  ${vs('textures.hueStrength','Strength',Q.hs,white,{id:'sky-hue-strength'})}
  <div class="qba" id="sky-ba"><span><canvas data-ba="0" width="96" height="96"></canvas><small>Before</small></span>${ic('chev',16)}<span><canvas data-ba="1" width="96" height="96"></canvas><small>After</small></span><p>Applied to the textures we make from your PNGs. The sky colours stay as the look set them.</p></div>
  <div class="smsg bad" id="sky-msg-colour">${Q.msg.colour||''}</div>
  ${cue('Picking a colour updates the preview. <b>Next: Logo grid</b>')}`; }
function bLogo(){ const g=Q.logo, dis=!g, over=!!Q.lg.overStars, noTex=!Q.caps.skyTextures;
  const w=g?(g.warn||[]):[], wt=w.includes('logo_dark')?'Mostly dark: black parts won\'t show':w.includes('no_alpha')?'This picture has a background.':'';
  const card=g?`<div class="lgup" id="sky-lg-card"><span class="lgth"><img src="${g.png}" alt="" width="46" height="46"></span><span class="lgt"><b>${esc(g.name)}</b><small${wt?' class="warn"':''}>${g.px} px · ${wt||'transparent background'}</small>${wt?'':`<span class="okl">${ic('check',12,3)}Looks good</span>`}</span><span class="lgb"><button type="button" class="btn sm" id="sky-lg-replace">Replace</button><button type="button" class="lnk" id="sky-lg-remove">Remove</button></span></div>`
    :`<div class="lgup empty" id="sky-lg-card"><span class="lgth" aria-hidden="true">${ic('up',22)}</span><span class="lgt"><b>Add your logo</b><small>Transparent PNG · square works best · max 2048</small></span><span class="lgb"><button type="button" class="btn sm primary" id="sky-lg-upload"${noTex?' disabled':''}>${ic('up',14)}Upload PNG</button></span></div>`;
  const more=LG_MORE.filter(k=>lim('logo_grid.'+k));
  const mb=Q.more?`<div class="morebox" id="sky-lg-morebox">${more.map(k=>{ const K='logo_grid.'+k, L=lim(K);
      if(L.kind==='bool') return `<div class="lgo2"><span>${esc(L.label)}</span>${tog('sky-lg-'+k,!!Q.lg[k],dis,L.label)}</div>`;
      if(L.kind==='col'){ const t=Q.lg[k]; return `<div class="cr"><label class="sw${t?'':' none'}" style="background:${t||'transparent'}"><input type="color" id="sky-lg-tint" value="${(t||'#ffffff').toLowerCase()}" aria-label="Logo tint"${dis?' disabled':''}></label><span class="cl"><b>${esc(L.label)}</b><small>${t?'Multiplies the logo colours':"Off: the PNG's own colours"}</small></span>${t?'<button type="button" class="lnk" id="sky-lg-tint-off">None</button>':''}</div>`; }
      return vs(K,L.label,Q.lg[k],dis,{id:'sky-lg-'+k}); }).join('')}</div>`:'';
  return `${card}<div class="smsg${Q.msg.logoBad?' bad':''}" id="sky-msg-logo">${Q.msg.logo||''}</div>
  ${LG_UP.map(k=>vs('logo_grid.'+k,null,Q.lg[k],dis,{id:'sky-lg-'+k,hint:k==='tilesAcross'?'grid density':''})).join('')}
  ${lim('logo_grid.overStars')?`<div class="lgo${dis?' dis':''}"><span class="lgol"><b>${esc(lim('logo_grid.overStars').label)}</b><small id="sky-lg-over-sub">${over?'On: logos sit on top of your stars':'Off: logos only, the star image is hidden'}</small></span>${tog('sky-lg-over',over,dis,lim('logo_grid.overStars').label)}</div>`:''}
  <div class="lghint">${ic('moon',14)}<span><b>Shows in the night sky. Fades at dawn and dusk.</b> Black parts of a logo won't show.</span></div>
  ${more.length?`<button type="button" class="more${dis?' dis':''}" id="sky-lg-more" aria-expanded="${Q.more}">${ic('chev',14)}<b>More options</b><small>${more.map(k=>lim('logo_grid.'+k).label.replace(/^Stagger rows$/,'stagger rows').toLowerCase()).join(', ').replace(/^./,c=>c.toUpperCase())} · ${more.length}</small></button>${mb}`:''}
  ${cue('Add a logo, or Skip, to go on to <b>Export</b>')}`; }
const shortPath=p=>{ if(!p) return ''; const s=String(p).split(/[\\/]/); return p.length>34&&s.length>3?'…\\'+s.slice(-3).join('\\'):p; };
const packFile=()=>'zz_modmaker_sky_'+(Q.name||'custom')+'.rpf';
function xBlocked(){ if(Q.x.mode!=='install') return false; const f=Q.x.state&&Q.x.state.fivem; return !f||!f.found||(f.running||[]).length>0; }
function bExport(){ const X=Q.x, f=X.state&&X.state.fivem, inst=X.mode==='install', running=f&&(f.running||[]).length>0;
  const gate=!f?'':!f.found?`<div class="gate2 bad" id="sky-x-gate" data-gate="missing">${ic('info',16)}<span><b>Couldn't find FiveM.</b> Pick its folder.</span></div>`
    :running?`<div class="gate2 bad" id="sky-x-gate" data-gate="running">${ic('info',16)}<span><b>Close FiveM first.</b> ModMaker can't swap files while FiveM or GTA V is running. <button type="button" class="lnk" id="sky-x-recheck">Check again</button></span></div>`
    :`<div class="gate2" id="sky-x-gate" data-gate="ok">${ic('shield',16)}<span><b>FiveM is closed. Good to go.</b> Restart FiveM after. One-click Undo.</span></div>`;
  const what=`zz_ loads after other packs · ${[Q.tex.stars||Q.logo?'star texture'+(Q.logo?' with your logo grid':'')+(Q.tex.stars&&!/^#FFFFFF$/i.test(Q.hue)?' and hue':''):'',Q.tex.moon?'moon PNG':'',"the look's sky files"].filter(Boolean).join(' + ')}`;
  const res=X.done?`<div class="xdone" id="sky-x-done" data-kind="${X.done.kind}">${X.done.kind==='install'?`<b>Installed. Restart FiveM to see your sky.</b><span>${esc(X.done.text||'')}</span><span class="r"><button type="button" class="btn sm" id="sky-x-undo">${ic('undo',14)}Undo install</button></span>`
      :X.done.kind==='undo'?`<b>Sky install undone.</b><span>Your previous files are back.</span>`:`<b>Congratulations! Your sky pack is exported and ready for FiveM</b><span><code>${esc(X.done.path||'')}</code></span><span class="r"><button type="button" class="btn sm" id="sky-x-open">${ic('folder',14)}Open folder</button></span>`}</div>`:'';
  return `<div class="xc2" role="radiogroup" aria-label="How to export"><button type="button" class="xc${inst?'':' sel'}" id="sky-x-folder" role="radio" aria-checked="${!inst}"><span class="oci2">${ic('folder',18)}</span><span><b>Save to a folder</b><small>Get the file, install it yourself</small></span>${inst?'':ic('check',14,3)}</button>
   <button type="button" class="xc${inst?' sel':''}" id="sky-x-install" role="radio" aria-checked="${inst}"><span class="oci2">${ic('wand',18)}</span><span><b>Install for me</b><small>We put it in FiveM</small></span>${inst?ic('check',14,3):''}</button></div>
  <div class="xd">
   <div class="lbl2">Pack name</div><div class="fld2">${ic('sky',15)}<input id="sky-x-name" value="${esc(Q.name)}" maxlength="32" aria-label="Pack name" spellcheck="false"></div>
   ${inst?`<div class="lbl2">Mods folder ${f&&f.found?`<span class="found">${ic('check',12,3)}${f.source==='picked'?'Picked by you':'Found automatically'}</span>`:''}</div>
   <div class="fld2">${ic('folder',15)}<span class="p" id="sky-x-mods" title="${esc(f&&f.modsDir||'')}">${esc(shortPath(f&&f.modsDir)||'Not found')}</span><button type="button" class="lnk" id="sky-x-change">Change</button></div>
   <div class="lbl2">What will change</div>
   <div class="ch2" id="sky-x-ch-bak"><span class="k bak">Back up</span>Your current sky pack, if any</div>
   <div class="ch2" id="sky-x-ch-add"><span class="k sky">Add</span><code id="sky-x-pack">${esc(packFile())}</code></div>
   <div class="ch2 dim2">${esc(what)}</div>${gate}`
   :`<div class="lbl2">Folder</div><div class="fld2">${ic('folder',15)}<span class="p" id="sky-x-dir">${esc(X.folder||'ModMaker sky exports folder')}</span><button type="button" class="lnk" id="sky-x-pick">Change</button></div>
   <div class="lbl2">You get</div><div class="ch2"><span class="k sky">Save</span><code id="sky-x-pack">${esc(packFile())}</code></div><div class="ch2 dim2">Put it in FiveM.app\\mods yourself. ${esc(what)}</div>`}
   <div class="ssl" id="sky-x-ss">${ic('shield',12,2.2)}Server-safe limits: ${Q.ss.on?'On':'Off'}${Q.ss.on&&Q.ss.ok?' · this sky stays inside them':''}</div>
   <div class="ssl" id="sky-x-pure">${ic('info',12)}Servers in pure mode block mods-folder packs.</div></div>
  ${X.busy&&X.busy!=='importSky'?`<div class="xprog" id="sky-x-prog"><i style="--p:${X.pct}%"></i></div><div class="smsg">${esc(X.pmsg||'Working…')}</div>`:''}
  <div class="smsg bad" id="sky-x-err" data-code="${esc(X.err&&X.err.code||'')}">${X.err?esc(friendly(X.err))+(X.err.retry?' <button type="button" class="lnk" id="sky-x-retry">Try again</button>':''):''}</div>${res}`; }

/* ---------- preview ---------- */
function drawAll(){ if(!Q.on) return; const R=window.MMSkyRender; if(!R) return; const cv=$('sky-canvas');
  if(cv){ const r=cv.getBoundingClientRect(); const w=Math.max(2,Math.round(r.width)), h=Math.max(2,Math.round(r.height)); if(cv.width!==w||cv.height!==h){ cv.width=w; cv.height=h; }
    const o={preset:RKEY[Q.look]||'spdusk',hour:Q.hour,weather:'clear',seed:7};
    const hueOn=!/^#FFFFFF$/i.test(Q.hue)&&Q.hs>0; if(hueOn) o.hue=[Q.hue,Q.hs];
    if(Q.tex.stars){ const i=img(Q.tex.stars.png); if(i) o.starImg=i; }
    if(Q.tex.moon){ const i=img(Q.tex.moon.png); if(i) o.moonImg=i; }
    if(Q.logo){ const i=img(Q.logo.png); if(i) o.logo={on:true,img:i,overStars:!!Q.lg.overStars,across:Q.lg.tilesAcross,opacity:Q.lg.opacity,size:Q.lg.tileSize,spacing:Q.lg.spacing,stagger:!!Q.lg.stagger,rot:Q.lg.rotation,tint:Q.lg.tint||null}; }
    if(Q.simple){ const w=R.nightF(Q.hour), d=halfView(Q.simple.day), n=halfView(Q.simple.night);
      const pick=key=>{ if(d&&n) return mixHex(d[key],n[key],w); if(n&&w>.5) return n[key]; if(d&&w<=.5) return d[key]; return null; };
      const z=pick('z'), hz=pick('h'); if(z) o.zenith=z; if(hz) o.horizon=hz;
      o.starScale=Q.simple.stars==='off'?0:(+Q.simple.stars||0)/50; o.dome=Q.simple.clouds||'normal'; }
    R.draw(cv,o); }
  const night=R.nightF(Q.hour)>.5; $('sky-live-text').textContent='Live preview · '+(Q.hour===22?'night':fmtH(Q.hour));
  const lab=[Q.tex.stars?'Your PNG':'Look: '+lookName(Q.look),!/^#FFFFFF$/i.test(Q.hue)&&Q.hs>0?((SW.find(s=>s[0]===Q.hue.toUpperCase())||[0,'custom'])[1].toLowerCase()+' hue'):'',Q.logo?'logo grid'+(Q.lg.overStars?'':' (logos only)'):''].filter(Boolean).join(' · ');
  $('sky-tag-text').textContent=lab+(night?' · shows in the night sky':' · night parts fade by day');
  document.querySelectorAll('#sky-scroll canvas[data-mini]').forEach(c=>{ if(!c.__d){ c.__d=1; R.draw(c,{preset:c.dataset.mini,hour:+c.dataset.h,weather:'clear',small:true}); } });
  document.querySelectorAll('#sky-scroll canvas[data-tex]').forEach(c=>{ if(!c.__d){ c.__d=1; texThumb(c,null,0); } });
  document.querySelectorAll('#sky-scroll canvas[data-ba]').forEach(c=>{ const a=c.dataset.ba==='1'; const hue=a&&!/^#FFFFFF$/i.test(Q.hue)?[Q.hue,Q.hs]:null; const src=Q.tex.stars?img(Q.tex.stars.png):Q.logo?img(Q.logo.png):null; texThumb(c,src,hue); });
  renderTT(); }
function texThumb(cv,src,hue){ const x=cv.getContext('2d'), w=cv.width; x.globalCompositeOperation='source-over'; x.fillStyle='#000'; x.fillRect(0,0,w,w);
  if(src){ const t=hue?window.MMSkyRender.tinted(src,hue[0],hue[1],256):src; x.drawImage(t,0,0,w,w); return; }
  let v=9; const r=()=>(v=(v*16807)%2147483647)/2147483647; const T=c=>{ if(!hue) return c; const t=[1,3,5].map(i=>parseInt(hue[0].slice(i,i+2),16)); return c.map((q,i)=>Math.round(q+(q*t[i]/255-q)*hue[1])); };
  x.save(); x.translate(w/2,w/2); x.rotate(-.5); const g=x.createLinearGradient(0,-w*.2,0,w*.2); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(.5,`rgba(${T([190,150,255])},.45)`); g.addColorStop(1,'rgba(0,0,0,0)'); x.fillStyle=g; x.fillRect(-w,-w*.2,w*2,w*.4); x.restore();
  for(let i=0;i<w*1.4;i++){ const c=T(r()<.3?[255,200,240]:[255,255,255]); x.fillStyle=`rgba(${c},${.3+r()*.7})`; x.beginPath(); x.arc(r()*w,r()*w,r()<.06?1.4:.6,0,7); x.fill(); } }
const fmtH=h=>String(Math.floor(h)).padStart(2,'0')+':'+(h%1>=.5?'30':'00');
function renderTimes(){ const qk=$('sky-quick'); if(!qk) return; const Qt=Q.quick.length?Q.quick:[{id:'dawn',label:'Dawn',hour:6,sampleHour:6},{id:'noon',label:'Noon',hour:12,sampleHour:12},{id:'dusk',label:'Dusk',hour:19,sampleHour:19},{id:'night',label:'Night',hour:22,sampleHour:22}];
  qk.innerHTML=`<span class="ql">Jump to</span>`+Qt.map(t=>{ const h=t.sampleHour!=null?t.sampleHour:t.hour; return `<button type="button" id="sky-jump-${t.id}" data-hour="${h}" class="${h===Q.hour?'on':''}" aria-pressed="${h===Q.hour}" title="Preview at ${fmtH(h)}">${ic(t.id==='night'?'moon':'sun',13)}${esc(t.label)}<small>${fmtH(h)}</small></button>`; }).join(''); }
function renderTT(){ const tt=$('sky-tt'); if(!tt||!window.MMSkyRender) return; const R=window.MMSkyRender, P=h=>(h/24*100).toFixed(2), night=R.nightF(Q.hour)>.5, S=Q.samples.length?Q.samples:[0,5,6,7,10,12,16,17,18,19,20,21,22];
  tt.setAttribute('aria-valuenow',String(Q.hour)); tt.setAttribute('aria-valuetext',fmtH(Q.hour));
  tt.innerHTML=`<div class="bar" style="background:linear-gradient(90deg,${R.horizonStops(RKEY[Q.look]||'spdusk')})"></div>${S.map(h=>`<span class="kf" style="left:${P(h)}%"></span>`).join('')}<span class="tl2" style="left:${P(Q.hour)}%">${fmtH(Q.hour)}</span><span class="th${night?' moon':''}" style="left:${P(Q.hour)}%">${ic(night?'moon':'sun',15,2.2)}</span>${[0,3,6,9,12,15,18,21,24].map(h=>`<span class="hl" style="left:${P(h)}%">${h}</span>`).join('')}`;
  document.querySelectorAll('#sky-quick button').forEach(b=>{ const on=+b.dataset.hour===Q.hour; b.classList.toggle('on',on); b.setAttribute('aria-pressed',String(on)); }); }
function setHour(h){ Q.hour=Math.round(((h%24)+24)%24*2)/2; drawAll(); previewCall(); }
let pvT=null; function previewCall(){ clearTimeout(pvT); pvT=setTimeout(()=>call('renderSkyPreview',Q.hour,''),180); }
function stopPlay(){ if(Q.play){ clearInterval(Q.play); Q.play=null; const b=$('sky-play'); if(b){ b.innerHTML=ic('play',16); b.setAttribute('aria-label','Play day'); } } }
function togglePlay(){ if(Q.play){ stopPlay(); return; } const b=$('sky-play'); b.innerHTML=ic('pause',16); b.setAttribute('aria-label','Pause');
  Q.play=setInterval(()=>{ Q.hour=(Q.hour+0.25)%24; drawAll(); },208); }

/* ---------- steps ---------- */
function goStep(i){ Q.open=i; if(i>=0) Q.reached=Math.max(Q.reached,i); remember(); render(); if(i===3) refreshInstall(); }
function next(){ if(Q.open<3) goStep(Q.open+1); }
async function pickLook(id){ if(!avail(id)) return; const r=await call('applySkyPreset',id);
  if(r.ok===false){ Q.msg.png=esc(friendly(r)); Q.msg.pngBad=1; render(); return; }
  Q.look=r.presetId||id; Q.lookPicked=true; Q.msg.png=''; Q.simple=null; render(); previewCall(); }
function ensureSimple(){ if(!Q.simple) Q.simple={day:null,night:null,stars:50,clouds:'normal'}; return Q.simple; }
function markCustom(){ if(SIMPLE_LOOK[Q.look]&&Q.look!=='custom'){ Q.look='custom'; call('applySkyPreset','custom'); } }
async function pickSimple(id){ const r=await call('applySkyPreset',id);
  if(r&&r.ok===false){ Q.msg.png=esc(friendly(r)); Q.msg.pngBad=1; render(); return; }
  Q.look=(r&&r.presetId)||id; Q.lookPicked=true; Q.msg.png='';
  if(id==='custom'){ if(!Q.simple) Q.simple={day:null,night:null,stars:50,clouds:'normal'}; }
  else Q.simple=JSON.parse(JSON.stringify(SIMPLE_LOOK[id]));
  Q.half=Q.simple.night&&!Q.simple.day?'night':'day'; Q.hour=Q.half==='night'?22:13; stopPlay(); render(); previewCall(); }
function paintHalf(which, field, value){ const L=ensureSimple();
  if(value==null){ L[which]=null; send('sky.'+which+'Colour','default',true); }
  else { if(!L[which]) L[which]={primary:value,secondary:value,blend:which==='day'?0.6:0.4}; L[which][field]=value;
    send('sky.'+which+(field==='primary'?'Colour':'Secondary'), value, true); }
  markCustom(); }
async function upload(slot,again){ if(!Q.caps.skyTextures) return; const K=slot==='logo_grid'?'logo':'png';
  let p=again; if(!p){ p=await call('pickSkyFile',slot); if(!p||p.ok===false||!p.path) { if(p&&p.cancelled) return; Q.msg[K]=esc(friendly(p)); Q.msg[K+'Bad']=1; render(); return; } }
  const opt=slot==='stars'?{targetPx:1024}:undefined; const o2=p.resize?Object.assign({},opt||{},{resize:true}):opt;
  const r=o2?await call('importSkyTexture',slot,p.path,o2):await call('importSkyTexture',slot,p.path);
  if(r.ok===false){ Q.pending=r.code==='over_2048'&&r.canResize?{slot,path:p.path,name:p.name,resize:true}:null;
    Q.msg[K]=esc(friendly(r))+(Q.pending?` <button type="button" class="lnk" id="sky-resize">Shrink it to 2048 px</button>`:''); Q.msg[K+'Bad']=1; render(); return; }
  Q.pending=null; Q.msg[K]=''; Q.msg[K+'Bad']=0; const name=p.name||String(p.path).split(/[\\/]/).pop();
  if(slot==='logo_grid'){ Q.logo={name,px:r.px||Math.max(r.width||0,r.height||0),png:r.previewPng,warn:r.warn||[]}; if(r.params) Object.assign(Q.lg,r.params);
    if(!Q.overSent&&lim('logo_grid.overStars')){ Q.overSent=true; const s=await call('setSky','logo_grid.overStars',false); if(s.ok!==false) Q.lg.overStars=false; } // Quick sky default: logos only (Jay)
    render(); previewCall(); return; }
  Q.tex[slot]={name,px:r.px,png:r.previewPng,warn:r.warn||[]};
  if(slot==='stars'){ Q.lookPicked=false; goStep(1); } else render(); previewCall(); }
async function clearTex(slot){ const r=await call('clearSkyTexture',slot); if(r.ok===false) return; if(slot==='logo_grid') Q.logo=null; else Q.tex[slot]=null; render(); previewCall(); }
const throttles={};
function send(key,v,now){ clearTimeout(throttles[key]); const go=async()=>{ const r=await call('setSky',key,v); if(r&&r.ok===false){ const m=esc(friendly(r)); if(key.startsWith('textures.')) Q.msg.colour=m; else if(key.startsWith('sky.')){ Q.msg.png=m; Q.msg.pngBad=1; } else { Q.msg.logo=m; Q.msg.logoBad=1; } render(); }
    else if(r&&r.clamped&&r.value!=null){ setLocal(key,r.value); render(); } };
  if(now) go(); else throttles[key]=setTimeout(go,120); }
function setLocal(key,v){ if(key==='textures.hue') Q.hue=String(v||'#FFFFFF').toUpperCase(); else if(key==='textures.hueStrength') Q.hs=+v;
  else if(key==='sky.stars'||key==='sky.clouds'){ const L=ensureSimple(); if(key==='sky.stars') L.stars=v; else L.clouds=v; }
  else if(!key.startsWith('sky.')) Q.lg[key.slice(10)]=v; }
function setHue(hex){ hex=String(hex).toUpperCase(); if(!/^#[0-9A-F]{6}$/.test(hex)) return false; Q.hue=hex; Q.msg.colour=''; send('textures.hue',hex,true); render(); previewCall(); return true; }
async function refreshInstall(){ const s=await call('getSkyInstallState'); if(s&&s.ok!==false) Q.x.state=s; if(Q.open===3) render(); }
const cleanName=v=>String(v||'').toLowerCase().replace(/[^a-z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,32)||'custom';
// 1.7: a failed sky export or install goes to its fix (failure-next.js) instead of only a red line
function fixed(r){ const F=window.MMFail; if(!F||!r||r.ok!==false||!F.owns(r)) return false;
  return F.route(r,{kind:'sky',retry:()=>doExport(),save:()=>{ Q.x.mode='save'; doExport(); }}); }
async function doExport(){ if(window.MMPress) MMPress.begin('sky'); const X=Q.x; X.err=null; X.done=null;
  if(X.mode==='install'){ X.busy='installSky'; X.pct=0; X.pmsg='Starting…'; render(); const r=await call('installSky',{name:Q.name}); if(r.ok===false){ X.busy=null; X.err=fixed(r)?null:r; render(); } return; }
  X.busy='exportSky'; X.pct=30; X.pmsg='Building your sky pack…'; render(); const o={name:Q.name}; if(X.folder) o.folder=X.folder;
  const r=await call('exportSky',o); X.busy=null; if(r.ok===false){ X.err=fixed(r)?null:r; render(); return; } X.done={kind:'save',path:r.path}; render(); if(window.MMCelebrate) MMCelebrate.exportSucceeded(r); }
function onDone(r){ if(document.body.classList.contains('sky-beta-on')) return false; if(!r||!['installSky','undoSky','importSky'].includes(r.task)) return false; const X=Q.x; X.busy=null;
  if(r.task==='importSky'){ if(r.ok){ Q.imported=true; Q.msg.read=''; readState().then(()=>{ renderTimes(); render(); }); } else { Q.msg.read=friendly(r); render(); } return true; }
  if(r.ok){ X.err=null; X.done=r.task==='undoSky'?{kind:'undo'}:{kind:'install',id:r.installId,text:[r.replaced&&r.replaced.length?'Replaced '+r.replaced.join(', '):'', 'backup saved'].filter(Boolean).join(' · ')}; MM.toast&&MM.toast(r.task==='undoSky'?'Sky install undone.':'Sky installed. Restart FiveM to see it.','ok',3000); }
  else X.err=(r.task==='installSky'&&fixed(r))?null:r;
  refreshInstall(); render(); return true; }
function onProgress(p){ if(document.body.classList.contains('sky-beta-on')) return false; if(!p||!['installSky','undoSky','importSky'].includes(p.task)) return false; if(p.stage==='failed') return true; Q.x.pct=p.pct||0; Q.x.pmsg=p.message||''; const b=document.querySelector('#sky-main .xprog i'); if(b) b.style.setProperty('--p',Q.x.pct+'%'); else render(); return true; }

/* ---------- events ---------- */
function wire(){ const root=$('sky-main');
  root.addEventListener('click',async e=>{ const t=e.target.closest('button,[data-go],[data-toggle],.tt'); if(!t||!root.contains(t)) return; const id=t.id;
    if(t.dataset.toggle!=null){ const i=+t.dataset.toggle; Q.open=Q.open===i?-1:i; remember(); render(); return; }
    if(t.dataset.go!=null&&!t.disabled){ goStep(+t.dataset.go); return; }
    if(t.dataset.look){ pickLook(t.dataset.look); return; }
    if(t.dataset.simple){ pickSimple(t.dataset.simple); return; }
    if(t.dataset.half){ Q.half=t.dataset.half; Q.hour=Q.half==='night'?22:13; stopPlay(); render(); previewCall(); return; }
    if(t.dataset.clouds){ const L=ensureSimple(); L.clouds=t.dataset.clouds; send('sky.clouds',L.clouds,true); markCustom(); render(); previewCall(); return; }
    if(t.dataset.hex){ setHue(t.dataset.hex); return; }
    if(t.dataset.hour!=null){ stopPlay(); setHour(+t.dataset.hour); return; }
    if(t.classList.contains('tt')) return;
    switch(id){
      case 'sky-up-stars': return upload('stars'); case 'sky-up-moon': return upload('moon'); case 'sky-rm-stars': return clearTex('stars'); case 'sky-rm-moon': return clearTex('moon');
      case 'sky-half-default': { paintHalf(Q.half==='night'?'night':'day','primary',null); render(); previewCall(); return; }
      case 'sky-stars-off': { const L=ensureSimple(); L.stars=L.stars==='off'?50:'off'; send('sky.stars',L.stars,true); markCustom(); render(); previewCall(); return; }
      case 'sky-lg-upload': case 'sky-lg-replace': return upload('logo_grid'); case 'sky-lg-remove': return clearTex('logo_grid');
      case 'sky-resize': return Q.pending&&upload(Q.pending.slot,Q.pending);
      case 'sky-lg-over': { if(!Q.logo) return; const v=!Q.lg.overStars; Q.lg.overStars=v; Q.overSent=true; send('logo_grid.overStars',v,true); render(); previewCall(); return; }
      case 'sky-lg-stagger': { if(!Q.logo) return; Q.lg.stagger=!Q.lg.stagger; send('logo_grid.stagger',Q.lg.stagger,true); render(); return; }
      case 'sky-lg-more': Q.more=!Q.more; render(); return;
      case 'sky-lg-tint-off': Q.lg.tint=null; send('logo_grid.tint',null,true); render(); return;
      case 'sky-x-folder': Q.x.mode='folder'; Q.x.err=null; render(); return; case 'sky-x-install': Q.x.mode='install'; Q.x.err=null; render(); refreshInstall(); return;
      case 'sky-x-recheck': return refreshInstall();
      case 'sky-x-change': { await call('pickFivemFolder'); return refreshInstall(); }
      case 'sky-x-pick': { const r=await call('pickOutputFolder'); const f=r&&(r.folder||r.path||(typeof r==='string'?r:null)); if(f){ Q.x.folder=f; render(); } return; }
      case 'sky-x-retry': return doExport();
      case 'sky-x-undo': { Q.x.busy='undoSky'; Q.x.pct=0; render(); const r=await call('undoSkyInstall',Q.x.done&&Q.x.done.id||''); if(r.ok===false){ Q.x.busy=null; Q.x.err=r; render(); } return; }
      case 'sky-x-open': { const p=Q.x.done&&Q.x.done.path; if(p) call('openFolder',p.replace(/[\\/][^\\/]+$/,'')); return; }
      case 'sky-play': return togglePlay();
      case 'sky-back': return goStep(Math.max(0,Q.open-1));
      case 'sky-ghost': case 'sky-next': { const a=t.dataset.act;
        if(a==='export') return goStep(3); if(a==='up-stars') return upload('stars'); if(a==='go0') return goStep(0);
        if(a==='skip'||a==='skip-logo'||a==='next') return next(); if(a==='go-export') return doExport(); return; }
    } });
  root.addEventListener('keydown',e=>{ const t=e.target; if((e.key==='Enter'||e.key===' ')&&t.matches('[data-toggle],.fdone')){ e.preventDefault(); t.click(); }
    if(t.id==='sky-tt'&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){ e.preventDefault(); stopPlay(); setHour(Q.hour+(e.key==='ArrowLeft'?-.5:.5)); } });
  root.addEventListener('input',e=>{ const t=e.target;
    if(t.dataset.sky==='blend'){ const which=Q.half==='night'?'night':'day', L=ensureSimple(); if(!L[which]) return; L[which].blend=+t.value; send('sky.'+which+'Blend',+t.value,false); markCustom(); drawAll(); const em=t.parentNode.querySelector('em'); if(em) em.textContent=Math.round(+t.value*100)+'%'; return; }
    if(t.dataset.sky==='stars'){ const L=ensureSimple(); L.stars=Math.round(+t.value); send('sky.stars',L.stars,false); markCustom(); drawAll(); const em=$('sky-stars-em'); if(em) em.textContent=L.stars+'%'; return; }
    if(t.id==='sky-pri'||t.id==='sky-sec'){ const which=Q.half==='night'?'night':'day', field=t.id==='sky-pri'?'primary':'secondary'; paintHalf(which,field,t.value.toUpperCase()); const hex=$(t.id+'-hex'); if(hex) hex.value=t.value.toUpperCase(); drawAll(); return; }
    if(t.type==='range'&&t.dataset.key){ const k=t.dataset.key, L=lim(k), v=L.kind==='int'?Math.round(+t.value):+t.value; setLocal(k,v);
      const w=t.closest('.vs'), p=(v-L.min)/(L.max-L.min)*100; w.querySelector('.f').style.width=p+'%'; const kn=w.querySelector('.k'); kn.style.left=`calc(${p.toFixed(1)}% + ${((.5-p/100)*50).toFixed(1)}px)`; kn.textContent=fmtV(k,v); t.setAttribute('aria-valuetext',fmtV(k,v));
      send(k,v,false); drawAll(); return; }
    if(t.id==='sky-hue-pick'){ Q.hue=t.value.toUpperCase(); const hx=$('sky-hue-hex'); if(hx) hx.value=Q.hue; t.parentNode.style.background=Q.hue; send('textures.hue',Q.hue,false); drawAll(); return; }
    if(t.id==='sky-lg-tint'){ Q.lg.tint=t.value.toUpperCase(); send('logo_grid.tint',Q.lg.tint,false); drawAll(); return; } });
  root.addEventListener('change',e=>{ const t=e.target;
    if(t.type==='range'&&t.dataset.key){ clearTimeout(throttles[t.dataset.key]); const k=t.dataset.key; send(k,k==='textures.hueStrength'?Q.hs:Q.lg[k.slice(10)],true); render(); previewCall(); return; }
    if(t.id==='sky-hue-pick'){ clearTimeout(throttles['textures.hue']); setHue(t.value); return; }
    if(t.id==='sky-hue-hex'){ let v=t.value.trim(); if(!v.startsWith('#')) v='#'+v; if(!setHue(v)){ Q.msg.colour='Use a colour like #8A5CFF.'; render(); } return; }
    if(t.id==='sky-pri-hex'||t.id==='sky-sec-hex'){ let v=t.value.trim(); if(!v){ if(t.id==='sky-pri-hex'){ paintHalf(Q.half==='night'?'night':'day','primary',null); render(); } return; } if(!v.startsWith('#')) v='#'+v; if(!/^#[0-9A-F]{6}$/i.test(v)){ Q.msg.png='Use a colour like #3D7FD9.'; Q.msg.pngBad=1; render(); return; } paintHalf(Q.half==='night'?'night':'day', t.id==='sky-pri-hex'?'primary':'secondary', v.toUpperCase()); render(); previewCall(); return; }
    if(t.id==='sky-lg-tint'){ clearTimeout(throttles['logo_grid.tint']); send('logo_grid.tint',t.value.toUpperCase(),true); render(); return; }
    if(t.id==='sky-x-name'){ Q.name=cleanName(t.value); const pj=$('sky-proj-name'); if(pj) pj.textContent=Q.name; render(); } });
  $('sky-tt').addEventListener('pointerdown',e=>{ stopPlay(); const r=e.currentTarget.getBoundingClientRect(); setHour((e.clientX-r.left)/r.width*24); });
  window.addEventListener('resize',()=>{ if(Q.on) drawAll(); });
}
function afterRender(){}
Object.defineProperty(Q,'api',{enumerable:false,value:{render,goStep,upload,pickLook,setHue,clearTex,doExport,setHour,setMode,refreshInstall,friendly}}); // QA hooks
window.MMSky={setMode};

/* ---------- boot ---------- */
MM.hook('init',st=>{ const c=(st&&st.caps)||{}; if(c.sky===false) Q.caps.sky=false; if(c.skyTextures===false) Q.caps.skyTextures=false;
  shell(); const b=$('mode-sky'); if(!Q.caps.sky){ b.disabled=true; b.title='Needs an app update'; b.innerHTML=`${ic('sky',15)}Sky<span class="soon">Soon</span>`; }
  const br=MM.bridge, pd=br.onInstallDone, pp=br.onInstallProgress; // after install-ui.js + export-options-ui.js (script order): sky tasks stop here, others pass on
  br.onInstallDone=r=>{ if(!onDone(r)&&pd) pd(r); }; br.onInstallProgress=p=>{ if(!onProgress(p)&&pp) pp(p); };
  try{ const o=sessionStorage.getItem(OKEY); if(o!=null&&o!==''){ const n=+o; if(n>=-1&&n<=3){ Q.open=n; Q.reached=Math.max(0,n); } } }catch(e){}
  const qs=new URLSearchParams(location.search); let m=qs.get('app'); try{ if(!m) m=sessionStorage.getItem(MKEY); }catch(e){}
  if(m==='sky'&&Q.caps.sky&&skyFlag()) setMode('sky'); });
})();
