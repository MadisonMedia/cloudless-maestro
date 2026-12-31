<img src="https://raw.githubusercontent.com/MadisonMedia/cloudless-maestro/main/custom_components/cloudless_maestro/brand/icon@2x.png" alt="Maestro logo: day above, night below the horizon" width="120">

# Cloudless Maestro

A Home Assistant integration that knows which phase of the day it is. You set up phases such as Morning, Evening or Bedtime once, combine them into routines for workdays and weekends, and Maestro tells your dashboards and automations what applies now and what comes next. When your day changes, you change the plan, not your automations.

[Deutsche Version](README.de.md)

![The Maestro card in light and dark: clock, current and next phase, the day as a strand with weather and events](https://raw.githubusercontent.com/MadisonMedia/cloudless-maestro/main/docs/card-en.png)

![Setting up phases](https://raw.githubusercontent.com/MadisonMedia/cloudless-maestro/main/docs/setup-en.png)

![A routine: phases with start and end](https://raw.githubusercontent.com/MadisonMedia/cloudless-maestro/main/docs/routines-en.png)

> **Beta, and a new start.** Version 0.2 is built anew and does not take over the settings of 0.1. Maestro 0.2 does not switch any devices itself: the light rules, the wake-up fade and the timed device actions of 0.1 are gone for now. If you need them, stay on 0.1.0b4. See [Coming from 0.1](#coming-from-01).

## What you get

- **Rhythms.** A rhythm is a plan of its own for a person or a room, with its own phases, routines, week plan and calendar. Several run side by side.
- **Phases.** Each has a name, an icon and a color. Its key stays the same when you rename it, so automations keep working. One of them is the base phase, for example Night: it applies whenever nothing else does.
- **Shared phases.** Take a phase from another rhythm as a copy, or keep it synced so that both share its settings.
- **Rooms that follow a person.** With Cloudless Who, every room shows the phase of the person it is assigned to.
- **Routines.** Templates for a day, with start and end as a time or following sunrise and sunset, with an offset and *earliest* and *latest*.
- **Week plan and calendar.** A routine per weekday, and changes for single dates.
- **Phases on the spot.** Start Party, Cleaning or Shower from the card, for a duration, until a time or open-ended. The plan goes on underneath.
- **Confirm and snooze.** A phase can hold at its end until someone confirms, such as an alarm with "I'm up", with snooze and a longest wait.
- **Important phases.** When one begins, it ends whatever was started by hand. An open-ended party never swallows the alarm.
- **A log.** Which phase ran when and what started it, with filters and CSV export, on the Cloudless page together with other building blocks. Maestro keeps it until you delete the integration.
- **One card and one setup page**, without YAML, in English and German.

## Install

Requires Home Assistant 2026.11 or newer.

[![Open Home Assistant and show this repository in the Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=MadisonMedia&repository=cloudless-maestro&category=integration)

1. Use the button above, or go to **Settings → Marketplace** and add `https://github.com/MadisonMedia/cloudless-maestro` by link. This needs a connection to GitHub, which the Marketplace asks for.
2. While Maestro is in beta, turn on the switch for pre-releases at the repository, then install it.
3. Restart Home Assistant.

## Set up

[![Open Home Assistant and start setting up Maestro.](https://my.home-assistant.io/badges/config_flow_start.svg)](https://my.home-assistant.io/redirect/config_flow_start/?domain=cloudless_maestro)

Go to **Settings → Devices & services → Add integration → Cloudless Maestro**. Maestro starts with one rhythm, example phases, a workday and a weekend. Change them on the Maestro page, which you reach through **Cloudless** in the settings of Home Assistant, the gear of the integration under Devices & services, the rhythm's device or the card. The sliders in the header turn the entry in the settings off and one in the sidebar on. Only administrators can open it.

1. **Phases:** name, icon, color, and whether the phase appears in the card for a quick start, needs a confirmation or is important.
2. **Routines:** which phase runs from when to when. An end can also be the start of the next entry.
3. **Week plan:** a routine per weekday.
4. **Calendar:** give a single date another routine or other times.

Changes take effect when you choose **Save**.

## The card

Edit a dashboard, add a card and choose **Maestro**, then the rhythm. The card shows the clock, the current and the next phase and the day as a strand, if you like with weather and calendar events. In the evening the next day appears as well.

- **Tap a phase in the strand** to select it: drag its edges or the whole phase to shift it on this day. **Hold** it to start it at once. The editor can swap the two.
- **Quick phases** start with a tap and their default duration. A small bar then offers other durations and **Undo**.
- **Switch** sets any phase, **Shift** changes times, on request with all later phases of the day.
- The editor holds four color styles, sizes, the time window (fixed or rolling), the position of the buttons, weather and calendars.

## How the plan is worked out

- If two entries overlap, the one that starts later wins. If it ends first, the earlier one continues after it. The base phase fills gaps.
- An end before the start lies on the following day.
- A phase that waits for a confirmation delays the ones after it. Their end stays as planned.
- A phase started from the card ends at its own end, or earlier when the plan begins an important phase.
- State survives a restart, including a phase started by hand.

## In automations

Each rhythm is a device:

| Entity | State |
| --- | --- |
| Phase | Key of the current phase. Attributes: name, color, status (`running`, `waiting`, `snoozed`), source (`plan`, `base`, `special`, `manual`), start, end, next phase and routine |
| Next change | When the next phase begins |
| Set phase | A select that sets a phase until the plan's next one |

With Cloudless Who (0.1.0b2 or newer) there is also a sensor for each of its rooms, such as `sensor.bathroom_phase`: the phase of the person the room is assigned to, with `person` and `rhythm` and the same attributes as above. It is unknown while the room has no person, or the person no rhythm. Choose the person of a rhythm on the Maestro page, with the pencil next to the rhythms.

| Action | Purpose |
| --- | --- |
| `cloudless_maestro.start_phase` | Start a phase, with `duration` in minutes, `until` a time, or `open` |
| `cloudless_maestro.resume_plan` | Return to the plan |
| `cloudless_maestro.confirm` | Confirm a waiting phase |
| `cloudless_maestro.snooze` | Snooze a waiting phase |

Every change also fires the event `cloudless_maestro_phase_changed` with `rhythm_id`, `rhythm`, `from`, `to`, `source` and `status`.

```yaml
# Dim the living room when the evening begins
triggers:
  - trigger: state
    entity_id: sensor.my_rhythm_phase
    to: evening
actions:
  - action: light.turn_on
    target:
      area_id: living_room
    data:
      brightness_pct: 40
```

## Coming from 0.1

- Settings are not taken over. Maestro 0.2 starts with the example rhythm. It leaves the entries and files of 0.1 untouched, so you can go back to 0.1.0b4.
- The entities, triggers, conditions, actions and the event of 0.1 no longer exist. Adapt automations that use them.
- Replace the old Maestro card on your dashboards with the new one.
- Maestro now keeps all rhythms in one entry. If you had several, the others show an error under **Devices & services**. Delete them only once you no longer want to go back to 0.1, because their settings for 0.1 go with them.
- The device of 0.1 stays with unavailable entities. You can delete it on its device page.
- The page is no longer in the sidebar by default. Turn a shared entry “Cloudless” on with the sliders in the header of the page.

## Development

```bash
pip install -r requirements_test.txt
pytest -q
ruff check .
```

`tests/frontend/card-harness.html` and `tests/frontend/panel-harness.html` run the real card and setup page against a simulated Home Assistant. Serve the root of the repository with any local web server and open them.

## License

MIT
