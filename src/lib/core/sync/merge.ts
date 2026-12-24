// Merging two versions of a text that both started from the same one (the base), line by
// line: what only one side changed is taken from that side; where both changed the same
// lines differently, the merge fails and the caller keeps a conflict copy instead.

/** For each line of `a`, the line of `b` it is kept as, from their longest common sequence. */
function matches(a: string[], b: string[]): (number | undefined)[] {
  const n = a.length;
  const m = b.length;
  const table = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const result: (number | undefined)[] = new Array(n);
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      result[i++] = j++;
    } else if (table[i + 1][j] >= table[i][j + 1]) i++;
    else j++;
  }
  return result;
}

function same(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((line, i) => line === b[i]);
}

/** The merged text, or null when both sides changed the same place differently. */
export function merge3(base: string, mine: string, theirs: string): string | null {
  if (mine === theirs || theirs === base) return mine;
  if (mine === base) return theirs;
  const b = base.split("\n");
  const x = mine.split("\n");
  const y = theirs.split("\n");
  const toX = matches(b, x);
  const toY = matches(b, y);
  const out: string[] = [];
  let i = 0;
  let jx = 0;
  let jy = 0;
  for (;;) {
    // The next base line kept on both sides closes the chunk that changed.
    let k = i;
    while (k < b.length && (toX[k] === undefined || toY[k] === undefined)) k++;
    const endX = k < b.length ? toX[k]! : x.length;
    const endY = k < b.length ? toY[k]! : y.length;
    const chunkB = b.slice(i, k);
    const chunkX = x.slice(jx, endX);
    const chunkY = y.slice(jy, endY);
    if (same(chunkX, chunkB)) out.push(...chunkY);
    else if (same(chunkY, chunkB) || same(chunkX, chunkY)) out.push(...chunkX);
    else return null;
    if (k >= b.length) break;
    out.push(b[k]);
    i = k + 1;
    jx = endX + 1;
    jy = endY + 1;
  }
  return out.join("\n");
}

const COUNTS = ["added", "removed", "charactersAdded", "charactersRemoved", "minutes"] as const;

/**
 * Two versions of a person's writing log (.dante/sessions), from two devices: for each day
 * the counts are what this device added plus what the other added since the base.
 */
export function mergeLogs(base: string, mine: string, theirs: string): string | null {
  const parse = (text: string) => {
    try {
      const value = JSON.parse(text);
      return value && typeof value === "object" && value.days && typeof value.days === "object" ? value : null;
    } catch {
      return null;
    }
  };
  const b = parse(base) ?? { days: {} };
  const x = parse(mine);
  const y = parse(theirs);
  if (!x || !y) return null;
  const days: Record<string, Record<string, number>> = {};
  for (const day of new Set([...Object.keys(x.days), ...Object.keys(y.days)])) {
    const merged: Record<string, number> = {};
    for (const key of COUNTS) {
      const before = Number(b.days[day]?.[key]) || 0;
      const a = x.days[day]?.[key];
      const c = y.days[day]?.[key];
      if (a === undefined && c === undefined) continue;
      merged[key] = Math.max(0, (Number(a ?? before) || 0) + (Number(c ?? before) || 0) - before);
    }
    days[day] = merged;
  }
  return JSON.stringify({ ...x, days }, null, 2) + "\n";
}
