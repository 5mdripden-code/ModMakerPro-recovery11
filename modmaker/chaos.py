"""Variety for a firework burst. Value-only. 0 leaves the burst alone.

100% is the hand-built randomiser: spawn volume 0.45 m, target inner radius 0,
speed min 35% of max, acceleration spread ±1.2 m/s² sideways and ±0.8 on z,
drag ×0.65–1.35, life ×0.85–1.15, tumble depth 45% of the sprite. A burst whose
drag is already 0 stays at 0, so the drag term does nothing until a game test
shows drag is read.
"""
from __future__ import annotations

import math
from typing import Any, Dict, Sequence, Tuple


def factor(value: Any) -> float:
    try:
        v = float(value)
    except (TypeError, ValueError):
        v = 0.0
    if not math.isfinite(v):
        v = 0.0
    return min(1.0, max(0.0, v / 100.0))


def _mix(v: float, a: float, b: float) -> float:
    return a + (b - a) * v


def adjust(variety: Any, speed: Sequence[float], life: Sequence[float], inner: Sequence[float],
           creation: float, accel_min: Sequence[float], accel_max: Sequence[float],
           drag: float) -> Dict[str, Any]:
    """Scale the burst from its clean values (variety 0) toward the hand-built mix (100)."""
    v = factor(variety)
    s_hi = float(speed[1])
    s_lo = min(s_hi, _mix(v, float(speed[0]), 0.35 * s_hi))
    return {
        "speed": (s_lo, s_hi),
        "life": (float(life[0]) * (1.0 - 0.15 * v), float(life[1]) * (1.0 + 0.15 * v)),
        "inner": tuple(_mix(v, float(x), 0.0) for x in inner),
        "creation": _mix(v, float(creation), 0.45),
        "accelMin": (float(accel_min[0]) - 1.2 * v, float(accel_min[1]) - 1.2 * v, float(accel_min[2]) - 0.8 * v),
        "accelMax": (float(accel_max[0]) + 1.2 * v, float(accel_max[1]) + 1.2 * v, float(accel_max[2]) + 0.8 * v),
        "drag": (float(drag) * (1.0 - 0.35 * v), float(drag) * (1.0 + 0.35 * v)),
        "tumble": 0.45 * v,
    }
