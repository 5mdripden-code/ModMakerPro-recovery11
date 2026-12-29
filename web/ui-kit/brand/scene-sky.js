/* Black & silver preview-scene palette (rebrand v2). Read by preview-scene.js (Blood FX / Kill FX drawn scene,
   also the backdrop behind preview-sim) and preview-sim/real-tracers/realtracers-view.js (Tracers backdrop).
   Missing keys fall back to the 1.2.3 colours inside those files. Edit here to reskin the scene. */
window.MMSceneSky={
  night:{ sky:[[0,'#040405'],[.55,'#0b0c0e'],[1,'#1c1e22']],      // near-black, graphite toward the horizon
          gnd:[[0,'#141518'],[1,'#08090a']], bld:'#16171b',
          win:['#3b3e45','#4b4e56','#5d4a2e','#31343a'], pole:'#26282d', poleCap:'#33363c' },
  day:  { sky:[[0,'#f2f3f5'],[.62,'#d6d9de'],[1,'#babec6']],      // light silver easing to soft grey
          gnd:[[0,'#a9adb4'],[1,'#7a7e86']], bld:'#6c7078',
          win:['#dadde2','#ebe5d9','#c8cbd1','#e3e1db'], pole:'#3a3d43', poleCap:'#4a4d54',
          tracerSky:[[0,'#aeb2b9'],[.6,'#92969e'],[1,'#787c84']] } // deeper silver for the Tracers scene: its pale smoke and tracer line vanish on light silver
};
