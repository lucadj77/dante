import { describe, expect, it } from "vitest";
import { MemoryFs } from "../fs";
import { momentRows, OUTLINES, outlineMoments, outlineOf, outlineProperty } from "../moments";
import { Project } from "../project";
import { manuscriptStats } from "../statistics";

const scene = (moments: string, words: number) => `---\nmomento: ${moments}\n---\n${"parola ".repeat(words)}\n`;

describe("story outlines", () => {
  it("have the same moments in both languages, in range", () => {
    for (const id of OUTLINES) {
      const [it, en] = [outlineMoments(id, "it"), outlineMoments(id, "en-GB")];
      expect(it.map((m) => [m.from, m.to])).toEqual(en.map((m) => [m.from, m.to]));
      for (const m of [...it, ...en]) expect(m.name && m.about && m.from <= m.to && m.from >= 0 && m.to <= 100, m.name).toBeTruthy();
      expect(new Set(it.map((m) => m.name)).size).toBe(it.length);
      expect(outlineOf(it.map((m) => m.name), "it")).toBe(id);
      expect(outlineOf(en.map((m) => m.name), "en")).toBe(id);
    }
    expect(outlineOf(["rosso", "blu"], "it")).toBeNull();
  });

  it("become a property of the scenes, and say what is covered and where it falls", async () => {
    const fs = new MemoryFs({
      "dante.yaml": "language: it\ngoals:\n  unit: words\n",
      "Manoscritto/010 Uno/010 A.md": scene("[Situazione iniziale, Climax]", 100),
      "Manoscritto/010 Uno/020 B.md": scene("Punto medio", 800),
      "Manoscritto/010 Uno/030 C.md": scene("[Vecchio momento]", 100),
    });
    const project = await Project.open(fs);
    expect(await project.useOutline("acts")).toBe("momento");
    // Taking another one keeps the property, and is not written twice in the template.
    expect(await project.useOutline("acts")).toBe("momento");
    expect(await project.sceneProperties()).toMatchObject({ momento: [] });
    const index = await project.index();
    const rows = momentRows(manuscriptStats(project.manuscript, index, project.settings), index, project.settings, "momento");
    expect(rows.filter((r) => r.scenes.length).map((r) => [r.name, r.scenes.map((s) => [s.title, s.at]), r.off])).toEqual([
      ["Situazione iniziale", [["A", 5]], null],
      ["Punto medio", [["B", 50]], null],
      ["Climax", [["A", 5]], "early"],
      ["Vecchio momento", [["C", 95]], null],
    ]);
    expect(rows).toHaveLength(8);
  });

  it("gives up the outline, keeping the moments of the scenes or not", async () => {
    const text = "---\nmomento: [Climax]\npov: Renzo\n---\nTesto.\n";
    const project = await Project.open(new MemoryFs({ "dante.yaml": "language: it\n", "Manoscritto/010 Uno/010 A.md": text, "Manoscritto/010 Uno/020 B.md": "Testo.\n" }));
    await project.useOutline("acts");
    expect(await project.outlineScenes()).toBe(1);
    await project.removeOutline(false);
    expect(project.settings.properties).not.toHaveProperty("momento");
    expect(await project.sceneProperties()).not.toHaveProperty("momento");
    expect(await project.fs.readText("Manoscritto/010 Uno/010 A.md")).toBe(text);
    await project.useOutline("hero");
    await project.removeOutline(true);
    expect(await project.properties("Manoscritto/010 Uno/010 A.md")).toEqual({ pov: "Renzo" });
  });

  it("leaves alone a property the writer uses for something else", () => {
    const own = { kind: "text" as const, values: ["alba", "sera"], note_type: "" };
    expect(outlineProperty({ language: "it", properties: { momento: own } })).toBe("momento della storia");
    expect(outlineProperty({ language: "en", properties: {} })).toBe("beat");
  });
});
