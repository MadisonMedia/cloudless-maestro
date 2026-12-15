"""Config flow: one Maestro per installation, with the sidebar as option."""

from __future__ import annotations

from typing import Any

from homeassistant.config_entries import ConfigEntry, ConfigFlow, ConfigFlowResult, OptionsFlow
from homeassistant.core import callback
import voluptuous as vol

from .const import CONF_SIDEBAR, DOMAIN, PANEL_URL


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

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        """Return the options flow."""
        return MaestroOptionsFlow()


class MaestroOptionsFlow(OptionsFlow):
    """Show the Maestro page in the sidebar or not."""

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Ask for the sidebar setting."""
        if user_input is not None:
            return self.async_create_entry(data={**self.config_entry.options, **user_input})
        return self.async_show_form(
            step_id="init",
            data_schema=vol.Schema(
                {vol.Required(CONF_SIDEBAR, default=bool(self.config_entry.options.get(CONF_SIDEBAR, False))): bool}
            ),
            description_placeholders={"url": f"/{PANEL_URL}"},
        )
