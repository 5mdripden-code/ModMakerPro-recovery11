/* Which Export button is on screen. Mirrors modmaker/export_kind.py (decide / resolve).
   1.7.4: Blood FX and tracers are two packs, each with its own file and identity:
     streamproofed_blood.rpf   the Blood FX pack (+ bloodfx.dat)
     streamproofed_tracers.rpf the tracer pack (tracer and muzzle edits only, no bloodfx.dat)
   FiveM plays only the core of the pack whose file name sorts first, and streamproofed_blood sorts first, so when
   both are set up the Blood FX pack carries a copy of the tracers (kind 'both': 1.7.6.1 one Export, one combined file).
   Tracers still stock -> Export blood FX. Blood FX off -> Export tracers (the tracer pack alone).
   Tracers tab with a Blood FX pack installed -> both packs (the Blood FX pack that loads first gets the new tracers).
   streamproofed_fx.rpf (pre-1.2.0 single file) is only recognised (kindOfFile); an install removes it.
   resolve() also folds in what is installed (getAppState().exports) and returns nothing:true when Blood FX is off
   and every tracer setting is stock (code nothing_to_export). */
(function(root, factory){
  const api=factory();
  if(typeof module==='object'&&module.exports) module.exports=api;
  root.MMExportKind=api;
})(typeof window!=='undefined'?window:globalThis, function(){
  const BLOOD_RPF='streamproofed_blood.rpf';
  const TRACERS_RPF='streamproofed_tracers.rpf';
  const OLD_FX_RPF='streamproofed_fx.rpf';
  const PACK_FILES=[BLOOD_RPF, TRACERS_RPF];
  const BOTH_LINE='One pack: Blood FX with your tracers inside.';
  const TRACERS_LINE='Tracers only. Your Blood FX pack is not changed.';
  const KEEPS_TRACERS_LINE='Your tracer pack stays. This Blood FX pack carries a copy of its tracers.';
  const ONE_PACK_LINE=TRACERS_LINE; // older name
  const BLOOD_NOW_LINE='Build now for Blood FX with game tracers, or go to Tracers to add yours (one pack).';
  const TRACERS_OFF_LINE='Tracers off: builds your Blood FX pack with game tracers.';
  const TRACERS_STOCK_LINE='Tracers at stock: builds your Blood FX pack with game tracers. Change a tracer setting to add yours.';
  const NOTHING_LINE='Nothing to export. Turn Blood FX on or change a tracer setting.';
  const NO_STEPS_LINE='Nothing to export. Every step is off. Turn on at least one step, like the name tag.'; // 1.2.5 test1d
  // Tracers switched Off (tracer-master 'off') = no tracer changes in the pack: the host's rule (modmaker/tracer_ui.py view(),
  // export_kind.tracers_changed). 1.7.6 tracerstab: the page's copy said "changed", so the Tracers tab offered a build the host refuses.
  function masterOff(params){ return !!params&&params['tracer-master']==='off'; }
  function tracersChanged(params){
    if(masterOff(params)) return false;
    return Object.keys(params||{}).some(k=>k.indexOf('tracer-')===0&&params[k]!=null);
  }
  // one export description, the same fields as the host's export_kind._pack
  function pack(kind, copy){
    if(kind==='both') return {kind:'both', button:'Export', rpf:BLOOD_RPF, engineName:null, includeDat:true, note:BOTH_LINE, installNote:BOTH_LINE, packId:null, bloodFx:true, tracers:true, files:[BLOOD_RPF], tracersCopy:'design'};
    if(kind==='bloodfx'){ const note=copy==='installed'?KEEPS_TRACERS_LINE:'';
      return {kind:'bloodfx', button:'Export blood FX', rpf:null, engineName:null, includeDat:true, note:note, installNote:note, packId:null, bloodFx:true, tracers:false, files:[BLOOD_RPF], tracersCopy:copy||null}; }
    return {kind:'tracers', button:'Export tracers', rpf:TRACERS_RPF, engineName:'streamproofed_tracers', includeDat:false, note:TRACERS_LINE, installNote:TRACERS_LINE, packId:'modmaker_tracers', bloodFx:false, tracers:true, files:[TRACERS_RPF], tracersCopy:null};
  }
  function decide(params, bloodFxOff){
    const blood=!bloodFxOff, tracers=tracersChanged(params);
    if(blood&&tracers) return pack('both');
    if(blood) return pack('bloodfx');
    return pack('tracers');
  }  function tracersCount(params){
    if(masterOff(params)) return 0;
    return Object.keys(params||{}).filter(k=>k.indexOf('tracer-')===0&&params[k]!=null).length;
  }
  function nothingPack(){
    return {kind:null, nothing:true, code:'nothing_to_export', req:null, button:'Export', rpf:null, engineName:null, includeDat:false, note:NOTHING_LINE, installNote:'', bloodFx:false, tracers:false, files:[], tracersCopy:null, withInstalled:null};
  }
  // installed = getAppState().exports {bloodfx, tracers, active} (+ tracerPack / tracerUi when a host sends them).
  // requested (exportPack kind) is honoured; omit it and the page derives bloodfx vs tracers from the design.
  // tracersOn = the Export blood FX step's On / Off (undefined = On). Mirrors modmaker/export_kind.py resolve().
  function resolve(params, bloodFxOff, installed, requested, tracersOn){
    const inst=installed||{}, blood=!bloodFxOff, changed=tracersChanged(params);
    let req=(requested==='bloodfx'||requested==='tracers')?requested:null;
    if(!req&&!blood){ if(!changed) return nothingPack(); req='tracers'; }
    if(req==='tracers'){
      if(!changed) return nothingPack();
      const k=pack(inst.bloodfx?'both':'tracers'); k.req='tracers'; k.withInstalled=inst.bloodfx?'bloodfx':null;
      if(k.withInstalled) k.button='Export tracers'; // the Tracers tab: the Blood FX pack is rebuilt only to carry the tracers
      return k;
    }
    if(!blood) return nothingPack();
    const known=inst.tracerPack&&Object.keys(inst.tracerUi||{}).some(x=>x.indexOf('tracer-')===0&&inst.tracerUi[x]!=null);
    const k=(changed&&tracersOn!==false)?pack('both'):known?pack('bloodfx','installed'):pack('bloodfx');
    k.req='bloodfx'; k.withInstalled=k.tracersCopy==='installed'?'tracers':null; return k;
  }
  // which pack a mods file name is (same markers as the host's exports_from_names)
  function kindOfFile(name){
    const low=String(name||'').split(/[\\/]/).pop().toLowerCase();
    if(low===OLD_FX_RPF) return 'both'; if(low===TRACERS_RPF) return 'tracers'; return low?'bloodfx':null;
  }  const KIND_LABEL={bloodfx:'blood FX', tracers:'tracers', both:'blood FX + tracers'};
  // The bottom bar follows the open tab. File names are the ones the buyer keeps
  // (pack_save.user_rpf_name), not the engine's temporary <pack>_far_grow.rpf.
  // opts.layersUsed: the host's layer count (getLayerState.used). 0 = every step off: the host refuses a Blood FX export
  // (empty_pack), so the bar says so up front, in plain words (1.2.5 test1d blank slate).
  function barCopy(mod, params, bloodFxOff, installed, opts){
    mod=mod||'bloodfx';
    if(mod==='killfx') return {req:null, button:'Export Kill FX', nothing:false, files:['timecycle_mods_4.xml'], note:'Writes your timecycle file. It does not go in the Blood FX pack.'};
    if(mod==='sky') return {req:null, button:'Export sky', nothing:false, files:[], note:'A sky pack. It does not include bloodfx.dat.'};
    if(mod==='sound'||mod==='trees'){
      const word=mod==='sound'?'Sound packs':'Trees and vegetation';
      return {req:null, button:'Export', nothing:true, files:[], note:word+' are coming soon. They can\'t be exported yet.'};
    }
    // 1.2.5: Blood FX step off on the Blood FX tab = "Tracers only": with a tracer setting changed, Export makes the
    // tracers-only pack (no bloodfx.dat) instead of "Nothing to export"
    // 1.7.6.1 (Jay, Dec 19): the Tracers tab builds ONE pack, Blood FX with the tracers inside. Tracers Off there = the
    // Blood FX pack with game tracers. Only with Blood FX turned off does it build the tracers-only pack.
    const req=bloodFxOff&&(mod==='tracers'||tracersChanged(params))?'tracers':'bloodfx';
    const k=resolve(params, !!bloodFxOff, installed, req);
    const button=req==='tracers'?'Export tracers':'Export blood FX';
    const stockTracers=req==='bloodfx'&&!k.nothing&&k.kind!=='both';
    if(stockTracers&&!k.note) k.note=mod==='tracers'?(masterOff(params)?TRACERS_OFF_LINE:TRACERS_STOCK_LINE):BLOOD_NOW_LINE;
    if(req==='bloodfx'&&!k.nothing&&opts&&opts.layersUsed===0){
      const picture=String((params&&(params['glitter-kind']||params['glitter-layer']))||'')==='png';
      const file=params&&(params['glitter-png']||params['particle-png']);
      const hasFile=!!(file&&(typeof file==='string'||file.path||file.url||file.name));
      const note=picture&&!hasFile?'Nothing to export yet. My picture is on, but it has no PNG, so that effect is left out. Upload a PNG, or remove My picture.':NO_STEPS_LINE;
      return {req:req, button:button, nothing:true, files:[], note:note, kind:null, code:'empty_pack'};
    }
    if(k.nothing){
      const note=req==='tracers'?'Tracers are at stock. Change a tracer setting first.':(k.note||NOTHING_LINE);
      return {req:req, button:button, nothing:true, files:[], note:note, kind:null};
    }
    const files=(k.files||[BLOOD_RPF]).slice(); // 1.7.4: the pack files the buyer keeps (host pack_save.user_rpf_names)
    if(k.includeDat!==false&&k.kind!=='tracers') files.push('bloodfx.dat');
    return {req:req, button:button, nothing:false, files:files, note:k.note||'', kind:k.kind};
  }
  return {BLOOD_NOW_LINE, TRACERS_OFF_LINE, decide, resolve, barCopy, tracersChanged, tracersCount, kindOfFile, KIND_LABEL, TRACERS_LINE, NOTHING_LINE, NO_STEPS_LINE, TRACERS_RPF, BLOOD_RPF, OLD_FX_RPF, PACK_FILES, BOTH_LINE, KEEPS_TRACERS_LINE, ONE_PACK_LINE};
});
