import { describe, expect, it } from "vitest";
import { keyboardHeight, widthClass } from "$lib/ui/viewport.svelte";

describe("width classes", () => {
  it("names a phone, an upright tablet and a computer", () => {
    expect(widthClass(390)).toBe("narrow");
    expect(widthClass(699)).toBe("narrow");
    expect(widthClass(700)).toBe("medium");
    expect(widthClass(820)).toBe("medium");
    expect(widthClass(1079)).toBe("medium");
    expect(widthClass(1080)).toBe("wide");
    expect(widthClass(1280)).toBe("wide");
  });
});

describe("on-screen keyboard", () => {
  it("measures the keyboard and ignores the browser's bars", () => {
    // The iPhone 15 from the Home Screen: 793 points, 397 left above the keyboard.
    expect(keyboardHeight(793, 397)).toBe(396);
    expect(keyboardHeight(793, 793)).toBe(0);
    // Safari's address bar shrinking or growing is not a keyboard.
    expect(keyboardHeight(844, 770)).toBe(0);
  });
});
