// The moments a story is often built on: a few well known outlines, each a list of moments
// with where in the novel they usually fall. A scene says which it holds in a list property
// of its own, so nothing of this is needed to read the files.

import type { Properties } from "./frontmatter";
import type { NoteIndex } from "./notes";
import { propertyDef, type PropertyDef } from "./properties";
import type { NovelSettings } from "./settings";
import type { ManuscriptStats } from "./statistics";

export const OUTLINES = ["acts", "hero", "seven", "cat"] as const;
export type OutlineId = (typeof OUTLINES)[number];

export interface MomentDef {
  name: string;
  /** What happens in it, in a line. */
  about: string;
  /** Where it usually falls, in percent of the novel: a point, or a stretch. */
  from: number;
  to: number;
}

type Row = [from: number, to: number, it: string, itAbout: string, en: string, enAbout: string];

const ROWS: Record<OutlineId, Row[]> = {
  acts: [
    [0, 10, "Situazione iniziale", "Il protagonista e il suo mondo, prima che tutto cambi", "Setup", "The protagonist and their world, before everything changes"],
    [10, 15, "Incidente scatenante", "Un fatto rompe l'equilibrio", "Inciting incident", "Something breaks the balance"],
    [25, 25, "Prima svolta", "Il protagonista si impegna: indietro non si torna", "First plot point", "The protagonist commits: there is no going back"],
    [50, 50, "Punto medio", "Una scoperta o un rovesciamento cambia il senso della ricerca", "Midpoint", "A discovery or a reversal changes what the quest means"],
    [75, 75, "Seconda svolta", "Il momento peggiore, da cui viene l'ultima spinta", "Second plot point", "The lowest point, from which the last push comes"],
    [85, 95, "Climax", "Lo scontro decisivo", "Climax", "The decisive clash"],
    [95, 100, "Scioglimento", "Il nuovo equilibrio", "Resolution", "The new balance"],
  ],
  hero: [
    [0, 8, "Mondo ordinario", "La vita dell'eroe prima dell'avventura", "Ordinary world", "The hero's life before the adventure"],
    [8, 12, "Chiamata all'avventura", "Qualcosa gli chiede di partire", "Call to adventure", "Something asks them to leave"],
    [12, 17, "Rifiuto della chiamata", "La paura, il dovere o il dubbio lo trattengono", "Refusal of the call", "Fear, duty or doubt holds them back"],
    [15, 22, "Incontro con il mentore", "Qualcuno gli dà fiducia, un consiglio o uno strumento", "Meeting the mentor", "Someone gives them trust, advice or a tool"],
    [25, 25, "Varco della soglia", "Entra nel mondo straordinario", "Crossing the threshold", "They enter the extraordinary world"],
    [25, 45, "Prove, alleati, nemici", "Impara le regole e capisce di chi fidarsi", "Tests, allies, enemies", "They learn the rules and whom to trust"],
    [42, 50, "Avvicinamento", "Si prepara alla prova più grande", "Approach", "They prepare for the greatest trial"],
    [50, 55, "Prova centrale", "Affronta la morte, vera o simbolica", "Ordeal", "They face death, real or symbolic"],
    [55, 65, "Ricompensa", "Ottiene ciò che cercava", "Reward", "They gain what they were looking for"],
    [70, 80, "Via del ritorno", "Le conseguenze lo inseguono", "The road back", "The consequences come after them"],
    [85, 95, "Resurrezione", "L'ultima prova lo trasforma", "Resurrection", "The last trial transforms them"],
    [95, 100, "Ritorno con l'elisir", "Torna, e porta qualcosa agli altri", "Return with the elixir", "They return, with something for the others"],
  ],
  seven: [
    [0, 5, "Gancio", "Il protagonista nella condizione opposta a quella finale", "Hook", "The protagonist in the opposite state from the end"],
    [20, 25, "Prima svolta", "Il conflitto entra nella sua vita", "Plot turn 1", "The conflict enters their life"],
    [35, 40, "Prima stretta", "L'avversario mostra la sua forza", "Pinch 1", "The adversary shows their strength"],
    [50, 50, "Punto medio", "Da chi subisce a chi agisce", "Midpoint", "From reacting to acting"],
    [60, 67, "Seconda stretta", "Tutto sembra perduto", "Pinch 2", "All seems lost"],
    [75, 85, "Seconda svolta", "Ottiene l'ultima cosa che gli serve per vincere", "Plot turn 2", "They get the last thing they need to win"],
    [90, 100, "Risoluzione", "Il conflitto si chiude", "Resolution", "The conflict closes"],
  ],
  cat: [
    [0, 1, "Immagine di apertura", "Un'istantanea di com'è la vita prima", "Opening image", "A snapshot of life before"],
    [3, 7, "Tema enunciato", "Qualcuno accenna a ciò che il protagonista dovrà imparare", "Theme stated", "Someone hints at what the protagonist has to learn"],
    [1, 10, "Preparazione", "Il suo mondo, e ciò che non funziona", "Set-up", "Their world, and what does not work in it"],
    [10, 10, "Catalizzatore", "Il fatto che cambia tutto", "Catalyst", "The event that changes everything"],
    [10, 20, "Dibattito", "Che fare? Il protagonista esita", "Debate", "What to do? The protagonist hesitates"],
    [20, 20, "Ingresso nel secondo atto", "Sceglie, ed entra in un mondo nuovo", "Break into two", "They choose, and enter a new world"],
    [22, 25, "Storia B", "Chi lo aiuterà a capire il tema", "B story", "Whoever will help them grasp the theme"],
    [20, 50, "Promessa della premessa", "Ciò per cui il lettore ha scelto il libro", "Fun and games", "What the reader picked up the book for"],
    [50, 50, "Punto medio", "Falsa vittoria o falsa sconfitta: la posta sale", "Midpoint", "False victory or false defeat: the stakes rise"],
    [50, 75, "I cattivi si avvicinano", "Dentro e fuori, tutto si stringe", "Bad guys close in", "Inside and out, everything tightens"],
    [75, 75, "Tutto è perduto", "Il punto più basso", "All is lost", "The lowest point"],
    [75, 80, "Notte buia dell'anima", "Il protagonista fa i conti con se stesso", "Dark night of the soul", "The protagonist faces themselves"],
    [80, 80, "Ingresso nel terzo atto", "Capisce che cosa deve fare davvero", "Break into three", "They see what they really have to do"],
    [80, 99, "Finale", "Mette in pratica ciò che ha imparato", "Finale", "They put into practice what they learned"],
    [99, 100, "Immagine finale", "La stessa vita, cambiata", "Final image", "The same life, changed"],
  ],
};

/** The moments of an outline, in Italian for an Italian novel and in English for the others. */
export function outlineMoments(id: OutlineId, language: string): MomentDef[] {
  const it = language.toLowerCase().startsWith("it");
  return ROWS[id].map(([from, to, itName, itAbout, enName, enAbout]) => ({ from, to, name: it ? itName : enName, about: it ? itAbout : enAbout }));
}

/** The name the property starts with, in the novel's language. */
export function momentProperty(language: string): string {
  return { it: "momento", es: "momento", fr: "moment" }[language.slice(0, 2).toLowerCase()] ?? "beat";
}

/** The outline a property's values come from: the one with most of them; null when none has any. */
export function outlineOf(values: string[], language: string): OutlineId | null {
  const have = new Set(values.map((v) => v.toLowerCase()));
  let best: OutlineId | null = null;
  let most = 0;
  for (const id of OUTLINES) {
    const names = outlineMoments(id, language);
    const n = names.filter((m) => have.has(m.name.toLowerCase())).length / names.length;
    if (n > most) [best, most] = [id, n];
  }
  return best;
}

/** The property's definition for an outline. */
export function outlineDef(id: OutlineId, language: string): PropertyDef {
  return { kind: "list", values: outlineMoments(id, language).map((m) => m.name), note_type: "" };
}

/**
 * The property an outline goes in: the one that holds an outline already, or the usual
 * name; another name when the writer uses that one for something else.
 */
export function outlineProperty(settings: Pick<NovelSettings, "properties" | "language">): string {
  const used = Object.entries(settings.properties).find(([, def]) => def.kind === "list" && outlineOf(def.values, settings.language));
  if (used) return used[0];
  const name = momentProperty(settings.language);
  const taken = propertyDef(settings.properties, name);
  if (!taken || (taken.kind === "list" && !taken.values.length)) return name;
  return settings.language.startsWith("it") ? `${name} della storia` : `story ${name}`;
}

export interface MomentScene {
  path: string;
  title: string;
  /** Where the middle of the scene falls, in percent of the novel. */
  at: number;
}

export interface MomentRow {
  name: string;
  about: string;
  /** Null for a moment the writer added, with no usual place. */
  from: number | null;
  to: number | null;
  scenes: MomentScene[];
  /** The first scene falls well before the usual place, or well after. */
  off: "early" | "late" | null;
}

/** How far from its usual place a moment can fall before it is pointed out, in percent of the novel. */
export const SLACK = 8;

export const momentsOf = (properties: Properties, property: string): string[] => {
  const value = Object.entries(properties).find(([key]) => key.toLowerCase() === property.toLowerCase())?.[1];
  return (Array.isArray(value) ? value : value ? [value] : []).map((v) => String(v).trim()).filter(Boolean);
};

/** Each moment of the property with the scenes that hold it and where they fall. */
export function momentRows(stats: ManuscriptStats, index: NoteIndex, settings: NovelSettings, property: string): MomentRow[] {
  const values = propertyDef(settings.properties, property)?.values ?? [];
  const outline = outlineOf(values, settings.language);
  const known = new Map((outline ? outlineMoments(outline, settings.language) : []).map((m) => [m.name.toLowerCase(), m]));
  const unit = settings.goals.unit;
  const total = Math.max(1, stats[unit]);
  const scenes = new Map<string, MomentScene[]>();
  const names = [...values];
  let before = 0;
  for (const scene of stats.scenes) {
    const at = Math.round(((before + scene[unit] / 2) / total) * 1000) / 10;
    before += scene[unit];
    for (const moment of momentsOf(index.notes.get(scene.path)?.properties ?? {}, property)) {
      const key = moment.toLowerCase();
      // A value the property no longer has, from an outline used before, is still shown.
      if (!names.some((n) => n.toLowerCase() === key)) names.push(moment);
      if (!scenes.has(key)) scenes.set(key, []);
      scenes.get(key)!.push({ path: scene.path, title: scene.title, at });
    }
  }
  return names.map((name) => {
    const def = known.get(name.toLowerCase());
    const found = scenes.get(name.toLowerCase()) ?? [];
    const first = found[0]?.at;
    const off = !def || first === undefined ? null : first < def.from - SLACK ? "early" : first > def.to + SLACK ? "late" : null;
    return { name, about: def?.about ?? "", from: def?.from ?? null, to: def?.to ?? null, scenes: found, off };
  });
}
