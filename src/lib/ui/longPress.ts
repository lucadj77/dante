// Touch screens have no right click: a long press on an element marked data-menu opens the
// same menu, as a right click would. iPhone and iPad give no contextmenu event of their own
// for a long press; Android does, and then nothing more is sent.

/** How long the finger stays still before the menu opens. */
export const HOLD = 450;
/** A finger that moves farther than this is scrolling or dragging, not pressing. */
const SLOP = 10;
/** The menu opens this far to the side of the finger, so that no item lies under it. */
const ASIDE = 28;
/** After the finger lifts, the menu waits this long before it takes taps. */
const SETTLE = 350;

/** The mouse and pointer events a touch screen sends when a finger lifts. */
const STRAY = ["pointerdown", "pointerup", "mousedown", "mouseup"];

let settling: ReturnType<typeof setTimeout> | undefined;

/** Marks the page while the finger that opened a menu is down: the menus ignore it (see app.css). */
function holding(on: boolean): void {
  clearTimeout(settling);
  const root = document.documentElement;
  if (on) root.dataset.holding = "";
  else settling = setTimeout(() => delete root.dataset.holding, SETTLE);
}

export function longPress(root: Document | HTMLElement = document): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let start: { x: number; y: number; target: Element } | null = null;
  /** The menu opened by this press: the click that follows is not a tap. */
  let opened = false;
  /** The system sent its own contextmenu for this press (Android). */
  let native = false;

  const cancel = () => {
    clearTimeout(timer);
    if (start && !opened) holding(false);
    start = null;
  };

  const down = (event: TouchEvent) => {
    opened = native = false;
    if (event.touches.length !== 1) return cancel();
    const target = (event.target as Element | null)?.closest("[data-menu]");
    if (!target) return cancel();
    const touch = event.touches[0];
    start = { x: touch.clientX, y: touch.clientY, target };
    // iOS starts selecting a word at about the time the menu opens: no selection from now on.
    holding(true);
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!start || native) return;
      const x = start.x + ASIDE < window.innerWidth - 160 ? start.x + ASIDE : Math.max(0, start.x - ASIDE - 200);
      const menu = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: x, clientY: start.y + ASIDE, button: 2 });
      start.target.dispatchEvent(menu);
      opened = true;
      // The finger is still down and the menu opens under it: iOS would go on to select a word there.
      window.getSelection()?.removeAllRanges();
      start = null;
    }, HOLD);
  };

  const move = (event: TouchEvent) => {
    if (!start) return;
    const touch = event.touches[0];
    if (Math.hypot(touch.clientX - start.x, touch.clientY - start.y) > SLOP) cancel();
  };

  const up = (event: TouchEvent) => {
    cancel();
    if (opened) holding(false);
    // No click, and no mouse events, on the row under the finger once the menu is open.
    if (opened && event.cancelable) event.preventDefault();
  };

  /** While the finger that opened a menu is still down, no text gets selected. */
  const selecting = (event: Event) => {
    if (opened) event.preventDefault();
  };

  const contextmenu = () => {
    if (start) native = true;
  };

  /**
   * The mouse events that follow the finger lifting off a menu it opened. Safari on iPad sends
   * them even when the end of the touch is cancelled, and the backdrop would close the menu.
   */
  const stray = (event: Event) => {
    if (!opened || !("holding" in document.documentElement.dataset)) return;
    event.stopPropagation();
    if (event.cancelable) event.preventDefault();
  };

  const click = (event: MouseEvent) => {
    if (!opened) return;
    opened = false;
    event.stopPropagation();
    event.preventDefault();
  };

  root.addEventListener("touchstart", down as EventListener, { passive: true });
  root.addEventListener("touchmove", move as EventListener, { passive: true });
  root.addEventListener("touchend", up as EventListener, { passive: false });
  const lost = () => {
    cancel();
    if (opened) holding(false);
  };
  root.addEventListener("touchcancel", lost);
  // On an iPad a long press on a row can also lift it to drag it: then it is a drag, not a menu.
  root.addEventListener("dragstart", cancel);
  root.addEventListener("contextmenu", contextmenu, true);
  root.addEventListener("selectstart", selecting, true);
  root.addEventListener("click", click as EventListener, true);
  for (const type of STRAY) root.addEventListener(type, stray, true);
  return () => {
    for (const type of STRAY) root.removeEventListener(type, stray, true);
    cancel();
    root.removeEventListener("touchstart", down as EventListener);
    root.removeEventListener("touchmove", move as EventListener);
    root.removeEventListener("touchend", up as EventListener);
    root.removeEventListener("touchcancel", lost);
    root.removeEventListener("dragstart", cancel);
    root.removeEventListener("contextmenu", contextmenu, true);
    root.removeEventListener("selectstart", selecting, true);
    root.removeEventListener("click", click as EventListener, true);
  };
}
