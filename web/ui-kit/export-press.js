/* 1.8.9: one press of Build / Export, from the click to its ending (modmaker/export_press.py is the other half).
   begin() runs at the click, before any check; the host gets export.press at once. When the page itself stops the press (no key,
   the trial ended, the name window closed, nothing to export), end(code) says why. Everything after the bridge call is the host's:
   it ends the press with the build's own result, and it ignores an end() for a press it already has. Codes only, never text.
   The buckets (access_gate / user_friction / app_error) are decided in one place, the table in export_press.py. */
'use strict';
(function(){
let P=null, from='';
function id(){ const a=new Uint8Array(6); (window.crypto||crypto).getRandomValues(a); return Array.from(a,b=>b.toString(16).padStart(2,'0')).join(''); }
function track(name,props){ const M=window.MM; if(M&&typeof M.track==='function') M.track(name,props); }
/* tool: bloodfx, tracers, sky, killfx, sound, trees, fps. how: button (default), retry, resume (the export a gate had stopped), guide */
function begin(tool,kind,how){ const press=id(); P={press,tool:tool||'bloodfx'}; how=how||from||'button'; from='';
  track('export.press',{press,tool:P.tool,kind:kind||P.tool,how}); return press; }
function ensure(tool,kind,how){ return P?P.press:begin(tool,kind,how); }
function end(code){ if(!P) return; const press=P.press; P=null; track('export.outcome',{press,code:code||'other'}); }
function sent(){ P=null; }                                  // the bridge call is next: the host ends this press
function barTool(){ const M=window.MM, k=M&&M.barKind?M.barKind():null; return k&&k.req==='tracers'?'tracers':'bloodfx'; }
// Which gate stopped it: the beforeExport hook of license-ui.js says so itself.
function gate(){ return (window.MMLicense&&window.MMLicense.stopCode&&window.MMLicense.stopCode())||'license_required'; }
// The two Build buttons of Blood FX and Tracers. Registered before build-progress.js and export-v2.js, so it runs before their checks.
window.addEventListener('click',e=>{ const b=e.target&&e.target.closest&&e.target.closest('#btn-export,#btn-export-again'); if(b&&!b.disabled) begin(barTool()); },true);
window.MMPress={begin,ensure,end,sent,gate,barTool,open:()=>!!P,by:h=>{ from=h||''; }};
})();
