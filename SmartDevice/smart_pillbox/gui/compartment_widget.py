from __future__ import annotations

import json
import logging

from PySide6.QtCore import Qt, Signal, QPropertyAnimation, QEasingCurve, QRectF, QPoint, QPointF, QVariantAnimation
from PySide6.QtGui import QColor, QPainter, QPen, QDrag, QLinearGradient, QPainterPath
from PySide6.QtWidgets import QWidget, QLabel

from smart_pillbox import config
from smart_pillbox.gui import styles
from smart_pillbox.gui.icons import (
    ICON_ALERT, ICON_BELL, ICON_CHECK, ICON_CROSS, ICON_LOCK, ICON_UNLOCK, MEAL_TIME_ICONS, paint_icon, speaker_pixmap,
)
from smart_pillbox.gui.lcd_widget import STATUS_DOSE
from smart_pillbox.gui.led_widget import SHAPE_BAR, LedWidget
from smart_pillbox.gui.sachet_graphic import DEFAULT_MEDICATION, SachetGraphic
from smart_pillbox.models import ChamberState, Compartment
from smart_pillbox.core.audio import play_chime, play_effect
from smart_pillbox.core.scheduler import PillboxScheduler

logger = logging.getLogger(__name__)

# Chip texts under each chamber.
CHIP_TEXT_OPEN = "TUTUP TERBUKA"
CHIP_TEXT_EMPTY = "STOK HABIS"
CHIP_TEXT_TAKEN = "DIMINUM"
CHIP_TEXT_MISSED = "TERLEWAT"
CHIP_TEXT_INACTIVE = "TIDAK AKTIF"
STOCK_TEXT = "×{}"               # stock badge on the rim: "×5"
ROW_CODES = ("A", "B")              # printed row letters: A = before meal, B = after meal
RELATION_TEXT = {config.BEFORE_MEAL: "sebelum makan", config.AFTER_MEAL: "sesudah makan"}

# Geometry of one chamber (logical pixels); the 2x4 grid in the window relies on this size.
SLOT_W, SLOT_H = 155, 235
_RADIUS = 14
_LED_RECT = QRectF(16, 9, 123, 5)       # the light pipe along the top edge
_LED_GLOW = 5
_CODE_POS = QPointF(14, 41)              # baseline of "A1"
_TIME_ICON = QRectF(50, 20, 14, 14)
_SUBTITLE_POS = QPointF(68, 31)        # meal time, right of the icon
_RELATION_POS = QPointF(50, 45)        # "sebelum makan" below it
_BADGE_RECT = (123, 22, 24, 24)          # speaker badge (x, y, w, h)
_CANVAS_RECT = (12, 50, 131, 154)
_CHIP_RECT = QRectF(14, 210, 127, 18)
_CHIP_ICON = 12
_BORDER_ACTIVE = 2.4
_LID_HINGE_H = 5
_LID_MIN_H = 6                           # a fully opened lid seen edge-on
_SHAKE_STEPS = ((0.0, 0), (0.15, -7), (0.35, 7), (0.55, -5), (0.75, 5), (0.9, -2), (1.0, 0))


def slot_code(slot_number: int) -> str:
    """Printed code of a slot: A1-A4 (before meal, slots 1-4), B1-B4 (after meal, slots 5-8)."""
    per_row = len(config.MEAL_TIMES)
    row, col = divmod(slot_number - 1, per_row)
    return f"{ROW_CODES[row]}{col + 1}"


def locked_message(compartment: Compartment) -> str:
    """Status bar text when a locked chamber is clicked (also used by the main window)."""
    return (
        f"🔒 AKSES DITOLAK: Slot {compartment.slot_number} terkunci oleh solenoid! "
        f"(Jadwal: {compartment.schedule_time})"
    )


def _rgba(values: tuple[int, int, int, int]) -> QColor:
    return QColor(*values)


class ChamberCanvas(QWidget):
    """The recessed well of a chamber: the sachet stack, which rises when the chamber pops up,
    under a smoked polycarbonate lid hinged at the top."""

    def __init__(self, compartment: Compartment, parent: QWidget | None = None):
        super().__init__(parent)
        self.compartment = compartment
        self.is_highlighted = False
        self.lift = 0.0          # px the top sachet is raised (animated)
        self.lid_open = 0.0      # 0 = closed, 1 = fully open (animated)
        self.halo: str | None = None

    def paintEvent(self, event):
        painter = QPainter(self)
        painter.setRenderHint(QPainter.RenderHint.Antialiasing, True)
        rect = QRectF(2, 2, self.width() - 4, self.height() - 4)

        SachetGraphic.draw_recess(painter, rect)
        stock = self.compartment.stock_count
        name = self.compartment.medication_name or DEFAULT_MEDICATION
        if stock <= 0:
            SachetGraphic.draw_empty(painter, rect)
            self._paint_lid(painter, rect)
        elif self.lift <= 0:
            top = SachetGraphic.draw_stack_below(painter, rect, stock)
            SachetGraphic.draw_sachet(painter, top, name)
            self._paint_lid(painter, rect)
        else:
            # Popped up: the top sachet pushes out past the closed lid, lit by the dose LED.
            top = SachetGraphic.draw_stack_below(painter, rect, stock)
            self._paint_lid(painter, rect)
            raised = top.translated(0, -self.lift)
            if self.halo:
                SachetGraphic.draw_glow(painter, raised, self.halo)
            SachetGraphic.draw_sachet(painter, raised, name, is_elevated=True)

        # Highlight outline if hovered during valid drag & drop
        if self.is_highlighted:
            painter.setPen(QPen(QColor(styles.ACTIVE_CYAN), 2.0, Qt.PenStyle.DashLine))
            painter.setBrush(Qt.BrushStyle.NoBrush)
            painter.drawRoundedRect(rect.adjusted(1, 1, -1, -1), 8, 8)
        painter.end()

    def _paint_lid(self, painter: QPainter, rect: QRectF) -> None:
        """The lid swings up around its hinge: seen from the front its height shrinks."""
        painter.save()
        closed_h = rect.height() - _LID_HINGE_H
        height = max(_LID_MIN_H, closed_h * (1.0 - self.lid_open))
        lid = QRectF(rect.left() + 1, rect.top() + _LID_HINGE_H, rect.width() - 2, height)
        tint = _rgba(styles.LID_TINT)
        tint.setAlphaF(tint.alphaF() * (1.0 + self.lid_open))  # an open lid catches more light
        painter.setPen(QPen(_rgba(styles.LID_EDGE), 1.0))
        painter.setBrush(tint)
        painter.drawRoundedRect(lid, 7, 7)
        # Gloss: a diagonal band of reflected light across the closed lid.
        if height > _LID_MIN_H * 3:
            gloss = QPainterPath()
            gloss.moveTo(lid.left() + lid.width() * 0.55, lid.top())
            gloss.lineTo(lid.left() + lid.width() * 0.85, lid.top())
            gloss.lineTo(lid.left() + lid.width() * 0.25, lid.bottom())
            gloss.lineTo(lid.left() - lid.width() * 0.05, lid.bottom())
            gloss.closeSubpath()
            painter.setClipRect(lid)
            painter.setPen(Qt.PenStyle.NoPen)
            painter.setBrush(_rgba(styles.LID_GLOSS))
            painter.drawPath(gloss)
            painter.setClipping(False)
        # Hinge bar.
        painter.setPen(Qt.PenStyle.NoPen)
        painter.setBrush(QColor(styles.LID_HINGE))
        painter.drawRoundedRect(QRectF(rect.left() + 10, rect.top(), rect.width() - 20, _LID_HINGE_H), 2, 2)
        painter.restore()


class SlotHousing(QWidget):
    """The chamber's rim on the shell: printed code and meal time, active border and status chip.
    It is what shakes when a locked chamber is pressed."""

    def __init__(self, compartment: Compartment, parent: QWidget | None = None):
        super().__init__(parent)
        self.setGeometry(0, 0, SLOT_W, SLOT_H)
        self.code = slot_code(compartment.slot_number)
        meal_index = config.MEAL_TIMES.index(compartment.meal_time) if compartment.meal_time in config.MEAL_TIMES else 0
        self.time_icon = MEAL_TIME_ICONS[meal_index]
        self.meal_time = compartment.meal_time.capitalize()
        self.relation = RELATION_TEXT.get(compartment.meal_relation, "")
        self.border: str | None = None   # active / rejected border colour, None = plain rim
        self.chip: tuple[tuple[str, str], str, str] = (styles.CHIP_DUE, ICON_LOCK, "")
        self.stock: int | None = compartment.stock_count  # None hides the badge (speaker shown)

    def paintEvent(self, event):
        painter = QPainter(self)
        painter.setRenderHint(QPainter.RenderHint.Antialiasing, True)
        painter.setRenderHint(QPainter.RenderHint.TextAntialiasing, True)
        rim = QRectF(self.rect()).adjusted(1.5, 1.5, -1.5, -1.5)
        gradient = QLinearGradient(rim.topLeft(), rim.bottomLeft())
        gradient.setColorAt(0.0, QColor(styles.SLOT_RIM_TOP))
        gradient.setColorAt(1.0, QColor(styles.SLOT_RIM_BOTTOM))
        if self.border:
            painter.setPen(QPen(QColor(self.border), _BORDER_ACTIVE))
        else:
            painter.setPen(QPen(QColor(styles.SLOT_RIM_BORDER), 1.0))
        painter.setBrush(gradient)
        painter.drawRoundedRect(rim, _RADIUS, _RADIUS)

        # Printed code, time-of-day icon and meal text.
        painter.setPen(QColor(styles.BODY_INK))
        painter.setFont(styles.font(styles.FONT_UI, styles.FONT_SIZE_SLOT_CODE, bold=True))
        painter.drawText(_CODE_POS, self.code)
        paint_icon(painter, self.time_icon, _TIME_ICON, styles.BODY_INK_MUTED)
        painter.setPen(QColor(styles.BODY_INK))
        painter.setFont(styles.font(styles.FONT_UI, styles.FONT_SIZE_SMALL, bold=True))
        painter.drawText(_SUBTITLE_POS, self.meal_time)
        painter.setPen(QColor(styles.BODY_INK_MUTED))
        painter.setFont(styles.font(styles.FONT_UI, styles.FONT_SIZE_CAPTION))
        painter.drawText(_RELATION_POS, self.relation)

        # Stock badge where the speaker badge goes while ringing.
        if self.stock:
            painter.setFont(styles.font(styles.FONT_UI, styles.FONT_SIZE_CAPTION, bold=True))
            text = STOCK_TEXT.format(self.stock)
            width = max(_BADGE_RECT[3], painter.fontMetrics().horizontalAdvance(text) + 10)
            x, y, w, h = _BADGE_RECT
            badge = QRectF(x + w - width, y + 3, width, h - 6)
            background, ink = styles.STOCK_BADGE
            painter.setPen(Qt.PenStyle.NoPen)
            painter.setBrush(QColor(background))
            painter.drawRoundedRect(badge, badge.height() / 2, badge.height() / 2)
            painter.setPen(QColor(ink))
            painter.drawText(badge, Qt.AlignmentFlag.AlignCenter, text)

        # Status chip: icon + text centred in a pill.
        (background, ink), icon, text = self.chip
        chip_font = styles.font(styles.FONT_UI, styles.FONT_SIZE_CAPTION, bold=True)
        painter.setFont(chip_font)
        text_w = painter.fontMetrics().horizontalAdvance(text)
        width = min(_CHIP_RECT.width(), text_w + _CHIP_ICON + 18)
        chip = QRectF(_CHIP_RECT.center().x() - width / 2, _CHIP_RECT.top(), width, _CHIP_RECT.height())
        painter.setPen(Qt.PenStyle.NoPen)
        painter.setBrush(QColor(background))
        painter.drawRoundedRect(chip, chip.height() / 2, chip.height() / 2)
        icon_rect = QRectF(chip.left() + 7, chip.center().y() - _CHIP_ICON / 2, _CHIP_ICON, _CHIP_ICON)
        paint_icon(painter, icon, icon_rect, ink)
        painter.setPen(QColor(ink))
        painter.drawText(chip.adjusted(_CHIP_ICON + 10, 0, -6, 0), Qt.AlignmentFlag.AlignVCenter | Qt.AlignmentFlag.AlignLeft, text)
        painter.end()


class CompartmentWidget(QWidget):
    """One of the 8 physical compartments in the 2x4 chassis (Zona 2).
    Supports Direct Physical Manipulation (Drag-and-Drop):
    - Refill Drop Target: Receives sachet from Caregiver Tray during REFILL MODE.
    - Intake Drag Source: Lansia drags protruding popped-up sachet to Lansia Tray when ACTIVE.
    - Unload Drag Source: Caregiver can drag sachet back to Caregiver Tray during REFILL MODE.
    """

    interacted = Signal(int, bool)  # emits (compartment_id, is_forced)
    refilled = Signal(int)          # emits slot_number

    def __init__(self, compartment: Compartment, scheduler: PillboxScheduler | None = None, parent: QWidget | None = None):
        super().__init__(parent)
        self.compartment = compartment
        self.compartment_id = compartment.id
        self.scheduler = scheduler
        self.setAcceptDrops(True)
        self.setToolTip(compartment.label)

        self.setFixedSize(SLOT_W, SLOT_H)
        self._drag_start_pos: QPoint | None = None
        self._shown_state: tuple[ChamberState, bool] | None = None  # (state, door_open) last drawn

        # 1. Rim printed on the shell (the part that shakes)
        self._housing = SlotHousing(compartment, self)

        # Dose LED: a light pipe along the top edge
        self._led = LedWidget(SHAPE_BAR, glow=_LED_GLOW, parent=self._housing)
        self._led.setGeometry(_LED_RECT.adjusted(-_LED_GLOW, -_LED_GLOW, _LED_GLOW, _LED_GLOW).toRect())

        # Speaker badge, top right: this chamber is ringing (set_ringing)
        self._sound_badge = QLabel(self._housing)
        self._sound_badge.setPixmap(speaker_pixmap(16, styles.SOUND_BADGE_TEXT))
        self._sound_badge.setGeometry(*_BADGE_RECT)
        self._sound_badge.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self._sound_badge.setStyleSheet(f"background: {styles.SOUND_BADGE_BG}; border: none; border-radius: {_BADGE_RECT[3] // 2}px;")
        self._sound_badge.hide()

        # 2. Chamber Canvas (holds the layered sachet graphics and the lid)
        self._canvas = ChamberCanvas(self.compartment, self._housing)
        self._canvas.setGeometry(*_CANVAS_RECT)
        self._lift_anim = self._make_anim(config.POPUP_ANIM_MS, QEasingCurve.Type.OutBack, "lift")
        self._lid_anim = self._make_anim(config.LID_ANIM_MS, QEasingCurve.Type.OutCubic, "lid_open")

        self.refresh(compartment)

    def _make_anim(self, duration: int, curve: QEasingCurve.Type, attribute: str) -> QVariantAnimation:
        anim = QVariantAnimation(self)
        anim.setDuration(duration)
        anim.setEasingCurve(curve)

        def apply(value, attribute=attribute):
            setattr(self._canvas, attribute, float(value))
            self._canvas.update()

        anim.valueChanged.connect(apply)
        return anim

    def _animate(self, anim: QVariantAnimation, attribute: str, target: float, instant: bool) -> None:
        current = getattr(self._canvas, attribute)
        if instant:
            anim.stop()
            setattr(self._canvas, attribute, target)
            return
        if abs(current - target) < 1e-3 and anim.state() != QVariantAnimation.State.Running:
            return
        if anim.state() == QVariantAnimation.State.Running and anim.endValue() == target:
            return
        anim.stop()
        anim.setStartValue(current)
        anim.setEndValue(target)
        anim.start()

    def refresh(self, compartment: Compartment | None = None, test_mode: bool = False) -> None:
        """Re-render from the authoritative Compartment state."""
        if compartment is not None:
            self.compartment = compartment
            self._canvas.compartment = compartment
        c = self.compartment
        led, breathing, border, chip = self._visuals_for(c, self._refill_mode())

        state = (c.state, c.door_open)
        first = self._shown_state is None
        if not first and state != self._shown_state:
            previous_state, was_open = self._shown_state
            if c.door_open != was_open:
                play_effect(config.SFX_LID_OPEN if c.door_open else config.SFX_LID_CLOSE)
            if c.state == ChamberState.ACTIVE and previous_state != ChamberState.ACTIVE and c.stock_count > 0:
                play_effect(config.SFX_POPUP)
            elif c.state == ChamberState.TAKEN and previous_state != ChamberState.TAKEN:
                self._led.flash(styles.TAKEN_COLOR)
            elif c.state == ChamberState.MISSED and previous_state != ChamberState.MISSED:
                self._led.flash(styles.MISSED_COLOR)
        self._shown_state = state

        self._led.set_color(led, 1.0 if breathing or border else styles.LED_STEADY_LEVEL)
        self._led.set_breathing(breathing)
        self._housing.border = border
        self._housing.chip = chip
        self._housing.stock = None if self._sound_badge.isVisible() else c.stock_count
        self._canvas.halo = led if c.state == ChamberState.ACTIVE else None

        popped = c.state == ChamberState.ACTIVE and c.stock_count > 0
        lift = float(config.POPUP_LIFT_PX) if popped else 0.0
        lid = 1.0 if c.door_open else 0.0
        self._animate(self._lift_anim, "lift", lift, first)
        self._animate(self._lid_anim, "lid_open", lid, first)

        self._housing.update()
        self._canvas.update()

    def _refill_mode(self) -> bool:
        return bool(self.scheduler is not None and self.scheduler.is_refill_mode)

    def set_ringing(self, ringing: bool) -> None:
        if ringing != self._sound_badge.isVisible():
            self._sound_badge.setVisible(ringing)
            if ringing:
                self._sound_badge.raise_()
            self._housing.stock = None if ringing else self.compartment.stock_count
            self._housing.update()

    def trigger_shake(self) -> None:
        """Physical tactile vibration effect when an action is rejected on a locked slot."""
        if hasattr(self, "_shake_anim") and self._shake_anim.state() == QPropertyAnimation.State.Running:
            return

        self._shake_anim = QPropertyAnimation(self._housing, b"pos", self)
        self._shake_anim.setDuration(config.SHAKE_ANIM_MS)
        for step, dx in _SHAKE_STEPS:
            self._shake_anim.setKeyValueAt(step, QPoint(dx, 0))

        # Red rim and LED flash: the solenoid holds the lid shut.
        self._housing.border = styles.MISSED_COLOR
        self._housing.update()
        self._led.flash(styles.MISSED_COLOR)
        play_effect(config.SFX_LOCKED)
        self._shake_anim.finished.connect(self.refresh)
        self._shake_anim.start()

    # -- Mouse events for Dragging sachet OUT of slot & Forced Open ------------
    def mousePressEvent(self, event):
        if event.button() == Qt.MouseButton.LeftButton:
            # If door is already open, clicking on it closes the lid
            if self.compartment.door_open:
                self.interacted.emit(self.compartment_id, False)
                event.accept()
                return

            # If slot is locked (not refill mode and not active):
            # Normal clicking is REJECTED with physical vibration/shake!
            if not self.scheduler.is_refill_mode and self.compartment.state != ChamberState.ACTIVE:
                self.trigger_shake()
                if hasattr(self.window(), "statusBar") and self.window().statusBar():
                    self.window().statusBar().showMessage(locked_message(self.compartment), 3500)
                event.accept()
                return

            # Check if drag is allowed:
            # 1. Intake: When ACTIVE and sachet is popped up
            # 2. Refill Unload: When REFILL_MODE is active and slot has stock
            if (self.compartment.state == ChamberState.ACTIVE and self.compartment.stock_count > 0) or \
               (self.scheduler.is_refill_mode and self.compartment.stock_count > 0):
                self._drag_start_pos = event.pos()
        super().mousePressEvent(event)

    def mouseDoubleClickEvent(self, event):
        if event.button() == Qt.MouseButton.LeftButton:
            # If door is already open, double-clicking also closes the lid
            if self.compartment.door_open:
                self.interacted.emit(self.compartment_id, False)
                event.accept()
                return

            # If in refill mode: double-click opens lid for inspection
            if self.scheduler.is_refill_mode:
                self.interacted.emit(self.compartment_id, False)
                event.accept()
                return

            # If active: opening lid
            if self.compartment.state == ChamberState.ACTIVE:
                self.interacted.emit(self.compartment_id, False)
                event.accept()
                return

            # If locked (IDLE / TAKEN / MISSED):
            # Check if developer/tester used Alt+Double-Click for simulated forced pry
            if event.modifiers() & Qt.KeyboardModifier.AltModifier:
                self.interacted.emit(self.compartment_id, True)  # is_forced = True
                event.accept()
                return

            # Normal double-click on locked slot: FIRMLY REJECTED with vibration!
            self.trigger_shake()
            if hasattr(self.window(), "statusBar") and self.window().statusBar():
                self.window().statusBar().showMessage(
                    f"🔒 AKSES DITOLAK: Pintu Slot {self.compartment.slot_number} terkunci rapat oleh solenoid! (Gunakan Alt + Double-Click untuk simulasi cungkil paksa).",
                    4000,
                )
            event.accept()
            return
        super().mouseDoubleClickEvent(event)

    def mouseReleaseEvent(self, event):
        self._drag_start_pos = None
        super().mouseReleaseEvent(event)

    def mouseMoveEvent(self, event):
        if not (event.buttons() & Qt.MouseButton.LeftButton) or not self._drag_start_pos:
            return
        if (event.pos() - self._drag_start_pos).manhattanLength() < 5:
            return

        # Prepare QDrag
        drag = QDrag(self)
        from PySide6.QtCore import QMimeData

        mime_data = QMimeData()
        payload = {
            "source_type": "compartment",
            "slot_number": self.compartment.slot_number,
            "medication_name": self.compartment.medication_name or "Amlodipine 5mg",
        }
        mime_data.setData("application/x-pillcare-sachet", json.dumps(payload).encode("utf-8"))
        drag.setMimeData(mime_data)

        # Ghost Pixmap (75% opacity)
        ghost = SachetGraphic.create_drag_pixmap(
            width=110,
            height=140,
            medication_name=self.compartment.medication_name or "Amlodipine 5mg",
            opacity=0.75,
        )
        drag.setPixmap(ghost)
        drag.setHotSpot(QPoint(ghost.width() // 2, ghost.height() // 2))

        # Execute drag
        result = drag.exec(Qt.DropAction.MoveAction)
        self._drag_start_pos = None
        self.refresh()

    # -- Drop events for Refilling sachet INTO slot ----------------------------
    def dragEnterEvent(self, event):
        if event.mimeData().hasFormat("application/x-pillcare-sachet"):
            try:
                data = json.loads(bytes(event.mimeData().data("application/x-pillcare-sachet")).decode("utf-8"))
                # Strictly validate Refill Mode and Capacity <= MAX_STOCK_CAPACITY
                if data.get("source_type") == "caregiver_tray":
                    if not self.scheduler.is_refill_mode:
                        self.trigger_shake()
                        if hasattr(self.window(), "statusBar") and self.window().statusBar():
                            self.window().statusBar().showMessage(
                                f"🚫 PENGISIAN DITOLAK: Slot {self.compartment.slot_number} terkunci! Aktifkan Refill Mode di Meja Caregiver terlebih dahulu.",
                                3500,
                            )
                        event.ignore()
                        return

                    if self.compartment.stock_count >= config.MAX_STOCK_CAPACITY:
                        self.trigger_shake()
                        if hasattr(self.window(), "statusBar") and self.window().statusBar():
                            self.window().statusBar().showMessage(
                                f"⚠️ Slot {self.compartment.slot_number} sudah penuh (Maksimal {config.MAX_STOCK_CAPACITY} sachet).",
                                3000,
                            )
                        event.ignore()
                        return

                    event.acceptProposedAction()
                    self._canvas.is_highlighted = True
                    self._canvas.update()
                    return
            except (ValueError, UnicodeDecodeError):
                logger.exception("Ignoring an unreadable sachet drag payload.")
        # Reject drop -> triggers snap-back
        event.ignore()

    def dragLeaveEvent(self, event):
        self._canvas.is_highlighted = False
        self._canvas.update()

    def dropEvent(self, event):
        self._canvas.is_highlighted = False
        self._canvas.update()

        try:
            data = json.loads(bytes(event.mimeData().data("application/x-pillcare-sachet")).decode("utf-8"))
            if data.get("source_type") == "caregiver_tray":
                if not self.scheduler.is_refill_mode:
                    self.trigger_shake()
                    event.ignore()
                    return

                if self.compartment.stock_count < config.MAX_STOCK_CAPACITY:
                    # Refill slot by +1
                    new_stock = self.scheduler.refill_slot(self.compartment.slot_number, 1)
                    self.compartment.stock_count = new_stock
                    self.refilled.emit(self.compartment.slot_number)
                    play_effect(config.SFX_DROP)
                    self.refresh()
                    event.acceptProposedAction()
                    return
                else:
                    self.trigger_shake()
                    event.ignore()
                    return
        except Exception:  # noqa: BLE001 - a drop must never crash the window; logged
            logger.exception("Sachet drop on slot %s failed.", self.compartment.slot_number)
        event.ignore()

    @staticmethod
    def _visuals_for(compartment: Compartment, refill_mode: bool = False):
        """(led colour or None, breathing, border colour or None, chip) of a chamber's state.
        A chip is ((background, ink), icon, text)."""
        if compartment.door_open:
            return styles.ACTIVE_CYAN, False, styles.ACTIVE_CYAN, (styles.CHIP_OPEN, ICON_UNLOCK, CHIP_TEXT_OPEN)

        if compartment.state == ChamberState.ACTIVE:
            if compartment.stock_count == 0:
                return styles.MISSED_COLOR, True, styles.MISSED_COLOR, (styles.CHIP_EMPTY, ICON_ALERT, CHIP_TEXT_EMPTY)
            # The breathing LED tells before-meal (yellow) from after-meal (blue) doses.
            led = styles.LED_BEFORE_MEAL if compartment.meal_relation == config.BEFORE_MEAL else styles.LED_AFTER_MEAL
            return led, True, led, (styles.CHIP_ALERT, ICON_BELL, STATUS_DOSE)

        if compartment.state == ChamberState.TAKEN:
            return styles.TAKEN_COLOR, False, None, (styles.CHIP_TAKEN, ICON_CHECK, CHIP_TEXT_TAKEN)

        if compartment.state == ChamberState.MISSED:
            return styles.MISSED_COLOR, False, None, (styles.CHIP_MISSED, ICON_CROSS, CHIP_TEXT_MISSED)

        lock = ICON_UNLOCK if refill_mode else ICON_LOCK
        if not compartment.is_active:
            return None, False, None, (styles.CHIP_INACTIVE, lock, CHIP_TEXT_INACTIVE)
        return None, False, None, (styles.CHIP_DUE, lock, compartment.schedule_time)
