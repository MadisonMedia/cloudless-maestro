"""Rooms follow the rhythm of the person they are assigned to in Cloudless Who (a stand-in here)."""

from __future__ import annotations

import copy
import sys
from types import ModuleType
from typing import Any

from homeassistant.config_entries import SIGNAL_CONFIG_ENTRY_CHANGED, ConfigEntryChange
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_send
import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry
import voluptuous as vol

from custom_components.cloudless_maestro.model import validate_config

from .test_init import _sun

WHO = "cloudless_who"


class FakeWho:
    """What Maestro reads from Who."""

    def __init__(self, rooms: dict[str, str | None]) -> None:
        self.rooms = rooms
        self.listeners: list[Any] = []

    def person_list(self) -> list[dict[str, Any]]:
        return [{"id": "p_alex", "name": "Alex", "picture": None}, {"id": "p_kim", "name": "Kim", "picture": None}]

    def room_list(self) -> list[dict[str, Any]]:
        return [{"area": area, "name": area, "person": person} for area, person in self.rooms.items()]

    def assign(self, area: str, person: str | None) -> None:
        self.rooms[area] = person
        for listener in list(self.listeners):
            listener()


@pytest.fixture(autouse=True)
def _who_api(monkeypatch: pytest.MonkeyPatch) -> None:
    def subscribe(hass: HomeAssistant, listener: Any) -> Any:
        who = hass.data[WHO]
        who.listeners.append(listener)
        return lambda: who.listeners.remove(listener)

    package, api = ModuleType(f"custom_components.{WHO}"), ModuleType(f"custom_components.{WHO}.api")
    api.async_subscribe = subscribe
    monkeypatch.setitem(sys.modules, package.__name__, package)
    monkeypatch.setitem(sys.modules, api.__name__, api)


def _set_who(hass: HomeAssistant, who: FakeWho | None) -> None:
    """Load, reload or unload Who, as Home Assistant reports it."""
    if who is None:
        hass.data.pop(WHO, None)
    else:
        hass.data[WHO] = who
    async_dispatcher_send(hass, SIGNAL_CONFIG_ENTRY_CHANGED, ConfigEntryChange.UPDATED, MockConfigEntry(domain=WHO))


def _two_rhythms(maestro) -> dict[str, Any]:
    config = copy.deepcopy(maestro.config)
    rid = next(iter(config["rhythms"]))
    config["rhythms"][rid]["person"] = "p_alex"
    config["rhythms"]["kim"] = {**copy.deepcopy(config["rhythms"][rid]), "id": "kim", "name": "Kim", "person": "p_kim"}
    return config


async def test_room_follows_its_person(hass: HomeAssistant, setup_maestro) -> None:
    who = hass.data[WHO] = FakeWho({"bad": "p_alex", "kueche": None})
    maestro = await setup_maestro()
    rid = next(iter(maestro.config["rhythms"]))
    # No rhythm belongs to Alex yet.
    assert hass.states.get("sensor.bad_phase").state == "unknown"
    with _sun():
        await maestro.async_set_config(_two_rhythms(maestro))
        await hass.async_block_till_done()
        state = hass.states.get("sensor.bad_phase")
        assert state.state == "morgen"
        assert (state.attributes["person"], state.attributes["rhythm"]) == ("Alex", "Mein Rhythmus")
        assert state.attributes["next_phase"] == "mittag"
        assert hass.states.get("sensor.kueche_phase").state == "unknown"

        maestro.start_phase("kim", "party")
        await hass.async_block_till_done()
        assert hass.states.get("sensor.bad_phase").state == "morgen"
        who.assign("bad", "p_kim")
        assert hass.states.get("sensor.bad_phase").state == "party"
        maestro.resume("kim")
        assert hass.states.get("sensor.bad_phase").state == "morgen"
        maestro.start_phase(rid, "putzen")
        assert hass.states.get("sensor.bad_phase").state == "morgen"
        who.assign("bad", None)
        assert hass.states.get("sensor.bad_phase").state == "unknown"


async def test_who_reloads_and_rooms_change(hass: HomeAssistant, setup_maestro) -> None:
    hass.data[WHO] = FakeWho({"bad": "p_alex"})
    maestro = await setup_maestro()
    registry = er.async_get(hass)
    with _sun():
        await maestro.async_set_config(_two_rhythms(maestro))
        _set_who(hass, None)
        await hass.async_block_till_done()
        assert hass.states.get("sensor.bad_phase").state == "unavailable"
        assert registry.async_get("sensor.bad_phase") is not None

        who = FakeWho({"bad": "p_alex", "kueche": "p_kim"})
        _set_who(hass, who)
        await hass.async_block_till_done()
        assert hass.states.get("sensor.bad_phase").state == "morgen"
        assert hass.states.get("sensor.kueche_phase").state == "morgen"
        who.assign("bad", None)
        assert hass.states.get("sensor.bad_phase").state == "unknown"

        del who.rooms["bad"]
        who.assign("kueche", None)
        await hass.async_block_till_done()
        assert registry.async_get("sensor.bad_phase") is None
        assert hass.states.get("sensor.bad_phase") is None
        who.assign("bad", "p_alex")
        await hass.async_block_till_done()
        assert hass.states.get("sensor.bad_phase").state == "morgen"

        assert await hass.config_entries.async_unload(maestro.entry.entry_id)
        assert who.listeners == []


async def test_without_who(hass: HomeAssistant, setup_maestro) -> None:
    maestro = await setup_maestro()
    assert not maestro.who.available
    assert maestro.who.persons() == []
    assert not [s for s in hass.states.async_entity_ids("sensor") if s.endswith("bad_phase")]
    with _sun():
        _set_who(hass, FakeWho({"bad": "p_alex"}))
        await hass.async_block_till_done()
    assert hass.states.get("sensor.bad_phase").state == "unknown"


async def test_a_person_has_one_rhythm(hass: HomeAssistant, setup_maestro) -> None:
    config = _two_rhythms(await setup_maestro())
    config["rhythms"]["kim"]["person"] = "p_alex"
    with pytest.raises(vol.Invalid, match="same person"):
        validate_config(copy.deepcopy(config))
    config["rhythms"]["kim"]["kind"] = "room"
    assert validate_config(config)["rhythms"]["kim"]["person"] is None
