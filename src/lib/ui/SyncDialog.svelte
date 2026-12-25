<script lang="ts">
  import Dialog from "./Dialog.svelte";
  import ErrorText from "./ErrorText.svelte";
  import { failure } from "$lib/ui/errors";
  import type { Project } from "$lib/core/project";
  import { DriveClient } from "$lib/core/sync/drive";
  import { SyncRefusedError, dropSync, restartSync, setSyncFolder, syncInfo, syncProject, type SyncReport } from "$lib/core/sync/engine";
  import type { BackupInfo } from "$lib/core/sync/backups";
  import { googleConnected, googleSignIn, googleSignOut, googleToken, prepareGoogle } from "$lib/googleAuth";
  import { deviceName, today } from "$lib/syncDevice";
  import { BrowserFs } from "$lib/browserFs";
  import { TauriFs, inTauri } from "$lib/tauriFs";
  import { browserFolderPath, newBrowserFolder } from "$lib/webFolders";
  import { driveBackups, runSync, syncStatus, syncable as canSync } from "./autoSync.svelte";
  import { app, t } from "$lib/state.svelte";

  interface Props {
    project: Project;
    onClose: () => void;
    /** Called after a sync that changed files here, so views reload. */
    onSynced: () => Promise<void>;
    /** Opens a project, such as a backup brought back from Drive. */
    onOpenProject?: (path: string) => Promise<void>;
  }
  let p: Props = $props();

  let connected = $state<boolean | null>(null);
  let folder = $state<string | undefined>();
  let last = $state<string | undefined>();
  /** The projects already in DanteSync, offered before the first sync. */
  let onDrive = $state.raw<string[] | null>(null);
  let chosen = $state("");
  let busy = $state(false);
  let error = $state("");
  let report = $state.raw<SyncReport | null>(null);
  /** Drive lists nothing for a project synced before: the writer may start again from here. */
  let refused = $state(false);
  /** The backups on Drive, once asked for. */
  let backups = $state.raw<BackupInfo[] | null>(null);
  let restoring = $state("");

  const drive = new DriveClient(googleToken);
  const title = $derived(p.project.settings.title.trim() || "Dante");
  /** The example lives only in memory: there is nothing to keep on Drive. */
  const syncable = $derived(canSync(p.project));
  /** Joining with a Drive folder named after another novel mixes the files of two projects. */
  const other = $derived(!folder && !!chosen && chosen !== title);
  const dateFormat = $derived(new Intl.DateTimeFormat(app.settings.language, { dateStyle: "medium", timeStyle: "short" }));

  async function load() {
    try {
      ({ folder, last } = await syncInfo(p.project.fs));
      connected = await googleConnected();
      if (connected && !folder) await listDrive();
    } catch (e) {
      fail(e);
    }
  }
  prepareGoogle();
  void load();

  async function listDrive() {
    onDrive = await drive.projects();
    chosen = onDrive.includes(title) ? title : "";
  }

  function fail(e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    if (message === "cancelled") return;
    if (/not signed in/.test(message)) {
      connected = false;
      error = t("sync.signedOut");
    } else if (e instanceof SyncRefusedError) {
      error = t("sync.refused");
      refused = true;
    }
    else error = failure(e);
  }

  async function run<T>(job: () => Promise<T>) {
    busy = true;
    error = "";
    try {
      return await job();
    } catch (e) {
      fail(e);
    } finally {
      busy = false;
    }
  }

  const connect = () =>
    run(async () => {
      await googleSignIn();
      connected = true;
      if (!folder) await listDrive();
    });

  const disconnect = () =>
    run(async () => {
      await googleSignOut();
      connected = false;
      report = null;
    });

  const sync = () =>
    run(async () => {
      // First of all: Google's window, if needed, opens only right after the tap.
      await googleToken();
      if (!folder) {
        folder = chosen || title;
        await setSyncFolder(p.project.fs, folder);
      }
      report = await runSync(p.project, { interactive: true, onChanged: p.onSynced });
      ({ last } = await syncInfo(p.project.fs));
      if (backups) backups = await driveBackups(p.project);
    });

  const backupNow = () =>
    run(async () => {
      // First of all: Google's window, if needed, opens only right after the tap.
      await googleToken();
      report = await runSync(p.project, { interactive: true, onChanged: p.onSynced, forceBackup: true });
      ({ last } = await syncInfo(p.project.fs));
      backups = await driveBackups(p.project);
    });

  const showBackups = () =>
    run(async () => {
      // First of all: Google's window, if needed, opens only right after the tap.
      await googleToken();
      backups = await driveBackups(p.project);
    });

  /** Brings a backup back as a project of its own, next to this one, and opens it. */
  const restore = (backup: BackupInfo) =>
    run(async () => {
      restoring = backup.id;
      try {
        const name = `${title} ${backup.name}`.replace(/[\\/:*?"<>|]/g, "-");
        let fs: BrowserFs | TauriFs;
        let path: string;
        if (inTauri()) {
          const { open } = await import("@tauri-apps/plugin-dialog");
          const parent = await open({ directory: true, title: t("sync.restoreWhere") });
          if (typeof parent !== "string") return;
          const there = new TauriFs(parent);
          let folderName = name;
          for (let n = 2; await there.exists(folderName); n++) folderName = `${name} ${n}`;
          await there.mkdir(folderName);
          path = `${parent.replace(/[\\/]$/, "")}${parent.includes("\\") ? "\\" : "/"}${folderName}`;
          fs = new TauriFs(path);
        } else {
          const handle = await newBrowserFolder(name);
          path = browserFolderPath(handle);
          fs = new BrowserFs(handle, path);
        }
        await syncProject(fs, drive.remote(backup.id), {
          device: deviceName(),
          date: today(),
          lang: app.settings.language === "it" ? "it" : "en",
          onProgress: (done, total) => (syncStatus.progress = [done, total]),
        });
        // A project of its own: it does not sync with the novel's folder on Drive.
        await dropSync(fs);
        syncStatus.progress = null;
        p.onClose();
        await p.onOpenProject?.(path);
      } finally {
        restoring = "";
        syncStatus.progress = null;
      }
    });

  const restart = () =>
    run(async () => {
      await restartSync(p.project.fs);
      refused = false;
    }).then(() => (error ? undefined : sync()));

  const changes = $derived(
    report
      ? [
          [t("sync.uploaded"), report.uploaded.length],
          [t("sync.downloaded"), report.downloaded.length],
          [t("sync.renamed"), report.renamed.length],
          [t("sync.merged"), report.merged.length],
          [t("sync.removed"), report.trashedHere.length + report.removedThere.length],
        ].filter(([, n]) => n) as [string, number][]
      : [],
  );
</script>

<Dialog label={t("sync.title")} onClose={p.onClose} width={520}>
  <header>
    <h2>{t("sync.title")}</h2>
    <button onclick={p.onClose}>{t("trash.close")}</button>
  </header>
  <p class="muted">{t("sync.hint")}</p>
  {#if error}<p class="error"><ErrorText text={error} /></p>{/if}

  {#if !syncable}
    <p>{t("sync.sample")}</p>
  {:else if connected === false}
    <div class="actions">
      <button class="primary" disabled={busy} onclick={connect}>{t("sync.connect")}</button>
    </div>
  {:else if connected}
    {#if folder}
      <p>{t("sync.folder", { name: folder })}</p>
    {:else if onDrive}
      <label class="field">
        <span>{t("sync.chooseFolder")}</span>
        <select bind:value={chosen} disabled={busy}>
          {#if !onDrive.includes(title)}<option value="">{t("sync.newFolder", { name: title })}</option>{/if}
          {#each onDrive as name (name)}<option value={name}>{name}</option>{/each}
        </select>
      </label>
      {#if other}<p class="error">{t("sync.otherNovel", { name: chosen, title })}</p>
      {:else if chosen}<p class="muted">{t("sync.existingHint")}</p>{/if}
    {/if}
    {#if last}<p class="muted">{t("sync.last", { date: dateFormat.format(new Date(last)) })}</p>{/if}
    {#if !busy && syncStatus.error && !error}<p class="error">{t("sync.autoFailed")} <ErrorText text={syncStatus.error} /></p>{/if}
    {#if syncStatus.needsTap && !busy}<p class="muted">{t("sync.needsTap")}</p>{/if}

    {#if refused}
      <p class="muted">{t("sync.restartHint")}</p>
      <div class="actions"><button disabled={busy} onclick={restart}>{t("sync.restart")}</button></div>
    {/if}

    {#if report}
      <div class="message" role="status">
        {#if changes.length}
          <ul>
            {#each changes as [label, n] (label)}<li>{label}: {n}</li>{/each}
          </ul>
        {:else}
          <p>{t("sync.nothing")}</p>
        {/if}
        {#if report.conflicts.length}
          <p class="error">{t("sync.conflicts", { count: report.conflicts.length })}</p>
          <ul>
            {#each report.conflicts as path (path)}<li class="path">{path}</li>{/each}
          </ul>
        {/if}
      </div>
    {/if}

    <div class="actions">
      <button class="link" disabled={busy} onclick={disconnect}>{t("sync.signOut")}</button>
      <button class="primary" disabled={busy || (!folder && !onDrive)} onclick={sync}>{(busy && !restoring) || syncStatus.phase ? (syncStatus.progress ? t(syncStatus.phase === "backup" ? "sync.backupProgress" : "sync.progress", { done: syncStatus.progress[0], total: syncStatus.progress[1] }) : t("sync.running")) : other ? t("sync.joinAnyway") : t("sync.now")}</button>
    </div>

    {#if folder}
      <section class="backups">
        <h3>{t("sync.backups")}</h3>
        <p class="muted">{t(app.settings.driveBackups === "off" ? "sync.backupsOff" : app.settings.driveBackups === "week" ? "sync.backupsWeek" : "sync.backupsDay", { count: app.settings.driveBackupKeep })}</p>
        {#if report && syncStatus.backup}<p class="muted">{t("sync.backupMade", { name: syncStatus.backup })}</p>{/if}
        {#if backups}
          {#if backups.length === 0}<p class="muted">{t("sync.noBackups")}</p>{/if}
          <ul class="list">
            {#each backups as b (b.id)}
              <li>
                <span>{b.name}</span>
                <button disabled={busy} onclick={() => restore(b)}>{restoring === b.id ? (syncStatus.progress ? t("sync.progress", { done: syncStatus.progress[0], total: syncStatus.progress[1] }) : t("drive.bringing")) : t("sync.restore")}</button>
              </li>
            {/each}
          </ul>
          <p class="muted">{t("sync.restoreHint")}</p>
        {/if}
        <div class="actions">
          {#if !backups}<button class="link" disabled={busy} onclick={showBackups}>{t("sync.showBackups")}</button>{/if}
          <button disabled={busy} onclick={backupNow}>{t("sync.backupNow")}</button>
        </div>
      </section>
    {/if}
  {/if}
</Dialog>

<style>
  header {
    display: flex;
    justify-content: space-between;
    align-items: start;
    gap: 16px;
  }
  h2 {
    font-size: 16px;
    margin: 0;
  }
  p {
    font-size: 13px;
    margin: 0;
  }
  .muted {
    color: var(--text-muted);
  }
  .error {
    color: var(--danger);
  }
  .field {
    display: grid;
    gap: 4px;
    font-size: 13px;
  }
  ul {
    margin: 4px 0;
    padding-left: 18px;
    font-size: 13px;
  }
  .path {
    overflow-wrap: anywhere;
  }
  .actions {
    display: flex;
    justify-content: space-between;
    gap: 8px;
  }
  .actions:has(> :only-child) {
    justify-content: flex-end;
  }
  .backups {
    display: grid;
    gap: 8px;
    border-top: 1px solid var(--border);
    padding-top: 12px;
  }
  h3 {
    font-size: 14px;
    margin: 0;
  }
  .list {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    gap: 6px;
    max-height: 200px;
    overflow: auto;
  }
  .list li {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
  }
  .link {
    background: none;
    border: none;
    color: var(--text-muted);
    text-decoration: underline;
  }
</style>
