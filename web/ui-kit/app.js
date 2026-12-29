/* ModMaker Pro by StreamProofed — UI kit app logic. Plain JS, no frameworks, no network.
   ALL engine talk goes through the one global `bridge` (see contract.json + HANDOFF.md).
   In Qt WebEngine: connects to the QWebChannel object "bridge". In a browser: uses window.mockBridge (example data). */
'use strict';
(function(){

/* ---------------------------------------------------------------- icons (24 grid, 1.8 stroke) */
const ICONS={
key:'<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/>',
user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
refresh:'<path d="M20 11a8 8 0 0 0-14.6-4.5L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.6 4.5L20 16"/><path d="M20 20v-4h-4"/>',
download:'<path d="M12 4v11M7 10l5 5 5-5"/><path d="M5 20h14"/>',
game:'<rect x="2.5" y="7" width="19" height="11" rx="5"/><path d="M7 11v3M5.5 12.5h3"/><circle cx="15.5" cy="12" r=".8" fill="currentColor"/><circle cx="18" cy="14" r=".8" fill="currentColor"/>',
open:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
save:'<path d="M5 3h11l3 3v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M8 3v5h7V3"/><rect x="7" y="13" width="10" height="6" rx="1"/>',
help:'<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.6"/><circle cx="12" cy="17" r=".6" fill="currentColor"/>',
chev:'<path d="M9 6l6 6-6 6"/>',chevd:'<path d="M6 9l6 6 6-6"/>',
sign:'<rect x="3" y="6" width="18" height="12" rx="4"/><path d="M7.5 11h9M9.5 14h5"/>',
smoke:'<path d="M7 17a4 4 0 0 1 0-8 5 5 0 0 1 9.6-1.2A3.6 3.6 0 1 1 17 17z"/>',
sparks:'<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8"/>',
colours:'<path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 2-2 0-1.3-1-1.6-1-2.8 0-1 .8-1.7 1.8-1.7H17a4 4 0 0 0 4-4C21 6.4 17 3 12 3z"/><circle cx="7.5" cy="11" r="1.2" fill="currentColor"/><circle cx="10" cy="7" r="1.2" fill="currentColor"/><circle cx="15" cy="7.4" r="1.2" fill="currentColor"/>',
timing:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2.5h5"/>',
replay:'<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4.5h4.5"/>',
pause:'<path d="M9 6v12M15 6v12"/>', play:'<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>',
loop:'<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12"/><path d="M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/>',
export:'<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
image:'<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
wand:'<path d="M4 20L15 9"/><path d="M14 4v2M19 9h2M17.5 5.5l1.4-1.4"/><path d="M15 9l-1.5-1.5"/><path d="M9 4l.6 1.4L11 6l-1.4.6L9 8l-.6-1.4L7 6l1.4-.6z"/>',
link:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
x:'<path d="M6 6l12 12M18 6L6 18"/>',
dropper:'<path d="M14.5 4.5l5 5M17 2.5a2.1 2.1 0 0 1 3 3l-2 2-3-3z"/><path d="M15 7.5L6 16.5 5 19l2.5-1 9-9"/>',
info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="8" r=".6" fill="currentColor"/>',
undo:'<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
file:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
upload:'<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
alert:'<path d="M12 4l9 16H3z"/><path d="M12 10v4"/><circle cx="12" cy="17" r=".6" fill="currentColor"/>',
dout:'<circle cx="7" cy="12" r="2"/><path d="M10 12h10M17 9l3 3-3 3"/>',
dfall:'<circle cx="6" cy="9" r="2"/><path d="M9 8c5-2 9 1 10 8"/><path d="M16.5 14.5l2.5 2 1.5-3"/>',
dwide:'<circle cx="12" cy="17" r="2"/><path d="M12 14V5M10 14.5L4.5 8M14 14.5l5.5-6.5M9.5 16H3M14.5 16H21"/>',
dnarrow:'<circle cx="12" cy="18" r="2"/><path d="M12 15V4M10.6 15.2L8.5 6M13.4 15.2L15.5 6"/>',
drop:'<path d="M12 3c3 4.2 6 7.6 6 11a6 6 0 0 1-12 0c0-3.4 3-6.8 6-11z"/>',
target:'<circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
tracer:'<path d="M3 17l9-6 9-6"/><path d="M15 5h6v6"/><circle cx="5" cy="16" r="1" fill="currentColor"/><circle cx="9" cy="13.3" r="1" fill="currentColor"/>',
plus:'<path d="M12 5v14M5 12h14"/>',
shapes:'<path d="M12 3l2 4.3 4.6.6-3.4 3.2.9 4.6L12 13.5 7.9 15.7l.9-4.6L5.4 7.9 10 7.3z"/><circle cx="6" cy="19" r="2.2"/><rect x="15.5" y="16.5" width="5" height="5" rx="1"/>',
sky:'<path d="M3 16a9 9 0 0 1 18 0"/><path d="M2 19h20"/><circle cx="12" cy="16" r="2.5"/>',
sound:'<path d="M4 10v4h3l5 4V6L7 10z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 7a7 7 0 0 1 0 10"/>',
road:'<path d="M4 19l6-14h4l6 14"/><path d="M12 8v2.2M12 13v2.2M12 17.2V19"/>',
tree:'<path d="M12 21v-6"/><path d="M12 15l-6 1 5-4-3-1 4-4 4 4-3 1 5 4z"/>',
type:'<path d="M4 19L9 5h1l5 14M6 14h7"/><path d="M17 12.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM19.5 11v8"/>'
};
function ic(name,size,w,cls){
  const s=size?` width="${size}" height="${size}"`:'';
  return `<svg class="${cls||'ic'}"${s} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w||1.8}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]||''}</svg>`;
}
function injectIcons(root){
  (root||document).querySelectorAll('i[data-ic]').forEach(el=>{
    const t=document.createElement('template');
    t.innerHTML=ic(el.dataset.ic,el.dataset.s,el.dataset.w,el.dataset.c);
    const svg=t.content.firstChild; if(el.id) svg.id=el.id; el.replaceWith(svg);
  });
}

/* ---------------------------------------------------------------- helpers */
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const decimals=step=>{const s=String(step);return s.includes('.')?s.split('.')[1].length:0;};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function throttle(fn,ms){ // coalesce: at most one call per `ms` with the latest args, plus flush()
  let t=null,last=null,lastRun=0;
  const run=()=>{t=null;lastRun=Date.now();const a=last;last=null;if(a)fn(...a);};
  const f=(...a)=>{last=a;if(t)return;const wait=Math.max(0,ms-(Date.now()-lastRun));t=setTimeout(run,wait);};
  f.flush=()=>{if(t){clearTimeout(t);}run();};
  f.cancel=()=>{if(t)clearTimeout(t);t=null;last=null;};
  return f;
}

/* ---------------------------------------------------------------- bridge adapter */
const CALLS=['getAppState','getParams','setParam','setParams','loadPreset','savePreset','listPresets',
 'pickSignFile','loadSignData','putTagBack','undoOpened','clearSign','removeBackground','undoRemoveBackground', // generateSign / autoSettings: AI prompt removed from the page (Dec 27 2026); the host may still answer them, the page never calls them
 'pickOutputFolder','getSpecialFolders','setOutputFolder','export','exportPack','openFolder','installToFiveM','saveRecentColours','pickScreenColour','copyText','openHelp',
 'setPreview','previewReplay','openExternal','pickSpriteFile','loadSpriteData','setSmokeColours','listShapePresets','setShapePreset','setTextSign','windowMinimize','windowToggleMaximize','windowClose','windowStartMove','windowStartResize','log','getPreviewRules','getPreviewTextures','getPreviewPed','getPreviewPistol','getPreviewShooter','getPreviewTracers','getPreviewEffects',
 'getLicense','activateLicense','deactivateLicense','refreshLicense','getUpdateState','checkForUpdate','installUpdate', // licensing + updates (contract 1.14)
 'detectFivem','pickFivemFolder','setFivemFolder','getInstallState','installPack','undoInstall',
 'getSetupState','pickGtaFolder','runFirstRunSetup','pickCodeWalkerFolder','openCodeWalkerPage','getAbout', // the two tools calls: DEPRECATED 1.24.1, kept so old hosts don't break; the UI never calls them
 'listRecentDesigns','loadRecentDesign','deleteRecentDesign','saveRecentDesign','setExportMode',
 'getSkyEngine','importSkyFromGame','getTimeSamples','listSkyPresets','applySkyPreset','getSkyLimits','getSkyState','setSky','importSkyTexture','clearSkyTexture','renderSkyPreview','exportSky','getSkyInstallState','installSky','undoSkyInstall','pickSkyFile'];  // 1.26.0 Sky tab (Quick sky): SkyBridge (modmaker-sky/INTEGRATE-SKY.md) + pickSkyFile (kit proposal); sky/sky-ui.js  // 1.25.0: setExportMode (optional) remembers the Export options choice // Install to FiveM v2 (coding-contracts/install-contract.md); setup = first-run setup (setup-contract.md, 1.17)  // + openExternal(buyUrl) for add-on packs
const EVENTS=['onPreviewFrame','onExportDone','onStatus','onError','onParams','onSign','onProgress','onInstallDone','onEntitlements','onSpriteFile','onNetwork','onLicenseChanged','onUpdate','onInstallProgress','onSetupProgress','onSetupDone','onRecentDesignsChanged','onPreviewAssets','onExportsChanged'];
const bridge={ kind:'none' };
window.bridge=bridge;
function bridgeErr(res){ const e=new Error(res.error); e.code=res.code||null; e.data=res; return e; } // keeps {code} e.g. export -> setup_required / license_required
CALLS.push('exportConfig','importConfig'); EVENTS.push('onConfigImported'); // config Share / Import (.mmconfig, host PR #13; contract-delta-config.json). UI: config-share.js, hidden unless caps.configShare
CALLS.push('listFeatures','selectFeature'); // effect catalog: one tile per feature, coming soon refused by the host
CALLS.push('getFeatureStates','pickParticlePng','exportToFolder','installFromFolder'); // particles-save-defaults-20261024
CALLS.push('proposeName','checkName','listParticleLibrary'); // name prompt and My particles dropdown
CALLS.push('getKillFlash','setKillFlash','installKillFlash','undoKillFlash','pickTimecycleFile','exportKillFx','undoKillFx'); // Kill FX tab: its own export, backup and undo. Not part of the blood pack.
CALLS.push('activateLicensePick','pasteKey','moveKeyHere'); // 1.9.1 app191.keyBox
CALLS.push('activateLicenseFrom'); // 1.8.9: activateLicense plus the window the key was typed in
CALLS.push('getLicenseState'); // licence + 2-hour trial state (trial-note.js re-reads it after an export)
CALLS.push('discordTrialNotice','discordTrialRetry'); // 1.7.4: the "2 hours started" screen after a Discord link (discord-gate.js)
CALLS.push('testerProfileState','submitTesterProfile','skipTesterProfile'); // free passes require name/email; paid keys can Skip
CALLS.push('submitAccountPassword','skipAccountPassword'); // 1.2.0: a sign-up from before 1.2.0 is asked for a password once
CALLS.push('startBuild','cancelBuild','retryBuild'); EVENTS.push('onBuildStarted','onBuildStep','onBuildStepDone','onBuildFailed','onBuildDone'); // 1.30.0 (J) build loading screen (build-progress.js), only when caps.buildProgress
CALLS.push('listEffects','getEffectBudget','pickPresetPng'); // 1.2.4 (H2) Effects dropdown + presets (effects-ui.js), shown only when caps.effects
CALLS.push('getMarbleLooks'); // host library (modmaker/marble_looks.py), only when caps.marblesLibrary is on
CALLS.push('getShapeArt'); // starburst and shaded sphere, only when the host says art is on (shape-art.js)
CALLS.push('pickShapePng'); // 1.5.0 texture library: Your PNG on Marbles or Confetti (texture-library.js). No pass.
CALLS.push('shapePngUrl'); // 1.8.8: the picture a design's stored PNG path points at (Marbles / Confetti, Hit Marker). Missing here, the live preview drew plain dots for a reopened design
CALLS.push('getMuzzleFlashLooks'); // 1.8.9: the built-in muzzle flash pictures (tracers/muzzle-texswap.js). Missing here, a picked look showed the stock flash in the preview
CALLS.push('texlib'); EVENTS.push('onTexlibSynced'); // 1.7.6 texture libraries (texlib/texlib-picker.js, modmaker/texlib/bridge.py): page, list, thumbs, preview, add, remove (+ sync; 1.8.4: onTexlibSynced = the server library changed, the picker refreshes)
CALLS.push('savePrimaryImage'); // Firework particle, Firework pop, and Lightning cloud drops.
CALLS.push('getParityControls'); // test build: Marbles / Confetti parity controls (bloodfx-parity.js), behind MODMAKER_PARITY
CALLS.push('getLayerState','setLayerEnabled','setEffectSlot'); // 1.2.5 test1 step On/Off switches + the single Effects slot (step-toggle.js, effect-slot.js), only when caps.stepToggles
CALLS.push('scanBloodConflicts','moveBloodConflictsAside','restoreBloodConflicts'); // 1.2.0: other blood FX packs in FiveM (blood-conflicts-ui.js)
CALLS.push('onboardingState','submitSignup','continueFreeSignup','linkDiscord'); // 1.2.0 first launch: Discord screen, then the required sign-up (getAppState().onboarding). linkDiscord sends the handle only after Link.
CALLS.push('signIn','signOut','discordSignIn','forgotPassword','resetPassword','resendVerify','revealKey');
CALLS.push('useCheckoutKey'); // key window: a key bought here waits because this PC still has paid time
CALLS.push('copyCurrentKey','checkoutUrlFor'); // 1.6.8 reskin: copy the whole key on this PC (host clipboard), Buy link (account ref behind accounts.checkoutRef, off)
CALLS.push('acceptDiscord','cancelDiscordSignIn','refreshAccount','addEmail','claimOldKey','findLostKey'); EVENTS.push('onDiscordSignIn'); // accounts: Link this Discord, the non-blocking Discord sign-in (lateDiscord), verified email with no restart, add email, old key, lost key (account-screens.js)
CALLS.push('discordAccount','unlinkDiscord'); // claude/181-account-discord: Account tab Discord card, Unlink (discord-manage.js; Link / Switch go through discordSignIn)
CALLS.push('getWordTracerPicture'); EVENTS.push('onWordTracerPicture'); // 1.7.6 word tracer: the export's own word picture for the previews (preview-sim/word-tracer-sim.js)
CALLS.push('getTracerTextures','syncTracerTextures'); EVENTS.push('onTracerTextures'); // tracer texture styles loaded from the server (tracer-look.js, modmaker/tracer_textures.py): the list from this PC, a background check, its answer
CALLS.push('releaseStaleBusy'); // 1.7 M2: "busy" clears a stale lock before its one retry (failure-next.js)
CALLS.push('copyDiagnostics'); // 1.7.5 Q8 Help > Copy log / diagnostics (about-ui.js; host builds and masks the text, modmaker/diagnostics.py)
CALLS.push('getExportGuide','closeFirstLook'); EVENTS.push('onExportGuide'); // 1.8.9: has this PC had a working export, and the first one (export-guide.js)
CALLS.push('getFileCheck'); EVENTS.push('onFileCheck'); // 1.8.8: the app's own files differ from the release: a quiet line after launch (failure-next.js, modmaker/bundle_hash.py)
CALLS.push('preflightFix'); // 1.8.9: the fix button when this PC stopped an export before the build (failure-next.js, modmaker/preflight.py)
CALLS.push('trackUi','openLogFolder'); // 1.2.0 journey: onboarding screen, tab opened, preview used (host allowlist: modmaker/funnel.py PAGE_EVENTS)
function track(name,props){ try{ if(bridge.trackUi) Promise.resolve(bridge.trackUi(name,props||{})).catch(()=>{}); }catch(e){} }
CALLS.push('addMarbleModel','pickMarbleModel','getShapePictures'); // 3D marbles: the customer's model (marble-3d.js, modmaker/marble_3d.py)
CALLS.push('makeAnimatedNametag','animatedTagClip'); // 1.8.9 animated name tag (anim-nametag.js, modmaker/anim_nametag.py)
CALLS.push('addCutoutFrames','pickCutoutFrames','cutoutImport','stopCutoutImport','cutoutBackground'); // 1.8.9 animated cutouts: the customer's GIF or PNGs (bfx-flipbook.js, modmaker/bfx_flipbook.py)
CALLS.push('addTagFrames','pickTagFrames'); // 1.8.7 animated name tag: the customer's pictures (tag-flipbook.js, modmaker/tag_flipbook.py)
CALLS.push('getPluginInfo','savePluginImage'); // 1.7.6 plug-in panels (sprite-fx/sprite-fx.js): flags + panel data, dropped frame PNGs (modmaker/fx_plugins.py)
CALLS.push('getInstallStatus','getMotionPresets','removeParticleLibrary'); // installed-pack line (export-v2.js), motion presets, My particles remove. tests/test_bridge_calls.js checks every call the page makes
CALLS.push('importSkyPattern'); // 1.7.6 Sky pattern: the buyer's own pattern PNG (sky/sky-pattern.js, modmaker/sky_pattern.py)
CALLS.push('getSkyPackInfo','skyPackFx','saveSkyPack','loadSkyPack');
CALLS.push('getSkyElements','skyElementPicture','getSkyGradientInfo'); // 1.8.2 Sky Elements library (sky/sky-elements.js, modmaker/sky_elements.py) + Sky Gradient (sky/sky-gradient.js, modmaker/sky_gradient.py) // 1.8.1 Sky Graphics Pack: sky/sky-pack.js, modmaker/sky_pack.py. pickSkyFile('layer') picks a layer picture
CALLS.push('addSkyLayerData','skyFivemRunning','installSkyDomePack'); // 1.8.3 Sky: dropped PNGs as layers (sky-pack.js), Install to game (sky-dome.js)
CALLS.push('skyLayerFromPath'); // 1.8.4 Sky: a non-panorama PNG picked in the Sky dome card goes on the canvas as a layer (sky-dome.js)
CALLS.push('checkSkyDome','exportSkyDome'); // 1.7.6 Sky dome (Beta) + Always daytime light: sky/sky-dome.js, modmaker/sky_dome.py. pickSkyFile('dome') picks its picture
/* 1.2.4 test4: startup loader (startup/startup-loader.js, kit loading-screen-20261103). 'ready' = BOTH the host's onAppReady (or getStartupState().ready;
   older host without caps.appReady: the page decides alone) AND the page's first preview frame after init. 30 s 'Taking longer than usual' (1.8.9, was 20 s) stays in the loader. */
EVENTS.push('onAppReady','appReady','onAppLoadProgress'); CALLS.push('getStartupState','retryStartup');
EVENTS.push('onCaps'); // caps that change after the first getAppState
EVENTS.push('onSkyFile'); // the Sky picture picker's answer (latePick)
const SL=window.StartupLoader; let slHost=false, slPage=false, slInit=false, slFrame=false;
/* A module that still has to draw its first screen holds the startup loader: the Blood FX builder replaces the column this page is
   written with, and until it has, that older column is what the loader would fade into. A hold lets go by itself after SL_HOLD_MS. */
const SL_HOLD_MS=15000; let slHolds=0;
function startupHold(){ let held=true; slHolds++; const free=()=>{ if(!held) return; held=false; slHolds--; slPageCheck(); }; setTimeout(free,SL_HOLD_MS); return free; }
const startupMarks=[]; let startupReported=false;
function startupMark(name){ startupMarks.push(name+'='+Math.round(performance.now())); }
function startupReport(why){ if(startupReported) return; startupReported=true;
  const line='startup profile page: '+startupMarks.join(' ')+(why?' '+why:'');
  const b=window.bridge; if(b&&b.log) Promise.resolve(b.log('info', line)).catch(()=>{}); }
const slDone=()=>{ if(SL&&slHost&&slPage) SL.ready(); };
/* The column (startup-loader.js hides the older one) and the top tabs are settled before the loader fades. The hold's timer does not end these
   waits: a builder that never draws ends in the loader's own "Taking longer than usual" (Retry / Continue) after 30 s. */
let slColWait=false, slTabsWait=false;
const slPageCheck=()=>{ if(slPage||!slInit||!slFrame||slHolds>0||slColWait||slTabsWait) return; requestAnimationFrame(()=>requestAnimationFrame(()=>{ slPage=true; slDone(); })); };
const slFrameSeen=()=>{ if(slFrame) return; slFrame=true; startupMark('first_frame'); startupReport('first-frame'); slPageCheck(); };
const slRoot=()=>document.documentElement.classList;
const columnMissing=()=>slRoot().contains('sl-col-wait')||slRoot().contains('sl-col-none');
function columnReady(){ const was=slRoot().contains('sl-col-none'); slRoot().remove('sl-col-wait','sl-col-none'); if(was) lineMsg('app-msg',''); slColWait=false; slPageCheck(); }
function columnFailed(){ if(!columnMissing()) return; slRoot().remove('sl-col-wait'); slRoot().add('sl-col-none'); columnNote(); slColWait=false; slPageCheck(); }
// While the column is missing, its message line says so and offers the loader's Retry. A builder that still arrives clears it.
function columnNote(){ const el=$('app-msg'), x=$('btn-app-msg-x'); if(!el||!x) return; let b=$('btn-app-msg-retry'); const none=slRoot().contains('sl-col-none');
  x.hidden=none; if(!none){ if(b) b.remove(); return; }
  if(el.hidden){ $('app-msg-text').textContent=MSG.column; el.hidden=false; }
  if(!b){ b=document.createElement('button'); b.type='button'; b.className='btn sm'; b.id='btn-app-msg-retry'; b.textContent='Retry';
    b.addEventListener('click',()=>{ if(SL&&SL.onRetry) SL.onRetry(); else location.reload(); }); el.insertBefore(b,x); } }
if(window.addEventListener) window.addEventListener('startuploader:out',()=>{ if(columnMissing()) { slRoot().remove('sl-col-wait'); slRoot().add('sl-col-none'); columnNote(); } });
/* The tools put their own Beta badge / tab on after several host answers, which could land while the loader was already fading.
   Asked once here, early, so the strip has its final look first; the tools then set the same thing again. */
function settleTabs(){
  const q=new URLSearchParams(location.search), ch=window.MMChannel, F=window.MM_FEATURES||{}, html=document.documentElement;
  const feats=Promise.resolve().then(()=>bridge.getFeatureStates()).then(f=>{ f=f||{};
    if(f.killfx){ const on=f.killfx==='live'; if(!on||q.get('killfx')!=='0'){ F.killfx=on; html.classList.toggle('no-killfx',!on);
      const soon=$('modtab-killfx-soon'), badge=$('modtab-killfx-new'); if(soon) soon.hidden=on; if(badge) badge.hidden=!on; } }
    ['sound','trees'].forEach(id=>{ if(f[id]==='live'&&window.MMBeta&&(!ch||ch[id])) MMBeta.tab($('modtab-'+id)); }); });
  const fpsState=()=>new Promise(res=>{
    if(ch){ if(ch.fps&&ch.fps.call) ch.fps.call('state',{},res); else res(null); return; }
    let n=0; (function look(){ const s=window.MMFpsTool&&MMFpsTool.state(); if(s||++n>40) res(s); else setTimeout(look,50); })(); }); // browser kit: its mock loads late
  const fps=fpsState().then(s=>{ const tab=$('modtab-fps'); if(s&&s.ok&&s.enabled&&tab){ html.classList.add('fps-live'); tab.hidden=false; } });
  return Promise.race([Promise.all([feats.catch(()=>{}),fps.catch(()=>{})]), new Promise(r=>setTimeout(r,10000))]);
}
const HOOKS={}; // extension modules (license-ui.js, install-ui.js, tracers-ui.js) register here via window.MM.hook(name,fn)
function HOOK(name,...a){ let r; (HOOKS[name]||[]).forEach(f=>{ const v=f(...a); if(v!==undefined) r=v; }); return r; }
let derivedTimer=0;
const heldPointers=new Set();
if(typeof document!=='undefined'&&document.addEventListener){
  const hold=e=>{ if(e&&e.pointerId!=null) heldPointers.add(e.pointerId); };
  const drop=e=>{ if(e) heldPointers.delete(e.pointerId); };
  document.addEventListener('pointerdown',hold,true);
  document.addEventListener('pointerup',drop,true);
  document.addEventListener('pointercancel',drop,true);
}
function scheduleDerived(final){
  if(final){ clearTimeout(derivedTimer); derivedTimer=0; HOOK('derived'); return; }
  clearTimeout(derivedTimer); derivedTimer=0;
  // A preview frame slower than 120 ms lets this timer run between slider moves.
  // While a pointer is down, the release sends final and rebuilds then.
  if(heldPointers.size) return;
  derivedTimer=setTimeout(()=>{ derivedTimer=0; HOOK('derived'); },120);
}
function wrapQt(obj){
  bridge.kind='qt';
  CALLS.forEach(name=>{
    bridge[name]=(...args)=>new Promise((resolve,reject)=>{
      if(typeof obj[name]!=='function'){reject(new Error('bridge.'+name+' is not implemented in Python'));return;}
      try{ obj[name](...args,res=>{ if(res&&typeof res==='object'&&res.error){reject(bridgeErr(res));} else resolve(res); }); }catch(e){reject(e);}
    });
  });
  EVENTS.forEach(evt=>{ if(obj[evt]&&obj[evt].connect) obj[evt].connect((...a)=>{ if(typeof bridge[evt]==='function') bridge[evt](...a); }); });
  onTheWay('setParam',k=>[k]); onTheWay('setParams',o=>Object.keys(o||{})); onTheWay('setSmokeColours',(c,o)=>smokeKeys((o||{}).mode==='gradient'));
  onTheWay('savePrimaryImage',slot=>(DROPPED.find(d=>d[0]===slot)||[]).slice(1));
  watchWrites();
  latePick(bridge);
  lateDiscord(bridge);
}
/* 1.9.1: what was picked and the host has not answered yet: setting -> its newest pick (wholeDesign). The host answers in order. */
const picks=new Map(), smokeKeys=gradient=>['smoke-colour-mode','smoke-random-shades',gradient?'smoke-gradient':'colour-smoke'];
function picked(ids){ const mark={}; ids.forEach(k=>picks.set(k,mark)); return ()=>ids.forEach(k=>{ if(picks.get(k)===mark) picks.delete(k); }); }
function onTheWay(name,ids){ const call=bridge[name]; bridge[name]=(...a)=>{ const done=picked(ids(...a)), r=call(...a); r.then(done,done); return r; }; }
/* pickSkyFile answers {pending} at once: the host opens the dialog after the call has returned, and sends the picture as onSkyFile.
   Callers still await one answer: {ok, path, name, url} or {ok:false, cancelled:true}. An answer with no pending passes straight through. */
function latePick(b){
  const ask=b.pickSkyFile; if(typeof ask!=='function') return;
  let waiting=[];
  b.onSkyFile=r=>{ const w=waiting; waiting=[]; w.forEach(f=>f(r||{ok:false,cancelled:true})); };
  b.pickSkyFile=(...a)=>{ let take; const late=new Promise(res=>{ take=res; }); waiting.push(take); // listening before the call, so the answer cannot be missed
    const drop=()=>{ waiting=waiting.filter(f=>f!==take); };
    return Promise.resolve().then(()=>ask(...a)).then(r=>{ if(r&&r.pending) return late; drop(); return r; }, e=>{ drop(); throw e; }); };
}
/* discordSignIn answers {pending} at once: the host waits for the browser on a worker thread, so the window never freezes,
   and sends the result as onDiscordSignIn. Callers await one answer: {ok, account, needsEmail} | {linkOffer, linkToken} | {ok:false, code, error}.
   The page stops waiting by itself a little after the host's own limit, so a lost answer can never leave a button busy for ever. */
const DISCORD_WAIT_MS=200000;
function lateDiscord(b){
  const ask=b.discordSignIn; if(typeof ask!=='function') return;
  let waiting=[];
  b.onDiscordSignIn=r=>{ const w=waiting; waiting=[]; w.forEach(f=>f(r||{ok:false,code:'discord_failed',error:"Discord sign-in didn't finish. Try again."})); };
  b.discordSignIn=(...a)=>{ let take; const late=new Promise(res=>{ take=res; }); waiting.push(take);
    const drop=()=>{ waiting=waiting.filter(f=>f!==take); };
    return Promise.resolve().then(()=>ask(...a)).then(r=>{ if(!(r&&r.pending)){ drop(); return r; }
      const timer=setTimeout(()=>{ drop(); take({ok:false,code:'discord_timeout',error:"Discord sign-in didn't finish in time. Try again."}); },DISCORD_WAIT_MS);
      return late.then(v=>{ clearTimeout(timer); return v; }); }, e=>{ drop(); throw e; }); };
}
function wrapMock(mock){
  bridge.kind='mock';
  CALLS.forEach(name=>{ bridge[name]=(...args)=>{ const f=mock[name]; if(!f) return Promise.reject(new Error('mockBridge.'+name+' missing'));
    return Promise.resolve().then(()=>f.apply(mock,args)).then(res=>{ if(res&&typeof res==='object'&&res.error) throw bridgeErr(res); return res; }); }; });
  watchWrites();
  mock.attach((evt,...a)=>{ if(typeof bridge[evt]==='function') bridge[evt](...a); });
  lateDiscord(bridge);
}
/* 1.24.2 real-fx (default ON with caps.previewEffects): the module's 'Simplified preview' tooltip shows the host message / code. A tools code
   (effects_codewalker_needed, cw_*) or a message naming the bundled tools becomes the one generic line (1.24.1: the UI never names them). */
const FX_TOOLS_MSG='Preview tools missing. Reinstall ModMaker Pro.', FX_TOOLS_RE=/code\s*walker|dexyfex/i;
function fxClean(r){ if(!r||typeof r!=='object') return r; const tools=/codewalker|^cw_/i.test(String(r.code||''))||FX_TOOLS_RE.test(String(r.message||''));
  return tools?Object.assign({},r,{message:FX_TOOLS_MSG}):r; }
function fxBridgeClean(){ const g=bridge.getPreviewEffects; if(typeof g!=='function'||g.__fxClean) return;
  const w=(...a)=>Promise.resolve(g(...a)).then(r=>r&&r.ok===false?fxClean(r):r,e=>{ if(e&&FX_TOOLS_RE.test(String(e.message||''))) e.message=FX_TOOLS_MSG; if(e&&e.data) e.data=fxClean(e.data); throw e; });
  w.__fxClean=true; bridge.getPreviewEffects=w; }
function connectBridge(){
  return new Promise((resolve,reject)=>{
    if(window.qt&&window.qt.webChannelTransport){
      const go=()=>new window.QWebChannel(window.qt.webChannelTransport,ch=>{
        if(!ch.objects.bridge){reject(new Error('No QWebChannel object named "bridge"'));return;}
        wrapQt(ch.objects.bridge); window.MMChannel=ch.objects; /* 1.3.0: combo-tab.js talks to ch.objects.combo */ resolve();
      });
      if(window.QWebChannel) go();
      else{ const s=document.createElement('script'); s.src='qrc:///qtwebchannel/qwebchannel.js'; s.onload=go; s.onerror=()=>reject(new Error('qwebchannel.js failed to load')); document.head.appendChild(s); }
    } else if(window.mockBridge){ wrapMock(window.mockBridge); resolve(); }
    else reject(new Error('No bridge: not in Qt and mock-bridge.js not loaded'));
  });
}

/* ---------------------------------------------------------------- state */
const S={
  params:{}, caps:{}, sign:null, outputFolder:'', recent:[], lastExport:null, isExample:false,
  playing:true, loop:true, gap:0, duration:2.0, t:0, exporting:false, loopLen:null, loopWant:null, loopWait:false, loopArmed:true, pvSpeed:1,
  history:[], dragStart:{}, applying:false, modType:'bloodfx', modTypes:[]
};
const SMOKE_IDS=['smoke-colour-mode','smoke-gradient','smoke-random-shades']; // sent together via bridge.setSmokeColours
const DEFAULT_GRADIENT=['#1E6BFF','#9D3BFF','#FF5CC8'];
const DIRECTION_PRESETS={ // metres on Throw, not a second Speed percent (that was scaling the throw again)
  straight:{'spark-spread':40,'spark-fall':0.2,'sparkThrowM':3.0,'spark-speed':100},
  falling:{'spark-spread':360,'spark-fall':2.5,'sparkThrowM':2.5,'spark-speed':100},
  wide:{'spark-spread':360,'spark-fall':1.0,'sparkThrowM':2.75,'spark-speed':100},
  narrow:{'spark-spread':30,'spark-fall':0.8,'sparkThrowM':3.0,'spark-speed':100}
};
const COLOUR_ROWS=[
  {key:'smoke',label:'Smoke',sub:'Also tints the flash'},
  {key:'flash',label:'Flash',follow:'smoke',followLabel:'Same as smoke'},
  {key:'sparks',label:'Sparks',sub:'Cool white reads best'},
  {key:'glitter',label:'Glitter',follow:'sparks',followLabel:'Same as sparks'},
  {key:'splat',label:'Blood splat',sub:'Saved in bloodfx.dat',mist:'Stock blood mist'}
];
const sliders={}; // id -> controller
const segs={};    // id -> controller
const toggles={}; // id -> controller

/* ---------------------------------------------------------------- param plumbing */
const senders={};
function smokeColours(){ // gaps (1.21): gradient / random shades only when caps.smokeGradient / caps.smokeRandomShades
  const mode=smokeIsGradient()?'gradient':'single', C=S.caps||{};
  return {colours:mode==='gradient'?(S.params['smoke-gradient']||DEFAULT_GRADIENT).slice(0,3):[effColour('smoke')],options:{mode,randomShades:!!C.smokeRandomShades&&!!S.params['smoke-random-shades']}};
}
/* 1.21.0 engine gaps (engine-limits.js ENGINE_GAPS): controls with no engine flag yet. Cap off -> disabled + "Soon", never sent, previews draw the engine value. */
const GAPS=window.ENGINE_GAPS||{params:{},isGap:()=>false,engineView:p=>p,dropped:()=>[]};
/* test4c (Jay 2:54 PM, "conflicting layers"): ONE smoke-slot rule for every preview (WebGL sim, 2D scene, replay).
   Any effect other than Smoke in the slot = smoke OFF. The Glitter switch (glitter-on) and the PNG auto-off rule the glitter. */
function pngSelected(p){ const kind=String(p['glitter-kind']||p['glitter-layer']||''), pp=p['particle-png']&&typeof p['particle-png']==='object'?p['particle-png']:null;
  const file=!!(p['glitter-png']||(pp&&pp.path)); if(kind==='png'&&file) return true; return !!p['particle-custom-png']&&p['particles-on']!==false&&!!(pp&&pp.path); }
function glitterOnNow(p){ const g=p['glitter-on']; return typeof g==='boolean'?g:!pngSelected(p); }
function slotView(P){ const o=Object.assign({},P||{}), fx=o['fx-effect'];
  if(fx&&fx!=='smoke'){ o['smoke-on']=false; o['wizard-smoke']=0; if(o['wizard-smoke-big']!=null) o['wizard-smoke-big']=0; }
  const g=glitterOnNow(o), png=String(o['glitter-kind']||o['glitter-layer']||'')==='png'; o['glitter-on']=typeof o['glitter-on']==='boolean'?o['glitter-on']:(g?null:false);
  if(!g&&!png){ o['wizard-burst']=0; o['glitter-amount']=0; }
  if(png&&o['glitter-on']===true&&!(+o['glitter-amount']>0)) o['glitter-amount']=100;   // the export ships stock glitter at 100% beside the PNG
  // 1.2.5 test1 step switches (modmaker/step_layers.apply_flags): an off Flash / Sparks step draws nothing; its amount is kept in S.params
  if(o['step-flash']===false){ o['wizard-flash']=0; o['flash-strength']=0; }
  if(o['step-sparks']===false){ o['wizard-spark']=0; o['sparks-on']=false; }
  return o; }
// 1.2.5 test1 Blood switch off = "Tracers only": the pack has no blood events, so the hit preview draws none of the layers either
function bloodView(o){ if(!S.bloodFxOff) return o; o=Object.assign({},o); o['sign-on']=false; o['glitter-on']=false; o['wizard-burst']=0; o['glitter-amount']=0;
  o['smoke-on']=false; o['wizard-smoke']=0; o['wizard-smoke-big']=0; o['fx-effect']='none'; o['wizard-flash']=0; o['flash-strength']=0; o['wizard-spark']=0; o['sparks-on']=false; o['particles-on']=false; o['blood-off']=true; return o; }
// rc3 (Jay audit): no crest and no supplied default tag in public builds; the preview draws only the buyer's own upload
const engineView=()=>bloodView(slotView(GAPS.engineView(S.params,S.caps||{})));
const previewSign=()=>S.sign||null;
const ENG=window.ENGINE_LIMITS||{params:{}}; // ONE limits spot (engine-limits.js, gta hardened engine)
function clampUi(id,v){ const L=ENG.params[id]; if(!L||!L.engine||v==null||v===''||isNaN(+v)) return v; const k=L.scale||1;
  return Math.min(L.engine[1]*k,Math.max(L.engine[0]*k,+v)); } // ui = engine x scale; the host divides and clamps again
const RETIRED={'spark-curve':1}; // removed control: ignore it on old presets so they still load
function sendParam(id,value,final){
  if(RETIRED[id]) return;
  value=clampUi(id,value);
  if(SMOKE_IDS.includes(id)){
    if(!senders.__smoke) senders.__smoke=throttle(()=>{ const c=smokeColours(); bridge.setSmokeColours(c.colours,c.options).catch(showError); },40);
    if(bridge.kind==='qt') picked(smokeKeys(smokeIsGradient()));
    senders.__smoke(1); if(final) senders.__smoke.flush(); return;
  }
  if(GAPS.isGap(id,S.caps||{},value)) return; // hidden for launch (no engine flag): keep it local, never in the export payload
  if(id==='timing-pulse'&&GAPS.pulseBlocked&&GAPS.pulseBlocked(S.params)) return; // conflicting logo motion: the host ignores it anyway
  if(!senders[id]) senders[id]=throttle((v)=>{ bridge.setParam(id,v).catch(e=>{ showError(e); return refused(id,v,e); }); },40);
  if(bridge.kind==='qt') picked([id]); // it goes out within 40 ms
  senders[id](value);
  if(final) senders[id].flush();
}
/* 1.9.2: the app said no to v: the page shows what the app holds, and the change is no step of Undo. A newer choice for the same setting stays. */
async function refused(id,v,e){
  if(/^Unknown param/i.test(String(e&&e.message||''))) return;           // a setting that only the page knows
  const i=S.history.findLastIndex(x=>x.kind==='one'&&x.id===id&&alike(x.next,v));
  if(i>=0){ const [no]=S.history.splice(i,1), next=S.history.slice(i).find(x=>x.kind==='one'&&x.id===id&&alike(x.prev,v)); if(next) next.prev=no.prev; paintUndo(); }
  let p; try{ p=await bridge.getParams(); }catch(_){ return; }
  if(!p||picks.has(id)||!alike(S.params[id],v)) return;
  if(id in p) S.params[id]=p[id]; else delete S.params[id];
  renderParam(id); if(localPreview) localPreview.dirty(); HOOK('derived');
}
// A colour row shows white (or the colour it follows) when its param is empty. Send what is shown, so the
// host never exports an older default the page doesn't show. Rows that follow another colour stay empty:
// the engine follows the same way ("Same as sparks").
function seedColours(){ COLOUR_ROWS.forEach(r=>{ const k='colour-'+r.key; if(!r.follow&&S.params&&S.params[k]==null) setParam(k,effColour(r.key),{final:true,noHistory:true}); }); }
function setParam(id,value,opts){ // opts: {final, silent(no bridge), noHistory}
  if(id==='particles-on'&&value===true) setTimeout(seedColours,0);
  if(XS_UI[id]) return setPictureField(id,value,opts||{});
  if(typeof value==='number') value=clampUi(id,value); // 1.21.1: the stored value is clamped too, not only what is sent
  let fadeAfter=null;
  if(id==='extra-sprite-fade-in'||id==='extra-sprite-fade-out'){ // fade-out must be 0 or later than fade-in; a later fade-in lifts fade-out
    const FI='extra-sprite-fade-in', FO='extra-sprite-fade-out', o=id===FI?FO:FI;
    if(id===FO && +value>0 && +S.params[FI]>0 && +value<=+S.params[FI]) value=xsFadeFloor(S.params[FI]);
    if(id===FI && +S.params[FO]>0 && +S.params[FO]<=+value) setParam(FO, xsFadeFloor(value), {final:true, noHistory:true});
    if(!XS.fs) XS.fs={[FI]:S.params[FI],[FO]:S.params[FO]}; // last values the host accepted
    const nv={[FI]:S.params[FI],[FO]:S.params[FO],[id]:value};
    if(xsFadeBad(nv[FI],nv[FO])){ S.params[id]=value; renderParam(id); xsFadeErr(); return; }
    if(!(opts&&opts.silent)){
      if(nv[o]!==XS.fs[o]){ const oFirst=!xsFadeBad(o===FI?nv[FI]:XS.fs[FI],o===FO?nv[FO]:XS.fs[FO]); if(oFirst){ sendParam(o,nv[o],true); XS.fs[o]=nv[o]; } else fadeAfter=o; }
      XS.fs[id]=value; } }
  opts=opts||{}; if(localPreview) localPreview.dirty();
  const prev=S.params[id];
  S.params[id]=value;
  if(id==='wizard-smoke'&&value!=null&&(S.params['fx-effect']||'smoke')==='smoke') S.params['smoke-on']=+value>0;   // test4c: amount and switch are one truth
  renderParam(id);
  if(!opts.silent) sendParam(id,value,!!opts.final);
  if(fadeAfter){ sendParam(fadeAfter,S.params[fadeAfter],true); XS.fs[fadeAfter]=S.params[fadeAfter]; }
  if(opts.final&&!opts.noHistory){
    const before=(id in S.dragStart)?S.dragStart[id]:prev; delete S.dragStart[id];
    if(JSON.stringify(before)!==JSON.stringify(value)) pushHistory({kind:'one',id,prev:before,next:value});
  }
  afterParamChange(id);
  if(opts.final&&!opts.noHistory&&!opts.silent) HOOK('edit',id); // 1.24.0: stepper + Recent designs (unsaved edits)
  if(opts.local) HOOK('edit',id); // a batched write already reached the host; still mark the design edited
  if(!opts.noDerived) scheduleDerived(!!opts.final);
}
/* 1.9.1: a whole design (it has the pack's name, the host's rule in setParams) takes the place of the one before, all of it. A setting
   that it lacks is off: S.optional names those. The page's own keys (xs-*) stay. later: what the host only sets after opening it. */
const DROPPED=[['fw-pop-png','fw-pop-png','fw-pop-png-url'],['fw-png','fw-png','fw-png-url'],['fw-tex-png','fw-tex-png','fw-tex-png-url'],
  ['ln-cloud','ln-cloud-png','ln-cloud-url']], seenAt={}; // a firework or lightning picture: [its place, its file, where the page sees it]
function wholeDesign(p,later){
  const P=S.params, q=Object.fromEntries(Object.entries(p).filter(([k])=>!later.has(k)));
  DROPPED.forEach(([place,file,url])=>{ if(later.has(file)) return;
    if(P[file]&&P[url]) seenAt[P[file]]=P[url];
    if((q[file]||'')!==(P[file]||'')){ if(window.MMLightning&&MMLightning.clear) MMLightning.clear(place); delete P[url]; if(seenAt[q[file]]) q[url]=seenAt[q[file]]; }
    if(!((file+'-missing') in q)) delete P[file+'-missing']; });
  (S.optional||[]).forEach(k=>{ if(!(k in q)&&!later.has(k)) delete P[k]; });
  return q;
}
function applyParams(p,fromBridge,opened){ // full or partial object from bridge/preset/undo; no echo to bridge when fromBridge; opened: the answer to opening a design
  S.applying=true;
  if('pack-name' in p) p=wholeDesign(p,opened?picks:new Map());
  const fix={}; // 1.21.1: presets / stored values outside gta's final ranges are clamped on load, and the clamped value goes back to the host (engine exit 2 otherwise)
  Object.keys(p).forEach(k=>{ if(RETIRED[k]){ delete S.params[k]; return; } let v=p[k]; const L=ENG.params[k]; if(L&&L.engine&&typeof v==='number'){ const c=clampUi(k,v); if(c!==v){ v=c; fix[k]=c; } } S.params[k]=v; renderParam(k); }); if(localPreview) localPreview.dirty();
  Object.keys(fix).forEach(k=>{ if(!GAPS.isGap(k,S.caps||{})) bridge.setParam(k,fix[k]).catch(showError); });
  S.applying=false;
  renderAllDerived();
}
function renderParam(id){
  const v=S.params[id];
  if(id.startsWith('tracer-')){ HOOK('renderTracers',id); return; } // tracers-ui.js (null = Stock)
  if(sliders[id]) sliders[id].set(v);
  else if(segs[id]) segs[id].set(v);
  else if(toggles[id]) toggles[id].set(v);
  else if(id.startsWith('colour-')) renderColours();
  else if(id==='pack-name') renderPackName();
  else if(id==='extra-sprite'||id.startsWith('extra-sprite-')) renderSprites();
  else if(id==='sign-motion'||id==='tag-move'){ renderLogoMotion(); renderSignSpin(); renderPulse(); }
  else if(id.startsWith('tag-')) renderTagMoveSliders();
  else if(id==='sign-spin') renderSignSpin();
  else if(id==='smoke-gradient') renderSmokeColours();
  else if(id.startsWith('shape-')||id.startsWith('look-')||id==='addon-look') renderShapes();
}
const SPARK_ARM=['spark-speed','spark-fall','spark-drag','spark-length','spark-spread','spark-duration','sparkThrowM','spark-glow','spark-amount','spark-direction','colour-sparks'];
const BURST_ARM=['glitter-size','colour-glitter','particle-speed','particle-spin','particle-gravity','particle-motion','particle-flow','particle-spread','particle-spray','particle-opacity','particle-size','particle-size-var'];
function afterParamChange(id){
  if((id==='spark-spread'||id==='spark-fall')&&!S.applyingPreset){
    const d=S.params['spark-direction']; const pre=DIRECTION_PRESETS[d];
    if(pre&&Math.abs(pre[id]-S.params[id])>1e-6){ S.params['spark-direction']='custom'; segs['spark-direction'].set('custom'); sendParam('spark-direction','custom',true); }
  }
  if(!S._armLayer&&!S.applying){
    if(SPARK_ARM.indexOf(id)>=0&&(S.params['sparks-on']===false||(S.params['wizard-spark']!=null&&+S.params['wizard-spark']<=0))){
      S._armLayer=true; try{ S.params['sparks-on']=true; S.params['spark-amount']=Math.max(40,+S.params['spark-amount']||0); setParam('wizard-spark',80,{final:true,noHistory:true}); sendParam('sparks-on',true,true); sendParam('spark-amount',S.params['spark-amount'],true); } finally { S._armLayer=false; }
    } else if(BURST_ARM.indexOf(id)>=0&&S.params['wizard-burst']!=null&&+S.params['wizard-burst']<=0){
      S._armLayer=true; try{ S.params['glitter-amount']=100; setParam('wizard-burst',100,{final:true,noHistory:true}); } finally { S._armLayer=false; }
    }
  }
  if(id==='picture-flip'&&+S.params['picture-flip']>0&&(S.params['picture-spin-style']||'none')==='none') setParam('picture-spin-style','flip',{final:true,noHistory:true});
  if(id==='picture-spin-style'&&S.params['picture-spin-style']==='none'&&+S.params['picture-flip']>0) setParam('picture-flip',0,{final:true,noHistory:true});
  if(id==='flash-strength'&&S.params['wizard-flash']!=null) S.params['wizard-flash']=+S.params['flash-strength']; // the host routes it through the step amount
  if(id==='glitter-amount'&&S.params['wizard-burst']!=null) S.params['wizard-burst']=+S.params['glitter-amount'];
  if(!S._syncSpark&&id==='spark-amount'&&S.params['wizard-spark']!=null){
    const n=Math.min(200,Math.max(10,+S.params['spark-amount']||10));
    if(Math.abs(+S.params['wizard-spark']-n)>1e-6){
      S._syncSpark=true; try{ setParam('wizard-spark', n, {final:true,noHistory:true}); } finally { S._syncSpark=false; }
    }
  }
  renderAllDerived();
}
function renderAllDerived(){
  $('sec-smoke').classList.toggle('off',S.params['smoke-on']===false);
  $('sec-sparks').classList.toggle('off',S.params['particles-on']===false);
  const hang=S.params['timing-hang'], fs=+S.params['flash-strength'];
  $('timing-summary').textContent=(S.caps||{}).timingHang!==false?`Flash ${fs>0?fs+'%':'off'} · ${(hang/100).toFixed(1)}× hang time`:`Flash ${fs>0?fs+'%':'off'}`;
  renderColours(); renderSmokeColours(); renderShapes(); renderPackName(); renderExportNote(); renderSprites(); renderLogoMotion(); renderSignSpin(); renderPulse(); paintSpinStyles(); HOOK('renderTracers'); HOOK('derived');
}
function paintSpinStyles(){
  [['particle-spin-style','flat'],['picture-spin-style','none']].forEach(([id,fallback])=>{
    const el=$(id); if(!el) return;
    const cur=S.params[id]||fallback;
    el.querySelectorAll('[data-value]').forEach(b=>b.classList.toggle('on', b.dataset.value===cur));
  });
}

/* ---------------------------------------------------------------- history (undo) */
function pushHistory(e){ S.history.push(e); if(S.history.length>100) S.history.shift(); paintUndo();
  if(press&&press.step&&!press.wrote&&!press.going&&e.kind==='all') press=null;     // that press is over and written down: a whole design after it is a step of its own
  if(press&&!holds){ press.own.push(e); press.wrote=true; whenCalm(press); } }
const paintUndo=()=>{ $('btn-undo').disabled=!S.history.some(e=>!e.open); };
const alike=(a,b)=>JSON.stringify(a==null?null:a)===JSON.stringify(b==null?null:b);
/* 1.9.2: what one press on an effect card changes is one step of Undo, with everything the app changed along with it. The cards write in many ways (the
   app first, several settings at once, while a slider moves). Most of that was never written down, so Undo took back an older change instead. So
   the app's settings before the press are compared with those after it: when nothing is written any more, or when the next press comes. */
const ON_CARDS='#bfx,#pop-colour,#txl-modal,#uip-list', WRITES=/^(set(Param|Smoke|Layer|Effect|Shape)|save(Primary|Plugin)|make|animatedTag|cutout|(add|pick)(Cutout|Marble|Tag)|pickShape|pickPreset)/;
let press=null, holds=0, undoing=Promise.resolve();      // press: {was: the settings before it, own: steps that the writers wrote down, step: its step so far}
const typing=t=>t.tagName==='TEXTAREA'||t.tagName==='INPUT'&&!/^(range|checkbox|radio|button)$/.test(t.type);     // a word typed into a field is one change, an arrow key on a slider is one each
const setting=()=>document.body.classList.contains('bfx-busy');              // the cards are writing one change, setting by setting
const wheelOpen=()=>!!$('pop-colour')&&!$('pop-colour').hidden;
function newPress(e){
  const t=e.target; if(holds||!bridge.kind||!t||!t.closest||e.repeat) return;
  const on=(document.body.dataset.mod||'bloodfx')==='bloodfx'&&!!t.closest(ON_CARDS);
  if(press&&wheelOpen()&&t.closest('#pop-colour')) return;                 // the color wheel is one change, from open to Done or Cancel
  if(press&&setting()) return;                                            // the change of that press is not done yet: a second click, or one somewhere else, does not cut it in two
  if(e.type==='keydown'&&(/^(Control|Shift|Alt|Meta|Tab)$/.test(e.key)||on&&press&&(typing(t)?press.field===t||!press.wrote:!press.wrote&&!press.step))) return;
  if(e.type==='input'||e.type==='change'){ if(!on) return; if(press&&(press.field===t||!press.step&&(!press.wrote||!press.field))){ press.field=t; return; } }
  endPress(); press=on?{was:bridge.getParams(),seen:Object.fromEntries(DROPPED.map(([,,url])=>[url,S.params[url]||null])),own:[],going:0,field:/^(input|change)$/.test(e.type)?t:null}:null; }
if(typeof document!=='undefined'&&document.addEventListener) ['pointerdown','keydown','drop','input','change'].forEach(n=>document.addEventListener(n,newPress,true));
function watchWrites(){ CALLS.filter(n=>WRITES.test(n)).forEach(name=>{ const call=bridge[name];
  bridge[name]=(...a)=>{ const p=holds?null:press, r=call(...a); if(!p) return r; p.wrote=true; p.going++; const done=()=>{ p.going--; whenCalm(p); }; r.then(done,done); return r; }; }); }
function whenCalm(p){ if(p!==press) return; clearTimeout(p.timer); p.timer=setTimeout(()=>{ if(p!==press||!p.wrote) return;
  if(p.going||heldPointers.size||wheelOpen()||setting()) return whenCalm(p); endPress(); },100); }
function endPress(){
  const p=press; if(!p||!p.wrote) return p&&p.step&&p.step.ready;
  p.wrote=false; clearTimeout(p.timer);
  const own=p.own.filter(e=>S.history.includes(e)), e=p.step||(p.step={kind:'all',part:true,prev:{}}); p.own=[];
  if(own.some(x=>x.opened)){ press=null; return; }                         // a design was opened: that is its own step
  const gone=x=>{ const i=S.history.indexOf(x); if(i>=0) S.history.splice(i,1); };
  own.forEach(gone); gone(e); e.open=true; S.history.push(e); paintUndo();
  const backs=own.filter(x=>x.back).map(x=>x.back).reverse(), was=e.back; if(backs.length) e.back=()=>Promise.all(backs.concat(was||[]).map(f=>f()));
  p.kept=(p.kept||[]).concat(own.filter(x=>x.kind==='one'));
  return e.ready=Promise.all([p.was,bridge.getParams()]).then(([a,b])=>{ const prev={};
    new Set([...Object.keys(a),...Object.keys(b)]).forEach(k=>{ if(k!=='pack-name'&&!(k==='sign-motion'&&a[k]==null)&&!alike(a[k],b[k])) prev[k]=a[k]==null?null:a[k]; });
    const first={}; p.kept.forEach(x=>{ if(!(x.id in first)) first[x.id]=x.prev; });
    Object.keys(first).forEach(k=>{ if(!(k in a)&&!(k in b)&&!alike(first[k],S.params[k])) prev[k]=first[k]; });     // what only the page holds
    DROPPED.forEach(([,file,url])=>{ if(file in prev) prev[url]=p.seen[url]; });
    e.prev=prev; }).catch(()=>{}).then(()=>{ e.open=false; if(!Object.keys(e.prev).length&&!e.back) gone(e); paintUndo(); }); }
/* The Name tag step writes its steps down itself (ui-preview-tag.js). */
function ownStep(on){ if(!on){ holds--; return; } const last=endPress(); press=null; holds++; return last; }
/* The button and Ctrl+Z: a change that is still being made is finished first and then taken back, and one Undo waits for the other. */
function undoPress(){ undoing=undoing.then(changeMade).then(()=>{ endPress(); press=null; return lastStep(); }).then(undo).catch(showError); }
async function changeMade(){ for(let n=0;n<2000&&(holds||press&&(press.going||setting()));n++) await new Promise(ok=>setTimeout(ok,30)); }     // a minute at most
async function lastStep(){ const last=()=>S.history[S.history.length-1]; for(let e;(e=last())&&e.ready;){ await e.ready; if(last()===e) return; } }      // a press that changed nothing takes itself away
function undo(){
  const e=S.history.pop(); $('btn-undo').disabled=!S.history.some(x=>!x.open);
  if(!e) return;
  toast('Undone','ok',1400);
  return putBack(e).then(()=>HOOK('undone',e)).catch(showError);
}
async function putBack(e){          // one step back; also what a refused file had already changed (ui-preview-tag.js)
  let sent=null;
  if(e.kind==='one'){ S.params[e.id]=e.prev; renderParam(e.id); sendParam(e.id,e.prev,true); afterParamChange(e.id); }
  else if(e.kind==='all'){ if(e.part) DROPPED.forEach(([place,file])=>{ if(!(file in e.prev)) return; if(window.MMLightning&&MMLightning.clear) MMLightning.clear(place); delete S.params[file+'-missing']; });
    const FB=window.MMBfxFlipbook; if(FB&&FB.missing&&!e.part) Object.assign(e.prev,FB.missing(e.prev)); applyParams(e.prev); const prev=Object.fromEntries(Object.entries(e.prev).filter(([k])=>!/^xs-\d+-|^(fw|ln)-.+-(url|missing)$/.test(k))); /* xs-<i>-* are UI-only slider ids; where the page sees a firework picture too */
    const all=()=>bridge.setParams(GAPS.exportParams?GAPS.exportParams(prev,S.caps||{}):prev);
    // a design was opened: the host has the one before as it was, also what the page was never told (its files, its name tag picture)
    sent=e.opened?bridge.undoOpened(e.opened).then(async r=>{ applyParams(await bridge.getParams()||{},true,true); if(r&&r.note) toast(r.note,'err',4200); },all):all(); }
  const back=e.back&&e.back(); // 1.8.9: a loaded design's rows outside S.params (trees-tool.js puts it there)
  await sent; await back;
}
function snapshot(){ return JSON.parse(JSON.stringify(S.params)); }

/* ---------------------------------------------------------------- slider component */
function buildSlider(el){
  const d=el.dataset, id=el.id, sch=(window.MM_CONTROLS||{})[id];
  if(sch){ d.min=sch.min; d.max=sch.max; d.step=sch.step; d.default=sch.neutral!=null?sch.neutral:sch.default; } // controls.json is the one source; the tick marks the template value
  const min=+d.min, max=+d.max, step=+d.step, def=+d.default, dec=decimals(d.step);
  el.innerHTML=`<div class="lab"><span>${esc(d.label)}</span><em>${esc(d.hint||'')}</em></div>
    <label class="num" id="${id}-field"><input id="${id}-num" inputmode="decimal" aria-label="${esc(d.label)}" spellcheck="false"><i>${esc(d.unit||'')}</i></label>
    <div class="track" id="${id}-track" role="slider" tabindex="0" aria-label="${esc(d.label)}" aria-valuemin="${min}" aria-valuemax="${max}">
      <span class="f"></span><span class="tick" style="left:${(def-min)/(max-min)*100}%" title="Default"></span><span class="k"></span></div>
    <div class="err" hidden></div>`;
  const track=el.querySelector('.track'), fill=el.querySelector('.f'), knob=el.querySelector('.k'), input=el.querySelector('input'), field=el.querySelector('.num'), err=el.querySelector('.err');
  const fmt=v=>Number(v).toFixed(dec), zl=d.zeroLabel||''; // data-zero-label: what the field shows at 0 (e.g. "Off")
  const show=v=>{ const z=!!zl&&+v===0; field.classList.toggle('zero',z); return z?zl:fmt(v); };
  let lim=max, soft=null; // lim: a temporary hard max (e.g. 390 for simulated logo spin); soft: a non-blocking practical-max mark
  const snap=v=>clamp(Math.round((v-min)/step)*step+min,min,lim);
  let disabled=false;
  const ctl={
    el,min,max,step,def,
    set(v){ v=+v; if(isNaN(v)) return; const p=(v-min)/(max-min)*100;
      fill.style.width=p+'%'; knob.style.left=p+'%'; track.setAttribute('aria-valuenow',v); track.setAttribute('aria-valuetext',zl&&v===0?zl:fmt(v)+(d.unit||''));
      if(document.activeElement!==input) input.value=show(v); field.classList.remove('invalid'); err.hidden=true; },
    disable(on,tip){ disabled=on; el.classList.toggle('disabled',on); input.disabled=on; track.tabIndex=on?-1:0; if(on&&tip){el.dataset.tip=tip;} else delete el.dataset.tip; },
    setLimit(v){ lim=v==null?max:Math.min(max,v); let o=track.querySelector('.lim'); const tip='Up to '+fmt(lim)+(d.unit?(' '+d.unit):''); if(lim<max){ if(!o){ o=document.createElement('span'); o.className='lim'; track.appendChild(o); } o.style.left=((lim-min)/(max-min)*100)+'%'; o.title=tip; } else if(o) o.remove(); track.setAttribute('aria-valuemax',lim); track.title=tip; input.title=tip; },
    setSoft(v){ soft=v; let o=track.querySelector('.soft'); if(v!=null){ if(!o){ o=document.createElement('span'); o.className='soft'; track.appendChild(o); } o.style.left=((clamp(v,min,max)-min)/(max-min)*100)+'%'; o.title='Practical max ≈ '+Math.round(v); } else if(o) o.remove(); },
    get limit(){ return lim; }
  };
  const fromX=x=>{ const r=track.getBoundingClientRect(); return snap(min+clamp((x-r.left)/r.width,0,1)*(max-min)); };
  track.addEventListener('pointerdown',e=>{ if(disabled||e.button!==0) return; e.preventDefault(); track.focus();
    try{ track.setPointerCapture(e.pointerId); }catch(err){}
    track.classList.add('drag'); S.dragStart[id]=S.params[id];
    setParam(id,+fmt(fromX(e.clientX)));
    let mx=0, mf=0; // 1.2.4 (m2): one slider update per frame while dragging; the release still sets the exact final value
    const mv=ev=>{ mx=ev.clientX; if(!mf) mf=requestAnimationFrame(()=>{ mf=0; setParam(id,+fmt(fromX(mx))); }); };
    const up=ev=>{ if(mf){ cancelAnimationFrame(mf); mf=0; } try{ track.releasePointerCapture(e.pointerId); }catch(err){} track.classList.remove('drag'); track.removeEventListener('pointermove',mv); track.removeEventListener('pointerup',up); track.removeEventListener('pointercancel',up); setParam(id,+fmt(fromX(ev.clientX)),{final:true}); };
    track.addEventListener('pointermove',mv); track.addEventListener('pointerup',up); track.addEventListener('pointercancel',up);
  });
  track.addEventListener('dblclick',()=>{ if(!disabled) setParam(id,def,{final:true}); });
  track.addEventListener('keydown',e=>{ if(disabled) return; const k=e.key; let v=(S.params[id]==null?def:+S.params[id]); const big=e.shiftKey?10:1;
    if(k==='ArrowRight'||k==='ArrowUp') v+=step*big; else if(k==='ArrowLeft'||k==='ArrowDown') v-=step*big;
    else if(k==='Home') v=min; else if(k==='End') v=lim; else if(k==='PageUp') v+=step*10; else if(k==='PageDown') v-=step*10; else return;
    e.preventDefault(); setParam(id,+fmt(snap(v)),{final:true}); });
  const commit=()=>{ if(disabled){ input.value=show(S.params[id]==null?def:+S.params[id]); return true; }
    // the field still shows the value it was given (e.g. 2.75 shown as 2.8): leaving it untouched writes nothing back
    if(S.params[id]!=null&&input.value===show(+S.params[id])){ field.classList.remove('invalid'); err.hidden=true; return true; }
    const raw=input.value.replace(',','.').replace(/[^\d.\-]/g,''); const v=zl&&input.value.trim().toLowerCase()===zl.toLowerCase()?0:parseFloat(raw);
    if(isNaN(v)||v<min||v>lim){ field.classList.add('invalid'); err.textContent=`Use ${fmt(min)}–${fmt(lim)}`; err.hidden=false; return false; }
    setParam(id,+fmt(snap(v)),{final:true}); return true; };
  input.addEventListener('keydown',e=>{ if(e.key==='Enter'){ if(commit()) input.blur(); } else if(e.key==='Escape'){ input.value=show(S.params[id]); field.classList.remove('invalid'); err.hidden=true; input.blur(); }
    else if(e.key==='ArrowUp'||e.key==='ArrowDown'){ e.preventDefault(); setParam(id,+fmt(snap((S.params[id]==null?def:+S.params[id])+(e.key==='ArrowUp'?1:-1)*step*(e.shiftKey?10:1))),{final:true}); input.value=show(S.params[id]); } });
  input.addEventListener('blur',()=>{ if(!commit()){ /* keep invalid state visible until fixed */ } });
  input.addEventListener('wheel',e=>{ if(document.activeElement!==input||disabled) return; e.preventDefault(); setParam(id,+fmt(snap((S.params[id]==null?def:+S.params[id])+(e.deltaY<0?1:-1)*step)),{final:true}); input.value=show(S.params[id]); },{passive:false});
  sliders[id]=ctl; S.params[id]=def; ctl.set(def); ctl.setLimit(null);
  return ctl;
}

/* ---------------------------------------------------------------- segmented + toggles */
function buildSeg(el,onPick){
  const id=el.id, btns=[...el.querySelectorAll('button')];
  btns.forEach(b=>{ b.setAttribute('role','radio'); b.addEventListener('click',()=>{ if(b.disabled) return; onPick(b.dataset.value); }); });
  el.addEventListener('keydown',e=>{ if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft') return; const en=btns.filter(b=>!b.disabled); let i=en.findIndex(b=>b.classList.contains('on')); i=(i+(e.key==='ArrowRight'?1:-1)+en.length)%en.length; en[i].focus(); en[i].click(); e.preventDefault(); });
  const ctl={ set(v){ btns.forEach(b=>{ const on=b.dataset.value===String(v); b.classList.toggle('on',on); b.setAttribute('aria-checked',on); }); } };
  segs[id]=ctl; return ctl;
}
function buildToggle(el,onChange){
  const id=el.id;
  el.addEventListener('click',e=>{ e.stopPropagation(); if(el.disabled) return; onChange(!el.classList.contains('on')); });
  el.addEventListener('keydown',e=>{ if(e.key===' '||e.key==='Enter') e.stopPropagation(); });
  const ctl={ set(v){ el.classList.toggle('on',!!v); el.setAttribute('aria-checked',!!v); } };
  toggles[id]=ctl; return ctl;
}

/* ---------------------------------------------------------------- accordion */
function setOpen(sec,open){ if(HOOK('setOpen',sec,open)===true) return; const el=$('sec-'+sec); el.classList.toggle('open',open); el.querySelector('.sh').setAttribute('aria-expanded',open); }
function openOnly(list){ if(HOOK('openOnly',list)===true) return; ['shapes','sprites','sign','smoke','sparks','colours','timing'].forEach(s=>setOpen(s,list.includes(s))); $('panel-scroll').scrollTop=0; }
function initAccordion(){
  document.querySelectorAll('.sec .sh').forEach(sh=>{
    const sec=sh.parentElement.dataset.sec;
    const tog=()=>setOpen(sec,!sh.parentElement.classList.contains('open'));
    sh.addEventListener('click',e=>{ if(e.target.closest('.tog')) return; tog(); });
    sh.addEventListener('keydown',e=>{ if(e.target!==sh) return; if(e.key==='Enter'||e.key===' '){ e.preventDefault(); tog(); } });
  });
}

/* ---------------------------------------------------------------- spark direction */
function applyDirection(v){
  const pre=DIRECTION_PRESETS[v]; if(!pre) return;
  const before=snapshot();
  S.params['spark-direction']=v; segs['spark-direction'].set(v); sendParam('spark-direction',v,true);
  // animate both sliders over 180 ms, sending throttled values, then final
  const from={}; Object.keys(pre).forEach(k=>from[k]=+S.params[k]);
  const t0=performance.now(); S.applyingPreset=true;
  const stepAnim=now=>{ const u=Math.min(1,(now-t0)/180), e=1-Math.pow(1-u,3);
    Object.keys(pre).forEach(k=>{ const c=sliders[k]; const val=+(from[k]+(pre[k]-from[k])*e).toFixed(decimals(c.step)); setParam(k,u<1?val:pre[k],{final:u>=1,noHistory:true}); });
    if(u<1) requestAnimationFrame(stepAnim); else { S.applyingPreset=false; pushHistory({kind:'all',prev:before});
    // Restart the same seed. A new seed looked like a normal replay, so Falling and Wide never read as different.
    S.playing=true; renderTransport();
    if(localPreview){ localPreview.set('preview-time',0); localPreview.set('preview-playing',true); }
  } };
  requestAnimationFrame(stepAnim);
}

/* ---------------------------------------------------------------- colours */
const effColour=k=>{ const row=COLOUR_ROWS.find(r=>r.key===k); const v=S.params['colour-'+k]; return (v==null&&row.follow)?effColour(row.follow):(v||'#FFFFFF'); };
function buildColourRows(){
  $('colours-rows').innerHTML=COLOUR_ROWS.map(r=>`<div class="crow" id="colour-${r.key}">
    <button class="sw" id="colour-${r.key}-swatch" aria-label="${r.label} colour"></button>
    <span class="cl">${r.label}<small>${r.sub||''}${r.mist?` · <span class="stock-blood-mist" title="In game, bloodfx.dat tints the splat only. The flying mist stays the stock dark red.">${r.mist}</span>`:''}</small></span>
    ${r.follow?`<button class="linked" id="colour-${r.key}-link" data-tip="Click to pick its own colour">${ic('link',14)}${r.followLabel}</button>
      <button class="ib icon" id="colour-${r.key}-relink" aria-label="${r.followLabel} again" data-tip="${r.followLabel} again" style="height:30px;padding:0 6px" hidden>${ic('link',14)}</button>`:''}
    <button class="hex" id="colour-${r.key}-hex"></button></div>`).join('')
    +`<div class="row2" id="colour-rainbow-row"><span>Full rainbow <em class="hint" id="colour-rainbow-hint">every colour in one hit</em></span><button class="tog" id="colour-full-rainbow" role="switch" aria-checked="false" aria-label="Full rainbow" data-needs="fullRainbow"></button></div>`
    +`<div class="note" id="colour-lime-note" hidden><i data-ic="info" data-s="13"></i><span></span></div>`;
  buildToggle($('colour-full-rainbow'),v=>setParam('colour-full-rainbow',v,{final:true}));
  COLOUR_ROWS.forEach(r=>{
    const open=()=>{
      const row=$(`colour-${r.key}`);
      // On the classic page a gradient is edited in the Smoke section. On the Blood FX card the swatch is the
      // custom colour, and it always opens this wheel (the export reads colour-smoke as --smoke).
      if(r.key==='smoke'&&smokeIsGradient()&&!(row&&row.closest('#bfx'))){
        setOpen('smoke',true); const box=$('smoke-colour'); if(box) box.scrollIntoView({block:'center',behavior:'smooth'}); return; }
      openWheel(r.key); };
    $(`colour-${r.key}-swatch`).addEventListener('click',open);
    $(`colour-${r.key}-hex`).addEventListener('click',open);
    if(r.follow){
      $(`colour-${r.key}-link`).addEventListener('click',()=>{ setParam('colour-'+r.key,effColour(r.follow),{final:true}); openWheel(r.key); });
      $(`colour-${r.key}-relink`).addEventListener('click',()=>setParam('colour-'+r.key,null,{final:true}));
    }
  });
}
function renderColours(){
  if(toggles['colour-full-rainbow']) toggles['colour-full-rainbow'].set(!!S.params['colour-full-rainbow']);
  COLOUR_ROWS.forEach(r=>{
    const v=S.params['colour-'+r.key], eff=effColour(r.key);
    const sw=$(`colour-${r.key}-swatch`); if(!sw) return;
    sw.style.background=eff;
    const linked=r.follow&&v==null;
    $(`colour-${r.key}-hex`).hidden=linked; $(`colour-${r.key}-hex`).textContent=eff.toUpperCase();
    if(r.follow){ $(`colour-${r.key}-link`).hidden=!linked; $(`colour-${r.key}-relink`).hidden=linked; }
    sw.classList.toggle('sel',!!(CW.t&&CW.t.key===r.key&&CW.t.anchor===sw));
    if(r.key==='smoke'){ const g=smokeIsGradient(); if(g){ sw.style.background=gradCss(S.params['smoke-gradient']||DEFAULT_GRADIENT); $('colour-smoke-hex').textContent='Gradient'; }
      sw.parentElement.querySelector('.cl small').textContent=g?'Gradient · edit it in Smoke':'Also tints the flash'; }
  });
  $('colours-summary').innerHTML=COLOUR_ROWS.map(r=>`<span class="mini" style="background:${r.key==='smoke'&&smokeIsGradient()?gradCss(S.params['smoke-gradient']||DEFAULT_GRADIENT):effColour(r.key)}"></span>`).join('');
  const note=$('colour-lime-note'); if(note){ const msg=limeGlowWarning(S.params||{}); note.hidden=!msg; const span=note.querySelector('span'); if(span&&msg) span.textContent=msg; }
}

/* colour maths */
const hexToRgb=h=>{ h=h.replace('#',''); if(h.length===3) h=h.split('').map(c=>c+c).join(''); const n=parseInt(h,16); return [(n>>16)&255,(n>>8)&255,n&255]; };
const rgbToHex=(r,g,b)=>'#'+[r,g,b].map(x=>clamp(Math.round(x),0,255).toString(16).padStart(2,'0')).join('').toUpperCase();
function rgbToHsv(r,g,b){ r/=255;g/=255;b/=255; const mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn; let h=0;
  if(d){ if(mx===r) h=((g-b)/d)%6; else if(mx===g) h=(b-r)/d+2; else h=(r-g)/d+4; h*=60; if(h<0) h+=360; }
  return [h,mx?d/mx:0,mx]; }
function hsvToRgb(h,s,v){ const c=v*s,x=c*(1-Math.abs((h/60)%2-1)),m=v-c; let r=0,g=0,b=0;
  if(h<60)[r,g,b]=[c,x,0]; else if(h<120)[r,g,b]=[x,c,0]; else if(h<180)[r,g,b]=[0,c,x]; else if(h<240)[r,g,b]=[0,x,c]; else if(h<300)[r,g,b]=[x,0,c]; else [r,g,b]=[c,0,x];
  return [(r+m)*255,(g+m)*255,(b+m)*255]; }
const validHex=s=>/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s.trim());
function limeGlowWarning(P){
  const glow=+((P||{})['spark-glow']==null?1:P['spark-glow']); if(!(glow>=1.2)) return '';
  const lime=hex=>{ const rgb=hexToRgb(String(hex||'#000')); if(!rgb) return false; const [h,s,v]=rgbToHsv(rgb[0],rgb[1],rgb[2]); return h>=50&&h<=105&&s>=0.45&&v>=0.65; };
  return ['colour-sparks','colour-glitter','colour-flash'].some(k=>lime(P[k]))?'Lime and yellow-green with a high glow clips to yellow in game. Turn Spark glow down, or pick a colour with less green.':'';
}

/* colour wheel popover */
const CW={t:null,startVal:null,h:0,s:0,v:1}; // t = the current target {key,title,anchor,begin,get,set,cancel,keep}
function rowTarget(key,anchor){
  const row=COLOUR_ROWS.find(r=>r.key===key), id='colour-'+key;
  /* Batch 1 (ticket-0020, "picked grey, preview shows purple"): a preset can leave smoke-colour-mode = 'gradient'
     (violet stops) while the swatch shows and exports one colour (Blood FX card, or an engine without the gradient
     flag). Both previews drew that hidden gradient, so a picked grey looked purple. Picking one smoke colour now
     switches the smoke to Single; Cancel puts the gradient back. */
  const single=()=>{ if(key==='smoke'&&S.params['smoke-colour-mode']==='gradient') setParam('smoke-colour-mode','single',{final:true,noHistory:true}); };
  return {key,title:row.label+' colour',anchor:anchor||$(`colour-${key}-swatch`),
    begin(){ CW.startVal=S.params[id]; CW.startMode=S.params['smoke-colour-mode']; if(S.params[id]==null&&row.follow) S.params[id]=effColour(row.follow); },
    get:()=>effColour(key), set:(hex,final)=>{ single(); setParam(id,hex,{final,noHistory:true}); },
    cancel(){ setParam(id,CW.startVal,{final:true,noHistory:true}); if(key==='smoke'&&CW.startMode==='gradient') setParam('smoke-colour-mode','gradient',{final:true,noHistory:true}); },
    keep(){ const hex=S.params[id]; setParam(id,hex,{final:true,noHistory:true}); if(JSON.stringify(CW.startVal)!==JSON.stringify(hex)) pushHistory({kind:'one',id,prev:CW.startVal,next:hex}); return hex; }};
}
function stopTarget(i){
  const id='smoke-gradient';
  return {key:'stop'+i,title:['Start','Middle','End'][i]+' colour',anchor:$(`smoke-stop-${i+1}`),
    begin(){ CW.startVal=(S.params[id]||DEFAULT_GRADIENT).slice(); }, get:()=>(S.params[id]||DEFAULT_GRADIENT)[i],
    set:(hex,final)=>{ const a=(S.params[id]||DEFAULT_GRADIENT).slice(); a[i]=hex; setParam(id,a,{final,noHistory:true}); },
    cancel(){ setParam(id,CW.startVal,{final:true,noHistory:true}); },
    keep(){ const a=S.params[id].slice(); setParam(id,a,{final:true,noHistory:true}); if(JSON.stringify(CW.startVal)!==JSON.stringify(a)) pushHistory({kind:'one',id,prev:CW.startVal,next:a}); return a[i]; }};
}
function textTarget(which){
  const k=which==='outline'?'outlineColour':'colour';
  return {key:'text-'+which,title:which==='outline'?'Outline colour':'Text colour',anchor:$(which==='outline'?'sign-text-outline-colour':'sign-text-colour'),
    begin(){ CW.startVal=TS[k]; }, get:()=>TS[k], set:(hex)=>{ TS[k]=hex; renderTextSign(); },
    cancel(){ TS[k]=CW.startVal; renderTextSign(); }, keep(){ return TS[k]; }};
}
function drawWheel(){
  const c=$('cw-canvas'), ctx=c.getContext('2d'), N=c.width, R=N/2, img=ctx.createImageData(N,N);
  for(let y=0;y<N;y++) for(let x=0;x<N;x++){
    const dx=x-R+.5, dy=y-R+.5, r=Math.hypot(dx,dy); const i=(y*N+x)*4;
    if(r>R){ img.data[i+3]=0; continue; }
    let h=Math.atan2(dy,dx)*180/Math.PI+90; if(h<0) h+=360; h%=360;
    const [rr,gg,bb]=hsvToRgb(h,Math.min(1,r/R),1);
    img.data[i]=rr; img.data[i+1]=gg; img.data[i+2]=bb; img.data[i+3]=r>R-1?Math.round((R-r)*255):255;
  }
  ctx.putImageData(img,0,0);
}
function cwHex(){ return rgbToHex(...hsvToRgb(CW.h,CW.s,CW.v)); }
function cwRender(from){
  const hex=cwHex(), [r,g,b]=hexToRgb(hex);
  const a=(CW.h-90)*Math.PI/180, rad=CW.s*120;
  $('cw-sel').style.left=(130+rad*Math.cos(a))+'px'; $('cw-sel').style.top=(130+rad*Math.sin(a))+'px'; $('cw-sel').style.background=hex;
  const full=rgbToHex(...hsvToRgb(CW.h,CW.s,1));
  $('cw-value').style.background=`linear-gradient(${full},#000)`; $('cw-value-knob').style.top=((1-CW.v)*100)+'%';
  $('cw-value').setAttribute('aria-valuenow',Math.round(CW.v*100));
  $('cw-swatch').style.background=hex;
  if(from!=='hex'){ $('cw-hex').value=hex; $('cw-hex').classList.remove('invalid'); }
  if(from!=='rgb'){ $('cw-r').value=r; $('cw-g').value=g; $('cw-b').value=b; }
}
function cwSetHex(hex,from,final){ const [r,g,b]=hexToRgb(hex); const [h,s,v]=rgbToHsv(r,g,b); if(s>0) CW.h=h; CW.s=s; CW.v=v; cwRender(from); if(CW.t) CW.t.set(rgbToHex(r,g,b),!!final); }
function cwChanged(final){ cwRender(); if(CW.t) CW.t.set(cwHex(),!!final); }
function renderRecent(){
  $('cw-recent').innerHTML=S.recent.map((c,i)=>`<button class="sw${i===0?' sel':''}" style="width:32px;height:32px;background:${c}" data-c="${c}" aria-label="Use ${c}" title="${c}"></button>`).join('')||'<span class="note">Colours you pick show up here.</span>';
}
function openWheel(arg){
  if(!$('pop-colour').hidden) closeWheel(true);
  const t=typeof arg==='string'?rowTarget(arg):arg; CW.t=t; t.begin();
  $('cw-title').textContent=t.title;
  const [r,g,b]=hexToRgb(t.get()); [CW.h,CW.s,CW.v]=rgbToHsv(r,g,b);
  // 1.7.6 t3 (Jay, tester-3): a new / reset colour (the stock marble grey is 49%) opens at full brightness; a saved colour keeps its own
  if(t.fresh&&t.fresh()) CW.v=1;
  renderRecent(); renderSignPalette();
  const pop=$('pop-colour'); pop.hidden=false;
  // position: left of the panel, arrow pointing at the swatch that opened it (matches mockup 02)
  const anchor=t.anchor.getBoundingClientRect(), panel=$('panel').getBoundingClientRect();
  const ph=pop.offsetHeight, cy=anchor.top+anchor.height/2;
  const top=clamp(cy-243,52,window.innerHeight-ph-10);
  pop.style.left=(panel.left+8-pop.offsetWidth)+'px'; pop.style.top=top+'px';
  $('cw-arrow').style.top=clamp(cy-top-7,14,ph-28)+'px';
  cwRender(); renderColours(); renderSmokeColours(); renderTextSel();
  setTimeout(()=>$('cw-canvas').focus({preventScroll:true}),0);
}
function closeWheel(keep){
  if($('pop-colour').hidden||!CW.t) { $('pop-colour').hidden=true; return; }
  const t=CW.t;
  if(keep){
    const hex=t.keep();
    if(hex&&validHex(hex)){ S.recent=[hex,...S.recent.filter(c=>c!==hex)].slice(0,8); bridge.saveRecentColours(S.recent).catch(showError); }
  } else t.cancel();
  $('pop-colour').hidden=true; CW.t=null; renderColours(); renderSmokeColours(); renderTextSel();
}
function initWheel(){
  drawWheel();
  const wheel=$('cw-wheel');
  const pick=e=>{ const r=$('cw-canvas').getBoundingClientRect(); const dx=e.clientX-(r.left+r.width/2), dy=e.clientY-(r.top+r.height/2);
    let h=Math.atan2(dy,dx)*180/Math.PI+90; if(h<0) h+=360; CW.h=h%360; CW.s=clamp(Math.hypot(dx,dy)/(r.width/2),0,1); };
  /* Batch 1 (Nov 9 colour-wheel hover/apply): a release the wheel never saw (pointercancel, lost capture, or the
     button let go outside the window) left the move handler on, so plain hovering kept changing the colour. A drag
     now ends on pointerup, pointercancel or lostpointercapture, and a move with no button held ends it too. */
  const drag=(el,read)=>el.addEventListener('pointerdown',e=>{ e.preventDefault(); try{ el.setPointerCapture(e.pointerId); }catch(_){} read(e); cwChanged();
    let on=true; const end=(ev,apply)=>{ if(!on) return; on=false; ['pointermove','pointerup','pointercancel','lostpointercapture'].forEach((n,i)=>el.removeEventListener(n,[mv,up,cancel,cancel][i]));
      if(apply){ read(ev); cwChanged(true); } else cwChanged(true); };
    const mv=ev=>{ if(ev.buttons===0){ end(ev,false); return; } read(ev); cwChanged(); }, up=ev=>end(ev,true), cancel=ev=>end(ev,false);
    el.addEventListener('pointermove',mv); el.addEventListener('pointerup',up); el.addEventListener('pointercancel',cancel); el.addEventListener('lostpointercapture',cancel); });
  drag(wheel,pick);
  $('cw-canvas').addEventListener('keydown',e=>{ const k=e.key; if(k==='ArrowLeft') CW.h=(CW.h+357)%360; else if(k==='ArrowRight') CW.h=(CW.h+3)%360; else if(k==='ArrowUp') CW.s=clamp(CW.s+.02,0,1); else if(k==='ArrowDown') CW.s=clamp(CW.s-.02,0,1); else return; e.preventDefault(); cwChanged(true); });
  const bar=$('cw-value');
  const pv=e=>{ const r=bar.getBoundingClientRect(); CW.v=clamp(1-(e.clientY-r.top)/r.height,0,1); };
  drag(bar,pv);
  bar.addEventListener('keydown',e=>{ if(e.key==='ArrowUp') CW.v=clamp(CW.v+.02,0,1); else if(e.key==='ArrowDown') CW.v=clamp(CW.v-.02,0,1); else return; e.preventDefault(); cwChanged(true); });
  $('cw-hex').addEventListener('input',e=>{ const v=e.target.value.trim(); const ok=validHex(v); e.target.classList.toggle('invalid',!ok&&v.length>=4); if(ok) cwSetHex(v.startsWith('#')?v:'#'+v,'hex'); });
  $('cw-hex').addEventListener('keydown',e=>{ if(e.key==='Enter') closeWheel(true); });
  ['cw-r','cw-g','cw-b'].forEach(id=>$(id).addEventListener('input',()=>{
    const vals=['cw-r','cw-g','cw-b'].map(i=>parseInt($(i).value,10)); const ok=vals.every(n=>!isNaN(n)&&n>=0&&n<=255);
    ['cw-r','cw-g','cw-b'].forEach((i,k)=>$(i).classList.toggle('invalid',isNaN(vals[k])||vals[k]<0||vals[k]>255));
    if(ok) cwSetHex(rgbToHex(...vals),'rgb'); }));
  $('cw-recent').addEventListener('click',e=>{ const b=e.target.closest('[data-c]'); if(b) cwSetHex(b.dataset.c,null,true); });
  $('cw-sign').addEventListener('click',e=>{ const b=e.target.closest('[data-c]'); if(b) cwSetHex(b.dataset.c,null,true); });
  $('cw-dropper').addEventListener('click',async()=>{
    try{ let hex=null;
      if(window.EyeDropper){ const r=await new window.EyeDropper().open(); hex=r.sRGBHex; }
      else hex=await bridge.pickScreenColour();
      if(hex&&validHex(hex)) cwSetHex(hex.startsWith('#')?hex:'#'+hex,null,true);
    }catch(e){ if(e&&e.name!=='AbortError') showError(e); }
  });
  $('cw-done').addEventListener('click',()=>closeWheel(true));
  $('cw-cancel').addEventListener('click',()=>closeWheel(false));
  $('cw-close').addEventListener('click',()=>closeWheel(false));
}
/* palette from the sign (pure JS, from the sign image data URL) */
let signPalette=[];
function computeSignPalette(url){
  signPalette=[]; if(!url) return;
  const img=new Image();
  img.onload=()=>{ try{
    const N=48, c=document.createElement('canvas'); c.width=c.height=N; const x=c.getContext('2d'); x.drawImage(img,0,0,N,N);
    const d=x.getImageData(0,0,N,N).data, bins={};
    for(let i=0;i<d.length;i+=4){ if(d[i+3]<200) continue; const [h,s,v]=rgbToHsv(d[i],d[i+1],d[i+2]); if(v<.55) continue;
      const key=s<.18?'w'+Math.round(v*3):'h'+Math.round(h/24)+'s'+Math.round(s*2); (bins[key]=bins[key]||{n:0,r:0,g:0,b:0}); const B=bins[key]; B.n++; B.r+=d[i]; B.g+=d[i+1]; B.b+=d[i+2]; }
    signPalette=Object.values(bins).map(B=>{ B.sc=B.n*Math.max(B.r,B.g,B.b)/B.n/255; return B; }).sort((a,b)=>b.sc-a.sc).slice(0,3).map(B=>rgbToHex(B.r/B.n,B.g/B.n,B.b/B.n));
    if(!$('pop-colour').hidden) renderSignPalette();
  }catch(e){ signPalette=[]; } };
  img.src=url;
}
function renderSignPalette(){
  $('cw-sign').innerHTML=signPalette.map(c=>`<button class="sw" style="width:32px;height:32px;background:${c}" data-c="${c}" aria-label="Use ${c}" title="${c}"></button>`).join('')||'<span class="note">Add a sign first</span>';
}

/* ---------------------------------------------------------------- smoke multi-colour (3-stop gradient + random shades) */
const smokeIsGradient=()=>S.params['smoke-colour-mode']==='gradient'&&!!(S.caps||{}).smokeGradient; // a preset's gradient is kept but shown/sent as Single until the engine has the flag
const gradCss=a=>`linear-gradient(90deg,${a[0]},${a[1]} 50%,${a[2]})`;
function shiftHue(hex,deg,vMul){ const [r,g,b]=hexToRgb(hex); let [h,s,v]=rgbToHsv(r,g,b); h=(h+deg+360)%360; s=Math.max(s,.55); v=clamp(v*(vMul||1),0,1); return rgbToHex(...hsvToRgb(h,s,v)); }
function renderSmokeColours(){
  if(!$('smoke-single')) return;
  const g=smokeIsGradient(), a=S.params['smoke-gradient']||DEFAULT_GRADIENT;
  if(segs['smoke-colour-mode']) segs['smoke-colour-mode'].set(g?'gradient':'single');
  $('smoke-single').hidden=g; $('smoke-gradient-box').hidden=!g;
  const e=effColour('smoke'); $('smoke-colour-swatch').style.background=e; $('smoke-colour-hex').textContent=e.toUpperCase();
  $('smoke-colour-swatch').classList.toggle('sel',!!(CW.t&&CW.t.key==='smoke'&&CW.t.anchor===$('smoke-colour-swatch')));
  $('smoke-gradient-bar').style.background=gradCss(a);
  a.forEach((c,i)=>{ $(`smoke-stop-${i+1}-swatch`).style.background=c; $(`smoke-stop-${i+1}-hex`).textContent=c.toUpperCase(); $(`smoke-stop-${i+1}`).classList.toggle('sel',!!(CW.t&&CW.t.key==='stop'+i)); });
}
function initSmokeColours(){
  buildSeg($('smoke-colour-mode'),v=>{
    if(v==='gradient'&&!S.params['smoke-gradient']){ const c=effColour('smoke'); S.params['smoke-gradient']=[c,shiftHue(c,60),shiftHue(c,120,.8)]; }
    setParam('smoke-colour-mode',v,{final:true}); renderColours(); if(localPreview) localPreview.dirty(); });
  buildToggle($('smoke-random-shades'),v=>setParam('smoke-random-shades',v,{final:true}));
  $('smoke-colour-swatch').addEventListener('click',()=>openWheel(rowTarget('smoke',$('smoke-colour-swatch'))));
  $('smoke-colour-hex').addEventListener('click',()=>openWheel(rowTarget('smoke',$('smoke-colour-swatch'))));
  [0,1,2].forEach(i=>$(`smoke-stop-${i+1}`).addEventListener('click',()=>openWheel(stopTarget(i))));
  S.params['smoke-colour-mode']='single'; S.params['smoke-gradient']=null; S.params['smoke-random-shades']=false;
}

/* ---------------------------------------------------------------- shapes & looks gallery */
const SH={items:[],meta:{},group:'smoke-presets',cat:'All',readyOnly:false};
const GROUP_TARGET={'smoke-presets':'smoke','smoke-subs':'smoke','spark-presets':'sparks','spark-subs':'sparks'};
const isSubGroup=g=>/subs$/.test(g);
function shapeItems(group){
  return SH.items.filter(it=>!it.spritePreset&&(it.group===group||(isSubGroup(group)&&isSubGroup(it.group)&&it.appliesTo==='both'))); // spritePreset items live in the Particles picker
}
function shapeReady(it,target){ if(!it||it.feasibility!=='easy') return false; target=target||GROUP_TARGET[SH.group];
  if(isSubGroup(it.group)&&target==='smoke'&&!S.caps.smokeShapes) return false; // 1.21: smoke shapes have no engine flag yet (caps.smokeShapes)
  if(!isSubGroup(it.group)) return !!S.caps.shapeLooks;
  // spritePreset (confetti, bubbles, coins, cash) = the engine's one added kill emitter. ui-kit-spark-type.patch (gta 2026-10-23): ready ONLY when the host
  // reports caps.shapeTextures === true AND marks the item available:true. These items are picked in Particles (particle-type.js), never in this gallery.
  if(it.spritePreset) return S.caps.shapeTextures===true&&it.available===true;
  return false; } // ice-shards and the other substitutions stay Coming soon. shapeTextures is the four Particles pictures.
const shapeById=id=>SH.items.find(i=>i.id===id);
function renderShapes(){
  if(!$('shape-smoke-row')) return;
  const names=[];
  ['smoke','sparks'].forEach(t=>{
    const look=shapeById(S.params['look-'+t]), sp0=shapeById(S.params['shape-'+t]), shp=sp0&&sp0.spritePreset?null:sp0, main=shp||look; // a Particles type shows in Particles, not here
    const img=$(`shape-${t}-thumb`); img.hidden=!main; if(main) img.src=main.thumb;
    $(`shape-${t}-th`).querySelector('svg').style.display=main?'none':'';
    const n=[look&&look.name,shp&&shp.name].filter(Boolean).join(' · ');
    $(`shape-${t}-name`).textContent=n||(t==='smoke'?'Original smoke':'Original sparks');
    $(`btn-shape-${t}-reset`).hidden=!(look||shp);
    if(n) names.push(n);
  });
  const ap=(S.addonPacks||[]).find(p=>p.id===S.params['addon-look']&&p.owned); if(ap) names.push(ap.name);
  $('shapes-summary').textContent=names.length?names.join(' + '):'Original';
  if(!$('pop-shapes').hidden) renderGallery();
  renderAddons();
}

/* ---------------------------------------------------------------- add-on packs (paid, host-supplied list) */
const ADDON_INFO={'chrome-skulls':{thumb:'packs/chrome-skulls/thumb.png',blurb:'Chrome · pink · violet skulls'}};
function renderAddons(){
  const box=$('addon-packs'); if(!box) return;
  const list=(S.addonPacks||[]).filter(p=>p&&p.id&&p.name); box.hidden=!list.length; if(!list.length) return;
  const cur=S.params['addon-look']||null, can=!!S.caps.addonLooks;
  $('addon-list').innerHTML=list.map(p=>{ const inf=ADDON_INFO[p.id]||{}, id=esc(p.id), on=p.owned&&cur===p.id;
    const thumb=p.thumb||inf.thumb||'', blurb=p.blurb||inf.blurb||'';
    const act=!p.owned
      ? `<button class="btn sm primary" id="btn-addon-get-${id}" data-get="${id}"${/^https:\/\//.test(p.buyUrl||'')?'':' disabled title="Not on sale yet"'}>Get pack</button>`
      : on ? `<button class="link" id="btn-addon-remove-${id}" data-remove="${id}">Remove</button><span class="addon-inuse" id="btn-addon-use-${id}" aria-pressed="true">${ic('check',12,2.4)}In use</span>`
           : `<button class="btn sm" id="btn-addon-use-${id}" data-use="${id}" aria-pressed="false"${can?'':' disabled title="Coming soon"'}>Use</button>`;
    return `<div class="addon${on?' on':''}${p.owned?' owned':' locked'}" id="addon-card-${id}" data-state="${p.owned?'owned':'locked'}">${thumb?`<img class="addon-th" src="${esc(thumb)}" alt="">`:''}<span class="cl" title="${esc(blurb)}"><b>${esc(p.name)}</b><small>${p.owned?`<span class="addon-own">Owned</span>`:p.priceLabel?`<span class="addon-price" id="addon-price-${id}">${esc(p.priceLabel)}</span>`:''}</small></span><span class="addon-act">${act}</span></div>`; }).join('');
}
function initAddons(){
  $('addon-list').addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b||b.disabled) return;
    if(b.dataset.get){ const p=(S.addonPacks||[]).find(x=>x.id===b.dataset.get); if(p) bridge.openExternal(p.buyUrl).then(r=>{ if(r&&r.ok===false) showError(r.error); }).catch(showError); }
    else if(b.dataset.use){ setParam('addon-look',b.dataset.use,{final:true}); renderShapes(); const p=S.addonPacks.find(x=>x.id===b.dataset.use); toast(`${p?p.name:'Pack'} on`,'ok',1600); replay().catch(()=>{}); }
    else if(b.dataset.remove){ setParam('addon-look',null,{final:true}); renderShapes(); }
  });
  bridge.onEntitlements=list=>{ const had=new Set((S.addonPacks||[]).filter(p=>p.owned).map(p=>p.id)); S.addonPacks=Array.isArray(list)?list:[];
    if(S.params['addon-look']&&!S.addonPacks.some(p=>p.id===S.params['addon-look']&&p.owned)) setParam('addon-look',null,{final:true,noHistory:true});
    S.addonPacks.filter(p=>p.owned&&!had.has(p.id)).forEach(p=>toast(`${p.name} unlocked`,'ok',2400)); renderShapes(); };
}
function renderGallery(){
  segs['shapes-group'].set(SH.group);
  $('shapes-group-desc').textContent=(SH.meta.groups||{})[SH.group]||'';
  const all=shapeItems(SH.group), cats=['All',...(SH.meta.categories||[])];
  if(SH.cat!=='All'&&!all.some(i=>i.category===SH.cat)) SH.cat='All';
  $('shapes-cat').innerHTML=cats.map(c=>{ const n=c==='All'?all.length:all.filter(i=>i.category===c).length;
    return `<button role="radio" id="shapes-cat-${c.toLowerCase()}" data-cat="${esc(c)}" class="${SH.cat===c?'on':''}" aria-checked="${SH.cat===c}"${n?'':' disabled'}>${esc(c)}<i>${n}</i></button>`; }).join('');
  let list=all.filter(i=>SH.cat==='All'||i.category===SH.cat); if(SH.readyOnly) list=list.filter(shapeReady);
  list.sort((a,b)=>(shapeReady(b)-shapeReady(a))||({easy:0,medium:1,hard:2}[a.feasibility]-{easy:0,medium:1,hard:2}[b.feasibility]));
  const target=GROUP_TARGET[SH.group], sub=isSubGroup(SH.group), cur=S.params[(sub?'shape-':'look-')+target]||null;
  const none=SH.cat==='All'?`<button class="shp none${cur?'':' on'}" id="shape-none-${target}" data-id="none" aria-pressed="${!cur}"><span class="th">${ic(target==='smoke'?'smoke':'sparks',28)}</span><b>Original</b><small>${target==='smoke'?'Template smoke':'Template sparks'}</small><span class="badge ready">Ready</span></button>`:'';
  $('shapes-grid').innerHTML=none+list.map(it=>{ const r=shapeReady(it), on=cur===it.id;
    const badge=r?'<span class="badge ready">Ready</span>':`<span class="badge soon${it.feasibility==='hard'?' hard':''}">Coming soon</span>`;
    const tip=`${it.name} · ${it.feasibility}${r?'':' · Coming soon'} · ${it.why||''}`;
    return `<button class="shp${r?'':' soon'}${on?' on':''}" id="shape-${esc(it.id)}" data-id="${esc(it.id)}" aria-pressed="${on}"${r?'':' aria-disabled="true"'} title="${esc(tip)}"><span class="th"><img src="${esc(it.thumb)}" alt=""></span><b>${esc(it.name)}</b><small>${esc(it.category)}${it.appliesTo==='both'?' · both':''}</small>${badge}</button>`; }).join('')
    ||'<div class="note" style="grid-column:1/-1;padding:20px 4px">Nothing ready in this filter yet.</div>';
  const ready=all.filter(shapeReady).length;
  $('shapes-foot-text').textContent=`${ready} of ${all.length} ready here. Ratings from gta’s feasibility note (21 Oct). All art is ModMaker’s own original work.`;
}
function openGallery(target,group){
  if(target==='smoke') return;
  closeMenus(); closeWheel(true);
  SH.group=group||(GROUP_TARGET[SH.group]===target?SH.group:(target==='smoke'?'smoke-presets':'spark-presets'));
  const pop=$('pop-shapes'); pop.hidden=false; renderGallery();
  const anchor=$(`btn-shape-${target}`).getBoundingClientRect(), panel=$('panel').getBoundingClientRect();
  const ph=pop.offsetHeight, cy=anchor.top+anchor.height/2, top=clamp(cy-140,52,window.innerHeight-ph-10);
  pop.style.left=(panel.left+8-pop.offsetWidth)+'px'; pop.style.top=top+'px';
  $('shapes-arrow').style.top=clamp(cy-top-7,14,ph-28)+'px';
  const f=pop.querySelector('.shp.on')||pop.querySelector('.shp'); if(f) f.focus({preventScroll:true});
}
const closeGallery=()=>{ $('pop-shapes').hidden=true; };
async function pickShape(id,target){
  target=target||GROUP_TARGET[SH.group]; const it=shapeById(id);
  if(id!=='none'&&!shapeReady(it)){ toast(`${it?it.name:id}: coming soon`,'info',2400); return; }
  const before=snapshot();
  try{ const r=await bridge.setShapePreset(id,target)||{};
    if(r.params) applyParams(r.params,true);
    pushHistory({kind:'all',prev:before}); renderShapes();
    toast(id==='none'?`Original ${target} back`:`${it.name} on the ${target}`,'ok',1800); replay().catch(()=>{});
  }catch(e){ showError(e); }
}
function initShapes(){
  buildSeg($('shapes-group'),v=>{ SH.group=v; SH.cat='All'; renderGallery(); });
  buildToggle($('shapes-ready-only'),v=>{ SH.readyOnly=v; toggles['shapes-ready-only'].set(v); renderGallery(); });
  $('shapes-cat').addEventListener('click',e=>{ const b=e.target.closest('[data-cat]'); if(!b||b.disabled) return; SH.cat=b.dataset.cat; renderGallery(); });
  $('shapes-grid').addEventListener('click',e=>{ const b=e.target.closest('[data-id]'); if(b) pickShape(b.dataset.id); });
  $('shapes-close').addEventListener('click',closeGallery);
  ['sparks'].forEach(t=>{
    $(`btn-shape-${t}`).addEventListener('click',()=>{ if(!$('pop-shapes').hidden&&GROUP_TARGET[SH.group]===t){ closeGallery(); return; } openGallery(t); });
    $(`btn-shape-${t}-reset`).addEventListener('click',async()=>{ const before=snapshot();
      try{ const r=await bridge.setShapePreset('none',t)||{}; applyParams(Object.assign({['look-'+t]:null,['shape-'+t]:null},r.params||{}),true); pushHistory({kind:'all',prev:before}); }catch(e){ showError(e); } });
  });
  ['look-smoke','shape-smoke','look-sparks','shape-sparks'].forEach(k=>S.params[k]=null);
}

/* ---------------------------------------------------------------- text sign ("Type a name") */
const SIGN_FONTS=[ // bundled in fonts/sign/ with their licence files (HANDOFF §9). family = the @font-face name in app.css
  {id:'bungee',name:'Bungee',file:'Bungee.woff2',style:'Bold',licence:'OFL-1.1'},
  {id:'russo-one',name:'Russo One',file:'RussoOne.woff2',style:'Bold',licence:'OFL-1.1'},
  {id:'rubik-mono-one',name:'Rubik Mono One',file:'RubikMonoOne.woff2',style:'Bold',licence:'OFL-1.1'},
  {id:'permanent-marker',name:'Permanent Marker',file:'PermanentMarker.woff2',style:'Graffiti',licence:'Apache-2.0'},
  {id:'black-ops-one',name:'Black Ops One',file:'BlackOpsOne.woff2',style:'Stencil',licence:'OFL-1.1'},
  {id:'unifraktur-maguntia',name:'UnifrakturMaguntia',file:'UnifrakturMaguntia.woff2',style:'Gothic',licence:'OFL-1.1'},
  {id:'pirata-one',name:'Pirata One',file:'PirataOne.woff2',style:'Gothic',licence:'OFL-1.1'},
  {id:'pacifico',name:'Pacifico',file:'Pacifico.woff2',style:'Script',licence:'OFL-1.1'},
  {id:'great-vibes',name:'Great Vibes',file:'GreatVibes.woff2',style:'Script',licence:'OFL-1.1'},
  {id:'orbitron',name:'Orbitron',file:'Orbitron.woff2',style:'Techno',licence:'OFL-1.1'},
  {id:'audiowide',name:'Audiowide',file:'Audiowide.woff2',style:'Techno',licence:'OFL-1.1'},
  {id:'monoton',name:'Monoton',file:'Monoton.woff2',style:'Neon',licence:'OFL-1.1'}
].map(f=>({...f,family:'MMS '+f.file.replace('.woff2','')}));
const TS={text:'',font:'bungee',colour:'#FFFFFF',outline:true,outlineColour:'#1E6BFF'};
const fontById=id=>SIGN_FONTS.find(f=>f.id===id)||SIGN_FONTS[0];
function renderFontPicker(){
  const sample=esc((TS.text.trim()||'Aa').slice(0,9));
  $('sign-font').innerHTML=SIGN_FONTS.map(f=>`<button role="radio" id="sign-font-${f.id}" data-font="${f.id}" class="${TS.font===f.id?'on':''}" aria-checked="${TS.font===f.id}" aria-label="${esc(f.name)} (${f.style})" title="${esc(f.name)} · ${f.licence}"><span style="font-family:'${f.family}'">${sample}</span><small>${esc(f.name)}</small></button>`).join('');
}
function renderTextSel(){
  if(!$('sign-text-colour')) return;
  $('sign-text-colour').style.background=TS.colour; $('sign-text-outline-colour').style.background=TS.outlineColour;
  $('sign-text-colour').classList.toggle('sel',!!(CW.t&&CW.t.key==='text-colour'));
  $('sign-text-outline-colour').classList.toggle('sel',!!(CW.t&&CW.t.key==='text-outline'));
  $('sign-text-outline-colour').style.opacity=TS.outline?1:.35;
}
let textSeq=0;
async function drawTextSign(){ // signRes x signRes PNG with alpha (1024 by default, the builder's sign size), same as any other sign
  const f=fontById(TS.font), my=++textSeq, c=$('sign-text-canvas'), x=c.getContext('2d'), text=(TS.text.trim()||'NAME'), N=signRes(), k=N/512;
  if(c.width!==N){ c.width=c.height=N; }
  try{ await document.fonts.load(`120px "${f.family}"`,text); }catch(e){}
  if(my!==textSeq) return null;
  x.clearRect(0,0,N,N); x.textAlign='center'; x.textBaseline='alphabetic';
  let size=200*k; x.font=`${size}px "${f.family}"`; let m=x.measureText(text);
  const pad=TS.outline?.16:0, w=m.width*(1+pad), h=(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent)*(1+pad);
  size=Math.min(size*440*k/Math.max(1,w),size*380*k/Math.max(1,h)); x.font=`${size}px "${f.family}"`; m=x.measureText(text);
  const y=N/2+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2;
  if(TS.outline){ x.lineJoin='round'; x.miterLimit=2; x.lineWidth=Math.max(6*k,size*.14); x.strokeStyle=TS.outlineColour; x.strokeText(text,N/2,y); }
  x.fillStyle=TS.colour; x.fillText(text,N/2,y);
  return c.toDataURL('image/png');
}
// Sign resolution: the builder defaults to 1024 px (getAppState().signResolution, list in signResolutions). Lower sizes stay valid if the host offers them.
const signRes=()=>{ const r=+S.signResolution; return r>=128&&r<=2048?r:512; };
/* Sign, simple layout (2026-10-22): mode = 'upload' | 'text'. Typing a name applies it by itself (600 ms after the last change). */
let signMode='upload', textT=null;
const renderTextSign=()=>{ renderTextSel(); drawTextSign().then(renderSignPreview); scheduleTextSign(); };
function scheduleTextSign(){ clearTimeout(textT); if(signMode!=='text'||!TS.text.trim()) return; textT=setTimeout(useTextSign,100); }
function renderSignPreview(){
  const s=S.sign, has=!!(s&&(s.name||s.rawUrl||s.cutoutUrl)), typing=signMode==='text'&&!!TS.text.trim();
  $('sign-text-canvas').hidden=!typing; $('sign-cur-img').hidden=typing||!has; $('sign-pv-empty').hidden=typing||has;
  $('sign-res').textContent=signRes()+' px'; $('sign-res').hidden=!(typing||has);
}
function setSignMode(m,focus){ if(m!=="text") clearTimeout(textT); // leaving "Type a name" cancels a pending text logo (it used to overwrite a PNG dropped right after)
  signMode=m==='text'?'text':'upload'; segs['sign-mode'].set(signMode);
  $('sign-src-upload').hidden=signMode!=='upload'; $('sign-src-text').hidden=signMode!=='text';
  $('sign-text-opts').hidden=signMode!=='text';
  $('sign-cutout-group').hidden=signMode==='text'||!!(S.sign&&S.sign.source==='text');
  if(signMode==='text'){ renderFontPicker(); renderTextSel(); drawTextSign().then(renderSignPreview); if(focus!==false) setTimeout(()=>$('sign-text').focus({preventScroll:true}),0); }
  renderSignPreview();
}
function setSignMore(open){ $('sign-more').hidden=!open; $('btn-sign-more').setAttribute('aria-expanded',!!open); }
function setSignSrc(name,focus){ // kept for deep links / QA: 'text' | 'upload' | 'ai' (opens More options) | null (mode of the current sign)
  if(name==='ai'){ return; }
  setSignMode(name||(S.sign&&S.sign.source==='text'?'text':'upload'),focus);
}
async function useTextSign(){
  clearTimeout(textT); const t=TS.text.trim(); if(!t||!S.caps.textSign) return;
  try{ const url=await drawTextSign(); if(!url) return; const f=fontById(TS.font);
    await bridge.setTextSign({text:t,font:f.name,fontFile:'fonts/sign/'+f.file,colour:TS.colour,outline:{on:TS.outline,colour:TS.outlineColour},pngDataUrl:url});
    autoCut=0;
  }catch(e){ showError(e); }
}
function initTextSign(){
  $('sign-text').addEventListener('input',e=>{ TS.text=e.target.value; renderFontPicker(); renderTextSign(); });
  $('sign-text').addEventListener('keydown',e=>{ if(e.key==='Enter') useTextSign(); });
  $('sign-font').addEventListener('click',e=>{ const b=e.target.closest('[data-font]'); if(!b) return; TS.font=b.dataset.font; renderFontPicker(); renderTextSign(); });
  $('sign-font').addEventListener('keydown',e=>{ if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft') return; e.preventDefault(); const i=SIGN_FONTS.findIndex(f=>f.id===TS.font); TS.font=SIGN_FONTS[(i+(e.key==='ArrowRight'?1:-1)+SIGN_FONTS.length)%SIGN_FONTS.length].id; renderFontPicker(); renderTextSign(); $('sign-font-'+TS.font).focus(); });
  $('sign-text-colour').addEventListener('click',()=>openWheel(textTarget('colour')));
  $('sign-text-outline-colour').addEventListener('click',()=>openWheel(textTarget('outline')));
  buildToggle($('sign-text-outline'),v=>{ TS.outline=v; toggles['sign-text-outline'].set(v); renderTextSign(); });
}

/* ---------------------------------------------------------------- sign */
// Uploads: PNG, JPG, JPEG (dialog filter 'Images (*.png *.jpg *.jpeg)').
// A new upload runs removeBackground automatically ONLY when it is opaque. If the host reports sign.hasTransparency
// (already see-through: more than 2% of pixels with alpha < 250) it is used exactly as uploaded, no conversion. Undo = undoRemoveBackground.
const SIGN_ACCEPT='.png,.jpg,.jpeg,image/png,image/jpeg';
const isSignFile=f=>!!f&&(/\.(png|jpe?g)$/i.test(f.name||'')||f.type==='image/png'||f.type==='image/jpeg');
let autoCut=0; // time a pick/drop started; the next upload onSign (bgRemoved false) within 10 min gets its background removed (opaque images only)
const armAutoCut=()=>{ autoCut=Date.now(); };
/* one PNG or JPG for the name tag: '' = it is the picture now, else what is wrong with it */
async function loadSignFile(f){
  if(!isSignFile(f)) return MSG.logoType;
  if(f.size>FILE_LIMITS.maxBytes) return MSG.tooLarge;
  armAutoCut();
  try{ const url=await new Promise((ok,no)=>{ const rd=new FileReader(); rd.onload=()=>ok(rd.result); rd.onerror=no; rd.readAsDataURL(f); }); await bridge.loadSignData(f.name,url); return ''; }
  catch(err){ autoCut=0; return friendly(err)||MSG.unreadable; } }
function maybeAutoCut(info,prev){
  if(!autoCut||!info||info.source!=='upload'||info.bgRemoved) return false;
  if(prev&&prev.name===info.name&&prev.rawUrl===info.rawUrl) return false; // same sign (e.g. Undo) -> leave it
  if(Date.now()-autoCut>600000){ autoCut=0; return false; }
  autoCut=0;
  if(info.hasTransparency){ toast('Already see-through · used as is','ok',2000); return true; } // no remove-background, no conversion
  runRemoveBg(); return true;
}
// 1.8.1 QA: a new Name Tag picture shows in the sim at once (sign-upload.js): the tag on, the default motion when the
// design has none, and the hit replayed, so a paused or finished preview draws it without clicking a motion first.
let pendingSignReplay=false;
function onRealFxChange(st){
  if(localPreview&&localPreview.dirty) localPreview.dirty();
  if(pendingSignReplay&&S.sign&&st&&st.active&&!st.pendingSwap&&!st.updating){
    pendingSignReplay=false;
    stopLoopWait(); S.playing=true; renderTransport(); replay().catch(()=>{});
  }
}
function showNewSign(info,prev){
  const U=window.MMSignUpload; if(!U||typeof U.plan!=='function') return false;
  const p=U.plan(info,prev,S.params,LMT.items,LMT.default); if(!p.show) return false;
  Object.keys(p.params).forEach(k=>setParam(k,p.params[k],{final:true}));
  renderLogoMotion();
  if(realFx&&typeof realFx.reload==='function'){
    pendingSignReplay=true;
    Promise.resolve(realFx.reload('sign')).catch(()=>{ pendingSignReplay=false; });
  }
  if(p.replay){ stopLoopWait(); S.playing=true; renderTransport(); replay().catch(()=>{}); }
  return true;
}
function renderSign(){
  const s=S.sign, has=!!(s&&(s.name||s.rawUrl||s.cutoutUrl)), isText=!!(s&&s.source==='text');
  $('sign-name').textContent=has?(s.name||'Custom PNG'):'No logo yet';
  $('sign-thumb').hidden=!has; $('btn-sign-remove').hidden=!has;
  $('sign-bg-row').hidden=!(has&&s.bgRemoved);
  $('sign-bg-action').hidden=!(has&&!s.bgRemoved&&!isText&&!s.hasTransparency);
  $('sign-cutout-group').hidden=signMode==='text'||isText;
  if(has){ const shown=s.bgRemoved&&s.cutoutUrl?s.cutoutUrl:s.rawUrl; $('sign-thumb').src=shown||''; $('sign-cur-img').src=shown||''; computeSignPalette(shown); }
  else computeSignPalette(null);
  if(s&&s.method&&segs['sign-cutout-method']) segs['sign-cutout-method'].set(s.method);
  renderSignPreview(); renderExportNote(); HOOK('derived');
}
async function runRemoveBg(){
  const btn=$('btn-remove-bg'); btn.disabled=true; const old=btn.innerHTML; btn.innerHTML='<span class="spin" style="border-color:rgba(255,255,255,.2);border-top-color:var(--text)"></span>Removing…';
  try{ await bridge.removeBackground(S.params['sign-cutout-method']||'auto'); }
  catch(e){ showError(e); }
  finally{ btn.disabled=false; btn.innerHTML=old; }
}
function initSign(){
  const pick=async e=>{ if(e) e.stopPropagation(); armAutoCut();
    try{ const r=await bridge.pickSignFile(); if(r&&(r.cancelled||r.ok===false)) autoCut=0; if(r&&r.error) lineMsg('sign-msg',friendly(r.error)); }catch(err){ autoCut=0; lineMsg('sign-msg',friendly(err)); } };
  $('btn-sign-pick').addEventListener('click',pick);
  $('sign-src-upload').addEventListener('click',e=>{ if(!e.target.closest('button')) pick(); });
  $('sign-src-upload').addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); pick(); } });
  $('btn-sign-remove').addEventListener('click',async()=>{ autoCut=0; clearTimeout(textT); try{ await bridge.clearSign(); toast('Logo removed','ok',1600); }catch(err){ showError(err); } });
  buildSeg($('sign-mode'),v=>setSignMode(v));
  $('btn-sign-more').addEventListener('click',()=>setSignMore($('sign-more').hidden));
  initTextSign();
  $('btn-remove-bg').addEventListener('click',runRemoveBg);
  $('btn-sign-undo-bg').addEventListener('click',()=>{ autoCut=0; bridge.undoRemoveBackground().catch(showError); });
  if($('sign-cutout-method')) buildSeg($('sign-cutout-method'),v=>{ setParam('sign-cutout-method',v,{final:true}); if(S.sign&&S.sign.bgRemoved) runRemoveBg(); });
  buildSeg($('sign-size'),v=>setParam('sign-size',v,{final:true}));
  bindFileDrops();
}
// Each drop zone accepts only the files dropped on it. A window-level listener used to open the logo
// file whenever the drop was not already inside #sec-sprites, so a Particle PNG drop loaded the logo.
let swallowDropClickUntil=0;
function fileDrag(e){ return [...((e.dataTransfer&&e.dataTransfer.types)||[])].includes('Files'); }
function pointChain(e){
  if(typeof e.clientX!=='number'||typeof e.clientY!=='number') return [];
  if(!e.clientX&&!e.clientY) return [];
  const under=document.elementFromPoint(e.clientX,e.clientY);
  return under&&window.MMDrop?window.MMDrop.chainFromElement(under):[];
}
function dropHit(e){
  const D=window.MMDrop; if(!D) return {kind:null,slot:null,idle:true};
  return D.resolveDrop(D.chainFromElement(e.target), pointChain(e));
}
function clearDropOver(){ document.querySelectorAll('.xs-drop,#sign-src-upload').forEach(z=>z.classList.remove('over')); }
function firstDropFile(e){ return [...((e.dataTransfer&&e.dataTransfer.files)||[])][0]||null; }
function bindFileDrops(){
  const mark=e=>{ if(!fileDrag(e)) return; const hit=dropHit(e); clearDropOver();
    if(hit.kind==='sprite'&&hit.slot!=null){ const z=$('xs-drop-'+hit.slot); if(z) z.classList.add('over'); e.preventDefault(); e.stopPropagation(); }
    else if(hit.kind==='sign'){ $('sign-src-upload').classList.add('over'); e.preventDefault(); e.stopPropagation(); }
    else if(hit.kind==='sprite'){ e.preventDefault(); e.stopPropagation(); }
  };
  document.addEventListener('dragenter',mark,true);
  document.addEventListener('dragover',e=>{ if(!fileDrag(e)) return; e.preventDefault(); mark(e); },true);
  document.addEventListener('dragleave',e=>{ if(e.target===document.documentElement||e.target===document.body) clearDropOver(); },true);
  document.addEventListener('drop',e=>{
    if(fileDrag(e)) e.preventDefault();
    const hit=dropHit(e); clearDropOver();
    if(!hit.kind) return;
    e.stopPropagation();
    swallowDropClickUntil=Date.now()+700;
    if(hit.kind==='sprite'){
      if(hit.idle) return;
      const f=firstDropFile(e); if(!f) return;
      if(!/\.png$/i.test(f.name)){ lineMsg('xs-msg',MSG.spriteType); return; }
      if(f.size>FILE_LIMITS.maxBytes){ lineMsg('xs-msg',MSG.tooLarge); return; }
      const rd=new FileReader(); rd.onload=()=>spriteFromData(f.name,rd.result,hit.slot); rd.readAsDataURL(f); return;
    }
    const f=[...((e.dataTransfer&&e.dataTransfer.files)||[])].find(isSignFile);
    if(!f){ lineMsg('sign-msg',MSG.logoType); toast('Drop a PNG or JPG file','err'); return; }
    loadSignFile(f).then(why=>lineMsg('sign-msg',why));
  },true);
  document.addEventListener('click',e=>{
    if(Date.now()>swallowDropClickUntil) return;
    const z=e.target&&e.target.closest&&e.target.closest('#sign-src-upload,.xs-drop');
    if(z){ e.preventDefault(); e.stopPropagation(); }
  },true);
}

/* ---------------------------------------------------------------- Particle PNGs (extra-sprite + shared extra-sprite-*) */
// Names/ranges/defaults: ONE table, window.SPRITE_FIELDS (sprite-fields.js) = gta's final engine contract. Cards carry file + count + size only;
// everything else is shared by all pictures and sent as its own param (killfx flag name without "--").
const XST=window.SPRITE_FIELDS||{picture:{fields:[]},shared:[],max:3,comingSoon:[]}, XS_MAX=XST.max, XPF=XST.picture.fields, XSH=XST.shared;
const XS={more:false};
const XS_UI={}; for(let i=0;i<XS_MAX;i++) XPF.forEach(f=>{ XS_UI[`xs-${i}-${f.ui}`]={i,f}; });
const xsList=()=>Array.isArray(S.params['extra-sprite'])?S.params['extra-sprite']:[];
const xsDefaults=()=>Object.assign({name:'',file:null},Object.fromEntries(XPF.map(f=>[f.key,f.default])));
const xsNum=v=>String(+(+v).toFixed(2));
function buildSpriteControls(){
  const sl=(id,f)=>`<div class="sl" id="${id}" data-label="${esc(f.label)}" data-hint="${esc(f.hint||'')}" data-min="${f.min}" data-max="${f.max}" data-step="${f.step}" data-default="${f.default}" data-unit="${esc(f.unit||'')}"></div>`;
  $('xs-cards').innerHTML=Array.from({length:XS_MAX},(_,i)=>`<div class="xs-card" id="xs-card-${i}" data-i="${i}" hidden>
    <div class="drop dz xs-drop" id="xs-drop-${i}" data-i="${i}" role="button" tabindex="0" aria-label="Drop a PNG, or browse">
      <span class="si"><i data-ic="upload"></i></span><span class="xs-dt"><b>Drop any PNG</b><small>skulls, snowflakes… they burst out with the effect</small></span>
      <span class="sgn-or">or <button class="link" id="btn-xs-browse-${i}" data-i="${i}">Browse</button></span></div>
    <div class="xs-file" id="xs-file-${i}" hidden><span class="xs-th"><img id="xs-thumb-${i}" alt=""></span><span class="cl"><b id="xs-name-${i}"></b><small id="xs-alpha-${i}"></small></span>
      <button class="link" id="btn-xs-replace-${i}" data-i="${i}">Replace</button><button class="ib icon" id="btn-xs-remove-${i}" data-i="${i}" aria-label="Remove this PNG" data-tip="Remove this PNG"><i data-ic="x" data-s="14"></i></button></div>
    <div class="xs-pc" id="xs-pc-${i}" hidden>${XPF.map(f=>sl(`xs-${i}-${f.ui}`,f)).join('')}</div></div>`).join('');
  const html=f=>f.type==='bool'
    ? `<div class="row2"><span>${esc(f.label)}${f.hint?` <em class="hint">${esc(f.hint)}</em>`:''}</span><button class="tog" id="${f.param}" role="switch" aria-checked="false" aria-label="${esc(f.label)}"></button></div>`
    : f.type==='enum'
    ? `<div class="xs-row"><span class="lab2">${esc(f.label)}</span></div><span class="seg full xs-seg${f.sub?' seg2':''}" id="${f.param}" role="radiogroup" aria-label="${esc(f.label)}">${f.values.filter(v=>!(f.hidden||[]).includes(v)).map(v=>{ const k=f.values.indexOf(v); return `<button data-value="${v}"${v===f.default?' class="on"':''}${f.hints?` data-tip="${esc((f.fullLabels||f.labels)[k]+': '+f.hints[k])}"`:''} aria-label="${esc((f.fullLabels||f.labels)[k])}">${esc(f.labels[k])}${f.sub&&f.sub[k]?`<small>${esc(f.sub[k])}</small>`:''}</button>`; }).join('')}</span>${f.param==='extra-sprite-spin'?'':''}${f.note&&f.param.endsWith('-tex')?`<div class="xs-calm" id="xs-tex-note" hidden>${esc(f.note)}</div>`:''}`
    : f.type==='hex'
    ? `<div class="row2 xs-tint"><span>${esc(f.label)} <em class="hint">${esc(f.hint||'')}</em></span><input type="color" id="${f.param}" value="${f.default}" aria-label="${esc(f.label)}"></div>`
    : f.type==='range'
    ? `<div class="xs-life" id="${f.param}"><div class="lab"><span>${esc(f.label)}</span><em>shortest – longest</em></div>
        <div class="xs-life-r"><input class="field" id="xs-life-min" type="number" min="${f.min}" max="${f.max}" step="${f.step}" aria-label="Shortest life span"><span>–</span><input class="field" id="xs-life-max" type="number" min="${f.min}" max="${f.max}" step="${f.step}" aria-label="Longest life span"><i>${esc(f.unit)}</i></div>
        <div class="xs-dual"><input type="range" id="xs-life-lo" min="${f.min}" max="${f.max}" step="${f.step}" aria-label="Shortest life span"><input type="range" id="xs-life-hi" min="${f.min}" max="${f.max}" step="${f.step}" aria-label="Longest life span"></div></div>`
    : sl(f.param,f)+(f.variance?`<div class="xs-calm" id="xs-spin-note" hidden></div>`:'');
  $('xs-main').innerHTML=XSH.filter(f=>f.group==='main').map(html).join('');
  $('xs-more').innerHTML=XSH.filter(f=>f.group!=='main'&&!f.uiHidden).map(html).join('') // uiHidden: extra-sprite-tex (128 only, no control)
    +(XST.comingSoon||[]).map(c=>`<div class="row2 xs-soonrow" id="xs-soon-${c.key}"><span>${esc(c.label)}</span><span class="pr-soon">Coming soon</span></div>`).join('');
}
function setPictureField(id,value,opts){ const {i,f}=XS_UI[id], list=xsList(); S.params[id]=value; if(!list[i]) return;
  if(!opts.final&&(id in S.dragStart)&&!('extra-sprite' in S.dragStart)) S.dragStart['extra-sprite']=JSON.parse(JSON.stringify(list));
  if(opts.final) delete S.dragStart[id];
  setParam('extra-sprite',list.map((p,k)=>k===i?{...p,[f.key]:value}:p),opts); }
const plainEngineReason=(window.MMSpriteSpin&&window.MMSpriteSpin.plainEngineReason)||(s=>String(s||''));
function xsOnlyOk(f){ const ow=f.onlyWith; if(!ow) return true; return Object.keys(ow).every(k=>{ const spec=XSH.find(x=>x.param===k), v=S.params[k]!=null?S.params[k]:(spec?spec.default:undefined); return ow[k].map(String).includes(String(v)); }); }
function xsFadeBad(fi,fo){ return +fo!==0&&+fo<=+fi; }
function xsFadeFloor(fi){ const sl=sliders['extra-sprite-fade-out'], step=sl?sl.step:0.05, max=sl?sl.max:0.95;
  let n=Math.ceil((+fi+1e-6)/step)*step; n=Math.round(n*1000)/1000; if(n<=+fi) n=Math.round((n+step)*1000)/1000; return Math.min(max,n); }
function xsFadeErr(){ const el=$('extra-sprite-fade-out'); if(!el) return; const fi=+S.params['extra-sprite-fade-in']||0, bad=xsFadeBad(fi,S.params['extra-sprite-fade-out']), e=el.querySelector('.err');
  const max=sliders['extra-sprite-fade-out']?sliders['extra-sprite-fade-out'].max:0.95;
  el.title=fi>0?('0, or later than fade in. Up to '+max):('Up to '+max+'. 0 fades over the whole life');
  e.textContent='Must start after Fade in (or 0 = whole life)'; e.hidden=!bad; el.querySelector('.num').classList.toggle('invalid',bad); el.dataset.invalid=bad?'1':''; }
function xsSlot(slot){ const list=xsList(); if(slot!=null&&slot<XS_MAX) return slot; const empty=list.findIndex(p=>!p||!p.file); return empty>=0?empty:list.length; }
async function spriteFromData(name,dataUrl,slot){
  if(!S.caps.extraSprites){ lineMsg('xs-msg','Coming soon: needs engine support.'); return {ok:false}; }
  if(!/\.png$/i.test(String(name||''))){ lineMsg('xs-msg',MSG.spriteType); return {ok:false,error:'type'}; }
  if(String(dataUrl||'').length*0.75>FILE_LIMITS.maxBytes){ lineMsg('xs-msg',MSG.tooLarge); return {ok:false,error:'size'}; }
  slot=xsSlot(slot); if(slot>=XS_MAX){ lineMsg('xs-msg',MSG.max); return {ok:false,error:'max'}; }
  try{ const r=await bridge.loadSpriteData(name,dataUrl); if(r&&r.file){ lineMsg('xs-msg',''); applySpriteFile(slot,r.file); } return {ok:true}; }catch(e){ lineMsg('xs-msg',friendly(e)); return {ok:false,error:friendly(e)}; }
}
function applySpriteFile(slot,file){
  const list=xsList().slice(); if(slot>=XS_MAX){ lineMsg('xs-msg',MSG.max); return; }
  while(list.length<slot) list.push(xsDefaults());
  const nm=String(file.name||'png').replace(/\.png$/i,'').toLowerCase().replace(/[^a-z0-9_]+/g,'_').slice(0,24)||'png';
  list[slot]={...(list[slot]||xsDefaults()),name:nm,file};
  setParam('extra-sprite',list,{final:true});
  if(list.filter(p=>p&&p.file).length===1) setParam('extra-sprite-dir',S.params['extra-sprite-dir']||'up',{final:true,noHistory:true}); // engine default is random: always send it
  toast(file.dark?'Dark pictures disappear in game. Use bright colours, or white with a tint.':(file.hasTransparency?'PNG added':'PNG added · background removed'),file.dark?'info':'ok',file.dark?4200:1600); replay().catch(()=>{});
}
function renderSprites(){
  if(!$('xs-card-0')) return;
  const list=xsList(), can=!!S.caps.extraSprites, loaded=list.filter(p=>p&&p.file).length, nCards=Math.max(1,Math.min(XS_MAX,list.length));
  $('xs-summary').textContent=loaded?`${loaded} PNG${loaded>1?'s':''}`:'Off';
  for(let i=0;i<XS_MAX;i++){ const p=list[i], file=p&&p.file, card=$('xs-card-'+i); card.hidden=i>=nCards;
    $('xs-drop-'+i).hidden=!!file; $('xs-drop-'+i).classList.toggle('disabled',!can); $('btn-xs-browse-'+i).disabled=!can; $('xs-drop-'+i).setAttribute('aria-disabled',!can);
    $('xs-file-'+i).hidden=!file; $('xs-pc-'+i).hidden=!file;
    if(file){ { const u=file.url128||file.url; if(u) $('xs-thumb-'+i).src=u; else $('xs-thumb-'+i).removeAttribute('src'); } // a Particles preset has no data url $('xs-name-'+i).textContent=file.name;
      $('xs-alpha-'+i).innerHTML=(file.hasTransparency?`<span class="ok">${ic('check',12,2.4)}Transparent background</span>`:`<span class="warn">No transparency: background will be removed</span>`)+(file.dark?`<span class="warn">Dark pictures disappear in game. Use bright colours, or white with a tint.</span>`:'');
      XPF.forEach(f=>{ const id=`xs-${i}-${f.ui}`; S.params[id]=p[f.key]; if(sliders[id]) sliders[id].set(p[f.key]); }); }
    $('btn-xs-remove-'+i).hidden=nCards<2&&!file; }
  $('xs-shared').hidden=!loaded; $('xs-soon').hidden=can;
  $('xs-more').hidden=!XS.more; $('btn-xs-more').textContent=XS.more?'Less':'More'; $('btn-xs-more').setAttribute('aria-expanded',XS.more);
  const dir=S.params['extra-sprite-dir']||'up'; if(sliders['extra-sprite-speed']) sliders['extra-sprite-speed'].disable(dir==='random','Speed only applies to Shoot out like sparks and Float up');
  const life=String(S.params['extra-sprite-life']||'1.5-2.5').split('-').map(Number); if($('xs-life-min')){ ['xs-life-min','xs-life-lo'].forEach(k=>{ if(document.activeElement!==$(k)) $(k).value=life[0]; }); ['xs-life-max','xs-life-hi'].forEach(k=>{ if(document.activeElement!==$(k)) $(k).value=life[1]; });
    const lifeMax=($('xs-life-max')&&$('xs-life-max').max)||6; ['xs-life-min','xs-life-max','xs-life-lo','xs-life-hi'].forEach(k=>{ if($(k)) $(k).title='Up to '+lifeMax+' s'; }); }
  XSH.filter(f=>f.type==='hex').forEach(f=>{ const el=$(f.param); if(el&&document.activeElement!==el) el.value=S.params[f.param]||f.default; });
  XSH.forEach(f=>{ if(!f.onlyWith||f.param==='extra-sprite-speed'||f.param==='extra-sprite-spin-speed') return; const ok=xsOnlyOk(f), el=$(f.param);
    if(f.type==='number'&&sliders[f.param]) sliders[f.param].disable(!ok,f.param==='extra-sprite-glow'?'Glow amount applies to the Glow blend':'');
    if(!el) return;
    if(f.type==='enum') el.querySelectorAll('button').forEach(b=>{ b.disabled=!ok; b.title=ok?'':(f.param==='replace-stock-texture'?'Turn on Replace a stock blood texture first':'Turn on Random colour first'); });
    if(f.type==='hex'){ el.disabled=!ok; el.title=ok?'':'Turn on Random colour first'; } });
  const spin=S.params['extra-sprite-spin']||'none', spinOn=spin==='turntable'||spin==='flip', SPF=XSH.find(f=>f.param==='extra-sprite-spin-speed');
  if(sliders['extra-sprite-spin-speed']){ const sl=sliders['extra-sprite-spin-speed'], SS=window.MMSpriteSpin;
    sl.disable(!spinOn,'Pick Turntable or Coin flip first');
    const held=SS?SS.clampSpin(spin, S.params['extra-sprite-spin-speed'], S.params['extra-sprite-life']):{on:spinOn,cap:spinOn?1440:null,speed:S.params['extra-sprite-spin-speed'],clamped:false};
    sl.setSoft(null); sl.setLimit(held.cap); // hard max for this life: the track and the number field both stop here
    if(held.clamped&&!S._spinClamp){ S._spinClamp=true; try{ setParam('extra-sprite-spin-speed', held.speed, {final:true, noHistory:true}); } finally { S._spinClamp=false; } }
    const n=$('xs-spin-note'); if(n){ if(spin==='flat'){ n.hidden=false; n.textContent="Spin (flat) can't be built for burst pictures. Turntable and Coin flip can."; }
      else { n.hidden=!spinOn; n.textContent=spinOn?`Fastest this pack can build is ${held.cap} °/s at this life span · ${SPF.variance}`:''; } } }
  xsFadeErr();
}
function initSprites(){
  XSH.filter(f=>f.type==='bool').forEach(f=>buildToggle($(f.param),v=>setParam(f.param,v,{final:true})));
  XSH.filter(f=>f.type==='enum'&&!f.uiHidden).forEach(f=>buildSeg($(f.param),v=>setParam(f.param,typeof f.default==='number'?+v:v,{final:true})));
  XSH.filter(f=>f.type==='hex').forEach(f=>{ const el=$(f.param); if(!el) return; el.addEventListener('input',e=>setParam(f.param,e.target.value.toUpperCase())); el.addEventListener('change',e=>setParam(f.param,e.target.value.toUpperCase(),{final:true})); });
  const LF=XSH.find(f=>f.type==='range');
  if(LF){ const send=(lo,hi,fin,which)=>{ lo=Math.max(LF.min,Math.min(LF.max,+lo)); hi=Math.max(LF.min,Math.min(LF.max,+hi)); if(isNaN(lo)||isNaN(hi)) return; if(lo>hi){ if(which==='lo') hi=lo; else lo=hi; }
      if(fin===false&&!('extra-sprite-life' in S.dragStart)) S.dragStart['extra-sprite-life']=S.params['extra-sprite-life'];
      setParam('extra-sprite-life',`${xsNum(lo)}-${xsNum(hi)}`,{final:fin!==false}); };
    $('xs-life-lo').addEventListener('input',()=>send($('xs-life-lo').value,$('xs-life-hi').value,false,'lo')); $('xs-life-lo').addEventListener('change',()=>send($('xs-life-lo').value,$('xs-life-hi').value,true,'lo'));
    $('xs-life-hi').addEventListener('input',()=>send($('xs-life-lo').value,$('xs-life-hi').value,false,'hi')); $('xs-life-hi').addEventListener('change',()=>send($('xs-life-lo').value,$('xs-life-hi').value,true,'hi'));
    $('xs-life-min').addEventListener('change',()=>send($('xs-life-min').value,$('xs-life-max').value,true,'lo')); $('xs-life-max').addEventListener('change',()=>send($('xs-life-min').value,$('xs-life-max').value,true,'hi')); }
  const sec=$('sec-sprites');
  sec.addEventListener('click',e=>{ const b=e.target.closest('button,[role="button"]'); if(!b||b.disabled) return; const i=b.dataset.i!=null?+b.dataset.i:null;
    if(b.id.startsWith('btn-xs-browse-')||b.id.startsWith('btn-xs-replace-')||b.classList.contains('xs-drop')){ e.stopPropagation(); if(!S.caps.extraSprites) return; bridge.pickSpriteFile(i).catch(showError); }
    else if(b.id.startsWith('btn-xs-remove-')){ lineMsg('xs-msg',''); setParam('extra-sprite',xsList().filter((_,k)=>k!==i),{final:true}); }
    else if(b.id==='btn-xs-more'){ XS.more=!XS.more; renderSprites(); } });
  sec.addEventListener('keydown',e=>{ const d=e.target.closest('.xs-drop'); if(d&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); if(S.caps.extraSprites) bridge.pickSpriteFile(+d.dataset.i).catch(showError); } });
}

/* ---------------------------------------------------------------- Logo spin (sign-spin / sign-spin-speed; table LOGO_MOTIONS.spin) */
const LSP=(window.LOGO_MOTIONS||{}).spin;
function buildSignSpin(){ if(!LSP) return; const sp=LSP.speed;
  $('sign-spin-wrap').innerHTML=`<div class="xs-row"><span class="lab2">${esc(LSP.label)}</span></div><span class="seg full xs-seg seg2" id="${LSP.param}" role="radiogroup" aria-label="Logo spin direction">${LSP.values.map((v,k)=>`<button data-value="${v}" aria-label="${esc(LSP.fullLabels[k])}"${v===LSP.default?' class="on"':''}>${esc(LSP.labels[k])}${LSP.sub[k]?`<small>${esc(LSP.sub[k])}</small>`:''}</button>`).join('')}</span>
    <div class="sl" id="${sp.param}" data-label="${esc(sp.label)}" data-min="${sp.min}" data-max="${sp.max}" data-step="${sp.step}" data-default="${sp.default}" data-unit="${esc(sp.unit)}"></div>
    <div class="xs-calm" id="sign-spin-note" hidden></div>`; }
function signSpinCap(){ return (window.MMSpriteSpin&&window.MMSpriteSpin.signSpinMax)?window.MMSpriteSpin.signSpinMax():(LSP&&LSP.speed.maxSimulated)||390; }
const signSpinOk=(axis,motion)=>LSP.onlyWithMotion.includes(motion)&&(!LSP.simulated.includes(axis)||LSP.simulatedOnlyWithMotion.includes(motion));
function renderSignSpin(){ if(!LSP||!$(LSP.param)) return; const motion=S.params['sign-motion']||'rise', cur=S.params[LSP.param]||LSP.default, on=LSP.onlyWithMotion.includes(motion);
  $('sign-spin-wrap').classList.toggle('disabled',!on);
  $(LSP.param).querySelectorAll('button').forEach(b=>{ const v=b.dataset.value, ok=signSpinOk(v,motion), k=LSP.values.indexOf(v); b.disabled=!ok;
    b.dataset.tip=ok?LSP.fullLabels[k]+': '+LSP.hints[k]:!on?'Spin direction applies to the Spin, Spin in and Tumble motions':LSP.fullLabels[k]+' only works with the Spin motion'; });
  const fake=on&&motion==='spin'&&LSP.simulated.includes(cur), cap=signSpinCap(), sl=sliders[LSP.speed.param];
  if(sl){ sl.disable(!on,'Spin speed applies to the Spin, Spin in and Tumble motions'); sl.setLimit(fake?cap:null); }
  if(fake && +S.params[LSP.speed.param]>cap+1e-9 && !S._signSpinClamp){ S._signSpinClamp=true; try{ setParam(LSP.speed.param, cap, {final:true, noHistory:true}); } finally { S._signSpinClamp=false; } }
  const note=$('sign-spin-note'); if(note){ const show=fake; note.hidden=!show; note.textContent=show?`Fastest this pack can build is ${cap} °/s`:''; } }
function setSignSpin(v){ const sp=LSP.speed, cap=signSpinCap(); if(LSP.simulated.includes(v)&&+S.params[sp.param]>cap) setParam(sp.param,cap,{final:true,noHistory:true}); // clamp first, then the axis
  setParam(LSP.param,v,{final:true}); replay().catch(()=>{}); }
function fixSignSpinForMotion(m){ if(!LSP) return; const cur=S.params[LSP.param]||LSP.default; if(LSP.onlyWithMotion.includes(m)&&!signSpinOk(cur,m)) setParam(LSP.param,LSP.default,{final:true,noHistory:true}); }

/* ---------------------------------------------------------------- Logo motion (sign-motion; ids in logo-motions.js) */
// Built-in list is the floor: if the host sends an empty sign-motion list (caps.signMotions=[] or appState.signMotions=[]),
// the picker still shows the kit's own motions (rise default) and logs one console warning. Host lists only ADD engine motions.
const LM_FALLBACK={default:'rise',cap:'logoMotion',items:[{id:'rise',label:'Rise',ready:true,desc:'Rises into place'}]};
const LMT=(window.LOGO_MOTIONS&&Array.isArray(window.LOGO_MOTIONS.items)&&window.LOGO_MOTIONS.items.length)?window.LOGO_MOTIONS:LM_FALLBACK;
let lmWarned=false;
function lmHostListCheck(app){ const a=app&&Array.isArray(app.signMotions)?app.signMotions:null, c=S.caps&&Array.isArray(S.caps.signMotions)?S.caps.signMotions:null;
  if(!lmWarned&&((a&&!a.length)||(c&&!c.length))){ lmWarned=true; console.warn('[ModMaker] Host sign-motion list is empty; using the kit\'s built-in Logo motion list ('+LMT.default+' default).'); }
  const cur=S.params&&S.params['sign-motion']; if(cur&&!LMT.items.some(i=>i.id===cur)) S.params['sign-motion']=LMT.default; }
// host: true (1.2.0) = a name tag movement the host writes after killfx (param tag-move); it needs no engine cap.
const lmOk=it=>it.ready&&(it.host||it.id===LMT.default||!!(S.caps&&S.caps[LMT.cap]))&&(!it.needsEngine||((S.caps&&S.caps.signMotions)||[]).includes(it.id));
const tagMove=()=>{ const t=S.params&&S.params['tag-move']; return t&&t!=='none'&&LMT.items.some(i=>i.host&&i.id===t)?t:null; };
function lmCurrent(){ return tagMove()||S.params['sign-motion']||LMT.default; }
function renderTagMoveSliders(){ const box=$('tag-move-sliders'); if(!box) return; const it=LMT.items.find(i=>i.host&&i.id===tagMove());
  const sl=(it&&it.sliders)||[]; box.hidden=!sl.length;
  if(box.dataset.for!==(it?it.id:'')){ box.dataset.for=it?it.id:'';
    box.innerHTML=sl.map(s=>`<div class="wiz-amt mp-sl"><div class="row2"><span class="lab2">${esc(s.label)}</span><output id="tm-out-${esc(s.key)}"></output></div>
      <input type="range" id="tm-range-${esc(s.key)}" data-key="${esc(s.key)}" data-unit="${esc(s.unit||'')}" min="${s.min}" max="${s.max}" step="${s.step}" aria-label="${esc(s.label)}"></div>`).join(''); }
  sl.forEach(s=>{ const r=$('tm-range-'+s.key), o=$('tm-out-'+s.key), v=S.params[s.key]==null?s.default:S.params[s.key];
    if(r&&document.activeElement!==r) r.value=v; if(o) o.textContent=v+(s.unit||''); }); }
function renderBoltHeight(){ const box=$('bolt-height-seg'); if(!box) return;
  const cur=String(S.params['tag-bolt-height']==null?0:S.params['tag-bolt-height']);
  box.querySelectorAll('button').forEach(b=>{ const on=b.dataset.bolt===cur; b.classList.toggle('on',on); b.setAttribute('aria-checked',on?'true':'false'); }); }
function renderLogoMotion(){
  const cur=lmCurrent(), it=LMT.items.find(i=>i.id===cur)||LMT.items[0]; if(!it) return; renderTagMoveSliders(); renderBoltHeight();
  $('logo-motion-name').innerHTML=esc(it.label)+(it.beta?' <em class="lm-beta">Beta</em>':''); $('logo-motion-th').dataset.m=it.id;
  $('logo-motion-grid').querySelectorAll('button').forEach(b=>{ const i=LMT.items.find(x=>x.id===b.dataset.id), on=b.dataset.id===cur, ok=lmOk(i);
    if(i.needsEngine){ const has=((S.caps&&S.caps.signMotions)||[]).includes(i.id); b.querySelector('.soon-t').hidden=has; b.classList.toggle('soon',!has); }
    b.classList.toggle('on',on); b.setAttribute('aria-checked',on); b.disabled=!ok; b.setAttribute('aria-disabled',!ok);
    b.dataset.tip=(i.needsEngine&&!ok)?'Coming soon · '+i.desc:ok?(i.beta?i.desc+' · Beta: not confirmed in game yet':i.desc):(i.ready?'Coming soon':'Coming soon · '+i.desc); });
}
function setLogoMotionOpen(open){ $('logo-motion-grid').hidden=!open; $('btn-logo-motion').setAttribute('aria-expanded',open); }
function initLogoMotion(){
  $('logo-motion-grid').innerHTML=LMT.items.map(i=>`<button role="radio" class="lm-it${i.ready?'':' soon'}" id="lm-${i.id}" data-id="${i.id}"><i class="lm-th" data-m="${i.id}"></i><span>${esc(i.label)}</span>${i.beta?'<em class="beta">Beta</em>':''}<em class="soon-t"${i.ready&&!i.needsEngine?' hidden':''}>Soon</em></button>`).join('');
  $('btn-logo-motion').addEventListener('click',()=>setLogoMotionOpen($('logo-motion-grid').hidden));
  $('logo-motion-grid').addEventListener('click',e=>{ const b=e.target.closest('button[data-id]'); if(!b||b.disabled) return; const it=LMT.items.find(i=>i.id===b.dataset.id);
    if(it&&it.host){ if(S.params['sign-motion']&&S.params['sign-motion']!=='rise') setParam('sign-motion','rise',{final:true,silent:true}); setParam('tag-move',it.id,{final:true}); } // the host also sets sign-motion rise
    else { if(tagMove()) setParam('tag-move','none',{final:true}); fixSignSpinForMotion(b.dataset.id); setParam('sign-motion',b.dataset.id,{final:true}); }
    setLogoMotionOpen(false); replay().catch(()=>{}); });
  const tms=$('tag-move-sliders'); if(tms){
    const tmq={}; let tmf=0; // 1.2.4 (m2): the readout follows every input, the param update runs once per frame with the latest value
    tms.addEventListener('input',e=>{ const r=e.target.closest('input[data-key]'); if(!r) return; const o=$('tm-out-'+r.dataset.key); if(o) o.textContent=r.value+r.dataset.unit; tmq[r.dataset.key]=+r.value;
      if(!tmf) tmf=requestAnimationFrame(()=>{ tmf=0; Object.keys(tmq).forEach(k=>{ const v=tmq[k]; delete tmq[k]; setParam(k,v); }); }); });
    tms.addEventListener('change',e=>{ const r=e.target.closest('input[data-key]'); if(!r) return; delete tmq[r.dataset.key]; setParam(r.dataset.key,+r.value,{final:true}); }); }
  const bolt=$('bolt-height-seg'); if(bolt) bolt.addEventListener('click',e=>{ const b=e.target.closest('button[data-bolt]'); if(!b) return;
    setParam('tag-bolt-height',+b.dataset.bolt,{final:true}); renderBoltHeight(); replay().catch(()=>{}); });
}

/* ---------------------------------------------------------------- export */
function packName(){ return (S.params['pack-name']||'').trim(); }
function exportKind(){
  const K=window.MMExportKind;
  if(!K) return {kind:'bloodfx', button:'Export blood FX', rpf:null, includeDat:true, note:'', installNote:''};
  if(splitOn()&&K.resolve) return K.resolve(S.params||{}, !!S.bloodFxOff, S.exports); // split export: install-aware, like the host's resolve()
  return K.decide(S.params||{}, !!S.bloodFxOff);
}
// Split export (host PR #8): caps.splitExport, or (older 1.26 hosts that do not send the cap yet) getAppState().exports.
// caps.splitExport === false forces the old single export().
function splitOn(){ const c=S.caps||{}; return c.splitExport===true||(c.splitExport==null&&!!S.exportsKnown); }
function setExports(ex){ S.exports=Object.assign({bloodfx:false,tracers:false,active:null},(ex&&typeof ex==='object')?ex:{}); }
function renderPackName(){
  $('pack-name-text').textContent=packName()||'Untitled';
  $('pack-name-tag').hidden=true; // 1.21.3: never show a host example / source-pack tag or name at the top (no "MYPACK example")
}
function layoutV2(){ const V=window.MMBuilderV2; return !!(V&&V.on&&V.on()&&!(V.failed&&V.failed())); }
function barKind(forMod){ // forMod: the bar of another tab than the open one (the Tracer pack card reads 'tracers')
  const K=window.MMExportKind;
  const mod=forMod||(document.body&&document.body.dataset.mod)||S.modType||'bloodfx';
  // 1.7.6 tracerstab: the Tracers tab is its own tool and builds the tracer pack (req 'tracers'). Until 1.7.5 the new layout sent
  // mod 'tracers' to 'bloodfx' here, so every build path (doExport, MMBuild.exportFlow, export-v2) built the Blood FX pack from that tab.
  const LS=S.layerState; // 1.2.5 test1d: every step off = nothing to export (host empty_pack)
  let bar;
  if(K&&K.barCopy) bar=K.barCopy(mod, S.params||{}, !!S.bloodFxOff, S.exports, {layersUsed:LS&&typeof LS.used==='number'?LS.used:null});
  else { const req=mod==='tracers'?'tracers':'bloodfx';
    bar={req:req, button:req==='tracers'?'Export tracers':'Export blood FX', nothing:false, files:req==='tracers'?['streamproofed_blood.rpf']:['streamproofed_blood.rpf','bloodfx.dat'], note:''}; }
  if(bar.code==='empty_pack'&&bar.note===K.NO_STEPS_LINE&&window.MM191&&MM191.on('firstFive')) bar.note=MM191.EMPTY;
  // The builder's bar: "Build tracer pack" on the Tracers tab (also while tracers are still at stock: the button is disabled, the name stays),
  // "Build pack" everywhere else in the new layout, as before.
  const builder=layoutV2()||!!(document.body&&document.body.classList&&document.body.classList.contains('bfx-on'));
  if(bar&&builder&&mod==='tracers'&&bar.req==='tracers') bar.button='Build tracer pack';   // 1.7.6.1: with Blood FX on, the Tracers tab builds the one combined pack
  else if(bar&&builder&&mod==='tracers') bar.button=FLOW_BUILD;   // 1.8.4 B2: the one Build / Export / Install of the flow, named for what it makes
  else if(layoutV2()&&bar&&!bar.nothing) bar.button='Build pack';
  return bar;
}
/* 1.8.4 B2 (Jay: "after bfx it's move to tracers then only build on tracer page"). With the builder on, Blood FX -> Tracers is one flow:
   the Blood FX tab's bar has no Build button, only "Next: Tracers →"; the Tracers tab's Build opens the one Build / Export / Install
   for the combined Blood FX + Tracers pack. #btn-export, its click hooks (export-v2, build-progress, Export options) and every bridge
   call are unchanged; the button is only hidden on the Blood FX tab. A running build keeps its busy button on screen on any tab. */
const FLOW_BUILD='Build Blood FX + Tracers pack', FLOW_NOTE='Next: Tracers. You build one pack there: Blood FX + Tracers.';
function curMod(){ return (document.body&&document.body.dataset.mod)||S.modType||'bloodfx'; }
function bfxNextOn(){
  if(curMod()!=='bloodfx'||S.exporting||window.MM_BUILDER_ON===false) return false;   // ?builder=0: the old stepper keeps its own two ways
  const builder=layoutV2()||!!(document.body&&document.body.classList&&document.body.classList.contains('bfx-on'));
  const tab=$('modtab-tracers'); return builder&&!!tab&&!tab.disabled&&!tab.hidden;
}
function paintFlow(done){
  const on=bfxNextOn(), nx=$('btn-next-tracers'), bar=$('export-bar');
  if(done==null) done=!!(bar&&bar.classList.contains('done'));
  if(nx) nx.hidden=!on;
  paintBuildNow(on);
  if(bar) bar.classList.toggle('xb-flow',on);
  $('btn-export').hidden=on||done; $('btn-export-again').hidden=on||!done;
  return on;
}
/* 1.8.9 (Jay: "keeping the 'Skip tracers, build now' option on Blood FX"): beside Next, the same Build for who wants no tracers.
   It presses #btn-export, so the gate, the name window and the build are the ones of that button. A changed tracer goes into the
   pack, so then nothing is skipped and it says "Build now". */
function paintBuildNow(on){
  const b=$('btn-build-now'); if(!b) return; b.hidden=!on; if(!on) return;
  const mine=(S.exportKind||exportKind()).kind==='both';
  b.textContent=mine?'Build now':'Skip tracers, build now';
  b.title=mine?'Builds your Blood FX pack now, with your tracers in it':"Builds your Blood FX pack now, with the game's tracers";
  b.disabled=$('btn-export').disabled;
}
function goTracers(){ if(window.MMTracers&&window.MMTracers.setMod) window.MMTracers.setMod('tracers'); else { const b=$('modtab-tracers'); if(b) b.click(); } }
function renderExportNote(){
  const k=exportKind(); S.exportKind=k;
  const bar=barKind();
  const full='Documents\\ModMaker\\packs\\'+(k.engineName||packName()||'PACK');   // fixed place for Blood FX and Tracers, the only tabs with this bar
  $('out-path').textContent=full; $('out-path').title=full;
  if(!S.exporting&&!$('export-bar').classList.contains('done')&&!$('export-bar').classList.contains('fail')){
    const named=bar.files&&bar.files.length;
    $('export-note-text').textContent=bar.nothing||!named?bar.note:bfxNextOn()?FLOW_NOTE:`Makes ${bar.files.join(' + ')}${bar.note?'. '+bar.note:''}`;
    $('export-note').className=bar.nothing?'note err':'note';
  }
  const span=$('btn-export-text'); if(span&&!S.exporting) span.textContent=bar.button||'Export blood FX';
  $('btn-export').disabled=S.exporting||!packName()||!!bar.nothing;
  paintFlow();
}
function resetExportBar(){
  if(S.exporting) return;
  const bar=$('export-bar'); if(!bar) return;
  bar.classList.remove('done','fail'); showExportRow(false);
}
// Export progress (1.2.0): a running "Step n of N · stage · pct" line with elapsed seconds, the hair bar
// animating between host updates, and every export / install button locked until done or failed.
const XP={t0:0,timer:0,step:null,stage:'',pct:0};
function renderExportProgress(){ if(!S.exporting) return; const s=Math.max(0,Math.round((Date.now()-XP.t0)/1000));
  const step=XP.step?`Step ${XP.step.n} of ${XP.step.of} · `:''; const pct=XP.pct?` ${Math.round(XP.pct)}%`:'';
  const t=$('export-note-text'); if(t) t.textContent=`${step}${XP.stage||'Working…'}${pct} · ${s} s`; const n=$('export-note'); if(n) n.className='note busy'; }
function setExportBusy(on,label){
  if(on&&!S.exporting){ XP.t0=Date.now(); XP.step=null; XP.stage=label||'Exporting…'; XP.pct=0; clearInterval(XP.timer); XP.timer=setInterval(renderExportProgress,1000); }
  if(!on){ clearInterval(XP.timer); XP.timer=0; S.lastExportSeconds=XP.t0?Math.round((Date.now()-XP.t0)/1000):null; }
  document.body.classList.toggle('exporting',!!on);
  S.exporting=on; const b=$('btn-export');
  const kindLabel=barKind().button||'Export blood FX';
  b.innerHTML=on?`<span class="spin"></span><span id="btn-export-text">${esc(label||'Exporting…')}</span>`:`${ic('export')}<span id="btn-export-text">${esc(kindLabel)}</span>`;
  $('export-progress').hidden=!on; if(!on) $('export-progress').style.setProperty('--p','0%');
  $('btn-export-again').disabled=on; renderExportNote();
  if(on) showJob(true, label||'Building pack', XP.stage||'');
  else if(XP.stage==='Pack built') finishJob('Pack built', XP.stage);
  else showJob(false);
}
function showJob(on, title, step, pct){
  const box=$('job-overlay'); if(!box) return;
  if(on&&document.body&&document.body.classList.contains('bp-open')) return;
  if(on){ const h=$('job-title'); if(h) h.textContent=title||'Working…';
    const s=$('job-step'); if(s) s.textContent=step||'';
    const bar=$('job-bar'); if(bar) bar.style.setProperty('--p', (pct==null?XP.pct:pct)+'%'); }
  box.hidden=!on;
}
function finishJob(title, step){
  showJob(true, title, step||'', 100);
  clearTimeout(XP.jobHide);
  XP.jobHide=setTimeout(()=>showJob(false), 900);
}
function jobFromInstall(p){
  if(!p) return;
  if(p.stage==='failed'){ showJob(false); return; }
  const done=p.stage==='done';
  const title=p.task==='undo'?(done?'Restored':'Restoring'):(done?'Installed':'Installing');
  const step=p.message||p.stage||'';
  if(done) finishJob(title, step);
  else showJob(true, title, step, p.pct||0);
}
// 1.7.6 tracerstab: a Blood FX build never asks about tracers. Tracers are their own tab with their own "Build tracer pack".
// Until 1.7.5 this opened the "Tracers in this pack?" dialog (or read the builder's Add tracers On / Off) and sent {tracers:true|false}.
// Now it always resolves undefined: no choice is sent, so the host uses the design as it is (modmaker/export_kind.py resolve, tracers=None):
// tracer settings in the design are honoured (the Blood FX pack carries a copy of them and the tracer pack is written beside it); with every
// tracer setting at stock a tracer pack that is already installed is copied and left as it is. Kept as a function because the three build
// paths (doExport here, build-progress.js exportFlow, export-v2.js) and older callers still call it.
function askTracers(req){ return Promise.resolve(undefined); }
async function doExport(){ const PR=window.MMPress;
  if(S.exporting) return PR&&PR.end('busy');
  if(S.caps&&S.caps.buildProgress&&window.MMBuild&&window.MMBuild.exportFlow){ HOOK('buildTakeover'); return window.MMBuild.exportFlow(); } // test4b: one export path (build screen + step timings)
  if(PR) PR.ensure(PR.barTool(),'','resume');
  if(HOOK('beforeExport')===false) return PR&&PR.end(PR.gate()); // licence gate: no valid licence -> the Activate panel opens instead (license-ui.js)
  const req=splitOn()?(S.exportReq||(S.exportKind||exportKind()).req||'bloodfx'):'bloodfx';
  const tracersChoice=await askTracers(req); if(tracersChoice===null) return PR&&PR.end('options_closed');
  if(PR) PR.sent(); closeDialog(); $('export-bar').classList.remove('done','fail'); showExportRow(false);
  setExportBusy(true,'Exporting…');
  if(realFx) Promise.resolve(realFx.flush()).catch(()=>{}); // real-fx hook 7b: Build = export now (reason 'build'), no 600 ms wait
  let r;
  try{ if(splitOn()){ const k=S.exportKind||exportKind(), kind=S.exportReq||k.req||'bloodfx'; r=await bridge.exportPack(Object.assign({kind},HOOK('exportArgs',kind)||{},typeof tracersChoice==='boolean'?{tracers:tracersChoice}:{})); } else r=await bridge.export(); } // started builds finish via onExportDone / onError. A refused config comes back as {ok:false}.
  catch(e){ setExportBusy(false); if(isUpdateRequired(e)){ showUpdateRequired(e); return; } if(e&&e.code==='nothing_to_export'&&HOOK('nothingToExport',e)===true) return; if(e&&(e.code==='setup_required'||e.code==='gta_path_invalid')){ HOOK('setupRequired',e.data||{}); return; } if(e&&(e.code==='license_required'||e.code==='signup_required')){ HOOK('licenseRequired',Object.assign({code:e.code},e.data||{})); return; } /* Batch 1 A2: signup_required gets the same gate */ if(HOOK('exportError',e)===true) return; /* 1.25.0: Export options shows save errors on its card */ if(fixRoute(e.data||{code:e.code,error:e.message})) return; showError(e); return; }
  if(r&&r.ok===false&&!r.started){ setExportBusy(false);
    const text=plainEngineReason(r.error||r.message||'')||"The pack didn't save.";
    const err=Object.assign(new Error(text),{code:r.code||'export_failed',data:r});
    $('export-note').className='note err'; const note=$('export-note-text'); if(note) note.textContent=text;
    if(isUpdateRequired(r)){ showUpdateRequired(r); return; }
    if(err.code==='nothing_to_export'&&HOOK('nothingToExport',err)===true) return;
    if(err.code==='setup_required'||err.code==='gta_path_invalid'){ HOOK('setupRequired',r); return; }
    if(err.code==='license_required'||err.code==='signup_required'){ HOOK('licenseRequired',Object.assign({code:err.code},r||{})); return; }
    if(HOOK('exportError',err)===true) return;
    if(fixRoute(r)) return;
    lineMsg('app-msg', text); }
}
// 1.7: a failed export goes to its fix (failure-next.js): countdown + one retry, stale lock + one retry, verify email, unblock help
function fixRoute(r){ const F=window.MMFail; if(!F||!r) return false; r=Object.assign({ok:false},r);
  return F.owns(r)&&F.route(r,{kind:'export',retry:()=>{ F.close(); doExport(); }}); }
function showExportRow(done){
  paintFlow(done);   // 1.8.4 B2: the Blood FX tab shows "Next: Tracers →" instead of Build / Export again
  const of=$('btn-open-folder'); of.disabled=!S.lastExport;
  of.classList.toggle('primary',done); of.style.flex=done?'1':'';
}
function onExportDone(info){
  setExportBusy(false);
  const bar=$('export-bar');
  // verified=false is a failed check. The success bar, the green dialog and
  // "Pack exported" must not appear, even when an earlier onError already cleared
  // the Export options card.
  if(info&&info.verified===false){
    // The engine summary banner is 'Export OK - saved to …' even after the
    // tracer check deletes the pack. Show the failure only.
    if(typeof info.banner==='string' && info.banner.indexOf('Export OK')===0) info.banner=info.engineError||info.message||'';
    S.lastExport=info;
    bar.classList.remove('done'); bar.classList.add('fail'); showExportRow(false);
    if(info.folder){ $('out-path').textContent=info.folder; $('out-path').title=info.folder; }
    const problem=exportProblem(info);
    $('export-note').className='note err';
    $('export-note').innerHTML=`${ic('alert',13,2.2)}<span id="export-note-text">${esc(problem)}</span>`;
    closeDialog();
    if(HOOK('exportResult',info)!==true) lineMsg('app-msg', problem);
    HOOK('exportDone',info);
    return;
  }
  S.lastExport=info;
  bar.classList.remove('fail'); bar.classList.add('done'); showExportRow(true);
  $('out-path').textContent=info.folder; $('out-path').title=info.folder;
  const tm=info.finishedAt?new Date(info.finishedAt).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}):'';
  $('export-note').className='note ok';
  $('export-note').innerHTML=`${ic('check',13,2.2)}<span id="export-note-text">Congratulations! Your pack is exported and ready for FiveM${tm?' · '+tm:''}</span>`;
  if(HOOK('exportResult',info)!==true) openExportDialog(info); /* 1.25.0: Export options shows the result on its own card */ HOOK('exportDone',info);
}
function exportProblem(info){
  if(!info||info.verified!==false) return '';
  const raw=info.engineError||info.message||'';
  const text=raw?plainEngineReason(raw):'';
  return text||"The pack didn't save. The check failed.";
}
function openExportDialog(info){
  if(info&&info.verified===false){
    const problem=exportProblem(info);
    const bar=$('export-bar'); bar.classList.remove('done'); bar.classList.add('fail'); showExportRow(false);
    $('export-note').className='note err';
    const note=$('export-note-text'); if(note) note.textContent=problem;
    closeDialog(); lineMsg('app-msg', problem); return;
  }
  $('dlg-export-title').textContent='Congratulations! Pack exported';
  $('dlg-export-path').textContent=info.folder;
  $('dlg-export-sub').textContent='Checked: the pack reopens and the logo is in it.';
  $('dlg-export-files').innerHTML=(info.files||[]).map(f=>`<div style="display:flex;align-items:center;gap:12px;padding:11px 0;border-top:1px solid rgba(255,255,255,.06)">
    <span style="width:32px;height:32px;border-radius:9px;background:rgba(255,255,255,.04);display:grid;place-items:center;color:var(--muted)">${ic('file',16)}</span>
    <span style="flex:1;min-width:0"><b style="font-weight:650;font-family:var(--mono);font-size:12.5px">${esc(f.name)}</b><br><small style="color:var(--muted);font-size:12px">${esc(f.desc||'')}</small></span>
    <span style="color:${f.ok===false?'var(--danger)':'var(--accent)'}">${ic(f.ok===false?'alert':'check',16,2.2)}</span></div>`).join('');
  const steps=info.steps||[];
  $('dlg-export-steps').innerHTML=steps.map((s,i)=>`<div style="display:flex;gap:10px;align-items:flex-start;font-size:12.5px;color:var(--text-2);line-height:1.45"><span style="width:20px;height:20px;border-radius:50%;flex:none;display:grid;place-items:center;font-size:11px;font-weight:700;border:1.5px solid var(--accent-edge);color:var(--accent)">${i+1}</span><span>${esc(s).replace(/(%LOCALAPPDATA%[^\s]*)/,'<span class="mono" style="font-size:11.5px;color:var(--text)">$1</span>')}</span></div>`).join('');
  $('dlg-scrim').hidden=false; $('dlg-export').hidden=false; $('btn-dlg-open').focus();
}
function closeDialog(){ $('dlg-scrim').hidden=true; $('dlg-export').hidden=true; }
async function copyText(t){ try{ await bridge.copyText(t); toast('Copied','ok',1400); }catch(e){ try{ await navigator.clipboard.writeText(t); toast('Copied','ok',1400);}catch(_){ showError(e); } } }
function setBloodFxOff(on){ S.bloodFxOff=!!on; if(toggles['bloodfx-off']) toggles['bloodfx-off'].set(S.bloodFxOff); bridge.setPreview('bloodFx.off', !!on).catch(()=>{}); if(localPreview&&localPreview.dirty) localPreview.dirty(); /* 1.2.5: Tracers only redraws the hit (nothing on it) */ $('export-bar').classList.remove('done','fail'); showExportRow(false); renderExportNote(); HOOK('exportsChanged',S.exports); }
function initExport(){
  const exportClick=()=>{ if(HOOK('exportClick')===true) return; doExport(); }; // 1.25.0: Export options (export-options-ui.js) opens its two cards instead
  $('btn-export').addEventListener('click',exportClick); $('btn-export-again').addEventListener('click',exportClick);
  if($('btn-build-now')) $('btn-build-now').addEventListener('click',()=>$('btn-export').click());
  if($('btn-next-tracers')) $('btn-next-tracers').addEventListener('click',goTracers);   // 1.8.4 B2: Blood FX -> Tracers, build there
  if($('bloodfx-off')) buildToggle($('bloodfx-off'), on=>setBloodFxOff(on)); // fallback only (no split export): the split export moves this switch onto the Blood FX card (export-split.js)
  const openF=()=>{ if(S.lastExport) bridge.openFolder(S.lastExport.folder).catch(showError); };
  $('btn-open-folder').addEventListener('click',openF); $('btn-dlg-open').addEventListener('click',openF);
  $('btn-dlg-done').addEventListener('click',closeDialog); $('dlg-scrim').addEventListener('click',closeDialog);
  $('btn-copy-path').addEventListener('click',()=>S.lastExport&&copyText(S.lastExport.folder));
  $('btn-copy-steps').addEventListener('click',()=>S.lastExport&&copyText((S.lastExport.steps||[]).map((s,i)=>`${i+1}. ${s}`).join('\n')));
  $('btn-install').addEventListener('click',async()=>{ const b=$('btn-install'); if(b.disabled) return; b.textContent='Installing…'; b.disabled=true;
    try{ await bridge.installToFiveM(S.lastExport?S.lastExport.folder:''); }catch(e){ showError(e); b.textContent='Do it for me'; b.disabled=false; } });
}

/* ---------------------------------------------------------------- preview + transport */
/* 1.21.2 preview loop length (preview only: never in params, never exported, never sent to the engine; remembered for the session).
   loopLen null = Full. The page restarts the hit itself with the existing preview calls (preview-time 0 = pre-hit frame during the gap, then replay),
   so it works the same with host frames, the drawn preview and the WebGL sim, and the host needs nothing. Gap 0 ("no gap") is the
   default. The host stores 0-6 s, and a stored 2 s that the user never chose is migrated to 0. */
const LOOP={min:0.3,step:0.1,quick:[0.5,1,1.5],key:'modmaker-preview-loop'};
// 1.8.8: S.duration follows the motion (preview-sim.js hitPlan). loopWant = what the user chose; loopLen = that choice on the motion now playing, null = Full.
function wantLoop(v){ if(v==null||v==='full') return null; v=+v; if(!isFinite(v)) return null; v=+Math.max(LOOP.min,v).toFixed(1); return Math.abs(v-(S.duration||2))<1e-6?null:v; }
function clampLoop(v){ if(v==null||v==='full') return null; v=+v; if(!isFinite(v)) return null; const d=S.duration||2; v=Math.round(Math.max(LOOP.min,v)/LOOP.step)*LOOP.step; v=+v.toFixed(1); return v>=d-1e-6?null:v; }
// 1.23.0 ped preview: 'Full' loop length = the ped clip's periodS (clip.loop, default 2.0). The user's loop length / gap always win. Restart = hard reset (preview-time 0 + replay).
function pedPeriod(){ if(!pedApi||S.loopLen!=null) return null; const st=pedApi.status(); if(st.loading||!(st.figure==='animated'||st.figure==='bindpose')) return null; const p=+pedApi.loopEnd(null); return isFinite(p)&&p>0?(localPreview?Math.max(p,S.duration):p):null; } // 1.8.8: the page's own preview already gives the fall its time; the figure must not cut a longer motion
function loopEnd(){ if(S.loopLen!=null) return Math.min(S.loopLen,S.duration); const pp=pedPeriod(); return pp!=null?pp:S.duration; }
function loopManaged(){ const pp=pedPeriod(); return S.loopLen!=null&&S.loopLen<S.duration-1e-6||S.gap===0||(pp!=null&&Math.abs(pp-S.duration)>1e-3); }
function setLoopLen(v,{save=true}={}){ S.loopWant=wantLoop(v); S.loopLen=clampLoop(S.loopWant); if(save){ try{ sessionStorage.setItem(LOOP.key,S.loopWant==null?'full':String(S.loopWant)); }catch(e){} } renderLoop(); return S.loopLen; }
function renderLoop(){ const d=S.duration||2, cut=S.loopLen!=null&&S.loopLen<d-1e-6, p=(cut?S.loopLen/d:1)*100, c=$('preview-loop-cut'), le=$('preview-loop-end'); if(!c||!le) return;
  c.hidden=!cut; c.style.left=p+'%'; le.style.left=p+'%'; le.setAttribute('aria-valuenow',(cut?S.loopLen:d).toFixed(1)); le.setAttribute('aria-valuetext',cut?`Loop first ${S.loopLen.toFixed(1)} s`:'Full');
  $('preview-timeline').classList.toggle('cutting',cut);
  document.querySelectorAll('#preview-timeline .labels span').forEach(sp=>{ const l=parseFloat(sp.style.left); sp.classList.toggle('off',cut&&sp.id!=='preview-duration'&&l>p+1); });
  const seg=$('preview-looplen'), cv=cut?S.loopLen:'full', quick=cut&&LOOP.quick.some(q=>Math.abs(q-S.loopLen)<1e-6), cb=$('preview-looplen-custom');
  cb.hidden=!cut||quick; if(cut&&!quick) cb.textContent=S.loopLen.toFixed(1)+'s';
  seg.querySelectorAll('button').forEach(b=>{ const on=b.dataset.value==='custom'?(cut&&!quick):b.dataset.value==='full'?!cut:(cut&&Math.abs(+b.dataset.value-S.loopLen)<1e-6); b.classList.toggle('on',on); b.setAttribute('aria-checked',on); }); }
let loopTimer=0;
function loopTick(meta){ // called from onPreviewFrame; restarts the hit at the loop end
  if(S.loopWait||!S.playing||S.scrubbing||typeof meta.t!=='number'||!loopManaged()) return;
  const end=loopEnd(); if(!S.loopArmed){ if(meta.t<end-0.05) S.loopArmed=true; return; } if(meta.t<end-1e-3) return; S.loopArmed=false;
  if(!S.loop){ if(S.loopLen!=null&&end<S.duration){ S.playing=false; S.loopEnded=true; renderTransport(); prevSend('preview-playing',false); prevSend('preview-time',0); } return; } // back to 0: Play starts the hit again
  S.loopWait=true; const spd=S.pvSpeed||1;
  const go=()=>{ loopTimer=0; Promise.resolve(replay()).catch(()=>{}).then(()=>{ S.loopWait=false; }); };
  if(S.gap>0){ prevSend('preview-time',0); loopTimer=setTimeout(go,S.gap*1000/spd); } else go(); }
function stopLoopWait(){ if(loopTimer){ clearTimeout(loopTimer); loopTimer=0; } S.loopWait=false; S.loopArmed=true; S.loopEnded=false; }
const gapSend=()=>{ const g=clamp(+S.gap,0,6); if(localPreview) localPreview.set('preview-gap',g); if(bridge&&bridge.setPreview) bridge.setPreview('preview-gap',g).catch(()=>{}); };
function setKnob(t){ const p=clamp(t/S.duration,0,1)*100; $('preview-timeline-fill').style.width=p+'%'; $('preview-timeline-knob').style.left=p+'%'; $('preview-timeline').setAttribute('aria-valuenow',t.toFixed(2)); }
function renderTransport(){
  const b=$('btn-play'); b.innerHTML=S.playing?ic('pause',null,2.4):ic('play',null,1.8); b.setAttribute('aria-label',S.playing?'Pause':'Play');
  $('preview-live').classList.toggle('paused',!S.playing); $('preview-live-text').textContent=S.playing?'Live preview':'Paused';
  $('btn-loop').classList.toggle('on',S.loop); $('btn-loop').setAttribute('aria-pressed',S.loop);
  $('preview-gap-value').textContent=S.gap===0?'No':S.gap.toFixed(1)+' s'; $('preview-gap-label').title=S.gap===0?'No gap: the hit restarts at once':'Click for no gap'; $('btn-gap-minus').disabled=S.gap<=0; $('btn-gap-plus').disabled=S.gap>=6;
}
let localPreview=null; // used when the host sends no frames (caps.previewFrames === false)
// 1.21: the sim label says "engine values" only when getPreviewRules came from the host; the neutral fallback (resolve.js, rules.neutral) says "approximate"
// 1.21.2: quiet one-line hint on the live preview. Host sim rules (buyer's own install) -> PREVIEW_HINT.host; built-in neutral fallback -> PREVIEW_HINT.fallback
const PREVIEW_HINT={host:'Preview uses effects from your own game install for accuracy.',fallback:'Simplified preview'};
function renderPreviewHint(){ const h=$('preview-src-hint'); if(!h) return; const sim=!!(localPreview&&localPreview.kind==='sim'); h.hidden=!sim; if(!sim) return;
  const pn=pedApi&&pedApi.status().note; h.classList.toggle('ped-note',!!pn); // 1.23.0: the ped note REPLACES the src hint (one note only)
  if(pn){ const key=pn.kind+'|'+(pn.action?pn.action.action:''); if(h.dataset.ped!==key){ h.dataset.ped=key; h.classList.remove('fallback');
      h.innerHTML=(pn.title?'<b>'+esc(pn.title)+'</b> ':'')+'<span>'+esc(pn.text||'')+'</span>'+(pn.action?' <button class="link" id="btn-ped-action" data-no-shoot>'+esc(pn.action.label)+'</button>':'');
      h.title=(pn.title?pn.title+'. ':'')+(pn.text||''); const b=$('btn-ped-action'); if(b) b.addEventListener('click',e=>{ e.stopPropagation(); pedAction(pn.action); }); } return; }
  if(h.dataset.ped){ delete h.dataset.ped; h.textContent=''; }
  const eng=simSrc==='host'||simSrc.startsWith('realfx'); // 1.24.2: real game effects count as engine values (same as hook 7)
  const rn=realFx&&realFx.status().note; if(!eng&&rn===PREVIEW_HINT.fallback){ h.hidden=true; return; } // real-fx failed: its own 'Simplified preview' note says it, once
  const t=eng?PREVIEW_HINT.host:PREVIEW_HINT.fallback; if(h.textContent!==t){ h.textContent=t; h.title=t; } h.classList.toggle('fallback',!eng); }
const SIM_LABEL={host:'Live sim · engine values. In-game look can differ.',approx:'Live sim · approximate. In-game look can differ.'};
let simSrcAt=0, simSrc='';
function simLabel(){ const now=Date.now(); if(now-simSrcAt>400&&localPreview&&localPreview.kind==='sim'&&typeof localPreview.debug==='function'){ simSrcAt=now; try{ simSrc=String(localPreview.debug().rulesSource||''); }catch(e){} }
  return simSrc==='host'||simSrc.startsWith('realfx')?SIM_LABEL.host:SIM_LABEL.approx; } // real-fx hook 7
// ---------- 1.23.0 ped preview (preview-sim/ped/, INTEGRATE.md hooks 5 + 6) ----------
let pedApi=null, shooterCtl=null, realFx=null; // + real-fx (preview-sim/real-fx/INTEGRATE.md)
function pedWanted(){ return !!(window.MMPedPreview&&(S.caps.previewPed===true||S.caps.previewPistol===true)); }
function pedAction(a){ if(!a) return; if(a.action==='setup'&&window.MMSetup&&MMSetup.open) MMSetup.open(); } // 1.24.1: the old tools-setup action is deprecated and ignored
function createPed(st){ try{
    S.pedOn=st.previewPed?st.previewPed.on!==false:true; S.pistolOn=st.previewPistol?st.previewPistol.on!==false:true;
    const ped=window.MMPedPreview.create({stage:$('preview-stage'),bridge,caps:S.caps,getParams:engineView,figureOn:S.pedOn,effectFollowsHead:false,
      onHeadshot:()=>{ if(localPreview) localPreview.replay(); },onDirty:()=>{ if(localPreview&&localPreview.dirty) localPreview.dirty(); },onChange:()=>renderPed()});
    const cal=Object.assign({},(st.previewCalibration&&st.previewCalibration.shooter)||{}), pvs=st.preview||{}, sd=+(pvs.victimDistanceM!=null?pvs.victimDistanceM:pvs.shooterDistanceM); // 1.25.0: the user's Victim distance (host stores/returns preview.victimDistanceM; 1.24.1 preview.shooterDistanceM read as a migration) wins over the calibration default
    S.shooterDistDefault=typeof cal.distanceM==='number'&&cal.distanceM>0?cal.distanceM:cal.distanceM===null?null:(window.MMShooter&&MMShooter.DEFAULTS.distanceM||10); // null = GLB placement as sent (until the user moves the slider)
    S.shooterDist=sd>0?shdClamp(sd):S.shooterDistDefault==null?null:shdClamp(S.shooterDistDefault); if(S.shooterDist!=null) cal.distanceM=S.shooterDist;
    { const vc=(st.previewCalibration&&st.previewCalibration.victim)||{}, pm=Object.assign({},cal.presetsM||{},vc.presetsM||{}), ok=v=>typeof v==='number'&&v>0&&isFinite(v); // Near is 5 m. The slider still starts at the calibration distance (10 m) until it is moved.
      S.victimPresets={near:shdClamp(ok(pm.near)?pm.near:VD_PRESETS.near),mid:shdClamp(ok(pm.mid)?pm.mid:VD_PRESETS.mid),far:shdClamp(ok(pm.far)?pm.far:VD_PRESETS.far),vfar:SHD.max}; }
    shooterCtl=window.MMShooter?window.MMShooter.attach(ped,{bridge,caps:S.caps,calibration:cal,onDirty:()=>{ if(localPreview&&localPreview.dirty) localPreview.dirty(); renderPed(); }}):null;
    const mz0=ped.muzzlePx, dh0=ped.drawHooks; // optional shooter.glb: tracers from muzzleWorldM; previewPistol.on=false hides the first-person pistol
    ped.muzzlePx=function(){ const m=shooterCtl&&shooterCtl.muzzlePx(); if(m) return m; return S.pistolOn?mz0.apply(ped,arguments):null; };
    ped.drawHooks=function(){ const h=dh0.apply(ped,arguments); return {under(gl,tg){ h.under(gl,tg); if(shooterCtl) shooterCtl.draw(gl,tg); }, over(gl,tg){ if(S.pistolOn&&!(shooterCtl&&shooterCtl.active())) h.over(gl,tg); }}; };
    ped.ready.then(()=>{ renderPed(); renderLoop(); });
    return ped; }catch(e){ console.warn('[ModMaker] ped preview unavailable:',e&&e.message); return null; } }
// 1.24.1 tiled watermark: horizon of the drawn scene (W 904 x H 700, HORIZON 470, object-fit cover = SVG slice) as a % of the stage height -> --pv-horizon
const WM_SCENE={W:904,H:700,horizon:470};
function wmHorizon(){ const st=$('preview-stage'), wm=$('preview-watermark'); if(!st||!wm) return null; const r=st.getBoundingClientRect(); if(!(r.width>0&&r.height>0)) return null;
  const hz3=window.MMPreviewCamera?window.MMPreviewCamera.horizon:null; // 3D scene: the camera's own horizon (preview-scene.js)
  const a=r.width/r.height, h=a>=WM_SCENE.W/WM_SCENE.H?WM_SCENE.W/a:WM_SCENE.H, y=(WM_SCENE.H-h)/2, f=typeof hz3==='number'?Math.max(0.05,Math.min(0.95,hz3)):Math.max(0.2,Math.min(0.95,(WM_SCENE.horizon-y)/h));
  wm.style.setProperty('--pv-horizon',(f*100).toFixed(2)+'%'); return f; }
window.addEventListener('resize',()=>wmHorizon()); document.addEventListener('mm-pv-horizon',()=>wmHorizon()); if(window.ResizeObserver) try{ new ResizeObserver(()=>wmHorizon()).observe(document.getElementById('preview-stage')); }catch(e){}
// 1.24.1 Shooter distance slider -> 1.25.0 VICTIM DISTANCE (6:51 PM PT): moves only the victim; the shooter and the camera stay fixed over his shoulder.
// 5-60 m, step 0.5, live while dragging (MMShooter.setDistance), saved on release: setPreview('victim.distanceM', n) -> getAppState().preview.victimDistanceM
// (the 1.24.1 preview.shooterDistanceM is still read as a migration). Near / Mid / Far are quick presets on it while the shooter is on (5 / 25 / 50 m).
// The same slider, with the same lens (m2v = f / distance), sets the camera metres when the shooter rig is off.
const SHD={min:5,max:60,step:0.5}, VD_PRESETS={near:5,mid:25,far:50,vfar:60}; // vfar: the 3D scene's Very far button; with the shooter rig it is the far end of the Victim distance
function shdClamp(v){ v=Math.round((+v)/SHD.step)*SHD.step; return Math.min(SHD.max,Math.max(SHD.min,isFinite(v)?v:10)); }
const shdText=v=>(Math.round(v*10)/10).toFixed(1).replace(/\.0$/,'')+' m';
function vdPreset(v){ const P=S.victimPresets||VD_PRESETS; return ['near','mid','far','vfar'].find(k=>Math.abs(P[k]-v)<1e-6)||null; }
/* Blood FX 3D scene (preview-camera3d.js, Jay approved the mockup Dec 13 2026): "Sunset 3D" is the default scene, "Classic" is the old drawn
   street. Sky looks Sunset / Day / Dusk / Night. With the 3D scene and no shooter rig, Near / Mid / Far / Very far are 3.5 / 5.5 / 9 / 14 m and the
   slider dollies the camera 2.5-20 m. Saved by the host: setPreview('preview-scene' | 'preview-sky' | 'preview-distance') -> getAppState().preview. */
const B3=()=>window.MMBfx3d||null;
const pv3dCan=()=>!!B3()&&!(S.caps&&S.caps.previewScene3d===false); // false = the host draws the frames itself (its own Classic picture): no pickers
const pv3d=()=>S.pvScene!=='classic'&&pv3dCan();
const cam3Clamp=v=>{ const M=B3(); v=Math.round((+v)*10)/10; return Math.min(M.MAX_M,Math.max(M.MIN_M,isFinite(v)?v:M.PRESETS.mid)); };
const pvSave=(n,v)=>{ if(bridge&&bridge.setPreview) Promise.resolve(bridge.setPreview(n,v)).catch(()=>{}); };
/* 1.7.4 Day | Sunset | Night (Jay: the 3D scene starts on Sunset, and after Day or Night there was no way back). Root cause: the top picker
   was the 2-state sim light (S.pvLight day / night) while the 3D scene has a sky of its own (S.pvSky, default sunset). On the 3D scene the
   picker now shows and picks the SKY: Day / Sunset / Night (Dusk, from Preview options, shows as Sunset); the sim light follows the sky
   (sunset and day light as Day, night as Night). Classic has no sunset: Day / Night as before. The sky is what the host saves (previewSky). */
const SKY_LIGHT={day:'day',sunset:'day',night:'night'};
/* The tracer preview (body[data-trview="1"], tracers-ui.js) draws over a scene theme (scene-themes.js): '3d', 'classic' or 'image'. '' = not the
   tracer preview. A picture theme has its own fixed light, so there no button is on, and a click shows the tracer on the 3D scene with that sky
   (the only scene with a Day, a Sunset and a Night). On Classic, Sunset does the same (Classic has Day / Night only). */
const trKind=()=>document.body.dataset.trview==='1'&&window.MMSceneThemes&&MMSceneThemes.kind?MMSceneThemes.kind():'';
function lightPick(){ const k=trKind(); if(k==='image') return ''; if(k==='classic') return S.pvLight==='night'?'night':'day';
  return pv3d()?(S.pvSky==='dusk'?'sunset':(SKY_LIGHT[S.pvSky]?S.pvSky:'sunset')):(S.pvLight==='night'?'night':'day'); }
function renderLight(){ const k=trKind(), sb=document.querySelector('#preview-light [data-value="sunset"]'); if(sb) sb.hidden=!pv3d();
  document.querySelectorAll('#preview-light button').forEach(b=>{ b.title=k==='image'||(k==='classic'&&b.dataset.value==='sunset')?'Show the tracer on the Sunset 3D scene, '+b.textContent.trim().toLowerCase()+' sky':''; });
  if(segs['preview-light']) segs['preview-light'].set(lightPick()); }
function pickLight(v){ const k=trKind(); if(pv3d()&&(k==='image'||(k==='classic'&&v==='sunset'))) MMSceneThemes.set('sunset3d'); setPvLight(v); }
function setPvScene(v,save){ S.pvScene=v==='classic'?'classic':'3d'; if(segs['preview-scene']) segs['preview-scene'].set(S.pvScene);
  document.body.classList.toggle('pv-3d',pv3d()); { const sc=$('preview-scene'), sky=$('preview-sky'); if(sc) sc.hidden=!pv3dCan(); if(sky) sky.hidden=!pv3d(); ['preview-cam-height','preview-fov'].forEach(id=>{ const e=$(id); if(e) e.hidden=!pv3d(); }); }
  if(localPreview&&localPreview.set) localPreview.set('preview-scene',S.pvScene); if(save) pvSave('preview-scene',S.pvScene); renderShooterDist(); wmHorizon(); renderLight(); }
function setPvSky(v,save,fromLight){ const M=B3(); S.pvSky=M?M.skyOf(v):'sunset'; if(segs['preview-sky']) segs['preview-sky'].set(S.pvSky);
  if(localPreview&&localPreview.set) localPreview.set('preview-sky',S.pvSky); if(save) pvSave('preview-sky',S.pvSky);
  const l=SKY_LIGHT[S.pvSky]; if(!fromLight&&l&&pv3d()&&l!==S.pvLight) setPvLight(l,true); // the sim light follows a Day, Sunset or Night sky (also the saved one at start: the host does not save the light)
  renderLight(); }
// Camera height 0.6 / 1.1 / 1.7 m and vertical FOV 40 / 42 / 50 (the mockup's "Sky & camera" panel). Saved by the host: setPreview('preview-cam-height' | 'preview-fov').
function setPvCam(name,v,save){ const M=B3(), h=name==='preview-cam-height', val=M?(h?M.camHOf(v):M.fovOf(v)):(h?1.1:42); if(h) S.pvCamH=val; else S.pvFov=val;
  if(segs[name]) segs[name].set(String(val)); if(localPreview&&localPreview.set) localPreview.set(name,val); if(save) pvSave(name,val); }
function setPvLight(v,fromSky){ const sky=v==='sunset'||v==='day'||v==='night'?v:'day'; S.pvLight=SKY_LIGHT[sky]; prevSend('preview-light',S.pvLight); if(localPreview) pvSave('preview-light',S.pvLight);
  if(!fromSky&&pv3d()) setPvSky(sky,true,true);                                            // 3D scene: Day / Sunset / Night pick that sky
  renderLight(); }
function renderShooterDist(){ const w=$('preview-shooter-dist'); if(!w) return; const on=!!(shooterCtl&&shooterCtl.active()); w.hidden=false; S.victimMode=on;
  const cam3=!on&&pv3d(), M3=B3(); // 3D scene without the rig: the slider is the camera dolly (2.5-20 m)
  if(segs['preview-distance']){ if(on){ const v=S.shooterDist!=null?S.shooterDist:10; segs['preview-distance'].set(vdPreset(v)||''); }
    else if(cam3) segs['preview-distance'].set(typeof S.pvDistance==='number'?M3.presetOf(S.pvDistance)||'':(S.pvDistance||'mid'));
    else segs['preview-distance'].set(typeof S.pvDistance==='number'?vdPreset(S.pvDistance)||'':(S.pvDistance||'mid')); }
  { const sg=$('preview-distance'); if(sg) sg.setAttribute('aria-label',on?'Ped distance presets':'Viewing distance'); }
  renderVictimTag(true);
  const i=$('preview-shooter-dist-input'); if(!i) return;
  { const r=cam3?[M3.MIN_M,M3.MAX_M,0.1]:[SHD.min,SHD.max,SHD.step]; if(+i.min!==r[0]||+i.max!==r[1]){ i.max=r[1]; i.min=r[0]; i.step=r[2]; }
    const lab=w.querySelector('label'), txt=cam3?'Camera distance':'Ped distance'; if(lab&&lab.textContent!==txt) lab.textContent=txt; }
  const v=on?(S.shooterDist!=null?S.shooterDist:shdClamp((shooterCtl.info&&shooterCtl.info()||{}).distanceM||10)):cam3?(M3.metres(S.pvDistance)||M3.PRESETS.mid):(typeof S.pedMetres==='number'?S.pedMetres:10);
  if(document.activeElement!==i||+i.value!==v) i.value=v; $('preview-shooter-dist-value').textContent=shdText(v); i.setAttribute('aria-valuetext',shdText(v)); }
function setPedDist(v,save){
  if(shooterCtl&&shooterCtl.active()) return setShooterDist(shdClamp(v),save);
  const m=pv3d()?cam3Clamp(v):shdClamp(v);
  S.pedMetres=m; S.pvDistance=m; renderShooterDist();
  if(localPreview&&localPreview.set){ localPreview.set('preview-distance', m); if(save) pvSave('preview-distance', m); } // saved on release (host: previewDistance)
  else if(save) bridge.setPreview('preview-distance', pv3d()?m:(m<=15?'near':m<=45?'mid':'far')).catch(showError);
  return m; }
function setShooterDist(v,save){ S.shooterDist=shdClamp(v); if(shooterCtl&&shooterCtl.setDistance) shooterCtl.setDistance(S.shooterDist); renderShooterDist(); if(save) bridge.setPreview('victim.distanceM',S.shooterDist).catch(showError); return S.shooterDist; }
function renderPed(){ renderShooterDist(); const seg=$('preview-figure'), hint=$('ped-hint'); if(!seg) return; const st=pedApi?pedApi.status():null, show=!!(st&&!st.loading&&st.figure!=='none');
  seg.hidden=!show; if(show){ const on=st.figure!=='off'; seg.querySelectorAll('button').forEach(b=>{ const m=(b.dataset.value==='on')===on; b.classList.toggle('on',m); b.setAttribute('aria-checked',m); }); }
  if(hint) hint.hidden=!pedApi; renderPreviewHint(); }
function setFigure(on){ if(!pedApi) return; S.pedOn=!!on; pedApi.setFigure(S.pedOn); bridge.setPreview('previewPed.on',S.pedOn).catch(showError); renderPed(); renderLoop(); } // not via prevSend: the sim's set() rejects unknown names
function setPistolOn(on){ S.pistolOn=!!on; bridge.setPreview('previewPistol.on',S.pistolOn).catch(showError); if(localPreview&&localPreview.dirty) localPreview.dirty(); }
const prevSend=(n,v)=>localPreview?Promise.resolve(localPreview.set(n,v)):bridge.setPreview(n,v).catch(showError);
const pvMode=()=>(window.MMRealFx&&MMRealFx.current&&MMRealFx.current()&&MMRealFx.current().status().state==='real')?'real':'sim';
const replay=()=>{ track('preview.used',{how:'replay',mode:pvMode()}); return localPreview?Promise.resolve(localPreview.replay()):bridge.previewReplay(); };
function initPreview(){
  $('btn-play').addEventListener('click',()=>{ stopLoopWait(); S.playing=!S.playing; renderTransport(); prevSend('preview-playing',S.playing); });
  $('btn-replay').addEventListener('click',()=>{ stopLoopWait(); S.playing=true; renderTransport(); replay().catch(showError); });
  $('btn-loop').addEventListener('click',()=>{ S.loop=!S.loop; const again=S.loop&&S.loopEnded; if(again){ stopLoopWait(); S.playing=true; } renderTransport(); prevSend('preview-loop',S.loop); if(again) replay().catch(showError); });
  $('btn-gap-minus').addEventListener('click',()=>{ S.gap=clamp(+(S.gap-0.5).toFixed(1),0,6); renderTransport(); gapSend(); });
  $('btn-gap-plus').addEventListener('click',()=>{ S.gap=clamp(+(S.gap+0.5).toFixed(1),0,6); renderTransport(); gapSend(); });
  $('preview-gap-label').addEventListener('click',()=>{ S.gap=0; renderTransport(); gapSend(); }); // shortcut: no gap. Longer waits use + only.
  $('preview-looplen').addEventListener('click',e=>{ const b=e.target.closest('button[data-value]'); if(!b||b.dataset.value==='custom') return; stopLoopWait(); setLoopLen(b.dataset.value==='full'?null:+b.dataset.value); });
  { const le=$('preview-loop-end'), tl0=$('preview-timeline');
    le.addEventListener('pointerdown',e=>{ e.preventDefault(); e.stopPropagation(); le.setPointerCapture(e.pointerId); stopLoopWait();
      const at=x=>{ const r=tl0.querySelector('.bar').getBoundingClientRect(); return clamp((x-r.left)/r.width,0,1)*S.duration; };
      const mv=ev=>setLoopLen(at(ev.clientX),{save:false}); mv(e);
      const up=ev=>{ mv(ev); setLoopLen(S.loopLen); le.removeEventListener('pointermove',mv); le.removeEventListener('pointerup',up); };
      le.addEventListener('pointermove',mv); le.addEventListener('pointerup',up); });
    le.addEventListener('keydown',e=>{ if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight') return; e.preventDefault(); e.stopPropagation(); stopLoopWait(); setLoopLen(+Math.min(S.duration,loopEnd()+(e.key==='ArrowRight'?LOOP.step:-LOOP.step)).toFixed(1)); }); }
  try{ const sv=sessionStorage.getItem(LOOP.key); if(sv) setLoopLen(sv==='full'?null:+sv,{save:false}); else renderLoop(); }catch(e){ renderLoop(); }
  buildSeg($('preview-speed'),v=>{ segs['preview-speed'].set(v); S.pvSpeed=+v; prevSend('preview-speed',+v); });
  buildSeg($('preview-distance'),v=>{ if(S.victimMode&&shooterCtl&&shooterCtl.active()){ setShooterDist((S.victimPresets||VD_PRESETS)[v],true); return; } // 1.25.0: with the shooter, Near / Mid / Far set the Victim distance
    S.pvDistance=v; segs['preview-distance'].set(v); prevSend('preview-distance',v); if(localPreview) pvSave('preview-distance',v); renderShooterDist(); });
  if($('preview-light')) buildSeg($('preview-light'),v=>pickLight(v));
  if($('preview-scene')) buildSeg($('preview-scene'),v=>setPvScene(v,true));
  if($('preview-sky')) buildSeg($('preview-sky'),v=>setPvSky(v,true));
  ['preview-cam-height','preview-fov'].forEach(id=>{ if($(id)) buildSeg($(id),v=>setPvCam(id,v,true)); });
  { const i=$('preview-shooter-dist-input'); if(i){ i.addEventListener('input',()=>setPedDist(i.value,false)); i.addEventListener('change',()=>setPedDist(i.value,true)); } }
  if($('preview-figure')) buildSeg($('preview-figure'),v=>setFigure(v==='on')); // 1.23.0 Figure On/Off
  const tl=$('preview-timeline'), send=throttle(t=>prevSend('preview-time',t),40);
  const tAt=x=>{ const r=tl.querySelector('.bar').getBoundingClientRect(); return clamp((x-r.left)/r.width,0,1)*S.duration; };
  tl.addEventListener('pointerdown',e=>{ e.preventDefault(); stopLoopWait(); track('preview.used',{how:'scrub',mode:pvMode()}); tl.setPointerCapture(e.pointerId); S.playing=false; S.scrubbing=true; renderTransport(); prevSend('preview-playing',false);
    const mv=ev=>{ S.t=tAt(ev.clientX); setKnob(S.t); send(S.t); }; mv(e);
    const up=ev=>{ mv(ev); send.flush(); S.scrubbing=false; tl.removeEventListener('pointermove',mv); tl.removeEventListener('pointerup',up); };
    tl.addEventListener('pointermove',mv); tl.addEventListener('pointerup',up); });
  tl.addEventListener('keydown',e=>{ if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight') return; e.preventDefault(); S.playing=false; renderTransport(); prevSend('preview-playing',false);
    S.t=clamp(S.t+(e.key==='ArrowRight'?.05:-.05),0,S.duration); setKnob(S.t); prevSend('preview-time',S.t); });
}
// 1.25.0 Victim distance: at Mid / Far the victim is small (the camera stays put), so a quiet tag marks him with his distance once he is under 40 px tall.
let vdTagAt=0;
function renderVictimTag(force){ const now=performance.now(); if(!force&&now-vdTagAt<200) return; vdTagAt=now; let t=$('pv-victim-tag'); const st=$('preview-stage');
  const on=!!(S.victimMode&&shooterCtl&&shooterCtl.active()&&pedApi); if(!on){ if(t) t.hidden=true; return; }
  let d=null; try{ d=pedApi.debug(); }catch(e){} const r=d&&d.pedRect, fr=d&&d.frame; if(!r||!fr||!st){ if(t) t.hidden=true; return; }
  const b=st.getBoundingClientRect(), k=b.width/fr.cw, hPx=(r[3]-r[1])*k;
  if(!t){ t=document.createElement('div'); t.id='pv-victim-tag'; t.className='pv-victim-tag'; t.setAttribute('aria-hidden','true'); t.dataset.noShoot=''; st.appendChild(t); }
  if(hPx>=40){ t.hidden=true; return; }
  t.hidden=false; t.textContent='Victim · '+shdText(S.shooterDist!=null?S.shooterDist:10); t.style.left=((r[0]+r[2])/2*k).toFixed(1)+'px'; t.style.top=(r[1]*k).toFixed(1)+'px'; }
// 1.8.8: the preview stops a long motion after a few seconds; this line on the timeline says how long the game keeps it (the export's own time).
function renderLongNote(meta){ const n=$('preview-long-note'); if(!n) return; const s=+meta.gameEnd, on=isFinite(s)&&s>meta.duration, t=on?`Keeps ${meta.falls?'falling':'going'} for ${+s.toFixed(1)} s in game`:'';
  if(n.textContent!==t) n.textContent=t; if(n.hidden===on) n.hidden=!on; }
function onPreviewFrame(dataUrl,meta){ slFrameSeen(); renderVictimTag();
  if(dataUrl) $('preview-frame').src=dataUrl;
  if(meta){
    if(typeof meta.duration==='number'&&meta.duration!==S.duration){ S.duration=meta.duration; $('preview-duration').textContent=meta.duration.toFixed(1)+' s'; $('preview-timeline').setAttribute('aria-valuemax',meta.duration); S.loopLen=clampLoop(S.loopWant); renderLoop(); }
    renderLongNote(meta);
    if(typeof meta.t==='number'&&!S.scrubbing){ S.t=meta.t; setKnob(meta.t); }
    if(typeof meta.hit==='number') $('preview-hit').textContent=`Hit ${meta.hit} · ${S.loop?'looping':'once'}`;
    if(meta.label && S.modType!=='tracers' && S.modType!=='killfx') $('preview-label').textContent=/^Live sim/.test(meta.label)?simLabel():meta.label; renderPreviewHint();
    if(typeof meta.playing==='boolean'&&meta.playing!==S.playing&&!S.scrubbing&&!S.loopWait){ S.playing=meta.playing; renderTransport(); }
    loopTick(meta);
  }
}

/* ---------------------------------------------------------------- header: pack name, presets, save, auto settings, help, window */
function placeBelow(pop,anchor,alignRight){
  pop.hidden=false; const r=anchor.getBoundingClientRect();
  pop.style.top=(r.bottom+8)+'px';
  pop.style.left=(alignRight?Math.max(8,r.right-pop.offsetWidth):r.left)+'px';
}
function closeMenus(except){ ['pop-presets','pop-save','pop-pack','pop-recent'].forEach(id=>{ const el=$(id); if(el&&id!==except) el.hidden=true; }); }
// 1.21: Pulse greys out with logo motions that write the same glow keys (punch, expand, glow-flicker); one calm line says why
function renderPulse(){ const el=$('timing-pulse'); if(!el) return; const C=S.caps||{}, PC=(GAPS.pulseConflict||{}), m=S.params['sign-motion'], clash=(PC.motions||[]).includes(m);
  const capOk=!el.dataset.needs||!!C[el.dataset.needs], dis=!capOk||clash; el.disabled=dis; el.setAttribute('aria-disabled',dis);
  $('timing-pulse-row').classList.toggle('gap-off',dis);
  const it=(window.LOGO_MOTIONS&&window.LOGO_MOTIONS.items||[]).find(i=>i.id===m);
  lineMsg('timing-pulse-why',capOk&&clash?`Glow pulse is off with ${it?it.label:m}. That motion already drives the logo glow.`:''); }
function layerReady(l){ // 1.21: a preset layer is only promised when it is ready AND at least one of its params has an engine flag
  if(!l||!l.ready) return false; const ps=l.params||[]; return !ps.length||ps.some(k=>!GAPS.isGap(k,S.caps||{})); }
async function openPresets(){ if(window.MM_FEATURES&&!window.MM_FEATURES.presets) return; // 1.26.0 presets:false (features.js): the list stays hidden; code kept
  closeMenus('pop-presets'); const pop=$('pop-presets');
  if(!pop.hidden){ pop.hidden=true; return; }
  pop.innerHTML='<div class="mh">Presets</div><div class="note" style="padding:6px 10px">Loading…</div>'; placeBelow(pop,$('btn-presets'),true);
  try{ const list=await bridge.listPresets()||[];
    let feat=list.filter(p=>p.featured), rest=list.filter(p=>!p.featured), url=/^https:\/\//.test(S.discordClipUrl||'')?S.discordClipUrl:'';
    const card=p=>`<div class="pcard"><button class="mi pc-main" role="menuitem" id="preset-card-${esc(p.id)}" data-id="${esc(p.id)}">${p.thumb?`<img class="pc-th" src="${esc(p.thumb)}" alt="">`:`<span class="pc-th" style="background:linear-gradient(135deg,${(p.swatch||['#333','#555']).map(esc).join(',')})"></span>`}<span class="pc-t"><b>${esc(p.name)}</b><small>${esc(p.blurb||'')}</small><span class="pc-sw">${(p.swatch||[]).map(c=>`<i style="background:${esc(c)}"></i>`).join('')}</span></span></button>${url?`<button class="link pc-watch" id="btn-preset-watch-${esc(p.id)}" data-url="${esc(url)}">Watch on Discord</button>`:''}</div>`;
    const themed=rest.filter(p=>p.themed); rest=rest.filter(p=>!p.themed); /* 1.25.0: themed built-ins get their own section right after the effect rows */
    const tcard=p=>`<button class="mi tc" role="menuitem" id="preset-${esc(p.id)}" data-id="${esc(p.id)}" title="${esc(p.story||'')}">${p.thumb?`<img class="pr-th" src="${esc(p.thumb)}" alt="">`:`<span class="pr-th" style="background:linear-gradient(135deg,${(p.swatch||['#333','#555']).map(esc).join(',')})"></span>`}<span class="pr-t"><b>${esc(p.name)}${p.concept?`<i class="pr-c">${esc(p.concept)}</i>`:''}</b><small>${esc(p.blurb||'')}</small></span><span class="tc-tag">Built-in</span></button>`;
    const nEff=rest.findIndex(p=>!p.thumb), cut=nEff<0?rest.length:nEff, themedHtml=themed.length?'<div class="mh" id="presets-themed-h">Themed</div>'+themed.map(tcard).join(''):'';
    pop.innerHTML=(feat.length?'<div class="mh">Suggested</div>'+feat.map(card).join(''):'')+'<div class="mh">Presets</div>'+(rest.map(p=>p.thumb?`<button class="mi pr" role="menuitem" id="preset-${esc(p.id)}" data-id="${esc(p.id)}" title="${esc(p.story||'')}"><img class="pr-th" src="${esc(p.thumb)}" alt=""><span class="pr-t"><b>${esc(p.name)}${p.concept?`<i class="pr-c">${esc(p.concept)}</i>`:''}</b><small>${esc(p.blurb||'')}</small></span>${(()=>{ const q=(p.layers||[]).filter(l=>!layerReady(l)); return q.length?`<span class="pr-soon" data-tip="Coming soon (needs engine): ${esc(q.map(l=>l.name).join(', '))}">+${q.length} soon</span>`:''; })()}</button>`
      :`<button class="mi" role="menuitem" data-id="${esc(p.id)}">${ic(p.builtIn?'sparks':'save',15)}${esc(p.name)}<small>${esc(p.note||'')}</small></button>`).map((h,i)=>i===cut?themedHtml+h:h).join('')+(cut>=rest.length?themedHtml:'')||'<div class="note" style="padding:6px 10px">No presets yet</div>');
    if(!S.presetSel){ const d=list.find(p=>p.default); if(d) S.presetSel=d.id; } // 1.25.0: the current look is highlighted (default StreamProofed until one is picked)
    pop.insertAdjacentHTML('afterbegin','<div class="pp-bar" id="presets-bar"><b>Presets</b><small>Click one to try it. The list stays open.</small><button class="pp-x" id="presets-close" aria-label="Close presets" title="Close (Esc)">'+ic('x',16)+'</button></div>');
    placeBelow(pop,$('btn-presets'),true); markPreset(true);
    const cur=pop.querySelector('.mi.sel')||pop.querySelector('.mi'); if(cur) cur.focus({preventScroll:true});
  }catch(e){ pop.hidden=true; showError(e); }
}
function markPreset(scroll){ const pop=$('pop-presets'); if(!pop) return; let hit=null; // 1.25.0 (6:48 PM PT): selected preset stays highlighted + scrolled into view
  pop.querySelectorAll('[data-id]').forEach(b=>{ const on=b.dataset.id===S.presetSel; b.classList.toggle('sel',on); if(on){ b.setAttribute('aria-current','true'); if(!hit||b.classList.contains('pr')||b.classList.contains('tc')) hit=b; } else b.removeAttribute('aria-current'); });
  if(scroll&&hit&&!pop.hidden){ const bar=$('presets-bar'), top=hit.offsetTop-(bar?bar.offsetHeight:0)-6, bot=hit.offsetTop+hit.offsetHeight+6; if(top<pop.scrollTop) pop.scrollTop=top; else if(bot>pop.scrollTop+pop.clientHeight) pop.scrollTop=bot-pop.clientHeight; } }
async function loadPreset(id,opt){ // 1.25.0: opt.keepOpen = picked from the presets list: apply it, keep the list open (close = its X / the Presets button / Esc / click outside)
  if(!(opt&&opt.keepOpen)) $('pop-presets').hidden=true; S.presetSel=id; markPreset(true); if(window.MM&&MM.beforeReplace&&(await MM.beforeReplace())===false) return; const before=snapshot(); // 1.21.3: unsaved edits go to Recent designs first (recent-ui.js)
  try{ const p=await bridge.loadPreset(id); if(p&&p.error){ showError(p.error); return; } if(p&&p.params){ applyParams(p.params,true,true); } pushHistory({kind:'all',prev:before,opened:p&&p.undoId}); HOOK('designLoaded',{presetId:id,name:(p&&p.name)||id});
    if(p&&p.warning) toast(p.warning,'err',4200); else if(p&&p.note) toast(p.note,'',4200); /* 1.2.5 test1e: hidden effect -> None */ else toast(`Loaded “${(p&&p.name)||id}”`,'ok'); }
  catch(e){ showError(e); }
}
function initHeader(){
  $('btn-undo').addEventListener('click',undoPress);
  $('btn-presets').addEventListener('click',openPresets);
  $('pop-presets').addEventListener('click',e=>{ const w=e.target.closest('[data-url]'); if(w){ e.stopPropagation(); bridge.openExternal(w.dataset.url).catch(showError); return; }
    if(e.target.closest('#presets-close')){ $('pop-presets').hidden=true; $('btn-presets').focus(); return; }
    const b=e.target.closest('[data-id]'); if(b) loadPreset(b.dataset.id,{keepOpen:true}); });
  $('pop-presets').addEventListener('keydown',e=>{ const items=[...$('pop-presets').querySelectorAll('.mi')]; const i=items.indexOf(document.activeElement);
    if(e.key==='ArrowDown'){ e.preventDefault(); (items[i+1]||items[0]).focus(); } if(e.key==='ArrowUp'){ e.preventDefault(); (items[i-1]||items[items.length-1]).focus(); } });
  $('btn-save').addEventListener('click',()=>{ closeMenus('pop-save'); const pop=$('pop-save'); if(!pop.hidden){pop.hidden=true;return;} $('save-name').value=packName(); placeBelow(pop,$('btn-save'),true); $('save-name').select(); });
  const save=async()=>{ const n=$('save-name').value.trim(); if(!n){ $('save-name').classList.add('invalid'); return; }
    try{ await bridge.savePreset(n); $('pop-save').hidden=true; toast(`Saved preset “${n}”`,'ok'); HOOK('presetSaved',n); }catch(e){ showError(e); } };
  $('btn-save-confirm').addEventListener('click',save); $('save-name').addEventListener('keydown',e=>{ $('save-name').classList.remove('invalid'); if(e.key==='Enter') save(); });
  $('pack-name').addEventListener('click',()=>{ closeMenus('pop-pack'); const pop=$('pop-pack'); if(!pop.hidden){pop.hidden=true;return;} $('pack-name-input').value=packName(); placeBelow(pop,$('pack-name'),false); $('pack-name-input').select(); });
  const okName=()=>{ const v=$('pack-name-input').value.trim().toUpperCase();
    if(!/^[A-Z0-9_-]{1,24}$/.test(v)){ $('pack-name-input').classList.add('invalid'); $('pack-name-note').className='note err'; $('pack-name-note').textContent='Use 1–24 letters, numbers, _ or -'; return; }
    $('pack-name-input').classList.remove('invalid'); $('pack-name-note').className='note'; $('pack-name-note').textContent='Letters, numbers, _ and -. Used for the file names.';
    S.isExample=false; setParam('pack-name',v,{final:true}); $('pop-pack').hidden=true; };
  $('btn-pack-name-ok').addEventListener('click',okName); $('pack-name-input').addEventListener('keydown',e=>{ if(e.key==='Enter') okName(); });
  $('btn-help').addEventListener('click',()=>{ if(HOOK('help')===true) return; bridge.openHelp().catch(showError); }); // about-ui.js turns Help into a small menu (Open help / About)
  $('btn-win-min').addEventListener('click',()=>bridge.windowMinimize().catch(()=>{}));
  $('btn-win-max').addEventListener('click',()=>bridge.windowToggleMaximize().catch(()=>{}));
  $('btn-win-close').addEventListener('click',()=>bridge.windowClose().then(r=>{ if(r&&r.ok===false) toast(r.error||'Wait for the install to finish.','err',3600); }).catch(()=>{}));
  $('titlebar-drag').addEventListener('pointerdown',e=>{ if(e.button===0) bridge.windowStartMove().catch(()=>{}); });
  $('titlebar-drag').addEventListener('dblclick',()=>bridge.windowToggleMaximize().catch(()=>{}));
  const rsz=$('win-resize');
  if(rsz) rsz.addEventListener('pointerdown',e=>{
    const hit=e.target.closest('[data-edge]');
    if(!hit||e.button!==0) return;
    e.preventDefault(); e.stopPropagation();
    const fn=bridge.windowStartResize;
    if(typeof fn==='function') fn(hit.getAttribute('data-edge')||'').catch(()=>{});
  });
  const det=$('btn-export-details'), more=$('export-details');
  if(det&&more){
    det.addEventListener('click',()=>{
      const open=more.hidden;
      more.hidden=!open;
      det.setAttribute('aria-expanded',open?'true':'false');
    });
  }
}

/* ---------------------------------------------------------------- mod-type tabs (only Blood FX is built) */
function renderModTabs(){
  const feat=window.MM_FEATURES||{};
  document.querySelectorAll('#modtype-tabs [data-mod]').forEach(b=>{ const id=b.dataset.mod, on=id===S.modType;
    b.classList.toggle('on',on); b.setAttribute('aria-selected',on?'true':'false');
    b.disabled=false; b.setAttribute('aria-disabled','false');
    const soon=b.querySelector('.soon');
    const skyBeta=id==='sky'&&document.documentElement.classList.contains('sky-beta');
    if(soon) soon.hidden=(id==='sky'&&(!!feat.sky||skyBeta))||(id==='killfx'&&!!feat.killfx);
    const beta=b.querySelector('.beta');
    if(beta&&id==='sky') beta.hidden=!skyBeta;
  });
}

/* ---------------------------------------------------------------- capabilities (needsEngine gating) */
function applyCaps(){
  const C=S.caps||{};
  document.querySelectorAll('[data-needs]').forEach(el=>{
    const ok=!!C[el.dataset.needs], gap=el.dataset.gap!=null, tip=gap?'Coming soon · needs an engine flag':'Coming soon';
    if(el.classList.contains('sl')){ sliders[el.id].disable(!ok,tip); }
    else { el.disabled=!ok; el.setAttribute('aria-disabled',!ok); if(!ok) el.dataset.tip=tip; else if(/^Coming soon/.test(el.dataset.tip||'')) delete el.dataset.tip; }
    if(gap){ const host=el.classList.contains('sl')?el.querySelector('.lab span'):el.tagName==='BUTTON'&&el.closest('.seg')?el:(el.closest('.row2')||el).querySelector('span');
      let pill=host&&host.querySelector('.soon-pill'); if(!ok&&host&&!pill){ pill=document.createElement('em'); pill.className='soon-pill'; pill.textContent='Soon'; host.appendChild(pill); }
      if(pill) pill.hidden=ok; el.classList.toggle('gap-off',!ok); const row=el.closest('.row2'); if(row&&!el.classList.contains('sl')&&!el.closest('.seg')) row.classList.toggle('gap-off',!ok); }
  });
  document.querySelectorAll('[data-hide-unless]').forEach(el=>{ el.hidden=!C[el.dataset.hideUnless]; }); // 1.21 launch: no engine flag -> hidden entirely (timing-rise, spark-spread, Smoke substitutions)
  const spread=$('spark-spread'); if(spread) spread.hidden=true; // no engine flag and the preview does not follow it: keep it hidden even if a cap turns on
  if(!C.smokeShapes&&SH.group==='smoke-subs') SH.group='smoke-presets';
  renderPulse();
  const gate=(id,cap)=>{ const el=$(id); if(!C[cap]){ el.disabled=true; el.dataset.tip='Coming soon'; } };
  if(!C.textSign){ const b=$('sign-mode').querySelector('[data-value="text"]'); b.disabled=true; b.dataset.tip='Coming soon'; }
  gate('btn-install','installToFiveM');
  const rh=$('colour-rainbow-hint'); if(rh) rh.textContent=C.fullRainbow?'every colour in one hit':'Coming soon · needs engine work';
  const rainbow=$('colour-rainbow-row'); if(rainbow) rainbow.hidden=!C.fullRainbow;
}

/* ---------------------------------------------------------------- feedback */
let toastT=null;
function toast(msg,kind,ms){
  const t=$('toast'); $('toast-text').textContent=msg; t.classList.toggle('err',kind==='err');
  $('toast-icon').innerHTML=kind==='err'?ic('x',13,2.6):kind==='ok'?ic('check',13,2.6):ic('info',13,2.4);
  t.classList.remove('hide'); t.hidden=false;
  const st=$('preview-stage').getBoundingClientRect();
  t.style.left=Math.max(12,st.left+st.width/2-t.offsetWidth/2)+'px'; t.style.bottom=(window.innerHeight-st.bottom+46)+'px';
  clearTimeout(toastT); toastT=setTimeout(()=>t.classList.add('hide'),ms||2600);
}
/* calm one-line messages (no popups, no warning styling): MSG = the copy, one place */
const FILE_LIMITS={maxBytes:8*1024*1024,maxPx:4096}; // same as contract.json fileLimits; the host enforces them too
const MSG={
  spriteType:'Use a PNG file for Particle PNGs.', logoType:'Use a PNG or JPG for the logo.',
  tooLarge:'That file is too big. Use one under 8 MB and 4096 px.', unreadable:"That file couldn't be read. Try saving it again as PNG.",
  column:"Blood FX didn't finish loading. Retry, or restart ModMaker Pro.",
  max:'Up to 3 pictures.', offline:"You're offline. Editing and preview still work; licence checks wait until you're back.",
  engine:m=>"The engine couldn't do that: "+String(m).replace(/^Error:\s*/,'').replace(/\.$/,'')+'.' };
function friendly(m){ m=String((m&&m.message)||m||'').replace(/^\s*(Error:\s*)?killfx:\s*error:\s*/i,'').trim(); /* hardened engine: one 'killfx: error: …' line */ if(/too (big|large)/i.test(m)) return MSG.tooLarge; if(/not a readable|couldn't be read|decode/i.test(m)) return MSG.unreadable; if(/^(Up to \d+ pictures|One picture per pack)/i.test(m)) return MSG.max; return m; }
function lineMsg(id,text){ const el=$(id); if(!el) return; const t=el.querySelector('span')||el; t.textContent=text||''; el.hidden=!text; copyBtn(el,id,text); if(id==='app-msg') columnNote(); }
// 1.7.1: a licence / activation / sign-in message can be selected and has a Copy button, so a support ticket gets the exact words.
const COPYABLE_MSG=/^(act-msg|act-signin-msg|ob-msg|tester-msg|lp-msg)$|-discord-msg$/;
function copyBtn(el,id,text){ if(!COPYABLE_MSG.test(String(id))) return; let b=el.querySelector(':scope>.mm-copy'); const wait=/…$|\.\.\.$/.test(String(text||'')); if(!text||wait){ if(b) b.remove(); return; }
  if(!b){ b=document.createElement('button'); b.type='button'; b.className='btn sm mm-copy'; b.textContent='Copy'; b.addEventListener('click',ev=>{ ev.preventDefault(); ev.stopPropagation(); const s=b._text||''; const done=()=>{ b.textContent='Copied'; setTimeout(()=>{ b.textContent='Copy'; },1500); };
    Promise.resolve().then(()=>bridge.copyText(s)).then(done,()=>{ try{ navigator.clipboard.writeText(s).then(done,()=>{}); }catch(_){} }); }); }
  b._text=String(text); el.appendChild(b); }
const UPDATE_REQUIRED='Update required. Install the latest ModMaker Pro to export.';
function isUpdateRequired(e){ const code=e&&(e.code||(e.data&&e.data.code)); return code==='update_required'; }
function showUpdateRequired(e){ const text=UPDATE_REQUIRED; lineMsg('app-msg', text);
  const note=$('export-note'); const body=$('export-note-text'); if(note&&body){ note.className='note err'; body.textContent=text; }
  if(window.MM191&&MM191.updateDialog(e,text)) return;   // 1.9.1: the same sentence with an Update button
  try{ toast(text,'err',5600); }catch(_){} }
function showError(e){ let m=(e&&(e.message||e.error))||(e==null?'':String(e)); m=String(m).trim(); console.warn('[ModMaker]',m);
  if(e&&typeof e==='object'&&(e.code||e.errorCode)) S.lastError={code:String(e.code||e.errorCode),errorCode:String(e.errorCode||'')}; // 1.7.5 Q8: Copy log / diagnostics names it
  try{ if(bridge&&bridge.log) bridge.log('error', m||'engine failure'); }catch(_){}
  if(!m||/unknown engine error/i.test(m)||m==='[object Object]'){ lineMsg('app-msg',"The engine didn't say what failed. Details are in the ModMaker log."); return; }
  if(/killfx:\s*error:|yptool:\s*error:/i.test(m)){ lineMsg('app-msg', plainEngineReason(m)); return; }
  lineMsg('app-msg',MSG.engine(friendly(m))); }
function setOnline(on){ S.online=on!==false; lineMsg('net-msg',S.online?'':MSG.offline); document.body.dataset.online=S.online?'1':'0'; }

/* ---------------------------------------------------------------- state switching (for QA and deep links) */
const ui={
  async setState(name){
    closeMenus(); closeWheel(false); closeDialog(); closeGallery(); HOOK('stateStart',name);
    if(name==='main'){ openOnly(['smoke','sparks']); }
    else if(name==='colours'){ openOnly(['colours']); await new Promise(r=>requestAnimationFrame(r)); openWheel('smoke'); }
    else if(name==='sign'){ openOnly(['sign']); if(S.sign&&!S.sign.bgRemoved) await runRemoveBg(); }
    else if(name==='shapes'){ openOnly(['shapes','smoke']); await new Promise(r=>requestAnimationFrame(r)); openGallery('sparks','spark-subs'); }
    else if(name==='addons'){ openOnly(['shapes']); await new Promise(r=>requestAnimationFrame(r)); const a=$('addon-packs'); if(!a.hidden){ const sc=$('panel-scroll'); sc.scrollTop+=a.getBoundingClientRect().bottom-sc.getBoundingClientRect().bottom+40; } }
    else if(name==='smoke-gradient'){ openOnly(['smoke']); if(!smokeIsGradient()) $('smoke-colour-mode').querySelector('[data-value="gradient"]').click(); await new Promise(r=>setTimeout(r,60)); $('smoke-colour').scrollIntoView({block:'center'}); }
    else if(name==='sign-sources'||name==='sign-simple'){ openOnly(['sign']); setSignMore(false); setSignSrc(null,false); }
    else if(name==='sign-more'){ openOnly(['sign']); setSignSrc(null,false); setSignMore(true); await new Promise(r=>requestAnimationFrame(r)); const sc=$('panel-scroll'); sc.scrollTop+=$('btn-sign-more').getBoundingClientRect().top-sc.getBoundingClientRect().top-120; }
    else if(name==='sign-type'){ openOnly(['sign']); setSignSrc('text'); }
    else if(name==='timing'){ openOnly(['sparks','timing']); await new Promise(r=>requestAnimationFrame(r)); const sc=$('panel-scroll'); sc.scrollTop+=$('sec-timing').getBoundingClientRect().top-sc.getBoundingClientRect().top-260; }
    else if(name==='logo-motion'){ openOnly(['sign']); setLogoMotionOpen(true); await new Promise(r=>requestAnimationFrame(r)); const sc=$('panel-scroll'); sc.scrollTop+=$('logo-motion').getBoundingClientRect().top-sc.getBoundingClientRect().top-90; }
    else if(name==='png'||name==='png-more'){ openOnly(['sprites']); XS.more=name==='png-more'; renderSprites(); }
    else if(HOOK('state',name)===true){ /* handled by an extension */ }
    else if(name==='export'){ openOnly(['smoke','sparks']); if(S.lastExport&&$('export-bar').classList.contains('done')) openExportDialog(S.lastExport); else await doExport(); }
    document.body.dataset.state=name;
  },
  get state(){ return JSON.parse(JSON.stringify({params:S.params,sign:S.sign&&{...S.sign,rawUrl:!!S.sign.rawUrl,cutoutUrl:!!S.sign.cutoutUrl},recent:S.recent,lastExport:S.lastExport,caps:S.caps})); },
  dropSprite:(name,dataUrl,slot)=>spriteFromData(name,dataUrl,slot), XS,
  toast, openWheel, closeWheel, openGallery, closeGallery, pickShape, setSignSrc, setSignMode, setSignMore, TS, SH, setParam:(id,v,opts)=>setParam(id,v,opts||{final:true}),
  setLoopLen:v=>setLoopLen(v), get loopLen(){ return S.loopLen; }, previewSeed:m=>localPreview?(m!=null?localPreview.set('preview-seed',m):localPreview.state()):null, // 1.25.0: 'random' (live default) | 'fixed' (QA/screens; also ?seed=fixed)
  get ped(){ return pedApi; }, get shooter(){ return shooterCtl; }, get realFx(){ return realFx; }, get simDebug(){ return localPreview&&localPreview.kind==='sim'&&localPreview.debug?localPreview.debug():null; }, doExport:()=>doExport(), splitOn:()=>splitOn(), setBloodFxOff:on=>setBloodFxOff(on), setShooterDist:(v,save)=>setShooterDist(v,save!==false), get shooterDist(){ return S.shooterDist; }, setFigure:on=>setFigure(on), setPistolOn:on=>setPistolOn(on), loopEnd:()=>loopEnd(), setGap:g=>{ S.gap=clamp(+g,0,6); renderTransport(); gapSend(); return S.gap; },
  setCaps(c){ Object.assign(S.caps,c||{}); applyCaps(); renderAllDerived(); if(localPreview) localPreview.dirty(); }, // QA: simulate a future engine with the gap flags on
  engineView, GAPS
};
window.ui=ui;
window.MM={ S,$,ic,slotView,pngSelected,glitterOnNow,injectIcons,askTracers,track,esc,toast,lineMsg,showError,showUpdateRequired,friendly,plainEngineReason,setParam,sendParam,pokeDerived(){ HOOK('derived'); },openWheel,closeWheel,buildSlider,buildSeg,buildToggle,sliders,segs,toggles,closeDialog,doExport,splitOn,setBloodFxOff,setExports,exportKind,barKind,bfxNextOn,goTracers,openExportDialog,setExportBusy,resetExportBar,renderModTabs,renderExportNote,openOnly,
  applyParams,putBack,ownStep,loadSignFile,snapshot,placeBelow,replay:()=>replay(),closeMenus,pushHistory,renderSign,loadPreset,showJob,finishJob,jobFromInstall,fire:(n,...a)=>HOOK(n,...a),
  get bridge(){ return bridge; }, get preview(){ return localPreview; }, hook(name,fn){ (HOOKS[name]=HOOKS[name]||[]).push(fn); }, HOOK, startupHold, columnReady, columnFailed, renderLight };

/* ---------------------------------------------------------------- boot */
function wireEvents(){
  bridge.onPreviewFrame=(u,m)=>{ if(!localPreview) onPreviewFrame(u,m); };
  bridge.onAppReady=bridge.appReady=()=>{ slHost=true; slDone(); };                     // test4 startup loader
  bridge.onAppLoadProgress=p=>{ if(SL) SL.progress(p); };
  if(SL) SL.onRetry=()=>Promise.resolve(bridge.retryStartup()).then(r=>{ if(!r||r.ok===false) location.reload(); }).catch(()=>location.reload());
  bridge.onExportDone=onExportDone;
  // test4c: a slot / Glitter change the host made (effect picked, PNG auto-off) repaints the stepper switches too
  bridge.onParams=p=>{ applyParams(p||{},true); if(window.MMStepper&&window.MMStepper.render) try{ window.MMStepper.render(); }catch(e){} };
  bridge.onSign=info=>{ const prev=S.sign, was=prev&&prev.bgRemoved; S.sign=info; renderSign(); if(localPreview) localPreview.dirty();
    if(window.MMSteps&&MMSteps.refresh) MMSteps.refresh().catch(()=>{}); // an upload turns the tag on host-side (RC3: no supplied tag)
    if(info&&info.bgRemoved&&!was) toast('Background removed · logo updated in the preview','ok');
    if(info&&info.restored) return;                  // Undo: as it was, no new upload
    if(!(info&&info.opened)&&maybeAutoCut(info,prev)) setOpen('sign',true);
    showNewSign(info,prev); };
  bridge.onStatus=msg=>{ if(S.exporting){ $('btn-export-text')&&($('btn-export-text').textContent=msg); } else toast(msg,'info'); };
  bridge.onProgress=p=>{ if(!p) return; const task=p.task||'export';
    if(task==='export'&&document.body&&document.body.classList.contains('bp-open')) return;
    if(task==='export'||task==='install'||task==='undo'){ $('export-progress').style.setProperty('--p',Math.round((p.pct||0))+'%'); if(p.stage&&$('btn-export-text')&&task==='export') $('btn-export-text').textContent=p.stage;
      XP.stage=p.message||p.stage||XP.stage; XP.pct=p.pct||XP.pct; XP.step=p.step&&p.steps?{n:p.step,of:p.steps}:XP.step;
      if(task==='export') renderExportProgress();
      const title=task==='install'?(p.stage==='done'?'Installed':'Installing'):task==='undo'?(p.stage==='done'?'Restored':'Restoring'):(p.stage==='Pack built'?'Pack built':'Building pack');
      const step=XP.step?`Step ${XP.step.n} of ${XP.step.of} · ${XP.stage}`:(XP.stage||'');
      if(p.stage==='failed') showJob(false);
      else if(p.stage==='done'||p.stage==='Pack built') finishJob(title, p.message||p.stage||'');
      else showJob(true, title, step, p.pct); } };
  bridge.onInstallProgress=jobFromInstall;
  bridge.onSpriteFile=d=>{ if(d&&d.error){ lineMsg('xs-msg',friendly(d.error)); return; } if(d&&d.file){ lineMsg('xs-msg',''); applySpriteFile(xsSlot(d.slot),d.file); } };
  bridge.onError=msg=>{ const ex=S.exporting; if(ex) setExportBusy(false);
    const raw=String((msg&&msg.message)||msg||'');
    const text=/killfx:\s*error:|yptool:\s*error:/i.test(raw)?plainEngineReason(raw):raw;
    if(ex&&HOOK('exportError',Object.assign(new Error(text),{code:(msg&&msg.code)||'export_failed'}))===true) return; showError(msg); }; // 1.25.0: an export error while Export options is open shows on its card
  bridge.onNetwork=d=>setOnline(!d||d.online!==false);
  bridge.onPreviewAssets=ev=>{ ev=ev||{}; if(localPreview&&localPreview.hostSays) localPreview.hostSays(ev); if(ev.code==='templates_damaged'&&window.MMSetup) MMSetup.damaged(); if(ev.effects) ev=fxClean(ev); if(pedApi) pedApi.onPreviewAssets(ev).then(()=>{ renderPed(); renderLoop(); if(localPreview&&localPreview.dirty) localPreview.dirty(); }); if(shooterCtl&&ev.shooter) shooterCtl.reload(); if(realFx&&ev.effects) realFx.onPreviewAssets(ev).then(()=>{ if(localPreview&&localPreview.dirty) localPreview.dirty(); }); }; // 1.23.0 + real-fx hook 6
  $('btn-app-msg-x').addEventListener('click',()=>lineMsg('app-msg',''));
  HOOK('wire');
  bridge.onExportsChanged=ex=>{ setExports(ex); S.exportsKnown=true; renderExportNote(); HOOK('exportsChanged',S.exports); }; // split export: after installPack, undoInstall or detectFivem when the installed set changed
  bridge.onCaps=c=>{ if(!c) return; S.caps=Object.assign({}, S.caps||{}, c); applyCaps(); };
  bridge.onInstallDone=info=>{ const b=$('btn-install'); b.textContent=info&&info.ok?'Installed':'Do it for me'; b.disabled=!!(info&&info.ok); toast(info&&info.ok?(info.message||'Installed. Restart FiveM to see it.'):(info&&info.message)||'Install failed',info&&info.ok?'ok':'err',3600); try{ HOOK('installDone',info); }catch(e){} };
}
async function boot(){
  startupMark('boot');
  injectIcons();
  buildSpriteControls(); buildSignSpin();
  document.querySelectorAll('.sl[data-min]').forEach(buildSlider);
  buildColourRows(); initAccordion(); initWheel(); initSign(); initExport(); initPreview(); initHeader(); initSmokeColours(); initShapes(); initAddons(); initSprites(); initLogoMotion(); if(LSP) buildSeg($(LSP.param),setSignSpin);
  buildSeg($('spark-direction'),applyDirection);
  ['smoke-on','sparks-on','particles-on','timing-pulse'].forEach(id=>buildToggle($(id),v=>setParam(id,v,{final:true})));
  ['particle-spin-style','picture-spin-style'].forEach(id=>{ const el=$(id); if(!el) return;
    el.addEventListener('click',e=>{ const b=e.target.closest('[data-value]'); if(!b) return; setParam(id, b.dataset.value, {final:true}); paintSpinStyles(); }); });
  $('btn-sparks-more').addEventListener('click',()=>{ const m=$('sparks-more'), open=m.hidden; m.hidden=!open; $('btn-sparks-more').textContent=open?'Less':'More'; $('btn-sparks-more').setAttribute('aria-expanded',open); $('sparks-more-label').textContent=open?'More spark options':'Amount, glitter, spark glow'; });
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'){ if(!$('pop-colour').hidden) closeWheel(false); else if(!$('pop-shapes').hidden) closeGallery(); else if(!$('dlg-export').hidden) closeDialog(); else closeMenus(); }
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!/INPUT/.test(document.activeElement.tagName)){ e.preventDefault(); undoPress(); } });
  document.addEventListener('pointerdown',e=>{
    if(!$('pop-colour').hidden&&!e.target.closest('#pop-colour')&&!e.target.closest('.crow,[data-cw]')) closeWheel(true);
    if(!$('pop-shapes').hidden&&!e.target.closest('#pop-shapes')&&!e.target.closest('#btn-shape-smoke,#btn-shape-sparks')) closeGallery();
    if(!e.target.closest('.pop')&&!e.target.closest('#btn-presets,#btn-save,#pack-name')) closeMenus();
  },true);
  try{ await connectBridge(); }catch(e){ console.error(e); if(SL) SL.continue(); toast(e.message,'err',8000); return; }   // test4: no bridge = show the editor's error at once
  fxBridgeClean(); // 1.24.2 real-fx: a host tools error never names the tools (1.24.1 rule) in the note tooltip
  wireEvents();
  $('mock-foot').hidden=bridge.kind!=='mock';
  slTabsWait=true; settleTabs().catch(()=>{}).then(()=>{ slTabsWait=false; slPageCheck(); });
  try{
    const st=await bridge.getAppState()||{};
    startupMark('app_state');
    if((st.caps||{}).appReady!==true) slHost=true;                                        // test4: older host: the page decides alone
    else { const ask=()=>Promise.resolve(bridge.getStartupState()).then(r=>{ if(!r||slHost) return; if(SL) SL.progress(r); if(r.ready){ slHost=true; slDone(); }
        else if(document.getElementById('sl')) setTimeout(ask,400); }).catch(()=>{});   // asks again until ready (Qt does not replay signals; onAppReady may still win)
      ask(); }
    S.modType=st.modType||'bloodfx'; S.modTypes=st.modTypes||[]; renderModTabs();
    setOnline(st.online); S.caps=st.caps||{}; S.outputFolder=st.outputFolder||''; S.recent=(st.recentColours||[]).slice(0,8); S.isExample=!!st.isExample; S.discordClipUrl=st.discordClipUrl||''; S.addonPacks=Array.isArray(st.addonPacks)?st.addonPacks:[]; S.signResolution=st.signResolution||512; S.sign=st.sign||null;
    // the same test as bloodfx-builder.js: without it (?builder=0, an older host) the older column is the real one
    if(S.caps.stepToggles!==true||typeof bridge.getLayerState!=='function'||/[?&]builder=0\b/.test(location.search)) columnReady();
    else if(!window.MMBuilder) columnFailed(); else slColWait=true;
    S.optional=st.optionalSettings||[]; S.bloodFxOff=!!st.bloodFxOff; S.exportTracers=st.exportTracers!==false; S.exportsKnown=!!(st.exports&&typeof st.exports==='object'); setExports(st.exports); S.tracerWeapon=(st.tracers&&(st.tracers.weapon==='rifle'||st.tracers.weapon==='ar'||st.tracers.weapon==='auto'))?'rifle':'pistol';
    if(toggles['bloodfx-off']) toggles['bloodfx-off'].set(S.bloodFxOff);
    if(st.preview){ if('gap' in st.preview) S.gap=st.preview.gap; if('loop' in st.preview) S.loop=st.preview.loop; if('playing' in st.preview) S.playing=st.preview.playing; if(st.preview.speed!=null) segs['preview-speed'].set(String(st.preview.speed)); if(st.preview.distance){ S.pvDistance=st.preview.distance; segs['preview-distance'].set(st.preview.distance); } if(typeof st.preview.distanceM==='number'&&st.preview.distanceM>0){ S.pvDistance=st.preview.distanceM; S.pedMetres=st.preview.distanceM; } if(st.preview.scene) S.pvScene=st.preview.scene==='classic'?'classic':'3d'; if(st.preview.sky) S.pvSky=st.preview.sky; if(st.preview.camHeight!=null) S.pvCamH=st.preview.camHeight; if(st.preview.fov!=null) S.pvFov=st.preview.fov; if(st.preview.light&&segs['preview-light']){ S.pvLight=st.preview.light==='night'?'night':'day'; segs['preview-light'].set(S.pvLight); } }
    S.glitterLayers=Array.isArray(st.glitterLayers)&&st.glitterLayers.length?st.glitterLayers:[{id:'glitter',label:'Glitter'}];
    S.glitterLayerDev=!!st.glitterLayerDev;
    S.params=S.params||{}; const p=await bridge.getParams()||{}; startupMark('params'); applyParams(p,true); seedColours();
    { const ex=[st.examplePack,st.exampleName,st.sourcePack,st.sourcePackName].filter(Boolean).map(x=>String(x).trim().toUpperCase()), pn=packName().toUpperCase(); // 1.21.3: a host example / source pack never names the pack at the top
      if(pn&&(ex.includes(pn)||ex.some(x=>x.replace(/\s+EXAMPLE$/,'')===pn)||(st.isExample&&pn!=='STREAMPROOFED'))) setParam('pack-name','STREAMPROOFED',{final:true,noHistory:true}); } lmHostListCheck(st); renderLogoMotion();
    applyCaps(); renderAddons(); renderSign(); renderTransport(); renderExportNote(); setSignSrc(null,false);
    let simWhy=null;
    const fallbackBanner=why=>{ const host=$('preview-stage'); if(!host||document.getElementById('preview-fallback')) return;
      const d=document.createElement('div'); d.id='preview-fallback'; d.setAttribute('role','status');
      d.style.cssText='position:absolute;left:8px;right:8px;top:8px;z-index:5;padding:6px 10px;border-radius:6px;background:#5a1d1d;color:#fff;font:600 12px/1.35 system-ui,sans-serif;pointer-events:none';
      d.textContent='Drawn stand-in, not the particle preview: '+why+'. Colours, sizes and motion here are not the game\'s.';
      if(getComputedStyle(host).position==='static') host.style.position='relative'; host.appendChild(d); };
    if(S.caps.previewFrames===false&&S.caps.previewSim&&!(window.ModMakerSimPreview&&window.ModMakerSimPreview.supported())) simWhy='WebGL is not available here';
    if(S.caps.previewFrames===false&&S.caps.previewSim&&window.ModMakerSimPreview&&window.ModMakerSimPreview.supported()){
      // WebGL particle sim (preview-sim/): engine rules + textures from the host; any failure falls back to the drawn preview below
      const ped=pedWanted()?createPed(st):null; // 1.23.0: only when the host sends caps.previewPed / previewPistol (launch build: off = today's preview exactly)
      try{ localPreview=window.ModMakerSimPreview({rig:()=>shooterCtl&&shooterCtl.active()&&shooterCtl.rig?shooterCtl.rig():null,getParams:engineView,getSign:previewSign,onFrame:onPreviewFrame,calibration:st.previewCalibration||null,bridge,stage:$('preview-stage'),label:SIM_LABEL.approx,ped:ped||undefined,realFx:(realFx=window.MMRealFx&&S.caps.previewEffects===true?window.MMRealFx.create({bridge,caps:S.caps,stage:$('preview-stage'),onChange:onRealFxChange,debounceMs:100,whileUpdating:'patch'}):null)||undefined}); pedApi=ped; } // real-fx hook 5
      catch(e){ console.warn('[ModMaker] sim preview unavailable, using the drawn preview:',e&&e.message); simWhy='the particle preview failed to start ('+(e&&e.message||'WebGL error')+')'; localPreview=null; if(ped&&ped.destroy) ped.destroy(); pedApi=null; shooterCtl=null; if(realFx) realFx.destroy(); realFx=null; }
      renderPed();
    }
    if(!localPreview&&S.caps.previewFrames===false&&window.ModMakerPreview){
      fallbackBanner(simWhy||'WebGL is not available here');
      localPreview=window.ModMakerPreview({getParams:engineView,getSign:previewSign,onFrame:onPreviewFrame,calibration:st.previewCalibration||null,label:'Drawn preview. In-game look can differ.'});
    }
    if(localPreview){ startupMark('preview_start'); ['preview-playing','preview-loop','preview-gap'].forEach((n,i)=>localPreview.set(n,[S.playing,S.loop,S.gap][i])); if(S.pvLight) localPreview.set('preview-light',S.pvLight); if(S.pvDistance) localPreview.set('preview-distance',S.pvDistance); localPreview.start(); }
    setPvCam('preview-cam-height',S.pvCamH,false); setPvCam('preview-fov',S.pvFov,false); setPvSky(S.pvSky||'sunset',false); setPvScene(S.pvScene||'3d',false); // Blood FX 3D scene: a host with no saved scene (old settings) gets Sunset 3D
    Promise.resolve(bridge.listShapePresets()).then(sh=>{ SH.items=(sh&&sh.items)||[]; SH.meta=(sh&&sh.meta)||{}; renderShapes(); }).catch(e=>console.warn('[ModMaker] listShapePresets',e&&e.message));
    if(st.lastExport){ S.lastExport=st.lastExport; $('btn-open-folder').disabled=false; }
    HOOK('init',st);
    { const R=ENG.params['sign-res']; if(R&&R.sendAlways&&S.params['sign-res']==null){ S.params['sign-res']=R.default; bridge.setParam('sign-res',R.default).catch(()=>{}); } } // no control: keep 1024 and send it explicitly
  }catch(e){ slFrame=true; startupReport('boot-failed'); showError(e); if(!(slColWait&&slHolds>0)) columnFailed(); }   // test4: a failed init never holds the startup loader
  // test4 startup loader: init done; a page with no live preview at all does not wait for a frame
  slInit=true; if(!localPreview&&S.caps&&S.caps.previewFrames===false){ slFrame=true; startupReport('no-preview'); } slPageCheck();
  const m=/state=(\w+)/.exec(location.hash); if(m) ui.setState(m[1]);
  document.body.dataset.ready='1';
}
function attachRealFxAfterSetup(){
  if(!window.MMPreviewRetry) return;
  const made=window.MMPreviewRetry.attach({
    S, bridge, preview: localPreview, realFx, stage: $('preview-stage'),
    setRealFx(fx){ realFx=fx; },
    onChange(){ if(localPreview&&localPreview.dirty) localPreview.dirty(); }
  });
  if(made&&made.fx) realFx=made.fx;
}
function listenForRealFx(){
  if(!window.MM||typeof window.MM.hook!=='function') return;
  window.MM.hook('setupReady', attachRealFxAfterSetup);
  window.MM.hook('init', function(st){
    if(st&&st.setup&&st.setup.ready&&!realFx) attachRealFxAfterSetup();
  });
}
listenForRealFx();
if(document.readyState==='complete') boot(); else document.addEventListener('DOMContentLoaded',boot); // DOMContentLoaded fires after every deferred script, so extension modules have registered their hooks
})();
