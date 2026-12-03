"""A light-pipe LED with a soft glow: the dose LED of each chamber and the power LED of the shell.

It only repaints itself (a few dozen pixels), so a breathing LED costs next to nothing; the
animations stop when the LED is off or steady.
"""
from __future__ import annotations

from PySide6.QtCore import QEasingCurve, QRectF, Qt, QTimer, QVariantAnimation
from PySide6.QtGui import QColor, QPainter, QPen
from PySide6.QtWidgets import QWidget

from smart_pillbox import config
from smart_pillbox.gui import styles

SHAPE_BAR, SHAPE_DOT = "bar", "dot"

_GLOW_LAYERS = 4        # concentric halo rings drawn around a lit LED
_GLOW_ALPHA = 46        # alpha of the innermost halo ring at full brightness
_BREATH_MIN = 0.18      # dimmest point of a breath (0..1)


class LedWidget(QWidget):
    """`glow` pixels of margin around the LED itself are left for the halo."""

    def __init__(self, shape: str = SHAPE_BAR, glow: int = 6, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.setAttribute(Qt.WidgetAttribute.WA_TransparentForMouseEvents, True)
        self._shape = shape
        self._glow = glow
        self._color: QColor | None = None   # None = off
        self._level = 1.0                   # brightness 0..1
        self._steady = 1.0                  # brightness when not breathing
        self._flash_color: QColor | None = None
        self._flashes_left = 0

        self._breath = QVariantAnimation(self)
        self._breath.setDuration(config.LED_BREATH_MS)
        self._breath.setStartValue(1.0)
        self._breath.setKeyValueAt(0.5, _BREATH_MIN)
        self._breath.setEndValue(1.0)
        self._breath.setEasingCurve(QEasingCurve.Type.InOutSine)
        self._breath.setLoopCount(-1)
        self._breath.valueChanged.connect(self._set_level)

        self._flash_timer = QTimer(self)
        self._flash_timer.setInterval(config.LED_FLASH_MS)
        self._flash_timer.timeout.connect(self._flash_step)

    # -- public API -------------------------------------------------------------------------
    def set_color(self, color: str | None, level: float = 1.0) -> None:
        """`level` (0..1) is the brightness of a steady LED; a breathing one sweeps its own range."""
        new = QColor(color) if color else None
        changed = new != self._color or level != self._steady
        self._color, self._steady = new, level
        if self._breath.state() != QVariantAnimation.State.Running:
            self._level = level
        if changed:
            self.update()

    def set_breathing(self, breathing: bool) -> None:
        running = self._breath.state() == QVariantAnimation.State.Running
        if breathing and not running:
            self._breath.start()
        elif not breathing and running:
            self._breath.stop()
            self._set_level(self._steady)

    def flash(self, color: str, count: int = config.LED_FLASH_COUNT) -> None:
        """Blinks `color` `count` times, then shows the normal colour again."""
        self._flash_color = QColor(color)
        self._flashes_left = count * 2  # on + off per blink
        self._flash_timer.start()
        self.update()

    # -- internals --------------------------------------------------------------------------
    def _set_level(self, value: float) -> None:
        self._level = float(value)
        self.update()

    def _flash_step(self) -> None:
        self._flashes_left -= 1
        if self._flashes_left <= 0:
            self._flash_timer.stop()
            self._flash_color = None
        self.update()

    def _shown(self) -> tuple[QColor | None, float]:
        if self._flash_color is not None:
            lit = self._flashes_left % 2 == 0
            return (self._flash_color if lit else None), 1.0
        return self._color, self._level

    def paintEvent(self, event) -> None:  # noqa: N802 (Qt override)
        color, level = self._shown()
        painter = QPainter(self)
        painter.setRenderHint(QPainter.RenderHint.Antialiasing, True)
        core = QRectF(self.rect()).adjusted(self._glow, self._glow, -self._glow, -self._glow)
        radius = core.height() / 2 if self._shape == SHAPE_BAR else core.width() / 2

        if color is None:
            painter.setPen(QPen(QColor(styles.BODY_EDGE), 0.8))
            painter.setBrush(QColor(styles.LED_PIPE if self._shape == SHAPE_BAR else styles.LED_OFF))
            painter.drawRoundedRect(core, radius, radius)
            return

        # Halo: rings growing outwards, fading with distance and with the breath.
        painter.setPen(Qt.PenStyle.NoPen)
        for ring in range(_GLOW_LAYERS, 0, -1):
            grow = self._glow * ring / _GLOW_LAYERS
            halo = QColor(color)
            halo.setAlpha(round(_GLOW_ALPHA * level * (1 - (ring - 1) / _GLOW_LAYERS)))
            painter.setBrush(halo)
            painter.drawRoundedRect(core.adjusted(-grow, -grow, grow, grow), radius + grow, radius + grow)

        # The pipe itself: dim base colour mixed towards full brightness, with a hot white centre line.
        body = QColor(color)
        body.setAlphaF(0.35 + 0.65 * level)
        painter.setBrush(body)
        painter.drawRoundedRect(core, radius, radius)
        hot = QColor(styles.WHITE)
        hot.setAlphaF(0.55 * level)
        painter.setBrush(hot)
        centre = core.adjusted(core.width() * 0.2, core.height() * 0.3, -core.width() * 0.2, -core.height() * 0.45)
        painter.drawRoundedRect(centre, centre.height() / 2, centre.height() / 2)
