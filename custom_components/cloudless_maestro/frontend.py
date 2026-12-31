"""Serve the Maestro card and the Maestro page."""

from __future__ import annotations

import hashlib
import logging
from pathlib import Path

from homeassistant.components import frontend
from homeassistant.components.http import StaticPathConfig
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.start import async_at_started

from .const import DOMAIN, PANEL_COMPONENT, PANEL_URL, URL_STATIC
from .hub import get_hub

_LOGGER = logging.getLogger(__name__)

FILES = Path(__file__).parent / "frontend"
CARD_FILE = "maestro-card.js"
PANEL_FILE = "maestro-panel.js"
DATA_STATIC = f"{DOMAIN}_static"


def _version() -> str:
    """Return one short hash over all files, so browsers pick up a new version at once."""
    digest = hashlib.sha256()
    for path in sorted(FILES.glob("*.js")):
        digest.update(path.read_bytes())
    return digest.hexdigest()[:12]


async def _async_static(hass: HomeAssistant) -> str:
    """Register the static path once and return the version string."""
    if DATA_STATIC not in hass.data:
        await hass.http.async_register_static_paths([StaticPathConfig(URL_STATIC, str(FILES), cache_headers=True)])
        hass.data[DATA_STATIC] = await hass.async_add_executor_job(_version)
    return hass.data[DATA_STATIC]


async def async_register_card(hass: HomeAssistant) -> None:
    """Load the card on every dashboard.

    The dashboard resource makes sure it is ready before a dashboard renders, also in companion apps. It replaces
    the one of earlier versions, which would otherwise keep loading an old card.
    """
    url = f"{URL_STATIC}/{CARD_FILE}?v={await _async_static(hass)}"
    frontend.add_extra_js_url(hass, url)

    @callback
    def _register(_hass: HomeAssistant) -> None:
        hass.async_create_task(async_register_resource(hass, url))

    async_at_started(hass, _register)


async def async_register_resource(hass: HomeAssistant, url: str) -> None:
    """Add or update the card in the dashboard resources, for dashboards in storage mode."""
    try:
        from homeassistant.components.lovelace.const import LOVELACE_DATA, MODE_STORAGE
    except ImportError:
        return
    data = hass.data.get(LOVELACE_DATA)
    if data is None or data.resource_mode != MODE_STORAGE:
        return
    resources = data.resources
    try:
        if not getattr(resources, "loaded", True):
            await resources.async_load()
            resources.loaded = True
        base = url.split("?", 1)[0]
        for item in resources.async_items():
            if str(item.get("url", "")).split("?", 1)[0] == base:
                if item["url"] != url:
                    await resources.async_update_item(item["id"], {"res_type": "module", "url": url})
                return
        await resources.async_create_item({"res_type": "module", "url": url})
    except Exception:
        _LOGGER.warning("Could not add the Maestro card to the dashboard resources", exc_info=True)


async def async_register_panel(hass: HomeAssistant, sidebar: bool) -> None:
    """Register the page, on the shared Cloudless page too. `sidebar` counts only the first time."""
    version = await _async_static(hass)
    await get_hub(hass).async_join(
        domain=DOMAIN,
        name="Maestro",
        icon="mdi:metronome",
        order=20,
        url_path=PANEL_URL,
        component=PANEL_COMPONENT,
        module_url=f"{URL_STATIC}/{PANEL_FILE}?v={version}",
        sidebar=sidebar,
        log=True,
    )


async def async_unregister_panel(hass: HomeAssistant) -> None:
    """Take the page away for good."""
    await get_hub(hass).async_leave(DOMAIN, PANEL_URL)
