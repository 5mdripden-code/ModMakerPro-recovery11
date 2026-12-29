"""BlendSet from the texture a particle rule really draws.

Jay, Hellcat v1 vs v2 (in game, 2026-11-06): `ptfx_glow_rgb` is a DXT1 sheet with opaque alpha and black corners.
At BlendSet 0 (alpha) it draws black squares; at BlendSet 1 (additive) the black adds nothing and the squares go.
The classic 1.0.0 export follows the same rule on every rule it ships (tests/fixtures/packs/export_1_0_0): DXT1
textures (glow, sparks, tracer) are BlendSet 1, DXT5 textures (smoke, blood) are BlendSet 0. A texture with genuine
alpha must not be forced additive (its shape is the alpha).

    DXT1, or an alpha channel that is 255 (opaque) everywhere  -> "1" additive
    genuine alpha (more than 1 % of the top mip under 250)     -> "0" alpha
    an alpha format whose pixels can't be read here (no file; BC7 without Pillow) -> "0", reported as not decoded

The thresholds are killfx._has_alpha's (1 %, 250). Standard library, plus Pillow (optional) for BC7.
"""
from __future__ import annotations

import os
import re
import struct
from typing import Optional, Tuple

ADDITIVE, ALPHA = "1", "0"   # docs/build-book/VALUE-RANGES.md blend.*
SHARE, CUT = 0.01, 250


def texture_meta(xml: str, name: str) -> Optional[Tuple[str, str]]:
    """(format, file name) of a texture in the document's TextureDictionary, or None."""
    a, b = xml.find("<TextureDictionary>"), xml.find("</TextureDictionary>")
    if a < 0 or b < a:
        return None
    for m in re.finditer(r"<Item>(.*?)</Item>", xml[a:b], re.S):
        item = m.group(1)
        if re.search(rf"<Name>\s*{re.escape(name)}\s*</Name>", item):
            fmt = re.search(r"<Format>([^<]*)</Format>", item)
            fn = re.search(r"<FileName>([^<]*)</FileName>", item)
            return ((fmt.group(1).strip() if fmt else ""), (fn.group(1).strip() if fn else name + ".dds"))
    return None


def _fourcc_format(data: bytes) -> str:
    if len(data) < 128 or data[:4] != b"DDS ":
        return ""
    cc = data[84:88]
    if cc in (b"DXT1", b"DXT3", b"DXT5"):
        return "D3DFMT_" + cc.decode()
    if cc == b"DX10":
        return "D3DFMT_BC7" if len(data) >= 148 and struct.unpack_from("<I", data, 128)[0] in (98, 99) else ""
    return "D3DFMT_A8R8G8B8" if struct.unpack_from("<I", data, 88)[0] == 32 else ""


def _top_alphas(data: bytes, fmt: str):
    """Alpha of every texel of the top mip, or None when this format isn't decoded here."""
    _s, _f, height, width = struct.unpack_from("<IIII", data, 4)
    head = 148 if data[84:88] == b"DX10" else 128
    blocks = max(1, (width + 3) // 4) * max(1, (height + 3) // 4)
    if fmt == "D3DFMT_DXT5":
        out = []
        for i in range(blocks):
            o = head + 16 * i
            if o + 8 > len(data):
                return None
            a0, a1 = data[o], data[o + 1]
            pal = [a0, a1] + ([((7 - k) * a0 + k * a1) // 7 for k in range(1, 7)] if a0 > a1 else
                              [((5 - k) * a0 + k * a1) // 5 for k in range(1, 5)] + [0, 255])
            bits = int.from_bytes(data[o + 2:o + 8], "little")
            out += [pal[(bits >> (3 * k)) & 7] for k in range(16)]
        return out
    if fmt == "D3DFMT_DXT3":
        out = []
        for i in range(blocks):
            o = head + 16 * i
            if o + 8 > len(data):
                return None
            bits = int.from_bytes(data[o:o + 8], "little")
            out += [((bits >> (4 * k)) & 15) * 17 for k in range(16)]
        return out
    if fmt in ("D3DFMT_A8R8G8B8", "D3DFMT_A8B8G8R8"):
        n = width * height * 4
        return list(data[head + 3:head + n:4]) if head + n <= len(data) else None
    if fmt == "D3DFMT_BC7":
        # ModMaker's own textures (signtex) are BC7. Pillow decodes the top mip; without it, not decoded.
        try:
            import io
            from PIL import Image
            with Image.open(io.BytesIO(data)) as im:
                return list(im.convert("RGBA").getchannel("A").tobytes())
        except Exception:
            return None
    return None


def real_alpha(data: bytes, fmt: str = "") -> Optional[bool]:
    """True: genuine alpha; False: no usable alpha (DXT1, or 255 everywhere); None: not decoded."""
    fmt = fmt or _fourcc_format(data)
    if fmt == "D3DFMT_DXT1":
        return False
    if not data or data[:4] != b"DDS ":
        return None
    alphas = _top_alphas(data, fmt)
    if not alphas:
        return None
    return sum(1 for a in alphas if a < CUT) > SHARE * len(alphas)


def decide(fmt: str, alpha: Optional[bool]) -> Tuple[str, str]:
    """(BlendSet, reason) for a texture format and its real_alpha()."""
    if fmt == "D3DFMT_DXT1":
        return ADDITIVE, "DXT1 has no alpha channel: BlendSet 0 draws its black corners as squares"
    if alpha is False:
        return ADDITIVE, f"{fmt or 'texture'} alpha is opaque everywhere: BlendSet 0 would draw squares"
    if alpha is True:
        return ALPHA, f"{fmt} has genuine alpha: kept non-additive"
    return ALPHA, f"{fmt or 'unknown format'} alpha not decoded here: kept non-additive (unverified)"


def texture_of(item: str) -> str:
    m = re.search(r"<Name>diffusetex2</Name>.*?<TextureName>([^<]*)</TextureName>", item, re.S) or \
        re.search(r"<TextureName>([^<]*)</TextureName>", item)
    return m.group(1).strip() if m else ""


def for_rule(xml: str, item: str, dds_dir: Optional[str] = None) -> Tuple[str, str]:
    """BlendSet for a particle rule from its diffuse texture. Without dds_dir only the format is known."""
    name = texture_of(item)
    meta = texture_meta(xml, name) if name else None
    if meta is None:
        return decide("", None)[0], f"{name or 'no texture'}: not in the TextureDictionary, kept non-additive (unverified)"
    fmt, fn = meta
    data = None
    if dds_dir and fmt != "D3DFMT_DXT1":
        for path in (os.path.join(dds_dir, fn), os.path.join(dds_dir, name + ".dds")):
            if os.path.isfile(path):
                with open(path, "rb") as fh:
                    data = fh.read()
                break
    blend, why = decide(fmt, real_alpha(data, fmt) if data else (False if fmt == "D3DFMT_DXT1" else None))
    return blend, f"{name}: {why}"
