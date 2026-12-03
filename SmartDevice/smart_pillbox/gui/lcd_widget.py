from PySide6.QtCore import QPointF, QRectF, Qt
from PySide6.QtGui import QColor, QFontInfo, QFontMetrics, QLinearGradient, QPainter, QPainterPath, QPen, QPixmap
from PySide6.QtWidgets import QFrame

from smart_pillbox import config
from smart_pillbox.gui import styles
from smart_pillbox.gui.icons import ICON_BELL, ICON_WIFI, ICON_WIFI_OFF, paint_battery, paint_icon

# Status texts the window passes to update_display (shared, so both sides use the same strings).
STATUS_IDLE = "IDLE"
STATUS_DOSE = "WAKTUNYA MINUM"
STATUS_EMPTY = "STOK HABIS (REFILL)"
STATUS_MAINTENANCE = "MAINTENANCE"
REFILL_BANNER = "[ REFILL MODE - LID UNLOCKED ]"

_MODE_IDLE, _MODE_DOSE, _MODE_EMPTY, _MODE_REFILL = "idle", "dose", "empty", "refill"

# Geometry of the module (logical pixels).
_HEIGHT = 105
_MIN_WIDTH, _MAX_WIDTH = 380, 460
_BEZEL = 5               # dark plastic frame around the glass
_RADIUS = 10
_PAD = 10                # inside the glass
_ROW_H = 16              # status row
_ICON = 14
_CLOCK_BLOCK_W = 168     # left block: big clock + seconds
_BADGE_H = 18
_LOW_BATTERY = 20        # percent: battery icon turns red below this
_SEGMENT_GHOST = "88:88"
_SEGMENT_FAMILY_PREFIX = "DSEG"


class LcdDisplay(QFrame):
    """The pillbox's OLED module: black glass, status icons, a 7-segment clock and the dose line.

    Everything is painted (no child labels); update_display only stores texts and repaints, and the
    glass texture is cached per size.
    """

    def __init__(self, parent=None):
        super().__init__(parent)
        self.setFixedHeight(_HEIGHT)
        self.setMinimumWidth(_MIN_WIDTH)
        self.setMaximumWidth(_MAX_WIDTH)
        self.setObjectName("LcdDisplay")
        self._mode = _MODE_IDLE
        self._time = "--:--:--"
        self._tz = ""
        self._battery = 100
        self._wifi = True
        self._mid = ""
        self._bot = f"STATUS: {STATUS_IDLE} | VER: {config.FIRMWARE_VERSION}"
        self._sound: str | None = None
        self._glass: QPixmap | None = None

        self._clock_font = styles.font(styles.FONT_SEGMENT, styles.FONT_SIZE_LCD_CLOCK, bold=True)
        self._segment = QFontInfo(self._clock_font).family().startswith(_SEGMENT_FAMILY_PREFIX)
        self._text_font = styles.font(styles.FONT_MONO, styles.FONT_SIZE_LCD_TEXT, bold=True)
        self._small_font = styles.font(styles.FONT_MONO, styles.FONT_SIZE_LCD_SMALL, bold=True)

    # -- public API (unchanged) -------------------------------------------------------------
    def update_display(
        self,
        time_str: str,
        next_dose: str,
        status: str,
        battery: int,
        wifi_on: bool,
        is_refill_mode: bool = False,
        tz_label: str = "",
    ):
        """Called every tick: stores the texts and repaints (no stylesheet work)."""
        self._time, self._tz, self._battery, self._wifi = time_str, tz_label, battery, wifi_on
        if is_refill_mode:
            self._mode, self._mid, self._bot = _MODE_REFILL, REFILL_BANNER, f"STATUS: {STATUS_MAINTENANCE}"
        elif status in (STATUS_DOSE, STATUS_EMPTY):
            self._mode = _MODE_EMPTY if status == STATUS_EMPTY else _MODE_DOSE
            self._mid, self._bot = next_dose, f"STATUS: {status}"
        else:
            self._mode, self._mid = _MODE_IDLE, next_dose
            self._bot = f"STATUS: {status} | VER: {config.FIRMWARE_VERSION}"
        self.update()

    def set_sound(self, text: str | None) -> None:
        """Shows the bell and `text` while the buzzer rings; None hides it."""
        if text != self._sound:
            self._sound = text
            self.update()

    # -- painting ---------------------------------------------------------------------------
    def resizeEvent(self, event) -> None:  # noqa: N802 (Qt override)
        self._glass = None
        super().resizeEvent(event)

    def _mode_colors(self) -> tuple[str, str]:
        """(main line, status line) colours of the current mode."""
        return {
            _MODE_REFILL: (styles.LCD_TEXT, styles.LCD_MUTED),
            _MODE_DOSE: (styles.LCD_CYAN, styles.LCD_CYAN),
            _MODE_EMPTY: (styles.LCD_ALERT, styles.LCD_ALERT),
            _MODE_IDLE: (styles.LCD_TEXT, styles.LCD_MUTED),
        }[self._mode]

    def _render_glass(self) -> QPixmap:
        """Bezel, glass gradient, pixel grid and glare: everything that never changes."""
        dpr = self.devicePixelRatioF()
        pixmap = QPixmap(round(self.width() * dpr), round(self.height() * dpr))
        pixmap.setDevicePixelRatio(dpr)
        pixmap.fill(Qt.GlobalColor.transparent)
        painter = QPainter(pixmap)
        painter.setRenderHint(QPainter.RenderHint.Antialiasing, True)
        outer = QRectF(self.rect()).adjusted(0.5, 0.5, -0.5, -0.5)
        painter.setPen(QPen(QColor(styles.BODY_EDGE), 1.0))
        painter.setBrush(QColor(styles.LCD_BEZEL))
        painter.drawRoundedRect(outer, _RADIUS, _RADIUS)

        glass = outer.adjusted(_BEZEL, _BEZEL, -_BEZEL, -_BEZEL)
        gradient = QLinearGradient(glass.topLeft(), glass.bottomLeft())
        gradient.setColorAt(0.0, QColor(styles.LCD_GLASS_TOP))
        gradient.setColorAt(1.0, QColor(styles.LCD_GLASS_BOTTOM))
        painter.setPen(Qt.PenStyle.NoPen)
        painter.setBrush(gradient)
        painter.drawRoundedRect(glass, _RADIUS - _BEZEL / 2, _RADIUS - _BEZEL / 2)

        painter.setClipRect(glass)
        grid = QColor(0, 0, 0, styles.LCD_PIXEL_GRID_ALPHA)
        painter.setPen(QPen(grid, 1.0))
        y = glass.top()
        while y < glass.bottom():  # scanlines every 2 px: the OLED's pixel rows
            painter.drawLine(QPointF(glass.left(), y), QPointF(glass.right(), y))
            y += 2
        glare = QPainterPath()
        glare.moveTo(glass.topLeft())
        glare.lineTo(glass.left() + glass.width() * 0.42, glass.top())
        glare.lineTo(glass.left() + glass.width() * 0.22, glass.bottom())
        glare.lineTo(glass.left(), glass.bottom())
        glare.closeSubpath()
        painter.setPen(Qt.PenStyle.NoPen)
        painter.setBrush(QColor(255, 255, 255, styles.LCD_GLARE_ALPHA))
        painter.drawPath(glare)
        painter.end()
        return pixmap

    def paintEvent(self, event) -> None:  # noqa: N802 (Qt override)
        if self._glass is None:
            self._glass = self._render_glass()
        painter = QPainter(self)
        painter.setRenderHint(QPainter.RenderHint.Antialiasing, True)
        painter.setRenderHint(QPainter.RenderHint.TextAntialiasing, True)
        painter.drawPixmap(0, 0, self._glass)

        inner = QRectF(self.rect()).adjusted(_BEZEL + _PAD, _BEZEL + _PAD / 2, -_BEZEL - _PAD, -_BEZEL - _PAD / 2)
        main_color, status_color = self._mode_colors()

        # Status row: status text left, Wi-Fi + battery right.
        row = QRectF(inner.left(), inner.top(), inner.width(), _ROW_H)
        battery_rect = QRectF(row.right() - 2 * _ICON, row.top() + 3, 2 * _ICON - 2, _ICON - 5)
        painter.setFont(self._small_font)
        painter.setPen(QColor(styles.LCD_MUTED))
        percent = f"{self._battery}%"
        percent_w = QFontMetrics(self._small_font).horizontalAdvance(percent)
        percent_rect = QRectF(battery_rect.left() - percent_w - 4, row.top(), percent_w, _ROW_H)
        painter.drawText(percent_rect, Qt.AlignmentFlag.AlignVCenter | Qt.AlignmentFlag.AlignRight, percent)
        paint_battery(painter, battery_rect, self._battery, styles.LCD_OK, styles.LCD_ALERT, _LOW_BATTERY)
        wifi_rect = QRectF(percent_rect.left() - _ICON - 8, row.top() + 1, _ICON, _ICON)
        paint_icon(painter, ICON_WIFI if self._wifi else ICON_WIFI_OFF, wifi_rect,
                   styles.LCD_OK if self._wifi else styles.LCD_ALERT)
        painter.setPen(QColor(status_color))
        status_rect = QRectF(row.left(), row.top(), wifi_rect.left() - row.left() - 8, _ROW_H)
        painter.drawText(status_rect, Qt.AlignmentFlag.AlignVCenter | Qt.AlignmentFlag.AlignLeft,
                         QFontMetrics(self._small_font).elidedText(self._bot, Qt.TextElideMode.ElideRight, round(status_rect.width())))

        # Clock block: HH:MM in 7-segment digits (colon blinks with the seconds), :SS and zone below.
        body_top = row.bottom() + 4
        clock_rect = QRectF(inner.left(), body_top, _CLOCK_BLOCK_W, inner.bottom() - body_top)
        hhmm, seconds = self._time[:5], self._time[6:8]
        if seconds.isdigit() and int(seconds) % 2:
            hhmm = hhmm.replace(":", " ")
        painter.setFont(self._clock_font)
        metrics = QFontMetrics(self._clock_font)
        baseline = clock_rect.top() + metrics.ascent() + 2
        if self._segment:
            ghost = QColor(styles.LCD_CYAN)
            ghost.setAlpha(styles.LCD_SEGMENT_GHOST_ALPHA)
            painter.setPen(ghost)
            painter.drawText(QPointF(clock_rect.left(), baseline), _SEGMENT_GHOST)
        painter.setPen(QColor(styles.LCD_CYAN if self._mode == _MODE_DOSE else styles.LCD_TEXT))
        painter.drawText(QPointF(clock_rect.left(), baseline), hhmm)
        painter.setFont(self._small_font)
        painter.setPen(QColor(styles.LCD_MUTED))
        painter.drawText(QPointF(clock_rect.left() + 2, clock_rect.bottom() - 2), f":{seconds}  {self._tz}".rstrip())

        # Dose line (wrapped), and the bell badge while ringing.
        text_rect = QRectF(clock_rect.right() + 8, body_top, inner.right() - clock_rect.right() - 8,
                           inner.bottom() - body_top - (_BADGE_H + 4 if self._sound else 0))
        painter.setFont(self._text_font)
        painter.setPen(QColor(main_color))
        painter.drawText(text_rect, Qt.AlignmentFlag.AlignVCenter | Qt.AlignmentFlag.AlignLeft | Qt.TextFlag.TextWordWrap, self._mid)
        if self._sound:
            self._paint_sound_badge(painter, QRectF(text_rect.left(), inner.bottom() - _BADGE_H, text_rect.width(), _BADGE_H))

    def _paint_sound_badge(self, painter: QPainter, area: QRectF) -> None:
        metrics = QFontMetrics(self._small_font)
        text = metrics.elidedText(self._sound or "", Qt.TextElideMode.ElideRight, round(area.width() - _ICON - 16))
        width = min(area.width(), metrics.horizontalAdvance(text) + _ICON + 16)
        badge = QRectF(area.right() - width, area.top(), width, area.height())
        painter.setPen(Qt.PenStyle.NoPen)
        painter.setBrush(QColor(styles.SOUND_BADGE_BG))
        painter.drawRoundedRect(badge, 4, 4)
        paint_icon(painter, ICON_BELL, QRectF(badge.left() + 4, badge.top() + 2, _ICON, _ICON), styles.SOUND_BADGE_TEXT)
        painter.setFont(self._small_font)
        painter.setPen(QColor(styles.SOUND_BADGE_TEXT))
        painter.drawText(badge.adjusted(_ICON + 8, 0, -4, 0), Qt.AlignmentFlag.AlignVCenter | Qt.AlignmentFlag.AlignLeft, text)
