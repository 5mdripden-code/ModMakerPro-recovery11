"""Sign texture encoder used by killfx (premultiplied Lanczos mips, BC7).

make(png, dds, preview_dir=None, size=512, bold=None) writes a DX10 BC7 DDS.
The default bold is full, and make(png, dds) matches make(..., size=512, bold='full').
Far mips are thickened so a small logo stays readable: full from mip 3, light from mip 6.
"""
from __future__ import annotations

import io
import math
import os
import struct

try:
    import etcpak
except ImportError:  # the encoder is optional on machines that only import the module
    etcpak = None

try:
    import numpy as np
except ImportError:
    np = None

# etcpak 0.9.15 rejects a bool here. The 4th arg must be a BC7CompressBlockParams.
P7 = etcpak.BC7CompressBlockParams() if etcpak is not None else None


def _pil():
    from PIL import Image, ImageFilter
    return Image, ImageFilter


def _bold_mode(bold):
    if bold is None or bold == "full":
        return "full"
    if bold in ("light", "off"):
        return bold
    raise ValueError("bold must be full, light, or off")


def _fit(im, size):
    Image, _ = _pil()
    im = im.convert("RGBA")
    scale = min(size / im.width, size / im.height)
    nw, nh = max(1, int(round(im.width * scale))), max(1, int(round(im.height * scale)))
    resized = im.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.paste(resized, ((size - nw) // 2, (size - nh) // 2))
    return canvas


def _premultiply(im):
    if np is None:
        return im
    arr = np.asarray(im).astype(np.float32)
    arr[..., :3] *= arr[..., 3:4] / 255.0
    Image, _ = _pil()
    return Image.fromarray(arr.round().clip(0, 255).astype(np.uint8), "RGBA")


def _unpremultiply(im):
    if np is None:
        return im
    arr = np.asarray(im).astype(np.float32)
    a = arr[..., 3:4]
    arr[..., :3] = np.where(a > 0, arr[..., :3] * (255.0 / np.maximum(a, 1.0)), 0)
    Image, _ = _pil()
    return Image.fromarray(arr.round().clip(0, 255).astype(np.uint8), "RGBA")


def _thicken(im):
    Image, ImageFilter = _pil()
    alpha = im.getchannel("A").filter(ImageFilter.MaxFilter(3))
    out = im.copy()
    out.putalpha(alpha)
    return out


def levels_res(src, size, bold):
    """Mip chain for ``size`` (512 -> 10, 1024 -> 11), resized in premultiplied space."""
    Image, _ = _pil()
    mode = _bold_mode(bold)
    start = {"full": 3, "light": 6, "off": 10 ** 9}[mode]
    top = _fit(Image.open(src), int(size))
    n = int(math.log2(int(size))) + 1
    out = []
    for i in range(n):
        side = max(1, int(size) >> i)
        mip = top if i == 0 else _unpremultiply(_premultiply(top).resize((side, side), Image.Resampling.LANCZOS))
        if i >= start:
            mip = _thicken(mip)
        out.append(mip)
    return out


def levels(src):
    """512 mips with full far-kill bolding. Same chain make() writes by default."""
    return levels_res(src, 512, "full")


def pad4(arr):
    """Pad a numpy HxWx4 array up to a multiple of 4 on each side."""
    if np is None:
        raise RuntimeError("numpy is required to encode a sign texture")
    h, w = arr.shape[:2]
    nh, nw = (h + 3) // 4 * 4, (w + 3) // 4 * 4
    if (nh, nw) == (h, w):
        return arr
    out = np.zeros((nh, nw) + arr.shape[2:], arr.dtype)
    out[:h, :w] = arr
    return out


def _dds(chunks, size, mips):
    flags = 0x1 | 0x2 | 0x4 | 0x1000 | 0x20000 | 0x80000
    hdr = struct.pack("<4sIIIIIII", b"DDS ", 124, flags, size, size, len(chunks[0]), 0, mips) + b"\0" * 44
    hdr += struct.pack("<II4sIIIII", 32, 0x4, b"DX10", 0, 0, 0, 0, 0)
    hdr += struct.pack("<IIIII", 0x1000 | 0x400000 | 0x8, 0, 0, 0, 0)
    return hdr + struct.pack("<IIIII", 98, 3, 0, 1, 0) + b"".join(chunks)


def make(png, dds, preview_dir=None, size=512, bold=None):
    """Write a BC7 DDS. ``bold=None`` is full (the 512 default)."""
    if etcpak is None or np is None:
        raise RuntimeError("signtex.make needs etcpak and numpy")
    size = int(size)
    lv = levels_res(png, size, bold)
    chunks = []
    for mip in lv:
        x = pad4(np.asarray(mip.convert("RGBA")).copy())
        h, w = x.shape[:2]
        chunks.append(etcpak.compress_bc7(x.tobytes(), w, h, P7))
    os.makedirs(os.path.dirname(os.path.abspath(dds)) or ".", exist_ok=True)
    with open(dds, "wb") as f:
        f.write(_dds(chunks, size, len(lv)))
    if preview_dir:
        os.makedirs(preview_dir, exist_ok=True)
        lv[0].save(os.path.join(preview_dir, "sign_preview.png"))
    return len(lv)


def make_plain(png, dds, size=256):
    """BC7 DDS without far-kill bolding. Returns the mip count."""
    return make(png, dds, preview_dir=None, size=int(size), bold="off")


def _black_key(im):
    if np is None:
        return im
    arr = np.asarray(im.convert("RGBA")).copy()
    dark = (arr[..., :3].astype(np.int16) < 18).all(axis=-1)
    arr[..., 3] = np.where(dark, 0, arr[..., 3])
    Image, _ = _pil()
    return Image.fromarray(arr, "RGBA")


def remove_bg(inp, outp, method="rembg", *args, **kwargs):
    """Drop a background. rembg when that package is installed; black keys near-black pixels; both does both."""
    Image, _ = _pil()
    im = Image.open(inp).convert("RGBA")
    method = (method or "rembg").lower()
    if method in ("rembg", "both"):
        try:
            from rembg import remove
            im = Image.open(io.BytesIO(remove(open(inp, "rb").read()))).convert("RGBA")
        except Exception:
            if method == "rembg":
                im = _black_key(im)
    if method in ("black", "both"):
        im = _black_key(im)
    os.makedirs(os.path.dirname(os.path.abspath(outp)) or ".", exist_ok=True)
    im.save(outp)
    return outp
