"""Victim flash (1.7.6 plug-in, SPEC section 7): the player you kill lights up white for about a second.

Jay's "kill flash" (the brief): a bright white light on the victim fading over ~1 s plus a soft glow. It is named
"Victim flash" in the app because the Kill FX tab already has a "Kill flash" (the timecycle screen flash,
killfx_modifier.py), a different thing.

The technique (SPEC 7.2): a ptxu_Light point light at chest height with the intensity curve
(0 -> 0) (0.04 -> I) (0.35 -> 0.8 I) (1 -> 0), range 4-4.5 m, no shadows, plus the soft white sprite of the same rule.
The rule is the Lightning preset's ``sp_impact`` (world z 0.7 m, a ptxu_Light already present at intensity 0):

* Storm Lightning designs (the hook already fires sp_impact): the quick path, no new event. sp_impact's life becomes
  the flash length and its light gets the curve (SPEC 7.4 "Quick path").
* Sprite animation designs (sprite_fx): one more event ``sp_vflash`` (a clone of sp_impact with its own soft glow
  texture); 6 animation layers + the flash = 7, the proven Storm count (sprite_fx.limit).
* Main template designs (1.7.6 session 2, SPEC 7.4 bigger path): the same ``sp_vflash`` event as the 7th layer, but
  only while My picture is off. My picture is the template's proven 7th event (sp_picture), so the flash takes that
  slot and never makes an 8th; with My picture on the panel says to turn it off. The template's own six are untouched.
* Firework designs (sp_fw_shell + sp_fw_apex): ``sp_vflash`` as a 3rd event at the victim (the firework's own two
  layers are untouched).
  For both, ``added_events`` tells event_budget the layer is the plug-in's, so the host's own hook guard (template six
  / firework two) still checks the host's events exactly.
* Anything else (old Lightning preset, Storm without sp_impact): nothing is written; the panel says so.

Flag: MODMAKER_VICTIM_FLASH=1 or settings devFlags.victimFlash (default off). Keys never in DEFAULT_UI.
"""
from __future__ import annotations

import math
import os
import re
from typing import Any, Dict, List, Optional, Tuple

NAME = "victimFlash"
FLAG_ENV = "MODMAKER_VICTIM_FLASH"
FLAG_SETTING = "victimFlash"
RC_DEFAULT = False

ON = "vflash-on"
STRENGTH = "vflash-strength"
LENGTH = "vflash-length"
GLOW = "vflash-glow"
KEYS = (ON, STRENGTH, LENGTH, GLOW)
# key -> (min, max, default, step)
RANGES: Dict[str, Tuple[float, float, float, float]] = {
    STRENGTH: (10.0, 200.0, 40.0, 5.0),   # light intensity I (vanilla flashbang 177-200, muzzle glow 15)
    LENGTH: (0.3, 1.5, 1.0, 0.05),        # s, the particle (and light) life
    GLOW: (0.6, 2.0, 1.4, 0.05),          # m, the soft glow's width (height = width x GLOW_TALL)
}
INTENSITY_MAX = 250.0
LIGHT_RANGE = (4.0, 4.5)                  # m, sp_impact's own range (a ped needs >= 2.5 m)
GLOW_TALL = 1.43                          # SPEC 7.2 B: about 1.4 x 2.0 m around the torso
CHEST_Z = 0.7                             # sp_impact's creation z (world space, the effect origin on the victim [RIG?])
EVENT = "sp_vflash"
SOURCE = "sp_impact"
TEXTURE = "ptfx_sp_vflash"
TEX_SIZE = 128                            # pack_validator: an added sp_* layer must be the proven 128x128 BC7, 8 mips
EVENT_END = 0.25


def enabled() -> bool:
    env = os.environ.get(FLAG_ENV, "").strip().lower()
    if env in ("0", "off", "false"):
        return False
    if env in ("1", "on", "true"):
        return True
    try:
        from modmaker.settings import load_settings
        dev = load_settings().get("devFlags") or {}
        v = dev.get(FLAG_SETTING) if isinstance(dev, dict) else None
        if isinstance(v, bool):
            return v
    except Exception:
        pass
    return RC_DEFAULT


# --------------------------------------------------------------------------- keys
def _num(ui: Dict[str, Any], key: str) -> float:
    lo, hi, default, _step = RANGES[key]
    raw = (ui or {}).get(key)
    try:
        v = float(raw)
    except (TypeError, ValueError):
        return default
    if not math.isfinite(v) or raw is None or str(raw).strip() == "":
        return default
    return round(min(hi, max(lo, v)), 4)


def clean(name: str, value: Any) -> Any:
    if name == ON:
        if isinstance(value, bool):
            return value
        return str(value).strip().lower() in ("1", "true", "on", "yes")
    if name in RANGES:
        if value is None or str(value).strip() == "":
            return ""
        try:
            v = float(value)
        except (TypeError, ValueError):
            raise ValueError(f"{name} needs a number")
        if not math.isfinite(v):
            raise ValueError(f"{name} needs a number")
        lo, hi, _d, _s = RANGES[name]
        return round(min(hi, max(lo, v)), 4)
    raise ValueError(f"Unknown param {name}")


def check(ui: Dict[str, Any]) -> str:
    return ""


def settings(ui: Dict[str, Any]) -> Dict[str, float]:
    return {"strength": min(INTENSITY_MAX, _num(ui, STRENGTH)), "length": _num(ui, LENGTH), "glow": _num(ui, GLOW)}


def _sprite_on(ui: Dict[str, Any]) -> bool:
    try:
        from modmaker import sprite_fx
    except ImportError:
        return False
    return bool(sprite_fx.enabled() and (ui or {}).get(sprite_fx.ON) is True)


# --------------------------------------------------------------------------- the curves (SPEC 7.2)
def intensity_keys(strength: float) -> List[Tuple[float, Tuple[float, float, float, float]]]:
    i = round(float(strength), 4)
    j = round(0.8 * i, 4)
    return [(0.0, (0.0, 0.0, 0.0, 0.0)), (0.04, (i, i, 0.0, 0.0)), (0.35, (j, j, 0.0, 0.0)), (1.0, (0.0, 0.0, 0.0, 0.0))]


COLOUR_KEYS = [(0.0, (1.0, 1.0, 1.0, 0.0)), (0.06, (1.0, 1.0, 1.0, 0.9)), (0.5, (1.0, 1.0, 1.0, 0.6)),
               (1.0, (1.0, 1.0, 1.0, 0.0))]
EMISSIVE_KEYS = [(0.0, (4.0, 4.0, 0.0, 0.0)), (1.0, (2.0, 2.0, 0.0, 0.0))]


def glow_at(t: float, strength: float) -> Tuple[float, float]:
    """(light intensity, glow alpha) at life fraction ``t``: the same keys the export writes (preview + tests)."""
    from modmaker import sprite_anim as S
    light = S.sample([(k, v[0]) for k, v in intensity_keys(strength)], t)
    alpha = S.sample([(k, v[3]) for k, v in COLOUR_KEYS], t)
    return light, alpha


# --------------------------------------------------------------------------- export
# Modes that add the sp_vflash event: "event" (sprite_fx owns the hook and counts it), "template" / "firework" (the
# host keeps its own hook; the flash is an added event the host's guard is told about, see added_events).
EVENT_MODES = ("event", "template", "firework")
ADDED_MODES = ("template", "firework")
TEMPLATE_LIMIT = 7          # the template six + one (the slot My picture uses; proven in game with sp_picture)


def plan(ui: Dict[str, Any]) -> Dict[str, Any]:
    if not ui or ui.get(ON) is not True:
        return {}
    mode = support(ui)
    if mode not in ("impact",) + EVENT_MODES:
        return {}           # this design cannot carry the flash (the panel says why); the export is untouched
    return {"victimFlash": dict(settings(ui), mode=mode, events=[EVENT] if mode in EVENT_MODES else [])}


def _plan(motion: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    vf = (motion or {}).get("victimFlash")
    return vf if isinstance(vf, dict) else None


def _source() -> Tuple[str, str]:
    """(emitter item, particle item) of the Lightning preset's sp_impact rule."""
    from modmaker import primary_fx
    path = os.path.join(primary_fx.HERE, "assets", "stock_effects", "presets", "lightning", "rules.xml")
    with open(path, encoding="utf-8") as fh:
        rules = fh.read()
    items = re.findall(r"(\n  <Item>\n   <Name>([^<]*)</Name>\n.*?\n  </Item>)", rules, re.S)
    names = [name for _item, name in items]
    emit = items[names.index(SOURCE)][0]
    part = items[len(names) - 1 - names[::-1].index(SOURCE)][0]
    return emit, part


def _light(item: str, vf: Dict[str, Any]) -> str:
    """The flash on a particle rule that has sp_impact's ptxu_Light: curve, range, per-frame intensity, no shadows."""
    from modmaker import sprite_anim_xml as X
    item = X.write_keys(item, "ptxu_Light:m_intensityKFP", intensity_keys(vf["strength"]))
    lo, hi = LIGHT_RANGE
    item = X.write_keys(item, "ptxu_Light:m_rangeKFP", [(0.0, (lo, hi, 0.0, 0.0))])
    item = X._set_value(item, "IntensityPerFrame", "1", 1)
    item = X._set_value(item, "CastsShadows", "0", 1)
    item = X.write_keys(item, "ptxu_Colour:m_rgbaMinKFP", COLOUR_KEYS)
    item = X.write_keys(item, "ptxu_Colour:m_rgbaMaxKFP", COLOUR_KEYS)
    return item


def _life(item: str, length: float) -> str:
    from modmaker import sprite_anim_xml as X
    return X.write_keys(item, "ptxEmitterRule:m_particleLifeKFP", [(0.0, (length, length, 0.01, 0.01))])


def glow_png(path: str, size: int = TEX_SIZE) -> str:
    """The soft white glow: a radial falloff, white RGB, alpha = (1 - r^2)^2 (no hard edge)."""
    from PIL import Image
    im = Image.new("RGBA", (size, size), (255, 255, 255, 0))
    px = im.load()
    c = (size - 1) / 2.0
    for y in range(size):
        for x in range(size):
            r = math.hypot((x - c) / c, (y - c) / c)
            a = max(0.0, 1.0 - r * r) ** 2
            px[x, y] = (255, 255, 255, int(round(255 * a)))
    im.save(path)
    return path


def _install_event(xml: str, vf: Dict[str, Any], work_dir: Optional[str]) -> str:
    from modmaker import primary_fx
    from modmaker import sprite_anim_xml as X
    from modmaker.stock_effects import Doc
    emit, part = _source()
    emit = _life(X._rename(emit, EVENT), vf["length"])
    emit = X._set_value(emit, "IsOneShot", "1", 1)
    emit = X.write_keys(emit, "ptxCreationDomain:m_positionKFP", [(0.0, (0.0, 0.0, CHEST_Z, 0.0))])
    part = _light(X._rename(part, EVENT), vf)
    part = part.replace(f"<TextureName>ptfx_{SOURCE}</TextureName>", f"<TextureName>{TEXTURE}</TextureName>")
    w = round(float(vf["glow"]), 4)
    h = round(w * GLOW_TALL, 4)
    whd = [(0.0, (w, h, 0.0, 0.0)), (1.0, (w, h, 0.0, 0.0))]
    part = X.write_keys(part, "ptxu_Size:m_whdMinKFP", whd)
    part = X.write_keys(part, "ptxu_Size:m_whdMaxKFP", whd)
    part = X.write_keys(part, "ptxu_Colour:m_emissiveIntensityKFP", EMISSIVE_KEYS)
    doc = Doc(xml)
    doc.upsert("EmitterRuleDictionary", EVENT, emit)
    doc.upsert("ParticleRuleDictionary", EVENT, part)
    mips = 1
    if work_dir:
        import tempfile
        os.makedirs(work_dir, exist_ok=True)
        with tempfile.TemporaryDirectory(prefix="mm-vflash-") as tmp:
            info = primary_fx._dds(glow_png(os.path.join(tmp, "glow.png")), os.path.join(work_dir, TEXTURE + ".dds"),
                                   TEX_SIZE)
            mips = int(info["mips"]) if isinstance(info, dict) and "mips" in info else 1
    doc.upsert("TextureDictionary", TEXTURE, X.tex_item(TEXTURE, TEX_SIZE, mips))
    head, _body, events, tail = doc.hook()
    ev = X._EVENT.format(emitter=EVENT, particle=EVENT, end=EVENT_END).replace("\n", doc.nl)
    doc.set_hook(head, list(events) + [ev], tail)
    return doc.x


def _install_impact(xml: str, vf: Dict[str, Any]) -> str:
    """Storm Lightning: sp_impact already fires on the hook. Its life and light become the flash; no new event."""
    from modmaker.stock_effects import Doc, ev_field
    doc = Doc(xml)
    _h, _b, events, _t = doc.hook()
    pairs = [(ev_field(e, "EmitterRule"), ev_field(e, "ParticleRule")) for e in events]
    hit = next(((em, pr) for em, pr in pairs if em == SOURCE), None)
    if hit is None:
        return xml
    em, pr = hit
    doc.upsert("EmitterRuleDictionary", em, _life(doc.get("EmitterRuleDictionary", em), vf["length"]))
    doc.upsert("ParticleRuleDictionary", pr, _light(doc.get("ParticleRuleDictionary", pr), vf))
    return doc.x


def apply(xml: str, motion: Dict[str, Any]) -> str:
    vf = _plan(motion)
    if vf is None or not xml:
        return xml
    if vf.get("mode") in EVENT_MODES:
        if vf.get("mode") in ADDED_MODES:
            from modmaker.stock_effects import Doc
            names = _hook_names(Doc(xml))
            if EVENT in names:
                return xml      # already applied (a preview worker re-runs the same plan): never a second event
            if len(names) >= TEMPLATE_LIMIT:
                # Never an 8th event (8+ on one effect crashes the game). The host guard then refuses the export
                # (the flash it was told about is missing): a clear failure, never a bad pack.
                return xml
        return _install_event(xml, vf, (motion or {}).get("workDir"))
    return _install_impact(xml, vf)


def _hook_names(doc: Any) -> List[str]:
    from modmaker.stock_effects import ev_field
    _h, _b, events, _t = doc.hook()
    return [ev_field(e, "EmitterRule") for e in events]


def added_events(motion: Dict[str, Any]) -> List[str]:
    """The events this plug-in puts on top of a host hook it does not own (template / Firework). event_budget checks
    the host's hook without them, and checks they are there exactly once."""
    vf = _plan(motion)
    return [EVENT] if vf and vf.get("mode") in ADDED_MODES else []


def limit(motion: Dict[str, Any]) -> Optional[int]:
    vf = _plan(motion)
    return TEMPLATE_LIMIT if vf and vf.get("mode") == "template" else None


def expected_layers(motion: Dict[str, Any], base: List[str]) -> Optional[List[str]]:
    vf = _plan(motion)
    if vf is None or vf.get("mode") not in EVENT_MODES:
        return None
    return list(base) + ([EVENT] if EVENT not in base else [])


def needs_work_dir(motion: Dict[str, Any]) -> bool:
    vf = _plan(motion)
    return bool(vf and vf.get("mode") in EVENT_MODES)


def verify(xml: str, motion: Dict[str, Any]) -> List[str]:
    """Read the flash back: the light curve, range and life on the rule the hook fires. [] = right."""
    from modmaker.host_motion import _rows
    from modmaker.stock_effects import Doc, ev_field
    vf = _plan(motion)
    if vf is None:
        return []
    doc = Doc(xml)
    _h, _b, events, _t = doc.hook()
    pairs = {ev_field(e, "EmitterRule"): ev_field(e, "ParticleRule") for e in events}
    name = EVENT if vf.get("mode") in EVENT_MODES else SOURCE
    if name not in pairs:
        return [] if vf.get("mode") not in EVENT_MODES else [f"{EVENT} is not on the kill effect"]
    out = []
    part = doc.get("ParticleRuleDictionary", pairs[name])
    keys = _rows(part, "ptxu_Light:m_intensityKFP")
    peak = max((row[1][0] for row in keys), default=0.0) if keys else 0.0
    if abs(peak - float(vf["strength"])) > 1e-3:
        out.append(f"light peak {peak:g}, wanted {vf['strength']:g}")
    life = _rows(doc.get("EmitterRuleDictionary", name), "ptxEmitterRule:m_particleLifeKFP")
    if not life or abs(life[0][1][0] - float(vf["length"])) > 1e-3:
        out.append("flash length not written")
    if '<IntensityPerFrame value="1" />' not in part:
        out.append("the light intensity is not per frame")
    return out


# --------------------------------------------------------------------------- panel
def _picture_on(ui: Dict[str, Any]) -> bool:
    """The template's 7th layer is taken: My picture (sp_picture, the same test the export command uses) or a
    Primary card that adds layers to the template's hook (marbles, confetti, stacked extras: headshot.layer_points)."""
    from modmaker import headshot, kitparams
    if kitparams.sprite_flags(ui or {}):
        return True
    try:
        return int(headshot.layer_points(ui or {}) or 0) > 0
    except Exception:
        return True         # cannot tell: no flash rather than a possible 8th event


def support(ui: Dict[str, Any]) -> str:
    """Where the flash goes on this design: 'event' (sprite animation), 'impact' (Storm Lightning), 'firework',
    'template' (the main template with its 7th layer free), 'picture' (the main template whose 7th layer is taken by
    My picture or an extra card) or '' (this design cannot carry the flash)."""
    if _sprite_on(ui):
        return "event"
    try:
        from modmaker import host_motion, primary_fx
        name = host_motion.preset_of(ui or {})
        if name == "lightning":
            # Storm Lightning (lightningModel 2): sp_impact is on the hook. The old Lightning preset: not supported.
            return "impact" if primary_fx.lightning_on(ui or {}) else ""
        if name == "firework":
            return "firework"
        return "picture" if _picture_on(ui) else "template"
    except Exception:
        return ""


def info(ui: Dict[str, Any]) -> Dict[str, Any]:
    return {"ranges": {k: list(v) for k, v in RANGES.items()}, "values": settings(ui or {}), "support": support(ui),
            "intensityKeys": [[t, v[0]] for t, v in intensity_keys(1.0)], "colourKeys": [[t, v[3]] for t, v in COLOUR_KEYS]}
