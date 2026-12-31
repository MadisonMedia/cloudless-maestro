"""Constants for Cloudless Maestro."""

from __future__ import annotations

DOMAIN = "cloudless_maestro"
STORAGE_KEY = f"{DOMAIN}.data"
STORAGE_VERSION = 1
LOG_FOLDER = f"{DOMAIN}.log"

PANEL_URL = "cloudless-maestro"
PANEL_COMPONENT = "cloudless-maestro-panel"
URL_STATIC = "/cloudless_maestro_static"

# Sent when Maestro has been set up, so open cards follow the new instance.
SIGNAL_READY = f"{DOMAIN}_ready"

EVENT_PHASE_CHANGED = f"{DOMAIN}_phase_changed"

CONF_SIDEBAR = "sidebar"

# Kinds of log entries.
LOG_PHASE = "phase"
LOG_END = "end"
LOG_CONFIRM = "confirm"
LOG_SNOOZE = "snooze"
LOG_DAY = "day"
LOG_CONFIG = "config"

COLOR_KEYS = (
    "indigo",
    "orange",
    "yellow",
    "cyan",
    "mint",
    "rose",
    "purple",
    "lavender",
    "magenta",
    "green",
    "blue",
    "gray",
)
KINDS = ("person", "room")

SOURCE_PLAN = "plan"
SOURCE_BASE = "base"
SOURCE_SPECIAL = "special"
SOURCE_MANUAL = "manual"

STATUS_PLANNED = "planned"
STATUS_RUNNING = "running"
STATUS_WAITING = "waiting"
STATUS_SNOOZED = "snoozed"
STATUS_DONE = "done"

ID_PATTERN = r"^[a-z0-9_]{1,40}$"

# Listeners under this key hear about every rhythm; no rhythm can have it as its id.
ANY_RHYTHM = "*"
# The device that holds the sensors of the rooms; no rhythm can have it as its id.
ROOMS_DEVICE = "rooms:who"

# How long day changes and confirmations are kept after their date.
KEEP_DAYS = 7
