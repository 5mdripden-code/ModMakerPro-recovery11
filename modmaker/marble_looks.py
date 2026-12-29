"""Marbles texture library (docs/build-book/MARBLES-TEXTURE-LIBRARY.md), behind a flag. Test build only.

Every look is our own procedural art, drawn by ``render()`` below (no file from a studied pack, a game or a third-party
set). ``python -m modmaker.marble_looks`` writes each master (assets/marbles/<id>.png, 128 px RGBA, the proven
picture size: VALUE-RANGES.md picture.texture), the page thumb (web/ui-kit/marbles/<id>.png, the same pixels) and
the manifest (assets/marbles/looks.json) with each look's round-check result.

A look is listed only when it passes, and only as far as the flag allows:
  * off (MODMAKER_MARBLES_LIBRARY=0, or devFlags.marbles_library false): no library; ``hs-marbles-look`` only
    takes "custom", so a saved design exports what it did before;
  * "1" (MODMAKER_MARBLES_LIBRARY=1, or settings.json devFlags.marbles_library true; the 1.3.0 release default,
    RC_DEFAULT): the looks Jay signed off (``status: approved``, SIGNOFF below). Jay signed off all 16 for the
    all-in-one test build on 2026-11-08 ("i give ok") without an in-game film, so ``checks.inGame`` stays "unproven";
  * "review" (MODMAKER_MARBLES_LIBRARY=review, or devFlags.marbles_library "review"): also the candidates that pass
    every check this repo can run (round check here, export on the stand-in engine in tests). Each says "Candidate,
    not signed off" on the page and in the build notes.

Export (``bake``): only the picked look goes into the pack, as ``ptfx_sp_picture`` (128 x 128 legacy DXT5 with a
mip chain and real transparent alpha corners, BlendSet 0), and the copied ``sp_marbles`` rule's diffusetex2
points at it. The stock gumball atlas ``ptfx_model_multi_objects_02`` is never overwritten. No emitter, event, technique or BlendSet
changes, so the GPU budget is the same as Custom colours. My picture already holding ``ptfx_sp_picture`` refuses
the export (the two cannot share the one slot; MARBLES-TEXTURE-LIBRARY.md "Still Jay's call" 3).
Unproven in game: the gumball draws frame 0 of the ptfx_model_multi_objects_02 atlas with DiffuseMode 4 (luminance,
HANDBOOK.md "true-colour material"), so a single image may draw as one atlas cell, and a full-colour look's own colours
may read as grey x tint. Tintable (white) looks are the ones the material is known to colour.
"""
from __future__ import annotations

import json
import math
import os
import re
from typing import Any, Dict, List, Optional

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, "assets", "marbles")
MANIFEST = os.path.join(ASSETS, "looks.json")
WEB_DIR = os.path.join(os.path.dirname(HERE), "web", "ui-kit", "marbles")
WEB_REL = "marbles"
FLAG_ENV = "MODMAKER_MARBLES_LIBRARY"
FLAG_SETTING = "marbles_library"
CUSTOM = "custom"
TEXTURE = "ptfx_sp_picture"
PX = 128
RADIUS = 0.40            # of the square: a 10 % margin keeps the edge inside every mip
BUDGET_BYTES = 2 * 1024 * 1024

# Chips, in the spec's order.
CATEGORIES = (("glass", "Glass"), ("swirl", "Swirl"), ("galaxy", "Galaxy/Space"), ("solid", "Solid"),
              ("metal", "Metallic"), ("pearl", "Pearl/Shiny"), ("pattern", "Patterned"), ("shapes", "Shapes"))
FAMILIES = ("white", "grey", "silver", "gold", "red", "orange", "amber", "yellow", "green", "teal", "blue",
            "purple", "pink", "black", "multi")

# id, name, category, colour family, tint (white master the colour pickers tint), recipe, recipe colours
LOOKS = (
    ("glass-clear", "Clear glass", "glass", "white", True, "glass", ()),
    ("glass-frosted", "Frosted glass", "glass", "white", True, "frosted", ()),
    ("glass-cats-eye-blue", "Blue cat's eye", "glass", "blue", False, "catseye", ((0.16, 0.42, 0.95),)),
    ("glass-cats-eye-red", "Red cat's eye", "glass", "red", False, "catseye", ((0.92, 0.18, 0.16),)),
    ("swirl-candy", "Candy swirl", "swirl", "pink", False, "swirl", ((0.98, 0.55, 0.78), (0.98, 0.96, 0.98))),
    ("swirl-ocean", "Ocean swirl", "swirl", "teal", False, "swirl", ((0.10, 0.55, 0.62), (0.20, 0.36, 0.92))),
    ("swirl-sunset", "Sunset swirl", "swirl", "orange", False, "swirl", ((0.98, 0.50, 0.12), (0.99, 0.84, 0.25))),
    ("galaxy-nebula", "Nebula", "galaxy", "purple", False, "galaxy", ((0.10, 0.03, 0.20), (0.75, 0.30, 0.95))),
    ("galaxy-deep", "Deep space", "galaxy", "blue", False, "galaxy", ((0.02, 0.04, 0.14), (0.25, 0.55, 1.00))),
    ("solid-gloss", "Gloss", "solid", "white", True, "solid", ()),
    ("metal-chrome", "Chrome", "metal", "silver", False, "metal", ((0.92, 0.93, 0.96),)),
    ("metal-gold", "Gold", "metal", "gold", False, "metal", ((1.00, 0.78, 0.30),)),
    ("pearl-white", "Pearl", "pearl", "white", True, "pearl", ()),
    ("pattern-dots", "Polka dots", "pattern", "white", True, "dots", ()),
    ("pattern-stripes", "Stripes", "pattern", "white", True, "stripes", ()),
    ("shapes-ring", "Ring", "shapes", "white", True, "ring", ()),
)


# --------------------------------------------------------------------------- art
def _np():
    import numpy as np
    return np


def _noise(seed: int, cells: int, px: int):
    """Smooth value noise in 0..1 (bicubic-upsampled random grid; deterministic for a seed)."""
    np = _np()
    from PIL import Image
    grid = np.random.RandomState(seed).rand(cells, cells).astype("float32")
    img = Image.fromarray((grid * 255).astype("uint8"), "L").resize((px, px), Image.BICUBIC)
    return np.asarray(img, dtype="float32") / 255.0


def _smooth(e0: float, e1: float, x):
    np = _np()
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def render(look_id: str, px: int = PX):
    """The look as an RGBA PIL image: a lit sphere on a transparent square. Straight alpha; transparent pixels hold
    the edge colour (no dark halo in the mips); the corners are fully transparent."""
    np = _np()
    from PIL import Image
    row = next((x for x in LOOKS if x[0] == look_id), None)
    if row is None:
        raise KeyError(look_id)
    _id, _name, _cat, _fam, _tint, recipe, cols = row
    c = (px - 1) / 2.0
    rad = RADIUS * px
    jj, ii = np.mgrid[0:px, 0:px].astype("float32")
    x, y = (ii - c) / rad, (jj - c) / rad
    d = np.sqrt(x * x + y * y)
    inside = d <= 1.0
    s = np.where(inside, 1.0, 1.0 / np.maximum(d, 1e-6))        # outside: the edge colour, extended outwards
    xs, ys = x * s, y * s
    z = np.sqrt(np.clip(1.0 - xs * xs - ys * ys, 0.0, 1.0))
    light = np.array([-0.45, -0.55, 0.70], "float32")
    light /= np.linalg.norm(light)
    ndl = np.clip(xs * light[0] + ys * light[1] + z * light[2], 0.0, 1.0)
    half = light + np.array([0, 0, 1], "float32")
    half /= np.linalg.norm(half)
    ndh = np.clip(xs * half[0] + ys * half[1] + z * half[2], 0.0, 1.0)
    rim = (1.0 - z) ** 3
    theta = np.arctan2(ys, xs)
    seed = sum(ord(ch) for ch in look_id)
    white = np.ones((px, px, 3), "float32")

    def mix(a, b, t):
        return a * (1 - t[..., None]) + b * t[..., None]

    def col(rgb):
        return np.broadcast_to(np.array(rgb, "float32"), (px, px, 3))

    spec_p, spec_w, amb, glow = 60.0, 0.95, 0.30, 0.0
    if recipe in ("glass", "frosted", "catseye"):
        base = white * (0.62 + 0.18 * z)[..., None]
        caustic = np.exp(-(((xs - 0.38) ** 2 + (ys - 0.42) ** 2) / 0.09))
        base = base + 0.35 * caustic[..., None]
        if recipe == "frosted":
            n = _noise(seed, 18, px)
            base = base * (0.88 + 0.16 * n)[..., None]
            spec_p, spec_w = 10.0, 0.35
        if recipe == "catseye":
            vane = np.zeros((px, px), "float32")
            twist = 1.7 * z
            for k in range(3):
                a = twist + k * math.pi / 3
                u = xs * np.cos(a) - ys * np.sin(a)
                vane = np.maximum(vane, np.exp(-(u / (0.10 * (1.0 - 0.6 * d.clip(0, 1)) + 0.02)) ** 2))
            vane = vane * _smooth(0.95, 0.55, d)
            base = mix(base, col(cols[0]) * (0.55 + 0.45 * z)[..., None], np.clip(vane, 0, 1))
        albedo = base
        amb, rim_w = 0.55, 0.30
        lit = albedo * (amb + (1 - amb) * ndl)[..., None] - rim_w * rim[..., None] * 0.5
    elif recipe == "swirl":
        t = 0.5 + 0.5 * np.sin(3.0 * theta + 7.0 * d + 3.0 * z)
        albedo = mix(col(cols[0]), col(cols[1]), _smooth(0.35, 0.65, t))
        lit = albedo * (amb + (1 - amb) * ndl)[..., None]
    elif recipe == "galaxy":
        n1, n2 = _noise(seed, 10, px), _noise(seed + 7, 26, px)
        cloud = _smooth(0.45, 0.95, 0.65 * n1 + 0.35 * n2)
        albedo = mix(col(cols[0]), col(cols[1]), cloud * 0.85)
        rs = np.random.RandomState(seed + 13)
        stars = np.zeros((px, px), "float32")
        for _ in range(28):
            sx, sy = rs.uniform(-0.8, 0.8, 2)
            r2 = (xs - sx) ** 2 + (ys - sy) ** 2
            stars = np.maximum(stars, np.exp(-r2 / rs.uniform(0.0004, 0.0016)))
        albedo = albedo + stars[..., None]
        amb, glow = 0.55, 0.0
        lit = albedo * (amb + (1 - amb) * ndl)[..., None]
        spec_w = 0.7
    elif recipe == "metal":
        rz = 2 * z * z - 1                                     # reflected view ray, y up is -ys
        ry = -2 * z * ys
        env = 0.25 + 0.75 * _smooth(-0.1, 0.6, ry) - 0.45 * np.exp(-((ry + 0.05) / 0.12) ** 2) + 0.12 * rz
        albedo = col(cols[0]) * np.clip(env, 0.05, 1.2)[..., None]
        lit = albedo * (0.75 + 0.25 * ndl)[..., None]
        spec_p, spec_w = 120.0, 1.0
    elif recipe == "pearl":
        fres = 1.0 - z
        hue = np.stack([0.98 + 0.02 * np.cos(6 * fres), 0.95 + 0.04 * np.cos(6 * fres + 2.1),
                        0.96 + 0.04 * np.cos(6 * fres + 4.2)], -1)
        albedo = white * hue * (0.92 + 0.08 * z)[..., None]
        lit = albedo * (0.55 + 0.45 * ndl)[..., None]
        spec_p, spec_w = 18.0, 0.45
    elif recipe == "dots":
        p = np.stack([xs, ys, z], -1) * 2.6
        f = p - np.floor(p) - 0.5
        dist = np.sqrt((f * f).sum(-1))
        albedo = white * (1.0 - 0.55 * _smooth(0.24, 0.20, dist))[..., None]
        lit = albedo * (amb + (1 - amb) * ndl)[..., None]
    elif recipe == "stripes":
        band = np.abs(np.sin(5.0 * (ys * 0.8 + z * 0.6)))
        albedo = white * (1.0 - 0.5 * _smooth(0.45, 0.30, band))[..., None]
        lit = albedo * (amb + (1 - amb) * ndl)[..., None]
    elif recipe == "ring":
        # a raised band round a tilted equator, its edges shaded like a bevel
        tilt = 0.45
        u = ys * math.cos(tilt) + z * math.sin(tilt) * 0.6 - xs * 0.25
        band = _smooth(0.20, 0.13, np.abs(u))
        bevel = np.clip(-u / 0.17, -1, 1) * band * (1 - band) * 2.2
        albedo = white * (0.70 + 0.28 * band + 0.10 * bevel)[..., None]
        lit = albedo * (amb + (1 - amb) * ndl)[..., None]
        spec_p, spec_w = 40.0, 0.85
    else:                                                       # solid
        albedo = white * 0.95
        lit = albedo * (amb + (1 - amb) * ndl)[..., None]
    spec = (ndh ** spec_p) * spec_w
    rgb = np.clip(lit + spec[..., None] + glow, 0.0, 1.0)
    alpha = np.clip((rad - d * rad) / 1.5 + 0.5, 0.0, 1.0)        # ~1.5 px feather on the circle
    out = np.dstack([rgb, alpha])
    return Image.fromarray(np.round(out * 255).astype("uint8"), "RGBA")


# --------------------------------------------------------------------------- checks
def round_check(img) -> Dict[str, Any]:
    """MARBLES-TEXTURE-LIBRARY.md step 3 and 4, automated: square power of two, transparent corners, opaque centre,
    nothing drawn outside the circle, coverage of the circle, and no square edge on a dark, mid and light
    background. ``ok`` is the verdict; the rest is the evidence the manifest keeps."""
    np = _np()
    a = np.asarray(img.convert("RGBA"), dtype="float32")
    h, w = a.shape[:2]
    alpha = a[..., 3] / 255.0
    rad = RADIUS * w
    c = (w - 1) / 2.0
    jj, ii = np.mgrid[0:h, 0:w]
    d = np.sqrt((ii - c) ** 2 + (jj - c) ** 2)
    k = max(2, w // 16)
    corners = [alpha[:k, :k], alpha[:k, -k:], alpha[-k:, :k], alpha[-k:, -k:]]
    coverage = float(alpha.mean())
    want = math.pi * rad * rad / (w * h)
    square = []
    for bg in ((16, 16, 20), (128, 128, 128), (240, 240, 240)):
        comp = a[..., :3] * alpha[..., None] + np.array(bg, "float32") * (1 - alpha[..., None])
        ring = (d > rad + 2)
        square.append(float(np.abs(comp[ring] - np.array(bg, "float32")).max()) if ring.any() else 0.0)
    clear = a[..., :3][alpha == 0]
    out = {"size": [w, h], "pow2": w == h and w & (w - 1) == 0 and w <= 1024,
           "cornersClear": all(float(x.max()) == 0.0 for x in corners),
           "centreOpaque": float(alpha[int(c) - 2:int(c) + 3, int(c) - 2:int(c) + 3].min()) == 1.0,
           "outsideClear": float(alpha[d > rad + 2].max()) == 0.0,
           "insideOpaque": float(alpha[d < rad - 2].min()) == 1.0,
           "coverage": round(coverage, 4), "coverageWant": round(want, 4),
           "squareEdge": max(square), "darkHalo": bool(clear.size and float(clear.max()) == 0.0)}
    out["ok"] = bool(out["pow2"] and out["cornersClear"] and out["centreOpaque"] and out["outsideClear"]
                     and out["insideOpaque"] and abs(coverage - want) <= 0.02 * want + 0.005
                     and out["squareEdge"] == 0.0 and not out["darkHalo"])
    return out


# --------------------------------------------------------------------------- manifest, flag, listing
def master_path(look_id: str) -> str:
    return os.path.join(ASSETS, look_id + ".png")


def load() -> Dict[str, Any]:
    try:
        with open(MANIFEST, encoding="utf-8") as fh:
            return json.load(fh)
    except (OSError, ValueError):
        return {"looks": []}


def _setting() -> Any:
    try:
        from modmaker.settings import load_settings
        dev = load_settings().get("devFlags") or {}
    except Exception:
        return None
    return dev.get(FLAG_SETTING) if isinstance(dev, dict) else None


RC_DEFAULT = "on"    # 1.3.0 release: on, as in ff75d3a (Jay 2026-11-08: "alll three right why not")

# Jay's sign-off per look: a look listed here is "approved" while its master passes the round check. Not a game result.
JAY_OK = {"by": "Jay", "date": "2026-11-08", "words": "i give ok",
          "scope": "include in the all-in-one test build (no in-game film)"}
SIGNOFF: Dict[str, Dict[str, str]] = {lid: JAY_OK for lid, *_ in LOOKS}


def mode() -> str:
    """'off', 'on' (signed-off looks only) or 'review' (also the candidates that pass every check here). Unset, the
    RC_DEFAULT ("on" in the 1.3.0 release)."""
    env = os.environ.get(FLAG_ENV, "").strip().lower()
    if env in ("0", "off", "false"):
        return "off"
    if env in ("1", "on", "true"):
        return "on"
    if env == "review":
        return "review"
    dev = _setting()
    if dev is True:
        return "on"
    if isinstance(dev, str) and dev.strip().lower() == "review":
        return "review"
    if dev is False or (isinstance(dev, str) and dev.strip().lower() in ("0", "off", "false")):
        return "off"
    return RC_DEFAULT


_checked: Dict[str, bool] = {}


def _passes(row: Dict[str, Any]) -> bool:
    """The master is on disk and still passes the round check (a look that fails is hidden, never shown broken)."""
    lid = str(row.get("id") or "")
    if lid not in _checked:
        ok = False
        try:
            from PIL import Image
            with Image.open(master_path(lid)) as im:
                ok = round_check(im)["ok"] and im.size == (PX, PX)
        except Exception:
            ok = False
        _checked[lid] = ok and bool((row.get("checks") or {}).get("round", {}).get("ok"))
    return _checked[lid]


def listed(m: Optional[str] = None) -> List[Dict[str, Any]]:
    m = mode() if m is None else m
    if m == "off":
        return []
    want = ("approved",) if m == "on" else ("approved", "candidate")
    rank = {f: i for i, f in enumerate(FAMILIES)}
    rows = [r for r in load().get("looks") or [] if r.get("status") in want and _passes(r)]
    return sorted(rows, key=lambda r: ([c for c, _ in CATEGORIES].index(r["cat"]), rank.get(r["family"], 99),
                                       r["name"].lower()))


def find(look_id: str, m: Optional[str] = None) -> Optional[Dict[str, Any]]:
    return next((r for r in listed(m) if r["id"] == look_id), None)


def clean(value: Any) -> str:
    """hs-marbles-look from the page: "custom", or a look the flag lists. Anything else is refused."""
    v = str(value or CUSTOM).strip().lower()
    if v == CUSTOM:
        return CUSTOM
    if find(v) is None:
        from modmaker.headshot import HeadshotError
        raise HeadshotError("That marble look isn't in this build's library.")
    return v


def page() -> Dict[str, Any]:
    """What the page's library shows (getMarbleLooks). Hidden looks are not named."""
    m = mode()
    rows = listed(m)
    est = dds_bytes(PX)
    return {"ok": True, "mode": m, "on": m != "off", "review": m == "review",
            "categories": [{"id": c, "label": l} for c, l in CATEGORIES],
            "families": list(FAMILIES), "budgetBytes": BUDGET_BYTES, "textureBytes": est,
            "approved": sum(1 for r in rows if r["status"] == "approved"),
            "looks": [{"id": r["id"], "name": r["name"], "cat": r["cat"], "family": r["family"], "tint": r["tint"],
                       "status": r["status"], "thumb": f"{WEB_REL}/{r['id']}.png"} for r in rows]}


def dds_bytes(px: int, mips: Optional[int] = None) -> int:
    """Legacy DXT5 with a mip chain down to 4 x 4: 16 bytes per 4 x 4 block + the 128-byte header."""
    if mips is None:
        mips, s = 0, px
        while s >= 4:
            mips += 1
            s //= 2
    total, s = 128, px
    for _ in range(mips):
        total += max(1, (s + 3) // 4) ** 2 * 16
        s = max(1, s // 2)
    return total


# --------------------------------------------------------------------------- export
def _white_colour(item: str) -> str:
    """A full-colour look keeps its own colours: the rule's colour keys go white (alpha kept), as My picture does."""
    def block(name: str, text: str) -> str:
        key = f"<Name>{name}</Name>"
        at = text.find(key)
        if at < 0:
            return text
        nxt = text.find("<Name>", at + len(key))
        end = nxt if nxt > 0 else len(text)
        chunk = re.sub(r'<KeyframeValue x="[^"]*" y="[^"]*" z="[^"]*" w="([^"]*)" />',
                       r'<KeyframeValue x="1" y="1" z="1" w="\1" />', text[at:end])
        return text[:at] + chunk + text[end:]
    for name in ("ptxu_Colour:m_rgbaMinKFP", "ptxu_Colour:m_rgbaMaxKFP"):
        item = block(name, item)
    return item


def preview_colour(doc, look_id: str, rule: str) -> List[str]:
    """The preview workers' copy (no texture folder): the stock texture stays, the page draws the look; a full-colour
    look still gets its white colour keys, so the preview's tint is the export's."""
    row = find(look_id)
    if row is None or row["tint"]:
        return [f"marbles look {look_id}: preview keeps the stock texture (the page draws the look)"]
    s, e = doc.span("ParticleRuleDictionary", rule)
    doc._edit(s, e, _white_colour(doc.x[s:e]))
    return [f"marbles look {look_id}: preview keeps the stock texture (the page draws the look); colour keys white"]


def _diffuse_item(xml: str):
    """(start, end, text) of the first DIFFUSE entry in the TextureDictionary (every entry has the same tags)."""
    a, b = xml.find("<TextureDictionary>"), xml.find("</TextureDictionary>")
    if a < 0 or b < a:
        return None
    for m in re.finditer(r"<Item>.*?</Item>", xml[a:b], re.S):
        if "<Usage>DIFFUSE</Usage>" in m.group(0) and "<FileName>" in m.group(0):
            return a + m.start(), a + m.end(), m.group(0)
    return None



def mip_count(size: int) -> int:
    """Levels from ``size`` down to 4 (DXT5's smallest regular block)."""
    n, s = 0, int(size)
    while s >= 4:
        n += 1
        s //= 2
    return n


def encode_dxt5_look(image, size: int = PX):
    """Square RGBA image to a legacy DXT5 DDS (not BC7 / DX10) with a mip chain down to 4."""
    import struct
    from PIL import Image
    from modmaker.shape_art import _dxt5_block
    im = image.convert("RGBA")
    if im.size != (size, size):
        im = im.resize((size, size), Image.Resampling.LANCZOS)
    if size < 4 or (size & (size - 1)):
        raise ValueError(f"a marble look must be a square power of two at least 4, not {size}")
    levels = []
    cur, s = im, size
    while s >= 4:
        px = cur.load()
        blocks = bytearray()
        for by in range(0, s, 4):
            for bx in range(0, s, 4):
                pix = [px[bx + x, by + y] for y in range(4) for x in range(4)]
                blocks += _dxt5_block(pix)
        levels.append(bytes(blocks))
        s //= 2
        if s >= 4:
            cur = cur.resize((s, s), Image.Resampling.LANCZOS)
    payload = b"".join(levels)
    mips = len(levels)
    flags = 0x1 | 0x2 | 0x4 | 0x1000 | 0x20000 | 0x80000
    header = struct.pack("<4sIIIIIII", b"DDS ", 124, flags, size, size, len(levels[0]), 0, mips)
    header += b"\0" * 44
    header += struct.pack("<II4sIIIII", 32, 0x4, b"DXT5", 0, 0, 0, 0, 0)
    header += struct.pack("<IIIII", 0x1000 | 0x400000 | 0x8, 0, 0, 0, 0)
    if len(header) != 128:
        raise ValueError("DDS header must be 128 bytes")
    return header + payload, mips


def write_dxt5_look(png_path: str, dds_path: str, size: int = PX) -> int:
    """Encode a PNG to ``dds_path`` as legacy DXT5, via rename-swap (never in-place)."""
    from PIL import Image
    from modmaker.stock_effects import _replace
    with Image.open(png_path) as im:
        data, mips = encode_dxt5_look(im, size)
    tmp = dds_path + ".new"
    os.makedirs(os.path.dirname(os.path.abspath(dds_path)) or ".", exist_ok=True)
    with open(tmp, "wb") as fh:
        fh.write(data)
    _replace(tmp, dds_path)
    return mips


def corner_alpha(dds: bytes, x: int, y: int, width: int) -> int:
    """Decoded DXT5 alpha of one texel on mip 0 (for the export test)."""
    if len(dds) < 128 or dds[:4] != b"DDS ":
        raise ValueError("not a DDS")
    bx, by = x // 4, y // 4
    off = 128 + (by * (width // 4) + bx) * 16
    a0, a1 = dds[off], dds[off + 1]
    bits = int.from_bytes(dds[off + 2:off + 8], "little")
    idx = (bits >> (3 * ((y % 4) * 4 + (x % 4)))) & 7
    if a0 > a1:
        levels = [a0, a1] + [((7 - k) * a0 + k * a1) // 7 for k in range(1, 7)]
    else:
        levels = [a0, a1] + [((5 - k) * a0 + k * a1) // 5 for k in range(1, 5)] + [0, 255]
    return levels[idx]


def bake(doc, look_id: str, rule: str, dds_dir: str, encode=None) -> List[str]:
    """Put the one picked look in the pack and point ``rule`` (sp_marbles) at it. Raises HeadshotError."""
    from modmaker import blend_policy, glitter_png
    from modmaker.headshot import HeadshotError
    from modmaker.pack_validator import read_dds_info
    from modmaker.proven_slots import _set_tag, _texture_item
    row = find(look_id)
    if row is None:
        raise HeadshotError("That marble look isn't in this build's library.")
    if _texture_item(doc.x, TEXTURE) is not None:
        raise HeadshotError("A marble look and My picture both need the one picture texture. Turn My picture off, "
                            "or pick Custom colours")
    s, e = doc.span("ParticleRuleDictionary", rule)
    seg = doc.x[s:e]
    blend = re.search(r'<BlendSet value="([^"]*)"', seg)
    src = _texture_item(doc.x, "ptfx_sp_sign") or _diffuse_item(doc.x)   # the gumball's atlas is the game's, not in the pack
    if blend is None or src is None:
        raise HeadshotError(f"A marble look needs a texture entry to copy and {rule}'s BlendSet, and this template "
                            "has neither")
    os.makedirs(dds_dir, exist_ok=True)
    dds = os.path.join(dds_dir, TEXTURE + ".dds")
    if encode is not None:
        encode(master_path(look_id), dds, PX)
    else:
        write_dxt5_look(master_path(look_id), dds, PX)
    with open(dds, "rb") as fh:
        data = fh.read()
    info = read_dds_info(data)
    if not info.get("ok") or (info.get("width"), info.get("height")) != (PX, PX):
        raise HeadshotError(f"the marble look {look_id} did not encode to a {PX} x {PX} texture ({info})")
    item = re.sub(r"(<Name>diffusetex2</Name>.*?<TextureName>)[^<]*(</TextureName>)",
                  lambda m: m.group(1) + TEXTURE + m.group(2), seg, count=1, flags=re.S)
    entry = src[2]
    for tag, value in (("Name", TEXTURE), ("Width", info["width"]), ("Height", info["height"]),
                       ("MipLevels", info["mips"]), ("Format", info["format"]), ("FileName", TEXTURE + ".dds")):
        entry = _set_tag(entry, tag, str(value))
    probe = doc.x[:src[0]] + entry + "\n" + doc.x[src[0]:]
    got = blend_policy.for_rule(probe, item, dds_dir)[0]
    if got != blend.group(1):
        os.remove(dds)
        raise HeadshotError(f"the marble look {look_id} would need BlendSet {got}, but {rule}'s BlendSet "
                            f"{blend.group(1)} stays as copied")
    if not row["tint"]:
        item = _white_colour(item)
    doc._edit(s, e, item)
    a = doc.x.find(src[2])
    indent = doc.x[doc.x.rfind("\n", 0, a) + 1:a]
    doc._edit(a, a, entry + "\n" + indent)
    what = ("candidate, not signed off: in game unproven" if row["status"] != "approved"
            else "signed off for the test build: in game unproven")
    return [f"marbles look {look_id} ({row['name']}, {what}): {TEXTURE} {info['width']} x {info['height']} "
            f"{info['format']} mips={info['mips']}, {len(data)} bytes; only this look is in the pack"
            + ("" if row["tint"] else "; colour keys white (the look's own colours)")]


# --------------------------------------------------------------------------- generator
def generate(write: bool = True) -> Dict[str, Any]:
    """Draw every look, check it, and (write) save the masters, page thumbs and the manifest. A look is "approved" only
    through SIGNOFF (a hand edit of the manifest is overwritten); a game result already in the manifest
    (checks.inGame) is kept; a look that fails its check is written as status "failed" (never listed)."""
    old = {r["id"]: r for r in load().get("looks") or []}
    rows = []
    for lid, name, cat, fam, tint, _recipe, _cols in LOOKS:
        img = render(lid)
        chk = round_check(img)
        prev = old.get(lid) or {}
        signoff = SIGNOFF.get(lid)
        status = ("approved" if signoff else "candidate") if chk["ok"] else "failed"
        rows.append({"id": lid, "name": name, "cat": cat, "family": fam, "tint": tint, "status": status,
                     "origin": "procedural: modmaker/marble_looks.py render() (our own art, no third-party source)",
                     "signoff": dict(signoff) if status == "approved" else None,
                     "checks": {"round": chk, "export": "stand-in engine: tests/test_marbles_library.py",
                                "inGame": (prev.get("checks") or {}).get("inGame") or "unproven"}})
        if write:
            os.makedirs(ASSETS, exist_ok=True)
            os.makedirs(WEB_DIR, exist_ok=True)
            img.save(master_path(lid), optimize=True)
            img.save(os.path.join(WEB_DIR, lid + ".png"), optimize=True)
    doc = {"note": "Generated by python -m modmaker.marble_looks. status: approved (Jay signed off: signoff says "
                   "when and for what; checks.inGame is the game result), candidate (passes the checks here, not "
                   "signed off) or failed (hidden).",
           "size": PX, "looks": rows}
    if write:
        with open(MANIFEST, "w", encoding="utf-8", newline="\n") as fh:
            json.dump(doc, fh, indent=1)
            fh.write("\n")
        _checked.clear()
    return doc


if __name__ == "__main__":
    d = generate()
    print(f"{len(d['looks'])} looks: " + ", ".join(f"{r['id']} {r['status']}" for r in d["looks"]))
