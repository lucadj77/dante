import { describe, expect, it } from "vitest";
import { MemoryFs } from "../fs";
import { Project } from "../project";
import { readProperties } from "../frontmatter";
import { booksOf, headings } from "../manuscript";
import { buildBook } from "../export/book";
import { manuscriptStats } from "../statistics";
import { addBook, bookSettings, canEndSeries, endSeries, joinProject, makeSeries, planJoin, settingsOfBook } from "../series";
import { importBookInto } from "../projectImport";
import { takeSnapshot, listSnapshots } from "../snapshots";

const YAML = (title: string, more = "") => `title: ${title}\nauthors: [Ada]\nlanguage: en\n${more}`;

function novel(more = "", files: Record<string, string> = {}) {
  return new MemoryFs({
    "dante.yaml": YAML("The lake", `subtitle: A mystery\ngoals:\n  words: 5000\n  deadline: 2027-06-01\nexport:\n  paratext:\n    dedication: To Bruno\n${more}`),
    "Manuscript/010 Prologue/010 Prologue.md": "---\nkind: prologue\n---\n",
    "Manuscript/010 Prologue/010 Night.md": "Anna sees the [[020 Letter]].\n",
    "Manuscript/020 The lake/010 Letter.md": "A letter.\n",
    "Manuscript/020 The lake/020 Letter.md": "Anna writes to Bruno.\n",
    "Codex/Characters/Anna.md": "---\ntype: character\naliases: [Annie]\nage: 30\n---\nBrave. See [[020 Letter]].\n",
    "Codex/Characters/Bruno.md": "---\ntype: character\n---\n",
    "Views/Board.yaml": "type: kanban\nsource: Manuscript/020 The lake\nitems: scene\n",
    ...files,
  });
}

describe("a novel becomes a series", () => {
  it("moves everything into the first book, which takes what belonged to the novel", async () => {
    const project = await Project.open(novel());
    await takeSnapshot(project.fs, "Manuscript/020 The lake/020 Letter.md", "before");
    const dir = await makeSeries(project, "Stories of the lake", "The lake");
    // A chapter has the title of the novel: the book's folder takes another name, and keeps its title.
    expect(dir).toBe("Manuscript/010 The lake 2");
    expect(project.settings.title).toBe("Stories of the lake");
    expect(project.settings.structure.books).toBe(true);
    expect(project.settings.goals.words).toBe(0);
    const [book] = booksOf(project.manuscript);
    expect(book.title).toBe("The lake");
    expect(book.children.map((c) => c.kind)).toEqual(["prologue", "chapter"]);
    expect(project.settings.export.paratext.dedication).toBe("");
    const own = await settingsOfBook(project, book);
    expect([own.title, own.subtitle, own.goals.words, own.goals.deadline, own.export.paratext.dedication]).toEqual(["The lake", "A mystery", 5000, "2027-06-01", "To Bruno"]);
    expect(await project.fs.readText(`${dir}/010 Prologue/010 Night.md`)).toContain("[[020 Letter]]");
    expect((await project.index()).notes.get("Codex/Characters/Anna.md")!.links).toEqual([`${dir}/020 The lake/020 Letter.md`]);
    expect(await listSnapshots(project.fs, `${dir}/020 The lake/020 Letter.md`)).toHaveLength(1);
    expect(await project.fs.readText("Views/Board.yaml")).toContain(`${dir}/020 The lake`);
  });

  it("counts parts and chapters again in each book, and exports one at a time", async () => {
    const project = await Project.open(novel());
    await makeSeries(project, "Series", "The lake");
    const second = await addBook(project, "The return", { chapter: "Home", scene: "Door" });
    await project.writeBody(`${second}/010 Home/010 Door.md`, "Bruno comes home.\n");
    await project.reload();
    const heads = headings(project.manuscript, project.settings);
    expect(heads.get(`${second}/010 Home`)).toBe("Chapter 1: Home");
    const node = project.node(second);
    await project.setProperties(second, { language: "it", subtitle: "Two" });
    const settings = await settingsOfBook(project, node);
    const book = await buildBook(project, { root: node, settings });
    expect([book.title, book.subtitle, book.language, book.entries.length, book.paratext.dedication]).toEqual(["The return", "Two", "it", 1, ""]);
    expect((await buildBook(project)).entries.map((e) => e.kind)).toEqual(["part", "prologue", "chapter", "part", "chapter"]);
    const stats = manuscriptStats(project.manuscript, await project.index(), project.settings);
    expect(stats.books.map((b) => [b.title, b.chapters, b.scenes])).toEqual([["The lake", 2, 3], ["The return", 1, 1]]);
    const one = manuscriptStats(node, await project.index(), project.settings);
    expect([one.scenes.length, one.words, one.books[0].words]).toEqual([1, 3, 3]);
  });

  it("goes back to one novel when one book is left", async () => {
    const fs = novel();
    const project = await Project.open(fs);
    const before = [...fs.files.keys()].filter((p) => p.startsWith("Manuscript")).sort();
    await makeSeries(project, "Series", "The lake");
    const second = await addBook(project, "The return", { chapter: "Home", scene: "Door" });
    expect(canEndSeries(project)).toBe(false);
    await project.trash(second);
    expect(canEndSeries(project)).toBe(true);
    await endSeries(project);
    expect([...fs.files.keys()].filter((p) => p.startsWith("Manuscript")).sort()).toEqual(before);
    expect([project.settings.title, project.settings.subtitle, project.settings.goals.words, project.settings.structure.books, project.settings.export.paratext.dedication]).toEqual(["The lake", "A mystery", 5000, false, "To Bruno"]);
  });

  it("puts an imported document into the last book", async () => {
    const project = await Project.open(novel());
    await makeSeries(project, "Series", "The lake");
    const second = await addBook(project, "The return", { chapter: "Home", scene: "Door" });
    await importBookInto(project, { title: "", hasParts: true, parts: [{ title: "East", chapters: [{ title: "Train", scenes: [{ title: "One", text: "Text" }] }] }] } as never);
    const book = project.node(second);
    expect(book.children.map((c) => [c.kind, c.title])).toEqual([["chapter", "Home"], ["part", "East"]]);
    // The chapters of the first book are still chapters now that parts exist.
    expect(booksOf(project.manuscript)[0].children.map((c) => c.kind)).toEqual(["prologue", "chapter"]);
  });
});

describe("a book from another project", () => {
  const other = () =>
    new MemoryFs({
      "dante.yaml": YAML("The return", "structure:\n  parts: true\ncover:\n  image: Research/Attachments/map.png\ntypes:\n  character: { name: Character, folder: People, icon: x, properties: [] }\n  ship: { name: Ship, folder: Ships, icon: s, properties: [] }\n"),
      "Manuscript/010 East/010 Port/010 Arrival.md": "---\npov: \"[[Annie]]\"\n---\n[[Bruno]] boards the [[Argo]]. ![](../../../Research/Attachments/map.png)\n",
      "Codex/People/Annie.md": "---\ntype: character\neyes: green\nage: 40\n---\nShe is older now.\n",
      "Codex/People/Bruno.md": "Another Bruno.\n",
      "Codex/Ships/Argo.md": "A ship.\n",
      "Research/Attachments/map.png": "PNG",
      "Laboratory/Ideas.md": "[[Argo]] sinks?\n",
      "Views/Board.yaml": "type: kanban\n",
    });

  it("brings the book, its cards and notes, with every link reaching what it reached", async () => {
    const project = await Project.open(novel());
    await makeSeries(project, "Series", "The lake");
    const from = await Project.open(other());
    const plan = await planJoin(project, from);
    expect(plan.books).toEqual([{ title: "The return", scenes: 1 }]);
    expect(plan.same.map((s) => [s.theirTitle, s.ourTitle])).toEqual([["Annie", "Anna"], ["Bruno", "Bruno"]]);
    expect(plan.cards).toBe(1);
    const snapshot = JSON.stringify([...(from.fs as MemoryFs).files]);
    const joined = await joinProject(project, from, new Map([["Codex/People/Annie.md", "Codex/Characters/Anna.md"]]));
    expect(JSON.stringify([...(from.fs as MemoryFs).files])).toBe(snapshot);
    expect([joined.cards, joined.merged]).toEqual([2, 1]);
    const book = booksOf(project.manuscript)[1];
    expect([book.title, book.children[0].kind, book.children[0].children[0].kind]).toEqual(["The return", "part", "chapter"]);
    expect(booksOf(project.manuscript)[0].children.map((c) => c.kind)).toEqual(["prologue", "chapter"]);
    const index = await project.index();
    const scene = `${joined.books[0]}/010 East/010 Port/010 Arrival.md`;
    expect([...index.notes.get(scene)!.links].sort()).toEqual(["Codex/Characters/Anna.md", "Codex/Characters/Bruno (The return).md", "Codex/Ships/Argo.md"]);
    expect(index.notes.get(scene)!.body).toContain("![](<Research/The return/Attachments/map.png>)");
    expect(index.notes.get("Laboratory/The return/Ideas.md")!.links).toEqual(["Codex/Ships/Argo.md"]);
    const anna = await project.fs.readText("Codex/Characters/Anna.md");
    expect(readProperties(anna)).toMatchObject({ age: 30, eyes: "green", aliases: ["Annie"] });
    expect(anna).toContain("Brave.");
    expect(anna).toContain("## The return\n\nShe is older now.");
    expect(project.settings.types.ship.folder).toBe("Ships");
    expect((await settingsOfBook(project, book)).cover.image).toBe("Research/The return/Attachments/map.png");
    // Our own links still reach our cards.
    expect(index.notes.get("Codex/Characters/Anna.md")!.links).toEqual([`${booksOf(project.manuscript)[0].path}/020 The lake/020 Letter.md`]);
  });

  it("takes each book of another series", async () => {
    const project = await Project.open(novel());
    await makeSeries(project, "Series", "The lake");
    const from = await Project.open(novel());
    await makeSeries(from, "Other", "East");
    await addBook(from, "West", { chapter: "One", scene: "Two" });
    const joined = await joinProject(project, from, new Map());
    expect(booksOf(project.manuscript).map((b) => b.title)).toEqual(["The lake", "East", "West"]);
    expect(joined.books).toHaveLength(2);
    expect((await settingsOfBook(project, booksOf(project.manuscript)[1])).export.paratext.dedication).toBe("To Bruno");
  });
});

it("reads a book's settings without borrowing from the series", async () => {
  const project = await Project.open(novel());
  const own = bookSettings(project.settings, "One", { cover: { template: "waves", palette: "nope" }, goal: "x" });
  expect([own.export.paratext.dedication, own.subtitle, own.goals.words, own.cover.template, own.cover.palette]).toEqual(["", "", 0, "waves", ""]);
});
