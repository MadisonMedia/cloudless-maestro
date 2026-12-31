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

  const SUN =
    "M12,7A5,5 0 0,1 17,12A5,5 0 0,1 12,17A5,5 0 0,1 7,12A5,5 0 0,1 12,7M12,9A3,3 0 0,0 9,12A3,3 0 0,0 12,15A3,3 0 0,0 15,12A3,3 0 0,0 12,9M12,2L14.39,5.42C13.65,5.15 12.84,5 12,5C11.16,5 10.35,5.15 9.61,5.42L12,2M3.34,7L7.5,6.65C6.9,7.16 6.36,7.78 5.94,8.5C5.5,9.24 5.25,10 5.11,10.79L3.34,7M3.36,17L5.12,13.23C5.26,14 5.53,14.78 5.95,15.5C6.37,16.24 6.91,16.86 7.5,17.37L3.36,17M20.65,7L18.88,10.79C18.74,10 18.47,9.23 18.05,8.5C17.63,7.78 17.1,7.15 16.5,6.64L20.65,7M20.64,17L16.5,17.36C17.09,16.85 17.62,16.22 18.04,15.5C18.46,14.77 18.73,14 18.87,13.21L20.64,17M12,22L9.59,18.56C10.33,18.83 11.14,19 12,19C12.82,19 13.63,18.83 14.37,18.56L12,22Z";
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
    const entry = { path: "/cloudless?historyBack=1", name: "Cloudless", description, iconPath: SUN, iconColor: "#E8A33D", core: true };
    const out = [...pages.slice(0, at + 1), entry, ...pages.slice(at + 1)];
    known.set(pages, { description, pages: out });
    return out;
  }

  customElements
    .whenDefined("ha-config-navigation")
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
