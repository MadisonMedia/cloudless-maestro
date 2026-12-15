"""Serve the Maestro card and the Maestro page."""

from __future__ import annotations

import hashlib
from pathlib import Path

from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.core import HomeAssistant

from .const import DOMAIN, PANEL_COMPONENT, PANEL_URL, URL_STATIC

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
    """Load the card on every dashboard."""
    version = await _async_static(hass)
    frontend.add_extra_js_url(hass, f"{URL_STATIC}/{CARD_FILE}?v={version}")


async def async_register_panel(hass: HomeAssistant, sidebar: bool) -> None:
    """Register the page, in the sidebar only if wanted."""
    version = await _async_static(hass)
    if PANEL_URL in hass.data.get(frontend.DATA_PANELS, {}):
        frontend.async_remove_panel(hass, PANEL_URL)
    await panel_custom.async_register_panel(
        hass,
        frontend_url_path=PANEL_URL,
        webcomponent_name=PANEL_COMPONENT,
        sidebar_title="Maestro" if sidebar else None,
        sidebar_icon="mdi:metronome" if sidebar else None,
        module_url=f"{URL_STATIC}/{PANEL_FILE}?v={version}",
        require_admin=True,
    )
