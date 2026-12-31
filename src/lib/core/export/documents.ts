// Two documents beside the novel, made from what the project already knows: the outline
// (chapters and scenes with synopsis, stage and length) and the Story Bible (its cards by
// type, with their properties and text). Each is a Book, so every export format writes it.

import { extractAlignments } from "../alignment";
import { expandEmbeds } from "../embeds";
import { splitNote } from "../frontmatter";
import { headingInfo, SYNOPSIS, type ManuscriptNode } from "../manuscript";
import { noteTitle, noteType } from "../notes";
import { isWithin } from "../path";
import type { Project } from "../project";
import { byline, projectStatus, type NovelSettings, type ParatextSettings } from "../settings";
import { sceneSize } from "../statistics";
import { applyTypography } from "../typography";
import { applyFootnotes, cleanSource, countCharacters, countWords, markdownToBlocks, takeFootnotes, takeImages, type Block, type Book, type BookEntry, type BookScene, type ImageConverter, type Run } from "./book";

const NO_PARATEXT: ParatextSettings = { dedication: "", epigraph: "", epigraphSource: "", authorNote: "", acknowledgements: "", colophon: "" };

const text = (value: unknown): string =>
  (Array.isArray(value) ? value.map(text).filter(Boolean).join(", ") : value === undefined || value === null ? "" : String(value))
    // A link to a note reads as the note's name.
    .replace(/\[\[([^\]|]*)(?:\|([^\]]*))?\]\]/g, (_, target: string, alias?: string) => alias ?? target.split("/").pop()!.replace(/\.md$/, ""))
    .trim();

function shell(settings: NovelSettings, subtitle: string, entries: BookEntry[]): Book {
  const blocks = entries.flatMap((e) => e.scenes.flatMap((s) => s.blocks));
  return {
    title: settings.title,
    subtitle,
    author: byline(settings.authors, settings.language),
    authors: settings.authors,
    language: settings.language,
    paratext: NO_PARATEXT,
    entries,
    words: countWords(blocks),
    characters: countCharacters(blocks),
  };
}

export interface OutlineLabels {
  /** What the document is, under the novel's title: "Scaletta". */
  title: string;
  /** Written where a scene has no synopsis. */
  noSynopsis: string;
  /** The length of a scene or chapter, in the unit the project measures in. */
  length: (words: number, characters: number) => string;
}

/** The outline: each chapter with its scenes, and of each scene the synopsis, the stage and the length. */
export async function buildOutline(project: Project, labels: OutlineLabels, options: { root?: ManuscriptNode; settings?: NovelSettings } = {}): Promise<Book> {
  const settings = options.settings ?? project.settings;
  const typeset = (s: string) => applyTypography(s, settings.export.typography);
  const heads = headingInfo(project.manuscript, settings, (node) => typeset(node.title));
  const status = projectStatus(settings).name;
  const index = await project.index();
  const entries: BookEntry[] = [];
  const plain = (s: string, style: Partial<Run> = {}): Block => ({ type: "paragraph", runs: [{ text: typeset(s), ...style }] });

  const sceneOf = (node: ManuscriptNode): { scene: BookScene; words: number; characters: number } => {
    const note = index.notes.get(node.path);
    const body = note?.body ?? "";
    const words = sceneSize(body, "words");
    const characters = sceneSize(body, "characters");
    const synopsis = text(note?.properties[SYNOPSIS]);
    const stage = text(note?.properties[status]);
    const facts = [stage, labels.length(words, characters)].filter(Boolean).join(" · ");
    return { scene: { heading: typeset(node.title), blocks: [synopsis ? plain(synopsis) : plain(labels.noSynopsis, { italic: true }), plain(facts, { italic: true })] }, words, characters };
  };
  const visit = (node: ManuscriptNode, loose: BookEntry | null) => {
    for (const child of node.children) {
      if (child.kind === "scene") {
        if (!loose) entries.push((loose = { kind: "loose", heading: "", scenes: [] }));
        loose.scenes.push(sceneOf(child).scene);
        continue;
      }
      loose = null;
      const heading = heads.get(child.path)?.text ?? typeset(child.title);
      if (child.kind === "part" || child.kind === "book") {
        entries.push({ kind: "part", heading, scenes: [] });
        visit(child, null);
        continue;
      }
      const entry: BookEntry = { kind: child.kind === "manuscript" ? "chapter" : child.kind, heading, scenes: [] };
      let words = 0;
      let characters = 0;
      const collect = (inside: ManuscriptNode) => {
        for (const n of inside.children) {
          if (n.kind !== "scene") {
            collect(n);
            continue;
          }
          const made = sceneOf(n);
          entry.scenes.push(made.scene);
          words += made.words;
          characters += made.characters;
        }
      };
      collect(child);
      // What the chapter is about, from its own note, and how long it is.
      const about = child.notePath ? text(index.notes.get(child.notePath)?.properties[SYNOPSIS]) : "";
      entry.scenes.unshift({ heading: "", blocks: [...(about ? [plain(about)] : []), plain(labels.length(words, characters), { italic: true })] });
      entries.push(entry);
    }
  };
  visit(options.root ?? project.manuscript, null);
  return shell(settings, labels.title, entries);
}

/** The Story Bible: its cards by type, each with its properties and its text. */
export async function buildBible(project: Project, labels: { title: string }, options: { convert?: ImageConverter } = {}): Promise<Book> {
  const { settings } = project;
  const typeset = (s: string) => applyTypography(s, settings.export.typography);
  const index = await project.index();
  const byType = new Map<string, string[]>();
  for (const note of index.notes.values()) {
    if (isWithin(note.path, settings.folders.manuscript) || isWithin(note.path, settings.folders.templates)) continue;
    const type = noteType(note.path, note.properties, settings);
    if (!type) continue;
    byType.set(type, [...(byType.get(type) ?? []), note.path]);
  }
  // The types in the order of the settings, then any other the notes declare.
  const order = [...Object.keys(settings.types).filter((id) => byType.has(id)), ...[...byType.keys()].filter((id) => !(id in settings.types)).sort()];
  const entries: BookEntry[] = [];
  for (const id of order) {
    const type = settings.types[id];
    const entry: BookEntry = { kind: "chapter", heading: typeset(type?.folder || type?.name || id), scenes: [] };
    for (const path of byType.get(id)!.sort((a, b) => noteTitle(a).localeCompare(noteTitle(b), settings.language))) {
      const note = index.notes.get(path)!;
      const blocks: Block[] = [];
      for (const [name, value] of Object.entries(note.properties)) {
        const said = text(value);
        if (name === "type" || !said) continue;
        blocks.push({ type: "item", marker: "•", level: 0, runs: [{ text: `${name}: `, bold: true }, { text: typeset(said) }] });
      }
      const written = splitNote(await project.fs.readText(path)).body;
      const source = await expandEmbeds(written, path, project.files, (p) => project.fs.readText(p));
      const { body, images } = await takeImages(project, path, source, options.convert);
      for (const image of images) image.alt = typeset(image.alt);
      const noted = takeFootnotes(cleanSource(body, "accept"));
      const { text: clean, aligns } = extractAlignments(noted.body);
      blocks.push(...applyFootnotes(markdownToBlocks(typeset(clean), aligns, images), noted.notes.map(typeset)));
      entry.scenes.push({ heading: typeset(noteTitle(path)), blocks });
    }
    entries.push(entry);
  }
  return shell(settings, labels.title, entries);
}
