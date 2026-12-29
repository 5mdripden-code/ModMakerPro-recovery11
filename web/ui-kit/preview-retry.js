/* After the one-time template copy, the page that started on the simple preview asks for the real rules. */
(function(){
  function attach(app){
    const S=app&&app.S, bridge=app&&app.bridge, local=app&&app.preview;
    if(!window.MMRealFx||!bridge||typeof bridge.getPreviewEffects!=='function') return {ok:false,reason:'no-bridge'};
    S.caps=S.caps||{};
    S.caps.previewEffects=true;
    let fx=app.realFx||null;
    const created=!fx;
    if(!fx){
      fx=window.MMRealFx.create({bridge,caps:S.caps,stage:app.stage||null,onChange:app.onChange||function(){},debounceMs:100,whileUpdating:'patch'});
      if(app.setRealFx) app.setRealFx(fx);
      if(local&&typeof local.setRealFx==='function') local.setRealFx(fx);
    } else if(typeof fx.reload==='function'){
      fx.reload('setup');
    }
    if(local&&typeof local.dirty==='function') local.dirty();
    return {ok:true,created,fx};
  }
  window.MMPreviewRetry={attach};
})();
