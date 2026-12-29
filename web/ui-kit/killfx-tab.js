/* Kill FX tab. On / Off, Flash or Vignette, a hue, then Install to game.
   1.8.2: Install to game (primary, one click) saves the checked copy (same export + check as before), backs up the
   first original (SHA256 sidecar, never overwritten), writes citizen\common\data\timecycle and shows Undo right there.
   Save a copy to a folder (the old Create pack) still writes the edited timecycle_mods_4.xml in the exports folder.
   Drop-in from the result dialog still backs up the first original, then writes the game file. Undo restores it.
   The Blood FX pack is not touched. mock-killfx.js is not loaded. */
'use strict';
(function(){
let M,$,S;
const K={on:true,design:'flash',hue:268,sat:100,val:100,bw:false,filter:'none',highlight:false,hlCol:'#FFFFFF',busy:false,playing:true,freeze:null};
const CYC=1.6, KILL=0.25, LEN=0.75;
const SL={flash:[80,72],vignette:[85,38]};
const SW=[{h:0,n:'Red'},{h:40,n:'Gold'},{h:130,n:'Green'},{h:188,n:'Cyan'},{h:220,n:'Blue'},{h:268,n:'Purple'},{h:318,n:'Pink'}];
const DESIGNS=[{id:'flash',name:'Flash',sub:'A quick bright flash'},{id:'vignette',name:'Vignette',sub:'Coloured screen edges'}];
const HELP='Players need Screen Kill Effect turned on in their game settings.';
/* 1.8.1: screen filters. Each one is stock GTA timecycle settings inside the game's own kill effect.
   Invert is an approximation (opposite colour, washed out); the game has no true colour invert. */
const FILTERS=[{id:'none',n:'None'},{id:'tv_static',n:'TV static'},{id:'invert',n:'Invert',approx:true},{id:'flash_white',n:'Flash white'},
  {id:'ped_light',n:'Ped light'},{id:'fisheye',n:'Fisheye'},{id:'cctv',n:'CCTV'},{id:'camcorder',n:'Camcorder'}];
const FILTER_TIP={none:'No screen filter',tv_static:'Noise and scanlines, like a TV between channels',invert:'Opposite colour, washed out. Close to an invert: the game has no true colour invert.',
  flash_white:'The white flash look',ped_light:'Lights up players in your colour',fisheye:'Bends the screen like a fisheye lens',cctv:'Grey security camera with noise and scanlines',camcorder:'Home video grain, faint scanlines and soft edges'};
const filterName=id=>(FILTERS.find(f=>f.id===id)||FILTERS[0]).n;
/* 1.8.2 White Player Highlight: the ped light vars only, its own tint (default white), separate from the screen colour.
   Same swatches as killfx_modifier.HIGHLIGHT_SWATCHES. */
const HL_NAME='White Player Highlight';
const HL_SW=[{id:'white',n:'White',c:'#FFFFFF'},{id:'pink',n:'Pink',c:'#FF4FC8'},{id:'cyan',n:'Cyan',c:'#00E5FF'},{id:'red',n:'Red',c:'#FF2A2A'},{id:'neon_green',n:'Neon Green',c:'#39FF14'}];
const hlName=c=>{ const s=HL_SW.find(x=>x.c===String(c||'').toUpperCase()); return s?s.n:String(c||'').toUpperCase(); };
const hexOk=c=>/^#[0-9A-Fa-f]{6}$/.test(String(c||''));
function hueName(h){ h=((h%360)+360)%360; return h<15?'Red':h<40?'Orange':h<62?'Gold':h<90?'Lime':h<150?'Green':h<178?'Teal':h<200?'Cyan':h<240?'Blue':h<258?'Indigo':h<290?'Purple':h<330?'Pink':h<350?'Rose':'Red'; }
function hsl2hex(h,s,l){ s/=100; l/=100; const k=n=>(n+h/30)%12, a=s*Math.min(l,1-l), f=n=>l-a*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1)));
  return '#'+[f(0),f(8),f(4)].map(x=>Math.round(x*255).toString(16).padStart(2,'0')).join('').toUpperCase(); }
function hsv2hex(h,s,v){ h=((h%360)+360)%360; const f=n=>{ const k=(n+h/60)%6; return v-v*s*Math.max(0,Math.min(k,4-k,1)); };
  return '#'+[f(5),f(3),f(1)].map(x=>Math.round(Math.max(0,Math.min(1,x))*255).toString(16).padStart(2,'0')).join('').toUpperCase(); }
/* The picked colour: the design's own lightness, then the wheel's saturation / brightness (100 / 100 = the old colour). */
const grey=()=>K.bw||K.filter==='cctv';
const colourOf=(d,h)=>{ if(K.sat===100&&K.val===100&&!grey()) return hsl2hex(h,SL[d][0],SL[d][1]); return hsl2hex(h,grey()?0:SL[d][0]*K.sat/100,SL[d][1]*K.val/100); };
const cssCol=(h,a)=>grey()?`hsla(0,0%,${Math.round(72*K.val/100)}%,${a})`:`hsla(${h},${Math.round(82*K.sat/100)}%,${Math.round(60*K.val/100)}%,${a})`;
const PLAY='<svg class="ic" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>';

function build(){
  const box=$('killfx-body');
  box.innerHTML=`<div class="kfx-head on" id="kfx-head">
      <div class="kfx-ht"><h2 class="kfx-h">Kill FX</h2><p class="kfx-sub">A quick screen effect every time you get a kill.</p></div>
      <button class="kfx-onoff" id="kfx-on" role="switch" aria-checked="true" aria-label="Kill FX on or off"><span class="tog" aria-hidden="true"></span><b id="kfx-on-t">On</b></button>
    </div>
    <div class="kfx-offban" id="kfx-offban" hidden>Kill FX is OFF, turn it on to include it in your export.</div>
    <div class="kfx-in" id="kfx-in">
      <div class="kfx-lab" id="kfx-lab-design"><b class="kfx-n">1</b>Pick a design</div>
      <div class="kfx-cards" role="radiogroup" aria-labelledby="kfx-lab-design">${DESIGNS.map(d=>`<button class="kfx-card" role="radio" aria-checked="false" data-v="${d.id}" id="kfx-card-${d.id}">
          <span class="kfx-th"><canvas id="kfx-th-${d.id}" aria-hidden="true"></canvas></span>
          <span class="kfx-ct"><b>${d.name}</b><small>${d.sub}</small></span><span class="kfx-ck" aria-hidden="true">${M.ic('check',14,3)}</span></button>`).join('')}</div>
      <div class="kfx-lab" id="kfx-lab-hue"><b class="kfx-n">2</b>Pick a colour<span class="kfx-read" id="kfx-read"><i class="kfx-dot" id="kfx-dot"></i><b id="kfx-hue-name">Purple</b></span></div>
      <input type="range" class="kfx-hue" id="kfx-hue" min="0" max="360" step="1" value="268" aria-labelledby="kfx-lab-hue" aria-valuetext="Purple">
      <div class="kfx-sws" role="group" aria-label="Quick colours">${SW.map(s=>`<button class="kfx-sw" data-h="${s.h}" aria-label="${s.n}" title="${s.n}" style="--c:hsl(${s.h},82%,60%)"></button>`).join('')}</div>
      <div class="kfx-wh" id="kfx-wh">
        <canvas class="kfx-wheel" id="kfx-wheel" width="152" height="152" role="slider" tabindex="0" aria-label="Colour wheel: angle is the colour, distance from the middle is how strong it is" aria-valuemin="0" aria-valuemax="360"></canvas>
        <div class="kfx-whc">
          <div class="kfx-sl"><span>Strength</span><em id="kfx-sat-em">100%</em></div>
          <input type="range" class="kfx-rng" id="kfx-sat" min="0" max="100" step="1" value="100" aria-label="Colour strength">
          <div class="kfx-sl"><span>Brightness</span><em id="kfx-val-em">100%</em></div>
          <input type="range" class="kfx-rng" id="kfx-val" min="10" max="100" step="1" value="100" aria-label="Colour brightness">
          <button class="kfx-bw" id="kfx-bw" role="switch" aria-checked="false" title="Black and white: the screen goes grey on a kill"><span class="tog" aria-hidden="true"></span><b>B&amp;W</b></button>
        </div>
      </div>
      <div class="kfx-lab" id="kfx-lab-filter"><b class="kfx-n">3</b>Screen filter<span class="kfx-read" id="kfx-filter-read">None</span></div>
      <div class="kfx-fls" role="radiogroup" aria-labelledby="kfx-lab-filter">${FILTERS.map(f=>`<button class="kfx-fl" role="radio" aria-checked="false" data-f="${f.id}" id="kfx-fl-${f.id}" title="${FILTER_TIP[f.id]}">${f.n}${f.approx?'<sup>≈</sup>':''}</button>`).join('')}</div>
      <div class="kfx-lab" id="kfx-lab-hl"><b class="kfx-n">4</b>Player highlight<span class="kfx-read" id="kfx-hl-read">Off</span></div>
      <button class="kfx-hl" id="kfx-hl" role="switch" aria-checked="false" title="Lights up players on a kill (ped light). Its own colour, separate from the screen colour."><span class="tog" aria-hidden="true"></span><b>${HL_NAME}</b></button>
      <div class="kfx-hlrow" id="kfx-hlrow">
        <div class="kfx-sws kfx-hlsws" role="group" aria-label="Highlight tint">${HL_SW.map(s=>`<button class="kfx-sw kfx-hlsw" data-c="${s.c}" data-id="${s.id}" aria-label="${s.n}" title="${s.n}" style="--c:${s.c}"></button>`).join('')}</div>
        <label class="kfx-hlpick" title="Pick any highlight colour">Own colour <input type="color" id="kfx-hl-col" value="#ffffff" aria-label="Highlight tint colour"></label>
      </div>
      <p class="kfx-approx" id="kfx-approx" hidden>${M.ic('info',13)}<span>Invert is close, not exact: the game has no true colour invert, so it uses the opposite colour and washes the screen out.</span></p>
      <p class="kfx-len">${M.ic('timing',13)}Lasts 0.75 s, the game's own length.</p>
    </div>
    <p class="kfx-note" id="kfx-note">${M.ic('info',14)}<span>${HELP}</span></p>`;
  const foot=document.createElement('div'); foot.className='kfx-foot'; foot.id='kfx-foot'; foot.hidden=true;
  foot.innerHTML=`<button class="btn primary kfx-create kfx-install" id="kfx-install">${M.ic('game',17)}<span id="kfx-install-t">Install to game</span></button><small class="kfx-cap" id="kfx-cap">Backs up your original. Undo anytime.</small>
    <div class="msg xr-reason kfx-err" id="kfx-err" role="alert" hidden></div>
    <div class="kfx-applied" id="kfx-applied" hidden><span class="kfx-ap-t" id="kfx-ap-t"></span><button class="kfx-undo" id="kfx-undo">${M.ic('undo',14)}Undo</button></div>
    <button class="kfx-save" id="kfx-create">${M.ic('folder',14)}<span id="kfx-create-t">Save a copy to a folder</span></button>`;
  $('panel').appendChild(foot);
  M.injectIcons&&M.injectIcons(box);
  $('kfx-on').addEventListener('click',()=>{ K.on=!K.on; send(true); render(); });
  box.querySelectorAll('.kfx-card').forEach(b=>b.addEventListener('click',()=>{ if(!K.on) return; K.design=b.dataset.v; send(true); render(); }));
  box.querySelector('.kfx-cards').addEventListener('keydown',e=>{ if(!/^Arrow/.test(e.key)||!K.on) return; e.preventDefault(); K.design=K.design==='flash'?'vignette':'flash'; send(true); render(); $('kfx-card-'+K.design).focus(); });
  const hue=$('kfx-hue'); hue.addEventListener('input',()=>{ K.hue=+hue.value; render(); send(false); }); hue.addEventListener('change',()=>send(true));
  box.querySelectorAll('.kfx-sw[data-h]').forEach(b=>b.addEventListener('click',()=>{ if(!K.on) return; K.hue=+b.dataset.h; render(); send(true); }));      /* the tints of the highlight have no hue */
  wireWheel(); const sat=$('kfx-sat'), val=$('kfx-val');
  sat.addEventListener('input',()=>{ K.sat=+sat.value; render(); send(false); }); sat.addEventListener('change',()=>send(true));
  val.addEventListener('input',()=>{ K.val=+val.value; render(); send(false); }); val.addEventListener('change',()=>send(true));
  $('kfx-bw').addEventListener('click',()=>{ if(!K.on) return; K.bw=!K.bw; render(); send(true); });
  box.querySelectorAll('.kfx-fl').forEach(b=>b.addEventListener('click',()=>{ if(!K.on) return; K.filter=b.dataset.f; render(); send(true); }));
  $('kfx-hl').addEventListener('click',()=>{ if(!K.on) return; K.highlight=!K.highlight; render(); send(true); });
  box.querySelectorAll('.kfx-hlsw').forEach(b=>b.addEventListener('click',()=>{ if(!K.on) return; K.highlight=true; K.hlCol=b.dataset.c; render(); send(true); }));
  const hlc=$('kfx-hl-col'); hlc.addEventListener('input',()=>{ if(!K.on) return; K.highlight=true; K.hlCol=hlc.value.toUpperCase(); render(); send(false); }); hlc.addEventListener('change',()=>send(true));
  box.querySelector('.kfx-fls').addEventListener('keydown',e=>{ if(!/^Arrow/.test(e.key)||!K.on) return; e.preventDefault(); const i=FILTERS.findIndex(f=>f.id===K.filter), d=/Right|Down/.test(e.key)?1:-1;
    K.filter=FILTERS[(i+d+FILTERS.length)%FILTERS.length].id; render(); send(true); $('kfx-fl-'+K.filter).focus(); });
  $('kfx-install').addEventListener('click',installNow); $('kfx-create').addEventListener('click',create); $('kfx-undo').addEventListener('click',undo);
  $('kfx-replay').addEventListener('click',()=>{ t0=performance.now(); K.playing=true; renderPlay(); });
  $('kfx-play').addEventListener('click',()=>{ K.playing=!K.playing; if(K.playing) t0=performance.now()-pausedAt*1000; renderPlay(); });
}
/* Colour wheel: angle = hue, distance from the middle = saturation. Drag, click, or arrow keys (left/right hue, up/down saturation). */
function drawWheel(){ const cv=$('kfx-wheel'); if(!cv) return; const x=cv.getContext('2d'), W=cv.width, R=W/2-4, c=W/2;
  x.clearRect(0,0,W,W);
  if(!cv._disc){ const img=x.createImageData(W,W); for(let j=0;j<W;j++) for(let i=0;i<W;i++){ const dx=i-c, dy=j-c, r=Math.hypot(dx,dy), o=(j*W+i)*4; if(r>R+1) continue;
      const h=(Math.atan2(dy,dx)*180/Math.PI+360)%360, hex=hsv2hex(h,Math.min(1,r/R),1); img.data[o]=parseInt(hex.slice(1,3),16); img.data[o+1]=parseInt(hex.slice(3,5),16); img.data[o+2]=parseInt(hex.slice(5,7),16); img.data[o+3]=r>R?Math.round(255*(R+1-r)):255; }
    cv._disc=img; }
  x.putImageData(cv._disc,0,0);
  if(K.val<100){ x.fillStyle=`rgba(0,0,0,${((100-K.val)/100).toFixed(3)})`; x.beginPath(); x.arc(c,c,R+1,0,Math.PI*2); x.fill(); }
  if(grey()){ x.save(); x.globalCompositeOperation='saturation'; x.fillStyle='#808080'; x.beginPath(); x.arc(c,c,R+1,0,Math.PI*2); x.fill(); x.restore(); }
  const a=K.hue*Math.PI/180, r=R*K.sat/100, px=c+Math.cos(a)*r, py=c+Math.sin(a)*r;
  x.lineWidth=3; x.strokeStyle='#fff'; x.fillStyle=hsv2hex(K.hue,grey()?0:K.sat/100,K.val/100); x.beginPath(); x.arc(px,py,8,0,Math.PI*2); x.fill(); x.stroke();
  x.lineWidth=1; x.strokeStyle='rgba(0,0,0,.6)'; x.beginPath(); x.arc(px,py,9.5,0,Math.PI*2); x.stroke();
  cv.setAttribute('aria-valuenow',String(Math.round(K.hue))); cv.setAttribute('aria-valuetext',hueName(K.hue)+', strength '+K.sat+'%'); }
function wheelPick(e,final){ const cv=$('kfx-wheel'), b=cv.getBoundingClientRect(), s=cv.width/b.width, c=cv.width/2, R=c-4;
  const dx=(e.clientX-b.left)*s-c, dy=(e.clientY-b.top)*s-c;
  K.hue=Math.round((Math.atan2(dy,dx)*180/Math.PI+360)%360); K.sat=Math.round(Math.min(1,Math.hypot(dx,dy)/R)*100); render(); send(final); }
function wireWheel(){ const cv=$('kfx-wheel'); let drag=false;
  cv.addEventListener('pointerdown',e=>{ if(!K.on) return; drag=true; cv.setPointerCapture&&cv.setPointerCapture(e.pointerId); wheelPick(e,false); });
  cv.addEventListener('pointermove',e=>{ if(drag) wheelPick(e,false); });
  const end=e=>{ if(!drag) return; drag=false; wheelPick(e,true); }; cv.addEventListener('pointerup',end); cv.addEventListener('pointercancel',()=>{ drag=false; send(true); });
  cv.addEventListener('keydown',e=>{ if(!K.on) return; const st=e.shiftKey?15:3;
    if(e.key==='ArrowLeft') K.hue=(K.hue-st+360)%360; else if(e.key==='ArrowRight') K.hue=(K.hue+st)%360;
    else if(e.key==='ArrowUp') K.sat=Math.min(100,K.sat+5); else if(e.key==='ArrowDown') K.sat=Math.max(0,K.sat-5); else return;
    e.preventDefault(); render(); send(true); }); }
const lookOpts=()=>({preset:K.design,hue:K.hue,colour:colourOf(K.design,K.hue),sat:K.sat,val:K.val,bw:K.bw,filter:K.filter,highlight:K.highlight,highlightColour:K.hlCol});
let sendT=0;
function send(final){ clearTimeout(sendT); const go=()=>M.bridge.setKillFlash(K.on?lookOpts():{preset:'off'}).then(r=>{ if(r&&r.ok===false) M.showError(r.error||'Kill FX setting failed'); }).catch(e=>M.showError(e));
  if(final) go(); else sendT=setTimeout(go,120); }
function render(){ const on=K.on, nm=hueName(K.hue), c=`hsl(${K.hue},82%,60%)`;
  const head=$('kfx-head'); if(head){ head.classList.toggle('on',on); head.classList.toggle('off',!on); }
  const ban=$('kfx-offban'); if(ban) ban.hidden=on;
  $('kfx-on').classList.toggle('on',on); $('kfx-on').setAttribute('aria-checked',on); $('kfx-on').querySelector('.tog').classList.toggle('on',on); $('kfx-on-t').textContent=on?'On':'Off';
  $('kfx-on').title=on?'Kill FX is on':'Kill FX is off';
  const inn=$('kfx-in'); inn.classList.toggle('off',!on); inn.toggleAttribute('inert',!on); inn.setAttribute('aria-disabled',String(!on));
  document.querySelectorAll('.kfx-card').forEach(b=>{ const s=b.dataset.v===K.design; b.classList.toggle('sel',s); b.setAttribute('aria-checked',s); b.tabIndex=s?0:-1; });
  $('kfx-hue').value=K.hue; $('kfx-hue').setAttribute('aria-valuetext',nm); $('kfx-hue').style.setProperty('--c',c);
  $('kfx-hue-name').textContent=grey()?'Black & White':nm; $('kfx-dot').style.background=cssCol(K.hue,1);
  document.querySelectorAll('.kfx-sw').forEach(b=>b.classList.toggle('sel',Math.abs(+b.dataset.h-K.hue)<1));
  $('kfx-sat').value=K.sat; $('kfx-sat-em').textContent=grey()?'Grey':K.sat+'%'; $('kfx-sat').disabled=grey();
  $('kfx-val').value=K.val; $('kfx-val-em').textContent=K.val+'%';
  const bw=$('kfx-bw'); bw.classList.toggle('on',K.bw); bw.setAttribute('aria-checked',String(K.bw)); bw.querySelector('.tog').classList.toggle('on',K.bw);
  document.querySelectorAll('.kfx-fl').forEach(b=>{ const s=b.dataset.f===K.filter; b.classList.toggle('sel',s); b.setAttribute('aria-checked',String(s)); b.tabIndex=s?0:-1; });
  $('kfx-filter-read').textContent=filterName(K.filter); $('kfx-approx').hidden=K.filter!=='invert';
  const hl=$('kfx-hl'); hl.classList.toggle('on',K.highlight); hl.setAttribute('aria-checked',String(K.highlight)); hl.querySelector('.tog').classList.toggle('on',K.highlight);
  $('kfx-hl-read').innerHTML=K.highlight?`<i class="kfx-dot" style="background:${K.hlCol}"></i><b>${hlName(K.hlCol)}</b>`:'Off';
  $('kfx-hlrow').classList.toggle('off',!K.highlight);
  document.querySelectorAll('.kfx-hlsw').forEach(b=>b.classList.toggle('sel',K.highlight&&b.dataset.c===K.hlCol));
  if($('kfx-hl-col').value.toUpperCase()!==K.hlCol) $('kfx-hl-col').value=K.hlCol.toLowerCase();
  drawWheel();
  const ib=$('kfx-install'); ib.disabled=!on||K.busy; ib.setAttribute('aria-disabled',String(ib.disabled));
  ib.title=on?'Saves a checked copy, backs up your original, then writes it into FiveM':'Kill FX is OFF. Turn it on to include it in your export.';
  $('kfx-install-t').textContent=K.busy==='install'?'Checking, backing up and installing…':A.applied?'Install again':'Install to game';
  const cb=$('kfx-create'); cb.disabled=!on||!!K.busy; cb.setAttribute('aria-disabled',String(cb.disabled));
  cb.title=on?'Writes the edited timecycle_mods_4.xml to a folder. It does not change your game.':'Kill FX is OFF. Turn it on to include it in your export.';
  $('kfx-create-t').textContent=K.busy==='create'?'Saving a copy…':'Save a copy to a folder';
  $('kfx-cap').textContent=on?'Backs up your original. Undo anytime.':'Kill FX is off. Turn it on to install it.';
  const er=$('kfx-err'); er.hidden=!A.footErr; er.innerHTML=A.footErr?M.ic('alert',15,2.2)+'<span>'+(M.esc||(t=>String(t)))(A.footErr)+'</span>':'';
  const ap=$('kfx-applied'); ap.hidden=!A.applied&&!A.msg; ap.classList.toggle('done',!A.applied&&!!A.msg);
  $('kfx-ap-t').innerHTML=A.applied?M.ic('check',14,2.6)+'<span>In your game: <b>'+A.lookName+'</b></span>':A.msg?M.ic('check',14,2.6)+'<span>'+A.msg+'</span>':'';
  $('kfx-undo').hidden=!A.applied; $('kfx-undo').disabled=A.undoing; $('kfx-undo').lastChild.textContent=A.undoing?'Restoring…':'Undo';
  const chip=$('kfx-chip'); if(chip){ chip.innerHTML=on?`<i class="kfx-dot" style="background:${cssCol(K.hue,1)}"></i>${lookName(K.design,K.hue,K)}`:'Kill FX off · no kill effect'; chip.classList.toggle('off',!on); }
  const seg=$('kfx-seg'); if(seg) seg.classList.toggle('off',!on);
  const kill=$('kfx-tl-kill'); if(kill) kill.textContent=on?'Kill':'Kill (no effect)';
  thumbs(); }
function renderPlay(){ const b=$('kfx-play'); if(!b) return; b.innerHTML=K.playing?M.ic('pause',20,2.4):PLAY; b.setAttribute('aria-label',K.playing?'Pause':'Play'); }

const A={applied:false,lookName:'',msg:'',undoing:false,installing:false,instErr:'',footErr:'',last:null,look:null};
const lookName=(p,h,o)=>{ o=o||{}; const g=o.bw||o.filter==='cctv'; let t=(p==='vignette'?'Vignette':'Flash')+' · '+(g?'B&W':hueName(h));
  if(o.filter&&o.filter!=='none') t+=' · '+filterName(o.filter); if(o.highlight) t+=' · '+hlName(o.highlightColour||'#FFFFFF')+' highlight'; return t; };
/* 1.8.2: what getKillFlash's diskState means when the game file no longer holds the installed Kill FX. */
const DISK_MSG={original:'Your game has its original kill effect again (it was restored outside ModMaker).',
  missing:'The installed Kill FX file is gone from your game folder.',
  replaced:'Your game timecycle file was changed outside ModMaker. Install again to put Kill FX back.'};
/* Batch 1 A4: a cancelled or wrong pick used to close silently; now the plain fix step stays on screen. */
function noFileResult(r,picked){ const e=(picked&&picked.error)||(r&&r.error)||'Choose timecycle_mods_4.xml. Nothing was written.';
  return {ok:false,code:(picked&&picked.code)||'no_timecycle',error:e,folderCopy:{ok:false,error:e},check:null,install:{enabled:false}}; }
async function pickFile(){ if(!M.bridge.pickTimecycleFile) return null; try{ return await M.bridge.pickTimecycleFile(); }catch(e){ return null; } }
async function create(){ const PR=window.MMPress; if(PR) PR.begin('killfx');
  if(K.busy||!K.on) return PR&&PR.end(K.busy?'busy':'nothing_to_export');
  let named={};
  if(window.MMNamePrompt){
    const picked=await MMNamePrompt.ask({purpose:'killfx',kind:'killfx',current:'Kill FX',bridge:M.bridge});
    if(!picked||picked.ok===false) return PR&&PR.end('name_cancelled');
    if(!picked.skipped) named={chosenName:picked.name,overwrite:!!picked.overwrite};
  }
  K.busy='create'; A.footErr=''; render();
  const look=lookOpts();
  try{ await M.bridge.setKillFlash(look); let r=await M.bridge.exportToFolder(Object.assign({kind:'killfx'},look,named));
    if(r&&r.code==='no_timecycle'){ const picked=await pickFile(); if(!(picked&&picked.ok&&picked.path)){ K.busy=false; render(); showResult(noFileResult(r,picked)); return; } if(PR) PR.begin('killfx','','retry'); r=await M.bridge.exportToFolder(Object.assign({kind:'killfx',source:picked.path},look,named)); }
    K.busy=false; A.instErr=''; A.look=look; render(); showResult(r||{}); }
  catch(e){ K.busy=false; render(); M.showError(e); } }
/* 1.8.2 one-click Install to game: the same export + check as Save a copy (exportToFolder kind killfx, no name
   prompt: it saves in the default Kill FX folder), then installKillFlash (first-original backup with SHA256 sidecar,
   checked copy). Any failure: nothing is written and the original stays untouched. */
function installFail(t){ A.footErr=String(t||'Install failed.').replace(/\s*Your original is untouched\.?\s*$/,'')+' Your original is untouched.'; }
async function installNow(){ const PR=window.MMPress; if(PR) PR.begin('killfx');
  if(K.busy||!K.on) return PR&&PR.end(K.busy?'busy':'nothing_to_export');
  K.busy='install'; A.footErr=''; A.msg=''; render();
  const look=lookOpts(); let picked=null;
  try{ await M.bridge.setKillFlash(look); let r=await M.bridge.exportToFolder(Object.assign({kind:'killfx'},look));
    if(r&&r.code==='no_timecycle'){ picked=await pickFile(); if(!(picked&&picked.ok&&picked.path)){ K.busy=false; installFail((picked&&picked.error)||(r&&r.error)||'Choose timecycle_mods_4.xml. Nothing was written.'); render(); return; }
      if(PR) PR.begin('killfx','','retry');
      r=await M.bridge.exportToFolder(Object.assign({kind:'killfx',source:picked.path},look)); }
    if(!r||r.ok===false||!(r.folderCopy&&r.folderCopy.ok)){ K.busy=false; render(); if(r&&(r.code==='license_required'||r.code==='signup_required')&&M.fire){ M.fire('licenseRequired',r); return; }
      if(window.MMFail&&MMFail.preflight(r,'killfx',installNow)) return;   // 1.8.9
      if(r&&r.code==='bundle_mismatch'&&window.MMFail&&MMFail.route(r,{kind:'killfx',retry:installNow})) return; // 1.8.8: ModMaker's own files, not the design
      installFail((r&&((r.folderCopy&&r.folderCopy.error)||r.error))||'The Kill FX file was not saved. Nothing was written.'); render(); return; }
    A.last=r; A.look=look;
    if(!(r.check&&r.check.ok)||!(r.install&&r.install.enabled)){ K.busy=false; installFail(((r.check&&r.check.reason)||'The check did not pass.')+' Nothing was written.'); render(); return; }
    const path=r.folderCopy.file.path; let res=await M.bridge.installKillFlash(picked?{path,target:picked.path}:{path});
    if(res&&res.code==='no_timecycle'){ const p2=await pickFile(); if(p2&&p2.ok&&p2.path) res=await M.bridge.installKillFlash({path,target:p2.path}); else res=(p2&&p2.error)?p2:res; }
    K.busy=false;
    if(res&&res.ok){ A.applied=true; A.msg=''; A.footErr=''; A.instErr=''; A.lookName=lookName(look.preset,look.hue,look); A.backup=res.backup; }
    else installFail((res&&res.error)||'Install failed.'); }
  catch(e){ K.busy=false; installFail(String(e&&e.message||e)); }
  render(); upDlg(); }
async function install(){ const r0=A.last; if(A.installing||!r0||!r0.install||!r0.install.enabled) return;
  A.installing=true; A.instErr=''; upDlg();
  try{ let r=await M.bridge.installKillFlash({path:r0.folderCopy.file.path});
    if(r&&r.code==='no_timecycle'){ const picked=await pickFile(); if(picked&&picked.ok&&picked.path) r=await M.bridge.installKillFlash({path:r0.folderCopy.file.path,target:picked.path}); else if(picked&&picked.error) r=picked; }
    A.installing=false;
    if(r&&r.ok){ A.applied=true; A.msg=''; A.lookName=lookName(A.look.preset,A.look.hue,A.look); A.backup=r.backup; }
    else A.instErr=(r&&r.error)||'Drop-in failed. Your original is untouched.'; }
  catch(e){ A.installing=false; A.instErr=String(e&&e.message||e); } render(); upDlg(); }
async function undo(){ if(A.undoing||!A.applied) return; A.undoing=true; render(); upDlg();
  try{ const r=await M.bridge.undoKillFlash(); A.undoing=false;
    if(r&&r.ok){ A.applied=false; A.footErr=''; A.msg='Original restored. Your game has its normal kill flash again.'; }
    else M.showError((r&&r.error)||'Undo failed. Your backup is kept.'); }
  catch(e){ A.undoing=false; M.showError(e); } render(); upDlg(); }
function dlg(){ const d=document.createElement('div'); d.innerHTML=`<section class="pop xr kx" id="dlg-kx" role="dialog" aria-modal="true" aria-labelledby="kx-title" hidden>
  <div class="xr-h"><span class="xr-dot" id="kx-dot"></span><div><div class="xr-title" id="kx-title"></div><div class="xr-sub" id="kx-sub"></div></div></div>
  <div class="msg xr-reason" id="kx-reason" role="alert" hidden></div>
  <div class="path xr-path" id="kx-path-row">${M.ic('folder',15)}<span class="p" id="kx-path"></span><button class="b" id="kx-copy" aria-label="Copy path">${M.ic('copy',13)}</button></div>
  <div class="xr-files" id="kx-files"></div>
  <div class="xr-inst" id="kx-inst"><div class="xr-inst-h"><b>Drop it in</b><span>optional · your saved file stays either way</span></div>
    <div class="msg xr-reason" id="kx-inst-err" role="alert" hidden></div>
    <div class="kx-ap" id="kx-ap" hidden></div>
    <div class="xr-inst-b"><button class="btn sm" id="kx-install">${M.ic('game',15)}<span>Drop it in my game folder</span></button><button class="btn sm kx-undo" id="kx-undo">${M.ic('undo',15)}<span>Undo (restore original)</span></button></div>
    <div class="note" id="kx-inst-note"></div></div>
  <div class="xr-foot"><span style="flex:1"></span><button class="btn sm" id="kx-done">Done</button><button class="btn sm" id="kx-open">${M.ic('folder',15)}<span>Open folder</span></button></div></section>`;
  document.body.appendChild(d.firstElementChild);
  $('kx-done').addEventListener('click',closeDlg); $('kx-undo').addEventListener('click',undo); $('kx-install').addEventListener('click',install);
  $('kx-open').addEventListener('click',()=>A.last&&M.bridge.openFolder&&M.bridge.openFolder(A.last.folderCopy.path).catch(()=>M.toast("Couldn't open the folder",'err')));
  $('kx-copy').addEventListener('click',()=>A.last&&M.bridge.copyText&&M.bridge.copyText(A.last.folderCopy.path).catch(()=>{}));
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&!$('dlg-kx').hidden){ e.stopPropagation(); closeDlg(); } },true); }
function closeDlg(){ $('dlg-kx').hidden=true; const s=$('dlg-scrim'); if(s) s.hidden=true; }
function upDlg(){ const r=A.last; if(!r||!$('dlg-kx')) return; const esc=M.esc||(t=>String(t));
  const wf=!(r.folderCopy&&r.folderCopy.ok), en=!wf&&!!(r.install&&r.install.enabled);
  $('kx-inst').hidden=wf; $('kx-inst').classList.toggle('off',!en);
  const ib=$('kx-install'); ib.hidden=A.applied; ib.disabled=!en||A.installing||!K.on; ib.setAttribute('aria-disabled',String(ib.disabled)); ib.classList.toggle('primary',en&&!A.applied&&K.on);
  ib.title=K.on?'':'Kill FX is OFF. Turn it on to include it in your export.';
  ib.lastChild.textContent=A.installing?'Backing up and dropping in…':'Drop it in my game folder';
  const ub=$('kx-undo'); ub.hidden=!A.applied; ub.disabled=A.undoing; ub.lastChild.textContent=A.undoing?'Restoring…':'Undo (restore original)';
  $('kx-inst-err').hidden=!A.instErr; $('kx-inst-err').innerHTML=A.instErr?M.ic('alert',15,2.2)+'<span>'+esc(A.instErr)+' Your original is untouched.</span>':'';
  const ap=$('kx-ap'); ap.hidden=!A.applied&&!A.msg;
  ap.innerHTML=A.applied?M.ic('check',15,2.6)+'<span>In your game: <b>'+esc(A.lookName)+'</b>. Backup: <b class="mono">'+esc((A.backup&&A.backup.name)||'')+'</b></span>':A.msg?M.ic('check',15,2.6)+'<span>'+esc(A.msg)+'</span>':'';
  $('kx-inst-note').innerHTML=M.ic('info',13)+'<span>'+(!en?esc((r.install&&r.install.reason)||'Drop-in is off until the check passes.')
    :A.applied?'Start FiveM again to see it. Players need Screen Kill Effect turned on in their game settings.'
    :'Backs up your original timecycle_mods_4.xml first, then writes this file into citizen\\common\\data\\timecycle. Undo anytime.')+'</span>'; }
function showResult(r){ A.last=r; const esc=M.esc||(t=>String(t)), fc=r.folderCopy||{}, ck=r.check, wf=!fc.ok, pass=!wf&&ck&&ck.ok;
  if(pass&&window.MMCelebrate) MMCelebrate.exportSucceeded({ok:true,path:fc.path});
  $('dlg-kx').dataset.state=wf?'writefail':pass?'pass':'fail';
  $('kx-dot').innerHTML=M.ic(pass?'check':'alert',22,2.6);
  $('kx-title').textContent=wf?'Pack not created':pass?'Pack created · check passed':'Pack created · check failed';
  $('kx-sub').textContent=wf?'Nothing was saved. Fix the reason below and create the pack again.':pass?'Your Kill FX file is saved. '+(ck.text||''):'Your file is saved and kept. Drop-in is off until the check passes.';
  const reason=wf?fc.error:(!pass&&ck?ck.reason:''); $('kx-reason').hidden=!reason; $('kx-reason').innerHTML=reason?M.ic('alert',15,2.2)+'<span>'+esc(reason)+'</span>':'';
  $('kx-path-row').hidden=wf; $('kx-path').textContent=fc.path||''; $('kx-open').hidden=wf;
  $('kx-files').innerHTML=wf?'':(fc.files||[]).map(f=>`<div class="xr-f"><span class="xr-fi">${M.ic('file',15)}</span><span class="xr-fn"><b>${esc(f.name)}</b><small>${esc(f.desc||'')}</small></span><span class="${f.ok===false?'bad':'ok'}" aria-label="${f.ok===false?'failed check':'ok'}">${M.ic(f.ok===false?'alert':'check',15,2.2)}</span></div>`).join('');
  upDlg(); const s=$('dlg-scrim'); if(s) s.hidden=false; $('dlg-kx').hidden=false; (pass&&!A.applied?$('kx-install'):$('kx-done')).focus(); }

let scene=null, sceneKey='', t0=performance.now(), pausedAt=0, raf=0;
function stageSize(){ const r=$('preview-stage').getBoundingClientRect(); return {w:Math.max(1,r.width),h:Math.max(1,r.height)}; }
function loadScene(){ const {w,h}=stageSize(), key=Math.round(w)+'x'+Math.round(h); if(key===sceneKey&&scene) return; sceneKey=key;
  let src=null; try{ src=window.ModMakerPreview&&window.ModMakerPreview.frame(S.params||{},null,{t:0,stageW:w,aspect:w/h}); }catch(e){}
  const im=new Image(); im.onload=()=>{ scene=im; thumbs(); }; if(src) im.src=src; }
function env(dt){ if(dt<0||dt>LEN) return 0; const a=.06; if(dt<a){ const u=dt/a; return u*u*(3-2*u); } const u=(dt-a)/(LEN-a); return Math.pow(1-u,2.2); }
function cover(x,img,w,h){ if(!img) { x.fillStyle='#0b0d14'; x.fillRect(0,0,w,h); return; } const s=Math.max(w/img.width,h/img.height), iw=img.width*s, ih=img.height*s; x.drawImage(img,(w-iw)/2,(h-ih)/2,iw,ih); }
/* Preview colours follow the wheel: s/l are the design's own numbers, scaled by strength / brightness; B&W and CCTV are grey. */
function hc(hue,s,l,a){ if(grey()) return `hsla(0,0%,${(l*K.val/100).toFixed(1)}%,${a})`; return `hsla(${hue},${(s*K.sat/100).toFixed(1)}%,${(l*K.val/100).toFixed(1)}%,${a})`; }
let noiseCv=null;
function noise(){ if(!noiseCv){ noiseCv=document.createElement('canvas'); noiseCv.width=noiseCv.height=128; }
  const x=noiseCv.getContext('2d'), img=x.createImageData(128,128); for(let i=0;i<img.data.length;i+=4){ const v=Math.random()*255|0; img.data[i]=img.data[i+1]=img.data[i+2]=v; img.data[i+3]=255; }
  x.putImageData(img,0,0); return noiseCv; }
function scan(x,w,h,a,gap){ x.fillStyle=`rgba(0,0,0,${a.toFixed(3)})`; const step=Math.max(2,gap); for(let y=0;y<h;y+=step) x.fillRect(0,y,w,Math.max(1,step/2)); }
function fx(x,w,h,design,hue,e){ if(e<=0.001) return; const cx=w/2, cy=h*.48, R=Math.hypot(w,h)/2, f=K.filter;
  if(f==='flash_white') design='flash';
  if(f==='invert') hue=(hue+180)%360;   // same approximation as the export: opposite colour, washed out
  x.save();
  if(f==='fisheye'){ // barrel bend: the middle swells, like lens_dist_coeff
    const k=1+.22*e, r=Math.min(w,h)*.62; x.save(); x.beginPath(); x.ellipse(cx,cy,r*w/Math.min(w,h)*.9,r,0,0,Math.PI*2); x.clip();
    x.drawImage(x.canvas,cx-cx/k*1,cy-cy/k,w/k,h/k,0,0,w,h); x.restore();
    const g=x.createRadialGradient(cx,cy,r*.7,cx,cy,R); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(1,`rgba(0,0,0,${(.55*e).toFixed(3)})`); x.fillStyle=g; x.fillRect(0,0,w,h); }
  const wash=grey()?1:f==='invert'?.85:f==='tv_static'?.5:0;
  if(wash>0){ x.globalCompositeOperation='saturation'; x.fillStyle=`rgba(128,128,128,${(wash*e).toFixed(3)})`; x.fillRect(0,0,w,h); x.globalCompositeOperation='source-over'; }
  if(f==='flash_white'){
    x.globalCompositeOperation='screen'; const g=x.createRadialGradient(cx,cy,0,cx,cy,R); g.addColorStop(0,`rgba(255,255,255,${(.8*e).toFixed(3)})`); g.addColorStop(1,`rgba(235,235,240,${(.35*e).toFixed(3)})`); x.fillStyle=g; x.fillRect(0,0,w,h);
  } else if(design==='flash'){
    x.globalCompositeOperation='color'; x.fillStyle=hc(hue,80,60,(.62*e).toFixed(3)); if(!grey()) x.fillRect(0,0,w,h);
    x.globalCompositeOperation='screen'; let g=x.createRadialGradient(cx,cy,0,cx,cy,R); g.addColorStop(0,hc(hue,90,86,(.78*e).toFixed(3))); g.addColorStop(.55,hc(hue,85,70,(.48*e).toFixed(3))); g.addColorStop(1,hc(hue,80,58,(.30*e).toFixed(3))); x.fillStyle=g; x.fillRect(0,0,w,h);
    x.globalCompositeOperation='source-over'; g=x.createRadialGradient(cx,cy,R*.55,cx,cy,R); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(1,hc(hue,60,22,(.22*e).toFixed(3))); x.fillStyle=g; x.fillRect(0,0,w,h);
  } else {
    x.globalCompositeOperation='color'; x.fillStyle=hc(hue,70,50,(.20*e).toFixed(3)); if(!grey()) x.fillRect(0,0,w,h);
    x.globalCompositeOperation='source-over'; const g=x.createRadialGradient(cx,cy,R*.22,cx,cy,R);
    g.addColorStop(0,hc(hue,85,38,0)); g.addColorStop(.42,hc(hue,85,38,(.12*e).toFixed(3))); g.addColorStop(.72,hc(hue,85,36,(.62*e).toFixed(3))); g.addColorStop(1,hc(hue,90,26,(.96*e).toFixed(3)));
    x.fillStyle=g; x.fillRect(0,0,w,h); }
  x.globalCompositeOperation='source-over';
  if(K.highlight){ /* 1.8.2 White Player Highlight: players light up in the highlight tint (its own colour). Approximate. */
    const c=hexOk(K.hlCol)?K.hlCol:'#FFFFFF', rr=parseInt(c.slice(1,3),16), gg=parseInt(c.slice(3,5),16), bb=parseInt(c.slice(5,7),16), py=cy+h*.08, pr=Math.min(w,h)*.36;
    x.globalCompositeOperation='screen'; const g=x.createRadialGradient(cx,py,0,cx,py,pr);
    g.addColorStop(0,`rgba(${rr},${gg},${bb},${(.8*e).toFixed(3)})`); g.addColorStop(.45,`rgba(${rr},${gg},${bb},${(.42*e).toFixed(3)})`); g.addColorStop(1,`rgba(${rr},${gg},${bb},0)`);
    x.fillStyle=g; x.fillRect(0,0,w,h); x.globalCompositeOperation='source-over'; }
  else if(f==='ped_light'){ x.globalCompositeOperation='screen'; const g=x.createRadialGradient(cx,cy+h*.08,0,cx,cy+h*.08,Math.min(w,h)*.42);
    g.addColorStop(0,hc(hue,95,62,(.75*e).toFixed(3))); g.addColorStop(1,hc(hue,95,50,0)); x.fillStyle=g; x.fillRect(0,0,w,h); x.globalCompositeOperation='source-over'; }
  const grain={tv_static:.55,cctv:.3,camcorder:.16}[f]||0, lines={tv_static:.32,cctv:.36,camcorder:.1}[f]||0;
  if(grain){ x.globalAlpha=Math.min(1,grain*e); x.globalCompositeOperation='overlay'; x.fillStyle=x.createPattern(noise(),'repeat'); x.fillRect(0,0,w,h); x.globalCompositeOperation='source-over'; x.globalAlpha=1; }
  if(lines) scan(x,w,h,lines*e,Math.round(h/150)*2||3);
  if(f==='cctv'||f==='camcorder'){ const g=x.createRadialGradient(cx,cy,R*.45,cx,cy,R); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(1,`rgba(0,0,0,${((f==='cctv'?.6:.4)*e).toFixed(3)})`); x.fillStyle=g; x.fillRect(0,0,w,h); }
  x.restore(); }
function fit(cv){ const r=cv.getBoundingClientRect(), d=Math.min(window.devicePixelRatio||1,2), W=Math.max(1,Math.round(r.width*d)), H=Math.max(1,Math.round(r.height*d));
  if(cv.width!==W||cv.height!==H){ cv.width=W; cv.height=H; } return {W,H,d}; }
function thumbs(){ DESIGNS.forEach(dz=>{ const cv=$('kfx-th-'+dz.id); if(!cv) return; const {W,H}=fit(cv), x=cv.getContext('2d'); x.clearRect(0,0,W,H);
    if(scene){ const s=Math.max(W/(scene.width*.62),H/(scene.height*.62)), iw=scene.width*s, ih=scene.height*s; x.drawImage(scene,(W-iw)/2,(H-ih)*.62,iw,ih); } else { x.fillStyle='#0b0d14'; x.fillRect(0,0,W,H); }
    fx(x,W,H,dz.id,K.hue,.9); }); }
function frame(){ const cv=$('kfx-canvas'); if(!cv||$('kfx-stage').hidden) return; loadScene(); const {W,H}=fit(cv), x=cv.getContext('2d');
  const now=performance.now(); let t; if(K.freeze!=null) t=KILL+K.freeze; else if(K.playing){ t=((now-t0)/1000)%CYC; pausedAt=t; } else t=pausedAt;
  cover(x,scene,W,H); const e=K.on?env(t-KILL):0; fx(x,W,H,K.design,K.hue,e);
  cv.dataset.t=t.toFixed(3); cv.dataset.e=e.toFixed(3);
  const k=$('kfx-knob'); if(k) k.style.left=(t/CYC*100).toFixed(2)+'%'; }
const away=()=>{ const V=window.ModMakerPreview; return !!(V&&(V.windowHidden&&V.windowHidden()||V.beneath&&V.beneath())); };
function loop(){ cancelAnimationFrame(raf); const step=()=>{ raf=0; if(away()) return; /* 1.8.8: nothing to draw while minimised */ frame(); if(S.modType==='killfx') raf=requestAnimationFrame(step); }; step(); }
['visibilitychange','mm-win'].forEach(n=>document.addEventListener(n,()=>{ if(!raf&&S&&document.body.classList.contains('kfx-on')&&!away()) loop(); }));

function sync(){ const on=document.body.dataset.mod==='killfx'&&!document.body.classList.contains('app-sky')&&!(document.documentElement.classList.contains('no-killfx'));
  const body=$('killfx-body'), stage=$('kfx-stage'), tp=$('kfx-tp'), foot=$('kfx-foot'), chip=$('kfx-chip'), lab=$('kfx-pv-label');
  if(body) body.hidden=!on; if(stage) stage.hidden=!on; if(tp) tp.hidden=!on; if(foot) foot.hidden=!on; if(chip) chip.hidden=!on; if(lab) lab.hidden=!on;
  document.body.classList.toggle('kfx-on',on);
  if(on){ render(); loop(); } else { cancelAnimationFrame(raf); raf=0; } }
function setKill(){ if(window.MMTracers) window.MMTracers.setMod('killfx'); else { S.modType='killfx'; document.body.dataset.mod='killfx'; M.renderModTabs&&M.renderModTabs(); } sync(); }
async function init(){ M=window.MM; $=M.$; S=M.S;
  const chip=document.createElement('span'); chip.className='chip kfx-chip'; chip.id='kfx-chip'; chip.hidden=true; $('preview-hit').after(chip);
  const lab=document.createElement('span'); lab.className='exlabel kfx-pv-label'; lab.id='kfx-pv-label'; lab.hidden=true; lab.textContent='Drawn preview, example scene. In game the colour and strength can differ.'; $('preview-label').after(lab);
  build(); dlg();
  try{ const f=await M.bridge.getFeatureStates(); if(f&&f.killfx&&f.killfx!=='live'){ document.documentElement.classList.add('no-killfx'); if(window.MM_FEATURES) window.MM_FEATURES.killfx=false; const soon=$('modtab-killfx-soon'); if(soon) soon.hidden=false; const badge=$('modtab-killfx-new'); if(badge) badge.hidden=true; }
    // 1.2.4: the host switch (modmaker/features.json "killfx" live) turns the tab on. ?killfx=0 still keeps it off (QA).
    else if(f&&f.killfx==='live'&&new URLSearchParams(location.search).get('killfx')!=='0'){ if(window.MM_FEATURES) window.MM_FEATURES.killfx=true; document.documentElement.classList.remove('no-killfx'); const soon=$('modtab-killfx-soon'); if(soon) soon.hidden=true; const badge=$('modtab-killfx-new'); if(badge) badge.hidden=false; M.renderModTabs&&M.renderModTabs(); } }catch(e){}
  try{ const r=await M.bridge.getKillFlash(); const fl=r&&r.flash; if(fl){ K.on=fl.preset!=='off'; K.design=fl.preset!=='off'?fl.preset:(fl.last||'flash'); if(fl.hue!=null) K.hue=+fl.hue;
    if(fl.sat!=null) K.sat=Math.round((+fl.sat<=1?+fl.sat*100:+fl.sat)); if(fl.val!=null) K.val=Math.max(10,Math.round((+fl.val<=1?+fl.val*100:+fl.val)));
    K.bw=!!fl.bw; if(FILTERS.some(f=>f.id===fl.filter)) K.filter=fl.filter;
    K.highlight=!!fl.highlight; if(hexOk(fl.highlightColour)) K.hlCol=String(fl.highlightColour).toUpperCase(); }
    if(r&&r.applied&&r.appliedLook){ A.applied=true; A.lookName=lookName(r.appliedLook.preset,r.appliedLook.hue,r.appliedLook); }
    else if(r&&r.recordedApplied&&DISK_MSG[r.diskState]){ A.applied=false; A.msg=DISK_MSG[r.diskState]; } }catch(e){}
  const tab=$('modtab-killfx'); if(tab) tab.addEventListener('click',()=>{ if(!tab.disabled) setKill(); });
  new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['data-mod','class']});
  window.addEventListener('resize',()=>{ sceneKey=''; thumbs(); });
  const q=new URLSearchParams(location.search); if(q.get('tab')==='killfx') setKill();
  renderPlay(); render(); document.body.dataset.kfx='1';
  window.MMKillFx={K,A,undo,install,installNow,HL_SW,closeDlg,setKill,render,freeze:s=>{ K.freeze=s; frame(); },play:()=>{ K.freeze=null; },set:(o)=>{ Object.assign(K,o); render(); send(true); },colourOf}; }
const wait=()=>{ if(window.MM&&document.body.dataset.ready==='1') init(); else setTimeout(wait,60); }; wait();
})();
