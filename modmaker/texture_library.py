"""Texture library v1: a shape on the Marbles card and the Confetti card.

Classic (the default) does not touch the pack. Any other shape is included on every
export, including one made without a pass. There is no paid gate.

Each shape is its own texture, ``ptfx_sp_lib_<shape>`` for marbles and
``ptfx_sp_lib_<shape>_c`` for confetti. Never ``ptfx_sp_picture`` (that name is My
picture) and never a stock sheet. The stock DDS files are not opened for write.

A library shape is one picture: the copies' frame ids move to 0. Classic stays on
the stock sheet (frames 11-15, the stock colours) and ignores colour mode.

Tint with my colours is DiffuseMode 4: the card colour multiplies a luminance
mask (bevel, outline and cutouts stay in the grey), and the alpha is the mask.
Keep picture colours is DiffuseMode 0 on the full colour art, after the white
rim is recoloured from the picture so a mip does not bleach a light outline.
Picking a shape doubles the marble count. Confetti pieces are scaled by
``CONFETTI_SHAPE_SCALE``.

The marble DDS files are the design tint masters (``masks/<id>-tint.png``) encoded
with ``gen_art.encode_fixed``. Confetti DDS stay the full-colour art for Keep.
``write_assets`` only fills a file that is missing. It does not replace a file
that is already there.
"""
from __future__ import annotations

import json
import math
import os
from typing import Any, Dict, List, Optional, Sequence, Tuple, Union

from modmaker import shape_art

CLASSIC = "classic"
PNG = "png"
PX = 128
# 128, 64, 32, 16, 8, 4. The in-game white star was DXT5 128 with 6 mips.
MIPS = 6
# The 122 library textures (lib/<id>.dds) since 1.7.4 texq: 256 px BC7, full mip chain 256 .. 1, pre-encoded by
# tools/register_library_textures.py (encode_library) from the 128 px masters. The 128 px DXT5 with 6 mips was the
# in-game "stair-stepped edges": DXT5's 8-level alpha ramp dropped the faint rim (every texel under 18 in a block
# that also holds 255 became clear) and the chain stopped at 4 px with a hole cut under alpha 24. BC7 is the format
# of the name tag and the lightning bolt in game. Your PNG and the bundled shapes above stay PX / DXT5 (the app
# encodes those itself and has no BC7 encoder).
LIB_PX = 256
LIB_MIPS = 9
LIB_FORMAT = "D3DFMT_BC7"
LIB_BYTES = 148 + sum(max(1, (LIB_PX >> i) // 4) ** 2 * 16 for i in range(LIB_MIPS))   # 87,556
# 1.7.5 texture-audit swaps (POLISH-LIST Q1): the flagged bundled shapes (crown, heart, sp-logo, and the sparkle tint mask)
# are rebuilt the same way, LIB_PX BC7 with every mip, by tools/build_texture_swaps_175.py (the SP logo from the official
# crest v2). Their keep-colours confetti file is shipped finished (rim already recoloured at build time), so a BC7 file
# is packed as it is; the 128 px DXT5 shapes (star, skull, diamond, the sparkle picture) keep the decode + repair path.
BUNDLED_BC7: Tuple[str, ...] = ("crown-confetti.dds", "crown-marbles.dds", "heart-confetti.dds", "heart-marbles.dds",
                                "sp-logo-confetti.dds", "sp-logo-marbles.dds", "sparkle-marbles.dds")
MARBLE_COUNT_SCALE = 2


def marble_pieces(count: float) -> int:
    """How many picture marbles Amount makes. From 20 up twice the number, as always. 1.9.3: Amount goes down to 1 and 1 is one
    marble, so up to 10 it is exactly the number, and in between it climbs to the old line. texture-library.js pieces() is the same."""
    n = int(count)
    return n * MARBLE_COUNT_SCALE if n >= 20 else n if n <= 10 else 10 + (n - 10) * 3

CONFETTI_SHAPE_SCALE = 1.75
ALPHA_CUT = 24
PICTURE_TEX = "ptfx_sp_picture"
STOCK_MARBLES = "ptfx_model_multi_objects_02"
STOCK_CONFETTI = "ptfx_multi_sheet_003_debris"

# ChatGPT sheet crops for heart and diamond are deferred: the heart crop still has
# neighbor bleed, and diamond has no clean sticker. The files stay on disk. They are
# not a picker choice and they do not export.
DEFERRED: Tuple[str, ...] = ("heart",)  # 2026-12-03: diamond's mask is the full gem, so it is back; heart is cut (Jay)
# id, label. Classic is the default and writes nothing. png is the person's file.
SHAPES: Tuple[Tuple[str, str], ...] = (
    ("classic", "Classic"),
    ("star", "Star"),
    ("skull", "Skull"),
    ("crown", "Crown"),
    ("sparkle", "Chrome sparkle"),
    ("sp-logo", "SP logo"),
    ("png", "Your PNG"),
    ("diamond", "Diamond"),   # after Your PNG (design mockup 2026-12-03)
)
BUNDLED: Tuple[str, ...] = tuple(s for s, _ in SHAPES if s not in (CLASSIC, PNG))
CHOICES: Tuple[str, ...] = tuple(s for s, _ in SHAPES)

# Full-colour stand-ins. Tint uses a luminance mask of this art, not a flat white.
COLOURS: Dict[str, Tuple[int, int, int]] = {
    "star": (255, 79, 163),
    "heart": (226, 59, 59),
    "skull": (244, 237, 228),
    "crown": (245, 197, 66),
    "diamond": (62, 198, 255),
    "sparkle": (210, 224, 236),
    "sp-logo": (124, 92, 255),
}

HERE = os.path.dirname(os.path.abspath(__file__))
ASSET_DIR = os.path.join(HERE, "assets", "texture_library")
WEB_DIR = os.path.join(os.path.dirname(HERE), "web", "ui-kit", "texture-library")
WEB_REL = "texture-library"
# Shipped SP mark. These names are the files in assets/texture_library.
SP_LOGO_MARBLES = "sp-logo-marbles.dds"
SP_LOGO_CONFETTI = "sp-logo-confetti.dds"
PLACEHOLDER_SHAPES = BUNDLED

# Texture library v2 (Jay 2026-12-03: the full library anywhere a texture swap is an option). The 122 approved
# white-mask textures, registered by tools/register_library_textures.py: one tint DDS per id in
# assets/texture_library/lib (LIB_PX BC7 with every mip since 1.7.4), rows in library-extra.json. Tint-first (Keep would only draw white), streak alignment
# for bolts, streaks and tracers. Marbles, Confetti, the Firework texture and the flash all use them.
LIBRARY_FILE = os.path.join(ASSET_DIR, "library-extra.json")
LIBRARY_DIR = os.path.join(ASSET_DIR, "lib")


def _library_rows() -> Tuple[Dict[str, Any], ...]:
    try:
        with open(LIBRARY_FILE, encoding="utf-8") as fh:
            data = json.load(fh)
    except (OSError, ValueError):
        return ()
    rows = data.get("rows") if isinstance(data, dict) else None
    return tuple(r for r in (rows or ()) if isinstance(r, dict) and r.get("id"))


LIBRARY_ROWS = _library_rows()          # every registered row (its DDS is on disk)
# The clipped-edge audit (Jay 2026-12-03, "nothing with cut off edges"): those rows stay registered, never offered.
LIBRARY_HIDDEN: Tuple[str, ...] = tuple(str(r["id"]) for r in LIBRARY_ROWS if r.get("hidden"))
LIBRARY: Tuple[str, ...] = tuple(str(r["id"]) for r in LIBRARY_ROWS if not r.get("hidden"))
LIBRARY_STREAK: Tuple[str, ...] = tuple(str(r["id"]) for r in LIBRARY_ROWS
                                        if r.get("align") == "streak" and not r.get("hidden"))

# The shared Shape registry (design mockup 2026-12-03): the 3 stock flash textures, the live shapes (Classic ...
# Your PNG, Diamond), then the library. One registry and one order for Flash, Confetti, Marbles and Firework.
STOCK_FLASH: Tuple[Tuple[str, str, str], ...] = (("default-glow", "Default glow", "ptfx_glow_rgb"),
                                                  ("starburst", "Starburst sparkle", "ptfx_starbursts_rgb"),
                                                  ("flash-star", "Star", "ptfx_star_rgb"))
STOCK_TEX: Dict[str, str] = {i: t for i, _, t in STOCK_FLASH}
SHAPES = (tuple((i, n) for i, n, _ in STOCK_FLASH) + SHAPES
          + tuple((str(r["id"]), str(r.get("label") or r["id"])) for r in LIBRARY_ROWS if not r.get("hidden")))
CHOICES = tuple(s for s, _ in SHAPES)
# The flash: every library shape (star is the sticker; the stock ptfx_star_rgb is flash-star). No Your PNG yet.
FLASH_LIBRARY: Tuple[str, ...] = BUNDLED + LIBRARY
FLASH_CHOICES: Tuple[str, ...] = tuple(s for s in CHOICES if s != PNG)

MARBLES_KEY = "hs-marbles-lib"
CONFETTI_KEY = "hs-confetti-lib"
MARBLES_PNG = "hs-marbles-png"
CONFETTI_PNG = "hs-confetti-png"
PNG_KEYS = (MARBLES_PNG, CONFETTI_PNG)


def shape_ids() -> List[str]:
    return [s for s, _ in SHAPES]


def label(shape: str) -> str:
    return dict(SHAPES).get(shape, shape)


def active(shape: Optional[str]) -> bool:
    name = str(shape or CLASSIC).strip().lower()
    return name not in ("", CLASSIC) and name not in DEFERRED


def colour_mode(value: Optional[str]) -> str:
    """``tint`` (luminance mask, DiffuseMode 4) or ``keep`` (the picture). Anything else is tint."""
    return "keep" if str(value or "").strip().lower() == "keep" else "tint"


def align_mode(value: Optional[str]) -> str:
    """``streak`` is AlignmentMode 1. Anything else is flat (0)."""
    return "streak" if str(value or "").strip().lower() == "streak" else "flat"


def texture_name(card: str, shape: str) -> str:
    """``ptfx_sp_lib_<shape>`` for marbles, ``ptfx_sp_lib_<shape>_c`` for confetti.

    Hyphens in the shape id become underscores. Never the My picture name, never a
    stock sheet name.
    """
    stock = STOCK_TEX.get(str(shape or "").strip().lower())
    if stock:
        return stock                           # a stock core texture (Default glow, Starburst, flash Star): no DDS
    slug = str(shape or "").strip().lower().replace("-", "_")
    if not slug or slug == CLASSIC:
        raise ValueError("classic does not add a texture")
    if card == "confetti":
        name = f"ptfx_sp_lib_{slug}_c"
    elif card == "marbles":
        name = f"ptfx_sp_lib_{slug}"
    else:
        raise ValueError(f"unknown card {card}")
    if name in (PICTURE_TEX, STOCK_MARBLES, STOCK_CONFETTI) or name.startswith("ptfx_sp_picture"):
        raise ValueError(f"{name} is reserved")
    return name


def asset_dds(card: str, shape: str) -> str:
    if shape in LIBRARY:
        return os.path.join(LIBRARY_DIR, f"{shape}.dds")   # one tint mask for every slot
    kind = "marbles" if card == "marbles" else "confetti"
    return os.path.join(ASSET_DIR, f"{shape}-{kind}.dds")


def thumb_path(shape: str, white: bool = False) -> str:
    suffix = "-w" if white else ""
    return os.path.join(WEB_DIR, f"{shape}{suffix}.png")


def page() -> Dict[str, Any]:
    """What the cards draw. Every shape is listed. No flag and no pass."""
    rows = []
    for shape, name in SHAPES:
        row: Dict[str, Any] = {"id": shape, "label": name}
        if shape in BUNDLED or shape in LIBRARY:
            row["thumb"] = f"{WEB_REL}/{shape}.png"
            row["thumbWhite"] = f"{WEB_REL}/{shape}-w.png"
            row["placeholder"] = False
        if shape in STOCK_TEX:
            row["thumb"] = f"{WEB_REL}/{shape}.png"
            row["stock"] = STOCK_TEX[shape]
            row["picture"] = True
            row["placeholder"] = False
        if shape in LIBRARY:
            row["library"] = True
            row["tintOnly"] = True
            row["align"] = "streak" if shape in LIBRARY_STREAK else "flat"
        rows.append(row)
    return {"ok": True, "on": True, "free": True, "shapes": rows,
            "marbleScale": MARBLE_COUNT_SCALE, "confettiScale": CONFETTI_SHAPE_SCALE,
            "spLogoFiles": [SP_LOGO_MARBLES, SP_LOGO_CONFETTI]}


# ---------------------------------------------------------------- art
def _mask(px: int = PX) -> Image.Image:
    from PIL import Image
    return Image.new("L", (px, px), 0)


def _star_points(c: float, outer: float, inner: float, n: int = 5) -> List[Tuple[float, float]]:
    pts = []
    for i in range(n * 2):
        rad = outer if i % 2 == 0 else inner
        ang = math.pi * i / n - math.pi / 2
        pts.append((c + rad * math.cos(ang), c + rad * math.sin(ang)))
    return pts


def _heart_points(c: float, scale: float, n: int = 90) -> List[Tuple[float, float]]:
    pts = []
    for i in range(n):
        t = 2 * math.pi * i / n
        x = 16 * math.sin(t) ** 3
        y = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        pts.append((c + x * scale, c - y * scale))
    return pts


def _draw_mask(shape: str, px: int) -> Image.Image:
    """The shape as an 8-bit mask at ``px`` (drawn larger, then this is the hi-res mask)."""
    from PIL import ImageDraw
    mask = _mask(px)
    draw = ImageDraw.Draw(mask)
    c = (px - 1) / 2.0
    if shape == "star":
        draw.polygon(_star_points(c, px * 0.46, px * 0.20), fill=255)
    elif shape == "heart":
        draw.polygon(_heart_points(c, px * 0.028), fill=255)
    elif shape == "diamond":
        m = px * 0.40
        draw.polygon([(c, c - m), (c + m * 0.72, c), (c, c + m), (c - m * 0.72, c)], fill=255)
    elif shape == "crown":
        base = px * 0.34
        y0, y1 = c - px * 0.02, c + px * 0.22
        draw.polygon([(c - base, y1), (c - base, y0), (c - base * 0.55, c - px * 0.28),
                      (c, y0 - px * 0.02), (c + base * 0.55, c - px * 0.28),
                      (c + base, y0), (c + base, y1)], fill=255)
        draw.rectangle((c - base, y1 - px * 0.06, c + base, y1), fill=255)
    elif shape == "skull":
        r = px * 0.30
        draw.ellipse((c - r, c - r * 1.25, c + r, c + r * 0.72), fill=255)
        jaw = px * 0.16
        draw.polygon([(c - r * 0.72, c + r * 0.15), (c + r * 0.72, c + r * 0.15),
                      (c + r * 0.48, c + r * 0.15 + jaw), (c - r * 0.48, c + r * 0.15 + jaw)], fill=255)
        eye = px * 0.075
        for s in (-1, 1):
            draw.ellipse((c + s * px * 0.11 - eye, c - px * 0.06 - eye,
                          c + s * px * 0.11 + eye, c - px * 0.06 + eye), fill=0)
        draw.polygon([(c, c + px * 0.02), (c - px * 0.045, c + px * 0.12), (c + px * 0.045, c + px * 0.12)], fill=0)
    elif shape == "sparkle":
        draw.polygon(_star_points(c, px * 0.48, px * 0.08, 4), fill=255)
        draw.polygon(_star_points(c, px * 0.22, px * 0.05, 4), fill=255)
    elif shape == "sp-logo":
        _draw_sp(draw, c, px)
    else:
        raise KeyError(shape)
    return mask


def _draw_sp(draw: ImageDraw.ImageDraw, c: float, px: int) -> None:
    """A blocky SP monogram. Placeholder until the real logo file is dropped in."""
    s = px * 0.34
    x0, y0 = c - s, c - s * 0.85
    w, h = s * 0.42, s * 1.7
    thick = max(2, int(px * 0.07))
    # S: three bars and two short sides
    draw.rounded_rectangle((x0, y0, x0 + w, y0 + h), radius=thick, fill=255)
    inset = thick
    draw.rectangle((x0 + inset, y0 + thick, x0 + w - inset * 0.2, y0 + h * 0.38), fill=0)
    draw.rectangle((x0 + inset * 0.2, y0 + h * 0.62, x0 + w - inset, y0 + h - thick), fill=0)
    # P
    x1 = c + s * 0.08
    draw.rectangle((x1, y0, x1 + thick, y0 + h), fill=255)
    draw.pieslice((x1, y0, x1 + w, y0 + h * 0.62), 270, 90, fill=255)
    draw.ellipse((x1 + thick, y0 + thick, x1 + w - thick, y0 + h * 0.62 - thick), fill=0)


def _colourise(mask: Image.Image, rgb: Tuple[int, int, int], white: bool) -> Image.Image:
    from PIL import Image
    im = Image.new("RGBA", mask.size, (255, 255, 255, 0) if white else rgb + (0,))
    im.putalpha(mask)
    return im


def _shade_sparkle(mask: Image.Image, white: bool) -> Image.Image:
    """A bright core falling off to silver, so the confetti sparkle is not a flat stamp."""
    from PIL import Image
    px = mask.load()
    w, h = mask.size
    c = (w - 1) / 2.0
    im = Image.new("RGBA", mask.size)
    out = im.load()
    for y in range(h):
        for x in range(w):
            a = px[x, y]
            if a == 0:
                out[x, y] = (255, 255, 255, 0) if white else (180, 196, 214, 0)
                continue
            d = math.hypot(x - c, y - c) / (w * 0.48)
            t = max(0.0, min(1.0, 1.0 - d))
            if white:
                out[x, y] = (255, 255, 255, a)
            else:
                r = int(255 * t + 150 * (1 - t))
                g = int(255 * t + 176 * (1 - t))
                b = int(255 * t + 198 * (1 - t))
                out[x, y] = (r, g, b, a)
    return im


def render(shape: str, white: bool, px: int = PX) -> Image.Image:
    """One shape. Drawn at 4x and reduced so the edge is smooth, then cleaned."""
    from PIL import Image
    if shape not in COLOURS:
        raise KeyError(shape)
    big = px * 4
    mask = _draw_mask(shape, big)
    mask = mask.resize((px, px), Image.Resampling.LANCZOS)
    if shape == "sparkle":
        im = _shade_sparkle(mask, white)
    else:
        im = _colourise(mask, COLOURS[shape], white)
    im = cleanup(im, px)
    if white:
        im = white_mask(im)
    return im


# ---------------------------------------------------------------- edge cleanup (Your PNG, and the stand-in art)
def unpremultiply(image: Image.Image) -> Image.Image:
    """Straighten pixels whose colour is stored times alpha.

    A channel brighter than the alpha means the file is already straight, and it
    is left alone. Fully clear and fully solid pixels are left alone.
    """
    im = image.convert("RGBA")
    px = im.load()
    w, h = im.size
    premul = True
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if 0 < a < 255 and max(r, g, b) > a:
                premul = False
                break
        if not premul:
            break
    if not premul:
        return im
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a in (0, 255):
                continue
            scale = 255.0 / a
            px[x, y] = (min(255, int(round(r * scale))), min(255, int(round(g * scale))),
                        min(255, int(round(b * scale))), a)
    return im


def trim_alpha(image: Image.Image, cut: int = ALPHA_CUT) -> Image.Image:
    """Drop the faint fringe left by a resize or a soft brush."""
    im = image.convert("RGBA")
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < cut:
                px[x, y] = (r, g, b, 0)
    return im


def _paper(r: int, g: int, b: int) -> bool:
    """Near-white and almost no colour. A baked rim, not the picture."""
    return min(r, g, b) >= 230 and (max(r, g, b) - min(r, g, b)) <= 18


def _near_clear(px, x: int, y: int, w: int, h: int) -> bool:
    for dy in range(-2, 3):
        for dx in range(-2, 3):
            nx, ny = x + dx, y + dy
            if nx < 0 or ny < 0 or nx >= w or ny >= h or px[nx, ny][3] < ALPHA_CUT:
                return True
    return False


def repair_rim(image: Image.Image) -> Image.Image:
    """Recolour a white edge from the picture, and fill clear pixels with that colour.

    Colour comes only from pixels that are not paper-white, so a white rim does not
    spread itself. A white highlight in the middle of the picture is left alone.
    The alpha of a clear pixel stays 0. A picture that is white all the way through
    is left to ``bleed``.
    """
    im = image.convert("RGBA")
    px = im.load()
    w, h = im.size
    colour: List[List[Optional[Tuple[int, int, int]]]] = [[None for _ in range(w)] for _ in range(h)]
    queue: List[Tuple[int, int]] = []
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a >= ALPHA_CUT and not _paper(r, g, b):
                colour[y][x] = (r, g, b)
                queue.append((x, y))
    if not queue:
        return bleed(im)
    head = 0
    while head < len(queue):
        x, y = queue[head]
        head += 1
        rgb = colour[y][x]
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if nx < 0 or ny < 0 or nx >= w or ny >= h or colour[ny][nx] is not None:
                continue
            colour[ny][nx] = rgb
            queue.append((nx, ny))
    for y in range(h):
        for x in range(w):
            rgb = colour[y][x]
            if rgb is None:
                continue
            r, g, b, a = px[x, y]
            if a < ALPHA_CUT:
                px[x, y] = (rgb[0], rgb[1], rgb[2], 0)
            elif _paper(r, g, b) and _near_clear(px, x, y, w, h):
                px[x, y] = (rgb[0], rgb[1], rgb[2], a)
    return im


def decode_dxt5(data: bytes) -> Image.Image:
    """Mip 0 of a legacy DXT5 DDS as an RGBA image."""
    from PIL import Image
    from modmaker.pack_validator import read_dds_info
    info = read_dds_info(data)
    if not info.get("ok") or info.get("format") != "D3DFMT_DXT5":
        raise ValueError("a shape texture must be DXT5")
    w, h = int(info["width"]), int(info["height"])
    if w < 4 or h < 4 or w % 4 or h % 4 or len(data) < 128 + (w // 4) * (h // 4) * 16:
        raise ValueError("a shape texture is too small to read")
    src = data[128:]
    im = Image.new("RGBA", (w, h))
    px = im.load()
    blocks = w // 4
    for by in range(h // 4):
        for bx in range(blocks):
            block = src[((by * blocks) + bx) * 16:((by * blocks) + bx) * 16 + 16]
            for i, pixel in enumerate(_decode_dxt5_block(block)):
                px[bx * 4 + (i % 4), by * 4 + (i // 4)] = pixel
    return im


def _decode_dxt5_block(block: bytes) -> List[Tuple[int, int, int, int]]:
    """One 4x4 DXT5 block, row by row. The same layout ``shape_art._dxt5_block`` writes."""
    a0, a1 = block[0], block[1]
    bits = int.from_bytes(block[2:8], "little")
    if a0 > a1:
        levels = [a0, a1] + [((7 - k) * a0 + k * a1) // 7 for k in range(1, 7)]
    else:
        levels = [a0, a1] + [((5 - k) * a0 + k * a1) // 5 for k in range(1, 5)] + [0, 255]
    c0, c1 = int.from_bytes(block[8:10], "little"), int.from_bytes(block[10:12], "little")
    cols = [shape_art._unpack565(c0), shape_art._unpack565(c1)]
    if c0 > c1:
        cols.append(tuple((2 * cols[0][i] + cols[1][i]) // 3 for i in range(3)))
        cols.append(tuple((cols[0][i] + 2 * cols[1][i]) // 3 for i in range(3)))
    else:
        cols.append(tuple((cols[0][i] + cols[1][i]) // 2 for i in range(3)))
        cols.append((0, 0, 0))
    colour_bits = int.from_bytes(block[12:16], "little")
    out = []
    for i in range(16):
        out.append(cols[(colour_bits >> (2 * i)) & 3] + (levels[(bits >> (3 * i)) & 7],))
    return out


def bleed(image: Image.Image) -> Image.Image:
    """Copy the nearest solid pixel's colour into every clear pixel.

    The alpha stays 0. Mips then filter the edge colour, not a black or white halo.
    """
    im = image.convert("RGBA")
    px = im.load()
    w, h = im.size
    colour = [[None for _ in range(w)] for _ in range(h)]
    queue: List[Tuple[int, int]] = []
    head = 0
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a:
                colour[y][x] = (r, g, b)
                queue.append((x, y))
    if not queue:
        return im
    while head < len(queue):
        x, y = queue[head]
        head += 1
        rgb = colour[y][x]
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if nx < 0 or ny < 0 or nx >= w or ny >= h or colour[ny][nx] is not None:
                continue
            colour[ny][nx] = rgb
            queue.append((nx, ny))
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0 and colour[y][x] is not None:
                cr, cg, cb = colour[y][x]
                px[x, y] = (cr, cg, cb, 0)
    return im


def _pot(n: int, cap: int = PX) -> int:
    n = max(1, int(n))
    p = 1
    while p < n and p < cap:
        p *= 2
    return min(cap, p)


def to_pot(image: Image.Image, size: int = PX) -> Image.Image:
    """Fit the picture inside a square power of two and centre it."""
    from PIL import Image
    im = image.convert("RGBA")
    side = _pot(max(im.size), size)
    if im.size != (side, side):
        fitted = im.copy()
        fitted.thumbnail((side, side), Image.Resampling.LANCZOS)
        canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
        canvas.paste(fitted, ((side - fitted.width) // 2, (side - fitted.height) // 2), fitted)
        im = canvas
    if side != size:
        im = im.resize((size, size), Image.Resampling.LANCZOS)
    # The pad and the resize add clear pixels. Bleed those too, so the corners stay the edge colour.
    return bleed(im)


def _luma(r: int, g: int, b: int) -> int:
    return max(0, min(255, int(round(0.2126 * r + 0.7152 * g + 0.0722 * b))))


def strip_connected_rim(image: Image.Image) -> Image.Image:
    """Recolour paper-white that touches the outside. A white highlight inside stays.

    ``repair_rim`` only recolours the outer two pixels. A thick baked outline is
    still white, and DiffuseMode 4 turns that into a bright halo. This walks from
    clear pixels through paper-white and replaces that connected rim.
    """
    im = image.convert("RGBA")
    px = im.load()
    w, h = im.size
    colour: List[List[Optional[Tuple[int, int, int]]]] = [[None for _ in range(w)] for _ in range(h)]
    queue: List[Tuple[int, int]] = []
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a >= ALPHA_CUT and not _paper(r, g, b):
                colour[y][x] = (r, g, b)
                queue.append((x, y))
    head = 0
    while head < len(queue):
        x, y = queue[head]
        head += 1
        rgb = colour[y][x]
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if nx < 0 or ny < 0 or nx >= w or ny >= h or colour[ny][nx] is not None:
                continue
            colour[ny][nx] = rgb
            queue.append((nx, ny))
    outside = [[False for _ in range(w)] for _ in range(h)]
    edge: List[Tuple[int, int]] = []
    for y in range(h):
        for x in range(w):
            if px[x, y][3] < ALPHA_CUT:
                outside[y][x] = True
                edge.append((x, y))
    head = 0
    while head < len(edge):
        x, y = edge[head]
        head += 1
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if nx < 0 or ny < 0 or nx >= w or ny >= h or outside[ny][nx]:
                continue
            r, g, b, a = px[nx, ny]
            if a < ALPHA_CUT or _paper(r, g, b):
                outside[ny][nx] = True
                edge.append((nx, ny))
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            rgb = colour[y][x]
            if a >= ALPHA_CUT and _paper(r, g, b) and outside[y][x] and rgb is not None:
                px[x, y] = (rgb[0], rgb[1], rgb[2], a)
    return im


def is_white_picture(image: Image.Image) -> bool:
    """1.9.2: the paper-white is the picture itself (a white logo), not the rim of a sticker: what touches the outside
    is more than a third of all that is solid. The two rim functions painted such a picture over in dark stripes, up to
    the middle: they take the half see-through edge that ``to_pot`` leaves for the picture's own colour.
    """
    im = image.convert("RGBA")
    px = im.load()
    w, h = im.size
    outside = [(x, y) for y in range(h) for x in range(w) if px[x, y][3] < ALPHA_CUT]
    seen = set(outside)
    solid, white = w * h - len(outside), 0
    while outside:
        x, y = outside.pop()
        for at in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if at in seen or not (0 <= at[0] < w and 0 <= at[1] < h) or not _paper(*px[at][:3]):
                continue
            seen.add(at)
            outside.append(at)
            white += 1
    return white * 3 > solid


def even_rim(image: Image.Image, whole: bool = False) -> Optional[Image.Image]:
    """1.9.2: the white rim of a sticker in one even colour, or None: there is no rim, and ``repair_rim`` does the rest as before.

    A resize leaves grey half see-through pixels on the outside of a white rim and mixed ones on its inside. Those are not the
    picture's colours, but ``repair_rim`` and ``strip_connected_rim`` spread them over the rim: it came out in light and dark stripes.
    Here the rim is the white that touches the outside with both of them, and it takes the picture's own colour behind them.
    With the picture's own colours (not ``whole``) that is for the thin white line of a bad cut only; a rim one can see is a part
    of the picture and stays white.
    """
    im = image.convert("RGBA")
    px = im.load()
    w, h = im.size
    around = [(i, j) for j in (-1, 0, 1) for i in (-1, 0, 1) if i or j]
    solid = {(x, y): px[x, y] for y in range(h) for x in range(w) if px[x, y][3] >= ALPHA_CUT}
    paper = {at for at, p in solid.items() if _paper(*p[:3])}

    def by(at, what):
        return [(at[0] + i, at[1] + j) for i, j in around if (at[0] + i, at[1] + j) in what]

    # white pasted on nothing: a pixel that is covered to s is 255 s bright and 255 s s solid. A thin dark line round a picture is far darker than that
    grey = {at for at, (r, g, b, a) in solid.items() if a < 250 and at not in paper and max(r, g, b) - min(r, g, b) <= 18
            and min(r, g, b) ** 2 >= 200 * a}
    soft, todo = set(), list(paper)
    while todo:
        found = [n for n in by(todo.pop(), grey) if n not in soft]
        soft.update(found)
        todo += found
    white, rim = paper | soft, set()
    edge = [(x, y) for y in range(h) for x in range(w) if (x, y) not in solid] + [(x, y) for x, y in white if x in (0, w - 1) or y in (0, h - 1)]
    rim.update(at for at in edge if at in white)
    while edge:
        x, y = edge.pop()
        for at in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if at in white and at not in rim:
                rim.add(at)
                edge.append(at)
    if not rim & paper:
        return None
    own = {at: p for at, p in solid.items() if at not in white}
    mixed, todo = set(), list(rim)
    while todo:                                             # lighter than the picture beside it; along the outside also where the rim is too thin for a white pixel
        at = todo.pop()
        for n in by(at, own):
            if n not in mixed and (at in rim or _near_clear(px, *n, w, h)) and any(min(own[m][:3]) < min(own[n][:3]) - 16 for m in by(n, own)):
                mixed.add(n)
                todo.append(n)
    inner = {at for at in own if at not in mixed}
    ringed = {at for at in inner if by(at, mixed)}          # a resize overshoots there: a little too dark
    colour = {at: own[at][:3] for at in inner if at not in ringed or not any(n not in ringed for n in by(at, inner))}
    if not colour:
        return None
    queue, far = list(colour), dict.fromkeys(colour, 0)
    for x, y in queue:
        for at in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if at not in far and 0 <= at[0] < w and 0 <= at[1] < h:
                colour[at], far[at] = colour[(x, y)], far[(x, y)] + 1
                queue.append(at)
    if sorted(min(colour[at]) for at in rim)[len(rim) // 2] >= 205:
        return None                                         # a light picture: no rim to be seen
    if whole or sorted(far[at] for at in rim)[len(rim) * 9 // 10] <= 4:
        for at in rim | mixed:
            px[at] = (*colour[at], px[at][3])
    else:
        for at in soft & rim:
            px[at] = (255, 255, 255, px[at][3])
    for y in range(h):
        for x in range(w):
            if (x, y) not in solid:
                px[x, y] = (*px[x, y][:3], 0)
    return bleed(im)


def luminance_mask(image: Image.Image) -> Image.Image:
    """Tint mask: RGB is the picture's luminance, alpha is the picture's alpha.

    DiffuseMode 4 multiplies the card colour by this grey, so a bevel stays a
    bevel and a cutout stays open. A paper-white rim is recoloured first, so it
    does not become a white halo; a white picture stays white. Clear pixels keep
    alpha 0 and take the nearest edge luminance, so a mip does not bleed white or black.
    """
    im = image.convert("RGBA")
    if not is_white_picture(im):
        im = even_rim(im, whole=True) or repair_rim(strip_connected_rim(im))
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            L = _luma(r, g, b)
            px[x, y] = (L, L, L, a)
    return bleed(im)


def white_mask(image: Image.Image) -> Image.Image:
    """Flat white RGB, alpha kept. Library tint uses ``luminance_mask`` instead."""
    im = image.convert("RGBA")
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            _r, _g, _b, a = px[x, y]
            px[x, y] = (255, 255, 255, a)
    return im


def cleanup(image: Image.Image, size: int = PX) -> Image.Image:
    """Un-premultiply, cut the faint rim, bleed, then a square power of two."""
    return to_pot(bleed(trim_alpha(unpremultiply(image))), size)


def prepare_png(path: str, card: str, size: int = PX, *, white: Optional[bool] = None) -> Image.Image:
    """The person's PNG, cleaned. Tint becomes a luminance mask unless ``white`` is False."""
    from PIL import Image
    from modmaker import particle_art
    if not particle_art.is_png_file(path):
        raise particle_art.NotAPng(particle_art.NOT_PNG)
    from modmaker import alpha_material
    try:
        with Image.open(path) as image:
            image.load()
            rgba = image.convert("RGBA")
    except particle_art.NotAPng:
        raise
    except (OSError, ValueError) as exc:
        raise ValueError(particle_art.UNREADABLE) from exc
    # 1.7.6 squaretex: nothing see-through = every piece a solid square in game. Refused, the stock picture stays.
    if not alpha_material.has_cutout(rgba):
        raise ValueError(alpha_material.NO_ALPHA)
    im = cleanup(rgba, size)
    if white if white is not None else card == "marbles":
        im = luminance_mask(im)
    return im


# ---------------------------------------------------------------- pack
def _bundled_bytes(card: str, shape: str) -> bytes:
    path = asset_dds(card, shape)
    if not os.path.isfile(path):
        raise FileNotFoundError(path)
    with open(path, "rb") as fh:
        return fh.read()


def _mode_bytes(card: str, shape: str, png: str, mode: str) -> bytes:
    """The DDS for this shape and colour mode. Shipped files are not rewritten.

    Tint uses the luminance-mask marble file (or a luminance mask of Your PNG).
    Keep recolours the picture's white rim and rebuilds the mip chain.
    """
    if shape in LIBRARY:
        return _bundled_bytes(card, shape)     # a white mask: always the tint DDS
    tint = colour_mode(mode) != "keep"
    if shape == PNG:
        image = prepare_png(png, card, PX, white=False)
        if tint:
            image = luminance_mask(image)
        elif not is_white_picture(image):          # a white picture keeps its edge too
            image = even_rim(image) or repair_rim(image)
        return encode_shape(image)
    if tint:
        return _bundled_bytes("marbles", shape)
    picture = _bundled_bytes("confetti", shape)
    if dds_format(picture) == LIB_FORMAT:
        return picture                         # 1.7.5: pre-encoded BC7, rim recoloured at build time (no BC7 encoder here)
    image = repair_rim(decode_dxt5(picture))
    return encode_shape(image)


def dds_format(data: bytes) -> str:
    """``D3DFMT_BC7`` (DX10 header, DXGI 98), ``D3DFMT_DXT5`` or '' for anything else."""
    if len(data) < 128 or data[:4] != b"DDS ":
        return ""
    fourcc = data[84:88]
    if fourcc == b"DX10" and len(data) >= 148 and int.from_bytes(data[128:132], "little") in (98, 99):
        return LIB_FORMAT
    if fourcc == b"DXT5":
        return "D3DFMT_DXT5"
    return ""


def encode_shape(image: Image.Image) -> bytes:
    """128 DXT5 with a mip chain down to 4, via ``gen_art.encode_fixed``."""
    from modmaker.gen_art import encode_fixed
    data, mips = encode_fixed(image.convert("RGBA"), PX)
    if mips != MIPS:
        raise ValueError(f"a shape texture needs {MIPS} mips, got {mips}")
    return data


def install(doc, card: str, shape: str, png: str, rules: Union[str, Sequence[str]],
            dds_dir: Optional[str] = None, mode: str = "tint", align: str = "flat",
            tex: Optional[str] = None) -> List[str]:
    """Point ``rules`` at this shape's texture. Stock files are not written.

    ``mode`` is ``tint`` (luminance mask, DiffuseMode 4) or ``keep`` (the picture,
    DiffuseMode 0, rim recoloured). Without ``dds_dir`` (the preview workers)
    only the texture name and the mode change. The page draws the thumb. Export
    passes the pack folder, and the DDS is added beside the stock sheets.
    ``tex`` names the pack texture (bfx_quickwins: the 2nd / 3rd Your PNG on one card); None is the usual name.
    """
    if not active(shape):
        return []
    names = [rules] if isinstance(rules, str) else [r for r in rules if r]
    if not names:
        return [f"texture library: {card} has no rule to point at"]
    try:
        tex = tex or texture_name(card, shape)
    except ValueError as exc:
        return [f"texture library: skipped {card} ({exc})"]
    mode = colour_mode(mode)
    if shape in LIBRARY:
        mode = "tint"                          # white masks: Keep would draw white
        if shape in LIBRARY_STREAK:
            align = "streak"
    if shape in STOCK_TEX:
        mode = "keep"                          # a stock picture (soft glow), drawn as it is
    notes = [f"texture library: {card} {shape} draws {tex} ({mode})"]
    # The preview workers have no texture folder. They only change the name. The page draws the thumb.
    # Encoding (and the PNG check) runs on export, in the app, where the loose worker does not.
    if dds_dir and shape not in STOCK_TEX:
        if shape == PNG:
            src = str(png or "").strip()
            if not src or not os.path.isfile(src):
                return [f"texture library: {card} Your PNG was missing, so the stock picture stayed"]
            try:
                blob = _mode_bytes(card, shape, src, mode)
            except (OSError, ValueError) as exc:
                return [f"texture library: {card} Your PNG was not used ({exc})"]
            notes.append(f"texture library: {card} Your PNG cleaned to {PX} square"
                         + (" luminance mask" if mode == "tint" else " picture colours"))
        else:
            try:
                blob = _mode_bytes(card, shape, "", mode)
            except (OSError, FileNotFoundError, ValueError) as exc:
                return [f"texture library: skipped {card} {shape} ({exc})"]
        err = shape_art._install_dds(doc, tex, blob, dds_dir)
        if err:
            return [err]
    elif shape == PNG and not (png and os.path.isfile(str(png))):
        return [f"texture library: {card} Your PNG was missing, so the stock picture stayed"]
    align = align_mode(align)
    from modmaker import alpha_material
    for rule in names:
        # One picture, not a cell of the stock sheet. Classic never reaches here.
        # Flat or streak is written on the library picture. Classic never reaches here.
        # 1.7.6 squaretex: on an alpha-blended card (Confetti, Marbles: BlendSet 0) tint and keep both draw with the
        # picture's alpha: an RGBA technique and DiffuseMode 0 (Marbles' stock RGB_lit has no texture alpha). Tint is
        # the colour keys on the luminance mask. DiffuseMode 4 (the game's RGB mode) dropped the alpha: every piece was
        # a square. An additive rule (the Firework burst) keeps the 1.7.5 material byte for byte.
        blended = alpha_material.blend_of(doc, rule) == "0"
        diffuse = alpha_material.ALPHA_DIFFUSE if blended or mode != "tint" else alpha_material.RGB_DIFFUSE
        notes += shape_art._point_texture(doc, rule, tex, False, frames="0", diffuse=diffuse, align=align)
        if blended and shape in STOCK_TEX:
            # A stock glow sheet is DXT1 with no alpha: alpha-blended it draws its black as a square (VALUE-RANGES
            # blend.dxt1, Hellcat in game). Additive, as the Firework burst already does (primary_fx).
            notes += alpha_material.additive(doc, rule)
        elif blended:
            notes += alpha_material.keep_texture_alpha(doc, rule)
    if card == "marbles":
        notes.append(f"texture library: marble count x{MARBLE_COUNT_SCALE} from 20 up")
    else:
        label = "luminance mask" if mode == "tint" else "picture colours, rim recoloured"
        notes.append(f"texture library: confetti pieces x{CONFETTI_SHAPE_SCALE}; one picture (frame 0); {label}")
    return notes


def install_flash(doc, shape: str, rules: Sequence[str], dds_dir: Optional[str] = None) -> List[str]:
    """Point the sp_flash particle at a library shape: the same one-picture swap as the cards (frame 0, tint mask
    DiffuseMode 4), on the same event and particle, so the flash keeps its size and layer count."""
    if shape not in FLASH_LIBRARY:
        return [f"texture library: flash {shape} is not in the library, so the stock flash stayed"]
    names = [r for r in rules if r]
    if not names:
        return ["texture library: flash has no rule to point at"]
    tex = texture_name("marbles", shape)
    if dds_dir:
        try:
            blob = _mode_bytes("marbles", shape, "", "tint")
        except (OSError, FileNotFoundError, ValueError) as exc:
            return [f"texture library: skipped flash {shape} ({exc})"]
        err = shape_art._install_dds(doc, tex, blob, dds_dir)
        if err:
            return [err]
    notes = [f"texture library: flash {shape} draws {tex} (tint)"]
    for rule in names:
        notes += shape_art._point_texture(doc, rule, tex, False, frames="0", diffuse="4")
    return notes


def write_assets(root: Optional[str] = None) -> List[str]:
    """Fill any missing stand-in DDS or thumb. A file already on disk is shipped art and is left byte for byte."""
    asset = ASSET_DIR if root is None else os.path.join(root, "modmaker", "assets", "texture_library")
    web = WEB_DIR if root is None else os.path.join(root, "web", "ui-kit", "texture-library")
    os.makedirs(asset, exist_ok=True)
    os.makedirs(web, exist_ok=True)
    written = []

    def keep(path: str) -> bool:
        if os.path.isfile(path) and os.path.getsize(path) > 0:
            written.append(path)
            return True
        return False

    for shape in BUNDLED:
        for card, white, dds_name in (("marbles", True, f"{shape}-marbles.dds"),
                                      ("confetti", False, f"{shape}-confetti.dds")):
            path = os.path.join(asset, dds_name)
            if keep(path):
                continue
            image = render(shape, white, PX)
            blob = encode_shape(image)
            with open(path, "wb") as fh:
                fh.write(blob)
            written.append(path)
        for white, name in ((False, f"{shape}.png"), (True, f"{shape}-w.png")):
            path = os.path.join(web, name)
            if keep(path):
                continue
            render(shape, white, PX).save(path, "PNG")
            written.append(path)
    return written


def manifest() -> Dict[str, Any]:
    files = []
    total = 0
    for shape in BUNDLED:
        for kind in ("marbles", "confetti"):
            path = os.path.join(ASSET_DIR, f"{shape}-{kind}.dds")
            size = os.path.getsize(path) if os.path.isfile(path) else 0
            total += size
            fmt = ""
            if size:
                with open(path, "rb") as fh:
                    fmt = dds_format(fh.read(148))      # 1.7.5: the 7 rebuilt files are BC7, the rest DXT5
            files.append({"file": os.path.basename(path), "bytes": size, "placeholder": False,
                          "card": kind, "shape": shape, "format": fmt})
    for row in LIBRARY_ROWS:
        path = os.path.join(LIBRARY_DIR, str(row["id"]) + ".dds")
        size = os.path.getsize(path) if os.path.isfile(path) else 0
        total += size
        files.append({"file": "lib/" + os.path.basename(path), "bytes": size, "placeholder": False,
                      "card": "all", "shape": str(row["id"]), "library": True, "hidden": bool(row.get("hidden"))})
    return {"px": PX, "mips": MIPS, "format": "D3DFMT_DXT5", "placeholder": False,
            "library": {"px": LIB_PX, "mips": LIB_MIPS, "format": LIB_FORMAT},
            "bytes": total, "spLogo": [SP_LOGO_MARBLES, SP_LOGO_CONFETTI], "files": files}


if __name__ == "__main__":
    paths = write_assets()
    info = manifest()
    print(f"{len(paths)} files, dds {info['bytes']} bytes")
    for row in info["files"]:
        print(f"  {row['file']}  {row['bytes']}")
