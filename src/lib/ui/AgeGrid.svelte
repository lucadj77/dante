<script lang="ts">
  import { ageProperties, ages, type Age } from "$lib/core/ages";
  import { calendarOf } from "$lib/core/calendar";
  import type { NoteIndex } from "$lib/core/notes";
  import type { Project } from "$lib/core/project";
  import { manuscriptStats } from "$lib/core/statistics";
  import { AGE_PRECISIONS, dateKey, viewRoot, type ViewRow, type ViewSpec } from "$lib/core/views";
  import { num, t } from "$lib/state.svelte";
  import CardChips from "./CardChips.svelte";
  import { navigator } from "./navigation";

  // The dated scenes in rows, the characters in columns: how old each of them is there.

  interface Props {
    spec: ViewSpec;
    rows: ViewRow[];
    project: Project;
    index: NoteIndex;
    onInspect: (row: ViewRow, e: MouseEvent) => void;
    onError: (e: unknown) => void;
    onReload: () => Promise<void>;
    save: (changes: Partial<ViewSpec>) => Promise<void>;
  }
  let p: Props = $props();
  const nav = navigator();

  const usual = $derived.by(() => {
    // The project is not followed on its own: its settings are read again with the notes.
    void p.index;
    return ageProperties(p.project.settings);
  });
  const names = $derived({ date: p.spec.date || usual.date, birth: p.spec.birth || usual.birth, death: p.spec.death || usual.death });
  const data = $derived(ages(p.rows.map((r) => r.path), manuscriptStats(viewRoot(p.spec, p.project.manuscript), p.index, p.project.settings), p.project.manuscript, p.index, p.project.settings, names));
  const born = $derived(data.cards.map((path) => p.rows.find((r) => r.path === path)!));
  const wanted = $derived(p.spec.only_cards.filter((path) => p.rows.some((r) => r.path === path)));
  /** The characters shown: those chosen, or all. */
  const cards = $derived(wanted.length ? born.filter((r) => wanted.includes(r.path)) : born);
  const pick = $derived(p.rows.map((r) => ({ path: r.path, title: r.name, type: p.project.settings.types[r.type ?? ""]?.name ?? "", aliases: p.index.notes.get(r.path)?.aliases ?? [] })));
  /** Of those to show, the ones with no date of birth. */
  const without = $derived(p.rows.filter((r) => (!wanted.length || wanted.includes(r.path)) && !data.cards.includes(r.path)).map((r) => r.name));
  /** The scenes in the order of the book, or of their dates. */
  const order = $derived.by(() => {
    const at = data.scenes.map((_, i) => i).filter((i) => !p.spec.only_scenes || cards.some((r) => data.cells.get(r.path)![i]?.present));
    if (!p.spec.by_date) return at;
    const calendar = calendarOf(p.project.settings);
    const key = data.scenes.map((s) => dateKey(s.date, calendar)!);
    return at.sort((a, b) => (key[a] < key[b] ? -1 : key[a] > key[b] ? 1 : a - b));
  });

  const years = (a: Age) => (a.least === a.most ? num(a.most) : `${num(Math.max(0, a.least))}–${num(a.most)}`);
  /** What goes with the years, as far as the view asks and the dates tell. */
  const extra = (a: Age) => (p.spec.precision === "years" || a.least !== a.most || !a.rest ? null : { ...a.rest, days: p.spec.precision === "days" ? a.rest.days : null });
  function short(a: Age): string {
    const rest = extra(a);
    if (!rest) return years(a);
    const parts = [t("ages.short.years", { n: num(a.most) }), t("ages.short.months", { n: rest.months })];
    if (rest.days !== null) parts.push(t("ages.short.days", { n: rest.days }));
    return (rest.about ? "~" : "") + parts.join(" ");
  }
  const counted = (n: number, what: "years" | "months" | "days") => (n === 1 ? t(`ages.one.${what}`) : t(`ages.${what}`, { n: num(n) }));
  function long(a: Age): string {
    const rest = extra(a);
    if (!rest) return a.least === a.most ? counted(a.most, "years") : t("ages.years", { n: years(a) });
    const parts = [counted(a.most, "years"), counted(rest.months, "months")];
    if (rest.days !== null) parts.push(counted(rest.days, "days"));
    return (rest.about ? t("ages.about") + " " : "") + parts.join(", ");
  }
  const text = (a: Age) => (a.state === "alive" ? short(a) : a.state === "dead" ? "†" : "–");
  function tip(card: string, scene: string, a: Age): string {
    const what = a.state === "alive" ? long(a) : a.state === "dead" ? t("ages.dead", { n: long(a) }) : t("ages.unborn");
    return `${card} · ${scene}: ${what}${a.present ? "" : ` · ${t("ages.absent")}`}`;
  }

  let busy = $state(false);
  /** Defines the dates this view needs, and offers them to the cards and to the scenes. */
  async function prepare() {
    busy = true;
    try {
      await p.project.prepareAges(p.spec.items, names);
      await p.onReload();
    } catch (e) {
      p.onError(e);
    } finally {
      busy = false;
    }
  }
</script>

{#if !data.cards.length || !data.scenes.length}
  <div class="intro">
    <p>{t("ages.intro")}</p>
    <ol>
      <li class:done={!!data.cards.length}>{t("ages.needBirth", { birth: names.birth, death: names.death })}</li>
      <li class:done={!!data.scenes.length}>{t("ages.needDate", { date: names.date })}</li>
    </ol>
    <p><button type="button" class="primary" disabled={busy} onclick={prepare}>{t("ages.prepare")}</button></p>
    <p class="muted">{t("ages.prepareHint")}</p>
  </div>
{:else}
  <div class="tools" role="group" aria-label={t("ages.tools")}>
    <div class="who">
      <span>{t("ages.who")}</span>
      <CardChips cards={pick} values={wanted} label={t("ages.who")} placeholder={wanted.length ? t("ages.whoMore") : t("ages.whoAll")} onChange={(only_cards) => p.save({ only_cards })} />
    </div>
    <label>
      <span>{t("ages.scenes")}</span>
      <select aria-label={t("ages.scenes")} value={p.spec.only_scenes ? "present" : "all"} onchange={(e) => p.save({ only_scenes: e.currentTarget.value === "present" })}>
        <option value="all">{t("ages.scenesAll")}</option>
        <option value="present">{t("ages.scenesPresent")}</option>
      </select>
    </label>
    <label>
      <span>{t("ages.precision")}</span>
      <select aria-label={t("ages.precision")} value={p.spec.precision} onchange={(e) => p.save({ precision: e.currentTarget.value as ViewSpec["precision"] })}>
        {#each AGE_PRECISIONS as one (one)}<option value={one}>{t(`ages.precision.${one}`)}</option>{/each}
      </select>
    </label>
    <label class="check"><input type="checkbox" checked={p.spec.only_present} onchange={(e) => p.save({ only_present: e.currentTarget.checked })} /> {t("ages.onlyPresent")}</label>
  </div>
  {#if !order.length}<p class="muted">{t("ages.noScenes")}</p>{/if}
  <table class="ages">
    <thead>
      <tr>
        <th class="scene" scope="col">{t("kind.scene")}</th>
        <th class="date" scope="col">{names.date}</th>
        {#each cards as row (row.path)}<th scope="col"><button type="button" onclick={(e) => p.onInspect(row, e)}>{row.name}</button></th>{/each}
      </tr>
    </thead>
    <tbody>
      {#each order as i (data.scenes[i].path)}
        {@const scene = data.scenes[i]}
        <tr>
          <th class="scene" scope="row"><button type="button" title={scene.chapter} onclick={(e) => nav?.open(scene.path, e.altKey)}>{scene.title}</button></th>
          <td class="date">{scene.date}</td>
          {#each cards as row (row.path)}
            {@const a = data.cells.get(row.path)![i]}
            <td>
              {#if a && (a.present || !p.spec.only_present)}<span class="age {a.state}" class:here={a.present} role="img" aria-label={tip(row.name, scene.title, a)} data-tip={tip(row.name, scene.title, a)}>{text(a)}</span>{/if}
            </td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
  <p class="muted">
    {t(p.spec.only_present ? "ages.keyPresent" : "ages.key")}
    {#if p.spec.precision !== "years"}{t("ages.keyAbout")}{/if}
    {#if data.undated}{t("ages.undated", { n: num(data.undated), date: names.date })}{/if}
    {#if without.length}{t("ages.without", { n: wanted.length ? without.join(", ") : num(without.length), birth: names.birth })}{/if}
  </p>
{/if}

<style>
  .muted {
    color: var(--text-muted);
    font-size: 12px;
  }
  .intro {
    max-width: 620px;
  }
  .intro li {
    margin-bottom: 6px;
  }
  .tools {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 8px 18px;
    margin-bottom: 12px;
    font-size: 13px;
  }
  .tools label,
  .who {
    display: grid;
    gap: 4px;
  }
  .who {
    flex: 1 1 280px;
    min-width: 0;
    max-width: 560px;
  }
  .tools span {
    color: var(--text-muted);
  }
  .tools label.check {
    display: flex;
    align-items: center;
    align-self: center;
    gap: 5px;
    margin-top: 14px;
  }
  .done {
    color: var(--text-muted);
    text-decoration: line-through;
  }
  .ages {
    border-collapse: separate;
    border-spacing: 0;
    font-size: 13px;
  }
  thead th {
    position: sticky;
    top: 0;
    z-index: 2;
    background: var(--bg);
    font-weight: 500;
    vertical-align: bottom;
    max-width: 110px;
    padding: 6px 8px;
  }
  th,
  td {
    border-bottom: 1px solid var(--border);
    padding: 3px 8px;
    text-align: center;
  }
  .intro button,
  .ages button {
    border: none;
    background: none;
    padding: 0;
    color: var(--accent);
    font: inherit;
  }
  .intro button {
    padding: 6px 14px;
    color: var(--accent-text);
    background: var(--accent);
  }
  .scene {
    position: sticky;
    left: 0;
    z-index: 1;
    background: var(--bg);
    text-align: left;
    font-weight: normal;
    max-width: 240px;
    padding-left: 0;
  }
  thead .scene {
    z-index: 3;
  }
  .scene button {
    text-align: left;
    color: var(--text);
  }
  .date {
    text-align: left;
    white-space: nowrap;
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }
  .age {
    display: inline-block;
    min-width: 28px;
    padding: 2px 6px;
    border-radius: 4px;
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .age.here {
    color: var(--text);
    font-weight: 600;
    background: rgba(47, 95, 158, 0.2);
    background: color-mix(in srgb, var(--accent) 20%, transparent);
  }
</style>
