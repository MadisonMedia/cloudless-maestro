// The logo as an icon of Home Assistant, "cloudless:cloudless": in one color, the way Home Assistant draws icons,
// and as soon as the picture is there, in color on top of it.
// Apart from ICON, the same file is part of every Cloudless building block with an entry in the sidebar.
const ICON = {
  name: "cloudless",
  picture: "cloudless.svg",
  path: "M237.5 499.8L215.2 499.4L193.8 496.9L174.8 492.9L152.8 485.9L133.2 477.4L117.8 468.9L99.2 456.5L82.8 442.8L68.8 428.7L55.2 412.2L42.5 393.2L32.7 374.8L26.1 359.2L19.1 337.2L14.1 312.2L12.2 291.8L12.5 266.8L15.1 245.2L20.1 223.2L26.1 204.8L35.1 184.2L45.6 165.8L57.1 149.2L69.6 134.2L82.8 121.2L99.8 107.1L119.2 94.1L136.2 85.1L156.8 76.6L174.8 71L198.8 66.1L220.2 64.1L242.2 64.2L260.4 66.2L249.7 78.2L243.7 86.2L233.6 103.8L228.1 117.8L224.6 130.2L222.1 145.8L221.4 156.2L200.2 159.5L184.2 164.6L165.8 173.6L151.2 183.6L138.1 195.8L127.1 209.2L117.2 225.8L110.6 241.8L107.1 254.2L104.6 269.2L104 285.2L105.1 298.8L107.6 311.8L111.1 323.8L116 335.8L125.1 351.8L132.1 361.2L141.2 371.4L153.2 381.9L164.2 389.5L176.2 395.9L189.8 401.4L202.2 404.9L217.2 407.4L235.8 407.9L253.2 405.9L271.8 400.9L284.8 395.5L301.2 385.9L314.8 375.3L328.4 360.8L337.7 348.2L344.2 342L355.2 335.6L363.8 333L372.8 332.3L383.8 333.6L394.2 337.6L401.8 342.6L407.9 348.8L413.3 356.8L416.9 365.8L418.4 374.2L418.3 383.2L415.9 393.8L412.4 401.2L404.4 412.8L393.8 425.8L381 439.2L366.8 451.9L355.2 460.4L341.2 469.4L323.8 478.9L301.8 487.9L283.2 493.4L269.8 496.4L252.8 498.9Z",
  secondaryPath: "M359.7 261.8L340.2 261.9L329.8 260.4L319.8 258L309.8 254.4L300.2 249.9L283.8 238.9L275.9 231.8L268.6 223.8L263.1 216.2L258.2 208.2L253.6 198.8L250 188.8L247.6 179.2L246.1 169.2L245.5 158.2L246.1 147.2L247.6 137.2L250.1 127.8L254.1 116.8L258.6 107.8L269.1 92.2L276 84.8L283.2 78.1L291.2 72.2L301.2 66.2L311.2 61.6L319.8 58.6L329.8 56.1L340.2 54.6L349.8 54.3L362.8 55.1L373.8 57.1L382.2 59.5L393.8 64.2L401.2 68.1L415.8 78.1L423 84.8L429.9 92.2L435.8 100.2L441 108.8L445.9 119.2L448.9 127.8L451.4 137.2L452.9 146.8L453.5 158.2L452.9 169.2L449.4 187.2L445.9 197.2L441.3 207.2L435.9 216.2L430.4 223.8L423.2 231.6L415.2 238.9L398.8 249.9L381.2 257.4L369.2 260.4Z",
};

const shared = (window.cloudlessIcons ??= {});

if (!shared.add) {
  const icons = new Map();
  const waiting = new Map();
  const sheets = new Map();
  const ours = new WeakSet();
  let drawn = [];

  // Home Assistant asks here for icons that start with "cloudless:". Those of a script that is still loading come later.
  (window.customIcons ??= {}).cloudless = {
    getIcon: (name) =>
      icons.has(name)
        ? Promise.resolve(icons.get(name))
        : new Promise((resolve) => waiting.set(name, [...(waiting.get(name) || []), resolve])),
  };

  /** Put the picture over an icon that shows a logo, or take it away when it now shows something else. */
  const paint = (el) => {
    try {
      const sheet = sheets.get(el.path);
      const now = el.shadowRoot.adoptedStyleSheets;
      if (sheet ? now.includes(sheet) : !now.some((s) => ours.has(s))) return;
      el.shadowRoot.adoptedStyleSheets = [...now.filter((s) => !ours.has(s)), ...(sheet ? [sheet] : [])];
    } catch (_err) {
      // The icon stays in one color.
    }
  };

  const colorize = (path, url) => {
    const img = new Image();
    img.onload = () => {
      try {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(
          `:host { background-image: url("${url}"); background-position: center; background-size: contain; background-repeat: no-repeat; background-origin: content-box; } svg { visibility: hidden; }`,
        );
        ours.add(sheet);
        sheets.set(path, sheet);
        drawn = drawn.filter((ref) => ref.deref());
        drawn.forEach((ref) => paint(ref.deref()));
      } catch (_err) {
        // The icon stays in one color.
      }
    };
    img.src = url;
  };

  /** Entries of the sidebar that were drawn before "cloudless:" was known stay empty, so they ask again. */
  const askAgain = (name) => {
    const main = document.querySelector("home-assistant")?.shadowRoot?.querySelector("home-assistant-main");
    for (const el of main?.shadowRoot?.querySelector("ha-sidebar")?.shadowRoot?.querySelectorAll("ha-icon") || []) {
      if (el.icon !== `cloudless:${name}` || el.shadowRoot?.querySelector("ha-svg-icon")?.path) continue;
      el.icon = undefined;
      // Home Assistant remembers that it did not know the icon.
      el._legacy = false;
      el.updateComplete?.then(() => (el.icon = `cloudless:${name}`));
    }
  };

  shared.get = (name) => icons.get(name);
  shared.add = ({ name, path, secondaryPath }, url) => {
    if (icons.has(name)) return;
    const icon = { path, secondaryPath, viewBox: "0 0 512 512" };
    icons.set(name, icon);
    waiting.get(name)?.forEach((resolve) => resolve(icon));
    waiting.delete(name);
    colorize(path, url);
    askAgain(name);
  };

  customElements
    .whenDefined("ha-svg-icon")
    .then(() => {
      const proto = customElements.get("ha-svg-icon").prototype;
      const updated = proto.updated;
      proto.updated = function (...args) {
        updated?.apply(this, args);
        // Remembered only until the picture is there.
        if (!sheets.has(this.path) && [...icons.values()].some((i) => i.path === this.path)) drawn.push(new WeakRef(this));
        paint(this);
      };
    })
    .catch(() => {});
}

shared.add(ICON, new URL(ICON.picture, import.meta.url).href + new URL(import.meta.url).search);
