"""Fixed DXT5 encoder for library tint masks.

``shape_art._dxt5_block`` used to store a solid white block as near-black (both
565 endpoints quantised to 65535, then the 3-colour mode). Library masks go
through ``encode_fixed`` instead: legacy DXT5, six mips from 128 down to 4,
luminance kept.
"""
from __future__ import annotations

import struct
from typing import Sequence, Tuple

from PIL import Image

Pixel = Tuple[int, int, int, int]


def _rgb565(r: int, g: int, b: int) -> int:
    return ((r & 0xF8) << 8) | ((g & 0xFC) << 3) | (b >> 3)


def _unpack565(c: int) -> Tuple[int, int, int]:
    return (((c >> 11) & 31) * 255 // 31, ((c >> 5) & 63) * 255 // 63, (c & 31) * 255 // 31)


def _block(pixels: Sequence[Pixel]) -> bytes:
    """One 4x4 DXT5 block. Solid white stays white. Alpha 0 stays clear."""
    alphas = [int(p[3]) for p in pixels]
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

    def lum(p: Pixel) -> int:
        return p[0] * 3 + p[1] * 6 + p[2]

    hi, lo = max(pixels, key=lum), min(pixels, key=lum)
    c0, c1 = _rgb565(*hi[:3]), _rgb565(*lo[:3])
    if c0 < c1:
        c0, c1 = c1, c0
    if c0 == c1:
        # Keep four-colour mode. Never fall through to the 3-colour black endpoint.
        if c0 < 65535:
            c0 += 1
        elif c1 > 0:
            c1 -= 1
        else:
            c0, c1 = 65535, 65534
    cols = [_unpack565(c0), _unpack565(c1)]
    cols.append(tuple((2 * cols[0][i] + cols[1][i]) // 3 for i in range(3)))
    cols.append(tuple((cols[0][i] + 2 * cols[1][i]) // 3 for i in range(3)))
    cbits = 0
    for i, p in enumerate(pixels):
        best = min(range(4), key=lambda k: sum((cols[k][c] - p[c]) ** 2 for c in range(3)))
        cbits |= best << (2 * i)
    colour = struct.pack("<HH", c0, c1) + cbits.to_bytes(4, "little")
    return alpha + colour


def _level(image: Image.Image) -> bytes:
    px = image.load()
    w, h = image.size
    blocks = bytearray()
    for by in range(0, h, 4):
        for bx in range(0, w, 4):
            pix = [px[bx + x, by + y] for y in range(4) for x in range(4)]
            blocks += _block(pix)
    return bytes(blocks)


def _half(image: Image.Image) -> Image.Image:
    """Box-filter one mip. A fully clear 2×2 stays a hole (alpha 0, RGB 0).

    A blurred mip fills skull eyes and logo counters. Clear samples do not
    lend colour, so a soft rim does not become a white halo.
    """
    src = image.convert("RGBA")
    w, h = src.size
    out = Image.new("RGBA", (w // 2, h // 2))
    sp, dp = src.load(), out.load()
    for y in range(h // 2):
        for x in range(w // 2):
            samples = [sp[x * 2 + dx, y * 2 + dy] for dy in (0, 1) for dx in (0, 1)]
            if all(s[3] < 24 for s in samples):
                dp[x, y] = (0, 0, 0, 0)
                continue
            weight = sum(s[3] for s in samples)
            alpha = weight // 4
            if weight <= 0 or alpha == 0:
                dp[x, y] = (0, 0, 0, 0)
                continue
            dp[x, y] = (
                sum(s[0] * s[3] for s in samples) // weight,
                sum(s[1] * s[3] for s in samples) // weight,
                sum(s[2] * s[3] for s in samples) // weight,
                alpha,
            )
    return out


def encode_fixed(image: Image.Image, size: int = 128) -> Tuple[bytes, int]:
    """Square RGBA image to a legacy DXT5 DDS with mips from ``size`` down to 4.

    Does not call ``shape_art._dxt5_block``. Returns ``(dds_bytes, mip_count)``.
    """
    if size < 4 or (size & (size - 1)):
        raise ValueError(f"a library mask must be a square power of two at least 4, not {size}")
    im = image.convert("RGBA")
    if im.size != (size, size):
        im = im.resize((size, size), Image.Resampling.LANCZOS)
    levels = []
    cur, side = im, size
    while side >= 4:
        levels.append(_level(cur))
        side //= 2
        if side >= 4:
            cur = _half(cur)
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
