"""Config flow: one Maestro per installation. Everything else is set on the Maestro page, which the gear opens."""

from __future__ import annotations

from typing import Any

from homeassistant.config_entries import ConfigFlow, ConfigFlowResult
import voluptuous as vol

from .const import CONF_SIDEBAR, DOMAIN


class MaestroConfigFlow(ConfigFlow, domain=DOMAIN):
    """Set up Maestro."""

    VERSION = 1

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Create the entry; everything else happens on the Maestro page."""
        if user_input is not None:
            return self.async_create_entry(title="Maestro", data={}, options={CONF_SIDEBAR: user_input[CONF_SIDEBAR]})
        return self.async_show_form(
            step_id="user",
            data_schema=vol.Schema({vol.Required(CONF_SIDEBAR, default=False): bool}),
        )
