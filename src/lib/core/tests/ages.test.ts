import { describe, expect, it } from "vitest";
import { ageProperties, ages, missingDates, yearsFrom, type Age } from "../ages";
import { MemoryFs } from "../fs";
import { Project } from "../project";
import { manuscriptStats } from "../statistics";
import { relations } from "../relations";
import { defaultView, parseView, serializeView } from "../views";

const note = (props: string, body = "") => `---\n${props}\n---\n${body}\n`;
const open = (yaml = "") =>
  Project.open(
    new MemoryFs({
      "dante.yaml": `language: it\n${yaml}`,
      "Manoscritto/010 Uno/010 A.md": note("data: 1628-11-07", "Renzo arriva."),
      "Manoscritto/010 Uno/020 B.md": note("data: 1600-01-01", "Lucia parte."),
      "Manoscritto/010 Uno/030 C.md": note("data: 1630-08 ", "Renzo torna da Lucia."),
      "Manoscritto/010 Uno/040 D.md": "Senza data.\n",
      "Bibbia/Personaggi/Renzo.md": note("nascita: 1608-11-08"),
      "Bibbia/Personaggi/Lucia.md": note("nascita: 1610\nmorte: 1629-12-31"),
      "Bibbia/Personaggi/Agnese.md": note("ruolo: madre"),
    }),
  );
const shown = (a: Age | null) => (a ? `${a.state} ${a.least}-${a.most}${a.present ? " qui" : ""}` : null);

describe("ages of the characters", () => {
  it("counts them scene by scene, before the birth and after the death too", async () => {
    const project = await open();
    const index = await project.index();
    const cards = ["Renzo", "Lucia", "Agnese"].map((n) => `Bibbia/Personaggi/${n}.md`);
    const names = ageProperties(project.settings);
    expect(names).toEqual({ date: "data", birth: "nascita", death: "morte" });
    const found = ages(cards, manuscriptStats(project.manuscript, index, project.settings), project.manuscript, index, project.settings, names);
    expect(found.scenes.map((s) => s.title)).toEqual(["A", "B", "C"]);
    expect(found.undated).toBe(1);
    expect(found.cards).toEqual(cards.slice(0, 2));
    // The day before the birthday; not yet born; a month is enough when it is another month.
    expect(found.cells.get(cards[0])!.map(shown)).toEqual(["alive 19-19 qui", "unborn -9--9", "alive 21-21 qui"]);
    // Only the year of birth is known: a year of doubt.
    expect(found.cells.get(cards[1])!.map(shown)).toEqual(["alive 17-18", "unborn -11--10 qui", "dead 0-0 qui"]);
  });

  it("counts in the novel's own calendar", async () => {
    const calendar = { enabled: true, months: [{ name: "Nevoso", days: 30 }, { name: "Brumaio", days: 20 }], weekdays: [], eras: [], hours: 24, minutes: 60 };
    expect(yearsFrom("3 Brumaio 400", "2 Brumaio 412, 10:00", calendar)).toEqual({ least: 11, most: 11 });
    expect(yearsFrom("ieri", "412", calendar)).toBeNull();
  });

  it("sets up the dates it needs once, leaving what is there", async () => {
    const project = await open("properties:\n  Nato il:\n    kind: date\n");
    const names = ageProperties(project.settings);
    expect(names.birth).toBe("Nato il");
    await project.prepareAges("character", names);
    await project.prepareAges("character", names);
    expect(missingDates(project.settings, Object.values(names))).toEqual([]);
    expect(project.settings.types.character.properties.filter((n) => n === "Nato il" || n === "morte")).toEqual(["Nato il", "morte"]);
    expect(await project.sceneProperties()).toHaveProperty("data");
    const view = { ...defaultView("ages"), items: "character", birth: "Nato il", by_date: true, only_present: true };
    expect(parseView(serializeView(view))).toEqual(view);
  });
});

describe("a new relationship", () => {
  it("is a link in a property of the first card, next to those it has", async () => {
    const project = await open();
    const [renzo, lucia, agnese] = ["Renzo", "Lucia", "Agnese"].map((n) => `Bibbia/Personaggi/${n}.md`);
    await project.addRelation(renzo, "ama", lucia);
    await project.addRelation(renzo, "Ama", agnese);
    await project.addRelation(renzo, "ama", agnese);
    expect((await project.properties(renzo)).ama).toEqual(["[[Lucia]]", "[[Agnese]]"]);
    expect(relations([renzo, lucia, agnese], await project.index())).toHaveLength(2);
    await expect(project.addRelation(renzo, "aliases", lucia)).rejects.toThrow();
  });
});
