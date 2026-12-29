/* 1.7.6 Sound pack tool. A plug-in for the existing Sound tab: no edits to app.js / tracers-ui.js.
   It watches body[data-mod]; on the Sound tab, when the host says the tool is on (features.json "sound" live, or
   MODMAKER_SOUND=1), it hides the main area and shows #snd. Off, the tab keeps its Coming soon panel.
   Host: the web channel object "sound" (modmaker/sound/qt_bridge.py), reached through window.MMChannel.sound.
   Browser kit: sound/sound-mock.js (loaded on demand; on like the app, ?sound=0 = off).
   Five steps: 1 Pick, 2 Add a sound, 3 Edit, 4 Listen, 5 Build. Plain words: no "bank" / "awc".
   Tiles (Jay, Dec 14 2026): Pistol, SMG, Assault rifle (data: modmaker/sound/weapon_groups.json) and Footsteps.
   ONE sound per gun type (no slot chooser): it goes on every gun of that type. Sources: your file, GTA sounds (from
   the buyer's own game copy), drum presets, ModMaker shots. Edit: style chips on top, grouped sliders under "More",
   up to 2 layers. Auto-play on slider RELEASE (the range "change" event, never "input"), with a toggle.
   Hit + Headshot (decision 8, data: modmaker/sound/hits.py -> ST.hitTiles / hitPresets / hitWords): two more tiles
   after Footsteps that work like a gun type (same sources, sliders, layers, My sounds, auto-play) plus a
   "Hit sound presets" box. Headshot is optional: not set, it uses the Hit sound; neither set = stock GTA.
   Build step: a checklist "N of 6 made" (a reminder, never a gate; N counts only what was made).
   1.8.8: what you start from (ST.base): your game's own sounds, or a sound pack you loaded with Read Sound Pack. The
   two choices and the banner sit above every step. A host without state.base is an older one: stock, and no new button. */
'use strict';
(function(){
  const STEPS=['Pick a group','Add a sound','Edit','Listen','Build'];   /* the approved mockup's words */
  const FEET='footsteps';
  /* soundparity: the mockup's source tabs; the drop zone sits above them, always visible */
  const SRC=[['stock','Stock GTA gun sounds'],['drums','Drum presets'],['mm','ModMaker sounds'],['mine','Your sounds']];
  const QUICK=['pitch','bass','punch','reverb','echo','muffle'];      /* the simple sliders under the style chips (2B) */
  const TOP=['volume','fadeInMs','fadeOutMs','trimStart','trimEnd'];  /* next to the waveform; trim = the orange handles */
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const el=(id)=>document.getElementById(id);
  let api=null, ST=null, root=null, active=false, booting=null;
  const UI={step:1, group:null, layer:0, pickFor:0, src:'stock', more:false, peaks:{}, view:{}, close:null, loaded:null, rev:0, gameWav:{}, heard:{}, info:{}, build:null, pct:null, busy:'', msg:'', packOpen:false, noPack:false, baseNote:'',
            audio:null, playing:null, token:0, autoPlay:true};
  try{ UI.autoPlay=localStorage.getItem('mm.sound.autoplay')!=='0'; }catch(e){}
  window.MMSoundTool={ state:()=>ST, ui:UI, go:n=>go(n), showErr:r=>showErr(r), render:()=>render(),   // QA / shots
    /* add-ons (sound-mysounds.js): host calls, play/stop, project update, and a hook after every render */
    run:(a,x)=>run(a,x), play:(k,f,r)=>play(k,f,r), stopAudio:()=>stopAudio(), root:()=>root,
    setProject:p=>{ if(ST&&p){ ST.project=p; UI.info={}; } }, hooks:[] };

  /* ------------------------------------------------------------ host */
  function qtApi(o){
    const ls=[]; if(o.event&&o.event.connect) o.event.connect(e=>ls.forEach(f=>f(e)));
    const p=(name,...a)=>new Promise(res=>{ try{ o[name](...a,res); }catch(e){ res({ok:false,code:'bridge',message:String(e&&e.message||e)}); } });
    return { call:(a,x)=>p('call',a,x||{}), pickAudio:()=>p('pickAudio'), saveProjectAs:()=>p('saveProjectAs'),
      openProject:()=>p('openProject'), showPack:()=>p('showPack'), pickGtaDir:()=>p('pickGtaDir'), copyText:t=>p('copyText',t), onEvent:f=>ls.push(f) };
  }
  function load(src){ return new Promise(res=>{ const s=document.createElement('script'); s.src=src; s.onload=()=>res(true); s.onerror=()=>res(false); document.head.appendChild(s); }); }
  async function connect(){
    if(api) return api;
    for(let i=0;i<40&&!api;i++){
      const ch=window.MMChannel&&window.MMChannel.sound;
      if(ch){ api=qtApi(ch); break; }
      if(window.mockBridge&&!(window.qt&&window.qt.webChannelTransport)){
        if(!window.MM_SOUND_DATA) await load('sound/sound-data.js');
        if(!window.MMSoundMock) await load('sound/sound-mock.js');
        if(window.MMSoundMock){ api=window.MMSoundMock; break; }
      }
      await new Promise(r=>setTimeout(r,250));
    }
    if(api) api.onEvent(onEvent);
    return api;
  }
  const waiting={};
  function onEvent(e){
    if(!e||!e.job) return;
    if(e.state==='progress'){ if(UI.busy){ UI.pct=e.pct; if(e.message) UI.msg=e.message;
      for(const id of ['snd-bar','snd-base-bar']){ const b=el(id); if(b) b.style.width=Math.round(100*(e.pct||0))+'%'; }
      for(const id of ['snd-busy-msg','snd-base-msg']){ const m=el(id); if(m&&e.message) m.textContent=e.message; } } return; }
    const w=waiting[e.job]; if(w){ delete waiting[e.job]; w(e.result||{ok:false,code:'sound_failed',message:'Something went wrong in the sound tool.'}); }
  }
  async function run(action,args){
    for(let tries=0;tries<30;tries++){
      const r=await api.call(action,args||{});
      if(r&&r.code==='busy'){ await new Promise(s=>setTimeout(s,250)); continue; }
      if(r&&r.pending&&r.job) return await new Promise(res=>{ waiting[r.job]=res; });
      return r||{ok:false,code:'sound_failed',message:'No answer from the sound tool.'};
    }
    return {ok:false,code:'busy',message:'Still working on the last step. Try again in a moment.'};
  }
  async function refresh(){ const s=await run('state'); if(s&&s.ok) ST=s; return s; }

  /* ------------------------------------------------------------ errors (copyable, never a popup) */
  function showErr(r){
    const box=el('snd-err'); if(!box) return;
    if(!r||r.ok!==false||r.cancelled){ box.hidden=true; return; }
    const detail=(r.detail||[]).join('\n'), said=r.code==='note';   /* something to know, nothing went wrong: no red, no code */
    box.classList.toggle('sn-know',said);
    box.querySelector('.sn-t').innerHTML=`<b>${esc(r.message||'Something went wrong.')}</b>${detail||r.code&&!said?`<small>${esc((r.code&&!said?'['+r.code+'] ':'')+detail)}</small>`:''}`;
    box.dataset.copy=`${r.message||''}${r.code?' ['+r.code+']':''}${detail?'\n'+detail:''}`;
    box.hidden=false;
    /* revsound F6: on a long page (200 % scale, the Build step) the box sits above what is on screen, so a failed
       build looked like nothing happened. Bring it into view; "nearest" does nothing when it already is. */
    try{ box.scrollIntoView({block:'nearest'}); }catch(e){}
  }
  async function copyErr(){ const t=el('snd-err').dataset.copy||''; try{ await navigator.clipboard.writeText(t); }catch(e){ if(api&&api.copyText) await api.copyText(t); }
    const b=el('snd-err-copy'); if(b){ b.textContent='Copied'; setTimeout(()=>{ b.textContent='Copy'; },1400); } }

  /* ------------------------------------------------------------ what you start from (1.8.8) */
  const BASE0={kind:'stock',name:'',source:'stock',archives:[],stockArchives:[],notes:[]};
  const base=()=>(ST&&ST.base)||BASE0;
  const isPack=()=>base().kind==='pack';
  const baseReading=()=>UI.busy==='pack'||UI.busy==='base';
  /* the game file a slot's own sound is in: gun shots in one, footsteps and hits in the other */
  const GUNS_IN='WEAPONS_PLAYER.rpf', SHARED_IN='RESIDENT.rpf';
  const brought=file=>isPack()&&(base().archives||[]).some(a=>String(a).split(/[\\/]/).pop().toUpperCase()===file.toUpperCase());
  const fromPack=id=>brought(isGun(id)?GUNS_IN:SHARED_IN);
  const unchanged=id=>fromPack(id)?'From the loaded pack (unchanged)':'Stock GTA (unchanged)';
  /* Listening plays what is there when nothing is changed: the loaded pack's sound, else the game's own. So the buttons
     say whose it is, and a pack is heard without a copy of the game. When the pack doesn't have the one asked for, the host
     plays GTA's own and says so (answer.heard), which stays under the buttons (UI.heard). */
  const whose=id=>fromPack(id)?'pack’s':'game’s';
  const canHear=id=>!!ST.gameReady||fromPack(id);
  const heardNote=id=>`<p class="sn-note sn-heard" id="snd-heard" role="status"${UI.heard[id]?'':' hidden'}>${esc(UI.heard[id]||'')}</p>`;
  function heard(id,r){ UI.heard[id]=(r&&r.ok&&r.heard)||'';
    const e=el('snd-heard'); if(e&&(UI.group===id||id===FEET)){ e.textContent=UI.heard[id]; e.hidden=!UI.heard[id]; } }
  /* the host says when Build works (a pack that brings every file needed builds without a copy of your game); an older
     host only has gameReady */
  const canBuild=()=>!!(ST.buildReady==null?ST.gameReady:ST.buildReady);
  /* the host's fixed notes speak of the game's own sounds. With a pack loaded they are said without naming whose. */
  const kept=t=>!isPack()?String(t||''):String(t||'').replace(/keeps? the game['’]s own sounds/g,'stay as they are').replace(/keep the game['’]s sound\b/g,'stay as they are')
    .replace('stay as the game has them','stay as they are').replace('The game’s own soft thud','The soft thud').replace('100% is the game’s own loudness','100% is the loudness they have now')
    .replace('or the stock GTA sound if Hit is unchanged too','or the sound it has now if Hit is unchanged too');
  const PACK_WAYS=[['game','The pack in my GTA V now','Reads the sound files your game uses right now'],['folder','Pick a folder','The folder of a sound pack on this PC'],
    ['files','Pick .rpf files or a .zip','WEAPONS_PLAYER.rpf, RESIDENT.rpf, or a zipped sound pack']];
  /* each refusal as one plain sentence with the next step; what the host said stays in the copyable detail. A code that is
     not here (a password, a pack that is still packed, unsafe names, another pack in the game) keeps the host's own sentence:
     it knows the reason. */
  const PACK_ERR={
    pack_not_found:'No sound pack was found there. Pick the folder or the files of the pack.',
    pack_not_sound:'This is not a gun or footstep sound pack. Pick one that has WEAPONS_PLAYER.rpf or RESIDENT.rpf.',
    pack_unreadable:'ModMaker could not read this sound pack. It may be damaged or made for another version of GTA V. Download it again, or pick another one.',
    pack_too_big:'This sound pack is too big to read. Pick only its WEAPONS_PLAYER.rpf and RESIDENT.rpf files.',
    zip_unsafe:'This .zip is not safe to open, so ModMaker left it alone. Get the pack from its maker again, or pick another one.',
    gta_not_found:'ModMaker could not find GTA V. Click Pick GTA V folder on the Build step, then try again.',
    engine_too_old:'This version of ModMaker cannot read sound packs yet. Update ModMaker, then try again.',
    game_not_read:'ModMaker needs a copy of your game’s own sounds first. Click Start from stock, then read the sound pack again.'};
  PACK_ERR.unknown_action=PACK_ERR.engine_too_old;
  function packErr(r,way){ const t=r&&!(r.code==='pack_not_found'&&way==='game'&&r.message)&&PACK_ERR[r.code]; if(!t) return r;
    return Object.assign({},r,{message:t,detail:[r.message].concat(r.detail||[]).filter(Boolean)}); }
  function baseHtml(){
    const b=base(), pack=isPack(), dis=UI.busy?'disabled':'', reading=baseReading()||(UI.busy==='read'&&UI.step!==5), list=a=>(a||[]).map(esc).join(', ');
    const pick=`<div class="snd-from" role="group" aria-label="What you start from"><button class="sn-sb${pack?'':' sel'}" id="snd-from-stock" aria-pressed="${!pack}" ${dis}>Start from stock</button><button class="sn-sb${pack?' sel':''}" id="snd-from-pack" aria-pressed="${pack}" aria-expanded="${UI.packOpen}" ${dis}>Read Sound Pack</button></div>`;
    const say=pack?`<div class="snd-base-t"><b>Base: ${esc(b.name||'your sound pack')}. Untouched sounds stay from this pack.</b>
        <small>${(b.archives||[]).length?`<span>From the pack: ${list(b.archives)}</span> `:''}${(b.stockArchives||[]).length?`<span>From your game: ${list(b.stockArchives)}</span>`:''}</small>
        ${(b.notes||[]).map(n=>`<small>${esc(n)}</small>`).join('')}<small>Switching back keeps your own edits and does not change your game.</small></div>
        <button class="sn-sb sn-sm" id="snd-base-stock" ${dis}>Switch back to stock base</button>`
      :`<div class="snd-base-t">${UI.baseNote?`<b>${esc(UI.baseNote)}</b>`:''}<small>${UI.baseNote?'Reading never changes your game.':ST.gameReady?'Base: your game’s own sounds.':'Your game’s sounds are not read yet. Start from stock reads a copy and never changes your game.'}</small>${(b.notes||[]).map(n=>`<small>${esc(n)}</small>`).join('')}</div>`;
    const panel=UI.packOpen?`<div class="snd-packs" id="snd-pack-panel" role="region" aria-label="Read Sound Pack"><p class="sn-lead">Load a finished sound pack, change one or two sounds, and keep the rest of it. Your game can keep the pack it has now.</p>
        <div class="sn-opts">${PACK_WAYS.map(([k,t,d])=>`<button class="sn-opt" id="snd-pack-${k}" data-way="${k}" ${dis}>${esc(t)}<small>${esc(d)}</small></button>`).join('')}<button class="sn-link" id="snd-pack-close" ${dis}>Close</button></div></div>`:'';
    const prog=reading?`<div class="snd-base-p"><span class="sn-busy"></span><span id="snd-base-msg" role="status">${esc(UI.msg||'Reading…')}</span><div class="sn-bar"><i id="snd-base-bar" style="width:${Math.round(100*(UI.pct||0))}%"></i></div></div>`:'';
    return `<div class="snd-base-row">${pick}${say}</div>${panel}${prog}`; }
  function paintBase(){ const box=el('snd-base'); if(!box) return;
    box.hidden=!ST.base||UI.noPack; if(box.hidden){ box.innerHTML=''; return; }
    box.classList.toggle('pack',isPack()); box.innerHTML=baseHtml();
    el('snd-from-stock').onclick=fromStock; el('snd-from-pack').onclick=()=>openPack(!UI.packOpen);
    const sw=el('snd-base-stock'); if(sw) sw.onclick=stockBase;
    const x=el('snd-pack-close'); if(x) x.onclick=()=>openPack(false);
    const p=el('snd-pack-panel'); if(p) p.onkeydown=e=>{ if(e.key==='Escape'&&!UI.busy){ e.preventDefault(); openPack(false); } };
    box.querySelectorAll('[data-way]').forEach(b=>b.onclick=()=>readPack(b.dataset.way)); }
  const focusOn=id=>{ const e=el(id); if(e) e.focus(); };
  function openPack(on){ UI.packOpen=on; paintBase(); focusOn(on?'snd-pack-game':'snd-from-pack'); }
  /* one slow thing at a time (a dropped video sets UI.busy without a new render, so the buttons can still look free) */
  function busyNow(){ if(UI.busy) toast('Still working on the last step. Try again in a moment.'); return !!UI.busy; }
  function startBusy(what,msg){ stopAudio(); showErr(null); UI.busy=what; UI.pct=0; UI.msg=msg; UI.baseNote=''; render(); }
  /* the base changed: nothing heard or built from the old one counts any more. The edits are the host's and stay. */
  async function newBase(b){ if(b) ST.base=b; UI.gameWav={}; UI.heard={}; UI.build=null; const s=await refresh(); if(!(s&&s.ok)) showErr(s); }
  async function readPack(way){
    if(busyNow()) return; let args={source:'game'}, r;
    startBusy('pack',way==='game'?'Reading the sound pack in your game…':'Waiting for your pick…');
    if(way!=='game'){ r=await run('pickPack',{kind:way}); if(r.ok&&!r.cancelled&&!(r.paths||[]).length) r={ok:true,cancelled:true};
      if(r.ok&&!r.cancelled){ args={source:'path',paths:r.paths}; UI.msg='Reading the sound pack…'; const m=el('snd-base-msg'); if(m) m.textContent=UI.msg; } }
    if(!r||(r.ok&&!r.cancelled)) r=await run('readPack',args);
    if(r.ok&&!r.cancelled) await newBase(r.base);
    UI.busy=''; if(r.code==='unknown_action'){ UI.noPack=true; UI.packOpen=false; }
    if(r.ok&&!r.cancelled) UI.packOpen=false;
    if(r.ok&&r.clean) UI.baseNote=r.message||'';   /* no pack in the game: its own sounds were read as the start */
    render(); if(r.cancelled||r.ok===false){ showErr(r.cancelled?null:packErr(r,way)); focusOn('snd-pack-'+way); return; }
    if(r.clean){ focusOn('snd-from-stock'); toast('Your game’s own sounds are ready.'); return; }
    focusOn('snd-from-pack'); toast((r.unsure?'The sounds from your game are loaded.':'Sound pack loaded.')+' Change what you want, the rest stays.'); }
  async function stockBase(){
    if(busyNow()) return false; startBusy('base','Switching back to stock…');
    const r=await run('useStockBase',{}); if(r.ok) await newBase(r.base);
    UI.busy=''; UI.packOpen=false; render(); if(!r.ok){ showErr(packErr(r)); return false; }
    focusOn('snd-from-stock'); toast('Back to the stock base. Your own edits are kept.'); return true; }
  /* Start from stock: leave the loaded pack, and read the game when that was never done */
  async function fromStock(){ if(busyNow()) return; UI.packOpen=false;
    const was=isPack(); if(was&&!await stockBase()) return;
    if(!ST.gameReady) await readGame(); else if(!was){ paintBase(); toast('You start from your game’s own sounds.'); } focusOn('snd-from-stock'); }

  /* ------------------------------------------------------------ helpers */
  const P=()=>ST.project;
  const hitTiles=()=>ST.hitTiles||[];
  function hitTile(id){ return hitTiles().find(t=>t.id===id)||null; }
  function isHit(id){ return !!hitTile(id); }
  /* soundadd: a reload slot per gun group, shown under its group's tile. 1.8.5: the host sends no reload tiles (a pack
     can't change reloads), so none is shown or counted; an older project keeps its reload sounds, unseen */
  const reloadTiles=()=>ST.reloadTiles||[];
  function reloadTile(id){ return reloadTiles().find(t=>t.id===id)||null; }
  function reloadOf(gid){ return reloadTiles().find(t=>t.group===gid)||null; }
  function isReload(id){ return !!reloadTile(id); }
  /* a gun type, a reload or a hit slot: all have {id,label,line,guns} and one sound in project.groups[id] */
  function group(id){ return (ST.groups||[]).find(g=>g.id===id)||reloadTile(id)||hitTile(id); }
  function tile(id){ return id===FEET?ST.footstepTile:group(id); }
  /* every tile of the checklist, in the order shown: each gun type then its reload, Footsteps, Hit, Headshot */
  function slotTiles(){ const out=[]; for(const g of ST.groups||[]){ out.push(g); const r=reloadOf(g.id); if(r) out.push(r); }
    return out.concat([Object.assign({id:FEET,label:'Footsteps',line:''},ST.footstepTile||{},{id:FEET})],hitTiles()); }
  function slotIds(){ return slotTiles().map(t=>t.id); }
  /* Headshot not set but Hit set: a head hit plays the Hit sound (decision 8) */
  function usesHit(id){ const t=hitTile(id), base=hitTiles().find(x=>!x.optional); return !!t&&!!t.optional&&!made()[id]&&!!base&&!!made()[base.id]; }
  const hitWord=k=>(ST.hitWords||{})[k]||{usesHit:'Uses your Hit sound',stock:'Stock GTA (unchanged)',presetsTitle:'Hit sound presets'}[k];
  const unset=id=>fromPack(id)?unchanged(id):hitWord('stock');
  const optTag=t=>t&&t.optional?' <small class="sn-subtag">optional</small>':'';
  /* 1.7.6 Beta (Jay, Dec 14): the shared badge + note (beta-badge.js) on the Sound tab, the title row, and the Hit / Headshot tiles and panel */
  const betaTag=()=>window.MMBeta?' '+window.MMBeta.badgeHtml():'';
  const betaNote=()=>window.MMBeta?' '+window.MMBeta.noteHtml():'';
  function sound(id){ return (P().sounds||[]).find(s=>s.id===id)||null; }
  function G(gid){ return (P().groups||{})[gid]||null; }                 /* {layers, fx, style} */
  function made(){ return P().made||{}; }
  function madeCount(){ const m=made(); return slotIds().filter(k=>m[k]).length; }
  function styleLabel(id){ const s=(ST.styles||[]).find(x=>x.id===id); return s?s.label:'Custom'; }
  function gunList(g){ return (g.guns||[]).join(' · '); }
  function sec(t){ return (Math.round(t*100)/100).toFixed(2)+' s'; }
  /* 1.9.3: a place in a song, 3:05.0 (a second decimal only when there is one), and what a customer types for it */
  function clock(t){ const c=Math.round(t*100), m=Math.floor(c/6000), r=c%6000; return m+':'+String(Math.floor(r/100)).padStart(2,'0')+'.'+(r%10?String(r%100).padStart(2,'0'):Math.floor(r%100/10)); }
  function clockIn(v){ const m=/^\s*(?:(\d{1,3}):)?(\d{1,4}(?:[.,]\d+)?)\s*$/.exec(String(v)); return m?(+(m[1]||0))*60+parseFloat(m[2].replace(',','.')):null; }
  function usesText(gid){
    if(gid===FEET){ const v=P().footsteps, fg=G(FEET); if(P().footstepsOn===false) return '';
      const nm=fg?fg.layers.map(l=>{ const s=sound(l.sound); return s?s.label:'?'; }).join(' + '):'';
      return [nm,v===100?'':'Loudness '+v+'%'].filter(Boolean).join(' · '); }
    const g=G(gid); if(!g) return '';
    const names=g.layers.map(l=>{ const s=sound(l.sound); return s?s.label:'?'; });
    return names.join(' + ')+(g.style&&g.style!=='original'?' · '+styleLabel(g.style):'');
  }
  function stopAudio(){ UI.token++; if(UI.audio){ try{ UI.audio.pause(); }catch(e){} UI.audio=null; } const was=UI.playing; UI.playing=null; if(was) paintPlay(); }
  /* play: a button toggles; restart (auto-play) always starts over. Anything already playing stops first, so sounds
     never stack, and a slow render that finishes after a newer request is dropped. */
  async function play(key,getUrl,restart){
    if(UI.playing===key&&!restart){ stopAudio(); return; }
    stopAudio(); const tok=UI.token; UI.playing=key; paintPlay();
    const got=await getUrl(), url=got&&got.wav||got; if(tok!==UI.token) return;
    if(!url){ UI.playing=null; paintPlay(); return; }
    const a=new Audio(url); if(got.gainDb) a.volume=Math.pow(10,got.gainDb/20); UI.audio=a; a.onended=()=>{ if(UI.audio===a){ UI.audio=null; UI.playing=null; paintPlay(); } };
    a.play().catch(()=>{ if(UI.audio===a){ UI.playing=null; paintPlay(); } });
  }
  function paintPlay(){ if(!root) return; root.querySelectorAll('[data-play]').forEach(b=>{ const on=b.dataset.play===UI.playing; b.classList.toggle('go',on); b.innerHTML=on?'■ Stop':(b.dataset.label||'▶ Play'); }); }
  const playBtn=(key,label,aria)=>`<button class="sn-sb sn-sm" data-play="${esc(key)}" data-label="${esc(label||'▶ Play')}"${aria?` aria-label="${esc(aria)}"`:''}>${esc(label||'▶ Play')}</button>`;
  /* over = unsaved {fx} to hear (a style chip's ▶, "Play original") without changing the project */
  async function groupUrl(gid,over){ const at=UI.rev, r=await run('renderGroup',Object.assign({group:gid,audio:true},over||{})); showErr(r); if(r.ok&&!over&&at===UI.rev){ UI.info[gid]=r; paintInfo(gid); } return r.ok?r.wav:null; }
  /* game = the footsteps with nothing changed (the loaded pack's, else the game's), even when this project has a footstep
     sound of its own. Without it: what the pack you build will hold (switch, slider and your own sound together).
     1.9.1: 200% is played at full level and the rest as much softer as it is in the game (gainDb), so the slider is heard.
     alone = at full level too: next to your own sound in Edit, which is played without the slider. */
  async function feetUrl(v,game,alone){ const r=await run('previewFootsteps',game?{loudness:v,sound:false}:{loudness:v,mine:true}); showErr(r); heard(FEET,r); return r.ok?{wav:r.wav,gainDb:alone?0:r.gainDb}:null; }
  async function soundUrl(sid){ const r=await run('render',{id:sid,audio:true}); showErr(r); return r.ok?r.wav:null; }
  async function gameUrl(gid){ if(UI.gameWav[gid]) return UI.gameWav[gid]; const r=await run('previewGame',{group:gid,slot:'close'}); showErr(r); heard(gid,r); if(r.ok) UI.gameWav[gid]=r.wav; return r.ok?r.wav:null; }
  /* FULL SHOT (soundadd): your sound + the click and echo tail of the loaded pack or of your game copy, mixed by the host */
  function isGun(id){ return (ST.groups||[]).some(g=>g.id===id); }
  async function fullUrl(gid){ const r=await run('previewFull',{group:gid}); showErr(r); heard(gid,r); return r.ok?r.wav:null; }
  function wirePlays(c){ c.querySelectorAll('[data-play]').forEach(b=>b.onclick=()=>{ const k=b.dataset.play, id=k.slice(2);
    if(k.startsWith('s:')) play(k,()=>soundUrl(id));
    else if(k.startsWith('G:')||k.startsWith('M:')) play(k,()=>groupUrl(id));
    else if(k.startsWith('y:')){ const [gid,sty]=id.split('|'), st=(ST.styles||[]).find(x=>x.id===sty); play(k,()=>groupUrl(gid,{fx:st?st.fx:{}})); }
    else if(k.startsWith('o:')) play(k,()=>groupUrl(id,{fx:ST.fxDefaults||{}}));
    else if(k.startsWith('g:')) play(k,()=>gameUrl(id));
    else if(k.startsWith('F:')) play(k,()=>fullUrl(id));
    else if(k==='f:alone') play(k,()=>feetUrl(feetCfg().default,true,true));
    else if(k.startsWith('f:')) play(k,()=>id==='cur'?feetUrl(P().footsteps):feetUrl(+id,true));
    else if(k.startsWith('p:')) play(k,async()=>{ const r=await run('previewStarter',{preset:id}); showErr(r); return r.ok?r.wav:null; });
    else if(k.startsWith('d:')) play(k,async()=>{ const r=await run('previewDrum',{preset:id}); showErr(r); return r.ok?r.wav:null; });
    else if(k.startsWith('h:')) play(k,async()=>{ const r=await run('previewHit',{preset:id}); showErr(r); return r.ok?r.wav:null; });
    else if(k.startsWith('k:')) play(k,async()=>{ const r=await run('previewStock',{bank:id}); showErr(r); return r.ok?r.wav:null; }); }); }
  /* auto-play after a slider is RELEASED (decision 5): debounced so held arrow keys don't fire a burst */
  let apTimer=null;
  function autoPlay(feet){
    /* revsound F7: not while the pack is building or the game is being read. The host does one slow thing at a
       time, so this preview would wait, then fail with "Still working on the last step" for a click nobody made. */
    if(!UI.autoPlay||UI.busy) return; clearTimeout(apTimer);
    apTimer=setTimeout(()=>{ const gid=UI.group;
      /* revsound F8: footsteps are heard from the buyer's game copy. Before "Read my game" there is nothing to
         play, and every slider release showed "Read your game first to hear its footsteps". The panel says that
         already, next to the Read my game button; the Play buttons still answer with the message. */
      if(feet||gid===FEET){ if(canHear(FEET)) play('f:cur',()=>feetUrl(P().footsteps),true); }   /* the footsteps slider (step 2 or Build) */
      else if(gid&&G(gid)) play('G:'+gid,()=>groupUrl(gid),true); },140);
  }
  /* 1.9.1: with the switch off nothing is played, and what the Edit step says must still be about the sound as it is now */
  function saidAgain(){ if(!UI.autoPlay&&!UI.busy) groupInfo(UI.group); }
  const autoToggle=()=>`<label class="sn-toggle sn-auto"><input type="checkbox" id="snd-auto" ${UI.autoPlay?'checked':''}><span>Auto-play on release <small>Hear your change as soon as you let go of a slider</small></span></label>`;
  function wireAuto(){ const a=el('snd-auto'); if(a) a.onchange=e=>{ UI.autoPlay=e.target.checked; try{ localStorage.setItem('mm.sound.autoplay',UI.autoPlay?'1':'0'); }catch(x){} if(!UI.autoPlay) clearTimeout(apTimer); }; }

  /* ------------------------------------------------------------ shell */
  function shell(){
    root=document.createElement('div'); root.id='snd'; root.hidden=true;
    root.innerHTML=`
      <div class="snd-top">
        <span class="snd-badge" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/></svg></span>
        <div class="snd-title"><h2>Sound pack${betaNote()}</h2><p>Gunshots, footsteps and hit sounds for FiveM and GTA V. Packs go into your game’s own sound files; ModMaker keeps the originals.</p></div>
        <input class="snd-name" id="snd-name" maxlength="60" aria-label="Pack name" placeholder="My sound pack">
        <button class="sn-sb" id="snd-open">Open</button><button class="sn-sb" id="snd-save">Save</button>
      </div>
      <ol class="snd-steps" id="snd-steps" aria-label="Steps"></ol>
      <div class="snd-err" id="snd-err" role="alert" hidden><div class="sn-t"></div><button class="sn-sb sn-sm" id="snd-err-copy">Copy</button><button class="sn-x" id="snd-err-x" aria-label="Dismiss">×</button></div>
      <section class="snd-base" id="snd-base" aria-label="What you start from" hidden></section>
      <section class="snd-card" id="snd-card" aria-live="polite"></section>
      <div class="snd-nav"><button class="sn-sb big" id="snd-back">Back</button><span class="snd-sum" id="snd-sum"></span><button class="sn-sb big go" id="snd-next">Next</button></div>
      <div class="snd-toast" id="snd-toast" role="status" aria-live="polite"></div>`;
    const main=document.querySelector('.main');
    if(main&&main.parentNode) main.parentNode.insertBefore(root,main.nextSibling); else document.body.appendChild(root);
    el('snd-err-copy').onclick=copyErr; el('snd-err-x').onclick=()=>{ el('snd-err').hidden=true; };
    el('snd-back').onclick=()=>go(prevStep(UI.step)); el('snd-next').onclick=()=>go(nextStep(UI.step));
    el('snd-name').onchange=async e=>{ const r=await run('setProject',{name:e.target.value}); if(r.ok) ST.project=r.project; };
    el('snd-save').onclick=async()=>{ const r=await api.saveProjectAs(); const done=r&&r.pending?await new Promise(res=>{ waiting[r.job]=res; }):r; showErr(done); if(done&&done.ok){ ST.project=done.project; summary(); toast('Saved as '+((ST.project.path||'').split(/[\\/]/).pop()||(ST.project.name||'My sound pack')+'.mmsound'));
      if((done.notes||[]).length) showErr({ok:false,code:'note',message:done.notes[0]}); } };
    el('snd-open').onclick=async()=>{ const r=await api.openProject(); const done=r&&r.pending?await new Promise(res=>{ waiting[r.job]=res; }):r; showErr(done);
      if(done&&done.ok){ ST.project=done.project; UI.group=null; UI.layer=0; UI.pickFor=0; UI.peaks={}; UI.view={}; UI.close=null; UI.loaded=null; UI.info={}; UI.build=null; if(done.base) await newBase(done.base); go(1); if(done.notes&&done.notes.length) showErr({ok:false,code:'project_notes',message:done.notes[0],detail:done.notes.slice(1)}); } };
  }
  /* footsteps have no "add a sound" + "edit" pair: their one panel is step 2 and step 3 is skipped */
  /* t3 (item 15): footsteps skip Edit only while they have no sound of their own */
  const feetNoSound=()=>UI.group===FEET&&!G(FEET);
  function nextStep(n){ return feetNoSound()&&n===2?4:n+1; }
  function prevStep(n){ return feetNoSound()&&n===4?2:n-1; }
  function canGo(n){
    if(n<=1) return true;
    if(n===2) return !!UI.group;
    if(n===3) return !!UI.group&&!!G(UI.group);
    return madeCount()>0||n===5;
  }
  function go(n){
    n=Math.max(1,Math.min(5,n)); if(!canGo(n)) return;
    stopAudio(); UI.step=n; if(n!==2) UI.pickFor=0;
    render();
    const c=el('snd-card'); if(c) c.scrollTop=0;
  }
  function rail(){
    el('snd-steps').innerHTML=STEPS.map((t,i)=>{ const n=i+1, cls=n===UI.step?'on':(n<UI.step||(n===1&&UI.group))?'done':'';
      return `<li class="${cls}"><button data-go="${n}" ${canGo(n)?'':'disabled'} aria-current="${n===UI.step?'step':'false'}"><b>${n<UI.step?'✓':n}</b><span>${t}</span></button></li>`; }).join('');
    el('snd-steps').querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>go(+b.dataset.go));
  }
  function summary(){
    const k=madeCount(), n=(P().sounds||[]).length;
    el('snd-sum').textContent=k?`${k} of ${slotIds().length} made · ${n} sound${n!==1?'s':''} in this project${P().dirty?' · not saved':' · saved'}`:'Nothing changed yet. Pick a group to start.';
    el('snd-back').disabled=UI.step===1; const nx=el('snd-next'); nx.hidden=UI.step===5; nx.disabled=!canGo(nextStep(UI.step));
    el('snd-name').value=P().name||'';
  }
  function render(){ if(!root||!ST) return; rail(); summary(); paintBase(); const c=el('snd-card'); [step1,step2,step3,step4,step5][UI.step-1](c); paintPlay(); wireAuto();
    window.MMSoundTool.hooks.forEach(f=>{ try{ f(UI.step,c); }catch(e){ console.error(e); } }); }
  async function setGroup(args){ const a=Object.assign({group:UI.group},args), r=await run('setGroup',a); showErr(r); if(r.ok){ ST.project=r.project; delete UI.info[a.group]; summary(); } return r; }

  /* ------------------------------------------------------------ 1 Pick (wording + layout: the approved mockup) */
  function step1(c){
    const m=made(), ft=ST.footstepTile||{id:FEET,label:'Footsteps',line:'Applies to every footstep',text:''};
    const tile=(id,label,line,small,cls,tag)=>`<button class="sn-tile sn-type${cls||''}${UI.group===id?' sel':''}" data-g="${esc(id)}">${m[id]?'<span class="sn-mark" aria-label="Changed">●</span>':''}<b>${esc(label)}${tag||''}</b><span class="sn-line">${esc(line)}</span><small title="${esc(small)}">${esc(small)}</small></button>`;
    const hits=hitTiles(), rels=reloadTiles();
    /* each gun type's column: its shot tile, then its reload tile right under it (soundadd) */
    const gcol=g=>{ const r=reloadOf(g.id), shot=tile(g.id,g.label,g.line,(g.guns||[]).join(', '));
      return r?`<div class="sn-gcol">${shot}${tile(r.id,r.label,r.line,(r.guns||[]).join(', '),' sn-reload sn-sub',betaTag()+optTag(r))}</div>`:shot; };
    const tiles=(ST.groups||[]).map(gcol).join('')+tile(FEET,ft.label,ft.line,kept(ft.text),' sn-feet')
      +hits.map(t=>tile(t.id,t.label,t.line,(t.guns||[]).join(', '),' sn-hit'+(t.optional?' sn-sub':''),betaTag()+optTag(t))).join('');
    const what=[rels.length?'one of the 3 gun groups or its reload':'one of the 3 gun groups','footsteps'].concat(hits.length?['the hit sound']:[]);
    c.innerHTML=`<h3>Pick a group</h3><p class="sn-lead">Choose what you want to change: ${what.slice(0,-1).join(', ')}, or ${what[what.length-1]}. A sound you set goes on every gun in that group. Groups with a dot already have a new sound.</p>
      <div class="sn-tiles sn-types${hits.length||rels.length?' sn-six':''}${rels.length?' sn-withrel':''}">${tiles}</div>
      <p class="sn-note">${esc(kept(ST.leftAloneNote))}</p>`;
    c.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{ UI.group=b.dataset.g; UI.layer=0; UI.pickFor=0; go(2); });
  }

  /* ------------------------------------------------------------ 2 Add a sound (or the footsteps panel) */
  const ICON_UP='<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M7 9l5-5 5 5M4 20h16"/></svg>';
  function readBox(text){ return `<div class="sn-status"><span class="sn-dot warn"></span><span style="flex:1;min-width:0">${esc(text)}</span><button class="sn-sb sn-sm go" id="snd-read2">${UI.busy==='read'?'<span class="sn-busy"></span> Reading…':'Read my game'}</button></div>`; }
  function step2(c){
    const feet=UI.group===FEET;
    const g=feet?feetTile():group(UI.group), cur=G(UI.group), first=cur&&sound(cur.layers[0].sound), forLayer2=UI.pickFor===1&&!!cur, hit=isHit(UI.group), rl=isReload(UI.group);
    const mine=P().sounds||[], inUse=id=>!!cur&&cur.layers.some(l=>l.sound===id);
    const chip=(label,key,attr,id,extra)=>`<span class="sn-chip${extra||''}">${esc(label)} ${playBtn(key,'▶')}<button class="sn-sb sn-sm" ${attr}="${esc(id)}">Use</button></span>`;
    const head=(forLayer2?`<div class="sn-status sn-picking"><span class="sn-dot ok"></span><span style="flex:1;min-width:0">Picking the <b>second layer</b> for ${esc(g.label)}. It is blended with ${esc(first?first.label:'the first sound')}.</span><button class="sn-link" id="snd-lcancel">Cancel</button></div>`:'')
      +(feet&&!forLayer2?feetSection():'')+`<h3>${esc(g.label)}${forLayer2?': add a second layer':feet?': your own footstep sound':': add a sound'}${hit||rl?betaNote():''}</h3><p class="sn-lead">${esc(g.line||'')} (${esc((g.guns||[]).join(', '))}). ${hit?'Drop a sound or video file or paste a YouTube link, pick a hit sound preset, or use any other sound below.':rl?'Drop a sound or video file or paste a YouTube link, or pick any sound below: a stock GTA sound, a drum, a ModMaker sound or one of your sounds.':'Every gun in this group, whoever fires it, gets the same sound. Drop a sound or video file, paste a YouTube link, pick a stock GTA sound, or start from a ModMaker sound.'}</p>`;
    /* a reload slot: the plain note and the limits (which other guns share it), like the hit box but without presets */
    const relBox=rl?`<div class="sn-section sn-hitbox sn-relbox"><p class="sn-note">${esc(kept(g.note))}</p><p class="sn-note sn-limits">${esc(kept(g.limits))}</p>${!cur?`<p class="sn-note sn-fallback">${esc(g.label)}: ${esc(unset(g.id))}</p>`:''}</div>`:'';
    /* Hit / Headshot: the presets box under the tabs, with the plain note, the limits, and what an unset Headshot plays */
    const hitBox=hit?`<div class="sn-section sn-hitbox"><h4>${esc(hitWord('presetsTitle'))}</h4><div class="sn-chips">${(ST.hitPresets||[]).map(h=>chip(h.label,'h:'+h.id,'data-hit',h.id)).join('')}</div>
        <p class="sn-note">${esc(kept(g.note))}</p><p class="sn-note sn-limits">${esc(kept(g.limits))}</p>${g.optional&&!cur?`<p class="sn-note sn-fallback">${esc(g.label)}: ${usesHit(g.id)?'uses your Hit sound':esc(unset(g.id))}</p>`:''}</div>`:'';
    const tabs=`<div class="sn-tabs" role="tablist" aria-label="Where the sound comes from">${SRC.map(([k,t])=>`<button role="tab" class="sn-tab${UI.src===k?' sel':''}" data-src="${k}" aria-selected="${UI.src===k}">${t}${k==='mine'&&mine.length?' <small>'+mine.length+'</small>':''}</button>`).join('')}</div>`;
    let body='';
    if(UI.src==='stock'){
      body='<h4>Start from a stock GTA gun sound</h4>';
      if(!ST.gameReady) body+=readBox('GTA sounds come from your own game. ModMaker reads a copy from your GTA V folder and never changes it.');
      else { const fams=[]; for(const s of ST.stock||[]){ let f=fams.find(x=>x.id===s.family); if(!f) fams.push(f={id:s.family,label:s.familyLabel,items:[]}); f.items.push(s); }
        body+=fams.map(f=>`<div class="sn-fam"><h5>${esc(f.label)}</h5><div class="sn-chips">${f.items.map(s=>chip(s.label,'k:'+s.id,'data-stock',s.id)).join('')}</div></div>`).join(''); }
      body+=`<p class="sn-note">Any stock sound can go on any group, for example the heavy rifle shot on every pistol. Read from your own GTA V copy; packs keep only your edit, never the game’s files.</p>`; }
    else if(UI.src==='drums') body=`<h4>Drum presets</h4><div class="sn-chips">${(ST.drums||[]).map(d=>chip(d.label,'d:'+d.id,'data-drum',d.id)).join('')}</div><p class="sn-note">Built-in drums made by ModMaker, free to use. Edit them like any other sound, or layer one under a gunshot.</p>`;
    else if(UI.src==='mm') body=`<h4>Start from a ModMaker sound</h4><div class="sn-chips">${(ST.starters||[]).map(s=>chip(s.label,'p:'+s.id,'data-starter',s.id)).join('')}</div><p class="sn-note">Made by ModMaker, free to use in your packs.</p>`;
    else body=mine.length?`<h4>Your sounds</h4><div class="sn-chips">${mine.map(s=>`<span class="sn-chip${inUse(s.id)?' sel':''}">${esc(s.label)} <small>${sec(s.seconds)}</small> ${playBtn('s:'+s.id,'▶')}<button class="sn-sb sn-sm" data-use="${esc(s.id)}">${inUse(s.id)?'Using':'Use'}</button></span>`).join('')}</div>`
      :'<p class="sn-note">No sounds yet. Import one, or pick a stock sound or drum preset.</p>';
    c.innerHTML=`${head}
      ${cur&&!forLayer2?`<div class="sn-status" style="margin-bottom:14px"><span class="sn-dot ok"></span><span style="flex:1;min-width:0">Using <b>${esc(feet?cur.layers.map(l=>{ const so=sound(l.sound); return so?so.label:'?'; }).join(' + '):usesText(UI.group))}</b></span>${playBtn(feet?'f:cur':'G:'+UI.group)}<button class="sn-sb sn-sm" id="snd-edit-cur">Edit</button><button class="sn-link" id="snd-unset">${fromPack(UI.group)?'Use the pack’s sound':"Use the game's sound"}</button></div>`:''}
      ${dropHtml()}
      ${tabs}${hitBox}${relBox}<div class="sn-srcbody" role="tabpanel">${body}</div>
      ${g.sharedText?`<p class="sn-note">${esc(kept(g.sharedText))}</p>`:''}`;
    c.querySelectorAll('[data-src]').forEach(b=>b.onclick=()=>{ stopAudio(); UI.src=b.dataset.src; render(); const t=root.querySelector('[data-src="'+UI.src+'"]'); if(t) t.focus(); });
    c.querySelectorAll('[data-use]').forEach(b=>b.onclick=()=>use(b.dataset.use));
    c.querySelectorAll('[data-starter]').forEach(b=>b.onclick=async()=>{ const at=here(); busyBtn(b); afterAdd(askedAt(await run('addStarter',{preset:b.dataset.starter}),at)); });
    c.querySelectorAll('[data-drum]').forEach(b=>b.onclick=async()=>{ const at=here(); busyBtn(b); afterAdd(askedAt(await run('addDrum',{preset:b.dataset.drum}),at)); });
    c.querySelectorAll('[data-hit]').forEach(b=>b.onclick=async()=>{ const at=here(); busyBtn(b); afterAdd(askedAt(await run('addHit',{preset:b.dataset.hit}),at)); });
    c.querySelectorAll('[data-stock]').forEach(b=>b.onclick=async()=>{ const at=here(); busyBtn(b); afterAdd(askedAt(await run('addStock',{bank:b.dataset.stock}),at)); });
    wirePlays(c); if(feet&&!forLayer2) wireFeetSection();
    const lc=el('snd-lcancel'); if(lc) lc.onclick=()=>{ UI.pickFor=0; go(3); };
    const eu=el('snd-edit-cur'); if(eu) eu.onclick=()=>go(3);
    const un=el('snd-unset'); if(un) un.onclick=async()=>{ const r=await run('clearGroup',{group:UI.group}); showErr(r); if(r.ok){ ST.project=r.project; render(); } };
    const rg=el('snd-read2'); if(rg) rg.onclick=readGame;
    const br=el('snd-browse'); if(br) br.onclick=async e=>{ if(baseReading()){ busyNow(); return; } const at=here(); busyBtn(e.currentTarget); const r=await api.pickAudio();
      if(r&&r.pending){ dropBusy('Opening…'); } const done=r&&r.pending?await new Promise(res=>{ waiting[r.job]=res; }):r; UI.busy=''; if(done&&done.code==='cancelled') done.cancelled=true; afterAdd(askedAt(done,at)); };
    const d=el('snd-drop'); if(d){
      d.ondragover=e=>{ e.preventDefault(); d.classList.add('over'); }; d.ondragleave=()=>d.classList.remove('over');
      d.ondrop=async e=>{ e.preventDefault(); d.classList.remove('over'); const dt=e.dataTransfer; const f=dt&&dt.files&&dt.files[0];
        if(!f){ const t=dt&&((dt.getData&&(dt.getData('text/uri-list')||dt.getData('text/plain')))||''); if(t) getLink(String(t).split(/\r?\n/).find(x=>x&&x[0]!=='#')||''); return; }
        dropFile(f); };
      /* t3audio: a link pasted while the drop zone (not the link box) has focus goes the same way */
      d.addEventListener('paste',e=>{ if(e.target&&e.target.id==='snd-link') return; const t=e.clipboardData&&e.clipboardData.getData('text'); if(t){ e.preventDefault(); getLink(t); } });
    }
    const lk=el('snd-link'), lg=el('snd-link-go');
    if(lk){ lk.onkeydown=e=>{ if(e.key==='Enter'){ e.preventDefault(); getLink(lk.value); } }; lk.oninput=()=>{ UI.link=lk.value; }; }
    if(lg) lg.onclick=()=>getLink(lk?lk.value:'');
  }
  /* t3audio (Jay, Dec 17 2026): one drop zone for every kind of audio. Sound files, videos (the bundled FFmpeg takes
     the sound out) and a pasted YouTube link (yt-dlp, ported from claude/ytsound) all end in the same Edit step. */
  const VIDEO_EXT=/\.(mp4|mov|mkv|webm|avi|m4v)$/i, ANY_EXT=/\.(wav|wave|mp3|ogg|oga|opus|flac|m4a|aac|mp4|mov|mkv|webm|avi|m4v)$/i;
  const FORMATS_LINE='ModMaker reads WAV, MP3, OGG, OPUS, FLAC, M4A and AAC sounds, and MP4, MOV, MKV, WEBM and AVI videos.';
  function dropHtml(){ const L=ST.limits||{};
    return `<div class="sn-drop" id="snd-drop" tabindex="0" aria-label="Drop a sound or video file, or paste a YouTube link"><span class="sn-dropic" aria-hidden="true">${ICON_UP}</span><b>Drop a sound or video file here</b>`
      +`<span class="sn-formats">WAV, MP3, OGG, OPUS, FLAC, M4A or AAC${betaTag()}</span><span class="sn-formats sn-vidfmt">Video: MP4, MOV, MKV, WEBM or AVI, or a YouTube link${betaTag()}</span>`
      +`<span>Whole songs and videos up to ${L.maxVideoMinutes||10} minutes. After it loads, you pick the part to use, up to ${L.maxOutSeconds} seconds.</span>`
      +`<div class="sn-linkrow"><input type="url" id="snd-link" placeholder="…or paste a YouTube link" aria-label="YouTube link" value="${esc(UI.link||'')}" spellcheck="false" autocomplete="off"><button class="sn-sb" id="snd-link-go">Get sound</button></div>`
      +`<button class="sn-sb go" id="snd-browse">Browse…</button><small class="sn-rights">Only use audio you have the rights to.</small></div>`; }
  /* busy look inside the drop zone: the job's own progress text + bar (onEvent fills them while UI.busy) and Stop */
  function dropBusy(text){ const d=el('snd-drop'); if(!d) return; UI.busy='media'; UI.pct=0;
    d.innerHTML=`<span class="sn-busy"></span><b id="snd-busy-msg">${esc(text)}</b><div class="sn-bar sn-dropbar"><i id="snd-bar" style="width:0%"></i></div><button class="sn-link" id="snd-media-stop">Stop</button>`;
    const st=el('snd-media-stop'); if(st) st.onclick=()=>{ st.disabled=true; api.call('mediaCancel',{}); }; }
  async function dropFile(f){ if(baseReading()){ busyNow(); return; } const at=here();
    const L=ST.limits||{}, vid=VIDEO_EXT.test(f.name), cap=(vid?(L.maxVideoDropMB||100):(L.maxDropMB||100))*1024*1024;
    if(!ANY_EXT.test(f.name)){ showErr({ok:false,code:'audio_type',message:'This file is not a sound or video ModMaker can read. '+FORMATS_LINE,detail:[f.name]}); return; }
    if(!f.size){ showErr({ok:false,code:'audio_empty',message:'That file is empty.',detail:[f.name]}); return; }
    if(f.size>cap){ showErr(vid?{ok:false,code:'video_too_big_drop',message:`This video is too big to drop here (over ${Math.round(cap/1048576)} MB). Use Browse… to pick it instead.`,detail:[f.name]}
      :{ok:false,code:'audio_too_big',message:`This file is too big to drop here (over ${Math.round(cap/1048576)} MB). Use Browse… to pick it instead.`,detail:[f.name]}); return; }
    showErr(null); dropBusy('Opening '+f.name+'…');
    const b64=await new Promise(res=>{ const rd=new FileReader(); rd.onload=()=>res(String(rd.result).split(',')[1]||''); rd.onerror=()=>res(''); rd.readAsDataURL(f); });
    const r=await run('addData',{name:f.name,b64}); UI.busy=''; if(r&&r.code==='cancelled') r.cancelled=true; afterAdd(askedAt(r,at)); }
  async function getLink(text){ if(baseReading()){ busyNow(); return; } const at=here();
    const t=String(text||'').trim(); if(!t){ showErr({ok:false,code:'bad_link',message:'Paste a YouTube link first.'}); return; }
    UI.link=t; showErr(null); dropBusy('Checking the link…');
    const r=await run('addLink',{url:t}); UI.busy='';
    if(r&&r.ok) UI.link=''; if(r&&r.code==='cancelled') r.cancelled=true;
    afterAdd(askedAt(r,at)); }
  function busyBtn(b){ if(b){ b.disabled=true; b.innerHTML='<span class="sn-busy"></span>'; } }
  /* soundadd (Jay, Dec 15 2026): OGG, FLAC and M4A besides WAV and MP3. Windows reads MP3, FLAC and M4A. An OGG
     Windows can't read comes back as decode_in_page with its bytes: the app's own web engine (Qt WebEngine reads
     Vorbis and Opus) decodes it here, mixes it to one channel and sends it again as a 32-bit float WAV. Nothing
     leaves the PC. tests/helpers/soundadd_page_decode.py runs this block (between the markers) in the app's web engine. */
  /* soundadd-decode:begin */
    const PAGE_RATE=48000;
  const fmtName=n=>{ const m=/\.(\w+)$/.exec(String(n||'')); const x=m?m[1].toLowerCase():''; return {oga:'OGG',opus:'OGG',wave:'WAV'}[x]||(x?x.toUpperCase():'sound'); };
  function b64Buf(b64){ const s=atob(b64), u=new Uint8Array(s.length); for(let i=0;i<s.length;i++) u[i]=s.charCodeAt(i); return u.buffer; }
  function floatWavB64(x,rate){ const N=x.length, buf=new ArrayBuffer(44+N*4), v=new DataView(buf); const w=(o,t)=>{ for(let i=0;i<t.length;i++) v.setUint8(o+i,t.charCodeAt(i)); };
    w(0,'RIFF'); v.setUint32(4,36+N*4,true); w(8,'WAVE'); w(12,'fmt '); v.setUint32(16,16,true); v.setUint16(20,3,true); v.setUint16(22,1,true); v.setUint32(24,rate,true); v.setUint32(28,rate*4,true); v.setUint16(32,4,true); v.setUint16(34,32,true); w(36,'data'); v.setUint32(40,N*4,true);
    for(let i=0;i<N;i++) v.setFloat32(44+i*4,x[i],true);
    let bin=''; const u=new Uint8Array(buf); for(let i=0;i<u.length;i+=8192) bin+=String.fromCharCode.apply(null,u.subarray(i,i+8192)); return btoa(bin); }
  /* 1.9.3: a whole song (over 30 seconds) goes back as 16 bits, made a piece at a time so the window stays awake */
  async function songWavB64(ab,n){ const ch=ab.numberOfChannels, d=[], rate=ab.sampleRate, P=3*(1<<18), rest=()=>new Promise(r=>setTimeout(r,0)); for(let c=0;c<ch;c++) d.push(ab.getChannelData(c));
    const head=new Uint8Array(44), v=new DataView(head.buffer), w=(o,t)=>{ for(let i=0;i<t.length;i++) head[o+i]=t.charCodeAt(i); };
    w(0,'RIFF'); v.setUint32(4,36+n*2,true); w(8,'WAVE'); w(12,'fmt '); v.setUint32(16,16,true); v.setUint16(20,1,true); v.setUint16(22,1,true); v.setUint32(24,rate,true); v.setUint32(28,rate*2,true); v.setUint16(32,2,true); v.setUint16(34,16,true); w(36,'data'); v.setUint32(40,n*2,true);
    /* pieces of a whole number of 3 bytes, so their base64 can simply be joined: 22 samples complete the 44 bytes of the head */
    const out=[]; let at=0;
    while(at<n||!out.length){ const first=!out.length, k=Math.min(n-at,first?P-22:P), u=new Uint8Array((first?44:0)+k*2), o=first?44:0, s=new DataView(u.buffer); if(first) u.set(head);
      for(let i=0;i<k;i++){ let x=0; for(let c=0;c<ch;c++) x+=d[c][at+i]; x/=ch; s.setInt16(o+i*2,Math.round(Math.max(-1,Math.min(1,x))*32767),true); }
      let bin=''; for(let i=0;i<u.length;i+=8192) bin+=String.fromCharCode.apply(null,u.subarray(i,i+8192)); out.push(btoa(bin)); at+=k; await rest(); }
    return out.join(''); }
  /* the decoded sound, one channel, cut just past the import limit so the host still says that it is longer */
  async function pageDecode(b64,maxSec){
    const AC=window.OfflineAudioContext||window.webkitOfflineAudioContext; if(!AC) throw new Error('no Web Audio');
    const ab=await new AC(1,1,PAGE_RATE).decodeAudioData(b64Buf(b64));
    const ch=ab.numberOfChannels, n=Math.min(ab.length,Math.ceil(((+maxSec||600)+0.05)*ab.sampleRate));
    if(n>30*ab.sampleRate) return songWavB64(ab,n);
    const out=new Float32Array(n);
    for(let c=0;c<ch;c++){ const d=ab.getChannelData(c); for(let i=0;i<n;i++) out[i]+=d[i]/ch; }
    return floatWavB64(out,ab.sampleRate); }
  /* soundadd-decode:end */
  async function decodeInPage(r){
    let b64='';
    try{ b64=await pageDecode(r.b64,(ST.limits||{}).maxSeconds); }
    catch(e){ return {ok:false,code:'audio_unreadable',message:`This ${fmtName(r.name)} file is damaged or is not a sound ModMaker can read. Try saving it again, or save it as WAV.`,detail:[String(e&&e.message||e)]}; }
    if(!b64) return {ok:false,code:'audio_empty',message:'This sound file has no sound in it.'};
    return run('addData',{name:r.name,b64,decoded:'page'}); }
  async function afterAdd(r){ const at=r&&r.at; if(r&&r.code==='decode_in_page') r=await decodeInPage(r);
    if(!r||r.cancelled){ render(); return; } showErr(r); if(!r.ok){ render(); return; }
    ST.project=r.project; UI.peaks[r.sound.id]=r.peaks; const notes=(r.notes||[]).slice(); if(r.sound.long&&notes.length) UI.loaded={id:r.sound.id,text:notes.shift()};   /* said over the waveform (songHtml) */
    await use(r.sound.id,at);
    /* after use(): its own answer takes the box away again, so until 1.9.3 no note about a sound was ever seen */
    const box=el('snd-err'); if(notes.length&&(!box||box.hidden)) showErr({ok:false,code:'note',message:notes[0],detail:notes.slice(1)}); }
  const LAYER2_DB=+(20*Math.log10(0.7)).toFixed(2);   /* a new second layer starts at 70 % (mockup) */
  /* A video or a link takes many seconds and every gun stays clickable meanwhile: the sound goes on the gun it was
     asked for (at), and whoever has gone on stays where they are. */
  const here=()=>({group:UI.group,pickFor:UI.pickFor,step:UI.step}), askedAt=(r,at)=>r&&Object.assign(r,{at});
  async function use(sid,at){ at=at||here();
    const cur=G(at.group), gone=()=>UI.group!==at.group||UI.step!==at.step; let r, layer=0;
    if(at.pickFor===1&&cur){ if(sid===cur.layers[0].sound){ if(!gone()){ UI.pickFor=0; UI.layer=0; go(3); } return; }
      r=await setGroup({group:at.group,layers:[cur.layers[0],Object.assign({gainDb:LAYER2_DB,offsetMs:0},cur.layers[1]||{},{sound:sid})]}); layer=1; }
    else r=await setGroup({group:at.group,sound:sid});
    if(!r.ok) return;
    if(gone()) render(); else { UI.layer=layer; UI.pickFor=0; go(3); }
  }

  /* footsteps: one loudness slider (step 2 and the Build step), auto-play a few steps on release */
  function feetCfg(){ return ST.footsteps||{range:[100,200],default:100,real:[]}; }   /* never quieter (Jay, Dec 15 2026) */
  /* t3snd: Footsteps on / off. Off = the game's own footsteps, and the pack has no footstep data at all. */
  /* 1.9.1: on with the slider still at 100% (and no sound of your own) puts nothing in the pack, so it doesn't say it does */
  function feetOnText(v){ return v>feetCfg().default||G(FEET)?'Your footstep loudness goes into the pack.':'At 100% nothing gets louder. Move the slider up.'; }
  function feetSwitch(){ const on=P().footstepsOn!==false;
    return `<label class="sn-toggle sn-feet-on"><input type="checkbox" id="snd-feet-on" role="switch" aria-checked="${on}" ${on?'checked':''}><span>Footsteps in this pack: <b id="snd-feet-on-t">${on?'On':'Off'}</b> <small id="snd-feet-on-s">${on?feetOnText(P().footsteps):fromPack(FEET)?'The footsteps of the loaded pack stay as they are.':'Your game keeps its own footsteps. The pack has no footstep data.'}</small></span></label>`; }
  function feetKnob(){ const F=feetCfg(), v=P().footsteps, off=P().footstepsOn===false;
    return feetSwitch()+`<div class="sn-feetrow${off?' sn-off':''}"><div class="sn-knob sn-wide"><label for="snd-feet">Footsteps <output id="snd-feet-o">${v}%</output></label>
        <input type="range" id="snd-feet" min="${F.range[0]}" max="${F.range[1]}" step="5" value="${v}" aria-valuetext="${v}%" ${off?'disabled':''}><div class="sn-scale" aria-hidden="true"><span>Normal (100%)</span><span>Twice as loud (${F.range[1]}%)</span></div></div></div>
      <p class="sn-hint" id="snd-feet-note">${esc(feetNote(v,F))}</p>${heardNote(FEET)}`; }
  function wireFeet(after){ const F=feetCfg(), s=el('snd-feet'), sw=el('snd-feet-on');
    if(sw) sw.onchange=async e=>{ const r=await run('setFootsteps',{on:!!e.target.checked}); showErr(r); if(r.ok){ ST.project=r.project; render(); } };
    if(!s) return;
    s.oninput=e=>{ const v=e.target.value; el('snd-feet-o').textContent=v+'%'; el('snd-feet-note').textContent=feetNote(+v,F); el('snd-feet-on-s').textContent=feetOnText(+v); s.setAttribute('aria-valuetext',v+'%'); };
    s.onchange=async e=>{ const r=await run('setFootsteps',{loudness:+e.target.value}); showErr(r); if(r.ok){ ST.project=r.project; summary(); rail(); if(after) after(); autoPlay(true); } }; }
  /* t3 (Jay, Dec 18 2026, item 15): footsteps use the same Add a sound screen as the gun groups, with this loudness
     section on top. Your own sound is fitted to every game footstep (each keeps its length); loudness applies on top. */
  function feetTile(){ const ft=ST.footstepTile||{}; return {id:FEET,label:ft.label||'Footsteps',line:ft.line||'Applies to every footstep',guns:[kept(ft.text)||'Walking, running and landing']}; }
  function feetSection(){
    return `<h3>Footsteps</h3><p class="sn-lead">Applies to every footstep: walking, running and landing, for everyone. Make them louder, and pick your own footstep sound below if you want one (leave it empty to keep the ${fromPack(FEET)?'loaded pack’s':'game’s own'} footsteps).</p>
      <div class="sn-section" style="margin-top:0"><h4>Footstep loudness</h4>${feetKnob()}</div>
      <div class="sn-row">${playBtn('f:cur','▶ Play footsteps')}${playBtn('f:100',`▶ The ${whose(FEET)} level`)}<button class="sn-sb sn-sm" id="snd-feet-reset">Reset to the ${whose(FEET)} level</button></div>
      ${autoToggle()}
      ${canHear(FEET)||UI.src==='stock'?'':readBox('To hear footsteps, ModMaker reads a copy of your game’s sounds first. It never changes your game.')}
      <p class="sn-note">Footsteps live with the game's shared sounds, so a pack that changes them is about 112 MB. Your own sound plays on every surface and is cut to each game step’s length.</p>`; }
  function wireFeetSection(){ const F=feetCfg(); wireFeet();
    el('snd-feet-reset').onclick=async()=>{ const r=await run('setFootsteps',{loudness:F.default}); showErr(r); if(r.ok){ ST.project=r.project; render(); autoPlay(true); } }; }
  function feetNote(v,F){ if(v<=F.default) return 'Makes footsteps louder. 100% is the '+(fromPack(FEET)?'loaded pack’s':'game’s own')+' loudness. Footsteps are never made quieter, so everyone still hears them.';
    const db=((F.real||[]).find(x=>x.loudness===v)||{}).realDb;
    return 'About '+(v>=195?'twice':v/100+' times')+' as loud as '+(G(FEET)?'at 100%':'the '+whose(FEET)+' footsteps')+(db?' (+'+Math.round(db)+' dB)':'')+'.'; }

  /* ------------------------------------------------------------ 3 Edit (layout of the approved mockup) */
  function fxRange(key){ for(const g of ST.controls||[]) for(const c of g.controls) if(c.key===key) return c; return null; }
  function fmt(c,v){ v=+v; if(c.unit==='dB'||c.unit==='st') return (v>0?'+':'')+(c.step<1?v.toFixed(1):Math.round(v))+(c.unit==='st'?' st':' dB'); if(c.unit==='ms') return Math.round(v)+' ms'; if(c.unit==='s') return v.toFixed(2)+' s'; return Math.round(v)+'%'; }
  const pctOf=(db,L)=>db<=L.gainDb[0]+1e-9?0:Math.round(100*Math.pow(10,db/20));
  const dbOf=(p,L)=>p<=0?L.gainDb[0]:Math.min(L.gainDb[1],+(20*Math.log10(p/100)).toFixed(2));
  const offTxt=v=>(v>0?'+':'')+Math.round(v)+' ms';
  /* Remove one of two layers (tester 2, Jay Dec 16 2026: layer 1 had no Remove). Either layer can go; the one left
     becomes layer 1 with its own sound, volume and edits (edits live on the sound). Its offset goes to 0: an offset is
     timed from layer 1, which is gone, and kept it would put silence before the shot that a single layer has no slider
     for. Layer 1 itself has no offset of its own (it is the 0 ms the other layer is timed from; My sounds stores it as
     0 too). The last layer is never removed here (null): a single layer is cleared with "Use the game's sound". */
  function layersWithout(layers,i){
    if(!Array.isArray(layers)||layers.length<2||!Number.isInteger(i)||i<0||i>=layers.length) return null;
    return layers.filter((l,k)=>k!==i).map((l,k)=>k===0?Object.assign({},l,{offsetMs:0}):Object.assign({},l)); }
  window.MMSoundTool.layersWithout=layersWithout;   /* tests */
  function step3(c){
    const g=tile(UI.group)||{}, cur=G(UI.group);
    if(!cur){ c.innerHTML='<h3>Edit</h3><p class="sn-lead">Add a sound first.</p>'; return; }
    if(UI.layer>=cur.layers.length) UI.layer=0;
    const fx=cur.fx, style=cur.style||'custom', L=ST.layerLimits||{max:2,gainDb:[-60,6],offsetMs:[-200,500]}, two=cur.layers.length>1;
    const s=sound(cur.layers[UI.layer].sound), e=s.edit;
    const all=(ST.controls||[]).flatMap(x=>x.controls);
    const knob=k=>{ if(!k) return ''; if(k.target==='sound'){ const max=k.key==='fadeInMs'?300:ST.limits.fadeMaxMs, val=e[k.key]||0;
        return `<div class="sn-knob"><label for="snd-x-${k.key}">${esc(k.label)} <output id="snd-x-${k.key}-o">${fmt(k,val)}</output></label><input type="range" id="snd-x-${k.key}" data-sk="${k.key}" min="0" max="${max}" step="${k.step}" value="${val}" aria-valuetext="${fmt(k,val)}"></div>`; }
      return `<div class="sn-knob"><label for="snd-x-${k.key}">${esc(k.label)} <output id="snd-x-${k.key}-o">${fmt(k,fx[k.key])}</output></label><input type="range" id="snd-x-${k.key}" data-fk="${k.key}" min="${k.min}" max="${k.max}" step="${k.step}" value="${fx[k.key]}" aria-valuetext="${fmt(k,fx[k.key])}"></div>`; };
    const byKey=k=>all.find(x=>x.key===k);
    const more=(ST.controls||[]).map(grp=>({label:grp.label,id:grp.id,items:grp.controls.filter(k=>!QUICK.includes(k.key)&&!TOP.includes(k.key))})).filter(x=>x.items.length);
    const width=`<div class="sn-knob sn-dis"><label for="snd-x-width">Stereo width <output>100%</output></label><input type="range" id="snd-x-width" min="0" max="200" value="100" disabled><small class="sn-note" style="margin:4px 0 0">Game gun sounds are mono, so width has no effect.</small></div>`;
    const moreNames=more.flatMap(x=>x.items.map(k=>k.label.replace(/ \(.*\)$/,'').toLowerCase())).concat(['stereo width']);
    const chips=(ST.styles||[]).map(x=>`<span class="sn-pst${style===x.id?' sel':''}"><button class="sn-style" data-style="${esc(x.id)}" title="${esc(x.hint)}" aria-pressed="${style===x.id}">${esc(x.label)}</button>${playBtn('y:'+UI.group+'|'+x.id,'▶',x.label+': hear this style')}</span>`).join('')+(style==='custom'?'<span class="sn-pst sel sn-custom"><span class="sn-style">Custom</span></span>':'');
    const layers=cur.layers.map((l,i)=>{ const so=sound(l.sound), v=pctOf(l.gainDb,L);
      return `<div class="sn-layer${two&&i===UI.layer?' sel':''}"><span class="sn-lnum" aria-hidden="true">${i+1}</span><span class="sn-lname"><b>${esc(so?so.label:'?')}</b><small>${so?(so.long?clock(so.seconds):sec(so.seconds)):''}</small></span>
        <span class="sn-acts">${playBtn('s:'+l.sound,'▶','Play layer '+(i+1))}<button class="sn-sb sn-sm" data-layer="${i}" aria-pressed="${i===UI.layer}">Edit</button></span>
        <div class="sn-knob"><label for="snd-lg${i}">Volume <output id="snd-lg${i}-o">${v}%</output></label><input type="range" id="snd-lg${i}" data-lk="gainDb" data-li="${i}" min="0" max="150" step="1" value="${v}" aria-valuetext="${v}%"></div>
        ${i>0?`<div class="sn-knob"><label for="snd-lo${i}">Offset <output id="snd-lo${i}-o">${offTxt(l.offsetMs)}</output></label><input type="range" id="snd-lo${i}" data-lk="offsetMs" data-li="${i}" min="${L.offsetMs[0]}" max="${L.offsetMs[1]}" step="5" value="${l.offsetMs}" aria-valuetext="${offTxt(l.offsetMs)}"></div>`
          :two?`<div class="sn-knob sn-lref"><label>Offset <output>0 ms</output></label><small>Layer 2 is timed from this one</small></div>`:'<span></span>'}
        ${two?`<button class="sn-sb sn-sm" data-rmlayer="${i}" aria-label="Remove layer ${i+1}">Remove</button>`:'<span></span>'}</div>`; }).join('');
    c.innerHTML=`<button class="sn-link sn-back" id="snd-change" aria-label="Change the sound">← Change sound</button><h3>Edit: ${esc(s.label)}</h3><p class="sn-lead">${esc(g.line||'')}. ${s.long?'Drag the marked part to any place in the sound. The orange handles make it longer or shorter. Changes are saved as you go.':'Drag the orange handles to cut the start and end. Changes are saved as you go.'}</p>
      ${two?`<p class="sn-hint">Editing layer ${UI.layer+1} of 2. Use a layer’s Edit button below to switch.</p>`:''}
      ${s.long?songHtml(s):partHtml(s)}<div class="sn-wave" id="snd-wave"><canvas id="snd-canvas"></canvas><div class="sn-shade" id="snd-sh-l"></div><div class="sn-shade" id="snd-sh-r"></div>${s.long?'<div class="sn-grab" id="snd-grab"></div>':''}<div class="sn-handle" id="snd-h-l" role="slider" aria-label="Start" tabindex="0"></div><div class="sn-handle" id="snd-h-r" role="slider" aria-label="End" tabindex="0"></div></div>
      <div class="sn-times"><span id="snd-t-start"></span><span id="snd-t-len"></span><span id="snd-t-end"></span></div>
      ${s.long?pickHtml():''}<div class="sn-info" id="snd-said" hidden></div>
      <div class="sn-row" style="margin-top:14px">${playBtn('G:'+UI.group,'▶ Play')}${canHear(UI.group)?playBtn(UI.group===FEET?'f:alone':'g:'+UI.group,fromPack(UI.group)?'▶ Pack’s sound':'▶ Game’s sound'):''}${canHear(UI.group)&&isGun(UI.group)?`<span class="sn-full" title="${brought(SHARED_IN)?'Your sound with the loaded pack’s click and echo, as on servers that don’t allow mods':'Your sound with the game’s own click and echo, as on servers that don’t allow mods'}">${playBtn('F:'+UI.group,'▶ FULL SHOT')}${betaTag()}</span>`:''}<button class="sn-sb" id="snd-atrim">Auto trim</button><button class="sn-sb" id="snd-wreset">Reset</button><span style="flex:1"></span>
        <label class="sn-toggle"><input type="checkbox" id="snd-norm" ${e.normalise!==false?'checked':''}>Even out the level</label><label class="sn-toggle"><input type="checkbox" id="snd-lim" ${e.limiter!==false?'checked':''}>Stop harsh peaks</label></div>${heardNote(UI.group)}
      <div class="sn-ctl">${knob(byKey('volume'))}${knob(byKey('fadeInMs'))}${knob(byKey('fadeOutMs'))}</div>
      ${isGun(UI.group)&&canHear(UI.group)?'<p class="sn-note" id="snd-ingame">Play is what you hear in the game. On servers that don’t allow mods, the game adds its own click and echo. FULL SHOT plays it that way.</p>':''}
      ${autoToggle()}
      <div class="sn-section sn-fx"><h4>Sound style</h4><p class="sn-note" style="margin:0 0 10px">Tap a style, or fine-tune with the sliders. Everything is baked into the sound when the pack is built.</p>
        <div class="sn-styles" role="group" aria-label="Style">${chips}</div>
        <div class="sn-ctl sn-quick">${QUICK.map(k=>knob(byKey(k))).join('')}</div>
        <details class="sn-more" id="snd-more" ${UI.more?'open':''}><summary><span>More</span><small>${esc(moreNames.join(', '))}</small></summary>
          <div class="sn-groups">${more.map(grp=>`<fieldset class="sn-grp"><legend>${esc(grp.label)}</legend>${grp.items.map(knob).join('')}${grp.id==='space'?width:''}</fieldset>`).join('')}${more.some(x=>x.id==='space')?'':`<fieldset class="sn-grp"><legend>Space</legend>${width}</fieldset>`}</div></details>
        <div class="sn-row" style="margin-top:14px"><button class="sn-sb" id="snd-reset">Reset to original</button>${playBtn('o:'+UI.group,'▶ Play original')}<span class="sn-note" style="margin:0">Original = this sound with no style applied.</span></div></div>
      <div class="sn-section sn-mixer"><div class="sn-row" style="justify-content:space-between"><h4 style="margin:0">Layers</h4>${playBtn('M:'+UI.group,'▶ Play mix')}</div>
        <p class="sn-note" style="margin:4px 0 10px">Blend up to ${L.max} sounds, for example a gunshot plus a snare. Each layer has its own volume and offset.</p>
        <div class="sn-layers">${layers}${cur.layers.length<L.max?'<button class="sn-sb sn-ladd" id="snd-addlayer">+ Add a second layer</button>':''}</div></div>
      <div class="sn-info" id="snd-info"></div>
      <div class="sn-row" style="margin-top:18px"><button class="sn-sb" id="snd-to-listen">Listen and compare</button><button class="sn-link" id="snd-rename">Rename this sound</button></div>
      <form class="mm-namebox" id="snd-ren" hidden><label for="snd-ren-in">Name this sound</label><input id="snd-ren-in" class="mm-in" maxlength="60" autocomplete="off"><button class="sn-sb sm go" type="submit" id="snd-ren-ok">Save</button><button class="sn-sb sm" type="button" id="snd-ren-x">Cancel</button></form>`;
    if(!isGun(UI.group)) delete UI.info[UI.group];   /* 1.9.1: whether a hit fits depends on the other hit, the file size and the base too */
    wirePlays(c); paintInfo(UI.group);
    if(!UI.info[UI.group]) groupInfo(UI.group);
    el('snd-more').ontoggle=ev=>{ UI.more=ev.target.open; };
    c.querySelectorAll('[data-style]').forEach(b=>b.onclick=()=>pickStyle(b.dataset.style));
    /* effect sliders: input = show the value; change (= release / committed key) = save + auto-play */
    c.querySelectorAll('[data-fk]').forEach(inp=>{ const k=fxRange(inp.dataset.fk);
      inp.oninput=ev=>{ const t=fmt(k,ev.target.value); el('snd-x-'+k.key+'-o').textContent=t; inp.setAttribute('aria-valuetext',t); };
      inp.onchange=async ev=>{ const next=Object.assign({},G(UI.group).fx,{[k.key]:+ev.target.value}); const r=await setGroup({fx:next}); if(r.ok){ paintStyle(); autoPlay(); saidAgain(); } }; });
    c.querySelectorAll('[data-lk]').forEach(inp=>{ const i=+inp.dataset.li, key=inp.dataset.lk;
      const txt=v=>key==='gainDb'?Math.round(+v)+'%':offTxt(+v);
      inp.oninput=ev=>{ el(inp.id+'-o').textContent=txt(ev.target.value); inp.setAttribute('aria-valuetext',txt(ev.target.value)); };
      inp.onchange=async ev=>{ const ls=G(UI.group).layers.map(l=>Object.assign({},l)); ls[i][key]=key==='gainDb'?dbOf(+ev.target.value,L):+ev.target.value; const r=await setGroup({layers:ls}); if(r.ok){ autoPlay(); saidAgain(); } }; });
    c.querySelectorAll('[data-sk]').forEach(inp=>{ const k=all.find(x=>x.key===inp.dataset.sk);
      inp.oninput=ev=>{ const t=fmt(k,ev.target.value); el('snd-x-'+k.key+'-o').textContent=t; inp.setAttribute('aria-valuetext',t); };
      inp.onchange=ev=>saveEdit(s,{[k.key]:+ev.target.value},true); });
    c.querySelectorAll('[data-layer]').forEach(b=>b.onclick=()=>{ UI.layer=+b.dataset.layer; render(); const cd=el('snd-card'); if(cd) cd.scrollTop=0; });
    c.querySelectorAll('[data-rmlayer]').forEach(b=>b.onclick=async()=>{ const ls=layersWithout(G(UI.group).layers,+b.dataset.rmlayer); if(!ls) return;
      stopAudio(); const r=await setGroup({layers:ls}); if(r.ok){ UI.layer=0; render(); } });
    const al=el('snd-addlayer'); if(al) al.onclick=()=>{ UI.pickFor=1; UI.step=2; stopAudio(); render(); const cd=el('snd-card'); if(cd) cd.scrollTop=0; };
    el('snd-norm').onchange=ev=>saveEdit(s,{normalise:ev.target.checked},false,true).then(()=>groupInfo(UI.group));
    el('snd-lim').onchange=ev=>saveEdit(s,{limiter:ev.target.checked},false,true).then(()=>groupInfo(UI.group));
    el('snd-atrim').onclick=async()=>{ stopAudio(); clearTimeout(apTimer); const at=++UI.rev, r=await run('autoTrim',{id:s.id}); showErr(r); if(r.ok){ P().dirty=true; if('packStale' in r) P().packStale=r.packStale; if(at===UI.rev){ UI.loaded=null; Object.assign(s.edit,r.edit); delete UI.info[UI.group]; render(); } } };
    el('snd-wreset').onclick=async()=>{ stopAudio(); const plain={gainDb:0,fadeInMs:0,fadeOutMs:30,normalise:true,limiter:true};
      clearTimeout(apTimer); const at=++UI.rev;
      if(s.long){ const r=await run('autoTrim',{id:s.id,start:true}); showErr(r); if(!r.ok||at!==UI.rev) return; Object.assign(s.edit,r.edit); delete UI.view[s.id]; } else Object.assign(plain,{trimStart:0,trimEnd:null});
      await saveEdit(s,plain,false,true); render(); };
    /* Reset to original: every setting of this group back to the plain sound (decision 4A) */
    el('snd-reset').onclick=async()=>{ stopAudio(); const ls=G(UI.group).layers.map((l,i)=>({sound:l.sound,gainDb:i?LAYER2_DB:0,offsetMs:0}));
      const r=await setGroup({layers:ls,fx:ST.fxDefaults||{}}); if(!r.ok) return;
      for(const l of ls){ const so=sound(l.sound); if(so){ await run('setEdit',{id:so.id,edit:{gainDb:0,fadeInMs:0,fadeOutMs:30,normalise:true,limiter:true}}); const t=await run('autoTrim',{id:so.id,start:true}); if(t.ok) Object.assign(so.edit,t.edit); delete UI.view[so.id]; } }
      const st=await refresh(); if(!st.ok) showErr(st); delete UI.info[UI.group]; render(); };
    el('snd-to-listen').onclick=()=>go(4);
    /* t3 (item 14): back to Add a sound; the next pick replaces layer 1 and keeps layer 2 and the style */
    el('snd-change').onclick=()=>{ UI.pickFor=0; UI.layer=0; go(2); };
    /* 1.8.5: the in-app name box (the same one as Save to My sounds), not the browser's own question box */
    const rn=el('snd-ren'), ri=el('snd-ren-in'), showRen=on=>{ rn.hidden=!on; if(on){ ri.value=s.label; ri.focus(); ri.select(); } else el('snd-rename').focus(); };
    el('snd-rename').onclick=()=>showRen(rn.hidden);
    el('snd-ren-x').onclick=()=>showRen(false);
    ri.onkeydown=ev=>{ if(ev.key==='Escape'){ ev.preventDefault(); showRen(false); } };
    rn.onsubmit=async ev=>{ ev.preventDefault(); const n=ri.value.trim(); if(!n){ ri.focus(); return; }
      const r=await run('renameSound',{id:s.id,label:n}); showErr(r); if(r.ok){ ST.project=r.project; render(); const b=el('snd-rename'); if(b) b.focus(); } };
    wave(s);
  }
  /* a style chip sets the sliders; it does not auto-play (each chip has its own ▶, like the mockup) */
  function pickStyle(id){ const st=(ST.styles||[]).find(x=>x.id===id); if(!st) return; stopAudio(); setGroup({fx:st.fx}).then(r=>{ if(r.ok){ render(); const b=root.querySelector('[data-style="'+id+'"]'); if(b) b.focus(); } }); }
  function paintStyle(){ const g=G(UI.group); if(!g) return; const box=root.querySelector('.sn-styles'); if(!box) return;
    box.querySelectorAll('.sn-pst').forEach(p=>{ const b=p.querySelector('[data-style]'); const on=!!b&&b.dataset.style===g.style; p.classList.toggle('sel',on); if(b) b.setAttribute('aria-pressed',on); });
    const cu=box.querySelector('.sn-custom'); if(g.style==='custom'&&!cu) box.insertAdjacentHTML('beforeend','<span class="sn-pst sel sn-custom"><span class="sn-style">Custom</span></span>'); else if(g.style!=='custom'&&cu) cu.remove(); }
  async function saveEdit(s,patch,redraw,noPlay){
    /* 1.9.3: changes are counted (UI.rev). An answer about an older one never replaces what is there, and is not played */
    const at=++UI.rev; Object.assign(s.edit,patch); delete UI.info[UI.group]; UI.loaded=null;
    const r=await run('setEdit',{id:s.id,edit:patch}); showErr(r);
    if(r.ok){ if(at===UI.rev){ Object.assign(s.edit,r.edit); const now=sound(s.id); if(now) now.edit=s.edit; } P().dirty=true; if('packStale' in r) P().packStale=r.packStale; summary(); }
    if(redraw) wave(s);
    if(r.ok&&!noPlay&&at===UI.rev){ autoPlay(); saidAgain(); }
    return r;
  }
  async function groupInfo(gid){ if(!G(gid)) return; const at=UI.rev, r=await run('renderGroup',{group:gid,audio:false}); if(r.ok&&at===UI.rev){ UI.info[gid]=r; paintInfo(gid); } }
  function paintInfo(gid){
    const box=el('snd-info'), r=UI.info[gid]; if(!box||gid!==UI.group) return;
    if(!r){ box.innerHTML='<span class="sn-pill"><span class="sn-busy"></span> Measuring…</span>'; return; }
    /* 1.9.1: a hit or a footstep is not a gun; the host's warnings say what matters there */
    const lv=!isGun(gid)?'':`<span class="sn-pill ${r.rmsDb>-13||r.rmsDb<-17?'warn':'ok'}">${r.rmsDb>-13?'Louder than the game’s guns':r.rmsDb<-17?'Quieter than the game’s guns':'About as loud as the game’s guns'}</span>`;
    const told=(r.warnings||[]).map(w=>`<span class="sn-pill warn">${esc(w.text)}</span>`).join(''), top=el('snd-said');
    /* a hit that is too long or too soft: said under the waveform, where it is trimmed, not only at the end of this long step */
    if(top){ top.innerHTML=lv?'':told; top.hidden=!top.innerHTML; }
    box.innerHTML=`<span class="sn-pill">Length ${sec(r.seconds)}</span><span class="sn-pill">Peak ${(+r.peakDb).toFixed(1)} dB</span>${lv&&lv+told}`;
  }
  async function peaks(s){ if(UI.peaks[s.id]) return UI.peaks[s.id]; const r=await run('overview',{id:s.id,buckets:s.long?2000:600}); showErr(r); if(r.ok) UI.peaks[s.id]=r.peaks; return UI.peaks[s.id]||[]; }
  /* ---- 1.9.3: a whole song. A strip with all of it and the picked part marked on it; the waveform under it is a close-up */
  const LONG_GUN=3;                                  /* host dsp.loudness_warnings: over this a gun's shots overlap */
  function fitsText(){ const top=ST.limits.maxOutSeconds;
    return UI.group===FEET?'Each footstep uses only the start of it, as long as the step is.'
      :isGun(UI.group)?`A gun can use up to ${top} seconds. Over ${LONG_GUN} seconds, fast guns overlap.`
      :'A hit has less room than a gun. ModMaker tells you here when it is too long.'; }
  function songHtml(s){ const l=UI.loaded; return `${l&&l.id===s.id?`<p class="sn-hint" id="snd-loaded" role="status">${esc(l.text)}</p>`:''}<div class="sn-song" id="snd-song" role="slider" aria-label="Marked part" tabindex="0"><canvas id="snd-song-cv"></canvas><div class="sn-songpart" id="snd-song-part"></div></div>
      <div class="sn-times sn-songtimes"><span>0:00</span><span>The whole sound</span><span>${clock(s.seconds)}</span></div>`; }
  function pickHtml(){ return `<div class="sn-row sn-pick"><label>Start <input id="snd-in-start" inputmode="decimal" autocomplete="off" spellcheck="false" aria-label="Start time"></label><label>End <input id="snd-in-end" inputmode="decimal" autocomplete="off" spellcheck="false" aria-label="End time"></label>
        <button class="sn-sb sn-sm" id="snd-zout" aria-label="Zoom out">−</button><button class="sn-sb sn-sm" id="snd-zin" aria-label="Zoom in">+</button><span class="sn-note" id="snd-fits">${esc(fitsText())}</span></div>`; }
  function partHtml(s){ const o=s.partOf; return o?`<p class="sn-hint">Only ${clock(o.at)} to ${clock(o.at+s.seconds)} of this sound is here. Add the song again to use another part.</p>`:''; }
  const partOfSong=s=>{ const T=s.seconds, a=Math.max(0,Math.min(T,s.edit.trimStart||0)); return [a,s.edit.trimEnd==null?T:Math.max(a,Math.min(T,s.edit.trimEnd))]; };
  /* the piece of the song in the close-up: around the picked part; it stays where it is while the part is well inside it */
  function look(s,span){ const T=s.seconds, [a,b]=partOfSong(s), v=UI.view[s.id], edge=v?(v.b-v.a)*0.04:0;
    if(!span&&v&&(a>=v.a+edge||v.a<=0)&&(b<=v.b-edge||v.b>=T)) return v;
    const w=Math.min(T,Math.max(0.5,(b-a)*1.1,span||(v?Math.max(v.b-v.a,(b-a)*1.25):Math.max(8,(b-a)*4)))), x=Math.max(0,Math.min(T-w,(a+b)/2-w/2)); return UI.view[s.id]={a:x,b:x+w}; }
  /* its own finer peaks; the strip's are shown until they are here. Only the last piece asked for is drawn */
  async function closeUp(s,v,draw){ const c=UI.close; if(c&&c.id===s.id&&c.a===v.a&&c.b===v.b&&c.peaks) return;
    const want=UI.close={id:s.id,a:v.a,b:v.b,peaks:null}, r=await run('overview',{id:s.id,buckets:600,from:v.a,to:v.b});
    if(UI.close===want&&r.ok){ want.peaks=r.peaks; draw(); } }
  async function wave(s){
    const box=el('snd-wave'), cv=el('snd-canvas'); if(!box||!cv) return;
    const pk=await peaks(s); if(!el('snd-canvas')) return;
    const dpr=window.devicePixelRatio||1, W=box.clientWidth, H=box.clientHeight; cv.width=Math.max(1,W*dpr); cv.height=Math.max(1,H*dpr);
    const T=s.seconds||1, e=s.edit; let V=s.long?look(s):{a:0,b:T};
    const g=cv.getContext('2d');
    const bars=(g,W,H,pad,at)=>{ const bw=3, gap=1; for(let x=0;x<W;x+=bw+gap){ const p=at(x/W)||[0,0]; const lo=Math.max(-1,p[0]), hi=Math.min(1,p[1]); const y0=H/2-hi*(H/2-pad), y1=H/2-lo*(H/2-pad); g.fillRect(x,y0,bw,Math.max(2,y1-y0)); } };
    const n=pk.length||1, whole=f=>pk[Math.min(n-1,Math.floor(f*n))];
    const draw=()=>{ g.setTransform(dpr,0,0,dpr,0,0); g.clearRect(0,0,W,H);
    for(let k=1;k<4;k++){ g.strokeStyle='rgba(255,255,255,'+(k===2?.09:.035)+')'; g.beginPath(); g.moveTo(0,H*k/4); g.lineTo(W,H*k/4); g.stroke(); }
    const grad=g.createLinearGradient(0,0,0,H); grad.addColorStop(0,'#fdba74'); grad.addColorStop(.5,'#f97316'); grad.addColorStop(1,'#fdba74'); g.fillStyle=grad;
    const c=UI.close, near=s.long&&c&&c.id===s.id&&c.peaks&&c.a===V.a&&c.b===V.b?c.peaks:null;
    bars(g,W,H,8,near?f=>near[Math.min(near.length-1,Math.floor(f*near.length))]:f=>whole((V.a+f*(V.b-V.a))/T)); };
    draw();
    const place=()=>{ const a=Math.max(0,Math.min(T,e.trimStart||0)), b=e.trimEnd==null?T:Math.max(a,Math.min(T,e.trimEnd));
      const pct=t=>Math.max(0,Math.min(100,(t-V.a)/(V.b-V.a)*100)), xa=pct(a), xb=pct(b); el('snd-h-l').style.left=xa+'%'; el('snd-h-r').style.left=xb+'%';
      el('snd-sh-l').style.left='0'; el('snd-sh-l').style.width=xa+'%'; el('snd-sh-r').style.left=xb+'%'; el('snd-sh-r').style.width=(100-xb)+'%';
      for(const [h,v,w] of [[el('snd-h-l'),a,'Start'],[el('snd-h-r'),b,'End']]){ h.setAttribute('aria-valuemin','0'); h.setAttribute('aria-valuemax',T.toFixed(2)); h.setAttribute('aria-valuenow',v.toFixed(2)); h.setAttribute('aria-valuetext',w+' '+sec(v)); }
      el('snd-t-start').textContent='Start '+sec(a); el('snd-t-end').textContent='End '+sec(b); el('snd-t-len').textContent='Length '+sec(b-a)+(b-a>ST.limits.maxOutSeconds?' (only the first '+ST.limits.maxOutSeconds+' s go in the game)':'');
      if(s.long){ el('snd-t-start').textContent='Start '+clock(a); el('snd-t-end').textContent='End '+clock(b);
        const m=el('snd-song-part'), st=el('snd-song'); m.style.left=a/T*100+'%'; m.style.width=(b-a)/T*100+'%'; el('snd-grab').style.left=xa+'%'; el('snd-grab').style.width=(xb-xa)+'%';
        st.setAttribute('aria-valuemin','0'); st.setAttribute('aria-valuemax',T.toFixed(2)); st.setAttribute('aria-valuenow',a.toFixed(2)); st.setAttribute('aria-valuetext',clock(a)+' to '+clock(b));
        for(const [i,t] of [['snd-in-start',a],['snd-in-end',b]]) if(document.activeElement!==el(i)) el(i).value=clock(t); } };
    place();
    /* the trim handles are sliders too: save + auto-play on release (pointer up) or after the keys settle.
       Keys: arrows 0.01 s, Shift+arrows 0.1 s, Home / End = the start / end of the sound. */
    const newer=()=>{ UI.rev++; clearTimeout(apTimer); }, hush=()=>{ newer(); stopAudio(); };          /* a new move: nothing about the one before it is shown or played */
    const settled=()=>{ if(!s.long) return; V=look(s); draw(); place(); closeUp(s,V,draw); };
    const drag=(h,which)=>{ h.onpointerdown=ev=>{ ev.preventDefault(); hush(); h.setPointerCapture(ev.pointerId); const r=box.getBoundingClientRect();
      const mv=m=>{ const t=Math.max(0,Math.min(T,V.a+Math.max(s.long?0:-1e9,Math.min(s.long?1:1e9,(m.clientX-r.left)/r.width))*(V.b-V.a))); const end=e.trimEnd==null?T:e.trimEnd;
        if(which==='l') e.trimStart=Math.min(t,end-0.01); else e.trimEnd=Math.max(t,(e.trimStart||0)+0.01); place(); };
      const up=()=>{ h.onpointermove=null; h.onpointerup=null; h.onpointercancel=null; settled(); saveEdit(s,{trimStart:+(+e.trimStart||0).toFixed(4),trimEnd:e.trimEnd==null?null:+(+e.trimEnd).toFixed(4)}); };
      h.onpointermove=mv; h.onpointerup=up; h.onpointercancel=up; };
      h.onkeydown=ev=>{ const step=ev.shiftKey?0.1:0.01, end=e.trimEnd==null?T:e.trimEnd, st=e.trimStart||0; let v=null;
        if(ev.key==='ArrowLeft'||ev.key==='ArrowDown') v=(which==='l'?st:end)-step; else if(ev.key==='ArrowRight'||ev.key==='ArrowUp') v=(which==='l'?st:end)+step;
        else if(ev.key==='Home') v=which==='l'?0:st+0.01; else if(ev.key==='End') v=which==='l'?end-0.01:T;
        if(v==null) return; ev.preventDefault(); newer();
        if(which==='l') e.trimStart=+Math.max(0,Math.min(end-0.01,v)).toFixed(4); else e.trimEnd=+Math.min(T,Math.max(st+0.01,v)).toFixed(4); place();
        settled(); clearTimeout(h._t); h._t=setTimeout(()=>saveEdit(s,{trimStart:e.trimStart,trimEnd:e.trimEnd}),400); }; };
    drag(el('snd-h-l'),'l'); drag(el('snd-h-r'),'r');
    if(!s.long) return;
    /* the whole song */
    const st=el('snd-song'), sc=el('snd-song-cv'), sg=sc.getContext('2d'), SW=st.clientWidth, SH=st.clientHeight; sc.width=Math.max(1,SW*dpr); sc.height=Math.max(1,SH*dpr); sg.setTransform(dpr,0,0,dpr,0,0); sg.clearRect(0,0,SW,SH); sg.fillStyle='#8b8b94';
    bars(sg,SW,SH,4,whole);
    const moveTo=(a,len)=>{ a=Math.max(0,Math.min(T-len,a)); e.trimStart=+a.toFixed(4); e.trimEnd=+Math.min(T,a+len).toFixed(4); };
    const keep=()=>saveEdit(s,{trimStart:e.trimStart,trimEnd:e.trimEnd});
    /* drag the part itself: on the strip (a press beside it brings it there), or in the close-up */
    const carry=(h,box,onSong)=>{ h.onpointerdown=ev=>{ ev.preventDefault(); hush(); h.setPointerCapture(ev.pointerId); const r=box.getBoundingClientRect(), [a0,b0]=partOfSong(s), len=b0-a0, per=(onSong?T:V.b-V.a)/r.width;
        const t0=onSong?(ev.clientX-r.left)*per:0, from=onSong&&(t0<a0-6*per||t0>b0+6*per)?t0-len/2:a0;
        const mv=m=>{ moveTo(from+(m.clientX-ev.clientX)*per,len); if(onSong){ V=look(s); draw(); } place(); }; if(from!==a0) mv(ev);
        const up=()=>{ h.onpointermove=null; h.onpointerup=null; h.onpointercancel=null; settled(); keep(); };
        h.onpointermove=mv; h.onpointerup=up; h.onpointercancel=up; }; };
    carry(st,st,true); carry(el('snd-grab'),box,false);
    st.onkeydown=ev=>{ const d={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1,PageDown:-100,PageUp:100}[ev.key], [a,b]=partOfSong(s), v=d?a+d*(ev.shiftKey?1:0.1):ev.key==='Home'?0:ev.key==='End'?T:null;
      if(v==null) return; ev.preventDefault(); newer(); moveTo(v,b-a); settled(); clearTimeout(st._t); st._t=setTimeout(keep,400); };
    /* typed: Start brings the part there as it is; End sets where it stops (before the start: the part comes along) */
    const typed=(i,fn)=>{ i.onkeydown=ev=>{ if(ev.key==='Enter'){ ev.preventDefault(); i.blur(); } }; i.onchange=()=>{ const t=clockIn(i.value), [a,b]=partOfSong(s); if(t!=null){ hush(); fn(Math.min(T,t),a,b); settled(); keep(); }
      const [x,y]=partOfSong(s); el('snd-in-start').value=clock(x); el('snd-in-end').value=clock(y); }; };
    typed(el('snd-in-start'),(t,a,b)=>moveTo(t,b-a));
    typed(el('snd-in-end'),(t,a,b)=>{ if(t>a+0.01) e.trimEnd=+t.toFixed(4); else moveTo(t-(b-a),b-a); });
    const zoom=k=>{ V=look(s,(V.b-V.a)*k); draw(); place(); closeUp(s,V,draw); };
    el('snd-zin').onclick=()=>zoom(0.5); el('snd-zout').onclick=()=>zoom(2);
    closeUp(s,V,draw);
  }

  /* ------------------------------------------------------------ 4 Listen */
  /* peaks of a 16-bit PCM WAV data URL (the host's and the mock's previews), for the small A/B waveforms */
  function wavPeaks(url,n){ try{ const b=atob(String(url).split(',')[1]||''); const u16=o=>b.charCodeAt(o)|b.charCodeAt(o+1)<<8, u32=o=>(u16(o)|u16(o+2)<<16)>>>0;
      let p=12, data=-1, len=0, bits=16, ch=1; while(p+8<=b.length){ const id=b.slice(p,p+4), sz=u32(p+4); if(id==='fmt '){ ch=u16(p+10)||1; bits=u16(p+22); } if(id==='data'){ data=p+8; len=Math.min(sz,b.length-data); break; } p+=8+sz+(sz&1); }
      if(data<0||bits!==16) return []; const fr=Math.floor(len/(2*ch)), out=[];
      for(let k=0;k<n;k++){ let lo=0,hi=0; for(let i=Math.floor(k*fr/n);i<Math.floor((k+1)*fr/n);i++){ let v=u16(data+i*2*ch); if(v>32767) v-=65536; v/=32768; if(v<lo) lo=v; if(v>hi) hi=v; } out.push([lo,hi]); } return out; }catch(x){ return []; } }
  function paintMini(id,url,col){ const cv=el(id); if(!cv||!url) return; const dpr=window.devicePixelRatio||1, W=cv.clientWidth, H=cv.clientHeight; cv.width=Math.max(1,W*dpr); cv.height=Math.max(1,H*dpr);
    const g=cv.getContext('2d'); g.setTransform(dpr,0,0,dpr,0,0); g.fillStyle=col; wavPeaks(url,Math.max(20,Math.floor(W/3))).forEach((p,i)=>{ const y0=H/2-p[1]*(H/2-3), y1=H/2-p[0]*(H/2-3); g.fillRect(i*3,y0,2,Math.max(1.5,y1-y0)); }); }
  function step4(c){
    const gid=UI.group, g=gid&&gid!==FEET?group(gid):null, cur=g&&G(gid), two=!!cur&&cur.layers.length>1;
    const gameBtn=key=>canHear(gid)?playBtn(key,`▶ Play the ${whose(gid)}`):`<button class="sn-sb sn-sm" id="snd-read-a" ${UI.busy?'disabled':''}>${UI.busy==='read'?'<span class="sn-busy"></span> Reading…':'Read my game first'}</button>`;
    let ab='';
    if(gid===FEET) ab=`<div class="sn-ab"><div class="sn-side"><b>Yours · ${P().footstepsOn===false?feetCfg().default:P().footsteps}%</b>${playBtn('f:cur','▶ Play yours')}</div><div class="sn-side"><b>The ${whose(FEET)} footsteps</b>${gameBtn('f:100')}</div></div>`;
    else if(cur) ab=`<div class="sn-ab"><div class="sn-side"><b>Yours · ${esc(usesText(gid))}</b><canvas class="sn-mini" id="snd-mw1"></canvas>${playBtn('G:'+gid,two?'▶ Play yours (mix)':'▶ Play yours')}</div><div class="sn-side"><b>The ${whose(gid)} · ${esc(g.label)}</b><canvas class="sn-mini" id="snd-mw2"></canvas>${gameBtn('g:'+gid)}</div></div>`;
    const rows=checkRows().filter(x=>x.made);
    c.innerHTML=`<h3>Listen</h3><p class="sn-lead">${gid&&fromPack(gid)?'Compare your sound with the one in the loaded pack.':'Compare your sound with the game’s own. The game’s sound comes from your own GTA V copy.'}</p>
      ${ab}${gid?heardNote(gid):''}<div class="sn-section"><h4>Everything in this pack</h4>${rows.length?`<div class="sn-list">${rows.map(x=>`<div class="sn-item"><span><b>${esc(x.label)}</b></span><small>${esc(x.line)} · ${esc(x.text)}</small><span class="sn-acts">${x.id===FEET?playBtn('f:cur','▶'):playBtn('G:'+x.id,'▶')}<button class="sn-sb sn-sm" data-edit="${esc(x.id)}">Edit</button><button class="sn-sb sn-sm" data-rm="${esc(x.id)}">Remove</button></span></div>`).join('')}</div>`:'<div class="sn-empty">Nothing changed yet.</div>'}</div>
      <div class="sn-row" style="margin-top:16px"><button class="sn-sb" id="snd-more-t">Change another group</button></div>`;
    wirePlays(c);
    if(cur) (async()=>{ const u=await groupUrl(gid); if(UI.step===4&&UI.group===gid) paintMini('snd-mw1',u,'#f97316');
      if(canHear(gid)){ const v=await gameUrl(gid); if(UI.step===4&&UI.group===gid) paintMini('snd-mw2',v,'#8b8b94'); } })();
    const ra=el('snd-read-a'); if(ra) ra.onclick=readGame;   /* reads right here; then the button plays it */
    c.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>{ UI.group=b.dataset.edit; UI.layer=0; go(UI.group!==FEET&&G(UI.group)?3:2); });
    c.querySelectorAll('[data-rm]').forEach(b=>b.onclick=async()=>{ const id=b.dataset.rm;
      if(id===FEET&&G(FEET)){ const q=await run('clearGroup',{group:FEET}); if(!q.ok){ showErr(q); return; } }   /* your own footstep sound goes too */
      const r=id===FEET?await run('setFootsteps',{loudness:feetCfg().default}):await run('clearGroup',{group:id}); showErr(r); if(r.ok){ ST.project=r.project; render(); } });
    el('snd-more-t').onclick=()=>go(1);
  }
  /* the checklist (decision 6): every tile, made or "Stock GTA (unchanged)" */
  /* tick = the row's box: made, or Headshot when it uses the Hit sound (that row still doesn't count as made) */
  function checkRows(){ const m=made(), ft=ST.footstepTile||{};
    return slotTiles().map(t=>t.id===FEET?{id:FEET,label:ft.label||'Footsteps',line:ft.line||''}:{id:t.id,label:t.label,line:t.line||'',optional:!!t.optional})
      .map(t=>Object.assign(t,{made:!!m[t.id],tick:!!m[t.id]||usesHit(t.id),text:m[t.id]?usesText(t.id):usesHit(t.id)?hitWord('usesHit'):unchanged(t.id)})); }
  function checklistHtml(){ const rows=checkRows(), k=rows.filter(r=>r.made).length;
    return `<h4 class="sn-check-h">Checklist <span class="sn-ckn">${k} of ${rows.length} made</span></h4><div class="sn-check" aria-label="Checklist">${rows.map(x=>`<div class="sn-crow${x.tick?' ok':''}" data-ck="${esc(x.id)}"><span class="sn-box" aria-hidden="true">${x.tick?'✓':''}</span><b>${esc(x.label)}${optTag(x)}</b><span class="sn-ctext">${esc(x.text)}</span><button class="sn-link" data-edit="${esc(x.id)}" aria-label="${esc((x.made?'Edit ':'Make ')+x.label)}">${x.made?'Edit':'Make'}</button></div>`).join('')}</div>
      <p class="sn-note" style="margin-top:6px">${isPack()?'Anything left unticked stays as it is in your base. You can still build the pack.':'Anything left unticked stays the stock GTA sound. You can still build the pack.'}</p>`; }
  function paintChecklist(){ const box=el('snd-ckl'); if(!box) return; box.innerHTML=checklistHtml(); box.querySelectorAll('[data-edit]').forEach(x=>x.onclick=()=>editFrom(x.dataset.edit));
    const k=checkRows().filter(r=>r.made).length, m=el('snd-busy-msg'); if(m&&!UI.busy) m.textContent=buildMsg(k); }
  function editFrom(id){ UI.group=id; UI.layer=0; go(UI.group!==FEET&&G(UI.group)?3:2); }
  function buildMsg(k){ return k?k+' sound'+(k>1?'s':'')+' to swap':isPack()?'Nothing changed yet. Change a sound to make this pack your own.':'Nothing changed yet. Building now keeps every stock GTA sound.'; }

  /* ------------------------------------------------------------ 5 Build (order of the approved mockup) */
  function step5(c){
    /* revsound F2: a sound changed after the build = the pack on disk is old. Not "ready", not installable: build again */
    const stale=!!UI.build&&!!P().packStale, b=stale?null:UI.build, inst=ST.install||{}, k=checkRows().filter(r=>r.made).length;
    c.innerHTML=`<h3>Build your pack</h3><p class="sn-lead">${isPack()?'ModMaker keeps every other sound of your base exactly as it is and only swaps the ones you picked.':'ModMaker keeps every other game sound exactly as it is and only swaps the ones you picked.'}</p>
      <div class="sn-status"><span class="sn-dot ${ST.gameReady?'ok':'warn'}"></span><span style="flex:1;min-width:0">${ST.gameReady?'Your game’s sounds are ready.':canBuild()?'Your loaded pack is ready to build. Read your game too if you want to use its own sounds.':'ModMaker needs a copy of your game’s sounds first. It reads them from your GTA V folder and never changes it.'}</span><button class="sn-sb sn-sm${ST.gameReady?'':' go'}" id="snd-read">${UI.busy==='read'?'<span class="sn-busy"></span> Reading…':ST.gameReady?'Read again':'Read my game'}</button></div>
      <div class="sn-section"><h4>Footstep loudness</h4>${feetKnob()}</div>
      <div class="sn-section"><h4>File size</h4><div class="sn-opts">
        <button class="sn-opt${P().quality==='best'?' sel':''}" data-q="best" aria-pressed="${P().quality==='best'}">Best quality<small>Sounds exactly like your edit</small></button>
        <button class="sn-opt${P().quality==='small'?' sel':''}" data-q="small" aria-pressed="${P().quality==='small'}">Smaller file<small>About 4× smaller, slightly rougher</small></button></div>
        <p class="sn-note" id="snd-size">${esc((P().packEstimate&&P().packEstimate.text)||'Gun-only packs are about 4 MB. Changing footsteps, the hit sound, or other players\' pistol or rifle shots, adds the game\'s shared sounds: about 112 MB.')}</p>
        </div>
      <div class="sn-section sn-ckl" id="snd-ckl">${checklistHtml()}</div>
      <div class="sn-row sn-section sn-gobar"><button class="sn-sb big go" id="snd-build" ${canBuild()&&!UI.busy?'':'disabled'}>${UI.busy==='build'?'<span class="sn-busy"></span> Building…':'Build pack'}</button>
        <span id="snd-busy-msg" class="snd-sum">${UI.busy?'':buildMsg(k)}</span>
      ${UI.busy&&!baseReading()?'<div class="sn-bar"><i id="snd-bar" style="width:'+Math.round(100*(UI.pct||0))+'%"></i></div>':''}</div>
      ${b?`<div class="sn-result"><h4>✓ Congratulations! Pack ready · ${(b.bytes/1048576).toFixed(1)} MB · pack check passed</h4>
        <ul><li>${b.changedWaves} game sound${b.changedWaves!==1?'s':''} swapped</li>${Object.entries(b.containers).map(([kk,v])=>`<li>${kk==='resident'?'Shared game sounds (other players’ shots, footsteps, hits)':'Your own shots'}: ${v.changed} of ${v.banks} sound files changed, the rest kept as they are</li>`).join('')}
        ${(b.notes||[]).map(n=>`<li>${esc(n.text)}</li>`).join('')}${(b.warnings||[]).map(w=>`<li>${esc(w.sound)}: ${esc(w.text)}</li>`).join('')}</ul>
        <div class="sn-row" style="margin-top:12px"><button class="sn-sb go" id="snd-install">${UI.busy==='install'?'<span class="sn-busy"></span> Installing…':'Install into GTA V'}</button><button class="sn-sb" id="snd-show">Show pack folder</button></div></div>`:''}
      ${stale?'<div class="sn-status sn-stale" id="snd-stale" role="status" style="margin-top:14px"><span class="sn-dot warn"></span><span style="flex:1;min-width:0">You changed your sounds after this pack was built. Build the pack again to get your changes in.</span></div>':''}
      ${gameHtml(inst)}`;
    wirePlays(c); wireFeet(paintChecklist);
    c.querySelectorAll('#snd-ckl [data-edit]').forEach(x=>x.onclick=()=>editFrom(x.dataset.edit));
    el('snd-read').onclick=readGame;
    c.querySelectorAll('[data-q]').forEach(x=>x.onclick=async()=>{ const r=await run('setProject',{quality:x.dataset.q}); showErr(r); if(r.ok){ ST.project=r.project; UI.build=null; render(); } });
    el('snd-build').onclick=build;
    const ins=el('snd-install'); if(ins) ins.onclick=()=>{ busyBtn(ins); return swap('install',{}); };
    const sh=el('snd-show'); if(sh) sh.onclick=async()=>{ const r=await api.showPack(); showErr(r); };
    wireGame(c);
  }
  /* ------------------------------------------------------------ in your game (t3snd): one-click swap, back to stock */
  function gameHtml(inst){
    const packs=inst.packs||[], act=inst.active, st=inst.state;
    const line=!inst.gameFound?esc((inst.gameError&&inst.gameError.message)||'Couldn’t find GTA V on this PC.')
      :st==='pack'&&act?'Active pack: <b id="snd-active">'+esc(act.name||'')+'</b>'
      :st==='changed'?esc(inst.changedNote||'A game sound file was changed outside ModMaker.')
      :inst.unsure?esc(inst.unsureNote||'ModMaker can’t tell if the sound files in your game are GTA’s own.')
      :'Stock: your game uses its own sounds.';
    /* the originals may not be GTA's own (inst.unsure, kept by the host over a restart), or another tool's pack is in the game */
    const sure=!inst.unsure&&!(inst.otherPack||[]).length;
    const rows=packs.map(p=>`<div class="sn-crow${p.active&&st==='pack'?' ok':''}" data-pack="${esc(p.id)}"><span class="sn-box" aria-hidden="true">${p.active&&st==='pack'?'✓':''}</span><b>${esc(p.name)}</b><span class="sn-ctext">${(p.bytes/1048576).toFixed(1)} MB · ${esc((p.files||[]).join(', '))}${p.footsteps?' · footsteps':''}${p.activeIsOlder?' · rebuilt since it went in':''}</span>${p.active&&st==='pack'&&!p.activeIsOlder?'<span class="sn-ckn">Active</span>':`<button class="sn-sb sn-sm" data-use="${esc(p.id)}" ${UI.busy?'disabled':''}>Use</button>`}</div>`).join('');
    return `<div class="sn-section" id="snd-game"><h4>In your game</h4><div class="sn-status"><span class="sn-dot ${st==='pack'?'ok':st==='changed'||!inst.gameFound||(inst.unsure&&st!=='pack')?'warn':''}"></span><span style="flex:1;min-width:0">${line}${inst.gameDir?'<small style="display:block">'+esc(inst.gameDir)+'</small>':''}</span>
        <button class="sn-sb sn-sm" id="snd-stock" ${UI.busy?'disabled':''}>Back to stock</button><button class="sn-sb sn-sm" id="snd-pickgta">${inst.gameFound?'Change folder':'Pick GTA V folder'}</button></div>
      ${inst.recovered?'<p class="sn-note">'+esc(inst.recovered)+'</p>':''}
      ${packs.length?'<div class="sn-check" id="snd-packs" aria-label="Your packs">'+rows+'</div><p class="sn-note">'+(sure?'One click swaps: the game’s original files go back first, then the pack you pick goes in. “Back to stock” puts the exact original files back.':'One click swaps the pack you pick into your game. “Back to stock” takes it out again.')+'</p>':'<p class="sn-note">Packs you build show here. Pick one to swap it into your game in one click.</p>'}
      ${inst.oldFivemPack?'<p class="sn-note">An older ModMaker pack is in FiveM’s mods folder. Installing a pack or “Back to stock” takes it out (ModMaker keeps a copy).</p>':''}
      ${inst.otherFivemPack?'<p class="sn-note" id="snd-fivem-other">'+esc(inst.otherFivemPack.text)+'</p>':''}
      <p class="sn-note">${esc(ST.serverNote||'')}</p></div>`;
  }
  async function swap(action,args){ UI.busy='install'; const r=await run(action,args||{}); UI.busy='';
    showErr(r); if(r&&r.code==='pack_stale') P().packStale=true; if(r&&r.install) ST.install=r.install; else await refreshInstall(); render();
    /* Back to stock can end with files that may not be GTA's own ({ok, stock:false}): its message stays, not a short toast */
    if(r&&r.ok){ if(r.stock===false) showErr({ok:false,code:'note',message:r.message,detail:r.notes||[]});
      else { flash(r.message); if((r.notes||[]).length) showErr({ok:false,code:'note',message:r.notes[0],detail:r.notes.slice(1)}); } } return r; }
  function wireGame(c){
    const so=el('snd-stock'); if(so) so.onclick=()=>{ busyBtn(so); return swap('backToStock',{}); };
    c.querySelectorAll('[data-use]').forEach(x=>x.onclick=()=>{ busyBtn(x); return swap('usePack',{id:x.dataset.use}); });
    const pg=el('snd-pickgta'); if(pg) pg.onclick=async()=>{ const r=api.pickGtaDir?await api.pickGtaDir():{ok:false,code:'no_picker',message:'Picking a folder needs the ModMaker app.'};
      if(r&&r.cancelled) return; showErr(r); if(r&&r.ok&&r.install){ ST.install=r.install; render(); } };
  }
  function flash(msg){ if(msg) toast(msg); }
  function toast(t){ const e=el('snd-toast'); if(!e) return; e.textContent=t; e.classList.add('on'); clearTimeout(toast.t); toast.t=setTimeout(()=>e.classList.remove('on'),2600); }
  async function refreshInstall(){ const r=await run('installStatus'); if(r&&r.ok) ST.install=r; if(UI.step===5) render(); }
  async function readGame(){ UI.busy='read'; UI.pct=0; UI.msg='Reading your game’s sounds…'; render(); const m=el('snd-busy-msg'); if(m) m.textContent='Reading your game’s sounds…';
    const r=await run('readGame',{}); UI.busy=''; showErr(r); if(r.ok){ ST.gameReady=true; UI.gameWav={}; await refresh(); } render(); }
  async function build(){ UI.busy='build'; if(window.MMPress) MMPress.begin('sound'); UI.pct=0; UI.build=null; render(); const r=await run('build',{}); UI.busy=''; showErr(r); if(window.MMFail) MMFail.preflight(r,'sound',build);
    if(r.ok){ UI.build=r; P().dirty=false; P().packStale=!!r.packStale; if(window.MMCelebrate) MMCelebrate.exportSucceeded(r); } render(); }

  /* ------------------------------------------------------------ the tab */
  async function boot(){
    if(booting) return booting;
    /* a failed first answer is not remembered (revsound F4): the next click on the tab asks again. "Off" is remembered. */
    booting=(async()=>{ const s=await connect()&&await refresh(); if(!(s&&s.ok)){ booting=null; return false; } if(!s.enabled) return false;
      UI.startNotes=s.startNotes||null;
      if(!root) shell(); document.documentElement.classList.add('snd-live'); /* sound-tool.css hides the tab's Soon pill */
      if(window.MMBeta) window.MMBeta.tab(el('modtab-sound'));   /* the shared Beta badge takes the Soon pill's place */
      return true; })();
    return booting;
  }
  async function sync(){
    const want=document.body.dataset.mod==='sound';
    if(!want){ if(active){ active=false; root.hidden=true; document.body.classList.remove('snd-on'); stopAudio();
      if(ST&&ST.project&&ST.project.dirty&&api) run('autosave'); } return; }
    if(!await boot()||document.body.dataset.mod!=='sound') return;
    active=true; root.hidden=false; document.body.classList.add('snd-on');
    const desc=el('modtype-desc'); if(desc) desc.textContent='Sound packs for FiveM: gunshots, footsteps and hit sounds';
    render();
    /* said once: the host could not bring back the last project (it started empty and kept the file) */
    if(UI.startNotes&&UI.startNotes.length){ const n=UI.startNotes; UI.startNotes=null; showErr({ok:false,code:'project_notes',message:n[0],detail:n.slice(1)}); }
  }
  /* 1.8.9: nothing of this tool runs while the loading screen is up; the tab itself still starts it at once (sync). */
  function afterStart(f){ if(document.getElementById('sl')) window.addEventListener('startuploader:hidden',()=>setTimeout(f,0),{once:true}); else f(); }
  function start(){
    new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['data-mod']});
    sync();
    afterStart(async()=>{ if(booting||!await connect()) return; await run('warm'); boot(); });   /* warm: the slow reading, off the window's thread */
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start); else start();
})();
