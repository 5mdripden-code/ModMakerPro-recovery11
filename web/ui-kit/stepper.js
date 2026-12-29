/* ModMaker Pro UI kit 1.24.0: the Blood FX stepper (Jay approved 2026-10-22 2:35 PM PT, mockups/stepper/).
   Re-parents the kit's EXISTING controls into "Start from a look" + 8 steps (Blood added by ui-kit-spark-type.patch). Same elements, ids and params; no new bridge calls (Recent designs aside, recent-ui.js).
   Step state is screen-only: done / skipped flags in memory; the last-open step (1.25.0) and "Show all settings" are UI preferences kept for the session (sessionStorage).
   Tracers tab keeps its own layout (CSS on body[data-mod="tracers"]). Preview playback (loop, gap, speed, distance) stays under the preview. */
'use strict';
(function(){
const SKEY='mm.stepper.showAll', OKEY='mm.stepper.open'; // 1.25.0: OKEY = the last-open step (session), reopened on reload
/* Order lives only in wizard-steps.js (MM_WIZARD_STEPS). Name tag, glitter, smoke, flash, sparks. */
const STEPS=(window.MM_WIZARD_STEPS||[]).map(s=>({k:s.id,n:s.title,ic:s.icon||'sparks',title:s.title,sub:s.sub||'',event:s.event,amount:s.amount}));
const IDX=Object.fromEntries(STEPS.map((s,i)=>[s.k,i]));
const st={cur:0,closed:false,done:{},skipped:{},touched:false,lookOpen:true,lookId:'streamproofed',lookName:'StreamProofed',lookDefault:true,all:false,built:false};
try{ st.all=sessionStorage.getItem(SKEY)==='1'; }catch(e){}
/* 1.25.0 (Jay, 7:06 PM PT): accordion. At most ONE step is open (st.cur, unless st.closed). Opening a step closes the open one; clicking the open
   step's header collapses it (none open). Next / Back / the step bar follow the same rule. On reload the last-open step reopens (else step 1).
   "Show all settings" stays a separate, explicit review mode (every step open); "Back to steps" returns to exactly one open step. */
function remember(){ try{ sessionStorage.setItem(OKEY,STEPS[st.cur].k); }catch(e){} }
try{ let k=sessionStorage.getItem(OKEY); if(k==='glitter') k='sparks'; if(k==='smokebig') k='smoke'; if(k&&k in IDX){ st.cur=IDX[k]; if(st.cur>0) st.lookOpen=false; } }catch(e){}
let M, $, panel, scroll, prog, look, nav, rows={}, lookCards=null;

/* ---------- live summaries (from the current params; no new data) */
function hsl(h){ h=h.replace('#',''); const r=parseInt(h.slice(0,2),16)/255,g=parseInt(h.slice(2,4),16)/255,b=parseInt(h.slice(4,6),16)/255;
  const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,d=mx-mn; let H=0,s=0;
  if(d){ s=d/(1-Math.abs(2*l-1)); H=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4; H=(H*60+360)%360; } return [H,s,l]; }
function cname(hex){ if(!hex||!/^#?[0-9a-f]{6}$/i.test(hex)) return '—'; const [h,s,l]=hsl(hex);
  if(l>.9||(s<.18&&l>.7)) return 'White'; if(l<.12) return 'Black'; if(s<.18) return 'Grey';
  return h<15?'Red':h<40?'Orange':h<65?'Gold':h<90?'Lime':h<150?'Green':h<185?'Teal':h<200?'Cyan':h<250?'Blue':h<290?'Violet':h<340?'Pink':'Red'; }
const sz=(v,a,b)=>v<a?'Small':v<=b?'Medium':'Large';
const DIR={straight:'Straight out',falling:'Falling down',wide:'Wide',narrow:'Narrow',custom:'Custom mix'};
// test4: the smoke slot ships Smoke, another effect (EMP, Snow, ...) or nothing (None). MMEffects owns that pick.
const FX=()=>window.MMSmokeSlot&&window.MMSmokeSlot.current?window.MMSmokeSlot:null;
function fxNow(){ const f=FX(); if(f) return f.current(); return +(M.S.params['wizard-smoke']||0)>0?'smoke':'none'; }
function isOff(k){ const p=M.S.params; const z=key=>p[key]!=null&&+p[key]<=0;
  if(k==='sign') return p['sign-on']===false; if(k==='burst') return z('wizard-burst');
  if(k==='smoke') return fxNow()==='none'||z('wizard-smoke');
  if(k==='flash') return z('wizard-flash'); if(k==='sparks') return z('wizard-spark');
  return false; }
function summary(k){ const p=M.S.params, esc=M.esc; if(isOff(k)) return 'Off'; let s='';
  if(k==='sign'){ const sg=M.S.sign, nm=(sg&&sg.name)||'';
    const stem=nm.replace(/_sign\.png$|\.png$/i,'').replace(/^streamproofed$/i,'StreamProofed').trim();
    const label=!sg?'StreamProofed':(!stem||stem==='0')?'Custom PNG':stem+' PNG';
    s=label+' · '+(($('logo-motion-name')||{}).textContent||'')+' · '+p['sign-scale']+'%'; }
  if(k==='burst'){ const kind=p['glitter-kind']||p['glitter-layer']||'glitter';
    s=(kind==='png'?'My picture':'Glitter')+' · '+(p['wizard-burst']==null?p['glitter-amount']:p['wizard-burst'])+'%'; }
  if(k==='smoke'&&fxNow()!=='smoke'){ const f=FX(); return (f?f.label(fxNow()):fxNow())+' · '+(+p['fx-size']||(M.fxSizeDef?M.fxSizeDef():100))+'%'; }
  if(k==='smoke') s=(p['smoke-colour-mode']==='gradient'?cname((p['smoke-gradient']||[])[1])+' gradient':cname(p['colour-smoke']))+' · '+sz(+p['smoke-size'],85,125);
  if(k==='blood') s=cname(p['colour-splat'])+' splat';
  if(k==='sparks'){ const cat=(window.MMParticlesV2&&MMParticlesV2.category)?MMParticlesV2.category():(p['particle-category']||'confetti');
    const row=window.MMParticlesV2&&(MMParticlesV2.TYPES||[]).find(t=>t.id===cat); s=(row?row.name:cat)+' · speed '+p['particle-speed'];
    if(cat==='glitter'){ const look=(M.S.glitterLayers||[]).find(o=>o.id===(p['glitter-layer']||'glitter')); if(look) s=(row?row.name:cat)+' · '+look.label; }
    s+=' · '+(p['spark-duration']==null?150:p['spark-duration'])+'% long'; }
  if(k==='hit') s=(DIR[p['spark-direction']]||'Custom mix')+' · '+p['spark-amount']+'%';
  if(k==='glitter') s=p['glitter-amount']+'% · '+cname(p['colour-glitter']||p['colour-sparks']);
  if(k==='flash') s=p['flash-strength']+'% · '+cname(p['colour-flash']||p['colour-smoke']);
  if(k==='timing') s='Hang time '+(+p['timing-hang']/100).toFixed(1)+'×';
  if(k==='export') s=String(p['pack-name']||'')+(M.S.lastExport?' · exported':'');
  return st.skipped[k]?'Skipped · '+s+' (from look)':s; }

/* ---------- build (once, at init: every control is the existing node) */
const mk=(tag,cls,html)=>{ const e=document.createElement(tag); if(cls) e.className=cls; if(html!=null) e.innerHTML=html; return e; };
const mv=(parent,...ids)=>ids.forEach(id=>{ const e=typeof id==='string'?$(id):id; if(e) parent.appendChild(e); });
function more(parent,id,label){ const b=mk('button','stp-more',`${M.ic('chev',14)}<span>${label}</span>`); b.id='btn-stp-more-'+id; b.setAttribute('aria-expanded','false');
  const box=mk('div','group stp-more-box'); box.id='stp-more-'+id; box.hidden=true;
  box.dataset.open='0'; b.addEventListener('click',()=>{ box.dataset.open=box.dataset.open==='1'?'0':'1'; syncMore(box); });
  parent.appendChild(b); parent.appendChild(box); return box; }
function syncMore(box){ const on=st.all||box.dataset.open==='1', b=box.previousElementSibling; box.hidden=!on;
  if(b&&b.classList.contains('stp-more')){ b.setAttribute('aria-expanded',on); const svg=b.querySelector('svg'); if(svg) svg.outerHTML=M.ic(on?'chevd':'chev',14); } }
function amount(parent, key, label, opt){
  opt=opt||{}; const step=opt.step==null?1:opt.step, binary=!!opt.binary;
  const maxNow=()=>typeof opt.max==='function'?opt.max():(opt.max==null?200:opt.max);
  const minOn=opt.minOn||0;
  const snap=n=>{ n=+n||0; const max=maxNow(); if(binary) return n<=0?0:max; n=Math.max(0,Math.min(max,n)); return n>0&&n<minOn?minOn:n; };
  const text=n=>n<=0?'Off':(binary?'On':Math.round(n)+'%');
  const row=mk('div','wiz-amt');
  row.innerHTML=`<div class="row2"><span class="lab2">${label}</span><output id="wiz-out-${key}">Off</output></div><input type="range" min="0" max="${maxNow()}" step="${step}" value="0" id="wiz-range-${key}" aria-label="${label}">`;
  parent.appendChild(row);
  const range=row.querySelector('input'), out=row.querySelector('output');
  row._paint=()=>{ const mx=String(maxNow()); if(range.max!==mx) range.max=mx; const raw=M.S.params[key]; const n=snap(raw==null?0:raw); if(document.activeElement!==range) range.value=String(Math.round(n)); out.textContent=text(n); };
  range.addEventListener('input',()=>{ const n=snap(+range.value); range.value=String(n); out.textContent=text(n); mirrorAmount(key, n); M.setParam(key, n); });
  range.addEventListener('change',()=>{ const n=snap(+range.value); mirrorAmount(key, n); M.setParam(key, n, {final:true}); });
  return row;
}
function smokeSwitch(parent){
  const row=mk('div','wiz-amt wiz-smoke');
  row.innerHTML='<div class="row2"><span class="lab2">Smoke</span><button type="button" class="kfx-onoff" id="wiz-smoke-on" role="switch" aria-checked="false" aria-label="Smoke on or off"><span class="tog" id="wiz-smoke-tog" aria-hidden="true"></span><b id="wiz-smoke-label">OFF</b></button></div><div class="wiz-smoke-state" id="wiz-smoke-state" role="status"></div>';
  parent.appendChild(row);
  const btn=row.querySelector('button'), tog=row.querySelector('.tog'), lab=row.querySelector('b'), state=row.querySelector('.wiz-smoke-state');
  const onNow=()=>fxNow()!=='none', name=row.querySelector('.lab2');
  row._paint=()=>{ const on=onNow(), fx=fxNow(), f=FX(); if(f&&f.sync) f.sync(); const nm=fx==='smoke'||fx==='none'?'Smoke':(f?f.label(fx):fx);
    btn.setAttribute('aria-checked',on?'true':'false'); tog.classList.toggle('on',on); lab.textContent=on?'ON':'OFF';
    row.classList.toggle('is-on',on); row.classList.toggle('is-off',!on); name.textContent=nm; btn.setAttribute('aria-label',nm+' on or off');
    state.textContent=!on?'Smoke is OFF. This pack has no smoke and no effect in its place. Click the switch to turn it on.'
      :fx==='smoke'?'Smoke is ON. It is in the pack you export.':nm+' is ON in place of smoke. It is in the pack you export; smoke is not.';
    ['smoke-size','smoke-opacity','smoke-glow','smoke-colour'].forEach(id=>{ const el=$(id); if(el) el.classList.toggle('stp-dim',!on); }); };
  btn.addEventListener('click',e=>{ e.stopPropagation(); const f=FX();
    if(f&&f.ready){ f.toggle(); return; }   // effects page: off = None, on = the last effect (Smoke by default)
    const next=onNow()?0:100; mirrorAmount('wizard-smoke', next); M.setParam('wizard-smoke', next, {final:true}); });
  return row;
}
/* test4 (Jay 12:32 PM): Flash gets the same ON/OFF switch as Smoke. Default ON. OFF = wizard-flash 0, which leaves
   the flash event (sp_flash) out of the export; ON brings back the last amount (100% by default). */
let flashLast=100;
function flashSwitch(parent){
  const row=mk('div','wiz-amt wiz-smoke wiz-flash');
  row.innerHTML='<div class="row2"><span class="lab2">Flash</span><button type="button" class="kfx-onoff" id="wiz-flash-on" role="switch" aria-checked="true" aria-label="Flash on or off"><span class="tog on" id="wiz-flash-tog" aria-hidden="true"></span><b id="wiz-flash-label">ON</b></button></div><div class="wiz-smoke-state" id="wiz-flash-state" role="status"></div>';
  parent.appendChild(row);
  const btn=row.querySelector('button'), tog=row.querySelector('.tog'), lab=row.querySelector('b'), state=row.querySelector('.wiz-smoke-state');
  const amt=()=>{ const v=M.S.params['wizard-flash']; return v==null?100:+v||0; };
  row._paint=()=>{ const on=amt()>0; if(on) flashLast=amt(); btn.setAttribute('aria-checked',on?'true':'false'); tog.classList.toggle('on',on); lab.textContent=on?'ON':'OFF';
    row.classList.toggle('is-on',on); row.classList.toggle('is-off',!on);
    state.textContent=on?'Flash is ON. It is in the pack you export.':'Flash is OFF. This pack has no flash. Click the switch to turn it on.';
    const r=$('wiz-range-wizard-flash'); if(r){ const a=r.closest('.wiz-amt'); if(a) a.classList.toggle('stp-dim',!on); } };
  btn.addEventListener('click',e=>{ e.stopPropagation(); const next=amt()>0?0:Math.max(45,Math.min(100,flashLast||100));
    mirrorAmount('wizard-flash', next); M.setParam('wizard-flash', next, {final:true}); });
  return row;
}
function sparkDuration(parent){
  const row=mk('div','wiz-amt'); row.id='spark-duration-row';
  row.innerHTML='<div class="row2"><span class="lab2">Duration</span><output id="wiz-out-spark-duration">150%</output></div><input type="range" min="50" max="300" step="5" value="150" id="wiz-range-spark-duration" aria-label="Spark duration">';
  parent.appendChild(row);
  const range=row.querySelector('input'), out=row.querySelector('output');
  row._paint=()=>{ const raw=M.S.params['spark-duration']; const n=raw==null?150:Math.max(50,Math.min(300,+raw||150)); if(document.activeElement!==range) range.value=String(Math.round(n)); out.textContent=Math.round(n)+'%'; };
  range.addEventListener('input',()=>{ const n=+range.value; out.textContent=n+'%'; M.setParam('spark-duration', n); });
  range.addEventListener('change',()=>M.setParam('spark-duration', +range.value, {final:true}));
  return row;
}
function mirrorAmount(key, n){
  const S=M.S.params;
  if(key==='wizard-burst') S['glitter-amount']=n<=0?0:Math.min(200,n);
  else if(key==='wizard-flash') S['flash-strength']=n<=0?0:Math.min(100,n);
  else if(key==='wizard-spark'){ S['sparks-on']=n>0; if(n>0) S['spark-amount']=Math.min(200,Math.max(10,n)); }
  else if(key==='wizard-smoke'){ S['smoke-on']=n>0; if(n>0&&S['fx-effect']&&S['fx-effect']!=='smoke') S['fx-effect']='smoke'; }   // test4c: smoke ON takes the slot back
  else if(key==='wizard-smoke-big'&&n>0&&!(+S['wizard-smoke']>0)){ S['wizard-smoke']=n; S['smoke-on']=true; }
}
/* test4c (Jay 2:53 PM): Glitter gets the same ON/OFF switch as Flash. OFF = no stock glitter in the preview or the pack.
   Picking a PNG turns it OFF (the host sets it); turn it back ON here. Removing that PNG turns it back on by itself. */
function glitterSwitch(parent){
  const row=mk('div','wiz-amt wiz-smoke wiz-glitter');
  row.innerHTML='<div class="row2"><span class="lab2">Glitter</span><button type="button" class="kfx-onoff" id="wiz-glitter-on" role="switch" aria-checked="true" aria-label="Glitter on or off"><span class="tog on" id="wiz-glitter-tog" aria-hidden="true"></span><b id="wiz-glitter-label">ON</b></button></div><div class="wiz-smoke-state" id="wiz-glitter-state" role="status"></div>';
  parent.appendChild(row);
  const btn=row.querySelector('button'), tog=row.querySelector('.tog'), lab=row.querySelector('b'), state=row.querySelector('.wiz-smoke-state');
  const onNow=()=>M.glitterOnNow?M.glitterOnNow(M.S.params):M.S.params['glitter-on']!==false;
  row._paint=()=>{ const on=onNow(), p=M.S.params, auto=!!p['glitter-auto-off']; btn.setAttribute('aria-checked',on?'true':'false'); tog.classList.toggle('on',on); lab.textContent=on?'ON':'OFF';
    row.classList.toggle('is-on',on); row.classList.toggle('is-off',!on);
    state.textContent=on?'Glitter is ON. It is in the pack you export.':auto?'Glitter turned OFF because a PNG is picked. Click the switch to add it back.':'Glitter is OFF. This pack has no glitter. Click the switch to turn it on.'; };
  btn.addEventListener('click',async e=>{ e.stopPropagation(); const next=!onNow();
    try{ const r=await M.bridge.setParam('glitter-on', next); if(r&&r.ok===false) throw r; M.applyParams({'glitter-on':next,'glitter-auto-off':false}, true); }
    catch(err){ if(M.showError) M.showError(err); }
    render(); });
  return row;
}
let burstFile=null;
function buildBurst(parent){
  const bar=mk('div','burst-bar'); bar.id='burst-bar';
  bar.innerHTML=`<div class="lab2">Burst</div><div class="seg full" id="glitter-kind" role="radiogroup" aria-label="Burst">
    <button type="button" data-kind="glitter" id="burst-glitter">Glitter</button>
    <button type="button" data-kind="png" id="burst-png">My picture</button></div>
    <div id="burst-picture" hidden><button type="button" class="btn sm" id="burst-upload">Upload PNG</button>
    <img id="burst-thumb" alt="" width="36" height="36" hidden><span id="burst-name"></span>
    <div class="note" id="burst-warn" role="alert" hidden></div></div>
    <button type="button" class="btn sm" id="burst-remove" hidden title="Remove the picture and go back to the default glitter">Remove picture</button>
    <div id="burst-motion"></div>
    <div class="note" id="burst-same" hidden></div>
    <div class="note" id="burst-kept" hidden></div>`;
  parent.appendChild(bar);
  bar.addEventListener('click',e=>{ const b=e.target.closest('[data-kind]'); if(!b||b.hidden) return; if(b.dataset.kind==='png') pictureDefaults(); M.setParam('glitter-kind', b.dataset.kind, {final:true}); });
  $('burst-upload').addEventListener('click',async()=>{
    const warn=$('burst-warn');
    try{
      const r=await M.bridge.pickParticlePng();
      if(!r||r.cancelled) return;
      if(!r.ok){ warn.hidden=false; warn.textContent=r.error||r.warning||'That PNG could not be used.'; return; }
      const file=r.file||{};
      burstFile=file; M.S.params['glitter-png']=file;
      if((+M.S.params['wizard-burst']||0)<=0){ mirrorAmount('wizard-burst',100); M.setParam('wizard-burst',100,{final:true}); }
      pictureDefaults();
      M.setParam('glitter-png', file, {final:true});
      M.setParam('glitter-kind','png',{final:true});
      warn.hidden=!r.warning; warn.textContent=r.warning||'';
      if(r.glitter&&M.applyParams) M.applyParams({'glitter-on':r.glitter.switch,'glitter-auto-off':!!r.glitter.auto}, true);   // test4c: PNG picked = Glitter auto-off
    }catch(err){ warn.hidden=false; warn.textContent=(err&&err.message)||'That PNG could not be used.'; }
    renderBurst();
  });
  $('burst-remove').addEventListener('click',removePicture);
}
// Back to the default glitter. The host drops the upload's particle-png with it (the export reads that when glitter-png is empty).
function removePicture(){
  burstFile=null;
  const p=M.S.params; p['glitter-png']=null; p['particle-png']=null;
  M.setParam('glitter-kind','glitter',{final:true});
  M.setParam('glitter-png',null,{final:true});
  const warn=$('burst-warn'); if(warn){ warn.hidden=true; warn.textContent=''; }
  renderBurst();
}
function burstKind(){ return String((M&&M.S.params['glitter-kind'])||(M&&M.S.params['glitter-layer'])||'glitter')==='png'?'png':'glitter'; }
function renderBurst(){
  const bar=$('burst-bar'); if(!bar||!M) return;
  const kind=burstKind();
  bar.querySelectorAll('[data-kind]').forEach(b=>{ b.classList.toggle('on', b.dataset.kind===kind); b.setAttribute('aria-checked', b.dataset.kind===kind?'true':'false'); });
  const pic=$('burst-picture'); if(pic) pic.hidden=kind!=='png';
  const phys=$('pv2-size-physics'), host=$('burst-motion');
  if(phys&&host&&phys.parentElement!==host) host.appendChild(phys);
  // The same sliders drive stock Glitter and My picture. Money and flowers are not modes.
  if(phys) phys.hidden=kind!=='png'&&kind!=='glitter';
  ['colour-glitter','glitter-amount','glitter-size','particle-flow'].forEach(id=>{ const el=$(id); if(el) el.hidden=kind==='png'&&!(id==='colour-glitter'&&M.S.params['glitter-on']===true); });
  // Size variety is the picture's real ± spread (export and preview). Opacity does not apply to it: the picture draws solid.
  const op=M.sliders&&M.sliders['particle-opacity'];
  if(op&&op.disable) op.disable(kind==='png', kind==='png'?'My picture always draws solid, like the proven pack.':'');
  // Cone, speed, spin and gravity rewrite stock Glitter. My picture has its own sliders (picture-controls).
  const idleNote='Cone, speed, spin and gravity do not change My picture. Use the My picture sliders below.';
  const pc=$('picture-controls'); if(pc) pc.hidden=kind!=='png';
  ['particle-speed','particle-spread','particle-spin','particle-gravity'].forEach(id=>{
    const sl=M.sliders&&M.sliders[id];
    if(sl&&sl.disable) sl.disable(kind==='png', kind==='png'?idleNote:'');
  });
  const idle=$('burst-picture-idle');
  if(idle) idle.hidden=kind!=='png';
  const motion=$('particle-motion');
  if(motion&&motion.parentElement) motion.parentElement.hidden=kind==='png';
  const file=burstFile||M.S.params['glitter-png'];
  const obj=file&&typeof file==='object'?file:null;
  const name=(obj&&obj.name)||(typeof file==='string'?String(file).split(/[\\/]/).pop():'');
  const src=(obj&&(obj.url||obj.path))||(typeof file==='string'?file:'');
  const thumb=$('burst-thumb'), nm=$('burst-name');
  if(thumb){ const show=kind==='png'&&!!src; thumb.hidden=!show; if(show) thumb.src=src; }
  if(nm) nm.textContent=kind==='png'&&name?name:'';
  const kept=$('burst-kept');
  if(kept){ const hold=kind==='glitter'&&!!(name||src); kept.hidden=!hold; kept.textContent=hold?('PNG kept: '+(name||'picture')+'. Choose My picture to use it again, or Remove picture.'):''; }
  const rm=$('burst-remove'); if(rm) rm.hidden=!(name||src);
  const same=$('burst-same');
  if(same){
    const sign=M.S.sign||{};
    const base=v=>String(v||'').split(/[\\/]/).pop().toLowerCase();
    const norm=v=>String(v||'').replace(/\\/g,'/').toLowerCase();
    const signName=base(sign.name), picName=base(name);
    const signPath=norm(sign.path||sign.raw), picPath=norm((obj&&obj.path)||(typeof file==='string'?file:''));
    const match=kind==='png'&&((signName&&picName&&signName===picName)||(signPath&&picPath&&signPath===picPath));
    same.hidden=!match;
    same.textContent=match?'The growing logo is the name tag. The burst is the small copies.':'';
  }
}
function pictureDefaults(){
  const p=M.S.params;
  const size=p['particle-size'];
  if(size==null||+size===0.55) M.setParam('particle-size', 0.3);
  const vary=p['particle-size-var'];
  if(vary==null||+vary===0.3) M.setParam('particle-size-var', 0);
}
function build(){
  panel=$('panel'); scroll=$('panel-scroll'); document.body.classList.add('stp-on','wiz-on'); scroll.classList.add('stp-mode');
  const B={};
  prog=mk('div','stp-prog'); prog.id='stp-prog'; panel.insertBefore(prog,scroll);
  look=mk('div','look'); look.id='stp-look'; scroll.appendChild(look);
  STEPS.forEach((s,i)=>{ const el=mk('section','stp'); el.id='step-'+s.k; el.dataset.step=s.k;
    const hd=mk('div','sth'); hd.setAttribute('role','button'); hd.tabIndex=0;
    hd.innerHTML=`<span class="nb"></span><span class="ni">${M.ic(s.ic,18)}</span><span class="ttl"><b>${i+1} · ${s.title}</b><small>${s.sub.replace(/\.$/,'')}${s.opt?' · optional':''}</small></span><span class="nm">${s.n}</span><span class="sum"></span><span class="opt">Optional</span><button class="ed" id="stp-edit-${s.k}" aria-label="Edit ${s.n}">Edit</button>`;
    if(s.tog){ const t=$(s.tog); const w=mk('span','stog'); w.appendChild(t); hd.appendChild(w); }
    el.appendChild(hd); B[s.k]=mk('div','bd'); B[s.k].id='step-'+s.k+'-body'; el.appendChild(B[s.k]); scroll.appendChild(el); rows[s.k]=el;
    hd.addEventListener('click',e=>{ if(e.target.closest('.tog,.stog')) return; if(st.all||!el.classList.contains('open')) open(s.k); else collapse(); });
    hd.addEventListener('keydown',e=>{ if(e.target===hd&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); if(st.all||!el.classList.contains('open')) open(s.k); else collapse(); } }); });
  // Order is MM_WIZARD_STEPS. Each step: amount (except the name tag), then its main control, then View more.
  mv(B.sign,'sign-body'); const sb=$('sign-body'), spin=$('sign-spin-wrap');
  if(sb&&spin&&$('timing-pulse-row')){ sb.insertBefore($('timing-pulse-row'),spin); if($('timing-pulse-why')) sb.insertBefore($('timing-pulse-why'),spin); }
  if($('timing-pulse-row')) $('timing-pulse-row').firstElementChild.textContent='Glow pulse';
  // Float height and the movement options sit on the step itself; size and spin stay under View more.
  mv(B.sign,'timing-rise','logo-motion','tag-move-sliders');
  const signMore=more(B.sign,'sign','View more');
  mv(signMore,'sign-scale','sign-spin-wrap');
  if($('sign-more')){ $('sign-more').hidden=false; signMore.appendChild($('sign-more')); }
  const oldSignMore=$('btn-sign-more'); if(oldSignMore) oldSignMore.hidden=true;
  const signBtn=$('sign-on-btn');
  if(signBtn&&!signBtn.dataset.wired){ signBtn.dataset.wired='1'; signBtn.addEventListener('click',e=>{ e.stopPropagation(); M.setParam('sign-on', M.S.params['sign-on']===false, {final:true}); }); }
  // My picture counts copies up to 300% (24 PNGs). Stock Glitter stays at its 200% engine limit.
  glitterSwitch(B.burst);
  amount(B.burst,'wizard-burst','Amount',{max:()=>burstKind()==='png'?300:200});
  buildBurst(B.burst);
  mv(more(B.burst,'burst','View more'),'glitter-size','colour-glitter');
  smokeSwitch(B.smoke);
  mv(B.smoke,'smoke-size','smoke-opacity','smoke-glow','smoke-colour');
  mv(more(B.smoke,'smoke','View more'),'timing-drift','timing-hang','colour-rainbow-row');
  // Under 45% a dark additive flash adds too little light to see in game (the host snaps the same way).
  flashSwitch(B.flash);
  amount(B.flash,'wizard-flash','Amount',{max:100,minOn:45});
  const flashMore=more(B.flash,'flash','View more');
  mv(flashMore,'colour-flash','colour-splat','blood-distance');
  flashMore.appendChild(mk('div','note',M.ic('info',13)+'<span>Blood splat colour is saved in bloodfx.dat with the pack.</span>'));
  wireBloodDistance();
  amount(B.sparks,'wizard-spark','Amount');
  sparkDuration(B.sparks);
  const tracer=mk('div','note stp-tracer'); tracer.id='stp-tracer-note';
  tracer.innerHTML="<span>Tracer packs get bundled with Blood FX. Edit tracers now before exporting, or you won't have tracers.</span><button type=\"button\" class=\"btn sm\" id=\"stp-tracer-go\">Edit tracers</button>";
  B.sparks.appendChild(tracer);
  $('stp-tracer-go').addEventListener('click',()=>{ if(window.MMTracers&&MMTracers.setMod) MMTracers.setMod('tracers'); else { const b=$('modtab-tracers'); if(b) b.click(); } });
  const sparkMore=more(B.sparks,'sparks','View more');
  const dirGroup=$('spark-direction')&&$('spark-direction').closest('.group');
  if(dirGroup){ const lab=dirGroup.querySelector('.lab2'); if(lab) lab.textContent='Motion'; sparkMore.appendChild(dirGroup); }
  mv(sparkMore,'spark-length','sparkThrowM','spark-spread','spark-fall','spark-amount','spark-speed','spark-drag','spark-glow','colour-sparks','shape-sparks-row');
  // nav
  nav=mk('div','stp-nav'); nav.id='stp-nav'; panel.insertBefore(nav,$('export-bar'));
  nav.innerHTML='<button class="btn sm" id="stp-back">Back</button><span class="sp"></span><span class="stp-ready" id="stp-ready">Ready when you are</span><button class="btn sm ghost skip" id="stp-skip">Skip</button><button class="btn primary next" id="stp-next"></button>';
  $('stp-back').addEventListener('click',back); $('stp-skip').addEventListener('click',skip); $('stp-next').addEventListener('click',next);
  prog.addEventListener('click',e=>{ const l=e.target.closest('[data-goto]'); if(l){ open(l.dataset.goto); return; } if(e.target.closest('#stp-showall')) showAll(!st.all); });
  // look block
  look.innerHTML=`<div class="look-open"><div class="lh">${M.ic('open',15)}Start from a look <small id="stp-look-sub">· StreamProofed is the default</small></div>
    <div class="look-row" id="stp-look-cards"></div><div id="recent-designs"></div><div id="stp-addons"></div></div>
    <div class="stp look-f"><div class="sth" id="stp-look-row" role="button" tabindex="0"><span class="nb lk-nb">${M.ic('open',13)}</span><span class="nm">${window.MM_FEATURES&&!window.MM_FEATURES.presets?'Design':'Look'}</span><span class="sum" id="stp-look-name"></span><button class="ed" id="stp-look-change">Change</button></div></div>`;
  mv(more($('stp-addons'),'addons','Add-on packs'),'addon-packs');
  look.addEventListener('click',e=>{ const c=e.target.closest('[data-look]'); if(c){ M.loadPreset(c.dataset.look); return; }
    if(e.target.closest('#stp-all-looks')){ e.stopPropagation(); $('btn-presets').click(); return; }
    if(e.target.closest('#stp-look-row')){ st.lookOpen=true; render(); scroll.scrollTop=0; } });
  if(window.MMRecent) window.MMRecent.mount($('recent-designs'));
  M.injectIcons(panel);
  st.built=true; foldBigSmoke(); zeroFresh(); render(); loadLooks();
}
function foldBigSmoke(){
  const p=M.S.params, big=p['wizard-smoke-big'];
  if(big!=null&&+big>0&&!(+p['wizard-smoke']>0)){
    p['wizard-smoke']=+big; p['smoke-on']=true;
    M.setParam('wizard-smoke', +big);
  }
}
function zeroFresh(){
  /* Once, on a new file. Flash, smoke and sparks start on, the same as 1.1.2.
     A loaded design leaves a missing amount as null so its layers stay. */
  if(st.zeroed) return; st.zeroed=true;
  const ON={'wizard-flash':100,'wizard-smoke':100,'wizard-spark':100};
  STEPS.forEach(s=>{ if(!s.amount||M.S.params[s.amount]!=null) return; M.setParam(s.amount, ON[s.amount]!=null?ON[s.amount]:0); });
}
async function loadLooks(){ if(window.MM_FEATURES&&!window.MM_FEATURES.presets){ lookCards=[]; renderLooks(); document.body.dataset.stp='1'; return; } /* 1.26.0 presets:false: no preset cards, listPresets unused */ try{ const list=(await M.bridge.listPresets()||[]).filter(p=>p.thumb&&!p.themed).slice(0,4); lookCards=list; }catch(e){ lookCards=[]; } renderLooks(); document.body.dataset.stp='1'; }
function renderLooks(){ const box=$('stp-look-cards'); if(!box||!lookCards) return; const esc=M.esc;
  box.innerHTML=lookCards.map(p=>`<button class="lk${p.id===st.lookId?' sel':''}" data-look="${esc(p.id)}" id="look-${esc(p.id)}"><span class="th" style="background-image:url('${esc(p.thumb)}')"></span><span class="nm">${esc(p.name)}</span></button>`).join('')
   +'<button class="lk more" id="stp-all-looks" aria-haspopup="menu"><span class="th">All looks</span><span class="nm">+ your saved</span></button>'; }

/* ---------- render (cheap; runs on every param change) */
function paintSign(){ const on=M.S.params['sign-on']!==false, head=$('sign-on-head'), tog=$('sign-on-tog'), lab=$('sign-on-label'), btn=$('sign-on-btn'), body=$('sign-body');
  if(head){ head.classList.toggle('on',on); head.classList.toggle('off',!on); }
  if(tog) tog.classList.toggle('on',on);
  if(lab) lab.textContent=on?'ON':'OFF';
  if(btn){ btn.setAttribute('aria-checked',on?'true':'false'); btn.setAttribute('aria-pressed',on?'true':'false'); }
  if(body) body.classList.toggle('sign-off',!on); }
/* Glow layers add light: a near-black colour is lifted on export (visibility.js). Say so where the colour is picked. */
function glowNote(step, hex, show){
  const body=$('step-'+step+'-body'); if(!body) return;
  let n=$('glow-warn-'+step);
  if(!n){ n=mk('div','note glow-warn'); n.id='glow-warn-'+step; n.setAttribute('role','status'); body.appendChild(n); }
  const V=window.MMVisibility, dark=!!(V&&show&&V.tooDark(hex));
  n.hidden=!dark; n.textContent=dark?(V.NOTE+' It will show as '+V.lift(hex).hex+'.'):'';
}
function paintGlowNotes(){
  const p=M.S.params;
  glowNote('flash', p['colour-flash']||p['colour-smoke'], true);
  glowNote('sparks', p['colour-sparks'], true);
  glowNote('burst', p['colour-glitter']||p['colour-sparks'], burstKind()!=='png');
}
function render(){ if(!st.built) return; const cur=st.cur, s=STEPS[cur];
  if(burstFile){ const curPng=M.S.params['glitter-png']; if(!curPng||curPng===burstFile.path) M.S.params['glitter-png']=burstFile; }
  if(document.body.classList.contains('bfx-on')){   // the Blood FX builder owns the column: keep painting the controls it borrowed
    document.querySelectorAll('.wiz-amt').forEach(row=>{ if(row._paint) row._paint(); }); paintSign(); renderBurst(); syncBloodDistance(); return; }
  if(document.body.classList.contains('stp-all')!==st.all) panel.querySelectorAll('.stp-more-box').forEach(syncMore);
  const atEnd=!st.all&&cur>=STEPS.length-1;
  document.body.classList.toggle('stp-all',st.all); document.body.classList.toggle('stp-at-export',!st.all&&!st.closed&&s.k==='export'); document.body.classList.toggle('stp-at-end',atEnd); document.body.classList.toggle('stp-closed',!st.all&&st.closed);
  STEPS.forEach((t,i)=>{ const el=rows[t.k], open=st.all||(i===cur&&!st.closed), done=!!st.done[t.k]&&!open, off=isOff(t.k);
    el.classList.toggle('open',open); el.classList.toggle('done',done); el.classList.toggle('todo',!open&&!done); el.classList.toggle('off',off); el.classList.toggle('skipped',!!st.skipped[t.k]);
    el.querySelector('.sth').setAttribute('aria-expanded',open); el.querySelector('.sth').title=!st.all&&open?'Click to collapse':'';
    el.querySelector('.nb').innerHTML=done&&!off?M.ic('check',13,2.6):String(i+1);
    const sum=el.querySelector('.sum'), txt=open?'':(done||off)?summary(t.k):'';
    if(sum.dataset.t!==txt){ sum.dataset.t=txt; sum.innerHTML=txt==='Off'?'<span class="offt">Off</span>':M.esc(txt).replace(/ \(from look\)$/,' <span class="dim">(from look)</span>'); }
    el.querySelector('.opt').hidden=open||done||off||!t.opt; el.querySelector('.ed').hidden=open||!(done||off); });
  syncBloodDistance();
  look.classList.toggle('folded',!st.lookOpen&&!st.all);
  $('stp-look-name').innerHTML=M.esc(st.lookName)+(st.lookDefault?' <span class="dim">(default)</span>':'');
  const packEl=$('stp-pack-name'); if(packEl) packEl.textContent=String(M.S.params['pack-name']||'');
  document.querySelectorAll('.wiz-amt').forEach(row=>{ if(row._paint) row._paint(); });
  paintSign();
  renderBurst();
  paintGlowNotes();
  prog.innerHTML=`<div class="r1"><b id="stp-title">${st.all?'All settings':s.n}</b><span class="of" id="stp-of">${st.all?'every step open':'Step '+(cur+1)+' of '+STEPS.length}</span><button class="all" id="stp-showall" aria-pressed="${st.all}">${M.ic(st.all?'check':'open',14)}${st.all?'Back to steps':'Show all settings'}</button></div>
    <div class="stp-bar" aria-label="Progress: step ${cur+1} of ${STEPS.length}">${STEPS.map((t,i)=>`<span class="${st.done[t.k]&&(i!==cur||st.closed)?'done':i===cur&&!st.all&&!st.closed?'cur':''}"></span>`).join('')}</div>
    <div class="stp-lbl">${STEPS.map((t,i)=>`<button data-goto="${t.k}" id="stp-lbl-${t.k}" class="${i===cur&&!st.all&&!st.closed?'cur':st.done[t.k]?'done':''}">${t.n}</button>`).join('')}</div>`;
  nav.hidden=st.all; $('stp-back').disabled=cur===0&&st.lookOpen; $('stp-skip').hidden=true;
  const last=cur>=STEPS.length-1; $('stp-next').hidden=false; $('stp-ready').hidden=!last;
  $('stp-next').classList.toggle('go-on', last);
  $('stp-next').textContent=last?'Next: Tracers →':`Next: ${STEPS[cur+1].n} →`;
  // 1.7.6.1 (Jay, Dec 19): the last Blood FX step offers both ways: Build pack now (game tracers), or Tracers for one pack with yours
  if(last){ let both=false; try{ const b=M.barKind&&M.barKind('bloodfx'); both=!!(b&&b.kind==='both'); }catch(e){}
    $('stp-ready').textContent=both?'Your tracers are in. Build pack, or edit them:':'No tracers? Build pack now. Or add them:'; } }

/* ---------- navigation */
function syncBloodDistance(){ const range=$('blood-distance-range'); if(!range) return;
  const raw=M.S.params['blood-distance'], stock=raw==null||raw==='stock';
  const shown=stock?(+range.value||120):raw;
  if(document.activeElement!==range) range.value=String(shown);
  range.setAttribute('aria-valuenow', String(shown));
  const out=$('blood-distance-out'); if(out) out.textContent=stock?'Stock':(shown+' m');
  const btn=$('blood-distance-stock'); if(btn){ btn.classList.toggle('on',stock); btn.setAttribute('aria-pressed',String(stock)); } }
function wireBloodDistance(){ const range=$('blood-distance-range'), btn=$('blood-distance-stock'); if(!range||range.dataset.wired) return;
  range.dataset.wired='1';
  range.addEventListener('input',()=>M.setParam('blood-distance', +range.value));
  range.addEventListener('change',()=>M.setParam('blood-distance', +range.value, {final:true}));
  if(btn) btn.addEventListener('click',()=>M.setParam('blood-distance', null, {final:true}));
  syncBloodDistance(); }
function scrollTo(k){ requestAnimationFrame(()=>{ const el=k==='look'?look:rows[k]; if(!el) return; const top=el.offsetTop-scroll.offsetTop-6;
  if(st.all||top<scroll.scrollTop||top+Math.min(el.offsetHeight,scroll.clientHeight)>scroll.scrollTop+scroll.clientHeight) scroll.scrollTop=Math.max(0,top-(rows[k]&&IDX[k]>0&&!st.all?48:0)); }); }
function leave(){ const k=STEPS[st.cur].k; if(st.touched) st.done[k]=true; st.touched=false; }
function open(k){ if(typeof k==='number') k=STEPS[k].k; if(k==='glitter') k='sparks'; if(!(k in IDX)) return; if(st.all){ st.cur=IDX[k]; render(); scrollTo(k); return; }
  if(IDX[k]!==st.cur) leave(); st.cur=IDX[k]; st.closed=false; remember(); if(st.cur>0) st.lookOpen=false; render(); scrollTo(k); }
function collapse(){ if(st.all||st.closed) return; leave(); st.closed=true; render(); }
function next(){ const k=STEPS[st.cur].k; if(st.cur>=STEPS.length-1){ st.done[k]=true; if(window.MMTracers) window.MMTracers.setMod('tracers'); return; }
  st.done[k]=true; st.touched=false; st.lookOpen=false; if(st.cur<STEPS.length-1){ st.cur++; st.closed=false; remember(); render(); scrollTo(STEPS[st.cur].k); } }
function skip(){ const k=STEPS[st.cur].k; st.skipped[k]=true; next(); }
function back(){ leave(); st.closed=false; if(st.cur>0){ st.cur--; remember(); render(); scrollTo(STEPS[st.cur].k); } else { st.lookOpen=true; render(); scroll.scrollTop=0; } }
function showAll(on){ st.all=!!on; if(!st.all) st.closed=false; try{ sessionStorage.setItem(SKEY,st.all?'1':'0'); }catch(e){} render(); if(!st.all) scrollTo(STEPS[st.cur].k); }
const SEC={blood:'blood',sign:'sign',sprites:'sparks',timing:'timing',colours:'smoke',shapes:'smoke',smoke:'smoke',sparks:'sparks'};
function fromSections(list){ list=list||[]; if(list.length===2&&list.includes('smoke')&&list.includes('sparks')) return true; // "main": keep the current step
  if(list.length===1&&list[0]==='shapes'){ st.lookOpen=true; render(); scrollTo('look'); return true; }
  const k=['sign','sprites','timing','colours','shapes','smoke','sparks'].find(x=>list.includes(x)); if(k) open(SEC[k]);
  if(k==='sprites'){ const box=$('stp-more-glitter'); if(box){ box.dataset.open='1'; syncMore(box); } } return true; }

function askPictureMissing(r){
  let d=$('dlg-picture-missing');
  if(!d){ d=document.createElement('div'); d.className='pop dlg'; d.id='dlg-picture-missing'; d.hidden=true; d.setAttribute('role','dialog'); d.setAttribute('aria-modal','true'); d.setAttribute('aria-labelledby','pic-missing-title');
    d.innerHTML='<button type="button" class="ib icon dlg-x" id="btn-pic-missing-x" aria-label="Close">\u00d7</button>'
      +'<div class="act-h"><span class="act-i"><i data-ic="image" data-s="20"></i></span><div><div class="act-t" id="pic-missing-title">Picture missing</div>'
      +'<div class="act-s" id="pic-missing-text"></div></div></div>'
      +'<div class="inst-btns"><button type="button" class="btn sm" id="btn-pic-remove">Remove picture</button><span class="sp"></span>'
      +'<button type="button" class="btn sm primary" id="btn-pic-reupload">Upload again</button></div>';
    document.body.appendChild(d); if(M.injectIcons) M.injectIcons(d); }
  const name=r&&r.name?String(r.name):'';
  $('pic-missing-text').textContent=(name?name+' ':'Your picture ')+"isn't where it was, and ModMaker couldn't find it on this PC. Upload it again, or remove it and use Glitter. Nothing was exported.";
  const scrim=$('lic-scrim'), close=()=>{ d.hidden=true; d.onclick=null; if(scrim&&!(document.querySelector('.pop.dlg:not([hidden])'))) scrim.hidden=true; };
  d.onclick=async e=>{ const b=e.target&&e.target.closest&&e.target.closest('button'); const id=b&&b.id; if(!id) return;
    if(id==='btn-pic-missing-x'){ close(); return; }
    if(id==='btn-pic-reupload'){ close(); if(st.built) open('glitter'); const up=$('burst-upload'); if(up){ setTimeout(()=>up.click(),0); return; }
      try{ const x=await M.bridge.pickParticlePng(); if(x&&x.ok&&x.file){ M.setParam('glitter-png',x.file,{final:true}); M.setParam('glitter-kind','png',{final:true}); } }catch(_){}
      return; }
    if(id==='btn-pic-remove'){ close(); if($('burst-remove')) removePicture(); else { M.setParam('glitter-kind','glitter',{final:true}); M.setParam('glitter-png',null,{final:true}); }
      if(M.toast) M.toast('Picture removed. Export again to use Glitter.'); }
  };
  d.hidden=false; if(scrim) scrim.hidden=false; setTimeout(()=>{ const b=$('btn-pic-reupload'); if(b) b.focus(); },30);
}
window.MMStepper={ open, collapse, next, back, skip, showAll, summary, render, removePicture, pictureDefaults, get state(){ return JSON.parse(JSON.stringify(st)); }, STEPS:STEPS.map(s=>s.k) };
function init(){ M=window.MM; if(!M) return; $=M.$;
  M.hook('init',()=>{ build(); if(window.ui) window.ui.stepper=window.MMStepper; });
  M.hook('derived',()=>render());
  // fix plan #4 / 1.2.4 (m6): the picture file is gone and the host's search (its folder, ModMaker's pictures,
  // Desktop / Downloads / Pictures, recent folders) did not find it. Ask: upload it again, or remove it.
  M.hook('pictureMissing',r=>{ askPictureMissing(r||{}); return true; });
  M.hook('edit',()=>{ st.touched=true; const k=STEPS[st.cur].k; if(st.skipped[k]){ delete st.skipped[k]; } });
  M.hook('openOnly',list=>st.built?fromSections(list):undefined);
  M.hook('setOpen',(sec,on)=>{ if(!st.built||!SEC[sec]) return; if(on) open(SEC[sec]); return true; });
  M.hook('designLoaded',d=>{ d=d||{}; st.lookId=d.presetId||null; st.lookName=d.name||d.presetId||'Design'; st.lookDefault=d.presetId==='streamproofed'&&!d.recentId; st.lookOpen=false; renderLooks(); render(); }); }
if(window.MM) init(); else document.addEventListener('DOMContentLoaded',init);
})();
