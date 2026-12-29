/* Six template events. Same names as modmaker/event_budget.py.
   Pictures are not added. The export fails when the set is not these six. */
'use strict';
(function(root){
const CAP=6;
// The template effect is these six events. A design may use up to 7 events; 8 or more crashes the game.
const DESIGN_CAP=7;
const TEMPLATE=['sp_flash','sp_smoke_big','sp_smoke','sp_sparks','sp_glitter','sp_sign'];
const DROP=[];
function natural(){ return TEMPLATE.slice(); }
function plan(names){
  names=names||[];
  const seen={};
  names.forEach(function(name){ if(name) seen[name]=1; });
  const keys=Object.keys(seen);
  const ok=names.length===CAP && keys.length===CAP && TEMPLATE.every(function(name){ return seen[name]; });
  if(!ok) return {ok:false,count:names.length,cap:CAP,natural:names.length,kept:names.slice(),dropped:[],refusedKeep:[],risky:false,
    label:'Layers '+names.length+'/'+CAP,
    error:'This effect must stay at the template\'s 6 events (flash, both smokes, sparks, glitter and the sign).'};
  return {ok:true,count:CAP,cap:CAP,natural:names.length,kept:TEMPLATE.slice(),dropped:[],refusedKeep:[],risky:false,label:'Layers 6/6',error:''};
}
function assess(){ return plan(natural()); }
const api={CAP:CAP,DESIGN_CAP:DESIGN_CAP,DROP:DROP,TEMPLATE:TEMPLATE,natural:natural,plan:plan,assess:assess};
root.MMEventBudget=api;
if(typeof module!=='undefined'&&module.exports) module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
