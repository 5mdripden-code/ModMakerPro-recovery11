"""Registries: game slots and texture-library categories.

A *slot* is where a texture goes in a pack (the particle rules it re-points, its game size, blend and the channel that
carries the shape). A *category* is one library (one manifest) and feeds exactly one slot. Several categories can feed
the same slot: Flash, Hit markers and Glow are all looks for the one ``sp_flash`` sprite.

Adding a new effect is one ``Slot`` row (and one ``Category`` row per library). Nothing else in the app changes.
Specs follow ctx/texlib/libraries/README.md (Dec 14 2026) and Jay's 3:42 AM feedback:
- chain / Cuban link tracers on hold (the fixed-colour metal mechanism stays: ``kind == "fixed"``),
- no name-tag category,
- 3:59 AM: shape-spark textures rejected outright; no shape-sparks category (a later category is one row here),
- 4:04 AM: the redone confetti (libraries-confetti-v2) is approved, so confetti is live.
- 4:04 AM: the stock GTA texture is ALWAYS the default; a library look is opt-in (no ``texlib-*`` key = stock).
A category with ``status = "coming-soon"`` (or one with no entries) shows a clean "Coming soon" card in the picker and
offers no looks; that is how a category waits for new art.
"""
from __future__ import annotations

from dataclasses import asdict, dataclass, field
from typing import Any, Dict, List, Optional, Tuple

ADDITIVE = "additive"
ALPHA = "alpha"
LUMINANCE = "luminance"          # the shape is the brightness (additive sprites ignore alpha)
ALPHA_CH = "alpha"               # the shape is the alpha (alpha-blended sprites)

LIVE = "live"
COMING_SOON = "coming-soon"

VEG = "veg"                      # 1.8.3: a vegetation texture (the Trees tab's Bush texture), not a particle slot

TINTABLE = "tintable"            # white / grey art, the app tints it (the colour keys multiply it; drawn with DiffuseMode 0)
FIXED = "fixed"                  # baked colour (metals with shine): drawn as it is (white keys), no tint


@dataclass(frozen=True)
class Slot:
    id: str
    label: str
    route: str                    # "rules": re-point particle rules | "tracer": tracer style | "veg": bush leaves
    width: int
    height: int
    blend: str
    channel: str
    rules: Tuple[str, ...] = ()
    frames_pin: Optional[str] = "0"  # stock sheets animate frames; a library picture is one frame
    align: Optional[str] = None      # "streak" for velocity-aligned sprites, None keeps the rule's own
    pad: float = 0.06                # at least 6% clear border so mips do not clip
    core_white: bool = False         # additive art keeps a white-hot core under the tint
    tint_default: str = ""           # "" = the effect's own colour keys stay (tint follows the card colour)

    @property
    def texture(self) -> str:
        """The pack texture this slot installs (never a stock or My picture name)."""
        return "ptfx_sp_tl_" + self.id.replace("-", "_")


@dataclass(frozen=True)
class Category:
    id: str
    label: str
    slot: str
    status: str = LIVE
    blurb: str = ""
    tags: Tuple[str, ...] = field(default_factory=tuple)


SLOTS: Tuple[Slot, ...] = (
    Slot("tracer", "Tracers", "tracer", 512, 1024, ADDITIVE, LUMINANCE, frames_pin=None, core_white=True),   # 1.8.2: the 4x tracer picture (tracer_textures.PICTURE)
    Slot("flash", "Flash", "rules", 256, 256, ADDITIVE, LUMINANCE, rules=("sp_flash",), core_white=True),
    Slot("smoke", "Smoke", "rules", 256, 256, ALPHA, ALPHA_CH, rules=("sp_smoke", "sp_smoke_big")),
    Slot("sparks", "Sparks", "rules", 256, 256, ADDITIVE, LUMINANCE, rules=("sp_sparks",), align="streak",
         core_white=True),
    Slot("glitter", "Glitter", "rules", 256, 256, ADDITIVE, LUMINANCE, rules=("sp_glitter",)),
    Slot("marbles", "Marbles", "rules", 256, 256, ALPHA, ALPHA_CH,
         rules=("sp_marbles", "sp_marbles_c2", "sp_marbles_c3")),
    Slot("confetti", "Confetti", "rules", 256, 256, ALPHA, ALPHA_CH,
         rules=("sp_confetti_w", "sp_confetti_g", "sp_confetti_r", "sp_confetti_y", "sp_confetti_b")),
    # Blood plays the game's own blood rules (bloodfx.dat rows point at stock ptfx). A blood look re-points the
    # head-shot blood sprites of this pack's core at the look; everything else about blood stays stock.
    Slot("blood", "Blood", "rules", 256, 256, ALPHA, ALPHA_CH,
         rules=("blood_headshot_squib", "blood_entry_blood_spray", "blood_entry_blood_squib", "blood_mist",
                "blood_entry_blood_dir")),
    # 1.7.6 integ: no sky slot. Sky patterns are claude/n176-sky's feature (Sky page, modmaker/sky_pattern.py);
    # texlib's M5 sky slot was dropped in the merge (texlib-DECISIONS item 5).
    # 1.8.3 (Jay: "i didnt see a texture library or texture swap for bushes"): the Trees & bushes tab's Bush texture.
    # Not a particle slot (route "veg"): the picture goes on the leaf diffuse maps of the bush models of a trees pack
    # (modmaker/veg_texswap.py), never into a particle pack (texlib.export / params / pipeline.prepare only take
    # route "rules"). Its choice is a Trees tab setting, not a design key.
    Slot("bushes", "Bushes", VEG, 256, 256, ALPHA, ALPHA_CH, frames_pin=None, pad=0.0),
)

CATEGORIES: Tuple[Category, ...] = (
    Category("tracers", "Tracers", "tracer", blurb="Bullet tracer line styles."),
    Category("flash", "Flash", "flash", blurb="Muzzle and impact flashes."),
    Category("hit-markers", "Hit markers", "flash", blurb="A marker that pops where the shot lands."),
    Category("glow", "Glow", "flash", blurb="Soft glows and halos."),
    Category("smoke", "Smoke", "smoke", blurb="Puffs, wisps and trails."),
    Category("sparks", "Sparks", "sparks", blurb="Streaks that stretch along their motion."),
    Category("glitter", "Glitter", "glitter", blurb="Sparkles, crystals and sequins."),
    Category("confetti", "Confetti", "confetti", blurb="Paper, foil and streamers."),
    Category("blood", "Blood", "blood", blurb="Splats, sprays and mist."),
    Category("marbles", "Marbles", "marbles", blurb="Shaded marbles."),
    Category("bushes", "Bushes", "bushes", blurb="Sculpted leaf textures for the bushes of a trees pack."),
)

# 1.8.1 (Jay, Dec 20 2026): the 55 older built-in looks of the nine swappable categories were removed from
# texlib-content/ (their names overlapped the ChatGPT sprite-sheet textures; two sets of the same thing). Only the
# sprite-sheet textures stay, plus Stock GTA (the default, never a library entry); tracers are untouched. A saved
# design or preset that still names one (``texlib-<slot>`` = {"category": "smoke", "id": "billow-puff", ...}) loads
# as before and reads as Stock GTA: export.selection drops it, and the page gets this list (bridge.page "retired")
# so the picker row and the sim show stock too. Never raises. Kept here: the preview worker ships this module loose.
REMOVED: Dict[str, Tuple[str, ...]] = {
    "flash": ("soft-burst", "starburst-cross", "muzzle-star", "impact-sparks", "ring-shock", "anamorphic", "ember-pop"),
    "hit-markers": ("classic-x", "thick-x", "crosshair-tick", "headshot-x", "headshot-skull", "ring-pop"),
    "glow": ("soft-glow", "hot-core", "bokeh-disc", "halo-ring", "hex-flare"),
    "smoke": ("billow-puff", "dense-cluster", "soft-cloud", "torn-puff", "wisp", "curl", "rising-plume", "smoke-ring"),
    "sparks": ("bolt", "comet", "ember", "needle", "twin"),
    "glitter": ("star-twinkle-4", "star-twinkle-8", "star-twinkle-6", "diamond-dust"),
    "confetti": ("foil-heart", "foil-rect", "foil-star", "money", "paper-fold", "paper-rect", "sequin",
                 "streamer-crepe", "streamer-foil"),
    "blood": ("splat", "splat-fine", "heavy-splat", "spray-mist-side", "fine-mist", "drip"),
    "marbles": ("catseye", "chrome", "galaxy", "glass", "pearl"),
}


def removed(cid: Any, tid: Any) -> bool:
    """True for one of the removed built-in looks (never a user upload: those are ``my-<sha>``)."""
    return str(tid or "").strip().lower() in REMOVED.get(str(cid or "").strip(), ())


# 1.9.3 (Jay, 27 Dec 2026: "Every glitter texture must be a single, standalone particle"): these show several particles in one
# picture, so the game would draw clumps. They are not offered any more. Their files stay in the library: a design that uses one
# loads, plays and exports as before. Measured and looked at: tools/texlib_single.py, tests/test_193_glitter_single.py.
# The three sheets GL1 to GL3 are on the server only: each of their 48 is a cloud of stars, or a shape with small ones around it.
HIDDEN: Dict[str, Tuple[str, ...]] = {
    "glitter": tuple(f"glitter-01-sparkles-shimmer-{n:02d}" for n in (8, 9, 10, 11, 12, 15, 16))
    + tuple(f"glitter-02-crystals-sequins-{n:02d}" for n in (4, 10, 13, 14, 15, 16))
    + tuple(f"glitter-v2-gl{sheet}-{n:02d}" for sheet in (1, 2, 3) for n in range(1, 17)),
}


def offered(cid: Any, rows: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """The entries of a library that its list shows."""
    gone = HIDDEN.get(str(cid or ""), ())
    return [e for e in rows if e.get("id") not in gone] if gone else rows


_SLOT = {s.id: s for s in SLOTS}
_CAT = {c.id: c for c in CATEGORIES}


def slot(sid: str) -> Optional[Slot]:
    return _SLOT.get(str(sid or ""))


def category(cid: str) -> Optional[Category]:
    return _CAT.get(str(cid or ""))


def categories_for(sid: str) -> List[Category]:
    return [c for c in CATEGORIES if c.slot == sid]


def design_key(sid: str) -> str:
    """The design param that holds a slot's choice (a JSON object string or a dict)."""
    return "texlib-" + sid


DESIGN_KEYS: Tuple[str, ...] = tuple(design_key(s.id) for s in SLOTS)


def page() -> Dict[str, Any]:
    """What the picker needs to draw (no paths, no entries)."""
    out_slots = []
    for s in SLOTS:
        row = asdict(s)
        row["texture"] = s.texture
        row["key"] = design_key(s.id)
        row["categories"] = [c.id for c in categories_for(s.id)]
        out_slots.append(row)
    return {"slots": out_slots, "categories": [asdict(c) for c in CATEGORIES]}
