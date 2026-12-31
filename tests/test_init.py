"""Setting up Maestro: entities, events, actions, websocket and the config flow."""

from __future__ import annotations

import copy
from datetime import timedelta
import itertools
from types import SimpleNamespace
from unittest.mock import patch

from homeassistant import config_entries
from homeassistant.components.lovelace.const import LOVELACE_DATA, MODE_STORAGE
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.setup import async_setup_component
import pytest
from pytest_homeassistant_custom_component.common import CLIENT_ID, MockConfigEntry

from custom_components.cloudless_maestro import async_remove_config_entry_device
from custom_components.cloudless_maestro.const import DOMAIN, EVENT_PHASE_CHANGED, STORAGE_KEY
from custom_components.cloudless_maestro.frontend import async_register_resource

from .conftest import fake_sun, local


def _sun():
    return patch(
        "custom_components.cloudless_maestro.maestro.get_astral_event_date", side_effect=lambda h, k, d: fake_sun(k, d)
    )


async def _token(hass: HomeAssistant, user) -> str:
    """Make an access token at the frozen time, so the websocket accepts it."""
    refresh = await hass.auth.async_create_refresh_token(user, CLIENT_ID)
    return hass.auth.async_create_access_token(refresh)


async def _result(client, msg_id: int) -> dict:
    """Skip events until the result of a command arrives."""
    while True:
        msg = await client.receive_json()
        if msg["type"] == "result" and msg["id"] == msg_id:
            return msg


def _entity(hass: HomeAssistant, rid: str, key: str) -> str:
    entity_id = er.async_get(hass).async_get_entity_id(
        "select" if key == "set_phase" else "sensor", DOMAIN, f"{rid}_{key}"
    )
    assert entity_id is not None
    return entity_id


async def test_setup_creates_example(hass: HomeAssistant, setup_maestro) -> None:
    maestro = await setup_maestro()
    rid = next(iter(maestro.config["rhythms"]))
    state = hass.states.get(_entity(hass, rid, "phase"))
    assert state.state == "morgen"
    assert state.attributes["phase_name"] == "Morgen"
    assert state.attributes["next_phase"] == "mittag"
    assert state.attributes["icon"] == "mdi:weather-sunset-up"
    assert hass.states.get(_entity(hass, rid, "set_phase")).state == "Morgen"
    device = dr.async_get(hass).async_get_device_by_identifier((DOMAIN, rid), maestro.entry.entry_id)
    assert device.name == "Mein Rhythmus"
    assert device.configuration_url == f"homeassistant://cloudless-maestro?rhythm={rid}"


async def test_phase_change_event(hass: HomeAssistant, setup_maestro, freezer) -> None:
    maestro = await setup_maestro(local(2026, 12, 14, 11, 29))
    rid = next(iter(maestro.config["rhythms"]))
    events = []
    hass.bus.async_listen(EVENT_PHASE_CHANGED, events.append)
    with _sun():
        freezer.move_to(local(2026, 12, 14, 11, 30) + timedelta(seconds=1))
        maestro.refresh(rid)
        await hass.async_block_till_done()
    assert hass.states.get(_entity(hass, rid, "phase")).state == "mittag"
    assert events[-1].data["from"] == "morgen"
    assert events[-1].data["to"] == "mittag"


async def test_services(hass: HomeAssistant, setup_maestro) -> None:
    maestro = await setup_maestro()
    rid = next(iter(maestro.config["rhythms"]))
    entity = _entity(hass, rid, "phase")
    with _sun():
        await hass.services.async_call(DOMAIN, "start_phase", {"rhythm": rid, "phase": "duschen"}, blocking=True)
        state = hass.states.get(entity)
        assert state.state == "duschen"
        assert state.attributes["source"] == "special"
        assert state.attributes["end"] == local(2026, 12, 14, 9, 36).isoformat()
        await hass.services.async_call(DOMAIN, "resume_plan", {"rhythm": rid}, blocking=True)
        assert hass.states.get(entity).state == "morgen"


async def test_select_until_next_phase(hass: HomeAssistant, setup_maestro) -> None:
    maestro = await setup_maestro()
    rid = next(iter(maestro.config["rhythms"]))
    with _sun():
        await hass.services.async_call(
            "select", "select_option", {"entity_id": _entity(hass, rid, "set_phase"), "option": "Abend"}, blocking=True
        )
    state = hass.states.get(_entity(hass, rid, "phase"))
    assert state.state == "abend"
    assert state.attributes["source"] == "manual"
    assert state.attributes["end"] == local(2026, 12, 14, 11, 30).isoformat()


async def test_confirm_and_snooze(hass: HomeAssistant, setup_maestro) -> None:
    maestro = await setup_maestro(local(2026, 12, 14, 7, 4))
    rid = next(iter(maestro.config["rhythms"]))
    entity = _entity(hass, rid, "phase")
    assert hass.states.get(entity).attributes["status"] == "waiting"
    with _sun():
        await hass.services.async_call(DOMAIN, "snooze", {"rhythm": rid}, blocking=True)
        assert hass.states.get(entity).attributes["status"] == "snoozed"
        await hass.services.async_call(DOMAIN, "confirm", {"rhythm": rid}, blocking=True)
    state = hass.states.get(entity)
    assert state.state == "morgen"
    assert state.attributes["start"] == local(2026, 12, 14, 7, 4).isoformat()


async def test_websocket(hass: HomeAssistant, setup_maestro, hass_ws_client, hass_admin_user) -> None:
    maestro = await setup_maestro()
    rid = next(iter(maestro.config["rhythms"]))
    client = await hass_ws_client(hass, await _token(hass, hass_admin_user))

    await client.send_json({"id": 1, "type": f"{DOMAIN}/rhythms"})
    msg = await client.receive_json()
    assert msg["result"] == [
        {"id": rid, "name": "Mein Rhythmus", "icon": "mdi:account", "kind": "person", "person": None}
    ]

    with _sun():
        await client.send_json({"id": 2, "type": f"{DOMAIN}/subscribe", "rhythm_id": rid})
        assert (await client.receive_json())["success"]
        snapshot = (await client.receive_json())["event"]
        assert snapshot["current"]["phase"] == "morgen"
        assert snapshot["next"]["phase"] == "mittag"
        assert snapshot["phases"]["nacht"]["base"] is True
        timeline = snapshot["timeline"]
        assert timeline[0]["start"] == local(2026, 12, 13, 0, 0).isoformat()
        assert all(a["end"] == b["start"] for a, b in itertools.pairwise(timeline))
        assert snapshot["days"][0]["routine"]["id"] == "werktag"
        assert snapshot["sun"][0]["sunset"] == local(2026, 12, 14, 16, 24).isoformat()

        await client.send_json(
            {"id": 3, "type": f"{DOMAIN}/action", "rhythm_id": rid, "action": "start", "phase": "party"}
        )
        replies = [await client.receive_json(), await client.receive_json()]
        result = next(r for r in replies if r.get("id") == 3 and r["type"] == "result")
        assert result["success"]
        event = next(r for r in replies if r["type"] == "event")["event"]
        assert event["current"]["phase"] == "party"
        assert event["override"]["capped_by"]["phase"] == "wecker"
        assert event["plan_now"]["phase"] == "morgen"

        await client.send_json(
            {"id": 4, "type": f"{DOMAIN}/action", "rhythm_id": rid, "action": "update", "duration": 60}
        )
        replies = [await client.receive_json(), await client.receive_json()]
        event = next(r for r in replies if r["type"] == "event")["event"]
        assert event["current"]["end"] == local(2026, 12, 14, 10, 16).isoformat()

        await client.send_json(
            {
                "id": 5,
                "type": f"{DOMAIN}/action",
                "rhythm_id": rid,
                "action": "shift",
                "date": "2026-12-15",
                "entry": "e1",
                "start": "06:15",
            }
        )
        assert (await _result(client, 5))["success"]

        await client.send_json({"id": 6, "type": f"{DOMAIN}/action", "rhythm_id": rid, "action": "snooze"})
        assert not (await _result(client, 6))["success"]

        await client.send_json(
            {"id": 7, "type": f"{DOMAIN}/day_plans", "rhythm_id": rid, "start": "2026-12-15", "days": 2}
        )
        plans = (await _result(client, 7))["result"]
        assert plans[0]["changed"]
        assert plans[0]["items"][0]["start"] == local(2026, 12, 15, 6, 15).isoformat()


async def test_save_adds_and_removes_rhythms(
    hass: HomeAssistant, setup_maestro, hass_ws_client, hass_admin_user
) -> None:
    maestro = await setup_maestro()
    rid = next(iter(maestro.config["rhythms"]))
    client = await hass_ws_client(hass, await _token(hass, hass_admin_user))
    await client.send_json({"id": 1, "type": f"{DOMAIN}/config"})
    config = (await client.receive_json())["result"]
    assert config["settings"] == {}

    child = copy.deepcopy(config["rhythms"][rid])
    child.update({"id": "r_kind", "name": "Kinderzimmer", "kind": "room", "days": {}})
    config["phases"]["lernen"] = {"id": "lernen", "name": "Lernen", "icon": "mdi:school", "color": "green"}
    child["phases"].append("lernen")
    config["rhythms"]["r_kind"] = child
    config["rhythms"][rid]["name"] = "Alex"
    with _sun():
        await client.send_json({"id": 2, "type": f"{DOMAIN}/save", "config": config})
        assert (await client.receive_json())["success"]
        await hass.async_block_till_done()
    assert hass.states.get(_entity(hass, "r_kind", "phase")).state == "morgen"
    registry = dr.async_get(hass)
    assert registry.async_get_device_by_identifier((DOMAIN, rid), maestro.entry.entry_id).name == "Alex"
    assert "lernen" in maestro.config["phases"]

    del config["rhythms"]["r_kind"]
    with _sun():
        await client.send_json({"id": 3, "type": f"{DOMAIN}/save", "config": config})
        assert (await client.receive_json())["success"]
        await hass.async_block_till_done()
    assert registry.async_get_device_by_identifier((DOMAIN, "r_kind"), maestro.entry.entry_id) is None
    assert er.async_get(hass).async_get_entity_id("sensor", DOMAIN, "r_kind_phase") is None
    assert "lernen" not in maestro.config["phases"]

    config["rhythms"][rid]["routines"]["werktag"]["entries"][0]["phase"] = "gibtsnicht"
    await client.send_json({"id": 4, "type": f"{DOMAIN}/save", "config": config})
    reply = await client.receive_json()
    assert not reply["success"]
    assert "gibtsnicht" in reply["error"]["message"]


async def test_storage_survives_reload(hass: HomeAssistant, setup_maestro) -> None:
    maestro = await setup_maestro()
    rid = next(iter(maestro.config["rhythms"]))
    with _sun():
        maestro.start_phase(rid, "party", open_end=True)
        entry = maestro.entry
        assert await hass.config_entries.async_reload(entry.entry_id)
        await hass.async_block_till_done()
    assert entry.runtime_data.config["rhythms"][rid]["name"] == "Mein Rhythmus"
    assert hass.states.get(_entity(hass, rid, "phase")).state == "party"


async def test_config_flow(hass: HomeAssistant) -> None:
    with patch("custom_components.cloudless_maestro.async_setup_entry", return_value=True):
        result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": config_entries.SOURCE_USER})
        assert result["type"] is FlowResultType.FORM
        result = await hass.config_entries.flow.async_configure(result["flow_id"], {"sidebar": True})
        assert result["type"] is FlowResultType.CREATE_ENTRY
        assert result["options"] == {"sidebar": True}
        again = await hass.config_entries.flow.async_init(DOMAIN, context={"source": config_entries.SOURCE_USER})
        assert again["type"] is FlowResultType.ABORT


async def test_restore_undoes_short_term_changes(hass: HomeAssistant, setup_maestro, freezer) -> None:
    maestro = await setup_maestro(local(2026, 12, 14, 21, 0))
    rid = next(iter(maestro.config["rhythms"]))
    entity = _entity(hass, rid, "phase")
    assert hass.states.get(entity).state == "abend"
    assert maestro.snapshot(rid)["adjusted"] is False
    with _sun():
        maestro.shift(rid, local(2026, 12, 14, 0, 0).date(), "e6", start="21:00")
        await hass.async_block_till_done()
        assert hass.states.get(entity).state == "schlafenszeit"
        freezer.move_to(local(2026, 12, 14, 21, 5))
        maestro.confirm(rid)
        await hass.async_block_till_done()
        assert hass.states.get(entity).state != "schlafenszeit"
        assert maestro.snapshot(rid)["adjusted"] is True
        assert maestro.snapshot(rid)["restore_phase"] == "abend"
        maestro.restore(rid)
        await hass.async_block_till_done()
    assert hass.states.get(entity).state == "abend"
    assert maestro.snapshot(rid)["adjusted"] is False
    assert maestro.snapshot(rid)["restore_phase"] is None
    assert "2026-12-14" not in maestro.rhythm(rid).get("days", {})
    with _sun():
        maestro.undo_restore(rid)
        await hass.async_block_till_done()
    assert hass.states.get(entity).state != "abend"
    assert maestro.snapshot(rid)["adjusted"] is True


async def test_surplus_entry_of_an_earlier_version(hass: HomeAssistant, setup_maestro, hass_storage) -> None:
    """Before 0.2 every rhythm was an entry: only the first is set up, and deleting the other keeps the data."""
    maestro = await setup_maestro()
    surplus = MockConfigEntry(domain=DOMAIN, title="Terrarium", data={}, options={})
    surplus.add_to_hass(hass)
    await hass.config_entries.async_setup(surplus.entry_id)
    await hass.async_block_till_done()
    assert surplus.state is config_entries.ConfigEntryState.SETUP_ERROR
    assert surplus.error_reason_translation_key == "surplus_entry"
    assert maestro.entry.state is config_entries.ConfigEntryState.LOADED

    await maestro.store.async_save({**maestro.config, "runtime": maestro.runtime})
    await hass.config_entries.async_remove(surplus.entry_id)
    await hass.async_block_till_done()
    assert STORAGE_KEY in hass_storage
    assert maestro.entry.state is config_entries.ConfigEntryState.LOADED

    await hass.config_entries.async_remove(maestro.entry.entry_id)
    await hass.async_block_till_done()
    assert STORAGE_KEY not in hass_storage


async def test_shift_with_neighbours_and_undo(hass: HomeAssistant, setup_maestro) -> None:
    maestro = await setup_maestro(local(2026, 12, 14, 20, 0))
    rid = next(iter(maestro.config["rhythms"]))
    day = local(2026, 12, 14, 0).date()

    def planned() -> dict:
        return {s.entry: (s.start, s.end) for s in maestro.current(rid).timeline if s.date == day}

    before = planned()
    with _sun():
        # Bedtime an hour later with everything after it: falling asleep moves past midnight.
        maestro.shift(rid, day, "e6", local(2026, 12, 14, 23, 30), local(2026, 12, 15, 0, 0), following=True)
        assert planned()["e7"] == (local(2026, 12, 15, 0, 0), local(2026, 12, 15, 0, 30))
        maestro.undo_shift(rid)
        assert planned() == before
        assert maestro.rhythm(rid)["days"] == {}

        also = [{"date": day, "entry": "e5", "end": local(2026, 12, 14, 22, 0)}]
        maestro.shift(rid, day, "e6", local(2026, 12, 14, 22, 0), also=also)
        assert planned()["e5"][1] == planned()["e6"][0] == local(2026, 12, 14, 22, 0)

        kept = copy.deepcopy(maestro.rhythm(rid)["days"])
        for bad in (local(2026, 12, 14, 23, 45), "25:00"):
            with pytest.raises(HomeAssistantError):
                maestro.shift(rid, day, "e6", bad)
        assert maestro.rhythm(rid)["days"] == kept


async def test_select_while_waiting_ends_with_the_due_phase(hass: HomeAssistant, setup_maestro) -> None:
    maestro = await setup_maestro(local(2026, 12, 14, 7, 10))
    rid = next(iter(maestro.config["rhythms"]))
    with _sun():
        maestro.start_phase(rid, "mittag", kind="manual")
    assert maestro.current(rid).current["end"] == local(2026, 12, 14, 11, 30)


async def test_save_notices_changes_made_elsewhere(
    hass: HomeAssistant, setup_maestro, hass_ws_client, hass_admin_user
) -> None:
    maestro = await setup_maestro()
    rid = next(iter(maestro.config["rhythms"]))
    client = await hass_ws_client(hass, await _token(hass, hass_admin_user))
    await client.send_json({"id": 1, "type": f"{DOMAIN}/config"})
    config = (await _result(client, 1))["result"]
    with _sun():
        maestro.shift(rid, local(2026, 12, 15, 0).date(), "e1", "06:00")
        save = {"type": f"{DOMAIN}/save", "config": config, "revision": config["revision"]}
        await client.send_json({"id": 2, **save})
        assert (await _result(client, 2))["error"]["code"] == "conflict"
        assert "2026-12-15" in maestro.rhythm(rid)["days"]
        await client.send_json({"id": 3, **save, "revision": maestro.revision})
        assert (await _result(client, 3))["success"]


async def test_open_card_follows_after_reload(
    hass: HomeAssistant, setup_maestro, hass_ws_client, hass_admin_user
) -> None:
    maestro = await setup_maestro()
    rid = next(iter(maestro.config["rhythms"]))
    client = await hass_ws_client(hass, await _token(hass, hass_admin_user))
    with _sun():
        await client.send_json({"id": 1, "type": f"{DOMAIN}/subscribe", "rhythm_id": rid})
        await _result(client, 1)
        assert (await client.receive_json())["event"]["current"]["phase"] == "morgen"
        assert await hass.config_entries.async_reload(maestro.entry.entry_id)
        await hass.async_block_till_done()
        assert (await client.receive_json())["event"]["current"]["phase"] == "morgen"
        maestro.entry.runtime_data.start_phase(rid, "party")
        assert (await client.receive_json())["event"]["current"]["phase"] == "party"


async def test_invalid_storage_is_left_alone(hass: HomeAssistant, hass_storage) -> None:
    broken = {"phases": {}, "rhythms": {"r": {"id": "r"}}}
    hass_storage[STORAGE_KEY] = {"version": 1, "minor_version": 1, "key": STORAGE_KEY, "data": copy.deepcopy(broken)}
    entry = MockConfigEntry(domain=DOMAIN, title="Maestro")
    entry.add_to_hass(hass)
    for component in ("http", "websocket_api"):
        assert await async_setup_component(hass, component, {})
    assert not await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    assert entry.state is config_entries.ConfigEntryState.SETUP_ERROR
    assert hass_storage[STORAGE_KEY]["data"] == broken


async def test_deleting_the_first_entry_hands_over(hass: HomeAssistant, setup_maestro) -> None:
    maestro = await setup_maestro()
    rid = next(iter(maestro.config["rhythms"]))
    surplus = MockConfigEntry(domain=DOMAIN, title="Terrarium")
    surplus.add_to_hass(hass)
    await hass.config_entries.async_setup(surplus.entry_id)
    with _sun():
        await hass.config_entries.async_remove(maestro.entry.entry_id)
        await hass.async_block_till_done()
    assert surplus.state is config_entries.ConfigEntryState.LOADED
    assert rid in surplus.runtime_data.config["rhythms"]


async def test_old_devices_can_be_deleted(hass: HomeAssistant, setup_maestro) -> None:
    maestro = await setup_maestro()
    rid = next(iter(maestro.config["rhythms"]))
    registry = dr.async_get(hass)
    old = registry.async_get_or_create(config_entry_id=maestro.entry.entry_id, identifiers={(DOMAIN, "old")})
    current = registry.async_get_device_by_identifier((DOMAIN, rid), maestro.entry.entry_id)
    assert await async_remove_config_entry_device(hass, maestro.entry, old)
    assert not await async_remove_config_entry_device(hass, maestro.entry, current)


async def test_dashboard_resource_replaces_the_old_one(hass: HomeAssistant) -> None:
    class Resources:
        loaded = True

        def __init__(self) -> None:
            self.items = [{"id": "a", "url": "/cloudless_maestro_static/maestro-card.js?v=old"}]

        def async_items(self) -> list[dict]:
            return self.items

        async def async_update_item(self, item_id: str, data: dict) -> None:
            self.items[0].update(data)

        async def async_create_item(self, data: dict) -> None:
            self.items.append(data)

    resources = Resources()
    hass.data[LOVELACE_DATA] = SimpleNamespace(resource_mode=MODE_STORAGE, resources=resources)
    url = "/cloudless_maestro_static/maestro-card.js?v=new"
    await async_register_resource(hass, url)
    assert [i["url"] for i in resources.items] == [url]


async def test_select_during_a_long_wait(hass: HomeAssistant, setup_maestro, freezer) -> None:
    """The phase due after bedtime is over already: a phase set by hand lasts until the next one, the alarm."""
    maestro = await setup_maestro(local(2026, 12, 14, 23, 1))
    rid = next(iter(maestro.config["rhythms"]))
    with _sun():
        freezer.move_to(local(2026, 12, 14, 23, 45))
        maestro.start_phase(rid, "party", kind="manual")
    current = maestro.current(rid).current
    assert current["phase"] == "party"
    assert current["end"] == local(2026, 12, 15, 6, 30)


async def test_shift_never_drops_the_alarm(hass: HomeAssistant, setup_maestro) -> None:
    maestro = await setup_maestro()
    rid = next(iter(maestro.config["rhythms"]))
    day = local(2026, 12, 15, 0).date()
    also = [{"date": day, "entry": "e1", "end": local(2026, 12, 15, 6, 0)}]
    with _sun(), pytest.raises(HomeAssistantError, match="Wecker"):
        maestro.shift(rid, day, "e2", local(2026, 12, 15, 6, 0), also=also)
    assert maestro.rhythm(rid)["days"] == {}
