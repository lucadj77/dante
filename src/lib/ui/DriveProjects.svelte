<script lang="ts">
  import Dialog from "./Dialog.svelte";
  import ErrorText from "./ErrorText.svelte";
  import { failure } from "$lib/ui/errors";
  import type { Project } from "$lib/core/project";
  import { BrowserFs } from "$lib/browserFs";
  import { DriveClient } from "$lib/core/sync/drive";
  import { setSyncFolder, syncProject } from "$lib/core/sync/engine";
  import { googleConnected, googleSignIn, googleToken } from "$lib/googleAuth";
  import { OpenElsewhere, openProjectIn } from "$lib/opening";
  import { deviceName, today } from "$lib/syncDevice";
  import { browserFolderPath, newBrowserFolder, removeBrowserFolder } from "$lib/webFolders";
  import { app, t } from "$lib/state.svelte";

  let { onClose, onOpen }: { onClose: () => void; onOpen: (project: Project) => void } = $props();

  let connected = $state<boolean | null>(null);
  let names = $state.raw<string[] | null>(null);
  let busy = $state("");
  let error = $state("");
  let progress = $state<[number, number] | null>(null);
  const drive = new DriveClient(googleToken);

  async function list() {
    names = await drive.projects();
  }

  async function load() {
    try {
      connected = await googleConnected();
      if (connected) await list();
    } catch (e) {
      fail(e);
    }
  }
  void load();

  function fail(e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    if (message === "cancelled") return;
    if (/not signed in/.test(message)) {
      connected = false;
      error = t("sync.signedOut");
    } else error = e instanceof OpenElsewhere ? e.message : failure(e);
  }

  async function connect() {
    error = "";
    try {
      await googleSignIn();
      connected = true;
      await list();
    } catch (e) {
      fail(e);
    }
  }

  async function bring(name: string) {
    busy = name;
    error = "";
    progress = null;
    try {
      const handle = await newBrowserFolder(name);
      const path = browserFolderPath(handle);
      const fs = new BrowserFs(handle, path);
      try {
        await setSyncFolder(fs, name);
        await syncProject(fs, await drive.project(name), { device: deviceName(), date: today(), lang: app.settings.language === "it" ? "it" : "en", onProgress: (done, total) => (progress = [done, total]) });
      } catch (e) {
        // A half-downloaded copy is of no use: the next try starts from an empty folder.
        await removeBrowserFolder(handle).catch(() => {});
        throw e;
      }
      onOpen(await openProjectIn(fs, path));
    } catch (e) {
      fail(e);
    } finally {
      busy = "";
    }
  }
</script>

<Dialog label={t("drive.title")} {onClose} width={480}>
  <header>
    <h2>{t("drive.title")}</h2>
    <button onclick={onClose}>{t("trash.close")}</button>
  </header>
  <p class="muted">{t("drive.hint")}</p>
  {#if error}<p class="error"><ErrorText text={error} /></p>{/if}
  {#if connected === false}
    <div class="actions"><button class="primary" onclick={connect}>{t("sync.connect")}</button></div>
  {:else if names && names.length === 0}
    <p>{t("drive.none")}</p>
  {:else if names}
    <ul>
      {#each names as name (name)}
        <li>
          <span>{name}</span>
          <button class="primary" disabled={!!busy} onclick={() => bring(name)}>{busy === name ? (progress ? t("sync.progress", { done: progress[0], total: progress[1] }) : t("drive.bringing")) : t("drive.open")}</button>
        </li>
      {/each}
    </ul>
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
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 6px 0;
    border-top: 1px solid var(--border);
    overflow-wrap: anywhere;
  }
  .actions {
    display: flex;
    justify-content: flex-end;
  }
</style>
