// Reading a scene aloud: the text is split into sentences, each with the words to say and
// the place it has in the file, so that the editor can show which one is being read.

import { splitSentences } from "./sentences";

export interface SpokenPart {
  from: number;
  to: number;
  /** What is said: the sentence without the marks of Markdown. */
  text: string;
}

// In the file but not read: the properties, comments, deleted words, the marks of revisions
// and highlights, the name of a note inside a link, HTML tags.
const HIDDEN = /^---\n[\s\S]*?\n---\n|\{>>[\s\S]*?<<\}|\{--[\s\S]*?--\}|\{~~[\s\S]*?~>|~~\}|\{\+\+|\+\+\}|\{==|==\}|%%[\s\S]*?%%|\[\[[^\]|\n]*\||\[\[|\]\]|<[^>\n]+>|\^\[|!\[[^\]\n]*\]\([^)\n]*\)/g;
// Marks that shape the text and are not said.
const MARKS = /[*_~`#>\\\]\[]|==/g;

const blank = (text: string, what: RegExp) => text.replace(what, (found) => found.replace(/[^\n]/g, " "));

/** The sentences from `start` to the end of the text, in order. A sentence that holds `start` is read whole. */
export function spokenParts(text: string, start = 0): SpokenPart[] {
  const read = blank(blank(text, HIDDEN), MARKS);
  const out: SpokenPart[] = [];
  let offset = 0;
  for (const line of read.split("\n")) {
    const at = offset;
    offset += line.length + 1;
    // A line of dashes or asterisks parts two scenes: nothing to say.
    if (!/[\p{L}\p{N}]/u.test(line)) continue;
    for (const { text: raw, at: inLine } of splitSentences(line)) {
      // Where a mark stood a space is left: none before a comma or a stop.
      const said = raw.replace(/\s+/g, " ").replace(/ ([,.;:!?…»”)])/g, "$1").trim();
      if (!/[\p{L}\p{N}]/u.test(said)) continue;
      const from = at + inLine + (raw.length - raw.trimStart().length);
      const to = at + inLine + raw.trimEnd().length;
      if (to <= start) continue;
      out.push({ from, to, text: said });
    }
  }
  return out;
}

/** The voice to read a language with, among those the system has: the same country first, then the same language. */
export function pickVoice<V extends { lang: string; default?: boolean }>(voices: V[], language: string): V | null {
  const wanted = language.toLowerCase().replace("_", "-");
  const short = wanted.slice(0, 2);
  const same = voices.filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith(short));
  return same.find((v) => v.lang.toLowerCase().replace("_", "-") === wanted) ?? same.find((v) => v.default) ?? same[0] ?? null;
}
