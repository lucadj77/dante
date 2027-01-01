<script lang="ts">
  import { onMount } from "svelte";
  import type { Project } from "$lib/core/project";
  import { num, t } from "$lib/state.svelte";
  import Dialog from "./Dialog.svelte";
  import ErrorText from "./ErrorText.svelte";
  import { failure } from "./errors";

  // Giving up the story outline: the moments already given to the scenes stay or go.

  interface Props {
    project: Project;
    onDone: () => Promise<void>;
    onClose: () => void;
  }
  let p: Props = $props();
  let scenes = $state<number | null>(null);
  let clear = $state(false);
  let busy = $state(false);
  let error = $state("");
  onMount(() => {
    p.project.outlineScenes().then(
      (n) => (scenes = n),
      (e) => (error = failure(e)),
    );
  });

  async function remove() {
    busy = true;
    try {
      await p.project.removeOutline(clear);
      await p.onDone();
      p.onClose();
    } catch (e) {
      error = failure(e);
      busy = false;
    }
  }
</script>

<Dialog label={t("outline.drop")} onClose={p.onClose} width={460}>
  <h2>{t("outline.drop")}</h2>
  <p>{t("outline.dropHint")}</p>
  {#if scenes}
    <label><input type="radio" name="outline-moments" checked={!clear} onchange={() => (clear = false)} /> {t("outline.dropKeep", { n: num(scenes) })}</label>
    <label><input type="radio" name="outline-moments" checked={clear} onchange={() => (clear = true)} /> {t("outline.dropClear")}</label>
  {/if}
  {#if error}<p class="error"><ErrorText text={error} /></p>{/if}
  <div class="actions">
    <button type="button" onclick={p.onClose}>{t("outline.cancel")}</button>
    <button type="button" class="primary" disabled={busy || scenes === null} onclick={remove}>{t("outline.dropDo")}</button>
  </div>
</Dialog>

<style>
  h2 {
    font-size: 16px;
    margin: 0;
  }
  p {
    margin: 0;
    font-size: 13px;
  }
  label {
    display: flex;
    gap: 8px;
    align-items: baseline;
    font-size: 13px;
  }
  .error {
    color: var(--danger);
  }
  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }
</style>
