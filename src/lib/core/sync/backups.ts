// Backups on Drive: a copy of the project made by Drive itself (files.copy, nothing sent from
// the device), in DanteSync/Backups/<project>/<date time>. Only the last few are kept.

export type BackupEvery = "day" | "week" | "off";

export interface BackupInfo {
  id: string;
  /** "2026-12-25 18.05" */
  name: string;
  modified: string;
}

interface Folder {
  id: string;
  name: string;
  modified: string;
  props: Record<string, string>;
}

/** What the backups need of Drive; DriveClient has it, and the tests keep it in memory. */
export interface BackupDrive {
  /** The DanteSync folder. */
  root(): Promise<string>;
  folder(name: string, parent: string, kind?: string): Promise<string>;
  folders(parent: string): Promise<Folder[]>;
  createFolder(parent: string, name: string, props?: Record<string, string>): Promise<string>;
  setProps(id: string, props: Record<string, string>): Promise<void>;
  copy(id: string, parent: string, name: string): Promise<void>;
  trash(id: string): Promise<void>;
}

export const BACKUPS_FOLDER = "Backups";
const KIND = "dante";
/**
 * A backup is made with partial=1 and loses it only at the end: one cut short (the network
 * dropped, the window closed) is not taken for a whole one.
 */
const PARTIAL = "partial";
/** A partial backup older than this is not growing any more: it goes. */
const PARTIAL_MAX_AGE = 60 * 60 * 1000;

const dayNumber = (d: Date) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60_000) / 86_400_000);

/** Time for a backup: the first sync of the day (or of the week). */
export function backupDue(last: string | undefined, every: BackupEvery, now: Date): boolean {
  if (every === "off") return false;
  if (!last) return true;
  const prev = new Date(last);
  if (Number.isNaN(prev.getTime())) return true;
  const gap = dayNumber(now) - dayNumber(prev);
  return every === "day" ? gap >= 1 : gap >= 7;
}

export function backupStamp(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}.${p(d.getMinutes())}`;
}

/** The folder of a project's backups, made if `create`. */
async function projectBackups(drive: BackupDrive, project: string, create: boolean): Promise<string | null> {
  const root = await drive.root();
  const all = (await drive.folders(root)).find((f) => f.props[KIND] === "backups");
  if (!all && !create) return null;
  const allId = all?.id ?? (await drive.createFolder(root, BACKUPS_FOLDER, { [KIND]: "backups" }));
  const mine = (await drive.folders(allId)).find((f) => f.name === project);
  if (mine) return mine.id;
  return create ? drive.createFolder(allId, project) : null;
}

async function backupFolders(drive: BackupDrive, project: string): Promise<(BackupInfo & { partial: boolean })[]> {
  const dir = await projectBackups(drive, project, false);
  if (!dir) return [];
  return (await drive.folders(dir))
    .filter((f) => f.props[KIND] === "backup")
    .map(({ id, name, modified, props }) => ({ id, name, modified, partial: props[PARTIAL] === "1" }))
    .sort((a, b) => b.name.localeCompare(a.name));
}

/** The whole backups of a project, newest first. */
export async function listBackups(drive: BackupDrive, project: string): Promise<BackupInfo[]> {
  return (await backupFolders(drive, project)).filter((b) => !b.partial).map(({ id, name, modified }) => ({ id, name, modified }));
}

/**
 * Copies the project's files on Drive into a new backup, then drops the backups beyond the
 * last `keep` and the partial ones left by an earlier try. `files` are the project's files on
 * Drive, with their paths.
 */
export async function makeBackup(
  drive: BackupDrive,
  project: string,
  files: { id: string; path: string }[],
  keep: number,
  now: Date,
  progress?: (done: number, total: number) => void,
): Promise<BackupInfo> {
  const dir = (await projectBackups(drive, project, true))!;
  const existing = await backupFolders(drive, project);
  const stamp = backupStamp(now);
  let label = stamp;
  for (let i = 2; existing.some((b) => b.name === label); i++) label = `${stamp} (${i})`;
  const id = await drive.createFolder(dir, label, { [KIND]: "backup", [PARTIAL]: "1" });
  const folders = new Map<string, Promise<string>>([["", Promise.resolve(id)]]);
  const folderOf = (path: string): Promise<string> => {
    let made = folders.get(path);
    if (!made) {
      const i = path.lastIndexOf("/");
      made = folderOf(i < 0 ? "" : path.slice(0, i)).then((parent) => drive.createFolder(parent, path.slice(i + 1)));
      folders.set(path, made);
    }
    return made;
  };
  let done = 0;
  progress?.(0, files.length);
  await pool(files, 6, async (f) => {
    const i = f.path.lastIndexOf("/");
    await drive.copy(f.id, await folderOf(i < 0 ? "" : f.path.slice(0, i)), f.path.slice(i + 1));
    progress?.(++done, files.length);
  });
  await drive.setProps(id, { [PARTIAL]: "0" });
  const whole = existing.filter((b) => !b.partial);
  for (const old of whole.slice(Math.max(0, keep - 1))) await drive.trash(old.id);
  for (const b of existing) if (b.partial && now.getTime() - new Date(b.modified).getTime() > PARTIAL_MAX_AGE) await drive.trash(b.id);
  return { id, name: label, modified: now.toISOString() };
}

async function pool<T>(items: T[], size: number, job: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const worker = async () => {
    while (next < items.length) await job(items[next++]);
  };
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, worker));
}
