/* File drops: each zone owns its own hit. The page must not treat a Particle PNG drop as a logo.
   resolveDrop(targetChain, pointChain) — chains run from the node under the pointer up to the document.
   A chain entry is {id, cls, i}. Pointer wins over event.target, which is often the logo zone after a
   drag crossed the window. A hit anywhere in #sec-sprites is a particle drop, never a logo. */
(function(root, factory){
  const api=factory();
  if(typeof module==='object'&&module.exports) module.exports=api;
  root.MMDrop=api;
})(typeof window!=='undefined'?window:globalThis, function(){
  function classes(n){ return String((n&&n.cls)||'').split(/\s+/).filter(Boolean); }
  function zoneFromChain(chain){
    let inSprites=false, sign=false, sawSlot=false, slot=null;
    for(const n of chain||[]){
      const cls=classes(n);
      if(cls.indexOf('xs-drop')>=0||cls.indexOf('xs-card')>=0){
        sawSlot=true;
        if(slot==null&&n.i!=null&&n.i!==''&&!isNaN(+n.i)) slot=+n.i;
      }
      if(n.id==='sec-sprites') inSprites=true;
      if(n.id==='sign-src-upload') sign=true;
    }
    if(sawSlot||inSprites) return {kind:'sprite', slot:sawSlot?slot:null, idle:!sawSlot};
    if(sign) return {kind:'sign', slot:null, idle:false};
    return {kind:null, slot:null, idle:true};
  }
  function resolveDrop(targetChain, pointChain){
    const pointed=zoneFromChain(pointChain);
    if(pointed.kind) return pointed;
    return zoneFromChain(targetChain);
  }
  function chainFromElement(el){
    const chain=[];
    let n=el&&el.nodeType===3?el.parentElement:el;
    for(;n;n=n.parentElement){
      chain.push({id:n.id||'', cls:typeof n.className==='string'?n.className:'', i:n.dataset&&n.dataset.i!=null&&n.dataset.i!==''?+n.dataset.i:null});
    }
    return chain;
  }
  return {zoneFromChain, resolveDrop, chainFromElement};
});
