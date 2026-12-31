"""The link to Cloudless Who: its persons, and which person a room follows. Maestro works without it."""

from __future__ import annotations

import sys
from typing import Any

from homeassistant.config_entries import SIGNAL_CONFIG_ENTRY_CHANGED, ConfigEntry, ConfigEntryChange
from homeassistant.core import CALLBACK_TYPE, HomeAssistant, callback
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.importlib import async_import_module

WHO_DOMAIN = "cloudless_who"
WHO_API = f"custom_components.{WHO_DOMAIN}.api"


class WhoLink:
    """Reads persons and rooms from Who and passes its changes on, also after Who was reloaded."""

    def __init__(self, hass: HomeAssistant) -> None:
        """Initialize."""
        self.hass = hass
        self._listeners: list[CALLBACK_TYPE] = []
        self._followed: Any = None
        self._unsub_who: CALLBACK_TYPE | None = None
        self._unsub_entries: CALLBACK_TYPE | None = None

    @property
    def _who(self) -> Any:
        """The running instance of Who, or None."""
        return self.hass.data.get(WHO_DOMAIN)

    @property
    def available(self) -> bool:
        """Return whether Who is set up."""
        return self._who is not None

    @callback
    def async_start(self) -> None:
        """Follow Who, whether it is there already or comes later."""
        self._unsub_entries = async_dispatcher_connect(self.hass, SIGNAL_CONFIG_ENTRY_CHANGED, self._entry_changed)
        self._follow()

    @callback
    def async_stop(self) -> None:
        """Stop following."""
        for unsub in (self._unsub_entries, self._unsub_who):
            if unsub is not None:
                unsub()
        self._unsub_entries = self._unsub_who = self._followed = None

    @callback
    def _entry_changed(self, _change: ConfigEntryChange, entry: ConfigEntry) -> None:
        if entry.domain == WHO_DOMAIN and self._who is not self._followed:
            self._follow()
            self._notify()

    def _follow(self) -> None:
        if self._unsub_who is not None:
            self._unsub_who()
            self._unsub_who = None
        self._followed = self._who
        if self._followed is not None:
            if (api := sys.modules.get(WHO_API)) is not None:
                self._unsub_who = api.async_subscribe(self.hass, self._notify)
            else:
                self.hass.async_create_task(self._async_load(self._followed), "cloudless_maestro who")

    async def _async_load(self, who: Any) -> None:
        """Import the interface of Who outside the event loop, then follow it."""
        await async_import_module(self.hass, WHO_API)
        # Maestro may have stopped, or Who may have been reloaded, while the import ran.
        if self._followed is who and self._unsub_who is None:
            self._follow()
            self._notify()

    @callback
    def async_add_listener(self, listener: CALLBACK_TYPE) -> CALLBACK_TYPE:
        """Call a listener when persons or rooms change, or when Who comes or goes."""
        self._listeners.append(listener)

        @callback
        def remove() -> None:
            if listener in self._listeners:
                self._listeners.remove(listener)

        return remove

    @callback
    def _notify(self) -> None:
        for listener in list(self._listeners):
            listener()

    def persons(self) -> list[dict[str, Any]]:
        """All persons: id, name and picture."""
        who = self._who
        if who is None:
            return []
        return [{"id": p["id"], "name": p["name"], "picture": p.get("picture")} for p in who.person_list()]

    def person_name(self, person: str | None) -> str | None:
        """Name of a person, or None."""
        return next((p["name"] for p in self.persons() if p["id"] == person), None)

    def rooms(self) -> dict[str, str | None]:
        """The rooms Who keeps: area → person."""
        who = self._who
        return {room["area"]: room["person"] for room in who.room_list()} if who is not None else {}

    def area_name(self, area: str) -> str:
        """Name of an area."""
        found = ar.async_get(self.hass).async_get_area(area)
        return found.name if found is not None else area
