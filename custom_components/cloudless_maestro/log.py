"""The log of Maestro in words: which phase ran when, and what changed."""

from __future__ import annotations

from collections.abc import Callable
from datetime import date, datetime
from typing import Any

from homeassistant.util import dt as dt_util

from .const import (
    LOG_CONFIG,
    LOG_CONFIRM,
    LOG_DAY,
    LOG_END,
    LOG_PHASE,
    LOG_SNOOZE,
    SOURCE_BASE,
    SOURCE_PLAN,
)

TEXTS: dict[str, dict[str, Any]] = {
    "de": {
        "item": "Rhythmus",
        "kinds": {
            LOG_PHASE: "Phase",
            LOG_END: "Ende geändert",
            LOG_CONFIRM: "Bestätigt",
            LOG_SNOOZE: "Geschlummert",
            LOG_DAY: "Tag angepasst",
            LOG_CONFIG: "Einrichtung",
        },
        "phase": "{from} → {to}",
        "phase_first": "{to}",
        "end": "{phase} läuft bis {until}",
        "end_open": "{phase} läuft ohne Ende",
        "confirm": "{phase} bestätigt",
        "snooze": "{phase} schlummert bis {until}",
        "day_shift": "{phase} am {date} verschoben, jetzt {span}",
        "day_undo": "Letzte Anpassung rückgängig gemacht",
        "day_restore": "Anpassungen von heute verworfen",
        "day_reset": "Anpassungen am {date} verworfen",
        "day_routine": "Tagesablauf am {date}: {routine}",
        "day_plan": "Tagesablauf am {date} wieder nach Wochenplan",
        "config_phases": "Phasen geändert",
        "config_added": "Rhythmus angelegt",
        "config_removed": "Rhythmus gelöscht",
        "config_rhythm": "Einstellungen, Tagesabläufe oder Wochenplan geändert",
        "config_days": "Kalender geändert",
        "user": "Benutzer {user}",
        "automation": "Automation",
        "plan": "Plan",
        "until": "bis {until}",
        "since": "seit {since}",
    },
    "en": {
        "item": "Rhythm",
        "kinds": {
            LOG_PHASE: "Phase",
            LOG_END: "End changed",
            LOG_CONFIRM: "Confirmed",
            LOG_SNOOZE: "Snoozed",
            LOG_DAY: "Day adjusted",
            LOG_CONFIG: "Setup",
        },
        "phase": "{from} → {to}",
        "phase_first": "{to}",
        "end": "{phase} runs until {until}",
        "end_open": "{phase} runs without an end",
        "confirm": "{phase} confirmed",
        "snooze": "{phase} snoozes until {until}",
        "day_shift": "{phase} on {date} shifted, now {span}",
        "day_undo": "Last adjustment undone",
        "day_restore": "Adjustments of today dropped",
        "day_reset": "Adjustments on {date} dropped",
        "day_routine": "Routine on {date}: {routine}",
        "day_plan": "Routine on {date} follows the week plan again",
        "config_phases": "Phases changed",
        "config_added": "Rhythm added",
        "config_removed": "Rhythm deleted",
        "config_rhythm": "Settings, routines or week plan changed",
        "config_days": "Calendar changed",
        "user": "User {user}",
        "automation": "Automation",
        "plan": "Plan",
        "until": "until {until}",
        "since": "since {since}",
    },
}
ICONS = {
    LOG_PHASE: "mdi:clock-outline",
    LOG_END: "mdi:clock-end",
    LOG_CONFIRM: "mdi:check",
    LOG_SNOOZE: "mdi:alarm-snooze",
    LOG_DAY: "mdi:calendar-edit",
    LOG_CONFIG: "mdi:tune",
}


def _texts(language: str) -> dict[str, Any]:
    return TEXTS["de" if language.lower().startswith("de") else "en"]


def labels(language: str) -> dict[str, Any]:
    """Names of the kinds and of what `item` stands for, for the filters of the shared log."""
    texts = _texts(language)
    return {"kinds": texts["kinds"], "item": texts["item"]}


def describer(
    language: str, users: dict[str, str | None], icons: dict[str | None, str | None]
) -> Callable[[dict[str, Any]], dict[str, Any]]:
    """Return the function that puts an entry into words for the shared log."""
    texts = _texts(language)
    german = texts is TEXTS["de"]

    def day(value: date) -> str:
        return f"{value.day}.{value.month}." if german else f"{value:%b} {value.day}"

    def time(value: str | None, on: datetime | None) -> str:
        """Time of day, with the date when it is another one."""
        moment = dt_util.parse_datetime(value) if value else None
        if moment is None:
            return ""
        moment = dt_util.as_local(moment)
        if on is None or moment.date() == dt_util.as_local(on).date():
            return f"{moment:%H:%M}"
        return f"{day(moment.date())} {moment:%H:%M}"

    def text_of(entry: dict[str, Any]) -> str:
        kind = entry["kind"]
        key = f"{kind}_{entry['detail']}" if "detail" in entry else kind
        if kind == LOG_PHASE and "from" not in entry:
            key = "phase_first"
        elif kind == LOG_END and "until" not in entry:
            key = "end_open"
        elif key == "day_routine" and "routine" not in entry:
            key = "day_plan"
        on = dt_util.parse_datetime(entry["ts"])
        about = dt_util.parse_date(entry.get("date", ""))
        start = dt_util.parse_datetime(entry.get("start", ""))
        span = "–".join(filter(None, (time(entry.get("start"), start), time(entry.get("end"), None))))
        values = {k: entry.get(k, "") for k in ("from", "to", "phase", "routine")}
        values |= {"until": time(entry.get("until"), on), "date": day(about) if about else "", "span": span}
        text = texts.get(key, kind).format_map(values)
        return f"{entry['name']}: {text}" if entry.get("name") else text

    def note_of(entry: dict[str, Any]) -> str | None:
        on = dt_util.parse_datetime(entry["ts"])
        if entry.get("user"):
            notes = [texts["user"].format(user=users.get(entry["user"]) or entry["user"])]
        elif entry.get("via"):
            notes = [texts["automation"]]
        else:
            notes = [texts["plan"]] if entry.get("source") in (SOURCE_BASE, SOURCE_PLAN) else []
        if entry["kind"] == LOG_PHASE:
            notes += [texts[key].format_map({key: time(entry[key], on)}) for key in ("until", "since") if key in entry]
        return " · ".join(notes) or None

    def describe(entry: dict[str, Any]) -> dict[str, Any]:
        icon = icons.get(entry.get("phase")) if entry["kind"] == LOG_PHASE else None
        return {
            "text": text_of(entry),
            "note": note_of(entry),
            "icon": icon if icon and ":" in icon else ICONS.get(entry["kind"]),
            "tone": "good" if entry["kind"] in (LOG_PHASE, LOG_CONFIRM) else None,
            "persons": [entry.get("person")],
            "item": entry.get("rhythm"),
        }

    return describe
