"""The Maestro hub: holds the configuration and the state of every rhythm and keeps them up to date."""

from __future__ import annotations

from collections.abc import Callable, Iterator
from contextlib import contextmanager
import copy
from datetime import date, datetime, timedelta
import hashlib
import json
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import CALLBACK_TYPE, HomeAssistant, callback
from homeassistant.exceptions import ConfigEntryError, HomeAssistantError
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.event import async_track_point_in_time
from homeassistant.helpers.storage import Store
from homeassistant.helpers.sun import get_astral_event_date
from homeassistant.util import dt as dt_util
import voluptuous as vol

from . import engine
from .const import (
    ANY_RHYTHM,
    DOMAIN,
    EVENT_PHASE_CHANGED,
    KEEP_DAYS,
    LOG_CONFIG,
    LOG_CONFIRM,
    LOG_DAY,
    LOG_END,
    LOG_FOLDER,
    LOG_PHASE,
    LOG_SNOOZE,
    SOURCE_MANUAL,
    SOURCE_SPECIAL,
    STORAGE_KEY,
    STORAGE_VERSION,
)
from .defaults import default_config
from .log_file import LogFile
from .model import hm, prune_days, validate_config
from .who_link import WhoLink

EntityFactory = Callable[[str], list[Any]]


def _iso(value: Any) -> Any:
    if isinstance(value, datetime):
        return dt_util.as_local(value).isoformat()
    if isinstance(value, date):
        return value.isoformat()
    if isinstance(value, dict):
        return {k: _iso(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_iso(v) for v in value]
    return value


class Maestro:
    """All rhythms of one installation."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        """Initialize."""
        self.hass = hass
        self.entry = entry
        self.store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self.config: dict[str, Any] = {"phases": {}, "rhythms": {}, "settings": {}}
        self.runtime: dict[str, dict[str, Any]] = {}
        self._restored: dict[str, dict[str, Any]] = {}
        self._shifted: dict[str, dict[str, dict[str, Any] | None]] = {}
        self.evaluations: dict[str, engine.Evaluation] = {}
        self._listeners: dict[str, list[CALLBACK_TYPE]] = {}
        self._timers: dict[str, CALLBACK_TYPE] = {}
        self.who = WhoLink(hass)
        self.log = LogFile(hass, LOG_FOLDER)
        self._acting: dict[str, str] = {}
        self._factories: list[tuple[EntityFactory, Callable[[list[Any]], None]]] = []
        self._sun_cache: dict[tuple[str, date], datetime | None] = {}
        self._last: dict[str, tuple[Any, ...]] = {}

    # Loading and saving

    async def async_load(self) -> None:
        """Load the stored configuration, or start with the example one.

        A file that does not pass the check is left as it is: starting with the example would overwrite it.
        """
        await self.log.async_load()
        data = await self.store.async_load()
        if not data:
            self.config = validate_config(default_config(self.hass.config.language))
            self.runtime = {}
            self._save()
            return
        try:
            self.config = validate_config({k: data.get(k) for k in ("phases", "rhythms", "settings") if k in data})
        except vol.Invalid as err:
            raise ConfigEntryError(
                f"The stored configuration is invalid: {err}",
                translation_domain=DOMAIN,
                translation_key="invalid_storage",
                translation_placeholders={"error": str(err), "file": f".storage/{STORAGE_KEY}"},
            ) from err
        self.runtime = data.get("runtime", {}) or {}

    def _save(self) -> None:
        self.store.async_delay_save(lambda: {**self.config, "runtime": self.runtime}, 1)

    async def async_stop(self) -> None:
        """Cancel timers and write pending data."""
        for cancel in self._timers.values():
            cancel()
        self._timers.clear()
        await self.store.async_save({**self.config, "runtime": self.runtime})
        await self.log.async_flush()

    # Log

    @contextmanager
    def acting(self, user_id: str | None) -> Iterator[None]:
        """Note who causes the changes made meanwhile: a user, or an automation. Not to be held across an await."""
        before = self._acting
        self._acting = {"user": user_id} if user_id else {"via": "automation"}
        try:
            yield
        finally:
            self._acting = before

    def _record(self, kind: str, rid: str | None = None, **data: Any) -> None:
        """Log something about a rhythm. Names go along, so that entries stay readable when things are deleted."""
        rhythm = self.config["rhythms"].get(rid, {})
        about = {"rhythm": rid, "name": rhythm.get("name"), "person": rhythm.get("person")}
        self.log.add(kind, **{**about, **self._acting, **_iso(data)})

    def _phase_name(self, phase: str | None) -> str | None:
        return self.config["phases"].get(phase, {}).get("name", phase)

    def _record_phase(self, rid: str, current: dict[str, Any], starting: bool) -> None:
        """Log a new phase, also one that began while Home Assistant was not running."""
        runtime = self._runtime(rid)
        last, phase = runtime.get("logged"), current["phase"]
        if last == phase:
            return
        runtime["logged"] = phase
        self._save()
        over_plan = current["source"] in (SOURCE_MANUAL, SOURCE_SPECIAL)
        self._record(
            LOG_PHASE,
            rid,
            phase=phase,
            to=self._phase_name(phase),
            before=last,
            source=current["source"],
            until=current["end"] if over_plan else None,
            since=current["start"] if starting else None,
            **{"from": self._phase_name(last)},
        )

    # Entities

    @callback
    def register_entity_factory(self, factory: EntityFactory, add: Callable[[list[Any]], None]) -> None:
        """Remember how a platform makes its entities, and make them for the existing rhythms."""
        self._factories.append((factory, add))
        entities: list[Any] = []
        for rid in self.config["rhythms"]:
            entities.extend(factory(rid))
        if entities:
            add(entities)

    def device_identifier(self, rid: str) -> tuple[str, str]:
        """Return the device registry identifier of a rhythm."""
        return (DOMAIN, rid)

    # Listeners

    @callback
    def async_add_listener(self, rid: str, listener: CALLBACK_TYPE) -> CALLBACK_TYPE:
        """Call a listener when anything about a rhythm changes."""
        self._listeners.setdefault(rid, []).append(listener)

        @callback
        def remove() -> None:
            if listener in self._listeners.get(rid, []):
                self._listeners[rid].remove(listener)

        return remove

    def rhythm_of_person(self, person: str | None) -> str | None:
        """Return the rhythm that belongs to a person of Who."""
        if person is None:
            return None
        return next((rid for rid, r in self.config["rhythms"].items() if r.get("person") == person), None)

    def _notify(self, rid: str) -> None:
        for listener in [*self._listeners.get(rid, []), *self._listeners.get(ANY_RHYTHM, [])]:
            listener()

    # Sun

    def _sun(self, kind: str, day: date) -> datetime | None:
        key = (kind, day)
        if key not in self._sun_cache:
            event = get_astral_event_date(self.hass, kind, day)
            self._sun_cache[key] = dt_util.as_local(event) if event else None
            if len(self._sun_cache) > 200:
                self._sun_cache.clear()
                self._sun_cache[key] = dt_util.as_local(event) if event else None
        return self._sun_cache[key]

    # State

    def rhythm(self, rid: str) -> dict[str, Any]:
        """Return a rhythm's configuration or raise."""
        rhythm = self.config["rhythms"].get(rid)
        if rhythm is None:
            raise HomeAssistantError(f"Unknown rhythm {rid}")
        return rhythm

    def phases_of(self, rid: str) -> dict[str, Any]:
        """Return the phases a rhythm uses."""
        rhythm = self.rhythm(rid)
        return {pid: self.config["phases"][pid] for pid in rhythm["phases"] if pid in self.config["phases"]}

    def _runtime(self, rid: str) -> dict[str, Any]:
        return self.runtime.setdefault(rid, {"override": None, "confirmed": {}, "snoozed": {}})

    def evaluate(self, rid: str, now: datetime | None = None) -> engine.Evaluation:
        """Work out a rhythm's state now."""
        now = now or dt_util.now()
        tz = dt_util.get_default_time_zone()
        return engine.evaluate(self.rhythm(rid), self.config["phases"], self._runtime(rid), now, tz, self._sun)

    @callback
    def async_start(self) -> None:
        """Evaluate all rhythms and start their timers."""
        for rid in list(self.config["rhythms"]):
            self.refresh(rid)

    @callback
    def refresh(self, rid: str, notify: bool = True) -> None:
        """Recalculate a rhythm, fire the change event, inform listeners and set the next timer."""
        if rid not in self.config["rhythms"]:
            return
        evaluation = self.evaluate(rid)
        if evaluation.override_expired:
            self._runtime(rid)["override"] = None
            self._save()
            evaluation = self.evaluate(rid)
        self.evaluations[rid] = evaluation
        current = evaluation.current
        signature = (current["phase"], current["status"], current["source"])
        previous = self._last.get(rid)
        self._last[rid] = signature
        self._record_phase(rid, current, previous is None)
        if previous is not None and previous != signature:
            rhythm = self.rhythm(rid)
            self.hass.bus.async_fire(
                EVENT_PHASE_CHANGED,
                {
                    "rhythm_id": rid,
                    "rhythm": rhythm["name"],
                    "from": previous[0],
                    "to": current["phase"],
                    "source": current["source"],
                    "status": current["status"],
                },
            )
        if (cancel := self._timers.pop(rid, None)) is not None:
            cancel()
        if evaluation.next_change is not None:

            @callback
            def _tick(_now: datetime) -> None:
                self._timers.pop(rid, None)
                self.refresh(rid)

            self._timers[rid] = async_track_point_in_time(self.hass, _tick, evaluation.next_change)
        if notify:
            self._notify(rid)

    def current(self, rid: str) -> engine.Evaluation:
        """Return the last evaluation, calculating it when there is none."""
        if rid not in self.evaluations:
            self.evaluations[rid] = self.evaluate(rid)
        return self.evaluations[rid]

    # Snapshot for the card

    def snapshot(self, rid: str) -> dict[str, Any]:
        """Return everything the card needs about a rhythm."""
        rhythm = self.rhythm(rid)
        evaluation = self.current(rid)
        now = dt_util.now()
        tz = dt_util.get_default_time_zone()
        today = now.date()
        # From yesterday midnight to the day after tomorrow at noon: enough for fixed windows that run past
        # midnight and for rolling windows (up to 12 hours back and 30 hours ahead).
        begin = datetime(today.year, today.month, today.day, tzinfo=tz) - timedelta(days=1)
        end = begin + timedelta(days=3, hours=12)
        base = rhythm["base"]
        phases = {pid: {**phase, "base": pid == base} for pid, phase in self.phases_of(rid).items()}
        timeline = []
        for seg in evaluation.timeline:
            seg_end = now if seg.open_end else seg.end
            if seg_end is None or seg_end <= begin or seg.start >= end:
                continue
            timeline.append(
                {
                    "phase": seg.phase,
                    "start": max(seg.start, begin),
                    "end": None if seg.open_end else min(seg_end, end),
                    "entry": seg.entry,
                    "date": seg.date,
                    "base": seg.base,
                    "sun_start": seg.sun_start,
                    "sun_end": seg.sun_end,
                    "changed": seg.changed,
                    "status": seg.status,
                }
            )
        days = []
        sun = []
        for offset in range(2):
            day = today + timedelta(days=offset)
            routine_id = engine.routine_of(rhythm, day)
            routine = rhythm["routines"].get(routine_id) if routine_id else None
            days.append(
                {
                    "date": day,
                    "weekday": day.weekday(),
                    "routine": {"id": routine_id, "name": routine["name"]} if routine else None,
                    "changed": day.isoformat() in rhythm.get("days", {}),
                }
            )
            sun.append({"date": day, "sunrise": self._sun("sunrise", day), "sunset": self._sun("sunset", day)})
        return _iso(
            {
                "rhythm": {"id": rid, "name": rhythm["name"], "icon": rhythm["icon"], "kind": rhythm["kind"]},
                "now": now,
                "phases": phases,
                "current": evaluation.current,
                "next": evaluation.next,
                "plan_now": evaluation.plan_now,
                "override": evaluation.override
                and {k: v for k, v in evaluation.override.items() if k != "planned_end"},
                "adjusted": any(self._adjustments(rid, evaluation, now)),
                "restore_phase": self._restore_phase(rid, evaluation, now),
                "timeline": timeline,
                "days": days,
                "sun": sun,
            }
        )

    def day_plans(self, rid: str, start: date, days: int) -> list[dict[str, Any]]:
        """Return planned days for the calendar."""
        tz = dt_util.get_default_time_zone()
        return engine.day_plans(self.rhythm(rid), start, days, tz, self._sun)

    # Actions

    def _check_phase(self, rid: str, phase: str) -> dict[str, Any]:
        phases = self.phases_of(rid)
        if phase not in phases:
            raise HomeAssistantError(f"Rhythm {rid} has no phase {phase}")
        return phases[phase]

    @staticmethod
    def _end_from(
        now: datetime, phase: dict[str, Any], duration: int | None, until: datetime | None, open_end: bool
    ) -> datetime | None:
        if open_end:
            return None
        if until is not None:
            return until if until > now else until + timedelta(days=1)
        if duration is not None:
            return now + timedelta(minutes=duration)
        if phase.get("duration"):
            return now + timedelta(minutes=phase["duration"])
        return None

    def _next_planned(self, rid: str) -> datetime | None:
        """When the plan's next phase begins, for a phase set by hand."""
        # Worked out anew: the last evaluation may be from the beginning of a wait.
        evaluation = self.evaluate(rid)
        waiting = evaluation.waiting
        if waiting is None:
            return (evaluation.plan_now or evaluation.current).get("end")
        # The phase after the waiting one is due already, so the one after that counts.
        index = next(i for i, seg in enumerate(evaluation.timeline) if seg is waiting)
        due = evaluation.timeline[index + 1]
        return due.end if due.start <= evaluation.now else due.start

    @callback
    def start_phase(
        self,
        rid: str,
        phase: str,
        duration: int | None = None,
        until: datetime | None = None,
        open_end: bool = False,
        kind: str = SOURCE_SPECIAL,
    ) -> None:
        """Lay a phase over the plan."""
        definition = self._check_phase(rid, phase)
        now = dt_util.utcnow().replace(second=0, microsecond=0)
        if kind == SOURCE_MANUAL and duration is None and until is None and not open_end:
            # By hand without an end: until the plan's next phase.
            end = self._next_planned(rid)
        else:
            end = self._end_from(now, definition, duration, until, open_end)
        logged = self._runtime(rid).get("logged")
        self._runtime(rid)["override"] = {
            "phase": phase,
            "kind": kind,
            "start": now.isoformat(),
            "end": end.isoformat() if isinstance(end, datetime) else None,
        }
        self._save()
        self.refresh(rid)
        if logged == phase:
            self._record(LOG_END, rid, phase=self._phase_name(phase), until=end)

    @callback
    def update_override(
        self, rid: str, duration: int | None = None, until: datetime | None = None, open_end: bool = False
    ) -> None:
        """Change the end of the phase that lies over the plan."""
        runtime = self._runtime(rid)
        override = runtime.get("override")
        if not override:
            raise HomeAssistantError("No phase lies over the plan")
        definition = self.config["phases"].get(override["phase"], {})
        now = dt_util.utcnow().replace(second=0, microsecond=0)
        if duration is not None:
            end: datetime | None = datetime.fromisoformat(override["start"]) + timedelta(minutes=duration)
            if end is not None and end <= now:
                end = now + timedelta(minutes=duration)
        else:
            end = self._end_from(now, definition, None, until, open_end)
        override["end"] = end.isoformat() if end else None
        self._record(LOG_END, rid, phase=self._phase_name(override["phase"]), until=end)
        self._save()
        self.refresh(rid)

    @callback
    def resume(self, rid: str) -> None:
        """Return to the plan."""
        runtime = self._runtime(rid)
        override, runtime["override"] = runtime.get("override"), None
        self._save()
        self.refresh(rid)
        current = self.current(rid).current
        if override and override["phase"] == current["phase"]:
            self._record(LOG_END, rid, phase=self._phase_name(current["phase"]), until=current["end"])

    def _adjustments(self, rid: str, evaluation: engine.Evaluation, now: datetime) -> tuple[set[str], set[str]]:
        """Short-term changes of the running day: dates with changed entries, early confirmations."""
        dates = {now.date().isoformat()}
        current = evaluation.current or {}
        if current.get("date"):
            dates.add(str(current["date"]))
        days = self.rhythm(rid).get("days", {})
        changed = {d for d in dates if days.get(d, {}).get("entries")}
        confirmed = self._runtime(rid)["confirmed"]
        early = {
            seg.key
            for seg in evaluation.timeline
            if seg.key in confirmed
            and seg.date is not None
            and seg.date.isoformat() in dates
            and seg.planned_end is not None
            and seg.planned_end > now
        }
        return changed, early

    def _restore_phase(self, rid: str, evaluation: engine.Evaluation, now: datetime) -> str | None:
        """The phase that would run after restore(), or None when there is nothing to restore."""
        changed, early = self._adjustments(rid, evaluation, now)
        if not changed and not early:
            return None
        rhythm = copy.deepcopy(self.rhythm(rid))
        for day in changed:
            rhythm["days"][day]["entries"] = {}
        runtime = copy.deepcopy(self._runtime(rid))
        runtime["override"] = None
        for key in early:
            runtime["confirmed"].pop(key, None)
            runtime["snoozed"].pop(key, None)
        tz = dt_util.get_default_time_zone()
        result = engine.evaluate(rhythm, self.config["phases"], runtime, now, tz, self._sun)
        return (result.current or {}).get("phase")

    @callback
    def restore(self, rid: str) -> None:
        """Undo the short-term changes of the running day: shifted entries and early confirmations."""
        now = dt_util.now()
        changed, early = self._adjustments(rid, self.current(rid), now)
        days = self.rhythm(rid).get("days", {})
        runtime = self._runtime(rid)
        self._shifted.pop(rid, None)
        # Kept in memory for "undo" in the card.
        self._restored[rid] = {
            "entries": {day: copy.deepcopy(days[day]["entries"]) for day in changed},
            "confirmed": {key: runtime["confirmed"][key] for key in early},
            "snoozed": {key: runtime["snoozed"][key] for key in early if key in runtime["snoozed"]},
        }
        for day in changed:
            days[day]["entries"] = {}
            if not days[day].get("routine"):
                days.pop(day)
        for key in early:
            runtime["confirmed"].pop(key, None)
            runtime["snoozed"].pop(key, None)
        self._record(LOG_DAY, rid, detail="restore")
        self._after_day_change(rid)

    @callback
    def undo_restore(self, rid: str) -> None:
        """Put back what the last restore() removed."""
        undo = self._restored.pop(rid, None)
        if undo is None:
            raise HomeAssistantError("Nothing to undo")
        for day, entries in undo["entries"].items():
            self._day(rid, date.fromisoformat(day))["entries"].update(entries)
        runtime = self._runtime(rid)
        runtime["confirmed"].update(undo["confirmed"])
        runtime["snoozed"].update(undo["snoozed"])
        self._record(LOG_DAY, rid, detail="undo")
        self._after_day_change(rid)

    @callback
    def confirm(self, rid: str) -> None:
        """Confirm the phase that waits for it (or end a running one that needs a confirmation)."""
        evaluation = self.current(rid)
        now = dt_util.utcnow().replace(second=0, microsecond=0)
        target = evaluation.waiting
        if target is None:
            for seg in evaluation.timeline:
                if seg.contains(now) and not seg.base and self.config["phases"].get(seg.phase, {}).get("confirm"):
                    target = seg
                    break
        if target is None or target.key is None:
            raise HomeAssistantError("Nothing waits for a confirmation")
        runtime = self._runtime(rid)
        runtime["confirmed"][target.key] = now.isoformat()
        runtime["snoozed"].pop(target.key, None)
        self._prune_runtime(rid)
        self._record(LOG_CONFIRM, rid, phase=self._phase_name(target.phase))
        self._save()
        self.refresh(rid)

    @callback
    def snooze(self, rid: str, minutes: int | None = None) -> None:
        """Snooze the phase that waits for a confirmation."""
        evaluation = self.current(rid)
        target = evaluation.waiting
        if target is None or target.key is None:
            raise HomeAssistantError("Nothing waits for a confirmation")
        phase = self.config["phases"].get(target.phase, {})
        if not phase.get("snooze"):
            raise HomeAssistantError("This phase cannot be snoozed")
        minutes = minutes or phase.get("snooze_minutes", 9)
        until = dt_util.utcnow().replace(second=0, microsecond=0) + timedelta(minutes=minutes)
        self._runtime(rid)["snoozed"][target.key] = until.isoformat()
        self._record(LOG_SNOOZE, rid, phase=self._phase_name(target.phase), until=until)
        self._save()
        self.refresh(rid)

    def _prune_runtime(self, rid: str) -> None:
        keep = (dt_util.now().date() - timedelta(days=KEEP_DAYS)).isoformat()
        runtime = self._runtime(rid)
        for bucket in ("confirmed", "snoozed"):
            runtime[bucket] = {k: v for k, v in runtime[bucket].items() if k.split(":")[0] >= keep}

    # Day changes

    def _day_items(self, rid: str, day: date) -> list[engine.Segment]:
        tz = dt_util.get_default_time_zone()
        return engine.plan_day(self.rhythm(rid), day, tz, self._sun)

    def _day(self, rid: str, day: date) -> dict[str, Any]:
        rhythm = self.rhythm(rid)
        return rhythm.setdefault("days", {}).setdefault(day.isoformat(), {"routine": None, "entries": {}})

    @staticmethod
    def _set_time(changes: dict[str, Any], key: str, day: date, moment: datetime) -> None:
        """Keep a changed time with the day it lies on, so that it may cross midnight."""
        local = dt_util.as_local(moment)
        offset = (local.date() - day).days
        if not -1 <= offset <= 2:
            raise HomeAssistantError("An entry can only be shifted by about a day")
        changes[key] = local.strftime("%H:%M")
        changes[f"{key}_day"] = offset

    @staticmethod
    def _shift_moment(value: datetime | str | None, day: date, after: datetime | None = None) -> datetime | None:
        """Accept a moment, or HH:MM on the entry's date (for an end: the first one after the start)."""
        if value is None or isinstance(value, datetime):
            return value
        try:
            text = hm(value)
        except vol.Invalid as err:
            raise HomeAssistantError(str(err)) from err
        tz = dt_util.get_default_time_zone()
        moment = engine.at(day, text, tz)
        if after is not None and moment <= after:
            moment = engine.at(day + timedelta(days=1), text, tz)
        return moment

    @callback
    def shift(
        self,
        rid: str,
        day: date,
        entry: str,
        start: datetime | str | None = None,
        end: datetime | str | None = None,
        following: bool = False,
        also: list[dict[str, Any]] | None = None,
    ) -> None:
        """Change the start or end of an entry on one date, with the later entries or the given neighbours.

        `also` holds the neighbours as {date, entry, start, end}. All changes are made together or not at all.
        """
        days = self.rhythm(rid).setdefault("days", {})
        before = copy.deepcopy(days)
        dates = {day, *(item["date"] for item in also or [])}
        important = self._important(rid, dates)
        try:
            self._shift(rid, day, entry, start, end, following)
            for item in also or []:
                other = item["date"]
                if not any(s.entry == item["entry"] for s in self._day_items(rid, other)):
                    continue
                changes = self._day(rid, other)["entries"].setdefault(item["entry"], {})
                for key in ("start", "end"):
                    if item.get(key) is not None:
                        self._set_time(changes, key, other, item[key])
            if lost := important.keys() - self._important(rid, dates).keys():
                name = important[lost.pop()]
                german = self.hass.config.language.lower().startswith("de")
                raise HomeAssistantError(f"{name} würde dadurch entfallen" if german else f"{name} would be left out")
        except HomeAssistantError:
            self.rhythm(rid)["days"] = before
            raise
        touched = {k for k in {*before, *days} if before.get(k) != days.get(k)}
        self._shifted[rid] = {k: before.get(k) for k in touched}
        moved = next(s for s in self._day_items(rid, day) if s.entry == entry)
        self._record(
            LOG_DAY,
            rid,
            detail="shift",
            date=day,
            phase=self._phase_name(moved.phase),
            start=moved.start,
            end=moved.end,
        )
        self._after_day_change(rid)

    def _important(self, rid: str, dates: set[date]) -> dict[str | None, str]:
        """Names of the important entries on some dates, such as the alarm."""
        phases = self.config["phases"]
        return {
            seg.key: phases[seg.phase]["name"]
            for day in dates
            for seg in self._day_items(rid, day)
            if phases.get(seg.phase, {}).get("important")
        }

    def _shift(
        self,
        rid: str,
        day: date,
        entry: str,
        start: datetime | str | None,
        end: datetime | str | None,
        following: bool,
    ) -> None:
        items = self._day_items(rid, day)
        item = next((s for s in items if s.entry == entry), None)
        if item is None:
            raise HomeAssistantError(f"No entry {entry} on {day}")
        new_start = self._shift_moment(start, day)
        new_end = self._shift_moment(end, day, new_start or item.start)
        changes = self._day(rid, day)["entries"].setdefault(entry, {})
        if new_start is not None:
            self._set_time(changes, "start", day, new_start)
        if new_end is not None:
            self._set_time(changes, "end", day, new_end)
        if not any(s.entry == entry for s in self._day_items(rid, day)):
            raise HomeAssistantError("The end has to be after the start")
        delta = timedelta(0)
        if new_end is not None and item.end is not None:
            delta = new_end - item.end
        elif new_start is not None:
            delta = new_start - item.start
        if not following or not delta:
            return
        reference = item.end or item.start
        for other in items:
            if other.entry is None or other.entry == entry or other.start < reference:
                continue
            other_changes = self._day(rid, day)["entries"].setdefault(other.entry, {})
            self._set_time(other_changes, "start", day, other.start + delta)
            if other.end is not None:
                self._set_time(other_changes, "end", day, other.end + delta)

    @callback
    def undo_shift(self, rid: str) -> None:
        """Take back the last shift."""
        undo = self._shifted.pop(rid, None)
        if undo is None:
            raise HomeAssistantError("Nothing to undo")
        days = self.rhythm(rid).setdefault("days", {})
        for day, content in undo.items():
            if content is None:
                days.pop(day, None)
            else:
                days[day] = content
        self._record(LOG_DAY, rid, detail="undo")
        self._after_day_change(rid)

    @callback
    def move(self, rid: str, day: date, entry: str, delta: int) -> None:
        """Move an entry on one date, keeping its length."""
        item = next((s for s in self._day_items(rid, day) if s.entry == entry), None)
        if item is None:
            raise HomeAssistantError(f"No entry {entry} on {day}")
        by = timedelta(minutes=delta)
        self.shift(rid, day, entry, item.start + by, item.end + by if item.end is not None else None)

    @callback
    def reset_day(self, rid: str, day: date) -> None:
        """Drop all changes of a date."""
        self._shifted.pop(rid, None)
        self.rhythm(rid).get("days", {}).pop(day.isoformat(), None)
        self._record(LOG_DAY, rid, detail="reset", date=day)
        self._after_day_change(rid)

    @callback
    def set_routine(self, rid: str, day: date, routine: str | None) -> None:
        """Use another routine on a date, or the week plan's again."""
        rhythm = self.rhythm(rid)
        if routine is not None and routine not in rhythm["routines"]:
            raise HomeAssistantError(f"Unknown routine {routine}")
        self._shifted.pop(rid, None)
        self._day(rid, day)["routine"] = routine
        name = rhythm["routines"][routine]["name"] if routine is not None else None
        self._record(LOG_DAY, rid, detail="routine", date=day, routine=name)
        self._after_day_change(rid)

    def _after_day_change(self, rid: str) -> None:
        keep = (dt_util.now().date() - timedelta(days=KEEP_DAYS)).isoformat()
        prune_days(self.rhythm(rid), keep)
        self._save()
        self.refresh(rid)

    # Whole configuration (Maestro page)

    def export_config(self) -> dict[str, Any]:
        """Return a copy of the configuration with its revision."""
        config = copy.deepcopy(self.config)
        config["revision"] = self.revision
        return config

    @property
    def revision(self) -> str:
        """Return a fingerprint of the configuration, to notice changes made elsewhere in the meantime."""
        data = {k: self.config[k] for k in ("phases", "rhythms")}
        return hashlib.sha256(json.dumps(data, sort_keys=True).encode()).hexdigest()[:16]

    async def async_set_config(self, data: dict[str, Any], user_id: str | None = None) -> None:
        """Replace the configuration from the Maestro page."""
        config = validate_config(copy.deepcopy(data))
        old_rhythms = set(self.config["rhythms"])
        new_rhythms = set(config["rhythms"])
        old = self.config
        self.config = {**config, "settings": {}}
        self._shifted.clear()
        for rid in new_rhythms:
            self._runtime(rid)
            override = self.runtime[rid].get("override")
            if override and override["phase"] not in config["rhythms"][rid]["phases"]:
                self.runtime[rid]["override"] = None
        # Listeners may ask about any rhythm from now on, and must not hear of phases that are gone.
        self.evaluations.clear()
        for rid in old_rhythms - new_rhythms:
            await self._async_remove_rhythm(rid)
        self._save()
        self._update_devices()
        for factory, add in self._factories:
            entities: list[Any] = []
            for rid in new_rhythms - old_rhythms:
                entities.extend(factory(rid))
            if entities:
                add(entities)
        with self.acting(user_id):
            self._record_config(old)
            for rid in new_rhythms:
                self.refresh(rid)

    def _record_config(self, old: dict[str, Any]) -> None:
        """Log what was changed on the Maestro page: that it was, not the values."""
        if old["phases"] != self.config["phases"]:
            self._record(LOG_CONFIG, detail="phases")
        before, after = old["rhythms"], self.config["rhythms"]
        for rid in before.keys() - after.keys():
            self._record(LOG_CONFIG, rid, detail="removed", name=before[rid]["name"], person=before[rid].get("person"))
        for rid, rhythm in after.items():
            if rid not in before:
                self._record(LOG_CONFIG, rid, detail="added")
                continue
            if any(rhythm.get(k) != before[rid].get(k) for k in {*rhythm, *before[rid]} - {"days"}):
                self._record(LOG_CONFIG, rid, detail="rhythm")
            if (rhythm.get("days") or {}) != (before[rid].get("days") or {}):
                self._record(LOG_CONFIG, rid, detail="days")

    async def _async_remove_rhythm(self, rid: str) -> None:
        if (cancel := self._timers.pop(rid, None)) is not None:
            cancel()
        self.runtime.pop(rid, None)
        self.evaluations.pop(rid, None)
        self._last.pop(rid, None)
        self._notify(rid)
        self._listeners.pop(rid, None)
        registry = dr.async_get(self.hass)
        device = registry.async_get_device_by_identifier(self.device_identifier(rid), self.entry.entry_id)
        if device is not None:
            registry.async_update_device(device.id, remove_config_entry_id=self.entry.entry_id)

    def _update_devices(self) -> None:
        registry = dr.async_get(self.hass)
        for rid, rhythm in self.config["rhythms"].items():
            device = registry.async_get_device_by_identifier(self.device_identifier(rid), self.entry.entry_id)
            if device is not None and device.name != rhythm["name"]:
                registry.async_update_device(device.id, name=rhythm["name"])
