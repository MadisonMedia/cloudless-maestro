// Shared by the Maestro card and the Maestro page: colour styles and small helpers.

const D = "#15171C";
const W = "#FFFFFF";

export const COLOR_KEYS = [
  "indigo", "orange", "yellow", "cyan", "mint", "rose",
  "purple", "lavender", "magenta", "green", "blue", "gray",
];

export const COLOR_LABELS = {
  de: {
    indigo: "Indigo", orange: "Orange", yellow: "Gelb", cyan: "Himmelblau", mint: "Mint", rose: "Rosé",
    purple: "Violett", lavender: "Lavendel", magenta: "Magenta", green: "Grün", blue: "Blau", gray: "Grau",
  },
  en: {
    indigo: "Indigo", orange: "Orange", yellow: "Yellow", cyan: "Sky", mint: "Mint", rose: "Rose",
    purple: "Purple", lavender: "Lavender", magenta: "Magenta", green: "Green", blue: "Blue", gray: "Gray",
  },
};

// Each colour: [first tone, second tone, text colour on it].
export const PALETTES = {
  himmel: {
    indigo: ["#27357E", "#4A5AD0", W], orange: ["#FF7A45", "#FFB36B", D], yellow: ["#FFCB4D", "#FFE9A3", D],
    cyan: ["#3FC1F2", "#9BE6FF", D], mint: ["#22B79A", "#8BE6C6", D], rose: ["#E9457A", "#FF8F7A", D],
    purple: ["#9B59D0", "#D38CE8", D], lavender: ["#5547C4", "#8273F0", W], magenta: ["#B23CFF", "#FF4FB0", D],
    green: ["#4CC46A", "#B8EE6A", D], blue: ["#1E8EFF", "#6DD5FA", D], gray: ["#6B7385", "#A9B0BF", D],
  },
  glas: {
    indigo: ["#3B4BA8", "#7C8CF0", W], orange: ["#FF9A8B", "#FFC9A8", D], yellow: ["#FCD581", "#FFF1C9", D],
    cyan: ["#89D4F5", "#CDEFFF", D], mint: ["#7ED9BE", "#C6F2E0", D], rose: ["#F78CA0", "#FFC6AE", D],
    purple: ["#C29BE8", "#E9D1F6", D], lavender: ["#8A84E2", "#BDB7F6", D], magenta: ["#E07BE0", "#FFA9D9", D],
    green: ["#9BDE7E", "#DAF5B3", D], blue: ["#7AB8FF", "#C2E4FF", D], gray: ["#A9B0BF", "#D5DAE3", D],
  },
  tiefe: {
    indigo: ["#141E5A", "#3546B8", W], orange: ["#E8492A", "#F5A65B", D], yellow: ["#F2A900", "#FFD95A", D],
    cyan: ["#0090C0", "#4FD0EA", D], mint: ["#008C6A", "#3CCFA0", D], rose: ["#B0144F", "#EE5D8C", W],
    purple: ["#5E1A8C", "#A64DBF", W], lavender: ["#2A1A85", "#5B3AB5", W], magenta: ["#C800E8", "#FF3D7F", D],
    green: ["#1F7A33", "#6DB33F", W], blue: ["#0B4AA6", "#3FA1F0", W], gray: ["#3E4554", "#6B7385", W],
  },
  klassisch: {
    indigo: ["#5566C8", "#5566C8", W], orange: ["#FF9A5A", "#FF9A5A", D], yellow: ["#FFD166", "#FFD166", D],
    cyan: ["#7FD4F5", "#7FD4F5", D], mint: ["#4CC9A6", "#4CC9A6", D], rose: ["#F7797D", "#F7797D", D],
    purple: ["#C08CF5", "#C08CF5", D], lavender: ["#8A7CF0", "#8A7CF0", D], magenta: ["#FF4FA3", "#FF4FA3", D],
    green: ["#A3D65C", "#A3D65C", D], blue: ["#4A9DFF", "#4A9DFF", D], gray: ["#9AA3B2", "#9AA3B2", D],
  },
};

export const PALETTE_KEYS = ["himmel", "glas", "tiefe", "klassisch"];
export const PALETTE_LABELS = {
  de: { himmel: "Himmel", glas: "Glas", tiefe: "Tiefe", klassisch: "Klassisch" },
  en: { himmel: "Sky", glas: "Glass", tiefe: "Depth", klassisch: "Classic" },
};

function hexToRgb(hex) {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex([r, g, b]) {
  return "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("").toUpperCase();
}

function mix(hex, other, amount) {
  const a = hexToRgb(hex);
  const b = hexToRgb(other);
  return rgbToHex(a.map((v, i) => v + (b[i] - v) * amount));
}

function luminance(hex) {
  const lin = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

function contrast(a, b) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

/** Colours of a phase in a style: {c1, c2, fg, bg (CSS background), glow}. */
export function phaseColors(color, palette = "himmel") {
  const pal = PALETTES[palette] || PALETTES.himmel;
  let c1;
  let c2;
  let fg;
  if (typeof color === "string" && /^#[0-9a-fA-F]{6}$/.test(color)) {
    c1 = color.toUpperCase();
    if (palette === "klassisch") c2 = c1;
    else if (palette === "glas") { c1 = mix(c1, "#FFFFFF", 0.25); c2 = mix(c1, "#FFFFFF", 0.5); }
    else if (palette === "tiefe") { c1 = mix(c1, "#000000", 0.35); c2 = color.toUpperCase(); }
    else c2 = mix(c1, "#FFFFFF", 0.4);
    const mid = mix(c1, c2, 0.5);
    fg = contrast(mid, D) >= contrast(mid, W) ? D : W;
  } else {
    [c1, c2, fg] = pal[color] || pal.gray;
  }
  const bg = c1 === c2 ? c1 : `linear-gradient(135deg, ${c1}, ${c2})`;
  return { c1, c2, fg, bg, glow: c1 };
}

export function lang(hass) {
  const l = (hass && (hass.locale?.language || hass.language)) || "en";
  return l.toLowerCase().startsWith("de") ? "de" : "en";
}

/** "HH:MM" → minutes after midnight. */
export function parseHM(text) {
  if (typeof text !== "string") return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

export function fmtHM(value) {
  const d = value instanceof Date ? value : new Date(value);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function minutesToHM(minutes) {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** 134 → "2 h 14 min", 20 → "20 min", 120 → "2 h". */
export function fmtDuration(minutes) {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} h ${String(r).padStart(2, "0")} min` : `${h} h`;
}

/** Local date as "YYYY-MM-DD". */
export function isoDate(value) {
  const d = value instanceof Date ? value : new Date(value);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function slugify(text) {
  return (text || "")
    .toLowerCase()
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40) || "phase";
}

export function escapeHtml(text) {
  return String(text ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

export const PANEL_PATH = "/cloudless-maestro";
