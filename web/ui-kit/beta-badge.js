/* 1.7.6 shared Beta badge + "Beta: still being tested" note (Jay, Dec 14 2026, 5:10 PM PT). Look: beta-badge.css.
   Rule: every newly added tool gets a small "Beta" badge on its top tab plus a one-line "Beta: still being tested"
   note at the top of its panel, until Jay says to remove it.
   Use (any tool):
     MMBeta.tab(tabButton)        puts the badge on a top tab once; a "New" / "Soon" pill on that tab is hidden (Beta replaces it)
     MMBeta.untab(tabButton)      takes it off again (the old pill comes back)
     MMBeta.badgeHtml()           '<span class="mm-beta">Beta</span>' for a tile or a title built as a string
     MMBeta.noteHtml()            '<span class="mm-beta-note" role="note">Beta: still being tested</span>'
     MMBeta.badge() / .note()     the same two as elements
   Places in 1.7.6 (keep this list in step with the code; tests/test_176_treesui.py reads it):
     trees     tab #modtab-trees + the note in the Trees & bushes title row     (trees/trees-tool.js)
     sound     tab #modtab-sound + the note in the Sound pack title row, only when the Sound tool is shown   (sound/sound-tool.js)
     hit       the Hit and Headshot tiles (badge) + the note on their panel     (sound/sound-tool.js)
     tracers   tab #modtab-tracers, Beta replaces "New" + the note in the Tracer pack card's title row   (tracers-ui.js) */
'use strict';
(function(){
  const TEXT='Beta', NOTE='Beta: still being tested';
  const PLACES=['trees','sound','hit','tracers'];
  function badge(id){ const s=document.createElement('span'); s.className='mm-beta'; s.textContent=TEXT; if(id) s.id=id; return s; }
  function note(id){ const s=document.createElement('span'); s.className='mm-beta-note'; s.setAttribute('role','note'); s.textContent=NOTE; if(id) s.id=id; return s; }
  const badgeHtml=()=>'<span class="mm-beta">'+TEXT+'</span>';
  const noteHtml=()=>'<span class="mm-beta-note" role="note">'+NOTE+'</span>';
  function tab(btn){
    if(!btn) return null;
    let b=btn.querySelector(':scope > .mm-beta');
    if(!b){ b=badge(btn.id?btn.id+'-beta':''); btn.appendChild(b); }
    b.hidden=false; btn.classList.add('mm-beta-on');
    return b;
  }
  function untab(btn){ if(!btn) return; btn.classList.remove('mm-beta-on'); const b=btn.querySelector(':scope > .mm-beta'); if(b) b.remove(); }
  window.MMBeta={TEXT,NOTE,PLACES,badge,note,badgeHtml,noteHtml,tab,untab};
})();
