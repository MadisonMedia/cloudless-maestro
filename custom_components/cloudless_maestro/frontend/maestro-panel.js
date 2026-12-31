// Maestro setup page: rhythms, phases, routines, week plan and calendar.

// The shared file carries the same version as this one, so a browser never mixes old and new.
const {
  COLOR_KEYS,
  COLOR_LABELS,
  escapeHtml,
  fmtDuration,
  isoDate,
  lang,
  minutesToHM,
  parseHM,
  phaseColors,
  slugify,
} = await import(`./maestro-shared.js${new URL(import.meta.url).search}`);

const STYLE = "himmel";
const WS = "cloudless_maestro";

const T = {
  de: {
    title: "Maestro",
    loading: "Maestro wird geladen …",
    notAdmin: "Die Einrichtung von Maestro ist nur für Administratoren.",
    loadError: "Die Einstellungen konnten nicht geladen werden.",
    retry: "Erneut versuchen",
    tabs: { phases: "Phasen", routines: "Tagesabläufe", week: "Wochenplan", calendar: "Kalender" },
    newRhythm: "Rhythmus anlegen",
    editRhythm: "Rhythmus bearbeiten",
    who: "Person in Cloudless Who", whoNone: "Keine", whoTaken: "{name} (hat „{rhythm}“)", whoGone: "Nicht mehr vorhanden",
    whoRooms: "Diese Räume folgen gerade diesem Rhythmus: {rooms}.", whoNoRooms: "Räume, die dieser Person in Cloudless Who zugeordnet sind, folgen diesem Rhythmus.",
    logOpen: "Protokoll dieses Rhythmus",
    whoOpen: "Person in Who öffnen", whoOpenAll: "Who öffnen",
    whoMissing: "Damit Räume dem Rhythmus einer Person folgen, ist Cloudless Who nötig.",
    noRhythm: "Noch kein Rhythmus angelegt.",
    person: "Person",
    room: "Raum",
    kind: "Art",
    name: "Name",
    icon: "Symbol",
    phasesTitle: "Phasen",
    phasesIntro: "Die Bausteine dieses Rhythmus. Synchronisierte Phasen teilen alle Einstellungen mit anderen Rhythmen.",
    newPhase: "Neue Phase",
    importPhase: "Aus anderem Rhythmus",
    base: "Grundphase",
    quick: "Schnellwahl",
    open: "offen",
    confirm: "Bestätigen",
    snooze: "Schlummern",
    important: "Wichtig",
    syncedWith: "synchronisiert mit {names}",
    key: "Schlüssel",
    editPhase: "Phase bearbeiten",
    color: "Farbe",
    ownColor: "Eigene Farbe",
    baseToggle: "Grundphase dieses Rhythmus",
    baseHelp: "Gilt immer, wenn sonst nichts läuft. Steht in keinem Tagesablauf.",
    baseBlocked: "Steht in Tagesabläufen und kann deshalb nicht Grundphase werden.",
    quickToggle: "Schnellwahl in der Karte",
    quickHelp: "Ein Tipp in der Karte startet die Phase sofort mit dieser Dauer.",
    duration: "Standarddauer",
    minutes: "Minuten",
    openEnd: "offen, bis „Zurück zum Plan“",
    confirmToggle: "Ende bestätigen",
    confirmHelp: "Die Phase hält am Ende an, bis jemand bestätigt.",
    confirmLabel: "Beschriftung des Knopfs",
    maxWait: "Höchstens warten",
    snoozeToggle: "Schlummern erlauben",
    importantToggle: "Wichtig",
    importantHelp: "Beendet laufende Sonderphasen, wenn sie laut Plan beginnt. Gut für den Wecker.",
    unlink: "Entkoppeln",
    unlinkHelp: "Diese Phase ist mit {names} verknüpft. Änderungen gelten dort auch.",
    remove: "Entfernen",
    removeBlocked: "Steht noch in Tagesabläufen ({names}) und kann nicht entfernt werden.",
    removeBase: "Die Grundphase kann nicht entfernt werden.",
    cancel: "Abbrechen",
    apply: "Übernehmen",
    close: "Schließen",
    importTitle: "Phase aus anderem Rhythmus",
    importIntro: "Importieren legt eine unabhängige Kopie an. Synchronisieren verknüpft die Phase: eine Definition für alle.",
    importCopy: "Importieren",
    importSync: "Synchronisieren",
    nothingToImport: "Alle Phasen der anderen Rhythmen sind hier schon vorhanden.",
    from: "aus {name}",
    routinesTitle: "Tagesabläufe",
    routinesIntro: "Vorlagen für einen Tag. Der Wochenplan legt fest, wann welcher gilt.",
    newRoutine: "Neuer Tagesablauf",
    newRoutineName: "Neuer Tagesablauf",
    copyOf: "{name} (Kopie)",
    copy: "Kopieren",
    delete: "Löschen",
    routineUsed: "Wird im Wochenplan oder Kalender benutzt und kann nicht gelöscht werden.",
    usedOn: "gilt {days}",
    unused: "im Wochenplan nicht benutzt",
    entries: "Einträge",
    addEntry: "Eintrag hinzufügen",
    noEntries: "Noch keine Einträge. Lücken füllt die Grundphase.",
    phase: "Phase",
    start: "Beginn",
    end: "Ende",
    typeTime: "Uhrzeit",
    typeSunrise: "Sonnenaufgang",
    typeSunset: "Sonnenuntergang",
    typeNext: "bis zur nächsten Phase",
    offset: "Versatz",
    earliest: "frühestens",
    latest: "spätestens",
    sunApprox: "Sonnenzeiten ungefähr",
    noPhases: "Lege zuerst Phasen an.",
    weekTitle: "Wochenplan",
    weekIntro: "Welcher Tagesablauf an welchem Wochentag gilt. Einzelne Tage änderst du im Kalender.",
    calendarTitle: "Kalender",
    calendarIntro: "Jeder Tag folgt dem Wochenplan. Tippe einen Tag an, um ihn zu ändern.",
    today: "Heute",
    changed: "geändert",
    dayTitle: "Tag ändern",
    dayRoutine: "Tagesablauf",
    byWeek: "{name} (laut Wochenplan)",
    dayEntries: "Einträge an diesem Tag",
    skip: "weglassen",
    resetDay: "Tag zurücksetzen",
    dayHint: "Gilt nur für dieses Datum.",
    unsaved: "Ungespeicherte Änderungen",
    discard: "Verwerfen",
    save: "Speichern",
    saving: "Speichert …",
    saved: "Gespeichert",
    saveError: "Speichern fehlgeschlagen: {msg}",
    conflict: "Die Einstellungen wurden inzwischen woanders geändert. „Verwerfen“ lädt den neuen Stand, deine Änderungen hier gehen dabei verloren.",
    deleteRhythm: "Rhythmus löschen",
    deleteRhythmConfirm: "„{name}“ wirklich löschen? Seine Tagesabläufe und Tagesänderungen gehen verloren.",
    lastRhythm: "Der letzte Rhythmus kann nicht gelöscht werden.",
    sourceTitle: "Übernehmen von",
    sourceNone: "Nichts übernehmen",
    sourceMode: "Phasen",
    copyRoutines: "Tagesabläufe und Wochenplan kopieren",
    create: "Anlegen",
    nightName: "Nacht",
    standardRoutine: "Standard",
    calendarDirty: "Ungespeicherte Änderungen sind im Kalender schon berücksichtigt, Sonnenzeiten ungefähr.",
  },
  en: {
    title: "Maestro",
    loading: "Loading Maestro …",
    notAdmin: "Setting up Maestro is for administrators only.",
    loadError: "The settings could not be loaded.",
    retry: "Try again",
    tabs: { phases: "Phases", routines: "Routines", week: "Week plan", calendar: "Calendar" },
    newRhythm: "Add rhythm",
    editRhythm: "Edit rhythm",
    who: "Person in Cloudless Who", whoNone: "None", whoTaken: "{name} (has “{rhythm}”)", whoGone: "No longer there",
    whoRooms: "These rooms follow this rhythm now: {rooms}.", whoNoRooms: "Rooms assigned to this person in Cloudless Who follow this rhythm.",
    logOpen: "Log of this rhythm",
    whoOpen: "Open person in Who", whoOpenAll: "Open Who",
    whoMissing: "For rooms to follow a person's rhythm, Cloudless Who is needed.",
    noRhythm: "No rhythm yet.",
    person: "Person",
    room: "Room",
    kind: "Kind",
    name: "Name",
    icon: "Icon",
    phasesTitle: "Phases",
    phasesIntro: "The building blocks of this rhythm. Synced phases share all settings with other rhythms.",
    newPhase: "New phase",
    importPhase: "From another rhythm",
    base: "Base phase",
    quick: "Quick start",
    open: "open",
    confirm: "Confirm",
    snooze: "Snooze",
    important: "Important",
    syncedWith: "synced with {names}",
    key: "Key",
    editPhase: "Edit phase",
    color: "Colour",
    ownColor: "Own colour",
    baseToggle: "Base phase of this rhythm",
    baseHelp: "Applies whenever nothing else runs. Not part of any routine.",
    baseBlocked: "Used in routines, so it cannot become the base phase.",
    quickToggle: "Quick start in the card",
    quickHelp: "One tap in the card starts the phase at once with this duration.",
    duration: "Default duration",
    minutes: "minutes",
    openEnd: "open, until “Back to plan”",
    confirmToggle: "Confirm the end",
    confirmHelp: "The phase holds at its end until someone confirms.",
    confirmLabel: "Button label",
    maxWait: "Wait at most",
    snoozeToggle: "Allow snooze",
    importantToggle: "Important",
    importantHelp: "Ends running special phases when it starts by plan. Good for the alarm.",
    unlink: "Unlink",
    unlinkHelp: "This phase is linked with {names}. Changes apply there too.",
    remove: "Remove",
    removeBlocked: "Still used in routines ({names}) and cannot be removed.",
    removeBase: "The base phase cannot be removed.",
    cancel: "Cancel",
    apply: "Apply",
    close: "Close",
    importTitle: "Phase from another rhythm",
    importIntro: "Import makes an independent copy. Sync links the phase: one definition for all.",
    importCopy: "Import",
    importSync: "Sync",
    nothingToImport: "All phases of the other rhythms are here already.",
    from: "from {name}",
    routinesTitle: "Routines",
    routinesIntro: "Templates for a day. The week plan decides which one applies when.",
    newRoutine: "New routine",
    newRoutineName: "New routine",
    copyOf: "{name} (copy)",
    copy: "Copy",
    delete: "Delete",
    routineUsed: "Used in the week plan or calendar and cannot be deleted.",
    usedOn: "on {days}",
    unused: "not used in the week plan",
    entries: "Entries",
    addEntry: "Add entry",
    noEntries: "No entries yet. The base phase fills the gaps.",
    phase: "Phase",
    start: "Start",
    end: "End",
    typeTime: "Time",
    typeSunrise: "Sunrise",
    typeSunset: "Sunset",
    typeNext: "until the next phase",
    offset: "Offset",
    earliest: "earliest",
    latest: "latest",
    sunApprox: "Sun times approximate",
    noPhases: "Add phases first.",
    weekTitle: "Week plan",
    weekIntro: "Which routine applies on which weekday. Change single days in the calendar.",
    calendarTitle: "Calendar",
    calendarIntro: "Every day follows the week plan. Tap a day to change it.",
    today: "Today",
    changed: "changed",
    dayTitle: "Change day",
    dayRoutine: "Routine",
    byWeek: "{name} (week plan)",
    dayEntries: "Entries on this day",
    skip: "skip",
    resetDay: "Reset day",
    dayHint: "Applies to this date only.",
    unsaved: "Unsaved changes",
    discard: "Discard",
    save: "Save",
    saving: "Saving …",
    saved: "Saved",
    saveError: "Saving failed: {msg}",
    conflict: "The settings were changed elsewhere in the meantime. “Discard” loads the new state; your changes here are lost.",
    deleteRhythm: "Delete rhythm",
    deleteRhythmConfirm: "Really delete “{name}”? Its routines and day changes will be lost.",
    lastRhythm: "The last rhythm cannot be deleted.",
    sourceTitle: "Take over from",
    sourceNone: "Nothing",
    sourceMode: "Phases",
    copyRoutines: "Copy routines and week plan",
    create: "Create",
    nightName: "Night",
    standardRoutine: "Standard",
    calendarDirty: "Unsaved changes are already shown in the calendar, sun times approximate.",
  },
};

const ICONS = {
  plus: "M12 5v14 M5 12h14",
  edit: "M12 20h9 M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
  trash: "M3 6h18 M8 6V4h8v2 M19 6l-1 14H6L5 6 M10 11v6 M14 11v6",
  chevL: "M15 18l-6-6 6-6",
  chevR: "M9 18l6-6-6-6",
  close: "M18 6L6 18 M6 6l12 12",
  copy: "M9 9h11v11H9z M5 15H4V4h11v1",
  link: "M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7 M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7",
  unlink: "M18.8 13.4l1.7-1.7a5 5 0 0 0-7.1-7.1l-1.7 1.7 M5.2 10.6l-1.7 1.7a5 5 0 0 0 7.1 7.1l1.7-1.7 M8 2v3 M2 8h3 M16 22v-3 M22 16h-3",
  menu: "M3 6h18 M3 12h18 M3 18h18",
  check: "M20 6L9 17l-5-5",
  alert: "M12 9v4 M12 17h.01 M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z",
  download: "M12 3v12 M7 10l5 5 5-5 M5 21h14",
  sunrise: "M12 2v8 M8 6l4-4 4 4 M4.9 10.9l1.4 1.4 M2 18h2 M20 18h2 M19.1 10.9l-1.4 1.4 M22 22H2 M16 18a4 4 0 0 0-8 0",
  sunset: "M12 10V2 M16 6l-4 4-4-4 M4.9 10.9l1.4 1.4 M2 18h2 M20 18h2 M19.1 10.9l-1.4 1.4 M22 22H2 M16 18a4 4 0 0 0-8 0",
  star: "M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z",
  zap: "M13 2L3 14h9l-1 8 10-12h-9z",
  layers: "M12 2l10 5-10 5L2 7z M2 17l10 5 10-5 M2 12l10 5 10-5",
  snooze: "M12 5a8 8 0 1 0 0 16a8 8 0 1 0 0-16z M10 10h4l-4 5h4",
  gear: "M4 21v-7 M4 10V3 M12 21v-9 M12 8V3 M20 21v-5 M20 12V3 M1 14h6 M9 8h6 M17 16h6",
};

function svg(name, size = 18, width = 1.9) {
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[name]}"></path></svg>`;
}

function validHM(value) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(value ?? "").trim());
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  return h > 23 || mi > 59 ? null : h * 60 + mi;
}

function clone(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

function fmt(text, vars = {}) {
  return String(text).replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ""));
}

function uniqueId(base, taken) {
  const id = slugify(base).slice(0, 40) || "x";
  if (!taken.has(id)) return id;
  let n = 2;
  while (taken.has(`${id.slice(0, 36)}_${n}`)) n += 1;
  return `${id.slice(0, 36)}_${n}`;
}

function newEntryId(entries) {
  const taken = new Set(entries.map((e) => e.id));
  let n = entries.length + 1;
  while (taken.has(`e${n}`)) n += 1;
  return `e${n}`;
}

const CSS = `
:host {
  display: block; height: 100%; box-sizing: border-box;
  background: var(--primary-background-color, #f4f5f7);
  color: var(--primary-text-color, #15171c);
  font-family: var(--ha-font-family-body, var(--paper-font-body1_-_font-family, Roboto, "Segoe UI", system-ui, sans-serif));
  -webkit-font-smoothing: antialiased;
  --mz-card: var(--ha-card-background, var(--card-background-color, #fff));
  --mz-line: var(--divider-color, rgba(0,0,0,.12));
  --mz-mut: var(--secondary-text-color, #5b6270);
  --mz-accent: var(--primary-color, #03a9f4);
  --mz-chip: color-mix(in srgb, var(--primary-text-color, #15171c) 6%, transparent);
  --mz-track: color-mix(in srgb, var(--primary-text-color, #15171c) 8%, transparent);
  --mz-sel: var(--primary-text-color, #15171c);
  --mz-selink: var(--mz-card);
  --mz-shadow: 0 1px 2px rgba(16,24,40,.05), 0 10px 28px rgba(16,24,40,.06);
  --mz-error: var(--error-color, #db4437);
  --mz-dialog: var(--ha-dialog-surface-background, var(--mdc-theme-surface, var(--mz-card)));
}
:host([dark]) { color-scheme: dark; --mz-shadow: 0 1px 0 rgba(255,255,255,.04) inset, 0 12px 32px rgba(0,0,0,.35); }
* { box-sizing: border-box; }
button, input, select { font: inherit; color: inherit; }
button { cursor: pointer; }
.root { display: flex; flex-direction: column; height: 100%; }
.toolbar { display: flex; align-items: center; gap: 4px; height: var(--header-height, 56px); padding: 0 12px; flex: none;
  background: var(--app-header-background-color, var(--primary-background-color));
  color: var(--app-header-text-color, var(--primary-text-color));
  border-bottom: var(--app-header-border-bottom, 1px solid var(--mz-line)); }
.toolbar .title { font-size: 20px; font-weight: 400; margin-left: 8px; flex: 1; }
.menu-fallback { width: 44px; height: 44px; border-radius: 50%; border: 0; background: transparent; display: flex; align-items: center; justify-content: center; }
.scroller { flex: 1; overflow-y: auto; position: relative; }
.wrap { max-width: 1180px; margin: 0 auto; padding: 28px 28px 140px; display: flex; flex-direction: column; gap: 24px; }
:host([narrow]) .wrap { padding: 18px 14px 160px; gap: 18px; }
.rhythms { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
.rchip { height: 48px; border-radius: 24px; border: 1px solid var(--mz-line); background: var(--mz-card); display: flex; align-items: center; gap: 10px; padding: 0 18px 0 6px; font-size: 15px; font-weight: 500; transition: background .15s, color .15s; }
.rchip .rico { width: 36px; height: 36px; border-radius: 50%; background: var(--mz-chip); display: flex; align-items: center; justify-content: center; --mdc-icon-size: 20px; }
.rchip.sel { background: var(--mz-sel); color: var(--mz-selink); border-color: transparent; }
.rchip.sel .rico { background: color-mix(in srgb, var(--mz-selink) 16%, transparent); }
.rchip .kind { font-size: 12px; font-weight: 400; opacity: .7; }
.rchip.add { border-style: dashed; background: transparent; color: var(--mz-mut); padding: 0 18px 0 14px; gap: 8px; }
.iconbtn { width: 44px; height: 44px; border-radius: 14px; border: 1px solid var(--mz-line); background: transparent; display: flex; align-items: center; justify-content: center; color: var(--mz-mut); }
.iconbtn:hover { color: var(--primary-text-color); }
.tabs { display: inline-flex; gap: 4px; padding: 4px; border-radius: 16px; background: var(--mz-chip); align-self: flex-start; max-width: 100%; overflow-x: auto; }
.tab { height: 40px; border: 0; border-radius: 12px; background: transparent; padding: 0 18px; font-size: 14px; font-weight: 500; color: var(--mz-mut); white-space: nowrap; }
.tab.sel { background: var(--mz-card); color: var(--primary-text-color); box-shadow: 0 1px 2px rgba(0,0,0,.08), 0 4px 12px rgba(0,0,0,.06); }
:host([narrow]) .tabs { align-self: stretch; }
:host([narrow]) .tab { flex: 1; padding: 0 10px; }
.head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.head h2 { margin: 0; font-size: 22px; font-weight: 500; letter-spacing: -0.01em; }
.head p { margin: 4px 0 0; font-size: 14px; color: var(--mz-mut); max-width: 640px; line-height: 1.5; }
.actions { display: flex; gap: 8px; flex-wrap: wrap; }
.btn { height: 40px; border-radius: 12px; border: 1px solid var(--mz-line); background: var(--mz-card); padding: 0 16px; display: inline-flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 500; white-space: nowrap; }
.btn.primary { background: var(--mz-sel); color: var(--mz-selink); border-color: transparent; }
.btn.accent { background: var(--mz-accent); color: var(--text-primary-color, #fff); border-color: transparent; }
.btn.ghost { background: transparent; border-color: transparent; }
.btn.danger { color: var(--mz-error); }
.btn:disabled { opacity: .45; cursor: default; }
.card { background: var(--mz-card); border-radius: 20px; box-shadow: var(--mz-shadow); border: 1px solid color-mix(in srgb, var(--mz-line) 60%, transparent); }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(270px, 1fr)); gap: 14px; }
.ptile { text-align: left; padding: 16px; display: flex; gap: 14px; align-items: flex-start; border-radius: 20px; background: var(--mz-card); border: 1px solid color-mix(in srgb, var(--mz-line) 60%, transparent); box-shadow: var(--mz-shadow); transition: transform .12s, border-color .12s; width: 100%; }
.ptile:hover { border-color: color-mix(in srgb, var(--primary-text-color) 22%, transparent); transform: translateY(-1px); }
.swatch { flex: none; display: flex; align-items: center; justify-content: center; box-shadow: inset 0 1px 0 rgba(255,255,255,.35); }
.ptile .swatch { width: 52px; height: 52px; border-radius: 17px; --mdc-icon-size: 26px; }
.pinfo { min-width: 0; display: flex; flex-direction: column; gap: 3px; flex: 1; }
.pname { font-size: 17px; font-weight: 500; line-height: 1.2; }
.pkey { font-size: 12px; color: var(--mz-mut); font-family: var(--code-font-family, ui-monospace, monospace); }
.badges { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
.badge { display: inline-flex; align-items: center; gap: 5px; min-height: 24px; padding: 3px 9px; border-radius: 12px; background: var(--mz-chip); font-size: 12px; line-height: 1.35; color: var(--primary-text-color); max-width: 100%; }
.badge.sync { background: color-mix(in srgb, var(--mz-accent) 14%, transparent); }
.badge svg { flex: none; opacity: .8; }
.strand { position: relative; border-radius: 14px; overflow: hidden; background: var(--mz-track); }
.seg { position: absolute; top: 0; bottom: 0; border-radius: 5px; display: flex; align-items: center; gap: 6px; padding: 0 10px; overflow: hidden; white-space: nowrap; box-shadow: inset 0 1px 0 rgba(255,255,255,.3); font-size: 13px; font-weight: 500; --mdc-icon-size: 16px; }
.seg.icononly { justify-content: center; padding: 0; }
.seg.wrapped { opacity: .45; }
.ticks { position: relative; height: 16px; margin-top: 8px; font-size: 11px; color: var(--mz-mut); font-variant-numeric: tabular-nums; }
.ticks span { position: absolute; top: 0; transform: translateX(-50%); white-space: nowrap; display: inline-flex; align-items: center; gap: 3px; }
.ticks span.first { transform: none; }
.ticks span.last { transform: translateX(-100%); }
.layout2 { display: grid; grid-template-columns: 300px minmax(0, 1fr); gap: 20px; align-items: start; }
:host([narrow]) .layout2 { grid-template-columns: minmax(0, 1fr); }
.rlist { display: flex; flex-direction: column; gap: 10px; }
.ritem { text-align: left; border-radius: 18px; padding: 14px; background: var(--mz-card); border: 1px solid color-mix(in srgb, var(--mz-line) 60%, transparent); display: flex; flex-direction: column; gap: 10px; width: 100%; }
.ritem.sel { border-color: var(--mz-sel); box-shadow: 0 0 0 1px var(--mz-sel); }
.ritem .rname { font-size: 15px; font-weight: 500; }
.ritem .rmeta { font-size: 12px; color: var(--mz-mut); }
.editor { padding: 22px; display: flex; flex-direction: column; gap: 20px; }
:host([narrow]) .editor { padding: 16px; }
.edhead { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
.edhead .namefield { flex: 1 1 220px; }
.input, select.input { height: 42px; border-radius: 12px; border: 1px solid var(--mz-line); background: transparent; padding: 0 12px; font-size: 14px; width: 100%; min-width: 0; outline: none; }
.input:focus { border-color: var(--mz-accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--mz-accent) 22%, transparent); }
.input.big { height: 48px; font-size: 18px; font-weight: 500; }
.input.small { height: 36px; font-size: 13px; padding: 0 8px; border-radius: 10px; }
select.input { appearance: none; padding-right: 34px; background-image: linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(135deg, currentColor 50%, transparent 50%); background-position: calc(100% - 18px) 55%, calc(100% - 13px) 55%; background-size: 5px 5px; background-repeat: no-repeat; }
select.input option { background: var(--mz-card); color: var(--primary-text-color); }
.label { font-size: 12px; color: var(--mz-mut); margin-bottom: 6px; display: block; }
.entries { display: flex; flex-direction: column; gap: 10px; }
.entry { display: grid; grid-template-columns: 52px minmax(140px, 1.1fr) minmax(0, 1.4fr) minmax(0, 1.4fr) 40px; gap: 12px; align-items: start; padding: 12px; border-radius: 16px; border: 1px solid var(--mz-line); }
.entry .swatch { width: 44px; height: 44px; border-radius: 14px; --mdc-icon-size: 22px; margin-top: 18px; }
.entry .del { margin-top: 20px; width: 38px; height: 38px; border-radius: 12px; border: 0; background: transparent; color: var(--mz-mut); display: flex; align-items: center; justify-content: center; }
.entry .del:hover { color: var(--mz-error); background: color-mix(in srgb, var(--mz-error) 10%, transparent); }
.when { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.when .row { display: flex; gap: 6px; min-width: 0; }
.when .row > * { flex: 1; }
.when .sunrow { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
.when .sunrow label { font-size: 11px; color: var(--mz-mut); display: flex; flex-direction: column; gap: 3px; }
:host([narrow]) .entry { grid-template-columns: 44px minmax(0, 1fr) 38px; }
:host([narrow]) .entry .swatch { grid-column: 1; grid-row: 1; }
:host([narrow]) .entry .del { grid-column: 3; grid-row: 1; }
:host([narrow]) .entry .phasecol { grid-column: 2 / 3; grid-row: 1; }
:host([narrow]) .entry .when { grid-column: 1 / -1; }
.empty { padding: 26px; text-align: center; color: var(--mz-mut); font-size: 14px; border: 1px dashed var(--mz-line); border-radius: 16px; }
.hint { display: flex; gap: 10px; align-items: flex-start; font-size: 13px; color: var(--mz-mut); line-height: 1.5; }
.hint.warn { color: var(--primary-text-color); background: color-mix(in srgb, var(--warning-color, #ffa600) 14%, transparent); padding: 10px 12px; border-radius: 12px; }
.weekrows { display: flex; flex-direction: column; }
.wrow { display: grid; grid-template-columns: 130px 240px minmax(0, 1fr); gap: 18px; align-items: center; padding: 14px 20px; border-top: 1px solid var(--mz-line); }
.wrow:first-child { border-top: 0; }
.wrow .wd { font-size: 15px; font-weight: 500; }
.wrow .wd small { display: block; font-size: 12px; color: var(--mz-mut); font-weight: 400; }
:host([narrow]) .wrow { grid-template-columns: 1fr 1.3fr; padding: 14px 14px; gap: 10px; }
:host([narrow]) .wrow .mini { grid-column: 1 / -1; }
.cal { padding: 18px; display: flex; flex-direction: column; gap: 12px; }
:host([narrow]) .cal { padding: 10px; }
.calhead { display: flex; align-items: center; gap: 8px; }
.calhead .month { flex: 1; font-size: 20px; font-weight: 500; }
.calgrid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; }
.wdname { font-size: 12px; color: var(--mz-mut); text-align: center; padding: 4px 0; }
.day { text-align: left; min-height: 96px; border-radius: 14px; border: 1px solid transparent; background: var(--mz-chip); padding: 8px; display: flex; flex-direction: column; gap: 4px; min-width: 0; position: relative; }
.day:hover { border-color: color-mix(in srgb, var(--primary-text-color) 25%, transparent); }
.day.other { opacity: .42; }
.day .num { font-size: 14px; font-weight: 500; width: 26px; height: 26px; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: -2px 0 0 -2px; }
.day.today .num { background: var(--mz-accent); color: var(--text-primary-color, #fff); }
.day .rn { font-size: 12px; color: var(--mz-mut); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.day .mini { margin-top: auto; }
.day .dot { position: absolute; top: 10px; right: 10px; width: 8px; height: 8px; border-radius: 50%; background: var(--mz-accent); }
.day.changed { background: color-mix(in srgb, var(--mz-accent) 10%, var(--mz-chip)); }
:host([narrow]) .day { min-height: 64px; padding: 5px; border-radius: 10px; }
:host([narrow]) .day .rn { display: none; }
:host([narrow]) .day .dot { top: 6px; right: 6px; }
.legend { display: flex; gap: 14px; flex-wrap: wrap; font-size: 12px; color: var(--mz-mut); align-items: center; }
.legend i { display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: var(--mz-accent); margin-right: 5px; }
.overlay { position: fixed; inset: 0; background: rgba(8,10,14,.5); display: flex; align-items: center; justify-content: center; padding: 16px; z-index: 10; animation: fade .15s ease-out; }
@keyframes fade { from { opacity: 0; } to { opacity: 1; } }
.dialog { width: min(580px, 100%); max-height: min(88vh, 900px); background: var(--mz-dialog); color: var(--primary-text-color); border-radius: 26px; display: flex; flex-direction: column; box-shadow: 0 24px 70px rgba(0,0,0,.35); overflow: hidden; }
.dialog.wide { width: min(720px, 100%); }
:host([narrow]) .overlay { align-items: flex-end; padding: 0; }
:host([narrow]) .dialog { width: 100%; max-height: 92vh; border-radius: 26px 26px 0 0; }
.dhead { padding: 22px 24px 10px; display: flex; align-items: center; gap: 14px; }
.dhead .swatch { width: 48px; height: 48px; border-radius: 16px; --mdc-icon-size: 24px; }
.dhead h3 { margin: 0; font-size: 22px; font-weight: 400; flex: 1; }
.dhead .sub { font-size: 13px; color: var(--mz-mut); }
.dbody { padding: 8px 24px 12px; overflow-y: auto; display: flex; flex-direction: column; gap: 18px; }
.dfoot { padding: 14px 24px 20px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; border-top: 1px solid color-mix(in srgb, var(--mz-line) 60%, transparent); }
.dfoot .spacer { flex: 1; }
:host([narrow]) .dfoot { justify-content: flex-end; padding: 12px 16px 18px; gap: 4px; }
:host([narrow]) .dfoot .spacer { display: none; }
:host([narrow]) .dfoot .lead { margin-right: auto; }
:host([narrow]) .dfoot .btn { padding: 0 12px; }
.field { display: flex; flex-direction: column; }
.two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.colors { display: flex; flex-wrap: wrap; gap: 6px; }
.cbtn { width: 34px; height: 34px; flex: none; border-radius: 11px; border: 0; padding: 0; box-shadow: inset 0 1px 0 rgba(255,255,255,.35); position: relative; display: flex; align-items: center; justify-content: center; }
.cbtn.sel { outline: 3px solid var(--primary-text-color); outline-offset: 2px; }
.cbtn.own { background: conic-gradient(from 0deg, #ff5f6d, #ffc371, #3fc1f2, #9b59d0, #ff5f6d); overflow: hidden; }
.cbtn.own input { position: absolute; inset: 0; opacity: 0; cursor: pointer; width: 100%; height: 100%; }
.toggle { padding: 14px 0; border-top: 1px solid color-mix(in srgb, var(--mz-line) 70%, transparent); }
.trow { display: flex; gap: 14px; align-items: flex-start; }
.toggle .ttext { flex: 1; display: flex; flex-direction: column; gap: 3px; }
.toggle .ttitle { font-size: 15px; }
.toggle .thelp { font-size: 12.5px; color: var(--mz-mut); line-height: 1.45; }
.toggle .sub { margin-top: 12px; display: flex; flex-direction: column; gap: 10px; }
.toggle .sub .toggle { padding-bottom: 0; }
.switch { position: relative; width: 46px; height: 28px; flex: none; margin-top: 2px; }
.switch input { opacity: 0; width: 100%; height: 100%; margin: 0; position: absolute; inset: 0; cursor: pointer; z-index: 1; }
.switch span { position: absolute; inset: 0; border-radius: 14px; background: var(--mz-chip); border: 1px solid var(--mz-line); transition: background .15s; }
.switch span::after { content: ""; position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: var(--mz-mut); transition: transform .15s, background .15s; }
.switch input:checked + span { background: var(--mz-accent); border-color: transparent; }
.switch input:checked + span::after { transform: translateX(18px); background: #fff; }
.switch input:disabled + span { opacity: .4; }
.seg2 { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; border: 1px solid var(--mz-line); border-radius: 12px; overflow: hidden; }
.seg2 button { height: 40px; border: 0; background: transparent; font-size: 14px; font-weight: 500; }
.seg2 button.sel { background: var(--mz-sel); color: var(--mz-selink); }
.irow { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-top: 1px solid color-mix(in srgb, var(--mz-line) 70%, transparent); }
.irow .swatch { width: 40px; height: 40px; border-radius: 13px; --mdc-icon-size: 20px; }
.irow .itext { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.irow .itext small { color: var(--mz-mut); font-size: 12px; }
.dayentry { display: grid; grid-template-columns: 40px minmax(0, 1fr) 96px 96px auto; gap: 10px; align-items: center; padding: 10px 0; border-top: 1px solid color-mix(in srgb, var(--mz-line) 70%, transparent); }
.dayentry .swatch { width: 36px; height: 36px; border-radius: 12px; --mdc-icon-size: 18px; }
.dayentry.removed { opacity: .45; }
.dayentry .nm { font-size: 14px; font-weight: 500; display: flex; flex-direction: column; }
.dayentry .nm small { font-size: 11px; color: var(--mz-accent); font-weight: 500; }
.dayentry label.skip { font-size: 12px; color: var(--mz-mut); display: flex; align-items: center; gap: 6px; white-space: nowrap; }
:host([narrow]) .dayentry { grid-template-columns: 36px minmax(0, 1fr) 84px 84px; }
:host([narrow]) .dayentry label.skip { grid-column: 2 / -1; }
.savebar { position: fixed; right: 24px; bottom: 24px; z-index: 5; display: flex; align-items: center; gap: 10px; padding: 10px 10px 10px 18px; border-radius: 18px; background: var(--mz-dialog); box-shadow: 0 14px 40px rgba(0,0,0,.28); border: 1px solid var(--mz-line); animation: rise .2s ease-out; }
@keyframes rise { from { transform: translateY(12px); opacity: 0; } to { transform: none; opacity: 1; } }
.savebar .stxt { font-size: 14px; color: var(--mz-mut); margin-right: 6px; }
:host([narrow]) .savebar { left: 12px; right: 12px; bottom: 12px; }
:host([narrow]) .savebar .stxt { flex: 1; }
.banner { display: flex; gap: 10px; align-items: center; padding: 12px 16px; border-radius: 14px; background: color-mix(in srgb, var(--mz-error) 14%, transparent); font-size: 14px; }
.banner button { margin-left: auto; }
.toast { position: fixed; left: 50%; bottom: 28px; transform: translateX(-50%); background: var(--mz-sel); color: var(--mz-selink); padding: 12px 18px; border-radius: 12px; font-size: 14px; z-index: 6; display: flex; gap: 8px; align-items: center; }
.center { padding: 60px 20px; text-align: center; color: var(--mz-mut); display: flex; flex-direction: column; gap: 14px; align-items: center; }
.ico-fb { font-size: 13px; font-weight: 600; }
`;

class MaestroPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._hass = null;
    this._narrow = false;
    this.config = null;
    this.draft = null;
    this.dirty = false;
    this.rid = null;
    this.tab = "phases";
    this.routineId = null;
    this.dlg = null;
    this.error = null;
    this.loadState = "idle";
    this.saving = false;
    this.toast = null;
    const now = new Date();
    this.month = { y: now.getFullYear(), m: now.getMonth() };
    this.plans = {};
    this._bound = false;
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    const dark = !!hass?.themes?.darkMode;
    this.toggleAttribute("dark", dark);
    if (first) {
      this._bind();
      this._load();
    }
    this._syncMenu();
  }

  get hass() {
    return this._hass;
  }

  set narrow(value) {
    this._narrow = !!value;
    this.toggleAttribute("narrow", this._narrow);
    this._syncMenu();
  }

  get narrow() {
    return this._narrow;
  }

  set route(value) {
    this._route = value;
  }

  set panel(value) {
    this._panel = value;
    // The header that all Cloudless pages share.
    const hub = value?.config?.cloudless?.hub;
    if (hub && !customElements.get("cloudless-bar")) import(hub).then(() => this._hass && this._render(), () => {});
  }

  get t() {
    return T[lang(this._hass)];
  }

  connectedCallback() {
    this.openAt(new URLSearchParams(window.location.search));
  }

  /** Show what the address asks for: `rhythm` and `tab`. */
  openAt(q) {
    const rid = q.get("rhythm");
    if (rid && rid !== this.rid && (!this.draft || this.draft.rhythms[rid])) {
      this.rid = rid;
      this.routineId = null;
      if (this.draft) this._fetchPlans();
    }
    if (q.get("tab") && T.de.tabs[q.get("tab")]) this.tab = q.get("tab");
    if (this.config) this._render();
  }

  _bind() {
    if (this._bound) return;
    this._bound = true;
    const root = this.shadowRoot;
    root.addEventListener("click", (ev) => {
      const el = ev.target.closest("[data-act]");
      if (!el || el.disabled) return;
      if (el.dataset.act === "overlay" && ev.target !== el) return;
      ev.preventDefault();
      this._act(el.dataset.act, el.dataset, el);
    });
    root.addEventListener("input", (ev) => this._field(ev.target, false));
    root.addEventListener("change", (ev) => this._field(ev.target, true));
    root.addEventListener("value-changed", (ev) => {
      const el = ev.target;
      if (el?.dataset?.f === "dlg.icon") {
        this.dlg.data.icon = ev.detail.value || "";
        this._render();
      }
    });
  }

  async _load() {
    if (!this._hass) return;
    if (this._hass.user && this._hass.user.is_admin === false) {
      this.loadState = "forbidden";
      this._render();
      return;
    }
    this.loadState = "loading";
    this._render();
    try {
      const config = await this._hass.callWS({ type: `${WS}/config` });
      this.config = config;
      this.draft = clone(config);
      this.draft.settings = this.draft.settings || {};
      this.dirty = false;
      this.loadState = "ready";
      const ids = Object.keys(this.draft.rhythms || {});
      if (!this.rid || !this.draft.rhythms[this.rid]) this.rid = ids[0] || null;
      this.plans = {};
      this._render();
      this._fetchPlans();
    } catch (err) {
      this.loadState = "error";
      this.error = err?.message || String(err);
      this._render();
    }
  }

  // ---- model helpers -------------------------------------------------------

  get rhythm() {
    return this.draft?.rhythms?.[this.rid] || null;
  }

  _phase(id) {
    return this.draft?.phases?.[id] || null;
  }

  _colors(phaseOrColor) {
    const color = typeof phaseOrColor === "string" ? phaseOrColor : phaseOrColor?.color;
    return phaseColors(color || "gray", STYLE);
  }

  _icon(name, fallbackText = "") {
    if (customElements.get("ha-icon") && name) return `<ha-icon icon="${escapeHtml(name)}"></ha-icon>`;
    const letter = (fallbackText || "?").trim().charAt(0).toUpperCase();
    return `<span class="ico-fb">${escapeHtml(letter)}</span>`;
  }

  _swatch(phase, cls = "") {
    const c = this._colors(phase);
    return `<span class="swatch ${cls}" style="background:${c.bg};color:${c.fg};box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 8px 20px -10px ${c.glow}">${this._icon(phase?.icon, phase?.name)}</span>`;
  }

  _rhythmsUsing(phaseId) {
    return Object.values(this.draft.rhythms).filter((r) => (r.phases || []).includes(phaseId));
  }

  _routinesUsing(rhythm, phaseId) {
    return Object.values(rhythm.routines || {}).filter((rt) => (rt.entries || []).some((e) => e.phase === phaseId));
  }

  _markDirty() {
    this.dirty = true;
  }

  _sun() {
    const s = this._hass?.states?.["sun.sun"];
    const toMin = (iso) => {
      const d = new Date(iso);
      return Number.isNaN(d.getTime()) ? null : d.getHours() * 60 + d.getMinutes();
    };
    const rise = s?.attributes?.next_rising ? toMin(s.attributes.next_rising) : null;
    const set = s?.attributes?.next_setting ? toMin(s.attributes.next_setting) : null;
    return { rise: rise ?? 450, set: set ?? 1020 };
  }

  _pointMin(point, sun) {
    if (!point) return null;
    if (point.type === "time") {
      const m = parseHM(point.time);
      return m === null ? null : m + (point.day || 0) * 1440;
    }
    if (point.type === "sunrise" || point.type === "sunset") {
      let m = (point.type === "sunrise" ? sun.rise : sun.set) + Number(point.offset || 0);
      const lo = parseHM(point.earliest || "");
      const hi = parseHM(point.latest || "");
      if (lo !== null && m < lo) m = lo;
      if (hi !== null && m > hi) m = hi;
      return m;
    }
    return null;
  }

  /** Resolve a routine (or a day's entries) into minute ranges of one day. */
  _resolve(entries, sun) {
    const items = (entries || [])
      .map((e) => ({ e, start: this._pointMin(e.start, sun) }))
      .filter((x) => x.start !== null)
      .sort((a, b) => a.start - b.start);
    const out = items.map((x, i) => {
      let end;
      if (!x.e.end || x.e.end.type === "next") {
        end = i + 1 < items.length ? items[i + 1].start : (items[0]?.start ?? 0) + 1440;
      } else {
        end = this._pointMin(x.e.end, sun);
        if (end === null) end = x.start + 60;
      }
      if (end <= x.start) end += 1440;
      return { entry: x.e.id, phase: x.e.phase, start: x.start, end, sunStart: x.e.start?.type !== "time", sunEnd: x.e.end?.type === "sunrise" || x.e.end?.type === "sunset" };
    });
    for (let i = 0; i < out.length; i += 1) {
      const nextStart = i + 1 < out.length ? out[i + 1].start : (out[0]?.start ?? 0) + 1440;
      if (out[i].end > nextStart) out[i].end = nextStart;
    }
    return out.filter((x) => x.end > x.start);
  }

  /** Segments for one day 00:00–24:00 with base fill and the wrap of the evening before. */
  _daySegments(resolved, baseId, opts = {}) {
    const segs = [];
    const wrapIn = opts.wrapFrom || resolved;
    for (const it of wrapIn) {
      if (it.end > 1440) segs.push({ phase: it.phase, start: 0, end: Math.min(it.end - 1440, 1440), wrapped: true });
    }
    for (const it of resolved) segs.push({ phase: it.phase, start: it.start, end: Math.min(it.end, 1440) });
    segs.sort((a, b) => a.start - b.start);
    const filled = [];
    let cursor = 0;
    for (const s of segs) {
      if (s.start > cursor) filled.push({ phase: baseId, start: cursor, end: s.start, base: true });
      const start = Math.max(s.start, cursor);
      if (s.end > start) filled.push({ ...s, start });
      cursor = Math.max(cursor, s.end);
    }
    if (cursor < 1440) filled.push({ phase: baseId, start: cursor, end: 1440, base: true });
    return filled;
  }

  _strand(segs, { height = 56, labels = true, px = 700, ticks = true, sun = null, radius = 14 } = {}) {
    const parts = segs
      .map((s) => {
        const p = this._phase(s.phase);
        const c = this._colors(p);
        const left = (s.start / 1440) * 100;
        const width = ((s.end - s.start) / 1440) * 100;
        const segPx = ((s.end - s.start) / 1440) * px;
        const name = p?.name || s.phase;
        const showName = labels && segPx >= 44 + name.length * 7.4;
        const showIcon = labels && segPx >= 24;
        const cls = `seg ${showName ? "" : "icononly"} ${s.wrapped ? "wrapped" : ""}`;
        const inner = showName
          ? `${this._icon(p?.icon, p?.name)}<span style="overflow:hidden;text-overflow:ellipsis">${escapeHtml(name)}</span>`
          : showIcon
            ? this._icon(p?.icon, p?.name)
            : "";
        return `<div class="${cls}" style="left:calc(${left}% + 1px);width:calc(${width}% - 2px);background:${c.bg};color:${c.fg};opacity:${s.base ? 0.85 : 1}${s.wrapped ? ";opacity:.45" : ""};border-radius:${Math.min(5, radius)}px">${inner}</div>`;
      })
      .join("");
    let tickHtml = "";
    if (ticks) {
      const hrs = [0, 3, 6, 9, 12, 15, 18, 21, 24];
      tickHtml = `<div class="ticks">${hrs
        .map((h, i) => `<span class="${i === 0 ? "first" : i === hrs.length - 1 ? "last" : ""}" style="left:${(h / 24) * 100}%">${String(h % 24 === 0 && h ? 24 : h).padStart(2, "0")}</span>`)
        .join("")}${
        sun
          ? `<span style="left:${(sun.rise / 1440) * 100}%;top:16px">${svg("sunrise", 11, 2)}${minutesToHM(sun.rise)}</span><span style="left:${(sun.set / 1440) * 100}%;top:16px">${svg("sunset", 11, 2)}${minutesToHM(sun.set)}</span>`
          : ""
      }</div>`;
    }
    return `<div class="strand" style="height:${height}px;border-radius:${radius}px">${parts}</div>${tickHtml}${sun && ticks ? '<div style="height:16px"></div>' : ""}`;
  }

  _routineSegments(rhythm, routine, sun) {
    const resolved = this._resolve(routine?.entries || [], sun);
    return this._daySegments(resolved, rhythm.base);
  }

  _weekdayNames(style = "long") {
    const fmtr = new Intl.DateTimeFormat(lang(this._hass) === "de" ? "de-DE" : "en-GB", { weekday: style });
    // 2024-01-01 is a Monday.
    return [...Array(7)].map((_, i) => fmtr.format(new Date(2024, 0, 1 + i)));
  }

  _routineDays(rhythm, routineId) {
    const short = this._weekdayNames("short");
    const days = (rhythm.week || []).map((r, i) => (r === routineId ? i : -1)).filter((i) => i >= 0);
    if (!days.length) return null;
    // Collapse runs: Mo–Fr
    const runs = [];
    let s = days[0];
    let prev = days[0];
    for (const d of days.slice(1).concat([99])) {
      if (d === prev + 1) {
        prev = d;
        continue;
      }
      runs.push(s === prev ? short[s] : prev === s + 1 ? `${short[s]}, ${short[prev]}` : `${short[s]}–${short[prev]}`);
      s = d;
      prev = d;
    }
    return runs.join(", ");
  }

  // ---- calendar -------------------------------------------------------------

  _monthGrid() {
    const first = new Date(this.month.y, this.month.m, 1);
    const offset = (first.getDay() + 6) % 7;
    const start = new Date(this.month.y, this.month.m, 1 - offset);
    return [...Array(42)].map((_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  }

  async _fetchPlans() {
    if (!this._hass || !this.rid) return;
    const grid = this._monthGrid();
    const key = `${this.rid}:${isoDate(grid[0])}`;
    if (this.plans[key]) return;
    try {
      const res = await this._hass.callWS({ type: `${WS}/day_plans`, rhythm_id: this.rid, start: isoDate(grid[0]), days: 42 });
      this.plans[key] = {};
      for (const day of res || []) this.plans[key][day.date] = day;
      if (this.tab === "calendar") this._render();
    } catch (_err) {
      this.plans[key] = {};
    }
  }

  _dayInfo(rhythm, date) {
    const iso = isoDate(date);
    const weekday = (date.getDay() + 6) % 7;
    const override = rhythm.days?.[iso];
    const weekRoutine = rhythm.week?.[weekday];
    const routineId = override?.routine || weekRoutine;
    const routine = rhythm.routines?.[routineId];
    const entries = this._applyChanges(routine?.entries || [], override?.entries);
    const changed = !!override && (!!override.routine || Object.keys(override.entries || {}).length > 0);
    return { iso, weekday, weekRoutine, routineId, routine, entries, changed, override };
  }

  _applyChanges(entries, changes) {
    return entries
      .filter((e) => !changes?.[e.id]?.removed)
      .map((e) => {
        const c = changes?.[e.id];
        if (!c) return e;
        const out = { ...e };
        if (c.start) out.start = { type: "time", time: c.start, day: c.start_day || 0 };
        if (c.end) out.end = { type: "time", time: c.end, day: c.end_day || 0 };
        return out;
      });
  }

  _calendarSegments(rhythm, date, sun) {
    const key = `${this.rid}:${isoDate(this._monthGrid()[0])}`;
    const server = this.plans[key]?.[isoDate(date)];
    if (server && !this.dirty) {
      const base = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
      const items = (server.items || []).map((it) => ({
        phase: it.phase,
        start: Math.max(0, (new Date(it.start).getTime() - base) / 60000),
        end: Math.min(1440, (new Date(it.end).getTime() - base) / 60000),
      })).filter((s) => s.end > s.start && s.start < 1440);
      if (items.length) {
        const filled = [];
        let cursor = 0;
        for (const s of items.sort((a, b) => a.start - b.start)) {
          if (s.start > cursor) filled.push({ phase: rhythm.base, start: cursor, end: s.start, base: true });
          filled.push({ ...s, start: Math.max(s.start, cursor) });
          cursor = Math.max(cursor, s.end);
        }
        if (cursor < 1440) filled.push({ phase: rhythm.base, start: cursor, end: 1440, base: true });
        return filled;
      }
    }
    const info = this._dayInfo(rhythm, date);
    const prev = this._dayInfo(rhythm, new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1));
    const resolved = this._resolve(info.entries, sun);
    return this._daySegments(resolved, rhythm.base, { wrapFrom: this._resolve(prev.entries, sun) });
  }

  // ---- actions -------------------------------------------------------------

  _act(act, data) {
    const t = this.t;
    const r = this.rhythm;
    switch (act) {
      case "menu":
        this.dispatchEvent(new Event("hass-toggle-menu", { bubbles: true, composed: true }));
        return;
      case "retry":
        this._load();
        return;
      case "rhythm":
        this.rid = data.id;
        this.routineId = null;
        this._setUrl();
        this._render();
        this._fetchPlans();
        return;
      case "tab":
        this.tab = data.tab;
        this._render();
        if (this.tab === "calendar") this._fetchPlans();
        return;
      case "new-rhythm": {
        const others = Object.values(this.draft.rhythms);
        this.dlg = { kind: "newRhythm", data: { name: "", icon: "mdi:account", kind: "person", person: "", source: others[0]?.id || "", mode: "sync", copyRoutines: false } };
        this._render();
        this._loadWho();
        return;
      }
      case "edit-rhythm":
        this.dlg = { kind: "rhythm", data: { name: r.name, icon: r.icon || "", kind: r.kind || "person", person: r.person || "" } };
        this._render();
        this._loadWho();
        return;
      case "open-who":
        window.cloudlessHub.open("cloudless-who", data.id ? `person=${encodeURIComponent(data.id)}` : "tab=persons", this);
        return;
      case "open-log":
        window.cloudlessHub.open("log", `item=${encodeURIComponent(`cloudless_maestro:${this.rid}`)}`, this);
        return;
      case "dlg-kind":
        this.dlg.data.kind = data.value;
        this._render();
        return;
      case "dlg-mode":
        this.dlg.data.mode = data.value;
        this._render();
        return;
      case "overlay":
      case "dlg-cancel":
        this.dlg = null;
        this._render();
        return;
      case "rhythm-apply": {
        const d = this.dlg.data;
        if (!d.name.trim()) return;
        r.name = d.name.trim();
        r.icon = d.icon || "mdi:account";
        r.kind = d.kind;
        r.person = (d.kind === "person" && d.person) || null;
        this._markDirty();
        this.dlg = null;
        this._render();
        return;
      }
      case "rhythm-delete": {
        if (Object.keys(this.draft.rhythms).length <= 1) {
          this.dlg.error = t.lastRhythm;
          this._render();
          return;
        }
        if (!this.dlg.confirmDelete) {
          this.dlg.confirmDelete = true;
          this._render();
          return;
        }
        delete this.draft.rhythms[this.rid];
        this._prunePhases();
        this.rid = Object.keys(this.draft.rhythms)[0];
        this._markDirty();
        this.dlg = null;
        this._setUrl();
        this._render();
        return;
      }
      case "rhythm-create":
        this._createRhythm();
        return;
      case "new-phase":
        this.dlg = {
          kind: "phase",
          isNew: true,
          data: { id: "", name: "", icon: "mdi:circle-outline", color: "blue", quick: false, duration: 30, confirm: false, confirm_label: "", max_wait: 120, snooze: false, snooze_minutes: 9, important: false },
          isBase: false,
        };
        this._render();
        return;
      case "edit-phase": {
        const p = this._phase(data.id);
        this.dlg = { kind: "phase", isNew: false, data: clone(p), isBase: r.base === p.id };
        this._render();
        return;
      }
      case "color":
        this.dlg.data.color = data.color;
        this._render();
        return;
      case "phase-apply":
        this._applyPhase();
        return;
      case "phase-unlink":
        this._unlinkPhase();
        return;
      case "phase-remove":
        this._removePhase();
        return;
      case "import":
        this.dlg = { kind: "import" };
        this._render();
        return;
      case "import-copy":
      case "import-sync":
        this._importPhase(data.id, act === "import-sync");
        return;
      case "routine":
        this.routineId = data.id;
        this._render();
        return;
      case "new-routine": {
        const taken = new Set(Object.keys(r.routines || {}));
        const id = uniqueId(t.newRoutineName, taken);
        r.routines = r.routines || {};
        r.routines[id] = { id, name: t.newRoutineName, entries: [] };
        this.routineId = id;
        this._markDirty();
        this._render();
        return;
      }
      case "copy-routine": {
        const src = r.routines[this.routineId];
        const name = fmt(t.copyOf, { name: src.name });
        const id = uniqueId(name, new Set(Object.keys(r.routines)));
        r.routines[id] = { ...clone(src), id, name };
        this.routineId = id;
        this._markDirty();
        this._render();
        return;
      }
      case "delete-routine": {
        const id = this.routineId;
        const used = (r.week || []).includes(id) || Object.values(r.days || {}).some((d) => d.routine === id);
        if (used) {
          this.flash = t.routineUsed;
          this._render();
          return;
        }
        delete r.routines[id];
        this.routineId = null;
        this._markDirty();
        this._render();
        return;
      }
      case "add-entry":
        this._addEntry();
        return;
      case "del-entry": {
        const rt = r.routines[this.routineId];
        rt.entries = rt.entries.filter((e) => e.id !== data.id);
        this._markDirty();
        this._render();
        return;
      }
      case "month": {
        const m = this.month.m + Number(data.delta);
        const d = new Date(this.month.y, m, 1);
        this.month = { y: d.getFullYear(), m: d.getMonth() };
        this._render();
        this._fetchPlans();
        return;
      }
      case "month-today": {
        const d = new Date();
        this.month = { y: d.getFullYear(), m: d.getMonth() };
        this._render();
        this._fetchPlans();
        return;
      }
      case "day":
        this._openDay(data.date);
        return;
      case "day-skip":
        return;
      case "day-reset": {
        delete this.rhythm.days?.[this.dlg.iso];
        this._markDirty();
        this.dlg = null;
        this._render();
        return;
      }
      case "day-apply":
        this._applyDayDialog();
        return;
      case "discard":
        this.error = null;
        this._load();
        return;
      case "save":
        this._save();
        return;
      default:
    }
  }

  _field(el, committed) {
    const f = el?.dataset?.f;
    if (!f) return;
    const r = this.rhythm;
    const value = el.type === "checkbox" ? el.checked : el.value;
    if (f.startsWith("dlg.")) {
      const key = f.slice(4);
      const d = this.dlg.data;
      if (key === "duration" || key === "max_wait" || key === "snooze_minutes") {
        d[key] = value === "" ? null : Math.max(1, Math.min(1440, Math.round(Number(value)) || 1));
      } else if (key === "openEnd") {
        d.duration = value ? null : d._lastDuration || 30;
        if (!value) delete d._lastDuration;
        this._render();
        return;
      } else if (key === "isBase") {
        this.dlg.isBase = value;
      } else if (key === "ownColor") {
        d.color = value.toUpperCase();
      } else if (key === "copyRoutines") {
        d.copyRoutines = value;
      } else {
        d[key] = value;
      }
      if (committed && el.type === "checkbox") this._render();
      if (committed && (key === "ownColor" || key === "icon" || key === "source" || key === "person")) this._render();
      return;
    }
    if (f === "routine-name") {
      r.routines[this.routineId].name = value;
      this._markDirty();
      if (committed) this._render();
      else this._showSaveBar();
      return;
    }
    if (f === "week") {
      r.week[Number(el.dataset.i)] = value;
      this._markDirty();
      this._render();
      return;
    }
    if (f.startsWith("entry.")) {
      if (!committed && el.tagName !== "SELECT" && el.type !== "time") return;
      const rt = r.routines[this.routineId];
      const entry = rt.entries.find((e) => e.id === el.dataset.id);
      if (!entry) return;
      const key = f.slice(6);
      this._setEntryField(entry, key, value);
      this._markDirty();
      if (committed) this._render();
      return;
    }
    if (f.startsWith("day.")) {
      const key = f.slice(4);
      if (key === "routine") {
        this.dlg.routine = value;
        this.dlg.changes = {};
        this._render();
        return;
      }
      const id = el.dataset.id;
      this.dlg.changes[id] = this.dlg.changes[id] || {};
      if (key === "skip") {
        this.dlg.changes[id].removed = value;
        if (committed) this._render();
      } else if (validHM(value) !== null) {
        this.dlg.changes[id][key] = minutesToHM(validHM(value));
      }
    }
  }

  _setEntryField(entry, key, value) {
    const [side, prop] = key.split(".");
    const point = entry[side] || { type: "time", time: "08:00" };
    if (prop === "type") {
      const sun = this._sun();
      const current = this._pointMin(point, sun) ?? 480;
      if (value === "time") entry[side] = { type: "time", time: minutesToHM(current) };
      else if (value === "next") entry[side] = { type: "next" };
      else entry[side] = { type: value, offset: 0, earliest: null, latest: null };
    } else if (prop === "phase") {
      entry.phase = value;
    } else if (prop === "time") {
      if (validHM(value) !== null) point.time = minutesToHM(validHM(value));
      entry[side] = point;
    } else if (prop === "offset") {
      point.offset = Math.max(-720, Math.min(720, Math.round(Number(value)) || 0));
      entry[side] = point;
    } else if (prop === "earliest" || prop === "latest") {
      const v = (value || "").trim();
      if (v && validHM(v) === null) return;
      point[prop] = v ? minutesToHM(validHM(v)) : null;
      entry[side] = point;
    }
  }

  _showSaveBar() {
    if (!this.shadowRoot.querySelector(".savebar")) this._render();
  }

  _setUrl() {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("rhythm", this.rid);
      window.history.replaceState(window.history.state, "", url.toString());
    } catch (_err) {
      // ignore
    }
  }

  _prunePhases() {
    const used = new Set();
    for (const rh of Object.values(this.draft.rhythms)) for (const id of rh.phases || []) used.add(id);
    for (const id of Object.keys(this.draft.phases)) if (!used.has(id)) delete this.draft.phases[id];
  }

  _createRhythm() {
    const t = this.t;
    const d = this.dlg.data;
    if (!d.name.trim()) {
      this.dlg.error = t.name;
      this._render();
      return;
    }
    const id = uniqueId(d.name, new Set(Object.keys(this.draft.rhythms)));
    const rhythm = { id, name: d.name.trim(), icon: d.icon || "mdi:account", kind: d.kind, person: (d.kind === "person" && d.person) || null, base: "", phases: [], routines: {}, week: [], days: {} };
    const src = d.source ? this.draft.rhythms[d.source] : null;
    if (src) {
      const map = {};
      for (const pid of src.phases) {
        if (d.mode === "sync") {
          map[pid] = pid;
        } else {
          const p = this.draft.phases[pid];
          const nid = uniqueId(p.name, new Set(Object.keys(this.draft.phases)));
          this.draft.phases[nid] = { ...clone(p), id: nid };
          map[pid] = nid;
        }
        rhythm.phases.push(map[pid]);
      }
      rhythm.base = map[src.base];
      if (d.copyRoutines) {
        for (const rt of Object.values(src.routines || {})) {
          rhythm.routines[rt.id] = { ...clone(rt), entries: rt.entries.map((e) => ({ ...clone(e), phase: map[e.phase] || e.phase })) };
        }
        rhythm.week = [...(src.week || [])];
      }
    }
    if (!rhythm.base) {
      const nid = uniqueId(t.nightName, new Set(Object.keys(this.draft.phases)));
      this.draft.phases[nid] = { id: nid, name: t.nightName, icon: "mdi:weather-night", color: "indigo", quick: false, duration: null, confirm: false, confirm_label: "", max_wait: 120, snooze: false, snooze_minutes: 9, important: false };
      rhythm.phases.push(nid);
      rhythm.base = nid;
    }
    if (!Object.keys(rhythm.routines).length) {
      const rid = slugify(t.standardRoutine);
      rhythm.routines[rid] = { id: rid, name: t.standardRoutine, entries: [] };
      rhythm.week = Array(7).fill(rid);
    }
    this.draft.rhythms[id] = rhythm;
    this.rid = id;
    this.routineId = null;
    this.tab = "phases";
    this._markDirty();
    this.dlg = null;
    this._setUrl();
    this._render();
  }

  _applyPhase() {
    const t = this.t;
    const r = this.rhythm;
    const d = this.dlg.data;
    if (!d.name || !d.name.trim()) {
      this.dlg.error = t.name;
      this._render();
      return;
    }
    d.name = d.name.trim();
    delete d._lastDuration;
    if (!d.quick && d.duration === undefined) d.duration = null;
    if (this.dlg.isNew) {
      const id = uniqueId(d.name, new Set(Object.keys(this.draft.phases)));
      d.id = id;
      this.draft.phases[id] = d;
      r.phases.push(id);
    } else {
      this.draft.phases[d.id] = d;
    }
    if (this.dlg.isBase && r.base !== d.id) {
      if (this._routinesUsing(r, d.id).length) {
        this.dlg.error = t.baseBlocked;
        this._render();
        return;
      }
      r.base = d.id;
    }
    this._markDirty();
    this.dlg = null;
    this._render();
  }

  _unlinkPhase() {
    const r = this.rhythm;
    const d = this.dlg.data;
    const oldId = d.id;
    const nid = uniqueId(d.name, new Set(Object.keys(this.draft.phases)));
    this.draft.phases[nid] = { ...clone(d), id: nid };
    r.phases = r.phases.map((p) => (p === oldId ? nid : p));
    if (r.base === oldId) r.base = nid;
    for (const rt of Object.values(r.routines || {})) for (const e of rt.entries || []) if (e.phase === oldId) e.phase = nid;
    this._markDirty();
    this.dlg = null;
    this._render();
  }

  _removePhase() {
    const t = this.t;
    const r = this.rhythm;
    const id = this.dlg.data.id;
    if (r.base === id) {
      this.dlg.error = t.removeBase;
      this._render();
      return;
    }
    const used = this._routinesUsing(r, id);
    if (used.length) {
      this.dlg.error = fmt(t.removeBlocked, { names: used.map((x) => x.name).join(", ") });
      this._render();
      return;
    }
    r.phases = r.phases.filter((p) => p !== id);
    this._prunePhases();
    this._markDirty();
    this.dlg = null;
    this._render();
  }

  _importPhase(id, sync) {
    const r = this.rhythm;
    if (sync) {
      if (!r.phases.includes(id)) r.phases.push(id);
    } else {
      const p = this.draft.phases[id];
      const nid = uniqueId(p.name, new Set(Object.keys(this.draft.phases)));
      this.draft.phases[nid] = { ...clone(p), id: nid };
      r.phases.push(nid);
    }
    this._markDirty();
    this._render();
  }

  _addEntry() {
    const r = this.rhythm;
    const rt = r.routines[this.routineId];
    const phases = r.phases.filter((p) => p !== r.base);
    if (!phases.length) return;
    const sun = this._sun();
    const resolved = this._resolve(rt.entries, sun);
    const lastEnd = resolved.length ? resolved[resolved.length - 1].end : 480;
    const start = lastEnd >= 1380 ? 480 : lastEnd;
    const used = new Set(rt.entries.map((e) => e.phase));
    const phase = phases.find((p) => !used.has(p)) || phases[0];
    rt.entries.push({ id: newEntryId(rt.entries), phase, start: { type: "time", time: minutesToHM(start) }, end: { type: "time", time: minutesToHM(Math.min(start + 60, 1439)) } });
    this._markDirty();
    this._render();
  }

  _openDay(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    const info = this._dayInfo(this.rhythm, date);
    this.dlg = {
      kind: "day",
      iso,
      date,
      routine: info.override?.routine || "",
      changes: clone(info.override?.entries || {}),
    };
    this._render();
  }

  _applyDayDialog() {
    const r = this.rhythm;
    const dlg = this.dlg;
    const out = {};
    if (dlg.routine) out.routine = dlg.routine;
    const entries = {};
    const sun = this._sun();
    const routine = r.routines[dlg.routine || r.week[(dlg.date.getDay() + 6) % 7]];
    const base = this._resolve(routine?.entries || [], sun);
    for (const [id, c] of Object.entries(dlg.changes || {})) {
      const orig = base.find((x) => x.entry === id);
      const e = {};
      if (c.removed) e.removed = true;
      else {
        if (c.start && (!orig || c.start !== minutesToHM(orig.start))) e.start = c.start;
        if (c.end && (!orig || c.end !== minutesToHM(orig.end))) e.end = c.end;
      }
      // Times shifted in the card may lie on the day before or after: a changed time stays as near as possible.
      const was = r.days?.[dlg.iso]?.entries?.[id];
      if (was && !c.removed) {
        for (const f of ["start", "end"]) {
          const day = was[`${f}_day`];
          if (day === undefined || !was[f] || !c[f]) continue;
          const by = parseHM(c[f]) - parseHM(was[f]);
          e[f] = c[f];
          e[`${f}_day`] = day + (by > 720 ? -1 : by < -720 ? 1 : 0);
        }
        const at = (f) => e[`${f}_day`] * 1440 + parseHM(e[f]);
        if (e.start_day !== undefined && e.end_day !== undefined && at("end") <= at("start")) e.end_day += 1;
      }
      if (Object.keys(e).length) entries[id] = e;
    }
    if (Object.keys(entries).length) out.entries = entries;
    r.days = r.days || {};
    if (Object.keys(out).length) r.days[dlg.iso] = out;
    else delete r.days[dlg.iso];
    this._markDirty();
    this.dlg = null;
    this._render();
  }

  async _save() {
    const t = this.t;
    this.saving = true;
    this.error = null;
    this._render();
    try {
      try {
        await this._sendSave();
      } catch (err) {
        if (err?.code !== "conflict") throw err;
        if (!(await this._mergeDays())) throw new Error("conflict");
        await this._sendSave();
      }
      this.saving = false;
      this._flashToast(t.saved);
      await this._load();
    } catch (err) {
      this.saving = false;
      const conflict = err?.code === "conflict" || err?.message === "conflict";
      this.error = conflict ? t.conflict : fmt(t.saveError, { msg: err?.message || String(err) });
      this._render();
    }
  }

  _sendSave() {
    const { phases, rhythms, settings } = this.draft;
    return this._hass.callWS({ type: `${WS}/save`, revision: this.config.revision, config: { phases, rhythms, settings: settings || {} } });
  }

  /** Take over dates shifted in the card since this page loaded. False when anything else changed there too. */
  async _mergeDays() {
    const latest = await this._hass.callWS({ type: `${WS}/config` });
    const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
    const withoutDays = (config) => ({
      phases: config.phases,
      rhythms: Object.fromEntries(Object.entries(config.rhythms).map(([id, r]) => [id, { ...r, days: null }])),
    });
    if (!same(withoutDays(latest), withoutDays(this.config))) return false;
    const merged = clone(this.draft);
    for (const [id, rhythm] of Object.entries(latest.rhythms)) {
      const mine = merged.rhythms[id];
      if (!mine) continue;
      const base = this.config.rhythms[id].days || {};
      mine.days = mine.days || {};
      for (const iso of new Set([...Object.keys(base), ...Object.keys(rhythm.days || {})])) {
        const theirs = rhythm.days?.[iso];
        if (same(theirs, base[iso])) continue;
        if (!same(mine.days[iso], base[iso]) && !same(mine.days[iso], theirs)) return false;
        if (theirs) mine.days[iso] = clone(theirs);
        else delete mine.days[iso];
      }
    }
    this.config = latest;
    this.draft = merged;
    return true;
  }

  _flashToast(text) {
    this.toast = text;
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      this.toast = null;
      this._render();
    }, 2400);
  }

  _syncMenu() {
    const btn = this.shadowRoot?.querySelector("ha-menu-button");
    if (btn) {
      btn.hass = this._hass;
      btn.narrow = this._narrow;
    }
    const bar = this.shadowRoot?.querySelector("cloudless-bar");
    if (bar) bar.hass = this._hass;
  }

  // ---- rendering -------------------------------------------------------------

  _render() {
    if (!this._hass) return;
    const scroller = this.shadowRoot.querySelector(".scroller");
    const top = scroller ? scroller.scrollTop : 0;
    const dbody = this.shadowRoot.querySelector(".dbody");
    const dtop = dbody ? dbody.scrollTop : 0;
    const active = this.shadowRoot.activeElement;
    const focusKey = active?.dataset?.f ? `${active.dataset.f}|${active.dataset.id || ""}|${active.dataset.i || ""}` : null;
    let caret = null;
    try {
      if (active && typeof active.selectionStart === "number") caret = [active.selectionStart, active.selectionEnd];
    } catch (_err) {
      caret = null;
    }

    const t = this.t;
    let body = "";
    if (this.loadState === "loading" || this.loadState === "idle") body = `<div class="center">${t.loading}</div>`;
    else if (this.loadState === "forbidden") body = `<div class="center">${t.notAdmin}</div>`;
    else if (this.loadState === "error") body = `<div class="center"><div>${t.loadError}</div><div style="font-size:13px">${escapeHtml(this.error || "")}</div><button class="btn" data-act="retry">${t.retry}</button></div>`;
    else body = this._renderMain();

    const menu = customElements.get("ha-menu-button")
      ? "<ha-menu-button></ha-menu-button>"
      : this._narrow
        ? `<button class="menu-fallback" data-act="menu" aria-label="Menu">${svg("menu", 22)}</button>`
        : "";

    this.shadowRoot.innerHTML = `<style>${CSS}</style>
      <div class="root">
        <div class="toolbar">${menu}${customElements.get("cloudless-bar") ? `<cloudless-bar current="cloudless-maestro"></cloudless-bar>` : `<div class="title">${t.title}</div>`}</div>
        <div class="scroller">${body}</div>
      </div>
      ${this.dlg ? this._renderDialog() : ""}
      ${this.dirty && this.loadState === "ready" ? this._renderSaveBar() : ""}
      ${this.toast ? `<div class="toast">${svg("check", 16, 2.2)}${escapeHtml(this.toast)}</div>` : ""}`;

    this._syncMenu();
    this.shadowRoot.querySelectorAll("ha-icon-picker").forEach((el) => {
      el.hass = this._hass;
    });
    const sc = this.shadowRoot.querySelector(".scroller");
    if (sc) sc.scrollTop = top;
    const db = this.shadowRoot.querySelector(".dbody");
    if (db) db.scrollTop = dtop;
    if (focusKey) {
      const [f, id, i] = focusKey.split("|");
      const sel = `[data-f="${f}"]${id ? `[data-id="${id}"]` : ""}${i ? `[data-i="${i}"]` : ""}`;
      const el = this.shadowRoot.querySelector(sel);
      if (el && el.focus && el.type !== "checkbox") {
        el.focus();
        try {
          if (caret && typeof el.setSelectionRange === "function") el.setSelectionRange(caret[0], caret[1]);
        } catch (_err) {
          // some input types have no caret
        }
      }
    }
    this.flash = null;
  }

  _renderSaveBar() {
    const t = this.t;
    return `<div class="savebar"><span class="stxt">${t.unsaved}</span>
      <button class="btn ghost" data-act="discard" ${this.saving ? "disabled" : ""}>${t.discard}</button>
      <button class="btn accent" data-act="save" ${this.saving ? "disabled" : ""}>${svg("check", 16, 2.2)}${this.saving ? t.saving : t.save}</button></div>`;
  }

  _renderMain() {
    const t = this.t;
    const rhythms = Object.values(this.draft.rhythms || {});
    const chips = rhythms
      .map(
        (r) => `<button class="rchip ${r.id === this.rid ? "sel" : ""}" data-act="rhythm" data-id="${escapeHtml(r.id)}">
          <span class="rico">${this._icon(r.icon || "mdi:account", r.name)}</span>
          <span style="display:flex;flex-direction:column;align-items:flex-start;line-height:1.15">${escapeHtml(r.name)}<span class="kind">${r.kind === "room" ? t.room : t.person}</span></span>
        </button>`,
      )
      .join("");
    const tabs = ["phases", "routines", "week", "calendar"]
      .map((k) => `<button class="tab ${this.tab === k ? "sel" : ""}" data-act="tab" data-tab="${k}">${t.tabs[k]}</button>`)
      .join("");
    let content = "";
    if (!this.rhythm) content = `<div class="empty">${t.noRhythm}</div>`;
    else if (this.tab === "phases") content = this._renderPhases();
    else if (this.tab === "routines") content = this._renderRoutines();
    else if (this.tab === "week") content = this._renderWeek();
    else content = this._renderCalendar();
    const banner = this.error ? `<div class="banner">${svg("alert", 18)}<span>${escapeHtml(this.error)}</span></div>` : "";
    return `<div class="wrap">
      ${banner}
      <div class="rhythms">${chips}
        <button class="rchip add" data-act="new-rhythm">${svg("plus", 18)}${t.newRhythm}</button>
        ${this.rhythm ? `<button class="iconbtn" data-act="edit-rhythm" title="${t.editRhythm}" aria-label="${t.editRhythm}">${svg("edit", 18)}</button>` : ""}
      </div>
      <div class="tabs" role="tablist">${tabs}</div>
      ${content}
    </div>`;
  }

  _renderPhases() {
    const t = this.t;
    const r = this.rhythm;
    const ids = [r.base, ...r.phases.filter((p) => p !== r.base)];
    const tiles = ids
      .map((id) => {
        const p = this._phase(id);
        if (!p) return "";
        const badges = [];
        if (id === r.base) badges.push(`<span class="badge">${svg("layers", 13)}${t.base}</span>`);
        if (p.quick) badges.push(`<span class="badge">${svg("zap", 13)}${t.quick} · ${p.duration ? fmtDuration(p.duration) : t.open}</span>`);
        if (p.confirm) badges.push(`<span class="badge">${svg("check", 13, 2.2)}${escapeHtml(p.confirm_label || t.confirm)}</span>`);
        if (p.confirm && p.snooze) badges.push(`<span class="badge">${svg("snooze", 13)}${t.snooze} ${p.snooze_minutes || 9} min</span>`);
        if (p.important) badges.push(`<span class="badge">${svg("star", 13)}${t.important}</span>`);
        const others = this._rhythmsUsing(id).filter((x) => x.id !== r.id);
        if (others.length) badges.push(`<span class="badge sync">${svg("link", 13)}${fmt(t.syncedWith, { names: others.map((x) => escapeHtml(x.name)).join(", ") })}</span>`);
        return `<button class="ptile" data-act="edit-phase" data-id="${escapeHtml(id)}">
          ${this._swatch(p)}
          <span class="pinfo"><span class="pname">${escapeHtml(p.name)}</span><span class="pkey">${escapeHtml(id)}</span>
          ${badges.length ? `<span class="badges">${badges.join("")}</span>` : ""}</span>
        </button>`;
      })
      .join("");
    return `<div class="head"><div><h2>${t.phasesTitle}</h2><p>${t.phasesIntro}</p></div>
      <div class="actions"><button class="btn" data-act="import">${svg("download", 16)}${t.importPhase}</button>
      <button class="btn primary" data-act="new-phase">${svg("plus", 16, 2.2)}${t.newPhase}</button></div></div>
      <div class="grid">${tiles}</div>`;
  }

  _renderRoutines() {
    const t = this.t;
    const r = this.rhythm;
    const sun = this._sun();
    const routines = Object.values(r.routines || {});
    if (!this.routineId || !r.routines?.[this.routineId]) this.routineId = routines[0]?.id || null;
    const list = routines
      .map((rt) => {
        const days = this._routineDays(r, rt.id);
        return `<button class="ritem ${rt.id === this.routineId ? "sel" : ""}" data-act="routine" data-id="${escapeHtml(rt.id)}">
          <span style="display:flex;justify-content:space-between;gap:8px;align-items:baseline"><span class="rname">${escapeHtml(rt.name)}</span><span class="rmeta">${days ? fmt(t.usedOn, { days }) : t.unused}</span></span>
          ${this._strand(this._routineSegments(r, rt, sun), { height: 14, labels: false, ticks: false, radius: 6 })}
        </button>`;
      })
      .join("");
    const rt = r.routines?.[this.routineId];
    let editor = "";
    if (rt) {
      const phases = r.phases.filter((p) => p !== r.base);
      const resolved = this._resolve(rt.entries, sun);
      const order = new Map(resolved.map((x, i) => [x.entry, i]));
      const entries = [...rt.entries].sort((a, b) => (order.get(a.id) ?? 99) - (order.get(b.id) ?? 99));
      const rows = entries
        .map((e) => {
          const p = this._phase(e.phase);
          const opts = phases
            .map((pid) => `<option value="${escapeHtml(pid)}" ${pid === e.phase ? "selected" : ""}>${escapeHtml(this._phase(pid)?.name || pid)}</option>`)
            .join("");
          return `<div class="entry">
            ${this._swatch(p)}
            <div class="field phasecol"><span class="label">${t.phase}</span><select class="input" data-f="entry.x.phase" data-id="${escapeHtml(e.id)}">${opts}</select></div>
            ${this._renderWhen(e, "start")}
            ${this._renderWhen(e, "end")}
            <button class="del" data-act="del-entry" data-id="${escapeHtml(e.id)}" aria-label="${t.delete}" title="${t.delete}">${svg("trash", 18)}</button>
          </div>`;
        })
        .join("");
      const flash = this.flash ? `<div class="hint warn">${svg("alert", 16)}<span>${escapeHtml(this.flash)}</span></div>` : "";
      editor = `<div class="card editor">
        <div class="edhead">
          <input class="input big namefield" data-f="routine-name" value="${escapeHtml(rt.name)}" aria-label="${t.name}">
          <button class="btn" data-act="copy-routine">${svg("copy", 16)}${t.copy}</button>
          <button class="btn danger" data-act="delete-routine">${svg("trash", 16)}${t.delete}</button>
        </div>
        ${flash}
        <div>${this._strand(this._routineSegments(r, rt, sun), { height: 64, sun, px: this._narrow ? 330 : 740 })}
          <div class="hint" style="justify-content:flex-end;margin-top:-6px;font-size:11.5px">${t.sunApprox}</div></div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
          <span style="font-size:16px;font-weight:500">${t.entries}</span>
          <button class="btn primary" data-act="add-entry" ${phases.length ? "" : "disabled"}>${svg("plus", 16, 2.2)}${t.addEntry}</button>
        </div>
        ${phases.length ? "" : `<div class="hint">${t.noPhases}</div>`}
        <div class="entries">${rows || `<div class="empty">${t.noEntries}</div>`}</div>
      </div>`;
    }
    return `<div class="head"><div><h2>${t.routinesTitle}</h2><p>${t.routinesIntro}</p></div>
      <div class="actions"><button class="btn primary" data-act="new-routine">${svg("plus", 16, 2.2)}${t.newRoutine}</button></div></div>
      <div class="layout2"><div class="rlist">${list}</div>${editor}</div>`;
  }

  _renderWhen(entry, side) {
    const t = this.t;
    const p = entry[side] || { type: side === "end" ? "next" : "time", time: "08:00" };
    const types = side === "end" ? ["time", "sunrise", "sunset", "next"] : ["time", "sunrise", "sunset"];
    const names = { time: t.typeTime, sunrise: t.typeSunrise, sunset: t.typeSunset, next: t.typeNext };
    const id = escapeHtml(entry.id);
    const sel = `<select class="input" data-f="entry.${side}.type" data-id="${id}">${types
      .map((k) => `<option value="${k}" ${p.type === k ? "selected" : ""}>${names[k]}</option>`)
      .join("")}</select>`;
    let extra = "";
    if (p.type === "time") {
      extra = `<input class="input" type="time" data-f="entry.${side}.time" data-id="${id}" value="${escapeHtml(p.time || "")}">`;
    } else if (p.type === "sunrise" || p.type === "sunset") {
      extra = `<div class="sunrow">
        <label>${t.offset}<input class="input small" type="number" step="5" data-f="entry.${side}.offset" data-id="${id}" value="${Number(p.offset || 0)}"></label>
        <label>${t.earliest}<input class="input small" inputmode="numeric" maxlength="5" placeholder="hh:mm" data-f="entry.${side}.earliest" data-id="${id}" value="${escapeHtml(p.earliest || "")}"></label>
        <label>${t.latest}<input class="input small" inputmode="numeric" maxlength="5" placeholder="hh:mm" data-f="entry.${side}.latest" data-id="${id}" value="${escapeHtml(p.latest || "")}"></label>
      </div>`;
    }
    return `<div class="when"><span class="label">${side === "start" ? t.start : t.end}</span>${
      p.type === "time" ? `<div class="row">${sel}${extra}</div>` : `${sel}${extra}`
    }</div>`;
  }

  _renderWeek() {
    const t = this.t;
    const r = this.rhythm;
    const sun = this._sun();
    const names = this._weekdayNames("long");
    const routines = Object.values(r.routines || {});
    const rows = names
      .map((n, i) => {
        const rid = r.week?.[i];
        const opts = routines.map((rt) => `<option value="${escapeHtml(rt.id)}" ${rt.id === rid ? "selected" : ""}>${escapeHtml(rt.name)}</option>`).join("");
        const rt = r.routines?.[rid];
        return `<div class="wrow">
          <span class="wd">${escapeHtml(n)}</span>
          <select class="input" data-f="week" data-i="${i}">${opts}</select>
          <div class="mini">${this._strand(this._routineSegments(r, rt, sun), { height: 26, labels: true, px: this._narrow ? 360 : 670, ticks: false, radius: 9 })}</div>
        </div>`;
      })
      .join("");
    return `<div class="head"><div><h2>${t.weekTitle}</h2><p>${t.weekIntro}</p></div></div>
      <div class="card weekrows">${rows}</div>`;
  }

  _renderCalendar() {
    const t = this.t;
    const r = this.rhythm;
    const sun = this._sun();
    const locale = lang(this._hass) === "de" ? "de-DE" : "en-GB";
    const monthName = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(new Date(this.month.y, this.month.m, 1));
    const today = isoDate(new Date());
    const short = this._weekdayNames("short");
    const cells = this._monthGrid()
      .map((d) => {
        const info = this._dayInfo(r, d);
        const other = d.getMonth() !== this.month.m;
        const segs = this._calendarSegments(r, d, sun);
        const cls = ["day", other ? "other" : "", info.iso === today ? "today" : "", info.changed ? "changed" : ""].join(" ");
        return `<button class="${cls}" data-act="day" data-date="${info.iso}">
          <span class="num">${d.getDate()}</span>
          <span class="rn">${escapeHtml(info.routine?.name || "–")}</span>
          ${info.changed ? '<span class="dot"></span>' : ""}
          <span class="mini">${this._strand(segs, { height: 9, labels: false, ticks: false, radius: 4 })}</span>
        </button>`;
      })
      .join("");
    return `<div class="head"><div><h2>${t.calendarTitle}</h2><p>${t.calendarIntro}</p></div></div>
      <div class="card cal">
        <div class="calhead">
          <span class="month">${escapeHtml(monthName)}</span>
          <button class="btn" data-act="month-today">${t.today}</button>
          <button class="iconbtn" data-act="month" data-delta="-1" aria-label="‹">${svg("chevL", 18)}</button>
          <button class="iconbtn" data-act="month" data-delta="1" aria-label="›">${svg("chevR", 18)}</button>
        </div>
        <div class="calgrid">${short.map((n) => `<span class="wdname">${escapeHtml(n)}</span>`).join("")}${cells}</div>
        <div class="legend"><span><i></i>${t.changed}</span>${this.dirty ? `<span>${t.calendarDirty}</span>` : ""}</div>
      </div>`;
  }

  // ---- dialogs ---------------------------------------------------------------

  _renderDialog() {
    const k = this.dlg.kind;
    let inner = "";
    if (k === "phase") inner = this._dlgPhase();
    else if (k === "import") inner = this._dlgImport();
    else if (k === "rhythm") inner = this._dlgRhythm();
    else if (k === "newRhythm") inner = this._dlgNewRhythm();
    else if (k === "day") inner = this._dlgDay();
    return `<div class="overlay" data-act="overlay">${inner}</div>`;
  }

  _error() {
    return this.dlg.error ? `<div class="hint warn">${svg("alert", 16)}<span>${escapeHtml(this.dlg.error)}</span></div>` : "";
  }

  _toggle(field, checked, title, help, sub = "", disabled = false) {
    return `<div class="toggle"><div class="trow"><div class="ttext"><span class="ttitle">${title}</span>${help ? `<span class="thelp">${help}</span>` : ""}</div>
      <label class="switch"><input type="checkbox" data-f="${field}" ${checked ? "checked" : ""} ${disabled ? "disabled" : ""}><span></span></label></div>${checked && sub ? `<div class="sub">${sub}</div>` : ""}</div>`;
  }

  _iconField(value) {
    const t = this.t;
    if (customElements.get("ha-icon-picker")) {
      return `<div class="field"><span class="label">${t.icon}</span><ha-icon-picker data-f="dlg.icon" value="${escapeHtml(value || "")}"></ha-icon-picker></div>`;
    }
    return `<div class="field"><span class="label">${t.icon}</span><input class="input" data-f="dlg.icon" value="${escapeHtml(value || "")}" placeholder="mdi:…" list="mz-icons"></div>
      <datalist id="mz-icons">${["mdi:weather-night", "mdi:alarm", "mdi:weather-sunset-up", "mdi:white-balance-sunny", "mdi:weather-partly-cloudy", "mdi:weather-sunset-down", "mdi:bed", "mdi:sleep", "mdi:party-popper", "mdi:broom", "mdi:shower", "mdi:pot-steam", "mdi:school", "mdi:account", "mdi:home", "mdi:sofa", "mdi:television", "mdi:book-open-variant", "mdi:silverware-fork-knife", "mdi:run"].map((i) => `<option value="${i}"></option>`).join("")}</datalist>`;
  }

  _dlgPhase() {
    const t = this.t;
    const r = this.rhythm;
    const d = this.dlg.data;
    const others = this.dlg.isNew ? [] : this._rhythmsUsing(d.id).filter((x) => x.id !== r.id);
    const isBase = this.dlg.isBase;
    const baseBlocked = !this.dlg.isNew && r.base !== d.id && this._routinesUsing(r, d.id).length > 0;
    const isOwn = typeof d.color === "string" && d.color.startsWith("#");
    const colors = COLOR_KEYS.map((key) => {
      const c = phaseColors(key, STYLE);
      return `<button class="cbtn ${d.color === key ? "sel" : ""}" style="background:${c.bg}" data-act="color" data-color="${key}" title="${COLOR_LABELS[lang(this._hass)][key]}" aria-label="${COLOR_LABELS[lang(this._hass)][key]}"></button>`;
    }).join("");
    const own = `<label class="cbtn own ${isOwn ? "sel" : ""}" title="${t.ownColor}" style="${isOwn ? `background:${phaseColors(d.color, STYLE).bg}` : ""}"><input type="color" data-f="dlg.ownColor" value="${isOwn ? d.color : "#3fc1f2"}" aria-label="${t.ownColor}"></label>`;
    const quickSub = `<div class="two"><div class="field"><span class="label">${t.duration} (${t.minutes})</span><input class="input" type="number" min="1" step="5" data-f="dlg.duration" value="${d.duration ?? ""}" ${d.duration === null ? "disabled" : ""}></div>
      <label class="field" style="justify-content:flex-end"><span style="display:flex;gap:8px;align-items:center;height:42px;font-size:13px"><input type="checkbox" data-f="dlg.openEnd" ${d.duration === null ? "checked" : ""}>${t.openEnd}</span></label></div>`;
    const confirmSub = `<div class="two"><div class="field"><span class="label">${t.confirmLabel}</span><input class="input" data-f="dlg.confirm_label" value="${escapeHtml(d.confirm_label || "")}" placeholder="${t.confirm}"></div>
      <div class="field"><span class="label">${t.maxWait} (${t.minutes})</span><input class="input" type="number" min="1" step="5" data-f="dlg.max_wait" value="${d.max_wait ?? 120}"></div></div>
      ${this._toggle("dlg.snooze", !!d.snooze, t.snoozeToggle, "", `<div class="field" style="max-width:200px"><span class="label">${t.minutes}</span><input class="input" type="number" min="1" data-f="dlg.snooze_minutes" value="${d.snooze_minutes ?? 9}"></div>`)}`;
    const sync = others.length ? `<div class="hint">${svg("link", 16)}<span>${fmt(t.unlinkHelp, { names: others.map((x) => escapeHtml(x.name)).join(", ") })}</span></div>` : "";
    return `<div class="dialog" role="dialog" aria-modal="true">
      <div class="dhead">${this._swatch(d)}<div style="flex:1;min-width:0"><h3>${this.dlg.isNew ? t.newPhase : escapeHtml(d.name || t.editPhase)}</h3>${this.dlg.isNew ? "" : `<span class="sub">${t.key}: ${escapeHtml(d.id)}</span>`}</div>
        <button class="iconbtn" data-act="dlg-cancel" aria-label="${t.close}" style="border:0">${svg("close", 18)}</button></div>
      <div class="dbody">
        ${this._error()}
        ${sync}
        <div class="two"><div class="field"><span class="label">${t.name}</span><input class="input" data-f="dlg.name" value="${escapeHtml(d.name || "")}"></div>${this._iconField(d.icon)}</div>
        <div class="field"><span class="label">${t.color}</span><div class="colors">${colors}${own}</div></div>
        <div>
        ${this._toggle("dlg.isBase", isBase, t.baseToggle, baseBlocked ? t.baseBlocked : t.baseHelp, "", baseBlocked || (r.base === d.id && !this.dlg.isNew))}
        ${this._toggle("dlg.quick", !!d.quick, t.quickToggle, t.quickHelp, quickSub)}
        ${this._toggle("dlg.confirm", !!d.confirm, t.confirmToggle, t.confirmHelp, confirmSub)}
        ${this._toggle("dlg.important", !!d.important, t.importantToggle, t.importantHelp)}
        </div>
      </div>
      <div class="dfoot">
        ${!this.dlg.isNew && others.length ? `<button class="btn ghost lead" data-act="phase-unlink">${svg("unlink", 16)}${t.unlink}</button>` : ""}
        ${!this.dlg.isNew && r.base !== d.id ? `<button class="btn ghost danger lead" data-act="phase-remove">${svg("trash", 16)}${t.remove}</button>` : ""}
        <span class="spacer"></span>
        <button class="btn ghost" data-act="dlg-cancel">${t.cancel}</button>
        <button class="btn primary" data-act="phase-apply">${t.apply}</button>
      </div>
    </div>`;
  }

  _dlgImport() {
    const t = this.t;
    const r = this.rhythm;
    const rows = [];
    for (const other of Object.values(this.draft.rhythms)) {
      if (other.id === r.id) continue;
      for (const pid of other.phases || []) {
        if (r.phases.includes(pid) || rows.some((x) => x.pid === pid)) continue;
        const p = this._phase(pid);
        if (!p) continue;
        rows.push({ pid, html: `<div class="irow">${this._swatch(p)}<span class="itext"><span>${escapeHtml(p.name)}</span><small>${fmt(t.from, { name: escapeHtml(other.name) })} · ${escapeHtml(pid)}</small></span>
          <button class="btn" data-act="import-copy" data-id="${escapeHtml(pid)}">${svg("copy", 15)}${t.importCopy}</button>
          <button class="btn primary" data-act="import-sync" data-id="${escapeHtml(pid)}">${svg("link", 15)}${t.importSync}</button></div>` });
      }
    }
    return `<div class="dialog wide" role="dialog" aria-modal="true">
      <div class="dhead"><h3>${t.importTitle}</h3><button class="iconbtn" data-act="dlg-cancel" aria-label="${t.close}" style="border:0">${svg("close", 18)}</button></div>
      <div class="dbody"><div class="hint">${t.importIntro}</div>
        <div>${rows.map((x) => x.html).join("") || `<div class="empty">${t.nothingToImport}</div>`}</div></div>
      <div class="dfoot"><span class="spacer"></span><button class="btn primary" data-act="dlg-cancel">${t.close}</button></div>
    </div>`;
  }

  _kindSeg(kind) {
    const t = this.t;
    return `<div class="field"><span class="label">${t.kind}</span><div class="seg2">
      <button class="${kind === "person" ? "sel" : ""}" data-act="dlg-kind" data-value="person">${t.person}</button>
      <button class="${kind === "room" ? "sel" : ""}" data-act="dlg-kind" data-value="room">${t.room}</button></div></div>`;
  }

  async _loadWho() {
    try {
      this.who = await this._hass.callWS({ type: `${WS}/who` });
    } catch (_err) {
      this.who = null;
    }
    if (this.dlg) this._render();
  }

  /** The person of Cloudless Who a rhythm belongs to. */
  _whoField(d) {
    const t = this.t;
    if (d.kind !== "person" || !this.who) return "";
    if (!this.who.available) return `<div class="hint"><span>${t.whoMissing}</span></div>`;
    const own = this.dlg.kind === "rhythm" ? this.rid : null;
    const opts = [`<option value="">${t.whoNone}</option>`];
    if (d.person && !this.who.persons.some((p) => p.id === d.person)) opts.push(`<option value="${escapeHtml(d.person)}" selected>${t.whoGone}</option>`);
    for (const p of this.who.persons) {
      const other = Object.values(this.draft.rhythms).find((r) => r.person === p.id && r.id !== own);
      const label = other ? fmt(t.whoTaken, { name: p.name, rhythm: other.name }) : p.name;
      opts.push(`<option value="${escapeHtml(p.id)}" ${d.person === p.id ? "selected" : ""} ${other ? "disabled" : ""}>${escapeHtml(label)}</option>`);
    }
    const rooms = d.person ? this.who.rooms.filter((x) => x.person === d.person).map((x) => escapeHtml(x.name)) : [];
    const help = rooms.length ? fmt(t.whoRooms, { rooms: rooms.join(", ") }) : t.whoNoRooms;
    return `<div class="field"><span class="label">${t.who}</span><select class="input" data-f="dlg.person">${opts.join("")}</select>
      <span class="thelp" style="font-size:12.5px;color:var(--mz-mut);margin-top:8px;line-height:1.45">${help}</span>
      ${window.cloudlessHub ? `<button class="btn" style="margin-top:12px;align-self:flex-start" data-act="open-who" data-id="${escapeHtml(d.person || "")}">${d.person ? t.whoOpen : t.whoOpenAll}</button>` : ""}</div>`;
  }

  _dlgRhythm() {
    const t = this.t;
    const d = this.dlg.data;
    const confirm = this.dlg.confirmDelete
      ? `<div class="hint warn">${svg("alert", 16)}<span>${fmt(t.deleteRhythmConfirm, { name: escapeHtml(this.rhythm.name) })}</span></div>`
      : "";
    return `<div class="dialog" role="dialog" aria-modal="true">
      <div class="dhead"><span class="rico" style="width:48px;height:48px;border-radius:50%;background:var(--mz-chip);display:flex;align-items:center;justify-content:center;--mdc-icon-size:24px">${this._icon(d.icon || "mdi:account", d.name)}</span><h3>${t.editRhythm}</h3>
        <button class="iconbtn" data-act="dlg-cancel" aria-label="${t.close}" style="border:0">${svg("close", 18)}</button></div>
      <div class="dbody">${this._error()}${confirm}
        <div class="two"><div class="field"><span class="label">${t.name}</span><input class="input" data-f="dlg.name" value="${escapeHtml(d.name)}"></div>${this._iconField(d.icon)}</div>
        ${this._kindSeg(d.kind)}
        ${this._whoField(d)}
        ${window.cloudlessHub && this.config?.rhythms?.[this.rid] ? `<button class="btn" style="align-self:flex-start" data-act="open-log">${t.logOpen}</button>` : ""}
      </div>
      <div class="dfoot"><button class="btn ghost danger lead" data-act="rhythm-delete">${svg("trash", 16)}${this.dlg.confirmDelete ? t.delete : t.deleteRhythm}</button><span class="spacer"></span>
        <button class="btn ghost" data-act="dlg-cancel">${t.cancel}</button><button class="btn primary" data-act="rhythm-apply">${t.apply}</button></div>
    </div>`;
  }

  _dlgNewRhythm() {
    const t = this.t;
    const d = this.dlg.data;
    const opts = [`<option value="">${t.sourceNone}</option>`]
      .concat(Object.values(this.draft.rhythms).map((r) => `<option value="${escapeHtml(r.id)}" ${d.source === r.id ? "selected" : ""}>${escapeHtml(r.name)}</option>`))
      .join("");
    const src = d.source
      ? `<div class="field"><span class="label">${t.sourceMode}</span><div class="seg2">
          <button class="${d.mode === "sync" ? "sel" : ""}" data-act="dlg-mode" data-value="sync">${t.importSync}</button>
          <button class="${d.mode === "copy" ? "sel" : ""}" data-act="dlg-mode" data-value="copy">${t.importCopy}</button></div>
          <span class="thelp" style="font-size:12.5px;color:var(--mz-mut);margin-top:8px;line-height:1.45">${t.importIntro}</span></div>
        ${this._toggle("dlg.copyRoutines", !!d.copyRoutines, t.copyRoutines, "")}`
      : "";
    return `<div class="dialog" role="dialog" aria-modal="true">
      <div class="dhead"><h3>${t.newRhythm}</h3><button class="iconbtn" data-act="dlg-cancel" aria-label="${t.close}" style="border:0">${svg("close", 18)}</button></div>
      <div class="dbody">${this._error()}
        <div class="two"><div class="field"><span class="label">${t.name}</span><input class="input" data-f="dlg.name" value="${escapeHtml(d.name)}"></div>${this._iconField(d.icon)}</div>
        ${this._kindSeg(d.kind)}
        ${this._whoField(d)}
        <div class="field"><span class="label">${t.sourceTitle}</span><select class="input" data-f="dlg.source">${opts}</select></div>
        ${src}
      </div>
      <div class="dfoot"><span class="spacer"></span><button class="btn ghost" data-act="dlg-cancel">${t.cancel}</button><button class="btn primary" data-act="rhythm-create">${t.create}</button></div>
    </div>`;
  }

  _dlgDay() {
    const t = this.t;
    const r = this.rhythm;
    const dlg = this.dlg;
    const locale = lang(this._hass) === "de" ? "de-DE" : "en-GB";
    const title = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(dlg.date);
    const weekday = (dlg.date.getDay() + 6) % 7;
    const weekRoutine = r.routines?.[r.week?.[weekday]];
    const opts = [`<option value="" ${!dlg.routine ? "selected" : ""}>${fmt(t.byWeek, { name: escapeHtml(weekRoutine?.name || "–") })}</option>`]
      .concat(Object.values(r.routines || {}).filter((rt) => rt.id !== weekRoutine?.id).map((rt) => `<option value="${escapeHtml(rt.id)}" ${dlg.routine === rt.id ? "selected" : ""}>${escapeHtml(rt.name)}</option>`))
      .join("");
    const routine = r.routines?.[dlg.routine || weekRoutine?.id];
    const sun = this._sun();
    const resolved = this._resolve(routine?.entries || [], sun);
    const rows = resolved
      .map((it) => {
        const p = this._phase(it.phase);
        const c = dlg.changes?.[it.entry] || {};
        const startV = c.start || minutesToHM(it.start);
        const endV = c.end || minutesToHM(it.end);
        const changed = c.removed || (c.start && c.start !== minutesToHM(it.start)) || (c.end && c.end !== minutesToHM(it.end));
        const id = escapeHtml(it.entry);
        return `<div class="dayentry ${c.removed ? "removed" : ""}">${this._swatch(p)}
          <span class="nm">${escapeHtml(p?.name || it.phase)}${changed ? `<small>${t.changed}</small>` : ""}</span>
          <input class="input small" type="time" data-f="day.start" data-id="${id}" value="${startV}" ${c.removed ? "disabled" : ""} aria-label="${t.start}">
          <input class="input small" type="time" data-f="day.end" data-id="${id}" value="${endV}" ${c.removed ? "disabled" : ""} aria-label="${t.end}">
          <label class="skip"><input type="checkbox" data-f="day.skip" data-id="${id}" ${c.removed ? "checked" : ""}>${t.skip}</label>
        </div>`;
      })
      .join("");
    const segs = this._daySegments(
      this._resolve(this._applyChanges(routine?.entries || [], Object.fromEntries(Object.entries(dlg.changes || {}).map(([k, v]) => [k, { ...v }]))), sun),
      r.base,
    );
    return `<div class="dialog wide" role="dialog" aria-modal="true">
      <div class="dhead"><div style="flex:1"><h3>${escapeHtml(title)}</h3><span class="sub">${t.dayHint}</span></div>
        <button class="iconbtn" data-act="dlg-cancel" aria-label="${t.close}" style="border:0">${svg("close", 18)}</button></div>
      <div class="dbody">
        <div class="field"><span class="label">${t.dayRoutine}</span><select class="input" data-f="day.routine">${opts}</select></div>
        <div>${this._strand(segs, { height: 40, px: this._narrow ? 370 : 670 })}</div>
        <div><span class="label">${t.dayEntries}</span>${rows || `<div class="empty">${t.noEntries}</div>`}</div>
      </div>
      <div class="dfoot"><button class="btn ghost lead" data-act="day-reset">${t.resetDay}</button><span class="spacer"></span>
        <button class="btn ghost" data-act="dlg-cancel">${t.cancel}</button><button class="btn primary" data-act="day-apply">${t.apply}</button></div>
    </div>`;
  }
}

if (!customElements.get("cloudless-maestro-panel")) customElements.define("cloudless-maestro-panel", MaestroPanel);
