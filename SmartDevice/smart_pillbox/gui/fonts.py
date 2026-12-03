"""Registers the bundled fonts (config.FONT_FILES) with Qt once, so the emulator looks the same on
every OS and in offscreen CI. A missing or unreadable file is logged and the next family in
styles.FONT_* is used instead."""
from __future__ import annotations

import logging

from PySide6.QtGui import QFontDatabase

from smart_pillbox import config

logger = logging.getLogger(__name__)

_loaded = False


def load_fonts() -> None:
    """Idempotent; needs a QGuiApplication."""
    global _loaded
    if _loaded:
        return
    _loaded = True
    for path in config.FONT_FILES:
        if not path.is_file():
            logger.info("Bundled font missing: %s (falling back to a system font).", path)
            continue
        if QFontDatabase.addApplicationFont(str(path)) < 0:
            logger.warning("Could not load font %s.", path)
