"""The configuration Maestro starts with: one rhythm with example phases, a workday and a weekend."""

from __future__ import annotations

import secrets
from typing import Any

_PHASES: list[dict[str, Any]] = [
    {"key": "night", "de": "Nacht", "en": "Night", "icon": "mdi:weather-night", "color": "indigo"},
    {
        "key": "alarm",
        "de": "Wecker",
        "en": "Alarm",
        "icon": "mdi:alarm",
        "color": "orange",
        "confirm": True,
        "confirm_label": {"de": "Aufgestanden", "en": "I'm up"},
        "max_wait": 60,
        "snooze": True,
        "snooze_minutes": 9,
        "important": True,
    },
    {"key": "morning", "de": "Morgen", "en": "Morning", "icon": "mdi:weather-sunset-up", "color": "yellow"},
    {"key": "midday", "de": "Mittag", "en": "Midday", "icon": "mdi:white-balance-sunny", "color": "cyan"},
    {"key": "afternoon", "de": "Nachmittag", "en": "Afternoon", "icon": "mdi:weather-partly-cloudy", "color": "mint"},
    {"key": "evening", "de": "Abend", "en": "Evening", "icon": "mdi:weather-sunset-down", "color": "rose"},
    {
        "key": "bedtime",
        "de": "Schlafenszeit",
        "en": "Bedtime",
        "icon": "mdi:bed",
        "color": "purple",
        "confirm": True,
        "confirm_label": {"de": "Schlafen gehen", "en": "Go to sleep"},
        "max_wait": 120,
    },
    {"key": "asleep", "de": "Einschlafen", "en": "Falling asleep", "icon": "mdi:sleep", "color": "lavender"},
    {"key": "party", "de": "Party", "en": "Party", "icon": "mdi:party-popper", "color": "magenta", "quick": True},
    {
        "key": "cleaning",
        "de": "Putzen",
        "en": "Cleaning",
        "icon": "mdi:broom",
        "color": "green",
        "quick": True,
        "duration": 120,
    },
    {
        "key": "shower",
        "de": "Duschen",
        "en": "Shower",
        "icon": "mdi:shower-head",
        "color": "blue",
        "quick": True,
        "duration": 20,
    },
]

_IDS = {
    "de": {
        "night": "nacht",
        "alarm": "wecker",
        "morning": "morgen",
        "midday": "mittag",
        "afternoon": "nachmittag",
        "evening": "abend",
        "bedtime": "schlafenszeit",
        "asleep": "einschlafen",
        "party": "party",
        "cleaning": "putzen",
        "shower": "duschen",
        "workday": "werktag",
        "weekend": "wochenende",
    },
    "en": {
        "night": "night",
        "alarm": "alarm",
        "morning": "morning",
        "midday": "midday",
        "afternoon": "afternoon",
        "evening": "evening",
        "bedtime": "bedtime",
        "asleep": "falling_asleep",
        "party": "party",
        "cleaning": "cleaning",
        "shower": "shower",
        "workday": "workday",
        "weekend": "weekend",
    },
}

_SUNSET = {"type": "sunset", "offset": 0, "earliest": "16:00", "latest": "20:00"}

# (phase, start, end); a dict is a sun time, None the start of the next entry.
_WORKDAY = [
    ("alarm", "06:30", "07:00"),
    ("morning", "07:00", "11:30"),
    ("midday", "11:30", "13:30"),
    ("afternoon", "13:30", None),
    ("evening", _SUNSET, "22:30"),
    ("bedtime", "22:30", "23:00"),
    ("asleep", "23:00", "23:30"),
]
_WEEKEND = [
    ("alarm", "08:30", "09:00"),
    ("morning", "09:00", "12:30"),
    ("midday", "12:30", "14:00"),
    ("afternoon", "14:00", None),
    ("evening", _SUNSET, "23:00"),
    ("bedtime", "23:00", "23:30"),
    ("asleep", "23:30", "00:15"),
]


def _spec(value: Any) -> dict[str, Any]:
    if value is None:
        return {"type": "next"}
    if isinstance(value, dict):
        return dict(value)
    return {"type": "time", "time": value}


def new_id(prefix: str) -> str:
    """Return a new random id."""
    return f"{prefix}_{secrets.token_hex(3)}"


def default_config(language: str) -> dict[str, Any]:
    """Return the configuration for a new installation in German or English."""
    lang = "de" if language.lower().startswith("de") else "en"
    ids = _IDS[lang]
    phases: dict[str, Any] = {}
    for item in _PHASES:
        pid = ids[item["key"]]
        label = item.get("confirm_label")
        phases[pid] = {
            "id": pid,
            "name": item[lang],
            "icon": item["icon"],
            "color": item["color"],
            "quick": item.get("quick", False),
            "duration": item.get("duration"),
            "confirm": item.get("confirm", False),
            "confirm_label": label[lang] if label else "",
            "max_wait": item.get("max_wait", 120),
            "snooze": item.get("snooze", False),
            "snooze_minutes": item.get("snooze_minutes", 9),
            "important": item.get("important", False),
        }

    def routine(key: str, name: str, rows: list[tuple[str, Any, Any]]) -> dict[str, Any]:
        return {
            "id": ids[key],
            "name": name,
            "entries": [
                {"id": f"e{i + 1}", "phase": ids[phase], "start": _spec(start), "end": _spec(end)}
                for i, (phase, start, end) in enumerate(rows)
            ],
        }

    workday = routine("workday", "Werktag" if lang == "de" else "Workday", _WORKDAY)
    weekend = routine("weekend", "Wochenende" if lang == "de" else "Weekend", _WEEKEND)
    rid = new_id("r")
    rhythm = {
        "id": rid,
        "name": "Mein Rhythmus" if lang == "de" else "My rhythm",
        "icon": "mdi:account",
        "kind": "person",
        "base": ids["night"],
        "phases": list(phases),
        "routines": {workday["id"]: workday, weekend["id"]: weekend},
        "week": [workday["id"]] * 5 + [weekend["id"]] * 2,
        "days": {},
    }
    return {"phases": phases, "rhythms": {rid: rhythm}, "settings": {}}
