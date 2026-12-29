(function(g){var R={
 total:function(D,st){return D.layers.reduce(function(s,L){return s+(st[L.id]&&st[L.id].on?L.cost:0)},0)},
 canEnable:function(D,st,id){var L=D.layers.find(function(x){return x.id===id});var t=R.total(D,st);
  if(L&&L.cut)return{ok:false,reason:L.cut};if(st[id]&&st[id].on)return{ok:true};if(t+L.cost>D.budget)return{ok:false,reason:L.name+" needs "+L.cost+" pts — only "+(D.budget-t)+" left of "+D.budget};return{ok:true}},
 fromRecipe:function(D,rec){var st={};D.layers.forEach(function(L){var o=rec.layers[L.id];var k={};L.knobs.forEach(function(n){k[n.id]=(o&&o[n.id]!==undefined)?o[n.id]:n.def});st[L.id]={on:false,k:k}});
  var refused=[];D.layers.forEach(function(L){if(!rec.layers[L.id])return;var c=R.canEnable(D,st,L.id);if(c.ok)st[L.id].on=true;else refused.push({id:L.id,reason:c.reason})});return{st:st,refused:refused}},
 clamp:function(n,v){if(n.type)return v;return Math.min(n.max,Math.max(n.min,+v))}};
g.CR_RULES=R;if(typeof module!=="undefined")module.exports=R})(this);
