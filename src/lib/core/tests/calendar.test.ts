import { describe, expect, it } from "vitest";
import { addDays, calendarKey, calendarOf, daysBetween, parseCalendar, readDate, renamer, startingCalendar, weekday, writeDate } from "../calendar";
import { coerce, problem } from "../properties";
import { MemoryFs } from "../fs";
import { Project } from "../project";
import { defaultSettings, parseSettings, serializeSettings, type NovelSettings } from "../settings";
import { arrange, defaultView, shiftEnd, timeline, type ViewRow } from "../views";

const calendar = parseCalendar({
  months: [{ name: "Nevoso", days: 30 }, { name: "Brumaio", days: 20 }, { name: "Luna di Fuoco", days: 10 }],
  weekdays: ["Primo", "Mezzo", "Riposo"],
  eras: [{ name: "PTE", backwards: true }, { name: "TE" }],
});
const date = { kind: "date" as const, values: [], note_type: "" };
const row = (name: string, when: string, end = ""): ViewRow => ({ path: `${name}.md`, file: `${name}.md`, name, properties: { quando: when, fine: end }, type: null, folder: "", words: 0, characters: 0, chapter: "", book: "", excerpt: "", order: 0 });

describe("the novel's own calendar", () => {
  it("reads dates however they are typed and writes them one way", () => {
    for (const text of ["3 Brumaio 412 TE", "3 brumaio 412", "Brumaio 3, 412 te", "412-2-3", "Mezzo 3 Brumaio 412 TE", "3° Brumaio 412 TE"]) {
      expect(writeDate(readDate(text, calendar)!, calendar), text).toBe("3 Brumaio 412 TE");
    }
    expect(readDate("10 Luna di Fuoco 7 PTE", calendar)).toEqual({ era: 0, year: 7, month: 3, day: 10 });
    expect(writeDate(readDate("Brumaio 412", calendar)!, calendar)).toBe("Brumaio 412 TE");
    expect(writeDate(readDate("412", calendar)!, calendar)).toBe("412 TE");
  });

  it("refuses days and months the calendar has not", () => {
    for (const text of ["21 Brumaio 412 TE", "3 Aprile 412", "412-4-1", "0 Brumaio 412", "Brumaio", "ieri", ""]) expect(readDate(text, calendar), text).toBeNull();
    expect(problem("3 Brumaio 412 TE", date, calendar)).toBeNull();
    expect(problem("21 Brumaio 412 TE", date, calendar)).toBe("kind");
    expect(problem("1987-03-12", date)).toBeNull();
    expect(coerce("412-2-3", date, calendar)).toBe("3 Brumaio 412 TE");
    expect(coerce("un giorno", date, calendar)).toBe("un giorno");
  });

  it("puts dates in order, eras counted backwards too", () => {
    const sorted = ["2 PTE", "1 Nevoso 1 PTE", "1 TE", "1 Nevoso 1 TE", "20 Nevoso 1 TE", "1 Brumaio 1 TE", "412 TE"];
    const keys = sorted.map((d) => calendarKey(d, calendar)!);
    expect([...keys].sort()).toEqual(keys);
  });

  it("counts days, across the eras too, and names the day of the week", () => {
    const at = (text: string) => readDate(text, calendar)!;
    expect(daysBetween(at("29 Nevoso 1"), at("2 Brumaio 1"), calendar)).toBe(3);
    expect(daysBetween(at("10 Luna di Fuoco 1 PTE"), at("1 Nevoso 1 TE"), calendar)).toBe(1);
    expect(writeDate(addDays(at("10 Luna di Fuoco 3 TE"), 1, calendar)!, calendar)).toBe("1 Nevoso 4 TE");
    expect(writeDate(addDays(at("10 Luna di Fuoco 3 PTE"), 1, calendar)!, calendar)).toBe("1 Nevoso 2 PTE");
    expect(addDays(at("10 Luna di Fuoco 1 PTE"), 1, calendar)).toBeNull();
    expect(["1 Nevoso 1", "2 Nevoso 1", "4 Nevoso 1", "10 Luna di Fuoco 1 PTE"].map((d) => weekday(at(d), calendar))).toEqual(["Primo", "Mezzo", "Primo", "Riposo"]);
    expect(weekday(at("412"), calendar)).toBe("");
  });

  it("orders the timeline and the sorted views, and moves an end with its start", () => {
    const rows = [row("c", "1 Brumaio 1 TE"), row("a", "5 PTE"), row("b", "30 Nevoso 1 TE"), row("d", "mai")];
    const view = { ...defaultView("timeline"), date: "quando", end: "fine" };
    const tl = timeline(view, rows, calendar);
    expect(tl.moments.map((m) => m.rows[0].name)).toEqual(["a", "b", "c"]);
    expect(tl.undated.map((r) => r.name)).toEqual(["d"]);
    expect(arrange(defaultView("table"), rows.slice(0, 3), "-quando", calendar).map((r) => r.name)).toEqual(["c", "b", "a"]);
    expect(shiftEnd("28 Nevoso 1 TE", "2 Brumaio 1 TE", "19 Brumaio 1 TE", calendar)).toBe("3 Luna di Fuoco 1 TE");
    expect(shiftEnd("Nevoso 1", "2 Brumaio 1 TE", "19 Brumaio 1 TE", calendar)).toBe("2 Brumaio 1 TE");
  });

  it("follows a renamed month or era in the notes' dates, and nothing else", async () => {
    const fs = new MemoryFs();
    const { project } = await Project.create(fs, { title: "Prova", authors: [], language: "it" }, null);
    const settings: NovelSettings = JSON.parse(JSON.stringify(project.settings));
    settings.calendar = structuredClone(calendar);
    await project.saveSettings(settings);
    await fs.writeText("Bibbia/Incoronazione.md", "---\ndata: 3 Brumaio 412 TE\nnota: 3 Brumaio 412 TE\n---\nIl re.\n");
    await project.reload();
    const next: NovelSettings = JSON.parse(JSON.stringify(project.settings));
    next.calendar.months[1].name = "Nebbioso";
    next.calendar.eras[1].name = "DR";
    await project.saveSettings(next);
    expect(await fs.readText("Bibbia/Incoronazione.md")).toBe("---\ndata: 3 Nebbioso 412 DR\nnota: 3 Brumaio 412 TE\n---\nIl re.\n");
    // Two months that change places keep their dates.
    expect(renamer(calendar, { ...calendar, months: [calendar.months[1], calendar.months[0], calendar.months[2]] })).toBeNull();
  });

  it("stays in dante.yaml only once it is made", () => {
    const settings = defaultSettings("it");
    expect(calendarOf(settings)).toBeNull();
    expect(serializeSettings(settings)).not.toContain("calendar");
    settings.calendar = startingCalendar("it");
    expect(settings.calendar.months[0]).toEqual({ name: "Gennaio", days: 31 });
    expect(settings.calendar.weekdays[0]).toBe("Lunedì");
    settings.calendar.eras = [{ name: "TE", backwards: false, years: 0 }];
    const text = serializeSettings(settings);
    expect(parseSettings(text).calendar).toEqual(settings.calendar);
    settings.calendar.enabled = false;
    expect(calendarOf(parseSettings(serializeSettings(settings, text)))).toBeNull();
    expect(parseCalendar({ months: "x", eras: [{}], weekdays: [1, ""] })).toEqual({ enabled: true, months: [], weekdays: ["1"], eras: [] });
  });
});
