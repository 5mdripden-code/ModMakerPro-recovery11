/* ModMaker UI kit: a new Name Tag picture shows at once (1.8.1 QA).
   Before, an uploaded PNG stayed invisible in the sim until a motion was clicked: the upload only redrew the current
   frame, and when the preview was paused or the hit had already played out no tag particle was alive to draw it.
   Clicking a motion replayed the hit, so the tag appeared then. Now app.js (bridge.onSign) asks plan() what a fresh
   upload needs: the tag on (the host already turns it on; the page follows), the default motion when the design has
   none, and a replay of the hit so the new tag is drawn straight away.
   Pure functions, no DOM: tests/test_181_sign_upload.mjs runs them under node --test. */
'use strict';
(function(root){
const SOURCES=['upload','ai'];        // the buyer's own picture (pick, drop, sign maker); not a loaded design or a typed text
function key(s){ return s?String(s.rawUrl||'')+'|'+String(s.cutoutUrl||'')+'|'+String(s.name||''):''; }
/* true for a picture the buyer just added: an upload source, not the example, and not the same picture again
   (a background removal or an undo keeps rawUrl and name, so it is not a new upload) */
function isNewUpload(info,prev){
  if(!info||info.example||!SOURCES.includes(String(info.source||''))) return false;
  if(!(info.rawUrl||info.cutoutUrl)) return false;
  if(!prev) return true;
  return String(prev.rawUrl||'')!==String(info.rawUrl||'')||String(prev.name||'')!==String(info.name||'');
}
/* the motion to pre-select, or null to keep the current one. items = LOGO_MOTIONS.items, def = LOGO_MOTIONS.default.
   A host tag-move (Sway, Heartbeat, …) is a motion too, so it is kept. */
function motionFor(params,items,def){
  params=params||{}; items=Array.isArray(items)?items:[];
  const move=params['tag-move'];
  if(move&&move!=='none'&&items.some(i=>i&&i.host&&i.id===move)) return null;
  const cur=params['sign-motion'];
  if(cur&&items.some(i=>i&&!i.host&&i.id===cur&&i.ready!==false)) return null;
  const first=items.find(i=>i&&!i.host&&i.ready!==false);
  const want=def&&items.some(i=>i&&i.id===def&&!i.host)?def:(first?first.id:'rise');
  return want===cur?null:want;
}
/* what the page does for this onSign: {show:false} or {show:true, params:{key:value to set}, replay:true} */
function plan(info,prev,params,items,def){
  if(!isNewUpload(info,prev)) return {show:false};
  if(info.opened) return {show:true,params:{},replay:true};   // it came with a saved design: its own switch and motion stay
  const set={};
  if((params||{})['sign-on']!==true) set['sign-on']=true;
  const m=motionFor(params,items,def); if(m) set['sign-motion']=m;
  return {show:true,params:set,replay:true};
}
const api={isNewUpload,motionFor,plan,SOURCES};
root.MMSignUpload=api;
if(typeof module!=='undefined'&&module.exports) module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
