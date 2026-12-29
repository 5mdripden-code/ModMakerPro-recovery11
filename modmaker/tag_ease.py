"""Name-tag size curves. Pure numbers. host_motion writes the keys after killfx.

The template size jumps 0.575 -> 1.15 -> 1.035 in the first tenth of the tag's
life. That pop is the jitter. killfx.py is checksum-locked, so the replacement
lives here. A preset that is supposed to overshoot or pulse is sampled from a
curve whose slope is 0 at every join, so linear keyframe steps cannot spike.
"""
from __future__ import annotations

import math

RISE_SETTLE = 0.20
SETTLED = 1.242
HOLD = 1.08


def clamp01(t: float) -> float:
    t = float(t)
    if t <= 0.0:
        return 0.0
    if t >= 1.0:
        return 1.0
    return t


def smoothstep(t: float) -> float:
    t = clamp01(t)
    return t * t * (3.0 - 2.0 * t)


def even_times(n: int):
    n = max(2, int(n))
    return [round(i / (n - 1), 6) for i in range(n)]


def deploy(t: float) -> float:
    t = clamp01(t)
    if t >= 0.18:
        return 1.0
    return 0.55 + 0.45 * smoothstep(t / 0.18)


def grow_factor(t: float, start: float, end: float) -> float:
    birth = 0.55 * float(start)
    end = float(end)
    return birth + (end - birth) * smoothstep(t)


def beat_factor(t: float, count: float, size_pct: float) -> float:
    n = max(1, int(round(float(count))))
    amp = float(size_pct) / 100.0
    t = clamp01(t)
    if t <= 0.12 or t >= 0.9:
        return 1.0
    u = (t - 0.12) / 0.78
    return 1.0 + amp * 0.5 * (1.0 - math.cos(u * n * 2.0 * math.pi))


def jelly_amp(t: float, squash: float, wobbles: float) -> float:
    n = max(1, int(round(float(wobbles))))
    s = float(squash) / 100.0
    t = clamp01(t)
    if t <= 0.1 or t >= 0.78:
        return 0.0
    u = (t - 0.1) / 0.68
    return s * math.sin(math.pi * u) * math.sin(u * n * 2.0 * math.pi)


def rise_span(t: float, start: float, end: float) -> float:
    t = float(t)
    u = 1.0 if t >= RISE_SETTLE else max(0.0, t) / RISE_SETTLE
    return float(start) + (float(end) - float(start)) * smoothstep(u)


def _piece(t: float, knots) -> float:
    t = clamp01(t)
    for t0, v0, t1, v1 in knots:
        if t <= t1:
            span = t1 - t0
            u = 0.0 if span <= 1e-9 else (t - t0) / span
            return v0 + (v1 - v0) * smoothstep(u)
    return knots[-1][3]


def zoom_m(t: float) -> float:
    return _piece(t, ((0.0, 0.20, 0.16, 1.45), (0.16, 1.45, 0.40, 1.08), (0.40, 1.08, 1.0, SETTLED)))


def punch_m(t: float) -> float:
    return _piece(t, ((0.0, 0.70, 0.14, 1.70), (0.14, 1.70, 0.36, 1.08), (0.36, 1.08, 1.0, SETTLED)))


def pulse_m(t: float) -> float:
    return SETTLED * (1.0 + 0.08 * math.sin(clamp01(t) * 4.0 * math.pi))


def shrink_m(t: float) -> float:
    t = clamp01(t)
    if t <= 0.55:
        return HOLD
    return HOLD * (1.0 - smoothstep((t - 0.55) / 0.45))


def spin_in_m(t: float) -> float:
    t = clamp01(t)
    u = 1.0 if t >= 0.35 else t / 0.35
    return 0.40 + (SETTLED - 0.40) * smoothstep(u)


def expand_m(t: float) -> float:
    return 0.31 + (2.28 - 0.31) * smoothstep(t)


SIZE_CURVES = {
    "zoom-pop": (zoom_m, SETTLED),
    "punch": (punch_m, SETTLED),
    "pulse": (pulse_m, SETTLED),
    "shrink-out": (shrink_m, HOLD),
    "spin-in": (spin_in_m, SETTLED),
    "expand": (expand_m, 2.28),
}
KNOTS = {
    "zoom-pop": (0.16, 0.40),
    "punch": (0.14, 0.36),
    "shrink-out": (0.55,),
    "spin-in": (0.35,),
}


def key_times(knots, budget: int = 12):
    out = []
    for t in (0.0, 1.0, *[float(x) for x in knots]):
        t = round(min(1.0, max(0.0, t)), 6)
        if not out or t > out[-1] + 1e-9:
            out.append(t)
    out.sort()
    clean = []
    for t in out:
        if not clean or t > clean[-1] + 1e-9:
            clean.append(t)
    while len(clean) < budget:
        width, i = max((clean[j + 1] - clean[j], j) for j in range(len(clean) - 1))
        if width < 1e-4:
            break
        mid = round((clean[i] + clean[i + 1]) / 2.0, 6)
        if mid <= clean[i] or mid >= clean[i + 1]:
            break
        clean.insert(i + 1, mid)
    return clean[:budget]
