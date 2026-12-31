<script lang="ts">
  // Settings › Series: a novel becomes the first book of a series, a series gets more books.
  import { BrowserFs } from "$lib/browserFs";
  import { booksOf, scenesOf } from "$lib/core/manuscript";
  import type { Project } from "$lib/core/project";
  import { addBook, canEndSeries, endSeries, joinProject, makeSeries, planJoin, type JoinPlan } from "$lib/core/series";
  import { folderFs, readProject, Refusal } from "$lib/opening";
  import { num, recent, t } from "$lib/state.svelte";
  import { inTauri, TauriFs } from "$lib/tauriFs";
  import { allow, chooseFolder, isWebPath, webFolders } from "$lib/webFolders";
  import BookDialog from "./BookDialog.svelte";
  import Dialog from "./Dialog.svelte";
  import { flushAll } from "./documents.svelte";
  import { failure } from "./errors";
  import ErrorText from "./ErrorText.svelte";
  import HelpLink from "./HelpLink.svelte";
  import { navigator } from "./navigation";

  let { project, before, after }: { project: Project; before: () => Promise<void>; after: () => Promise<void> } = $props();
  const nav = navigator();

  /** The project is not reactive: what is read of it is read again after each change. */
  let changes = $state(0);
  const settings = $derived.by(() => {
    void changes;
    return project.settings;
  });
  const isSeries = $derived(settings.structure.books);
  const books = $derived.by(() => {
    void changes;
    return booksOf(project.manuscript);
  });
  const last = $derived(!!books && canEndSeries(project));
  async function refresh() {
    await after();
    changes++;
  }

  // svelte-ignore state_referenced_locally
  let seriesTitle = $state("");
  // svelte-ignore state_referenced_locally
  let firstTitle = $state(project.settings.title);
  let bookTitle = $state("");
  let busy = $state(false);
  let error = $state("");
  let done = $state("");
  let editing = $state<string | null>(null);
  const editingNode = $derived(books.find((b) => b.path === editing) ?? null);

  async function run(work: () => Promise<void>) {
    busy = true;
    error = "";
    done = "";
    try {
      await before();
      await flushAll(project);
      await work();
      await refresh();
    } catch (e) {
      error = e instanceof Refusal ? e.message : failure(e);
    } finally {
      busy = false;
    }
  }

  const convert = () =>
    run(async () => {
      const path = await makeSeries(project, seriesTitle, firstTitle.trim() || settings.title);
      done = t("series.made", { title: project.node(path).title });
    });

  const add = () =>
    run(async () => {
      const path = await addBook(project, bookTitle.trim() || t("series.newBook", { n: books.length + 1 }), { chapter: t("untitled"), scene: t("untitledScene") });
      bookTitle = "";
      done = t("series.added", { title: project.node(path).title });
    });

  const end = () =>
    run(async () => {
      await endSeries(project);
      firstTitle = project.settings.title;
      done = t("series.ended");
    });

  // Another project, looked at before it is brought in.
  let choosing = $state(false);
  let other = $state.raw<Project | null>(null);
  let plan = $state.raw<JoinPlan | null>(null);
  /** Which of the cards with a name in common become one, by path. */
  let merging = $state<Record<string, boolean>>({});

  /** What tells one folder from another: its path, or the key a browser keeps it under. */
  const placeOf = (fs: unknown) => (fs instanceof TauriFs ? fs.root : fs instanceof BrowserFs ? fs.key : "");
  const here = $derived(placeOf(project.fs));
  const known = $derived(recent.projects.filter((r) => r.path !== here && (inTauri() ? !isWebPath(r.path) : isWebPath(r.path))));

  async function look(open: () => Promise<Project | null>) {
    busy = true;
    error = "";
    done = "";
    try {
      const found = await open();
      if (!found) return;
      if (placeOf(found.fs) && placeOf(found.fs) === here) throw new Refusal(t("series.itself"));
      if (found.settings.gamebook.enabled) throw new Refusal(t("series.gamebook"));
      await before();
      await flushAll(project);
      await project.reload();
      plan = await planJoin(project, found);
      merging = Object.fromEntries(plan.same.map((s) => [s.theirs, true]));
      other = found;
    } catch (e) {
      error = e instanceof Refusal ? e.message : failure(e);
    } finally {
      busy = false;
      choosing = false;
    }
  }

  const lookAt = (path: string) =>
    look(async () => {
      const fs = await folderFs(path);
      if (!fs) throw new Refusal(t("welcome.denied"));
      return readProject(fs);
    });

  const chooseOther = () =>
    look(async () => {
      if (inTauri()) {
        const { open } = await import("@tauri-apps/plugin-dialog");
        const folder = await open({ directory: true, multiple: false });
        return typeof folder === "string" ? readProject(new TauriFs(folder)) : null;
      }
      const handle = await chooseFolder();
      if (!handle) return null;
      if (!(await allow(handle))) throw new Refusal(t("welcome.denied"));
      for (const r of known) {
        const fs = await folderFs(r.path).catch(() => null);
        if (fs instanceof BrowserFs && (await fs.handle.isSameEntry(handle))) return readProject(fs);
      }
      if (project.fs instanceof BrowserFs && (await project.fs.handle.isSameEntry(handle))) throw new Refusal(t("series.itself"));
      return readProject(new BrowserFs(handle, `web:reading:${handle.name}`));
    });

  const close = () => {
    other = null;
    plan = null;
  };

  const join = () =>
    run(async () => {
      if (!other || !plan) return;
      const from = other;
      const joined = await joinProject(project, from, new Map(plan.same.filter((s) => merging[s.theirs]).map((s) => [s.theirs, s.ours])));
      close();
      done = t("series.joined", { title: from.settings.title, cards: num(joined.cards), merged: num(joined.merged) });
    });
</script>

<div class="fields">
  <p class="hint">{t("series.hint")} <HelpLink chapter="series" /></p>
  {#if settings.gamebook.enabled}
    <p class="hint">{t("series.gamebook")}</p>
  {:else if !isSeries}
    <label>{t("series.name")} <input bind:value={seriesTitle} placeholder={t("series.namePlaceholder")} /></label>
    <label>{t("series.first")} <input bind:value={firstTitle} /></label>
    <p class="hint">{t("series.makeHint")}</p>
    <div><button type="button" class="primary" disabled={busy || !seriesTitle.trim()} onclick={convert}>{t("series.make")}</button></div>
  {:else}
    <h3>{t("series.books")}</h3>
    <ul class="books">
      {#each books as book (book.path)}
        <li>
          <button type="button" class="link" onclick={() => { const scene = scenesOf(book)[0]; nav?.open((scene ?? book).path); }}>{book.title}</button>
          <span class="count">{t("series.scenes", { n: scenesOf(book).length })}</span>
          <button type="button" onclick={() => (editing = book.path)}>{t("series.bookDetails")}</button>
        </li>
      {/each}
    </ul>
    <p class="hint">{t("series.booksHint")}</p>

    <h3>{t("series.add")}</h3>
    <div class="line">
      <input aria-label={t("series.bookTitle")} placeholder={t("series.newBook", { n: books.length + 1 })} bind:value={bookTitle} onkeydown={(e) => e.key === "Enter" && !busy && void add()} />
      <button type="button" disabled={busy} onclick={add}>{t("series.addButton")}</button>
    </div>

    <h3>{t("series.join")}</h3>
    <p class="hint">{t("series.joinHint")}</p>
    <div class="line">
      {#if known.length}<button type="button" disabled={busy} aria-expanded={choosing} onclick={() => (choosing = !choosing)}>{t("series.recent")}</button>{/if}
      {#if inTauri() || webFolders()}<button type="button" disabled={busy} onclick={chooseOther}>{t("series.choose")}</button>{/if}
      {#if !known.length && !inTauri() && !webFolders()}<p class="hint">{t("series.nothing")}</p>{/if}
    </div>
    {#if choosing}
      <ul class="books">
        {#each known as r (r.path)}<li><button type="button" class="link" disabled={busy} onclick={() => lookAt(r.path)}>{r.title}</button> <span class="count">{r.folder ?? r.path}</span></li>{/each}
      </ul>
    {/if}

    {#if last}
      <h3>{t("series.end")}</h3>
      <p class="hint">{t("series.endHint")}</p>
      <div><button type="button" disabled={busy} onclick={end}>{t("series.endButton")}</button></div>
    {/if}
  {/if}
  {#if error && !plan}<p class="error" role="alert"><ErrorText text={error} /></p>{/if}
  {#if done}<p class="done" role="status">{done}</p>{/if}
</div>

{#if editingNode}
  <BookDialog {project} node={editingNode} onSaved={refresh} onClose={() => (editing = null)} />
{/if}

{#if plan && other}
  <Dialog label={t("series.join")} onClose={close} width={620} outside={false}>
    <h2>{t("series.joinTitle", { title: other.settings.title })}</h2>
    <ul class="books">
      {#each plan.books as book, i (i)}<li><strong>{book.title}</strong> <span class="count">{t("series.scenes", { n: book.scenes })}</span></li>{/each}
    </ul>
    <p>{t("series.joinCards", { n: num(plan.cards) })}</p>
    {#if plan.same.length}
      <p>{t("series.same", { n: num(plan.same.length) })}</p>
      <ul class="same">
        {#each plan.same as card (card.theirs)}
          <li>
            <span class="name">{card.theirTitle}{#if card.theirTitle !== card.ourTitle}{" = "}{card.ourTitle}{/if} <small>{card.type}</small></span>
            <select aria-label={card.theirTitle} value={merging[card.theirs] ? "merge" : "keep"} onchange={(e) => (merging[card.theirs] = e.currentTarget.value === "merge")}>
              <option value="merge">{t("series.merge")}</option>
              <option value="keep">{t("series.keep")}</option>
            </select>
          </li>
        {/each}
      </ul>
      <p class="hint">{t("series.sameHint")}</p>
    {/if}
    {#if plan.calendar}<p class="hint">{t("series.calendar")}</p>{/if}
    <p class="hint">{t("series.joinStays")}</p>
    {#if error}<p class="error" role="alert"><ErrorText text={error} /></p>{/if}
    <div class="actions">
      <button type="button" disabled={busy} onclick={close}>{t("tree.cancel")}</button>
      <button type="button" class="primary" disabled={busy} onclick={join}>{t("series.joinButton")}</button>
    </div>
  </Dialog>
{/if}

<style>
  .fields {
    display: grid;
    gap: 12px;
    max-width: 560px;
    align-content: start;
  }
  .fields > label {
    display: grid;
    gap: 4px;
    font-size: 13px;
  }
  h2 {
    margin: 0;
    font-size: 16px;
  }
  h3 {
    margin: 12px 0 0;
    font-size: 14px;
  }
  p {
    margin: 0;
    font-size: 13px;
  }
  .hint,
  .count,
  small {
    color: var(--text-muted);
    font-size: 13px;
  }
  .line {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .line input {
    flex: 1 1 200px;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 6px;
    font-size: 13px;
  }
  li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }
  li .count,
  .name {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .same {
    max-height: 40vh;
    overflow: auto;
  }
  .link {
    border: none;
    background: none;
    padding: 0;
    color: var(--accent);
    text-align: left;
  }
  .error {
    color: var(--danger);
  }
  .done {
    padding: 8px 10px;
    border-radius: 6px;
    background: var(--bg-soft, var(--bg));
    border: 1px solid var(--border);
  }
  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }
</style>
