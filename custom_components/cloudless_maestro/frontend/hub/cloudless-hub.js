// The shared page /cloudless: it shows the pages of all Cloudless building blocks that take part.
// <cloudless-bar current="cloudless-who"> is the header those pages carry, there and at their own address.
// The same file is part of every Cloudless building block with a page on /cloudless.

const HUB = "/cloudless";
const LAST = "cloudless-hub-page";
const LOG_FILE = `${new URL("cloudless-log.js", import.meta.url).href}${new URL(import.meta.url).search}`;
// The icon for the entry in the sidebar, which can be turned on here.
import(`${new URL("cloudless-icon.js", import.meta.url).href}${new URL(import.meta.url).search}`).catch(() => {});

// The building blocks that can take part. Those that are not there yet are gray in the header and say what they add.
const CATALOG = [
  {
    key: "cloudless-who", domain: "cloudless_who", name: "Who", icon: "mdi:account-switch", logo: "who.svg", order: 10,
    de: {
      lead: "Personen, Rechte und Räume für dein Zuhause.",
      points: ["Personen mit eigenem Bild und auf Wunsch einer PIN", "Rechte je Person und Funktion: erlaubt, mit PIN oder gesperrt", "Schneller Wechsel der Person an jedem Dashboard", "Mit Maestro: Räume folgen dem Rhythmus der Person, der sie zugeordnet sind"],
    },
    en: {
      lead: "Persons, rights and rooms for your home.",
      points: ["Persons with their own picture and, if wanted, a PIN", "Rights per person and function: allowed, with PIN or blocked", "A quick switch of person at each dashboard", "With Maestro: rooms follow the rhythm of the person they are assigned to"],
    },
  },
  {
    key: "cloudless-maestro", domain: "cloudless_maestro", name: "Maestro", icon: "mdi:metronome", logo: "maestro.svg", order: 20,
    de: {
      lead: "Dein Tag in Phasen, vom Wecker bis zur Schlafenszeit.",
      points: ["Phasen wie Morgen, Abend oder Party, die deine Automationen nutzen können", "Tagesabläufe, Wochenplan und Kalender für jede Person", "Eine Karte mit Uhr, aktueller Phase und dem ganzen Tag", "Mit Who: Jeder Raum zeigt die Phase der Person, der er zugeordnet ist"],
    },
    en: {
      lead: "Your day in phases, from the alarm to bedtime.",
      points: ["Phases such as morning, evening or party for your automations to use", "Routines, a week plan and a calendar for every person", "A card with a clock, the current phase and the whole day", "With Who: every room shows the phase of the person it is assigned to"],
    },
  },
];

const T = {
  de: {
    log: "Protokoll", missing: "nicht eingerichtet", checking: "Einen Moment …",
    notInstalled: "{name} ist nicht installiert.", notSetUp: "{name} ist installiert, aber noch nicht eingerichtet.",
    notJoined: "{name} ist eingerichtet, zeigt hier aber noch keine Seite. Vielleicht ist die Version zu alt oder {name} konnte nicht starten.",
    install: "Im Marketplace installieren", installHacs: "In HACS installieren", installHelp: "Dort siehst du Version und Hinweise und lädst {name} herunter. Danach Home Assistant neu starten und hier einrichten.",
    setUp: "Einrichten", check: "Integration ansehen", github: "Auf GitHub ansehen",
    back: "Zurück", pages: "Cloudless-Bereiche", settings: "Einträge für Cloudless", close: "Schließen",
    entry: "In den Einstellungen von Home Assistant",
    entryHelp: "Zeigt „Cloudless“ in der Liste unter Einstellungen. Home Assistant sieht das nicht offiziell vor, nach einem Update kann der Eintrag fehlen.",
    sidebar: "In der Seitenleiste", sidebarHelp: "Ein gemeinsamer Eintrag „Cloudless“ für alle Bereiche.",
    always: "Immer erreichbar: Einstellungen → Geräte & Dienste, dort das Zahnrad beim jeweiligen Baustein.",
    error: "Das hat nicht geklappt.", unsaved: "Nicht gespeicherte Änderungen gehen verloren. Trotzdem wechseln?",
    empty: "Kein Cloudless-Baustein ist eingerichtet.", failed: "Die Seite konnte nicht geladen werden.",
  },
  en: {
    log: "Log", missing: "not set up", checking: "One moment …",
    notInstalled: "{name} is not installed.", notSetUp: "{name} is installed but not set up yet.",
    notJoined: "{name} is set up but shows no page here. Its version may be too old, or {name} could not start.",
    install: "Install from the Marketplace", installHacs: "Install from HACS", installHelp: "There you see the version and notes and download {name}. Then restart Home Assistant and set it up here.",
    setUp: "Set up", check: "View integration", github: "View on GitHub",
    back: "Back", pages: "Cloudless sections", settings: "Entries for Cloudless", close: "Close",
    entry: "In the settings of Home Assistant",
    entryHelp: "Shows “Cloudless” in the list under Settings. Home Assistant has no official way for this, so the entry may be missing after an update.",
    sidebar: "In the sidebar", sidebarHelp: "One shared entry “Cloudless” for all sections.",
    always: "Always within reach: Settings → Devices & services, with the gear of each building block.",
    error: "That did not work.", unsaved: "Unsaved changes will be lost. Switch anyway?",
    empty: "No Cloudless building block is set up.", failed: "The page could not be loaded.",
  },
};
const tr = (hass) => ((hass?.language || hass?.locale?.language || "en").startsWith("de") ? T.de : T.en);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const icon = (path) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"></path></svg>`;

const picture = (file, size, cls = "") => `<img ${cls && `class="${cls}"`} src="${esc(new URL(file, import.meta.url).href + new URL(import.meta.url).search)}" width="${size}" height="${size}" alt="">`;
/** The logo of a section, or its icon as long as there is no logo here. */
const symbol = (page, size) => (page.logo ? picture(page.logo, size) : customElements.get("ha-icon") ? `<ha-icon icon="${esc(page.icon)}"></ha-icon>` : "");

/** All sections for the header; `panel` is missing for building blocks that are not there. */
const pagesOf = (hass) => {
  const pages = new Map(CATALOG.map((c) => [c.key, { ...c }]));
  for (const [key, panel] of Object.entries(hass?.panels || {}))
    if (panel.config?.cloudless) pages.set(key, { ...pages.get(key), key, panel, ...panel.config.cloudless });
  // The shared log, as soon as one building block keeps one.
  if ([...pages.values()].some((p) => p.log))
    pages.set("log", { key: "log", name: tr(hass).log, icon: "mdi:text-box-search-outline", order: 1000, panel: { config: { _panel_custom: { name: "cloudless-log", module_url: LOG_FILE } } } });
  return [...pages.values()].sort((a, b) => a.order - b.order);
};

const inHub = () => window.location.pathname === HUB || window.location.pathname.startsWith(`${HUB}/`);

const go = (path) => {
  window.history.pushState(null, "", path);
  window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
};

/** Open a page on /cloudless, e.g. open("cloudless-who", "tab=rooms") or open("log", "person=…"). Asks first if `from` would lose changes. */
function open(key, query = "", from = null) {
  const inside = inHub();
  if (!inside && from?.dirty && !window.confirm(tr(from.hass).unsaved)) return false;
  const path = `${HUB}/${key}${query ? `?${query}` : ""}`;
  // On the shared page "back" leads out of it, not through every section.
  window.history[inside ? "replaceState" : "pushState"](inside ? window.history.state : null, "", path);
  window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: inside } }));
  return true;
}
window.cloudlessHub = { open, pages: pagesOf };

const cameFrom = () => {
  const q = new URLSearchParams(window.location.search);
  return q.has("historyBack") || q.has("config_entry");
};

class CloudlessBar extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" }).addEventListener("click", (ev) => {
      const el = ev.target.closest("button");
      if (!el) return;
      if (el.dataset.back !== undefined) window.history.back();
      else if (el.dataset.settings !== undefined) showSettings(this._hass);
      else if (el.dataset.key !== this.getAttribute("current")) open(el.dataset.key, "", this.getRootNode().host);
    });
  }

  set hass(hass) {
    const first = !this._hass || this._hass.panels !== hass?.panels || this._hass.language !== hass?.language;
    this._hass = hass;
    if (first) this._render();
  }

  get hass() {
    return this._hass;
  }

  _render() {
    const t = tr(this._hass);
    const current = this.getAttribute("current");
    const pages = pagesOf(this._hass);
    const hub = this.getRootNode().host?.getRootNode?.().host;
    const back = hub instanceof CloudlessHubPanel ? hub.back : cameFrom();
    const pills = pages
      .map((p) => {
        const on = p.key === current;
        const label = p.panel ? p.name : `${p.name} (${t.missing})`;
        return `<button class="pill ${on ? "on" : ""} ${p.panel ? "" : "off"}" data-key="${esc(p.key)}" ${on ? 'aria-current="page"' : ""} title="${esc(label)}" aria-label="${esc(label)}">${symbol(p, 22)}<span>${esc(p.name)}</span></button>`;
      })
      .join("");
    this.shadowRoot.innerHTML = `<style>
      :host { flex: 1; min-width: 0; display: flex; align-items: center; gap: 4px; container-type: inline-size; }
      button { font: inherit; color: inherit; border: 0; background: transparent; cursor: pointer; flex: none; -webkit-tap-highlight-color: transparent; }
      button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: -2px; }
      .round { width: 40px; height: 40px; border-radius: 50%; display: flex; align-items: center; justify-content: center; opacity: .75; }
      .round:hover { background: color-mix(in srgb, currentColor 10%, transparent); opacity: 1; }
      nav { display: flex; gap: 2px; overflow-x: auto; scrollbar-width: none; margin-left: 4px; min-width: 0; }
      nav::-webkit-scrollbar { display: none; }
      .pill { height: 40px; border-radius: 20px; padding: 0 16px 0 12px; display: flex; align-items: center; gap: 8px; font-size: 16px; opacity: .7; --mdc-icon-size: 20px; }
      .pill:hover { opacity: 1; }
      .pill.on { opacity: 1; font-weight: 500; background: color-mix(in srgb, currentColor 10%, transparent); }
      .pill.off:not(.on) { opacity: .38; } .pill.off:not(.on):hover { opacity: .6; }
      img { display: block; flex: none; } .brand { margin: 0 6px 0 8px; }
      @container (max-width: 520px) { .brand { display: none; } }
      @container (max-width: 420px) { .pill:not(.on) span { display: none; } .pill:not(.on) { padding: 0 10px; } .pill { font-size: 15px; } }
      </style>
      ${back ? `<button class="round" data-back aria-label="${t.back}" title="${t.back}">${icon("M19 12H5M11 6l-6 6 6 6")}</button>` : ""}
      ${picture("cloudless.svg", 28, "brand")}
      <nav aria-label="${t.pages}">${pills}</nav>
      <button class="round" data-settings aria-label="${t.settings}" title="${t.settings}">${icon("M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4")}</button>`;
  }
}

/** The dialog that decides where Cloudless shows up. It lives outside the pages, which render anew at any time. */
async function showSettings(hass) {
  if (!hass || document.querySelector("cloudless-hub-settings")) return;
  const t = tr(hass);
  const host = document.createElement("cloudless-hub-settings");
  const root = host.attachShadow({ mode: "open" });
  const row = (key, title, help) => `<label><span><b>${title}</b><small>${help}</small></span><input type="checkbox" role="switch" data-key="${key}" disabled></label>`;
  root.innerHTML = `<style>
    dialog { border: 0; padding: 24px; border-radius: 24px; width: min(480px, calc(100vw - 32px)); box-sizing: border-box; color: var(--primary-text-color); background: var(--card-background-color, #fff);
      font-family: var(--ha-font-family-body, Roboto, system-ui, sans-serif); box-shadow: 0 24px 60px rgba(0,0,0,.35); }
    dialog::backdrop { background: rgba(0,0,0,.45); }
    h3 { margin: 0 0 8px; font-size: 20px; font-weight: 500; }
    label { display: flex; align-items: center; gap: 16px; padding: 14px 0; border-bottom: 1px solid var(--divider-color); cursor: pointer; }
    label span { flex: 1; } b { display: block; font-weight: 500; font-size: 15px; }
    small, p { font-size: 13px; line-height: 1.45; color: var(--secondary-text-color); } small { display: block; margin-top: 3px; } p { margin: 14px 0 0; } .err { color: var(--error-color, #db4437); }
    input { appearance: none; -webkit-appearance: none; flex: none; width: 44px; height: 26px; border-radius: 13px; margin: 0; background: var(--divider-color); position: relative; transition: background .15s; cursor: pointer; }
    input::before { content: ""; position: absolute; width: 20px; height: 20px; border-radius: 50%; left: 3px; top: 3px; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.35); transition: transform .15s; }
    input:checked { background: var(--primary-color); } input:checked::before { transform: translateX(18px); } input:disabled { opacity: .5; } input:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
    footer { display: flex; justify-content: flex-end; margin-top: 16px; }
    button { font: inherit; font-weight: 500; border: 0; border-radius: 20px; height: 40px; padding: 0 20px; cursor: pointer; color: var(--text-primary-color, #fff); background: var(--primary-color); }
    </style><dialog aria-label="${t.settings}"><h3>${t.settings}</h3>${row("settings_entry", t.entry, t.entryHelp)}${row("sidebar", t.sidebar, t.sidebarHelp)}
    <p>${t.always}</p><p class="err" role="alert" hidden></p><footer><button>${t.close}</button></footer></dialog>`;
  document.body.appendChild(host);
  const dialog = root.querySelector("dialog");
  const inputs = [...root.querySelectorAll("input")];
  const call = async (changes) => {
    inputs.forEach((i) => (i.disabled = true));
    const err = root.querySelector(".err");
    err.hidden = true;
    try {
      const now = await hass.callWS({ type: "cloudless_hub/settings", ...changes });
      inputs.forEach((i) => (i.checked = now[i.dataset.key]));
      // Takes effect at once on this device, elsewhere with the next reload.
      if (now.settings_entry) import(now.script).catch(() => {});
      if (window.cloudlessSettings) window.cloudlessSettings.enabled = now.settings_entry;
      inputs.forEach((i) => (i.disabled = false));
    } catch (e) {
      for (const i of inputs) if (changes && i.dataset.key in changes) i.checked = !changes[i.dataset.key];
      inputs.forEach((i) => (i.disabled = !changes));
      err.textContent = `${t.error} ${e?.message || ""}`;
      err.hidden = false;
    }
  };
  root.addEventListener("change", (ev) => call({ [ev.target.dataset.key]: ev.target.checked }));
  root.querySelector("button").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (ev) => ev.target === dialog && dialog.close());
  dialog.addEventListener("close", () => host.remove());
  dialog.showModal();
  call();
}

/** What a building block that is not there would add, and the next step to get it. */
class CloudlessInfo extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" }).addEventListener("click", (ev) => {
      const el = ev.target.closest("[data-go]");
      if (!el) return;
      ev.preventDefault();
      go(el.dataset.go);
    });
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first) this._check();
    this._sync();
  }

  get hass() {
    return this._hass;
  }

  set narrow(value) {
    this._narrow = value;
    this._sync();
  }

  /** Someone came back here, perhaps after the installation. */
  openAt() {
    this._check();
  }

  async _check() {
    const { domain } = this.page;
    this.state = this.state || null;
    this._render();
    try {
      await this._hass.callWS({ type: "manifest/get", integration: domain });
      const entries = await this._hass.callWS({ type: "config_entries/get", domain });
      this.state = entries.length ? "notJoined" : "notSetUp";
    } catch (_err) {
      this.state = "notInstalled";
    }
    this._render();
  }

  _action(t) {
    const { domain, key, name } = this.page;
    const button = (path, label) => `<a class="btn" href="${esc(path)}" data-go="${esc(path)}">${esc(label)}</a>`;
    if (this.state === "notSetUp") return button(`/config/integrations/dashboard/add?domain=${domain}`, t.setUp);
    if (this.state === "notJoined") return button(`/config/integrations/integration/${domain}`, t.check);
    const repo = `owner=MadisonMedia&repository=${key}&category=integration`;
    const panels = this._hass.panels || {};
    let main = "";
    if (panels.marketplace) main = button(`/marketplace/repository?${repo}`, t.install);
    else if (panels.hacs) main = button(`/hacs/_my_redirect/hacs_repository?${repo}`, t.installHacs);
    return `${main}<a class="btn plain" href="https://github.com/MadisonMedia/${esc(key)}" target="_blank" rel="noreferrer noopener">${esc(t.github)}</a>
      ${main ? `<p class="help">${esc(t.installHelp.replaceAll("{name}", name))}</p>` : ""}`;
  }

  _render() {
    const t = tr(this._hass);
    const text = this.page[t === T.de ? "de" : "en"];
    const ico = `<span class="ico">${symbol(this.page, 40)}</span>`;
    this.shadowRoot.innerHTML = `<style>
      :host { display: flex; flex-direction: column; height: 100%; background: var(--primary-background-color); color: var(--primary-text-color); font-family: var(--ha-font-family-body, Roboto, system-ui, sans-serif); }
      .toolbar { display: flex; align-items: center; gap: 4px; height: var(--header-height, 56px); padding: 0 12px; flex: none; box-sizing: border-box; background: var(--app-header-background-color, var(--primary-background-color));
        color: var(--app-header-text-color, var(--primary-text-color)); border-bottom: var(--app-header-border-bottom, 1px solid var(--divider-color)); }
      .scroller { flex: 1; overflow-y: auto; padding: 32px 16px; }
      .card { max-width: 560px; margin: 0 auto; box-sizing: border-box; padding: 32px; border-radius: 24px; border: 1px solid var(--divider-color); background: var(--ha-card-background, var(--card-background-color)); }
      .ico { display: inline-flex; padding: 14px; border-radius: 18px; background: color-mix(in srgb, var(--primary-text-color) 7%, transparent); color: var(--secondary-text-color); --mdc-icon-size: 28px; }
      h2 { margin: 18px 0 4px; font-size: 24px; font-weight: 500; } .lead { margin: 0; font-size: 16px; color: var(--secondary-text-color); }
      ul { margin: 20px 0; padding-left: 20px; line-height: 1.5; font-size: 15px; } li + li { margin-top: 6px; }
      .state { padding: 14px 16px; border-radius: 14px; font-size: 14.5px; line-height: 1.45; background: color-mix(in srgb, var(--primary-text-color) 6%, transparent); }
      .actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 18px; }
      .btn { display: inline-flex; align-items: center; height: 42px; padding: 0 20px; border-radius: 21px; font-size: 15px; font-weight: 500; text-decoration: none; background: var(--primary-color); color: var(--text-primary-color, #fff); }
      .btn.plain { background: transparent; color: var(--primary-color); } .btn:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
      .help { flex-basis: 100%; margin: 4px 0 0; font-size: 13px; line-height: 1.45; color: var(--secondary-text-color); }
      </style>
      <div class="toolbar">${customElements.get("ha-menu-button") ? "<ha-menu-button></ha-menu-button>" : ""}<cloudless-bar current="${esc(this.page.key)}"></cloudless-bar></div>
      <div class="scroller"><div class="card">${ico}<h2>${esc(this.page.name)}</h2><p class="lead">${esc(text.lead)}</p>
        <ul>${text.points.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
        <div class="state" role="status">${esc(this.state ? t[this.state].replaceAll("{name}", this.page.name) : t.checking)}</div>
        ${this.state ? `<div class="actions">${this._action(t)}</div>` : ""}</div></div>`;
    this._sync();
  }

  _sync() {
    const menu = this.shadowRoot.querySelector("ha-menu-button");
    if (menu) Object.assign(menu, { hass: this._hass, narrow: this._narrow });
    const bar = this.shadowRoot.querySelector("cloudless-bar");
    if (bar && this._hass) bar.hass = this._hass;
  }
}

class CloudlessHubPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" }).innerHTML = `<style>:host { display: block; height: 100%; } .page { height: 100%; } .page[hidden] { display: none; }
      .msg { padding: 60px 20px; text-align: center; color: var(--secondary-text-color); }</style>`;
    // Pages stay in place while another one shows, so unsaved changes survive.
    this._pages = new Map();
    this.back = cameFrom();
    this._moved = () => inHub() && this._show();
  }

  connectedCallback() {
    this.back = this.back || cameFrom();
    window.addEventListener("location-changed", this._moved);
    window.addEventListener("popstate", this._moved);
    this._show();
  }

  disconnectedCallback() {
    window.removeEventListener("location-changed", this._moved);
    window.removeEventListener("popstate", this._moved);
    this.back = false;
  }

  set hass(hass) {
    const first = !this._hass || this._hass.panels !== hass?.panels;
    this._hass = hass;
    for (const { el } of this._pages.values()) if (el) el.hass = hass;
    if (first) this._show(false);
  }

  get hass() {
    return this._hass;
  }

  set narrow(value) {
    this._narrow = value;
    for (const { el } of this._pages.values()) if (el) el.narrow = value;
  }

  get narrow() {
    return this._narrow;
  }

  set route(value) {
    this._route = value;
  }

  set panel(value) {
    this._panel = value;
  }

  /** Show the page of the address. `moved`: someone went there, so it also shows what the address asks for. */
  _show(moved = true) {
    if (!this._hass || !this.isConnected || !inHub()) return;
    const pages = pagesOf(this._hass);
    const find = (key) => pages.find((p) => p.key === key);
    let last = null;
    try {
      last = window.localStorage.getItem(LAST);
    } catch (_err) {
      last = null;
    }
    const page = find(window.location.pathname.split("/")[2]) || find(last) || pages.find((p) => p.panel);
    this.shadowRoot.querySelector(".msg")?.remove();
    if (!page) return this._message(tr(this._hass).empty);
    try {
      if (page.panel) window.localStorage.setItem(LAST, page.key);
    } catch (_err) {
      // private windows may refuse
    }
    for (const [key, { box }] of this._pages) box.hidden = key !== page.key;
    let open = this._pages.get(page.key);
    // It came or went since it was shown last.
    if (open && open.missing !== !page.panel) {
      open.box.remove();
      this._pages.delete(page.key);
      open = null;
    }
    const query = new URLSearchParams(window.location.search);
    if (!open) this._create(page);
    else if (moved) open.el?.openAt?.(query);
  }

  _message(text) {
    const msg = document.createElement("div");
    msg.className = "msg";
    msg.textContent = text;
    this.shadowRoot.append(msg);
  }

  async _create(page) {
    const box = document.createElement("div");
    box.className = "page";
    const slot = { box, el: null, missing: !page.panel };
    this._pages.set(page.key, slot);
    this.shadowRoot.append(box);
    if (!page.panel) {
      slot.el = document.createElement("cloudless-info");
      Object.assign(slot.el, { page, narrow: this._narrow });
      box.append(slot.el);
      slot.el.hass = this._hass;
      return;
    }
    const custom = page.panel.config._panel_custom;
    try {
      await import(custom.module_url);
      const el = document.createElement(custom.name);
      slot.el = el;
      el.narrow = this._narrow;
      el.route = { prefix: `${HUB}/${page.key}`, path: "" };
      el.panel = page.panel;
      box.append(el);
      el.hass = this._hass;
    } catch (_err) {
      this._pages.delete(page.key);
      box.remove();
      if (!this.shadowRoot.querySelector(".msg")) this._message(tr(this._hass).failed);
    }
  }
}

if (!customElements.get("cloudless-bar")) customElements.define("cloudless-bar", CloudlessBar);
if (!customElements.get("cloudless-info")) customElements.define("cloudless-info", CloudlessInfo);
if (!customElements.get("cloudless-hub-panel")) customElements.define("cloudless-hub-panel", CloudlessHubPanel);
