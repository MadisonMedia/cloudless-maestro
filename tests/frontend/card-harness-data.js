// Sample data for the card harness: snapshots as the backend sends them (see "Entwurf – Umsetzung 0.2.md").

const DAY0 = "2026-12-14"; // a Monday
const OFFSET = "+01:00";

function iso(dayOffset, minutes) {
  const base = new Date(`${DAY0}T00:00:00${OFFSET}`);
  const d = new Date(base.getTime() + dayOffset * 86400000 + minutes * 60000);
  // Local ISO with offset, like the backend.
  const pad = (n) => String(n).padStart(2, "0");
  const local = new Date(d.getTime() + 3600000);
  return `${local.getUTCFullYear()}-${pad(local.getUTCMonth() + 1)}-${pad(local.getUTCDate())}T${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())}:00${OFFSET}`;
}

function dateOf(dayOffset) {
  const d = new Date(`${DAY0}T12:00:00${OFFSET}`);
  d.setUTCDate(d.getUTCDate() + dayOffset);
  return d.toISOString().slice(0, 10);
}

export const PHASES = {
  nacht: { id: "nacht", name: "Nacht", icon: "mdi:weather-night", color: "indigo", quick: false, duration: null, confirm: false, confirm_label: "", snooze: false, snooze_minutes: 9, important: false, base: true },
  wecker: { id: "wecker", name: "Wecker", icon: "mdi:alarm", color: "orange", quick: false, duration: null, confirm: true, confirm_label: "Aufgestanden", snooze: true, snooze_minutes: 9, important: true, base: false },
  morgen: { id: "morgen", name: "Morgen", icon: "mdi:weather-sunset-up", color: "yellow", quick: false, duration: null, confirm: false, confirm_label: "", snooze: false, snooze_minutes: 9, important: false, base: false },
  mittag: { id: "mittag", name: "Mittag", icon: "mdi:white-balance-sunny", color: "cyan", quick: false, duration: null, confirm: false, confirm_label: "", snooze: false, snooze_minutes: 9, important: false, base: false },
  nachmittag: { id: "nachmittag", name: "Nachmittag", icon: "mdi:weather-partly-cloudy", color: "mint", quick: false, duration: null, confirm: false, confirm_label: "", snooze: false, snooze_minutes: 9, important: false, base: false },
  abend: { id: "abend", name: "Abend", icon: "mdi:weather-sunset-down", color: "rose", quick: false, duration: null, confirm: false, confirm_label: "", snooze: false, snooze_minutes: 9, important: false, base: false },
  schlafenszeit: { id: "schlafenszeit", name: "Schlafenszeit", icon: "mdi:bed", color: "purple", quick: false, duration: null, confirm: true, confirm_label: "Schlafen gehen", snooze: false, snooze_minutes: 9, important: false, base: false },
  einschlafen: { id: "einschlafen", name: "Einschlafen", icon: "mdi:sleep", color: "lavender", quick: false, duration: null, confirm: false, confirm_label: "", snooze: false, snooze_minutes: 9, important: false, base: false },
  party: { id: "party", name: "Party", icon: "mdi:party-popper", color: "magenta", quick: true, duration: null, confirm: false, confirm_label: "", snooze: false, snooze_minutes: 9, important: false, base: false },
  putzen: { id: "putzen", name: "Putzen", icon: "mdi:broom", color: "green", quick: true, duration: 120, confirm: false, confirm_label: "", snooze: false, snooze_minutes: 9, important: false, base: false },
  duschen: { id: "duschen", name: "Duschen", icon: "mdi:shower-head", color: "blue", quick: true, duration: 20, confirm: false, confirm_label: "", snooze: false, snooze_minutes: 9, important: false, base: false },
};

const PLAN = [
  ["e1", "wecker", 390, 420],
  ["e2", "morgen", 420, 690],
  ["e3", "mittag", 690, 810],
  ["e4", "nachmittag", 810, 984, true],
  ["e5", "abend", 984, 1350, false, true],
  ["e6", "schlafenszeit", 1350, 1380],
  ["e7", "einschlafen", 1380, 1410],
];

function timeline(now, opts = {}) {
  const out = [];
  let cursor = 0;
  for (let day = 0; day < 3; day++) {
    for (const [entry, phase, a, b, sunEnd, sunStart] of PLAN) {
      const s = day * 1440 + a;
      const e = day * 1440 + b;
      if (s > cursor) out.push({ phase: "nacht", s: cursor, e: s, entry: null, date: null, base: true });
      out.push({ phase, s, e, entry, date: dateOf(day), base: false, sun_start: !!sunStart, sun_end: !!sunEnd });
      cursor = e;
    }
  }
  out.push({ phase: "nacht", s: cursor, e: 2 * 1440 + 1800, entry: null, date: null, base: true });
  return out
    .filter((x) => x.s < 2 * 1440 + 360)
    .map((x) => {
      let status = x.e <= now ? "done" : x.s <= now ? "running" : "planned";
      let end = iso(0, Math.min(x.e, 2 * 1440 + 360));
      if (opts.waiting && x.entry === "e1" && x.date === dateOf(0)) {
        status = "waiting";
        end = null;
      }
      if (opts.changed && x.entry === opts.changed && x.date === dateOf(0)) x.changed = true;
      return {
        phase: x.phase, start: iso(0, x.s), end, entry: x.entry, date: x.date, base: x.base,
        sun_start: !!x.sun_start, sun_end: !!x.sun_end, changed: !!x.changed, status,
      };
    });
}

const common = (now) => ({
  rhythm: { id: "matt", name: "Matt", icon: "mdi:account", kind: "person" },
  now: iso(0, now),
  phases: PHASES,
  days: [
    { date: dateOf(0), weekday: 0, routine: { id: "werktag", name: "Werktag" }, changed: false },
    { date: dateOf(1), weekday: 1, routine: { id: "werktag", name: "Werktag" }, changed: false },
  ],
  sun: [
    { date: dateOf(0), sunrise: iso(0, 496), sunset: iso(0, 984) },
    { date: dateOf(1), sunrise: iso(1, 497), sunset: iso(1, 984) },
  ],
});

export const SCENES = {
  day: {
    now: 556,
    snap: {
      ...common(556),
      current: { phase: "morgen", source: "plan", status: "running", start: iso(0, 420), end: iso(0, 690), planned_end: iso(0, 690), snoozed_until: null, entry: "e2", date: dateOf(0) },
      next: { phase: "mittag", start: iso(0, 690), after_confirm: false },
      plan_now: null,
      override: null,
      timeline: timeline(556, { changed: "e3" }),
    },
  },
  bed: {
    now: 1360,
    snap: {
      ...common(1360),
      current: { phase: "schlafenszeit", source: "plan", status: "running", start: iso(0, 1350), end: iso(0, 1380), planned_end: iso(0, 1380), snoozed_until: null, entry: "e6", date: dateOf(0) },
      next: { phase: "einschlafen", start: iso(0, 1380), after_confirm: true },
      plan_now: null,
      override: null,
      timeline: timeline(1360),
    },
  },
  party: {
    now: 1360,
    snap: {
      ...common(1360),
      current: { phase: "party", source: "special", status: "running", start: iso(0, 1275), end: null, planned_end: null, snoozed_until: null, entry: null, date: null },
      next: null,
      plan_now: { phase: "schlafenszeit", end: iso(0, 1380) },
      override: { phase: "party", kind: "special", start: iso(0, 1275), end: null, capped_by: { phase: "wecker", start: iso(1, 390) } },
      timeline: timeline(1360),
    },
  },
  wecker: {
    now: 424,
    snap: {
      ...common(424),
      current: { phase: "wecker", source: "plan", status: "waiting", start: iso(0, 390), end: null, planned_end: iso(0, 420), snoozed_until: null, entry: "e1", date: dateOf(0) },
      next: { phase: "morgen", start: null, after_confirm: true },
      plan_now: null,
      override: null,
      timeline: timeline(424, { waiting: true }),
    },
  },
};

// Hourly temperatures for three days, a bit of rain in the afternoon.
const TEMPS = [2, 2, 1.5, 1, 1, 0.5, 0, 0, 0.5, 1, 2, 3, 4, 4.5, 5, 5, 4.5, 4, 3, 2.5, 2, 2, 1.5, 1];
const COND = (h) => {
  const hh = h % 24;
  if (hh >= 14 && hh <= 18) return "rainy";
  if (hh < 8 || hh > 17) return hh % 3 === 0 ? "partlycloudy" : "cloudy";
  if (hh >= 11 && hh <= 13) return "sunny";
  return "partlycloudy";
};
const RAIN = { 14: 0.6, 15: 1.4, 16: 2, 17: 1, 18: 0.3 };

export function forecastFrom(nowMin) {
  const out = [];
  const startHour = Math.floor(nowMin / 60);
  for (let h = startHour; h < startHour + 48; h++) {
    const hh = h % 24;
    const prob = RAIN[hh] ? 70 : hh === 21 || hh === 22 ? 45 : 5;
    out.push({ datetime: iso(0, h * 60), condition: COND(h), temperature: TEMPS[hh], precipitation: RAIN[hh] || 0, precipitation_probability: prob });
  }
  return out;
}

export function dailyFrom(_nowMin) {
  return [
    { datetime: iso(0, 0), condition: "rainy", temperature: 7, templow: 1, precipitation: 5.3, precipitation_probability: 80 },
    { datetime: iso(0, 1440), condition: "snowy", temperature: 2, templow: -3, precipitation: 3.1, precipitation_probability: 70 },
    { datetime: iso(0, 2880), condition: "sunny", temperature: 4, templow: -4, precipitation: 0, precipitation_probability: 5 },
  ];
}

export function historyUntil(nowMin) {
  const rows = [];
  for (let h = 0; h * 60 <= nowMin; h++) {
    rows.push({ s: COND(h), a: { temperature: TEMPS[h % 24] }, lu: new Date(iso(0, h * 60)).getTime() / 1000 });
  }
  return rows;
}

export const EVENTS = {
  "calendar.familie": [
    { summary: "Biotonne", start: { date: dateOf(0) }, end: { date: dateOf(1) } },
    { summary: "Zahnarzt", start: { dateTime: iso(0, 600) }, end: { dateTime: iso(0, 660) } },
    { summary: "Kino", start: { dateTime: iso(0, 1215) }, end: { dateTime: iso(0, 1335) } },
  ],
  "calendar.arbeit": [
    { summary: "Teamcall", start: { dateTime: iso(0, 840) }, end: { dateTime: iso(0, 900) } },
    { summary: "Training", start: { dateTime: iso(0, 1050) }, end: { dateTime: iso(0, 1140) } },
  ],
};

export function nowIso(minutes) {
  return iso(0, minutes);
}

export function isoOfMs(ms) {
  const base = new Date(`${DAY0}T00:00:00${OFFSET}`).getTime();
  return iso(0, Math.round((ms - base) / 60000));
}
