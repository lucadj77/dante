// A calendar of the novel's own: months with their names and lengths, days of the week,
// eras. Dates are written in the notes as they read, "3 Brumaio 412 TE", so a file makes
// sense without Dante; the calendar in dante.yaml says how to order and count them.

export interface CalendarMonth {
  name: string;
  days: number;
}

export interface CalendarEra {
  /** Written after the year, such as "TE"; may be empty for the only era. */
  name: string;
  /** Years count down to the next era, as before Christ. */
  backwards: boolean;
  /** How many years the era lasts, needed only to count days across eras; 0 when unknown. */
  years: number;
}

export interface CalendarSettings {
  enabled: boolean;
  months: CalendarMonth[];
  /** The first is the day of the week of day 1, month 1, year 1. */
  weekdays: string[];
  /** From the oldest to the latest; a date that names none belongs to the last. */
  eras: CalendarEra[];
}

export interface CalendarDate {
  era: number;
  year: number;
  /** 1 onwards; 0 when the date gives only the year. */
  month: number;
  /** 1 onwards; 0 when the date gives no day. */
  day: number;
}

export function emptyCalendar(): CalendarSettings {
  return { enabled: false, months: [], weekdays: [], eras: [] };
}

/** Our own months and days of the week in a language, to start from and rename. */
export function startingCalendar(language: string): CalendarSettings {
  const name = (options: Intl.DateTimeFormatOptions, date: Date) => {
    const text = new Intl.DateTimeFormat(language, { ...options, timeZone: "UTC" }).format(date);
    return text.charAt(0).toUpperCase() + text.slice(1);
  };
  const lengths = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return {
    enabled: true,
    months: lengths.map((days, i) => ({ name: name({ month: "long" }, new Date(Date.UTC(2023, i, 1))), days })),
    // 1 January 2024 was a Monday.
    weekdays: [1, 2, 3, 4, 5, 6, 7].map((d) => name({ weekday: "long" }, new Date(Date.UTC(2024, 0, d)))),
    eras: [],
  };
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const whole = (v: unknown, min: number, max: number, usual: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= min ? Math.min(n, max) : usual;
};
const named = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v).trim() : "");

/** The calendar as written in dante.yaml, leaving out what makes no sense. */
export function parseCalendar(value: unknown): CalendarSettings {
  if (!isObject(value)) return emptyCalendar();
  const months: CalendarMonth[] = [];
  for (const m of Array.isArray(value.months) ? value.months : []) {
    if (isObject(m) && named(m.name)) months.push({ name: named(m.name), days: whole(m.days, 1, 999, 30) });
  }
  const eras: CalendarEra[] = [];
  for (const e of Array.isArray(value.eras) ? value.eras : []) {
    if (isObject(e) && named(e.name)) eras.push({ name: named(e.name), backwards: e.backwards === true, years: whole(e.years, 0, 9999999, 0) });
  }
  const weekdays = (Array.isArray(value.weekdays) ? value.weekdays : []).map(named).filter(Boolean);
  return { enabled: value.enabled !== false, months, weekdays, eras };
}

/** The calendar in use: null when the novel has none, or none that can be used yet. */
export function calendarOf(settings: { calendar: CalendarSettings }): CalendarSettings | null {
  return settings.calendar.enabled && settings.calendar.months.length ? settings.calendar : null;
}

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Whether `text` holds `word` standing alone at the given end; the rest of the text, or null. */
function strip(text: string, word: string, end: "start" | "end"): string | null {
  if (!word) return null;
  if (text === word) return "";
  if (end === "end") return text.endsWith(" " + word) ? text.slice(0, -word.length - 1).trim() : null;
  return text.startsWith(word + " ") ? text.slice(word.length + 1).trim() : null;
}

/**
 * Reads a date of the calendar: "3 Brumaio 412 TE", "Brumaio 412", "412 TE", with the day
 * after the month ("Brumaio 3, 412") or a day of the week before it all, and in numbers
 * "412-2-3" (year, month, day). Null when it is not one, or names a day the month lacks.
 */
export function readDate(value: string, calendar: CalendarSettings): CalendarDate | null {
  let text = fold(value.replace(/,/g, " "));
  if (!text) return null;
  let era = Math.max(0, calendar.eras.length - 1);
  // Longer names first, so "Third Age of Men" is not taken for "Men".
  const byLength = <T>(list: T[], name: (x: T) => string) => list.map((x, i) => ({ i, name: fold(name(x)) })).sort((a, b) => b.name.length - a.name.length);
  for (const e of byLength(calendar.eras, (x) => x.name)) {
    const rest = strip(text, e.name, "end");
    if (rest) {
      era = e.i;
      text = rest;
      break;
    }
  }
  const numbers = /^(-?\d{1,7})(?:-(\d{1,3})(?:-(\d{1,3}))?)?$/.exec(text);
  let year: number;
  let month = 0;
  let day = 0;
  if (numbers) {
    year = Number(numbers[1]);
    month = Number(numbers[2] ?? 0);
    day = Number(numbers[3] ?? 0);
  } else {
    for (const d of byLength(calendar.weekdays, (x) => x)) {
      const rest = strip(text, d.name, "start");
      if (rest) {
        text = rest;
        break;
      }
    }
    const last = / (-?\d{1,7})$/.exec(text);
    if (!last) return null;
    year = Number(last[1]);
    text = text.slice(0, last.index).trim();
    const first = /^(\d{1,3})[.°ºª]? /.exec(text);
    if (first) {
      day = Number(first[1]);
      text = text.slice(first[0].length).trim();
    } else {
      const after = / (\d{1,3})[.°ºª]?$/.exec(text);
      if (after) {
        day = Number(after[1]);
        text = text.slice(0, after.index).trim();
      }
    }
    month = calendar.months.findIndex((m) => fold(m.name) === text) + 1;
    if (!month) return null;
    if (!day && (first || / \d/.test(text))) return null;
  }
  if (month > calendar.months.length || (numbers?.[2] !== undefined && month < 1)) return null;
  if (month && day > calendar.months[month - 1].days) return null;
  if (numbers?.[3] !== undefined && day < 1) return null;
  return { era, year, month, day };
}

/** The date as it is written in the notes: "3 Brumaio 412 TE". */
export function writeDate(date: CalendarDate, calendar: CalendarSettings): string {
  const month = date.month ? calendar.months[date.month - 1]?.name : "";
  return [month && date.day ? date.day : "", month, date.year, calendar.eras[date.era]?.name ?? ""].filter((x) => x !== "" && x !== undefined).join(" ");
}

/** A text that sorts as the dates do. */
export function calendarKey(value: string, calendar: CalendarSettings): string | null {
  const d = readDate(value, calendar);
  if (!d) return null;
  const year = 5000000 + (calendar.eras[d.era]?.backwards ? -d.year : d.year);
  const pad = (n: number, width: number) => String(n).padStart(width, "0");
  return `${pad(d.era, 3)}${pad(year, 8)}-${pad(d.month, 3)}-${pad(d.day, 3)}`;
}

const yearDays = (calendar: CalendarSettings) => calendar.months.reduce((n, m) => n + m.days, 0);

/** Years from the start of the era to the start of the given one; null for a year the era has not. */
function yearInEra(date: CalendarDate, calendar: CalendarSettings): number {
  // The last year before the next era is 1: -1 counted from there, as year 1 is 0 after it.
  return calendar.eras[date.era]?.backwards ? -date.year : date.year - 1;
}

/** The day's number counted within its era; null for a date without a day. */
function dayNumber(date: CalendarDate, calendar: CalendarSettings): number | null {
  if (!date.month || !date.day) return null;
  const before = calendar.months.slice(0, date.month - 1).reduce((n, m) => n + m.days, 0);
  return yearInEra(date, calendar) * yearDays(calendar) + before + date.day - 1;
}

/** Where day 0 of an era falls, counted from day 0 of the first era; null when a length is missing. */
function eraStart(era: number, calendar: CalendarSettings): number | null {
  // Counting down ends where the next era starts, so only eras counted upwards need a length.
  let years = 0;
  for (let i = 0; i < era; i++) {
    const e = calendar.eras[i];
    if (e.backwards) {
      if (i > 0 && !e.years) return null;
      if (i > 0) years += e.years;
      continue;
    }
    if (!e.years) return null;
    years += e.years;
  }
  if (calendar.eras[era]?.backwards && era > 0) {
    if (!calendar.eras[era].years) return null;
    years += calendar.eras[era].years;
  }
  return years * yearDays(calendar);
}

/** Days from one date to another, negative when the second comes first; null when they cannot be counted. */
export function daysBetween(a: CalendarDate, b: CalendarDate, calendar: CalendarSettings): number | null {
  const [x, y] = [dayNumber(a, calendar), dayNumber(b, calendar)];
  if (x === null || y === null) return null;
  if (a.era === b.era) return y - x;
  const [from, to] = [eraStart(a.era, calendar), eraStart(b.era, calendar)];
  return from === null || to === null ? null : to + y - (from + x);
}

/** The date `days` later in the same era; null when that leaves the era. */
export function addDays(date: CalendarDate, days: number, calendar: CalendarSettings): CalendarDate | null {
  const start = dayNumber(date, calendar);
  if (start === null) return null;
  const at = start + days;
  const length = yearDays(calendar);
  const n = Math.floor(at / length);
  let rest = at - n * length;
  const backwards = calendar.eras[date.era]?.backwards;
  const year = backwards ? -n : n + 1;
  if (year < 1 && calendar.eras.length > 1) return null;
  let month = 0;
  while (rest >= calendar.months[month].days) rest -= calendar.months[month++].days;
  return { era: date.era, year, month: month + 1, day: rest + 1 };
}

/** The day of the week, or "" when the calendar has none or the days cannot be counted. */
export function weekday(date: CalendarDate, calendar: CalendarSettings): string {
  const week = calendar.weekdays.length;
  const n = dayNumber(date, calendar);
  if (!week || n === null) return "";
  // The week starts with year 1 of the first era that counts upwards, or of the only one.
  const origin = Math.max(0, calendar.eras.findIndex((e) => !e.backwards));
  const [from, to] = [eraStart(origin, calendar), eraStart(date.era, calendar)];
  if (date.era !== origin && (from === null || to === null)) return "";
  const days = date.era === origin ? n : to! - from! + n;
  return calendar.weekdays[((days % week) + week) % week];
}

/**
 * What a date becomes when months or eras change name: the same date under the new names,
 * or null when nothing changes. Only names are followed: a month moved or removed leaves
 * the dates as they are written.
 */
export function renamer(from: CalendarSettings, to: CalendarSettings): ((value: string) => string | null) | null {
  const renamed = (a: string[], b: string[]) => {
    const out = new Map<number, string>();
    if (a.length === b.length) a.forEach((name, i) => name !== b[i] && !b.includes(name) && !a.includes(b[i]) && out.set(i, b[i]));
    return out;
  };
  const months = renamed(from.months.map((m) => m.name), to.months.map((m) => m.name));
  const eras = renamed(from.eras.map((e) => e.name), to.eras.map((e) => e.name));
  if (!months.size && !eras.size) return null;
  const names: CalendarSettings = {
    ...from,
    months: from.months.map((m, i) => ({ ...m, name: months.get(i) ?? m.name })),
    eras: from.eras.map((e, i) => ({ ...e, name: eras.get(i) ?? e.name })),
  };
  return (value) => {
    const date = readDate(value, from);
    if (!date || (!months.has(date.month - 1) && !eras.has(date.era))) return null;
    const written = writeDate(date, names);
    return written === value ? null : written;
  };
}
