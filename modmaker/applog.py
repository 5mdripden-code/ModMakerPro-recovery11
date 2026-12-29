"""App log for support: %APPDATA%\\ModMaker\\logs\\modmaker.log (rotating, 3 x 1 MB).

Added Oct 22 2026 4:10 PM PT after an export was blocked with nothing on disk to say why.
Logs startup, the first-run setup state (stage, templates dir, what's missing, engine tools check),
setup runs, export attempts / results / failures and uncaught exceptions. No licence keys, no secrets:
callers pass only codes, stages, paths and counts.
"""
from __future__ import annotations

import logging
import logging.handlers
import os
import sys
import threading
from typing import Any, Dict, Optional

_LOG = logging.getLogger("modmaker")
_LOG.addHandler(logging.NullHandler())        # quiet until setup() (tests, dev runs)
_path: Optional[str] = None


def log_dir() -> str:
    if os.environ.get("MODMAKER_SELFTEST") == "1" and os.environ.get("MODMAKER_HOME"):       # a test run: never the log of the app a person uses
        return os.path.join(os.environ["MODMAKER_HOME"], "logs")
    appdata = os.environ.get("APPDATA") or os.path.join(os.path.expanduser("~"), "AppData", "Roaming")
    return os.path.join(appdata, "ModMaker", "logs")


def setup() -> Optional[str]:
    """Idempotent. Returns the log file path (None if the folder can't be written; the app still runs)."""
    global _path
    if _path:
        return _path
    try:
        d = log_dir(); os.makedirs(d, exist_ok=True)
        p = os.path.join(d, "modmaker.log")
        h = logging.handlers.RotatingFileHandler(p, maxBytes=1_000_000, backupCount=3, encoding="utf-8")
        h.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(message)s"))
        _LOG.addHandler(h); _LOG.setLevel(logging.INFO); _LOG.propagate = False
        _path = p
    except OSError:
        return None
    prev = sys.excepthook

    def hook(t, v, tb):
        _LOG.error("uncaught exception", exc_info=(t, v, tb))
        prev(t, v, tb)
    sys.excepthook = hook
    if hasattr(threading, "excepthook"):
        tprev = threading.excepthook

        def thook(a):
            _LOG.error("uncaught exception in thread %s", getattr(a.thread, "name", "?"),
                       exc_info=(a.exc_type, a.exc_value, a.exc_traceback))
            tprev(a)
        threading.excepthook = thook
    _native_crashes(d)
    return _path


_crash_fh = None


def _native_crashes(folder: str) -> None:
    """A hard crash (Qt, the GPU driver, a native module) writes its stack to logs/crash.log, kept for support."""
    global _crash_fh
    try:
        import faulthandler
        _crash_fh = open(os.path.join(folder, "crash.log"), "a", encoding="utf-8")
        faulthandler.enable(file=_crash_fh, all_threads=True)
    except (OSError, RuntimeError, ValueError):
        _crash_fh = None


def path() -> Optional[str]:
    return _path


def _flush() -> None:
    for handler in list(_LOG.handlers):
        try:
            handler.flush()
        except OSError:
            pass


def info(msg: str, *a: Any) -> None:
    _LOG.info(msg, *a)
    _flush()


def warning(msg: str, *a: Any) -> None:
    _LOG.warning(msg, *a)
    _flush()


def error(msg: str, *a: Any, exc: Any = False) -> None:
    """``exc``: True inside an except, or the exception itself: its traceback goes into the log too."""
    _LOG.error(msg, *a, exc_info=exc)
    _flush()


def setup_summary(st: Dict[str, Any]) -> str:
    """One line from FirstRun.state(): stage, templates dir + missing, engine tools check, GTA found."""
    cw = st.get("codewalker") or {}
    tp = st.get("templates") or {}
    gta = st.get("gta") or {}
    return ("stage=%s ready=%s templatesDir=%s missing=%s tools(required=%s ok=%s code=%s dir=%s bundled=%s) gta=%s "
            "gtaDir=%s gtaSaved=%s gtaSavedMissing=%s engine=%s"
            % (st.get("stage"), st.get("ready"), tp.get("dir"), (tp.get("missing") or [])[:6], cw.get("required"),
               cw.get("ok"), cw.get("hostCode") or cw.get("code"), cw.get("dir"), cw.get("bundled"),
               gta.get("found"), gta.get("dir"), gta.get("saved"), gta.get("savedMissing"),
               (st.get("engine") or {}).get("found")))
