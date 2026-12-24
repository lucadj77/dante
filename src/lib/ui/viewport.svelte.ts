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

export const viewport = $state<{ width: WidthClass; touch: boolean; keyboard: number }>({ width: "wide", touch: false, keyboard: 0 });

/** Less than this is a bar of the browser coming and going, not the on-screen keyboard. */
const KEYBOARD_MIN = 120;

/**
 * How tall the on-screen keyboard is, from the height of the window and of the part of it
 * still visible. iOS does not make the window smaller: it covers it and scrolls the page.
 */
export function keyboardHeight(windowHeight: number, visibleHeight: number): number {
  const covered = Math.round(windowHeight - visibleHeight);
  return covered >= KEYBOARD_MIN ? covered : 0;
}

/** Brings the cursor of the editor being written in back into view. */
function caretIntoView() {
  const editor = document.activeElement?.closest?.(".cm-editor");
  if (!editor) return;
  import("@codemirror/view").then(({ EditorView }) => {
    const view = EditorView.findFromDOM(editor as HTMLElement);
    if (view) view.dispatch({ effects: EditorView.scrollIntoView(view.state.selection.main.head, { y: "nearest", yMargin: 48 }) });
  });
}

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
  // With the keyboard open the page follows the visible part of the window (data-keyboard,
  // --vv-top, --vv-height), so that nothing is left under the keyboard.
  const vv = window.visualViewport;
  const follow = () => {
    if (!vv) return;
    const was = viewport.keyboard;
    viewport.keyboard = viewport.touch ? keyboardHeight(window.innerHeight, vv.height) : 0;
    const root = document.documentElement;
    if (viewport.keyboard) {
      root.dataset.keyboard = "open";
      root.style.setProperty("--vv-top", `${vv.offsetTop}px`);
      root.style.setProperty("--vv-height", `${vv.height}px`);
      if (!was || Math.abs(was - viewport.keyboard) > 40) requestAnimationFrame(caretIntoView);
    } else {
      delete root.dataset.keyboard;
    }
  };
  update();
  follow();
  window.addEventListener("resize", update);
  coarse?.addEventListener?.("change", update);
  vv?.addEventListener("resize", follow);
  vv?.addEventListener("scroll", follow);
  return () => {
    window.removeEventListener("resize", update);
    coarse?.removeEventListener?.("change", update);
    vv?.removeEventListener("resize", follow);
    vv?.removeEventListener("scroll", follow);
  };
}
