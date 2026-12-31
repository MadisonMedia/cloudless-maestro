"""Select of a rhythm: set a phase by hand until the plan's next phase."""

from __future__ import annotations

from homeassistant.components.select import SelectEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from . import MaestroConfigEntry
from .const import SOURCE_MANUAL
from .entity import MaestroEntity
from .maestro import Maestro


async def async_setup_entry(
    hass: HomeAssistant, entry: MaestroConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    """Add the select of every rhythm, and of rhythms added later."""
    maestro = entry.runtime_data
    maestro.register_entity_factory(lambda rid: [PhaseSelect(maestro, rid)], async_add_entities)


class PhaseSelect(MaestroEntity, SelectEntity):
    """Choose a phase by name."""

    def __init__(self, maestro: Maestro, rid: str) -> None:
        """Initialize."""
        super().__init__(maestro, rid, "set_phase")

    def _names(self) -> dict[str, str]:
        """Return phase key → shown name, unique within the rhythm."""
        names: dict[str, str] = {}
        seen: set[str] = set()
        for pid, phase in self.maestro.phases_of(self.rid).items():
            name = phase["name"]
            if name in seen:
                name = f"{name} ({pid})"
            seen.add(name)
            names[pid] = name
        return names

    @property
    def options(self) -> list[str]:
        """Return the names of the rhythm's phases."""
        if not self.available:
            return []
        return list(self._names().values())

    @property
    def current_option(self) -> str | None:
        """Return the name of the current phase."""
        if not self.available:
            return None
        return self._names().get(self.maestro.current(self.rid).current["phase"])

    async def async_select_option(self, option: str) -> None:
        """Set the phase until the plan's next phase begins."""
        for pid, name in self._names().items():
            if name == option:
                with self.maestro.acting(self._context.user_id if self._context else None):
                    self.maestro.start_phase(self.rid, pid, kind=SOURCE_MANUAL)
                return
