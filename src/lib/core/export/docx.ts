import { formatNumber } from "../numbers";
import {
  AlignmentType,
  BorderStyle,
  Bookmark,
  BookmarkEnd,
  BookmarkStart,
  Document,
  Footer,
  Header,
  HeadingLevel,
  CommentRangeEnd,
  CommentRangeStart,
  CommentReference,
  DeletedTextRun,
  FootnoteReferenceRun,
  InsertedTextRun,
  ImageRun,
  InternalHyperlink,
  LineRuleType,
  NumberFormat,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  SectionType,
  Tab,
  TabStopType,
  Table,
  TableCell,
  TableOfContents,
  TableRow,
  TextRun,
  WidthType,
  XmlComponent,
  type IParagraphStyleOptions,
  type IStylesOptions,
  type IRunOptions,
  type ISectionOptions,
} from "docx";
import { HEADING_KINDS, PAGE_SIZES, separatorParts, surnames, type DocxSettings, type GamebookExportSettings, type HeadingStyle, type Separator } from "../settings";
import type { Block, Book, BookEntry, BookImage, Run } from "./book";
import type { RunComment } from "./revisions";
import type { CellAlign } from "../tables";

/** An empty element: a setting of the document that is on. */
class Flag extends XmlComponent {
  constructor(name: string) {
    super(name);
  }
}

/** Margins that mirror each other on facing pages: a setting the library does not offer. */
function mirrorMargins(document: Document): Document {
  const { root } = document.Settings as unknown as { root: unknown[] };
  // Word wants its settings in order: this one comes after the attributes and the background.
  root.splice(2, 0, new Flag("w:mirrorMargins"));
  return document;
}

/** The colour mixed with white, `amount` of it kept: the background of a gamebook's box. */
export function pale(color: string, amount = 0.12): string {
  const n = Number.parseInt(color.replace("#", ""), 16);
  const mix = (c: number) => Math.round(255 - (255 - c) * amount).toString(16).padStart(2, "0");
  return `${mix((n >> 16) & 255)}${mix((n >> 8) & 255)}${mix(n & 255)}`.toUpperCase();
}

/**
 * A paragraph in a gamebook's box: a border and a light background of the box's colour.
 * Word joins the borders of paragraphs that have the same ones into a single frame.
 */
function frame(block: Block) {
  if (!block.box) return {};
  const color = block.box.color.replace("#", "").toUpperCase();
  const side = { style: BorderStyle.SINGLE, size: 6, color, space: 6 };
  return {
    border: { top: side, bottom: side, left: { ...side, size: 18 }, right: side },
    shading: { type: ShadingType.CLEAR, color: "auto", fill: pale(block.box.color) },
    indent: { left: 170, right: 170, firstLine: 0 },
  };
}

const CELL_ALIGN: Record<string, (typeof AlignmentType)[keyof typeof AlignmentType]> = {
  left: AlignmentType.LEFT,
  center: AlignmentType.CENTER,
  right: AlignmentType.RIGHT,
};

/**
 * An image run at its size, made smaller to fit `maxWidth` pixels. Inside a line of text
 * of `fontSize` points, it is lowered so that its middle sits at the middle of the
 * lowercase letters, as the editor shows it.
 */
function imageRun(image: BookImage, maxWidth: number, fontSize?: number): ImageRun {
  const scale = Math.min(1, maxWidth / image.width);
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const type = image.mime === "image/jpeg" ? "jpg" : image.mime === "image/gif" ? "gif" : "png";
  // In half points, as every word processor reads it; the library's type wants a unit.
  const raise = fontSize ? Math.round((fontSize * 0.25 - (height * 0.75) / 2) * 2) : 0;
  return new ImageRun({
    type,
    data: image.data,
    transformation: { width, height },
    altText: image.alt ? { name: image.alt, description: image.alt, title: image.alt } : undefined,
    run: raise ? { position: String(raise) as `${number}pt` } : undefined,
  });
}

/** A Markdown table as a Word table across the text width, header row repeated on each page. */
function table(align: CellAlign[], header: Run[][], rows: Run[][][]): Table {
  const row = (cells: Run[][], head: boolean) =>
    new TableRow({
      tableHeader: head,
      children: cells.map(
        (cell, i) =>
          new TableCell({
            children: [new Paragraph({ style: "TableText", alignment: CELL_ALIGN[align[i] ?? "left"], children: paragraphRuns(head ? cell.map((r) => ({ ...r, bold: true })) : cell) })],
          }),
      ),
    });
  return new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [row(header, true), ...rows.map((r) => row(r, false))] });
}

// Every paragraph uses a named Word style and carries no direct formatting, so that
// changing a style in Word (Normal, Heading 1…) changes all the text that uses it.

const TWIPS_PER_CM = 566.93;
/** How far each level of a list goes in, and how far its text from its bullet: Word's 0.63 cm. */
const LIST_INDENT = 357;
const HEADINGS = [
  HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3,
  HeadingLevel.HEADING_4, HeadingLevel.HEADING_5, HeadingLevel.HEADING_6,
];

/** Headings of the paratext, in the language of the novel. */
export const PARATEXT_LABELS: Record<string, { authorNote: string; acknowledgements: string; contents: string }> = {
  en: { authorNote: "Author’s note", acknowledgements: "Acknowledgements", contents: "Contents" },
  it: { authorNote: "Nota dell’autore", acknowledgements: "Ringraziamenti", contents: "Indice" },
  es: { authorNote: "Nota del autor", acknowledgements: "Agradecimientos", contents: "Índice" },
  fr: { authorNote: "Note de l’auteur", acknowledgements: "Remerciements", contents: "Table des matières" },
};

/** Whether the book gets a table of contents: asked for, and with headings to list. */
export function hasContents(book: Book, opts: DocxSettings): boolean {
  return opts.toc && !book.gamebook && book.entries.some((e) => e.heading);
}

/** The footnotes of the document being written, by the number Word knows them by. */
let footnotes: Record<string, { children: Paragraph[] }> = {};

/** The call of a footnote, its text put with the document's notes. */
function footnote(items: Run[]): TextRun {
  const id = Object.keys(footnotes).length + 1;
  footnotes[id] = { children: [new Paragraph({ children: paragraphRuns(items) })] };
  return new FootnoteReferenceRun(id) as unknown as TextRun;
}

/** Changes and comments kept in the document being written (see revisions.ts). */
let changes = 0;
let comments: { id: number; author: string; date: Date; children: Paragraph[]; parentId?: number }[] = [];
/** The numbers Word knows the comments of each thread by. */
let threadIds = new Map<RunComment[], number[]>();
/** The name Word shows for a change or a comment nobody signed. */
const UNSIGNED = "Dante";

/** Where the novel ends and the pages after it begin. */
export const END_MARK = "dante_end";

/**
 * The name of the invisible bookmark at the start of a scene: from it a copy of the file
 * corrected in Word finds the scene it belongs to, whatever was changed around it.
 */
export function sceneMark(path: string): string {
  const hash = (seed: number) => {
    let h = seed;
    for (let i = 0; i < path.length; i++) h = Math.imul(h ^ path.charCodeAt(i), 0x01000193) >>> 0;
    return h.toString(16).padStart(8, "0");
  };
  return `dante_${hash(0x811c9dc5)}${hash(0x9747b28c)}`;
}

let marks = 0;
/** Puts the bookmark at the start of the first paragraph among these. */
function placeMark(pushed: readonly unknown[], name: string) {
  const first = pushed.find((b): b is Paragraph => b instanceof Paragraph);
  if (!first) return;
  const id = 1_000_000 + marks++;
  first.addRunToFront(new BookmarkEnd(id) as unknown as TextRun);
  first.addRunToFront(new BookmarkStart(name, id) as unknown as TextRun);
}

/** A day as Word writes dates; a change without a date takes today's. */
function stamp(date: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date}T00:00:00Z` : new Date().toISOString().slice(0, 19) + "Z";
}

/** Where the comments of a thread start, or where they end and Word hangs them in the margin. */
function commentMarks(mark: NonNullable<Run["comment"]>): (CommentRangeStart | CommentRangeEnd | TextRun)[] {
  let ids = threadIds.get(mark.thread);
  if (!ids) {
    // As Word does: a reply is a comment of its own on the same words, tied to the first.
    const first = comments.length;
    ids = mark.thread.map((said, i) => {
      const id = comments.length;
      comments.push({ id, author: said.author || UNSIGNED, date: new Date(stamp(said.date)), children: [new Paragraph({ children: [new TextRun(said.text)] })], ...(i ? { parentId: first } : {}) });
      return id;
    });
    threadIds.set(mark.thread, ids);
  }
  if (mark.at === "start") return ids.map((id) => new CommentRangeStart(id));
  return ids.flatMap((id) => [new CommentRangeEnd(id), new TextRun({ children: [new CommentReference(id)] })]);
}

/**
 * The runs of a paragraph; its images fit `maxWidth` pixels and sit in lines of `fontSize`
 * points. A gamebook's references lead to the bookmark of their paragraph.
 */
function paragraphRuns(items: Run[], maxWidth = 600, fontSize = 12): (TextRun | ImageRun | InternalHyperlink)[] {
  const text = (r: Run): TextRun => {
    const look = { text: r.text, italics: r.italic, bold: r.bold, strike: r.strike, font: r.code ? "Courier New" : undefined, size: r.size ? r.size * 2 : undefined };
    if (!r.rev) return new TextRun(look);
    // A change kept for Word, which shows it as its own and lets the reader accept or reject it.
    const by = { id: ++changes, author: r.rev.author || UNSIGNED, date: stamp(r.rev.date) };
    return (r.rev.kind === "ins" ? new InsertedTextRun({ ...look, ...by }) : new DeletedTextRun({ ...look, ...by })) as unknown as TextRun;
  };
  const one = (r: Run) => (r.footnote ? footnote(r.footnote) : r.image ? imageRun(r.image, maxWidth, fontSize) : r.lineBreak ? new TextRun({ break: 1 }) : text(r));
  const out: (TextRun | ImageRun | InternalHyperlink)[] = [];
  for (let i = 0; i < items.length; i++) {
    const link = items[i].link;
    if (items[i].comment) {
      out.push(...(commentMarks(items[i].comment!) as unknown as TextRun[]));
      continue;
    }
    if (!link) {
      out.push(one(items[i]));
      continue;
    }
    const group: Run[] = [];
    while (i < items.length && items[i].link === link) group.push(items[i++]);
    i--;
    out.push(new InternalHyperlink({ anchor: link, children: group.map((r) => one(r) as TextRun) }));
  }
  return out;
}

function plain(text: string, options: Partial<IRunOptions> = {}): TextRun[] {
  return text.split("\n").map((line, i) => new TextRun({ ...options, text: line, break: i > 0 ? 1 : undefined }));
}

/** Rounds to the nearest hundred, as is customary for manuscript word counts. */
export function approxWords(n: number, language: string): string {
  return formatNumber(Math.round(n / 100) * 100 || n, language);
}

/** Plain paragraphs of a paratext written as Markdown-free text. */
function textParagraphs(text: string, style: string, drop = 0): Paragraph[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p, i) => new Paragraph({ style, ...(i === 0 && drop ? { spacing: { before: drop } } : {}), children: plain(p) }));
}

function styles(opts: DocxSettings, typeset: boolean, gx?: GamebookExportSettings): IParagraphStyleOptions[] {
  const size = opts.fontSize * 2;
  const line = Math.round(240 * opts.lineSpacing);
  // A gamebook's paragraphs have their own indent, alignment and space after.
  const indent = Math.round((gx ? gx.indent : opts.indent) * TWIPS_PER_CM);
  const body = (gx ? gx.justify : typeset) ? AlignmentType.JUSTIFIED : AlignmentType.LEFT;
  const after = gx ? gx.spacing * 20 : 0;
  const centered = { alignment: AlignmentType.CENTER, indent: { firstLine: 0 } };
  return [
    {
      id: "Normal",
      name: "Normal",
      quickFormat: true,
      run: { font: opts.font, size },
      paragraph: { alignment: body, indent: { firstLine: indent }, spacing: { line, before: 0, after } },
    },
    { id: "FirstParagraph", name: "First Paragraph", basedOn: "Normal", next: "Normal", quickFormat: true, paragraph: { indent: { firstLine: 0 } } },
    { id: "BlockText", name: "Block Text", basedOn: "Normal", next: "Normal", paragraph: { indent: { left: indent, right: indent, firstLine: 0 } } },
    { id: "SceneBreak", name: "Scene Break", basedOn: "Normal", next: "FirstParagraph", quickFormat: true, paragraph: { ...centered, spacing: { before: line / 2, after: line / 2 } } },
    // An empty line of fixed height pushes openings down the page: word processors drop
    // the space before a paragraph at the top of a page.
    { id: "Title", name: "Title", basedOn: "Normal", next: "Subtitle", quickFormat: true, run: { size: typeset ? size * 3 : size, bold: typeset }, paragraph: { ...centered } },
    { id: "Subtitle", name: "Subtitle", basedOn: "Normal", next: "Normal", quickFormat: true, run: { italics: true, size: typeset ? Math.round(size * 1.4) : size }, paragraph: { ...centered, spacing: { before: 200 } } },
    { id: "Author", name: "Author", basedOn: "Normal", paragraph: { ...centered, spacing: { before: 400 } } },
    { id: "Dedication", name: "Dedication", basedOn: "Normal", run: { italics: true }, paragraph: { ...centered } },
    { id: "Epigraph", name: "Epigraph", basedOn: "Normal", run: { italics: true }, paragraph: { alignment: AlignmentType.RIGHT, indent: { left: indent * 3, firstLine: 0 } } },
    { id: "EpigraphSource", name: "Epigraph Source", basedOn: "Normal", paragraph: { alignment: AlignmentType.RIGHT, indent: { firstLine: 0 }, spacing: { before: 120 } } },
    { id: "Colophon", name: "Colophon", basedOn: "Normal", run: { size: Math.max(16, size - 4) }, paragraph: { ...centered, spacing: { line: 240 } } },
    // Paragraphs the author aligned, without the first-line indent.
    { id: "Centered", name: "Centered", basedOn: "Normal", next: "Normal", paragraph: { ...centered } },
    { id: "RightAligned", name: "Right Aligned", basedOn: "Normal", next: "Normal", paragraph: { alignment: AlignmentType.RIGHT, indent: { firstLine: 0 } } },
    { id: "TableText", name: "Table Text", basedOn: "Normal", paragraph: { indent: { firstLine: 0 }, spacing: { line: 240, before: 40, after: 40 } } },
    { id: "Caption", name: "Caption", basedOn: "Normal", next: "Normal", quickFormat: true, run: { italics: true, size: Math.max(16, size - 2) }, paragraph: { indent: { firstLine: 0 }, spacing: { line: 240, before: 60, after: line / 2 } } },
    { id: "Figure", name: "Figure", basedOn: "Normal", next: "Normal", paragraph: { indent: { firstLine: 0 }, spacing: { line: 240, before: line / 2, after: line / 2 } } },
    // Lists hang: the bullet or number sits out, the lines of the text under one another.
    { id: "ListParagraph", name: "List Paragraph", basedOn: "Normal", quickFormat: true, paragraph: { indent: { firstLine: 0 } } },
    { id: "Code", name: "Code", basedOn: "Normal", paragraph: { indent: { firstLine: 0 } }, run: { font: "Courier New" } },
  ];
}

/** Which of Word's heading styles the parts, chapters and scenes of this book take. */
type HeadingLevels = { part?: number; chapter: number; scene?: number };

function headingStyles(opts: DocxSettings, typeset: boolean, levels: HeadingLevels) {
  const size = opts.fontSize * 2;
  const line = Math.round(240 * opts.lineSpacing);
  const base = { font: opts.font, color: "000000" };
  const centered = { alignment: AlignmentType.CENTER, indent: { firstLine: 0 } };
  const ALIGN = { left: AlignmentType.LEFT, center: AlignmentType.CENTER, right: AlignmentType.RIGHT };
  /** The writer's choices for a level, in half points and twentieths of a point. */
  const chosen = (h: HeadingStyle) => ({
    run: { ...base, font: h.font || opts.font, size: Math.round(h.size * 2), bold: h.bold, italics: h.italic, allCaps: h.uppercase },
    paragraph: {
      alignment: ALIGN[h.align],
      indent: { firstLine: 0 },
      spacing: { before: Math.round(h.before * 20), after: Math.round(h.after * 20), line: Math.round(240 * h.lineSpacing) },
    },
    next: "FirstParagraph",
  });
  // Word's own heading styles, so the navigation pane and the table of contents work.
  const all: NonNullable<NonNullable<IStylesOptions["default"]>["heading1"]>[] = [
    { run: { ...base, size: typeset ? Math.round(size * 1.5) : size, bold: true }, paragraph: { ...centered, spacing: { after: line } }, next: "FirstParagraph" },
    { run: { ...base, size: typeset ? Math.round(size * 1.3) : size, bold: typeset }, paragraph: { ...centered, spacing: { after: line } }, next: "FirstParagraph" },
    { run: { ...base, size, bold: false, italics: typeset }, paragraph: { ...centered, spacing: { before: line, after: line / 2 } }, next: "FirstParagraph" },
    { run: { ...base, size, italics: true }, paragraph: { ...centered, spacing: { before: line / 2, after: line / 2 } }, next: "FirstParagraph" },
    { run: { ...base, size, italics: true }, paragraph: { ...centered }, next: "FirstParagraph" },
    { run: { ...base, size, italics: true }, paragraph: { ...centered }, next: "FirstParagraph" },
  ];
  for (const kind of HEADING_KINDS) {
    const level = levels[kind];
    if (level !== undefined) all[level] = chosen(opts.headings[kind]);
  }
  return { heading1: all[0], heading2: all[1], heading3: all[2], heading4: all[3], heading5: all[4], heading6: all[5] };
}

/** Renders the book as a standard manuscript or as a typeset book. */
/** Renders the book as a Word document; `coverPng`, a 2:3 image, fills the first page. */
export function bookToDocx(book: Book, opts: DocxSettings, labels: { words: string; length?: string }, coverPng?: Uint8Array): Document {
  footnotes = {};
  changes = 0;
  marks = 0;
  comments = [];
  threadIds = new Map();
  const typeset = opts.profile === "typeset";
  const title = book.title || "Untitled";
  const hasParts = book.entries.some((e) => e.kind === "part");
  // Parts take Heading 1 when there are any; chapters and scenes move down a level.
  const partLevel = 0;
  const chapterLevel = hasParts ? 1 : 0;
  const sceneLevel = chapterLevel + 1;
  const paratextLabels = PARATEXT_LABELS[book.language.slice(0, 2)] ?? PARATEXT_LABELS.en;

  const body: (Paragraph | Table)[] = [];
  // Nothing goes before the first opening, so it needs no break.
  let started = false;

  const blank = (n: number) => {
    for (let i = 0; i < n; i++) body.push(new Paragraph({ style: "SceneBreak", children: [] }));
  };
  /** The separator's characters, with the blank lines written around them. */
  const characters = () => {
    const parts = separatorParts(opts.sceneSeparator, opts.lineSign);
    blank(parts.before);
    if (parts.lines.length) body.push(new Paragraph({ style: "SceneBreak", children: plain(parts.lines.join("\n")) }));
    blank(parts.after);
  };

  /** Adds what separates the next unit from the previous one; true when it starts a page. */
  const separate = (separator: Separator): boolean => {
    if (!started) return true;
    if (separator === "blankLine" || separator === "twoBlankLines") blank(separator === "blankLine" ? 1 : 2);
    if (separator === "characters") characters();
    return separator === "pageBreak";
  };

  /**
   * A heading that opens a page starts a section of its own and takes, as space before, how
   * far down the page it sits. Word keeps the space before of the first paragraph of a
   * section, and drops it after a plain page break: so no empty line is needed above the heading.
   */
  const splits: number[] = [];
  const toRight = opts.facing && opts.rightPage;
  const sink = (kind: "part" | "chapter") => {
    const h = opts.headings[kind];
    return { spacing: { before: Math.round((h.top / 2.54) * 1440 + h.before * 20) } };
  };
  const heading = (level: number, text: string, newPage: boolean, part = false) => {
    if (newPage) splits.push(body.length);
    body.push(new Paragraph({ heading: HEADINGS[level], ...(newPage ? sink(part ? "part" : "chapter") : {}), children: plain(text) }));
  };

  const [pageWidth] = opts.pageSize === "custom" ? [opts.pageWidth, opts.pageHeight] : (PAGE_SIZES[opts.pageSize] ?? PAGE_SIZES.a4);
  // The width between the margins, in pixels: no image is wider.
  const textWidth = Math.floor(((pageWidth - opts.margins.left - opts.margins.right) / 2.54) * 96);

  const runs = (items: Run[]) => paragraphRuns(items, textWidth, opts.fontSize);

  const blocks = (items: Block[], level: number) => {
    // No indent after a heading, a separator or a quote: the usual typographic rule.
    let first = true;
    let previous: Block | undefined;
    for (const block of items) {
      // Two boxes in a row stay two: Word would join their frames.
      if (block.box && previous?.box && previous.box.id !== block.box.id) body.push(new Paragraph({ style: "Normal", children: [] }));
      previous = block;
      if (block.type === "heading") {
        body.push(new Paragraph({ ...frame(block), heading: HEADINGS[Math.min(5, level + block.level)], children: runs(block.runs) }));
      } else if (block.type === "quote") {
        body.push(new Paragraph({ ...frame(block), style: "BlockText", children: runs(block.runs) }));
      } else if (block.type === "item") {
        const left = (block.level + 1) * LIST_INDENT;
        const lead = block.marker ? [new TextRun({ text: block.marker }), new TextRun({ children: [new Tab()] })] : [];
        body.push(
          new Paragraph({
            ...frame(block),
            style: "ListParagraph",
            indent: { left, hanging: block.marker ? LIST_INDENT : 0 },
            tabStops: [{ type: TabStopType.LEFT, position: left }],
            children: [...lead, ...runs(block.runs)],
          }),
        );
      } else if (block.type === "break") {
        characters();
      } else if (block.type === "blank") {
        body.push(new Paragraph({ ...frame(block), style: "Normal", children: [] }));
      } else if (block.type === "table") {
        body.push(table(block.align, block.header, block.rows));
        // Word needs a paragraph between two tables, or it joins them: the caption, if any.
        body.push(new Paragraph(block.caption ? { style: "Caption", alignment: AlignmentType.CENTER, children: runs(block.caption) } : { style: "TableText", children: [] }));
      } else if (block.type === "image") {
        const alignment = block.align === "center" ? AlignmentType.CENTER : block.align === "right" ? AlignmentType.RIGHT : AlignmentType.LEFT;
        body.push(new Paragraph({ ...frame(block), style: "Figure", alignment, keepNext: !!block.caption, children: [imageRun(block.image, textWidth)] }));
        if (block.caption) body.push(new Paragraph({ ...frame(block), style: "Caption", alignment, children: runs(block.caption) }));
      } else {
        const code = block.runs.every((r) => r.code);
        const style = code ? "Code" : block.align === "center" ? "Centered" : block.align === "right" ? "RightAligned" : first ? "FirstParagraph" : "Normal";
        // Left and justified differ from Normal only when the profile sets the other one.
        const alignment = block.align === "left" ? AlignmentType.LEFT : block.align === "justify" ? AlignmentType.JUSTIFIED : undefined;
        body.push(new Paragraph({ ...frame(block), style, alignment, children: runs(block.runs) }));
      }
      first = block.type !== "paragraph";
    }
  };

  const entry = (e: BookEntry) => {
    if (e.kind === "part") {
      heading(partLevel, e.heading, separate(opts.partBreak), true);
      started = true;
      return;
    }
    if (e.heading) {
      heading(chapterLevel, e.heading, separate(opts.chapterBreak));
      started = true;
    }
    e.scenes.forEach((scene, i) => {
      if (started && (i > 0 || !e.heading)) {
        const opens = separate(i > 0 ? opts.sceneBreak : opts.chapterBreak);
        // A chapter without a heading still opens a right-hand page: a section of its own.
        if (opens && i === 0 && toRight) splits.push(body.length);
        else if (opens) body.push(new Paragraph({ style: "SceneBreak", pageBreakBefore: true, children: [] }));
      }
      started = true;
      const from = body.length;
      if (scene.heading && book.gamebook) {
        // A gamebook's number: bookmarked, so that the references lead here.
        const gx = book.gamebook;
        const text = plain(scene.heading, { size: gx.size * 2, bold: gx.numberBold, italics: gx.numberItalic, font: gx.numberFont || undefined });
        body.push(new Paragraph({
          heading: HEADINGS[sceneLevel],
          alignment: gx.align === "left" ? AlignmentType.LEFT : AlignmentType.CENTER,
          children: scene.anchor ? [new Bookmark({ id: scene.anchor, children: text })] : text,
        }));
      } else if (scene.heading) body.push(new Paragraph({ heading: HEADINGS[sceneLevel], children: plain(scene.heading) }));
      blocks(scene.blocks, sceneLevel);
      if (scene.path) placeMark(body.slice(from), sceneMark(scene.path));
    });
  };
  book.entries.forEach(entry);

  // Paratext before and after the novel, each on its own page.
  const { paratext } = book;
  // Pages of the front matter start lower down, the title lower still: as space before their
  // first paragraph, each page in a section of its own, where Word keeps that space.
  const drop = typeset ? 2400 : 2880;
  const titleDrop = typeset ? 3600 : 4320;
  const front: (Paragraph | Table | TableOfContents)[][] = [];
  if (paratext.dedication.trim()) {
    front.push(textParagraphs(paratext.dedication, "Dedication", drop));
  }
  if (paratext.epigraph.trim()) {
    const page = textParagraphs(paratext.epigraph, "Epigraph", drop);
    if (paratext.epigraphSource.trim()) page.push(new Paragraph({ style: "EpigraphSource", children: plain(paratext.epigraphSource.trim()) }));
    front.push(page);
  }
  const back: Paragraph[][] = [];
  const backPage = (label: string, text: string) => {
    if (!text.trim()) return;
    const paragraphs = text
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p, i) => new Paragraph({ style: i === 0 ? "FirstParagraph" : "Normal", children: plain(p) }));
    back.push([new Paragraph({ heading: HEADINGS[chapterLevel], ...sink("chapter"), children: plain(label) }), ...paragraphs]);
  };
  backPage(paratextLabels.authorNote, paratext.authorNote);
  backPage(paratextLabels.acknowledgements, paratext.acknowledgements);
  if (paratext.colophon.trim()) back.push(textParagraphs(paratext.colophon, "Colophon"));
  placeMark(back.flat(), END_MARK);

  const titlePage: (Paragraph | Table)[] = [];
  if (opts.titlePage) {
    if (typeset) {
      titlePage.push(
        new Paragraph({ style: "Title", spacing: { before: titleDrop }, children: plain(title) }),
      );
      if (book.subtitle) titlePage.push(new Paragraph({ style: "Subtitle", children: plain(book.subtitle) }));
      titlePage.push(
        new Paragraph({ style: "Author", children: plain("❧") }),
        new Paragraph({ style: "Author", children: plain(book.author) }),
      );
    } else {
      titlePage.push(
        new Paragraph({ style: "FirstParagraph", children: plain(book.author) }),
        new Paragraph({ style: "FirstParagraph", alignment: AlignmentType.RIGHT, children: plain(labels.length ?? `${approxWords(book.words, book.language)} ${labels.words}`) }),
        new Paragraph({ style: "Title", spacing: { before: titleDrop }, children: plain(title.toUpperCase()) }),
      );
      if (book.subtitle) titlePage.push(new Paragraph({ style: "Subtitle", children: plain(book.subtitle) }));
      titlePage.push(new Paragraph({ style: "Author", children: plain(book.author) }));
    }
  }

  const [width, height] = opts.pageSize === "custom" ? [opts.pageWidth, opts.pageHeight] : PAGE_SIZES[opts.pageSize] ?? PAGE_SIZES.a4;
  const twips = (cm: number) => Math.round((cm / 2.54) * 1440);
  // Header and footer sit halfway into their margin, never further than on office paper.
  const m = opts.margins;
  const page = {
    size: { width: twips(width), height: twips(height) },
    margin: { top: twips(m.top), bottom: twips(m.bottom), left: twips(m.left), right: twips(m.right), header: twips(Math.min(1.25, m.top / 2)), footer: twips(Math.min(1.25, m.bottom / 2)) },
  };

  const surname = surnames(book.authors);
  const header = !opts.header
    ? undefined
    : typeset
      ? new Header({ children: [new Paragraph({ style: "Colophon", children: plain(title, { italics: true }) })] })
      : new Header({
          children: [
            new Paragraph({
              style: "FirstParagraph",
              alignment: AlignmentType.RIGHT,
              children: [new TextRun(`${surname} / ${title.toUpperCase()} / `), new TextRun({ children: [PageNumber.CURRENT] })],
            }),
          ],
        });
  // A typeset book numbers its pages at the foot; a manuscript has the number in the header.
  const footer = typeset ? new Footer({ children: [new Paragraph({ style: "Colophon", children: [new TextRun({ children: [PageNumber.CURRENT] })] })] }) : undefined;

  // On facing pages the left one mirrors the right one; a typeset book has the author there.
  const evenHeader = !opts.facing || !header
    ? undefined
    : typeset
      ? new Header({ children: [new Paragraph({ style: "Colophon", children: plain(book.author || title, { italics: true }) })] })
      : new Header({
          children: [
            new Paragraph({
              style: "FirstParagraph",
              alignment: AlignmentType.LEFT,
              children: [new TextRun({ children: [PageNumber.CURRENT] }), new TextRun(` / ${surname} / ${title.toUpperCase()}`)],
            }),
          ],
        });
  const headers = header && (evenHeader ? { default: header, even: evenHeader } : { default: header });
  const footers = footer && (opts.facing ? { default: footer, even: footer } : { default: footer });
  /** Front matter and the text open on a right-hand page; chapters too, unless the writer said no. */
  const right = opts.facing ? SectionType.ODD_PAGE : SectionType.NEXT_PAGE;
  const next = toRight ? SectionType.ODD_PAGE : SectionType.NEXT_PAGE;

  const sections: ISectionOptions[] = [];
  if (coverPng) {
    // The cover on a page of its own without margins, as large as the page allows.
    const px = (cm: number) => Math.floor((cm / 2.54) * 96);
    // A little under the page height, or Word moves the image to a page of its own.
    const scale = Math.min(px(width) / 2, (px(height) * 0.98) / 3);
    sections.push({
      properties: { page: { size: page.size, margin: { top: 0, bottom: 0, left: 0, right: 0, header: 0, footer: 0 } } },
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 0, line: 240, lineRule: LineRuleType.AUTO },
          children: [new ImageRun({ type: "png", data: coverPng, transformation: { width: Math.floor(scale * 2), height: Math.floor(scale * 3) } })],
        }),
      ],
    });
  }
  // The table of contents: Word fills it in, with the page numbers, when the file is opened.
  const contents = hasContents(book, opts);
  if (contents) {
    front.push([
      new Paragraph({ style: "Centered", keepNext: true, spacing: { before: drop }, children: plain(paratextLabels.contents, { bold: true }) }),
      new Paragraph({ style: "Normal", children: [] }),
      new TableOfContents(paratextLabels.contents, { hyperlink: true, headingStyleRange: `1-${chapterLevel + 1}` }),
    ]);
  }
  // The text before the first opening, then one piece for each part, chapter and back page that opens a page.
  const cuts = [...new Set(splits)].filter((at) => at > 0);
  const lead = splits.includes(0) ? [] : body.slice(0, cuts[0] ?? body.length);
  const starts = splits.includes(0) ? [0, ...cuts] : cuts;
  const text = [lead, ...starts.map((at, i) => body.slice(at, starts[i + 1] ?? body.length)), ...back].filter((piece) => piece.length);
  const frontPages = [titlePage, ...front].filter((piece) => piece.length);
  if (typeset) {
    // Title page and front matter have no header and no page number; the text starts at page 1.
    for (const children of frontPages) sections.push({ properties: opts.facing ? { page, type: right } : { page }, children });
    text.forEach((children, i) =>
      sections.push({
        properties: { page: i === 0 ? { ...page, pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL } } : page, type: i === 0 ? right : next },
        headers,
        footers,
        children,
      }),
    );
  } else {
    // A manuscript counts its pages from the title page, which alone has no header.
    [...frontPages, ...text].forEach((children, i) =>
      sections.push({
        properties: i === 0 ? { titlePage: opts.titlePage, page, type: opts.facing ? right : undefined } : { page, type: i <= frontPages.length ? right : next },
        headers: headers && (i === 0 ? { ...headers, first: new Header({ children: [] }) } : headers),
        children,
      }),
    );
  }

  // A book without text is still a document.
  if (!sections.length) sections.push({ properties: { page }, children: [] });

  const document = new Document({
    evenAndOddHeaderAndFooters: opts.facing,
    creator: book.author,
    title,
    // Word asks to update the table of contents on opening: that is when it gets its page numbers.
    features: contents ? { updateFields: true } : undefined,
    footnotes,
    comments: comments.length ? { children: comments } : undefined,
    styles: {
      default: {
        document: { run: { font: opts.font, size: opts.fontSize * 2 } },
        ...headingStyles(opts, typeset, { part: hasParts ? partLevel : undefined, chapter: chapterLevel, scene: book.gamebook ? undefined : sceneLevel }),
      },
      paragraphStyles: styles(opts, typeset, book.gamebook),
    },
    sections,
  });
  return opts.facing ? mirrorMargins(document) : document;
}

export async function docxBytes(document: Document): Promise<Uint8Array> {
  const blob = await Packer.toBlob(document);
  return new Uint8Array(await blob.arrayBuffer());
}
