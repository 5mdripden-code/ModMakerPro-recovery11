/* 1.7.6 Sound pack tool: "My sounds" library (decision 7, Jay Dec 14 2026 11:58 AM PT). An add-on for sound-tool.js:
   it only uses window.MMSoundTool (run / play / setProject / render + a hook after every render), so sound-tool.js
   needs no My-sounds code of its own.
   - Edit step: "Save to My sounds" next to Listen / Rename, with an in-app name box (default: the sound's name).
   - "My sounds (N)" button in the top bar opens a tray: name, source, length, Play, "Use for…", Rename, Delete.
   - Each saved sound drags onto the gun type tiles (Pick) and the Build checklist rows; "Use for…" has the same choices.
   - The host COPIES the saved sound into the slot (modmaker/sound/my_sounds.py), so the Build checklist ticks by itself.
   - Footsteps take a saved sound too (1.8.5; the Add a sound step already did). The host's note about it is shown then.
   The library lives in the app's user data (host side), so it is there after a restart and in every project.
   Pure logic is in L (tests/test_176_mysounds_page.js runs it under node). */
'use strict';
(function(){
  const FEET='footsteps';
  const HINT='Using a saved sound copies it into that slot, so editing it there doesn’t change the saved one.';
  const NAME_MAX=40, DRAG='application/x-mm-mysound', DRAG_TXT='mysound:';
  const L={
    HINT, FEET, NAME_MAX,
    cleanName(s,fallback){ const t=String(s==null?'':s).replace(/[\u0000-\u001f]/g,'').replace(/\s+/g,' ').trim(); return (t||String(fallback||'')).slice(0,NAME_MAX); },
    len(sec){ return (Math.round((+sec||0)*100)/100).toFixed(2)+' s'; },
    line(it){ return (it.source||'')+' · '+L.len(it.seconds); },
    /* the slots of decision 7C (each gun type, then its reload: soundadd) + the Hit / Headshot slots (decision 8);
       and Footsteps */
    targets(groups,feetLabel,hitTiles,reloadTiles){ const out=[];
      for(const g of groups||[]){ out.push({id:g.id,label:g.label,ok:true});
        for(const r of reloadTiles||[]) if(r.group===g.id) out.push({id:r.id,label:r.label,ok:true}); }
      return out.concat([{id:FEET,label:feetLabel||'Footsteps',ok:true}])
        .concat((hitTiles||[]).map(t=>({id:t.id,label:t.label,ok:true}))); },
    dragText(id){ return DRAG_TXT+id; },
    parseDrag(t){ t=String(t||''); return t.startsWith(DRAG_TXT)&&/^m[0-9a-z]{1,12}$/.test(t.slice(DRAG_TXT.length))?t.slice(DRAG_TXT.length):null; },
    countHtml(n){ return 'My sounds <b>'+(+n||0)+'</b>'; },
    usedText(name,label){ return '“'+name+'” is now on '+label+'. Editing it there won’t change your saved sound.'; },
    savedText(name){ return 'Saved “'+name+'” to My sounds.'; },
    defaultName(project,gid){ const g=project&&project.groups&&project.groups[gid]; if(!g||!g.layers||!g.layers.length) return '';
      const s=(project.sounds||[]).find(x=>x.id===g.layers[0].sound); return s?L.cleanName(s.label):''; }
  };
  if(typeof module!=='undefined'&&module.exports){ module.exports=L; return; }
  window.MMMySounds={logic:L};

  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const T=()=>window.MMSoundTool;
  const MY={items:[], loaded:false, open:false, menu:null, naming:false, renaming:null, confirm:null, busy:null};
  let lastStep=0, toastT=null;

  let mockReady=null;
  function mock(){ if(!window.MMSoundMock||window.MMSoundMock._my) return Promise.resolve();   /* browser kit only */
    return mockReady||(mockReady=new Promise(res=>{ const s=document.createElement('script'); s.src='sound/sound-mysounds-mock.js'; s.onload=s.onerror=()=>res(); document.head.appendChild(s); })); }
  async function run(a,x){ await mock(); return await T().run(a,x); }
  async function load(){ const r=await run('mySounds'); if(r&&r.ok){ MY.items=r.items||[]; MY.loaded=true;
      if(r.notes&&r.notes.length) T().showErr({ok:false,code:'my_sounds_note',message:r.notes[0],detail:r.notes.slice(1)}); }
    else T().showErr(r); paint(); }
  function st(){ return T().state()||{}; }
  function groupLabel(id){ if(id===FEET) return (st().footstepTile||{}).label||'Footsteps'; const g=(st().groups||[]).concat(st().reloadTiles||[],st().hitTiles||[]).find(x=>x.id===id); return g?g.label:id; }

  /* ------------------------------------------------------------ toast */
  function toast(msg){ const root=T().root(); if(!root) return; let t=root.querySelector('#mm-toast');
    if(!t){ t=document.createElement('div'); t.id='mm-toast'; t.setAttribute('role','status'); root.appendChild(t); }
    t.textContent=msg; t.hidden=false; clearTimeout(toastT); toastT=setTimeout(()=>{ t.hidden=true; },4200); }

  /* ------------------------------------------------------------ actions */
  async function apply(id,gid){
    const it=MY.items.find(x=>x.id===id); if(!it) return;
    MY.busy=id+'|'+gid; MY.menu=null; paint();
    const r=await run('useMySound',{id,group:gid}); MY.busy=null;
    T().showErr(r);
    if(r&&r.ok){ T().setProject(r.project); T().render(); toast(L.usedText(it.name,groupLabel(gid)));
      if(r.notes&&r.notes.length) T().showErr({ok:false,code:'note',message:r.notes[0],detail:r.notes.slice(1)}); }
    else paint();
    return r;
  }
  async function save(name){
    const gid=T().ui.group; MY.busy='save'; paint();
    const r=await run('saveMySound',{group:gid,name});
    MY.busy=null; T().showErr(r);
    if(r&&r.ok){ MY.items=r.items||[]; MY.naming=false; MY.open=true; toast(L.savedText(r.saved?r.saved.name:name)); if(r.notes&&r.notes.length) T().showErr({ok:false,code:'note',message:r.notes[0]}); }
    paint(); return r;
  }
  async function rename(id,name){ const r=await run('renameMySound',{id,name}); T().showErr(r); if(r&&r.ok){ MY.items=r.items||[]; MY.renaming=null; } paint(); }
  async function del(id){ const r=await run('deleteMySound',{id}); T().showErr(r); if(r&&r.ok){ MY.items=r.items||[]; MY.confirm=null; if(T().ui.playing==='m:'+id) T().stopAudio(); } paint(); }
  function playItem(id){ T().play('m:'+id,async()=>{ const r=await run('playMySound',{id}); T().showErr(r); return r&&r.ok?r.wav:null; }); }

  /* ------------------------------------------------------------ top bar button + tray */
  function ensure(){
    const root=T().root(); if(!root) return null;
    let b=root.querySelector('#mm-my-t');
    if(!b){ b=document.createElement('button'); b.id='mm-my-t'; b.className='sn-sb'; b.setAttribute('aria-controls','mm-my');
      const top=root.querySelector('.snd-top'), open=root.querySelector('#snd-open'); if(top) top.insertBefore(b,open||null);
      b.onclick=()=>{ MY.open=!MY.open; MY.menu=null; paint(); if(MY.open&&!MY.loaded) load(); }; }
    let p=root.querySelector('#mm-my');
    if(!p){ p=document.createElement('aside'); p.id='mm-my'; p.setAttribute('aria-label','My sounds'); root.insertBefore(p,root.querySelector('.snd-nav')); }
    return {b,p};
  }
  function item(it){
    const busy=MY.busy&&MY.busy.startsWith(it.id+'|');
    const name=MY.renaming===it.id
      ?`<form class="mm-ren" data-ren="${esc(it.id)}"><input class="mm-in" maxlength="${NAME_MAX}" value="${esc(it.name)}" aria-label="New name"><button class="sn-sb sm go" type="submit">Save</button><button class="sn-sb sm" type="button" data-rencancel>Cancel</button></form>`
      :`<div class="mm-ln"><span class="mm-grip" aria-hidden="true">⠿</span><b title="${esc(it.name)}">${esc(it.name)}</b></div>`;
    const menu=MY.menu===it.id?`<div class="mm-menu" role="menu" aria-label="Use for">${L.targets(st().groups,groupLabel(FEET),st().hitTiles,st().reloadTiles).map(t=>`<button class="sn-sb sm" role="menuitem" data-apply="${esc(it.id)}|${esc(t.id)}">${esc(t.label)}</button>`).join('')}</div>`:'';
    const conf=MY.confirm===it.id?`<div class="mm-confirm"><span>Delete “${esc(it.name)}”? Slots already using it keep their copy.</span><button class="sn-sb sm mm-danger" data-delyes="${esc(it.id)}">Delete</button><button class="sn-sb sm" data-delno>Keep</button></div>`:'';
    return `<div class="mm-li${busy?' mm-busy':''}" draggable="${MY.renaming===it.id?'false':'true'}" data-my="${esc(it.id)}">${name}
      <small class="mm-src">${esc(L.line(it))}</small>
      <div class="mm-acts"><button class="sn-sb sm mm-play" data-play="m:${esc(it.id)}" data-label="▶" aria-label="Play" title="Play">▶</button><button class="sn-sb sm${MY.menu===it.id?' go':''}" data-use="${esc(it.id)}" aria-haspopup="menu" aria-expanded="${MY.menu===it.id}">${busy?'<span class="sn-busy"></span>':'Use for…'}</button><button class="sn-link" data-rename="${esc(it.id)}">Rename</button><button class="sn-link" data-del="${esc(it.id)}">Delete</button></div>${menu}${conf}</div>`;
  }
  function paint(){
    const e=ensure(); if(!e) return; const {b,p}=e;
    b.innerHTML=L.countHtml(MY.items.length); b.classList.toggle('on',MY.open); T().root().classList.toggle('mm-open',MY.open); b.setAttribute('aria-expanded',String(MY.open));
    p.hidden=!MY.open; if(!MY.open){ p.innerHTML=''; return; }
    const list=MY.items.length?MY.items.map(item).join(''):'<p class="mm-empty">Nothing saved yet. Open a sound in Edit and press “Save to My sounds”.</p>';
    p.innerHTML=`<div class="mm-h"><b>My sounds</b><span class="mm-sub">Saved on this PC, in every project</span><button class="mm-x" id="mm-my-x" aria-label="Close">×</button></div>
      <p class="sn-note mm-lead">Drag a sound onto a slot (a gun group, Footsteps or Headshot), or use “Use for…”.</p>
      <div class="mm-grid">${list}</div><p class="sn-note mm-hint">${esc(HINT)}</p>`;
    p.querySelector('#mm-my-x').onclick=()=>{ MY.open=false; MY.menu=null; paint(); };
    p.querySelectorAll('[data-play]').forEach(x=>x.onclick=()=>playItem(x.dataset.play.slice(2)));
    p.querySelectorAll('[data-use]').forEach(x=>x.onclick=()=>{ MY.menu=MY.menu===x.dataset.use?null:x.dataset.use; MY.confirm=null; paint(); });
    p.querySelectorAll('[data-apply]').forEach(x=>x.onclick=()=>{ const [id,g]=x.dataset.apply.split('|'); apply(id,g); });
    p.querySelectorAll('[data-rename]').forEach(x=>x.onclick=()=>{ MY.renaming=x.dataset.rename; MY.menu=null; MY.confirm=null; paint(); const i=p.querySelector('.mm-ren .mm-in'); if(i){ i.focus(); i.select(); } });
    p.querySelectorAll('[data-rencancel]').forEach(x=>x.onclick=()=>{ MY.renaming=null; paint(); });
    p.querySelectorAll('form[data-ren]').forEach(f=>{ f.onsubmit=ev=>{ ev.preventDefault(); const v=L.cleanName(f.querySelector('input').value); if(v) rename(f.dataset.ren,v); };
      f.querySelector('input').onkeydown=ev=>{ if(ev.key==='Escape'){ MY.renaming=null; paint(); } }; });
    p.querySelectorAll('[data-del]').forEach(x=>x.onclick=()=>{ MY.confirm=x.dataset.del; MY.menu=null; paint(); });
    p.querySelectorAll('[data-delno]').forEach(x=>x.onclick=()=>{ MY.confirm=null; paint(); });
    p.querySelectorAll('[data-delyes]').forEach(x=>x.onclick=()=>del(x.dataset.delyes));
    p.querySelectorAll('.mm-li[draggable="true"]').forEach(li=>{
      li.addEventListener('dragstart',ev=>{ ev.dataTransfer.setData(DRAG,li.dataset.my); ev.dataTransfer.setData('text/plain',L.dragText(li.dataset.my)); ev.dataTransfer.effectAllowed='copy'; li.classList.add('mm-drag'); dragState(true); });
      li.addEventListener('dragend',()=>{ li.classList.remove('mm-drag'); dragState(false); }); });
    const pl=T().ui.playing; p.querySelectorAll('[data-play]').forEach(x=>{ const on=x.dataset.play===pl; x.classList.toggle('go',on); x.innerHTML=on?'■ Stop':x.dataset.label; });
  }

  /* ------------------------------------------------------------ drop targets: Pick tiles + Build checklist rows */
  function targetsIn(card,step){
    const out=[];
    if(step===1) card.querySelectorAll('[data-g]').forEach(x=>out.push([x,x.dataset.g]));
    if(step===5) card.querySelectorAll('.sn-crow').forEach(x=>{ const e=x.querySelector('[data-edit]'); if(e) out.push([x,e.dataset.edit]); });
    return out;
  }
  function dragState(on,over){
    const root=T().root(); if(!root) return;
    root.classList.toggle('mm-dragging',!!on);
    root.querySelectorAll('[data-mm-target]').forEach(x=>x.classList.toggle('mm-over',!!on&&x.dataset.mmTarget===over));
  }
  function wireTargets(card,step){
    for(const [node,gid] of targetsIn(card,step)){
      node.dataset.mmTarget=gid; node.classList.add('mm-can');
      if(!node.querySelector('.mm-drop')){ const tag=document.createElement('span'); tag.className='mm-drop'; tag.setAttribute('aria-hidden','true'); tag.textContent='Drop to use'; node.appendChild(tag); }
      const has=ev=>{ const ty=[...(ev.dataTransfer&&ev.dataTransfer.types||[])]; return ty.includes(DRAG)||ty.includes('text/plain'); };
      node.addEventListener('dragover',ev=>{ if(!has(ev)) return; ev.preventDefault(); ev.dataTransfer.dropEffect='copy'; dragState(true,gid); });
      node.addEventListener('dragleave',ev=>{ if(!node.contains(ev.relatedTarget)) node.classList.remove('mm-over'); });
      node.addEventListener('drop',ev=>{ if(!has(ev)) return; ev.preventDefault(); dragState(false);
        const id=ev.dataTransfer.getData(DRAG)||L.parseDrag(ev.dataTransfer.getData('text/plain')); if(!id) return;
        apply(id,gid); });
    }
  }

  /* ------------------------------------------------------------ Edit step: Save to My sounds + in-app name box */
  function wireEdit(card){
    const ren=card.querySelector('#snd-rename'), row=ren?ren.parentNode:card.querySelector('#snd-to-listen')&&card.querySelector('#snd-to-listen').parentNode;
    if(!row||row.querySelector('#mm-save')) return;
    const b=document.createElement('button'); b.id='mm-save'; b.className='sn-sb'; b.textContent='Save to My sounds';
    row.insertBefore(b,ren||null);
    const box=document.createElement('form'); box.id='mm-name'; box.className='mm-namebox'; box.hidden=!MY.naming;
    box.innerHTML=`<label for="mm-name-in">Name this sound</label><input id="mm-name-in" class="mm-in" maxlength="${NAME_MAX}" autocomplete="off"><button class="sn-sb sm go" type="submit" id="mm-name-ok">Save</button><button class="sn-sb sm" type="button" id="mm-name-x">Cancel</button><small>Saved with every setting, both layers too. Find it under My sounds.</small>`;
    row.parentNode.insertBefore(box,row.nextSibling);
    const inp=box.querySelector('input'), def=()=>L.defaultName(st().project,T().ui.group)||'My sound';
    const show=on=>{ MY.naming=on; box.hidden=!on; b.classList.toggle('go',on); if(on){ inp.value=def(); inp.focus(); inp.select(); } };
    b.onclick=()=>show(!MY.naming);
    box.querySelector('#mm-name-x').onclick=()=>show(false);
    inp.onkeydown=ev=>{ if(ev.key==='Escape'){ ev.preventDefault(); show(false); } };
    box.onsubmit=async ev=>{ ev.preventDefault(); const ok=box.querySelector('#mm-name-ok'); ok.disabled=true; ok.innerHTML='<span class="sn-busy"></span>';
      const r=await save(L.cleanName(inp.value,def())); ok.disabled=false; ok.textContent='Save'; if(r&&r.ok) show(false); };
    if(MY.naming){ inp.value=def(); }
  }

  /* ------------------------------------------------------------ hook */
  function onRender(step,card){
    if(step!==3) MY.naming=false;
    if(!MY.loaded&&lastStep===0) load();
    lastStep=step;
    if(step===3) wireEdit(card);
    wireTargets(card,step);
    paint();
  }
  function start(){ if(!window.MMSoundTool||!window.MMSoundTool.hooks) return setTimeout(start,100); window.MMSoundTool.hooks.push(onRender);
    window.MMMySounds.apply=apply; window.MMMySounds.state=MY; window.MMMySounds.paint=paint; window.MMMySounds.dragState=dragState; }
  start();
})();
