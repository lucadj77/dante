import { describe, expect, it } from "vitest";
import { widthClass } from "$lib/ui/viewport.svelte";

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
