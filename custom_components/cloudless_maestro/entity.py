"""Shared base of a rhythm's entities."""

from __future__ import annotations

from homeassistant.core import callback
from homeassistant.helpers.device_registry import DeviceEntryType, DeviceInfo
from homeassistant.helpers.entity import Entity

from .const import DOMAIN, PANEL_URL
from .maestro import Maestro


class MaestroEntity(Entity):
    """An entity that follows one rhythm."""

    _attr_has_entity_name = True
    _attr_should_poll = False

    def __init__(self, maestro: Maestro, rid: str, key: str) -> None:
        """Initialize."""
        self.maestro = maestro
        self.rid = rid
        self._attr_unique_id = f"{rid}_{key}"
        self._attr_translation_key = key
        rhythm = maestro.rhythm(rid)
        german = maestro.hass.config.language.lower().startswith("de")
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, rid)},
            name=rhythm["name"],
            manufacturer="Cloudless",
            model="Rhythmus" if german else "Rhythm",
            entry_type=DeviceEntryType.SERVICE,
            configuration_url=f"homeassistant://{PANEL_URL}?rhythm={rid}",
        )

    @property
    def available(self) -> bool:
        """Return whether the rhythm still exists."""
        return self.rid in self.maestro.config["rhythms"]

    async def async_added_to_hass(self) -> None:
        """Follow the rhythm."""
        self.async_on_remove(self.maestro.async_add_listener(self.rid, self._rhythm_changed))

    @callback
    def _rhythm_changed(self) -> None:
        if self.hass is not None and self.entity_id:
            self.async_write_ha_state()
