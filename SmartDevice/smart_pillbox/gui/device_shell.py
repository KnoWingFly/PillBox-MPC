"""The plastic body of the pillbox (Zona 2): a container QFrame that paints the product around
its children (the OLED and the 8 chambers keep their own layout inside it).

The static body (shadow, shell, brand print, feet) is rendered once per size into a cached
pixmap; only the power LED and the speaker grille change at run time.
"""
from __future__ import annotations

from PySide6.QtCore import QEasingCurve, QPointF, QRectF, Qt, QVariantAnimation
from PySide6.QtGui import QColor, QLinearGradient, QPainter, QPen, QPixmap
from PySide6.QtWidgets import QFrame, QWidget

from smart_pillbox import config
from smart_pillbox.gui import styles
from smart_pillbox.gui.led_widget import SHAPE_DOT, LedWidget

BRAND_NAME = "PillCare"
MODEL_NAME = "SP-8 · Smart Pillbox"
POWER_LABEL = "PWR"

# Geometry of the shell (logical pixels).
CONTENT_MARGINS = (24, 18, 24, 34)   # left, top, right, bottom: room for print, grille, feet
_RADIUS = 26
_FOOT_SPACE = 10                     # below the shell: feet and contact shadow
_SHADOW_LAYERS = 6
_BRAND_POS = QPointF(28, 46)         # baseline of the brand print
_LED_SIZE = 10
_LED_GLOW = 5
_GRILLE_COLS, _GRILLE_ROWS = 7, 4
_GRILLE_PITCH = 9
_GRILLE_HOLE = 3.2
_GRILLE_MARGIN = (30, 28)            # from the right and top edge of the shell
_FOOT_W, _FOOT_H, _FOOT_INSET = 54, 10, 46


class DeviceShell(QFrame):
    def __init__(self, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.setObjectName("DeviceShell")
        self.setAttribute(Qt.WidgetAttribute.WA_StyledBackground, False)
        self._cache: QPixmap | None = None
        self._grille_level = 0.0

        self._power_led = LedWidget(SHAPE_DOT, glow=_LED_GLOW, parent=self)
        self._power_led.setFixedSize(_LED_SIZE + 2 * _LED_GLOW, _LED_SIZE + 2 * _LED_GLOW)
        self.set_online(True)

        self._grille_anim = QVariantAnimation(self)
        self._grille_anim.setDuration(config.GRILLE_PULSE_MS)
        self._grille_anim.setStartValue(0.0)
        self._grille_anim.setKeyValueAt(0.5, 1.0)
        self._grille_anim.setEndValue(0.0)
        self._grille_anim.setEasingCurve(QEasingCurve.Type.InOutSine)
        self._grille_anim.setLoopCount(-1)
        self._grille_anim.valueChanged.connect(self._set_grille_level)

    # -- public API -------------------------------------------------------------------------
    def set_online(self, online: bool) -> None:
        """Power LED: steady green online, breathing amber with Wi-Fi off."""
        self._power_led.set_color(styles.POWER_LED_ON if online else styles.POWER_LED_OFFLINE)
        self._power_led.set_breathing(not online)

    def set_ringing(self, ringing: bool) -> None:
        """The speaker grille pulses while the buzzer sounds."""
        running = self._grille_anim.state() == QVariantAnimation.State.Running
        if ringing and not running:
            self._grille_anim.start()
        elif not ringing and running:
            self._grille_anim.stop()
            self._set_grille_level(0.0)

    # -- geometry ---------------------------------------------------------------------------
    def _shell_rect(self) -> QRectF:
        return QRectF(self.rect()).adjusted(1, 1, -1, -_FOOT_SPACE)

    def _grille_rect(self) -> QRectF:
        shell = self._shell_rect()
        width = (_GRILLE_COLS - 1) * _GRILLE_PITCH + _GRILLE_HOLE
        height = (_GRILLE_ROWS - 1) * _GRILLE_PITCH + _GRILLE_HOLE
        return QRectF(shell.right() - _GRILLE_MARGIN[0] - width, shell.top() + _GRILLE_MARGIN[1], width, height)

    def resizeEvent(self, event) -> None:  # noqa: N802 (Qt override)
        self._cache = None
        self._power_led.move(round(_BRAND_POS.x()) - _LED_GLOW, round(_BRAND_POS.y()) + 26 - _LED_GLOW)
        super().resizeEvent(event)

    def _set_grille_level(self, value: float) -> None:
        self._grille_level = float(value)
        self.update(self._grille_rect().toAlignedRect().adjusted(-2, -2, 2, 2))

    # -- painting ---------------------------------------------------------------------------
    def paintEvent(self, event) -> None:  # noqa: N802 (Qt override)
        if self._cache is None or self._cache.size() != self.size() * self.devicePixelRatioF():
            self._cache = self._render_body()
        painter = QPainter(self)
        painter.drawPixmap(0, 0, self._cache)
        if self._grille_level > 0:
            self._paint_grille(painter, QColor(styles.GRILLE_HOLE_ACTIVE), self._grille_level)

    def _render_body(self) -> QPixmap:
        dpr = self.devicePixelRatioF()
        pixmap = QPixmap(round(self.width() * dpr), round(self.height() * dpr))
        pixmap.setDevicePixelRatio(dpr)
        pixmap.fill(Qt.GlobalColor.transparent)
        painter = QPainter(pixmap)
        painter.setRenderHint(QPainter.RenderHint.Antialiasing, True)
        shell = self._shell_rect()

        # Feet, then a soft contact shadow on the desk.
        painter.setPen(Qt.PenStyle.NoPen)
        painter.setBrush(QColor(styles.BODY_FOOT))
        for x in (shell.left() + _FOOT_INSET, shell.right() - _FOOT_INSET - _FOOT_W):
            painter.drawRoundedRect(QRectF(x, shell.bottom() - _FOOT_H / 2, _FOOT_W, _FOOT_H), 4, 4)
        for layer in range(_SHADOW_LAYERS, 0, -1):
            shade = QColor(0, 0, 0, round(styles.BODY_SHADOW_ALPHA / (_SHADOW_LAYERS * 1.6)))
            painter.setBrush(shade)
            painter.drawRoundedRect(shell.adjusted(-layer, layer * 0.6, layer, layer * 1.4), _RADIUS + layer, _RADIUS + layer)

        # Shell: vertical gradient, darker rim, bright top lip.
        body = QLinearGradient(shell.topLeft(), shell.bottomLeft())
        body.setColorAt(0.0, QColor(styles.BODY_TOP))
        body.setColorAt(1.0, QColor(styles.BODY_BOTTOM))
        painter.setPen(QPen(QColor(styles.BODY_EDGE), 1.2))
        painter.setBrush(body)
        painter.drawRoundedRect(shell, _RADIUS, _RADIUS)
        lip = QColor(styles.BODY_HIGHLIGHT)
        painter.setPen(QPen(lip, 2.0))
        painter.setBrush(Qt.BrushStyle.NoBrush)
        painter.drawRoundedRect(shell.adjusted(3, 3, -3, -3), _RADIUS - 3, _RADIUS - 3)

        # Brand print and the power LED's label.
        painter.setPen(QColor(styles.BODY_INK))
        painter.setFont(styles.font(styles.FONT_UI, styles.FONT_SIZE_BRAND, bold=True))
        painter.drawText(_BRAND_POS, BRAND_NAME)
        painter.setPen(QColor(styles.BODY_INK_MUTED))
        painter.setFont(styles.font(styles.FONT_UI, styles.FONT_SIZE_CAPTION))
        painter.drawText(_BRAND_POS + QPointF(0, 16), MODEL_NAME)
        painter.drawText(_BRAND_POS + QPointF(_LED_SIZE + 6, 35), POWER_LABEL)

        self._paint_grille(painter, QColor(styles.GRILLE_HOLE), 1.0)
        painter.end()
        return pixmap

    def _paint_grille(self, painter: QPainter, color: QColor, alpha: float) -> None:
        grille = self._grille_rect()
        color.setAlphaF(alpha)
        painter.save()
        painter.setRenderHint(QPainter.RenderHint.Antialiasing, True)
        painter.setPen(Qt.PenStyle.NoPen)
        painter.setBrush(color)
        for row in range(_GRILLE_ROWS):
            offset = _GRILLE_PITCH / 2 if row % 2 else 0  # staggered holes
            for col in range(_GRILLE_COLS - (1 if row % 2 else 0)):
                x = grille.left() + offset + col * _GRILLE_PITCH
                y = grille.top() + row * _GRILLE_PITCH
                painter.drawEllipse(QRectF(x, y, _GRILLE_HOLE, _GRILLE_HOLE))
        painter.restore()
