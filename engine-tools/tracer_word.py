"""Typed-word tracer picture for ModMaker (bullet_tracer texture ptfx_bullet_tracer).

word_dds("NEB") returns a 128x256 DXT5 DDS (6 mips, same layout as the stock ptfx_bullet_tracer.dds) with the word in
TexFrameID 3 (the right-most of the 4 columns the stock rule uses). The art is white / greyscale on clear, so the tracer
colour (ptxu_Colour, --tracer-color) tints it; use a low --tracer-glow (about 0.003-0.03) or the tint washes out to white.
Orientation matches the proven STREAMPROOFED test (letters read along the bullet, first letter at the muzzle). The host puts
the file in the template root (textures/ptfx_bullet_tracer.dds) before the build and passes --tracer-word (tracers.py turns
the random U flip off).

1.7.6 word tracer (Jay's mockup of Dec 14 2026, word-tracer-1214): the picture is [WORD] [glowing tracer line] [WORD] [line]
... along the line, in one of three lettering styles and three spacings:
  style    condensed (default)  Barlow Condensed ExtraBold, solid white fill and a soft glow
           chrome               Anton, greyscale chrome bands with a dark keyline
           neon                 Barlow Condensed ExtraBold as a hollow glowing tube
  spacing  short / medium (default) / long: the tracer-line gap asked for is 0.5 / 1 / 2 x the word's length
The layout is drawn on a 2048 x 256 master strip (gun end LEFT, like the approved tracer style masters) and turned into the
32 x 256 tracer cell with the SAME turn the 1.7.4 word used (rotate -90, then flip top-bottom: the first letter lands at the
gun end, y = 255; never mirrored). It runs in the app process, which has no numpy: everything here is plain Pillow (8-bit
pictures, lookup tables, Gaussian blurs; the mockup's distance fields are read off a blurred mask, see _edge_lut).
Glow Off (``band_rgba`` with alpha 0, the old "no band" call) draws the same layout without the soft glow around the letters
and the line, because normal blending would show a glow as a tinted smear.

Text: 1-16 printable ASCII characters (the app sends A-Z, 0-9 and space). Letter size and repeats come from the word's length
(plan()): short words repeat up to 4 times per picture, long words appear once with the line after them; a word too long for
the picture is narrowed first (down to CONDENSE_MIN of its width) and only then made smaller, so 16 characters stay legible.
CLI: python tracer_word.py TEXT out.dds [preview.png] [--no-band] [--style S] [--spacing S] [--master master.png]
     python tracer_word.py --wave out.dds [preview.png]
word_dds, wave_dds and line_dds (the template's own Line) fade in at the gun end (taper, 1.7.4 C.9).
"""
from __future__ import annotations

import math
import os
import struct
import sys

MAX_CHARS = 16
BAND = (96, 96, 96, 255)   # 1.7.4 word only: the grey band. The 1.7.6 word has no band; a clear band (alpha 0) still means Glow Off
W, H, MIPS = 128, 256, 6   # the template's own (stock) picture: Line, the rainbow Line and the server textures keep this size
CELL = (96, 128)          # TexFrameID 3 = 4th of 4 columns
# 1.7.6 (decision 8, Jay Dec 14 2026, "crisp word tracer"): the word, rainbow-word and wave pictures are drawn at PIC_SCALE x the
# stock size, 512 x 1024 DXT5 with the full chain down to 4 x 8 (8 mips), in the same 4-column layout (cell = columns 384-512).
# In game the 32-px cell was magnified 10-20x and the letters went soft; yptool takes the bigger picture and the pack verifies
# (prototype hires_tex.py, rig pack C1-hires4). Line, rainbow Line and server textures stay 128 x 256, byte for byte.
PIC_SCALE = 4
FONT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fonts")
FONTS = {"condensed": os.path.join(FONT_DIR, "BarlowCondensed-ExtraBold.ttf"),
         "chrome": os.path.join(FONT_DIR, "Anton-Regular.ttf"),
         "neon": os.path.join(FONT_DIR, "BarlowCondensed-ExtraBold.ttf")}
FONT = FONTS["condensed"]   # the host checks this file is there before it uses this module (tracer_ui._word_module)

WORD_STYLES = ("condensed", "chrome", "neon")
WORD_STYLE_DEFAULT = "condensed"
WORD_SPACINGS = {"short": 0.5, "medium": 1.0, "long": 2.0}   # the line gap asked for, x the word's length (mockup spacing/)
WORD_SPACING_DEFAULT = "medium"

# Master strip and layout (the mockup's numbers: _src/wordtracer.py plan / render)
MASTER_W, MASTER_H = 2048, 256
SS = 2                      # supersample
MAX_CAP, MIN_CAP = 0.62, 0.38   # letter (cap) height as a share of the strip height
MARGIN_CAPS = 0.22          # clear space each side of a word, in cap heights
TRACK = 0.06                # letter spacing, share of the cap height
CONDENSE_MIN = 0.72         # a word too long for one picture is narrowed down to this share of its width before it shrinks
LINE_HALF = 0.075           # the glowing line: half its body width, share of the strip height
LINE_CORE = 0.36            # its white-hot core, share of LINE_HALF


def clean_word(text: str) -> str:
    t = (text or "").strip()
    if not t:
        raise ValueError("word is empty")
    if len(t) > MAX_CHARS:
        raise ValueError(f"word is {len(t)} characters, the limit is {MAX_CHARS}")
    if any(not 32 <= ord(c) <= 126 for c in t):
        raise ValueError("word may only use plain keyboard characters (letters, digits, punctuation)")
    return t


def word_style(style) -> str:
    """A saved style -> one of WORD_STYLES (None, empty or unknown: the default, Bold condensed)."""
    return style if style in WORD_STYLES else WORD_STYLE_DEFAULT


def word_spacing(spacing) -> str:
    """A saved spacing -> one of WORD_SPACINGS (None, empty or unknown: the default, Medium)."""
    return spacing if spacing in WORD_SPACINGS else WORD_SPACING_DEFAULT


# ---------------------------------------------------------------- 8-bit helpers (no numpy in the app process)
def _smooth(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def _lut(im, fn):
    """Apply fn (0..1 -> 0..1) to an L picture through a 256-entry table."""
    return im.point([int(round(min(1.0, max(0.0, fn(v / 255.0))) * 255)) for v in range(256)])


def _mul(a, b):
    from PIL import ImageChops
    return ImageChops.multiply(a, b)


def _max(*ims):
    from PIL import ImageChops
    out = ims[0]
    for im in ims[1:]:
        out = ImageChops.lighter(out, im)
    return out


def _inv(im):
    from PIL import ImageChops
    return ImageChops.invert(im)


def _blur(im, sigma):
    """Gaussian blur of an L picture, wrapping left-right (the strip tiles) and clamped top-bottom (the mockup's
    gaussian_filter mode=('nearest', 'wrap'))."""
    from PIL import Image, ImageFilter
    w, h = im.size
    pad = min(w, int(3.2 * sigma) + 2)
    big = Image.new("L", (w + 2 * pad, h), 0)
    big.paste(im, (pad, 0))
    big.paste(im.crop((w - pad, 0, w, h)), (0, 0))
    big.paste(im.crop((0, 0, pad, h)), (w + pad, 0))
    return big.filter(ImageFilter.GaussianBlur(sigma)).crop((pad, 0, pad + w, h))


def _phi_inv(p):
    """Inverse of the standard normal CDF (Acklam's rational approximation, |error| < 1.2e-9)."""
    a = (-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01,
         2.506628277459239e+00)
    b = (-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01)
    c = (-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549671010336355e+00, 4.374664141464968e+00,
         2.938163982698783e+00)
    d = (7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00)
    p = min(1 - 1e-7, max(1e-7, p))
    if p < 0.02425:
        q = math.sqrt(-2 * math.log(p))
        return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
    if p > 1 - 0.02425:
        q = math.sqrt(-2 * math.log(1 - p))
        return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
    q = p - 0.5
    r = q * q
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)


def _edge_lut(blurred, sigma, fn):
    """A distance field without numpy. Near a straight edge a Gaussian-blurred hard mask is Phi(d / sigma), d = the signed
    distance to the edge (inside positive), so d = sigma * PhiInv(blurred). fn(d) -> 0..1 is applied through a table."""
    table = []
    for v in range(256):
        p = (v + 0.5) / 256.0 if 0 < v < 255 else (0.5 / 256 if v == 0 else 255.5 / 256)
        table.append(int(round(min(1.0, max(0.0, fn(sigma * _phi_inv(p)))) * 255)))
    return blurred.point(table)


# ---------------------------------------------------------------- lettering and layout
def _font(style, size):
    from PIL import ImageFont
    return ImageFont.truetype(FONTS[word_style(style)], max(8, int(size)))


def text_mask(word, style, cap_h, track=TRACK):
    """The word's coverage (L picture, cropped to its ink) with cap height ``cap_h`` px and letter spacing ``track`` x the
    cap height. One letter at a time, like the mockup."""
    from PIL import Image, ImageDraw
    f = _font(style, 400)
    bb = f.getbbox("HEMQ")
    size = max(8, int(round(400 * cap_h / (bb[3] - bb[1]))))
    f = _font(style, size)
    bb = f.getbbox("HEMQ")
    sp = track * (bb[3] - bb[1])
    widths = [f.getlength(c) for c in word]
    tw = int(sum(widths) + sp * (len(word) - 1)) + 8
    th = size * 2
    im = Image.new("L", (tw + 8, th), 0)
    d = ImageDraw.Draw(im)
    x, base = 8.0, th * 0.75
    for ch, w in zip(word, widths):
        d.text((x, base), ch, font=f, fill=255, anchor="ls")
        x += w + sp
    box = im.point([0] * 6 + [255] * 250).getbbox()    # ink above 0.02, as the mockup crops
    return im.crop(box) if box else im


def plan(word, style=None, spacing=None):
    """(cap share, repeats) for one master strip. As many repeats (4, 3, 2, 1) as fit with letters of at least MIN_CAP and a
    gap of at least the spacing's ratio x the word; the letters then grow (up to MAX_CAP) and what is left goes into the gaps.
    The mockup's rule (render-info.json: sp medium = 2 repeats, cap 102.5 px of 256)."""
    ratio = WORD_SPACINGS[word_spacing(spacing)]
    g = text_mask(word, style, 100.0)
    a = g.width / g.height
    need = a * (1 + ratio) + 2 * MARGIN_CAPS          # one repeat's length in cap heights
    for n in (4, 3, 2, 1):
        if (MASTER_W / n) / (MIN_CAP * MASTER_H) >= need or n == 1:
            cf_fit = (MASTER_W / n) / (need * MASTER_H)
            cf = max(MIN_CAP * 0.8, min(MAX_CAP, cf_fit)) if n > 1 else min(MAX_CAP, max(cf_fit, MIN_CAP))
            return cf, n
    return MIN_CAP, 1


def _line_rows(h, plain):
    """The glowing tracer line across the strip, per row: (luminance, alpha) lists, 0..1. Soft halo + body + white-hot core
    (the mockup's line_profile). plain (Glow Off): body and core only."""
    cy, half = h / 2, LINE_HALF * h
    core_half = half * LINE_CORE
    lum, alp = [], []
    for y in range(h):
        d = abs(y - cy)
        halo = 0.0 if plain else math.exp(-(d / (half * 2.6)) ** 2) * 0.42
        body = 1 - _smooth(half * 0.55, half, d)
        core = 1 - _smooth(core_half * 0.6, core_half, d)
        l = min(1.0, max(0.0, halo + body * 0.72))
        lum.append(l * (1 - core) + core)
        alp.append(min(1.0, max(0.0, halo * 1.4 + body)))
    return lum, alp


def _strip(values, w, h, vertical):
    """A w x h L picture from one value per row (vertical) or per column."""
    from PIL import Image
    data = bytes(int(round(min(1.0, max(0.0, v)) * 255)) for v in values)
    im = Image.frombytes("L", (1, h) if vertical else (w, 1), data)
    return im.resize((w, h), Image.NEAREST)


def _gap_fade(w, boxes, cap):
    """Per column: 0 inside a word's box, rising (smoothstep 0.05 -> 0.45 cap heights) with the distance to the nearest box
    (wrapping), so the line fades out just before a word and back in after it."""
    inbox = [False] * w
    for x0, gw in boxes:
        for x in range(x0, x0 + gw):
            inbox[x % w] = True
    if not any(inbox):
        return [1.0] * w
    big = inbox * 3
    n = len(big)
    dist = [float("inf")] * n
    last = None
    for i in range(n):
        if big[i]:
            last = i
        if last is not None:
            dist[i] = i - last
    last = None
    for i in range(n - 1, -1, -1):
        if big[i]:
            last = i
        if last is not None:
            dist[i] = min(dist[i], last - i)
    return [0.0 if inbox[x] else _smooth(0.05 * cap, 0.45 * cap, dist[w + x]) for x in range(w)]


def _letters(mask, style, cap, y0, gh, plain):
    """(luminance, alpha) L pictures of the lettering in a style (the mockup's three looks, 8-bit)."""
    from PIL import Image, ImageChops
    if style == "condensed":
        body = _lut(mask, lambda m: 0.84 + 0.16 * _smooth(0.55, 1.0, m))
        lum = _mul(body, mask)
        if plain:
            return lum, mask
        glow = _blur(mask, 0.11 * cap)
        halo = _lut(glow, lambda g: min(1.0, g * 2.0) * 0.55)
        halo_a = _lut(glow, lambda g: min(1.0, min(1.0, g * 2.0) * 0.55 * 1.3))
        outside = _inv(mask)
        return _max(_mul(halo, outside), lum), _max(_mul(halo_a, outside), mask)
    hard = mask.point([0] * 128 + [255] * 128)
    if style == "chrome":
        sigma = 0.09 * cap / 2.2
        sd = _blur(hard, sigma)
        bev = _edge_lut(sd, sigma, lambda d: 0.80 + 0.20 * min(1.0, max(0.0, d / (0.09 * cap))))
        ow = 0.045 * cap
        outline = _mul(_edge_lut(sd, sigma, lambda d: 1 - _smooth(ow * 0.75, ow * 1.15, -d) if d < 0 else 1.0), _inv(mask))
        w, h = mask.size
        prof = []
        for y in range(h):
            yy = min(1.0, max(0.0, (y - y0) / max(1, gh)))
            prof.append(_interp(yy, (0.0, 0.18, 0.40, 0.50, 0.56, 0.75, 1.0), (1.00, 0.90, 0.62, 0.40, 0.30, 0.72, 0.95)))
        chrome = _mul(_strip(prof, w, h, True), bev)
        below = Image.new("L", (w, h), 0)
        below.paste(mask.crop((0, 2, w, h)), (0, 0))          # mask two rows lower (the mockup's "bot")
        above = Image.new("L", (w, h), 0)
        above.paste(mask.crop((0, 0, w, h - 2)), (0, 2))      # mask two rows higher ("top")
        rim_top = ImageChops.subtract(mask, below)
        rim_bot = ImageChops.subtract(mask, above)
        chrome = ImageChops.subtract(ImageChops.add(chrome, _lut(rim_top, lambda v: v * 0.25)), _lut(rim_bot, lambda v: v * 0.18))
        keyline = _lut(outline, lambda v: v * 0.10)
        lum = _max(keyline, _mul(chrome, mask))
        alpha = _max(mask, outline)
        if plain:
            return lum, alpha
        gb = _blur(mask, 0.10 * cap)
        glow = _lut(gb, lambda g: min(1.0, g * 1.7) * 0.38)
        glow_a = _lut(gb, lambda g: min(1.0, min(1.0, g * 1.7) * 0.38 * 1.2))
        outside = _inv(mask)
        return _max(_mul(_mul(glow, outside), _inv(outline)), lum), _max(_mul(glow_a, outside), alpha)
    # neon: a hollow tube along the letter outlines
    sw = 0.070 * cap
    sigma = sw / 2.0
    sd = _blur(hard, sigma)
    tube = _edge_lut(sd, sigma, lambda d: _smooth(0.0, 0.55, min(1.0, max(0.0, 1 - abs(d) / sw))))
    core = _edge_lut(sd, sigma, lambda d: min(1.0, max(0.0, 1 - abs(d) / (sw * 0.40))))
    fill = _lut(mask, lambda m: m * 0.14)
    fill_a = _lut(mask, lambda m: m * 0.14 * 2.4)
    not_tube = _inv(tube)
    lum = _max(_lut(tube, lambda t: 0.86 * t), core, _mul(fill, not_tube))
    alpha = _max(tube, fill_a)
    if plain:
        return lum, alpha
    gb = _blur(tube, 0.12 * cap)
    glow = _lut(gb, lambda g: min(1.0, g * 2.6) * 0.62)
    glow_a = _lut(gb, lambda g: min(1.0, min(1.0, g * 2.6) * 0.62 * 1.3))
    return _max(_mul(glow, not_tube), lum), _max(glow_a, alpha)


def _interp(x, xs, ys):
    for i in range(1, len(xs)):
        if x <= xs[i]:
            t = (x - xs[i - 1]) / (xs[i] - xs[i - 1])
            return ys[i - 1] + (ys[i] - ys[i - 1]) * t
    return ys[-1]


_MASTER_CACHE = {}


def render_master(word, style=None, spacing=None, plain=False):
    """(2048 x 256 RGBA master, info). Gun end LEFT, flight to the right; white / greyscale art on clear, seamless left-right.
    info: word, style, spacing, ratio, repeats, cap_px, word_px, gap_px, gap_over_word, fit_scale, condense (all in master
    pixels; the mockup's render-info.json fields)."""
    from PIL import Image
    word = clean_word(word)
    style, spacing = word_style(style), word_spacing(spacing)
    key = (word, style, spacing, bool(plain))
    hit = _MASTER_CACHE.get(key)
    if hit is not None:
        return hit[0].copy(), dict(hit[1])
    cap_frac, repeats = plan(word, style, spacing)
    w, h = MASTER_W * SS, MASTER_H * SS
    cy = h / 2
    g = text_mask(word, style, cap_frac * h)
    gw, gh = g.size
    unit = w / repeats
    margin = MARGIN_CAPS * cap_frac * h
    k = condense = 1.0
    if gw + 2 * margin > unit:
        # too long for one picture at this letter size: narrow it first (keeps the letters tall), then shrink if still needed
        avail = unit - 2 * margin
        condense = max(CONDENSE_MIN, avail / gw)
        k = min(1.0, avail / (gw * condense))
        g = g.resize((max(1, int(gw * condense * k)), max(1, int(gh * k))), Image.LANCZOS)
        gw, gh = g.size
    gap = unit - gw
    cap = gh
    mask = Image.new("L", (w, h), 0)
    y0 = int(round(cy - gh / 2))
    boxes = []
    for i in range(repeats):
        x0 = int(round(i * unit + gap / 2))
        boxes.append((x0, gw))
        mask.paste(g, (x0, y0))
    fade = _gap_fade(w, boxes, cap)
    ll, la = _line_rows(h, plain)
    fade_im = _strip(fade, w, h, False)
    line_l = _mul(_strip(ll, w, h, True), fade_im)
    line_a = _mul(_strip(la, w, h, True), fade_im)
    L, A = _letters(mask, style, cap, y0, gh, plain)
    from PIL import ImageChops
    out_l = ImageChops.add(_mul(line_l, _inv(A)), _mul(L, A))
    out_a = _max(line_a, A)
    im = Image.merge("RGBA", (out_l, out_l, out_l, out_a)).resize((MASTER_W, MASTER_H), Image.LANCZOS)
    info = dict(word=word, style=style, spacing=spacing, ratio=WORD_SPACINGS[spacing], repeats=repeats,
                cap_px=round(cap / SS, 1), word_px=round(gw / SS, 1), gap_px=round(gap / SS, 1),
                gap_over_word=round(gap / gw, 2), fit_scale=round(k, 3), condense=round(condense, 3), plain=bool(plain))
    if len(_MASTER_CACHE) > 32:
        _MASTER_CACHE.clear()
    _MASTER_CACHE[key] = (im.copy(), dict(info))
    return im, info


def master_to_cell(master, scale=1):
    """The 2048 x 256 master (gun end left) -> the tracer cell (32 x 256 x ``scale``), gun end at the BOTTOM (last row). The
    1.7.4 word's own turn, unchanged: rotate -90 (clockwise), then flip top-bottom. The first letter is nearest the gun and
    the letters read along the bullet; it is a turn and a flip of the long axis only, so the word is never mirrored
    (FlipChanceU 0 in the pack keeps the game from mirroring it either)."""
    from PIL import Image
    return master.rotate(-90, expand=True).transpose(Image.FLIP_TOP_BOTTOM).resize(((CELL[1] - CELL[0]) * scale, H * scale),
                                                                                   Image.LANCZOS)


def word_cell(text, style=None, spacing=None, plain=False, scale=PIC_SCALE):
    """The tracer cell of a word (128 x 1024 at PIC_SCALE): what the pack's picture holds in TexFrameID 3 and what the
    previews draw (the host hands this very picture to the page), untapered."""
    return master_to_cell(render_master(text, style, spacing, plain)[0], scale)


def render_word(text: str, band_rgba=BAND, style=None, spacing=None, scale=PIC_SCALE):
    """RGBA picture (128 x 256 x ``scale``; 512 x 1024 by default): the word tracer in TexFrameID 3, columns 0-2 clear.
    ``band_rgba`` with alpha 0 = Glow Off (no soft glow); any other value is the normal look (there is no band any more).
    ``style`` / ``spacing``: None = the defaults (Bold condensed, Medium), so a design saved before 1.7.6 gets the new default
    look with its own word."""
    from PIL import Image

    plain = band_rgba is not None and len(band_rgba) > 3 and band_rgba[3] == 0
    im = Image.new("RGBA", (W * scale, H * scale), (255, 255, 255, 0))
    im.paste(word_cell(text, style, spacing, plain, scale), (CELL[0] * scale, 0))
    return _bleed(im)


def _bleed(im):
    from PIL import Image

    a = im.split()[3]
    base = Image.new("RGB", im.size, (255, 255, 255))
    out = Image.composite(im.convert("RGB"), base, a.point(lambda v: 255 if v > 8 else 0))
    out.putalpha(a)
    return out


def _pack565(c):
    return ((c[0] >> 3) << 11) | ((c[1] >> 2) << 5) | (c[2] >> 3)


def _unpack565(v):
    return (((v >> 11) & 31) * 255 // 31, ((v >> 5) & 63) * 255 // 63, (v & 31) * 255 // 31)


def _block(px):
    ablock = _alpha_half([p[3] for p in px])
    lum = lambda p: p[0] * 299 + p[1] * 587 + p[2] * 114
    lo, hi = min(px, key=lum), max(px, key=lum)
    c0, c1 = _pack565(hi), _pack565(lo)
    if c0 < c1:
        c0, c1 = c1, c0
    if c0 == c1:
        return ablock + struct.pack("<HHI", c0, c1, 0)
    p0, p1 = _unpack565(c0), _unpack565(c1)
    cols = [p0, p1, tuple((2 * p0[i] + p1[i]) // 3 for i in range(3)), tuple((p0[i] + 2 * p1[i]) // 3 for i in range(3))]
    idx = 0
    for i, p in enumerate(px):
        k = min(range(4), key=lambda k: sum((p[j] - cols[k][j]) ** 2 for j in range(3)))
        idx |= k << (2 * i)
    return ablock + struct.pack("<HHI", c0, c1, idx)


def _alpha_values(half):
    """The 16 alpha values of a DXT5 block's 8-byte alpha half (both palette modes, as the GPU reads them)."""
    a0, a1 = half[0], half[1]
    bits = int.from_bytes(half[2:8], "little")
    if a0 > a1:
        pal = [a0, a1] + [((7 - i) * a0 + i * a1) // 7 for i in range(1, 7)]
    else:
        pal = [a0, a1] + [((5 - i) * a0 + i * a1) // 5 for i in range(1, 5)] + [0, 255]
    return [pal[(bits >> (3 * i)) & 7] for i in range(16)]


def _alpha_half(al):
    """16 alpha values -> the 8-byte DXT5 alpha half (8-value palette between the block's max and min)."""
    a0, a1 = max(al), min(al)
    if a0 == a1:
        a0 = min(255, a0 + 1) if a0 < 255 else 255
        a1 = a1 if a0 != a1 else (a1 - 1 if a1 > 0 else 0)
    if a0 == a1:
        a1 = a0 - 1 if a0 > 0 else 0
        a0 = max(a0, 1)
    pal = [a0, a1] + [((6 - i) * a0 + (i + 1) * a1) // 7 for i in range(6)]
    bits = 0
    for i, v in enumerate(min(range(8), key=lambda k: abs(pal[k] - a)) for a in al):
        bits |= v << (3 * i)
    return bytes([a0, a1]) + bits.to_bytes(6, "little")


def _level(im):
    w, h = im.size
    px = im.load()
    out = bytearray()
    seen = {}                    # the same 16 pixels always give the same block: encode each distinct block once
    for by in range(0, max(h, 4), 4):
        for bx in range(0, max(w, 4), 4):
            key = tuple(px[min(bx + x, w - 1), min(by + y, h - 1)] for y in range(4) for x in range(4))
            blk = seen.get(key)
            if blk is None:
                blk = seen[key] = _block(list(key))
            out += blk
    return bytes(out)


def mip_count(w, h=None) -> int:
    """Mip levels of a picture ``w`` wide, down to 4 pixels wide: 6 for the stock 128 x 256, 8 for 512 x 1024."""
    n = 1
    while w > 4:
        w //= 2
        n += 1
    return n


def dds_bytes(im) -> bytes:
    """DXT5 .dds of an RGBA picture: its own size, mips down to 4 pixels wide (128 x 256: 6, the stock layout)."""
    from PIL import Image

    w, h = im.size
    mips = mip_count(w)
    hdr = (b"DDS " + struct.pack("<7I", 124, 0x1 | 0x2 | 0x4 | 0x1000 | 0x20000 | 0x80000, h, w, w * h, 1, mips) + b"\0" * 44
           + struct.pack("<2I4s5I", 32, 4, b"DXT5", 0, 0, 0, 0, 0) + struct.pack("<5I", 0x401008, 0, 0, 0, 0))
    body, cur = b"", im
    for _ in range(mips):
        body += _level(cur)
        cur = cur.resize((max(1, cur.width // 2), max(1, cur.height // 2)), Image.LANCZOS)
    return hdr + body


def word_dds(text: str, band_rgba=BAND, style=None, spacing=None) -> bytes:
    return dds_bytes(taper(render_word(text, band_rgba, style, spacing)))


# Gun-end taper (1.7.4, C.9). The bottom rows of the tracer cell are where the line leaves the gun (y = 255, the same end
# the typed word starts and the rainbow is white). The stock cell runs at full strength to its last row, so the line
# starts with a square edge, which shows whenever the muzzle flash does not cover it. taper() fades the ALPHA of the
# tracer cell (columns 96-128) over the last TAPER_ROWS rows with a smoothstep: 0 on the bottom row's edge, 1 from
# TAPER_ROWS rows up. Only alpha: the pictures keep white (bled) colour everywhere and the game weighs the colour by alpha
# in both blends (additive Glow On and normal Glow Off), so the line fades in from nothing in both and never darkens.
# Columns 0-2 (the smoke frames) are never touched. Line, Wave and Your word (any colour, and RGB Cycle, which keeps these
# pictures) take it; the standard RGB rainbow and the server textures keep their own pictures (not part of C.9).
# The previews draw the same curve (web/ui-kit/preview-sim/tracer-look-sim.js TAPER / taperAt).
TAPER_ROWS = 16


def taper_at(y, scale=1):
    """Row ``y`` (0 = far end, last row = gun end) of a picture ``scale`` x the stock size -> alpha factor 0..1 of the gun-end
    taper (smoothstep over TAPER_ROWS x scale rows: the same share of the line at every size)."""
    t = (H * scale - y - 0.5) / (TAPER_ROWS * scale)
    if t >= 1.0:
        return 1.0
    t = max(0.0, t)
    return t * t * (3.0 - 2.0 * t)


def taper(im):
    """The gun-end taper on a tracer picture (in place, returned): alpha of the tracer cell's last TAPER_ROWS rows, scaled
    with the picture (128 x 256: 16 rows; 512 x 1024: 64 rows)."""
    scale = max(1, im.width // W)
    px = im.load()
    for y in range(H * scale - TAPER_ROWS * scale, H * scale):
        f = taper_at(y, scale)
        for x in range(CELL[0] * scale, CELL[1] * scale):
            r, g, b, a = px[x, y]
            px[x, y] = (r, g, b, int(round(a * f)))
    return im


def render_line(base):
    """The Line picture: the template's own ptfx_bullet_tracer picture (``base``, DXT5 bytes) with the gun-end taper on
    its tracer cell. Its smoke frames (columns 0-2) and the rest of the cell are the template's own pixels. None when
    ``base`` is not a 128x256 DXT5 picture (the host then keeps the stock picture, untapered)."""
    src = decode_dxt5(base) if base else None
    if src is None or src.size != (W, H):
        return None
    return taper(src)


def _mip_taper(level, y):
    """Alpha factor of row ``y`` of mip ``level``: the mean of taper_at over the full-size rows that row covers."""
    s = 1 << level
    rows = range(y * s, min(H, (y + 1) * s))
    return sum(taper_at(r) for r in rows) / len(rows)


# t176fix item 5 (Jay's tester feedback, Dec 16 2026: "tracers look better and more realistic"). Since 1.7.6 every 1.7 Line is
# drawn with normal blending held opaque (superalpha 3 for its whole life), so the template's soft-edged picture burns out to a
# flat, hard-edged strip of one colour: the cartoony look. The Line is now ModMaker's own drawn picture, made for that blend:
#   - a narrow white-hot core (opaque however the alpha is multiplied),
#   - a soft Gaussian falloff around it, stored at 1/SOFT_HOLD of the opacity it should show, so the held x3 brings it back
#     to a smooth glow instead of a hard edge, and a little darker toward the edge (core brightness against its glow),
#   - a slight taper: the line narrows toward the far end on top of the quad's own perspective,
#   - a streak fade (motion-blur feel): the glow is fainter by the gun and full toward the far end, where the bullet is.
# The smoke frames (columns 0-2) stay the template's own; the gun-end taper (taper()) is applied as before. Black and red
# draw the same picture (the colour key tints it), so a black and a red Line differ only by colour, as before.
# SOFT_LINE = False brings back the template's own Line (stock_line_dds), byte for byte.
SOFT_LINE = True
SOFT_HOLD = 3.0             # the held opacity multiplier of a 1.7 Line (tracers.py superalpha 3 for the whole life)
SOFT_CENTRE = 111.5         # cell centre (columns 96-127), as the rainbow Line
SOFT_CORE = 3.5             # half width of the opaque core, px of the 32-px cell
SOFT_SIGMA = 6.0            # the glow's Gaussian falloff beyond the core, px
SOFT_EDGE_RGB = 0.72        # the glow's brightness at its outer edge (the core is 1.0)
SOFT_TAPER = 0.25           # the far end is this much narrower than the gun end
SOFT_STREAK = 0.6           # the glow's strength at the gun end (1.0 at the far end)


def soft_line_at(d, pos):
    """(brightness 0-1, shown opacity 0-1) of the soft Line at ``d`` px from the centre line, ``pos`` along the line
    (0 = gun end, 1 = far end). Shown opacity = what a 1.7 Line shows after the held multiplier."""
    k = 1.0 - SOFT_TAPER * pos                               # slight taper toward the far end
    core, sigma = SOFT_CORE * k, SOFT_SIGMA * k
    if d <= core:
        return 1.0, 1.0
    g = math.exp(-((d - core) / sigma) ** 2)
    streak = SOFT_STREAK + (1.0 - SOFT_STREAK) * pos         # fainter glow by the gun, full toward the far end
    return SOFT_EDGE_RGB + (1.0 - SOFT_EDGE_RGB) * g, g * streak


def render_soft_line(base=None):
    """The soft Line picture, 128 x 256 RGBA: the drawn cell (columns 96-127) and the template's smoke frames when ``base`` is
    the template's picture (else clear), with the gun-end taper. Returns (picture, smoke frames kept)."""
    from PIL import Image

    im = Image.new("RGBA", (W, H), (255, 255, 255, 0))
    px = im.load()
    for y in range(H):
        pos = row_pos(y)
        for x in range(CELL[0], CELL[1]):
            v, shown = soft_line_at(abs(x + 0.5 - SOFT_CENTRE), pos)
            a = 255 if shown >= 1.0 else int(round(255 * min(1.0, shown / SOFT_HOLD)))
            c = int(round(255 * v))
            px[x, y] = (c, c, c, a)
    im, kept = _keep_smoke_frames(im, base)
    return taper(im), kept


def line_dds(base) -> bytes:
    """The Line picture as bytes. SOFT_LINE (t176fix): the soft Line (render_soft_line) with the template's smoke frames;
    else the template's own picture, gun-end taper only (stock_line_dds). ValueError when ``base`` is not a 128x256 DXT5
    picture with its whole mip chain (both ways: the smoke frames come from it)."""
    stock = stock_line_dds(base)                              # checks ``base`` the same way in both looks
    if not SOFT_LINE:
        return stock
    return dds_bytes(render_soft_line(base)[0])


def stock_line_dds(base) -> bytes:
    """The template's own Line picture as bytes: the template's own DDS with ONLY the alpha half of the DXT5 blocks that hold the tracer
    cell's last TAPER_ROWS rows rewritten, in every mip level. The taper is alpha only, so every colour half, the smoke
    frames and the rest of the line stay the template's own bytes (no re-encode drift; review fw, Dec 13 2026).
    ValueError when ``base`` is not a 128x256 DXT5 picture with its whole mip chain."""
    if render_line(base) is None:
        raise ValueError("the template's tracer picture is not a 128x256 DXT5 picture")
    mips = max(1, struct.unpack_from("<I", base, 28)[0])
    out, off = bytearray(base), 128
    for level in range(mips):
        w, h = max(1, W >> level), max(1, H >> level)
        bw, bh = (w + 3) // 4, (h + 3) // 4
        if len(base) < off + bw * bh * 16:
            raise ValueError("the template's tracer picture is cut short (mip %d of %d)" % (level, mips))
        first = (H - TAPER_ROWS) >> level                     # first row of this level that the taper touches
        for by in range(first // 4, bh):
            for bx in range(bw):
                i0 = off + (by * bw + bx) * 16
                al = _alpha_values(base[i0:i0 + 8])
                new = list(al)
                for i in range(16):
                    x, y = bx * 4 + i % 4, by * 4 + i // 4
                    if x < w and y < h and (x << level) >= CELL[0]:
                        new[i] = int(round(al[i] * _mip_taper(level, y)))
                if new != al:
                    out[i0:i0 + 8] = _alpha_half(new)
        off += bw * bh * 16
    return bytes(out)


# Wave picture: a plain drawn sine ribbon, white, in the same cell. Nothing is read from any file or from the game: the pixels come
# from the formula below. Shape: 4 full periods down the 256-pixel column, amplitude 9.9 px around the cell centre, soft-edged
# stroke about 7 px across with a 1.25 px soft edge (tuned to match the first 1.7 test pictures, mean alpha difference 2/255).
WAVE_PERIODS = 4
WAVE_AMPLITUDE = 9.9
WAVE_CENTRE = 111.6
WAVE_STROKE = 7.0
WAVE_SOFTEN = 1.25


# Thickness (1.7.4 rgblook, RGBLOOK-5). The engine's --tracer-thickness widens the streak quad, and this picture is drawn
# in the quad's pixels, so a fixed amplitude grew with the width while the line's length (and so the wavelength) stayed:
# at 250 % the squiggle was 2.5x steeper, "a fat noodle". wave_amplitude(thickness) divides the amplitude by the thickness
# above 100 %, so the swing in the world (amplitude x thickness) and the wave's steepness (swing / wavelength) stay those of
# 100 %, while the stroke still widens with Thickness (that is what the slider is for). At or under 100 % the picture is
# the one it always was. The host passes the thickness in the picture request (tracer_ui.picture_request).
def wave_amplitude(thickness=None):
    """The wave's amplitude in picture pixels for a --tracer-thickness (None or <= 1: WAVE_AMPLITUDE)."""
    t = 1.0 if thickness is None else float(thickness)
    return WAVE_AMPLITUDE / max(1.0, t)


def render_wave(thickness=None, scale=PIC_SCALE):
    """RGBA picture (128 x 256 x ``scale``; 512 x 1024 by default): a white sine ribbon in TexFrameID 3 (the right-most of the
    4 columns). ``thickness``: the engine's --tracer-thickness (see wave_amplitude). Every number scales with the picture, so
    the ribbon is the same shape at every size (scale 1 = the 1.7.4 picture, byte for byte)."""
    import math

    from PIL import Image, ImageDraw, ImageFilter

    amp = wave_amplitude(thickness) * scale
    w, h = W * scale, H * scale
    S = max(1, 8 // scale)                          # supersample: the drawing is 1024 x 2048 at every scale
    mask = Image.new("L", (w * S, h * S), 0)
    d = ImageDraw.Draw(mask)
    pts = []
    for i in range(-8 * scale * S, h * S + 8 * scale * S + 1):
        y = i / S
        x = WAVE_CENTRE * scale + amp * math.sin(2 * math.pi * WAVE_PERIODS * y / h)
        pts.append((x * S, y * S))
    d.line(pts, fill=255, width=int(round(WAVE_STROKE * scale * S)), joint="curve")
    r = (WAVE_STROKE * scale * S) / 2
    for x, y in (pts[0], pts[-1]):
        d.ellipse((x - r, y - r, x + r, y + r), fill=255)
    a = mask.resize((w, h), Image.BOX)
    if WAVE_SOFTEN:
        a = a.filter(ImageFilter.GaussianBlur(WAVE_SOFTEN * scale))
    a.paste(0, (0, 0, CELL[0] * scale, h))          # never draw outside the cell (the blur tail)
    im = Image.new("RGBA", (w, h), (255, 255, 255, 0))
    im.putalpha(a)
    return _bleed(im)


def wave_dds(thickness=None, scale=PIC_SCALE) -> bytes:
    return dds_bytes(taper(render_wave(thickness, scale)))


# Rainbow picture (the app's RGB preset, --tracer-rgb on; 1.7.4 = rig clip A's picture again, Jay's pick of Dec 13). The
# technique of the filmed THICK RGB tracer pack: the tracer cell carries the whole hue wheel along the length of the line
# (red at the top of the cell, through yellow, green, cyan, blue and magenta, back to red at the bottom), so the line is a
# rainbow from end to end; the engine's seven saturated colour keys (tracers.py RAINBOW) then tint it over the particle's
# life. Drawn here from the formula below, nothing is copied from that pack's file.
#   line  : glow form   = a bright core RAINBOW_CORE px wide on a dim (RAINBOW_HALO) band, alpha a solid band with soft edges
#                         (the stock cell's shape: the additive technique shows the colour, the alpha only bounds it).
#           plain form  = (normal blending, Glow Off) full-strength hue, alpha is the line itself.
#   wave / word : the white picture of that style with its colour multiplied by the same hue wheel.
# Start (the choice "Start: White | Black", tracers.py RGB_STARTS). The bottom of the cell (y = 255) is where the line leaves
# the gun. "black" = clip A's picture byte for byte (no band). There the wheel is magenta / red, and a key with no red (green,
# sky blue) times it is black, so A's gun end goes dark for half the life ("black start"). "white" (saved only; ModMaker's default is black) paints
# the first RGB_WHITE_BAND[0] of the line from the gun WHITE and blends into the wheel over the next RGB_WHITE_BAND[1]:
# white times any key is that key's own saturated colour, so the gun end always shows, and since every key has a channel
# at 0 it can never wash out to white (the second version's white KEYS could).
# Columns 0-2 are the smoke frames (bullet_tracer_smoke draws frame 0). ``base`` is the template's own
# ptfx_bullet_tracer.dds: its columns 0-2 are kept as they are, so the smoke is untouched (decoded here, DXT5 only). With
# no usable base they are left clear, as the wave and word pictures leave them. DXT5 like the stock picture: clip A was
# DXT5, the hue changes slowly along 256 rows (one 4x4 block spans 1.6 % of the line), and no other format was proven in game.
RAINBOW_CENTRE = 111.5
RAINBOW_CORE = 3.0
RAINBOW_HALO = 0.32
RAINBOW_BAND = 9.0
RAINBOW_EDGE = 6.0
RAINBOW_PLAIN_STROKE = 9.0
CYCLE_START = (255, 255, 255)   # the start colour of the standard RGB tracer (the gun band); the engine's tracers.py RGB_START
CYCLE_STARTS = {"white": CYCLE_START, "black": None}   # the choice "Start: White | Black" (tracers.py RGB_STARTS); black = no band
RGB_WHITE_BAND = (0.08, 0.04)   # Start: White: solid white over the first 8 % of the line from the gun, then 4 % blend into the wheel


def row_pos(y, h=H):
    """Picture row -> position along the line: the bottom row is at the gun (0), the top row is the far end (1)."""
    return 1.0 - (y + 0.5) / h


def band_weight(pos):
    """Start: White, 0-1: how white the picture is at ``pos`` along the line (0 = at the gun)."""
    solid, blend = RGB_WHITE_BAND
    if pos <= solid:
        return 1.0
    if pos >= solid + blend:
        return 0.0
    return 1.0 - (pos - solid) / blend


def rgb_row(y, start=None, h=H):
    """The rainbow picture's colour on row ``y`` of a picture ``h`` rows high (channels 0-255): the hue wheel, with the white
    gun band unless ``start`` is "black" (clip A)."""
    hr, hg, hb = hue_rgb((y + 0.5) / h)
    if start == "black":
        return hr, hg, hb
    w = band_weight(row_pos(y, h))
    if w <= 0.0:
        return hr, hg, hb
    return tuple(int(round(c + (255 - c) * w)) for c in (hr, hg, hb))


def hue_rgb(t):
    """Hue wheel, t 0-1: 0 red, 1/6 yellow, 1/3 green, 1/2 cyan, 2/3 blue, 5/6 magenta, 1 red. Channels 0-255."""
    import colorsys

    r, g, b = colorsys.hsv_to_rgb(t % 1.0, 1.0, 1.0)
    return (int(round(r * 255)), int(round(g * 255)), int(round(b * 255)))


def decode_dxt5(data: bytes):
    """Top level of a DXT5 .dds as an RGBA picture, or None when it is not one (any other format, or cut short)."""
    from PIL import Image

    if len(data) < 128 or data[:4] != b"DDS " or data[84:88] != b"DXT5":
        return None
    h, w = struct.unpack_from("<2I", data, 12)
    if w % 4 or h % 4 or len(data) < 128 + (w // 4) * (h // 4) * 16:
        return None
    im = Image.new("RGBA", (w, h))
    px = im.load()
    off = 128
    for by in range(0, h, 4):
        for bx in range(0, w, 4):
            a0, a1 = data[off], data[off + 1]
            abits = int.from_bytes(data[off + 2:off + 8], "little")
            if a0 > a1:
                pal = [a0, a1] + [((7 - i) * a0 + i * a1) // 7 for i in range(1, 7)]
            else:
                pal = [a0, a1] + [((5 - i) * a0 + i * a1) // 5 for i in range(1, 5)] + [0, 255]
            c0, c1, idx = struct.unpack_from("<HHI", data, off + 8)
            p0, p1 = _unpack565(c0), _unpack565(c1)
            cols = [p0, p1, tuple((2 * p0[i] + p1[i]) // 3 for i in range(3)), tuple((p0[i] + 2 * p1[i]) // 3 for i in range(3))]
            for i in range(16):
                px[bx + i % 4, by + i // 4] = cols[(idx >> (2 * i)) & 3] + (pal[(abits >> (3 * i)) & 7],)
            off += 16
    return im


def _keep_smoke_frames(im, base):
    """Columns 0-2 (the smoke frames) from the template's own picture; the tracer cell stays ours. A picture bigger than the
    template's (the 4x word and wave) gets them scaled up with Lanczos (decision 8), so the smoke draws the same frames."""
    from PIL import Image
    src = decode_dxt5(base) if base else None
    if src is None or src.size != (W, H):
        return im, False
    smoke = src.crop((0, 0, CELL[0], H))
    if im.size != (W, H):
        scale = im.width // W
        smoke = smoke.resize((CELL[0] * scale, H * scale), Image.LANCZOS)
    im.paste(smoke, (0, 0))
    return im, True


def render_rainbow(style="line", word="", plain=False, base=None, start=None, thickness=None, word_style=None,
                   word_spacing=None, scale=PIC_SCALE):
    """RGBA rainbow picture for a style ("line", "wave", "word"). Returns (picture, smoke frames kept). Line: the template's
    128x256; Wave / word: 128x256 x ``scale`` (512x1024 by default, decision 8), the template's smoke frames scaled up.
    ``start`` "black": clip A's picture (no band); anything else: the white gun band (rgb_row). ``thickness``: the wave's
    --tracer-thickness (wave_amplitude). ``word_style`` / ``word_spacing``: the word's lettering and spacing (1.7.6)."""
    from PIL import Image

    if style == "wave":                            # wave and word: PIC_SCALE x the stock size (scale 1 = the 1.7.4 size)
        im = render_wave(thickness, scale)
    elif style == "word":
        im = render_word(word, (0, 0, 0, 0) if plain else BAND, word_style, word_spacing, scale)
    else:                                          # Line: the stock size, as 1.7.4 drew it
        im = Image.new("RGBA", (W, H), (255, 255, 255, 0))
        px = im.load()
        for x in range(CELL[0], CELL[1]):
            d = abs(x + 0.5 - RAINBOW_CENTRE)
            if plain:
                a = max(0.0, min(1.0, (RAINBOW_PLAIN_STROKE / 2 + 1.0 - d) / 2.0))
                v = 1.0
            else:
                a = max(0.0, min(1.0, (RAINBOW_BAND / 2 + RAINBOW_EDGE - d) / RAINBOW_EDGE))
                v = 1.0 if d <= RAINBOW_CORE / 2 else RAINBOW_HALO * a      # the halo fades out with the band: no hard box edge
            for y in range(H):
                px[x, y] = (int(255 * v), int(255 * v), int(255 * v), int(round(255 * a)))
    px = im.load()
    scale = im.width // W
    for y in range(im.height):
        hr, hg, hb = rgb_row(y, start, im.height)
        for x in range(CELL[0] * scale, CELL[1] * scale):
            r, g, b, a = px[x, y]
            px[x, y] = (r * hr // 255, g * hg // 255, b * hb // 255, a)
    return _keep_smoke_frames(im, base)


def rainbow_dds(style="line", word="", plain=False, base=None, start=None, thickness=None, word_style=None,
                word_spacing=None, scale=PIC_SCALE) -> bytes:
    return dds_bytes(render_rainbow(style, word, plain, base, start, thickness, word_style, word_spacing, scale)[0])


if __name__ == "__main__":
    if len(sys.argv) < 3:
        raise SystemExit(__doc__)
    if sys.argv[1] == "--rainbow":                   # --rainbow out.dds [preview.png] [--plain] [--base stock.dds] [--start black]
        rest = [a for a in sys.argv[2:] if a != "--plain"]
        start_arg = None
        if "--start" in rest:
            i = rest.index("--start")
            start_arg = rest[i + 1]
            del rest[i:i + 2]
        base_bytes = None
        if "--base" in rest:
            i = rest.index("--base")
            base_bytes = open(rest[i + 1], "rb").read()
            del rest[i:i + 2]
        img, kept = render_rainbow("line", "", "--plain" in sys.argv, base_bytes, start_arg)
        open(rest[0], "wb").write(dds_bytes(img))
        if len(rest) > 1:
            from PIL import Image

            bg = Image.new("RGBA", img.size, (40, 40, 40, 255))
            bg.alpha_composite(img)
            bg.resize((256, 512)).save(rest[1])
        print("wrote", rest[0], "smoke frames kept" if kept else "smoke frames clear")
        raise SystemExit(0)
    band = None
    args = [a for a in sys.argv[1:] if a != "--no-band"]
    if "--no-band" in sys.argv:
        band = (0, 0, 0, 0)
    opts = {}
    for flag in ("--style", "--spacing", "--master"):        # 1.7.6: the word's lettering, spacing, and the master strip as a PNG
        if flag in args:
            i = args.index(flag)
            opts[flag] = args[i + 1]
            del args[i:i + 2]
    if args and args[0] == "--wave":
        sys.argv = [sys.argv[0], "WAVE"] + args[1:]
        img = render_wave()
    else:
        sys.argv = [sys.argv[0]] + args
        img = render_word(sys.argv[1], band if band is not None else BAND, opts.get("--style"), opts.get("--spacing"))
        if "--master" in opts:
            render_master(sys.argv[1], opts.get("--style"), opts.get("--spacing"), band is not None)[0].save(opts["--master"])
    img = taper(img)                                 # the same gun-end taper as wave_dds / word_dds
    open(sys.argv[2], "wb").write(dds_bytes(img))
    if len(sys.argv) > 3:
        from PIL import Image

        bg = Image.new("RGBA", img.size, (40, 40, 40, 255))
        bg.alpha_composite(img)
        bg.resize((256, 512)).save(sys.argv[3])
    print("wrote", sys.argv[2])
