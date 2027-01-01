// Reads an ebook (.epub) as headings and paragraphs: the files of the book in reading order,
// with the chapters its table of contents names. Bold, italic, strikethrough, highlighting,
// centred and right-aligned paragraphs, lists, quotations and footnotes are kept, from the
// tags or from the book's own style sheets. Cover, title page and contents are left out, and
// images too. A book protected against copying cannot be read.

import { setAlignment, type Align } from "../alignment";
import { escapeStart, renderFormatted, type DocBlock, type DocxContent, type Format } from "./docx";
import { SCENE_BREAK } from "./structure";
import { unzip } from "./unzip";
import { child, childrenNamed, descendants, isElement, parseXml, textOf, type XmlElement } from "./xml";

/** Why an ebook cannot be read, as a word the app turns into a sentence. */
export class EpubError extends Error {
  constructor(readonly reason: "notEpub" | "protected" | "empty") {
    super(reason);
  }
}

// The names HTML gives to characters, from 160 on; XML knows only five of them.
const LATIN =
  "nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml".split(" ");
const NAMED: Record<string, string> = {
  ndash: "–", mdash: "—", lsquo: "‘", rsquo: "’", sbquo: "‚", ldquo: "“", rdquo: "”", bdquo: "„", lsaquo: "‹", rsaquo: "›",
  hellip: "…", bull: "•", dagger: "†", Dagger: "‡", euro: "€", trade: "™", ensp: " ", emsp: " ", thinsp: " ", OElig: "Œ", oelig: "œ", Scaron: "Š", scaron: "š", zwnj: "", zwj: "",
};
LATIN.forEach((name, i) => (NAMED[name] = String.fromCharCode(160 + i)));

const parse = (html: string): XmlElement => parseXml(html.replace(/&([A-Za-z]+\d*);/g, (all, name: string) => NAMED[name] ?? all));

const BLOCKS = new Set(
  "address article aside blockquote body center dd div dl dt fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hr li main nav ol p pre section table tbody td tfoot th thead tr ul".split(" "),
);
const LEFT_OUT = new Set(["head", "script", "style", "img", "svg", "audio", "video", "object", "iframe", "math", "rt", "rp"]);

/** Resolves `../Text/a.xhtml` against the file that names it. */
function resolvePath(from: string, href: string): string {
  let clean = href;
  try {
    clean = decodeURIComponent(href);
  } catch {
    // A stray "%": the name is taken as written.
  }
  const out = from.split("/").slice(0, -1);
  for (const part of clean.split("/")) {
    if (part === "..") out.pop();
    else if (part && part !== ".") out.push(part);
  }
  return out.join("/");
}

interface Look {
  format: Format;
  align?: Align | null;
}

function lookOf(declarations: string): Look {
  const value = (name: string) => new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;!]+)`, "i").exec(declarations)?.[1].trim().toLowerCase();
  const format: Format = {};
  const style = value("font-style");
  if (style) format.italic = style === "italic" || style.startsWith("oblique");
  const weight = value("font-weight");
  if (weight) format.bold = weight === "bold" || weight === "bolder" || Number(weight) >= 600;
  if (value("text-decoration")?.includes("line-through")) format.strike = true;
  const align = value("text-align");
  return { format, align: align === undefined ? undefined : align === "center" || align === "right" ? align : null };
}

/** The style sheets of the book, for the plain rules: a tag, a class, or a tag with a class. */
function readCss(css: string): Map<string, Look> {
  const rules = new Map<string, Look>();
  for (const m of css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const look = lookOf(m[2]);
    if (!Object.keys(look.format).length && look.align === undefined) continue;
    for (const selector of m[1].split(",")) {
      const name = selector.trim();
      if (!/^[\w-]*(\.[\w-]+)?$/.test(name) || !name) continue;
      const before = rules.get(name);
      rules.set(name, { format: { ...before?.format, ...look.format }, align: look.align === undefined ? before?.align : look.align });
    }
  }
  return rules;
}

interface Entry {
  file: string;
  /** The id of the place in the file, or "" for its start. */
  id: string;
  title: string;
  depth: number;
}

const typeOf = (e: XmlElement) => `${e.attrs["epub:type"] ?? ""} ${e.attrs.role ?? ""}`;
const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

/** The table of contents: the one of EPUB 3, a list of links, or that of EPUB 2. */
function readNav(nav: XmlElement, path: string): Entry[] {
  const out: Entry[] = [];
  const toc = descendants(nav, "nav").find((n) => /\btoc\b/.test(typeOf(n))) ?? descendants(nav, "nav")[0];
  const visit = (list: XmlElement, depth: number) => {
    for (const li of childrenNamed(list, "li")) {
      const link = child(li, "a") ?? descendants(li, "a").find((a) => !descendants(li, "ol").some((o) => descendants(o, "a").includes(a)));
      if (link?.attrs.href) {
        const [file, id = ""] = link.attrs.href.split("#");
        out.push({ file: file ? resolvePath(path, file) : path, id, title: oneLine(textOf(link)), depth });
      }
      for (const inner of childrenNamed(li, "ol")) visit(inner, depth + 1);
    }
  };
  for (const list of toc ? childrenNamed(toc, "ol") : []) visit(list, 1);
  return out;
}

function readNcx(ncx: XmlElement, path: string): Entry[] {
  const out: Entry[] = [];
  const visit = (parent: XmlElement, depth: number) => {
    for (const point of childrenNamed(parent, "navPoint")) {
      const [file, id = ""] = (child(point, "content")?.attrs.src ?? "").split("#");
      const label = child(point, "navLabel");
      if (file && label) out.push({ file: resolvePath(path, file), id, title: oneLine(textOf(label)), depth });
      visit(point, depth + 1);
    }
  };
  for (const map of descendants(ncx, "navMap")) visit(map, 1);
  return out;
}

/** One file of the book, with what is needed to find a place in it. */
interface Page {
  path: string;
  body: XmlElement;
  ids: Map<string, XmlElement>;
  parents: Map<XmlElement, XmlElement>;
}

function openPage(path: string, html: string): Page {
  const root = parse(html);
  const body = descendants(root, "body")[0] ?? root;
  const ids = new Map<string, XmlElement>();
  const parents = new Map<XmlElement, XmlElement>();
  const visit = (e: XmlElement) => {
    const id = e.attrs.id ?? (e.name === "a" ? e.attrs.name : undefined);
    if (id && !ids.has(id)) ids.set(id, e);
    for (const c of e.children) {
      if (!isElement(c)) continue;
      parents.set(c, e);
      visit(c);
    }
  };
  visit(body);
  return { path, body, ids, parents };
}

const NOTE_CALL = /^[[(]?\s*(\d{1,4}|[*†‡]{1,3}|[a-z])\s*[\])]?$/i;
const NOTE_TYPE = /footnote|rearnote|endnote/;

/** The footnotes: their text by the link that calls them, and the elements that hold them. */
function readNotes(pages: Map<string, Page>): { calls: Map<XmlElement, string>; held: Set<XmlElement> } {
  const calls = new Map<XmlElement, string>();
  const held = new Set<XmlElement>();
  // A note and its call link to each other: the call is the one that comes first.
  const order = new Map<XmlElement, number>();
  for (const page of pages.values()) for (const e of [page.body, ...page.parents.keys()]) order.set(e, order.size);
  for (const page of pages.values()) {
    for (const link of descendants(page.body, "a")) {
      const href = link.attrs.href ?? "";
      const at = href.indexOf("#");
      const label = oneLine(textOf(link));
      if (at < 0 || !label) continue;
      const declared = /noteref/.test(typeOf(link));
      if (!declared && !NOTE_CALL.test(label)) continue;
      const target = pages.get(at ? resolvePath(page.path, href.slice(0, at)) : page.path);
      const mark = target?.ids.get(href.slice(at + 1));
      if (!target || !mark) continue;
      // The note is the block around the mark: the mark itself may be only the number.
      let note = mark;
      while (!BLOCKS.has(note.name) && target.parents.has(note)) note = target.parents.get(note)!;
      if (note === target.body || /^h\d$/.test(note.name)) continue;
      // Without a word from the book, a note is what links back to its call.
      const back = descendants(note, "a").filter((a) => /#/.test(a.attrs.href ?? "") && (NOTE_CALL.test(oneLine(textOf(a))) || /backlink/.test(typeOf(a)) || /^[↩↑←^]/.test(oneLine(textOf(a)))));
      if (order.get(mark)! < order.get(link)! || descendants(note, "a").includes(link)) continue;
      if (!declared && !NOTE_TYPE.test(typeOf(note)) && !back.length) continue;
      const skip = new Set(back);
      const words = (e: XmlElement): string => e.children.map((c) => (isElement(c) ? (skip.has(c) ? "" : BLOCKS.has(c.name) ? ` ${words(c)} ` : words(c)) : c)).join("");
      const text = oneLine(words(note)).replace(/^[[(]?\s*(\d{1,4}|[*†‡]{1,3})?\s*[\])]?[.:]?\s+(?=\S)|^[.:\])]\s*/, "");
      if (!text) continue;
      calls.set(link, text);
      held.add(note);
    }
  }
  return { calls, held };
}

const noteMark = (text: string) => `^[${renderFormatted([{ text, format: {} }]).replace(/\\?([[\]])/g, "\\$1")}]`;

/** Reads the blocks of the book's files, one after the other. */
function readPages(pages: Page[], css: Map<string, Look>, notes: ReturnType<typeof readNotes>): { blocks: DocBlock[]; places: Map<XmlElement, number>; starts: Map<Page, number> } {
  const blocks: DocBlock[] = [];
  /** The first block written after each element opened. */
  const places = new Map<XmlElement, number>();
  const starts = new Map<Page, number>();

  const own = (e: XmlElement): Look => {
    const looks = [css.get(e.name), ...(e.attrs.class ?? "").split(/\s+/).filter(Boolean).flatMap((c) => [css.get(`.${c}`), css.get(`${e.name}.${c}`)]), e.attrs.style ? lookOf(e.attrs.style) : undefined];
    const out: Look = { format: {} };
    if (e.name === "b" || e.name === "strong") out.format.bold = true;
    if (e.name === "i" || e.name === "em" || e.name === "cite" || e.name === "dfn") out.format.italic = true;
    if (e.name === "s" || e.name === "del" || e.name === "strike") out.format.strike = true;
    if (e.name === "mark") out.format.highlight = true;
    if (e.name === "center") out.align = "center";
    if (e.attrs.align === "center" || e.attrs.align === "right") out.align = e.attrs.align;
    for (const look of looks) {
      if (!look) continue;
      Object.assign(out.format, look.format);
      if (look.align !== undefined) out.align = look.align;
    }
    return out;
  };

  /** Inline content as Markdown; a heading keeps no emphasis of its own. */
  const inline = (nodes: XmlElement["children"], base: Format, heading: boolean): string => {
    let out = "";
    let pieces: { text: string; format: Format }[] = [];
    const flush = () => {
      out += renderFormatted(pieces);
      pieces = [];
    };
    const visit = (items: XmlElement["children"], format: Format) => {
      for (const c of items) {
        if (!isElement(c)) {
          // Line ends of the file are only spaces; a non-breaking one stays.
          const text = c.replace(/[ \t\r\n\f]+/g, " ").replace(/­/g, "");
          if (text) pieces.push({ text, format });
          continue;
        }
        places.set(c, blocks.length);
        if (LEFT_OUT.has(c.name)) continue;
        if (c.name === "br") {
          flush();
          out += "\n";
          continue;
        }
        const note = notes.calls.get(c);
        if (note) {
          flush();
          if (!heading) out = out.replace(/ $/, "") + noteMark(note);
          continue;
        }
        visit(c.children, heading ? {} : { ...format, ...own(c).format });
      }
    };
    visit(nodes, heading ? {} : base);
    flush();
    return out.replace(/ {2,}/g, " ").replace(/ *\n */g, "\n").replace(/^[ \n]+|[ \n]+$/g, "");
  };

  const paragraph = (nodes: XmlElement["children"], look: Look, lead: string) => {
    const at = blocks.length;
    const text = inline(nodes, look.format, false);
    const bare = text.replace(/\\/g, "").trim();
    if (!text.replace(/ /g, " ").trim()) {
      // An empty paragraph is a space the book leaves; one that only held a picture is nothing.
      if (!nodes.some((n) => isElement(n) && (LEFT_OUT.has(n.name) || descendants(n, "img").length || descendants(n, "svg").length)) && !lead) blocks.push({ kind: "paragraph", text: "" });
    } else if (SCENE_BREAK.test(bare)) blocks.push({ kind: "paragraph", text: bare });
    else blocks.push({ kind: "paragraph", text: lead ? lead + text : setAlignment(escapeStart(text), look.align ?? null) });
    return at;
  };

  const visit = (element: XmlElement, inherited: Look, lead: string) => {
    let line: XmlElement["children"] = [];
    const flush = () => {
      if (line.some((n) => isElement(n) || n.trim())) paragraph(line, inherited, lead);
      line = [];
    };
    let number = Number(element.attrs.start ?? 1) || 1;
    for (const c of element.children) {
      const block = isElement(c) && (BLOCKS.has(c.name) || [...BLOCKS].some((b) => descendants(c, b).length));
      if (!block) {
        line.push(c);
        continue;
      }
      flush();
      places.set(c, blocks.length);
      if (notes.held.has(c) || c.name === "nav") continue;
      const look = own(c);
      const next: Look = { format: { ...inherited.format, ...look.format }, align: look.align === undefined ? inherited.align : look.align };
      const heading = /^h([1-6])$/.exec(c.name);
      if (heading) {
        const text = inline(c.children, {}, true).replace(/\s+/g, " ").trim();
        if (text) blocks.push({ kind: "heading", level: Number(heading[1]), text });
      } else if (c.name === "hr") {
        blocks.push({ kind: "paragraph", text: "* * *" });
      } else if (c.name === "pre") {
        blocks.push({ kind: "paragraph", text: "```\n" + textOf(c).replace(/^\n|\s+$/g, "") + "\n```" });
      } else if (c.name === "li") {
        visit(c, next, element.name === "ol" ? `${number++}. ` : "- ");
      } else if (c.name === "blockquote") {
        visit(c, next, lead || "> ");
      } else if (c.name === "p") {
        // A paragraph never holds another block; some books put a div in it all the same.
        if (c.children.some((k) => isElement(k) && BLOCKS.has(k.name))) visit(c, next, lead);
        else paragraph(c.children, next, lead);
      } else {
        visit(c, next, lead);
      }
    }
    flush();
  };

  for (const page of pages) {
    starts.set(page, blocks.length);
    visit(page.body, { format: {}, align: own(page.body).align }, "");
    // A page of notes, once they are back in the text, has only its title left.
    const from = starts.get(page)!;
    if ([...notes.held].some((n) => page.parents.has(n)) && blocks.slice(from).every((b) => b.kind === "heading" || !b.text)) {
      blocks.length = from;
      starts.delete(page);
    }
  }
  return { blocks, places, starts };
}

const letters = (text: string) => text.replace(/<[^>]*>/g, "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** Makes the chapters the ones of the table of contents, whatever the tags of the pages say. */
function applyContents(blocks: DocBlock[], entries: { at: number; title: string; depth: number }[]): DocBlock[] {
  if (!entries.length) return blocks;
  const deepest = Math.max(...entries.map((e) => e.depth));
  const at = new Map<number, { title: string; depth: number }[]>();
  for (const e of entries) at.set(e.at, [...(at.get(e.at) ?? []), e]);
  const out: DocBlock[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const here = at.get(i);
    if (!here) {
      const block = blocks[i];
      // Headings the contents do not name are inside a chapter.
      out.push(block.kind === "heading" ? { ...block, level: Math.min(6, deepest + block.level) } : block);
      continue;
    }
    here.forEach(({ title, depth }, n) => {
      out.push({ kind: "heading", level: depth, text: title });
      if (n < here.length - 1) return;
      // The page usually opens with the same words, in one heading or in two ("1", "The return"),
      // or in paragraphs that only look like headings: they are not repeated in the text.
      let rest = letters(title);
      let next = i;
      for (; next < blocks.length && next < i + 4 && (next === i || !at.has(next)); next++) {
        const block = blocks[next];
        const words = letters(block.text);
        if (block.kind === "paragraph" && !words && next > i) continue;
        if (words && rest.startsWith(words)) rest = rest.slice(words.length);
        else if (words && block.kind === "heading" && words.endsWith(rest) && rest) {
          // The page says more than the contents: "Chapter 1: The return" over "The return".
          out[out.length - 1] = { kind: "heading", level: depth, text: block.text };
          rest = "";
        } else break;
        if (!rest) {
          next++;
          break;
        }
      }
      // Only what was fully recognized is dropped.
      if (rest && letters(title)) next = i;
      if (next === i) {
        const block = blocks[i];
        out.push(block.kind === "heading" ? { ...block, level: Math.min(6, deepest + block.level) } : block);
      } else i = next - 1;
    });
  }
  return out;
}

const OUTSIDE = /\b(cover|toc|title-?page|titlepage|copyright-page|landmarks|page-list|doc-cover|doc-toc)\b/i;
/** Fonts may be scrambled in a book anyone can read; these are the two known ways. */
const FONT_SCRAMBLING = /embedding|adobe\.com\/pdf\/enc#RC/;

/** Reads the text, title and author of an .epub file. */
export async function readEpub(bytes: Uint8Array): Promise<DocxContent> {
  let files: Awaited<ReturnType<typeof unzip>>;
  try {
    files = await unzip(bytes);
  } catch {
    throw new EpubError("notEpub");
  }
  const read = async (name: string) => {
    const file = files.get(name);
    return file ? new TextDecoder().decode(await file()) : "";
  };
  const encryption = parseXml(await read("META-INF/encryption.xml"));
  const methods = ["EncryptionMethod", "enc:EncryptionMethod"].flatMap((n) => descendants(encryption, n)).map((m) => m.attrs.Algorithm ?? "");
  if (methods.some((m) => !FONT_SCRAMBLING.test(m))) throw new EpubError("protected");

  const opfPath = descendants(parseXml(await read("META-INF/container.xml")), "rootfile")[0]?.attrs["full-path"] ?? "";
  const opfText = await read(opfPath);
  if (!opfText) throw new EpubError("notEpub");
  // Some books give their package a prefix: <opf:manifest>.
  const opf = parse(opfText.replace(/<(\/?)opf:/g, "<$1"));
  const meta = (name: string) => descendants(opf, name).map(textOf).map(oneLine).filter(Boolean);
  const title = meta("dc:title")[0] ?? "";
  const author = meta("dc:creator").join(", ");

  const items = new Map(descendants(opf, "item").map((i) => [i.attrs.id, { path: resolvePath(opfPath, i.attrs.href ?? ""), type: i.attrs["media-type"] ?? "", properties: i.attrs.properties ?? "" }]));
  const nav = [...items.values()].find((i) => /\bnav\b/.test(i.properties));
  const ncx = items.get(descendants(opf, "spine")[0]?.attrs.toc ?? "") ?? [...items.values()].find((i) => i.type === "application/x-dtbncx+xml");
  let entries = nav ? readNav(parse(await read(nav.path)), nav.path) : [];
  if (!entries.length && ncx) entries = readNcx(parse(await read(ncx.path)), ncx.path);

  const outside = new Set(
    descendants(opf, "reference")
      .filter((r) => OUTSIDE.test(r.attrs.type ?? ""))
      .map((r) => resolvePath(opfPath, (r.attrs.href ?? "").split("#")[0])),
  );
  if (nav) outside.add(nav.path);

  const all = new Map<string, Page>();
  const spine: Page[] = [];
  for (const ref of descendants(opf, "itemref")) {
    const item = items.get(ref.attrs.idref);
    if (!item || !/html|xml/.test(item.type) || all.has(item.path)) continue;
    const page = openPage(item.path, await read(item.path));
    all.set(item.path, page);
    // A title page nobody declared: before the first chapter, the title and little more.
    const words = letters(textOf(page.body));
    if (!spine.length && title && words.includes(letters(title)) && words.length < letters(title + author).length + 80 && !entries.some((e) => e.file === item.path)) continue;
    const sections = [page.body, ...page.body.children.filter(isElement)];
    if (!outside.has(item.path) && !sections.some((s) => OUTSIDE.test(typeOf(s)))) spine.push(page);
  }
  let css = "";
  for (const item of items.values()) if (item.type === "text/css") css += (await read(item.path)) + "\n";

  const { blocks, places, starts } = readPages(spine, readCss(css), readNotes(all));
  const placed = entries.flatMap((e) => {
    const page = all.get(e.file);
    if (!page || !starts.has(page) || !e.title) return [];
    const mark = e.id ? page.ids.get(e.id) : undefined;
    return [{ at: (mark && places.get(mark)) ?? starts.get(page)!, title: e.title, depth: e.depth }];
  });
  let result = applyContents(blocks, placed);
  // Neither contents nor headings: each file of the book is a chapter.
  if (!result.some((b) => b.kind === "heading") && spine.length > 1) {
    const first = new Map([...starts.values()].map((at, i) => [at, i + 1]));
    result = blocks.flatMap((b, i): DocBlock[] => (first.has(i) ? [{ kind: "heading", level: 1, text: String(first.get(i)) }, b] : [b]));
  }
  if (!result.some((b) => b.text)) throw new EpubError("empty");
  return { title, author, blocks: result };
}
