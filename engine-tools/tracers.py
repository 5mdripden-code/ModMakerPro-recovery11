"""Tracer flags for killfx build. No tracer flags: the XML is returned unchanged.

The streak edit is bullet_tracer only (pistols, SMGs and rifles). Stock
core.ypt fades that rule in and out and keeps it dim (emissive 15-16). When a
streak option is set, opacity is 1 on every colour key and emissive is an
absolute 456-457 times the glow slider. The picked colour is applied directly
(max channel = 1). Muzzle flash still uses hue. Length stays a multiplier of
the existing width/height key.

Thickness multiplies the streak width (whd x, stock 0.6) and Duration the
bullet_tracer emitter particle life (stock 0.05-0.07 s). Both count as streak
options, so they also set opacity 1 and the 456-457 emissive. The effect rule
(DurationMin/Max 0.1, IsShortLived 1) is left alone: the in-game test packs
decide whether a longer life still shows past the effect instance.

Smoke (bullet_tracer_smoke, Dec 10 2026 in-game findings): colour, glow (emissive), opacity and spawn rate
are separate flags. The stock smoke is lit (emissive 0.01-0.02) and spawns about 0.2 particles per shot, so a colour change alone is
not visible. Style (wave / name) only turns the random U flip off for lettering; the picture is swapped by the host.

Blend (--tracer-blend alpha, the app's Glow Off): the stock streak is additive (BlendSet 1, an RGB technique), so black
and dark colours add no light and cannot show. With the flag the streak is drawn the way this pack's own
bullet_tracer_smoke rule is drawn: its ShaderTechnique, BlendSet, ShaderTemplateTechniqueID and DiffuseMode are copied
onto bullet_tracer (normal blending, the texture's own alpha gives the shape). The colour is then written as picked
(not scaled to a full-brightness channel), so black is black.

Dark colours (the app sends --tracer-blend alpha for them whatever its Glow switch says): a colour whose brightest
channel is at most DARK_MAX_CHANNEL of 255 is "dark" (is_dark). Brightest channel, not luminance, because that is the
channel the additive path scales up to 1: pure blue #0000FF has a luminance of 0.07 and still glows as blue, while
navy #000080 would be scaled to that same full blue and lose what was picked. 128 takes in black and the usual dark
colours (navy, maroon, dark green, olive, teal, #808080) and none of the app's six swatches.
With normal blending a dark streak also gets a bolder baseline, because the stock streak is built for a glow: it is
0.6 wide and its superalpha (the shader's alpha multiplier over the particle's life) runs 0 -> 1 -> 0, so a black
line averages about half opacity and reads as a thin grey streak (filmed Dec 13, 03-black-noglow). The baseline is
width x DARK_WIDTH and superalpha held at DARK_SUPERALPHA. It is a baseline only: --tracer-thickness,
--tracer-duration and --tracer-length multiply on top exactly as for any colour, and smoke flags are untouched.
Every colour solid (ModMaker 1.7.6, Jay Dec 15 2026: "every colour draws solid and bright like black does now"; the app
no longer has a Glow switch and sends --tracer-blend alpha for every tracer of its 1.7 look). Up to 1.7.5 only a dark
colour got the bold baseline and a bright colour with --tracer-blend alpha kept the stock thin 0 -> 1 -> 0 streak (pure
white and the rainbow got the opaque part only). Now ANY streak drawn with --tracer-blend alpha gets the baseline: width x
DARK_WIDTH and superalpha DARK_SUPERALPHA, bright colours, white and RGB Cycle (--tracer-rgb shot) included. The one
exception is the standard rainbow (--tracer-rgb on): its streak emitter already draws it RGB_TRACER_EMITTER zoom 6 wide
(rig clip A), so it keeps its width and gets the opaque-for-life part only.

Rainbow (--tracer-rgb [on|shot], the app's RGB preset).
  on   = the FIRST version's recipe again (1.7.4 rgblook, Dec 13 2026: Jay picked rig clip A, run-20261213-121313
         nt-rgb-glowon, as the best-looking RGB; the second version, white colour keys over a painted cycle at stock width and
         life, filmed 62 % fewer saturated pixels with White start and 95 % fewer with Wave at 250 %). Four things together:
         1. the picture: the host swaps ptfx_bullet_tracer.dds for one whose tracer cell carries the whole hue wheel along
            the line (tracer_word.rainbow_dds). Start: Black (--tracer-rgb-start black) is clip A's picture byte for byte;
            Start: White (the engine's no-flag value; ModMaker sends black unless White is saved) is the same picture with a short WHITE band where the line leaves the gun
            (tracer_word.RGB_WHITE_BAND), so the gun end shows the key's own colour and never goes black.
         2. colour keys over the particle's life: RAINBOW (red, orange, yellow, green, sky blue, indigo, violet) on rgbaMin
            and the same list shifted one step on rgbaMax (each particle picks its own mix of the two). The key multiplies
            the picture, so the whole line changes colour OVER TIME. Every key has a channel at 0, so however strong the
            glow, the product can never wash out to white. KeyframeTime y is 0.
         3. it lasts and it is wide: the effect rule runs RGB_EFFECT_DURATION s at playback RGB_EFFECT_PLAYBACK, the streak
            emitter runs at playback / zoom RGB_TRACER_EMITTER (zoom 6: the wide line), the smoke emitter at
            RGB_SMOKE_EMITTER, and the particle lives RGB_LIFE s (stock 0.05-0.07).
         4. emissive RGB_EMISSIVE_BASE (15-20) times the glow value, softness RGB_SOFTNESS (stock 4).
         --tracer-rgb-start changes only the picture (the host's step); the XML is the same for both starts.
  shot = a random colour PER SHOT (the app's "RGB Cycle"). The picture stays the stock one. rgbaMin / rgbaMax get one key
         each (RGB_SHOT_MIN / RGB_SHOT_MAX, values outside 0-1 on purpose) and RGBAProportional is set to 1, so every
         particle (one per shot) draws ONE random number for all channels and its colour runs along the line from min to
         max: red, yellow, green or cyan, one channel always full, so no shot is dark (1.7.4; 1.7.3 used RGBAProportional 0
         with (2,-1,-1) / (-1,2,2): seven colours, but one shot in 27 invisible and one in 10 dim).
  Both: opacity 1, emissive RGB_EMISSIVE_BASE (15-20) times --tracer-glow. --tracer-color is ignored. --tracer-thickness
  and --tracer-length multiply the width / length; --tracer-duration multiplies the particle life ("on": RGB_LIFE, "shot":
  the stock life). With --tracer-blend alpha the streak is drawn with normal blending and held opaque for its life ("shot" is
  also widened x DARK_WIDTH like any colour; "on" keeps its zoom-6 width). The smoke
  rule's colours are not changed.
History of "on": first version (8c6f2c0, md5 8b570db4) = the recipe above with the black-start picture only (clip A);
second version (0508acb .. 1.7.3) = white keys, a white-start cycle painted along the line, stock effect / life / width
(it fixed A's black gun end but lost A's width, life and saturation); 1.7.4 = the first version again, with Start: White
painting the white gun band instead. Before the first version the flag wrote a red / green / blue 4-key cycle at emissive
456 (never filmed).
"""
from __future__ import annotations

import argparse
import re

TRACER_EMISSIVE_BASE = (456, 457)
TRACER_WIDTH_STOCK = 0.6            # bullet_tracer ptxu_Size whd x (both keys) in the stock core.ypt
TRACER_LIFE_STOCK = (0.05, 0.07)    # bullet_tracer ptxEmitterRule:m_particleLifeKFP x/y in the stock core.ypt
THICKNESS_RANGE = (0.03125, 4.0)   # 1.7.6: floor 0.03125 (was 0.25) for the app's Your word, whose slider runs % x 0.125 (tracer_ui.WORD_THICKNESS_SCALE)
DURATION_RANGE = (0.25, 8.0)
TRACER = "bullet_tracer"
TSMOKE = "bullet_tracer_smoke"
# Dark tracer colours. The same three numbers are in modmaker/tracer_ui.py and web/ui-kit/preview-sim/tracer-look-sim.js.
DARK_MAX_CHANNEL = 128              # of 255: a colour is dark when its brightest channel is at most this
DARK_WIDTH = 1.5                    # bold baseline: streak width multiplier (stock 0.6 -> 0.9), before --tracer-thickness
DARK_SUPERALPHA = 3.0               # bold baseline: superalpha held at this for the whole life (stock 0 -> 1 -> 0)
MUZZLE_FLASH = (
    "muz_pistol_flare", "muz_pistol_glow_lit", "muz_pistol_core_fp", "muz_pis_core_burst",
    "muz_pistol_glow_lit_fp", "muz_smg_glow_lit", "muz_smg_core", "muz_smg_flare_fp",
    "muz_smg_core_fp", "muz_smg_core_burst", "muz_assault_flare", "muz_assault_glow_lit_fp",
    "muz_shotgun_glow_lit", "muz_shotgun_core", "muz_shotgun_sparks",
)
# Rainbow (--tracer-rgb). The same numbers are in tools/tracer_word.py (CYCLE*), modmaker/tracer_ui.py (RGB_*) and
# web/ui-kit/preview-sim/tracer-look-sim.js; tests/test_174_tracer_presets.py fails if they drift apart.
RGB_MODES = ("on", "shot")          # on = the rainbow (keys over life x the hue-wheel picture); shot = a random colour per shot
# "on": the colour keys over the particle's life (rgbaMin; rgbaMax is the same list shifted one step). The values of rig clip A.
RAINBOW = ((1.0, 0.0, 0.0), (1.0, 0.501961, 0.0), (1.0, 1.0, 0.0), (0.0, 1.0, 0.0),
           (0.0, 0.627451, 1.0), (0.294118, 0.0, 1.0), (0.627451, 0.0, 1.0))
RAINBOW_NAMES = ("red", "orange", "yellow", "green", "sky blue", "indigo", "violet")
RGB_CYCLE = RAINBOW                 # old name
# RGB_START is THE start colour of the standard RGB tracer: the colour of the PICTURE's band where the line leaves the gun
# (tools/tracer_word.py RGB_WHITE_BAND paints it; the key over life multiplies it, so the gun end shows the key's colour).
# Its mirrors: tools/tracer_word.py CYCLE_START, modmaker/tracer_ui.py RGB_START, web/ui-kit/preview-sim/tracer-look-sim.js
# RGB_START and real-tracers/realtracers-model.js RGB_START (tests/test_174 compares them).
RGB_START = (1.0, 1.0, 1.0)
# The person's choice "Start: White | Black" (--tracer-rgb-start; the app's tracer-rgb-start). No flag = RGB_START, the white
# band. Black = no band: the hue wheel runs to the gun end, which is clip A's picture byte for byte; there the wheel's
# magenta / red end times a green or blue key is black, so A's gun end goes dark (with Glow Off a black wedge) for half the
# life. The XML is the same for both; only the host's picture differs.
RGB_STARTS = {"white": RGB_START, "black": (0.0, 0.0, 0.0)}
RGB_EFFECT_DURATION = 2.0           # "on": effect rule DurationMin/Max (stock 0.1)
RGB_EFFECT_PLAYBACK = 0.8           # "on": effect rule PlaybackRateScalarMin/Max (stock 1)
RGB_TRACER_EMITTER = (0.4, 6.0)     # "on": bullet_tracer event emitter playback, zoom (stock 1, 1): zoom 6 is the wide line
RGB_SMOKE_EMITTER = (1.5, 0.5)      # "on": bullet_tracer_smoke event emitter playback, zoom (stock 1, 1)
RGB_LIFE = (0.18117, 0.30195)       # "on": particle life before --tracer-duration (stock 0.05-0.07)
RGB_SOFTNESS = 6.0                  # "on": shader softness (stock 4)
# "shot" (RGB Cycle), 1.7.4: ONE random number per shot for all channels (RGBAProportional 1), so the colour runs along one
# line from rgbaMin to rgbaMax. Each channel is a steep ramp clamped to 0-1: green comes on at 25 %, red goes off at 50 %,
# blue comes on at 75 % of the way, so a shot is red, yellow, green or cyan (a quarter each under the glow; with Glow Off the
# short ramps also give orange, lime and spring green). Red is full up to 40 % and green is full from 35 %, so one channel is
# ALWAYS full: no invisible and no dim shot (1.7.3's per-channel keys (2,-1,-1) / (-1,2,2) with RGBAProportional 0 gave one
# invisible shot in 27, all three channels off, and one dim shot in 10). No per-channel key set can do that: three independent
# numbers can always all land low. Blue, purple and white are left out; a line through the colour cube can turn each
# channel on or off once, so it passes at most four corners, and these four are the bright ones.
RGB_SHOT_MIN = (5.0, -2.5, -7.5)    # "shot": rgbaMin key (alpha 1)
RGB_SHOT_MAX = (-5.0, 7.5, 2.5)     # "shot": rgbaMax key (alpha 1)
RGB_SHOT_PROPORTIONAL = "1"         # "shot": RGBAProportional (1 = one random number for every channel)
RGB_SHOT_NAMES = ("red", "yellow", "green", "cyan")
RGB_EMISSIVE_BASE = (15.0, 20.0)    # emissive at glow 1 (stock 15-16); filmed Dec 13: colours stay saturated at night
_COLOUR_HELP = 'colour must be #RRGGBB, "r,g,b" (0-255) or "r,g,b" floats 0-1 with a decimal point'
KV = re.compile(r'<KeyframeValue x="([^"]*)" y="([^"]*)" z="([^"]*)" w="([^"]*)" />')


def fmt(v):
    return f"{v:.6g}"


def parse_color(s):
    s = s.strip()
    if s.startswith("#") or re.fullmatch(r"[0-9a-fA-F]{6}", s):
        h = s.lstrip("#")
        if not re.fullmatch(r"[0-9a-fA-F]{6}", h):
            raise argparse.ArgumentTypeError(_COLOUR_HELP + f", got {s!r}")
        return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    toks = [x for x in re.split(r"[ ,;]+", s) if x]
    if len(toks) != 3:
        raise argparse.ArgumentTypeError(_COLOUR_HELP + f", got {s!r}")
    try:
        if any("." in x for x in toks):
            v = tuple(float(x) for x in toks)
            if not all(0.0 <= c <= 1.0 for c in v):
                raise ValueError
            return v
        v = tuple(int(x) for x in toks)
        if not all(0 <= c <= 255 for c in v):
            raise ValueError
        return tuple(c / 255 for c in v)
    except ValueError:
        raise argparse.ArgumentTypeError(_COLOUR_HELP + f" (each value in range), got {s!r}") from None


WORD_MAX = 16


def _word(s):
    t = s.strip()
    if not t:
        raise argparse.ArgumentTypeError("word is empty")
    if len(t) > WORD_MAX:
        raise argparse.ArgumentTypeError(f"word is {len(t)} characters, the limit is {WORD_MAX}")
    if any(not 32 <= ord(c) <= 126 for c in t):
        raise argparse.ArgumentTypeError("word may only use plain keyboard characters")
    return t


def _rng(lo, hi):
    def f(s):
        try:
            v = float(s)
        except ValueError:
            raise argparse.ArgumentTypeError(f"must be a number between {lo} and {hi}, got {s!r}") from None
        if not lo <= v <= hi:
            raise argparse.ArgumentTypeError(f"must be between {lo} and {hi}, got {s!r}")
        return v
    return f


def _dict_bounds(text, dict_tag):
    ds = text.index(f"<{dict_tag}>")
    de = text.index(f"</{dict_tag}>", ds)
    return ds, de


def _rule_span(text, name, dict_start, dict_end):
    i = text.index(f"<Name>{name}</Name>", dict_start)
    if i >= dict_end:
        raise ValueError(name)
    j = text.find("\n  <Item>", i)
    if j < 0 or j > dict_end:
        j = dict_end
    return i, j


def particle_rule(text, name, dict_tag="ParticleRuleDictionary"):
    """One rule inside a dictionary.

    Effect rules of the same name are earlier in core.ypt and have no colour
    keys. The streak lives in ParticleRuleDictionary. The export check uses
    this same span.
    """
    try:
        ds, de = _dict_bounds(text, dict_tag)
        i, j = _rule_span(text, name, ds, de)
    except ValueError:
        raise ValueError(name) from None
    return text[i:j]


def _kfp_region(seg, prop):
    token = f"<Name>{prop}</Name>"
    i = seg.find(token)
    if i < 0:
        return None
    k0 = seg.find("<Keyframes", i)
    if k0 < 0:
        return None
    if seg.startswith("<Keyframes />", k0) or seg.startswith("<Keyframes/>", k0):
        return None
    k1 = seg.find("</Keyframes>", k0)
    if k1 < 0:
        return None
    return k0, k1 + len("</Keyframes>")


def _sub_prop(seg, prop, fn):
    region = _kfp_region(seg, prop)
    if not region:
        return seg, False
    a, b = region
    block = seg[a:b]
    new = KV.sub(fn, block)
    return seg[:a] + new + seg[b:], new != block


def _set_prop_keys(seg, prop, keys, gaps=True):
    """Replace a property's keyframes. ``gaps`` False writes KeyframeTime y = 0 on every key (the rainbow pack's form)."""
    region = _kfp_region(seg, prop)
    if not region:
        return seg, False
    a, b = region
    items = []
    prev = None
    for t, rgba in keys:
        gap = "0" if prev is None or not gaps else f"{1 / (t - prev):.7g}"
        prev = t
        vals = " ".join(f'{c}="{fmt(v)}"' for c, v in zip("xyzw", rgba))
        items.append(
            "<Item>\n"
            f'      <KeyframeTime x="{fmt(t)}" y="{gap}" z="0" w="0" />\n'
            f"      <KeyframeValue {vals} />\n"
            "     </Item>"
        )
    block = "<Keyframes>\n     " + "\n     ".join(items) + "\n    </Keyframes>"
    return seg[:a] + block + seg[b:], True


def _edit_rule(text, dict_tag, rule, editor):
    try:
        ds, de = _dict_bounds(text, dict_tag)
        i, j = _rule_span(text, rule, ds, de)
    except ValueError:
        return text, False
    seg = text[i:j]
    new = editor(seg)
    if new == seg:
        return text, False
    return text[:i] + new + text[j:], True


def _absolute(rgb):
    peak = max(rgb)
    if peak <= 0:
        return (0.0, 0.0, 0.0)
    return tuple(c / peak for c in rgb)


def _hue(rgb, target):
    peak = max(rgb)
    dest = max(target) or 1.0
    scale = peak / dest
    return tuple(min(1.0, c * scale) for c in target)


def _kv(x, y, z, w):
    return f'<KeyframeValue x="{x}" y="{y}" z="{z}" w="{w}" />'


def rgb_mode(value):
    """None, "on" or "shot" from a --tracer-rgb value (True, the old store_true form, is "on")."""
    if value in (None, False, ""):
        return None
    return "shot" if value == "shot" else "on"


def rgb_start(value):
    """"white" or "black" from a --tracer-rgb-start value. None (no flag) and anything unknown is white, RGB_START."""
    return "black" if value == "black" else "white"


def rainbow_keys(shift=0, mode="on"):
    """[(time, (r, g, b, 1))] the colour keys --tracer-rgb writes. ``shift`` 0 is rgbaMin, 1 is rgbaMax.

    "on": the seven RAINBOW keys evenly spaced over the life; rgbaMax is the list shifted one step (it ends on red).
    "shot": one key each, RGB_SHOT_MIN / RGB_SHOT_MAX."""
    if mode == "shot":
        return [(0.0, (RGB_SHOT_MAX if shift else RGB_SHOT_MIN) + (1.0,))]
    n = len(RAINBOW)
    return [(i / (n - 1), RAINBOW[(i + shift) % n] + (1.0,)) for i in range(n)]


def key_rgb(life, mix=0.0):
    """"on": the colour key at ``life`` (0-1 of the particle's life) for a particle whose own mix between rgbaMin and
    rgbaMax is ``mix`` (0-1). Linear between keys, as the game reads them."""
    out = []
    for keys in (rainbow_keys(0), rainbow_keys(1)):
        t = min(1.0, max(0.0, life))
        for (t0, a), (t1, b) in zip(keys, keys[1:]):
            if t <= t1:
                f = (t - t0) / (t1 - t0)
                out.append(tuple(a[c] + (b[c] - a[c]) * f for c in range(3)))
                break
    lo, hi = out
    return tuple(lo[c] + (hi[c] - lo[c]) * mix for c in range(3))


def shot_colour(rand):
    """The colour a "shot" particle gets, after the 0-1 clamp. ``rand`` is the particle's random number 0-1 (RGBAProportional
    1: one number for every channel). Three numbers (the 1.7.3 per-channel reading) are accepted only if they are equal."""
    if isinstance(rand, (tuple, list)):
        if len(set(rand)) != 1:
            raise ValueError("RGB Cycle draws ONE random number per shot (RGBAProportional 1)")
        rand = rand[0]
    return tuple(min(1.0, max(0.0, lo + (hi - lo) * rand)) for lo, hi in zip(RGB_SHOT_MIN, RGB_SHOT_MAX))


def _flag(seg, tag, value):
    """Set a <Tag value="..."/> of the Colour behaviour. Returns (rule, found)."""
    new = re.sub(rf'<{tag} value="[^"]*" />', f'<{tag} value="{value}" />', seg, count=1)
    return new, re.search(rf'<{tag} value="[^"]*" />', seg) is not None


def colour_flags(seg):
    """{"RGBAMaxEnable": "1", "RGBAProportional": "1", "RGBCanTint": "0"} as the rule holds them."""
    return {tag: m.group(1) for tag in ("RGBAMaxEnable", "RGBAProportional", "RGBCanTint")
            for m in [re.search(rf'<{tag} value="([^"]*)" />', seg)] if m}


def _shader_var(name):
    return re.compile(r"(<Name>" + re.escape(name) + r"</Name>(?:(?!</Item>).)*?)(<Items>.*?</Items>|<Items />)", re.S)


def _set_shader_var(seg, name, value):
    """Hold a shader variable at one value for the whole life. Returns (rule, found)."""
    m = _shader_var(name).search(seg)
    if m is None:
        return seg, False
    pad = re.search(r"\n([ \t]*)$", seg[:m.start(2)])
    pad = pad.group(1) if pad else "     "
    items = ("<Items>\n" + pad + " <Item>\n" + pad + '  <Unknown0 value="0" />\n' + pad + '  <Unknown4 value="0" />\n'
             + pad + f'  <Unknown10 value="{fmt(value)}" />\n' + pad + " </Item>\n" + pad + "</Items>")
    return seg[:m.start(2)] + items + seg[m.end(2):], True


def shader_var_keys(seg, name):
    """[(time, value)] of a shader variable of the rule, or None when the rule has none."""
    m = _shader_var(name).search(seg)
    if m is None:
        return None
    return [(float(t), float(v)) for t, v in re.findall(
        r'<Unknown0 value="([^"]*)" />\s*<Unknown4 value="[^"]*" />\s*<Unknown10 value="([^"]*)" />', m.group(2))]


def _tag(seg, tag, value, count=1):
    return re.sub(rf'<{tag} value="[^"]*" />', f'<{tag} value="{fmt(value)}" />', seg, count=count)


def _rainbow_effect(seg):
    """Effect rule bullet_tracer ("on"): the rainbow's duration, playback and per-emitter playback / zoom."""
    cut = seg.find("<EventEmitters>")
    if cut < 0:
        return seg
    head, rest = seg[:cut], seg[cut:]
    for tag in ("DurationMin", "DurationMax"):
        head = _tag(head, tag, RGB_EFFECT_DURATION)
    for tag in ("PlaybackRateScalarMin", "PlaybackRateScalarMax"):
        head = _tag(head, tag, RGB_EFFECT_PLAYBACK)
    head = _tag(head, "ColourTintMaxEnable", 1)
    for name, (playback, zoom) in ((TRACER, RGB_TRACER_EMITTER), (TSMOKE, RGB_SMOKE_EMITTER)):
        i = rest.find(f"<EmitterRule>{name}</EmitterRule>")
        if i < 0:
            continue
        j = rest.find("<EvolutionList>", i)
        j = len(rest) if j < 0 else j
        item = rest[i:j]
        for tag, value in (("PlaybackRateScalarMin", playback), ("PlaybackRateScalarMax", playback),
                           ("ZoomScalarMin", zoom), ("ZoomScalarMax", zoom)):
            item = _tag(item, tag, value)
        rest = rest[:i] + item + rest[j:]
    return head + rest


def _rainbow_life(seg):
    """Emitter rule ("on"): the rainbow's particle life (before --tracer-duration). z/w stay."""
    def life(m):
        return _kv(fmt(RGB_LIFE[0]), fmt(RGB_LIFE[1]), m.group(3), m.group(4))

    return _sub_prop(seg, "ptxEmitterRule:m_particleLifeKFP", life)[0]


def effect_values(xml):
    """What the bullet_tracer effect rule holds: {"duration", "playback", "tracer": (playback, zoom), "smoke": (...)}; {} when missing."""
    try:
        seg = particle_rule(xml, TRACER, "EffectRuleDictionary")
    except ValueError:
        return {}
    def num(text, tag):
        m = re.search(rf'<{tag} value="([^"]*)" />', text)
        return float(m.group(1)) if m else None
    cut = seg.find("<EventEmitters>")
    head, rest = (seg, "") if cut < 0 else (seg[:cut], seg[cut:])
    out = {"duration": num(head, "DurationMin"), "playback": num(head, "PlaybackRateScalarMin")}
    for key, name in (("tracer", TRACER), ("smoke", TSMOKE)):
        i = rest.find(f"<EmitterRule>{name}</EmitterRule>")
        if i >= 0:
            out[key] = (num(rest[i:], "PlaybackRateScalarMin"), num(rest[i:], "ZoomScalarMin"))
    return out


def _streak(seg, colour, glow, length, rgb, thickness=None, start=None):
    notes = []
    if rgb == "shot":
        for prop, shift in (("ptxu_Colour:m_rgbaMinKFP", 0), ("ptxu_Colour:m_rgbaMaxKFP", 1)):
            seg, _hit = _set_prop_keys(seg, prop, rainbow_keys(shift, "shot"), gaps=False)
        seg, f1 = _flag(seg, "RGBAMaxEnable", "1")
        seg, f2 = _flag(seg, "RGBAProportional", RGB_SHOT_PROPORTIONAL)
        notes.append("bullet_tracer: random colour per shot (" + ", ".join(RGB_SHOT_NAMES) + "), rgbaMin ("
                     + ", ".join(fmt(c) for c in RGB_SHOT_MIN) + ") rgbaMax (" + ", ".join(fmt(c) for c in RGB_SHOT_MAX)
                     + "), opacity 1"
                     + (", RGBAProportional 1 (one random number per shot, never dark)" if f1 and f2 else ", RGBAProportional not found"))
    elif rgb:
        for prop, shift in (("ptxu_Colour:m_rgbaMinKFP", 0), ("ptxu_Colour:m_rgbaMaxKFP", 1)):
            seg, _hit = _set_prop_keys(seg, prop, rainbow_keys(shift), gaps=False)
        seg, soft = _set_shader_var(seg, "softness", RGB_SOFTNESS)
        notes.append("bullet_tracer: rainbow, 7 colour keys over the particle's life, opacity 1"
                     + (f", softness {fmt(RGB_SOFTNESS)}" if soft else ""))
        if start is not None:
            notes.append(f"bullet_tracer: rainbow start {rgb_start(start)} (the host's picture; the keys are the same)")
    elif colour is not None:
        rgb_s = [fmt(c) for c in colour]

        def paint(m, rgb_s=rgb_s):
            return _kv(rgb_s[0], rgb_s[1], rgb_s[2], "1")

        for prop in ("ptxu_Colour:m_rgbaMinKFP", "ptxu_Colour:m_rgbaMaxKFP"):
            seg, _hit = _sub_prop(seg, prop, paint)
        notes.append(f"bullet_tracer: colour ({', '.join(rgb_s)}), opacity 1")
    else:
        def opaque(m):
            return _kv(m.group(1), m.group(2), m.group(3), "1")

        for prop in ("ptxu_Colour:m_rgbaMinKFP", "ptxu_Colour:m_rgbaMaxKFP"):
            seg, _hit = _sub_prop(seg, prop, opaque)
        notes.append("bullet_tracer: opacity 1")
    base = RGB_EMISSIVE_BASE if rgb else TRACER_EMISSIVE_BASE
    ex, ey = (fmt(base[0] * glow), fmt(base[1] * glow))

    def emi(m, ex=ex, ey=ey):
        return _kv(ex, ey, m.group(3), m.group(4))

    seg, _hit = _sub_prop(seg, "ptxu_Colour:m_emissiveIntensityKFP", emi)
    notes.append(f"bullet_tracer: emissive {ex}-{ey} (base {fmt(base[0])}-{fmt(base[1])} x glow {fmt(glow)})")
    if length is not None and length != 1:

        def whd(m, length=length):
            return _kv(m.group(1), fmt(float(m.group(2)) * length), m.group(3), m.group(4))

        for prop in ("ptxu_Size:m_whdMinKFP", "ptxu_Size:m_whdMaxKFP"):
            seg, _hit = _sub_prop(seg, prop, whd)
        notes.append(f"bullet_tracer: length x{fmt(length)}")
    if thickness is not None and thickness != 1:

        def wide(m, thickness=thickness):
            return _kv(fmt(float(m.group(1)) * thickness), m.group(2), m.group(3), m.group(4))

        for prop in ("ptxu_Size:m_whdMinKFP", "ptxu_Size:m_whdMaxKFP"):
            seg, _hit = _sub_prop(seg, prop, wide)
        notes.append(f"bullet_tracer: thickness x{fmt(thickness)}")
    return seg, notes


BLEND_FIELDS = ("ShaderTechnique", "BlendSet", "ShaderTemplateTechniqueID", "DiffuseMode")
BLEND_ALPHA = "0"                   # BlendSet 0 = normal blending (the smoke rule); 1 = additive (the stock streak)


def blend_head(seg):
    """{field: its XML text} for the draw settings at the top of a particle rule (before its behaviours)."""
    end = seg.find("<AllBehaviours>")
    head = seg if end < 0 else seg[:end]
    out = {}
    for tag in BLEND_FIELDS:
        m = re.search(rf'<{tag}>[^<]*</{tag}>|<{tag} value="[^"]*" />', head)
        if m:
            out[tag] = m.group(0)
    return out


def blend_set(seg):
    m = re.search(r'<BlendSet value="([^"]*)" />', blend_head(seg).get("BlendSet", ""))
    return m.group(1) if m else None


def _alpha_blend(seg, donor):
    """Give the streak the donor rule's draw settings. Returns (rule, notes); unchanged when the donor can't give them."""
    want, have = blend_head(donor), blend_head(seg)
    missing = [t for t in BLEND_FIELDS if t not in want or t not in have]
    if missing:
        return seg, ["bullet_tracer: blend not changed (" + ", ".join(missing) + " not found)"]
    if blend_set(donor) != BLEND_ALPHA:
        return seg, [f"bullet_tracer: blend not changed (bullet_tracer_smoke is BlendSet {blend_set(donor)}, not {BLEND_ALPHA})"]
    end = seg.find("<AllBehaviours>")
    head, rest = (seg, "") if end < 0 else (seg[:end], seg[end:])
    for tag in BLEND_FIELDS:
        head = head.replace(have[tag], want[tag], 1)
    tech = re.sub(r"<[^>]*>", "", want["ShaderTechnique"])
    return head + rest, [f"bullet_tracer: normal blending like bullet_tracer_smoke ({tech}, BlendSet {BLEND_ALPHA}), glow off"]


def is_dark(rgb):
    """True for a colour (0-1 floats) whose brightest channel is at most DARK_MAX_CHANNEL of 255."""
    return max(rgb) * 255.0 <= DARK_MAX_CHANNEL + 1e-6


def is_white(rgb):
    """True for pure white (#FFFFFF, the app's White preset)."""
    return min(rgb) * 255.0 >= 254.5


_SUPERALPHA = re.compile(r"(<Name>superalpha</Name>(?:(?!</Item>).)*?)(<Items>.*?</Items>|<Items />)", re.S)


def blended_alpha(seg):
    """True when the rule draws with normal blending (BlendSet 0)."""
    return blend_set(seg) == BLEND_ALPHA


def _bold(seg, what="dark colour", widen=True):
    """The baseline on a normally blended streak: opaque for its whole life, and wider (1.7.6: every colour).

    ``widen`` False is the standard rainbow's form (it is already zoom 6 wide): superalpha only, its own width."""
    notes = []
    if widen:
        def wide(m):
            return _kv(fmt(float(m.group(1)) * DARK_WIDTH), m.group(2), m.group(3), m.group(4))

        for prop in ("ptxu_Size:m_whdMinKFP", "ptxu_Size:m_whdMaxKFP"):
            seg, _hit = _sub_prop(seg, prop, wide)
        notes.append(f"bullet_tracer: {what}, bold baseline width x{fmt(DARK_WIDTH)}")
    seg, found = _set_shader_var(seg, "superalpha", DARK_SUPERALPHA)
    if not found:
        notes.append(f"bullet_tracer: {what}, superalpha not found (opacity over life not changed)")
        return seg, notes
    notes.append(f"bullet_tracer: {what}, superalpha {fmt(DARK_SUPERALPHA)} for the whole life")
    return seg, notes


def superalpha_keys(seg):
    """[(time, value)] of the rule's superalpha shader variable, or None when the rule has none."""
    return shader_var_keys(seg, "superalpha")


def _duration(seg, duration):
    """Emitter rule: particle life x/y times ``duration``. z/w (the random spread keys) stay."""
    def life(m, duration=duration):
        return _kv(fmt(float(m.group(1)) * duration), fmt(float(m.group(2)) * duration), m.group(3), m.group(4))

    seg, _hit = _sub_prop(seg, "ptxEmitterRule:m_particleLifeKFP", life)
    return seg


def _muzzle(seg, off, size, colour):
    if off:
        def black(m):
            return _kv("0", "0", "0", "0")

        for prop in ("ptxu_Colour:m_rgbaMinKFP", "ptxu_Colour:m_rgbaMaxKFP", "ptxu_Colour:m_emissiveIntensityKFP"):
            seg, _hit = _sub_prop(seg, prop, black)
        return seg
    if size is not None and size != 1:

        def grow(m, size=size):
            return _kv(fmt(float(m.group(1)) * size), fmt(float(m.group(2)) * size), m.group(3), m.group(4))

        for prop in ("ptxu_Size:m_whdMinKFP", "ptxu_Size:m_whdMaxKFP"):
            seg, _hit = _sub_prop(seg, prop, grow)
    if colour is not None:

        def paint(m, colour=colour):
            r, g, b = _hue((float(m.group(1)), float(m.group(2)), float(m.group(3))), colour)
            return _kv(fmt(r), fmt(g), fmt(b), m.group(4))

        for prop in ("ptxu_Colour:m_rgbaMinKFP", "ptxu_Colour:m_rgbaMaxKFP"):
            seg, _hit = _sub_prop(seg, prop, paint)
    return seg


def _smoke_alpha(seg, fn):
    for prop in ("ptxu_Colour:m_rgbaMinKFP", "ptxu_Colour:m_rgbaMaxKFP"):
        seg, _hit = _sub_prop(seg, prop, fn)
    return seg


def _hide_line(seg):
    """Plain smoke: the coloured streak is off. Smoke (bullet_tracer_smoke) is not touched."""
    def zero(m):
        return _kv("0", "0", "0", "0")

    for prop in ("ptxu_Colour:m_rgbaMinKFP", "ptxu_Colour:m_rgbaMaxKFP", "ptxu_Colour:m_emissiveIntensityKFP"):
        seg, _hit = _sub_prop(seg, prop, zero)
    return seg, ["bullet_tracer: plain smoke, coloured line off"]


def _any_set(a):
    if getattr(a, "tracer_rgb", False):
        return True
    for name in (
        "tracer_color", "tracer_glow", "tracer_length", "tracer_thickness", "tracer_duration", "tracer_muzzle_flash", "tracer_muzzle_size",
        "tracer_muzzle_color", "tracer_smoke", "tracer_smoke_amount", "tracer_plain_smoke", "tracer_smoke_color",
        "tracer_smoke_glow", "tracer_smoke_opacity", "tracer_smoke_spawn", "tracer_style", "tracer_word", "tracer_blend",
    ):
        if getattr(a, name, None) is not None:
            return True
    return False


def _streak_requested(a):
    if getattr(a, "tracer_rgb", False):
        return True
    return any(getattr(a, name, None) is not None
               for name in ("tracer_color", "tracer_glow", "tracer_length", "tracer_thickness", "tracer_duration", "tracer_blend"))


def apply(xml, a, log):
    """Apply tracer flags. With none set, return the same string."""
    if not _any_set(a):
        return xml
    alpha = getattr(a, "tracer_blend", None) == "alpha"
    rgb = rgb_mode(getattr(a, "tracer_rgb", None))
    if rgb:
        colour = None
    else:
        colour = getattr(a, "tracer_color", None)
        if colour is not None and not alpha:
            colour = _absolute(colour)       # additive: the brightest channel is 1. Normal blending keeps the picked colour.
    style = getattr(a, "tracer_style", None)
    if getattr(a, "tracer_word", None):
        style = "name"
    if style in ("wave", "name"):
        # The picture itself (ptfx_bullet_tracer.dds, see packaging/assets/tracer-styles) is swapped by the host in the template
        # root. "name" is lettering: stop the random U flip or half the shots read mirrored.
        def no_flip(seg):
            new = re.sub(r'<FlipChanceU value="[^"]*" />', '<FlipChanceU value="0" />', seg, count=1)
            log.append("bullet_tracer: style name, FlipChanceU 0" if new != seg else "bullet_tracer: style name, FlipChanceU already 0")
            return new

        if style == "name":
            xml, _hit = _edit_rule(xml, "ParticleRuleDictionary", TRACER, no_flip)
    plain = getattr(a, "tracer_plain_smoke", None) == "on"
    if plain:
        def hide(seg):
            new, notes = _hide_line(seg)
            log.extend(notes)
            return new

        xml, hit = _edit_rule(xml, "ParticleRuleDictionary", TRACER, hide)
        if not hit:
            log.append("bullet_tracer: rule missing, plain smoke not applied")
    elif _streak_requested(a):
        glow = getattr(a, "tracer_glow", None)
        if glow is None:
            glow = 1.0
        length = getattr(a, "tracer_length", None)
        thickness = getattr(a, "tracer_thickness", None)

        def edit(seg, colour=colour, glow=glow, length=length, rgb=rgb, thickness=thickness):
            new, notes = _streak(seg, colour, glow, length, rgb, thickness, getattr(a, "tracer_rgb_start", None))
            log.extend(notes)
            return new

        xml, hit = _edit_rule(xml, "ParticleRuleDictionary", TRACER, edit)
        if not hit:
            log.append("bullet_tracer: rule missing, streak not changed")
        if alpha:
            try:
                donor = particle_rule(xml, TSMOKE)
            except ValueError:
                donor = None
            if donor is None:
                log.append("bullet_tracer: blend not changed (bullet_tracer_smoke rule missing)")
            else:
                def blend(seg, donor=donor):
                    new, notes = _alpha_blend(seg, donor)
                    log.extend(notes)
                    return new

                xml, _hit = _edit_rule(xml, "ParticleRuleDictionary", TRACER, blend)
                # 1.7.6: every normally blended streak gets the bold baseline (width x DARK_WIDTH, superalpha held), and
                # only once it really is normally blended. The standard rainbow keeps its own zoom-6 width: opaque part only.
                dark = colour is not None and is_dark(colour)
                widen = rgb != "on"
                what = ("dark colour" if dark else "random colour per shot" if rgb == "shot" else "rainbow" if rgb
                        else "white" if colour is not None and is_white(colour) else "colour")

                def bold(seg, widen=widen, what=what):
                    if not blended_alpha(seg):
                        return seg
                    new, notes = _bold(seg, what, widen=widen)
                    log.extend(notes)
                    return new

                xml, _hit = _edit_rule(xml, "ParticleRuleDictionary", TRACER, bold)
        if rgb == "on" and hit:
            xml, ehit = _edit_rule(xml, "EffectRuleDictionary", TRACER, _rainbow_effect)
            log.append(f"bullet_tracer: rainbow, effect {fmt(RGB_EFFECT_DURATION)} s at playback {fmt(RGB_EFFECT_PLAYBACK)}, "
                       f"streak emitter playback {fmt(RGB_TRACER_EMITTER[0])} zoom {fmt(RGB_TRACER_EMITTER[1])}, "
                       f"smoke emitter playback {fmt(RGB_SMOKE_EMITTER[0])} zoom {fmt(RGB_SMOKE_EMITTER[1])}" if ehit
                       else "bullet_tracer: effect rule missing, rainbow duration and zoom not set")
            xml, lhit = _edit_rule(xml, "EmitterRuleDictionary", TRACER, _rainbow_life)
            log.append(f"bullet_tracer: rainbow, particle life {fmt(RGB_LIFE[0])}-{fmt(RGB_LIFE[1])} s" if lhit
                       else "bullet_tracer: emitter rule missing, rainbow particle life not set")
        duration = getattr(a, "tracer_duration", None)
        if duration is not None and duration != 1:
            xml, hit = _edit_rule(xml, "EmitterRuleDictionary", TRACER, lambda seg: _duration(seg, duration))
            log.append(f"bullet_tracer: duration x{fmt(duration)} (particle life)" if hit
                       else "bullet_tracer: emitter rule missing, duration not changed")
    flash = getattr(a, "tracer_muzzle_flash", None)
    size = getattr(a, "tracer_muzzle_size", None)
    muzzle_colour = getattr(a, "tracer_muzzle_color", None)
    if flash == "off":
        size = muzzle_colour = None
    if flash == "off" or (size is not None and size != 1) or muzzle_colour is not None:
        for name in MUZZLE_FLASH:

            def edit_m(seg, flash=flash, size=size, muzzle_colour=muzzle_colour):
                return _muzzle(seg, flash == "off", size, muzzle_colour)

            xml, hit = _edit_rule(xml, "ParticleRuleDictionary", name, edit_m)
            if hit:
                log.append(f"{name}: muzzle flash")
    smoke_colour = getattr(a, "tracer_smoke_color", None)
    if smoke_colour is not None and getattr(a, "tracer_smoke", None) != "off":
        def tint(m, smoke_colour=smoke_colour):
            return _kv(fmt(smoke_colour[0]), fmt(smoke_colour[1]), fmt(smoke_colour[2]), m.group(4))

        xml, hit = _edit_rule(xml, "ParticleRuleDictionary", TSMOKE, lambda seg: _smoke_alpha(seg, tint))
        if hit:
            log.append("bullet_tracer_smoke: colour (" + ", ".join(fmt(c) for c in smoke_colour) + ")")
    smoke_glow = getattr(a, "tracer_smoke_glow", None)
    if smoke_glow is not None and getattr(a, "tracer_smoke", None) != "off":
        def lit(m, smoke_glow=smoke_glow):
            return _kv(fmt(smoke_glow), fmt(smoke_glow), m.group(3), m.group(4))

        xml, hit = _edit_rule(
            xml, "ParticleRuleDictionary", TSMOKE,
            lambda seg: _sub_prop(seg, "ptxu_Colour:m_emissiveIntensityKFP", lit)[0],
        )
        if hit:
            log.append(f"bullet_tracer_smoke: emissive {fmt(smoke_glow)} (stock 0.01-0.02)")
    smoke_opacity = getattr(a, "tracer_smoke_opacity", None)
    if smoke_opacity is not None and smoke_opacity != 1 and getattr(a, "tracer_smoke", None) != "off":
        def solid(m, smoke_opacity=smoke_opacity):
            return _kv(m.group(1), m.group(2), m.group(3), fmt(min(1.0, float(m.group(4)) * smoke_opacity)))

        xml, hit = _edit_rule(xml, "ParticleRuleDictionary", TSMOKE, lambda seg: _smoke_alpha(seg, solid))
        if hit:
            log.append(f"bullet_tracer_smoke: opacity x{fmt(smoke_opacity)} (capped at 1)")
    smoke_spawn = getattr(a, "tracer_smoke_spawn", None)
    if smoke_spawn is not None and smoke_spawn != 1 and getattr(a, "tracer_smoke", None) != "off":
        def more(m, smoke_spawn=smoke_spawn):
            return _kv(fmt(float(m.group(1)) * smoke_spawn), fmt(float(m.group(2)) * smoke_spawn), m.group(3), m.group(4))

        xml, hit = _edit_rule(
            xml, "EmitterRuleDictionary", TSMOKE,
            lambda seg: _sub_prop(seg, "ptxEmitterRule:m_spawnRateOverTimeKFP", more)[0],
        )
        if hit:
            log.append(f"bullet_tracer_smoke: spawn rate x{fmt(smoke_spawn)} (stock 2/s over a 0.1 s one-shot)")
    smoke = getattr(a, "tracer_smoke", None)
    amount = getattr(a, "tracer_smoke_amount", None)
    if smoke == "off":
        amount = None

        def zero(m):
            return _kv(m.group(1), m.group(2), m.group(3), "0")

        xml, hit = _edit_rule(xml, "ParticleRuleDictionary", TSMOKE, lambda seg: _smoke_alpha(seg, zero))
        if hit:
            log.append("bullet_tracer_smoke: off")
    elif amount is not None and amount != 1:

        def scale(m, amount=amount):
            return _kv(m.group(1), m.group(2), m.group(3), fmt(min(1.0, float(m.group(4)) * amount)))

        xml, hit = _edit_rule(xml, "ParticleRuleDictionary", TSMOKE, lambda seg: _smoke_alpha(seg, scale))
        if hit:
            log.append(f"bullet_tracer_smoke: amount x{fmt(amount)}")
        if amount > 1:

            def spawn(m, amount=amount):
                return _kv(fmt(float(m.group(1)) * amount), fmt(float(m.group(2)) * amount), m.group(3), m.group(4))

            xml, hit = _edit_rule(
                xml, "EmitterRuleDictionary", TSMOKE,
                lambda seg: _sub_prop(seg, "ptxEmitterRule:m_spawnRateOverTimeKFP", spawn)[0],
            )
            if hit:
                log.append(f"bullet_tracer_smoke: spawn x{fmt(amount)}")
    return xml


def add_args(b):
    b.add_argument(
        "--tracer-color", type=parse_color, default=None,
        help="tracer colour, applied directly (max channel = 1). Sets bullet_tracer opacity to 1 and emissive to 456-457 at glow 1. Pistols, SMGs and rifles.",
    )
    b.add_argument(
        "--tracer-glow", type=_rng(0.0, 3.0), default=None,
        help="tracer glow 0-3. 1 = the shipped brightness (emissive 456-457, absolute, not a multiple of the stock 15-16). 0 = no glow. Also sets opacity to 1. The app's 0-100%% slider maps 100%% onto 1.",
    )
    b.add_argument(
        "--tracer-length", type=_rng(0.25, 4.0), default=None,
        help="tracer length multiplier of the existing streak (whd y, stock 500). Also sets opacity to 1 and emissive to 456-457.",
    )
    b.add_argument(
        "--tracer-thickness", type=_rng(*THICKNESS_RANGE), default=None,
        help="tracer thickness multiplier 0.03125-4 (the app offers 25-400%%, and for Your word 25-400%% x 0.125 = 0.03125-0.5) of the streak width (whd x, stock 0.6). Also sets opacity to 1 and emissive to 456-457.",
    )
    b.add_argument(
        "--tracer-duration", type=_rng(*DURATION_RANGE), default=None,
        help="tracer duration multiplier 0.25-8 of the bullet_tracer particle life (stock 0.05-0.07 s). Also sets opacity to 1 and emissive to 456-457.",
    )
    b.add_argument(
        "--tracer-blend", choices=("alpha",), default=None,
        help="alpha = glow off: bullet_tracer is drawn with normal blending, with the draw settings of this pack's bullet_tracer_smoke rule (ShaderTechnique, BlendSet, ShaderTemplateTechniqueID, DiffuseMode), and --tracer-color is written as picked, so black and dark colours show. Also sets opacity to 1. Not set = the stock additive streak. The streak also gets a solid, bolder baseline (every colour, ModMaker 1.7.6): width x1.5 and superalpha 3 for its whole life; thickness, duration and length still multiply on top. --tracer-rgb on (the rainbow, already zoom 6 wide) gets superalpha 3 only.",
    )
    b.add_argument(
        "--tracer-smoke-color", type=parse_color, default=None,
        help="colour of the grey smoke trail (bullet_tracer_smoke ptxu_Colour rgb); the smoke keeps its own opacity.",
    )
    b.add_argument(
        "--tracer-style", choices=("line", "wave", "name"), default=None,
        help="line = stock picture. wave / name = the host swapped ptfx_bullet_tracer.dds for the wave or lettering picture; name also turns the random U flip off so the letters never mirror. The picture is tinted by --tracer-color; use a low --tracer-glow (0.003-0.03) so the tint shows.",
    )
    b.add_argument(
        "--tracer-word", type=_word, default=None, metavar="TEXT",
        help="typed word in the tracer line, 1-16 plain characters (the host renders it with tools/tracer_word.py into ptfx_bullet_tracer.dds in the template root; this flag turns the random U flip off so the letters never mirror). White picture: --tracer-color tints it, use a low --tracer-glow.",
    )
    b.add_argument(
        "--tracer-smoke-glow", type=_rng(0.0, 60.0), default=None,
        help="tracer smoke emissive (stock 0.01-0.02, so the smoke is lit by the scene and nearly black at night). Raise to make the colour show.",
    )
    b.add_argument(
        "--tracer-smoke-opacity", type=_rng(0.1, 5.0), default=None,
        help="tracer smoke opacity multiplier 0.1-5 on every alpha key (capped at 1).",
    )
    b.add_argument(
        "--tracer-smoke-spawn", type=_rng(0.1, 100.0), default=None,
        help="tracer smoke spawn-rate multiplier 0.1-100 (stock 2/s on a 0.1 s one-shot emitter: about 0.2 particles per shot).",
    )
    b.add_argument(
        "--tracer-rgb", nargs="?", const="on", choices=RGB_MODES, default=None,
        help="rainbow tracer. on (or no value) = seven colour keys over the particle's life (red, orange, yellow, green, sky blue, indigo, violet; the max list is shifted one step), softness 6, particle life 0.18-0.30 s, the effect lasts 2 s at playback 0.8, the streak emitter runs at playback 0.4 zoom 6 and the smoke emitter at playback 1.5 zoom 0.5; the host swaps ptfx_bullet_tracer.dds for the rainbow picture (the hue wheel along the line). shot = a random colour per shot: one rgbaMin and one rgbaMax key and RGBAProportional 1, so each shot is one colour (red, yellow, green or cyan); the picture stays stock. Both: opacity 1, emissive 15-20 x --tracer-glow. --tracer-color is ignored; thickness, duration and length multiply on top. Pistols, SMGs and rifles.",
    )
    b.add_argument(
        "--tracer-rgb-start", choices=tuple(RGB_STARTS), default=None,
        help="start of the --tracer-rgb on rainbow, where the line leaves the gun, named in the log: black = no band, the first RGB version's picture (rig clip A; ModMaker sends it for a design with no start saved); white = the host paints a short white band at the gun end of the rainbow picture, so the gun end shows the key's own colour. The XML is the same for both and for no flag. Ignored without --tracer-rgb on (shot has no start colour).",
    )
    b.add_argument("--tracer-muzzle-flash", choices=("on", "off"), default=None, help="muzzle flash on or off. Off does not change bullet_tracer.")
    b.add_argument("--tracer-muzzle-size", type=_rng(0.25, 3.0), default=None, help="muzzle flash size multiplier 0.25-3. Does not change bullet_tracer.")
    b.add_argument("--tracer-muzzle-color", type=parse_color, default=None, help="muzzle flash colour (hue). Does not change bullet_tracer.")
    b.add_argument("--tracer-smoke", choices=("on", "off"), default=None, help="tracer smoke on or off. Off does not change bullet_tracer.")
    b.add_argument("--tracer-smoke-amount", type=_rng(0.1, 3.0), default=None, help="tracer smoke amount 0.1-3. Does not change bullet_tracer.")
    b.add_argument(
        "--tracer-plain-smoke", choices=("on", "off"), default=None,
        help="on = smoke only: bullet_tracer colour and glow are cleared so the coloured line is gone. Smoke is unchanged. off is not sent.",
    )
