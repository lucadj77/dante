// The cards of the Story Bible and what ties them: a link from one card to another, in a
// property ("alleati: [[Renzo]]") or in its text. The property's name says what the tie is.

import type { NoteIndex } from "./notes";
import { findLinks, resolveAlias, resolveLink } from "./wikilinks";

export interface Relation {
  from: string;
  to: string;
  /** The properties the tie comes from; empty for a link in the text alone. */
  names: string[];
  /** Both cards point at each other with the same names. */
  mutual: boolean;
}

/** The ties among the given cards. `only` keeps those of some properties; `text` counts the links in the text too. */
export function relations(paths: string[], index: NoteIndex, only: string[] = [], text = true): Relation[] {
  const files = [...index.notes.keys()];
  const among = new Set(paths);
  const kept = new Set(only.map((n) => n.toLowerCase()));
  const resolve = (target: string, from: string) => resolveLink(target, from, files) ?? resolveAlias(target, from, files, (p) => index.notes.get(p)?.aliases ?? []);
  const found = new Map<string, Relation>();
  const add = (from: string, to: string | null, name: string) => {
    if (!to || to === from || !among.has(to)) return;
    const key = `${from}\n${to}`;
    const tie = found.get(key) ?? { from, to, names: [], mutual: false };
    if (name && !tie.names.includes(name)) tie.names.push(name);
    found.set(key, tie);
  };
  for (const path of paths) {
    const note = index.notes.get(path);
    if (!note) continue;
    for (const [name, value] of Object.entries(note.properties)) {
      if (kept.size && !kept.has(name.toLowerCase())) continue;
      for (const one of Array.isArray(value) ? value : [value]) if (typeof one === "string") for (const link of findLinks(one)) add(path, resolve(link.target, path), name);
    }
    if (text) for (const link of findLinks(note.body)) add(path, resolve(link.target, path), "");
  }
  // Two cards that point at each other for the same reason share one line; a link in the
  // text of one adds nothing to a tie the other already names.
  const out: Relation[] = [];
  for (const tie of found.values()) {
    const back = found.get(`${tie.to}\n${tie.from}`);
    if (back) {
      const same = tie.names.join("\n").toLowerCase() === back.names.join("\n").toLowerCase();
      if (same) {
        if (tie.from < tie.to) out.push({ ...tie, mutual: true });
        continue;
      }
      if (!tie.names.length) continue;
    }
    out.push(tie);
  }
  return out;
}

/** The properties of the cards that hold links to other cards, to choose which to show. */
export function relationNames(paths: string[], index: NoteIndex): string[] {
  return [...new Set(relations(paths, index, [], false).flatMap((r) => r.names))].sort((a, b) => a.localeCompare(b));
}

export interface Point {
  x: number;
  y: number;
}

/**
 * Where each card goes: tied cards near, the others apart, the same every time. Cards with
 * a place of their own, given by dragging, stay there.
 */
export function layout(paths: string[], ties: { from: string; to: string }[], fixed: Record<string, [number, number]> = {}): Map<string, Point> {
  const n = paths.length;
  const gap = 105;
  const radius = Math.max(gap, (n * gap) / (2 * Math.PI));
  const points = paths.map((path, i) => {
    const own = fixed[path];
    return own ? { x: own[0], y: own[1] } : { x: Math.cos((2 * Math.PI * i) / n) * radius, y: Math.sin((2 * Math.PI * i) / n) * radius * 0.7 };
  });
  const at = new Map(paths.map((p, i) => [p, i]));
  const edges = ties.map((t) => [at.get(t.from), at.get(t.to)]).filter((e): e is [number, number] => e[0] !== undefined && e[1] !== undefined);
  const free = paths.map((p) => !fixed[p]);
  const rounds = n > 150 ? 120 : 300;
  if (free.some(Boolean)) {
    for (let round = 0; round < rounds; round++) {
      const step = gap * 0.6 * (1 - round / rounds) + 1;
      const move = points.map(() => ({ x: 0, y: 0 }));
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          let dx = points[i].x - points[j].x;
          let dy = points[i].y - points[j].y;
          if (!dx && !dy) (dx = 0.1 * (i + 1)), (dy = 0.1);
          // Names are wide and low, so cards need more room sideways than above.
          const d2 = Math.max(1, dx * dx * 0.5 + dy * dy * 1.8);
          const push = (gap * gap) / d2;
          move[i].x += dx * push * 0.5;
          move[i].y += dy * push * 0.5;
          move[j].x -= dx * push * 0.5;
          move[j].y -= dy * push * 0.5;
        }
        // Everything is drawn a little to the middle, or untied cards would drift away.
        move[i].x -= points[i].x * 0.1;
        move[i].y -= points[i].y * 0.15;
      }
      for (const [i, j] of edges) {
        const dx = points[i].x - points[j].x;
        const dy = points[i].y - points[j].y;
        const pull = Math.sqrt(dx * dx + dy * dy) / gap / 2;
        move[i].x -= dx * pull;
        move[i].y -= dy * pull;
        move[j].x += dx * pull;
        move[j].y += dy * pull;
      }
      for (let i = 0; i < n; i++) {
        if (!free[i]) continue;
        const length = Math.sqrt(move[i].x ** 2 + move[i].y ** 2) || 1;
        points[i].x += (move[i].x / length) * Math.min(length, step);
        points[i].y += (move[i].y / length) * Math.min(length, step);
      }
    }
  }
  // Names that ended up on one another are moved apart, up or down as is nearer.
  for (let round = 0; round < 60; round++) {
    let moved = false;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const [dx, dy] = [points[i].x - points[j].x, points[i].y - points[j].y];
        if (Math.abs(dx) > 190 || Math.abs(dy) >= 48 || (!free[i] && !free[j])) continue;
        const push = ((48 - Math.abs(dy)) / 2 + 1) * (dy < 0 ? -1 : 1);
        if (free[i]) points[i].y += free[j] ? push : 2 * push;
        if (free[j]) points[j].y -= free[i] ? push : 2 * push;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return new Map(paths.map((p, i) => [p, { x: Math.round(points[i].x), y: Math.round(points[i].y) }]));
}
