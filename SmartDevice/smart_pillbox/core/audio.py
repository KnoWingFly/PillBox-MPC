"""Chime of a popped-up compartment.

Plays config.CHIME_SOUND_PATH (smart_pillbox/assets/chime.wav by default,
PILLCARE_CHIME_FILE overrides) through QSoundEffect, which only accepts
uncompressed PCM WAV: 16-bit, 44.1 or 48 kHz, mono or stereo, about 1-3 s.
Without a usable file it falls back to the system beep. QSoundEffect is
asynchronous, so nothing here blocks the GUI. play_effect plays the short mechanical
effects in assets/sfx/ (tools/make_sounds.py) the same way.
"""

import logging

from PySide6.QtCore import QUrl
from PySide6.QtMultimedia import QSoundEffect
from PySide6.QtWidgets import QApplication

from smart_pillbox import config

logger = logging.getLogger(__name__)

_effect: QSoundEffect | None = None
_effect_loaded = False
_volume = config.CHIME_VOLUME


def _sound() -> QSoundEffect | None:
    """The chime, created on first use (needs the QApplication); None if there is no file."""
    global _effect, _effect_loaded
    if not _effect_loaded:
        _effect_loaded = True
        path = config.CHIME_SOUND_PATH
        if path.is_file():
            _effect = QSoundEffect(QApplication.instance())
            _effect.setSource(QUrl.fromLocalFile(str(path)))
            _effect.setVolume(_volume)
            logger.info("Chime sound: %s", path)
        else:
            logger.info("No chime file at %s; using the system beep.", path)
    if _effect is not None and _effect.status() == QSoundEffect.Status.Error:
        return None  # not a PCM WAV (or unreadable): beep instead
    return _effect


def set_volume_level(level: str | None) -> None:
    """Applies the config's chime_volume_level (LOW / MEDIUM / HIGH); unknown or None keeps the default."""
    global _volume
    _volume = config.CHIME_VOLUME_LEVELS.get(level or "", config.CHIME_VOLUME)
    if _effect is not None:
        _effect.setVolume(_volume)
    for effect in _effects.values():
        if effect is not None:
            effect.setVolume(_volume * config.SFX_VOLUME_SCALE)


# Mechanical sound effects (config.SFX_*), one QSoundEffect each, created on first use.
_effects: dict[str, QSoundEffect | None] = {}


def play_effect(name: str) -> None:
    """Plays a short effect (pop-up motor, lid, solenoid, sachet); silent if muted or missing."""
    if not config.SFX_ENABLED:
        return
    if name not in _effects:
        path = config.sfx_path(name)
        effect = None
        if path.is_file() and QApplication.instance() is not None:
            effect = QSoundEffect(QApplication.instance())
            effect.setSource(QUrl.fromLocalFile(str(path)))
            effect.setVolume(_volume * config.SFX_VOLUME_SCALE)
        else:
            logger.info("No sound effect file at %s.", path)
        _effects[name] = effect
    effect = _effects[name]
    if effect is not None and effect.status() != QSoundEffect.Status.Error:
        effect.play()


def play_chime() -> None:
    effect = _sound()
    if effect is None:
        app = QApplication.instance()
        if app:
            app.beep()
    elif not effect.isPlaying():
        effect.play()  # plays as soon as loading finishes if it is still loading
    logger.debug("Chime sounded")


def stop_chime() -> None:
    if _effect is not None:
        _effect.stop()
