<script lang="ts">
  import { OUTLINES, outlineMoments, type OutlineId } from "$lib/core/moments";
  import { t } from "$lib/state.svelte";

  // The choice of an outline: its moments are read before taking it.

  interface Props {
    language: string;
    /** The outline in use, when there is one. */
    current: OutlineId | null;
    busy?: boolean;
    onUse: (id: OutlineId) => void;
  }
  let p: Props = $props();
  // svelte-ignore state_referenced_locally
  let chosen = $state<OutlineId>(p.current ?? "acts");
  const place = (from: number, to: number) => (from === to ? `${from}%` : `${from}–${to}%`);
</script>

<div class="outline-picker">
  <div class="row">
    <select bind:value={chosen} aria-label={t("outline.choose")}>
      {#each OUTLINES as id (id)}<option value={id}>{t(`outline.${id}`)}</option>{/each}
    </select>
    <button type="button" class="primary" disabled={p.busy || chosen === p.current} onclick={() => p.onUse(chosen)}>{chosen === p.current ? t("outline.inUse") : t("outline.use")}</button>
  </div>
  <ol>
    {#each outlineMoments(chosen, p.language) as m (m.name)}
      <li><strong>{m.name}</strong> <span class="at">{place(m.from, m.to)}</span><br /><span class="about">{m.about}</span></li>
    {/each}
  </ol>
</div>

<style>
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  ol {
    margin: 10px 0 0;
    padding-left: 24px;
    font-size: 13px;
  }
  li {
    margin-bottom: 4px;
  }
  .at,
  .about {
    color: var(--text-muted);
    font-size: 12px;
  }
</style>
