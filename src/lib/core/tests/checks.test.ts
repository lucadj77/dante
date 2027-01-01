import { describe, expect, it } from "vitest";
import { MemoryFs } from "$lib/core/fs";
import { Project } from "$lib/core/project";
import { novelChecks, oneLetterApart, type CheckKind, type DateSpan } from "$lib/core/checks";
import { manuscriptStats, mentions } from "$lib/core/statistics";
import { sampleProject } from "$lib/sample";

async function checks(fs: MemoryFs, spans: DateSpan[] = []) {
  if (!(await fs.exists("dante.yaml"))) await fs.writeText("dante.yaml", "language: it\n");
  const project = await Project.open(fs);
  const index = await project.index();
  const stats = manuscriptStats(project.manuscript, index, project.settings);
  const found = novelChecks(stats, index, project.settings, mentions(stats, index, project.settings), spans);
  return Object.fromEntries(found.map((c) => [c.kind, c.items])) as Record<CheckKind, (typeof found)[number]["items"]>;
}

const scene = (n: number, text: string, props = "synopsis: Qualcosa accade.\nstato: bozza\n") => [`Manoscritto/${String(n).padStart(3, "0")} Capitolo ${n}/010 Scena ${n}.md`, `---\n${props}---\n${text}\n`] as const;
const filler = "Pioveva sul porto e nessuno usciva di casa quella sera. ";

describe("checks on the novel", () => {
  it("tells one letter apart from more, and a swap from a different word", () => {
    expect(oneLetterApart("Tramaglino", "Tramalino")).toBe(true);
    expect(oneLetterApart("Mondella", "Mondelle")).toBe(true);
    expect(oneLetterApart("Abbondio", "Abbodnio")).toBe(true);
    expect(oneLetterApart("Lucia", "Lucia")).toBe(false);
    expect(oneLetterApart("Renzo", "Rocco")).toBe(false);
  });

  it("lists scenes that miss something, with what is still open in them", async () => {
    const found = await checks(
      new MemoryFs({
        ...Object.fromEntries([
          scene(1, "Renzo arrivò tardi.", "stato: bozza\n"),
          scene(2, "Lucia {++non ++}{>>@anna 2026-10-14<<}aspettava. {==Pioveva.==}{>>@anna 2026-10-14: troppo?<<}", "synopsis: Lucia aspetta.\n"),
          scene(3, ""),
        ]),
      }),
    );
    expect(found.synopsis.map((i) => i.title)).toEqual(["Scena 1"]);
    expect(found.status.map((i) => i.title)).toEqual(["Scena 2"]);
    expect(found.empty.map((i) => i.title)).toEqual(["Scena 3"]);
    expect(found.open.map((i) => [i.title, i.values])).toEqual([["Scena 2", { changes: 1, comments: 1 }]]);
  });

  it("finds dates that do not exist, ends before starts, and scenes that go back in time", async () => {
    const dated = (n: number, props: string) => scene(n, "Pioveva.", `synopsis: x\nstato: bozza\n${props}`);
    const found = await checks(
      new MemoryFs({
        "dante.yaml": "language: it\nproperties:\n  data: date\n  fine: date\n",
        ...Object.fromEntries([
          dated(1, "data: 1628-11-07\n"),
          dated(2, "data: 1628-11\nfine: 1628-10-01\n"),
          dated(3, "data: 1601-05-01\n"),
          dated(4, "data: 1601-06-01\n"),
          dated(5, "data: 1628-02-31\n"),
          dated(6, "data: 1628-11-08\n"),
        ]),
        "Bibbia/Eventi/Peste.md": "---\ndata: presto\n---\n",
      }),
      [{ date: "data", end: "fine" }],
    );
    expect(found.dates.map((i) => [i.title, i.values.how, i.values.date ?? i.values.end])).toEqual([
      ["Scena 2", "ends", "1628-10-01"],
      ["Scena 5", "invalid", "1628-02-31"],
      ["Peste", "invalid", "presto"],
    ]);
    // November 1628 may well follow the seventh; the flashback is told once, where it starts.
    expect(found.backwards.map((i) => [i.title, i.values.scene])).toEqual([["Scena 3", "Scena 2"]]);
  });

  it("points at a chapter far longer or shorter than the others, in words and in characters", async () => {
    const found = await checks(new MemoryFs(Object.fromEntries([scene(1, filler.repeat(10)), scene(2, filler.repeat(11)), scene(3, filler.repeat(9)), scene(4, filler.repeat(40)), scene(5, filler.repeat(2))])));
    expect(found.length.map((i) => [i.title.replace(/^.*Capitolo/, "Capitolo"), i.values.how])).toEqual([
      ["Capitolo 4", "long"],
      ["Capitolo 5", "short"],
    ]);
    expect(found.length[0].values.words).toBe(400);
    expect(Number(found.length[0].values.characters)).toBeGreaterThan(2000);
  });

  it("finds a name of the Story Bible written another way, a card never used and one that goes missing", async () => {
    const card = (name: string, aliases = "") => [`Bibbia/Personaggi/${name}.md`, `---\ntype: character\n${aliases ? `aliases: [${aliases}]\n` : ""}---\n`] as const;
    const texts = ["Renzo Tramaglino uscì. Como era lontana.", "Come sempre, Renzo tacque.", ...Array.from({ length: 6 }, () => "Pioveva, e nessuno parlava."), "Tornò Renzo Tramalino, e Lucia lo vide.", "Renzo rise."];
    const found = await checks(new MemoryFs(Object.fromEntries([...texts.map((text, i) => scene(i + 1, text)), card("Renzo Tramaglino", "Renzo"), card("Lucia"), card("Como"), card("Agnese")])));
    expect(found.spelling.map((i) => [i.values.word, i.values.name, i.title])).toEqual([["Tramalino", "Tramaglino", "Scena 9"]]);
    expect(found.unused.map((i) => i.title)).toEqual(["Agnese"]);
    expect(found.vanished.map((i) => [i.title, i.values.scenes, i.values.last, i.values.next])).toEqual([["Renzo Tramaglino", 6, "Scena 2", "Scena 9"]]);
  });

  it("has little to say about the sample novels", async () => {
    for (const language of ["it", "en"]) {
      const found = await checks(sampleProject(language));
      expect(found.empty).toEqual([]);
      expect(found.spelling.map((i) => `${i.values.word}~${i.values.name}`)).toEqual([]);
    }
  });
});
