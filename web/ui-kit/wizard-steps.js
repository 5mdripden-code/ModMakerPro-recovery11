/* Blood FX wizard order. Jay 12:00 AM: name tag, then glitter, then smoke, then flash.
   This is the only list. Change the order here. stepper.js reads window.MM_WIZARD_STEPS. */
window.MM_WIZARD_STEPS = [
  {"id": "sign", "event": "sp_sign", "title": "Name tag", "sub": "The PNG above the head", "icon": "sign"},
  {"id": "burst", "event": "sp_glitter", "title": "Glitter", "sub": "Glitter orbs, or one picture", "icon": "sparks", "amount": "wizard-burst"},
  {"id": "smoke", "event": "sp_smoke", "title": "Effects", "sub": "One effect off a hit", "icon": "smoke", "amount": "wizard-smoke"},
  {"id": "flash", "event": "sp_flash", "title": "Flash", "sub": "The light on impact", "icon": "target", "amount": "wizard-flash"},
  {"id": "sparks", "event": "sp_sparks", "title": "Sparks", "sub": "The streaks off a hit", "icon": "sparks", "amount": "wizard-spark"}
];
