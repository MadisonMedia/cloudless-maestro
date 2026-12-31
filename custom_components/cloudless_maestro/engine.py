"""Which phase applies when. Pure calculation: no Home Assistant state, the sun comes in as a function.

All moments are kept in UTC: comparing two local times of the same zone goes wrong in the doubled hour of autumn.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field, replace
from datetime import UTC, date, datetime, timedelta, tzinfo
from typing import Any

from .const import (
    SOURCE_BASE,
    SOURCE_PLAN,
    STATUS_DONE,
    STATUS_PLANNED,
    STATUS_RUNNING,
    STATUS_SNOOZED,
    STATUS_WAITING,
)

SunFn = Callable[[str, date], datetime | None]


@dataclass
class Segment:
    """A stretch of time with one phase."""

    phase: str
    start: datetime
    end: datetime | None
    entry: str | None = None
    date: date | None = None
    routine: str | None = None
    base: bool = False
    sun_start: bool = False
    sun_end: bool = False
    changed: bool = False
    status: str = STATUS_PLANNED
    planned_end: datetime | None = None
    open_end: bool = False
    snoozed_until: datetime | None = None

    @property
    def key(self) -> str | None:
        """Key under which confirmations and snoozes of this entry are kept."""
        if self.entry is None or self.date is None:
            return None
        return f"{self.date.isoformat()}:{self.entry}"

    def contains(self, moment: datetime) -> bool:
        """Return whether the moment lies in this segment."""
        if self.start > moment:
            return False
        return self.open_end or (self.end is not None and moment < self.end)


@dataclass
class Evaluation:
    """Everything that applies at one moment."""

    now: datetime
    timeline: list[Segment]
    current: dict[str, Any]
    next: dict[str, Any] | None
    plan_now: dict[str, Any] | None
    override: dict[str, Any] | None
    override_expired: bool
    next_change: datetime | None
    waiting: Segment | None = None
    extra: dict[str, Any] = field(default_factory=dict)


def at(day: date, text: str, tz: tzinfo) -> datetime:
    """Return the moment of a time of day (HH:MM) on a date."""
    h, m = text.split(":")
    return datetime(day.year, day.month, day.day, int(h), int(m), tzinfo=tz).astimezone(UTC)


def resolve(spec: dict[str, Any], day: date, tz: tzinfo, sun: SunFn) -> tuple[datetime | None, bool]:
    """Return the moment a time spec stands for on a date, and whether it follows the sun."""
    kind = spec.get("type")
    if kind == "time":
        return at(day, spec["time"], tz), False
    if kind in ("sunrise", "sunset"):
        event = sun(kind, day)
        if event is None:
            fallback = spec.get("earliest") or spec.get("latest")
            return (at(day, fallback, tz) if fallback else None), True
        moment = (event.astimezone(UTC) + timedelta(minutes=spec.get("offset") or 0)).replace(second=0, microsecond=0)
        if spec.get("earliest"):
            moment = max(moment, at(day, spec["earliest"], tz))
        if spec.get("latest"):
            moment = min(moment, at(day, spec["latest"], tz))
        return moment, True
    return None, False


def routine_of(rhythm: dict[str, Any], day: date) -> str | None:
    """Return the routine that applies on a date."""
    changes = rhythm.get("days", {}).get(day.isoformat(), {})
    return changes.get("routine") or rhythm["week"][day.weekday()]


def _times(
    entry: dict[str, Any], change: dict[str, Any], day: date, tz: tzinfo, sun: SunFn
) -> tuple[datetime | None, datetime | None, bool, bool]:
    """Return start and end of an entry on a date, and whether they follow the sun.

    A changed time may carry the day it lies on, counted from the entry's date (`start_day`, `end_day`). Without it,
    an end before the start lies on the following day.
    """
    exact = "start_day" in change or "end_day" in change
    planned_start, sun_start = resolve(entry["start"], day, tz, sun)
    start = planned_start
    if "start" in change:
        start, sun_start = at(day + timedelta(days=change.get("start_day", 0)), change["start"], tz), False
    if start is None:
        return None, None, False, False
    if "end" in change:
        end: datetime | None = at(day + timedelta(days=change.get("end_day", 0)), change["end"], tz)
        sun_end = False
        if "end_day" not in change and end is not None and end <= start:
            end = at(day + timedelta(days=1), change["end"], tz)
        return start, end, sun_start, sun_end
    spec = entry.get("end") or {"type": "next"}
    end, sun_end = resolve(spec, day, tz, sun)
    reference = planned_start if exact and planned_start is not None else start
    if end is not None and end <= reference:
        end, sun_end = resolve(spec, day + timedelta(days=1), tz, sun)
    return start, end, sun_start, sun_end


def plan_day(rhythm: dict[str, Any], day: date, tz: tzinfo, sun: SunFn) -> list[Segment]:
    """Return a date's entries with their moments. Entries that end with the next one have no end yet."""
    routine_id = routine_of(rhythm, day)
    routine = rhythm.get("routines", {}).get(routine_id) if routine_id else None
    if routine is None:
        return []
    changes = rhythm.get("days", {}).get(day.isoformat(), {}).get("entries", {})
    segments: list[Segment] = []
    for entry in routine["entries"]:
        change = changes.get(entry["id"], {})
        if change.get("removed"):
            continue
        start, end, sun_start, sun_end = _times(entry, change, day, tz, sun)
        if start is None or (end is not None and end <= start):
            # No sun on that date, or a shifted neighbour left no room for this entry.
            continue
        segments.append(
            Segment(
                phase=entry["phase"],
                start=start,
                end=end,
                entry=entry["id"],
                date=day,
                routine=routine_id,
                sun_start=sun_start,
                sun_end=sun_end,
                changed=bool(change),
            )
        )
    segments.sort(key=lambda s: s.start)
    return segments


def paint(items: list[Segment]) -> list[Segment]:
    """Lay the entries over each other: the later start wins, an earlier entry continues after a shorter one."""
    out: list[Segment] = []
    for item in sorted(items, key=lambda s: s.start):
        if item.end is None or item.end <= item.start:
            continue
        kept: list[Segment] = []
        for seg in out:
            assert seg.end is not None
            if seg.end <= item.start or seg.start >= item.end:
                kept.append(seg)
                continue
            if seg.start < item.start:
                kept.append(replace(seg, end=item.start))
            if seg.end > item.end:
                kept.append(replace(seg, start=item.end))
        kept.append(item)
        kept.sort(key=lambda s: s.start)
        out = kept
    return out


def fill(segments: list[Segment], base: str, start: datetime, end: datetime) -> list[Segment]:
    """Fill the gaps between segments with the base phase."""
    out: list[Segment] = []
    cursor = start
    for seg in segments:
        assert seg.end is not None
        if seg.end <= start or seg.start >= end:
            continue
        if seg.start > cursor:
            out.append(Segment(phase=base, start=cursor, end=seg.start, base=True))
        out.append(seg)
        cursor = max(cursor, seg.end)
    if cursor < end:
        out.append(Segment(phase=base, start=cursor, end=end, base=True))
    return out


def raw_timeline(
    rhythm: dict[str, Any], first: date, last: date, tz: tzinfo, sun: SunFn, until: datetime
) -> list[Segment]:
    """Plan entries from the first to the last date, painted and filled with the base phase up to a moment."""
    items: list[Segment] = []
    day = first
    while day <= last:
        items.extend(plan_day(rhythm, day, tz, sun))
        day += timedelta(days=1)
    items.sort(key=lambda s: s.start)
    for i, item in enumerate(items):
        if item.end is None:
            later = next((o.start for o in items[i + 1 :] if o.start > item.start), None)
            item.end = later if later is not None else max(until, item.start + timedelta(minutes=1))
    begin = at(first, "00:00", tz)
    return fill(paint(items), rhythm["base"], begin, until)


def apply_confirmations(
    segments: list[Segment], phases: dict[str, Any], runtime: dict[str, Any], now: datetime
) -> Segment | None:
    """Hold phases that need a confirmation at their end. Return the one waiting right now, if any."""
    confirmed: dict[str, str] = runtime.get("confirmed", {})
    snoozed: dict[str, str] = runtime.get("snoozed", {})
    waiting: Segment | None = None
    i = 0
    while i < len(segments):
        seg = segments[i]
        phase = phases.get(seg.phase, {})
        key = seg.key
        if seg.base or key is None or not phase.get("confirm") or seg.end is None:
            i += 1
            continue
        planned = seg.end
        if any(other.key == key for other in segments[i + 1 :]):
            # A shorter phase lies within this entry: it goes on afterwards and waits only at its very end.
            if key in confirmed and datetime.fromisoformat(confirmed[key]) < planned:
                until = max(datetime.fromisoformat(confirmed[key]), seg.start)
                seg.end = until
                segments[i + 1].start = until
            i += 1
            continue
        seg.planned_end = planned
        if key in confirmed:
            until = max(datetime.fromisoformat(confirmed[key]), seg.start)
        elif planned <= now:
            limit = planned + timedelta(minutes=phase.get("max_wait", 120))
            if now >= limit:
                until = limit
            else:
                until = now
                seg.open_end = True
                waiting = seg
                snooze = snoozed.get(key)
                if snooze and datetime.fromisoformat(snooze) > now:
                    seg.snoozed_until = datetime.fromisoformat(snooze)
        else:
            i += 1
            continue
        seg.end = until
        if until > planned:
            # Later entries wait: whatever would have ended before is skipped, the rest starts late.
            j = i + 1
            while j < len(segments):
                other = segments[j]
                assert other.end is not None
                if other.start >= until:
                    break
                if other.end <= until:
                    segments.pop(j)
                    continue
                other.start = until
                j += 1
        elif until < planned and i + 1 < len(segments) and segments[i + 1].start == planned:
            # Confirmed early: the next phase starts now.
            segments[i + 1].start = until
        i += 1
    segments[:] = [s for s in segments if s.open_end or s.end is None or s.end > s.start]
    return waiting


def first_important_after(segments: list[Segment], phases: dict[str, Any], after: datetime) -> Segment | None:
    """Return the first planned important phase that starts after a moment."""
    for seg in segments:
        if seg.start > after and not seg.base and phases.get(seg.phase, {}).get("important"):
            return seg
    return None


def segment_at(segments: list[Segment], moment: datetime) -> Segment | None:
    """Return the segment a moment lies in."""
    for seg in segments:
        if seg.contains(moment):
            return seg
    return None


def evaluate(
    rhythm: dict[str, Any],
    phases: dict[str, Any],
    runtime: dict[str, Any],
    now: datetime,
    tz: tzinfo,
    sun: SunFn,
) -> Evaluation:
    """Work out what applies now, what comes next, and when that changes."""
    now = now.astimezone(UTC)
    today = now.astimezone(tz).date()
    first = today - timedelta(days=1)
    last = today + timedelta(days=3)
    until = at(last, "00:00", tz)
    segments = raw_timeline(rhythm, first, last, tz, sun, until)
    waiting = apply_confirmations(segments, phases, runtime, now)

    for seg in segments:
        if seg is waiting:
            seg.status = STATUS_SNOOZED if seg.snoozed_until else STATUS_WAITING
        elif waiting is None and seg.contains(now):
            seg.status = STATUS_RUNNING
        elif seg.end is not None and seg.end <= now:
            seg.status = STATUS_DONE
        else:
            seg.status = STATUS_PLANNED

    plan_seg = waiting or segment_at(segments, now)
    assert plan_seg is not None
    candidates: list[datetime] = []
    if plan_seg.end is not None and not plan_seg.open_end:
        candidates.append(plan_seg.end)
    if waiting is not None:
        phase = phases.get(waiting.phase, {})
        assert waiting.planned_end is not None
        candidates.append(waiting.planned_end + timedelta(minutes=phase.get("max_wait", 120)))
        if waiting.snoozed_until:
            candidates.append(waiting.snoozed_until)

    override: dict[str, Any] | None = None
    expired = False
    raw = runtime.get("override")
    if raw:
        start = datetime.fromisoformat(raw["start"])
        end = datetime.fromisoformat(raw["end"]) if raw.get("end") else None
        cap = first_important_after(segments, phases, start)
        effective = end
        if cap is not None and (effective is None or cap.start < effective):
            effective = cap.start
        if effective is not None and now >= effective:
            expired = True
        elif start <= now:
            override = {
                "phase": raw["phase"],
                "kind": raw.get("kind", "special"),
                "start": start,
                "end": effective,
                "planned_end": end,
                "capped_by": {"phase": cap.phase, "start": cap.start} if cap is not None else None,
            }
            if effective is not None:
                candidates.append(effective)
        else:
            candidates.append(start)

    if override is not None:
        current = {
            "phase": override["phase"],
            "source": override["kind"],
            "status": STATUS_RUNNING,
            "start": override["start"],
            "end": override["end"],
            "planned_end": override["planned_end"],
            "snoozed_until": None,
            "entry": None,
            "date": None,
        }
        plan_now = {"phase": plan_seg.phase, "end": None if plan_seg.open_end else plan_seg.end}
        nxt = None
        if override["end"] is not None:
            after = segment_at(segments, override["end"])
            if after is not None:
                nxt = {"phase": after.phase, "start": override["end"], "after_confirm": False}
    else:
        current = {
            "phase": plan_seg.phase,
            "source": SOURCE_BASE if plan_seg.base else SOURCE_PLAN,
            "status": plan_seg.status,
            "start": plan_seg.start,
            "end": None if plan_seg.open_end else plan_seg.end,
            "planned_end": plan_seg.planned_end or plan_seg.end,
            "snoozed_until": plan_seg.snoozed_until,
            "entry": plan_seg.entry,
            "date": plan_seg.date,
        }
        plan_now = None
        nxt = None
        needs_confirm = bool(phases.get(plan_seg.phase, {}).get("confirm")) and not plan_seg.base
        index = segments.index(plan_seg)
        for seg in segments[index + 1 :]:
            if seg.phase != plan_seg.phase:
                nxt = {
                    "phase": seg.phase,
                    "start": None if plan_seg.open_end else seg.start,
                    "after_confirm": needs_confirm,
                }
                break

    midnight = at(today + timedelta(days=1), "00:00", tz)
    candidates.append(midnight)
    future = [c for c in candidates if c > now]
    return Evaluation(
        now=now,
        timeline=segments,
        current=current,
        next=nxt,
        plan_now=plan_now,
        override=override,
        override_expired=expired,
        next_change=min(future) if future else None,
        waiting=waiting,
    )


def day_plans(rhythm: dict[str, Any], start: date, days: int, tz: tzinfo, sun: SunFn) -> list[dict[str, Any]]:
    """Return the planned entries of a run of dates, for the calendar."""
    first = start - timedelta(days=1)
    last = start + timedelta(days=days + 1)
    until = at(last, "00:00", tz)
    segments = raw_timeline(rhythm, first, last, tz, sun, until)
    out = []
    for offset in range(days):
        day = start + timedelta(days=offset)
        routine_id = routine_of(rhythm, day)
        routine = rhythm.get("routines", {}).get(routine_id) if routine_id else None
        items = [
            {
                "phase": s.phase,
                "start": s.start.astimezone(tz).isoformat(),
                "end": s.end.astimezone(tz).isoformat() if s.end else None,
                "entry": s.entry,
                "changed": s.changed,
                "sun_start": s.sun_start,
                "sun_end": s.sun_end,
            }
            for s in segments
            if not s.base and s.date == day
        ]
        out.append(
            {
                "date": day.isoformat(),
                "weekday": day.weekday(),
                "routine": {"id": routine_id, "name": routine["name"]} if routine else None,
                "changed": day.isoformat() in rhythm.get("days", {}),
                "items": items,
            }
        )
    return out
