// Adds "Cloudless" to the settings of Home Assistant, which has no official way for this.
// Whatever does not fit is left alone: then only the entry is missing, never a setting of Home Assistant.
// The same file is part of every Cloudless building block with a page on /cloudless.

(() => {
  if (window.cloudlessSettings) {
    window.cloudlessSettings.enabled = true;
    return;
  }
  const state = { enabled: true };
  window.cloudlessSettings = state;

  // The logo, the same script as for the sidebar.
  const icon = import(new URL("cloudless-icon.js", import.meta.url).href + new URL(import.meta.url).search).catch(() => {});
  // The same list in, the same list out, so the page does not render again and again.
  const known = new WeakMap();

  function names() {
    const panels = document.querySelector("home-assistant")?.hass?.panels;
    if (!panels?.cloudless) return null;
    return Object.values(panels)
      .map((p) => p.config?.cloudless)
      .filter(Boolean)
      .sort((a, b) => a.order - b.order)
      .map((c) => c.name)
      .join(", ");
  }

  function extend(pages) {
    if (!state.enabled || !Array.isArray(pages)) return pages;
    const at = pages.findIndex((p) => p?.path === "/config/integrations");
    if (at < 0 || pages.some((p) => p?.path?.startsWith("/cloudless"))) return pages;
    const description = names();
    if (!description) return pages;
    const before = known.get(pages);
    if (before?.description === description) return before.pages;
    const logo = window.cloudlessIcons?.get("cloudless");
    const entry = { path: "/cloudless?historyBack=1", name: "Cloudless", description, iconPath: logo?.path, iconSecondaryPath: logo?.secondaryPath, iconViewBox: logo?.viewBox, iconColor: "#1D2433", core: true };
    const out = [...pages.slice(0, at + 1), entry, ...pages.slice(at + 1)];
    known.set(pages, { description, pages: out });
    return out;
  }

  Promise.all([customElements.whenDefined("ha-config-navigation"), icon])
    .then(() => {
      let proto = customElements.get("ha-config-navigation").prototype;
      let prop;
      while (proto && !(prop = Object.getOwnPropertyDescriptor(proto, "pages"))) proto = Object.getPrototypeOf(proto);
      if (!prop?.set || !prop.configurable) return;
      Object.defineProperty(proto, "pages", {
        ...prop,
        set(pages) {
          let value = pages;
          try {
            value = extend(pages);
          } catch (_err) {
            value = pages;
          }
          prop.set.call(this, value);
        },
      });
    })
    .catch(() => {});
})();
