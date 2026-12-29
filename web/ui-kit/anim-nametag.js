/* Animated name tag (modmaker/anim_nametag.py): type a name, pick a font, a color and a look. Two places, one editor:
   - the "Name tag" tile in Confetti's Animation part (bfx-flipbook.js draws it there). The host hands the pictures to the same
     animation as dropped pictures, so Speed, Loop | Play once, On | Off and the preview are the ones already there.
   - the kill name tag above the head (modmaker/anim_nametag_tag.py): Still | Animated at the top of the Name tag step
     (bloodfx-builder.js draws it there). It hovers where the still tag does; the preview gets it through tag-flipbook-sim.js.
   Nothing is drawn unless the host has it on. bfx-flipbook.js gives every getPluginInfo() answer to take().
   Public: window.MMAnimNametag = {take, html, tag, lost, hush}. */
'use strict';
(function(){
const PAUSE=700, ANSWER=40000, NO_NAME='Type a name first.', FAILED='The name tag could not be made. Try again.';
let api=null;
const M=()=>window.MM||null;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const flat=()=>{ const t=document.getElementById('sign-text'); return t&&t.value?t.value.trim():''; };    // the name typed for the flat tag

/* a redraw replaces the fields: the one being typed in keeps its place */
function held(){
  const a=document.activeElement, k=a&&a.dataset&&a.dataset.anKey; if(!k) return ()=>{};
  const at=k==='text'?[a.selectionStart,a.selectionEnd]:null, where=a.dataset.anAt?`[data-an-at="${a.dataset.anAt}"]`:':not([data-an-at])';
  return ()=>{ const n=document.querySelector(`[data-an-key="${k}"]${where}`); if(!n||n===document.activeElement) return;
    n.focus({preventScroll:true}); if(at) n.setSelectionRange(at[0],at[1]); }; }
function draw(){ const back=held(); if(api&&api.render) api.render(); back(); }

/* one editor. place '' = Confetti, 'tag' = above the head */
function editorOf(place){
  let info=null, book=null, draft={}, error='', busy=false, again=false, done='', timer=0;
  const mine=place?` data-an-at="${place}"`:'';
  const want=()=>{ const v=k=>k in draft?draft[k]:info[k]; return {text:String(v('text')).trim(), font:v('font'), color:v('color'), preset:v('preset')}; };
  function live(){          // the finished animation, large enough to read: the picture the preview and the pack use
    if(!info.playing||!book||!book.sheetUrl||!book.active||book.frames!==16||book.cols!==book.rows||book.cols!==4&&book.cols!==6) return '';
    return `<div class="an-live${book.cols===6?' an-six':''}${book.play==='once'?' an-once':''}" role="img" aria-label="Your animated name tag" style="--an-t:${(16/(+book.fps||12)).toFixed(3)}s;background-image:url('${esc(book.sheetUrl)}')"></div>`; }
  function body(){
    const w=want(), look=info.presets.find(p=>p.id===w.preset)||info.presets[0], text='text' in draft?draft.text:info.text;
    let h=live();
    h+=`<div class="bfx-row"><span class="bfx-lab">Name</span><input class="field an-name" data-an-key="text"${mine} maxlength="${+info.max||16}" value="${esc(text)}" placeholder="Your name" spellcheck="false" autocomplete="off" aria-label="Name on the animated tag"></div>`;
    h+=`<div class="bfx-row"><span class="bfx-lab">Font</span><select class="field an-font" data-an-key="font"${mine} aria-label="Font">${info.fonts.map(f=>`<option value="${esc(f.id)}"${f.id===w.font?' selected':''}>${esc(f.label)}</option>`).join('')}</select></div>`;
    h+=`<div class="bfx-row"><span class="bfx-lab">Color</span><label class="bfx-cin"><input type="color" data-an-key="color"${mine} value="${esc(String(w.color).toLowerCase())}" aria-label="Name tag color"${look.own?' disabled':''}></label></div>`;
    h+=`<div class="an-looks" role="radiogroup" aria-label="Look">${info.presets.map(p=>`<button type="button" role="radio" data-an-preset="${esc(p.id)}"${mine} aria-checked="${p.id===w.preset}" class="${p.id===w.preset?'on':''}">${esc(p.label)}</button>`).join('')}</div>`;
    if(look.own) h+=`<div class="bfx-cap">${esc(look.label)} has its own colors.</div>`;
    if(look.id==='typewriter') h+=`<div class="bfx-cap">It types the name letter by letter and keeps it.${place?'':' On Loop it starts over.'}</div>`;
    if(!info.playing&&w.text&&!busy) h+=`<div class="bfx-row"><button type="button" class="btn sm" data-an-make="1"${mine}>Use this name tag</button></div>`;
    h+=busy?'<div class="bfx-cap" role="status">Making your name tag…</div>':'';
    return h+(error?`<div class="bfx-why" role="alert">${esc(error)}</div>`:''); }
  async function make(){
    clearTimeout(timer); timer=0;
    if(!info) return;
    if(busy){ again=true; return; }
    const w=want(), key=JSON.stringify(w);
    if(!w.text){ error=NO_NAME; draw(); return; }
    if(key===done) return;
    busy=true; error=''; draw();
    let r=null; try{ r=await window.MMBfxFlipbook.within(M().bridge.makeAnimatedNametag(place?Object.assign({place},w):w), ANSWER); }catch(e){ r=(e&&e.data)||null; }
    busy=false;
    if(!r||r.ok===false) error=(r&&(r.error||r.reason))||FAILED;
    else if(!r.stale){ done=key; if(!place&&r.still&&window.MMTextureLib&&window.MMTextureLib.given) window.MMTextureLib.given('confetti', r.still.url, r.still.name, r.still.path); }
    if(again){ again=false; return make(); }
    if(error) return draw();
    self.open=true; if(!place&&window.MMLibraryPicker) window.MMLibraryPicker.made();
    await window.MMBfxFlipbook.refresh();
    if(info&&JSON.stringify(want())===key) draft={}; }          // the host knows it now (a loaded design or Undo shows through again)
  const self={open:false, live, body, make, info:()=>info, lost:()=>!!(book&&book.mode==='on'&&book.note),
    say(text){ error=text; },
    prefill(){ if(!info.text&&!draft.text&&flat()) draft.text=flat().slice(0,+info.max||16); },
    typed:()=>!!(info&&want().text),
    take(next, pictures){
      const was=info; info=next||null; book=pictures||null;
      if(was&&was.playing&&!(info&&info.playing)) done=''; },      // other pictures took its place
    pick(preset){ draft.preset=preset; if(!want().text){ error=NO_NAME; return draw(); } draw(); make(); },
    again(){ done=''; return make(); },
    input(t, now){
      draft[t.dataset.anKey]=t.dataset.anKey==='color'?String(t.value).toUpperCase():t.value;
      clearTimeout(timer);
      if(now) return void make();
      if(t.dataset.anKey==='text'&&want().text) timer=setTimeout(make,PAUSE); } };     // a redraw would close the color picker
  return self; }
const cut=editorOf(''), tag=editorOf('tag'), of=el=>el.dataset.anAt==='tag'?tag:cut;

function html(){
  const info=cut.info(); if(!info) return '';
  const shown=cut.open||info.playing||!!lost();
  return `<div class="an-tile${shown?' open':''}" data-an="1"><button type="button" class="an-head" data-an-open="1" aria-expanded="${shown}"><b>Name tag</b><small>Type a name and pick a look</small></button>`+
    (shown?`<div class="an-body">${cut.body()}</div>`:'')+'</div>'; }

/* a name that came with a design from another PC: its pictures are not here, and it can be made again */
function lost(){ const info=cut.info(), made=((M()&&M().S&&M().S.params)||{})['animtag-made'];
  return info&&!info.playing&&info.text&&made&&cut.lost()?'This name tag is not on this PC yet. Press Use this name tag to make it.':''; }

/* a clip of the customer's own in place of a typed name (anim-tag-clip.js): null unless the host has it on */
const clip=()=>window.MMTagClip&&window.MMTagClip.on()?window.MMTagClip:null;
/* the kill name tag: null = not in this build; animated = it takes the place of "Your tag" (the still picture) */
function tagHtml(){
  const info=tag.info(); if(!info) return null;
  const animated=info.mode==='animated'||tag.open, b=(id,label)=>`<button type="button" data-an-mode="${id}" aria-pressed="${(id==='animated')===animated}" class="${(id==='animated')===animated?'on':''}">${label}</button>`;
  const h=`<div class="bfx-sec an-over" data-an="tag"><div class="bfx-row"><span class="bfx-lab">Picture</span><span class="bfx-seg" role="group" aria-label="Name tag picture">${b('still','Still')}${b('animated','Animated <small>Beta</small>')}</span></div>`+
    (animated?`<div class="an-body">${clip()?clip().row():''}${clip()&&clip().chosen()?clip().body():tag.body()}</div>`:'')+'</div>';
  return {animated, html:h}; }
async function setMode(mode){
  const info=tag.info(); tag.say('');
  tag.open=mode==='animated';
  if(tag.open&&!(clip()&&clip().chosen())) tag.prefill();
  if(info.mode!==mode&&api&&api.writeKey) await api.writeKey('tagname-mode',mode);
  if(tag.open&&!info.playing&&tag.typed()&&!(clip()&&clip().chosen())) return tag.again();
  await window.MMBfxFlipbook.refresh(); }

let shown='';
function take(r, a){      // every answer of the host, right before bfx-flipbook.js draws
  api=a||api;
  const on=r&&r.on||{}, over=on.animNametagTag===true&&r.animNametagTag||null, sim=window.MMTagFlipbookSim;
  cut.take(on.animNametag===true&&r.animNametag, r&&r.bfxFlipbook);
  tag.take(over, over&&Object.assign({active:true},over));
  if(window.MMTagClip) window.MMTagClip.take(over&&on.animatedTagClip===true&&r.animatedTagClip||null, over, api);
  if(over&&over.mode==='still') tag.open=false;
  if(sim&&sim.setHover){ sim.setHover(over);
    const now=over&&over.playing?over.sheetUrl:'', m=M(); if(now!==shown){ shown=now; if(m&&m.replay) Promise.resolve(m.replay()).catch(()=>{}); } }
  if(typeof document!=='undefined') Promise.resolve().then(held()); }

const at=(e,sel)=>{ const t=e.target&&e.target.closest?e.target.closest(sel):null; return t&&t.closest('#bfx')?t:null; };
function onClick(e){
  const b=at(e,'[data-an-open],[data-an-preset],[data-an-make],[data-an-mode]'); if(!b) return;
  const d=b.dataset, ed=d.anMode?tag:of(b), info=ed.info(); if(!info) return;
  e.preventDefault(); e.stopPropagation();
  if(d.anMode) return void setMode(d.anMode);
  if(d.anPreset) return void ed.pick(d.anPreset);
  if(d.anMake) return void ed.again();
  if(info.playing) return;                    // it stays open while it plays: Off is the switch above
  ed.open=!ed.open; ed.say(''); if(ed.open) ed.prefill();
  draw(); }
function onInput(e){
  const t=at(e,'[data-an-key]'); if(!t||!t.dataset.anKey||!of(t).info()) return;
  e.stopPropagation(); of(t).input(t, e.type==='change'); }
function onKey(e){ const t=e.key==='Enter'&&at(e,'[data-an-key="text"]'); if(t){ e.preventDefault(); of(t).make(); } }
if(typeof document!=='undefined'&&document.addEventListener){
  document.addEventListener('click',onClick,true); document.addEventListener('keydown',onKey,true);
  ['input','change'].forEach(t=>document.addEventListener(t,onInput,true)); }
/* the Library (library-picker.js). start: the editor opens; with a name already typed the tag is made. false = it waits for a name. */
async function start(place){
  const ed=place==='tag'?tag:cut, info=ed.info(); if(!info) return false;
  if(place==='tag'){ await setMode('animated'); return ed.typed(); }
  ed.say(''); ed.open=true; ed.prefill();
  if(!ed.typed()) return false;
  await ed.again(); return true; }
/* the UI preview's step (ui-preview-tag.js): 'clip' = the customer's clip, 'old' = the picture of a typed name, 'text' = both sources */
function part(what){ const c=clip(), wrap=h=>`<div class="bfx-sec an-over" data-an="tag"><div class="an-body">${h}</div></div>`;
  return wrap(what==='old'?tag.live():what==='clip'?c.body({zone:true}):(c?c.row():'')+(c&&c.chosen()?c.body({zone:true}):tag.body())); }
const panel=place=>{ const ed=place==='tag'?tag:cut; return ed.info()?`<div class="bfx-sec an-over" data-an="lib"><div class="an-body">${ed.body()}</div></div>`:''; };
window.MMAnimNametag={take, html, tag:tagHtml, start, panel, part, setMode, info:place=>(place==='tag'?tag:cut).info(), lost, hush:()=>{ cut.say(''); tag.say(''); if(clip()) clip().hush(); }, close(){ cut.open=false; cut.say(''); }};
})();
