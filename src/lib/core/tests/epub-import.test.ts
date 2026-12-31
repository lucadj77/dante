import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { buildBook } from "../export/book";
import { bookToEpub } from "../export/epub";
import { readDocumentFile } from "../import/any";
import { EpubError, readEpub } from "../import/epub";
import { structure } from "../import/structure";
import { MemoryFs } from "../fs";
import { Project } from "../project";

const CONTAINER = '<container><rootfiles><rootfile full-path="OEBPS/book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>';

function epub(pages: Record<string, string>, extra: { ncx?: string; nav?: string; css?: string; guide?: string; files?: Record<string, string> } = {}): Uint8Array {
  const names = Object.keys(pages);
  const opf = `<?xml version="1.0"?><package><metadata><dc:title>Il ritorno</dc:title><dc:creator>Ada Rossi</dc:creator></metadata><manifest>
    ${names.map((n, i) => `<item id="p${i}" href="Text/${n}" media-type="application/xhtml+xml"/>`).join("")}
    ${extra.ncx ? '<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>' : ""}
    ${extra.nav ? '<item id="nav" href="nav.xhtml" properties="nav" media-type="application/xhtml+xml"/>' : ""}
    ${extra.css ? '<item id="css" href="s.css" media-type="text/css"/>' : ""}
    </manifest><spine toc="ncx">${names.map((_, i) => `<itemref idref="p${i}"/>`).join("")}</spine>${extra.guide ?? ""}</package>`;
  const files: Record<string, string> = { "META-INF/container.xml": CONTAINER, "OEBPS/book.opf": opf, ...extra.files };
  for (const [n, body] of Object.entries(pages)) files[`OEBPS/Text/${n}`] = `<html><head><title>x</title></head><body>${body}</body></html>`;
  if (extra.ncx) files["OEBPS/toc.ncx"] = `<ncx><navMap>${extra.ncx}</navMap></ncx>`;
  if (extra.nav) files["OEBPS/nav.xhtml"] = `<html><body><nav epub:type="toc"><ol>${extra.nav}</ol></nav></body></html>`;
  if (extra.css) files["OEBPS/s.css"] = extra.css;
  return zipSync(Object.fromEntries(Object.entries(files).map(([n, t]) => [n, strToU8(t)])));
}
const point = (title: string, src: string, inner = "") => `<navPoint><navLabel><text>${title}</text></navLabel><content src="Text/${src}"/>${inner}</navPoint>`;
const shown = (blocks: { kind: string; level?: number; text: string }[]) => blocks.map((b) => (b.kind === "heading" ? `${b.level}# ${b.text}` : b.text));

describe("importing an ebook", () => {
  it("takes the chapters from the table of contents and the looks from the styles", async () => {
    const bytes = epub(
      {
        "cover.xhtml": "<img src='c.jpg'/>",
        "a.xhtml": `<p class="ct">1</p><p class="ct">Il treno</p><p class="t">Perch&eacute; <span class="i">mai</span>&nbsp;partire?</p><p>&nbsp;</p><p class="c">Fine <b>prima</b></p><p class="c">* * *</p><p>Dopo.</p>`,
        "b.xhtml": `<p>Continua nel file seguente.</p><h2 id="c2"><span>Capitolo 2: La casa</span></h2><blockquote><p>Una lettera</p></blockquote><ul><li>pane</li><li><p>vino</p></li></ul><h3>Sera</h3><p>1. Non è un elenco<br/>secondo verso</p>`,
      },
      {
        ncx: point("Copertina", "cover.xhtml") + point("Parte prima", "a.xhtml", point("1. Il treno", "a.xhtml") + point("La casa", "b.xhtml#c2")),
        css: "/* x */ .i { font-style: italic } p.c, .ct { text-align:center; } .ct{font-weight:700}",
        guide: '<guide><reference type="cover" href="Text/cover.xhtml"/></guide>',
      },
    );
    const content = await readDocumentFile(bytes, "Libro.EPUB");
    expect([content.title, content.author]).toEqual(["Il ritorno", "Ada Rossi"]);
    const lines = shown(content.blocks);
    expect(lines.slice(0, 3)).toEqual(["1# Parte prima", "2# 1. Il treno", "Perché *mai*\u00a0partire?"]);
    expect(lines[3]).toBe("");
    expect(lines[4]).toContain("Fine **prima**");
    expect(lines[4]).not.toBe("Fine **prima**");
    expect(lines.slice(5)).toEqual(["* * *", "Dopo.", "Continua nel file seguente.", "2# Capitolo 2: La casa", "> Una lettera", "- pane", "- vino", "5# Sera", "1\\. Non è un elenco\nsecondo verso"]);
  });

  it("brings footnotes back into the text, declared or only linked both ways", async () => {
    const { blocks } = await readEpub(
      epub(
        {
          "a.xhtml": `<h1>Uno</h1><p>Ciao<sup><a epub:type="noteref" href="#n1">1</a></sup>, disse. <a href="n.xhtml#x" id="r2">[2]</a></p><p>Nel <a href="b.xhtml">secondo</a> capitolo.</p><aside epub:type="footnote" id="n1"><p>1. Un <i>saluto</i>.</p></aside>`,
          "b.xhtml": "<h1>Due</h1><p>Testo.</p>",
          "n.xhtml": `<h1>Note</h1><p><a id="x" href="a.xhtml#r2">2</a> Altra nota [sic].</p>`,
        },
        { nav: '<li><a href="Text/a.xhtml">Uno</a></li><li><a href="Text/b.xhtml">Due</a></li>' },
      ),
    );
    expect(shown(blocks).slice(0, 5)).toEqual(["1# Uno", "Ciao^[Un saluto.], disse.^[Altra nota \\[sic\\].]", "Nel secondo capitolo.", "1# Due", "Testo."]);
  });

  it("makes a chapter of each file when the book names none", async () => {
    const { blocks } = await readEpub(epub({ "a.xhtml": "<div>Primo.</div>", "b.xhtml": "<div>Secondo.<div>Terzo.</div></div>" }));
    expect(shown(blocks)).toEqual(["1# 1", "Primo.", "1# 2", "Secondo.", "Terzo."]);
  });

  it("says why a book cannot be read", async () => {
    const drm = '<encryption><EncryptedData><EncryptionMethod Algorithm="http://www.w3.org/2001/04/xmlenc#aes128-cbc"/></EncryptedData></encryption>';
    const fonts = '<encryption><EncryptedData><EncryptionMethod Algorithm="http://www.idpf.org/2008/embedding"/></EncryptedData></encryption>';
    const reason = (bytes: Uint8Array) => readEpub(bytes).then(() => "read", (e) => (e as EpubError).reason);
    expect(await reason(epub({ "a.xhtml": "<p>x</p>" }, { files: { "META-INF/encryption.xml": drm } }))).toBe("protected");
    expect(await reason(epub({ "a.xhtml": "<p>x</p>" }, { files: { "META-INF/encryption.xml": fonts } }))).toBe("read");
    expect(await reason(strToU8("not a zip"))).toBe("notEpub");
    expect(await reason(epub({ "a.xhtml": "<img src='a.jpg'/>" }))).toBe("empty");
  });

  it("reads back the ebook Dante makes", async () => {
    const project = await Project.open(
      new MemoryFs({
        "dante.yaml": "title: Prova\nauthor: Ada Rossi\nlanguage: it\n",
        "Manuscript/010 Ritorno/010 Arrivo.md": "Il *treno*^[Una nota.] arriva.\n\n> Citazione",
        "Manuscript/010 Ritorno/020 Casa.md": "La casa.",
        "Manuscript/020 Lettera/010 Busta.md": "Una busta.",
      }),
    );
    const content = await readEpub(bookToEpub(await buildBook(project), project.settings.export.docx, "id"));
    expect(content).toMatchObject({ title: "Prova", author: "Ada Rossi" });
    const book = structure(content.blocks, { start: "Inizio", scene: (n) => `Scena ${n}` }, content.title);
    const chapters = book.parts.flatMap((p) => p.chapters);
    expect(chapters.map((c) => c.title)).toEqual(["Ritorno", "Lettera"]);
    expect(chapters[0].scenes.map((s) => s.text)).toEqual(["Il *treno*^[Una nota.] arriva.\n\n> Citazione", "La casa."]);
  });
});
