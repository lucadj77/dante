<script lang="ts">
  import type { NoteIndex } from "$lib/core/notes";
  import type { Presence } from "$lib/core/presences";
  import { presences } from "$lib/core/presences";
  import type { Project } from "$lib/core/project";
  import { manuscriptStats } from "$lib/core/statistics";
  import { viewRoot, type ViewRow, type ViewSpec } from "$lib/core/views";
  import { num, t } from "$lib/state.svelte";
  import { showMatch } from "./find.svelte";
  import { navigator } from "./navigation";

  // The cards of the Story Bible in rows, the scenes, chapters or parts in columns: who is
  // where, and who goes missing for a while.

  interface Props {
    spec: ViewSpec;
    rows: ViewRow[];
    project: Project;
    index: NoteIndex;
    onInspect: (row: ViewRow, e: MouseEvent) => void;
  }
  let p: Props = $props();
  const nav = navigator();

  const data = $derived(presences(manuscriptStats(viewRoot(p.spec, p.project.manuscript), p.index, p.project.settings), p.project.manuscript, p.index, p.project.settings, p.spec.level));
  /** The most present first, unless the view says otherwise. */
  const rows = $derived.by(() => {
    const cards = p.rows.filter((r) => data.cells.has(r.path));
    if (p.spec.sort) return cards;
    return [...cards].sort((a, b) => (data.totals.get(b.path) ?? 0) - (data.totals.get(a.path) ?? 0) || a.name.localeCompare(b.name));
  });
  /** Runs of columns in the same chapter or part, for the heading above them. */
  const spans = $derived.by(() => {
    const out: { title: string; count: number }[] = [];
    for (const c of data.columns) {
      if (out.length && out[out.length - 1].title === c.within) out[out.length - 1].count++;
      else out.push({ title: c.within, count: 1 });
    }
    return out.some((s) => s.title) ? out : [];
  });

  function tip(row: ViewRow, column: string, cell: Presence): string {
    const what = cell.count ? t(cell.count === 1 ? "presence.namedOnce" : "presence.named", { n: num(cell.count) }) : t("presence.linked");
    return `${row.name} · ${column}: ${what}`;
  }
  function open(cell: Presence) {
    if (cell.name) showMatch(cell.scenes[0], { query: cell.name, caseSensitive: true, wholeWord: true });
    nav?.open(cell.scenes[0]);
  }
  /** Four depths of colour: linked only, named once or twice, a few times, many times. */
  const depth = (cell: Presence) => (cell.count === 0 ? 0 : cell.count < 3 ? 1 : cell.count < 8 ? 2 : 3);
</script>

{#if !data.columns.length || !rows.length}
  <p class="muted">{t(rows.length ? "presence.noScenes" : "presence.noCards")}</p>
{:else}
  <table class="presence">
    <thead>
      {#if spans.length}
        <tr class="within">
          <th class="name"></th>
          {#each spans as s, i (i)}<th colspan={s.count} title={s.title}><span>{s.title}</span></th>{/each}
          <th></th>
        </tr>
      {/if}
      <tr>
        <th class="name"></th>
        {#each data.columns as c (c.path)}
          <th class="column" scope="col"><button title={c.title} onclick={(e) => nav?.open(c.path, e.altKey)}><span>{c.title}</span></button></th>
        {/each}
        <th class="total" scope="col">{t("presence.total")}</th>
      </tr>
    </thead>
    <tbody>
      {#each rows as row (row.path)}
        <tr class:absent={!data.totals.get(row.path)}>
          <th class="name" scope="row"><button onclick={(e) => p.onInspect(row, e)}>{row.name}</button></th>
          {#each data.cells.get(row.path) ?? [] as cell, i (i)}
            <td>
              {#if cell}
                <button class="there d{depth(cell)}" aria-label={tip(row, data.columns[i].title, cell)} data-tip={tip(row, data.columns[i].title, cell)} onclick={() => open(cell)}
                  >{p.spec.counts && cell.count ? num(cell.count) : cell.count ? "" : "·"}</button
                >
              {/if}
            </td>
          {/each}
          <td class="total">{num(data.totals.get(row.path) ?? 0)}</td>
        </tr>
      {/each}
    </tbody>
  </table>
{/if}

<style>
  .muted {
    color: var(--text-muted);
  }
  .presence {
    border-collapse: separate;
    border-spacing: 0;
    font-size: 13px;
  }
  thead {
    position: sticky;
    top: 0;
    z-index: 2;
    background: var(--bg);
  }
  .within th {
    max-width: 0;
    padding: 2px 4px;
    font-size: 11px;
    font-weight: 500;
    color: var(--text-muted);
    text-align: left;
    border-left: 1px solid var(--border);
  }
  .within th span {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .column {
    padding: 8px 0 6px;
    vertical-align: bottom;
    border-bottom: 1px solid var(--border);
  }
  /* Titles stand upright, so many columns fit; they read from the bottom up. */
  .column button {
    display: block;
    margin: 0 auto;
    padding: 0;
    border: none;
    background: none;
    max-height: 170px;
    writing-mode: vertical-rl;
    text-orientation: sideways;
    transform: rotate(180deg);
    font: inherit;
    font-weight: 500;
    color: var(--text);
    text-align: left;
    overflow: hidden;
  }
  .column span {
    display: block;
    max-height: 170px;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .name {
    position: sticky;
    left: 0;
    z-index: 1;
    background: var(--bg);
    text-align: left;
    font-weight: normal;
    padding: 2px 12px 2px 0;
    white-space: nowrap;
    max-width: 220px;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .name button {
    border: none;
    background: none;
    padding: 0;
    color: var(--accent);
    font: inherit;
  }
  .absent .name button {
    color: var(--text-muted);
  }
  tbody td,
  tbody th {
    border-bottom: 1px solid var(--border);
  }
  td {
    padding: 1px;
    min-width: 28px;
    height: 28px;
    text-align: center;
  }
  .there {
    display: block;
    width: 100%;
    min-width: 26px;
    height: 26px;
    padding: 0;
    border: none;
    border-radius: 4px;
    font-size: 12px;
    color: var(--text);
    font-variant-numeric: tabular-nums;
  }
  .d0 {
    background: var(--bg-active);
    font-weight: 700;
  }
  .d1 {
    background: rgba(47, 95, 158, 0.25);
    background: color-mix(in srgb, var(--accent) 25%, transparent);
  }
  .d2 {
    background: rgba(47, 95, 158, 0.5);
    background: color-mix(in srgb, var(--accent) 50%, transparent);
  }
  .d3 {
    background: var(--accent);
    color: var(--accent-text);
  }
  .total {
    padding: 0 8px;
    text-align: right;
    vertical-align: bottom;
    color: var(--text-muted);
    font-weight: 500;
    font-size: 12px;
  }
  tbody .total {
    vertical-align: middle;
  }
</style>
