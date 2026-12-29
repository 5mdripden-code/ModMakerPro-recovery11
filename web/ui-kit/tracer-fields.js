/* Tracers v1: gta's FINAL flag table (2026-10-22; engine built, tests pass, not yet seen in game). ONE place for names, ranges and rules.
   Read by app.js / tracers-ui.js, mock-bridge-ext.js and qa/make_contract.py (contract.json -> params + tracers).
   Bridge param = killfx.py flag without "--" (alias with "_" for "-"). Every flag UNSET by default = stock tracer untouched:
   the UI shows "Stock", sends null to clear a flag, and export only passes the flags that were changed. The streak
   edit is bullet_tracer only (pistols, SMGs and rifles). Per-gun muzzle flashes and tracer frequency live in weapons.meta. */
window.TRACER_FIELDS={
  version:'gta-final-2026-10-22',
  stockNote:'Unset = stock tracer. Export only sends the flags you changed.',
  scopeNote:'Pistols, SMGs and rifles.',
  fields:[
    {param:'tracer-muzzle-flash', label:'Muzzle flash', type:'onoff', group:'flash', values:['on','off'], stock:null},
    {param:'tracer-muzzle-size',  label:'Muzzle size',  type:'number', group:'flash', min:0.25, max:3, step:0.05, stockValue:1, unit:'×', disabledWhen:{'tracer-muzzle-flash':'off'}},
    /* 1.8.2 (claude/182-size-opacity): muzzle_flash.py host step on the staged template's muzzle colour keys. null = stock */
    {param:'tracer-muzzle-opacity', label:'Muzzle opacity', type:'number', group:'flash', min:10, max:100, step:5, stockValue:100, unit:'%', disabledWhen:{'tracer-muzzle-flash':'off'}},
    {param:'tracer-muzzle-color', label:'Muzzle colour',type:'hex', group:'flash', note:'Also tints the first-person flash light', disabledWhen:{'tracer-muzzle-flash':'off'}, stockSwatch:'#FFC46B'},
    {param:'tracer-length',       label:'Tracer length',type:'number', group:'tracer', min:0.25, max:4, step:0.05, stockValue:1, unit:'×'},
    {param:'tracer-color',        label:'Tracer colour',type:'hex', group:'tracer', disabledWhen:{'tracer-rgb':'on'}, stockSwatch:'#FFD27A'},
    {param:'tracer-glow-pct',     label:'Glow',         type:'number', group:'tracer', min:0, max:100, step:1, stockValue:100, unit:'%', hint:'100% is the brightness this version already ships. Leave it on Stock and the pack stays as it is.'},
    {param:'tracer-rgb',          label:'RGB', type:'on', group:'tracer', values:['on','shot'], cap:'tracerRgb', hint:'on: white at the gun, then a rainbow along the line. shot: a random colour for every shot'}, /* the RGB colour preset (tracer-look.js): on + tracer-color null */
    {param:'tracer-smoke',        label:'Tracer smoke', type:'onoff', group:'smoke', values:['on','off'], stock:null},
    {param:'tracer-plain-smoke',  label:'Plain smoke',  type:'onoff', group:'smoke', values:['on','off'], stock:null, hint:'Smoke only, no coloured line'},
    {param:'tracer-smoke-amount', label:'Smoke amount', type:'number', group:'smoke', min:0.1, max:3, step:0.05, stockValue:1, unit:'×', hint:'above 1 adds particles', disabledWhen:{'tracer-smoke':'off'}},
    /* 1.7 tracer look (tracer-look.js). The master and smoke switches are the "Off" values: null = On / no smoke change. */
    {param:'tracer-master',        label:'Tracers',      type:'choice', group:'look', values:['off'], stock:null, hint:'Off: the pack has no tracer changes'},
    {param:'tracer-style',         label:'Texture',      type:'choice', group:'look', values:['line','wave','word'], pattern:'^tex:[a-z0-9][a-z0-9-]{0,39}$', stock:null, hint:'1.8.2: picked in the Texture Library. null / line = Stock, wave, word (Your word), or tex:<id>: a Texture Library tracer (texlib-content, the live library, Your PNG)'},
    {param:'tracer-word',          label:'Word',         type:'word',   group:'look', max:16, stock:null},
    /* 1.7.6 word tracer (Jay's mockup, Dec 14): the letters' look and the tracer-line gap between words. null = Bold condensed / Medium. */
    {param:'tracer-word-style',    label:'Word style',   type:'choice', group:'look', values:['condensed','chrome','neon'], stock:null, hint:'Your word only. Bold condensed (default), Chrome or Neon outline'},
    {param:'tracer-word-spacing',  label:'Spacing',      type:'choice', group:'look', values:['short','medium','long'], stock:null, hint:'Your word only. The tracer-line gap between words: Short, Medium (default) or Long'},
    {param:'tracer-thickness-pct', label:'Thickness',    type:'pct',    group:'look', min:25, max:400, stockValue:100, unit:'%'},
    {param:'tracer-duration-pct',  label:'Stay',         type:'pct',    group:'look', min:50, max:800, stockValue:100, unit:'%'},
    {param:'tracer-smoke-preset',  label:'Smoke',        type:'choice', group:'look', values:['cyan','red'], pattern:'^#[0-9A-Fa-f]{6}$', stock:null, hint:'Any smoke colour (#RRGGBB). cyan / red: designs saved before 1.8.6. Off leaves the smoke as it is'},
    /* The old Glow switch (1.7.2 - 1.7.5). REMOVED from the page in 1.7.6 (Jay Dec 15 2026): every colour is exported solid (normal
       blending, opaque for its life, the bold width) whatever this holds. Kept here only so a design saved with it still loads and keeps
       the value as it was; no control shows it, nothing writes it, the export ignores it (modmaker/tracer_ui.py view). */
    {param:'tracer-glow-mode',     label:'Glow',         type:'choice', group:'look', values:['on','off'], stock:null, removed:true, hint:'Old designs only. Ignored since 1.7.6: every colour is drawn solid'},
    /* Start: White | Black, a choice of the standard RGB (tracer-rgb on) only. null = nothing saved (a design saved before the choice too) = black, clip A; white only when saved.
       black = the gun end of the rainbow starts black: it is drawn black (1.7.6: every RGB tracer is drawn solid, normal blending). */
    {param:'tracer-rgb-start',     label:'Start',        type:'choice', group:'look', values:['white','black'], stock:null, hint:'RGB only. Black (default): the first RGB look, starts red. White: a white band at the gun end, so the gun end never goes dark'},
    /* 1.8.2 Muzzle flash texture (tracers/muzzle-texswap.js; host modmaker/muzzle_flash.py). null = the stock GTA flash (every older design).
       group flash: the pack card counts them under Muzzle flash and Reset all clears them. No control is drawn from this table for them. */
    {param:'tracer-muzzle-texture', label:'Muzzle texture', type:'choice', group:'flash', values:['realistic','cartoon','chrome'], pattern:'^lib:[a-z0-9][a-z0-9-]{0,63}$', stock:null, hint:'Also lib:<id>: a Texture Library flash look or Your PNG'},
    {param:'tracer-muzzle-glint',   label:'Chrome glint',   type:'choice', group:'flash', values:['on'], stock:null, hint:'A four-point sparkle on the muzzle glow'},
    {param:'tracer-muzzle-colors',  label:'Keep picture colours', type:'choice', group:'flash', values:['original'], stock:null, hint:'A Texture Library / Your PNG flash only: its own colours, not tinted'}
  ]
};
