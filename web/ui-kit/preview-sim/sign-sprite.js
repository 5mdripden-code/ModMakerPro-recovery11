/* Which texture the live preview draws for a name-tag sprite.
   The real-fx export always includes a URL for the shipped ptfx_sp_sign
   (the StreamProofed default). That URL used to win, so an upload never
   reached the preview. A user image replaces it. No upload keeps the
   exported default. The trial watermark (particle rule sp_tag,
   texture ptfx_sp_tag) is not a sign rule and is never this sprite. */
'use strict';
(function(root){
  // flip: the animated name tag (tag-flipbook-sim.js flipFor): its cells in one picture, built by the host from the upload.
  function choose(texture, signSrc, flip){
    texture=texture||{};
    const key=texture.key||texture.name||'';
    const signRole=texture.role==='sign'||key==='sign';
    if(signRole&&flip&&flip.sheetUrl) return {key:'sign-fb:'+flip.sheetUrl.length+':'+flip.frames,
      hint:{src:flip.sheetUrl, grid:{cols:flip.cols, rows:flip.rows}}, user:true, signRole:true};
    if(signRole&&signSrc) return {key:'sign', hint:{src:signSrc}, user:true, signRole:true};
    // No upload: no name tag picture. The shipped ptfx_sp_sign is the StreamProofed placeholder and never stands in.
    if(signRole) return null;
    const hint=texture.src?{src:texture.src, grid:texture.grid}:(texture.grid?{grid:texture.grid}:null);
    if(hint&&texture.img) hint.img=texture.img;   // already loaded (textures.js get)
    if(hint&&texture.mask!=null&&/^(tl:|lib:ptfx_sp_lib_(png|flashpng))/.test(String(key))) hint.mask=!!texture.mask; // 1.8.8: and Your PNG, tinted from its light and dark as the export does (a library shape is a white mask already)
    // 1.8.1 texlib looks (tl:): tintable = brightness mask, fixed colour = the picture
    return {key:key, hint:hint, user:false, signRole:signRole};
  }
  const api={choose:choose};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  if(root) root.MMSimSign=api;
})(typeof window!=='undefined'?window:null);
