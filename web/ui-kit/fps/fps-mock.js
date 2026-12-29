/* FPS tab: a made-up PC for the browser kit and the page tests, behind the same door as the app's own tool: call(action, args) and an
   event (modmaker/fps/qt_bridge.py). fps-tool.js loads it on demand, never in the app. It lives in memory: nothing is read or written.
   A slow step answers "pending" and ends with an event, as in the app.
     ?fps=0   the app says "off": the tab stays hidden
   Tests: MMFpsMock.pc is the PC, .row(id,{...}) changes a row, .answer(action, value or 'throw') is the next answer to that question,
   .after(action, f) runs once it is done, .hold(action) keeps the next answers back until .free(), .tell(event) speaks for the step that
   runs, .log is what was asked, .most how much of it at once, .slow the time an answer takes (ms). */
'use strict';
(function(root){
  const on=new URLSearchParams((root.location&&root.location.search)||'').get('fps')!=='0';
  const row=(now,next,more)=>Object.assign({now,next,applied:false,available:true,undo:true},more);
  const not=(note,now)=>({now:now||'',applied:false,available:false,undo:true,note});
  const SERVERS='Changes nothing on servers that set the traffic themselves.';
  const pc={ ok:true,
    badge:'100% PC-Check Safe — no prop/bush/combat edits', untouched:'Props, bushes, trees, grass and water stay exactly as they are.',
    items:{
      p_fog:row('On','Off',{hint:'Nights keep their fog.'}), p_rain:row('On','Off',{hint:'The weather itself still changes.'}),
      p_shadow:row('Game default','Shorter',{hint:'Nights stay as they are.'}), p_refl:row('Game default','Lower'), p_post:row('On','Off'),
      g_shadow:row('Very High','Normal',{hint:'Soft, long and extended-distance shadows turn off too.'}), g_grass:row('High','Normal'), g_refl:row('Ultra','Normal'), g_post:row('Ultra','Normal'), g_msaa:row('4x','Off',{hint:'Edges can look more jagged.'}),
      g_popd:row('100%','60%',{hint:SERVERS}), g_popv:row('100%','60%',{hint:SERVERS}), g_dist:row('100%','50%',{hint:'Far buildings and cars show less detail.'}), g_tex:not('Already off','Off'),
      w_xbox:row('On','Off',{hint:'Saving clips with Win+G stops too.'}),
      w_steam:row('On','Off',{hint:'Steam is closed first if it is open. Your other games keep the overlay.'}),
      w_ai:row('On','Off',{undo:false,hint:'Deletes your saved Recall snapshots for good.'}), w_bg:row('On','Off',{hint:'Counts from the next time you sign in to Windows.'}),
      w_chrome:row('Running','Closed',{hint:'Save your work first.'}), w_spotify:row('Running','Closed'), w_wall:not('Not running'),
      w_power:row('Balanced','High performance',{hint:'Uses more power.'}), w_gpu:row('Let Windows decide','High performance'),
      c_fivem:row('1.8 GB cached','Cleared',{undo:false,hint:'The next time you join a server takes longer.'}),
      c_shader:row('640.0 MB cached','Cleared',{undo:false,hint:'The first start afterwards can stutter for a moment.'})
    },
    hasBackup:false, packBuilt:null, hidden:'', running:{fivem:false,gta:false}, bench:{before:null,after:null,ready:true} };
  const LOST={w_ai:'old Recall snapshots',c_fivem:'FiveM\'s cache',c_shader:'the shader cache'}, AGAIN={w_ai:'old snapshots are gone',c_fivem:'it fills up again by itself',c_shader:'it builds up again by itself'};
  const RUNS={before:{avgFps:112,low1Fps:68,frameTimeMs:8.9,smoothness:62},after:{avgFps:146,low1Fps:101,frameTimeMs:6.8,smoothness:88}};
  const can=id=>{ const r=pc.items[id]; return !!r&&r.available!==false&&!r.applied; }, was={};
  const no=ids=>ids.filter(id=>!can(id)).map(id=>({id,reason:'Not possible right now'}));

  function change(ids){
    const done=ids.filter(can), skipped=no(ids), pack=done.filter(id=>id.startsWith('p_'));
    done.forEach(id=>{ const r=pc.items[id]; was[id]=r.now; r.now=r.next; r.applied=true; });
    const saved=done.some(id=>pc.items[id].undo!==false||id==='w_ai'); if(saved) pc.hasBackup=true;
    if(pack.length) pc.packBuilt=(pc.packBuilt||[]).concat(pack);
    return {done,skipped,backupId:saved?'made-up':''};
  }
  const DO={
    getState:()=>pc,
    preview:({ids})=>({ok:true,changes:ids.filter(can).map(id=>({id,now:pc.items[id].now,next:pc.items[id].next})),skipped:no(ids),needsAdmin:false,
      cannotUndo:ids.filter(id=>can(id)&&pc.items[id].undo===false).map(id=>({id,what:LOST[id]}))}),
    apply:({ids})=>{ const c=change(ids); return {ok:true,applied:c.done,skipped:c.skipped,backupId:c.backupId}; },
    restoreAll:()=>{
      const ids=Object.keys(pc.items).filter(id=>pc.items[id].applied), lost=ids.filter(id=>pc.items[id].undo===false);
      ids.forEach(id=>{ const r=pc.items[id]; r.applied=false; r.now=id.startsWith('c_')?'0 MB cached':was[id]||'ON'; });
      Object.assign(pc,{hasBackup:false,packBuilt:null,bench:{before:null,after:null,ready:pc.bench.ready}});
      return {ok:true,restored:ids.filter(id=>!lost.includes(id)),restoredOther:[],notRestored:lost.map(id=>({id,reason:AGAIN[id]}))};
    },
    runBenchmark:({phase})=>{
      if(phase==='reset'){ pc.bench={before:null,after:null,ready:pc.bench.ready}; return {ok:true}; }
      return Object.assign({ok:true},RUNS[phase]);
    }
  };

  const wait=ms=>new Promise(r=>setTimeout(r,ms)), copy=o=>o===undefined?null:JSON.parse(JSON.stringify(o));
  const next={}, then={}, held=new Set(), kept=[], ears=[], SLOW=['apply','restoreAll','runBenchmark'];
  let running=0, job=0;
  async function work(a,x){
    if(M.slow) await wait(M.slow);
    if(held.has(a)) await new Promise(r=>kept.push(r));
    const said=(next[a]||[]).shift(), f=then[a]; delete then[a];
    if(said==='throw') throw new Error('made up');
    const r=said===undefined?DO[a](x):said;
    if(a==='runBenchmark'&&r&&r.ok&&x.phase!=='reset') pc.bench[x.phase]=r;
    if(f) f();
    return copy(r);
  }
  const M={ pc, log:[], most:0, slow:0,
    row(id,x){ pc.items[id]=Object.assign({},pc.items[id],x); }, answer(a,v){ (next[a]=next[a]||[]).push(v); }, after(a,f){ then[a]=f; },
    hold(a){ held.add(a); }, free(){ held.clear(); kept.splice(0).forEach(f=>f()); },
    onEvent(f){ ears.push(f); }, tell(e){ ears.forEach(f=>f(Object.assign({job:'made-up-'+job},e))); },
    async call(a,x){
      if(a==='state') return {ok:true,enabled:on};
      M.log.push([a,copy(x||{})]); M.most=Math.max(M.most,++running);
      if(!SLOW.includes(a)) return work(a,x||{}).finally(()=>{ running--; });
      const id='made-up-'+(++job), end=e=>{ running--; M.tell(Object.assign({job:id},e)); };
      work(a,x||{}).then(result=>end({state:'done',result}),()=>end({state:'failed',result:null}));
      return {pending:true,job:id};
    } };
  root.MMFpsMock=M;
})(window);
