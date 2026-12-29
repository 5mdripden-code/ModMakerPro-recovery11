/* ModMaker UI kit: split export (approved by Jay 8:14 PM PT, Oct 22 2026; design mockups/export-two/, host PR #8).
   1.7.4: Blood FX and tracers are two packs (streamproofed_blood.rpf, streamproofed_tracers.rpf). FiveM plays the core
   of the pack that sorts first (the Blood FX pack), so with both set up the Blood FX pack carries a copy of the tracers.
   - Export opens a hub (inside the Export options screen, export-options-ui.js): a Blood FX card and a Tracers card.
     Two buttons ("Export blood FX", "Export tracers") while one kind is unused; one "Export" (two packs) when both are set up.
   - Each button calls exportPack({kind}) (app.js doExport). Tracers with a Blood FX pack installed rebuild both packs, and a
     Blood FX pack beside an installed tracer pack carries its tracers; the page says so (export-kind.js notes).
   - The Blood FX off switch lives on the Blood FX card (setPreview('bloodFx.off')).
   - Blood FX off + tracers at stock = nothing to export: the buttons are disabled and one calm line says why
     (the host refuses it too: {ok:false, code:'nothing_to_export'}).
   - Status pills come from getAppState().exports {bloodfx, tracers, active} and onExportsChanged (installed packs),
     plus the open design (Blood FX off, how many tracer settings left stock). The export bar shows the same two pills.
   On when caps.splitExport is true, or (hosts that do not send the cap yet) getAppState().exports is present.
   caps.splitExport:false or no exports = the old single export() and the export-bar switch, exactly as before.
   No tracer controls here: tracer settings stay on the Tracers tab. Mock data only in the mock; names are EXAMPLE. */
(function(){
'use strict';
const MM=window.MM; if(!MM) return;
const {S,$,esc}=MM;
const I={drop:'<path d="M12 3s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11z"/>', tracer:'<path d="M3 19 19 5"/><path d="M15 5h4v4"/><circle cx="5" cy="17" r="1.6" fill="currentColor"/>',
 merge:'<path d="M6 3v6a6 6 0 0 0 6 6h0a6 6 0 0 1 6 6M18 3v6a6 6 0 0 1-6 6"/>', power:'<path d="M12 3v8"/><path d="M6.3 7.2a8 8 0 1 0 11.4 0"/>', check:'<path d="M5 12.5 10 17 19 7"/>',
 back:'<path d="M15 18 9 12l6-6"/>', file:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>', warn:'<path d="M12 3 2 20h20zM12 9v5M12 17.2v.3"/>',
 help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17v.2"/>', lock:'<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'};
const ic=(n,s=18,w=2)=>`<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;
const K=()=>window.MMExportKind||{};
const code=t=>`<code>${esc(t)}</code>`;
const row=(k,cls,body,small)=>`<div class="r"><span class="k ${cls}">${k}</span><span class="v">${body}</span>${small?`<small>${esc(small)}</small>`:''}</div>`;
const HX={nothing:null}; // the host's nothing_to_export answer (shown until the design changes)
const ex=()=>S.exports||{bloodfx:false,tracers:false,active:null};
const nTracers=()=>K().tracersCount?K().tracersCount(S.params||{}):0;
const pname=()=>String((S.params||{})['pack-name']||'').trim();
const bloodFile=()=>'streamproofed_blood.rpf';
const xoState=()=>(window.MMExportOptions&&window.MMExportOptions.XS.state)||null;
function when(t){ if(!t) return ''; const d=new Date(t); if(isNaN(d)) return ''; const same=d.toDateString()===new Date().toDateString();
  return (same?'today ':d.toLocaleDateString([], {month:'short',day:'numeric'})+', ')+d.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}); }
// the installed mods file that holds this kind (the old streamproofed_fx.rpf counts for both), with its install time
function activeFile(kind){ const st=xoState(); if(!st) return null; const kf=K().kindOfFile||(()=>'bloodfx');
  const f=(st.mods||[]).filter(m=>m.kind!=='unknown'&&/\.rpf$/i.test(m.name)&&!/^zz_modmaker_sky_/i.test(m.name)).find(m=>{ const k=kf(m.name); return k===kind; })
    ||(st.mods||[]).filter(m=>m.kind!=='unknown').find(m=>kf(m.name)==='both');
  if(!f) return null; const rec=(st.installs||[]).filter(i=>!i.undone&&String(i.pack||'').toLowerCase()===f.name.toLowerCase()).pop();
  return {name:f.name,time:rec?rec.time:null}; }
// exported.<kind> true = built, not installed. Missing (older hosts) keeps the old "not installed" wording.
function exportWord(kind){ const e=ex().exported; if(!e||typeof e!=='object'||!(kind in e)) return 'not installed'; return e[kind]?'not installed':'not exported'; }
function bloodPill(){ if(S.bloodFxOff) return ['none','Off for this pack']; if(ex().bloodfx) return ['inst','Installed'];
  return ['pend', exportWord('bloodfx')==='not exported'?'Not exported':'Not installed']; }
function tracersPill(){ const n=nTracers(); if(ex().tracers) return ['inst','Installed']; const word=exportWord('tracers');
  if(n) return ['pend',`${n} change${n>1?'s':''} · ${word}`]; if(word==='not installed'&&ex().exported&&ex().exported.tracers) return ['pend','Not installed']; return ['none','At stock']; }
// state classes: inst | pend | none (not 'chg': that is the dialog's change-list class, see export-split.css)
const pill=(p,id)=>`<span class="ex2-pill ${p[0]}" id="${id}">${p[0]==='inst'?ic('check',12,3):''}${esc(p[1])}</span>`;
// page view of the split: mode 'one' (both set up) | 'two' | 'nothing'
function view(){ const k=MM.exportKind(), blood=!S.bloodFxOff, tr=nTracers()>0;
  return {k, blood, tr, mode:k.nothing?'nothing':(blood&&tr?'one':'two')}; }
const row2=(k,cls,body,small)=>row(k,cls,body,small).replace('<div class="r">','<div class="r two">');   // two files: the note goes under them, not beside
const twoFiles=()=>code(bloodFile())+'<br>+ '+code(K().TRACERS_RPF||'streamproofed_tracers.rpf');   // one file per line: side by side, the second name was cut at 100%
function makes(v,kind){ const k=v.k;
  if(kind==='bloodfx'){ if(!v.blood) return row('None','kept','Blood FX is off for this pack');
    if(k.kind==='both') return row2('One pack','add',code(bloodFile()),'Blood FX with your tracers inside');   // 1.7.6.1: one combined file
    return row('Blood FX','add',code(bloodFile()),k.tracersCopy==='installed'?'carries your installed tracers · your tracer pack stays':'Blood FX only · replaces your old Blood FX pack'); }
  if(!v.tr) return row('None','kept','Every tracer setting is stock');
  return k.kind==='both'?row2('One pack','add',code(bloodFile()),'your Blood FX pack is rebuilt with the tracers inside'):row('Tracers','add',code(k.rpf||(K().TRACERS_RPF||'streamproofed_tracers.rpf')),'tracers only · your Blood FX pack is not changed'); }
function installedRow(kind){ const on=kind==='bloodfx'?ex().bloodfx:ex().tracers, f=on?activeFile(kind):null;
  if(!on) return row('None','kept',kind==='bloodfx'?'No blood FX pack installed':'No tracers pack installed');
  return row('Active','bak',f?code(f.name):'In your mods folder',f&&f.time?'installed '+when(f.time):'in your mods folder'); }
const lineBox=(t,id)=>`<div class="ex2-line" id="${id}">${ic('merge',18)}<div><b>${esc(t)}</b><small>We back up any pack we replace.</small></div></div>`;
function hub(){ const v=view(), k=v.k, two=v.mode!=='one', nothing=v.mode==='nothing'||!!HX.nothing;
  const bp=bloodPill(), tp=tracersPill();
  const bBtn=two?`<div class="acts"><button class="btn primary" id="ex2-export-bloodfx" data-ex2-export="bloodfx" ${!v.blood||nothing?`disabled aria-describedby="${nothing?'ex2-nothing':'ex2-why-b'}"`:''}>${ic(v.blood?'drop':'lock',18)}Export blood FX</button></div>${!v.blood&&!nothing?`<div class="hint ex2-why" id="ex2-why-b">${ic('help',14)}Blood FX is off for this pack. Turn the switch off to export it.</div>`:''}`:'';
  const tBtn=two?`<div class="acts"><button class="btn primary" id="ex2-export-tracers" data-ex2-export="tracers" ${!v.tr||nothing?`disabled aria-describedby="${nothing?'ex2-nothing':'ex2-why-t'}"`:''}>${ic(v.tr?'tracer':'lock',18)}Export tracers</button></div>${!v.tr&&!nothing?`<div class="hint ex2-why" id="ex2-why-t">${ic('help',14)}Tracers are at stock. Change a tracer setting first.</div>`:''}`:'';
  const viaB=two&&v.blood&&k.tracersCopy==='installed', viaT=two&&v.tr&&!v.blood&&k.kind==='both';
  const nothingBox=nothing?`<div class="xerr ex2-nothing" id="ex2-nothing" role="alert" data-code="nothing_to_export">${ic('warn',18)}<span><b>Nothing to export.</b> Blood FX is off and tracers are at stock. Turn Blood FX on or change a tracer setting.</span></div>`:'';
  return `<div class="xo-top"><div><h1 id="xo-title">Export</h1><p>Blood FX and tracers are two packs. FiveM uses the Blood FX pack first.</p></div><span class="sp"></span>
    <span class="packchip">${ic('file',15)}Pack <b>${esc(pname()||'(no name)')}</b></span><button class="back" id="xo-back">${ic('back',16)}Back to editing</button></div>
    <div class="cards ex2-cards" data-mode="${nothing?'nothing':v.mode}">
    <section class="oc ${v.blood?'sel':'lite'}" id="ex2-card-bloodfx"><div class="h"><span class="oci">${ic('drop',22)}</span><div><div class="t">Blood FX</div><div class="s">Headshot effect: sign, smoke, sparks, glitter, flash and blood colour.</div></div>${pill(bp,'ex2-pill-bloodfx')}</div>
      <div class="lbl">Installed now</div><div class="chg">${installedRow('bloodfx')}</div>
      <div class="lbl">Export makes</div><div class="chg">${makes(v,'bloodfx')}</div>
      ${viaB?lineBox(k.note,'ex2-line-bloodfx'):''}
      <div class="ex2-off">${ic('power',17)}<div><b id="ex2-off-label">Blood FX off</b><small>${S.bloodFxOff?'On: this pack has tracers only.':'Turn on to make a tracers-only pack.'}</small></div><button class="tog${S.bloodFxOff?' on':''}" id="ex2-bloodfx-off" role="switch" aria-checked="${!!S.bloodFxOff}" aria-labelledby="ex2-off-label"></button></div>
      <div class="sp1"></div>${bBtn}</section>
    <section class="oc ${v.tr?'sel':'lite'}" id="ex2-card-tracers"><div class="h"><span class="oci">${ic('tracer',22)}</span><div><div class="t">Tracers</div><div class="s">Bullet trails for your guns.</div></div>${pill(tp,'ex2-pill-tracers')}</div>
      <div class="lbl">Installed now</div><div class="chg">${installedRow('tracers')}</div>
      <div class="lbl">Export makes</div><div class="chg">${makes(v,'tracers')}</div>
      ${viaT?lineBox(k.note,'ex2-line-tracers'):''}
      <div class="hint">${ic('help',14)}Tracer settings are on the Tracers tab.</div>
      <div class="sp1"></div>${tBtn}</section></div>
    ${nothingBox}
    ${!two&&!nothing?`<div class="ex2-one" id="ex2-one">${ic('merge',20)}<div><b>${esc(k.note||K().BOTH_LINE||'')}</b><small>Makes ${(k.files||[bloodFile()]).map(code).join(' + ')}${k.includeDat?' + '+code('bloodfx.dat'):''}. We back up any pack we replace.</small></div><button class="btn primary" id="ex2-export-one" data-ex2-export="${esc(k.req||'bloodfx')}">${ic('check',18,2.4)}Export</button></div>`
      :nothing?'':`<div class="hint ex2-next">${ic('help',14)}Next: save it to a folder, or let us install it for you.</div>`}`; }
function nothing(e){ HX.nothing=(e&&e.message)||'nothing_to_export'; renderBar(); }
// export bar (editor): the same two pills; the old switch row only without the split export
function renderBar(){ const box=$('ex2-status'), row=$('bloodfx-off-row'), on=MM.splitOn();
  if(row) row.hidden=on; if(!box) return; box.hidden=!on; if(!on) return;
  box.innerHTML=`<span class="ex2-bl">Blood FX</span>${pill(bloodPill(),'ex2-bar-bloodfx')}<span class="ex2-bl">Tracers</span>${pill(tracersPill(),'ex2-bar-tracers')}`; }
function rerender(){ renderBar(); if(window.MMExportOptions&&window.MMExportOptions.XS.open&&window.MMExportOptions.XS.view==='hub') window.MMExportOptions.render(); }
MM.hook('exportsChanged',()=>{ HX.nothing=null; renderBar(); if(window.MMExportOptions&&window.MMExportOptions.XS.open){ window.MMExportOptions.recheck(); } });
MM.hook('derived',()=>{ if(HX.nothing&&!view().k.nothing) HX.nothing=null; renderBar(); });
MM.hook('init',()=>renderBar());
function boot(){ const d=$('dlg-xo'); if(!d) return;
  d.addEventListener('click',e=>{ const b=e.target.closest('#ex2-bloodfx-off'); if(!b||b.disabled) return; e.stopPropagation(); HX.nothing=null; MM.setBloodFxOff(!S.bloodFxOff); rerender();
    const t=$('ex2-bloodfx-off'); t&&t.focus&&t.focus(); }); }
if(document.readyState==='complete') boot(); else document.addEventListener('DOMContentLoaded',boot);
window.MMExportSplit={hub,nothing,renderBar,view,bloodPill,tracersPill,HX};
})();
