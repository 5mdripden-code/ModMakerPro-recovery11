/* ModMaker Pro: startup loading screen logic (1.6.8). Plain JS, no dependencies, ~7 KB.
   Load it as a normal (non-defer) <script> right after the #sl markup so its clock starts at first paint.
   The CSP in index.html blocks inline scripts, so this must stay an external file.

   Public API: window.StartupLoader
     .progress({percent?, label})   bridge event onAppLoadProgress. percent 0..100 (never goes backwards). No percent yet = indeterminate bar.
     .ready()                       bridge event onAppReady (alias appReady). Fades out once the minimum display time has passed.
     .retry() / .continue()         the two buttons on the "Taking longer than usual" panel.
     .onRetry = fn                  set by app.js: ask the host to restart loading. Default: location.reload().
     .state()                       {phase, percent, label, shownMs, shown, target}
   DOM events on window: 'startuploader:out' (the fade starts) and 'startuploader:hidden' {detail:{reason:'ready'|'continue'}}, 'startuploader:stalled', 'startuploader:retry'.

   1.7.5 direction E: the orange ring closes with the SHOWN progress (0..1). 1.9.2: the emblem no longer fills, it turns (turn()).
   Shown progress = the host's percent when it sends one, else a slow creep toward 75 % from first paint; it never goes
   backwards and rolls on to 100 % on ready (inside the normal fade, no extra wait). The percent text is only set for a real
   host percent (1.9.2: the label and the percent are for screen readers, not on the screen).
   1.7.6 smooth: the shown progress is played by Web Animations on transform/opacity only (compositor thread), one segment at a
   time: creep, a step to a host percent, the roll to 100 % on ready. The main thread only starts a segment; it does no per-frame
   or per-tick drawing, so the app's start-up work (scripts, images, preview) can no longer freeze the wheel and the crest. */
(function(){
  'use strict';
  var root=document.getElementById('sl'); if(!root) return;
  root.classList.add('sl-js');                       // cancels the CSS-only failsafe
  var cfg=Object.assign({minMs:1200,timeoutMs:30000,fadeMs:700,reducedFadeMs:200,creepMs:5000,stepMs:350,fillMs:450},window.STARTUP_LOADER_CONFIG||{});
  var now=function(){ return typeof window.__slClock==='function'?window.__slClock():performance.now(); };
  var reduced=function(){ return document.documentElement.hasAttribute('data-sl-reduced')||(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches); };
  var $=function(s){ return root.querySelector(s); };
  var fill=$('.sl-fill'), status=$('.sl-status'), bar=$('.sl-bar'), pct=$('.sl-pct');
  var S={phase:'loading',percent:null,shown:0,label:status?status.textContent:'',shownAt:now(),loadingSince:now(),readyAt:null,outAt:null,reason:null};
  document.documentElement.classList.add('sl-lock');
  /* The page is written with the older Blood FX column. It stays out of sight from here until app.js knows what belongs there:
     sl-col-wait = the builder is still drawing (laid out, not visible); sl-col-none = it did not load (messages only).
     The rules live here, not in startup-loader.css, because that file is copied into index.html. */
  (function(){ try{ var col=function(c){ var b='html.'+c+' body:is(:not([data-mod]),[data-mod="bloodfx"]) #panel'; return b+'>:not(#panel-scroll),'+b+'>#panel-scroll#panel-scroll>:not(.msg):not(.upd)'; };
    var css=document.createElement('style'); css.id='sl-col'; css.textContent=col('sl-col-wait')+'{visibility:hidden!important}'+col('sl-col-none')+'{display:none!important}';
    document.head.appendChild(css); document.documentElement.classList.add('sl-col-wait'); }catch(e){} })();
  root.setAttribute('aria-busy','true');
  root.dataset.phase='loading'; root.dataset.mode='indeterminate';

  /* ---- the shown progress p (0..1) -> each moving layer (see startup-loader.css). Only transform + opacity. ---- */
  var rot=function(d){ return 'rotate('+d.toFixed(3)+'deg)'; }, ty=function(f){ return 'translateY('+(f*100).toFixed(3)+'%)'; };
  var on=function(p,a){ return Math.max(0,Math.min(1,(p-a)/0.004)); };   // 0 -> 1 just after p passes a
  var LAYERS=[
    ['.sl-ra',  function(p){ return {transform:rot(Math.min(p,.5)*360),opacity:on(p,0)}; }],        // right half of the ring: 0-180 deg
    ['.sl-rb',  function(p){ return {transform:rot(Math.max(0,p-.5)*360),opacity:on(p,.5)}; }],     // left half: 180-360 deg
    ['.sl-gra', function(p){ return {transform:rot(Math.min(p,.5)*360),opacity:on(p,0)}; }],        // their glow (soft edges)
    ['.sl-grb', function(p){ return {transform:rot(Math.max(0,p-.5)*360),opacity:on(p,.5)}; }],
    ['.sl-head',function(p){ return {transform:rot(p*360),opacity:on(p,0)}; }],                      // round head of the arc
    ['.sl-cap', function(p){ return {opacity:on(p,0)}; }]];                                          // round start of the arc
  var KNOTS=[0,0.004,0.5,0.504];                // where a layer's mapping bends: every segment has a keyframe there
  var EL=LAYERS.map(function(l){ return [$(l[0]),l[1]]; }).filter(function(x){ return x[0]; });
  var waapi=EL.length>0&&typeof EL[0][0].animate==='function'&&!window.__slManual;
  var seg=null, anims=[], turning=[];
  var easeOut=function(u){ return 1-Math.pow(1-u,3); };
  function creepCurve(k){ var d=1-Math.exp(-k); return function(u){ return (1-Math.exp(-k*u))/d; }; }
  function pAt(t){                                     // the shown progress at loader time t (the animations play the same curve)
    if(!seg) return S.shown;
    var u=seg.dur>0?Math.max(0,Math.min(1,(t-seg.t0)/seg.dur)):1;
    return seg.p0+(seg.p1-seg.p0)*seg.curve(u);
  }
  function pNow(){
    var a=anims[0];   // the real play position when the compositor started a segment late (busy main thread at its start)
    if(seg&&a&&a.currentTime!=null&&typeof window.__slClock!=='function'){ var u=Math.max(0,Math.min(1,a.currentTime/seg.dur)); return seg.p0+(seg.p1-seg.p0)*seg.curve(u); }
    return pAt(now());
  }
  function paintStatic(p){ EL.forEach(function(x){ var v=x[1](p); for(var k in v) x[0].style[k]=String(v[k]); }); }   // no Web Animations (old engines, tests)
  function run(p0,p1,dur,curve,kind,n){                // play p0 -> p1 over dur ms on the compositor
    seg={p0:p0,p1:p1,t0:now(),dur:dur,curve:curve,kind:kind};
    if(!waapi){ paintStatic(p0); return; }             // then stepped by tick()
    var offs=[]; for(var i=0;i<=n;i++) offs.push(i/n);
    KNOTS.forEach(function(k){ if(k>p0&&k<p1){ var lo=0,hi=1; for(var j=0;j<30;j++){ var m=(lo+hi)/2; if(p0+(p1-p0)*curve(m)<k) lo=m; else hi=m; } offs.push(hi); } });
    offs.sort(function(a,b){ return a-b; });
    var old=anims; anims=[];
    EL.forEach(function(x){
      var kf=[], last=-1, same=true, first=JSON.stringify(x[1](p0));
      offs.forEach(function(u){ if(u-last<1e-6) return; last=u; var f=x[1](p0+(p1-p0)*curve(u)); if(same&&JSON.stringify(f)!==first) same=false; f.offset=u; kf.push(f); });
      // a layer that does not change in this segment (e.g. the cap once the arc has begun) is set once, not animated: Chrome keeps a
      // "no visible change" animation on the main thread (measured: compositeFailed = no effect)
      if(same){ var v=x[1](p0); for(var k in v) x[0].style[k]=String(v[k]); return; }
      try{ anims.push(x[0].animate(kf,{duration:dur,fill:'forwards',easing:'linear'})); }catch(e){}
    });
    old.forEach(function(a){ try{ a.cancel(); }catch(e){} });   // after the new ones exist: no frame without an animation
  }
  function creepFrom(p){                               // toward 75 %: p(s) = .75 - (.75 - p)·e^(-s/creepMs), 6 time constants long
    if(p>=0.749) return; var k=6;
    run(p,0.75-(0.75-p)*Math.exp(-k),k*cfg.creepMs,creepCurve(k),'creep',40);
  }
  function show(v){                                    // a host percent or ready: roll on to v (monotonic)
    v=Math.min(1,v); var cur=pNow(); S.shown=Math.max(S.shown,cur);
    if(seg&&seg.kind==='to'&&seg.p1>=v) return;
    if(v<=cur+0.002) return;
    run(cur,v,v>=1?cfg.fillMs:cfg.stepMs,easeOut,'to',12);
  }

  function setLabel(t){
    if(t==null) return; t=String(t).slice(0,80); S.label=t;
    if(!status) return;
    if(status.textContent!==t) status.textContent=t;
    var def=/^Loading[….]*$/i.test(t.trim());
    status.classList.toggle('sl-default', def);
  }
  function setPercent(p){
    p=Math.max(0,Math.min(100,Number(p)));
    if(!isFinite(p)) return;
    S.percent=S.percent==null?p:Math.max(S.percent,p);            // never goes backwards
    root.dataset.mode='determinate'; if(fill) fill.style.width=S.percent+'%';
    if(bar){ bar.setAttribute('aria-valuenow',String(Math.round(S.percent))); }
    if(pct) pct.textContent=Math.round(S.percent)+'%';
    show(S.percent/100);
  }
  function progress(e){
    if(S.phase==='out'||S.phase==='gone') return;
    if(e==null) return; if(typeof e==='string'){ try{ e=JSON.parse(e); }catch(x){ e={label:e}; } }
    if(e.percent!=null) setPercent(e.percent);
    if(e.label) setLabel(e.label);
  }
  function ready(){
    if(S.phase==='out'||S.phase==='gone'||S.readyAt!=null) return;
    S.readyAt=now();
    if(S.percent!=null) setPercent(100);
    show(1);
    tick();
  }
  function fadeOut(reason){
    if(S.phase==='out'||S.phase==='gone') return;
    S.phase='out'; S.reason=reason; S.outAt=now(); root.dataset.phase='out';
    root.classList.add('is-out'); root.setAttribute('aria-busy','false');
    document.documentElement.classList.remove('sl-lock');
    try{ window.dispatchEvent(new CustomEvent('startuploader:out',{detail:{reason:reason}})); }catch(x){}
  }
  function finish(){
    S.phase='gone'; root.hidden=true; stopTimer();
    anims.concat(turning).forEach(function(a){ try{ a.cancel(); }catch(e){} }); anims=[]; turning=[];
    if(root.parentNode) root.parentNode.removeChild(root);         // free the emblem's sheets
    try{ window.dispatchEvent(new CustomEvent('startuploader:hidden',{detail:{reason:S.reason}})); }catch(x){}
  }
  function stall(){
    S.phase='stalled'; root.dataset.phase='stalled';
    var c=$('.sl-cont'); if(c) try{ c.focus({preventScroll:true}); }catch(x){}
    try{ window.dispatchEvent(new CustomEvent('startuploader:stalled')); }catch(x){}
  }
  function retry(){
    if(S.phase!=='stalled') return;
    S.phase='loading'; root.dataset.phase='loading'; S.loadingSince=now();
    S.percent=null; root.dataset.mode='indeterminate'; if(fill) fill.style.width=''; if(pct) pct.textContent=''; setLabel('Retrying…');
    try{ window.dispatchEvent(new CustomEvent('startuploader:retry')); }catch(x){}
    var f=API.onRetry; if(typeof f==='function'){ try{ f(); }catch(x){} } else location.reload();
  }
  function cont(){ if(S.phase==='loading'||S.phase==='stalled') fadeOut('continue'); }
  function tick(){
    var t=now();
    if(S.phase==='loading'||S.phase==='stalled'){
      if(S.readyAt!=null && t-S.shownAt>=cfg.minMs) fadeOut('ready');
      else if(S.phase==='loading' && S.readyAt==null && t-S.loadingSince>=cfg.timeoutMs) stall();
    }
    S.shown=Math.max(S.shown,pAt(t)); if(!waapi) paintStatic(S.shown);
    // a step to a host percent is done: creep on from there (the creep never takes the crest backwards)
    if(seg&&seg.kind==='to'&&seg.p1<1&&S.readyAt==null&&t-seg.t0>=seg.dur&&(S.phase==='loading'||S.phase==='stalled')) creepFrom(seg.p1);
    if(S.phase==='out' && t-S.outAt>=(reduced()?cfg.reducedFadeMs:cfg.fadeMs)+30) finish();
  }

  /* ---- 1.9.2: the chrome emblem turns once every 4 s, light sweeps over it every 2.4 s ----
     The 60 approved pictures of the turn lie on two sheets, the even and the odd ones (6 by 5 each). Two windows show one picture
     each and take turns: while one fades out, the other fades in, both stretched to the angle in between (w: how wide the emblem
     is there). So 60 pictures move at the screen's own rate. Again only transform and opacity: it runs while the app loads.
     The sheets are read off the main thread; until then, without them, and with reduced motion the front picture stays. */
  function turn(){
    if(reduced()) return;
    var front=$('.sl-front'), here=$('.sl-turn'), hold=$('.sl-hold'), lit=$('.sl-lit'); if(!waapi||!front||!here||!hold||!lit) return;
    var TURN=4000, SWEEP=2400, N=60, base=String(front.getAttribute('src')).replace(/emblem-front\.webp.*$/,''), pics=[];
    var w=function(u){ u*=2*Math.PI/N; return Math.abs(Math.cos(u))+.1*Math.abs(Math.sin(u)); };
    var stretch=function(n,u){ return 'scaleX('+Math.max(.75,Math.min(1.33,w(u)/w(n))).toFixed(4)+')'; };
    var cell=function(n){ var k=(n%N)>>1; return 'translate('+(-(k%6)*100/6).toFixed(4)+'%,'+(-Math.floor(k/6)*20)+'%)'; };
    [here,hold].forEach(function(to){ ['even','odd'].forEach(function(name,odd){
      var im=new Image(); im.className='sl-sheet'; im.alt=''; im.decoding='async'; im.src=base+'emblem-'+name+'.webp'; pics.push({to:to,im:im,odd:odd});
    }); });
    Promise.all(pics.map(function(p){ return p.im.decode(); })).then(function(){
      if(S.phase==='out'||S.phase==='gone') return;
      var play=function(el,kf,ms){ turning.push(el.animate(kf,{duration:ms,iterations:Infinity,easing:'linear'})); };
      pics.forEach(function(p){
        var box=document.createElement('div'), fade=[], jump=[]; box.className='sl-pic';
        for(var n=p.odd;n<=N;n+=2){                    // picture n is seen from n-1 to n+1, alone at n
          jump.push({offset:Math.max(0,n-1)/N,transform:cell(n),easing:'steps(1,end)'});
          for(var u=n-1;u<=n+1;u+=.5) if(u>=0&&u<=N) fade.push({offset:u/N,opacity:1-Math.abs(u-n),transform:stretch(n,u)});
        }
        jump.push({offset:1,transform:jump[jump.length-1].transform,easing:'steps(1,end)'});
        box.appendChild(p.im); p.to.appendChild(box); play(box,fade,TURN); play(p.im,jump,TURN);
      });
      [[lit,1],[hold,-1]].forEach(function(l){
        play(l[0],[[0,-95],[.42,-95],[.84,95],[1,95]].map(function(k){ return {offset:k[0],transform:'translate('+l[1]*k[1]+'%,0%)'}; }),SWEEP);
      });
      root.classList.add('sl-spin');
    }).catch(function(){});
  }
  creepFrom(0);                                        // starts with the first frame, then plays on the compositor
  turn();

  var timer=null;
  function stopTimer(){ if(timer){ clearInterval(timer); timer=null; } }
  if(!window.__slManual) timer=setInterval(tick,100);
  var rb=$('.sl-retry'), cb=$('.sl-cont');
  if(rb) rb.addEventListener('click',retry);
  if(cb) cb.addEventListener('click',cont);
  var API={progress:progress,ready:ready,retry:retry,continue:cont,onRetry:null,_tick:tick,
    state:function(){ return {phase:S.phase,percent:S.percent,shown:+Math.max(S.shown,pNow()).toFixed(4),target:seg?+seg.p1.toFixed(4):0,label:S.label,shownMs:Math.round(now()-S.shownAt),outAt:S.outAt}; }};
  window.StartupLoader=API;
  // events that arrived before this file ran (e.g. queued by a host script) are replayed
  var q=window.__slQueue; if(q&&q.length){ q.forEach(function(e){ e[0]==='ready'?ready():progress(e[1]); }); q.length=0; }
})();
