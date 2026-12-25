// On a touch screen where the side panels open over the text: a swipe from the left or right
// edge opens that side's panel, and a swipe back closes it. Vertical swipes stay scrolling.

/** How near the edge, in points, a swipe has to start to open a panel. */
const EDGE = 24;
/** How far a swipe has to go sideways, in points, to count. */
const DISTANCE = 50;

export interface EdgeSwipe {
  /** Whether swipes may open panels now (touch, panels over the text, a section with panels). */
  active: () => boolean;
  isOpen: (side: "left" | "right") => boolean;
  /** Opens the panel when closed, closes it when open. */
  toggle: (side: "left" | "right") => void;
}

export function edgeSwipe(target: Document | HTMLElement, options: EdgeSwipe): () => void {
  let start: { x: number; y: number; edge: "left" | "right" | null } | null = null;

  const down = (e: TouchEvent) => {
    if (e.touches.length !== 1 || !options.active()) {
      start = null;
      return;
    }
    const { clientX: x, clientY: y } = e.touches[0];
    const edge = x <= EDGE ? "left" : x >= window.innerWidth - EDGE ? "right" : null;
    start = { x, y, edge };
  };

  const up = (e: TouchEvent) => {
    const from = start;
    start = null;
    if (!from || !options.active() || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - from.x;
    const dy = e.changedTouches[0].clientY - from.y;
    // Mostly sideways and long enough, so scrolling the text never opens a panel.
    if (Math.abs(dx) < DISTANCE || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    const left = options.isOpen("left");
    const right = options.isOpen("right");
    if (left || right) {
      // Back towards the edge the open panel came from closes it.
      if (left && dx < 0) options.toggle("left");
      else if (right && dx > 0) options.toggle("right");
      return;
    }
    if (from.edge === "left" && dx > 0) options.toggle("left");
    else if (from.edge === "right" && dx < 0) options.toggle("right");
  };

  const cancel = () => (start = null);
  target.addEventListener("touchstart", down as EventListener, { passive: true });
  target.addEventListener("touchend", up as EventListener, { passive: true });
  target.addEventListener("touchcancel", cancel, { passive: true });
  return () => {
    target.removeEventListener("touchstart", down as EventListener);
    target.removeEventListener("touchend", up as EventListener);
    target.removeEventListener("touchcancel", cancel);
  };
}
