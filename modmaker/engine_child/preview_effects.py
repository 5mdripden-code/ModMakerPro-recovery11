r"""ModMaker preview effects: host-side entry for the per-slider FAST PATH and the pack export (yptool 1.3.0 export-effects).
Nothing here edits the engine: killfx.py is imported read-only and its pack/verify steps are intercepted in this process.
Every output goes to the explicit --out folder (and its _fastwork scratch); there is no default folder.

  fast:  python preview_effects.py fast --engine <engine dir> --out <preview dir> [--yptool <exe>] [--codewalker-dir <dir>]
                [--template-root <dir>] [--textures] -- <killfx build args (same as the Build button, no --out)>
         killfx maths only (no .rpf, no verify, no texture copies) -> <out>\_fastwork\_work\core.ypt.xml
         -> yptool export-effects on that xml (subset in-tool) -> <out>\effects.json (+ textures with --textures)
  pack:  python preview_effects.py pack --pack <generated .rpf> --out <preview dir> [--dat <bloodfx.dat>] [--gta-dir <GTA V>]
                [--yptool <exe>] [--codewalker-dir <dir>] [--force]
         the truth after Build: yptool export-effects on the built pack (+ ptxclipregions.dat from --gta-dir)
  serve: python preview_effects.py serve --engine <engine dir> --yptool <exe> [--codewalker-dir <dir>] [--template-root <dir>]
         WARM WORKER for slider changes (start once, then one JSON request per stdin line, one JSON reply per stdout line):
           start  -> {"event":"ready","ms":...,"template":...}
           change -> request {"id":1,"out":"<preview dir>","args":[<killfx build args, no --out>],"textures":false,"force":false}
                     reply   {"id":1,"rc":0,"effects":"<out>\\effects.json","result":"RESULT rc=0 effects={...}","ms":{...},...}
           drop   -> {"cmd":"drop","id":1}: a newer change is waiting (1.9.2). Change 1 ends at its next step with {"id":1,"rc":75,"dropped":true}
           stop   -> {"cmd":"quit"} or close stdin
         killfx is imported once; the template is read once and cut to the rules the preview and killfx touch (same text,
         same order, same indentation); the sign/sprite textures are encoded only when their source changed (and the sign not
         at all without "textures"); yptool runs as one persistent `export-effects --serve` process (CodeWalker loaded once).
         Same python API: w = Worker(engine, yptool, codewalker_dir, template_root); w.change(out, args, textures=False); w.close()
Both: BC7 textures CodeWalker cannot decode (.dds) are converted to .png with Pillow and textures.json is updated.
Last stdout line = yptool's  RESULT rc=<n> effects={...};  exit code = yptool's (0, 2, 20, 21, 34, 35), 1 = killfx args rejected.
"""
import argparse, contextlib, hashlib, io, json, os, queue, re, subprocess, sys, threading, time

class Dropped(BaseException):
    """1.9.2: the app has a newer change. Not an Exception: the soft steps must not note it and carry on."""

_STOP = {'asked': None}   # serve() sets it for the change it runs

def _go_on():
    """Called between the steps of a change, where nothing is half done."""
    if _STOP['asked'] is not None and _STOP['asked'](): raise Dropped()

def _yptool(a):
    if a.yptool: return [a.yptool]
    here = os.path.dirname(os.path.abspath(__file__))
    for c in (os.path.join(a.engine or '', 'bin', 'yptool.exe'), os.path.join(here, 'engine', 'bin', 'yptool.exe'), os.path.join(here, 'bin', 'yptool.exe')):
        if c and os.path.isfile(c): return [c]
    raise SystemExit('preview_effects: --yptool <yptool.exe> not found')

def _no_window():
    """Hide the console. This file runs under the engine python, which cannot import modmaker.quiet."""
    if os.name != 'nt':
        return 0, None
    info = subprocess.STARTUPINFO()
    info.dwFlags |= subprocess.STARTF_USESHOWWINDOW
    info.dwFlags |= 0x80  # STARTF_FORCEOFFFEEDBACK: no busy cursor for a short child
    info.wShowWindow = 0
    return subprocess.CREATE_NO_WINDOW, info

def _run_yptool(a, args):
    cmd = _yptool(a) + (['--codewalker-dir', a.codewalker_dir] if a.codewalker_dir else []) + ['export-effects'] + args
    flags, startup = _no_window()
    t = time.time(); r = subprocess.run(cmd, capture_output=True, text=True, creationflags=flags, startupinfo=startup); ms = int((time.time() - t) * 1000)
    return r, ms

def _pillow_dds(out):
    """textures.json entries code=texture_not_decoded (BC7 .dds): decode with Pillow -> .png (RGBA, mip 0)."""
    p = os.path.join(out, 'textures.json')
    if not os.path.isfile(p): return 0
    tj = json.load(open(p, encoding='utf-8')); n = 0
    for name, t in tj.items():
        if not isinstance(t, dict) or t.get('code') != 'texture_not_decoded' or not t.get('file', '').endswith('.dds'): continue
        try:
            from PIL import Image
            src = os.path.join(out, t['file']); dst = src[:-4] + '.png'
            Image.open(src).convert('RGBA').save(dst); t.update(ok=True, code=None, file=t['file'][:-4] + '.png', decodedBy='Pillow (host)'); t.pop('message', None); n += 1
        except Exception as x: t['message'] = f"{t.get('message','')}; Pillow: {type(x).__name__}: {x}"
    tmp = p + '.tmp'; json.dump(tj, open(tmp, 'w', encoding='utf-8'), indent=2, ensure_ascii=False); os.replace(tmp, p)
    return n

# killfx's verify step is intercepted (there is no .rpf). The gate checks the sign (512/10 and 1024/11) and every
# other texture name killfx appended to the verify command (pictures, the free-export tag): each one must be
# TEX <name> 128x128 <fmt> mips=8. A sign-only answer fails that gate, killfx moves the absent .rpf, and the
# live preview falls back. Answer like yptool verify does, from the names on this command.
FAKE_VERIFY = ('effects=1\nTEX ptfx_sp_sign 512x512 D3DFMT_BC7 mips=10\nTEX ptfx_sp_sign 1024x1024 D3DFMT_BC7 mips=11')

def _logo_verify_line(line):
    """A yptool line that names the logo texture, its emitter, or its particle rule."""
    low = str(line).lower()
    return 'ptfx_sp_sign' in low or 'sp_sign' in low

def fake_verify(cmd):
    """Sign lines, plus one 128x128 mips=8 line for every trailing ptfx_ name this build checks.

    --no-sign drops the logo texture and any sign emitter or particle line. killfx's
    verify argv does not repeat the flag (it only omits the name); the build command
    the preview put in sys.argv still carries it.
    """
    args = [str(x) for x in cmd] if isinstance(cmd, (list, tuple)) else str(cmd).split()
    no_sign = '--no-sign' in args or '--no-sign' in sys.argv
    tail = args[args.index('verify') + 1:] if 'verify' in args else args
    lines = [line for line in FAKE_VERIFY.splitlines() if not (no_sign and _logo_verify_line(line))]
    for n in tail:
        if not str(n).startswith('ptfx_') or n == 'ptfx_sp_sign':
            continue
        if no_sign and _logo_verify_line(n):
            continue
        lines.append(f'TEX {n} 128x128 D3DFMT_BC7 mips=8')
    if no_sign:
        lines = [line for line in lines if not _logo_verify_line(line)]
    return '\n'.join(lines)

# Host-only markers. killfx's parser accepts {build,sign} and nothing else: an unknown
# flag or subcommand exits 2 with "usage: killfx [-h] {build,sign}". This file is run by
# the buyer's engine python, which cannot read a PyInstaller archive, so the strip does
# not wait on "from modmaker import ...". A missing loose module skips the fan / tint
# patch; it must not leave the marker on the command.
_HOST_SPREAD = '--particle-spread'
_HOST_TINT = '--picture-tint'
_HOST_SPRAY = '--particle-spray'
_HOST_SIZE = '--picture-size'
_HOST_LIFE = '--spark-life'     # event_budget.scale_spark_life factor, before the motion
_HOST_MOTION = '--host-motion'   # modmaker/host_motion.py plan(): the export's motion edits, applied last
_HOST_EFFECT = '--host-effect'   # modmaker/stock_effects.py preview_marker(): the Effect dropdown, applied after everything (export order)
_EFFECT = {'value': None}        # the last command's --host-effect value (one worker = one command at a time)
_HOST_HEADSHOT = '--headshot-plan'   # modmaker/headshot.py preview_args(): the Blood FX builder's headshot edits, after the effect (export order)
_HEADSHOT = {'value': None}

def _modmaker(name):
    """A loose modmaker module. None when this python cannot see it (frozen PYZ)."""
    root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    if root not in sys.path:
        sys.path.insert(0, root)
    try:
        return __import__('modmaker.' + name, fromlist=[name])
    except Exception:
        return None

def _particle_burst():
    return _modmaker('particle_burst')

def _host_markers(kargs):
    """Drop host markers. killfx has none of these flags."""
    out, spread, tints, spray, sizes, motion, life = [], None, {}, None, {}, None, None
    args = list(kargs)
    _EFFECT['value'] = None
    _HEADSHOT['value'] = None
    i = 0
    while i < len(args):
        flag = args[i]
        if flag == _HOST_EFFECT or flag == _HOST_HEADSHOT:
            if i + 1 < len(args):
                (_EFFECT if flag == _HOST_EFFECT else _HEADSHOT)['value'] = str(args[i + 1]); i += 2
            else:
                i += 1
            continue
        if flag == _HOST_SPREAD or flag == _HOST_TINT or flag == _HOST_SPRAY or flag == _HOST_SIZE or flag == _HOST_MOTION or flag == _HOST_LIFE:
            if i + 1 < len(args) and not str(args[i + 1]).startswith('--'):
                value = args[i + 1]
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
                    name, sep, factor = str(value).partition('=')
                    if sep and name:
                        try:
                            sizes[name] = float(factor)
                        except (TypeError, ValueError):
                            pass
                else:
                    name, sep, colour = str(value).partition('=')
                    if sep and name and colour:
                        tints[name] = colour
                i += 2
            else:
                i += 1
            continue
        out.append(flag)
        i += 1
    return out, spread, tints, spray, sizes, motion, life

def _killfx_argv(kargs, work_out):
    """The argv killfx.main() sees: always `killfx build`, never a host marker."""
    kargs, spread, tints, spray, sizes, motion, life = _host_markers(kargs)
    kargs = [x for x in kargs if x != '--keep-work']
    if '--out' in kargs:
        i = kargs.index('--out'); del kargs[i:i + 2]
    if '--name' not in kargs:
        kargs = kargs + ['--name', 'preview']
    return ['killfx', 'build'] + list(kargs) + ['--out', work_out, '--keep-work'], spread, tints, spray, sizes, motion, life

def _cap_sprites(argv):
    """Drop every --extra-sprite. Those add events. The count is how many were dropped."""
    kept = []
    count = 0
    i = 0
    argv = list(argv)
    while i < len(argv):
        if argv[i] == '--extra-sprite' and i + 1 < len(argv) and not str(argv[i + 1]).startswith('--'):
            count += 1
            i += 2
            continue
        if str(argv[i]).startswith('--extra-sprite'):
            count += 1
            i += 2 if i + 1 < len(argv) and not str(argv[i + 1]).startswith('--') else 1
            continue
        kept.append(argv[i])
        i += 1
    return kept, count

def _risky_sprites(count, fn):
    """Extra pictures are not enabled. The risky flag stays unset."""
    del count
    return fn()

_PRESENT = (('name-tag', '<Name>sp_sign</Name>'), ('marbles', '<Name>sp_marbles</Name>'),
            ('confetti', '<Name>sp_confetti_'), ('sparks', '<Name>sp_sparks</Name>'),
            ('smoke', '<Name>sp_smoke</Name>'))


def effect_steps(text):
    """Edits the document actually contains. The page draws an effect whose name is missing."""
    if not text:
        return []
    return [name for name, needle in _PRESENT if needle in text]


def _marker_grows(payload):
    """True when the marker asked for a size move or extra that must not be drawn twice (Shrink may be)."""
    try:
        data = json.loads(str(payload))
    except (TypeError, ValueError):
        return False
    shapes = (((data.get('plan') or {}).get('headshot') or {}).get('shapes') or {})
    morphs = shapes.get('sizeMorph') or {}
    if any(shapes.get(name) for name in ('mixed', 'flicker', 'fadeIn')):
        return True
    return any(kind not in ('none', 'shrink') for kind in morphs.values())


def morph_step(payload, changed):
    """Name the size step only when the host wrote it, so the page does not change the curve again."""
    return ['morph'] if changed and _marker_grows(payload) else []


def _lock_shaders(xml_path):
    """The export's 1.0.0 smoke and spark shaders, so the preview draws what the pack draws."""
    lock = _modmaker('shader_lock')
    if lock is None:
        return False
    try:
        text = open(xml_path, encoding='utf-8').read()
        # The preview table, explicitly: with no table, apply() asks entitlement (an app-only .pyd) for the v3 recipe.
        locked = lock.apply(text, lock.LOCK)
    except Exception:
        return False
    if locked != text:
        open(xml_path, 'w', encoding='utf-8').write(locked)
        return True
    return False

def _steady_sign_glow(xml_path):
    """host_motion.steady_sign_glow, as event_budget.finish runs it on every export: the name tag opens at its steady
    glow (1.7.4 tagglow), so the real-fx preview draws the exported keys."""
    mod = _modmaker('host_motion')
    if mod is None or not hasattr(mod, 'steady_sign_glow'):
        return False
    with open(xml_path, encoding='utf-8') as fh:
        text = fh.read()
    patched = mod.steady_sign_glow(text)
    if patched == text:
        return False
    with open(xml_path, 'w', encoding='utf-8') as fh:
        fh.write(patched)
    return True

def _patch_work(xml_path, spread, tints, spray=None, sizes=None, motion=None, life=None):
    """Fan, per-picture colours, sub-0.25 m size and the export's motion edits, after killfx.
    Each is skipped when its loose module is absent. Returns the names of the edits that landed."""
    if not xml_path or not os.path.isfile(xml_path):
        return []
    steps = []
    if _lock_shaders(xml_path):
        steps.append('shader-lock')
    _go_on()
    if _steady_sign_glow(xml_path):
        steps.append('sign-glow')
    _go_on()
    if spread is not None:
        mod = _particle_burst()
        if mod is not None:
            mod.patch_file(xml_path, spread, spray or 'exit')
            steps.append('spread')
    if tints:
        budget = _modmaker('event_budget')
        if budget is not None:
            text = open(xml_path, encoding='utf-8').read()
            patched = budget.patch_tints(text, tints)
            if patched != text:
                open(xml_path, 'w', encoding='utf-8').write(patched)
                steps.append('tints')
    if sizes:
        mod = _particle_burst()
        if mod is not None:
            text = open(xml_path, encoding='utf-8').read()
            patched = mod.scale_xml(text, sizes)
            if patched != text:
                open(xml_path, 'w', encoding='utf-8').write(patched)
                steps.append('sizes')
    named = _soft([], 'motion', _apply_host_steps, xml_path, motion, life)
    if named:
        steps.extend(named)
    return steps

def _effect_plan():
    mod = _modmaker('stock_effects')
    if mod is None or not _EFFECT['value']:
        return None, None
    return mod, mod.from_marker(_EFFECT['value'])

def _apply_effect(xml_path):
    note = _apply_stock_effect(xml_path)
    _go_on()
    soft = []
    hs = _soft(soft, 'headshot', _apply_headshot, xml_path)
    _go_on()
    _fit_gpu(xml_path)
    bits = [x for x in (note, hs) if x]
    if soft:
        bits += soft
    return '; '.join(bits) if bits else None

def _flash_scale():
    """1.8.2 Flash Size from the headshot marker's plan (bfx_quickwins.flash_scale); 1.0 when none."""
    if not _HEADSHOT['value']:
        return 1.0
    mod = _modmaker('bfx_quickwins')
    if mod is None:
        return 1.0
    try:
        return mod.flash_scale(json.loads(str(_HEADSHOT['value'])).get('plan'))
    except Exception:
        return 1.0

def _fit_gpu(xml_path):
    """gpu_fit.fit_file, last, like the export's kfxbuilder.engine._fit_gpu before the layer check (with the Flash
    Size the export passes)."""
    mod = _modmaker('gpu_fit')
    if mod is None or not xml_path or not os.path.isfile(xml_path):
        return
    try:
        scale = _flash_scale()
        if abs(scale - 1.0) > 1e-9:
            mod.fit_file(xml_path, scale)
        else:
            mod.fit_file(xml_path)
    except Exception:
        return

def _copy_names(payload):
    """Rule names the export writes for this marker. [] when the plan asks for no copy."""
    try:
        data = json.loads(str(payload))
        kinds = [c.get('kind') for c in ((data.get('plan') or {}).get('headshot') or {}).get('copies') or []]
    except Exception:
        return []
    names = []
    if 'marbles' in kinds:
        names.append('sp_marbles')
    return names

def _apply_headshot(xml_path):
    """The Blood FX builder's headshot edits (cone sparks, colour shift, crest, view distance): headshot.apply_preview,
    the same edit_doc the export's packbuilder.finish_xml runs, after the Effect dropdown.

    apply_preview returns the original text when the work XML has no gumball (the fast subset
    can drop it). A note with 'not drawn' makes change() redo killfx and this edit on the full
    template, which is the XML the export copies sp_marbles from."""
    _apply_headshot.steps = []
    if not _HEADSHOT['value'] or not xml_path or not os.path.isfile(xml_path):
        return None
    mod = _modmaker('headshot')
    if mod is None:
        return None
    text = open(xml_path, encoding='utf-8').read()
    patched = mod.apply_preview(text, _HEADSHOT['value'])
    if patched != text:
        open(xml_path, 'w', encoding='utf-8').write(patched)
        text = patched
    _apply_headshot.steps = morph_step(_HEADSHOT['value'], patched != text)
    missing = [n for n in _copy_names(_HEADSHOT['value']) if '<Name>%s</Name>' % n not in text]
    if missing:
        return 'headshot copies not drawn: ' + ', '.join(missing)
    return None

def _apply_stock_effect(xml_path):
    """The Effect dropdown (Snow, EMP, Stun gun, ...): stock_effects.apply_effect on the work XML, last, like the export's
    stock_effects.finish. Returns a note; on failure the XML is left as killfx wrote it (no smoke, as before)."""
    mod, plan = _effect_plan()
    if plan is None or not xml_path or not os.path.isfile(xml_path):
        return None
    try:
        text = open(xml_path, encoding='utf-8').read()
        patched, report = mod.apply_preview(text, plan)
    except Exception as x:
        return f'effect {plan["decided"].get("effect")}: not drawn ({type(x).__name__}: {x})'
    if patched != text:
        open(xml_path, 'w', encoding='utf-8').write(patched)
    return f'effect {plan["decided"].get("effect")}: ' + ','.join(report.get('after') or [])

def _apply_host_steps(xml_path, motion, life):
    """sp_sparks life (event_budget.scale_spark_life), then motion presets and the name tag float height
    (host_motion.apply), last, in the export's order: Launch reads the scaled spark life.
    Returns the names of the edits that ran."""
    done = []
    if life is not None:
        budget = _modmaker('event_budget')
        if budget is not None:
            text = open(xml_path, encoding='utf-8').read()
            patched = budget.scale_spark_life(text, life)
            if patched != text:
                open(xml_path, 'w', encoding='utf-8').write(patched)
            done.append('spark-life')
    if not motion:
        return done
    mod = _modmaker('host_motion')
    plan = mod.from_marker(motion) if mod is not None else None
    if not plan:
        return done
    text = open(xml_path, encoding='utf-8').read()
    patched = mod.apply(text, plan)
    if patched != text:
        open(xml_path, 'w', encoding='utf-8').write(patched)
    done.append('motion')
    return done

def _maths(engine, tpl_root, work_out, kargs):
    """killfx build up to the written core.ypt.xml; pack + verify intercepted, template textures not copied (empty placeholders)."""
    if tpl_root: os.environ['KILLFX_TEMPLATE_ROOT'] = tpl_root
    tools = os.path.join(engine, 'tools'); sys.path.insert(0, tools)
    import killfx as k
    k._prog = lambda *a, **kw: None   # never touch progress.json
    k._yptool_has_layout_flags = lambda: True   # no rename step (there is no .rpf)
    k.md5 = lambda p: '-'
    def fake_run(cmd):
        if 'verify' in cmd: return fake_verify(cmd)
        return ''   # 'build': skipped, the xml is what we want
    k.run = fake_run
    real_link = os.link
    os.link = lambda s, d, *a, **kw: open(d, 'wb').close()   # placeholder; yptool reads the template DDS via --tex-dir
    argv, spread, tints, spray, sizes, motion, life = _killfx_argv(kargs, work_out)
    argv, nsprites = _cap_sprites(argv)
    sys.argv = argv
    buf = io.StringIO(); rc = 0
    def run():
        with contextlib.redirect_stdout(buf): k.main()
    try:
        _risky_sprites(nsprites, run)
    except SystemExit as x: rc = x.code if isinstance(x.code, int) else (0 if x.code is None else 1)
    finally: os.link = real_link
    if rc == 0:
        _patch_work(os.path.join(work_out, '_work', 'core.ypt.xml'), spread, tints, spray, sizes, motion, life)
        _apply_effect(os.path.join(work_out, '_work', 'core.ypt.xml'))
    return rc, k.TPL

# ---------------------------------------------------------------- warm worker (serve) ----------------------------------------------------------------
_ITEM = re.compile(r'<Item>|</Item>|<Item\s*/>'); _NAME = re.compile(r'<Name>([^<]*)</Name>')
_EV = re.compile(r'<EmitterRule>([^<]*)</EmitterRule>\s*<ParticleRule>([^<]*)</ParticleRule>'); _SPAWN = re.compile(r'<EffectRule>([^<]+)</EffectRule>')
DEFAULT_EFFECTS = ('scr_firework_indep_spiral_burst_rwb', 'blood_stab')   # = yptool EffectsExport.DefaultEffects

def _items(xml, d):
    """top-level <Item>s of the first <d> dictionary (same walk as yptool's Subset): [(name, line_start, end)], content start, close tag."""
    op = '<' + d + '>'; ds = xml.find(op)
    if ds < 0: return [], -1, -1
    ds += len(op); de = xml.find('</' + d + '>', ds); out = []; depth = 0; st = -1; seen = set()
    for m in _ITEM.finditer(xml, ds, de):
        v = m.group(0)
        if v == '<Item>':
            if depth == 0: st = m.start()
            depth += 1
        elif v == '</Item>':
            depth -= 1
            if depth == 0 and st >= 0:
                nm = _NAME.search(xml, st, min(st + 400, de)); n = nm.group(1) if nm else ''
                if n not in seen: seen.add(n); out.append((n, xml.rfind('\n', 0, st), m.end()))
                st = -1
    return out, ds, de

def _dat_effects(text):
    on = False; seen = []
    for raw in text.split('\n'):
        l = raw.strip()
        if l.startswith('BLOODFX_ENTRY_INFO_START'): on = True; continue
        if l.startswith('BLOODFX_ENTRY_INFO_END'): break
        if not on or l.startswith('#') or not l: continue
        for t in l.replace('\t', ' ').split(' '):
            if t and '_' in t and t[0].isalpha() and t.lower() == t and t not in seen: seen.append(t)
    return seen

def _old_prefix():
    return ''.join(chr(n) for n in (106, 97, 121, 100, 111, 101)) + '_'
def _ours(name):
    low = str(name).lower()
    return low.startswith('sp_') or low.startswith(_old_prefix())
def template_subset(xml, want, keep_names):
    """The template with every Effect/Emitter/Particle rule removed that neither the preview (closure of `want`, like yptool)
    nor killfx/tracers can touch (sp_*, any effect that mentions sp_, any rule named in their source). Kept rules are
    the template's own text, in template order, with their own line breaks and indentation, so killfx's string maths on it
    is the same as on the full file; texture and drawable dictionaries and everything outside the rule lists are untouched."""
    E, eds, ede = _items(xml, 'EffectRuleDictionary'); M, mds, mde = _items(xml, 'EmitterRuleDictionary'); P, pds, pde = _items(xml, 'ParticleRuleDictionary')
    if not E or not M or not P: return None, 'no rule dictionaries'
    if not (eds < ede < mds < mde < pds < pde): return None, 'unexpected dictionary order'
    Ed = {n: (a, b) for n, a, b in E}; Pd = {n: (a, b) for n, a, b in P}
    eff = set(); em = set(); pa = set()
    q = [n for n in want if n in Ed] + [n for n, a, b in E if _ours(n) or n in keep_names or _old_prefix() in xml[a:b].lower() or 'sp_' in xml[a:b]]
    while q:
        n = q.pop(0)
        if n in eff: continue
        eff.add(n); a, b = Ed[n]
        for m in _EV.finditer(xml, a, b):
            if m.group(1): em.add(m.group(1))
            pn = m.group(2)
            if pn and pn not in pa:
                pa.add(pn)
                if pn in Pd:
                    for sm in _SPAWN.finditer(xml, *Pd[pn]):
                        if sm.group(1) in Ed: q.append(sm.group(1))
    keepM = lambda n: n in em or _ours(n) or n in keep_names
    keepP = lambda n: n in pa or _ours(n) or n in keep_names
    def body(items, ds, de, keep):
        first = items[0][1]; last = items[-1][2]
        return xml[ds:first] + ''.join(xml[a:b] for n, a, b in items if keep(n)) + xml[last:de]
    out = (xml[:eds] + body(E, eds, ede, lambda n: n in eff) + xml[ede:mds] + body(M, mds, mde, keepM) + xml[mde:pds] + body(P, pds, pde, keepP) + xml[pde:])
    nE = sum(1 for n, *_ in E if n in eff); nM = sum(1 for n, *_ in M if keepM(n)); nP = sum(1 for n, *_ in P if keepP(n))
    return out, f'subset effects={nE}/{len(E)} emitters={nM}/{len(M)} particles={nP}/{len(P)} {len(out)//1024} KB of {len(xml)//1024} KB'

def _fstat(p):
    st = os.stat(p); return f'{os.path.normcase(os.path.abspath(p))}:{st.st_size}:{st.st_mtime_ns}'

def _mip_count(size):
    """Mip levels for a power-of-two texture. Same count signtex.make returns (log2(size)+1) and killfx uses for the sign."""
    n = int(size)
    return n.bit_length() if n > 0 else 1

class _OsProxy:
    """os for killfx inside the worker: template textures are not listed one by one (yptool reads them from --tex-dir; only
    the sign placeholder is made, killfx replaces it), os.link makes an empty placeholder. Everything else is the real os."""
    def __init__(self, tpl_tex): self._tex = os.path.normcase(os.path.abspath(tpl_tex))
    def __getattr__(self, n): return getattr(os, n)
    def listdir(self, p):
        if os.path.normcase(os.path.abspath(p)) == self._tex:
            return [f for f in os.listdir(p) if f.lower() == 'ptfx_sp_sign.dds' or f.lower().endswith(_old_prefix() + 'sign.dds')]
        return os.listdir(p)
    def link(self, s, d, *a, **kw): open(d, 'wb').close()

class _YptoolServe:
    def __init__(self, cmd):
        self.cmd = cmd; self.p = None; self.err = []; self.lock = threading.Lock(); self.owed = []; self.start()
    def start(self):
        cmd = self.cmd + ['export-effects', '--serve']
        env = os.environ.copy()
        # This build exits with "CodeWalker not found" unless KILLFX_CODEWALKER_DIR is set.
        # --codewalker-dir on its own is not enough.
        if '--codewalker-dir' in self.cmd:
            i = self.cmd.index('--codewalker-dir')
            if i + 1 < len(self.cmd) and self.cmd[i + 1]:
                env['KILLFX_CODEWALKER_DIR'] = self.cmd[i + 1]
        elif not env.get('KILLFX_CODEWALKER_DIR') and self.cmd:
            eng = os.path.dirname(os.path.dirname(os.path.abspath(self.cmd[0])))
            cw = os.path.join(eng, 'codewalker')
            if os.path.isfile(os.path.join(cw, 'CodeWalker.Core.dll')):
                env['KILLFX_CODEWALKER_DIR'] = cw
        flags, startup = _no_window()
        self.p = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                                  text=True, encoding='utf-8', errors='replace', bufsize=1,
                                  creationflags=flags, startupinfo=startup, env=env)
        threading.Thread(target=self._drain, args=(self.p,), daemon=True).start()
        lines = []
        while True:
            l = self.p.stdout.readline()
            if not l:
                self.p.wait(); e = ''.join(self.err).strip(); self.p = None
                raise RuntimeError(f'yptool --serve did not start (rc={getattr(self, "_rc", None)}): ' + (e or ' '.join(x.strip() for x in lines)))
            if l.startswith('SERVE-READY'):
                self.ready = l.strip(); self.owed = []; self.lines = queue.Queue()
                threading.Thread(target=self._listen, args=(self.p, self.lines), daemon=True).start(); return
            lines.append(l)
    def _listen(self, p, lines):
        for l in p.stdout: lines.put(l)
        lines.put(None)
    def _drain(self, p):
        for l in p.stderr: self.err.append(l)
        self._rc = p.wait()
    def _answer(self, leave=False):
        """The lines of one answer, up to its SERVE-DONE. The tool can not be stopped: a click that is dropped leaves it (_go_on raises), and the answer is owed."""
        out = []
        while True:
            try: l = self.lines.get(timeout=0.02 if leave else None)
            except queue.Empty:
                _go_on(); continue
            if l is None: raise BrokenPipeError('yptool --serve exited')
            if l.startswith('SERVE-DONE rc='): time.sleep(0.005); return int(l.strip()[14:]), out, ''.join(self.err)
            out.append(l.rstrip('\r\n'))
    def _settle(self):
        while self.owed: self._answer(); self.owed.pop(0)
    def settle(self, folder):
        """A change that was left while the tool worked on it still writes to its folder: wait for that before the folder is used again."""
        with self.lock:
            if self.p is None or os.path.normcase(os.path.abspath(folder)) not in self.owed: return
            try: self._settle()
            except (BrokenPipeError, OSError): self.p = None
    def call(self, args):
        with self.lock:
            for attempt in (0, 1):
                try:
                    if self.p is None or self.p.poll() is not None: self.start()
                    self._settle(); self.err.clear()   # the answers of changes that were left come first
                    self.p.stdin.write(json.dumps(args) + '\n'); self.p.stdin.flush()
                    try: return self._answer(True)
                    except Dropped:
                        self.owed.append(os.path.normcase(os.path.abspath(args[args.index('--out') + 1]))); raise
                except (BrokenPipeError, OSError):
                    if attempt: raise
                    self.p = None   # restart once
    def close(self):
        if self.p and self.p.poll() is None:
            try: self.p.stdin.write('quit\n'); self.p.stdin.flush(); self.p.wait(10)
            except Exception: self.p.kill()

class Worker:
    """Warm preview worker: Worker(...) once (cold), then change(out, killfx_args) per slider change."""
    def __init__(self, engine, yptool_exe, codewalker_dir=None, template_root=None, subset=True):
        t0 = time.time(); engine = os.path.abspath(engine)
        if template_root: os.environ['KILLFX_TEMPLATE_ROOT'] = template_root
        tools = os.path.join(engine, 'tools')
        if tools not in sys.path: sys.path.insert(0, tools)
        import killfx as k
        self.k = k; self.tpl = k.TPL
        k._prog = lambda *a, **kw: None; k._yptool_has_layout_flags = lambda: True; k.md5 = lambda p: '-'
        k.run = lambda cmd: (fake_verify(cmd) if 'verify' in cmd else '')
        k.os = _OsProxy(os.path.join(self.tpl, 'textures')); k.open = self._open
        import signtex; self.signtex = signtex; self._real_make, self._real_plain = signtex.make, signtex.make_plain
        signtex.make = self._make; signtex.make_plain = self._plain; self._rbg = signtex.remove_bg; signtex.remove_bg = self._remove_bg
        self.cache = {}; self.textures = False; self._use_sub = False; self.stats = {'sign_encoded': 0, 'sign_cached': 0, 'sign_skipped': 0, 'sprite_encoded': 0, 'sprite_cached': 0}
        self.full = {}; self.sub = {}; self.mode = 'full'; self.info = 'full template'
        for nm in ('core.ypt.xml',):
            p = os.path.join(self.tpl, nm); self.full[os.path.normcase(os.path.abspath(p))] = open(p, encoding='utf-8').read()
        self.tpl_xml_key = os.path.normcase(os.path.abspath(os.path.join(self.tpl, 'core.ypt.xml')))
        if subset:
            want = list(DEFAULT_EFFECTS)
            dat = os.path.join(self.tpl, 'bloodfx.dat')
            if os.path.isfile(dat): want = _dat_effects(open(dat, encoding='latin-1').read()) + [d for d in DEFAULT_EFFECTS]
            names = set()
            for f in ('killfx.py', 'tracers.py'):
                fp = os.path.join(tools, f)
                if os.path.isfile(fp): names |= set(re.findall(r"['\"]([A-Za-z0-9_]+)['\"]", open(fp, encoding='utf-8').read()))
            self._sub_in = (list(want), set(names)); self._sub_fx = {}
            sx, info = template_subset(self.full[self.tpl_xml_key], want, names)
            if sx: self.sub[self.tpl_xml_key] = sx; self._sub_base = sx; self.mode = 'subset'; self.info = info
            else: self.info = 'full template (' + info + ')'
        self.yp = _YptoolServe([yptool_exe] + (['--codewalker-dir', codewalker_dir] if codewalker_dir else []))
        self.ready_ms = int((time.time() - t0) * 1000)

    # ---- killfx file reads: template xml from memory (subset or full)
    def _open(self, path, mode='r', *a, **kw):
        if isinstance(path, str) and 'r' in mode and 'b' not in mode and '+' not in mode:
            key = os.path.normcase(os.path.abspath(path))
            src = (self.sub if self._use_sub else self.full).get(key) or (self.full.get(key) if key in self.full else None)
            if src is not None: return io.StringIO(src)
        return open(path, mode, *a, **kw)

    # ---- textures: encoded only when the source (or size) changed; the sign not at all without textures
    def _make(self, path, dds_out, preview_dir=None, size=512, bold=None):
        # killfx writes this return value into <MipLevels>. A bare return is the string "None",
        # and the structural check then rejects the default Confetti sprite (128x128, 8 mips).
        # Full export calls the real encoder, which returns the count. Match that here, including
        # the startup preview that skips the bytes (--no-textures). 128 -> 8, 512 -> 10, 1024 -> 11.
        mips = _mip_count(size)
        if not self.textures:
            open(dds_out, 'wb').close(); self.stats['sign_skipped'] += 1; return mips   # empty = yptool never reads it (--no-textures)
        key = ('make', _fstat(path), size, bold)
        if key not in self.cache:
            tmpd = dds_out + '.enc'; os.makedirs(tmpd, exist_ok=True); tmp = os.path.join(tmpd, 'sign.dds')
            got = self._real_make(path, tmp, preview_dir=tmpd, size=size, bold=bold)
            if isinstance(got, int) and got > 0: mips = got
            pv = os.path.join(tmpd, 'sign_preview.png')
            self.cache[key] = (open(tmp, 'rb').read(), open(pv, 'rb').read() if os.path.isfile(pv) else None, mips); self.stats['sign_encoded'] += 1
        else:
            self.stats['sign_cached'] += 1
            mips = self.cache[key][2] if len(self.cache[key]) > 2 else _mip_count(size)
        dds, pvb = self.cache[key][0], self.cache[key][1]; open(dds_out, 'wb').write(dds)
        if preview_dir and pvb is not None: open(os.path.join(preview_dir, 'sign_preview.png'), 'wb').write(pvb)
        return mips
    def _plain(self, path, dds_out, size=256):
        # make_plain calls make(). The worker replaces make, so the count has to come back from _make
        # even when the DDS bytes are skipped. A missing count is what fails the first-launch preview.
        mips = _mip_count(size)
        key = ('plain', _fstat(path), size)
        if key not in self.cache:
            if not self.textures:
                open(dds_out, 'wb').close(); n = mips; blob = b''
            else:
                n = self._real_plain(path, dds_out, size)
                if not isinstance(n, int) or n <= 0: n = mips
                blob = open(dds_out, 'rb').read()
            self.cache[key] = (n, blob); self.stats['sprite_encoded'] += 1; return n
        n, b = self.cache[key]; self.stats['sprite_cached'] += 1
        if not isinstance(n, int) or n <= 0: n = mips
        open(dds_out, 'wb').write(b if self.textures else b'')   # mip count always (it is in the xml); bytes only when textures are exported
        return n
    def _remove_bg(self, inp, outp, method='rembg', *a, **kw):
        key = ('nobg', _fstat(inp), method, a, tuple(sorted(kw.items())))
        if key not in self.cache: self._rbg(inp, outp, method, *a, **kw); self.cache[key] = open(outp, 'rb').read()
        else: open(outp, 'wb').write(self.cache[key])
        return outp

    def _killfx(self, work_out, kargs):
        argv, self._spread, self._tints, self._spray, self._sizes, self._motion, self._life = _killfx_argv(kargs, work_out)
        argv, nsprites = _cap_sprites(argv)
        sys.argv = argv
        buf = io.StringIO(); ebuf = io.StringIO(); rc = 0
        def run():
            with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(ebuf): self.k.main()
        try:
            _risky_sprites(nsprites, run)
        except SystemExit as x: rc = x.code if isinstance(x.code, int) else (0 if x.code is None else 1); msg = x.code if isinstance(x.code, str) else ''
        else: msg = ''
        return rc, (msg or ebuf.getvalue().strip())

    def change(self, out, kargs, textures=False, force=False):
        """One slider change -> <out>\\effects.json. Returns a dict (rc 0 = ok; 1 = killfx rejected the args; else yptool's rc)."""
        if not out: return {'rc': 2, 'error': 'out is required (no default folder)'}
        t0 = time.time(); out = os.path.abspath(out); os.makedirs(out, exist_ok=True); work = os.path.join(out, '_fastwork')
        if getattr(self.yp, 'owed', None): self.yp.settle(out)   # the answer of a change that was left, in this same folder, comes first
        self.textures = bool(textures); self._use_sub = self.mode == 'subset'; used = 'subset' if self._use_sub else 'full'
        notes = []
        if _soft(notes, 'template subset', self._effect_subset, list(kargs)) is None and notes:
            self._use_sub = False; used = 'full (subset skipped)'
        _go_on()
        rc, msg = self._killfx(work, list(kargs))
        if rc and self._use_sub and 'structural check' not in msg and 'argument' not in msg:   # anything the subset could cause: redo on the full template
            self._use_sub = False; used = 'full (subset failed: ' + (msg.splitlines()[0] if msg else f'rc={rc}') + ')'; rc, msg = self._killfx(work, list(kargs))
        tm = int((time.time() - t0) * 1000)
        if rc: return {'rc': 1, 'error': f'killfx maths failed (rc={rc})', 'message': msg, 'ms': {'maths': tm, 'total': tm}, 'template': used}
        _go_on()
        work_xml = os.path.join(work, '_work', 'core.ypt.xml')
        host_steps = _patch_work(work_xml, getattr(self, '_spread', None), getattr(self, '_tints', None) or {}, getattr(self, '_spray', None), getattr(self, '_sizes', None), getattr(self, '_motion', None), getattr(self, '_life', None))
        fx_note = _apply_effect(work_xml)
        if fx_note and 'not drawn' in fx_note and self._use_sub:   # the subset lacked a stock rule or a headshot copy: redo on the full template
            self._use_sub = False; used = 'full (' + fx_note + ')'; rc, msg = self._killfx(work, list(kargs))
            if rc: return {'rc': 1, 'error': f'killfx maths failed (rc={rc})', 'message': msg, 'ms': {'maths': tm, 'total': tm}, 'template': used}
            host_steps = _patch_work(work_xml, getattr(self, '_spread', None), getattr(self, '_tints', None) or {}, getattr(self, '_spray', None), getattr(self, '_sizes', None), getattr(self, '_motion', None), getattr(self, '_life', None))
            fx_note = _apply_effect(work_xml)
        args = ['--pack', os.path.join(work, '_work', 'core.ypt.xml'), '--tex-dir', os.path.join(self.tpl, 'textures'), '--dat', os.path.join(work, 'bloodfx.dat'), '--out', out]
        if not textures: args.append('--no-textures')
        if force: args.append('--force')
        _go_on()
        t1 = time.time(); yrc, lines, err = self.yp.call(args); ty = int((time.time() - t1) * 1000)
        dec = _pillow_dds(out) if (yrc == 0 and textures) else 0
        res = next((l for l in reversed(lines) if l.startswith('RESULT ')), None)
        try:
            landed = effect_steps(open(work_xml, encoding='utf-8').read())
        except OSError:
            landed = []
        for name in landed:
            if name not in host_steps:
                host_steps.append(name)
        for name in getattr(_apply_headshot, 'steps', ()) or ():
            if name not in host_steps:
                host_steps.append(name)
        return {'rc': yrc, 'effects': os.path.join(out, 'effects.json'), 'result': res, 'log': [l for l in lines if not l.startswith('RESULT ')], 'stderr': err.strip(),
                'ms': {'maths': tm, 'yptool': ty, 'pillow': dec, 'total': int((time.time() - t0) * 1000)}, 'template': used, 'textures': bool(textures),
                'effect': fx_note, 'notes': notes, 'hostSteps': host_steps}

    def _effect_subset(self, kargs):
        """The subset keeps only rules killfx / the hook touch; a stock effect (Snow's ent_dst_xt_snowman, ...) needs its own
        rules too. One subset per effect, cut once from the full template and cached."""
        if self.mode != 'subset' or not getattr(self, '_sub_in', None):
            return
        _host_markers(kargs)
        mod, plan = _effect_plan()
        eff, names = mod.preview_names(plan) if plan is not None else ([], [])
        hs = _modmaker('headshot') if _HEADSHOT['value'] else None
        if hs is not None and hasattr(hs, 'preview_effects'):
            eff = list(eff) + [e for e in hs.preview_effects(_HEADSHOT['value']) if e not in eff]   # Marbles / Confetti copies
        key = tuple(eff) + tuple(sorted(names))
        if key not in self._sub_fx:
            if not key:
                self._sub_fx[key] = self._sub_base
            else:
                want, keep = self._sub_in
                sx, _info = template_subset(self.full[self.tpl_xml_key], want + eff, keep | set(names))
                self._sub_fx[key] = sx or self._sub_base
        self.sub[self.tpl_xml_key] = self._sub_fx[key]
    def close(self): self.yp.close()

_PREVIEW_UNAVAILABLE = "Live game-effects preview isn't available, so the simplified preview is shown."

def _where(x):
    """Batch 1 A11: the innermost frame of an exception as file:function:line (no folders), for the ui.error row."""
    try:
        import traceback
        tb = traceback.extract_tb(x.__traceback__)
        if not tb: return ''
        f = tb[-1]
        return re.sub(r'[^A-Za-z0-9_.:<>-]', '_', '%s:%s:%s' % (os.path.basename(f.filename), f.name, f.lineno))[:64]
    except Exception:
        return ''

def _soft(notes, what, fn, *args):
    """Batch 1 A11 (TI-063 effects_rc34_attributeerror): an optional host step (subset cut, headshot, motion,
    spark life) that raises must not fail the whole preview. The step is skipped and noted; the export path is
    unchanged (this file is the preview worker only)."""
    try:
        return fn(*args)
    except Exception as x:
        notes.append('%s skipped (%s at %s)' % (what, type(x).__name__, _where(x)))
        return None

def serve(a):
    def say(o): sys.stdout.write(json.dumps(o, ensure_ascii=False) + '\n'); sys.stdout.flush()
    try:
        w = Worker(a.engine, _yptool(a)[0], a.codewalker_dir, a.template_root, subset=not a.no_subset)
    except Exception as x:
        print(f'yptool --serve did not start: {x}', file=sys.stderr)
        say({'event': 'error', 'code': 'serve_unavailable', 'message': _PREVIEW_UNAVAILABLE})
        return 1
    say({'event': 'ready', 'ms': w.ready_ms, 'template': w.info, 'yptool': w.yp.ready, 'pid': os.getpid(), 'can': ['drop']})
    todo, gone = queue.Queue(), set()   # gone: the ids of changes the app no longer wants
    def listen():   # its own thread: word of a newer change comes while an older one runs
        for line in sys.stdin:
            line = line.strip()
            if not line: continue
            try: req = json.loads(line)
            except ValueError as x: todo.put({'bad': str(x)}); continue
            if req.get('cmd') == 'drop': gone.add(req.get('id')); continue
            todo.put(req)
        todo.put({'cmd': 'quit'})
    threading.Thread(target=listen, daemon=True).start()
    while True:
        req = todo.get()
        if 'bad' in req: say({'rc': 2, 'error': f'bad request: {req["bad"]}'}); continue
        if req.get('cmd') == 'quit': break
        me = req.get('id'); _STOP['asked'] = lambda: me in gone
        try: _go_on(); r = w.change(req.get('out'), req.get('args') or [], bool(req.get('textures')), bool(req.get('force')))
        except Dropped: r = {'rc': 75, 'dropped': True}
        except Exception as x: r = {'rc': 34, 'error': f'{type(x).__name__}: {x}', 'where': _where(x)}
        _STOP['asked'] = None; gone.discard(me)
        r['id'] = req.get('id'); r['cache'] = dict(w.stats); say(r)
    w.close(); return 0

def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = p.add_subparsers(dest='cmd', required=True)
    for n in ('fast', 'pack'):
        s = sp.add_parser(n); s.add_argument('--out', required=True); s.add_argument('--yptool'); s.add_argument('--codewalker-dir'); s.add_argument('--engine')
        s.add_argument('--force', action='store_true')
    v = sp.add_parser('serve'); v.add_argument('--yptool'); v.add_argument('--codewalker-dir'); v.add_argument('--engine', required=True); v.add_argument('--template-root')
    v.add_argument('--no-subset', action='store_true', help='killfx on the full template (slower; for checks)')
    f = sp.choices['fast']; f.add_argument('--template-root'); f.add_argument('--textures', action='store_true'); f.add_argument('kargs', nargs=argparse.REMAINDER)
    k = sp.choices['pack']; k.add_argument('--pack', required=True); k.add_argument('--dat'); k.add_argument('--gta-dir'); k.add_argument('--no-textures', action='store_true')
    a = p.parse_args()
    if a.cmd == 'serve': return serve(a)
    out = os.path.abspath(a.out); os.makedirs(out, exist_ok=True); t0 = time.time()
    if a.cmd == 'fast':
        if not a.engine: raise SystemExit('preview_effects: fast needs --engine <engine dir with tools\\killfx.py>')
        kargs = a.kargs[1:] if a.kargs[:1] == ['--'] else a.kargs
        work = os.path.join(out, '_fastwork'); rc, tpl = _maths(os.path.abspath(a.engine), a.template_root, work, kargs); tm = int((time.time() - t0) * 1000)
        if rc: print(f'preview_effects: killfx maths failed (rc={rc})', file=sys.stderr); return 1
        args = ['--pack', os.path.join(work, '_work', 'core.ypt.xml'), '--tex-dir', os.path.join(tpl, 'textures'), '--dat', os.path.join(work, 'bloodfx.dat'), '--out', out]
        if not a.textures: args.append('--no-textures')
    else:
        tm = 0; args = ['--pack', a.pack, '--out', out] + (['--dat', a.dat] if a.dat else []) + (['--gta-dir', a.gta_dir] if a.gta_dir else []) + (['--no-textures'] if a.no_textures else [])
    if a.force: args.append('--force')
    r, ty = _run_yptool(a, args); dec = _pillow_dds(out) if r.returncode == 0 else 0
    lines = [l for l in r.stdout.splitlines() if l.strip()]
    for l in lines[:-1]: print(l)
    if r.stderr.strip(): print(r.stderr.strip(), file=sys.stderr)
    print(f'PREVIEW-EFFECTS {a.cmd} maths={tm}ms yptool={ty}ms pillow={dec} total={int((time.time() - t0) * 1000)}ms')
    if lines: print(lines[-1])
    return r.returncode

if __name__ == '__main__': sys.exit(main())
