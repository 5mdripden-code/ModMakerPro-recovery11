"""The control map (Jay, 2026-11-07): every Marbles / Confetti control, from its UI value (with its unit) to the exact
keys the export writes, the formula, the motion stage it moves, the reference value its default comes from, and the law
the preview sim must show on the exported RPF. One table, read by:

  * the export: ``headshot._copy_confetti`` (Amount) and ``headshot_parity.apply`` (Gravity, Hang, Marbles Speed) run
    the writers here; the other knob formulas are the Pack Builder type ops in modmaker/assets/packbuilder/
    types-v1.json, which a row names (``"ops": ("registry", type, knob)``) and the export runs as they are;
  * the preview sim: web/ui-kit/control-map-data.js (generated): the live slider patch (realfx-model ``hsPatch``) and
    the velocity model the sim picks from an exported rule's own domains (``VELOCITY``);
  * the docs: docs/build-book/CONTROL-MAP.md (generated);
  * the tests: tests/test_control_map.py (each control read back from an exported RPF, the sim on that RPF against
    the row's law and the stage timeline, every default's source resolved in the decode files).

    python3 -m modmaker.control_map      # rewrite CONTROL-MAP.md and web/ui-kit/control-map-data.js

Values are RAW engine values unless a unit says otherwise. Distances in the timeline are metres (engine units x the
played event zoom). Nothing here is an in-game result.
"""
from __future__ import annotations

import json
import math
import os
import random
from typing import Any, Dict, List, Optional, Sequence, Tuple

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
DOC_MD = ("docs", "build-book", "CONTROL-MAP.md")
PAGE_DATA_JS = ("web", "ui-kit", "control-map-data.js")

FILES = {"CEHI": "tests/data/reference-verbatim/re-parity-CEHI-20261107.json",
         "MARBLES": "tests/data/reference-verbatim/re-marbles-20261107.json",
         "P24": "tests/data/reference-verbatim/p24__ent_dst_inflate_ball_clr.xml",
         "V2": "tests/data/reference-verbatim/re-parity-v2-20261107.json"}
CW = ["refs", "C", "units", "ent_dst_inf_ball_clr_w_torn"]
CG = ["refs", "C", "units", "ent_dst_inf_ball_clr_g_torn"]
EU = ["refs", "E", "units", "ent_dst_inf_ball_torn"]
IU = ["refs", "I", "units", "ent_dst_gen_gobstop_gobstop"]
MP = ["packs", "att-01M6NMHM68"]

COPIES = {"confetti": "^sp_confetti_[wgryb]$", "marbles": "^sp_marbles(_c[23])?$"}   # + the 3-colour copies (1.7.4)
FIRST = {"confetti": "sp_confetti_w", "marbles": "sp_marbles"}

ACC = ("particle/Acceleration/ptxu_Acceleration:m_xyzMinKFP", "particle/Acceleration/ptxu_Acceleration:m_xyzMaxKFP")
DAMP = ("particle/Dampening/ptxu_Dampening:m_xyzMinKFP", "particle/Dampening/ptxu_Dampening:m_xyzMaxKFP")
WHD = ("particle/Size/ptxu_Size:m_whdMinKFP", "particle/Size/ptxu_Size:m_whdMaxKFP")
RGBA = ("particle/Colour/ptxu_Colour:m_rgbaMinKFP", "particle/Colour/ptxu_Colour:m_rgbaMaxKFP")
DOMAINS = ("creation/ptxCreationDomain:m_sizeOuterKFP", "creation/ptxCreationDomain:m_sizeInnerKFP",
           "target/ptxTargetDomain:m_sizeOuterKFP", "target/ptxTargetDomain:m_sizeInnerKFP")
SPAWN = "emitter/ptxEmitterRule:m_spawnRateOverTimeKFP"
LIFE = "emitter/ptxEmitterRule:m_particleLifeKFP"
SPEED = "emitter/ptxEmitterRule:m_speedScalarKFP"
BOUNCE = "particle/Collision/ptxu_Collision:m_bouncinessKFP"
LIFE_K = "ptxEmitterRule:m_particleLifeKFP"
CREATION, TARGET = DOMAINS[:2], DOMAINS[2:]
TPOS = "target/ptxTargetDomain:m_positionKFP"
OVERDIST = "emitter/ptxEmitterRule:m_spawnRateOverDistKFP"
NOISE = ("particle/Noise/ptxu_Noise:m_velNoiseMinKFP", "particle/Noise/ptxu_Noise:m_velNoiseMaxKFP")
POS_NOISE = ("particle/Noise/ptxu_Noise:m_posNoiseMinKFP", "particle/Noise/ptxu_Noise:m_posNoiseMaxKFP")
MTXW = "particle/MatrixWeight/ptxu_MatrixWeight:m_mtxWeightKFP"
V2E = ["refs", "E", "ent_dst_inf_ball_torn"]
V2I = ["refs", "I", "ent_dst_gen_gobstop_gobstop"]
V2B = ["refs", "B", "burst_flares"]
V2G = ["refs", "G", "burst_ring"]
# E's velocity noise min / max (1.028686 / 2.739831): Wobble v writes [0.3755 v, v]
NOISE_RATIO = 1.028686 / 2.739831
# B's acceleration z keys -2.1 / -3.5 / -15 at life 0 / .5 / .75: the drop below the first key, as a share of the last
DROOP_KEYS = ((0.5, (3.5 - 2.1) / (15.0 - 2.1)), (0.75, 1.0))
BLINK_RGB = 0.04            # G's blink key (near-black)
DEFAULT_ALPHA = [(0.0, [1.0, 1.0, 1.0, 1.0]), (1.0, [1.0, 1.0, 1.0, 0.0])]   # as headshot_parity._palette
BLANK_TEXTURE = "ptfx_sp_blank"


def _key(path: str) -> str:
    return path.rsplit("/", 1)[1]


def _src(ref: str, file: str, path: Sequence[str], value: Any, rule: str, at: str, match: str = "equal",
         note: str = "") -> Dict[str, Any]:
    """Where a default comes from: the reference, the decode file and key, its value, and the exported field that
    must carry it at the default (``rule`` / ``at``, a parity_refs table path). match: equal | inside (the slider's
    one value sits inside the reference's random range) | keys (the decode has these units)."""
    return {"ref": ref, "file": file, "path": list(path), "value": value, "rule": rule, "at": at, "match": match,
            "note": note}


# ------------------------------------------------------------------ the table
# Each row:
#   key / card / label / unit         the UI control and what one unit of it means
#   writes                            parity_refs table paths the control sets on each copied rule ("rules")
#   formula                           the mapping, in words and symbols (v = the UI value, k = the key's value)
#   law                               readback law on the exported XML (tests/test_control_map.py Readback)
#   ops                               who runs it: ("registry", type, knob) = types-v1.json, ("map", fn) = here,
#                                     ("headshot", what) / ("parity", what) = the named writer
#   stages                            the motion stages it moves (STAGES)
#   sim                               the law the preview sim shows on the exported RPF (tests SimOnExport)
#   patch                             the live slider patch the sim applies before the export swaps in (or None)
#   default / source                  the value the card starts at (its plain preset) and where it comes from
CONTROLS: List[Dict[str, Any]] = [
    # ---------------------------------------------------------------- Confetti (C: our default confetti)
    {"key": "hs-confetti-colours", "card": "confetti", "label": "Colours", "unit": "colour layers (1-5)",
     "writes": ["rules: sp_confetti_w, _g, _r, _y, _b (the first v), one hook event each"],
     "formula": "copies = the first v of C's torn units w, g, r, y, b; each is one emitter, one particle rule and one "
                "hook event (7-event cap with dots; Mist is retired, 1.7.1)",
     "law": {"kind": "layers"}, "ops": ("headshot", "_copy_confetti layers"),
     "stages": ["spawn"], "sim": {"kind": "layers"}, "patch": None,
     "default": 5,
     "source": [_src("C", "CEHI", ["refs", "C", "units"], [f"ent_dst_inf_ball_clr_{c}_torn" for c in "wgryb"],
                     "sp_confetti_b", "emitter/IsOneShot", "keys", "C plays five torn units")]},
    {"key": "hs-confetti-amount", "card": "confetti", "label": "Amount", "unit": "pieces per colour layer",
     "writes": [SPAWN + " x, y"],
     "formula": "spawn(t=0) = [v, v]: one one-shot burst of v pieces per layer",
     "law": {"kind": "set", "path": SPAWN, "comps": {1: "v", 2: "v"}}, "ops": ("map", "spawn_frames"),
     "stages": ["spawn"], "sim": {"kind": "count"},
     "patch": {"part": "emitter", "kfp": [_key(SPAWN)], "comps": [1, 2], "kind": "ratio"},
     "default": 5,
     "source": [_src("C", "CEHI", CW + ["emitter", "kfp", "ptxEmitterRule:m_spawnRateOverTimeKFP"],
                     [[0.0, 5.0, 5.0, 0.0, 0.0]], "sp_confetti_w", SPAWN)]},
    {"key": "hs-confetti-size", "card": "confetti", "label": "Size", "unit": "x C's size keys",
     "writes": [w + " x, y, every key" for w in WHD],
     "formula": "whd(t) = whd_C(t) x v (1.8 -> 1.5 min, 5.81 -> 4.31 max at v = 1); metres = whd x size scalar / 100 "
                "x event zoom",
     "law": {"kind": "mul", "paths": list(WHD), "comps": [1, 2]}, "ops": ("registry", "confetti", "size"),
     "stages": ["throw", "drift", "fade"], "sim": {"kind": "size"},
     "patch": {"part": "particle", "kfp": [_key(p) for p in WHD], "comps": [1, 2, 3], "kind": "ratio"},
     "default": 1.0,
     "source": [_src("C", "CEHI", CW + ["particle", "behaviours", "Size", "kfp", "ptxu_Size:m_whdMinKFP"],
                     [[0.0, 1.8, 1.8, 0.0, 0.0], [0.2, 1.5, 1.5, 0.0, 0.0]], "sp_confetti_w", WHD[0]),
                _src("C", "CEHI", CW + ["particle", "behaviours", "Size", "kfp", "ptxu_Size:m_whdMaxKFP"],
                     [[0.0, 5.80539, 5.80539, 0.0, 0.0], [0.191626, 4.305379, 4.305379, 0.0, 0.0]], "sp_confetti_w",
                     WHD[1])]},
    {"key": "hs-confetti-speed", "card": "confetti", "label": "Speed", "unit": "the copies' event playback (x)",
     "writes": ["event PlaybackRateScalarMin / Max of each copy (x the motion's playback factor)"],
     "formula": "event playback = v x f_motion (burst 1, reverse 0.5, inward 1); particle time runs at v x f x the "
                "emitter's playback, so life in seconds = L / (v x f x pb_emitter)",
     "law": {"kind": "mul", "paths": ["event/playback"], "comps": [0, 1]}, "ops": ("registry", "confetti", "speed"),
     "stages": ["spawn", "fade"], "sim": {"kind": "life", "power": -1},
     "patch": {"kind": "playback", "id": "^sp_confetti_"},
     "default": 2.2,
     "source": [_src("C", "CEHI", ["refs", "C", "effect", "PlaybackRateScalarMin"], "1.9", "sp_confetti_w",
                     "event/playback", "inside", "C plays 1.9-2.5 once per play; the slider holds one value (2.2)"),
                _src("C", "CEHI", ["refs", "C", "effect", "PlaybackRateScalarMax"], "2.5", "sp_confetti_w",
                     "event/playback", "inside"),
                _src("p24", "P24", ["PlaybackRateScalarMin"], "0.4", "", "", "fallback",
                     "the card's code default 0.4 (card on without its plain preset)")]},
    {"key": "hs-confetti-spread", "card": "confetti", "label": "Spread", "unit": "x C's spawn and target domains",
     "writes": [p + " x, y, z" for p in DOMAINS],
     "formula": "creation / target outer, inner = C's x v (spawn 0.2-0.3 shell, target 5 x 0.73 x 3.16 at +4 z); "
                "velocity = target point x speed: the sideways throw grows x v with the spawn, the target's +4 z "
                "position is kept, so the upward part does not",
     "law": {"kind": "mul", "paths": list(DOMAINS), "comps": [1, 2, 3]}, "ops": ("registry", "confetti", "spread"),
     "stages": ["spawn", "throw", "fly-in"], "sim": {"kind": "spread"},
     "patch": {"part": "emitter", "kfp": [_key(p) for p in DOMAINS], "comps": [1, 2, 3], "kind": "ratio"},
     "default": 1.0,
     "source": [_src("C", "CEHI", CW + ["emitter", "creation", "kfp", "ptxCreationDomain:m_sizeOuterKFP"],
                     [[0.0, 0.3, 0.0, 0.0, 0.0]], "sp_confetti_w", DOMAINS[0]),
                _src("C", "CEHI", CW + ["emitter", "target", "kfp", "ptxTargetDomain:m_sizeOuterKFP"],
                     [[0.0, 5.0, 0.733098, 3.156394, 0.0]], "sp_confetti_w", DOMAINS[2])]},
    {"key": "hs-confetti-gravity", "card": "confetti", "label": "Gravity", "unit": "engine units / s^2, downward",
     "writes": [p + " z, every key" for p in ACC],
     "formula": "acc_z(t) = acc_z,C(t) - v (C: -0.65 / -0.5; 0 = C's own; + falls faster, - floats); z drift speed "
                "-> (acc_z - v) / d",
     "law": {"kind": "add", "paths": list(ACC), "comps": [3], "k": -1.0}, "ops": ("map", "gravity"),
     "stages": ["drift"], "sim": {"kind": "gravity"},
     "patch": {"part": "particle", "kfp": [_key(p) for p in ACC], "comps": [3], "kind": "offset", "k": -1.0},
     "default": 0.0,
     "source": [_src("C", "CEHI", CW + ["particle", "behaviours", "Acceleration", "kfp",
                                        "ptxu_Acceleration:m_xyzMinKFP"], [[0.0, 0.0, 0.0, -0.65, 0.0]],
                     "sp_confetti_w", ACC[0])]},
    {"key": "hs-confetti-hang", "card": "confetti", "label": "Hang", "unit": "x C's dampening",
     "writes": [p + " x, y, z" for p in DAMP],
     "formula": "d = d_C x v (w layer 0.437-0.498 x the emitter's 145 %); the throw ends (95 %) at ln 20 / d, reach "
                "~ 1 / d: more = stops sooner and hangs",
     "law": {"kind": "mul", "paths": list(DAMP), "comps": [1, 2, 3]}, "ops": ("map", "hang"),
     "stages": ["throw", "fly-in", "drift"], "sim": {"kind": "hang"},
     "patch": {"part": "particle", "kfp": [_key(p) for p in DAMP], "comps": [1, 2, 3], "kind": "ratio"},
     "default": 1.0,
     "source": [_src("C", "CEHI", CW + ["particle", "behaviours", "Dampening", "kfp", "ptxu_Dampening:m_xyzMinKFP"],
                     [[0.0, 0.437209, 0.437209, 0.437209, 0.0]], "sp_confetti_w", DAMP[0])]},
    {"key": "hs-confetti-palette", "card": "confetti", "label": "Colour palette",
     "unit": "stock / pink-white-grey (C) / white (E) / red",
     "writes": [p + " r, g, b per layer (alpha keys kept)" for p in RGBA] + ["particle/Colour/RGBAMaxEnable"],
     "formula": "layer i rgbaMin / rgbaMax rgb = the palette's pair for layer i; alpha keys stay the rule's own",
     "law": {"kind": "palette", "paths": list(RGBA)}, "ops": ("parity", "_palette"),
     "stages": ["fade"], "sim": {"kind": "palette"}, "patch": None,
     "default": "pink-white-grey",
     "source": [_src("C", "CEHI", CG + ["particle", "behaviours", "Colour", "kfp", "ptxu_Colour:m_rgbaMinKFP"],
                     [[0.0, 0.984314, 0.254902, 0.815686, 1.0], [0.65, 0.984314, 0.254902, 0.815686, 1.0],
                      [1.0, 0.984314, 0.254902, 0.815686, 0.0]], "sp_confetti_g", RGBA[0])]},
    {"key": "hs-confetti-motion", "card": "confetti", "label": "Motion", "unit": "burst (C) / reverse (E) / inward (I)",
     "writes": ["the motion recipe: domains, life, speed, acceleration, dampening, rotation, event playback / zoom "
                "(headshot_parity.MOTIONS)"],
     "formula": "burst writes nothing (C's units); reverse / inward write E's / I's decoded fields, then the sliders "
                "apply on top (Spread x domains, Gravity, Hang)",
     "law": {"kind": "recipe"}, "ops": ("parity", "MOTIONS"),
     "stages": ["spawn", "throw", "fly-in", "cross", "fly-out", "drift"], "sim": {"kind": "stages"}, "patch": None,
     "default": "burst",
     "source": [_src("E", "CEHI", EU + ["emitter", "creation", "kfp", "ptxCreationDomain:m_sizeOuterKFP"],
                     [[0.0, 38.38349, 0.0, 0.0, 0.0]], "", "", "recipe", "reverse = E's torn unit"),
                _src("I", "CEHI", IU + ["emitter", "kfp", "ptxEmitterRule:m_speedScalarKFP"],
                     [[0.0, 2.14, 2.14, 0.0, 0.0]], "", "", "recipe", "inward = I's gumball unit")]},
    # ---------------------------------------------------------------- Marbles (M: the RE packs' stock gumball)
    {"key": "hs-marbles-count", "card": "marbles", "label": "Count", "unit": "marbles",
     "writes": [SPAWN + " x, y"],
     "formula": "spawn(t=0) = [v, v]: one one-shot burst of v marbles",
     "law": {"kind": "set", "path": SPAWN, "comps": {1: "v", 2: "v"}}, "ops": ("registry", "marbles", "count"),
     "stages": ["spawn"], "sim": {"kind": "count"},
     "patch": {"part": "emitter", "kfp": [_key(SPAWN)], "comps": [1, 2], "kind": "ratio"},
     "default": 60,
     "source": [_src("M", "MARBLES", MP + ["spawn"], [[0.0, 60.0, 60.0, 0.0, 0.0]], "sp_marbles", SPAWN)]},
    {"key": "hs-marbles-stay", "card": "marbles", "label": "Stay", "unit": "seconds of life at playback 1",
     "writes": [LIFE + " x, y"],
     "formula": "life = [2 v / 3, v] (M: 2 / 3 at v = 3); seconds on screen = life / particle playback",
     "law": {"kind": "set", "path": LIFE, "comps": {1: "v * 2 / 3", 2: "v"}},
     "ops": ("registry", "marbles", "stay_time"),
     "stages": ["fade"], "sim": {"kind": "life", "power": 1}, "patch": None,
     "default": 3.0,
     "source": [_src("M", "MARBLES", MP + ["life"], [[0.0, 2.0, 3.0, 0.01, 0.01]], "sp_marbles", LIFE)]},
    {"key": "hs-marbles-size", "card": "marbles", "label": "Size", "unit": "x M's size keys",
     "writes": [w + " x, y, every key" for w in WHD],
     "formula": "whd(t) = whd_M(t) x v (1.8 -> 1.2 min, 5 -> 3.2 max at v = 1; the slider is 2 to 6, default 3.5)",
     "law": {"kind": "mul", "paths": list(WHD), "comps": [1, 2]}, "ops": ("registry", "marbles", "size"),
     "stages": ["throw", "drift", "fade"], "sim": {"kind": "size"},
     "patch": {"part": "particle", "kfp": [_key(p) for p in WHD], "comps": [1, 2, 3], "kind": "ratio"},
     "default": 3.5,
     "source": [_src("M", "MARBLES", MP + ["whd_min"], [[0.0, 1.8, 1.8, 0.0, 0.0], [0.2, 1.2, 1.2, 0.0, 0.0]],
                     "sp_marbles", WHD[0]),
                _src("M", "MARBLES", MP + ["whd_max"], [[0.0, 5.0, 5.0, 0.0, 0.0], [0.2, 3.2, 3.2, 0.0, 0.0]],
                     "sp_marbles", WHD[1])]},
    {"key": "hs-marbles-bounce", "card": "marbles", "label": "Bounce", "unit": "percent bounciness (band +-10)",
     "writes": [BOUNCE + " x, y"],
     "formula": "bounciness = [v - 10, v + 10] %; on a ground hit v_z -> -v_z x b / 100 (rebound height ~ b^2)",
     "law": {"kind": "set", "path": BOUNCE, "comps": {1: "v - 10", 2: "v + 10"}},
     "ops": ("registry", "marbles", "bounce"),
     "stages": ["drift"], "sim": {"kind": "bounce"},
     "patch": {"part": "particle", "kfp": [_key(BOUNCE)], "comps": [1, 2], "kind": "offset", "k": 1.0},
     "default": 80,
     "source": [_src("M", "MARBLES", MP + ["bounce"], [[0.0, 70.0, 90.0, 0.0, 0.0]], "sp_marbles", BOUNCE)]},
    {"key": "hs-marbles-hits", "card": "marbles", "label": "Ground hits", "unit": "some (20 %) / all (100 %)",
     "writes": ["particle/Collision/CollisionChance"],
     "formula": "CollisionChance = 20 (some) or 100 (all): the share of marbles that hit the ground instead of "
                "falling through",
     "law": {"kind": "choice", "path": "particle/Collision/CollisionChance", "values": {"some": "20", "all": "100"}},
     "ops": ("registry", "marbles", "hits"),
     "stages": ["drift"], "sim": {"kind": "hits"}, "patch": None,
     "default": "some",
     "source": [_src("M", "MARBLES", MP + ["collision_chance"], "20", "sp_marbles",
                     "particle/Collision/CollisionChance")]},
    {"key": "hs-marbles-spread", "card": "marbles", "label": "Spread", "unit": "x M's spawn and target domains",
     "writes": [p + " x, y, z" for p in DOMAINS],
     "formula": "creation / target outer, inner = M's x v (spawn radius 2, target 1, no target position); velocity "
                "= target point x speed, so the throw grows x v with the spawn",
     "law": {"kind": "mul", "paths": list(DOMAINS), "comps": [1, 2, 3]}, "ops": ("registry", "marbles", "spread"),
     "stages": ["spawn", "throw", "fly-in"], "sim": {"kind": "spread"},
     "patch": {"part": "emitter", "kfp": [_key(p) for p in DOMAINS], "comps": [1, 2, 3], "kind": "ratio"},
     "default": 1.0,
     "source": [_src("M", "MARBLES", MP + ["creation_outer"], [[0.0, 2.0, 0.0, 0.0, 0.0]], "sp_marbles",
                     DOMAINS[0])]},
    {"key": "hs-marbles-colour", "card": "marbles", "label": "Colour 1 (mode, Colour 2)",
     "unit": "#RRGGBB; solid / multi (two colours, one blend per marble)",
     "writes": [p + " r, g, b (alpha keys kept)" for p in RGBA] + ["particle/Colour/RGBAMaxEnable",
                                                                  "particle/Colour/RGBAProportional"],
     "formula": "fx_types.colour_rows: solid = min = max = colour 1; multi = min colour 1, max colour 2, one random "
                "per marble (RGBAProportional 1); Stock range (kind stock, or legacy solid #7C7C7C) keeps M's "
                "grey-to-white keys; kind solid paints #7C7C7C as flat grey",
     "law": {"kind": "colour", "paths": list(RGBA)}, "ops": ("registry", "marbles", "colour"),
     "stages": ["fade"], "sim": {"kind": "colour"}, "patch": None,
     "default": "#7C7C7C",
     "source": [_src("M", "MARBLES", MP + ["rgba_min"],
                     [[0.0, 0.486275, 0.486275, 0.486275, 1.0], [0.75, 0.486275, 0.486275, 0.486275, 1.0],
                      [1.0, 0.486275, 0.486275, 0.486275, 0.0]], "sp_marbles", RGBA[0])]},
    {"key": "hs-marbles-gravity", "card": "marbles", "label": "Gravity", "unit": "engine units / s^2, downward",
     "writes": [p + " z, every key" for p in ACC],
     "formula": "acc_z(t) = acc_z,M(t) - v (M: -6 / -4; 0 = M's own); z drift speed -> (acc_z - v) / d",
     "law": {"kind": "add", "paths": list(ACC), "comps": [3], "k": -1.0}, "ops": ("map", "gravity"),
     "stages": ["drift"], "sim": {"kind": "gravity"},
     "patch": {"part": "particle", "kfp": [_key(p) for p in ACC], "comps": [3], "kind": "offset", "k": -1.0},
     "default": 0.0,
     "source": [_src("M", "MARBLES", MP + ["accel_min"], [[0.0, 0.0, 0.0, -6.0, 0.0]], "sp_marbles", ACC[0])]},
    {"key": "hs-marbles-hang", "card": "marbles", "label": "Hang", "unit": "x M's dampening",
     "writes": [p + " x, y, z" for p in DAMP],
     "formula": "d = d_M x v (M: 0.25); the throw ends (95 %) at ln 20 / d; more = stops sooner and hangs",
     "law": {"kind": "mul", "paths": list(DAMP), "comps": [1, 2, 3]}, "ops": ("map", "hang"),
     "stages": ["throw", "fly-in", "drift"], "sim": {"kind": "hang"},
     "patch": {"part": "particle", "kfp": [_key(p) for p in DAMP], "comps": [1, 2, 3], "kind": "ratio"},
     "default": 1.0,
     "source": [_src("M", "MARBLES", MP + ["damp_min"], [[0.0, 0.25, 0.25, 0.25, 0.0]], "sp_marbles", DAMP[0])]},
    {"key": "hs-marbles-speed", "card": "marbles", "label": "Speed", "unit": "x M's throw speed scalar",
     "writes": [SPEED + " x, y"],
     "formula": "speed = speed_M x v (M: -3 / -6; negative = thrown away from the target point); travel x v",
     "law": {"kind": "mul", "paths": [SPEED], "comps": [1, 2]}, "ops": ("map", "speed"),
     "stages": ["throw", "fly-in", "cross", "fly-out"], "sim": {"kind": "speed"},
     "patch": {"part": "emitter", "kfp": [_key(SPEED)], "comps": [1, 2], "kind": "ratio"},
     "default": 1.0,
     "source": [_src("M", "MARBLES", MP + ["speed"], [[0.0, -3.0, -5.999999, 0.0, 0.0]], "sp_marbles", SPEED)]},
    {"key": "hs-marbles-motion", "card": "marbles", "label": "Motion", "unit": "burst (M) / reverse (H) / inward (I)",
     "writes": ["the motion recipe (headshot_parity.MOTIONS), then the sliders on top"],
     "formula": "as Confetti Motion; reverse = H's torn unit's motion, inward = I's gumball unit",
     "law": {"kind": "recipe"}, "ops": ("parity", "MOTIONS"),
     "stages": ["spawn", "throw", "fly-in", "cross", "fly-out", "drift"], "sim": {"kind": "stages"}, "patch": None,
     "default": "burst",
     "source": [_src("I", "CEHI", IU + ["emitter", "creation", "kfp", "ptxCreationDomain:m_sizeInnerKFP"],
                     [[0.0, 5.0, 0.0, 0.0, 0.0]], "", "", "recipe", "inward = I's 5-10 shell")]},
]


def _v2_rows(card: str) -> List[Dict[str, Any]]:
    """Parity input v2 (re-parity-v2-20261107.json): the same controls on both cards; Confetti also hides a layer."""
    p, first = "hs-" + card + "-", FIRST[card]
    conf = card == "confetti"
    own = "C's" if conf else "M's"
    acc0 = ([[0.0, 0.0, 0.0, -0.65, 0.0]], CW) if conf else ([[0.0, 0.0, 0.0, -6.0, 0.0]], None)
    unit = ["refs", "C", "ent_dst_inf_ball_clr_w_torn"] if conf else V2I
    rows = [
        {"key": p + "shell", "label": "Birth shell", "unit": f"x {own} spawn domain (outer and inner radius)",
         "writes": [c + " x, y, z" for c in CREATION],
         "formula": "creation outer / inner = the copy's x v (C 0.2-0.3, E / H 38.4, I 5-10); the target is kept, so a "
                    "wider shell flies in from further out (reverse kind 1: big shell, positive speed). The sim draws "
                    "aim when the shell is past the target's reach (VELOCITY)",
         "law": {"kind": "mul", "paths": list(CREATION), "comps": [1, 2, 3]}, "ops": ("map", "shell"),
         "stages": ["spawn", "fly-in"], "sim": {"kind": "shell"},
         "patch": {"part": "emitter", "kfp": [_key(x) for x in CREATION], "comps": [1, 2, 3], "kind": "ratio"},
         "default": 1.0,
         "source": [_src("C", "CEHI", CW + ["emitter", "creation", "kfp", "ptxCreationDomain:m_sizeOuterKFP"],
                         [[0.0, 0.3, 0.0, 0.0, 0.0]], "sp_confetti_w", CREATION[0])] if conf else
                   [_src("M", "MARBLES", MP + ["creation_outer"], [[0.0, 2.0, 0.0, 0.0, 0.0]], "sp_marbles",
                         CREATION[0])]},
        {"key": p + "converge", "label": "Convergence radius", "unit": "x the copy's target domain",
         "writes": [c + " x, y, z" for c in TARGET],
         "formula": "target outer / inner = the copy's x v (C / E 5 x 0.73 x 3.16, I 0.5): smaller = the pieces meet "
                    "tighter; the spawn is kept. Target model: the throw's spread x v",
         "law": {"kind": "mul", "paths": list(TARGET), "comps": [1, 2, 3]}, "ops": ("map", "converge"),
         "stages": ["throw", "fly-in", "cross"], "sim": {"kind": "converge"},
         "patch": {"part": "emitter", "kfp": [_key(x) for x in TARGET], "comps": [1, 2, 3], "kind": "ratio"},
         "default": 1.0,
         "source": [_src("C", "CEHI", CW + ["emitter", "target", "kfp", "ptxTargetDomain:m_sizeOuterKFP"],
                         [[0.0, 5.0, 0.733098, 3.156394, 0.0]], "sp_confetti_w", TARGET[0])] if conf else
                   [_src("I", "CEHI", IU + ["emitter", "target", "kfp", "ptxTargetDomain:m_sizeOuterKFP"],
                         [[0.0, 0.5, 0.0, 0.0, 0.0]], "", "", "recipe", "inward = I's 0.5 target")]},
        {"key": p + "converge-z", "label": "Convergence point height", "unit": "engine units added to the target z",
         "writes": [TPOS + " z, every key (one key at 0 when it has none)"],
         "formula": "target position z = the copy's + v (C / E +4, I 0): where the pieces meet (aim) or the upward "
                    "part of the throw (target model: velocity z gains v x speed)",
         "law": {"kind": "add", "paths": [TPOS], "comps": [3], "k": 1.0}, "ops": ("map", "converge_z"),
         "stages": ["throw", "fly-in", "cross"], "sim": {"kind": "lift"}, "patch": None,
         "default": 0.0,
         "source": [_src("C", "CEHI", CW + ["emitter", "target", "kfp", "ptxTargetDomain:m_positionKFP"],
                         [[0.0, 0.0, 0.0, 4.000001, 0.0]], "sp_confetti_w", TPOS)] if conf else
                   [_src("I", "CEHI", IU + ["emitter", "target", "kfp", "ptxTargetDomain:m_positionKFP"],
                         [[0.0, 0.0, 0.0, 0.0, 0.0]], "", "", "recipe", "inward = I's centre point")]},
        {"key": p + "sign", "label": "Speed sign", "unit": "as copied / flip",
         "writes": [SPEED + " x, y"],
         "formula": "flip: speed = -speed (reverse kind 2, the stock marbles' -3 / -6: thrown away from the target "
                    "point); as copied writes nothing",
         "law": {"kind": "sign", "paths": [SPEED], "comps": [1, 2]}, "ops": ("map", "sign"),
         "stages": ["throw", "fly-in", "fly-out"], "sim": {"kind": "sign"}, "patch": None,
         "default": "as-copied",
         "source": [_src("C", "CEHI", CW + ["emitter", "kfp", "ptxEmitterRule:m_speedScalarKFP"],
                         [[0.0, 2.0, 3.0, 0.0, 0.0]], "sp_confetti_w", SPEED)] if conf else
                   [_src("M", "MARBLES", MP + ["speed"], [[0.0, -3.0, -5.999999, 0.0, 0.0]], "sp_marbles", SPEED)]},
        {"key": p + "droop", "label": "Late drop (acceleration keys)", "unit": "engine units / s^2 lower by 75 % of life",
         "writes": [a + " z: 3 keys at 0 / .5 / .75" for a in ACC],
         "formula": "acc_z keys = z0, z0 - 0.1085 v, z0 - v at life 0 / .5 / .75 (B's -2.1 / -3.5 / -15 shape: v = "
                    "12.9 on z0 -2.1); 0 writes nothing. Gravity then subtracts from every key",
         "law": {"kind": "droop", "paths": list(ACC)}, "ops": ("map", "droop"),
         "stages": ["drift"], "sim": {"kind": "droop"}, "patch": None,
         "default": 0.0,
         "source": ([_src("C", "CEHI", CW + ["particle", "behaviours", "Acceleration", "kfp",
                                             "ptxu_Acceleration:m_xyzMinKFP"], acc0[0], "sp_confetti_w", ACC[0])]
                    if conf else [_src("M", "MARBLES", MP + ["accel_min"], acc0[0], "sp_marbles", ACC[0])]) +
                   [_src("B", "V2", V2B + ["accelZKeys"], [[0, -2.1], [0.5, -3.5], [0.75, -15.0]], "", "", "shape",
                         "the keyed shape (B-FINDINGS.md line 7)")]},
        {"key": p + "frame", "label": "Acceleration frame", "unit": "ReferenceSpace: as copied / 0 / 1",
         "writes": ["particle/Acceleration/ReferenceSpace"],
         "formula": "ReferenceSpace = v (every decoded reference: 0; what 1 means in game is open). The sim draws 1 "
                    "through the calibration's frame rotation (identity by default)",
         "law": {"kind": "choice", "path": "particle/Acceleration/ReferenceSpace",
                 "values": {"as-copied": "0", "0": "0", "1": "1"}}, "ops": ("map", "frame"),
         "stages": ["drift"], "sim": {"kind": "frame"}, "patch": None,
         "default": "as-copied",
         "source": [_src("C" if conf else "I", "V2", (["refs", "C", "ent_dst_inf_ball_clr_w_torn"] if conf else V2I)
                         + ["Acceleration", "attrs", "ReferenceSpace"], "0", first,
                         "particle/Acceleration/ReferenceSpace")]},
        {"key": p + "wobble", "label": "Wobble (velocity noise)", "unit": "engine units, the noise max (min = 0.3755 v)",
         "writes": [n + " x, y, z" for n in NOISE] + ["particle/Noise/KeepConstantSpeed",
                                                      "a Noise behaviour after Rotation when the rule has none"],
         "formula": "velNoise = [0.3755 v, v] (E / H: 1.03 / 2.74), KeepConstantSpeed 1; 0 = the copy's own (none; "
                    "Reverse writes E's). Noise behaviour inserted in gta's decoded layout (game UNTESTED)",
         "law": {"kind": "noise", "paths": list(NOISE)}, "ops": ("map", "wobble"),
         "stages": ["fly-in", "drift"], "sim": {"kind": "noise"}, "patch": None,
         "default": 0.0,
         "source": [_src("E", "V2", V2E + ["Noise", "kfp", "ptxu_Noise:m_velNoiseMaxKFP"],
                         [[0.0, 2.739831, 2.739831, 2.739831, 0.0]], "", "", "recipe", "E / H only")]},
        {"key": p + "cycle", "label": "Colour cycle", "unit": "cycles over the life (0 = off)",
         "writes": [r + " r, g, b: N evenly spaced keys (alpha keys kept)" for r in RGBA],
         "formula": "keys at k / N, N = v x the sequence length (the card's own colours, then white): the colours "
                    "fade into each other, each layer starting on its own (G: 8 colours x 2 = 16 keys, 0.0625 apart)",
         "law": {"kind": "cycle", "paths": list(RGBA)}, "ops": ("map", "cycle"),
         "stages": ["fade"], "sim": {"kind": "cycle"}, "patch": None,
         "default": 0,
         "source": [_src("G", "V2", V2G + ["colourCycle", "repeats"], 2, "", "", "shape",
                         "G cycles 2 x over 16 keys (G-FINDINGS.md line 8)")]},
        {"key": p + "blink", "label": "Blink step", "unit": "on / off",
         "writes": [r + " r, g, b: a near-black key after each sequence" for r in RGBA],
         "formula": "on: rgb 0.04 (G's blink key) closes each cycle's sequence; with Colour cycle 0 it blinks once "
                    "(own colour, black, own colour)",
         "law": {"kind": "cycle", "paths": list(RGBA)}, "ops": ("map", "cycle"),
         "stages": ["fade"], "sim": {"kind": "blink"}, "patch": None,
         "default": False,
         "source": [_src("G", "V2", V2G + ["colourCycle", "blinkKeyRgb"], 0.04, "", "", "shape",
                         "G-FINDINGS.md line 8")]},
        {"key": p + "tint", "label": "Tint flag", "unit": "RGBCanTint: as copied / on / off",
         "writes": ["particle/Colour/RGBCanTint"],
         "formula": "RGBCanTint = 1 (on) / 0 (off): whether the event's colour tint reaches the piece (E 1, C / I 0; "
                    "our hook events tint white, so nothing changes until a tint is set)",
         "law": {"kind": "flag", "path": "particle/Colour/RGBCanTint", "values": {"on": "1", "off": "0"}},
         "ops": ("map", "tint"), "stages": ["fade"], "sim": {"kind": "tint"}, "patch": None,
         "default": "as-copied",
         "source": [_src("C", "V2", ["refs", "C", "ent_dst_inf_ball_clr_w_torn", "Colour", "attrs", "RGBCanTint"], "0",
                         "sp_confetti_w", "particle/Colour/RGBCanTint")] if conf else
                   [_src("I", "V2", V2I + ["Colour", "attrs", "RGBCanTint"], "0", "", "", "recipe",
                         "the stand-in gumball's 1 is invented")]},
        {"key": p + "follow", "label": "Bone follow", "unit": "x the copy's matrix weight keys",
         "writes": [MTXW + " x, y, every key"],
         "formula": "mtxWeight = the copy's x v (C / E / I: .95 at birth, 0 by 12.8 % of life): how much of the hit "
                    "bone's motion a young piece carries (candidate for E's downward drift; game UNTESTED)",
         "law": {"kind": "mul", "paths": [MTXW], "comps": [1, 2]}, "ops": ("map", "follow"),
         "stages": ["throw", "drift"], "sim": {"kind": "follow"},
         "patch": {"part": "particle", "kfp": [_key(MTXW)], "comps": [1, 2], "kind": "ratio"},
         "default": 1.0,
         "source": [_src("C" if conf else "I", "V2", unit + ["MatrixWeight", "kfp", "ptxu_MatrixWeight:m_mtxWeightKFP"],
                         [[0.0, 0.95, 0.95, 0.0, 0.0], [0.026786, 0.0, 0.7505, 0.0, 0.0], [0.127551, 0.0, 0.0, 0.0, 0.0]],
                         first, MTXW)]},
        {"key": p + "trail", "label": "Distance trail", "unit": "pieces per metre the hit point moves",
         "writes": [OVERDIST + " x, y"],
         "formula": "spawnRateOverDist = [v, v] (F's trail 8.94, burst 26-30; I's burst flare 17.2): pieces born along "
                    "the emitter's path; 0 writes nothing (C / E / I: empty)",
         "law": {"kind": "trail", "path": OVERDIST}, "ops": ("map", "trail"),
         "stages": ["spawn"], "sim": {"kind": "trail"}, "patch": None,
         "default": 0.0,
         "source": [_src("C" if conf else "I", "V2", unit + ["spawnRateOverDist"], [], first, OVERDIST, "empty"),
                    _src("F", "V2", ["refs", "F", "scr_mich4_firework_trail_flare", "spawnRateOverDist"],
                         [[0.0, 8.94473, 8.94473, 0.0, 0.0]], "", "", "shape", "F's trail")]},
    ]
    # Confetti's "Hide layer" row is gone (1.7.6 fwfix): it only hid the Mist / Dots copies, and both are retired.
    # A saved hs-confetti-hide still loads (headshot_parity reads mist / dots / both as none).
    for r in rows:
        r["card"] = card
    return rows


CONTROLS += _v2_rows("confetti") + _v2_rows("marbles")
# Controls with their own track elsewhere (not knob formulas): the Reference look (PARITY-TABLE.md, tests/
# test_parity_refs.py) and the Marbles texture library (marble_looks.py, behind MODMAKER_MARBLES_LIBRARY).
OTHER = {"hs-confetti-mist": "retired in 1.7.1: not offered, not exported (the stock mist drew a grey cloud); old designs load with it off",
         "hs-confetti-dots": "retired in 1.7.6 (fwfix): not offered, not exported (the stock dots were the white dots on "
                             "Confetti); old designs load with it off",
         "hs-confetti-hide": "retired in 1.7.6 (fwfix): it only hid the Mist / Dots copies, both retired; a saved value "
                             "loads as none",
         "hs-confetti-ref": "Reference look: every claimed decoded field while the preset is untouched "
                            "(PARITY-TABLE.md)",
         "hs-marbles-ref": "Reference look (as hs-confetti-ref)",
         "hs-marbles-look": "texture library: bakes the picked look as ptfx_sp_picture (marble_looks.py); the sim "
                            "draws "
                            "the same picture",
         "hs-marbles-mode": "part of the Colour row", "hs-marbles-colour2": "part of the Colour row",
         "hs-marbles-shape": "shaded sphere drawing, our own sprite, packed only when shape art is on "
                             "(shape_art.py). Sheet leaves the stock marble.",
         "hs-marbles-colour-kind": "Stock range, or one solid colour (legacy solid #7C7C7C stays the stock ramp)",
         "hs-marbles-lib": "texture library shape on marbles. Classic writes nothing (texture_library.py)",
         "hs-confetti-lib": "texture library shape on confetti. Classic writes nothing (texture_library.py)",
         "hs-marbles-colour-mode": "tint or keep on a library shape. Classic stays on the stock sheet "
                                   "(texture_library.py)",
         "hs-confetti-colour-mode": "tint or keep on a library shape. On stock (Classic) confetti, tint with picked "
                                    "colours (hs-confetti-shade, 1.7.1) paints the stock pieces as a luminance mask "
                                    "(DiffuseMode 4); anything else leaves the stock sheet and palette",
         "hs-marbles-move": "the picked motion. The menu writes its numbers (plain-stack.js); the drawn ones fly the keys in "
                            "flight.py (headshot_parity.card)",
         "hs-confetti-move": "the picked motion. The menu writes its numbers (plain-stack.js); the drawn ones fly the keys in "
                             "flight.py (headshot_parity.card)",
         "hs-marbles-align": "streak points each piece the way it flies (AlignmentMode 1), on the stock pieces "
                           "(shape_art.py) and on a library shape (texture_library.py). Flat writes nothing",
         "hs-confetti-align": "streak points each piece the way it flies (AlignmentMode 1), on the stock pieces "
                            "(shape_art.py) and on a library shape (texture_library.py). Flat writes nothing",
         "hs-marbles-size-morph": "none leaves the size keys. The other choices rewrite them (shape_art.SIZE_MOVES)",
         "hs-marbles-size-strength": "how far the size move goes from full size, percent (shape_art.size_rows)",
         "hs-marbles-mixed": "Mixed sizes: size min keys x 0.4, max keys x 1.4 (shape_art.MIXED)",
         "hs-marbles-flicker": "Flicker: alpha keys dip to 5 percent three times (shape_art.FLICKER)",
         "hs-marbles-fade-in": "Fade in: alpha rises from 0 over the first quarter of life (shape_art.FADE_IN)",
         "hs-confetti-size-morph": "none leaves the size keys. The other choices rewrite them (shape_art.SIZE_MOVES)",
         "hs-confetti-size-strength": "how far the size move goes from full size, percent (shape_art.size_rows)",
         "hs-confetti-mixed": "Mixed sizes: size min keys x 0.4, max keys x 1.4 (shape_art.MIXED)",
         "hs-confetti-flicker": "Flicker: alpha keys dip to 5 percent three times (shape_art.FLICKER)",
         "hs-confetti-fade-in": "Fade in: alpha rises from 0 over the first quarter of life (shape_art.FADE_IN)",
         "hs-marbles-spin": "degrees per second as a Rotation behaviour. 0 leaves the copied rule (shape_art.py)",
         "hs-confetti-spin": "degrees per second as a Rotation behaviour. 0 leaves the copied rule (shape_art.py)",
         "hs-marbles-fade": "percent of life to hold the birth alpha, then fade. 0 leaves the colour keys "
                            "(shape_art.py)",
         "hs-confetti-fade": "percent of life to hold the birth alpha, then fade. 0 leaves the colour keys "
                             "(shape_art.py)"}
# Round 1 model keys (headshot.MODEL_KEYS): 2 is the filmed recipe; 0, or a design without the key, keeps the 1.6.8
# writer. A new design starts on 2.
_MODEL = "Round 1 model key: 2 = {}; 0 or absent keeps the 1.6.8 writer; a new design starts on 2"
_MODEL_OFF = "Round 1 model key: 2 = {}; 0 or absent keeps the 1.6.8 writer; off for a new design ({})"
OTHER.update({
    "hs-marbles-reverse-model": _MODEL.format("reverse v2 (R0-01), target a point at the head (headshot_parity)"),
    "hs-confetti-reverse-model": _MODEL.format("reverse v2 (R0-06), RING4 at event playback 1 (headshot_parity)"),
    "hs-morph-model": _MODEL.format("smoke morph v2 (Vortex), hold 0.12, complete 0.45 (headshot)"),
    "hs-spark-morph-model": _MODEL_OFF.format("spark morph v2 (Prism), hold 0.12, complete 0.40, spark emissive 2 to 1 "
                                              "(headshot)", "failed in the Round 1 film, unproven"),
    "hs-marbles-blink-model": _MODEL_OFF.format("twinkle v2 (R0-10), rgb 0 from 40 % to 60 % of life (blink_dark)",
                                                "inconclusive in the Round 1 film"),
    "hs-confetti-blink-model": _MODEL_OFF.format("twinkle v2 (R0-10), rgb 0 from 40 % to 60 % of life (blink_dark)",
                                                 "inconclusive in the Round 1 film"),
    "hs-stick-halo-model": _MODEL_OFF.format("stick halo v2 (R0-08), spark size scalar x3 held to the 3.5 m sprite "
                                             "cap (host_motion)", "not a default yet"),
    "hs-firework-model": _MODEL.format("the filmed H12 firework recipe (primary_fx)"),
    "hs-lightning-model": _MODEL.format("the storm core, cloud at 4.7 m (primary_fx)"),
    "hs-lightning-stun": "Lightning extra: stun arcs, +3 layers. Off leaves the storm core (primary_fx)",
    "hs-lightning-smoke": "Lightning extra: storm smoke, +1 layer. Off leaves the storm core (primary_fx)",
    "hs-lightning-flash": "Lightning extra: strike flash, +1 layer. Off leaves the storm core (primary_fx)",
    "fw-colour": "Firework colour 1 (#RRGGBB). Empty or white keeps the filmed chain colours (primary_fx.colours)",
    "fw-colour2": "Firework colour 2 (#RRGGBB). Empty keeps the filmed chain colours (primary_fx.colours)",
    "fw-colour3": "Firework colour 3 (#RRGGBB). Empty keeps the filmed chain colours (primary_fx.colours)",
    "ln-colour": "Lightning bolt colour 1 (#RRGGBB, the 1.6.8 bolt colour) (host_motion, primary_fx.colours)",
    "ln-colour2": "Lightning colour 2 (#RRGGBB). Empty keeps colour 1 (primary_fx.colours)",
    "ln-colour3": "Lightning colour 3 (#RRGGBB). Empty keeps colour 1 (primary_fx.colours)",
    "hs-flash-texture": "Flash texture swap (the shared Shape registry): default-glow or classic writes nothing; starburst "
                        "(ptfx_starbursts_rgb), flash-star "
                        "(ptfx_star_rgb), or any library texture id, on the one sp_flash particle, same size, "
                        "0 extra layers (shape_art, texture_library.install_flash). "
                        "No picker yet: it waits for the design mockup",
})
# 1.8.2 Color Mode row (color_modes.py): own track, same keys on every Blood FX card.
_CMODE = {"": "Color mode: solid writes nothing (1.8.1 bytes); pulse, cycle, shift or strobe rewrites the card's "
              "colour keys over life, alpha curve kept (color_modes.py)",
          "-b": "Color mode colour 2 (#RRGGBB) for pulse, shift and strobe (color_modes.py)",
          "-c": "Color mode colour 3 (#RRGGBB, optional) for a 3-colour shift (color_modes.py)",
          "-speed": "Color mode speed: slow, normal or fast (color_modes.py)"}
OTHER.update({f"hs-{card}-cmode{part}": text for card in ("confetti", "marbles") for part, text in _CMODE.items()})
# 1.8.2 Hit Marker card + Flash Punch / Smoke Ring boosts (hitmarker.CONTROL_MAP): off / none writes nothing.
from modmaker import hitmarker as _hitmarker  # noqa: E402
OTHER.update(_hitmarker.CONTROL_MAP)
REQUIRED = ("spread", "gravity", "hang", "speed", "size", "colour")


def control(key: str) -> Dict[str, Any]:
    return next(c for c in CONTROLS if c["key"] == key)


def family(c: Dict[str, Any]) -> str:
    lab = c["label"].lower()
    return "colour" if lab.startswith("colour") else lab.split()[0]


# ------------------------------------------------------------------ writers the export runs
def spawn_frames(v: float) -> List[List[float]]:
    """Amount: the one-shot spawn key."""
    return [[0, v, v, 0, 0]]


def _rows(doc, rule: str, prop: str):
    from modmaker import fx_types
    s, e = doc.span(fx_types.DICTS["particle"], rule)
    return fx_types.read_kfp(doc.x[s:e], prop)


def gravity(doc, rules: Sequence[str], g: float) -> List[str]:
    """Gravity: g subtracted from the z of every Acceleration key (the rule's own keys, every time)."""
    from modmaker import fx_types
    notes: List[str] = []
    for rule in rules:
        ops = []
        for path in ACC:
            prop = _key(path)
            try:
                rows = _rows(doc, rule, prop)
            except KeyError:
                notes.append(f"parity: skipped parity.gravity: {rule} has no {prop}")
                ops = []
                break
            rows = rows or [(0.0, [0.0, 0.0, 0.0, 0.0])]
            ops.append({"dict": "particle", "rule": rule, "kfp": prop,
                        "rows": [[t, [v[0], v[1], round(v[2] - g, 6), v[3] if len(v) > 3 else 0]] for t, v in rows]})
        r = fx_types.run_ops(doc, ops, {}, "parity.gravity")
        notes += r["applied"] + [f"parity: skipped {n}" for n in r["skipped"]]
    return notes


def _mul(doc, rules: Sequence[str], d: str, paths: Sequence[str], comps: str, v: float, label: str) -> List[str]:
    from modmaker import fx_types
    ops = [{"dict": d, "rule": r, "kfp": _key(p), "comps": comps, "mul": "v"} for r in rules for p in paths]
    res = fx_types.run_ops(doc, ops, {"v": v}, label)
    return res["applied"] + [f"parity: skipped {n}" for n in res["skipped"]]


def hang(doc, rules: Sequence[str], v: float) -> List[str]:
    """Hang: the Dampening xyz of every key x v."""
    return _mul(doc, rules, "particle", DAMP, "xyz", v, "parity.hang")


def speed(doc, rules: Sequence[str], v: float) -> List[str]:
    """Marbles Speed: the speed scalar x / y x v."""
    return _mul(doc, rules, "emitter", [SPEED], "xy", v, "parity.speed")


# ------------------------------------------------------------------ parity input v2 writers
def _skipped(res: Dict[str, Any]) -> List[str]:
    return res["applied"] + [f"parity: skipped {n}" for n in res["skipped"]]


def _erows(doc, rule: str, prop: str):
    from modmaker import fx_types
    s, e = doc.span(fx_types.DICTS["emitter"], rule)
    return fx_types.read_kfp(doc.x[s:e], prop)


def shell(doc, rules: Sequence[str], v: float) -> List[str]:
    """Birth shell: the creation domain's outer / inner xyz x v."""
    return _mul(doc, rules, "emitter", CREATION, "xyz", v, "parity.shell")


def converge(doc, rules: Sequence[str], v: float) -> List[str]:
    """Convergence radius: the target domain's outer / inner xyz x v."""
    return _mul(doc, rules, "emitter", TARGET, "xyz", v, "parity.converge")


def converge_z(doc, rules: Sequence[str], dz: float) -> List[str]:
    """Convergence point height: dz added to the target position z of every key (one key at 0 when it has none)."""
    from modmaker import fx_types
    prop, ops, notes = _key(TPOS), [], []
    for rule in rules:
        try:
            rows = _erows(doc, rule, prop) or [(0.0, [0.0, 0.0, 0.0, 0.0])]
        except KeyError:
            notes.append(f"parity: skipped parity.converge_z: {rule} has no {prop}")
            continue
        ops.append({"dict": "emitter", "rule": rule, "kfp": prop,
                    "rows": [[t, [v[0], v[1], round(v[2] + dz, 6), v[3] if len(v) > 3 else 0]] for t, v in rows]})
    return notes + _skipped(fx_types.run_ops(doc, ops, {}, "parity.converge_z"))


def sign(doc, rules: Sequence[str]) -> List[str]:
    """Speed sign flip: the speed scalar x / y x -1."""
    return _mul(doc, rules, "emitter", [SPEED], "xy", -1.0, "parity.sign")


def droop(doc, rules: Sequence[str], d: float) -> List[str]:
    """Late drop: the acceleration z keyed z0 / z0 - 0.1085 d / z0 - d at life 0 / .5 / .75 (B's shape)."""
    from modmaker import fx_types
    notes: List[str] = []
    for rule in rules:
        ops = []
        for path in ACC:
            prop = _key(path)
            try:
                rows = _rows(doc, rule, prop)
            except KeyError:
                notes.append(f"parity: skipped parity.droop: {rule} has no {prop}")
                ops = []
                break
            v0 = list(rows[0][1]) if rows else [0.0, 0.0, 0.0, 0.0]
            v0 += [0.0] * (4 - len(v0))
            keys = [[0.0, list(v0)]] + [[t, [v0[0], v0[1], round(v0[2] - d * share, 6), v0[3]]]
                                        for t, share in DROOP_KEYS]
            ops.append({"dict": "particle", "rule": rule, "kfp": prop, "rows": keys})
        notes += _skipped(fx_types.run_ops(doc, ops, {}, "parity.droop"))
    return notes


def frame(doc, rules: Sequence[str], v: str) -> List[str]:
    """Acceleration frame: the Acceleration behaviour's ReferenceSpace."""
    from modmaker import fx_types
    ops = [{"dict": "particle", "rule": r, "tag": "ReferenceSpace", "value": str(v), "within": "behaviour:Acceleration"}
           for r in rules]
    return _skipped(fx_types.run_ops(doc, ops, {}, "parity.frame"))


def _behaviour_span(seg: str, kind: str) -> Optional[Tuple[int, int]]:
    import re
    m = re.search(r'<Item>\s*<Type value="' + re.escape(kind) + r'" />', seg)
    if not m:
        return None
    end = seg.find("\n    </Item>", m.start())
    if end < 0:
        return None
    return seg.rfind("\n", 0, m.start()) + 1, end + len("\n    </Item>")


def ensure_noise(doc, rule: str) -> Optional[str]:
    """Add an empty Noise behaviour to one particle rule when it has none (None: it has one). Layout: the rule's own
    Dampening item (same indents, KFP wrapper form), with gta's decoded Noise fields (re-parity-v2 E / H: ReferenceSpace,
    KeepConstantSpeed, pos / vel noise min / max), after Rotation (E's behaviourOrder) or before Size. KeyError: the
    rule has no item to copy the layout from. The wrapper tag names are CodeWalker's field names by the pattern of
    XYZMinKFP / mtxWeightKFP; the build PC's yptool round-trip is the proof."""
    import re
    from modmaker import fx_types
    d = fx_types.DICTS["particle"]
    s, e = doc.span(d, rule)
    seg = doc.x[s:e]
    if '<Type value="Noise" />' in seg:
        return None
    src = _behaviour_span(seg, "Dampening") or _behaviour_span(seg, "Acceleration")
    if src is None:
        raise KeyError(f"{rule} has no Dampening or Acceleration behaviour to copy the layout from")
    item = seg[src[0]:src[1]]
    head = re.search(r'\n([ \t]*)<Type value="[^"]*" />', item)
    blk = re.search(r'\n([ \t]*)<(\w+)>\s*<Name>[^<]*</Name>.*?</\2>', item, re.S)
    if head is None or blk is None:
        raise KeyError(f"{rule}: its Dampening item has no keyframe property to copy the layout from")
    ind = head.group(1)
    nl = "\r\n" if "\r\n" in item else "\n"
    first = blk.group(0).lstrip("\r\n")
    empty = re.sub(r"<Keyframes>.*?</Keyframes>|<Keyframes />", "<Keyframes />", first, flags=re.S)
    props = []
    for prop in ("posNoiseMinKFP", "posNoiseMaxKFP", "velNoiseMinKFP", "velNoiseMaxKFP"):
        wrap = prop[0].upper() + prop[1:]
        x = re.sub(r"^([ \t]*)<\w+>", lambda m: m.group(1) + f"<{wrap}>", empty, count=1)
        x = re.sub(r"</\w+>$", f"</{wrap}>", x.rstrip())
        x = re.sub(r"<Name>[^<]*</Name>", f"<Name>ptxu_Noise:m_{prop}</Name>", x, count=1)
        props.append(x)
    lines = [item.split("\n", 1)[0].rstrip("\r"), f'{ind}<Type value="Noise" />', f'{ind}<ReferenceSpace value="0" />',
             f'{ind}<KeepConstantSpeed value="0" />'] + props + [item.rstrip().rsplit("\n", 1)[1].rstrip("\r")]
    new = nl.join(lines) + nl
    at = _behaviour_span(seg, "Rotation")
    if at is not None:
        pos = at[1] + len(nl)
    else:
        size = _behaviour_span(seg, "Size")
        pos = size[0] if size is not None else src[0]
    doc._edit(s + pos, s + pos, new)
    return f"parity.noise: {rule}: Noise behaviour added (decoded layout; game UNTESTED)"


def wobble(doc, rules: Sequence[str], v: float) -> List[str]:
    """Wobble: velocity noise [0.3755 v, v] xyz and KeepConstantSpeed 1 (adds the Noise behaviour when missing)."""
    from modmaker import fx_types
    notes: List[str] = []
    ok = []
    for r in rules:
        try:
            n = ensure_noise(doc, r)
        except KeyError as exc:
            notes.append(f"parity: skipped parity.wobble: {str(exc).strip(chr(39))}")
            continue
        notes += [n] if n else []
        ok.append(r)
    lo = round(v * NOISE_RATIO, 6)
    ops = []
    for r in ok:
        ops += [{"dict": "particle", "rule": r, "kfp": _key(NOISE[0]), "rows": [[0, [lo, lo, lo, 0]]], "dp": 6},
                {"dict": "particle", "rule": r, "kfp": _key(NOISE[1]), "rows": [[0, [v, v, v, 0]]], "dp": 6},
                {"dict": "particle", "rule": r, "tag": "KeepConstantSpeed", "value": "1", "within": "behaviour:Noise"}]
    return notes + _skipped(fx_types.run_ops(doc, ops, {}, "parity.wobble"))


def _at(rows, t: float, i: int, default: float) -> float:
    if not rows:
        return default
    if t <= rows[0][0]:
        return rows[0][1][i]
    for (t0, a), (t1, b) in zip(rows, rows[1:]):
        if t <= t1:
            f = (t - t0) / (t1 - t0) if t1 > t0 else 1.0
            return a[i] + (b[i] - a[i]) * f
    return rows[-1][1][i]


def cycle_sequence(own: Sequence[Sequence[float]], blink: bool) -> List[Tuple[float, float, float]]:
    """The colours one cycle runs through: the layers' own (in order, once each), then white; blink adds G's key."""
    seq: List[Tuple[float, float, float]] = []
    for c in list(own) + [(1.0, 1.0, 1.0)]:
        c = tuple(round(float(x), 6) for x in c[:3])
        if c not in seq:
            seq.append(c)
    if blink:
        seq.append((BLINK_RGB,) * 3)
    return seq


def cycle_rows(seq: Sequence[Sequence[float]], start: int, repeats: int, alpha_rows) -> List[List[Any]]:
    """rgba keys: the sequence from ``start``, ``repeats`` times over the life (keys at k / N), alpha the rule's own
    (its own key times kept)."""
    seq = list(seq[start:]) + list(seq[:start])
    n = len(seq) * repeats
    times = sorted({round(k / n, 6) for k in range(n)} | {1.0} | {round(float(t), 6) for t, _v in (alpha_rows or [])})

    def rgb(t: float) -> List[float]:
        u = t * n
        i = min(int(math.floor(u + 1e-9)), n)
        f = max(0.0, u - i)
        a, b = seq[i % len(seq)], seq[(i + 1) % len(seq)]
        return [round(a[j] + (b[j] - a[j]) * f, 6) for j in range(3)]
    return [[t, rgb(t) + [round(_at(alpha_rows, t, 3, 1.0), 6)]] for t in times]


def cycle(doc, rules: Sequence[str], repeats: int, blink: bool) -> List[str]:
    """Colour cycle / blink: every copied layer's rgbaMin / rgbaMax keyed through the cards' colours (and white, and
    G's near-black when blinking); each layer starts on its own colour. Blink with no cycle = one blink."""
    from modmaker import fx_types
    from modmaker.headshot_parity import RGBA as PROPS
    once = int(round(repeats)) <= 0
    if once and not blink:
        return []
    repeats = max(int(round(repeats)), 1)
    own, alpha = [], {}
    for r in rules:
        try:
            rows = {p: _rows(doc, r, p) for p in PROPS}
        except KeyError:
            own.append(None)
            continue
        alpha[r] = rows
        own.append(rows[PROPS[0]][0][1][:3] if rows[PROPS[0]] else (1.0, 1.0, 1.0))
    seq = cycle_sequence([c for c in own if c is not None], blink)
    ops, notes = [], []
    for r, c in zip(rules, own):
        if c is None:
            notes.append(f"parity: skipped parity.cycle: {r} has no colour keys")
            continue
        mine = tuple(round(float(x), 6) for x in c[:3])
        sq, start = ([mine, (BLINK_RGB,) * 3], 0) if once else (seq, seq.index(mine))
        for p in PROPS:
            ops.append({"dict": "particle", "rule": r, "kfp": p, "dp": 6,
                        "rows": cycle_rows(sq, start, repeats, alpha[r][p] or alpha[r][PROPS[0]] or DEFAULT_ALPHA)})
    return notes + _skipped(fx_types.run_ops(doc, ops, {}, "parity.cycle"))


def blink_dark(doc, rules: Sequence[str]) -> List[str]:
    """R0-10 twinkle: the piece's own colour, with rgb 0 held from 40% to 60% of life.

    Alpha stays on the rule's own curve. The 1.6.8 blink (one key at rgb 0.04) is cycle()."""
    from modmaker import fx_types
    from modmaker.headshot_parity import RGBA as PROPS
    marks = (0.0, 0.3, 0.4, 0.6, 0.7, 1.0)
    ops, notes = [], []
    for r in rules:
        try:
            rows = {p: _rows(doc, r, p) for p in PROPS}
        except KeyError:
            notes.append(f"parity: skipped parity.blink-dark: {r} has no colour keys")
            continue
        own = tuple(round(float(x), 6) for x in (rows[PROPS[0]][0][1][:3] if rows[PROPS[0]] else (1.0, 1.0, 1.0)))

        def rgb(t: float, own=own) -> List[float]:
            return [0.0, 0.0, 0.0] if 0.4 - 1e-9 <= t < 0.7 - 1e-9 else list(own)

        for p in PROPS:
            alpha = rows[p] or rows[PROPS[0]] or DEFAULT_ALPHA
            times = sorted({round(t, 6) for t in marks} | {round(float(t), 6) for t, _v in alpha})
            ops.append({"dict": "particle", "rule": r, "kfp": p, "dp": 6,
                        "rows": [[t, rgb(t) + [round(_at(alpha, t, 3, 1.0), 6)]] for t in times]})
    return notes + _skipped(fx_types.run_ops(doc, ops, {}, "parity.blink-dark"))


def tint(doc, rules: Sequence[str], on: bool) -> List[str]:
    """Tint flag: the Colour behaviour's RGBCanTint."""
    from modmaker import fx_types
    ops = [{"dict": "particle", "rule": r, "tag": "RGBCanTint", "value": "1" if on else "0", "within": "behaviour:Colour"}
           for r in rules]
    return _skipped(fx_types.run_ops(doc, ops, {}, "parity.tint"))


def follow(doc, rules: Sequence[str], v: float) -> List[str]:
    """Bone follow: the matrix weight keys x / y x v."""
    return _mul(doc, rules, "particle", [MTXW], "xy", v, "parity.follow")


def trail(doc, rules: Sequence[str], v: float) -> List[str]:
    """Distance trail: spawnRateOverDist = [v, v]."""
    from modmaker import fx_types
    ops = [{"dict": "emitter", "rule": r, "kfp": _key(OVERDIST), "rows": [[0, [v, v, 0, 0]]]} for r in rules]
    return _skipped(fx_types.run_ops(doc, ops, {}, "parity.trail"))


def registry_ops(c: Dict[str, Any]) -> List[Dict[str, Any]]:
    """The types-v1.json ops a registry row names (the export runs these as they are)."""
    from modmaker import effect_registry
    if c["ops"][0] != "registry":
        return []
    _kind, tname, knob = c["ops"]
    t = effect_registry.get().types[tname]
    if knob == "colour":
        return list(t.get("colour", {}).get("targets") or [])
    return list((t.get("knob_ops") or {}).get(knob) or [])


# ------------------------------------------------------------------ velocity model (sim; the export does not read it)
# Filmed (Round 0): velocity aims at the target when the target is a point on the hit and the shell
# sits outside it (R0-01 marbles, R0-06 confetti RING4, and inward). The old reverse target is offset
# from the hit (E/H: outer 5 at z 4). The game scatters along that vector, so the sim uses
# velocity = speed x the target point for it. Spread scales both sides, so the ratio does not move.
# Plain M (2 vs a target of 1, both on the hit) stays on the target model. I (inner 5 vs 0.5) aims.
# 1.8.2 In, then out (host_motion.in_out_domains): the Firework burst rules and sp_sparks may carry the same filmed
# geometry (a shell outside a point target on the centre). Their plain geometry (creation 0.02, a 0.5 target; the
# killfx sparks) stays on the target model, so listing them changes nothing until In, then out is picked.
IN_OUT_RULES = "^(sp_fw_sparks|sp_fw_texture|sp_fw_png|sp_glitter|sp_picture|sp_sparks|sp_marbles(_c[23])?_back|sp_(confetti_[wgryb]|marbles)(_c[23])?_m[0-9]+)$"
SHARD_RULES = "^sp_shards$"             # 1.9.3 Implode and burst: born on a shell, aimed at the head (shards.py)
VELOCITY = {"rules": [COPIES["confetti"], COPIES["marbles"], IN_OUT_RULES, SHARD_RULES], "aimRatio": 3.0}


def velocity_model(creation_outer: float, creation_inner: float, target_outer: float, target_pos: float) -> str:
    reach = abs(target_outer) + abs(target_pos)
    if reach <= 0:
        return "target"
    if abs(creation_inner) > reach:
        return "aim"
    outer = abs(target_outer)
    # The target centre sits inside its own radius, and the shell is well outside that radius.
    if outer > 0 and abs(target_pos) <= 0.5 * outer and abs(creation_outer) >= VELOCITY["aimRatio"] * outer:
        return "aim"
    return "target"


# ------------------------------------------------------------------ motion stages and their timeline (sim model)
# Symbols (per particle; the sim draws each between the key's min and max): s speed scalar, d dampening x the
# emitter's dampening scalar, a acceleration z x the accel scalar, L life, P particle playback (emitter x event x
# effect), Z played zoom.
# The sim steps motion in real seconds and ages particles at P (playback times life and spawn, not travel; HANDBOOK
# "Playback vs motion" is the open question for the game).
STAGES: Dict[str, List[Dict[str, str]]] = {
    "burst": [
        {"stage": "spawn", "when": "t = 0", "formula": "one-shot: all n pieces at the event start, on the creation "
                                                         "domain x Z", "observed": "C, M"},
        {"stage": "throw", "when": "0 .. ln 20 / d", "formula": "v(t) = Z s tp e^(-d t): out along the target point, "
                                                               "95 % of the reach Z |s| |tp| / d by ln 20 / d",
         "observed": "C (out, slowing), M (thrown out)"},
        {"stage": "drift", "when": "after ~1 / d", "formula": "v_z -> a / d (terminal): hang when a / d is small, "
                                                             "fall when it is large; ground hits bounce at b %",
         "observed": "C (slow hang, sinking), M (fall, bounce)"},
        {"stage": "fade", "when": "f L / P .. L / P", "formula": "alpha follows the colour keys: full until the key "
                                                                 "at f, 0 at life end", "observed": "C, M"}],
    "reverse": [
        {"stage": "spawn", "when": "t = 0", "formula": "one-shot on a wide sphere (E / H: 38.4 x Z, local space)",
         "observed": "E, H"},
        {"stage": "fly-in", "when": "0 .. t_min", "formula": "p(t) = sp + (tp - sp) F(t), F = (s / d)(1 - e^(-d t)); "
                                                             "closest at t_min = -ln(1 - d / s) / d when s > d, else F "
                                                             "-> s / d (the residual 1 - s / d stays)",
         "observed": "E, H (fly in to the tag, slowing)"},
        {"stage": "drift", "when": "after t_min", "formula": "v_z -> a / d (E / H: +0.3 z: a slow rise)",
         "observed": "E, H (drift up)"},
        {"stage": "fade", "when": "f L / P .. L / P", "formula": "as burst", "observed": "E, H"}],
    "inward": [
        {"stage": "spawn", "when": "t = 0", "formula": "one-shot on a shell (I: 5-10 x Z, world space)",
         "observed": "I"},
        {"stage": "fly-in", "when": "0 .. t_cross", "formula": "p(t) = sp + (tp - sp) F(t), F = (s / d)(1 - e^(-d t))",
         "observed": "I (in to the head)"},
        {"stage": "cross", "when": "t_cross = -ln(1 - d / s) / d", "formula": "F = 1: through the target point "
                                                                              "(~1 / s when d << s)",
         "observed": "I (through the centre)"},
        {"stage": "fly-out", "when": "t_cross .. L / P", "formula": "F > 1: out the other side, to |sp| (s / d - 1) "
                                                                    "by ln 20 / d", "observed": "I (out)"},
        {"stage": "fade", "when": "f L / P .. L / P", "formula": "as burst", "observed": "I"}],
}


def _first(rows: Optional[Sequence[Sequence[float]]], i: int, default: float = 0.0) -> float:
    return float(rows[0][i]) if rows and len(rows[0]) > i else default


def summary(em: Dict[str, Any], pa: Dict[str, Any], event_pb: Sequence[float], effect_pb: float, zoom: float,
            alpha_rows: Optional[Sequence[Sequence[float]]] = None) -> Dict[str, Any]:
    """The timeline inputs of one rule from its first keys ({kfp name: [[t, x, y, z, w], ...]}); domains in metres."""
    g = lambda k: em.get(k) or []  # noqa: E731
    pbk = g("ptxEmitterRule:m_playbackRateScalarKFP")
    pb_e = _first(pbk, 1, 1.0) if pbk else 1.0
    if pbk and _first(pbk, 2, 1.0) >= pb_e:
        pb_e = (pb_e + _first(pbk, 2, 1.0)) / 2
    def mid(k: str) -> float:
        return (_first(g(k), 1) + _first(g(k), 2, _first(g(k), 1))) / 200.0 if g(k) else 1.0
    ds, acs = mid("ptxEmitterRule:m_dampeningScalarKFP"), mid("ptxEmitterRule:m_accnScalarKFP")
    dmin = pa.get("ptxu_Dampening:m_xyzMinKFP") or []
    dmax = pa.get("ptxu_Dampening:m_xyzMaxKFP") or dmin
    amin = pa.get("ptxu_Acceleration:m_xyzMinKFP") or []
    amax = pa.get("ptxu_Acceleration:m_xyzMaxKFP") or amin
    rgba = alpha_rows if alpha_rows is not None else (pa.get("ptxu_Colour:m_rgbaMinKFP") or [])
    fade = 1.0
    for i in range(1, len(rgba)):
        if float(rgba[i][4]) < float(rgba[i - 1][4]) - 1e-6:
            fade = float(rgba[i - 1][0])
            break
    pos = lambda k: math.sqrt(sum(_first(g(k), i) ** 2 for i in (1, 2, 3)))  # noqa: E731
    return {"s": (_first(g("ptxEmitterRule:m_speedScalarKFP"), 1), _first(g("ptxEmitterRule:m_speedScalarKFP"), 2)),
            "d": (_first(dmin, 1) * ds, _first(dmax, 1) * ds),
            "a": (_first(amin, 3) * acs, _first(amax, 3) * acs),
            "L": (_first(g(LIFE_K), 1, 1.0), _first(g(LIFE_K), 2, 1.0)),
            "P": pb_e * (sum(event_pb) / len(event_pb)) * effect_pb, "Z": zoom, "fade": fade,
            "n": _first(g("ptxEmitterRule:m_spawnRateOverTimeKFP"), 1),
            "creation": {"outer": [_first(g("ptxCreationDomain:m_sizeOuterKFP"), i) * zoom for i in (1, 2, 3)],
                         "inner": _first(g("ptxCreationDomain:m_sizeInnerKFP"), 1) * zoom,
                         "pos3": [_first(g("ptxCreationDomain:m_positionKFP"), i) * zoom for i in (1, 2, 3)],
                         "pos": pos("ptxCreationDomain:m_positionKFP") * zoom},
            "target": {"outer": [_first(g("ptxTargetDomain:m_sizeOuterKFP"), i) * zoom for i in (1, 2, 3)],
                       "pos3": [_first(g("ptxTargetDomain:m_positionKFP"), i) * zoom for i in (1, 2, 3)],
                       "rot": [_first(g("ptxTargetDomain:m_rotationKFP"), i) for i in (1, 2, 3)],
                       "pos": pos("ptxTargetDomain:m_positionKFP") * zoom}}


def model_of(r: Dict[str, Any]) -> str:
    return velocity_model(max(r["creation"]["outer"]) + r["creation"]["pos"], r["creation"]["inner"],
                          max(r["target"]["outer"]), r["target"]["pos"])


def _mid(x: Tuple[float, float]) -> float:
    return (x[0] + x[1]) / 2


FPS = 15          # the timeline's sample grid (1 / FPS s)


def t_cross(s: float, d: float) -> Optional[float]:
    """Aim: when F(t) = (s / d)(1 - e^(-d t)) reaches 1 (the target point), or None when s <= d (it never does)."""
    if s <= 0:
        return None
    if d <= 1e-9:
        return 1 / s
    return -math.log(1 - d / s) / d if s > d else None


def timeline(r: Dict[str, Any], motion: Optional[str] = None, n: int = 600) -> List[Dict[str, Any]]:
    """The stages of one rule under the sim model, from summary(): times (s) and a measure for each (metres from the
    kill point, by predict(): the per-particle closed form over n particles drawn as the sim draws them). The formula
    with mean parameters is kept beside it (t_formula) for the docs; the per-particle numbers are what the sim shows."""
    model = model_of(r)
    reach = max(r["target"]["outer"]) + r["target"]["pos"]
    motion = motion or ("burst" if model == "target" else
                        ("inward" if r["creation"]["inner"] > reach else "reverse"))
    s, d, a = abs(_mid(r["s"])), _mid(r["d"]), _mid(r["a"])
    life = (min(r["L"]) / r["P"], max(r["L"]) / r["P"]) if r["P"] > 0 else (float("inf"),) * 2
    end = min(life[1], 6.0)
    grid = [k / FPS for k in range(int(end * FPS) + 1)]
    pr = predict(r, grid, n=n)
    at = lambda t: pr[grid[min(len(grid) - 1, max(0, int(round(t * FPS))))]]  # noqa: E731
    m0 = pr[0.0]["mean"] or 1e-9
    lo = min(grid[1:], key=lambda t: pr[t]["mean"]) if len(grid) > 1 else 0.0
    tc = t_cross(s, d)
    out: List[Dict[str, Any]] = []
    for st in STAGES[motion]:
        row: Dict[str, Any] = {"stage": st["stage"], "model": model}
        if st["stage"] == "spawn":
            row.update(t0=0.0, t1=0.0, n=r["n"], radius_m=max(r["creation"]["outer"]),
                       size=f"{r['n']:g} pieces, spawn radius {max(r['creation']['outer']):.2f} m")
        elif st["stage"] == "throw":
            t1 = math.log(20) / d if d > 0 else float("inf")
            row.update(t0=0.0, t1=t1)
            if reach <= 0:
                row["size"] = ("no target domain in this decode: the throw is the stock rule's own target (not "
                               "decoded), so its reach is not predicted here")
            else:
                tt = min(t1, end)
                row.update(mean_m=at(tt)["mean"], size=f"mean distance {pr[0.0]['mean']:.2f} -> {at(tt)['mean']:.2f} m "
                                                       f"by {tt:.2f} s")
        elif st["stage"] == "fly-in":
            row.update(t0=0.0, t1=lo, conv=pr[lo]["mean"] / m0, t_formula=tc,
                       size=f"closest at {lo:.2f} s: {pr[lo]['mean'] / m0:.2f} of the start distance "
                            f"({pr[lo]['mean']:.2f} m); mean-parameter formula: "
                            + (f"t = {tc:.2f} s" if tc else f"s <= d, residual 1 - s / d = {1 - s / d:.2f}"))
        elif st["stage"] == "cross":
            row.update(t0=lo, t1=lo, t_formula=tc,
                       size=f"through the centre at ~{lo:.2f} s" + (f" (formula {tc:.2f} s)" if tc else ""))
        elif st["stage"] == "fly-out":
            row.update(t0=lo, t1=life[1], out=at(end)["mean"] / m0,
                       size=f"{at(end)['mean'] / m0:.1f} x the start distance by {end:.2f} s")
        elif st["stage"] == "drift":
            row.update(t0=0.0, t1=life[1], dz1=at(1.0)["z"] - pr[0.0]["z"], v_z=(a / d) if d > 0 else None,
                       size=f"mean z {at(1.0)['z'] - pr[0.0]['z']:+.2f} m by 1 s; "
                            + (f"v_z -> a / d = {a / d:+.2f} m/s" if d > 0 else "no dampening: z = a t^2 / 2"))
        elif st["stage"] == "fade":
            row.update(t0=r["fade"] * life[0], t1=life[1],
                       size=(f"alpha falls from {r['fade']:g} of life to 0 at life end" if r["fade"] < 1 else
                             "no alpha fall in the first colour keys: each piece ends at life end"))
        out.append(row)
    return out


# Closed form of one particle under the sim's step (exponential dampening, constant acceleration, no ground).
def _axis(x0: float, v0: float, acc: float, d: float, t: float) -> float:
    if d <= 1e-9:
        return x0 + v0 * t + 0.5 * acc * t * t
    e = 1 - math.exp(-d * t)
    return x0 + v0 * e / d + acc * (t - e / d) / d


def _sphere(rnd: random.Random, outer: Sequence[float], inner: float) -> List[float]:
    rx = outer[0]
    ry, rz = outer[1] or rx, outer[2] or rx
    if not (rx or ry or rz):
        return [0.0, 0.0, 0.0]
    ri = min(max(inner / rx, 0), 1) if rx > 0 else 0
    rr = (ri ** 3 + (1 - ri ** 3) * rnd.random()) ** (1 / 3)
    u = -1 + 2 * rnd.random()
    ang = rnd.random() * 2 * math.pi
    sq = math.sqrt(max(0.0, 1 - u * u))
    return [sq * math.cos(ang) * rr * rx, sq * math.sin(ang) * rr * ry, u * rr * rz]


def _rot(v: List[float], deg: Sequence[float]) -> List[float]:
    x, y, z = v
    a, b, c = (math.radians(t) for t in deg)
    if a:
        y, z = y * math.cos(a) - z * math.sin(a), y * math.sin(a) + z * math.cos(a)
    if b:
        x, z = x * math.cos(b) + z * math.sin(b), -x * math.sin(b) + z * math.cos(b)
    if c:
        x, y = x * math.cos(c) - y * math.sin(c), x * math.sin(c) + y * math.cos(c)
    return [x, y, z]


def predict(r: Dict[str, Any], times: Sequence[float], n: int = 4000, seed: int = 1) -> Dict[float, Dict[str, float]]:
    """Mean distance from the kill point (3D) and mean z at each time, with their per-particle standard deviations
    (sd, zsd), by the closed form above over n particles drawn like the sim draws them (domains, speed, dampening,
    acceleration between min and max)."""
    rnd = random.Random(seed)
    aim = model_of(r) == "aim"
    acc = {t: [0.0, 0.0, 0.0, 0.0] for t in times}
    for _ in range(n):
        sp = [x + y for x, y in zip(_sphere(rnd, r["creation"]["outer"], r["creation"]["inner"]),
                                    r["creation"]["pos3"])]
        tp = [x + y for x, y in zip(_rot(_sphere(rnd, r["target"]["outer"], 0.0), r["target"]["rot"]),
                                    r["target"]["pos3"])]
        s = r["s"][0] + (r["s"][1] - r["s"][0]) * rnd.random()
        d = r["d"][0] + (r["d"][1] - r["d"][0]) * rnd.random()
        a = r["a"][0] + (r["a"][1] - r["a"][0]) * rnd.random()
        v0 = [(tp[i] - sp[i]) * s if aim else tp[i] * s for i in range(3)]
        for t in times:
            p = [_axis(sp[i], v0[i], a if i == 2 else 0.0, d, t) for i in range(3)]
            dist = math.sqrt(sum(x * x for x in p))
            acc[t][0] += dist
            acc[t][1] += p[2]
            acc[t][2] += dist * dist
            acc[t][3] += p[2] * p[2]
    sd = lambda s, s2: math.sqrt(max(0.0, s2 / n - (s / n) ** 2))  # noqa: E731
    return {t: {"mean": a[0] / n, "z": a[1] / n, "sd": sd(a[0], a[2]), "zsd": sd(a[1], a[3])} for t, a in acc.items()}


# ------------------------------------------------------------------ the sim's data (web/ui-kit/control-map-data.js)
def page_data() -> Dict[str, Any]:
    patch = {}
    for c in CONTROLS:
        if c["patch"]:
            p = dict(c["patch"], id=c["patch"].get("id") or COPIES[c["card"]])
            patch[c["key"]] = p
    from modmaker import flight
    return {"velocity": VELOCITY, "patch": patch, "flights": flight.page_data(),
            "controls": [{"key": c["key"], "card": c["card"], "label": c["label"], "unit": c["unit"],
                          "formula": c["formula"], "stages": c["stages"]} for c in CONTROLS]}


def page_data_js() -> str:
    return ("/* Generated by `python3 -m modmaker.control_map` from modmaker/control_map.py (the control map).\n"
            "   Do not edit by hand (tests/test_control_map.py checks it). The sim's live slider patch and its\n"
            "   velocity model read it; the export runs the same table. */\n"
            "window.MM_CONTROL_MAP = " + json.dumps(page_data(), sort_keys=True) + ";\n")


# ------------------------------------------------------------------ docs (docs/build-book/CONTROL-MAP.md)
def resolve(file: str, path: Sequence[str]) -> Any:
    """The value at a source's path in its decode file (JSON), or an attribute of the XML excerpt."""
    import re
    full = os.path.join(REPO, FILES[file])
    with open(full, encoding="utf-8") as fh:
        if full.endswith(".xml"):
            m = re.search(r"<" + re.escape(path[0]) + r' value="([^"]*)" />', fh.read())
            return m.group(1) if m else None
        x: Any = json.load(fh)
    for k in path:
        x = x[k]
    return x


def _cell(v: Any) -> str:
    if isinstance(v, list) and v and isinstance(v[0], list):
        return "; ".join("@%g " % r[0] + "/".join("%g" % x for x in r[1:]) for r in v)
    if isinstance(v, list):
        return ", ".join(str(x) for x in v)
    return str(v)


def reference_summaries() -> Dict[str, Tuple[str, Dict[str, Any]]]:
    """(motion, summary) of each studied reference's first unit, from the decode (what the timeline table shows)."""
    def kfp_of(unit: Dict[str, Any]) -> Tuple[Dict[str, Any], Dict[str, Any]]:
        em = dict(unit["emitter"].get("kfp") or {})
        for dom in ("creation", "target"):
            em.update((unit["emitter"].get(dom) or {}).get("kfp") or {})
        pa: Dict[str, Any] = {}
        for b in unit["particle"]["behaviours"].values():
            pa.update(b.get("kfp") or {})
        return em, pa
    with open(os.path.join(REPO, FILES["CEHI"]), encoding="utf-8") as fh:
        R = json.load(fh)["refs"]
    out = {}
    for ref, unit, motion in (("C", "ent_dst_inf_ball_clr_w_torn", "burst"), ("E", "ent_dst_inf_ball_torn", "reverse"),
                              ("H", "ent_dst_inf_ball_torn", "reverse"),
                              ("I", "ent_dst_gen_gobstop_gobstop", "inward")):
        u = R[ref]["units"][unit]
        em, pa = kfp_of(u)
        eff = R[ref]["effect"]
        ev = u["event"]
        z = (float(ev["ZoomScalarMin"]) + float(ev["ZoomScalarMax"])) / 2 * sum(eff["zoom"]) / 2 / 100
        epb = (float(eff["PlaybackRateScalarMin"]) + float(eff["PlaybackRateScalarMax"])) / 2
        out[ref] = (motion, summary(em, pa, [float(ev["PlaybackRateScalarMin"]), float(ev["PlaybackRateScalarMax"])],
                                    epb, z))
    with open(os.path.join(REPO, FILES["MARBLES"]), encoding="utf-8") as fh:
        m = json.load(fh)["packs"]["att-01M6NMHM68"]
    from modmaker import headshot
    zm = sum(float(x) for x in m["zoom"]) / 2 * sum(headshot.EFFECT_ZOOM["ent_dst_gen_gobstop"]) / 2 / 100
    em = {"ptxEmitterRule:m_spawnRateOverTimeKFP": m["spawn"], "ptxEmitterRule:m_particleLifeKFP": m["life"],
          "ptxEmitterRule:m_speedScalarKFP": m["speed"], "ptxCreationDomain:m_sizeOuterKFP": m["creation_outer"]}
    pa = {"ptxu_Acceleration:m_xyzMinKFP": m["accel_min"], "ptxu_Acceleration:m_xyzMaxKFP": m["accel_max"],
          "ptxu_Dampening:m_xyzMinKFP": m["damp_min"], "ptxu_Colour:m_rgbaMinKFP": m["rgba_min"]}
    out["M"] = ("burst", summary(em, pa, [float(m["event_playback"])] * 2, float(m["effect"]["playback"]), zm))
    return out


def _t(x: Any) -> str:
    if x is None:
        return "never"
    if isinstance(x, float) and math.isinf(x):
        return "past life"
    return "%.2f" % x


def doc_md() -> str:
    from modmaker import headshot, headshot_parity
    lines = ["# Control map: every Marbles / Confetti control, UI value to exported keys", "",
             "Generated by `python3 -m modmaker.control_map` from `modmaker/control_map.py`, the one table the export",
             "and the preview sim both read (the sim through `web/ui-kit/control-map-data.js`). RAW engine values;",
             "`v` is the control's UI value. Each row is checked by `tests/test_control_map.py`: the exported RPF read",
             "back against the formula, the preview sim on that RPF against the row's sim law, and the default's",
             "source resolved in the decode file. Nothing here is an in-game result: every Game cell is UNTESTED",
             "until Jay or gta films it.", ""]
    for card in ("confetti", "marbles"):
        lines += [f"## {card.capitalize()}", "",
                  "| Control | UI value (unit) | Range | Default <- source (pack, key, value) | Writes | Formula | "
                  "Stages | Sim law | Live patch |", "|---|---|---|---|---|---|---|---|---|"]
        for c in (x for x in CONTROLS if x["card"] == card):
            rng = headshot.RANGES.get(c["key"]) or headshot_parity.RANGES.get(c["key"])
            if rng is None:
                rng = (headshot_parity.CHOICES.get(c["key"]) or headshot.CHOICES.get(c["key"]) or
                       (("on", "off") if isinstance(c["default"], bool) else ("#RRGGBB",)))
                rng_s = " / ".join(str(x) for x in rng)
            else:
                rng_s = f"{rng[0]:g}-{rng[1]:g}"
            src = "; ".join(f"{s['ref']} `{'.'.join(s['path'][-2:])}` = {_cell(s['value'])}"
                            + (f" ({s['match']})" if s["match"] not in ("equal",) else "") for s in c["source"])
            ops = c["ops"]
            who = {"registry": f"types-v1.json {ops[1]}.{ops[2]}" if ops[0] == "registry" else "",
                   "map": f"control_map.{ops[1]}", "headshot": f"headshot.{ops[1]}",
                   "parity": f"headshot_parity.{ops[1]}"}[ops[0]]
            patch = c["patch"]["kind"] if c["patch"] else "waits for the export"
            lines.append(f"| {c['label']} `{c['key']}` | {c['unit']} | {rng_s} | {c['default']} <- {src} | "
                         f"{'<br>'.join('`' + w + '`' if '/' in w and ' ' not in w else w for w in c['writes'])} "
                         f"({who}) | {c['formula']} | {', '.join(c['stages'])} | {c['sim']['kind']} | {patch} |")
        lines.append("")
    lines += ["Other card keys (own track): " + "; ".join(f"`{k}`: {v}" for k, v in OTHER.items()) + ".", "",
              "## Motion stages and their timeline (the sim model)", "",
              "Symbols per particle (the sim draws each between the key's min and max): `s` speed scalar, `d`",
              "dampening x the emitter's dampening scalar, `a` acceleration z x the accel scalar, `L` life, `P`",
              "particle playback (emitter x event x effect), `Z` played zoom, `sp` / `tp` the spawn / target points",
              "(x Z, metres). The sim moves",
              "particles in real seconds and ages them at `P`: playback sets life and spawn timing, not travel (open",
              "question for the game: HANDBOOK \"Playback vs motion\").", "",
              f"Velocity model: `target` (velocity = s x tp) unless the exported rule is one of our copies and the "
              f"filmed pull-in applies: the creation inner radius is past the target reach, or the target centre "
              f"sits inside its own radius and the shell outer is >= {VELOCITY['aimRatio']:g} x that radius. Reach = "
              f"target outer + |target position|. A target offset from the hit (the old reverse ellipsoid) stays on "
              f"`target`, which scatters. A point on the hit pulls in (`aim`: velocity = s x (tp - sp)). The sim "
              f"decides from the exported domains only (no UI key).", "",
              "Reverse comes two ways (parity input v2), and the map writes both: a big birth shell with positive",
              "speed (E, H, I: the Birth shell / Converge rows scale the domains) and a negative speed (the stock",
              "gumball: the Direction row negates the speed scalar's min and max). They are not the same motion: the",
              "shell form starts wide and converges; the negative form throws pieces backwards from where they spawn.",
              "",
              "### Calibration (an explicit parameter, never a fitted timing)", "",
              "The sim's unit and scale calibration is `MMSim.CALIBRATION` (TOLERANCE.md section 8): `callScale` (call",
              "/ DAT scale on domains and speeds), `timeScale` (the playback chain on the step), `motionAtPlayback`",
              "(motion also steps at the playback rate), `matrixVel` (the bone velocity MatrixWeight follow and",
              "distance trails read) and `frames` (how an Acceleration ReferenceSpace is oriented). Every default is",
              "identity, every row's sim law here holds with the default, and no value is fitted to a clip being",
              "judged. Reference I's decoded travel is 7-15x slower than its clip: with identity calibration that gap",
              "shows in the sim, as it should, until an independent measurement supplies the factor.", ""]
    for motion, stages in STAGES.items():
        lines += [f"### {motion}", "", "| Stage | When | Formula | Observed in |", "|---|---|---|---|"]
        lines += [f"| {s['stage']} | {s['when']} | {s['formula']} | {s['observed']} |" for s in stages]
        lines.append("")
    lines += ["### Timeline of each reference (its decoded first unit, the sim model)", "",
              "Measured by `predict()`: the closed form of the sim's step per particle, over particles drawn as the",
              "sim draws them (no ground, no Noise: the random walk has no closed form; the Wobble row has its own",
              "sim law). Distances are metres from the kill point; seconds are real time. The same formulas on our",
              "exported copies are checked against the sim in `tests/test_control_map.py` (Timeline).",
              "",
              "| Ref | Motion | Model | Stage | From (s) | To (s) | Measure |", "|---|---|---|---|---|---|---|"]
    for ref, (motion, r) in reference_summaries().items():
        for row in timeline(r, motion):
            lines.append(f"| {ref} | {motion} | {row['model']} | {row['stage']} | {_t(row['t0'])} | {_t(row['t1'])} | "
                         f"{row['size']} |")
    lines += ["", "## Slots we don't reproduce, by name", "",
              "Each one is named with its rule, slot and key, and the reason. Generated from the reference table",
              "(PARITY-TABLE.md scope `art` / `gap`) plus the texture slot of each copy.", "",
              "| Ref | Reference unit -> our rule | Slot | Keys | Reason |", "|---|---|---|---|---|"]
    lines += [f"| {s['ref']} | `{s['unit']}` -> `{s['rule']}` | {s['slot']} | {s['keys']} | {s['why']} |"
              for s in unreproduced()]
    lines.append("")
    return "\n".join(lines)


_NO_NAME = "the numbers-only decode carries no texture name; "
TEXTURE_SLOT = {
    "C": ("particle shader texture (diffusetex2)", _NO_NAME + "our copies draw the game's own "
                                                   "ptfx_multi_sheet_003_debris (CONFETTI_RE)"),
    "E": ("particle shader texture (diffusetex2)", _NO_NAME + "our copy draws the stock debris sheet as C"),
    "H": ("particle shader texture (diffusetex2)", "H draws its own sprite sheet (third-party art, not shipped); our "
                                                   "copy draws the stock gumball sheet ptfx_model_multi_objects_02"),
    "I": ("particle shader texture (diffusetex2)", _NO_NAME + "our copy draws the stock gumball sheet "
                                                   "ptfx_model_multi_objects_02; I's colour keys are claimed"),
    "M": ("particle shader texture (diffusetex2)", "the RE packs' gumball draws ptfx_model_multi_objects_02 "
                                                   "(re-marbles texture); ours is the same stock sheet"),
    "F": ("particle shader texture (diffusetex2)", "F's textures are third-party art (only their size and alpha "
                                                   "range are in the extract, none shipped); the Firework preset draws "
                                                   "its own sprites and the buyer's shell PNG on sp_picture")}


def _slot(path: str) -> Tuple[str, str]:
    parts = path.split("/")
    if parts[0] == "evolvedLod":
        return "emitter LOD evolution", parts[1]
    if parts[:2] == ["particle", "shader"]:
        return "particle shader", parts[2]
    if parts[:2] == ["particle", "behaviours"]:
        return f"particle behaviour {parts[2]}", "(the behaviour)"
    if parts[:2] == ["particle", "spawner"]:
        return "particle effect spawner", parts[2]
    if path == "particle/texture":
        return "particle texture", "(size, alpha range)"
    if parts[0] == "particle":
        return f"particle behaviour {parts[1]}", parts[2]
    return parts[0], parts[-1]


def unreproduced() -> List[Dict[str, str]]:
    """Every reference slot we don't reproduce: art / gap rows of the reference table, grouped by unit and slot, and
    each copy's texture slot. Never a blanket "can't replicate": a slot, its keys and the reason."""
    from modmaker import parity_refs as pr
    out: List[Dict[str, str]] = []
    for s in pr.REFERENCES:
        if s.get("blocked"):
            out.append({"ref": "firework", "unit": "-", "rule": "-", "slot": "every slot", "keys": "-",
                        "why": "BLOCKED: " + s["blocked"]})
            continue
        groups: Dict[Tuple[str, str, str], Dict[str, Any]] = {}
        for row in pr.table(s, pr.stock_zooms().get(s["id"])):
            if row["scope"] == "claim":
                continue
            slot, key = _slot(row["path"])
            g = groups.setdefault((row["unit"], ", ".join(row["rules"]), slot),
                                  {"keys": [], "why": "", "scope": row["scope"]})
            if key not in g["keys"]:
                g["keys"].append(key)
            if not g["why"] or g["why"].startswith("same as"):
                g["why"] = row["why"]
        for (unit, rules, slot), g in sorted(groups.items()):
            out.append({"ref": s["ref"], "unit": unit, "rule": rules, "slot": slot,
                        "keys": ", ".join(k if k.startswith("(") else f"`{k}`" for k in g["keys"]),
                        "why": f"{g['scope']}: {g['why']}"})
        slot, why = TEXTURE_SLOT[s["ref"]]
        first = next(iter(s["units"].items()))
        out.append({"ref": s["ref"], "unit": first[0], "rule": ", ".join(first[1]), "slot": slot,
                    "keys": "`TextureName`", "why": why})
    return out


def main() -> int:
    for rel, text in ((DOC_MD, doc_md()), (PAGE_DATA_JS, page_data_js())):
        path = os.path.join(REPO, *rel)
        with open(path, "w", encoding="utf-8", newline="\n") as fh:
            fh.write(text)
        print("wrote", os.path.join(*rel))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
