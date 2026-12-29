/* 1.3.0 Combo Controls: the page's window.bridge inside the app (same slots as the design kit's mock-bridge.js).
   Calls answer at once (cr-ui.js is synchronous) using cr-rules.js, the same rules as modmaker/combo.py.
   The app (combo-tab.js -> QWebChannel "combo") gets every change by postMessage and re-checks it in Python;
   the export is built by Python, never here. State survives view changes in sessionStorage. */
(function(){var D=CR_DATA,R=CR_RULES,KEY='mm.combo.v1',st=null,last=[],restored=false,embed=window.parent!==window;
function post(m){if(!embed)return;try{m.src='mm-combo';window.parent.postMessage(m,'*')}catch(e){}}
function lay(id){return D.layers.find(function(x){return x.id===id})}
function ok(n,v){if(n.type==='seg')return n.opts.indexOf(v)>=0;if(n.type==='color')return/^#[0-9A-Fa-f]{6}$/.test(String(v));if(n.type==='lock')return false;return isFinite(+v)}
function norm(s){var b=R.fromRecipe(D,{layers:{}}).st;Object.keys(b).forEach(function(id){var o=s&&s[id];if(!o)return;b[id].on=!!o.on;
 lay(id).knobs.forEach(function(n){var v=o.k&&o.k[n.id];if(v!==undefined&&ok(n,v))b[id].k[n.id]=n.type==='color'?String(v).toUpperCase():R.clamp(n,v)})});
 while(R.total(D,b)>D.budget){var on=D.layers.filter(function(L){return b[L.id].on&&L.cost>0});b[on[on.length-1].id].on=false}return b}
function addCustom(list){(list||[]).forEach(function(r){if(r&&r.id&&!D.recipes.some(function(x){return x.id===r.id}))D.recipes.push({id:r.id,name:r.name||r.id,layers:r.layers||{},custom:true})})}
function save(){try{sessionStorage.setItem(KEY,JSON.stringify({st:st,refused:last,custom:D.recipes.filter(function(r){return r.custom})}))}catch(e){}post({type:'combo.stack',stack:st})}
(function init(){var h=/#init=(.*)$/.exec(location.hash),saved=null;
 if(h){try{var o=JSON.parse(decodeURIComponent(h[1]));addCustom(o.custom);if(o.stack&&Object.keys(o.stack).some(function(k){return o.stack[k]&&o.stack[k].on})){st=norm(o.stack);restored=true}}catch(e){}
  try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}}
 if(!st){try{saved=JSON.parse(sessionStorage.getItem(KEY)||'null')}catch(e){}
  if(saved&&saved.st){st=norm(saved.st);last=saved.refused||[];addCustom(saved.custom);restored=true}}
 if(!st)st=R.fromRecipe(D,{layers:{}}).st})();
window.CR_RESTORED=restored;
window.bridge={
 loadRecipe:function(json){var rec;try{rec=typeof json==='string'?JSON.parse(json):json}catch(e){return{ok:false,error:'Not a recipe file (bad JSON)'}}
  if(!rec||typeof rec.layers!=='object')return{ok:false,error:'Not a recipe file (no layers)'};var unknown=Object.keys(rec.layers).filter(function(id){return!lay(id)});
  var r=R.fromRecipe(D,{layers:Object.keys(rec.layers).reduce(function(a,id){if(lay(id))a[id]=rec.layers[id]||{};return a},{})});st=norm(r.st);
  Object.keys(rec.layers).forEach(function(id){if(r.st[id]&&r.st[id].on&&!st[id].on)r.refused.push({id:id,reason:lay(id).name+' over budget'})});
  last=r.refused.concat(unknown.map(function(id){return{id:id,reason:'unknown layer '+id}}));save();return{ok:true,refused:last,name:rec.name||''}},
 applyPreset:function(id){var r=D.recipes.find(function(x){return x.id===id});return r?this.loadRecipe(r):{ok:false,error:'no preset '+id}},
 getLayerStack:function(){return JSON.parse(JSON.stringify(st))},
 updateLayer:function(id,patch){var L=lay(id);if(!L)return{ok:false,reason:'unknown layer '+id};patch=patch||{};
  if(patch.on===true){var c=R.canEnable(D,st,id);if(!c.ok)return{ok:false,reason:c.reason}}
  if('on'in patch)st[id].on=!!patch.on;Object.keys(patch.k||{}).forEach(function(k){var n=L.knobs.find(function(x){return x.id===k});
   if(n&&ok(n,patch.k[k]))st[id].k[k]=n.type==='color'?String(patch.k[k]).toUpperCase():R.clamp(n,patch.k[k])});last=[];save();return{ok:true}},
 checkPackBudget:function(){var t=R.total(D,st);return{used:t,max:D.budget,ok:t<=D.budget,refused:last}},
 exportPack:function(name,saveAsPreset){if(!embed)return{ok:false,error:'Open Combo Controls inside ModMaker Pro to export.'};
  post({type:'combo.export',name:String(name||''),saveAsPreset:!!saveAsPreset,stack:st});return{ok:true,pending:true}},
 addCustom:addCustom,post:post};
if(embed)post({type:'combo.ready'});})();
