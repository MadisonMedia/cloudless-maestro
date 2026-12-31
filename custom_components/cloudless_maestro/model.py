"""The stored configuration: phases, rhythms, routines, week plans and day changes. No Home Assistant state."""

from __future__ import annotations

import re
from typing import Any

import voluptuous as vol

from .const import COLOR_KEYS, ID_PATTERN, KINDS

_HM = re.compile(r"^([01]?\d|2[0-3]):[0-5]\d$")
_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
_HEX = re.compile(r"^#[0-9a-fA-F]{6}$")


def hm(value: Any) -> str:
    """Validate a time of day as HH:MM."""
    if not isinstance(value, str) or not _HM.match(value.strip()):
        raise vol.Invalid(f"invalid time {value!r}, expected HH:MM")
    h, m = value.strip().split(":")
    return f"{int(h):02d}:{m}"


def _opt_hm(value: Any) -> str | None:
    if value in (None, ""):
        return None
    return hm(value)


def _id(value: Any) -> str:
    if not isinstance(value, str) or not re.match(ID_PATTERN, value):
        raise vol.Invalid(f"invalid id {value!r}")
    return value


def _color(value: Any) -> str:
    if isinstance(value, str) and (value in COLOR_KEYS or _HEX.match(value)):
        return value
    raise vol.Invalid(f"invalid color {value!r}")


def _date(value: Any) -> str:
    if not isinstance(value, str) or not _DATE.match(value):
        raise vol.Invalid(f"invalid date {value!r}")
    return value


TIME_SPEC = vol.Any(
    vol.Schema({vol.Required("type"): "time", vol.Required("time"): hm}),
    vol.Schema(
        {
            vol.Required("type"): vol.In(("sunrise", "sunset")),
            vol.Optional("offset", default=0): vol.All(vol.Coerce(int), vol.Range(min=-720, max=720)),
            vol.Optional("earliest", default=None): _opt_hm,
            vol.Optional("latest", default=None): _opt_hm,
        }
    ),
)
END_SPEC = vol.Any(TIME_SPEC, vol.Schema({vol.Required("type"): "next"}))

PHASE = vol.Schema(
    {
        vol.Required("id"): _id,
        vol.Required("name"): vol.All(str, vol.Strip, vol.Length(min=1, max=60)),
        vol.Optional("icon", default="mdi:circle-outline"): vol.All(str, vol.Length(max=80)),
        vol.Optional("color", default="gray"): _color,
        vol.Optional("quick", default=False): bool,
        vol.Optional("duration", default=None): vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=1, max=1440))),
        vol.Optional("confirm", default=False): bool,
        vol.Optional("confirm_label", default=""): vol.All(str, vol.Length(max=40)),
        vol.Optional("max_wait", default=120): vol.All(vol.Coerce(int), vol.Range(min=1, max=720)),
        vol.Optional("snooze", default=False): bool,
        vol.Optional("snooze_minutes", default=9): vol.All(vol.Coerce(int), vol.Range(min=1, max=120)),
        vol.Optional("important", default=False): bool,
    },
    extra=vol.REMOVE_EXTRA,
)

ENTRY = vol.Schema(
    {
        vol.Required("id"): _id,
        vol.Required("phase"): _id,
        vol.Required("start"): TIME_SPEC,
        vol.Optional("end", default={"type": "next"}): END_SPEC,
    },
    extra=vol.REMOVE_EXTRA,
)

ROUTINE = vol.Schema(
    {
        vol.Required("id"): _id,
        vol.Required("name"): vol.All(str, vol.Strip, vol.Length(min=1, max=60)),
        vol.Optional("entries", default=list): [ENTRY],
    },
    extra=vol.REMOVE_EXTRA,
)

# The day a changed time lies on, counted from the entry's date.
_DAY_OFFSET = vol.All(vol.Coerce(int), vol.Range(min=-1, max=2))

DAY_ENTRY = vol.Schema(
    {
        vol.Optional("start"): hm,
        vol.Optional("start_day"): _DAY_OFFSET,
        vol.Optional("end"): hm,
        vol.Optional("end_day"): _DAY_OFFSET,
        vol.Optional("removed"): bool,
    },
    extra=vol.REMOVE_EXTRA,
)

DAY = vol.Schema(
    {
        vol.Optional("routine", default=None): vol.Any(None, _id),
        vol.Optional("entries", default=dict): {_id: DAY_ENTRY},
    },
    extra=vol.REMOVE_EXTRA,
)

RHYTHM = vol.Schema(
    {
        vol.Required("id"): _id,
        vol.Required("name"): vol.All(str, vol.Strip, vol.Length(min=1, max=60)),
        vol.Optional("icon", default="mdi:account"): vol.All(str, vol.Length(max=80)),
        vol.Optional("kind", default="person"): vol.In(KINDS),
        # The person of Cloudless Who this rhythm belongs to.
        vol.Optional("person", default=None): vol.Any(None, vol.All(str, vol.Length(min=1, max=60))),
        vol.Required("base"): _id,
        vol.Required("phases"): [_id],
        vol.Optional("routines", default=dict): {_id: ROUTINE},
        vol.Required("week"): vol.All([vol.Any(None, _id)], vol.Length(min=7, max=7)),
        vol.Optional("days", default=dict): {_date: DAY},
    },
    extra=vol.REMOVE_EXTRA,
)

CONFIG = vol.Schema(
    {
        vol.Required("phases"): {_id: PHASE},
        vol.Required("rhythms"): {_id: RHYTHM},
        vol.Optional("settings", default=dict): vol.Schema({vol.Optional("sidebar"): bool}, extra=vol.REMOVE_EXTRA),
    },
    extra=vol.REMOVE_EXTRA,
)


def validate_config(data: Any) -> dict[str, Any]:
    """Validate a whole configuration and check that all references fit together."""
    config = CONFIG(data)
    phases = config["phases"]
    for pid, phase in phases.items():
        if phase["id"] != pid:
            raise vol.Invalid(f"phase key {pid!r} does not match its id {phase['id']!r}")
    owners: dict[str, str] = {}
    for rid, rhythm in config["rhythms"].items():
        if rhythm["id"] != rid:
            raise vol.Invalid(f"rhythm key {rid!r} does not match its id {rhythm['id']!r}")
        if rhythm["kind"] != "person":
            rhythm["person"] = None
        if (person := rhythm["person"]) is not None:
            if person in owners:
                raise vol.Invalid(f"rhythms {owners[person]!r} and {rid!r} belong to the same person")
            owners[person] = rid
        used = list(dict.fromkeys(rhythm["phases"]))
        if rhythm["base"] not in used:
            used.insert(0, rhythm["base"])
        rhythm["phases"] = used
        for pid in used:
            if pid not in phases:
                raise vol.Invalid(f"rhythm {rid!r} uses unknown phase {pid!r}")
        for key, routine in rhythm["routines"].items():
            if routine["id"] != key:
                raise vol.Invalid(f"routine key {key!r} does not match its id {routine['id']!r}")
            seen: set[str] = set()
            for entry in routine["entries"]:
                if entry["phase"] not in used:
                    raise vol.Invalid(f"routine {key!r} uses phase {entry['phase']!r}, which rhythm {rid!r} lacks")
                if entry["id"] in seen:
                    raise vol.Invalid(f"routine {key!r} has entry id {entry['id']!r} twice")
                seen.add(entry["id"])
        rhythm["week"] = [r if r in rhythm["routines"] else None for r in rhythm["week"]]
        for day in rhythm["days"].values():
            if day["routine"] is not None and day["routine"] not in rhythm["routines"]:
                day["routine"] = None
    # Phases no rhythm uses any more are dropped.
    used_anywhere = {pid for rhythm in config["rhythms"].values() for pid in rhythm["phases"]}
    config["phases"] = {pid: p for pid, p in phases.items() if pid in used_anywhere}
    return config


def prune_days(rhythm: dict[str, Any], keep_from: str) -> None:
    """Drop day changes and empty days before an ISO date."""
    rhythm["days"] = {
        date: day
        for date, day in rhythm.get("days", {}).items()
        if date >= keep_from and (day.get("routine") or day.get("entries"))
    }
