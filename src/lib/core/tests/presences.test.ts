import { describe, expect, it } from "vitest";
import { MemoryFs } from "../fs";
import { presences } from "../presences";
import { Project } from "../project";
import { circles, hull, layout, relationNames, relations } from "../relations";
import { manuscriptStats } from "../statistics";
import { defaultView, parseView, serializeView } from "../views";

const card = (props: string, body = "") => `---\n${props}\n---\n${body}\n`;
const files = {
  "dante.yaml": "language: it\nstructure:\n  parts: true\n",
  "Manoscritto/000 Prologo/000 Prologo.md": "",
  "Manoscritto/010 Prima/010 Uno/010 Arrivo.md": card('pov: "[[Lucia]]"', "Renzo entra. Renzino saluta."),
  "Manoscritto/010 Prima/010 Uno/020 Attesa.md": "Renzo aspetta, e Renzo parla.\n",
  "Manoscritto/010 Prima/020 Due/010 Fuga.md": "Lucia parte.\n",
  "Manoscritto/020 Seconda/010 Tre/010 Ritorno.md": "Il Tramaglino torna.\n",
  "Bibbia/Personaggi/Renzo.md": card('aliases: [Tramaglino]\nama: "[[Lucia]]"\nrivali: ["[[Rodrigo]]"]'),
  "Bibbia/Personaggi/Lucia.md": card('ama: "[[Tramaglino]]"', "Figlia di [[Agnese]]."),
  "Bibbia/Personaggi/Rodrigo.md": card("ruolo: signorotto", "Minaccia [[Renzo]]."),
  "Bibbia/Personaggi/Agnese.md": "",
  "Bibbia/Luoghi/Lecco.md": card('nati: "[[Renzo]]"'),
};

describe("presences", () => {
  it("marks where each card is named or linked, by scene, chapter and part", async () => {
    const project = await Project.open(new MemoryFs(files));
    const index = await project.index();
    const stats = manuscriptStats(project.manuscript, index, project.settings);
    const at = (level: "scene" | "chapter" | "part") => presences(stats, project.manuscript, index, project.settings, level);
    const counts = (level: "scene" | "chapter" | "part", name: string) => at(level).cells.get(`Bibbia/Personaggi/${name}.md`)!.map((c) => (c ? c.count : null));

    expect(at("scene").columns.map((c) => c.title)).toEqual(["Arrivo", "Attesa", "Fuga", "Ritorno"]);
    // "Renzino" is not Renzo; the alias counts.
    expect(counts("scene", "Renzo")).toEqual([1, 2, null, 1]);
    // The point of view is there without being named.
    expect(counts("scene", "Lucia")).toEqual([0, null, 1, null]);
    expect(counts("chapter", "Renzo")).toEqual([3, null, 1]);
    expect(counts("part", "Lucia")).toEqual([1, null]);
    const lucia = at("part").cells.get("Bibbia/Personaggi/Lucia.md")![0]!;
    // The scene to open is the one that names her.
    expect([lucia.linked, lucia.name, lucia.scenes[0]]).toEqual([true, "Lucia", "Manoscritto/010 Prima/020 Due/010 Fuga.md"]);
    expect(at("scene").totals.get("Bibbia/Personaggi/Renzo.md")).toBe(3);
    expect(at("scene").totals.get("Bibbia/Personaggi/Agnese.md")).toBe(0);
  });
});

describe("relationships", () => {
  it("ties cards by the links in their properties and text", async () => {
    const project = await Project.open(new MemoryFs(files));
    const index = await project.index();
    const people = ["Renzo", "Lucia", "Rodrigo", "Agnese"].map((n) => `Bibbia/Personaggi/${n}.md`);
    const short = (list: ReturnType<typeof relations>) => list.map((r) => `${r.from.split("/").pop()!.slice(0, -3)}${r.both.length ? " = " : " > "}${r.to.split("/").pop()!.slice(0, -3)}: ${[...r.both, ...r.names].join(", ")}`).sort();
    // Renzo and Lucia love each other: one line. Rodrigo's link in the text adds nothing to "rivali".
    expect(short(relations(people, index))).toEqual(["Lucia > Agnese: ", "Renzo = Lucia: ama", "Renzo > Rodrigo: rivali"]);
    expect(short(relations(people, index, ["Ama"], false))).toEqual(["Renzo = Lucia: ama"]);
    expect(relationNames(people, index)).toEqual(["ama", "rivali"]);
  });

  it("puts both ways on one line, and takes a tie off either card", async () => {
    const project = await Project.open(new MemoryFs(files));
    const [renzo, lucia, agnese] = ["Renzo", "Lucia", "Agnese"].map((n) => `Bibbia/Personaggi/${n}.md`);
    await project.addRelation(lucia, "figlia di", agnese, "madre di");
    await project.addRelation(renzo, "fidanzati", lucia, "fidanzati");
    const among = async (a: string, b: string) => relations([a, b], await project.index())[0];
    expect(await among(agnese, lucia)).toMatchObject({ from: agnese, to: lucia, names: ["madre di"], back: ["figlia di"], both: [], text: [lucia] });
    expect((await among(renzo, lucia)).both).toEqual(["ama", "fidanzati"]);
    expect((await project.properties(agnese))["madre di"]).toBe("[[Lucia]]");
    await project.removeRelation(renzo, "fidanzati", lucia, true);
    expect((await among(renzo, lucia)).both).toEqual(["ama"]);
    // The link by another name goes too, and the other card's tie stays.
    await project.removeRelation(lucia, "ama", renzo);
    expect(await among(renzo, lucia)).toMatchObject({ from: renzo, names: ["ama"], back: [], both: [] });
    expect(await project.properties(lucia)).not.toHaveProperty("ama");
  });

  it("groups cards by a property, renames a group and takes it apart", async () => {
    const project = await Project.open(new MemoryFs(files));
    const people = ["Renzo", "Lucia", "Rodrigo", "Agnese"].map((n) => `Bibbia/Personaggi/${n}.md`);
    const [renzo, lucia, , agnese] = people;
    const seen = async () => circles(people, await project.index(), "gruppo").map((c) => [c.name, c.paths.map((p) => p.split("/").pop()!.slice(0, -3))]);
    await project.setCircle("gruppo", "", "Mondella", [lucia, agnese], people);
    await project.setCircle("gruppo", "", "Sposi", [lucia, renzo], people);
    expect(await seen()).toEqual([["Mondella", ["Lucia", "Agnese"]], ["Sposi", ["Renzo", "Lucia"]]]);
    expect(project.settings.properties.gruppo.kind).toBe("list");
    await project.setCircle("gruppo", "Mondella", "Casa Mondella", [agnese], people);
    expect(await seen()).toEqual([["Casa Mondella", ["Agnese"]], ["Sposi", ["Renzo", "Lucia"]]]);
    await project.setCircle("gruppo", "Sposi", "Sposi", [], people);
    expect(await project.properties(lucia)).not.toHaveProperty("gruppo");
    expect(hull([{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 2, y: 1 }, { x: 4, y: 4 }, { x: 0, y: 4 }])).toHaveLength(4);
  });

  it("follows a renamed card in the views", async () => {
    const project = await Project.open(new MemoryFs({ ...files, "Viste/Legami.yaml": serializeView({ ...defaultView("graph"), places: { "Bibbia/Personaggi/Renzo.md": [1, 2] }, only_cards: ["Bibbia/Personaggi/Renzo.md"] }) }));
    const view = project.views[0];
    await project.renamePath("Bibbia/Personaggi/Renzo.md", "Lorenzo");
    const now = parseView(await project.fs.readText(view));
    expect([Object.keys(now.places), now.only_cards]).toEqual([["Bibbia/Personaggi/Lorenzo.md"], ["Bibbia/Personaggi/Lorenzo.md"]]);
  });

  it("lays cards out apart, the same every time, leaving those with a place where they are", () => {
    const paths = ["a", "b", "c", "d", "e"];
    const ties = [{ from: "a", to: "b" }, { from: "b", to: "c" }];
    const first = layout(paths, ties);
    expect(layout(paths, ties)).toEqual(first);
    const points = [...first.values()];
    for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) expect(Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y)).toBeGreaterThan(60);
    expect(layout(paths, ties, { a: [500, -20] }).get("a")).toEqual({ x: 500, y: -20 });
    expect(layout([], []).size).toBe(0);
  });

  it("keeps the choices of both views in the file", () => {
    const view = { ...defaultView("graph"), items: "character", relations: ["ama"], circles: "gruppo", text_links: false, places: { "Bibbia/Renzo.md": [10, -4] as [number, number] } };
    expect(parseView(serializeView(view))).toEqual(view);
    const grid = { ...defaultView("presence"), items: "character", level: "scene" as const, counts: false };
    expect(parseView(serializeView(grid))).toEqual(grid);
  });
});
