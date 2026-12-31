import { beforeEach, describe, expect, it } from "vitest";
import { lastPlace, rememberPlace } from "$lib/ui/lastPlace";

describe("the place left in each novel", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
    };
  });

  it("is kept for each novel apart", () => {
    rememberPlace("/romanzi/uno", { selected: "Manoscritto/020 Due/010 Alba.md", level: "scene" });
    rememberPlace("/romanzi/due", { selected: "Manoscritto/010 Uno", level: "novel" });
    expect(lastPlace("/romanzi/uno")).toEqual({ selected: "Manoscritto/020 Due/010 Alba.md", level: "scene" });
    expect(lastPlace("/romanzi/due")).toEqual({ selected: "Manoscritto/010 Uno", level: "novel" });
    expect(lastPlace("/romanzi/tre")).toBeNull();
  });

  it("forgets the novels opened longest ago, and what it cannot read", () => {
    for (let i = 0; i < 35; i++) rememberPlace(`/romanzi/${i}`, { selected: "a.md", level: "chapter" }, i);
    expect(lastPlace("/romanzi/0")).toBeNull();
    expect(lastPlace("/romanzi/34")).not.toBeNull();
    localStorage.setItem("dante.last-places", JSON.stringify({ x: { selected: 3, level: "scene" }, y: { selected: "a.md", level: "page" } }));
    expect(lastPlace("x")).toBeNull();
    expect(lastPlace("y")).toBeNull();
    localStorage.setItem("dante.last-places", "not json");
    expect(lastPlace("x")).toBeNull();
  });
});
