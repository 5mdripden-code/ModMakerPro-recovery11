/* Glow layers add light. Flash, Glitter and Sparks draw additive (RGB_soft, BlendSet 1), so black adds nothing and
   is invisible in game. A colour whose brightest channel is under FLOOR is lifted to FLOOR, keeping its hue
   (pure black becomes a dark grey). modmaker/visibility.py lifts the export the same way; change them together.
   Smoke, the name tag and My picture are alpha-blended, so dark colours stay as picked there. */
'use strict';
(function(G){
  const FLOOR=0.35, ADDITIVE=['flash','glitter','sparks'];
  const hex2=n=>Math.max(0,Math.min(255,Math.round(n))).toString(16).padStart(2,'0').toUpperCase();
  function parse(h){ h=String(h||'').replace('#',''); if(!/^[0-9a-f]{6}$/i.test(h)) return null; const n=parseInt(h,16); return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]; }
  function lift(hex){
    const c=parse(hex); if(!c) return {hex:hex, changed:false};
    const m=Math.max(c[0],c[1],c[2]);
    if(m>=FLOOR-1e-9) return {hex:'#'+c.map(v=>hex2(v*255)).join(''), changed:false};
    const out=m<=1/255?[FLOOR,FLOOR,FLOOR]:c.map(v=>v*FLOOR/m);
    return {hex:'#'+out.map(v=>hex2(v*255)).join(''), changed:true};
  }
  function tooDark(hex){ const c=parse(hex); return !!c&&Math.max(c[0],c[1],c[2])<FLOOR-1e-9; }
  const NOTE='Black does not glow in game. This layer adds light, so it exports a little brighter.';
  G.MMVisibility={FLOOR,ADDITIVE,lift,tooDark,NOTE};
})(typeof window!=='undefined'?window:globalThis);
