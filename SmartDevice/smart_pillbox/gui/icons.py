"""Small vector icons drawn with QPainter, so they look the same on every OS (no emoji font)."""

from PySide6.QtCore import QPointF, QRectF, Qt
from PySide6.QtGui import QColor, QPainter, QPainterPath, QPen, QPixmap


def speaker_pixmap(size: int, color: str, device_pixel_ratio: float = 2.0) -> QPixmap:
    """A speaker with two sound waves, `size` logical pixels square."""
    pixmap = QPixmap(round(size * device_pixel_ratio), round(size * device_pixel_ratio))
    pixmap.setDevicePixelRatio(device_pixel_ratio)
    pixmap.fill(Qt.GlobalColor.transparent)

    s = size / 24.0  # drawn on a 24x24 grid
    painter = QPainter(pixmap)
    painter.setRenderHint(QPainter.RenderHint.Antialiasing, True)
    ink = QColor(color)

    # Speaker body: a small box with a cone opening to the right.
    body = QPainterPath()
    body.moveTo(3 * s, 9 * s)
    body.lineTo(7 * s, 9 * s)
    body.lineTo(12 * s, 4.5 * s)
    body.lineTo(12 * s, 19.5 * s)
    body.lineTo(7 * s, 15 * s)
    body.lineTo(3 * s, 15 * s)
    body.closeSubpath()
    painter.setPen(Qt.PenStyle.NoPen)
    painter.setBrush(ink)
    painter.drawPath(body)

    # Two sound waves (arcs centred on the cone's mouth).
    pen = QPen(ink, 1.9 * s, Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap)
    painter.setPen(pen)
    painter.setBrush(Qt.BrushStyle.NoBrush)
    centre = QPointF(12 * s, 12 * s)
    for radius in (4.0 * s, 7.5 * s):
        rect = QRectF(centre.x() - radius, centre.y() - radius, 2 * radius, 2 * radius)
        painter.drawArc(rect, -50 * 16, 100 * 16)  # Qt angles are 1/16 degree
    painter.end()
    return pixmap


# --- Line icons on a 24x24 grid, painted straight into a QPainter ------------------------
ICON_LOCK, ICON_UNLOCK, ICON_CHECK, ICON_CROSS, ICON_CLOCK = "lock", "unlock", "check", "cross", "clock"
ICON_SUNRISE, ICON_SUN, ICON_SUNSET, ICON_MOON = "sunrise", "sun", "sunset", "moon"
ICON_WIFI, ICON_WIFI_OFF, ICON_BELL, ICON_ALERT = "wifi", "wifi_off", "bell", "alert"

# Time-of-day icon of each meal time column (config.MEAL_TIMES order: pagi, siang, sore, malam).
MEAL_TIME_ICONS = (ICON_SUNRISE, ICON_SUN, ICON_SUNSET, ICON_MOON)

_STROKE = 2.0  # grid units


def _sun_rays(painter: QPainter, centre: QPointF, inner: float, outer: float, angles: range) -> None:
    import math

    for degrees in angles:
        rad = math.radians(degrees)
        painter.drawLine(
            QPointF(centre.x() + inner * math.cos(rad), centre.y() - inner * math.sin(rad)),
            QPointF(centre.x() + outer * math.cos(rad), centre.y() - outer * math.sin(rad)),
        )


def paint_icon(painter: QPainter, kind: str, rect: QRectF, color: str) -> None:
    """Draws icon `kind` (ICON_*) as a 2-unit line drawing scaled into `rect`."""
    painter.save()
    painter.setRenderHint(QPainter.RenderHint.Antialiasing, True)
    painter.translate(rect.topLeft())
    scale = min(rect.width(), rect.height()) / 24.0
    painter.scale(scale, scale)
    ink = QColor(color)
    pen = QPen(ink, _STROKE, Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap, Qt.PenJoinStyle.RoundJoin)
    painter.setPen(pen)
    painter.setBrush(Qt.BrushStyle.NoBrush)

    if kind in (ICON_LOCK, ICON_UNLOCK):
        painter.drawRoundedRect(QRectF(5, 11, 14, 10), 2, 2)
        shackle = QPainterPath()
        shackle.moveTo(8, 11)
        shackle.lineTo(8, 8)
        shackle.arcTo(QRectF(8, 3, 8, 8), 180, -180)
        shackle.lineTo(16, 11 if kind == ICON_LOCK else 7)
        painter.drawPath(shackle)
        painter.drawPoint(QPointF(12, 16))
    elif kind == ICON_CHECK:
        painter.drawPolyline([QPointF(5, 12.5), QPointF(10, 17.5), QPointF(19, 7)])
    elif kind == ICON_CROSS:
        painter.drawLine(QPointF(6, 6), QPointF(18, 18))
        painter.drawLine(QPointF(18, 6), QPointF(6, 18))
    elif kind == ICON_CLOCK:
        painter.drawEllipse(QPointF(12, 12), 9, 9)
        painter.drawPolyline([QPointF(12, 7), QPointF(12, 12), QPointF(15.5, 14)])
    elif kind == ICON_SUN:
        painter.drawEllipse(QPointF(12, 12), 4, 4)
        _sun_rays(painter, QPointF(12, 12), 7, 10, range(0, 360, 45))
    elif kind in (ICON_SUNRISE, ICON_SUNSET):
        painter.drawLine(QPointF(3, 18), QPointF(21, 18))
        painter.drawArc(QRectF(7, 11, 10, 10), 0, 180 * 16)
        _sun_rays(painter, QPointF(12, 16), 7.5, 10, range(30, 160, 50))
        tip = 3 if kind == ICON_SUNRISE else 7
        tail = 7 if kind == ICON_SUNRISE else 3
        painter.drawLine(QPointF(12, tail), QPointF(12, tip))
        painter.drawPolyline([QPointF(10, tip + (2 if kind == ICON_SUNRISE else -2)), QPointF(12, tip),
                              QPointF(14, tip + (2 if kind == ICON_SUNRISE else -2))])
    elif kind == ICON_MOON:
        moon = QPainterPath()
        moon.addEllipse(QPointF(12, 12), 8, 8)
        bite = QPainterPath()
        bite.addEllipse(QPointF(16, 8.5), 7, 7)
        painter.drawPath(moon.subtracted(bite))
    elif kind in (ICON_WIFI, ICON_WIFI_OFF):
        centre = QPointF(12, 19)
        for radius in (5.0, 10.0, 15.0):
            arc = QRectF(centre.x() - radius, centre.y() - radius, 2 * radius, 2 * radius)
            painter.drawArc(arc, 45 * 16, 90 * 16)
        painter.drawPoint(centre)
        if kind == ICON_WIFI_OFF:
            painter.drawLine(QPointF(4, 4), QPointF(20, 20))
    elif kind == ICON_BELL:
        bell = QPainterPath()
        bell.moveTo(5, 17)
        bell.lineTo(19, 17)
        bell.cubicTo(17, 15, 17.5, 12, 17.5, 10)
        bell.cubicTo(17.5, 6.5, 15, 4.5, 12, 4.5)
        bell.cubicTo(9, 4.5, 6.5, 6.5, 6.5, 10)
        bell.cubicTo(6.5, 12, 7, 15, 5, 17)
        painter.drawPath(bell)
        painter.drawLine(QPointF(10.5, 20), QPointF(13.5, 20))
    elif kind == ICON_ALERT:
        triangle = QPainterPath()
        triangle.moveTo(12, 3.5)
        triangle.lineTo(21, 19.5)
        triangle.lineTo(3, 19.5)
        triangle.closeSubpath()
        painter.drawPath(triangle)
        painter.drawLine(QPointF(12, 9.5), QPointF(12, 13.5))
        painter.drawPoint(QPointF(12, 16.5))
    painter.restore()


def paint_battery(painter: QPainter, rect: QRectF, level: int, color: str, low_color: str, low_below: int) -> None:
    """A battery outline filled to `level` percent; red-ish (`low_color`) below `low_below` percent."""
    painter.save()
    painter.setRenderHint(QPainter.RenderHint.Antialiasing, True)
    ink = QColor(low_color if level < low_below else color)
    cap_w = rect.width() * 0.08
    body = QRectF(rect.left(), rect.top(), rect.width() - cap_w - 1, rect.height())
    painter.setPen(QPen(ink, 1.2))
    painter.setBrush(Qt.BrushStyle.NoBrush)
    painter.drawRoundedRect(body, 2, 2)
    painter.setPen(Qt.PenStyle.NoPen)
    painter.setBrush(ink)
    painter.drawRoundedRect(QRectF(body.right() + 1, rect.center().y() - rect.height() * 0.2, cap_w, rect.height() * 0.4), 1, 1)
    inner = body.adjusted(2, 2, -2, -2)
    inner.setWidth(inner.width() * max(0, min(100, level)) / 100)
    painter.drawRoundedRect(inner, 1, 1)
    painter.restore()
