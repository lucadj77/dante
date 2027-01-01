// Which panels are shown, and how wide, kept on this computer so the window looks the same
// after switching section or restarting the app. In a window narrower than a computer's (a
// tablet held upright, a phone) the side panels open over the text instead, one at a time,
// and start closed: what is kept for the computer does not change there.

import { viewport } from "./viewport.svelte";

const KEY = "dante.layout";

export type Side = "left" | "right";

interface Layout {
  /** The section bar shows names next to the icons. */
  wideNav: boolean;
  /** The panel on the left of a section, such as the manuscript's tree. */
  left: boolean;
  /** The panel on the right, with properties and links. */
  right: boolean;
  /** Widths the panels were dragged to, by section. */
  widths: Record<string, Partial<Record<Side, number>>>;
}

/** Narrowest and widest a side panel can be, and the least the middle keeps. */
export const MIN_PANEL = 160;
export const MAX_PANEL = 560;
export const MIN_MIDDLE = 320;

function load(): Layout {
  // The names of the sections show from the start where there is room for them; a narrow
  // window keeps the icons alone, so the bars above the text stay on one line.
  const roomy = typeof window === "undefined" || window.innerWidth >= 1400;
  const fallback: Layout = { wideNav: roomy, left: true, right: true, widths: {} };
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    if (!stored || typeof stored !== "object") return fallback;
    const flag = (key: "wideNav" | "left" | "right") => (typeof stored[key] === "boolean" ? stored[key] : fallback[key]);
    const widths = stored.widths && typeof stored.widths === "object" ? stored.widths : {};
    return { wideNav: flag("wideNav"), left: flag("left"), right: flag("right"), widths };
  } catch {
    return fallback;
  }
}

const kept = $state<Layout>(load());
/** The panels open over the text in a narrow window. */
const over = $state({ left: false, right: false });

/** True when the side panels sit beside the text; otherwise they open over it. */
export const besideText = () => viewport.width === "wide";

/** The layout as the window shows it now. */
export const layout = {
  get wideNav() {
    return kept.wideNav;
  },
  set wideNav(value: boolean) {
    kept.wideNav = value;
  },
  get left() {
    return besideText() ? kept.left : over.left;
  },
  get right() {
    return besideText() ? kept.right : over.right;
  },
  get widths() {
    return kept.widths;
  },
  /** The right panel as it is kept for a window with room for it. */
  get keptRight() {
    return kept.right;
  },
};

/** Closes the panels open over the text, if any. */
export function closeOverlays() {
  over.left = false;
  over.right = false;
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // Not remembered after a restart; the panels still work.
  }
}

export function toggle(key: "wideNav" | "left" | "right") {
  if (key !== "wideNav" && !besideText()) {
    const open = !over[key];
    closeOverlays();
    over[key] = open;
    return;
  }
  kept[key] = !kept[key];
  save();
}

/** Shows or hides the right panel where it sits beside the text. */
export function keepRight(shown: boolean) {
  kept.right = shown;
  save();
}

/** A panel's width in a section: the one it was dragged to, or its usual one. */
export function width(section: string, side: Side, usual: number): number {
  const w = layout.widths[section]?.[side];
  return typeof w === "number" ? Math.min(MAX_PANEL, Math.max(MIN_PANEL, w)) : usual;
}

/** Sets a panel's width; null goes back to the usual one. */
export function setWidth(section: string, side: Side, value: number | null) {
  const widths = { ...(layout.widths[section] ?? {}) };
  if (value === null) delete widths[side];
  else widths[side] = Math.round(value);
  kept.widths[section] = widths;
  save();
}

/**
 * The grid columns of a section: its left panel, the middle, the panes beside it when
 * `beside`, its right panel; 0 leaves a panel out.
 */
export function columns(section: string, left: number, right: number, beside = false): string {
  // Panels over the text take no column.
  if (!besideText()) return "minmax(0, 1fr)" + (beside ? " auto" : "");
  return [
    layout.left && left ? `${width(section, "left", left)}px` : "",
    "minmax(0, 1fr)",
    beside ? "auto" : "",
    layout.right && right ? `${width(section, "right", right)}px` : "",
  ]
    .filter(Boolean)
    .join(" ");
}
