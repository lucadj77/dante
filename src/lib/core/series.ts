// A series of novels in one project: each book is a folder at the top of the manuscript,
// and the Story Bible, the notes and the views are shared. What belongs to a single book
// (its subtitle, language, cover, goal, front and back matter) is in the book's folder note.

import type { CoverSettings } from "./cover";
import { readProperties, splitNote, writeProperties, type Properties } from "./frontmatter";
import { findImages, withWidth, resolveImagePath } from "./images";
import { booksOf, folderNotePath, GOAL, mustSayChapter, scenesOf, TITLE, type ManuscriptNode } from "./manuscript";
import { formatName, ORDER_STEP, sanitizeTitle } from "./naming";
import { fold, noteTitle, noteType } from "./notes";
import { basename, extname, isMarkdown, isWithin, join } from "./path";
import type { Project } from "./project";
import { useParts } from "./projectImport";
import { defaultSettings, parseSettings, serializeSettings, type NovelSettings, type ParatextSettings } from "./settings";
import { parseView, serializeView } from "./views";
import { rewriteLinks } from "./wikilinks";

export const SUBTITLE = "subtitle";
export const LANGUAGE = "language";
export const COVER = "cover";
export const DEADLINE = "deadline";
export const EPUB_ID = "epub_id";
const PARATEXT: Record<keyof ParatextSettings, string> = {
  dedication: "dedication",
  epigraph: "epigraph",
  epigraphSource: "epigraph_source",
  authorNote: "author_note",
  acknowledgements: "acknowledgements",
  colophon: "colophon",
};
/** Properties of a book's note edited in their own places, not in the panel of the properties. */
export const BOOK_PROPERTIES: string[] = [SUBTITLE, LANGUAGE, COVER, DEADLINE, EPUB_ID, ...Object.values(PARATEXT)];

const said = (value: unknown): string => (value === undefined || value === null || typeof value === "object" ? "" : String(value));

/**
 * The project's settings as one book of the series sees them: its own title, subtitle,
 * language, cover, goal, front and back matter. What the book does not say is empty,
 * not taken from the series: a dedication is of one book.
 */
export function bookSettings(settings: NovelSettings, title: string, properties: Properties): NovelSettings {
  const out: NovelSettings = JSON.parse(JSON.stringify(settings));
  out.title = title;
  out.subtitle = said(properties[SUBTITLE]).trim();
  const language = said(properties[LANGUAGE]).trim();
  if (language && language !== settings.language) {
    out.language = language;
    // "Capitolo" becomes "Chapter" in a book in English, unless the writer chose another word.
    const [from, to] = [defaultSettings(settings.language).structure, defaultSettings(language).structure];
    for (const level of ["part", "chapter"] as const) if (out.structure[level].label === from[level].label) out.structure[level].label = to[level].label;
  }
  const cover = properties[COVER];
  out.cover = { template: "", palette: "", ...(cover && typeof cover === "object" && !Array.isArray(cover) ? (cover as Partial<CoverSettings>) : {}) };
  for (const [key, name] of Object.entries(PARATEXT) as [keyof ParatextSettings, string][]) out.export.paratext[key] = said(properties[name]);
  out.export.epubId = said(properties[EPUB_ID]);
  const goal = Number(properties[GOAL]);
  out.goals.words = Number.isFinite(goal) && goal > 0 ? goal : 0;
  out.goals.deadline = said(properties[DEADLINE]).trim();
  // Through the parser, so a cover written by hand is checked and completed.
  out.cover = parseSettings(serializeSettings(out)).cover;
  return out;
}

/** What to write in a book's note so that `bookSettings` reads these settings again. */
export function bookProperties(settings: NovelSettings, series: { language: string }): Properties {
  const { cover } = settings;
  const own: Partial<CoverSettings> = {};
  if (cover.template) own.template = cover.template;
  if (cover.palette) own.palette = cover.palette;
  if (cover.image) own.image = cover.image;
  if (cover.show && !(cover.show.title && cover.show.subtitle && cover.show.authors)) own.show = { ...cover.show };
  if (cover.textColor) own.textColor = cover.textColor;
  if (cover.outlineColor) own.outlineColor = cover.outlineColor;
  const out: Properties = {
    [SUBTITLE]: settings.subtitle.trim() || undefined,
    [LANGUAGE]: settings.language !== series.language ? settings.language : undefined,
    [COVER]: Object.keys(own).length ? own : undefined,
    [GOAL]: settings.goals.words || undefined,
    [DEADLINE]: settings.goals.deadline || undefined,
    [EPUB_ID]: settings.export.epubId || undefined,
  };
  for (const [key, name] of Object.entries(PARATEXT) as [keyof ParatextSettings, string][]) out[name] = settings.export.paratext[key].trim() ? settings.export.paratext[key] : undefined;
  return out;
}

/** The settings of a book of the project, read from its folder note. */
export async function settingsOfBook(project: Project, book: ManuscriptNode): Promise<NovelSettings> {
  return bookSettings(project.settings, book.title, await project.properties(book.path));
}

/** A folder title for a book that none of the names in `taken` has, and the title to keep when it differs. */
function folderTitle(title: string, taken: string[]): string {
  const base = sanitizeTitle(title) || "Untitled";
  const used = new Set(taken.map((t) => t.toLowerCase()));
  let name = base;
  for (let n = 2; used.has(name.toLowerCase()); n++) name = `${base} ${n}`;
  return name;
}

/** Views name folders of the manuscript by path: after a move they follow. */
async function moveInViews(project: Project, moved: (path: string) => string): Promise<void> {
  for (const path of project.views) {
    const text = await project.fs.readText(path);
    const view = parseView(text);
    const before = JSON.stringify([view.source, view.order, view.places]);
    view.source = view.source.map(moved);
    view.order = view.order.map(moved);
    view.places = Object.fromEntries(Object.entries(view.places).map(([p, at]) => [moved(p), at]));
    if (JSON.stringify([view.source, view.order, view.places]) !== before) await project.fs.writeText(path, serializeView(view));
  }
}

/**
 * Makes a series of a novel: everything in the manuscript goes into the folder of its
 * first book, which takes the novel's title, subtitle, cover, goal, front and back matter.
 * Returns the book's folder.
 */
export async function makeSeries(project: Project, series: string, book: string): Promise<string> {
  const { settings } = project;
  if (settings.gamebook.enabled || settings.structure.books) throw new Error("Only a novel on its own can become a series");
  await project.beforeMove?.();
  const root = project.manuscript.path;
  await project.fs.mkdir(root);
  // Everything the folder holds moves, a picture or a hidden note too.
  const entries = (await project.fs.list(root)).filter((e) => !e.name.startsWith(".dante-"));
  const name = folderTitle(book, project.manuscript.children.map((c) => c.fileTitle));
  const dir = join(root, formatName(ORDER_STEP, name));
  await project.fs.mkdir(dir);
  const note: Properties = { kind: "book", ...(name === book.trim() ? {} : { [TITLE]: book.trim() }), ...bookProperties(settings, settings) };
  await project.fs.writeText(folderNotePath(dir), writeProperties("", note));
  const moved = await project.moveAll(entries.map((e) => ({ from: e.path, to: join(dir, e.name) })));
  await moveInViews(project, moved);
  const next: NovelSettings = JSON.parse(JSON.stringify(project.settings));
  next.title = series.trim() || settings.title;
  next.subtitle = "";
  next.structure.books = true;
  next.goals.words = 0;
  next.goals.deadline = "";
  next.export.epubId = "";
  for (const key of Object.keys(next.export.paratext) as (keyof ParatextSettings)[]) next.export.paratext[key] = "";
  await project.saveSettings(next);
  return dir;
}

/** A new book at the end of the series, with a first chapter and a first scene. Returns its folder. */
export async function addBook(project: Project, title: string, names: { chapter: string; scene: string }): Promise<string> {
  const path = await project.createContainer(project.manuscript.path, project.manuscript.children.length, title, "book");
  const node = project.node(path);
  if (node.fileTitle !== title.trim()) await project.setProperties(path, { [TITLE]: title.trim() || undefined });
  const chapter = await project.createContainer(path, 0, names.chapter, mustSayChapter(node, project.settings) ? "chapter" : undefined);
  await project.createScene(chapter, 0, names.scene);
  return path;
}

/** Whether the series can go back to being a novel on its own: one book is left, and nothing beside it. */
export function canEndSeries(project: Project): boolean {
  const { children } = project.manuscript;
  return project.settings.structure.books && children.length === 1 && children[0].kind === "book";
}

/** Makes a series with one book left a novel on its own again, named as that book. */
export async function endSeries(project: Project): Promise<void> {
  if (!canEndSeries(project)) throw new Error("A series of more books cannot become a single novel");
  await project.beforeMove?.();
  const book = project.manuscript.children[0];
  const own = await settingsOfBook(project, book);
  const root = project.manuscript.path;
  const note = folderNotePath(book.path);
  const entries = (await project.fs.list(book.path)).filter((e) => e.path !== note && !e.name.startsWith(".dante-"));
  for (const e of entries) if (await project.fs.exists(join(root, e.name))) throw new Error(`Already there: ${e.name}`);
  const moved = await project.moveAll(entries.map((e) => ({ from: e.path, to: join(root, e.name) })));
  await moveInViews(project, moved);
  await project.trash(book.path);
  // The settings of the project as they are, with what the book said of itself.
  own.structure = { ...JSON.parse(JSON.stringify(project.settings.structure)), books: false };
  await project.saveSettings(own);
}

/** A card of the other project that the series seems to have already. */
export interface SameCard {
  theirs: string;
  ours: string;
  /** Titles of the two cards, which may differ when an alias made them match. */
  theirTitle: string;
  ourTitle: string;
  /** Our name of their type. */
  type: string;
}

export interface JoinPlan {
  /** The books that will be added, by title, with their scenes. */
  books: { title: string; scenes: number }[];
  /** Cards that will be added as they are. */
  cards: number;
  same: SameCard[];
  /** The two novels count time in different calendars: the series keeps its own. */
  calendar: boolean;
}

/** The types of the other project as ours: the same id, or the same name or folder; the others are new. */
function matchTypes(ours: NovelSettings, theirs: NovelSettings): Map<string, string> {
  const out = new Map<string, string>();
  for (const [id, type] of Object.entries(theirs.types)) {
    const same = id in ours.types ? id : Object.entries(ours.types).find(([, t]) => fold(t.name) === fold(type.name) || fold(t.folder) === fold(type.folder))?.[0];
    if (same) out.set(id, same);
  }
  return out;
}

const names = (path: string, aliases: string[]) => [noteTitle(path), ...aliases].map((n) => fold(n.trim())).filter(Boolean);

/** Looks at another project before bringing it in, changing nothing. */
export async function planJoin(project: Project, other: Project): Promise<JoinPlan> {
  if (other.settings.gamebook.enabled) throw new Error("series.gamebook");
  const types = matchTypes(project.settings, other.settings);
  const index = await project.index();
  const ours = new Map<string, string>();
  for (const note of index.notes.values()) {
    if (isWithin(note.path, project.settings.folders.manuscript) || isWithin(note.path, project.settings.folders.templates)) continue;
    const type = noteType(note.path, note.properties, project.settings);
    if (type) for (const name of names(note.path, note.aliases)) if (!ours.has(`${type}\n${name}`)) ours.set(`${type}\n${name}`, note.path);
  }
  const same: SameCard[] = [];
  let cards = 0;
  for (const note of (await other.index()).notes.values()) {
    if (isWithin(note.path, other.settings.folders.manuscript) || isWithin(note.path, other.settings.folders.templates)) continue;
    const id = noteType(note.path, note.properties, other.settings);
    if (!id) continue;
    const type = types.get(id) ?? id;
    const match = names(note.path, note.aliases).map((n) => ours.get(`${type}\n${n}`)).find(Boolean);
    if (match) same.push({ theirs: note.path, ours: match, theirTitle: noteTitle(note.path), ourTitle: noteTitle(match), type: project.settings.types[type]?.name ?? type });
    else cards++;
  }
  const theirs = booksOf(other.manuscript);
  const books = theirs.length ? theirs.map((b) => ({ title: b.title, scenes: scenesOf(b).length })) : [{ title: other.settings.title, scenes: scenesOf(other.manuscript).length }];
  const { calendar } = other.settings;
  return { books, cards, same, calendar: calendar.enabled && project.settings.calendar.enabled && JSON.stringify(calendar) !== JSON.stringify(project.settings.calendar) };
}

/** Pictures written as ![](path) point at the new place of the file. */
function moveImages(text: string, from: string, files: string[], renames: Map<string, string>): string {
  let out = "";
  let last = 0;
  for (const image of findImages(text)) {
    if (image.wiki) continue;
    const target = renames.get(resolveImagePath(image.target, from, files) ?? "");
    if (!target) continue;
    const size = image.height && image.width ? `${image.width}x${image.height}` : "";
    const written = withWidth({ ...image, target, alt: size ? [image.alt, size].filter(Boolean).join("|") : image.alt }, size ? null : (image.width ?? null));
    out += text.slice(last, image.from) + written;
    last = image.to;
  }
  return out + text.slice(last);
}

/** Adds to one of our cards what theirs has and ours lacks: properties, other names, the text. */
function mergeCard(ours: string, theirs: string, ourPath: string, theirPath: string, heading: string): string {
  const mine = readProperties(ours);
  const added = readProperties(theirs);
  const changes: Properties = {};
  for (const [key, value] of Object.entries(added)) {
    if (["type", "aliases", "alias"].includes(key)) continue;
    const empty = (v: unknown) => v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length);
    if (empty(value)) continue;
    if (empty(mine[key])) changes[key] = value;
    else if (Array.isArray(mine[key]) && Array.isArray(value)) changes[key] = [...(mine[key] as unknown[]), ...value.filter((v) => !(mine[key] as unknown[]).includes(v))];
  }
  const listOf = (p: Properties) => [p.aliases, p.alias].flatMap((v) => (Array.isArray(v) ? v : v ? [v] : [])).map(String);
  const known = [noteTitle(ourPath), ...listOf(mine)].map(fold);
  const others = [noteTitle(theirPath), ...listOf(added)].filter((n) => n.trim() && !known.includes(fold(n)));
  if (others.length) changes["alias" in mine && !("aliases" in mine) ? "alias" : "aliases"] = [...listOf(mine), ...new Set(others)];
  let text = Object.keys(changes).length ? writeProperties(ours, changes) : ours;
  const body = splitNote(theirs).body.trim();
  if (body && !splitNote(ours).body.includes(body)) text = `${text.trimEnd()}\n\n## ${heading}\n\n${body}\n`;
  return text;
}

export interface Joined {
  /** The folders of the new books. */
  books: string[];
  cards: number;
  merged: number;
}

/**
 * Brings the novel of another project into the series as a new book, or its books when it
 * is a series itself, with its Story Bible, its notes and its pictures. The cards in
 * `merge` (their path) are added to ours; the others that share a name stay apart. The
 * other project is only read. Its snapshots, views and templates stay there.
 */
export async function joinProject(project: Project, other: Project, merge: Map<string, string>): Promise<Joined> {
  const plan = await planJoin(project, other);
  await project.beforeMove?.();
  const theirs = other.settings;
  if (theirs.structure.parts) await useParts(project);
  const ours: NovelSettings = JSON.parse(JSON.stringify(project.settings));
  const before = [...project.files];
  const taken = new Set([...project.files, ...project.folders].map((p) => p.toLowerCase()));
  /** A path nobody has: "Anna (The return).md", then "Anna (The return) 2.md". */
  const free = (path: string, title: string): string => {
    const ext = isMarkdown(path) ? ".md" : extname(path);
    const stem = path.slice(0, path.length - ext.length);
    let candidate = path;
    for (let n = 1; taken.has(candidate.toLowerCase()); n++) candidate = `${stem} (${title})${n === 1 ? "" : ` ${n}`}${ext}`;
    taken.add(candidate.toLowerCase());
    return candidate;
  };

  // Types, and the properties with a kind of their own.
  const types = matchTypes(project.settings, theirs);
  for (const [id, type] of Object.entries(theirs.types)) {
    if (types.has(id)) continue;
    types.set(id, id);
    ours.types[id] = JSON.parse(JSON.stringify(type));
  }
  for (const [name, def] of Object.entries(theirs.properties)) {
    const mine = ours.properties[name];
    const note_type = types.get(def.note_type) ?? def.note_type;
    if (!mine) ours.properties[name] = { ...def, values: [...def.values], note_type };
    else if (mine.kind === def.kind && mine.values.length && def.values.length) mine.values = [...mine.values, ...def.values.filter((v) => !mine.values.includes(v))];
  }
  if (!ours.calendar.enabled && theirs.calendar.enabled) ours.calendar = JSON.parse(JSON.stringify(theirs.calendar));

  // Where everything goes.
  const series = booksOf(other.manuscript);
  const manuscript = project.manuscript;
  let order = Math.max(0, ...manuscript.children.map((c) => c.order ?? 0));
  const titles = manuscript.children.map((c) => c.fileTitle);
  const added: { dir: string; title: string; from: ManuscriptNode | null }[] = [];
  for (const from of series.length ? series : [null]) {
    const title = from ? from.title : theirs.title;
    const inside = (from ?? other.manuscript).children.map((c) => c.fileTitle);
    const name = folderTitle(title, [...titles, ...inside]);
    titles.push(name);
    order += ORDER_STEP;
    added.push({ dir: join(manuscript.path, formatName(order, name)), title, from });
  }
  const label = sanitizeTitle(theirs.title) || basename(added[0].dir);
  const renames = new Map<string, string>();
  const folders = theirs.folders;
  const elsewhere = (base: string, inner: string) => free(join(base, label, inner), label);
  for (const path of other.files) {
    if (path === "dante.yaml" || isWithin(path, folders.views) || isWithin(path, folders.templates)) continue;
    if (merge.has(path)) {
      renames.set(path, merge.get(path)!);
      continue;
    }
    if (isWithin(path, folders.manuscript)) {
      const book = added.find((b) => b.from && isWithin(path, b.from.path));
      if (book?.from) renames.set(path, path === folderNotePath(book.from.path) ? folderNotePath(book.dir) : join(book.dir, path.slice(book.from.path.length + 1)));
      // Beside the books of a series, or a novel on its own: into the first of the new books.
      else renames.set(path, join(added[0].dir, path.slice(folders.manuscript.length + 1)));
    } else if (isWithin(path, folders.codex)) {
      const inner = path.slice(folders.codex.length + 1).split("/");
      const type = Object.entries(theirs.types).find(([, t]) => inner.length > 1 && fold(t.folder) === fold(inner[0]))?.[0];
      if (type) inner[0] = ours.types[types.get(type)!].folder;
      renames.set(path, free(join(ours.folders.codex, ...inner), label));
    } else if (isWithin(path, folders.laboratory)) renames.set(path, elsewhere(ours.folders.laboratory, path.slice(folders.laboratory.length + 1)));
    else renames.set(path, elsewhere(ours.folders.research, isWithin(path, folders.research) ? path.slice(folders.research.length + 1) : path));
  }
  const after = [...new Set([...before, ...renames.values()])];

  /** One of their notes as it reads here: links, pictures and type follow. */
  const translate = (text: string, from: string, to: string): string => {
    let out = rewriteLinks(text, from, renames, other.files, after, to) ?? text;
    out = moveImages(out, from, other.files, renames);
    const properties = readProperties(out);
    const type = noteType(from, properties, theirs);
    if (properties.type !== undefined && type && types.has(type) && types.get(type) !== type) out = writeProperties(out, { type: types.get(type) });
    return out;
  };
  const failed: string[] = [];
  const merged = new Map<string, string>();
  for (const [from, to] of renames) {
    if (!isMarkdown(from)) {
      await project.fs.writeBytes(to, await other.fs.readBytes(from));
      continue;
    }
    const text = translate(await other.fs.readText(from), from, to);
    if (merge.has(from)) {
      const mine = merged.get(to) ?? (await project.fs.readText(to));
      try {
        merged.set(to, mergeCard(mine, text, to, from, theirs.title));
      } catch {
        failed.push(from);
      }
    } else await project.fs.writeText(to, text);
  }
  // A card whose properties cannot be read is kept as a card of its own.
  for (const from of failed) await project.fs.writeText(free(renames.get(from)!, label), await other.fs.readText(from));
  for (const [path, text] of merged) await project.fs.writeText(path, text);
  // Notes with the names of ours may make a link of ours reach another note: it is written in full.
  for (const path of before) {
    if (!isMarkdown(path)) continue;
    const text = await project.fs.readText(path);
    const updated = rewriteLinks(text, path, new Map(), before, after);
    if (updated !== null) await project.fs.writeText(path, updated);
  }

  // Each book's note, and what tells a chapter from a part where the two novels differ.
  for (const book of added) {
    await project.fs.mkdir(book.dir);
    const file = folderNotePath(book.dir);
    const text = (await project.fs.exists(file)) ? await project.fs.readText(file) : "";
    const own = book.from ? bookSettings(theirs, book.title, readProperties(text)) : theirs;
    const cover = { ...own.cover, image: own.cover.image ? (renames.get(own.cover.image) ?? "") : "" };
    const title = basename(book.dir).replace(/^\d+ /, "");
    await project.fs.writeText(file, writeProperties(text, { ...bookProperties({ ...own, cover }, ours), kind: "book", [TITLE]: title === book.title ? undefined : book.title }));
    if (ours.structure.parts !== theirs.structure.parts) {
      for (const child of (book.from ?? other.manuscript).children) {
        if (child.kind !== "part" && child.kind !== "chapter") continue;
        const note = folderNotePath(join(book.dir, child.name));
        const now = (await project.fs.exists(note)) ? await project.fs.readText(note) : "";
        await project.fs.writeText(note, writeProperties(now, { kind: child.kind }));
      }
    }
  }
  await project.saveSettings(ours);
  return { books: added.map((b) => b.dir), cards: plan.cards + plan.same.length - merge.size, merged: merge.size - failed.length };
}
