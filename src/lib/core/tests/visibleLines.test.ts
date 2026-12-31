import { describe, expect, it } from "vitest";
import { Text } from "@codemirror/state";
import { visibleLines } from "$lib/editor/mentions";

describe("visibleLines", () => {
  const doc = Text.of(["Renzo parla.", "Lucia tace, poi risponde a Renzo.", "Fine."]);
  const numbers = (ranges: { from: number; to: number }[]) => visibleLines(doc, ranges).map((l) => l.number);

  it("gives a line shown in two stretches only once", () => {
    // The second line has something hidden in its middle.
    expect(numbers([{ from: 0, to: 20 }, { from: 30, to: doc.length }])).toEqual([1, 2, 3]);
  });

  it("leaves out the lines between two stretches", () => {
    expect(numbers([{ from: 0, to: 5 }, { from: doc.length - 2, to: doc.length }])).toEqual([1, 3]);
  });
});
