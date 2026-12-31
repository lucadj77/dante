/**
 * A book exported to Word, corrected there and sent back: what changed is written into the
 * scenes it came from as revisions in CriticMarkup, signed by who made them, to accept or
 * reject one by one. Comments written in Word come back as comments.
 *
 * The scenes are found by the bookmarks Dante's export leaves at their start, or, in a file
 * that lost them, by the paragraphs that did not change. The corrected text is compared with
 * what Dante itself reads back from its own export, so that what Word cannot hold (links
 * between notes, embedded notes, images) never shows as a change.
 */
import { commentMark, discussion, isChange, parseCritic, today, type Comment, type CriticItem } from "../critic";
import { diffWords } from "../diff";
import { buildBook } from "../export/book";
import { bookOf } from "../manuscript";
import { bookToDocx, docxBytes, END_MARK, sceneMark } from "../export/docx";
import { replaceBody, splitNote } from "../frontmatter";
import type { Project } from "../project";
import { takeSnapshot } from "../snapshots";
import { applyTypography } from "../typography";
import { readDocx, type DocBlock } from "./docx";
import { SCENE_BREAK } from "./structure";

export interface Missed {
  /** The words before and after the change, as the corrected file has them. */
  old: string;
  new: string;
  who: string;
}

export interface CorrectedScene {
  path: string;
  title: string;
  /** The scene's text as it was read, and with the corrections written in. */
  before: string;
  after: string;
  changes: number;
  comments: number;
  /** Changes that found no place in the scene, to make by hand. */
  missed: Missed[];
}

export interface Corrected {
  /** Scenes with something to bring back or to make by hand, in the book's order. */
  scenes: CorrectedScene[];
  /** Scenes that the file no longer lets tell apart: nothing is touched in them. */
  unrecognised: { path: string; title: string }[];
  /** How many scenes of the book the file holds. */
  found: number;
}

// A word takes the spaces after it, so that a word added or taken away goes with its space.
const WORDS = /[^\s]+[ \t]*|\s+/g;
const OPEN = "\uE000";
const CLOSE = "\uE001";
const HIDDEN = /\uE000\d+\uE001[ \t]*|[^\s\uE000]+[ \t]*|\s+/g;

/** A text as it reads once its changes are accepted, and whose each part of it is. */
interface Reading {
  text: string;
  /** Stretches added by someone, in `text`. */
  added: { from: number; to: number; author: string | null; date: string | null }[];
  /** Places where someone took words away. */
  cut: { at: number; author: string | null; date: string | null }[];
  threads: { from: number; to: number; comments: Comment[] }[];
}

function reading(text: string): Reading {
  const out: Reading = { text: "", added: [], cut: [], threads: [] };
  let pos = 0;
  for (const item of parseCritic(text)) {
    out.text += text.slice(pos, item.from);
    pos = item.to;
    const from = out.text.length;
    const who = { author: item.author, date: item.date };
    if (item.kind === "addition") {
      out.text += text.slice(item.contentFrom, item.contentTo);
      out.added.push({ from, to: out.text.length, ...who });
    } else if (item.kind === "deletion") {
      out.cut.push({ at: from, ...who });
      // Words taken away between two spaces leave one of them.
      if (/[ \t]$/.test(out.text) && /[ \t]/.test(text[pos] ?? "")) pos++;
    }
    else if (item.kind === "substitution") {
      out.cut.push({ at: from, ...who });
      out.text += text.slice(item.newFrom, item.newTo);
      out.added.push({ from, to: out.text.length, ...who });
    } else {
      if (item.kind === "highlight") out.text += text.slice(item.contentFrom, item.contentTo);
      const comments = discussion(item);
      if (comments.length) out.threads.push({ from, to: out.text.length, comments });
    }
  }
  out.text += text.slice(pos);
  return out;
}

/** Stretches two texts share, word for word: where each begins in the one and in the other. */
interface Shared {
  a: number;
  b: number;
  length: number;
}
interface Hunk {
  a0: number;
  a1: number;
  b0: number;
  b1: number;
}

function compare(a: string, b: string, tokens: RegExp): { shared: Shared[]; hunks: Hunk[] } {
  const shared: Shared[] = [];
  const hunks: Hunk[] = [];
  let i = 0;
  let j = 0;
  let open: Hunk | null = null;
  for (const part of diffWords(a, b, tokens)) {
    if (part.type === "same") {
      shared.push({ a: i, b: j, length: part.text.length });
      i += part.text.length;
      j += part.text.length;
      open = null;
      continue;
    }
    if (!open) hunks.push((open = { a0: i, a1: i, b0: j, b1: j }));
    if (part.type === "removed") open.a1 = i += part.text.length;
    else open.b1 = j += part.text.length;
  }
  return { shared, hunks };
}

const key = (c: Comment | undefined) => (c ? `${(c.author ?? "").toLowerCase()}|${c.date ?? ""}|${c.text.replace(/\s+/g, " ").trim()}` : "");
const excerpt = (text: string) => {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > 120 ? flat.slice(0, 117) + "…" : flat;
};

/**
 * Writes into a scene what a corrected copy changed. `base` is the scene as Dante reads it
 * back from its own export, `theirs` as it reads the corrected file; changes nobody signed
 * take `who`.
 */
export function bringBack(
  original: string,
  base: string,
  theirs: string,
  who: string,
  date: string = today(),
  typeset: (text: string) => string = (text) => text,
): Pick<CorrectedScene, "after" | "changes" | "comments" | "missed"> {
  const there = reading(theirs);
  const here = reading(base).text;

  // The scene with its own comments and revisions as single words, which no change may split.
  const items = parseCritic(original);
  let hidden = "";
  const spots: { at: number; item: CriticItem }[] = [];
  let pos = 0;
  items.forEach((item, n) => {
    hidden += original.slice(pos, item.from);
    spots.push({ at: hidden.length, item });
    hidden += OPEN + n + CLOSE;
    pos = item.to;
  });
  hidden += original.slice(pos);
  /** A place in the hidden text, in the scene as written. */
  const real = (at: number) => {
    let shift = 0;
    for (const spot of spots) {
      if (spot.at >= at) break;
      shift += spot.item.to - spot.item.from - (hidden.indexOf(CLOSE, spot.at) + 1 - spot.at);
    }
    return at + shift;
  };

  // The export changes quotes, dashes and apostrophes: the scene is compared as it reads with
  // the same typography, word for word, and each word is found again where it was written.
  const words = hidden.match(HIDDEN) ?? [];
  let dressed = (typeset(hidden).match(HIDDEN) ?? []) as string[];
  if (dressed.length !== words.length) dressed = words;
  // Where each word begins, as it reads and as it is written.
  const reads: number[] = [];
  const writes: number[] = [];
  {
    let d = 0;
    let w = 0;
    words.forEach((word, n) => {
      reads.push(d);
      writes.push(w);
      d += dressed[n].length;
      w += word.length;
    });
    reads.push(d);
    writes.push(w);
  }
  /** A place in the text as it reads, in the hidden one: null inside a word the export changed. */
  const written = (at: number): number | undefined => {
    let lo = 0;
    let hi = reads.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (reads[mid] <= at) lo = mid;
      else hi = mid - 1;
    }
    if (reads[lo] === at) return writes[lo];
    const word = words[lo];
    // Inside a word: the same place when the export left its length alone, and never inside
    // a comment or a revision of the scene.
    if (word === undefined || word.includes(OPEN) || dressed[lo].length !== word.length) return undefined;
    return writes[lo] + at - reads[lo];
  };
  const mine = compare(here, dressed.join(""), HIDDEN);
  const edits = compare(here, there.text, WORDS);
  /** A stretch of the exported text, in the scene as written: null where the two differ. */
  const place = (from: number, to: number): { from: number; to: number } | null => {
    for (const s of mine.shared) {
      if (s.a <= from && to <= s.a + s.length) {
        const start = written(s.b + from - s.a);
        const end = written(s.b + to - s.a);
                return start === undefined || end === undefined ? null : { from: real(start), to: real(end) };
      }
    }
    // Nothing to compare: an empty scene takes what was written in it.
    if (!here && !hidden && from === 0 && to === 0) return { from: 0, to: 0 };
    return null;
  };
  /** A place in the corrected text, in the exported one: null inside a change. */
  const back = (at: number, end = false): number | null => {
    for (const s of edits.shared) {
      if (end ? s.b < at && at <= s.b + s.length : s.b <= at && at < s.b + s.length) return s.a + at - s.b;
    }
    return null;
  };

  const out: { from: number; to: number; text: string; order: number }[] = [];
  const missed: Missed[] = [];
  let changes = 0;
  for (const h of edits.hunks) {
    const removed = here.slice(h.a0, h.a1);
    const added = there.text.slice(h.b0, h.b1);
    const signer =
      there.added.find((s) => s.from < h.b1 && h.b0 < s.to) ??
      there.cut.find((c) => h.b0 <= c.at && c.at <= h.b1) ??
      null;
    const author = signer?.author || who;
    const sig = commentMark(author, signer?.date ?? date);
    const at = place(h.a0, h.a1);
    if (!at) {
      missed.push({ old: excerpt(removed), new: excerpt(added), who: author });
      continue;
    }
    out.push({ ...at, order: 0, text: (removed ? `{--${original.slice(at.from, at.to)}--}${sig}` : "") + (added ? `{++${added}++}${sig}` : "") });
    changes++;
  }

  // Comments: a reply joins the discussion it answers, a new one marks its words when they
  // are still as they were, or stands at their end.
  const known = new Map(items.filter((item) => !isChange(item)).map((item) => [key(discussion(item)[0]), item]));
  let comments = 0;
  const say = (list: Comment[]) => list.map((c) => commentMark(c.author ?? who, c.date ?? date, c.text)).join("");
  for (const thread of there.threads) {
    const old = known.get(key(thread.comments[0]));
    if (old) {
      const fresh = thread.comments.slice(discussion(old).length);
      if (fresh.length) {
        out.push({ from: old.to, to: old.to, order: 1, text: say(fresh) });
        comments += fresh.length;
      }
      continue;
    }
    comments += thread.comments.length;
    const from = back(thread.from);
    const to = back(thread.to, true);
    const whole = from !== null && to !== null && to > from ? place(from, to) : null;
    if (whole && !out.some((e) => e.from < whole.to && whole.from < e.to) && !/[\uE000{}]/.test(original.slice(whole.from, whole.to))) {
      out.push({ from: whole.from, to: whole.from, order: 2, text: "{==" });
      out.push({ from: whole.to, to: whole.to, order: -1, text: "==}" + say(thread.comments) });
      continue;
    }
    // At the end of the words it was about: the first place after them that is still there.
    let spot: number | null = null;
    for (const s of edits.shared) {
      if (s.b + s.length < thread.to) continue;
      // A place inside a word the export changed has none in the scene: the end of that word has.
      for (let a = s.a + Math.max(0, thread.to - s.b); a <= s.a + s.length && spot === null; a++) spot = place(a, a)?.from ?? null;
      if (spot !== null) break;
    }
    const at = spot ?? original.length;
    out.push({ from: at, to: at, order: 1, text: say(thread.comments) });
  }

  // From the end, so that earlier places stay where they are.
  out.sort((x, y) => y.from - x.from || y.order - x.order);
  let after = original;
  for (const e of out) after = after.slice(0, e.from) + e.text + after.slice(e.to);
  return { after, changes, comments, missed };
}

type Texts = Map<string, string>;
const isBreak = (b: DocBlock) => b.kind === "heading" || !b.text.trim() || SCENE_BREAK.test(b.text.replace(/\\/g, "").trim());
const flat = (text: string) => reading(text).text.replace(/\s+/g, " ").trim();

/** The text of each scene in a file, by the scene's mark. `starts` says where each begins. */
function scenesIn(blocks: DocBlock[], starts: Map<string, number>, end: number): Texts {
  const out: Texts = new Map();
  const order = [...starts].sort((x, y) => x[1] - y[1]);
  order.forEach(([mark, from], n) => {
    let to = n + 1 < order.length ? order[n + 1][1] : end;
    while (to > from && isBreak(blocks[to - 1])) to--;
    let first = from;
    // The scene's own heading is not its text.
    while (first < to && blocks[first].kind === "heading") first++;
    out.set(mark, blocks.slice(first, to).map((b) => (b.kind === "heading" ? "#".repeat(Math.max(1, b.level)) + " " + b.text : b.text)).join("\n\n"));
  });
  return out;
}

/**
 * Reads a corrected Word file against the project: for each scene, the text with the
 * corrections written in as revisions. Nothing is saved: `applyCorrected` does that.
 */
export async function readCorrected(project: Project, bytes: Uint8Array, who: string, labels: { note: string; words: string }, date: string = today()): Promise<Corrected> {
  const book = await buildBook(project, { revisions: "accept" });
  const exported = (await readDocx(await docxBytes(bookToDocx(book, project.settings.export.docx, { words: labels.words })), { note: labels.note })).blocks;
  const theirs = (await readDocx(bytes, { note: labels.note })).blocks;

  const paths = book.entries.flatMap((e) => e.scenes.map((s) => s.path)).filter((p): p is string => !!p);
  const markOf = new Map(paths.map((p) => [sceneMark(p), p]));
  const starts = (blocks: DocBlock[]) => {
    const found = new Map<string, number>();
    blocks.forEach((b, i) => {
      if (b.mark && markOf.has(b.mark) && !found.has(b.mark)) found.set(b.mark, i);
    });
    return found;
  };
  const endOf = (blocks: DocBlock[]) => {
    const at = blocks.findIndex((b) => b.mark === END_MARK);
    return at === -1 ? blocks.length : at;
  };
  const mineStarts = starts(exported);
  const mine = scenesIn(exported, mineStarts, endOf(exported));

  // Scenes whose mark the file lost are found by their paragraphs that did not change.
  const theirStarts = starts(theirs);
  const order = paths.map(sceneMark).filter((m) => mineStarts.has(m));
  const lost = order.filter((m) => !theirStarts.has(m));
  const doubtful = new Set<string>();
  if (lost.length) {
    const where = new Map<string, number[]>();
    theirs.forEach((b, i) => {
      if (isBreak(b)) return;
      const k = flat(b.text);
      if (k.length < 12) return;
      where.set(k, [...(where.get(k) ?? []), i]);
    });
    for (const mark of lost) {
      const n = order.indexOf(mark);
      // Between the scenes around it that were found.
      let low = -1;
      for (let k = n - 1; k >= 0 && low === -1; k--) low = theirStarts.get(order[k]) ?? -1;
      let high = theirs.length;
      for (let k = n + 1; k < order.length && high === theirs.length; k++) high = theirStarts.get(order[k]) ?? theirs.length;
      let first = -1;
      for (const paragraph of (mine.get(mark) ?? "").split("\n\n")) {
        const at = (where.get(flat(paragraph)) ?? []).filter((i) => i > low && i < high);
        if (at.length === 1) {
          first = at[0];
          break;
        }
      }
      if (first === -1) {
        // Its words may now read as the end of the scene before: neither is touched.
        doubtful.add(mark);
        if (n > 0) doubtful.add(order[n - 1]);
        continue;
      }
      // Back to the heading or the break before it, when the paragraphs between are new.
      let from = first;
      for (let i = first - 1; i > low; i--) {
        if (isBreak(theirs[i])) {
          from = i + 1;
          break;
        }
        if ([...mine.values()].some((text) => text.split("\n\n").some((p) => flat(p) === flat((theirs[i] as { text: string }).text)))) break;
      }
      theirStarts.set(mark, from);
    }
  }
  const sent = scenesIn(theirs, theirStarts, endOf(theirs));

  const titles = new Map<string, string>();
  const walk = (node: Project["manuscript"]) => {
    if (node.kind === "scene") titles.set(node.path, node.title);
    node.children.forEach(walk);
  };
  walk(project.manuscript);

  /** The books of the series the file has scenes of. */
  const seen = new Set<string>();
  const result: Corrected = { scenes: [], unrecognised: [], found: 0 };
  for (const mark of order) {
    const path = markOf.get(mark)!;
    const title = titles.get(path) ?? path;
    const text = sent.get(mark);
    if (text === undefined || doubtful.has(mark)) {
      result.unrecognised.push({ path, title });
      continue;
    }
    result.found++;
    seen.add(bookOf(project.manuscript, path)?.path ?? "");
    const before = splitNote(await project.fs.readText(path)).body;
    // The export leaves out the empty lines around a scene; so does the comparison.
    const lead = /^\s*/.exec(before)![0];
    const trail = /\s*$/.exec(before.slice(lead.length))![0];
    const core = before.slice(lead.length, before.length - trail.length);
    const brought = bringBack(core, mine.get(mark) ?? "", text, who, date, (t) => applyTypography(t, project.settings.export.typography));
    if (!brought.changes && !brought.comments && !brought.missed.length) continue;
    result.scenes.push({ path, title, before, ...brought, after: lead + brought.after + trail });
  }
  // The file of one book says nothing of the others.
  if (seen.size) result.unrecognised = result.unrecognised.filter((s) => seen.has(bookOf(project.manuscript, s.path)?.path ?? ""));
  return result;
}

/** Saves the corrections, with a snapshot of each scene as it was. Returns how many scenes changed. */
export async function applyCorrected(project: Project, corrected: Corrected, snapshotName: string): Promise<number> {
  let done = 0;
  for (const scene of corrected.scenes) {
    if (scene.after === scene.before) continue;
    const file = await project.fs.readText(scene.path);
    // Written in the meantime: left as it is.
    if (splitNote(file).body !== scene.before) continue;
    await takeSnapshot(project.fs, scene.path, snapshotName);
    await project.fs.writeText(scene.path, replaceBody(file, scene.after));
    done++;
  }
  await project.reload();
  return done;
}
