<script lang="ts">
  import { t } from "$lib/state.svelte";
  import NotePicker, { type PickCard } from "./NotePicker.svelte";

  // Some cards of the Story Bible, chosen one at a time by name and taken off with a click.

  interface Props {
    cards: PickCard[];
    /** The paths of the cards chosen. */
    values: string[];
    label: string;
    placeholder: string;
    onChange: (values: string[]) => void;
  }
  let p: Props = $props();
  const chosen = $derived(p.values.map((path) => p.cards.find((c) => c.path === path)).filter((c) => c !== undefined));
</script>

<div class="card-chips">
  {#each chosen as card (card.path)}
    <span class="chip">{card.title}<button type="button" aria-label={t("chips.removeCard", { name: card.title })} onclick={() => p.onChange(p.values.filter((v) => v !== card.path))}>×</button></span>
  {/each}
  <div class="pick"><NotePicker cards={p.cards.filter((c) => !p.values.includes(c.path))} value="" label={p.label} placeholder={p.placeholder} onPick={(path) => path && p.onChange([...p.values, path])} /></div>
</div>

<style>
  .card-chips {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 6px;
    min-width: 0;
  }
  .pick {
    flex: 1 1 200px;
    min-width: 0;
    max-width: 320px;
  }
  .chip {
    display: inline-flex;
    align-items: center;
    margin-top: 3px;
    padding: 2px 2px 2px 9px;
    border-radius: 999px;
    background: var(--bg-active);
    color: var(--text);
    font-size: 12px;
    white-space: nowrap;
  }
  .chip button {
    min-width: 0;
    padding: 0 6px;
    border: none;
    background: none;
    color: var(--text-muted);
    font-size: 14px;
    line-height: 1;
  }
  .chip button:hover {
    color: var(--text);
  }
</style>
