// Lenses for rereading a scene: one thing at a time is marked in the text, where it is
// written. The same estimates as the Statistics section makes on the whole novel (style.ts),
// read here from the scene as it is in the editor.

import { STOPWORDS } from "./statistics";
import { sentences, spokenRanges } from "./style";

export type Lens = "dialogue" | "repetitions" | "long";
export const LENSES: Lens[] = ["dialogue", "repetitions", "long"];

export interface LensOptions {
  language: string;
  /** A sentence with more words than this is long. */
  longSentence: number;
  /** A word used again within this many words is a repetition. */
  window: number;
}

export interface Range {
  from: number;
  to: number;
}

const WORD = /[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu;
const count = (text: string) => text.match(WORD)?.length ?? 0;

// What is in the file but is not the text read: comments, deleted words, the marks of
// revisions and highlights, the name of a note inside a link, HTML tags and the properties.
const HIDDEN = /^---\n[\s\S]*?\n---\n|\{>>[\s\S]*?<<\}|\{--[\s\S]*?--\}|\{~~[\s\S]*?~>|~~\}|\{\+\+|\+\+\}|\{==|==\}|%%[\s\S]*?%%|\[\[[^\]|\n]*\||\[\[|\]\]|<[^>\n]+>/g;

/** The text with what is not read turned into spaces, so that every place stays where it is. */
export function readable(text: string): string {
  return text.replace(HIDDEN, (hidden) => hidden.replace(/[^\n]/g, " "));
}

/** The stretches of a scene that a lens marks, in order. */
export function lensRanges(text: string, lens: Lens, options: LensOptions): Range[] {
  const read = readable(text);
  const out: Range[] = [];
  if (lens === "repetitions") {
    const lang = options.language.slice(0, 2);
    const stop = new Set((STOPWORDS[lang] ?? STOPWORDS.en).split(" "));
    const tokens = [...read.matchAll(WORD)];
    const last = new Map<string, number>();
    const marked = new Set<number>();
    tokens.forEach((match, i) => {
      // Elided articles and prepositions: "l’amico" is "amico".
      const word = match[0].toLocaleLowerCase(options.language).replace(/^\p{L}{1,5}['’]/u, "");
      if ([...word].length < 4 || stop.has(word) || /^\p{N}+$/u.test(word)) return;
      const before = last.get(word);
      last.set(word, i);
      // Said twice in a row or around one word, it is usually meant.
      if (before === undefined || i - before > options.window || i - before <= 2) return;
      marked.add(before).add(i);
    });
    for (const i of [...marked].sort((a, b) => a - b)) {
      const m = tokens[i];
      const word = m[0].replace(/^\p{L}{1,5}['’]/u, "");
      const to = m.index! + m[0].length;
      out.push({ from: to - word.length, to });
    }
    return out;
  }
  let offset = 0;
  for (const line of read.split("\n")) {
    const at = offset;
    offset += line.length + 1;
    if (!line.trim()) continue;
    if (lens === "dialogue") {
      for (const r of spokenRanges(line)) if (line.slice(r.from, r.to).trim()) out.push({ from: at + r.from, to: at + r.to });
    } else {
      for (const s of sentences(line)) if (count(s.text) > options.longSentence) out.push({ from: at + s.at, to: at + s.at + s.text.length });
    }
  }
  return out;
}
