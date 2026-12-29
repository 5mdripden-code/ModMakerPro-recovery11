/* 1.8.6: Firework is a Name Tag motion (Jay, Dec 22 2026). Picking it shows these few controls in the Name tag step.
   Picture: the firework flies the name tag's own picture. Add a firework picture and it flies that one instead, with the
   normal name tag beside it. The rising picture is a small copy of the same one (modmaker/firework_chain.py).
   Uses the kit's rows, sliders, colour boxes and drop slot; no styles of its own. The design still saves as hs-firework,
   so a pack from an older version opens here. */
'use strict';
(function(){
const M=window.MM; if(!M) return;
const P=()=>M.S.params||{};
const num=(k,d)=>{ const v=P()[k], n=+v; return v==null||v===''||!isFinite(n)?d:n; };
const LAYERS_SAY=' Turn an effect off first.';
let api=null;
const on=()=>P()['hs-firework']===true;
const offered=()=>!!(api&&api.offered&&api.offered());
const own=()=>!!(P()['fw-pop-png-url']||(P()['fw-pop-png']&&P()['fw-pop-png-missing']!==true));
const free=()=>api.CAP()-(+api.used()||0);
const seg=(key,label,rows,cur)=>`<div class="bfx-row"><span class="bfx-lab">${label}</span><span class="bfx-seg" role="group" aria-label="${label}">${rows.map(([v,l])=>`<button type="button" data-fw="${key}" data-fw-val="${v}" class="${cur===v?'on':''}">${l}</button>`).join('')}</span></div>`;
function html(){
  const CL=window.MMCardLayout, LN=window.MMLightning; if(!CL||!CL.fwSlider||!LN||!LN.png) return '';
  LN.use(api.card());
  const s=CL.fwSlider, model2=num('hs-firework-model',0)>=2, has=own(), pic=num('fw-tag-pop',1)>=0.5, kind=String(P()['fw-particle']||'sparks');
  let h=seg('fw-motion','Burst',[[1,'Shell'],[2,'Juke shell'],[3,'Implode, then bloom']],num('fw-motion',0)||(num('fw-in-out',0)>=0.5?3:1));
  h+=model2?s('fw-burst-h','Height',1.2,2.2,0.1,'m',1.6):s('fw-height','Height',2,30,0.5,'m',3.5);
  h+=s('fw-burst-size','Burst size',2,6,0.5,'m',4);
  if(pic) h+=s('fw-pop-size','Picture size',0.5,1.5,0.1,'m',0.9);
  h+=LN.colours('firework');
  h+=`<div class="bfx-st">Firework picture</div>${LN.png('fw-pop-png','Firework picture',P()['fw-pop-png-url'])}`;
  h+=has?`<div class="bfx-qb"><button type="button" class="link" data-fwt-clear="1">Use my name tag's picture</button></div>`
    :`<div class="bfx-cap">${P()['sign-on']===false?'Add a picture, or turn the name tag on to fly that one.':!M.S.sign?'Your name tag has no picture yet, so the pack plays the sparks only. Add a picture here or on the name tag.':'It flies your name tag. Add a picture to fly that one instead and keep the name tag too.'}</div>`;
  if(has&&pic) h+=seg('fw-with-tag','Name tag too',[[0,'Off'],[1,'On']],num('fw-with-tag',0)>=0.5&&P()['sign-on']!==false?1:0);
  // Only for a design saved with them: the row that puts it on today's look
  if(!pic) h+=seg('fw-tag-pop','Picture at the top',[[0,'Off'],[1,'On']],0);
  if(num('fw-trail',1)<0.5) h+=seg('fw-trail','Rising picture',[[0,'Off'],[1,'On']],0);
  if(kind!=='sparks') h+=`<div class="bfx-row"><span class="bfx-lab">Burst pieces</span><span class="bfx-seg" role="group" aria-label="Burst pieces">${[[kind,{confetti:'Confetti',png:'PNG',texture:'Texture'}[kind]||kind],['sparks','Sparks']].map(([v,l])=>`<button type="button" data-fw-pick="fw-particle" data-fw-str="${v}" class="${kind===v?'on':''}">${l}</button>`).join('')}</span></div>`;
  if(window.MMLnMissing) h+=MMLnMissing(P(),kind);
  return `<div class="ln-panel" data-firework-tag="1">${h}</div>`; }
// Picking the tile. The host says no when the layers do not fit, and then nothing has changed.
async function pick(){
  if(on()) return true;
  const start=[['hs-firework-model',2]];
  if(P()['hs-lightning']===true) start.unshift(['hs-lightning',false]);   // a saved design's: the two never play together
  if(!num('fw-motion',0)) start.push(['fw-motion',1],['fw-in-out',0],['fw-burst-h',1.6],['fw-burst-size',4],['fw-tag-pop',1],['fw-trail',1],['fw-delay',0],['fw-tag-hold',0.6],
    ['fw-particle','sparks'],['fw-burst-count',60],['fw-burst-width',1],['fw-life',1.8],['fw-variety',0],['fw-burst-shape',0],['fw-crackle',0]);
  for(const [k,v] of start){ const r=await api.put(k,v); if(r&&r.ok===false) return no(r); }
  const r=await api.put('hs-firework',true);
  if(r&&r.ok===false) return no(r);
  if(String(P()['tag-move']||'none')!=='none') await api.put('tag-move','none');
  if(String(P()['sign-motion']||'rise')!=='rise') await api.put('sign-motion','rise');
  await api.refresh(); return true; }
function no(r){ if(M.toast) M.toast(r.error||"Couldn't change that.",'err',4200); return false; }
async function off(){ if(!on()) return; await api.put('hs-firework',false); await api.refresh(); }
// lightning-ui.js calls this once the host has the new firework picture: the name tag comes back beside it if a layer is free
async function pictureAdded(){
  if(!on()||num('fw-with-tag',0)>=0.5||P()['sign-on']===false) return;
  await api.refresh();
  if(free()<1){ if(M.toast) M.toast('Your firework flies the new picture. There is no free layer for the name tag as well.'+LAYERS_SAY,'info',5200); return; }
  await api.writeMany([['fw-with-tag',1]]); }
function init(a){ api=a;
  document.addEventListener('click',async e=>{ const b=e.target.closest&&e.target.closest('#bfx [data-fwt-clear]'); if(!b) return;
    e.preventDefault(); e.stopPropagation(); window.MMLightning.clear('fw-pop-png');
    await api.writeMany([['fw-pop-png',''],['fw-with-tag',0]]); },true); }
window.MMFireworkTag={init,on,offered,html,pick,off,own,pictureAdded};
})();
