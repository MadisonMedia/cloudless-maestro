"""The page that the Cloudless building blocks share at /cloudless, its sidebar entry and its settings entry.

This file and frontend/hub/ are the same in every building block that takes part. The first one that starts
provides the shared page, the others join it, so none depends on another. Keep `async_join` and
`async_leave` compatible: building blocks of different age meet here.
"""

from __future__ import annotations

import asyncio
from collections.abc import Callable, Iterable
from datetime import timedelta
import hashlib
from pathlib import Path
from typing import Any

from homeassistant.components import frontend, panel_custom, websocket_api
from homeassistant.components.http import StaticPathConfig
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util
import voluptuous as vol

HUB = "cloudless_hub"
HUB_URL = "cloudless"
URL_STATIC = "/cloudless_hub_static"
FILES = Path(__file__).parent / "frontend" / "hub"
PAGE_FILE = "cloudless-hub.js"
SETTINGS_FILE = "cloudless-settings.js"
ICON_FILE = "cloudless-icon.js"
DEFAULTS = {"settings_entry": True, "sidebar": False}

# What the shared log may ask a building block for, with the command `<domain>/log`.
LOG_SCHEMA = {
    vol.Optional("limit", default=100): vol.All(int, vol.Range(min=1, max=1000)),
    vol.Optional("before"): int,
    vol.Optional("language", default="en"): str,
    vol.Optional("start"): cv.date,
    vol.Optional("end"): cv.date,
    **{vol.Optional(key): str for key in ("kind", "person", "area", "item", "text")},
}


def log_page(
    entries: Iterable[dict[str, Any]], describe: Callable[[dict[str, Any]], dict[str, Any]], msg: dict[str, Any]
) -> dict[str, Any]:
    """Return the entries the shared log asks for. `entries` come newest first, each with `n`, `ts` and `kind`.

    `describe` returns what to show (`text`, `note`, `icon`, `tone`) and what to filter by (`persons`, `area`, `item`).
    """
    start = dt_util.start_of_local_day(msg["start"]) if "start" in msg else None
    end = dt_util.start_of_local_day(msg["end"] + timedelta(days=1)) if "end" in msg else None
    text = msg.get("text", "").strip().casefold()
    found: list[dict[str, Any]] = []
    for entry in entries:
        if "before" in msg and entry["n"] >= msg["before"]:
            continue
        if "kind" in msg and entry["kind"] != msg["kind"]:
            continue
        if start or end:
            moment = dt_util.parse_datetime(entry["ts"])
            if moment is None or (start and moment < start) or (end and moment >= end):
                continue
        shown = describe(entry)
        if "person" in msg and msg["person"] not in shown.pop("persons", ()):
            continue
        if any(key in msg and msg[key] != shown.get(key) for key in ("area", "item")):
            continue
        if text and text not in f"{shown['text']} {shown.get('note') or ''}".casefold():
            continue
        if len(found) == msg["limit"]:
            return {"entries": found, "more": True}
        keys = ("text", "note", "icon", "tone")
        found.append({**{k: entry[k] for k in ("n", "ts", "kind")}, **{k: shown[k] for k in keys if shown.get(k)}})
    return {"entries": found, "more": False}


def _version() -> str:
    digest = hashlib.sha256()
    for path in sorted((*FILES.glob("*.js"), *FILES.glob("*.svg"))):
        digest.update(path.read_bytes())
    return digest.hexdigest()[:12]


class Hub:
    """The shared page: who takes part, and where its entries show."""

    def __init__(self, hass: HomeAssistant) -> None:
        """Initialize."""
        self.hass = hass
        self.settings: dict[str, bool] = dict(DEFAULTS)
        self._members: list[str] = []
        self._store: Store[dict[str, Any]] = Store(hass, 1, HUB)
        self._lock = asyncio.Lock()
        self._version: str | None = None
        self._scripts: set[str] = set()

    async def async_join(
        self,
        *,
        domain: str,
        name: str,
        icon: str,
        order: int,
        url_path: str,
        component: str,
        module_url: str,
        sidebar: bool = False,
        log: bool = False,
        **_later: Any,
    ) -> None:
        """Register the page of a building block and show it on the shared one.

        `sidebar` counts only the first time a building block joins; later the shared setting does.
        `log` tells that it answers `<domain>/log` for the shared log, see LOG_SCHEMA and log_page.
        `_later` takes what newer building blocks may pass on.
        """
        async with self._lock:
            await self._async_start()
            if domain not in self._members:
                self._members.append(domain)
                self.settings["sidebar"] = self.settings["sidebar"] or sidebar
                await self._async_save()
            if url_path not in self.hass.data.get(frontend.DATA_PANELS, {}):
                await panel_custom.async_register_panel(
                    self.hass,
                    frontend_url_path=url_path,
                    webcomponent_name=component,
                    module_url=module_url,
                    require_admin=True,
                    # The gear under Devices & services opens this page.
                    config_panel_domain=domain,
                    config={
                        "cloudless": {
                            "name": name,
                            "icon": icon,
                            "order": order,
                            "hub": self._url(PAGE_FILE),
                            "log": f"{domain}/log" if log else None,
                        }
                    },
                )
            await self._async_apply()

    async def async_leave(self, domain: str, url_path: str) -> None:
        """Take a building block away for good. The last one takes the shared page along."""
        async with self._lock:
            await self._async_start()
            frontend.async_remove_panel(self.hass, url_path, warn_if_unknown=False)
            if domain in self._members:
                self._members.remove(domain)
            if self._members:
                await self._async_save()
                return
            frontend.async_remove_panel(self.hass, HUB_URL, warn_if_unknown=False)
            self._show_script(SETTINGS_FILE, False)
            self._show_script(ICON_FILE, False)
            self.settings = dict(DEFAULTS)
            await self._store.async_remove()

    async def async_set(self, changes: dict[str, bool]) -> None:
        """Change where the entries show."""
        async with self._lock:
            self.settings.update(changes)
            await self._async_save()
            await self._async_apply()

    async def _async_start(self) -> None:
        if self._version is not None:
            return
        data = await self._store.async_load() or {}
        self._members = list(data.get("members", []))
        self.settings.update({k: bool(v) for k, v in data.get("settings", {}).items() if k in DEFAULTS})
        version = await self.hass.async_add_executor_job(_version)
        await self.hass.http.async_register_static_paths([StaticPathConfig(URL_STATIC, str(FILES), cache_headers=True)])
        websocket_api.async_register_command(self.hass, ws_settings)
        self._version = version

    async def _async_save(self) -> None:
        await self._store.async_save({"members": self._members, "settings": self.settings})

    def _url(self, name: str) -> str:
        return f"{URL_STATIC}/{name}?v={self._version}"

    async def _async_apply(self) -> None:
        """Bring the page and its entries in line with the settings."""
        title = "Cloudless" if self.settings["sidebar"] else None
        panel = self.hass.data.get(frontend.DATA_PANELS, {}).get(HUB_URL)
        if panel is None or panel.sidebar_title != title:
            frontend.async_remove_panel(self.hass, HUB_URL, warn_if_unknown=False)
            await panel_custom.async_register_panel(
                self.hass,
                frontend_url_path=HUB_URL,
                webcomponent_name="cloudless-hub-panel",
                sidebar_title=title,
                sidebar_icon="cloudless:cloudless" if title else None,
                module_url=self._url(PAGE_FILE),
                require_admin=True,
            )
        self._show_script(SETTINGS_FILE, self.settings["settings_entry"])
        self._show_script(ICON_FILE, self.settings["settings_entry"] or self.settings["sidebar"])

    def _show_script(self, name: str, show: bool) -> None:
        """Load a script on every page of Home Assistant, or stop doing so."""
        if show and name not in self._scripts:
            self._scripts.add(name)
            frontend.add_extra_js_url(self.hass, self._url(name))
        elif not show and name in self._scripts:
            self._scripts.discard(name)
            frontend.remove_extra_js_url(self.hass, self._url(name))


def get_hub(hass: HomeAssistant) -> Any:
    """Return the shared page, of whichever building block came first."""
    if HUB not in hass.data:
        hass.data[HUB] = Hub(hass)
    return hass.data[HUB]


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{HUB}/settings",
        vol.Optional("settings_entry"): bool,
        vol.Optional("sidebar"): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_settings(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Return where the entries show, after changing it if asked to."""
    hub = get_hub(hass)
    if changes := {k: msg[k] for k in DEFAULTS if k in msg}:
        await hub.async_set(changes)
    connection.send_result(msg["id"], {**hub.settings, "script": hub._url(SETTINGS_FILE)})
