// Names of people and places in the text that have no card yet. A name is a capitalised
// word, or a few, met more than once where a capital is not due to the start of a sentence.
// Nothing is guessed about what it is beyond a first proposal: the writer decides.

import type { NoteIndex } from "./notes";
import { bibleNames } from "./mentions";
import type { NovelSettings } from "./settings";
import { STOPWORDS } from "./statistics";

export interface FoundName {
  /** The name as it is proposed for the card. */
  name: string;
  /** Shorter forms that belong to it: "Lucia" for "Lucia Mondella". */
  aliases: string[];
  /** Times it is in the text, shorter forms included. */
  count: number;
  /** A passage with the name, and where the name is in it. */
  example: { before: string; name: string; after: string };
  /** The first scene that has it. */
  scene: string;
  /** A card that shares a word with it, which it may be another name of. */
  near: string | null;
  /** More often than not something happens "in" it. */
  place: boolean;
}

/** Capitalised words that name nobody, whatever the language. */
const NOT_NAMES: Record<string, string> = {
  it: "Io Tu Lui Lei Egli Ella Noi Voi Loro Dio Signore Signora Signor Signorina Signori Dottore Dottor Dottoressa Professore Professoressa Maestro Maestà Eccellenza Altezza Santità Vostra Vostro Sua Suo Don Donna Fra Padre Madre Suor Monsignore Monsignor Illustrissimo Illustrissima Eccellentissimo Reverendo Reverendissimo Conte Contessa Duca Duchessa Principe Principessa Barone Baronessa Marchese Marchesa Re Regina San Santa Santo Santi Gennaio Febbraio Marzo Aprile Maggio Giugno Luglio Agosto Settembre Ottobre Novembre Dicembre Lunedì Martedì Mercoledì Giovedì Venerdì Sabato Domenica Natale Pasqua Capodanno Epifania Ferragosto Nord Sud Est Ovest Stato Chiesa Bibbia Vangelo Capitolo Parte Prologo Epilogo Sì No Ah Oh Eh Ehi Mah Beh Ok OK TV Medioevo Rinascimento",
  en: "I I'm I'll I've I'd He She They We You It God Lord Lady Sir Madam Miss Mister Missus Mr Mrs Ms Dr Doctor Professor Captain Colonel Duke Duchess Count Countess Earl Baron Baroness Prince Princess King Queen Majesty Highness Excellency Father Mother Sister Brother Dad Mum Mom Mama Papa Saint St January February March April May June July August September October November December Monday Tuesday Wednesday Thursday Friday Saturday Sunday Christmas Easter Halloween Thanksgiving North South East West State Church Bible Gospel Chapter Part Prologue Epilogue Yes No Oh Ah Eh Hey Well OK Okay TV English French Italian German Spanish American British",
};
/** Words that join the parts of a name: "Leonardo da Vinci", "Catherine de Bourgh". */
const JOINING = /^(?:d[aei]|del|della|dello|dei|degli|delle|dal|dalla|dall['’]|dell['’]|d['’]|de|du|des|la|le|van|von|der|den|of|the|y)$/iu;
/** Titles in small letters that belong with the name: "don Abbondio". */
const TITLES = new Set("don donna fra frà fra' padre suor monna ser".split(" "));
const PLACE_BEFORE = new Set("in nel nella nell near at inside through verso presso".split(" "));

const WORD = /\p{L}[\p{L}\p{M}]*(?:['’\-]\p{L}[\p{L}\p{M}]*)*['’]?/gu;
const capital = (w: string) => /^\p{Lu}/u.test(w) && /\p{Ll}/u.test(w);

interface Seen {
  middle: number;
  start: number;
  places: number;
  titles: Map<string, number>;
  scene: string;
  example: FoundName["example"];
  exampleAtStart: boolean;
}

/** The names without a card, the most frequent first. `least` is how many times one has to be there. */
export function findNames(scenes: { path: string; text: string }[], index: NoteIndex, settings: NovelSettings, least = 3): FoundName[] {
  const lang = settings.language.slice(0, 2).toLowerCase();
  const lower = (s: string) => s.toLocaleLowerCase(settings.language);
  const never = new Set([NOT_NAMES.it, NOT_NAMES.en].flatMap((l, i) => (["it", "en"][i] === lang || !(lang in NOT_NAMES) ? l.split(" ").map(lower) : [])));
  for (const w of (STOPWORDS[lang] ?? STOPWORDS.en).split(" ")) never.add(w);
  for (const w of settings.ignored_names) never.add(lower(w));

  const known = new Set<string>();
  const owners = new Map<string, { path: string; length: number }>();
  for (const n of bibleNames(index, settings)) {
    known.add(lower(n.name));
    // The word belongs to the card with the shortest name that has it: "Abbondio" is of
    // "Don Abbondio" before it is of "La casa di don Abbondio".
    for (const w of n.name.match(WORD) ?? []) {
      const owner = owners.get(lower(w));
      if (capital(w) && (!owner || n.name.length < owner.length)) owners.set(lower(w), { path: n.path, length: n.name.length });
    }
  }

  const seen = new Map<string, Seen>();
  const small = new Map<string, number>();
  for (const scene of scenes) {
    for (const line of scene.text.split("\n")) {
      const words = [...line.matchAll(WORD)].flatMap((m) => {
        // "l’Innominato", "dell'Adda": the article is a word of its own.
        const elided = /^(\p{Ll}{1,5}['’])(\p{Lu}.*)$/u.exec(m[0]);
        const text = (elided ? elided[2] : m[0]).replace(/['’]$/u, "").replace(/['’]s$/u, "");
        const at = m.index! + (elided ? elided[1].length : 0);
        return [{ text, at, end: at + text.length, before: elided ? lower(elided[1].slice(0, -1)) : "" }];
      });
      for (let i = 0; i < words.length; i++) {
        const w = words[i];
        if (!capital(w.text)) {
          small.set(lower(w.text), (small.get(lower(w.text)) ?? 0) + 1);
          continue;
        }
        // The words that follow with a capital, near enough to be the same name.
        let j = i;
        for (;;) {
          const gap = (a: number, b: number) => line.slice(words[a].end, words[b].at);
          const close = (g: string) => /^\s$/u.test(g) || g === " " || /^\p{Ll}{1,5}['’]$/u.test(g.trim());
          if (j + 1 < words.length && capital(words[j + 1].text) && (close(gap(j, j + 1)) || (/^\p{Lu}\p{Ll}{0,3}$/u.test(words[j].text) && gap(j, j + 1) === ". "))) j++;
          else if (j + 2 < words.length && JOINING.test(words[j + 1].text) && capital(words[j + 2].text) && close(gap(j, j + 1)) && close(gap(j + 1, j + 2))) j += 2;
          else break;
        }
        let first = i;
        const preceding = line.slice(0, w.at);
        const start = !preceding.trim() || /[.!?…:;"“”«»‹›—–\-(\[]\s*$/u.test(preceding.replace(/(?:^|\s)\p{Lu}\p{Ll}{0,2}\.\s$/u, "x "));
        // "Quando Renzo", "Il Griso": what opens the sentence is not part of the name.
        while (first < j && never.has(lower(words[first].text))) first++;
        const end = j;
        i = j;
        if (words.slice(first, end + 1).every((x) => never.has(lower(x.text)) || JOINING.test(x.text))) continue;
        const atStart = start && first === words.indexOf(w);
        const name = line.slice(words[first].at, words[end].end);
        if ([...name].length < 3) continue;
        const before = first > 0 && /^\s$/u.test(line.slice(words[first - 1].end, words[first].at)) ? lower(words[first - 1].text) : words[first].before;
        const entry: Seen = seen.get(name) ?? { middle: 0, start: 0, places: 0, titles: new Map(), scene: scene.path, example: { before: "", name, after: "" }, exampleAtStart: true };
        if (!seen.has(name) || (entry.exampleAtStart && !atStart)) {
          const [from, to] = [words[first].at, words[end].end];
          const head = line.slice(Math.max(0, from - 60), from);
          const tail = line.slice(to, to + 60);
          entry.example = { before: (from > 60 ? "…" : "") + (from > 60 ? head.replace(/^\S*\s/u, "") : head), name, after: (tail.length === 60 ? tail.replace(/\s\S*$/u, "") : tail) + (to + 60 < line.length ? "…" : "") };
          entry.exampleAtStart = atStart;
          entry.scene = scene.path;
        }
        if (atStart) entry.start++;
        else entry.middle++;
        if (PLACE_BEFORE.has(before)) entry.places++;
        if (TITLES.has(before)) entry.titles.set(before, (entry.titles.get(before) ?? 0) + 1);
        seen.set(name, entry);
      }
    }
  }

  const total = (s: Seen) => s.middle + s.start;
  // "Allora Renzo", met only where a sentence starts, is Renzo when Renzo is met by himself.
  for (const [name, s] of seen) {
    if (s.middle || !name.includes(" ")) continue;
    const rest = seen.get(name.slice(name.indexOf(" ") + 1));
    if (!rest?.middle) continue;
    rest.start += s.start;
    seen.delete(name);
  }
  const names = [...seen].filter(([name, s]) => {
    if (known.has(lower(name))) return false;
    if (s.middle < 1) return false;
    // A word met more often in small letters is a common one.
    return name.includes(" ") || (small.get(lower(name)) ?? 0) < total(s) / 2;
  });

  // "Lucia" goes with "Lucia Mondella", unless two longer names could claim it.
  const full = names.filter(([name]) => name.includes(" "));
  const mine = new Map<string, string[]>();
  const claimed = new Set<string>();
  for (const [name] of names) {
    if (name.includes(" ")) continue;
    const holders = full.filter(([long]) => long.split(/\s/u).includes(name));
    if (holders.length !== 1) continue;
    claimed.add(name);
    mine.set(holders[0][0], [...(mine.get(holders[0][0]) ?? []), name]);
  }
  const out: FoundName[] = [];
  for (const [name, s] of names) {
    if (claimed.has(name)) continue;
    const aliases = mine.get(name) ?? [];
    const count = total(s) + aliases.reduce((n, a) => n + total(seen.get(a)!), 0);
    const middle = s.middle + aliases.reduce((n, a) => n + seen.get(a)!.middle, 0);
    if (count < least || middle < 2) continue;
    const title = [...s.titles].sort((a, b) => b[1] - a[1])[0];
    const titled = title && title[1] >= total(s) * 0.6 && !name.includes(" ");
    if (titled && known.has(`${title[0]} ${lower(name)}`)) continue;
    const near = (name.match(WORD) ?? []).map((w) => owners.get(lower(w))).find(Boolean)?.path ?? null;
    out.push({
      name: titled ? title[0].charAt(0).toUpperCase() + title[0].slice(1) + " " + name : name,
      aliases: titled ? [name, ...aliases] : aliases,
      count,
      example: s.example,
      scene: s.scene,
      near,
      place: s.places >= Math.max(2, s.middle * 0.35),
    });
  }
  return out.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}
