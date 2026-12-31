// Keeps a project's folder and its copy on Drive the same. Each run compares three things
// for every file: what is on this device, what is on Drive, and what both had at the end of
// the last run (the registry in .dante/sync.json, with a copy of each text in
// .dante/sync/base). Only one side changed: that side wins. Both changed: a text is merged
// line by line when the changes do not touch; otherwise this device's version stays and
// Drive's becomes a conflict copy beside it, which Dante already shows and can merge.
//
//   .dante/sync.json   { "version": 1, "files": { "Manuscript/010 Arrival.md": { "id": "1AbC…", "md5": "9e10…" } } }
//
// Where the system tells the size and modification time of the files, the registry also keeps
// them with each file's checksum ("seen"): a file still as it was is not read again.
//
// Files deleted on one side go on the other side to the trash: Dante's here, Drive's there.
// Of Dante's own data only the writing logs are synced: the same person writing on the
// phone and on the computer has one log, and the two are added up.

import type { ProjectFs } from "../fs";
import { basename, dirname, extname, join, stripExt } from "../path";
import { TRASH, noteTrashed } from "../trash";
import { md5 } from "./md5";
import { SESSIONS_DIR } from "../sessions";
import { merge3, mergeLogs } from "./merge";
import type { Remote, RemoteFile } from "./remote";

export const SYNC_STATE = ".dante/sync.json";
export const SYNC_BASE = ".dante/sync/base";

/** Folders that are not synced: Dante's own data, the trash, exports and other programs'. */
const SKIPPED = [".dante", ".git", ".obsidian", TRASH, "node_modules", "export"];
/** The one folder of Dante's data that is synced: the writing logs, which count goals. */
const SYNCED_DATA = SESSIONS_DIR + "/";

function isSynced(path: string): boolean {
  return path.startsWith(SYNCED_DATA) ? !path.slice(SYNCED_DATA.length).includes("/") : !SKIPPED.includes(path.split("/")[0]);
}

function isLog(path: string): boolean {
  return path.startsWith(SYNCED_DATA) && path.endsWith(".json");
}
/** Files whose base copy is kept, so that both sides' changes can be merged. */
const MERGEABLE = [".md", ".yaml", ".yml", ".txt"];
const TEXT = [...MERGEABLE, ".json", ".csv", ".css"];

interface SyncRecord {
  id: string;
  md5: string;
}

interface SyncState {
  version: 1;
  files: Record<string, SyncRecord>;
  /** The project's folder in DanteSync, chosen at the first sync. */
  folder?: string;
  /** The files as they were read last here: their signature (see ProjectFs) and checksum. */
  seen?: Record<string, { sig: string; md5: string }>;
  /** When the last sync ended, as an ISO date. */
  last?: string;
  /** When this device last made (or found) a backup on Drive, as an ISO date. */
  backup?: string;
}

/** The project's folder on Drive and the time of the last sync, if it was synced before. */
export async function syncInfo(fs: ProjectFs): Promise<{ folder?: string; last?: string; backup?: string }> {
  const state = await readState(fs);
  return { folder: state.folder, last: state.last, backup: state.backup };
}

/** Notes the time of the last backup of the project on Drive. */
export async function setLastBackup(fs: ProjectFs, date: string): Promise<void> {
  const state = await readState(fs);
  state.backup = date;
  await fs.writeText(SYNC_STATE, JSON.stringify(state, null, 2) + "\n");
}

/** Forgets that the project is synced, as for a backup brought back as a project of its own. */
export async function dropSync(fs: ProjectFs): Promise<void> {
  if (await fs.exists(SYNC_STATE)) await fs.remove(SYNC_STATE);
  if (await fs.exists(SYNC_BASE)) await fs.remove(SYNC_BASE);
}

/**
 * Forgets what was synced, keeping the folder's name: the next sync sends this device's copy
 * as new, as when the folder on Drive was emptied on purpose.
 */
export async function restartSync(fs: ProjectFs): Promise<void> {
  const state = await readState(fs);
  await fs.writeText(SYNC_STATE, JSON.stringify({ version: 1, files: {}, folder: state.folder }, null, 2) + "\n");
  if (await fs.exists(SYNC_BASE)) await fs.remove(SYNC_BASE);
}

/** Links the project to a folder in DanteSync, before its first sync. */
export async function setSyncFolder(fs: ProjectFs, folder: string): Promise<void> {
  const state = await readState(fs);
  state.folder = folder;
  await fs.mkdir(".dante");
  await fs.writeText(SYNC_STATE, JSON.stringify(state, null, 2) + "\n");
}

/** How many files are sent or fetched at the same time. */
const PARALLEL = 6;

export interface SyncOptions {
  /** The name of this device, in the names of conflict copies. */
  device: string;
  /** Today, as YYYY-MM-DD. */
  date: string;
  lang: "it" | "en";
  /** Called as files are compared, sent and fetched: how many of how many are done. */
  onProgress?: (done: number, total: number) => void;
}

export interface SyncReport {
  uploaded: string[];
  downloaded: string[];
  /** Moved to the trash here, because they were deleted on Drive. */
  trashedHere: string[];
  /** Removed from Drive, because they were deleted here. */
  removedThere: string[];
  renamed: { from: string; to: string }[];
  /** Changed on both sides and merged. */
  merged: string[];
  /** The conflict copies made, with Drive's version. */
  conflicts: string[];
  /** Written here while the sync ran: left as they are, for the next sync to compare again. */
  postponed: string[];
}

export class SyncRefusedError extends Error {}

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });

function isText(path: string): boolean {
  return TEXT.includes(extname(path).toLowerCase());
}

function isMergeable(path: string): boolean {
  return isLog(path) || MERGEABLE.includes(extname(path).toLowerCase());
}

function decode(bytes: Uint8Array): string | null {
  try {
    return decoder.decode(bytes);
  } catch {
    return null;
  }
}

/** The name of the copy that keeps Drive's version, one Dante recognizes as a conflict. */
export function conflictCopyName(path: string, options: SyncOptions, taken: (path: string) => boolean): string {
  const ext = extname(path);
  const stem = stripExt(path);
  const label = options.lang === "it" ? `copia in conflitto di ${options.device} ${options.date}` : `${options.device}'s conflicted copy ${options.date}`;
  let candidate = `${stem} (${label})${ext}`;
  for (let n = 2; taken(candidate); n++) candidate = `${stem} (${label} (${n}))${ext}`;
  return candidate;
}

async function readState(fs: ProjectFs): Promise<SyncState> {
  try {
    const parsed = JSON.parse(await fs.readText(SYNC_STATE));
    if (parsed?.version === 1 && parsed.files && typeof parsed.files === "object") return parsed;
  } catch {
    // No sync yet, or a registry that cannot be read: every file counts as new.
  }
  return { version: 1, files: {} };
}

async function listLocal(fs: ProjectFs, dir = "", out: string[] = []): Promise<string[]> {
  for (const entry of await fs.list(dir)) {
    if (entry.isDir) {
      if (dir === "" && SKIPPED.includes(entry.name)) continue;
      await listLocal(fs, entry.path, out);
    } else out.push(entry.path);
  }
  return out;
}

async function write(fs: ProjectFs, path: string, bytes: Uint8Array): Promise<void> {
  const text = isText(path) ? decode(bytes) : null;
  if (text !== null) await fs.writeText(path, text);
  else await fs.writeBytes(path, bytes);
}

/** Moves a file to Dante's trash, noting where it was, so it can be put back. */
async function trash(fs: ProjectFs, path: string): Promise<void> {
  const ext = extname(path);
  const stem = stripExt(basename(path));
  let target = join(TRASH, basename(path));
  for (let n = 2; await fs.exists(target); n++) target = join(TRASH, `${stem} ${n}${ext}`);
  await fs.mkdir(TRASH);
  await fs.rename(path, target);
  await noteTrashed(fs, target, path);
}

/** Brings this device and Drive to the same files, and says what it did. */
export async function syncProject(fs: ProjectFs, remote: Remote, options: SyncOptions): Promise<SyncReport> {
  const report: SyncReport = { uploaded: [], downloaded: [], trashedHere: [], removedThere: [], renamed: [], merged: [], conflicts: [], postponed: [] };
  const state = await readState(fs);
  const remoteFiles = (await remote.list()).filter((f) => isSynced(f.path));
  // Drive answering with nothing for a project synced before is more likely an error than
  // a project emptied on purpose: deleting every file here would be the wrong guess.
  if (remoteFiles.length === 0 && Object.keys(state.files).length > 0) {
    throw new SyncRefusedError("Drive lists no files for a project synced before");
  }

  const local = new Map<string, string>();
  const bytesOf = new Map<string, Uint8Array>();
  // Taken before the files are read: one that changes in between has an older signature
  // noted here, so the next sync reads it again.
  let signatures: Map<string, string> | null = null;
  try {
    signatures = (await fs.signatures?.(SKIPPED.filter((name) => name !== ".dante"))) ?? null;
  } catch {
    // Without them every file is read.
  }
  const seen: NonNullable<SyncState["seen"]> = {};
  const logs = (await fs.exists(SESSIONS_DIR)) ? (await fs.list(SESSIONS_DIR)).filter((e) => !e.isDir).map((e) => e.path) : [];
  for (const path of [...(await listLocal(fs)), ...logs]) {
    const sig = signatures?.get(path);
    const before = state.seen?.[path];
    let sum: string;
    if (sig !== undefined && before?.sig === sig) sum = before.md5;
    else {
      const bytes = await fs.readBytes(path);
      bytesOf.set(path, bytes);
      sum = md5(bytes);
    }
    local.set(path, sum);
    if (sig !== undefined) seen[path] = { sig, md5: sum };
  }
  /** What a file holds, read now if it did not need reading to be compared. */
  const contentOf = async (path: string) => bytesOf.get(path) ?? (await fs.readBytes(path));
  const there = new Map<string, RemoteFile>(remoteFiles.map((f) => [f.path, f]));
  const byId = new Map<string, RemoteFile>(remoteFiles.map((f) => [f.id, f]));

  const baseText = async (path: string) => {
    try {
      return await fs.readText(join(SYNC_BASE, path));
    } catch {
      return null;
    }
  };
  const settle = async (path: string, file: RemoteFile, bytes: Uint8Array) => {
    state.files[path] = { id: file.id, md5: file.md5 };
    if (isMergeable(path)) {
      const text = decode(bytes);
      if (text !== null) await fs.writeText(join(SYNC_BASE, path), text);
    }
  };
  // The files were read when the sync started, and sending and fetching takes a while: what
  // was typed and saved meanwhile must not be covered by Drive's version. Before a file here
  // is replaced or moved to the trash it is read again; if it is not as it was, it stays.
  const sameHere = async (path: string, sum: string | undefined): Promise<boolean> => {
    try {
      if (sum === undefined) return !(await fs.exists(path));
      return md5(await fs.readBytes(path)) === sum;
    } catch {
      return false;
    }
  };
  const forget = async (path: string) => {
    delete state.files[path];
    if (await fs.exists(join(SYNC_BASE, path))) await fs.remove(join(SYNC_BASE, path));
  };
  const moveRecord = async (from: string, to: string) => {
    state.files[to] = state.files[from];
    delete state.files[from];
    const base = await baseText(from);
    if (base !== null) {
      await fs.writeText(join(SYNC_BASE, to), base);
      await fs.remove(join(SYNC_BASE, from));
    }
  };

  // Renames first, so that a file renamed on one side is not sent again as a new one.
  for (const [path, record] of Object.entries({ ...state.files })) {
    const file = byId.get(record.id);
    if (!file) continue;
    if (file.path !== path && local.has(path) && !local.has(file.path)) {
      // Renamed on Drive: rename it here too.
      await fs.mkdir(dirname(file.path));
      await fs.rename(path, file.path);
      local.set(file.path, local.get(path)!);
      const bytes = bytesOf.get(path);
      if (bytes) bytesOf.set(file.path, bytes);
      local.delete(path);
      await moveRecord(path, file.path);
      report.renamed.push({ from: path, to: file.path });
    } else if (file.path === path && !local.has(path) && file.md5 === record.md5) {
      // Gone from here: if a new file here has the same content, it was renamed here.
      const to = [...local].find(([p, sum]) => sum === record.md5 && !state.files[p] && !there.has(p))?.[0];
      if (!to) continue;
      const moved = await remote.move(record.id, to);
      there.delete(path);
      there.set(to, moved);
      byId.set(moved.id, moved);
      await moveRecord(path, to);
      report.renamed.push({ from: path, to });
    }
  }

  const paths = [...new Set([...local.keys(), ...there.keys(), ...Object.keys(state.files)])].sort();
  let done = 0;
  options.onProgress?.(0, paths.length);
  const one = async (path: string): Promise<void> => {
    const mine = local.get(path);
    const theirs = there.get(path);
    const base = state.files[path]?.md5;

    if (mine !== undefined && theirs && mine === theirs.md5) {
      if (base !== mine) await settle(path, theirs, await contentOf(path));
      return;
    }
    if (mine === undefined && !theirs) {
      await forget(path);
      return;
    }
    if (mine === undefined && theirs) {
      if (base === theirs.md5) {
        // Deleted here, unchanged there.
        await remote.remove(theirs.id);
        await forget(path);
        report.removedThere.push(path);
      } else {
        const bytes = await remote.download(theirs.id);
        if (!(await sameHere(path, undefined))) {
          report.postponed.push(path);
          return;
        }
        await write(fs, path, bytes);
        await settle(path, theirs, bytes);
        report.downloaded.push(path);
      }
      return;
    }
    if (!theirs) {
      if (base === mine) {
        // Deleted there, unchanged here.
        if (!(await sameHere(path, mine))) {
          report.postponed.push(path);
          return;
        }
        await trash(fs, path);
        await forget(path);
        report.trashedHere.push(path);
      } else {
        const bytes = await contentOf(path);
        const sent = await remote.upload(path, bytes);
        await settle(path, sent, bytes);
        report.uploaded.push(path);
      }
      return;
    }
    // Both have it, with different contents.
    if (base === mine) {
      const fetched = await remote.download(theirs.id);
      if (!(await sameHere(path, mine))) {
        report.postponed.push(path);
        return;
      }
      await write(fs, path, fetched);
      await settle(path, theirs, fetched);
      report.downloaded.push(path);
      return;
    }
    const bytes = await contentOf(path);
    if (base === theirs.md5) {
      const sent = await remote.upload(path, bytes, theirs.id);
      await settle(path, sent, bytes);
      report.uploaded.push(path);
      return;
    }
    // Changed on both sides.
    const fetched = await remote.download(theirs.id);
    const before = isMergeable(path) && base !== undefined ? await baseText(path) : null;
    const myText = decode(bytes);
    const theirText = decode(fetched);
    // A writing log of the same person on two devices: the words of both are added up.
    const mergeText = isLog(path) ? mergeLogs : merge3;
    const merged = myText !== null && theirText !== null && (before !== null || isLog(path)) ? mergeText(before ?? "", myText, theirText) : null;
    if (merged !== null) {
      const mergedBytes = encoder.encode(merged);
      if (!(await sameHere(path, mine))) {
        report.postponed.push(path);
        return;
      }
      await fs.writeText(path, merged);
      const sent = await remote.upload(path, mergedBytes, theirs.id);
      await settle(path, sent, mergedBytes);
      report.merged.push(path);
      return;
    }
    const copy = conflictCopyName(path, options, (p) => local.has(p) || there.has(p));
    await write(fs, copy, fetched);
    const sentCopy = await remote.upload(copy, fetched);
    local.set(copy, sentCopy.md5);
    there.set(copy, sentCopy);
    await settle(copy, sentCopy, fetched);
    const sent = await remote.upload(path, bytes, theirs.id);
    await settle(path, sent, bytes);
    report.conflicts.push(copy);
  };
  // A few files at a time: one by one, a novel with hundreds of files takes minutes.
  let next = 0;
  const worker = async () => {
    while (next < paths.length) {
      const path = paths[next++];
      await one(path);
      options.onProgress?.(++done, paths.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(PARALLEL, paths.length) }, worker));

  if (signatures) state.seen = seen;
  else delete state.seen;
  state.last = new Date().toISOString();
  await fs.writeText(SYNC_STATE, JSON.stringify(state, null, 2) + "\n");
  return report;
}
