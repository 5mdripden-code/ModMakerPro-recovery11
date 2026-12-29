/* 1.9.3 Shards (modmaker/shards.py): the card in the Primary step, in the order and with the parts of the Marbles and Confetti cards:
   Color, Texture, Movement (the same motion tiles), Size and Amount, and the rest under More. Every number comes from window.MM_SHARDS
   (shards-data.js, generated). Writes go through the builder (writeKey / writeMany, setParam), so Undo, saving and the layer limit
   know it. The live sim draws it (preview-sim/shards-sim.js). Nothing here shows while the host does not offer the effect.
   Public: window.MMShards = {init, html}. */
'use strict';
(function(){
const ON='hs-shards', k=x=>ON+'-'+x, S=()=>window.MM_SHARDS||null;
let api=null;
const P=()=>(window.MM&&MM.S&&MM.S.params)||{}, UP=()=>window.MMUiPreview&&MMUiPreview.on()?window.MMUiPreview:null;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const val=x=>{ const v=P()[k(x)]; return v==null||v===''?S().defaults[k(x)]:v; };
/* the slider limits, where the builder looks for every card's */
function limits(){ const s=S(), B=window.MM_HEADSHOT&&(MM_HEADSHOT.builder=MM_HEADSHOT.builder||{}); if(!s||!B) return;
  B.safe=B.safe||{}; B.units=B.units||{};
  Object.keys(s.ranges).forEach(key=>{ B.safe[key]={min:s.ranges[key][0],max:s.ranges[key][1],def:s.defaults[key],step:s.steps[key]}; B.units[key]=s.units[key]; }); }
function colours(){ const one=val('colour'), two=val('colour2'), mode=one?(two?'two':'one'):'own';
  const box=(key,hex,label)=>`<button type="button" class="bfx-sw bfx-colour" data-cw data-box="${key}" data-boxes="${key}" data-hexv="${esc(hex)}" aria-label="${label}" title="${label}" style="background:${esc(hex)}"></button>`;
  const seg=[['own','Natural'],['one','One color'],['two','Two colors']].map(([id,lb])=>`<button type="button" role="radio" aria-checked="${id===mode}" class="${id===mode?'on':''}" data-shards="paint" data-shards-val="${id}">${lb}</button>`).join('');
  return `<div class="bfx-colours" data-colour-card="shards"><div class="bfx-row"><span class="bfx-lab">Color</span><span class="bfx-seg" role="radiogroup" aria-label="Color">${seg}</span></div>`
    +(mode==='own'?'':box(k('colour'),one,mode==='two'?'Color 1':'Color'))+(mode==='two'?box(k('colour2'),two,'Color 2')+'<div class="bfx-cap">Each piece gets its own mix of the two.</div>':'')+'</div>'; }
function textures(){ const s=S(), now=val('texture'), hex=val('colour'), tint=hex?'-tint':'';
  const paint=src=>hex?`<i class="shard-paint" style="background:${esc(hex)};-webkit-mask-image:url('${src}');mask-image:url('${src}')"></i>`:'';      // the picked color, as the sim paints it
  return `<div class="bfx-sec"><div class="bfx-st">Texture</div><div class="shard-tiles" role="radiogroup" aria-label="Texture">${s.textures.map(t=>
    `<button type="button" class="bfx-tile${t.id===now?' on':''}" role="radio" aria-checked="${t.id===now}" data-shards="texture" data-shards-val="${t.id}"><span class="bfx-tile-pic"><img src="${s.assets}/${t.id}${tint}.webp" alt="" loading="lazy">${paint(`${s.assets}/${t.id}${tint}.webp`)}</span><b>${esc(t.label)}</b></button>`).join('')}</div></div>`; }
function movement(){ const now=val('move'), MB=window.MMMotionBrowser;
  const row=`<label class="bfx-row"><span class="bfx-lab">Movement</span><select data-plain-move-select="1" data-plain-card="shards" aria-label="Movement">${S().moves.map(m=>
    `<option value="${m.id}" data-desc="${esc(m.desc)}"${m.id===now?' selected':''}>${esc(m.label)}</option>`).join('')}</select></label>`;
  return MB&&MB.card?MB.card(row,{card:'shards',slot:0}):row; }
function html(){ if(!S()||!api) return ''; limits();
  const r=(x,label)=>`<div data-plain-label="${label}">${api.rng(k(x),'shards',label)}</div>`, streak=val('align')==='streak', UPN=UP();
  const drawn=!!(S().moves.find(m=>m.id===val('move'))||{}).rows;      // on the floor or round the body: its way is its own, so four sliders have no say
  const main=movement()+r('count','Amount')+r('size','Size')+r('opacity','Opacity');
  const rest=(drawn?'':r('speed','Throw')+r('spread','Spread')+r('gravity','Fall'))+(streak?'':r('spin','Spin'))+(drawn?'':r('stay','How long'))+r('glint','Glint')+r('fade','Fades out after')
    +`<div class="bfx-extras"><div class="bfx-extra"><span><b>Point where it flies</b><small>Turns to face the way it is going</small></span><button type="button" class="tog${streak?' on':''}" role="switch" aria-checked="${streak}" aria-label="Point where it flies" data-shards="align" data-shards-val="${streak?'flat':'streak'}"></button></div></div>`;
  return `<div class="bfx-cardlayout" data-card="shards">${colours()}${textures()}<div class="bfx-sec bfx-plain" data-shards-rows="1">${main}${UPN?UPN.fold('shards',rest):rest}</div></div>`; }
const busy=()=>!!(document.body&&document.body.classList.contains('bfx-busy'));
function onClick(e){ const b=e.target&&e.target.closest&&e.target.closest('[data-shards]'); if(!b||!api||busy()) return;
  e.preventDefault(); e.stopPropagation(); const what=b.dataset.shards, v=b.dataset.shardsVal;
  if(what!=='paint'){ api.writeKey(k(what),v); return; }
  // from the picture's own colours to a picked one: the last one used, else a cold blue and white
  const one=String(val('colour')||'#4FB4FF'), two=String(val('colour2')||'#FFFFFF');
  api.writeMany(v==='own'?[[k('colour'),''],[k('colour2'),'']]:v==='one'?[[k('colour'),one],[k('colour2'),'']]:[[k('colour'),one],[k('colour2'),two]]); }
function onChange(e){ const s=e.target; if(!s||!s.matches||!s.matches('select[data-plain-card="shards"]')||!api||busy()) return;
  if(document.body.dataset&&document.body.dataset.bfxLoading==='1') return;        // a design that opens fills the menu too
  api.writeKey(k('move'),s.value); }
function init(a){ api=a||api; limits();
  if(!init.wired){ init.wired=true; document.addEventListener('click',onClick,true); document.addEventListener('change',onChange,true); }
  return true; }
limits();
window.MMShards={init,html};
})();
