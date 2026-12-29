/* Browser kit mock of the "sound" channel object (modmaker/sound/qt_bridge.py + host.py). Same actions and answers,
   example data only. On like the app (features.json "sound" is live in 1.7.6, Beta); ?sound=0 = the host says off
   and the tab keeps its Coming soon panel (the same rule as trees/trees-mock.js).
   Slow actions answer {pending, job} and finish through onEvent, like the host.
   ONE sound per gun type (layers + effects), footsteps loudness, GTA sounds (example: needs "Read my game"),
   drum presets, and the Hit / Headshot slots (decision 8: they work like a gun type; hit presets; Headshot not set
   = it uses the Hit sound). The audio here is a rough stand-in; the real effects are modmaker/sound/fx.py. */
'use strict';
(function(){
  const D=window.MM_SOUND_DATA||{groups:[],footstepTile:{id:'footsteps',label:'Footsteps',line:'',text:''},leftAloneNote:'',slots:{},starters:[],drums:[],stock:[],styles:[],controls:[],fxDefaults:{},
    layerLimits:{max:2,gainDb:[-24,6],offsetMs:[0,500]},footsteps:{range:[100,200],default:100,real:[]},limits:{gainDb:[-24,12],fadeMaxMs:2000,maxSeconds:600,maxOutSeconds:8,maxDropMB:100,maxVideoDropMB:100,maxVideoMinutes:10},qualities:['best','small'],serverNote:'',
    hitTiles:[],hitPresets:[],hitWords:{},reloadTiles:[]};
  const q=new URLSearchParams(location.search);
  const ON=q.get('sound')!=='0';
  /* soundadd: the Hit slot is held back as shipped (modmaker/sound/hits.py HIT_SLOT_ON); ?hit=1 shows it, like
     MODMAKER_SOUND_HIT=1 in the app */
  if(q.get('hit')==='1'&&D.hitTilesWithHit) D.hitTiles=D.hitTilesWithHit;
  const RATE=22050;
  let n=0, jobs=0, lastPack=null, builtKey=null, gameReady=q.get('soundGame')!=='0';
  const P={name:'My sound pack',quality:'best',path:null,dirty:false,sounds:[],groups:{},footsteps:100,footstepsOn:false,missing:[],keptAside:0};
  const clips={};
  /* t3snd: packs go into the GTA V game files; one click swaps packs; "Back to stock" puts the originals back.
     ?gta=0 = GTA V not found; ?packs=2 = two packs already built, the first one in the game */
  const GTA='C:\\Program Files (x86)\\Steam\\steamapps\\common\\Grand Theft Auto V';
  const packs=[]; let active=null;
  if(q.get('packs')==='2'){ packs.push({id:'loud_smg',name:'Loud SMG',bytes:5605376,files:['WEAPONS_PLAYER.rpf'],footsteps:false,builtAt:'2026-12-17T09:10:00'},
    {id:'hit_ding',name:'Hit ding',bytes:113046016,files:['RESIDENT.rpf','WEAPONS_PLAYER.rpf'],footsteps:true,builtAt:'2026-12-17T09:20:00'}); active=packs[0]; }
  const gameFound=q.get('gta')!=='0';
  /* 1.8.8 Read Sound Pack (CONTRACT-188-soundbase.md). ?soundBase=0 = a host from before it (no state.base, no actions),
     ?packErr=<code> = every readPack is refused with that code. ?origin=unsure = Back to stock can't tell if the files it put
     back are GTA's own ({ok, stock:false}); ?origin=none = another tool's pack is in the game and no original is held */
  /* ?gamePack=0 = no sound pack is in the game; ?gamePack=unsure = ModMaker can't tell */
  const ORIGIN=q.get('origin'), VERIFY='To get GTA\u2019s own sounds, open your game launcher and verify the game files. That removes any sound pack in your game, so keep a copy of the pack first.';
  const CANT_TELL='ModMaker can\u2019t tell if the sound files in your game are GTA\u2019s own. '+VERIFY;
  const BASES=q.get('soundBase')!=='0', GUNS='WEAPONS_PLAYER.rpf', SHARED='RESIDENT.rpf';
  /* the host's own sentences (soundbase.py, host.py) for the refusals the page shows as they are */
  const NONE='There is no sound pack in your GTA V right now. It has the game\u2019s own sounds. Pick the folder or the files of a pack instead.';
  const SAYS={zip_password:'This .zip has a password. Unzip it yourself, then pick the folder.',pack_packed:'This sound pack is still packed. Unpack it first, then pick the folder.',
    pack_in_use:'ModMaker couldn\u2019t open WEAPONS_PLAYER.rpf. Close GTA V and FiveM, then try again.',
    pack_unsafe:'This sound pack has file names ModMaker doesn\u2019t trust, so nothing was read from it. Get the pack from its maker again, or pick another one.',
    pack_in_game:'This sound pack has no RESIDENT.rpf. That part comes from GTA\u2019s own sounds, but another sound pack is in your game. '+VERIFY+' Then click \'Start from stock\' and read this pack again.'};
  const stockBase=()=>({kind:'stock',name:'',source:'stock',archives:[],stockArchives:[GUNS,SHARED],readAt:null,notes:[]});
  let base=stockBase();
  const inPack=file=>base.kind==='pack'&&base.archives.includes(file);
  /* Build works with a copy of the game, or when the pack brought both files. Listening plays the base in use (packSays);
     the stock sounds to start from are always the game's. */
  const buildReady=()=>gameReady||(inPack(GUNS)&&inPack(SHARED));
  const fileOf=id=>D.groups.some(g=>g.id===id)?GUNS:SHARED, canHear=id=>gameReady||inPack(fileOf(id)), from=id=>({from:inPack(fileOf(id))?'pack':'stock'});
  function packBase(source,name,archives){ return {kind:'pack',name,source,archives,stockArchives:[GUNS,SHARED].filter(a=>!archives.includes(a)),readAt:new Date().toISOString(),notes:archives.length<2?['This pack has no '+(archives[0]===GUNS?SHARED:GUNS)+', so those sounds come from your game.']:[]}; }
  const instView=()=>({ok:true,gameFound,gameDir:gameFound?GTA:null,gameError:gameFound?null:{code:'gta_not_found',message:'Couldn\u2019t find GTA V on this PC. Pick the GTA V folder (the one with GTA5.exe).',detail:[]},
    ...(ORIGIN==='none'&&!active?{otherPack:[GUNS],changedNote:'Another sound pack is in your game. ModMaker has no copy of GTA\u2019s own sounds. '+VERIFY}:{}),
    ...(ORIGIN?{unsure:true,unsureNote:CANT_TELL}:{}),
    state:active?'pack':ORIGIN==='none'?'changed':'stock',active:active?{name:active.name}:null,canBackToStock:!!active,running:false,
    packs:packs.map(p=>Object.assign({},p,{path:'packs\\'+p.id,active:!!active&&active.id===p.id,activeIsOlder:false}))});
  const ls=[];
  const emit=e=>ls.forEach(f=>{ try{ f(e); }catch(x){} });
  const HIDS=(D.hitTiles||[]).map(t=>t.id);                 /* hit, headshot */
  /* the reload slots: no tile offers them (1.8.5), but an older project can hold them, so the host still knows them (reloads.py) */
  const RELOADS={pistol_reload:'Pistol reload',smg_reload:'SMG reload',rifle_reload:'Assault rifle reload'}, RIDS=Object.keys(RELOADS);
  const GIDS=D.groups.map(g=>g.id).concat(RIDS,HIDS);       /* everything that takes one sound (layers + effects) */
  const FEET='footsteps', known=id=>id===FEET||GIDS.includes(id);   /* project.py known_slot */
  const hitLabel=id=>id===FEET?'Footsteps':RELOADS[id]||((D.hitTiles||[]).find(t=>t.id===id)||{}).label;
  const noSound=id=>err('no_sound',id===FEET||HIDS.includes(id)||RIDS.includes(id)?'Give '+hitLabel(id)+' a sound first.':'Give this gun type a sound first.');
  /* the mockup's four hit presets (stand-ins for modmaker/sound/hits.py) */
  function hitSynth(id){ const r=rnd(id.length*17+3); let sec=0.55, f;
    if(id==='tick'){ sec=0.07; f=t=>(Math.sin(2*Math.PI*3200*t)*0.7+r()*0.3)*Math.exp(-t/0.012); }
    else if(id==='thud'){ sec=0.32; let lp=0; f=t=>{ lp+=0.08*(r()-lp); return (Math.sin(2*Math.PI*(110-60*t)*t)*0.9+lp*0.8)*Math.exp(-t/0.07); }; }
    else if(id==='ding'){ sec=0.45; f=t=>(Math.sin(2*Math.PI*2100*t)+0.35*Math.sin(2*Math.PI*4200*t))*0.45*Math.exp(-t/0.12); }
    else f=t=>{ const d=t>0.09?t-0.09:-1; return Math.sin(2*Math.PI*1800*t)*0.4*Math.exp(-t/0.06)+(d>=0?Math.sin(2*Math.PI*2700*d)*0.45*Math.exp(-d/0.14):0); };
    const N=Math.floor(sec*RATE), o=new Float32Array(N); let pk=0; for(let i=0;i<N;i++){ o[i]=f(i/RATE); pk=Math.max(pk,Math.abs(o[i])); } for(let i=0;i<N;i++) o[i]=o[i]/(pk||1)*0.89; return o; }
  function rnd(seed){ let s=seed>>>0||1; return ()=>{ s^=s<<13; s>>>=0; s^=s>>17; s^=s<<5; s>>>=0; return (s/4294967296)*2-1; }; }
  function synth(seconds,seed,lead,low){
    const r=rnd(seed), N=Math.floor(seconds*RATE), out=new Float32Array(N), d=Math.floor((lead||0)*RATE); let lp=0;
    for(let i=d;i<N;i++){ const t=(i-d)/RATE; const nz=r(); lp=lp*0.9+nz*0.1;
      out[i]=low?Math.sin(2*Math.PI*(45+60*Math.exp(-t/0.04))*t)*Math.exp(-t/(seconds/3))+0.2*nz*Math.exp(-t/0.004)
        :0.9*nz*Math.exp(-t/0.012)+0.8*lp*4*Math.exp(-t/0.09)+0.6*Math.sin(2*Math.PI*(60+90*Math.exp(-t/0.05))*t)*Math.exp(-t/0.12); }
    let pk=0; for(const v of out) pk=Math.max(pk,Math.abs(v)); for(let i=0;i<N;i++) out[i]=out[i]/(pk||1)*0.89; return out; }
  function peaks(s,b){ const out=[], step=s.length/b; for(let k=0;k<b;k++){ let lo=0,hi=0; for(let i=Math.floor(k*step);i<Math.floor((k+1)*step);i++){ const v=s[i]; if(v<lo) lo=v; if(v>hi) hi=v; } out.push([lo,hi]); } return out; }
  function wav(s){ const N=s.length, buf=new ArrayBuffer(44+N*2), v=new DataView(buf); const w=(o,t)=>{ for(let i=0;i<t.length;i++) v.setUint8(o+i,t.charCodeAt(i)); };
    w(0,'RIFF'); v.setUint32(4,36+N*2,true); w(8,'WAVE'); w(12,'fmt '); v.setUint32(16,16,true); v.setUint16(20,1,true); v.setUint16(22,1,true); v.setUint32(24,RATE,true); v.setUint32(28,RATE*2,true); v.setUint16(32,2,true); v.setUint16(34,16,true); w(36,'data'); v.setUint32(40,N*2,true);
    for(let i=0;i<N;i++) v.setInt16(44+i*2,Math.max(-32768,Math.min(32767,Math.round(s[i]*32767))),true);
    let bin=''; const u=new Uint8Array(buf); for(let i=0;i<u.length;i+=8192) bin+=String.fromCharCode.apply(null,u.subarray(i,i+8192)); return 'data:audio/wav;base64,'+btoa(bin); }
  const EDIT=()=>({trimStart:0,trimEnd:null,gainDb:0,fadeInMs:0,fadeOutMs:30,normalise:true,limiter:true,rate:32000});
  const clampN=(v,lo,hi,d)=>{ v=+v; return isFinite(v)?Math.max(lo,Math.min(hi,v)):d; };
  function cleanFx(fx){ const out=Object.assign({},D.fxDefaults); for(const g of D.controls) for(const c of g.controls) if(c.target!=='sound'&&fx&&c.key in fx) out[c.key]=+clampN(fx[c.key],c.min,c.max,c.neutral).toFixed(2); return out; }
  const DEP={tail:['reverb','echo'],reverbSize:['reverb'],echoTime:['echo']};
  function eff(fx){ const f=Object.assign({},fx); for(const k in DEP) if(DEP[k].every(d=>f[d]===D.fxDefaults[d])) f[k]=D.fxDefaults[k]; return JSON.stringify(Object.keys(f).sort().map(k=>[k,f[k]])); }
  function styleOf(fx){ const e=eff(cleanFx(fx)); const s=D.styles.find(x=>eff(cleanFx(x.fx))===e); return s?s.id:'custom'; }
  function add(label,source,seconds,seed,kind,extra){ const id='s'+(++n).toString(16); const s=extra&&extra.data?extra.data:synth(seconds,seed,kind==='file'?0.15:0,extra&&extra.low); clips[id]=s; seconds=s.length/RATE;
    const e=EDIT(); if(kind==='file'){ e.trimStart=0.148; e.trimEnd=Math.min(seconds,0.95); }
    const long=seconds>30; if(long){ e.trimStart=12; e.trimEnd=14; }   /* song.py: a song starts with 2 seconds from its first loud part */
    P.sounds.push(Object.assign({id,label,source,starter:null,kind,seconds,rate:RATE,edit:e,truncated:false,long,partOf:null},kind==='starter'?{starter:extra.id}:{})); P.dirty=true;
    return {ok:true,sound:P.sounds[P.sounds.length-1],peaks:peaks(s,long?2000:600),notes:long?['The whole sound is loaded ('+Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0')+'). ModMaker picked 2 seconds from 0:12. Move the marked part to use another one.']:[],project:view()}; }
  /* a name with "song" in it is a whole song here: 4 minutes, louder and softer */
  function songOr(name,label,source,seconds,seed){ if(!/song/i.test(String(name))) return add(label,source,seconds,seed,'file'); const B=RATE/2, d=new Float32Array(240*RATE), r=rnd(seed), one=Float32Array.from({length:B},(_,i)=>Math.exp(-i/RATE*3)*(0.5*r()+Math.sin(6.283*130*i/RATE)));
    for(let k=0;k<480;k++){ const t=k/2, v=t<12?0.01:0.35+0.3*Math.sin(t/7)*Math.sin(t/23), o=k*B; for(let i=0;i<B;i++) d[o+i]=one[i]*v; } return add(label,source,240,seed,'file',{data:d}); }
  function made(){ const m={}; for(const g of GIDS) m[g]=!!P.groups[g]; m.footsteps=feetOn(); return m; }
  const feetNote=()=>'Footsteps are about '+(P.footsteps>=195?'twice':P.footsteps/100+' times')+' as loud as the game has them.';
  const feetOn=()=>!!P.footstepsOn&&(P.footsteps!==D.footsteps.default||!!P.groups[FEET]);   /* project.py footsteps_active */
  /* like host.py _pack_key / pack_stale: a sound changed after the build = the pack is old (not ready, not installable) */
  const packKey=()=>{ const used=[]; for(const g in P.groups) for(const l of P.groups[g].layers) if(!used.includes(l.sound)) used.push(l.sound);
    return JSON.stringify([base.readAt,P.quality,P.footstepsOn?P.footsteps:100,P.groups,used.sort().map(id=>{ const so=P.sounds.find(x=>x.id===id); return [id,so&&so.edit]; })]); };
  const stale=()=>!!lastPack&&builtKey!==packKey();
  const view=()=>{ const v=JSON.parse(JSON.stringify(P)); for(const g in v.groups) v.groups[g].style=styleOf(v.groups[g].fx); v.made=made(); v.packStale=stale(); return v; };
  const err=(code,message,detail)=>Object.assign({ok:false,code,message},detail?{detail}:{});
  const sound=id=>P.sounds.find(x=>x.id===id);
  function cut(id){ const so=sound(id), e=so.edit, s=clips[id]; const a=Math.floor((e.trimStart||0)*RATE), b=e.trimEnd==null?s.length:Math.floor(e.trimEnd*RATE); const g=Math.pow(10,e.gainDb/20);
    return Array.from(s.subarray(a,Math.max(a+1,b)),v=>v*g); }
  function measure(x){ let sq=0,pk=0; for(const v of x){ sq+=v*v; pk=Math.max(pk,Math.abs(v)); } return {rms:20*Math.log10(Math.sqrt(sq/x.length)||1e-9),peak:20*Math.log10(pk||1e-9)}; }
  /* a rough stand-in for fx.render_mix: layers with volume + offset, muffle, a short tail, volume, a hard ceiling */
  function mixGroup(g){
    const parts=g.layers.map(l=>({s:cut(l.sound),g:Math.pow(10,l.gainDb/20),o:Math.round(l.offsetMs/1000*RATE)}));
    const fx=g.fx, space=(fx.reverb||0)+(fx.echo||0), tail=space?Math.round(fx.tail/1000*RATE):0;
    const N=Math.max(...parts.map(p=>p.o+p.s.length))+tail, out=new Float32Array(N);
    for(const p of parts) for(let i=0;i<p.s.length;i++) out[p.o+i]+=p.s[i]*p.g;
    if(fx.muffle){ const a=Math.exp(-2*Math.PI*(18000*Math.pow(550/18000,fx.muffle/100))/RATE); let y=0; for(let i=0;i<N;i++){ y=(1-a)*out[i]+a*y; out[i]=y; } }
    if(space){ const d=Math.round((fx.echo?fx.echoTime:40)/1000*RATE), fb=0.2+0.004*space; for(let i=d;i<N;i++) out[i]+=fb*out[i-d]; }
    let pk=0; for(const v of out) pk=Math.max(pk,Math.abs(v)); const top=0.89, vol=Math.pow(10,(fx.volume||0)/20);
    for(let i=0;i<N;i++) out[i]=Math.max(-0.966,Math.min(0.966,out[i]*(pk>top?top/pk:1)*vol));
    return out; }
  function job(kind,fn,ms){ const id='j'+(++jobs); let pct=0; const tick=setInterval(()=>{ pct=Math.min(.9,pct+.2); emit({job:id,kind,state:'progress',pct,message:kind==='build'?'Packing your sounds':'Working'}); },Math.max(60,ms/5));
    setTimeout(()=>{ clearInterval(tick); const r=fn(); emit({job:id,kind,state:r.ok?'done':'failed',result:r}); },ms); return {ok:true,pending:true,job:id}; }
  function cleanLayer(l){ return {sound:String(l&&l.sound||''),gainDb:+clampN(l&&l.gainDb||0,D.layerLimits.gainDb[0],D.layerLimits.gainDb[1],0).toFixed(2),offsetMs:+clampN(l&&l.offsetMs||0,D.layerLimits.offsetMs[0],D.layerLimits.offsetMs[1],0).toFixed(1)}; }
  const A={
    state:()=>({ok:true,enabled:ON,groups:D.groups,footstepTile:D.footstepTile,leftAloneNote:D.leftAloneNote,slots:D.slots,starters:D.starters,drums:D.drums,stock:D.stock,styles:D.styles,controls:D.controls,
      fxDefaults:D.fxDefaults,layerLimits:D.layerLimits,footsteps:D.footsteps,limits:D.limits,qualities:D.qualities,serverNote:D.serverNote,reloadHeldText:D.reloadHeldText,
      hitTiles:D.hitTiles||[],hitPresets:D.hitPresets||[],hitWords:D.hitWords||{},reloadTiles:D.reloadTiles||[],footstepSoundNote:D.footstepSoundNote,project:view(),gameReady,lastPack,install:instView(),...(BASES?{base:JSON.parse(JSON.stringify(base)),buildReady:buildReady()}:{})}),
    setGroup:a=>{ if(!known(a.group)) return err('unknown_group','That gun group doesn\u2019t exist.');
      let g=P.groups[a.group]?JSON.parse(JSON.stringify(P.groups[a.group])):null;
      if('sound' in a){ if(!a.sound){ delete P.groups[a.group]; g=null; } else { if(!sound(a.sound)) return err('unknown_sound','That sound isn\u2019t in this project any more.'); if(a.group===FEET) P.footstepsOn=true;
        g=g||{layers:[],fx:cleanFx({})}; if(g.layers.length) g.layers[0].sound=a.sound; else g.layers=[cleanLayer({sound:a.sound})]; } }
      if('layers' in a||'fx' in a){ if(!g&&!(a.layers&&a.layers.length)) return noSound(a.group); g=g||{layers:[],fx:cleanFx({})};
        if('layers' in a){ if(!Array.isArray(a.layers)) return err('bad_layers','Those layers can\u2019t be used.'); if(a.layers.length>D.layerLimits.max) return err('too_many_layers','A gun type can mix up to '+D.layerLimits.max+' sounds.');
          const c=a.layers.map(cleanLayer); if(c.some(l=>!sound(l.sound))) return err('unknown_sound','That sound isn\u2019t in this project any more.'); g.layers=c; }
        if('fx' in a) g.fx=cleanFx(a.fx); }
      if(g&&g.layers.length) P.groups[a.group]=g; else delete P.groups[a.group]; P.dirty=true; return {ok:true,project:view()}; },
    clearGroup:a=>{ if(!known(a.group)) return err('unknown_group','That gun group doesn\u2019t exist.'); delete P.groups[a.group]; P.dirty=true; return {ok:true,project:view()}; },
    setFootsteps:a=>{ if(a.loudness!=null){ P.footsteps=Math.round(clampN(a.loudness,D.footsteps.range[0],D.footsteps.range[1],D.footsteps.default)); P.footstepsOn=true; }
      if(typeof a.on==='boolean') P.footstepsOn=a.on; P.dirty=true;
      return {ok:true,loudness:P.footsteps,on:P.footstepsOn,note:feetNote(),project:view()}; },
    setEdit:a=>{ const so=sound(a.id); if(!so) return err('unknown_sound','That sound isn\u2019t in this project any more.'); Object.assign(so.edit,a.edit||{});
      so.edit.gainDb=Math.max(D.limits.gainDb[0],Math.min(D.limits.gainDb[1],+so.edit.gainDb)); P.dirty=true; return {ok:true,edit:so.edit,packStale:stale()}; },
    autoTrim:a=>{ const so=sound(a.id); if(!so) return err('unknown_sound','That sound isn\u2019t in this project any more.'); if(so.long){ if(a.start) Object.assign(so.edit,{trimStart:12,trimEnd:14}); return {ok:true,edit:so.edit,packStale:stale()}; } so.edit.trimStart=so.kind==='file'?0.148:0; so.edit.trimEnd=Math.min(so.seconds,so.kind==='file'?0.95:so.seconds); return {ok:true,edit:so.edit,packStale:stale()}; },
    renameSound:a=>{ const so=sound(a.id); if(so&&a.label) so.label=String(a.label).slice(0,60); return {ok:true,project:view()}; },
    removeSound:a=>{ P.sounds=P.sounds.filter(x=>x.id!==a.id); for(const g of Object.keys(P.groups)){ P.groups[g].layers=P.groups[g].layers.filter(l=>l.sound!==a.id); if(!P.groups[g].layers.length) delete P.groups[g]; } return {ok:true,project:view()}; },
    setProject:a=>{ if('name' in a) P.name=String(a.name||'').trim().slice(0,60)||'My sound pack'; if(D.qualities.includes(a.quality)) P.quality=a.quality; P.dirty=true; return {ok:true,project:view()}; },
    newProject:()=>{ P.sounds=[]; P.groups={}; P.footsteps=100; P.footstepsOn=false; P.name='My sound pack'; return {ok:true,project:view()}; },
    overview:a=>clips[a.id]?{ok:true,id:a.id,seconds:clips[a.id].length/RATE,...('from' in a?{from:a.from,to:a.to}:{}),peaks:peaks('from' in a?clips[a.id].subarray(Math.floor(a.from*RATE),Math.floor(a.to*RATE)):clips[a.id],a.buckets||600)}:err('unknown_sound','That sound isn\u2019t in this project any more.'),
    installStatus:()=>job('installStatus',()=>instView(),50),
    install:()=>{ if(!lastPack) return err('no_pack','Build the pack first.'); if(stale()) return err('pack_stale','You changed your sounds after this pack was built. Build the pack again, then install it.');
      return job('install',()=>{ if(!gameFound) return Object.assign(err('gta_not_found','Couldn\u2019t find GTA V on this PC. Pick the GTA V folder (the one with GTA5.exe).'),{install:instView()});
        let p=packs.find(x=>x.id===lastPack.id); if(!p){ p={id:lastPack.id,name:P.name,bytes:lastPack.bytes,files:lastPack.files,footsteps:made().footsteps,builtAt:new Date().toISOString()}; packs.unshift(p); }
        active=p; return {ok:true,changed:true,message:'\''+p.name+'\' is in your game. Start FiveM or GTA V to hear it.',written:p.files,install:instView()}; },600); },
    usePack:a=>job('usePack',()=>{ const p=packs.find(x=>x.id===a.id); if(!p) return err('no_pack','That sound pack isn\u2019t in ModMaker\u2019s packs any more. Build it again.',[String(a.id)]);
      if(active===p) return {ok:true,changed:false,message:'\''+p.name+'\' is already in your game.',install:instView()};
      active=p; return {ok:true,changed:true,message:'\''+p.name+'\' is in your game. Start FiveM or GTA V to hear it.',install:instView()}; },600),
    backToStock:()=>job('backToStock',()=>{ const was=!!active; active=null;
      if(ORIGIN==='none') return Object.assign(err('no_stock_copy','Another sound pack is in your game, and ModMaker has no copy of GTA\u2019s own sounds. '+VERIFY+' Nothing was changed.',[GUNS]),{install:instView()});
      if(ORIGIN==='unsure'&&was) return {ok:true,changed:true,stock:false,message:'The sound files that were in your game before ModMaker are back. ModMaker can\u2019t tell if they are GTA\u2019s own. '+VERIFY,install:instView()};
      if(ORIGIN==='unsure') return {ok:true,changed:false,stock:false,message:CANT_TELL+' Nothing was changed.',install:instView()};
      return {ok:true,changed:was,message:was?'Back to stock: your game has its original sound files again.':'Your game already uses its original sound files.',install:instView()}; },400),
    restoreGame:()=>A.backToStock(),
    readGame:()=>job('readGame',()=>{ gameReady=true; return {ok:true,gameReady:true,banks:{weapons_player:22,resident:16}}; },900),
    ...(BASES?{
    pickPack:a=>({ok:true,paths:a.kind==='folder'?['D:\\Sound packs\\Crisp guns']:['D:\\Sound packs\\Crisp guns\\'+GUNS]}),
    readPack:a=>job('readPack',()=>{ const bad=q.get('packErr'); if(bad) return err(bad,SAYS[bad]||(bad==='pack_not_found'&&a.source==='game'?NONE:'Example answer for '+bad+'.'),['example']);
      const gp=q.get('gamePack');
      if(a.source==='game'&&gp==='0'){ if(gameReady||base.kind==='pack') return err('pack_not_found',NONE,[]);
        gameReady=true; return {ok:true,clean:true,gameReady:true,base,message:'Your GTA V has no sound pack in it. You start from the game\u2019s own sounds.'}; }
      if(a.source==='game'&&gp==='unsure'){ base=packBase('game','Sounds from your game',[GUNS,SHARED]); base.notes=['ModMaker can\u2019t tell if the sounds in your game are a sound pack or GTA\u2019s own.']; return {ok:true,unsure:true,base}; }
      if(a.source==='game'){ base=packBase('game',active?active.name:'Pack in your game',[GUNS,SHARED]); return {ok:true,base}; }
      const ps=(a.paths||[]).map(String); if(!ps.length) return err('pack_not_found','No sound pack was found.',[]);
      const files=ps.map(x=>x.split(/[\\/]/)), rpf=files.filter(x=>/\.rpf$/i.test(x[x.length-1])), last=rpf.length?rpf[0][rpf[0].length-2]:files[0][files[0].length-1].replace(/\.zip$/i,'');
      const got=rpf.length?[GUNS,SHARED].filter(g=>rpf.some(x=>x[x.length-1].toUpperCase()===g.toUpperCase())):[GUNS,SHARED];
      if(!gameReady&&got.length<2) return err('game_not_read','Read your game first.',[]);
      base=packBase('path',a.name||last||'Sound pack',got); return {ok:true,base}; },900),
    useStockBase:()=>{ base=stockBase(); return {ok:true,base}; }}:{}),
    addFile:a=>job('addFile',()=>songOr(a.path,String(a.path||'my-shot.wav').split(/[\\/]/).pop().replace(/\.\w+$/,''),a.path||'my-shot.wav',1.2,7+n),300),
    /* like the host: an OGG Windows can't read goes back to the page, which decodes it itself (soundadd) */
    addData:a=>job('addData',()=>a.b64&&/\.(mp4|mov|mkv|webm|avi|m4v)$/i.test(String(a.name||''))&&/noaudio/i.test(String(a.name||''))?err('no_audio','This video has no sound track, so there is nothing to take out.',[a.name]):a.b64&&/\.(ogg|oga|opus)$/i.test(String(a.name||''))&&a.decoded!=='page'?{ok:false,code:'decode_in_page',name:a.name,b64:a.b64,message:'Windows can\u2019t read OGG files on this PC, so ModMaker reads it itself.'}:a.b64?songOr(a.name,String(a.name||'sound').replace(/\.\w+$/,''),a.name,1.2,11+n):err('audio_empty','That file is empty.'),300),
    /* t3audio: a pasted YouTube link (the host checks it with the bundled yt-dlp; the mock only mirrors the link rule
       and two of the copyable refusals: id tooLongVid1 = over 10 minutes, offlineVid1 = no internet) */
    addLink:a=>{ const t=String(a.url||'').trim(), m=/^(?:https?:\/\/)?(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?:[?&#].*)?$/.exec(t);
      if(!m) return err('bad_link','That isn\u2019t a YouTube video link. Paste a link like https://www.youtube.com/watch?v=\u2026 or https://youtu.be/\u2026',[t.slice(0,200)]);
      return job('addLink',()=>m[1]==='tooLongVid1'?err('too_long','This video is 14:05 long. ModMaker takes videos up to 10 minutes. Pick a shorter one, or cut the part you want first.',['845.0 s'])
        :m[1]==='offlineVid1'?err('offline','Couldn\u2019t reach YouTube. Check your internet connection and try again.',['ERROR: [youtube] offlineVid1: Unable to download webpage: <urlopen error [Errno 11001] getaddrinfo failed>'])
        :add('YouTube sound '+m[1],'youtube:'+m[1],2.4,13+n,'file'),500); },
    mediaCancel:()=>({ok:true}),
    addStarter:a=>job('addStarter',()=>{ const p=D.starters.find(s=>s.id===a.preset); return p?add(p.label,'',p.seconds,3+p.id.length,'starter',{id:p.id}):err('unknown_starter','That starter sound doesn\u2019t exist.'); },150),
    addDrum:a=>job('addDrum',()=>{ const p=D.drums.find(s=>s.id===a.preset); return p?add(p.label,'',p.seconds,41+p.id.length,'drum',{low:/kick|808/.test(p.id)}):err('unknown_drum','That drum sound doesn\u2019t exist.'); },150),
    addHit:a=>job('addHit',()=>{ const p=(D.hitPresets||[]).find(s=>s.id===a.preset); return p?add(p.label,'',p.seconds,0,'hit',{data:hitSynth(p.id)}):err('unknown_hit','That hit sound doesn\u2019t exist.'); },150),
    previewHit:a=>job('previewHit',()=>{ const p=(D.hitPresets||[]).find(s=>s.id===a.preset); return p?{ok:true,wav:wav(hitSynth(p.id))}:err('unknown_hit','That hit sound doesn\u2019t exist.'); },120),
    addStock:a=>job('addStock',()=>{ if(!gameReady) return err('game_not_read','Read your game first to use its gun sounds.'); const p=D.stock.find(s=>s.id===a.bank);
      return p?add(p.label+' (GTA)','',p.seconds||0.9,71+p.id.length,'stock'):err('stock_unknown','That GTA sound isn\u2019t in this version of ModMaker.'); },200),
    render:a=>job('render',()=>{ if(!sound(a.id)) return err('unknown_sound','That sound isn\u2019t in this project any more.'); if(a.edit) A.setEdit({id:a.id,edit:a.edit}); const x=cut(a.id), m=measure(x);
      return Object.assign({ok:true,id:a.id,edit:sound(a.id).edit,seconds:+(x.length/RATE).toFixed(3),peakDb:+m.peak.toFixed(1),rmsDb:+m.rms.toFixed(1),warnings:[]},a.audio!==false?{wav:wav(x)}:{}); },120),
    renderGroup:a=>job('renderGroup',()=>{ if(!known(a.group)) return err('unknown_group','That gun group doesn\u2019t exist.'); const g=P.groups[a.group]; if(!g) return noSound(a.group);
      const x=mixGroup(g), m=measure(x); return Object.assign({ok:true,group:a.group,seconds:+(x.length/RATE).toFixed(3),peakDb:+m.peak.toFixed(1),rmsDb:+m.rms.toFixed(1),style:styleOf(g.fx),warnings:[]},a.audio!==false?{wav:wav(x)}:{}); },160),
    previewStarter:a=>job('previewStarter',()=>{ const p=D.starters.find(s=>s.id===a.preset); return p?{ok:true,wav:wav(synth(p.seconds,3+p.id.length,0))}:err('unknown_starter','That starter sound doesn\u2019t exist.'); },120),
    previewDrum:a=>job('previewDrum',()=>{ const p=D.drums.find(s=>s.id===a.preset); return p?{ok:true,wav:wav(synth(p.seconds,41+p.id.length,0,/kick|808/.test(p.id)))}:err('unknown_drum','That drum sound doesn\u2019t exist.'); },120),
    previewStock:a=>job('previewStock',()=>gameReady?{ok:true,wav:wav(synth(0.9,71+String(a.bank).length,0)),seconds:0.9}:err('game_not_read','Read your game first to use its gun sounds.'),120),
    previewGame:a=>job('previewGame',()=>canHear(a.group)?{ok:true,...from(a.group),wav:wav(synth(0.8,inPack(fileOf(a.group))?55:99,0).map(v=>v*0.6)),seconds:0.8}:err('game_not_read','Read your game first to hear its own sounds.'),120),
    /* FULL SHOT (soundadd): a stand-in mix of the group's sound with a click and a tail (the host reads the game's own) */
    previewFull:a=>job('previewFull',()=>{ if(!D.groups.some(g=>g.id===a.group)) return err('no_full_shot','FULL SHOT is for the gun types only.'); if(!canHear(FEET)) return err('game_not_read','Read your game first: FULL SHOT uses the game\u2019s own click and echo from your copy.');
      const g=P.groups[a.group]; if(!g) return noSound(a.group); const x=mixGroup(g), click=synth(0.12,inPack(SHARED)?31:13,0.06).map(v=>v*0.5), tail=synth(0.7,17,0.05).map(v=>v*0.3), out=new Float32Array(Math.max(x.length,Math.round(0.05*RATE)+tail.length));
      out.set(x,0); for(let i=0;i<click.length;i++) out[i]+=click[i]; const o=Math.round(0.05*RATE); for(let i=0;i<tail.length;i++) out[o+i]+=tail[i]; let pk=0; for(const v of out) pk=Math.max(pk,Math.abs(v)); const s=pk>0.89?0.89/pk:1; for(let i=0;i<out.length;i++) out[i]*=s;
      return {ok:true,group:a.group,...from(FEET),wav:wav(out),seconds:+(out.length/RATE).toFixed(3),peakDb:-1,turnedDownDb:+(20*Math.log10(s)).toFixed(2),layers:[],missing:[]}; },160),
    /* mine = what a build would hold: with the footsteps switch off nothing of them is changed */
    previewFootsteps:a=>job('previewFootsteps',()=>{ if(!canHear(FEET)) return err('game_not_read','Read your game first to hear its footsteps.'); const off=a.mine&&!P.footstepsOn, v=off?100:Math.round(clampN(a.mine?P.footsteps:a.loudness,100,200,100));
      const own=a.sound!==false&&!off&&P.groups[FEET]?mixGroup(P.groups[FEET]):null, step=synth(0.16,inPack(SHARED)?23:5,0);   /* your sound, cut to the game step's length */
      const one=(own?step.map((v,i)=>own[i]||0):step).map(x=>Math.max(-0.966,Math.min(0.966,x*0.9))), gap=new Float32Array(Math.round(0.28*RATE)), out=new Float32Array(one.length*3+gap.length*2);
      out.set(one,0); out.set(one,one.length+gap.length); out.set(one,2*(one.length+gap.length)); return {ok:true,...from(FEET),loudness:v,note:'',gainDb:+(10*Math.log2(v/100)-10).toFixed(2),wav:wav(out)}; },150),   /* the slider's top = full level */
    build:()=>job('build',()=>{ if(!buildReady()) return err('game_not_read','Read your game first. The pack keeps your game\u2019s other sounds as they are.');
      const types=D.groups.filter(g=>P.groups[g.id]), feet=feetOn(), hit=!!P.groups.hit, head=!!P.groups.headshot;
      const rels=RIDS.some(id=>P.groups[id]);
      if(!types.length&&!feet&&!hit&&!head) return rels?err('reload_not_built',D.reloadHeldText+' Give a gun type, the hit sound or the footsteps a change to build a pack.'): err('nothing_to_change','Give a gun type or the hit sound a sound, or change the footsteps first.');
      const own=types.reduce((k,g)=>k+(g.autoWaves||0),0), res=own>0||feet||hit||head||inPack(SHARED);
      const bytes=Math.round((res?116.7:4.3)*1048576*(P.quality==='small'&&!res?0.3:1));
      const pid=(P.name||'sound_pack').toLowerCase().replace(/[^a-z0-9]+/g,'_'); lastPack={id:pid,path:'C:\\Users\\you\\AppData\\Roaming\\ModMaker\\sound\\packs\\'+pid,bytes,files:res?['RESIDENT.rpf','WEAPONS_PLAYER.rpf']:['WEAPONS_PLAYER.rpf']}; builtKey=packKey(); P.dirty=false;
      const containers={}; if(types.length) containers.weapons_player={banks:22,changed:3*types.length}; if(res) containers.resident={banks:16,changed:(own?1:0)+(feet?2:0)+(hit?2:head?1:0)};
      /* Hit = the punch waves + the silenced extras; Headshot = its own waves; Headshot not set = it uses the Hit sound */
      const hw=id=>((D.hitTiles||[]).find(t=>t.id===id)||{}).waves||0;
      const waves=types.reduce((k,g)=>k+((g.waves||{}).close||1),0)+own+(hit?hw('hit')+11:0)+(head?hw('headshot'):0);
      const notes=feet&&P.footsteps!==D.footsteps.default?[{code:'footsteps',level:'info',text:feetNote()}]:[];
      if(feet&&P.groups[FEET]) notes.push({code:'footsteps_sound',level:'info',text:D.footstepSoundNote});
      const bn=(D.hitWords||{}).buildNotes||{};
      if(hit) notes.push({code:'hit',level:'info',text:bn.hit||''}); if(head) notes.push({code:'headshot',level:'info',text:bn.headshot||''}); else if(hit) notes.push({code:'headshot_uses_hit',level:'info',text:bn.fallback||''});
      if(rels) notes.push({code:'reload_unused',level:'info',text:D.reloadHeldText});
      return {ok:true,path:lastPack.path,bytes,check:'passed',packStale:false,changedWaves:waves,containers,notes,errors:[],warnings:[],serverNote:D.serverNote}; },1400),
    saveProject:a=>job('saveProject',()=>{ P.path=a.path||P.path||'C:\\Users\\you\\Documents\\'+P.name+'.mmsound'; P.dirty=false; return {ok:true,path:P.path,project:view()}; },150),
    openProject:a=>job('openProject',()=>({ok:true,project:view()}),150),
    autosave:()=>job('autosave',()=>({ok:true}),50),
    warm:()=>({ok:true})
  };
  window.MMSoundMock={
    _kit:{A,P,clips,job,view,err,add,wav,mixGroup,cleanFx,cleanLayer,GIDS,HIDS,RIDS,known,D,noSound,sound,RATE},   /* add-on mocks (sound-mysounds-mock.js) */
    call:(action,args)=>Promise.resolve().then(()=>{ if(action!=='state'&&!ON) return err('coming_soon','Sound packs are coming soon. They can\u2019t be made yet.');
      const f=A[action]; return f?f(args||{}):err('unknown_action','That isn\u2019t something the sound tool can do.',[action]); }),
    pickAudio:()=>Promise.resolve(A.addFile({path:'C:\\Users\\you\\Music\\my-shot.wav'})),
    saveProjectAs:()=>Promise.resolve(A.saveProject({})),
    openProject:()=>Promise.resolve({ok:false,cancelled:true}),
    showPack:()=>Promise.resolve(lastPack?{ok:true}:err('no_pack','Build the pack first.')),
    pickGtaDir:()=>Promise.resolve({ok:true,install:instView()}),
    copyText:()=>Promise.resolve({ok:true}),
    onEvent:f=>ls.push(f)
  };
})();
