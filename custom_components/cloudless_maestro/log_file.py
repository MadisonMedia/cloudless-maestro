"""Keeps the log of a building block for good, one file per year.

New entries are only appended, so the log may grow for years without slowing anything down.
This file is the same in every Cloudless building block that keeps its log this way.
"""

from __future__ import annotations

import asyncio
from collections.abc import Iterator
import json
import logging
from pathlib import Path
import shutil
from typing import Any

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.storage import STORAGE_DIR
from homeassistant.util import dt as dt_util

_LOGGER = logging.getLogger(__name__)

# How many entries wait in memory at most while the disk refuses them.
MAX_PENDING = 10000


class LogFile:
    """Appends entries to the file of their year and reads them back, newest first."""

    def __init__(self, hass: HomeAssistant, name: str) -> None:
        """`name` is the folder below .storage."""
        self.hass = hass
        self._folder = Path(hass.config.path(STORAGE_DIR, name))
        self._name = name
        self._pending: list[dict[str, Any]] = []
        self._seq = 0
        self._lock = asyncio.Lock()
        self._failed = False

    async def async_load(self) -> None:
        """Find the number of the last entry."""
        try:
            self._seq = await self.hass.async_add_executor_job(self._last_number)
        except OSError as err:
            # The log must not keep a building block from starting. Seconds are above any number so far.
            _LOGGER.warning("Could not read %s: %s", self._name, err)
            self._seq = int(dt_util.utcnow().timestamp())

    @callback
    def add(self, kind: str, **data: Any) -> None:
        """Add an entry and write it soon."""
        self._seq += 1
        entry = {"n": self._seq, "ts": dt_util.utcnow().isoformat(), "kind": kind}
        self._pending.append({**entry, **{k: v for k, v in data.items() if v is not None}})
        del self._pending[:-MAX_PENDING]
        self.hass.async_create_task(self.async_flush(), self._name)

    async def async_flush(self) -> None:
        """Write what is not on the disk yet."""
        async with self._lock:
            if not (batch := list(self._pending)):
                return
            try:
                await self.hass.async_add_executor_job(self._append, batch)
            except OSError as err:
                if not self._failed:
                    _LOGGER.warning("Could not write %s, trying again with the next entry: %s", self._name, err)
                self._failed = True
                return
            self._failed = False
            written = batch[-1]["n"]
            self._pending = [entry for entry in self._pending if entry["n"] > written]

    async def async_remove(self) -> None:
        """Delete the log."""
        await self.hass.async_add_executor_job(lambda: shutil.rmtree(self._folder, ignore_errors=True))

    @callback
    def newest_first(self) -> Iterator[dict[str, Any]]:
        """Return all entries, newest first. Reads files, so go through it outside the event loop."""
        return self._read(list(self._pending))

    # On the disk

    def _files(self) -> list[Path]:
        return sorted(self._folder.glob("[0-9][0-9][0-9][0-9].jsonl"), reverse=True)

    @staticmethod
    def _entries(path: Path) -> Iterator[dict[str, Any]]:
        for line in reversed(path.read_text(encoding="utf-8", errors="replace").split("\n")):
            try:
                entry = json.loads(line)
                if isinstance(entry["n"], int) and isinstance(entry["ts"], str) and isinstance(entry["kind"], str):
                    yield entry
            except (KeyError, TypeError, ValueError):
                # Cut off by a power failure.
                continue

    def _read(self, pending: list[dict[str, Any]]) -> Iterator[dict[str, Any]]:
        yield from reversed(pending)
        # Some of the pending ones may have reached the disk meanwhile, and an interrupted write is repeated.
        below = pending[0]["n"] if pending else None
        for path in self._files():
            for entry in self._entries(path):
                if below is None or entry["n"] < below:
                    below = entry["n"]
                    yield entry

    def _last_number(self) -> int:
        return next((max(e["n"] for e in entries) for p in self._files() if (entries := list(self._entries(p)))), 0)

    def _append(self, batch: list[dict[str, Any]]) -> None:
        self._folder.mkdir(parents=True, exist_ok=True)
        years: dict[str, list[str]] = {}
        for entry in batch:
            years.setdefault(entry["ts"][:4], []).append(json.dumps(entry, ensure_ascii=False, separators=(",", ":")))
        for year, lines in years.items():
            with (self._folder / f"{year}.jsonl").open("a+b") as file:
                if file.tell():
                    file.seek(-1, 2)
                    if file.read(1) != b"\n":
                        lines.insert(0, "")
                file.write(("\n".join(lines) + "\n").encode())
