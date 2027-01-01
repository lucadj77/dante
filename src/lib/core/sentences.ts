// Where a sentence ends: at a full stop, a question or exclamation mark, or an ellipsis, with
// the quotes that close it. The stop of an abbreviation ("Mr. Darcy", "il sig. Rossi") does not
// end it. Italian and English are read together, since a novel can have words of both.

const set = (words: string) => new Set(words.split(" "));

/** Before a name or a title: what follows belongs to the same sentence. */
const TITLES = set("mr mrs ms mx messrs dr st mme mlle prof capt lt sgt cpl gov pres sen mt sig sigg dott avv ing geom mons egr gent spett magg serg brig fra.lli cfr vs e.g i.e");
/** The same, but also plain words in one of the two languages ("the arch", "go on"): with a capital, or after an Italian article. */
const TITLES_OR_WORDS = set("gen col rev hon arch rag cav comm on cap");
const AFTER_ARTICLE = set("ten");
const ARTICLE = /(?:(?:^|[^\p{L}])(?:il|del|al|dal|sul|un)\s+|l['’])$/iu;
/** Before a number. */
const NUMBERED = set("no nos n nn num art artt pag pagg p pp vol voll cap capp fig figg ch tel sec par");
/** Often the last word of a sentence: it goes on only when a small letter follows. */
const MAYBE_LAST = set("ecc etc es ca ss seg segg jr sr esq inc ltd co corp ave blvd approx dept pag pagg vol cap fig art no gen feb mar apr mag giu lug ago set sett ott nov dic jan jun jul aug sep sept oct dec");

/** True when the stop just before `end` belongs to an abbreviation or a number, and the sentence goes on. */
function goesOn(text: string, end: number): boolean {
  const closed = /\.([)\]]*)$/.exec(text.slice(Math.max(0, end - 4), end));
  if (!closed) return false;
  const stop = end - closed[0].length;
  if (/[.!?…]/.test(text[stop - 1] ?? "")) return false;

  const rest = text.slice(end, end + 40);
  // "10.30", "sig.ra", "file.txt", the first stop of "a.C."; and a comma never starts a sentence.
  if (!closed[1] && /^(?:[\p{Ll}\p{N}]|\p{Lu}\.)/u.test(rest)) return true;
  if (/^\s*[,;:]/.test(rest)) return true;

  const next = /^[\s*_]*([\p{L}\p{N}])/u.exec(rest)?.[1];
  const before = /(?:^|[^\p{L}\p{N}.])((?:\p{L}+\.)*\p{L}+)$/u.exec(text.slice(Math.max(0, stop - 30), stop));
  if (!next || !before) return false;
  const word = before[1];
  const key = word.toLowerCase();
  const small = /\p{Ll}/u.test(next);
  const number = /\p{N}/u.test(next);
  const lead = text.slice(Math.max(0, stop - word.length - 12), stop - word.length);

  if (closed[1]) return small && (MAYBE_LAST.has(key) || word.includes("."));
  if (TITLES.has(key)) return true;
  if (TITLES_OR_WORDS.has(key) && (/^\p{Lu}/u.test(word) || ARTICLE.test(lead))) return true;
  if (AFTER_ARTICLE.has(key) && ARTICLE.test(lead)) return true;
  if (key === "es" && /(?:ad|per)\s+$/i.test(lead)) return true;
  if (number && NUMBERED.has(key)) return true;
  if (small && MAYBE_LAST.has(key)) return true;
  // "p.m.", "a.C.": they can close a sentence. "J.K.", "U.S.": a name usually follows.
  if (word.includes(".") && /^\p{L}(?:\.\p{L})+$/u.test(word)) return small || word === word.toUpperCase();
  if ([...word].length === 1) {
    // The end of "can’t", not a letter on its own.
    if (/['’]$/.test(lead)) return false;
    // "J. Austen", but not "It was I. He left."
    if (/\p{Lu}/u.test(word)) return word !== "I" || small;
    return small;
  }
  return false;
}

/** The sentences of a paragraph as written, spaces included, with where each starts. */
export function splitSentences(paragraph: string): { text: string; at: number }[] {
  const out: { text: string; at: number }[] = [];
  let open = -1;
  for (const m of paragraph.matchAll(/[^.!?…]+(?:[.!?…]+["'»”’)\]]*|$)/g)) {
    const at = open >= 0 ? open : m.index!;
    const end = m.index! + m[0].length;
    if (goesOn(paragraph, end)) {
      open = at;
      continue;
    }
    open = -1;
    out.push({ text: paragraph.slice(at, end), at });
  }
  return out;
}
