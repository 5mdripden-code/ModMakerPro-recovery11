/* The customer's own GIF, MP4 or WebM as the animated name tag above the head (modmaker/anim_tag_clip.py): one more source inside
   Animated in the Name tag step, Text | Your clip. anim-nametag.js draws it there and hands over every answer of the host (take).
   The host cuts the clip into 16 pictures; the card's picture and the preview are the ones a typed name uses.
   Nothing is drawn unless the host has it on. Public: window.MMTagClip = {take, on, chosen, row, body, hush}. */
'use strict';
(function(){
const MAX=30*1024*1024, ASK=300, ANSWER=60000;      // MAX = bfx_flipbook_sheet.MAX_ONE
const TOO_LARGE='That file is too big (30 MB at most).', ONE='Choose one GIF or clip.', FAILED='That clip could not be added. Try again.';
let api=null, info=null, tag=null, error='', busy=false, stopped=false, step='', open=false, was='';
const TIMES=[['1','1× (Play once)'],['2','2×'],['3','3×'],['4','Fast loop (4×)']];      // anim_tag_clip.py PLAYS: rounds while the tag is there
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const params=()=>(window.MM&&window.MM.S&&window.MM.S.params)||{};
const draw=()=>{ if(api&&api.render) api.render(); };
const chosen=()=>!!info&&(open||info.source==='clip');
const seg=(label,attr,rows,cur)=>`<span class="bfx-seg" role="group" aria-label="${label}">${rows.map(([id,text])=>
  `<button type="button" ${attr}="${id}" aria-pressed="${id===cur}" class="${id===cur?'on':''}">${text}</button>`).join('')}</span>`;
function row(){ return info?`<div class="bfx-row"><span class="bfx-lab">Source</span>${seg('What the name tag plays','data-tc-source',[['text','Text'],['clip','Your clip']],chosen()?'clip':'text')}</div>`:''; }
/* o.zone: the step has one drop zone for every kind of file (ui-preview-tag.js), so none is drawn here */
function body(o){
  const zone=!!(o&&o.zone), coming=zone&&!!window.MMUiPreviewTag&&!!window.MMUiPreviewTag.reading(); let h='';      // coming: a file was dropped and is about to be read
  if(info.playing&&tag&&tag.playing&&tag.sheetUrl&&tag.cols===6)
    h+=`<div class="an-live an-six" role="img" aria-label="Your clip as the name tag" style="--an-t:${(16/(+tag.fps||12)).toFixed(3)}s;background-image:url('${esc(tag.sheetUrl)}')"></div>`;
  if(info.solid&&!busy) h+=`<div class="bfx-row"><span class="bfx-lab">Background</span>${seg('Background','data-tc-back',[['off','Off'],['black','Remove black'],['green','Remove green']],info.back)}</div>`;
  if(info.playing&&info.plays&&!busy) h+=`<div class="bfx-row"><span class="bfx-lab">Playback</span>${seg('How often it plays','data-tc-plays',TIMES,String(info.plays))}</div>`;
  if(info.note&&!busy) h+=info.playing?`<div class="bfx-cap" role="status">${esc(info.note)}</div>`:`<div class="bfx-why" role="alert">${esc(info.note)}</div>`;
  if(busy) h+=`<div class="bfx-row bfx-busy"><span class="bfx-cap" role="status">${esc(step||'Reading the pictures…')}</span><button type="button" class="link" data-tc-stop="1">Stop</button></div>`;
  else if(zone) h+=coming?'<div class="bfx-cap" role="status">Reading the pictures…</div>':info.playing?'':'<div class="bfx-cap" role="status">Drop a GIF, MP4 or WebM above, up to 5 minutes.</div>';
  else h+='<div class="bfx-up"><div class="drop dz" data-tc-drop="1" role="button" tabindex="0" aria-label="Upload GIF or clip"><span class="dz-t"><b>Upload GIF or clip</b><small>GIF, MP4 or WebM, up to 5 minutes</small></span></div></div>';
  return h+'<div class="bfx-cap">Only use clips you have the rights to.</div>'+(error?`<div class="bfx-why" role="alert">${esc(error)}</div>`:''); }
/* what Undo puts back: the tag as it was right before the clip landed. bfxfb-mode only so that Undo leaves the pieces alone (bfx-flipbook.js missing) */
function before(){ const p=params(), out={};
  [['tagname-mode','still'],['tagclip-source','text'],['tagclip-made',''],['tagclip-back','off'],['sign-on',false],['bfxfb-mode',null]].forEach(([k,rest])=>{ const v=p[k]==null?rest:p[k]; if(v!==null) out[k]=v; });
  return out; }
/* the tag of this design: while it is the same, Your clip stays open */
const mine=()=>JSON.stringify(before())+(params()['tagname-made']||'');
const bridge=a=>window.MM.bridge.animatedTagClip(a), within=(p,ms)=>window.MMBfxFlipbook.within(p,ms);
function stop(){ stopped=true; try{ Promise.resolve(bridge({do:'stop'})).catch(()=>{}); }catch(e){} }
async function run(ask, wait){          // true = the clip is the tag now. wait: the file window may stay open for as long as it takes
  if(busy) return false; busy=true; stopped=false; error=''; step=''; draw();
  let r=null, prev=before();
  try{
    r=await (wait?ask():within(ask(),ANSWER));
    if(stopped&&r&&r.working) stop();   // pressed before the app had begun
    while(r&&r.working){
      if((r.text||'')!==step){ step=r.text||''; draw(); }
      await new Promise(go=>setTimeout(go,ASK));
      prev=before(); r=await within(bridge({do:'state'}),ANSWER); }
  }catch(e){ r=(e&&e.data)||null; if(!r) stop(); }        // app.js turns a refusal into an error that carries it
  busy=false; step='';
  const landed=!!r&&r.ok!==false&&!r.cancelled&&!r.stale;
  if(!r||r.ok===false) error=(r&&(r.error||r.reason))||FAILED;
  else if(landed&&window.MM.pushHistory) window.MM.pushHistory({kind:'all',prev});
  await window.MMBfxFlipbook.refresh(); draw(); return landed; }
const read=f=>new Promise((ok,no)=>{ const rd=new FileReader(); rd.onload=()=>ok({name:f.name,dataUrl:String(rd.result||'')}); rd.onerror=no; rd.readAsDataURL(f); });
function add(list){
  const files=[...(list||[])]; if(!files.length||busy) return;
  error=files.length>1?ONE:(files[0].size||0)>MAX?TOO_LARGE:'';
  if(error) return draw();
  return run(async()=>{ const got=await read(files[0]); return stopped?{ok:true,cancelled:true}:bridge({do:'add',files:[got]}); }); }
async function source(to){
  if(busy||(to==='clip')===chosen()) return;
  error=''; open=to==='clip'; was=mine();
  if(open&&!info.made) return draw();       // nothing to play yet: the typed name stays the tag, so Undo of the first clip gets it back
  if(info.source!==to&&api&&api.writeKey) await api.writeKey('tagclip-source',to);
  await window.MMBfxFlipbook.refresh(); draw(); }
async function plays(n){ error=''; if(api&&api.writeKey) await api.writeKey('tagclip-plays',n); await window.MMBfxFlipbook.refresh(); draw(); }
const at=(e,sel)=>{ const t=info&&e.target&&e.target.closest?e.target.closest(sel):null; return t&&t.closest('#bfx')?t:null; };
function onClick(e){
  const b=at(e,'[data-tc-source],[data-tc-drop],[data-tc-stop],[data-tc-back],[data-tc-plays]'), d=b&&b.dataset;
  if(!d||!(d.tcSource||d.tcDrop||d.tcStop||d.tcBack||d.tcPlays)) return;
  e.preventDefault(); e.stopPropagation();
  if(d.tcStop) return void stop();
  if(busy) return;
  if(d.tcSource) return void source(d.tcSource);
  if(d.tcPlays) return void (+d.tcPlays!==info.plays&&plays(+d.tcPlays));
  if(d.tcDrop) return void run(()=>bridge({do:'pick'}),true);
  if(d.tcBack!==info.back) run(()=>bridge({do:'back',how:d.tcBack})); }
function onKey(e){ if((e.key==='Enter'||e.key===' ')&&at(e,'[data-tc-drop]')){ e.preventDefault(); run(()=>bridge({do:'pick'}),true); } }
function onDrag(e){ const z=at(e,'[data-tc-drop]');
  document.querySelectorAll('[data-tc-drop].over').forEach(x=>{ if(x!==z||e.type==='drop') x.classList.remove('over'); });
  if(!z||!z.dataset.tcDrop) return; e.preventDefault();
  if(e.type!=='drop'){ z.classList.add('over'); return; }
  e.stopPropagation(); add(e.dataTransfer&&e.dataTransfer.files); }
if(typeof document!=='undefined'&&document.addEventListener){
  document.addEventListener('click',onClick,true); document.addEventListener('keydown',onKey,true);
  ['dragenter','dragover','drop'].forEach(t=>document.addEventListener(t,onDrag,true)); }
function take(next, over, a){ api=a||api; info=next; tag=over; open=open&&!!next&&!next.made&&mine()===was; }
window.MMTagClip={take, on:()=>!!info, chosen, row, body, add, source, problem:()=>error, hush:()=>{ if(!busy) error=''; }};
})();
