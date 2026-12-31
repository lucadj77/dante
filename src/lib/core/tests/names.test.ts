import { describe, expect, it } from "vitest";
import { MemoryFs } from "../fs";
import { findNames } from "../names";
import { Project } from "../project";
import { parseSettings, serializeSettings } from "../settings";
import { manuscriptStats } from "../statistics";
import { sampleProject } from "$lib/sample";

async function names(files: Record<string, string>, least = 2) {
  const project = await Project.open(new MemoryFs({ "dante.yaml": "language: it\n", ...files }));
  const index = await project.index();
  return findNames(manuscriptStats(project.manuscript, index, project.settings).scenes, index, project.settings, least);
}
const scene = (text: string) => ({ "Manoscritto/010 Uno/010 A.md": text });

describe("names in the text", () => {
  it("finds the names that have no card, with their shorter forms", async () => {
    const found = await names(
      scene("Quando Lucia Mondella uscì, vide Renzo. Allora Lucia disse a Renzo che don Abbondio dormiva.\n\nIl Griso rise, e il Griso partì con don Abbondio. Pioveva. Pioveva ancora in Lecco; in Lecco pioveva sempre, disse Lucia."),
    );
    expect(found.map((n) => [n.name, n.aliases, n.count])).toEqual([
      ["Lucia Mondella", ["Lucia"], 3],
      ["Don Abbondio", ["Abbondio"], 2],
      ["Griso", [], 2],
      ["Lecco", [], 2],
      ["Renzo", [], 2],
    ]);
    expect(found.find((n) => n.name === "Lecco")!.place).toBe(true);
    expect(found.find((n) => n.name === "Renzo")!.example).toMatchObject({ name: "Renzo" });
  });

  it("leaves out sentence starts, common words, what has a card and what was set aside", async () => {
    const found = await names({
      "dante.yaml": "language: it\nignored_names: [Griso]\n",
      ...scene("Venne la sera. Venne la notte e Dio tacque; Dio taceva. Un Principe, il principe, un principe.\nVide Renzo e il Griso. Parlò a Renzo e al Griso. Poi Renzo Tramaglino tacque, e Renzo Tramaglino uscì."),
      "Bibbia/Personaggi/Renzo.md": "",
    });
    // The full name of someone who has a card is proposed as another name of theirs.
    expect(found.map((n) => [n.name, n.near])).toEqual([["Renzo Tramaglino", "Bibbia/Personaggi/Renzo.md"]]);
  });

  it("reads English too", async () => {
    const project = await Project.open(
      new MemoryFs({
        "dante.yaml": "language: en\n",
        "Manuscript/010 One/010 A.md": "“Yes,” said Mr. Bingley. I'm sure Mr. Bingley's horse is here. It was Monday, a Monday in May.\nShe met Catherine de Bourgh in Rosings; Lady Catherine de Bourgh lived in Rosings. The end.\n",
      }),
    );
    const index = await project.index();
    const found = findNames(manuscriptStats(project.manuscript, index, project.settings).scenes, index, project.settings, 2);
    expect(found.map((n) => [n.name, n.place]).sort()).toEqual([["Bingley", false], ["Catherine de Bourgh", false], ["Rosings", true]].sort());
  });

  it("makes sense on two real novels, once their cards are taken away", async () => {
    const found: Record<string, string[]> = {};
    for (const lang of ["it", "en"]) {
      const project = await Project.open(sampleProject(lang));
      const index = await project.index();
      const scenes = manuscriptStats(project.manuscript, index, project.settings).scenes;
      for (const path of [...index.notes.keys()]) if (path.startsWith(project.settings.folders.codex)) index.notes.delete(path);
      found[lang] = findNames(scenes, index, project.settings).map((n) => n.name);
    }
    expect(found.it.slice(0, 5)).toEqual(["Don Abbondio", "Renzo Tramaglino", "Lucia Mondella", "Perpetua", "Don Rodrigo"]);
    expect(found.it.length).toBeLessThan(10);
    expect(found.en).toEqual(expect.arrayContaining(["Bingley", "Bennet", "Darcy", "Jane", "Lizzy", "Elizabeth", "Netherfield", "Meryton", "Longbourn", "William Lucas"]));
    expect(found.en.length).toBeLessThan(24);
  });

  it("keeps what was set aside in dante.yaml", () => {
    const settings = parseSettings("ignored_names: [Griso, Griso, 3]\n");
    expect(settings.ignored_names).toEqual(["Griso"]);
    settings.ignored_names = [];
    expect(serializeSettings(settings, "ignored_names: [Griso]\n")).not.toContain("ignored_names");
  });
});
