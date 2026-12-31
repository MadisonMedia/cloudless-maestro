"""Cloudless Maestro: phases of the day, routines, a week plan and a calendar for every person and room."""

from __future__ import annotations

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.storage import Store
from homeassistant.helpers.typing import ConfigType

from .const import CONF_SIDEBAR, DOMAIN, ROOMS_DEVICE, SIGNAL_READY, STORAGE_KEY, STORAGE_VERSION
from .frontend import async_register_card, async_register_panel
from .maestro import Maestro
from .services import async_register_services
from .websocket_api import async_register_websocket_commands

PLATFORMS = [Platform.SELECT, Platform.SENSOR]

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

type MaestroConfigEntry = ConfigEntry[Maestro]


def _first_entry_id(hass: HomeAssistant) -> str | None:
    """Return the entry that holds the rhythms: the first one that is not disabled."""
    return next((e.entry_id for e in hass.config_entries.async_entries(DOMAIN) if e.disabled_by is None), None)


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Register the websocket API, the actions and the card."""
    async_register_websocket_commands(hass)
    async_register_services(hass)
    await async_register_card(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: MaestroConfigEntry) -> bool:
    """Set up Maestro.

    Before 0.2 every rhythm was an entry of its own. Now one entry holds them all, so only the first one is set up.
    """
    others = [e for e in hass.config_entries.async_loaded_entries(DOMAIN) if e.entry_id != entry.entry_id]
    if others or _first_entry_id(hass) != entry.entry_id:
        raise ConfigEntryError(
            "Maestro needs only one entry, this one can be deleted",
            translation_domain=DOMAIN,
            translation_key="surplus_entry",
        )
    maestro = Maestro(hass, entry)
    await maestro.async_load()
    entry.runtime_data = maestro
    # Before the platforms: the room sensors ask Who right away.
    entry.async_on_unload(maestro.who.async_stop)
    await maestro.who.async_start()
    await async_register_panel(hass, bool(entry.options.get(CONF_SIDEBAR, False)))
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    maestro.async_start()
    async_dispatcher_send(hass, SIGNAL_READY, maestro)
    entry.async_on_unload(entry.add_update_listener(_async_options_updated))
    return True


async def async_unload_entry(hass: HomeAssistant, entry: MaestroConfigEntry) -> bool:
    """Unload Maestro."""
    unloaded = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if unloaded:
        await entry.runtime_data.async_stop()
    return unloaded


async def async_remove_entry(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Delete what Maestro stored, unless another entry still uses it."""
    others = [e for e in hass.config_entries.async_entries(DOMAIN) if e.entry_id != entry.entry_id]
    if others:
        # Whoever deleted the entry with the rhythms instead of a surplus one keeps them: the next one takes over.
        heir = _first_entry_id(hass)
        if heir is not None and not hass.config_entries.async_loaded_entries(DOMAIN):
            hass.config_entries.async_schedule_reload(heir)
        return
    await Store(hass, STORAGE_VERSION, STORAGE_KEY).async_remove()


async def async_remove_config_entry_device(
    hass: HomeAssistant, entry: MaestroConfigEntry, device: dr.DeviceEntry
) -> bool:
    """Let devices of earlier versions be deleted. Rhythms that exist are deleted on the Maestro page."""
    maestro: Maestro | None = getattr(entry, "runtime_data", None)
    rhythms = maestro.config["rhythms"] if maestro is not None else {}
    in_use = {*rhythms, ROOMS_DEVICE} if maestro is not None and maestro.who.available else set(rhythms)
    return not any(domain == DOMAIN and key in in_use for domain, key in device.identifiers)


async def async_migrate_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Accept entries of earlier versions as they are.

    Maestro keeps its data in its own storage file, so an entry from an earlier version needs no change.
    Leaving it untouched keeps the way back to the earlier version open.
    """
    return True


async def _async_options_updated(hass: HomeAssistant, entry: MaestroConfigEntry) -> None:
    """Show or hide the page in the sidebar."""
    await async_register_panel(hass, bool(entry.options.get(CONF_SIDEBAR, False)))
