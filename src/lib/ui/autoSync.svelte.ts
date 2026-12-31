// The sync of the open project with Google Drive: the one started from the Google Drive window
// and the ones Dante starts by itself, as the settings of this device ask (when the project
// opens, a few seconds after a save, every so many minutes, when it closes). After a sync, the
// first of the day (or of the week) makes a backup on Drive.

import type { Project } from "$lib/core/project";
import type { ProjectFs } from "$lib/core/fs";
import { DriveClient } from "$lib/core/sync/drive";
import { backupDue, listBackups, makeBackup, type BackupInfo } from "$lib/core/sync/backups";
import { SyncRefusedError, setLastBackup, syncInfo, syncProject, type SyncReport } from "$lib/core/sync/engine";
import { NeedsSignIn, googleConnected, googleQuietToken, googleToken } from "$lib/googleAuth";
import { BrowserFs } from "$lib/browserFs";
import { TauriFs, inTauri } from "$lib/tauriFs";
import { deviceName, today } from "$lib/syncDevice";
import { app, t } from "$lib/state.svelte";
import { flushAll, unsaved } from "./documents.svelte";
import { flushSessions } from "./sessions.svelte";

export const syncStatus = $state({
  /** "sync" while files are compared and sent, "backup" while Drive copies them. */
  phase: "" as "" | "sync" | "backup",
  progress: null as [number, number] | null,
  /** The last sync Dante started by itself failed: the Google Drive window says why. */
  error: "",
  /** In the browser, Google's window needs a click: the sync waits for the Google Drive window. */
  needsTap: false,
  /** When the last sync ended, as an ISO date. */
  last: "",
  /** The backup made by the last sync, if any. */
  backup: "",
});

/** Writes made by the sync itself do not call for another sync. */
let syncing = false;
let running: Promise<SyncReport | null> | null = null;

/** A project that can be synced: in a folder of this computer or of the browser, not the example. */
export function syncable(project: Project): boolean {
  return project.fs instanceof BrowserFs || project.fs instanceof TauriFs;
}

export interface RunOptions {
  /** Started from the Google Drive window: Google's window may open, errors are thrown. */
  interactive?: boolean;
  /** Called after a sync that changed files here, so views reload. */
  onChanged?: () => Promise<void>;
  /** A backup now, even if one was made today. */
  forceBackup?: boolean;
}

/**
 * Syncs `project` with its folder on Drive, then makes a backup if it is time. One sync at a
 * time: a second call while one runs waits for it. Without `interactive` it gives null when
 * the project is not linked to Drive, Google is not connected or typed text is not saved yet.
 */
export function runSync(project: Project, options: RunOptions = {}): Promise<SyncReport | null> {
  if (running) return running;
  running = job(project, options).finally(() => {
    running = null;
    syncing = false;
    syncStatus.phase = "";
    syncStatus.progress = null;
  });
  return running;
}

async function job(project: Project, options: RunOptions): Promise<SyncReport | null> {
  if (!syncable(project)) return null;
  const { folder, backup } = await syncInfo(project.fs);
  if (!folder) return null;
  if (!options.interactive && !(await googleConnected())) return null;
  try {
    await flushAll(project);
    await flushSessions();
  } catch {
    // The editors keep trying to write.
  }
  if (!options.interactive && unsaved(project)) return null;
  const drive = new DriveClient(options.interactive ? googleToken : googleQuietToken);
  syncing = true;
  syncStatus.phase = "sync";
  try {
    const remote = await drive.project(folder);
    const report = await syncProject(project.fs, remote, {
      device: deviceName(),
      date: today(),
      lang: app.settings.language === "it" ? "it" : "en",
      onProgress: (done, total) => (syncStatus.progress = [done, total]),
    });
    syncStatus.error = "";
    syncStatus.needsTap = false;
    syncStatus.last = (await syncInfo(project.fs)).last ?? "";
    syncStatus.backup = "";
    if (report.downloaded.length || report.trashedHere.length || report.renamed.length || report.merged.length || report.conflicts.length) await options.onChanged?.();
    const now = new Date();
    if (options.forceBackup || backupDue(backup, app.settings.driveBackups, now)) {
      try {
        // Another device may have made today's backup already.
        const newest = options.forceBackup ? undefined : (await listBackups(drive, folder))[0];
        if (newest && !backupDue(newest.modified, app.settings.driveBackups, now)) await setLastBackup(project.fs, newest.modified);
        else {
          syncStatus.phase = "backup";
          syncStatus.progress = null;
          const files = await remote.list();
          const made = await makeBackup(drive, folder, files, app.settings.driveBackupKeep, now, (done, total) => (syncStatus.progress = [done, total]));
          await setLastBackup(project.fs, made.modified);
          syncStatus.backup = made.name;
        }
      } catch (e) {
        if (options.interactive) throw e;
        syncStatus.error = describe(e);
      }
    }
    return report;
  } catch (e) {
    if (options.interactive) throw e;
    if (e instanceof NeedsSignIn) syncStatus.needsTap = true;
    else syncStatus.error = describe(e);
    return null;
  }
}

function describe(e: unknown): string {
  if (e instanceof SyncRefusedError) return t("sync.refused");
  const message = e instanceof Error ? e.message : String(e);
  return /not signed in/.test(message) ? t("sync.signedOut") : message;
}

/** The backups of the project on Drive, newest first. */
export async function driveBackups(project: Project): Promise<BackupInfo[]> {
  const { folder } = await syncInfo(project.fs);
  return folder ? listBackups(new DriveClient(googleToken), folder) : [];
}

/** Notes every write to the project's files made outside the sync, but Dante's own data. */
function onWrites(fs: ProjectFs, wrote: () => void): () => void {
  const target = fs as unknown as Record<string, unknown>;
  const names = ["writeText", "writeBytes", "rename", "remove"] as const;
  for (const name of names) {
    const original = (fs[name] as (...args: unknown[]) => Promise<void>).bind(fs);
    target[name] = async (path: string, ...rest: unknown[]) => {
      await original(path, ...rest);
      if (!syncing && !path.startsWith(".dante/")) wrote();
    };
  }
  return () => {
    for (const name of names) delete target[name];
  };
}

/** How long after the last save the sync starts. */
const AFTER_SAVE = 10_000;
/** Back in Dante after this long, it syncs as when the project opens. */
const BACK_AFTER = 60_000;
/** The longest the window waits for the sync before closing. */
export const CLOSE_WAIT = 20_000;

/**
 * Starts the syncs Dante makes by itself for `project`; the function returned stops them.
 * `onChanged` reloads the views after files came from Drive.
 */
export function startAutoSync(project: Project, onChanged: () => Promise<void>): () => void {
  if (!syncable(project)) return () => {};
  const auto = () =>
    void runSync(project, { onChanged })
      // A file written while the sync ran was left as it is: it is compared again soon.
      .then((report) => {
        if (report?.postponed.length && app.settings.syncAfterSave) afterSave();
      })
      .catch(() => {});
  const cleanups: (() => void)[] = [];
  syncStatus.error = "";
  syncStatus.needsTap = false;
  void syncInfo(project.fs).then((info) => (syncStatus.last = info.last ?? ""));

  if (app.settings.syncOnOpen) {
    const timer = setTimeout(auto, 1500);
    cleanups.push(() => clearTimeout(timer));
  }

  let saveTimer: ReturnType<typeof setTimeout> | undefined;
  function afterSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function fire() {
      // Still typing: wait for the text to be saved.
      if (unsaved(project)) saveTimer = setTimeout(fire, AFTER_SAVE);
      else auto();
    }, AFTER_SAVE);
  }
  cleanups.push(
    onWrites(project.fs, () => {
      if (app.settings.syncAfterSave) afterSave();
    }),
  );
  cleanups.push(() => clearTimeout(saveTimer));

  const every = setInterval(() => {
    const minutes = app.settings.syncEvery;
    if (minutes > 0 && Date.now() - Date.parse(syncStatus.last || "0") >= minutes * 60_000 - 5_000) auto();
  }, 60_000);
  cleanups.push(() => clearInterval(every));

  // In the browser, and above all on a phone, Dante may be closed without warning once it is
  // in the background: it syncs as it goes there, and again when it comes back after a while.
  if (!inTauri()) {
    const visibility = () => {
      if (document.visibilityState === "hidden") {
        if (app.settings.syncOnClose) auto();
      } else if (app.settings.syncOnOpen && Date.now() - Date.parse(syncStatus.last || "0") > BACK_AFTER) auto();
    };
    document.addEventListener("visibilitychange", visibility);
    cleanups.push(() => document.removeEventListener("visibilitychange", visibility));
  }

  return () => {
    for (const cleanup of cleanups) cleanup();
  };
}

/** Syncs as the project closes, waiting at most CLOSE_WAIT. */
export async function syncBeforeClosing(project: Project, onChanged?: () => Promise<void>): Promise<void> {
  if (!app.settings.syncOnClose) return;
  await Promise.race([runSync(project, { onChanged }).catch(() => null), new Promise((r) => setTimeout(r, CLOSE_WAIT))]);
}
