<script lang="ts">
  // What belongs to one book of a series: its title, subtitle, language and cover.
  import type { ManuscriptNode } from "$lib/core/manuscript";
  import type { Project } from "$lib/core/project";
  import { bookProperties, settingsOfBook } from "$lib/core/series";
  import { NOVEL_LANGUAGES, type NovelSettings } from "$lib/core/settings";
  import { t } from "$lib/state.svelte";
  import CoverPicker from "./CoverPicker.svelte";
  import Dialog from "./Dialog.svelte";
  import { flushAll } from "./documents.svelte";
  import { failure } from "./errors";
  import ErrorText from "./ErrorText.svelte";

  let p: { project: Project; node: ManuscriptNode; onSaved: () => Promise<void>; onClose: () => void } = $props();

  let own = $state<NovelSettings | null>(null);
  let error = $state("");
  let busy = $state(false);
  // svelte-ignore state_referenced_locally
  void settingsOfBook(p.project, p.node).then(
    (settings) => (own = settings),
    (e) => (error = failure(e)),
  );
  const languages = $derived(!own || NOVEL_LANGUAGES.some((l) => l.code === own!.language) ? NOVEL_LANGUAGES : [...NOVEL_LANGUAGES, { code: own.language, name: t("settings.otherLanguage", { code: own.language }) }]);

  async function save() {
    if (!own) return;
    busy = true;
    error = "";
    try {
      await flushAll(p.project);
      const { subtitle, language, cover } = bookProperties($state.snapshot(own), p.project.settings);
      await p.project.setProperties(p.node.path, { subtitle, language, cover });
      if (own.title.trim() && own.title.trim() !== p.node.title) await p.project.retitle(p.node.path, own.title);
      await p.onSaved();
      p.onClose();
    } catch (e) {
      error = failure(e);
    } finally {
      busy = false;
    }
  }
</script>

<Dialog label={t("series.bookDetails")} onClose={p.onClose} width={760}>
  <h2>{t("series.bookDetails")}</h2>
  {#if own}
    <div class="row">
      <label>{t("settings.title")} <input bind:value={own.title} /></label>
      <label>{t("settings.subtitle")} <input bind:value={own.subtitle} /></label>
      <label
        >{t("settings.language")}
        <select bind:value={own.language}>
          {#each languages as l (l.code)}<option value={l.code}>{l.name}</option>{/each}
        </select>
      </label>
    </div>
    <CoverPicker bind:cover={own.cover} text={own} project={p.project} />
  {/if}
  {#if error}<p class="error"><ErrorText text={error} /></p>{/if}
  <div class="actions">
    <button type="button" onclick={p.onClose}>{t("tree.cancel")}</button>
    <button type="button" class="primary" disabled={!own || busy} onclick={save}>{t("series.save")}</button>
  </div>
</Dialog>

<style>
  h2 {
    font-size: 16px;
    margin: 0;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
  }
  .row label {
    display: grid;
    gap: 4px;
    flex: 1 1 180px;
    font-size: 13px;
  }
  .error {
    margin: 0;
    color: var(--danger);
    font-size: 13px;
  }
  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }
</style>
