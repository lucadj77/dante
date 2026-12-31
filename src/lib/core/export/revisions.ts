// Revisions and comments kept in the exported book, for Word: a change stays a change that
// Word can accept or reject, a comment a comment in the margin, each with its author and date.
//
// The text goes through typography and the Markdown parser between here and the document, so
// each mark of CriticMarkup is first turned into private-use characters the parser reads as
// text ({++mare++} becomes ⟨ins 0⟩mare⟨end⟩), and they are taken out of the runs afterwards.

import { discussion, isChange, parseCritic, type CriticItem } from "../critic";
import type { Block, Run } from "./book";

/** Who made a change, and when, for the text of a run. */
export interface RunRevision {
  kind: "ins" | "del";
  author: string;
  /** YYYY-MM-DD, or "" when the change was not dated. */
  date: string;
}

export interface RunComment {
  author: string;
  date: string;
  text: string;
}

/** What the marks of one scene stand for, by their number. */
export interface RevisionMarks {
  changes: Omit<RunRevision, "kind">[];
  /** The comments of each thread, the first and its replies. */
  threads: RunComment[][];
}

const INS = "\u{F0010}";
const DEL = "\u{F0011}";
const END = "\u{F0012}";
const NOTE_FROM = "\u{F0013}";
const NUMBER_END = "\u{F0014}";
const NOTE_TO = "\u{F0015}";
const MARK = /([\u{F0010}\u{F0011}\u{F0013}\u{F0015}])(\d+)\u{F0014}|\u{F0012}/gu;

const open = (mark: string, n: number) => `${mark}${n}${NUMBER_END}`;

/**
 * The text with its changes and comments turned into marks, and what each mark stands for.
 * A highlight nobody commented is a note to self: its text stays, without a mark.
 */
export function markRevisions(markdown: string): { text: string; marks: RevisionMarks } {
  const marks: RevisionMarks = { changes: [], threads: [] };
  let text = "";
  let last = 0;
  const change = (item: CriticItem) => marks.changes.push({ author: item.author ?? "", date: item.date ?? "" }) - 1;
  for (const item of parseCritic(markdown)) {
    text += markdown.slice(last, item.from);
    last = item.to;
    const content = markdown.slice(item.contentFrom, item.contentTo);
    let body = "";
    if (item.kind === "addition") body = open(INS, change(item)) + content + END;
    else if (item.kind === "deletion") body = open(DEL, change(item)) + content + END;
    else if (item.kind === "substitution") {
      const n = change(item);
      body = open(DEL, n) + content + END + open(INS, n) + markdown.slice(item.newFrom, item.newTo) + END;
    } else if (item.kind === "highlight") body = content;
    const said = discussion(item).map((c) => ({ author: c.author ?? "", date: c.date ?? "", text: c.text }));
    if (said.length) {
      const n = marks.threads.push(said) - 1;
      body = open(NOTE_FROM, n) + body + open(NOTE_TO, n);
    }
    text += body;
  }
  return { text: text + markdown.slice(last), marks };
}

/** The marked text as it reads with every change accepted and no comment, where marks cannot be kept. */
export function acceptMarks(text: string): string {
  return text.replace(/\u{F0011}\d+\u{F0014}[^\u{F0012}]*\u{F0012}/gu, "").replace(MARK, "");
}

/**
 * The blocks with the marks taken out of their text: the runs inside a change say whose it
 * is, and a run without text stands where a comment starts and where it ends. A change can
 * run over several paragraphs: what is open at the end of one goes on in the next.
 */
export function applyRevisions(blocks: Block[], marks: RevisionMarks): Block[] {
  if (!marks.changes.length && !marks.threads.length) return blocks;
  let rev: RunRevision | undefined;
  const fix = (items: Run[]): Run[] => {
    const out: Run[] = [];
    const push = (r: Run, text: string) => {
      if (text) out.push(rev ? { ...r, text, rev } : { ...r, text });
    };
    for (const r of items) {
      if (r.footnote) {
        // A note called from text that a change takes away goes with it.
        if (rev?.kind !== "del") out.push(r);
        continue;
      }
      if (r.image || r.lineBreak) {
        out.push(r);
        continue;
      }
      let last = 0;
      for (const m of r.text.matchAll(MARK)) {
        push(r, r.text.slice(last, m.index));
        last = m.index! + m[0].length;
        const n = Number(m[2]);
        if (m[0] === END) rev = undefined;
        else if (m[1] === INS || m[1] === DEL) {
          const by = marks.changes[n];
          rev = by ? { kind: m[1] === INS ? "ins" : "del", ...by } : undefined;
        } else if (marks.threads[n]) out.push({ text: "", comment: { at: m[1] === NOTE_FROM ? "start" : "end", thread: marks.threads[n] } });
      }
      push(r, r.text.slice(last));
    }
    return out;
  };
  return blocks.map((b) => {
    if (b.type === "table") return { ...b, header: b.header.map(fix), rows: b.rows.map((row) => row.map(fix)), caption: b.caption && fix(b.caption) };
    if (b.type === "image") return b.caption ? { ...b, caption: fix(b.caption) } : b;
    if ("runs" in b) return { ...b, runs: fix(b.runs) };
    return b;
  });
}

/** Whether a text has changes or comments an export could keep. */
export function hasRevisions(markdown: string): boolean {
  return parseCritic(markdown).some((item) => isChange(item) || discussion(item).length > 0);
}
