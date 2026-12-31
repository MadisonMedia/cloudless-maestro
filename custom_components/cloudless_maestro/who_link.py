"""The link to Cloudless Who: its persons, and which person a room follows. Maestro works without it."""

from __future__ import annotations

import logging
from typing import Any

from homeassistant.core import CALLBACK_TYPE, HomeAssistant, callback
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers.importlib import async_import_module

_LOGGER = logging.getLogger(__name__)

WHO_API = "custom_components.cloudless_who.api"


class WhoLink:
    """Reads persons and rooms from Who and passes its changes on, also when Who comes, goes or is reloaded."""

    def __init__(self, hass: HomeAssistant) -> None:
        """Initialize."""
        self.hass = hass
        self._api: Any = None
        self._listeners: list[CALLBACK_TYPE] = []
        self._unsub: CALLBACK_TYPE | None = None

    @property
    def available(self) -> bool:
        """Return whether Who is set up."""
        return self._api is not None and self._api.available(self.hass)

    async def async_start(self) -> None:
        """Follow Who if it is installed, whether it is set up already or later."""
        try:
            api = await async_import_module(self.hass, WHO_API)
        except ImportError:
            return
        if not hasattr(api, "rooms"):
            _LOGGER.warning("Rooms follow persons only with Cloudless Who 0.1.0b2 or newer, please update it")
            return
        self._api = api
        self._unsub = api.async_subscribe(self.hass, self._notify)

    @callback
    def async_stop(self) -> None:
        """Stop following."""
        if self._unsub is not None:
            self._unsub()
            self._unsub = None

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
        if self._api is None:
            return []
        return [{"id": p["id"], "name": p["name"], "picture": p.get("picture")} for p in self._api.persons(self.hass)]

    def person_name(self, person: str | None) -> str | None:
        """Name of a person, or None."""
        return next((p["name"] for p in self.persons() if p["id"] == person), None)

    def rooms(self) -> dict[str, str | None]:
        """The rooms Who keeps: area → person."""
        return {room["area"]: room["person"] for room in self._api.rooms(self.hass)} if self._api is not None else {}

    def area_name(self, area: str) -> str:
        """Name of an area."""
        found = ar.async_get(self.hass).async_get_area(area)
        return found.name if found is not None else area
