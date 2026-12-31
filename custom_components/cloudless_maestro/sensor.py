"""Sensors of a rhythm: the current phase and the moment of the next change."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.device_registry import DeviceEntryType, DeviceInfo
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.util import dt as dt_util

from . import MaestroConfigEntry
from .const import ANY_RHYTHM, DOMAIN, PANEL_URL, ROOMS_DEVICE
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
    _follow_rooms(hass, entry, async_add_entities)


@callback
def _follow_rooms(
    hass: HomeAssistant, entry: MaestroConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    """Add a sensor for every room of Cloudless Who. Rooms turned on or off there later follow."""
    maestro = entry.runtime_data
    shown: set[str] = set()

    @callback
    def sync() -> None:
        if not maestro.who.available:
            # Who may only be reloading: the sensors stay and are unavailable meanwhile.
            return
        rooms = maestro.who.rooms()
        registry = er.async_get(hass)
        for item in er.async_entries_for_config_entry(registry, entry.entry_id):
            if item.unique_id.startswith("room:") and item.unique_id.split(":")[1] not in rooms:
                registry.async_remove(item.entity_id)
        new = [area for area in rooms if area not in shown]
        shown.intersection_update(rooms)
        shown.update(new)
        if new:
            async_add_entities([RoomPhaseSensor(maestro, area) for area in new])

    sync()
    entry.async_on_unload(maestro.who.async_add_listener(sync))


def _iso(value: Any) -> Any:
    return dt_util.as_local(value).isoformat() if isinstance(value, datetime) else value


def phase_attributes(maestro: Maestro, rid: str) -> dict[str, Any]:
    """Return details of a rhythm's current and next phase."""
    evaluation = maestro.current(rid)
    current = evaluation.current
    phases = maestro.config["phases"]
    phase = phases.get(current["phase"], {})
    nxt = evaluation.next or {}
    rhythm = maestro.rhythm(rid)
    routine = None
    if current.get("date") is not None:
        seg = next((s for s in evaluation.timeline if s.entry == current["entry"] and s.date == current["date"]), None)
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
        return phase_attributes(self.maestro, self.rid)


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


class RoomPhaseSensor(SensorEntity):
    """The phase in a room: that of the rhythm of the person the room follows in Cloudless Who."""

    _attr_has_entity_name = True
    _attr_should_poll = False
    _attr_translation_key = "room_phase"
    _attr_device_class = SensorDeviceClass.ENUM

    def __init__(self, maestro: Maestro, area: str) -> None:
        """Initialize."""
        self.maestro = maestro
        self.area = area
        self._attr_unique_id = f"room:{area}:phase"
        self._attr_translation_placeholders = {"area": maestro.who.area_name(area)}
        german = maestro.hass.config.language.lower().startswith("de")
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, ROOMS_DEVICE)},
            name="Maestro Räume" if german else "Maestro rooms",
            manufacturer="Cloudless",
            model="Räume" if german else "Rooms",
            entry_type=DeviceEntryType.SERVICE,
            configuration_url=f"homeassistant://{PANEL_URL}",
        )
        # sensor.<area>_phase, independent of the device name.
        self.entity_id = f"sensor.{area}_phase"

    @property
    def _person(self) -> str | None:
        return self.maestro.who.rooms().get(self.area)

    @property
    def _rid(self) -> str | None:
        return self.maestro.rhythm_of_person(self._person)

    @property
    def available(self) -> bool:
        """Return whether Who keeps this room."""
        return self.area in self.maestro.who.rooms()

    @property
    def options(self) -> list[str]:
        """Return the keys of all phases: the room may follow any person."""
        return list(self.maestro.config["phases"])

    @property
    def native_value(self) -> str | None:
        """Return the key of the phase, unknown without a person or without a rhythm of theirs."""
        rid = self._rid
        return self.maestro.current(rid).current["phase"] if rid is not None else None

    @property
    def icon(self) -> str | None:
        """Return the icon of the phase."""
        return self.maestro.config["phases"].get(self.native_value or "", {}).get("icon", "mdi:home-clock-outline")

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """Return the person, their rhythm and the details of the phase."""
        rid = self._rid
        details = {
            "area_id": self.area,
            "person": self.maestro.who.person_name(self._person),
            "rhythm": self.maestro.rhythm(rid)["name"] if rid is not None else None,
        }
        return {**details, **phase_attributes(self.maestro, rid)} if rid is not None else details

    async def async_added_to_hass(self) -> None:
        """Follow the room's person and all rhythms."""
        self.async_on_remove(self.maestro.who.async_add_listener(self._changed))
        self.async_on_remove(self.maestro.async_add_listener(ANY_RHYTHM, self._changed))

    @callback
    def _changed(self) -> None:
        if self.hass is not None and self.entity_id:
            self.async_write_ha_state()
