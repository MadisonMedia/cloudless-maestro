"""Rooms follow the rhythm of the person they are assigned to in Cloudless Who (a stand-in here)."""

from __future__ import annotations

import copy
import sys
from types import ModuleType
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
import pytest
import voluptuous as vol

from custom_components.cloudless_maestro.model import validate_config

from .test_init import _sun

WHO = "cloudless_who"


LISTENERS: list[Any] = []


class FakeWho:
    """What Who knows, behind its public interface."""

    def __init__(self, rooms: dict[str, str | None]) -> None:
        self.rooms = rooms

    def persons(self) -> list[dict[str, Any]]:
        return [{"id": "p_alex", "name": "Alex", "picture": None}, {"id": "p_kim", "name": "Kim", "picture": None}]

    def room_list(self) -> list[dict[str, Any]]:
        return [{"area": area, "name": area, "person": person} for area, person in self.rooms.items()]

    def assign(self, area: str, person: str | None) -> None:
        self.rooms[area] = person
        _tell()


def _tell() -> None:
    for listener in list(LISTENERS):
        listener()


@pytest.fixture(autouse=True)
def who_api(monkeypatch: pytest.MonkeyPatch) -> ModuleType:
    """The interface of Who. Its listeners outlast a reload."""

    def subscribe(hass: HomeAssistant, listener: Any) -> Any:
        LISTENERS.append(listener)
        return lambda: LISTENERS.remove(listener)

    LISTENERS.clear()
    package, api = ModuleType(f"custom_components.{WHO}"), ModuleType(f"custom_components.{WHO}.api")
    api.async_subscribe = subscribe
    api.available = lambda hass: WHO in hass.data
    api.persons = lambda hass: hass.data[WHO].persons() if WHO in hass.data else []
    api.rooms = lambda hass: hass.data[WHO].room_list() if WHO in hass.data else []
    monkeypatch.setitem(sys.modules, package.__name__, package)
    monkeypatch.setitem(sys.modules, api.__name__, api)
    return api


def _set_who(hass: HomeAssistant, who: FakeWho | None) -> None:
    """Load, reload or unload Who."""
    if who is None:
        hass.data.pop(WHO, None)
    else:
        hass.data[WHO] = who
    _tell()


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
        assert LISTENERS == []


async def test_who_comes_later(hass: HomeAssistant, setup_maestro) -> None:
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


async def test_without_who(hass: HomeAssistant, setup_maestro, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setitem(sys.modules, f"custom_components.{WHO}.api", None)
    maestro = await setup_maestro()
    assert not maestro.who.available
    assert (maestro.who.persons(), maestro.who.rooms()) == ([], {})


async def test_an_older_who_is_left_alone(
    hass: HomeAssistant, setup_maestro, who_api: ModuleType, caplog: pytest.LogCaptureFixture
) -> None:
    del who_api.rooms
    hass.data[WHO] = FakeWho({"bad": "p_alex"})
    maestro = await setup_maestro()
    assert not maestro.who.available
    assert "Cloudless Who 0.1.0b2 or newer" in caplog.text


@pytest.mark.parametrize("also_remove", [False, True])
async def test_deleting_the_running_phase_of_a_room(
    hass: HomeAssistant, setup_maestro, hass_storage: dict[str, Any], also_remove: bool
) -> None:
    maestro = await setup_maestro()
    _set_who(hass, FakeWho({"kueche": "p_kim"}))
    await hass.async_block_till_done()
    config = _two_rhythms(maestro)
    kim = next(rid for rid, r in config["rhythms"].items() if r.get("person") == "p_kim")
    # More rhythms, so that others are refreshed before the one of Kim.
    for n in range(6):
        extra = copy.deepcopy(config["rhythms"][kim])
        config["rhythms"][f"extra_{n}"] = {**extra, "id": f"extra_{n}", "name": f"Extra {n}", "person": None}
    with _sun():
        await maestro.async_set_config(config)
        await hass.async_block_till_done()
        maestro.start_phase(kim, "party", open_end=True)
        assert hass.states.get("sensor.kueche_phase").state == "party"
        config = copy.deepcopy(maestro.config)
        del config["phases"]["party"]
        for rhythm in config["rhythms"].values():
            rhythm["phases"] = [phase for phase in rhythm["phases"] if phase != "party"]
        if also_remove:
            del config["rhythms"]["extra_0"]
        await maestro.async_set_config(config)
        await hass.async_block_till_done()
        assert hass.states.get("sensor.kueche_phase").state == maestro.current(kim).current["phase"] != "party"
