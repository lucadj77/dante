import type { ProjectFs } from "./fs";
import { readProperties } from "./frontmatter";
import { parseName } from "./naming";
import { levelHeading, type LevelHeading } from "./numbering";
import { basename, isMarkdown, join, stripExt } from "./path";
import type { NovelSettings } from "./settings";
import { conflictOf } from "./conflicts";

export type ContainerKind = "book" | "part" | "chapter" | "prologue" | "epilogue";
export type NodeKind = ContainerKind | "scene" | "manuscript";

export const CONTAINER_KINDS: ContainerKind[] = ["book", "part", "chapter", "prologue", "epilogue"];

/** Folder note property: `numbered: false` leaves a chapter or part without a number. */
export const NUMBERED = "numbered";
/** Property of a scene or folder note: the title when it differs from the file name. */
export const TITLE = "title";
/** Property of a scene or folder note: what happens in it, in a few lines. */
export const SYNOPSIS = "synopsis";
/** Property of a scene or folder note: the words it should reach. */
export const GOAL = "goal";
/** Property of a gamebook paragraph: its number, as the Obsidian plugin «Librogame» writes it. */
export const GAMEBOOK_NUMBER = "numero";
/** In a gamebook, `posizione: dopo` puts a page that is not a paragraph (an epilogue, the credits) after the paragraphs. */
export const GAMEBOOK_POSITION = "posizione";
export const GAMEBOOK_AFTER = "dopo";

/** The `title` property, when it holds one. */
function ownTitle(properties: Record<string, unknown>): string | null {
  const value = properties[TITLE];
  return typeof value === "string" && value.trim() ? value.trim() : typeof value === "number" ? String(value) : null;
}

export interface ManuscriptNode {
  kind: NodeKind;
  /** Folder for containers, file for scenes. Also the node's identity. */
  path: string;
  /** File or folder name. */
  name: string;
  order: number | null;
  /** The title shown everywhere: the `title` property, or else the one in the file name. */
  title: string;
  /** The title in the file or folder name, without the number. */
  fileTitle: string;
  /** The folder note holding a container's properties, when it exists. */
  notePath: string | null;
  /** A chapter or part with `numbered: false` in its folder note: no number, and not counted. */
  unnumbered?: boolean;
  /** In a gamebook, the paragraph's number (its `numero` property). */
  number?: number;
  /** In a gamebook, a page that is not a paragraph: before or after the paragraphs. */
  position?: "before" | "after";
  children: ManuscriptNode[];
}

/** A note in a folder with the folder's own name holds the folder's properties. */
export function folderNotePath(dir: string): string {
  return join(dir, basename(dir) + ".md");
}

/** In a gamebook: the pages that go before, the paragraphs by number, the pages that go after. */
function byNumber(a: ManuscriptNode, b: ManuscriptNode): number {
  const group = (n: ManuscriptNode) => (n.number !== undefined ? 1 : n.position === "after" ? 2 : 0);
  if (group(a) !== group(b)) return group(a) - group(b);
  if (a.number !== undefined && b.number !== undefined && a.number !== b.number) return a.number - b.number;
  return a.title.localeCompare(b.title, undefined, { numeric: true });
}

function byOrder(a: ManuscriptNode, b: ManuscriptNode): number {
  if (a.order !== null && b.order !== null && a.order !== b.order) return a.order - b.order;
  if (a.order === null && b.order !== null) return 1;
  if (a.order !== null && b.order === null) return -1;
  return a.title.localeCompare(b.title);
}

function isHidden(name: string): boolean {
  return name.startsWith(".") || name.startsWith("_");
}

export async function loadManuscript(fs: ProjectFs, settings: NovelSettings): Promise<ManuscriptNode> {
  const root = settings.folders.manuscript;
  const node: ManuscriptNode = {
    kind: "manuscript",
    path: root,
    name: root,
    order: null,
    title: root,
    fileTitle: root,
    notePath: null,
    children: [],
  };
  if (await fs.exists(root)) node.children = await loadChildren(fs, root, 0, settings);
  return node;
}

async function loadChildren(fs: ProjectFs, dir: string, depth: number, settings: NovelSettings): Promise<ManuscriptNode[]> {
  const entries = await fs.list(dir);
  const gamebook = settings.gamebook.enabled;
  const note = depth === 0 ? null : folderNotePath(dir);
  const children: ManuscriptNode[] = [];
  const present = new Set(entries.map((e) => e.path));
  for (const entry of entries) {
    if (isHidden(entry.name) || entry.path === note) continue;
    // A sync service's conflict copy is not a scene of its own: it is offered for merging.
    if (!entry.isDir && conflictOf(entry.path, (p) => present.has(p))) continue;
    if (entry.isDir) {
      children.push(await loadContainer(fs, entry.path, depth + 1, settings));
    } else if (isMarkdown(entry.path)) {
      const properties = readProperties(await fs.readText(entry.path));
      if (gamebook) {
        // A paragraph's file name is its title: the number lives in its properties.
        const title = stripExt(entry.name);
        const number = properties[GAMEBOOK_NUMBER];
        const paragraph = Number.isInteger(number);
        children.push({
          kind: "scene",
          path: entry.path,
          name: entry.name,
          order: null,
          title,
          fileTitle: title,
          notePath: null,
          number: paragraph ? (number as number) : undefined,
          position: paragraph ? undefined : properties[GAMEBOOK_POSITION] === GAMEBOOK_AFTER ? "after" : "before",
          children: [],
        });
        continue;
      }
      const { order, title } = parseName(stripExt(entry.name));
      const own = ownTitle(properties);
      children.push({ kind: "scene", path: entry.path, name: entry.name, order, title: own ?? title, fileTitle: title, notePath: null, children: [] });
    }
  }
  return children.sort(gamebook ? byNumber : byOrder);
}

async function loadContainer(fs: ProjectFs, dir: string, depth: number, settings: NovelSettings): Promise<ManuscriptNode> {
  const name = basename(dir);
  const notePath = folderNotePath(dir);
  // In a series the folders at the top are the books, and each holds what a novel holds.
  const level = settings.structure.books ? depth - 1 : depth;
  let kind: ContainerKind = level === 0 ? "book" : settings.structure.parts && level === 1 ? "part" : "chapter";
  let hasNote = false;
  let unnumbered = false;
  let own: string | null = null;
  if (await fs.exists(notePath)) {
    hasNote = true;
    const properties = readProperties(await fs.readText(notePath));
    unnumbered = properties[NUMBERED] === false;
    own = ownTitle(properties);
    const declared = properties.kind;
    if (typeof declared === "string" && (CONTAINER_KINDS as string[]).includes(declared) && (declared !== "book" || level === 0)) {
      kind = declared as ContainerKind;
    }
  }
  const { order, title } = parseName(name);
  return {
    kind,
    path: dir,
    name,
    order,
    title: own ?? title,
    fileTitle: title,
    notePath: hasNote ? notePath : null,
    unnumbered,
    children: await loadChildren(fs, dir, depth, settings),
  };
}

/** Whether a chapter put right in `holder` must say it is one, or it would read as a part or a book. */
export function mustSayChapter(holder: ManuscriptNode, settings: NovelSettings): boolean {
  const { parts, books } = settings.structure;
  return holder.kind === "manuscript" ? parts || books : holder.kind === "book" && parts;
}

/** Whether `node` can go right into `holder`: in a series the top holds the books and nothing else, and a book goes nowhere else. */
export function mayHold(holder: ManuscriptNode, node: ManuscriptNode | null, settings: NovelSettings): boolean {
  if (!settings.structure.books) return true;
  return (holder.kind === "manuscript") === (node?.kind === "book");
}

/** Where a new scene goes in a book or a part: its first chapter, or itself when it has none. */
export function firstChapter(node: ManuscriptNode): ManuscriptNode {
  if (node.kind !== "manuscript" && node.kind !== "book" && node.kind !== "part") return node;
  const inner = node.children.find((c) => c.kind !== "scene");
  return inner ? firstChapter(inner) : node;
}

/** The books of a series, in order; none in a novel on its own. */
export function booksOf(root: ManuscriptNode): ManuscriptNode[] {
  return root.children.filter((c) => c.kind === "book");
}

/** The book a scene, a chapter or a part is in, or the book itself; null in a novel on its own. */
export function bookOf(root: ManuscriptNode, path: string | null): ManuscriptNode | null {
  return path ? (booksOf(root).find((b) => path === b.path || path.startsWith(b.path + "/")) ?? null) : null;
}

/** Every node of the tree, depth first, in reading order. */
export function flatten(node: ManuscriptNode): ManuscriptNode[] {
  return [node, ...node.children.flatMap(flatten)];
}

export function scenesOf(node: ManuscriptNode): ManuscriptNode[] {
  return flatten(node).filter((n) => n.kind === "scene");
}

export function findNode(root: ManuscriptNode, path: string): ManuscriptNode | null {
  return flatten(root).find((n) => n.path === path) ?? null;
}

export function parentOf(root: ManuscriptNode, path: string): ManuscriptNode | null {
  for (const node of flatten(root)) {
    if (node.children.some((c) => c.path === path)) return node;
  }
  return null;
}

/** Nearest ancestor (or the node itself) of the given kinds. */
export function enclosing(root: ManuscriptNode, path: string, kinds: NodeKind[]): ManuscriptNode | null {
  let node = findNode(root, path);
  while (node && !kinds.includes(node.kind)) node = parentOf(root, node.path);
  return node;
}

export type HeadingInfo = LevelHeading;

/**
 * Heading of each part and chapter. Prologues and epilogues are not numbered and show
 * only their title. `titleOf` can replace a working title, as the export does with
 * published titles.
 */
export function headingInfo(
  root: ManuscriptNode,
  settings: NovelSettings,
  titleOf: (node: ManuscriptNode) => string = (node) => node.title,
): Map<string, HeadingInfo> {
  const out = new Map<string, HeadingInfo>();
  let part = 0;
  let chapter = 0;
  const numbered = (node: ManuscriptNode, level: NovelSettings["structure"]["part"], n: number) => {
    // "Parte prima": parts are feminine in Italian.
    out.set(node.path, levelHeading(level, n, titleOf(node), settings.language, level === settings.structure.part));
  };
  const visit = (node: ManuscriptNode) => {
    for (const child of node.children) {
      if ((child.kind === "part" || child.kind === "chapter") && child.unnumbered) {
        // Shown like a prologue: the title alone, and the count goes on without it.
        out.set(child.path, { text: titleOf(child), number: "", title: titleOf(child) });
      } else if (child.kind === "book") {
        // Each book of a series counts its parts and chapters from the start.
        part = 0;
        chapter = 0;
        out.set(child.path, { text: titleOf(child), number: "", title: titleOf(child) });
      } else if (child.kind === "part") {
        part++;
        if (settings.structure.chapter.restartEachPart) chapter = 0;
        numbered(child, settings.structure.part, part);
      } else if (child.kind === "chapter") {
        chapter++;
        numbered(child, settings.structure.chapter, chapter);
      } else if (child.kind === "prologue" || child.kind === "epilogue") {
        out.set(child.path, { text: titleOf(child), number: "", title: titleOf(child) });
      }
      visit(child);
    }
  };
  visit(root);
  return out;
}

/** Displayed heading of each part and chapter, such as "Chapter 3: The letter". */
export function headings(root: ManuscriptNode, settings: NovelSettings): Map<string, string> {
  return new Map([...headingInfo(root, settings)].map(([path, info]) => [path, info.text]));
}
