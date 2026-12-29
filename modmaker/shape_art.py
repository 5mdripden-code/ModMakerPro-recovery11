"""Opt-in shape and curve edits on effects that already exist.

Defaults match the controls from before these options, so an older design exports
as it did. Nothing here adds an emitter or a mesh. A field the template does not
have is skipped.

Brief flash, a short smoke life, upward acceleration, a shrinking smoke size,
a name-tag grow-in, and an N-key colour palette with an optional near-black blink
are ordinary controls.

A starburst for sparks and a shaded sphere for marbles are our own drawings.
Packing those drawings is behind ``MODMAKER_SHAPE_ART`` (settings ``devFlags.shape_art``)
and that switch is off unless turned on. The preview can draw the same files when
the switch is on.
"""
from __future__ import annotations

import math
import os
import re
import struct
from typing import Any, Dict, List, Optional, Sequence, Tuple

FLAG_ENV = "MODMAKER_SHAPE_ART"
FLAG_SETTING = "shape_art"
RC_DEFAULT = False

BLINK_RGB = 0.04
ART_PX = 128
STAR_TEX = "ptfx_sp_shape_star"
SPHERE_TEX = "ptfx_sp_shape_sphere"
STAR_PNG = ("shapes", "particles", "starburst.png")
SPHERE_PNG = ("shapes", "particles", "shaded-sphere.png")

FLASH_LIFE = (0.06, 0.14)
FLASH_SIZE = 0.18
SMOKE_LIFE = (0.25, 0.55)
LIFE_KFP = "ptxEmitterRule:m_particleLifeKFP"
SIZE_MIN = "ptxu_Size:m_whdMinKFP"
SIZE_MAX = "ptxu_Size:m_whdMaxKFP"
ACCEL = ("ptxu_Acceleration:m_xyzMinKFP", "ptxu_Acceleration:m_xyzMaxKFP")
RGBA = ("ptxu_Colour:m_rgbaMinKFP", "ptxu_Colour:m_rgbaMaxKFP")
EMISSIVE = "ptxu_Colour:m_emissiveIntensityKFP"


def art_on() -> bool:
    """True only when the art switch is explicitly on. Unset stays off."""
    env = os.environ.get(FLAG_ENV, "").strip().lower()
    if env in ("1", "on", "true", "yes"):
        return True
    if env in ("0", "off", "false", "no"):
        return False
    try:
        from modmaker.settings import load_settings
        dev = load_settings().get("devFlags") or {}
    except Exception:
        dev = {}
    if isinstance(dev, dict) and FLAG_SETTING in dev:
        return bool(dev.get(FLAG_SETTING))
    return bool(RC_DEFAULT)


MORPH_CARDS = ("marbles", "confetti", "sparks", "smoke")
MORPH_RULES = {
    "marbles": ("sp_marbles", "sp_marbles_c2", "sp_marbles_c3"),   # + the 3-colour copies (headshot.MARBLE_COLOUR_COPIES)
    "confetti": ("sp_confetti_w", "sp_confetti_g", "sp_confetti_r", "sp_confetti_y", "sp_confetti_b",
                 "sp_confetti_mist", "sp_confetti_dots"),
    "sparks": ("sp_sparks",),
    "smoke": ("sp_smoke", "sp_smoke_big"),
}


# "Size over time" (1.8.8): share of life -> what the piece's own size at that moment is multiplied
# by (width, height), at strength 100. On top of its own curve, so Pop settles at the usual size and smoke still swells.
# shape-art.js SIZE_MOVES is the page's copy (tests/test_188_size_toggles.py compares the two).
SIZE_MOVES: Dict[str, Sequence[Tuple[float, float, float]]] = {
    "pop": ((0.0, 0.3, 0.3), (0.08, 1.6, 1.6), (0.2, 0.9, 0.9), (0.3, 1.0, 1.0), (1.0, 1.0, 1.0)),
    "pulse": ((0.0, 0.7, 0.7), (0.17, 1.45, 1.45), (0.33, 0.7, 0.7), (0.5, 1.45, 1.45), (0.67, 0.7, 0.7),
              (0.83, 1.45, 1.45), (1.0, 0.7, 0.7)),
    "bloom": ((0.0, 0.15, 0.15), (0.45, 1.25, 1.25), (1.0, 0.1, 0.1)),
    "flip": ((0.0, 1.0, 1.0), (0.17, 0.08, 1.0), (0.33, 1.0, 1.0), (0.5, 0.08, 1.0), (0.67, 1.0, 1.0),
             (0.83, 0.08, 1.0), (1.0, 1.0, 1.0)),
    "stretch": ((0.0, 1.0, 1.0), (1.0, 0.8, 2.6)),
}
SIZE_CHOICES = ("none", "shrink", "grow") + tuple(SIZE_MOVES)
MAX_SIZE_KEYS = 12                       # host_motion.TAG_KEY_BUDGET: the most size keys written on one layer
MIXED = (0.4, 1.4)                       # Mixed sizes: the smallest piece's keys, the biggest piece's keys
FADE_IN = ((0.0, 0.0), (0.25, 1.0), (1.0, 1.0))
# three blinks, over early: every effect already fades to nothing at the end of its life
FLICKER = ((0.0, 1.0), (0.15, 0.05), (0.28, 1.0), (0.4, 0.05), (0.53, 1.0), (0.65, 0.05), (0.78, 1.0), (1.0, 1.0))
MAX_COLOUR_KEYS = 16                     # color_modes.MAX_KEYS: the most colour keys a studied pack has


def size_morph(v: Dict[str, Any], card: str) -> str:
    """One of SIZE_CHOICES. Smoke's older shrink flag still counts as shrink."""
    name = str((v or {}).get(f"hs-{card}-size-morph") or "none").strip().lower()
    if name not in SIZE_CHOICES:
        name = "none"
    if card == "smoke" and name == "none" and (v or {}).get("hs-smoke-shrink"):
        return "shrink"
    return name


# hs-flash-texture: the stock core textures the Round 1 flash probes used (FL-01 starbursts, FL-02 star).
FLASH_TEXTURES: Dict[str, str] = {"starburst": "ptfx_starbursts_rgb", "flash-star": "ptfx_star_rgb"}
FLASH_DEFAULT = "default-glow"           # the stock ptfx_glow_rgb (shared Shape registry, design mockup 2026-12-03)
FLASH_STOCK = ("", "default", "default-glow", "classic")   # all mean the stock glow: no edit


def flash_texture(v: Dict[str, Any]) -> str:
    """``default`` (no edit) or the picked flash texture id."""
    name = str((v or {}).get("hs-flash-texture") or FLASH_DEFAULT).strip().lower()
    return FLASH_DEFAULT if name in FLASH_STOCK else name


def changed(v: Dict[str, Any]) -> bool:
    """True when any of these controls would edit the pack."""
    if not v:
        return False
    if flash_texture(v) != FLASH_DEFAULT:
        return True
    if v.get("hs-flash-brief") or v.get("hs-smoke-brief") or v.get("hs-smoke-shrink"):
        return True
    if any(size_morph(v, card) != "none" for card in MORPH_CARDS):
        return True
    if any(v.get(f"hs-{card}-{key}") is True for card in MORPH_CARDS for key in ("mixed", "flicker", "fade-in")):
        return True
    if any(str(v.get(f"hs-{card}-align") or "flat") == "streak" for card in ("marbles", "confetti")):
        return True
    if v.get("hs-spark-blink") or v.get("hs-sign-grow"):
        return True
    try:
        if float(v.get("hs-smoke-rise") or 0) > 1e-9:
            return True
        if int(v.get("hs-spark-keys") or 0) >= 2:
            return True
    except (TypeError, ValueError):
        return True
    if str(v.get("hs-spark-shape") or "streak") != "streak":
        return True
    if str(v.get("hs-marbles-shape") or "sheet") != "sheet":
        return True
    # Stock sparks already streak. Flat is the only sparks edit. Smoke streak is the edit.
    if str(v.get("hs-sparks-align") or "streak") == "flat":
        return True
    if str(v.get("hs-smoke-align") or "flat") == "streak":
        return True
    for card in MORPH_CARDS:
        if _rate(v, f"hs-{card}-spin") or _rate(v, f"hs-{card}-fade"):
            return True
    return bool(drifting(v))


DRIFT_CARDS = ("marbles", "confetti")


def drifting(v: Dict[str, Any], ui: Optional[Dict[str, Any]] = None) -> List[str]:
    """Natural movement (natural_motion): the flat Marbles and Confetti cards that are on with Spin at 0. Their pieces still start at
    any angle and drift slowly both ways, so no two lie alike. 3D marbles turn as marble_3d writes them, so they are not here."""
    from modmaker import natural_motion
    if not v or not natural_motion.on():
        return []
    out = [card for card in DRIFT_CARDS if v.get(f"hs-{card}") is True and not _rate(v, f"hs-{card}-spin")]
    if "marbles" in out and ui is not None:
        from modmaker import marble_3d
        if marble_3d.design(ui, v):
            out.remove("marbles")
    return out


def _rate(v: Dict[str, Any], key: str) -> float:
    """A slider above 0. 0 and a broken value leave the copied rule alone."""
    try:
        n = float((v or {}).get(key) or 0)
    except (TypeError, ValueError):
        return 0.0
    return n if n > 1e-6 else 0.0


def _strength(v: Dict[str, Any], card: str) -> int:
    """How strong the size move is, 10-100. A missing or broken value is 100: what 1.8.7 wrote."""
    try:
        n = float((v or {}).get(f"hs-{card}-size-strength", 100))
    except (TypeError, ValueError):
        return 100
    return int(max(10, min(100, round(n)))) if math.isfinite(n) else 100


def _rgb(value: Any, fallback: Tuple[float, float, float]) -> Tuple[float, float, float]:
    text = str(value or "").strip().lstrip("#")
    if len(text) != 6 or any(c not in "0123456789abcdefABCDEF" for c in text):
        return fallback
    return tuple(int(text[i:i + 2], 16) / 255.0 for i in (0, 2, 4))  # type: ignore[return-value]


def pack(ui: Dict[str, Any], v: Dict[str, Any]) -> Dict[str, Any]:
    """The non-default edits for one design. Empty when nothing here applies."""
    if not changed(v):
        return {}
    ui = ui or {}
    out: Dict[str, Any] = {}
    if v.get("hs-flash-brief"):
        out["flashBrief"] = True
    if flash_texture(v) != FLASH_DEFAULT:
        out["flashTexture"] = flash_texture(v)
        if out["flashTexture"] == "png":
            out["flashPng"] = str(v.get("hs-flash-png") or "")   # quick wins: the Secondary Flash picture
    if v.get("hs-smoke-brief"):
        out["smokeBrief"] = True
    try:
        rise = float(v.get("hs-smoke-rise") or 0)
    except (TypeError, ValueError):
        rise = 0.0
    if rise > 1e-9:
        out["smokeRise"] = rise
    morphs = {card: size_morph(v, card) for card in MORPH_CARDS if size_morph(v, card) != "none"}
    if morphs:
        out["sizeMorph"] = morphs
        strength = {card: _strength(v, card) for card in morphs if _strength(v, card) != 100}
        if strength:
            out["sizeStrength"] = strength
    for name, key in (("mixed", "mixed"), ("flicker", "flicker"), ("fadeIn", "fade-in")):
        cards = [card for card in MORPH_CARDS if v.get(f"hs-{card}-{key}") is True]
        if cards:
            out[name] = cards
    # 1.8.7 wrote this only with a library shape, so Streak did nothing on the stock marbles and confetti
    point = [card for card in ("marbles", "confetti") if str(v.get(f"hs-{card}-align") or "flat") == "streak"]
    if point:
        out["pieceAlign"] = point
    if v.get("hs-smoke-shrink") or morphs.get("smoke") == "shrink":
        out["smokeShrink"] = True
    keys = 0
    try:
        keys = int(v.get("hs-spark-keys") or 0)
    except (TypeError, ValueError):
        keys = 0
    blink = bool(v.get("hs-spark-blink"))
    if keys >= 2 or blink:
        out["sparkKeys"] = max(0, keys)
        out["sparkBlink"] = blink
        colour_a = _rgb(ui.get("colour-sparks"), (0.78, 0.88, 1.0))
        if ui.get("hs-sparks-strobe") is True:
            colour_b = _rgb(ui.get("hs-sparks-strobe-b"), (1.0, 1.0, 1.0))
        else:
            colour_b = (1.0, 1.0, 1.0)
        out["sparkA"] = [round(c, 6) for c in colour_a]
        out["sparkB"] = [round(c, 6) for c in colour_b]
    if v.get("hs-sign-grow"):
        out["signGrow"] = True
    star = str(v.get("hs-spark-shape") or "streak") == "star"
    sphere = str(v.get("hs-marbles-shape") or "sheet") == "sphere"
    if str(v.get("hs-sparks-align") or "streak") == "flat":
        out["sparkAlign"] = "0"
    if str(v.get("hs-smoke-align") or "flat") == "streak":
        out["smokeAlign"] = "1"
    if star or sphere:
        if art_on():
            if star:
                out["sparkShape"] = "star"
            if sphere:
                out["marbleShape"] = "sphere"
        else:
            out["artOff"] = True
    spins = {card: _rate(v, f"hs-{card}-spin") for card in MORPH_CARDS}
    spins = {card: n for card, n in spins.items() if n}
    fades = {card: _rate(v, f"hs-{card}-fade") for card in MORPH_CARDS}
    fades = {card: n for card, n in fades.items() if n}
    if spins:
        out["spin"] = spins
    drift = drifting(v, ui)
    if drift:
        out["drift"] = drift
    if fades:
        out["fade"] = fades
    return out


def palette_rows(n: int, blink: bool, colour_a: Sequence[float], colour_b: Sequence[float]) -> List[List[Any]]:
    """Even colour keys from ``colour_a`` toward ``colour_b``, repeated across the second half.

    ``n`` is the key count (2-17). Blink with no count is one near-black step in the middle.
    Blink with a count paints the interior key nearest 3/8, and nearest 7/8 when there are
    at least 8 keys, the near-black step. Endpoints stay the ramp colours.
    """
    a = tuple(float(c) for c in colour_a[:3])
    b = tuple(float(c) for c in colour_b[:3])
    n = int(n)
    if n < 2 and not blink:
        return []
    if n < 2:
        times = [0.0, 0.5, 1.0]
        cols = [a, (BLINK_RGB, BLINK_RGB, BLINK_RGB), a]
    else:
        times = [0.0 if i == 0 else (1.0 if i == n - 1 else round(i / (n - 1), 6)) for i in range(n)]
        cols = []
        for t in times:
            u = (t * 2.0) % 1.0
            if t >= 1.0:
                u = 0.0
            cols.append(tuple(round(a[i] + (b[i] - a[i]) * u, 6) for i in range(3)))
        if blink:
            targets = [0.375, 0.875] if n >= 8 else [0.5]
            used = set()
            for target in targets:
                interior = [k for k in range(n) if k not in used and times[k] not in (0.0, 1.0)]
                if not interior:
                    continue
                pick = min(interior, key=lambda k: (abs(times[k] - target), k))
                used.add(pick)
                cols[pick] = (BLINK_RGB, BLINK_RGB, BLINK_RGB)
    return [[t, [c[0], c[1], c[2], 1.0]] for t, c in zip(times, cols)]


def applied_names(shapes: Optional[Dict[str, Any]]) -> List[str]:
    """Control names that would edit the pack. No colours, paths, or pack names."""
    out = []
    for key, value in sorted((shapes or {}).items()):
        if key == "artOff" or value in (None, False, "", 0):
            continue
        out.append(key)
    return out


_logged: Optional[Tuple[str, str]] = None


def log_decision(shapes: Optional[Dict[str, Any]] = None) -> None:
    """Local log only: whether the flag is on, and whether a shape edit was actually selected.

    A pack plan is built on every preview fetch. The same decision is logged once, then
    again only when the flag or the selected edits change.
    """
    global _logged
    from modmaker import applog
    names = applied_names(shapes)
    decision = ("on" if art_on() else "off", ",".join(names) if names else "none")
    if decision == _logged:
        return
    _logged = decision
    applog.info("shape-art flag: %s; applied: %s", decision[0], decision[1])


def page() -> Dict[str, Any]:
    on = art_on()
    return {"ok": True, "art": on,
            "thumbs": {"star": "/".join(STAR_PNG), "sphere": "/".join(SPHERE_PNG)} if on else {}}


# ------------------------------------------------------------------ drawings (our own)
def _save(image, path: str) -> str:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    image.save(path, "PNG")
    return path


def render_star(px: int = ART_PX):
    """An eight-ray starburst, white, transparent outside the rays. Original drawing."""
    from PIL import Image, ImageDraw
    mask = Image.new("L", (px, px), 0)
    draw = ImageDraw.Draw(mask)
    c = (px - 1) / 2.0
    outer, inner = px * 0.46, px * 0.16
    pts = []
    for i in range(16):
        rad = outer if i % 2 == 0 else inner
        ang = math.pi * i / 8 - math.pi / 2
        pts.append((c + rad * math.cos(ang), c + rad * math.sin(ang)))
    draw.polygon(pts, fill=255)
    draw.ellipse((c - px * 0.12, c - px * 0.12, c + px * 0.12, c + px * 0.12), fill=255)
    im = Image.new("RGBA", (px, px), (255, 255, 255, 0))
    im.putalpha(mask)
    return im


def render_sphere(px: int = ART_PX):
    """A camera-facing shaded ball: bright highlight, darker rim, transparent corners."""
    from PIL import Image
    c = (px - 1) / 2.0
    rad = px * 0.42
    light = (-0.35, -0.45, 0.82)
    norm = math.sqrt(sum(x * x for x in light))
    light = tuple(x / norm for x in light)
    pix = []
    for y in range(px):
        for x in range(px):
            dx, dy = (x - c) / rad, (y - c) / rad
            d = math.hypot(dx, dy)
            if d >= 1.0:
                pix.append((230, 230, 230, 0))
                continue
            z = math.sqrt(max(0.0, 1.0 - dx * dx - dy * dy))
            ndl = max(0.0, dx * light[0] + dy * light[1] + z * light[2])
            shade = 0.28 + 0.72 * ndl
            hx, hy, hz = light[0], light[1], light[2] + 1.0
            hn = math.sqrt(hx * hx + hy * hy + hz * hz)
            spec = max(0.0, (dx * hx + dy * hy + z * hz) / hn) ** 40
            tone = max(0.0, min(1.0, shade + spec * 0.85))
            byte = int(round(tone * 255))
            feather = 1.0 if d < 0.94 else max(0.0, (1.0 - d) / 0.06)
            pix.append((byte, byte, byte, int(round(255 * feather))))
    im = Image.new("RGBA", (px, px))
    im.putdata(pix)
    return im


def preview_paths(root: str) -> Dict[str, str]:
    return {"star": os.path.join(root, *STAR_PNG), "sphere": os.path.join(root, *SPHERE_PNG)}


def write_preview(root: str) -> Dict[str, str]:
    """Write the two preview PNGs under the ui kit. Returns the paths."""
    paths = preview_paths(root)
    _save(render_star(), paths["star"])
    _save(render_sphere(), paths["sphere"])
    return paths


# ------------------------------------------------------------------ compressed texture (DXT5, one mip)
def _rgb565(r: int, g: int, b: int) -> int:
    return ((r & 0xF8) << 8) | ((g & 0xFC) << 3) | (b >> 3)


def _unpack565(c: int) -> Tuple[int, int, int]:
    return (((c >> 11) & 31) * 255 // 31, ((c >> 5) & 63) * 255 // 63, (c & 31) * 255 // 31)


def _dxt5_block(pixels: Sequence[Tuple[int, int, int, int]]) -> bytes:
    alphas = [p[3] for p in pixels]
    a0, a1 = max(alphas), min(alphas)
    if a0 == a1:
        a0 = min(255, a1 + 1) if a1 < 255 else 255
        a1 = a0 - 1 if a0 else 0
    if a0 < a1:
        a0, a1 = a1, a0
    levels = [a0, a1] + [((7 - i) * a0 + i * a1) // 7 for i in range(1, 7)]
    abits = 0
    for i, a in enumerate(alphas):
        best = min(range(8), key=lambda k: abs(levels[k] - a))
        abits |= (best & 7) << (3 * i)
    alpha = bytes((a0, a1)) + abits.to_bytes(6, "little")

    def lum(p: Tuple[int, int, int, int]) -> int:
        return p[0] * 3 + p[1] * 6 + p[2]

    hi, lo = max(pixels, key=lum), min(pixels, key=lum)
    c0, c1 = _rgb565(*hi[:3]), _rgb565(*lo[:3])
    # Four-colour mode needs c0 > c1. A solid white block quantises both ends to
    # 65535; the old bump then fell through to colours 1 and 0, which is near-black.
    if c0 < c1:
        c0, c1 = c1, c0
    if c0 == c1:
        if c0 < 65535:
            c0 += 1
        elif c1 > 0:
            c1 -= 1
        else:
            c0, c1 = 1, 0
    cols = [_unpack565(c0), _unpack565(c1)]
    cols.append(tuple((2 * cols[0][i] + cols[1][i]) // 3 for i in range(3)))
    cols.append(tuple((cols[0][i] + 2 * cols[1][i]) // 3 for i in range(3)))
    cbits = 0
    for i, p in enumerate(pixels):
        best = min(range(4), key=lambda k: sum((cols[k][c] - p[c]) ** 2 for c in range(3)))
        cbits |= best << (2 * i)
    colour = struct.pack("<HH", c0, c1) + cbits.to_bytes(4, "little")
    return alpha + colour


def encode_dxt5(image) -> bytes:
    """One-mip DXT5 of a square power-of-two image. Header matches the pack reader's DDS check."""
    im = image.convert("RGBA")
    w, h = im.size
    if w != h or w < 4 or (w & (w - 1)) or w > 256:
        raise ValueError(f"shape art must be a square power of two from 4 to 256, not {w}x{h}")
    px = im.load()
    blocks = bytearray()
    for by in range(0, h, 4):
        for bx in range(0, w, 4):
            pix = [px[bx + x, by + y] for y in range(4) for x in range(4)]
            blocks += _dxt5_block(pix)
    flags = 0x1 | 0x2 | 0x4 | 0x1000 | 0x80000
    header = struct.pack("<4sIIIIIII", b"DDS ", 124, flags, h, w, len(blocks), 0, 1)
    header += b"\0" * 44
    header += struct.pack("<II4sIIIII", 32, 0x4, b"DXT5", 0, 0, 0, 0, 0)
    header += struct.pack("<IIIII", 0x1000, 0, 0, 0, 0)
    if len(header) != 128:
        raise ValueError("DDS header must be 128 bytes")
    return header + bytes(blocks)


# ------------------------------------------------------------------ XML
def _rules(doc, names: Sequence[str], kind: str) -> List[str]:
    """The rules of ``names`` this pack has, with the later sets a motion made of them (1.9.1)."""
    from modmaker.flight import every_set
    return every_set(doc, names, kind)


def _write_rows(doc, kind: str, rule: str, prop: str, rows: Sequence[Sequence[Any]], label: str) -> List[str]:
    from modmaker import fx_types
    op = {"dict": "particle" if kind.startswith("Particle") else "emitter", "rule": rule, "kfp": prop,
          "rows": [[r[0], list(r[1])] for r in rows], "dp": 5}
    try:
        res = fx_types.run_ops(doc, [op], {}, label)
    except KeyError as exc:
        return [f"shape: skipped {rule} {prop} ({exc})"]
    return list(res["applied"]) + [f"shape: skipped {n}" for n in res["skipped"]]


def _scale_size(doc, rule: str, factor: float) -> List[str]:
    from modmaker import fx_types
    notes: List[str] = []
    for prop in (SIZE_MIN, SIZE_MAX):
        try:
            rows = fx_types.read_kfp(doc.get("ParticleRuleDictionary", rule), prop)
        except KeyError:
            notes.append(f"shape: skipped {rule} {prop} (no keys)")
            continue
        scaled = []
        for t, v in rows:
            x = float(v[0]) * factor
            y = float(v[1]) * factor if len(v) > 1 else x
            z = float(v[2]) if len(v) > 2 else 0.0
            w = float(v[3]) if len(v) > 3 else 0.0
            scaled.append([t, [x, y, z, w]])
        notes += _write_rows(doc, "ParticleRuleDictionary", rule, prop, scaled, "shape.size")
    return notes


def _square_size(doc, rule: str) -> List[str]:
    """Make width and height match so a burst sprite is not a long streak."""
    from modmaker import fx_types
    notes: List[str] = []
    for prop in (SIZE_MIN, SIZE_MAX):
        try:
            rows = fx_types.read_kfp(doc.get("ParticleRuleDictionary", rule), prop)
        except KeyError:
            continue
        squared = []
        for t, v in rows:
            side = min(abs(float(v[0])), abs(float(v[1]) if len(v) > 1 else float(v[0]))) or abs(float(v[0]))
            z = float(v[2]) if len(v) > 2 else 0.0
            w = float(v[3]) if len(v) > 3 else 0.0
            squared.append([t, [side, side, z, w]])
        notes += _write_rows(doc, "ParticleRuleDictionary", rule, prop, squared, "shape.square")
    return notes


def _set_life(doc, rules: Sequence[str], lo: float, hi: float) -> List[str]:
    notes: List[str] = []
    rows = [[0.0, [lo, hi, 0.01, 0.01]]]
    for rule in rules:
        notes += _write_rows(doc, "EmitterRuleDictionary", rule, LIFE_KFP, rows, "shape.life")
    return notes


def _add_rise(doc, rules: Sequence[str], extra: float) -> List[str]:
    from modmaker import fx_types
    notes: List[str] = []
    for rule in rules:
        for prop in ACCEL:
            try:
                rows = fx_types.read_kfp(doc.get("ParticleRuleDictionary", rule), prop)
            except KeyError:
                notes.append(f"shape: skipped {rule} {prop} (no keys)")
                continue
            lifted = []
            for t, v in rows:
                z = (float(v[2]) if len(v) > 2 else 0.0) + extra
                lifted.append([t, [float(v[0]), float(v[1]) if len(v) > 1 else 0.0, z,
                                   float(v[3]) if len(v) > 3 else 0.0]])
            notes += _write_rows(doc, "ParticleRuleDictionary", rule, prop, lifted, "shape.rise")
    return notes


def _full(rows: Sequence[Tuple[float, Sequence[float]]], largest: bool) -> List[float]:
    """The piece's full size. Marbles, confetti and sparks are born at it. Smoke is born at about a third of it and
    swells, so taking its first key as full size left smoke that small (1.8.7 and older)."""
    v = max((r[1] for r in rows), key=lambda q: abs(float(q[0]))) if largest else rows[0][1]
    x = float(v[0])
    return [x, _component(v, 1, x), _component(v, 2, 0.0), _component(v, 3, 0.0)]


def size_rows(rows: Sequence[Tuple[float, Sequence[float]]], kind: str, strength: float = 100,
              largest: bool = False) -> List[List[Any]]:
    """The size keys of one "Size over time" move. ``strength`` 100 is the whole move, less stays nearer the usual size.

    Shrink and Grow replace the curve (as in 1.8.7). The others multiply it (SIZE_MOVES)."""
    k = max(0.0, min(1.0, float(strength) / 100.0))
    if kind == "grow" and _already_swell(rows):
        return [[float(t), [float(x) for x in v]] for t, v in rows]
    if kind in SIZE_MOVES:
        move = SIZE_MOVES[kind]
        times = sorted({t for t, _x, _y in move} | {round(float(t), 6) for t, _v in rows if 0.0 <= float(t) <= 1.0})
        if len(times) > MAX_SIZE_KEYS:
            times = [t for t, _x, _y in move]
        out = []
        for t in times:
            x, y, z, w = _at_size(rows, t)
            fx, fy = (1.0 + (_curve_at([(p[0], p[i]) for p in move], t) - 1.0) * k for i in (1, 2))
            out.append([t, [x * fx, y * fy, z, w]])
        return out
    x, y, z, w = _full(rows, largest)

    def near(full: float, far: float) -> float:
        return far if k >= 1.0 else full + (far - full) * k
    if kind == "shrink":
        # never above the birth size: a thin spark is narrower than the 0.05 floor and used to get thicker
        end = [min(abs(n), max(0.05, abs(n) * 0.02)) for n in (x, y)]
        return [[0.0, [x, y, z, w]], [1.0, [near(x, end[0]), near(y, end[1]), z, w]]]
    return [[0.0, [near(x, _swell_start(x)), near(y, _swell_start(y)), z, w]], [1.0, [x, y, z, w]]]


def _size_move(doc, rules: Sequence[str], kind: str, strength: float = 100, largest: bool = False) -> List[str]:
    from modmaker import fx_types
    notes: List[str] = []
    for rule in rules:
        for prop in (SIZE_MIN, SIZE_MAX):
            try:
                rows = fx_types.read_kfp(doc.get("ParticleRuleDictionary", rule), prop)
            except KeyError:
                rows = []
            if not rows:
                notes.append(f"shape: skipped {rule} {prop} (no keys)")
                continue
            if kind == "grow" and _already_swell(rows):
                continue
            notes += _write_rows(doc, "ParticleRuleDictionary", rule, prop, size_rows(rows, kind, strength, largest),
                                 f"shape.{kind}")
    return notes


def _mix_sizes(doc, rules: Sequence[str]) -> List[str]:
    """Mixed sizes: every piece picks a size between the two curves, so the small one goes down and the big one up."""
    from modmaker import fx_types
    notes: List[str] = []
    for rule in rules:
        for prop, by in zip((SIZE_MIN, SIZE_MAX), MIXED):
            try:
                rows = fx_types.read_kfp(doc.get("ParticleRuleDictionary", rule), prop)
            except KeyError:
                rows = []
            if not rows:
                notes.append(f"shape: skipped {rule} {prop} (no keys)")
                continue
            scaled = []
            for t, v in rows:
                x = float(v[0])
                scaled.append([t, [x * by, _component(v, 1, x) * by, _component(v, 2, 0.0), _component(v, 3, 0.0)]])
            notes += _write_rows(doc, "ParticleRuleDictionary", rule, prop, scaled, "shape.mixed")
    return notes


def _swell_start(full: float) -> float:
    return max(0.02, abs(full) * 0.15)


def _already_swell(rows: Sequence[Tuple[float, Sequence[float]]]) -> bool:
    """True when these keys are already the Morph Grow curve (15% at birth, the settled size at the end).

    A second pass must not take the small birth key as the new settled size.
    """
    if len(rows) < 2:
        return False
    t0, v0 = float(rows[0][0]), rows[0][1]
    t1, v1 = float(rows[-1][0]), rows[-1][1]
    if abs(t0) > 1e-4 or abs(t1 - 1.0) > 1e-3:
        return False
    end_x = abs(float(v1[0]))
    end_y = abs(float(v1[1])) if len(v1) > 1 else end_x
    if end_x <= 1e-6:
        return False
    born_x = abs(float(v0[0]))
    born_y = abs(float(v0[1])) if len(v0) > 1 else born_x
    return abs(born_x - _swell_start(end_x)) < 1e-3 and abs(born_y - _swell_start(end_y)) < 1e-3


# Grow-in reaches the name tag's own size curve at this fraction of its life, then that curve is unchanged.
GROW_AT = 0.28


def _component(v: Sequence[float], i: int, fallback: float) -> float:
    return float(v[i]) if len(v) > i else fallback


def _at_size(rows: Sequence[Tuple[float, Sequence[float]]], t: float) -> List[float]:
    """The size curve at life fraction ``t`` (held outside the first and last keys)."""
    t0, v0 = float(rows[0][0]), rows[0][1]
    if t <= t0:
        x = _component(v0, 0, 0.0)
        return [x, _component(v0, 1, x), _component(v0, 2, 0.0), _component(v0, 3, 0.0)]
    for i in range(1, len(rows)):
        t1, v1 = float(rows[i][0]), rows[i][1]
        if t <= t1:
            span = t1 - t0
            f = 0.0 if span <= 1e-9 else (t - t0) / span
            x0, x1 = _component(v0, 0, 0.0), _component(v1, 0, 0.0)
            y0, y1 = _component(v0, 1, x0), _component(v1, 1, x1)
            return [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f,
                    _component(v0, 2, 0.0) + (_component(v1, 2, 0.0) - _component(v0, 2, 0.0)) * f,
                    _component(v0, 3, 0.0) + (_component(v1, 3, 0.0) - _component(v0, 3, 0.0)) * f]
        t0, v0 = t1, v1
    x = _component(v0, 0, 0.0)
    return [x, _component(v0, 1, x), _component(v0, 2, 0.0), _component(v0, 3, 0.0)]


def _already_grown_in(rows: Sequence[Tuple[float, Sequence[float]]]) -> bool:
    """True when the name-tag curve already starts at 0 and has reached its settled size by ``GROW_AT``.

    The birth size is not recoverable after the first pass, so a later pass must leave the curve alone.
    """
    if not rows or abs(float(rows[0][0])) > 1e-4:
        return False
    if abs(_component(rows[0][1], 0, 0.0)) > 1e-4:
        return False
    for t, v in rows:
        if abs(float(t) - GROW_AT) <= 1e-3 and abs(_component(v, 0, 0.0)) > 1e-6:
            return True
    return False


def grow_rows(rows: Sequence[Tuple[float, Sequence[float]]]) -> List[List[Any]]:
    """Scale the existing width/height curve from 0 up to itself at ``GROW_AT``.

    Replacing the curve with its first key held the tag at the birth size (0.575 m
    on the template) instead of the settled size the rest of the curve already has.
    From ``GROW_AT`` on, every sample matches the curve that was already there.
    A curve that already grew in is returned as it is, so a later loop does not shrink it.
    """
    if _already_grown_in(rows):
        return [[float(t), [float(x) for x in v]] for t, v in rows]
    times: List[float] = []
    for t in sorted(min(1.0, max(0.0, float(t))) for t in [0.0, GROW_AT] + [float(t) for t, _v in rows]):
        if not times or t - times[-1] > 1e-4:
            times.append(t)
    out: List[List[Any]] = []
    for t in times:
        x, y, z, w = _at_size(rows, t)
        scale = 0.0 if t <= 0.0 else (1.0 if t >= GROW_AT - 1e-9 else t / GROW_AT)
        out.append([t, [x * scale, y * scale, z, w]])
    return out


def _grow(doc, rule: str) -> List[str]:
    from modmaker import fx_types
    notes: List[str] = []
    for prop in (SIZE_MIN, SIZE_MAX):
        try:
            rows = fx_types.read_kfp(doc.get("ParticleRuleDictionary", rule), prop)
        except KeyError:
            notes.append(f"shape: skipped {rule} {prop} (no keys)")
            continue
        notes += _write_rows(doc, "ParticleRuleDictionary", rule, prop, grow_rows(rows), "shape.grow")
    return notes


def _emissive_fall(doc, rule: str) -> List[str]:
    from modmaker import fx_types
    try:
        rows = fx_types.read_kfp(doc.get("ParticleRuleDictionary", rule), EMISSIVE)
    except KeyError:
        return [f"shape: skipped {rule} emissive (no keys)"]
    start = float(rows[0][1][0]) if rows and rows[0][1] else 1.0
    return _write_rows(doc, "ParticleRuleDictionary", rule, EMISSIVE,
                       [[0.0, [start, start, 0.0, 0.0]], [0.35, [0.0, 0.0, 0.0, 0.0]], [1.0, [0.0, 0.0, 0.0, 0.0]]],
                       "shape.flash")


def _palette(doc, rule: str, rows: Sequence[Sequence[Any]]) -> List[str]:
    notes: List[str] = []
    for prop in RGBA:
        notes += _write_rows(doc, "ParticleRuleDictionary", rule, prop, rows, "shape.palette")
    return notes


def _alpha_of(v: Sequence[Any]) -> float:
    try:
        return float(v[3]) if len(v) > 3 else 1.0
    except (TypeError, ValueError):
        return 1.0


def _fade_rows(rows: Sequence[Sequence[Any]], hold: float) -> List[List[Any]]:
    """Hold the visible alpha until ``hold``, then fall to 0. RGB stays.

    Visible alpha is the brightest alpha on the curve. A fade-in that starts at 0
    (the directional cone's colour keys: 0, then 1, then 0) is kept, so the fade-out
    does not paint every later key with that birth 0. Falling sparks, whose first key
    is already the bright one, still hold that alpha until ``hold`` and then fall.
    """
    if not rows:
        return []
    hold = float(hold)

    def vec(v, alpha: float) -> List[float]:
        r = float(v[0])
        g = float(v[1]) if len(v) > 1 else 0.0
        b = float(v[2]) if len(v) > 2 else 0.0
        return [r, g, b, alpha]

    visible = max(_alpha_of(v) for _t, v in rows)
    rise = 0.0
    for t, v in rows:
        if _alpha_of(v) >= visible - 1e-4:
            rise = float(t)
            break
    # On the plateau the curve keeps its own RGB and the bright alpha.
    # Before the plateau (the cone's fade-in) each key keeps its own alpha.
    timed: List[List[Any]] = []
    for t, v in rows:
        t = float(t)
        if t > hold + 1e-6:
            continue
        if t + 1e-6 < rise:
            timed.append([t, vec(v, _alpha_of(v))])
        else:
            timed.append([t, vec(v, visible)])
    if not timed:
        timed = [[0.0, vec(rows[0][1], visible)]]
    if abs(timed[-1][0] - hold) > 1e-4:
        timed.append([round(hold, 6), vec(timed[-1][1], visible if hold + 1e-6 >= rise else _alpha_of(timed[-1][1]))])
    a_from = float(timed[-1][1][3])
    span = 1.0 - hold
    for t, v in rows:
        t = float(t)
        if hold + 1e-6 < t < 1.0 - 1e-6:
            k = 0.0 if span <= 1e-9 else (t - hold) / span
            timed.append([t, vec(v, a_from * (1.0 - k))])
    timed.append([1.0, vec(rows[-1][1], 0.0)])
    return timed


def _curve_at(points: Sequence[Sequence[float]], t: float) -> float:
    t0, a = points[0]
    for t1, b in points[1:]:
        if t <= t1:
            return a + (b - a) * ((t - t0) / (t1 - t0) if t1 > t0 else 1.0)
        t0, a = t1, b
    return a


def alpha_rows(rows: Sequence[Sequence[Any]], shape: Sequence[Sequence[float]]) -> List[List[Any]]:
    """The colour keys with their alpha multiplied by ``shape`` (share of life, share of alpha). RGB stays."""
    own = sorted({0.0, 1.0} | {round(float(t), 6) for t, _v in rows if 0.0 <= float(t) <= 1.0})
    times = sorted(set(own) | {t for t, _a in shape})
    if len(times) > MAX_COLOUR_KEYS:                     # a colour cycle already filled the keys: use the ones there
        times = own

    def at(t: float) -> List[float]:
        vals = [[float(p), [_component(v, 0, 1.0), _component(v, 1, _component(v, 0, 1.0)), _component(v, 2, 0.0),
                            _alpha_of(v)]] for p, v in rows]
        return [_curve_at([(p, v[i]) for p, v in vals], t) if t > vals[0][0] else vals[0][1][i] for i in range(4)]
    out = []
    for t in times:
        r, g, b, a = at(t)
        out.append([t, [r, g, b, a * _curve_at(shape, t)]])
    return out


def _alpha_shape(doc, rules: Sequence[str], shape: Sequence[Sequence[float]], label: str) -> List[str]:
    from modmaker import fx_types
    notes: List[str] = []
    for rule in rules:
        for prop in RGBA:
            try:
                rows = fx_types.read_kfp(doc.get("ParticleRuleDictionary", rule), prop)
            except KeyError:
                rows = []
            if not rows:
                notes.append(f"shape: skipped {rule} {prop} (no keys)")
                continue
            notes += _write_rows(doc, "ParticleRuleDictionary", rule, prop, alpha_rows(rows, shape), label)
    return notes


# Largest rotation rate in the effect data (re-parity E angleMin/Max ±845.5814 deg/s).
# The slider writes a ±14% band around this rate, so the rate itself stops at 845.5814/1.14.
PROVEN_SPIN_DPS = 845.5814 / 1.14


def _spin(doc, rules: Sequence[str], deg: float) -> List[str]:
    """Insert or rewrite a Rotation behaviour. The rate is degrees per second.

    A bad rate is skipped. One rule that cannot take the behaviour does not undo the rest of the edit.
    """
    from modmaker.particle_burst import _write_rotation
    notes: List[str] = []
    try:
        rate = float(deg)
    except (TypeError, ValueError):
        return ["shape: skipped spin (not a number)"]
    if not math.isfinite(rate) or rate <= 1e-6:
        return ["shape: skipped spin"]
    from modmaker import natural_motion
    rate = min(rate, PROVEN_SPIN_DPS)
    rates = natural_motion.flat_rates(rate)         # natural movement: both ways, around the slider's speed; off: +-14 %, one way
    for rule in rules:
        if not doc.exists("ParticleRuleDictionary", rule):
            notes.append(f"shape: skipped {rule} spin")
            continue
        try:
            s, e = doc.span("ParticleRuleDictionary", rule)
            doc._edit(s, e, _write_rotation(doc.x[s:e], rate, rates))
        except Exception:
            notes.append(f"shape: skipped {rule} spin")
            continue
        notes.append(f"shape: {rule} spins")
    return notes


def own_turn(rule: str) -> str:
    """How a rule already turns its pieces: "" none (or all 0), "loose" each piece its own (a min and a max that differ, as the
    game's own confetti: any start angle and a spin both ways), "same" every piece alike (one start angle, one turn)."""
    from modmaker import fx_types
    if '<Type value="Rotation"' not in rule:
        return ""
    read = lambda k: [v[:3] for _t, v in fx_types.read_kfp(rule, "ptxu_Rotation:m_" + k + "KFP")]
    keys = {k: read(k) for k in ("initialAngleMin", "initialAngleMax", "angleMin", "angleMax")}
    if keys["initialAngleMin"] != keys["initialAngleMax"] or keys["angleMin"] != keys["angleMax"]:
        return "loose"
    return "same" if any(x for rows in keys.values() for v in rows for x in v) else ""


def _turns(rule: str) -> bool:
    from modmaker import fx_types
    return any(abs(x) > 1e-9 for k in ("angleMin", "angleMax") for _t, v in fx_types.read_kfp(rule, "ptxu_Rotation:m_" + k + "KFP") for x in v[:3])


def _scale_values(rule: str, name: str, side: int) -> str:
    """Every KeyframeValue x / y / z of ``name`` to natural_motion.both_ways of it: side 0 the min end, 1 the max end. Times stay."""
    from modmaker import natural_motion
    key = f"<Name>{name}</Name>"
    at = rule.find(key)
    if at < 0:
        return rule
    end = rule.find("</Keyframes>", at)
    if end < 0:
        return rule
    def one(match):
        text = match.group(0)
        for axis in "xyz":
            got = re.search(rf'\b{axis}="([-\d.eE+]+)"', text)
            if got:
                value = natural_motion.both_ways(float(got.group(1)))[side]
                text = text.replace(got.group(0), f'{axis}="{0 if value == 0 else (int(value) if value == int(value) else value)}"', 1)
        return text
    return rule[:at] + re.sub(r"<KeyframeValue [^>]*/>", one, rule[at:end]) + rule[end:]


def loosen_turn(rule: str) -> str:
    """A rule whose pieces all turn alike (own_turn "same"): any start angle, and its own turn from -1.3 to +1.3 times, key by key, so
    each piece turns at its own speed and in its own direction while the curve keeps its shape (natural_motion.both_ways)."""
    from modmaker.particle_burst import _ensure_kfp
    item = _ensure_kfp(rule, "ptxu_Rotation:m_initialAngleMinKFP", (-180, 0, 0, 0))
    item = _ensure_kfp(item, "ptxu_Rotation:m_initialAngleMaxKFP", (180, 0, 0, 0))
    item = _scale_values(item, "ptxu_Rotation:m_angleMinKFP", 0)
    return _scale_values(item, "ptxu_Rotation:m_angleMaxKFP", 1)


def _drift(doc, rules: Sequence[str]) -> List[str]:
    """Natural movement with Spin at 0: any start angle and a slow turn both ways (natural_motion.drift). A rule whose pieces already
    turn each their own way (the game's confetti spins both ways from any angle) keeps its own turn exactly; one whose pieces all turn
    alike keeps the shape of its turn, but each piece starts at its own angle and turns at its own speed, either way (loosen_turn); one
    that has no turn (or only one start angle) gets the drift."""
    from modmaker import natural_motion
    from modmaker.particle_burst import _write_rotation
    notes: List[str] = []
    for rule in rules:
        if not doc.exists("ParticleRuleDictionary", rule):
            continue
        try:
            s, e = doc.span("ParticleRuleDictionary", rule)
            turned = own_turn(doc.x[s:e])
            if turned == "loose":
                notes.append(f"shape: {rule} keeps its own turn")
                continue
            if turned == "same" and _turns(doc.x[s:e]):
                doc._edit(s, e, loosen_turn(doc.x[s:e]))
                notes.append(f"shape: {rule} keeps its own turn, each piece its own speed and way")
                continue
            doc._edit(s, e, _write_rotation(doc.x[s:e], 0.0, natural_motion.drift()))
        except Exception:
            notes.append(f"shape: skipped {rule} start angle")
    return notes


def _fade(doc, rules: Sequence[str], percent: float) -> List[str]:
    """``percent`` is 1-85: the life stays at its visible alpha until that percent, then fades."""
    from modmaker import fx_types
    hold = max(0.05, min(0.85, float(percent) / 100.0))
    notes: List[str] = []
    for rule in rules:
        if not doc.exists("ParticleRuleDictionary", rule):
            notes.append(f"shape: skipped {rule} fade")
            continue
        try:
            seg = doc.get("ParticleRuleDictionary", rule)
        except KeyError:
            notes.append(f"shape: skipped {rule} fade")
            continue
        for prop in RGBA:
            try:
                rows = fx_types.read_kfp(seg, prop)
            except KeyError:
                notes.append(f"shape: skipped {rule} {prop} (no keys)")
                continue
            if not rows:
                notes.append(f"shape: skipped {rule} {prop} (no keys)")
                continue
            notes += _write_rows(doc, "ParticleRuleDictionary", rule, prop, _fade_rows(rows, hold), "shape.fade")
            seg = doc.get("ParticleRuleDictionary", rule)
    return notes


def _set_align(doc, rule: str, value: str) -> List[str]:
    """Set Sprite AlignmentMode on one particle rule. Missing rules are skipped."""
    from modmaker import fx_types
    if not doc.exists("ParticleRuleDictionary", rule):
        return [f"shape: skipped {rule} alignment"]
    s, e = doc.span("ParticleRuleDictionary", rule)
    try:
        new, _count = fx_types.set_tag(doc.x[s:e], "AlignmentMode", value, "behaviour:Sprite")
    except KeyError:
        return [f"shape: skipped {rule} alignment"]
    doc._edit(s, e, new)
    return [f"shape: {rule} alignment {value}"]


def _point_texture(doc, rule: str, tex: str, square: bool, frames: Optional[str] = "0",
                   diffuse: Optional[str] = None, align: Optional[str] = None) -> List[str]:
    from modmaker import fx_types
    if not doc.exists("ParticleRuleDictionary", rule):
        return [f"shape: skipped {rule} (no particle rule)"]
    s, e = doc.span("ParticleRuleDictionary", rule)
    seg = doc.x[s:e]
    new, n = re.subn(r"(<Name>diffusetex2</Name>.*?<TextureName>)[^<]*(</TextureName>)",
                     lambda m: m.group(1) + tex + m.group(2), seg, count=1, flags=re.S)
    if not n:
        return [f"shape: skipped {rule} texture (no diffuse map)"]
    # "0" is one picture (a library shape, the starburst). None leaves the rule's own frames.
    if frames is not None:
        for tag in ("TexFrameIDMin", "TexFrameIDMax"):
            try:
                new, _count = fx_types.set_tag(new, tag, str(frames))
            except KeyError:
                pass
        # AnimateTexture would keep walking the stock sheet after the frame ids move to 0.
        try:
            new, _count = fx_types.set_tag(new, "LastFrameID", str(frames), "behaviour:AnimateTexture")
        except KeyError:
            pass
    # "4" is a white mask the colour keys tint. "0" keeps the picture's own colours.
    if diffuse is not None:
        try:
            new, _count = fx_types.set_tag(new, "DiffuseMode", str(diffuse))
        except KeyError:
            pass
    # A library shape names flat (0) or streak (1). Square art with no choice stays flat.
    mode = None
    if align in ("flat", "streak", "0", "1"):
        mode = "1" if align in ("streak", "1") else "0"
    elif square:
        mode = "0"
    if mode is not None:
        try:
            new, _count = fx_types.set_tag(new, "AlignmentMode", mode, "behaviour:Sprite")
        except KeyError:
            pass
    doc._edit(s, e, new)
    notes = [f"shape: {rule} draws {tex}"]
    if square:
        notes += _square_size(doc, rule)
    return notes


def _install_dds(doc, tex: str, blob: bytes, dds_dir: str) -> Optional[str]:
    from modmaker.pack_validator import read_dds_info
    from modmaker.proven_slots import _set_tag, _texture_item
    info = read_dds_info(blob)
    if not info.get("ok"):
        return f"shape: skipped {tex} (texture did not encode)"
    os.makedirs(dds_dir, exist_ok=True)
    with open(os.path.join(dds_dir, tex + ".dds"), "wb") as fh:
        fh.write(blob)
    have = _texture_item(doc.x, tex)
    src = have or _texture_item(doc.x, "ptfx_sp_sign") or _texture_item(doc.x, "ptfx_sp_picture")
    if src is None:
        a, b = doc.x.find("<TextureDictionary>"), doc.x.find("</TextureDictionary>")
        if a < 0 or b < a:
            return f"shape: skipped {tex} (this pack has no texture list)"
        for m in re.finditer(r"<Item>.*?</Item>", doc.x[a:b], re.S):
            if "<Usage>DIFFUSE</Usage>" in m.group(0):
                src = (a + m.start(), a + m.end(), m.group(0))
                break
    if src is None:
        return f"shape: skipped {tex} (no texture entry to copy)"
    if have:
        return None
    entry = src[2]
    for tag, value in (("Name", tex), ("Width", str(info["width"])), ("Height", str(info["height"])),
                       ("MipLevels", str(info["mips"])), ("Format", info["format"]), ("FileName", tex + ".dds")):
        entry = _set_tag(entry, tag, str(value))
    _insert_texture_sorted(doc, entry, tex)
    return None


def _joaat(name: str) -> int:
    """The same hash killfx uses to keep TextureDictionary items in order."""
    h = 0
    for c in name.lower().encode():
        h = (h + c) & 0xFFFFFFFF
        h = (h + (h << 10)) & 0xFFFFFFFF
        h ^= h >> 6
    h = (h + (h << 3)) & 0xFFFFFFFF
    h ^= h >> 11
    return (h + (h << 15)) & 0xFFFFFFFF


def _insert_texture_sorted(doc, entry: str, tex: str) -> None:
    """Insert ``entry`` among the texture items in joaat order.

    CodeWalker packs the dictionary as a hash table. An entry shoved in front of
    the item it was cloned from is not in that order, and the rebuild can keep
    one shared texture for every shape.
    """
    td = doc.x.find("<TextureDictionary>")
    tde = doc.x.find("</TextureDictionary>")
    if td < 0 or tde < td:
        return
    body = doc.x[td:tde]
    h = _joaat(tex)
    pos = None
    for m in re.finditer(r"<Item>\s*<Name>([^<]+)</Name>", body):
        if _joaat(m.group(1)) > h:
            pos = td + m.start()
            break
    line = entry if entry.startswith("<Item>") else entry.lstrip()
    block = "  " + line + "\n"
    if pos is None:
        pos = doc.x.rfind("\n", td, tde) + 1
    else:
        pos = doc.x.rfind("\n", td, pos) + 1
    doc._edit(pos, pos, block)


def _flash_texture(doc, name: str, dds_dir: Optional[str]) -> List[str]:
    """Point the sp_flash particle's diffuse map at another texture. Only the TextureName moves: the one particle,
    its size, frames, blend and event stay (the FL-01 / FL-02 probe edit)."""
    tex = FLASH_TEXTURES.get(name)
    if tex is None:
        from modmaker import texture_library
        if name in texture_library.FLASH_LIBRARY:     # a library shape, the same swap the cards use
            return texture_library.install_flash(doc, name, _rules(doc, ("sp_flash",), "ParticleRuleDictionary"),
                                                 dds_dir)
        return [f"shape: flash texture {name} is not known, so the stock flash stayed"]
    notes: List[str] = []
    for rule in _rules(doc, ("sp_flash",), "ParticleRuleDictionary"):
        notes += _point_texture(doc, rule, tex, False, frames=None)
    return notes or ["shape: flash texture skipped (no sp_flash rule)"]


def _bake(doc, kind: str, dds_dir: Optional[str]) -> Tuple[Optional[str], List[str]]:
    tex = STAR_TEX if kind == "star" else SPHERE_TEX
    if not dds_dir:
        return None, [f"shape: {kind} is drawn in the preview; the pack writes it at export"]
    image = render_star() if kind == "star" else render_sphere()
    try:
        # With a mip chain (128 down to 4): the export's GPU check wants every ptfx_sp_* texture mipped
        # (pack_validator.budget_findings), and a one-mip encode_dxt5 bake refused the whole pack.
        from modmaker.gen_art import encode_fixed
        blob, _mips = encode_fixed(image, image.size[0])
    except ValueError as exc:
        return None, [f"shape: skipped {kind} ({exc})"]
    err = _install_dds(doc, tex, blob, dds_dir)
    if err:
        return None, [err]
    return tex, []


def apply(doc, shapes: Optional[Dict[str, Any]], dds_dir: Optional[str] = None) -> List[str]:
    """Edit ``doc`` in place. Returns notes. Does not raise for a missing field.

    The art flag alone does not edit. A classic design with no selected shape control
    keeps the bytes it had. ``artOff`` only records that a drawing was asked for while
    the flag is off; it does not rewrite colour or size.
    """
    shapes = shapes or {}
    if not applied_names(shapes):
        if shapes.get("artOff"):
            return ["shape: starburst and shaded sphere are off in this version, so the stock sprite stays"]
        return []
    notes: List[str] = []
    if shapes.get("artOff"):
        notes.append("shape: starburst and shaded sphere are off in this version, so the stock sprite stays")
    if shapes.get("flashBrief"):
        rules = _rules(doc, ("sp_flash",), "EmitterRuleDictionary")
        notes += _set_life(doc, rules, *FLASH_LIFE)
        for rule in _rules(doc, ("sp_flash",), "ParticleRuleDictionary"):
            notes += _scale_size(doc, rule, FLASH_SIZE)
            notes += _emissive_fall(doc, rule)
        if rules:
            notes.append("shape: flash is brief")
    if shapes.get("flashTexture") == "png":
        from modmaker import bfx_quickwins
        notes += bfx_quickwins.install_flash_png(doc, str(shapes.get("flashPng") or ""),
                                                 _rules(doc, ("sp_flash",), "ParticleRuleDictionary"), dds_dir)
    elif shapes.get("flashTexture"):
        notes += _flash_texture(doc, str(shapes["flashTexture"]), dds_dir)
    smoke = _rules(doc, ("sp_smoke", "sp_smoke_big"), "EmitterRuleDictionary")
    smoke_pt = _rules(doc, ("sp_smoke", "sp_smoke_big"), "ParticleRuleDictionary")
    if shapes.get("smokeBrief"):
        notes += _set_life(doc, smoke, *SMOKE_LIFE)
        if smoke:
            notes.append("shape: smoke life is short")
    if shapes.get("smokeRise"):
        notes += _add_rise(doc, smoke_pt, float(shapes["smokeRise"]))
    morphs = shapes.get("sizeMorph") or {}
    morphed = set()
    for card, kind in morphs.items():
        if card not in MORPH_RULES or kind not in SIZE_CHOICES[1:]:
            continue
        rules = _rules(doc, MORPH_RULES[card], "ParticleRuleDictionary")
        notes += _size_move(doc, rules, kind, (shapes.get("sizeStrength") or {}).get(card, 100), card == "smoke")
        if rules:
            notes.append(f"shape: {card} {kind}")
        morphed.add(card)
    if shapes.get("smokeShrink") and "smoke" not in morphed:
        notes += _size_move(doc, smoke_pt, "shrink", 100, True)
    for card in shapes.get("mixed") or ():
        notes += _mix_sizes(doc, _rules(doc, MORPH_RULES.get(card, ()), "ParticleRuleDictionary"))
    if "sparkKeys" in shapes:
        rows = palette_rows(int(shapes.get("sparkKeys") or 0), bool(shapes.get("sparkBlink")),
                            shapes.get("sparkA") or (1, 1, 1), shapes.get("sparkB") or (1, 1, 1))
        for rule in _rules(doc, ("sp_sparks",), "ParticleRuleDictionary"):
            notes += _palette(doc, rule, rows)
        if rows:
            notes.append(f"shape: sparks use {len(rows)} colour keys" + (" with a blink" if shapes.get("sparkBlink") else ""))
    if shapes.get("signGrow"):
        # The shipped exe ran _grow here. That writer stored KeyframeTime y as 0 before 1.6.5, and the
        # game plays y as 1/dt, so the tag steps from key to key. A customer pack exported
        # by that exe has the template times with every size-key y at 0 (0, 0.2567, 0.46205,
        # 1.30897, 1.35125, 1.5525 on a 1.25x curve). Leave the keys the template and the
        # tag move already wrote, rates included.
        notes.append("shape: name tag keeps its size keys")
    if shapes.get("sparkAlign"):
        for rule in _rules(doc, ("sp_sparks",), "ParticleRuleDictionary"):
            notes += _set_align(doc, rule, "0")
    if shapes.get("smokeAlign"):
        for rule in _rules(doc, ("sp_smoke", "sp_smoke_big"), "ParticleRuleDictionary"):
            notes += _set_align(doc, rule, "1")
    for card in shapes.get("pieceAlign") or ():
        for rule in _rules(doc, MORPH_RULES.get(card, ()), "ParticleRuleDictionary"):
            notes += _set_align(doc, rule, "1")
    for card, deg in (shapes.get("spin") or {}).items():
        if card not in MORPH_RULES:
            continue
        rules = _rules(doc, MORPH_RULES[card], "ParticleRuleDictionary")
        notes += _spin(doc, rules, float(deg))
        if rules:
            notes.append(f"shape: {card} spins")
    for card in shapes.get("drift") or ():
        if card not in DRIFT_CARDS:
            continue
        rules = _rules(doc, MORPH_RULES[card], "ParticleRuleDictionary")
        notes += _drift(doc, rules)
        if rules:
            notes.append(f"shape: {card} pieces each start at their own angle")
    for card, pct in (shapes.get("fade") or {}).items():
        if card not in MORPH_RULES:
            continue
        rules = _rules(doc, MORPH_RULES[card], "ParticleRuleDictionary")
        notes += _fade(doc, rules, float(pct))
        if rules:
            notes.append(f"shape: {card} fades out")
    for name, shape in (("fadeIn", FADE_IN), ("flicker", FLICKER)):        # after Fade out, which rewrites the alpha
        for card in shapes.get(name) or ():
            notes += _alpha_shape(doc, _rules(doc, MORPH_RULES.get(card, ()), "ParticleRuleDictionary"), shape,
                                  f"shape.{name}")
    for kind, key, rules, square in (("star", "sparkShape", ("sp_sparks",), True),
                                    ("sphere", "marbleShape", MORPH_RULES["marbles"], False)):
        if shapes.get(key) != kind:
            continue
        tex, extra = _bake(doc, kind, dds_dir)
        notes += extra
        if not tex:
            continue
        for rule in _rules(doc, rules, "ParticleRuleDictionary"):
            notes += _point_texture(doc, rule, tex, square)
    return notes


if __name__ == "__main__":
    here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    written = write_preview(os.path.join(here, "web", "ui-kit"))
    print("\n".join(written.values()))
