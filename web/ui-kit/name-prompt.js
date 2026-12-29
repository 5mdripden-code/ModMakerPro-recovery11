/* Ask for a name before a new design or an export pack is created.
   beforeunload cannot show this dialog. That save stays silent. */
'use strict';
(function(){
function $(id){ return document.getElementById(id); }
function ensure(){
  if($('dlg-name')) return;
  const d=document.createElement('div');
  d.innerHTML=`<section class="pop" id="dlg-name" role="dialog" aria-modal="true" aria-labelledby="name-title" hidden>
    <div class="lab2" id="name-title">Name this pack</div>
    <input class="field" id="name-input" maxlength="64" autocomplete="off" spellcheck="false">
    <div class="note" id="name-msg" role="status" hidden></div>
    <div class="row2" id="name-actions">
      <button class="btn sm" id="name-cancel" type="button">Cancel</button>
      <span style="flex:1"></span>
      <button class="btn sm" id="name-suffix" type="button" hidden>Keep both</button>
      <button class="btn sm" id="name-overwrite" type="button" hidden>Replace</button>
      <button class="btn sm primary" id="name-ok" type="button">Save</button>
    </div>
  </section>`;
  document.body.appendChild(d.firstElementChild);
}
function ask(opts){
  opts=opts||{};
  const bridge=opts.bridge||(window.MM&&window.MM.bridge);
  if(!bridge||!bridge.proposeName||!bridge.checkName) return Promise.resolve({ok:true,skipped:true,name:opts.current||'',overwrite:false});
  ensure();
  const dlg=$('dlg-name'), input=$('name-input'), msg=$('name-msg');
  const ok=$('name-ok'), cancel=$('name-cancel'), over=$('name-overwrite'), suffix=$('name-suffix');
  const purpose=opts.purpose||opts.kind||'bloodfx';
  const titles={design:'Name this design',bloodfx:'Name this Blood FX pack',tracers:'Name this Tracers pack',killfx:'Name this Kill FX pack'};
  $('name-title').textContent=titles[purpose]||'Name this pack';
  ok.textContent=purpose==='design'?'Save':'Export';
  return new Promise(resolve=>{
    let settled=false;
    const finish=value=>{ if(settled) return; settled=true; dlg.hidden=true; const scrim=$('dlg-scrim'); if(scrim) scrim.hidden=true; resolve(value); };
    const showTaken=info=>{
      info=info||{};
      const suffixName=info.suffix||'a new name';
      msg.hidden=false;
      msg.textContent=(info.error||'That name is already there.')+(info.suffix?(' Keep both saves it as \u201c'+suffixName+'\u201d.'):'');
      over.hidden=false; over.textContent='Replace'; suffix.hidden=false; suffix.textContent='Keep both';
      ok.hidden=true;
    };
    const plain=()=>{ msg.hidden=true; over.hidden=true; suffix.hidden=true; ok.hidden=false; };
    // the check itself failed: Replace and Keep both would be answers to a question nobody asked
    const refused=info=>{ if(info&&(info.code==='name_taken'||info.suffix)) return showTaken(info);
      plain(); msg.hidden=false; msg.textContent=(info&&info.code&&info.error)||'That name could not be checked. Try again.'; };
    const submit=async choice=>{
      let checked;
      try{ checked=await bridge.checkName({name:input.value,purpose:purpose,kind:opts.kind||purpose,choice:choice||''}); }
      catch(err){ const data=(err&&err.data)||{}; refused({code:data.code||(err&&err.code),error:err&&err.message,suffix:data.suffix,name:data.name}); return; }
      if(!checked||checked.ok===false){ refused(checked); return; }
      finish({ok:true,name:checked.name,token:checked.token,overwrite:!!checked.overwrite});
    };
    over.onclick=()=>submit('overwrite');
    suffix.onclick=()=>submit('suffix');
    ok.onclick=()=>submit('');
    cancel.onclick=()=>finish({ok:false,cancelled:true});
    input.onkeydown=e=>{ if(e.key==='Enter'){ e.preventDefault(); submit(''); } if(e.key==='Escape'){ e.preventDefault(); finish({ok:false,cancelled:true}); } };
    input.oninput=plain;   // another name typed: back to Save
    plain();
    dlg.hidden=false; const scrim=$('dlg-scrim'); if(scrim) scrim.hidden=false;
    if(opts.taken){ input.value=opts.taken.name||opts.current||''; showTaken(opts.taken); input.focus(); return; }
    bridge.proposeName({purpose:purpose,kind:opts.kind||purpose,current:opts.current||''}).then(prop=>{
      input.value=(prop&&prop.name)||opts.current||'';
      input.focus(); input.select();
    }).catch(()=>{ input.value=opts.current||''; input.focus(); });
  });
}
window.MMNamePrompt={ask};
})();
