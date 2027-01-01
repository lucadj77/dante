import { parse, stringify } from "yaml";
import { calendarKey, moveEnd, readDate, readTime, writeDate, type CalendarSettings } from "./calendar";
import { outlineProperty } from "./moments";
import { conflictOf } from "./conflicts";
import type { Properties } from "./frontmatter";
import { bookOf, booksOf, flatten, folderNotePath, headings, type ManuscriptNode } from "./manuscript";
import { noteTitle, noteType, type NoteIndex } from "./notes";
import { basename, dirname, isMarkdown, isWithin, join } from "./path";
import { PRESENCE_LEVELS, type PresenceLevel } from "./presenceLevels";
import type { NovelSettings } from "./settings";
import { manuscriptStats, mentions } from "./statistics";
import { textStats } from "./stats";

/**
 * A view is a YAML file in the Views folder that lists notes as a table, a list, cards,
 * a kanban board, a timeline, a grid of who is in which scene or how old they are there, a graph of ties, or the moments of the story:
 *
 *   type: kanban
 *   source: Manuscript
 *   items: scene
 *   group_by: status
 *   groups: [idea, draft, revised, done]
 *   fields: [pov, words]
 */
export type ViewKind = "table" | "list" | "cards" | "kanban" | "timeline" | "presence" | "ages" | "graph" | "structure";
/** How exact an age is: whole years, or with the months and the days since the birthday. */
export const AGE_PRECISIONS = ["years", "months", "days"] as const;
export type AgePrecision = (typeof AGE_PRECISIONS)[number];
export const VIEW_KINDS: ViewKind[] = ["table", "list", "cards", "kanban", "timeline", "presence", "ages", "graph", "structure"];

export interface ViewSpec {
  type: ViewKind;
  /** Folders the notes come from; none means the whole project. */
  source: string[];
  /** In a series, the title of the book the view is about; "" for all of them. */
  book: string;
  /** "scene", "chapter", "note" (any note), or the id of a note type such as "character". */
  items: string;
  /** Property → accepted values; a note passes when every property has one of them. */
  filter: Record<string, string[]>;
  /** Property to sort by, "-" in front for the reverse order; empty keeps the natural order. */
  sort: string;
  /** Property whose values make the kanban's columns, or the list's and table's groups. */
  group_by: string;
  /** Columns shown in this order, with the empty ones too; others follow as they come. */
  groups: string[];
  /** Properties shown on each item, besides its name. */
  fields: string[];
  /** Property holding each item's date on the timeline, and its end. */
  date: string;
  end: string;
  /** Shows each item's synopsis under its name; on unless the file says `synopsis: false`. */
  synopsis: boolean;
  /** Items put in order by dragging them, used when there is no sort; the others follow. */
  order: string[];
  /** The columns of the presences: scenes, chapters or parts. */
  level: PresenceLevel;
  /** The presences show how many times a card is named, not only where. */
  counts: boolean;
  /** The properties with the dates of birth and death, for the ages; empty for the usual ones. */
  birth: string;
  death: string;
  /** The ages follow the dates of the scenes instead of the book's order. */
  by_date: boolean;
  /** The ages of these cards alone; empty for all. */
  only_cards: string[];
  /** Only the scenes where one of them is. */
  only_scenes: boolean;
  /** How exact the ages are. */
  precision: AgePrecision;
  /** Only the ages of who is in the scene. */
  only_present: boolean;
  /** Properties whose links the graph draws; none means all. */
  relations: string[];
  /** The graph draws the links in the text of the cards too. */
  text_links: boolean;
  /** The property whose values draw a group around the cards, in the graph; empty for none. */
  circles: string;
  /** Where cards were dragged on the graph, by path. */
  places: Record<string, [number, number]>;
  /** Widths in pixels set by dragging: the table's columns by field ("name" first), "lane" for the timeline's lanes. */
  widths: Record<string, number>;
}

/** Fields every item has, besides its properties. */
export const BUILT_IN = ["name", "folder", "type", "words", "characters", "chapter"] as const;
/** In a series each item also has its book. */
export const BOOK_FIELD = "book";
export const VIEW_EXT = ".yaml";

export function defaultView(type: ViewKind = "table"): ViewSpec {
  return { type, source: [], book: "", items: "note", filter: {}, sort: "", group_by: "", groups: [], fields: [], date: "", end: "", synopsis: true, order: [], level: "chapter", counts: true, birth: "", death: "", by_date: false, only_present: false, only_cards: [], only_scenes: false, precision: "years", circles: "", relations: [], text_links: true, places: {}, widths: {} };
}

export type ViewTemplate = "empty" | "board" | "characters" | "timeline" | "chapters" | "presence" | "ages" | "graph" | "structure";
export const VIEW_TEMPLATES: ViewTemplate[] = ["empty", "board", "characters", "timeline", "chapters", "presence", "ages", "graph", "structure"];

/**
 * A new view already set up for a common use, with the properties this novel has: the board
 * of the scenes by stage of work, the table of the characters, the scenes on the timeline by
 * their date, the cards of the chapters.
 */
export function viewTemplate(
  template: ViewTemplate,
  settings: Pick<NovelSettings, "properties" | "types" | "goals">,
  status: { name: string; values: string[] },
  language = "en",
): ViewSpec {
  const date = Object.entries(settings.properties).find(([, def]) => def.kind === "date")?.[0] ?? "date";
  if (template === "board") return { ...defaultView("kanban"), items: "scene", group_by: status.name, groups: [...status.values], fields: ["pov"] };
  const type = "character" in settings.types ? "character" : (Object.keys(settings.types)[0] ?? "note");
  if (template === "presence") return { ...defaultView("presence"), items: type };
  if (template === "ages") return { ...defaultView("ages"), items: type };
  if (template === "structure") return { ...defaultView("structure"), items: "scene", group_by: outlineProperty({ properties: settings.properties, language }) };
  if (template === "graph") return { ...defaultView("graph"), items: type };
  if (template === "characters") {
    return { ...defaultView("table"), items: type, fields: [...(settings.types[type]?.properties ?? [])] };
  }
  if (template === "timeline") return { ...defaultView("timeline"), items: "scene", date, fields: ["pov"] };
  if (template === "chapters") return { ...defaultView("cards"), items: "chapter", fields: [settings.goals.unit] };
  return { ...defaultView("table"), items: "scene" };
}

/**
 * The views a new novel starts with: a board of the scenes by stage of work, and a table of them,
 * with the length in the unit the project measures in.
 */
export function starterViews(status: { name: string; values: string[] }, names: { board: string; scenes: string }, unit: "words" | "characters" = "words"): [string, ViewSpec][] {
  return [
    [names.board, { ...defaultView("kanban"), items: "scene", group_by: status.name, groups: [...status.values], fields: ["pov"] }],
    [names.scenes, { ...defaultView("table"), items: "scene", fields: ["chapter", status.name, "pov", unit] }],
  ];
}

const text = (v: unknown): string => (v === null || v === undefined ? "" : String(v).trim());
const list = (v: unknown): string[] => (Array.isArray(v) ? v.map(text).filter(Boolean) : text(v) ? [text(v)] : []);

/** Reads a view file; anything missing or wrong takes its default. */
export function parseView(yaml: string): ViewSpec {
  let raw: Record<string, unknown> = {};
  try {
    const parsed = parse(yaml);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) raw = parsed;
  } catch {
    // A file being written by hand: shown with the defaults until it reads again.
  }
  const view = defaultView();
  const type = text(raw.type).toLowerCase();
  // "card" and "board" are what people tend to write.
  const aliases: Record<string, ViewKind> = { card: "cards", board: "kanban" };
  if ((VIEW_KINDS as string[]).includes(type)) view.type = type as ViewKind;
  else if (aliases[type]) view.type = aliases[type];
  view.source = list(raw.source).map((s) => s.replace(/^\/+|\/+$/g, ""));
  view.book = text(raw.book);
  view.items = text(raw.items) || "note";
  if (raw.filter && typeof raw.filter === "object" && !Array.isArray(raw.filter)) {
    for (const [key, value] of Object.entries(raw.filter)) view.filter[key] = list(value);
  }
  view.sort = text(raw.sort);
  view.group_by = text(raw.group_by);
  view.groups = list(raw.groups);
  const card = raw.card && typeof raw.card === "object" ? (raw.card as Record<string, unknown>) : {};
  view.fields = list(raw.fields ?? card.fields);
  view.date = text(raw.date);
  view.end = text(raw.end);
  view.synopsis = raw.synopsis !== false;
  view.order = list(raw.order);
  const level = text(raw.level).toLowerCase();
  if ((PRESENCE_LEVELS as readonly string[]).includes(level)) view.level = level as PresenceLevel;
  view.counts = raw.counts !== false;
  view.birth = text(raw.birth);
  view.death = text(raw.death);
  view.by_date = raw.by_date === true;
  view.only_present = raw.only_present === true;
  view.only_cards = list(raw.only_cards);
  view.only_scenes = raw.only_scenes === true;
  const precision = text(raw.precision).toLowerCase();
  if ((AGE_PRECISIONS as readonly string[]).includes(precision)) view.precision = precision as AgePrecision;
  view.circles = text(raw.circles);
  view.relations = list(raw.relations);
  view.text_links = raw.text_links !== false;
  if (raw.places && typeof raw.places === "object" && !Array.isArray(raw.places)) {
    for (const [path, at] of Object.entries(raw.places)) {
      if (Array.isArray(at) && at.length === 2 && at.every((n) => Number.isFinite(Number(n)))) view.places[path] = [Math.round(Number(at[0])), Math.round(Number(at[1]))];
    }
  }
  if (raw.widths && typeof raw.widths === "object" && !Array.isArray(raw.widths)) {
    for (const [key, value] of Object.entries(raw.widths)) {
      const n = Number(value);
      if (Number.isFinite(n) && n > 0) view.widths[key] = Math.round(n);
    }
  }
  return view;
}

/** Writes a view file, leaving out what has its default value. */
export function serializeView(view: ViewSpec): string {
  const out: Record<string, unknown> = { type: view.type };
  if (view.source.length) out.source = view.source.length === 1 ? view.source[0] : view.source;
  if (view.book) out.book = view.book;
  if (view.items !== "note") out.items = view.items;
  if (Object.keys(view.filter).length) out.filter = Object.fromEntries(Object.entries(view.filter).map(([k, v]) => [k, v.length === 1 ? v[0] : v]));
  if (view.sort) out.sort = view.sort;
  if (view.group_by) out.group_by = view.group_by;
  if (view.groups.length) out.groups = view.groups;
  if (view.fields.length) out.fields = view.fields;
  if (view.date) out.date = view.date;
  if (view.end) out.end = view.end;
  if (!view.synopsis) out.synopsis = false;
  if (view.order.length) out.order = view.order;
  if (view.level !== "chapter") out.level = view.level;
  if (!view.counts) out.counts = false;
  if (view.birth) out.birth = view.birth;
  if (view.death) out.death = view.death;
  if (view.by_date) out.by_date = true;
  if (view.only_present) out.only_present = true;
  if (view.only_cards.length) out.only_cards = view.only_cards;
  if (view.only_scenes) out.only_scenes = true;
  if (view.precision !== "years") out.precision = view.precision;
  if (view.circles) out.circles = view.circles;
  if (view.relations.length) out.relations = view.relations;
  if (!view.text_links) out.text_links = false;
  if (Object.keys(view.places).length) out.places = view.places;
  if (Object.keys(view.widths).length) out.widths = view.widths;
  return stringify(out, { lineWidth: 0 });
}

export interface ViewRow {
  /** The note; for a chapter, its folder. */
  path: string;
  /** The file holding the properties: the note itself, or a chapter's folder note. */
  file: string | null;
  name: string;
  properties: Properties;
  type: string | null;
  folder: string;
  words: number;
  /** Characters, spaces included. */
  characters: number;
  /** Heading of the chapter the scene is in. */
  chapter: string;
  /** In a series, title of the book the item is in. */
  book: string;
  /** The first words of the text, for cards. */
  excerpt: string;
  /** Position in the manuscript or by name, the natural order. */
  order: number;
}

/** A property value as it reads: a wikilink becomes its alias or its note's name. */
export function plain(value: unknown): string {
  return text(value).replace(/!?\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/g, (_m, target: string, alias?: string) => alias ?? basename(target.trim()));
}

/** Every value of a field for a row, as text: one for most, several for a list. */
export function values(row: ViewRow, field: string): string[] {
  switch (field) {
    case "name":
      return [row.name];
    case "folder":
      return [row.folder];
    case "type":
      return row.type ? [row.type] : [];
    case "words":
      return [String(row.words)];
    case "characters":
      return [String(row.characters)];
    case "chapter":
      return row.chapter ? [row.chapter] : [];
    case BOOK_FIELD:
      // On its own a novel has no books: a property by this name is the writer's.
      if (row.book) return [row.book];
  }
  const value = row.properties[field];
  if (Array.isArray(value)) return value.map(plain).filter(Boolean);
  const one = plain(value);
  return one ? [one] : [];
}

export function display(row: ViewRow, field: string): string {
  return values(row, field).join(", ");
}

/** The start of a text as it reads: no markup, comments or deleted words. */
export function excerpt(body: string, length = 220): string {
  const clean = body
    .replace(/\{>>[\s\S]*?<<\}|\{--[\s\S]*?--\}|%%[\s\S]*?%%/g, "")
    .replace(/\{~~[\s\S]*?~>([\s\S]*?)~~\}/g, "$1")
    .replace(/\{(\+\+|==)([\s\S]*?)(\+\+|==)\}/g, "$2")
    // Embeds are pictures or other notes, not words: they leave the excerpt.
    .replace(/!\[\[[^\]]*\]\]|!\[[^\]\n]*\]\([^)\n]*\)/g, " ")
    .replace(/\[([^\]\n]*)\]\([^)\n]*\)/g, "$1")
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_m, target: string, alias?: string) => alias ?? basename(target))
    .replace(/^#{1,6}\s+|^>\s?|^\s*[-*+]\s+/gm, "")
    .replace(/[*_`]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return clean.length > length ? clean.slice(0, length).replace(/\s+\S*$/, "") + "…" : clean;
}

/** What a view is about: the book it names, or the whole manuscript when it names none that exists. */
export function viewRoot(view: ViewSpec, manuscript: ManuscriptNode): ManuscriptNode {
  return (view.book && booksOf(manuscript).find((b) => b.title === view.book)) || manuscript;
}

/**
 * The name of each chapter, by its folder. In a view of a whole series every book has its
 * own "Chapter 1", so the book's title goes before it.
 */
function chapterNames(root: ManuscriptNode, settings: NovelSettings): Map<string, string> {
  const titles = headings(root, settings);
  const out = new Map<string, string>();
  for (const node of flatten(root)) {
    if (node.kind !== "chapter" && node.kind !== "prologue" && node.kind !== "epilogue") continue;
    const name = (titles.get(node.path) ?? node.title).replace(/\n/g, " · ");
    const book = root.kind === "manuscript" ? bookOf(root, node.path) : null;
    out.set(node.path, book ? `${book.title} · ${name}` : name);
  }
  return out;
}

/** The notes a view lists, before filtering and sorting. */
export function collect(view: ViewSpec, index: NoteIndex, manuscript: ManuscriptNode, settings: NovelSettings): ViewRow[] {
  const titles = headings(manuscript, settings);
  const root = viewRoot(view, manuscript);
  const nodes = flatten(root);
  const position = new Map(nodes.map((n, i) => [n.path, i]));
  const chapterOf = new Map<string, string>();
  const chapters = chapterNames(root, settings);
  for (const node of nodes) if (chapters.has(node.path)) for (const inner of flatten(node)) chapterOf.set(inner.path, chapters.get(node.path)!);
  const inSource = (path: string) => !view.source.length || view.source.some((s) => isWithin(path, s));
  const hidden = (path: string) => isWithin(path, settings.folders.templates) || isWithin(path, settings.folders.views);
  const rows: ViewRow[] = [];

  const row = (path: string, file: string | null, name: string): ViewRow => {
    const note = file ? index.notes.get(file) : undefined;
    const properties = note?.properties ?? {};
    const size = note ? textStats(note.body) : { words: 0, characters: 0 };
    return {
      path,
      file,
      name,
      properties,
      type: file ? noteType(file, properties, settings) : null,
      folder: dirname(path),
      words: size.words,
      characters: size.characters,
      chapter: chapterOf.get(path) ?? "",
      book: bookOf(manuscript, path)?.title ?? "",
      excerpt: note ? excerpt(note.body) : "",
      order: position.get(path) ?? Number.MAX_SAFE_INTEGER,
    };
  };

  if (view.items === "scene") {
    for (const node of nodes) if (node.kind === "scene" && inSource(node.path)) rows.push(row(node.path, node.path, node.title));
  } else if (view.items === "chapter") {
    for (const node of nodes) {
      if (node.kind === "manuscript" || node.kind === "scene" || node === root || !inSource(node.path)) continue;
      const r = row(node.path, node.notePath, (titles.get(node.path) ?? node.title).replace(/\n/g, " · "));
      // A chapter counts the words of its scenes.
      r.words = 0;
      r.characters = 0;
      for (const c of flatten(node)) {
        if (c.kind !== "scene") continue;
        const scene = textStats(index.notes.get(c.path)?.body ?? "");
        r.words += scene.words;
        r.characters += scene.characters;
      }
      r.type = node.kind;
      rows.push(r);
    }
  } else {
    // The cards of a book are those its scenes name or link to.
    let present: Set<string> | null = null;
    if (root !== manuscript) {
      const stats = manuscriptStats(root, index, settings);
      present = new Set([...mentions(stats, index, settings).filter((m) => m.count > 0).map((m) => m.path), ...stats.scenes.flatMap((s) => index.notes.get(s.path)?.links ?? [])]);
    }
    const folderNotes = new Set(flatten(manuscript).filter((n) => n.notePath).map((n) => n.notePath!));
    for (const path of index.notes.keys()) {
      if (!isMarkdown(path) || !inSource(path) || hidden(path) || folderNotes.has(path)) continue;
      if (present && !present.has(path) && !isWithin(path, root.path)) continue;
      // Copies made by a sync service are settled apart, not listed.
      if (conflictOf(path, (other) => index.notes.has(other))) continue;
      const r = row(path, path, noteTitle(path, settings.folders.manuscript));
      if (view.items !== "note" && r.type !== view.items) continue;
      rows.push(r);
    }
  }
  return rows;
}

/** Natural order for the manuscript, then by name. */
function natural(a: ViewRow, b: ViewRow): number {
  return a.order - b.order || a.name.localeCompare(b.name);
}

function compare(a: string, b: string, calendar: CalendarSettings | null = null): number {
  // Dates of the novel's own calendar; plain numbers stay numbers.
  if (calendar && /[^\d-]/.test(a) && /[^\d-]/.test(b)) {
    const [k, l] = [calendarKey(a, calendar), calendarKey(b, calendar)];
    if (k && l) return k < l ? -1 : k > l ? 1 : 0;
  }
  const x = Number(a);
  const y = Number(b);
  if (a !== "" && b !== "" && !Number.isNaN(x) && !Number.isNaN(y)) return x - y;
  return a.localeCompare(b, undefined, { sensitivity: "base", numeric: true });
}

/** Filters and sorts the rows as the view asks. Empty values sort last. */
export function arrange(view: ViewSpec, rows: ViewRow[], sort = view.sort, calendar: CalendarSettings | null = null): ViewRow[] {
  const fold = (s: string) => s.trim().toLowerCase();
  const kept = rows.filter((r) =>
    Object.entries(view.filter).every(([field, accepted]) => {
      if (!accepted.length) return true;
      const have = values(r, field).map(fold);
      return accepted.some((a) => (a === "" ? have.length === 0 : have.includes(fold(a))));
    }),
  );
  const desc = sort.startsWith("-");
  const by = desc ? sort.slice(1) : sort;
  // Scenes by chapter keep the manuscript's order, which dragging changes instead.
  const byChapter = view.group_by === "chapter" && view.items === "scene";
  const at = new Map(byChapter ? [] : view.order.map((path, i) => [path, i]));
  const byHand = (a: ViewRow, b: ViewRow) => (at.get(a.path) ?? at.size) - (at.get(b.path) ?? at.size) || natural(a, b);
  return kept.sort((a, b) => {
    if (!by) return byHand(a, b);
    const x = display(a, by);
    const y = display(b, by);
    if (!x !== !y) return x ? -1 : 1;
    return (desc ? -compare(x, y, calendar) : compare(x, y, calendar)) || natural(a, b);
  });
}

export interface Group {
  /** The value shared by the group, "" for items without one. */
  key: string;
  rows: ViewRow[];
}

/**
 * Rows by the first value of `field`: the view's `groups` first, in their order and even
 * when empty, then other values as they appear, and items without a value last.
 */
export function group(view: ViewSpec, rows: ViewRow[], field = view.group_by): Group[] {
  const groups = new Map<string, ViewRow[]>();
  const find = (value: string) => [...groups.keys()].find((k) => k.toLowerCase() === value.toLowerCase());
  for (const g of view.groups) if (!find(g)) groups.set(g, []);
  const none: ViewRow[] = [];
  for (const r of rows) {
    const value = values(r, field)[0];
    if (!value) {
      none.push(r);
      continue;
    }
    const key = find(value) ?? value;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(r);
  }
  const out = [...groups].map(([key, rows]) => ({ key, rows }));
  if (none.length || view.type === "kanban") out.push({ key: "", rows: none });
  return out;
}

export interface Moment {
  /** The date as written, for display. */
  label: string;
  /** A sortable key: year, month and day, padded. */
  key: string;
  end: string;
  rows: ViewRow[];
}

/**
 * A sortable key for a date: "1987-03-12", "1987-03", "1987", a negative year, or a
 * number of a day or chapter in the story; with a calendar of the novel's own, its dates. Null when the value is not a date.
 */
export function dateKey(value: string, calendar: CalendarSettings | null = null): string | null {
  if (calendar) return calendarKey(value, calendar);
  const m = /^(-?\d{1,6})(?:-(\d{1,2})(?:-(\d{1,2}))?)?(?:[T ](.*))?$/.exec(value.trim());
  if (!m) return null;
  const time = m[3] && m[4] ? readTime(m[4].slice(0, 5), { hours: 24, minutes: 60 }) : null;
  const year = Number(m[1]);
  // Negative years sort before the others, the oldest first.
  const y = year < 0 ? `0${String(999999 + year).padStart(6, "0")}` : `1${String(year).padStart(6, "0")}`;
  return `${y}-${(m[2] ?? "0").padStart(2, "0")}-${(m[3] ?? "0").padStart(2, "0")}${time === null ? "" : `-${String(time + 1).padStart(6, "0")}`}`;
}

/** Rows in the order of their dates, together when they share one; undated ones apart. */
export function timeline(view: ViewSpec, rows: ViewRow[], calendar: CalendarSettings | null = null): { moments: Moment[]; undated: ViewRow[] } {
  const moments = new Map<string, Moment>();
  const undated: ViewRow[] = [];
  for (const r of rows) {
    const label = view.date ? values(r, view.date)[0] ?? "" : "";
    const key = label ? dateKey(label, calendar) : null;
    if (!key) {
      undated.push(r);
      continue;
    }
    const end = view.end ? (values(r, view.end)[0] ?? "") : "";
    const id = `${key}|${end}`;
    if (!moments.has(id)) moments.set(id, { label, key, end, rows: [] });
    moments.get(id)!.rows.push(r);
  }
  const sorted = [...moments.values()].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.end.localeCompare(b.end)));
  return { moments: sorted, undated };
}

/**
 * The items' order after dragging `path` before `before`, or, with no `before`, after the
 * last of `group` (the items it was dropped among), or last of all.
 */
export function moveBefore(paths: string[], path: string, before: string | null, group: string[] = []): string[] {
  const rest = paths.filter((p) => p !== path);
  let at = before ? rest.indexOf(before) : -1;
  if (at < 0) {
    const last = Math.max(-1, ...group.filter((p) => p !== path).map((p) => rest.indexOf(p)));
    at = last >= 0 ? last + 1 : rest.length;
  }
  return [...rest.slice(0, at), path, ...rest.slice(at)];
}

/** An end date moved with its start, so the event keeps its length; as it was when not a full date. */
export function shiftEnd(start: string, end: string, newStart: string, calendar: CalendarSettings | null = null): string {
  if (calendar) {
    const [from, to, at] = [start, end, newStart].map((d) => readDate(d, calendar));
    const moved = from && to && at ? moveEnd(from, to, at, calendar) : null;
    return moved ? writeDate(moved, calendar) : end;
  }
  const FULL = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2})?$/;
  if (![start, end, newStart].every((d) => FULL.test(d))) return end;
  // Hours count only when all three dates have them; otherwise the end keeps its own.
  const timed = [start, end, newStart].every((d) => d.length > 10);
  const at = (d: string) => Date.parse(`${d.slice(0, 10)}T${timed ? d.slice(11) : "00:00"}:00Z`);
  const moved = at(end) + at(newStart) - at(start);
  if (Number.isNaN(moved)) return end;
  const text = new Date(moved).toISOString();
  return timed ? `${text.slice(0, 10)}${end[10]}${text.slice(11, 16)}` : text.slice(0, 10) + end.slice(10);
}

/** Properties used by the listed notes, for the choices of the view editor. */
export function propertyNames(rows: ViewRow[]): string[] {
  const names = new Set<string>();
  for (const r of rows) for (const key of Object.keys(r.properties)) names.add(key);
  return [...names].sort((a, b) => a.localeCompare(b));
}

/** The file of a new view named `name` in the Views folder. */
export function viewPath(settings: NovelSettings, name: string): string {
  return join(settings.folders.views, name + VIEW_EXT);
}

export function isView(path: string, settings: NovelSettings): boolean {
  return isWithin(path, settings.folders.views) && /\.ya?ml$/i.test(path);
}

/**
 * The chapters (and prologue, epilogue) by the heading a view shows for them, in reading
 * order: a board grouped by chapter has them as columns, and moves scenes into them.
 */
export function chapterPaths(root: ManuscriptNode, settings: NovelSettings): Map<string, string> {
  return new Map([...chapterNames(root, settings)].map(([path, name]) => [name, path]));
}

/** Where a row's properties are written: the note, or a chapter's folder note. */
export function propertiesTarget(row: ViewRow): string {
  return row.file ?? folderNotePath(row.path);
}
