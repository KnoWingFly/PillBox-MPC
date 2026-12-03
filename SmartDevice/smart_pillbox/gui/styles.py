"""Design tokens & color constants for Clean Dark-Slate Medical IoT."""

# Base Theme (Clean Dark-Slate)
WINDOW_BG = "#0F172A"       # Dark Slate 900
CHASSIS_BG = "#1E293B"      # Dark Slate 800
CHASSIS_BORDER = "#334155"  # Dark Slate 700

# LCD Display (Ultra Dark OLED)
LCD_BG = "#030712"          # Ultra Dark Gray / Black
LCD_BORDER = "#1F2937"      # Subtle border
LCD_TEXT = "#E2E8F0"        # Monospaced Slate 200
LCD_MUTED = "#94A3B8"       # Slate 400
LCD_CYAN = "#06B6D4"        # Medical Cyan

# Chamber States
ACTIVE_CYAN = "#06B6D4"     # Glowing Cyan for active intake slot
IDLE_SLOT_BG = "#1E293B"    # Clean dark slot background
IDLE_SLOT_BORDER = "#334155"# Thin slate border
TAKEN_COLOR = "#10B981"     # Emerald
MISSED_COLOR = "#EF4444"    # Red
IDLE_COLOR = "#475569"      # Muted slate

BACKGROUND = "#0F172A"
TEXT_LIGHT = "#F8FAFC"
TEXT_MUTED = "#94A3B8"
TEXT_DARK = "#475569"

# Dose LED while a chamber is popped up (breathing): yellow before meal, blue after meal.
LED_BEFORE_MEAL = "#FACC15"   # Yellow 400
LED_AFTER_MEAL = "#3B82F6"    # Blue 500

# LCD alerts and sound badge
LCD_ALERT = "#F87171"         # Red 400: stock empty
LCD_REFILL_BORDER = IDLE_COLOR
SOUND_BADGE_BG = "#FBBF24"    # Amber 400
SOUND_BADGE_TEXT = WINDOW_BG

# Lab workbench and status bar
BUTTON_BG = CHASSIS_BORDER
BUTTON_HOVER_BG = IDLE_COLOR
BUTTON_TEXT = TEXT_LIGHT
STATUS_BAR_TEXT = "#888888"
WIFI_ONLINE_BG = "#065F46"    # Emerald 800
WIFI_OFFLINE_BG = "#7F1D1D"   # Red 900
REFILL_ACTIVE_BG = "#0E7490"  # Cyan 700
STATUS_OK = "#6EE7B7"         # Emerald 300: paired
STATUS_WARN = "#FCD34D"       # Amber 300: waiting for pairing / outbox not empty
STATUS_ERROR = "#FCA5A5"      # Red 300: not registered, key rejected, server unreachable

# --- Device body (Zona 2): pearl-white plastic shell on the dark desk ----------------------
BODY_TOP = "#FBFAF7"
BODY_BOTTOM = "#E2DFD8"
BODY_EDGE = "#BFBBB2"
BODY_HIGHLIGHT = "#FFFFFF"
BODY_INK = "#3F3E3A"          # printed text on the shell (brand, slot codes)
BODY_INK_MUTED = "#8A877F"
BODY_SHADOW_ALPHA = 110       # drop shadow of the shell on the desk (0-255)
BODY_FOOT = "#4A4844"         # rubber feet
GRILLE_HOLE = "#B9B5AC"
GRILLE_HOLE_ACTIVE = "#8F8A80"
POWER_LED_ON = "#22C55E"      # Green 500: online
POWER_LED_OFFLINE = "#F59E0B" # Amber 500: Wi-Fi off

# Chamber (one of the 8): rim printed on the shell, dark recessed well, smoked polycarbonate lid.
SLOT_RIM_TOP = "#EEEBE5"
SLOT_RIM_BOTTOM = "#D9D5CD"
SLOT_RIM_BORDER = "#C4C0B7"
SLOT_ACTIVE_BORDER = LED_BEFORE_MEAL   # replaced per slot by its meal LED colour
LID_TINT = (120, 128, 136, 62)         # RGBA of the smoked lid: neutral grey, not blue
LID_EDGE = (255, 255, 255, 150)
LID_GLOSS = (255, 255, 255, 60)
LID_HINGE = "#A8A398"
LED_OFF = "#C8C4BB"
LED_PIPE = "#D6D2CA"                   # the light pipe when the LED is dark
LED_STEADY_LEVEL = 0.55                # brightness of a steady (not breathing) status LED, 0-1
WELL_TOP = "#3A3733"                   # recessed well: warm graphite, lighter than the desk
WELL_BOTTOM = "#26241F"
WELL_EDGE = "#1A1916"
WELL_EMPTY_INK = "#9C978C"             # dashed outline and "KOSONG" in an empty well
STOCK_BADGE = ("#3F3E3A", "#FBFAF7")   # "x5" stock count on the rim: (background, text)
SACHET_GLOW_ALPHA = 70                 # halo around the popped-up sachet (0-255, innermost ring)

# Status chips under each chamber: (background, text) pairs.
CHIP_TAKEN = ("#D1FAE5", "#065F46")
CHIP_MISSED = ("#FEE2E2", "#991B1B")
CHIP_DUE = ("#E7E5E0", "#57534E")
CHIP_ALERT = ("#FEF3C7", "#92400E")
CHIP_OPEN = ("#CFFAFE", "#155E75")
CHIP_EMPTY = ("#FEE2E2", "#991B1B")
CHIP_INACTIVE = ("#E7E5E0", "#A8A29E")

# OLED module
LCD_GLASS_TOP = "#11151C"
LCD_GLASS_BOTTOM = "#05070A"
LCD_BEZEL = "#2B2A27"
LCD_PIXEL_GRID_ALPHA = 54     # faint pixel grid over the glass (0-255)
LCD_GLARE_ALPHA = 22          # diagonal reflection on the glass (0-255)
LCD_SEGMENT_GHOST_ALPHA = 28  # unlit "88:88" behind the clock, like a real segment display
LCD_OK = "#4ADE80"
LCD_WARN = "#FBBF24"

# Trays (Zona 1 / Zona 3) and the lab workbench
TRAY_BG = WINDOW_BG
TRAY_BORDER = CHASSIS_BG
TRAY_CARD_BG = CHASSIS_BG
TRAY_CARD_BORDER = CHASSIS_BORDER
TRAY_DASHED = IDLE_COLOR
TRAY_TITLE = LCD_CYAN
TRAY_HINT = "#64748B"         # Slate 500
TRAY_SLOT_TAG = "#38BDF8"     # Sky 400
TRAY_SLOT_TAG_BORDER = "#0284C7"
FILL_PRIMARY_BG = "#0F766E"   # Teal 700
FILL_PRIMARY_BORDER = "#14B8A6"
FILL_PRIMARY_HOVER = "#115E59"
DANGER_HOVER_BG = WIFI_OFFLINE_BG
DANGER_HOVER_TEXT = LCD_ALERT
REFILL_HOVER_BG = "#0891B2"   # Cyan 600
WHITE = "#FFFFFF"
SACHET_INK = "#1E2D3C"         # medication name printed on a sachet
SACHET_FOIL_LIGHT = "#FBFBF9"  # matte white pouch (vector sachet, gui/sachet_graphic.py)
SACHET_FOIL_MID = "#F0EFEB"
SACHET_FOIL_EDGE = "#DAD8D2"
SACHET_OUTLINE = "#A9A69E"
SACHET_SEAL = "#E6E4DE"        # crimped heat seals at top and bottom
SACHET_RIDGE = "#C3C0B8"
SACHET_BAND = "#0F9F94"        # teal print band (pharmacy label colour)
SACHET_LABEL = "#FFFFFF"
SACHET_LABEL_EDGE = "#D3D0C8"
SACHET_FINE_PRINT = "#AEB7BF"
SACHET_TABLET_SHADE = "#D4D1C9"
SACHET_GLOSS_ALPHA = 46
SACHET_STACK_DARKEN = 9        # % darker per sachet further down a stack
CHIP_ON_TEXTURE_BG = "rgba(15, 23, 42, 190)"  # Slate 900, mostly opaque: labels on wood/fabric

# --- Typography -------------------------------------------------------------------------
# Families are tried in order; the bundled fonts (gui/fonts.py) come first when present.
FONT_UI = ("Inter", "Segoe UI", "Helvetica Neue", "Arial")
FONT_MONO = ("JetBrains Mono", "Cascadia Mono", "Consolas", "DejaVu Sans Mono", "monospace")
FONT_SEGMENT = ("DSEG7 Classic",) + FONT_MONO
FONT_SIZE_CAPTION = 10
FONT_SIZE_SMALL = 11
FONT_SIZE_BODY = 12
FONT_SIZE_TITLE = 14
FONT_SIZE_BRAND = 20
FONT_SIZE_SLOT_CODE = 22
FONT_SIZE_LCD_CLOCK = 30
FONT_SIZE_LCD_TEXT = 13
FONT_SIZE_LCD_SMALL = 10


def font(families: tuple[str, ...], pixel_size: int, bold: bool = False):
    """A QFont trying `families` in order, sized in pixels so it looks the same on every DPI."""
    from PySide6.QtGui import QFont

    from smart_pillbox.gui.fonts import load_fonts

    load_fonts()
    qfont = QFont()
    qfont.setFamilies(list(families))
    qfont.setPixelSize(pixel_size)
    qfont.setBold(bold)
    return qfont


def button_qss(bg: str, fg: str, hover_bg: str, border: str | None = None, hover_fg: str | None = None,
               radius: int = 6, padding: int = 6, font_px: int = FONT_SIZE_SMALL) -> str:
    """Stylesheet of a flat QPushButton (reused by the trays and the lab workbench)."""
    border_rule = f"1px solid {border}" if border else "none"
    hover_fg_rule = f"color: {hover_fg};" if hover_fg else ""
    return (
        f"QPushButton {{ background-color: {bg}; color: {fg}; border: {border_rule}; border-radius: {radius}px;"
        f" padding: {padding}px; font-size: {font_px}px; font-weight: bold; }}"
        f"QPushButton:hover {{ background-color: {hover_bg}; {hover_fg_rule} }}"
    )


def text_qss(color: str, font_px: int = FONT_SIZE_CAPTION, bold: bool = True, extra: str = "") -> str:
    """Stylesheet of a plain QLabel: no border or background, whatever its parent's sheet says."""
    weight = "font-weight: bold;" if bold else ""
    return f"color: {color}; font-size: {font_px}px; {weight} background: transparent; border: none; {extra}"


def panel_qss(object_name: str, bg: str, border: str, radius: int, dashed: bool = False, width: int = 1,
              texture=None) -> str:
    """Stylesheet of a QFrame panel, scoped by objectName so child QLabels (also QFrames) stay unboxed.
    `texture` (a Path) tiles an image over the background when the file exists."""
    style = "dashed" if dashed else "solid"
    image = f' background-image: url("{texture.as_posix()}");' if texture is not None and texture.is_file() else ""
    return f"#{object_name} {{ background-color: {bg};{image} border: {width}px {style} {border}; border-radius: {radius}px; }}"


def chip_qss(color: str, bg: str = CHIP_ON_TEXTURE_BG) -> str:
    """A small dark pill behind a label on a textured surface, so it stays readable."""
    return text_qss(color, extra=f"background-color: {bg}; border-radius: 4px; padding: 2px 6px;")
