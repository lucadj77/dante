import { beforeAll, describe, expect, it } from "vitest";
import { edgeSwipe } from "../../ui/edgeSwipe";

type Point = { clientX: number; clientY: number };
function touch(target: EventTarget, type: string, at: Point) {
  const e = new Event(type) as Event & { touches: Point[]; changedTouches: Point[] };
  e.touches = type === "touchstart" ? [at] : [];
  e.changedTouches = [at];
  target.dispatchEvent(e);
}
function swipe(target: EventTarget, from: [number, number], to: [number, number]) {
  touch(target, "touchstart", { clientX: from[0], clientY: from[1] });
  touch(target, "touchend", { clientX: to[0], clientY: to[1] });
}

describe("swipes from the edge", () => {
  beforeAll(() => {
    (globalThis as { window?: unknown }).window ??= { innerWidth: 390 };
    (globalThis as { window: { innerWidth: number } }).window.innerWidth = 390;
  });

  function setup(active = true) {
    const target = new EventTarget();
    const open = { left: false, right: false };
    edgeSwipe(target as unknown as Document, {
      active: () => active,
      isOpen: (side) => open[side],
      toggle: (side) => {
        const was = open[side];
        open.left = open.right = false;
        open[side] = !was;
      },
    });
    return { target, open };
  }

  it("opens the left panel from the left edge and closes it swiping back", () => {
    const { target, open } = setup();
    swipe(target, [10, 300], [150, 310]);
    expect(open).toEqual({ left: true, right: false });
    swipe(target, [200, 300], [60, 300]);
    expect(open).toEqual({ left: false, right: false });
  });

  it("opens the right panel from the right edge", () => {
    const { target, open } = setup();
    swipe(target, [385, 300], [250, 300]);
    expect(open.right).toBe(true);
  });

  it("leaves scrolling, short swipes and swipes away from the edge alone", () => {
    const { target, open } = setup();
    swipe(target, [10, 100], [60, 400]);
    swipe(target, [10, 300], [40, 300]);
    swipe(target, [150, 300], [350, 300]);
    expect(open).toEqual({ left: false, right: false });
  });

  it("does nothing when the panels sit beside the text", () => {
    const { target, open } = setup(false);
    swipe(target, [10, 300], [200, 300]);
    expect(open.left).toBe(false);
  });
});
