// Cloudless Maestro card: clock, current and next phase, the day as a strand with weather and events.
// The shared file carries the same version as this one, so a browser never mixes old and new.
const {
  PALETTE_KEYS,
  PALETTE_LABELS,
  PANEL_PATH,
  escapeHtml,
  fmtDuration,
  fmtHM,
  isoDate,
  lang,
  minutesToHM,
  parseHM,
  phaseColors,
} = await import(`./maestro-shared.js${new URL(import.meta.url).search}`);

const CARD_TYPE = "cloudless-maestro-card";
const EDITOR_TYPE = "cloudless-maestro-card-editor";
const OVERLAY_TYPE = "cloudless-maestro-overlay";
const MIN = 60000;
const HOUR = 3600000;
const DAY = 86400000;
const LONG_PRESS = 450;
const BAR_TIMEOUT = 8000;

const DEFAULTS = {
  clock: true,
  layout: "auto",
  buttons: "auto",
  window_start: "04:00",
  window_end: "01:00",
  next_day: "bedtime",
  palette: "himmel",
  clock_size: 100,
  date: "full",
  date_size: 100,
  phase_size: 100,
  show_next: true,
  show_progress: true,
  button_labels: true,
  window_mode: "fixed",
  window_past: 2,
  window_future: 22,
  strand_size: 100,
  weather: "full",
  weather_tomorrow: true,
  head_weather: true,
  head_event: true,
  show_routine: true,
  tap_action: "select",
};

const NUMBERS = {
  clock_size: [50, 250],
  date_size: [50, 250],
  phase_size: [60, 200],
  strand_size: [50, 250],
  window_past: [0, 12],
  window_future: [4, 30],
};

const STR = {
  de: {
    now: "Jetzt", special: "Sonderphase", manual: "Von Hand",
    until: "bis {t}", left: "noch {d}", since: "seit {t}", open: "offen",
    endReached: "Ende erreicht · wartet seit {d}", snoozeUntil: "schlummert bis {t}",
    next: "Danach", afterConfirm: "nach Bestätigung", inPlan: "Im Plan", planUntil: "bis {t}",
    back: "Zurück zum Plan", setEnd: "Ende festlegen", switch: "Phase wechseln", shift: "Verschieben",
    snooze: "Schlummern", confirm: "Bestätigen", settings: "Einrichtung öffnen",
    cappedBy: "spätestens {t} · {p}", tomorrow: "Morgen", tomorrowAt: "Weckzeit {t}",
    fromTo: "{a}–{b}", lightFrom: "ab {t}",
    chooseRhythm: "Bitte im Karteneditor einen Rhythmus wählen.", loading: "Maestro lädt …",
    notFound: "Rhythmus nicht gefunden. Bitte im Karteneditor neu wählen.",
    untilTime: "bis …", openEnd: "offen", undo: "Rückgängig", done: "Fertig",
    running: "{p} läuft", barUntil: "{p} · bis {t}", barOpen: "{p} · offen",
    untilWhen: "Bis wann?", untilNext: "Bis {p} ({t})", cancel: "Abbrechen", apply: "Übernehmen",
    doSwitch: "Wechseln", start: "Beginn", end: "Ende", alarm: "Weckzeit", later: "Spätere Phasen mitschieben",
    laterOff: "Aus: die folgende Phase rückt nur mit, wenn sie direkt anschließt",
    laterOn: "An: alle späteren Phasen des Tages wandern mit",
    resetDay: "Tag zurücksetzen", onlyThisDay: "Gilt nur für {d}. Dauerhaft änderst du es im Tagesablauf „{r}“.",
    earlier: "5 Minuten früher", laterBtn: "5 Minuten später",
    movedEnd: "{p} endet {d} um {t}.", movedStart: "{p} beginnt {d} um {t}.", movedAll: "{p} läuft {d} von {a} bis {b}.",
    startsNow: "{p} beginnt jetzt.", jumpTo: "{p} jetzt bis {t}.", jumpOpen: "{p} jetzt, offen.", jumpBack: "Zurück zu {p} bis {t}.",
    today: "heute", onDay: "am {d}", allDay: "ganztägig", noRhythm: "Keine Rhythmen gefunden.",
    error: "Das hat nicht geklappt: {e}", mm: "{v} mm", prob: "{v} %",
    restore: "Zum Plan", restored: "Wieder nach Plan.", adjusted: "Angepasst", startNow: "Jetzt starten", backTo: "Wieder aktivieren", endNow: "Jetzt beenden",
    qSwitch: "Wechseln", qShift: "Verschieben", qSetup: "Einrichten",
    dry: "trocken", rainMM: "Regen {v} mm", rainProb: "Regen {v} %", snow: "Schnee", snowRain: "Schneeregen",
    rainFrom: "Regen ab {t}", rainNow: "Regen jetzt", hiLo: "{h}° / {l}°",
    evNow: "läuft bis {t}", evIn: "in {d}", evTomorrow: "morgen {t}",
  },
  en: {
    now: "Now", special: "Special phase", manual: "Manual",
    until: "until {t}", left: "{d} left", since: "since {t}", open: "open",
    endReached: "End reached · waiting for {d}", snoozeUntil: "snoozing until {t}",
    next: "Next", afterConfirm: "after confirmation", inPlan: "Plan", planUntil: "until {t}",
    back: "Back to plan", setEnd: "Set end", switch: "Switch phase", shift: "Shift",
    snooze: "Snooze", confirm: "Confirm", settings: "Open setup",
    cappedBy: "at the latest {t} · {p}", tomorrow: "Tomorrow", tomorrowAt: "Alarm {t}",
    fromTo: "{a}–{b}", lightFrom: "from {t}",
    chooseRhythm: "Please choose a rhythm in the card editor.", loading: "Loading Maestro …",
    notFound: "Rhythm not found. Please choose it again in the card editor.",
    untilTime: "until …", openEnd: "open", undo: "Undo", done: "Done",
    running: "{p} is running", barUntil: "{p} · until {t}", barOpen: "{p} · open",
    untilWhen: "Until when?", untilNext: "Until {p} ({t})", cancel: "Cancel", apply: "Apply",
    doSwitch: "Switch", start: "Start", end: "End", alarm: "Alarm time", later: "Shift later phases too",
    laterOff: "Off: only a directly following phase moves along",
    laterOn: "On: all later phases of the day move along",
    resetDay: "Reset day", onlyThisDay: "Applies to {d} only. Change the routine “{r}” to make it permanent.",
    earlier: "5 minutes earlier", laterBtn: "5 minutes later",
    movedEnd: "{p} ends {d} at {t}.", movedStart: "{p} starts {d} at {t}.", movedAll: "{p} runs {d} from {a} to {b}.",
    startsNow: "{p} starts now.", jumpTo: "{p} now until {t}.", jumpOpen: "{p} now, open.", jumpBack: "Back to {p} until {t}.",
    today: "today", onDay: "on {d}", allDay: "all day", noRhythm: "No rhythms found.",
    error: "That did not work: {e}", mm: "{v} mm", prob: "{v} %",
    restore: "To plan", restored: "Back on plan.", adjusted: "Adjusted", startNow: "Start now", backTo: "Activate again", endNow: "End now",
    qSwitch: "Switch", qShift: "Shift", qSetup: "Setup",
    dry: "dry", rainMM: "Rain {v} mm", rainProb: "Rain {v} %", snow: "Snow", snowRain: "Sleet",
    rainFrom: "Rain from {t}", rainNow: "Raining", hiLo: "{h}° / {l}°",
    evNow: "until {t}", evIn: "in {d}", evTomorrow: "tomorrow {t}",
  },
};

const EDITOR_STR = {
  de: {
    rhythm: "Rhythmus", palette: "Farbstil", clock: "Uhr, Wochentag und Datum", weather_entity: "Wetter",
    calendar_entities: "Kalender für Termine", layout: "Aufteilung", buttons: "Knöpfe", window_start: "Zeitfenster ab",
    window_end: "Zeitfenster bis", next_day: "Folgetag zeigen",
    l_auto: "Automatisch", l_wide: "Breit", l_compact: "Kompakt",
    b_auto: "Automatisch", b_top: "Oben", b_bottom: "Unten", b_none: "Keine",
    n_bedtime: "Ab der Schlafenszeit", n_always: "Immer", n_never: "Nie",
    sec_look: "Aussehen", sec_clock: "Uhr und Datum", sec_phase: "Phase und Knöpfe", sec_strand: "Zeitstrang",
    sec_weather: "Wetter und Termine",
    clock_size: "Größe der Uhrzeit", date: "Wochentag und Datum", date_size: "Größe von Wochentag und Datum",
    d_full: "Wochentag und Datum", d_weekday: "Nur Wochentag", d_date: "Nur Datum", d_none: "Nichts",
    phase_size: "Größe der Phase", show_next: "Nächste Phase zeigen", show_progress: "Fortschrittsbalken zeigen",
    button_labels: "Beschriftung unter den Knöpfen",
    window_mode: "Zeitfenster", w_fixed: "Fest (von – bis)", w_rolling: "Fließend um die aktuelle Zeit",
    window_past: "Stunden zurück", window_future: "Stunden voraus", strand_size: "Höhe des Strangs",
    weather: "Wetter im Strang", wx_full: "Kurve, Werte und Regen", wx_values: "Werte und Regen", wx_rain: "Nur Regen", wx_off: "Aus",
    show_routine: "Tagesablauf beim Datum zeigen", tap_action: "Antippen im Strang",
    t_select: "Auswählen (Halten startet sofort)", t_jump: "Sofort starten (Halten wählt aus)",
    weather_tomorrow: "Wetter am Folgetag", head_weather: "Wetter jetzt oben (breite Karte)", head_event: "Nächster Termin oben (breite Karte)",
  },
  en: {
    rhythm: "Rhythm", palette: "Colour style", clock: "Clock, weekday and date", weather_entity: "Weather",
    calendar_entities: "Calendars for events", layout: "Layout", buttons: "Buttons", window_start: "Time window from",
    window_end: "Time window until", next_day: "Show next day",
    l_auto: "Automatic", l_wide: "Wide", l_compact: "Compact",
    b_auto: "Automatic", b_top: "Top", b_bottom: "Bottom", b_none: "None",
    n_bedtime: "From bedtime", n_always: "Always", n_never: "Never",
    sec_look: "Appearance", sec_clock: "Clock and date", sec_phase: "Phase and buttons", sec_strand: "Strand",
    sec_weather: "Weather and events",
    clock_size: "Clock size", date: "Weekday and date", date_size: "Weekday and date size",
    d_full: "Weekday and date", d_weekday: "Weekday only", d_date: "Date only", d_none: "Nothing",
    phase_size: "Phase size", show_next: "Show next phase", show_progress: "Show progress bar",
    button_labels: "Labels under the buttons",
    window_mode: "Time window", w_fixed: "Fixed (from – until)", w_rolling: "Rolling around now",
    window_past: "Hours back", window_future: "Hours ahead", strand_size: "Strand height",
    weather: "Weather in the strand", wx_full: "Curve, values and rain", wx_values: "Values and rain", wx_rain: "Rain only", wx_off: "Off",
    show_routine: "Show the routine with the date", tap_action: "Tap in the strand",
    t_select: "Select (hold starts at once)", t_jump: "Start at once (hold selects)",
    weather_tomorrow: "Weather for the next day", head_weather: "Current weather at the top (wide card)", head_event: "Next event at the top (wide card)",
  },
};

function tr(l, key, vars = {}) {
  let s = (STR[l] && STR[l][key]) || STR.en[key] || key;
  for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(v);
  return s;
}

const WEATHER_ICONS = {
  "clear-night": "mdi:weather-night",
  cloudy: "mdi:weather-cloudy",
  exceptional: "mdi:alert-circle-outline",
  fog: "mdi:weather-fog",
  hail: "mdi:weather-hail",
  lightning: "mdi:weather-lightning",
  "lightning-rainy": "mdi:weather-lightning-rainy",
  partlycloudy: "mdi:weather-partly-cloudy",
  pouring: "mdi:weather-pouring",
  rainy: "mdi:weather-rainy",
  snowy: "mdi:weather-snowy",
  "snowy-rainy": "mdi:weather-snowy-rainy",
  sunny: "mdi:weather-sunny",
  windy: "mdi:weather-windy",
  "windy-variant": "mdi:weather-windy-variant",
};
const NIGHT_ICONS = { sunny: "mdi:weather-night", partlycloudy: "mdi:weather-night-partly-cloudy" };

const CAL_COLORS = ["#7FA8FF", "#F2B84B", "#E98AC0", "#4FD1B5", "#B99BFF", "#FF8F6B"];

function cleanHM(value, fallback) {
  if (typeof value !== "string") return fallback;
  const m = /^(\d{1,2}):(\d{2})/.exec(value.trim());
  return m ? `${m[1].padStart(2, "0")}:${m[2]}` : fallback;
}

function fmtTemp(t) {
  return typeof t === "number" ? String(Math.round(t)).replace("-", "−") : "–";
}

function midnight(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

function minutesOfDay(date) {
  return date.getHours() * 60 + date.getMinutes();
}

function num(v, digits = 3) {
  return +Number(v).toFixed(digits);
}

/** Smooth path through points (Catmull-Rom as cubic Béziers). */
function smoothPath(pts) {
  if (!pts.length) return "";
  const f = (v) => +v.toFixed(2);
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    d += ` C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
}

// --- DOM patching ------------------------------------------------------------------------------
// Rendering builds HTML; morph() applies it to the live DOM so nodes stay and CSS transitions run.
// Children match by data-key, otherwise by position and tag. Nodes with data-leave fade out first.

function nodeKey(n) {
  return n.nodeType === 1 ? n.getAttribute("data-key") : null;
}

function sameKind(a, b) {
  if (a.nodeType !== b.nodeType) return false;
  if (a.nodeType !== 1) return true;
  return a.tagName === b.tagName && nodeKey(a) === nodeKey(b);
}

function patchAttributes(o, n) {
  for (const { name } of Array.from(o.attributes)) {
    if (!n.hasAttribute(name)) o.removeAttribute(name);
  }
  for (const { name, value } of Array.from(n.attributes)) {
    if (name === "value" && o === o.getRootNode().activeElement) continue;
    if (o.getAttribute(name) !== value) o.setAttribute(name, value);
  }
  if (o.tagName === "INPUT" && o !== o.getRootNode().activeElement && o.value !== (n.getAttribute("value") || "")) {
    o.value = n.getAttribute("value") || "";
  }
}

function patchNode(o, n) {
  if (o.nodeType === 3 || o.nodeType === 8) {
    if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue;
    return;
  }
  patchAttributes(o, n);
  if (o.tagName.includes("-") && o.tagName !== "HA-CARD") return; // custom elements render themselves
  patchChildren(o, n);
}

function nextLive(node) {
  let s = node ? node.nextSibling : null;
  while (s && s.nodeType === 1 && s.classList.contains("leaving")) s = s.nextSibling;
  return s;
}

function patchChildren(oldP, newP) {
  const oldKids = Array.from(oldP.childNodes).filter((n) => !(n.nodeType === 1 && n.classList.contains("leaving")));
  const keyed = new Map();
  const unkeyed = [];
  for (const n of oldKids) {
    const k = nodeKey(n);
    if (k) keyed.set(k, n);
    else unkeyed.push(n);
  }
  let ui = 0;
  const result = [];
  for (const nn of Array.from(newP.childNodes)) {
    const k = nodeKey(nn);
    let on = null;
    if (k) {
      on = keyed.get(k) || null;
      if (on) keyed.delete(k);
    } else if (ui < unkeyed.length && sameKind(unkeyed[ui], nn)) {
      on = unkeyed[ui++];
    }
    if (on) {
      patchNode(on, nn);
      result.push(on);
    } else {
      result.push(nn);
    }
  }
  const used = new Set(result);
  for (const n of oldKids) {
    if (used.has(n)) continue;
    if (n.nodeType === 1 && n.hasAttribute("data-leave") && !REDUCED()) {
      n.classList.add("leaving");
      setTimeout(() => n.remove(), 280);
    } else {
      n.remove();
    }
  }
  let ref = null;
  for (let j = result.length - 1; j >= 0; j--) {
    const n = result[j];
    if (n.parentNode !== oldP || nextLive(n) !== ref) oldP.insertBefore(n, ref);
    ref = n;
  }
}

function morph(parent, html) {
  const tpl = document.createElement("template");
  tpl.innerHTML = html;
  patchChildren(parent, tpl.content);
}

function REDUCED() {
  return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// --- styles ------------------------------------------------------------------------------------

const EASE = "cubic-bezier(.22,.8,.24,1)";

const STYLE = `
:host { display: block; }
ha-card { position: relative; overflow: hidden; padding: var(--mc-pad, 18px); box-sizing: border-box;
  background: var(--mc-ambient, linear-gradient(transparent, transparent)), var(--ha-card-background, var(--card-background-color, #fff));
  --ink: var(--primary-text-color, #15171c); --mut: var(--secondary-text-color, #5b6270);
  --line: var(--divider-color, rgba(127,127,127,.2)); --track: color-mix(in srgb, var(--ink) 7%, transparent);
  --chip: color-mix(in srgb, var(--ink) 5%, transparent); --night: color-mix(in srgb, #5a6ad8 10%, transparent);
  --cardbg: var(--ha-card-background, var(--card-background-color, #fff)); color: var(--ink); }
.root { display: flex; flex-direction: column; gap: 16px; }
button { font: inherit; color: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; transition: transform .12s ease, background-color .2s ease, opacity .2s ease; }
button:active { transform: scale(.96); }
ha-icon { display: inline-flex; }
.msg { color: var(--mut); padding: 6px 0; }
.head { display: flex; flex-wrap: wrap; align-items: center; column-gap: 24px; row-gap: 14px; }
.clock { display: flex; align-items: center; gap: calc(12px * var(--mc-cs, 1)); flex: 0 0 auto; }
.clock .time { font-size: var(--mc-clock, 50px); font-weight: 300; letter-spacing: -0.03em; line-height: 1; font-variant-numeric: tabular-nums; }
.clock .date { display: flex; flex-direction: column; gap: 2px; }
.clock .wd { font-size: calc(16px * var(--mc-ds, 1)); font-weight: 500; line-height: 1.15; }
.clock .dm.rt { opacity: .85; }
.clock .dm { font-size: calc(13px * var(--mc-ds, 1)); color: var(--mut); white-space: nowrap; }
.vdiv { width: 1px; height: 44px; background: var(--line); flex: none; }
.now { flex: 1 1 260px; min-width: 0; display: flex; align-items: center; gap: 12px; animation: fadein .45s ${EASE}; }
.tile { width: calc(44px * var(--mc-ps, 1)); height: calc(44px * var(--mc-ps, 1)); border-radius: calc(14px * var(--mc-ps, 1)); display: flex; align-items: center; justify-content: center; flex: none; --mdc-icon-size: 22px; position: relative; transition: box-shadow .4s ease; }
.tile.pulse::after { content: ""; position: absolute; inset: -4px; border-radius: 17px; border: 1.5px solid var(--mc-cur, #fff); animation: mcp 1.8s ease-out infinite; }
@keyframes mcp { 0% { opacity: .7; transform: scale(1); } 100% { opacity: 0; transform: scale(1.25); } }
@keyframes fadein { from { opacity: 0; transform: translateY(3px); } }
.nowtext { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 1px; }
.name { font-size: calc(21px * var(--mc-ps, 1)); font-weight: 500; letter-spacing: -0.005em; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.name small { font-size: 11px; font-weight: 500; letter-spacing: .07em; text-transform: uppercase; color: var(--mut); margin-left: 8px; vertical-align: 3px; }
.status { font-size: 12.5px; color: var(--mut); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: flex; align-items: center; gap: 6px; }
.status .sep { opacity: .5; }
.status b { color: var(--ink); font-weight: 500; }
.prog { display: block; height: 3px; max-width: 220px; border-radius: 2px; background: var(--track); overflow: hidden; margin-top: 5px; }
.prog > span { display: block; height: 100%; border-radius: 2px; transition: width .8s ${EASE}; }
.dot { width: 8px; height: 8px; border-radius: 50%; flex: none; display: inline-block; }
.btns.top { display: flex; align-items: flex-start; gap: 4px; margin-left: auto; flex: 0 0 auto; }
.btns.top.plain { align-items: center; }
.btns.top.nolabel .ql { display: none; }
.btns.top.nolabel .q { min-width: 40px; }
.btns.top .q { padding: 0 3px; }
.btns.top .ib { width: 34px; height: 34px; }
.q .qi.neu { background: transparent; border: 1px solid var(--line); color: var(--mut); box-shadow: none; box-sizing: border-box; }
.q .qi.neu.bare { border-color: transparent; }
.hinfo { display: flex; align-items: center; gap: 22px; flex: 0 1 auto; min-width: 0; animation: fadein .45s ${EASE}; }
.hinfo .vdiv { height: 36px; }
.hw, .he { display: flex; align-items: center; gap: 10px; min-width: 0; }
.hw > ha-icon { --mdc-icon-size: 30px; color: var(--ink); }
.hw .ht { font-size: 22px; font-weight: 400; line-height: 1.1; font-variant-numeric: tabular-nums; }
.hcol { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.hs { font-size: 12px; color: var(--mut); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: flex; align-items: center; gap: 4px; --mdc-icon-size: 13px; }
.hs.rain { color: #2F8EF0; }
.he .het { font-size: 14px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 240px; }
.he .dot { width: 9px; height: 9px; }
.q { min-width: 50px; border: 0; background: transparent; display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 0; }
.q .qi { width: 34px; height: 34px; border-radius: 11px; display: flex; align-items: center; justify-content: center; --mdc-icon-size: 18px; box-shadow: inset 0 1px 0 rgba(255,255,255,.3); transition: transform .12s ease; }
.q:hover .qi { transform: translateY(-1px); }
.q .ql { font-size: 10.5px; color: var(--mut); white-space: nowrap; }
.ib { width: 36px; height: 36px; border-radius: 11px; border: 1px solid var(--line); background: transparent; display: flex; align-items: center; justify-content: center; --mdc-icon-size: 18px; flex: none; color: var(--mut); }
.ib.plain { border: 0; }
.ib:hover, .chipb:hover, .sec:hover, .bc:hover { background: var(--chip); }
.pri { height: 40px; border-radius: 12px; border: 0; display: flex; align-items: center; justify-content: center; gap: 8px; padding: 0 16px; font-size: 14px; font-weight: 500; --mdc-icon-size: 18px; box-shadow: inset 0 1px 0 rgba(255,255,255,.3); white-space: nowrap; }
.sec { height: 40px; border-radius: 12px; border: 1px solid var(--line); background: transparent; display: flex; align-items: center; justify-content: center; gap: 7px; padding: 0 14px; font-size: 13.5px; font-weight: 500; --mdc-icon-size: 17px; white-space: nowrap; }
.sec small { color: var(--mut); font-weight: 400; font-size: 12.5px; }
.capped { font-size: 12px; color: var(--mut); white-space: nowrap; }
.gear { position: absolute; top: 8px; right: 8px; }
.qbar { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; padding: 7px 8px 7px 12px; border-radius: 14px; background: var(--chip); font-size: 13px; animation: slidein .35s ${EASE}; }
.qbar.leaving, .toast.leaving { animation: slideout .26s ease forwards; }
@keyframes slidein { from { opacity: 0; transform: translateY(-6px); } }
@keyframes slideout { to { opacity: 0; transform: translateY(-6px); } }
.qbar .bt { display: flex; align-items: center; gap: 8px; min-width: 0; flex: 1 1 150px; white-space: nowrap; }
.qbar .bt b { font-weight: 500; overflow: hidden; text-overflow: ellipsis; }
.qbar .bt small { color: var(--mut); font-size: 12px; }
.qbar .bcs { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; }
.bc { height: 30px; border-radius: 15px; border: 1px solid var(--line); background: transparent; padding: 0 11px; font-size: 12.5px; font-weight: 500; white-space: nowrap; }
.bc.on { background: var(--ink); color: var(--cardbg); border-color: transparent; }
.bc.undo { border: 0; color: var(--primary-color, #3a56d4); }
.qbar input[type=time] { font: inherit; font-size: 13px; height: 30px; padding: 0 8px; border-radius: 15px; border: 1px solid var(--line); background: transparent; color: inherit; color-scheme: light dark; }
.tl { position: relative; padding-top: 2px; touch-action: pan-y; }
.wx { position: relative; height: var(--mc-wx, 56px); border-radius: 10px; overflow: hidden; margin-bottom: 6px; }
.wx .night { position: absolute; top: 0; bottom: 0; background: var(--night); }
.wx .rain { position: absolute; bottom: 0; width: 8px; margin-left: -4px; border-radius: 2px 2px 0 0; background: linear-gradient(180deg, #6DD5FA, #1E8EFF); opacity: .55; }
.wx .rtag { position: absolute; bottom: 13px; display: flex; align-items: center; gap: 2px; padding: 1px 6px 1px 3px; border-radius: 8px; font-size: 10.5px; font-weight: 500; color: #2F8EF0; background: color-mix(in srgb, var(--cardbg) 82%, transparent); --mdc-icon-size: 13px; white-space: nowrap; }
.wx svg.curve { position: absolute; left: 0; top: 28px; width: 100%; height: calc(var(--mc-wx, 56px) - 30px); overflow: visible; }
.wx .wi { position: absolute; top: 1px; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; gap: 0; --mdc-icon-size: 16px; color: var(--ink); }
.wx .wi span { font-size: 11px; font-weight: 500; font-variant-numeric: tabular-nums; }
.tmr { position: absolute; top: 0; bottom: 0; right: 0; pointer-events: none; border-left: 1.5px dashed color-mix(in srgb, var(--ink) 35%, transparent);
  background: color-mix(in srgb, #000 var(--mc-tmr, 6%), transparent); transition: left .8s ${EASE}; }
.past { position: absolute; top: 0; bottom: 0; left: 0; background: var(--cardbg); opacity: .5; pointer-events: none; transition: width .8s ${EASE}; }
.ovl { position: relative; height: 6px; margin-bottom: 6px; animation: growin .45s ${EASE}; transform-origin: left center; }
.ovl.leaving { animation: shrinkout .28s ease forwards; }
@keyframes growin { from { opacity: 0; transform: scaleX(.85); } }
@keyframes shrinkout { to { opacity: 0; transform: scaleY(0); } }
.ovl .bar { position: absolute; top: 0; bottom: 0; border-radius: 3px; transition: left .4s ${EASE}, width .6s ${EASE}; }
.ovl .dash { position: absolute; top: 2px; height: 2px; transition: left .6s ${EASE}, width .6s ${EASE}; }
.strand { position: relative; border-radius: 12px; overflow: hidden; background: var(--track); user-select: none; -webkit-user-select: none; }
.seg { position: absolute; top: 0; bottom: 0; border-radius: 4px; display: flex; align-items: center; gap: 6px; box-sizing: border-box; overflow: hidden; white-space: nowrap; --mdc-icon-size: 15px; cursor: pointer;
  transition: left .42s ${EASE}, width .42s ${EASE}, opacity .3s ease, box-shadow .3s ease, filter .2s ease; }
.strand.dragging .seg, .strand.dragging .handle { transition: none; }
.seg:hover { filter: brightness(1.06); }
.seg .sn { font-size: 13px; font-weight: 500; }
.seg .st { font-size: 11.5px; opacity: .72; font-variant-numeric: tabular-nums; }
.seg.wait::after { content: ""; position: absolute; inset: 0; background: repeating-linear-gradient(135deg, rgba(255,255,255,.26) 0 5px, transparent 5px 10px); }
.seg.chg::before { content: ""; position: absolute; top: 4px; right: 4px; width: 5px; height: 5px; border-radius: 50%; background: currentColor; opacity: .5; }
.seg.hit { animation: hit .5s ease; }
@keyframes hit { 0% { filter: brightness(1); } 30% { filter: brightness(1.25); box-shadow: inset 0 0 0 2px rgba(255,255,255,.95); } 100% { filter: brightness(1); } }
.seg .press { position: absolute; left: 0; top: 0; bottom: 0; width: 100%; background: rgba(255,255,255,.28); transform-origin: left center; transform: scaleX(0); pointer-events: none; }
.seg.pressing .press { animation: press ${LONG_PRESS}ms linear forwards; }
@keyframes press { to { transform: scaleX(1); } }
.handle { position: absolute; top: 50%; width: 10px; height: 74%; transform: translate(-50%, -50%); border-radius: 5px; background: #fff; box-shadow: 0 0 0 3px rgba(255,255,255,.2), 0 2px 8px rgba(0,0,0,.4); cursor: ew-resize; z-index: 2; touch-action: none; transition: left .42s ${EASE}; animation: fadein .25s ease; }
.tip { position: absolute; transform: translateX(-50%); font-size: 12px; font-weight: 500; padding: 4px 9px; border-radius: 8px; background: var(--ink); color: var(--cardbg); white-space: nowrap; pointer-events: none; z-index: 3; }
.ev { position: relative; margin-top: 8px; }
.ev .e { position: absolute; height: 24px; border-radius: 7px; background: var(--chip); overflow: hidden; display: flex; align-items: center; gap: 5px; padding: 0 8px; box-sizing: border-box; font-size: 11.5px; white-space: nowrap; }
.ev .e.ad { border: 1px dashed var(--line); background: transparent; color: var(--mut); }
.ev .e .et { color: var(--mut); font-variant-numeric: tabular-nums; }
.ev .e .en { font-weight: 500; overflow: hidden; text-overflow: ellipsis; }
.ev .e .ed { position: absolute; left: 0; bottom: 0; height: 2px; }
.axis { position: relative; height: 14px; margin-top: 6px; font-size: 10.5px; color: var(--mut); font-variant-numeric: tabular-nums; }
.axis span { position: absolute; top: 0; transform: translateX(-50%); white-space: nowrap; display: flex; align-items: center; gap: 2px; --mdc-icon-size: 12px; }
.axis span.sun { font-weight: 500; }
.axis span.day { font-weight: 600; color: var(--ink); }
.wx.rainonly .rtag { bottom: 6px; }
.nowline { position: absolute; top: 0; bottom: 18px; width: 2px; margin-left: -1px; background: var(--ink); border-radius: 1px; pointer-events: none; z-index: 1; transition: left .9s ${EASE}; }
.nowline::before { content: ""; position: absolute; top: -2px; left: -2px; width: 6px; height: 6px; border-radius: 50%; background: var(--ink); }
.selbar { display: flex; align-items: center; gap: 10px; margin-top: 10px; padding: 6px 6px 6px 12px; border-radius: 12px; background: var(--chip); font-size: 13px; animation: slidein .3s ${EASE}; }
.selbar.leaving { animation: slideout .26s ease forwards; }
.selbar .sx { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; white-space: nowrap; overflow: hidden; }
.selbar .sx b { font-weight: 500; }
.selbar .sb { height: 32px; border-radius: 10px; border: 1px solid var(--line); background: transparent; padding: 0 11px; font-size: 12.5px; font-weight: 500; display: flex; align-items: center; gap: 6px; --mdc-icon-size: 15px; }
.nd { border-top: 1px solid var(--line); padding-top: 14px; display: flex; flex-wrap: wrap; align-items: center; column-gap: 24px; row-gap: 10px; animation: slidein .4s ${EASE}; }
.nd.leaving { animation: slideout .26s ease forwards; }
.nd .ndl { flex: 0 0 170px; display: flex; flex-direction: column; gap: 1px; }
.nd .ndl .t0 { font-size: 10.5px; font-weight: 500; letter-spacing: .08em; text-transform: uppercase; color: var(--mut); }
.nd .ndl .t1 { font-size: 15px; font-weight: 500; }
.nd .ndl .t2 { font-size: 12px; color: var(--mut); }
.nd .nds { flex: 1 1 260px; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.nd .mini { position: relative; height: 16px; border-radius: 6px; overflow: hidden; background: var(--track); }
.nd .mini div { position: absolute; top: 0; bottom: 0; border-radius: 3px; transition: left .42s ${EASE}, width .42s ${EASE}; }
.nd .ndx { flex: 0 0 auto; display: flex; align-items: center; gap: 8px; --mdc-icon-size: 24px; }
.nd .ndx .t { font-size: 14px; font-weight: 500; font-variant-numeric: tabular-nums; }
.nd .ndx .r { font-size: 12px; color: var(--mut); }
.nd .ndx .r.wet { color: #2F8EF0; }
.nd .ndw { flex: 0 0 auto; display: flex; align-items: center; gap: 10px; }
.nd .ndw .wt { width: 32px; height: 32px; border-radius: 10px; display: flex; align-items: center; justify-content: center; --mdc-icon-size: 17px; box-shadow: inset 0 1px 0 rgba(255,255,255,.3); }
.nd .ndw .wx1 { font-size: 14px; font-weight: 500; }
.nd .ndw .wx2 { font-size: 12px; color: var(--mut); }
.bottom { display: flex; flex-direction: column; gap: 8px; }
.qgrid { display: grid; grid-template-columns: repeat(auto-fit, minmax(96px, 1fr)); gap: 6px; }
.chipb { height: 42px; border-radius: 12px; border: 1px solid var(--line); background: transparent; display: flex; align-items: center; gap: 8px; padding: 0 8px; text-align: left; min-width: 0; }
.chipb .ci { width: 26px; height: 26px; border-radius: 8px; display: flex; align-items: center; justify-content: center; flex: none; --mdc-icon-size: 15px; box-shadow: inset 0 1px 0 rgba(255,255,255,.3); }
.chipb .ct { display: flex; flex-direction: column; line-height: 1.15; min-width: 0; }
.chipb .ct b { font-size: 12.5px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.chipb .ct small { font-size: 10.5px; color: var(--mut); }
.row2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 6px; }
.row2 .sec { height: 38px; }
.toast { align-self: center; margin-top: -6px; display: flex; align-items: center; gap: 12px; padding: 8px 8px 8px 14px; border-radius: 12px; background: var(--ink); color: var(--cardbg); font-size: 13px; box-shadow: 0 8px 24px rgba(0,0,0,.28); z-index: 5; max-width: calc(100% - 24px); box-sizing: border-box; animation: toastin .35s ${EASE}; }
.toast.leaving { animation: toastout .26s ease forwards; }
@keyframes toastin { from { opacity: 0; transform: translateY(-6px); } }
@keyframes toastout { to { opacity: 0; transform: translateY(-6px); } }
.toast span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.toast button { border: 0; background: transparent; color: var(--primary-color, #3a56d4); font-weight: 500; font-size: 13px; padding: 5px 8px; border-radius: 8px; flex: none; filter: brightness(1.25); }
@media (prefers-reduced-motion: reduce) { *, *::before, *::after { transition: none !important; animation: none !important; } }
`;

const OVERLAY_STYLE = `
:host { position: fixed; inset: 0; z-index: 9999; display: block; }
.scrim { position: absolute; inset: 0; background: rgba(0,0,0,.4); animation: fade .2s ease; }
.dlg { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(420px, calc(100vw - 24px)); max-height: calc(100vh - 32px); overflow: auto;
  box-sizing: border-box; padding: 22px; border-radius: 24px; display: flex; flex-direction: column; gap: 16px;
  background: var(--mc-dlg, var(--card-background-color, #fff)); color: var(--primary-text-color, #15171c);
  box-shadow: 0 20px 50px rgba(0,0,0,.35); animation: pop .22s cubic-bezier(.22,.8,.24,1); font-family: var(--mc-font, inherit); }
:host(.closing) .scrim { animation: fadeout .18s ease forwards; }
:host(.closing) .dlg { animation: popout .18s ease forwards; }
@media (max-width: 560px) {
  .dlg { left: 0; right: 0; top: auto; bottom: 0; transform: none; width: 100%; border-radius: 24px 24px 0 0; max-height: 88vh; animation: sheet .26s cubic-bezier(.22,.8,.24,1); }
  :host(.closing) .dlg { animation: sheetout .2s ease forwards; }
}
@keyframes fade { from { opacity: 0; } }
@keyframes fadeout { to { opacity: 0; } }
@keyframes pop { from { opacity: 0; transform: translate(-50%, -48%) scale(.98); } }
@keyframes popout { to { opacity: 0; transform: translate(-50%, -48%) scale(.98); } }
@keyframes sheet { from { transform: translateY(40px); opacity: 0; } }
@keyframes sheetout { to { transform: translateY(40px); opacity: 0; } }
button { font: inherit; color: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; transition: transform .12s ease, background-color .2s ease; }
button:active { transform: scale(.96); }
ha-icon { display: inline-flex; }
.hd { display: flex; align-items: center; gap: 12px; }
.hd .ti { width: 38px; height: 38px; border-radius: 12px; display: flex; align-items: center; justify-content: center; --mdc-icon-size: 19px; box-shadow: inset 0 1px 0 rgba(255,255,255,.3); flex: none; }
.hd .tt { display: flex; flex-direction: column; min-width: 0; }
.hd .t1 { font-size: 20px; font-weight: 400; }
.hd .t2 { font-size: 13px; color: var(--secondary-text-color, #5b6270); }
.lbl { font-size: 13px; color: var(--secondary-text-color, #5b6270); display: flex; justify-content: space-between; }
.grid3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.opt { height: 40px; border-radius: 12px; border: 1px solid var(--divider-color, rgba(127,127,127,.25)); background: transparent; font-size: 14px; font-weight: 500; }
.opt.on { background: var(--primary-text-color, #15171c); color: var(--mc-dlg, #fff); border-color: transparent; }
.chips { display: flex; flex-wrap: wrap; gap: 6px; }
.chips .opt { height: 34px; border-radius: 17px; padding: 0 13px; font-size: 13px; }
.hint { font-size: 12px; color: var(--secondary-text-color, #5b6270); line-height: 1.5; }
.acts { display: flex; align-items: center; gap: 8px; }
.acts .sp { flex: 1; }
.tb { height: 38px; border: 0; border-radius: 19px; background: transparent; font-size: 14px; font-weight: 500; padding: 0 14px; }
.tb.mut { color: var(--secondary-text-color, #5b6270); }
.fb { height: 38px; border: 0; border-radius: 19px; font-size: 14px; font-weight: 500; padding: 0 18px; background: var(--primary-text-color, #15171c); color: var(--mc-dlg, #fff); }
.ptile { height: 68px; border-radius: 13px; border: 1px solid var(--divider-color, rgba(127,127,127,.25)); background: transparent; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 5px; padding: 0 4px; min-width: 0; }
.ptile.on { border-color: var(--primary-text-color, #15171c); background: color-mix(in srgb, var(--primary-text-color, #15171c) 7%, transparent); }
.ptile .pi { width: 26px; height: 26px; border-radius: 8px; display: flex; align-items: center; justify-content: center; --mdc-icon-size: 15px; box-shadow: inset 0 1px 0 rgba(255,255,255,.3); }
.ptile .pn { font-size: 12px; font-weight: 500; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.step { display: flex; flex-direction: column; gap: 6px; }
.step .sr { display: flex; align-items: center; gap: 10px; }
.round { width: 42px; height: 42px; border-radius: 50%; border: 1px solid var(--divider-color, rgba(127,127,127,.25)); background: transparent; font-size: 20px; line-height: 1; flex: none; }
.step .tv { flex: 1; text-align: center; font-size: 34px; font-weight: 300; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
.grid4 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
.grid4 .opt { height: 32px; border-radius: 10px; font-size: 13px; }
.sw { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-top: 1px solid var(--divider-color, rgba(127,127,127,.25)); border-bottom: 1px solid var(--divider-color, rgba(127,127,127,.25)); background: none; border-left: 0; border-right: 0; text-align: left; width: 100%; }
.sw:active { transform: none; }
.sw .swt { flex: 1; display: flex; flex-direction: column; gap: 2px; }
.sw .swt b { font-size: 14px; font-weight: 400; }
.sw .swt small { font-size: 12px; color: var(--secondary-text-color, #5b6270); }
.tg { width: 40px; height: 24px; border-radius: 12px; position: relative; flex: none; background: color-mix(in srgb, var(--primary-text-color, #15171c) 12%, transparent); transition: background .2s; }
.tg::after { content: ""; position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%; background: var(--secondary-text-color, #8a919e); transition: transform .2s, background .2s; }
.tg.on { background: var(--primary-color, #3a56d4); }
.tg.on::after { transform: translateX(16px); background: #fff; }
input[type=time] { font: inherit; font-size: 17px; padding: 7px 12px; border-radius: 12px; border: 1px solid var(--divider-color, rgba(127,127,127,.25)); background: transparent; color: inherit; color-scheme: light dark; }
@media (prefers-reduced-motion: reduce) { *, *::before, *::after { transition: none !important; animation: none !important; } }
`;

// ---------------------------------------------------------------------------------------------

class MaestroCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._cfg = { ...DEFAULTS };
    this._snap = null;
    this._w = 0;
    this._sel = null;
    this._toast = null;
    this._bar = null;
    this._flash = null;
    this._forecast = null;
    this._history = null;
    this._events = null;
    this._unsub = null;
    this._subKey = null;
  }

  static getConfigElement() {
    return document.createElement(EDITOR_TYPE);
  }

  static async getStubConfig(hass) {
    let rhythm = "";
    try {
      const list = await hass.callWS({ type: "cloudless_maestro/rhythms" });
      rhythm = list && list[0] ? list[0].id : "";
    } catch (_e) {
      /* Maestro not loaded */
    }
    return { rhythm };
  }

  setConfig(config) {
    if (!config) throw new Error("Invalid configuration");
    const cfg = { ...DEFAULTS, ...config };
    cfg.window_start = cleanHM(cfg.window_start, DEFAULTS.window_start);
    cfg.window_end = cleanHM(cfg.window_end, DEFAULTS.window_end);
    if (!PALETTE_KEYS.includes(cfg.palette)) cfg.palette = DEFAULTS.palette;
    for (const [k, [lo, hi]] of Object.entries(NUMBERS)) {
      const v = Number(cfg[k]);
      cfg[k] = Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : DEFAULTS[k];
    }
    const old = this._cfg;
    this._cfg = cfg;
    if (old.rhythm !== cfg.rhythm) {
      this._failed = null;
      this._resubscribe();
    }
    if (old.weather_entity !== cfg.weather_entity) this._resetWeather();
    if (JSON.stringify(old.calendar_entities || []) !== JSON.stringify(cfg.calendar_entities || [])) this._events = null;
    this._render();
  }

  set hass(hass) {
    const first = !this._hass;
    const prev = this._hass;
    this._hass = hass;
    if (first || (this.isConnected && !this._unsub && !this._subPending && this._failed !== this._cfg.rhythm)) this._resubscribe();
    if (first) {
      this._render();
      return;
    }
    const langChanged = prev && lang(prev) !== lang(hass);
    const darkChanged = prev && prev.themes?.darkMode !== hass.themes?.darkMode;
    if (langChanged || darkChanged) this._render();
  }

  get hass() {
    return this._hass;
  }

  connectedCallback() {
    if (!this._ro) {
      this._ro = new ResizeObserver((entries) => {
        const w = Math.round(entries[0].contentRect.width);
        if (Math.abs(w - this._w) > 2) {
          this._w = w;
          this._render();
        }
      });
    }
    this._ro.observe(this);
    this._scheduleTick();
    if (this._hass && !this._unsub) this._resubscribe();
    if (this._cfg.weather_entity) this._resetWeather();
  }

  disconnectedCallback() {
    if (this._ro) this._ro.disconnect();
    clearTimeout(this._tick);
    clearTimeout(this._toastTimer);
    clearTimeout(this._barTimer);
    clearTimeout(this._pressTimer);
    clearTimeout(this._retry);
    this._failed = null;
    this._listenReady();
    this._unsubscribe();
    this._stopWeather();
    this._closeOverlay(true);
  }

  getCardSize() {
    return this._cfg.weather_entity ? 6 : 4;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  // --- data ------------------------------------------------------------------------------------

  _unsubscribe() {
    if (this._unsub) {
      const u = this._unsub;
      this._unsub = null;
      Promise.resolve(u).then((fn) => typeof fn === "function" && fn()).catch(() => {});
    }
    this._subKey = null;
  }

  /** Connected again, for example after a restart of Home Assistant: the old subscription is gone. */
  _onReady() {
    this._unsub = null;
    this._subKey = null;
    this._subPending = false;
    this._failed = null;
    clearTimeout(this._retry);
    this._resubscribe(true);
  }

  _listenReady() {
    const connection = this._hass && this.isConnected ? this._hass.connection : null;
    if (this._readyOn === connection) return;
    this._readyFn = this._readyFn || (() => this._onReady());
    this._readyOn?.removeEventListener?.("ready", this._readyFn);
    this._readyOn = connection;
    connection?.addEventListener?.("ready", this._readyFn);
  }

  _resubscribe(quiet = false) {
    if (!this._hass || !this.isConnected) return;
    this._listenReady();
    const rhythm = this._cfg.rhythm;
    if (this._subKey === rhythm && this._unsub) return;
    this._unsubscribe();
    if (!quiet) {
      this._snap = null;
      this._error = null;
    }
    if (!rhythm) return;
    this._subKey = rhythm;
    this._subPending = true;
    const p = this._hass.connection.subscribeMessage(
      (msg) => {
        this._snap = msg;
        this._error = null;
        if (!this._dragging) this._render();
        if (this._overlay) this._overlay.render();
      },
      { type: "cloudless_maestro/subscribe", rhythm_id: rhythm },
      // After a lost connection the card subscribes again itself (see _onReady), so it notices when that fails.
      { resubscribe: false },
    );
    this._unsub = p;
    p.then(() => {
      if (this._unsub === p) this._subPending = false;
    }).catch((err) => {
      if (this._unsub !== p) return;
      this._subPending = false;
      this._unsub = null;
      this._failed = rhythm;
      // Maestro may still be starting: try again now and then.
      clearTimeout(this._retry);
      this._retry = setTimeout(() => {
        this._failed = null;
        if (this.isConnected && !this._unsub && !this._subPending) this._resubscribe(true);
      }, 10000);
      this._error = err && (err.code === "not_found" ? "notFound" : err.message || String(err));
      this._render();
    });
  }

  _scheduleTick() {
    clearTimeout(this._tick);
    const now = new Date();
    const wait = MIN - (now.getSeconds() * 1000 + now.getMilliseconds()) + 50;
    this._tick = setTimeout(() => {
      if (!this._dragging) this._render();
      if (this._overlay) this._overlay.render();
      if (this._cfg.weather_entity && Date.now() - (this._historyAt || 0) > 30 * MIN) this._loadHistory();
      if ((this._cfg.calendar_entities || []).length && Date.now() - (this._eventsAt || 0) > 15 * MIN) this._loadEvents();
      this._scheduleTick();
    }, wait);
  }

  _resetWeather() {
    this._stopWeather();
    this._forecast = null;
    this._history = null;
    this._historyAt = 0;
    const ent = this._cfg.weather_entity;
    if (!ent || !this._hass || !this.isConnected) return;
    const p = this._hass.connection.subscribeMessage(
      (ev) => {
        this._forecast = ev && Array.isArray(ev.forecast) ? ev.forecast : null;
        if (!this._dragging) this._render();
      },
      { type: "weather/subscribe_forecast", forecast_type: "hourly", entity_id: ent },
    );
    this._wxUnsub = p;
    p.catch(() => {
      this._wxUnsub = null;
    });
    const pd = this._hass.connection.subscribeMessage(
      (ev) => {
        this._daily = ev && Array.isArray(ev.forecast) ? ev.forecast : null;
        if (!this._dragging) this._render();
      },
      { type: "weather/subscribe_forecast", forecast_type: "daily", entity_id: ent },
    );
    this._wxDailyUnsub = pd;
    pd.catch(() => {
      this._wxDailyUnsub = null;
    });
    this._loadHistory();
  }

  _stopWeather() {
    if (this._wxDailyUnsub) {
      const u = this._wxDailyUnsub;
      this._wxDailyUnsub = null;
      Promise.resolve(u).then((fn) => typeof fn === "function" && fn()).catch(() => {});
    }
    this._daily = null;
    if (this._wxUnsub) {
      const u = this._wxUnsub;
      this._wxUnsub = null;
      Promise.resolve(u).then((fn) => typeof fn === "function" && fn()).catch(() => {});
    }
  }

  async _loadHistory() {
    const ent = this._cfg.weather_entity;
    if (!ent || !this._hass) return;
    this._historyAt = Date.now();
    const { ws } = this._window(new Date());
    try {
      const res = await this._hass.callWS({
        type: "history/history_during_period",
        start_time: new Date(ws.getTime() - 3 * HOUR).toISOString(),
        end_time: new Date().toISOString(),
        entity_ids: [ent],
        minimal_response: false,
        no_attributes: false,
        significant_changes_only: false,
      });
      const rows = (res && res[ent]) || [];
      let lastAttr = {};
      this._history = rows.map((r) => {
        if (r.a) lastAttr = r.a;
        return { t: (r.lu || r.lc || 0) * 1000, condition: r.s, temperature: lastAttr.temperature };
      });
      if (!this._dragging) this._render();
    } catch (_e) {
      this._history = null;
    }
  }

  async _loadEvents() {
    const ids = this._cfg.calendar_entities || [];
    if (!ids.length || !this._hass) return;
    this._eventsAt = Date.now();
    const { ws, we } = this._window(new Date());
    const start = encodeURIComponent(ws.toISOString());
    const end = encodeURIComponent(new Date(we.getTime() + DAY).toISOString());
    const all = [];
    await Promise.all(
      ids.map(async (id, i) => {
        try {
          const evs = await this._hass.callApi("GET", `calendars/${id}?start=${start}&end=${end}`);
          for (const e of evs || []) all.push({ ...e, _color: CAL_COLORS[i % CAL_COLORS.length] });
        } catch (_e) {
          /* calendar not available */
        }
      }),
    );
    this._events = all;
    if (!this._dragging) this._render();
  }

  async _act(data) {
    try {
      await this._hass.callWS({ type: "cloudless_maestro/action", rhythm_id: this._cfg.rhythm, ...data });
      return true;
    } catch (err) {
      this._showToast(tr(this._lang, "error", { e: escapeHtml(err?.message || String(err)) }));
      return false;
    }
  }

  // --- helpers ---------------------------------------------------------------------------------

  get _lang() {
    return lang(this._hass);
  }

  _locale() {
    return (this._hass && this._hass.locale && this._hass.locale.language) || (this._lang === "de" ? "de-DE" : "en-GB");
  }

  _window(now) {
    if (this._cfg.window_mode !== "rolling") return this._fixedWindow(now);
    const t = Math.floor(now.getTime() / MIN) * MIN;
    const ws = new Date(t - (Number(this._cfg.window_past) || 0) * HOUR);
    const we = new Date(t + (Number(this._cfg.window_future) || 22) * HOUR);
    return { base: midnight(now), ws, we, span: we - ws, rolling: true };
  }

  _fixedWindow(now) {
    const s = parseHM(this._cfg.window_start) ?? 240;
    const e = parseHM(this._cfg.window_end) ?? 60;
    const wrap = e <= s;
    let base = midnight(now);
    // After midnight the previous day lasts until the window end.
    if (wrap && minutesOfDay(now) < e) base = addDays(base, -1);
    const ws = new Date(base.getTime());
    ws.setMinutes(s);
    let we = new Date(base.getTime());
    we.setMinutes(e);
    if (wrap) we = addDays(we, 1);
    return { base, ws, we, span: we - ws };
  }

  _colors(phaseId) {
    const p = this._snap && this._snap.phases && this._snap.phases[phaseId];
    return phaseColors(p ? p.color : "gray", this._cfg.palette);
  }

  _phase(id) {
    return (this._snap && this._snap.phases && this._snap.phases[id]) || { id, name: id || "?", icon: "mdi:circle-outline", color: "gray" };
  }

  _items() {
    if (!this._snap || !Array.isArray(this._snap.timeline)) return [];
    // An open end (a phase waiting for confirmation) lasts until now; later segments start after it.
    const now = Date.now();
    let prevE = null;
    let baseCount = 0;
    const out = [];
    this._snap.timeline.forEach((it, i) => {
      let s = new Date(it.start).getTime();
      const open = !it.end;
      const e = open ? Math.max(now, s + MIN) : new Date(it.end).getTime();
      if (prevE !== null && s < prevE) s = prevE;
      if (e <= s) return;
      prevE = e;
      const key = it.entry && it.date && !it.base ? `${it.date}|${it.entry}` : `b${baseCount++}`;
      out.push({ ...it, i, open, key, editable: !!(it.entry && it.date && !it.base), s: new Date(s), e: new Date(e) });
    });
    return out;
  }

  _dayLabel(date) {
    const l = this._lang;
    const today = midnight(new Date());
    const d = midnight(date);
    if (d.getTime() === today.getTime()) return tr(l, "today");
    const txt = new Intl.DateTimeFormat(this._locale(), { weekday: "long", day: "numeric", month: "long" }).format(d);
    return tr(l, "onDay", { d: txt });
  }

  _routineName(date) {
    const days = (this._snap && this._snap.days) || [];
    const d = days.find((x) => x.date === date);
    return d && d.routine ? d.routine.name : "";
  }

  _isAdmin() {
    return !!(this._hass && this._hass.user && this._hass.user.is_admin);
  }

  /** Layout: wide (one header row, buttons on top) or compact. The editor preview is narrow, so it guesses. */
  _layout(w) {
    const lay = this._cfg.layout;
    if (lay === "wide") return "wide";
    if (lay === "compact") return w >= 520 ? "half" : "phone";
    let ew = w;
    if (this.preview) {
      const cols = this._cfg.grid_options && this._cfg.grid_options.columns;
      if (cols === "full" || (typeof cols === "number" && cols >= 12)) ew = Math.max(w, 1000);
      else if (typeof cols === "number") ew = (cols / 12) * 1200;
    }
    return ew >= 900 ? "wide" : ew >= 520 ? "half" : "phone";
  }

  _buttonsPlace() {
    const b = this._cfg.buttons;
    if (b === "top" || b === "bottom" || b === "none") return b;
    return this._mode === "wide" ? "top" : "bottom";
  }

  // --- render ----------------------------------------------------------------------------------

  _render() {
    const root = this.shadowRoot;
    if (!root) return;
    if (!this._card) {
      root.innerHTML = `<style>${STYLE}</style><ha-card><div class="root"></div></ha-card>`;
      this._card = root.querySelector("ha-card");
      this._body = root.querySelector(".root");
      this._card.addEventListener("click", (ev) => this._onClick(ev));
      this._card.addEventListener("change", (ev) => this._onChange(ev));
      this._card.addEventListener("focusin", () => this._holdBar());
      this._card.addEventListener("pointerdown", (ev) => this._onPointerDown(ev));
      this._card.addEventListener("contextmenu", (ev) => {
        if (ev.composedPath().some((n) => n.classList && n.classList.contains("seg"))) ev.preventDefault();
      });
      this._card.addEventListener("keydown", (ev) => {
        if (ev.key === "Escape" && this._sel) {
          this._sel = null;
          this._render();
        }
      });
    }
    const l = this._lang;
    const w = this._w || this.clientWidth || 600;
    const mode = this._layout(w);
    this._mode = mode;
    const pad = mode === "wide" ? 20 : mode === "half" ? 18 : 14;
    this._card.style.setProperty("--mc-pad", `${pad}px`);
    this._inner = Math.max(200, w - 2 * pad);
    const scale = (k) => (Number(this._cfg[k]) || 100) / 100;
    this._card.style.setProperty("--mc-clock", `${Math.round((mode === "wide" ? 50 : mode === "half" ? 48 : 42) * scale("clock_size"))}px`);
    this._card.style.setProperty("--mc-tmr", this._hass && this._hass.themes && this._hass.themes.darkMode ? "40%" : "5%");
    this._card.style.setProperty("--mc-cs", String(Math.max(0.6, Math.min(1.6, scale("clock_size")))));
    this._card.style.setProperty("--mc-ds", String(scale("date_size")));
    this._card.style.setProperty("--mc-ps", String(scale("phase_size")));
    const wxMode = this._cfg.weather;
    this._card.style.setProperty("--mc-wx", `${wxMode === "rain" ? 24 : wxMode === "values" ? 40 : mode === "phone" ? 50 : 56}px`);

    if (!this._cfg.rhythm) {
      this._card.style.removeProperty("--mc-ambient");
      morph(this._body, `<div class="msg" data-key="msg">${tr(l, "chooseRhythm")}</div>`);
      return;
    }
    if (this._error) {
      morph(this._body, `<div class="msg" data-key="msg">${this._error === "notFound" ? tr(l, "notFound") : escapeHtml(this._error)}</div>`);
      return;
    }
    if (!this._snap) {
      morph(this._body, `<div class="head" data-key="head">${this._cfg.clock ? this._clockHtml(new Date()) : ""}</div><div class="msg" data-key="msg">${tr(l, "loading")}</div>`);
      return;
    }

    const now = new Date();
    const cur = this._snap.current || {};
    const c = this._colors(cur.phase);
    this._card.style.setProperty(
      "--mc-ambient",
      `radial-gradient(${Math.round(Math.max(380, this._inner * 0.45))}px 180px at ${mode === "wide" ? 28 : 18}% 0%, color-mix(in srgb, ${c.c1} 9%, transparent), transparent 72%)`,
    );
    this._card.style.setProperty("--mc-cur", c.c1);

    const place = this._buttonsPlace();
    const win = this._window(now);
    let html = `<div class="head" data-key="head">`;
    if (this._cfg.clock) {
      html += this._clockHtml(now);
      if (mode === "wide" && this._inner >= 860) html += `<div class="vdiv" data-key="vdiv"></div>`;
    }
    html += this._nowHtml(now);
    if (mode === "wide") {
      // Only what fits next to clock, phase and buttons; the buttons never wrap because of it.
      const cs = (Number(this._cfg.clock_size) || 100) / 100;
      let used = this._cfg.clock ? 250 * cs + 24 + (this._inner >= 860 ? 25 : 0) : 0;
      used += 300 * ((Number(this._cfg.phase_size) || 100) / 100) + 24;
      if (place === "top") {
        const kind = this._stateButtons();
        const labels = this._cfg.button_labels !== false;
        used += kind === "normal" ? (this._quickPhases().length + 3 + (this._snap.adjusted ? 1 : 0)) * (labels ? 62 : 44) + 10 : 330;
      }
      html += this._headInfoHtml(now, this._inner - used);
    }
    if (place === "top") {
      const plain = this._stateButtons() !== "normal";
      html += `<div class="btns top${plain ? " plain" : ""}${this._cfg.button_labels === false ? " nolabel" : ""}" data-key="btns">${this._buttonsTop()}</div>`;
    }
    html += `</div>`;
    if (this._bar) html += this._barHtml(now);
    html += this._timelineHtml(now, win);
    // The note sits in the flow under the strand, so it never covers the axis or the events.
    if (this._toast) {
      html += `<div class="toast" data-key="toast-${this._toast.id}" data-leave><span>${this._toast.text}</span>${this._toast.undo ? `<button data-action="undo">${tr(l, "undo")}</button>` : ""}</div>`;
    }
    const fixed = this._fixedWindow(now);
    if (this._showNextDay(now, fixed)) html += this._nextDayHtml(now, fixed);
    if (place === "bottom") html += this._buttonsBottom();
    if (place !== "top" && this._isAdmin()) {
      html += `<button class="ib plain gear" data-key="gear" data-action="settings" title="${tr(l, "settings")}" aria-label="${tr(l, "settings")}"><ha-icon icon="mdi:tune-variant"></ha-icon></button>`;
    }
    morph(this._body, html);
  }

  _clockHtml(now) {
    const loc = this._locale();
    const wd = new Intl.DateTimeFormat(loc, { weekday: "long" }).format(now);
    const dm = new Intl.DateTimeFormat(loc, { day: "numeric", month: "long", year: "numeric" }).format(now);
    const show = this._cfg.date || "full";
    const routine = this._cfg.show_routine !== false ? this._routineName(isoDate(now)) : "";
    let date = "";
    if (show === "full" || show === "weekday") date += `<span class="wd">${escapeHtml(wd)}</span>`;
    if (show === "full" || show === "date") date += `<span class="${show === "date" ? "wd" : "dm"}">${escapeHtml(dm)}</span>`;
    if (routine) date += `<span class="dm rt">${escapeHtml(routine)}${this._snap && this._snap.days && this._snap.days[0] && this._snap.days[0].changed ? " ·&nbsp;✎" : ""}</span>`;
    return `<div class="clock" data-key="clock"><span class="time">${fmtHM(now)}</span>${date ? `<span class="date">${date}</span>` : ""}</div>`;
  }

  _nowHtml(now) {
    const l = this._lang;
    const snap = this._snap;
    const cur = snap.current || {};
    const ph = this._phase(cur.phase);
    const c = this._colors(cur.phase);
    const start = cur.start ? new Date(cur.start) : null;
    const end = cur.end ? new Date(cur.end) : null;
    let tag = "";
    if (cur.source === "special") tag = tr(l, "special");
    else if (cur.source === "manual") tag = tr(l, "manual");
    else if (snap.adjusted) tag = tr(l, "adjusted");
    let status = "";
    let progress = null;
    let pulse = false;
    if (cur.status === "waiting") {
      const since = cur.planned_end ? new Date(cur.planned_end) : start;
      status = tr(l, "endReached", { d: fmtDuration((now - since) / MIN) });
      progress = 100;
      pulse = true;
    } else if (cur.status === "snoozed") {
      status = tr(l, "snoozeUntil", { t: cur.snoozed_until ? fmtHM(cur.snoozed_until) : "?" });
      progress = 100;
    } else if (end) {
      status = `${tr(l, "until", { t: fmtHM(end) })} · ${tr(l, "left", { d: fmtDuration(Math.max(0, (end - now) / MIN)) })}`;
      if (start) progress = Math.max(0, Math.min(100, ((now - start) / (end - start)) * 100));
    } else if (start) {
      status = `${tr(l, "since", { t: fmtHM(start) })} · ${tr(l, "open")}`;
    }
    let next = "";
    if (snap.override && snap.plan_now) {
      const pn = this._phase(snap.plan_now.phase);
      const pc = this._colors(snap.plan_now.phase);
      next = `<span class="sep">·</span><span class="dot" style="background:${pc.bg}"></span>${tr(l, "inPlan")} <b>${escapeHtml(pn.name)}</b>${snap.plan_now.end ? `&nbsp;${tr(l, "planUntil", { t: fmtHM(snap.plan_now.end) })}` : ""}`;
    } else if (snap.next && snap.next.phase) {
      const np = this._phase(snap.next.phase);
      const nc = this._colors(snap.next.phase);
      const when = snap.next.after_confirm ? tr(l, "afterConfirm") : snap.next.start ? fmtHM(snap.next.start) : "";
      next = `<span class="sep">·</span><span class="dot" style="background:${nc.bg}"></span>${tr(l, "next")} <b>${escapeHtml(np.name)}</b>${when ? `&nbsp;${when}` : ""}`;
    }
    // Two lines under the name: status, then next phase. In narrow cards both stay readable.
    return `<div class="now" data-key="now-${escapeHtml(cur.phase || "")}-${escapeHtml(cur.source || "")}">
      <div class="tile${pulse ? " pulse" : ""}" style="background:${c.bg};color:${c.fg};box-shadow:0 6px 16px -9px ${c.glow}, inset 0 1px 0 rgba(255,255,255,.3)"><ha-icon icon="${escapeHtml(ph.icon || "mdi:circle-outline")}"></ha-icon></div>
      <div class="nowtext">
        <span class="name">${escapeHtml(ph.name)}${tag ? `<small>${tag}</small>` : ""}</span>
        ${status ? `<span class="status">${status}</span>` : ""}
        ${next && this._cfg.show_next !== false ? `<span class="status">${next.replace(/^<span class="sep">·<\/span>/, "")}</span>` : ""}
        <span class="prog" style="${this._cfg.show_progress === false ? "display:none" : progress === null ? "visibility:hidden" : ""}"><span style="width:${(progress || 0).toFixed(1)}%;background:${c.bg}"></span></span>
      </div>
    </div>`;
  }

  _quickPhases() {
    const phases = (this._snap && this._snap.phases) || {};
    return Object.values(phases).filter((p) => p.quick);
  }

  _stateButtons() {
    const snap = this._snap;
    const cur = snap.current || {};
    if (snap.override) return "override";
    const ph = this._phase(cur.phase);
    if (ph.confirm && (cur.source === "plan" || !cur.source)) return "confirm";
    return "normal";
  }

  _buttonsTop() {
    const l = this._lang;
    const kind = this._stateButtons();
    const snap = this._snap;
    const cur = snap.current || {};
    let html = "";
    if (kind === "override") {
      const c = this._colors((snap.plan_now && snap.plan_now.phase) || snap.override.phase);
      html += `<button class="pri" data-key="b-resume" data-action="resume" style="background:${c.bg};color:${c.fg}"><ha-icon icon="mdi:arrow-u-left-top"></ha-icon>${tr(l, "back")}</button>`;
      html += `<button class="sec" data-key="b-end" data-action="override-bar"><ha-icon icon="mdi:clock-edit-outline"></ha-icon>${tr(l, "setEnd")}</button>`;
    } else if (kind === "confirm") {
      const ph = this._phase(cur.phase);
      const c = this._colors(cur.phase);
      if (ph.snooze && cur.status === "waiting") {
        html += `<button class="sec" data-key="b-snooze" data-action="snooze"><ha-icon icon="mdi:alarm-snooze"></ha-icon>${tr(l, "snooze")} <small>${ph.snooze_minutes || 9} min</small></button>`;
      }
      html += `<button class="pri" data-key="b-confirm" data-action="confirm" style="background:${c.bg};color:${c.fg}"><ha-icon icon="mdi:check"></ha-icon>${escapeHtml(ph.confirm_label || tr(l, "confirm"))}</button>`;
      html += `<button class="ib" data-key="b-switch" data-action="switch" title="${tr(l, "switch")}" aria-label="${tr(l, "switch")}"><ha-icon icon="mdi:swap-horizontal"></ha-icon></button>`;
      if (snap.adjusted) html += `<button class="ib" data-key="b-restore" data-action="restore" title="${tr(l, "back")}" aria-label="${tr(l, "back")}"><ha-icon icon="mdi:arrow-u-left-top"></ha-icon></button>`;
    } else {
      const qb = (key, action, icon, label, cls = "neu") =>
        `<button class="q" data-key="${key}" data-action="${action}" title="${label}" aria-label="${label}"><span class="qi ${cls}"><ha-icon icon="${icon}"></ha-icon></span><span class="ql">${label}</span></button>`;
      if (snap.adjusted) {
        const c = this._colors(snap.restore_phase || cur.phase);
        html += `<button class="q" data-key="b-restore" data-action="restore" title="${tr(l, "back")}" aria-label="${tr(l, "back")}" style="margin-right:6px"><span class="qi" style="background:${c.bg};color:${c.fg}"><ha-icon icon="mdi:arrow-u-left-top"></ha-icon></span><span class="ql">${tr(l, "restore")}</span></button>`;
      }
      for (const p of this._quickPhases()) {
        const c = this._colors(p.id);
        html += `<button class="q" data-key="q-${escapeHtml(p.id)}" data-action="quick" data-phase="${escapeHtml(p.id)}" title="${escapeHtml(p.name)}"><span class="qi" style="background:${c.bg};color:${c.fg}"><ha-icon icon="${escapeHtml(p.icon)}"></ha-icon></span><span class="ql">${escapeHtml(p.name)}</span></button>`;
      }
      html += `<span style="width:6px;flex:none"></span>`;
      html += qb("b-switch", "switch", "mdi:swap-horizontal", tr(l, "qSwitch"));
      html += qb("b-shift", "shift-dialog", "mdi:clock-edit-outline", tr(l, "qShift"));
      if (this._isAdmin()) html += qb("b-gear", "settings", "mdi:tune-variant", tr(l, "qSetup"), "neu bare");
      return html;
    }
    if (this._isAdmin()) {
      html += `<button class="ib plain" data-key="b-gear" data-action="settings" title="${tr(l, "settings")}" aria-label="${tr(l, "settings")}"><ha-icon icon="mdi:tune-variant"></ha-icon></button>`;
    }
    return html;
  }

  _buttonsBottom() {
    const l = this._lang;
    const kind = this._stateButtons();
    const snap = this._snap;
    const cur = snap.current || {};
    let html = `<div class="bottom" data-key="bottom-${kind}">`;
    if (kind === "override") {
      const c = this._colors((snap.plan_now && snap.plan_now.phase) || snap.override.phase);
      html += `<div class="row2"><button class="pri" data-action="resume" style="background:${c.bg};color:${c.fg}"><ha-icon icon="mdi:arrow-u-left-top"></ha-icon>${tr(l, "back")}</button><button class="sec" data-action="override-bar"><ha-icon icon="mdi:clock-edit-outline"></ha-icon>${tr(l, "setEnd")}</button></div>`;
    } else if (kind === "confirm") {
      const ph = this._phase(cur.phase);
      const c = this._colors(cur.phase);
      html += `<div class="row2">`;
      if (ph.snooze && cur.status === "waiting") {
        html += `<button class="sec" data-action="snooze"><ha-icon icon="mdi:alarm-snooze"></ha-icon>${tr(l, "snooze")} <small>${ph.snooze_minutes || 9} min</small></button>`;
      }
      html += `<button class="pri" data-action="confirm" style="background:${c.bg};color:${c.fg}"><ha-icon icon="mdi:check"></ha-icon>${escapeHtml(ph.confirm_label || tr(l, "confirm"))}</button></div>`;
      if (snap.adjusted) html += `<div class="row2"><button class="sec" data-action="restore"><ha-icon icon="mdi:arrow-u-left-top"></ha-icon>${tr(l, "back")}</button></div>`;
      html += `<div class="row2"><button class="sec" data-action="switch"><ha-icon icon="mdi:swap-horizontal"></ha-icon>${tr(l, "switch")}</button><button class="sec" data-action="shift-dialog"><ha-icon icon="mdi:clock-edit-outline"></ha-icon>${tr(l, "shift")}</button></div>`;
    } else {
      if (snap.adjusted) {
        const c = this._colors(snap.restore_phase || cur.phase);
        html += `<div class="row2"><button class="pri" data-action="restore" style="background:${c.bg};color:${c.fg}"><ha-icon icon="mdi:arrow-u-left-top"></ha-icon>${tr(l, "back")}</button></div>`;
      }
      const quick = this._quickPhases();
      if (quick.length) {
        html += `<div class="qgrid">`;
        for (const p of quick) {
          const c = this._colors(p.id);
          const dur = p.duration ? fmtDuration(p.duration) : tr(l, "open");
          html += `<button class="chipb" data-key="q-${escapeHtml(p.id)}" data-action="quick" data-phase="${escapeHtml(p.id)}"><span class="ci" style="background:${c.bg};color:${c.fg}"><ha-icon icon="${escapeHtml(p.icon)}"></ha-icon></span><span class="ct"><b>${escapeHtml(p.name)}</b><small>${dur}</small></span></button>`;
        }
        html += `</div>`;
      }
      html += `<div class="row2"><button class="sec" data-action="switch"><ha-icon icon="mdi:swap-horizontal"></ha-icon>${tr(l, "switch")}</button><button class="sec" data-action="shift-dialog"><ha-icon icon="mdi:clock-edit-outline"></ha-icon>${tr(l, "shift")}</button></div>`;
    }
    html += `</div>`;
    return html;
  }

  // --- the bar for a special phase (instead of a dialog) ---------------------------------------

  _barHtml(now) {
    const l = this._lang;
    const ov = this._snap.override;
    const bar = this._bar;
    const pid = (ov && ov.phase) || bar.phase;
    const ph = this._phase(pid);
    const c = this._colors(pid);
    const label = ov && ov.end ? tr(l, "barUntil", { p: escapeHtml(ph.name), t: fmtHM(ov.end) }) : tr(l, "barOpen", { p: escapeHtml(ph.name) });
    const choice = bar.choice || this._overrideChoice();
    const opts = [["d30", "30 min"], ["d60", "1 h"], ["d120", "2 h"], ["d180", "3 h"], ["open", tr(l, "openEnd")], ["until", tr(l, "untilTime")]];
    let html = `<div class="qbar" data-key="qbar" data-leave><span class="bt"><span class="dot" style="background:${c.bg};width:10px;height:10px"></span><b>${label}</b>`;
    if (ov && ov.capped_by) {
      const cp = this._phase(ov.capped_by.phase);
      html += `<small>${tr(l, "cappedBy", { t: fmtHM(ov.capped_by.start), p: escapeHtml(cp.name) })}</small>`;
    }
    html += `</span><span class="bcs">`;
    for (const [k, text] of opts) {
      html += `<button class="bc${choice === k ? " on" : ""}" data-action="bar-choose" data-val="${k}">${text}</button>`;
    }
    if (choice === "until") {
      const val = ov && ov.end ? fmtHM(ov.end) : fmtHM(new Date(now.getTime() + 2 * HOUR));
      html += `<input type="time" data-input="bar-until" value="${val}">`;
    }
    if (bar.fresh) html += `<button class="bc undo" data-action="bar-undo">${tr(l, "undo")}</button>`;
    html += `</span></div>`;
    return html;
  }

  _openBar(phase, fresh) {
    this._bar = { phase, fresh, choice: null };
    this._armBar();
    this._render();
  }

  _armBar() {
    clearTimeout(this._barTimer);
    this._barTimer = setTimeout(() => {
      const active = this.shadowRoot.activeElement;
      if (active && active.tagName === "INPUT") {
        this._armBar();
        return;
      }
      this._bar = null;
      this._render();
    }, BAR_TIMEOUT);
  }

  _holdBar() {
    if (this._bar) this._armBar();
  }

  _overrideChoice() {
    const ov = this._snap && this._snap.override;
    if (!ov || !ov.end) return "open";
    const mins = Math.round((new Date(ov.end) - new Date(ov.start)) / MIN);
    return [30, 60, 120, 180].includes(mins) ? `d${mins}` : "until";
  }

  // --- timeline --------------------------------------------------------------------------------

  _timelineHtml(now, win) {
    const l = this._lang;
    const { ws, we, span } = win;
    const inner = this._inner;
    const pct = (d) => (((d instanceof Date ? d.getTime() : d) - ws.getTime()) / span) * 100;
    const clamp = (v) => Math.max(0, Math.min(100, v));
    const nowIn = now >= ws && now <= we;
    const nowP = clamp(pct(now));
    const snap = this._snap;
    const ov = snap.override;
    const items = this._items().filter((it) => it.e > ws && it.s < we);
    this._visible = items;
    this._win = win;
    const strandH = Math.round((this._mode === "wide" ? 42 : this._mode === "half" ? 40 : 34) * ((Number(this._cfg.strand_size) || 100) / 100));
    let html = `<div class="tl" data-key="tl">`;

    const sun = this._sunFor(win);
    if (this._cfg.weather_entity && this._cfg.weather !== "off") html += this._weatherHtml(now, win, sun, pct, inner);

    if (ov) {
      const oc = this._colors(ov.phase);
      const os = new Date(ov.start);
      const capEnd = ov.capped_by ? new Date(ov.capped_by.start) : null;
      const oe = ov.end ? new Date(ov.end) : capEnd;
      const a = clamp(pct(os));
      const b = clamp(pct(now));
      const dEnd = oe ? clamp(pct(oe)) : 100;
      html += `<div class="ovl" data-key="ovl" data-leave><div class="bar" style="left:${num(a)}%;width:${num(Math.max(0.6, b - a))}%;background:${oc.bg}"></div>`;
      html += `<div class="dash" style="left:${num(b)}%;width:${num(Math.max(0, dEnd - b))}%;background:repeating-linear-gradient(90deg, ${oc.c2} 0 4px, transparent 4px 8px)"></div></div>`;
    }

    html += `<div class="strand" data-key="strand" style="height:${strandH}px">`;
    const selKey = this._sel;
    const flash = this._flash && this._flash.until > Date.now() ? this._flash.key : null;
    for (const it of items) {
      const s = it.s < ws ? ws : it.s;
      const e = it.e > we ? we : it.e;
      const left = pct(s);
      const width = pct(e) - left;
      const wpx = (width / 100) * inner;
      const ph = this._phase(it.phase);
      const c = this._colors(it.phase);
      const past = !it.open && it.e <= now && it.status !== "waiting" && it.status !== "snoozed";
      const isCur = !it.base && (it.open || ["running", "waiting", "snoozed"].includes(it.status));
      const selected = it.editable && it.key === selKey;
      let op = past ? 0.32 : 1;
      if (ov && !past && it.s < (ov.end ? new Date(ov.end) : we)) op = 0.45;
      const nameW = 20 + 21 + ph.name.length * 7.2;
      const showName = wpx >= nameW;
      const showTime = wpx >= nameW + 80;
      let ring = "inset 0 1px 0 rgba(255,255,255,.25)";
      if (isCur && !ov) ring = "inset 0 0 0 1.5px rgba(255,255,255,.75), inset 0 1px 0 rgba(255,255,255,.3)";
      if (selected) {
        ring = `inset 0 0 0 2px rgba(255,255,255,.9), 0 6px 16px -8px ${c.glow}`;
        op = 1;
      }
      const cls = ["seg"];
      if (it.status === "waiting" || it.status === "snoozed") cls.push("wait");
      if (it.changed) cls.push("chg");
      if (flash === it.key) cls.push("hit");
      html += `<div class="${cls.join(" ")}" data-key="${it.key}" data-seg="${it.i}" style="left:calc(${num(left)}% + 1px);width:calc(${num(width)}% - 2px);background:${c.bg};color:${c.fg};opacity:${op};box-shadow:${ring};justify-content:${showName ? "flex-start" : "center"};padding:${showName ? "0 10px" : "0"}">`;
      if (wpx >= 18) html += `<ha-icon icon="${escapeHtml(ph.icon || "mdi:circle-outline")}"></ha-icon>`;
      if (showName) html += `<span class="sn">${escapeHtml(ph.name)}</span>`;
      if (showTime) html += `<span class="st">${fmtHM(it.s)}–${fmtHM(it.e)}</span>`;
      html += `<span class="press"></span></div>`;
    }
    if (selKey) {
      const it = items.find((x) => x.key === selKey);
      if (it) {
        if (it.s >= ws) html += `<div class="handle" data-key="h-start" data-handle="start" data-seg="${it.i}" style="left:${num(pct(it.s))}%"></div>`;
        if (it.e <= we) html += `<div class="handle" data-key="h-end" data-handle="end" data-seg="${it.i}" style="left:${num(pct(it.e))}%"></div>`;
      }
    }
    html += `</div>`;

    if ((this._cfg.calendar_entities || []).length) {
      if (this._events === null && !this._eventsLoading) {
        this._eventsLoading = true;
        this._loadEvents().finally(() => {
          this._eventsLoading = false;
        });
      }
      html += this._eventsHtml(now, win, pct, inner);
    }

    html += this._axisHtml(win, sun, pct, inner);
    if (win.rolling) {
      // The next day is shaded, so it does not read as part of today.
      const mid = addDays(midnight(now), 1);
      if (mid > ws && mid < we) html += `<div class="tmr" data-key="tmr" style="left:${num(pct(mid))}%"></div>`;
    }
    if (nowIn) html += `<div class="nowline" data-key="nowline" style="left:${num(nowP)}%"></div>`;
    html += `</div>`;

    if (selKey) {
      const it = items.find((x) => x.key === selKey);
      if (it) {
        const ph = this._phase(it.phase);
        const c = this._colors(it.phase);
        const cur = items.find((x) => x.s <= now && x.e > now);
        const isCur = cur && cur.key === it.key && !snap.override;
        const past = it.e <= now;
        const nextIt = items.find((x) => x.s >= it.e && x.key !== it.key);
        html += `<div class="selbar" data-key="selbar" data-leave><span class="sx"><span class="dot" style="background:${c.bg}"></span><b>${escapeHtml(ph.name)}</b> ${fmtHM(it.s)}–${it.open ? "…" : fmtHM(it.e)}</span>
          ${isCur && it.editable && nextIt ? `<button class="sb" data-action="jump" data-seg="${nextIt.i}"><ha-icon icon="mdi:skip-next"></ha-icon>${tr(l, "endNow")}</button>` : ""}
          ${isCur ? "" : `<button class="sb pri2" data-action="jump" data-seg="${it.i}" style="background:${c.bg};color:${c.fg};border-color:transparent"><ha-icon icon="mdi:play"></ha-icon>${tr(l, past ? "backTo" : "startNow")}</button>`}
          ${it.editable ? `<button class="sb" data-action="shift-dialog" data-seg="${it.i}"><ha-icon icon="mdi:clock-edit-outline"></ha-icon>${tr(l, "shift")} …</button>` : ""}
          <button class="ib plain" style="width:32px;height:32px" data-action="deselect" aria-label="×"><ha-icon icon="mdi:close"></ha-icon></button></div>`;
      }
    }
    return html;
  }

  _sunFor(win) {
    const sun = (this._snap && this._snap.sun) || [];
    const out = [];
    for (const s of sun) {
      if (s.sunrise) out.push({ kind: "rise", t: new Date(s.sunrise) });
      if (s.sunset) out.push({ kind: "set", t: new Date(s.sunset) });
    }
    return out.filter((x) => x.t >= win.ws && x.t <= win.we).sort((a, b) => a.t - b.t);
  }

  _nightRanges(win) {
    const ranges = [];
    const all = ((this._snap && this._snap.sun) || [])
      .flatMap((s) => [s.sunrise ? { kind: "rise", t: new Date(s.sunrise) } : null, s.sunset ? { kind: "set", t: new Date(s.sunset) } : null])
      .filter(Boolean)
      .sort((a, b) => a.t - b.t);
    if (!all.length) return ranges;
    const before = all.filter((x) => x.t <= win.ws).pop();
    let night = before ? before.kind === "set" : all.find((x) => x.t > win.ws)?.kind === "rise";
    let cursor = win.ws;
    for (const ev of all.filter((x) => x.t > win.ws && x.t < win.we)) {
      if (night && ev.kind === "rise") ranges.push([cursor, ev.t]);
      cursor = ev.t;
      night = ev.kind === "set";
    }
    if (night) ranges.push([cursor, win.we]);
    return ranges;
  }

  _weatherSeries(now, win) {
    const hours = [];
    const start = new Date(win.ws);
    start.setMinutes(0, 0, 0);
    const fc = this._forecast || [];
    const hist = this._history || [];
    for (let t = start.getTime(); t <= win.we.getTime() + HOUR; t += HOUR) {
      let point = null;
      if (t <= now.getTime() - 30 * MIN) {
        let last = null;
        for (const h of hist) {
          if (h.t <= t + 30 * MIN) last = h;
          else break;
        }
        if (last && last.temperature !== undefined && last.temperature !== null) point = { condition: last.condition, temperature: last.temperature, precipitation: 0 };
      } else {
        const f = fc.find((x) => Math.abs(new Date(x.datetime).getTime() - t) < 31 * MIN);
        if (f) point = f;
        else if (t <= now.getTime() + 30 * MIN && hist.length) {
          const last = hist[hist.length - 1];
          point = { condition: last.condition, temperature: last.temperature, precipitation: 0 };
        }
      }
      hours.push({ t: new Date(t), point });
    }
    return hours;
  }

  _weatherHtml(now, win, sun, pct, inner) {
    const l = this._lang;
    const series = this._weatherSeries(now, win);
    const pts = series.filter((h) => h.point && typeof h.point.temperature === "number");
    const nights = this._nightRanges(win);
    const wxMode = this._cfg.weather || "full";
    let html = `<div class="wx${wxMode === "rain" ? " rainonly" : ""}" data-key="wx">`;
    nights.forEach(([a, b], i) => {
      html += `<div class="night" data-key="n${i}" style="left:${num(pct(a))}%;width:${num(pct(b) - pct(a))}%"></div>`;
    });
    // Rain: every hour with precipitation gets a bar; each rainy stretch gets a tag at its start.
    const wet = (p) => p && ((p.precipitation || 0) > 0 || (p.precipitation_probability || 0) >= 40);
    let run = null;
    const runs = [];
    for (const h of series) {
      const x = pct(new Date(h.t.getTime() + 30 * MIN));
      if (wet(h.point)) {
        const mm = h.point.precipitation || 0;
        const prob = h.point.precipitation_probability || 0;
        const height = mm > 0 ? Math.min(16, 4 + mm * 6) : Math.max(3, (prob / 100) * 9);
        if (x > 0 && x < 100) html += `<div class="rain" style="left:${num(x)}%;height:${num(height, 1)}px;opacity:${mm > 0 ? 0.75 : 0.35}"></div>`;
        if (!run) {
          run = { t: h.t, mm: 0, prob: 0 };
          runs.push(run);
        }
        run.mm += mm;
        run.prob = Math.max(run.prob, prob);
      } else {
        run = null;
      }
    }
    for (const r of runs) {
      const x = pct(r.t);
      if (x >= 98 || r.t < now - HOUR) continue;
      const left = Math.max(0, x);
      const txt = r.mm > 0 ? tr(l, "mm", { v: (Math.round(r.mm * 10) / 10).toString().replace(".", l === "de" ? "," : ".") }) : tr(l, "prob", { v: Math.round(r.prob) });
      html += `<div class="rtag" style="left:${num(left)}%"><ha-icon icon="mdi:weather-rainy"></ha-icon>${txt}</div>`;
    }
    if (wxMode === "full" && pts.length > 1) {
      const temps = pts.map((h) => h.point.temperature);
      const min = Math.min(...temps);
      const max = Math.max(...temps);
      const range = Math.max(4, max - min);
      const coords = pts.map((h) => [pct(h.t) * 10, 22 - ((h.point.temperature - min) / range) * 18]);
      const d = smoothPath(coords);
      html += `<svg class="curve" viewBox="0 0 1000 26" preserveAspectRatio="none" aria-hidden="true">
        <path d="${d} L${coords[coords.length - 1][0]} 26 L${coords[0][0]} 26 Z" style="fill:var(--ink);opacity:.045"></path>
        <path d="${d}" fill="none" stroke-width="1.5" stroke-linecap="round" vector-effect="non-scaling-stroke" style="stroke:var(--mut);opacity:.8"></path></svg>`;
    }
    // As many hourly values as fit (≥ 56 px apart).
    const pxHour = inner * (HOUR / win.span);
    const step = [1, 2, 3, 4, 6, 12].find((s) => pxHour * s >= 56) || 12;
    for (const h of wxMode === "rain" ? [] : series) {
      if (h.t.getHours() % step !== 0 || !h.point) continue;
      const p = pct(h.t);
      const x = (p / 100) * inner;
      if (x < 14 || x > inner - 14) continue;
      const night = nights.some(([a, b]) => h.t >= a && h.t < b);
      const cond = h.point.condition;
      const icon = (night && NIGHT_ICONS[cond]) || WEATHER_ICONS[cond] || "mdi:weather-cloudy";
      const temp = typeof h.point.temperature === "number" ? `${Math.round(h.point.temperature)}°` : "";
      html += `<div class="wi" style="left:${num(p)}%"><ha-icon icon="${icon}"></ha-icon><span>${temp}</span></div>`;
    }
    if (now > win.ws) html += `<div class="past" data-key="past" style="width:${num(Math.max(0, Math.min(100, pct(now))))}%"></div>`;
    html += `</div>`;
    return html;
  }

  _eventsHtml(now, win, pct, inner) {
    const l = this._lang;
    const evs = (this._events || [])
      .map((e) => {
        const allDay = !!(e.start && e.start.date && !e.start.dateTime);
        const s = allDay ? new Date(`${e.start.date}T00:00:00`) : new Date(e.start.dateTime || e.start);
        const en = allDay ? new Date(`${e.end.date}T00:00:00`) : new Date(e.end.dateTime || e.end);
        return { allDay, s, e: en, title: e.summary || "", color: e._color };
      })
      .filter((e) => e.e > win.ws && e.s < win.we);
    // Rows hold occupied pixel ranges. Timed events first: full width if it fits, else shortened to their
    // own duration (title cut off) before moving to another row. All-day events fill the gaps afterwards.
    const rows = [];
    const placed = [];
    const hits = (r, a, b) => (rows[r] || []).filter((o) => a < o.xpx + o.wpx + 4 && b > o.xpx - 4);
    const free = (r, a, b) => !hits(r, a, b).length;
    const take = (r, o) => (rows[r] = rows[r] || []).push(o);
    for (const e of evs.filter((x) => !x.allDay).sort((a, b) => a.s - b.s)) {
      const xpx = (Math.max(0, pct(e.s)) / 100) * inner;
      const dpx = ((Math.min(100, pct(e.e)) - Math.max(0, pct(e.s))) / 100) * inner;
      const tw = 36 + (5 + e.title.length) * 6.2;
      const full = Math.min(Math.max(dpx, tw), inner - xpx);
      const short = Math.min(full, Math.max(dpx, 64));
      let row = 0;
      let wpx = full;
      for (;; row++) {
        if (free(row, xpx, xpx + full)) break;
        if (free(row, xpx, xpx + short)) {
          wpx = short;
          break;
        }
        // Earlier events give way: shortened to their own duration, if that makes room.
        const others = hits(row, xpx, xpx + short);
        if (others.every((o) => o.min !== undefined && o.xpx + o.min + 4 <= xpx)) {
          for (const o of others) o.wpx = o.min;
          wpx = short;
          break;
        }
      }
      const item = { ...e, row, xpx, wpx, dpx, min: short, html: "" };
      take(row, item);
      placed.push(item);
      item.html = () => `<span class="dot" style="background:${e.color};width:6px;height:6px"></span><span class="et">${fmtHM(e.s)}</span><span class="en">${escapeHtml(e.title)}</span><span class="ed" style="width:${num(Math.min(100, (dpx / item.wpx) * 100), 1)}%;background:${e.color}"></span>`;
    }
    for (const e of evs.filter((x) => x.allDay)) {
      const w = Math.min(210, inner, 40 + e.title.length * 6.2 + 54);
      let row = 0;
      let xpx = null;
      for (; xpx === null; row++) {
        const starts = [0, ...(rows[row] || []).map((o) => o.xpx + o.wpx + 6)].sort((m, n) => m - n);
        xpx = starts.find((x) => x + w <= inner && free(row, x, x + w)) ?? null;
        if (xpx !== null) break;
      }
      const item = { ...e, row, xpx, wpx: w };
      take(row, item);
      placed.push({ ...item, html: `<span class="dot" style="background:${e.color};width:6px;height:6px"></span><span class="en">${escapeHtml(e.title)} · ${tr(l, "allDay")}</span>` });
    }
    const nrows = Math.max(1, rows.length);
    let html = `<div class="ev" data-key="ev" style="height:${nrows * 29 - 5}px">`;
    for (const p of placed) {
      html += `<div class="e${p.allDay ? " ad" : ""}" style="left:${num(p.xpx, 1)}px;top:${p.row * 29}px;width:${num(p.wpx, 1)}px">${typeof p.html === "function" ? p.html() : p.html}</div>`;
    }
    if (now > win.ws) html += `<div class="past" data-key="past" style="width:${num(Math.max(0, Math.min(100, pct(now))))}%"></div>`;
    html += `</div>`;
    return html;
  }

  _axisHtml(win, sun, pct, inner) {
    const pxHour = inner * (HOUR / win.span);
    const step = [1, 2, 3, 6, 12].find((s) => pxHour * s >= 64) || 12;
    const showSun = !!this._cfg.weather_entity;
    const sunPx = showSun ? sun.map((s) => (pct(s.t) / 100) * inner) : [];
    let html = `<div class="axis" data-key="axis">`;
    const first = new Date(win.ws);
    first.setMinutes(0, 0, 0);
    for (let t = first.getTime(); t <= win.we.getTime(); t += HOUR) {
      const d = new Date(t);
      if (d.getHours() % step !== 0) continue;
      const p = pct(d);
      const x = (p / 100) * inner;
      if (x < 10 || x > inner - 10) continue;
      if (sunPx.some((s) => Math.abs(s - x) < 40)) continue;
      if (win.rolling && d.getHours() === 0) {
        const wd = new Intl.DateTimeFormat(this._locale(), { weekday: "short" }).format(d);
        html += `<span class="day" style="left:${num(p)}%">${escapeHtml(wd)}</span>`;
        continue;
      }
      html += `<span style="left:${num(p)}%">${String(d.getHours()).padStart(2, "0")}</span>`;
    }
    if (showSun) {
      for (const s of sun) {
        const icon = s.kind === "rise" ? "mdi:weather-sunset-up" : "mdi:weather-sunset-down";
        html += `<span class="sun" style="left:${num(pct(s.t))}%"><ha-icon icon="${icon}"></ha-icon>${fmtHM(s.t)}</span>`;
      }
    }
    html += `</div>`;
    return html;
  }

  _showNextDay(now, win) {
    const mode = this._cfg.next_day;
    if (mode === "never") return false;
    if (mode === "always") return true;
    const evening = new Date(win.base);
    evening.setHours(15, 0, 0, 0);
    const items = this._items();
    const bed = items.find((it) => !it.base && it.s >= evening && it.s < win.we && this._phase(it.phase).confirm);
    const from = bed ? bed.s : new Date(new Date(win.base).setHours(20, 0, 0, 0));
    return now >= from;
  }

  /** Weather of one date: daily forecast if there is one, filled up from the hourly forecast. */
  _dayWeather(day) {
    const iso = isoDate(day);
    const daily = (this._daily || []).find((f) => isoDate(new Date(f.datetime)) === iso);
    const hours = (this._forecast || []).filter((f) => isoDate(new Date(f.datetime)) === iso);
    if (!daily && hours.length < 6) return null;
    const temps = hours.map((h) => h.temperature).filter((t) => typeof t === "number");
    const out = daily
      ? { hi: daily.temperature, lo: daily.templow, cond: daily.condition, mm: daily.precipitation, prob: daily.precipitation_probability }
      : { hi: Math.max(...temps), lo: Math.min(...temps), cond: null, mm: 0, prob: 0 };
    if (typeof out.lo !== "number" && temps.length) out.lo = Math.min(...temps);
    if (hours.length) {
      const mm = hours.reduce((a, h) => a + (h.precipitation || 0), 0);
      if (typeof out.mm !== "number") out.mm = mm;
      if (typeof out.prob !== "number") out.prob = Math.max(0, ...hours.map((h) => h.precipitation_probability || 0));
      if (!out.cond) {
        const count = {};
        for (const h of hours.filter((x) => new Date(x.datetime).getHours() >= 8 && new Date(x.datetime).getHours() <= 20)) count[h.condition] = (count[h.condition] || 0) + 1;
        out.cond = Object.keys(count).sort((a, b) => count[b] - count[a])[0] || "cloudy";
      }
    }
    const snowy = (c) => c === "snowy" || c === "snowy-rainy";
    out.snow = snowy(out.cond) || hours.some((h) => snowy(h.condition));
    out.sleet = out.cond === "snowy-rainy" || hours.some((h) => h.condition === "snowy-rainy");
    return out;
  }

  _rainText(dw) {
    const l = this._lang;
    const v = (x) => (Math.round(x * 10) / 10).toString().replace(".", l === "de" ? "," : ".");
    if (dw.snow) return { wet: true, text: dw.sleet && !["snowy"].includes(dw.cond) ? tr(l, "snowRain") : tr(l, "snow") };
    if ((dw.mm || 0) >= 0.2) return { wet: true, text: tr(l, "rainMM", { v: v(dw.mm) }) };
    if ((dw.prob || 0) >= 40) return { wet: true, text: tr(l, "rainProb", { v: Math.round(dw.prob) }) };
    return { wet: false, text: tr(l, "dry") };
  }

  /** Wide card: current weather and the next event fill the space between phase and buttons. */
  _headInfoHtml(now, room = 1000) {
    const l = this._lang;
    const parts = [];
    const ent = this._cfg.weather_entity;
    const st = ent && this._hass && this._hass.states[ent];
    if (this._cfg.head_weather !== false && st && st.state !== "unavailable" && room >= 150) {
      room -= 172;
      const night = this._hass.states["sun.sun"] && this._hass.states["sun.sun"].state === "below_horizon";
      const icon = (night && NIGHT_ICONS[st.state]) || WEATHER_ICONS[st.state] || "mdi:weather-cloudy";
      const t = st.attributes.temperature;
      const today = this._dayWeather(now);
      let sub = today ? tr(l, "hiLo", { h: fmtTemp(today.hi), l: fmtTemp(today.lo) }) : "";
      let wet = false;
      const soon = (this._forecast || []).find((f) => {
        const ft = new Date(f.datetime).getTime();
        return ft > now.getTime() - HOUR && ft < now.getTime() + 12 * HOUR && ((f.precipitation || 0) > 0.1 || (f.precipitation_probability || 0) >= 50);
      });
      if (soon) {
        wet = true;
        const ft = new Date(soon.datetime);
        sub = ft <= now ? tr(l, "rainNow") : tr(l, "rainFrom", { t: fmtHM(ft) });
      }
      parts.push(`<div class="hw" data-key="hw"><ha-icon icon="${icon}"></ha-icon><div class="hcol"><span class="ht">${typeof t === "number" ? `${fmtTemp(t)}°` : "–"}</span>${sub ? `<span class="hs${wet ? " rain" : ""}">${wet ? `<ha-icon icon="mdi:umbrella-outline"></ha-icon>` : ""}${sub}</span>` : ""}</div></div>`);
    }
    if (this._cfg.head_event !== false && (this._cfg.calendar_entities || []).length && this._events) {
      const evs = this._events
        .filter((e) => e.start && e.start.dateTime)
        .map((e) => ({ s: new Date(e.start.dateTime), e: new Date(e.end.dateTime || e.start.dateTime), title: e.summary || "", color: e._color }))
        .filter((e) => e.e > now && e.s < new Date(now.getTime() + 24 * HOUR))
        .sort((a, b) => a.s - b.s);
      const ev = evs[0];
      if (ev && room >= 170) {
        let when;
        if (ev.s <= now) when = tr(l, "evNow", { t: fmtHM(ev.e) });
        else if (isoDate(ev.s) !== isoDate(now)) when = tr(l, "evTomorrow", { t: fmtHM(ev.s) });
        else when = `${fmtHM(ev.s)} · ${tr(l, "evIn", { d: fmtDuration((ev.s - now) / MIN) })}`;
        parts.push(`<div class="he" data-key="he"><span class="dot" style="background:${ev.color}"></span><div class="hcol"><span class="het">${escapeHtml(ev.title)}</span><span class="hs">${when}</span></div></div>`);
      }
    }
    if (!parts.length) return "";
    return `<div class="hinfo" data-key="hinfo">${parts.join(`<div class="vdiv"></div>`)}</div>`;
  }

  _nextDayHtml(now, win) {
    const l = this._lang;
    const ws = addDays(win.ws, 1);
    const we = addDays(win.we, 1);
    const span = we - ws;
    const pct = (d) => ((d - ws) / span) * 100;
    const items = this._items().filter((it) => it.e > ws && it.s < we);
    const date = isoDate(addDays(win.base, 1));
    const title = new Intl.DateTimeFormat(this._locale(), { weekday: "long", day: "numeric", month: "long" }).format(addDays(win.base, 1));
    let html = `<div class="nd" data-key="nd" data-leave><div class="ndl"><span class="t0">${tr(l, "tomorrow")}</span><span class="t1">${escapeHtml(title)}</span><span class="t2">${escapeHtml(this._routineName(date))}</span></div>`;
    if (this._cfg.weather_entity && this._cfg.weather_tomorrow !== false) {
      const dw = this._dayWeather(addDays(win.base, 1));
      if (dw) {
        const rain = this._rainText(dw);
        html += `<div class="ndx" data-key="ndx"><ha-icon icon="${WEATHER_ICONS[dw.cond] || "mdi:weather-cloudy"}"></ha-icon><div class="hcol"><span class="t">${tr(l, "hiLo", { h: fmtTemp(dw.hi), l: fmtTemp(dw.lo) })}</span><span class="r${rain.wet ? " wet" : ""}">${rain.text}</span></div></div>`;
      }
    }
    const noon = new Date(addDays(win.base, 1).setHours(12, 0, 0, 0));
    const wake = items.find((it) => !it.base && it.s < noon && (this._phase(it.phase).important || this._phase(it.phase).confirm || this._phase(it.phase).snooze));
    html += `<div class="nds"><div class="mini">`;
    for (const it of items) {
      const s = it.s < ws ? ws : it.s;
      const e = it.e > we ? we : it.e;
      const c = this._colors(it.phase);
      const isW = wake && it.i === wake.i;
      html += `<div data-key="${it.key}" style="left:calc(${num(pct(s))}% + 1px);width:calc(${num(pct(e) - pct(s))}% - 2px);background:${c.bg};opacity:${isW ? 1 : 0.6};box-shadow:${isW ? "inset 0 0 0 1.5px rgba(255,255,255,.85)" : "none"}"></div>`;
    }
    html += `</div><div class="axis" style="margin-top:0;height:13px">`;
    for (let h = 0; h < 48; h++) {
      const d = new Date(midnight(ws).getTime() + h * HOUR);
      if (d < ws || d > we || d.getHours() % 6 !== 0) continue;
      const p = pct(d);
      if (p < 3 || p > 97) continue;
      html += `<span style="left:${num(p)}%">${String(d.getHours()).padStart(2, "0")}</span>`;
    }
    html += `</div></div>`;
    if (wake) {
      const ph = this._phase(wake.phase);
      const c = this._colors(wake.phase);
      const alarm = ph.snooze || ph.confirm;
      const main = alarm ? tr(l, "tomorrowAt", { t: fmtHM(wake.e) }) : `${escapeHtml(ph.name)} ${fmtHM(wake.s)}`;
      const sub = alarm ? `${escapeHtml(ph.name)} · ${tr(l, "lightFrom", { t: fmtHM(wake.s) })}` : tr(l, "fromTo", { a: fmtHM(wake.s), b: fmtHM(wake.e) });
      html += `<div class="ndw"><div class="wt" style="background:${c.bg};color:${c.fg}"><ha-icon icon="${escapeHtml(ph.icon)}"></ha-icon></div>
        <div style="display:flex;flex-direction:column;gap:1px"><span class="wx1">${main}</span><span class="wx2">${sub}</span></div>
        <button class="sec" style="height:34px;border-radius:10px;padding:0 12px;font-size:12.5px" data-action="shift-dialog" data-seg="${wake.i}"><ha-icon icon="mdi:clock-edit-outline"></ha-icon>${tr(l, "shift")}</button></div>`;
    }
    html += `</div>`;
    return html;
  }

  // --- toast -----------------------------------------------------------------------------------

  _showToast(text, undo = null) {
    clearTimeout(this._toastTimer);
    this._toast = { text, undo, id: (this._toastSeq = (this._toastSeq || 0) + 1) };
    this._render();
    this._toastTimer = setTimeout(() => {
      this._toast = null;
      this._render();
    }, undo ? 7000 : 5000);
  }

  // --- interaction -----------------------------------------------------------------------------

  _onClick(ev) {
    const el = ev.composedPath().find((n) => n instanceof HTMLElement && n.dataset && n.dataset.action);
    if (!el) return;
    const action = el.dataset.action;
    const seg = el.dataset.seg !== undefined ? Number(el.dataset.seg) : null;
    switch (action) {
      case "settings":
        this._navigate(`${PANEL_PATH}?rhythm=${encodeURIComponent(this._cfg.rhythm)}`);
        break;
      case "quick":
        this._quickStart(el.dataset.phase);
        break;
      case "resume":
        this._bar = null;
        this._act({ action: "resume" });
        break;
      case "restore":
        this._bar = null;
        this._act({ action: "restore" }).then((ok) => ok && this._showToast(tr(this._lang, "restored"), () => this._act({ action: "undo_restore" })));
        break;
      case "confirm":
        this._act({ action: "confirm" });
        break;
      case "snooze": {
        const ph = this._phase((this._snap.current || {}).phase);
        this._act({ action: "snooze", minutes: ph.snooze_minutes || 9 });
        break;
      }
      case "override-bar":
        if (this._bar) {
          this._bar = null;
          clearTimeout(this._barTimer);
          this._render();
        } else this._openBar(this._snap.override && this._snap.override.phase, false);
        break;
      case "bar-choose":
        this._barChoose(el.dataset.val);
        break;
      case "bar-undo":
        this._bar = null;
        clearTimeout(this._barTimer);
        this._act({ action: "resume" });
        this._render();
        break;
      case "switch":
        this._openOverlay({ kind: "switch", phase: null, until: "next" });
        break;
      case "shift-dialog":
        this._openShift(seg);
        break;
      case "deselect":
        this._sel = null;
        this._render();
        break;
      case "jump": {
        const it = this._items().find((x) => x.i === Number(el.dataset.seg));
        this._sel = null;
        this._render();
        if (it) this._tapPhase(it);
        break;
      }
      case "undo":
        if (this._toast && this._toast.undo) {
          const u = this._toast.undo;
          this._toast = null;
          this._render();
          u();
        }
        break;
      default:
        break;
    }
  }

  _onChange(ev) {
    const el = ev.composedPath()[0];
    if (el && el.dataset && el.dataset.input === "bar-until" && el.value) {
      this._armBar();
      this._act({ action: "update", until: this._timeToDate(el.value).toISOString() });
    }
  }

  async _barChoose(val) {
    if (!this._bar) return;
    this._bar.choice = val;
    this._armBar();
    this._render();
    if (val === "open") await this._act({ action: "update", open: true });
    else if (val.startsWith("d")) {
      const mins = Number(val.slice(1));
      const ov = this._snap.override;
      const base = this._bar.fresh && ov ? new Date(ov.start) : new Date();
      await this._act({ action: "update", until: new Date(base.getTime() + mins * MIN).toISOString() });
    }
  }

  _navigate(path) {
    history.pushState(null, "", path);
    window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
  }

  async _quickStart(phaseId) {
    const ok = await this._act({ action: "start", phase: phaseId });
    if (ok) this._openBar(phaseId, true);
  }

  _openShift(segIndex) {
    const items = this._items();
    let it = segIndex !== null && segIndex !== undefined ? items.find((x) => x.i === segIndex) : null;
    const now = new Date();
    if (!it) {
      const cur = this._snap.current || {};
      it = items.find((x) => x.editable && x.entry === cur.entry && x.date === cur.date && x.e > now);
      if (!it) it = items.find((x) => x.editable && x.s > now);
    }
    if (!it || !it.editable) return;
    this._openOverlay({ kind: "shift", item: it, start: minutesOfDay(it.s), end: minutesOfDay(it.e), following: false });
  }

  _flashSeg(key) {
    this._flash = { key, until: Date.now() + 520 };
    this._render();
    setTimeout(() => {
      if (this._flash && this._flash.key === key) {
        this._flash = null;
        this._render();
      }
    }, 560);
  }

  /** A tap on a phase means "this phase now". */
  async _tapPhase(it) {
    const l = this._lang;
    const now = new Date();
    const items = this._items();
    const ph = this._phase(it.phase);
    this._flashSeg(it.key);
    const curIdx = items.findIndex((x) => x.s <= now && now < x.e);
    const cur = curIdx >= 0 ? items[curIdx] : null;
    if (cur && cur.key === it.key && !this._snap.override) return; // the running phase: only feedback
    if (it.s > now) {
      const direct = cur && items[curIdx + 1] && items[curIdx + 1].key === it.key;
      if (direct && it.editable && !this._snap.override) {
        const start = new Date(Math.floor(now.getTime() / MIN) * MIN).toISOString();
        if (await this._act({ action: "shift", date: it.date, entry: it.entry, start })) {
          this._showToast(tr(l, "startsNow", { p: escapeHtml(ph.name) }), () => this._act({ action: "undo_shift" }));
        }
        return;
      }
      const data = { action: "start", phase: it.phase };
      if (it.open) data.open = true;
      else data.until = it.e.toISOString();
      if (await this._act(data)) {
        const text = it.open ? tr(l, "jumpOpen", { p: escapeHtml(ph.name) }) : tr(l, "jumpTo", { p: escapeHtml(ph.name), t: fmtHM(it.e) });
        this._showToast(text, () => this._act({ action: "resume" }));
      }
      return;
    }
    // A phase from earlier today (or the running one while a special phase covers the plan).
    const planEnd = this._snap.override ? this._snap.plan_now && this._snap.plan_now.end : cur && !cur.open ? cur.e.toISOString() : null;
    const data = { action: "start", phase: it.phase };
    if (planEnd) data.until = new Date(planEnd).toISOString();
    else data.open = true;
    if (cur && cur.key === it.key && this._snap.override) {
      // Tapping the plan's own phase under a special phase: back to the plan.
      if (await this._act({ action: "resume" })) this._showToast(tr(l, "startsNow", { p: escapeHtml(ph.name) }));
      return;
    }
    if (await this._act(data)) {
      const text = planEnd ? tr(l, "jumpBack", { p: escapeHtml(ph.name), t: fmtHM(planEnd) }) : tr(l, "jumpOpen", { p: escapeHtml(ph.name) });
      this._showToast(text, () => this._act({ action: "resume" }));
    }
  }

  // Strand gestures (tap_action "select", the default): tap = select with handles and an action bar,
  // hold = "this phase now". With "jump" the other way round. Dragging handles or the selection shifts.
  _onPointerDown(ev) {
    if (ev.button !== undefined && ev.button !== 0) return;
    const path = ev.composedPath();
    const handle = path.find((n) => n instanceof HTMLElement && n.classList && n.classList.contains("handle"));
    const segEl = path.find((n) => n instanceof HTMLElement && n.classList && n.classList.contains("seg"));
    const strand = path.find((n) => n instanceof HTMLElement && n.classList && n.classList.contains("strand"));
    if (!strand || (!handle && !segEl)) return;
    const idx = Number((handle || segEl).dataset.seg);
    const it = (this._visible || []).find((x) => x.i === idx);
    if (!it) return;
    let mode = "tap";
    if (handle) mode = handle.dataset.handle;
    else if (it.editable && it.key === this._sel) mode = "move";
    const rect = strand.getBoundingClientRect();
    const d = { mode, it, x0: ev.clientX, y0: ev.clientY, minPerPx: this._win.span / MIN / rect.width, delta: 0, moved: false, strand, segEl, pressed: false };
    this._drag = d;
    try {
      strand.setPointerCapture(ev.pointerId);
    } catch (_e) {
      /* ignore */
    }
    if (mode !== "tap") {
      ev.preventDefault();
    } else if (segEl && (this._cfg.tap_action !== "jump" || it.editable)) {
      // Holding does the other thing than tapping: with "select" it starts the phase, with "jump" it selects.
      segEl.classList.add("pressing");
      this._pressTimer = setTimeout(() => {
        d.pressed = true;
        segEl.classList.remove("pressing");
        if (navigator.vibrate) navigator.vibrate(12);
        if (this._cfg.tap_action === "jump") {
          this._sel = it.key;
          this._render();
        } else {
          this._sel = null;
          this._flashSeg(it.key);
          this._tapPhase(it);
        }
      }, LONG_PRESS);
    }
    const move = (e) => this._onPointerMove(e);
    const up = (e) => {
      strand.removeEventListener("pointermove", move);
      strand.removeEventListener("pointerup", up);
      strand.removeEventListener("pointercancel", up);
      this._onPointerUp(e);
    };
    strand.addEventListener("pointermove", move);
    strand.addEventListener("pointerup", up);
    strand.addEventListener("pointercancel", up);
  }

  _cancelPress(d) {
    clearTimeout(this._pressTimer);
    if (d && d.segEl) d.segEl.classList.remove("pressing");
  }

  _onPointerMove(ev) {
    const d = this._drag;
    if (!d) return;
    const dx = ev.clientX - d.x0;
    const dy = ev.clientY - d.y0;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
      if (!d.moved) this._cancelPress(d);
      d.moved = true;
    }
    if (d.mode === "tap" || !d.moved) return;
    this._dragging = true;
    d.strand.classList.add("dragging");
    const delta = Math.round((dx * d.minPerPx) / 5) * 5;
    if (delta === d.delta) return;
    d.delta = delta;
    const { it } = d;
    let s = it.s.getTime();
    let e = it.e.getTime();
    if (d.mode === "start") s = Math.min(s + delta * MIN, e - 5 * MIN);
    else if (d.mode === "end") e = Math.max(e + delta * MIN, s + 5 * MIN);
    else {
      s += delta * MIN;
      e += delta * MIN;
    }
    const { ws, span } = this._win;
    const pct = (t) => ((t - ws.getTime()) / span) * 100;
    const segEl = d.strand.querySelector(`.seg[data-seg="${it.i}"]`);
    if (segEl) {
      segEl.style.left = `calc(${pct(s)}% + 1px)`;
      segEl.style.width = `calc(${pct(e) - pct(s)}% - 2px)`;
      segEl.style.zIndex = "1";
    }
    for (const h of d.strand.querySelectorAll(".handle")) h.style.left = `${pct(h.dataset.handle === "start" ? s : e)}%`;
    let tip = d.strand.parentElement.querySelector(".tip");
    if (!tip) {
      tip = document.createElement("div");
      tip.className = "tip";
      d.strand.parentElement.appendChild(tip);
    }
    const l = this._lang;
    const deltaTxt = `${delta > 0 ? "+" : "−"}${fmtDuration(Math.abs(delta))}`;
    const label = d.mode === "start" ? tr(l, "start") : d.mode === "end" ? tr(l, "end") : `${fmtHM(s)}–${fmtHM(e)}`;
    tip.textContent = d.mode === "move" ? `${label} · ${deltaTxt}` : `${label} ${fmtHM(d.mode === "start" ? s : e)} · ${deltaTxt}`;
    tip.style.left = `${pct(d.mode === "start" ? s : d.mode === "end" ? e : (s + e) / 2)}%`;
    tip.style.top = `${d.strand.offsetTop - 28}px`;
    d.s = s;
    d.e = e;
  }

  async _onPointerUp(_ev) {
    const d = this._drag;
    this._drag = null;
    this._dragging = false;
    if (!d) return;
    this._cancelPress(d);
    d.strand.classList.remove("dragging");
    const tip = d.strand.parentElement && d.strand.parentElement.querySelector(".tip");
    if (tip) tip.remove();
    if (d.mode === "tap") {
      if (d.pressed || d.moved) return;
      if (this._cfg.tap_action !== "jump") {
        this._sel = this._sel === d.it.key ? null : d.it.key;
        this._render();
        return;
      }
      if (this._sel) {
        this._sel = null;
        this._render();
        return;
      }
      this._tapPhase(d.it);
      return;
    }
    if (!d.moved || !d.delta || !d.it.editable) {
      if (!d.moved && d.mode === "move") this._sel = null;
      this._render();
      return;
    }
    await this._applyShift(d.it, d.mode === "end" ? null : new Date(d.s), d.mode === "start" ? null : new Date(d.e), false);
  }

  /** Neighbours that touch the item and belong to the plan. */
  _neighbours(it) {
    const items = this._items().filter((x) => x.editable);
    const prev = items.find((x) => x.e.getTime() === it.s.getTime() && x.i !== it.i);
    const next = items.find((x) => x.s.getTime() === it.e.getTime() && x.i !== it.i);
    return { prev, next };
  }

  async _applyShift(it, newS, newE, following) {
    const l = this._lang;
    // Full moments, so that a shift may cross midnight. Neighbours that touch the phase move along.
    const data = { action: "shift", date: it.date, entry: it.entry };
    if (newS) data.start = newS.toISOString();
    if (newE) data.end = newE.toISOString();
    if (following) data.following = true;
    else {
      const { prev, next } = this._neighbours(it);
      const also = [];
      if (newS && prev && newS.getTime() !== it.s.getTime()) also.push({ date: prev.date, entry: prev.entry, end: data.start });
      if (newE && next && newE.getTime() !== it.e.getTime()) also.push({ date: next.date, entry: next.entry, start: data.end });
      if (also.length) data.also = also;
    }
    const ok = await this._act(data);
    this._sel = null;
    this._render();
    if (!ok) return;
    const ph = this._phase(it.phase);
    const dayTxt = this._dayLabel(newS || it.s);
    let text;
    if (newS && newE) text = tr(l, "movedAll", { p: escapeHtml(ph.name), d: dayTxt, a: fmtHM(newS), b: fmtHM(newE) });
    else if (newE) text = tr(l, "movedEnd", { p: escapeHtml(ph.name), d: dayTxt, t: fmtHM(newE) });
    else text = tr(l, "movedStart", { p: escapeHtml(ph.name), d: dayTxt, t: fmtHM(newS) });
    this._showToast(text, () => this._act({ action: "undo_shift" }));
  }

  // --- overlays (phase switch, shift dialog) ----------------------------------------------------

  _openOverlay(view) {
    this._closeOverlay(true);
    const ov = document.createElement(OVERLAY_TYPE);
    ov.card = this;
    ov.view = view;
    const cs = getComputedStyle(this);
    for (const v of ["--primary-text-color", "--secondary-text-color", "--divider-color", "--card-background-color", "--ha-card-background", "--primary-color"]) {
      const val = cs.getPropertyValue(v);
      if (val) ov.style.setProperty(v, val.trim());
    }
    const bg = cs.getPropertyValue("--ha-card-background").trim() || cs.getPropertyValue("--card-background-color").trim() || "#fff";
    const dark = !!(this._hass && this._hass.themes && this._hass.themes.darkMode);
    ov.style.setProperty("--mc-dlg", dark ? `color-mix(in srgb, ${bg} 92%, white)` : bg);
    ov.style.setProperty("--mc-font", cs.fontFamily);
    document.body.appendChild(ov);
    this._overlay = ov;
    ov.render();
  }

  _closeOverlay(now = false) {
    const ov = this._overlay;
    if (!ov) return;
    this._overlay = null;
    if (now || REDUCED()) {
      ov.remove();
      return;
    }
    ov.classList.add("closing");
    setTimeout(() => ov.remove(), 200);
  }

  _overlayHtml(view) {
    const l = this._lang;
    if (!this._snap) return "";
    if (view.kind === "switch") {
      const phases = Object.values(this._snap.phases || {});
      const cur = (this._snap.current || {}).phase;
      const sel = view.phase || null;
      let html = `<div class="hd"><span class="tt"><span class="t1">${tr(l, "switch")}</span></span></div><div class="grid3">`;
      for (const p of phases) {
        const c = this._colors(p.id);
        const on = sel ? sel === p.id : false;
        html += `<button class="ptile${on ? " on" : ""}" data-act="pick" data-val="${escapeHtml(p.id)}" ${p.id === cur && !sel ? 'style="opacity:.55"' : ""}><span class="pi" style="background:${c.bg};color:${c.fg}"><ha-icon icon="${escapeHtml(p.icon)}"></ha-icon></span><span class="pn">${escapeHtml(p.name)}</span></button>`;
      }
      html += `</div>`;
      const now = new Date();
      const nextPlan = this._items().find((x) => x.s > now && !x.base && x.phase !== sel);
      const opts = [];
      if (nextPlan) opts.push(["next", tr(l, "untilNext", { p: escapeHtml(this._phase(nextPlan.phase).name), t: fmtHM(nextPlan.s) })]);
      opts.push(["d30", "30 min"], ["d60", "1 h"], ["d120", "2 h"], ["until", tr(l, "untilTime")], ["open", tr(l, "openEnd")]);
      html += `<div style="display:flex;flex-direction:column;gap:8px"><span class="lbl">${tr(l, "untilWhen")}</span><div class="chips">`;
      for (const [k, label] of opts) html += `<button class="opt${view.until === k ? " on" : ""}" data-act="until" data-val="${k}">${label}</button>`;
      html += `</div>`;
      if (view.until === "until") html += `<input type="time" data-act="until-time" value="${view.untilTime || fmtHM(new Date(Date.now() + HOUR))}">`;
      html += `</div><div class="acts"><span class="sp"></span><button class="tb" data-act="close">${tr(l, "cancel")}</button><button class="fb" data-act="do-switch" ${sel ? "" : 'disabled style="opacity:.4"'}>${tr(l, "doSwitch")}</button></div>`;
      return html;
    }
    if (view.kind === "shift") {
      const it = view.item;
      const ph = this._phase(it.phase);
      const c = this._colors(it.phase);
      const dayTitle = new Intl.DateTimeFormat(this._locale(), { weekday: "long", day: "numeric", month: "long" }).format(new Date(`${it.date}T12:00:00`));
      const routine = this._routineName(it.date);
      const endLabel = ph.snooze ? tr(l, "alarm") : tr(l, "end");
      const deltaTxt = (v, was) => {
        const d = v - was;
        return d ? `${d > 0 ? "+" : "−"}${fmtDuration(Math.abs(d))}` : "";
      };
      const step = (key, label, val, was) => `<div class="step"><div class="lbl"><span>${label}</span><span>${deltaTxt(val, was)}</span></div>
        <div class="sr"><button class="round" data-act="step" data-key="${key}" data-val="-5" aria-label="${tr(l, "earlier")}">−</button><span class="tv">${minutesToHM(val)}</span><button class="round" data-act="step" data-key="${key}" data-val="5" aria-label="${tr(l, "laterBtn")}">+</button></div>
        <div class="grid4">${[-30, -15, 15, 30].map((v) => `<button class="opt" data-act="step" data-key="${key}" data-val="${v}">${v > 0 ? "+" : "−"}${Math.abs(v)}</button>`).join("")}</div></div>`;
      let html = `<div class="hd"><span class="ti" style="background:${c.bg};color:${c.fg}"><ha-icon icon="${escapeHtml(ph.icon)}"></ha-icon></span><span class="tt"><span class="t1">${escapeHtml(ph.name)}</span><span class="t2">${escapeHtml(dayTitle)}${routine ? ` · ${escapeHtml(routine)}` : ""}</span></span></div>`;
      html += step("start", tr(l, "start"), view.start, minutesOfDay(it.s));
      html += step("end", endLabel, view.end, minutesOfDay(it.e));
      html += `<button class="sw" data-act="toggle-following"><span class="swt"><b>${tr(l, "later")}</b><small>${view.following ? tr(l, "laterOn") : tr(l, "laterOff")}</small></span><span class="tg${view.following ? " on" : ""}"></span></button>`;
      html += `<span class="hint">${tr(l, "onlyThisDay", { d: escapeHtml(dayTitle), r: escapeHtml(routine || "–") })}</span>`;
      html += `<div class="acts"><button class="tb mut" data-act="reset-day">${tr(l, "resetDay")}</button><span class="sp"></span><button class="tb" data-act="close">${tr(l, "cancel")}</button><button class="fb" data-act="apply-shift">${tr(l, "apply")}</button></div>`;
      return html;
    }
    return "";
  }

  async _overlayAction(act, el, ov) {
    const view = ov.view;
    switch (act) {
      case "close":
        this._closeOverlay();
        return;
      case "pick":
        view.phase = el.dataset.val;
        ov.render();
        return;
      case "until":
        view.until = el.dataset.val;
        ov.render();
        return;
      case "do-switch": {
        if (!view.phase) return;
        const data = { action: "start", phase: view.phase };
        const now = new Date();
        if (view.until === "next") {
          const nextPlan = this._items().find((x) => x.s > now && !x.base && x.phase !== view.phase);
          if (nextPlan) data.until = nextPlan.s.toISOString();
        } else if (view.until && view.until.startsWith("d")) data.duration = Number(view.until.slice(1));
        else if (view.until === "open") data.open = true;
        else if (view.until === "until") data.until = this._timeToDate(view.untilTime || fmtHM(new Date(Date.now() + HOUR))).toISOString();
        this._closeOverlay();
        await this._act(data);
        return;
      }
      case "step": {
        const key = el.dataset.key;
        const v = Number(el.dataset.val);
        if (key === "start") view.start += v;
        else view.end += v;
        view.start = ((view.start % 1440) + 1440) % 1440;
        view.end = ((view.end % 1440) + 1440) % 1440;
        ov.render();
        return;
      }
      case "toggle-following":
        view.following = !view.following;
        ov.render();
        return;
      case "reset-day":
        this._closeOverlay();
        await this._act({ action: "reset_day", date: view.item.date });
        return;
      case "apply-shift": {
        const it = view.item;
        const s0 = minutesOfDay(it.s);
        const e0 = minutesOfDay(it.e);
        const newS = view.start !== s0 ? this._withMinutes(it.s, view.start, s0) : null;
        const newE = view.end !== e0 ? this._withMinutes(it.e, view.end, e0) : null;
        this._closeOverlay();
        if (newS || newE) await this._applyShift(it, newS, newE, view.following);
        return;
      }
      default:
        break;
    }
  }

  _overlayInput(act, el, ov) {
    if (act === "until-time" && el.value && ov.view.kind === "switch") ov.view.untilTime = el.value;
  }

  /** "HH:MM" → the next moment with that clock time (today or tomorrow). */
  _timeToDate(hm) {
    const m = parseHM(hm) ?? 0;
    const now = new Date();
    const d = midnight(now);
    d.setMinutes(m);
    if (d <= now) d.setDate(d.getDate() + 1);
    return d;
  }

  /** Same position as `orig`, clock time moved from `fromMin` to `toMin` (shortest way). */
  _withMinutes(orig, toMin, fromMin) {
    let diff = toMin - fromMin;
    if (diff > 720) diff -= 1440;
    if (diff < -720) diff += 1440;
    return new Date(orig.getTime() + diff * MIN);
  }
}

// ---------------------------------------------------------------------------------------------

class MaestroOverlay extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `<style>${OVERLAY_STYLE}</style><div class="scrim"></div><div class="dlg" role="dialog" aria-modal="true"></div>`;
    this._dlg = this.shadowRoot.querySelector(".dlg");
    this.shadowRoot.querySelector(".scrim").addEventListener("click", () => this.card && this.card._closeOverlay());
    this._dlg.addEventListener("click", (ev) => {
      const el = ev.composedPath().find((n) => n instanceof HTMLElement && n.dataset && n.dataset.act);
      if (!el || el.tagName === "INPUT") return;
      this.card._overlayAction(el.dataset.act, el, this);
    });
    this._dlg.addEventListener("change", (ev) => {
      const el = ev.target;
      if (el && el.dataset && el.dataset.act) this.card._overlayInput(el.dataset.act, el, this);
    });
    this._key = (ev) => {
      if (ev.key === "Escape" && this.card) this.card._closeOverlay();
    };
  }

  connectedCallback() {
    window.addEventListener("keydown", this._key);
  }

  disconnectedCallback() {
    window.removeEventListener("keydown", this._key);
  }

  render() {
    if (!this.card) return;
    morph(this._dlg, this.card._overlayHtml(this.view));
  }
}

// ---------------------------------------------------------------------------------------------

class MaestroCardEditor extends HTMLElement {
  constructor() {
    super();
    this._config = {};
    this._rhythms = null;
  }

  setConfig(config) {
    this._config = { ...config };
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._rhythms === null) {
      this._rhythms = [];
      hass
        .callWS({ type: "cloudless_maestro/rhythms" })
        .then((list) => {
          this._rhythms = list || [];
          this._render();
        })
        .catch(() => {
          this._rhythms = [];
          this._render();
        });
    }
    if (this._form) this._form.hass = hass;
    else this._render();
  }

  _schema() {
    const l = lang(this._hass);
    const s = EDITOR_STR[l];
    const rhythms = (this._rhythms || []).map((r) => ({ value: r.id, label: r.name }));
    const sel = (keys, prefix) => ({ select: { mode: "dropdown", options: keys.map((k) => ({ value: k, label: s[`${prefix}_${k}`] })) } });
    const cfg = { ...DEFAULTS, ...(this._config || {}) };
    const pctSel = (min, max) => ({ number: { min, max, step: 5, mode: "slider", unit_of_measurement: "%" } });
    const grid = (schema) => ({ type: "grid", name: "", schema });
    const section = (name, schema) => ({ type: "expandable", name, flatten: true, schema });
    return [
      { name: "rhythm", required: true, selector: { select: { mode: "dropdown", options: rhythms } } },
      section("sec_look", [
        grid([
          { name: "palette", selector: { select: { mode: "dropdown", options: PALETTE_KEYS.map((k) => ({ value: k, label: PALETTE_LABELS[l][k] })) } } },
          { name: "layout", selector: sel(["auto", "wide", "compact"], "l") },
        ]),
      ]),
      section("sec_clock", [
        { name: "clock", selector: { boolean: {} } },
        ...(cfg.clock
          ? [
              { name: "clock_size", selector: pctSel(50, 250) },
              { name: "date", selector: sel(["full", "weekday", "date", "none"], "d") },
              ...(cfg.date !== "none" ? [{ name: "date_size", selector: pctSel(50, 250) }] : []),
              { name: "show_routine", selector: { boolean: {} } },
            ]
          : []),
      ]),
      section("sec_phase", [
        { name: "phase_size", selector: pctSel(60, 200) },
        grid([
          { name: "show_next", selector: { boolean: {} } },
          { name: "show_progress", selector: { boolean: {} } },
        ]),
        grid([
          { name: "buttons", selector: sel(["auto", "top", "bottom", "none"], "b") },
          { name: "button_labels", selector: { boolean: {} } },
        ]),
      ]),
      section("sec_strand", [
        { name: "window_mode", selector: sel(["fixed", "rolling"], "w") },
        cfg.window_mode === "rolling"
          ? grid([
              { name: "window_past", selector: { number: { min: 0, max: 12, step: 1, mode: "box", unit_of_measurement: "h" } } },
              { name: "window_future", selector: { number: { min: 4, max: 30, step: 1, mode: "box", unit_of_measurement: "h" } } },
            ])
          : grid([
              { name: "window_start", selector: { time: {} } },
              { name: "window_end", selector: { time: {} } },
            ]),
        { name: "strand_size", selector: pctSel(50, 250) },
        { name: "tap_action", selector: sel(["select", "jump"], "t") },
        { name: "next_day", selector: sel(["bedtime", "always", "never"], "n") },
      ]),
      section("sec_weather", [
        { name: "weather_entity", selector: { entity: { domain: "weather" } } },
        ...(cfg.weather_entity
          ? [
              { name: "weather", selector: sel(["full", "values", "rain", "off"], "wx") },
              grid([
                { name: "weather_tomorrow", selector: { boolean: {} } },
                { name: "head_weather", selector: { boolean: {} } },
              ]),
            ]
          : []),
        { name: "calendar_entities", selector: { entity: { domain: "calendar", multiple: true } } },
        ...((cfg.calendar_entities || []).length ? [{ name: "head_event", selector: { boolean: {} } }] : []),
      ]),
    ];
  }

  _render() {
    if (!this._hass) return;
    const l = lang(this._hass);
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (sch) => EDITOR_STR[lang(this._hass)][sch.name] || sch.name;
      this._form.addEventListener("value-changed", (ev) => {
        const value = { ...ev.detail.value };
        for (const k of ["window_start", "window_end"]) if (value[k]) value[k] = cleanHM(value[k], DEFAULTS[k]);
        for (const k of Object.keys(value)) if (value[k] === "" || value[k] === undefined || value[k] === null) delete value[k];
        if (Array.isArray(value.calendar_entities) && !value.calendar_entities.length) delete value.calendar_entities;
        this._config = { type: this._config.type || `custom:${CARD_TYPE}`, ...value };
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: this._config }, bubbles: true, composed: true }));
      });
      this.appendChild(this._form);
    }
    if (this._rhythms && !this._rhythms.length && !this._noteShown) {
      const note = document.createElement("p");
      note.textContent = STR[l].noRhythm;
      note.style.color = "var(--secondary-text-color)";
      this.insertBefore(note, this._form);
      this._noteShown = true;
    }
    this._form.hass = this._hass;
    this._form.data = { ...DEFAULTS, ...this._config };
    this._form.schema = this._schema();
  }
}

// ---------------------------------------------------------------------------------------------

const define = () => {
  if (!customElements.get(OVERLAY_TYPE)) customElements.define(OVERLAY_TYPE, MaestroOverlay);
  if (!customElements.get(EDITOR_TYPE)) customElements.define(EDITOR_TYPE, MaestroCardEditor);
  if (!customElements.get(CARD_TYPE)) customElements.define(CARD_TYPE, MaestroCard);
};
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === CARD_TYPE)) {
  window.customCards.push({
    type: CARD_TYPE,
    name: "Cloudless Maestro",
    description: "Uhr, aktuelle Phase und der Tag als Strang mit Wetter und Terminen. / Clock, current phase and the day as a strand with weather and events.",
    preview: true,
    documentationURL: "https://github.com/MadisonMedia/cloudless-maestro",
  });
}
// Home Assistant replaces the element registry while it starts: define the card only after that.
if (!document.querySelector("home-assistant")) define();
else {
  const whenReady = () => (window.customElements.get("home-assistant") ? define() : setTimeout(whenReady, 50));
  whenReady();
}
