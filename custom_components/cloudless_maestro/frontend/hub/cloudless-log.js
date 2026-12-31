// The shared log at /cloudless/log. Every building block keeps its own entries and answers `<domain>/log`;
// this page filters them, puts them in one order and exports them. The filters are in the address.
// The same file is part of every Cloudless building block with a page on /cloudless.

const PATH = "/cloudless/log";
const PAGE = 100;
const FILTERS = ["block", "kind", "person", "area", "item", "range", "start", "end", "text"];

const T = {
  de: {
    title: "Protokoll", intro: "Was wann geschah, das Neueste zuerst.",
    block: "Baustein", kind: "Art", person: "Person", area: "Raum", range: "Zeitraum", start: "Von", end: "Bis", text: "Suche",
    all: "Alle", ranges: { "": "Gesamt", today: "Heute", 7: "7 Tage", 30: "30 Tage", custom: "Von … bis …" },
    searchHint: "Text suchen", filters: "Filter", reset: "Filter zurücksetzen", refresh: "Aktualisieren", export: "Als CSV sichern", exporting: "Wird gesammelt …",
    today: "Heute", yesterday: "Gestern", more: "Ältere laden", loading: "Wird geladen …",
    empty: "Noch keine Einträge.", noMatch: "Keine Einträge passen zu diesen Filtern.",
    hidden: "Einträge von {name} sind ausgeblendet. Dafür fehlt der aktiven Person das Recht.",
    pin: "Einträge von {name} sind ausgeblendet, bis die PIN eingegeben ist.", enterPin: "PIN eingeben",
    failed: "Einträge von {name} konnten nicht geladen werden.", retry: "Erneut versuchen", exportFailed: "Die Datei konnte nicht erstellt werden.",
    columns: ["Zeit", "Baustein", "Art", "Eintrag", "Anmerkung"], file: "cloudless-protokoll", separator: ";",
  },
  en: {
    title: "Log", intro: "What happened when, newest first.",
    block: "Building block", kind: "Kind", person: "Person", area: "Room", range: "Period", start: "From", end: "To", text: "Search",
    all: "All", ranges: { "": "Everything", today: "Today", 7: "7 days", 30: "30 days", custom: "From … to …" },
    searchHint: "Search for text", filters: "Filters", reset: "Reset filters", refresh: "Refresh", export: "Save as CSV", exporting: "Collecting …",
    today: "Today", yesterday: "Yesterday", more: "Load older ones", loading: "Loading …",
    empty: "No entries yet.", noMatch: "No entries match these filters.",
    hidden: "Entries of {name} are hidden. The active person does not have the right to see them.",
    pin: "Entries of {name} are hidden until the PIN is entered.", enterPin: "Enter PIN",
    failed: "Entries of {name} could not be loaded.", retry: "Try again", exportFailed: "The file could not be created.",
    columns: ["Time", "Building block", "Kind", "Entry", "Note"], file: "cloudless-log", separator: ",",
  },
};
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const ico = (name) => (customElements.get("ha-icon") ? `<ha-icon icon="${esc(name)}"></ha-icon>` : "");

const CSS = `
  :host { display: flex; flex-direction: column; height: 100%; background: var(--primary-background-color); color: var(--primary-text-color); font-family: var(--ha-font-family-body, Roboto, system-ui, sans-serif);
    --soft: color-mix(in srgb, var(--primary-text-color) 7%, transparent); --mut: var(--secondary-text-color); }
  * { box-sizing: border-box; } [hidden] { display: none !important; }
  .toolbar { display: flex; align-items: center; gap: 4px; height: var(--header-height, 56px); padding: 0 12px; flex: none; background: var(--app-header-background-color, var(--primary-background-color));
    color: var(--app-header-text-color, var(--primary-text-color)); border-bottom: var(--app-header-border-bottom, 1px solid var(--divider-color)); }
  .scroller { flex: 1; overflow-y: auto; } .wrap { max-width: 960px; margin: 0 auto; padding: 24px 16px 48px; }
  .head { display: flex; align-items: flex-end; gap: 12px; flex-wrap: wrap; } .head > div { flex: 1; min-width: 200px; }
  h2 { margin: 0 0 2px; font-size: 24px; font-weight: 500; } .head p { margin: 0; color: var(--mut); font-size: 14.5px; }
  button { font: inherit; color: inherit; cursor: pointer; border: 0; background: transparent; }
  .btn { height: 38px; padding: 0 16px; border-radius: 19px; font-size: 14px; font-weight: 500; background: var(--soft); display: inline-flex; align-items: center; gap: 8px; --mdc-icon-size: 18px; }
  .btn:hover:not(:disabled) { background: color-mix(in srgb, var(--primary-text-color) 12%, transparent); } .btn:disabled { opacity: .5; cursor: default; } .btn.link { background: transparent; color: var(--primary-color); }
  button:focus-visible, input:focus-visible, select:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
  .filters { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; margin: 20px 0 8px; }
  label { display: flex; flex-direction: column; gap: 5px; min-width: 0; font-size: 12.5px; color: var(--mut); }
  select, input { font: inherit; font-size: 15px; width: 100%; min-width: 0; height: 42px; padding: 0 12px; border-radius: 12px; border: 1px solid var(--divider-color); color: var(--primary-text-color); background: var(--ha-card-background, var(--card-background-color)); color-scheme: inherit; }
  select.set, input.set { border-color: var(--primary-color); } option, optgroup { color: var(--primary-text-color); background: var(--card-background-color); }
  .bar { min-height: 38px; display: flex; gap: 8px; } .btn.toggle { display: none; }
  .notice { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 12px 16px; margin: 8px 0; border-radius: 14px; background: var(--soft); font-size: 14px; line-height: 1.45; } .notice span { flex: 1; min-width: 200px; }
  h3 { margin: 22px 4px 8px; font-size: 14px; font-weight: 500; color: var(--mut); }
  .card { border-radius: 20px; border: 1px solid var(--divider-color); background: var(--ha-card-background, var(--card-background-color)); overflow: hidden; }
  .row { display: grid; grid-template-columns: 48px 34px minmax(0, 1fr) auto; gap: 12px; align-items: center; padding: 10px 16px; font-size: 14.5px; line-height: 1.4; } .row + .row { border-top: 1px solid var(--soft); }
  time { color: var(--mut); font-size: 13px; font-variant-numeric: tabular-nums; }
  .ico { width: 32px; height: 32px; border-radius: 11px; display: flex; align-items: center; justify-content: center; background: var(--soft); color: var(--mut); --mdc-icon-size: 18px; }
  .ico.good { background: color-mix(in srgb, var(--primary-color) 14%, transparent); color: var(--primary-color); } .ico.bad { background: color-mix(in srgb, var(--error-color, #db4437) 14%, transparent); color: var(--error-color, #db4437); }
  .what { overflow-wrap: anywhere; } .what small { display: block; color: var(--mut); font-size: 12.5px; }
  .chip { font-size: 12px; color: var(--mut); padding: 3px 10px; border-radius: 10px; background: var(--soft); }
  .empty { padding: 48px 20px; text-align: center; color: var(--mut); } .more { display: flex; justify-content: center; padding: 20px; }
  :host([narrow]) .wrap { padding: 16px 12px 40px; } :host([narrow]) .filters { grid-template-columns: 1fr 1fr; gap: 10px; }
  :host([narrow]) .btn.toggle { display: inline-flex; } :host([narrow]) .filters:not(.open) label:not([data-field=text]) { display: none; } :host([narrow]) .filters [data-field=text] { grid-column: 1 / -1; }
  :host([narrow]) .head .btn { width: 38px; padding: 0; justify-content: center; } :host([narrow]) .head .btn span { display: none; } :host([narrow]) .head { flex-wrap: nowrap; } :host([narrow]) .head > div { min-width: 0; }
  :host([narrow]) .row { grid-template-columns: 34px minmax(0, 1fr) auto; padding: 10px 12px; } :host([narrow]) .row time { grid-column: 3; grid-row: 1; } :host([narrow]) .row .ico { grid-column: 1; grid-row: 1; }
  :host([narrow]) .row .what { grid-column: 2; grid-row: 1; } :host([narrow]) .chip { display: none; }
`;

class CloudlessLog extends HTMLElement {
  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    this.f = {};
    this._blocks = new Map(); // domain → { entries, more, error }
    this._meta = {}; // domain → names for the filters
    root.addEventListener("click", (ev) => this._click(ev.target.closest("button")));
    root.addEventListener("change", (ev) => ev.target.dataset.f && ev.target.dataset.f !== "text" && this._set(ev.target.dataset.f, ev.target.value));
    root.addEventListener("input", (ev) => {
      if (ev.target.dataset.f !== "text") return;
      const { value } = ev.target;
      clearTimeout(this._typing);
      this._typing = setTimeout(() => this._set("text", value.trim()), 300);
    });
  }

  connectedCallback() {
    this._read(new URLSearchParams(window.location.search));
  }

  disconnectedCallback() {
    clearTimeout(this._typing);
  }

  /** Someone came here again: with filters in the address those count, else the last ones. */
  openAt(q) {
    if (!this._read(q)) this._address();
    if (this._hass) this._load(true);
  }

  set hass(hass) {
    const old = this._hass;
    this._hass = hass;
    if (!old || old.language !== hass.language) {
      this._render();
      this._load(true);
    } else if (old.panels !== hass.panels) this._load(true);
    this._sync();
  }

  get hass() {
    return this._hass;
  }

  set narrow(value) {
    this._narrow = value;
    this.toggleAttribute("narrow", !!value);
    this._sync();
  }

  get t() {
    return (this._hass?.language || "en").startsWith("de") ? T.de : T.en;
  }

  /** The building blocks that keep a log: domain → name and command. */
  get sources() {
    const found = Object.values(this._hass?.panels || {})
      .map((p) => p.config?.cloudless)
      .filter((c) => c?.log);
    return new Map(found.sort((a, b) => a.order - b.order).map((c) => [c.log.split("/")[0], c]));
  }

  // Filters

  _read(q) {
    const given = FILTERS.filter((k) => q.get(k));
    if (!given.length) return false;
    this.f = Object.fromEntries(given.map((k) => [k, q.get(k)]));
    for (const k of ["start", "end"]) if (this.f[k] && !/^\d{4}-\d\d-\d\d$/.test(this.f[k])) delete this.f[k];
    if ((this.f.start || this.f.end) && !this.f.range) this.f.range = "custom";
    const search = this.shadowRoot.querySelector('[data-f="text"]');
    if (search) search.value = this.f.text || "";
    return true;
  }

  _address() {
    if (!window.location.pathname.startsWith(PATH)) return;
    const query = new URLSearchParams(FILTERS.filter((k) => this.f[k]).map((k) => [k, this.f[k]])).toString();
    window.history.replaceState(window.history.state, "", `${PATH}${query ? `?${query}` : ""}`);
  }

  _set(key, value) {
    if ((this.f[key] || "") === value) return;
    if (value) this.f[key] = value;
    else delete this.f[key];
    // Kinds, devices and rhythms belong to one building block.
    if (key === "block" && value) for (const k of ["kind", "item"]) if (this.f[k] && !this.f[k].startsWith(`${value}:`)) delete this.f[k];
    if (key === "range" && value !== "custom") for (const k of ["start", "end"]) delete this.f[k];
    this._address();
    this._load(true);
  }

  _day(offset = 0) {
    // "Today" is the day at home, wherever the browser is.
    const day = new Date(`${this._dayOf(new Date())}T12:00:00Z`);
    day.setUTCDate(day.getUTCDate() + offset);
    return day.toISOString().slice(0, 10);
  }

  _dayOf(moment) {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en", { timeZone: this._hass.config?.time_zone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(moment).map((x) => [x.type, x.value]));
    return `${p.year}-${p.month}-${p.day}`;
  }

  /** What to ask a building block for, or null if the filters leave it out. */
  _query(domain) {
    const { block, range } = this.f;
    if (block && block !== domain) return null;
    const query = { language: this._hass.language || "en" };
    for (const key of ["kind", "item"]) {
      if (!this.f[key]) continue;
      const [owner, ...value] = this.f[key].split(":");
      if (owner !== domain) return null;
      query[key] = value.join(":");
    }
    for (const key of ["person", "area", "text"]) if (this.f[key]) query[key] = this.f[key];
    if (range === "today") query.start = this._day();
    else if (range === "7" || range === "30") query.start = this._day(1 - Number(range));
    else for (const key of ["start", "end"]) if (this.f[key]) query[key] = this.f[key];
    return query;
  }

  // Loading

  async _load(reset) {
    if (!this._hass || (!reset && this._loading)) return;
    const token = reset ? {} : this._token;
    this._token = token;
    const { sources } = this;
    const wanted = new Map();
    for (const [domain, source] of sources) {
      const query = this._query(domain);
      const known = reset ? null : this._blocks.get(domain);
      if (reset) wanted.set(domain, { source, query });
      else if (query && known?.more && this._last(known) === this._horizon()) wanted.set(domain, { source, query: { ...query, before: known.entries.at(-1).n } });
    }
    this._loading = true;
    this._list();
    const pages = await Promise.all(
      [...wanted].map(async ([domain, { source, query }]) => {
        // Its names are needed for the filters even if the filters leave it out.
        const ask = query || { language: this._hass.language || "en", limit: 1 };
        if (!query && this._meta[domain]) return [domain, null];
        try {
          const page = await this._hass.callWS({ type: source.log, limit: PAGE, ...ask });
          if (page.filters) this._meta[domain] = page.filters;
          return [domain, query ? page : null];
        } catch (err) {
          return [domain, query ? { entries: [], more: false, error: err || {} } : null];
        }
      }),
    );
    if (token !== this._token) return;
    if (reset) this._blocks = new Map();
    for (const [domain, page] of pages) {
      if (!page) continue;
      const before = this._blocks.get(domain)?.entries || [];
      this._blocks.set(domain, { entries: [...before, ...page.entries], more: page.more && page.entries.length > 0, error: page.error });
    }
    this._loading = false;
    this._ready = true;
    this._options();
    this._list();
  }

  _last(block) {
    return Date.parse(block.entries.at(-1)?.ts);
  }

  /** Down to here the entries of all building blocks are complete. */
  _horizon() {
    return Math.max(-Infinity, ...[...this._blocks.values()].filter((b) => b.more).map((b) => this._last(b)));
  }

  _merged(blocks) {
    const horizon = this._horizon();
    return [...blocks]
      .flatMap(([domain, { entries }]) => entries.map((e) => ({ ...e, domain, time: Date.parse(e.ts) })))
      .filter((e) => e.time >= horizon)
      .sort((a, b) => b.time - a.time || (a.domain === b.domain ? b.n - a.n : 0));
  }

  // Export

  async _export() {
    if (this._exporting) return;
    const { t } = this;
    this._exporting = true;
    this._exportError = false;
    this._buttons();
    try {
      const rows = [];
      for (const [domain, source] of this.sources) {
        const query = this._query(domain);
        // What is hidden on the page stays out of the file as well.
        if (!query || this._blocks.get(domain)?.error) continue;
        let before = null;
        for (let more = true; more; ) {
          const page = await this._hass.callWS({ type: source.log, limit: 1000, ...query, ...(before === null ? {} : { before }) });
          rows.push(...page.entries.map((e) => ({ ...e, domain, time: Date.parse(e.ts) })));
          more = page.more && page.entries.length > 0;
          before = page.entries.at(-1)?.n;
        }
      }
      rows.sort((a, b) => b.time - a.time);
      // A leading = + - @ would make a spreadsheet take the text for a formula.
      const cell = (v) => `"${String(v ?? "").replace(/^[=+\-@\t\r]/, "'$&").replaceAll('"', '""')}"`;
      const stamp = new Intl.DateTimeFormat("sv", { timeZone: this._hass.config?.time_zone, dateStyle: "short", timeStyle: "medium" });
      const lines = rows.map((e) => [stamp.format(e.time), this.sources.get(e.domain)?.name, this._kind(e), e.text, e.note]);
      const csv = [t.columns, ...lines].map((r) => r.map(cell).join(t.separator)).join("\r\n");
      const url = URL.createObjectURL(new Blob([`\ufeff${csv}\r\n`], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `${t.file}-${this._day()}.csv`;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (_err) {
      this._exportError = true;
    }
    this._exporting = false;
    this._buttons();
    this._list();
  }

  _kind(e) {
    return this._meta[e.domain]?.kinds?.[e.kind] || e.kind;
  }

  _click(el) {
    const act = el?.dataset.act;
    if (act === "more") this._load(false);
    else if (act === "refresh") this._load(true);
    else if (act === "export") this._export();
    else if (act === "pin") window.cloudlessWho.unlock().then((ok) => ok && this._load(true));
    else if (act === "toggle") {
      this._open = !this._open;
      this.shadowRoot.querySelector(".filters").classList.toggle("open", this._open);
      el.setAttribute("aria-expanded", this._open);
    } else if (act === "reset") {
      this.f = {};
      clearTimeout(this._typing);
      this.shadowRoot.querySelector('[data-f="text"]').value = "";
      this._address();
      this._load(true);
    }
  }

  // Drawing

  _render() {
    const { t } = this;
    const field = (key, control) => `<label data-field="${key}"><span>${esc(t[key] || "")}</span>${control}</label>`;
    const select = (key) => field(key, `<select data-f="${key}"></select>`);
    this.shadowRoot.innerHTML = `<style>${CSS}</style>
      <div class="toolbar">${customElements.get("ha-menu-button") ? "<ha-menu-button></ha-menu-button>" : ""}<cloudless-bar current="log"></cloudless-bar></div>
      <div class="scroller"><div class="wrap">
        <div class="head"><div><h2>${esc(t.title)}</h2><p>${esc(t.intro)}</p></div>
          <button class="btn" data-act="refresh" title="${esc(t.refresh)}" aria-label="${esc(t.refresh)}">${ico("mdi:refresh")}<span>${esc(t.refresh)}</span></button><button class="btn" data-act="export"></button></div>
        <div class="filters ${this._open ? "open" : ""}">${field("text", `<input type="search" data-f="text" placeholder="${esc(t.searchHint)}" value="${esc(this.f.text || "")}">`)}
          ${["block", "kind", "person", "area", "item", "range"].map(select).join("")}
          ${field("start", '<input type="date" data-f="start">')}${field("end", '<input type="date" data-f="end">')}</div>
        <div class="bar"><button class="btn toggle" data-act="toggle" aria-expanded="${!!this._open}"></button><button class="btn link" data-act="reset" hidden>${esc(t.reset)}</button></div>
        <div class="list" aria-live="polite"></div></div></div>`;
    this._options();
    this._buttons();
    this._sync();
  }

  _sync() {
    const menu = this.shadowRoot.querySelector("ha-menu-button");
    if (menu) Object.assign(menu, { hass: this._hass, narrow: this._narrow });
    const bar = this.shadowRoot.querySelector("cloudless-bar");
    if (bar && this._hass) bar.hass = this._hass;
  }

  _buttons() {
    const el = this.shadowRoot.querySelector('[data-act="export"]');
    if (!el) return;
    el.disabled = !!this._exporting;
    const label = this._exporting ? this.t.exporting : this.t.export;
    el.title = label;
    el.setAttribute("aria-label", label);
    el.innerHTML = `${ico("mdi:download")}<span>${esc(label)}</span>`;
  }

  _options() {
    const { t, sources, f } = this;
    const root = this.shadowRoot;
    const byName = (a, b) => a[1].localeCompare(b[1], this._hass.language);
    const metas = [...sources].filter(([d]) => this._meta[d]).map(([d, s]) => ({ domain: d, name: s.name, ...this._meta[d] }));
    const inBlock = metas.filter((m) => !f.block || m.domain === f.block);
    const shared = (key) => Object.entries(Object.assign({}, ...metas.map((m) => m[key] || {}))).sort(byName);
    const groups = (key, label) =>
      inBlock.map((m) => [label(m), Object.entries(m[key] || {}).map(([id, name]) => [`${m.domain}:${id}`, name])]).filter(([, list]) => list.length);
    const option = ([value, name]) => `<option value="${esc(value)}">${esc(name)}</option>`;
    const fill = (key, groupsOrList, grouped) => {
      const label = root.querySelector(`[data-field="${key}"]`);
      const el = label.querySelector("select");
      const values = grouped ? groupsOrList.flatMap(([, list]) => list) : groupsOrList;
      const value = f[key] || "";
      // A filter from the address may name something that is gone; it still counts and can be taken away.
      const lost = value && !values.some(([v]) => v === value) ? option([value, value.split(":").pop()]) : "";
      const html = `${key === "range" ? "" : option(["", t.all])}${lost}${grouped ? groupsOrList.map(([name, list]) => `<optgroup label="${esc(name)}">${list.map(option).join("")}</optgroup>`).join("") : values.map(option).join("")}`;
      if (el._html !== html) el.innerHTML = el._html = html;
      el.value = value;
      el.classList.toggle("set", !!value);
      label.hidden = !values.length && !value;
    };
    fill("block", [...sources].map(([d, s]) => [d, s.name]));
    fill("kind", groups("kinds", (m) => m.name), true);
    fill("person", shared("persons"));
    fill("area", shared("areas"));
    fill("item", groups("items", (m) => m.item), true);
    root.querySelector('[data-field="item"] span').textContent = [...new Set(inBlock.filter((m) => Object.keys(m.items || {}).length).map((m) => m.item))].join(" / ");
    fill("range", ["", "today", "7", "30", "custom"].map((k) => [k, t.ranges[k]]));
    for (const key of ["start", "end"]) {
      const label = root.querySelector(`[data-field="${key}"]`);
      label.hidden = f.range !== "custom";
      label.querySelector("input").value = f[key] || "";
    }
    root.querySelector('[data-f="text"]').classList.toggle("set", !!f.text);
    // On a phone the filters are folded away, so the button tells how many count.
    const count = FILTERS.filter((k) => f[k] && !["text", "start", "end"].includes(k)).length;
    root.querySelector('[data-act="toggle"]').innerHTML = `${ico("mdi:filter-variant")}${esc(t.filters)}${count ? ` (${count})` : ""}`;
    root.querySelector('[data-act="reset"]').hidden = !FILTERS.some((k) => f[k]);
  }

  _notices() {
    const { t, sources } = this;
    const notices = [];
    for (const [domain, { error }] of this._blocks) {
      if (!error) continue;
      const code = String(error.code || "");
      const pin = code.endsWith("_pin_required");
      const kind = pin ? "pin" : code.endsWith("unauthorized") ? "hidden" : "failed";
      const button = pin && window.cloudlessWho?.unlock ? `<button class="btn" data-act="pin">${esc(t.enterPin)}</button>` : kind === "failed" ? `<button class="btn" data-act="refresh">${esc(t.retry)}</button>` : "";
      notices.push(`<div class="notice" role="status"><span>${esc(t[kind].replaceAll("{name}", sources.get(domain)?.name || domain))}</span>${button}</div>`);
    }
    if (this._exportError) notices.push(`<div class="notice" role="alert"><span>${esc(t.exportFailed)}</span></div>`);
    return notices.join("");
  }

  _list() {
    const list = this.shadowRoot.querySelector(".list");
    if (!list) return;
    const { t, sources } = this;
    this._watch?.disconnect();
    if (!this._ready) {
      list.innerHTML = `<div class="empty">${esc(t.loading)}</div>`;
      return;
    }
    const lang = this._hass.language || "en";
    const zone = this._hass.config?.time_zone;
    const clock = this._hass.locale?.time_format;
    const time = new Intl.DateTimeFormat(lang, { timeZone: zone, hour: "2-digit", minute: "2-digit", ...(clock === "12" || clock === "24" ? { hour12: clock === "12" } : {}) });
    const [today, yesterday] = [this._day(), this._day(-1)];
    const heading = (day) => {
      if (day === today) return t.today;
      if (day === yesterday) return t.yesterday;
      return new Intl.DateTimeFormat(lang, { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }) }).format(new Date(`${day}T12:00:00Z`));
    };
    const days = new Map();
    for (const e of this._merged(this._blocks)) {
      const day = this._dayOf(e.time);
      if (!days.has(day)) days.set(day, []);
      const kind = this._kind(e);
      const chip = sources.size > 1 ? `<span class="chip">${esc(sources.get(e.domain)?.name)}</span>` : "";
      days.get(day).push(`<div class="row"><time datetime="${esc(e.ts)}">${esc(time.format(e.time))}</time><span class="ico ${e.tone === "good" || e.tone === "bad" ? e.tone : ""}" title="${esc(kind)}">${ico(e.icon || "mdi:information-outline")}</span>
        <span class="what">${esc(e.text)}${e.note ? `<small>${esc(e.note)}</small>` : ""}</span>${chip}</div>`);
    }
    const more = [...this._blocks.values()].some((b) => b.more);
    const notices = this._notices();
    let body = [...days].map(([day, rows]) => `<h3>${esc(heading(day))}</h3><div class="card">${rows.join("")}</div>`).join("");
    if (!body && this._loading) body = `<div class="empty">${esc(t.loading)}</div>`;
    else if (!body && !notices) body = `<div class="empty">${esc(FILTERS.some((k) => this.f[k]) ? t.noMatch : t.empty)}</div>`;
    list.innerHTML = `${notices}${body}${more ? `<div class="more"><button class="btn" data-act="more" ${this._loading ? "disabled" : ""}>${esc(this._loading ? t.loading : t.more)}</button></div>` : ""}`;
    const button = list.querySelector('[data-act="more"]');
    if (button && !this._loading) {
      this._watch = new IntersectionObserver((seen) => seen.some((x) => x.isIntersecting) && this._load(false), { root: this.shadowRoot.querySelector(".scroller"), rootMargin: "300px" });
      this._watch.observe(button);
    }
  }
}

if (!customElements.get("cloudless-log")) customElements.define("cloudless-log", CloudlessLog);
