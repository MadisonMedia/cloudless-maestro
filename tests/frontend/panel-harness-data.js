// Sample configuration and a mock `hass` for the Maestro page harness.

const t = (time) => ({ type: "time", time });
const P = (id, name, icon, color, extra = {}) => ({
  id, name, icon, color,
  quick: false, duration: null, confirm: false, confirm_label: "", max_wait: 120,
  snooze: false, snooze_minutes: 9, important: false, ...extra,
});

export const CONFIG = {
  phases: {
    nacht: P("nacht", "Nacht", "mdi:weather-night", "indigo"),
    wecker: P("wecker", "Wecker", "mdi:alarm", "orange", { confirm: true, confirm_label: "Aufgestanden", snooze: true, important: true }),
    morgen: P("morgen", "Morgen", "mdi:weather-sunset-up", "yellow"),
    mittag: P("mittag", "Mittag", "mdi:white-balance-sunny", "cyan"),
    nachmittag: P("nachmittag", "Nachmittag", "mdi:weather-partly-cloudy", "mint"),
    abend: P("abend", "Abend", "mdi:weather-sunset-down", "rose"),
    schlafenszeit: P("schlafenszeit", "Schlafenszeit", "mdi:bed", "purple", { confirm: true, confirm_label: "Schlafen gehen" }),
    einschlafen: P("einschlafen", "Einschlafen", "mdi:sleep", "lavender"),
    party: P("party", "Party", "mdi:party-popper", "magenta", { quick: true, duration: null }),
    putzen: P("putzen", "Putzen", "mdi:broom", "green", { quick: true, duration: 120 }),
    duschen: P("duschen", "Duschen", "mdi:shower", "blue", { quick: true, duration: 20 }),
    kochen: P("kochen", "Kochen", "mdi:pot-steam", "#FF8A3D", { quick: true, duration: 60 }),
    lernen: P("lernen", "Lernen", "mdi:school", "cyan"),
    schlafenszeit_2: P("schlafenszeit_2", "Schlafenszeit", "mdi:bed", "purple", { confirm: true, confirm_label: "Gute Nacht" }),
  },
  rhythms: {
    matt: {
      id: "matt", name: "Alex", icon: "mdi:account", kind: "person", base: "nacht",
      phases: ["nacht", "wecker", "morgen", "mittag", "nachmittag", "abend", "schlafenszeit", "einschlafen", "party", "putzen", "duschen", "kochen"],
      routines: {
        werktag: {
          id: "werktag", name: "Werktag",
          entries: [
            { id: "e1", phase: "wecker", start: t("06:30"), end: t("07:00") },
            { id: "e2", phase: "morgen", start: t("07:00"), end: t("11:30") },
            { id: "e3", phase: "mittag", start: t("11:30"), end: t("13:30") },
            { id: "e4", phase: "nachmittag", start: t("13:30"), end: { type: "next" } },
            { id: "e5", phase: "abend", start: { type: "sunset", offset: 0, earliest: "16:00", latest: "20:00" }, end: t("22:30") },
            { id: "e6", phase: "schlafenszeit", start: t("22:30"), end: t("23:00") },
            { id: "e7", phase: "einschlafen", start: t("23:00"), end: t("23:30") },
          ],
        },
        wochenende: {
          id: "wochenende", name: "Wochenende",
          entries: [
            { id: "e1", phase: "wecker", start: t("08:30"), end: t("09:00") },
            { id: "e2", phase: "morgen", start: t("09:00"), end: t("12:30") },
            { id: "e3", phase: "mittag", start: t("12:30"), end: t("14:30") },
            { id: "e4", phase: "nachmittag", start: t("14:30"), end: { type: "next" } },
            { id: "e5", phase: "abend", start: { type: "sunset", offset: 30, earliest: null, latest: null }, end: t("23:00") },
            { id: "e6", phase: "schlafenszeit", start: t("23:00"), end: t("23:30") },
            { id: "e7", phase: "einschlafen", start: t("23:30"), end: t("00:15") },
          ],
        },
      },
      week: ["werktag", "werktag", "werktag", "werktag", "werktag", "wochenende", "wochenende"],
      days: {
        "2026-12-15": { entries: { e1: { start: "06:15" } } },
        "2026-12-24": { routine: "wochenende" },
      },
    },
    kinderzimmer: {
      id: "kinderzimmer", name: "Kinderzimmer", icon: "mdi:teddy-bear", kind: "room", base: "nacht",
      phases: ["nacht", "morgen", "lernen", "kochen", "schlafenszeit_2"],
      routines: {
        schultag: {
          id: "schultag", name: "Schultag",
          entries: [
            { id: "e1", phase: "morgen", start: t("06:45"), end: t("07:30") },
            { id: "e2", phase: "lernen", start: t("14:30"), end: t("16:00") },
            { id: "e3", phase: "kochen", start: t("17:30"), end: t("18:30") },
            { id: "e4", phase: "schlafenszeit_2", start: t("19:30"), end: t("20:00") },
          ],
        },
        wochenende: {
          id: "wochenende", name: "Wochenende",
          entries: [
            { id: "e1", phase: "morgen", start: t("08:00"), end: t("10:00") },
            { id: "e2", phase: "lernen", start: t("10:30"), end: t("11:30") },
            { id: "e3", phase: "kochen", start: t("12:00"), end: t("13:00") },
            { id: "e4", phase: "schlafenszeit_2", start: t("20:00"), end: t("20:30") },
          ],
        },
      },
      week: ["schultag", "schultag", "schultag", "schultag", "schultag", "wochenende", "wochenende"],
      days: {},
    },
  },
  settings: { sidebar: false },
};

const SUN = { rise: 8 * 60 + 16, set: 16 * 60 + 24 };

function minutes(point) {
  if (!point) return null;
  if (point.type === "time") {
    const [h, m] = point.time.split(":").map(Number);
    return h * 60 + m;
  }
  if (point.type === "sunrise" || point.type === "sunset") return (point.type === "sunrise" ? SUN.rise : SUN.set) + (point.offset || 0);
  return null;
}

function dayPlans(config, rhythmId, start, days) {
  const r = config.rhythms[rhythmId];
  const [y, mo, d] = start.split("-").map(Number);
  const out = [];
  for (let i = 0; i < days; i += 1) {
    const date = new Date(y, mo - 1, d + i);
    const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    const weekday = (date.getDay() + 6) % 7;
    const over = r.days?.[iso];
    const routineId = over?.routine || r.week[weekday];
    const routine = r.routines[routineId];
    const items = [];
    const entries = (routine?.entries || []).filter((e) => !over?.entries?.[e.id]?.removed);
    const starts = entries.map((e) => {
      const c = over?.entries?.[e.id];
      return { e, s: c?.start ? minutes({ type: "time", time: c.start }) : minutes(e.start), c };
    }).sort((a, b) => a.s - b.s);
    starts.forEach((x, idx) => {
      let end = x.c?.end ? minutes({ type: "time", time: x.c.end }) : minutes(x.e.end);
      if (end === null) end = idx + 1 < starts.length ? starts[idx + 1].s : starts[0].s + 1440;
      if (end <= x.s) end += 1440;
      const base = date.getTime();
      items.push({
        phase: x.e.phase, entry: x.e.id, changed: !!x.c,
        start: new Date(base + x.s * 60000).toISOString(), end: new Date(base + end * 60000).toISOString(),
        sun_start: x.e.start.type !== "time", sun_end: false,
      });
    });
    out.push({ date: iso, weekday, routine: routine ? { id: routine.id, name: routine.name } : null, changed: !!over, items });
  }
  return out;
}

export function makeHass({ dark = false, language = "de", who = true } = {}) {
  let stored = JSON.parse(JSON.stringify(CONFIG));
  const today = new Date();
  const at = (h, m) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1, h, m).toISOString();
  return {
    language,
    locale: { language },
    themes: { darkMode: dark },
    user: { is_admin: true, name: "Alex" },
    states: { "sun.sun": { state: "below_horizon", attributes: { next_rising: at(8, 16), next_setting: at(16, 24) } } },
    calls: [],
    async callWS(msg) {
      this.calls.push(msg);
      await new Promise((r) => setTimeout(r, 30));
      switch (msg.type) {
        case "cloudless_maestro/config":
          return JSON.parse(JSON.stringify(stored));
        case "cloudless_maestro/save":
          if (!Object.keys(msg.config.rhythms || {}).length) throw { code: "invalid_format", message: "at least one rhythm required" };
          stored = JSON.parse(JSON.stringify(msg.config));
          return {};
        case "cloudless_maestro/who":
          return who
            ? { available: true, persons: [{ id: "p_alex", name: "Alex", picture: null }, { id: "p_kim", name: "Kim", picture: null }], rooms: [{ name: "Bad", person: "p_alex" }, { name: "Küche", person: null }] }
            : { available: false, persons: [], rooms: [] };
        case "cloudless_maestro/rhythms":
          return Object.values(stored.rhythms).map((r) => ({ id: r.id, name: r.name, icon: r.icon, kind: r.kind }));
        case "cloudless_maestro/day_plans":
          return dayPlans(stored, msg.rhythm_id, msg.start, msg.days);
        default:
          throw { code: "unknown_command", message: `Unknown command ${msg.type}` };
      }
    },
  };
}

// A tiny stand-in for <ha-icon>: draws a few line icons for the mdi names used above.
const PATHS = {
  "mdi:weather-night": "M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z",
  "mdi:alarm": "M12 5a8 8 0 1 0 0 16a8 8 0 1 0 0-16z M12 9v4l2 2 M5 3L2 6 M22 6l-3-3 M6.4 18.7L4 21 M17.6 18.7L20 21",
  "mdi:weather-sunset-up": "M12 2v8 M8 6l4-4 4 4 M4.9 10.9l1.4 1.4 M2 18h2 M20 18h2 M19.1 10.9l-1.4 1.4 M22 22H2 M16 18a4 4 0 0 0-8 0",
  "mdi:white-balance-sunny": "M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8z M12 2v2 M12 20v2 M4.9 4.9l1.4 1.4 M17.7 17.7l1.4 1.4 M2 12h2 M20 12h2 M6.3 17.7l-1.4 1.4 M19.1 4.9l-1.4 1.4",
  "mdi:weather-partly-cloudy": "M12 2v2 M4.9 4.9l1.4 1.4 M20 12h2 M19.1 4.9l-1.4 1.4 M15.9 12.7a4 4 0 0 0-5.9-4.1 M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6z",
  "mdi:weather-sunset-down": "M12 10V2 M16 6l-4 4-4-4 M4.9 10.9l1.4 1.4 M2 18h2 M20 18h2 M19.1 10.9l-1.4 1.4 M22 22H2 M16 18a4 4 0 0 0-8 0",
  "mdi:bed": "M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8 M4 10V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4 M12 4v6 M2 18h20",
  "mdi:sleep": "M3 7h7l-7 9h7 M14 11h6l-6 7h6",
  "mdi:party-popper": "M9 18V5l12-2v13 M9 18a3 3 0 1 1-6 0a3 3 0 1 1 6 0z M21 16a3 3 0 1 1-6 0a3 3 0 1 1 6 0z",
  "mdi:broom": "M12 4l1.6 6.4L20 12l-6.4 1.6L12 20l-1.6-6.4L4 12l6.4-1.6z M19 2v4 M17 4h4",
  "mdi:shower": "M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z",
  "mdi:pot-steam": "M4 11h16v5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z M2 11h20 M8 7c0-1 1-1 1-2 M12 7c0-1 1-1 1-2 M16 7c0-1 1-1 1-2",
  "mdi:school": "M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5",
  "mdi:account": "M12 12a4 4 0 1 0 0-8a4 4 0 1 0 0 8z M4 21a8 8 0 0 1 16 0",
  "mdi:teddy-bear": "M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z M8 14s1.5 2 4 2 4-2 4-2 M9 9h.01 M15 9h.01",
};

class FakeIcon extends HTMLElement {
  static get observedAttributes() { return ["icon"]; }
  connectedCallback() { this._draw(); }
  attributeChangedCallback() { this._draw(); }
  _draw() {
    const d = PATHS[this.getAttribute("icon")] || "M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16z";
    this.style.display = "inline-flex";
    this.innerHTML = `<svg viewBox="0 0 24 24" style="width:var(--mdc-icon-size,24px);height:var(--mdc-icon-size,24px)" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"></path></svg>`;
  }
}

export function defineFakes() {
  if (!customElements.get("ha-icon")) customElements.define("ha-icon", FakeIcon);
}
