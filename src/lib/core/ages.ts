// How old the characters are in each scene, from the date of the scene and the dates of
// birth and death on their cards. A date that gives only the year leaves a year of doubt,
// which is said rather than hidden.

import { calendarOf, monthsAndDays, readDate, wholeYears, yearsBetween, type CalendarDate, type CalendarSettings } from "./calendar";
import type { NoteIndex } from "./notes";
import { presences } from "./presences";
import type { ManuscriptNode } from "./manuscript";
import { propertyDef, type PropertyDef } from "./properties";
import type { NovelSettings } from "./settings";
import type { ManuscriptStats } from "./statistics";
import { dateKey } from "./views";

export interface Age {
  /** Alive, not yet born, or dead: then the years are those since the death. */
  state: "alive" | "unborn" | "dead";
  least: number;
  most: number;
  /** Months and days since the last birthday, or since the death's; null when they cannot be told. */
  rest: { months: number; days: number | null; about: boolean } | null;
  /** The card is in the scene: named, or linked from a property. */
  present: boolean;
}

export interface AgeScene {
  path: string;
  title: string;
  chapter: string;
  date: string;
}

export interface Ages {
  scenes: AgeScene[];
  /** Cards with a date of birth that can be read, in the order given. */
  cards: string[];
  /** For each card the age in each scene; null when it cannot be counted. */
  cells: Map<string, (Age | null)[]>;
  /** How many scenes have no date that can be read. */
  undated: number;
}

interface When {
  year: number;
  month: number;
  day: number;
}

function ours(value: string): When | null {
  const m = /^(-?\d{1,6})(?:-(\d{1,2})(?:-(\d{1,2}))?)?(?:[T ].*)?$/.exec(value.trim());
  return m ? { year: Number(m[1]), month: Number(m[2] ?? 0), day: Number(m[3] ?? 0) } : null;
}

/** Whole years between two dates as written, the least and the most; null when they cannot be counted. */
export function yearsFrom(from: string, to: string, calendar: CalendarSettings | null): { least: number; most: number } | null {
  if (calendar) {
    const [a, b] = [readDate(from, calendar), readDate(to, calendar)];
    return a && b ? yearsBetween(a, b, calendar) : null;
  }
  const [a, b] = [ours(from), ours(to)];
  return a && b ? wholeYears(a, b) : null;
}

/** The months and days that go with the years between two dates. */
function restOf(from: string, to: string, calendar: CalendarSettings | null): Age["rest"] {
  const read = (text: string): CalendarDate | null => {
    if (calendar) return readDate(text, calendar);
    const date = ours(text);
    return date && { era: 0, ...date };
  };
  const [a, b] = [read(from), read(to)];
  return a && b ? monthsAndDays(a, b, calendar) : null;
}

const valueOf = (index: NoteIndex, path: string, name: string): string => {
  if (!name) return "";
  const found = Object.entries(index.notes.get(path)?.properties ?? {}).find(([key]) => key.toLowerCase() === name.toLowerCase())?.[1];
  return typeof found === "string" || typeof found === "number" ? String(found).trim() : "";
};

export function ages(
  cards: string[],
  stats: ManuscriptStats,
  manuscript: ManuscriptNode,
  index: NoteIndex,
  settings: NovelSettings,
  names: { date: string; birth: string; death: string },
): Ages {
  const calendar = calendarOf(settings);
  const chapters = new Map(stats.chapters.map((c) => [c.path, c.title]));
  const present = presences(stats, manuscript, index, settings, "scene");
  const column = new Map(present.columns.map((c, i) => [c.path, i]));
  const scenes: AgeScene[] = [];
  for (const s of stats.scenes) {
    const date = valueOf(index, s.path, names.date);
    if (date && dateKey(date, calendar)) scenes.push({ path: s.path, title: s.title, chapter: chapters.get(s.chapter) ?? "", date });
  }
  const born = cards.filter((path) => dateKey(valueOf(index, path, names.birth), calendar));
  const cells = new Map<string, (Age | null)[]>();
  for (const path of born) {
    const [birth, death] = [valueOf(index, path, names.birth), valueOf(index, path, names.death)];
    cells.set(
      path,
      scenes.map((scene) => {
        const here = !!present.cells.get(path)?.[column.get(scene.path) ?? -1];
        const since = death ? yearsFrom(death, scene.date, calendar) : null;
        // On the day of the death, or when the dates leave it open, the character still lives.
        if (since && since.least >= 0 && dateKey(death, calendar)! < dateKey(scene.date, calendar)!) return { state: "dead", ...since, rest: restOf(death, scene.date, calendar), present: here };
        const age = yearsFrom(birth, scene.date, calendar);
        if (!age) return null;
        if (age.most < 0) return { state: "unborn", ...age, rest: null, present: here };
        return { state: "alive", least: Math.max(0, age.least), most: age.most, rest: restOf(birth, scene.date, calendar), present: here };
      }),
    );
  }
  return { scenes, cards: born, cells, undated: stats.scenes.length - scenes.length };
}

const BIRTH = /nascit|^nat[oa]\b|birth|^born|nacimient|naissance|geburt/i;
const DEATH = /\bmort|^mort|death|^died|muerte|^tod\b/i;
const DATE: PropertyDef = { kind: "date", values: [], note_type: "" };

/** The properties an age is counted from: those the novel has, or the names to give them. */
export function ageProperties(settings: Pick<NovelSettings, "properties" | "types" | "language">): { date: string; birth: string; death: string } {
  const it = settings.language.toLowerCase().startsWith("it");
  const dates = Object.entries(settings.properties).filter(([, def]) => def.kind === "date").map(([name]) => name);
  const suggested = Object.values(settings.types).flatMap((t) => t.properties);
  const pick = (test: RegExp) => dates.find((n) => test.test(n)) ?? suggested.find((n) => test.test(n));
  return {
    date: dates.find((n) => !BIRTH.test(n) && !DEATH.test(n)) ?? (it ? "data" : "date"),
    birth: pick(BIRTH) ?? (it ? "nascita" : "birth"),
    death: pick(DEATH) ?? (it ? "morte" : "death"),
  };
}

/** The properties still to be defined as dates before ages can be counted. */
export function missingDates(settings: Pick<NovelSettings, "properties">, names: string[]): string[] {
  return names.filter((n) => n && propertyDef(settings.properties, n)?.kind !== "date");
}
export const dateDef = (): PropertyDef => ({ ...DATE, values: [] });
