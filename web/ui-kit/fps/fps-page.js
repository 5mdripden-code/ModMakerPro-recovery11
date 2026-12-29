/* The page of the FPS tab, as the owner approved it on Dec 26 2026: sub-tabs, one row for each change, what is true now on its right.
   It talks to window.modmakerFpsBridge only (fps-tool.js) and knows no rule about a value: the ticked ids go down, the app decides, and the
   page draws what came back. After every change it asks for the state again. Without an answer it shows no value at all.

   A row of the state: {now, next?, applied, available, note?, hint?, undo}
     available:false   ModMaker can't do it on this PC now: the row is left out, and a group or a sub-tab without rows with it
     applied           stays, with a green mark in place of the box
     undo:false        said in the row before it is ticked, in the line before Apply, and once more after it
     hint              the one short line under the label: what it costs, or what it doesn't reach
   The label alone says what a tick does. One button does all that is ticked, one puts it back.
   One line under the buttons says what happened; every failure is one calm sentence there.
   One question at a time (ask). put() patches the page instead of rebuilding it: the focus, the place and what was typed stay. */
'use strict';
(function(){
  const R=(id,name,tone,rec,next)=>({id,name,tone,rec:!!rec,next});        /* next: only where the app names none */
  const TABS=[
    {id:'pack',title:'1-Click FPS .rpf Pack',short:'Fog, rain, shadows & more',groups:[
      {name:'Recommended (Safe for most servers · PC-Check Safe)',hint:'Auto Recommended checks these.',green:true,rows:[
        R('p_fog','Remove daytime fog and haze','off',1,'OFF'),
        R('p_rain','Remove rain, snow and splashes','off',1,'OFF'),
        R('p_shadow','Shorten how far sun shadows reach','low',1,'Low'),
        R('p_refl','Lower reflections on cars and glass','low',1,'Low')]}]},
    {id:'game',title:'In-Game FiveM / GTA Settings',short:'settings.xml',groups:[
      {name:'Graphics quality',hint:'',rows:[
        R('g_shadow','Lower shadow quality to Normal','low',1,'Normal'),
        R('g_grass','Lower grass quality to Normal','low',1,'Normal'),
        R('g_refl','Lower reflection quality to Normal','low',1,'Normal'),
        R('g_post','Lower Post FX to Normal','low',1,'Normal'),
        R('g_msaa','Turn off MSAA and TXAA edge smoothing','off',1,'OFF'),
        R('p_post','Turn off motion blur and depth of field','off',1,'OFF')]},
      {name:'World detail',hint:'',rows:[
        R('g_popd','Lower population density to 60%','low',0,'60%'),
        R('g_popv','Lower population variety to 60%','low',0,'60%'),
        R('g_dist','Lower distance scaling to 50%','low',1,'50%'),
        R('g_tex','Turn off Extended Texture Budget','off',0,'OFF')]}]},
    {id:'win',title:'Windows & PC Optimization',short:'Overlays, power, apps',groups:[
      {name:'Recording & Overlays',hint:'',rows:[
        R('w_xbox','Turn off Game DVR background recording','off',1,'OFF'),
        R('w_steam','Turn off the Steam overlay in GTA V','off',1,'OFF')]},
      {name:'Windows AI & Background Noise',hint:'',rows:[
        R('w_ai','Turn off Windows AI (Copilot and Recall)','off',1,'OFF'),
        R('w_bg','Stop Microsoft Store apps from running in the background','off',1,'OFF')]},
      {name:'Close Heavy Apps',hint:'Happens once, when you press Apply Selected.',rows:[
        R('w_chrome','Close Chrome and Edge now','off',0,'Closed'),
        R('w_spotify','Close Spotify now','off',0,'Closed'),
        R('w_wall','Close Wallpaper Engine now','off',0,'Closed')]},
      {name:'Power & GPU Priority',hint:'',rows:[
        R('w_power','Switch Windows to the High Performance power plan','set',1,'High performance'),
        R('w_gpu','Run FiveM and GTA V on the fast graphics card','set',1,'High performance')]}]},
    {id:'gpu',title:'Cache Cleanup',both:'Cache Cleanup & Benchmark',short:'FiveM & shader cache',groups:[
      {name:'One-Click Cleanup',hint:'Refuses to run while FiveM is open.',rows:[
        R('c_fivem','Clear FiveM\'s downloaded cache','set',1,'Cleared'),
        R('c_shader','Clear the graphics card\'s shader cache','set',0,'Cleared')]}]}];
  const ROWS=TABS.flatMap(t=>t.groups.flatMap(g=>g.rows)), rowOf=id=>ROWS.find(r=>r.id===id);

  const FAILED='Something didn\'t work. Look at what is shown now, then try again.', SILENT='ModMaker didn\'t answer. Look at what is shown now, then try again.';
  const FIRST='Nothing changed yet. Tick what you want, or press Auto Recommended.', NOTHING='ModMaker didn\'t answer. Press Try again.', UNREAD='ModMaker couldn\'t read your PC again. Press Try again.';
  const el=id=>document.getElementById(id), esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const count=(n,w)=>n+' '+w+(n===1?'':'s'), list=a=>a.length<2?a.join(''):a.length>4?a.slice(0,3).join(', ')+' and '+(a.length-3)+' more':a.slice(0,-1).join(', ')+' and '+a[a.length-1];
  const word=v=>v==null?'':String(v).trim(), value=v=>word(v).replace(/^(on|off)$/i,t=>t.toUpperCase());      /* the approved page writes ON and OFF */
  /* a sentence for a player, or nothing: never the raw text of an error */
  const plain=v=>{ const t=word(v); return t.length<=240&&!/[\\{}<>[\]]|Traceback|Error\b|Errno|Exception|\b0x/.test(t)?t:''; };
  const why=r=>r&&r.silent?SILENT:(t=>t&&(/[.!?]$/.test(t)?t:t+'.'))(plain(r&&r.error))||FAILED;
  const calm=()=>!!window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let root=null, ST=null;                                       /* ST: the last state the app gave, or null */
  const UI={tab:'pack',sel:new Set(),flip:{},skip:{},reading:false,busy:'',say:{tone:'',text:''},touched:false,kept:null,pv:null,run:null};
  const T={flip:{},pv:0,seq:0};

  /* ------------------------------------------------------------ questions: one after the other, never two at once */
  let line=Promise.resolve(), open=0;
  function queue(f){
    open++;
    const answer=line.then(f).catch(()=>({ok:false}));
    line=answer.then(()=>{ open--; });
    return answer;
  }
  const ask=(name,...args)=>queue(()=>window.modmakerFpsBridge[name](...args)), idle=()=>!open&&!T.pv&&!UI.busy;
  const writes=()=>!!UI.busy&&UI.busy!=='bench';               /* the ticks stand still while something is written */

  /* ------------------------------------------------------------ what the rows are */
  const item=id=>ST&&ST.items[id]||null;
  const can=id=>{ const s=item(id); return !!s&&!s.applied&&s.available!==false; }, done=id=>!!(item(id)||{}).applied;
  const here=r=>can(r.id)||done(r.id), rowsOf=t=>t.groups.flatMap(g=>g.rows).filter(here), measures=()=>!!(ST&&ST.bench&&ST.bench.ready);      /* what is shown at all */
  const shown=()=>TABS.filter(t=>rowsOf(t).length||t.id==='gpu'&&measures()), tab=()=>{ const s=shown(); return (s.find(t=>t.id===UI.tab)||s[0]||{}).id; };
  const ticked=rows=>rows.filter(r=>UI.sel.has(r.id)&&can(r.id)).map(r=>r.id), applied=rows=>rows.filter(r=>done(r.id)).map(r=>r.id);
  const short=id=>(rowOf(id)||{name:''}).name.replace(/ \([^)]*\)$/,'');
  /* label: something without a row of its own, by the name the app gives it */
  const named=(a,what)=>(Array.isArray(a)?a:[]).filter(x=>x&&(rowOf(x.id)||plain(x.label))).map(x=>{ const t=plain(x[what]).replace(/\.$/,''); return (short(x.id)||plain(x.label))+(t?' ('+t+')':''); });
  /* what can't be brought back, in a few words. gone: what a try has said so far; lost: of one row, also before any try */
  const LOST={w_ai:'old Recall snapshots',c_fivem:'FiveM\'s cache',c_shader:'the shader cache'};
  const gone=ids=>(UI.pv&&UI.pv.cannotUndo||[]).filter(c=>c&&ids.includes(c.id)&&rowOf(c.id)).map(c=>plain(c.what)||LOST[c.id]||short(c.id));
  const lost=id=>gone([id])[0]||((item(id)||{}).undo===false?LOST[id]||short(id):'');
  /* the one sentence about the way back. taken: what this Apply took for good, by row */
  const undo=(taken={})=>{ const no=ROWS.map(r=>taken[r.id]||(done(r.id)?lost(r.id):'')).filter(Boolean); return 'Use Restore Backup / Undo to put everything back'+(no.length?', except '+list(no):'')+'.'; };

  /* ------------------------------------------------------------ the one line */
  function say(tone,text,first){ UI.say={tone,text,first:!!first}; UI.touched=false; }
  const aside=(tone,text)=>{ if(!UI.busy) say(tone,text); };    /* never over the line of a change that is on its way */
  const running=()=>{ const run=ST&&ST.running||{}; return [run.fivem&&'FiveM',run.gta&&'GTA V'].filter(Boolean); };
  function firstLine(){
    const n=applied(ROWS).length, games=running();
    if(games.length) say('warn',list(games)+(games.length>1?' are open. Close them before you apply.':' is open. Close it before you apply.'),true);
    else if(n) say('ok',count(n,'change')+(n===1?' is':' are')+' applied.'+(ST.hasBackup?' '+undo():''));
    else if(ST.hasBackup) say('','A backup from earlier is there. Use Restore Backup / Undo to put it back.',true);      /* of something without a row here */
    else say('',FIRST,true);
  }
  /* what the app says of the ticks before they are applied */
  function ahead(){
    const pv=UI.pv, on=ticked(ROWS); if(!pv||!on.length) return null;
    if(!pv.ok){ const t=plain(pv.error); return t?{tone:'warn',text:t}:null; }
    const never=gone(on), skip=named((pv.skipped||[]).filter(x=>x&&on.includes(x.id)),'reason');
    const text=[never.length?'Can\'t be undone: '+list(never)+'.':'',skip.length?'Would be skipped: '+list(skip)+'.':''].filter(Boolean).join(' ');
    return text?{tone:'',text}:null;
  }
  function news(){
    const s=UI.say, more=UI.busy||!(s.first||UI.touched)?null:ahead();
    return !more?s:s.first&&!more.tone?{tone:s.tone,text:s.text+' '+more.text}:more;
  }

  /* ------------------------------------------------------------ drawing */
  const mark=e=>e.nodeType===1?e.id||e.dataset.row||e.dataset.tab||'':'';
  function same(a,b){
    const old=[...a.childNodes], neu=[...b.childNodes];
    neu.forEach((n,i)=>{ const o=old[i];
      if(!o) a.appendChild(n);
      else if(o.nodeName!==n.nodeName||mark(o)!==mark(n)) o.replaceWith(n);
      else if(n.nodeType!==1){ if(o.data!==n.data) o.data=n.data; }
      else { [...o.attributes].forEach(x=>{ if(!n.hasAttribute(x.name)) o.removeAttribute(x.name); });
        [...n.attributes].forEach(x=>{ if(o.getAttribute(x.name)!==x.value) o.setAttribute(x.name,x.value); }); same(o,n); } });
    old.slice(neu.length).forEach(o=>o.remove());
  }
  function paint(){ if(!root) return; const t=document.createElement('template'); t.innerHTML='<div class="fo-wrap">'+strip()+(ST?tabs()+shown().map(t=>VIEW[t.id](t)).join('')+legend():'')+'</div>'; same(root,t.content); }

  const emo=c=>'<span aria-hidden="true">'+c+'</span>', chip=(c,id,h)=>'<span class="fo-pill '+c+'"'+(id?' id="'+id+'"':'')+'>'+h+'</span>';
  /* aria-disabled and not disabled: a button that works keeps the focus */
  const btn=(id,label,c,off)=>'<button type="button" class="btn '+c+'" id="'+id+'" aria-disabled="'+!!off+'">'+label+'</button>';
  const now=(a,b)=>from(a)+' <span class="fo-arr">→</span> <span class="fo-to">'+esc(b)+'</span>';

  const from=v=>'<span class="fo-from">'+esc(v)+'</span>';

  function pill(r){
    const s=item(r.id), p=(c,h)=>'<span class="fo-sp '+c+'" id="fo-p-'+r.id+'">'+h+'</span>';
    const is=value(s.now), to=value(s.next)||r.next, f=UI.flip[r.id];
    if(s.applied) return p('applied'+(f?' flip-on':''),emo('✓')+' '+from(is||to));
    /* the widest it can get keeps the place, so a tick moves nothing */
    const was=is||'Not set', room='<span class="fo-sp fo-room" aria-hidden="true">'+now(was,to)+'</span>';
    if(UI.sel.has(r.id)) return p('on t-'+r.tone+(f?' flip-on':''),now(was,to))+room;
    return (f?p('flip-off',now(to,was)):p('','<span class="fo-lbl">Now:</span> '+from(was)))+room;
  }
  function row(r){
    const s=item(r.id), ap=s.applied, on=!ap&&UI.sel.has(r.id), skip=on&&UI.skip[r.id], hint=word(s.hint);
    const tag=(c,t)=>'<span class="fo-tag '+c+'">'+t+'</span> ';
    return '<div class="fo-row'+(ap?' applied':on?' sel':'')+'" data-row="'+r.id+'">'+
      (ap?'<span class="fo-chk done" role="img" aria-label="Applied">✓</span>':
        '<button type="button" class="fo-chk" role="checkbox" aria-checked="'+on+'" aria-label="'+esc(r.name)+'" aria-describedby="'+(hint?'fo-d-'+r.id+' ':'')+'fo-p-'+r.id+'"'+(writes()?' aria-disabled="true"':'')+'>'+(on?'✓':'')+'</button>')+
      '<div class="fo-body"><div class="fo-txt"><div class="fo-nl"><span class="fo-nm">'+esc(r.name)+'</span> '+(r.rec?tag('good','RECOMMENDED'):'')+(s.undo===false?tag('warn','CAN\'T BE UNDONE'):'')+'</div>'+
        (hint||skip?'<div class="fo-desc" id="fo-d-'+r.id+'">'+esc(hint)+(skip?' <span class="fo-skip">Skipped'+(skip===true?'':': '+esc(skip))+'</span>':'')+'</div>':'')+'</div>'+
      '<div class="fo-pl">'+pill(r)+'</div></div></div>';
  }
  const head=(g,hint,green)=>'<div class="fo-ghd"><h4 class="fo-g'+(green?' green':'')+'">'+esc(g)+'</h4>'+(hint?'<span class="fo-ghint">'+esc(hint)+'</span>':'')+'</div>';
  const group=(g,one)=>{ const rows=g.rows.filter(here); return rows.length?'<div class="fo-group">'+head(g.name,g.hint,g.green)+'<div class="fo-rows'+(one?' one':'')+'">'+rows.map(row).join('')+'</div></div>':''; };
  const view=(t,h)=>'<section class="fo-view" id="fo-v-'+t.id+'" role="tabpanel" aria-labelledby="fo-t-'+t.id+'"'+(tab()===t.id?'':' hidden')+'>'+h+'</section>';
  const card=h=>'<div class="fo-card">'+h+'</div>', title=(t,more)=>'<div class="fo-h"><h3>'+esc(t)+'</h3>'+(more||'')+'</div>', lead=t=>'<p class="fo-lead">'+t+'</p>';

  function strip(){
    const n=ticked(ROWS).length, a=applied(ROWS).length, off=!ST||!!UI.busy, s=news();
    return '<div class="fo-title"><div class="fo-ico" aria-hidden="true">⚡</div><div><h2 id="fo-title">FPS Optimization</h2><p>Tick what to change. Your settings are backed up first, and one click puts them back.</p></div></div>'+
      '<div class="fo-card fo-actions"><div class="fo-acts">'+
        btn('fo-auto',emo('✨')+' Auto Recommended','fo-outline',off)+
        btn('fo-apply',UI.busy==='apply'?'Applying…':'Apply Selected ('+n+')','primary',off||!n)+
        btn('fo-restore',UI.busy==='restore'?'Restoring…':emo('↩')+' Restore Backup / Undo','',off||!ST.hasBackup)+
        btn('fo-clear','Clear ticks',n?'':'fo-none',!!UI.busy)+
        '<div class="fo-counts">'+chip('set','fo-selected',count(n,'selected change'))+chip(a?'ok':'dim','fo-applied',a+' applied')+'</div></div>'+
      '<div class="fo-line"><div class="fo-status '+s.tone+'" id="fo-status" role="status" aria-live="polite"><span class="fo-dot" aria-hidden="true"></span><span id="fo-say">'+esc(s.text)+'</span></div>'+
        (ST||UI.reading||UI.busy?'':btn('fo-again','Try again','',false))+'</div>'+left()+'</div>';
  }
  /* what is missing for a reason the player can't guess */
  function left(){
    const n=ST&&ST.unread?Object.keys(ST.unread).filter(rowOf).length:0;
    const t=!ST?'':[plain(ST.hidden),n?count(n,'option')+' couldn\'t be read and '+(n===1?'is':'are')+' left out.':'',shown().length?'':'There is nothing to change on this PC right now.'].filter(Boolean).join(' ');
    return t?'<p class="fo-note" id="fo-left">'+esc(t)+'</p>':'';
  }
  function tabs(){
    return !shown().length?'':'<div class="fo-tabs" id="fo-tabs" role="tablist" aria-label="FPS Optimization">'+shown().map((t,i)=>{
      const rows=rowsOf(t), n=ticked(rows).length, a=applied(rows).length, on=tab()===t.id;
      return '<button type="button" role="tab" class="fo-tab" id="fo-t-'+t.id+'" data-tab="'+t.id+'" aria-controls="fo-v-'+t.id+'" aria-selected="'+on+'" tabindex="'+(on?0:-1)+'">'+
        '<span class="fo-hd"><span class="fo-n" aria-hidden="true">'+(i+1)+'</span><span class="fo-t">'+esc(t.both&&measures()?t.both:t.title)+'</span></span>'+
        '<span class="fo-meta"><span>'+esc(t.short)+'</span>'+(n?' <span class="fo-ms">· '+n+' selected</span>':'')+(a?' <span class="fo-ma">· '+a+' applied</span>':'')+'</span></button>'; }).join('')+'</div>';
  }
  const VIEW={
    pack:t=>{ const badge=word(ST.badge), rest=word(ST.untouched);
      return view(t,card(title(t.title,(badge?chip('ok fo-badge','fo-badge',esc(badge)):'')+(Array.isArray(ST.packBuilt)&&ST.packBuilt.length?chip('ok','fo-built','✓ Built'):''))+t.groups.map(g=>group(g)).join('')+
        (rest?'<p class="fo-note" id="fo-untouched">'+esc(rest)+' To hide bushes, use the Trees tab.</p>':'')+
        '<p class="fo-note">On a strict <code>sv_pureLevel 1/2</code> server? Leave these unticked and just apply In-Game &amp; Windows tweaks.</p>')); },
    game:t=>view(t,card(title(t.title,chip('neutral','','settings.xml'))+lead('Close FiveM before applying.')+t.groups.map(g=>group(g)).join(''))),
    win:t=>{ const g=t.groups.map(x=>group(x,true)), a=g[0]+g[1], b=g[2]+g[3];
      return view(t,card(title(t.title,chip('set','','BETA'))+lead('Backed up first. What can\'t be undone says so.')+(a&&b?'<div class="fo-two"><div>'+a+'</div><div>'+b+'</div></div>':a+b))); },
    gpu:t=>{ const clean=t.groups.map(g=>group(g,measures())).join(''), a=clean&&card(title(t.title)+clean), b=measures()?card(bench()):'';
      return view(t,a&&b?'<div class="fo-two fo-cards">'+a+b+'</div>':a+b); } };

  const num=v=>typeof v==='number'&&isFinite(v)?Math.round(v*10)/10:null, PHASE={before:'Before',after:'After'};
  function run(phase,r){
    const s=num(r.smoothness), ft=num(r.frameTimeMs), one=(v,l)=>'<div><div class="fo-v">'+(v==null?'–':v)+'</div><div class="fo-l">'+l+'</div></div>';
    return '<div class="fo-bcol '+phase+'"><div class="fo-bt">'+PHASE[phase]+'</div><div class="fo-nums">'+one(num(r.avgFps),'Avg FPS')+one(num(r.low1Fps),'1% Low FPS')+'</div>'+
      (ft==null?'':'<div class="fo-ft">Frame time: '+ft+' ms</div>')+
      (s==null?'':'<div class="fo-track" aria-hidden="true"><i style="width:'+Math.max(0,Math.min(100,s))+'%"></i></div><div class="fo-l">Frame-time smoothness '+s+'%</div>')+'</div>';
  }
  function diff(a,b){
    const one=(k,l)=>{ const x=num(a[k]), y=num(b[k]); if(x==null||y==null) return ''; const d=Math.round((y-x)*10)/10; return '<div class="fo-v'+(d>0?' better':d<0?' worse':'')+'">'+(d>0?'+':'')+d+'</div><div class="fo-l">'+l+'</div>'; };
    return '<div class="fo-diff'+(num(b.avgFps)<num(a.avgFps)?' down':'')+'"><div class="fo-bt">Difference</div>'+one('avgFps','Avg FPS')+one('low1Fps','1% Low FPS')+'</div>';
  }
  function bench(){
    const b=ST&&ST.bench||{}, a=b.before&&b.before.ok!==false?b.before:null, z=b.after&&b.after.ok!==false?b.after:null, off=!ST||!!UI.busy, r=UI.run, none=t=>'<div class="fo-bcol empty">'+t+'</div>', pc=r?num(r.percent):null;
    return '<div class="fo-bh">'+title('Guided Before/After PresentMon Benchmark')+'<div class="fo-bbtn">'+btn('fo-before',a?'Re-run Before':'Run Before Benchmark','',off)+btn('fo-after','Run After Benchmark','primary',off||!a)+(a||z?btn('fo-reset','Reset','',off):'')+'</div></div>'+
      lead('Run Before, apply changes, then run After.')+
      '<div class="fo-heads"><b>Heads up:</b> Live servers vary (players, weather, time, location). Stand in the same spot both times for a solid ballpark, not a lab-exact score.</div>'+
      '<div class="fo-prog" id="fo-prog"'+(r?'':' hidden')+'><div class="fo-desc" id="fo-prog-text">'+(r?'Running '+PHASE[r.phase]+' benchmark…'+(pc==null?'':' '+Math.round(pc)+'%'):'')+'</div>'+
        '<div class="fo-track'+(pc==null?' wait':'')+'" role="progressbar" aria-label="Benchmark" aria-valuemin="0" aria-valuemax="100"'+(pc==null?'':' aria-valuenow="'+Math.round(pc)+'"')+'><i'+(pc==null?'':' style="width:'+Math.max(0,Math.min(100,pc))+'%"')+'></i></div>'+
        '<div class="fo-desc" id="fo-prog-say">'+esc(r&&plain(r.message)||'')+'</div></div>'+
      '<div class="fo-bcols">'+(a?run('before',a):none('Before results appear here after you run the Before benchmark.'))+
        (z?run('after',z):none(a?'Apply your changes, then run the After benchmark to compare.':'After results appear here once both benchmarks have run.'))+(a&&z?diff(a,z):'')+'</div>';
  }
  const legend=()=>'<div class="fo-legend"><span>How to read a row:</span> '+chip('off','','<span class="fo-mut">Now</span> ON → OFF')+' '+chip('low','','<span class="fo-mut">Now</span> High → Low')+' '+chip('ok','','✓ Applied · Now: …')+' <span>Tick a box to include that action.</span></div>';

  /* ------------------------------------------------------------ reading */
  async function read(){
    const r=await ask('getState');
    ST=r&&r.ok&&r.items&&typeof r.items==='object'?r:null;
    return ST?'':r&&r.ok===false&&plain(r.error)||NOTHING;
  }
  /* kept: what must still be said, because nobody has seen it yet. A line that came up since the reading began stays */
  async function look(kept){
    UI.reading=true; if(kept) say(kept.tone,kept.text); else if(!ST) say('','Reading your PC…'); paint();
    const was=UI.say, bad=await read();
    UI.reading=false; if(bad) aside('warn',kept?kept.text+' '+UNREAD:bad); else if(!kept&&!UI.busy&&UI.say===was) firstLine();
    paint(); foresee();
  }
  /* a moment after the last tick: what would change, what would be skipped, what can't be undone. Writes nothing */
  function foresee(){
    clearTimeout(T.pv); T.pv=0; const my=++T.seq, ids=ticked(ROWS);
    if(!ids.length||UI.busy){ if(!ids.length) UI.pv=null; return; }
    T.pv=setTimeout(async()=>{
      T.pv=0; const r=await queue(()=>my===T.seq&&window.modmakerFpsBridge.preview(ids)); if(my!==T.seq||!ST) return;      /* older ticks: not asked at all */
      UI.pv=r; (r.ok&&Array.isArray(r.changes)?r.changes:[]).forEach(c=>{ const s=c&&item(c.id); if(s&&!s.applied) ['now','next'].forEach(k=>{ if(c[k]!=null) s[k]=c[k]; }); });
      paint();
    },200);
  }

  /* ------------------------------------------------------------ ticks */
  function flip(id){
    if(calm()) return;
    UI.flip[id]=true; clearTimeout(T.flip[id]);
    T.flip[id]=setTimeout(()=>{ delete UI.flip[id]; paint(); },900);
  }
  function set(id,on){ if(!can(id)||UI.sel.has(id)===on) return; UI.sel[on?'add':'delete'](id); delete UI.skip[id]; flip(id); }
  function tick(id){
    if(!can(id)||writes()) return; set(id,!UI.sel.has(id));
    if(UI.busy) return paint();                                                /* the line belongs to the benchmark */
    UI.touched=true; paint(); foresee();
  }
  function auto(){
    ROWS.forEach(r=>{ if(can(r.id)) set(r.id,r.rec); else if(!r.rec) UI.sel.delete(r.id); });
    const n=ticked(ROWS).length;
    if(n) say('','Auto Recommended ticked '+count(n,'change')+'. Untick anything you don\'t want touched, then press Apply Selected.',true);
    else say('','Nothing left to tick: everything Auto Recommended would pick is done already.');
    paint(); foresee();
  }
  function clear(){
    ticked(ROWS).forEach(id=>set(id,false)); UI.sel.clear();
    say('','Selection cleared. '+(applied(ROWS).length?'What is applied stays as it is.':'Nothing on your PC was changed.')); paint(); foresee(); focus('fo-auto');
  }

  /* ------------------------------------------------------------ changes */
  const press=kind=>{ const P=window.MMPress; if(P){ P.begin('fps',kind); P.sent(); } };      /* 1.8.9: a press of Build / Export, the app ends it */
  /* one change: the line says what is going on, then the PC is read again and drawn as it is */
  async function change(busy,text,name,...args){
    clearTimeout(T.pv); T.pv=0; T.seq++;
    UI.busy=busy; UI.skip={}; say('',text); paint();
    window.modmakerFpsBridge.onProgress=e=>{ const t=plain(e.message);
      if(UI.run) Object.assign(UI.run,{percent:e.percent,message:t}); else if(t) UI.say.text=text+' '+t.replace(/[.…]+$/,'')+'…';
      paint(); };
    const r=await ask(name,...args); window.modmakerFpsBridge.onProgress=null;
    const unread=!!await read();
    UI.busy=''; UI.pv=null; remember(r.skipped);
    return Object.assign({ok:false},r,{unread});
  }
  function end(r,tone,text){ if(root.hidden) UI.kept={tone,text}; if(r.unread) say('warn',text+' '+UNREAD); else say(tone,text); paint(); foresee(); }
  function remember(skipped){ (Array.isArray(skipped)?skipped:[]).forEach(x=>{ if(x&&rowOf(x.id)) UI.skip[x.id]=plain(x.reason).replace(/\.$/,'')||true; }); }

  async function apply(){
    const ids=ticked(ROWS), never=Object.fromEntries(ids.map(id=>[id,lost(id)]));      /* asked before: afterwards the row is another one */
    press();
    const r=await change('apply','Backing up current values, then applying '+count(ids.length,'change')+'…','apply',ids);
    if(!r.ok) return end(r,'warn',why(r));
    const got=(r.applied||[]).filter(rowOf), skip=named(r.skipped,'reason'), taken=Object.fromEntries(got.map(id=>[id,never[id]])), no=got.map(id=>never[id]).filter(Boolean);
    end(r,got.length?'ok':'warn',[got.length?'Applied '+count(got.length,'change')+'.':'Nothing was changed.',
      got.length&&r.backupId&&ST&&ST.hasBackup?'A backup of your original settings was saved first. '+undo(taken):no.length?'Can\'t be undone: '+list(no)+'.':'',
      skip.length?'Skipped: '+list(skip)+'.':''].filter(Boolean).join(' '));
  }
  async function restore(){
    const r=await change('restore','Restoring your original settings from the backup…','restoreAll');
    if(!r.ok) return end(r,'warn',why(r));
    const all=(Array.isArray(r.notRestored)?r.notRestored:[]).filter(Boolean), not=named(all,'reason'), left=not.length?'Not put back: '+list(not)+'.':'';
    const other=(Array.isArray(r.restoredOther)?r.restoredOther:[]).map(plain).filter(Boolean), some=other.length||(r.restored||[]).length;
    /* what a second press can still finish is still applied, or, without a row, still in the backup. A damaged backup it can't */
    const hurt=x=>/damaged/i.test(plain(x.reason)), again=all.some(x=>!hurt(x)&&(rowOf(x.id)?done(x.id)&&item(x.id).undo!==false:!!ST&&ST.hasBackup));
    if(again||all.some(hurt)) return end(r,'warn',['Partly restored.',left,again?'Press Restore Backup / Undo again to finish.':'Set that back by hand.'].join(' '));
    if(left&&!some) return end(r,'','Nothing to put back: '+list(not)+'.');
    end(r,'ok',['Restored.',left||'Every setting is back to how it was before Apply.',other.length?'Also put back: '+list(other)+'.':'',ticked(ROWS).length?'Your ticks are kept so you can adjust and re-apply.':''].filter(Boolean).join(' '));
  }

  /* ------------------------------------------------------------ the benchmark */
  async function measure(phase){
    const from=(document.activeElement||{}).id; UI.run={phase,percent:null,message:''};
    const r=await change('bench','Running the '+PHASE[phase]+' benchmark…','runBenchmark',phase);
    UI.run=null;
    if(!r.ok){ end(r,r.code==='cancelled'?'':'warn',why(r)); return refocus(from); }
    const games=running();                                       /* measuring needs the game, applying needs it closed */
    end(r,'ok',phase==='after'?'After benchmark done.':'Before benchmark done. '+(games.length?'Close '+list(games)+', apply your changes, start '+(games.length>1?'FiveM':'it')+' again, then run After.':'Apply your changes, then run After.'));
  }
  async function reset(){
    const r=await change('bench','Clearing the benchmark…','runBenchmark','reset');
    end(r,r.ok?'':'warn',r.ok?'Benchmark cleared.':why(r)); focus('fo-before');
  }

  /* ------------------------------------------------------------ hands */
  function focus(id){ const e=el(id); if(e) e.focus(); }
  /* only where the focus got lost with what had it: somebody who went on is not pulled back */
  function refocus(id){ const a=document.activeElement; if(!a||a===document.body||!a.getClientRects().length) focus(id); }
  function show(tab,at){ UI.tab=tab; paint(); if(at) focus('fo-t-'+tab); }
  const DO={'fo-auto':auto,'fo-apply':apply,'fo-restore':restore,'fo-clear':clear,'fo-again':async()=>{ await look(); refocus(ST?'fo-auto':'fo-again'); },
    'fo-before':()=>measure('before'),'fo-after':()=>measure('after'),'fo-reset':reset};
  function click(e){
    const b=e.target.closest('button'), r=e.target.closest('[data-row]');
    if(b&&b.dataset.tab) return show(b.dataset.tab);
    if(b&&DO[b.id]){ if(b.getAttribute('aria-disabled')!=='true') DO[b.id](); return; }
    if(r) tick(r.dataset.row);
  }
  function key(e){
    if(!e.target.closest('[role=tab]')) return;
    const S=shown(), i=S.findIndex(t=>t.id===tab()), n=S.length, to={ArrowRight:i+1,ArrowDown:i+1,ArrowLeft:i-1+n,ArrowUp:i-1+n,Home:0,End:n-1}[e.key];
    if(to===undefined) return; e.preventDefault(); show(S[to%n].id,true);
  }
  function shell(){
    root=document.createElement('div'); root.id='fps-tool'; root.hidden=true;
    root.addEventListener('click',click); root.addEventListener('keydown',key);
    const main=document.querySelector('.main'); if(main&&main.parentNode) main.parentNode.insertBefore(root,main.nextSibling); else document.body.appendChild(root);
  }
  window.MMFpsPage={ idle, hide(){ if(root) root.hidden=true; },
    async show(){                                               /* on every visit: the ticks and the sub-tab stay, the PC is read again */
      if(!root) shell(); root.hidden=false;
      if(UI.busy) return paint();                               /* a change is still on its way: its end reads and draws */
      const kept=UI.kept; UI.kept=null; if(!kept) UI.skip={};
      await look(kept); },
    late(r){                                                   /* a step ended after the page had given up on it */
      if(!root||UI.busy) return;
      const bad=r.ok===false?{tone:r.code==='cancelled'?'':'warn',text:why(r)}:null;
      if(root.hidden) UI.kept=bad; else return look(bad); } };
})();
