/* 1.8.9: the step from the preview to the first Build. Nineteen of the 23 trial users who never exported had used the preview.
   One quiet line under the tabs, on every tool that makes a pack, for a PC that has never had a working export. It never covers
   the preview, can be closed, comes at most once per start of the app, and is gone for good after the first working export.
   WHEN: 5 s after the first change to a design (someone who changed something wants it in the game; the pause keeps the line from
   moving in while they still drag), or after 60 s with a tool open (long enough to look around, early in a visit that lasts
   13 minutes on average for the people who left without an export).
   WHERE IT LEADS: this tool's own Build button, pressed for them when it is ready, else shown to them. Without a trial or a key it
   opens the free trial or the plans (the hooks of trial-note.js / license-ui.js).
   The host says done / group (getExportGuide) and tells the page once about the first working export (onExportGuide).
   Holdout: group "off" sees nothing, and guide.shown is still sent once, so both groups can be compared. */
'use strict';
(function(root){
const COPY={ lead:'Like what you see? ', export:'Make it a pack for your game.', trial:'Exporting is free for 2 hours.', key:'Pick a plan to put it in your game.',
  where:'Show me where', start:'Start free trial', plans:'See plans', close:'Not now',
  first:'Your first pack is done. ', installed:'Next: restart FiveM to see it in the game.', saved:'It is saved on this PC. Next: install it to FiveM.',
  folder:'Open folder', ok:'Got it' };
const AFTER_CHANGE=5, AFTER_LOOK=60;
// This tool's own Build button, and the words it is known by there.
const TARGET={ bloodfx:['#btn-export','Build pack'], tracers:['#btn-export','Build pack'], sky:['#sky-dome-install','Install to game'],
  killfx:['#kfx-install','Install to game'], sound:['#snd-build','Build pack'], trees:['#trs-build','Build pack'] };
/* What the line leads to: export, trial or key. status: MM.trialNote.status(), the same words as the pill and the line under
   Build (null until the host has sent the licence). */
function stepOf(status){ const id=status&&status.id;
  return id==='none'?'trial':id==='ended'||id==='expired'||id==='inactive'?'key':'export'; }
function due(s){ return s.changed>0?s.secs>=s.changed+AFTER_CHANGE:s.look>=AFTER_LOOK; }
const pure={COPY,AFTER_CHANGE,AFTER_LOOK,TARGET,stepOf,due};
if(typeof module!=='undefined'&&module.exports){ module.exports=pure; return; }
const MM=root.MM, doc=root.document; if(!MM||!doc) return;
const {S}=MM, $=id=>doc.getElementById(id);
const st={ready:false,done:true,group:'on',secs:0,look:0,changed:0,shown:'',over:false,sig:'',next:null};
const tool=()=>(doc.body&&doc.body.dataset.mod)||S.modType||'bloodfx';
const open=id=>{ const e=$(id); return !!(e&&!e.hidden); };
/* Not while a window is open, a build runs, or the tab is still "Coming soon". */
function room(){ const t=tool(), tab=$('modtab-'+t), soon=tab&&[...tab.querySelectorAll('.soon')].some(e=>e.getClientRects().length);
  return !!TARGET[t]&&!soon&&!S.exporting&&!open('onboard-gate')&&!open('lic-scrim')&&!doc.body.classList.contains('bp-open')&&!doc.hidden; }
function button(){ const b=doc.querySelector(TARGET[tool()][0]); return b&&!b.disabled&&(tool()==='bloodfx'||b.getClientRects().length)?b:null; }
/* this tool's Build button (or Blood FX's "Skip tracers, build now") is in view */
const near=()=>[TARGET[tool()][0]].concat(tool()==='bloodfx'?['#btn-build-now']:[]).some(q=>{ const e=doc.querySelector(q), r=e&&e.getClientRects()[0]; return !!r&&r.bottom>0&&r.top<root.innerHeight; });
const step=()=>stepOf(MM.trialNote.status());
const log=(name,s)=>MM.track(name,{tool:tool(),step:s,after_s:st.secs,group:st.group});
function say(line,act,close){ const n=$('export-guide'); if(!n) return;
  n.innerHTML=`<span class="xg-t">${line}</span>${act?`<button type="button" class="xg-go" id="export-guide-go">${act}</button>`:''}<button type="button" class="xg-x" id="export-guide-x"${close?'':` aria-label="${COPY.close}" title="${COPY.close}"`}>${close||'×'}</button>`;
  n.hidden=false; n.parentElement.classList.add('xg-on');
  if($('export-guide-go')) $('export-guide-go').onclick=go; $('export-guide-x').onclick=dismiss; }
function hide(){ st.sig=''; const n=$('export-guide'); if(n){ n.hidden=true; n.parentElement.classList.remove('xg-on'); } }
function paint(){
  if(!st.shown) return;
  if(!room()) return hide();
  const s=st.next?'next':step(), b=s==='export'&&button(), x=st.next;
  if(s==='export'&&root.MMUiPreview&&root.MMUiPreview.on()&&near()) return hide();      // UI preview: the real button is on screen
  const sig=[s,tool(),!!b,x&&x.installed].join(); if(sig===st.sig) return; st.sig=sig; st.shown=s;
  if(s==='next'){ const bar=x.tool==='bloodfx'||x.tool==='tracers';
    return say('<b>'+COPY.first+'</b>'+(x.installed?COPY.installed:COPY.saved),!x.installed&&bar?COPY.folder:'',COPY.ok); }
  say(COPY.lead+'<b>'+COPY[s]+'</b>',s==='trial'?COPY.start:s==='key'?COPY.plans:b?TARGET[tool()][1]:COPY.where); }
function dismiss(){ log('guide.dismissed',st.shown); st.shown=''; st.over=true; st.next=null; hide(); }
function press(b){ const P=root.MMPress; if(P) P.by('guide'); b.click(); if(P) P.by(''); }
function show(sel){ const b=doc.querySelector(sel); if(!b) return;
  b.scrollIntoView({block:'nearest'}); b.classList.add('xg-look'); setTimeout(()=>b.classList.remove('xg-look'),2400); }
function lead(){ const t=tool(), sel=TARGET[t][0], b=button();
  if(t==='bloodfx'){                                        // 1.8.4: Blood FX is built on the Tracers tab, with its tracers
    if(root.MMTracers) root.MMTracers.setMod('tracers');
    return setTimeout(()=>{ const x=doc.querySelector(sel); if(x&&!x.disabled&&!x.hidden) press(x); else show(sel); },60); }
  if(b) return press(b);
  if(t==='sound'){ const five=doc.querySelector('#snd-steps [data-go="5"]'); if(five&&!five.disabled) five.click(); return show(doc.querySelector(sel)?sel:'#snd-steps [data-go="5"]'); }
  show(sel); }
function go(){ const s=st.shown; log('guide.clicked',s); st.shown=''; st.over=true; hide();
  if(s==='next'){ st.next=null; return MM.bridge.openFolder&&Promise.resolve(MM.bridge.openFolder('')).catch(()=>MM.toast("Couldn't open the folder",'err')); }
  if(s==='trial'){ const b=$('btn-trial-start'); return b?b.click():MM.fire('claimTrial',{license:S.license||undefined}); }   // no button: the host named no page to start the trial on
  if(s==='key') return root.MMLicense&&root.MMLicense.openActivate(false);
  lead(); }
function tick(){
  if(!st.ready) return;
  st.secs++; if(room()) st.look++;
  if(!st.shown&&!st.done&&!st.over&&room()&&due(st)){
    const s=step(); st.over=st.group==='off'; log('guide.shown',s); if(!st.over) st.shown=s; }
  paint(); }
function changed(e){ if(e&&e.isTrusted===false) return; if(e&&e.target&&e.target.closest&&e.target.closest('dialog,[role=dialog]')) return; if(!st.changed&&st.ready) st.changed=st.secs||1; }
function first(d){ if(!d) return; st.done=true; if(st.shown) st.shown=''; hide();
  if(st.group==='off') return; st.next={tool:d.tool,installed:!!d.installed}; st.shown='next'; log('guide.shown','next'); paint(); }
async function boot(){ let r=null; try{ r=MM.bridge.getExportGuide&&await MM.bridge.getExportGuide(); }catch(e){}
  if(!r||!r.ok) return; st.done=!!r.done; st.group=r.group==='off'?'off':'on'; st.ready=true;
  MM.bridge.onExportGuide=first; }
MM.hook('init',()=>{ boot(); }); MM.hook('edit',()=>changed());
doc.addEventListener('change',changed,true);
setInterval(tick,1000);
root.MMExportGuide=Object.assign({},pure,{state:st,room,lead,tool,button,_tick:tick,_first:first,_changed:changed});
})(typeof window!=='undefined'?window:globalThis);
