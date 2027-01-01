// The cards of the Story Bible and what ties them: a link from one card to another, in a
// property ("alleati: [[Renzo]]") or in its text. The property's name says what the tie is.

import type { NoteIndex } from "./notes";
import { findLinks, readableLinks, resolveAlias, resolveLink } from "./wikilinks";

/** What ties two cards: one line, whatever the number of ties. */
export interface Relation {
  from: string;
  to: string;
  /** What the first is to the second: the properties of the first card alone. */
  names: string[];
  /** What the second is to the first. */
  back: string[];
  /** Ties with the same name on both cards. */
  both: string[];
  /** The cards that name the other in their text. */
  text: string[];
}

/** The card a link leads to, by its name or one of its other names. */
function resolver(index: NoteIndex) {
  const files = [...index.notes.keys()];
  return (target: string, from: string) => resolveLink(target, from, files) ?? resolveAlias(target, from, files, (p) => index.notes.get(p)?.aliases ?? []);
}

/** The ties among the given cards. `only` keeps those of some properties; `text` counts the links in the text too. */
export function relations(paths: string[], index: NoteIndex, only: string[] = [], text = true): Relation[] {
  const among = new Set(paths);
  const kept = new Set(only.map((n) => n.toLowerCase()));
  const resolve = resolver(index);
  const found = new Map<string, Relation>();
  const add = (from: string, to: string | null, name: string) => {
    if (!to || to === from || !among.has(to)) return;
    const turned = found.has(`${to}\n${from}`);
    const key = turned ? `${to}\n${from}` : `${from}\n${to}`;
    const tie = found.get(key) ?? { from, to, names: [], back: [], both: [], text: [] };
    const list = name ? (turned ? tie.back : tie.names) : tie.text;
    if (!list.includes(name || from)) list.push(name || from);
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
  return [...found.values()].map((tie) => {
    const has = (list: string[], name: string) => list.some((n) => n.toLowerCase() === name.toLowerCase());
    const both = tie.names.filter((n) => has(tie.back, n));
    const names = tie.names.filter((n) => !has(both, n));
    const back = tie.back.filter((n) => !has(both, n));
    // A tie written on the second card alone starts from there.
    if (back.length && !names.length) return { ...tie, from: tie.to, to: tie.from, names: back, back: [], both };
    return { ...tie, names, back, both };
  });
}

/** The properties of the cards that hold links to other cards, to choose which to show. */
export function relationNames(paths: string[], index: NoteIndex): string[] {
  const all = new Map(relations(paths, index, [], false).flatMap((r) => [...r.names, ...r.back, ...r.both]).map((n) => [n.toLowerCase(), n]));
  return [...all.values()].sort((a, b) => a.localeCompare(b));
}

/**
 * A property's value without its links to a card: undefined when nothing else is left. A
 * link among other words leaves them, with the card's name.
 */
export function withoutLink(value: unknown, from: string, to: string, index: NoteIndex): unknown {
  const resolve = resolver(index);
  const left = (Array.isArray(value) ? value : [value]).flatMap((one) => {
    if (typeof one !== "string") return [one];
    const links = findLinks(one).filter((l) => resolve(l.target, from) === to);
    if (!links.length) return [one];
    let text = one;
    for (const l of links.reverse()) text = text.slice(0, l.start) + readableLinks(text.slice(l.start, l.end)) + text.slice(l.end);
    return links.length === 1 && links[0].start === 0 && links[0].end === one.trim().length ? [] : [text];
  });
  if (!left.length) return undefined;
  return Array.isArray(value) ? left : left[0];
}

/** Cards with the same value in a property, such as a family. */
export interface Circle {
  name: string;
  /** The value as it is written on the cards. */
  value: string;
  paths: string[];
}

/** The groups a property makes of the cards, in alphabetical order; a card with a list is in more than one. */
export function circles(paths: string[], index: NoteIndex, property: string): Circle[] {
  if (!property) return [];
  const out = new Map<string, Circle>();
  for (const path of paths) {
    const value = Object.entries(index.notes.get(path)?.properties ?? {}).find(([k]) => k.toLowerCase() === property.toLowerCase())?.[1];
    for (const one of Array.isArray(value) ? value : [value]) {
      if (typeof one !== "string" && typeof one !== "number") continue;
      const name = readableLinks(String(one)).trim();
      if (!name) continue;
      const circle = out.get(name.toLowerCase()) ?? { name, value: String(one), paths: [] };
      if (!circle.paths.includes(path)) circle.paths.push(path);
      out.set(name.toLowerCase(), circle);
    }
  }
  return [...out.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** The corners of the smallest shape around some points, in order. */
export function hull(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  if (sorted.length < 3) return sorted;
  const turn = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const side = (list: Point[]) => {
    const out: Point[] = [];
    for (const p of list) {
      while (out.length > 1 && turn(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop();
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return [...side(sorted), ...side([...sorted].reverse())];
}

export interface Point {
  x: number;
  y: number;
}

/**
 * Where each card goes: tied cards near, the others apart, the same every time. Cards with
 * a place of their own, given by dragging, stay there. The cards of a group keep together,
 * and the others out of their midst. `gap` is the room between tied cards: more where
 * something is written on the lines.
 */
export function layout(paths: string[], ties: { from: string; to: string }[], fixed: Record<string, [number, number]> = {}, groups: string[][] = [], gap = 105): Map<string, Point> {
  const n = paths.length;
  const radius = Math.max(gap, (n * gap) / (2 * Math.PI));
  const points = paths.map((path, i) => {
    const own = fixed[path];
    return own ? { x: own[0], y: own[1] } : { x: Math.cos((2 * Math.PI * i) / n) * radius, y: Math.sin((2 * Math.PI * i) / n) * radius * 0.7 };
  });
  const at = new Map(paths.map((p, i) => [p, i]));
  const edges = ties.map((t) => [at.get(t.from), at.get(t.to)]).filter((e): e is [number, number] => e[0] !== undefined && e[1] !== undefined);
  const free = paths.map((p) => !fixed[p]);
  const sets = groups.map((g) => new Set(g.map((p) => at.get(p)).filter((i): i is number => i !== undefined))).filter((g) => g.size > 1);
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
      for (const set of sets) {
        const center = { x: 0, y: 0 };
        for (const i of set) (center.x += points[i].x / set.size), (center.y += points[i].y / set.size);
        const room = gap * Math.sqrt(set.size);
        for (let i = 0; i < n; i++) {
          const dx = points[i].x - center.x;
          const dy = points[i].y - center.y;
          if (set.has(i)) {
            move[i].x -= dx * 0.4;
            move[i].y -= dy * 0.4;
            continue;
          }
          const far = Math.sqrt(dx * dx + dy * dy) || 1;
          if (far < room * 1.6) {
            move[i].x += (dx / far) * (room * 1.6 - far) * 1.5;
            move[i].y += (dy / far) * (room * 1.6 - far) * 1.5;
          }
        }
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
  const apart = gap > 105 ? 84 : 48;
  for (let round = 0; round < 60; round++) {
    let moved = false;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const [dx, dy] = [points[i].x - points[j].x, points[i].y - points[j].y];
        if (Math.abs(dx) > 190 || Math.abs(dy) >= apart || (!free[i] && !free[j])) continue;
        const push = ((apart - Math.abs(dy)) / 2 + 1) * (dy < 0 ? -1 : 1);
        if (free[i]) points[i].y += free[j] ? push : 2 * push;
        if (free[j]) points[j].y -= free[i] ? push : 2 * push;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return new Map(paths.map((p, i) => [p, { x: Math.round(points[i].x), y: Math.round(points[i].y) }]));
}
