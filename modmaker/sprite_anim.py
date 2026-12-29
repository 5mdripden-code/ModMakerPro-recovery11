"""Sprite animation: 2-6 PNG frames switched by alpha keys, and motion presets that are configs, not code.

Spec: D:\\mm17\\claude\\next-1.7.6\\ctx\\sprite\\SPEC.md (sections 2-4). Why frames are separate rules: GTA only cuts
a flipbook sheet for texture NAMES it ships (ptxclipregions.dat), so a custom-named sheet draws whole and never
animates. The spider pack (29.rpf "Running Spiders", filmed on Jay's rig Dec 13 2026) shows the working technique:
one particle rule per frame, every frame fired from the same point emitter, and only one frame visible at a time
because each frame's alpha is 1 only inside its own time windows ("technique A").

This module is the single source of truth for the numbers:
  * ``PRESETS``            the motion presets. A new animation (kill FX, assemble, hits, flipbook ...) is a new
                           entry here, not new code.
  * ``resolve(ui)``        the design's sprite keys -> a checked config (defaults from the preset).
  * ``frame_alpha_keys``   the per-frame alpha windows (the spider keys, reproduced exactly: tests/test_176_sprite_anim).
  * ``brake_keys``         the ptxu_Dampening step ("crawl, then stop dead").
  * ``copy_layout``        spawn points and aim vectors of the copies (point emitters, so frames stay in sync).
  * ``build_spec(cfg)``    everything the XML writer and the preview need, as plain data (JSON-able).
The XML writer is ``sprite_anim_xml.apply``; the in-app preview (web/ui-kit/sprite-fx/sprite-anim.js) ports these
functions and is parity-tested against goldens written from this file.

Nothing here runs unless a design sets ``sprite-on`` and the ``spriteFx`` flag is on (fx_plugins). Not filmed in our
own packs yet: see the report's "Needs rig/in-game check".
"""
from __future__ import annotations

import copy
import math
from typing import Any, Dict, List, Optional, Sequence, Tuple

Key = Tuple[float, float]               # (life fraction, value)

MAX_FRAMES = 6                          # event guard: frames x copies <= 6 (event_budget CAP), spec 2.5
MIN_FRAMES = 1                          # 1 frame = a plain moving sprite (debris / marker); the UI asks for 2-6
MAX_EVENTS = 6
EPS = 0.0004                            # the spider pack's hard-cut width, in life fraction
BRAKE_RAMP = 0.01                       # the spider pack's damping ramp, in life fraction
ROUND = 6                               # the spider file's precision
MIN_FRAME_S = 0.05                      # 3 game frames at 60 fps (spec 2.5)

LAYOUTS = ("line", "ring", "point")
AIMS = ("parallel", "inward", "outward", "none")
PLAYBACK = ("hold", "loop")
SPACES = ("effect", "world")

# Slider ranges the UI and the export share: key -> (min, max, step). Defaults come from the preset.
RANGES: Dict[str, Tuple[float, float, float]] = {
    "frames": (1, 6, 1),
    "copies": (1, 6, 1),
    "distance": (0.0, 4.0, 0.05),       # m, spawn distance from the centre
    "spread": (0.0, 2.0, 0.025),        # m, left/right (line) or ring radius added to distance (ring)
    "height": (-2.0, 4.0, 0.05),        # m, spawn height (world: z; effect: the height axis of the layout)
    "speed": (0.0, 6.0, 0.1),           # speedScalar (m/s in the preview; unit [RIG?])
    "life": (0.5, 4.0, 0.1),            # s, particle life
    "brake": (0.1, 0.95, 0.005),        # life fraction where the damping step starts
    "brake_strength": (0.0, 30.0, 0.5), # damping after the brake: 30 = dead stop, 6-10 = slide, 0 = never stops
    "fps": (2.0, 20.0, 0.5),            # frame rate
    "walk": (0.1, 1.0, 0.005),          # life fraction where the walk stops (hold), 1 = to the end
    "size": (0.1, 2.0, 0.05),           # m, sprite width
    "fade": (0.0, 1.0, 0.05),           # s, fade out at the end of life (0 = none)
}

# The presets. Values that are not in a preset come from BASE. "Crawl toward you" is the spider pack's layout,
# number for number (SPEC 2.2 / 3.2): 3 frames x 2 copies, 1.5 m behind, +-0.675 m, aim (0,0,1) relative to the
# spawn point, speed 2.5, life 2.2 s, 10 fps, the walk stops at 0.5 of life (frame 3 held), brake 30 at 0.545455.
BASE: Dict[str, Any] = {
    "frames": 3, "copies": 2, "layout": "line", "aim": "parallel", "aim_vector": (0.0, 0.0, 1.0), "space": "effect",
    "distance": 1.5, "spread": 0.675, "height": 0.0, "jitter": (0.12, -0.05, 0.03),
    "speed": 2.5, "life": 2.2, "brake": 0.545455, "brake_strength": 30.0,
    "fps": 10.0, "walk": 0.5, "playback": "hold", "hold_frame": -1, "size": 0.5, "fade": 0.0,
}

PRESETS: Dict[str, Dict[str, Any]] = {
    "crawl": {
        "label": "Crawl toward you",
        "hint": "Critters crawl in from behind, walk on their frames, then stop dead.",
        "values": {},
    },
    "scatter": {
        "label": "Scatter away",
        "hint": "Crawl toward you in reverse: they burst out from the body and run off.",
        "values": {"layout": "ring", "aim": "outward", "space": "world", "copies": 2, "frames": 3,
                   "distance": 0.2, "spread": 0.0, "height": 0.5, "jitter": (0.0, 0.0, 0.0),
                   "speed": 2.0, "brake": 0.6, "brake_strength": 8.0},
    },
    "assemble": {
        "label": "Assemble",
        "hint": "Pieces fly in from a ring and meet on the body, then hold.",
        "values": {"layout": "ring", "aim": "inward", "space": "world", "copies": 3, "frames": 2,
                   "distance": 1.6, "spread": 0.0, "height": 0.9, "jitter": (0.0, 0.0, 0.0),
                   "speed": 2.0, "life": 2.0, "brake": "arrive", "brake_strength": 30.0, "fps": 8.0, "walk": 0.4},
    },
    "flipbook": {
        "label": "Animate in place",
        "hint": "Your frames play on the body, looping. No movement.",
        "values": {"layout": "point", "aim": "none", "space": "world", "copies": 1, "frames": 4,
                   "distance": 0.0, "spread": 0.0, "height": 1.0, "jitter": (0.0, 0.0, 0.0),
                   "speed": 0.0, "life": 2.4, "brake_strength": 0.0, "fps": 8.0, "walk": 1.0, "playback": "loop",
                   "size": 0.8, "fade": 0.3},
    },
    "halo": {
        "label": "Dizzy halo",
        "hint": "Frames loop above the head, like stars circling after a knockout.",
        "values": {"layout": "point", "aim": "none", "space": "world", "copies": 1, "frames": 6,
                   "distance": 0.0, "spread": 0.0, "height": 2.0, "jitter": (0.0, 0.0, 0.0),
                   "speed": 0.0, "life": 3.0, "brake_strength": 0.0, "fps": 12.0, "walk": 1.0, "playback": "loop",
                   "size": 0.7, "fade": 0.4},
    },
    "hit": {
        "label": "Hit pop",
        "hint": "A short burst on the body that plays once and fades.",
        "values": {"layout": "point", "aim": "none", "space": "world", "copies": 1, "frames": 4,
                   "distance": 0.0, "spread": 0.0, "height": 0.9, "jitter": (0.0, 0.0, 0.0),
                   "speed": 0.0, "life": 0.8, "brake_strength": 0.0, "fps": 12.0, "walk": 1.0, "playback": "hold",
                   "size": 0.9, "fade": 0.25},
    },
}
DEFAULT_PRESET = "crawl"


class SpriteError(ValueError):
    """A design the writer refuses. The message is a plain sentence for the user (copyable)."""


# --------------------------------------------------------------------------- helpers
def _r(x: float) -> float:
    v = round(float(x), ROUND)
    return 0.0 if v == 0 else v


def _num(raw: Any, default: float) -> float:
    try:
        v = float(raw)
    except (TypeError, ValueError):
        return float(default)
    return v if math.isfinite(v) else float(default)


def _clamp(key: str, value: float) -> float:
    lo, hi, _step = RANGES[key]
    return min(hi, max(lo, value))


def preset_ids() -> List[str]:
    return list(PRESETS)


def preset_config(preset_id: str) -> Dict[str, Any]:
    """BASE + the preset's values (a copy). Unknown id -> the default preset."""
    pid = preset_id if preset_id in PRESETS else DEFAULT_PRESET
    cfg = copy.deepcopy(BASE)
    cfg.update(copy.deepcopy(PRESETS[pid]["values"]))
    cfg["preset"] = pid
    return cfg


def frame_period(cfg: Dict[str, Any]) -> float:
    """One frame's length in life fraction: 1 / (fps x life). Spider: 1 / (10 x 2.2) = 0.045455."""
    return 1.0 / (float(cfg["fps"]) * float(cfg["life"]))


def arrive_brake(cfg: Dict[str, Any]) -> float:
    """Brake point for "arrive": the life fraction at which a copy covers its distance at the preview's speed unit."""
    speed = float(cfg["speed"])
    if speed <= 0:
        return 0.5
    reach = float(cfg["distance"]) + float(cfg.get("spread") or 0.0)
    return _clamp("brake", reach / (speed * float(cfg["life"])))


# --------------------------------------------------------------------------- frame switching (spec 2.3)
def frame_windows(n_frames: int, fd: float, walk: float, playback: str = "hold",
                  hold_frame: int = -1) -> List[List[Tuple[float, float]]]:
    """Per frame, the life-fraction intervals in which it is the visible frame.

    Slot k covers [k fd, (k+1) fd] and shows frame k mod N. ``hold``: the walk runs for round(walk / fd) slots, then
    ``hold_frame`` (default the last frame) stays visible to the end of life. ``loop``: slots run to the end of life
    (the last one is cut at 1). Adjacent intervals of the same frame are merged (no 1 ms blink).
    """
    n = int(n_frames)
    if n < 1:
        raise SpriteError("Add at least one frame.")
    out: List[List[Tuple[float, float]]] = [[] for _ in range(n)]
    if n == 1:
        out[0].append((0.0, 1.0))
        return out
    if playback == "loop":
        slots = int(math.ceil(1.0 / fd - 1e-9))
        end_walk = 1.0
    else:
        slots = max(1, int(round(float(walk) / fd)))
        end_walk = min(1.0, slots * fd)
        if end_walk >= 1.0 - 1e-9:
            slots = int(math.ceil(1.0 / fd - 1e-9))
            end_walk = 1.0
    for k in range(slots):
        a, b = k * fd, min(end_walk, (k + 1) * fd)
        if a >= end_walk - 1e-12:
            break
        out[k % n].append((a, b))
    if end_walk < 1.0:
        hold = (n - 1) if hold_frame is None or int(hold_frame) < 0 else min(n - 1, int(hold_frame))
        out[hold].append((end_walk, 1.0))
    merged: List[List[Tuple[float, float]]] = []
    for spans in out:
        spans.sort()
        joined: List[Tuple[float, float]] = []
        for a, b in spans:
            if joined and abs(joined[-1][1] - a) < 1e-9:
                joined[-1] = (joined[-1][0], b)
            else:
                joined.append((a, b))
        merged.append(joined)
    return merged


def alpha_keys_from_windows(spans: Sequence[Tuple[float, float]], eps: float = EPS) -> List[Key]:
    """Hard-cut alpha keys for one frame: 0 -> 1 over ``eps`` at a window start, 1 -> 0 over ``eps`` at its end."""
    keys: List[Key] = []
    if not spans or spans[0][0] > 1e-12:
        keys.append((0.0, 0.0))
    for a, b in spans:
        if a <= 1e-12:
            keys.append((0.0, 1.0))
        else:
            keys.append((a, 0.0))
            keys.append((a + eps, 1.0))
        if b >= 1.0 - 1e-12:
            keys.append((1.0, 1.0))
        else:
            keys.append((b - eps, 1.0))
            keys.append((b, 0.0))
    if keys[-1][0] < 1.0 - 1e-12:
        keys.append((1.0, 0.0))
    return [(_r(t), _r(v)) for t, v in keys]


def apply_fade(keys: Sequence[Key], start: float) -> List[Key]:
    """Multiply alpha by a linear fade from ``start`` (life fraction) to 0 at 1."""
    if start >= 1.0 - 1e-9:
        return list(keys)
    start = max(0.0, start)
    before = [(t, v) for t, v in keys if t < start - 1e-9]
    at = sample(keys, start)
    out = before + [(_r(start), _r(at))]
    for t, v in keys:
        if t > start + 1e-9:
            m = (1.0 - t) / (1.0 - start)
            out.append((_r(t), _r(v * m)))
    if out[-1][0] < 1.0 - 1e-9:
        out.append((1.0, 0.0))
    return out


def sample(keys: Sequence[Key], t: float) -> float:
    """Linear interpolation of a key list at life fraction t (the game's KeyframeMode 0)."""
    if not keys:
        return 0.0
    if t <= keys[0][0]:
        return float(keys[0][1])
    for (t0, v0), (t1, v1) in zip(keys, keys[1:]):
        if t0 <= t <= t1:
            if t1 - t0 <= 1e-12:
                return float(v1)
            return float(v0 + (v1 - v0) * (t - t0) / (t1 - t0))
    return float(keys[-1][1])


def frame_alpha_keys(cfg: Dict[str, Any]) -> List[List[Key]]:
    """The alpha key list of every frame rule for this config."""
    n = int(cfg["frames"])
    fd = frame_period(cfg)
    spans = frame_windows(n, fd, float(cfg["walk"]), str(cfg["playback"]), int(cfg.get("hold_frame", -1)))
    keys = [alpha_keys_from_windows(s) for s in spans]
    fade_s = float(cfg.get("fade") or 0.0)
    if fade_s > 0:
        start = 1.0 - min(1.0, fade_s / float(cfg["life"]))
        keys = [apply_fade(k, start) for k in keys]
    return keys


def brake_keys(cfg: Dict[str, Any]) -> List[Key]:
    """ptxu_Dampening xyz (one value, used for x, y and z): 0 until the brake point, then a 0.01 ramp to the strength."""
    strength = float(cfg["brake_strength"])
    if strength <= 0 or float(cfg["speed"]) <= 0:
        return [(0.0, 0.0), (1.0, 0.0)]
    b = float(cfg["brake"])
    return [(0.0, 0.0), (_r(b), 0.0), (_r(min(1.0, b + BRAKE_RAMP)), _r(strength)), (1.0, _r(strength))]


# --------------------------------------------------------------------------- copies (spec 3.2)
def _unit(v: Sequence[float]) -> Tuple[float, float, float]:
    n = math.sqrt(sum(c * c for c in v))
    if n <= 1e-9:
        return (0.0, 0.0, 0.0)
    return tuple(_r(c / n) for c in v)  # type: ignore[return-value]


def copy_layout(cfg: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Spawn point and aim vector per copy.

    line  (effect space, the spider layout): copies sit ``distance`` behind on -Y, alternating -spread / +spread on X,
          the third at the centre; Z gets the spider's small height jitter.
    ring  copies on a circle of radius distance + spread around the centre at ``height`` (world: horizontal circle).
    point all copies on the centre at ``height``.
    aim   parallel = ``aim_vector`` for every copy (the spider's (0, 0, 1)); inward = towards the centre axis;
          outward = away from it; none = speed 0.
    """
    n = int(cfg["copies"])
    layout, aim = str(cfg["layout"]), str(cfg["aim"])
    dist, spread, height = float(cfg["distance"]), float(cfg["spread"]), float(cfg["height"])
    jitter = list(cfg.get("jitter") or (0.0, 0.0, 0.0)) + [0.0, 0.0, 0.0]
    world = str(cfg["space"]) == "world"
    out = []
    for c in range(n):
        if layout == "line":
            x = 0.0 if c == 2 else (-spread if c % 2 == 0 else spread) * (1 + (c // 3) * 0.6)
            spawn = (x, -dist, height + jitter[c % 3])
        elif layout == "ring":
            r = dist + spread
            ang = (2 * math.pi * c / max(1, n)) + (math.pi / 2 if n == 2 else 0.0)
            if world:
                spawn = (r * math.cos(ang), r * math.sin(ang), height)
            else:                        # effect space: the ring stands in the X/Y plane around the hit
                spawn = (r * math.cos(ang), r * math.sin(ang) + height, 0.0)
        else:
            spawn = (0.0, 0.0, height) if world else (0.0, height, 0.0)
        spawn = tuple(_r(v) for v in spawn)
        if aim == "none" or float(cfg["speed"]) <= 0:
            target = (0.0, 0.0, 0.0)
        elif aim == "parallel":
            target = _unit(cfg.get("aim_vector") or (0.0, 0.0, 1.0))
        else:
            # Radial in the layout's own plane (height removed), so pieces meet at / leave from the centre axis.
            if world:
                radial = (spawn[0], spawn[1], 0.0)
            else:
                radial = (spawn[0], spawn[1] - height, spawn[2]) if layout == "ring" else spawn
            if math.sqrt(sum(v * v for v in radial)) <= 1e-9:
                radial = (1.0 if c % 2 == 0 else -1.0, 0.0, 0.0) if c < 2 else (0.0, 1.0 if c % 2 == 0 else -1.0, 0.0)
            target = _unit(radial) if aim == "outward" else _unit(tuple(-v for v in radial))
        out.append({"copy": c, "spawn": spawn, "target": target})
    return out


# --------------------------------------------------------------------------- config from the design
UI_KEYS = {
    # design key -> config key (numbers are clamped to RANGES)
    "sprite-frames": "frames", "sprite-copies": "copies", "sprite-distance": "distance", "sprite-spread": "spread",
    "sprite-height": "height", "sprite-speed": "speed", "sprite-life": "life", "sprite-brake": "brake",
    "sprite-brake-strength": "brake_strength", "sprite-fps": "fps", "sprite-walk": "walk", "sprite-size": "size",
    "sprite-fade": "fade",
}
CHOICE_KEYS = {"sprite-playback": ("playback", PLAYBACK), "sprite-aim": ("aim", AIMS)}


def resolve(ui: Optional[Dict[str, Any]], frame_count: Optional[int] = None) -> Dict[str, Any]:
    """The checked config for a design. Raises SpriteError with a user sentence when it cannot be built."""
    ui = ui or {}
    cfg = preset_config(str(ui.get("sprite-preset") or DEFAULT_PRESET))
    for key, field in UI_KEYS.items():
        if ui.get(key) is None or str(ui.get(key)).strip() == "":
            continue
        cfg[field] = _clamp(field, _num(ui.get(key), cfg[field] if not isinstance(cfg[field], str) else 0.5))
    for key, (field, allowed) in CHOICE_KEYS.items():
        raw = str(ui.get(key) or "").strip().lower()
        if raw in allowed:
            cfg[field] = raw
    if frame_count is not None:
        cfg["frames"] = int(frame_count)
    cfg["frames"] = int(round(float(cfg["frames"])))
    cfg["copies"] = int(round(float(cfg["copies"])))
    if cfg.get("brake") == "arrive":
        cfg["brake"] = arrive_brake(cfg)
    check(cfg)
    return cfg


def check(cfg: Dict[str, Any]) -> None:
    n, c = int(cfg["frames"]), int(cfg["copies"])
    if n > MAX_FRAMES:
        raise SpriteError(f"{n} frames is too many. One effect can switch at most {MAX_FRAMES} frames; remove "
                          f"{n - MAX_FRAMES}.")
    if n < MIN_FRAMES:
        raise SpriteError("Add at least one frame.")
    if c < 1:
        raise SpriteError("Use at least one copy.")
    if n * c > MAX_EVENTS:
        most = max(1, MAX_EVENTS // n)
        raise SpriteError(f"{n} frames x {c} copies needs {n * c} layers; the limit is {MAX_EVENTS}. "
                          f"With {n} frames use at most {most} {'copy' if most == 1 else 'copies'}.")
    if str(cfg["layout"]) not in LAYOUTS or str(cfg["aim"]) not in AIMS or str(cfg["playback"]) not in PLAYBACK \
            or str(cfg["space"]) not in SPACES:
        raise SpriteError("This animation preset is not valid.")
    if n > 1 and 1.0 / float(cfg["fps"]) < MIN_FRAME_S - 1e-9:
        raise SpriteError(f"{cfg['fps']:g} fps is too fast for the game; use {1 / MIN_FRAME_S:g} fps or less.")


# --------------------------------------------------------------------------- the spec (writer + preview input)
RULE_PREFIX = "sp_anim"


def rule_name(copy_index: int, frame: int) -> str:
    """Particle rule per frame (shared by all copies)."""
    return f"{RULE_PREFIX}_f{frame + 1}"


def emitter_name(copy_index: int, frame: Optional[int] = None) -> str:
    """The copy's geometry name; with ``frame``, the event's own emitter rule.

    The spiders fire every frame rule from one shared emitter. ModMaker's checks (event_budget, export_check,
    pack_validator) name a layer by its emitter, so each event gets its own emitter with the copy's identical,
    deterministic numbers (point domains, min == max everywhere): the frames still spawn at one point and travel
    together.
    """
    base = f"{RULE_PREFIX}_c{copy_index + 1}"
    return base if frame is None else f"{base}_f{frame + 1}"


def texture_name(frame: int) -> str:
    return f"ptfx_{RULE_PREFIX}_f{frame + 1}"


def build_spec(cfg: Dict[str, Any], aspects: Optional[Sequence[float]] = None) -> Dict[str, Any]:
    """Everything the writer and the preview need. ``aspects`` = height / width per frame (PNG), default 1.

    Frames of a different aspect are letterboxed to the tallest (SPEC 4): one size for every frame of a copy, so the
    switch never jumps.
    """
    check(cfg)
    n = int(cfg["frames"])
    asp = [float(a) for a in (aspects or [])][:n]
    asp += [1.0] * (n - len(asp))
    aspect = max(asp) if asp else 1.0
    width = float(cfg["size"])
    alphas = frame_alpha_keys(cfg)
    brake = brake_keys(cfg)
    copies = copy_layout(cfg)
    emitters = [{
        "name": emitter_name(c["copy"]), "spawn": list(c["spawn"]), "target": list(c["target"]),
        "world": 1 if cfg["space"] == "world" else 0, "pointRel": 1,
        "speed": _r(cfg["speed"]) if c["target"] != (0.0, 0.0, 0.0) else 0.0,
        "life": _r(cfg["life"]), "spawnRate": 1.0, "sizeScalar": 100.0,
    } for c in copies]
    frames = [{
        "name": rule_name(0, j), "texture": texture_name(j), "alpha": [list(k) for k in alphas[j]],
        "brake": [list(k) for k in brake], "whd": [_r(width), _r(width * aspect), 0.0], "aspect": _r(asp[j]),
    } for j in range(n)]
    events = [{"emitter": emitter_name(c, j), "particle": f["name"], "copy": c, "frame": j}
              for c in range(len(emitters)) for j, f in enumerate(frames)]
    return {
        "version": 1, "preset": cfg.get("preset", DEFAULT_PRESET), "frames": frames, "emitters": emitters,
        "events": events, "frame_period": _r(frame_period(cfg)), "life": _r(cfg["life"]),
        "config": {k: (list(v) if isinstance(v, tuple) else v) for k, v in cfg.items()},
    }


def visible_frame(spec: Dict[str, Any], t: float) -> int:
    """Index of the frame with the highest alpha at life fraction t (-1 when none is above 0.5)."""
    best, best_a = -1, 0.5
    for j, f in enumerate(spec["frames"]):
        a = sample([tuple(k) for k in f["alpha"]], t)
        if a > best_a:
            best, best_a = j, a
    return best


def position(spec: Dict[str, Any], copy_index: int, seconds: float, dt: float = 1.0 / 240.0) -> Tuple[float, float, float]:
    """Preview model of a copy's position (effect/world local metres) at ``seconds``.

    v0 = target x speed (target is unit length); after the brake v' = -D v (D from the brake keys). The real unit of
    speedScalar and the damping law are [RIG?] (SPEC 9.2): this is the preview's model, fitted later to Clip A.
    """
    e = spec["emitters"][copy_index]
    life = float(spec["life"])
    brake = [tuple(k) for k in spec["frames"][0]["brake"]]
    p = list(e["spawn"])
    v = [c * float(e["speed"]) for c in e["target"]]
    t = 0.0
    end = min(float(seconds), life)
    while t < end - 1e-12:
        h = min(dt, end - t)
        d = sample(brake, t / life)
        k = math.exp(-d * h)
        for i in range(3):
            p[i] += v[i] * h
            v[i] *= k
        t += h
    return (p[0], p[1], p[2])


# --------------------------------------------------------------------------- page data (web/ui-kit/sprite-fx/sprite-anim-data.js)
PAGE_DATA_JS = ("web", "ui-kit", "sprite-fx", "sprite-anim-data.js")


def page_data() -> Dict[str, Any]:
    """The numbers the page's port (sprite-anim.js) needs; the algorithm is ported, the data is generated from here."""
    def plain(v: Any) -> Any:
        return list(v) if isinstance(v, tuple) else v
    return {
        "BASE": {k: plain(v) for k, v in BASE.items()},
        "PRESETS": {pid: {"label": row["label"], "hint": row["hint"],
                          "values": {k: plain(v) for k, v in row["values"].items()}} for pid, row in PRESETS.items()},
        "DEFAULT_PRESET": DEFAULT_PRESET, "RANGES": {k: list(v) for k, v in RANGES.items()},
        "UI_KEYS": dict(UI_KEYS), "CHOICE_KEYS": {k: [f, list(a)] for k, (f, a) in CHOICE_KEYS.items()},
        "LAYOUTS": list(LAYOUTS), "AIMS": list(AIMS), "PLAYBACK": list(PLAYBACK), "SPACES": list(SPACES),
        "MAX_FRAMES": MAX_FRAMES, "MIN_FRAMES": MIN_FRAMES, "MAX_EVENTS": MAX_EVENTS, "EPS": EPS,
        "BRAKE_RAMP": BRAKE_RAMP, "ROUND": ROUND, "MIN_FRAME_S": MIN_FRAME_S, "RULE_PREFIX": RULE_PREFIX,
    }


def page_data_js() -> str:
    import json
    return ("/* Generated by `python -m modmaker.sprite_anim` from modmaker/sprite_anim.py.\n"
            "   Do not edit by hand (tests/test_176_sprite_sim.py checks it). */\n"
            "window.MMSpriteAnimData = " + json.dumps(page_data(), sort_keys=True) + ";\n")


if __name__ == "__main__":
    import os
    here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    path = os.path.join(here, *PAGE_DATA_JS)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(page_data_js())
    print(path)
