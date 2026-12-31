"""Fixtures for Cloudless Maestro: an installation in Berlin with the German example configuration."""

from __future__ import annotations

from datetime import date, datetime
from unittest.mock import patch
from zoneinfo import ZoneInfo

from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component
import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.cloudless_maestro.const import DOMAIN

pytest_plugins = "pytest_homeassistant_custom_component"

TZ = ZoneInfo("Europe/Berlin")


@pytest.fixture
def hass_config_dir(hass_tmp_config_dir: str) -> str:
    """The log writes real files, so every test gets a folder of its own."""
    return hass_tmp_config_dir


@pytest.fixture(autouse=True)
def _enable(enable_custom_integrations: None) -> None:
    """Allow the custom integration to load."""


@pytest.fixture(autouse=True)
def _no_frontend(hass: HomeAssistant):
    """The card and the page are not needed in the tests."""
    for component in ("frontend", "panel_custom"):
        hass.config.components.add(component)
    with (
        patch("custom_components.cloudless_maestro.async_register_card", return_value=None),
        patch("custom_components.cloudless_maestro.async_register_panel", return_value=None),
    ):
        yield


def local(year: int, month: int, day: int, hour: int, minute: int = 0) -> datetime:
    """Return a moment in Berlin."""
    return datetime(year, month, day, hour, minute, tzinfo=TZ)


def fake_sun(kind: str, day: date) -> datetime:
    """Sunrise 08:16, sunset 16:24 on every day."""
    return (
        local(day.year, day.month, day.day, 8, 16) if kind == "sunrise" else local(day.year, day.month, day.day, 16, 24)
    )


@pytest.fixture
async def setup_maestro(hass: HomeAssistant, freezer):
    """Return a helper that sets Maestro up at a moment and returns it."""
    await hass.config.async_set_time_zone("Europe/Berlin")
    hass.config.latitude = 52.52
    hass.config.longitude = 13.40
    hass.config.language = "de"
    await async_setup_component(hass, "homeassistant", {})
    await async_setup_component(hass, "http", {})
    await async_setup_component(hass, "websocket_api", {})

    async def _setup(moment: datetime | None = None):
        freezer.move_to(moment or local(2026, 12, 14, 9, 16))
        entry = MockConfigEntry(domain=DOMAIN, title="Maestro", data={}, options={})
        entry.add_to_hass(hass)
        with patch(
            "custom_components.cloudless_maestro.maestro.get_astral_event_date",
            side_effect=lambda h, k, d: fake_sun(k, d),
        ):
            assert await hass.config_entries.async_setup(entry.entry_id)
            await hass.async_block_till_done()
        return entry.runtime_data

    return _setup
