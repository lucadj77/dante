import { describe, expect, it } from "vitest";
import { Project } from "$lib/core/project";
import { buildBible, buildOutline } from "$lib/core/export/documents";
import { bookToDocx, docxBytes } from "$lib/core/export/docx";
import { bookToMarkdown } from "$lib/core/export/markdown";
import { readDocx } from "$lib/core/import/docx";
import { sampleProject } from "$lib/sample";

const labels = { title: "Scaletta", noSynopsis: "Senza sinossi", length: (words: number, characters: number) => `${characters} caratteri (${words} parole)` };

describe("documents about the novel", () => {
  it("lists chapters and scenes with synopsis, stage and length in the outline", async () => {
    const project = await Project.open(sampleProject("it"));
    const book = await buildOutline(project, labels);
    expect(book.title).toBe("I promessi sposi");
    expect(book.subtitle).toBe("Scaletta");
    const chapter = book.entries.find((e) => e.heading.includes("I bravi"))!;
    expect(chapter.heading).toMatch(/Capitolo 1/);
    // First the chapter's own length, then its scenes.
    expect(chapter.scenes[0].heading).toBe("");
    const scene = chapter.scenes.find((s) => s.heading === "L’incontro")!;
    const lines = scene.blocks.map((b) => ("runs" in b ? b.runs.map((r) => r.text).join("") : ""));
    expect(lines[0]).toMatch(/^Due bravi fermano don Abbondio/);
    expect(lines[1]).toMatch(/^rivista · \d+ caratteri \(\d+ parole\)$/);
  });

  it("says so where a scene has no synopsis", async () => {
    const fs = sampleProject("it");
    const path = "Manoscritto/010 I bravi/020 L’incontro.md";
    await fs.writeText(path, (await fs.readText(path)).replace(/^synopsis:.*\n/m, ""));
    const book = await buildOutline(await Project.open(fs), labels);
    const scene = book.entries.flatMap((e) => e.scenes).find((s) => s.heading === "L’incontro")!;
    expect(scene.blocks[0]).toMatchObject({ runs: [{ text: "Senza sinossi", italic: true }] });
  });

  it("gathers the cards of the Story Bible by type, with properties and text, links read as names", async () => {
    const project = await Project.open(sampleProject("it"));
    const book = await buildBible(project, { title: "Bibbia" });
    expect(book.entries.map((e) => e.heading)).toContain("Personaggi");
    const people = book.entries.find((e) => e.heading === "Personaggi")!;
    const titles = people.scenes.map((s) => s.heading);
    expect(titles).toEqual([...titles].sort((a, b) => a.localeCompare(b, "it")));
    const lucia = people.scenes.find((s) => s.heading === "Lucia Mondella")!;
    const lines = lucia.blocks.map((b) => ("runs" in b ? b.runs.map((r) => r.text).join("") : ""));
    expect(lines).toContain("ruolo: protagonista");
    expect(lines).toContain("aliases: Lucia");
    expect(lines.join("\n")).toContain("Promessa sposa di Renzo.");
    expect(lines.join("\n")).not.toContain("[[");
  });

  it("goes through the same export as the novel", async () => {
    const project = await Project.open(sampleProject("en"));
    const layout = { ...project.settings.export.docx, sceneBreak: "none" as const, toc: false };
    const outline = await buildOutline(project, { ...labels, title: "Outline" });
    const back = await readDocx(await docxBytes(bookToDocx(outline, layout, { words: "words" })));
    const read = back.blocks.map((b) => b.text).join("\n");
    expect(read).toContain("Outline");
    expect(read).toContain("Mrs. Bennet hears that a rich young man has taken Netherfield Park.");
    const bible = await buildBible(project, { title: "Story Bible" });
    expect(bookToMarkdown(bible, layout)).toContain("Characters");
  });
});
