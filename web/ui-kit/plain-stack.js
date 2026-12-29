/* Plain-language stack for Marbles, Confetti, Sparks and Smoke.
   Chips and rows write keys that already export. A row with no writer is left
   out: tumble, picture fade, bounce on other cards, shell on sparks and smoke,
   a grow curve, flipbook, smoke blink, and a slider the card does not have. */
'use strict';
(function(){
const M=window.MM; if(!M) return;
const CARDS=['marbles','confetti','sparks','smoke'];
// Each card lists only the movements that card can export. Sparks keeps the classic
// direction set plus cone. Marbles and confetti keep their own parity motions.
// Hang is the one that stops at the head (high dampening, little fall).
const MOVES={
  // 1.8.6: the third word is its group (1.8.8: it only sets the order, the page does not show it) (docs/motions-186/CATALOG.md, the lists Jay approved)
  sparks:[['classic','Classic','Classic'],['falling','Falling','Classic'],['narrow','Jet','Classic'],['cone','Directional cone','Classic'],
    ['implode','Star suck-in','Signature'],['whip','Whip-back arc','Signature'],['double','Double juke','Signature'],['inout','In, then out','Signature'],
    ['slingshot','Slingshot','Signature'],['grinder','Grinder spray','Signature'],['shower','Welding shower','Signature'],
    ['stick','Shards','Complex'],['cone-shift','Cone colour shift','Complex'],['confetti-spark','Confetti spark','Complex'],
    ['geyser','Implode, then geyser','Complex'],['breathe','Breathe','Complex'],['sparkvortex','Spark vortex','Complex'],
    ['ricochet','Ricochet','Complex'],['crackle','Fountain crackle','Complex'],
    ['popcorn','Popping sparks','Complex'],['swarm','Fireflies','Complex'],['loops','Curls','Complex'],['freeze','Freeze, then drop','Complex'],   // 1.9.3 (flight.FREE)
    ['spiral','Spiral','Complex'],['embers','Embers','Complex'],['rain','Spark rain','Complex'],['skid','Ground skid','Complex'],['pinwheel','Pinwheel','Complex'],
    ['shockwave','Shockwave','Complex'],['hops','Hop away','Complex'],['scurry','Scurry','Complex'],['whirlpool','Whirlpool','Complex'],['firering','Ring of fire','Complex'],['faultline','Ground crack','Complex'],['fivejets','Five jets','Complex'],['corkscrew','Corkscrew dive','Complex'],['dust','Turn to dust','Complex'],['beamup','Beam up','Complex'],['hula','Hula hoop','Complex'],['waterfall','Waterfall','Complex'],['snake','Snake','Complex'],['shield','Bubble shield','Complex']],
  marbles:[['burst','Burst out','Classic'],['fountain','Fountain','Classic'],['fall','Fall','Classic'],['bounce','Bounce','Classic'],['spray','Spray','Classic'],['hang','Float','Classic'],
    ['magnet','Magnet pull','Signature'],['snap','Scatter, snap back','Signature'],['orbit','Orbital juke','Signature'],
    ['slingshot','Slingshot','Signature'],['yoyo','Yo-yo','Signature'],
    ['inward','In, then out','Complex'],['reverse','Pull in','Complex'],
    ['stutter','Stutter step','Complex'],['geyser','Implode, then geyser','Complex'],
    ['popcorn','Popcorn','Complex'],['swarm','Swarm','Complex'],['loops','Loops','Complex'],['freeze','Freeze, then drop','Complex'],['liftoff','Lift-off','Complex'],
    ['rain','Rain','Complex'],['skid','Roll out','Complex'],['pinwheel','Pinwheel','Complex'],['spiral','Spiral','Complex'],
    ['shockwave','Shockwave','Complex'],['hops','Hop away','Complex'],['scurry','Scurry','Complex'],['whirlpool','Whirlpool','Complex'],['firering','Rising ring','Complex'],['faultline','Ground crack','Complex'],['fivejets','Five jets','Complex'],['corkscrew','Corkscrew dive','Complex'],['dust','Turn to dust','Complex'],['beamup','Beam up','Complex'],['hula','Hula hoop','Complex'],['waterfall','Waterfall','Complex'],['snake','Snake','Complex'],['shield','Bubble shield','Complex']],
  confetti:[['burst','Burst out','Classic'],['fountain','Fountain','Classic'],['fall','Fall','Classic'],['spray','Spray','Classic'],['hang','Float','Classic'],
    ['juke','Juke-out','Signature'],['cannon','Cannon pull-back','Signature'],['vortex','Vortex suck','Signature'],['tornado','Tornado','Signature'],
    ['slingshot','Slingshot','Signature'],['yoyo','Yo-yo','Signature'],
    ['swirl','Swirl implode','Complex'],['hover','Hover, then blow','Complex'],['inward','In, then out','Complex'],['reverse','Pull in','Complex'],
    ['stutter','Stutter step','Complex'],['geyser','Implode, then geyser','Complex'],['breathe','Breathe','Complex'],
    ['popcorn','Popcorn','Complex'],['swarm','Swarm','Complex'],['loops','Loops','Complex'],['freeze','Freeze, then drop','Complex'],['liftoff','Lift-off','Complex'],['leaves','Falling leaves','Complex'],
    ['rain','Rain','Complex'],['skid','Floor slide','Complex'],['pinwheel','Pinwheel','Complex'],['gust','Gust of wind','Complex'],
    ['shockwave','Shockwave','Complex'],['hops','Hop away','Complex'],['scurry','Scurry','Complex'],['whirlpool','Whirlpool','Complex'],['firering','Rising ring','Complex'],['faultline','Ground crack','Complex'],['fivejets','Five jets','Complex'],['corkscrew','Corkscrew dive','Complex'],['dust','Turn to dust','Complex'],['beamup','Beam up','Complex'],['hula','Hula hoop','Complex'],['waterfall','Waterfall','Complex'],['snake','Snake','Complex'],['shield','Bubble shield','Complex']],
  // 1.8.8: smoke's own movements (modmaker/smoke_moves.py). Puff is the plain smoke a new design starts on
  smoke:[['puff','Puff'],['curl','Slow curl'],['wisp','Wisp'],['plume','Plume'],['mushroom','Mushroom'],['ring','Smoke ring'],['swirl','Swirl'],
    ['fog','Ground fog'],['pour','Heavy'],['bomb','Smoke bomb'],['haunt','Haunt'],['wind','Blown away'],['inhale','French inhale'],
    ['apart','Drift apart'],['boil','Boiling']],
  // 1.9.3: Glitter and Flash (modmaker/burst_moves.py). Classic is what the card always did
  glitter:[['classic','Classic'],['twinkle','Twinkle fall'],['drift','Drift'],['shimmer','Shimmer'],['stardust','Stardust'],['fountain','Fountain'],['fireflies','Fireflies'],
    ['swirl','Swirl'],['halo','Halo'],['popping','Popping'],['gather','Gather, then scatter'],['bubbles','Rising'],['curls','Curls'],['freeze','Freeze, then drop'],
    ['shockwave','Shockwave'],['whirlpool','Whirlpool'],['firering','Rising ring'],['corkscrew','Corkscrew dive'],['dust','Turn to dust'],['beamup','Beam up'],['hula','Hula hoop'],['snake','Snake'],['shield','Bubble shield']],
  flash:[['classic','Classic'],['bloom','Bloom'],['pop','Pop'],['pulse','Pulse'],['flicker','Flicker'],['implode','Collapse'],['flare','Wide flare'],['beam','Light beam'],
    ['rise','Floating glow'],['linger','Afterglow'],['scatter','Scatter'],['orbit','Circle'],['ground','Ground glow'],['wander','Wander'],['toss','Toss'],['sink','Sink']]
};
// 1.8.7: one plain sentence per motion, by card and id. The rows above keep their three words; movesOf gives the
// sentence back as row[3] and row.desc, and the layers a motion adds as row.layers.
const MOVE_DESC={
  sparks:{classic:'A round burst that falls a little.',falling:'A round burst that drops fast.',narrow:'A tight jet in one direction.',cone:'A cone of sparks thrown one way.',implode:'A wide star of sparks is sucked into one point and held.',whip:'Three arms fly out, curve round and whip back to the head.',double:'Three arms go out, back, out, back and out again.',inout:'Sparks rush in through the head and out the far side.',slingshot:'Three arms creep back, then fire out hard through the head.',stick:'Shards jump out a little and stay stuck at the head.','cone-shift':'The cone, changing colour as it flies.','confetti-spark':'More, faster sparks that fall like confetti.',geyser:'A flat ring of sparks collapses into the head, then a jet shoots straight up.',breathe:'A small puff out, sucked back in, then one big burst.',sparkvortex:'Two streams circle in to the head, then it blooms.',grinder:'A tight, fast fan thrown one way that the air stops and gravity drops.',shower:'Sparks rain down from head height.',ricochet:'Thrown down and out, then kicked sharply back up.',crackle:'Three jets straight up, one after the other, each arcing over and falling.',freeze:'Bursts out, stops in the air, then each spark drops at its own speed.',popcorn:'Sparks jump up one after another, each to its own height.',swarm:'Sparks buzz round the head like fireflies, each on its own path.',loops:'Each spark flies off and curls its own way, left or right.',spiral:'Sparks wind up around the body from the floor to the head.',embers:'Sparks glow off the whole body and float up, swaying.',rain:'Sparks rain down all around the body, each at its own speed.',skid:'Sparks shoot out over the floor from the feet, each on its own bend.',pinwheel:'A wheel spins over the head and throws sparks off its edge.'},
  marbles:{burst:'Pops out in every direction and falls.',fountain:'Thrown straight up, then comes down.',fall:'Drops fast to the ground.',bounce:'Falls and bounces on the ground.',spray:'A wide throw to every side.',hang:'Bursts out and stays hanging at the head.',magnet:'Pulled in from all round to the head, then let go: they scatter and fall.',snap:'Scatters out, a second set snaps back to the head, then scatters again.',orbit:'A train of marbles laps the head once and is flung wide.',slingshot:'Creeps back, fires out hard through the head, then bursts apart at the far end.',yoyo:'Out, pulled back to the head, hangs there, then bursts apart.',inward:'Rushes in through the head and out the far side.',reverse:'Starts wide and is pulled in to the head.',stutter:'Out, a dead stop, out again, snapped back to the head, then bursts apart.',geyser:'A flat ring collapses into the head, then a jet shoots straight up.',freeze:'Bursts out, stops in the air, then each one drops at its own speed.',popcorn:'They jump up one after another, each to its own height.',swarm:'They buzz round the head, each on its own zigzag path.',loops:'Each one flies off and curls its own way, left or right.',liftoff:'Sinks a little, then each one shoots up at its own speed.',rain:'They rain down all around the body, each at its own speed.',skid:'They roll out over the floor from the feet, each on its own bend.',pinwheel:'A wheel spins over the head and throws them off its edge.',spiral:'They wind up around the body from the floor to the head.'},
  confetti:{burst:'Pops out in every direction and falls.',fountain:'Thrown up, then flutters down.',fall:'Drops quickly.',spray:'A wide throw to every side.',hang:'Bursts out and hangs in the air.',juke:'Each colour flies out, turns back to the head and bursts out again.',cannon:'Shot up like a cannon, hangs, then is pulled back down.',vortex:'Streams circle the head and are sucked into it.',slingshot:'Each colour creeps back, then fires out hard through the head.',yoyo:'Out, pulled back to the head, hangs there, then drops.',swirl:'Streams spiral into the head, then the last colour blooms out.',hover:'Out a little, waits in the air, then is blown away.',inward:'Rushes in through the head and out the far side.',reverse:'Starts wide and is pulled in to the head.',stutter:'Out, a dead stop, out again, then snapped back to the head.',tornado:'A funnel that spins up from the ground: narrow at the bottom, wide at the top.',geyser:'Flat rings collapse into the head, then a jet shoots straight up.',breathe:'A small puff out, sucked back in, then one big burst.',freeze:'Bursts out, stops in the air, then each piece drops at its own speed.',popcorn:'Pieces jump up one after another, each to its own height.',swarm:'Pieces buzz round the head, each on its own zigzag path.',loops:'Each piece flies off and curls its own way, left or right.',liftoff:'Sinks a little, then each piece shoots up at its own speed.',leaves:'Tossed up, then each piece sways down slowly like a leaf.',rain:'Pieces rain down all around the body, each at its own speed.',skid:'Pieces slide out over the floor from the feet, each on its own bend.',pinwheel:'A wheel spins over the head and throws pieces off its edge.',gust:'Tossed up, then the wind takes each piece away, some faster.'},
  smoke:{puff:'A soft puff at the head.',curl:'A lazy ribbon of smoke curls upward and thins out.',wisp:'One thin thread of smoke rises straight up.',plume:'A thick column billows up and swells.',mushroom:'Smoke climbs on a stem, then spreads into a cap.',ring:'A soft ring opens around the head and fades.',swirl:'Smoke winds up and around the body.',fog:'Low fog rolls out across the floor.',pour:'Smoke spills off the head, sinks and pools on the floor.',bomb:'A fast puff fills the air, then just hangs there.',haunt:'A ghostly shape lifts out of the body and lingers above it.',wind:'Smoke gathers on the body, then the wind takes it sideways.',inhale:'Smoke rolls out of the mouth, then streams up into the nose.',
    apart:'Every puff floats off its own way and thins out.',boil:'Puffs bubble up at their own speed and roll over each other.',
    burst:'A puff at the head.',fountain:'A puff that rises.',drift:'A puff that rises.',fall:'A puff at the head.',suck:'Pulled in toward the head.',streak:'Stretched along its path.'},
  glitter:{classic:'A bright cloud of glitter bursts over the head.',twinkle:'Sinks slowly from above and sparkles on the way down.',drift:'Hangs in the air while every speck wanders off its own way.',
    shimmer:'Covers the whole body and glints here and there.',stardust:'Poured over the head, it runs down to the floor.',fountain:'Shoots up high, spreads and floats back down.',
    fireflies:'Tiny lights dart from side to side and glow on and off.',swirl:'Winds up around the body from the floor to the head.',halo:'A ring opens wide around the head and hangs there.',
    popping:'Specks jump up one after another, each to its own height.',gather:'Rushes in from all sides, meets at the head and flies apart.',bubbles:'Bubbles up from the floor past the head.',
    curls:'Every speck curls through the air on its own bend.',freeze:'Bursts out, stops in the air, then lets go and falls.'},
  flash:{classic:'One quick bright flash.',bloom:'Opens slowly like a flower of light, then fades.',pop:'Full size at once, then snaps shut.',pulse:'Swells twice, slow and soft.',
    flicker:'Burns unevenly like a candle, then goes out.',implode:'A wide glow shrinks into one bright point.',flare:'A thin streak of light stretches out to both sides.',beam:'A tall beam shoots up from the head.',
    rise:'A soft glow lifts off and floats away upward.',linger:'A quick flash that leaves a glow hanging in the air.',scatter:'Small glows fly apart, each its own way.',orbit:'One glow races around the head.',
    ground:'The light drops to the floor and spreads out.',wander:'A small glow drifts about in the air, never twice the same way.',toss:'A glow is thrown up, slows down and falls back.',sink:'A soft glow slides down the body to the feet.'}
};
// 1.9.3: cards that take only the picker from here (their sliders are card-layout.js's), as Smoke does in the builder. owns() stays the four stacks.
const PICKED=['glitter','flash'];
// On the floor and round the body (flight.LOW_MOVES): the same movement and the same sentence on every card.
const LOW_DESC={shockwave:'A ring races out over the floor and its edge lifts like a wave.',hops:'Hops off over the floor, twice, each to its own height.',scurry:'Runs off over the floor, turning again and again.',whirlpool:'Circles over the floor and is drawn in to the feet.',firering:'A ring is drawn round the feet and rises from the floor.',faultline:'A crack runs across the floor and throws pieces up behind it.',fivejets:'Five jets shoot up round the feet, one after another.',corkscrew:'Winds down around the body, then splashes out over the floor.',dust:'The body comes apart from the head down and blows away.',beamup:'Rises all around the body from a ring on the floor.',hula:'A hoop spins around the waist, then drops.',waterfall:'Pours off the head on all sides and spreads over the floor.',snake:'Slithers in over the floor and winds up the body.',shield:'A bubble stands around the whole body, then breaks.'};
Object.keys(MOVES).forEach(card=>MOVES[card].forEach(row=>{ if(LOW_DESC[row[0]]&&!MOVE_DESC[card][row[0]]) MOVE_DESC[card][row[0]]=LOW_DESC[row[0]]; }));
// An animated Flash has its own sizes, light and number of pieces: only a way through the air shows on it (burst_moves.WAYS), so only those are offered.
const FLASH_WAYS=['classic','rise','scatter','wander','toss','sink'];
function flashPlays(){ const p=P(), none=(k,list)=>list.indexOf(String(p[k]||'').trim().toLowerCase())>=0;
  return p['flashfb-mode']==='on'&&!!(p['flashfb-item']||p['flashfb-frames'])&&none('texlib-flash',[''])&&none('hs-flash-texture',['default-glow','','default','classic'])&&none('hs-flash-png',['']); }
const SPARK_DIR={
  falling:{'spark-spread':360,'spark-fall':2.5,'sparkThrowM':2.5},
  narrow:{'spark-spread':30,'spark-fall':0.8,'sparkThrowM':3.0}
};
// 1.8.8: left the menu, still valid in a saved design (headshot.SAVED_MOVES): listed, first, only while the design holds one.
const SAVED_MOVES={smoke:[['burst','Burst'],['fountain','Fountain'],['drift','Drift up'],['fall','Fall'],['suck','Suck-in'],['streak','Streak']]};
// 1.8.6: these fly on their own keys (modmaker/flight.py, headshot_parity JUKE_*), so a slider their keys own is left out.
const DRAWN={sparks:['implode','whip','double','slingshot','geyser','breathe','sparkvortex','grinder','shower','ricochet','crackle'],marbles:['magnet','snap','orbit','slingshot','yoyo','stutter','geyser'],confetti:['juke','cannon','vortex','swirl','hover','slingshot','yoyo','stutter','geyser','breathe','tornado']};
['popcorn','swarm','loops','freeze','rain','skid','pinwheel'].forEach(id=>{ DRAWN.sparks.push(id); DRAWN.marbles.push(id); DRAWN.confetti.push(id); }); DRAWN.marbles.push('liftoff'); DRAWN.confetti.push('liftoff','leaves','gust'); DRAWN.sparks.push('spiral','embers'); DRAWN.marbles.push('spiral'); Object.keys(LOW_DESC).forEach(id=>['sparks','marbles','confetti'].forEach(card=>DRAWN[card].push(id)));   // 1.9.3
const OWNED={sparks:'Throw|Fall|How long'.split('|'),marbles:'Throw|Spread|Fall|How long'.split('|'),confetti:'Throw|Spread|Fall|How long'.split('|')};
// A key "card:id" is that card's own cost, where the same id costs something else on another card.
const EXTRA_LAYERS={whip:2,double:2,snap:1,'sparks:slingshot':2,'marbles:slingshot':1,'marbles:yoyo':1,'marbles:stutter':1,geyser:1,breathe:2,sparkvortex:2,crackle:2};   // sparks arms / a second set of marbles, on top of the card
const extraLayers=(t,id)=>{ const own=EXTRA_LAYERS[t+':'+id]; return own!=null?own:(EXTRA_LAYERS[id]||0); };
const drawn=(t,id)=>(DRAWN[t]||[]).indexOf(id)>=0;
let api=null;
const P=()=>M.S.params||{};
const esc=s=>api&&api.esc?api.esc(s):(M.esc?M.esc(s):String(s));
const owns=t=>CARDS.indexOf(t)>=0, picks=t=>owns(t)||PICKED.indexOf(t)>=0;
function num(v){ const n=+v; return isNaN(n)?0:n; }
function moveIds(t){
  // The host allow-list (headshot.MOVES, shipped in headshot-data.js) is the list.
  // The labels below are only the words on the menu.
  const H=window.MM_HEADSHOT;
  const ids=H&&H.builder&&H.builder.choices&&H.builder.choices['hs-'+t+'-move'];
  if(Array.isArray(ids)&&ids.length) return t==='flash'&&flashPlays()?ids.filter(id=>FLASH_WAYS.indexOf(id)>=0):ids.slice();
  return (MOVES[t]||MOVES.smoke).map(function(m){ return m[0]; }); }
function movesOf(t){
  const kept=(SAVED_MOVES[t]||[]).filter(m=>m[0]===P()['hs-'+t+'-move']);
  return kept.map(m=>m[0]).concat(moveIds(t)).map(function(id){
    const row=kept.concat(MOVES[t]||MOVES.smoke).filter(function(m){ return m[0]===id; })[0];
    const out=[id, row?row[1]:id, row&&row[2]||'', (MOVE_DESC[t]||MOVE_DESC.smoke||{})[id]||''];
    out.desc=out[3]; out.layers=extraLayers(t,id);     // 1.8.7: what the motion browser shows on a tile
    return out; }); }
// The Movement list's options: one flat list (1.8.8), in the order of the groups the rows still name
function moveOptions(t, cur){
  const opt=m=>`<option value="${esc(m[0])}"${cur===m[0]?' selected':''}>${esc(m[1])}</option>`, list=movesOf(t);
  return ['Classic','Signature','Complex',''].map(g=>list.filter(m=>m[2]===g).map(opt).join('')).join(''); }
function moveOf(t){
  const list=movesOf(t);
  const v=String(P()['hs-'+t+'-move']||'');
  if(t==='sparks'&&(v==='suck'||v==='pull')) return 'implode';
  if(v==='suck'&&list.some(m=>m[0]==='reverse')) return 'reverse';
  if(list.some(m=>m[0]===v)) return v;
  if(t==='sparks'){
    if(P()['hs-cone']&&P()['hs-sparks-morph']) return 'cone-shift';
    if(P()['hs-cone']) return 'cone';
    const d=String(P()['spark-direction']||'');
    if(list.some(m=>m[0]===d)) return d;
    return 'falling'; }
  const motion=String(P()['hs-'+t+'-motion']||'');
  if(motion==='inward'&&list.some(m=>m[0]==='inward')) return 'inward';
  if(motion==='reverse'&&list.some(m=>m[0]==='reverse')) return 'reverse';
  return list[0][0]; }
function capOn(name){ const c=window.MM&&MM.S&&MM.S.caps; return !!(c&&c[name]===true); }
function fireworkOn(){ return capOn('firework')&&(String(P()['motion-preset']||'')==='firework'||P()['hs-firework']===true); }
function lightningOn(){ return capOn('lightning')&&String(P()['motion-preset']||'')==='lightning'; }
// slot 0 is Effect 1 / Primary. Firework and Lightning set motion-preset; they stay out of MOVES.
function fireworkRows(slot){
  if(slot!==0||!window.MMCardLayout) return '';
  if(fireworkOn()&&typeof MMCardLayout.fireworkPanel==='function') return MMCardLayout.fireworkPanel();
  if(lightningOn()&&typeof MMCardLayout.lightningPanel==='function') return MMCardLayout.lightningPanel();
  return ''; }
// 1.9.3: a Firework or Lightning takes the kill effect over and these cards do not play beside it (firework_chain.apply), so no movement of
// theirs can show. Confetti and Marbles do play, and keep their list.
function takenOver(){ return P()['hs-firework']===true||P()['hs-lightning']===true; }
function offNote(t){ return `<div class="bfx-cap" data-moves-off="${t}">${{sparks:"Sparks don't",glitter:"Glitter doesn't",flash:"Flash doesn't"}[t]} play while Firework or Lightning is on.</div>`; }
function movementMenu(t, slot){
  if(t==='sparks'&&takenOver()) return offNote(t);
  const cur=moveOf(t), fw=slot===0&&fireworkOn(), ln=slot===0&&lightningOn();
  let opts=moveOptions(t, fw||ln?'':cur);
  if(slot===0&&capOn('lightning')) opts+=`<option value="lightning"${ln?' selected':''}>Lightning</option>`;
  const mark=slot===0?' data-effect-slot="0"':'';
  const row=`<label class="bfx-row"><span class="bfx-lab">Movement</span><select data-plain-move-select="1" data-plain-card="${esc(t)}"${mark} aria-label="Movement">${opts}</select></label>`;
  // 1.8.7: the motion browser (motion-browser.js) draws the same menu as tiles. The <select> stays as the thing a pick changes.
  const MB=window.MMMotionBrowser;
  return MB&&MB.card?MB.card(row,{card:t,slot:slot,free:api&&api.CAP&&api.used?api.CAP()-api.used():null}):row; }
function fit(t,k,v){
  if(typeof v!=='number'||!api||!api.lim) return v;
  const L=api.lim(k,t); if(!L) return v;
  return Math.min(L.max, Math.max(L.min, v)); }
function slider(t, key, label){
  const h=api&&api.rng?api.rng(key, t, label):'';
  return h||stub(label); }
function stub(label){
  return `<div class="bfx-row bfx-plain-stub"><span class="bfx-lab">${esc(label)}</span><span class="bfx-cap">Not on this card yet</span></div>`; }
function seg(name, label, choices, cur){
  return `<div class="bfx-row" data-plain-row="${name}"><span class="bfx-lab">${esc(label)}</span><span class="bfx-seg" role="radiogroup" aria-label="${esc(label)}">${choices.map(([v,l,off])=>`<button type="button" role="radio" aria-checked="${cur===v}" class="${cur===v?'on':''}"${off?' aria-disabled="true"':''} data-plain="${name}" data-plain-val="${v}">${esc(l)}</button>`).join('')}</span></div>`; }
function twinkleOn(t){
  if(t==='marbles'||t==='confetti') return P()['hs-'+t+'-blink']===true&&num(P()['hs-'+t+'-wobble'])>0.05;
  if(t==='sparks') return P()['hs-spark-blink']===true&&num(P()['spark-glow'])>=1.15;
  return false; }
function alignOf(t){ return String(P()['hs-'+t+'-align']||(t==='sparks'?'streak':'flat'))==='streak'?'streak':'flat'; }
function reverseOffered(t){
  const X=window.MMBuilderX;
  if(!X||typeof X.offered!=='object'||!X.offered) return false;
  const row=t==='sparks'?X.offered['sparks-cone']:X.offered[t];
  return !!(row&&row.reverse); }
function drop(kn, test){
  if(!kn) return;
  ['B','A'].forEach(tier=>{ kn[tier]=(kn[tier]||[]).filter(h=>!test(h)); }); }
function take(kn, t){
  const ids=['hs-'+t+'-count','hs-'+t+'-size','hs-'+t+'-speed','hs-'+t+'-spread','hs-'+t+'-gravity','hs-'+t+'-stay','hs-'+t+'-hang','hs-'+t+'-amount','wizard-spark','sparkThrowM','spark-fall','spark-duration','smoke-size','hs-confetti-colours','hs-cone-size','spark-length','spark-drag','spark-speed','spark-glow','spark-spread','hs-sparks-fade','hs-sparks-thickness','hs-smoke-life','hs-smoke-spread','hs-smoke-fall','hs-smoke-soft','smoke-opacity','spark-opacity','fx-opacity'];
  const move=moveOf(t);
  if(move==='suck') ids.push('hs-'+t+'-shell');
  if(move==='bounce') ids.push('hs-'+t+'-bounce');
  drop(kn, h=>ids.some(id=>h.indexOf('id="bfx-k-'+id+'"')>=0)); }
const BOXES=['#FF4D6A','#FF8A3D','#FFD84D','#B7FF32','#26CCFF','#8A5CFF','#D933FF','#FF21D4','#FFFFFF'];
function boxes(key, label, value){
  const cur=String(value||'#FFFFFF').toUpperCase();
  return `<div class="bfx-field" data-boxes="${esc(key)}"><label>${esc(label)}</label><div class="bfx-swatches">${BOXES.map(h=>`<button type="button" class="bfx-sw" data-plain-box="${esc(key)}" data-hexv="${h}" title="${h}" aria-pressed="${cur===h?'true':'false'}" style="background:${h}"></button>`).join('')}</div></div>`; }
function colours(t, kn, palette){
  drop(kn, h=>/data-mmode=|data-col="hs-marbles-colour|type="color"|data-node="colour-sparks|data-node="smoke-colour|id="bfx-k-hs-confetti-colours"|id="cw-canvas"|id="pop-colour"/.test(h));
  let h='<div class="bfx-st">Colours</div>';
  if(t==='confetti') h+=slider(t,'hs-confetti-colours','Colour layers')+(palette||'');
  else if(t==='marbles') h+=boxes('hs-marbles-colour','Colour', P()['hs-marbles-colour']);
  else if(t==='sparks') h+=boxes('colour-sparks','Colour', P()['colour-sparks'])+boxes('hs-sparks-strobe-b','Colour 2', P()['hs-sparks-strobe-b']||'#FFFFFF');
  else {
    const g=P()['smoke-gradient'];
    const stops=Array.isArray(g)&&g.length>=3?g.slice(0,3):['#1E6BFF','#9D3BFF','#FF5CC8'];
    h+=stops.map((hex,i)=>boxes('smoke-gradient:'+i, 'Colour '+(i+1), hex)).join('')+'<div class="bfx-cap">Three colours. Strobe is not on this card.</div>';
  }
  return `<div class="bfx-sec bfx-colours">${h}</div>`; }
function hard(t){
  const key='hs-'+t+'-shell';
  let h=api&&api.rng?api.rng(key, t, 'How hard'):'';
  if(!h) return '';
  return h.replace('data-rk="'+key+'"', 'data-rk="'+key+'" data-plain-pair="hs-'+t+'-converge"'); }
function written(body){ return !!body && String(body).indexOf('bfx-plain-stub')<0; }
// 1.8.8 "Size over time" (shape_art.SIZE_MOVES) and the on/off extras. They replace Morph, Twinkle and Streak or flat.
const SIZES=[['none','Off','Keeps its own size.'],['shrink','Shrink','Starts full size and shrinks away.'],['grow','Grow','Starts tiny and grows to full size.'],
  ['pop','Pop','Jumps up big, then settles.'],['pulse','Pulse','Swells and shrinks three times.'],['bloom','Bloom','Small, then big, then small again.'],
  ['flip','Flip','Turns over like a coin.'],['stretch','Stretch','Gets longer as it flies.']];
const EXTRAS=[['flicker','Flicker','Blinks on and off'],['wobble','Wobble','Jitters around as it flies'],['mixed','Mixed sizes','Some big, some small'],
  ['fade-in','Fade in','Appears softly'],['point','Point where it flies','Turns to face the way it is going']];
function sizeOf(t){
  const v=String(P()['hs-'+t+'-size-morph']||'none');
  if(SIZES.some(s=>s[0]===v)&&v!=='none') return v;
  return t==='smoke'&&P()['hs-smoke-shrink']===true?'shrink':'none'; }
function sizeRows(t){
  const cur=sizeOf(t), row=SIZES.filter(s=>s[0]===cur)[0];
  let h=seg('morph','Size over time', SIZES.map(s=>[s[0],s[1]]), cur).replace('class="bfx-row"','class="bfx-row bfx-sizes"');
  h+=`<div class="bfx-cap" data-size-note="1">${esc(row[2])}</div>`;
  if(cur!=='none') h+=slider(t,'hs-'+t+'-size-strength','Strength');
  return h; }
function wobbles(t){ return t==='marbles'||t==='confetti'; }
// A design saved with the older Twinkle blinks through its own keys (and wobbles, or glows on Sparks): Flicker shows on.
function extraOn(t, id){
  if(id==='flicker') return P()['hs-'+t+'-flicker']===true||twinkleOn(t);
  if(id==='wobble') return wobbles(t)&&num(P()['hs-'+t+'-wobble'])>0.05;
  if(id==='point') return alignOf(t)==='streak';
  return P()['hs-'+t+'-'+id]===true; }
function extraRows(t){
  const rows=EXTRAS.filter(x=>x[0]!=='wobble'||wobbles(t)).map(([id,label,note])=>{ const on=extraOn(t,id);
    return `<div class="bfx-extra"><span><b>${esc(label)}</b><small>${esc(note)}</small></span><button type="button" class="tog${on?' on':''}" role="switch" aria-checked="${on}" aria-label="${esc(label)}" data-plain="extra" data-plain-val="${id}"></button></div>`; });
  return `<div class="bfx-extras" data-plain-of="${esc(t)}"><div class="bfx-st">Extras</div>${rows.join('')}</div>`; }
function sizePairs(t, val){
  const pairs=[['hs-'+t+'-size-morph', val]], was=sizeOf(t);
  if(t==='smoke') pairs.push(['hs-smoke-shrink', val==='shrink']);
  // Stretch grows the long side, so the piece has to point the way it flies. Leaving Stretch puts that back.
  if(val==='stretch') pairs.push(['hs-'+t+'-align','streak']);
  else if(was==='stretch'&&t!=='sparks'&&moveOf(t)!=='streak') pairs.push(['hs-'+t+'-align','flat']);
  return pairs; }
function extraPairs(t, id){
  const p='hs-'+t+'-', on=!extraOn(t,id), blink=t==='sparks'?'hs-spark-blink':p+'blink', old=twinkleOn(t);
  if(id==='point') return [[p+'align', on?'streak':'flat']];
  if(id==='flicker'){
    if(!old) return [[p+'flicker', on]];
    return [[p+'flicker', false],[blink, false]].concat(t==='sparks'?[['spark-glow', fit(t,'spark-glow',1)]]:[]); }
  // Wobble off on an older Twinkle: that blink with no wobble means "Pulse dark", so it becomes a Flicker first.
  if(id==='wobble') return [[p+'wobble', on?fit(t,p+'wobble',1):0]].concat(old&&!on?[[blink,false],[p+'flicker',true]]:[]);
  return [[p+id, on]]; }
function primary(t, opts){
  // one 3D shape above the head has its own size, spin and time (marble-3d.js); how the marbles fly does nothing for it
  const slot=opts&&opts.slot;
  const move=moveOf(t);
  const cone=t==='sparks'&&(move==='cone'||move==='cone-shift'), own=drawn(t,move)?OWNED[t]||[]:[];
  const rows=[
    ['Movement', movementMenu(t, slot)],
    ['How many', t==='marbles'?slider(t,'hs-marbles-count','How many'):t==='confetti'?slider(t,'hs-confetti-amount','How many'):t==='sparks'&&!cone?slider(t,'wizard-spark','Amount'):stub('How many')],
    ['How big', t==='marbles'?(window.MMMarble3d&&MMMarble3d.solid()?'':slider(t,'hs-marbles-size','How big')):t==='confetti'?(window.MMConfetti3d&&MMConfetti3d.solid()?'':slider(t,'hs-confetti-size','How big')):t==='smoke'?slider(t,'smoke-size','How big'):stub('How big')],
    ['Throw', t==='marbles'?slider(t,'hs-marbles-speed','Throw'):t==='confetti'?slider(t,'hs-confetti-speed','Throw'):t==='sparks'&&!cone?slider(t,'sparkThrowM','Height'):stub('Throw')],
    ['Glow', t==='sparks'?slider(t,'spark-glow','Glow'):''],
    ['Spread', t==='marbles'?slider(t,'hs-marbles-spread','Spread'):t==='confetti'?slider(t,'hs-confetti-spread','Spread'):''],
    ['Fall', t==='marbles'||t==='confetti'?slider(t,'hs-'+t+'-gravity','Fall'):t==='sparks'&&!cone?slider(t,'spark-fall','Fall'):stub('Fall')],
    ['Spin', slider(t,'hs-'+t+'-spin', t==='sparks'?'Lightspeed / Spin':'Spin')],
    ['How long', t==='marbles'?slider(t,'hs-marbles-stay','How long'):t==='confetti'?slider(t,'hs-confetti-hang','How long'):t==='sparks'&&!cone?slider(t,'spark-duration','Life'):t==='smoke'?slider(t,'hs-smoke-life','Lifetime'):stub('How long')],
    // quick wins (modmaker/bfx_quickwins.py): spark streak thickness and length; smoke spread, fall and softness
    ['Thickness', t==='sparks'&&!cone?slider(t,'hs-sparks-thickness','Thickness'):''],
    ['Length', t==='sparks'&&!cone?slider(t,'spark-length','Length'):''],
    // 1.8.2 size / opacity: Opacity beside Length (Sparks) and beside How big (Marbles / Confetti)
    ['Opacity', t==='sparks'?slider(t,'spark-opacity','Opacity'):t==='marbles'||t==='confetti'?slider(t,'fx-opacity','Opacity'):t==='smoke'?(window.MMBfxFlipbook&&MMBfxFlipbook.plays&&MMBfxFlipbook.plays('smoke')?'':slider(t,'smoke-opacity','Opacity')):''],      // an animated smoke has its own, beside its Speed (bfx-flipbook.js)
    ['Smoke spread', t==='smoke'?slider(t,'hs-smoke-spread','Spread'):''],
    ['Smoke fall', t==='smoke'?slider(t,'hs-smoke-fall','Fall'):''],
    ['Softness', t==='smoke'?slider(t,'hs-smoke-soft','Softness'):'']
  ].filter(([lab, body])=>written(body)&&own.indexOf(lab)<0);
  const UP=window.MMUiPreview&&MMUiPreview.on(), MAIN=['Movement','How many','How big'], draw=list=>list.map(([lab, body])=>lab==='Movement'?`${UP?'':`<div class="bfx-st">${lab}</div>`}${body}${fireworkRows(slot)}`:`<div data-plain-label="${lab}">${body}</div>`).join('');
  const amount=UP&&cone?slider(t,'hs-cone-rate','Amount'):'';        // UI preview: the everyday rows, then "More"
  let h=draw(UP?rows.filter(r=>MAIN.indexOf(r[0])<0):rows);
  if(move==='suck'||move==='inward') h+=hard(t);
  if(t==='sparks'&&(move==='cone'||move==='cone-shift')){
    h+=slider(t,'hs-cone-size','Thickness')+slider(t,'spark-length','Length')+slider(t,'hs-cone-width','Spread')+slider(t,'hs-cone-speed','Throw')+slider(t,'hs-cone-life','Life')+(UP?'':slider(t,'hs-cone-rate','Amount')); }
  if(t==='sparks'&&!cone&&window.MMQuickWins&&MMQuickWins.sparkStyleRow) h+=MMQuickWins.sparkStyleRow();
  if(t==='sparks') h+=`<div class="bfx-cap" data-lightspeed="1">Lightspeed / Spin is off for a normal spark. Turn it on for the radial warp-speed beam.</div>`;
  if(move==='bounce'&&t==='marbles') h+=slider(t,'hs-marbles-bounce','Bounce amount');
  const fade=slider(t,'hs-'+t+'-fade','Fade out');
  if(written(fade)) h+=`<div data-plain-label="Fade out">${fade}</div>`;
  // 1.8.4: no "Colour shift" row here any more: the card's one Color mode menu (colour-modes-ui.js) covers it. Its
  // Pulse dark / Theme ramp were repeats of Color Pulse / Cycle / Shift; a design that holds one keeps it as saved and
  // the menu shows its twin (modmaker/color_modes.legacy_twin). shiftPairs stays for the older builders.
  h+=sizeRows(t)+extraRows(t);
  if(UP) h=draw(rows.filter(r=>MAIN.indexOf(r[0])>=0))+amount+MMUiPreview.fold(t,h);
  return `<div class="bfx-sec bfx-plain" data-plain-of="${t}">${h}</div>`; }
function classicShape(){
  return `<div class="bfx-sec"><div class="bfx-st">Shape</div><button type="button" class="bfx-shape-closed" aria-expanded="false" disabled><i class="bfx-ph"></i><b>Classic / stock</b></button><div class="bfx-cap">Classic / stock is the picture this card ships.</div></div>`; }
// A chip is a full preset. It writes every field any chip on this card writes, including the
// card default, so spray then burst is the same as burst on its own.
function bundle(t, id){
  const p='hs-'+t+'-', pairs=[[p+'move', id]];
  if(t==='marbles'||t==='confetti'){
    const up=t==='marbles';
    if(id==='reverse'||id==='inward'||id==='suck'){
      pairs.push([p+'motion', id==='inward'?'inward':'reverse']);
      pairs.push([p+'gravity', 0], [p+'hang', 1], [p+'spread', 1]);
      pairs.push([p+'shell', fit(t, p+'shell', id==='inward'||id==='suck'?2:1)]);
      pairs.push([p+'converge', fit(t, p+'converge', id==='inward'||id==='suck'?0.6:1)]);
      pairs.push([p+'align', 'flat']); }
    else if(drawn(t,id)){
      pairs.push([p+'motion', 'burst'], [p+'gravity', 0], [p+'hang', fit(t, p+'hang', 1)], [p+'spread', 1]);
      pairs.push([p+'shell', 1], [p+'converge', 1], [p+'align', 'flat']); }
    else {
      const g={burst:0, fountain:up?-2:-0.75, spray:0, drift:up?-1:-0.35, fall:up?3:1.2, bounce:up?2:0.8, hang:up?-0.5:-0.15, streak:0}[id];
      const hang={burst:1, fountain:1.6, spray:1, drift:2.4, fall:0.7, bounce:0.6, hang:2.8, streak:1}[id];
      if(g==null) return pairs;
      pairs.push([p+'motion', 'burst']);
      pairs.push([p+'gravity', fit(t, p+'gravity', g)], [p+'hang', fit(t, p+'hang', hang)]);
      pairs.push([p+'spread', fit(t, p+'spread', id==='spray'?(up?5:4):1)]);
      pairs.push([p+'shell', 1], [p+'converge', 1]);
      pairs.push([p+'align', id==='streak'?'streak':'flat']); } }
  if(t==='sparks'){
    // Every sparks movement writes the same keys, so picking one replaces the last.
    const base={
      'hs-cone':id==='cone'||id==='cone-shift',
      'hs-sparks-morph':id==='cone-shift',
      'spark-direction':id==='cone'||id==='cone-shift'?'directional cone':'falling',
      'spark-spread':360,'spark-fall':1,'sparkThrowM':2.5,'spark-speed':100,
      'spark-amount':100,'spark-length':100,'spark-drag':1,'spark-glow':1,'spark-duration':150,
      'hs-cone-size':35,'hs-cone-width':0.6,'hs-cone-speed':2.6,'hs-cone-life':2.2,'hs-cone-rate':80,
      'hs-sparks-align':'streak'
    };
    if(SPARK_DIR[id]){
      base['spark-direction']=id; base['spark-speed']=100;
      Object.keys(SPARK_DIR[id]).forEach(k=>{ base[k]=SPARK_DIR[id][k]; }); }
    else if(id==='confetti-spark'){
      base['spark-amount']=125; base['spark-speed']=120; base['sparkThrowM']=3; base['spark-fall']=3; base['spark-glow']=1.2; base['spark-duration']=125; }
    else if(id==='stick'||id==='hang'){
      base['spark-fall']=0.5; base['spark-duration']=200; base['sparkThrowM']=2.5; base['spark-direction']='custom'; }
    else if(id==='inout') base['spark-fall']=0.5; // inout: host_motion.apply_sparks_in_out zeroes the fall anyway
    Object.keys(base).forEach(k=>{
      const v=base[k];
      pairs.push([k, typeof v==='number'?fit(t,k,v):v]); });
    if(reverseOffered('sparks')) pairs.push(['hs-sparks-reverse', false]); }
  if(t==='smoke'){
    pairs.push(['hs-smoke-rise', fit(t, 'hs-smoke-rise', (id==='drift'||id==='fountain')?12:0)]);
    if(reverseOffered('smoke')) pairs.push(['hs-smoke-reverse', id==='suck']);
    pairs.push(['hs-smoke-align', id==='streak'?'streak':'flat']); }
  return pairs; }
function shiftPairs(t, id){
  if(t==='marbles'||t==='confetti'){
    if(id==='ramp') return [['hs-'+t+'-cycle', 2], ['hs-'+t+'-blink', false]];
    if(id==='pulse') return [['hs-'+t+'-blink', true], ['hs-'+t+'-cycle', 0]];
    return [['hs-'+t+'-blink', false], ['hs-'+t+'-cycle', 0], ['hs-'+t+'-wobble', 0]]; }
  if(t==='sparks'){
    if(id==='ramp') return [['hs-spark-keys', 4], ['hs-spark-blink', false]];
    if(id==='pulse') return [['hs-spark-blink', true], ['hs-spark-keys', 0]];
    return [['hs-spark-blink', false], ['hs-spark-keys', 0], ['spark-glow', 1]]; }
  if(id==='ramp') return [['hs-smoke-morph', true]];
  return [['hs-smoke-morph', false]]; }
async function writeBox(key, hex){
  if(!api||!api.writeMany) return;
  const pairs=[[key, hex]];
  if(key==='hs-marbles-colour'){
    pairs.push(['hs-marbles-colour-mode','tint'], ['hs-marbles-mode','solid'], ['hs-marbles-colour-kind','solid']); }
  if(key.indexOf('smoke-gradient:')===0){
    const i=+key.split(':')[1];
    const cur=P()['smoke-gradient'];
    const next=(Array.isArray(cur)&&cur.length>=3?cur.slice(0,3):['#1E6BFF','#9D3BFF','#FF5CC8']).slice();
    next[i]=hex;
    pairs.splice(0, pairs.length, ['smoke-colour-mode', 'gradient'], ['smoke-gradient', next]); }
  const t=(document.querySelector('[data-plain-of]')||{dataset:{}}).dataset.plainOf;
  if(t&&P()['hs-'+t+'-strobe']===true&&window.MMFx&&MMFx.boxStrobe){
    const extra=MMFx.boxStrobe(t, key, hex);
    extra.forEach(p=>pairs.push(p)); }
  await api.writeMany(pairs); }
async function onClick(e){
  const box=e.target.closest&&e.target.closest('[data-plain-box]');
  if(box&&box.closest('#bfx')&&!document.body.classList.contains('bfx-busy')){
    e.preventDefault(); e.stopPropagation();
    await writeBox(box.dataset.plainBox, box.dataset.hexv); return; }
  const b=e.target.closest&&e.target.closest('[data-plain-move],[data-plain]');
  if(!b||!b.closest('#bfx')||document.body.classList.contains('bfx-busy')||b.getAttribute('aria-disabled')==='true') return;
  e.preventDefault(); e.stopPropagation();
  const card=(b.closest('[data-plain-of]')||{dataset:{}}).dataset.plainOf||b.getAttribute('data-plain-card');
  if(!owns(card)||!api||!api.writeMany) return;
  let pairs=[];
  if(b.dataset.plainMove) pairs=bundle(card, b.dataset.plainMove);
  else if(b.dataset.plain==='shift') pairs=shiftPairs(card, b.dataset.plainVal);
  else if(b.dataset.plain==='morph'){ if(SIZES.some(s=>s[0]===b.dataset.plainVal)) pairs=sizePairs(card, b.dataset.plainVal); }
  else if(b.dataset.plain==='extra'){ if(EXTRAS.some(x=>x[0]===b.dataset.plainVal)) pairs=extraPairs(card, b.dataset.plainVal); }
  if(pairs.length) await api.writeMany(pairs); }
async function onChange(e){
  const s=e.target;
  if(!s||!s.getAttribute||s.getAttribute('data-plain-move-select')!=='1') return;
  if(!s.closest('#bfx')||document.body.classList.contains('bfx-busy')) return;
  // Opening a design rebuilds the menu and fires change. That must not re-apply the chip
  // (length 90, throw 2.75). A real pick has no loading flag, including the tests' synthetic event.
  const loading=document.body&&document.body.dataset&&document.body.dataset.bfxLoading;
  if(loading==='1') return;
  const card=s.getAttribute('data-plain-card');
  if(!api||!api.writeMany) return;
  if(s.value==='firework'||s.value==='lightning'){
    const pairs=[['motion-preset', s.value]];
    if(P()['hs-cone']) pairs.push(['hs-cone', false], ['hs-sparks-morph', false]);
    await api.writeMany(pairs); return; }
  if(s.value==='classic'&&s.getAttribute('data-effect-slot')==='0'&&!owns(card)){
    await api.writeMany([['motion-preset','classic']]); return; }
  if(!picks(card)) return;
  const need=extraLayers(card,s.value)-extraLayers(card,moveOf(card)), free=api.CAP&&api.used?api.CAP()-api.used():null;
  if(need>0&&free!=null&&need>free){      // refused before anything is written, like every other step past the limit
    const say=(movesOf(card).find(m=>m[0]===s.value)||[])[1]||'That motion', msg=`${say} needs ${need} more layer${need===1?'':'s'}. Only ${free} ${free===1?'is':'are'} free. Turn another effect off first.`;
    s.value=moveOf(card);
    if(M.toast) M.toast(msg,'err',4200); return; }
  const was=moveOf(card), pairs=bundle(card, s.value);
  const preset=String(P()['motion-preset']||'');
  // Point where it flies is the user's switch: a new movement keeps it (only the Streak movement sets it by itself).
  if(card!=='sparks'&&s.value!=='streak'&&was!=='streak'&&alignOf(card)==='streak') pairs.push(['hs-'+card+'-align','streak']);
  if(s.getAttribute('data-effect-slot')==='0'&&(preset==='firework'||preset==='lightning')) pairs.push(['motion-preset','classic']);
  await api.writeMany(pairs); }
function scrollBox(el){
  const byId=document.getElementById&&document.getElementById('panel-scroll');
  if(byId) return byId;
  return el&&el.closest?el.closest('.scroll'):null; }
// A closed Movement list is a <select>. The wheel over it changes the option and
// does not move the card, so Sparks, Confetti and Marbles stop scrolling. Pass the
// wheel to the panel instead. An open list (size > 1) still scrolls its own options.
function onWheel(e){
  const s=e.target&&e.target.closest&&e.target.closest('select[data-plain-move-select]');
  if(!s||(s.size||0)>1) return;
  const sc=scrollBox(s);
  if(!sc) return;
  const dy=+e.deltaY||0;
  if(!dy) return;
  const max=Math.max(0, (+sc.scrollHeight||0)-(+sc.clientHeight||0));
  const next=Math.max(0, Math.min(max, (+sc.scrollTop||0)+dy));
  sc.scrollTop=next;
  if(e.preventDefault) e.preventDefault(); }
function init(a){ api=a; document.addEventListener('click', onClick, true); document.addEventListener('change', onChange, true); document.addEventListener('wheel', onWheel, {capture:true, passive:false}); return true; }
// 1.8.8: the Smoke card of the builder (builder-v2.js) has its own sliders and takes only the picker from here
function smokeMoves(storm){
  if(storm||takenOver()||fireworkOn()||lightningOn()) return '<div class="bfx-sec" data-v2-smoke-moves="off"><div class="bfx-cap">Smoke movements are off while Firework or Lightning is on.</div></div>';
  return `<div class="bfx-sec bfx-move" data-v2-smoke-moves="on" data-plain-of="smoke">${window.MMUiPreview&&MMUiPreview.on()?'':'<div class="bfx-st">Movement</div>'}${movementMenu('smoke',1)}</div>`; }
// 1.9.3: the Glitter and Flash cards take the picker the same way
function pickMoves(t){
  if(takenOver()) return `<div class="bfx-sec">${offNote(t)}</div>`;
  if(fireworkOn()||lightningOn()) return '';
  return `<div class="bfx-sec bfx-move" data-plain-of="${t}">${window.MMUiPreview&&MMUiPreview.on()?'':'<div class="bfx-st">Movement</div>'}${movementMenu(t,1)}</div>`; }
window.MMPlain={init, sizeRows, extraRows, owns, smokeMoves, pickMoves, html:primary, classicShape, take, colours, bundle, shiftPairs, moveOf, movesOf, moveOptions, extraLayers};
})();
