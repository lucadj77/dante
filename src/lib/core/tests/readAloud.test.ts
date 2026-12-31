import { describe, expect, it } from "vitest";
import { pickVoice, spokenParts } from "$lib/core/readAloud";

describe("reading aloud", () => {
  it("splits the text into sentences, each with its place, from the cursor on", () => {
    const text = "Pioveva. Renzo uscì *subito*, senza ombrello!\n\n* * *\n\n«Dove vai?» chiese Lucia.";
    const all = spokenParts(text);
    expect(all.map((p) => p.text)).toEqual(["Pioveva.", "Renzo uscì subito, senza ombrello!", "«Dove vai?»", "chiese Lucia."]);
    expect(all.map((p) => text.slice(p.from, p.to))).toEqual(["Pioveva.", "Renzo uscì *subito*, senza ombrello!", "«Dove vai?»", "chiese Lucia."]);
    // From inside the second sentence: that one whole, then the rest.
    expect(spokenParts(text, text.indexOf("subito")).map((p) => p.text)[0]).toMatch(/^Renzo uscì/);
    expect(spokenParts(text, text.indexOf("chiese")).map((p) => p.text)).toEqual(["chiese Lucia."]);
  });

  it("does not say comments, deleted words, properties or the names inside links", () => {
    const text = "---\npov: Anna\n---\nCiao{>>@anna 2026-10-14: troppo?<<} disse [[Renzo Tramaglino|Renzo]] {--piano--}{++forte++}.";
    expect(spokenParts(text).map((p) => p.text)).toEqual(["Ciao disse Renzo forte."]);
  });

  it("picks a voice of the novel's language, of the same country when there is one", () => {
    const voices = [{ lang: "en-US", name: "a" }, { lang: "it-CH", name: "b" }, { lang: "it-IT", name: "c" }];
    expect(pickVoice(voices, "it-IT")?.name).toBe("c");
    expect(pickVoice(voices, "it")?.name).toBe("b");
    expect(pickVoice(voices, "fr")).toBeNull();
  });
});
