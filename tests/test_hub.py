"""The shared page /cloudless: who takes part, and where its entries show."""

from __future__ import annotations

from typing import Any

from homeassistant.components import frontend
from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component
import pytest

from custom_components.cloudless_maestro.hub import HUB, HUB_URL, Hub, get_hub


@pytest.fixture
async def scripts(hass: HomeAssistant) -> set[str]:
    """The scripts Home Assistant loads on every page."""
    for component in ("homeassistant", "http", "websocket_api"):
        assert await async_setup_component(hass, component, {})
    urls: set[str] = set()
    hass.data[frontend.DATA_EXTRA_MODULE_URL] = urls
    return urls


async def _join(hub: Any, name: str, sidebar: bool = False) -> None:
    await hub.async_join(
        domain=f"cloudless_{name}",
        name=name,
        icon="mdi:account",
        order=10,
        url_path=f"cloudless-{name}",
        component=f"cloudless-{name}-panel",
        module_url=f"/{name}.js",
        sidebar=sidebar,
        log=name == "one",
        something_newer=True,
    )


async def test_pages_and_entries(hass: HomeAssistant, scripts: set[str], hass_storage: dict[str, Any]) -> None:
    hub = get_hub(hass)
    assert get_hub(hass) is hub
    await _join(hub, "one")
    await _join(hub, "two")
    panels = hass.data[frontend.DATA_PANELS]
    assert set(panels) == {"cloudless-one", "cloudless-two", HUB_URL}
    # The gear under Devices & services leads to the own page, whatever else is turned off.
    assert panels["cloudless-one"].config_panel_domain == "cloudless_one"
    assert panels["cloudless-one"].config["cloudless"]["name"] == "one"
    assert panels["cloudless-one"].config["cloudless"]["log"] == "cloudless_one/log"
    assert panels["cloudless-two"].config["cloudless"]["log"] is None
    assert all(panel.require_admin and panel.sidebar_title is None for panel in panels.values())
    names = sorted(url.split("?")[0].rsplit("/", 1)[1] for url in scripts)
    assert names == ["cloudless-icon.js", "cloudless-settings.js"]

    await hub.async_set({"sidebar": True, "settings_entry": False})
    assert panels[HUB_URL].sidebar_title == "Cloudless"
    assert panels[HUB_URL].sidebar_icon == "cloudless:cloudless"
    assert panels["cloudless-one"].sidebar_title is None
    # The logo for the entry in the sidebar, but no longer the entry in the settings.
    assert [url.split("?")[0].rsplit("/", 1)[1] for url in scripts] == ["cloudless-icon.js"]
    # Joining again, as after a reload, changes nothing.
    own = panels["cloudless-one"]
    await _join(hub, "one")
    assert panels["cloudless-one"] is own
    assert hass_storage[HUB]["data"] == {
        "members": ["cloudless_one", "cloudless_two"],
        "settings": {"sidebar": True, "settings_entry": False},
    }


async def test_the_sidebar_wish_counts_once(
    hass: HomeAssistant, scripts: set[str], hass_storage: dict[str, Any]
) -> None:
    hub = get_hub(hass)
    await _join(hub, "one", sidebar=True)
    assert hub.settings["sidebar"] is True
    await hub.async_set({"sidebar": False})
    # After a restart.
    again = Hub(hass)
    hass.http.async_register_static_paths = _nothing
    await _join(again, "one", sidebar=True)
    assert again.settings["sidebar"] is False


async def _nothing(_paths: list[Any]) -> None:
    """The path is still there from before."""


async def test_the_last_one_takes_the_page_along(
    hass: HomeAssistant, scripts: set[str], hass_storage: dict[str, Any]
) -> None:
    hub = get_hub(hass)
    await _join(hub, "one", sidebar=True)
    await _join(hub, "two")
    await hub.async_leave("cloudless_one", "cloudless-one")
    assert set(hass.data[frontend.DATA_PANELS]) == {"cloudless-two", HUB_URL}
    await hub.async_leave("cloudless_two", "cloudless-two")
    assert hass.data[frontend.DATA_PANELS] == {}
    assert scripts == set()
    assert HUB not in hass_storage


async def test_settings_command(hass: HomeAssistant, scripts: set[str], hass_ws_client, hass_admin_user) -> None:
    await _join(get_hub(hass), "one")
    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": f"{HUB}/settings"})
    result = (await client.receive_json())["result"]
    assert (result["settings_entry"], result["sidebar"]) == (True, False)
    await client.send_json({"id": 2, "type": f"{HUB}/settings", "sidebar": True})
    assert (await client.receive_json())["result"]["sidebar"] is True
    assert hass.data[frontend.DATA_PANELS][HUB_URL].sidebar_title == "Cloudless"

    hass_admin_user.groups = []
    await client.send_json({"id": 3, "type": f"{HUB}/settings", "sidebar": False})
    assert (await client.receive_json())["error"]["code"] == "unauthorized"
