"""Synthesises the emulator's mechanical sound effects into smart_pillbox/assets/sfx/.

Standard library only (wave, math, random with a fixed seed), so the files are reproducible and
their licence is simply the repository's. Run from SmartDevice/:  python tools/make_sounds.py

Output: mono, 44.1 kHz, 16-bit PCM WAV, the format QSoundEffect plays (see core/audio.py).
"""
from __future__ import annotations

import math
import random
import struct
import sys
import wave
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from smart_pillbox import config  # noqa: E402

RATE = 44_100
PEAK = 32_767
HEADROOM = 0.8          # normalise to 80 % of full scale
SEED = 7                # fixed: the noise is the same on every run


def _seconds(duration: float) -> range:
    return range(int(RATE * duration))


def _decay(t: float, tau: float) -> float:
    return math.exp(-t / tau)


def popup() -> list[float]:
    """Small geared motor pushing the chamber up: buzzy whirr rising in pitch, then a stop click."""
    rng = random.Random(SEED)
    out, phase, length = [], 0.0, 0.34
    for i in _seconds(length):
        t = i / RATE
        freq = 95 + 70 * (t / length)
        phase += freq / RATE
        saw = 2 * (phase % 1.0) - 1
        env = min(1.0, t / 0.03) * min(1.0, (length - t) / 0.04)
        out.append(0.5 * saw * env + 0.08 * rng.uniform(-1, 1) * env)
    out += click(0.5)
    return out


def click(level: float = 1.0) -> list[float]:
    """Latch click: a noise transient into a short ringing resonance."""
    rng = random.Random(SEED + 1)
    out = []
    for i in _seconds(0.07):
        t = i / RATE
        noise = rng.uniform(-1, 1) * _decay(t, 0.002)
        ring = math.sin(2 * math.pi * 2_300 * t) * _decay(t, 0.012)
        out.append(level * (0.7 * noise + 0.5 * ring))
    return out


def lid_open() -> list[float]:
    """Solenoid releases, the lid springs open: click plus a soft spring twang."""
    out = click()
    for i in _seconds(0.18):
        t = i / RATE
        out.append(0.25 * math.sin(2 * math.pi * (520 - 600 * t) * t) * _decay(t, 0.05))
    return out


def lid_close() -> list[float]:
    """Lid shuts on the rim: low plastic thunk with a click on top."""
    rng = random.Random(SEED + 2)
    out = []
    for i in _seconds(0.16):
        t = i / RATE
        thunk = math.sin(2 * math.pi * 150 * t) * _decay(t, 0.035)
        snap = rng.uniform(-1, 1) * _decay(t, 0.003)
        out.append(0.8 * thunk + 0.45 * snap)
    return out


def locked() -> list[float]:
    """The solenoid holds: two short buzzes, like a rejected lock."""
    out: list[float] = []
    for _ in range(2):
        for i in _seconds(0.075):
            t = i / RATE
            square = 1.0 if math.sin(2 * math.pi * 170 * t) >= 0 else -1.0
            env = min(1.0, t / 0.004) * min(1.0, (0.075 - t) / 0.01)
            out.append(0.45 * square * env)
        out += [0.0] * int(RATE * 0.05)
    return out


def drop() -> list[float]:
    """A sachet landing on the stack: a short falling 'plop'."""
    out = []
    for i in _seconds(0.12):
        t = i / RATE
        freq = 620 * math.exp(-t / 0.05) + 180
        out.append(math.sin(2 * math.pi * freq * t) * _decay(t, 0.04))
    return out


SOUNDS = {
    config.SFX_POPUP: popup,
    config.SFX_LID_OPEN: lid_open,
    config.SFX_LID_CLOSE: lid_close,
    config.SFX_LOCKED: locked,
    config.SFX_DROP: drop,
}


def write(path: Path, samples: list[float]) -> None:
    peak = max(abs(s) for s in samples) or 1.0
    frames = b"".join(struct.pack("<h", round(s / peak * HEADROOM * PEAK)) for s in samples)
    with wave.open(str(path), "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(RATE)
        out.writeframes(frames)


def main() -> None:
    config.SFX_DIR.mkdir(parents=True, exist_ok=True)
    for name, make in SOUNDS.items():
        path = config.sfx_path(name)
        write(path, make())
        print(f"{path.name}: {path.stat().st_size} bytes")


if __name__ == "__main__":
    main()
