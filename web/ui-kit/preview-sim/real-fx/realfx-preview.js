/* ModMaker preview sim: REAL-FX CONTROLLER (page side). Gets the host's effects export over the bridge and hands the sim
   real rules instead of the JS mirror, with the textures and frame grids the export names. No network: the JSON must
   arrive as an object (the page CSP is connect-src 'none'); textures as file:/data:/blob: URLs (img-src allows them).
   Bridge (proposal, effects-export-spec.md sec. 5):  caps.previewEffects === true
     getPreviewEffects({requestId, reason, have, text, near}) -> {ok, cacheKey, source:'pack'|'fast', json:<object>, textures:{name:url|{url}}, status, requestId?, code?, message?}
     onPreviewAssets({effects:'ready'|'failed'|'stale'|'renewed'})
   OPTIONAL ADD-ON (ModMaker Pro desktop only). ModMaker's own param-driven sim stays the first-class mode (web build: this folder
   is not shipped, every hook is a no-op without it). Falls back to today's drawing (rules() returns null) when: the cap is off / no getter, the data is missing, failed or
   invalid, or the parity check said 'stale' and the pack data has not arrived yet. 1.9.2: new data is swapped in at once: a changed number
   at the same moment of the loop, a picked thing (look, texture, shape, motion, effect on or off) from 0 (moveReady -> preview-sim.js newMotion).
   THE LAST CLICK WINS: every result carries the settings it was made for; one for older settings is never swapped in. SEEN: the finished
   effects of this window are kept (seen, SEEN_MAX / SEEN_BYTES), so going back to one is immediate; the host is still asked and answers
   {same:true, cacheKey} for one the page has (request.have), and 'renewed' (its files changed: setup ran again) forgets them all.
   DEBOUNCE (effects-1.1): the host's fast path takes ~9 s and a pack export ~3 s (0.2 s cached) on Jay's PC. While params change
   (slider drag) the sim keeps drawing the CURRENT real rules (never blank) and the note adds ' · updating'; the export is asked for
   once input has been idle debounceMs (100), or at once on flush() (Build). A param change drops any in-flight answer (stale).
   LIVE PATCH (smoke v16, whileUpdating:'patch', the default): during that ~9 s the held real rules get the JS mirror's own delta for the change
   (MMSimRules.resolve(old P) -> resolve(new P), per rule and KFP), so a slider moves the real look at once; the exact export swaps in when it lands.
   Options (defaults from window.MMRealFxOptions, then these): exit:false (exit wound effect, unconfirmed), lod:null ('near'|'mid'|'far'
   or metres; null = the sim's own camera LOD), decals:false (flagged placeholder decals), debounceMs:100, whileUpdating:'hold'|'own'.
   MMRealFx.create({bridge, caps, stage, play, groupOf, signRule, note:true, swap:'now' (the very first data too), textureTimeoutMs, onChange, exit, lod, decals, debounceMs, whileUpdating})
     FIRST DATA (1.8.5): first() = 'loading' while nothing real has been shown yet, 'ready' once the first data waits to be swapped in, then '' for
     good (shown, failed, or FIRST_WAIT_MS without an answer). preview-sim.js keeps its stand-in blood out until then and restarts the loop at 0.
     -> {ready, first(), rules(P, {hit, playing, t}), onPreviewAssets(ev), reload(reason), flush(), input(), setOptions(o), options(), status(), version(), destroy()} */
'use strict';
(function(){
const M=()=>window.MMRealFxModel;
const NOTE_REAL='Real game effects', NOTE_SIMPLE='Simplified preview', NOTE_OWN='ModMaker preview', NOTE_OWN2='ModMaker preview (app sim draws model 2)', NOTE_EXIT=' · exit unconfirmed', NOTE_UPD=' · updating';
const DEFAULTS={exit:false,lod:null,decals:false,debounceMs:100,nearMs:1500,whileUpdating:'patch'}; // smoke-v16:S7;: 'patch' (live delta), 'hold' (v15), 'own'
const OPT_KEYS=Object.keys(DEFAULTS);
const SEEN_MAX=30, SEEN_BYTES=12e6; // finished effects kept, and their size as text (one of a full design is about 0.6 MB)
const FIRST_WAIT_MS=15000; // a normal first export takes about 9 s; a host that never answers must not hold the page's own rules back for good
function loadImg(src,ms){ return new Promise(ok=>{ const im=new Image(); let done=false; const fin=v=>{ if(!done){ done=true; ok(v); } };
  im.onload=()=>fin(im.naturalWidth>0?im:null); im.onerror=()=>fin(null); setTimeout(()=>fin(null),ms||8000); im.src=src; }); }
function noteEl(stage){ if(!stage||typeof document==='undefined') return null; let el=stage.querySelector('.mm-rfx-note'); if(el) return el;
  el=document.createElement('div'); el.className='mm-rfx-note'; el.setAttribute('role','status'); el.setAttribute('aria-live','polite');
  el.style.cssText='position:absolute;right:1.6%;top:10%;z-index:4;pointer-events:none;display:flex;align-items:center;gap:5px;font:500 11px/1.3 system-ui,"Segoe UI",sans-serif;'+
    'color:#e8ecf2;background:rgba(14,16,22,.82);border:1px solid rgba(255,255,255,.16);border-radius:4px;padding:2px 7px;letter-spacing:.01em;white-space:nowrap';
  el.innerHTML='<span class="mm-rfx-dot" aria-hidden="true" style="width:6px;height:6px;border-radius:50%;display:inline-block"></span><span class="mm-rfx-txt"></span>';
  if(getComputedStyle(stage).position==='static') stage.style.position='relative'; stage.appendChild(el); return el; }
function normLod(v){ if(v==null||v==='') return null; const s=String(v).toLowerCase(); if(/^(near|mid|far)$/.test(s)) return s; const n=+v; return isFinite(n)&&n>0?n:null; }
function pickOpts(base,o){ const r=Object.assign({},base); if(o) for(const k of OPT_KEYS) if(o[k]!==undefined) r[k]=o[k];
  r.exit=r.exit===true; r.decals=r.decals===true; r.lod=normLod(r.lod); r.debounceMs=Math.max(0,+r.debounceMs||0); r.nearMs=Math.max(0,+r.nearMs||0); r.whileUpdating=r.whileUpdating==='own'?'own':(r.whileUpdating==='hold'?'hold':'patch'); return r; } /* smoke-v16:S8; */
function create(o){ o=o||{}; const bridge=o.bridge||{}, caps=o.caps||bridge.caps||{};
  const cap=caps.previewEffects===true&&typeof bridge.getPreviewEffects==='function';
  let opt=pickOpts(pickOpts(DEFAULTS,typeof window!=='undefined'&&window.MMRealFxOptions||null),o);
  let active=null, pending=null, waitPack=false, reqId=0, lastP=null, updating=false, destroyed=false, timer=null, inFlight=0, last=null, firstOpen=cap, asking=0, news=0, snap=null, seen=new Map(); // seen: settings (as text) -> finished effect, newest last
  const born=Date.now();
  const st={state:cap?'loading':'off',code:cap?null:'effects_cap_off',message:null,source:null,cacheKey:null,textureMissing:[],loads:0,swaps:0,requests:0,dropped:0,skipped:0,rebuilds:0,lastReason:null,log:[]};
  const el=o.note===false||!cap?null:noteEl(o.stage); // cap off: no note at all (our sim by design)
  const optKey=()=>JSON.stringify([opt.exit,opt.lod,opt.decals]);
  const exitOn=()=>!!(active&&active.res.realFx.exit&&active.res.realFx.exit.on);
  const busy=()=>!!(updating||pending||timer||inFlight);
  // Note: ModMaker's own sim is a first-class mode (web build, desktop without the cap) and gets no "simplified" label.
  // 'Real game effects' = real rules playing (+ ' · exit unconfirmed' with the exit effect on, + ' · updating' while newer data is on its way);
  // 'Simplified preview' ONLY when the desktop real-fx path failed; 'ModMaker preview' while the parity check waits for the pack
  // or (whileUpdating:'own') while a change is on its way; nothing while the first data loads.
  function showOwn(){ return !!active&&(opt.whileUpdating==='own'?updating||!!timer:opt.whileUpdating==='patch'&&otherLook()); }
  let own2=false; // smoke-v16:S11; the model-2 Firework / Lightning preview is drawn by the app's own sim, never the pack
  function ownDraw(f){ f=!!f; if(f!==own2){ own2=f; paint(); } return own2; }
  function noteText(){ if(own2&&cap) return NOTE_OWN2; if(active&&!showOwn()) return NOTE_REAL+(exitOn()?NOTE_EXIT:'')+(busy()?NOTE_UPD:''); if(!cap) return ''; if(active) return NOTE_OWN+(busy()?NOTE_UPD:'');
    if(st.state==='fallback') return waitPack?NOTE_OWN:NOTE_SIMPLE; return ''; }
  function paint(){ if(!el) return; const t=noteText(), real=!!active&&!showOwn()&&!own2; el.querySelector('.mm-rfx-txt').textContent=t; el.style.display=t?'flex':'none';
    el.querySelector('.mm-rfx-dot').style.background=real?'#5ad19a':'#9aa3b2'; el.dataset.state=real?'real':(own2?'own-model2':(t===NOTE_SIMPLE?'simplified':(t?'own':'none'))); el.dataset.updating=busy()?'1':'0';
    el.title=real?('Effects from your pack ('+(active.source||'?')+')'+(st.textureMissing.length?'; '+st.textureMissing.length+' texture(s) simplified':'')+(exitOn()?'; exit wound effect shown (the game plays it only sometimes; unconfirmed)':'')):(own2?'Model 2 Firework / Lightning: drawn by the app\'s own sim, not from the pack':(t===NOTE_SIMPLE?('Real game effects unavailable: '+(st.message||st.code||'unknown')):'')); }
  function changed(){ paint(); if(o.onChange) try{ o.onChange(status()); }catch(e){} }
  function first(){ if(!firstOpen) return ''; if(active) firstOpen=false; else if(pending) return 'ready'; else if(Date.now()-born>FIRST_WAIT_MS) firstOpen=false;
    return firstOpen?'loading':''; }
  function clearTimer(){ if(timer){ clearTimeout(timer); timer=null; } }
  function fallback(code,msg){ if(code!=='effects_stale') waitPack=false; st.code=code; st.message=msg||null; pending=null; updating=false; firstOpen=false;
    // A failed rebuild must not blank the hit. The tracer is drawn from the page
    // settings, so clearing the rules left only the tracer. Keep the last good picture.
    if(active){ try{ console.warn('[ModMaker preview] '+code+(msg?': '+msg:'')); }catch(e){} st.state='real'; }
    else { active=null; st.state=cap?'fallback':'off'; }
    changed(); }
  function build(data){ // data: {json, tex, source, cacheKey} -> pending (throws on bad data)
    const res=M().toRules(data.json,{textures:data.tex,play:o.play,cacheKey:data.cacheKey,source:data.source,groupOf:o.groupOf,signRule:o.signRule,exit:opt.exit,lod:opt.lod==null?undefined:opt.lod,decals:opt.decals});
    return {res,source:data.source||null,cacheKey:data.cacheKey||null,optKey:optKey(),at:Date.now(),size:data.size||0,P:data.P!=null?data.P:null}; } // smoke-v16:S9;: P = the params (JSON) this export was asked for
  function stage(p){ pending=p; p.moved=!!active&&!(p.cacheKey&&p.cacheKey===active.cacheKey)&&(p.P===manyP||picked(active.P,p.P)); st.state=active?'real':'loading'; updating=false;
    if(!active&&o.swap==='now'){ active=pending; pending=null; st.swaps++; st.state='real'; }
    st.source=(active||pending).source; st.cacheKey=(active||pending).cacheKey; }
  async function reload(reason){ if(!cap||destroyed) return status(); clearTimer(); const my=++reqId, myP=lastP, have=waitPack?[]:known(); /* smoke-v16:S10; */ asking=my; news=0; st.loads++; st.requests++; st.lastReason=reason||'load'; inFlight++; paint();
    let r; try{ r=await bridge.getPreviewEffects({requestId:my,reason:st.lastReason,have,text:true}); }catch(e){ r={ok:false,code:'effects_export_failed',message:String(e&&e.message||e)}; }
    finally{ inFlight=Math.max(0,inFlight-1); }
    if(my!==reqId||destroyed||(r&&r.requestId!=null&&r.requestId!==my)){ st.dropped++; paint(); return status(); } // a newer request won / params changed since: stale answer dropped
    if(!r||r.ok===false){ fallback(r&&r.code||'effects_missing',r&&(r.message||r.status)); return status(); }
    // An older picture handed back while the new export is still running, or after a failed export.
    // Do not stamp the new params onto it: the live patch must keep running.
    if(r.stale){ updating=!!r.updating; if(!updating) firstOpen=false; /* no newer export is running: nothing to wait for */ changed(); return updating&&news===my?reload('ready'):status(); } // the finished one came while this answer was on its way
    if(r.same){ const got=known(r.cacheKey), cur=pending||active; if(!got){ seen.clear(); if(active) active.old=true; return reload('again'); } // the page no longer has it: the whole answer
      if(cur&&cur.cacheKey===got.cacheKey&&cur.optKey===got.optKey) return current(cur,myP); st.code=st.message=null; stage(keep(Object.assign({},got,{at:Date.now(),P:myP,moved:false}))); changed(); return status(); }
    if(waitPack&&r.source!=='pack'){ fallback('effects_stale','waiting for the pack data'); st.state='fallback'; return status(); } // stale: only the pack data is accepted
    let j=r.json, size=6e5; if(typeof j==='string'){ size=j.length; const s=j.trim(); if(s[0]==='{'){ try{ j=JSON.parse(s); }catch(e){ fallback('effects_pack_invalid','json does not parse'); return status(); } }
      else { fallback('effects_json_path','json came as a path; the page cannot read files (send the object)'); return status(); } }
    const v=M().validate(j); if(!v.ok){ fallback(v.code,v.message); return status(); }
    const ck=r.cacheKey||j.cacheKey||null, cur=pending||active;
    if(ck&&cur&&cur.cacheKey===ck&&cur.source===(r.source||null)&&cur.optKey===optKey()&&!waitPack){ if(r.source==='pack') waitPack=false; return current(cur,myP); } // same data: nothing to swap
    const tex=Object.assign({},r.textures||{});
    const names=[...new Set(j.sim.map(s=>s.render&&s.render.texture).filter(Boolean))], miss=[], pics={};
    await Promise.all(names.map(async n=>{ const u=tex[n]&&(typeof tex[n]==='string'?tex[n]:tex[n].url); if(!u){ miss.push(n); delete tex[n]; return; }
      const im=await loadImg(u,o.textureTimeoutMs); if(!im){ miss.push(n); delete tex[n]; } else pics[n]=im; })); // preload: nothing activates before its textures decode
    if(my!==reqId||destroyed){ st.dropped++; paint(); return status(); }
    const data={json:j,tex,source:r.source||null,cacheKey:ck,P:myP,size}; let p; /* smoke-v16:S10c; */
    try{ p=build(data); p.res.rules.forEach(x=>{ const t=x.texture; if(t&&t.src&&pics[t.name]) t.img=pics[t.name]; }); /* drawn in the frame of the swap (textures.js) */ }catch(e){ fallback(e.code||'effects_pack_invalid',e.message); return status(); }
    last=data; if(r.source==='pack') waitPack=false;
    st.textureMissing=p.res.realFx.textureMissing; st.code=miss.length?'effects_texture_missing':null; st.message=miss.length?'missing: '+miss.join(', '):null;
    stage(keep(p)); changed(); return status(); }
  // same data -> it is current for these settings (smoke-v16:S10b)
  function current(cur,P){ st.skipped++; if(P!=null){ cur.P=P; keep(cur); } updating=false; changed(); return status(); }
  function keep(p){ if(p.P==null||p.optKey!==optKey()) return p; seen.delete(p.P); seen.set(p.P,p); let n=0; for(const x of seen.values()) n+=x.size+x.P.length;
    for(const [k,x] of seen){ if(seen.size<=SEEN_MAX&&n<=SEEN_BYTES||x===p) break; n-=x.size+x.P.length; seen.delete(k); } return p; }
  function known(ck){ const all=[...seen.values(),pending,active&&!active.old?active:null].filter(x=>x&&x.cacheKey&&x.optKey===optKey()); return ck===undefined?[...new Set(all.map(x=>x.cacheKey))]:all.find(x=>x.cacheKey===ck)||null; }
  // The settings as text. A change drops a result that waits for older ones, asks the host again, and brings back what was seen before.
  function see(P){ const SP=window.MMSimSameParams; if(lastP!==null&&snap&&SP&&SP.same(P,snap)) return lastP;
    const k=JSON.stringify(P||{}), was=lastP; if(SP) snap=SP.snap(P||{}); if(k===was) return k; lastP=k; if(was===null) return k;
    if(many(was,k)) manyP=k; if(active&&(manyP===k||picked(was,k))&&(!moved(was,k)||another(was,k))) again=true; // the page can show the pick itself: from 0 now, and once more with the finished effect
    if(active&&pending&&pending.P!==k) pending=null;
    nearby(k); schedule(); const got=cap&&!waitPack&&seen.get(k);
    if(got&&got.optKey===optKey()){ if(active&&active.cacheKey===got.cacheKey){ active.P=k; updating=false; } else stage(Object.assign({},got,{at:Date.now(),P:k})); }
    paint(); return k; }
  // 1.9.2 NEARBY: the options on both sides of the one that was clicked last (same list, same kind of button) are the likely next clicks. Once it
  // has been quiet for NEAR_MS and the finished effect is up, the host is asked to make them ready ({near}): it keeps them and says nothing, and
  // a click stops it. Not while the preview is covered; the host itself knows when a pack is being built.
  let clicked=null, nearTimer=null;
  function onClick(e){ const b=e&&e.target&&e.target.closest&&e.target.closest('button,[role="option"],[role="radio"],[data-value]'); clicked=null; if(!b||!b.attributes) return; const at=[];
    for(const a of [...b.attributes].slice(0,16)){ if(!/^data-[\w-]+$/.test(a.name)||a.value===''||a.value.length>80) continue; let all=[], box=b.parentElement;
      for(let i=0;i<4&&box&&all.length<3;i++,box=box.parentElement) all=[...box.querySelectorAll('['+a.name+']')].filter(x=>!x.disabled&&x.getAttribute('aria-disabled')!=='true');
      const i=all.indexOf(b); if(i>=0) at.push({value:a.value,near:[all[i+1],all[i-1]].filter(Boolean).map(x=>x.getAttribute(a.name)).filter(v=>v&&v!==a.value)}); }
    clicked={at,when:Date.now(),P:lastP}; }
  // One pick may be written in steps (the shape, then "no own picture"): everything since the click counts, and only one key may have got a value.
  // A button of the texture library says "look" or "list/look", its setting holds {category,id,...}.
  function beside(b){ const c=clicked; if(!c||c.P===null||Date.now()-c.when>2000) return []; const A=parse(c.P), B=parse(b), set=Object.keys(B).filter(k=>B[k]!==''&&B[k]!==null&&JSON.stringify(A[k])!==JSON.stringify(B[k]));
    if(set.length!==1) return []; const key=set[0], v=B[key], many=!!v&&typeof v==='object'&&typeof v.id==='string', id=many?v.id:v; if(typeof id!=='string'&&typeof id!=='number') return [];
    const hit=c.at.find(x=>(x.value===String(id)||(typeof id==='string'&&x.value.endsWith('/'+id)))&&x.near.length); if(!hit) return [];
    const list=hit.value.slice(0,hit.value.length-String(id).length);
    return [...new Set(hit.near)].filter(x=>x.startsWith(list)).map(x=>x.slice(list.length)).filter(x=>typeof id==='number'?isFinite(+x):!x.includes('/')||id.includes('/')).map(x=>({[key]:many?Object.assign({},v,{id:x}):typeof id==='number'?+x:x})); }
  function nearby(b){ clearTimeout(nearTimer); nearTimer=null; const list=cap&&opt.nearMs>0?beside(b):[]; if(!list.length) return; let tries=0;
    const go=()=>{ nearTimer=null; if(destroyed||lastP!==b) return; const V=typeof window!=='undefined'&&window.ModMakerPreview, away=V&&V.covered&&V.covered();
      if(!active||pending||updating||timer||inFlight||away){ if(++tries<20) nearTimer=setTimeout(go,opt.nearMs); return; }
      try{ Promise.resolve(bridge.getPreviewEffects({near:list})).catch(()=>{}); }catch(e){} };
    nearTimer=setTimeout(go,opt.nearMs); }
  function schedule(){ if(!cap||destroyed) return; clearTimer(); reqId++; // any in-flight answer is for older params now: dropped when it lands
    updating=true; if(opt.debounceMs<=0){ reload('idle'); return; } timer=setTimeout(()=>{ timer=null; reload('idle'); },opt.debounceMs); }
  function input(){ schedule(); paint(); return status(); }
  function flush(){ return reload('build'); } // Build / explicit refresh: no debounce
  function setOptions(n){ const prev=optKey(); opt=pickOpts(opt,n); if(optKey()===prev||!last||destroyed){ paint(); return status(); }
    try{ const p=build(last); st.rebuilds++; st.textureMissing=p.res.realFx.textureMissing; stage(p); }catch(e){ fallback(e.code||'effects_pack_invalid',e.message); return status(); }
    changed(); return status(); }
  // 1.8.8 A PICKED MOTION: until its own data is in, the old motion plays on as it was exported. The page's rules for two motions have
  // nothing in common, and their ratio (speed x4, drag x0) sent the name tag 40-80 m up for one loop. MOVES pick a motion; MOVE_WITH are the
  // values a pick sets along with it. All other sliders are patched live as before. New data for another motion starts at 0 (moveReady),
  // it does not swap in halfway through the old one.
  const MOVES=['sign-motion','tag-move','hs-sparks-move','hs-confetti-move','hs-marbles-move','hs-smoke-move','hs-glitter-move','hs-flash-move','hs-hitmarker-motion','hs-confetti-motion','hs-marbles-motion','fw-motion','hs-shards-move'];
  const MOVE_WITH=['hs-cone','hs-cone-size','hs-cone-width','hs-cone-speed','hs-cone-life','hs-cone-rate','hs-sparks-morph','spark-direction','spark-spread','spark-fall','spark-drag','spark-speed','spark-duration','sparkThrowM','hs-smoke-rise',
    'hs-marbles-gravity','hs-marbles-hang','hs-marbles-spread','hs-marbles-shell','hs-marbles-converge','hs-confetti-gravity','hs-confetti-hang','hs-confetti-spread','hs-confetti-shell','hs-confetti-converge'];
  const parse=p=>{ try{ return typeof p==='string'?JSON.parse(p||'{}'):p||{}; }catch(e){ return {}; } }, txt=v=>v==null?'':String(v);
  function moved(a,b){ if(a==null||b==null) return false; const A=parse(a), B=parse(b); return MOVES.some(k=>txt(A[k])!==txt(B[k])); }
  function heldMotion(A,P){ if(!moved(A,P)) return P; const o=Object.assign({},P); MOVES.concat(MOVE_WITH).forEach(k=>{ if(k in A) o[k]=A[k]; else delete o[k]; }); return o; }
  // 1.9.2: anything picked starts again at 0, a changed number or colour goes on at the same moment, and so does a typed name.
  const COLOUR=/^(#[0-9a-f]{3,8})?$/i, NO_PICK=/^(pack-name|preview-)/, number=v=>typeof v==='number'||(typeof v==='string'&&v.trim()!==''&&isFinite(+v));
  function picked(a,b){ if(a==null||b==null) return false; const A=parse(a), B=parse(b);
    return [...new Set(Object.keys(A).concat(Object.keys(B)))].some(k=>{ const x=A[k], y=B[k], s=v=>v!=null&&typeof v==='object'?JSON.stringify(v):txt(v);
      return s(x)!==s(y)&&!NO_PICK.test(k)&&!(number(x)&&number(y))&&!(COLOUR.test(s(x))&&COLOUR.test(s(y))); }); }
  // Two looks can differ in numbers and colours alone. Four other values in one step are a look: one control sets one value, or the same colour for several.
  let manyP=null;
  function many(a,b){ const A=parse(a), B=parse(b), v=new Set(); for(const k of Object.keys(B)) if(!NO_PICK.test(k)&&txt(A[k])!==txt(B[k])) v.add(txt(B[k])); return v.size>3; }
  // 1.9.2 ANOTHER LOOK (a design opened, a ready-made look): not one motion was picked but the motion and more than a few other things. The held
  // export has nothing of it, so the page's own rules (the ones it draws without real game effects) play until the finished effect is in.
  function another(a,b){ if(!moved(a,b)) return false; const A=parse(a), B=parse(b), o=[...new Set(Object.keys(A).concat(Object.keys(B)))].filter(k=>!MOVES.includes(k)&&!MOVE_WITH.includes(k)); let n=0;
    for(const k of o) if(picked({[k]:A[k]},{[k]:B[k]})&&++n>4) return true; return false; }
  let lookOf=null, lookNow=null, lookIs=false;
  function otherLook(){ if(!active||active.P==null||lastP===null||active.P===lastP) return false; if(lookOf!==active.P||lookNow!==lastP){ lookOf=active.P; lookNow=lastP; lookIs=another(lookOf,lookNow); } return lookIs; }
  // Asked once a frame while playing, before rules(): true = something picked is in, start the loop again at 0 (once).
  let again=false;
  function moveReady(P){ if(P!==undefined) see(P); const p=active&&(pending||active), go=again||!!(p&&p.moved); again=false; if(p) p.moved=false; return go; }
  // smoke-v16:S11; LIVE PATCH: the held real rules + the JS mirror's delta (old P -> new P): sizes / alpha / emissive / spawn / life x ratio,
  // colour rgb + difference (clamped 0..1), rules the mirror disables (flash 0) spawn nothing. Cached per (data, params). No MMSimRules on the page or
  // the data's P unknown -> the held rules unchanged (v15 'hold').
  let patchKey=null, patchRes=null, lastPatched=false;
  function livePatch(k,P){ const S=typeof window!=='undefined'&&window.MMSimRules; if(!S||!S.resolve||!S.evalKfp||active.P==null) return active.res;
    const key=active.at+'|'+active.optKey+'|'+active.P+'|'+k; if(key===patchKey) return patchRes;
    let a,b,a0; try{ a0=JSON.parse(active.P); P=heldMotion(a0,P||{}); a=S.resolve(a0); b=S.resolve(P); }catch(e){ return active.res; }
    const A={}, B={}; (a.rules||[]).forEach(r=>{ A[r.id]=r; }); (b.rules||[]).forEach(r=>{ B[r.id]=r; });
    // 1.9.2 SWITCHED ON OR OFF: an effect that is gone spawns nothing, and one the held export does not have is the page's own until the
    // finished effect is in (Marbles, Confetti and the name tag: preview-sim.js fillMissing). fx-effect: another effect in the smoke slot.
    const on=x=>!!x&&!x.disabled, slot=x=>String(x&&x['fx-effect']||'smoke'), swapped=slot(a0)!==slot(P), gone=r=>swapped&&!A[r.id]&&!B[r.id]&&!/^sp_/.test(String(r.id||''));
    const nothing=r=>Object.assign({},r,{emitter:Object.assign({},r.emitter,{kfp:Object.assign({},r.emitter&&r.emitter.kfp,{'ptxEmitterRule:m_spawnRateOverTimeKFP':[[0,0,0,0,0]]})}),livePatchOff:true});
    const pic=r=>String(r.texture&&(r.texture.src||r.texture.key)||''), other=r=>/^extra_sprite_/.test(String(r.id||''))&&on(A[r.id])&&pic(A[r.id])!==pic(r); // another picture particle
    const fresh=(b.rules||[]).filter(r=>on(r)&&(!on(A[r.id])||other(r))&&!/^sp_(sign$|marbles|confetti_)/.test(String(r.id||''))), isNew={}; fresh.forEach(r=>{ isNew[r.id]=r; });
    const held=active.res.rules.map(r=>isNew[r.id]?null:(gone(r)||(on(A[r.id])&&!B[r.id])?nothing(r):r)).filter(Boolean);
    const rules=held.map(r=>{ const ra=A[r.id], rb=B[r.id]; if(!ra||!rb||r.livePatchOff) return r; let c=null;
      const cl=()=>{ if(!c) c=Object.assign({},r,{emitter:Object.assign({},r.emitter,{kfp:Object.assign({},r.emitter&&r.emitter.kfp)}),particle:Object.assign({},r.particle,{kfp:Object.assign({},r.particle&&r.particle.kfp)})}); return c; };
      for(const part of ['emitter','particle']){ const KA=ra[part]&&ra[part].kfp, KB=rb[part]&&rb[part].kfp, KR=r[part]&&r[part].kfp; if(!KA||!KB||!KR) continue;
        for(const nm of Object.keys(KR)){ const ka=KA[nm], kb=KB[nm]; if(!ka||!kb||!Array.isArray(KR[nm])||JSON.stringify(ka)===JSON.stringify(kb)) continue; const col=/rgba/i.test(nm);
          const nk=KR[nm].map(q=>{ const va=S.evalKfp(ka,q[0]), vb=S.evalKfp(kb,q[0]), o_=q.slice();
            for(let j=1;j<=4&&j<o_.length;j++){ const x=va[j-1], y=vb[j-1]; if(x===y) continue;
              if(col&&j<4) o_[j]=Math.max(0,Math.min(1,q[j]+(y-x))); else if(Math.abs(x)>1e-6) o_[j]=q[j]*Math.max(0,Math.min(20,y/x)); }
            return o_; });
          cl()[part].kfp[nm]=nk; }
        // an export without an emitter size scalar (= 100%) still follows smoke-size: add one with the mirror's ratio
        if(part==='emitter') for(const nm of Object.keys(KB)) if(/m_sizeScalarKFP$/.test(nm)&&!KR[nm]&&KA[nm]&&JSON.stringify(KA[nm])!==JSON.stringify(KB[nm])){ const x=S.evalKfp(KA[nm],0)[0], y=S.evalKfp(KB[nm],0)[0];
          if(Math.abs(x)>1e-6){ const f_=100*Math.max(0,Math.min(20,y/x)); cl().emitter.kfp[nm]=[[0,f_,f_,f_,0]]; } } }
      if(rb.disabled&&!ra.disabled){ const C_=cl(); C_.emitter.kfp['ptxEmitterRule:m_spawnRateOverTimeKFP']=[[0,0,0,0,0]]; C_.livePatchOff=true; } // applyOff() owns .disabled: spawn 0 instead
      // Firework retimes the kill effect: when the mirror's timing moves, the held rules take the mirror's times.
      const ta=[ra.effect&&ra.effect.duration,ra.event&&ra.event.startRatio,ra.event&&ra.event.endRatio], tb=[rb.effect&&rb.effect.duration,rb.event&&rb.event.startRatio,rb.event&&rb.event.endRatio];
      if(tb[0]>0&&ta.some((x,i)=>x!==tb[i])){ const C_=cl(); C_.effect=Object.assign({},r.effect,{duration:tb[0]}); C_.event=Object.assign({},r.event,{startRatio:tb[1],endRatio:tb[2]}); }
      return c||r; }).concat(fresh,swapped&&S.fxStandIns?S.fxStandIns(P):[]);
    const hs=M().hsPatch?M().hsPatch(rules,a0,P):rules;
    let painted=M().paintMarbles?M().paintMarbles(hs,P||{}):hs; // colour has no numeric patch: recolour the held marbles now
    if(M().paintConfetti) painted=M().paintConfetti(painted,P||{});
    if(M().paintExtras) painted=M().paintExtras(painted,P||{});
    if(M().applyPullIn) painted=M().applyPullIn(painted,P||{});
    if(M().marblePreview) painted=M().marblePreview(painted);
    patchKey=key; patchRes=Object.assign({},active.res,{rules:painted,livePatch:true,motionP:P}); return patchRes; }
  function rules(P,ctx){ ctx=ctx||{};
    const k=see(P); // a finished effect for these settings is shown now, never at the end of the loop
    if(pending){ active=pending; pending=null; if(ctx.playing===false) active.moved=false; // paused: it shows at the same moment, and Play goes on from there
      st.swaps++; st.state='real'; st.source=active.source; st.cacheKey=active.cacheKey; paint(); if(o.onChange) try{ o.onChange(status()); }catch(e){} }
    if(!active||showOwn()){ lastPatched=false; return null; }
    if(active.P==null){ active.P=k; keep(active); } const RS=opt.whileUpdating==='patch'&&active.P!==k?livePatch(k,P):active.res; lastPatched=RS!==active.res; /* smoke-v16:S12; */
    return M().applyOff(P||{},RS); }
  async function onPreviewAssets(ev){ const e=ev&&ev.effects; if(!cap||!e) return status();
    // Word of the settings before the last change, or of an answer that is on its way: that answer says it itself.
    if(timer||(inFlight&&asking===reqId)){ if(e==='failed') return status(); if(e==='ready'){ news=reqId; return status(); } }
    if(e==='renewed'){ seen.clear(); if(active) active.old=true; return timer?status():reload('renewed'); }
    if(e==='failed'){ if(pending&&pending.P===lastP) return status(); clearTimer(); reqId++; fallback('effects_export_failed',ev.message||null); return status(); }
    if(e==='stale'){ waitPack=true; // parity check: fast data differs from the pack -> drop it now, show the pack data when it comes
      if(active&&active.source!=='pack'){ active=null; } if(pending&&pending.source!=='pack') pending=null; st.state='fallback'; st.code='effects_stale'; st.message='fast data was stale; loading the pack data'; changed(); return reload('stale'); }
    if(e==='ready'){ return reload('ready'); }
    return status(); }
  function status(){ const R=active||pending, fx=R&&R.res.realFx, dec=fx&&fx.decals;
    return {cap,state:st.state,active:!!active,code:st.code,message:st.message,source:active?active.source:(pending?pending.source:null),cacheKey:active?active.cacheKey:st.cacheKey,
    pendingSwap:!!pending,waitPack,updating:!!(updating||timer||inFlight),debouncing:!!timer,inFlight,requests:st.requests,dropped:st.dropped,skipped:st.skipped,rebuilds:st.rebuilds,lastReason:st.lastReason,
    textureMissing:st.textureMissing.slice(),loads:st.loads,swaps:st.swaps,note:noteText(),options:Object.assign({},opt),
    exit:{option:opt.exit,available:!!(fx&&fx.exit&&fx.exit.available),on:!!(fx&&fx.exit&&fx.exit.on),unconfirmed:true,effect:fx&&fx.exit?fx.exit.effect:null,fxProb:fx&&fx.exit?fx.exit.fxProb:null},
    lod:{option:opt.lod,camDist:fx?fx.lod.camDist:null,preset:fx?fx.lod.preset:null,baked:!!(fx&&fx.lod.baked)},
    decals:{option:opt.decals,status:dec?dec.status:null,flagged:!!(dec&&dec.flagged),texturesTodo:!!(dec&&dec.texturesTodo),drawn:R?R.res.rules.filter(r=>r.placeholder&&r.group==='decal').map(r=>r.id):[],listed:dec?dec.items.length:0},
    livePatch:lastPatched, /* smoke-v16:S13; */ play:active?active.res.realFx.play.slice():null,rules:active?active.res.rules.map(r=>r.id):null}; }
  paint(); const DOC=cap&&typeof document!=='undefined'&&document.addEventListener?document:null; if(DOC) DOC.addEventListener('click',onClick,true);
  const ready=cap?reload('load'):Promise.resolve(status());
  return {ready,first,moveReady,rules,onPreviewAssets,reload,flush,input,setOptions,ownDraw,options:()=>Object.assign({},opt),status,
    version:()=>active?(active.cacheKey||'')+'|'+active.source+'|'+active.optKey+'|'+st.swaps:'off',
    destroy(){ destroyed=true; clearTimer(); clearTimeout(nearTimer); if(DOC&&DOC.removeEventListener) DOC.removeEventListener('click',onClick,true); if(el&&el.parentNode) el.parentNode.removeChild(el); }};
}
window.MMRealFx={create,DEFAULTS,NOTE_REAL,NOTE_SIMPLE,NOTE_OWN,NOTE_EXIT,NOTE_UPD};
})();
