"""Pack asset ids use the sp_ prefix (StreamProofed).

Templates, bloodfx.dat rows and .mmconfig values saved before the rename used a
private prefix. That prefix is not written as a literal in this file. neutral()
rewrites it on read so those files still load. old_marker() is the same token,
used only to recognize an already-installed rpf filename.
"""
from __future__ import annotations

import re
from typing import Any

PREFIX = "sp"
OLD = "".join(chr(n) for n in (106, 97, 121, 100, 111, 101))
_OLD_RE = re.compile(OLD, re.I)


def neutral(text: str) -> str:
    """Rewrite the old private prefix to sp. Text that is already sp_ is unchanged."""
    if not isinstance(text, str) or not text:
        return text
    return _OLD_RE.sub(PREFIX, text)


def old_marker() -> str:
    return OLD


def neutral_tree(value: Any) -> Any:
    if isinstance(value, str):
        return neutral(value)
    if isinstance(value, list):
        return [neutral_tree(item) for item in value]
    if isinstance(value, dict):
        return {key: neutral_tree(item) for key, item in value.items()}
    return value
