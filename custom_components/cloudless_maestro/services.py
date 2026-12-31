"""Actions for automations: start a phase, return to the plan, confirm, snooze."""

from __future__ import annotations

from datetime import datetime, time

from homeassistant.core import HomeAssistant, ServiceCall, callback
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers import device_registry as dr
from homeassistant.util import dt as dt_util
import voluptuous as vol

from .const import DOMAIN
from .maestro import Maestro

ATTR_RHYTHM = "rhythm"
ATTR_PHASE = "phase"
ATTR_DURATION = "duration"
ATTR_UNTIL = "until"
ATTR_OPEN = "open"
ATTR_MINUTES = "minutes"

_RHYTHM = {vol.Required(ATTR_RHYTHM): cv.string}

START_SCHEMA = vol.Schema(
    {
        **_RHYTHM,
        vol.Required(ATTR_PHASE): cv.string,
        vol.Optional(ATTR_DURATION): vol.All(vol.Coerce(int), vol.Range(min=1, max=1440)),
        vol.Optional(ATTR_UNTIL): cv.time,
        vol.Optional(ATTR_OPEN, default=False): cv.boolean,
    }
)
RHYTHM_SCHEMA = vol.Schema(_RHYTHM)
SNOOZE_SCHEMA = vol.Schema({**_RHYTHM, vol.Optional(ATTR_MINUTES): vol.All(vol.Coerce(int), vol.Range(min=1, max=120))})


def _maestro(hass: HomeAssistant) -> Maestro:
    entries = hass.config_entries.async_loaded_entries(DOMAIN)
    if not entries:
        raise ServiceValidationError("Maestro is not set up", translation_domain=DOMAIN, translation_key="not_loaded")
    return entries[0].runtime_data


def _rhythm_id(hass: HomeAssistant, maestro: Maestro, value: str) -> str:
    """Accept a rhythm id or the id of the rhythm's device."""
    if value in maestro.config["rhythms"]:
        return value
    device = dr.async_get(hass).async_get(value)
    if device is not None:
        for domain, identifier in device.identifiers:
            if domain == DOMAIN and identifier in maestro.config["rhythms"]:
                return identifier
    raise ServiceValidationError(
        f"Unknown rhythm {value}",
        translation_domain=DOMAIN,
        translation_key="unknown_rhythm",
        translation_placeholders={"rhythm": value},
    )


def _until(value: time | None) -> datetime | None:
    if value is None:
        return None
    now = dt_util.now()
    return now.replace(hour=value.hour, minute=value.minute, second=0, microsecond=0)


@callback
def async_register_services(hass: HomeAssistant) -> None:
    """Register Maestro's actions."""

    async def start_phase(call: ServiceCall) -> None:
        maestro = _maestro(hass)
        rid = _rhythm_id(hass, maestro, call.data[ATTR_RHYTHM])
        with maestro.acting(call.context.user_id):
            maestro.start_phase(
                rid,
                call.data[ATTR_PHASE],
                duration=call.data.get(ATTR_DURATION),
                until=_until(call.data.get(ATTR_UNTIL)),
                open_end=call.data[ATTR_OPEN],
            )

    async def resume_plan(call: ServiceCall) -> None:
        maestro = _maestro(hass)
        with maestro.acting(call.context.user_id):
            maestro.resume(_rhythm_id(hass, maestro, call.data[ATTR_RHYTHM]))

    async def confirm(call: ServiceCall) -> None:
        maestro = _maestro(hass)
        with maestro.acting(call.context.user_id):
            maestro.confirm(_rhythm_id(hass, maestro, call.data[ATTR_RHYTHM]))

    async def snooze(call: ServiceCall) -> None:
        maestro = _maestro(hass)
        with maestro.acting(call.context.user_id):
            maestro.snooze(_rhythm_id(hass, maestro, call.data[ATTR_RHYTHM]), call.data.get(ATTR_MINUTES))

    hass.services.async_register(DOMAIN, "start_phase", start_phase, schema=START_SCHEMA)
    hass.services.async_register(DOMAIN, "resume_plan", resume_plan, schema=RHYTHM_SCHEMA)
    hass.services.async_register(DOMAIN, "confirm", confirm, schema=RHYTHM_SCHEMA)
    hass.services.async_register(DOMAIN, "snooze", snooze, schema=SNOOZE_SCHEMA)
