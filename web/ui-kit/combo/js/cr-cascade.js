/* 1.3.0 RC1d: Headshot layers as a step-by-step path inside Blood FX (Jay, 2026-11-05):
   Add effect -> pick its preset -> only the knobs that effect has. Locked knobs stay hidden. */
(function(){var D=CR_DATA,B=window.bridge,K='mm.combo.cascade',cs={step:'home',id:null};
try{cs=JSON.parse(sessionStorage.getItem(K)||'null')||cs}catch(e){}
function save(){try{sessionStorage.setItem(K,JSON.stringify(cs))}catch(e){}}
function lay(id){return D.layers.find(function(L){return L.id===id})}
function esc(t){return String(t).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function adjustable(L){return L.knobs.filter(function(n){return n.type!=='lock'})}
/* presets for ONE effect: proven default + each distinct tuning used in the test recipes */
function presetsFor(L){var out=[{id:'default',name:'Proven default',k:{}}],seen={'{}':1};
 D.recipes.forEach(function(r){var o=r.layers[L.id];if(!o)return;var key=JSON.stringify(o);if(seen[key])return;seen[key]=1;
  out.push({id:'r:'+r.id,name:r.name.replace(/\s*\(.*\)$/,''),k:o})});
 L.knobs.forEach(function(n){if(n.type==='seg')n.opts.forEach(function(v){if(v===n.def)return;var o={};o[n.id]=v;var key=JSON.stringify(o);if(seen[key])return;seen[key]=1;out.push({id:'s:'+n.id+':'+v,name:v,k:o,untested:/not tested/i.test(n.hint||'')})})});
 return out}
function summary(L,s){return adjustable(L).slice(0,2).map(function(n){return n.l+' '+s.k[n.id]+(n.unit&&n.type!=='color'?' '+n.unit:'')}).join(' · ')}
function home(){var st=B.getLayerStack(),b=B.checkPackBudget(),on=D.layers.filter(function(L){return st[L.id].on}),left=D.layers.filter(function(L){return !st[L.id].on});
 var h='<div class="cc cc-home" data-step="home">';
 if(!on.length)h+='<div class="cc-empty">No headshot layers yet. Your Blood FX pack exports as normal.</div>';
 else h+='<div class="cc-list">'+on.map(function(L){return '<div class="cc-row" data-cc="edit" data-id="'+L.id+'"><b>'+L.name+'</b><span class="dim">'+esc(summary(L,st[L.id]))+'</span><span class="sp"></span><span class="bdg cost">'+(L.cost?'+'+L.cost:'0')+'</span><button class="btn sm" data-cc="edit" data-id="'+L.id+'">Edit</button><button class="btn sm cc-x" data-cc="remove" data-id="'+L.id+'" title="Remove">✕</button></div>'}).join('')+'</div>';
 if(left.length)h+='<button class="btn pri cc-add" data-cc="pick">+ Add effect</button> <span class="dim">'+(D.budget-b.used)+' of '+D.budget+' pts left</span>';
 return h+'</div>'}
function pick(){var st=B.getLayerStack(),b=B.checkPackBudget();
 var h='<div class="cc" data-step="pick"><div class="cc-h">1 · Choose an effect <span class="dim">'+(D.budget-b.used)+' pts left</span></div><div class="cc-list">';
 D.layers.forEach(function(L){if(st[L.id].on)return;var c=CR_RULES.canEnable(D,st,L.id);
  h+='<button class="cc-opt'+(c.ok?'':' grey')+'" data-cc="type" data-id="'+L.id+'"'+(c.ok?'':' disabled title="'+esc(c.reason)+'"')+'><b>'+L.name+'</b><span class="bdg cost">'+(L.cost?L.cost+' pt'+(L.cost>1?'s':''):'free')+'</span>'+(c.ok?'':'<small class="why">'+esc(c.reason)+'</small>')+'</button>'});
 return h+'</div><button class="btn sm" data-cc="home">Cancel</button></div>'}
function preset(){var L=lay(cs.id),ps=presetsFor(L);
 var h='<div class="cc" data-step="preset"><div class="cc-h">2 · '+L.name+' — pick a starting look</div><div class="cc-list">';
 ps.forEach(function(p){h+='<button class="cc-opt" data-cc="preset" data-p="'+esc(p.id)+'"><b>'+esc(p.name)+'</b>'+(p.untested?'<span class="bdg warn">not filmed yet</span>':'')+'</button>'});
 if(adjustable(L).length)h+='<button class="cc-opt" data-cc="preset" data-p="custom"><b>Custom</b><span class="dim">start from default, set it yourself</span></button>';
 return h+'</div><button class="btn sm" data-cc="pick">Back</button></div>'}
function knobs(knob){var L=lay(cs.id),s=B.getLayerStack()[L.id],ks=adjustable(L);
 var h='<div class="cc" data-step="knobs"><div class="cc-h">3 · '+L.name+' — adjust</div>';
 if(!ks.length)h+='<div class="cc-empty">This effect has nothing to adjust. It is added as it is.</div>';
 else h+=ks.map(function(n){return knob(L,{id:n.id,l:n.l,type:n.type,opts:n.opts,min:n.min,max:n.max,step:n.step,unit:n.unit},s.k[n.id],false)}).join('');
 if(L.id==='color_morph')h+='<div class="mb" style="background:linear-gradient(90deg,'+s.k.start+' 0%,'+s.k.end+' '+(s.k.morph_time*100)+'%,'+s.k.end+')"></div>';
 return h+'<div class="tabs"><button class="btn sm" data-cc="presetback" data-id="'+L.id+'">Presets</button><button class="btn sm cc-x" data-cc="remove" data-id="'+L.id+'">Remove</button><span class="sp"></span><button class="btn pri sm" data-cc="home">Done</button></div></div>'}
function render(knob){if(cs.id&&!lay(cs.id))cs={step:'home',id:null};
 if(cs.step==='knobs'&&!B.getLayerStack()[cs.id].on)cs.step='home';
 return cs.step==='pick'?pick():cs.step==='preset'?preset():cs.step==='knobs'?knobs(knob):home()}
function act(t){var a=t.dataset.cc,id=t.dataset.id,msg=null;
 if(a==='home'||a==='pick')cs={step:a,id:null};
 else if(a==='type'){var L=lay(id);cs={step:presetsFor(L).length>1||adjustable(L).length?'preset':'knobs',id:id};if(cs.step==='knobs'){var r=B.updateLayer(id,{on:true});if(!r.ok){msg=r.reason;cs={step:'pick',id:null}}}}
 else if(a==='presetback')cs={step:'preset',id:id};
 else if(a==='preset'){var L2=lay(cs.id),p=presetsFor(L2).find(function(x){return x.id===t.dataset.p})||{k:{}},k={};
  L2.knobs.forEach(function(n){k[n.id]=p.k[n.id]!==undefined?p.k[n.id]:n.def});
  var was=B.getLayerStack()[cs.id].on,r2=was?{ok:true}:B.updateLayer(cs.id,{on:true});
  if(!r2.ok){msg=r2.reason;cs={step:'pick',id:null}}else{B.updateLayer(cs.id,{k:k});cs.step='knobs'}}
 else if(a==='edit')cs={step:'knobs',id:id};
 else if(a==='remove'){B.updateLayer(id,{on:false});cs={step:'home',id:null}}
 save();return msg}
window.CR_CASCADE={render:render,act:act,state:function(){return cs},presetsFor:function(id){return presetsFor(lay(id))}};})();
