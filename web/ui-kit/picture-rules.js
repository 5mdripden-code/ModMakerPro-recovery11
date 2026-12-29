/* My picture: Amount, count, size and size variety for the preview and the simulator.
   The export computes the same numbers in modmaker/kitparams.py (_picture_amount, picture_count,
   _picture_metres, picture_spread) and modmaker/picture_rule.py (size_band). Change them together;
   tests/test_picture_rules.py runs both and compares.
   Amount only sets how many copies (8 at 100, 24 at 300). It never changes their size.
   Opacity does not apply: the picture draws solid, like the proven ref-17 skull. */
'use strict';
(function(G){
  const num=(v,d)=>{ const n=+v; return Number.isFinite(n)?n:d; };
  const AMOUNT_MAX=300, COUNT_MAX=24, SPREAD_MIN=0.15, SPREAD_MAX=0.6, VAR_MAX=0.9, WHD_MIN=0.1, WHD_MAX=3.2;
  function amount(P){
    P=P||{};
    if(P['wizard-burst']!=null) return num(P['wizard-burst'],0);
    const saved=P['glitter-amount']!=null?num(P['glitter-amount'],0):0;
    return saved>0?saved:100;
  }
  function count(P){ const a=amount(P); if(!(a>0)) return 0; return Math.min(COUNT_MAX,Math.max(1,Math.round(8*Math.min(AMOUNT_MAX,a)/100))); }
  function metres(P){ const c=(window.MM_CONTROLS||{})['particle-size']||{min:0.1,max:0.8,default:0.3}; // controls.json, as the export
    return Math.min(c.max,Math.max(c.min,num((P||{})['particle-size'],c.default))); }
  function spread(P){ const v=Math.min(VAR_MAX,Math.max(0,num((P||{})['particle-size-var'],0))); return Math.round((SPREAD_MIN+(SPREAD_MAX-SPREAD_MIN)*(v/VAR_MAX))*1e4)/1e4; }
  // As exported: killfx writes the band at its 0.25 m floor, then the host scales smaller pictures down (picture_size_scale).
  function band(P){ const m=metres(P), s=spread(P), cli=Math.max(0.25,m), f=m/cli; return [Math.max(WHD_MIN,cli*(1-s))*f, Math.min(WHD_MAX,cli*(1+s))*f]; }
  G.MMPicture={amount,count,metres,spread,band,AMOUNT_MAX,COUNT_MAX,SPREAD_MIN,SPREAD_MAX};
})(typeof window!=='undefined'?window:globalThis);
