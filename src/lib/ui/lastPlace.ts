// Where the writer was in each novel, kept on this computer: the item picked in the
// manuscript and how much of it was on screen (a scene, its chapter, the whole novel). A novel
// opened again starts there instead of at its first scene. It is not written in the project:
// a co-author has a place of their own.

const KEY = "dante.last-places";
/** Novels remembered; the one opened longest ago is forgotten first. */
const MAX = 30;

export const LEVELS = ["scene", "chapter", "part", "novel"] as const;
export type Level = (typeof LEVELS)[number];

export interface LastPlace {
  /** Path of the scene, chapter or part, in the project. */
  selected: string;
  level: Level;
}

type Stored = Record<string, LastPlace & { at: number }>;

function load(): Stored {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  } catch {
    return {};
  }
}

/** The place kept for the project named `key` (see projectKey), if any. */
export function lastPlace(key: string): LastPlace | null {
  const place = load()[key];
  if (!place || typeof place.selected !== "string" || !LEVELS.includes(place.level)) return null;
  return { selected: place.selected, level: place.level };
}

export function rememberPlace(key: string, place: LastPlace, now = Date.now()) {
  try {
    const all = load();
    all[key] = { ...place, at: now };
    const kept = Object.entries(all)
      .sort(([, a], [, b]) => (b.at ?? 0) - (a.at ?? 0))
      .slice(0, MAX);
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(kept)));
  } catch {
    // Not remembered: the novel opens at its first scene.
  }
}
