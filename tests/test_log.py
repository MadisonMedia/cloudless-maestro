"""The log: what is written, how it is kept and how the shared log asks for it."""

from __future__ import annotations

import copy
from pathlib import Path
from typing import Any

from homeassistant.core import Context, HomeAssistant
from homeassistant.exceptions import HomeAssistantError
import pytest

from custom_components.cloudless_maestro.const import DOMAIN
from custom_components.cloudless_maestro.log import TEXTS
from custom_components.cloudless_maestro.log_file import LogFile

from .conftest import local
from .test_init import _sun, _token  # noqa: F401


def _folder(hass: HomeAssistant) -> Path:
    return Path(hass.config.path(".storage", f"{DOMAIN}.log"))


async def _ask(client, msg_id: int = 1, **filters: Any) -> dict[str, Any]:
    await client.send_json({"id": msg_id, "type": f"{DOMAIN}/log", "language": "de", **filters})
    msg = await client.receive_json()
    assert msg["success"], msg
    return msg["result"]


async def test_phases_and_who_caused_them(
    hass: HomeAssistant, setup_maestro, hass_ws_client, hass_admin_user, freezer
) -> None:
    maestro = await setup_maestro()
    rid = next(iter(maestro.config["rhythms"]))
    name = maestro.config["rhythms"][rid]["name"]
    client = await hass_ws_client(hass, await _token(hass, hass_admin_user))
    first = (await _ask(client))["entries"]
    assert len(first) == 1
    assert first[0]["note"].startswith("Plan · seit ")

    data = {"rhythm": rid, "phase": "party", "duration": 60}
    await hass.services.async_call(DOMAIN, "start_phase", data, blocking=True)
    await hass.services.async_call(
        DOMAIN, "resume_plan", {"rhythm": rid}, blocking=True, context=Context(user_id=hass_admin_user.id)
    )
    page = await _ask(client, 2)
    resumed, party = page["entries"][:2]
    assert party["text"].startswith(f"{name}: ") and party["text"].endswith("→ Party")
    assert party["note"] == "Automation · bis 10:16"
    assert resumed["note"] == f"Benutzer {hass_admin_user.name}"
    assert page["filters"]["items"][rid] == name
    assert page["filters"]["item"] == "Rhythmus"

    # The same phase again only changes its end.
    maestro.start_phase(rid, "party", duration=60)
    maestro.start_phase(rid, "party", open_end=True)
    entries = (await _ask(client, 3))["entries"]
    assert [e["kind"] for e in entries[:2]] == ["end", "phase"]
    assert entries[0]["text"] == f"{name}: Party läuft ohne Ende"


async def test_changes_are_logged_once(hass: HomeAssistant, setup_maestro, hass_ws_client, hass_admin_user) -> None:
    maestro = await setup_maestro()
    rid = next(iter(maestro.config["rhythms"]))
    client = await hass_ws_client(hass, await _token(hass, hass_admin_user))
    item = next(s for s in maestro._day_items(rid, local(2026, 12, 14, 0).date()) if s.start > local(2026, 12, 14, 10))
    before = maestro.log._seq
    maestro.move(rid, item.date, item.entry, 10)
    maestro.undo_shift(rid)
    with pytest.raises(HomeAssistantError):
        maestro.undo_shift(rid)
    config = copy.deepcopy(maestro.config)
    await maestro.async_set_config(config)
    config["rhythms"][rid]["name"] = "Neu"
    await maestro.async_set_config(config)
    entries = (await _ask(client))["entries"][: maestro.log._seq - before]
    assert [(e["kind"], e.get("note")) for e in reversed(entries)] == [
        ("day", None),
        ("day", None),
        ("config", "Automation"),
    ]
    assert "am 14.12. verschoben, jetzt " in entries[2]["text"]
    assert entries[0]["text"].startswith("Neu: ")


async def test_filters_and_pages(hass: HomeAssistant, setup_maestro, hass_ws_client, hass_admin_user, freezer) -> None:
    maestro = await setup_maestro()
    client = await hass_ws_client(hass, await _token(hass, hass_admin_user))
    log = maestro.log
    for day in range(1, 6):
        freezer.move_to(local(2027, 1, day, 0, 30))
        log.add("phase", rhythm="a", name="Alex", person="p1", **{"from": "Nacht", "to": f"Phase {day}"})
        log.add("confirm", rhythm="b", name="Büro", phase="Wecker")
    page = await _ask(client, 1, kind="phase", limit=2, item="a")
    assert [e["text"][-1] for e in page["entries"]] == ["5", "4"]
    assert page["more"] is True
    page = await _ask(client, 2, kind="phase", limit=3, item="a", before=page["entries"][-1]["n"])
    assert [e["text"][-1] for e in page["entries"]] == ["3", "2", "1"]
    assert page["more"] is False
    assert "filters" not in page
    assert len((await _ask(client, 3, person="p1"))["entries"]) == 5
    assert (await _ask(client, 4, area="bad"))["entries"] == []
    assert len((await _ask(client, 5, text="BÜRO: wecker"))["entries"]) == 5
    # Days count at home, both included.
    assert len((await _ask(client, 6, start="2027-01-02", end="2027-01-03"))["entries"]) == 4
    # Half past midnight at home was still 2026 in UTC.
    await hass.async_block_till_done()
    assert {p.name for p in _folder(hass).iterdir()} == {"2026.jsonl", "2027.jsonl"}

    hass_admin_user.groups = []
    await client.send_json({"id": 7, "type": f"{DOMAIN}/log"})
    assert (await client.receive_json())["error"]["code"] == "unauthorized"


async def test_survives_restart_and_a_torn_line(hass: HomeAssistant, setup_maestro, freezer) -> None:
    maestro = await setup_maestro()
    rid = next(iter(maestro.config["rhythms"]))
    phase = maestro.current(rid).current["phase"]
    entry = maestro.entry
    await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    log = entry.runtime_data.log
    assert log._seq == 1, "the running phase is not logged again"
    file = _folder(hass) / "2026.jsonl"
    with file.open("a", encoding="utf-8") as handle:
        handle.write('{"n": 2, "ts": "2026')
    await hass.config_entries.async_unload(entry.entry_id)
    freezer.move_to(local(2026, 12, 14, 23, 55))
    await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    entries = list(entry.runtime_data.log.newest_first())
    assert [e["n"] for e in entries] == [2, 1]
    assert entries[0]["before"] == phase
    assert "since" in entries[0]


async def test_disk_full_loses_nothing(hass: HomeAssistant, monkeypatch, caplog) -> None:
    log = LogFile(hass, f"{DOMAIN}.log")
    await log.async_load()
    write = log._append

    def refuse(batch: list) -> None:
        raise OSError("No space left")

    monkeypatch.setattr(log, "_append", refuse)
    log.add("confirm")
    log.add("confirm")
    await hass.async_block_till_done()
    assert caplog.text.count("No space left") == 1
    monkeypatch.setattr(log, "_append", write)
    log.add("confirm")
    await hass.async_block_till_done()
    assert [e["n"] for e in log._entries(log._files()[0])] == [3, 2, 1]
    assert log._pending == []


async def test_removing_maestro_removes_the_log(hass: HomeAssistant, setup_maestro) -> None:
    maestro = await setup_maestro()
    await hass.async_block_till_done()
    assert _folder(hass).exists()
    await hass.config_entries.async_remove(maestro.entry.entry_id)
    await hass.async_block_till_done()
    assert not _folder(hass).exists()


def test_both_languages_are_complete() -> None:
    assert TEXTS["de"].keys() == TEXTS["en"].keys()
    assert TEXTS["de"]["kinds"].keys() == TEXTS["en"]["kinds"].keys()


async def test_a_repeated_write_and_odd_line_breaks(hass: HomeAssistant) -> None:
    log = LogFile(hass, f"{DOMAIN}.log")
    entries = [{"n": n, "ts": "2026-01-01T10:00:00+00:00", "kind": "day", "name": "a\u2028b"} for n in (1, 2, 3)]
    log._append(entries[:2])
    log._append(entries)
    assert [e["n"] for e in log.newest_first()] == [3, 2, 1]


async def test_back_to_the_plan_with_the_same_phase(hass: HomeAssistant, setup_maestro) -> None:
    maestro = await setup_maestro()
    rid = next(iter(maestro.config["rhythms"]))
    current = maestro.current(rid).current
    maestro.start_phase(rid, current["phase"], open_end=True)
    maestro.resume(rid)
    back, opened = list(maestro.log.newest_first())[:2]
    assert (back["kind"], opened["kind"]) == ("end", "end")
    assert "until" in back and "until" not in opened
