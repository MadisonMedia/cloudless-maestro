// The shared page /cloudless: it shows the pages of all Cloudless building blocks that take part.
// <cloudless-bar current="cloudless-who"> is the header those pages carry, there and at their own address.
// The same file is part of every Cloudless building block with a page on /cloudless.

const HUB = "/cloudless";
const LAST = "cloudless-hub-page";

const T = {
  de: {
    back: "Zurück", pages: "Cloudless-Bereiche", settings: "Einträge für Cloudless", close: "Schließen",
    entry: "In den Einstellungen von Home Assistant",
    entryHelp: "Zeigt „Cloudless“ in der Liste unter Einstellungen. Home Assistant sieht das nicht offiziell vor, nach einem Update kann der Eintrag fehlen.",
    sidebar: "In der Seitenleiste", sidebarHelp: "Ein gemeinsamer Eintrag „Cloudless“ für alle Bereiche.",
    always: "Immer erreichbar: Einstellungen → Geräte & Dienste, dort das Zahnrad beim jeweiligen Baustein.",
    error: "Das hat nicht geklappt.", unsaved: "Nicht gespeicherte Änderungen gehen verloren. Trotzdem wechseln?",
    empty: "Kein Cloudless-Baustein ist eingerichtet.", failed: "Die Seite konnte nicht geladen werden.",
  },
  en: {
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

const pagesOf = (hass) =>
  Object.entries(hass?.panels || {})
    .filter(([, p]) => p.config?.cloudless)
    .map(([key, panel]) => ({ key, panel, ...panel.config.cloudless }))
    .sort((a, b) => a.order - b.order);

const inHub = () => window.location.pathname === HUB || window.location.pathname.startsWith(`${HUB}/`);

/** Open a page on /cloudless, e.g. open("cloudless-who", "tab=rooms"). Asks first if `from` would lose changes. */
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
        const ico = customElements.get("ha-icon") ? `<ha-icon icon="${esc(p.icon)}"></ha-icon>` : "";
        return `<button class="pill ${on ? "on" : ""}" data-key="${esc(p.key)}" ${on ? 'aria-current="page"' : ""} title="${esc(p.name)}" aria-label="${esc(p.name)}">${ico}<span>${esc(p.name)}</span></button>`;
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
      @container (max-width: 420px) { .pill:not(.on) span { display: none; } .pill:not(.on) { padding: 0 10px; } .pill { font-size: 15px; } }
      </style>
      ${back ? `<button class="round" data-back aria-label="${t.back}" title="${t.back}">${icon("M19 12H5M11 6l-6 6 6 6")}</button>` : ""}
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
    if (first) this._show();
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

  _show() {
    if (!this._hass || !this.isConnected || !inHub()) return;
    const pages = pagesOf(this._hass);
    const find = (key) => pages.find((p) => p.key === key);
    let last = null;
    try {
      last = window.localStorage.getItem(LAST);
    } catch (_err) {
      last = null;
    }
    const page = find(window.location.pathname.split("/")[2]) || find(last) || pages[0];
    this.shadowRoot.querySelector(".msg")?.remove();
    if (!page) return this._message(tr(this._hass).empty);
    try {
      window.localStorage.setItem(LAST, page.key);
    } catch (_err) {
      // private windows may refuse
    }
    for (const [key, { box }] of this._pages) box.hidden = key !== page.key;
    const open = this._pages.get(page.key);
    const query = new URLSearchParams(window.location.search);
    if (open) open.el?.openAt?.(query);
    else this._create(page);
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
    const slot = { box, el: null };
    this._pages.set(page.key, slot);
    this.shadowRoot.append(box);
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
if (!customElements.get("cloudless-hub-panel")) customElements.define("cloudless-hub-panel", CloudlessHubPanel);
