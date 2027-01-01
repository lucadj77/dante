<script lang="ts">
  import Dialog from "./Dialog.svelte";
  import ErrorText from "./ErrorText.svelte";
  import { failure } from "$lib/ui/errors";
  import { applyCorrected, readCorrected, type Corrected } from "$lib/core/import/corrected";
  import type { Project } from "$lib/core/project";
  import { t } from "$lib/state.svelte";
  import { flushAll } from "./documents.svelte";
  import { pickDocumentFile } from "./wordFile";

  interface Props {
    project: Project;
    onClose: () => void;
    /** Called after the scenes are written, so views reload. */
    onDone: () => Promise<void>;
  }
  let p: Props = $props();

  let who = $state(t("corrected.editor"));
  let file = $state.raw<{ name: string; bytes: Uint8Array } | null>(null);
  let plan = $state.raw<Corrected | null>(null);
  let error = $state("");
  let busy = $state(false);
  let done = $state<number | null>(null);

  const toWrite = $derived(plan?.scenes.filter((s) => s.after !== s.before).length ?? 0);

  /** The comparison under way: one at a time, so the last asked for is the one that stays. */
  let reading: Promise<void> = Promise.resolve();
  function read(): Promise<void> {
    reading = reading.then(compare);
    return reading;
  }

  async function compare() {
    if (!file) return;
    error = "";
    try {
      // What is being written is saved first: the comparison reads the files.
      await flushAll(p.project);
      plan = await readCorrected(p.project, file.bytes, who.trim() || t("corrected.editor"), { note: t("import.note"), words: t("export.words") });
    } catch (e) {
      plan = null;
      error = failure(e);
    }
  }

  async function choose() {
    error = "";
    try {
      const picked = await pickDocumentFile(t("import.documents"));
      if (!picked) return;
      done = null;
      plan = null;
      if (!/\.docx$/i.test(picked.name)) {
        file = null;
        error = t("corrected.onlyWord");
        return;
      }
      file = picked;
      busy = true;
      await read();
    } catch (e) {
      error = failure(e);
    } finally {
      busy = false;
    }
  }

  async function apply() {
    busy = true;
    try {
      // A click that leaves the signature field starts a new comparison: it is waited for, not lost.
      await reading;
      if (!plan) return;
      error = "";
      done = await applyCorrected(p.project, plan, t("corrected.snapshot"));
      await p.onDone();
    } catch (e) {
      error = failure(e);
    } finally {
      busy = false;
    }
  }
</script>

<Dialog label={t("corrected.title")} onClose={p.onClose} width={720}>
  <header>
    <h2>{t("corrected.title")}</h2>
    <button onclick={p.onClose}>{t("snap.close")}</button>
  </header>
  <p class="intro">{t("corrected.intro")}</p>
  <label class="who"
    >{t("corrected.who")}
    <input type="text" bind:value={who} onchange={() => void read()} disabled={busy || done !== null} />
  </label>
  <p class="muted">{t("corrected.whoHint")}</p>
  <div class="pick">
    <button class:primary={!file} disabled={busy} onclick={choose}>{t(file ? "corrected.other" : "corrected.choose")}</button>
    {#if file}<span class="name">{file.name}</span>{/if}
  </div>
  {#if error}<p class="error" role="alert"><ErrorText text={error} /></p>{/if}
  {#if busy && !plan}<p class="muted">…</p>{/if}
  {#if plan}
    <div class="result" data-testid="corrected-result">
      <p>{t("corrected.found", { found: plan.found, all: plan.found + plan.unrecognised.length })}</p>
      {#if done === null && !plan.scenes.length}
        <p>{t("corrected.none")}</p>
      {/if}
      {#if plan.scenes.length}
        <ul class="scenes">
          {#each plan.scenes as scene (scene.path)}
            <li>
              <b>{scene.title}</b>
              <span class="muted">{t("corrected.scene", { changes: scene.changes, comments: scene.comments })}</span>
              {#if scene.missed.length}
                <p class="missed">{t("corrected.missed", { n: scene.missed.length })}</p>
                <ul>
                  {#each scene.missed as m, i (i)}
                    <li>{#if m.old}<del>{m.old}</del>{/if} {#if m.new}<ins>{m.new}</ins>{/if} <span class="muted">({m.who})</span></li>
                  {/each}
                </ul>
              {/if}
            </li>
          {/each}
        </ul>
      {/if}
      {#if plan.unrecognised.length}
        <p class="missed">{t("corrected.unrecognised")}</p>
        <ul class="scenes">
          {#each plan.unrecognised as scene (scene.path)}<li>{scene.title}</li>{/each}
        </ul>
      {/if}
    </div>
    {#if done !== null}
      <!-- Where the button was: what it did, said plainly, and the way out. -->
      <div class="actions written">
        <p class="done" role="status"><span aria-hidden="true">✓</span> {t("corrected.done", { n: done })}</p>
        <button class="primary" onclick={p.onClose}>{t("snap.close")}</button>
      </div>
    {:else if toWrite > 0}
      <div class="actions">
        <span class="muted">{t("corrected.count", { n: toWrite })}</span>
        <button class="primary" disabled={busy} onclick={apply}>{t("corrected.apply")}</button>
      </div>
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
    font-size: 13px;
  }
  .who {
    display: grid;
    gap: 4px;
    font-size: 13px;
    max-width: 320px;
  }
  .pick,
  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }
  .actions {
    justify-content: flex-end;
  }
  .name {
    font-size: 13px;
    overflow-wrap: anywhere;
  }
  .result {
    flex: 1;
    min-height: 80px;
    overflow: auto;
    display: grid;
    align-content: start;
    gap: 8px;
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 8px 12px;
  }
  .scenes {
    margin: 0;
    padding-left: 18px;
    font-size: 13px;
    display: grid;
    gap: 6px;
  }
  .scenes ul {
    margin: 2px 0 0;
    padding-left: 18px;
  }
  .missed {
    margin-top: 4px;
    font-weight: 600;
  }
  /* The confirmation: a box of its own, so that it is not taken for one more line of the summary. */
  .written {
    justify-content: space-between;
    padding: 10px 12px;
    border: 1px solid var(--accent);
    border-radius: 6px;
    background: rgba(47, 95, 158, 0.1);
    background: color-mix(in srgb, var(--accent) 12%, transparent);
  }
  .done {
    flex: 1;
    margin: 0;
    font-weight: 600;
  }
  ins {
    background: rgba(58, 154, 91, 0.22);
    background: color-mix(in srgb, #3a9a5b 22%, transparent);
    text-decoration: none;
  }
  del {
    background: rgba(163, 59, 43, 0.2);
    background: color-mix(in srgb, var(--danger) 20%, transparent);
  }
  .error {
    color: var(--danger);
  }
</style>
