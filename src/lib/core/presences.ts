// Who and what is where: the cards of the Story Bible against the scenes, chapters or
// parts of the novel. A card is present in a scene that names it, as the statistics count
// names, or that links to it from a property, such as the point of view.

import { headings, type ManuscriptNode } from "./manuscript";
import type { NoteIndex } from "./notes";
import type { PresenceLevel } from "./presenceLevels";
import type { NovelSettings } from "./settings";
import { bible, type ManuscriptStats } from "./statistics";

export interface PresenceColumn {
  path: string;
  title: string;
  /** The chapter or part a scene or chapter is in; "" when none. */
  within: string;
}

export interface Presence {
  /** Times the card's name or aliases are in the text. */
  count: number;
  /** A scene links to the card from a property or its text, named or not. */
  linked: boolean;
  /** Scenes with the card, in reading order; the first is the one to open. */
  scenes: string[];
  /** The first of the card's names found, to show it in the scene. */
  name: string;
}

export interface Presences {
  columns: PresenceColumn[];
  /** For each card, by its path: what is in each column, null when it is not there. */
  cells: Map<string, (Presence | null)[]>;
  /** For each card, how many scenes it is in. */
  totals: Map<string, number>;
}

export function presences(stats: ManuscriptStats, manuscript: ManuscriptNode, index: NoteIndex, settings: NovelSettings, level: PresenceLevel): Presences {
  const titles = headings(manuscript, settings);
  const label = (path: string, title: string) => (titles.get(path) ?? title).replace(/\n/g, " · ");
  const name = new Map<string, string>([...stats.chapters, ...stats.parts, ...stats.books].map((x) => [x.path, x.title]));
  const columns: PresenceColumn[] = [];
  const at = new Map<string, number>();
  // A chapter outside the parts, such as a prologue, stands for itself among the parts;
  // a scene outside the chapters does too.
  for (const scene of stats.scenes) {
    const path = level === "scene" ? scene.path : level === "chapter" ? scene.chapter || scene.path : (level === "book" && scene.book) || scene.part || scene.chapter || scene.path;
    if (!at.has(path)) {
      at.set(path, columns.length);
      columns.push({
        path,
        title: path === scene.path ? scene.title : (name.get(path) ?? label(path, path)),
        within: level === "scene" ? (name.get(scene.chapter || scene.part || scene.book) ?? "") : level === "chapter" ? (name.get(scene.part || scene.book) ?? "") : level === "part" ? (name.get(scene.book) ?? "") : "",
      });
    }
    at.set(scene.path, at.get(path)!);
  }
  const cells = new Map<string, (Presence | null)[]>();
  const totals = new Map<string, number>();
  for (const { note, pattern } of bible(index, settings)) {
    const row: (Presence | null)[] = columns.map(() => null);
    let total = 0;
    for (const scene of stats.scenes) {
      const found = [...scene.text.matchAll(pattern)];
      const linked = index.notes.get(scene.path)?.links.includes(note.path) ?? false;
      if (!found.length && !linked) continue;
      total++;
      const i = at.get(scene.path)!;
      const cell = (row[i] ??= { count: 0, linked: false, scenes: [], name: "" });
      cell.count += found.length;
      cell.linked ||= linked;
      if (!cell.name && found.length) {
        // The scene that names the card is the better one to open.
        cell.name = found[0][0].slice(found[0][1].length);
        cell.scenes.unshift(scene.path);
      } else cell.scenes.push(scene.path);
    }
    cells.set(note.path, row);
    totals.set(note.path, total);
  }
  return { columns, cells, totals };
}
