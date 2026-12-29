/* 1.8.7 motion browser: one plain sentence per motion, for the tiles and the search box (motion-browser.js).
   Used only when the motion's own table carries no "desc" (plain-stack.js MOVES row[3] / .desc, logo-motions.js item.desc):
   the table always wins. Keys: cards[card][id], cards.any[id] for an option every card can show, tag[id] for the Name Tag.
   Everyday words only: what you would see, not how the pack does it. */
'use strict';
window.MM_MOTION_DESC={
cards:{
  sparks:{
    'classic':'Sparks burst out in every direction from the hit.',
    'falling':'Sparks burst out and rain down fast.',
    'narrow':'A tight jet of sparks shoots straight up.',
    'cone':'Sparks spray out in a steady cone.',
    'implode':'Sparks start in a ring around the head and get sucked into it.',
    'whip':'Three arms of sparks fly out, curl round and whip back to the head.',
    'double':'Three arms of sparks dart out, back, out, back, then shoot away.',
    'inout':'Sparks rush in through the head and fly out the other side.',
    'stick':'A few short shards pop out and stop right by the head.',
    'cone-shift':'The cone of sparks, changing colour as it flies.',
    'confetti-spark':'More sparks, thrown harder, that fall like confetti.'
  },
  confetti:{
    'burst':'Confetti pops out in every direction.',
    'fountain':'Confetti shoots up and floats back down.',
    'fall':'Confetti drops down from above.',
    'spray':'Confetti sprays out wide to the sides.',
    'hang':'Confetti pops out and hangs in the air for longer.',
    'juke':'Each colour shoots out, darts back to the head, then flies out again.',
    'cannon':'Confetti fires up high, gets pulled back down and holds there.',
    'vortex':'Confetti circles the head and gets sucked into it.',
    'swirl':'Confetti spirals into the head, then one colour blooms back out.',
    'hover':'Confetti flies out, stops in mid air, then blows away.',
    'inward':'Confetti rushes in through the head and out the far side.',
    'reverse':'Confetti starts in a ring and pulls in to the head.'
  },
  marbles:{
    'burst':'Marbles pop out in every direction.',
    'fountain':'Marbles shoot up and drop back down.',
    'fall':'Marbles drop straight down.',
    'bounce':'Marbles drop and bounce off the ground.',
    'spray':'Marbles spray out wide to the sides.',
    'hang':'Marbles pop out, slow down and float in the air.',
    'magnet':'Marbles start in a ring, get pulled to the head and stop there.',
    'snap':'Marbles scatter out, then a second set snaps back to the head.',
    'orbit':'Marbles fly out and circle the head once before letting go.',
    'inward':'Marbles rush in through the head and out the far side.',
    'reverse':'Marbles start in a ring and pull in to the head.'
  },
  smoke:{
    'burst':'A puff of smoke that spreads out and fades.',
    'fountain':'Smoke puffs out and rises.',
    'drift':'Smoke drifts slowly upward.',
    'fall':'A puff of smoke that stays low and fades.',
    'suck':'Smoke pulls in toward the head.',
    'streak':'Smoke stretches into streaks as it moves.'
  },
  any:{
    'lightning':'A lightning bolt strikes the spot, with an impact burst.',
    'classic':'The effect plays the normal way.'
  }
},
tag:{
  'rise':'The name tag rises gently and eases to a stop.',
  'float':'The name tag floats up slowly, about twice as high.',
  'zoom-pop':'The name tag starts tiny, pops past full size and settles.',
  'spin':'The name tag turns steadily while it rises.',
  'grow':'The name tag starts small and keeps growing while it is up.',
  'hang':'The name tag rises, then stays at the top for longer.',
  'sway':'The name tag swings side to side like a hanging sign, then settles.',
  'tilt':'The name tag rises leaning to one side.',
  'popin':'The name tag snaps in big, bounces once and holds still.',
  'hover':'The name tag floats up, then bobs up and down in the air.',
  'suck':'The name tag holds, swells, then gets sucked into a point.',
  'jukeflip':'The name tag goes up, fakes back down, flips twice and shoots up.',
  'slam':'The name tag drops in huge, slams down with a squash and settles.',
  'snap':'The name tag starts tipped over and whips upright.',
  'firework':'A shell rises and bursts into sparks, with your picture at the top.',
  'twirl':'The name tag winds back, spins right round and lands upright.',
  'glitch':'The name tag stutters like a broken screen, then goes clean.',
  'unfold':'The name tag opens sideways from a thin line and folds shut at the end.',
  'tada':'The name tag swells up and rattles side to side like a reveal.',
  'popout':'The name tag holds, then swells up big and bursts away.',
  'heartbeat':'The name tag beats bigger and back, like a pulse.',
  'pendulum':'The name tag keeps swinging, a little less each time, then hangs still.',
  'spring':'The name tag shoots out tall and thin, snaps wide, then settles.',
  // older motions: no longer on the menu, still shown for a design that was saved on one
  'jelly':'The name tag squashes and stretches as it pops in, then settles.',
  'punch':'The name tag jumps big toward you, then settles.',
  'spin-in':'The name tag spins in fast and stops facing you.',
  'wobble':'The name tag rocks side to side while it rises.',
  'shake':'The name tag jitters hard at the kill, then holds still.',
  'pulse':'The name tag gets bigger and smaller while it hangs.',
  'tumble':'The name tag starts at a random tilt and rolls slowly as it rises.',
  'shrink-out':'The name tag rises, then shrinks away to nothing.',
  'glow-flicker':'The name tag\'s glow flickers like a neon tube.',
  'expand':'The name tag starts small, grows steadily and fades as it grows.'
}};
