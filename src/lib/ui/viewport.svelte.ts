// How wide the window is and how the writer points, for the parts of the interface that
// change on a tablet or a phone. Three widths: wide (a computer, a tablet held sideways),
// medium (a tablet held upright, a narrow window), narrow (a phone).

export type WidthClass = "wide" | "medium" | "narrow";

/** Where each width starts, in CSS pixels. */
export const WIDE = 1080;
export const MEDIUM = 700;

export function widthClass(width: number): WidthClass {
  return width >= WIDE ? "wide" : width >= MEDIUM ? "medium" : "narrow";
}

export const viewport = $state<{ width: WidthClass; touch: boolean }>({ width: "wide", touch: false });

/**
 * Follows the window and marks the page with data-width and data-pointer, which the styles
 * use. A tablet with a keyboard and trackpad points like a computer.
 */
export function watchViewport(): () => void {
  if (typeof window === "undefined") return () => {};
  const coarse = window.matchMedia?.("(pointer: coarse)");
  const update = () => {
    viewport.width = widthClass(window.innerWidth);
    viewport.touch = !!coarse?.matches;
    document.documentElement.dataset.width = viewport.width;
    document.documentElement.dataset.pointer = viewport.touch ? "touch" : "mouse";
  };
  update();
  window.addEventListener("resize", update);
  coarse?.addEventListener?.("change", update);
  return () => {
    window.removeEventListener("resize", update);
    coarse?.removeEventListener?.("change", update);
  };
}
