"""Sensors of a rhythm: the current phase and the moment of the next change."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.util import dt as dt_util

from . import MaestroConfigEntry
from .entity import MaestroEntity
from .maestro import Maestro


async def async_setup_entry(
    hass: HomeAssistant, entry: MaestroConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    """Add the sensors of every rhythm, and of rhythms added later."""
    maestro = entry.runtime_data
    maestro.register_entity_factory(
        lambda rid: [PhaseSensor(maestro, rid), NextChangeSensor(maestro, rid)], async_add_entities
    )


def _iso(value: Any) -> Any:
    return dt_util.as_local(value).isoformat() if isinstance(value, datetime) else value


class PhaseSensor(MaestroEntity, SensorEntity):
    """The phase that applies now. Its state is the phase key, which never changes on renaming."""

    _attr_device_class = SensorDeviceClass.ENUM

    def __init__(self, maestro: Maestro, rid: str) -> None:
        """Initialize."""
        super().__init__(maestro, rid, "phase")

    @property
    def options(self) -> list[str]:
        """Return the keys of the rhythm's phases."""
        if not self.available:
            return []
        return list(self.maestro.rhythm(self.rid)["phases"])

    @property
    def native_value(self) -> str | None:
        """Return the key of the current phase."""
        if not self.available:
            return None
        return self.maestro.current(self.rid).current["phase"]

    @property
    def icon(self) -> str | None:
        """Return the icon of the current phase."""
        if not self.available:
            return None
        phase = self.maestro.config["phases"].get(self.maestro.current(self.rid).current["phase"], {})
        return phase.get("icon")

    @property
    def extra_state_attributes(self) -> dict[str, Any] | None:
        """Return details of the current and the next phase."""
        if not self.available:
            return None
        evaluation = self.maestro.current(self.rid)
        current = evaluation.current
        phases = self.maestro.config["phases"]
        phase = phases.get(current["phase"], {})
        nxt = evaluation.next or {}
        rhythm = self.maestro.rhythm(self.rid)
        routine = None
        if current.get("date") is not None:
            seg = next(
                (s for s in evaluation.timeline if s.entry == current["entry"] and s.date == current["date"]), None
            )
            if seg is not None and seg.routine:
                routine = rhythm["routines"].get(seg.routine, {}).get("name")
        return {
            "phase_name": phase.get("name"),
            "color": phase.get("color"),
            "status": current["status"],
            "source": current["source"],
            "start": _iso(current["start"]),
            "end": _iso(current["end"]),
            "next_phase": nxt.get("phase"),
            "next_phase_name": phases.get(nxt.get("phase"), {}).get("name") if nxt else None,
            "next_start": _iso(nxt.get("start")),
            "routine": routine,
        }


class NextChangeSensor(MaestroEntity, SensorEntity):
    """When the next phase begins."""

    _attr_device_class = SensorDeviceClass.TIMESTAMP

    def __init__(self, maestro: Maestro, rid: str) -> None:
        """Initialize."""
        super().__init__(maestro, rid, "next_change")

    @property
    def native_value(self) -> datetime | None:
        """Return the start of the next phase, unknown while a phase waits for a confirmation."""
        if not self.available:
            return None
        nxt = self.maestro.current(self.rid).next
        return nxt.get("start") if nxt else None
