"""FX plug-ins: features that hook into the export and the app through ONE call per shared file.

Jay, Dec 14 2026: "new features should be quick drop-ins, adding things breaks things". A plug-in is a module in
``PLUGINS``; the shared files (host_motion, event_budget, export_check, glitter_layer, preview_effects_host,
webbridge) each call the matching function here once, and know nothing about the feature.

A plug-in module may define (all optional except KEYS / enabled):
  KEYS                       design keys it owns (never in DEFAULT_UI; a missing key = off)
  enabled() -> bool          its flag; off = the keys are refused, dropped on load, and the export is untouched
  clean(name, value)         the stored value, or ValueError with a user sentence
  check(ui) -> str           after a change: "" or a sentence that refuses the change (e.g. over the layer limit)
  plan(ui) -> dict           its part of host_motion.plan (JSON-able); {} = nothing to do
  apply(xml, motion) -> xml  its edit of the work XML (runs last in host_motion.apply, in plug-in order)
  built_ok(events, motion)   True / False when it owns the kill effect's event list, None when it does not
  limit(motion) -> int       the event ceiling it allows (None = not its business)
  expected_layers(motion, base) -> list   the layers the layer check must find (None = not its business)
  needs_work_dir(motion)     True when its apply writes texture files next to the work XML
  CARDS = True               its edit is for the pieces of a Blood FX card (Confetti, Marbles). An export writes those after
                             host_motion.apply, so it runs the edit once more on the finished rules (finish_cards)
  finish(xml, motion) -> xml its edit there, for one that is made on the finished rules only (fx_flipbook: Smoke, Flash)
  settle(ui, loaded, found)  after a design's keys were taken over: what an older design needs changed
  saved_note(loaded) -> str  a line for the customer about a design that is being opened; "" = nothing to say
  upload_slots() -> dict     slot -> key for dropped pictures (save_upload)

Rule: with every plug-in flag off, or no plug-in key in the design, every function here returns the neutral answer
({} / None / False / the input unchanged), so every export is byte-identical to the build without plug-ins.
"""
from __future__ import annotations

import base64
import importlib
import os
import re
from typing import Any, Dict, List, Optional, Sequence

PLUGINS = ("sprite_fx", "victim_flash", "tag_flipbook", "bfx_flipbook", "confetti_floor", "fx_flipbook", "anim_nametag", "anim_nametag_tag",
           "anim_tag_clip", "marble_3d", "confetti_3d", "nametag_3d", "library_picker", "ui_preview", "shards")


def _modules() -> List[Any]:
    out = []
    for name in PLUGINS:
        try:
            out.append(importlib.import_module("modmaker." + name))
        except ImportError as exc:      # a plug-in file missing from a build: the feature is off, never a crash
            if getattr(exc, "name", "") not in ("modmaker." + name, name):
                raise
    return out


def _on(mod: Any) -> bool:
    try:
        return bool(mod.enabled())
    except Exception:
        return False


def _owner(name: Any) -> Optional[Any]:
    for mod in _modules():
        if name in getattr(mod, "KEYS", ()):
            return mod
    return None


# --------------------------------------------------------------------------- design keys (webbridge)
def keys() -> List[str]:
    """Every key the app may hold right now (flags on)."""
    out: List[str] = []
    for mod in _modules():
        if _on(mod):
            out.extend(mod.KEYS)
    return out


def all_keys() -> List[str]:
    out: List[str] = []
    for mod in _modules():
        out.extend(getattr(mod, "KEYS", ()))
    return out


def known(name: Any) -> bool:
    mod = _owner(name)
    return mod is not None and _on(mod)


def clean(name: str, value: Any) -> Any:
    mod = _owner(name)
    if mod is None or not _on(mod):
        raise ValueError(f"Unknown param {name}")
    return mod.clean(name, value) if hasattr(mod, "clean") else value


def set_param(ui: Dict[str, Any], name: str, value: Any) -> Dict[str, Any]:
    """setParam for a plug-in key: clean, store, then the plug-in's whole-design check (refused = put back)."""
    mod = _owner(name)
    try:
        got = clean(name, value)
    except ValueError as exc:
        if value is None and mod is not None and _on(mod):      # Undo of its first change: it was not there before
            ui.pop(name, None)
            return {"ok": True, "value": None}
        return {"ok": False, "error": str(exc)}
    had, old = name in ui, ui.get(name)
    ui[name] = got
    problem = mod.check(ui) if hasattr(mod, "check") else ""
    if problem:
        if had:
            ui[name] = old
        else:
            ui.pop(name, None)
        return {"ok": False, "code": "layer_cap", "error": problem}
    if hasattr(mod, "picked"):
        mod.picked(ui, name, old)
    return {"ok": True, "value": got}


def take_loaded(ui: Dict[str, Any], loaded: Dict[str, Any], snapshot: bool = True) -> None:
    """Move plug-in keys of a loaded design into ``ui`` (removed from ``loaded`` either way). Flag off: dropped.
    ``snapshot`` (a full saved design): a key the file does not carry is removed, so an older design loads with the
    feature off and never inherits it from the design that was on screen."""
    for mod in _modules():
        found = {key: loaded.pop(key) for key in getattr(mod, "KEYS", ()) if key in loaded}
        if not _on(mod):
            continue
        for key in mod.KEYS:
            if key in found:
                try:
                    ui[key] = mod.clean(key, found[key]) if hasattr(mod, "clean") else found[key]
                    continue
                except ValueError:
                    pass
                ui.pop(key, None)
            elif snapshot:
                ui.pop(key, None)
        if hasattr(mod, "settle"):
            mod.settle(ui, loaded, found)


def saved_note(loaded: Dict[str, Any]) -> str:
    """What the plug-ins that are on have to say about a design that is being opened. Ask before take_loaded."""
    return " ".join(n for n in (mod.saved_note(loaded) for mod in _modules() if _on(mod) and hasattr(mod, "saved_note")) if n)


def hide_disabled(params: Dict[str, Any]) -> Dict[str, Any]:
    """The page only sees a plug-in's keys while its flag is on (the same rule as the export)."""
    for mod in _modules():
        if not _on(mod):
            for key in getattr(mod, "KEYS", ()):
                params.pop(key, None)
    return params


def info(ui: Dict[str, Any]) -> Dict[str, Any]:
    """{"on": {name: bool}, name: panel data} for the page (getPluginInfo). Panel data only for plug-ins that are on."""
    out: Dict[str, Any] = {"on": {}}
    for mod in _modules():
        name = getattr(mod, "NAME", None)
        if not name:
            continue
        out["on"][name] = _on(mod)
        if out["on"][name] and hasattr(mod, "info"):
            out[name] = mod.info(ui or {})
    return out


# --------------------------------------------------------------------------- export (host_motion, event_budget, export_check)
def motion(ui: Dict[str, Any]) -> Dict[str, Any]:
    """The plug-ins' part of host_motion.plan. {} for a design without plug-in keys or with the flags off."""
    out: Dict[str, Any] = {}
    for mod in _modules():
        if _on(mod) and hasattr(mod, "plan"):
            out.update(mod.plan(ui or {}) or {})
    return out


def apply(xml: str, motion_plan: Optional[Dict[str, Any]]) -> str:
    """Each plug-in's edit, in PLUGINS order. Runs in the preview workers too (no flag read there: the plan decided)."""
    if not xml or not motion_plan:
        return xml
    for mod in _modules():
        if hasattr(mod, "apply"):
            xml = mod.apply(xml, motion_plan)
    return xml


def finish_cards(out_dir: str, motion_plan: Optional[Dict[str, Any]], on_line: Any = None, rebuild: Any = None) -> Dict[str, Any]:
    """The export step after the pack builder's, which is the one that writes the cards' pieces: the plug-ins with CARDS edit them
    now. The preview workers write the cards first, so they need no such step. Without a plan of theirs no file is opened."""
    mods = [mod for mod in _modules() if getattr(mod, "CARDS", False) and (motion_plan or {}).get(mod.NAME)]
    if not mods:
        return {"ok": True, "notes": [], "changed": False}
    from modmaker import export_session
    from modmaker.stock_effects import _newest_rpf, _rebuild
    path = os.path.join(out_dir, "_work", "core.ypt.xml")
    with export_session.opened(path, newline="") as fh:
        before = xml = fh.read()
    for mod in mods:
        xml = (getattr(mod, "finish", None) or mod.apply)(xml, dict(motion_plan, workDir=os.path.dirname(path)))
    if xml == before:
        return {"ok": True, "notes": [], "changed": False}
    with export_session.opened(path, "w", newline="") as fh:
        fh.write(xml)
    rpf = _newest_rpf(out_dir)
    if (rebuild is None and rpf and export_session.defer_build(path, rpf)) or (rebuild or _rebuild)(path, rpf):
        return {"ok": True, "notes": [], "changed": True}
    note = "card pieces: yptool rebuild failed, so the pack was not saved"
    if on_line:
        on_line(note)
    return {"ok": False, "notes": [note], "changed": False}


def built_ok(events: Sequence[str], motion_plan: Optional[Dict[str, Any]]) -> Optional[bool]:
    for mod in _modules():
        if motion_plan and hasattr(mod, "built_ok"):
            got = mod.built_ok(list(events), motion_plan)
            if got is not None:
                return bool(got)
    return None


def added_events(motion_plan: Optional[Dict[str, Any]]) -> List[str]:
    """Events plug-ins put on top of a hook they do not own (e.g. the Victim flash on the template). [] = none."""
    out: List[str] = []
    for mod in _modules():
        if motion_plan and hasattr(mod, "added_events"):
            out.extend(name for name in mod.added_events(motion_plan) or [] if name not in out)
    return out


def host_events(events: Sequence[str], motion_plan: Optional[Dict[str, Any]]) -> Optional[List[str]]:
    """The hook as its host built it: ``events`` without the plug-ins' added events. None = refuse (an added event is
    missing or doubled). No added events: ``events`` unchanged."""
    names = [str(name) for name in events]
    added = added_events(motion_plan)
    if not added:
        return names
    if any(names.count(name) != 1 for name in added):
        return None
    return [name for name in names if name not in added]


def limit(motion_plan: Optional[Dict[str, Any]]) -> Optional[int]:
    for mod in _modules():
        if motion_plan and hasattr(mod, "limit"):
            got = mod.limit(motion_plan)
            if got is not None:
                return int(got)
    return None


def expected_layers(motion_plan: Optional[Dict[str, Any]], base: Sequence[str]) -> Optional[List[str]]:
    """A chain: each plug-in may replace or extend the list the previous one left. None = no plug-in had a say."""
    want, changed = list(base), False
    for mod in _modules():
        if motion_plan and hasattr(mod, "expected_layers"):
            got = mod.expected_layers(motion_plan, list(want))
            if got is not None:
                want, changed = list(got), True
    return want if changed else None


def needs_work_dir(motion_plan: Any) -> bool:
    if not isinstance(motion_plan, dict) or not motion_plan:
        return False
    return any(hasattr(mod, "needs_work_dir") and mod.needs_work_dir(motion_plan) for mod in _modules())


# --------------------------------------------------------------------------- pictures
MAX_UPLOAD = 8 * 1024 * 1024


def upload_key(slot: str) -> Optional[str]:
    for mod in _modules():
        if _on(mod) and hasattr(mod, "upload_slots"):
            key = mod.upload_slots().get(str(slot or ""))
            if key:
                return key
    return None


def save_upload(slot: str, name: str, data_url: str, folder: str) -> Dict[str, Any]:
    """Write a dropped PNG for a plug-in picture slot. Returns {"ok", "key", "path", "slot"} or a copyable error."""
    key = upload_key(slot)
    if not key:
        return {"ok": False, "error": "Unknown picture slot"}
    match = re.match(r"data:image/png;base64,(.+)$", str(data_url or ""), re.S)
    if not match:
        return {"ok": False, "error": "Drop a PNG file (frames need transparency)"}
    try:
        raw = base64.b64decode(match.group(1), validate=False)
    except (ValueError, TypeError):
        return {"ok": False, "error": "That file could not be read"}
    if not raw or len(raw) > MAX_UPLOAD:
        return {"ok": False, "error": "That file is too big (max 8 MB)"}
    if not raw.startswith(b"\x89PNG\r\n\x1a\n"):
        return {"ok": False, "error": "That file is not a PNG"}
    stem = re.sub(r"[^A-Za-z0-9_.-]+", "_", os.path.splitext(os.path.basename(str(name or "frame")))[0])[:40] or "frame"
    from modmaker import settings
    path = settings.keep_picture(folder, f"{re.sub(r'[^A-Za-z0-9_-]+', '_', str(slot))}-{stem}", raw)
    return {"ok": True, "key": key, "path": path, "slot": slot}
