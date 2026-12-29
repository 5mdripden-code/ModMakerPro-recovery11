/* ModMaker Pro UI kit 1.26.0: kit feature flags (UI only; the host needs nothing).
   presets:false  Jay 2026-10-22 8:15 PM PT: "those presets lets take off for now and add later when it makes sense. theyre buggy at the top".
                  Hides the blood FX presets at the top of the editor: the "Start from a look" preset cards + "All looks", the header Presets list
                  (built-ins + the themed Money / Inferno / Galaxy / Glitch / Thunderstrike / Phantom) and Save (it only saves into that list).
                  The code stays; listPresets / loadPreset / savePreset stay in the contract, unused while off. Recent designs + Add-on packs stay.
                  The Sky tab's own "Start from a look" row is separate and is NOT affected.
   Turn back on: set presets:true here, or ?presets=1 (QA / dev).
   fxPresets:false  1.2.4 test4, Jay 2026-11-03 12:31 PM PT: "the presets on page 4 shouldnt be there . lets shelve presets for now
                  remove that and when we add back presets will be the first page". Hides the Effects presets row (None / Lightning /
                  Firework) and its PNG slots in the Smoke step; the page makes no preset bridge calls (pickPresetPng / fx-preset)
                  except clearing a preset saved in an old design. The code, catalog presets and preset assets stay.
                  The host ignores fx-preset too unless MODMAKER_FX_PRESETS=1. Turn back on: fxPresets:true here or ?fxPresets=1
                  (plus MODMAKER_FX_PRESETS=1), and move the row to the first page.
   killfx:false   1.2.0 (Jay: "just put the kill fx as coming soon well do those later"): the tab shows Coming soon.
                  The host gates it too: getFeatureStates().killfx 'soon' hides the controls and refuses its writes.
                  ?killfx=0 shows the Coming soon panel. ?killfx=1 shows the controls.
   more:false     The old single More tab is gone. Sound and Trees are their own tabs (Roads was scrapped in 1.8.1).
   sky:false      1.5.0: Quick Sky ships later, after an in-game check. The Effects | Sky
                  switch stays hidden. The code stays. ?sky=1 or ?app=sky still opens the editor.
                  The page never asks the user to detect a sky.
   particleCoins:true / particleCash:true  Extra override only. true never enables a type by itself.
                  Coins and Cash still need caps.shapeTextures and the host's available flag.
                  false keeps that picker choice Coming soon. ?particleCoins=0|1, ?particleCash=0|1. */
'use strict';
(function(){
  const F=window.MM_FEATURES=Object.assign({presets:false,fxPresets:false,killfx:false,more:false,sky:false,particleCoins:true,particleCash:true},window.MM_FEATURES||{});
  try{ const q=new URLSearchParams(location.search);
    const v=q.get('presets'); if(v==='1') F.presets=true; else if(v==='0') F.presets=false;
    const fp=q.get('fxPresets'); if(fp==='1') F.fxPresets=true; else if(fp==='0') F.fxPresets=false;
    const k=q.get('killfx'); if(k==='1') F.killfx=true; else if(k==='0') F.killfx=false;
    const m=q.get('more'); if(m==='1') F.more=true; else if(m==='0') F.more=false;
    const s=q.get('sky'); if(s==='1'||q.get('app')==='sky') F.sky=true; else if(s==='0') F.sky=false;
    ['particleCoins','particleCash'].forEach(name=>{ const f=q.get(name); if(f==='1') F[name]=true; else if(f==='0') F[name]=false; });
  }catch(e){}
  document.documentElement.classList.toggle('no-presets',!F.presets);
  document.documentElement.classList.toggle('no-killfx',!F.killfx);
  const paint=()=>{ const soon=document.getElementById('modtab-killfx-soon'); if(soon) soon.hidden=!!F.killfx;
    const badge=document.getElementById('modtab-killfx-new'); if(badge) badge.hidden=!F.killfx;
    const skySoon=document.getElementById('modtab-sky-soon'); if(skySoon) skySoon.hidden=!!F.sky||document.documentElement.classList.contains('sky-beta');
    const skyBeta=document.getElementById('modtab-sky-beta'); if(skyBeta) skyBeta.hidden=!document.documentElement.classList.contains('sky-beta'); };
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', paint); else paint();
  document.documentElement.classList.toggle('no-more',!F.more);
  document.documentElement.classList.toggle('no-sky',!F.sky);
})();
