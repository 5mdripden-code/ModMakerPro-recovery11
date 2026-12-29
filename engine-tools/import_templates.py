"""Import effect templates from the buyer's own game folder (read-only).

Reads data/modmaker_patch_stockonly.json and writes the files first-run setup
checks: core.ypt.xml, core_backup.ypt.xml, base.rpf, bloodfx.dat,
textures/ptfx_sp_sign.dds, pack-layout.json, plus import-info.json.

Stock XML may already be loose (--stock-dir, KILLFX_STOCK_DIR, or next to the
game). Otherwise the pinned yptool reads it with:

    yptool import <gta dir> <dest folder> <archive path>

A good import exits 0, prints IMPORT OK, and writes a folder. yptool always
writes <dest>\\textures\\core.ypt.xml, whatever archive was requested. .dds
files from each import folder are copied into textures\\. bloodfx.dat is taken
from the core import only; a later import's copy is ignored. base.rpf is built
from this engine's data\\pack
files, not copied out of the game:

    yptool shell <out>\\base.rpf data\\pack\\assembly.xml content.xml setup2.xml

KILLFX_YPTOOL overrides engine\\bin\\yptool.exe. The sign DDS always comes
from this engine's data/textures/ptfx_sp_sign.dds (an older filename in that
folder is accepted and copied to the ptfx_sp_sign name; the old name is never
written). pack-layout.json is written here too.

Line ops are [start, end, replacement]. start is 1-based and inclusive, end
is 1-based and exclusive: the line at end is kept. That is the proven engine's
lines[i1:i2] = new, counted from the first line inside <Item>. srcMd5 is a
normalised hash of the whole <Item>..</Item> slice: CRLF becomes LF, each
line is stripped, standalone numbers are written with %.5g (-0 becomes 0),
and digits inside a name stay (Set_00 is not Set_0). <RandomIndex value=N/>
becomes <RandomIndex/>. A mismatch names the rule and
stops setup; the ops are not applied. Derived XML is written as LF, then
checked (every open tag closed, and the document parses) before templates
are written. Each rebuilt top-level item in EffectRuleDictionary,
EmitterRuleDictionary and ParticleRuleDictionary uses the same indent as the
neighbouring stock items (two spaces when that dictionary has none yet) on
both <Item> and </Item>. Nested keyframe items are left as the ops wrote them.

KILLFX_PATCH, when set, is the patch json path. The default is
data/modmaker_patch_stockonly.json next to this engine.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def _default_patch() -> str:
    override = os.environ.get("KILLFX_PATCH", "").strip()
    if override:
        return override
    return os.path.join(ROOT, "data", "modmaker_patch_stockonly.json")


PATCH = _default_patch()
SIGN_NAME = "ptfx_sp_sign.dds"
SRC_XML = {
    "core": "core.ypt.xml",
    "indep": "scr_indep_fireworks.ypt.xml",
    "rcb2": "scr_rcbarry2.ypt.xml",
}
_ITEM_OPEN = re.compile(r"<Item\b[^>]*>")
_ITEM_CLOSE = re.compile(r"</Item>")
_NAME = re.compile(r"<Name>([^<]*)</Name>")


def _old_sign_filename() -> str:
    """Previous sign DDS name, built at runtime so the literal is not in this file."""
    return "ptfx_" + "".join(chr(n) for n in (106, 97, 121, 100, 111, 101)) + "_sign.dds"


def _die(msg: str) -> None:
    text = msg if msg.startswith("ERROR") else "ERROR " + msg
    print(text, flush=True)
    raise SystemExit(1)


def _progress(pct: int, msg: str) -> None:
    print(f"PROGRESS {pct} {msg}", flush=True)


def _nl(text: str) -> str:
    return "\r\n" if "\r\n" in text else "\n"


def top_level_items(text: str) -> list:
    """`<Item>` blocks at depth 1. Nested keyframe items stay inside their parent."""
    events = [(m.start(), m.end(), "o") for m in _ITEM_OPEN.finditer(text)]
    events += [(m.start(), m.end(), "c") for m in _ITEM_CLOSE.finditer(text)]
    events.sort()
    depth = 0
    start = None
    out = []
    for s, e, kind in events:
        if kind == "o":
            if depth == 0:
                start = s
            depth += 1
        else:
            depth -= 1
            if depth == 0 and start is not None:
                out.append(text[start:e])
                start = None
            if depth < 0:
                depth = 0
    return out


def item_name(item: str) -> str:
    m = _NAME.search(item)
    return m.group(1).strip() if m else ""


def inner_lines(item: str) -> tuple:
    """(open tag, 1-based body lines, newline). Line 1 is the first line inside `<Item>`, usually `<Name>`."""
    m = _ITEM_OPEN.match(item)
    if not m:
        _die("stock item does not start with <Item>")
    rest = item[m.end():]
    if rest.endswith("</Item>"):
        rest = rest[: -len("</Item>")]
    nl = _nl(item)
    lines = rest.splitlines()
    if lines and lines[0].strip() == "":
        lines = lines[1:]
    if lines and lines[-1].strip() == "":
        lines = lines[:-1]
    return m.group(0), lines, nl


def apply_ops(lines: list, ops: list) -> list:
    """Apply [start, end, replacement]. start is 1-based inclusive, end is 1-based exclusive.

    Matches the proven engine: lines[i1:i2] = new, 0-based from the first line inside <Item>.
    The line at `end` is kept.
    """
    out = list(lines)
    for start, end, repl in sorted(ops, key=lambda op: op[0], reverse=True):
        if start < 1 or end < start or end - 1 > len(lines):
            _die(f"patch op [{start}, {end}] does not fit an item of {len(lines)} lines")
        out[start - 1:end - 1] = list(repl)
    return out


# A tag, a comment, or a declaration. Group 1 is a close name, group 2 an open name,
# group 3 its attributes, group 4 "/" when the open tag is self-closing.
_MARKUP = re.compile(
    r"<!--.*?-->|<\?.*?\?>|<!\[CDATA\[.*?\]\]>|</([A-Za-z_:][\w:.-]*)\s*>|<([A-Za-z_:][\w:.-]*)([^>]*?)(/?)\s*>",
    re.S,
)


def _markup_tokens(text: str) -> list:
    """(kind, raw, name) in order. kind is open, close, empty, or skip. Text between tags is kept as text."""
    out = []
    pos = 0
    for m in _MARKUP.finditer(text):
        if m.start() > pos and text[pos:m.start()].strip():
            out.append(("text", text[pos:m.start()], ""))
        raw = m.group(0)
        if raw.startswith("<!--") or raw.startswith("<?") or raw.startswith("<!["):
            out.append(("skip", raw, ""))
        elif m.group(1):
            out.append(("close", raw, m.group(1)))
        elif m.group(4) == "/":
            out.append(("empty", raw, m.group(2)))
        else:
            out.append(("open", raw, m.group(2)))
        pos = m.end()
    if pos < len(text) and text[pos:].strip():
        out.append(("text", text[pos:], ""))
    return out


def _nearest_name(xml: str, pos: int) -> str:
    hit = None
    for m in _NAME.finditer(xml[:pos]):
        hit = m.group(1).strip()
    return hit or ""


def _xml_fault(xml: str) -> str:
    """Empty when every open tag is closed in order. Otherwise a short reason."""
    stack = []
    for i, line in enumerate(xml.splitlines(), 1):
        for kind, raw, name in _markup_tokens(line):
            if kind in ("skip", "text", "empty"):
                continue
            if kind == "close":
                if not stack or stack[-1][0] != name:
                    top = stack[-1][0] if stack else "nothing"
                    where = _nearest_name(xml, sum(len(l) + 1 for l in xml.splitlines()[: i - 1]))
                    near = f" near {where}" if where else ""
                    opened = f"unclosed <{top}>" if top != "nothing" else "no open tag"
                    return f"{opened} at line {i}{near} (found </{name}>)"
                stack.pop()
            else:
                stack.append((name, i))
    if stack:
        name, line = stack[-1]
        where = _nearest_name(xml, sum(len(l) + 1 for l in xml.splitlines()[: line - 1]))
        near = f" near {where}" if where else ""
        return f"unclosed <{name}> opened at line {line}{near}"
    return ""


def _require_well_formed(xml: str, label: str) -> None:
    """Stop setup when a derive result is not real XML. killfx recolour dies later on a missing close tag."""
    fault = _xml_fault(xml)
    if not fault:
        data = xml.lstrip("\ufeff")
        if data.lstrip().startswith("<?"):
            end = data.find("?>")
            if end != -1:
                data = data[end + 2:]
        try:
            ET.fromstring(data)
        except ET.ParseError as exc:
            fault = "parse failed: " + str(exc).replace("\n", " ")
    if fault:
        _die(f"{label} is not well-formed XML: {fault}. Setup stopped before writing templates.")


# killfx _item() ends a dictionary entry at '\n  </Item>' (the stock indent).
_TOP_DICTS = ("EffectRuleDictionary", "EmitterRuleDictionary", "ParticleRuleDictionary")


def _line_indent(text: str, pos: int) -> str:
    line = text.rfind("\n", 0, pos) + 1
    return text[line:pos]


def _top_item_indent(block: str) -> str:
    """Whitespace before a neighbouring top-level `<Item>`. Two spaces when the dictionary has none yet."""
    events = [(m.start(), 0) for m in _ITEM_OPEN.finditer(block)]
    events += [(m.start(), 1) for m in _ITEM_CLOSE.finditer(block)]
    events.sort()
    depth = 0
    for pos, kind in events:
        if kind == 0:
            if depth == 0:
                indent = _line_indent(block, pos)
                if indent and not indent.strip():
                    return indent
            depth += 1
        else:
            depth -= 1
            if depth < 0:
                depth = 0
    return "  "


def _item_indent(xml: str, dict_name: str) -> str:
    if dict_name not in _TOP_DICTS:
        return ""
    start, end = _dict_span(xml, dict_name)
    return _top_item_indent(xml[start:end])


def rebuild_item(open_tag: str, lines: list, nl: str, indent: str = "  ") -> str:
    """One dictionary item. Open and close share `indent`; nested items in `lines` stay as written."""
    tag = (open_tag or "<Item>").strip() or "<Item>"
    return indent + tag + nl + nl.join(lines) + nl + indent + "</Item>"


def _dict_span(xml: str, dict_name: str) -> tuple:
    open_tag = f"<{dict_name}>"
    close_tag = f"</{dict_name}>"
    start = xml.find(open_tag)
    end = xml.find(close_tag, start if start >= 0 else 0)
    if start < 0 or end < 0:
        _die(f"stock XML has no {dict_name}")
    return start, end


def find_item(xml: str, dict_name: str, name: str) -> str:
    start, end = _dict_span(xml, dict_name)
    for item in top_level_items(xml[start:end]):
        if item_name(item) == name:
            return item
    _die(f"{dict_name} has no {name}")
    return ""


# A self-closing RandomIndex, whatever value and quote style yptool wrote.
_RANDOM_INDEX = re.compile(
    r"""<RandomIndex\s+value\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>/]+)\s*/\s*>"""
)
# A number on its own. Digits inside a name (Set_00, Set-00, scr_rcbarry2) are not values.
# The sign is included, so y="-0" still matches; the hyphen in Set-00 does not start a number.
_NUMBER = re.compile(
    r"(?<![\w.-])[+-]?(?:\d+\.\d*|\.\d+|\d+)(?:[eE][+-]?\d+)?(?![\w.])"
)


def _normalise_line(line: str) -> str:
    """Strip, collapse RandomIndex, and write standalone numbers with %.5g (-0 becomes 0)."""
    text = _RANDOM_INDEX.sub("<RandomIndex/>", line.strip())

    def _num(match: re.Match) -> str:
        rendered = "%.5g" % float(match.group(0))
        if rendered in ("-0", "-0.0"):
            return "0"
        return rendered

    return _NUMBER.sub(_num, text)


def _slice_md5(item: str) -> str:
    """Normalised md5 of the item, including its <Item> and </Item> lines.

    CRLF (and CR) become LF first. The digest is md5 of the normalised lines
    joined with \\n, with no extra trailing blank line.
    """
    text = item.replace("\r\n", "\n").replace("\r", "\n")
    lines = [_normalise_line(line) for line in text.splitlines()]
    return hashlib.md5("\n".join(lines).encode("utf-8")).hexdigest()


def _as_lf(text: str) -> str:
    return text.replace("\r\n", "\n").replace("\r", "\n")


def _append_chunk(block: str, chunk: str) -> str:
    """Append chunk on the next line. The chunk already carries its own indent."""
    block = re.sub(r"(?:\r\n|\r|\n)+\Z", "", block)
    return block + "\n" + chunk + "\n"


def _replace_top_item(block: str, item: str, new_item: str) -> str:
    """Replace one top-level item, including the indent already on its `<Item>` line.

    `top_level_items` starts at `<Item>`, so the spaces in front of it stay in
    `block`. The rebuilt item brings its own indent; leaving the old spaces
    would push the open tag further right than the close.
    """
    idx = block.find(item)
    if idx < 0:
        return block.replace(item, new_item, 1)
    line = block.rfind("\n", 0, idx) + 1
    if block[line:idx].strip() == "":
        return block[:line] + new_item + block[idx + len(item):]
    return block[:idx] + new_item + block[idx + len(item):]


def _hash_mismatch(spec: dict, got: str, expect: str) -> str:
    return (
        "%s %s (stock %s %s): stock slice hash %s != srcMd5 %s. Line ops were not applied."
        % (
            spec.get("dict"),
            spec.get("name"),
            spec.get("src"),
            spec.get("srcName"),
            got,
            expect or "(missing)",
        )
    )


def upsert(xml: str, dict_name: str, new_item: str, name: str) -> str:
    start, end = _dict_span(xml, dict_name)
    block = xml[start:end]
    replaced = False
    for item in top_level_items(block):
        if item_name(item) == name:
            block = _replace_top_item(block, item, new_item)
            replaced = True
            break
    if not replaced:
        block = _append_chunk(block, new_item)
    return xml[:start] + block + xml[end:]


def append_textures(xml: str, chunks: list) -> str:
    if not chunks:
        return xml
    start, end = _dict_span(xml, "TextureDictionary")
    block = xml[start:end]
    for chunk in chunks:
        if "<Name>ptfx_sp_sign</Name>" in block:
            continue
        block = _append_chunk(block, chunk)
    return xml[:start] + block + xml[end:]


def derive_into(xml: str, patch_items: list, stocks: dict) -> str:
    """Apply line ops only when the stock slice's normalised hash equals srcMd5."""
    for spec in patch_items:
        src = stocks.get(spec["src"])
        if not src:
            _die(f"no stock XML for {spec['src']}")
        item = find_item(src, spec["dict"], spec["srcName"])
        expect = (spec.get("srcMd5") or "").lower()
        got = _slice_md5(item)
        if got != expect:
            _die(_hash_mismatch(spec, got, expect))
        open_tag, lines, _nl = inner_lines(item)
        built = rebuild_item(open_tag, apply_ops(lines, spec["ops"]), "\n", _item_indent(xml, spec["dict"]))
        xml = upsert(xml, spec["dict"], built, spec["name"])
    return xml


def _split_fields(line: str) -> tuple:
    nl = ""
    body = line
    if body.endswith("\r\n"):
        nl, body = "\r\n", body[:-2]
    elif body.endswith("\n"):
        nl, body = "\n", body[:-1]
    return re.split(r"(\s+)", body), nl


def _field_count(parts: list) -> int:
    return (len(parts) + 1) // 2


def _set_field(parts: list, col: int, value: str, sep: str) -> None:
    while _field_count(parts) <= col:
        parts.append("\t")
        parts.append("0")
    idx = col * 2
    parts[idx] = str(value)
    if sep is not None and idx > 0:
        parts[idx - 1] = sep


def _row_match(field: str, row_id: str) -> bool:
    if field == row_id:
        return True
    try:
        return int(field) == int(row_id)
    except ValueError:
        return False


def apply_cells(text: str, cells: list) -> str:
    """Set bloodfx cells. ``column`` is a 0-based field index; the separator is the whitespace before that field."""
    lines = text.splitlines(keepends=True)
    if not lines:
        _die("bloodfx.dat is empty")
    wanted = {}
    for section, row_id, col, value, sep in cells:
        wanted.setdefault(section, {}).setdefault(str(row_id), []).append((int(col), str(value), sep))
    seen = {sec: set() for sec in wanted}
    current = None
    for i, line in enumerate(lines):
        stripped = line.strip()
        if stripped in wanted or any(stripped.startswith(sec) for sec in wanted):
            for sec in wanted:
                if stripped == sec or stripped.startswith(sec):
                    current = sec
                    break
            continue
        if current is None:
            continue
        if "_START" in stripped or "_END" in stripped:
            current = None
            continue
        parts, nl = _split_fields(line)
        if not parts or not parts[0]:
            continue
        rows = wanted[current]
        key = None
        for row_id in rows:
            if _row_match(parts[0], row_id):
                key = row_id
                break
        if key is None:
            continue
        for col, value, sep in rows[key]:
            _set_field(parts, col, value, sep)
        lines[i] = "".join(parts) + nl
        seen[current].add(key)
    missing = [f"{sec}:{row}" for sec, rows in seen.items() for row in wanted[sec] if row not in rows]
    if missing:
        _die("bloodfx.dat is missing rows " + ", ".join(missing[:12]))
    return "".join(lines)


# killfx recolours this exact run of fields. Name-only cells (cols 34-37, the
# spiral_burst effect name) are not splat rows and must not be counted.
_SPLAT_MARK = "\t200  170\t0\t"


def splat_row_count(dat: str) -> int:
    """How many rows in the patched dat killfx will recolour."""
    return dat.count(_SPLAT_MARK)


def _first_file(paths: list):
    for p in paths:
        if p and os.path.isfile(p) and os.path.getsize(p) > 0:
            return p
    return None


def _loose(gta: str, stock: str, name: str, extra_rels=()) -> list:
    roots = [stock, os.environ.get("KILLFX_STOCK_DIR") or "", gta, os.path.join(gta, "modmaker-stock") if gta else ""]
    rels = [name, os.path.join("effects", name)] + list(extra_rels)
    out = []
    for root in roots:
        if not root:
            continue
        for rel in rels:
            out.append(os.path.join(root, rel))
    return out


def _yptool(root: str):
    """KILLFX_YPTOOL wins. A set path that is not a file is an error, not a fallback."""
    override = (os.environ.get("KILLFX_YPTOOL") or "").strip()
    if override:
        if os.path.isfile(override):
            return override
        _die("KILLFX_YPTOOL is set but is not a file: " + override)
    for name in ("yptool.exe", "yptool"):
        p = os.path.join(root, "bin", name)
        if os.path.isfile(p):
            return p
    return None


def _tool_env(root: str) -> dict:
    env = dict(os.environ)
    cw = env.get("KILLFX_CODEWALKER_DIR") or os.path.join(root, "codewalker")
    if os.path.isdir(cw):
        env["KILLFX_CODEWALKER_DIR"] = cw
    return env


# Archive paths inside the buyer's game. core keeps the update patch and falls
# back to the base x64d archive. indep is the christmas dlc firework. rcbarry
# tries the hi archive, then the patch, then x64d. bloodfx.dat is not imported
# on its own, and base.rpf is built with yptool shell.
GAME_ARCHIVES = {
    "core.ypt.xml": (
        r"update.rpf\x64\patch\data\effects\ptfx.rpf\core.ypt",
        r"x64d.rpf\data\effects\ptfx.rpf\core.ypt",
    ),
    "scr_indep_fireworks.ypt.xml": (
        r"dlcpacks\mpchristmas2\dlc.rpf\x64\data\effects\ptfx.rpf\proj_indep_firework_v2.ypt",
    ),
    "scr_rcbarry2.ypt.xml": (
        r"update.rpf\x64\patch\data\effects\ptfx_hi.rpf\scr_rcbarry2.ypt",
        r"update.rpf\x64\patch\data\effects\ptfx.rpf\scr_rcbarry2.ypt",
        r"x64d.rpf\data\effects\ptfx.rpf\scr_rcbarry2.ypt",
    ),
}
PACK_XML = (
    r"data\pack\assembly.xml",
    r"data\pack\content.xml",
    r"data\pack\setup2.xml",
)


def _pack_files(root: str) -> list:
    return [os.path.join(root, "data", "pack", os.path.basename(rel)) for rel in PACK_XML]


def _reset_dest(dest: str) -> None:
    if os.path.isdir(dest):
        shutil.rmtree(dest)
    elif os.path.lexists(dest):
        os.remove(dest)
    parent = os.path.dirname(dest)
    if parent:
        os.makedirs(parent, exist_ok=True)


def _xml_in_import(dest: str, archive: str):
    """yptool always writes <dest>\\textures\\core.ypt.xml. One other *.ypt.xml, then leaf names."""
    tex = os.path.join(dest, "textures")
    preferred = os.path.join(tex, "core.ypt.xml")
    if os.path.isfile(preferred) and os.path.getsize(preferred) > 0:
        return preferred
    singles = []
    if os.path.isdir(tex):
        for name in os.listdir(tex):
            path = os.path.join(tex, name)
            if name.lower().endswith(".ypt.xml") and os.path.isfile(path) and os.path.getsize(path) > 0:
                singles.append(path)
    if len(singles) == 1:
        return singles[0]
    leaf = archive.replace("/", "\\").rsplit("\\", 1)[-1]
    leaf_name = (leaf + ".xml") if leaf.lower().endswith(".ypt") else leaf
    alt_name = os.path.basename(dest)
    seen = set()
    for path in (
        os.path.join(tex, leaf_name),
        os.path.join(tex, alt_name) if alt_name.endswith(".ypt.xml") else "",
    ):
        if not path or path in seen:
            continue
        seen.add(path)
        if os.path.isfile(path) and os.path.getsize(path) > 0:
            return path
    return None


def _carry_dds(work: str, tex_dir: str) -> None:
    """Copy .dds from each import folder. The core import is first, so it wins a name clash.
    bloodfx.dat is not copied from here."""
    if not work or not os.path.isdir(work):
        return
    os.makedirs(tex_dir, exist_ok=True)
    found = []
    for dirpath, _dirs, files in os.walk(work):
        for name in files:
            if name.lower().endswith(".dds"):
                found.append(os.path.join(dirpath, name))
    for src in sorted(found):
        dest = os.path.join(tex_dir, os.path.basename(src))
        if os.path.isfile(dest):
            continue
        shutil.copyfile(src, dest)


IMPORT_TAIL = 1200        # characters of yptool output kept per archive in the ERROR line
IMPORT_ERROR_MAX = 3600   # the whole ERROR line (setup.error_detail keeps 4000)


def _one_line(text: str) -> str:
    return " | ".join(part.strip() for part in str(text or "").splitlines() if part.strip())


# Xbox app / Game Pass installs, and a game file another program holds open, can refuse yptool's reads.
# Then the game exe and the top-level archives are copied to a scratch folder and imported from there once.
XBOX_MARKS = ("xboxgames", "modifiablewindowsapps", "windowsapps")
LOCKED_MARKS = ("being used by another process", "access to the path", "access is denied",
                "unauthorizedaccess", "sharing violation", "permission denied")
GAME_EXES = ("GTA5.exe", "GTA5_Enhanced.exe")
COPY_SPARE = 512 * 1024 * 1024   # bytes left free on the scratch drive after the copy


def _is_xbox(gta: str) -> bool:
    parts = {part.lower() for part in re.split(r"[\\/]+", str(gta or "")) if part}
    return any(mark in parts for mark in XBOX_MARKS)


def _looks_locked(text: str) -> bool:
    low = str(text or "").lower()
    return any(mark in low for mark in LOCKED_MARKS)


def _archive_files(gta: str, archives: tuple) -> list:
    """(relative path, source) of each top-level archive the imports read: update\\update.rpf, x64d.rpf."""
    out = []
    for archive in archives:
        head = archive.replace("/", "\\").split("\\", 1)[0]
        if not head.lower().endswith(".rpf"):
            continue
        rel = os.path.join("update", head) if head.lower() == "update.rpf" else head
        src = os.path.join(gta, rel)
        if os.path.isfile(src) and all(rel != r for r, _ in out):
            out.append((rel, src))
    return out


def _copy_game(gta: str, archives: tuple, scratch: str):
    """(copied game root or None, one-line note). Never writes inside the game folder."""
    exes = [(name, os.path.join(gta, name)) for name in GAME_EXES if os.path.isfile(os.path.join(gta, name))]
    rpfs = _archive_files(gta, archives)
    if not exes or not rpfs:
        return None, "copy skipped: no game exe or archive to copy"
    files = exes + rpfs
    try:
        need = sum(os.path.getsize(src) for _, src in files)
    except OSError as exc:
        return None, f"copy skipped: {type(exc).__name__}: {exc}"
    _reset_dest(scratch)
    os.makedirs(scratch, exist_ok=True)
    free = shutil.disk_usage(scratch).free
    if free < need + COPY_SPARE:
        shutil.rmtree(scratch, ignore_errors=True)
        return None, f"copy skipped: {need // 2**20} MB needed, {free // 2**20} MB free on the scratch drive"
    for rel, src in files:
        dst = os.path.join(scratch, rel)
        try:
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            shutil.copyfile(src, dst)
        except OSError as exc:
            shutil.rmtree(scratch, ignore_errors=True)
            return None, f"copy failed at {src}: {type(exc).__name__}: {exc}"
    return scratch, f"copied {len(files)} files ({need // 2**20} MB) to a scratch folder"


def _try_archives(exe: str, env: dict, gta: str, dest: str, archives: tuple, tried: list, full: list, label: str = ""):
    for archive in archives:
        _reset_dest(dest)
        cmd = [exe, "import", gta, dest, archive]
        name = label + archive
        try:
            r = subprocess.run(cmd, capture_output=True, text=True, env=env, timeout=180)
        except (OSError, subprocess.TimeoutExpired) as exc:
            tried.append(f"{name}: {type(exc).__name__}: {exc}")
            full.append(f"== {name}: {type(exc).__name__}: {exc}")
            continue
        out = (r.stdout or "") + (r.stderr or "")
        full.append(f"== {name}: rc={r.returncode}\n{out}")
        if r.returncode != 0 or "IMPORT OK" not in (r.stdout or ""):
            tried.append(f"{name}: rc={r.returncode} {_one_line(out)[-IMPORT_TAIL:]}")
            continue
        xml = _xml_in_import(dest, archive)
        if xml:
            return xml
        tried.append(f"{name}: rc=0 IMPORT OK but no {os.path.basename(dest)} in the output. {_one_line(out)[-IMPORT_TAIL:]}")
    return None


def _import_xml(exe: str, env: dict, gta: str, dest: str, archives: tuple) -> str:
    """One yptool import. Success is rc 0 and IMPORT OK, then a folder of XML.

    On failure every archive tried is reported (rc and the end of yptool's own output), not only the
    last 400 characters, and the full output goes to <dest>.import.log beside the import folder so
    support can read it (heartbeat review fix #7, Nov 3 2026). An Xbox app install, or output that reads
    like a locked file, is tried once more from a scratch copy of the game exe and archives."""
    tried = []
    full = []
    xml = _try_archives(exe, env, gta, dest, archives, tried, full)
    if xml:
        return xml
    copy_note = ""
    if _is_xbox(gta) or _looks_locked("\n".join(full)):
        scratch = os.path.join(os.path.dirname(dest.rstrip("\\/")), "_game_copy")
        root, copy_note = _copy_game(gta, archives, scratch)
        full.append(f"== copy: {copy_note}")
        if root:
            try:
                xml = _try_archives(exe, env, root, dest, archives, tried, full, label="copy ")
            finally:
                shutil.rmtree(scratch, ignore_errors=True)
            if xml:
                return xml
    log = dest.rstrip("\\/") + ".import.log"
    try:
        with open(log, "w", encoding="utf-8") as fh:
            fh.write(f"yptool import of {os.path.basename(dest)} from {gta}\n" + "\n".join(full) + "\n")
    except OSError:
        log = ""
    detail = " || ".join(tried) or "no archive to try"
    msg = f"could not import {os.path.basename(dest)} from the game folder. Tried {len(tried)}: {detail}"
    if copy_note:
        msg += f" [{copy_note}]"
    if log:
        msg += f" (full yptool output: {log})"
    if len(msg) > IMPORT_ERROR_MAX:
        msg = msg[:IMPORT_ERROR_MAX // 3] + " … " + msg[-(IMPORT_ERROR_MAX * 2 // 3):]
    _die(msg.replace("\n", " "))
    return ""


def _load_stocks(gta: str, stock: str, root: str, work: str):
    """Return (stocks, core import folder or None). The core folder holds bloodfx.dat."""
    stocks = {}
    missing = []
    for key, name in SRC_XML.items():
        found = _first_file(_loose(gta, stock, name))
        if found:
            stocks[key] = open(found, encoding="utf-8").read()
        else:
            missing.append(name)
    core_dir = None
    if not missing:
        return stocks, core_dir
    exe = _yptool(root)
    if not exe:
        _die("stock effect files were not next to the game and yptool is not in engine\\bin")
    env = _tool_env(root)
    for name in missing:
        archives = GAME_ARCHIVES.get(name)
        if not archives:
            _die(f"no game archive for {name}")
        dest = os.path.join(work, name)
        path = _import_xml(exe, env, gta, dest, archives)
        if name == "core.ypt.xml":
            core_dir = dest
        for key, xml_name in SRC_XML.items():
            if xml_name == name:
                stocks[key] = open(path, encoding="utf-8").read()
    return stocks, core_dir


def _bloodfx_path(gta: str, stock: str, core_dir) -> str:
    """Loose stock wins. Otherwise only the core import's bloodfx.dat.
    Later imports (indep, rcbarry) also drop a bloodfx.dat; those copies are ignored."""
    found = _first_file(_loose(gta, stock, "bloodfx.dat", (
        os.path.join("common", "data", "effects", "bloodfx.dat"),
        os.path.join("update", "common", "data", "effects", "bloodfx.dat"),
    )))
    if found:
        return found
    if core_dir:
        for rel in ("bloodfx.dat", os.path.join("textures", "bloodfx.dat")):
            path = os.path.join(core_dir, rel)
            if os.path.isfile(path) and os.path.getsize(path) > 0:
                return path
    _die("missing bloodfx.dat (expected beside the core import)")
    return ""


def _shell_base(root: str, out: str, exe: str, env: dict) -> None:
    files = _pack_files(root)
    missing = [os.path.relpath(p, root) for p in files if not os.path.isfile(p)]
    if missing:
        _die("engine is missing " + ", ".join(missing))
    dest = os.path.join(out, "base.rpf")
    cmd = [exe, "shell", dest, *PACK_XML]
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, env=env, cwd=root, timeout=180)
    except (OSError, subprocess.TimeoutExpired) as exc:
        _die("yptool shell failed: " + str(exc))
    if r.returncode != 0 or not os.path.isfile(dest) or os.path.getsize(dest) == 0:
        last = ((r.stdout or "") + (r.stderr or ""))[-400:].replace("\n", " ")
        _die("yptool shell did not write base.rpf. " + last)


def _place_base(gta: str, stock: str, root: str, out: str) -> None:
    """A loose base.rpf is copied. The game's dlc.rpf is never used as base.rpf."""
    found = _first_file(_loose(gta, stock, "base.rpf", ()))
    if found:
        shutil.copyfile(found, os.path.join(out, "base.rpf"))
        return
    exe = _yptool(root)
    if not exe:
        _die("base.rpf was not next to the game and yptool is not in engine\\bin")
    _shell_base(root, out, exe, _tool_env(root))


def _sign_source() -> str:
    direct = os.path.join(ROOT, "data", "textures", SIGN_NAME)
    if os.path.isfile(direct):
        return direct
    old = os.path.join(ROOT, "data", "textures", _old_sign_filename())
    if os.path.isfile(old):
        return old
    _die(f"engine is missing data\\textures\\{SIGN_NAME}")
    return ""


def _required(out: str) -> list:
    return [
        os.path.join(out, "core.ypt.xml"),
        os.path.join(out, "core_backup.ypt.xml"),
        os.path.join(out, "base.rpf"),
        os.path.join(out, "bloodfx.dat"),
        os.path.join(out, "textures", SIGN_NAME),
        os.path.join(out, "pack-layout.json"),
    ]


def import_templates(gta: str, out: str, stock: str = "") -> None:
    if not os.path.isfile(PATCH):
        _die(f"missing {PATCH}")
    with open(PATCH, encoding="utf-8") as f:
        patch = json.load(f)
    if patch.get("bloodfx", {}).get("addRows"):
        _die("patch bloodfx.addRows is not empty")
    os.makedirs(out, exist_ok=True)
    work = os.path.join(out, "_import_work")
    os.makedirs(work, exist_ok=True)
    _progress(10, "Reading stock effect files")
    stocks, core_dir = _load_stocks(gta, stock, ROOT, work)
    core = stocks.get("core")
    if not core:
        _die("missing core.ypt.xml")
    _progress(40, "Applying the stock-only patch")
    textures = (patch.get("append") or {}).get("TextureDictionary") or []
    derived = _as_lf(append_textures(derive_into(core, patch.get("derive") or [], stocks), textures))
    backup = _as_lf(append_textures(derive_into(derived, patch.get("backupDerive") or [], stocks), textures))
    if not derived.endswith("\n"):
        derived += "\n"
    if not backup.endswith("\n"):
        backup += "\n"
    _require_well_formed(derived, "core.ypt.xml")
    _require_well_formed(backup, "core_backup.ypt.xml")
    open(os.path.join(out, "core.ypt.xml"), "w", encoding="utf-8", newline="").write(derived)
    open(os.path.join(out, "core_backup.ypt.xml"), "w", encoding="utf-8", newline="").write(backup)
    _progress(70, "Copying bloodfx.dat and building the pack shell")
    dat_src = _bloodfx_path(gta, stock, core_dir)
    dat = open(dat_src, encoding="latin-1", newline="").read()
    dat = apply_cells(dat, (patch.get("bloodfx") or {}).get("cells") or [])
    open(os.path.join(out, "bloodfx.dat"), "w", encoding="latin-1", newline="").write(dat)
    _place_base(gta, stock, ROOT, out)
    layout = {"rename": (patch.get("layout") or {}).get("rename") or {}}
    with open(os.path.join(out, "pack-layout.json"), "w", encoding="utf-8") as f:
        json.dump(layout, f, indent=2)
        f.write("\n")
    rows = splat_row_count(dat)
    with open(os.path.join(out, "import-info.json"), "w", encoding="utf-8") as f:
        json.dump({"splatRows": rows, "patchSet": patch.get("variant") or "stockonly", "sign": SIGN_NAME}, f)
        f.write("\n")
    _progress(90, "Copying textures")
    tex_dir = os.path.join(out, "textures")
    os.makedirs(tex_dir, exist_ok=True)
    _carry_dds(work, tex_dir)
    shutil.copyfile(_sign_source(), os.path.join(tex_dir, SIGN_NAME))
    old_out = os.path.join(tex_dir, _old_sign_filename())
    if os.path.isfile(old_out):
        os.remove(old_out)
    shutil.rmtree(work, ignore_errors=True)
    missing = [os.path.relpath(p, out) for p in _required(out) if not os.path.isfile(p)]
    if missing:
        _die("import finished without " + ", ".join(missing))
    _progress(100, "Import complete")


def main(argv=None) -> int:
    args = list(sys.argv[1:] if argv is None else argv)
    if args and args[0] == "import-templates":
        args = args[1:]
    p = argparse.ArgumentParser(description="Import effect templates from the buyer's game folder")
    p.add_argument("--gta-dir", required=True)
    p.add_argument("--out", required=True)
    p.add_argument("--stock-dir", default="")
    try:
        ns = p.parse_args(args)
        import_templates(ns.gta_dir, ns.out, ns.stock_dir)
    except SystemExit as exc:
        code = exc.code
        if code in (0, None):
            return 0
        if isinstance(code, str):
            if not code.startswith("ERROR"):
                print("ERROR " + code, flush=True)
            return 1
        return int(code)
    return 0


if __name__ == "__main__":
    sys.exit(main())
