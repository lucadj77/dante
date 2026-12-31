import { describe, expect, it } from "vitest";
import { MemoryFs } from "$lib/core/fs";
import { Project } from "$lib/core/project";
import { buildBook, type Run } from "$lib/core/export/book";
import { bookToDocx, docxBytes } from "$lib/core/export/docx";
import { acceptMarks, markRevisions } from "$lib/core/export/revisions";
import { readDocx } from "$lib/core/import/docx";

const scene = "Manuscript/010 Return/010 Arrival.md";
const written =
  "La porta era {--chiusa--}{>>@anna 2026-10-14<<}{++socchiusa++}{>>@anna 2026-10-14<<}. " +
  "{==Il vento portava odore di sale.==}{>>@luca 2026-10-13: troppo presto?<<}{>>@anna 2026-10-14: sì<<} " +
  "Poi {~~venne~>arrivò~~}{>>@luca 2026-10-15<<} *la {++lunga ++}{>>@anna 2026-10-16<<}notte*. Un ==punto== fermo.";

async function book(revisions: "accept" | "reject" | "keep", text = written) {
  const project = await Project.open(new MemoryFs({ [scene]: text }));
  return { project, book: await buildBook(project, { revisions }) };
}
const runsOf = (b: Awaited<ReturnType<typeof book>>["book"]) => b.entries.flatMap((e) => e.scenes.flatMap((s) => s.blocks.flatMap((x) => ("runs" in x ? x.runs : [])))) as Run[];

describe("revisions kept for Word", () => {
  it("turns each change into runs that say whose it is, and each thread into a commented stretch", async () => {
    const runs = runsOf((await book("keep")).book);
    const shown = runs.map((r) => (r.comment ? `[${r.comment.at} ${r.comment.thread.map((c) => `${c.author}: ${c.text}`).join(" / ")}]` : r.rev ? `<${r.rev.kind} ${r.rev.author} ${r.rev.date}${r.italic ? " i" : ""}>${r.text}</>` : r.text)).join("");
    expect(shown).toBe(
      "La porta era <del anna 2026-10-14>chiusa</><ins anna 2026-10-14>socchiusa</>. " +
        "[start luca: troppo presto? / anna: sì]Il vento portava odore di sale.[end luca: troppo presto? / anna: sì] " +
        "Poi <del luca 2026-10-15>venne</><ins luca 2026-10-15>arrivò</> la <ins anna 2026-10-16 i>lunga </>notte. Un punto fermo.",
    );
  });

  it("counts the book as it reads once the changes are accepted", async () => {
    const kept = await book("keep");
    const accepted = await book("accept");
    expect(kept.book.words).toBe(accepted.book.words);
    expect(kept.book.characters).toBe(accepted.book.characters);
    expect(runsOf(accepted.book).some((r) => r.rev || r.comment)).toBe(false);
  });

  it("writes them as Word's own revisions and comments, which come back as they were", async () => {
    const { project, book: kept } = await book("keep");
    const bytes = await docxBytes(bookToDocx(kept, project.settings.export.docx, { words: "words" }));
    const JSZip = (await import("jszip")).default;
    const zip = await JSZip.loadAsync(bytes);
    const xml = await zip.file("word/document.xml")!.async("string");
    expect(xml).toMatch(/<w:del [^>]*w:author="anna"[^>]*>.*?<w:delText[^>]*>chiusa<\/w:delText>/s);
    expect(xml).toMatch(/<w:ins [^>]*w:author="anna"[^>]*>.*?<w:t[^>]*>socchiusa<\/w:t>/s);
    expect(xml.match(/<w:commentRangeStart/g)).toHaveLength(2);
    expect(await zip.file("word/comments.xml")!.async("string")).toContain("troppo presto?");
    // Read again by Dante's own import from Word: the same changes, signed by the same people.
    const back = (await readDocx(bytes)).blocks.map((b) => ("text" in b ? b.text : "")).join("\n");
    expect(back).toContain("{--chiusa--}{>>@anna 2026-10-14<<}{++socchiusa++}{>>@anna 2026-10-14<<}");
    expect(back).toContain("{--venne--}{>>@luca 2026-10-15<<}{++arrivò++}{>>@luca 2026-10-15<<}");
    expect(back).toMatch(/\{==Il vento portava odore di sale\.==\}\{>>@luca 2026-10-13: troppo presto\?<<\}\{>>@anna 2026-10-14: sì<<\}/);
  });

  it("carries a change over two paragraphs, and leaves no mark in a note or in a book without changes", async () => {
    const runs = runsOf((await book("keep", "Uno{++ due.\n\nTre++}{>>@anna 2026-10-14<<} quattro.^[Nota {--vecchia--}{++nuova++}.]")).book);
    expect(runs.filter((r) => r.rev).map((r) => r.text)).toEqual([" due.", "Tre"]);
    expect(runs.find((r) => r.footnote)!.footnote!.map((r) => r.text).join("")).toBe("Nota nuova.");
    const plain = await book("keep", "Niente da rivedere.");
    expect(runsOf(plain.book)).toEqual([{ text: "Niente da rivedere." }]);
    const marked = markRevisions("a{--b--}{++c++}d").text;
    expect(acceptMarks(marked)).toBe("acd");
  });
});
