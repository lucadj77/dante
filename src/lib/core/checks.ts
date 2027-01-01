// Things worth a look before the novel leaves the desk: what is missing, what is still open,
// what does not add up. Each check lists where to look; none of them is an error by itself.

import { isChange, parseCritic } from "./critic";
import { SYNOPSIS } from "./manuscript";
import { noteTitle, type NoteIndex } from "./notes";
import { calendarOf, type CalendarSettings } from "./calendar";
import { isWithin } from "./path";
import { dateKey } from "./views";
import { projectStatus, type NovelSettings } from "./settings";
import type { ManuscriptStats, Mention } from "./statistics";

export type CheckKind = "empty" | "synopsis" | "status" | "open" | "length" | "spelling" | "vanished" | "unused" | "dates" | "backwards";
export const CHECKS: CheckKind[] = ["empty", "synopsis", "status", "open", "length", "spelling", "vanished", "unused", "dates", "backwards"];

export interface CheckItem {
  /** The scene, chapter or note to open. */
  path: string;
  title: string;
  /** A word to find in the scene once it is open. */
  find?: string;
  /** Numbers and names for the line that describes the item. */
  values: Record<string, string | number>;
}

export interface Check {
  kind: CheckKind;
  items: CheckItem[];
}

const filled = (value: unknown) => (Array.isArray(value) ? value.length > 0 : value !== undefined && value !== null && String(value).trim() !== "");

/** The distance between two words is one letter changed, added, missing or swapped with the next. */
export function oneLetterApart(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  const rest = (x: string, y: string) => a.slice(i + x.length) === b.slice(i + y.length);
  if (a.length === b.length) return rest("x", "x") || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  return a.length > b.length ? rest("x", "") : rest("", "x");
}

/** The properties a timeline reads as the start and the end of what it shows. */
export interface DateSpan {
  date: string;
  end: string;
}

/** Whether a date can exist: a day its month has, in our calendar or in the novel's. */
export function existingDate(value: string, calendar: CalendarSettings | null): boolean {
  if (!dateKey(value, calendar)) return false;
  if (calendar) return true;
  const m = /^(-?\d+)-(\d{1,2})(?:-(\d{1,2}))?/.exec(value.trim());
  if (!m) return true;
  const month = Number(m[2]);
  if (month < 1 || month > 12) return false;
  if (m[3] === undefined) return true;
  // Year 2000 stands for any leap year; whether 1900 was one is left to the writer.
  return Number(m[3]) >= 1 && Number(m[3]) <= new Date(Date.UTC(2000, month, 0)).getUTCDate();
}

/** Whether `a` comes before `b` for certain: "March 1628" is not before "7 March 1628". */
export function earlier(a: string, b: string, calendar: CalendarSettings | null): boolean {
  const [x, y] = [dateKey(a, calendar), dateKey(b, calendar)];
  if (!x || !y) return false;
  const [p, q] = [x.split("-"), y.split("-")];
  for (let i = 0; i < p.length; i++) {
    if (i > 0 && (!Number(p[i]) || !Number(q[i]))) return false;
    if (p[i] !== q[i]) return p[i] < q[i];
  }
  return false;
}

const CAPITAL = /(?:^|[^\p{L}\p{N}])(\p{Lu}[\p{L}]{4,})(?![\p{L}\p{N}])/gu;

/** What to look at in the novel, check by check; a check with nothing to show has no items. */
export function novelChecks(stats: ManuscriptStats, index: NoteIndex, settings: NovelSettings, named: Mention[], spans: DateSpan[] = []): Check[] {
  const items: Record<CheckKind, CheckItem[]> = { empty: [], synopsis: [], status: [], open: [], length: [], spelling: [], vanished: [], unused: [], dates: [], backwards: [] };
  const status = projectStatus(settings).name;

  for (const scene of stats.scenes) {
    const note = index.notes.get(scene.path);
    const at = { path: scene.path, title: scene.title };
    if (scene.words === 0) {
      items.empty.push({ ...at, values: {} });
      continue;
    }
    if (!filled(note?.properties[SYNOPSIS])) items.synopsis.push({ ...at, values: {} });
    if (!filled(note?.properties[status])) items.status.push({ ...at, values: {} });
    const marks = parseCritic(note?.body ?? "");
    const changes = marks.filter(isChange).length;
    const comments = marks.length - changes;
    if (marks.length) items.open.push({ ...at, values: { changes, comments } });
  }

  // Chapters far from the others: more than twice the usual length, or less than half.
  const chapters = stats.chapters.filter((c) => c.words > 0);
  if (chapters.length >= 4) {
    const sorted = chapters.map((c) => c.words).sort((a, b) => a - b);
    const middle = sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
    const usual = chapters.reduce((n, c) => n + c.characters, 0) / chapters.reduce((n, c) => n + c.words, 0);
    for (const c of chapters) {
      if (c.words > middle * 2 || c.words < middle / 2) {
        items.length.push({ path: c.path, title: c.title, values: { how: c.words > middle ? "long" : "short", words: c.words, characters: c.characters, usualWords: Math.round(middle), usualCharacters: Math.round(middle * usual) } });
      }
    }
  }

  // A name of the Story Bible written another way: a capitalised word one letter away from
  // it, that is no name itself and never stands in small letters, as a common word would.
  const names = new Map<string, string>();
  for (const m of named) {
    const note = index.notes.get(m.path);
    for (const name of [m.title, ...(note?.aliases ?? [])]) for (const word of name.split(/[^\p{L}]+/u)) if ([...word].length >= 5 && /^\p{Lu}/u.test(word)) names.set(word, m.title);
  }
  if (names.size) {
    const seen = new Map<string, { count: number; path: string; title: string }>();
    const small = new Set<string>();
    for (const scene of stats.scenes) {
      for (const m of scene.text.matchAll(/\p{Ll}[\p{L}]{4,}/gu)) small.add(m[0]);
      for (const m of scene.text.matchAll(CAPITAL)) {
        const found = seen.get(m[1]);
        if (found) found.count++;
        else seen.set(m[1], { count: 1, path: scene.path, title: scene.title });
      }
    }
    for (const [word, where] of seen) {
      if (names.has(word) || small.has(word.toLowerCase())) continue;
      // "the Bennets" are the Bennet family, not a slip.
      const like = [...names.keys()].find((name) => oneLetterApart(word, name) && word !== name + "s" && name !== word + "s");
      if (!like) continue;
      items.spelling.push({ path: where.path, title: where.title, find: word, values: { word, count: where.count, name: like, times: seen.get(like)?.count ?? 0 } });
    }
  }

  // Someone or something named in several scenes, then not for half the novel, then again.
  const order = new Map(stats.scenes.map((s, i) => [s.path, i]));
  const longGap = Math.max(5, Math.ceil(stats.scenes.length / 2));
  for (const m of named) {
    if (m.count === 0) {
      // Linked from a scene's properties or text, it is used all the same.
      if (!stats.scenes.some((s) => index.notes.get(s.path)?.links.includes(m.path))) items.unused.push({ path: m.path, title: m.title, values: {} });
      continue;
    }
    if (m.scenes.length < 3) continue;
    const at = m.scenes.map((path) => order.get(path) ?? 0);
    for (let i = 1; i < at.length; i++) {
      const gap = at[i] - at[i - 1] - 1;
      if (gap < longGap) continue;
      items.vanished.push({ path: m.scenes[i], title: m.title, find: m.title, values: { scenes: gap, last: stats.scenes[at[i - 1]].title, next: stats.scenes[at[i]].title } });
      break;
    }
  }

  const calendar = calendarOf(settings);
  const dateNames = new Set(Object.entries(settings.properties).filter(([, def]) => def.kind === "date").map(([name]) => name.toLowerCase()));
  const dateOf = (path: string, name: string) => {
    const found = Object.entries(index.notes.get(path)?.properties ?? {}).find(([key]) => key.toLowerCase() === name.toLowerCase());
    return typeof found?.[1] === "string" || typeof found?.[1] === "number" ? String(found[1]).trim() : "";
  };

  // A date that is not one, or that no year has, and something that ends before it starts.
  for (const [path, note] of index.notes) {
    if (isWithin(path, settings.folders.templates)) continue;
    const at = { path, title: stats.scenes.find((s) => s.path === path)?.title ?? noteTitle(path, settings.folders.manuscript) };
    for (const [name, value] of Object.entries(note.properties)) {
      if (!dateNames.has(name.toLowerCase()) || (typeof value !== "string" && typeof value !== "number") || String(value).trim() === "") continue;
      if (!existingDate(String(value), calendar)) items.dates.push({ ...at, values: { how: "invalid", name, date: String(value) } });
    }
    for (const span of spans) {
      const [start, end] = [dateOf(path, span.date), dateOf(path, span.end)];
      if (start && end && earlier(end, start, calendar)) items.dates.push({ ...at, values: { how: "ends", start, end } });
    }
  }

  // A scene dated before the one that precedes it in the novel: a flashback, or a slip.
  // Each scene is held against the last dated one, so a long flashback is told once.
  for (const name of dateNames) {
    let last: { title: string; date: string } | null = null;
    let book = "";
    for (const scene of stats.scenes) {
      // Each book of a series may start before the end of the one before it.
      if (scene.book !== book) last = null;
      book = scene.book;
      const date = dateOf(scene.path, name);
      if (!date || !existingDate(date, calendar)) continue;
      if (last && earlier(date, last.date, calendar)) items.backwards.push({ path: scene.path, title: scene.title, values: { date, before: last.date, scene: last.title } });
      last = { title: scene.title, date };
    }
  }

  return CHECKS.map((kind) => ({ kind, items: items[kind] }));
}
