/* 1.7.6 Trees & bushes tool: browser kit mock of the web channel object "trees" (modmaker/trees/host.py).
   Same actions, same answers, same event shape as the host; nothing is ever built or written: "build" only pretends.
   The tool is on in the kit, as in the app (features.json "trees" is live). QA knobs:
     ?trees=0          the host says off: the tab keeps its Coming soon panel
     ?treesGame=0      the game has not been read yet
     ?treesFail=build  the build fails with a copyable error;  ?treesFail=read  reading the game fails
     ?treesFail=space  the build stops: not enough free space (t176fix 4);  ?treesFail=install  FiveM is running
     ?treesInstalled=1 a trees pack is already in FiveM's mods folder (t176fix 3) */
'use strict';
(function(root){
  const D=root.MM_TREES_DATA||(typeof require!=='undefined'?require('./trees-data.js'):null);
  const q=new URLSearchParams((root.location&&root.location.search)||'');
  const ON=q.get('trees')!=='0';
  const FAIL=q.get('treesFail')||'';
  const PALMS=q.get('palms')==='1';   /* 1.8.8 Palm fronds are held back (veg_pack.PALM_FRONDS); QA: ?palms=1 */
  const SPEED=+q.get('treesSpeed')||1;
  let S=JSON.parse(JSON.stringify(D.defaults)), BU=JSON.parse(JSON.stringify(D.bushDefaults)), BT=null, PT=null, NOTES={}, ASK=false, LOADS=[], LOADID=0, gameReady=q.get('treesGame')!=='0', jobs=0, busy=false, shown=false, last=null, builtKey=null;
  const MODS='C:\\Users\\you\\AppData\\Local\\FiveM\\FiveM.app\\mods';
  let inst=q.get('treesInstalled')==='1'?{fivemFound:true,modsDir:MODS,installed:true,file:D.packFile(D.packName),path:MODS+'\\'+D.packFile(D.packName),bytes:154819584}:{fivemFound:true,modsDir:MODS,installed:false};
  const name=D.packName;
  const ls=[]; const emit=e=>ls.forEach(f=>{ try{ f(e); }catch(x){} });
  const bm=()=>D.bushMade(S,BU), tm=()=>D.bushTexMade(S,BT), pm=()=>D.bushTexMade(S,PT);   /* 1.8.3 Bush texture: BT = null (Stock GTA) | {category:'bushes',id,label} */
  /* 1.9.1, as host.py pack_stale: a setting changed after the build, so the last pack is not what is on screen. Nothing picked = the last pack is meant */
  const packKey=()=>{ const m=D.made(S); return JSON.stringify([m.tint?S.tint:null,m.remove,bm()?BU:null,tm()?BT:null,pm()?PT:null]); };
  const stale=()=>(D.madeCount(S)>0||bm()||tm()||pm())&&packKey()!==builtKey;
  const view=()=>Object.assign(PALMS?{palms:true,palmTexture:PT?Object.assign({},PT):null,palmTexMade:pm()}:{},{ok:true,enabled:true,mock:true,gameReady,name,settings:JSON.parse(JSON.stringify(S)),made:D.made(S),madeCount:D.madeCount(S)+(bm()?1:0)+(tm()?1:0)+(pm()?1:0),texNotes:Object.assign({},NOTES),removeAsk:ASK,loadId:LOADID,bushTexture:BT?Object.assign({},BT):null,bushTexMade:tm(),
    bushes:JSON.parse(JSON.stringify(BU)),bushMade:bm(),bushCombos:JSON.parse(JSON.stringify(D.bushCombos)),
    items:D.items.map(i=>Object.assign({},i)),words:Object.assign({},D.words),lastPack:last&&Object.assign({},last,{stale:stale()}),install:Object.assign({},inst)});
  const err=(code,message,detail)=>Object.assign({ok:false,code,message},detail?{detail}:{});
  function job(kind,ms,steps,done){ if(busy) return err('busy','Still working on the last step. Try again in a moment.');
    busy=true; const id='t'+(++jobs); let i=0; ms=ms/SPEED;
    const t=setInterval(()=>{ i++; const pct=Math.min(.92,i*.18); emit({job:id,kind,state:'progress',pct,message:steps[Math.min(steps.length-1,Math.floor(pct*steps.length))]}); },Math.max(40,ms/6));
    setTimeout(()=>{ clearInterval(t); busy=false; const r=done(); emit({job:id,kind,state:r.ok?'done':'failed',result:r}); },ms);
    return {ok:true,pending:true,job:id}; }
  const rows=()=>JSON.parse(JSON.stringify({tint:[S.tint,S.tinted],remove:S.removeProps,ask:ASK,bushes:BU,bushTexture:BT,palmTexture:PT,notes:NOTES}));
  const READ='Reading the tree and bush pictures from your game';
  const A={
    state:()=>ON?view():{ok:true,enabled:false},
    set:a=>{ const k=a&&a.key, v=a&&a.value;
      if(k==='tint'){ if(typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v.trim())) return err('bad_value','That tint colour could not be read.'); S.tint=v.trim().toLowerCase(); S.tinted=true; }
      else if(k==='removeProps'){ if(typeof v!=='boolean') return err('bad_value','Remove can only be on or off.');
        if(v){ if(a.shown!==D.words.removeWarning) return err('warning_not_shown','Remove can only be turned on while its warning is on screen: '+D.words.removeWarning); shown=true; }
        S.removeProps=v; ASK=false; delete NOTES.remove; }
      else if(k==='bushes'){ const r=D.bushPatch(BU,v); if(r.error) return err('bad_value',r.error); BU=r.bushes; }
      else if(k==='bushTexture'){ if(v==null||v===''||v==='stock'){ BT=null; } else { const t=D.bushTexValue(v,v&&v.label);
        if(v&&typeof v==='object'&&v.mode!=null&&v.mode!==''&&!D.texModes.some(m=>m.id===v.mode)) return err('bad_value','The bush texture style must be Pattern or Leaf card.');   /* 1.8.7 */
        if(!t||typeof v!=='object') return err('bad_value','That bush texture could not be read. Pick it again or press Stock.'); BT=Object.assign(t,{label:t.label||(t.id.indexOf('my-')===0?'Your PNG':t.id)}); } }
      else if(PALMS&&k==='palmTexture'){ if(v==null||v===''||v==='stock'){ PT=null; } else { const t=D.bushTexWithMode(D.bushTexValue(v,v&&v.label),'');   /* 1.8.8 */
        if(!t) return err('bad_value','That palm texture could not be read. Pick it again or press Stock.'); PT=Object.assign(t,{label:t.label||(t.id.indexOf('my-')===0?'Your PNG':t.id)}); } }
      else return err('bad_key','Unknown setting: '+k);
      delete NOTES[k];
      return view(); },
    reset:a=>{ const part=a&&a.part;
      if(part==='tint'){ S.tint=D.defaults.tint; S.tinted=false; }
      else if(part==='remove') S.removeProps=false;
      else if(part==='bushes') BU=JSON.parse(JSON.stringify(D.bushDefaults));
      else if(part==='bushTexture') BT=null;
      else if(PALMS&&part==='palmTexture') PT=null;
      else if(part==null||part===''){ S=JSON.parse(JSON.stringify(D.defaults)); BU=JSON.parse(JSON.stringify(D.bushDefaults)); BT=null; PT=null; }
      else return err('bad_key','Unknown setting: '+part);
      if(part) delete NOTES[part]; else NOTES={};
      if(!part||part==='remove') ASK=false;
      return view(); },
    warm:()=>({ok:true}),
    undoLoad:a=>{ const i=LOADS.findIndex(l=>l.id===(a&&a.id)), l=LOADS[i]; if(!l) return view(); LOADS.splice(i,1);   /* 1.8.9, as host.py a_undoLoad */
      const now=rows(), same=k=>JSON.stringify(now[k])===JSON.stringify(l.after[k]), b=l.before, note=k=>{ if(b.notes[k]) NOTES[k]=b.notes[k]; else delete NOTES[k]; };
      if(same('tint')){ S.tint=b.tint[0]; S.tinted=b.tint[1]; note('tint'); } if(same('remove')){ S.removeProps=b.remove; note('remove'); } if(same('ask')) ASK=b.ask;
      if(same('bushes')) BU=b.bushes; if(same('bushTexture')){ BT=b.bushTexture; note('bushTexture'); } if(same('palmTexture')){ PT=b.palmTexture; note('palmTexture'); }
      return view(); },
    readGame:()=>job('readGame',1400,[READ,'Checking the copy'],()=>{ if(FAIL==='read') return err('read_game_failed','Couldn\u2019t read your game\u2019s trees and bushes. Nothing was changed.','exit 62\nveg_file_failed: x64i.rpf\\levels\\gta5\\props\\vegetation\\v_trees.rpf\\prop_tree_oak_01.ydr (example error)');
      gameReady=true; return Object.assign(view(),{files:317}); }),
    build:()=>{ if(!D.madeCount(S)&&!bm()&&!tm()&&!pm()) return job('build',60,['Starting'],()=>err('nothing','Nothing changed yet, so there is nothing to build.'));
      const m=D.made(S), steps=(gameReady?[]:[READ]).concat(m.remove?['Taking out leaves and bushes']:(m.tint?['Tinting leaves']:[]).concat(tm()?['Putting the texture on the bushes']:bm()?['Colouring bushes']:[]),['Packing and checking the pack']);
      const key=packKey();
      return job('build',1800,steps,()=>{ if(FAIL==='space') return err('disk_full','Not enough free space on drive C: to save the trees pack. It needs about 0.2 GB free and C: has 0.1 GB free. Free up space on C: and try again.',
          'Folder: C:\\Users\\you\\AppData\\Roaming\\ModMaker\\trees\\packs\nNeeded: 212 MB\nFree: 98 MB\nPack: 148 MB');
        if(FAIL==='build') return err('trees_failed','The pack didn\u2019t pass its self-check.',
          'x64i.rpf\\levels\\gta5\\props\\vegetation\\v_trees.rpf\\prop_tree_birch_02.ytd (example error)');
        if(m.remove&&!shown) return err('trees_failed','Show this warning before Remove is turned on: '+D.words.removeWarning);
        gameReady=true; const file=D.packFile(name), folder='C:\\Users\\you\\AppData\\Roaming\\ModMaker\\trees\\packs';
        last={file,path:folder+'\\'+file,folder,bytes:m.remove?31531008:154819584}; builtKey=key;   /* real pack sizes (treesleaves report): leaves + bushes removed 31.5 MB, tint 154.8 MB */
        const built={tintColour:m.tint?S.tint.toUpperCase():null,remove:m.remove}, extra={};
        if(bm()){ Object.assign(built,{bushMode:BU.mode,bushColours:BU.colours.map(c=>c.toUpperCase()),bushPattern:BU.pattern,bushSeed:BU.seed});
          if(BU.mode==='random'){ const deal=D.dealBushes(86,built.bushColours,BU.seed); extra.bushDeal={}; built.bushColours.forEach(c=>{ extra.bushDeal[c]=deal.filter(x=>x===c).length; }); } }
        if(tm()){ built.bushTexture={category:BT.category,id:BT.id,label:BT.label}; if(BT.mode==='leafcard') built.bushTexture.mode='leafcard'; }
        if(pm()) built.palmTexture=Object.assign({},PT);
        return Object.assign(view(),{file,path:last.path,folder,bytes:last.bytes,check:'passed',built,
          hidden:m.remove?204:0,tinted:m.tint||bm()||tm()||pm()?223:0,keptStock:m.remove?1:0},extra); }); },
    install:()=>{ if(!last) return err('no_pack','Build the pack first.');
      if(stale()) return err('pack_stale','You changed your settings after this pack was built. Build the pack again, then install it.');
      return job('install',500,['Putting the pack into FiveM'],()=>{ if(FAIL==='install') return err('fivem_running','Close FiveM first. ModMaker can\u2019t swap files while FiveM or GTA V is running.');
        inst={fivemFound:true,modsDir:MODS,installed:true,file:last.file,path:MODS+'\\'+last.file,bytes:last.bytes}; last=null;
        return Object.assign(view(),{installed:{ok:true,installed:true,file:inst.file,path:inst.path,folder:MODS,message:'Installed in FiveM. Start FiveM to see your trees. Servers in pure mode block mods-folder packs.'}}); }); },
    takeOut:()=>job('takeOut',400,['Taking the pack out of FiveM'],()=>{ const was=inst; inst={fivemFound:true,modsDir:MODS,installed:false};
      if(was.installed&&!last){ const folder='C:\\Users\\you\\AppData\\Roaming\\ModMaker\\trees\\packs'; last={file:was.file,path:folder+'\\'+was.file,folder,bytes:was.bytes}; }
      return Object.assign(view(),{takenOut:{ok:true,changed:!!was.installed,message:was.installed?'Trees pack taken out of FiveM. Your game has its own trees again.':'Your game already has its own trees.'}}); }),
    openFolder:a=>({ok:true,opened:a&&a.where==='mods'?(inst.path||MODS):(last?last.path:'C:\\Users\\you\\AppData\\Roaming\\ModMaker\\trees\\packs')})
  };
  const api={
    call:(a,x)=>new Promise(res=>setTimeout(()=>{ const f=A[a]; if(a!=='state'&&!ON) return res(err('coming_soon','Trees and bushes are coming soon. They can\u2019t be made yet.'));
      res(f?f(x||{}):err('unknown_action','That isn\u2019t something the trees tool can do.',String(a))); },20/SPEED)),
    copyText:t=>new Promise(res=>{ try{ navigator.clipboard.writeText(t).then(()=>res({ok:true}),()=>res({ok:false})); }catch(e){ res({ok:false}); } }),
    onEvent:f=>ls.push(f),
    /* 1.8.8 saved designs (host.py saved_design / load_design), used by mock-recent.js. gone = ids whose picture left the PC */
    gone:[],
    savedDesign:()=>Object.assign({'trees-bushes':JSON.parse(JSON.stringify(BU))},S.tinted?{'trees-tint':S.tint}:{},S.removeProps?{'trees-remove':true}:{},BT?{'trees-bush-texture':Object.assign({},BT)}:{},PALMS&&PT?{'trees-palm-texture':Object.assign({},PT)}:{}),
    loadDesign:(p,shared)=>{ const before=rows(), wants=p['trees-remove']===true, L='\u201c'+D.words.removeLabel+'\u201d', T=p['trees-tint'], good=/^#[0-9a-f]{6}$/i.test(T||''); NOTES={};
      ASK=wants&&!!shared&&!S.removeProps; S=Object.assign(JSON.parse(JSON.stringify(D.defaults)),good?{tint:T.toLowerCase(),tinted:true}:{},{removeProps:wants&&!ASK});
      if('trees-tint' in p&&!good) NOTES.tint='This design\'s tint colour couldn\'t be read, so this row is back to Game colours. Pick one to use it.';
      if(S.removeProps) NOTES.remove='The design you opened has this on.';
      if(p['trees-bushes']) BU=JSON.parse(JSON.stringify(p['trees-bushes']));
      const row=(k,name)=>{ const t=p[k]||null; if(t&&api.gone.indexOf(t.id)>=0){ NOTES[name]='This design\'s picture isn\'t on this PC, so this row is back to Stock GTA. Pick a picture to use one.'; return null; } return t&&Object.assign({},t); };
      BT=row('trees-bush-texture','bushTexture'); PT=PALMS?row('trees-palm-texture','palmTexture'):null;
      LOADS.push({id:++LOADID,before,after:rows()});
      return ASK?'This design also wants '+L+' on. It is off until you turn it on in the Trees tab. '+D.words.removeWarning:wants?'This design has '+L+' on (Trees tab). '+D.words.removeWarning:''; }
  };
  root.MMTreesMock=api;
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
