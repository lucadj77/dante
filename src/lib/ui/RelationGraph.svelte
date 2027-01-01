<script lang="ts">
  import type { NoteIndex } from "$lib/core/notes";
  import type { Project } from "$lib/core/project";
  import { layout, relationNames, relations, type Point } from "$lib/core/relations";
  import type { ViewRow, ViewSpec } from "$lib/core/views";
  import { t } from "$lib/state.svelte";
  import { navigator } from "./navigation";
  import NotePicker from "./NotePicker.svelte";

  // The cards of the Story Bible as names tied by lines: each line is a link from one card
  // to another, with the property it comes from written on it. A name can be dragged, and
  // stays where it is left.

  interface Props {
    spec: ViewSpec;
    rows: ViewRow[];
    project: Project;
    index: NoteIndex;
    onInspect: (row: ViewRow, e: MouseEvent) => void;
    save: (changes: Partial<ViewSpec>) => Promise<void>;
    onReload: () => Promise<void>;
    onError: (e: unknown) => void;
  }
  let p: Props = $props();
  const nav = navigator();

  const cards = $derived(p.rows.filter((r) => r.type && !["scene", "chapter", "part", "prologue", "epilogue"].includes(r.type)));
  const paths = $derived(cards.map((r) => r.path));
  const ties = $derived(relations(paths, p.index, p.spec.relations, p.spec.text_links));
  const tied = $derived(new Set(ties.flatMap((r) => [r.from, r.to])));
  /** Cards with no ties are listed below, or they would crowd the drawing. */
  const drawn = $derived(cards.filter((r) => tied.has(r.path) || p.spec.places[r.path]));
  const loose = $derived(cards.filter((r) => !tied.has(r.path) && !p.spec.places[r.path]));
  const placed = $derived(layout(drawn.map((r) => r.path), ties, p.spec.places));

  let dragging = $state<{ path: string; at: Point; moved: boolean } | null>(null);
  const at = (path: string): Point => (dragging?.path === path ? dragging.at : (placed.get(path) ?? { x: 0, y: 0 }));

  const HEIGHT = 30;
  /** A name's width on the drawing: close enough without measuring the text. */
  const width = (row: ViewRow) => Math.min(220, 34 + [...row.name].length * 7.4);
  const half = $derived(new Map(drawn.map((r) => [r.path, width(r) / 2])));

  /** The drawing's edges, with room for the names and what is being dragged. */
  const box = $derived.by(() => {
    const xs = drawn.map((r) => at(r.path).x);
    const ys = drawn.map((r) => at(r.path).y);
    const [left, right] = [Math.min(0, ...xs) - 140, Math.max(0, ...xs) + 140];
    const [top, bottom] = [Math.min(0, ...ys) - 50, Math.max(0, ...ys) + 50];
    return { left, top, width: right - left, height: bottom - top };
  });

  /** Where a line leaves a name's box, towards another point. */
  function edge(path: string, to: Point): Point {
    const c = at(path);
    const [dx, dy] = [to.x - c.x, to.y - c.y];
    if (!dx && !dy) return c;
    const k = Math.min(dx ? (half.get(path)! + 4) / Math.abs(dx) : Infinity, dy ? (HEIGHT / 2 + 4) / Math.abs(dy) : Infinity);
    return k >= 1 ? c : { x: c.x + dx * k, y: c.y + dy * k };
  }

  const types = $derived([...new Set(cards.map((r) => r.type!))]);
  const hue = (type: string | null) => types.indexOf(type ?? "") % 6;
  const typeName = (id: string) => p.project.settings.types[id]?.name ?? id;

  // A new tie, written as a link in a property of the first card.
  let adding = $state(false);
  let tie = $state({ from: "", name: "", to: "" });
  const pick = $derived(cards.map((r) => ({ path: r.file ?? r.path, title: r.name, type: typeName(r.type!), aliases: p.index.notes.get(r.path)?.aliases ?? [] })));
  const known = $derived(relationNames(paths, p.index));
  const ready = $derived(!!tie.from && !!tie.to && tie.from !== tie.to && !!tie.name.trim());
  async function add() {
    if (!ready) return;
    try {
      await p.project.addRelation(tie.from, tie.name, tie.to);
      // The view that shows only some ties shows the new one too.
      const name = tie.name.trim();
      if (p.spec.relations.length && !p.spec.relations.some((r) => r.toLowerCase() === name.toLowerCase())) await p.save({ relations: [...p.spec.relations, name] });
      tie = { from: tie.from, name: "", to: "" };
      await p.onReload();
    } catch (e) {
      p.onError(e);
    }
  }

  let svg = $state<SVGSVGElement | null>(null);
  function start(e: PointerEvent, row: ViewRow) {
    if (e.button || !svg) return;
    const from = at(row.path);
    const [x, y] = [e.clientX, e.clientY];
    const scale = box.width / (svg.getBoundingClientRect().width || box.width);
    const node = e.currentTarget as SVGGElement;
    node.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      const [dx, dy] = [(ev.clientX - x) * scale, (ev.clientY - y) * scale];
      if (!dragging && Math.abs(dx) + Math.abs(dy) < 5) return;
      dragging = { path: row.path, at: { x: Math.round(from.x + dx), y: Math.round(from.y + dy) }, moved: true };
    };
    const up = () => {
      node.removeEventListener("pointermove", move);
      node.removeEventListener("pointerup", up);
      node.removeEventListener("pointercancel", up);
      const done = dragging;
      if (!done) return;
      // The others keep the places they have now, or each drag would shuffle them all.
      const places = Object.fromEntries(drawn.map((r) => [r.path, [placed.get(r.path)!.x, placed.get(r.path)!.y] as [number, number]]));
      void p.save({ places: { ...places, [done.path]: [done.at.x, done.at.y] } });
      // Kept until the click that follows has been told apart from a drag.
      setTimeout(() => (dragging = null));
    };
    node.addEventListener("pointermove", move);
    node.addEventListener("pointerup", up);
    node.addEventListener("pointercancel", up);
  }
  function click(e: MouseEvent, row: ViewRow) {
    if (dragging) return;
    p.onInspect(row, e);
  }

  let over = $state<string | null>(null);
  const near = $derived(over ? new Set([over, ...ties.filter((r) => r.from === over || r.to === over).flatMap((r) => [r.from, r.to])]) : null);
</script>

{#if !cards.length}
  <p class="muted">{t("presence.noCards")}</p>
{:else}
  <div class="legend">
    {#each types as type (type)}<span><i class="h{hue(type)}"></i>{typeName(type)}</span>{/each}
    <button type="button" aria-expanded={adding} onclick={() => (adding = !adding)}>+ {t("graph.add")}</button>
    {#if Object.keys(p.spec.places).length}<button type="button" onclick={() => p.save({ places: {} })}>{t("graph.arrange")}</button>{/if}
  </div>
  {#if adding}
    <form
      class="tie-form"
      aria-label={t("graph.add")}
      onsubmit={(e) => {
        e.preventDefault();
        void add();
      }}
    >
      <NotePicker cards={pick} value={tie.from} label={t("graph.from")} placeholder={t("graph.from")} onPick={(path) => (tie.from = path)} />
      <input bind:value={tie.name} list="tie-names" aria-label={t("graph.name")} placeholder={t("graph.nameHint")} />
      <datalist id="tie-names">{#each known as n (n)}<option value={n}></option>{/each}</datalist>
      <NotePicker cards={pick.filter((c) => c.path !== tie.from)} value={tie.to} label={t("graph.to")} placeholder={t("graph.to")} onPick={(path) => (tie.to = path)} />
      <button type="submit" class="primary" disabled={!ready}>{t("graph.addDo")}</button>
      <p class="muted">{t("graph.addHint")}</p>
    </form>
  {/if}
  {#if !ties.length}
    <p class="muted">{t("graph.none")}</p>
  {/if}
  {#if drawn.length}
    <svg bind:this={svg} viewBox="{box.left} {box.top} {box.width} {box.height}" style:max-width="{Math.max(box.width, 480) * 1.15}px" style:min-width="{Math.round(box.width * 0.8)}px" role="group" aria-label={t("views.kind.graph")}>
      <defs>
        <marker id="tie-end" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" /></marker>
      </defs>
      {#each ties as r (r.from + "\n" + r.to)}
        {@const a = edge(r.from, at(r.to))}
        {@const b = edge(r.to, at(r.from))}
        <g class="tie" class:text={!r.names.length} class:dim={near && !(over === r.from || over === r.to)}>
          <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} marker-end={r.mutual || !r.names.length ? undefined : "url(#tie-end)"} />
          {#if r.names.length}<text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 3}>{r.names.join(", ")}</text>{/if}
        </g>
      {/each}
      {#each drawn as row (row.path)}
        {@const c = at(row.path)}
        {@const w = half.get(row.path)! * 2}
        <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
        <g
          class="node"
          class:dim={near && !near.has(row.path)}
          transform="translate({c.x} {c.y})"
          role="button"
          tabindex="0"
          aria-label={row.name}
          onpointerdown={(e) => start(e, row)}
          onclick={(e) => click(e, row)}
          onkeydown={(e) => e.key === "Enter" && nav?.open(row.file ?? row.path)}
          onpointerenter={() => (over = row.path)}
          onpointerleave={() => (over = null)}
        >
          <title>{row.name} · {typeName(row.type ?? "")}</title>
          <rect class="h{hue(row.type)}" x={-w / 2} y={-HEIGHT / 2} width={w} height={HEIGHT} rx="15" />
          <text y="4.5">{[...row.name].length > 26 ? [...row.name].slice(0, 25).join("") + "…" : row.name}</text>
        </g>
      {/each}
    </svg>
  {/if}
  {#if loose.length}
    <h3>{t("graph.loose")} <span class="count">{loose.length}</span></h3>
    <p class="loose">{#each loose as row (row.path)}<button onclick={(e) => p.onInspect(row, e)}>{row.name}</button>{/each}</p>
  {/if}
{/if}

<style>
  .tie-form {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) auto;
    gap: 8px;
    align-items: start;
    max-width: 760px;
    margin-bottom: 12px;
    padding: 2px;
  }
  .tie-form p {
    grid-column: 1 / -1;
    margin: 0;
    font-size: 12px;
  }
  @media (max-width: 600px) {
    .tie-form {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  .muted,
  .count {
    color: var(--text-muted);
  }
  .count {
    font-weight: normal;
  }
  .legend {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 14px;
    margin-bottom: 8px;
    font-size: 12px;
    color: var(--text-muted);
  }
  .legend i {
    display: inline-block;
    width: 12px;
    height: 12px;
    margin-right: 5px;
    border-radius: 6px;
    border: 2px solid var(--hue);
    vertical-align: -2px;
  }
  .h0 {
    --hue: #4a7fd6;
  }
  .h1 {
    --hue: #4ea65a;
  }
  .h2 {
    --hue: #e8913a;
  }
  .h3 {
    --hue: #8c63d6;
  }
  .h4 {
    --hue: #d9534f;
  }
  .h5 {
    --hue: #2fa3a3;
  }
  svg {
    display: block;
    width: 100%;
    height: auto;
    user-select: none;
    -webkit-user-select: none;
  }
  line {
    stroke: var(--text-muted);
    stroke-width: 1.4;
  }
  marker path {
    fill: var(--text-muted);
  }
  .text line {
    stroke-dasharray: 4 4;
    opacity: 0.7;
  }
  .tie text {
    font-size: 11px;
    text-anchor: middle;
    fill: var(--text-muted);
    stroke: var(--bg);
    stroke-width: 4px;
    paint-order: stroke;
  }
  .node {
    cursor: grab;
    outline: none;
    touch-action: none;
  }
  .node rect {
    fill: var(--bg-panel);
    stroke: var(--hue);
    stroke-width: 2;
  }
  .node:hover rect,
  .node:focus-visible rect {
    stroke-width: 3.5;
  }
  .node text {
    font-size: 13px;
    text-anchor: middle;
    fill: var(--text);
  }
  .dim {
    opacity: 0.25;
  }
  h3 {
    font-size: 14px;
    margin: 16px 0 6px;
  }
  .loose {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
  }
  .loose button {
    border: none;
    background: none;
    padding: 0;
    color: var(--accent);
    font: inherit;
  }
</style>
