/* 1.7.6 Trees & bushes tool: the Trees tab, built from the simplified mockup Jay approved (mmui-trees.pages.dev,
   Dec 14 2026, 5:09 PM PT). A plug-in for the existing Trees tab (data-mod="trees"), same pattern as
   sound/sound-tool.js: no edits to app.js. It watches body[data-mod]; on the Trees tab, when the host says the tool is
   on (features.json "trees" live), it hides the main area and shows #trees-tool. Off, the tab keeps its Coming soon panel.
   Host: the web channel object "trees" (modmaker/trees/qt_bridge.py -> host.py), reached through window.MMChannel.trees.
   Browser kit: trees/trees-mock.js.
   Exactly TWO controls, nothing else:
     1. a Tint colour for trees and bushes together (leaves only; bark and trunks stay brown), with a Reset link,
     2. a Remove toggle "Remove leaves and bushes", off by default, with the warning always on screen under it.
        Remove takes the leaves off trees (trunk and branches stay) and hides bushes (Jay, Dec 14 2026 6:01 PM PT).
   Before / After preview: a canvas tint of our own GTA-style tree and bush art (trees/img). With Remove on the After
   side shows the same tree without its leaves (tree-bare.png, made from tree-stock.png by
   tools/trees-art/make_bare_tree.py) and no bushes. Pack card: "N of 2 made",
   Build pack (the real pack, through the host), Reset all.
   Beta (Jay, Dec 14 5:10 PM PT): the tab wears the shared Beta badge and the title row the one-line note (beta-badge.js).
   1.8.2 Bush colours (Jay, Dec 20 2026, multi-colour bushes): Single (default: bushes take the Tint colour, as before),
   Multi per bush (2-3 colours on every bush, Mottled or Gradient) or Random mix (each bush one of the colours, Shuffle
   deals them again), with curated combo chips. The host keeps them apart from the two 1.8.1 settings
   (ST.bushes, set key 'bushes'); Single builds the 1.8.1 pack byte for byte.
   1.8.3 Bush texture (Jay, Dec 21 2026: "i didnt see a texture library or texture swap for bushes"): in the Bushes section one
   Texture Library button (the picked look's face and name; "Stock GTA" by default) opens the shared texture picker
   (texlib/texlib-picker.js) on its "bushes" virtual slot: the Bushes library only (no rail, no other category), Stock GTA built
   in, Your PNG. A small Stock button beside it (only while a texture is picked) puts the game's leaves back. The host keeps it
   as 'bushTexture' (null = Stock = the 1.8.2 pack, byte for byte); modmaker/veg_texswap.py lays it on the bush leaves only,
   coloured by the Tint colour (Single) or the Bush colours (Multi per bush / Random mix), with the stock leaf cut-outs.
   The preview draws the same rule (D.texRgb) on the bush picture's leaves.
   1.8.7 Bush texture styles (plan-187/bushes.md): under the button, once a texture is picked, two choices with one sentence
   each: Pattern (the default: the picture repeats inside the game's own leaf shapes) and Leaf card (every leaf becomes the
   picture, with the picture's own shape). The style travels in the same setting (bushTexture.mode 'leafcard'; no mode =
   Pattern). The After preview draws what each style exports: Pattern through the bush picture's own leaf pixels, small and
   repeated; Leaf card with the game's leaves gone and picture-shaped leaves in their place (stems stay). */
'use strict';
(function(){
  const D=window.MM_TREES_DATA;
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const el=id=>document.getElementById(id);
  let api=null, ST=null, root=null, active=false, booting=null;
  const UI={view:'scene', busy:'', pct:0, msg:'', build:null, err:null, note:''};
  window.MMTreesTool={ state:()=>ST, ui:UI, render:()=>paint(), setView:v=>{ UI.view=v; paint(); draw(); }, set:(k,v)=>set(k,v), setBush:p=>setBush(p),
    setTex:v=>setTex(v), texArt:()=>TEX, register:()=>texRegister(),
    reset:p=>reset(p), build:()=>build(), readGame:()=>readGame(), install:()=>install(), takeOut:()=>takeOut() };   // QA / shots

  /* ------------------------------------------------------------ host */
  function qtApi(o){
    const ls=[]; if(o.event&&o.event.connect) o.event.connect(e=>ls.forEach(f=>f(e)));
    const p=(name,...a)=>new Promise(res=>{ try{ o[name](...a,res); }catch(e){ res({ok:false,code:'bridge',message:String(e&&e.message||e)}); } });
    return { call:(a,x)=>p('call',a,x||{}), copyText:t=>p('copyText',t), onEvent:f=>ls.push(f) };
  }
  async function connect(){
    if(api) return api;
    for(let i=0;i<40&&!api;i++){
      const ch=window.MMChannel&&window.MMChannel.trees;
      if(ch){ api=qtApi(ch); break; }
      if(window.mockBridge&&!(window.qt&&window.qt.webChannelTransport)){      /* browser kit only: the mock is never loaded in the app */
        if(!window.MMTreesMock) await load('trees/trees-mock.js');
        if(window.MMTreesMock){ api=window.MMTreesMock; break; }
      }
      await new Promise(r=>setTimeout(r,250));
    }
    if(api) api.onEvent(onEvent);
    return api;
  }
  function load(src){ return new Promise(res=>{ const s=document.createElement('script'); s.src=src; s.onload=()=>res(true); s.onerror=()=>res(false); document.head.appendChild(s); }); }
  const jobs={}, early={};
  function onEvent(e){
    if(!e||!e.job) return;
    if(e.state==='progress'){ if(UI.busy){ UI.pct=e.pct; UI.msg=e.message||UI.msg; paintPack(); } return; }
    const out=e.result||{ok:false,code:'trees_failed',message:'Something went wrong in the trees tool.'};
    const w=jobs[e.job]; if(w){ delete jobs[e.job]; w(out); } else early[e.job]=out;   /* a job that ended before its "pending" answer was read */
  }
  /* one host call; a slow one (readGame, build) answers "pending" and its result comes back as an event */
  async function run(action,args){
    const r=await api.call(action,args||{});
    const done=r&&r.pending&&r.job?await new Promise(res=>{ if(early[r.job]){ const o=early[r.job]; delete early[r.job]; res(o); } else jobs[r.job]=res; }):r;
    const out=done||{ok:false,code:'trees_failed',message:'No answer from the trees tool.'};
    if(out.ok&&out.settings) ST=out;
    return out;
  }
  const palmsOn=()=>!!(ST&&ST.palms);
  function showErr(r){ if(r&&r.ok===false){ UI.err=r; } paintErr(); }

  /* ------------------------------------------------------------ pictures + canvas tint */
  const IMG={}, KEYED={}, CACHE=new Map();
  const PICS=['tree-stock','tree-bare','bush-stock','grass-stock','floor-stock'];
  function loadPics(){ return Promise.all(PICS.map(n=>new Promise(res=>{ const i=new Image(); i.onload=()=>{ IMG[n]=i; res(); }; i.onerror=()=>res(); i.src='trees/img/'+n+'.png'; }))); }
  function pixels(img){ const c=document.createElement('canvas'); c.width=img.naturalWidth; c.height=img.naturalHeight; const x=c.getContext('2d'); x.drawImage(img,0,0); return {c,x,d:x.getImageData(0,0,c.width,c.height)}; }
  /* our own GTA-style tree/bush art already has a transparent background: use it as it is */
  function keyed(n){ if(KEYED[n]) return KEYED[n]; const img=IMG[n]; if(!img) return null; const p=pixels(img), a=p.d.data;
    let transparent=false; for(let i=3;i<a.length;i+=4){ if(a[i]<250){ transparent=true; break; } }
    if(transparent) return (KEYED[n]=img);
    const br=a[0],bg=a[1],bb=a[2];
    for(let i=0;i<a.length;i+=4){ const dd=Math.max(Math.abs(a[i]-br),Math.abs(a[i+1]-bg),Math.abs(a[i+2]-bb)); if(dd<=6) a[i+3]=0; else if(dd<16) a[i+3]=Math.round(255*(dd-6)/10); }
    p.x.putImageData(p.d,0,0); return (KEYED[n]=p.c); }
  function tinted(n,look,key){ const k=n+'|'+(key?'k':'')+'|'+JSON.stringify(look); if(CACHE.has(k)) return CACHE.get(k);
    const base=key?keyed(n):IMG[n]; if(!base) return null; if(!look){ CACHE.set(k,base); return base; }
    const c=document.createElement('canvas'); c.width=base.width||base.naturalWidth; c.height=base.height||base.naturalHeight; const x=c.getContext('2d'); x.drawImage(base,0,0);
    const d=x.getImageData(0,0,c.width,c.height), a=d.data, leaf=D.leafLook(D.hex2rgb(look.hex));
    for(let i=0;i<a.length;i+=4) if(a[i+3]) D.tintLeaf(a,i,leaf);
    x.putImageData(d,0,0); if(CACHE.size>60) CACHE.clear(); CACHE.set(k,c); return c; }
  /* 1.8.2 Multi per bush preview: the bush picture with the 2-3 colours laid across it the way the pack does
     (D.bushField = modmaker/veg_multicolour.Field), each pixel through the same leaf-only tint as the one-colour preview,
     blended between colours as the pack blends them (D.rampLook) */
  function multiBush(bl){ const k='bush-multi|'+JSON.stringify(bl); if(CACHE.has(k)) return CACHE.get(k);
    const base=keyed('bush-stock'); if(!base) return null;
    const c=document.createElement('canvas'); c.width=base.width||base.naturalWidth; c.height=base.height||base.naturalHeight; const x=c.getContext('2d'); x.drawImage(base,0,0);
    const d=x.getImageData(0,0,c.width,c.height), a=d.data, W=c.width, H=c.height, n=bl.colours.length, STEPS=D.leaf.steps, looks=bl.colours.map(h=>D.leafLook(D.hex2rgb(h)));
    const field=D.bushField(n,bl.pattern,bl.seed,'preview'), GW=Math.min(96,W), GH=Math.min(96,H), grid=new Array(GW*GH), cols={};
    for(let j=0;j<GH;j++) for(let i=0;i<GW;i++){ const key=Math.round(field((i+.5)/GW,(j+.5)/GH)*STEPS); grid[j*GW+i]=key; if(!cols[key]) cols[key]=D.rampLook(looks,key); }
    for(let y=0,i=0;y<H;y++){ const row=Math.floor(y*GH/H)*GW; for(let xx=0;xx<W;xx++,i+=4) if(a[i+3]) D.tintLeaf(a,i,cols[grid[row+Math.floor(xx*GW/W)]]); }
    x.putImageData(d,0,0); if(CACHE.size>60) CACHE.clear(); CACHE.set(k,c); return c; }
  /* the picture for bush number i of `count` (Single: the tinted bush the trees use; Random mix: the dealt colour) */
  function bushPic(look,bl,i,count){
    if(texOn(ST&&ST.settings)){ if(!bl) return texBush(look?D.hex2rgb(look.hex):null,null);   /* 1.8.3: the Bush texture on the leaves */
      if(bl.mode==='multi') return texBush(null,bl);
      return texBush(D.hex2rgb(D.dealBushes(count,bl.colours,bl.seed)[i]),null); }
    if(!bl) return tinted('bush-stock',look,true);
    if(bl.mode==='multi') return multiBush(bl);
    return tinted('bush-stock',{hex:D.dealBushes(count,bl.colours,bl.seed)[i]},true); }
  function rnd(seed){ let s=seed>>>0||1; return ()=>{ s^=s<<13; s>>>=0; s^=s>>17; s^=s<<5; s>>>=0; return s/4294967296; }; }
  const GRASS=(()=>{ const r=rnd(7), out=[]; for(let i=0;i<34;i++) out.push({x:r()*1,y:r(),s:.75+r()*.5,o:r()}); return out.sort((a,b)=>a.o-b.o); })();
  const LITTER=(()=>{ const r=rnd(11), out=[]; for(let i=0;i<46;i++) out.push({x:r(),y:r(),k:Math.floor(r()*4),a:r()*Math.PI,o:r()}); return out.sort((a,b)=>a.o-b.o); })();
  function drawScene(cv,s,bb,after){
    const x=cv.getContext('2d'), W=cv.width, H=cv.height, gy=Math.round(H*.56);
    const sky=x.createLinearGradient(0,0,0,gy); sky.addColorStop(0,'#5d7189'); sky.addColorStop(1,'#c9b79a'); x.fillStyle=sky; x.fillRect(0,0,W,gy);
    x.fillStyle='#4d5d45'; x.beginPath(); x.moveTo(0,gy); for(let i=0;i<=W;i+=20) x.lineTo(i,gy-18-14*Math.sin(i/70)-8*Math.sin(i/23)); x.lineTo(W,gy); x.fill();
    const fl=IMG['floor-stock']; if(fl){ x.save(); x.filter='saturate(.55) brightness(.62)'; for(let tx=0;tx<W;tx+=128) for(let ty=gy;ty<H;ty+=128) x.drawImage(fl,tx,ty,128,128); x.restore(); }
    else { x.fillStyle='#4a3a2a'; x.fillRect(0,gy,W,H-gy); }
    for(let i=0;i<LITTER.length;i++){ const L=LITTER[i], lx=L.x*W, ly=gy+8+L.y*(H-gy-14); x.save(); x.translate(lx,ly); x.rotate(L.a);
      if(L.k===0){ x.fillStyle='#e7e2d6'; x.fillRect(-6,-4,12,8); }
      else if(L.k===1){ x.fillStyle='#b32f2f'; x.fillRect(-5,-2.5,10,5); x.fillStyle='#d7d7d7'; x.fillRect(4,-2.5,2,5); }
      else { x.fillStyle=L.k===2?'#9a5a22':'#7a6a2a'; x.beginPath(); x.ellipse(0,0,5,2.6,0,0,Math.PI*2); x.fill(); }
      x.restore(); }
    const look=D.tintLook(s), bl=D.bushLook(s,bb);
    /* Remove on: the trees keep trunk and branches but have no leaves (so nothing is left to tint); the bushes are gone */
    const tree=s.removeProps?keyed('tree-bare'):tinted('tree-stock',look,true), bush=s.removeProps?null:tinted('bush-stock',look,true), grass=keyed('grass-stock');
    const ground=H*.97;
    const put=(img,cx,h)=>{ const w=h*img.width/img.height; x.drawImage(img,cx-w/2,ground-h,w,h); };
    if(grass) for(let i=0;i<GRASS.length;i++){ const g=GRASS[i], sz=H*.2*g.s; x.drawImage(grass,g.x*(W-sz),gy+H*.04+g.y*(H-gy-H*.04)-sz*.7,sz,sz); }
    x.imageSmoothingQuality='high';
    if(tree){ put(tree,W*.15,H*.64); put(tree,W*.83,H*.54); }
    if(bush&&!bl&&!(after&&texOn(s))){ put(bush,W*.44,H*.30); put(bush,W*.66,H*.25); put(bush,W*.95,H*.28); }
    else if(bush){ [[.44,.30],[.66,.25],[.95,.28]].forEach(([cx,h],i)=>{ const p=bushPic(look,bl,i,3); if(p) put(p,W*cx,H*h); }); }
  }
  function drawClose(cv,s,part,bb,after){
    const x=cv.getContext('2d'), W=cv.width, H=cv.height; x.fillStyle='#2b2b2b'; x.fillRect(0,0,W,H);
    const gone=!!s.removeProps; x.fillStyle='#8b8b94'; x.textAlign='center'; x.textBaseline='middle';
    if(gone&&part!=='tree'){ x.font='600 '+Math.round(H*.075)+'px Inter, sans-serif'; x.fillText('No bushes (Remove is on)',W/2,H/2); return; }
    /* a tree keeps its trunk and branches: the same picture without its leaves, with a small note above it */
    const bl=part==='bush'?D.bushLook(s,bb):null;
    if(bl&&bl.mode==='random'){ const ps=[0,1,2].map(i=>bushPic(null,bl,i,3)).filter(Boolean); if(!ps.length) return; x.imageSmoothingQuality='high';
      ps.forEach((p,i)=>{ const iw=p.width||p.naturalWidth, ih=p.height||p.naturalHeight, k=Math.min(W/3.1/iw,H*.8/ih); x.drawImage(p,W*(i+.5)/3-iw*k/2,(H-ih*k)/2,iw*k,ih*k); }); return; }
    const img=gone?keyed('tree-bare'):tinted(part+'-stock',D.tintLook(s));
    const pic=part==='bush'&&!gone&&after&&texOn(s)?bushPic(D.tintLook(s),bl,0,1):bl?multiBush(bl):img;
    if(gone){ x.font='600 '+Math.round(H*.058)+'px Inter, sans-serif'; x.fillText('No leaves (Remove is on)',W/2,H*.08); }
    if(!pic) return; const iw=pic.width||pic.naturalWidth, ih=pic.height||pic.naturalHeight, k=Math.min(W/iw,H/ih); x.imageSmoothingQuality='high'; x.drawImage(pic,(W-iw*k)/2,(H-ih*k)/2,iw*k,ih*k);
  }
  function draw(){ if(!root||!ST) return; const b=el('trs-cv-before'), a=el('trs-cv-after'); if(!b||!a) return;
    const S=ST.settings, Z=D.defaults;
    /* 1.8.3: only the After picture wears the Bush texture; Before is always the game's own bushes */
    if(UI.view==='scene'){ drawScene(b,Z); drawScene(a,S,ST.bushes,true); } else { drawClose(b,Z,UI.view); drawClose(a,S,UI.view,ST.bushes,true); } }

  /* ------------------------------------------------------------ the page */
  const words=()=>Object.assign({},D.words,ST&&ST.words||{});
  function shell(){
    const W=words(), B=window.MMBeta;
    root=document.createElement('div'); root.id='trees-tool'; root.hidden=true;
    root.innerHTML=`
      <div class="trs-top">
        <span class="trs-badge" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22v-6"/><path d="M12 2 6 10h3l-4 6h14l-4-6h3z"/></svg></span>
        <div class="trs-title"><h2>Trees &amp; bushes ${B?B.noteHtml():''}</h2></div>
      </div>
      <div class="trs-err" id="trs-err" role="alert" hidden><div class="tr-t" id="trs-err-t"></div><button class="tr-b sm" id="trs-err-copy">Copy</button><button class="tr-x" id="trs-err-x" aria-label="Dismiss">×</button></div>
      <div class="trs-body" id="trs-body">
        <div class="trs-ctl" id="trs-ctl">
          <section class="tr-sec" id="trs-sec-tint"><div class="tr-sec-h"><h3>Tint colour</h3><span class="tr-made" id="trs-made-tint"></span><button class="tr-link" data-reset="tint">Reset</button></div>
            <div class="tr-tintrow"><label class="tr-tintpick" for="trs-tint"><input type="color" id="trs-tint" value="${esc(D.defaults.tint)}" aria-label="Tint colour for trees and bushes"><span class="tr-tintsw" id="trs-tint-sw" aria-hidden="true"></span></label>
              <div class="tr-tinttxt"><b id="trs-tint-state">Game colours</b><span id="trs-tint-hex"></span></div></div>
            <p class="tr-note tr-btex-msg" id="trs-tint-note" role="status" hidden></p></section>
          <section class="tr-sec" id="trs-sec-bush"><div class="tr-sec-h"><h3>Bush colours</h3><span class="tr-made" id="trs-made-bushes"></span><button class="tr-link" data-reset="bushes">Reset</button></div>
            <div class="tr-btex" id="trs-btex"><div class="tr-brow tr-btex-h"><span class="tr-blab">Bush texture</span><span class="tr-made" id="trs-made-btex" hidden></span><button type="button" class="tr-stock" id="trs-btex-stock" data-btex-stock="1" hidden>Stock</button></div>
              <button type="button" class="tr-btex-btn" id="trs-btex-btn" data-txl-open="bushes" aria-haspopup="dialog" title="Bushes texture library: Stock GTA, bush textures or your own PNG"><span class="tr-btex-sw tr-btex-stocksw" id="trs-btex-sw" aria-hidden="true"><b>GTA</b></span><span class="tr-btex-name"><b id="trs-btex-name">Stock GTA</b><small id="trs-btex-sub">The game\u2019s own bush leaves</small></span><em>Texture Library</em></button>
              <p class="tr-note" id="trs-btex-hint">Transparent PNGs cut out cleanly; solid backgrounds show as square cards.</p>
              <div class="tr-bstyle" id="trs-btex-style" role="radiogroup" aria-label="How your picture goes on the bushes" hidden>${D.texModes.map(m=>`<button type="button" class="tr-bstyle-opt" role="radio" aria-checked="false" data-btmode="${m.id}"><b>${esc(m.label)}</b><small>${esc(m.about)}</small></button>`).join('')}</div>
              <p class="tr-note tr-btex-msg" id="trs-btex-note" role="status" hidden></p><p class="tr-note tr-btex-msg" id="trs-btex-msg" role="status" hidden></p></div>
            ${palmsOn()?palmRow():''}
            <div class="tr-tabs tr-bmodes" id="trs-bush-modes" role="group" aria-label="Bush colour mode">${D.bushModes.map(m=>`<button type="button" data-bmode="${m.id}">${esc(m.label)}</button>`).join('')}</div>
            <p class="tr-note" id="trs-bush-note"></p>
            <div class="tr-bmore" id="trs-bush-more">
              <div class="tr-bcols" id="trs-bush-cols">
                <label class="tr-tintpick tr-bpick" for="trs-bush-c0"><input type="color" id="trs-bush-c0" data-bcol="0" aria-label="Bush colour 1"><span class="tr-tintsw" id="trs-bush-sw0" aria-hidden="true"></span></label>
                <label class="tr-tintpick tr-bpick" for="trs-bush-c1"><input type="color" id="trs-bush-c1" data-bcol="1" aria-label="Bush colour 2"><span class="tr-tintsw" id="trs-bush-sw1" aria-hidden="true"></span></label>
                <label class="tr-tintpick tr-bpick" for="trs-bush-c2" id="trs-bush-p2"><input type="color" id="trs-bush-c2" data-bcol="2" aria-label="Bush colour 3"><span class="tr-tintsw" id="trs-bush-sw2" aria-hidden="true"></span></label>
                <button type="button" class="tr-b sm" id="trs-bush-add">+ Colour 3</button><button type="button" class="tr-link" id="trs-bush-del">Remove colour 3</button>
              </div>
              <div class="tr-brow" id="trs-bush-patrow"><span class="tr-blab">Pattern</span><span class="tr-tabs" id="trs-bush-pat">${D.bushPatterns.map(m=>`<button type="button" data-bpat="${m.id}">${esc(m.label)}</button>`).join('')}</span></div>
              <div class="tr-brow" id="trs-bush-shufrow"><span class="tr-blab">Which bush gets which colour</span><button type="button" class="tr-b sm" id="trs-bush-shuffle">Shuffle</button></div>
              <div class="tr-chips" id="trs-bush-combos" aria-label="Colour combos">${D.bushCombos.map(c=>`<button type="button" class="tr-chip" data-bcombo="${c.id}" title="${esc(c.colours.join(' / '))}"><span class="tr-chipsw" style="background:linear-gradient(90deg,${c.colours.join(',')})"></span>${esc(c.label)}</button>`).join('')}</div>
            </div></section>
          <section class="tr-sec" id="trs-sec-remove"><div class="tr-sec-h"><h3>Remove</h3><span class="tr-made" id="trs-made-remove"></span></div>
            <div class="tr-togrow"><div class="tr-togtxt"><b id="trs-remove-lab">${esc(W.removeLabel)}</b></div>
              <span class="tr-togstate" id="trs-remove-state">Off</span><button type="button" class="tr-tog" id="trs-remove" role="switch" aria-checked="false" aria-labelledby="trs-remove-lab" aria-describedby="trs-remove-warn"></button></div>
            <p class="tr-warn" id="trs-remove-warn"><span aria-hidden="true">⚠</span><span id="trs-remove-warn-t">${esc(W.removeWarning)}</span></p>
            <p class="tr-note tr-btex-msg" id="trs-remove-note" role="status" hidden></p>
            <div class="tr-ask" id="trs-remove-ask" role="group" aria-labelledby="trs-remove-ask-t" hidden><span id="trs-remove-ask-t">The design you imported wants this on. It is off until you say yes.</span>
              <button type="button" class="tr-b sm" id="trs-remove-yes">Turn on</button><button type="button" class="tr-b sm" id="trs-remove-no">Keep off</button></div></section>
        </div>
        <div class="trs-side">
          <section class="tr-card trs-prev"><div class="tr-sec-h"><h3>Preview</h3><span class="tr-tabs" id="trs-views">
              <button data-view="scene">Scene</button><button data-view="tree">Tree</button><button data-view="bush">Bush</button></span></div>
            <div class="trs-ab"><figure><figcaption><span class="tr-tag">Before</span> Game as it is</figcaption><canvas id="trs-cv-before" width="480" height="300"></canvas></figure>
              <figure><figcaption><span class="tr-tag on">After</span> Your pack</figcaption><canvas id="trs-cv-after" width="480" height="300"></canvas></figure></div>
          </section>
          <section class="tr-card trs-pack" id="trs-pack"></section>
        </div>
      </div>`;
    const main=document.querySelector('.main');
    if(main&&main.parentNode) main.parentNode.insertBefore(root,main.nextSibling); else document.body.appendChild(root);
    wire();
  }
  /* the warning text, only when it really is on screen (the host turns Remove on only if this is the exact warning) */
  function warningOnScreen(){ const w=el('trs-remove-warn'), t=el('trs-remove-warn-t'); if(!w||!t||!active||root.hidden) return '';
    const cs=getComputedStyle(w), r=w.getBoundingClientRect(); if(cs.display==='none'||cs.visibility==='hidden'||+cs.opacity===0||r.width<1||r.height<1) return '';
    return t.textContent; }
  function wire(){
    const on=(id,ev,f)=>{ const e=el(id); if(e) e.addEventListener(ev,f); };
    /* picking a colour applies the full tint (there is no "how much" control) */
    on('trs-tint','input',e=>set('tint',e.target.value));
    on('trs-tint','change',e=>set('tint',e.target.value));
    on('trs-remove','click',()=>set('removeProps',!ST.settings.removeProps));
    on('trs-remove-yes','click',()=>set('removeProps',true)); on('trs-remove-no','click',()=>set('removeProps',false));
    [0,1,2].forEach(i=>{ const f=e=>{ const c=bushNow().colours.slice(); c[i]=e.target.value; setBush({colours:c}); }; on('trs-bush-c'+i,'input',f); on('trs-bush-c'+i,'change',f); });
    root.addEventListener('click',e=>{
      const b=e.target.closest('button'); if(!b||!root.contains(b)) return;
      if(b.dataset.reset){ reset(b.dataset.reset); }
      else if(b.dataset.bmode){ setBush({mode:b.dataset.bmode}); }
      else if(b.dataset.bpat){ setBush({pattern:b.dataset.bpat}); }
      else if(b.dataset.bcombo){ const c=D.bushCombos.find(x=>x.id===b.dataset.bcombo); if(c) setBush({colours:c.colours.map(h=>h.toLowerCase())}); }
      else if(b.id==='trs-bush-shuffle') setBush({seed:1+Math.floor(Math.random()*(D.seedMax-1))});
      else if(b.dataset.btexStock) setTex(null);
      else if(b.dataset.ptexStock) setPalm(null);
      else if(b.id==='trs-ptex-btn'){ if(!(window.MMTexlib&&window.MMTexlib.open)) palmMsg('The texture library needs the ModMaker app.'); }
      else if(b.dataset.btmode) setTexMode(b.dataset.btmode);
      else if(b.id==='trs-btex-btn'){ if(!(window.MMTexlib&&window.MMTexlib.open)) texMsg('The texture library needs the ModMaker app.'); }   /* the picker opens it (data-txl-open) */
      else if(b.id==='trs-bush-add'){ const c=bushNow().colours.slice(); if(c.length<3){ c.push(D.bushCombos[4].colours[2].toLowerCase()); setBush({colours:c}); } }
      else if(b.id==='trs-bush-del'){ const c=bushNow().colours.slice(0,2); setBush({colours:c}); }
      else if(b.dataset.view){ UI.view=b.dataset.view; paint(); draw(); }
      else if(b.id==='trs-build') build();
      else if(b.id==='trs-read') readGame();
      else if(b.id==='trs-resetall') reset();
      else if(b.id==='trs-install') install();
      else if(b.id==='trs-takeout') takeOut();
      else if(b.id==='trs-open') openFolder();
      else if(b.id==='trs-err-x'){ UI.err=null; paintErr(); }
      else if(b.id==='trs-err-copy') copyErr();
    });
  }
  /* 1.8.2 bush colours: the whole bush setting is sent each time (the last one wins, like the tint) */
  const bushNow=()=>UI.bushNext||(ST&&ST.bushes)||D.bushDefaults;
  function setBush(p){ const r=D.bushPatch(bushNow(),p); if(r.error){ showErr({ok:false,code:'bad_value',message:r.error}); return; }
    UI.bushNext=r.bushes; paint(); set('bushes',r.bushes); }
  /* ------------------------------------------------------------ 1.8.3 Bush texture */
  const btNow=()=>UI.texNext!==undefined?UI.texNext:(ST&&ST.bushTexture)||null;
  function setTex(v){ UI.texNext=v||null; texMsg(''); paint(); texLoad(); draw(); return set('bushTexture',v||null); }
  /* 1.8.7: Pattern / Leaf card for the picked texture (the same texture, another style) */
  function setTexMode(mode){ const bt=btNow(); if(!D.bushTexOn(bt)||D.bushTexMode(bt)===mode) return; return setTex(D.bushTexWithMode(bt,mode)); }
  function texMsg(t){ const m=el('trs-btex-msg'); if(!m) return; m.hidden=!t; m.textContent=t||''; }
  /* 1.8.8 Palm fronds are held back (veg_pack.PALM_FRONDS): the host's answer has `palms` only while the switch is on.
     Off, there is no row, no picker slot and no pack line at all (nothing hidden in the page). */
  function palmRow(){ const B=window.MMBeta; return `<div class="tr-btex" id="trs-ptex"><div class="tr-brow tr-btex-h"><span class="tr-blab">Palm fronds ${B?B.badgeHtml():'Beta'}</span><span class="tr-made" id="trs-made-ptex" hidden></span><button type="button" class="tr-stock" id="trs-ptex-stock" data-ptex-stock="1" hidden>Stock</button></div>
              <button type="button" class="tr-btex-btn" id="trs-ptex-btn" data-txl-open="palms" aria-haspopup="dialog" title="Bushes texture library: Stock GTA, bush textures or your own PNG"><span class="tr-btex-sw tr-btex-stocksw" id="trs-ptex-sw" aria-hidden="true"><b>GTA</b></span><span class="tr-btex-name"><b id="trs-ptex-name">Stock GTA</b><small id="trs-ptex-sub">The game\u2019s own palm fronds</small></span><em>Texture Library</em></button>
              <div class="tr-frond" id="trs-ptex-strip" hidden><canvas id="trs-ptex-cv" width="288" height="72" role="img" aria-label="Your picture repeated along one frond"></canvas><small>One frond laid flat: how often your picture repeats. In game it shows only where the frond has leaf.</small></div>
              <p class="tr-note tr-btex-msg" id="trs-ptex-note" role="status" hidden></p><p class="tr-note tr-btex-msg" id="trs-ptex-msg" role="status" hidden></p></div>`; }
  /* 1.8.8 Palm fronds: the same library on the palms' green fronds; no style, its own preview strip */
  const PTEX={key:'',img:null,url:''};
  const ptNow=()=>!palmsOn()?null:UI.palmNext!==undefined?UI.palmNext:(ST&&ST.palmTexture)||null;
  const palmTint=()=>ST&&ST.settings.tinted?ST.settings.tint:'';
  function setPalm(v){ UI.palmNext=v||null; palmMsg(''); paint(); palmLoad(); return set('palmTexture',v||null); }
  function palmMsg(t){ const m=el('trs-ptex-msg'); if(!m) return; m.hidden=!t; m.textContent=t||''; }
  /* 1.8.8 saved designs: the bush and palm rows are part of a design (host.py design_keys). A pick is an unsaved change;
     a loaded design is read back from the host, whose texNotes say why a row is on Stock (its picture is gone). */
  const DESIGN_ROWS=['tint','removeProps','remove','bushes','bushTexture','palmTexture'];
  function edited(k){ if((!k||DESIGN_ROWS.indexOf(k)>=0)&&window.MMRecent) window.MMRecent.dirty=true; }
  function rowNote(id,key,on){ const n=el(id), t=!on&&ST&&ST.texNotes&&ST.texNotes[key]||''; if(n){ n.hidden=!t; n.textContent=t; } }
  /* 1.8.9 Undo: the page's own Undo entry of this load also puts the Trees rows back (host.py undoLoad). A built-in look
     loads no Trees rows (the same loadId), so its Undo leaves them alone. */
  async function designLoaded(){ const h=(window.MM&&window.MM.S.history)||[], top=h[h.length-1], was=ST&&ST.loadId;
    if(!await boot()) return; const r=await run('state'); if(!(r&&r.ok&&r.enabled)) return;
    if(top&&top.kind==='all'&&was!=null&&r.loadId!==was) top.back=async()=>{ await run('undoLoad',{id:r.loadId}); reread(); };
    reread(); }
  function reread(){ UI.bushNext=null; UI.texNext=undefined; UI.palmNext=undefined; UI.build=null; texMsg(''); palmMsg(''); paint(); texLoad(); palmLoad(); draw(); }
  async function palmLoad(){ const pt=ptNow(), k=pt&&pt.id?pt.id:''; if(PTEX.key===k) return; PTEX.key=k; PTEX.img=null; PTEX.url=''; if(!k) return;
    const b=(window.MM&&window.MM.bridge)||window.bridge||window.mockBridge; let r=null, img=null;
    try{ r=b&&typeof b.texlib==='function'?await b.texlib('preview',{category:D.tex.category,id:k,mode:'frond'}):null; }catch(e){ r=null; }
    if(r&&r.ok&&r.url) img=await new Promise(res=>{ const i=new Image(); i.onload=()=>res(i); i.onerror=()=>res(null); i.src=r.url; });
    if(PTEX.key!==k) return;
    if(img){ PTEX.img=img; PTEX.url=r.url; } else palmMsg((r&&r.error)||'The palm texture could not be read for the preview. The pack still uses it.');
    paintPalm(); }
  function paintPalm(){ const pt=ptNow(), on=D.bushTexOn(pt), sw=el('trs-ptex-sw'); if(!sw) return; const gone=!!ST.settings.removeProps, made=D.bushTexMade(ST.settings,pt);
    sw.classList.toggle('tr-btex-stocksw',!on); sw.dataset.choice=on?(pt.id||'png'):'stock'; const url=on?PTEX.url:'', col=palmTint();
    sw.innerHTML=!on?'<b>GTA</b>':url?(col?`<i style="background-color:${esc(col)};-webkit-mask-image:url('${url}');mask-image:url('${url}')"></i>`:`<i style="background:url('${url}') center/contain no-repeat"></i>`):'<i class="tr-btex-wait"></i>';
    el('trs-ptex-name').textContent=D.bushTexLabel(pt);
    el('trs-ptex-sub').textContent=!on?'The game\u2019s own palm fronds':(pt.png?'Your own PNG':'Bushes texture library')+(palmTint()?', in the Tint colour':', its own colours');
    el('trs-ptex-btn').classList.toggle('on',on); el('trs-ptex-stock').hidden=!on;
    rowNote('trs-ptex-note','palmTexture',on);
    const mt=el('trs-made-ptex'); mt.textContent=made?'Changed':''; mt.hidden=!made;
    const cv=el('trs-ptex-cv'), I=PTEX.img; el('trs-ptex-strip').hidden=!(on&&I&&!gone); if(!on||!I) return;
    /* the frond lies on its side: its length runs across, so the picture is drawn turned, as it sits along a standing frond */
    const W=cv.width/D.palm.frond, L=cv.width, step=Math.max(2,W*I.naturalHeight/I.naturalWidth), c=document.createElement('canvas'); c.width=I.naturalWidth; c.height=I.naturalHeight;
    const y=c.getContext('2d',{willReadFrequently:true}); y.drawImage(I,0,0); const d=y.getImageData(0,0,c.width,c.height), A=D.texArt(d.data,c.width,c.height), t=palmTint(), rgb=t?D.hex2rgb(t):null;
    for(let i=0,j=0;i<A.lum.length;i++,j+=4){ const q=D.texRgb(A.lum[i],rgb,[A.own[i*3],A.own[i*3+1],A.own[i*3+2]]); d.data[j]=q[0]; d.data[j+1]=q[1]; d.data[j+2]=q[2]; d.data[j+3]=255; }
    y.putImageData(d,0,0); const x=cv.getContext('2d'); x.clearRect(0,0,cv.width,cv.height); x.save(); x.translate(0,cv.height); x.rotate(-Math.PI/2);
    D.palmStarts(L,step).forEach(s=>x.drawImage(c,0,s,W,step)); x.restore(); }
  /* the colour the picker's faces and the button swatch use: Single = the Tint colour (none: the art's own white),
     Multi per bush / Random mix = bush colour 1 */
  function texTint(){ if(!ST) return '#e8e8ea'; const B=bushNow(), s=ST.settings;
    if(D.bushMade(s,B)) return B.colours[0]; return s.tinted?s.tint:'#e8e8ea'; }
  function texLabelFor(id){ const T=window.MMTexlib, pv=T&&T._st&&T._st.previews&&T._st.previews[D.tex.category+'/'+id]; return (pv&&pv.label)||''; }
  function texRegister(){ const T=window.MMTexlib; if(!T||typeof T.virtualSlot!=='function') return false;
    T.virtualSlot('bushes',{title:'Bushes texture', stockLabel:'Stock GTA',
      lead:'Pick the leaf texture for the bushes: Stock GTA (the game\u2019s own), a Bushes texture, or your own PNG. Its colour comes from the Tint colour or the Bush colours on the Trees tab.',
      hint:'Goes on the bush leaves only: trees, trunks and branches stay as they are. Pick Pattern or Leaf card on the Trees tab.',
      cats:l=>l.filter(c=>!c.legacy&&c.id===D.tex.category), tint:texTint,
      choice:()=>{ const bt=btNow(); return bt&&bt.id?{category:D.tex.category,id:bt.id,tint:'',opacity:100}:null; },
      write:v=>setTex(D.bushTexWithMode(D.bushTexValue(v,v&&texLabelFor(v.id)),D.bushTexMode(btNow()))),
      builtins:()=>{ const bt=btNow(), out=[{id:'stock',label:'Stock GTA',sub:'The game\u2019s own bush leaves',stock:true,on:!D.bushTexOn(bt)}];
        if(bt&&bt.png) out.push({id:'png-file',label:D.bushTexLabel(bt),sub:'Your own PNG file',on:true}); return out; },
      pickBuiltin:id=>id==='stock'?setTex(null):null,
      none:()=>{ const bt=btNow(); return bt&&bt.png?{name:D.bushTexLabel(bt),sub:'Your own PNG file'}:{name:'Stock GTA',sub:'The game\u2019s own bush leaves'}; }});
    if(palmsOn()) T.virtualSlot('palms',{title:'Palm fronds texture', stockLabel:'Stock GTA',
      lead:'Pick the texture for the palm fronds: Stock GTA (the game\u2019s own), a Bushes texture, or your own PNG. It repeats down each frond in its own shape.',
      hint:'Goes on the green fronds only: trunks and the dead skirt under the crown stay as they are.',
      cats:l=>l.filter(c=>!c.legacy&&c.id===D.tex.category), tint:()=>palmTint()||'#e8e8ea',
      choice:()=>{ const pt=ptNow(); return pt&&pt.id?{category:D.tex.category,id:pt.id,tint:'',opacity:100}:null; },
      write:v=>setPalm(D.bushTexWithMode(D.bushTexValue(v,v&&texLabelFor(v.id)),'')),
      builtins:()=>[{id:'stock',label:'Stock GTA',sub:'The game\u2019s own palm fronds',stock:true,on:!D.bushTexOn(ptNow())}],
      pickBuiltin:id=>id==='stock'?setPalm(null):null,
      none:()=>({name:'Stock GTA',sub:'The game\u2019s own palm fronds'})});
    return true; }
  /* the picked picture for the preview, 256 x 256, as the export lays it down (D.texArt: own colours over the gap shade,
     brightness, crisp alpha) */
  const TEX={key:'',art:null,url:'',busy:false,leaf:{}};
  function texKey(){ const bt=btNow(); return bt&&bt.id?D.tex.category+'/'+bt.id+'/'+D.bushTexMode(bt):''; }
  async function texLoad(){ const k=texKey(); if(!k){ TEX.key=''; TEX.art=null; TEX.url=''; return; }
    if(TEX.key===k&&(TEX.art||TEX.busy)) return; TEX.key=k; TEX.art=null; TEX.url=''; TEX.busy=true;
    const bt=btNow(), b=(window.MM&&window.MM.bridge)||window.bridge||window.mockBridge; let r=null;   /* the picker's own lookup */
    try{ r=b&&typeof b.texlib==='function'?await b.texlib('preview',{category:D.tex.category,id:bt.id,mode:D.bushTexMode(bt)}):null; }catch(e){ r=null; }
    if(TEX.key!==k) return; TEX.busy=false;
    if(!(r&&r.ok&&r.url)){ texMsg((r&&r.error)||'The bush texture could not be read for the preview. The pack still uses it.'); paintTex(); return; }
    if(r.label&&bt&&!bt.label) bt.label=r.label;
    const img=await new Promise(res=>{ const i=new Image(); i.onload=()=>res(i); i.onerror=()=>res(null); i.src=r.url; });
    if(TEX.key!==k) return;
    if(!img){ texMsg('The bush texture could not be read for the preview. The pack still uses it.'); paintTex(); return; }
    const c=document.createElement('canvas'); c.width=c.height=256; const x=c.getContext('2d'); x.drawImage(img,0,0,256,256);
    TEX.art=D.texArt(x.getImageData(0,0,256,256).data,256,256); TEX.leaf={}; TEX.url=r.url; CACHE.clear(); paintTex(); draw(); }
  const texOn=s=>!!(TEX.art&&texKey()&&TEX.key===texKey()&&!(s&&s.removeProps));
  /* Leaf card: one picture-leaf in a colour ([r,g,b] or null = its own colours), with the picture's own crisp shape */
  function leafPic(colour){ const A=TEX.art, k=JSON.stringify(colour||null); if(TEX.leaf[k]) return TEX.leaf[k];
    const S=96, c=document.createElement('canvas'); c.width=c.height=S; const x=c.getContext('2d'), d=x.createImageData(S,S), a=d.data;
    for(let y=0,i=0;y<S;y++) for(let xx=0;xx<S;xx++,i+=4){ const ai=Math.floor(y*A.H/S)*A.W+Math.floor(xx*A.W/S);
      const [r,g,b]=D.texRgb(A.lum[ai],colour,[A.own[ai*3],A.own[ai*3+1],A.own[ai*3+2]]); a[i]=r; a[i+1]=g; a[i+2]=b; a[i+3]=A.alpha[ai]; }
    x.putImageData(d,0,0); return (TEX.leaf[k]=c); }
  const TEX_REPS=7, TEX_CARDS=260;   /* preview scale: copies across a bush picture (Pattern), picture-leaves tried (Leaf card) */
  /* the bush picture with the texture on it, the way the picked style exports it: colour = [r,g,b] (Single tint / Random
     mix colour), null = the picture's own colours, or bl (Multi per bush: the colours laid across like the pack).
     Pattern: the picture, small and repeated, only where the bush picture has leaves (the game's leaf shapes stay).
     Leaf card: the game's leaves are gone and picture-shaped leaves sit where they were; stems and twigs stay. */
  function texBush(colour,bl){ const A=TEX.art; if(!A) return null; const mode=D.bushTexMode(btNow());
    const k='bush-tex|'+mode+'|'+TEX.key+'|'+JSON.stringify(colour)+'|'+JSON.stringify(bl||null);
    if(CACHE.has(k)) return CACHE.get(k);
    const base=keyed('bush-stock'); if(!base) return null;
    const c=document.createElement('canvas'); c.width=base.width||base.naturalWidth; c.height=base.height||base.naturalHeight; const x=c.getContext('2d'); x.drawImage(base,0,0);
    const d=x.getImageData(0,0,c.width,c.height), a=d.data, W=c.width, H=c.height;
    let field=null, GW=0, GH=0, grid=null, cols=null;
    if(bl&&bl.mode==='multi'){ const STEPS=12; field=D.bushField(bl.colours.length,bl.pattern,bl.seed,'preview'); GW=Math.min(96,W); GH=Math.min(96,H); grid=new Array(GW*GH); cols={};
      for(let j=0;j<GH;j++) for(let i=0;i<GW;i++){ const key=Math.round(field((i+.5)/GW,(j+.5)/GH)*STEPS); grid[j*GW+i]=key; if(!cols[key]) cols[key]=D.rampColour(bl.colours,key/STEPS); } }
    const colAt=(xx,y)=>grid?cols[grid[Math.floor(y*GH/H)*GW+Math.floor(xx*GW/W)]]:colour;
    if(mode==='leafcard'){ const leaf=new Uint8Array(W*H);
      for(let p=0,i=0;p<W*H;p++,i+=4){ if(a[i+3]&&D.leafWeight(a[i],a[i+1],a[i+2])>0.2){ leaf[p]=1; a[i+3]=0; } }
      x.putImageData(d,0,0); x.imageSmoothingQuality='high';
      D.texCards(TEX_CARDS,7).forEach((cd,n)=>{ const px=Math.min(W-1,Math.floor(cd.x*W)), py=Math.min(H-1,Math.floor(cd.y*H)); if(!leaf[py*W+px]) return;
        const s=W*0.13*cd.s; x.save(); x.translate(px,py); x.rotate(cd.a); x.filter='brightness('+(0.78+0.06*(n%5))+')'; x.drawImage(leafPic(colAt(px,py)),-s/2,-s/2,s,s); x.restore(); });
      if(CACHE.size>60) CACHE.clear(); CACHE.set(k,c); return c; }
    for(let y=0,i=0;y<H;y++){ for(let xx=0;xx<W;xx++,i+=4){ if(!a[i+3]) continue; const w=D.leafWeight(a[i],a[i+1],a[i+2]); if(w<=0) continue;
      const [u,v]=D.texUV(xx,y,W,H,TEX_REPS), ai=Math.min(A.H-1,Math.floor(v*A.H))*A.W+Math.min(A.W-1,Math.floor(u*A.W));
      const [nr,ng,nb]=D.texRgb(A.lum[ai],colAt(xx,y),[A.own[ai*3],A.own[ai*3+1],A.own[ai*3+2]]);
      const sh=Math.min(1.08,0.74+0.5*Math.max(a[i],a[i+1],a[i+2])/255);   /* the bush picture's own light and shade, kept mild */
      a[i]=Math.round(a[i]+(nr*sh-a[i])*w); a[i+1]=Math.round(a[i+1]+(ng*sh-a[i+1])*w); a[i+2]=Math.round(a[i+2]+(nb*sh-a[i+2])*w); } }
    x.putImageData(d,0,0); if(CACHE.size>60) CACHE.clear(); CACHE.set(k,c); return c; }
  function paintTex(){ const bt=btNow(), on=D.bushTexOn(bt), sw=el('trs-btex-sw'); if(!sw) return;
    const tint=texTint(), url=on&&TEX.key===texKey()?TEX.url:'';
    const own=!ST||!(ST.settings.tinted||D.bushMade(ST.settings,bushNow()));
    const fk=(on?texKey():'stock')+'|'+(url?url.length:0)+'|'+tint;
    if(sw.dataset.k!==fk){ sw.dataset.k=fk;
      sw.innerHTML=!on?'<b>GTA</b>':url?`<i style="background-color:${esc(tint)};-webkit-mask-image:url('${url}');mask-image:url('${url}')"></i>`:'<i class="tr-btex-wait"></i>'; }
    sw.classList.toggle('tr-btex-stocksw',!on); sw.dataset.choice=on?(bt.id||'png'):'stock';
    el('trs-btex-name').textContent=D.bushTexLabel(bt);
    el('trs-btex-sub').textContent=!on?'The game\u2019s own bush leaves':(bt.png?'Your own PNG':'Bushes texture library')+(own?', its own colours':', in your bush colours');
    const b=el('trs-btex-btn'); b.classList.toggle('on',on); b.dataset.choice=sw.dataset.choice;
    el('trs-btex-stock').hidden=!on;
    const stl=el('trs-btex-style'), md=D.bushTexMode(bt); if(stl){ stl.hidden=!on;
      stl.querySelectorAll('[data-btmode]').forEach(o=>{ const y=o.dataset.btmode===md; o.classList.toggle('sel',y); o.setAttribute('aria-checked',y?'true':'false'); }); }
    rowNote('trs-btex-note','bushTexture',on);
    const mt=el('trs-made-btex'); const tm=!!ST&&D.bushTexMade(ST.settings,bt); mt.textContent=tm?'Changed':''; mt.hidden=!tm; }
  const pend=new Map();      /* the last value of every setting that still has to go to the tool */
  async function set(k,v){
    pend.delete(k); pend.set(k,v); if(set.busy){ while(set.busy) await new Promise(r=>setTimeout(r,15)); if(!pend.size) return; }
    set.busy=true;
    while(pend.size){ const [key,value]=pend.entries().next().value; pend.delete(key); const a={key,value}; if(key==='removeProps'&&value===true) a.shown=warningOnScreen();
      const r=await run('set',a); if(r.ok===false) showErr(r); else edited(key); }
    set.busy=false; UI.bushNext=null; UI.texNext=undefined; UI.palmNext=undefined; UI.build=null; paint(); texLoad(); palmLoad(); draw(); }
  async function reset(part){ const r=await run('reset',part?{part}:{}); showErr(r); if(r.ok!==false) edited(part); UI.bushNext=null; UI.texNext=undefined; UI.palmNext=undefined; UI.build=null; paint(); texLoad(); palmLoad(); draw(); }
  async function readGame(){ if(UI.busy) return; UI.busy='read'; UI.pct=0; UI.msg='Reading…'; UI.err=null; paintErr(); paintPack(); const r=await run('readGame',{}); UI.busy='';
    if(r.ok===false) showErr(r); paintPack(); }
  async function build(){ if(window.MMPress){ MMPress.begin('trees'); if(UI.busy) MMPress.end('busy'); } if(UI.busy) return; UI.busy='build'; UI.pct=0; UI.msg='Starting…'; UI.build=null; UI.err=null; UI.note=''; paintErr(); paintPack();
    const r=await run('build',ST&&ST.settings.removeProps?{shown:warningOnScreen()}:{}); UI.busy='';
    if(r.ok===false) showErr(r); else { UI.build=r; if(window.MMCelebrate) MMCelebrate.exportSucceeded(r); } paintPack(); if(window.MMFail) MMFail.preflight(r,'trees',build);
    const done=root.querySelector('.tr-result'); if(done&&done.scrollIntoView) done.scrollIntoView({block:'nearest'});   /* small windows: bring "Pack ready" into view */ }
  /* t176fix 3: put the pack into FiveM's mods folder (it is moved there, never kept twice), take it out, show it in Explorer */
  async function install(){ if(UI.busy) return; UI.busy='install'; UI.pct=0; UI.msg='Putting the pack into FiveM…'; UI.err=null; UI.note=''; paintErr(); paintPack();
    const r=await run('install',{}); UI.busy='';
    if(r.ok===false) showErr(r); else { UI.build=null; UI.note=(r.installed&&r.installed.message)||''; } paintPack(); }
  async function takeOut(){ if(UI.busy) return; UI.busy='takeOut'; UI.pct=0; UI.msg='Taking the pack out of FiveM…'; UI.err=null; UI.note=''; paintErr(); paintPack();
    const r=await run('takeOut',{}); UI.busy='';
    if(r.ok===false) showErr(r); else UI.note=(r.takenOut&&r.takenOut.message)||''; paintPack(); }
  async function openFolder(){ const inst=!!(ST&&ST.install&&ST.install.installed);
    const r=await run('openFolder',{where:inst?'mods':'pack'}); if(r.ok===false) showErr(r); }
  function errText(r){ return (r.message||'Something went wrong.')+(r.code?'\nCode: '+r.code:'')+(r.detail?'\nDetail: '+r.detail:''); }
  function paintErr(){ const box=el('trs-err'); if(!box) return; const r=UI.err; box.hidden=!r; if(r) el('trs-err-t').textContent=errText(r); }
  async function copyErr(){ if(!UI.err) return; const t=errText(UI.err); let ok=false;
    try{ await navigator.clipboard.writeText(t); ok=true; }catch(e){ const r=await api.copyText(t); ok=!!(r&&r.ok); }
    const b=el('trs-err-copy'); if(b){ b.textContent=ok?'Copied':'Select and copy'; setTimeout(()=>{ b.textContent='Copy'; },1600); }
    if(!ok){ const s=window.getSelection(), rg=document.createRange(); rg.selectNodeContents(el('trs-err-t')); s.removeAllRanges(); s.addRange(rg); } }
  function paint(){
    if(!root||!ST) return; const s=ST.settings, m=ST.made, on=!!s.removeProps, W=words();
    const ti=el('trs-tint'); if(ti&&document.activeElement!==ti) ti.value=s.tint;
    const sw=el('trs-tint-sw'); sw.style.background=s.tinted?s.tint:''; sw.classList.toggle('none',!s.tinted);
    el('trs-tint-state').textContent=s.tinted?'Trees and bushes tinted':'Game colours';
    el('trs-tint-hex').textContent=s.tinted?String(s.tint).toUpperCase():'Pick a colour';
    el('trs-remove-lab').textContent=W.removeLabel; el('trs-remove-warn-t').textContent=W.removeWarning;
    const tg=el('trs-remove'); tg.classList.toggle('on',on); tg.setAttribute('aria-checked',on?'true':'false');
    const ts=el('trs-remove-state'); ts.textContent=on?'On':'Off'; ts.classList.toggle('on',on);
    rowNote('trs-tint-note','tint',s.tinted); rowNote('trs-remove-note','remove',!on); el('trs-remove-ask').hidden=!ST.removeAsk;   /* 1.8.9 */
    const sec=el('trs-sec-tint'); sec.classList.toggle('tr-gone',on);
    sec.querySelectorAll('input').forEach(x=>{ x.disabled=on; });
    D.items.forEach(i=>{ const t=el('trs-made-'+i.id); if(t){ t.textContent=m[i.id]?'Changed':''; t.hidden=!m[i.id]; } });
    paintBush(s,on); paintTex(); paintPalm();
    root.querySelectorAll('#trs-views [data-view]').forEach(b=>{ const o=b.dataset.view===UI.view; b.classList.toggle('sel',o); b.setAttribute('aria-pressed',o); });
    paintPack(); paintErr();
  }
  function paintBush(s,on){
    const B=bushNow(), multi=B.mode!=='single', bm=D.bushMade(s,B), bsec=el('trs-sec-bush'); if(!bsec) return;
    bsec.classList.toggle('tr-bgone',on); bsec.querySelectorAll('input,button').forEach(x=>{ x.disabled=on; });
    const bt=el('trs-made-bushes'); bt.textContent=bm?'Changed':''; bt.hidden=!bm;
    root.querySelectorAll('[data-bmode]').forEach(b=>{ const o=b.dataset.bmode===B.mode; b.classList.toggle('sel',o); b.setAttribute('aria-pressed',o); });
    root.querySelectorAll('[data-bpat]').forEach(b=>{ const o=b.dataset.bpat===B.pattern; b.classList.toggle('sel',o); b.setAttribute('aria-pressed',o); });
    el('trs-bush-note').textContent=B.mode==='single'?'Bushes take the Tint colour above, like the trees.':
      B.mode==='multi'?'Every bush gets all of these colours. The Tint colour above goes on the trees only.':
      'Each bush gets one of these colours, mixed across the map. The Tint colour above goes on the trees only.';
    el('trs-bush-more').hidden=!multi;
    [0,1,2].forEach(i=>{ const c=B.colours[i], inp=el('trs-bush-c'+i), sw=el('trs-bush-sw'+i);
      if(c){ if(document.activeElement!==inp) inp.value=c; sw.style.background=c; } });
    const three=B.colours.length>2; el('trs-bush-p2').hidden=!three; el('trs-bush-add').hidden=three; el('trs-bush-del').hidden=!three;
    el('trs-bush-patrow').hidden=B.mode!=='multi'; el('trs-bush-shufrow').hidden=B.mode!=='random';
    const now=B.colours.join(',').toLowerCase();
    root.querySelectorAll('[data-bcombo]').forEach(b=>{ const c=D.bushCombos.find(x=>x.id===b.dataset.bcombo), o=!!c&&c.colours.join(',').toLowerCase()===now;
      b.classList.toggle('sel',o); b.setAttribute('aria-pressed',o); });
  }
  function paintPack(){
    const c=el('trs-pack'); if(!c||!ST) return; const s=ST.settings, m=D.made(s), B=bushNow(), bm=D.bushMade(s,B), bt=btNow(), tm=D.bushTexMade(s,bt), pt=ptNow(), pm=D.bushTexMade(s,pt),
      n=D.madeCount(s)+(bm?1:0)+(tm?1:0)+(pm?1:0), N=D.items.length+2+(palmsOn()?1:0);
    const needPics=!s.removeProps&&(!!s.tinted||bm||tm||pm);
    const stale=!!(ST.lastPack&&ST.lastPack.stale), b=stale?null:UI.build;      /* 1.9.1: the last pack is not what is on screen (host.py pack_stale) */
    const row=(id,label,val)=>'<li class="'+(m[id]?'done':'')+'"><span class="tr-ck">'+(m[id]?'✓':'')+'</span><span class="tr-il">'+esc(label)+'</span><span class="tr-iv">'+esc(val)+'</span></li>';
    c.innerHTML='<div class="tr-sec-h"><h3>Your pack</h3><span class="tr-count"><b>'+n+'</b> of '+N+' made</span></div>'+
      '<ul class="trs-list trs-list-static">'+row('tint','Tint colour',m.tint?String(s.tint).toUpperCase():'Game default')+
      '<li class="'+(bm?'done':'')+'"><span class="tr-ck">'+(bm?'✓':'')+'</span><span class="tr-il">Bush colours</span><span class="tr-iv">'+esc(s.removeProps?'Bushes removed':D.bushSummary(B))+'</span></li>'+
      '<li class="'+(tm?'done':'')+'" id="trs-pack-btex"><span class="tr-ck">'+(tm?'✓':'')+'</span><span class="tr-il">Bush texture</span><span class="tr-iv">'+esc(s.removeProps&&D.bushTexOn(bt)?'Bushes removed':D.bushTexLabel(bt)+(D.bushTexOn(bt)?' \u00b7 '+D.texModes.find(m=>m.id===D.bushTexMode(bt)).label:''))+'</span></li>'+
      (!palmsOn()?'':'<li class="'+(pm?'done':'')+'" id="trs-pack-ptex"><span class="tr-ck">'+(pm?'✓':'')+'</span><span class="tr-il">Palm fronds</span><span class="tr-iv">'+esc(s.removeProps&&D.bushTexOn(pt)?'Fronds removed':D.bushTexLabel(pt))+'</span></li>')+
      row('remove','Remove',m.remove?'On':'Off')+'</ul>'+
      (needPics&&!ST.gameReady?'<div class="tr-status"><span class="tr-dot warn"></span><span>Tints start from your own game’s pictures.</span><button class="tr-b sm" id="trs-read" '+(UI.busy?'disabled':'')+'>'+(UI.busy==='read'?'<span class="tr-busy"></span> Reading…':'Read my game')+'</button></div>':'')+
      (UI.busy?'<div class="tr-prog"><div style="width:'+Math.round((UI.pct||0)*100)+'%"></div></div><p class="tr-note">'+esc(UI.msg)+'</p>':'')+
      '<div class="tr-row"><button class="tr-b big go" id="trs-build" '+(n&&!UI.busy&&(!needPics||ST.gameReady)?'':'disabled')+'>'+(UI.busy==='build'?'<span class="tr-busy"></span> Building…':'Build pack')+'</button><button class="tr-b" id="trs-resetall" '+(n&&!UI.busy?'':'disabled')+'>Reset all</button></div>'+
      (b?'<div class="tr-result"><h4>✓ Congratulations! Pack ready · pack check passed</h4><p><code>'+esc(b.file)+'</code></p>'+(b.folder?'<p class="tr-mk">Saved in <span class="tr-path">'+esc(b.folder)+'</span></p>':'')+
        (b.bushDeal?'<p class="tr-mk">Random mix: '+Object.keys(b.bushDeal).map(k=>'<span class="tr-dealsw" style="background:'+esc(k)+'"></span>'+esc(b.bushDeal[k])).join(' · ')+' bushes</p>':'')+'</div>':'')+
      (stale?'<div class="tr-status" id="trs-stale" role="status"><span class="tr-dot warn"></span><span>You changed your settings after your last pack was built. Build the pack again to get your changes in.</span></div>':'')+
      fivem(stale);
  }
  /* the pack in FiveM: shown once there is a pack to install or one is in the mods folder */
  function fivem(stale){
    const I=ST.install||{}, have=!stale&&!!(UI.build||ST.lastPack), inst=!!I.installed, busy=!!UI.busy;
    if(!have&&!inst&&!UI.note) return '';
    const label=UI.busy==='install'?'<span class="tr-busy"></span> Installing…':inst&&have?'Install the new pack':'Install into FiveM';
    return '<div class="tr-fivem" id="trs-fivem"><div class="tr-status"><span class="tr-dot '+(inst?'ok':'warn')+'"></span><span>'+
      (inst?'In FiveM: <code>'+esc(I.file)+'</code>':'Not in FiveM yet.')+'</span></div>'+
      '<div class="tr-row">'+(have?'<button class="tr-b go" id="trs-install" '+(busy?'disabled':'')+'>'+label+'</button>':'')+
      (inst?'<button class="tr-b" id="trs-takeout" '+(busy?'disabled':'')+'>'+(UI.busy==='takeOut'?'<span class="tr-busy"></span> Taking out…':'Take it out of FiveM')+'</button>':'')+
      '<button class="tr-b" id="trs-open">Open folder</button></div>'+
      (UI.note?'<p class="tr-note tr-done">'+esc(UI.note)+'</p>':'')+'</div>';
  }

  /* ------------------------------------------------------------ the tab */
  async function boot(){
    if(booting) return booting;
    /* 1.9.1: no answer yet, or a failed one, is not remembered: the next click on the tab asks again. "Off" is remembered. */
    booting=(async()=>{ if(!D) return false; const s=await connect()&&await run('state'); if(!(s&&s.ok)){ booting=null; return false; } if(!s.enabled) return false;
      if(!root) shell(); texRegister(); await loadPics(); document.documentElement.classList.add('trs-live'); texLoad(); palmLoad();
      if(window.MMBeta) window.MMBeta.tab(el('modtab-trees'));      /* Beta replaces the tab's Soon pill */
      return true; })();
    return booting;
  }
  async function sync(){
    const want=document.body.dataset.mod==='trees';
    if(!want){ if(active){ active=false; root.hidden=true; document.body.classList.remove('trs-on'); } return; }
    if(!await boot()||document.body.dataset.mod!=='trees') return;
    active=true; root.hidden=false; document.body.classList.add('trs-on');
    const desc=el('modtype-desc'); if(desc) desc.textContent='Trees & bushes for FiveM';
    paint(); draw();
  }
  /* 1.8.9: nothing of this tool runs while the loading screen is up; the tab itself still starts it at once (sync). */
  function afterStart(f){ if(document.getElementById('sl')) window.addEventListener('startuploader:hidden',()=>setTimeout(f,0),{once:true}); else f(); }
  function start(){
    new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['data-mod']});
    if(window.MM&&window.MM.hook) window.MM.hook('designLoaded',designLoaded);
    sync();
    afterStart(async()=>{ if(booting||!await connect()) return; await run('warm'); boot(); });   /* warm: loading the tool, off the window's thread */
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start); else start();
})();
