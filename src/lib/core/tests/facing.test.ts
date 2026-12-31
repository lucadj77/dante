import { unzipSync } from "fflate";
import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildBook } from "../export/book";
import { bookToDocx, docxBytes } from "../export/docx";
import { bookToTypst } from "../export/typst";
import { MemoryFs } from "../fs";
import { Project } from "../project";
import { parseSettings, serializeSettings } from "../settings";

const LONG = Array.from({ length: 60 }, (_, i) => `Paragraph ${i} of a chapter that goes on for more than a page.`).join("\n\n");

async function made(yaml: string) {
  const project = await Project.open(
    new MemoryFs({
      "dante.yaml": `title: The return\nauthor: Ada Rossi\nexport:\n  paratext:\n    dedication: To M.\n    acknowledgements: Thanks.\n  docx:\n${yaml}`,
      "Manuscript/010 One/010 A.md": LONG,
      "Manuscript/020 Two/010 B.md": "Short.",
      "Manuscript/030 Three/010 C.md": "Short too.",
    }),
  );
  const book = await buildBook(project);
  const opts = project.settings.export.docx;
  const bytes = await docxBytes(bookToDocx(book, opts, { words: "words" }));
  const typst = bookToTypst(book, opts, { words: "words" });
  // To look at the pages with a real program: DUMP=/tmp/dir npx vitest run facing
  if (process.env.DUMP) {
    writeFileSync(`${process.env.DUMP}/${opts.profile}${opts.rightPage ? "" : "-next"}.docx`, bytes);
    writeFileSync(`${process.env.DUMP}/${opts.profile}${opts.rightPage ? "" : "-next"}.typ`, typst);
  }
  const parts = unzipSync(bytes);
  const xml = (name: string) => new TextDecoder().decode(parts[name]);
  return { document: xml("word/document.xml"), settings: xml("word/settings.xml"), names: Object.keys(parts), typst };
}

describe("facing pages", () => {
  it("are off until the writer asks for them", async () => {
    const { document, settings, typst } = await made("    profile: typeset\n");
    expect(settings).not.toContain("mirrorMargins");
    expect(document).not.toContain("oddPage");
    expect(document).not.toContain('w:type="even"');
    expect(typst).not.toContain('to: "odd"');
    expect(typst).toContain("left: 2");
  });

  for (const profile of ["typeset", "manuscript"]) {
    it(`mirror margins and headers and open chapters on the right (${profile})`, async () => {
      const { document, settings, typst } = await made(`    profile: ${profile}\n    facing: true\n    margins:\n      left: 3\n      right: 1.5\n`);
      expect(settings).toContain("<w:mirrorMargins/>");
      expect(settings).toMatch(/<w:evenAndOddHeaders\s*\/>/);
      // Word wants the settings in the order of the format.
      expect(settings.indexOf("mirrorMargins")).toBeGreaterThan(settings.indexOf("displayBackgroundShape"));
      expect(settings.indexOf("mirrorMargins")).toBeLessThan(settings.indexOf("evenAndOddHeaders"));
      // Title page, dedication, three chapters, acknowledgements.
      expect(document.match(/<w:type w:val="oddPage"\/>/g)).toHaveLength(6);
      expect(document).toMatch(/<w:headerReference w:type="even"/);
      expect(typst).toContain("inside: 3cm, outside: 1.5cm), binding: left");
      expect(typst.match(/to: "odd"/g)).toHaveLength(6);
    });
  }

  it("leave chapters on the next page when the writer prefers it", async () => {
    const { document, typst } = await made("    facing: true\n    rightPage: false\n");
    // Title page, dedication and the start of the text.
    expect(document.match(/<w:type w:val="oddPage"\/>/g)).toHaveLength(3);
    expect(document.match(/<w:type w:val="nextPage"\/>/g)).toHaveLength(3);
    expect(typst.match(/to: "odd"/g)).toHaveLength(3);
  });

  it("are kept with the other choices", () => {
    const settings = parseSettings("export:\n  docx:\n    facing: true\n    rightPage: false\n");
    expect(settings.export.docx).toMatchObject({ facing: true, rightPage: false });
    expect(parseSettings(serializeSettings(settings)).export.docx).toMatchObject({ facing: true, rightPage: false });
  });
});
