"""Websocket API for the Maestro card and the Maestro page."""

from __future__ import annotations

from datetime import date, datetime
import json
from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import CALLBACK_TYPE, HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.util import dt as dt_util
import voluptuous as vol

from .const import DOMAIN, SIGNAL_READY
from .hub import LOG_SCHEMA, log_page
from .log import describer, labels
from .maestro import Maestro


@callback
def async_register_websocket_commands(hass: HomeAssistant) -> None:
    """Register all commands."""
    for command in (ws_rhythms, ws_subscribe, ws_action, ws_config, ws_save, ws_day_plans, ws_who, ws_log):
        websocket_api.async_register_command(hass, command)


def _maestro(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> Maestro | None:
    entries = hass.config_entries.async_loaded_entries(DOMAIN)
    if not entries:
        connection.send_error(msg["id"], websocket_api.ERR_NOT_FOUND, "Maestro is not set up")
        return None
    return entries[0].runtime_data


def _rhythm(maestro: Maestro, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> str | None:
    rid = msg["rhythm_id"]
    if rid not in maestro.config["rhythms"]:
        connection.send_error(msg["id"], websocket_api.ERR_NOT_FOUND, f"Unknown rhythm {rid}")
        return None
    return rid


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/rhythms"})
@callback
def ws_rhythms(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """List the rhythms."""
    maestro = _maestro(hass, connection, msg)
    if maestro is None:
        return
    connection.send_result(
        msg["id"],
        [
            {"id": r["id"], "name": r["name"], "icon": r["icon"], "kind": r["kind"], "person": r["person"]}
            for r in maestro.config["rhythms"].values()
        ],
    )


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/subscribe", vol.Required("rhythm_id"): str})
@callback
def ws_subscribe(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Send a rhythm's state now and after every change."""
    maestro = _maestro(hass, connection, msg)
    if maestro is None:
        return
    rid = _rhythm(maestro, connection, msg)
    if rid is None:
        return
    last = [""]
    remove: list[CALLBACK_TYPE] = []

    @callback
    def send() -> None:
        if rid not in maestro.config["rhythms"]:
            return
        snapshot = maestro.snapshot(rid)
        fingerprint = json.dumps({k: v for k, v in snapshot.items() if k != "now"}, sort_keys=True, default=str)
        if fingerprint == last[0]:
            return
        last[0] = fingerprint
        connection.send_message(websocket_api.event_message(msg["id"], snapshot))

    @callback
    def ready(current: Maestro) -> None:
        """Follow the new instance after a reload."""
        nonlocal maestro
        maestro = current
        while remove:
            remove.pop()()
        remove.append(maestro.async_add_listener(rid, send))
        last[0] = ""
        send()

    remove.append(maestro.async_add_listener(rid, send))
    unsub_ready = async_dispatcher_connect(hass, SIGNAL_READY, ready)

    @callback
    def unsubscribe() -> None:
        unsub_ready()
        while remove:
            remove.pop()()

    connection.subscriptions[msg["id"]] = unsubscribe
    connection.send_result(msg["id"])
    send()


ACTIONS = vol.Any(
    vol.Schema(
        {
            vol.Required("action"): "start",
            vol.Required("phase"): str,
            vol.Optional("duration"): vol.All(vol.Coerce(int), vol.Range(min=1, max=1440)),
            vol.Optional("until"): str,
            vol.Optional("open"): bool,
        },
        extra=vol.ALLOW_EXTRA,
    ),
    vol.Schema(
        {
            vol.Required("action"): "update",
            vol.Optional("duration"): vol.All(vol.Coerce(int), vol.Range(min=1, max=1440)),
            vol.Optional("until"): str,
            vol.Optional("open"): bool,
        },
        extra=vol.ALLOW_EXTRA,
    ),
    vol.Schema(
        {vol.Required("action"): vol.In(("resume", "restore", "undo_restore", "undo_shift", "confirm"))},
        extra=vol.ALLOW_EXTRA,
    ),
    vol.Schema(
        {
            vol.Required("action"): "snooze",
            vol.Optional("minutes"): vol.All(vol.Coerce(int), vol.Range(min=1, max=120)),
        },
        extra=vol.ALLOW_EXTRA,
    ),
    vol.Schema(
        {
            vol.Required("action"): "shift",
            vol.Required("date"): str,
            vol.Required("entry"): str,
            vol.Optional("start"): str,
            vol.Optional("end"): str,
            vol.Optional("following", default=False): bool,
            vol.Optional("also", default=list): [
                vol.Schema(
                    {
                        vol.Required("date"): str,
                        vol.Required("entry"): str,
                        vol.Optional("start"): str,
                        vol.Optional("end"): str,
                    }
                )
            ],
        },
        extra=vol.ALLOW_EXTRA,
    ),
    vol.Schema(
        {
            vol.Required("action"): "move",
            vol.Required("date"): str,
            vol.Required("entry"): str,
            vol.Required("delta"): vol.All(vol.Coerce(int), vol.Range(min=-1440, max=1440)),
        },
        extra=vol.ALLOW_EXTRA,
    ),
    vol.Schema({vol.Required("action"): "reset_day", vol.Required("date"): str}, extra=vol.ALLOW_EXTRA),
    vol.Schema(
        {vol.Required("action"): "set_routine", vol.Required("date"): str, vol.Optional("routine"): vol.Any(None, str)},
        extra=vol.ALLOW_EXTRA,
    ),
)


def _moment(text: str | None) -> datetime | None:
    if not text:
        return None
    if len(text) <= 5 and ":" in text:
        h, m = text.split(":")
        return dt_util.now().replace(hour=int(h), minute=int(m), second=0, microsecond=0)
    moment = dt_util.parse_datetime(text)
    if moment is None:
        raise HomeAssistantError(f"Invalid time {text}")
    return dt_util.as_local(moment)


def _shift_time(text: str | None) -> datetime | str | None:
    """A moment with its date, or HH:MM as it is."""
    return text if not text or len(text) <= 5 else _moment(text)


def _day(text: str) -> date:
    day = dt_util.parse_date(text)
    if day is None:
        raise HomeAssistantError(f"Invalid date {text}")
    return day


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/action",
        vol.Required("rhythm_id"): str,
        vol.Required("action"): str,
        vol.Optional("phase"): str,
        vol.Optional("duration"): vol.Any(None, int),
        vol.Optional("until"): vol.Any(None, str),
        vol.Optional("open"): bool,
        vol.Optional("minutes"): vol.Any(None, int),
        vol.Optional("date"): str,
        vol.Optional("entry"): str,
        vol.Optional("start"): vol.Any(None, str),
        vol.Optional("end"): vol.Any(None, str),
        vol.Optional("following"): bool,
        vol.Optional("also"): [dict],
        vol.Optional("delta"): int,
        vol.Optional("routine"): vol.Any(None, str),
    }
)
@callback
def ws_action(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Change what applies: start a phase, return to the plan, confirm, snooze, shift a date's entries."""
    maestro = _maestro(hass, connection, msg)
    if maestro is None:
        return
    rid = _rhythm(maestro, connection, msg)
    if rid is None:
        return
    try:
        data = ACTIONS({k: v for k, v in msg.items() if k not in ("id", "type", "rhythm_id") and v is not None})
        action = data["action"]
        with maestro.acting(connection.user.id):
            if action == "start":
                maestro.start_phase(
                    rid,
                    data["phase"],
                    duration=data.get("duration"),
                    until=_moment(data.get("until")),
                    open_end=bool(data.get("open")),
                )
            elif action == "update":
                maestro.update_override(
                    rid,
                    duration=data.get("duration"),
                    until=_moment(data.get("until")),
                    open_end=bool(data.get("open")),
                )
            elif action == "resume":
                maestro.resume(rid)
            elif action == "restore":
                maestro.restore(rid)
            elif action == "undo_restore":
                maestro.undo_restore(rid)
            elif action == "confirm":
                maestro.confirm(rid)
            elif action == "snooze":
                maestro.snooze(rid, data.get("minutes"))
            elif action == "shift":
                maestro.shift(
                    rid,
                    _day(data["date"]),
                    data["entry"],
                    _shift_time(data.get("start")),
                    _shift_time(data.get("end")),
                    data["following"],
                    [
                        {
                            "date": _day(item["date"]),
                            "entry": item["entry"],
                            "start": _moment(item.get("start")),
                            "end": _moment(item.get("end")),
                        }
                        for item in data["also"]
                    ],
                )
            elif action == "undo_shift":
                maestro.undo_shift(rid)
            elif action == "move":
                maestro.move(rid, _day(data["date"]), data["entry"], data["delta"])
            elif action == "reset_day":
                maestro.reset_day(rid, _day(data["date"]))
            elif action == "set_routine":
                maestro.set_routine(rid, _day(data["date"]), data.get("routine"))
    except vol.Invalid as err:
        connection.send_error(msg["id"], websocket_api.ERR_INVALID_FORMAT, str(err))
        return
    except HomeAssistantError as err:
        connection.send_error(msg["id"], "failed", str(err))
        return
    connection.send_result(msg["id"], {})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/config"})
@websocket_api.require_admin
@callback
def ws_config(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Return the whole configuration."""
    maestro = _maestro(hass, connection, msg)
    if maestro is None:
        return
    connection.send_result(msg["id"], maestro.export_config())


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/save", vol.Required("config"): dict, vol.Optional("revision"): str}
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_save(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Replace the whole configuration, unless it was changed elsewhere since the page read it."""
    maestro = _maestro(hass, connection, msg)
    if maestro is None:
        return
    if "revision" in msg and msg["revision"] != maestro.revision:
        connection.send_error(msg["id"], "conflict", "The settings were changed elsewhere in the meantime")
        return
    try:
        await maestro.async_set_config(msg["config"], connection.user.id)
    except vol.Invalid as err:
        connection.send_error(msg["id"], websocket_api.ERR_INVALID_FORMAT, str(err))
        return
    connection.send_result(msg["id"], {})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/day_plans",
        vol.Required("rhythm_id"): str,
        vol.Required("start"): str,
        vol.Optional("days", default=31): vol.All(vol.Coerce(int), vol.Range(min=1, max=62)),
    }
)
@callback
def ws_day_plans(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Return the planned entries of a run of dates."""
    maestro = _maestro(hass, connection, msg)
    if maestro is None:
        return
    rid = _rhythm(maestro, connection, msg)
    if rid is None:
        return
    start = dt_util.parse_date(msg["start"])
    if start is None:
        connection.send_error(msg["id"], websocket_api.ERR_INVALID_FORMAT, "Invalid start date")
        return
    connection.send_result(msg["id"], maestro.day_plans(rid, start, msg["days"]))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/who"})
@websocket_api.require_admin
@callback
def ws_who(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Return the persons and rooms of Cloudless Who, for the Maestro page."""
    maestro = _maestro(hass, connection, msg)
    if maestro is None:
        return
    who = maestro.who
    connection.send_result(
        msg["id"],
        {
            "available": who.available,
            "persons": who.persons(),
            "rooms": [{"name": who.area_name(area), "person": person} for area, person in who.rooms().items()],
        },
    )


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/log", **LOG_SCHEMA})
@websocket_api.require_admin
@websocket_api.async_response
async def ws_log(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Return log entries for the shared log, newest first."""
    maestro = _maestro(hass, connection, msg)
    if maestro is None:
        return
    users = {user.id: user.name for user in await hass.auth.async_get_users()}
    icons = {pid: phase.get("icon") for pid, phase in maestro.config["phases"].items()}
    describe = describer(msg["language"], users, icons)
    entries = maestro.log.newest_first()
    page = await hass.async_add_executor_job(log_page, entries, describe, msg)
    if "before" not in msg:
        page["filters"] = {
            **labels(msg["language"]),
            "persons": {person["id"]: person["name"] for person in maestro.who.persons()},
            "items": {rid: rhythm["name"] for rid, rhythm in maestro.config["rhythms"].items()},
        }
    connection.send_result(msg["id"], page)
