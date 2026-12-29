"""Top-level <Item> lookups in a ParticleEffect XML dictionary.

Standard library only: the preview workers run this under the engine's own python,
which cannot read the frozen app's archive (packaging/check_build_inputs.py ships it loose).
"""
from __future__ import annotations

import re
import sys
import threading
from bisect import bisect_left, bisect_right
from typing import Dict, List, Optional, Tuple


def _checkpoint() -> None:
    """1.7.5 Q11: Cancel build checkpoint. One lookup lists every top-level Item of an 8-26 MB dictionary (about a
    second on a loaded PC, 20+ lookups per RGB export). modmaker.export_session.checkpoint only acts inside an
    export's session; the preview workers run this file under the engine's python without modmaker loaded, so it is
    found through sys.modules and never imported here."""
    session = sys.modules.get("modmaker.export_session")
    if session is not None:
        session.checkpoint()


def _top_items(block: str) -> List[Tuple[int, int]]:
    items = []
    i = 0
    _checkpoint()
    while True:
        if items and not len(items) & 255:
            _checkpoint()
        start = block.find("<Item>", i)
        if start < 0:
            break
        depth = 1
        j = start + len("<Item>")
        while depth and j < len(block):
            opened = block.find("<Item>", j)
            closed = block.find("</Item>", j)
            if closed < 0:
                return items
            if opened != -1 and opened < closed:
                depth += 1
                j = opened + len("<Item>")
            else:
                depth -= 1
                j = closed + len("</Item>")
        items.append((start, j))
        i = j
    return items


def _item_name(item: str) -> str:
    match = re.search(r"<Name>([^<]+)</Name>", item)
    return match.group(1) if match else ""


def _dict_body(xml: str, tag: str) -> Tuple[int, int]:
    start = xml.find(f"<{tag}>")
    end = xml.find(f"</{tag}>")
    if start < 0 or end < 0 or end < start:
        raise ValueError(f"glitter look: {tag} is missing")
    return start, end


def _named_item(block: str, name: str) -> Optional[Tuple[int, int, str]]:
    for start, end in _top_items(block):
        item = block[start:end]
        if _item_name(item) == name:
            return start, end, item
    return None


# ---- 1.9.2: where the entries sit, looked up once ----
# The effects file has 46 MB and about 4,700 entries, and an export changes a few dozen of them. Every step used to walk all entries again to
# find one name (0.3 to 1 s each). ``places`` walks a dictionary once, ``splice`` writes a change and moves the list along with it. The answers
# are those of ``_dict_body`` + ``_named_item``: text the list can't describe (an entry that is never closed) is walked the old way.
KEEP = 2                    # texts remembered per thread: the one a step got and the one it made
CHECK = 1 << 20             # characters handed to the XML reader at a time (about 15 ms), so a cancel and the window get their turn
_TAGS = re.compile(r"<(/?)Item>")
_NAME = re.compile(r"<Name>([^<]+)</Name>")
_PLAIN_ENTRY = re.compile(r"<Item>\s*<Name>[^<]+</Name>")
_TIDY_ENTRY = re.compile(r"<Item>(\r?\n)   <Name>[^<]+</Name>\1")
_LOCAL = threading.local()


class _Part:
    """One dictionary: where its tags stand, and per entry where it begins and ends and its first <Name>. ``plain``: nothing but blanks between
    the entries, and each begins with its name, so an XML reader sees the same entries and names. ``tidy``: every entry's own name stands alone on
    the line after its <Item>, indented by three, and every other name deeper; it is the line end they all have ("" = not tidy, None = no entry)."""
    __slots__ = ("start", "end", "starts", "ends", "names", "plain", "tidy", "first")

    def __init__(self, start, end, starts, ends, names, plain, tidy):
        self.start, self.end, self.starts, self.ends, self.names, self.plain, self.tidy = start, end, starts, ends, names, plain, tidy
        self.first: Optional[Dict[str, int]] = None

    def holds(self, at: int) -> int:
        """The entry that position ``at`` lies in, -1 for none."""
        i = bisect_right(self.starts, at) - 1
        return i if i >= 0 and at < self.ends[i] else -1

    def index(self, name: str) -> int:
        if self.first is None:
            self.first = {n: i for i, n in reversed(list(enumerate(self.names)))}
        return self.first.get(name, -1)


class _Places:
    __slots__ = ("xml", "parts", "sound")

    def __init__(self, xml: str):
        self.xml = xml
        self.parts: Dict[str, Optional[_Part]] = {}
        self.sound: Optional[bool] = None


def _kept() -> List[_Places]:
    rows = getattr(_LOCAL, "rows", None)
    if rows is None:
        rows = _LOCAL.rows = []
    return rows


def forget() -> None:
    """The export (or the preview's request) is over: hold no text any more."""
    _kept().clear()


def _known(xml: str) -> Optional[_Places]:
    rows = _kept()
    for row in rows:
        if row.xml is xml:
            return row
    for row in rows:
        if len(row.xml) == len(xml) and row.xml == xml:
            return row
    return None


def _remember(row: _Places) -> _Places:
    rows = _kept()
    rows.insert(0, row)
    del rows[KEEP:]
    return row


def places(xml: str) -> _Places:
    return _known(xml) or _remember(_Places(xml))


def _entry_end(xml: str, start: int, stop: int) -> int:
    """Where the entry that opens at ``start`` ends, -1 when it is never closed. The file's own layout (the close on a line of its own, indented
    like the open) is tried first and proven by counting the tags; anything else goes from tag to tag like ``_top_items``."""
    line = xml.rfind("\n", 0, start)
    indent = xml[line + 1:start]
    if line >= 0 and not indent.strip(" \t"):
        close = xml.find("\n" + indent + "</Item>", start, stop)
        if close >= 0:
            end = close + 1 + len(indent) + len("</Item>")
            depth, last = 0, 0
            tags = _TAGS.findall(xml, start, end)
            for last, closing in enumerate(tags, 1):
                depth += -1 if closing else 1
                if not depth:
                    break
            if not depth and last == len(tags):
                return end
    depth, at = 1, start + len("<Item>")
    while depth:
        opened, closed = xml.find("<Item>", at, stop), xml.find("</Item>", at, stop)
        if closed < 0:
            return -1
        if opened != -1 and opened < closed:
            depth, at = depth + 1, opened + len("<Item>")
        else:
            depth, at = depth - 1, closed + len("</Item>")
    return at


def _walk(xml: str, start: int, stop: int):
    """(starts, ends, names, plain, tidy) of the entries in xml[start:stop], None when one is never closed."""
    starts: List[int] = []
    ends: List[int] = []
    names: List[str] = []
    plain, tidy, at = True, None, start
    _checkpoint()
    while True:
        if starts and not len(starts) & 63:
            _checkpoint()
        a = xml.find("<Item>", at, stop)
        if plain and xml[at:stop if a < 0 else a].strip():
            plain = False
        if a < 0:
            return starts, ends, names, plain, tidy
        b = _entry_end(xml, a, stop)
        if b < 0:
            return None
        found = _NAME.search(xml, a, b)
        starts.append(a)
        ends.append(b)
        names.append(found.group(1) if found else "")
        plain = plain and _PLAIN_ENTRY.match(xml, a, b) is not None and "\r" not in names[-1]
        if tidy != "":
            own = _TIDY_ENTRY.match(xml, a, b)
            tidy = own.group(1) if own and tidy in (None, own.group(1)) and xml.count("<Name>", a, b) == 1 + xml.count("    <Name>", a, b) else ""
        at = b


def _part(xml: str, tag: str) -> Optional[_Part]:
    row = places(xml)
    if tag not in row.parts:
        start, end = _dict_body(xml, tag)
        got = _walk(xml, start + len(tag) + 2, end)
        row.parts[tag] = None if got is None else _Part(start, end, *got)
    return row.parts[tag]


def find_item(xml: str, tag: str, name: str) -> Optional[Tuple[int, int, str]]:
    """(start, end, entry) of the first entry called ``name`` in dictionary ``tag``, counted from the start of the file; None without one.
    ValueError without the dictionary, as ``_dict_body``."""
    part = _part(xml, tag)
    if part is None:
        start, end = _dict_body(xml, tag)
        got = _named_item(xml[start:end], name)
        return None if got is None else (start + got[0], start + got[1], got[2])
    i = part.index(name)
    return None if i < 0 else (part.starts[i], part.ends[i], xml[part.starts[i]:part.ends[i]])


def tidy(xml: str, tag: str) -> Optional[_Part]:
    """The list of dictionary ``tag`` when all of it has the file's own layout, else None (a missing dictionary too)."""
    try:
        part = _part(xml, tag)
    except ValueError:
        return None
    return part if part is not None and part.plain and part.tidy else None


def _moved(part: _Part, tag: str, xml: str, s: int, e: int, grown: int) -> Optional[_Part]:
    """``part`` after an edit; ``xml`` is the new text. Only the entries the edit touched are read again. None: list it anew."""
    low = part.start + len(tag) + 2
    if s >= part.end + len(tag) + 3:
        return part
    if e <= part.start:
        return _Part(part.start + grown, part.end + grown, [n + grown for n in part.starts], [n + grown for n in part.ends], part.names, part.plain, part.tidy)
    if s < low or e > part.end:
        return None
    first, after = bisect_right(part.ends, s), bisect_left(part.starts, e)
    if after < first:                                                      # an insert just between two entries
        after = first
    left = part.ends[first - 1] if first else low
    right = (part.starts[after] if after < len(part.starts) else part.end) + grown
    got = _walk(xml, left, right)
    if got is None:
        return None
    return _Part(part.start, part.end + grown, part.starts[:first] + got[0] + [n + grown for n in part.starts[after:]],
                 part.ends[:first] + got[1] + [n + grown for n in part.ends[after:]], part.names[:first] + got[2] + part.names[after:],
                 part.plain and got[3], got[4] if part.tidy is None else part.tidy if got[4] in (None, part.tidy) else "")


def splice(xml: str, s: int, e: int, new: str) -> str:
    """xml[:s] + new + xml[e:], with the list of entries moved along."""
    out = "".join((xml[:s], new, xml[e:]))
    row, near = _known(xml), len("</ParticleRuleDictionary>")
    if row is None or not row.parts:
        return out
    if "Dictionary" in xml[s:e] or "Dictionary" in new or \
            xml[max(0, s - near):e + near].count("Dictionary>") != out[max(0, s - near):s + len(new) + near].count("Dictionary>"):
        return out                                                         # it may have made or broken a dictionary: listed anew when asked
    grown = len(new) - (e - s)
    fresh = _Places(out)
    for tag, part in row.parts.items():
        if part is not None:
            now = _moved(part, tag, out, s, e, grown)
            if now is not None:
                fresh.parts[tag] = now
                if row.sound and part.start + len(tag) + 2 <= s and e <= part.end:      # whole entries of a sound text, changed: still sound if they are
                    first = bisect_right(part.ends, s)
                    left = part.ends[first - 1] if first else part.start + len(tag) + 2
                    after = max(first, bisect_left(part.starts, e))
                    right = (part.starts[after] if after < len(part.starts) else part.end) + grown
                    fresh.sound = _readable("<a>" + out[left:right] + "</a>") or None
    _remember(fresh)
    return out


# ---- one effect without reading the whole file as a tree ----
_ODD = ("<!", "&", "xmlns") + tuple(tag + blank for tag in ("<Name", "</Name", "</Item") for blank in " \t\n")


_UNNAMED = "<Name />"        # an entry without a name inside another one: the game's own file has four. It hides no name; ``plain`` looks after the entry's own


def _readable(xml: str) -> bool:
    """Does the XML reader take it (the same one that would build the tree), and is nothing in it that hides or respells a name?"""
    if any(xml.count(mark) != (xml.count(_UNNAMED) if mark == "<Name " else 0) for mark in _ODD) or xml.find("<?", 1) >= 0 or ("\r" in xml and xml.count("\r") != xml.count("\r\n")):
        return False
    from xml.parsers import expat
    reader = expat.ParserCreate(None, "}")                                 # as xml.etree makes it
    try:
        for at in range(0, len(xml), CHECK):
            _checkpoint()
            reader.Parse(xml[at:at + CHECK])
        reader.Parse("", True)
    except (expat.ExpatError, UnicodeError):
        return False
    return True


def sound(xml: str) -> bool:
    """True: well-formed, and names stand in it plainly, so an entry can be cut out and read alone. Checked once, then carried by ``splice``."""
    row = places(xml)
    if row.sound is None:
        row.sound = _readable(xml)
    return row.sound


def effect_item(xml: str, name: str) -> Optional[str]:
    """The text of the first <Item> anywhere whose <Name> is ``name``, "" when there is none. None: this text needs the whole tree."""
    tag = "EffectRuleDictionary"
    if not name or re.search(r"[<>&\s]", name) or not sound(xml):
        return None
    at = xml.find("<Name>" + name + "<")
    if at < 0:
        return ""
    try:
        part = _part(xml, tag)
    except ValueError:
        return None
    if part is None or not part.plain or xml.find("<Item", 0, part.start) >= 0:
        return None
    i = bisect_right(part.starts, at) - 1
    if i < 0 or at >= part.ends[i] or xml[part.starts[i] + len("<Item>"):at].strip():
        return None
    return xml[part.starts[i]:part.ends[i]]


class Named(dict):
    """One dictionary of a sound text as name -> entry (the first of a name, blanks around it left out): each is read as a small tree when it is
    asked for, and only the last few are kept. The whole file as one tree has a million parts; building and freeing it held the window."""
    READ = 64

    def __init__(self, xml: str, part: _Part):
        super().__init__((n.strip(), i) for i, n in reversed(list(enumerate(part.names))) if n.strip())
        self.order = sorted(self, key=super().__getitem__)
        self.xml, self.part, self.read = xml, part, {}

    def __getitem__(self, name):
        i = super().__getitem__(name)
        if i not in self.read:
            import xml.etree.ElementTree as ET
            _checkpoint()
            if len(self.read) >= self.READ:
                self.read.clear()
            self.read[i] = ET.fromstring(self.xml[self.part.starts[i]:self.part.ends[i]])
        return self.read[i]

    def items(self):
        return ((name, self[name]) for name in self.order)


def split(xml: str):
    """(the file's root with the three big dictionaries emptied, {tag: Named}). None: this text needs the whole tree."""
    tags = ("EffectRuleDictionary", "EmitterRuleDictionary", "ParticleRuleDictionary")
    if not sound(xml):
        return None
    try:
        parts = {tag: _part(xml, tag) for tag in tags}
    except ValueError:
        return None
    if any(part is None or not part.plain for part in parts.values()):
        return None
    import xml.etree.ElementTree as ET
    rest, at = [], 0
    for tag, part in sorted(parts.items(), key=lambda p: p[1].start):
        rest += [xml[at:part.start], "<%s />" % tag]
        at = part.end + len(tag) + 3
    try:
        root = ET.fromstring("".join(rest + [xml[at:]]))
    except ET.ParseError:
        return None
    if any(sum(1 for _ in root.iter(tag)) != 1 or root.find(tag) is None for tag in tags):
        return None
    return root, {tag: Named(xml, part) for tag, part in parts.items()}


def small(xml: str, name: str) -> Optional[str]:
    """A small file with effect ``name`` and the emitters and particles it names: ``pack_validator.layers_from_xml`` reads the same layers of that
    effect from it as from ``xml``. None: this text needs the whole tree."""
    tags = ("EffectRuleDictionary", "EmitterRuleDictionary", "ParticleRuleDictionary")
    if not sound(xml):
        return None
    try:
        parts = [_part(xml, tag) for tag in tags]
    except ValueError:
        return None
    if any(part is None or not part.plain for part in parts):
        return None
    # The three lists must stand right in the root, once: everything up to the last one, with the lists emptied, read as a tree of its own.
    import xml.etree.ElementTree as ET
    frame, at = [], 0
    for tag, part in sorted(zip(tags, parts), key=lambda p: p[1].start):
        frame += [xml[at:part.start], "<%s />" % tag]
        at = part.end + len(tag) + 3
    head = "".join(frame)
    root = re.match(r"\s*(?:<\?[^>]*\?>)?\s*<([\w.:-]+)[^>]*>", head)
    try:
        inside = [child.tag for child in ET.fromstring(head + "</%s>" % root.group(1))]
    except (AttributeError, ET.ParseError):
        return None
    if any(inside.count(tag) != 1 for tag in tags):
        return None
    lists = [{n.strip(): i for i, n in reversed(list(enumerate(part.names)))} for part in parts]
    wanted: List[List[int]] = [[], [], []]
    i = lists[0].get(name)
    if i is not None:
        wanted[0].append(i)
        events = ET.fromstring(xml[parts[0].starts[i]:parts[0].ends[i]]).find("EventEmitters")
        for event in (events if events is not None else ()):
            for n, field in ((1, "EmitterRule"), (2, "ParticleRule")):
                j = lists[n].get((event.findtext(field) or "").strip())
                if j is not None and j not in wanted[n]:
                    wanted[n].append(j)
    return "<Small>" + "".join("<%s>%s</%s>" % (tag, "".join(xml[part.starts[j]:part.ends[j]] for j in picks), tag)
                               for tag, part, picks in zip(tags, parts, wanted)) + "</Small>"
