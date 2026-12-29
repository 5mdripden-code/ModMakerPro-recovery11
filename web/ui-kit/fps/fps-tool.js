/* The FPS tab (data-mod="fps"): its door. A plug-in in the same pattern as trees/trees-tool.js and sound/sound-tool.js: it watches
   body[data-mod]; on the FPS tab, when the app says the tool is on, it hides the main area and lets the page draw itself.
   index.html knows only this file and fps-tool.css. The page (fps-page.js) is loaded at the first visit.

   The app's side is the web channel object "fps" (modmaker/fps/qt_bridge.py): one door call(action, args), and the signal event for steps
   that take long. This file makes window.modmakerFpsBridge from it, the only thing the page talks to: one method for each question, each
   gives a Promise that always ends, {ok:false} when something broke, with silent:true when nobody answered at all.
   In the browser kit a made-up PC answers (fps-mock.js). Never in the app, and the homepage's demo has no FPS tab. */
'use strict';
(function(){
  const el=id=>document.getElementById(id), PV=window.MM_WEB_PREVIEW||{}, HIDDEN=PV.target==='public'||(PV.hidden||[]).includes('FPS');
  const LINE='Make FiveM and GTA V lighter on your PC. Nothing changes until you press Apply Selected.';
  let api=null, asking=null, ST=HIDDEN?{ok:true,enabled:false}:null, active=false, booting=null, paging=null, open=0;
  const TOOL=window.MMFpsTool={ state:()=>ST,
    idle:()=>active&&!open&&!!window.MMFpsPage&&window.MMFpsPage.idle(),      /* nothing is on its way (tests, pictures) */
    patience:{read:30000,write:300000} };                                     /* how long (ms) an answer may take. A step that reports starts anew */

  /* ------------------------------------------------------------ the app's side */
  function qtApi(o){
    return { call:(action,args)=>new Promise(res=>o.call(action,args,res)), onEvent:f=>{ if(o.event&&o.event.connect) o.event.connect(f); } };
  }
  function load(src){ return new Promise(res=>{ const s=document.createElement('script'); s.src=src; s.onload=()=>res(true); s.onerror=()=>res(false); document.head.appendChild(s); }); }
  function connect(){
    return asking=asking||(async()=>{
      for(let i=0;i<40&&!api;i++){
        const ch=window.MMChannel&&window.MMChannel.fps;
        if(ch) api=qtApi(ch);
        else if(window.mockBridge&&!(window.qt&&window.qt.webChannelTransport)){    /* browser kit only */
          if(!window.MMFpsMock) await load('fps/fps-mock.js');
          api=window.MMFpsMock||null;
        }
        if(api) api.onEvent(onEvent); else await new Promise(r=>setTimeout(r,250));
      }
      if(!api) asking=null;                                                         /* nobody there yet: the next question looks again */
      return api; })();
  }
  const jobs={}, early={};
  function onEvent(e){
    if(!e||!e.job) return; const j=jobs[e.job];
    if(e.state==='progress'){ if(j) j.step(e); }
    else if(j) j.end(e.result); else early[e.job]=e.result||null;                   /* it ended before its "pending" was read */
  }
  /* one question. The answer is always an object. A step that ends after the page gave up on it is handed over late: it may have changed something */
  function run(action,args){
    open++; const reads=/^(state|getState|preview)$/.test(action);
    return new Promise(res=>{
      let job='', late=0, over=false;
      const tidy=r=>{ r=r&&typeof r==='object'?r:{ok:false}; return r.ok===false&&!r.error&&r.message?Object.assign({},r,{error:r.message}):r; };
      const end=r=>{ delete jobs[job]; if(over){ const P=window.MMFpsPage; if(!reads&&P&&P.late) P.late(tidy(r)); return; }
        over=true; clearTimeout(late); open--; res(tidy(r)); };
      const quit=()=>{ over=true; open--; res({ok:false,silent:true}); };
      const patient=()=>{ if(over) return; clearTimeout(late); late=setTimeout(quit,TOOL.patience[reads?'read':'write']); };
      patient();
      Promise.resolve(connect()).then(a=>a?a.call(action,args||{}):{ok:false,silent:true}).then(r=>{
        if(!(r&&r.pending&&r.job)) return end(r);
        if(r.job in early){ const e=early[r.job]; delete early[r.job]; return end(e); }
        jobs[job=r.job]={end,step:e=>{ patient(); const f=window.modmakerFpsBridge.onProgress; if(f&&!over) f(e); }};
      }).catch(()=>end(null));
    });
  }
  window.modmakerFpsBridge={ onProgress:null,
    getState:()=>run('getState'), preview:ids=>run('preview',{ids}),
    apply:ids=>run('apply',{ids}), restoreAll:()=>run('restoreAll'), runBenchmark:phase=>run('runBenchmark',{phase}) };

  /* ------------------------------------------------------------ the tab */
  function boot(){
    /* no answer yet, or a failed one, is not kept: the next click on the tab asks again. "Off" is kept */
    return booting=booting||(async()=>{
      if(!ST){ const s=await connect()&&await run('state'); if(!(s&&s.ok)){ booting=null; return false; } ST={ok:true,enabled:!!s.enabled}; }
      if(!ST.enabled) return false;
      document.documentElement.classList.add('fps-live');
      const tab=el('modtab-fps'); if(tab) tab.hidden=false;                         /* the tab only shows when the app says the tool is on */
      return true; })();
  }
  const say=t=>{ const d=el('modtype-desc'); if(d) d.textContent=t; };
  async function sync(){
    if(document.body.dataset.mod!=='fps'){ if(active){ active=false; document.body.classList.remove('fps-on'); window.MMFpsPage.hide(); } return; }
    if(active) return say(LINE);
    open++;
    try{
      const up=await boot();
      if(up&&!window.MMFpsPage){ await (paging=paging||load('fps/fps-page.js')); paging=null; }
      if(active||document.body.dataset.mod!=='fps') return;
      if(!up||!window.MMFpsPage){ if(!(ST&&!ST.enabled)) say('The FPS tab isn\'t ready yet. Open it again in a moment.'); return; }
      active=true; document.body.classList.add('fps-on'); say(LINE);
      await window.MMFpsPage.show();                                                /* it reads again on every visit: something else may have changed it */
    } finally { open--; }
  }
  /* the tab is hidden until its tool says "on", and nobody can click a hidden tab: after a failed start it asks twice more by itself */
  async function first(left){ if(!await boot()&&!booting&&left) setTimeout(()=>first(left-1),8000); }
  function start(){
    new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['data-mod']});
    first(2); sync();
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start); else start();
})();
