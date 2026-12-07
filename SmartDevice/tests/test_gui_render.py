"""Offscreen render smoke tests of the device widgets (run with QT_QPA_PLATFORM=offscreen):
every chamber state, the OLED module and the shell paint without errors."""

import os

import pytest

os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")

from PySide6.QtWidgets import QApplication  # noqa: E402

from smart_pillbox import config  # noqa: E402
from smart_pillbox.gui.compartment_widget import CompartmentWidget, slot_code  # noqa: E402
from smart_pillbox.gui.device_shell import DeviceShell  # noqa: E402
from smart_pillbox.gui.lcd_widget import STATUS_DOSE, STATUS_EMPTY, STATUS_IDLE, LcdDisplay  # noqa: E402
from smart_pillbox.models import ChamberState, Compartment  # noqa: E402


@pytest.fixture(scope="module")
def app():
    return QApplication.instance() or QApplication([])


class _Scheduler:
    is_refill_mode = False


def _compartment(**changes) -> Compartment:
    values = dict(id=1, meal_relation=config.BEFORE_MEAL, meal_time="pagi", schedule_time="07:00", stock_count=3, slot_number=1)
    values.update(changes)
    return Compartment(**values)


def test_slot_codes_follow_the_rows():
    assert [slot_code(n) for n in config.SLOT_NUMBERS] == ["A1", "A2", "A3", "A4", "B1", "B2", "B3", "B4"]


@pytest.mark.parametrize(
    "changes",
    [
        {},
        {"state": ChamberState.ACTIVE},
        {"state": ChamberState.ACTIVE, "stock_count": 0},
        {"state": ChamberState.ACTIVE, "meal_relation": config.AFTER_MEAL, "slot_number": 5},
        {"state": ChamberState.TAKEN},
        {"state": ChamberState.MISSED},
        {"door_open": True},
        {"is_active": False},
        {"stock_count": 0},
        {"stock_count": config.MAX_STOCK_CAPACITY},
    ],
)
def test_chamber_renders_every_state(app, changes):
    widget = CompartmentWidget(_compartment(), scheduler=_Scheduler())
    widget.refresh(_compartment(**changes))  # a change from IDLE, so the animations and flashes run
    widget.set_ringing(True)
    assert not widget.grab().isNull()


def test_shake_restores_the_chamber(app):
    widget = CompartmentWidget(_compartment(), scheduler=_Scheduler())
    widget.trigger_shake()
    assert not widget.grab().isNull()


@pytest.mark.parametrize(
    "status, refill, sound",
    [(STATUS_IDLE, False, None), (STATUS_DOSE, False, "BERBUNYI · SLOT 1"), (STATUS_EMPTY, False, None), (STATUS_IDLE, True, None)],
)
def test_lcd_renders_every_mode(app, status, refill, sound):
    lcd = LcdDisplay()
    lcd.resize(440, 105)
    lcd.update_display("12:00:01", "NEXT: [Slot 1] 07:00 WIB", status, battery=15, wifi_on=False, is_refill_mode=refill, tz_label="WIB")
    lcd.set_sound(sound)
    assert not lcd.grab().isNull()


def test_shell_renders_online_offline_and_ringing(app):
    shell = DeviceShell()
    shell.resize(700, 650)
    shell.set_online(False)
    shell.set_ringing(True)
    assert not shell.grab().isNull()
    shell.set_ringing(False)
    shell.set_online(True)
    assert not shell.grab().isNull()


def test_bundled_assets_are_present_and_playable():
    import wave

    for path in (*config.FONT_FILES, config.TEXTURE_WOOD, config.TEXTURE_FABRIC, config.IMAGE_WATER_GLASS):
        assert path.is_file(), path
    for name in (config.SFX_POPUP, config.SFX_LID_OPEN, config.SFX_LID_CLOSE, config.SFX_LOCKED, config.SFX_DROP):
        with wave.open(str(config.sfx_path(name))) as sound:  # QSoundEffect needs 16-bit PCM
            assert sound.getsampwidth() == 2 and sound.getcomptype() == "NONE"


def test_bundled_fonts_register(app):
    from PySide6.QtGui import QFontDatabase

    from smart_pillbox.gui.styles import font

    font(("DSEG7 Classic",), 10)  # loads the bundled fonts once
    assert "DSEG7 Classic" in QFontDatabase.families()
