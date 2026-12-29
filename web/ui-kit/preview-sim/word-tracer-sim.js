/* ModMaker preview: the 1.7.6 word tracer (Jay's mockup, Dec 14 2026: WORD, glowing tracer line, WORD ... in Bold condensed / Chrome /
   Neon outline, Short / Medium / Long). The previews draw the EXPORT'S OWN picture: the host draws the word with the same
   tools/tracer_word.py render_word the pack is made from (modmaker/word_tracer_preview.py, bridge getWordTracerPicture) and sends the
   tracer cell (column 4 of the picture, the pack's layout: the last row is the gun end) as a PNG. tracer-look-sim.js picture() puts that
   cell in place of its own drawing and adds the same gun-end taper the export adds (taperCell), so preview and export share one layout.
   Until the cell is here (0.3-1.5 s the first time a look is drawn), or where there is no host (the kit page), the previews keep their own
   drawing of the word.
   A word's request field is tracer_ui.word_field: "NEB" in the default look (Bold condensed, Medium), else "NEB|chrome|long"; + "|plain"
   (Glow Off / a dark colour: the export's "wordplain" picture, no soft glow) makes the key.
   API (window.MMWordTracer): field(word, style, spacing), split(field), key(field, plain), request(field, plain), image(field, plain) ->
   the decoded cell (an Image) or null (asked for), waiting(field, plain), answer(field, plain) -> the host's answer (info: repeats, cap_px
   ...), problem(field, plain) -> why it could not be drawn (copyable text) or null, onReady(fn(key)). */
(function(){
'use strict';
const STYLES=['condensed','chrome','neon'], SPACINGS=['short','medium','long'], DEF_STYLE='condensed', DEF_SPACING='medium';
const pics={}, pending={}, failed={}, subs=[];
let hooked=null;
function field(word,style,spacing){ const st=STYLES.indexOf(style)>=0?style:DEF_STYLE, sp=SPACINGS.indexOf(spacing)>=0?spacing:DEF_SPACING; word=String(word==null?'':word);
  return st===DEF_STYLE&&sp===DEF_SPACING?word:word+'|'+st+'|'+sp; }
function split(f){ const p=String(f==null?'':f).split('|'); return {word:p[0]||'',style:STYLES.indexOf(p[1])>=0?p[1]:DEF_STYLE,spacing:SPACINGS.indexOf(p[2])>=0?p[2]:DEF_SPACING}; }
function key(f,plain){ const s=split(f); return field(s.word,s.style,s.spacing)+(plain?'|plain':''); }
function bridge(){ const MM=window.MM, br=MM&&MM.bridge; return br&&typeof br.getWordTracerPicture==='function'?br:null; }
function tell(k){ subs.slice().forEach(fn=>{ try{ fn(k); }catch(e){} }); }
function fail(k,why){ delete pending[k]; failed[k]=String(why||'The word tracer preview could not be drawn.'); }
function take(a){ if(!a||typeof a.key!=='string') return; const k=a.key;
  if(!(a.ok&&typeof a.cell==='string'&&a.cell.indexOf('data:image/png;base64,')===0)){ fail(k,a&&(a.error||a.code)); return; }
  if(typeof Image!=='function'){ delete pending[k]; pics[k]={answer:a,img:null}; tell(k); return; } /* no picture decoder (node checks) */
  const im=new Image(); im.onload=()=>{ delete pending[k]; pics[k]={answer:a,img:im}; tell(k); }; im.onerror=()=>fail(k,'The word tracer picture could not be read.'); im.src=a.cell; }
function hook(br){ if(hooked===br) return; hooked=br; const prev=br.onWordTracerPicture; /* the answer to a pending request (app.js connects the host's event to this) */
  br.onWordTracerPicture=a=>{ take(a); if(typeof prev==='function'&&prev!==br.onWordTracerPicture) try{ prev(a); }catch(e){} }; }
function request(f,plain){ const k=key(f,plain); if(pics[k]||pending[k]||failed[k]||!split(f).word) return k; const br=bridge(); if(!br){ failed[k]='no host'; return k; }
  hook(br); pending[k]=1; const s=split(f);
  Promise.resolve().then(()=>br.getWordTracerPicture({word:s.word,style:s.style,spacing:s.spacing,plain:!!plain}))
    .then(a=>{ if(a&&a.ok&&a.pending) return; if(a&&a.ok&&a.cell) take(a); else fail(k,a&&(a.error||a.code)); })
    .catch(e=>fail(k,e&&e.message||e));
  return k; }
function image(f,plain){ const p=pics[key(f,plain)]; if(p&&p.img) return p.img; request(f,plain); return null; }
function waiting(f,plain){ return !!pending[key(f,plain)]; }
function answer(f,plain){ const p=pics[key(f,plain)]; return p?p.answer:null; }
function problem(f,plain){ return failed[key(f,plain)]||null; }
function onReady(fn){ if(typeof fn==='function') subs.push(fn); }
window.MMWordTracer={STYLES,SPACINGS,DEF_STYLE,DEF_SPACING,field,split,key,request,image,waiting,answer,problem,onReady,take};
})();
