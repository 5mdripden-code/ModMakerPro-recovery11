"""Stock sizes scaled to fit the GPU caps before anything measures them (docs/build-book/CONSERVATIVE.md: a stock value
over a cap is scaled to fit, never blocked).

The flash. The engine derives sp_flash from the stock scr_clown_appears_glow (engine data/modmaker_patch_stockonly.json):
the derive rewrites colour, emissive, life and an 8 % size scalar, and keeps the glow's own size keys, which grow
5 -> 26 -> 32 m over the particle's life. 32 m x 8 % = 2.56 m, over pack_validator.BUDGET_FLASH_M (1.5 m), on every
buyer's template; the Firework and Lightning presets carry the same particle. No control writes the flash size, so a
user could not get under the cap: the export refused every design with the flash on. ``fit_flash`` scales the sp_flash
emitter's size scalar down to FLASH_FIT_M.

Stock sprites. A stock effect copied into the hook keeps its own sizes and event zoom: the game's blood_stungun arcs
grow to 11 m at a 68.8 % size scalar and zoom 0.6 = 4.5 m (tests/fixtures/realfx_zoom_cash_stun.json, from a real
export), over pack_validator.BUDGET_SPRITE_M (3.5 m). ``fit_sprites`` lowers the ZoomScalar of each copied (non sp_*,
non model) kill-effect event whose sprite is over SPRITE_FIT_M, so it measures SPRITE_FIT_M. Only the hook's own event
changes: the stock emitter and particle rules stay as the game's own stun gun uses them.

Smoke (1.8.6). Opacity, Softness and a texture look's own Opacity each scale the same smoke alpha keys, so settings that
are fine alone multiplied to a peak the layer check refuses (0.85 x 38 % x 28.5 % = 0.092, under 0.15). ``fit_smoke``
lifts such a rule to SMOKE_ALPHA_MIN after all of them; colours and the shape of the fade stay.

Flash and Glitter (1.8.6) add light, so the check reads their brightness (brightest colour x alpha x emissive, at least
0.10). A texture look's Opacity near 0 % took them under it. ``fit_glow`` lifts their colour to GLOW_MIN the same way.

Our own layers (1.9.1). Size over time and Mixed sizes multiply what a card's Size slider made, and a movement or a second card adds
pieces: each control stops early enough, together they passed a cap, and the export refused a design the page had called fine (Smoke
with Stretch 5.6 m, Confetti that swirls 305 pieces). ``fit_own`` lowers such a layer to just under the cap. It touches only a pack
the check would refuse.

The two size fits measure the way pack_validator.budget does (largest whd x,y key x the emitter's size scalar peak / 100 x the
event's largest |ZoomScalar|) and leave anything already at or under the target alone. They run last on the export's
work XML (kfxbuilder.engine, before the layer check) and in the preview workers (preview = export), so they only use
loose modules the frozen preview worker ships (host_motion).
"""
from __future__ import annotations

import math
import re
from typing import Any, Dict, List, Tuple

from modmaker import host_motion as hm

RULE = "sp_flash"
SCALAR = "ptxEmitterRule:m_sizeScalarKFP"
WHD = ("ptxu_Size:m_whdMinKFP", "ptxu_Size:m_whdMaxKFP")
# Studied template flash, 1.2-1.4 m (effects-spec.json flash-size; "no-whiteout flash <= 1.4 m"): the low end, 80 % of
# the 1.5 m cap, so a rounding step or an event zoom of 1.25 still passes.
FLASH_FIT_M = 1.2
# 1.8.2 Flash Size (bfx_quickwins flash-size): the fitted flash x the slider, never past the band top 1.4 m
FLASH_MAX_M = 1.4
CAP_M = 1.5          # pack_validator.BUDGET_FLASH_M (not a loose module in the preview worker)
# 80 % of the 3.5 m sprite cap: the game's own smoke billows reach 3.3 m, a stock copy stays under them
SPRITE_FIT_M = 2.8   # docs/build-book/VALUE-RANGES.md zoom.fit / zoom.flash-fit
SPRITE_CAP_M = 3.5   # pack_validator.BUDGET_SPRITE_M
PIECES_CAP, FILL_CAP_M2 = 300, 320.0     # pack_validator.BUDGET_PARTICLES / BUDGET_FILL_M2
# fit_own: just under the caps, so that a rounding step still passes. Under a cap nothing changes, so no pack that was built before does.
OWN_FIT_M, OWN_PIECES, OWN_FILL_M2 = 3.49, 299.0, 318.0
RATE = "ptxEmitterRule:m_spawnRateOverTimeKFP"
SMOKE_RULES = ("sp_smoke", "sp_smoke_big")
RGBA = ("ptxu_Colour:m_rgbaMinKFP", "ptxu_Colour:m_rgbaMaxKFP")
SMOKE_ALPHA_MIN = 0.16   # = bfx_quickwins.ALPHA_FLOOR: pack_validator.ALPHA_MIN (0.15) and a little for rounding
GLOW_RULES = ("sp_flash", "sp_glitter")
EMISSIVE = "ptxu_Colour:m_emissiveIntensityKFP"
GLOW_MIN = 0.11          # = bfx_quickwins.BRIGHT_FLOOR: pack_validator.BRIGHT_MIN (0.10) and a little for rounding
# rules that draw a model (size keys are model scale, held by BUDGET_MODEL_SCALE instead): the Marbles gumball
MODELS = ("ent_dst_gen_gobstop_gobstop", "sp_marbles", "sp_marbles_c2", "sp_marbles_c3")   # + the 3-colour copies

# the builder's own sp_* rules are sized by their sliders; the Confetti card's copies are stock sprites like any other.
# 1.8.2: sp_hitmarker (hitmarker.py) is one of those own rules: its Size slider stops at 1.0 m and the largest motion
# envelope is x1.5, so it never needs a fit (1.5 m < SPRITE_FIT_M); fit_flash still measures sp_flash alone.
COPIES = ("sp_confetti_",)


def _fittable(em: str, pa: str) -> bool:
    return bool(em) and (not em.startswith("sp_") or em.startswith(COPIES)) and em not in MODELS and pa not in MODELS


_ZOOM = re.compile(r'<ZoomScalar(?:Min|Max) value="([^"]*)"')
_ZOOM_SUB = re.compile(r'(<ZoomScalar(?:Min|Max) value=")([^"]*)(")')
_PARTICLE = re.compile(r"<ParticleRule>([^<]*)</ParticleRule>")


def _peak(rows, cols) -> float:
    vals = [abs(v[c]) for _t, v in rows for c in cols if len(v) > c]
    return max(vals) if vals else 0.0


def _rule(xml: str, dictionary: str, name: str = RULE) -> str:
    try:
        found = hm.find_item(xml, dictionary, name)
    except ValueError:
        return ""
    return found[2] if found else ""


def _edge(xml: str, emitter: str, particle: str) -> float:
    """Largest particle edge before the event zoom: whd x the emitter's size scalar (pack_validator.particle_size)."""
    p, e = _rule(xml, "ParticleRuleDictionary", particle), _rule(xml, "EmitterRuleDictionary", emitter)
    whd = max((_peak(hm._rows(p, k), (0, 1)) for k in WHD), default=0.0)
    rows = hm._rows(e, SCALAR)
    return whd * (_peak(rows, (0, 1)) / 100.0 if rows else 1.0)     # x / y: a sprite's whd z is 0


def _zoom_of(item: str) -> float:
    return max([abs(float(z)) for z in _ZOOM.findall(item)] or [1.0])


def _kill_events(xml: str):
    """(splice, [(item, emitter, particle)]) for the kill effect's events; splice(new_items) -> xml."""
    kill = hm._kill_effect(xml)
    if kill is None:
        return None, []
    start, _end, block, (fa, fb, eff) = kill
    a0, b0 = eff.find("<EventEmitters>"), eff.find("</EventEmitters>")
    if a0 < 0 or b0 < 0:
        return None, []
    events = eff[a0:b0]
    spans = hm._top_items(events)
    rows = []
    for a, b in spans:
        item = events[a:b]
        m = _PARTICLE.search(item)
        rows.append((item, hm._event_of(item), m.group(1).strip() if m else ""))

    def splice(items: List[str]) -> str:
        out, last = [], 0
        for (a, b), item in zip(spans, items):
            out.append(events[last:a])
            out.append(item)
            last = b
        out.append(events[last:])
        new_eff = eff[:a0] + "".join(out) + eff[b0:]
        return xml[:start] + block[:fa] + new_eff + block[fb:] + xml[start + len(block):]
    return splice, rows


def _zoom(xml: str) -> float:
    """Zoom of every sp_flash event, on the hook or on a child the hook spawns."""
    _splice, rows = _kill_events(xml)
    zooms = [_zoom_of(item) for item, em, _p in rows if em == RULE]
    needle = f"<EmitterRule>{RULE}</EmitterRule>"
    start = 0
    while True:
        at = xml.find(needle, start)
        if at < 0:
            break
        open_at = xml.rfind("<Item>", 0, at)
        close_at = xml.find("</Item>", at)
        if open_at >= 0 and close_at > at:
            zooms.append(_zoom_of(xml[open_at:close_at + len("</Item>")]))
        start = at + len(needle)
    return max(zooms or [0.0])


def measure(xml: str) -> float:
    """The flash edge in metres the GPU gate reads; 0 when the kill effect has no sp_flash event."""
    zoom = _zoom(xml)
    if zoom <= 0:
        return 0.0
    return _edge(xml, RULE, RULE) * zoom


def fit_flash(xml: str, target: float = FLASH_FIT_M) -> Tuple[str, List[str]]:
    """``xml`` with the sp_flash emitter's size scalar lowered until the flash measures ``target``."""
    if not xml or f"<Name>{RULE}</Name>" not in xml:
        return xml, []
    size = measure(xml)
    if size <= target + 1e-9:
        return xml, []
    emitter = _rule(xml, "EmitterRuleDictionary")
    if not hm._rows(emitter, SCALAR):
        return xml, [f"flash fit: sp_flash measures {size:g} m and has no size scalar to lower"]
    k = target / size
    out = hm._edit(xml, "EmitterRuleDictionary", RULE,
                   lambda seg: hm._map(seg, SCALAR, lambda v: [round(v[0] * k, 4), round(v[1] * k, 4),
                                                               round(v[2] * k, 4), v[3]]))
    after = measure(out)
    if after > target + 1e-3:   # a rounding step, never more: shave the last bit off
        k2 = target / after
        out = hm._edit(out, "EmitterRuleDictionary", RULE,
                       lambda seg: hm._map(seg, SCALAR, lambda v: [round(v[0] * k2 - 5e-5, 4), round(v[1] * k2 - 5e-5, 4),
                                                                   round(v[2] * k2 - 5e-5, 4), v[3]]))
        after = measure(out)
    return out, [f"flash fit: sp_flash {size:g} m -> {after:g} m (size scalar x{k:.4f}, cap {CAP_M:g} m)"]


def sprites(xml: str) -> List[Tuple[str, float]]:
    """(event, sprite edge in m) for every copied stock sprite event on the kill effect, as the gate measures it."""
    _splice, rows = _kill_events(xml)
    return [(em, _edge(xml, em, pa) * _zoom_of(item)) for item, em, pa in rows
            if _fittable(em, pa)]


def fit_sprites(xml: str, target: float = SPRITE_FIT_M) -> Tuple[str, List[str]]:
    """``xml`` with each over-size copied stock event's ZoomScalar lowered so its sprite measures ``target``."""
    splice, rows = _kill_events(xml)
    if splice is None:
        return xml, []
    items, notes = [], []
    for item, em, pa in rows:
        if not _fittable(em, pa) or not _ZOOM.search(item):
            items.append(item)
            continue
        size = _edge(xml, em, pa) * _zoom_of(item)
        if size <= target + 1e-9:
            items.append(item)
            continue
        k = target / size
        items.append(_ZOOM_SUB.sub(lambda m: m.group(1) + f"{math.floor(float(m.group(2)) * k * 1e4) / 1e4:g}" + m.group(3),
                                   item))
        notes.append(f"stock fit: {em} {size:.3g} m -> {target:g} m (event zoom x{k:.4f}, cap {SPRITE_CAP_M:g} m)")
    return (splice(items) if notes else xml), notes


def _number(text: str, tag: str, other: float) -> float:
    m = re.search(rf'<{tag} value="([^"]*)"', text)
    try:
        return float(m.group(1)) if m else other
    except ValueError:
        return other


def _over_time(rows, col: int) -> float:
    """Area under a 0-1 curve, its end keys held (pack_validator._integral)."""
    pts = sorted((min(1.0, max(0.0, float(t))), v[col]) for t, v in rows)
    pts = [(0.0, pts[0][1])] + pts + [(1.0, pts[-1][1])]
    return sum((t1 - t0) * (a + b) / 2 for (t0, a), (t1, b) in zip(pts, pts[1:]))


def layers(xml: str) -> List[Dict[str, Any]]:
    """Every layer one kill plays, those its pieces give birth to included, in the numbers pack_validator.budget adds up."""
    spans = {name: (xml.find(f"<{name}>"), xml.find(f"</{name}>")) for name in ("EffectRuleDictionary", "EmitterRuleDictionary", "ParticleRuleDictionary")}

    def item(dictionary: str, name: str) -> str:
        """A rule by its name, without listing its whole dictionary (8-26 MB), which hm._named_item does."""
        a, b = spans[dictionary]
        at = xml.find(f"<Name>{name}</Name>", a, b) if 0 <= a < b else -1
        while at >= 0 and not xml[max(a, at - 40):at].rstrip().endswith("<Item>"):          # a name inside a rule, not the rule's own
            at = xml.find(f"<Name>{name}</Name>", at + 1, b)
        if at < 0:
            return ""
        start = xml.rfind("<Item>", a, at)
        depth, j = 1, start + len("<Item>")
        while depth:
            closed = xml.find("</Item>", j, b)
            if closed < 0:
                return ""
            opened = xml.find("<Item>", j, closed)
            depth, j = (depth + 1, opened + len("<Item>")) if opened >= 0 else (depth - 1, closed + len("</Item>"))
        return xml[start:j]

    out: List[Dict[str, Any]] = []
    todo, seen = [hm.KILL_EFFECT], set()
    while todo:
        name = todo.pop(0)
        effect = "" if name in seen else item("EffectRuleDictionary", name)
        seen.add(name)
        a, b = effect.find("<EventEmitters>"), effect.find("</EventEmitters>")
        if a < 0 or b < 0:
            continue
        seconds, events = _number(effect, "DurationMin", 1.0), effect[a:b]
        for start, end in hm._top_items(events):
            event = events[start:end]
            em, m = hm._event_of(event), _PARTICLE.search(event)
            pa = m.group(1).strip() if m else ""
            emitter, particle = item("EmitterRuleDictionary", em), item("ParticleRuleDictionary", pa)
            rate, scalar = hm._rows(emitter, RATE), hm._rows(emitter, SCALAR)
            if not rate:
                pieces = 1.0
            elif re.search(r'<IsOneShot value="(?:1|[tT]rue)"', emitter):
                pieces = _peak(rate, (0, 1))
            else:
                pieces = max(_over_time(rate, 0), _over_time(rate, 1)) * seconds * max(0.0, _number(event, "EndRatio", 1.0) - _number(event, "StartRatio", 0.0))
            times = (_peak(scalar, (0, 1)) / 100.0 if scalar else 1.0) * _zoom_of(event)
            keys = [v for k in WHD for _t, v in hm._rows(particle, k)]
            out.append({"emitter": em, "particle": pa, "scalar": bool(scalar), "pieces": pieces, "model": pa in MODELS or pa.startswith("sp_marbles"),
                        "edge": max([abs(x) for v in keys for x in v[:2]] or [0.0]) * times, "area": max([v[0] * v[1] for v in keys] or [0.0]) * times * times})
            todo += re.findall(r"<EffectSpawnerAtRatio>.*?<EffectRule>([^<]+)</EffectRule>", particle, re.S)
    return out


def _pieces(rows) -> float:
    """Rounded as the check rounds, so that what it lets pass is left alone to the last digit."""
    return round(sum(round(r["pieces"], 1) for r in rows), 1)


def _fill(rows) -> float:
    return round(sum(round(r["pieces"] * r["area"], 2) for r in rows if not r["model"]), 1)


def fit_own(xml: str) -> Tuple[str, List[str]]:
    """``xml`` with our own layers just under the caps of one kill: the largest sprite, the pieces, the square metres they cover.
    The flash has its own fit, the marbles are models, and a layer of one piece (the name tag) keeps its number, and its size too
    unless it is the one that is too large."""
    rows, notes = layers(xml) if xml else [], []
    ours = [r for r in rows if r["emitter"].startswith("sp_") and r["emitter"] != RULE]
    many = [r for r in ours if r["pieces"] >= 2]

    def smaller(chosen, k: float) -> None:
        """The size scalar of each layer x ``k``, or its size keys when it has none."""
        nonlocal xml

        def less(v):
            return [math.floor(x * k * 1e4) / 1e4 for x in v[:3]] + v[3:]
        for emitter in dict.fromkeys(r["emitter"] for r in chosen):
            same = [r for r in rows if r["emitter"] == emitter]
            if same[0]["scalar"]:
                xml = hm._edit(xml, "EmitterRuleDictionary", emitter, lambda seg: hm._map(seg, SCALAR, less))
            else:
                for name in dict.fromkeys(r["particle"] for r in same):
                    for prop in WHD:
                        xml = hm._edit(xml, "ParticleRuleDictionary", name, lambda seg: hm._map(seg, prop, less))
            for r in same:
                r["edge"], r["area"] = r["edge"] * k, r["area"] * k * k

    for r in ours:
        if not r["model"] and round(r["edge"], 3) > SPRITE_CAP_M:
            notes.append(f"size fit: {r['emitter']} {r['edge']:.3g} m -> {OWN_FIT_M:g} m (cap {SPRITE_CAP_M:g} m)")
            smaller([r], OWN_FIT_M / r["edge"])
    total, mine = _pieces(rows), sum(r["pieces"] for r in many)
    if total > PIECES_CAP and OWN_PIECES > total - mine:
        k = (OWN_PIECES - (total - mine)) / mine
        notes.append(f"size fit: {total:g} pieces -> {OWN_PIECES:g} (cap {PIECES_CAP})")
        for emitter in dict.fromkeys(r["emitter"] for r in many):
            xml = hm._edit(xml, "EmitterRuleDictionary", emitter, lambda seg: hm._map(seg, RATE, lambda v: [v[0] * k, v[1] * k] + v[2:]))
        for r in many:
            r["pieces"] *= k
    total = _fill(rows)
    drawn = [r for r in many if not r["model"] and r["pieces"] * r["area"] > total / 20]          # thin sparks would gain nothing by it
    mine = sum(r["pieces"] * r["area"] for r in drawn)
    if total > FILL_CAP_M2 and OWN_FILL_M2 > total - mine:
        notes.append(f"size fit: {total:g} m2 of sprites -> {OWN_FILL_M2:g} m2 (cap {FILL_CAP_M2:g} m2)")
        smaller(drawn, math.sqrt((OWN_FILL_M2 - (total - mine)) / mine))
    return xml, notes


def scale_flash(xml: str, scale: float) -> Tuple[str, List[str]]:
    """1.8.2 Flash Size, after fit_flash: the sp_flash size scalar x ``scale``, so the flash measures its fitted size x
    scale, capped at FLASH_MAX_M (the GPU cap is CAP_M). ``scale`` 1 (the default) changes nothing."""
    try:
        scale = float(scale)
    except (TypeError, ValueError):
        return xml, []
    if not xml or not math.isfinite(scale) or scale <= 0 or abs(scale - 1.0) < 1e-9:
        return xml, []
    if f"<Name>{RULE}</Name>" not in xml:
        return xml, []
    size = measure(xml)
    if size <= 0:
        return xml, []
    want = size * scale
    if scale > 1:
        want = min(want, max(size, FLASH_MAX_M))     # growing stops at the band top (a bigger flash is never grown)
    if abs(want - size) < 1e-6:
        return xml, [f"flash size: sp_flash stays {size:g} m (x{scale:g} is past the {FLASH_MAX_M:g} m top)"]
    emitter = _rule(xml, "EmitterRuleDictionary")
    if not hm._rows(emitter, SCALAR):
        return xml, [f"flash size: sp_flash has no size scalar, it stays {size:g} m"]
    k = want / size
    out = hm._edit(xml, "EmitterRuleDictionary", RULE,
                   lambda seg: hm._map(seg, SCALAR, lambda v: [round(v[0] * k, 4), round(v[1] * k, 4),
                                                               round(v[2] * k, 4), v[3]]))
    after = measure(out)
    if after > CAP_M:            # never over the GPU cap, whatever the rounding did
        return xml, [f"flash size: x{scale:g} would pass the {CAP_M:g} m cap, the flash stays {size:g} m"]
    return out, [f"flash size: sp_flash {size:g} m -> {after:g} m (x{scale:g}, top {FLASH_MAX_M:g} m)"]


def fit_smoke(xml: str, floor: float = SMOKE_ALPHA_MIN) -> Tuple[str, List[str]]:
    """``xml`` with each smoke rule whose peak alpha is under ``floor`` scaled up to it. A rule with no visible alpha at
    all (nothing to scale) and one already at the floor are left alone."""
    notes: List[str] = []
    for rule in SMOKE_RULES:
        if not xml or f"<ParticleRule>{rule}</ParticleRule>" not in xml:
            continue
        seg = _rule(xml, "ParticleRuleDictionary", rule)
        peak = max((_peak(hm._rows(seg, p), (3,)) for p in RGBA), default=0.0)
        if peak <= 0 or peak >= floor - 1e-9:
            continue
        k = floor / peak

        def lift(s: str) -> str:
            for p in RGBA:
                s = hm._map(s, p, lambda v: [v[0], v[1], v[2], round(min(1.0, v[3] * k), 5)])
            return s
        xml = hm._edit(xml, "ParticleRuleDictionary", rule, lift)
        notes.append(f"smoke fit: {rule} peak alpha {peak:.3f} -> {floor:g} (the faintest that still shows in game)")
    return xml, notes


def _additive(seg: str) -> bool:
    """pack_validator.is_additive: BlendSet 1, or an RGB (not RGBA) shader technique."""
    blend = re.search(r'<BlendSet value="([^"]*)"', seg)
    tech = re.search(r"<ShaderTechnique>([^<]*)<", seg)
    name = (tech.group(1) if tech else "").strip().lower()
    return bool(blend and blend.group(1) == "1") or (name.startswith("rgb_") and not name.startswith("rgba"))


def fit_glow(xml: str, floor: float = GLOW_MIN) -> Tuple[str, List[str]]:
    """``xml`` with Flash / Glitter colour scaled up to brightness ``floor`` when a legal setting left it under.
    Black (nothing to scale) and a rule that is not additive are left alone."""
    notes: List[str] = []
    for rule in GLOW_RULES:
        if not xml or f"<ParticleRule>{rule}</ParticleRule>" not in xml:
            continue
        seg = _rule(xml, "ParticleRuleDictionary", rule)
        if not seg or not _additive(seg):
            continue
        rows = [v for p in RGBA for _t, v in hm._rows(seg, p)]
        emis = _peak(hm._rows(seg, EMISSIVE), (0, 1))
        level = max((max(v[0], v[1], v[2]) * v[3] for v in rows), default=0.0) * (emis if emis > 0 else 1.0)
        if level <= 0 or level >= floor - 1e-9:
            continue
        k = floor / level

        def lift(s: str) -> str:
            for p in RGBA:
                s = hm._map(s, p, lambda v: [round(v[0] * k, 5), round(v[1] * k, 5), round(v[2] * k, 5), v[3]])
            return s
        xml = hm._edit(xml, "ParticleRuleDictionary", rule, lift)
        notes.append(f"glow fit: {rule} brightness {level:.3f} -> {floor:g} (the faintest that still shows in game)")
    return xml, notes


def fit(xml: str, flash_scale: float = 1.0) -> Tuple[str, List[str]]:
    out, notes = fit_flash(xml)
    out, sized = scale_flash(out, flash_scale)
    out, more = fit_sprites(out)
    out, own = fit_own(out)
    out, smoke = fit_smoke(out)
    out, glow = fit_glow(out)
    return out, notes + sized + more + own + smoke + glow


def fit_file(path: str, flash_scale: float = 1.0) -> List[str]:
    from modmaker import export_session
    with export_session.opened(path, newline="") as fh:
        text = fh.read()
    out, notes = fit(text, flash_scale)
    if out != text:
        with export_session.opened(path, "w", newline="") as fh:
            fh.write(out)
    return notes
