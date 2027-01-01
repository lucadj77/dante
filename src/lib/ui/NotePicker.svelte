<script lang="ts" module>
  export interface PickCard {
    path: string;
    title: string;
    /** What the card is, such as "Character". */
    type: string;
    aliases: string[];
  }
</script>

<script lang="ts">
  import { onMount } from "svelte";
  import { fold } from "$lib/core/notes";
  import { t } from "$lib/state.svelte";

  // A card of the Story Bible found by typing part of its name or of its other names. The
  // list opens under the field, in the page: nothing of it is cut off inside a dialog.

  interface Props {
    cards: PickCard[];
    /** The path of the card chosen, "" for none. */
    value: string;
    label: string;
    placeholder?: string;
    /** Cards to offer first, before anything is typed. */
    first?: string[];
    /** The field takes the focus as soon as it is there. */
    focus?: boolean;
    onPick: (path: string) => void;
  }
  let p: Props = $props();
  const id = $props.id();
  const LIMIT = 7;

  let input = $state<HTMLInputElement | null>(null);
  let text = $state("");
  let open = $state(false);
  let active = $state(0);
  const chosen = $derived(p.cards.find((c) => c.path === p.value) ?? null);
  onMount(() => {
    if (p.focus && !p.value) input?.focus();
  });

  /** The cards that match, those that begin so before those that only have it inside. */
  const found = $derived.by(() => {
    const query = fold(text.trim());
    if (!query) {
      const first = (p.first ?? []).map((path) => p.cards.find((c) => c.path === path)).filter((c) => c !== undefined);
      return [...first, ...p.cards.filter((c) => !first.includes(c))].map((card) => ({ card, by: "" }));
    }
    const out: { card: PickCard; by: string; rank: number }[] = [];
    for (const card of p.cards) {
      let best = 9;
      let by = "";
      for (const name of [card.title, ...card.aliases]) {
        const n = fold(name);
        const own = name === card.title ? 0 : 1;
        const rank = n === query ? own : n.startsWith(query) ? 2 + own : n.split(/[\s'’-]+/).some((w) => w.startsWith(query)) ? 4 + own : n.includes(query) ? 6 + own : 9;
        if (rank < best) [best, by] = [rank, own ? name : ""];
      }
      if (best < 9) out.push({ card, by, rank: best });
    }
    return out.sort((a, b) => a.rank - b.rank || a.card.title.localeCompare(b.card.title));
  });
  const shown = $derived(found.slice(0, LIMIT));

  function pick(path: string) {
    open = false;
    text = "";
    p.onPick(path);
  }
  function key(e: KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      open = true;
      const n = shown.length || 1;
      active = (active + (e.key === "ArrowDown" ? 1 : n - 1)) % n;
    } else if (e.key === "Enter" && open && shown[active]) {
      e.preventDefault();
      pick(shown[active].card.path);
    } else if (e.key === "Escape" && open && text) {
      // The first Esc clears the search, the next one reaches the dialog.
      e.stopPropagation();
      text = "";
      open = false;
    }
  }
</script>

<div class="picker">
  {#if chosen}
    <span class="chosen"><strong>{chosen.title}</strong>{#if chosen.type}<small>{chosen.type}</small>{/if}
      <button type="button" aria-label={t("picker.clear")} title={t("picker.clear")} onclick={() => pick("")}>×</button></span>
  {:else}
    <input
      bind:this={input}
      bind:value={text}
      type="search"
      role="combobox"
      aria-label={p.label}
      aria-expanded={open}
      aria-controls="{id}-list"
      aria-autocomplete="list"
      aria-activedescendant={open && shown[active] ? `${id}-${active}` : undefined}
      placeholder={p.placeholder}
      autocomplete="off"
      onfocus={() => (open = true)}
      oninput={() => {
        open = true;
        active = 0;
      }}
      onblur={() => (open = false)}
      onkeydown={key}
    />
    {#if open}
      <ul role="listbox" id="{id}-list" aria-label={p.label}>
        {#each shown as item, i (item.card.path)}
          <!-- svelte-ignore a11y_click_events_have_key_events -->
          <li id="{id}-{i}" role="option" aria-selected={i === active} class:active={i === active} onmousedown={(e) => e.preventDefault()} onclick={() => pick(item.card.path)}>
            <span>{item.card.title}{#if item.by}<small> ({item.by})</small>{/if}</span>{#if item.card.type}<small>{item.card.type}</small>{/if}
          </li>
        {:else}
          <li class="none">{t("picker.none")}</li>
        {/each}
        {#if found.length > LIMIT}<li class="none">{t("picker.more", { n: found.length - LIMIT })}</li>{/if}
      </ul>
    {/if}
  {/if}
</div>

<style>
  .picker {
    min-width: 0;
  }
  input {
    width: 100%;
  }
  ul {
    list-style: none;
    margin: 4px 0 0;
    padding: 4px;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: var(--bg-panel);
  }
  li {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    padding: 5px 8px;
    border-radius: 5px;
    font-size: 13px;
    cursor: pointer;
  }
  li.active,
  li:hover:not(.none) {
    background: var(--bg-active);
  }
  li.none {
    color: var(--text-muted);
    cursor: default;
    font-size: 12px;
  }
  small {
    color: var(--text-muted);
    font-size: 12px;
  }
  .picker .chosen {
    display: flex;
    max-width: 100%;
    min-width: 0;
    box-sizing: border-box;
  }
  .chosen strong {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .chosen button {
    flex: none;
  }
  .chosen {
    display: inline-flex;
    align-items: baseline;
    gap: 8px;
    padding: 3px 4px 3px 10px;
    border: 1px solid var(--accent);
    border-radius: 14px;
    font-size: 13px;
    max-width: 100%;
  }
  .chosen button {
    border: none;
    background: none;
    padding: 0 6px;
    color: var(--text-muted);
  }
</style>
