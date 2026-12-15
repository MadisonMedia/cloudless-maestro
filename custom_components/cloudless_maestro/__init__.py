"""Cloudless Maestro: phases of the day, routines, a week plan and a calendar for every person and room."""

from __future__ import annotations

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.storage import Store
from homeassistant.helpers.typing import ConfigType

from .const import CONF_SIDEBAR, DOMAIN, STORAGE_KEY, STORAGE_VERSION
from .frontend import async_register_card, async_register_panel
from .maestro import Maestro
from .services import async_register_services
from .websocket_api import async_register_websocket_commands

PLATFORMS = [Platform.SELECT, Platform.SENSOR]

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

type MaestroConfigEntry = ConfigEntry[Maestro]


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Register the websocket API, the actions and the card."""
    async_register_websocket_commands(hass)
    async_register_services(hass)
    await async_register_card(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: MaestroConfigEntry) -> bool:
    """Set up Maestro."""
    maestro = Maestro(hass, entry)
    await maestro.async_load()
    entry.runtime_data = maestro
    await async_register_panel(hass, bool(entry.options.get(CONF_SIDEBAR, False)))
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    maestro.async_start()
    entry.async_on_unload(entry.add_update_listener(_async_options_updated))
    return True


async def async_unload_entry(hass: HomeAssistant, entry: MaestroConfigEntry) -> bool:
    """Unload Maestro."""
    unloaded = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if unloaded:
        await entry.runtime_data.async_stop()
    return unloaded


async def async_remove_entry(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Delete what Maestro stored."""
    await Store(hass, STORAGE_VERSION, STORAGE_KEY).async_remove()


async def async_migrate_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Accept entries of earlier versions as they are.

    Maestro keeps its data in its own storage file, so an entry from an earlier version needs no change.
    Leaving it untouched keeps the way back to the earlier version open.
    """
    return True


async def _async_options_updated(hass: HomeAssistant, entry: MaestroConfigEntry) -> None:
    """Show or hide the page in the sidebar."""
    await async_register_panel(hass, bool(entry.options.get(CONF_SIDEBAR, False)))
