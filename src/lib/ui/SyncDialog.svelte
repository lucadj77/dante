<script lang="ts">
  import Dialog from "./Dialog.svelte";
  import ErrorText from "./ErrorText.svelte";
  import { failure } from "$lib/ui/errors";
  import type { Project } from "$lib/core/project";
  import { DriveClient } from "$lib/core/sync/drive";
  import { SyncRefusedError, restartSync, setSyncFolder, syncInfo, syncProject, type SyncReport } from "$lib/core/sync/engine";
  import { googleConnected, googleSignIn, googleSignOut, googleToken } from "$lib/googleAuth";
  import { deviceName, today } from "$lib/syncDevice";
  import { BrowserFs } from "$lib/browserFs";
  import { TauriFs } from "$lib/tauriFs";
  import { app, t } from "$lib/state.svelte";

  interface Props {
    project: Project;
    onClose: () => void;
    /** Called after a sync that changed files here, so views reload. */
    onSynced: () => Promise<void>;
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
  let progress = $state<[number, number] | null>(null);

  const drive = new DriveClient(googleToken);
  const title = $derived(p.project.settings.title.trim() || "Dante");
  /** The example lives only in memory: there is nothing to keep on Drive. */
  const syncable = $derived(p.project.fs instanceof BrowserFs || p.project.fs instanceof TauriFs);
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
      if (!folder) {
        folder = chosen || title;
        await setSyncFolder(p.project.fs, folder);
      }
      report = await syncProject(p.project.fs, await drive.project(folder), {
        device: deviceName(),
        date: today(),
        lang: app.settings.language === "it" ? "it" : "en",
        onProgress: (done, total) => (progress = [done, total]),
      });
      progress = null;
      ({ last } = await syncInfo(p.project.fs));
      if (report.downloaded.length || report.trashedHere.length || report.renamed.length || report.merged.length || report.conflicts.length) await p.onSynced();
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
      <button class="primary" disabled={busy || (!folder && !onDrive)} onclick={sync}>{busy ? (progress ? t("sync.progress", { done: progress[0], total: progress[1] }) : t("sync.running")) : other ? t("sync.joinAnyway") : t("sync.now")}</button>
    </div>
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
  .link {
    background: none;
    border: none;
    color: var(--text-muted);
    text-decoration: underline;
  }
</style>
