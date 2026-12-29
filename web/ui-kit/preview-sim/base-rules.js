/* ModMaker preview sim: NEUTRAL FALLBACK rules (hand-authored, 2026-10-22).
   No game data: every number below is a rough, round, hand-picked shape/timing written for this preview, not
   copied or derived from any game file. The real look always comes from bridge.getPreviewRules() (the host runs the
   engine maths on the buyer's own install, caps.previewSim). This file is only used when the host has no rules yet
   (setup not ready, host error, mock/browser), so the preview still shows a plausible kill effect.
   Shape = the ResolvedRules base shape MMSimRules.resolve() expects: effects{kill,blood}{head,events[]}, rules{"emitter|particle"},
   backup{signRule,signEvent}. Rule ids are ModMaker's own pack names; texture names are the lookup keys of
   assets/ptfx-lookalike/manifest.json (our own lookalike art). KFP = [[t, x, y, z, w], ...]. */
'use strict';
(function(){
const k=(...v)=>[[0,...v]], kk=(...rows)=>rows;
const dom=(type,extra)=>Object.assign({type,world:1,pointRel:0},extra||{});
function rule(o){ return {emitter:{oneShot:o.oneShot?1:0,creation:dom(o.cType||'Sphere'),target:dom(o.tType||'Sphere',{pointRel:1}),kfp:o.em},
  particle:{head:Object.assign({BlendSet:0,TexFrameIDMin:0,TexFrameIDMax:0,DiffuseMode:0,IsLit:0,IsSoft:1,SortType:1},o.head||{}),
    beh:Object.assign({Age:{},Velocity:{},Size:{IsProportional:1},Colour:{RGBAMaxEnable:1},Sprite:{AlignmentMode:0}},o.beh||{}),kfp:o.kfp,
    shaderVars:o.sv||{superalpha:[[0,1]]},texture:o.tex}}; }
const ev=(emitter,particle,extra)=>Object.assign({emitter,particle,StartRatio:0,EndRatio:1,PlaybackRateScalarMin:1,PlaybackRateScalarMax:1,ZoomScalarMin:1,ZoomScalarMax:1,evo:[]},extra||{});
const R={};
// flash: one soft additive pop, ~0.2 s
R['sp_flash|sp_flash']=rule({oneShot:1,head:{BlendSet:1,DiffuseMode:4},
  em:{'ptxEmitterRule:m_spawnRateOverTimeKFP':k(1,1,0,0),'ptxEmitterRule:m_particleLifeKFP':k(0.2,0.25,0,0)},
  kfp:{'ptxu_Size:m_whdMinKFP':kk([0,1.2,1.2,1,1],[1,2.2,2.2,1,1]),'ptxu_Size:m_whdMaxKFP':kk([0,1.4,1.4,1,1],[1,2.4,2.4,1,1]),
    'ptxu_Colour:m_rgbaMinKFP':kk([0,1,0.8,0.05,1],[1,1,0.8,0.05,0]),'ptxu_Colour:m_rgbaMaxKFP':kk([0,1,0.8,0.05,1],[1,1,0.8,0.05,0]),'ptxu_Colour:m_emissiveIntensityKFP':k(4,4,0,0)},tex:'ptfx_glow_rgb'});
// big smoke: a few large puffs that open fast and fade by ~1.2 s (no emitter size scalar: --smoke-size scales its whd, like the engine). smoke-v16:S5;: S1-S4 retune
// both smoke rules to the measured on-screen size/timing (2026-10-22; was ~40x too little visible smoke area at the reference settings)
R['sp_smoke_big|sp_smoke_big']=rule({oneShot:1,head:{IsLit:1,TexFrameIDMin:0,TexFrameIDMax:11,SortType:2},
  beh:{Acceleration:{EnableGravity:0},Rotation:{AccumulateAngle:1,SpinBothWays:1},Dampening:{},AnimateTexture:{LastFrameID:35,IsScaledOverParticleLife:1}},
  em:{'ptxCreationDomain:m_sizeOuterKFP':k(0.3,0.3,0.3,0),'ptxTargetDomain:m_positionKFP':k(0,0,1,0),'ptxTargetDomain:m_sizeOuterKFP':k(1,1,1,0),
    'ptxEmitterRule:m_spawnRateOverTimeKFP':k(3,5,0,0),'ptxEmitterRule:m_particleLifeKFP':k(1.2,1.5,0,0)/* smoke-v16:S1; */,'ptxEmitterRule:m_speedScalarKFP':k(0.2,0.4,0,0)},
  kfp:{'ptxu_Acceleration:m_xyzMinKFP':k(0,0,0.12,0),'ptxu_Acceleration:m_xyzMaxKFP':k(0,0,0.22,0),'ptxu_Dampening:m_xyzMinKFP':k(0.5,0.5,0.5,0),'ptxu_Dampening:m_xyzMaxKFP':k(0.5,0.5,0.5,0),
    'ptxu_Rotation:m_initialAngleMinKFP':k(-175,0,0,0),'ptxu_Rotation:m_initialAngleMaxKFP':k(175,0,0,0),'ptxu_Rotation:m_angleMinKFP':k(5,0,0,0),'ptxu_Rotation:m_angleMaxKFP':k(25,0,0,0),
    'ptxu_Size:m_whdMinKFP':kk([0,0.32,0.32,1,1],[0.12,1.6,1.6,1,1],[1,2.1,2.1,1,1]),'ptxu_Size:m_whdMaxKFP':kk([0,0.42,0.42,1,1],[0.12,1.8,1.8,1,1],[1,2.8,2.8,1,1]),
    'ptxu_Colour:m_rgbaMinKFP':kk([0,1,0.8,0,0.55],[0.3,1,0.8,0,0.35],[1,1,0.8,0,0]),'ptxu_Colour:m_rgbaMaxKFP':kk([0,1,0.8,0,0.65],[0.3,1,0.8,0,0.4],[1,1,0.8,0,0]),'ptxu_Colour:m_emissiveIntensityKFP':k(20,24,0,0)} /* smoke-v16:S2; */,tex:'ptfx_smoke_sheet_6'});
// smoke: steady small puffs while the effect runs, growing and fading over ~1 s
R['sp_smoke|sp_smoke']=rule({head:{IsLit:1,TexFrameIDMin:0,TexFrameIDMax:3},
  beh:{Acceleration:{EnableGravity:0},Rotation:{AccumulateAngle:1,SpinBothWays:1},Dampening:{},AnimateTexture:{LastFrameID:8,IsScaledOverParticleLife:1}},
  em:{'ptxCreationDomain:m_sizeOuterKFP':k(0.3,0.3,0.3,0),'ptxTargetDomain:m_sizeOuterKFP':k(1,1,1,0), /* smoke-v16:S3; */
    'ptxEmitterRule:m_spawnRateOverTimeKFP':kk([0,130,130,0,0],[0.35,130,130,0,0],[0.37,0,0,0,0]),'ptxEmitterRule:m_particleLifeKFP':k(1,1.4,0,0),'ptxEmitterRule:m_speedScalarKFP':k(1.5,2.5,0,0),'ptxEmitterRule:m_sizeScalarKFP':k(140,140,140,0)},
  kfp:{'ptxu_Acceleration:m_xyzMinKFP':k(0,0,0.25,0),'ptxu_Acceleration:m_xyzMaxKFP':k(0,0,0.45,0),'ptxu_Dampening:m_xyzMinKFP':k(1,1,1,0),'ptxu_Dampening:m_xyzMaxKFP':k(1.5,1.5,1.5,0),
    'ptxu_Rotation:m_initialAngleMinKFP':k(-175,0,0,0),'ptxu_Rotation:m_initialAngleMaxKFP':k(175,0,0,0),'ptxu_Rotation:m_angleMinKFP':k(12,0,0,0),'ptxu_Rotation:m_angleMaxKFP':k(45,0,0,0),
    'ptxu_Size:m_whdMinKFP':kk([0,0.62,0.62,1,1],[0.1,1.6,1.6,1,1],[1,2.2,2.2,1,1]),'ptxu_Size:m_whdMaxKFP':kk([0,0.7,0.7,1,1],[0.1,1.85,1.85,1,1],[1,2.5,2.5,1,1]),
    'ptxu_Colour:m_rgbaMinKFP':kk([0,1,0.8,0,0.9],[1,1,0.8,0,0]),'ptxu_Colour:m_rgbaMaxKFP':kk([0,1,0.8,0,1],[1,1,0.8,0,0]),'ptxu_Colour:m_emissiveIntensityKFP':k(30,36,0,0)} /* smoke-v16:S4; */,tex:'ptfx_smoke_billow_anim_rgba'});
// sparks: one burst of thin velocity-stretched streaks that slow down and fall
R['sp_sparks|sp_sparks']=rule({oneShot:1,head:{BlendSet:1,IsLit:1,IsSoft:0,TexFrameIDMin:0,TexFrameIDMax:1,SortType:2}, // BlendSet 1: the 1.0.0 additive sparks (modmaker/shader_lock.py)
  beh:{Acceleration:{EnableGravity:0},Dampening:{},Size:{IsProportional:0},Sprite:{AlignmentMode:1}},
  em:{'ptxCreationDomain:m_sizeOuterKFP':k(0.1,0.1,0.1,0),'ptxTargetDomain:m_sizeOuterKFP':k(1,1,1,0),'ptxTargetDomain:m_sizeInnerKFP':k(0.9,0.9,0.9,0),
    'ptxEmitterRule:m_spawnRateOverTimeKFP':k(50,60,0,0),'ptxEmitterRule:m_particleLifeKFP':k(0.8,1.1,0,0),'ptxEmitterRule:m_speedScalarKFP':k(5,9,0,0)/* in-game template 5-9 m/s (VALUE-RANGES sparks.speed-template, ingame.BAKED, motion-map snap); was 8 */,'ptxEmitterRule:m_sizeScalarKFP':k(30,30,30,0)},
  kfp:{'ptxu_Acceleration:m_xyzMinKFP':kk([0,0,0,0,0],[0.3,0,0,-1.2,0]),'ptxu_Acceleration:m_xyzMaxKFP':kk([0,0,0,0,0],[0.3,0,0,-0.8,0]),
    'ptxu_Dampening:m_xyzMinKFP':k(2,2,2,0),'ptxu_Dampening:m_xyzMaxKFP':k(2.5,2.5,2.5,0),
    'ptxu_Size:m_whdMinKFP':kk([0,0.03,6,1,1],[0.6,0.03,1,1,1]),'ptxu_Size:m_whdMaxKFP':kk([0,0.04,7,1,1],[0.6,0.04,1.2,1,1]),'ptxu_Size:m_tblrVelScalarKFP':kk([0,0.12,0,0,0],[0.5,0,0,0,0]),
    'ptxu_Colour:m_rgbaMinKFP':kk([0,1,0.9,0.25,1],[1,1,0.9,0.25,0]),'ptxu_Colour:m_rgbaMaxKFP':kk([0,1,0.9,0.25,1],[1,1,0.9,0.25,0]),'ptxu_Colour:m_emissiveIntensityKFP':k(25,35,0,0)},tex:'ptfx_sparks'});
// glitter: soft additive orbs on a ring that widens while the effect runs, shrinking as it goes
R['sp_glitter|sp_glitter']=rule({cType:'Cylinder',head:{BlendSet:1,DiffuseMode:4,SortType:2},
  em:{'ptxCreationDomain:m_sizeOuterKFP':kk([0,0.1,0.4,0.1,0],[1,1.1,0.8,1.1,0]),'ptxCreationDomain:m_sizeInnerKFP':kk([0,0,0,0,0],[1,0.9,0,0.9,0]),
    'ptxEmitterRule:m_spawnRateOverTimeKFP':k(110,110,0,0),'ptxEmitterRule:m_particleLifeKFP':k(0.9,1.1,0,0),'ptxEmitterRule:m_sizeScalarKFP':kk([0,160,160,160,0],[1,15,15,15,0])},
  kfp:{'ptxu_Size:m_whdMinKFP':k(0.5,0.5,1,1),'ptxu_Size:m_whdMaxKFP':k(0.65,0.65,1,1),
    'ptxu_Colour:m_rgbaMinKFP':kk([0,1,0.82,0.05,1],[1,1,0.82,0.05,0]),'ptxu_Colour:m_rgbaMaxKFP':kk([0,1,0.82,0.05,1],[1,1,0.82,0.05,0]),'ptxu_Colour:m_emissiveIntensityKFP':k(3,3,0,0)},tex:'ptfx_glow_rgb'});
// sign: one logo that rises ~1 m, fades in and out; creation rotation 0 (as the engine template), grows with distance (LOD)
const signRule=size=>rule({oneShot:1,beh:{Rotation:{},Dampening:{}},
  em:{'ptxCreationDomain:m_rotationKFP':k(0,0,0,0),'ptxTargetDomain:m_positionKFP':k(0,0,1,0),
    'ptxEmitterRule:m_spawnRateOverTimeKFP':k(1,1,0,0),'ptxEmitterRule:m_particleLifeKFP':k(1.9,1.9,0,0),'ptxEmitterRule:m_speedScalarKFP':k(1,1,0,0),'ptxEmitterRule:m_sizeScalarKFP':k(size,size,size,0)},
  kfp:{'ptxu_Rotation:m_initialAngleMinKFP':k(0,0,0,0),'ptxu_Rotation:m_initialAngleMaxKFP':k(0,0,0,0),'ptxu_Rotation:m_angleMinKFP':k(0,0,0,0),'ptxu_Rotation:m_angleMaxKFP':k(0,0,0,0),
    'ptxu_Dampening:m_xyzMinKFP':k(1.5,1.5,1.5,0),'ptxu_Dampening:m_xyzMaxKFP':k(1.5,1.5,1.5,0),'ptxu_Size:m_whdMinKFP':k(1,1,1,1),'ptxu_Size:m_whdMaxKFP':k(1,1,1,1),
    'ptxu_Colour:m_rgbaMinKFP':kk([0,1,1,1,0],[0.1,1,1,1,1],[0.8,1,1,1,1],[1,1,1,1,0]),'ptxu_Colour:m_rgbaMaxKFP':kk([0,1,1,1,0],[0.1,1,1,1,1],[0.8,1,1,1,1],[1,1,1,1,0]),'ptxu_Colour:m_emissiveIntensityKFP':k(2,2,0,0)},tex:'ptfx_sp_sign'});
R['sp_sign|sp_sign']=signRule(100);
// blood (stand-in for the stock stab blood): a mist, a burst, a directional spray and drops that leave a splat; sizes in metres
const blood=(o)=>rule(Object.assign({head:{IsLit:1}},o));
R['blood_mist|blood_mist']=blood({oneShot:1,head:{IsLit:1,TexFrameIDMin:0,TexFrameIDMax:3},beh:{Dampening:{}},
  em:{'ptxCreationDomain:m_sizeOuterKFP':k(0.06,0.06,0.06,0),'ptxTargetDomain:m_sizeOuterKFP':k(1,1,1,0),'ptxEmitterRule:m_spawnRateOverTimeKFP':k(4,7,0,0),'ptxEmitterRule:m_particleLifeKFP':k(0.6,0.9,0,0),'ptxEmitterRule:m_speedScalarKFP':k(0.3,0.6,0,0)},
  kfp:{'ptxu_Dampening:m_xyzMinKFP':k(2,2,2,0),'ptxu_Dampening:m_xyzMaxKFP':k(2,2,2,0),'ptxu_Size:m_whdMinKFP':kk([0,0.15,0.15,1,1],[1,0.5,0.5,1,1]),'ptxu_Size:m_whdMaxKFP':kk([0,0.2,0.2,1,1],[1,0.62,0.62,1,1]),
    'ptxu_Colour:m_rgbaMinKFP':kk([0,0.4,0,0,0.6],[1,0.3,0,0,0]),'ptxu_Colour:m_rgbaMaxKFP':kk([0,0.5,0.02,0.02,0.7],[1,0.35,0,0,0]),'ptxu_Colour:m_emissiveIntensityKFP':k(1,1,0,0)},tex:'ptfx_blood_spray'});
R['blood_burst|blood_burst']=blood({oneShot:1,head:{IsLit:1,TexFrameIDMin:0,TexFrameIDMax:0},
  em:{'ptxTargetDomain:m_positionKFP':k(0,0.3,0.4,0),'ptxTargetDomain:m_sizeOuterKFP':k(0.4,0.4,0.4,0),'ptxEmitterRule:m_spawnRateOverTimeKFP':k(2,3,0,0),'ptxEmitterRule:m_particleLifeKFP':k(0.3,0.4,0,0),'ptxEmitterRule:m_speedScalarKFP':k(0.5,1,0,0)},
  kfp:{'ptxu_Size:m_whdMinKFP':kk([0,0.1,0.1,1,1],[1,0.35,0.35,1,1]),'ptxu_Size:m_whdMaxKFP':kk([0,0.15,0.15,1,1],[1,0.45,0.45,1,1]),
    'ptxu_Colour:m_rgbaMinKFP':kk([0,0.45,0.02,0.02,1],[1,0.35,0,0,0]),'ptxu_Colour:m_rgbaMaxKFP':kk([0,0.55,0.03,0.03,1],[1,0.4,0,0,0]),'ptxu_Colour:m_emissiveIntensityKFP':k(1,1,0,0)},tex:'ptfx_water_splash_kick'});
R['blood_spray|blood_spray']=blood({oneShot:1,head:{IsLit:1,IsSoft:0,TexFrameIDMin:0,TexFrameIDMax:1},beh:{Dampening:{},Size:{IsProportional:0},Sprite:{AlignmentMode:1}},
  em:{'ptxTargetDomain:m_positionKFP':k(0,1,0.3,0),'ptxTargetDomain:m_sizeOuterKFP':k(0.5,0.5,0.5,0),'ptxEmitterRule:m_spawnRateOverTimeKFP':k(4,8,0,0),'ptxEmitterRule:m_particleLifeKFP':k(0.25,0.35,0,0),'ptxEmitterRule:m_speedScalarKFP':k(2,3.5,0,0)},
  kfp:{'ptxu_Dampening:m_xyzMinKFP':k(1,1,1,0),'ptxu_Dampening:m_xyzMaxKFP':k(1,1,1,0),'ptxu_Size:m_whdMinKFP':k(0.04,0.15,1,1),'ptxu_Size:m_whdMaxKFP':k(0.06,0.25,1,1),'ptxu_Size:m_tblrVelScalarKFP':k(0.06,0,0,0),
    'ptxu_Colour:m_rgbaMinKFP':kk([0,0.45,0.02,0.02,1],[1,0.35,0,0,0]),'ptxu_Colour:m_rgbaMaxKFP':kk([0,0.5,0.03,0.03,1],[1,0.4,0,0,0]),'ptxu_Colour:m_emissiveIntensityKFP':k(1,1,0,0)},tex:'ptfx_water_jets'});
R['blood_drops|blood_drops']=blood({oneShot:1,head:{IsLit:0,IsSoft:0,DiffuseMode:4},beh:{Acceleration:{EnableGravity:0},Collision:{KillChance:100},Decal:{TotalLife:10,FadeInTime:0.1}},
  em:{'ptxTargetDomain:m_positionKFP':k(0,0.5,0.5,0),'ptxTargetDomain:m_sizeOuterKFP':k(0.6,0.6,0.6,0),'ptxEmitterRule:m_spawnRateOverTimeKFP':k(6,10,0,0),'ptxEmitterRule:m_particleLifeKFP':k(1.5,2,0,0),'ptxEmitterRule:m_speedScalarKFP':k(1,2,0,0)},
  kfp:{'ptxu_Acceleration:m_xyzMinKFP':k(0,0,-9,0),'ptxu_Acceleration:m_xyzMaxKFP':k(0,0,-8,0),'ptxu_Size:m_whdMinKFP':k(0.02,0.02,1,1),'ptxu_Size:m_whdMaxKFP':k(0.03,0.03,1,1),
    'ptxu_Colour:m_rgbaMinKFP':k(0.45,0.02,0.02,1),'ptxu_Colour:m_rgbaMaxKFP':k(0.5,0.03,0.03,1),'ptxu_Colour:m_emissiveIntensityKFP':k(1,1,0,0),'ptxu_Decal:m_dimensionsKFP':k(0.4,0.4,0,0)},tex:'ptfx_water_dripping_rgb'});
window.MM_SIM_BASE={neutral:true,source:'neutral fallback (hand-authored preview defaults, no game data); the real look comes from getPreviewRules()',
  effects:{
    kill:{name:'modmaker_kill_neutral',head:{DurationMin:0.4,PlaybackRateScalarMin:1,LodEvoDistanceMin:12,LodEvoDistanceMax:60},
      events:[ev('sp_flash','sp_flash'),ev('sp_smoke_big','sp_smoke_big'),ev('sp_smoke','sp_smoke'),ev('sp_sparks','sp_sparks'),ev('sp_glitter','sp_glitter'),
        ev('sp_sign','sp_sign',{evo:[{kfp:'ptxEmitterRule:m_sizeScalarKFP',blend:1,evo:'LOD',isLod:1,keys:[[0,300,300,300,0]]}]})]},
    blood:{name:'modmaker_blood_neutral',head:{DurationMin:1,PlaybackRateScalarMin:1,LodEvoDistanceMin:10,LodEvoDistanceMax:40},
      events:[ev('blood_mist','blood_mist'),ev('blood_burst','blood_burst'),ev('blood_spray','blood_spray'),ev('blood_drops','blood_drops')]}},
  rules:R,
  backup:{signRule:signRule(130),signEvent:ev('sp_sign','sp_sign')}}; // sign-size "same": one fixed size at every distance
})();
