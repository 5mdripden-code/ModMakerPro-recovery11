"""Natural, independent movement (Jay, 27 Dec 2026): every piece of a layer starts at its own angle, turns its own way at its own
speed, and the 3D ones on their own axes, instead of every piece facing up and turning in step.

It is the default. Each piece's numbers come from the game's own min / max pair: every particle the game spawns picks its own value
between the two, so the variation is in the pack itself, not in a random seed of ours. The page's preview reads the same pairs.

Where it is written:
  * 3D pieces that scatter (Marbles and 3D confetti, marble_3d.tumble_of): every shape tumbles (``free``), not only the die. Each
    piece starts in any pose and turns about X, Y and Z, each axis in its own range that crosses zero at another point, so the
    axis differs from piece to piece also if the game draws one number per piece for all three axes. "Drop and settle" stays a choice.
  * The 3D shape above the head (hover_3d, ``natural=True``): every kill's shape faces its own way, leans a little and turns a
    little faster or slower. With its spin off it faces only a little to either side (HOVER_STILL): "Without spin it always
    faces the same way, so you can see it from the side." The 3D name tag stays as it was: it has to be read.
  * Flat pieces (Marbles, Confetti and the picture / GIF particles): any start angle, and the Spin turns both ways at speeds
    around the slider's. With Spin at 0 they still start at any angle and drift slowly, both ways. A rule whose pieces already turn
    each their own way (the game's confetti) keeps its own turn; one whose pieces all turn alike keeps the shape of its turn, but each
    piece takes it from any start angle, at its own speed and in its own direction (both_ways).
  * My picture (sp_picture, picture_rule.align): each picture starts at its own tilt and turns slowly its own way (PICTURE_*).

Off for an in-game A/B test only: env MODMAKER_NATURAL_MOTION = 0 / off / false gives the packs of 1.9.2 byte for byte.
"""
from __future__ import annotations

import os
from typing import List, Sequence, Tuple

ENV = "MODMAKER_NATURAL_MOTION"

HEADING = 180.0                 # degrees either way: any start angle
BOTH_WAYS = 1.3                 # a flat piece's Spin: from -1.3 to +1.3 times the slider. Half of them turn each way, most near the slider's speed
DRIFT = 40.0                    # degrees a second either way with Spin at 0: a slow drift, so no two pieces stay alike
SPIN_CAP = 845.5814             # the largest turn rate in the game's own effect data (shape_art.PROVEN_SPIN_DPS * 1.14)

# 3D tumble: the share of the speed at the min and at the max end of each axis. Each crosses 0 at its own point (0.56, 0.41, 0.31
# of the way), so one number per piece still gives every piece its own axis; with one number per axis they are simply independent.
AXES: Tuple[Tuple[float, float], ...] = ((-1.0, 0.8), (0.7, -1.0), (-0.45, 1.0))
# Its start pose: from -x to +x on each axis. One turn on X, two the other way on Y, two on Z: with one number per axis each is simply any
# angle; with one number per piece the poses still cover every side (with 180 on all three no piece would ever lie upside down). The
# game's own rules stay inside -360 to 360, so do these.
TUMBLE_START: Tuple[float, float, float] = (180.0, -360.0, 360.0)

# The shape above the head: one per kill, so every kill's shape differs from the one before.
HOVER_LEAN = 10.0               # degrees either way about X and Y at the start
HOVER_STILL = 20.0              # a shape with no spin: its heading only 20 degrees either way, so it still shows its side (the card says so)
HOVER_SPEED = 0.25              # its turn rate about the upright axis, 25 % slower to 25 % faster

# My picture (sp_picture, the 1-24 pictures of the burst): each picture starts at its own tilt and turns slowly its own way. Gentler
# than a flat piece (any angle, 40 deg/s): a photo or a GIF has to stay the right way up enough to be seen. At the longest life (2 s)
# a picture ends at most 25 + 2 x 25 = 75 degrees off upright.
PICTURE_TILT = 25.0             # degrees either way at the start
PICTURE_TURN = 25.0             # degrees a second either way


def on() -> bool:
    return os.environ.get(ENV, "").strip().lower() not in ("0", "off", "false", "no")


def flat_rates(spin: float) -> Tuple[float, float]:
    """(min, max) degrees a second for a flat piece with this Spin. Off: the 1.9.2 band, +-14 %, one way."""
    if not on():
        return spin * 0.86, spin * 1.14
    most = min(SPIN_CAP, abs(spin) * BOTH_WAYS)
    return -most, most


def both_ways(value: float) -> Tuple[float, float]:
    """A turn rate that every piece had alike, as (min, max): -1.3 and +1.3 times it (the Spin's own band), capped at SPIN_CAP. The
    sign is kept, key by key, so a piece's own pick scales the whole curve by one factor from -1.3 to +1.3: each piece its own speed and
    its own direction, and the curve keeps its shape (a spin that slows down still slows down, a swing still swings)."""
    most = min(SPIN_CAP, abs(value) * BOTH_WAYS)
    signed = most if value >= 0 else -most
    return round(-signed, 4) + 0.0, round(signed, 4) + 0.0


def drift() -> Tuple[float, float]:
    return -DRIFT, DRIFT


def picture_turn() -> Tuple[float, Tuple[float, float]]:
    """My picture: (start tilt either way, (min, max) degrees a second)."""
    return PICTURE_TILT, (-PICTURE_TURN, PICTURE_TURN)


def tumble_rows(v: float) -> Tuple[List[float], List[float]]:
    """[x, y, z] degrees a second at the min and at the max end, for a tumble of speed ``v``."""
    return [round(a * v, 6) for a, _b in AXES], [round(b * v, 6) for _a, b in AXES]


def hover_from(base: Sequence[float], lean: float = HOVER_LEAN, heading: float = HEADING) -> Tuple[List[float], List[float]]:
    """The start angles of the shape above the head, (min, max) about X, Y and Z, around the movement's own. heading: either way about
    the upright axis (any, or HOVER_STILL for one that does not spin)."""
    x, y, z = (float(a) for a in base)
    return [x - lean, y - lean, z - heading], [x + lean, y + lean, z + heading]


def hover_turn(rows: Sequence[Sequence[float]]) -> Tuple[List[List[float]], List[List[float]]]:
    """The movement's turn keys [t, x, y, z], (min, max): only the upright axis is faster or slower, so a flip or a rock keeps its shape."""
    scale = lambda k: [[t, x, y, round(z * k, 6)] for t, x, y, z in rows]
    return scale(1 - HOVER_SPEED), scale(1 + HOVER_SPEED)


def page() -> dict:
    """What the page's preview needs to draw the same ranges (preview-sim reads these, never numbers of its own)."""
    return {"on": on(), "heading": HEADING, "bothWays": BOTH_WAYS, "drift": DRIFT, "cap": SPIN_CAP, "axes": [list(a) for a in AXES], "start": list(TUMBLE_START),
            "hoverLean": HOVER_LEAN, "hoverStill": HOVER_STILL, "hoverSpeed": HOVER_SPEED, "pictureTilt": PICTURE_TILT, "pictureTurn": PICTURE_TURN}
