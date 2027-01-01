<script lang="ts" module>
  /** Set when a text has just been imported: the workspace then looks for its names. */
  export const names = $state({ afterImport: false });
</script>

<script lang="ts">
  import { findNames, type FoundName } from "$lib/core/names";
  import { fold, noteTitle, noteType } from "$lib/core/notes";
  import { bibleNames } from "$lib/core/mentions";
  import type { Project } from "$lib/core/project";
  import { manuscriptStats } from "$lib/core/statistics";
  import { num, t } from "$lib/state.svelte";
  import Dialog from "./Dialog.svelte";
  import ErrorText from "./ErrorText.svelte";
  import NotePicker, { type PickCard } from "./NotePicker.svelte";
  import { failure } from "./errors";
  import { showMatch } from "./find.svelte";

  // The names the text has and the Story Bible has not: for each, a new card, another name
  // of a card there is, or not a name at all. Nothing is written until the button is pressed.

  interface Props {
    project: Project;
    /** After an import: with nothing to propose, the dialog does not open. */
    quiet?: boolean;
    onDone: () => Promise<void>;
    onOpen: (path: string) => void;
    onClose: () => void;
  }
  let p: Props = $props();

  interface Row extends FoundName {
    title: string;
    /** "", "type:<id>", "alias:<path>" or "ignore"; "alias:" alone is waiting for its card. */
    choice: string;
  }
  let rows = $state<Row[] | null>(null);
  let cards = $state.raw<PickCard[]>([]);
  /** Part of a name, to find it among many. */
  let wanted = $state("");
  let error = $state("");
  let busy = $state(false);
  let done = $state("");
  const types = $derived(Object.entries(p.project.settings.types));

  async function load() {
    try {
      const index = await p.project.index();
      cards = [...new Set(bibleNames(index, p.project.settings).map((n) => n.path))].map((path) => {
        const note = index.notes.get(path);
        const type = noteType(path, note?.properties ?? {}, p.project.settings);
        return { path, title: noteTitle(path), type: type ? (p.project.settings.types[type]?.name ?? type) : "", aliases: note?.aliases ?? [] };
      }).sort((a, b) => a.title.localeCompare(b.title));
      const scenes = manuscriptStats(p.project.manuscript, index, p.project.settings).scenes;
      const found = findNames(scenes, index, p.project.settings).map((n) => ({ ...n, title: n.name, choice: "" }));
      if (p.quiet && !done && !found.length) p.onClose();
      rows = found;
    } catch (e) {
      error = failure(e);
      rows = [];
    }
  }
  void load();

  /** The kind of card a name most likely wants. */
  const likely = (row: Row) => {
    const has = (id: string) => id in p.project.settings.types;
    return row.place && has("place") ? "place" : has("character") ? "character" : (types[0]?.[0] ?? "");
  };
  /** What is likely, for the writer who wants to start from there. */
  function suggest() {
    for (const row of rows ?? []) if (!row.choice) row.choice = row.near ? `alias:${row.near}` : `type:${likely(row)}`;
  }
  /** A second press of the same button takes the choice back. */
  const choose = (row: Row, kind: string, choice: string) => (row.choice = row.choice.startsWith(kind) ? "" : choice);
  const chosen = $derived((rows ?? []).filter((r) => r.choice && r.choice !== "alias:"));
  const MANY = 8;
  const shown = $derived(
    wanted.trim() && rows && rows.length > MANY ? rows.filter((r) => [r.name, ...r.aliases].some((n) => fold(n).includes(fold(wanted.trim())))) : (rows ?? []),
  );

  async function apply() {
    if (busy || !rows) return;
    busy = true;
    error = "";
    const counts = { cards: 0, aliases: 0, ignored: 0 };
    try {
      for (const row of chosen) {
        const names = [row.name, ...row.aliases];
        if (row.choice.startsWith("type:")) {
          const title = row.title.trim() || row.name;
          const path = await p.project.createTyped(row.choice.slice(5), title);
          // The forms in the text still lead to the card when it takes another title.
          await p.project.addAliases(path, names.filter((n) => n !== title));
          counts.cards++;
        } else if (row.choice.startsWith("alias:")) {
          await p.project.addAliases(row.choice.slice(6), names);
          counts.aliases++;
        }
      }
      const ignored = chosen.filter((r) => r.choice === "ignore").map((r) => r.name);
      if (ignored.length) {
        await p.project.ignoreNames(ignored);
        counts.ignored = ignored.length;
      }
      await p.onDone();
      done = t("names.done", { cards: num(counts.cards), aliases: num(counts.aliases), ignored: num(counts.ignored) });
      rows = null;
      await load();
    } catch (e) {
      error = failure(e);
    } finally {
      busy = false;
    }
  }

  function show(row: Row) {
    showMatch(row.scene, { query: row.example.name, caseSensitive: true, wholeWord: true });
    p.onOpen(row.scene);
    p.onClose();
  }
</script>

{#if rows || !p.quiet}
  <Dialog label={t("names.title")} onClose={p.onClose} width={760} fill={!!rows && rows.length > 6}>
    <h2>{t("names.title")}</h2>
    <p class="hint">{t("names.hint")}</p>
    {#if done}<p class="done" role="status">{done}</p>{/if}
    {#if !rows}
      <p class="hint">{t("names.looking")}</p>
    {:else if !rows.length}
      <p>{t("names.none")}</p>
    {:else}
      {#if rows.length > MANY}
        <input type="search" bind:value={wanted} placeholder={t("names.filter", { n: num(rows.length) })} aria-label={t("names.filterLabel")} />
      {/if}
      <ul class="names">
        {#each shown as row (row.name)}
          <li class="row" aria-label={row.name}>
            <div class="who">
              <strong>{row.name}</strong>
              <span class="count">{t("names.times", { n: num(row.count) })}</span>
              {#if row.aliases.length}<span class="count">{t("names.also", { names: row.aliases.join(", ") })}</span>{/if}
            </div>
            <button type="button" class="example" title={t("names.show")} onclick={() => show(row)}>{row.example.before}<mark>{row.example.name}</mark>{row.example.after}</button>
            <div class="what" role="group" aria-label={t("names.what", { name: row.name })}>
              <button type="button" aria-pressed={row.choice.startsWith("type:")} onclick={() => choose(row, "type:", `type:${likely(row)}`)}>{t("names.newCard")}</button>
              {#if cards.length}
                <button type="button" aria-pressed={row.choice.startsWith("alias:")} title={t("names.aliasTip")} onclick={() => choose(row, "alias:", `alias:${row.near ?? ""}`)}>{t("names.aliasOf")}</button>
              {/if}
              <button type="button" aria-pressed={row.choice === "ignore"} title={t("names.ignoreTip")} onclick={() => choose(row, "ignore", "ignore")}>{t("names.ignore")}</button>
            </div>
            {#if row.choice.startsWith("type:")}
              <div class="more">
                <input bind:value={row.title} aria-label={t("names.cardName", { name: row.name })} />
                <select bind:value={row.choice} aria-label={t("names.cardType", { name: row.name })}>
                  {#each types as [id, type] (id)}<option value="type:{id}">{type.name}</option>{/each}
                </select>
              </div>
            {:else if row.choice.startsWith("alias:")}
              <div class="more">
                <NotePicker
                  {cards}
                  value={row.choice.slice(6)}
                  first={row.near ? [row.near] : []}
                  label={t("names.pick", { name: row.name })}
                  placeholder={t("names.pickHint")}
                  focus
                  onPick={(path) => (row.choice = `alias:${path}`)}
                />
              </div>
            {/if}
          </li>
        {/each}
      </ul>
    {/if}
    {#if error}<p class="error"><ErrorText text={error} /></p>{/if}
    <div class="actions">
      {#if rows?.length}<button type="button" onclick={suggest}>{t("names.suggest")}</button><span class="spacer"></span>{/if}
      <button type="button" onclick={p.onClose}>{t("names.close")}</button>
      {#if rows?.length}<button type="button" class="primary" disabled={!chosen.length || busy} onclick={apply}>{t("names.apply", { n: num(chosen.length) })}</button>{/if}
    </div>
  </Dialog>
{/if}

<style>
  h2 {
    font-size: 16px;
    margin: 0;
  }
  .hint,
  .done {
    margin: 0;
    font-size: 13px;
    color: var(--text-muted);
  }
  .done {
    color: var(--text);
  }
  .names {
    list-style: none;
    margin: 0;
    padding: 0;
    overflow: auto;
    min-height: 0;
    flex: 1;
  }
  .row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 4px 14px;
    align-items: center;
    padding: 10px 2px;
    border-bottom: 1px solid var(--border);
  }
  .who {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 4px 10px;
  }
  .count {
    font-size: 12px;
    color: var(--text-muted);
  }
  .example {
    grid-column: 1;
    border: none;
    background: none;
    padding: 0;
    text-align: left;
    font-family: var(--editor-font);
    font-size: 13px;
    color: var(--text-muted);
  }
  .example mark {
    background: var(--bg-active);
    color: var(--text);
    border-radius: 3px;
  }
  .what {
    grid-column: 2;
    grid-row: 1 / 3;
    display: flex;
  }
  .what button {
    border-radius: 0;
    margin-left: -1px;
    font-size: 12px;
    padding: 4px 10px;
  }
  .what button:first-child {
    border-radius: 6px 0 0 6px;
  }
  .what button:last-child {
    border-radius: 0 6px 6px 0;
  }
  .what button[aria-pressed="true"] {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--bg);
  }
  .more {
    grid-column: 1 / 3;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .more input {
    flex: 1;
    min-width: 160px;
  }
  .more > :global(.picker) {
    flex: 1;
  }
  .error {
    margin: 0;
    color: var(--danger);
    font-size: 13px;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    justify-content: flex-end;
  }
  .spacer {
    flex: 1;
  }
  @media (max-width: 600px) {
    .row {
      grid-template-columns: minmax(0, 1fr);
    }
    .what,
    .more {
      grid-column: 1;
      grid-row: auto;
    }
  }
</style>
