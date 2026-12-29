"""ModMaker host helper, run by the ENGINE's own python (engine\\py\\python.exe), never imported by the app.

Runs gta's killfx.py build maths in-process WITHOUT packing anything: the yptool step is intercepted right
after killfx writes its edited core.ypt.xml into a temp work folder, texture copies are stubbed, and the
resolved sp_* + blood_stab rules are extracted with modmaker/engine_child/extract_rules.py
(same shape as MMSimRules.resolve()). The temp folder is deleted. Engine files are not modified.

stdin: {"tools": <engine\\tools>, "extract": <modmaker\\engine_child\\extract_rules.py>, "args": [killfx build args]}
stdout: one JSON line {"ok": true, "rules": [...], "log": [...], "variant": "grow"|"same"} or {"ok": false, "error": "..."}
"""
import importlib.util, io, json, os, shutil, sys, tempfile, contextlib

EFFECTS = {"kill": "scr_firework_indep_spiral_burst_rwb", "blood": "blood_stab"}
DICTS = ("EffectRuleDictionary", "EmitterRuleDictionary", "ParticleRuleDictionary")
# Same markers as preview_effects.py. Stripped here, not by an import: this file is run
# by engine\\py, which cannot read the PyInstaller archive. killfx only has build and sign.
_HOST_SPREAD = "--particle-spread"
_HOST_TINT = "--picture-tint"
_HOST_SPRAY = "--particle-spray"
_HOST_SIZE = "--picture-size"
_HOST_LIFE = "--spark-life"     # event_budget.scale_spark_life factor, before the motion
_HOST_MOTION = "--host-motion"   # modmaker/host_motion.py plan(): the export's motion edits, applied last
_HOST_HEADSHOT = "--headshot-plan"   # modmaker/headshot.py preview_args(): the Blood FX builder's headshot edits, after the motion
_HEADSHOT = {"value": None}


def _modmaker(name):
    root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    if root not in sys.path:
        sys.path.insert(0, root)
    try:
        return __import__("modmaker." + name, fromlist=[name])
    except Exception:
        return None


def _host_markers(kargs):
    """Drop host markers before killfx sees the command."""
    out, spread, tints, spray, sizes, motion, life = [], None, {}, None, {}, None, None
    args = list(kargs)
    _HEADSHOT["value"] = None
    index = 0
    while index < len(args):
        flag = args[index]
        if flag == _HOST_HEADSHOT:
            if index + 1 < len(args):
                _HEADSHOT["value"] = str(args[index + 1])
            index += 2
            continue
        if flag == "--host-effect":   # stock_effects.preview_marker: killfx has no such flag (the sim draws the effect itself)
            index += 2 if index + 1 < len(args) else 1
            continue
        if flag == _HOST_SPREAD or flag == _HOST_TINT or flag == _HOST_SPRAY or flag == _HOST_SIZE or flag == _HOST_MOTION or flag == _HOST_LIFE:
            if index + 1 < len(args) and not str(args[index + 1]).startswith("--"):
                value = args[index + 1]
                if flag == _HOST_SPREAD:
                    try:
                        spread = float(value)
                    except (TypeError, ValueError):
                        spread = None
                elif flag == _HOST_SPRAY:
                    spray = str(value)
                elif flag == _HOST_MOTION:
                    motion = str(value)
                elif flag == _HOST_LIFE:
                    try:
                        life = float(value)
                    except (TypeError, ValueError):
                        life = None
                elif flag == _HOST_SIZE:
                    name, sep, factor = str(value).partition("=")
                    if sep and name:
                        try:
                            sizes[name] = float(factor)
                        except (TypeError, ValueError):
                            pass
                else:
                    name, sep, colour = str(value).partition("=")
                    if sep and name and colour:
                        tints[name] = colour
                index += 2
            else:
                index += 1
            continue
        out.append(flag)
        index += 1
    return out, spread, tints, spray, sizes, motion, life


# Names the page checks. A name is included only when that edit is in the document, so a
# hook that does not see its name draws the effect instead of leaving it out.
_PRESENT = (("name-tag", "<Name>sp_sign</Name>"), ("marbles", "<Name>sp_marbles</Name>"),
            ("confetti", "<Name>sp_confetti_"), ("sparks", "<Name>sp_sparks</Name>"),
            ("smoke", "<Name>sp_smoke</Name>"))


def effect_steps(text):
    """Edits the document actually contains, in a stable order."""
    if not text:
        return []
    return [name for name, needle in _PRESENT if needle in text]


def _marker_grows(payload):
    """True when the marker asked for a size move or extra that must not be drawn twice (Shrink may be)."""
    try:
        data = json.loads(str(payload))
    except (TypeError, ValueError):
        return False
    shapes = (((data.get("plan") or {}).get("headshot") or {}).get("shapes") or {})
    morphs = shapes.get("sizeMorph") or {}
    if any(shapes.get(name) for name in ("mixed", "flicker", "fadeIn")):
        return True
    return any(kind not in ("none", "shrink") for kind in morphs.values())


def morph_step(payload, changed):
    """Name the size step only when the host wrote it, so the page does not change the curve again."""
    return ["morph"] if changed and _marker_grows(payload) else []


def _lock_shaders(xml_path):
    """The export's 1.0.0 smoke and spark shaders, so the preview draws what the pack draws."""
    lock = _modmaker("shader_lock")
    if lock is None:
        return False
    try:
        text = open(xml_path, encoding="utf-8").read()
        # The preview table, explicitly: with no table, apply() asks entitlement (an app-only .pyd) for the v3 recipe.
        locked = lock.apply(text, lock.LOCK)
    except Exception:
        return False
    if locked != text:
        open(xml_path, "w", encoding="utf-8").write(locked)
        return True
    return False


def _steady_sign_glow(xml_path):
    """host_motion.steady_sign_glow, as event_budget.finish runs it on every export: the name tag opens at its steady
    glow (1.7.4 tagglow), so the preview draws the exported keys."""
    mod = _modmaker("host_motion")
    if mod is None or not hasattr(mod, "steady_sign_glow"):
        return False
    with open(xml_path, encoding="utf-8") as fh:
        text = fh.read()
    patched = mod.steady_sign_glow(text)
    if patched == text:
        return False
    with open(xml_path, "w", encoding="utf-8") as fh:
        fh.write(patched)
    return True


def _patch_work(xml_path, spread, tints, spray=None, sizes=None, motion=None, life=None):
    """Host edits after killfx, in the export's order. Returns the host steps it applied."""
    if not xml_path or not os.path.isfile(xml_path):
        return []
    steps = []
    if _lock_shaders(xml_path):
        steps.append("shader-lock")
    if _steady_sign_glow(xml_path):
        steps.append("sign-glow")
    if spread is not None:
        burst = _modmaker("particle_burst")
        if burst is not None:
            burst.patch_file(xml_path, spread, spray or "exit")
            steps.append("spread")
    if tints:
        budget = _modmaker("event_budget")
        if budget is not None:
            text = open(xml_path, encoding="utf-8").read()
            patched = budget.patch_tints(text, tints)
            if patched != text:
                open(xml_path, "w", encoding="utf-8").write(patched)
                steps.append("tints")
    if sizes:
        burst = _modmaker("particle_burst")
        if burst is not None:
            text = open(xml_path, encoding="utf-8").read()
            patched = burst.scale_xml(text, sizes)
            if patched != text:
                open(xml_path, "w", encoding="utf-8").write(patched)
                steps.append("sizes")
    steps.extend(_apply_host_steps(xml_path, motion, life))
    steps.extend(_apply_headshot(xml_path))
    steps.extend(_fit_gpu(xml_path))
    try:
        text = open(xml_path, encoding="utf-8").read()
    except OSError:
        text = ""
    for name in effect_steps(text):
        if name not in steps:
            steps.append(name)
    return steps


def _flash_scale():
    """1.8.2 Flash Size from the headshot marker's plan (bfx_quickwins.flash_scale); 1.0 when none."""
    if not _HEADSHOT["value"]:
        return 1.0
    mod = _modmaker("bfx_quickwins")
    if mod is None:
        return 1.0
    try:
        return mod.flash_scale(json.loads(str(_HEADSHOT["value"])).get("plan"))
    except Exception:
        return 1.0


def _fit_gpu(xml_path):
    """gpu_fit.fit_file, last, like the export's kfxbuilder.engine._fit_gpu before the layer check (with the Flash
    Size the export passes)."""
    mod = _modmaker("gpu_fit")
    if mod is None:
        return []
    try:
        scale = _flash_scale()
        notes = mod.fit_file(xml_path, scale) if abs(scale - 1.0) > 1e-9 else mod.fit_file(xml_path)
        return ["gpu-fit"] if notes else []
    except Exception:
        return []


def _apply_host_steps(xml_path, motion, life):
    """sp_sparks life (event_budget.scale_spark_life), then the motion presets and name tag float height
    (host_motion.apply), last, as the export applies them: Launch reads the scaled spark life."""
    done = []
    if life is not None:
        budget = _modmaker("event_budget")
        if budget is not None:
            text = open(xml_path, encoding="utf-8").read()
            patched = budget.scale_spark_life(text, life)
            if patched != text:
                open(xml_path, "w", encoding="utf-8").write(patched)
            done.append("spark-life")
    if not motion:
        return done
    mod = _modmaker("host_motion")
    plan = mod.from_marker(motion) if mod is not None else None
    if not plan:
        return done
    text = open(xml_path, encoding="utf-8").read()
    patched = mod.apply(text, plan)
    if patched != text:
        open(xml_path, "w", encoding="utf-8").write(patched)
    done.append("motion")
    return done


def _apply_headshot(xml_path):
    """The Blood FX builder's headshot edits (headshot.apply_preview = the export's packbuilder edit), last."""
    if not _HEADSHOT["value"]:
        return []
    mod = _modmaker("headshot")
    if mod is None:
        return []
    text = open(xml_path, encoding="utf-8").read()
    patched = mod.apply_preview(text, _HEADSHOT["value"])
    if patched != text:
        open(xml_path, "w", encoding="utf-8").write(patched)
    return ["headshot"] + morph_step(_HEADSHOT["value"], patched != text)


class _Captured(BaseException):
    """Raised instead of running yptool: the edited XML is complete at this point."""


def _slice(kfx, xml, wanted):
    """Mini document with only the needed dictionary items (the full XML is ~46 MB)."""
    out = ["<R>"]
    for d in DICTS:
        ds, de = xml.index(f"<{d}>"), xml.index(f"</{d}>")
        out.append(f"<{d}>")
        for name in wanted[d]:
            a, b = kfx._item(xml, name, ds, de)
            out.append(xml[a:b])
        out.append(f"</{d}>")
    out.append("</R>")
    return "\n".join(out)


def main():
    req = json.load(sys.stdin)
    sys.path.insert(0, req["tools"])
    import killfx as kfx  # gta's engine module (read-only use)
    spec = importlib.util.spec_from_file_location("mm_extract_rules", req["extract"])
    ex = importlib.util.module_from_spec(spec); spec.loader.exec_module(ex)
    import xml.etree.ElementTree as ET

    kfx._prog = lambda *a, **k: None                          # engine progress file: not for previews

    def _no_yptool(cmd):
        raise _Captured()
    kfx.run = _no_yptool
    os.link = lambda s, d, *a, **k: open(d, "wb").close()    # template DDS copies: empty stand-ins (temp only)
    try:
        import signtex
        signtex.make_plain = lambda src, dst, size=128, *a, **k: (open(dst, "wb").close(), 8)[1]
    except Exception:
        pass
    tmp = tempfile.mkdtemp(prefix="mm-preview-")
    args, spread, tints, spray, sizes, motion, life = _host_markers(list(req["args"]))
    try:
        sys.argv = ["killfx", "build"] + args + ["--out", tmp]
        buf = io.StringIO()
        try:
            with contextlib.redirect_stdout(buf):
                kfx.main()
        except _Captured:
            pass
        except SystemExit as x:
            return {"ok": False, "error": buf.getvalue().strip()[-400:] or f"killfx exit {x.code}"}
        work = os.path.join(tmp, "_work", "core.ypt.xml")
        if not os.path.isfile(work):
            return {"ok": False, "error": "killfx produced no XML"}
        steps = _patch_work(work, spread, tints, spray, sizes, motion, life)
        xml = open(work, encoding="utf-8").read()
        # which items: the two effects, then every emitter / particle their events use
        ds, de = xml.index("<EffectRuleDictionary>"), xml.index("</EffectRuleDictionary>")
        effs = {k: ET.fromstring(xml[slice(*kfx._item(xml, v, ds, de))].strip()) for k, v in EFFECTS.items()}
        # Firework hangs the burst and the trail on the carrier particle (EffectSpawnerAtRatio),
        # not on the kill effect. Follow those links so the preview draws the apex layers.
        spawned = []
        pds, pde = xml.index("<ParticleRuleDictionary>"), xml.index("</ParticleRuleDictionary>")
        carriers = []
        events = effs["kill"].find("EventEmitters")
        for it in (list(events) if events is not None else []):
            n = (it.findtext("ParticleRule") or "").strip()
            if n and n not in carriers:
                carriers.append(n)
        for pname in carriers:
            part = ET.fromstring(xml[slice(*kfx._item(xml, pname, pds, pde))].strip())
            for node in part.iter("EffectSpawnerAtRatio"):
                child = (node.findtext("EffectRule") or "").strip()
                if child and child not in EFFECTS.values() and child not in spawned:
                    spawned.append(child)
                    effs[child] = ET.fromstring(xml[slice(*kfx._item(xml, child, ds, de))].strip())
        em, pa = [], []
        for e in effs.values():
            events = e.find("EventEmitters")
            for it in (list(events) if events is not None else []):
                for lst, tag in ((em, "EmitterRule"), (pa, "ParticleRule")):
                    n = it.findtext(tag)
                    if n and n not in lst:
                        lst.append(n)
        root = ET.fromstring(_slice(kfx, xml, {"EffectRuleDictionary": list(EFFECTS.values()) + spawned,
                                               "EmitterRuleDictionary": em, "ParticleRuleDictionary": pa}))
        rules = []
        for grp, name in list(EFFECTS.items()) + [("kill", n) for n in spawned]:
            eff = ex.effect(root, name)
            for ev in eff["events"]:
                particle = ex.particle(root, ev["particle"])
                rules.append({"id": ev["particle"], "emitterName": ev["emitter"], "group": grp,
                              "effect": {"duration": eff["head"].get("DurationMin"), "playback": eff["head"].get("PlaybackRateScalarMin"),
                                         "lodEvoMin": eff["head"].get("LodEvoDistanceMin"), "lodEvoMax": eff["head"].get("LodEvoDistanceMax")},
                              "event": {"startRatio": ev.get("StartRatio"), "endRatio": ev.get("EndRatio"),
                                        "playback": [ev.get("PlaybackRateScalarMin"), ev.get("PlaybackRateScalarMax")],
                                        "zoom": [ev.get("ZoomScalarMin"), ev.get("ZoomScalarMax")], "evo": ev["evo"]},
                              "emitter": ex.emitter(root, ev["emitter"]), "particle": particle,
                              "texture": {"name": particle["texture"]}, "notes": ["engine killfx.py build maths"]})
        log = [l for l in buf.getvalue().splitlines() if l.strip()][-40:]
        return {"ok": True, "rules": rules, "log": log, "variant": "same" if "--backup" in req["args"] else "grow",
                "hostSteps": steps}
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    try:
        res = main()
    except Exception as x:  # never a traceback to the UI
        res = {"ok": False, "error": f"{type(x).__name__}: {x}"}
    sys.stdout.write(json.dumps(res, separators=(",", ":")) + "\n")
