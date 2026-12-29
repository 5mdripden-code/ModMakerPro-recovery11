/* ModMaker UI kit: Tracers tab v1 (contract 1.16; gta's FINAL flags, tracer-fields.js is the one table).
   Every flag starts UNSET (null) = stock tracer untouched. Each control shows "Stock" until changed and has a Stock reset;
   null is sent to clear a flag, and export only passes the changed flags. The streak is bullet_tracer
   (pistols, SMGs and rifles). Per-gun flashes and tracer frequency are in weapons.meta. Simple drawn preview: a stylised muzzle flash + tracer + smoke. */
(function(){
'use strict';
const MM=window.MM, TF=window.TRACER_FIELDS; if(!MM||!TF) return;
const {S,$,esc,lineMsg}=MM;
const F=Object.fromEntries(TF.fields.map(f=>[f.param,f]));
const raw=id=>S.params[id]==null?null:S.params[id];
const v=id=>(id!=='tracer-master'&&S.params['tracer-master']==='off'&&/^tracer-/.test(id))?null:raw(id); // 1.7: Tracers Off = the drawn preview and panel show stock
const set=(id,val)=>MM.setParam(id,val,{final:true});
const changed=()=>TF.fields.filter(f=>raw(f.param)!=null);
const STOCK_FLASH='#FFC46B', STOCK_TRACER='#FFD27A'; // drawn-preview stand-ins for the stock look
const RTR=()=>!!window.MMRealTracers; // real tracers module is loaded. It owns the gun row. Fire stays in this panel and drives whichever preview is showing.

/* ---------- panel ---------- */
function slider(f){ return `<div class="sl" id="${f.param}" data-label="${esc(f.label)}" data-hint="${esc(f.hint||'')}" data-min="${f.min}" data-max="${f.max}" data-step="${f.step}" data-default="${f.stockValue}" data-unit="${esc(f.unit||'')}"></div>`; }
function onoff(f){ return `<span class="seg" id="${f.param}" role="radiogroup" aria-label="${esc(f.label)}" style="background:var(--field)"><button data-value="stock">Stock</button><button data-value="on">On</button><button data-value="off">Off</button></span>`; }
function colour(f){ return `<div class="tr-row tr-col" id="${f.param}-row"><span class="lab2">${esc(f.label)}${f.note?`<small>${esc(f.note)}</small>`:''}</span>
  <label class="sw" id="${f.param}-sw" aria-label="${esc(f.label)}"><input type="color" id="${f.param}-pick"></label><input class="cw-in hexin" id="${f.param}-hex" maxlength="7" spellcheck="false" aria-label="${esc(f.label)} hex">
  <button class="tr-stock" data-reset="${f.param}">Stock</button></div><div class="msg" id="${f.param}-msg" hidden><span></span></div>`; }
// 1.7 N4: a refused colour (pure black tracer) offers the darkest colour that works, one click
function offer(id,f,apply){ const m=$(id+'-msg'); if(!m||!f.refuseOffer) return; let b=m.querySelector('.tr-offer');
  if(!b){ b=document.createElement('button'); b.type='button'; b.className='lnk tr-offer'; m.appendChild(b); b.addEventListener('click',()=>{ apply(f.refuseOffer.hex); const hx=$(id+'-hex'); if(hx) hx.value=f.refuseOffer.hex; }); }
  b.textContent=f.refuseOffer.label; }
function section(id,icon,title,right,body){ return `<section class="sec open tr-sec" id="sec-${id}" data-sec="${id}"><div class="sh"><span class="si"><i data-ic="${icon}"></i></span><span class="st">${title}</span><span class="ss">${right||''}</span></div><div class="sb">${body}</div></section>`; }
function build(){
  const box=$('tracers-body');
  box.innerHTML=packCardHtml()+`<div class="tr-top"><span id="tr-summary">Stock tracer</span><span class="sp"></span><button class="link dim" id="btn-tr-reset-all">Reset all to stock</button></div>`
   +(RTR()?'':`<div class="tr-row" id="tracer-weapon-row"><span class="lab2">Gun<small>Preview only. Pistol or rifle art.</small></span><span class="seg" id="tracer-weapon" role="radiogroup" aria-label="Tracer gun" style="background:var(--field)"><button data-value="pistol">Pistol</button><button data-value="rifle">Rifle</button></span></div>`
   +`<div class="note tr-note" id="tr-gun-status" hidden></div>`)
   +`<div class="tr-row" id="tracer-fire-row"><span class="lab2">Fire<small>Preview only. The game weapon sets the real rate.</small></span><span class="seg" id="tracer-fire" role="radiogroup" aria-label="Tracer fire" style="background:var(--field)"><button data-value="single">Single</button><button data-value="auto">Full auto</button></span></div>`
   +section('tr-flash','sparks','Muzzle flash',onoff(F['tracer-muzzle-flash']), slider(F['tracer-muzzle-size'])+slider(F['tracer-muzzle-opacity'])+colour(F['tracer-muzzle-color']))
   +section('tr-line','tracer','Tracer','', slider(F['tracer-length'])+slider(F['tracer-glow-pct'])+colour(F['tracer-color'])   /* 1.4.0: one Glow slider, 0-100%. 100% is the shipped brightness. */
      +`<div class="tr-row" id="tracer-rgb-row"><span class="lab2">${esc(F['tracer-rgb'].label)}<small>${esc(F['tracer-rgb'].hint)}</small></span><button class="tog" id="tracer-rgb" role="switch" aria-checked="false" aria-label="${esc(F['tracer-rgb'].label)}"></button></div>`
)
   +section('tr-smoke','smoke','Tracer smoke',onoff(F['tracer-smoke']), slider(F['tracer-smoke-amount'])
      +`<div class="tr-row" id="tracer-plain-row"><span class="lab2">Plain smoke<small>${esc(F['tracer-plain-smoke'].hint)}</small></span>${onoff(F['tracer-plain-smoke'])}</div>`)
   /* 1.8.2: no separate "Tracer texture" row (#tr-texlib): the Tracer section's Texture row (tracer-look.js) opens the Texture Library */
   +`<div class="note tr-note" id="tr-scope"><i data-ic="info" data-s="13"></i>${esc(TF.scopeNote)} ${esc(TF.stockNote)}</div>`
   +`<div class="note" id="tracer-colour-note" hidden></div>`;
  MM.injectIcons(box);
  box.querySelectorAll('.sl').forEach(el=>{ MM.buildSlider(el); S.params[el.id]=null;
    const lab=el.querySelector('.lab'); const b=document.createElement('button'); b.className='tr-stock tr-reset'; b.dataset.reset=el.id; b.textContent='Stock'; lab.appendChild(b); });
  ['tracer-muzzle-flash','tracer-smoke','tracer-plain-smoke'].forEach(id=>{ MM.buildSeg($(id),val=>set(id,val==='stock'?null:val)); S.params[id]=null; });
  MM.buildToggle($('tracer-rgb'),on=>set('tracer-rgb',on?'on':null)); S.params['tracer-rgb']=null;
  S.params['tracer-muzzle-color']=null; S.params['tracer-color']=null;
  ['tracer-muzzle-color','tracer-color'].forEach(id=>{ const f=F[id], hex=$(id+'-hex'), pick=$(id+'-pick');
    const apply=h=>{ h=String(h||'').trim().toUpperCase(); if(!/^#?[0-9A-F]{6}$/.test(h)){ hex.classList.add('invalid'); return; } if(h[0]!=='#') h='#'+h; hex.classList.remove('invalid');
      if((f.refuse||[]).includes(h)){ lineMsg(id+'-msg',f.refuseMsg); offer(id,f,apply); renderAll(); return; } lineMsg(id+'-msg',''); set(id,h); };
    pick.addEventListener('change',()=>apply(pick.value)); hex.addEventListener('keydown',e=>{ if(e.key==='Enter'){ apply(hex.value); hex.blur(); } }); hex.addEventListener('blur',()=>{ if(hex.value&&hex.value.toUpperCase()!==(v(id)||'')) apply(hex.value); }); });
  box.addEventListener('click',e=>{ const r=e.target.closest('[data-reset]'); if(r&&!r.disabled){ e.stopPropagation(); set(r.dataset.reset,null); lineMsg(r.dataset.reset+'-msg',''); } });
  $('btn-tr-reset-all').addEventListener('click',()=>{ changed().forEach(f=>set(f.param,null)); });
  if($('tracer-weapon')){ MM.buildSeg($('tracer-weapon'),val=>{ S.tracerWeapon=val==='rifle'?'rifle':'pistol'; MM.segs['tracer-weapon'].set(S.tracerWeapon);
    Promise.resolve(MM.bridge.setPreview('tracers.weapon', S.tracerWeapon)).then(()=>loadGun(), ()=>loadGun()); });
  MM.segs['tracer-weapon'].set(S.tracerWeapon==='rifle'||S.tracerWeapon==='ar'?'rifle':'pistol'); }
  if($('tracer-fire')){ S.tracerFire=S.tracerFire==='auto'?'auto':'single'; MM.buildSeg($('tracer-fire'),val=>{ S.tracerFire=val==='auto'?'auto':'single'; MM.segs['tracer-fire'].set(S.tracerFire); syncFire(); draw(); });
    MM.segs['tracer-fire'].set(S.tracerFire); }
}
/* ---------- the Tracer pack card (1.7.6 tracerstab, approved mockup Dec 14 2026) ----------
   The top of the Tracers tab says what this tab builds: its own pack file, how many settings are changed, in which of the three parts,
   and the same line the bar's note carries (which files the build makes). Read-only: every number comes from the design and from
   MM.barKind(), nothing here writes. The Beta note sits in the title row (shared look: beta-badge.js). */
const PACK_PARTS=[['flash','Muzzle flash'],['line','Tracer line'],['smoke','Smoke']];
const partOf=f=>f.group==='flash'?'flash':(f.group==='smoke'||f.param==='tracer-smoke-preset')?'smoke':'line';
function packFile(){ const K=window.MMExportKind; return (K&&K.TRACERS_RPF)||'streamproofed_tracers.rpf'; }
function packCardHtml(){ const B=window.MMBeta;
  return `<div class="tr-pack" id="tr-pack" role="group" aria-label="Tracer pack"><div class="tr-pack-h"><b class="tr-pack-t" id="tr-pack-title">Your pack</b><code class="tr-pack-f" id="tr-pack-file">${esc(packFile())}</code>${B?B.noteHtml():''}<span class="sp"></span><span class="tr-pack-n" id="tr-pack-count">At stock</span>`
   // 1.7.6.1 (Jay, Dec 19): Tracers On / Off at the top. Off = the Blood FX pack with game tracers (tracer-master 'off', host rule)
   +`<span class="tr-pill" role="radiogroup" aria-label="Tracers"><button type="button" role="radio" data-tr-master="on">Tracers on</button><button type="button" role="radio" data-tr-master="off">Off</button></span></div>`
   +`<div class="tr-pack-parts">${PACK_PARTS.map(([id,label])=>`<span class="tr-pack-p" id="tr-pack-p-${id}"><i class="tr-pack-dot" aria-hidden="true"></i><span class="tr-pack-pl">${esc(label)}</span><em id="tr-pack-v-${id}">Stock</em></span>`).join('')}</div>`
   +`<div class="tr-pack-note" id="tr-pack-note"></div></div>`; }
function packCounts(){ const n={flash:0,line:0,smoke:0}; if(raw('tracer-master')==='off') return n; // Tracers Off = nothing in the pack (host rule)
  changed().forEach(f=>{ n[partOf(f)]++; }); return n; }
function renderPack(){ if(!$('tr-pack')) return;
  const n=packCounts(), total=n.flash+n.line+n.smoke, c=$('tr-pack-count');
  c.textContent=total?`${total} change${total>1?'s':''}`:'At stock'; c.classList.toggle('on',!!total);
  PACK_PARTS.forEach(([id])=>{ const p=$('tr-pack-p-'+id); p.classList.toggle('on',n[id]>0); $('tr-pack-v-'+id).textContent=n[id]?n[id]+' set':'Stock'; });
  const off=raw('tracer-master')==='off';
  document.querySelectorAll('[data-tr-master]').forEach(b=>{ const on=(b.dataset.trMaster==='off')===off; b.classList.toggle('on',on); b.setAttribute('aria-checked',String(on)); });
  const pill=document.querySelector('#tr-pack .tr-pill'); if(pill&&!pill.dataset.wired){ pill.dataset.wired='1';
    pill.addEventListener('click',e=>{ const b=e.target.closest('[data-tr-master]'); if(b) MM.setParam('tracer-master', b.dataset.trMaster==='off'?'off':null, {final:true}); }); }
  let line=''; try{ const bar=MM.barKind?MM.barKind('tracers'):null;
    const f=$('tr-pack-file'); if(f&&bar&&bar.files&&bar.files.length) f.textContent=bar.files[0];
    const t=$('tr-pack-title'); if(t&&bar) t.textContent=bar.req==='tracers'?'Tracer pack':'Your pack · Blood FX'+(bar.kind==='both'?' + tracers':''); line=bar?(bar.nothing||!(bar.files&&bar.files.length)?bar.note:(bar.note||('Makes '+bar.files.join(' + ')+'.'))):''; }catch(e){ line=''; }
  const cut=line.indexOf('. '), head=cut>0?line.slice(0,cut+1):line, rest=cut>0?line.slice(cut+1):'';
  $('tr-pack-note').innerHTML=line?`<b>${esc(head)}</b>${esc(rest)}`:''; }
function tracerAbsolute(hex){
  const m=/^#?([0-9a-f]{6})$/i.exec(String(hex||'').trim()); if(!m) return null;
  const n=parseInt(m[1],16), rgb=[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];
  const peak=Math.max(rgb[0],rgb[1],rgb[2]); if(!(peak>0)) return '#000000';
  const out=rgb.map(c=>Math.max(0,Math.min(255,Math.round(c/peak*255))));
  return '#'+out.map(v=>v.toString(16).padStart(2,'0')).join('').toUpperCase();
}
function disabledBy(f){ return Object.entries(f.disabledWhen||{}).some(([k,val])=>v(k)===val); }
function renderAll(){ if(renderPanel()) draw(); }
function renderPanel(){ if(!$('tracer-length')) return false;
  TF.fields.forEach(f=>{ const id=f.param, val=v(id), dis=disabledBy(f);
    if(f.type==='number'){ const sl=MM.sliders[id]; sl.set(val==null?f.stockValue:val); const el=$(id); el.classList.toggle('tr-isstock',val==null);
      const inp=$(id+'-num'); if(val==null&&document.activeElement!==inp) inp.value='Stock'; sl.disable(dis,dis?'Off':null); }
    else if(f.type==='onoff') MM.segs[id].set(val==null?'stock':val);
    else if(f.type==='on'){ MM.toggles[id].set(val==='on'); $(id+'-row').hidden=!(S.caps&&S.caps[f.cap]); }
    else if(f.type==='hex'){ const c=val||f.stockSwatch, sw=$(id+'-sw'); sw.style.background=c; sw.classList.toggle('stock',val==null); $(id+'-pick').value=c.toLowerCase();
      const hx=$(id+'-hex'); if(document.activeElement!==hx){ hx.value=val||''; hx.placeholder='Stock'; } $(id+'-row').classList.toggle('tr-dis',dis);
      const sm=$(id+'-row').querySelector('.lab2 small'); if(id==='tracer-color'){ let s=sm; if(!s){ s=document.createElement('small'); $(id+'-row').querySelector('.lab2').appendChild(s); } s.textContent=dis?'RGB is on':''; s.hidden=!dis;
        const note=$('tracer-colour-note'); if(note){ const lifted=val&&tracerAbsolute(val); const darker=lifted&&lifted!==String(val).toUpperCase();
          note.hidden=!darker; note.textContent=darker?`Dark tracer colours are brightened so they show. This exports as ${lifted}.`:''; } } }
    const rb=document.querySelector(`[data-reset="${id}"]`); if(rb) rb.disabled=val==null||dis; });
  const n=changed().length; $('tr-summary').textContent=n?`${n} change${n>1?'s':''} · the rest stays stock`:'Stock tracer'; $('btn-tr-reset-all').hidden=!n;
  renderPack();
  return true; }
let gunStatus=null;
function gunLine(){ if(RTR()) return 'Drawn tracer preview. In-game look can differ.'; /* 1.7.5 tracerpreview: the real gun view is no longer used on the tracer preview (realtracers-preview.js drawnOnly), so no "loads after a tracer export" */ return gunStatus&&gunStatus.ok?`Game gun loaded: ${gunStatus.label||'Pistol'}. Drawn preview stays on screen.`:'Drawn tracer preview. The real gun loads after a tracer export. This preview uses your current settings.'; }
async function loadGun(){ if(RTR()){ gunStatus=null; return; } const el=$('tr-gun-status'); const cap=!!(S.caps&&S.caps.previewTracers===true), br=MM.bridge;
  if(!cap||!br||typeof br.getPreviewTracers!=='function'){ gunStatus=null; if(el) el.hidden=true; if(S.modType==='tracers'&&$('preview-label')) $('preview-label').textContent=gunLine(); return; }
  let r; try{ r=await br.getPreviewTracers(); }catch(e){ r={ok:false,fallback:'sim'}; }
  gunStatus=r&&r.ok?r:null;
  if(el){ el.hidden=!gunStatus; el.textContent=gunStatus?gunLine():''; }
  if(S.modType==='tracers'&&$('preview-label')) $('preview-label').textContent=gunLine(); }

/* ---------- tab switching ---------- */
const SOON_COPY={
  sky:['Sky','Sky is coming soon. It is its own tab, not part of Blood FX, and it can\'t be exported yet.'],
  killfx:['Kill FX','Kill FX is coming soon. The screen flash isn\'t in this build, and it can\'t be exported yet.'],
  sound:['Sound','Sound packs are coming soon. They can\'t be exported yet.'],
  trees:['Trees','Trees and vegetation are coming soon. They can\'t be exported yet.']
};
function skyLive(){ return !!(window.MM_FEATURES&&window.MM_FEATURES.sky); }
function killLive(){ return !!(window.MM_FEATURES&&window.MM_FEATURES.killfx); }
function setMod(id){
  const tab=id==='fps'&&$('modtab-fps'); if(tab&&tab.hidden) id='bloodfx';      // hidden (app191.fpsTab): the first tab instead of an empty page
  if(MM.track&&id!==S.modType) MM.track('ui.tab',{tab:id});
  if(id!=='sky'&&document.body.classList.contains('app-sky')&&window.MMSky) window.MMSky.setMode('fx');
  const beta=id==='sky'&&window.MMSkyBeta&&MMSkyBeta.live();
  if(id==='sky'&&!beta&&skyLive()&&window.MMSky){ window.MMSky.setMode('sky'); return; }
  const soon=!!SOON_COPY[id]&&!(id==='killfx'&&killLive())&&!beta;
  const tr=id==='tracers', kf=id==='killfx'&&killLive();
  S.modType=id; document.body.dataset.mod=id; MM.renderModTabs();
  $('tracers-body').hidden=!tr; const kb=$('killfx-body'); if(kb) kb.hidden=!kf;
  const sp=$('soon-panel'); if(sp){ sp.hidden=!soon; if(soon){ $('soon-title').textContent=SOON_COPY[id][0]; $('soon-text').textContent=SOON_COPY[id][1]; } }
  const sb=$('sky-beta'); if(sb) sb.hidden=!beta;
  if(window.MMSkyBeta){ if(beta) window.MMSkyBeta.enter(); else window.MMSkyBeta.leave(); }
  document.querySelectorAll('#panel-scroll > section.sec:not(.tr-sec)').forEach(s=>s.hidden=tr||kf||soon||beta);
  const bar=$('export-bar'); if(bar) bar.hidden=!!soon||kf||beta;
  if(MM.resetExportBar) MM.resetExportBar();
  syncView(); /* shows or hides #tracer-stage (SVG elements have no .hidden property) */
  $('modtype-desc').textContent=beta?'Sky dome & Graphics pack for FiveM: 360° sky pictures and your own PNG layers.':soon?SOON_COPY[id][1]:kf?'A short screen flash on a kill. It exports on its own and does not go in the Blood FX pack.':tr?'Bullet tracers for FiveM: muzzle flash, tracer line and smoke':'Kill effect packs for FiveM: smoke, sparks, sign and blood colour';
  $('preview-label').textContent=beta?'Approximate preview. In-game look can differ.':soon?'Coming soon. Nothing here exports yet.':kf?'Approximate preview. In-game look can differ.':tr?gunLine():(MM.preview&&MM.preview.label)||$('preview-label').textContent;
  MM.renderExportNote(); const sc=$('panel-scroll'); if(sc) sc.scrollTop=0; if(tr){ loadGun(); if(!raf) open(); } /* item 6: syncView above already opened it (fade in, shot 1 at once); no hold here */
  if(window.MMKillFX){ if(kf) window.MMKillFX.enter(); else window.MMKillFX.leave(); } }

/* ---------- which preview is on screen ----------
   History: up to 1.7.5 the Blood FX builder hid the Tracers tab and lent this panel (#tracers-body) to its Extras / Tracers step, so the
   tracer preview had to follow the panel, not the tab (1.7.4 fix for "nothing in the sim changes when I click through").
   1.7.6 tracerstab: the tracer panel lives on the Tracers tab only (the builder's Extras / Tracers step and its lend are gone), so the tracer
   preview is on screen exactly while that tab is open. body[data-trview="1"] stays the one flag the styles and the other previews read. */
function viewOn(){ return S.modType==='tracers'; }
let viewWas=null;
function syncView(){ const on=viewOn(), g=$('tracer-stage'); if(!g) return on;
  if(g.hasAttribute('hidden')===on) g.toggleAttribute('hidden',!on);
  if(on){ if(document.body.dataset.trview!=='1') document.body.dataset.trview='1'; } else if(document.body.dataset.trview) delete document.body.dataset.trview;
  renderTarget();
  if(on!==viewWas){ viewWas=on; if(on){ if(S.modType!=='tracers'&&$('preview-label')){ const lab=$('preview-label'); if(lab.dataset.trPrev==null) lab.dataset.trPrev=lab.textContent; lab.textContent=gunLine(); } open(); }
    else { cancelAnimationFrame(raf); raf=0; const lab=$('preview-label'); if(lab&&lab.dataset.trPrev!=null){ if(S.modType!=='tracers') lab.textContent=lab.dataset.trPrev; delete lab.dataset.trPrev; } if(MM.preview&&MM.preview.dirty) MM.preview.dirty(); } }
  return on; }
/* A control changed (or the preview just came on screen): fire a shot now. The line is only up for 0.06 s x Stay of each 1.1 s cycle (the
   game's hang time), so without this a change showed up to a second later, for a blink.
   A fired shot is HELD on screen for HOLD_MS (its first frame, at HOLD_AGE), then plays on at game speed: at game speed the line is up for
   60 ms of every 1.1 s, so a look that just changed was on screen 5 % of the time (the 1.7.4 acceptance suite's CTRL rows saw 0.00 % change
   0.9 s after a click; Jay: "nothing in the sim is changing"). Dragging a slider keeps kicking, so the line stays up while it moves.
   The hold is at least HOLD_MS AND at least HOLD_FRAMES drawn frames: on a slow renderer (software GL, a VM, the test harness) a frame can take
   longer than a second, and a time-only hold would show the change for one or two frames. */
const HOLD_MS=1600, HOLD_FRAMES=45, HOLD_AGE=0.02;
let holdUntil=0, holdLeft=0;
/* the held frame: the shot's brightest after the muzzle flash's own frame. The rule's opacity keys peak 15 % into the life (stock superalpha:
   9 ms at Stay 1, 45 ms at Stay 5), but the first FLASH_S (20 ms) is the one frame the flash lights the streak: holding that frame would show a
   one-frame look as the steady one (and hide most of Glow On / Off). HOLD_AGE when the look table is not there. */
function holdAge(){ const L=window.MMTracerLookSim, G=L&&L.game; if(!G||!G.SUPERALPHA||!G.life) return HOLD_AGE;
  const pk=G.SUPERALPHA.reduce((a,k)=>k[1]>a[1]?k:a,[0,-1])[0], s=Math.max(G.FLASH_S||0,G.life(L.effective?L.effective(S.params):null)*pk);
  return s>0&&isFinite(s)?s:HOLD_AGE; }
function kick(){ t0=performance.now(); holdUntil=t0+HOLD_MS; holdLeft=HOLD_FRAMES; if(viewOn()){ if(FREEZE==null) loop(); else draw(); } }
/* 1.7.5 item 6 (the website hero sim): the tracer preview came on screen. The target fades in (fadeAt, GL.targetFade) and the cycle starts
   at once with shot 1 at age 0 (no 1.6 s hold: that is for a control change, kick()), then one shot per 1.1 s (Single) or 680 rpm (Full auto). */
let fadeAt=-1e9;
function open(){ const n=performance.now(); fadeAt=n; t0=n; holdUntil=0; holdLeft=0; if(viewOn()){ if(FREEZE==null) loop(); else draw(); } }

/* ---------- drawn preview ---------- */
const FREEZE=(()=>{ const m=/freeze=([\d.]+)/.exec(location.search); return m?+m[1]:null; })();
let raf=0, t0=performance.now(), atMs=null; // atMs: a pinned time for MMTracers.drawAt
function rnd(seed){ let x=Math.sin(seed*999.13)*43758.5453; return x-Math.floor(x); }
function hsl(h,s,l){ return `hsl(${Math.round(h)},${s}%,${l}%)`; }
function shownReal(){ const api=window.MMRealTracers, cur=api&&api.current&&api.current();
  if(!cur||typeof cur.status!=='function'||typeof cur.setFire!=='function') return null;
  let st; try{ st=cur.status(); }catch(e){ return null; }
  if(!st||(st.state!=='real'&&st.state!=='loading')) return null;
  return {cur:cur, fire:st.fire==='auto'?'auto':'semi'}; }
let fireSent=null;
function syncFire(){ const real=shownReal();
  if(!real){ fireSent=null; return; }
  const want=S.tracerFire==='auto'?'auto':'semi';
  if(fireSent==null){ if(real.fire!==want) real.cur.setFire(want, true); fireSent=want; return; }
  if(real.fire!==fireSent){ S.tracerFire=real.fire==='auto'?'auto':'single'; if(MM.segs['tracer-fire']) MM.segs['tracer-fire'].set(S.tracerFire); fireSent=real.fire; return; }
  if(want!==fireSent){ real.cur.setFire(want, true); fireSent=want; } }
function autoShots(nowS){ const interval=60/680, phase=((nowS%interval)+interval)%interval, out=[];
  for(let i=0;i<6;i++){ const age=phase+i*interval, t=age/1.1; if(t>0.4) break; out.push({t,cyc:Math.floor((nowS-age)/interval)}); }
  return out.length?out:[{t:0,cyc:0}]; }
/* Blood FX 3D scene in the Tracers tab (preview-camera3d.js, window.MMBfx3d): the SAME backdrop and the SAME pinhole camera as the Blood FX preview
   (Scene / Sky / Camera / FOV pickers and the camera distance are shared state). The target board stands on the ground where the Blood FX ped stands,
   d metres away, and is projected with that camera, so it shrinks with 1/d and its foot stays on the ground; the gun is held low left in front of the
   lens. Only the two end points and the backdrop come from here: the tracer, smoke and flash drawing below is unchanged.
   The backdrop is the stage-sized picture as the SVG's CSS background (set only when it changes), not an <image> inside the per-frame markup.
   null = Classic (scene set to Classic, a host that draws its own frames, or no canvas): the drawn grid and sky as before.
   Target board: 0.42 m radius, centre 1.61 m up (its post reaches the ground): MMTracerLookSim.game.TARGET. 1.7.5: d is the tracer preview's own
   target distance (targetM() below), no longer the Blood FX camera distance. */
/* 1.7.5 one tracer preview (Jay: "the other backdrops shouldnt be there"): the tracer is always drawn on the Sunset 3D scene with the SUNSET sky,
   lit as Day (Sunset lights as Day, app.js SKY_LIGHT). The Blood FX sky choice (S.pvSky, shared with the Blood FX preview) is not changed or read
   here, and the Day / Sunset / Night and Sky pickers are hidden while the tracer preview is on screen (scene-themes.css): they swapped the backdrop. */
/* 1.7.5 item 6: superseded. The tracer preview draws over the LIVE Blood FX scene (its own sky and light): no TRACER_SKY backdrop. */
const TH=()=>window.MMSceneThemes||null;
/* 1.7.4 scene themes (scene-themes.js, themes/): the scene the tracer preview draws over. '3d' (the Blood FX 3D scene), 'classic' (the drawn
   grid) or 'image' (a picture theme). Before the theme list is read: the Blood FX scene choice, as before. */
function sceneKind(){ const T=TH(); if(T&&T.kind) return T.kind(); const s3=window.MMPreviewCamera&&window.MMPreviewCamera.scene; return s3&&s3.on?'3d':'classic'; }
/* A picture theme: its picture is its own element under this SVG (scene-themes.js). Here only the two end points: the target stands on the
   picture's ground, the gun low left on the stage (MMSceneThemes.anchors, stage px -> viewBox units). null = not a picture theme. */
function sceneTheme(g){ const T=TH(), th=T&&T.active&&T.active(); if(!th||th.kind!=='image'||!T.anchors) return null;
  const r=g.getBoundingClientRect(), W=r.width, H=r.height; if(!(W>1&&H>1)) return null;
  const sc=Math.max(W/1000,H/620), vx=(1000-W/sc)/2, vy=(620-H/sc)/2, A=T.anchors(th,W,H), api=window.MMPreviewCamera;
  if(api&&(api.horizon==null||Math.abs(api.horizon-A.horizon)>5e-4)){ api.horizon=A.horizon; try{ document.dispatchEvent(new CustomEvent('mm-pv-horizon',{detail:A.horizon})); }catch(e){} }
  return {id:th.id,light:th.light,T:{x:vx+A.T[0]/sc,y:vy+A.T[1]/sc},ts:A.r/sc/60,foot:{x:vx+A.foot[0]/sc,y:vy+A.foot[1]/sc},rr:A.r/sc,M:{x:vx+A.M[0]/sc,y:vy+A.M[1]/sc}}; }
/* 1.7.5 item 6 (Jay, Dec 14 5:36 AM: "the scene doesn't change, the guy keeps standing there, the target just appears, and you start seeing
   the tracer cycle", the website hero sim). The tracer preview no longer paints a sky / ground of its own: #tracer-stage is a TRANSPARENT
   layer over the live Blood FX scene (the same canvas, ped, sky, sun and shadows, not reloaded or re-rendered), and the target is projected
   with that scene's OWN camera: the Blood FX camera distance (S.pvDistance, MMBfx3d.metres, as preview-scene.js camDist), camera height and
   FOV (MMPreviewCamera.scene). The board stands targetM() metres out (item 5) and TARGET.side x the stage width right of the lens axis, so it
   is beside / behind the standing ped, never on him, and the shot does not go at him. Nothing here moves the camera.
   liveScene3d(): the Blood FX scene is the Sunset 3D one (else Classic: the classic end points over the classic scene). */
function liveScene3d(){ const s3=window.MMPreviewCamera&&window.MMPreviewCamera.scene; return !!(window.MMBfx3d&&s3&&s3.on&&!(S.caps&&S.caps.previewScene3d===false)); }
function camM(){ const B=window.MMBfx3d, m=B&&B.metres?B.metres(S.pvDistance):null; return m!=null?m:(B&&B.PRESETS?B.PRESETS.mid:5.5); }
function liveLight(){ return S.pvLight==='night'?'night':'day'; } // the Blood FX scene's own light (app.js SKY_LIGHT: Sunset lights as Day)
function scene3d(g){ const B=window.MMBfx3d, api=window.MMPreviewCamera, s3=api&&api.scene;
  if(!liveScene3d()) return null;
  const r=g.getBoundingClientRect(), W=r.width, H=r.height; if(!(W>1&&H>1)) return null;
  const sc=Math.max(W/1000,H/620), vx=(1000-W/sc)/2, vy=(620-H/sc)/2;        // viewBox 1000 x 620, preserveAspectRatio slice: stage px -> viewBox units
  /* 1.7.5 item 5: the target stands targetM() game metres away (its own saved setting, default 25 m, 5-60 m). Item 6: seen through the
     Blood FX camera (camD). MMTracerLookSim.game.view is the one place the target, its size and the muzzle are worked out. */
  const GL=window.MMTracerLookSim&&window.MMTracerLookSim.game;
  /* 1.7.6 pole: cam = the camera the live scene's backdrop was last drawn with (preview-scene.js, MMPreviewCamera.live): the dolly camera, or
     the shooter's rig camera. camD / ch / vfov only rebuild the dolly camera before a 3D backdrop has been drawn. */
  const V=GL&&GL.view?GL.view(B,{W,H,d:targetM(),camD:camM(),ch:s3.ch,vfov:s3.vfov,cam:api.live||null}):null; if(!V) return null;
  /* the standing Blood FX ped (the same camera: its feet at C.feet, C.pedPx tall), padded: the shot passes BEHIND him (masked there), as on
     the hero, so it never reads as a shot at him. PED_BOX: half width / head room as a share of his height */
  const C=V.C, ph=C.pedPx/sc, fx=vx+C.feet[0]/sc, fy=vy+C.feet[1]/sc;
  return {C,d:V.d,camD:V.camD,cam:V.scene,T:{x:vx+V.T.x/sc,y:vy+V.T.y/sc},ts:V.r/sc/60,footY:vy+V.footY/sc,foot:{x:vx+V.foot.x/sc,y:vy+V.foot.y/sc},
    M:{x:vx+V.M.x/sc,y:vy+V.M.y/sc},ped:{x0:fx-PED_BOX.half*ph,x1:fx+PED_BOX.half*ph,y0:fy-(1+PED_BOX.head)*ph,y1:fy+PED_BOX.foot*ph}}; }
const PED_BOX={half:0.2,head:0.1,foot:0.04};
const pedShown=()=>S.pedOn!==false; // Figure On / Off (app.js setFigure); on unless turned off                                    // muzzle: 0.33 f left of the lens axis, 0.19 f under the stage centre (above the picker row and the label)
/* ---------- 1.7.5 item 5: target distance ----------
   S.trTargetM: game metres shooter -> target, null = the default (MMTracerLookSim.game.TARGET.defaultM, 25 m). The Target slider on the
   tracer preview (#preview-tracer-dist, shown only while the tracer preview is on screen) moves it live and saves it on release:
   setPreview('tracers.targetM', m) -> getAppState().preview.tracerTargetM, read back at init. */
function TGT(){ const GL=window.MMTracerLookSim&&window.MMTracerLookSim.game; return GL&&GL.TARGET?GL:null; }
function targetM(){ const GL=TGT(); return GL?GL.targetM(S.trTargetM):25; }
const mText=v=>(Math.round(v*10)/10).toFixed(1).replace(/\.0$/,'')+' m';
function renderTarget(){ const w=$('preview-tracer-dist'), i=$('preview-tracer-dist-input'), o=$('preview-tracer-dist-value'), GL=TGT(); if(!w||!i||!GL) return;
  const on=viewOn()&&liveScene3d(); if(w.hidden===on) w.hidden=!on; // only the 3D scene places the target in metres
  if(+i.min!==GL.TARGET.minM||+i.max!==GL.TARGET.maxM){ i.min=GL.TARGET.minM; i.max=GL.TARGET.maxM; i.step=GL.TARGET.stepM; }
  const m=targetM(); if(document.activeElement!==i||+i.value!==m) i.value=m; if(o) o.textContent=mText(m); i.setAttribute('aria-valuetext',mText(m)); }
let targetIn=0; // 1.7.5 item 6: the last slider input; a move after a pause fades the board in at its new distance (a drag keeps it in)
function setTarget(v,save){ const GL=TGT(); if(!GL) return null; const m=GL.targetM(v), was=S.trTargetM; S.trTargetM=m; renderTarget();
  const n=performance.now(); if(!save&&was!==m&&n-targetIn>400) fadeAt=n; if(!save) targetIn=n; if(viewOn()) kick();
  if(save&&MM.bridge&&MM.bridge.setPreview) Promise.resolve(MM.bridge.setPreview('tracers.targetM',m)).catch(()=>{});
  return m; }
function draw(){ const g=$('tracer-stage'); if(!g||g.hasAttribute('hidden')) return;
  syncFire();
  const S3=scene3d(g), TM=S3?null:sceneTheme(g);
  if(g.style.backgroundImage) g.style.backgroundImage=''; // 1.7.5 item 6: no backdrop of its own, the live Blood FX scene shows through
  g.dataset.scene=S3?'3d':TM?'theme':'classic'; g.dataset.theme=TM?TM.id:''; g.dataset.targetM=S3?String(S3.d):''; g.dataset.camM=S3?String(S3.camD):'';
  const P=1.1, pn=performance.now(), held=atMs==null&&FREEZE==null&&(pn<holdUntil||holdLeft>0); if(held){ t0=pn-holdAge()*1000; if(holdLeft>0) holdLeft--; } // held: the cycle carries on from the held frame
  const now=atMs!=null?atMs:FREEZE!=null?FREEZE*1000:pn-t0; g.dataset.held=held?'1':'';
  const auto=S.tracerFire==='auto';
  const shots=auto?autoShots(now/1000):[{t:(now/1000%P)/P,cyc:Math.floor(now/1000/P)}];
  const cyc=shots[0].cyc, t=shots[0].t;
  const flashOn=v('tracer-muzzle-flash')!=='off', ms=v('tracer-muzzle-size')??1, mc=v('tracer-muzzle-color')||STOCK_FLASH,
    mo=Math.max(.1,Math.min(1,(+(v('tracer-muzzle-opacity')??100)||100)/100));   // 1.8.2 muzzle opacity (muzzle_flash.py)
  const LSL=window.MMTracerLookSim, len=LSL&&LSL.scaledLength?LSL.scaledLength(v('tracer-length')??1,LSL.effective(S.params)):v('tracer-length')??1, glow=glowMul(), rgb=v('tracer-rgb')==='on'||v('tracer-rgb')==='shot', rgbShot=v('tracer-rgb')==='shot', picked=v('tracer-color'), tc=picked?tracerAbsolute(picked)||picked:STOCK_TRACER;
  const smokeOn=v('tracer-smoke')!=='off', sa=v('tracer-smoke-amount')??1, plain=v('tracer-plain-smoke')==='on';
  // Target sits near the far corner (about 3.5x the old streak). Both ends stay inside the frame.
  const M={x:80,y:545}, T={x:930,y:78}; if(S3){ Object.assign(M,S3.M); Object.assign(T,S3.T); } else if(TM){ Object.assign(M,TM.M); Object.assign(T,TM.T); }
  const TS=S3?S3.ts:TM?TM.ts:1, dx=T.x-M.x, dy=T.y-M.y, D=Math.hypot(dx,dy), ux=dx/D, uy=dy/D;
  /* the light the tracer is painted in: a picture theme's own light, else the live Blood FX scene's light (item 6: Sunset lights as Day, app.js S.pvLight) */
  const lt=TM?TM.light:liveLight();
  /* 1.7.5 item 6: no sky gradient, no floor grid, no gun silhouette: the layer is transparent over the live Blood FX scene (the website
     hero sim has no gun either; the muzzle flash stays at the same muzzle point, lower left) */
  const o=[`<defs><filter id="trg" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${(4*glow).toFixed(1)}"/></filter><filter id="trs" x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation="9"/></filter><radialGradient id="trsm"><stop offset="0" stop-color="#d4d8e4" stop-opacity=".9"/><stop offset=".55" stop-color="#c8cdda" stop-opacity=".35"/><stop offset="1" stop-color="#c8cdda" stop-opacity="0"/></radialGradient>
    <radialGradient id="trf"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="${mc}"/><stop offset="1" stop-color="${mc}" stop-opacity="0"/></radialGradient></defs>`];
  if(TM) o.push(`<ellipse data-k="target-shadow" cx="${TM.foot.x.toFixed(1)}" cy="${TM.foot.y.toFixed(1)}" rx="${(TM.rr*1.5).toFixed(1)}" ry="${(TM.rr*.32).toFixed(1)}" fill="rgba(0,0,0,.5)"/>`); // picture theme: a contact shadow where the target's post meets the picture's ground
  // target board (60 units radius at scale 1; the 3D scene scales it to 0.42 m at the target's depth). Item 6: it fades in (GL.targetFade)
  const LG=window.MMTracerLookSim&&window.MMTracerLookSim.game, fk=atMs!=null||FREEZE!=null||!LG||!LG.targetFade?1:LG.targetFade(pn-fadeAt);
  /* 1.7.6 pole: the post runs from under the board DOWN TO ITS GROUND POINT (the 3D scene's projected foot, or a picture theme's foot), in the
     board's own units, so its base is on the ground at every distance, camera and scale; Classic keeps its fixed 230-unit post */
  const PF=S3?S3.foot:TM?TM.foot:null, gTx=+T.x.toFixed(1), gTy=+T.y.toFixed(1), gTS=+TS.toFixed(4), pn2=v=>(+v.toFixed(2)).toString(); // the values the transform below is written with
  const pf=PF&&gTS>0?{x:(PF.x-gTx)/gTS,y:Math.max(40,(PF.y-gTy)/gTS)}:{x:0,y:230};
  o.push(`<g opacity="${(.9*fk).toFixed(3)}" data-k="target" data-fade="${fk.toFixed(3)}" transform="translate(${T.x.toFixed(1)} ${T.y.toFixed(1)}) scale(${TS.toFixed(4)})"><polygon data-k="post"${PF?` data-foot="${PF.x.toFixed(2)},${PF.y.toFixed(2)}"`:''} points="-6,40 6,40 ${pn2(pf.x+6)},${pn2(pf.y)} ${pn2(pf.x-6)},${pn2(pf.y)}" fill="#1a1d29"/><circle r="60" fill="#151826" stroke="#2a2f45" stroke-width="3"/><circle r="38" fill="none" stroke="#2a2f45" stroke-width="3"/><circle r="14" fill="#2a2f45"/></g>`);
  /* 1.7.5 item 6: the line passes behind the standing ped (a mask with his box cut out), never across him */
  const pb=S3&&S3.ped&&pedShown()?S3.ped:null;
  if(pb) o.push(`<defs><mask id="trped" maskUnits="userSpaceOnUse" x="-2000" y="-2000" width="5000" height="5000"><rect x="-2000" y="-2000" width="5000" height="5000" fill="#fff"/><rect data-k="ped-box" x="${pb.x0.toFixed(1)}" y="${pb.y0.toFixed(1)}" width="${(pb.x1-pb.x0).toFixed(1)}" height="${(pb.y1-pb.y0).toFixed(1)}" rx="${((pb.x1-pb.x0)/3).toFixed(1)}" fill="#000"/></mask></defs><g mask="url(#trped)" data-k="behind-ped">`);
  shots.forEach((shot,si)=>{ const t=shot.t, cyc=shot.cyc, age=t*P; /* age: seconds since this shot */
  /* GAME LOOK (Dec 13 2026; the one table every tracer preview reads: MMTracerLookSim.game in preview-sim/tracer-look-sim.js).
     The tracer does not fly. The WHOLE line muzzle -> target is there from the first frame for its life (0.06 s x Stay), fades with the
     rule's own opacity keys and is gone. It is a thin wedge: about 0.5 % of the frame height at the muzzle (Glow On), a bit wider for
     Glow Off and dark colours, almost a point at the target. Glow On burns to a pale core with a coloured edge and a 1-2 px halo;
     Glow Off is the colour lit by the scene (Day / Night) with normal blending. Smoke is one faint thin wisp for about 0.3 s, tinted
     by the smoke preset, and there is none when the Smoke switch is Off. */
  const LSIM=window.MMTracerLookSim, GL=LSIM&&LSIM.game; if(!GL) return;
  const U=620, wAt=(w0,s)=>w0*(1-(1-GL.TAPER)*s/D), pt=(s,off)=>(M.x+ux*s-uy*off).toFixed(1)+','+(M.y+uy*s+ux*off).toFixed(1); /* U: the picture is 620 units high */
  const wedge=(s0,s1,w0)=>pt(s0,wAt(w0,s0)/2)+' '+pt(s1,wAt(w0,s1)/2)+' '+pt(s1,-wAt(w0,s1)/2)+' '+pt(s0,-wAt(w0,s0)/2);
  if(si===0) o.push(`<defs><filter id="trh" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${(GL.HALO_PX*U/1080).toFixed(2)}"/></filter><filter id="trw" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2"/></filter></defs>`);
  // smoke: a thin faint wisp along the whole line (lingers about 0.3 s after the shot)
  const SMK=GL.smoke(S.params), SP=GL.smokePaint(SMK,lt,age);
  if(SP) o.push(`<polygon data-k="smoke" data-wisp="${SMK.preset||'stock'}" points="${wedge(0,D,SP.widthFrac*U)}" fill="${GL.css(SP.rgb)}" opacity="${SP.alpha.toFixed(3)}" filter="url(#trw)"/>`);
  // tracer (plain smoke: smoke only, no coloured line)
  const LK=window.MMTracerLookSim.effective(S.params); /* 1.7.1: the Tracer look (Line / Wave / Your word, Thickness, Stay); null = the old look */
  /* LK.draw is how the pack draws it. 1.7.6 (no Glow switch, every colour solid): always 'off' = normal blending, held opaque, LK.bold
     widens it (Thickness multiplies on top). 'on' / 'legacy' (additive) no longer come from effective(); the old look (LK null) still
     draws additive, as its pack does. Additive is mix-blend-mode plus-lighter (screen where a browser does not know it). */
  const lifeS=GL.life(LK), lr=age/lifeS; /* hang time: LIFE_S x LK.stay (x LK.lifeScale: the standard RGB's longer life) */
  if(!plain&&lr>=0&&lr<=1){ const gOn=!LK||LK.draw==='on', gOff=!!LK&&LK.draw==='off', th=LK?LK.thickness*LK.bold:1, shotOn=LK?!!LK.shot:rgbShot, rainbow=LK?!!LK.rgb:(rgb&&!rgbShot);
    const colHex=shotOn?LSIM.shotHex(cyc):(LK?LK.colour:tc); /* 1.7.3 RGB Cycle (tracer-rgb shot): one colour per shot (cyc is the shot's number), also for the old look with it saved. Standard RGB: the fill is the rainbow below */
    const PT=GL.paint(LK,rainbow?[1,1,1]:(GL.hexRgb(colHex)||[1,1,1]),lt,{ageS:age,flash:flashOn,glow,own:shotOn}), w0=PT.widthFrac*U, fade=GL.fade(lr,LK)*PT.alpha*(rainbow&&PT.blend==='add'?PT.core[0]:1);
    const s0=D*(1-Math.min(1,Math.max(0.05,len))); /* #5 Tracer length under 1 (every look: the export keeps it): a shorter line that still ENDS at the target, as the game ends it at the crosshair; 1 and above is the whole line */
    const bm=PT.blend==='add'?'screen;mix-blend-mode:plus-lighter':'normal', ga=`data-colour="${colHex}" data-glow="${LK?LK.draw:'old'}" data-dark="${LK&&LK.dark?1:0}" data-rgb="${rainbow?1:0}" data-shot="${shotOn?1:0}" data-width="${th}" data-kind="${PT.kind}" data-life="${lifeS.toFixed(3)}" data-w0="${w0.toFixed(2)}" style="mix-blend-mode:${bm}"`;
    let edge=GL.css(PT.edge), core=GL.css(PT.core); const ang=Math.atan2(dy,dx)*180/Math.PI, style=LK?LK.style:'line';
    if(rainbow){ /* 1.7.4 (clip A): the hue wheel along the line times the colour key at this moment of the life (MMTracerLookSim.rainbowStops(lr)), the white band at the gun end only for a saved Start: White. No start saved (the old look with RGB saved too) is Start: Black, clip A, as its pack is */
      const gid='tlrgb'+si, own=(style==='word'&&LK&&LK.word)||(LK&&LK.tex&&LK.tex.mask), gx=own?[s0,0,D,0]:[M.x+ux*s0,M.y+uy*s0,T.x,T.y]; /* the word and a server texture are drawn in their own rotated space (origin at the muzzle), so their gradient runs along x there; the rainbow covers the drawn line (a shortened line too) */
      o.push(`<defs><linearGradient id="${gid}" data-rainbow="1" gradientUnits="userSpaceOnUse" x1="${gx[0].toFixed(1)}" y1="${gx[1].toFixed(1)}" x2="${gx[2].toFixed(1)}" y2="${gx[3].toFixed(1)}">${LSIM.rainbowStops(lr,29,LK?LK.rgbStart:null).map(z=>`<stop offset="${z[0].toFixed(3)}" stop-color="${z[1]}"/>`).join('')}</linearGradient></defs>`);
      edge=core='url(#'+gid+')'; }
    const halo=(pts,k)=>PT.haloPx&&gOn?`<polygon points="${pts}" fill="${edge}" filter="url(#trh)" opacity="${k}"/>`:'';
    /* 1.7.4 (C.9): Line, Wave and Your word (any colour, RGB Cycle too) fade in at the gun end like the pack's picture (tools/tracer_word.py taper):
       a mask over the drawn line, 0 at the muzzle end rising to 1 at GUN_TAPER of the line (GL.along: the pictures' bunching). Not the rainbow, not a server texture */
    let tm=''; if(!rainbow&&!(LK&&LK.tex)&&LSIM.tapers&&LSIM.tapers(S.params)){ const tid='tltp'+si, e=s0+(D-s0)*GL.along(LSIM.GUN_TAPER), gx0=M.x+ux*s0, gy0=M.y+uy*s0;
      o.push(`<defs><linearGradient id="${tid}g" gradientUnits="userSpaceOnUse" x1="${gx0.toFixed(1)}" y1="${gy0.toFixed(1)}" x2="${(M.x+ux*e).toFixed(1)}" y2="${(M.y+uy*e).toFixed(1)}">${LSIM.taperStops(9).map(z=>`<stop offset="${z[0].toFixed(3)}" stop-color="#fff" stop-opacity="${z[1].toFixed(3)}"/>`).join('')}</linearGradient><mask id="${tid}" maskUnits="userSpaceOnUse" x="-2000" y="-2000" width="5000" height="5000"><rect x="-2000" y="-2000" width="5000" height="5000" fill="url(#${tid}g)"/></mask></defs>`);
      tm=` mask="url(#${tid})" data-taper="${LSIM.GUN_TAPER.toFixed(4)}"`; }
    const WM=LK&&!LK.tex&&style==='word'&&LSIM.wordMask?LSIM.wordMask(LK):null; /* 1.7.6: Your word is the export's own picture (host-drawn), laid along the line like a server texture, with the gun-end taper */
    if(LK&&(WM||(LK.tex&&LK.tex.mask))){ /* a server texture: its own picture (the cell the pack is made from) laid along the WHOLE line as a mask, in slices so it narrows toward the target and bunches there like the other pictures (GL.along, GL.TAPER); filled with the colour, the shot's colour or the rainbow. The grey levels of the art stay */
      const N=WM?16:8, MK=WM||LK.tex.mask, mid='tltex'+si, box=`x="${s0.toFixed(1)}" y="${(-w0/2).toFixed(1)}" width="${(D-s0).toFixed(1)}" height="${w0.toFixed(1)}"`; let sl='';
      for(let i=0;i<N;i++){ const a0=s0+(D-s0)*GL.along(i/N), a1=s0+(D-s0)*GL.along((i+1)/N), q=wAt(w0,(a0+a1)/2);
        sl+=`<svg x="${a0.toFixed(2)}" y="${(-q/2).toFixed(2)}" width="${(a1-a0+0.3).toFixed(2)}" height="${q.toFixed(2)}" viewBox="${(256*i/N).toFixed(2)} 0 ${(256/N).toFixed(2)} 32" preserveAspectRatio="none"><image href="${MK}" width="256" height="32" preserveAspectRatio="none"/></svg>`; }
      o.push(`<defs><mask id="${mid}" maskUnits="userSpaceOnUse" ${box}>${sl}</mask></defs>`);
      o.push(`<g opacity="${fade.toFixed(3)}" data-look="${WM?'word':'tex'}" ${WM?`data-word-style="${LK.wordStyle}" data-word-spacing="${LK.wordSpacing}"`:`data-tex="${LK.tex.id}"`} data-span="${(D-s0).toFixed(0)}" ${ga}${WM?tm:''}><g transform="translate(${M.x.toFixed(1)} ${M.y.toFixed(1)}) rotate(${ang.toFixed(1)})">${PT.haloPx&&gOn?`<g filter="url(#trh)" opacity=".6"><rect ${box} fill="${edge}" mask="url(#${mid})"/></g>`:''}<rect data-k="tex" ${box} fill="${gOff||rainbow?edge:core}" mask="url(#${mid})"/></g></g>`); }
    else if(style==='wave'){ /* the ribbon of the pack's picture over the WHOLE line: 4 whole waves, bunching toward the far end (GL.WAVE, GL.along); over 100 % the swing stays the 100 % one (waveAmp, 1.7.4 RGBLOOK-5) */
      const W=GL.WAVE, N=120, up=[], dn=[]; for(let i=0;i<=N;i++){ const vv=i/N, sx=s0+(D-s0)*GL.along(vv), q=wAt(w0,sx), off=q*W.amp*(LK&&LSIM.waveAmp?LSIM.waveAmp(LK.thickness):1)*Math.sin(2*Math.PI*W.periods*vv), hw=Math.max(0.35,q*W.stroke/2); up.push(pt(sx,off+hw)); dn.push(pt(sx,off-hw)); }
      const pts=up.concat(dn.reverse()).join(' ');
      o.push(`<g opacity="${fade.toFixed(3)}" data-look="wave" data-span="${(D-s0).toFixed(0)}" ${ga}${tm}>${halo(pts,'.7')}<polygon points="${pts}" fill="${gOff||rainbow?edge:core}" stroke="${gOff||rainbow?'none':edge}" stroke-width=".6" stroke-linejoin="round"/></g>`); }
    else if(style==='word'&&LK.word){ /* the typed word along the WHOLE line, first letter at the muzzle, repeated as the picture repeats it and shrinking toward the target */
      const w=LK.text||String(LK.word).split('|')[0], n=Math.max(1,Math.min(6,Math.floor((248+23)/(26*0.55*w.length+23)))); let tx2='';
      for(let i=0;i<n;i++){ const a0=s0+(D-s0)*GL.along(i/n), a1=s0+(D-s0)*GL.along((i+0.86)/n), fs=Math.max(2,wAt(w0,(a0+a1)/2)*0.8);
        tx2+=`<text x="${a0.toFixed(1)}" y="0" dominant-baseline="central" font-family="Barlow Condensed,Arial Narrow,Impact,sans-serif" font-weight="700" font-size="${fs.toFixed(1)}" textLength="${Math.max(2,a1-a0).toFixed(1)}" lengthAdjust="spacingAndGlyphs" fill="${gOff||rainbow?edge:core}">${esc(w)}</text>`; }
      o.push(`<g opacity="${fade.toFixed(3)}" data-look="word" data-span="${(D-s0).toFixed(0)}" ${ga}${tm}>${LK.band?`<polygon points="${wedge(s0,D,w0)}" fill="rgb(96,96,96)" opacity=".4"/>`:''}<g transform="translate(${M.x.toFixed(1)} ${M.y.toFixed(1)}) rotate(${ang.toFixed(1)})">${PT.haloPx&&gOn?`<g filter="url(#trh)" opacity=".6">${tx2}</g>`:''}${tx2}</g></g>`); }
    else if(!rainbow&&GL.softOn&&GL.softOn(LK)){ /* t176fix item 5: the soft Line, as its pack draws it (GL.SOFT_LINE = tools/tracer_word.py render_soft_line):
       an opaque core, a soft glow around it (a blurred wedge, a little darker), a slight extra taper toward the far end and a streak fade
       (the glow fainter by the gun). px: one pixel of the 32-px cell; the cell is the whole quad (w0 is the share SHOWN of it) */
      const SL=GL.SOFT_LINE, px=w0/(GL.SHOWN[PT.kind]||1)/SL.cellPx, span=Math.max(1e-6,D-s0);
      const sw=(s0_,s1_,half)=>{ const k=s=>1-SL.taper*(s-s0)/span, h=s=>wAt(half*2,s)/2*k(s); return pt(s0_,h(s0_))+' '+pt(s1_,h(s1_))+' '+pt(s1_,-h(s1_))+' '+pt(s0_,-h(s0_)); };
      const sid='tlsoft'+si, gx0=M.x+ux*s0, gy0=M.y+uy*s0, glowCol=GL.css(PT.edge.map(c=>c*(SL.edgeRgb+(1-SL.edgeRgb)*0.5)));
      o.push(`<defs><filter id="${sid}f" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${(SL.sigma*0.5*px).toFixed(2)}"/></filter><linearGradient id="${sid}g" gradientUnits="userSpaceOnUse" x1="${gx0.toFixed(1)}" y1="${gy0.toFixed(1)}" x2="${T.x.toFixed(1)}" y2="${T.y.toFixed(1)}"><stop offset="0" stop-color="#fff" stop-opacity="${SL.streak}"/><stop offset="1" stop-color="#fff" stop-opacity="1"/></linearGradient><mask id="${sid}m" maskUnits="userSpaceOnUse" x="-2000" y="-2000" width="5000" height="5000"><rect x="-2000" y="-2000" width="5000" height="5000" fill="url(#${sid}g)"/></mask></defs>`);
      o.push(`<g opacity="${fade.toFixed(3)}" data-look="line" data-soft="1" data-span="${(D-s0).toFixed(0)}" ${ga}${tm}><g mask="url(#${sid}m)"><polygon data-k="glow" points="${sw(s0,D,(SL.core+0.9*SL.sigma)*px)}" fill="${glowCol}" opacity=".85" filter="url(#${sid}f)"/></g><polygon data-k="core" points="${sw(s0,D,SL.core*px)}" fill="${GL.css(PT.core)}"/></g>`); }
    else o.push(`<g opacity="${fade.toFixed(3)}" data-look="line" data-span="${(D-s0).toFixed(0)}" ${ga}${tm}>${halo(wedge(s0,D,w0+2*PT.haloPx*U/1080),'.6')}<polygon points="${wedge(s0,D,w0)}" fill="${edge}"/>${PT.coreFrac<1&&!rainbow?`<polygon data-k="core" points="${wedge(s0,D,w0*PT.coreFrac)}" fill="${core}"/>`:''}</g>`); }
  // muzzle flash
  if(flashOn&&t<.14){ const a=1-t/.14, R=46*ms*(.8+.2*a), MZ=window.MMMuzzleTex&&MMMuzzleTex.svg?MMMuzzleTex.svg(R,mc,o.length):null; /* 1.8.2: the picked muzzle texture (tracers/muzzle-texswap.js) in place of the drawn spikes */
    /* 1.8.5: as the 1.8.4 export: a picked picture faces the camera, upright and centred on the muzzle (no turn, no offset). A glint alone keeps the stock flash under it */
    const MZpic=!!MZ&&MZ.indexOf('data-mzt-pic=')>=0;
    if(!MZpic)
    o.push(`<g data-k="muzzle" opacity="${(a*mo).toFixed(2)}" transform="translate(${M.x+ux*8} ${M.y+uy*8}) rotate(${(Math.atan2(dy,dx)*180/Math.PI).toFixed(1)})"><ellipse rx="${(R*1.25).toFixed(1)}" ry="${(R*.75).toFixed(1)}" cx="${(R*.55).toFixed(1)}" fill="url(#trf)"/>
      ${[0,1,2,3,4].map(i=>{ const an=(i-2)*22, l=R*(1.1+(i%2)*.5); return `<path d="M0 0 L${(Math.cos(an*Math.PI/180)*l).toFixed(1)} ${(Math.sin(an*Math.PI/180)*l).toFixed(1)}" stroke="${mc}" stroke-width="${(6*ms).toFixed(1)}" stroke-linecap="round" opacity=".8" filter="url(#trg)"/>`; }).join('')}
      <circle r="${(R*.32).toFixed(1)}" fill="#fff"/></g>`);
    if(MZ) o.push(`<g data-k="muzzle" opacity="${(a*mo).toFixed(2)}" data-mzt-flash="1" transform="translate(${M.x} ${M.y})">${MZ}</g>`);
    o.push(`<circle cx="${M.x}" cy="${M.y}" r="${(160*ms).toFixed(0)}" fill="${mc}" opacity="${(.10*a*mo).toFixed(3)}" filter="url(#trs)"/>`); }
  });
  if(pb) o.push('</g>');
  g.innerHTML=o.join(''); g.dataset.t=t.toFixed(3); g.dataset.fire=auto?'auto':'single'; g.dataset.cyc=String(cyc); g.dataset.age=(now/1000).toFixed(3); /* item 6: shot number and seconds since the cycle started (tests, shots) */ g.dataset.flags=changed().map(f=>f.param).join(','); }
function glowMul(){
  // 100% = the shipped brightness (engine multiplier 1). A saved 1.3.x multiplier is used until the slider moves.
  const pct=v('tracer-glow-pct'); if(pct!=null&&pct!=='') return Math.max(0,Math.min(100,Number(pct)))/100;
  const g=v('tracer-glow'); return g==null?1:Number(g);
}
const away=()=>{ const V=window.ModMakerPreview; return !!(V&&(V.windowHidden&&V.windowHidden()||V.beneath&&V.beneath())); };
function loop(){ cancelAnimationFrame(raf); const step=()=>{ raf=0; if(away()) return; /* 1.8.8: nothing to draw while minimised */ draw(); if(viewOn()&&FREEZE==null) raf=requestAnimationFrame(step); }; step(); }
['visibilitychange','mm-win'].forEach(n=>document.addEventListener(n,()=>{ if(!raf&&viewOn()&&FREEZE==null&&!away()) loop(); }));
// A frozen preview (?freeze=, QA and screenshots) has no frame loop: redraw when a stage control changes the camera or the sky, and when the crest decal has loaded.
if(FREEZE!=null){ const again=()=>{ if(viewOn()) setTimeout(draw,0); }; ['click','input','change'].forEach(n=>document.addEventListener(n,e=>{ if(e.target.closest&&e.target.closest('#preview-stage,#bfx-pvo')) again(); }));
  window.addEventListener('resize',again); if(window.MMBfx3d&&window.MMBfx3d.onAsset) window.MMBfx3d.onAsset(again); }

/* ---------- wiring ---------- */
/* a tracer control changed: the panel at once, and fire a shot so the change shows at once.
   1.7.5 lag (Jay: "the tracer preview lags when selecting options"): one click writes several params (a Style chip: tracer-style, -color,
   -thickness-pct, -duration-pct, maybe -smoke / -word; each setParam fires this hook), and each hook did renderAll() (a full SVG rebuild) AND
   kick() (loop(): another one), so one Style click rebuilt the whole SVG 22 times in the click handler, a colour 5-6 times, each with a layout
   read (scene3d getBoundingClientRect). Now the panel still updates per param, and the drawing is ONE rebuild per burst, in a microtask
   (same task, before the next paint: no added delay). The frame loop then carries on as before. */
let drawQ=false, kickQ=false;
function scheduleDraw(kickIt){ if(kickIt) kickQ=true; if(drawQ) return; drawQ=true;
  const run=()=>{ drawQ=false; const k=kickQ; kickQ=false; if(k&&viewOn()) kick(); else draw(); };
  if(typeof queueMicrotask==='function') queueMicrotask(run); else Promise.resolve().then(run); }
MM.hook('renderTracers',id=>{ if(renderPanel()) scheduleDraw(!!(id&&!S.applying&&viewOn())); });
MM.hook('init',st=>{ const saved=st&&((st.preview&&st.preview.tracersFireMode)||(st.tracers&&st.tracers.fireMode));
  if(saved==='auto'||saved==='semi'||saved==='single') S.tracerFire=saved==='auto'?'auto':'single';
  { const tm=st&&st.preview&&st.preview.tracerTargetM, GL=TGT(); S.trTargetM=tm!=null&&tm!==''&&GL?GL.targetM(tm):null; // 1.7.5 item 5: the saved target distance (null = default)
    const i=$('preview-tracer-dist-input'); if(i){ i.addEventListener('input',()=>setTarget(i.value,false)); i.addEventListener('change',()=>setTarget(i.value,true)); } }
  build(); TF.fields.forEach(f=>{ if(st&&f.param in (MM.S.params)) {} }); MM.bridge.getParams().then(p=>{ TF.fields.forEach(f=>{ if(p&&f.param in p) S.params[f.param]=p[f.param]; }); renderAll(); MM.renderExportNote&&MM.renderExportNote(); }).catch(()=>renderAll());
  $('modtype-tabs').addEventListener('click',e=>{ const b=e.target.closest('[data-mod]'); if(b&&!b.disabled) setMod(b.dataset.mod); });
  document.body.dataset.mod=S.modType; loadGun();
  // 1.7.6 Beta rule (Jay, Dec 14 2026 5:10 PM PT): the standalone Tracers tab wears the shared Beta badge; Beta replaces its "New" pill
  if(window.MMBeta) MMBeta.tab($('modtab-tracers'));
  MM.hook('exportsChanged',()=>renderPack()); // an install / uninstall changes which files the tracer build makes (the card's line)
  if(TH()&&TH().onChange) TH().onChange(()=>{ renderTarget(); if(viewOn()) kick(); }); // a scene theme was picked (scene-themes.js loads after this file, so it is asked for here)
  syncView(); });
MM.hook('stateStart',name=>{ if(!/^tracers/.test(name)&&S.modType==='tracers') setMod('bloodfx'); });
MM.hook('state',name=>{ if(name==='tracers'||name==='tracers-more'||name==='tracers-rgb'){ setMod('tracers'); if(name==='tracers-more'&&$('tracer-glow-pct')) $('tracer-glow-pct').scrollIntoView&&$('tracer-glow-pct').scrollIntoView({block:'nearest'}); return true; } });
window.MMTracers={setMod,draw,renderAll,changed,F,syncView,viewOn,kick,open,sceneKind,setTarget,targetM,liveScene3d,camM};
/* tests and screenshots: draw the frame sec seconds after a shot and hand back the stage. The line is only up for 0.06 s x Stay of the
   1.1 s loop (the game's hang time), so a check cannot wait for it; the frame loop simply carries on from that moment. */
/* drawAt(sec): the drawing sec seconds after a shot. The time is pinned for this one draw: draw() lays the page out (getBoundingClientRect)
   before it reads the clock, and on a busy machine that alone can take longer than the 0.06 s the line is up. */
window.MMTracers.drawAt=function(sec){ const ms=(+sec||0)*1000; t0=performance.now()-ms; atMs=ms; try{ draw(); }finally{ atMs=null; } return $('tracer-stage'); };
})();
