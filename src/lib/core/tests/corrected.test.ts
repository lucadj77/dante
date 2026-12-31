import { describe, expect, it } from "vitest";
import { MemoryFs } from "$lib/core/fs";
import { Project } from "$lib/core/project";
import { buildBook } from "$lib/core/export/book";
import { bookToDocx, docxBytes } from "$lib/core/export/docx";
import { applyCorrected, bringBack, readCorrected } from "$lib/core/import/corrected";

const A = "Manuscript/010 Return/010 Arrival.md";
const B = "Manuscript/010 Return/020 The house.md";
const C = "Manuscript/020 Winter/010 Snow.md";
const files = {
  [A]: "---\npov: Anna\n---\n\nLa porta era chiusa. [[Renzo Tramaglino|Renzo]] bussò due volte.\n\nNessuno rispose, e il vento portava odore di sale.\n",
  [B]: "La casa era {--grande--}{>>@luca 2026-10-01<<}{++vasta++}{>>@luca 2026-10-01<<} e fredda. {==Le finestre davano sul porto.==}{>>@luca 2026-10-02: tenere?<<}\n\nIn cucina c'era ancora il tavolo di suo padre.\n",
  [C]: "Nevicò per tre giorni di seguito.\n\nAl quarto giorno uscì a spalare il vialetto.\n",
};
const labels = { note: "Nota", words: "parole" };

/** The book as an editor sends it back: exported, then changed in Word as `edit` says. */
async function corrected(edit: Record<string, (text: string) => string>, strip = false) {
  const sent: Record<string, string> = { ...files };
  for (const [path, change] of Object.entries(edit)) sent[path] = change(sent[path]);
  const theirs = await Project.open(new MemoryFs(sent));
  let bytes = await docxBytes(bookToDocx(await buildBook(theirs, { revisions: "keep" }), theirs.settings.export.docx, { words: "parole" }));
  if (strip) {
    // As a program that does not keep bookmarks would save it.
    const JSZip = (await import("jszip")).default;
    const zip = await JSZip.loadAsync(bytes);
    const xml = await zip.file("word/document.xml")!.async("string");
    zip.file("word/document.xml", xml.replace(/<w:bookmark(Start|End)[^>]*\/>/g, ""));
    bytes = await zip.generateAsync({ type: "uint8array" });
  }
  const project = await Project.open(new MemoryFs({ ...files }));
  return { project, plan: await readCorrected(project, bytes, "Editor", labels, "2026-12-31") };
}

describe("a corrected Word file brought back", () => {
  it("finds nothing to do in a file that comes back as it left", async () => {
    const { plan } = await corrected({});
    expect(plan.scenes).toEqual([]);
    expect(plan.unrecognised).toEqual([]);
    expect(plan.found).toBe(3);
  });

  it("writes plain changes as revisions of the editor, and leaves the rest of the scene as written", async () => {
    const { project, plan } = await corrected({ [A]: (t) => t.replace("due volte", "tre volte").replace("odore di sale", "un odore di sale") });
    expect(plan.scenes.map((s) => s.path)).toEqual([A]);
    const scene = plan.scenes[0];
    expect(scene.changes).toBe(2);
    expect(scene.after).toContain("[[Renzo Tramaglino|Renzo]] bussò {--due --}{>>@Editor 2026-12-31<<}{++tre ++}{>>@Editor 2026-12-31<<}volte.");
    expect(scene.after).toContain("portava {++un ++}{>>@Editor 2026-12-31<<}odore di sale.");
    expect(await applyCorrected(project, plan, "Prima delle correzioni")).toBe(1);
    const saved = await project.fs.readText(A);
    expect(saved.startsWith("---\npov: Anna\n---\n")).toBe(true);
    expect(saved).toContain("{++tre ++}");
  });

  it("keeps the names on changes tracked in Word, and brings comments and replies back", async () => {
    const { plan } = await corrected({
      [B]: (t) => t.replace("{>>@luca 2026-10-02: tenere?<<}", "{>>@luca 2026-10-02: tenere?<<}{>>@elena 2026-11-03: sì, ma più breve<<}").replace("ancora il tavolo", "{--ancora --}{>>@elena 2026-11-03<<}il tavolo"),
      [C]: (t) => t.replace("Nevicò per tre giorni di seguito.", "{==Nevicò per tre giorni di seguito.==}{>>@elena 2026-11-04: bell'attacco<<}"),
    });
    const [house, snow] = plan.scenes;
    expect(house.after).toContain("{==Le finestre davano sul porto.==}{>>@luca 2026-10-02: tenere?<<}{>>@elena 2026-11-03: sì, ma più breve<<}");
    expect(house.after).toContain("c'era {--ancora --}{>>@elena 2026-11-03<<}il tavolo");
    // The author's own pending revision is still there, untouched.
    expect(house.after).toContain("{--grande--}{>>@luca 2026-10-01<<}{++vasta++}{>>@luca 2026-10-01<<}");
    expect([house.changes, house.comments, house.missed.length]).toEqual([1, 1, 0]);
    expect(snow.after).toBe("{==Nevicò per tre giorni di seguito.==}{>>@elena 2026-11-04: bell'attacco<<}\n\nAl quarto giorno uscì a spalare il vialetto.\n");
  });

  it("lists what finds no place, such as a change to words the scene writes another way", async () => {
    const { plan } = await corrected({ [A]: (t) => t.replace("|Renzo]]", "|Lorenzo]]"), [B]: (t) => t.replace("{++vasta++}", "{++enorme++}") });
    expect(plan.scenes.map((s) => [s.changes, s.missed.map((m) => `${m.old}>${m.new}`)])).toEqual([
      [0, ["Renzo>Lorenzo"]],
      [0, ["vasta>enorme"]],
    ]);
    expect(plan.scenes.every((s) => s.after === s.before)).toBe(true);
  });

  it("finds the scenes by their paragraphs in a file that lost the marks", async () => {
    const { plan } = await corrected({ [C]: (t) => t.replace("tre giorni", "quattro giorni"), [B]: (t) => t.replace("suo padre", "suo nonno") }, true);
    expect(plan.unrecognised).toEqual([]);
    expect(plan.scenes.map((s) => s.path)).toEqual([B, C]);
    expect(plan.scenes[1].after).toContain("per {--tre --}{>>@Editor 2026-12-31<<}{++quattro ++}{>>@Editor 2026-12-31<<}giorni");
    expect(plan.scenes[0].after).toContain("{--padre.--}{>>@Editor 2026-12-31<<}{++nonno.++}{>>@Editor 2026-12-31<<}");
  });
});

describe("bringBack", () => {
  it("finds the words of a scene under the typography of the export", () => {
    const typeset = (t: string) => t.replace(/'/g, "’").replace(/--/g, "—").replace(/"(\S)/g, "“$1").replace(/"/g, "”");
    const original = 'Disse: "L\'ora è tarda" -- e uscì.';
    const got = bringBack(original, typeset(original), "Disse: “L’ora è tarda” — e se ne uscì.", "Editor", "2026-12-31", typeset);
    expect(got.after).toBe('Disse: "L\'ora è tarda" -- e {++se ne ++}{>>@Editor 2026-12-31<<}uscì.');
    const other = bringBack(original, typeset(original), "Disse: “L’alba è vicina” — e uscì.", "Editor", "2026-12-31", typeset);
    expect(other.after).toBe('Disse: {--"L\'ora --}{>>@Editor 2026-12-31<<}{++“L’alba ++}{>>@Editor 2026-12-31<<}è {--tarda" --}{>>@Editor 2026-12-31<<}{++vicina” ++}{>>@Editor 2026-12-31<<}-- e uscì.');
  });

  it("puts a comment at the end of words that were changed too", () => {
    const got = bringBack("Uno due tre.", "Uno due tre.", "Uno {==dua==}{>>@elena 2026-11-03: refuso?<<} tre.", "Editor", "2026-12-31");
    expect(got.after).toBe("Uno {--due --}{>>@Editor 2026-12-31<<}{++dua ++}{>>@Editor 2026-12-31<<}{>>@elena 2026-11-03: refuso?<<}tre.");
  });

  it("marks the words a comment is about where they are, also when they end inside a word", () => {
    const got = bringBack("Uno due tre. Quattro cinque.", "Uno due tre. Quattro cinque.", "Uno {==due==}{>>@elena 2026-11-03: perché?<<} tre. Quattro cinque.", "Editor", "2026-12-31");
    expect(got.after).toBe("Uno {==due==}{>>@elena 2026-11-03: perché?<<} tre. Quattro cinque.");
    expect([got.changes, got.comments]).toEqual([0, 1]);
    const part = bringBack("Uno due tre.", "Uno due tre.", "Uno d{==ue t==}{>>@elena 2026-11-03: qui<<}re.", "Editor", "2026-12-31");
    expect(part.after).toBe("Uno d{==ue t==}{>>@elena 2026-11-03: qui<<}re.");
  });

  it("puts a comment on words the export wrote another way right after them, not at the end of the scene", () => {
    const typeset = (t: string) => t.replace(/--/g, "—");
    const original = "Uno -- due tre. Quattro cinque.";
    const got = bringBack(original, typeset(original), "Uno {==—==}{>>@elena 2026-11-03: trattino?<<} due tre. Quattro cinque.", "Editor", "2026-12-31", typeset);
    expect(got.after).toBe("Uno -- {>>@elena 2026-11-03: trattino?<<}due tre. Quattro cinque.");
  });
});
