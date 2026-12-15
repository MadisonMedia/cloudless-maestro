"""The calculation: plan, sun, overlaps, base phase, confirmations, overrides, day changes."""

from __future__ import annotations

import copy
from datetime import date, timedelta
from typing import Any

import pytest

from custom_components.cloudless_maestro import engine
from custom_components.cloudless_maestro.defaults import default_config
from custom_components.cloudless_maestro.model import validate_config

from .conftest import TZ, fake_sun, local


@pytest.fixture
def config() -> dict[str, Any]:
    """German example configuration (Monday to Friday Werktag)."""
    return validate_config(default_config("de"))


def rhythm_of(config: dict[str, Any]) -> dict[str, Any]:
    return next(iter(config["rhythms"].values()))


def run(config: dict[str, Any], now, runtime: dict[str, Any] | None = None) -> engine.Evaluation:
    return engine.evaluate(
        rhythm_of(config), config["phases"], runtime or {"confirmed": {}, "snoozed": {}}, now, TZ, fake_sun
    )


def test_normal_day(config) -> None:
    """Monday 09:16: morning until 11:30, then midday."""
    ev = run(config, local(2026, 12, 14, 9, 16))
    assert ev.current["phase"] == "morgen"
    assert ev.current["source"] == "plan"
    assert ev.current["end"] == local(2026, 12, 14, 11, 30)
    assert ev.next == {"phase": "mittag", "start": local(2026, 12, 14, 11, 30), "after_confirm": False}
    assert ev.next_change == local(2026, 12, 14, 11, 30)


def test_sun_and_next(config) -> None:
    """The afternoon runs until the evening starts at sunset."""
    ev = run(config, local(2026, 12, 14, 15, 0))
    assert ev.current["phase"] == "nachmittag"
    assert ev.current["end"] == local(2026, 12, 14, 16, 24)
    evening = next(s for s in ev.timeline if s.phase == "abend" and s.date == date(2026, 12, 14))
    assert evening.sun_start
    assert evening.start == local(2026, 12, 14, 16, 24)


def test_base_fills_the_night(config) -> None:
    """Bedtime confirmed on time: falling asleep until 23:30, then the night until the alarm."""
    runtime = {"confirmed": {"2026-12-14:e6": local(2026, 12, 14, 23, 0).isoformat()}, "snoozed": {}}
    ev = run(config, local(2026, 12, 15, 3, 0), runtime)
    assert ev.current["phase"] == "nacht"
    assert ev.current["source"] == "base"
    assert ev.current["start"] == local(2026, 12, 14, 23, 30)
    assert ev.current["end"] == local(2026, 12, 15, 6, 30)


def test_unconfirmed_bedtime_waits_up_to_max_wait(config) -> None:
    """Nobody confirmed bedtime: it waits 120 minutes, falling asleep is skipped, the night starts at 01:00."""
    ev = run(config, local(2026, 12, 15, 3, 0))
    assert ev.current["phase"] == "nacht"
    assert ev.current["start"] == local(2026, 12, 15, 1, 0)
    assert not any(s.phase == "einschlafen" and s.date == date(2026, 12, 14) for s in ev.timeline)


def test_alarm_waits_for_confirmation(config) -> None:
    """07:04: the alarm has reached its end and waits; the morning starts only after it."""
    ev = run(config, local(2026, 12, 14, 7, 4))
    assert ev.current["phase"] == "wecker"
    assert ev.current["status"] == "waiting"
    assert ev.current["end"] is None
    assert ev.current["planned_end"] == local(2026, 12, 14, 7, 0)
    assert ev.next == {"phase": "morgen", "start": None, "after_confirm": True}
    morning = next(s for s in ev.timeline if s.phase == "morgen" and s.date == date(2026, 12, 14))
    assert morning.start == local(2026, 12, 14, 7, 4)
    assert morning.status == "planned"
    # The wait ends at the latest after max_wait (60 min).
    assert ev.next_change == local(2026, 12, 14, 8, 0)


def test_confirmed_late(config) -> None:
    runtime = {"confirmed": {"2026-12-14:e1": local(2026, 12, 14, 7, 5).isoformat()}, "snoozed": {}}
    ev = run(config, local(2026, 12, 14, 7, 10), runtime)
    assert ev.current["phase"] == "morgen"
    assert ev.current["start"] == local(2026, 12, 14, 7, 5)


def test_confirmed_early(config) -> None:
    runtime = {"confirmed": {"2026-12-14:e1": local(2026, 12, 14, 6, 45).isoformat()}, "snoozed": {}}
    ev = run(config, local(2026, 12, 14, 6, 50), runtime)
    assert ev.current["phase"] == "morgen"
    assert ev.current["start"] == local(2026, 12, 14, 6, 45)


def test_wait_ends_after_max_wait(config) -> None:
    ev = run(config, local(2026, 12, 14, 8, 1))
    assert ev.current["phase"] == "morgen"
    assert ev.current["start"] == local(2026, 12, 14, 8, 0)


def test_snoozed(config) -> None:
    runtime = {"confirmed": {}, "snoozed": {"2026-12-14:e1": local(2026, 12, 14, 7, 13).isoformat()}}
    ev = run(config, local(2026, 12, 14, 7, 4), runtime)
    assert ev.current["status"] == "snoozed"
    assert ev.current["snoozed_until"] == local(2026, 12, 14, 7, 13)
    assert local(2026, 12, 14, 7, 13) == ev.next_change


def test_open_party_ends_at_alarm(config) -> None:
    """An open party does not switch off the alarm: it ends where the important alarm starts."""
    runtime = {
        "confirmed": {},
        "snoozed": {},
        "override": {"phase": "party", "kind": "special", "start": local(2026, 12, 14, 23, 0).isoformat(), "end": None},
    }
    ev = run(config, local(2026, 12, 15, 1, 0), runtime)
    assert ev.current["phase"] == "party"
    assert ev.current["source"] == "special"
    assert ev.current["end"] == local(2026, 12, 15, 6, 30)
    assert ev.override["capped_by"] == {"phase": "wecker", "start": local(2026, 12, 15, 6, 30)}
    assert ev.plan_now["phase"] == "nacht"
    assert ev.next == {"phase": "wecker", "start": local(2026, 12, 15, 6, 30), "after_confirm": False}
    later = run(config, local(2026, 12, 15, 6, 31), runtime)
    assert later.override_expired
    assert later.current["phase"] == "wecker"


def test_override_with_end(config) -> None:
    runtime = {
        "confirmed": {},
        "snoozed": {},
        "override": {
            "phase": "duschen",
            "kind": "special",
            "start": local(2026, 12, 14, 9, 0).isoformat(),
            "end": local(2026, 12, 14, 9, 20).isoformat(),
        },
    }
    ev = run(config, local(2026, 12, 14, 9, 10), runtime)
    assert ev.current["phase"] == "duschen"
    assert ev.next == {"phase": "morgen", "start": local(2026, 12, 14, 9, 20), "after_confirm": False}
    assert run(config, local(2026, 12, 14, 9, 20), runtime).override_expired


def test_day_change(config) -> None:
    """On Tuesday the alarm starts at 06:15 instead of 06:30."""
    rhythm = rhythm_of(config)
    rhythm["days"]["2026-12-15"] = {"routine": None, "entries": {"e1": {"start": "06:15"}}}
    ev = run(config, local(2026, 12, 15, 6, 20))
    assert ev.current["phase"] == "wecker"
    assert ev.current["start"] == local(2026, 12, 15, 6, 15)
    seg = next(s for s in ev.timeline if s.phase == "wecker" and s.date == date(2026, 12, 15))
    assert seg.changed


def test_other_routine_on_a_date(config) -> None:
    rhythm = rhythm_of(config)
    rhythm["days"]["2026-12-16"] = {"routine": "wochenende", "entries": {}}
    ev = run(config, local(2026, 12, 16, 7, 30))
    assert ev.current["phase"] == "nacht"
    assert ev.next["phase"] == "wecker"
    assert ev.next["start"] == local(2026, 12, 16, 8, 30)


def test_removed_entry(config) -> None:
    rhythm = rhythm_of(config)
    rhythm["days"]["2026-12-14"] = {"routine": None, "entries": {"e3": {"removed": True}}}
    ev = run(config, local(2026, 12, 14, 12, 0))
    # Without midday the morning ends at 11:30 and the night fills the gap until 13:30.
    assert ev.current["phase"] == "nacht"


def test_later_start_wins_and_earlier_continues() -> None:
    a = engine.Segment("a", local(2026, 12, 14, 10), local(2026, 12, 14, 14))
    b = engine.Segment("b", local(2026, 12, 14, 11), local(2026, 12, 14, 12))
    c = engine.Segment("c", local(2026, 12, 14, 13), local(2026, 12, 14, 15))
    out = engine.paint([a, b, c])
    assert [(s.phase, s.start.hour, s.end.hour) for s in out] == [
        ("a", 10, 11),
        ("b", 11, 12),
        ("a", 12, 13),
        ("c", 13, 15),
    ]


def test_midnight_crossing_weekend(config) -> None:
    """Saturday's falling asleep runs until 00:15 on Sunday."""
    runtime = {"confirmed": {"2026-12-19:e6": local(2026, 12, 19, 23, 30).isoformat()}, "snoozed": {}}
    ev = run(config, local(2026, 12, 20, 0, 10), runtime)
    assert ev.current["phase"] == "einschlafen"
    assert ev.current["end"] == local(2026, 12, 20, 0, 15)


def test_day_plans(config) -> None:
    rhythm = copy.deepcopy(rhythm_of(config))
    rhythm["days"]["2026-12-15"] = {"routine": None, "entries": {"e1": {"start": "06:15"}}}
    plans = engine.day_plans(rhythm, date(2026, 12, 14), 7, TZ, fake_sun)
    assert [p["routine"]["id"] for p in plans] == ["werktag"] * 5 + ["wochenende"] * 2
    assert plans[1]["changed"]
    assert plans[1]["items"][0]["start"] == local(2026, 12, 15, 6, 15).isoformat()
    assert all(item["phase"] != "nacht" for p in plans for item in p["items"])


def test_validation_rejects_unknown_phase(config) -> None:
    broken = copy.deepcopy(config)
    rhythm = rhythm_of(broken)
    rhythm["routines"]["werktag"]["entries"][0]["phase"] = "gibtsnicht"
    with pytest.raises(Exception, match="gibtsnicht"):
        validate_config(broken)


def test_unused_phases_are_dropped(config) -> None:
    data = copy.deepcopy(config)
    data["phases"]["lernen"] = {"id": "lernen", "name": "Lernen"}
    assert "lernen" not in validate_config(data)["phases"]


def test_dst_change() -> None:
    """The plan keeps its local times over the change to winter time."""
    config = validate_config(default_config("de"))
    runtime = {"confirmed": {"2026-10-26:e1": local(2026, 10, 26, 7, 0).isoformat()}, "snoozed": {}}
    ev = engine.evaluate(rhythm_of(config), config["phases"], runtime, local(2026, 10, 26, 9, 0), TZ, fake_sun)
    assert ev.current["phase"] == "morgen"
    assert ev.current["start"] == local(2026, 10, 26, 7, 0)
    assert ev.current["end"] - ev.current["start"] == timedelta(hours=4, minutes=30)
