"""Export-side refusal for Firework / Lightning model 2 (FABLE-SIM-SYNC.md fix 6, the small safe part).

The black box: a stock game sheet with no alpha (DXT1: glow, starbursts, star, sparks) drawn alpha-blended
(BlendSet 0) shows its black as a square on every piece (build book VALUE-RANGES blend.dxt1). The writer keeps these
additive since PR #104; this check makes sure no model-2 pack that still does it is ever saved.

Only the events of the model-2 effects are read (the hook, the burst and the trail child effects), only our own sp_*
rules (a stock game rule copied unchanged, such as the stun gun's arcs, keeps the game's own blend), and only drawn
rules (size scalar above 0: the two carriers are invisible on purpose). The other checks in
tests/test_model2_combinations.py (missing textures, sprite and speed caps) stay test-only: they need the game's full
texture list, which the export does not have. The 8-event refusal is event_budget's own layer check.
"""
from __future__ import annotations

import re
from typing import List

NO_ALPHA_STOCK = ("ptfx_starbursts_rgb", "ptfx_star_rgb", "ptfx_glow_rgb", "ptfx_sparks")   # DXT1 sheets, black corners
EFFECTS = ("scr_firework_indep_spiral_burst_rwb", "sp_fw_burst", "sp_fw_trail")
_EVENT = re.compile(r"<EmitterRule>([^<]*)</EmitterRule>\s*<ParticleRule>([^<]*)</ParticleRule>")
_SCALAR = re.compile(r'ptxEmitterRule:m_sizeScalarKFP</Name>[\s\S]*?<KeyframeValue x="([^"]*)"')


def _items(xml: str, dictionary: str) -> dict:
    from modmaker import host_motion as H
    try:
        start, end = H._dict_body(xml, dictionary)
    except ValueError:
        return {}
    block = xml[start:end]
    out = {}
    for a, b in H._top_items(block):
        found = re.search(r"<Name>([^<]+)</Name>", block[a:b])
        if found:
            out[found.group(1)] = block[a:b]
    return out


def _events(xml: str, effect: str) -> list:
    from modmaker import host_motion as H
    try:
        start, end = H._dict_body(xml, "EffectRuleDictionary")
    except ValueError:
        return []
    found = H._named_item(xml[start:end], effect)
    return _EVENT.findall(found[2]) if found else []


def black_boxes(xml: str) -> List[str]:
    """Rules of a model-2 pack that would draw a no-alpha stock sheet alpha-blended. Empty = safe."""
    from modmaker import blend_policy
    particles, emitters = _items(xml, "ParticleRuleDictionary"), _items(xml, "EmitterRuleDictionary")
    out: List[str] = []
    for effect in EFFECTS:
        for emitter, particle in _events(xml, effect):
            item = particles.get(particle)
            if not item or not particle.startswith("sp_"):
                continue        # a game rule copied as it is (the stun gun's arcs) draws as the game draws it
            tex = blend_policy.texture_of(item)
            if tex not in NO_ALPHA_STOCK:
                continue
            scalar = _SCALAR.search(emitters.get(emitter, ""))
            try:
                drawn = float(scalar.group(1)) > 0 if scalar else True
            except ValueError:
                drawn = True
            blend = re.search(r'<BlendSet value="([^"]*)"', item)
            if drawn and (blend.group(1) if blend else "0") != "1":
                out.append(f"{particle} draws {tex} (no alpha) alpha-blended")
    return sorted(set(out))
