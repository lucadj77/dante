// A calendar of the novel's own: months with their names and lengths, days of the week,
// eras, hours of the day. Dates are written in the notes as they read, "3 Brumaio 412 TE", so a file makes
// sense without Dante; the calendar in dante.yaml says how to order and count them.

/** A month that in some years has other days: every so many years, or in the years named. */
export interface MonthRule {
  /** 0 when the year does without the month. */
  days: number;
  /** Every how many years; 0 when `years` says which. */
  every: number;
  /** One of the years it falls in, from which the others are counted. */
  from: number;
  /** The years one by one, as they are written in a date: "412", "415 TE". */
  years: string[];
}

export interface CalendarMonth {
  name: string;
  days: number;
  /** Of several that fall in the same year the last counts; years named one by one win over them all. */
  rules?: MonthRule[];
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
  /** How long the day is. */
  hours: number;
  /** How long the hour is. */
  minutes: number;
}

export interface CalendarDate {
  era: number;
  year: number;
  /** 1 onwards; 0 when the date gives only the year. */
  month: number;
  /** 1 onwards; 0 when the date gives no day. */
  day: number;
  /** Minutes from the start of the day; missing when the date gives no time. */
  time?: number;
}

export function emptyCalendar(): CalendarSettings {
  return { enabled: false, months: [], weekdays: [], eras: [], hours: 24, minutes: 60 };
}

/** Our own months and days of the week in a language, to start from and rename. */
export function startingCalendar(language: string): CalendarSettings {
  const name = (options: Intl.DateTimeFormatOptions, date: Date) => {
    const text = new Intl.DateTimeFormat(language, { ...options, timeZone: "UTC" }).format(date);
    return text.charAt(0).toUpperCase() + text.slice(1);
  };
  const leap: MonthRule[] = [[29, 4], [28, 100], [29, 400]].map(([days, every]) => ({ days, every, from: every, years: [] }));
  const lengths = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return {
    enabled: true,
    // Leap years come with February, so the days of the week are the real ones too.
    months: lengths.map((days, i) => ({ name: name({ month: "long" }, new Date(Date.UTC(2023, i, 1))), days, ...(i === 1 ? { rules: leap } : {}) })),
    // 1 January 2024 was a Monday.
    weekdays: [1, 2, 3, 4, 5, 6, 7].map((d) => name({ weekday: "long" }, new Date(Date.UTC(2024, 0, d)))),
    eras: [],
    hours: 24,
    minutes: 60,
  };
}

const MAX_EVERY = 1000;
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
    if (!isObject(m) || !named(m.name)) continue;
    const rules: MonthRule[] = [];
    for (const r of Array.isArray(m.rules) ? m.rules : []) {
      if (!isObject(r)) continue;
      const years = (Array.isArray(r.years) ? r.years : []).map(named).filter(Boolean);
      const every = years.length ? 0 : whole(r.every, 1, MAX_EVERY, 0);
      if (!years.length && !every) continue;
      const from = Math.round(Number(r.from));
      rules.push({ days: whole(r.days, 0, 999, 30), every, from: Number.isFinite(from) ? from : every, years });
    }
    months.push({ name: named(m.name), days: whole(m.days, 1, 999, 30), ...(rules.length ? { rules } : {}) });
  }
  const eras: CalendarEra[] = [];
  for (const e of Array.isArray(value.eras) ? value.eras : []) {
    if (isObject(e) && named(e.name)) eras.push({ name: named(e.name), backwards: e.backwards === true, years: whole(e.years, 0, 9999999, 0) });
  }
  const weekdays = (Array.isArray(value.weekdays) ? value.weekdays : []).map(named).filter(Boolean);
  return { enabled: value.enabled !== false, months, weekdays, eras, hours: whole(value.hours, 1, 99, 24), minutes: whole(value.minutes, 1, 999, 60) };
}

/** The calendar as dante.yaml holds it: a day like ours, and rules without what they do not use, are left out. */
export function serializeCalendar(calendar: CalendarSettings): Record<string, unknown> {
  const { hours, minutes, months, ...rest } = calendar;
  return {
    ...rest,
    months: months.map(({ rules, ...m }) => (rules?.length ? { ...m, rules: rules.map((r) => (r.years.length ? { days: r.days, years: r.years } : { days: r.days, every: r.every, from: r.from })) } : m)),
    ...(hours === 24 && minutes === 60 ? {} : { hours, minutes }),
  };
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

/** The era a text ends with, and the rest of it; longer names first, so "Third Age of Men" is not taken for "Men". */
function splitEra(text: string, calendar: CalendarSettings): { era: number; text: string } {
  const eras = calendar.eras.map((e, i) => ({ i, name: fold(e.name) })).sort((a, b) => b.name.length - a.name.length);
  for (const e of eras) {
    const rest = strip(text, e.name, "end");
    if (rest) return { era: e.i, text: rest };
  }
  return { era: Math.max(0, calendar.eras.length - 1), text };
}

const mod = (n: number, m: number) => ((n % m) + m) % m;
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/** The lengths of the years, worked out once for each calendar. */
interface Lengths {
  /** The year's days come round every so many years; 0 when the rules never do within reason. */
  period: number;
  /** Days of the years before each of a period, and of the whole period at the end. */
  sums: number[];
  /** By era, the years named one by one that differ from what the rules give them. */
  named: Map<number, { year: number; extra: number }[]>;
}
const LENGTHS = new WeakMap<CalendarSettings, Lengths>();
const MAX_PERIOD = 200000;

/** Days of a month by its rules alone, without the years named one by one. */
function ruled(month: CalendarMonth, year: number): number {
  let days = month.days;
  for (const r of month.rules ?? []) if (r.every && mod(year - r.from, r.every) === 0) days = r.days;
  return days;
}

/** The years a rule names, by era. */
const NAMED = new WeakMap<MonthRule, { calendar: CalendarSettings; years: Set<string> }>();
function namedYears(rule: MonthRule, calendar: CalendarSettings): Set<string> {
  const known = NAMED.get(rule);
  if (known?.calendar === calendar) return known.years;
  const years = new Set<string>();
  for (const written of rule.years) {
    const { era, text } = splitEra(fold(written), calendar);
    if (/^-?\d{1,7}$/.test(text)) years.add(`${era}:${Number(text)}`);
  }
  NAMED.set(rule, { calendar, years });
  return years;
}

/** How many days a month (1 onwards) has in a year; 0 when that year does without it. */
export function monthDays(calendar: CalendarSettings, month: number, year: number, era: number): number {
  const m = calendar.months[month - 1];
  if (!m) return 0;
  if (!m.rules?.length) return m.days;
  for (let i = m.rules.length - 1; i >= 0; i--) if (m.rules[i].years.length && namedYears(m.rules[i], calendar).has(`${era}:${year}`)) return m.rules[i].days;
  return ruled(m, year);
}

function lengths(calendar: CalendarSettings): Lengths {
  const known = LENGTHS.get(calendar);
  if (known) return known;
  let period = 1;
  for (const m of calendar.months) for (const r of m.rules ?? []) if (r.every && period) {
    period = (period / gcd(period, r.every)) * r.every;
    if (period > MAX_PERIOD) period = 0;
  }
  const sums = [0];
  for (let y = 0; y < period; y++) sums.push(sums[y] + calendar.months.reduce((n, m) => n + ruled(m, y), 0));
  const named = new Map<number, { year: number; extra: number }[]>();
  const seen = new Set<string>();
  for (const m of calendar.months) for (const r of m.rules ?? []) if (r.years.length) for (const key of namedYears(r, calendar)) {
    if (seen.has(key)) continue;
    seen.add(key);
    const [era, year] = key.split(":").map(Number);
    const extra = calendar.months.reduce((n, x, i) => n + monthDays(calendar, i + 1, year, era) - ruled(x, year), 0);
    if (extra) named.set(era, [...(named.get(era) ?? []), { year, extra }]);
  }
  const out = { period, sums, named };
  LENGTHS.set(calendar, out);
  return out;
}

/** Days from the start of year 1 of an era to the start of `year`; negative before it, null when they cannot be counted. */
function daysToYear(year: number, era: number, calendar: CalendarSettings): number | null {
  const { period, sums, named } = lengths(calendar);
  if (!period) return null;
  const upTo = (y: number) => Math.floor(y / period) * sums[period] + sums[mod(y, period)];
  let days = upTo(year) - upTo(1);
  for (const n of named.get(era) ?? []) {
    if (n.year >= 1 && n.year < year) days += n.extra;
    if (n.year < 1 && n.year >= year) days -= n.extra;
  }
  return days;
}

/** The days of a year as a whole. */
const yearDays = (calendar: CalendarSettings, year: number, era: number) => calendar.months.reduce((n, _, i) => n + monthDays(calendar, i + 1, year, era), 0);

/** Whether the day lasts as ours does. */
export const ourDay = (calendar: CalendarSettings) => calendar.hours === 24 && calendar.minutes === 60;

/** "14:30" as minutes from the start of the day, or null when the day has no such time. */
export function readTime(text: string, calendar: Pick<CalendarSettings, "hours" | "minutes">): number | null {
  const m = /^(\d{1,2}):(\d{1,3})$/.exec(text.trim());
  if (!m || Number(m[1]) >= calendar.hours || Number(m[2]) >= calendar.minutes) return null;
  return Number(m[1]) * calendar.minutes + Number(m[2]);
}

export function writeTime(time: number, calendar: Pick<CalendarSettings, "hours" | "minutes">): string {
  const wide = (n: number, last: number) => String(n).padStart(Math.max(2, String(last - 1).length), "0");
  return `${wide(Math.floor(time / calendar.minutes), calendar.hours)}:${wide(time % calendar.minutes, calendar.minutes)}`;
}

/**
 * Reads a date of the calendar: "3 Brumaio 412 TE", "Brumaio 412", "412 TE", with the day
 * after the month ("Brumaio 3, 412") or a day of the week before it all, and in numbers
 * "412-2-3" (year, month, day). A time may follow: "3 Brumaio 412 TE, 14:30". Null when it
 * is not one, or names a day the month lacks.
 */
export function readDate(value: string, calendar: CalendarSettings): CalendarDate | null {
  let text = fold(value.replace(/,/g, " "));
  let time: number | null = null;
  const clock = /^(.*\S) (\d{1,2}:\d{1,3})$/.exec(text);
  if (clock) {
    time = readTime(clock[2], calendar);
    if (time === null) return null;
    text = clock[1];
  }
  if (!text) return null;
  const split = splitEra(text, calendar);
  const era = split.era;
  text = split.text;
  const byLength = <T>(list: T[], name: (x: T) => string) => list.map((x, i) => ({ i, name: fold(name(x)) })).sort((a, b) => b.name.length - a.name.length);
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
  if (month && (day || 1) > monthDays(calendar, month, year, era)) return null;
  if (numbers?.[3] !== undefined && day < 1) return null;
  // A time needs its day.
  if (time !== null && !day) return null;
  return time === null ? { era, year, month, day } : { era, year, month, day, time };
}

/** The date as it is written in the notes: "3 Brumaio 412 TE", "3 Brumaio 412 TE, 14:30". */
export function writeDate(date: CalendarDate, calendar: CalendarSettings): string {
  const month = date.month ? calendar.months[date.month - 1]?.name : "";
  const text = [month && date.day ? date.day : "", month, date.year, calendar.eras[date.era]?.name ?? ""].filter((x) => x !== "" && x !== undefined).join(" ");
  return date.time !== undefined && month && date.day ? `${text}, ${writeTime(date.time, calendar)}` : text;
}

/** A text that sorts as the dates do. */
export function calendarKey(value: string, calendar: CalendarSettings): string | null {
  const d = readDate(value, calendar);
  if (!d) return null;
  const year = 5000000 + (calendar.eras[d.era]?.backwards ? -d.year : d.year);
  const pad = (n: number, width: number) => String(n).padStart(width, "0");
  return `${pad(d.era, 3)}${pad(year, 8)}-${pad(d.month, 3)}-${pad(d.day, 3)}${d.time === undefined ? "" : "-" + pad(d.time + 1, 6)}`;
}

/** The day's number counted within its era, from the start of its year 1 or, counting down, from its end; null without a day. */
function dayNumber(date: CalendarDate, calendar: CalendarSettings): number | null {
  if (!date.month || !date.day) return null;
  let before = date.day - 1;
  for (let m = 1; m < date.month; m++) before += monthDays(calendar, m, date.year, date.era);
  // The last year before the next era is 1: what follows it is the other era's day 0.
  const start = calendar.eras[date.era]?.backwards ? daysToYear(date.year + 1, date.era, calendar) : daysToYear(date.year, date.era, calendar);
  if (start === null) return null;
  return (calendar.eras[date.era]?.backwards ? -start : start) + before;
}

/** Where day 0 of an era falls, counted from day 0 of the first era; null when a length is missing. */
function eraStart(era: number, calendar: CalendarSettings): number | null {
  // Counting down ends where the next era starts, so only eras counted upwards need a length.
  let days = 0;
  const all = (i: number) => (calendar.eras[i].years ? daysToYear(calendar.eras[i].years + 1, i, calendar) : null);
  for (let i = 0; i < era; i++) {
    if (calendar.eras[i].backwards && i === 0) continue;
    const length = all(i);
    if (length === null) return null;
    days += length;
  }
  if (calendar.eras[era]?.backwards && era > 0) {
    const length = all(era);
    if (length === null) return null;
    days += length;
  }
  return days;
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
  const backwards = calendar.eras[date.era]?.backwards;
  /** Day number of the first day of a year. */
  const first = (year: number) => (backwards ? -daysToYear(year + 1, date.era, calendar)! : daysToYear(year, date.era, calendar)!);
  const next = backwards ? -1 : 1;
  // A guess from the usual length, then a step at a time: the rules move it by little.
  const usual = calendar.months.reduce((n, m) => n + m.days, 0);
  let year = date.year + next * Math.trunc((at - first(date.year)) / usual);
  while (first(year) > at) year -= next;
  while (at - first(year) >= yearDays(calendar, year, date.era)) year += next;
  if (year < 1 && calendar.eras.length > 1) return null;
  let rest = at - first(year);
  let month = 1;
  while (rest >= monthDays(calendar, month, year, date.era)) rest -= monthDays(calendar, month++, year, date.era);
  return { era: date.era, year, month, day: rest + 1, ...(date.time === undefined ? {} : { time: date.time }) };
}

/** The end of something moved with its start, so it lasts as long as before; null when that cannot be told. */
export function moveEnd(from: CalendarDate, end: CalendarDate, to: CalendarDate, calendar: CalendarSettings): CalendarDate | null {
  const days = daysBetween(from, end, calendar);
  if (days === null) return null;
  if (from.time === undefined || end.time === undefined || to.time === undefined) {
    const moved = addDays({ ...to, time: undefined }, days, calendar);
    return moved && end.time !== undefined ? { ...moved, time: end.time } : moved;
  }
  const day = calendar.hours * calendar.minutes;
  const at = to.time + days * day + end.time - from.time;
  const moved = addDays(to, Math.floor(at / day), calendar);
  return moved && { ...moved, time: mod(at, day) };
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
 * Whole years from one date to another, as an age is counted: the least and the most when
 * one of them is only a month or a year. Null when they cannot be counted across eras.
 */
export function yearsBetween(from: CalendarDate, to: CalendarDate, calendar: CalendarSettings): { least: number; most: number } | null {
  // Years on one line: counting down, year 1 comes right before the next era's year 1.
  const line = (d: CalendarDate): number | null => {
    let start = 0;
    for (let i = 0; i < d.era; i++) {
      if (calendar.eras[i].backwards && i === 0) continue;
      if (!calendar.eras[i].years) return null;
      start += calendar.eras[i].years;
    }
    if (!calendar.eras[d.era]?.backwards) return start + d.year - 1;
    return start + (d.era > 0 ? calendar.eras[d.era].years : 0) - d.year;
  };
  const [a, b] = from.era === to.era && !calendar.eras[from.era]?.backwards ? [from.year, to.year] : [line(from), line(to)];
  if (a === null || b === null) return null;
  return wholeYears({ ...from, year: a }, { ...to, year: b });
}

/** The same, for years already on one line. */
export function wholeYears(from: { year: number; month: number; day: number }, to: { year: number; month: number; day: number }): { least: number; most: number } {
  const years = to.year - from.year;
  const reached = to.month - from.month || to.day - from.day;
  const known = !!from.month && !!to.month && (from.month !== to.month || (!!from.day && !!to.day));
  if (known) return reached >= 0 ? { least: years, most: years } : { least: years - 1, most: years - 1 };
  return { least: years - 1, most: years };
}

/** How long a month is and which comes before, in our calendar or the novel's. */
export interface MonthLengths {
  months: number;
  /** Days of a month of the year of `date`. */
  days: (month: number, date: CalendarDate) => number;
  /** A date in the year before. */
  before: (date: CalendarDate) => CalendarDate;
}

const OURS: MonthLengths = {
  months: 12,
  days: (month, { year }) => (month === 2 ? (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28) : [4, 6, 9, 11].includes(month) ? 30 : 31),
  before: (date) => ({ ...date, year: date.year - 1 }),
};

function ofCalendar(calendar: CalendarSettings): MonthLengths {
  return {
    months: calendar.months.length,
    days: (month, date) => monthDays(calendar, month, date.year, date.era),
    before: (date) => {
      if (calendar.eras[date.era]?.backwards) return { ...date, year: date.year + 1 };
      if (date.year > 1 || date.era === 0) return { ...date, year: date.year - 1 };
      const era = date.era - 1;
      return { ...date, era, year: calendar.eras[era].backwards ? 1 : calendar.eras[era].years || 1 };
    },
  };
}

/**
 * The months and days after the last whole year between two dates, the second the later:
 * null when a month is missing. Without a day the months are `about` right, give or take one.
 */
export function monthsAndDays(from: CalendarDate, to: CalendarDate, calendar: CalendarSettings | null): { months: number; days: number | null; about: boolean } | null {
  if (!from.month || !to.month) return null;
  const length = calendar ? ofCalendar(calendar) : OURS;
  const exact = !!from.day && !!to.day;
  const short = exact && to.day < from.day;
  const months = (((to.month - from.month - (short ? 1 : 0)) % length.months) + length.months) % length.months;
  if (!exact) return { months, days: null, about: true };
  if (!short) return { months, days: to.day - from.day, about: false };
  // The days left of the month before, which a calendar may do without that year.
  let month = to.month;
  let at = to;
  let last = 0;
  for (let i = 0; i < length.months && !last; i++) {
    if (--month < 1) {
      month = length.months;
      at = length.before(at);
    }
    last = length.days(month, at);
  }
  return { months, days: to.day + Math.max(0, last - from.day), about: false };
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
