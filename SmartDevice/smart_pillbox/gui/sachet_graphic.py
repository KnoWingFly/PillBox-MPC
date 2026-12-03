"""Vector unit-dose sachets: the pouch itself, the stack inside a chamber and the drag ghost.

Drawn rather than photographed so the edges stay clean at every size and screen scale (a
cut-out photo frays at the edges). Proportions follow the AI reference photo of a pharmacy
sachet: matte white pouch, crimped (pinked) seals, a teal print band, a label and one round
tablet pressing through the foil.
"""
from __future__ import annotations

from PySide6.QtCore import QPointF, QRectF, Qt
from PySide6.QtGui import QColor, QLinearGradient, QPainter, QPainterPath, QPen, QPixmap, QRadialGradient

from smart_pillbox.gui import styles

DEFAULT_MEDICATION = "Amlodipine 5mg"
EMPTY_TEXT = "KOSONG\nperlu diisi"

ASPECT = 0.80                 # sachet width / height
_SEAL = 0.10                  # seal height, fraction of the sachet height
_TEETH = 14                   # pinked teeth across a seal edge
_NOTCH = 0.05                 # tear notch depth, fraction of the width
_BAND_Y, _BAND_H = 0.15, 0.045
_LABEL_Y, _LABEL_H, _LABEL_W = 0.24, 0.23, 0.80
_TABLET_Y, _TABLET_D = 0.70, 0.30
_STACK_SHIFT = 4.0            # px each sachet below the top one peeks out
_STACK_MAX_LAYERS = 4        # sachets drawn in a stack; more would only add noise
_NAME_MIN_PX = 6
_GLOW_LAYERS = 5
_DRAG_DPR = 2.0               # the drag ghost is rendered at 2x so it stays sharp


def fit_rect(size, rect: QRectF) -> QRectF:
    """`rect` shrunk to the aspect ratio of `size` (anything with width()/height()), centred."""
    scale = min(rect.width() / size.width(), rect.height() / size.height())
    width, height = size.width() * scale, size.height() * scale
    return QRectF(rect.center().x() - width / 2, rect.center().y() - height / 2, width, height)


def _pinked_edge(path: QPainterPath, x0: float, x1: float, y: float, depth: float, teeth: int) -> None:
    """Zigzag from x0 to x1 along y (teeth pointing away by `depth`, sign gives the side)."""
    step = (x1 - x0) / teeth
    for i in range(teeth):
        path.lineTo(QPointF(x0 + (i + 0.5) * step, y - depth))
        path.lineTo(QPointF(x0 + (i + 1) * step, y))


def _outline(r: QRectF) -> QPainterPath:
    """Pouch outline: pinked top and bottom, straight sides, a small tear notch on the left."""
    tooth = r.height() * 0.018
    path = QPainterPath(QPointF(r.left(), r.top() + tooth))
    _pinked_edge(path, r.left(), r.right(), r.top() + tooth, tooth, _TEETH)
    path.lineTo(QPointF(r.right(), r.bottom() - tooth))
    _pinked_edge(path, r.right(), r.left(), r.bottom() - tooth, -tooth, _TEETH)
    path.closeSubpath()
    notch = QPainterPath()
    seal_mid = r.top() + r.height() * _SEAL * 0.55
    depth = r.width() * _NOTCH
    notch.moveTo(QPointF(r.left() - 1, seal_mid - depth))
    notch.lineTo(QPointF(r.left() + depth, seal_mid))
    notch.lineTo(QPointF(r.left() - 1, seal_mid + depth))
    notch.closeSubpath()
    return path.subtracted(notch)


class SachetGraphic:
    """Static painters; every method leaves the painter state as it found it."""

    @staticmethod
    def sachet_rect(area: QRectF) -> QRectF:
        """The largest sachet that fits in `area`."""
        return fit_rect(QRectF(0, 0, ASPECT, 1.0), area)

    @staticmethod
    def draw_sachet(
        painter: QPainter,
        rect: QRectF,
        medication_name: str = DEFAULT_MEDICATION,
        is_elevated: bool = False,
        opacity: float = 1.0,
    ) -> None:
        """One sachet, fitted into `rect` (keeps its own aspect ratio)."""
        r = SachetGraphic.sachet_rect(rect)
        w, h = r.width(), r.height()
        outline = _outline(r)
        painter.save()
        painter.setRenderHint(QPainter.RenderHint.Antialiasing, True)
        painter.setRenderHint(QPainter.RenderHint.TextAntialiasing, True)
        painter.setOpacity(opacity)

        if is_elevated:  # soft drop shadow: the sachet is lifted off the surface
            painter.setPen(Qt.PenStyle.NoPen)
            for i in range(3, 0, -1):
                painter.setBrush(QColor(0, 0, 0, 22))
                painter.drawPath(outline.translated(0, 2 + i * 1.5))

        # Pouch: matte foil, brighter in the middle where it bulges.
        foil = QLinearGradient(r.topLeft(), r.topRight())
        foil.setColorAt(0.0, QColor(styles.SACHET_FOIL_EDGE))
        foil.setColorAt(0.18, QColor(styles.SACHET_FOIL_LIGHT))
        foil.setColorAt(0.55, QColor(styles.SACHET_FOIL_MID))
        foil.setColorAt(0.85, QColor(styles.SACHET_FOIL_LIGHT))
        foil.setColorAt(1.0, QColor(styles.SACHET_FOIL_EDGE))
        painter.setPen(QPen(QColor(styles.SACHET_OUTLINE), 1.0))
        painter.setBrush(foil)
        painter.drawPath(outline)

        painter.setClipPath(outline)
        seal_h = h * _SEAL
        for top in (r.top(), r.bottom() - seal_h):
            seal = QRectF(r.left(), top, w, seal_h)
            painter.setPen(Qt.PenStyle.NoPen)
            painter.setBrush(QColor(styles.SACHET_SEAL))
            painter.drawRect(seal)
            ridge = QColor(styles.SACHET_RIDGE)
            painter.setPen(QPen(ridge, max(0.6, w / 160)))
            x = seal.left() + w / 40
            while x < seal.right():  # heat-seal ridges
                painter.drawLine(QPointF(x, seal.top() + seal_h * 0.2), QPointF(x, seal.bottom() - seal_h * 0.2))
                x += w / 22
        # Shadow where the pouch swells below the top seal, and above the bottom seal.
        for y0, y1 in ((r.top() + seal_h, r.top() + seal_h + h * 0.05), (r.bottom() - seal_h, r.bottom() - seal_h - h * 0.04)):
            shade = QLinearGradient(QPointF(0, y0), QPointF(0, y1))
            shade.setColorAt(0.0, QColor(0, 0, 0, 26))
            shade.setColorAt(1.0, QColor(0, 0, 0, 0))
            painter.setPen(Qt.PenStyle.NoPen)
            painter.setBrush(shade)
            painter.drawRect(QRectF(r.left(), min(y0, y1), w, abs(y1 - y0)))

        # Teal print band.
        band = QRectF(r.left() + w * 0.08, r.top() + h * _BAND_Y, w * 0.84, h * _BAND_H)
        painter.setBrush(QColor(styles.SACHET_BAND))
        painter.drawRoundedRect(band, band.height() / 2, band.height() / 2)

        # Label: medication name and two lines of fine print.
        label = QRectF(r.center().x() - w * _LABEL_W / 2, r.top() + h * _LABEL_Y, w * _LABEL_W, h * _LABEL_H)
        painter.setPen(QPen(QColor(styles.SACHET_LABEL_EDGE), 0.8))
        painter.setBrush(QColor(styles.SACHET_LABEL))
        painter.drawRoundedRect(label, 3, 3)
        painter.setPen(QColor(styles.SACHET_INK))
        name_rect = QRectF(label.left() + 3, label.top() + label.height() * 0.08, label.width() - 6, label.height() * 0.5)
        name = medication_name or DEFAULT_MEDICATION
        size = max(_NAME_MIN_PX, round(h * 0.075))
        painter.setFont(styles.font(styles.FONT_UI, size, bold=True))
        while size > _NAME_MIN_PX and painter.fontMetrics().horizontalAdvance(name) > name_rect.width():
            size -= 1  # shrink to fit before eliding, so the dose stays readable
            painter.setFont(styles.font(styles.FONT_UI, size, bold=True))
        name = painter.fontMetrics().elidedText(name, Qt.TextElideMode.ElideRight, round(name_rect.width()))
        painter.drawText(name_rect, Qt.AlignmentFlag.AlignCenter, name)
        painter.setPen(QPen(QColor(styles.SACHET_FINE_PRINT), max(1.0, h * 0.012), Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap))
        for i, frac in enumerate((0.72, 0.5)):
            y = label.top() + label.height() * (0.66 + i * 0.16)
            painter.drawLine(QPointF(label.center().x() - label.width() * frac / 2, y), QPointF(label.center().x() + label.width() * frac / 2, y))

        # Tablet pressing through the foil.
        d = w * _TABLET_D
        centre = QPointF(r.center().x(), r.top() + h * _TABLET_Y)
        painter.setPen(Qt.PenStyle.NoPen)
        painter.setBrush(QColor(0, 0, 0, 34))
        painter.drawEllipse(QRectF(centre.x() - d / 2 + 1, centre.y() - d * 0.42 + d * 0.12, d, d * 0.84))
        tablet = QRadialGradient(QPointF(centre.x() - d * 0.15, centre.y() - d * 0.18), d * 0.65)
        tablet.setColorAt(0.0, QColor(styles.SACHET_FOIL_LIGHT))
        tablet.setColorAt(1.0, QColor(styles.SACHET_TABLET_SHADE))
        painter.setPen(QPen(QColor(styles.SACHET_OUTLINE), 0.8))
        painter.setBrush(tablet)
        painter.drawEllipse(QRectF(centre.x() - d / 2, centre.y() - d * 0.42, d, d * 0.84))
        painter.setPen(QPen(QColor(styles.SACHET_RIDGE), max(0.8, d * 0.04)))
        painter.drawLine(QPointF(centre.x() - d * 0.28, centre.y()), QPointF(centre.x() + d * 0.28, centre.y()))

        # Gloss: one soft diagonal band of light.
        gloss = QPainterPath()
        gloss.moveTo(QPointF(r.left() + w * 0.58, r.top()))
        gloss.lineTo(QPointF(r.left() + w * 0.78, r.top()))
        gloss.lineTo(QPointF(r.left() + w * 0.30, r.bottom()))
        gloss.lineTo(QPointF(r.left() + w * 0.10, r.bottom()))
        gloss.closeSubpath()
        painter.setPen(Qt.PenStyle.NoPen)
        painter.setBrush(QColor(255, 255, 255, styles.SACHET_GLOSS_ALPHA))
        painter.drawPath(gloss)
        painter.restore()

    @staticmethod
    def draw_sachet_back(painter: QPainter, rect: QRectF, depth: int) -> None:
        """A sachet further down the stack: only its pinked top and edges show, darker with depth."""
        r = SachetGraphic.sachet_rect(rect)
        painter.save()
        painter.setRenderHint(QPainter.RenderHint.Antialiasing, True)
        fill = QColor(styles.SACHET_FOIL_EDGE).darker(100 + depth * styles.SACHET_STACK_DARKEN)
        painter.setPen(QPen(QColor(styles.SACHET_OUTLINE).darker(100 + depth * styles.SACHET_STACK_DARKEN), 0.8))
        painter.setBrush(fill)
        painter.drawPath(_outline(r))
        painter.restore()

    @staticmethod
    def create_drag_pixmap(
        width: int = 110,
        height: int = 140,
        medication_name: str = DEFAULT_MEDICATION,
        opacity: float = 0.75,
    ) -> QPixmap:
        """A translucent sachet for the drag cursor, rendered at 2x so it stays sharp."""
        pixmap = QPixmap(round(width * _DRAG_DPR), round(height * _DRAG_DPR))
        pixmap.setDevicePixelRatio(_DRAG_DPR)
        pixmap.fill(Qt.GlobalColor.transparent)
        painter = QPainter(pixmap)
        SachetGraphic.draw_sachet(painter, QRectF(5, 5, width - 10, height - 10), medication_name, is_elevated=True, opacity=opacity)
        painter.end()
        return pixmap

    # -- inside a chamber -----------------------------------------------------------------
    @staticmethod
    def draw_recess(painter: QPainter, rect: QRectF) -> None:
        """The chamber's well: warm graphite with a shadow under the rim."""
        painter.save()
        painter.setRenderHint(QPainter.RenderHint.Antialiasing, True)
        well = QLinearGradient(rect.topLeft(), rect.bottomLeft())
        well.setColorAt(0.0, QColor(styles.WELL_TOP))
        well.setColorAt(1.0, QColor(styles.WELL_BOTTOM))
        painter.setPen(QPen(QColor(styles.WELL_EDGE), 1.0))
        painter.setBrush(well)
        painter.drawRoundedRect(rect, 8, 8)
        rim_shadow = QLinearGradient(rect.topLeft(), QPointF(rect.left(), rect.top() + 14))
        rim_shadow.setColorAt(0.0, QColor(0, 0, 0, 90))
        rim_shadow.setColorAt(1.0, QColor(0, 0, 0, 0))
        painter.setPen(Qt.PenStyle.NoPen)
        painter.setBrush(rim_shadow)
        painter.drawRoundedRect(rect.adjusted(1, 1, -1, 0), 7, 7)
        painter.restore()

    @staticmethod
    def draw_empty(painter: QPainter, rect: QRectF) -> None:
        painter.save()
        painter.setRenderHint(QPainter.RenderHint.Antialiasing, True)
        painter.setPen(QPen(QColor(styles.WELL_EMPTY_INK), 1.0, Qt.PenStyle.DashLine))
        painter.setBrush(Qt.BrushStyle.NoBrush)
        painter.drawRoundedRect(rect.adjusted(10, 12, -10, -10), 6, 6)
        painter.setFont(styles.font(styles.FONT_UI, styles.FONT_SIZE_CAPTION, bold=True))
        painter.drawText(rect, Qt.AlignmentFlag.AlignCenter, EMPTY_TEXT)
        painter.restore()

    @staticmethod
    def stack_rect(rect: QRectF, stock_count: int) -> QRectF:
        """Where the top sachet of a stack of `stock_count` sits in the well `rect`."""
        layers = max(0, min(_STACK_MAX_LAYERS, stock_count) - 1)
        area = rect.adjusted(9, 12 + layers * _STACK_SHIFT, -9, -6)
        r = SachetGraphic.sachet_rect(area)
        return QRectF(r.left(), area.bottom() - r.height(), r.width(), r.height())

    @staticmethod
    def draw_stack_below(painter: QPainter, rect: QRectF, stock_count: int) -> QRectF:
        """The sachets under the top one, peeking out above it; returns the top sachet's rect."""
        top = SachetGraphic.stack_rect(rect, stock_count)
        layers = max(0, min(_STACK_MAX_LAYERS, stock_count) - 1)
        for depth in range(layers, 0, -1):
            SachetGraphic.draw_sachet_back(painter, top.translated(0, -depth * _STACK_SHIFT), depth)
        return top

    @staticmethod
    def draw_glow(painter: QPainter, rect: QRectF, color: str, spread: float = 8.0) -> None:
        """A soft halo in `color` around `rect` (the popped-up sachet under its dose LED)."""
        painter.save()
        painter.setRenderHint(QPainter.RenderHint.Antialiasing, True)
        painter.setPen(Qt.PenStyle.NoPen)
        for ring in range(_GLOW_LAYERS, 0, -1):
            grow = spread * ring / _GLOW_LAYERS
            halo = QColor(color)
            halo.setAlpha(round(styles.SACHET_GLOW_ALPHA * (1 - (ring - 1) / _GLOW_LAYERS)))
            painter.setBrush(halo)
            painter.drawRoundedRect(rect.adjusted(-grow, -grow, grow, grow), 6 + grow, 6 + grow)
        painter.restore()
