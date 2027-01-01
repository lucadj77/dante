<script lang="ts">
  import type { NoteIndex } from "$lib/core/notes";
  import type { Project } from "$lib/core/project";
  import { circles, hull, layout, relationNames, relations, type Circle, type Point, type Relation } from "$lib/core/relations";
  import type { ViewRow, ViewSpec } from "$lib/core/views";
  import { t } from "$lib/state.svelte";
  import { navigator } from "./navigation";
  import CardChips from "./CardChips.svelte";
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
  /** The groups, by the property the view says: each with two or more, or one on its own, of the cards. */
  const groups = $derived(circles(paths, p.index, p.spec.circles));
  const grouped = $derived(new Set(groups.flatMap((g) => g.paths)));
  const tied = $derived(new Set(ties.flatMap((r) => [r.from, r.to])));
  /** Cards with no ties are listed below, or they would crowd the drawing. */
  const drawn = $derived(cards.filter((r) => tied.has(r.path) || grouped.has(r.path) || p.spec.places[r.path]));
  const loose = $derived(cards.filter((r) => !tied.has(r.path) && !grouped.has(r.path) && !p.spec.places[r.path]));
  const placed = $derived(layout(drawn.map((r) => r.path), ties, p.spec.places, groups.map((g) => g.paths), ties.some((r) => r.names.length || r.both.length) ? 165 : 105));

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
    const [top, bottom] = [Math.min(0, ...ys) - (groups.length ? 75 : 50), Math.max(0, ...ys) + (groups.length ? 65 : 50)];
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

  const nameOf = (path: string) => cards.find((r) => r.path === path)?.name ?? "";
  /** What a line says: both ways on one line, or each way with its arrow. */
  function words(r: Relation, a: Point, b: Point): string[] {
    const flat = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
    const [there, here] = flat ? (b.x >= a.x ? ["→", "←"] : ["←", "→"]) : b.y >= a.y ? ["↓", "↑"] : ["↑", "↓"];
    const turn = (list: string[], sign: string) => (sign === "→" ? `${list.join(", ")} ${sign}` : `${sign} ${list.join(", ")}`);
    if (!r.back.length && !r.both.length) return r.names.length ? [r.names.join(", ")] : [];
    return [...(r.both.length ? [r.both.join(", ")] : []), ...(r.names.length ? [turn(r.names, there)] : []), ...(r.back.length ? [turn(r.back, here)] : [])];
  }

  /** Around the names of a group: the smallest shape that holds their boxes. */
  function outline(g: Circle): { path: string; top: Point } {
    const corners = g.paths.filter((path) => half.has(path)).flatMap((path) => {
      const c = at(path);
      const w = half.get(path)!;
      return [-w, w].flatMap((x) => [-HEIGHT / 2, HEIGHT / 2].map((y) => ({ x: c.x + x, y: c.y + y })));
    });
    const shape = hull(corners);
    const highest = Math.min(...shape.map((q) => q.y));
    const tops = shape.filter((q) => q.y === highest);
    return { path: `M${shape.map((q) => `${q.x} ${q.y}`).join("L")}Z`, top: { x: tops.reduce((n, q) => n + q.x, 0) / tops.length, y: highest - 18 } };
  }

  // The form at the top: a new tie, the ties of a line, or a group.
  let panel = $state<"" | "tie" | "line" | "circle">("");
  let line = $state<[string, string]>(["", ""]);
  const shownTie = $derived(panel === "line" ? (ties.find((r) => line.includes(r.from) && line.includes(r.to)) ?? null) : null);

  // A new tie, written as a link in a property of the first card, and of the second when it goes both ways.
  let tie = $state({ from: "", name: "", to: "", way: "one" as "one" | "same" | "each", back: "" });
  const pick = $derived(cards.map((r) => ({ path: r.file ?? r.path, title: r.name, type: typeName(r.type!), aliases: p.index.notes.get(r.path)?.aliases ?? [] })));
  const known = $derived(relationNames(paths, p.index));
  const ready = $derived(!!tie.from && !!tie.to && tie.from !== tie.to && !!tie.name.trim() && (tie.way !== "each" || !!tie.back.trim()));
  const reading = $derived(ready ? [`${nameOf(tie.from)}: ${tie.name.trim()} ${nameOf(tie.to)}`, ...(tie.way === "one" ? [] : [`${nameOf(tie.to)}: ${(tie.way === "same" ? tie.name : tie.back).trim()} ${nameOf(tie.from)}`])] : []);
  async function add() {
    if (!ready) return;
    try {
      const back = tie.way === "same" ? tie.name.trim() : tie.way === "each" ? tie.back.trim() : "";
      await p.project.addRelation(tie.from, tie.name, tie.to, back);
      // The view that shows only some ties shows the new one too.
      const unseen = [tie.name.trim(), back].filter((name, i, all) => name && all.findIndex((n) => n.toLowerCase() === name.toLowerCase()) === i && !p.spec.relations.some((r) => r.toLowerCase() === name.toLowerCase()));
      if (p.spec.relations.length && unseen.length) await p.save({ relations: [...p.spec.relations, ...unseen] });
      tie = { ...tie, name: "", to: "", back: "" };
      await p.onReload();
    } catch (e) {
      p.onError(e);
    }
  }
  async function untie(from: string, name: string, to: string, both: boolean) {
    try {
      await p.project.removeRelation(from, name, to, both);
      await p.onReload();
    } catch (e) {
      p.onError(e);
    }
  }
  function openLine(r: Relation) {
    line = [r.from, r.to];
    panel = "line";
  }

  // A group: a value shared by its cards in one property.
  let circle = $state({ was: "", name: "", members: [] as string[] });
  const property = $derived(p.spec.circles || t("circle.property"));
  function openCircle(g: Circle | null) {
    circle = g ? { was: g.value, name: g.name, members: [...g.paths] } : { was: "", name: "", members: [] };
    panel = "circle";
  }
  async function saveCircle(members: string[]) {
    try {
      // A name already in use adds to that group rather than replacing it.
      const same = circle.was ? null : groups.find((g) => g.name.toLowerCase() === circle.name.trim().toLowerCase());
      await p.project.setCircle(property, circle.was, circle.name.trim(), same ? [...new Set([...same.paths, ...members])] : members, paths);
      if (!p.spec.circles) await p.save({ circles: property });
      panel = "";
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
    <button type="button" aria-expanded={panel === "tie"} onclick={() => (panel = panel === "tie" ? "" : "tie")}>+ {t("graph.add")}</button>
    <button type="button" aria-expanded={panel === "circle" && !circle.was} onclick={() => (panel === "circle" && !circle.was ? (panel = "") : openCircle(null))}>+ {t("circle.add")}</button>
    {#if Object.keys(p.spec.places).length}<button type="button" onclick={() => p.save({ places: {} })}>{t("graph.arrange")}</button>{/if}
  </div>
  {#if panel === "tie"}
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
      <select bind:value={tie.way} aria-label={t("graph.way")}>
        {#each ["one", "same", "each"] as const as way (way)}<option value={way}>{t(`graph.way.${way}`)}</option>{/each}
      </select>
      {#if tie.way === "each"}<input bind:value={tie.back} list="tie-names" aria-label={t("graph.back")} placeholder={t("graph.backHint")} />{/if}
      <button type="submit" class="primary" disabled={!ready}>{t("graph.addDo")}</button>
      {#if reading.length}<p class="reading" aria-live="polite">{#each reading as r (r)}<span>{r}</span>{/each}</p>{/if}
      <p class="muted">{t("graph.addHint")}</p>
    </form>
  {/if}
  {#if shownTie}
    {@const r = shownTie}
    {@const [a, b] = [nameOf(r.from), nameOf(r.to)]}
    <section class="line-form" aria-label={t("graph.tieTitle", { a, b })}>
      <h3>{t("graph.tieTitle", { a, b })} <button type="button" class="close" aria-label={t("names.close")} onclick={() => (panel = "")}>×</button></h3>
      <ul>
        {#each [...r.both.map((name) => ({ name, from: r.from, to: r.to, both: true })), ...r.names.map((name) => ({ name, from: r.from, to: r.to, both: false })), ...r.back.map((name) => ({ name, from: r.to, to: r.from, both: false }))] as x (x.from + x.name)}
          <li>{nameOf(x.from)} {x.both ? "↔" : "→"} <b>{x.name}</b> {x.both ? "↔" : "→"} {nameOf(x.to)} <button type="button" aria-label={t("graph.removeTie", { name: x.name })} data-tip={t("graph.removeTie", { name: x.name })} onclick={() => untie(x.from, x.name, x.to, x.both)}>×</button></li>
        {/each}
        {#each r.text as path (path)}
          <li class="muted">{t("graph.fromText", { name: nameOf(path) })} <button type="button" onclick={() => nav?.open(path)}>{t("graph.openCard", { name: nameOf(path) })}</button></li>
        {/each}
      </ul>
      <button
        type="button"
        onclick={() => {
          tie = { from: r.from, to: r.to, name: "", way: "one", back: "" };
          panel = "tie";
        }}>+ {t("graph.another")}</button
      >
    </section>
  {/if}
  {#if panel === "circle"}
    <form
      class="circle-form"
      aria-label={circle.was ? t("circle.edit", { name: circle.name }) : t("circle.add")}
      onsubmit={(e) => {
        e.preventDefault();
        void saveCircle(circle.members);
      }}
    >
      <label><span>{t("circle.name")}</span><input bind:value={circle.name} placeholder={t("circle.nameHint")} /></label>
      <div><span>{t("circle.members")}</span><CardChips cards={pick} values={circle.members} label={t("circle.members")} placeholder={t("circle.membersHint")} onChange={(members) => (circle.members = members)} /></div>
      <p class="muted">{t("circle.hint", { name: property })}</p>
      <p class="actions">
        <button type="submit" class="primary" disabled={!circle.name.trim() || !circle.members.length}>{t("circle.save")}</button>
        {#if circle.was}<button type="button" class="danger" onclick={() => saveCircle([])}>{t("circle.remove")}</button>{/if}
        <button type="button" onclick={() => (panel = "")}>{t("tree.cancel")}</button>
      </p>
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
      {#each groups as g, i (g.name)}
        {@const o = outline(g)}
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <g class="circle c{i % 6}" role="button" tabindex="0" aria-label={t("circle.edit", { name: g.name })} onclick={() => openCircle(g)} onkeydown={(e) => e.key === "Enter" && openCircle(g)}>
          <g class="area"><path d={o.path} /></g>
          <text x={o.top.x} y={o.top.y}>{g.name}</text>
        </g>
      {/each}
      {#each ties as r (r.from + "\n" + r.to)}
        {@const a = edge(r.from, at(r.to))}
        {@const b = edge(r.to, at(r.from))}
        {@const said = words(r, a, b)}
        {@const label = t("graph.tie", { a: nameOf(r.from), b: nameOf(r.to) })}
        <g class="tie" class:text={!said.length} role="button" tabindex="0" aria-label={label} onclick={() => openLine(r)} onkeydown={(e) => e.key === "Enter" && openLine(r)} class:dim={near && !(over === r.from || over === r.to)}>
          <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} marker-end={said.length ? "url(#tie-end)" : undefined} marker-start={r.back.length || r.both.length ? "url(#tie-end)" : undefined} />
          <line class="hit" x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
          {#each said as one, i (one)}<text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 + (said.length > 1 && i === said.length - 1 ? 15 : -5 - 14 * Math.max(0, said.length - 2 - i))}>{one}</text>{/each}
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
    <p class="muted key">{t("graph.key")}</p>
  {/if}
  {#if loose.length}
    <h3>{t("graph.loose")} <span class="count">{loose.length}</span></h3>
    <p class="loose">{#each loose as row (row.path)}<button onclick={(e) => p.onInspect(row, e)}>{row.name}</button>{/each}</p>
  {/if}
{/if}

<style>
  .tie-form {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
    align-items: start;
    max-width: 760px;
    margin-bottom: 12px;
    padding: 2px;
  }
  .tie-form > :global(*) {
    min-width: 0;
  }
  .tie-form .primary {
    justify-self: start;
  }
  .tie-form .reading {
    display: grid;
    gap: 2px;
    color: var(--text);
  }
  .line-form,
  .circle-form {
    display: grid;
    gap: 10px;
    justify-items: start;
    max-width: 760px;
    margin-bottom: 12px;
    padding: 10px 12px;
    border: 1px solid var(--border);
    border-radius: 8px;
    font-size: 13px;
  }
  .circle-form > * {
    width: 100%;
    margin: 0;
  }
  .circle-form label,
  .circle-form > div {
    display: grid;
    gap: 4px;
  }
  .circle-form label input {
    max-width: 320px;
  }
  .circle-form span {
    color: var(--text-muted);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .line-form h3,
  .line-form ul {
    margin: 0;
    padding: 0;
  }
  .line-form ul {
    display: grid;
    gap: 6px;
    list-style: none;
  }
  .line-form .close {
    border: none;
    background: none;
  }
  .key {
    max-width: 760px;
    font-size: 12px;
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
  .tie {
    cursor: pointer;
    outline: none;
  }
  .tie .hit {
    stroke: transparent;
    stroke-width: 16;
    stroke-dasharray: none;
  }
  .tie:hover line:first-child,
  .tie:focus-visible line:first-child {
    stroke: var(--accent);
    stroke-width: 2.4;
  }
  .circle {
    cursor: pointer;
    outline: none;
  }
  .circle .area {
    opacity: 0.13;
  }
  .circle:hover .area,
  .circle:focus-visible .area {
    opacity: 0.22;
  }
  .circle path {
    fill: var(--ring);
    stroke: var(--ring);
    stroke-width: 28;
    stroke-linejoin: round;
  }
  .circle text {
    font-size: 12px;
    font-weight: 600;
    text-anchor: middle;
    fill: var(--ring);
    stroke: var(--bg);
    stroke-width: 4px;
    paint-order: stroke;
  }
  .c0 {
    --ring: #e8913a;
  }
  .c1 {
    --ring: #8c63d6;
  }
  .c2 {
    --ring: #2fa3a3;
  }
  .c3 {
    --ring: #d9534f;
  }
  .c4 {
    --ring: #4ea65a;
  }
  .c5 {
    --ring: #4a7fd6;
  }
  .text line:first-child {
    stroke-dasharray: 4 4;
    opacity: 0.7;
  }
  .tie text {
    font-size: 12.5px;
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
