/* Browser kit mock of the My sounds host actions (modmaker/sound/my_sounds.py MySoundsMixin). Same actions, answers
   and error codes; the library is kept in memory only (the real one is in the app's user data). Copy on apply: a
   saved sound is copied into NEW project sounds. ?mySounds=demo starts with 3 saved sounds (shots). */
'use strict';
(function(){
  const M=window.MMSoundMock; if(!M||!M._kit||M._my) return;
  const K=M._kit, A=K.A;
  const HINT='Using a saved sound copies it into that slot, so editing it there doesn’t change the saved one.';
  const LIB=[]; let seq=0;
  const clean=(s,f)=>(String(s==null?'':s).replace(/\s+/g,' ').trim()||f||'My sound').slice(0,40);
  const view=it=>({id:it.id,name:it.name,source:it.layers.map(l=>l.label).join(' + '),seconds:it.seconds,layers:it.layers.length,kinds:it.layers.map(l=>l.kind),style:'custom',created:it.created,needsGame:false});
  const listing=()=>({ok:true,items:LIB.map(view),notes:[],readOnly:false,max:100,bytes:LIB.length*190000,maxBytes:250*1048576,hint:HINT});
  const find=id=>LIB.find(x=>x.id===id);
  const gone=()=>K.err('my_sound_gone','That saved sound isn’t in My sounds any more.');
  function copyInto(it,gid){
    const ids=it.layers.map((l,i)=>{ const r=K.add(i===0?it.name:l.label,'',l.seconds,1,'drum'); const s=K.sound(r.sound.id); s.kind=l.kind; K.clips[s.id]=l.data.slice(); s.seconds=l.seconds; s.edit=JSON.parse(JSON.stringify(l.edit)); return s.id; });
    K.P.groups[gid]={layers:it.layers.map((l,i)=>K.cleanLayer({sound:ids[i],gainDb:l.gainDb,offsetMs:l.offsetMs})),fx:K.cleanFx(it.fx)}; if(gid==='footsteps') K.P.footstepsOn=true; K.P.dirty=true; }
  function saveFrom(gid,name){
    const g=K.P.groups[gid]; if(!g) return K.noSound(gid);
    const layers=g.layers.map(l=>{ const s=K.sound(l.sound); return {label:s.label,kind:s.kind,seconds:s.seconds,data:K.clips[s.id].slice(),edit:JSON.parse(JSON.stringify(s.edit)),gainDb:l.gainDb,offsetMs:l.offsetMs}; });
    const it={id:'m'+(++seq).toString(36),name:clean(name,layers[0].label),created:'2026-12-14T13:00:00',seconds:+K.mixGroup(g).length/K.RATE,fx:JSON.parse(JSON.stringify(g.fx)),layers};
    it.seconds=+it.seconds.toFixed(3); LIB.push(it); return it; }
  Object.assign(A,{
    mySounds:()=>listing(),
    saveMySound:a=>K.job('saveMySound',()=>{
      const it=saveFrom(a.group,a.name); return it.ok===false?it:Object.assign(listing(),{saved:view(it)}); },160),
    renameMySound:a=>{ const it=find(a.id); if(!it) return gone(); if(!String(a.name||'').trim()) return K.err('my_sound_name','Type a name for the sound.'); it.name=clean(a.name); return listing(); },
    deleteMySound:a=>{ const it=find(a.id); if(!it) return gone(); LIB.splice(LIB.indexOf(it),1); return listing(); },
    useMySound:a=>K.job('useMySound',()=>{ const it=find(a.id); if(!it) return gone();
      if(!K.known(a.group)) return K.err('unknown_group','That gun group doesn’t exist.'); copyInto(it,a.group); return {ok:true,group:a.group,project:K.view(),hint:HINT,notes:a.group==='footsteps'?[K.D.footstepSoundNote]:[]}; },200),
    playMySound:a=>K.job('playMySound',()=>{ const it=find(a.id); if(!it) return gone(); 
      const ids=it.layers.map(l=>{ const id='tmp'+Math.random().toString(36).slice(2); K.clips[id]=l.data; K.P.sounds.push({id,edit:l.edit,seconds:l.seconds}); return id; });
      const x=K.mixGroup({layers:it.layers.map((l,i)=>({sound:ids[i],gainDb:l.gainDb,offsetMs:l.offsetMs})),fx:K.cleanFx(it.fx)});
      K.P.sounds=K.P.sounds.filter(s=>!ids.includes(s.id)); ids.forEach(id=>delete K.clips[id]); return {ok:true,wav:K.wav(x),seconds:+(x.length/K.RATE).toFixed(3)}; },150)
  });
  /* demo library for the shots: real saves from example sounds (?mySounds=demo) */
  if(new URLSearchParams(location.search).get('mySounds')==='demo'){
    const mk=(label,kind,sec,seed,fx,l2)=>{ const r=K.add(label,'',sec,seed,'drum'); const id=r.sound.id; K.sound(id).kind=kind; const lay=[{sound:id,gainDb:0,offsetMs:0}];
      if(l2){ const r2=K.add(l2,'',0.4,seed+5,'drum'); lay.push({sound:r2.sound.id,gainDb:-6,offsetMs:12}); }
      K.P.groups.__demo={layers:lay,fx:K.cleanFx(fx)}; const it=saveFrom('__demo',label); delete K.P.groups.__demo;
      K.P.sounds=K.P.sounds.filter(s=>!lay.some(l=>l.sound===s.id)); return it; };
    mk('Heavy pistol','stock',0.9,71,{bass:6,punch:40},'Fat snare'); mk('Suppressed SMG','starter',0.7,13,{muffle:60}); mk('Big reverb rifle','file',1.2,29,{reverb:55,tail:400});
    LIB[0].name='Heavy pistol + snare'; K.P.dirty=false;
  }
  M._my=true;
})();
